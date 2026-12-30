package world.campton.ultrafeed

import org.json.JSONArray
import org.json.JSONObject
import java.net.URI

class Media(val video: Boolean, val urls: List<String>, val w: Int, val h: Int)

/** One post, from any of the sites, in one shape. It carries no likes, views or comments. */
class Item(
    val key: String, val site: String, val link: String, val who: String, val text: String, val cover: String,
    val media: List<Media>, val ms: Long, val at: Long, val from: String, val got: Long,
    /** The person who posted it turned downloads off. */
    val locked: Boolean = false,
    /** What the site says the post is about, closest first, and words found beside the caption. */
    val labels: List<String> = emptyList(), val hint: String = "",
) {
    val video get() = media.any { it.video }
    /** Read once: the words of a post don't change. */
    val about by lazy(LazyThreadSafetyMode.NONE) { Topic.read(this) }
    val author get() = "$site:$who"

    fun json(): JSONObject = JSONObject().put("key", key).put("site", site).put("link", link).put("who", who).put("text", text)
        .put("cover", cover).put("ms", ms).put("at", at).put("from", from).put("got", got).put("locked", locked).put("labels", JSONArray(labels)).put("hint", hint)
        .put("media", JSONArray(media.map { JSONObject().put("video", it.video).put("urls", JSONArray(it.urls)).put("w", it.w).put("h", it.h) }))

    /** False once a file's signed address has run out, or is about to. */
    fun fresh(now: Long): Boolean = media.first().urls.any { until(it, got) > now + 10 * 60_000 }

    companion object {
        private val HOSTS = listOf("cdninstagram.com", "fbcdn.net", "tiktok.com", "tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn-eu.com", "tiktokv.com", "tiktokv.us", "tiktokv.eu", "muscdn.com", "twimg.com")

        /** Only the sites' own media servers. Anything else a page claims is dropped. */
        fun ours(url: String): Boolean {
            val u = runCatching { URI(url) }.getOrNull() ?: return false
            val host = u.host?.lowercase() ?: return false
            return u.scheme == "https" && u.userInfo == null && HOSTS.any { host == it || host.endsWith(".$it") }
        }

        /** When a signed address stops working: Instagram writes it in `oe`, TikTok in the path or a parameter. */
        fun until(url: String, got: Long): Long {
            Regex("[?&]oe=([0-9A-Fa-f]{8})").find(url)?.let { return it.groupValues[1].toLong(16) * 1000 }
            Regex("[?&](?:x-expires|expire)=(\\d{10})").find(url)?.let { return it.groupValues[1].toLong() * 1000 }
            Regex("^https://[^/]*tiktok[^/]*/[0-9a-f]{32}/([0-9a-f]{8})/").find(url)?.let { return it.groupValues[1].toLong(16) * 1000 }
            // X doesn't sign its addresses.
            if (Regex("^https://[^/]*twimg\\.com/").containsMatchIn(url)) return got + 30L * 86_400_000
            return got + 2 * 3_600_000
        }

        fun of(o: JSONObject, from: String, got: Long): Item? {
            val key = o.optString("key")
            val site = o.optString("site")
            if (!Regex("(ig|tt|x):[\\w-]{1,40}").matches(key) || site != key.substringBefore(":")) return null
            val arr = o.optJSONArray("media") ?: return null
            val media = (0 until arr.length()).mapNotNull { i ->
                val m = arr.optJSONObject(i) ?: return@mapNotNull null
                val list = m.optJSONArray("urls") ?: return@mapNotNull null
                val urls = (0 until list.length()).map { list.optString(it) }.filter(::ours)
                if (urls.isEmpty()) null else Media(m.optBoolean("video"), urls, m.optInt("w"), m.optInt("h"))
            }
            if (media.isEmpty()) return null
            val home = Site.HOMES.getValue(site)
            val link = o.optString("link")
            if (!link.startsWith(home)) return null
            return Item(key, site, link, o.optString("who").take(60), o.optString("text").take(2200), o.optString("cover").takeIf(::ours).orEmpty(),
                media, o.optLong("ms"), o.optLong("at"), o.optString("from", from).ifEmpty { from }, o.optLong("got", got), o.optBoolean("locked"),
                o.optJSONArray("labels")?.let { a -> (0 until minOf(a.length(), 6)).map { a.optString(it).take(60) } } ?: emptyList(), o.optString("hint").take(600))
        }
    }
}
