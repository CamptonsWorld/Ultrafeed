package world.campton.ultrafeed

/** What has arrived and not been shown yet, and the rule for what comes next. */
class Feed(private val store: Store) {
    val ranker = Ranker(store.taste)
    private val pool = LinkedHashMap<String, Item>()
    private val shown = HashSet<String>()
    /** Posts that don't fit the choices in Mix right now. A changed choice can bring them back. */
    private val aside = LinkedHashMap<String, Item>()

    init { val now = System.currentTimeMillis(); for (i in store.queue) if (i.fresh(now)) pool[i.key] = i }

    /** Posts on a topic that's on. The rest of the pool only fills gaps. */
    val waiting get() = pool.values.count(::sure)
    private fun fit(i: Item) = Topic.fit(i.about, store.topics)
    private fun sure(i: Item) = fit(i) == Topic.Companion.Fit.IN || wanted(i)
    /** The person's own words, typed in Mix, always count as a topic. */
    private fun wanted(i: Item) = topics(store.more).any { Ranker.mentions(i, it) }
    fun take(items: List<Item>) {
        for (i in items) if (i.key !in shown) { if (fits(i)) pool[i.key] = i else aside[i.key] = i }
        while (aside.size > 300) aside.remove(aside.keys.first())
        // Unplaced posts pile up while the app looks for better ones.
        val spare = pool.values.filter { !sure(it) }; for (i in spare.take(maxOf(0, spare.size - 60))) pool.remove(i.key)
    }
    fun putBack(items: List<Item>) { val rest = LinkedHashMap(pool); pool.clear(); for (i in items) { shown -= i.key; pool[i.key] = i }; pool.putAll(rest) }
    /** After a change in Mix. */
    fun sift() { val all = pool.values + aside.values; pool.clear(); aside.clear(); take(all.toList()) }

    fun fits(i: Item): Boolean = i.key !in store.seen && (store.only.isEmpty() || i.site == store.only) && i.author !in store.hidden && store.saved.none { it.item.key == i.key } &&
        (i.from.isEmpty() || i.from in store.pages || i.site == store.only) && (store.photos || i.video) &&
        (store.maxSeconds == 0 || i.ms <= store.maxSeconds * 1000L) && topics(store.less).none { Ranker.mentions(i, it) } &&
        (wanted(i) || fit(i).let { it == Topic.Companion.Fit.IN || (it == Topic.Companion.Fit.UNSURE && store.unsure) })

    /** With [spare], a post whose topic can't be told will do. */
    fun next(line: List<Item>, spare: Boolean = false): Item? {
        val now = System.currentTimeMillis()
        for (i in pool.values.filter { !it.fresh(now) || !fits(it) }) { pool.remove(i.key); if (i.key !in store.seen) aside[i.key] = i }
        val i = ranker.next(pool.values.filter(::sure).ifEmpty { if (spare) pool.values.toList() else emptyList() }, line, store.order, topics(store.more)) ?: return null
        pool.remove(i.key); shown += i.key
        return i
    }

    fun remember(ahead: List<Item>) { store.queue = (ahead + pool.values).take(40) }

    companion object { fun topics(s: String) = s.split(",", "\n").map { it.trim() }.filter { it.isNotEmpty() } }
}
