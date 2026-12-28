package world.campton.ultrafeed

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.animation.OvershootInterpolator
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.graphics.PathParser

/** The Lens look on a phone: matte near-black, hairlines, keys that sink and spring back. */
object Ui {
    val BG = Color.rgb(9, 9, 11); val CARD = Color.rgb(17, 17, 19); val KEY = Color.rgb(27, 27, 31); val WELL = Color.rgb(5, 5, 6)
    val FG = Color.rgb(250, 250, 250); val DIM = Color.rgb(161, 161, 170); val LINE = Color.argb(28, 255, 255, 255)
    val GLASS = Color.argb(184, 9, 9, 11)
    const val FILL = ViewGroup.LayoutParams.MATCH_PARENT
    const val WRAP = ViewGroup.LayoutParams.WRAP_CONTENT

    fun View.dp(n: Number) = context.dp(n)
    fun Context.dp(n: Number) = (n.toFloat() * resources.displayMetrics.density + 0.5f).toInt()

    fun round(fill: Int, r: Float, line: Int = LINE, px: Int = 1) = GradientDrawable().apply { setColor(fill); cornerRadius = r; if (line != 0) setStroke(px, line) }

    fun text(c: Context, s: String, size: Float = 14f, color: Int = FG, bold: Boolean = false) = TextView(c).apply {
        text = s; setTextSize(TypedValue.COMPLEX_UNIT_SP, size); setTextColor(color); includeFontPadding = false
        if (bold) typeface = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.BOLD)
        setLineSpacing(0f, 1.2f)
    }

    /** Presses have weight: down fast, back with a small spring. */
    @android.annotation.SuppressLint("ClickableViewAccessibility")
    fun weigh(v: View): View {
        v.setOnTouchListener { x, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> x.animate().scaleX(.93f).scaleY(.93f).setDuration(70).start()
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> x.animate().scaleX(1f).scaleY(1f).setDuration(220).setInterpolator(OvershootInterpolator(2f)).start()
            }
            false
        }
        return v
    }

    fun key(c: Context, label: String, main: Boolean = false, icon: String? = null, go: () -> Unit) = text(c, label, 14f, if (main) BG else FG, true).apply {
        gravity = Gravity.CENTER; minHeight = dp(44); setPadding(dp(18), dp(8), dp(18), dp(8))
        background = round(if (main) FG else KEY, dp(22).toFloat(), if (main) 0 else LINE)
        if (icon != null) { setCompoundDrawables(icon(c, icon, 17, if (main) BG else FG), null, null, null); compoundDrawablePadding = dp(8) }
        setOnClickListener { go() }; weigh(this)
    }

    /** A choice that's filled while it's on. */
    fun chip(c: Context, label: String, on: Boolean, go: () -> Unit) = text(c, label, 13.5f, if (on) BG else FG, true).apply {
        gravity = Gravity.CENTER; minHeight = dp(38); setPadding(dp(14), 0, dp(14), 0); isSelected = on
        background = round(if (on) FG else KEY, dp(19).toFloat(), if (on) 0 else LINE)
        setOnClickListener { go() }; weigh(this)
    }

    fun iconKey(c: Context, name: String, label: String, size: Int = 26, go: () -> Unit) = ImageView(c).apply {
        setImageDrawable(icon(c, name, size, FG)); scaleType = ImageView.ScaleType.CENTER; contentDescription = label
        setOnClickListener { go() }; weigh(this)
    }

    fun field(c: Context, hint: String, value: String = "") = EditText(c).apply {
        setHint(hint); setText(value); setTextColor(FG); setHintTextColor(DIM); setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
        background = round(WELL, dp(14).toFloat()); setPadding(dp(14), dp(12), dp(14), dp(12)); minHeight = dp(46)
    }

    fun column(c: Context, gap: Int = 0, vararg kids: View) = LinearLayout(c).apply { orientation = LinearLayout.VERTICAL; kids.forEachIndexed { i, k -> addView(k, LinearLayout.LayoutParams(FILL, WRAP).apply { if (i > 0) topMargin = dp(gap) }) } }
    fun row(c: Context, gap: Int = 8, vararg kids: View) = LinearLayout(c).apply { gravity = Gravity.CENTER_VERTICAL; kids.forEachIndexed { i, k -> addView(k, LinearLayout.LayoutParams(WRAP, WRAP).apply { if (i > 0) marginStart = dp(gap) }) } }
    fun strip(c: Context, kids: List<View>) = HorizontalScrollView(c).apply { isHorizontalScrollBarEnabled = false; clipToPadding = false; addView(row(c, 8, *kids.toTypedArray())) }
    fun at(w: Int, h: Int, g: Int = Gravity.NO_GRAVITY) = FrameLayout.LayoutParams(w, h, g)


    private val PATHS = mapOf(
        "feed" to "M7 4.5v15l12-7.5z", "saved" to "M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
        "claude" to "M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.900-5.700A8.500 8.500 0 1 1 21 11.500zM12 8v7M8.500 11.500h7", "mix" to "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
        "save" to "M12 4v11M7 10.5l5 5 5-5M5 20h14", "check" to "M5 12.5l4.5 4.5L19 7.5", "more" to "M5 12h.01M12 12h.01M19 12h.01",
        "sound" to "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11", "mute" to "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5",
        "close" to "M18 6 6 18M6 6l12 12", "again" to "M20 11a8 8 0 1 0-2 6.200M20 5v6h-6", "plus" to "M12 5v14M5 12h14", "wait" to "M12 3a9 9 0 1 0 9 9",
    )

    fun icon(c: Context, name: String, size: Int, color: Int): Drawable {
        val path: Path = PathParser.createPathFromPathData(PATHS.getValue(name))
        val px = c.dp(size)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; style = Paint.Style.STROKE; strokeWidth = if (name == "more") 3.6f else 2.3f; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
        return object : Drawable() {
            init { setBounds(0, 0, px, px) }
            override fun draw(g: Canvas) { g.save(); g.translate(bounds.left.toFloat(), bounds.top.toFloat()); g.scale(bounds.width() / 24f, bounds.height() / 24f); g.drawPath(path, paint); g.restore() }
            override fun getIntrinsicWidth() = px
            override fun getIntrinsicHeight() = px
            override fun setAlpha(a: Int) { paint.alpha = a }
            override fun setColorFilter(f: ColorFilter?) { paint.colorFilter = f }
            override fun setTintList(t: ColorStateList?) {}
            @Deprecated("") override fun getOpacity() = PixelFormat.TRANSLUCENT
        }
    }
}
