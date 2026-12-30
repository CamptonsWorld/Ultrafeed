package world.campton.ultrafeed

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.os.SystemClock
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

/** The feeds each site already has. The person switches each one on or off. */
enum class Page(val site: String, val label: String, val url: String, val first: Boolean) {
    IG_HOME("ig", "For you", "https://www.instagram.com/", true),
    IG_FOLLOWING("ig", "Following", "https://www.instagram.com/?variant=following", false),
    IG_REELS("ig", "Reels", "https://www.instagram.com/reels/", true),
    TT_FORYOU("tt", "For You", "https://www.tiktok.com/foryou", true),
    TT_FOLLOWING("tt", "Following", "https://www.tiktok.com/following", false),
    X_HOME("x", "Home", "https://x.com/home", true),
}

/** A page to read: one of the feeds above, or TikTok's page for a topic, which has no [name]. */
data class Stop(val name: String, val url: String)

/**
 * One site's own web page, signed in by the person, sitting behind the feed. The app reads the posts that page
 * loads for itself, and moves it down a step when the feed is running short. It never likes, follows or clicks.
 */
@SuppressLint("SetJavaScriptEnabled", "RequiresFeature")
class Site(private val ctx: Context, val id: String, val name: String, private val holder: FrameLayout, private val scripts: String, private val events: Events) {
    interface Events {
        fun onItems(site: Site, items: List<Item>)
        fun onPost(site: Site, item: Item)
        fun onSignedIn(site: Site)
    }

    private val origin = HOMES.getValue(id).trimEnd('/')
    private val login = origin + when (id) { "ig" -> "/accounts/login/"; "tt" -> "/login"; else -> "/i/flow/login" }
    /** The cookie each site sets once you're in. */
    private val pass = if (id == "x") "auth_token=" else "sessionid="
    // X is the strictest about pages that scroll themselves, so it gets fewer and slower steps.
    private val most = if (id == "x") 3 else 6
    private val pace = if (id == "x") 7000L else 2500L
    var web: WebView? = null; private set
    private var page: Stop? = null
    private var steps = 0
    private var sinceSwitch = 0
    private var tried = 0
    private var nextAt = 0L
    private var slowUntil = 0L
    private var loadBy = 0L
    private var loaded = false
    private var resting = false
    private var wasIn = false
    /** The post a pasted link points at, while its page loads. */
    var wanted: String? = null
    var shown = false; private set
    /** True when every chosen page has been tried and brought nothing new. */
    var dry = false; private set

    val signedIn: Boolean get() = CookieManager.getInstance().getCookie(origin).orEmpty().split(";").any { it.trim().startsWith(pass) && it.trim().length > pass.length + 2 }

    private fun make(): WebView {
        web?.let { return it }
        val w = WebView(ctx)
        web = w
        w.setBackgroundColor(Color.rgb(9, 9, 11))
        holder.addView(w, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val s = w.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.mediaPlaybackRequiresUserGesture = true
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        if (id == "tt") {
            // TikTok's phone page only pushes its app. This is the same as "Desktop site" in Chrome.
            val chrome = Regex("Chrome/[\\d.]+").find(s.userAgentString)?.value ?: "Chrome/143.0.0.0"
            s.userAgentString = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) $chrome Safari/537.36"
            s.useWideViewPort = true
            s.loadWithOverviewMode = true
            s.builtInZoomControls = true
            s.displayZoomControls = false
            agent = s.userAgentString
        }
        CookieManager.getInstance().setAcceptCookie(true)
        WebViewCompat.addWebMessageListener(w, "ufPort", setOf(origin)) { _, msg, _, main, _ -> if (main) runCatching { heard(JSONObject(msg.data ?: "{}")) } }
        WebViewCompat.addDocumentStartJavaScript(w, scripts, setOf(origin))
        w.webViewClient = object : WebViewClient() {
            // Links that try to open the site's own app, a store or anything else that isn't a web page.
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = r.url.scheme != "https"
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? = standIn?.invoke(r)
            override fun onPageFinished(v: WebView, url: String) {
                v.evaluateJavascript("window.__ufShown&&__ufShown($shown)", null)
                if (!loaded) { loaded = true; nextAt = SystemClock.elapsedRealtime() + 1500 }
            }
            override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { drop(); return true }
        }
        return w
    }

    private fun drop() { web?.let { holder.removeView(it); it.destroy() }; web = null; page = null }

