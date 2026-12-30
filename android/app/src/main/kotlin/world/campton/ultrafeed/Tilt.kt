package world.campton.ultrafeed

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.view.Surface
import android.view.WindowManager
import kotlin.math.hypot

/**
 * Tells a quick forward flick, the top of the phone away from you, from ordinary handling.
 * It has to be fast, short and straight: putting the phone down is slower and turns it further.
 */
class Flick {
    private var began = 0L
    private var last = 0L
    private var angle = 0.0
    private var side = 0.0
    private var peak = 0.0
    private var quiet = 0L

    /** Turning speeds in radians a second, as the phone's gyroscope gives them. True when a flick has just ended. */
    fun feel(ns: Long, x: Float, y: Float, z: Float): Boolean {
        val dt = if (last == 0L) 0.0 else ((ns - last) / 1e9).coerceIn(0.0, 0.1)
        last = ns
        if (x < -1.5f) {
            if (angle == 0.0) began = ns
            angle += -x * dt; side += hypot(y, z) * dt; peak = maxOf(peak, -x.toDouble())
            return false
        }
        if (angle == 0.0) return false
        val hit = peak >= 5 && angle in 0.35..1.3 && side < angle * 0.6 && ns - began <= 400_000_000L && ns >= quiet
        angle = 0.0; side = 0.0; peak = 0.0
        if (hit) quiet = ns + 1_500_000_000L
        return hit
    }
}

class Tilt(private val ctx: Context, private val then: () -> Unit) : SensorEventListener {
    private val all = ctx.getSystemService(SensorManager::class.java)
    private val gyro: Sensor? = all.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
    private val flick = Flick()
    val there get() = gyro != null
    fun listen(on: Boolean) { all.unregisterListener(this); if (on && gyro != null) all.registerListener(this, gyro, SensorManager.SENSOR_DELAY_GAME) }
    override fun onSensorChanged(e: SensorEvent) {
        val (x, y, z) = e.values
        // Forward is away from you however the phone is held.
        @Suppress("DEPRECATION")
        val hit = when ((ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.rotation) {
            Surface.ROTATION_90 -> flick.feel(e.timestamp, -y, x, z)
            Surface.ROTATION_180 -> flick.feel(e.timestamp, -x, y, z)
            Surface.ROTATION_270 -> flick.feel(e.timestamp, y, x, z)
            else -> flick.feel(e.timestamp, x, y, z)
        }
        if (hit) then()
    }
    override fun onAccuracyChanged(s: Sensor?, a: Int) {}
}
