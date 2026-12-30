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
        if (icon != null) { text = beside(c, icon, label, if (main && icon != "claude") BG else FG) }
        setOnClickListener { go() }; weigh(this)
    }

    /** The icon sits right before the words, however wide the key is. */
    fun beside(c: Context, name: String, label: String, color: Int) = android.text.SpannableString("\u00a0  $label").apply {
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
    /** Chips that run on to the next line. */
    fun flow(c: Context, kids: List<View>, gap: Int = 8): View = object : android.view.ViewGroup(c) {
        private fun place(w: Int, put: (View, Int, Int) -> Unit): Int {
            val g = dp(gap); var x = 0; var y = 0; var tall = 0
            for (i in 0 until childCount) { val k = getChildAt(i); if (x > 0 && x + k.measuredWidth > w) { x = 0; y += tall + g; tall = 0 }; put(k, x, y); x += k.measuredWidth + g; tall = maxOf(tall, k.measuredHeight) }
            return y + tall
        }
        override fun onMeasure(wide: Int, high: Int) {
            val w = MeasureSpec.getSize(wide)
            measureChildren(MeasureSpec.makeMeasureSpec(w, MeasureSpec.AT_MOST), MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED))
            setMeasuredDimension(w, place(w) { _, _, _ -> })
        }
        override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) { place(r - l) { k, x, y -> k.layout(x, y, x + k.measuredWidth, y + k.measuredHeight) } }
    }.apply { kids.forEach { addView(it, android.view.ViewGroup.LayoutParams(WRAP, WRAP)) } }
    fun at(w: Int, h: Int, g: Int = Gravity.NO_GRAVITY) = FrameLayout.LayoutParams(w, h, g)


    // Thick and round: a stroke of 3 on a 24 grid, round ends, no sharp corners.
    private val BRANDS = setOf("claude", "ig", "tt", "x")
    private val PATHS = mapOf(
        "feed" to "M8 6.2v11.6a1 1 0 0 0 1.5.86l9.4-5.8a1 1 0 0 0 0-1.72L9.500 5.340A1 1 0 0 0 8 6.200z",
        "save" to "M12 4v10.500M7 10l5 5 5-5M5 20h14",
        "check" to "M5 12.500l4.700 4.700L19 7.500",
        "more" to "M5 12h.01M12 12h.01M19 12h.01",
        "sound" to "M4 10.500a1 1 0 0 1 1-1h2.300L11 6.200a.6.6 0 0 1 1 .45v10.700a.6.6 0 0 1-1 .45L7.300 14.500H5a1 1 0 0 1-1-1zM16 9.500a4 4 0 0 1 0 5M19 6.700a8.200 8.200 0 0 1 0 10.600",
        "mute" to "M4 10.500a1 1 0 0 1 1-1h2.300L11 6.200a.6.6 0 0 1 1 .45v10.700a.6.6 0 0 1-1 .45L7.300 14.500H5a1 1 0 0 1-1-1zM16.800 9.400l5.200 5.200M22 9.400l-5.200 5.200",
        "close" to "M17.500 6.500l-11 11M6.500 6.500l11 11",
        "again" to "M20 12a8 8 0 1 1-2.500-5.800L20 8.500M20 4v4.500h-4.500",
        "plus" to "M12 5v14M5 12h14",
        "minus" to "M5 12h14",
        "hide" to "M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17zM6.200 6.200l11.600 11.600",
        "share" to "M12 15V4M7.500 8L12 3.500 16.500 8M5 13v4.500a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V13",
        "link" to "M10 14.200a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-.8.8M14 9.800a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l.8-.8",
        "wait" to "M12 3.500a8.500 8.500 0 1 0 8.500 8.500",
        // The brands' own marks, from Simple Icons. These are filled, not drawn with a stroke.
        "ig" to "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
        "x" to "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
        "tt" to "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
        "claude" to "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z",
    )

    /** Flat emoji for the bottom bar, in matte colours on a 32 grid. Shapes from Microsoft's Fluent Emoji (MIT, see assets/licenses.txt). */
    private val EMOJI = mapOf(
        "news" to listOf(
            0xFFA79C8C.toInt() to "M4 7a2 2 0 0 1 2-2h23a2 2 0 0 1 2 2v22a2 2 0 0 1-2 2H4a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3",
            0xFFEDE6D9.toInt() to "M28 10a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v18a2 2 0 0 0 2 2h25.5a1.5 1.5 0 0 1-1.5-1.5z",
            0xFF8C8172.toInt() to "M4 11a1 1 0 0 1 1-1h20a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1m0 3.5a.5.5 0 0 1 .5-.5h21a.5.5 0 0 1 0 1h-21a.5.5 0 0 1-.5-.5M19.5 17a.5.5 0 0 0 0 1h6a.5.5 0 0 0 0-1zm-.5 3.5a.5.5 0 0 1 .5-.5h6a.5.5 0 0 1 0 1h-6a.5.5 0 0 1-.5-.5m.5 2.5a.5.5 0 0 0 0 1h6a.5.5 0 0 0 0-1zm-.5 3.5a.5.5 0 0 1 .5-.5h6a.5.5 0 0 1 0 1h-6a.5.5 0 0 1-.5-.5M6 17a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2z",
        ),
        "feed" to listOf(
            0xFF6E9BC9.toInt() to "M2 6a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z",
            0xFFF2EFEA.toInt() to "M23.5 15.134a1 1 0 0 1 0 1.732l-12 6.928a1 1 0 0 1-1.5-.866V9.072a1 1 0 0 1 1.5-.866z",
        ),
        "saved" to listOf(
            0xFFC9964A.toInt() to "m15.385 7.39l-2.477-2.475A3.12 3.12 0 0 0 10.698 4H4.126A2.125 2.125 0 0 0 2 6.125V13.5h28v-3.363a2.125 2.125 0 0 0-2.125-2.125H16.888a2.13 2.13 0 0 1-1.503-.621",
            0xFFE3BC6A.toInt() to "M27.875 30H4.125A2.12 2.12 0 0 1 2 27.888V13.112C2 11.945 2.951 11 4.125 11h23.75c1.174 0 2.125.945 2.125 2.112v14.776A2.12 2.12 0 0 1 27.875 30",
        ),
        "mix" to listOf(
            0xFF9A8FC4.toInt() to "M23.958 2H8.042A3.046 3.046 0 0 0 5 5.05v21.9A3.046 3.046 0 0 0 8.042 30h15.916A3.046 3.046 0 0 0 27 26.95V5.05A3.046 3.046 0 0 0 23.958 2",
            0xFF6F6699.toInt() to "M7 7.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5A.75.75 0 0 1 7 7.25m.75 8a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5zm14 0a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5zm0-8.75a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5zM7 25.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75m14.75-.75a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5z",
            0xFFC3BCDD.toInt() to "M12.5 9a3.5 3.5 0 1 1 7 0v14a3.5 3.5 0 1 1-7 0z",
            0xFF4B4570.toInt() to "M13.5 9a2.5 2.5 0 0 1 5 0v14a2.5 2.5 0 0 1-5 0z",
            0xFFF2EFEA.toInt() to "M11 12a2 2 0 0 1 2-2h6a2 2 0 1 1 0 4h-6a2 2 0 0 1-2-2",
        ),
    )

    fun emoji(c: Context, name: String, size: Int): Drawable {
        val parts = EMOJI.getValue(name).map { (color, d) -> Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color } to PathParser.createPathFromPathData(d) }
        val px = c.dp(size)
        return object : Drawable() {
            override fun draw(g: Canvas) { g.save(); g.translate(bounds.left.toFloat(), bounds.top.toFloat()); g.scale(bounds.width() / 32f, bounds.height() / 32f); for ((p, d) in parts) g.drawPath(d, p); g.restore() }
            override fun getIntrinsicWidth() = px
            override fun getIntrinsicHeight() = px
            override fun setAlpha(a: Int) {}
            override fun setColorFilter(f: ColorFilter?) {}
            @Deprecated("") override fun getOpacity() = PixelFormat.TRANSLUCENT
        }
    }

    fun icon(c: Context, name: String, size: Int, color: Int): Drawable {
        val path: Path = PathParser.createPathFromPathData(PATHS.getValue(name))
        val px = c.dp(size)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; style = if (name in BRANDS) Paint.Style.FILL else Paint.Style.STROKE; strokeWidth = if (name == "more") 4.4f else 3f; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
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
