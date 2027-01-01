package world.campton.ultrafeed

import android.app.Dialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.widget.doAfterTextChanged
import coil.load
import world.campton.ultrafeed.Ui.dp
import java.io.File

class MainActivity : ComponentActivity(), Site.Events, Clips.Host {
    private val app by lazy { application as App }
    private val store by lazy { app.store }
    private val saver by lazy { Saver(app) }
    private val updater by lazy { Updater(this) }
    private val tray by lazy { Tray(this) }
    private val main = Handler(Looper.getMainLooper())
    lateinit var feed: Feed; private set
    lateinit var clips: Clips; private set
    lateinit var sites: List<Site>; private set

    private lateinit var root: FrameLayout
    private lateinit var webs: FrameLayout
    private lateinit var body: FrameLayout
    private lateinit var screen: FrameLayout
    private lateinit var bar: LinearLayout
    private lateinit var webBar: LinearLayout
    private lateinit var empty: LinearLayout
    private lateinit var pill: LinearLayout
    private var viewer: Clips? = null
    private var tab = "feed"
    private var shownSite: Site? = null
    private var budget = 30
    private var group = ""
    private var top = 0
    private var front = false
    private val hidePill = Runnable { pill.visibility = View.GONE }

    private val pick = registerForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(10)) { uris -> addPictures(uris) }
    private val back = object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
            val w = shownSite?.web
            when {
                w != null && w.canGoBack() -> w.goBack()
                shownSite != null -> closeSite()
                (viewer ?: clips).wide -> (viewer ?: clips).narrow()
                viewer != null -> closeViewer()
                tab != "feed" -> go("feed")
                else -> { isEnabled = false; onBackPressedDispatcher.onBackPressed(); isEnabled = true }
            }
        }
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        feed = Feed(store)
        volumeControlStream = android.media.AudioManager.STREAM_MUSIC
        build()
        onBackPressedDispatcher.addCallback(this, back)
        val code = assets.open("x-parse.js").bufferedReader().readText() + "\n" + assets.open("parse.js").bufferedReader().readText() + "\n" + assets.open("reader.js").bufferedReader().readText()
        sites = listOf(Site(this, "ig", "Instagram", webs, code, this), Site(this, "tt", "TikTok", webs, code, this), Site(this, "x", "X", webs, code, this))
        fill(); look()
        // A heart whose video hadn't finished loading last time.
        val at = System.currentTimeMillis(); store.saved.filter { it.uris.isEmpty() && it.item.fresh(at) }.forEach(::load)
        if (!Site.supported()) say("Update Android System WebView in the Play Store, then reopen Ultrafeed.")
        if (state == null) receive(intent)
        val news = updater.news()
        if (news != null) main.postDelayed({ say(news) }, 1200)
        else if (state == null && updater.on && !updater.allowed && sites.any { it.signedIn }) main.postDelayed({ say("Let Ultrafeed update itself", "Allow") { allowUpdates() } }, 1200)
    }
    /** Turning the phone's volume up also ends silence in the app. */
    override fun onKeyDown(code: Int, e: android.view.KeyEvent?): Boolean {
        if (code == android.view.KeyEvent.KEYCODE_VOLUME_UP && !store.sound) { store.sound = true; store.keep(); clips.hear(); viewer?.hear() }
        return super.onKeyDown(code, e)
    }
    override fun onStart() { super.onStart(); Updater.seen(this, true); getNews(false) }
    override fun onStop() { super.onStop(); Updater.seen(this, false) }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); receive(intent) }
    override fun onResume() {
        super.onResume(); front = true; playing(); main.post(pump); tilt.listen(store.tilt)
        if (asking && updater.allowed) { asking = false; say("Ultrafeed updates itself now"); if (tab == "mix") go("mix") }
    }
    override fun onPause() {
        super.onPause(); front = false; tilt.listen(false)
        main.removeCallbacks(pump)
        clips.run(false); viewer?.run(false)
        sites.forEach { it.rest() }
        feed.remember(clips.list.drop(maxOf(clips.index, 0)).map { it.item }); store.keep(true)
    }
    override fun onDestroy() { super.onDestroy(); clips.release(); viewer?.release(); sites.forEach { it.web?.destroy() } }

    /* Layout */

    private fun build() {
        root = FrameLayout(this).apply { setBackgroundColor(Ui.BG) }
        webs = FrameLayout(this)
        body = FrameLayout(this)
        clips = Clips(this, this)
        empty = Ui.column(this, 12).apply { gravity = Gravity.CENTER; setPadding(dp(32), 0, dp(32), 0); setBackgroundColor(Ui.BG) }
        screen = FrameLayout(this).apply { setBackgroundColor(Ui.BG); visibility = View.GONE; isClickable = true }
        bar = LinearLayout(this).apply { setBackgroundColor(Ui.BG) }
        pill = Ui.row(this, 12).apply { background = Ui.round(Ui.KEY, dp(22).toFloat()); setPadding(dp(16), 0, dp(6), 0); visibility = View.GONE; elevation = dp(8).toFloat(); minimumHeight = dp(44) }
        webBar = Ui.row(this, 8).apply { setBackgroundColor(Ui.BG); setPadding(dp(16), 0, dp(8), 0); visibility = View.GONE }
        body.addView(clips, Ui.at(Ui.FILL, Ui.FILL)); body.addView(empty, Ui.at(Ui.FILL, Ui.FILL)); body.addView(screen, Ui.at(Ui.FILL, Ui.FILL))
        val stack = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        stack.addView(body, LinearLayout.LayoutParams(Ui.FILL, 0, 1f)); stack.addView(bar, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP))
        stack.tag = "stack"
        root.addView(webs, Ui.at(Ui.FILL, Ui.FILL)); root.addView(stack, Ui.at(Ui.FILL, Ui.FILL))
        root.addView(webBar, Ui.at(Ui.FILL, Ui.WRAP, Gravity.TOP)); root.addView(pill, Ui.at(Ui.WRAP, Ui.WRAP, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL))
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, ins ->
            val b = ins.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val k = ins.getInsets(WindowInsetsCompat.Type.ime()).bottom
            top = b.top
            bar.setPadding(b.left, 0, b.right, b.bottom)
            bar.visibility = if (k > 0) View.GONE else View.VISIBLE
            stack.setPadding(0, 0, 0, k)
            screen.setPadding(b.left, b.top, b.right, 0)
            webBar.setPadding(dp(16), b.top, dp(8), 0)
            if (shownSite != null) webs.setPadding(0, b.top + dp(52), 0, maxOf(b.bottom, k))
            (pill.layoutParams as FrameLayout.LayoutParams).bottomMargin = b.bottom + dp(112)
            pill.requestLayout()
            WindowInsetsCompat.CONSUMED
        }
        tabs()
    }

    /** Pictures only. The names are still there for screen readers. */
    private fun tabs() {
        bar.removeAllViews()
        for ((id, label) in listOf("feed" to "Feed", "news" to "News", "saved" to "Saved", "claude" to "Claude", "mix" to "Mix")) {
            val on = tab == id
            val n = if (id == "claude") tray.pictures.size else 0
            var hold: (MotionEvent) -> Unit = {}
            val v = FrameLayout(this).apply {
                val dot = n > 0 || (id == "news" && !on && app.news.fresh)
                contentDescription = if (id == "feed") "Feed, ${Site.NAMES[store.only] ?: "all sites"}. Hold to switch" else if (n > 0) "$label, $n waiting" else if (dot) "$label, new briefing" else label; isSelected = on
                if (on) addView(View(context).apply { background = Ui.round(Ui.KEY, dp(21).toFloat(), 0) }, Ui.at(dp(60), dp(42), Gravity.CENTER))
                addView(ImageView(context).apply { setImageDrawable(Flat.get(context, id, 27)) }, Ui.at(dp(27 + 2 * Flat.ROOM), dp(27 + 2 * Flat.ROOM), Gravity.CENTER))
                // One site only: its mark sits on the play button.
                if (id == "feed" && store.only.isNotEmpty()) addView(ImageView(context).apply { background = Ui.round(Ui.BG, dp(10).toFloat(), 0); setPadding(dp(4), dp(4), dp(4), dp(4)); setImageDrawable(Ui.icon(context, store.only, 12, Ui.FG)) }, Ui.at(dp(20), dp(20), Gravity.CENTER).apply { leftMargin = dp(15); topMargin = dp(13) })
                // Pictures are waiting for Claude, or there's a briefing you haven't read.
                if (dot) addView(View(context).apply { background = Ui.round(Ui.FG, dp(4).toFloat(), 0) }, Ui.at(dp(8), dp(8), Gravity.CENTER).apply { leftMargin = dp(19); bottomMargin = dp(13) })
                setOnClickListener { if (tab == id && id == "feed") refresh() else go(id) }
                if (id == "feed") setOnLongClickListener { hold = switcher(this); true }
            }
            bar.addView(Ui.weigh(v) { hold(it) }, LinearLayout.LayoutParams(0, dp(54), 1f))
        }
    }

    /** Holding the play button: every feed mixed, or one site. Tap one, or slide to it and let go. */
    private fun switcher(by: View): (MotionEvent) -> Unit {
        val col = Ui.column(this).apply { background = Ui.round(Ui.CARD, dp(20).toFloat()); setPadding(dp(6), dp(6), dp(6), dp(6)) }
        val w = android.widget.PopupWindow(col, dp(216), Ui.WRAP, true).apply { elevation = dp(12).toFloat(); isOutsideTouchable = true; setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT)) }
        val rows = (listOf("" to "Mix") + sites.map { it.id to it.name }).map { (id, name) ->
            val on = store.only == id
            val v = LinearLayout(this).apply {
                gravity = Gravity.CENTER_VERTICAL; minimumHeight = dp(54); setPadding(dp(8), 0, dp(14), 0); isSelected = on
                background = Ui.round(if (on) Ui.KEY else Ui.CARD, dp(14).toFloat(), 0); contentDescription = "$name feed"
                addView(ImageView(context).apply { scaleType = ImageView.ScaleType.CENTER; setImageDrawable(if (id == "") Flat.get(context, "all", 24) else Ui.icon(context, id, 24, Ui.FG)) }, LinearLayout.LayoutParams(dp(40), dp(40)))
                addView(Ui.text(context, name, 16f, Ui.FG, true).apply { setPadding(dp(8), 0, 0, 0) }, LinearLayout.LayoutParams(0, Ui.WRAP, 1f))
                if (on) addView(ImageView(context).apply { setImageDrawable(Ui.icon(context, "check", 20, Ui.FG)) }, LinearLayout.LayoutParams(dp(20), dp(20)))
                else if (id != "" && !sites.first { it.id == id }.signedIn) addView(Ui.text(context, "Sign in", 12.5f, Ui.DIM))
                setOnClickListener { w.dismiss(); show(id) }
            }
            col.addView(Ui.weigh(v), LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP)); v
        }
        col.measure(View.MeasureSpec.makeMeasureSpec(dp(216), View.MeasureSpec.EXACTLY), View.MeasureSpec.UNSPECIFIED)
        val spot = IntArray(2); by.getLocationInWindow(spot)
        by.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS); hidePill.run()
        w.showAtLocation(root, Gravity.TOP or Gravity.START, spot[0] + dp(8), spot[1] - col.measuredHeight - dp(8))
        col.alpha = 0f; col.scaleX = .9f; col.scaleY = .9f; col.pivotX = dp(30).toFloat(); col.pivotY = col.measuredHeight.toFloat()
        col.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(140)
        var over: View? = null
        return { e ->
            val at = IntArray(2)
            val now = rows.firstOrNull { it.getLocationOnScreen(at); e.rawX >= at[0] && e.rawX < at[0] + it.width && e.rawY >= at[1] && e.rawY < at[1] + it.height }
            if (e.actionMasked == MotionEvent.ACTION_MOVE && now !== over) {
                rows.forEach { (it.background as android.graphics.drawable.GradientDrawable).setColor(if (it === now || (now == null && it.isSelected)) Ui.KEY else Ui.CARD) }
                over = now; now?.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK)
            } else if (e.actionMasked == MotionEvent.ACTION_UP && w.isShowing) now?.performClick()
        }
    }
    /** Shows one site's posts, or all of them mixed. What was lined up for the other choice waits. */
    fun show(only: String) {
        if (only != store.only) {
            store.only = only; store.keep()
            val waiting = clips.list.drop(maxOf(clips.index, 0)).map { it.item }
            clips.leave(); clips.reset(emptyList())
            feed.putBack(waiting); feed.sift()
            budget = 30; restart(); sites.forEach { it.again() }; fill(); looked = "?"
        }
        go("feed")
        val s = sites.firstOrNull { it.id == only }
        if (s != null && !s.signedIn) openSite(s) else say(if (s == null) "All your feeds, mixed" else "Only ${s.name}")
    }
    private fun restart() { fed = android.os.SystemClock.elapsedRealtime() }

    fun go(id: String) {
        clips.narrow()
        closeViewer()
        val was = tab
        tab = id
        if (was == "mix" && id != "mix") sift()
        screen.removeAllViews()
        screen.visibility = if (id == "feed") View.GONE else View.VISIBLE
        when (id) { "news" -> newsScreen(); "saved" -> savedScreen(); "claude" -> claudeScreen(); "mix" -> mixScreen() }
        tabs(); look(); playing()
    }

    private fun playing() {
        val open = front && shownSite == null
        clips.run(open && tab == "feed" && empty.visibility != View.VISIBLE)
        viewer?.run(open)
        window.apply { if (open && (tab == "feed" || viewer != null)) addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    }

    /** One short line above the bar, with at most one button. */
    fun say(words: String, action: String? = null, run: () -> Unit = {}) {
        pill.removeAllViews()
        pill.addView(Ui.text(this, words, 13.5f).apply { setPadding(0, dp(11), dp(10), dp(11)); maxWidth = dp(250) })
        if (action != null) pill.addView(Ui.text(this, action, 13.5f, Ui.FG, true).apply { gravity = Gravity.CENTER; minHeight = dp(44); setPadding(dp(12), 0, dp(12), 0); setOnClickListener { pill.visibility = View.GONE; run() } })
        pill.visibility = View.VISIBLE
        main.removeCallbacks(hidePill); main.postDelayed(hidePill, if (action == null) 2600 else 5000)
    }

    private fun sheet(title: String, build: (LinearLayout, Dialog) -> Unit) {
        val d = Dialog(this, android.R.style.Theme_Material_Dialog_NoActionBar)
        val col = Ui.column(this, 0).apply { setPadding(dp(18), dp(18), dp(18), dp(24)); background = Ui.round(Ui.CARD, dp(18).toFloat()) }
        col.addView(Ui.text(this, title, 16f, Ui.FG, true).apply { setPadding(0, 0, 0, dp(12)) })
        build(col, d)
        d.setContentView(ScrollView(this).apply { addView(col) })
        d.window?.apply { setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT)); setGravity(Gravity.BOTTOM); setLayout(Ui.FILL, Ui.WRAP); setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE) }
        d.show()
    }
    private fun line(label: String, go: () -> Unit) = Ui.text(this, label, 15f).apply { gravity = Gravity.CENTER_VERTICAL; minHeight = dp(48); setOnClickListener { go() } }

    /* The feed */

    private val pump = object : Runnable {
        override fun run() {
            if (!front) return
            shownSite?.checkIn()
            askUpdate()
            fill()
            if (feed.waiting < 10 && budget > 0 && shownSite == null) { val on = live(); (sites - on.toSet()).forEach { it.rest() }; if (on.count { it.step(pagesOf(it)) } > 0) budget-- } else if (shownSite == null) sites.forEach { it.rest() }
            look()
            main.postDelayed(this, 1000)
        }
    }
    private fun pagesOf(s: Site): List<Stop> {
        val own = Page.entries.filter { it.site == s.id && it.name in store.pages }.ifEmpty { if (s.id == store.only) Page.entries.filter { it.site == s.id && it.first } else emptyList() }.map { Stop(it.name, it.url) }
        if (s.id != "tt" || own.isEmpty() || !store.tags) return own
        // TikTok's own page for each topic that's on, a different one each day.
        val day = (System.currentTimeMillis() / 86_400_000).toInt()
        return own + Topic.entries.filter { it.name in store.topics && it.tags.isNotEmpty() }.map { Stop("", "https://www.tiktok.com/tag/" + it.tags[day % it.tags.size]) }
    }
    private fun live() = sites.filter { it.signedIn && (store.only.isEmpty() || it.id == store.only) && pagesOf(it).isNotEmpty() }

    /** Keeps four posts lined up. Choosing them late lets the order follow what was just watched. */
    private fun fill() {
        val from = clips.list.size
        val shown = clips.list.map { it.item }.takeLast(6).toMutableList()
        while (clips.list.size < maxOf(clips.index, 0) + 5) {
            // A post the app can't place only comes in when nothing on your topics has turned up for a while.
            val now = android.os.SystemClock.elapsedRealtime()
            val i = feed.next(shown, clips.list.size <= clips.index + 1 && (now - fed > 8000 || live().all { it.dry })) ?: break
            fed = now; clips.list += Clips.Entry(i, null); shown += i
        }
        if (clips.list.size > from) clips.added(from)
    }

    /** What the feed's cover says. It starts as nothing real, so the first look always draws or clears it. */
    private var looked = "?"
    /** When a post was last lined up. */
    private var fed = android.os.SystemClock.elapsedRealtime()
    val covered get() = empty.visibility == View.VISIBLE
    private fun look() {
        val signed = sites.any { it.signedIn }
        val state = when {
            clips.list.isNotEmpty() -> ""
            store.only.isNotEmpty() && signed && sites.first { it.id == store.only }.let { !it.signedIn } -> "sign"
            !signed -> if (updater.on && !updater.allowed) "in, updates" else "in"
            live().isEmpty() -> "off"
            budget <= 0 || live().all { it.dry } -> "end"
            else -> "wait"
        }
        if (state == looked) return
        looked = state
        empty.visibility = if (state == "") View.GONE else View.VISIBLE
        empty.removeAllViews()
        fun add(v: View, gap: Int = 12) = empty.addView(v, LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP).apply { topMargin = dp(gap) })
        fun head(s: String) = add(Ui.text(this, s, 21f, Ui.FG, true).apply { gravity = Gravity.CENTER })
        fun sub(s: String) = add(Ui.text(this, s, 14.5f, Ui.DIM).apply { gravity = Gravity.CENTER }, 8)
        when (state) {
            "in", "in, updates" -> { head("Sign in to fill your feed"); sub("You sign in on each site's own page. One is enough. Ultrafeed never sees your password."); for (s in sites) add(Ui.key(this, "Sign in to ${s.name}", s.id == "ig", s.id) { openSite(s) }, if (s.id == "ig") 20 else 10)
                sub("X can suspend accounts for this. Use a second one there.")
                if (state != "in") { sub("Android also needs your yes, once, before Ultrafeed can update itself."); add(Ui.key(this, "Allow updates") { allowUpdates() }, 10) } }
            "sign" -> { val s = sites.first { it.id == store.only }; head("Sign in to ${s.name}"); sub("You're looking at ${s.name} only."); add(Ui.key(this, "Sign in", true, s.id) { openSite(s) }, 18); add(Ui.key(this, "Show Mix") { show("") }, 10) }
            "off" -> { head("Every feed is off"); add(Ui.key(this, "Open Mix", true) { go("mix") }, 18) }
            "end" -> { head("Nothing new right now"); if (store.topics.size < Topic.entries.size) sub("Nothing new on your topics, that is."); add(Ui.key(this, "Look again", true, "again") { refresh() }, 18); add(Ui.key(this, "Choose topics") { go("mix") }, 10); if (store.only.isNotEmpty()) add(Ui.key(this, "Show Mix") { show("") }, 10) }
            "wait" -> { add(ProgressBar(this).apply { indeterminateTintList = android.content.res.ColorStateList.valueOf(Ui.FG) }); sub("Getting your feeds") }
        }
        playing()
    }

    fun refresh() { budget = 30; sites.forEach { it.again() }; if (clips.list.isNotEmpty()) say("Looking for more"); looked = "?"; look() }

    /** Posts lined up but not reached yet go back in the pile, so a change in Mix shows at once. */
    private fun sift(look: Boolean = true) {
        val keep = maxOf(clips.index, -1) + 1
        val ahead = clips.list.drop(keep)
        if (ahead.isNotEmpty()) { repeat(ahead.size) { clips.list.removeAt(clips.list.size - 1) }; clips.adapter.notifyItemRangeRemoved(keep, ahead.size) }
        feed.putBack(ahead.map { it.item }); feed.sift()
        if (look) { budget = 30; sites.forEach { it.again() } }
        fill(); store.keep()
    }

    override fun onItems(site: Site, items: List<Item>) { feed.take(items); fill(); look() }
    override fun onSignedIn(site: Site) {
        // Signing in is the choice to have the site in the feed.
        if (Page.entries.none { it.site == site.id && it.name in store.pages }) { store.pages += Page.entries.filter { it.site == site.id && it.first }.map { it.name }; store.keep() }
        if (shownSite === site) closeSite(); say("${site.name} is connected"); budget = 30
        if (tab == "mix") go("mix")
    }

    override fun onAt(index: Int) {
        if (viewer != null) return
        budget = 30
        main.post { fill() }
        if (index == 1 && !store.told) { store.told = true; store.keep(); say(if (tilt.there) "Slide sideways for volume. Flick the phone forward to send a post to Claude." else "Slide sideways for volume.", "Got it") }
        if (index >= clips.list.size - 1 && feed.waiting == 0 && live().all { it.dry }) say("That's everything new", "Look again") { refresh() }
    }
    override fun onLeft(item: Item, watched: Double, ms: Long) {
        if (viewer != null) return
        if (ms > 800 && store.seen.add(item.key)) store.keep()
        val amount = when {
            item.media[0].video -> if (watched >= 0.9) 1.0 else if (ms < 2000) -0.6 else watched - 0.4
            ms > 4000 -> 0.5
            ms < 1000 -> -0.3
            else -> 0.0
        }
        feed.ranker.learn(item, amount)
    }
    override fun onBroken(item: Item) {
        val v = viewer
        if (v != null) { say("That file is gone from the phone"); return }
        val i = clips.list.indexOfFirst { it.item.key == item.key }
        if (i >= 0) main.post { clips.removeAt(clips.list.indexOfFirst { it.item.key == item.key }); fill(); look() }
    }

    /** What the three dots show in the widened strip: what can be done with this post, then every setting from Mix. */
    override fun onMore(item: Item) {
        val c = viewer ?: clips
        val col = Ui.column(this).apply { setPadding(dp(14), 0, dp(6), dp(20)) }
        val scroll = ScrollView(this).apply { isVerticalScrollBarEnabled = false; addView(col) }
        var changed = false
        fun fill() {
            col.removeAllViews()
            if (item.text.isNotEmpty()) col.addView(Ui.text(this, item.text, 13.5f, Ui.DIM).apply { maxLines = 2; ellipsize = android.text.TextUtils.TruncateAt.END; setPadding(0, 0, 0, dp(12)) })
            col.addView(Ui.text(this, "Send to a friend", 13f, Ui.DIM, true), LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP).apply { bottomMargin = dp(8) })
            col.addView(friendRow(item, 46) { c.narrow() }, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { bottomMargin = dp(14) })
            fun tile(icon: String, label: String, go: () -> Unit) = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; contentDescription = label
                background = Ui.round(Ui.KEY, dp(16).toFloat()); setPadding(dp(4), 0, dp(4), 0)
                addView(ImageView(context).apply { setImageDrawable(Ui.icon(context, icon, 24, Ui.FG)) }, LinearLayout.LayoutParams(dp(24), dp(24)))
                addView(Ui.text(context, label, 11.5f, Ui.FG, true).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END; setPadding(0, dp(8), 0, 0) }, LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP))
                setOnClickListener { c.narrow(); go() }; Ui.weigh(this)
            }
            val tiles = listOfNotNull(
                tile("save", if (item.video) "Save MP4" else "Save") { onSave(item) },
                if (!item.video) null else tile("gif", "GIF") { val at = c.time; sheet("Make a GIF from here") { col, d -> for (n in listOf(3, 6, 10)) col.addView(line("$n seconds") { d.dismiss(); onGif(item, n, at) }) } },
                tile("picture", "Copy frame") { onFrame(c.clip?.piece?.frame()) },
                tile("plus", "See more") { seeMore(item) },
                tile("minus", "See less") { seeLess(item) },
                tile("hide", "Hide person") { hide(item) },
                tile(if (store.sound) "sound" else "mute", if (store.sound) "Sound off" else "Sound on") { store.sound = !store.sound; store.keep(); clips.hear(); viewer?.hear() },
                tile(item.site, Site.NAMES.getValue(item.site)) { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(item.link))) } },
            )
            tiles.chunked(3).forEachIndexed { n, three ->
                col.addView(LinearLayout(this).apply { three.forEachIndexed { k, t -> addView(t, LinearLayout.LayoutParams(0, dp(84), 1f).apply { if (k > 0) marginStart = dp(8) }) } },
                    LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { if (n > 0) topMargin = dp(8) })
            }
            settings(col, 26, { c.narrow() }) { val y = scroll.scrollY; changed = true; store.keep(); fill(); scroll.post { scroll.scrollTo(0, y) } }
        }
        fill()
        val name = Ui.text(this, "@${item.who}", 16f, Ui.FG, true).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END; setPadding(dp(16), dp(18), dp(8), dp(10)) }
        val topics = store.more + "\n" + store.less
        hidePill.run()
        c.widen(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(name, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP)); addView(scroll, LinearLayout.LayoutParams(Ui.FILL, 0, 1f))
        }) { if (changed || topics != store.more + "\n" + store.less) main.post { sift() } }
    }
    /** The feed's topic label opens the same strip, with only the topic switches in it. */
    override fun onTopics(item: Item) {
        if (viewer != null) return
        val col = Ui.column(this).apply { setPadding(dp(14), 0, dp(6), dp(20)) }
        val scroll = ScrollView(this).apply { isVerticalScrollBarEnabled = false; addView(col) }
        var changed = false
        fun fill() { col.removeAllViews(); topicSwitches(col) { changed = true; store.keep(); val y = scroll.scrollY; fill(); scroll.post { scroll.scrollTo(0, y) } } }
        fill(); hidePill.run()
        clips.widen(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(Ui.text(context, "What shows in your feed", 16f, Ui.FG, true).apply { setPadding(dp(16), dp(18), dp(8), dp(12)) }); addView(scroll, LinearLayout.LayoutParams(Ui.FILL, 0, 1f))
        }) { if (changed) main.post { sift() } }
    }

    private fun seeMore(item: Item) { feed.ranker.learn(item, 4.0); store.keep(); if (viewer == null) sift(false); say("You'll see more like this") }
    private fun seeLess(item: Item) { feed.ranker.learn(item, -5.0); store.keep(); if (viewer == null) sift(false); next(); say("You'll see less like this") }
    private fun hide(item: Item) { store.hidden += item.author; store.keep(); if (viewer == null) sift(false); say("@${item.who} is hidden", "Undo") { store.hidden -= item.author; store.keep() }; next() }

    /** Holding the three dots: a small menu beside them. The square stays shut. */
    override fun onQuick(item: Item, by: View) {
        val col = Ui.column(this).apply { background = Ui.round(Ui.CARD, dp(20).toFloat()); setPadding(dp(6), dp(6), dp(6), dp(6)) }
        val w = android.widget.PopupWindow(col, dp(236), Ui.WRAP, true).apply { elevation = dp(12).toFloat(); isOutsideTouchable = true; setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT)) }
        fun row(icon: String, label: String, go: () -> Unit) = col.addView(LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL; minimumHeight = dp(46); setPadding(dp(12), 0, dp(12), 0); background = Ui.round(Ui.CARD, dp(14).toFloat(), 0)
            addView(ImageView(context).apply { setImageDrawable(Ui.icon(context, icon, 22, Ui.FG)) }, LinearLayout.LayoutParams(dp(22), dp(22)))
            addView(Ui.text(context, label, 15f, Ui.FG, true).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END; setPadding(dp(14), 0, 0, 0) })
            setOnClickListener { w.dismiss(); go() }; Ui.weigh(this)
        }, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP))
        val c = viewer ?: clips; val at = c.time
        col.addView(Ui.text(this, "Send to a friend", 12.5f, Ui.DIM, true).apply { setPadding(dp(12), dp(10), dp(12), dp(8)) })
        col.addView(friendRow(item, 42) { w.dismiss() }.apply { setPadding(dp(10), 0, dp(10), dp(8)) }, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP))
        row("save", if (item.video) "Save MP4" else "Save pictures") { onSave(item) }
        if (item.video) col.addView(LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL; minimumHeight = dp(46); setPadding(dp(12), 0, dp(4), 0)
            addView(ImageView(context).apply { setImageDrawable(Ui.icon(context, "gif", 22, Ui.FG)) }, LinearLayout.LayoutParams(dp(22), dp(22)))
            addView(Ui.text(context, "GIF", 15f, Ui.FG, true).apply { setPadding(dp(14), 0, 0, 0) }, LinearLayout.LayoutParams(0, Ui.WRAP, 1f))
            for (n in listOf(3, 6, 10)) addView(Ui.chip(context, "${n}s", false) { w.dismiss(); onGif(item, n, at) }.apply { setPadding(dp(11), 0, dp(11), 0); contentDescription = "Make a $n second GIF" }, LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP).apply { marginStart = dp(4) })
        }, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP))
        row("picture", "Copy this frame") { onFrame(c.clip?.piece?.frame()) }
        row("plus", "See more") { seeMore(item) }
        row("minus", "See less") { seeLess(item) }
        item.about.top?.let { t -> if (viewer == null && t.name in store.topics) row("close", "Turn off this topic") {
            store.topics -= t.name; store.keep(); sift(); next(); say("${t.label} is off", "Undo") { store.topics += t.name; store.keep(); sift() }
        } }
        row("hide", "Hide @${item.who}") { hide(item) }
        kept(item)?.let { s -> row("shelf", "Move to another topic") { chooseGroup("Move to") { move(s, it) } } }
        row(item.site, "Open in ${Site.NAMES.getValue(item.site)}") { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(item.link))) } }
        col.measure(View.MeasureSpec.makeMeasureSpec(dp(236), View.MeasureSpec.EXACTLY), View.MeasureSpec.UNSPECIFIED)
        val spot = IntArray(2); by.getLocationInWindow(spot)
        by.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS); hidePill.run()
        w.showAtLocation(root, Gravity.TOP or Gravity.START, spot[0] - dp(236) - dp(8), maxOf(top + dp(8), spot[1] + by.height - col.measuredHeight))
        col.alpha = 0f; col.scaleX = .9f; col.scaleY = .9f; col.pivotX = dp(236).toFloat(); col.pivotY = col.measuredHeight.toFloat()
        col.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(140)
    }
    override fun onLink(item: Item) { getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("link", item.link)); say("Link copied") }
    private fun next() { val c = viewer ?: clips; if (c.index + 1 < c.list.size) c.pager.currentItem = c.index + 1 }

    private val friends by lazy { Friends(this, store) }
    /** The phone's messaging apps in a row, then the share sheet for everything else. */
    private fun friendRow(item: Item, size: Int, done: () -> Unit): View {
        fun key(name: String, go: () -> Unit, look: ImageView.() -> Unit) = FrameLayout(this).apply {
            addView(ImageView(context).apply(look), Ui.at(dp(size), dp(size))); contentDescription = name; setOnClickListener { done(); go() }; Ui.weigh(this)
        }
        return Ui.strip(this, friends.ways().map { w -> key("Send in ${w.name}", { sendTo(item, w) }) { setImageDrawable(w.icon) } } +
            key("Other apps and people", { share(item) }) { setImageDrawable(Ui.icon(context, "share", 20, Ui.FG)); scaleType = ImageView.ScaleType.CENTER; background = Ui.round(Ui.KEY, dp(size / 2).toFloat()) })
    }
    /** Opens the app on its list of chats with the post in hand. The person picks who, and sends it. */
    private fun sendTo(item: Item, to: Friends.Way) {
        friends.used(to.pack)
        fun hand(files: List<Uri>) {
            val i = Intent(if (files.size > 1) Intent.ACTION_SEND_MULTIPLE else Intent.ACTION_SEND).setPackage(to.pack)
            if (files.isEmpty()) i.setType("text/plain").putExtra(Intent.EXTRA_TEXT, item.link)
            else {
                i.type = if (item.video) "video/mp4" else "image/*"
                if (files.size > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(files)) else i.putExtra(Intent.EXTRA_STREAM, files[0])
                i.clipData = ClipData.newUri(contentResolver, "post", files[0]).apply { files.drop(1).forEach { addItem(ClipData.Item(it)) } }
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            if (runCatching { startActivity(i) }.isFailure) { if (files.isEmpty()) share(item) else hand(emptyList()) }
        }
        val had = files(item)
        if (item.locked || to.link) return hand(emptyList())
        if (had != null) return hand(had)
        say("Getting the video ready")
        val dir = File(cacheDir, "out/send"); dir.listFiles()?.forEach { it.delete() }
        saver.save(item, null, inside = dir) { uris -> hidePill.run(); if (front) hand(uris?.map { own(File(Uri.parse(it).path!!)) }.orEmpty()) }
    }
    /** A kept post's files, in a form other apps may read. */
    private fun files(item: Item) = kept(item)?.uris?.takeIf { it.isNotEmpty() }?.map { u -> Uri.parse(u).let { if (it.scheme == "file") own(File(it.path!!)) else it } }

    private fun share(item: Item) {
        val files = files(item)
        val i = Intent(if ((files?.size ?: 0) > 1) Intent.ACTION_SEND_MULTIPLE else Intent.ACTION_SEND)
        if (files == null) { i.type = "text/plain"; i.putExtra(Intent.EXTRA_TEXT, item.link) }
        else { i.type = if (item.video) "video/mp4" else "image/*"; val u = ArrayList(files); if (u.size > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, u) else i.putExtra(Intent.EXTRA_STREAM, u[0]); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) }
        startActivity(Intent.createChooser(i, null))
    }

    /* Saving */

    override fun hearted(item: Item) = kept(item)?.heart == true
    private fun kept(item: Item) = store.saved.firstOrNull { it.item.key == item.key }
    private fun topicOf(item: Item) = item.about.top?.label ?: "Everything else"
    private fun redrawSaved() { if (tab == "saved" && viewer == null) go("saved") }

    /** A heart keeps the post inside Ultrafeed, under its topic. Nothing is liked on the site and nothing goes to the gallery. */
    override fun onHeart(item: Item, off: Boolean) {
        val had = kept(item); val c = viewer ?: clips
        if (had?.heart == true) {
            if (!off) { c.beat(); return }
            had.heart = false; store.keep(true)
            if (had.inGallery) say("Heart removed. It stays in Saved while you have the MP4.", "Undo") { had.heart = true; store.keep(true); c.chrome() }
            else forget(had, "Removed from Saved")
        } else if (had != null) { had.heart = true; store.keep(true); c.beat(); say("In Saved, under ${had.group}", "Move") { chooseGroup("Move to") { move(had, it) } } }
        else { val s = heart(item); c.beat(); say("In Saved, under ${s.group}", "Move") { chooseGroup("Move to") { move(s, it) } } }
        c.chrome()
    }
    private fun heart(item: Item): Saved {
        val s = Saved(item, topicOf(item), emptyList(), System.currentTimeMillis())
        if (s.group !in store.groups) store.groups += s.group
        store.saved.add(0, s); feed.ranker.learn(item, 3.0); store.keep(true); load(s)
        return s
    }
    /** Addresses run out within hours, so a heart brings the video itself into the app. */
    private fun load(s: Saved) {
        if (s.item.locked || s.uris.isNotEmpty() || !saving.add(s.item.key)) return
        saver.save(s.item, null) { uris ->
            saving -= s.item.key
            if (s !in store.saved || s.inGallery) uris?.let(saver::delete)
            else if (uris != null) { s.uris = uris; store.keep(true); redrawSaved() }
            else if (s.item.site != "x") { store.saved -= s; store.keep(true); (viewer ?: clips).chrome(); redrawSaved(); say("Couldn't keep @${s.item.who}'s post. The address may have run out.", "Open it") { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(s.item.link))) } } }
        }
    }
    /** Takes a post out of Saved. Its files go only once Undo has passed. */
    private fun forget(s: Saved, words: String) {
        store.saved -= s; store.keep(true); redrawSaved()
        var back = false
        say(words, "Undo") { back = true; s.heart = true; if (kept(s.item) == null) { store.saved.add(0, s); store.saved.sortByDescending { it.at } }; store.keep(true); (viewer ?: clips).chrome(); redrawSaved(); load(s) }
        main.postDelayed({ if (!back && s.uris.none { u -> store.saved.any { u in it.uris } }) saver.delete(s.uris) }, 5200)
    }

    private val saving = HashSet<String>()
    /** Puts the MP4, or the pictures, in the phone's gallery. */
    fun onSave(item: Item) {
        val had = kept(item)
        if (item.locked) { say("The creator turned downloads off"); return }
        if (had?.inGallery == true) { say("Already in your gallery", "Share") { share(item) }; return }
        if (!saving.add("mp4 " + item.key)) return
        say(if (item.video) "Saving the MP4" else "Saving the pictures")
        val to = had?.group ?: topicOf(item)
        saver.save(item, to, had?.uris.orEmpty()) { uris ->
            saving -= "mp4 " + item.key
            if (uris == null) say("Couldn't save it. The address may have run out.", "Try again") { grab(item.link) }
            else {
                if (to !in store.groups) store.groups += to
                val now = kept(item)
                if (now != null) { saver.delete(now.uris); now.uris = uris; if (now.group != to) saver.move(now) } else { store.saved.add(0, Saved(item, to, uris, System.currentTimeMillis(), false)); feed.ranker.learn(item, 3.0) }
                store.keep(true); say("Saved to your gallery", "Share") { share(item) }
                redrawSaved()
            }
            (viewer ?: clips).chrome()
        }
    }
    private fun onGif(item: Item, seconds: Int, at: Long) {
        if (item.locked) { say("The creator turned downloads off"); return }
        if (!saving.add("gif")) { say("Still making the last GIF"); return }
        say("Making the GIF")
        saver.gif(item, kept(item)?.uris?.firstOrNull(), at, seconds) { u ->
            saving -= "gif"
            if (u == null) say("That video couldn't be made into a GIF") else say("GIF saved to your gallery", "Share") { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("image/gif").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), null)) }
        }
    }
    private fun onFrame(picture: Bitmap?) {
        if (picture == null) { say("Wait for the picture to load"); return }
        val f = File(File(cacheDir, "out").apply { mkdirs() }, "frame.png")
        f.outputStream().use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
        getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newUri(contentResolver, "frame", own(f))); say("Frame copied. Paste it anywhere")
    }
    private fun own(f: File) = androidx.core.content.FileProvider.getUriForFile(this, "world.campton.ultrafeed.files", f)
    private fun move(s: Saved, to: String) { s.group = to; if (to !in store.groups) store.groups += to; saver.move(s); store.keep(true); say("Moved to $to"); if (tab == "saved" && viewer == null) go("saved") }

    private fun chooseGroup(title: String, then: (String) -> Unit) = sheet(title) { col, d ->
        for (g in store.groups) col.addView(line(g) { d.dismiss(); then(g) })
        val f = Ui.field(this, "New group")
        col.addView(f); col.addView(Ui.key(this, "Add group", true) { val g = Saver.folder(f.text.toString()); if (f.text.isNotBlank()) { if (g !in store.groups) store.groups += g; d.dismiss(); then(g) } }, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(10) })
    }

    /** Saves the post behind a link shared or pasted from one of the sites. */
    fun grab(text: String) {
        val (id, url, key) = Site.linkIn(text) ?: run { say("That isn't an Instagram, TikTok or X link"); return }
        val s = sites.first { it.id == id }
        if (id != "tt" && !s.signedIn) { say("Sign in to ${s.name} first", "Sign in") { openSite(s) }; return }
        say("Getting the video")
        s.open(url, key)
        main.postDelayed({ if (s.wanted != null) { s.wanted = null; s.again(); say("Couldn't find a video at that link", "Open it") { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } } } }, 25_000)
    }
    override fun onPost(site: Site, item: Item) { site.again(); onSave(item) }

    private fun savedScreen() {
        val col = Ui.column(this).apply { setPadding(dp(16), dp(12), dp(16), dp(24)) }
        val link = Ui.field(this, "Paste an Instagram, TikTok or X link").apply { isSingleLine = true; imeOptions = android.view.inputmethod.EditorInfo.IME_ACTION_DONE; setOnEditorActionListener { v, _, _ -> grab(v.text.toString()); setText(""); true } }
        col.addView(LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; addView(link, LinearLayout.LayoutParams(0, Ui.WRAP, 1f)); addView(Ui.key(context, "Save", true) { grab(link.text.toString()); link.setText("") }, LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP).apply { marginStart = dp(8) }) })
        val names = listOf("") + store.groups.sortedBy { g -> store.saved.none { it.group == g } }
        if (group !in names) group = ""
        col.addView(Ui.strip(this, names.map { g -> val n = store.saved.count { g == "" || it.group == g }; Ui.chip(this, (if (g == "") "All" else g) + if (n > 0) "  $n" else "", g == group) { group = g; go("saved") }.apply { if (g != "") setOnLongClickListener { groupMenu(g); true } } }), LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(14); bottomMargin = dp(14) })
        val list = store.saved.filter { group == "" || it.group == group }
        if (list.isEmpty()) col.addView(Ui.text(this, "Press the heart on any post. It's kept here, sorted by topic.", 14.5f, Ui.DIM).apply { setPadding(0, dp(24), 0, 0) })
        else col.addView(Ui.key(this, "Copy list") { copyList(list) }, LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP).apply { bottomMargin = dp(8) })
        val w = (resources.displayMetrics.widthPixels - dp(32) - dp(12)) / 3
        list.take(300).chunked(3).forEachIndexed { r, three ->
            val row = LinearLayout(this)
            three.forEachIndexed { i, s ->
                val v = ImageView(this).apply {
                    scaleType = ImageView.ScaleType.CENTER_CROP; background = Ui.round(Ui.WELL, dp(8).toFloat()); clipToOutline = true; contentDescription = "@${s.item.who}"
                    thumb(this, s)
                    setOnClickListener { openViewer(list, r * 3 + i) }; setOnLongClickListener { savedMenu(s); true }
                }
                row.addView(Ui.weigh(v), LinearLayout.LayoutParams(w, w * 4 / 3).apply { if (i > 0) marginStart = dp(6) })
            }
            col.addView(row, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(6) })
        }
        screen.addView(ScrollView(this).apply { addView(col) })
    }
    /** What Saved is showing, as plain words to paste anywhere. */
    fun copyList(list: List<Saved>) {
        getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("list", Saved.asText(list)))
        say("${list.size} copied. Paste the list anywhere")
    }
    /** Small pictures come from the saved files, because the sites' own cover addresses run out. */
    private fun thumb(v: ImageView, s: Saved): Unit = if (s.uris.isEmpty() || (!s.item.video && !s.inGallery)) { v.load(s.uris.firstOrNull()?.let(Uri::parse) ?: app.rewrite(Uri.parse(s.item.cover))); Unit } else app.io.execute {
        val uri = Uri.parse(s.uris[0])
        val b = runCatching { contentResolver.loadThumbnail(uri, android.util.Size(360, 480), null) }.getOrNull()
            ?: runCatching { android.media.MediaMetadataRetriever().run { try { setDataSource(this@MainActivity, uri); getScaledFrameAtTime(0, 0, 360, 480) } finally { release() } } }.getOrNull()
        main.post { if (b != null) v.setImageBitmap(b) }
    }
    private fun savedMenu(s: Saved) = sheet("@${s.item.who}") { col, d ->
        fun add(label: String, go: () -> Unit) = col.addView(line(label) { d.dismiss(); go() })
        add("Move to another topic") { chooseGroup("Move to") { move(s, it) } }
        if (!s.inGallery && !s.item.locked) add(if (s.item.video) "Save MP4 to the gallery" else "Save to the gallery") { onSave(s.item) }
        add("Share") { share(s.item) }
        add("Copy link") { getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("link", s.item.link)); say("Link copied") }
        add("Delete") {
            forget(s, "Deleted")
        }
    }
    private fun groupMenu(g: String) = sheet(g) { col, d ->
        val f = Ui.field(this, "Name", g)
        col.addView(f)
        col.addView(line("Rename") { val n = Saver.folder(f.text.toString()); if (f.text.isNotBlank() && n !in store.groups) { store.groups[store.groups.indexOf(g)] = n; store.saved.filter { it.group == g }.forEach { it.group = n; saver.move(it) }; if (store.group == g) store.group = n; group = n; store.keep(true); d.dismiss(); go("saved") } })
        if (store.saved.none { it.group == g }) col.addView(line("Remove group") { store.groups -= g; if (store.group == g) store.group = ""; group = ""; store.keep(true); d.dismiss(); go("saved") })
    }

    private fun openViewer(list: List<Saved>, at: Int) {
        val v = Clips(this, this)
        viewer = v
        body.addView(v, Ui.at(Ui.FILL, Ui.FILL))
        v.addView(Ui.iconKey(this, "close", "Close") { closeViewer() }.apply { background = Ui.round(Ui.GLASS, dp(22).toFloat()) }, Ui.at(dp(44), dp(44), Gravity.START or Gravity.TOP).apply { topMargin = top + dp(8); marginStart = dp(12) })
        v.reset(list.map { Clips.Entry(it.item, it.uris.ifEmpty { null }) }, at)
        playing()
    }
    private fun closeViewer() { val v = viewer ?: return; viewer = null; v.run(false); v.release(); body.removeView(v); if (tab == "saved") go("saved") }

    /* News */

    private var topic = ""
    private val unfolded = HashSet<String>()
    /** Headlines that weren't in the briefing read before this one. */
    private var newTitles: Set<String> = emptySet()
    private fun getNews(now: Boolean) = app.news.get(now) { tabs(); if (tab == "news") redrawNews(); if (now && app.news.failed && app.news.brief != null) say("Couldn't check for a newer briefing") }
    private fun redrawNews() { val y = (screen.getChildAt(0) as? ScrollView)?.scrollY ?: 0; screen.removeAllViews(); newsScreen(); (screen.getChildAt(0) as? ScrollView)?.let { s -> s.post { s.scrollTo(0, y) } } }
    private fun away(url: String) { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }.onFailure { say("No browser to open that with") } }

    private fun newsScreen() {
        val col = Ui.column(this).apply { setPadding(dp(16), dp(16), dp(16), dp(28)) }
        fun add(v: View, gap: Int = 8, to: LinearLayout = col) = to.addView(v, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(gap) })
        val b = app.news.brief
        screen.addView(ScrollView(this).apply { addView(col) })
        if (b == null) {
            add(Ui.text(this, if (app.news.failed) "The briefing didn't load" else "Getting the briefing", 21f, Ui.FG, true))
            if (app.news.failed) add(Ui.row(this, 8, Ui.key(this, "Try again", true) { getNews(true); redrawNews() }), 14) else getNews(false)
            return
        }
        if (store.newsMade != b.made) {
            newTitles = if (store.newsTitles.isEmpty()) emptySet() else b.stories.map { it.title }.toSet() - store.newsTitles.toSet()
            store.newsMade = b.made; store.newsTitles = b.stories.map { it.title }; store.keep()
        }
        val day = java.time.LocalDate.parse(b.date)
        add(Ui.text(this, day.format(java.time.format.DateTimeFormatter.ofPattern("EEEE, MMMM d")), 24f, Ui.FG, true), 0)
        val late = if (day < java.time.LocalDate.now()) " Today's isn't out yet." else ""
        add(Ui.text(this, "Updated ${android.text.format.DateUtils.getRelativeTimeSpanString(b.made, System.currentTimeMillis(), android.text.format.DateUtils.MINUTE_IN_MILLIS)}.$late", 13.5f, Ui.DIM), 6)
        val topics = Brief.TOPICS.filter { (id) -> b.stories.any { it.topic == id } }
        if (topics.none { it.first == topic }) topic = ""
        add(Ui.strip(this, (listOf("" to "All") + topics).map { (id, name) -> Ui.chip(this, name, topic == id) { topic = id; screen.removeAllViews(); newsScreen() } } + Ui.chip(this, "Check now", false) { say("Checking"); getNews(true) }), 14)
        for (s in b.stories) if (topic == "" || s.topic == topic) add(story(s), 12)
        add(Ui.text(this, "That's everything. Written by AI from the linked reports, so open a source before you rely on a detail.", 12.5f, Ui.DIM), 20)
    }

    /** Folded, a story is its headline, what happened and the two sides. A tap opens the rest. */
    private fun story(s: Brief.Story): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; background = Ui.round(Ui.CARD, dp(18).toFloat()); setPadding(dp(16), dp(14), dp(16), dp(14))
        val open = s.title in unfolded
        fun add(v: View, gap: Int = 8) = addView(v, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(gap) })
        fun part(name: String, words: String) { add(Ui.text(context, name, 13.5f, Ui.FG, true), 14); add(Ui.text(context, words, 14.5f, Ui.DIM), 4) }
        val kind = Brief.TOPICS.first { it.first == s.topic }.second
        add(Ui.text(context, if (s.title in newTitles) "$kind, new" else kind, 12.5f, if (s.title in newTitles) Ui.CLAUDE else Ui.DIM, true), 0)
        add(Ui.text(context, s.title, 17.5f, Ui.FG, true), 6)
        add(Ui.text(context, s.what, 14.5f, Ui.FG))
        if (open) part("Why it matters", s.why)
        for (v in s.views) add(LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL; background = Ui.round(Ui.KEY, dp(12).toFloat()); setPadding(dp(12), dp(10), dp(12), dp(10))
            addView(Ui.text(context, v.side, 14f, Ui.FG, true))
            if (open) { addView(Ui.text(context, v.say, 14f, Ui.FG).apply { setPadding(0, dp(6), 0, 0) }); addView(Ui.text(context, v.who, 12.5f, Ui.DIM).apply { setPadding(0, dp(6), 0, 0) }); setOnClickListener { away(v.url) } }
        }, if (v === s.views[0]) 12 else 6)
        if (open) {
            s.poll?.let { p -> part("What people think", p.name); getChildAt(childCount - 1).setOnClickListener { away(p.url) } }
            if (s.next.isNotEmpty()) part("What's next", s.next)
            if (s.note.isNotEmpty()) add(Ui.text(context, s.note, 13f, Ui.DIM), 12)
            add(Ui.strip(context, s.sources.map { x -> Ui.chip(context, x.name, false) { away(x.url) } }), 14)
        } else add(Ui.text(context, "Read both sides", 13.5f, Ui.DIM, true), 12)
        setOnClickListener { if (!unfolded.remove(s.title)) unfolded += s.title; redrawNews() }
    }

    /* Claude */

    override fun onClaude(item: Item, picture: Bitmap?) {
        if (picture == null) { say("Wait for the picture to load"); return }
        tray.add(picture, item.link); feed.ranker.learn(item, 1.5); tabs()
        say("${tray.pictures.size} for Claude", "Open") { go("claude") }
    }
    private fun addPictures(uris: List<Uri>) {
        if (uris.isEmpty()) return
        app.io.execute { val n = uris.count { tray.add(it) }; main.post { if (n < uris.size) say("${uris.size - n} couldn't be opened"); go("claude") } }
    }

    /** A flick of the phone: keep the post, and line it up for Claude with what to do with it. */
    private val tilt by lazy { Tilt(this) { flicked() } }
    fun flicked() {
        val c = viewer ?: clips
        if (!front || c.wide || !hasWindowFocus() || shownSite != null || (tab != "feed" && viewer == null)) return
        val item = c.now ?: return
        val picture = c.clip?.piece?.frame() ?: run { say("Wait for the picture to load"); return }
        if (tray.has(item.link)) { say("Already lined up for Claude", "Send now") { sendTray() }; return }
        tray.add(picture, item.link); feed.ranker.learn(item, 1.5); tabs(); c.hop()
        if (tray.note.isBlank()) tray.note = "Look at each post, tell me in a line what it is and why it might be useful, and sort them into groups: ${store.groups.joinToString(", ")}, or a better one. End with a list I can save."
        if (kept(item) == null) { heart(item); c.chrome() }
        say("Saved. ${tray.pictures.size} for Claude", "Send now") { sendTray() }
    }
    private fun sendTray() {
        val project = store.projects.firstOrNull { it.name == store.project }?.name.orEmpty()
        if (tray.pictures.isEmpty() && tray.note.isBlank()) say("Add a picture or a note first")
        else if (tray.send(project, tray.note)) say("Handed to Claude", "Clear these") { tray.pictures.forEach(tray::remove); tray.note = ""; if (tab == "claude") go("claude") else tabs() }
        else say("Install the Claude app first")
    }

    private fun claudeScreen() {
        val col = Ui.column(this).apply { setPadding(dp(16), dp(12), dp(16), dp(24)) }
        fun add(v: View, gap: Int = 14) = col.addView(v, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(gap) })
        val pics = tray.pictures
        val shots = pics.map { f -> FrameLayout(this).apply {
            addView(ImageView(context).apply { scaleType = ImageView.ScaleType.CENTER_CROP; background = Ui.round(Ui.WELL, dp(10).toFloat()); clipToOutline = true; load(f) { size(400, 520) } }, Ui.at(Ui.FILL, Ui.FILL))
            addView(Ui.iconKey(context, "close", "Remove picture", 16) { tray.remove(f); go("claude") }.apply { background = Ui.round(Ui.GLASS, dp(16).toFloat(), 0) }, Ui.at(dp(32), dp(32), Gravity.END or Gravity.TOP).apply { topMargin = dp(4); marginEnd = dp(4) })
        } }
        val more = Ui.iconKey(this, "plus", "Add pictures") { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }.apply { background = Ui.round(Ui.KEY, dp(10).toFloat()) }
        col.addView(Ui.strip(this, shots + more).also { s -> val r = s.getChildAt(0) as LinearLayout; for (i in 0 until r.childCount) r.getChildAt(i).layoutParams.apply { width = dp(108); height = dp(140) } })
        if (pics.isEmpty()) add(Ui.text(this, "Press the Claude key on a post, or flick the phone forward, to line it up here. You can add your own pictures too.", 14.5f, Ui.DIM))

        if (store.projects.none { it.name == store.project }) store.project = store.projects.firstOrNull()?.name ?: ""
        add(Ui.text(this, "Project", 13f, Ui.DIM, true), 20)
        add(Ui.strip(this, store.projects.map { p -> Ui.chip(this, p.name, p.name == store.project) { store.project = p.name; store.keep(); go("claude") }.apply { setOnLongClickListener { projectSheet(p); true } } } + Ui.chip(this, "Add", false) { projectSheet(null) }), 8)
        val words = Ui.field(this, "What should Claude do with it?", tray.note).apply { minLines = 3; gravity = Gravity.TOP; doAfterTextChanged { tray.note = it.toString() } }
        add(words)
        val project = store.projects.firstOrNull { it.name == store.project }
        add(Ui.key(this, "Send to the Claude app", true, "claude", Ui.CLAUDE) { sendTray() })
        add(Ui.key(this, "Copy picture and open ${project?.name ?: "project"}") {
            val link = project?.link.orEmpty()
            if (link.isEmpty()) { say("Add this project's link first"); if (project != null) projectSheet(project) }
            else if (!tray.open(link, tray.note, tray.pictures.lastOrNull())) say("Nothing on this phone opens that link")
        }, 10)
        add(Ui.text(this, "Claude doesn't let other apps choose the project for you. Send starts in the Claude app with the project named in the message. The second key opens the project itself, with your newest picture ready to paste.", 12.5f, Ui.DIM), 12)
        screen.addView(ScrollView(this).apply { addView(col) })
    }
    private fun projectSheet(p: Project?) = sheet(if (p == null) "Add project" else p.name) { col, d ->
        val name = Ui.field(this, "Name", p?.name.orEmpty()); val link = Ui.field(this, "Link, such as https://claude.ai/project/…", p?.link.orEmpty())
        col.addView(name); col.addView(link, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(8) })
        col.addView(Ui.key(this, "Keep", true) {
            val l = Tray.projectLink(link.text.toString()); val n = name.text.toString().trim()
            if (n.isEmpty()) name.error = "Give it a name" else if (l == null) link.error = "Use a claude.ai link" else {
                val at = store.projects.indexOf(p); if (at >= 0) store.projects[at] = Project(n, l) else store.projects += Project(n, l)
                store.project = n; store.keep(true); d.dismiss(); go("claude")
            }
        }, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(10) })
        if (p != null) col.addView(line("Remove") { store.projects -= p; store.keep(true); d.dismiss(); go("claude") })
    }

    /* Mix */

    private fun mixScreen() {
        val col = Ui.column(this).apply { setPadding(dp(16), dp(12), dp(16), dp(28)) }
        settings(col, 4, {}) { val y = (screen.getChildAt(0) as ScrollView).scrollY; screen.removeAllViews(); mixScreen(); (screen.getChildAt(0) as ScrollView).let { s -> s.post { s.scrollTo(0, y) } }; store.keep() }
        screen.addView(ScrollView(this).apply { addView(col) })
    }

    /** Every setting, for the Mix tab and the pane over a video. [leave] closes what they're in, [again] redraws it after a change. */
    /** Every topic is one tap: white shows, dark stays out. */
    private fun topicSwitches(col: LinearLayout, first: Int = 0, again: () -> Unit) {
        fun add(v: View, gap: Int) = col.addView(v, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(gap) })
        add(Ui.text(this, "Topics", 15f, Ui.FG, true), first)
        add(Ui.flow(this, Topic.entries.map { t -> Ui.chip(this, t.label, t.name in store.topics) { if (!store.topics.remove(t.name)) store.topics += t.name; again() } }), 10)
        add(Ui.text(this, "White shows. Dark stays out.", 13.5f, Ui.DIM), 10)
        add(Ui.flow(this, listOf(Ui.chip(this, "Posts it can't place", store.unsure) { store.unsure = !store.unsure; again() }, Ui.chip(this, "TikTok's topic pages", store.tags) { store.tags = !store.tags; again() })), 14)
        add(Ui.text(this, "Posts it can't place only fill gaps. Topic pages let Ultrafeed look on TikTok for the topics that are on, not just in your For You feed.", 13.5f, Ui.DIM), 10)
    }
    private fun settings(col: LinearLayout, first: Int, leave: () -> Unit, again: () -> Unit) {
        fun add(v: View, gap: Int = 8) = col.addView(v, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { topMargin = dp(gap) })
        fun head(s: String) = add(Ui.text(this, s, 15f, Ui.FG, true), 26)
        topicSwitches(col, first, again)
        for (s in sites) {
            add(Ui.text(this, "", 15f, Ui.FG, true).apply { text = Ui.beside(context, s.id, s.name + if (s.signedIn) ", signed in" else "", Ui.FG) }, 26)
            add(Ui.strip(this, Page.entries.filter { it.site == s.id }.map { p -> Ui.chip(this, p.label, p.name in store.pages) { if (!store.pages.remove(p.name)) store.pages += p.name; again() } } + Ui.chip(this, if (s.signedIn) "Open site" else "Sign in", false) { leave(); openSite(s) }))
        }
        add(Ui.text(this, "X is the strictest: it can suspend an account for pages that scroll themselves. Ultrafeed goes slower there, but a second account is safer.", 13.5f, Ui.DIM), 10)
        if (tilt.there) {
            head("Flick forward")
            add(Ui.strip(this, listOf(Ui.chip(this, "Saves and sends to Claude", store.tilt) { store.tilt = !store.tilt; tilt.listen(store.tilt); again() })))
            add(Ui.text(this, "Tip the top of the phone away from you, quickly. The post is saved and lined up for Claude to explain and sort.", 13.5f, Ui.DIM))
        }
        head("Order")
        for (o in Order.entries) add(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; val on = store.order == o; isSelected = on
            background = Ui.round(if (on) Ui.KEY else Ui.CARD, dp(12).toFloat(), if (on) Ui.FG else Ui.LINE, if (on) dp(1.5) else 1); setPadding(dp(14), dp(12), dp(14), dp(12))
            addView(Ui.text(context, o.label, 14.5f, Ui.FG, true)); addView(Ui.text(context, o.about, 13f, Ui.DIM).apply { setPadding(0, dp(4), 0, 0) })
            setOnClickListener { store.order = o; again() }
        })
        head("Your own words")
        add(Ui.field(this, "More of: ceramics, game ui, @name", store.more).apply { doAfterTextChanged { store.more = it.toString(); store.keep() } })
        add(Ui.field(this, "None of: politics, @name", store.less).apply { doAfterTextChanged { store.less = it.toString(); store.keep() } })
        head("Length")
        add(Ui.strip(this, listOf(0 to "Any", 30 to "Up to 30 s", 60 to "Up to 1 min", 180 to "Up to 3 min").map { (n, l) -> Ui.chip(this, l, store.maxSeconds == n) { store.maxSeconds = n; again() } }))
        head("Pictures")
        add(Ui.strip(this, listOf(true to "Videos and pictures", false to "Only videos").map { (b, l) -> Ui.chip(this, l, store.photos == b) { store.photos = b; again() } }))
        if (store.hidden.isNotEmpty()) { head("Hidden people"); add(Ui.strip(this, store.hidden.map { h -> Ui.chip(this, "@${h.substringAfter(":")}  ×", false) { store.hidden -= h; again() } })) }
        head("What it has learned")
        val liked = store.taste.filter { it.value > 1 && it.key.startsWith("#") }.entries.sortedByDescending { it.value }.take(8).joinToString(", ") { it.key.drop(1) }
        add(Ui.text(this, if (liked.isEmpty()) "Nothing yet. It learns from what you finish, save and skip." else "You lean toward $liked.", 13.5f, Ui.DIM))
        if (store.taste.isNotEmpty()) add(Ui.row(this, 8, Ui.chip(this, "Start over", false) { val old = HashMap(store.taste); store.taste.clear(); again(); leave(); say("Forgotten", "Undo") { store.taste.putAll(old); if (tab == "mix") again() } }))
        head("Version ${BuildConfig.VERSION_NAME}")
        add(Ui.strip(this, listOf(Ui.chip(this, "Updates itself", updater.on) { updater.on = !updater.on; again() }, Ui.chip(this, "Check now", false) { leave(); lookForUpdate() })))
        val ask = updater.on && !updater.allowed
        if (ask) add(Ui.key(this, "Allow updates", true) { leave(); allowUpdates() })
        add(Ui.text(this, if (ask) "Android needs your yes once: turn on the switch for Ultrafeed. Then new versions install by themselves." else if (updater.on) "New versions arrive over Wi-Fi and install while you're not using the app." else "New versions wait until you press Check now.", 13.5f, Ui.DIM))
    }

    /* Updates */

    /** Android wants a yes: always before Android 12, and otherwise when it decides to. */
    private fun askUpdate() {
        val q = updater.question ?: return
        Updater.question = null
        say("An update is ready", "Install") { runCatching { startActivity(q) } }
    }
    private var asking = false
    /** Opens Android's own switch for this app. Android may close the app when it's turned on. */
    private fun allowUpdates() {
        asking = true
        runCatching { startActivity(Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName"))) }
            .onFailure { say("Open Android's settings and allow Ultrafeed to install unknown apps") }
    }
    private fun lookForUpdate() {
        say("Checking")
        app.io.execute {
            val state = updater.run(true) { true }
            main.post { when (state) {
                Updater.State.CURRENT -> say("You have the newest version")
                Updater.State.OFFLINE -> say("Couldn't reach the update page")
                else -> say("Installing. Ultrafeed will close.")
            } }
        }
    }

    /* The sites themselves */

    fun openSite(s: Site) {
        shownSite = s
        root.findViewWithTag<View>("stack").visibility = View.INVISIBLE
        webBar.removeAllViews(); webBar.visibility = View.VISIBLE
        webBar.addView(Ui.text(this, "", 15f, Ui.FG, true).apply { text = Ui.beside(context, s.id, s.name, Ui.FG) }, LinearLayout.LayoutParams(0, Ui.WRAP, 1f))
        webBar.addView(Ui.key(this, "Done") { closeSite() }, LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP).apply { topMargin = dp(4); bottomMargin = dp(4) })
        s.show(!s.signedIn)
        ViewCompat.requestApplyInsets(root); playing()
    }
    fun closeSite() {
        val s = shownSite ?: return
        shownSite = null
        s.hide(); webs.setPadding(0, 0, 0, 0); webBar.visibility = View.GONE
        root.findViewWithTag<View>("stack").visibility = View.VISIBLE
        budget = 30; looked = "?"; look()
        if (tab == "mix") go("mix")
        playing()
    }

    @Suppress("DEPRECATION")
    private fun receive(i: Intent?) {
        when {
            i == null -> {}
            i.type == "text/plain" -> i.getStringExtra(Intent.EXTRA_TEXT)?.let(::grab)
            i.type?.startsWith("image/") == true -> addPictures(if (i.action == Intent.ACTION_SEND_MULTIPLE) i.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM).orEmpty() else listOfNotNull(i.getParcelableExtra(Intent.EXTRA_STREAM)))
        }
    }
}
