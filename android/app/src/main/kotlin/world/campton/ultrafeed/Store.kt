package world.campton.ultrafeed

import android.content.Context
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

/**
 * A post that's kept. [uris] are its files: the app's own copies for a heart, the gallery's for a saved MP4.
 * It has none while they load, or when the creator turned downloads off.
 */
class Saved(val item: Item, var group: String, var uris: List<String>, val at: Long, var heart: Boolean = true) {
    val inGallery get() = uris.any { it.startsWith("content") }

    companion object {
        /** A list to paste: each topic, then who posted, one line of their words, and the link. The desktop's Copy list writes the same. */
        fun asText(list: List<Saved>) = list.groupBy { it.group }.entries.joinToString("\n\n") { (name, posts) ->
            name + posts.withIndex().joinToString("") { (i, s) ->
                val t = s.item.text.replace(Regex("https?://\\S+"), " ").replace(Regex("\\s+"), " ").trim()
                val words = if (t.codePointCount(0, t.length) > 140) t.substring(0, t.offsetByCodePoints(0, 139)).trimEnd() + "…" else t
                "\n${i + 1}. @${s.item.who}${if (words == "") "" else ": $words"}\n   ${s.item.link}"
            }
        }
    }
}
class Project(val name: String, val link: String)

/** Everything the app remembers, in one private file on the phone. Used from the main thread only. */
class Store(ctx: Context) {
    private val file = AtomicFile(File(ctx.filesDir, "state.json"))
    private val disk = Executors.newSingleThreadExecutor()
    private val main = android.os.Handler(android.os.Looper.getMainLooper())

    val seen = LinkedHashSet<String>()
    val taste = HashMap<String, Double>()
    val saved = ArrayList<Saved>()
    val groups = ArrayList<String>()
    val projects = ArrayList<Project>()
    val hidden = LinkedHashSet<String>()
    val pages = LinkedHashSet<String>()
    val topics = LinkedHashSet<String>()
    /** Show posts whose topic can't be told, when nothing better is waiting. */
    var unsure = true
    /** Also look in TikTok's pages for the topics that are on. */
    var tags = true
    var queue: List<Item> = emptyList()
    var order = Order.TASTE
    /** The one site to show, or "" for all of them mixed. */
    var only = ""
    /** Messaging apps used to send a post, latest first. */
    val sent = ArrayList<String>()
    var more = ""
    var less = ""
    var maxSeconds = 0
    var photos = true
    var sound = true
    var tilt = true
    var told = false
    /** The briefing read last: when it was made, and its headlines. */
    var newsMade = 0L
    var newsTitles: List<String> = emptyList()
    var group = ""
    var project = ""

    init {
        val o = runCatching { JSONObject(String(file.readFully())) }.getOrNull()
        fun each(k: String, f: (JSONObject) -> Unit) { o?.optJSONArray(k)?.let { a -> for (i in 0 until a.length()) a.optJSONObject(i)?.let(f) } }
        fun words(k: String, into: MutableCollection<String>, first: List<String> = emptyList()) { val a = o?.optJSONArray(k); if (a == null) into += first else for (i in 0 until a.length()) into += a.getString(i) }
        words("seen", seen); words("hidden", hidden)
        words("groups", groups, listOf("Inspiration", "UI ideas", "Game ideas"))
        words("pages", pages, Page.entries.filter { it.first }.map { it.name })
        words("sent", sent); words("topics", topics, Topic.FIRST)
        o?.optJSONObject("taste")?.let { t -> for (k in t.keys()) taste[k] = t.getDouble(k) }
        each("saved") { s -> Item.of(s.getJSONObject("item"), "", 0)?.let { i -> saved += Saved(i, s.getString("group"), s.getJSONArray("uris").let { a -> (0 until a.length()).map(a::getString) }, s.getLong("at"), s.optBoolean("heart", true)) } }
        each("projects") { projects += Project(it.getString("name"), it.optString("link")) }
        val q = ArrayList<Item>(); each("queue") { j -> Item.of(j, "", 0)?.let(q::add) }; queue = q
        if (o != null) {
            order = runCatching { Order.valueOf(o.optString("order")) }.getOrDefault(order)
            only = o.optString("only").takeIf { it in Site.HOMES }.orEmpty(); more = o.optString("more"); less = o.optString("less"); maxSeconds = o.optInt("maxSeconds")
            unsure = o.optBoolean("unsure", true); tags = o.optBoolean("tags", true); photos = o.optBoolean("photos", true); sound = o.optBoolean("sound", true); tilt = o.optBoolean("tilt", true); told = o.optBoolean("told"); newsMade = o.optLong("newsMade"); newsTitles = o.optJSONArray("newsTitles")?.let { a -> (0 until a.length()).map(a::getString) } ?: emptyList(); group = o.optString("group"); project = o.optString("project")
        }
        if (projects.isEmpty() && o == null) { projects += Project("UI ideas", ""); projects += Project("Game ideas", "") }
    }

    private val write = Runnable {
        while (seen.size > 6000) seen.remove(seen.first())
        val o = JSONObject().put("seen", JSONArray(seen.toList())).put("hidden", JSONArray(hidden.toList())).put("groups", JSONArray(groups)).put("pages", JSONArray(pages.toList()))
            .put("taste", JSONObject(taste as Map<*, *>)).put("order", order.name).put("only", only).put("sent", JSONArray(sent)).put("more", more).put("less", less).put("maxSeconds", maxSeconds)
            .put("topics", JSONArray(topics.toList())).put("unsure", unsure).put("tags", tags).put("photos", photos).put("sound", sound).put("tilt", tilt).put("told", told).put("newsMade", newsMade).put("newsTitles", JSONArray(newsTitles)).put("group", group).put("project", project)
            .put("saved", JSONArray(saved.map { JSONObject().put("item", it.item.json()).put("group", it.group).put("uris", JSONArray(it.uris)).put("at", it.at).put("heart", it.heart) }))
            .put("projects", JSONArray(projects.map { JSONObject().put("name", it.name).put("link", it.link) }))
            .put("queue", JSONArray(queue.take(40).map { it.json() }))
        disk.execute {
            val out = file.startWrite()
            try { out.write(o.toString().toByteArray()); file.finishWrite(out) } catch (e: Exception) { file.failWrite(out) }
        }
    }

    fun keep(soon: Boolean = false) { main.removeCallbacks(write); if (soon) write.run() else main.postDelayed(write, 1500) }
}
