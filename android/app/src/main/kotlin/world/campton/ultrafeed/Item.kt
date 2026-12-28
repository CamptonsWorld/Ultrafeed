package world.campton.ultrafeed

import org.json.JSONArray
import org.json.JSONObject
import java.net.URI

class Media(val video: Boolean, val urls: List<String>, val w: Int, val h: Int)

/** One post, from either site, in one shape. It carries no likes, views or comments. */
class Item(
    val key: String, val site: String, val link: String, val who: String, val text: String, val cover: String,
    val media: List<Media>, val ms: Long, val at: Long, val from: String, val got: Long,
) {
    val video get() = media.any { it.video }
    val author get() = "$site:$who"

    fun json(): JSONObject = JSONObject().put("key", key).put("site", site).put("link", link).put("who", who).put("text", text)
        .put("cover", cover).put("ms", ms).put("at", at).put("from", from).put("got", got)
        .put("media", JSONArray(media.map { JSONObject().put("video", it.video).put("urls", JSONArray(it.urls)).put("w", it.w).put("h", it.h) }))

    /** False once a file's signed address has run out, or is about to. */
    fun fresh(now: Long): Boolean = media.first().urls.any { until(it, got) > now + 10 * 60_000 }

    companion object {
        private val HOSTS = listOf("cdninstagram.com", "fbcdn.net", "tiktok.com", "tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn-eu.com", "tiktokv.com", "tiktokv.us", "tiktokv.eu", "muscdn.com")

        /** Only the two sites' own media servers. Anything else a page claims is dropped. */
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
            return got + 2 * 3_600_000
        }

        fun of(o: JSONObject, from: String, got: Long): Item? {
            val key = o.optString("key")
            val site = o.optString("site")
            if (!Regex("(ig|tt):[\\w-]{1,40}").matches(key) || site != key.take(2)) return null
            val arr = o.optJSONArray("media") ?: return null
            val media = (0 until arr.length()).mapNotNull { i ->
                val m = arr.optJSONObject(i) ?: return@mapNotNull null
                val list = m.optJSONArray("urls") ?: return@mapNotNull null
                val urls = (0 until list.length()).map { list.optString(it) }.filter(::ours)
                if (urls.isEmpty()) null else Media(m.optBoolean("video"), urls, m.optInt("w"), m.optInt("h"))
            }
            if (media.isEmpty()) return null
            val home = if (site == "ig") "https://www.instagram.com/" else "https://www.tiktok.com/"
            val link = o.optString("link")
            if (!link.startsWith(home)) return null
            return Item(key, site, link, o.optString("who").take(60), o.optString("text").take(2200), o.optString("cover").takeIf(::ours).orEmpty(),
                media, o.optLong("ms"), o.optLong("at"), o.optString("from", from).ifEmpty { from }, o.optLong("got", got))
        }
    }
}
