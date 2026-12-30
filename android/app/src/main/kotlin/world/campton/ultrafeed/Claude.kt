package world.campton.ultrafeed

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File

/** Pictures waiting to go to Claude, and the two ways the Claude app lets another app hand them over. */
class Tray(private val act: Activity) {
    private val dir = File(act.filesDir, "tray").apply { mkdirs() }
    private val from = act.getSharedPreferences("tray", 0)
    /** What to ask Claude. Kept, so an update or a restart doesn't lose it. */
    var note: String
        get() = from.getString("note", "").orEmpty()
        set(v) = from.edit().putString("note", v).apply()
    val pictures: List<File> get() = dir.listFiles().orEmpty().filter { it.length() > 0 }.sortedBy { it.name }

    fun add(b: Bitmap, link: String) {
        val f = File(dir, "${System.currentTimeMillis()}.jpg")
        f.outputStream().use { b.compress(Bitmap.CompressFormat.JPEG, 92, it) }
        from.edit().putString(f.name, link).apply()
    }
    fun add(uri: Uri): Boolean = runCatching {
        val source = android.graphics.ImageDecoder.createSource(act.contentResolver, uri)
        add(android.graphics.ImageDecoder.decodeBitmap(source) { d, info, _ ->
            d.allocator = android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE
            val big = maxOf(info.size.width, info.size.height); if (big > 2400) d.setTargetSampleSize(big / 2400 + 1)
        }, "")
    }.isSuccess
    fun has(link: String) = pictures.any { from.getString(it.name, "") == link }
    fun remove(f: File) { f.delete(); from.edit().remove(f.name).apply() }

    private fun uri(f: File) = FileProvider.getUriForFile(act, "world.campton.ultrafeed.files", f)
    private fun message(project: String, note: String): String {
        val links = pictures.mapNotNull { from.getString(it.name, "") }.filter { it.isNotEmpty() }.distinct()
        return listOf(if (project.isEmpty()) "" else "For my project: $project", note.trim(), if (links.isEmpty()) "" else "From: " + links.joinToString(" ")).filter { it.isNotEmpty() }.joinToString("\n\n")
    }

    /** Hands every picture and the note to the Claude app. Falls back to the phone's share sheet. */
    fun send(project: String, note: String): Boolean {
        val uris = ArrayList(pictures.map(::uri))
        val i = Intent(if (uris.size > 1) Intent.ACTION_SEND_MULTIPLE else Intent.ACTION_SEND)
        i.type = if (uris.isEmpty()) "text/plain" else "image/jpeg"
        if (uris.size > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris) else uris.firstOrNull()?.let { i.putExtra(Intent.EXTRA_STREAM, it) }
        i.putExtra(Intent.EXTRA_TEXT, message(project, note))
        if (uris.isNotEmpty()) i.clipData = ClipData.newUri(act.contentResolver, "pictures", uris[0]).apply { uris.drop(1).forEach { addItem(ClipData.Item(it)) } }
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        return runCatching { act.startActivity(Intent(i).setPackage("com.anthropic.claude")) }.isSuccess || runCatching { act.startActivity(Intent.createChooser(i, null)) }.isSuccess
    }

    /** Opens the project itself, with a picture or the note ready to paste. Links can't carry pictures. */
    fun open(link: String, note: String, picture: File?): Boolean {
        val board = act.getSystemService(ClipboardManager::class.java)
        if (picture != null) board.setPrimaryClip(ClipData.newUri(act.contentResolver, "picture", uri(picture)))
        else if (note.isNotBlank()) board.setPrimaryClip(ClipData.newPlainText("note", note))
        return runCatching { act.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link))) }.isSuccess
    }

    companion object {
        fun projectLink(s: String) = s.trim().let { if (it.isEmpty() || Regex("https://claude\\.ai/[\\w/?=&%.-]+|claude://[\\w/?=&%.-]+").matches(it)) it else null }
    }
}
