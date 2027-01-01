// Ultrafeed on X and Pinterest: covers the feed and search pages, and shows only their videos.
// Each search is one normal page of the site, opened by a press. Nothing here scrolls, clicks or searches by itself.
(function () {
  "use strict";
  if (window.top !== window) return;
  const { icon, emoji, el, clock, ago, plural, arrange } = UFUi;
  const M = UFMatch, T = UFTopics.siteOf(location.hostname);
  if (!T) return;
  const { SITES, clean } = UFTopics;
  // Each site has its own feed, topics and pauses. What's seen, saved and hidden is shared.
  const own = (k) => (T.id === "x" ? k : k + ":" + T.id);
  const OWN = ["plain", "pauseUntil", "topics", "feed"];
  const FEED = "feed";
  const NONE = { id: "none", text: "", queries: [], items: [], at: 0 };
  const LENGTHS = [["any", "Any length"], ["short", "Under 1 min"], ["mid", "1 to 5 min"], ["long", "Over 5 min"]];
  const SIZES = [["s", "Small"], ["m", "Medium"], ["l", "Large"]];
  const store = chrome.storage.local;

  const S = {
    mode: "feed", place: "feed", plain: false, sort: "top", closer: true, pauseUntil: 0,
    topics: [], feed: { id: FEED, text: "From your feed", items: [], at: 0 },
    prints: {}, saved: {}, hearts: {}, shelf: "", places: [], claudeTo: null, friends: [], topic: null,
    seen: {}, hidden: { videos: {}, people: {} }, showSeen: false, length: "any", size: "m", auto: "feed",
    player: { muted: true, volume: 0.8, speed: 1, look: "line", all: true, autoplay: !matchMedia("(prefers-reduced-motion: reduce)").matches },
    heard: 0, answers: 0, answered: false, filter: "", watchAt: 0, watchList: [], loading: false, unread: false,
    news: null, newsRead: null, newsFresh: new Set(), newsTopic: "all", newsBusy: false, newsFailed: false,
  };
  const path = () => location.pathname + location.search;
  const paused = () => S.pauseUntil > Date.now();
  const ask = (job, data) => chrome.runtime.sendMessage({ job, ...data }).catch(() => ({ error: "failed" }));

  // ---- The cover ------------------------------------------------------------------------------

  const host = document.createElement("ultra-feed");
  const shade = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(UFStyle + UFPlayer.css);
  shade.adoptedStyleSheets = [sheet];
  const app = el("div", { className: "uf", role: "application", "aria-label": "Ultrafeed" });
  const back = el("div", { className: "back" }, el("button", { className: "key small", onclick: () => setPlain(false) }, "Ultrafeed"));
  let covering = false;

  const mount = () => { if (host.parentNode !== document.documentElement) document.documentElement?.append(host); };
  // X's new app draws the whole document and can drop what it doesn't know.
  new MutationObserver(mount).observe(document, { childList: true });
  if (document.documentElement) new MutationObserver(mount).observe(document.documentElement, { childList: true });

  function cover(on) {
    covering = on;
    const signIn = T.signIn(location.pathname) || S.out;
    arrange(shade, on ? [app] : signIn ? [] : [back]);
    quiet();
    if (on) for (const v of document.querySelectorAll("video")) v.pause();
    else { stopAll(); big?.video.pause(); }
  }
  // Keeps the page underneath out of the tab order and away from screen readers.
  const quiet = () => { if (document.body && document.readyState === "complete") document.body.inert = covering; };
  addEventListener("load", quiet);
  document.addEventListener("play", (e) => { if (covering && e.target instanceof HTMLMediaElement) e.target.pause(); }, true);

  // X listens for single keys: L likes a post, R replies. While covered, none of them reach it.
  function onKey(e) {
    if (e.type === "keydown" && e.altKey && !e.ctrlKey && e.code === "KeyU") { e.preventDefault(); e.stopImmediatePropagation(); return setPlain(!S.plain || !covering); }
    if (!covering) return;
    e.stopImmediatePropagation();
    if (e.type === "keydown") byHand();
    if (e.type !== "keydown" || e.ctrlKey || e.metaKey || e.altKey) return;
    const at = shade.activeElement;
    wakeSound();
    if (at?.type === "text") { if (e.key === "Escape") { if (rack?.node.contains(at)) return void closeMore(); at.blur(); if (at.closest(".note-box")) closeNote(); } return; }
    // A control reached with Tab keeps its own keys. One that was clicked doesn't hold on to them.
    const own = at?.matches?.(":focus-visible") && (at.tagName === "BUTTON" || at.tagName === "INPUT" || at.tagName === "A");
    if (own && (e.key === " " || e.key === "Enter" || (at.type === "range" && e.key.startsWith("Arrow")))) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === "Escape") { if (rack) closeMore().key.focus({ preventScroll: true }); else if (ui.panel) panel(null); else if (S.mode === "watch" && !shade.fullscreenElement) setMode(S.place); return; }
    const p = S.mode === "watch" ? big : tile?.p;
    const r = S.mode === "watch" ? S.watchList[S.watchAt] : tile?.r;
    const act = {
      "/": () => ui.input.focus(), "?": () => panel("keys"), r: refreshHere, m: () => setPlayer({ muted: !S.player.muted }), a: () => setPlayer({ autoplay: !S.player.autoplay }), e: playAll,
      " ": () => p?.toggle(), s: () => r && save(r), l: () => r && heart(S.mode === "watch" ? [r] : clipOf.get(tile.screen).copies, S.mode === "watch" ? "" : clipOf.get(tile.screen).scope), t: () => S.mode !== "watch" && tile && openWords(clipOf.get(tile.screen)), h: () => r && hide(r, "videos"), f: () => p?.full(), p: () => p?.pip(), c: () => r && copyLink(r), g: () => S.mode !== "watch" && tile && makeGif(clipOf.get(tile.screen), 6), n: () => S.mode !== "watch" && tile && openNote(clipOf.get(tile.screen)),
      d: () => { const c = S.mode !== "watch" && tile && clipOf.get(tile.screen); if (c) openFriends(c, c.node.querySelector(".dots")); },
      ",": () => stepSpeed(-1), ".": () => stepSpeed(1),
      ArrowLeft: () => p?.seek(-5), ArrowRight: () => p?.seek(5),
      ArrowDown: S.mode === "watch" ? () => watchStep(1) : null, ArrowUp: S.mode === "watch" ? () => watchStep(-1) : null,
      1: () => setMode("feed"), 2: () => setMode("hunt"), 3: () => setMode("deck"), 4: () => setMode("watch"), 5: () => setMode("saved"), 6: () => setMode("news"),
    }[k];
    if (!act || (e.repeat && !k.startsWith("Arrow"))) return;
    e.preventDefault();
    act();
  }
  for (const t of ["keydown", "keypress", "keyup"]) addEventListener(t, onKey, true);

  // ---- What's stored --------------------------------------------------------------------------

  const trim = (items) => (items.length > 800 ? items.slice(-800) : items);
  /** What's written down: the latest of each topic. The page itself keeps more. */
  const thin = (t) => (t.items.length > 240 ? { ...t, items: t.items.slice(-240) } : t);
  /** Takes the stored list, keeping videos this page has read and not written yet. */
  function adopt(list) {
    for (const t of list) { const mine = S.topics.find((x) => x.id === t.id); if (mine && mine !== t) { addTo(t.items, mine.items); t.items = trim(t.items); } }
    S.topics = list;
    if (S.topic && S.topic.id !== FEED) S.topic = list.find((t) => t.id === S.topic.id) || S.topic;
  }
  /** Reads, changes and writes the topic list, so another tab's topics survive. */
  async function changeTopics(fn) {
    const got = (await store.get(own("topics")))[own("topics")] || [];
    adopt(got);
    fn(got);
    if (got.length > 24) got.splice(24);
    await store.set({ [own("topics")]: got.map(thin) });
  }
  function addTo(list, records) {
    const have = new Set(list.map((r) => r.key));
    const fresh = records.filter((r) => !have.has(r.key));
    list.push(...fresh);
    return fresh.length;
  }

  // ---- Presses that open a page ------------------------------------------------------------

  let leaving = false, keepTimer;
  async function go(url) {
    leaving = true; clearTimeout(keepTimer);
    await flushSeen();
    if (path() === url) location.reload(); else location.assign(url);
  }
  async function hunt(text, words) {
    text = clean(text);
    if (!text || paused()) return;
    const q = T.toQuery(words || text);
    await changeTopics((all) => {
      let t = all.find((x) => x.text.toLowerCase() === text.toLowerCase());
      if (!t) all.unshift((t = { id: crypto.randomUUID(), text, queries: [], items: [], at: 0 }));
      else if (!words) t.items = [];
      if (!t.queries.some((x) => x.q === q)) t.queries.push({ q, text: words || text });
      t.at = Date.now();
      S.topic = t;
    });
    await store.set({ mode: "hunt" });
    go(T.searchPath(q, S.sort));
  }
  async function refresh(t) {
    if (paused()) return;
    leaving = true;
    await store.set({ mode: S.mode === "deck" ? "deck" : t.id === FEED ? "feed" : "hunt" });
    if (t.id === FEED) return go(T.home);
    await changeTopics((all) => { const x = all.find((y) => y.id === t.id); if (x) { x.items = []; x.at = Date.now(); } });
    go(T.searchPath(t.queries[0].q, S.sort));
  }
  /** Refresh, for whatever is on screen. The feed loads again; a topic is searched again. */
  function refreshHere() {
    if (S.mode === "news") return getNews(true);
    if (S.mode === "saved" || leaving) return;
    refresh(S.mode === "deck" || S.place === "feed" || !S.topic ? S.feed : S.topic);
  }
  /** One press, one step further down the page underneath. The site then loads its next batch. */
  function more() {
    if (paused() || S.loading) return;
    S.loading = true; S.dry = false;
    // An answer with no videos in it still counts: the next part of the feed may have some.
    const heard = S.heard, answers = S.answers, page = document.scrollingElement;
    // Already at the bottom, a second scroll there wouldn't be noticed, so step back first.
    if (page.scrollTop + innerHeight > page.scrollHeight - 10) page.scrollTo(0, Math.max(0, page.scrollHeight - innerHeight * 2.5));
    requestAnimationFrame(() => page.scrollTo(0, page.scrollHeight));
    draw();
    const t0 = Date.now();
    const timer = setInterval(() => {
      const got = S.heard !== heard || S.answers !== answers;
      if (!got && Date.now() - t0 < 7000 && !paused()) return;
      clearInterval(timer);
      S.loading = false; S.dry = !got; loadedAt = Date.now();
      if (S.dry && S.waitNext) { S.waitNext = false; toast(`${T.name} has nothing more right now.`, "Refresh", refreshHere); }
      draw();
    }, 250);
  }

  // ---- Loading as you go ----------------------------------------------------------------------

  // Follows the person: a scroll, a key or a press allows a few steps. When they stop, it stops.
  const STEPS = 6, GAP = 2000, AWAY = 15 * 60000;
  let steps = 0, loadedAt = 0, handAt = Date.now();
  function byHand() { steps = 0; handAt = Date.now(); }
  const follows = () => S.auto !== "off" && covering && !document.hidden && !leaving && !paused() && !S.unread
    && (S.place === "feed" ? T.isHome(path()) : S.auto === "both" && !!S.topic && S.topic.queries.some((x) => x.q === T.queryOf(path())));
  /** True while there's less than about two screens left below, or five videos in Watch. */
  function low() {
    if (S.mode === "watch") return S.watchFrom === "list" && S.watchList.length - S.watchAt <= 5;
    const box = S.mode === "deck" ? cols.get(FEED)?.box : S.mode === S.place ? ui.body : null;
    return !!box && box.scrollHeight - box.scrollTop - box.clientHeight < innerHeight * 2;
  }
  function fill() {
    if (S.loading || !S.answered || !follows() || steps >= STEPS || Date.now() - handAt > AWAY) return;
    if (Date.now() - loadedAt < (S.dry ? 20000 : GAP) || !low()) return;
    steps++;
    more();
  }

  // ---- Videos arriving ------------------------------------------------------------------------

  let waiting = [];
  let ready = false;
  addEventListener("message", (e) => {
    if (e.source !== window || e.data?.from !== "ultrafeed-reader") return;
    if (!ready) waiting.push(e.data); else hear(e.data);
  });
  const okUrl = (u, hosts) => { try { const x = new URL(u); return x.protocol === "https:" && hosts.includes(x.hostname); } catch { return false; } };
  /** The page could send anything, so each record is checked before it's kept. */
  function check(r) {
    if (!r || !/^\d{1,25}$/.test(r.id) || !/^[\w:-]{1,60}$/.test(r.mediaId) || !Array.isArray(r.mp4)) return null;
    const n = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
    const mp4 = r.mp4.filter((v) => okUrl(v?.url, T.media)).slice(0, 8).map((v) => ({ url: v.url, bitrate: n(v.bitrate), w: n(v.w), h: n(v.h) }));
    const hls = okUrl(r.hls, T.media) ? r.hls : "";
    if (!mp4.length && !hls) return null;
    const strs = (a, k) => (Array.isArray(a) ? a.slice(0, k).map((x) => String(x).slice(0, 300)) : []);
    return { key: r.id + ":" + r.mediaId, id: r.id, mediaId: r.mediaId, kind: r.kind === "gif" ? "gif" : "video", handle: /^\w{1,30}$/.test(r.handle) ? r.handle : "", name: String(r.name || "").slice(0, 80), text: String(r.text || "").slice(0, 600), ...(String(r.text || "").length > 600 ? { full: String(r.text).slice(0, 6000) } : {}), tags: strs(r.tags, 12), links: strs(r.links, 6), at: n(r.at), poster: okUrl(r.poster, T.images) ? r.poster : "", ms: n(r.ms), w: n(r.w) || 16, h: n(r.h) || 9, mp4, hls, locked: r.locked === true, ...(T.id === "x" ? {} : { site: T.id }) };
  }
  function hear(m) {
    if (m.kind === "answer") { S.answers++; S.answered = true; S.unread = false; return draw(); }
    if (m.kind === "slow-down") {
      const until = Number(m.until);
      S.pauseUntil = until > Date.now() && until < Date.now() + 36e5 ? until : Date.now() + 15 * 60000;
      store.set({ [own("pauseUntil")]: S.pauseUntil });
      return draw();
    }
    if (m.kind !== "videos" || !Array.isArray(m.records)) return;
    const records = m.records.slice(0, 300).map(check).filter((r) => r && r.kind === "video");
    if (!records.length) return;
    S.answered = true; S.unread = false;
    const q = T.queryOf(String(m.page));
    if (q) {
      const t = S.topics.find((x) => x.queries.some((y) => y.q === q));
      if (!t) return;
      S.heard += addTo(t.items, records);
      t.items = trim(t.items); t.at = Date.now();
    } else if (T.isHome(String(m.page))) {
      S.heard += addTo(S.feed.items, records);
      S.feed.items = trim(S.feed.items); S.feed.at = Date.now();
    } else return;
    keep();
    look();
    draw();
  }
  function keep() {
    if (leaving) return;
    clearTimeout(keepTimer);
    keepTimer = setTimeout(() => {
      const mine = S.topics.filter((t) => t.queries.some((x) => x.q === T.queryOf(path())));
      if (mine.length) changeTopics((all) => { for (const t of mine) { const x = all.find((y) => y.id === t.id); if (x) { addTo(x.items, t.items); x.items = trim(x.items); x.at = t.at; } } });
      if (S.feed.items.length) store.set({ [own("feed")]: thin(S.feed) });
    }, 400);
  }

  // ---- Seen and hidden ------------------------------------------------------------------------

  // Fixed when the page opens, so nothing disappears while it's being watched.
  let before = M.seenIndex({});
  const pend = new Map();
  // Already on screen when its cover turned out to be a match. It stays until the next refresh.
  const settled = new Set();
  let flushTimer;
  /** A video counts as seen once it has played for 2 seconds, or sat on screen for 4. */
  function markSeen(copies) {
    for (const r of copies) {
      if (S.seen[r.mediaId]) continue;
      const line = [Date.now(), S.prints[r.mediaId]?.cover || "", r.ms];
      S.seen[r.mediaId] = line;
      pend.set(r.mediaId, [r.mediaId, line[1], line[2]]);
    }
    if (pend.size && !flushTimer) flushTimer = setTimeout(flushSeen, 800);
  }
  function flushSeen() {
    clearTimeout(flushTimer); flushTimer = 0;
    if (!pend.size) return;
    const items = [...pend.values()];
    pend.clear();
    return ask("seen", { items });
  }
  addEventListener("pagehide", flushSeen);

  const old = (r) => before.ids.has(r.mediaId) || (!settled.has(r.mediaId) && M.wasSeen(r, S.prints, before));
  /** The same name on two sites can be two people. */
  const personOf = (r) => (r.site ? r.site + "/" : "") + r.handle.toLowerCase();
  const gone = (r) => S.hidden.videos[r.mediaId] || S.hidden.people[personOf(r)];
  const fits = (r) => S.length === "any" || !r.ms || (S.length === "short" ? r.ms < 6e4 : S.length === "mid" ? r.ms >= 6e4 && r.ms <= 3e5 : r.ms > 3e5);
  /** A list as it should be shown: hidden people and videos out, seen ones out, then the length filter. */
  function shown(t) {
    const out = { moments: [], count: 0, seen: 0, other: 0 };
    for (const m of groupsOf(t)) {
      const copies = [];
      for (const set of m.copies) {
        const left = set.filter((r) => !gone(r));
        if (!left.length || set.some((r) => S.hidden.videos[r.mediaId])) continue;
        if (!fits(left[0])) { out.other++; continue; }
        if (left.some(old)) { out.seen++; if (!S.showSeen) continue; }
        copies.push(left);
      }
      if (copies.length) { out.moments.push({ copies }); out.count += copies.length; }
    }
    return out;
  }
  async function hide(r, what) {
    const id = what === "people" ? personOf(r) : r.mediaId;
    const set = (on) => { if (on) S.hidden[what][id] = Date.now(); else delete S.hidden[what][id]; ask("hide", { what, id, on }); };
    set(true);
    for (const x of [...tiles.values()]) if (gone(x.r)) stopTile(x);
    if (S.mode === "watch") {
      const was = S.watchList;
      S.watchList = was.filter((x) => !gone(x));
      S.watchAt = Math.min(was.slice(0, S.watchAt).filter((x) => !gone(x)).length, Math.max(0, S.watchList.length - 1));
    }
    draw();
    toast(what === "people" ? `Hidden: @${r.handle}. Only here, not on ${siteFor(r).name}.` : "Video hidden.", "Undo", () => { set(false); if (S.mode === "watch") openWatch(r); draw(); });
  }

  // ---- Matching -------------------------------------------------------------------------------

  let looking = false, lookAgain = false;
  async function look() {
    if (looking) { lookAgain = true; return; }
    looking = true;
    try {
      const t = here();
      const need = new Map();
      for (const r of t.items) if (r.poster && S.prints[r.mediaId]?.cover === undefined) need.set(r.mediaId, r);
      if (need.size) await ask("covers", { items: [...need.values()].map((r) => ({ mediaId: r.mediaId, url: r.poster })) });
      if (S.closer && t.id !== FEED) {
        await loadPrints();
        const doubt = M.doubtful(t.items, S.prints, t.text);
        if (doubt.length > 1) { S.comparing = true; draw(); await ask("frames", { items: doubt.map((r) => ({ mediaId: r.mediaId, url: r.mp4.at(-1).url })) }); }
      }
      await loadPrints();
    } finally { looking = false; S.comparing = false; draw(); }
    if (lookAgain) { lookAgain = false; look(); }
  }
  const loadPrints = async () => { S.prints = (await store.get("prints")).prints || {}; };

  // ---- Saving ---------------------------------------------------------------------------------

  const siteFor = (r) => SITES[r.site || "x"];
  // Chrome 142 and later plays streams by itself, so a video with no MP4 can still be watched.
  const STREAMS = !!document.createElement("video").canPlayType("application/vnd.apple.mpegurl");
  /** What to play, best first, and what to try if that doesn't load. */
  function playing(r) {
    const size = (url) => ({ url, w: r.w, h: r.h });
    const more = [...(r.hls && STREAMS ? [r.hls] : []), ...(r.mp4.length ? [] : siteFor(r).mp4From(r.hls))].map(size);
    return r.mp4.length ? { sources: r.mp4, spare: more } : { sources: more.slice(0, 1), spare: more.slice(1) };
  }
  const plays = (r) => playing(r).sources.length > 0;
  const savable = (r) => r.mp4.length > 0 || siteFor(r).mp4From(r.hls).length > 0;
  const savedOf = (copies) => copies.map((r) => S.saved[r.mediaId]).find((s) => s && s.state !== "failed");
  // Saves pressed on this page, so only this page says when they land.
  const mine = new Set();
  function landed() {
    for (const id of mine) {
      const s = S.saved[id];
      if (s?.state === "done") toast("Saved to Downloads › Ultrafeed.", "Show in folder", () => show(s));
      else if (s?.state === "failed") toast("That didn't save. Try once more.");
      if (s && s.state !== "saving") mine.delete(id);
    }
  }
  async function save(r) {
    if (r.locked || !savable(r) || S.saved[r.mediaId]?.state === "saving") return;
    mine.add(r.mediaId);
    const got = await ask("save", { record: r });
    if (got?.error) mine.delete(r.mediaId);
    if (got?.error) toast(got.error === "none" ? `${siteFor(r).name} has no MP4 for this one, only a stream.` : `That didn't save. Try once more, or open the ${siteFor(r).post} itself.`);
  }
  const PK = "pk pk-save", ROUND = "key round near";
  /** Which of the copies to save, and why it can't be, if it can't. */
  const toSave = (copies) => copies.find((x) => x.mp4.length && !x.locked) || copies.find((x) => savable(x) && !x.locked) || copies[0];
  const noFile = (r) => (r.locked ? "The creator turned downloads off" : savable(r) ? "" : `${siteFor(r).name} has no file for this one, only a stream`);
  /** The MP4 button: beside a tile's Play button ("round"), and in the player ("pk"). */
  function saveKey(copies, look) {
    const r = toSave(copies), s = savedOf(copies), why = noFile(r);
    const b = el("button", { type: "button", className: look });
    const say = (pic, title, label = title) => { b.append(pic); b.title = title; b.setAttribute("aria-label", label); };
    if (s?.state === "done") { say(icon("check"), "Show in folder", "Saved, show in folder"); b.addEventListener("click", () => show(s)); }
    else if (s) { b.disabled = true; say(el("span", { className: "spin" }), "Saving"); }
    else {
      say(icon("save"), why || "Save the MP4 to Downloads › Ultrafeed (S)", "Save the MP4");
      b.disabled = !!why;
      b.addEventListener("click", (e) => { e.stopPropagation(); save(r); });
    }
    return b;
  }

  // ---- Hearts ---------------------------------------------------------------------------------

  const heartOf = (copies) => copies.map((r) => S.hearts[r.mediaId]).find(Boolean);
  /** The topic a video was found under, if it was hunted. */
  const huntedAs = (scope) => (scope === "saved" ? "" : S.topics.find((t) => t.id === scope)?.text || (!scope && S.place === "hunt" && S.topic?.text) || "");
  function setHearts(items, off = []) {
    for (const id of off) delete S.hearts[id];
    for (const h of items) S.hearts[h.record.mediaId] = h;
    ask("keep", { items, off });
    draw();
  }
  /** Keeps a video in Saved, under its topic, or takes it out again. Only here: nobody on the site can see it. */
  function heart(copies, scope) {
    const had = copies.map((r) => S.hearts[r.mediaId]).filter(Boolean);
    if (had.length) {
      setHearts([], had.map((h) => h.record.mediaId));
      return toast(savedOf(copies) ? "Heart removed. It stays in Saved while you have the MP4." : "Removed from Saved.", "Undo", () => setHearts(had));
    }
    const h = { record: copies[0], topic: UFShelves.topicOf(copies[0], huntedAs(scope)), at: Date.now() };
    setHearts([h]);
    toast(`Saved in ${h.topic}.`, "See it", () => { setMode("saved"); S.shelf = h.topic; draw(); });
  }
  function heartKey(copies, scope, look) {
    const on = !!heartOf(copies), r = copies[0];
    return el("button", { type: "button", className: look + " heart", title: on ? "Remove from Saved (L)" : "Save in Ultrafeed, by topic (L)", "aria-label": `Heart${r.handle ? " @" + r.handle + "'s video" : ""}`, "aria-pressed": String(on), onclick: (e) => { e.stopPropagation(); heart(copies, scope); } }, emoji("heart"));
  }
  /** Everything kept: what has a heart, and every MP4 that was saved, newest first. */
  function keptList() {
    const all = new Map(Object.values(S.hearts).map((h) => [h.record.mediaId, h]));
    for (const s of Object.values(S.saved)) if (s.state !== "failed" && !all.has(s.record.mediaId)) all.set(s.record.mediaId, { record: s.record, at: s.at, topic: (s.topic ||= UFShelves.topicOf(s.record)) });
    return [...all.values()].sort((a, b) => b.at - a.at);
  }
  /** What Saved is showing now, in the order it's shown: topic by topic, the ones used last first. */
  function shelves() {
    const f = S.filter.toLowerCase(), by = new Map();
    for (const h of keptList()) {
      if (f && !(h.topic + " " + h.record.text + " @" + h.record.handle + " " + h.record.tags.join(" ")).toLowerCase().includes(f)) continue;
      if (!by.has(h.topic)) by.set(h.topic, []);
      by.get(h.topic).push(h.record);
    }
    const all = [...by].sort((a, b) => (a[0] === UFShelves.OTHER) - (b[0] === UFShelves.OTHER));
    if (S.shelf && !by.has(S.shelf)) S.shelf = "";
    return { all, on: S.shelf ? all.filter(([name]) => name === S.shelf) : all };
  }
  /** The list Saved is showing, as plain words to paste anywhere: topic, then @name, what the post says, and its link. */
  function copyList() {
    const { on } = shelves(), n = on.reduce((sum, [, list]) => sum + list.length, 0);
    return copy(UFShelves.asText(on.map(([name, list]) => [name, list.map((r) => ({ who: r.handle ? "@" + r.handle : r.name, text: r.text, url: linkOf(r) }))])), `${plural(n, "video")} copied. Paste the list anywhere.`);
  }
  function openShelf(c, key) {
    const copies = c.copies, now = heartOf(copies)?.topic || UFShelves.topicOf(copies[0], huntedAs(c.scope));
    const to = (name) => { name = UFShelves.tidy(name); if (!name) return; closeMore(); setHearts([{ record: copies[0], at: Date.now(), ...heartOf(copies), topic: name }]); toast(`Moved to ${name}.`); };
    const used = [...new Set(keptList().map((h) => h.topic))], names = [...new Set([...used, ...UFShelves.NAMES])];
    const input = el("input", { type: "text", "aria-label": "New topic", placeholder: "New topic", autocomplete: "off", maxLength: 40 });
    // Typing the name of a topic that's there means that one, however it's spelled.
    pop(c, key, "Move to a topic", [el("form", { onsubmit: (e) => { e.preventDefault(); const t = UFShelves.tidy(input.value); to(names.find((n) => n.toLowerCase() === t.toLowerCase()) || t); } }, input),
      el("div", { className: "names" }, names.map((n) => el("button", { type: "button", role: "menuitemradio", "aria-checked": String(n === now), onclick: () => to(n) }, el("span", {}, n), n === now ? icon("check") : null)))]);
    input.focus({ preventScroll: true });
  }

  // ---- The post's own words -------------------------------------------------------------------

  /** X writes links as t.co addresses. The real ones go back in; what's left over points at the video itself. */
  function wordsOf(r) {
    let n = 0;
    const seen = new Map(), out = [];
    const text = (r.full || r.text).replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[k]).trim();
    const link = (u) => { try { const x = new URL(u); return el("a", { href: x.href, target: "_blank", rel: "noopener noreferrer" }, (x.hostname.replace(/^www\./, "") + (x.pathname.length > 1 ? x.pathname : "")).slice(0, 48)); } catch { return ""; } };
    for (const part of text.split(/(https?:\/\/\S+)/)) {
      if (!/^https?:/.test(part)) { out.push(part); continue; }
      if (!/^https?:\/\/t\.co\//.test(part)) { out.push(link(part)); continue; }
      if (!seen.has(part)) seen.set(part, r.links[n++] || "");
      if (seen.get(part)) out.push(link(seen.get(part)));
    }
    if (typeof out.at(-1) === "string") out.push(out.pop().trimEnd());
    return out.filter(Boolean);
  }
  function openWords(c) { c.words = !c.words; draw(); }
  function wordsBox(r) {
    const words = wordsOf(r);
    return [
      el("p", { className: "by" }, el("b", {}, r.name || "@" + r.handle), r.at ? el("time", { dateTime: new Date(r.at).toISOString() }, new Date(r.at).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })) : null),
      el("p", { className: words.length ? "" : "dim" }, words.length ? words : `This ${siteFor(r).post} has no words, only the video.`)];
  }
  const copy = (text, said) => navigator.clipboard.writeText(text).then(() => toast(said), () => toast("Your browser blocked the copy."));
  const copyLink = (r) => copy(linkOf(r), "Link copied.");

  // ---- Sending to Claude ----------------------------------------------------------------------

  /** Puts a picture on the clipboard, once it's drawn. Says whether it got there. */
  function copyPicture(drawing, text) {
    const png = drawing.then((b64) => { if (!b64) throw new Error("none"); return new Blob([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))], { type: "image/png" }); });
    png.catch(() => {});
    return navigator.clipboard.write([new ClipboardItem({ "image/png": png, ...(text ? { "text/plain": new Blob([text], { type: "text/plain" }) } : {}) })]).then(() => true, () => false);
  }
  // One note is open at a time. Its frames are drawn while it's being typed, so sending doesn't wait.
  let note = null;
  function closeNote() { const n = note; note = null; n?.box.remove(); n?.c.node.querySelector(".to-claude")?.setAttribute("aria-expanded", "false"); }
  function openNote(c) {
    if (note?.c === c) return closeNote();
    closeNote();
    const r = c.copies[0], picture = ask("sheet", { record: r }).then((got) => got?.png || "");
    const input = el("input", { type: "text", "aria-label": "Note for Claude", placeholder: "Add a note, or just press Enter", autocomplete: "off", maxLength: 1000 });
    const go = el("button", { type: "submit", className: "key", title: "Send to Claude (Enter)", "aria-label": "Send" }, icon("claude"));
    const to = el("button", { type: "button", className: "to", title: "Choose the chat, project or thread", "aria-haspopup": "menu", onclick: () => openPlaces(c, to, () => { name(); input.focus(); }) });
    const name = () => { to.replaceChildren(el("span", {}, "To"), el("b", {}, S.claudeTo?.name || "New chat"), icon("down")); };
    const box = el("form", { className: "note-box", onsubmit: (e) => { e.preventDefault(); send(); } }, input, go, el("div", { className: "dest" }, to, el("p", {}, "You press send in Claude.")));
    let sent = false;
    name();
    async function send() {
      if (sent) return;
      sent = true;
      go.replaceChildren(el("span", { className: "spin" }));
      // The page has to be in front to copy, so the picture goes first and Claude opens second.
      const late = new Promise((ok) => setTimeout(ok, 6000, ""));
      const png = await Promise.race([picture, late]), dest = S.claudeTo, text = UFClaude.message(r, siteFor(r), input.value, !!png);
      // On the clipboard too, in case Claude's page won't take it by itself.
      await (png ? copyPicture(Promise.resolve(png), dest ? text : "") : dest ? navigator.clipboard.writeText(text).catch(() => {}) : null);
      const got = await ask("claude", { text, png, to: dest?.url });
      if (got?.error) { sent = false; go.replaceChildren(icon("claude")); return toast("Claude didn't open. Try once more."); }
      if (note?.box === box) closeNote();
      toast(`Opened in ${dest ? dest.name : "a new chat"}${png ? "" : ", without a picture"}. Press send there.`);
    }
    note = { c, box };
    c.node.append(box);
    c.node.querySelector(".to-claude")?.setAttribute("aria-expanded", "true");
    input.focus();
  }

  /** Where the next video goes: a new chat, one that was open lately, or a link. The choice stays until it's changed. */
  function openPlaces(c, key, done) {
    if (rack?.key === key) return void closeMore();
    const pick = (p) => { S.claudeTo = p; store.set({ claudeTo: p }); closeMore(); done(); };
    const list = el("div", { className: "names" }), input = el("input", { type: "text", "aria-label": "Find a chat, or paste its link", placeholder: "Find a chat, or paste its link", autocomplete: "off", spellcheck: false, maxLength: 400 });
    const add = (t) => { const p = { url: t.url, name: t.name || S.places.find((x) => x.url === t.url)?.name || UFClaude.kind(t.url) + " " + t.url.slice(-6) }; ask("places", { here: { ...p, named: !!t.name } }); pick(p); };
    const line = (p, small) => el("button", { type: "button", role: "menuitemradio", "aria-checked": String((p?.url || "") === (S.claudeTo?.url || "")), onclick: () => pick(p) }, el("span", {}, p ? p.name : "New chat"), small ? el("small", {}, small) : null, (p?.url || "") === (S.claudeTo?.url || "") ? icon("check") : null);
    let first = null;
    function fill() {
      const link = UFClaude.typed(input.value), f = input.value.trim().toLowerCase();
      if (link) { first = () => add(link); return list.replaceChildren(el("button", { type: "button", role: "menuitem", onclick: first }, el("span", {}, `Use this ${UFClaude.kind(link.url).toLowerCase()}${link.name ? ": " + link.name : ""}`))); }
      const got = S.places.filter((p) => !f || p.name.toLowerCase().includes(f)).map(({ url, name }) => ({ url, name }));
      if (S.claudeTo && !f && !got.some((p) => p.url === S.claudeTo.url)) got.unshift(S.claudeTo);
      first = f && got.length ? () => pick(got[0]) : null;
      list.replaceChildren(...(f ? [] : [line(null)]), ...got.map((p) => line(p, UFClaude.kind(p.url))),
        ...(got.length ? [] : [el("p", {}, f ? "No chat by that name. Its link works too." : "Chats you open on claude.ai show up here. You can also paste a link above.")]));
    }
    fill();
    pop(c, key, "Send to", [el("form", { onsubmit: (e) => { e.preventDefault(); first?.(); } }, input), list]);
    input.addEventListener("input", fill);
    input.focus({ preventScroll: true });
  }

  // ---- Sending to a friend --------------------------------------------------------------------

  const linkOf = (r) => new URL(postUrl(r), siteFor(r).origin).href;
  /** Hands the link to a messaging app, and to one friend's chat when there is one. The person always presses send there. */
  async function sendTo(r, app, friend) {
    closeMore();
    const link = linkOf(r);
    // On the clipboard too, in case the app doesn't take it. This comes first: the page has to be in front to copy.
    const copied = await navigator.clipboard.writeText(link).then(() => true, () => false);
    if (app.chat) {
      const got = await ask("friend", { app: app.id, text: link, to: friend?.url });
      return toast(got?.error ? `${app.name} didn't open. Try once more.` : friend ? `Press Enter in the chat window to send it.` : `Open a chat in the ${app.name} window, then press Enter.`);
    }
    const url = app.to(link, r.handle);
    if (app.local) el("a", { href: url }).click(); else open(url, "_blank", "noopener");
    toast(app.paste ? (copied ? `Link copied. Pick a friend in ${app.name} and paste it.` : "Your browser blocked the copy.") : `Pick a friend in ${app.name}.${copied ? " The link is copied too." : ""}`);
  }
  /** The friends used last, then every app. */
  function openFriends(c, key) {
    const r = c.copies[0], apps = UFFriends.APPS, list = el("div", { className: "names friends" });
    const fill = () => list.replaceChildren(...S.friends.map((f) => {
      const app = apps.find((a) => a.id === f.app), name = f.name || app.name + " chat " + f.url.split("/").at(-2).slice(-4);
      return el("div", {}, el("button", { type: "button", role: "menuitem", title: `${name} on ${app.name}`, onclick: () => sendTo(r, app, f) }, emoji(app.id), el("span", {}, name)),
        el("button", { type: "button", className: "forget", title: `Take ${name} off this list`, "aria-label": `Take ${name} off this list`, onclick: () => { S.friends = S.friends.filter((x) => x !== f); ask("friend-forget", { url: f.url }); fill(); } }, icon("x")));
    }));
    fill();
    const node = pop(c, key, "Send to a friend", [list, el("div", { className: "apps" }, apps.map((a) => el("button", { type: "button", role: "menuitem", title: a.name, "aria-label": a.name, onclick: () => sendTo(r, a) }, emoji(a.id))))]);
    node.querySelector("button")?.focus({ preventScroll: true });
  }

  // ---- More options ---------------------------------------------------------------------------

  let rack = null;
  function closeMore() { const m = rack; rack = null; m?.node.remove(); m?.key.setAttribute("aria-expanded", "false"); return m; }
  /** Where a tile's video is now, or where it was left. */
  const timeOf = (c) => tiles.get(c.node.firstChild)?.p.video.currentTime ?? c.from ?? 0;
  async function makeGif(c, seconds) {
    const r = c.copies[0];
    if (c.making) return;
    if (r.locked) return toast("The creator turned downloads off.");
    if (!savable(r)) return toast(`${siteFor(r).name} has no file for this one, only a stream.`);
    const at = timeOf(c);
    c.making = true; draw();
    toast("Making the GIF.");
    const got = await ask("gif", { record: r, at, seconds });
    c.making = false; draw();
    if (got?.downloadId) toast("GIF saved to Downloads › Ultrafeed.", "Show in folder", () => show(got));
    else toast(got?.error === "none" ? "That video is too big or couldn't be read." : "That GIF didn't save. Try once more.");
  }
  /** Opens a small menu at a button: above it when there's room, otherwise below, and always on the screen. */
  function pop(c, key, name, kids) {
    closeMore();
    const node = el("div", { className: "more", role: "menu", "aria-label": name }, kids);
    app.append(node);
    const b = key.getBoundingClientRect(), w = node.offsetWidth, h = node.offsetHeight;
    node.style.left = Math.max(8, Math.min(b.right - w, innerWidth - w - 8)) + "px";
    node.style.top = Math.max(8, b.top - h - 6 >= 8 ? b.top - h - 6 : Math.min(b.bottom + 6, innerHeight - h - 8)) + "px";
    rack = { c, node, key };
    key.setAttribute("aria-expanded", "true");
    return node;
  }
  function openMore(c, key, scope) {
    if (closeMore()?.c === c) return;
    const r = c.copies[0], site = siteFor(r);
    const line = (pic, words, fn, why = "") => el("button", { type: "button", role: "menuitem", disabled: !!why, title: why, onclick: () => { closeMore(); fn(); } }, icon(pic), words);
    const off = noFile(r), s = savedOf(c.copies), file = toSave(c.copies);
    const node = pop(c, key, "More options", [
      line("send", "Send to a friend", () => openFriends(c, key)),
      s?.state === "done" ? line("folder", "Show the MP4 in its folder", () => show(s)) : line("save", s ? "Saving the MP4" : "Save MP4", () => save(file), s ? "Saving" : noFile(file)),
      el("div", { className: "gifs" }, icon("gif"), el("span", {}, "Make into a GIF"), [3, 6, 10].map((n) => el("button", { type: "button", role: "menuitem", disabled: !!off, title: off || `${n} seconds, from where the video is now`, "aria-label": `Make a ${n} second GIF`, onclick: () => { closeMore(); makeGif(c, n); } }, n + "s"))),
      line("picture", "Copy this frame", () => copyPicture(ask("still", { record: r, at: timeOf(c) }).then((got) => got?.png || "")).then((ok) => toast(ok ? "Frame copied. Paste it anywhere." : "That frame couldn't be copied."))),
      line("grow", "Open in Watch", () => setMode("watch", r, timeOf(c))),
      line("out", `Open the ${site.post}`, () => open(postUrl(r), "_blank", "noopener")),
      r.handle && site === T ? line("find", `More from @${r.handle}`, () => hunt("@" + r.handle), paused() ? `${T.name} asked for a pause` : "") : null,
      heartOf(c.copies) || scope === "saved" ? line("shelf", "Move to another topic", () => openShelf(c, key)) : null,
      ...(scope === "saved" ? [] : [el("hr"), line("hide", "Hide this video", () => hide(r, "videos")), r.handle ? line("hide", `Hide @${r.handle}`, () => hide(r, "people")) : null])]);
    node.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
  }
  async function show(s) {
    const got = await ask("show", { downloadId: s.downloadId });
    if (got?.error) toast("That file isn't where it was saved.");
  }

  // ---- Playing --------------------------------------------------------------------------------

  /** Player choices are kept, and every player follows them at once. */
  function setPlayer(patch) {
    Object.assign(S.player, patch);
    store.set({ player: S.player });
    // Switching between one and all starts over, from where each video was.
    if ("all" in patch) stopAll();
    if (patch.autoplay === false) for (const t of [...tiles.values()]) if (S.player.all || !t.byHand) stopTile(t);
    for (const t of tiles.values()) t.p.sync();
    big?.sync(); heard();
    if ("autoplay" in patch) big?.repeat(!S.player.autoplay);
    if (patch.autoplay) autoplay();
    draw();
  }
  /** Every video on screen at once, or one at a time. Both are kinds of autoplay, so turning this on turns that on. */
  const together = () => S.player.all && S.player.autoplay;
  const playAll = () => setPlayer(together() ? { all: false, autoplay: true } : { all: true, autoplay: true });
  function stepSpeed(d) {
    const all = UFPlayer.SPEEDS, n = all.indexOf(S.player.speed) + d;
    if (all[n]) { setPlayer({ speed: all[n] }); toast(`Speed ${all[n]}×`); }
  }
  // Browsers hold sound back until the first press on a page. Any press counts.
  const wakeSound = () => { tile?.p.touched(); big?.touched(); };
  app.addEventListener("pointerdown", wakeSound, true);

  // Every tile that's playing, by its screen. "tile" is the one the keys act on, and the only one with sound.
  const tiles = new Map(), MOST = 48;
  let tile = null, big = null;
  // inView: most of it shows. partly: enough shows to play along with the rest.
  const inView = new Set(), partly = new Set(), dwell = new Map(), clipOf = new WeakMap();
  const eye = new IntersectionObserver((list) => {
    for (const e of list) {
      if (e.isIntersecting && e.intersectionRatio >= 0.6) inView.add(e.target); else inView.delete(e.target);
      if (!e.isIntersecting) partly.delete(e.target); else if (e.intersectionRatio >= 0.2) partly.add(e.target);
    }
    for (const t of [...tiles.values()]) if (!(together() ? partly : inView).has(t.screen)) stopTile(t);
    soon();
  }, { threshold: [0, 0.2, 0.6] });
  let soonTimer;
  const soon = () => { clearTimeout(soonTimer); soonTimer = setTimeout(autoplay, 220); };

  function stopTile(t = tile) {
    if (!t || tiles.get(t.screen) !== t) return;
    tiles.delete(t.screen);
    if (tile === t) tile = null;
    // Scrolled back to, it goes on from here.
    clipOf.get(t.screen).from = t.all ? t.p.video.currentTime : 0;
    t.p.end();
    t.screen.classList.remove("playing", "heard");
  }
  const stopAll = () => { for (const t of [...tiles.values()]) stopTile(t); };
  /** Gives one playing tile the sound and the keys. */
  function lead(screen) {
    const t = tiles.get(screen);
    if (!t || t === tile) return;
    tile?.p.hush(true);
    tile = t;
    t.p.hush(false);
    heard();
  }
  /** Outlines the tile the sound comes from, when others are playing too. */
  const heard = () => { for (const t of tiles.values()) t.screen.classList.toggle("heard", t === tile && t.all && !S.player.muted); };
  function play(screen, byHand) {
    const c = clipOf.get(screen), r = c.copies[0], all = together();
    if (tiles.has(screen)) return lead(screen);
    if (!plays(r)) { if (byHand) open(postUrl(r), "_blank", "noopener"); return; }
    if (!all) stopAll();
    c.slot = el("span", { className: "slot" }, saveKey(c.copies, PK));
    const p = UFPlayer.create({
      ...playing(r), poster: r.poster, prefs: S.player, set: setPlayer, small: true, quiet: all, at: (all && c.from) || 0, loop: all || byHand || !S.player.autoplay, save: c.slot, onlink: () => copyLink(r),
      onexpand: () => { const at = p.video.currentTime; stopAll(); setMode("watch", r, at); },
      onplayed: () => markSeen(c.copies),
      onhold: (paused) => { t.byHand = true; t.held = paused; lead(screen); p.repeat(true); },
      onlead: () => lead(screen),
      onended: () => nextTile(screen),
      onerror: () => { if (tiles.get(screen) !== t) return; stopTile(t); c.broken = true; if (byHand) toast(`${siteFor(r).name} didn't send that video. The ${siteFor(r).post} may be gone.`); },
    });
    const t = { screen, r, p, byHand, all, held: false };
    screen.append(p.node);
    screen.classList.add("playing");
    tiles.set(screen, t);
    if (!all || byHand) lead(screen);
    p.play();
  }
  const canPlay = (n) => n.isConnected && !clipOf.get(n).broken && plays(clipOf.get(n).copies[0]);
  const order = () => [...inView].filter(canPlay).sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
  function nextTile(screen) {
    const all = order(), n = all[(all.indexOf(screen) + 1) % all.length];
    if (!n || n === screen) return tile?.p.play();
    play(n, false);
  }
  /** Tiles, nearest the middle of the screen first. */
  function nearest(list) {
    const x = innerWidth / 2, y = innerHeight * 0.42;
    const far = (n) => { const b = n.getBoundingClientRect(); return Math.hypot((b.left + b.width / 2 - x) * 0.4, b.top + b.height / 2 - y); };
    return list.map((n) => [far(n), n]).sort((a, b) => a[0] - b[0]).map(([, n]) => n);
  }
  /** Starts what should be playing: every tile on screen, or the one nearest the middle unless one already is. */
  function autoplay() {
    if (!S.player.autoplay || !covering || S.mode === "watch" || document.hidden || leaving) return;
    if (!together()) { if (!tile) { const [best] = nearest(order()); if (best) play(best, false); } return; }
    // Browsers stop making players somewhere past 70, so only the nearest ones run.
    const want = nearest([...partly].filter(canPlay)).slice(0, MOST), keep = new Set(want);
    for (const t of [...tiles.values()]) if (!keep.has(t.screen)) stopTile(t);
    for (const n of want) {
      const t = tiles.get(n);
      if (!t) play(n, false);
      // Moving a tile on the page pauses its video.
      else if (t.p.video.paused && !t.held) t.p.play();
    }
    if (!tile && want.length) lead(want[0]);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { soon(); if (covering && ready) getNews(); return; }
    for (const t of [...tiles.values()]) if (t.all) t.p.video.pause(); else if (!t.byHand) stopTile(t);
  });
  function watchDwell() {
    if (!covering || document.hidden || S.mode === "watch" || S.mode === "saved") return;
    for (const n of inView) {
      const c = clipOf.get(n), id = c.copies[0].mediaId, t = (dwell.get(id) || 0) + 400;
      dwell.set(id, t);
      if (!S.showSeen) settled.add(id);
      if (t >= 4000) markSeen(c.copies);
    }
  }

  // ---- Screen ---------------------------------------------------------------------------------

  const ui = {};
  const MODES = [["feed", "Feed"], ["hunt", "Hunt"], ["deck", "Deck"], ["watch", "Watch"], ["saved", "Saved"], ["news", "News"]];
  /** The list on screen, or the one Watch was opened from. */
  const here = () => (S.place === "feed" ? S.feed : S.topic || NONE);
  function build() {
    ui.input = el("input", { type: "text", "aria-label": "Topic", autocomplete: "off", spellcheck: false, maxLength: 200, oninput: () => { if (S.mode === "saved") { S.filter = ui.input.value; draw(); } } });
    ui.form = el("form", { className: "ask", onsubmit: (e) => { e.preventDefault(); if (S.mode !== "saved") hunt(ui.input.value); } }, emoji("find"), ui.input);
    ui.slide = el("i");
    ui.seg = el("div", { className: "seg", role: "group", "aria-label": "Mode" }, ui.slide, MODES.map(([id, name]) => el("button", { type: "button", "data-mode": id, title: name, "aria-label": name, onclick: () => setMode(id) }, emoji(id), el("span", {}, name))));
    ui.sort = el("button", { type: "button", className: "key quiet", title: "Which posts X puts first", onclick: () => { S.sort = S.sort === "top" ? "latest" : "top"; store.set({ sort: S.sort }); const t = S.topic; if (S.mode === "hunt" && t && !paused()) hunt(t.text, currentWords(t)); else draw(); } });
    ui.again = el("button", { type: "button", className: "key slim", title: "Refresh (R)", onclick: refreshHere }, emoji("again"), "Refresh");
    ui.auto = el("button", { type: "button", className: "key toggle", title: "Play videos as they come into view (A)", onclick: () => setPlayer({ autoplay: !S.player.autoplay }) }, emoji("play"), "Autoplay");
    ui.all = el("button", { type: "button", className: "key toggle", title: "Play every video on screen at once (E)", onclick: playAll }, emoji("all"), "Play all");
    ui.sound = el("button", { type: "button", className: "key toggle slim", title: "Sound on or off (M)", onclick: () => setPlayer({ muted: !S.player.muted }) });
    ui.view = el("button", { type: "button", className: "key quiet", title: "View", "aria-haspopup": "dialog", onclick: () => panel(ui.panel ? null : "view") }, emoji("view"), "View");
    ui.sub = el("div", { className: "sub" });
    ui.note = el("div", { className: "note", role: "status", hidden: true });
    ui.body = el("main", { className: "body" });
    ui.grid = el("div", { className: "grid" });
    ui.end = el("div", { className: "end" });
    app.append(
      el("div", { className: "bar" }, el("button", { type: "button", className: "name", title: "Ultrafeed: your feed", "aria-label": "Ultrafeed, your feed", onclick: () => setMode("feed") }, emoji("logo")),
        el("nav", { className: "sites", "aria-label": "Site" }, Object.values(SITES).map((x) => el("button", { type: "button", title: x.name, "aria-label": x.name, "aria-pressed": String(x === T), onclick: () => x !== T && ask("open", { site: x.id }) }, emoji(x.id), x.id === "x" ? null : el("span", {}, x.name))), el("button", { type: "button", title: "Messenger and Instagram messages", "aria-label": "Messages", onclick: () => ask("inbox") }, emoji("messages"), el("span", {}, "Messages"))), ui.form, ui.seg, ui.sort, el("span", { className: "grow" }), ui.again, ui.auto, ui.all, ui.sound, ui.view, el("button", { type: "button", className: "key quiet", title: `Plain ${T.name} (Alt+U)`, onclick: () => setPlain(true) }, emoji("plain"), `Plain ${T.name}`)),
      ui.sub, ui.note, ui.body,
      el("nav", { className: "chats", "aria-label": "Chats" }, [["messenger", "Messenger"], ["instagram", "Instagram messages"]].map(([id, name]) => el("button", { type: "button", className: "key", title: name, "aria-label": name, onclick: () => ask("chat", { id }) }, icon(id)))),
    );
    for (const t of ["wheel", "pointerdown", "touchmove"]) app.addEventListener(t, byHand, { passive: true, capture: true });
    ui.body.addEventListener("scroll", () => { if (ui.body.scrollTop > 150) steadyFor.add(here().id); }, { passive: true });
    app.addEventListener("pointerdown", (e) => { const p = e.composedPath(); if (ui.panel && !p.includes(ui.panel) && !p.includes(ui.view)) panel(null); if (rack && !p.includes(rack.node) && !p.includes(rack.key)) closeMore(); });
    app.addEventListener("scroll", (e) => { if (!rack?.node.contains(e.target)) closeMore(); }, { passive: true, capture: true });
    let wheeled = 0;
    app.addEventListener("wheel", (e) => {
      if (e.composedPath().some((n) => n instanceof Element && n !== app && n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY))) return;
      e.preventDefault();
      // In Watch, one turn of the wheel is one video.
      if (S.mode === "watch" && Math.abs(e.deltaY) > 20 && Date.now() - wheeled > 450) { wheeled = Date.now(); watchStep(e.deltaY > 0 ? 1 : -1); }
    }, { passive: false });
  }
  const currentWords = (t) => t.queries.find((x) => x.q === T.queryOf(path()))?.text || t.queries[0].text;

  function setMode(mode, r, at) {
    if (mode === S.mode && !r) return;
    if (mode === "feed" && !T.isHome(path())) { if (paused()) return; S.mode = "feed"; return void store.set({ mode }).then(() => go(T.home)); }
    stopAll(); closeMore();
    if (mode === "watch") openWatch(r, at);
    else endWatch();
    if (mode === "feed" || mode === "hunt") S.place = mode;
    S.mode = mode; S.filter = ""; S.shelf = "";
    store.set({ mode });
    ui.input.value = mode !== "saved" && S.place === "hunt" && S.topic ? S.topic.text : "";
    if (mode === "hunt" && !S.topic) ui.input.focus();
    ui.body.scrollTop = 0;
    if (mode === "news") getNews();
    draw(); look(); soon();
  }
  function setPlain(on) {
    S.plain = on;
    store.set({ [own("plain")]: on });
    if (!on && !T.covers(path())) return location.assign(T.home);
    place();
  }
  const choose = (k, v) => { S[k] = v; store.set({ [k]: v }); stopAll(); draw(); soon(); };

  // The View sheet and the shortcuts. Each choice shows what's on now, and hidden people can be brought back here.
  function panel(kind) {
    ui.panel?.remove();
    ui.panel = null;
    if (!kind) return;
    const pick = (label, list, now, fn) => el("div", { className: "field" }, el("span", {}, label), el("div", { className: "picks", role: "group", "aria-label": label }, list.map(([id, name]) => el("button", { type: "button", className: "key small", "aria-pressed": String(id === now), onclick: () => { fn(id); panel("view"); } }, name))));
    const people = Object.keys(S.hidden.people), videos = Object.keys(S.hidden.videos).length;
    const rows = kind === "keys" ? [el("h2", {}, "Shortcuts"), el("dl", {}, [["1 to 6", "Switch mode"], ["/", "Type a topic"], ["R", "Refresh"], ["A", "Autoplay"], ["E", "Play all at once, or one"], ["M", "Sound"], ["Space", "Play or pause"], ["← →", "Back or forward 5 seconds"], ["↑ ↓", "Previous or next video in Watch"], [", .", "Slower or faster"], ["F", "Full screen"], ["P", "Keep on top"], ["L", "Heart: save here, by topic"], ["S", "Save the MP4"], ["T", "Read the post"], ["C", "Copy the link"], ["N", "Send to Claude, with a note"], ["D", "Send to a friend"], ["G", "Make a 6 second GIF"], ["H", "Hide this video"], ["Esc", "Back"], ["Alt U", `Plain ${T.name}, or Ultrafeed from any tab`]].flatMap(([k, t]) => [el("dt", {}, k), el("dd", {}, t)]))]
      : [
        pick("Player look", UFPlayer.LOOKS, S.player.look, (look) => setPlayer({ look, picked: true })),
        pick("Length", LENGTHS, S.length, (v) => choose("length", v)),
        pick("Load more as you scroll", [["off", "Off"], ["feed", "Feed"], ["both", "Feed and Hunt"]], S.auto, (v) => { S.auto = v; store.set({ auto: v }); draw(); }),
        pick("Tile size", SIZES, S.size, (v) => choose("size", v)),
        pick("Videos you've seen", [[false, "Hide"], [true, "Show"]], S.showSeen, (v) => { S.showSeen = v; draw(); soon(); }),
        people.length || videos ? el("div", { className: "field" }, el("span", {}, "Hidden"), el("div", { className: "picks" },
          people.map((id) => el("button", { type: "button", className: "key small", title: "Bring back", onclick: () => { delete S.hidden.people[id]; ask("hide", { what: "people", id, on: false }); draw(); panel("view"); } }, "@" + id.split("/").pop(), icon("x"))),
          videos ? el("button", { type: "button", className: "key small", onclick: () => { for (const id of Object.keys(S.hidden.videos)) { delete S.hidden.videos[id]; ask("hide", { what: "videos", id, on: false }); } draw(); panel("view"); } }, `Bring back ${plural(videos, "video")}`) : null)) : null,
        el("div", { className: "field last" }, el("button", { type: "button", className: "key small", onclick: () => panel("keys") }, "Shortcuts"), el("button", { type: "button", className: "key small", disabled: !Object.keys(S.seen).length, onclick: forget }, "Forget what I've seen")),
      ];
    ui.panel = el("div", { className: "panel", role: "dialog", "aria-label": kind === "keys" ? "Shortcuts" : "View" }, rows);
    app.append(ui.panel);
  }
  async function forget() {
    const kept = S.seen;
    S.seen = {}; before = M.seenIndex({}); pend.clear(); dwell.clear();
    await ask("forget");
    panel(null); draw(); soon();
    toast("Forgotten. Every video can show again.", "Undo", async () => {
      S.seen = kept; before = M.seenIndex(kept);
      await ask("seen", { items: Object.entries(kept).map(([id, x]) => [id, x[1], x[2]]) });
      draw();
    });
  }

  const clips = new Map();
  /** One tile per video. Kept between draws so a playing one isn't interrupted. */
  function clip(copies, scope = "") {
    const r = copies[0];
    const id = scope + r.key;
    let c = clips.get(id);
    if (!c) {
      const screen = el("div", { className: "screen" });
      const start = el("button", { className: "go", type: "button", "aria-label": `Play video${r.handle ? " from @" + r.handle : ""}` }, el("span", {}, icon("play")));
      start.addEventListener("click", () => play(screen, true));
      let hover;
      screen.addEventListener("pointerenter", () => { if (S.player.autoplay) hover = setTimeout(() => { if (together() || !tile?.byHand) play(screen, false); }, 260); });
      screen.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) lead(screen); });
      screen.addEventListener("pointerleave", () => clearTimeout(hover));
      if (r.poster) screen.append(el("img", { src: siteFor(r).small(r.poster), alt: "", loading: "lazy" }));
      screen.append(start);
      if (r.ms) screen.append(el("span", { className: "tag" }, clock(r.ms)));
      const key = (name, label, fn) => el("button", { type: "button", className: "key round small", title: label, "aria-label": label, onclick: fn }, icon(name));
      screen.append(el("div", { className: "who" }, el("a", { href: postUrl(r), target: "_blank", rel: "noopener" }, r.handle ? "@" + r.handle : `Open ${siteFor(r).post}`)));
      const node = el("article", { className: "clip" }, screen, el("div", { className: "foot" }), el("div", { className: "words", hidden: true }), el("ul", { className: "others", hidden: true }));
      // Beside the big Play button, on hover, before anything plays.
      const near = el("div", { className: "nears" }, el("span", { className: "slot" }), key("grow", "Open in Watch", () => setMode("watch", c.copies[0], 0)));
      start.after(near);
      c = { node, scope, near: near.firstChild, open: false, words: false, sig: "" };
      clips.set(id, c);
      clipOf.set(screen, c);
      eye.observe(screen);
    }
    c.copies = copies;
    const seen = scope !== "saved" && S.showSeen && copies.some(old);
    const sig = JSON.stringify([copies.map((x) => [x.key, S.saved[x.mediaId]?.state, !!S.hearts[x.mediaId]]), c.open, c.words, seen, !!c.making]);
    if (sig !== c.sig) {
      c.sig = sig;
      const [, foot, words, others] = c.node.children;
      foot.replaceChildren(
        el("div", { className: "whose" }, r.handle ? el("button", { type: "button", className: "link at", title: `Copy @${r.handle}`, "aria-label": `Copy @${r.handle}`, onclick: () => copy("@" + r.handle, `@${r.handle} copied.`) }, "@" + r.handle) : null,
        el("button", { type: "button", className: "key small open", title: `Read the ${siteFor(r).post} (T)`, "aria-label": `Read ${r.handle ? "@" + r.handle + "'s" : "this"} ${siteFor(r).post}`, "aria-expanded": String(c.words), onclick: () => openWords(c) }, emoji("open"))),
        ...(seen ? [el("span", { className: "dim" }, "Seen")] : []),
        heartKey(copies, scope, "key small"),
        el("button", { type: "button", className: "key small to-claude", title: "Send to Claude (N)", "aria-label": `Send${r.handle ? " @" + r.handle + "'s" : " this"} video to Claude`, "aria-expanded": String(note?.c === c), onclick: () => openNote(c) }, icon("claude")),
        el("button", { type: "button", className: "key small copy", title: `Copy the ${siteFor(r).post}'s link`, "aria-label": `Copy link${r.handle ? " to @" + r.handle + "'s video" : ""}`, onclick: () => copyLink(r) }, emoji("link")),
        el("button", { type: "button", className: "key small dots", title: c.making ? "Making the GIF" : "More options", "aria-label": `More options${r.handle ? " for @" + r.handle + "'s video" : ""}`, "aria-haspopup": "menu", "aria-expanded": String(rack?.c === c), onclick: (e) => openMore(c, e.currentTarget, scope) }, c.making ? el("span", { className: "spin" }) : emoji("dots")),
        ...(copies.length > 1 ? [el("button", { className: "link copies", type: "button", "aria-expanded": String(c.open), onclick: () => { c.open = !c.open; draw(); } }, `${copies.length} copies · best one shown`)] : []),
      );
      words.hidden = !c.words;
      words.replaceChildren(...(c.words ? wordsBox(r) : []));
      c.near.replaceChildren(saveKey(copies, ROUND));
      c.slot?.replaceChildren(saveKey(copies, PK));
      others.hidden = !c.open;
      others.replaceChildren(...(c.open ? copies.map((x) => el("li", {}, el("a", { href: postUrl(x), target: "_blank", rel: "noopener" }, x.handle ? "@" + x.handle : "Post"), el("span", { className: "dim" }, `${Math.min(x.w, x.h)}p${!x.at ? "" : " · " + new Date(x.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "2-digit" })}`))) : []));
    }
    return c.node;
  }
  const postUrl = (r) => siteFor(r).postUrl(r);

  const grouped = new Map(), steadyFor = new Set();
  function groupsOf(t) {
    const sig = t.items.map((r) => r.key + (S.prints[r.mediaId] ? (S.prints[r.mediaId].frames ? 2 : 1) : 0)).join();
    let g = grouped.get(t.id);
    if (g?.sig !== sig) {
      // Once they've scrolled, or are playing something, what's above stays where it is.
      const hold = g && (steadyFor.has(t.id) || tile?.byHand || S.mode === "watch");
      grouped.set(t.id, (g = { sig, out: hold ? M.extend(g.out, t.items, S.prints, t.text, (r) => dwell.has(r.mediaId) || [...tiles.values()].some((x) => x.r.key === r.key)) : M.group(t.items, S.prints, t.text) }));
    }
    return g.out;
  }
  const flat = (t) => shown(t).moments.flatMap((m) => m.copies);

  let queued = false;
  function draw() {
    if (queued || !covering) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; if (covering) paint(); });
  }
  function paint() {
    const t = here();
    for (const b of ui.seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.mode === S.mode));
    const on = ui.seg.querySelector(`[data-mode=${S.mode}]`);
    ui.slide.style.cssText = `width:${on.offsetWidth}px;transform:translateX(${on.offsetLeft}px)`;
    ui.input.placeholder = S.mode === "saved" ? "Search saved" : T.sorts ? "Topic or @name" : "Topic";
    ui.sort.textContent = S.sort === "top" ? "Top first" : "Newest first";
    ui.sort.hidden = S.mode !== "hunt" || !T.sorts;
    ui.again.disabled = S.mode === "news" ? S.newsBusy : paused() || leaving || S.mode === "saved";
    ui.seg.querySelector("[data-mode=news]").classList.toggle("new", newsIsNew());
    ui.auto.setAttribute("aria-pressed", String(S.player.autoplay));
    ui.all.setAttribute("aria-pressed", String(together()));
    ui.sound.setAttribute("aria-pressed", String(!S.player.muted));
    if (ui.sound.dataset.on !== String(S.player.muted)) { ui.sound.dataset.on = String(S.player.muted); ui.sound.replaceChildren(emoji(S.player.muted ? "mute" : "sound"), S.player.muted ? "Muted" : "Sound"); }
    app.dataset.size = S.size;
    ui.body.className = "body is-" + S.mode;
    const list = S.mode === "feed" || S.mode === "hunt" ? shown(t) : null;
    paintNote();
    paintSub(t, list);
    ({ feed: paintList, hunt: paintList, deck: paintDeck, watch: paintWatch, saved: paintSaved, news: paintNews })[S.mode](t, list);
    for (const t of [...tiles.values()]) if (!t.screen.isConnected) stopTile(t);
    // Tiles this draw moved have paused. Start them again.
    if ([...tiles.values()].some((t) => t.all && !t.held && t.p.video.paused)) soon();
  }
  function paintNote() {
    let kids = null;
    if (paused()) kids = [el("p", {}, `${T.name} asked for a pause. Searching is back at ${new Date(S.pauseUntil).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}. Everything here still plays and saves.`)];
    else if (S.unread) kids = [el("p", {}, `Ultrafeed can't read this page. ${T.name} may have changed something, or you may be signed out.`), el("button", { className: "key small", onclick: () => setPlain(true) }, `Open plain ${T.name}`), el("button", { className: "key small quiet", onclick: report }, "Copy a report")];
    const sig = kids ? kids[0].textContent : "";
    if (ui.note.dataset.sig === sig) return;
    ui.note.dataset.sig = sig;
    ui.note.hidden = !kids;
    ui.note.replaceChildren(...(kids || []));
  }
  function paintSub(t, list) {
    const kids = S.mode === "news" ? newsPicks() : S.mode === "saved" ? shelfPicks() : [];
    if (list && t.items.length) {
      if (list.count) kids.push(el("span", { className: "label" }, plural(list.count, "video")));
      if (list.seen) kids.push(el("button", { type: "button", className: "key small", "aria-pressed": String(S.showSeen), onclick: () => { S.showSeen = !S.showSeen; draw(); soon(); } }, S.showSeen ? `Hide ${list.seen} seen` : `Show ${list.seen} seen`));
      if (S.length !== "any") kids.push(el("button", { type: "button", className: "key small", title: "Show every length", onclick: () => choose("length", "any") }, LENGTHS.find(([id]) => id === S.length)[1], icon("x")));
      if (S.mode === "hunt") {
        const tries = M.alsoTry(t.items, t.text, t.queries.map((x) => x.text));
        if (tries.length) kids.push(el("span", { className: "label" }, "Also try"), ...tries.map((w) => el("button", { className: "key small", disabled: paused(), onclick: () => hunt(t.text, w) }, w)));
      }
      if (S.comparing) kids.push(el("span", { className: "label" }, "Comparing clips"));
    }
    const sig = kids.map((k) => k.textContent + k.disabled).join("|") + S.mode + (S.mode === "news" ? S.newsTopic : S.mode === "saved" ? S.shelf : "");
    if (ui.sub.dataset.sig === sig) return;
    ui.sub.dataset.sig = sig;
    ui.sub.hidden = !kids.length;
    ui.sub.replaceChildren(...kids);
  }
  function empty(title, line, ...row) {
    return el("div", { className: "empty" }, el("h1", {}, title), el("p", {}, line), row.length ? el("div", { className: "row" }, row) : null);
  }
  const moreKey = () => el("button", { className: "key", disabled: paused() || S.loading, onclick: more }, S.loading ? el("span", { className: "spin" }) : null, "More");
  function paintList(t, list) {
    const live = t.id === FEED ? T.isHome(path()) : t.queries.some((x) => x.q === T.queryOf(path()));
    if (t === NONE) {
      const past = S.topics.slice(0, 10);
      return arrange(ui.body, [empty("What do you want to watch?", past.length ? "Type a topic above, or go back to one." : "Type a topic above. Every video shows once, with its copies tucked behind it.",
        ...past.map((x) => el("button", { type: "button", className: "key small", onclick: () => { S.topic = x; ui.input.value = x.text; draw(); look(); soon(); } }, x.text)))]);
    }
    if (!t.items.length) {
      const wait = live && !S.answered && !S.unread;
      return arrange(ui.body, [wait ? empty("Finding videos", t.id === FEED ? "Reading your feed." : `Looking for ${t.text}.`)
        : t.id === FEED ? empty("No videos in this part of your feed", "More reads the next part. Refresh starts over.", live ? moreKey() : null)
          : T.sorts ? empty("No videos for that yet", "Try fewer words, or switch between Top first and Newest first.")
            : empty("No videos for that yet", "Try fewer words, or look through every Pin and keep the videos.", live && /^\/search\/videos/.test(path()) ? el("button", { className: "key", disabled: paused(), onclick: () => go(T.searchPath(T.queryOf(path()), "all")) }, "Search every Pin") : null, live ? moreKey() : null)]);
    }
    if (!list.count) {
      const only = list.seen && !list.other;
      return arrange(ui.body, [only ? empty(list.seen === 1 ? "You've seen the only one here" : `You've seen all ${list.seen} of these`, live ? "More gets the next batch. Refresh starts over." : "Refresh looks for new ones.",
        live ? moreKey() : null, el("button", { className: "key quiet", onclick: () => { S.showSeen = true; draw(); soon(); } }, "Show them again"))
        : empty("Nothing here fits", "A length you picked, or people you hid, leave nothing to show.", el("button", { className: "key", onclick: () => choose("length", "any") }, "Any length"), live ? moreKey() : null)]);
    }
    arrange(ui.grid, list.moments.map((m) => {
      if (m.copies.length === 1) return clip(m.copies[0]);
      const id = "moment:" + m.copies[0][0].key;
      let c = clips.get(id);
      if (!c) { const grid = el("div", { className: "grid" }), n = el("span", { className: "dim" }); clips.set(id, (c = { grid, n, node: el("section", { className: "moment" }, el("header", {}, el("h2", {}, "Same moment"), n), grid) })); }
      c.n.textContent = plural(m.copies.length, "clip");
      arrange(c.grid, m.copies.map((x) => clip(x)));
      return c.node;
    }));
    const again = () => el("button", { className: "key quiet", onclick: refreshHere }, "Refresh");
    ui.end.replaceChildren(...(live ? (follows() && !S.dry ? [el("span", { className: "spin" }), el("span", { className: "dim" }, "Finding more")]
      : [moreKey(), ...(S.dry ? [el("span", { className: "dim" }, `${T.name} has nothing more for this.`), again()] : [])])
      : [el("button", { className: "key", disabled: paused(), onclick: () => refresh(t) }, icon("again"), t.id === FEED ? "Refresh" : "Search again")]));
    arrange(ui.body, [ui.grid, ui.end]);
  }

  const cols = new Map();
  function paintDeck() {
    ui.deck ||= el("div", { className: "deck" });
    const list = [S.feed, ...S.topics];
    arrange(ui.deck, list.map((t) => {
      let c = cols.get(t.id);
      if (!c) {
        const when = el("small"), box = el("div", { className: "list" });
        const again = el("button", { className: "key round quiet", title: "Refresh", "aria-label": `Refresh ${t.text}`, onclick: () => refresh(c.t) }, icon("again"));
        const name = el("button", { className: "link", type: "button", onclick: () => { if (c.t.id === FEED) return setMode("feed"); S.topic = c.t; setMode("hunt"); } }, el("h2", {}, t.text));
        cols.set(t.id, (c = { when, box, again, node: el("section", { className: "col", "aria-label": t.text }, el("header", {}, el("div", {}, name, el("br"), when), again, t.id === FEED ? null : el("button", { className: "key round quiet", title: "Remove", "aria-label": `Remove ${t.text}`, onclick: () => remove(c.t) }, icon("x"))), box) }));
      }
      c.t = t;
      const got = shown(t);
      c.when.textContent = (t.at ? `Checked ${ago(t.at)}` : "Not checked yet") + (got.seen && !S.showSeen ? ` · ${got.seen} seen` : "");
      c.again.disabled = paused();
      const sets = got.moments.flatMap((m) => m.copies).slice(0, t.id === FEED ? 400 : 40);
      c.none ||= el("span", { className: "dim" });
      c.none.textContent = got.seen ? "You've seen everything here. Refresh for more." : "Refresh to fill this column.";
      arrange(c.box, sets.length ? sets.map((x) => clip(x, t.id)) : [c.none]);
      return c.node;
    }));
    arrange(ui.body, [ui.deck]);
  }
  async function remove(t) {
    let at = 0;
    await changeTopics((all) => { at = all.findIndex((x) => x.id === t.id); if (at >= 0) all.splice(at, 1); });
    if (S.topic?.id === t.id) S.topic = null;
    toast(`Removed ${t.text}.`, "Undo", () => changeTopics((all) => { if (!all.some((x) => x.id === t.id)) all.splice(at, 0, t); }).then(draw));
    draw();
  }

  /** Watch plays what's on screen now, from the given video, or from the top. */
  function openWatch(r, at = 0) {
    const from = S.mode === "watch" ? S.watchFrom : S.mode === "saved" ? "saved" : "list";
    S.watchFrom = from;
    S.watchList = (from === "saved" ? shelves().on.flatMap(([, list]) => list) : flat(here()).map((c) => c[0])).filter((x) => plays(x));
    if (r && !S.watchList.some((x) => x.key === r.key)) S.watchList.unshift(r);
    S.watchAt = r ? S.watchList.findIndex((x) => x.key === r.key) : 0;
    S.watchTime = at;
  }
  /** Videos that arrive while watching join the end of the line. */
  function extendWatch() {
    if (S.watchFrom !== "list" || !S.watchList.length) return;
    const have = new Set(S.watchList.map((x) => x.mediaId));
    for (const set of flat(here())) if (plays(set[0]) && !set.some((x) => have.has(x.mediaId))) S.watchList.push(set[0]);
    if (S.waitNext && S.watchAt + 1 < S.watchList.length) { S.waitNext = false; S.watchAt++; S.watchTime = 0; ui.toast?.remove(); }
  }
  function endWatch() { S.waitNext = false; big?.end(); big = null; ui.watchFor = ""; S.watchList = []; }
  function watchStep(d) {
    const n = S.watchAt + d;
    if (n < 0) return;
    if (n >= S.watchList.length && S.watchFrom === "list" && follows() && !S.dry) { S.waitNext = true; return toast("Finding more videos."); }
    if (n >= S.watchList.length) return toast("That was the last one.", S.watchFrom === "saved" ? "" : "Refresh", refreshHere);
    S.watchAt = n; S.watchTime = 0;
    draw();
  }
  function paintWatch() {
    if (!S.watchList.length) openWatch(); else extendWatch();
    const r = S.watchList[S.watchAt];
    if (!r) { big?.end(); big = null; ui.watchFor = ""; return arrange(ui.body, [el("div", { className: "watch" }, empty("Nothing to watch yet", "Hunt a topic or refresh your feed first. Videos play here one at a time."))]); }
    if (ui.watchFor !== r.key || !big?.node.isConnected) {
      const full = !!shade.fullscreenElement;
      const old = big;
      ui.watchFor = r.key;
      ui.watchSave = el("span", { className: "slot" });
      ui.watchSig = "";
      ui.watchInfo = el("div", { className: "info" });
      const p = (big = UFPlayer.create({
        ...playing(r), poster: r.poster, prefs: S.player, set: setPlayer, save: ui.watchSave, onlink: () => copyLink(r), onhide: () => hide(r, "videos"), at: S.watchTime, loop: !S.player.autoplay,
        onprev: () => watchStep(-1), onnext: () => watchStep(1), onplayed: () => markSeen([r]),
        onended: () => { if (S.player.autoplay) watchStep(1); },
        onerror: () => { if (big === p) toast(`${siteFor(r).name} didn't send that video. The ${siteFor(r).post} may be gone.`); },
      }));
      p.node.querySelector(".pl-view").append(ui.watchInfo);
      ui.watch ||= el("div", { className: "watch" });
      // Full screen belongs to the frame around the player, so it survives moving to the next video.
      p.full = () => (shade.fullscreenElement ? document.exitFullscreen() : ui.watch.requestFullscreen().catch(() => {}));
      p.node.querySelector('[aria-label="Full screen"]').replaceWith(el("button", { type: "button", className: "pk", title: "Full screen (F)", "aria-label": "Full screen", onclick: p.full }, icon("full")));
      p.node.querySelector(".hit").addEventListener("dblclick", (e) => { e.stopImmediatePropagation(); p.full(); }, true);
      arrange(ui.watch, [p.node]);
      arrange(ui.body, [ui.watch]);
      old?.end();
      p.play();
      // The next one is fetched early, so it starts at once.
      const next = S.watchList[S.watchAt + 1];
      ui.ahead = next ? el("video", { preload: "auto", muted: true, src: playing(next).sources[0].url }) : null;
      if (!full) p.wake();
    }
    const sig = `${S.watchAt}/${S.watchList.length}/${S.saved[r.mediaId]?.state}/${!!S.hearts[r.mediaId]}`;
    if (ui.watchSig === sig) return;
    ui.watchSig = sig;
    ui.watchSave.replaceChildren(heartKey([r], "", "pk"), saveKey([r], PK));
    ui.watchInfo.replaceChildren(el("span", {}, `${S.watchAt + 1} of ${S.watchList.length}`), el("a", { href: postUrl(r), target: "_blank", rel: "noopener" }, r.handle ? "@" + r.handle : `Open ${siteFor(r).post}`));
  }

  function shelfPicks() {
    const { all, on } = shelves();
    if (!all.length) return [];
    const n = all.reduce((sum, [, list]) => sum + list.length, 0);
    const picks = all.length < 2 ? [] : [["", "All", n], ...all.map(([name, list]) => [name, name, list.length])].map(([id, name, count]) => el("button", { type: "button", className: "key small", "aria-pressed": String(S.shelf === id), onclick: () => { S.shelf = id; ui.body.scrollTop = 0; draw(); soon(); } }, name, el("small", {}, String(count))));
    return [el("button", { type: "button", className: "key small", title: "Copy these videos as a list: name, words and link", onclick: copyList }, icon("copy"), "Copy list"), ...picks];
  }
  const racks = new Map();
  function paintSaved() {
    const { on } = shelves();
    if (!on.length) return arrange(ui.body, [S.filter ? empty("Nothing saved matches that", "Search looks at the topic, the post's words and its @name.") : empty("Nothing saved yet", "Press the heart under any video. It's kept here, sorted by topic, and only you can see it.")]);
    arrange(ui.body, on.map(([name, list]) => {
      let s = racks.get(name);
      if (!s) {
        const n = el("span", { className: "dim" }), grid = el("div", { className: "grid" });
        racks.set(name, (s = { n, grid, node: el("section", { className: "shelf", "aria-label": name }, el("header", {}, el("h2", {}, name), n), grid) }));
      }
      s.n.textContent = plural(list.length, "video");
      arrange(s.grid, list.map((r) => clip([r], "saved")));
      return s.node;
    }));
  }

  // ---- News -----------------------------------------------------------------------------------

  const newsIsNew = () => !!S.news && S.mode !== "news" && S.news.brief.made !== S.newsRead?.made;
  async function getNews(force) {
    if (S.newsBusy) return;
    S.newsBusy = true; draw();
    const got = await ask("news", { force: !!force });
    S.news = (await store.get("news")).news || null;
    S.newsBusy = false; S.newsFailed = !!got?.error;
    if (force && S.newsFailed && S.news) toast("Couldn't check for a newer briefing.");
    draw();
  }
  function newsPicks() {
    const all = S.news?.brief.stories || [];
    const has = UFNews.TOPICS.filter(([id]) => all.some((s) => s.topic === id));
    if (has.length < 2) return [];
    return [["all", "All"], ...has].map(([id, name]) => el("button", { type: "button", className: "key small", "aria-pressed": String(S.newsTopic === id), onclick: () => { S.newsTopic = id; ui.body.scrollTop = 0; draw(); } }, name));
  }
  const away = (url, text, className = "") => el("a", { href: url, target: "_blank", rel: "noopener noreferrer", className }, text);
  const newMark = (s) => (S.newsFresh.has(s.title) ? el("b", {}, "New") : null);
  function story(s, n) {
    const part = (name, text) => el("div", {}, el("h3", {}, name), el("p", {}, text));
    // A poll that opens with its number gets that number drawn big, and the sentence goes on from it.
    const big = s.poll && /^(\d{1,3}%)\s+(.+)$/s.exec(s.poll.text);
    return el("article", { className: "story" },
      el("div", { className: "kind" }, UFNews.TOPICS.find(([id]) => id === s.topic)[1], newMark(s)),
      el("h2", {}, s.title),
      el("div", { className: "tell" }, el("p", { className: "what" }, s.what), el("div", { className: "aside" }, part("Why it matters", s.why), s.next ? part("What's next", s.next) : null)),
      // The light half changes places from story to story, so neither side always gets it.
      el("div", { className: "sides" }, s.views.map((v, i) => el("section", { className: (i + n) % 2 ? "lit" : "" }, el("h3", {}, v.side), el("p", {}, v.say), away(v.url, v.who)))),
      s.poll ? el("div", { className: "poll" }, big ? el("strong", {}, big[1]) : null, el("p", {}, (big ? big[2] : s.poll.text) + " ", away(s.poll.url, "See the poll"))) : null,
      s.note ? el("p", { className: "dim" }, s.note) : null,
      el("footer", {}, el("span", { className: "dim" }, "Sources"), s.sources.map((x) => away(x.url, x.name)), el("span", { className: "grow" }),
        s.hunt ? el("button", { type: "button", className: "key", disabled: paused(), title: `Search ${T.name} for ${s.hunt}`, onclick: () => hunt(s.hunt) }, icon("play"), "Find videos") : null));
  }
  let reading;
  /** The list of headlines beside the stories, with the one being read marked. */
  function headlines(list, nodes) {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const keys = list.map((s, i) => el("button", { type: "button", onclick: () => nodes[i].scrollIntoView({ behavior: calm ? "auto" : "smooth" }) }, s.title, newMark(s)));
    const near = new Set();
    reading = new IntersectionObserver((seen) => {
      for (const e of seen) if (e.isIntersecting) near.add(e.target); else near.delete(e.target);
      const at = nodes.findIndex((x) => near.has(x));
      if (at >= 0) keys.forEach((k, i) => (i === at ? k.setAttribute("aria-current", "true") : k.removeAttribute("aria-current")));
    }, { root: ui.body, rootMargin: "-10% 0px -65% 0px" });
    for (const x of nodes) reading.observe(x);
    return el("nav", { className: "brief", "aria-label": "Stories" }, keys);
  }
  function paintNews() {
    const b = S.news?.brief;
    if (!b) return arrange(ui.body, [S.newsFailed ? empty("The briefing didn't load", "Check your connection, then try again.", el("button", { type: "button", className: "key", onclick: () => getNews(true) }, "Try again")) : empty("Getting the briefing", "One moment.")]);
    if (S.newsRead?.made !== b.made) {
      // Marks what wasn't in the briefing they read last. When that's all of it, or there was none, marks say nothing.
      const had = S.newsRead?.titles;
      S.newsFresh = new Set(had ? b.stories.map((s) => s.title).filter((t) => !had.includes(t)) : []);
      if (S.newsFresh.size === b.stories.length) S.newsFresh.clear();
      S.newsRead = { made: b.made, titles: b.stories.map((s) => s.title) };
      store.set({ newsRead: S.newsRead });
    }
    const list = b.stories.filter((s) => S.newsTopic === "all" || s.topic === S.newsTopic);
    const sig = [b.date, b.made, S.newsTopic, paused()].join();
    if (ui.newsSig !== sig || !ui.news) {
      ui.newsSig = sig;
      reading?.disconnect();
      const day = new Date(b.date + "T12:00:00"), say = (o) => day.toLocaleDateString(undefined, o);
      const nodes = list.map(story);
      ui.newsWhen = el("p", { className: "dim" });
      ui.news = el("div", { className: "news" },
        el("header", {}, el("h1", {}, say({ weekday: "long" }), " ", el("span", {}, say({ month: "long", day: "numeric" }))), ui.newsWhen),
        headlines(list, nodes),
        el("div", { className: "stories" }, nodes, el("p", { className: "dim last" }, "That's everything. Written by AI from the linked reports, so open a source before you rely on a detail.")));
    }
    // The clock moves without redrawing the page under someone who's reading.
    const now = new Date(), today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    ui.newsWhen.textContent = `${plural(list.length, "story", "stories")}, updated ${ago(b.made)}${b.date < today ? ". Today's isn't out yet." : ""}`;
    arrange(ui.body, [ui.news]);
  }

  let toastTimer;
  function toast(text, action, fn) {
    clearTimeout(toastTimer);
    ui.toast?.remove();
    ui.toast = el("div", { className: "toast", role: "status" }, el("span", {}, text), action ? el("button", { className: "key small", onclick: () => { ui.toast.remove(); fn(); } }, action) : null);
    app.append(ui.toast);
    toastTimer = setTimeout(() => ui.toast.remove(), action ? 8000 : 5000);
  }
  /** Facts for a repair, with nothing about the person or what they searched. */
  function report() {
    const d = document;
    const lines = {
      ultrafeed: chrome.runtime.getManifest().version, site: T.id, browser: navigator.userAgent, page: location.pathname,
      newApp: d.documentElement.getAttribute("data-app-version") || false, react: Object.keys(d).some((k) => k.startsWith("__react")) || !!d.getElementById("react-root"),
      posts: d.querySelectorAll("article").length, players: d.querySelectorAll("video").length, answered: S.answered, videosRead: S.heard,
    };
    navigator.clipboard.writeText(JSON.stringify(lines, null, 2)).then(() => toast("Report copied."), () => toast("Your browser blocked the copy."));
  }

  // ---- Start ----------------------------------------------------------------------------------

  let last = "";
  let arrived = 0;
  /** Decides, for the page the site is on now, whether to cover it and what to show. */
  function place() {
    const p = path();
    if (p !== last) {
      last = p; arrived = Date.now(); before = M.seenIndex(S.seen); dwell.clear(); settled.clear(); S.showSeen = false; steadyFor.clear(); grouped.clear(); byHand(); S.answered = false; S.unread = false; S.dry = false;
      const q = T.queryOf(p);
      if (q) {
        let t = S.topics.find((x) => x.queries.some((y) => y.q === q));
        // A search opened from a link or typed on the plain site becomes a topic only while Ultrafeed is showing.
        if (!t && !S.plain) { t = { id: crypto.randomUUID(), text: T.fromQuery(q), queries: [{ q, text: q }], items: [], at: Date.now() }; S.topics.unshift(t); changeTopics((all) => { if (!all.some((x) => x.id === t.id)) all.unshift(t); }); }
        S.topic = t || null;
      } else S.topic = null;
      S.place = q ? "hunt" : "feed";
      if (S.mode !== "deck") S.mode = S.place;
      ui.input.value = S.topic ? S.topic.text : "";
    }
    const on = !S.plain && T.covers(p) && !S.out;
    if (on) store.set({ site: T.id });
    if (on !== covering || !shade.childNodes.length) cover(on);
    draw();
  }

  async function start() {
    const got = await store.get([...OWN.map(own), "mode", "sort", "closer", "prints", "saved", "hearts", "places", "claudeTo", "friends", "seen", "hidden", "length", "size", "auto", "player", "news", "newsRead"]);
    for (const k of OWN) if (own(k) !== k && own(k) in got) { got[k] = got[own(k)]; delete got[own(k)]; }
    for (const k of Object.keys(got)) S[k] = k === "player" ? { ...S.player, ...got.player, look: got.player.picked ? got.player.look : S.player.look } : got[k];
    build();
    ready = true;
    // The feed column shows what's in the feed now, not last week's.
    if (T.isHome(path())) S.feed = { ...S.feed, items: [] };
    place();
    for (const m of waiting.splice(0)) hear(m);
    setInterval(() => {
      if (path() !== last) place();
      if (covering && !S.out && !S.heard && T.signedOut(document)) { S.out = true; place(); }
      watchDwell();
      fill();
      if (covering && !S.answered && !S.unread && Date.now() - arrived > 15000) { S.unread = true; draw(); }
      if (S.pauseUntil && !paused()) { S.pauseUntil = 0; draw(); }
    }, 400);
    look();
    if (covering) getNews();
  }

  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== "local") return;
    if (c.news) S.news = c.news.newValue || null;
    if (c.newsRead) S.newsRead = c.newsRead.newValue || null;
    if (c.saved) { S.saved = c.saved.newValue || {}; landed(); }
    if (c.places) S.places = c.places.newValue || [];
    if (c.friends) S.friends = c.friends.newValue || [];
    if (c.claudeTo) S.claudeTo = c.claudeTo.newValue || null;
    if (c.hearts) S.hearts = c.hearts.newValue || {};
    if (c.seen) S.seen = c.seen.newValue ? { ...S.seen, ...c.seen.newValue } : {};
    if (c.hidden) S.hidden = c.hidden.newValue || { videos: {}, people: {} };
    if (c[own("pauseUntil")]) S.pauseUntil = c[own("pauseUntil")].newValue || 0;
    if (c[own("topics")] && !leaving) adopt(c[own("topics")].newValue || []);
    draw();
  });
  chrome.runtime.onMessage.addListener((m, _, reply) => {
    if (m?.show) { S.out = false; if (!covering) setPlain(false); reply({ ok: true }); }
    // On a page Ultrafeed doesn't cover, such as one post, the button opens it instead.
    else if (m?.toggle) { const on = T.covers(path()) && !S.out; if (on) setPlain(covering); reply({ ok: on }); }
  });

  mount();
  // Cover first, read settings second, so X's own page never flashes. The bare address waits for X to say where it leads.
  if (T.covers(path())) cover(true);
  start().catch((e) => { console.error("Ultrafeed stopped:", e); covering = false; document.body && (document.body.inert = false); shade.replaceChildren(); });
})();
