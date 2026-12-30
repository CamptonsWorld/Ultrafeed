package world.campton.ultrafeed

import android.app.Application
import android.net.Uri
import android.webkit.CookieManager
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.CacheWriter
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import java.io.File
import java.util.concurrent.Executors

@androidx.annotation.OptIn(UnstableApi::class)
class App : Application() {
    val store by lazy { Store(this) }
    val news by lazy { News(this) }
    val io = Executors.newFixedThreadPool(3)!!

    override fun onCreate() { super.onCreate(); Updater.schedule(this) }

    /** Set by the emulator test, to serve stand-in files instead of the real ones. */
    var rewrite: (Uri) -> Uri = { it }

    private val cache by lazy { SimpleCache(File(cacheDir, "media"), LeastRecentlyUsedCacheEvictor(600L shl 20), StandaloneDatabaseProvider(this)) }

    val direct: ResolvingDataSource.Factory by lazy {
        val http = DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(false).setConnectTimeoutMs(8000).setReadTimeoutMs(12000)
        ResolvingDataSource.Factory(DefaultDataSource.Factory(this, http)) { spec -> withHeaders(spec) }
    }
    /** Player, early loading and saving all read through one cache, so a watched video saves at once. */
    val media: CacheDataSource.Factory by lazy {
        CacheDataSource.Factory().setCache(cache).setUpstreamDataSourceFactory(direct)
            // Instagram signs its addresses anew each time, but the path still names the file.
            .setCacheKeyFactory { if (it.uri.host.orEmpty().contains("tiktok")) it.uri.toString() else it.uri.path ?: it.uri.toString() }
            .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
    }

    private fun withHeaders(spec: DataSpec): DataSpec {
        val url = spec.uri.toString()
        val h = HashMap<String, String>()
        if (Item.ours(url)) {
            val tt = spec.uri.host.orEmpty().contains("tiktok")
            h["Referer"] = if (tt) "https://www.tiktok.com/" else if (spec.uri.host.orEmpty().endsWith("twimg.com")) "https://x.com/" else "https://www.instagram.com/"
            // TikTok's media servers want the visitor cookies its page set for them. CookieManager only gives a host its own.
            if (tt) CookieManager.getInstance().getCookie(url)?.let { h["Cookie"] = it }
            Site.agent?.let { h["User-Agent"] = it }
        }
        return spec.withRequestHeaders(h).withUri(rewrite(spec.uri))
    }

    /** Loads the start of a video that's coming up, so a swipe lands on moving pictures. */
    fun early(url: String) = io.execute {
        runCatching { CacheWriter(media.createDataSource(), DataSpec.Builder().setUri(url).setLength(900_000).build(), null, null).cache() }
    }
}
