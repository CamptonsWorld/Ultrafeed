package world.campton.ultrafeed

import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.SystemClock
import android.webkit.CookieManager
import android.webkit.WebResourceResponse
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.ByteArrayInputStream
import java.io.File
import java.util.concurrent.atomic.AtomicInteger

/** The whole app on a stand-in Instagram and TikTok: made-up posts, real page scripts, real player, real files. */
@RunWith(AndroidJUnit4::class)
class FeedTest {
    private val ins = InstrumentationRegistry.getInstrumentation()
    private val app = ins.targetContext.applicationContext as App
    private val out = File(app.getExternalFilesDir(null), "shots").apply { mkdirs() }
    private val asked = AtomicInteger()

    private fun ig(n: Int, extra: String = "") = """{"code":"IGPOST$n","media_type":2,"product_type":"clips","like_count":4821,"taken_at":${1766000000 + n},"video_duration":6,"user":{"username":"ig_person$n"},"caption":{"text":"clay number $n"},
        "image_versions2":{"candidates":[{"url":"https://scontent.cdninstagram.com/p${n % 4 + 1}.jpg?n=$n","width":360,"height":640}]},"video_versions":[{"url":"https://scontent.cdninstagram.com/v${n % 4 + 1}.mp4?n=$n&oe=7FFFFFFF","width":360,"height":640}]$extra}"""
    private fun tt(n: Int, extra: String = "") = """{"id":"75000000000000000$n","desc":"wheel $n","createTime":"${1766000500 + n}","author":{"uniqueId":"tt.person$n"},"stats":{"diggCount":4821},"video":{"duration":6,"width":360,"height":640,"cover":"https://p16.tiktokcdn.com/p${n % 4 + 1}.jpg?n=$n",
        "playAddr":"https://v16-webapp-prime.tiktok.com/v${n % 4 + 1}.mp4?n=$n&expire=2147483000","downloadAddr":"https://v16-webapp-prime.tiktok.com/watermarked.mp4"}$extra}"""
    private val slides = """{"code":"IGSLIDES","media_type":8,"user":{"username":"ig_slides"},"taken_at":1766000900,"image_versions2":{"candidates":[{"url":"https://scontent.cdninstagram.com/p1.jpg?s=1","width":360,"height":640}]},"carousel_media":[
        {"image_versions2":{"candidates":[{"url":"https://scontent.cdninstagram.com/p1.jpg?s=1","width":360,"height":640}]}},{"image_versions2":{"candidates":[{"url":"https://scontent.cdninstagram.com/p2.jpg?s=2","width":360,"height":640}]}}]}"""

    private fun page(path: String): Pair<String, String>? = when {
        path == "/" -> "text/html" to """<!doctype html><script type="application/json">{"f":[{"node":{"media":${ig(1)},"ad":null}},{"node":{"media":$slides}},{"node":{"ad":{"m":${ig(90)}}}}]}</script><body style="height:4000px"><script>let n=1,b=0;addEventListener('scroll',()=>{if(b)return;b=1;fetch('/graphql/query?n='+(++n)).then(r=>r.json()).then(()=>{document.body.style.height=(4000*n)+'px';b=0})})</script>"""
        path.startsWith("/graphql") -> { val k = 10 + asked.getAndIncrement() * 3; "application/json" to """{"data":{"edges":[{"node":{"media":${ig(k)}}},{"node":{"media":${ig(k + 1)}}},{"node":{"media":${ig(k + 2, ",\"ad_id\":\"9\"")}}}]}}""" }
        path.startsWith("/foryou") -> "text/html" to """<!doctype html><body style="margin:0;overflow:hidden"><main style="height:100vh;overflow-y:scroll"><div id="d" style="height:3000px"></div></main><script>let n=0,b=0;const load=()=>{b=1;const x=new XMLHttpRequest();x.open('GET','/api/recommend/item_list/?n='+(++n));x.onload=()=>{d.style.height=3000*(n+1)+'px';b=0};x.send()};load();document.querySelector('main').addEventListener('scroll',()=>b||load())</script>"""
        path.startsWith("/api/recommend") -> { val k = 10 + asked.getAndIncrement() * 3; "application/json" to """{"itemList":[${tt(k)},${tt(k + 1)},${tt(k + 2, ",\"isAd\":true")}]}""" }
        path.startsWith("/@bo/video/") -> "text/html" to """<!doctype html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{"s":{"itemInfo":{"itemStruct":${tt(77)}}}}</script>"""
        else -> null
    }

