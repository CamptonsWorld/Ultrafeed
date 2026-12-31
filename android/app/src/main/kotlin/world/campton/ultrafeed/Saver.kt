package world.campton.ultrafeed

import android.content.ContentValues
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSourceInputStream
import androidx.media3.datasource.DataSpec
import java.io.File
import java.io.IOException

/** Writes a post's files to the phone's gallery: Movies/Ultrafeed/<group> and Pictures/Ultrafeed/<group>. */
@androidx.annotation.OptIn(UnstableApi::class)
class Saver(private val app: App) {
    private val main = Handler(Looper.getMainLooper())

    /** [group] is the gallery folder, or null for a heart, whose files stay inside the app. [had] are files the app already keeps. */
    fun save(item: Item, group: String?, had: List<String> = emptyList(), inside: File = File(app.filesDir, "kept"), done: (List<String>?) -> Unit) = app.io.execute {
        val uris = ArrayList<Uri>()
        val ok = runCatching { item.media.forEachIndexed { i, m -> uris += one(item, i, m, group, had.getOrNull(i), inside) } }.isSuccess
        if (!ok) for (u in uris) drop(u)
        main.post { done(if (ok) uris.map { it.toString() } else null) }
    }

    private fun drop(u: Uri) { runCatching { if (u.scheme == "file") File(u.path!!).delete() else app.contentResolver.delete(u, null, null) } }

    private fun one(item: Item, i: Int, m: Media, group: String?, had: String?, inside: File): Uri {
        var last: Exception = IOException("no address")
        // From the cache first, then straight from the site, in case the cache is mid-write or incomplete.
        for (url in listOfNotNull(had) + m.urls) for (from in listOf(app.media, app.direct)) try { return write(item, i, m, group, url, from, inside) } catch (e: Exception) { last = e; android.util.Log.w("Ultrafeed", "save ${item.key}", e) }
        throw last
    }

