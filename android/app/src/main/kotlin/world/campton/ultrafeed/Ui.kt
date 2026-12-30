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
    val CLAUDE = Color.rgb(217, 119, 87)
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

    fun key(c: Context, label: String, main: Boolean = false, icon: String? = null, fill: Int = if (main) FG else KEY, go: () -> Unit) = text(c, label, 14f, if (main) BG else FG, true).apply {
        gravity = Gravity.CENTER; minHeight = dp(44); setPadding(dp(18), dp(8), dp(18), dp(8))
        background = round(fill, dp(22).toFloat(), if (main) 0 else LINE)
        if (icon != null) { text = beside(c, icon, label, if (main) BG else FG) }
        setOnClickListener { go() }; weigh(this)
    }

    /** The icon sits right before the words, however wide the key is. */
    private fun beside(c: Context, name: String, label: String, color: Int) = android.text.SpannableString("\u00a0  $label").apply {
        setSpan(android.text.style.ImageSpan(icon(c, name, 18, color), android.text.style.ImageSpan.ALIGN_CENTER), 0, 1, 0)
    }

    /** A choice that's filled while it's on. */
    fun chip(c: Context, label: String, on: Boolean, go: () -> Unit) = text(c, label, 13.5f, if (on) BG else FG, true).apply {
        gravity = Gravity.CENTER; minHeight = dp(38); setPadding(dp(14), 0, dp(14), 0); isSelected = on
        background = round(if (on) FG else KEY, dp(19).toFloat(), if (on) 0 else LINE)
        setOnClickListener { go() }; weigh(this)
    }

    fun iconKey(c: Context, name: String, label: String, size: Int = 26, go: () -> Unit) = ImageView(c).apply {
        setImageDrawable(icon(c, name, size, if (name == "claude") CLAUDE else FG)); scaleType = ImageView.ScaleType.CENTER; contentDescription = label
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


    // Thick and round: a stroke of 3 on a 24 grid, round ends, no sharp corners.
    private val PATHS = mapOf(
        "feed" to "M8 6.2v11.6a1 1 0 0 0 1.5.86l9.4-5.8a1 1 0 0 0 0-1.72L9.500 5.340A1 1 0 0 0 8 6.200z",
        "saved" to "M3 8a3 3 0 0 1 3-3h2.600a2 2 0 0 1 1.500.700l1.100 1.300H18a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z",
        "mix" to "M3.500 8h7M17.500 8h3M3.500 16h3M13.500 16h7M14 5.300a2.700 2.700 0 1 1 0 5.400a2.700 2.700 0 1 1 0-5.400zM10 13.300a2.700 2.700 0 1 1 0 5.400a2.700 2.700 0 1 1 0-5.400z",
        "save" to "M12 4v10.500M7 10l5 5 5-5M5 20h14",
        "check" to "M5 12.500l4.700 4.700L19 7.500",
        "more" to "M5 12h.01M12 12h.01M19 12h.01",
        "sound" to "M4 10.500a1 1 0 0 1 1-1h2.300L11 6.200a.6.6 0 0 1 1 .45v10.700a.6.6 0 0 1-1 .45L7.300 14.500H5a1 1 0 0 1-1-1zM16 9.500a4 4 0 0 1 0 5M19 6.700a8.200 8.200 0 0 1 0 10.600",
        "mute" to "M4 10.500a1 1 0 0 1 1-1h2.300L11 6.200a.6.6 0 0 1 1 .45v10.700a.6.6 0 0 1-1 .45L7.300 14.500H5a1 1 0 0 1-1-1zM16.800 9.400l5.200 5.200M22 9.400l-5.200 5.200",
        "close" to "M17.500 6.500l-11 11M6.500 6.500l11 11",
        "again" to "M20 12a8 8 0 1 1-2.500-5.800L20 8.500M20 4v4.500h-4.500",
        "plus" to "M12 5v14M5 12h14",
        "wait" to "M12 3.500a8.500 8.500 0 1 0 8.500 8.500",
        // Claude's own mark, from Simple Icons.
        "claude" to "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z",
    )

    fun icon(c: Context, name: String, size: Int, color: Int): Drawable {
        val path: Path = PathParser.createPathFromPathData(PATHS.getValue(name))
        val px = c.dp(size)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; style = if (name == "claude") Paint.Style.FILL else Paint.Style.STROKE; strokeWidth = if (name == "more") 4.4f else 3f; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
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
