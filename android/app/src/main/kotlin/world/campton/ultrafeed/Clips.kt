package world.campton.ultrafeed

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.os.SystemClock
import android.view.GestureDetector
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.graphics.drawable.toBitmap
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import androidx.recyclerview.widget.RecyclerView
import androidx.viewpager2.widget.ViewPager2
import coil.dispose
import coil.load
import world.campton.ultrafeed.Ui.dp

/** One picture or one video, filling the screen. */
@androidx.annotation.OptIn(UnstableApi::class)
class Piece(ctx: Context, private val broken: () -> Unit) : FrameLayout(ctx) {
    private val app = ctx.applicationContext as App
    private val texture = TextureView(ctx)
    private val still = ImageView(ctx).apply { scaleType = ImageView.ScaleType.FIT_CENTER }
    private var media: Media? = null
    private var urls: List<String> = emptyList()
    private var tryAt = 0
    private var again = 0
    var player: ExoPlayer? = null; private set
    private var active = false
    var held = false; private set

    init {
        addView(texture, Ui.at(Ui.FILL, Ui.FILL, Gravity.CENTER))
        addView(still, Ui.at(Ui.FILL, Ui.FILL, Gravity.CENTER))
    }

    fun bind(m: Media, cover: String, local: String?) {
        release()
        media = m; tryAt = 0; again = 0
        urls = if (local != null) listOf(local) else m.urls
        still.visibility = VISIBLE; still.alpha = 1f
        still.scaleType = fit(m.w, m.h)
        texture.visibility = if (m.video) VISIBLE else GONE
        val picture = if (m.video) cover else urls.first()
        if (picture.isEmpty()) still.setImageDrawable(null) else still.load(app.rewrite(Uri.parse(picture))) { crossfade(false); listener(onError = { _, _ -> if (!m.video) broken() }) }
        if (m.video) start()
    }

    /** Fills the screen when little would be cut off, as both apps do, and otherwise shows the whole picture. */
    private fun fit(w: Int, h: Int): ImageView.ScaleType {
        val sw = resources.displayMetrics.widthPixels.toFloat(); val sh = resources.displayMetrics.heightPixels.toFloat()
        if (w == 0 || h == 0) return ImageView.ScaleType.FIT_CENTER
        val r = (w.toFloat() / h) / (sw / sh)
        return if (r in 0.75f..1.4f) ImageView.ScaleType.CENTER_CROP else ImageView.ScaleType.FIT_CENTER
    }

    private fun start() {
        // A short buffer starts fast. Playback begins after a quarter second of video is in.
        val load = DefaultLoadControl.Builder().setBufferDurationsMs(8_000, 20_000, 250, 700).setPrioritizeTimeOverSizeThresholds(true).build()
        val p = ExoPlayer.Builder(context).setLoadControl(load).build()
        player = p
        p.setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
        p.setHandleAudioBecomingNoisy(true)
        p.repeatMode = Player.REPEAT_MODE_ONE
        p.volume = if (app.store.sound) 1f else 0f
        p.setVideoTextureView(texture)
        p.addListener(object : Player.Listener {
            override fun onRenderedFirstFrame() { again = 0; still.visibility = INVISIBLE }
            override fun onVideoSizeChanged(s: VideoSize) = size(s.width, s.height)
            override fun onPlayerError(e: PlaybackException) {
                // The phone can take a decoder away, such as after a call. The file is fine, so pick up where it was.
                val decoder = e.errorCode in 1000..1999 || e.errorCode in 4000..4999
                if (decoder && again++ < 4) postDelayed({ if (player === p) p.prepare() }, 300L * again)
                else if (++tryAt < urls.size) open() else broken()
            }
        })
        open()
    }

    private fun open() {
        val p = player ?: return
        p.setMediaSource(ProgressiveMediaSource.Factory(app.media).createMediaSource(MediaItem.fromUri(urls[tryAt])))
        p.playWhenReady = active && !held
        p.prepare()
    }

