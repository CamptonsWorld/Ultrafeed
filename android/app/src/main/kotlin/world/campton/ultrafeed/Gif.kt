package world.campton.ultrafeed

import java.io.OutputStream

/** A small GIF writer. One set of 256 colours for the whole clip, picked from samples of it, with a fine dither. */
class Gif(private val out: OutputStream, private val w: Int, private val h: Int, samples: List<IntArray>) {
    private val colors = IntArray(256)
    /** From a colour with 5 bits a channel to its place in [colors]. */
    private val near = ByteArray(1 shl 15)

    init {
        val count = IntArray(1 shl 15)
        for (s in samples) for (p in s) count[five(p, 0)]++
        // Median cut: keep splitting the fullest box along its longest side.
        class Box(val list: List<Int>) {
            val full = list.sumOf { count[it].toLong() }
            fun span(shift: Int) = list.maxOf { it shr shift and 31 } - list.minOf { it shr shift and 31 }
            val side = listOf(10, 5, 0).maxByOrNull(::span)!!
            val weight = if (list.size < 2) -1L else full * (span(side) + 1)
        }
        val boxes = mutableListOf(Box(count.indices.filter { count[it] > 0 }.ifEmpty { listOf(0) }))
        while (boxes.size < 256) {
            val b = boxes.maxByOrNull { it.weight }!!; if (b.weight < 0) break
            val l = b.list.sortedBy { it shr b.side and 31 }; var sum = 0L; var at = 0
            while (at < l.size - 1 && sum + count[l[at]] <= b.full / 2) sum += count[l[at++]]
            at = at.coerceIn(1, l.size - 1)
            boxes -= b; boxes += Box(l.subList(0, at).toList()); boxes += Box(l.subList(at, l.size).toList())
        }
        boxes.forEachIndexed { i, b ->
            fun mean(shift: Int) = (b.list.sumOf { count[it].toLong() * (it shr shift and 31) } * 255 / 31 / maxOf(1, b.full)).toInt()
            colors[i] = mean(10) shl 16 or (mean(5) shl 8) or mean(0)
        }
        for (c in near.indices) {
            val r = (c shr 10) * 255 / 31; val g = (c shr 5 and 31) * 255 / 31; val b = (c and 31) * 255 / 31
            var best = 0; var far = Int.MAX_VALUE
            for (i in boxes.indices) { val p = colors[i]; val x = r - (p shr 16); val y = g - (p shr 8 and 255); val z = b - (p and 255); val d = 2 * x * x + 4 * y * y + 3 * z * z; if (d < far) { far = d; best = i } }
            near[c] = best.toByte()
        }
        out.write("GIF89a".toByteArray()); two(w); two(h); out.write(0xF7); out.write(0); out.write(0)
        for (c in colors) { out.write(c shr 16); out.write(c shr 8 and 255); out.write(c and 255) }
        // Plays for ever.
        out.write(byteArrayOf(0x21, 0xFF.toByte(), 11)); out.write("NETSCAPE2.0".toByteArray()); out.write(byteArrayOf(3, 1, 0, 0, 0))
    }
    private fun two(n: Int) { out.write(n and 255); out.write(n shr 8 and 255) }
    private fun five(p: Int, by: Int): Int {
        fun c(shift: Int) = ((p shr shift and 255) + by).coerceIn(0, 255) shr 3
        return c(16) shl 10 or (c(8) shl 5) or c(0)
    }

    /** [wait] is in hundredths of a second. */
    fun add(px: IntArray, wait: Int) {
        out.write(byteArrayOf(0x21, 0xF9.toByte(), 4, 4)); two(wait); out.write(0); out.write(0)
        out.write(0x2C); two(0); two(0); two(w); two(h); out.write(0); out.write(8)
        val block = ByteArray(255); var full = 0; var bits = 0; var held = 0
        fun flush() { if (full > 0) { out.write(full); out.write(block, 0, full); full = 0 } }
        var size = 9
        fun put(code: Int) { held = held or (code shl bits); bits += size; while (bits >= 8) { block[full++] = held.toByte(); if (full == 255) flush(); held = held ushr 8; bits -= 8 } }
        val table = ShortArray(4096 * 256) { -1 }; val used = IntArray(4096); var next = 258; var n = 0
        put(256)
        fun color(i: Int) = near[five(px[i], DITHER[(i / w and 3) * 4 + (i % w and 3)])].toInt() and 255
        var now = color(0)
        for (i in 1 until w * h) {
            val c = color(i); val at = now * 256 + c; val got = table[at].toInt()
            if (got >= 0) { now = got; continue }
            put(now)
            if (next < 4096) { table[at] = next.toShort(); used[n++] = at; if (next == 1 shl size && size < 12) size++; next++ }
            else { put(256); for (k in 0 until n) table[used[k]] = -1; n = 0; next = 258; size = 9 }
            now = c
        }
        put(now); put(257)
        if (bits > 0) { block[full++] = held.toByte() }
        flush(); out.write(0)
    }
    fun end() { out.write(0x3B); out.flush() }

    private companion object { val DITHER = intArrayOf(-4, 0, -3, 1, 2, -2, 3, -1, -3, 1, -4, 0, 3, -1, 2, -2) }
}
