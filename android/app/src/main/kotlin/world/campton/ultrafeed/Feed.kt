package world.campton.ultrafeed

/** What has arrived and not been shown yet, and the rule for what comes next. */
class Feed(private val store: Store) {
    val ranker = Ranker(store.taste)
    private val pool = LinkedHashMap<String, Item>()
    private val shown = HashSet<String>()

    init { val now = System.currentTimeMillis(); for (i in store.queue) if (i.fresh(now)) pool[i.key] = i }

    val waiting get() = pool.size
    fun take(items: List<Item>) { for (i in items) if (i.key !in shown && fits(i)) pool[i.key] = i }
    fun putBack(items: List<Item>) { val rest = LinkedHashMap(pool); pool.clear(); for (i in items) { shown -= i.key; pool[i.key] = i }; pool.putAll(rest) }
    /** After a change in Mix. */
    fun sift() { pool.values.removeAll { !fits(it) } }

    fun fits(i: Item): Boolean = i.key !in store.seen && i.author !in store.hidden && store.saved.none { it.item.key == i.key } &&
        (i.from.isEmpty() || i.from in store.pages) && (store.photos || i.video) &&
        (store.maxSeconds == 0 || i.ms <= store.maxSeconds * 1000L) && topics(store.less).none { Ranker.mentions(i, it) }

    fun next(line: List<Item>): Item? {
        val now = System.currentTimeMillis()
        pool.values.removeAll { !it.fresh(now) || !fits(it) }
        val i = ranker.next(pool.values.toList(), line, store.order, topics(store.more)) ?: return null
        pool.remove(i.key); shown += i.key
        return i
    }

    fun remember(ahead: List<Item>) { store.queue = (ahead + pool.values).take(40) }

    companion object { fun topics(s: String) = s.split(",", "\n").map { it.trim() }.filter { it.isNotEmpty() } }
}