    private fun size(w: Int, h: Int) {
        if (w == 0 || h == 0 || width == 0) return
        val a = width.toFloat() / w; val b = height.toFloat() / h
        val k = if (fit(w, h) == ImageView.ScaleType.CENTER_CROP) maxOf(a, b) else minOf(a, b)
        texture.layoutParams = Ui.at((w * k).toInt(), (h * k).toInt(), Gravity.CENTER)
    }

    fun play(on: Boolean) { active = on; if (!on) { held = false }; player?.playWhenReady = on && !held; if (!on) player?.seekTo(0) }
    fun pause() { player?.playWhenReady = false }
    fun resume() { if (active && !held) player?.playWhenReady = true }
    fun toggle() { if (player != null) { held = !held; player!!.playWhenReady = !held } }
    fun frame(): Bitmap? = if (media?.video == true && still.visibility != VISIBLE && texture.isAvailable) {
        // At the video's own size, not the screen's.
        val s = player?.videoSize
        if (s != null && s.width > 0) texture.getBitmap(s.width, s.height) else texture.bitmap
    } else still.drawable?.toBitmap()

    fun release() { player?.release(); player = null; still.dispose(); active = false; held = false }
}

/** One post: a piece, or several side by side. */
@SuppressLint("ClickableViewAccessibility", "ViewConstructor")
class Clip(ctx: Context, private val on: Taps) : FrameLayout(ctx) {
    interface Taps { fun onTwice(); fun onBroken(item: Item); fun onHeld(on: Boolean); fun onSlide(part: Float, start: Boolean); fun onSlid() }
    var item: Item? = null; private set
    private var local: List<String>? = null
    private val pieces = HashMap<Int, Piece>()
    private var at = 0
    private var active = false
    private val slides = ViewPager2(ctx).apply { orientation = ViewPager2.ORIENTATION_HORIZONTAL; offscreenPageLimit = 1 }
    private val count = Ui.text(ctx, "", 12f, Ui.FG, true).apply { background = Ui.round(Ui.GLASS, dp(12).toFloat(), 0); setPadding(dp(10), dp(5), dp(10), dp(5)) }
    private var fast = false
    private val taps = GestureDetector(ctx, object : GestureDetector.SimpleOnGestureListener() {
        override fun onDown(e: MotionEvent) = true
        override fun onSingleTapConfirmed(e: MotionEvent): Boolean { piece?.toggle(); on.onHeld(piece?.held == true); return true }
        override fun onDoubleTap(e: MotionEvent): Boolean { on.onTwice(); return true }
        override fun onLongPress(e: MotionEvent) { piece?.player?.let { it.setPlaybackSpeed(2f); fast = true; performHapticFeedback(HapticFeedbackConstants.LONG_PRESS) } }
    })
    val piece: Piece? get() = pieces[at]
    val bar: Player? get() = piece?.player

    private inner class Holder(val p: Piece) : RecyclerView.ViewHolder(p)
    private val adapter = object : RecyclerView.Adapter<Holder>() {
        override fun getItemCount() = item?.media?.size ?: 0
        override fun onCreateViewHolder(g: ViewGroup, t: Int) = Holder(Piece(context) { item?.let(on::onBroken) }.apply { layoutParams = LayoutParams(Ui.FILL, Ui.FILL) })
        override fun onBindViewHolder(h: Holder, i: Int) {
            val it = item ?: return
            pieces[i] = h.p
            h.p.bind(it.media[i], if (i == 0) it.cover else "", local?.getOrNull(i))
            if (active && i == at) h.p.play(true)
        }
        override fun onViewRecycled(h: Holder) { pieces.entries.removeAll { it.value === h.p }; h.p.release() }
    }

    init {
        (slides.getChildAt(0) as RecyclerView).overScrollMode = View.OVER_SCROLL_NEVER
        slides.adapter = adapter
        addView(slides, Ui.at(Ui.FILL, Ui.FILL))
        addView(count, Ui.at(Ui.WRAP, Ui.WRAP, Gravity.TOP or Gravity.CENTER_HORIZONTAL).apply { topMargin = dp(52) })
        slides.registerOnPageChangeCallback(object : ViewPager2.OnPageChangeCallback() {
            override fun onPageSelected(p: Int) { val old = piece; at = p; if (old !== piece) old?.play(false); if (active) piece?.play(true); count.text = "${p + 1} / ${item?.media?.size ?: 0}" }
        })
    }

