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
    @Test fun anUpdateComesOnlyFromItsOwnPage() {
        val sha = "a".repeat(64)
        fun of(file: String, s: String = sha) = Update.of("""{"code":3,"name":"0.3.0","file":"$file","sha256":"$s"}""", "https://x/")
        assertEquals("https://x/Ultrafeed-0.3.0.apk", of("Ultrafeed-0.3.0.apk")!!.url)
        assertNull(of("https://evil.io/a.apk")); assertNull(of("../a.apk")); assertNull(of("a.apk", "abc")); assertNull(Update.of("<html>", "https://x/"))
    }
}
