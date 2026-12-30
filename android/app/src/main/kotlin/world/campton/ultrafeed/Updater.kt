package world.campton.ultrafeed

import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import android.os.SystemClock
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** What `latest.json` on the updates branch says. */
class Update(val code: Int, val name: String, val url: String, val sha256: String) {
    companion object {
        fun of(text: String, base: String): Update? = runCatching {
            val o = JSONObject(text)
            val file = o.getString("file")
            val sha = o.getString("sha256").lowercase()
            // The file sits beside latest.json, never somewhere else.
            if (!Regex("[\\w.-]+\\.apk").matches(file) || !Regex("[0-9a-f]{64}").matches(sha)) null
            else Update(o.getInt("code"), o.getString("name").take(20), base + file, sha)
        }.getOrNull()
    }
}

/**
 * Keeps the app current. It fetches a new version over Wi-Fi and installs it once the app has been out of sight
 * for a while, because Android closes an app to replace it. Android itself refuses a file that isn't signed with
 * the same key as the app on the phone. The person allows Ultrafeed to install apps once, in Android's settings. After that
 * Android 12 and newer ask nothing; before that, Android asks each time.
 */
class Updater(private val ctx: Context) {
    enum class State { CURRENT, READY, INSTALLING, OFFLINE, BUSY }

    private val memory = ctx.getSharedPreferences("update", 0)
    private val dir = File(ctx.cacheDir, "update")
    var on: Boolean
        get() = memory.getBoolean("on", true)
        set(v) { memory.edit().putBoolean("on", v).apply(); schedule(ctx) }

    /** Without this switch in Android's settings, every update is a question. */
    val allowed get() = ctx.packageManager.canRequestPackageInstalls()

    /** Android's own "install this update?" screen, when it wants an answer. */
    val question: Intent? get() = Updater.question

    /** Says once, after an update, which version this is. */
    fun news(): String? {
        val was = memory.getInt("ran", 0)
        if (was != BuildConfig.VERSION_CODE) memory.edit().putInt("ran", BuildConfig.VERSION_CODE).apply()
        return if (was in 1 until BuildConfig.VERSION_CODE) "Updated to ${BuildConfig.VERSION_NAME}" else null
    }

    /** Looks, fetches and, if [install] says yes at that moment, installs. Never call it on the main thread. */
    fun run(asked: Boolean, install: () -> Boolean): State {
        if (!working.compareAndSet(false, true)) return State.BUSY
        try {
            val base = BuildConfig.UPDATES
            val u = Update.of(get(base + "latest.json") { it.readBytes().decodeToString() }, base) ?: return State.OFFLINE
            if (u.code <= BuildConfig.VERSION_CODE) { dir.deleteRecursively(); return State.CURRENT }
            // A version Android turned down isn't tried again until there's a newer one, or the person asks.
            if (!asked && memory.getInt("refused", 0) == u.code) return State.CURRENT
            val apk = fetch(u)
            if (!install()) return State.READY
            commit(u, apk)
            return State.INSTALLING
        } catch (e: Exception) {
            Log.w("Ultrafeed", "update", e)
            return State.OFFLINE
        } finally { working.set(false) }
    }

    private fun <T> get(url: String, read: (java.io.InputStream) -> T): T {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 10_000; c.readTimeout = 20_000; c.useCaches = false
        try { if (c.responseCode != 200) error("HTTP ${c.responseCode}"); return c.inputStream.use(read) } finally { c.disconnect() }
    }

    private fun fetch(u: Update): File {
        val apk = File(dir, "${u.code}.apk")
        if (apk.exists() && sha(apk) == u.sha256) return apk
        dir.deleteRecursively(); dir.mkdirs()
        get(u.url) { from -> apk.outputStream().use { from.copyTo(it) } }
        if (sha(apk) != u.sha256) { apk.delete(); error("the file didn't arrive whole") }
        return apk
    }

    private fun sha(f: File): String {
        val d = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { s -> val b = ByteArray(1 shl 16); while (true) { val n = s.read(b); if (n < 0) break; d.update(b, 0, n) } }
        return d.digest().joinToString("") { "%02x".format(it) }
    }

    private fun commit(u: Update, apk: File) {
        val installer = ctx.packageManager.packageInstaller
        for (s in installer.mySessions) runCatching { installer.abandonSession(s.sessionId) }
        val p = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        p.setAppPackageName(ctx.packageName)
        p.setSize(apk.length())
        if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        val id = installer.createSession(p)
        installer.openSession(id).use { s ->
            s.openWrite("app", 0, apk.length()).use { to -> apk.inputStream().use { it.copyTo(to) }; s.fsync(to) }
            val answer = Intent(ctx, UpdateAnswer::class.java).putExtra("code", u.code)
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
            s.commit(PendingIntent.getBroadcast(ctx, 0, answer, flags).intentSender)
        }
    }

    fun refused(code: Int) = memory.edit().putInt("refused", code).apply()

    companion object {
        private val working = java.util.concurrent.atomic.AtomicBoolean()
        @Volatile var question: Intent? = null
        @Volatile private var seenAt = 0L
        @Volatile private var visible = false
        const val AWAY = 10 * 60_000L
        private const val DAILY = 1
        private const val SOON = 2

        /** Ten minutes out of sight, so fetching a sign-in code or answering a message doesn't end in a restart. */
        fun away() = !visible && (seenAt == 0L || SystemClock.elapsedRealtime() - seenAt >= AWAY)

        fun seen(ctx: Context, on: Boolean) {
            visible = on; seenAt = SystemClock.elapsedRealtime()
            val jobs = ctx.getSystemService(JobScheduler::class.java)
            if (on) jobs.cancel(SOON)
            else if (Updater(ctx).on) jobs.schedule(job(ctx, SOON).setMinimumLatency(AWAY + 30_000).build())
        }

        /** Looks a few times a day even if the app is never opened. */
        fun schedule(ctx: Context) {
            val jobs = ctx.getSystemService(JobScheduler::class.java)
            if (!Updater(ctx).on) { jobs.cancel(DAILY); jobs.cancel(SOON) }
            else if (jobs.getPendingJob(DAILY) == null) jobs.schedule(job(ctx, DAILY).setPeriodic(6 * 3_600_000L).build())
        }
        private fun job(ctx: Context, id: Int) = JobInfo.Builder(id, ComponentName(ctx, UpdateJob::class.java)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED)
    }
}

class UpdateJob : JobService() {
    override fun onStartJob(p: JobParameters): Boolean {
        val u = Updater(this)
        if (!u.on) return false
        // When the connection drops, Android tries again after half a minute, then ever less often.
        Thread { val s = u.run(false) { Updater.away() && u.allowed }; jobFinished(p, s == Updater.State.OFFLINE) }.start()
        return true
    }
    override fun onStopJob(p: JobParameters) = true
}

/** Android's answer to an install. After a silent one there's nothing to do: the new version is already in place. */
class UpdateAnswer : BroadcastReceiver() {
    @Suppress("DEPRECATION")
    override fun onReceive(ctx: Context, i: Intent) {
        val status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        Log.i("Ultrafeed", "update answer $status ${i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)}")
        when (status) {
            PackageInstaller.STATUS_SUCCESS -> Updater.question = null
            PackageInstaller.STATUS_PENDING_USER_ACTION -> Updater.question = i.getParcelableExtra(Intent.EXTRA_INTENT)
            PackageInstaller.STATUS_FAILURE_ABORTED, PackageInstaller.STATUS_FAILURE_STORAGE -> Updater.question = null
            else -> { Updater.question = null; Updater(ctx).refused(i.getIntExtra("code", 0)) }
        }
    }
}