    override fun dispatchTouchEvent(e: MotionEvent): Boolean {
        if (slide(e)) return true
        taps.onTouchEvent(e)
        if (fast && (e.actionMasked == MotionEvent.ACTION_UP || e.actionMasked == MotionEvent.ACTION_CANCEL)) { fast = false; piece?.player?.setPlaybackSpeed(1f) }
        super.dispatchTouchEvent(e)
        return true
    }

    private var downX = 0f
    private var downY = 0f
    private var sliding = false
    private val slop = android.view.ViewConfiguration.get(ctx).scaledTouchSlop * 1.5f
    /** A sideways slide on a video is its volume. Posts with several pieces keep it for moving between them. */
    private fun slide(e: MotionEvent): Boolean {
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> { downX = e.x; downY = e.y; sliding = false }
            MotionEvent.ACTION_MOVE -> {
                val dx = e.x - downX
                if (!sliding && !fast && item?.media?.size == 1 && bar != null && kotlin.math.abs(dx) > slop && kotlin.math.abs(dx) > 2 * kotlin.math.abs(e.y - downY)) {
                    sliding = true; downX = e.x
                    parent.requestDisallowInterceptTouchEvent(true)
                    val stop = MotionEvent.obtain(e).apply { action = MotionEvent.ACTION_CANCEL }
                    taps.onTouchEvent(stop); super.dispatchTouchEvent(stop); stop.recycle()
                    on.onSlide(0f, true)
                } else if (sliding) on.onSlide(dx / (width * .8f), false)
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> if (sliding) { sliding = false; on.onSlid(); return true }
        }
        return sliding
    }

    @SuppressLint("NotifyDataSetChanged")
    fun bind(i: Item, files: List<String>?) {
        item = i; local = files; at = 0
        pieces.clear()
        slides.isUserInputEnabled = i.media.size > 1
        count.visibility = if (i.media.size > 1) VISIBLE else GONE
        count.text = "1 / ${i.media.size}"
        adapter.notifyDataSetChanged()
        slides.setCurrentItem(0, false)
    }
    fun play(on: Boolean) { active = on; piece?.play(on) }
    fun release() { active = false; for (p in pieces.values) p.release() }
}

/** A stack of posts to swipe through. The feed and Saved both use it. */
@SuppressLint("ViewConstructor", "ClickableViewAccessibility")
class Clips(ctx: Context, private val host: Host) : FrameLayout(ctx) {
    interface Host {
        fun onHeart(item: Item, off: Boolean)
        fun onClaude(item: Item, picture: Bitmap?)
        fun onMore(item: Item)
        fun onQuick(item: Item, by: View)
        fun onTopics(item: Item)
        fun onLink(item: Item)
        fun onLeft(item: Item, watched: Double, ms: Long)
        fun onAt(index: Int)
        fun onBroken(item: Item)
        fun hearted(item: Item): Boolean
    }
    class Entry(val item: Item, val files: List<String>?)