    private fun <T> ui(f: () -> T): T { var r: Result<T>? = null; ins.runOnMainSync { r = runCatching(f) }; return r!!.getOrThrow() }
    private fun until(what: String, seconds: Int = InstrumentationRegistry.getArguments().getString("seconds", "90").toInt(), f: () -> Boolean) {
        val end = SystemClock.elapsedRealtime() + seconds * 1000
        while (SystemClock.elapsedRealtime() < end) { if (ui(f)) return; SystemClock.sleep(250) }
        shot("failed"); fail("Never happened: $what")
    }
    private fun shot(name: String) { SystemClock.sleep(700); ins.uiAutomation.takeScreenshot()?.let { b -> File(out, "$name.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) } } }

    @Test fun oneFeedFromTwoSites() {
        val media = File(app.filesDir, "standin").apply { mkdirs() }
        for (f in listOf(1, 2, 3, 4).flatMap { listOf("v$it.mp4", "p$it.jpg") }) File(media, f).outputStream().use { ins.context.assets.open(f).copyTo(it) }
        val fetched = java.util.Collections.synchronizedList(ArrayList<String>())
        ui {
            CookieManager.getInstance().removeAllCookies(null)
            app.rewrite = { u -> if (u.scheme == "https") { fetched += u.toString(); Uri.fromFile(File(media, u.lastPathSegment!!)) } else u }
            Site.standIn = { r -> (page(r.url.path!!) ?: ("text/plain" to "")).let { (type, body) -> WebResourceResponse(type, "utf-8", ByteArrayInputStream(body.toByteArray())) } }
        }
        val act = ins.startActivitySync(Intent(app, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        shot("1-start")
        assertTrue("nothing before sign-in", ui { act.clips.list.isEmpty() && asked.get() == 0 })

        ui { for (s in listOf("instagram", "tiktok")) CookieManager.getInstance().setCookie("https://www.$s.com", "sessionid=aaaaaaaaaaaaaaaaaaaa; Path=/; Secure") }
        until("both sites feed one list") { act.clips.list.size + act.feed.waiting >= 8 && act.clips.list.map { it.item.site }.toSet().size == 2 }
        until("a video plays") { (act.clips.clip?.bar?.currentPosition ?: 0) > 300 || act.clips.now?.video == false }
        shot("2-feed")

        repeat(4) { val at = ui { act.clips.index }; SystemClock.sleep(1200); ui { act.clips.pager.currentItem = at + 1 }; until("swipe ${it + 1}") { act.clips.index == at + 1 } }
        assertTrue("left posts count as seen", ui { app.store.seen.size >= 4 })
        assertTrue("no ads", ui { act.clips.list.none { it.item.key == "ig:IGPOST90" || it.item.key.endsWith("POST12") } })
        until("still playing") { act.clips.now?.video == false || (act.clips.clip?.bar?.currentPosition ?: 0) > 300 }

        ui { act.clips.now!!.let { act.onSave(it, false) } }
        until("saved") { app.store.saved.size == 1 }
        val s = ui { app.store.saved[0] }
        val size = app.contentResolver.openAssetFileDescriptor(Uri.parse(s.uris[0]), "r")!!.use { it.length }
        assertTrue("whole file: $size", media.listFiles()!!.any { it.length() == size })
        shot("3-saved-it")

        ui { act.clips.now!!.let { act.onClaude(it, act.clips.clip!!.piece!!.frame()) } }
        ui { act.go("claude") }; shot("4-claude")
        ui { act.go("mix") }; shot("5-mix")

        ui { act.go("feed"); act.grab("Look https://www.tiktok.com/@bo/video/7500000000000000077?x=1") }
        until("a pasted link is saved") { app.store.saved.any { it.item.key == "tt:7500000000000000077" } }
        ui { act.go("saved") }; SystemClock.sleep(2500); shot("6-saved")
        assertTrue("never the watermarked copy", fetched.none { "watermarked" in it })
        assertTrue("the page behind stays put", ui { act.sites.all { !it.shown } })
    }

    /** Every screen with posts handed in directly, for looking at the design. */
    @Test fun screens() {
        val media = File(app.filesDir, "standin").apply { mkdirs() }
        for (f in listOf(1, 2, 3, 4).flatMap { listOf("v$it.mp4", "p$it.jpg") }) File(media, f).outputStream().use { ins.context.assets.open(f).copyTo(it) }
        ui {
            app.rewrite = { u -> if (u.scheme == "https") Uri.fromFile(File(media, u.lastPathSegment!!)) else u }
            Site.standIn = { WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0))) }
            CookieManager.getInstance().removeAllCookies(null)
        }
        val act = ins.startActivitySync(Intent(app, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        shot("a-start")
        ui { for (s in listOf("instagram", "tiktok")) CookieManager.getInstance().setCookie("https://www.$s.com", "sessionid=aaaaaaaaaaaaaaaaaaaa; Path=/; Secure") }
        val now = System.currentTimeMillis()
        val posts = (20..31).map { n -> Item(if (n % 2 == 0) "ig:LOOK$n" else "tt:75000000000000000$n", if (n % 2 == 0) "ig" else "tt", if (n % 2 == 0) "https://www.instagram.com/reel/LOOK$n/" else "https://www.tiktok.com/@a/video/75000000000000000$n",
            listOf("clay.studio", "pixelgarden", "boxmaker", "nightdrive")[n % 4], "Throwing a tall vase #clay", "https://scontent.cdninstagram.com/p${n % 4 + 1}.jpg?look=$n", listOf(Media(true, listOf("https://scontent.cdninstagram.com/v${n % 4 + 1}.mp4?look=$n"), 360, 640)), 6000, now - n, "", now) }
        ui { act.onItems(act.sites[0], posts) }
        until("plays") { (act.clips.clip?.bar?.currentPosition ?: 0) > 300 }
        shot("b-feed")
        slide(act, .75f, .1f) {}
        assertFalse("sliding left to the end is silent", ui { app.store.sound })
        slide(act, .15f, .75f) { shot("b-volume") }
        assertTrue("sliding right brings the sound back", ui { app.store.sound })
        assertTrue("and loud", app.getSystemService(android.media.AudioManager::class.java).let { it.getStreamVolume(3) > it.getStreamMaxVolume(3) / 2 })
        assertEquals("the feed stays on the same post", 0, ui { act.clips.index })
        for (k in 0..9) {
            ui { act.onSave(act.clips.now!!, false) }
            until("saved $k") { app.store.saved.size > k }
            if (k == 0) shot("c-saved")
            if (k < 2) { until("picture") { act.clips.clip?.piece?.frame() != null }; ui { act.onClaude(act.clips.now!!, act.clips.clip!!.piece!!.frame()) } }
            val at = ui { act.clips.index }; ui { act.clips.pager.currentItem = at + 1 }; until("next") { act.clips.index == at + 1 }
        }
        until("picture") { act.clips.clip?.piece?.frame() != null && act.hasWindowFocus() }
        ui { act.flicked() }; shot("d-flick")
        until("a flick saves the post") { app.store.saved.size > 10 }
        assertEquals("and lines it up for Claude", 3, File(app.filesDir, "tray").list()!!.size)
        ui { act.flicked() }
        assertEquals("only once", 3, File(app.filesDir, "tray").list()!!.size)
        ui { act.onMore(act.clips.now!!) }; shot("d-more")
        assertTrue("the strip is wide", ui { act.clips.wide })
        ins.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK)
        until("Back closes it") { !act.clips.wide }; shot("d-narrow")
        ui { act.go("saved") }
        until("saved posts show a picture") { pictures(act.window.decorView, "@") >= 9 }; shot("e-group"); ui { act.go("claude") }; shot("f-claude"); ui { act.go("mix") }; shot("g-mix")
    }

    private fun slide(act: MainActivity, from: Float, to: Float, held: () -> Unit) {
        val v = act.window.decorView; val y = v.height * .4f; val t = SystemClock.uptimeMillis()
        fun touch(what: Int, x: Float) = ins.sendPointerSync(android.view.MotionEvent.obtain(t, SystemClock.uptimeMillis(), what, x * v.width, y, 0))
        touch(0, from); for (i in 1..12) touch(2, from + (to - from) * i / 12); held(); touch(1, to); SystemClock.sleep(300)
    }

    private fun pictures(v: android.view.View, label: String): Int = if (v is android.view.ViewGroup) (0 until v.childCount).sumOf { pictures(v.getChildAt(it), label) }
        else if (v is android.widget.ImageView && v.contentDescription?.startsWith(label) == true && v.drawable != null) 1 else 0
}