    private fun write(item: Item, i: Int, m: Media, group: String?, url: String, by: DataSource.Factory, inside: File): Uri {
        DataSourceInputStream(by.createDataSource(), DataSpec(Uri.parse(url))).use { from ->
            // Sites answer an old address with a small error page, so look before writing.
            val head = ByteArray(12)
            var n = 0
            while (n < 12) { val r = from.read(head, n, 12 - n); if (r < 0) break; n += r }
            val type = kind(head) ?: throw IOException("not a picture or a video")
            if (m.video != (type == "video/mp4")) throw IOException("wrong kind of file")
            val safe = item.who.replace(Regex("[^\\w.-]"), "_").ifEmpty { item.site }
            val name = safe + "_" + item.key.substringAfter(":") + (if (item.media.size > 1) "_${i + 1}" else "") + "." + type.substringAfter("/").replace("jpeg", "jpg")
            if (group == null) {
                val f = File(inside.apply { mkdirs() }, "${item.site}_$name")
                try { f.outputStream().use { to -> to.write(head, 0, n); from.copyTo(to, 256 shl 10) } } catch (e: Exception) { f.delete(); throw e }
                return Uri.fromFile(f)
            }
            val dir = (if (m.video) "Movies" else "Pictures") + "/Ultrafeed/" + folder(group)
            val table = if (m.video) MediaStore.Video.Media.EXTERNAL_CONTENT_URI else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
            val v = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name); put(MediaStore.MediaColumns.MIME_TYPE, type)
                put(MediaStore.MediaColumns.RELATIVE_PATH, dir); put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val uri = app.contentResolver.insert(table, v) ?: throw IOException("the phone refused the file")
            try {
                app.contentResolver.openOutputStream(uri)!!.use { to -> to.write(head, 0, n); from.copyTo(to, 256 shl 10) }
                app.contentResolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
                return uri
            } catch (e: Exception) { app.contentResolver.delete(uri, null, null); throw e }
        }
    }

    fun move(saved: Saved) = app.io.execute {
        for (u in saved.uris) runCatching {
            val dir = (if ("/video/" in u) "Movies" else "Pictures") + "/Ultrafeed/" + folder(saved.group)
            app.contentResolver.update(Uri.parse(u), ContentValues().apply { put(MediaStore.MediaColumns.RELATIVE_PATH, dir) }, null, null)
        }
    }

    fun delete(uris: List<String>) = app.io.execute { for (u in uris) drop(Uri.parse(u)) }

    /** Makes a GIF of [seconds] from [at], and puts it in Pictures/Ultrafeed/GIFs. */
    fun gif(item: Item, had: String?, at: Long, seconds: Int, done: (Uri?) -> Unit) = app.io.execute {
        val out = File(app.cacheDir, "out").apply { mkdirs() }
        val film = File(out, "film.mp4"); val made = File(out, "made.gif")
        val uri = runCatching {
            val m = item.media.first { it.video }; var got = false
            for (url in listOfNotNull(had) + m.urls) for (by in listOf(app.media, app.direct)) if (!got) got = runCatching { DataSourceInputStream(by.createDataSource(), DataSpec(Uri.parse(url))).use { f -> film.outputStream().use { f.copyTo(it, 256 shl 10) } } }.isSuccess
            if (!got) throw IOException("no video")
            android.media.MediaMetadataRetriever().run { try {
                setDataSource(film.path)
                fun of(k: Int) = extractMetadata(k)?.toLongOrNull() ?: 0L
                val long = of(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)
                val from = at.coerceIn(0, maxOf(0, long - seconds * 1000L)); val n = (minOf(seconds * 1000L, long - from) / 100).toInt().coerceAtLeast(1)
                val first = getFrameAtTime(from * 1000, android.media.MediaMetadataRetriever.OPTION_CLOSEST) ?: throw IOException("no picture")
                val k = minOf(1f, 320f / first.width, 570f / first.height); val w = (first.width * k).toInt().coerceAtLeast(1); val h = (first.height * k).toInt().coerceAtLeast(1)
                fun frame(i: Int): IntArray? = getScaledFrameAtTime((from + i * 100L) * 1000, android.media.MediaMetadataRetriever.OPTION_CLOSEST, w, h)?.let { b ->
                    val b2 = if (b.width == w && b.height == h) b else android.graphics.Bitmap.createScaledBitmap(b, w, h, true)
                    IntArray(w * h).also { b2.copy(android.graphics.Bitmap.Config.ARGB_8888, false).getPixels(it, 0, w, 0, 0, w, h) }
                }
                made.outputStream().buffered().use { o ->
                    val g = Gif(o, w, h, (0..5).mapNotNull { frame(it * (n - 1) / 5) })
                    for (i in 0 until n) frame(i)?.let { g.add(it, 10) }
                    g.end()
                }
            } finally { release() } }
            val v = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, item.who.replace(Regex("[^\\w.-]"), "_") + "_" + item.key.substringAfter(":") + "_${at / 1000}s.gif"); put(MediaStore.MediaColumns.MIME_TYPE, "image/gif")
                put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/Ultrafeed/GIFs"); put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val u = app.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v) ?: throw IOException("the phone refused the file")
            try { app.contentResolver.openOutputStream(u)!!.use { o -> made.inputStream().use { it.copyTo(o) } }; app.contentResolver.update(u, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null) } catch (e: Exception) { drop(u); throw e }
            u
        }.onFailure { android.util.Log.w("Ultrafeed", "gif ${item.key}", it) }.getOrNull()
        film.delete(); made.delete()
        main.post { done(uri) }
    }

    companion object {
        fun folder(group: String) = group.replace(Regex("[\\\\/:*?\"<>|\\p{Cntrl}]"), " ").trim().trim('.').take(60).ifEmpty { "Saved" }
        fun kind(b: ByteArray): String? {
            val s = String(b, Charsets.ISO_8859_1)
            return when {
                s.startsWith("\u00ff\u00d8\u00ff") -> "image/jpeg"
                s.startsWith("\u0089PNG") -> "image/png"
                s.startsWith("RIFF") && s.endsWith("WEBP") -> "image/webp"
                s.substring(4, 8) == "ftyp" -> if (s.substring(8, 12).let { it.startsWith("hei") || it.startsWith("mif") || it.startsWith("avi") }) "image/heic" else "video/mp4"
                else -> null
            }
        }
    }
}
