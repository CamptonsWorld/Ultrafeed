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
    private val askedX = AtomicInteger()
    private val tagged = AtomicInteger()
    private fun cookies() = ui { for ((s, c) in listOf("instagram.com" to "sessionid", "tiktok.com" to "sessionid", "x.com" to "auth_token")) CookieManager.getInstance().setCookie(if (s == "x.com") "https://x.com" else "https://www.$s", "$c=aaaaaaaaaaaaaaaaaaaa; Path=/; Secure") }
    private val brief = """{"date":"2026-12-30","made":"2026-12-30T19:23:17Z","stories":[${listOf("world" to "Two harbors reopen after a week of storms", "ai" to "A lab publishes its safety tests", "america" to "Congress sets a vote on rail money").joinToString(",") { (t, h) -> """{"topic":"$t","title":"$h","what":"A made-up story for the test, with enough words in it to fill a few lines on the phone the way a real one does.","why":"It shows how the page reads.","views":[{"side":"It came too late","who":"A made-up critic","say":"They say it should have happened sooner.","url":"https://a.example/1"},{"side":"It was the right time","who":"A made-up supporter","say":"They say waiting made it safer.","url":"https://b.example/1"}],"next":"More next week.","sources":[{"name":"Paper A","url":"https://a.example/1"},{"name":"Paper B","url":"https://b.example/1"}]}""" }}]}"""

    private fun ig(n: Int, extra: String = "") = """{"code":"IGPOST$n","media_type":2,"product_type":"clips","like_count":4821,"taken_at":${1766000000 + n},"video_duration":6,"user":{"username":"ig_person$n"},"caption":{"text":"robot arm number $n #engineering"},
        "image_versions2":{"candidates":[{"url":"https://scontent.cdninstagram.com/p${n % 4 + 1}.jpg?n=$n","width":360,"height":640}]},"video_versions":[{"url":"https://scontent.cdninstagram.com/v${n % 4 + 1}.mp4?n=$n&oe=7FFFFFFF","width":360,"height":640}]$extra}"""
    private fun tt(n: Int, extra: String = "") = """{"id":"75000000000000000$n","desc":"wheel $n","diversificationLabels":["Science","Education"],"createTime":"${1766000500 + n}","author":{"uniqueId":"tt.person$n"},"stats":{"diggCount":4821},"video":{"duration":6,"width":360,"height":640,"cover":"https://p16.tiktokcdn.com/p${n % 4 + 1}.jpg?n=$n",
        "playAddr":"https://v16-webapp-prime.tiktok.com/v${n % 4 + 1}.mp4?n=$n&expire=2147483000","downloadAddr":"https://v16-webapp-prime.tiktok.com/watermarked.mp4"}$extra}"""
    private val slides = """{"code":"IGSLIDES","media_type":8,"user":{"username":"ig_slides"},"caption":{"text":"how it works #engineering"},"taken_at":1766000900,"image_versions2":{"candidates":[{"url":"https://scontent.cdninstagram.com/p1.jpg?s=1","width":360,"height":640}]},"carousel_media":[
        {"image_versions2":{"candidates":[{"url":"https://scontent.cdninstagram.com/p1.jpg?s=1","width":360,"height":640}]}},{"image_versions2":{"candidates":[{"url":"https://scontent.cdninstagram.com/p2.jpg?s=2","width":360,"height":640}]}}]}"""

    private fun xv(n: Int) = """{"type":"video","id_str":"9$n","media_url_https":"https://pbs.twimg.com/ext_tw_video_thumb/9$n/p${n % 4 + 1}.jpg","original_info":{"width":360,"height":640}"""
    private fun xi(n: Int) = """{"duration_millis":6000,"variants":[{"content_type":"video/mp4","bitrate":9,"url":"https://video.twimg.com/ext_tw_video/9$n/pu/vid/360x640/v${n % 4 + 1}.mp4"}]}"""
    private fun x(n: Int) = """{"__typename":"Tweet","rest_id":"19950000000000000$n","core":{"user_results":{"result":{"core":{"screen_name":"x_person$n"}}}},"legacy":{"full_text":"python tip $n #programming","favorite_count":4821,"extended_entities":{"media":[${xv(n)},"video_info":${xi(n)}}]}}}"""
    /** X's rewritten app: its first post sits in a store inside the page, the rest arrive as the page is moved down. */
    private val xHome = """<!doctype html><html data-app-version="1"><body style="height:4000px"><script>
        const rec={T:{__typename:"Tweet",rest_id:"1995000000000000010",details:{__ref:"d"},core:{__ref:"c"},media_entities2:{__refs:["m"]}},c:{user_results:{result:{core:{screen_name:"x_first"}}}},d:{full_text:"python first #programming"},m:{...${xv(10)}},video_info:{__ref:"v"}},v:${xi(10)}};
        const source={get:k=>rec[k],getRecordIDs:()=>Object.keys(rec),size:()=>Object.keys(rec).length},env={getStore:()=>({getSource:()=>source})};
        const root={stateNode:{}};root.stateNode.current={memoizedProps:{environment:env}};document["__reactContainer${"$"}t"]=root;
        let b=0;addEventListener("scroll",()=>{if(!b){b=1;fetch("/i/api/graphql/abc/HomeTimeline").then(r=>r.json()).then(()=>{document.body.style.height=document.body.scrollHeight+3000+"px";b=0})}});</script></body></html>"""

    private fun page(path: String): Pair<String, String>? = when {
        path == "/" -> "text/html" to """<!doctype html><script type="application/json">{"f":[{"node":{"media":${ig(1)},"ad":null}},{"node":{"media":$slides}},{"node":{"ad":{"m":${ig(90)}}}}]}</script><body style="height:4000px"><script>let n=1,b=0;addEventListener('scroll',()=>{if(b)return;b=1;fetch('/graphql/query?n='+(++n)).then(r=>r.json()).then(()=>{document.body.style.height=(4000*n)+'px';b=0})})</script>"""
        path.startsWith("/graphql") -> { val k = 10 + asked.getAndIncrement() * 3; "application/json" to """{"data":{"edges":[{"node":{"media":${ig(k)}}},{"node":{"media":${ig(k + 1)}}},{"node":{"media":${ig(k + 2, ",\"ad_id\":\"9\"")}}}]}}""" }
        path.startsWith("/foryou") -> "text/html" to """<!doctype html><body style="margin:0;overflow:hidden"><main style="height:100vh;overflow-y:scroll"><div id="d" style="height:3000px"></div></main><script>let n=0,b=0;const load=()=>{b=1;const x=new XMLHttpRequest();x.open('GET','/api/recommend/item_list/?n='+(++n));x.onload=()=>{d.style.height=3000*(n+1)+'px';b=0};x.send()};load();document.querySelector('main').addEventListener('scroll',()=>b||load())</script>"""
        path.startsWith("/tag/") -> page("/foryou")!!.let { (t, b) -> t to b.replace("/api/recommend/", "/api/challenge/") }
        path.startsWith("/api/challenge") -> { val k = 1000 + tagged.getAndIncrement() * 3; "application/json" to """{"itemList":[${tt(k)},${tt(k + 1)},${tt(k + 2, ",\"isAd\":true")}]}""" }
        path.startsWith("/api/recommend") -> { val k = 10 + asked.getAndIncrement() * 3; "application/json" to """{"itemList":[${tt(k)},${tt(k + 1)},${tt(k + 2, ",\"isAd\":true")},${tt(k + 500).replace("\"Science\",\"Education\"", "\"Comedy\",\"Performance\"")}]}""" }
        path.startsWith("/@bo/video/") -> "text/html" to """<!doctype html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{"s":{"itemInfo":{"itemStruct":${tt(77)}}}}</script>"""
        path == "/home" -> "text/html" to xHome
        path.startsWith("/i/api/graphql") -> { val k = 11 + askedX.getAndIncrement() * 3; "application/json" to """{"data":{"entries":[{"r":${x(k)}},{"r":${x(k + 1)}},{"promotedMetadata":{"a":1},"r":${x(k + 2)}}]}}""" }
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
            News.load = { brief }
            Site.standIn = { r -> (page(r.url.path!!) ?: ("text/plain" to "")).let { (type, body) -> WebResourceResponse(type, "utf-8", ByteArrayInputStream(body.toByteArray())) } }
        }
        val act = ins.startActivitySync(Intent(app, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        shot("1-start")
        assertTrue("nothing before sign-in", ui { act.clips.list.isEmpty() && asked.get() == 0 })

        cookies()
        until("all three sites feed one list") { act.clips.list.size + act.feed.waiting >= 8 && act.clips.list.map { it.item.site }.toSet().size == 3 }
        until("a video plays") { (act.clips.clip?.bar?.currentPosition ?: 0) > 300 || act.clips.now?.video == false }
        shot("2-feed")

        repeat(4) { val at = ui { act.clips.index }; SystemClock.sleep(1200); ui { act.clips.pager.currentItem = at + 1 }; until("swipe ${it + 1}") { act.clips.index == at + 1 } }
        assertTrue("left posts count as seen", ui { app.store.seen.size >= 4 })
        assertTrue("no comedy", ui { act.clips.list.none { it.item.about.top == Topic.MEMES } })
        assertTrue("no ads", ui { act.clips.list.none { it.item.key == "ig:IGPOST90" || it.item.key.endsWith("POST12") } })
        until("still playing") { act.clips.now?.video == false || (act.clips.clip?.bar?.currentPosition ?: 0) > 300 }

        ui { act.onHeart(act.clips.now!!, true) }
        val s = ui { app.store.saved.single() }
        assertTrue("a heart shows at once", ui { act.hearted(act.clips.now!!) })
        until("the heart keeps the video in the app") { s.uris.isNotEmpty() && s.uris.all { it.startsWith("file:") } }
        assertFalse("not in the gallery", ui { s.inGallery })
        assertEquals("under its topic", ui { s.item.about.top!!.label }, ui { s.group })
        ui { act.onSave(s.item) }
        until("saved to the gallery") { s.inGallery }
        val size = app.contentResolver.openAssetFileDescriptor(Uri.parse(s.uris[0]), "r")!!.use { it.length }
        assertTrue("whole file: $size", media.listFiles()!!.any { it.length() == size })
        shot("3-saved-it")

        ui { act.clips.now!!.let { act.onClaude(it, act.clips.clip!!.piece!!.frame()) } }
        ui { act.go("claude") }; shot("4-claude")
        ui { act.go("mix") }; shot("5-mix")
        until("the briefing arrives") { app.news.brief != null }
        assertTrue("a dot says it's new", ui { app.news.fresh })
        ui { act.go("news") }; shot("5-news")
        assertFalse("opening it clears the dot", ui { app.news.fresh })
        ui { tap(act.window.decorView, "Two harbors") }; shot("5-news-open")
        assertTrue("a tap opens both sides", ui { shows(act.window.decorView, "waiting made it safer") })

        ui { act.go("feed"); act.grab("Look https://www.tiktok.com/@bo/video/7500000000000000077?x=1") }
        until("a pasted link is saved") { app.store.saved.any { it.item.key == "tt:7500000000000000077" } }
        ui { act.go("saved") }; SystemClock.sleep(2500); shot("6-saved")
        ui { tap(act.window.decorView, "Copy list") }
        val list = ui { app.getSystemService(android.content.ClipboardManager::class.java).primaryClip!!.getItemAt(0).text.toString() }
        assertTrue(list, ui { app.store.saved.all { it.item.link in list && it.group in list } })
        assertTrue("never the watermarked copy", fetched.none { "watermarked" in it })
        assertTrue("the page behind stays put", ui { act.sites.all { !it.shown } })

        // The next day: the app opens with posts left from last time, and they have to be in plain sight.
        ui { act.go("feed") }; until("posts to leave behind") { act.clips.list.size > act.clips.index + 1 }
        ui { act.finish() }
        until("posts are kept") { act.isDestroyed && app.store.queue.isNotEmpty() }
        val next = ins.startActivitySync(Intent(app, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        assertTrue("it opens with them", ui { next.clips.list.isNotEmpty() })
        assertFalse("nothing covers them", ui { next.covered })
        until("and plays") { (next.clips.clip?.bar?.currentPosition ?: 0) > 300 || (next.clips.now?.video == false) }
        shot("7-reopened")
    }

    /** Every screen with posts handed in directly, for looking at the design. */
    @Test fun screens() {
        val media = File(app.filesDir, "standin").apply { mkdirs() }
        for (f in listOf(1, 2, 3, 4).flatMap { listOf("v$it.mp4", "p$it.jpg") }) File(media, f).outputStream().use { ins.context.assets.open(f).copyTo(it) }
        ui {
            app.rewrite = { u -> if (u.scheme == "https") Uri.fromFile(File(media, u.lastPathSegment!!)) else u }
            News.load = { brief }
            Site.standIn = { WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0))) }
            CookieManager.getInstance().removeAllCookies(null)
        }
        val act = ins.startActivitySync(Intent(app, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity
        shot("a-start")
        cookies()
        val now = System.currentTimeMillis()
        val posts = (20..39).map { n -> Item(if (n % 2 == 0) "ig:LOOK$n" else "tt:75000000000000000$n", if (n % 2 == 0) "ig" else "tt", if (n % 2 == 0) "https://www.instagram.com/reel/LOOK$n/" else "https://www.tiktok.com/@a/video/75000000000000000$n",
            listOf("clay.studio", "pixelgarden", "boxmaker", "nightdrive")[n % 4], "Printing a tall vase #3dprinting", "https://scontent.cdninstagram.com/p${n % 4 + 1}.jpg?look=$n", listOf(Media(true, listOf("https://scontent.cdninstagram.com/v${n % 4 + 1}.mp4?look=$n"), 360, 640)), 6000, now - n, "", now) }
        ui { act.onItems(act.sites[0], posts) }
        until("plays") { (act.clips.clip?.bar?.currentPosition ?: 0) > 300 }
        shot("b-feed")
        ui { act.clips.read(true) }; shot("b-words"); ui { act.clips.read(false) }
        slide(act, .75f, .1f) {}
        assertFalse("sliding left to the end is silent", ui { app.store.sound })
        slide(act, .15f, .75f) { shot("b-volume") }
        assertTrue("sliding right brings the sound back", ui { app.store.sound })
        assertTrue("and loud", app.getSystemService(android.media.AudioManager::class.java).let { it.getStreamVolume(3) > it.getStreamMaxVolume(3) / 2 })
        assertEquals("the feed stays on the same post", 0, ui { act.clips.index })
        for (k in 0..9) {
            ui { act.onHeart(act.clips.now!!, true) }
            until("saved $k") { app.store.saved.size > k && app.store.saved[0].uris.isNotEmpty() }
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
        ui { act.onQuick(act.clips.now!!, dots(act.window.decorView)) }; shot("d-quick")
        assertFalse("holding the dots leaves the square shut", ui { act.clips.wide })
        ins.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK); SystemClock.sleep(400)
        ui { act.onTopics(act.clips.now!!) }; shot("d-topics")
        ui { tap(act.window.decorView, "Food") }
        assertTrue("one tap turns a topic on", ui { "FOOD" in app.store.topics })
        ui { tap(act.window.decorView, "Food") }
        ins.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK); until("closed") { !act.clips.wide }
        assertTrue("a real hold opens the menu", ui { dots(act.window.decorView).performLongClick() }); SystemClock.sleep(300)
        assertFalse("and still not the square", ui { act.clips.wide })
        ins.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK); SystemClock.sleep(400)
        ui { act.onMore(act.clips.now!!) }; shot("d-more")
        assertTrue("the strip is wide", ui { act.clips.wide })
        ins.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK)
        until("Back closes it") { !act.clips.wide }; shot("d-narrow")
        ui { act.go("feed") }
        assertTrue("a hold opens the switcher", ui { named(act.window.decorView, "Feed,").performLongClick() }); shot("h-switch")
        ins.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK); SystemClock.sleep(400)
        ui { act.show("tt") }
        until("only TikTok") { act.clips.now != null && act.clips.list.all { it.item.site == "tt" } }; shot("h-tiktok")
        ui { act.show("") }
        until("mixed again") { act.clips.list.map { it.item.site }.toSet().size == 2 }
        val film = ui { act.clips.list.first { it.item.video }.item }
        val w = 90; val h = 160; val px = IntArray(w * h) { i -> (0xFF shl 24) or (i % w * 255 / w shl 16) or (i / w * 255 / h shl 8) or 90 }
        val drawn = java.io.ByteArrayOutputStream().also { Gif(it, w, h, listOf(px)).apply { add(px, 10); end() } }.toByteArray().let { android.graphics.BitmapFactory.decodeByteArray(it, 0, it.size)!! }
        assertTrue("a GIF looks like what went in", px.indices.sumOf { i -> val p = drawn.getPixel(i % w, i / w); listOf(16, 8, 0).sumOf { s -> kotlin.math.abs((p shr s and 255) - (px[i] shr s and 255)) } } / 3.0 / px.size < 9)
        var gif: Uri? = null; ui { Saver(app).gif(film, null, 1000, 3) { gif = it } }
        until("a GIF") { gif != null }
        app.contentResolver.openInputStream(gif!!)!!.use { val b = it.readBytes(); assertEquals("GIF89a", String(b, 0, 6)); val m = android.graphics.Movie.decodeByteArray(b, 0, b.size); assertEquals("three seconds", 3000, m.duration()); File(out, "gif.gif").writeBytes(b) }
        ui { act.go("saved") }
        until("saved posts show a picture") { pictures(act.window.decorView, "@") >= 9 }; shot("e-group"); ui { act.go("claude") }; shot("f-claude"); ui { act.go("mix") }; shot("g-mix")
    }

    private fun texts(v: android.view.View): List<android.widget.TextView> = if (v is android.view.ViewGroup) (0 until v.childCount).flatMap { texts(v.getChildAt(it)) } else listOfNotNull(v as? android.widget.TextView)
    private fun dots(v: android.view.View): android.view.View = named(v, "More")
    private fun named(v: android.view.View, name: String) = find(v) { it.contentDescription?.startsWith(name) == true }!!
    private fun find(v: android.view.View, f: (android.view.View) -> Boolean): android.view.View? = if (f(v)) v else (v as? android.view.ViewGroup)?.let { g -> (0 until g.childCount).firstNotNullOfOrNull { find(g.getChildAt(it), f) } }
    private fun shows(v: android.view.View, s: String) = texts(v).any { s in it.text }
    private fun tap(v: android.view.View, s: String) { var at: android.view.View? = texts(v).first { s in it.text }; while (at != null && !at.performClick()) at = at.parent as? android.view.View }

    private fun slide(act: MainActivity, from: Float, to: Float, held: () -> Unit) {
        val v = act.window.decorView; val y = v.height * .4f; val t = SystemClock.uptimeMillis()
        fun touch(what: Int, x: Float) = ins.sendPointerSync(android.view.MotionEvent.obtain(t, SystemClock.uptimeMillis(), what, x * v.width, y, 0))
        touch(0, from); for (i in 1..12) touch(2, from + (to - from) * i / 12); held(); touch(1, to); SystemClock.sleep(300)
    }

    private fun pictures(v: android.view.View, label: String): Int = if (v is android.view.ViewGroup) (0 until v.childCount).sumOf { pictures(v.getChildAt(it), label) }
        else if (v is android.widget.ImageView && v.contentDescription?.startsWith(label) == true && v.drawable != null) 1 else 0
}
