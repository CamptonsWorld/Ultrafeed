package world.campton.ultrafeed

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import androidx.core.graphics.PathParser
import world.campton.ultrafeed.Ui.dp

/**
 * The same flat, matte pictures as the browser version's row (FLAT in src/app/ui.js), on a 24 grid. Each has its
 * own darker lower edge and a soft shadow, and no frame.
 */
object Flat {
    private class Part(val d: String, val color: Long, val line: Float = 0f, val fill: Boolean = line == 0f, val turn: Float = 0f)
    private class Art(val edge: Long, vararg val parts: Part)
    private fun dot(x: Double, y: Double, r: Double) = "M${x - r} ${y}a$r $r 0 1 0 ${2 * r} 0a$r $r 0 1 0 ${-2 * r} 0z"
    private fun box(x: Double, y: Double, w: Double, h: Double, r: Double) = "M${x + r} ${y}h${w - 2 * r}a$r $r 0 0 1 $r ${r}v${h - 2 * r}a$r $r 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a$r $r 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a$r $r 0 0 1 $r ${-r}z"
    private const val HEART = "M12 21.2 3.7 12.9a5.5 5.5 0 0 1 0-7.7 5.4 5.4 0 0 1 7.7 0l.6.6.6-.6a5.4 5.4 0 0 1 7.7 0 5.5 5.5 0 0 1 0 7.7z"

    private val ART by lazy { mapOf(
        "heart" to Art(0xFF85858F, Part(HEART, 0xFFECECF1)),
        "hearted" to Art(0xFF93293A, Part(HEART, 0xFFEE5566)),
        "claude" to Art(0xFF8D4630, Part(Ui.path("claude"), 0xFFD97757)),
        "link" to Art(0xFF3F5C7D, Part(box(10.2, 8.3, 11.8, 7.4, 3.7), 0xFF6B8FB8, 3.1f, turn = -45f), Part(box(2.0, 8.3, 11.8, 7.4, 3.7), 0xFF93B4D8, 3.1f, turn = -45f)),
        "dots" to Art(0xFF65579A, Part(dot(4.3, 12.0, 2.7) + dot(12.0, 12.0, 2.7) + dot(19.7, 12.0, 2.7), 0xFFA998DC)),
        "open" to Art(0xFF8E6F2A, Part("M6.2 9.5h11.6L12 16z", 0xFFE2BB62, 3f, true)),
        "shut" to Art(0xFF8E6F2A, Part("M6.2 14.5h11.6L12 8z", 0xFFE2BB62, 3f, true)),
        "feed" to Art(0xFF345A87, Part(box(2.0, 2.0, 20.0, 20.0, 5.5), 0xFF6F9FD6), Part("M9.3 7.6v8.8l7-4.4z", 0xFFFFFFFF, 1.6f, true)),
        "news" to Art(0xFF777B86, Part("M18 8h2.5A1.5 1.5 0 0 1 22 9.5V18a3 3 0 0 1-3 3h-2z", 0xFFA9AEBB), Part("M2 5a2 2 0 0 1 2-2h12.5a2 2 0 0 1 2 2v13.5A2.5 2.5 0 0 0 20 21H4.5A2.5 2.5 0 0 1 2 18.5z", 0xFFE6E3DA),
            Part("M5 7h10.5M11.5 11.5h4M11.5 15h4M5 18h10.5", 0xFF7D8391, 1.7f), Part(box(4.5, 10.3, 5.0, 5.2, 1.0), 0xFF6B8FB8)),
        "saved" to Art(0xFF8A6B2A, Part("M2 6.5A2.5 2.5 0 0 1 4.5 4h4.2l2.5 2.5h8.3A2.5 2.5 0 0 1 22 9v9.5a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5z", 0xFFE2BB62), Part("M12 18.3l-3.7-3.7a2.35 2.35 0 0 1 3.3-3.3l.4.4.4-.4a2.35 2.35 0 0 1 3.3 3.3z", 0xFFDD5A68)),
        "mix" to Art(0xFF51467C, Part("M5 3v18M12 3v18M19 3v18", 0xFF8A7BC0, 2.6f), Part(box(1.8, 12.5, 6.4, 4.6, 2.0) + box(8.8, 5.5, 6.4, 4.6, 2.0) + box(15.8, 13.5, 6.4, 4.6, 2.0), 0xFFC3B6EA)),
        "all" to Art(0xFF4B4B55, Part(box(2.0, 2.0, 9.2, 9.2, 2.8), 0xFF6F9FD6), Part(box(12.8, 2.0, 9.2, 9.2, 2.8), 0xFFDD5A68), Part(box(2.0, 12.8, 9.2, 9.2, 2.8), 0xFFE2B04E), Part(box(12.8, 12.8, 9.2, 9.2, 2.8), 0xFF6FB588)),
    ) }
    private val drawn = HashMap<String, Bitmap>()

    /** Room around the picture for its shadow, in dp on each side. */
    const val ROOM = 6
    /** [size] is the picture itself. The drawable is [ROOM] wider on every side. */
    fun get(c: Context, name: String, size: Int): Drawable = BitmapDrawable(c.resources, drawn.getOrPut("$name $size ${c.resources.displayMetrics.densityDpi}") {
        val art = ART.getValue(name); val all = c.dp(size + 2 * ROOM); val k = c.dp(size) / 24f; val room = c.dp(ROOM).toFloat()
        val b = Bitmap.createBitmap(all, all, Bitmap.Config.ARGB_8888); val g = Canvas(b)
        fun lay(down: Float, color: Long?, blur: Float) {
            g.save(); g.translate(room, room + c.dp(down)); g.scale(k, k)
            for (p in art.parts) {
                val path = PathParser.createPathFromPathData(p.d)
                if (p.turn != 0f) path.transform(Matrix().apply { setRotate(p.turn, 12f, 12f) })
                g.drawPath(path, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    this.color = (color ?: p.color).toInt(); strokeWidth = p.line; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND
                    style = if (!p.fill) Paint.Style.STROKE else if (p.line > 0) Paint.Style.FILL_AND_STROKE else Paint.Style.FILL
                    if (blur > 0) maskFilter = BlurMaskFilter(c.dp(blur) / k, BlurMaskFilter.Blur.NORMAL)
                })
            }
            g.restore()
        }
        lay(3.2f, 0x99000000, 2.6f); lay(1.6f, art.edge, 0f); lay(0f, null, 0f)
        b
    })
}