    private fun heard(m: JSONObject) {
        when (m.optString("kind")) {
            "slow" -> slowUntil = SystemClock.elapsedRealtime() + maxOf(m.optLong("wait") * 1000, 15 * 60_000)
            "items" -> {
                val now = System.currentTimeMillis()
                val arr = m.getJSONArray("items")
                val items = (0 until arr.length()).mapNotNull { Item.of(arr.getJSONObject(it), page?.name ?: "", now) }
                val w = wanted
                if (w != null) { items.firstOrNull { it.key == w || (w.isEmpty() && it.key == m.optString("post")) }?.let { wanted = null; page = null; events.onPost(this, it) }; return }
                if (page == null || shown) return
                steps = 0; tried = 0; dry = false; sinceSwitch += items.size
                events.onItems(this, items)
            }
        }
    }

    /** Called every second or so while the feed is short. At most one page load or one step per call. True if it did either. */
    fun step(pages: List<Stop>): Boolean {
        val now = SystemClock.elapsedRealtime()
        if (shown || wanted != null || dry || pages.isEmpty() || now < nextAt || now < slowUntil) return false
        val w = make()
        if (resting) { resting = false; w.onResume() }
        val at = pages.indexOf(page)
        // A slow connection isn't an empty feed.
        if (at >= 0 && !loaded && now < loadBy) return false
        if (at >= 0 && steps < most && sinceSwitch < 25) {
            steps++; nextAt = now + pace
            w.evaluateJavascript("window.__ufStep&&__ufStep()", null)
            return true
        }
        // This page has given its share, or nothing more: on to the next one.
        if (at >= 0 && steps >= most && ++tried >= pages.size) { dry = true; return false }
        page = pages[(at + 1) % pages.size]
        steps = 0; sinceSwitch = 0; loaded = false; loadBy = now + 30_000; nextAt = now + 1000
        w.loadUrl(page!!.url)
        return true
    }

    /** Stops the page working while the feed has enough, to spare the battery. */
    fun rest() { if (!resting && !shown && wanted == null) { resting = true; web?.onPause() } }
    fun again() { dry = false; tried = 0; steps = 0; page = null; nextAt = 0 }

    fun open(link: String, key: String) { wanted = key; page = null; val w = make(); if (resting) { resting = false; w.onResume() }; w.loadUrl(link) }

    fun show(signIn: Boolean) {
        shown = true
        val w = make(); resting = false; w.onResume(); w.visibility = android.view.View.VISIBLE
        wasIn = signedIn
        page = null
        w.loadUrl(if (signIn) login else "$origin/")
        for (i in 0 until holder.childCount) holder.getChildAt(i).let { if (it !== w) it.visibility = android.view.View.INVISIBLE }
    }
    /** Sites often finish a sign-in without loading a new page, so this is asked every second. */
    fun checkIn() { if (shown && signedIn && !wasIn) { wasIn = true; events.onSignedIn(this) } }

    fun hide() {
        shown = false
        for (i in 0 until holder.childCount) holder.getChildAt(i).visibility = android.view.View.VISIBLE
        web?.evaluateJavascript("window.__ufShown&&__ufShown(false)", null)
        CookieManager.getInstance().flush()
        again()
    }

    companion object {
        /** TikTok's media servers expect the same browser that loaded the page. */
        var agent: String? = null
        /** Set by the emulator test to answer with a stand-in site. */
        var standIn: ((WebResourceRequest) -> WebResourceResponse?)? = null
        val HOMES = mapOf("ig" to "https://www.instagram.com/", "tt" to "https://www.tiktok.com/", "x" to "https://x.com/")
        val NAMES = mapOf("ig" to "Instagram", "tt" to "TikTok", "x" to "X")
        fun supported() = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)

        /** Which site a link belongs to and the post it names. Short links name none until they've loaded. */
        fun linkIn(text: String): Triple<String, String, String>? {
            val url = Regex("https://[^\\s]+").findAll(text).map { it.value }.firstOrNull { u -> runCatching { Uri.parse(u).host }.getOrNull().orEmpty().let { it == "x.com" || it == "www.x.com" || it == "mobile.x.com" || it == "twitter.com" || it == "www.twitter.com" || it == "instagram.com" || it.endsWith(".instagram.com") || it == "tiktok.com" || it.endsWith(".tiktok.com") } } ?: return null
            val host = Uri.parse(url).host!!
            val site = if (host.endsWith("tiktok.com")) "tt" else if (host.endsWith("instagram.com")) "ig" else "x"
            val key = Regex(if (site == "tt") "/(?:video|photo)/(\\d{10,})" else if (site == "x") "/status/(\\d{5,})" else "/(?:p|reel|reels|tv)/([\\w-]{5,})").find(url)?.let { "$site:" + it.groupValues[1] } ?: ""
            return Triple(site, url, key)
        }
    }
}
