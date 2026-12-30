package world.campton.ultrafeed

import android.os.SystemClock
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.time.Instant

/** The daily briefing. A story is only shown with both sides, two different sources and real links, as in the browser version. */
class Brief(val date: String, val made: Long, val stories: List<Story>) {
    class View(val side: String, val who: String, val say: String, val url: String)
    class Source(val name: String, val url: String)
    class Story(val topic: String, val title: String, val what: String, val why: String, val next: String, val note: String, val views: List<View>, val poll: Source?, val sources: List<Source>)

    companion object {
        val TOPICS = listOf("world" to "World", "ai" to "AI", "america" to "America")

        fun host(u: String): String = runCatching { URI(u) }.getOrNull()?.takeIf { it.scheme == "https" && it.userInfo == null }?.host?.removePrefix("www.").orEmpty()

        fun of(text: String): Brief? = runCatching {
            val o = JSONObject(text)
            val date = o.getString("date"); require(Regex("\\d{4}-\\d\\d-\\d\\d").matches(date))
            val list = o.getJSONArray("stories")
            val stories = (0 until minOf(list.length(), 10)).mapNotNull { runCatching { story(list.getJSONObject(it)) }.getOrNull() }
            if (stories.isEmpty()) null else Brief(date, Instant.parse(o.getString("made")).toEpochMilli(), stories)
        }.getOrNull()

        private fun words(o: JSONObject, k: String, max: Int, needed: Boolean = true): String {
            val s = o.optString(k).trim()
            require(s.length <= max && (!needed || s.isNotEmpty())) { k }
            return s
        }
        private fun link(o: JSONObject) = o.getString("url").also { require(host(it).isNotEmpty()) }
        private fun story(o: JSONObject): Story {
            fun <T> each(k: String, max: Int, f: (JSONObject) -> T): List<T> = o.optJSONArray(k)?.let { a -> (0 until minOf(a.length(), max)).map { f(a.getJSONObject(it)) } }.orEmpty()
            val topic = o.getString("topic"); require(TOPICS.any { it.first == topic })
            val views = each("views", 3) { View(words(it, "side", 50), words(it, "who", 110), words(it, "say", 340), link(it)) }
            val sources = each("sources", 6) { Source(words(it, "name", 50), link(it)) }
            require(views.size >= 2 && sources.map { host(it.url) }.toSet().size >= 2)
            return Story(topic, words(o, "title", 110), words(o, "what", 520), words(o, "why", 260), words(o, "next", 220, false), words(o, "note", 160, false), views,
                o.optJSONObject("poll")?.let { Source(words(it, "text", 260), link(it)) }, sources)
        }
    }
}

/** Fetches the briefing from Ultrafeed's own page on GitHub, and keeps the last one for when there's no connection. */
class News(private val app: App) {
    private val file = File(app.filesDir, "news.json")
    private var tried = 0L
    var brief: Brief? = runCatching { Brief.of(file.readText()) }.getOrNull(); private set
    var failed = false; private set
    var busy = false; private set
    val fresh get() = brief.let { it != null && it.made != app.store.newsMade }

    /** Looks at most every 20 minutes, unless [now]. [done] runs on the main thread. */
    fun get(now: Boolean, done: () -> Unit) {
        if (busy || (!now && tried > 0 && SystemClock.elapsedRealtime() - tried < 20 * 60_000)) return
        busy = true; tried = SystemClock.elapsedRealtime()
        app.io.execute {
            val text = runCatching { load(ADDRESS) }.onFailure { Log.w("Ultrafeed", "news", it) }.getOrNull()
            val got = text?.let(Brief::of)
            if (got != null) runCatching { file.writeText(text) }
            android.os.Handler(app.mainLooper).post { busy = false; failed = got == null; if (got != null) brief = got else tried = 0; done() }
        }
    }

    companion object {
        const val ADDRESS = "https://raw.githubusercontent.com/CamptonsWorld/Ultrafeed/news/news.json"
        /** Replaced by the emulator test. */
        var load: (String) -> String = { u ->
            val c = URL(u).openConnection() as HttpURLConnection
            c.connectTimeout = 10_000; c.readTimeout = 15_000; c.useCaches = false
            try { check(c.responseCode == 200) { "HTTP ${c.responseCode}" }; c.inputStream.use { it.readBytes().decodeToString() } } finally { c.disconnect() }
        }
    }
}
