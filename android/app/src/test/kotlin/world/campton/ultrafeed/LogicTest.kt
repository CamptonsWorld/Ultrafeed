package world.campton.ultrafeed

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class LogicTest {
    private fun item(key: String, who: String, text: String = "", at: Long = 0) =
        Item(key, key.take(2), "", who, text, "", listOf(Media(true, listOf("https://v16.tiktokcdn.com/a.mp4"), 1, 1)), 0, at, "", 0)

    @Test fun onlyTheSitesOwnMediaServers() {
        assertTrue(Item.ours("https://scontent-lax3-1.cdninstagram.com/v/a.mp4?oe=1"))
        assertTrue(Item.ours("https://v16-webapp-prime.us.tiktok.com/video/a"))
        for (bad in listOf("http://a.tiktok.com/x", "https://tiktok.com.evil.io/x", "https://eviltiktok.com/x", "https://a@evil.io/tiktok.com", "file:///data/x", "content://x")) assertFalse(bad, Item.ours(bad))
    }
    @Test fun readsWhenAnAddressRunsOut() {
        assertEquals(0x69000000L * 1000, Item.until("https://x.cdninstagram.com/a.mp4?oh=1&oe=69000000&x=1", 0))
        assertEquals(0x69000000L * 1000, Item.until("https://v16-webapp-prime.tiktok.com/${"a".repeat(32)}/69000000/video/x/", 0))
        assertEquals(7_200_005L, Item.until("https://v16-webapp-prime.tiktok.com/video/x/", 5))
    }
    @Test fun refusesAForeignRecord() {
        assertNull(Item.of(JSONObject("""{"key":"ig:A1","site":"ig","link":"https://evil.io/","media":[{"video":true,"urls":["https://a.cdninstagram.com/x"]}]}"""), "", 0))
        assertNull(Item.of(JSONObject("""{"key":"ig:A1","site":"ig","link":"https://www.instagram.com/p/A1/","media":[{"video":true,"urls":["https://evil.io/x"]}]}"""), "", 0))
    }
    @Test fun learnsFromWatching() {
        val r = Ranker(HashMap())
        repeat(3) { r.learn(item("tt:1", "bo", "ceramics wheel"), 1.0); r.learn(item("tt:2", "cy", "prank compilation"), -0.6) }
        val pool = listOf(item("tt:3", "new1", "another prank"), item("tt:4", "new2", "ceramics glaze"))
        assertEquals("tt:4", r.next(pool, emptyList(), Order.TASTE, emptyList())!!.key)
        assertEquals("tt:3", r.next(pool, emptyList(), Order.TASTE, listOf("prank"))!!.key)
    }
    @Test fun takesTurnsAndSpreadsPeople() {
        val r = Ranker(HashMap())
        val pool = listOf(item("ig:1", "a"), item("ig:2", "b"), item("tt:1", "c"))
        assertEquals("tt:1", r.next(pool, listOf(item("ig:0", "z")), Order.EVEN, emptyList())!!.key)
        assertEquals("ig:2", r.next(pool.take(2), listOf(item("ig:0", "a")), Order.NEW, emptyList())!!.key)
        assertEquals("ig:1", r.next(pool.take(1), listOf(item("ig:0", "a")), Order.NEW, emptyList())!!.key)
    }
    @Test fun topicsMatchWholeStartsOfWords() {
        assertTrue(Ranker.mentions(item("ig:1", "ana", "New #GameUI kit"), "game"))
        assertFalse(Ranker.mentions(item("ig:1", "ana", "endgame"), "game"))
        assertTrue(Ranker.mentions(item("ig:1", "ana"), "@ana"))
    }
    @Test fun tellsFilesApart() {
        fun b(s: String) = s.padEnd(12, '\u0000').toByteArray(Charsets.ISO_8859_1)
        assertEquals("video/mp4", Saver.kind(b("\u0000\u0000\u0000 ftypisom")))
        assertEquals("image/jpeg", Saver.kind(b("\u00ff\u00d8\u00ff")))
        assertNull(Saver.kind(b("<!doctype html>".take(12))))
        assertEquals("a b", Saver.folder("a/b.."))
    }
    @Test fun takesXPostsAndTheirLastingAddresses() {
        val i = Item.of(JSONObject("""{"key":"x:1995000000000000001","site":"x","link":"https://x.com/roadcam/status/1995000000000000001","locked":true,"media":[{"video":true,"urls":["https://video.twimg.com/ext_tw_video/1/pu/vid/720x1280/a.mp4"]}]}"""), "X_HOME", 0)!!
        assertTrue(i.locked); assertTrue(i.fresh(86_400_000L)); assertTrue(Item.of(i.json(), "", 0)!!.locked)
        assertNull(Item.of(JSONObject("""{"key":"x:1995000000000000001","site":"x","link":"https://x.com.evil.io/a","media":[{"video":true,"urls":["https://video.twimg.com/a.mp4"]}]}"""), "", 0))
    }
    @Test fun aBriefingStoryNeedsBothSidesAndTwoSources() {
        fun story(title: String, views: Int = 2, second: String = "https://b.com/1", link: String = "https://a.com/1") = """{"topic":"world","title":"$title","what":"w","why":"y","views":[${(1..views).joinToString(",") { """{"side":"s$it","who":"w","say":"s","url":"$link"}""" }}],"sources":[{"name":"A","url":"https://www.a.com/1"},{"name":"B","url":"$second"}]}"""
        fun brief(vararg s: String) = Brief.of("""{"date":"2026-12-30","made":"2026-12-30T19:23:17Z","stories":[${s.joinToString(",")}]}""")
        assertEquals(listOf("Good"), brief(story("Good"), story("One side", views = 1), story("One source", second = "https://a.com/2"), story("Bad link", link = "http://a.com"), story("x".repeat(111)))!!.stories.map { it.title })
        assertEquals(1798658597000L, brief(story("Good"))!!.made)
        assertNull(brief(story("One side", views = 1))); assertNull(Brief.of("<html>")); assertNull(Brief.of("{}"))
    }
    /** Plays a turn of [degrees] over [ms] through the detector, as a smooth push that starts and ends still. */
    private fun turn(degrees: Double, ms: Int, axis: Int = 0): Boolean {
        val f = Flick(); var hit = false; val n = ms / 10
        for (i in 0..n + 10) {
            val v = if (i > n) 0.0 else -Math.toRadians(degrees) * Math.PI / 2 / (ms / 1000.0) * Math.sin(Math.PI * i / n)
            val at = FloatArray(3).also { it[axis] = v.toFloat() }
            if (f.feel(1_000_000_000L + i * 10_000_000L, at[0], at[1], at[2])) hit = true
        }
        return hit
    }
    @Test fun aFlickForwardIsNotOrdinaryHandling() {
        assertTrue("quick flick", turn(45.0, 200)); assertTrue("small quick flick", turn(32.0, 160))
        assertFalse("put down flat", turn(85.0, 600)); assertFalse("dropped onto the sofa", turn(90.0, 300))
        assertFalse("slow lean", turn(40.0, 700)); assertFalse("a tremble", turn(8.0, 60))
        assertFalse("backward", turn(-45.0, 200)); assertFalse("turned over", turn(45.0, 200, 1)); assertFalse("turned round", turn(45.0, 200, 2))
    }
    @Test fun anUpdateComesOnlyFromItsOwnPage() {
        val sha = "a".repeat(64)
        fun of(file: String, s: String = sha) = Update.of("""{"code":3,"name":"0.3.0","file":"$file","sha256":"$s"}""", "https://x/")
        assertEquals("https://x/Ultrafeed-0.3.0.apk", of("Ultrafeed-0.3.0.apk")!!.url)
        assertNull(of("https://evil.io/a.apk")); assertNull(of("../a.apk")); assertNull(of("a.apk", "abc")); assertNull(Update.of("<html>", "https://x/"))
    }
}
