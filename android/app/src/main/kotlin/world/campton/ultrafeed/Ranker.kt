package world.campton.ultrafeed

/** Which order the feed comes in. The person picks; nothing here leaves the phone. */
enum class Order(val label: String, val about: String) {
    TASTE("Learns from you", "What you watch to the end, save and send comes first. Skips count against."),
    EVEN("Even mix", "The sites take turns, in the order they sent them."),
    NEW("Newest first", "By when it was posted."),
}

class Ranker(private val taste: MutableMap<String, Double>) {
    /** Watched to the end +1, skipped at once -0.6, saved or sent +3, hidden -6. */
    fun learn(item: Item, amount: Double) {
        bump("@" + item.author, amount)
        item.about.top?.let { bump("*" + it.name, amount * 0.3) }
        for (w in words(item.text)) bump("#$w", amount * 0.4)
        if (taste.size > 3000) taste.entries.sortedBy { kotlin.math.abs(it.value) }.take(500).forEach { taste.remove(it.key) }
    }

    private fun bump(k: String, by: Double) { taste[k] = ((taste[k] ?: 0.0) * 0.97 + by).coerceIn(-12.0, 12.0) }

    fun score(item: Item): Double {
        val known = words(item.text).mapNotNull { taste["#$it"] }
        return (taste["@" + item.author] ?: 0.0) + (if (known.isEmpty()) 0.0 else known.average()) + (item.about.top?.let { taste["*" + it.name] } ?: 0.0) * 0.5
    }

    /** The next post from [pool], given the ones just shown (newest last). Null if nothing fits. */
    fun next(pool: List<Item>, shown: List<Item>, order: Order, more: List<String>): Item? {
        val last = shown.takeLast(5)
        fun wanted(i: Item) = if (more.any { mentions(i, it) }) 5.0 else 0.0
        // One person never fills the feed, whatever the order.
        val open = pool.filter { i -> last.takeLast(3).none { it.author == i.author } }.ifEmpty { pool }
        return when (order) {
            Order.NEW -> open.maxByOrNull { it.at }
            Order.EVEN -> open.firstOrNull { it.site != last.lastOrNull()?.site } ?: open.firstOrNull()
            Order.TASTE -> open.maxByOrNull { i ->
                score(i) + wanted(i) - (if (last.takeLast(2).let { l -> l.size == 2 && l.all { it.site == i.site } }) 1.5 else 0.0) -
                    (if (i.about.top != null && last.takeLast(2).let { l -> l.size == 2 && l.all { it.about.top == i.about.top } }) 1.5 else 0.0)
            }
        }
    }

    companion object {
        private val COMMON = "this that with from have your just when what will they them then than were been more about into only over some here like dont follow viral trending foryou foryoupage reels explore instagram tiktok video https capcut".split(" ").toSet()
        fun words(text: String): List<String> = Regex("[\\p{L}\\p{N}]{4,}").findAll(text.lowercase()).map { it.value }.filter { it !in COMMON && !it.startsWith("fyp") }.distinct().take(12).toList()
        fun mentions(i: Item, topic: String): Boolean {
            val t = topic.trim().lowercase().removePrefix("@").removePrefix("#")
            return t.isNotEmpty() && (i.who.lowercase() == t || Regex("(?<![\\p{L}\\p{N}])" + Regex.escape(t)).containsMatchIn(i.text.lowercase()))
        }
    }
}
