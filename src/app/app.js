// Ultrafeed on x.com: covers the home, search and explore pages, and shows only their videos.
// Each search is one normal X page, opened by a press. Nothing here scrolls, clicks or searches by itself.
(function () {
  "use strict";
  if (window.top !== window) return;
  const { icon, el, clock, ago, plural, arrange } = UFUi;
  const M = UFMatch, T = UFTopics;
  const FEED = "feed";
  const store = chrome.storage.local;

  const S = {
    mode: "hunt", plain: false, sort: "top", closer: true, pauseUntil: 0,
    topics: [], feed: { id: FEED, text: "From your feed", items: [], at: 0 },
    prints: {}, saved: {}, topic: null,
    heard: 0, answered: false, filter: "", watchAt: 0, watchList: [], loading: false, unread: false,
  };
  const path = () => location.pathname + location.search;
  const paused = () => S.pauseUntil > Date.now();
  const ask = (job, data) => chrome.runtime.sendMessage({ job, ...data }).catch(() => ({ error: "failed" }));

  // ---- The cover ------------------------------------------------------------------------------

  const host = document.createElement("ultra-feed");
  const shade = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(UFStyle);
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
    const signIn = /^\/(i\/flow|login|logout|account|i\/oauth2)/.test(location.pathname) || location.pathname === "/";
    arrange(shade, on ? [app] : signIn ? [] : [back]);
    quiet();
    if (on) for (const v of document.querySelectorAll("video")) v.pause();
    else for (const v of shade.querySelectorAll("video")) v.pause();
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
    if (e.type !== "keydown" || e.ctrlKey || e.metaKey || e.altKey) return;
    const at = shade.activeElement;
    if (at?.tagName === "INPUT") { if (e.key === "Escape") at.blur(); return; }
    if (e.key === "/") { e.preventDefault(); return ui.input.focus(); }
    if (S.mode !== "watch") return;
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); watchStep(step); }
    else if (e.key === " " && at?.tagName !== "BUTTON") { e.preventDefault(); const v = shade.querySelector(".watch video"); if (v) v.paused ? v.play() : v.pause(); }
    else if (e.key.toLowerCase() === "s") { const r = S.watchList[S.watchAt]; if (r) save(r); }
    else if (e.key === "Escape") setMode("hunt");
  }
  for (const t of ["keydown", "keypress", "keyup"]) addEventListener(t, onKey, true);

  // ---- What's stored --------------------------------------------------------------------------

  const trim = (items) => (items.length > 160 ? items.slice(0, 160) : items);
  /** Takes the stored list, keeping videos this page has read and not written yet. */
  function adopt(list) {
    for (const t of list) { const mine = S.topics.find((x) => x.id === t.id); if (mine && mine !== t) { addTo(t.items, mine.items); t.items = trim(t.items); } }
    S.topics = list;
    if (S.topic && S.topic.id !== FEED) S.topic = list.find((t) => t.id === S.topic.id) || S.topic;
  }
  /** Reads, changes and writes the topic list, so another tab's topics survive. */
  async function changeTopics(fn) {
    const got = (await store.get("topics")).topics || [];
    adopt(got);
    fn(got);
    if (got.length > 24) got.splice(24);
    await store.set({ topics: got });
  }
  function addTo(list, records) {
    const have = new Set(list.map((r) => r.key));
    const fresh = records.filter((r) => !have.has(r.key));
    list.push(...fresh);
    return fresh.length;
  }

  // ---- Presses that open an X page ------------------------------------------------------------

  let leaving = false, keepTimer;
  const go = (url) => { leaving = true; clearTimeout(keepTimer); location.assign(url); };
  async function hunt(text, words) {
    text = T.clean(text);
    if (!text || paused()) return;
    const q = T.toQuery(words || text);
    await changeTopics((all) => {
      let t = all.find((x) => x.text.toLowerCase() === text.toLowerCase());
      if (!t) all.unshift((t = { id: crypto.randomUUID(), text, queries: [], items: [], at: 0 }));
      if (!t.queries.some((x) => x.q === q)) t.queries.push({ q, text: words || text });
      t.at = Date.now();
      S.topic = t;
    });
    await store.set({ mode: "hunt" });
    go(T.searchPath(q, S.sort));
  }
  async function refresh(t) {
    if (paused()) return;
    await store.set({ mode: S.mode });
    if (t.id === FEED) return go("/home");
    leaving = true;
    await changeTopics((all) => { const x = all.find((y) => y.id === t.id); if (x) { x.items = []; x.at = Date.now(); } });
    go(T.searchPath(t.queries[0].q, S.sort));
  }
  /** One press, one step further down the X page underneath. X then loads its next batch. */
  function more() {
    if (paused() || S.loading) return;
    S.loading = true; S.dry = false;
    const before = S.heard;
    document.scrollingElement.scrollTo(0, document.scrollingElement.scrollHeight);
    draw();
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (S.heard === before && Date.now() - t0 < 7000 && !paused()) return;
      clearInterval(timer);
      S.loading = false; S.dry = S.heard === before;
      draw();
    }, 250);
  }

  // ---- Videos arriving ------------------------------------------------------------------------

  let waiting = [];
  let ready = false;
  addEventListener("message", (e) => {
    if (e.source !== window || e.data?.from !== "ultrafeed-reader") return;
    if (!ready) waiting.push(e.data); else hear(e.data);
  });
  const okUrl = (u, h) => { try { const x = new URL(u); return x.protocol === "https:" && x.hostname === h; } catch { return false; } };
  /** The page could send anything, so each record is checked before it's kept. */
  function check(r) {
    if (!r || !/^\d{1,25}$/.test(r.id) || !/^[\w:-]{1,60}$/.test(r.mediaId) || !Array.isArray(r.mp4)) return null;
    const n = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
    const mp4 = r.mp4.filter((v) => okUrl(v?.url, "video.twimg.com")).slice(0, 8).map((v) => ({ url: v.url, bitrate: n(v.bitrate), w: n(v.w), h: n(v.h) }));
    const hls = okUrl(r.hls, "video.twimg.com") ? r.hls : "";
    if (!mp4.length && !hls) return null;
    const strs = (a, k) => (Array.isArray(a) ? a.slice(0, k).map((x) => String(x).slice(0, 300)) : []);
    return { key: r.id + ":" + r.mediaId, id: r.id, mediaId: r.mediaId, kind: r.kind === "gif" ? "gif" : "video", handle: /^\w{1,15}$/.test(r.handle) ? r.handle : "", name: String(r.name || "").slice(0, 80), text: String(r.text || "").slice(0, 600), tags: strs(r.tags, 12), links: strs(r.links, 6), at: n(r.at), poster: okUrl(r.poster, "pbs.twimg.com") ? r.poster : "", ms: n(r.ms), w: n(r.w) || 16, h: n(r.h) || 9, mp4, hls, locked: r.locked === true };
  }
  function hear(m) {
    if (m.kind === "answer") { S.answered = true; S.unread = false; return draw(); }
    if (m.kind === "slow-down") {
      const until = Number(m.until);
      S.pauseUntil = until > Date.now() && until < Date.now() + 36e5 ? until : Date.now() + 15 * 60000;
      store.set({ pauseUntil: S.pauseUntil });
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
      if (S.feed.items.length) store.set({ feed: S.feed });
    }, 400);
  }

  // ---- Matching -------------------------------------------------------------------------------

  let looking = false, lookAgain = false;
  async function look() {
    if (looking) { lookAgain = true; return; }
    looking = true;
    try {
      const t = S.topic || S.feed;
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

  const savedOf = (copies) => copies.map((r) => S.saved[r.mediaId]).find((s) => s && s.state !== "failed");
  async function save(r) {
    if (r.locked || !r.mp4.length || S.saved[r.mediaId]?.state === "saving") return;
    const got = await ask("save", { record: r });
    if (got?.error) toast(got.error === "none" ? "X has no MP4 for this one, only a stream." : "That didn't save. Try once more, or open the post on X.");
  }
  function saveKey(copies, small = true) {
    const r = copies.find((x) => x.mp4.length && !x.locked) || copies[0];
    const s = savedOf(copies);
    const b = el("button", { className: "key small" });
    if (!small) b.className = "key";
    if (s?.state === "done") {
      b.append(icon("check"), "Saved");
      b.title = "Show in folder";
      b.addEventListener("click", () => show(s));
    } else if (s) { b.disabled = true; b.append(el("span", { className: "spin" }), "MP4"); }
    else {
      b.append(icon("save"), "MP4");
      if (r.locked) { b.disabled = true; b.title = "The creator turned downloads off"; }
      else if (!r.mp4.length) { b.disabled = true; b.title = "X has no MP4 for this one, only a stream"; }
      else { b.setAttribute("aria-label", `Save MP4${r.handle ? " from @" + r.handle : ""}`); b.addEventListener("click", () => save(r)); }
    }
    return b;
  }
  async function show(s) {
    const got = await ask("show", { downloadId: s.downloadId });
    if (got?.error) toast("That file isn't where it was saved.");
  }

  // ---- Screen ---------------------------------------------------------------------------------

  const ui = {};
  const MODES = [["hunt", "Hunt"], ["deck", "Deck"], ["watch", "Watch"], ["saved", "Saved"]];
  function build() {
    ui.input = el("input", { type: "text", "aria-label": "Topic", autocomplete: "off", spellcheck: false, maxLength: 200, oninput: () => { if (S.mode === "saved") { S.filter = ui.input.value; draw(); } } });
    ui.form = el("form", { className: "ask", onsubmit: (e) => { e.preventDefault(); if (S.mode !== "saved") hunt(ui.input.value); } }, icon("find"), ui.input);
    ui.slide = el("i");
    ui.seg = el("div", { className: "seg", role: "group", "aria-label": "Mode" }, ui.slide, MODES.map(([id, name]) => el("button", { type: "button", "data-mode": id, onclick: () => setMode(id) }, name)));
    ui.sort = el("button", { type: "button", className: "key quiet", title: "Which posts X puts first", onclick: () => { S.sort = S.sort === "top" ? "latest" : "top"; store.set({ sort: S.sort }); const t = S.topic; if (S.mode === "hunt" && t && t.id !== FEED && !paused()) hunt(t.text, currentWords(t)); else draw(); } });
    ui.sub = el("div", { className: "sub" });
    ui.note = el("div", { className: "note", role: "status", hidden: true });
    ui.body = el("main", { className: "body" });
    ui.grid = el("div", { className: "grid" });
    ui.end = el("div", { className: "end" });
    app.append(
      el("div", { className: "bar" }, el("span", { className: "name" }, "Ultrafeed"), ui.form, ui.seg, ui.sort, el("span", { className: "grow" }), el("button", { type: "button", className: "key quiet", title: "Alt+U", onclick: () => setPlain(true) }, "Plain X")),
      ui.sub, ui.note, ui.body,
    );
    app.addEventListener("wheel", (e) => { if (!e.composedPath().some((n) => n instanceof Element && n !== app && n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY))) e.preventDefault(); }, { passive: false });
  }
  const currentWords = (t) => t.queries.find((x) => x.q === T.queryOf(path()))?.text || t.queries[0].text;

  function setMode(mode) {
    if (mode === "watch") openWatch(0);
    S.mode = mode; S.filter = "";
    store.set({ mode });
    ui.input.value = mode === "saved" ? "" : S.topic && S.topic.id !== FEED ? S.topic.text : "";
    draw();
  }
  function setPlain(on) {
    S.plain = on;
    store.set({ plain: on });
    if (!on && !T.covers(path())) return location.assign("/home");
    place();
  }

  const clips = new Map();
  /** One tile per video. Kept between draws so a playing one isn't interrupted. */
  function clip(copies, scope = "") {
    const r = copies[0];
    const id = scope + r.key;
    let c = clips.get(id);
    if (!c) {
      const screen = el("div", { className: "screen" });
      const go = el("button", { className: "go", type: "button", "aria-label": `Play video${r.handle ? " from @" + r.handle : ""}` }, el("span", {}, icon("play")));
      go.addEventListener("click", () => play(screen, r));
      if (r.poster) screen.append(el("img", { src: r.poster + "?name=small", alt: "", loading: "lazy" }));
      screen.append(go, el("div", { className: "who" }, el("a", { href: postUrl(r), target: "_blank", rel: "noopener" }, r.handle ? "@" + r.handle : "Open post")));
      if (r.ms) screen.append(el("span", { className: "tag" }, clock(r.ms)));
      c = { node: el("article", { className: "clip" }, screen, el("div", { className: "foot" }), el("ul", { className: "others", hidden: true })), open: false, sig: "" };
      clips.set(id, c);
    }
    const sig = JSON.stringify([copies.map((x) => [x.key, S.saved[x.mediaId]?.state]), c.open]);
    if (sig !== c.sig) {
      c.sig = sig;
      const [, foot, others] = c.node.children;
      foot.replaceChildren(
        copies.length > 1 ? el("button", { className: "link grow", type: "button", "aria-expanded": String(c.open), onclick: () => { c.open = !c.open; draw(); } }, `${copies.length} copies · best one shown`) : el("span", { className: "grow" }),
        saveKey(copies),
      );
      others.hidden = !c.open;
      others.replaceChildren(...(c.open ? copies.map((x) => el("li", {}, el("a", { href: postUrl(x), target: "_blank", rel: "noopener" }, x.handle ? "@" + x.handle : "Post"), el("span", { className: "dim" }, `${Math.min(x.w, x.h)}p · ${new Date(x.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "2-digit" })}`))) : []));
    }
    return c.node;
  }
  const postUrl = (r) => `https://x.com/${r.handle || "i"}/status/${r.id}`;
  function play(screen, r) {
    for (const v of shade.querySelectorAll("video")) v.pause();
    if (!r.mp4.length) return open(postUrl(r), "_blank", "noopener");
    const v = el("video", { src: r.mp4[0].url, controls: true, playsInline: true, loop: true, autoplay: true, poster: r.poster });
    v.addEventListener("error", () => { v.remove(); screen.classList.remove("playing"); toast("X didn't send that video. The post may be gone."); });
    screen.append(v);
    screen.classList.add("playing");
    v.focus();
  }

  let grouped = { sig: "", out: [] };
  function groupsOf(t) {
    const sig = t.id + "|" + t.items.map((r) => r.key + (S.prints[r.mediaId] ? (S.prints[r.mediaId].frames ? 2 : 1) : 0)).join();
    if (t === (S.topic || S.feed)) {
      if (grouped.sig !== sig) grouped = { sig, out: M.group(t.items, S.prints, t.text) };
      return grouped.out;
    }
    return M.group(t.items, S.prints, t.text);
  }
  const flat = (t) => groupsOf(t).flatMap((m) => m.copies);

  let queued = false;
  function draw() {
    if (queued || !covering) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; if (covering) paint(); });
  }
  function paint() {
    const t = S.topic || S.feed;
    for (const b of ui.seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.mode === S.mode));
    const on = ui.seg.querySelector(`[data-mode=${S.mode}]`);
    ui.slide.style.cssText = `width:${on.offsetWidth}px;transform:translateX(${on.offsetLeft}px)`;
    ui.input.placeholder = S.mode === "saved" ? "Search saved videos" : "Topic or @name";
    ui.sort.textContent = S.sort === "top" ? "Top first" : "Newest first";
    ui.sort.hidden = S.mode === "saved" || S.mode === "watch";
    ui.body.className = "body is-" + S.mode;
    paintNote();
    paintSub(t);
    ({ hunt: paintHunt, deck: paintDeck, watch: paintWatch, saved: paintSaved })[S.mode](t);
  }
  function paintNote() {
    let kids = null;
    if (paused()) kids = [el("p", {}, `X asked for a pause. Searching is back at ${new Date(S.pauseUntil).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}. Everything here still plays and saves.`)];
    else if (S.unread) kids = [el("p", {}, "Ultrafeed can't read this page. X may have changed something, or you may be signed out."), el("button", { className: "key small", onclick: () => setPlain(true) }, "Open plain X"), el("button", { className: "key small quiet", onclick: report }, "Copy a report")];
    const sig = kids ? kids[0].textContent : "";
    if (ui.note.dataset.sig === sig) return;
    ui.note.dataset.sig = sig;
    ui.note.hidden = !kids;
    ui.note.replaceChildren(...(kids || []));
  }
  function paintSub(t) {
    const kids = [];
    if (S.mode === "hunt" && t.id !== FEED) {
      const tries = M.alsoTry(t.items, t.text, t.queries.map((x) => x.text));
      if (tries.length) kids.push(el("span", { className: "label" }, "Also try"), ...tries.map((w) => el("button", { className: "key small", disabled: paused(), onclick: () => hunt(t.text, w) }, w)));
    }
    if (S.comparing) kids.push(el("span", { className: "label" }, "Comparing clips"));
    const sig = kids.map((k) => k.textContent + k.disabled).join("|") + S.mode;
    if (ui.sub.dataset.sig === sig) return;
    ui.sub.dataset.sig = sig;
    ui.sub.hidden = S.mode !== "hunt" || !kids.length;
    ui.sub.replaceChildren(...kids);
  }
  function empty(title, line, ...row) {
    return el("div", { className: "empty" }, el("h1", {}, title), el("p", {}, line), row.length ? el("div", { className: "row" }, row) : null);
  }
  function paintHunt(t) {
    const live = t.id === FEED ? T.isHome(path()) : t.queries.some((x) => x.q === T.queryOf(path()));
    if (!t.items.length) {
      const wait = live && !S.answered && !S.unread;
      return arrange(ui.body, [wait ? empty("Finding videos", t.id === FEED ? "Reading your feed." : `Looking for ${t.text}.`)
        : t.id === FEED ? empty("What do you want to watch?", "Type a topic above. Every video shows once, with its copies tucked behind it.")
          : empty("No videos for that yet", "Try fewer words, or switch between Top first and Newest first.")]);
    }
    arrange(ui.grid, groupsOf(t).map((m) => {
      if (m.copies.length === 1) return clip(m.copies[0]);
      const id = "moment:" + m.copies[0][0].key;
      let c = clips.get(id);
      if (!c) { const grid = el("div", { className: "grid" }), n = el("span", { className: "dim" }); clips.set(id, (c = { grid, n, node: el("section", { className: "moment" }, el("header", {}, el("h2", {}, "Same moment"), n), grid) })); }
      c.n.textContent = plural(m.copies.length, "clip");
      arrange(c.grid, m.copies.map((x) => clip(x)));
      return c.node;
    }));
    ui.end.replaceChildren(...(live ? [el("button", { className: "key", disabled: paused() || S.loading, onclick: more }, S.loading ? el("span", { className: "spin" }) : null, "More"), S.dry ? el("span", { className: "dim" }, "X has nothing more for this.") : null].filter(Boolean)
      : t.id === FEED ? [] : [el("button", { className: "key", disabled: paused(), onclick: () => refresh(t) }, icon("again"), "Search again")]));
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
        const name = el("button", { className: "link", type: "button", onclick: () => { S.topic = c.t.id === FEED ? null : c.t; setMode("hunt"); } }, el("h2", {}, t.text));
        cols.set(t.id, (c = { when, box, again, node: el("section", { className: "col", "aria-label": t.text }, el("header", {}, el("div", {}, name, el("br"), when), again, t.id === FEED ? null : el("button", { className: "key round quiet", title: "Remove", "aria-label": `Remove ${t.text}`, onclick: () => remove(c.t) }, icon("x"))), box) }));
      }
      c.t = t;
      c.when.textContent = t.at ? `Checked ${ago(t.at)}` : "Not checked yet";
      c.again.disabled = paused();
      const sets = flat(t).slice(0, 40);
      arrange(c.box, sets.length ? sets.map((x) => clip(x, t.id)) : [c.none ||= el("span", { className: "dim" }, "Refresh to fill this column.")]);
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

  function openWatch(at) {
    S.watchList = (S.mode === "saved" ? Object.values(S.saved).sort((a, b) => b.at - a.at).map((s) => s.record) : flat(S.topic || S.feed).map((c) => c[0])).filter((r) => r.mp4.length);
    S.watchAt = at;
    ui.watchKey = "";
  }
  function watchStep(d) {
    const n = S.watchAt + d;
    if (n < 0 || n >= S.watchList.length) return;
    S.watchAt = n;
    draw();
  }
  function paintWatch() {
    if (!S.watchList.length) openWatch(0);
    const r = S.watchList[S.watchAt];
    if (!r) return arrange(ui.body, [el("div", { className: "watch" }, empty("Nothing to watch yet", "Hunt a topic first. Its videos play here one at a time."))]);
    const key = r.key + S.saved[r.mediaId]?.state;
    if (ui.watchKey === key && ui.watch?.isConnected) return;
    if (!ui.watch || ui.watchFor !== r.key || !ui.watch.isConnected) {
      ui.watchFor = r.key;
      ui.watchInfo = el("div", { className: "info" });
      const v = el("video", { src: r.mp4[0].url, controls: true, autoplay: true, loop: true, playsInline: true, poster: r.poster });
      ui.watch = el("div", { className: "watch" }, v, ui.watchInfo,
        el("nav", { "aria-label": "Videos" }, el("button", { className: "key round", "aria-label": "Previous video", disabled: S.watchAt === 0, onclick: () => watchStep(-1) }, icon("up")), el("button", { className: "key round", "aria-label": "Next video", disabled: S.watchAt === S.watchList.length - 1, onclick: () => watchStep(1) }, icon("down"))));
      arrange(ui.body, [ui.watch]);
    }
    ui.watchKey = key;
    ui.watchInfo.replaceChildren(el("span", {}, `${S.watchAt + 1} of ${S.watchList.length}`), el("a", { href: postUrl(r), target: "_blank", rel: "noopener" }, r.handle ? "@" + r.handle : "Open post"), saveKey([r]));
  }

  function paintSaved() {
    const f = S.filter.toLowerCase();
    const list = Object.values(S.saved).filter((s) => s.state !== "failed").sort((a, b) => b.at - a.at).filter((s) => !f || (s.record.text + " @" + s.record.handle + " " + s.record.tags.join(" ")).toLowerCase().includes(f));
    if (!list.length) return arrange(ui.body, [f ? empty("Nothing saved matches that", "Search looks at the post's words and its @name.") : empty("Nothing saved yet", "Press MP4 on any video. It lands in Downloads › Ultrafeed and shows up here.")]);
    ui.savedGrid ||= el("div", { className: "grid" });
    arrange(ui.savedGrid, list.map((s) => clip([s.record], "saved")));
    arrange(ui.body, [ui.savedGrid]);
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
      ultrafeed: chrome.runtime.getManifest().version, browser: navigator.userAgent, page: location.pathname,
      newApp: d.documentElement.getAttribute("data-app-version") || false, react: Object.keys(d).some((k) => k.startsWith("__react")) || !!d.getElementById("react-root"),
      posts: d.querySelectorAll("article").length, players: d.querySelectorAll("video").length, answered: S.answered, videosRead: S.heard,
    };
    navigator.clipboard.writeText(JSON.stringify(lines, null, 2)).then(() => toast("Report copied."), () => toast("Your browser blocked the copy."));
  }

  // ---- Start ----------------------------------------------------------------------------------

  let last = "";
  let arrived = 0;
  /** Decides, for the page X is on now, whether to cover it and what to show. */
  function place() {
    const p = path();
    if (p !== last) {
      last = p; arrived = Date.now(); S.answered = false; S.unread = false; S.dry = false;
      const q = T.queryOf(p);
      if (q) {
        let t = S.topics.find((x) => x.queries.some((y) => y.q === q));
        // A search opened from a link or typed in plain X becomes a topic only while Ultrafeed is showing.
        if (!t && !S.plain) { t = { id: crypto.randomUUID(), text: T.clean(q.replace(/\s*filter:native_video/g, "")) || q, queries: [{ q, text: q }], items: [], at: Date.now() }; S.topics.unshift(t); changeTopics((all) => { if (!all.some((x) => x.id === t.id)) all.unshift(t); }); }
        S.topic = t || null;
      } else S.topic = null;
      if (S.mode === "watch" || S.mode === "saved") S.mode = "hunt";
      ui.input.value = S.topic ? S.topic.text : "";
    }
    const on = !S.plain && T.covers(p);
    if (on !== covering || !shade.childNodes.length) cover(on);
    draw();
  }

  async function start() {
    const got = await store.get(["mode", "plain", "sort", "closer", "pauseUntil", "topics", "feed", "prints", "saved"]);
    for (const k of Object.keys(got)) S[k] = got[k];
    build();
    ready = true;
    // The feed column shows what's in the feed now, not last week's.
    if (T.isHome(path())) S.feed = { ...S.feed, items: [] };
    place();
    for (const m of waiting.splice(0)) hear(m);
    setInterval(() => {
      if (path() !== last) place();
      if (covering && !S.answered && !S.unread && Date.now() - arrived > 15000) { S.unread = true; draw(); }
      if (S.pauseUntil && !paused()) { S.pauseUntil = 0; draw(); }
    }, 400);
    look();
  }

  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== "local") return;
    if (c.saved) S.saved = c.saved.newValue || {};
    if (c.pauseUntil) S.pauseUntil = c.pauseUntil.newValue || 0;
    if (c.topics && !leaving) adopt(c.topics.newValue || []);
    draw();
  });
  chrome.runtime.onMessage.addListener((m) => { if (m?.toggle) setPlain(covering); });

  mount();
  // Cover first, read settings second, so X's own page never flashes. The bare address waits for X to say where it leads.
  if (T.covers(path())) cover(true);
  start().catch((e) => { console.error("Ultrafeed stopped:", e); covering = false; document.body && (document.body.inert = false); shade.replaceChildren(); });
})();