    private val app = ctx.applicationContext as App
    val list = ArrayList<Entry>()
    val pager = ViewPager2(ctx).apply { orientation = ViewPager2.ORIENTATION_VERTICAL; offscreenPageLimit = 1 }
    var index = -1; private set
    private var since = 0L
    private var far = 0.0
    private var running = false
    private val who = Ui.text(ctx, "", 13f, Ui.FG, true).apply { setShadowLayer(6f, 0f, 1f, 0x99000000.toInt()); maxLines = 1 }
    /** What the app takes the post to be about. A tap opens the topic switches. */
    private val kind = Ui.text(ctx, "", 12.5f, Ui.FG, true).apply { gravity = Gravity.CENTER; background = Ui.round(Ui.GLASS, dp(16).toFloat()); minHeight = dp(32); setPadding(dp(12), 0, dp(12), 0); setOnClickListener { now?.let(host::onTopics) }; Ui.weigh(this) }
    /** Beside the @: opens the post's own words, with no replies or counts. */
    private val open = Ui.flatKey(ctx, "shut", "Read the post", 18) { read(words.visibility != VISIBLE) }
    private val words = object : ScrollView(ctx) {
        override fun onMeasure(w: Int, h: Int) = super.onMeasure(w, MeasureSpec.makeMeasureSpec((this@Clips.height * .45f).toInt(), MeasureSpec.AT_MOST))
    }.apply { visibility = GONE; background = Ui.round(0xE6111113.toInt(), dp(16).toFloat()); clipToOutline = true; isVerticalScrollBarEnabled = false }
    private val foot = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL }
    private val wave = Wave(ctx)
    private val audio = ctx.getSystemService(android.media.AudioManager::class.java)
    private val claude = Ui.flatKey(ctx, "claude", "Send to Claude") { now?.let { host.onClaude(it, clip?.piece?.frame()) } }
    private val heart = Ui.flatKey(ctx, "heart", "Heart") { now?.let { host.onHeart(it, true) } }
    private val hold = ImageView(ctx).apply { setImageDrawable(Ui.icon(ctx, "feed", 54, 0xCCFFFFFF.toInt())); visibility = GONE }
    private val line = View(ctx).apply { setBackgroundColor(Ui.FG); pivotX = 0f; scaleX = 0f }
    private val keys: View
    /** The strip of side buttons. The three dots widen it from where it sits, and its options fill the new space. */
    private val rail = FrameLayout(ctx).apply { clipToOutline = true; isClickable = true }
    private val drawer = FrameLayout(ctx).apply { visibility = GONE }
    private val more = Ui.flatKey(ctx, "dots", "More") { if (wide) narrow() else now?.let(host::onMore) }.apply { setOnLongClickListener { if (!wide) now?.let { host.onQuick(it, this) }; true } }
    private val away = View(ctx).apply { visibility = GONE; contentDescription = "Close options"; setOnClickListener { narrow() } }
    private var closed: (() -> Unit)? = null
    private var growing: android.animation.ValueAnimator? = null
    var wide = false; private set

    val now: Item? get() = list.getOrNull(index)?.item
    val clip: Clip? get() = holder(index)?.clip

    private inner class Holder(val clip: Clip) : RecyclerView.ViewHolder(clip)
    private fun holder(i: Int) = (pager.getChildAt(0) as RecyclerView).findViewHolderForAdapterPosition(i) as? Holder
    val adapter = object : RecyclerView.Adapter<RecyclerView.ViewHolder>() {
        override fun getItemCount() = list.size
        override fun onCreateViewHolder(g: ViewGroup, t: Int): RecyclerView.ViewHolder = Holder(Clip(context, object : Clip.Taps {
            override fun onTwice() { now?.let { host.onHeart(it, false) } }
            override fun onBroken(item: Item) = host.onBroken(item)
            override fun onHeld(on: Boolean) { hold.visibility = if (on) VISIBLE else GONE }
            override fun onSlide(part: Float, start: Boolean) = loud(part, start)
            override fun onSlid() = wave.leave()
        }).apply { layoutParams = LayoutParams(Ui.FILL, Ui.FILL) })
        override fun onBindViewHolder(h: RecyclerView.ViewHolder, i: Int) { val c = (h as Holder).clip; c.bind(list[i].item, list[i].files); if (running && i == index) c.play(true) }
        override fun onViewRecycled(h: RecyclerView.ViewHolder) = (h as Holder).clip.release()
    }

    init {
        setBackgroundColor(Ui.BG)
        (pager.getChildAt(0) as RecyclerView).apply { overScrollMode = OVER_SCROLL_NEVER; setItemViewCacheSize(0) }
        pager.adapter = adapter
        addView(pager, Ui.at(Ui.FILL, Ui.FILL))
        addView(hold, Ui.at(Ui.WRAP, Ui.WRAP, Gravity.CENTER))
        addView(wave, Ui.at(Ui.FILL, dp(150), Gravity.CENTER).apply { marginStart = dp(28); marginEnd = dp(28) })
        val link = Ui.flatKey(ctx, "link", "Copy link") { now?.let(host::onLink) }
        keys = Ui.column(ctx, 4, heart, claude, link, more).apply {
            for (i in 0 until childCount) getChildAt(i).let { it.layoutParams.width = dp(52); it.layoutParams.height = dp(52) }
            setPadding(0, dp(4), 0, dp(4))
        }
        // Nothing behind the buttons until the strip widens.
        rail.background = Ui.round(0, dp(26).toFloat(), 0)
        rail.addView(drawer, Ui.at(0, 0, Gravity.END or Gravity.BOTTOM).apply { marginEnd = dp(52) })
        rail.addView(keys, Ui.at(dp(52), Ui.WRAP, Gravity.END or Gravity.BOTTOM))
        addView(rail, Ui.at(dp(52), Ui.WRAP, Gravity.END or Gravity.BOTTOM).apply { marginEnd = dp(10); bottomMargin = dp(28) })
        foot.addView(words, LinearLayout.LayoutParams(Ui.FILL, Ui.WRAP).apply { bottomMargin = dp(10); marginStart = dp(4) })
        foot.addView(kind, LinearLayout.LayoutParams(Ui.WRAP, dp(32)).apply { marginStart = dp(4) })
        foot.addView(LinearLayout(ctx).apply { gravity = Gravity.CENTER_VERTICAL; addView(who, LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP).apply { marginStart = dp(6) }); addView(open, LinearLayout.LayoutParams(dp(44), dp(44))) })
        addView(foot, Ui.at(Ui.FILL, Ui.WRAP, Gravity.START or Gravity.BOTTOM).apply { marginStart = dp(10); bottomMargin = dp(16); marginEnd = dp(72) })
        // Above the picture, the name and the wave, below the strip.
        addView(away, Ui.at(Ui.FILL, Ui.FILL)); rail.bringToFront()
        // Drag along the bottom edge to move through a video.
        val seek = FrameLayout(ctx).apply {
            addView(View(ctx).apply { setBackgroundColor(0x33FFFFFF) }, Ui.at(Ui.FILL, dp(2), Gravity.BOTTOM))
            addView(line, Ui.at(Ui.FILL, dp(2), Gravity.BOTTOM))
            setOnTouchListener { v, e -> clip?.bar?.let { p -> if (p.duration > 0) { p.seekTo((p.duration * (e.x / v.width).coerceIn(0f, 1f)).toLong()); tick() } }; pager.isUserInputEnabled = e.actionMasked == MotionEvent.ACTION_UP || e.actionMasked == MotionEvent.ACTION_CANCEL; true }
        }
        addView(seek, Ui.at(Ui.FILL, dp(20), Gravity.BOTTOM))
        pager.registerOnPageChangeCallback(object : ViewPager2.OnPageChangeCallback() { override fun onPageSelected(p: Int) = turn(p) })
        hear(); chrome()
    }

    /** Opens or shuts the post's own words, above its name. */
    fun read(on: Boolean) {
        val i = now
        words.removeAllViews(); words.visibility = if (on && i != null) VISIBLE else GONE
        open.setImageDrawable(Flat.get(context, if (on) "open" else "shut", 18)); open.contentDescription = if (on) "Close the post" else "Read the post"
        if (!on || i == null) return
        words.scrollTo(0, 0)
        words.addView(Ui.column(context, 6).apply {
            setPadding(dp(14), dp(12), dp(14), dp(14))
            if (i.at > 0) addView(Ui.text(context, android.text.format.DateUtils.formatDateTime(context, i.at, android.text.format.DateUtils.FORMAT_SHOW_DATE or android.text.format.DateUtils.FORMAT_SHOW_YEAR), 12.5f, Ui.DIM))
            addView(Ui.text(context, i.text.trim().ifEmpty { "This post has no words." }, 15f, Ui.FG).apply { setLineSpacing(0f, 1.35f); setPadding(0, dp(4), 0, 0) })
        })
        words.alpha = 0f; words.translationY = dp(8).toFloat(); words.animate().alpha(1f).translationY(0f).setDuration(160).start()
    }

    private val ticker = object : Runnable { override fun run() { tick(); if (running) postDelayed(this, 120) } }
    private fun tick() {
        val p = clip?.bar
        val f = if (p != null && p.duration > 0) p.currentPosition.toDouble() / p.duration else 0.0
        // Loops count as watched to the end.
        if (f + 0.3 < far && far < 1) far = 1.0 else far = maxOf(far, f)
        line.scaleX = f.toFloat()
    }

    /** Grows the strip to the left and up into a square, with [options] beside the buttons. */
    fun widen(options: View, then: () -> Unit) {
        if (wide) return
        read(false)
        wide = true; closed = then
        val side = minOf(width - dp(20), height - dp(80), dp(560))
        drawer.removeAllViews(); drawer.addView(options, Ui.at(Ui.FILL, Ui.FILL))
        drawer.layoutParams = (drawer.layoutParams as LayoutParams).apply { width = side - dp(52); height = side }
        drawer.alpha = 0f; drawer.visibility = VISIBLE; away.visibility = VISIBLE; foot.visibility = INVISIBLE
        more.setImageDrawable(Ui.icon(context, "close", 24, Ui.FG)); more.contentDescription = "Close options"
        grow(side, maxOf(side, keys.height), 1f, 260) {}
    }
    fun narrow() {
        if (!wide) return
        wide = false; away.visibility = GONE; foot.visibility = VISIBLE
        more.setImageDrawable(Flat.get(context, "dots", 34)); more.contentDescription = "More"
        (context.getSystemService(Context.INPUT_METHOD_SERVICE) as android.view.inputmethod.InputMethodManager).hideSoftInputFromWindow(windowToken, 0)
        grow(dp(52), keys.height, 0f, 190) { drawer.visibility = GONE; drawer.removeAllViews(); rail.layoutParams = rail.layoutParams.apply { height = Ui.WRAP } }
        closed?.also { closed = null }?.invoke()
    }
    private fun grow(w: Int, h: Int, shown: Float, ms: Long, done: () -> Unit) {
        growing?.cancel()
        val w0 = rail.width; val h0 = rail.height; val a0 = drawer.alpha
        growing = android.animation.ValueAnimator.ofFloat(0f, 1f).apply {
            duration = ms; interpolator = android.view.animation.DecelerateInterpolator(2f)
            addUpdateListener { val f = it.animatedValue as Float
                rail.layoutParams = rail.layoutParams.apply { width = (w0 + (w - w0) * f).toInt(); height = (h0 + (h - h0) * f).toInt() }
                drawer.alpha = a0 + (shown - a0) * f
                // Darker as it opens, so the options read clearly over a bright video.
                val open = if (shown > 0) f else 1 - f
                (rail.background as android.graphics.drawable.GradientDrawable).apply { setColor(android.graphics.Color.argb((244 * open).toInt(), 9, 9, 11)); setStroke(1, android.graphics.Color.argb((28 * open).toInt(), 255, 255, 255)) }
            }
            var stopped = false
            addListener(object : android.animation.AnimatorListenerAdapter() {
                override fun onAnimationCancel(a: android.animation.Animator) { stopped = true }
                override fun onAnimationEnd(a: android.animation.Animator) { if (!stopped) done() }
            })
            start()
        }
    }

    private fun turn(p: Int) {
        if (p == index || p >= list.size) return
        narrow()
        leave()
        clip?.play(false)
        index = p; since = SystemClock.elapsedRealtime(); far = 0.0
        hold.visibility = GONE
        if (running) clip?.play(true)
        chrome()
        // The next one is already preparing. The two after it get their first seconds.
        for (i in p + 2..p + 3) list.getOrNull(i)?.let { e -> if (e.files == null) e.item.media[0].let { m -> if (m.video) app.early(m.urls[0]) } }
        host.onAt(p)
    }

    /** Reports how the post being left was watched. */
    fun leave() { now?.let { host.onLeft(it, far, SystemClock.elapsedRealtime() - since) }; since = SystemClock.elapsedRealtime() }

    fun chrome() {
        val i = now
        rail.visibility = if (i == null) GONE else VISIBLE
        who.text = if (i == null) "" else "@${i.who}"
        kind.text = i?.about?.top?.label ?: "Topics"; kind.contentDescription = "Topic: ${i?.about?.top?.label ?: "not sure"}. Choose topics"
        kind.visibility = if (i == null) GONE else VISIBLE; open.visibility = kind.visibility
        if (i !== wordsOf) { wordsOf = i; read(false) }
        val on = i != null && host.hearted(i)
        heart.setImageDrawable(Flat.get(context, if (on) "hearted" else "heart", 34)); heart.contentDescription = if (on) "Remove the heart" else "Heart"; heart.isSelected = on
    }
    private var wordsOf: Item? = null
    /** The heart swells once as it fills. */
    fun beat() { chrome(); heart.scaleX = .6f; heart.scaleY = .6f; heart.animate().scaleX(1f).scaleY(1f).setDuration(320).setInterpolator(android.view.animation.OvershootInterpolator(4f)).start() }
    /** Where the video is now, in milliseconds. */
    val time get() = clip?.bar?.currentPosition ?: 0L

    private var from = 0f
    /** The slide sets the phone's own media volume. All the way left is silent. */
    private fun loud(part: Float, start: Boolean) {
        val music = android.media.AudioManager.STREAM_MUSIC
        val most = audio.getStreamMaxVolume(music)
        if (start) from = if (app.store.sound) audio.getStreamVolume(music).toFloat() / most else 0f
        val level = (from + part).coerceIn(0f, 1f)
        val step = Math.round(level * most)
        if (step != audio.getStreamVolume(music) || (step > 0) != app.store.sound) {
            // Some phones refuse this while Do Not Disturb is on.
            runCatching { audio.setStreamVolume(music, step, 0) }
            app.store.sound = step > 0; app.store.keep(); hear()
            performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
        }
        wave.show(level)
    }
    /** The Claude key jumps when a tilt has sent something its way. */
    fun hop() { claude.animate().scaleX(1.5f).scaleY(1.5f).setDuration(120).withEndAction { claude.animate().scaleX(1f).scaleY(1f).setDuration(260).setInterpolator(android.view.animation.OvershootInterpolator(3f)).start() }.start(); performHapticFeedback(HapticFeedbackConstants.LONG_PRESS) }

    fun hear() {
        val rv = pager.getChildAt(0) as RecyclerView
        for (i in 0 until rv.childCount) (rv.getChildAt(i) as? Clip)?.bar?.volume = if (app.store.sound) 1f else 0f
    }

    fun run(on: Boolean) {
        if (running == on) return
        running = on
        if (on) {
            hear()
            if (index < 0 && list.isNotEmpty()) turn(pager.currentItem)
            clip?.let { c -> if (c.piece?.player?.playWhenReady == false) c.play(true) }
            post(ticker)
        } else clip?.piece?.pause()
    }

    fun release() { val rv = pager.getChildAt(0) as RecyclerView; for (i in 0 until rv.childCount) (rv.getChildAt(i) as? Clip)?.release() }

    fun added(from: Int) { adapter.notifyItemRangeInserted(from, list.size - from); if (index < 0 && list.isNotEmpty()) post { if (index < 0) turn(pager.currentItem) } }
    fun removeAt(i: Int) {
        if (i !in list.indices) return
        val mine = i == index
        if (mine) clip?.play(false)
        list.removeAt(i); adapter.notifyItemRemoved(i)
        if (i < index) index-- else if (mine) { index = -1; post { if (list.isNotEmpty()) turn(pager.currentItem.coerceAtMost(list.size - 1)) else chrome() } }
    }
    @SuppressLint("NotifyDataSetChanged")
    fun reset(entries: List<Entry>, at: Int = 0) { index = -1; list.clear(); list += entries; adapter.notifyDataSetChanged(); pager.setCurrentItem(at, false); post { if (index < 0 && list.isNotEmpty()) turn(at) else chrome() } }
}
