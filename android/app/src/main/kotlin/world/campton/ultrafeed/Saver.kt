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
import java.io.IOException

/** Writes a post's files to the phone's gallery: Movies/Ultrafeed/<group> and Pictures/Ultrafeed/<group>. */
@androidx.annotation.OptIn(UnstableApi::class)
class Saver(private val app: App) {
    private val main = Handler(Looper.getMainLooper())

    fun save(item: Item, group: String, done: (List<String>?) -> Unit) = app.io.execute {
        val uris = ArrayList<Uri>()
        val ok = runCatching { item.media.forEachIndexed { i, m -> uris += one(item, i, m, group) } }.isSuccess
        if (!ok) for (u in uris) runCatching { app.contentResolver.delete(u, null, null) }
        main.post { done(if (ok) uris.map { it.toString() } else null) }
    }

    private fun one(item: Item, i: Int, m: Media, group: String): Uri {
        var last: Exception = IOException("no address")
        // From the cache first, then straight from the site, in case the cache is mid-write or incomplete.
        for (url in m.urls) for (from in listOf(app.media, app.direct)) try { return write(item, i, m, group, url, from) } catch (e: Exception) { last = e; android.util.Log.w("Ultrafeed", "save ${item.key}", e) }
        throw last
    }

    private fun write(item: Item, i: Int, m: Media, group: String, url: String, by: DataSource.Factory): Uri {
        DataSourceInputStream(by.createDataSource(), DataSpec(Uri.parse(url))).use { from ->
            // Sites answer an old address with a small error page, so look before writing.
            val head = ByteArray(12)
            var n = 0
            while (n < 12) { val r = from.read(head, n, 12 - n); if (r < 0) break; n += r }
            val type = kind(head) ?: throw IOException("not a picture or a video")
            if (m.video != (type == "video/mp4")) throw IOException("wrong kind of file")
            val safe = item.who.replace(Regex("[^\\w.-]"), "_").ifEmpty { item.site }
            val name = safe + "_" + item.key.substringAfter(":") + (if (item.media.size > 1) "_${i + 1}" else "") + "." + type.substringAfter("/").replace("jpeg", "jpg")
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

    fun delete(saved: Saved) = app.io.execute { for (u in saved.uris) runCatching { app.contentResolver.delete(Uri.parse(u), null, null) } }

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
