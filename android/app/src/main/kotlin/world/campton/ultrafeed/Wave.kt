package world.campton.ultrafeed

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.os.SystemClock
import android.view.View
import world.campton.ultrafeed.Ui.dp
import kotlin.math.sin

/** The volume, drawn as a sound wave across the video. It fills from the left as the finger slides, and moves while it's up. */
class Wave(ctx: Context) : View(ctx) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeCap = Paint.Cap.ROUND }
    private var level = 0f
    private val mix = android.animation.ArgbEvaluator()

    init { alpha = 0f; visibility = GONE; importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO }

    fun show(to: Float) { level = to; if (visibility != VISIBLE || alpha < 1f) { visibility = VISIBLE; animate().cancel(); animate().alpha(1f).setStartDelay(0).setDuration(90).start() }; invalidate() }
    fun leave() { animate().alpha(0f).setStartDelay(450).setDuration(250).withEndAction { visibility = GONE }.start() }

    override fun onDraw(g: Canvas) {
        val thick = dp(7).toFloat(); val gap = dp(5).toFloat()
        val n = ((width - thick) / (thick + gap)).toInt()
        val left = (width - n * (thick + gap) + gap) / 2 + thick / 2
        val t = SystemClock.uptimeMillis() / 260.0
        paint.strokeWidth = thick
        for (i in 0 until n) {
            val at = i / (n - 1f)
            val on = level > 0f && at <= level
            // Quiet on the left, tall on the right, so the shape itself says which way is louder.
            val tall = (0.15 + 0.85 * at) * (0.62 + 0.38 * sin(i * 0.9 + if (on) t else 0.0))
            val h = (tall * (height - thick) / 2).toFloat().coerceAtLeast(1f)
            paint.color = when { !on -> 0x59FFFFFF; at < .5f -> mix.evaluate(at * 2, BLUE, GOLD) as Int; else -> mix.evaluate(at * 2 - 1, GOLD, Ui.CLAUDE) as Int }
            val x = left + i * (thick + gap)
            g.drawLine(x, height / 2f - h, x, height / 2f + h, paint)
        }
        if (visibility == VISIBLE) postInvalidateOnAnimation()
    }

    private companion object { val BLUE = Color.rgb(110, 155, 201); val GOLD = Color.rgb(227, 188, 106) }
}
