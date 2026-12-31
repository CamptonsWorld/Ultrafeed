// Clean Facebook: Messenger, and a feed of only what the Filter lets through. It starts with friends and groups.
// It hides parts of the page Facebook already sent. It never clicks, scrolls, or asks Facebook for more.
(function () {
  "use strict";
  if (window.top !== window) return;
  const KEY = "plain:facebook", PICKS = "filter:facebook";
  const CHATS = "/messages/";
  const root = document.documentElement;
  // Whether this is the small chat window.
  let mini = false;
  let plain = true, peek = false, last = "";

  // What the Filter can show or hide, and how it starts.
  const FILTER = [
    ["Posts from", [["friends", "Friends", true, "Friends and people you follow"], ["groups", "Groups", true, "Groups you're in"], ["pages", "Pages", false, "Pages you follow"]]],
    ["Also show", [["suggestions", "Suggestions", false, "Posts, pages and people you don't follow"], ["reels", "Reels", false, "Rows of reels"], ["stories", "Stories", false, "Rows of stories"], ["ads", "Ads", false, "Sponsored posts"]]],
    ["Around the feed", [["menus", "Facebook's menus", false, "The top tabs, left menu and Menu button"], ["column", "Right column", false, "Contacts, birthdays and ads"]]],
  ];
  const SOURCES = FILTER[0][1].map(([id]) => id);
  const START = Object.fromEntries(FILTER.flatMap(([, list]) => list.map(([id, , on]) => [id, on])));
  let on = { ...START };

  /** Facebook's own page that comes closest. Its Feeds pages are newest first and hold only what you follow. */
  function feed() {
    if (on.suggestions || on.reels || on.stories) return "/";
    const from = SOURCES.filter((s) => on[s]);
    return `/?filter=${from.length === 1 ? from[0] : "all"}&sk=h_chr`;
  }

  const isHome = () => location.pathname === "/" || location.pathname === "/home.php";
  const isChats = () => location.pathname.startsWith("/messages");

  // ---- Which posts to leave out -------------------------------------------------------------------

  // Facebook's labels, in English only for now.
  const AD = /^sponsored$/i;
  const SUGGESTED = /^(suggested( for you| posts?| groups?| pages?| reels?)?|recommended (for you|posts?)|people you may know|(groups|pages|events) you (may|might) like|popular (across|on) facebook|reels and short videos)$/i;
  const UNFOLLOWED = /^(follow|join|join group|add friend)$/i;
  const JOIN = /^join( group)?$/i;
  const POST = "[aria-posinset], [role=article]";
  const WORDS = "[data-ad-rendering-role=story_message], [data-ad-preview=message], [data-ad-comet-preview=message], blockquote";
  const HEADER = "[data-ad-rendering-role=profile_name], h3, h4, h5";
  const clean = (s) => (s || "").replace(/[\u200b-\u200f\u2060\ufeff\u034f\u00ad]/g, "").replace(/[\s\u00a0·•]+/g, " ").trim();

  /** The feed's own posts and shelves, outermost first. Comments are articles too, but sit inside a post. */
  function units() {
    const main = document.querySelector("[role=main]");
    if (!main) return [];
    const found = [];
    for (const n of main.querySelectorAll(`${POST}, [data-virtualized]`)) {
      if (found.some((f) => f.contains(n))) continue;
      // A wrapper around several posts isn't a post.
      if (!n.hasAttribute("aria-posinset") && n.querySelector("[aria-posinset]")) continue;
      if (n.matches(":not([role=article])") && [...n.children].filter((c) => c.matches(POST)).length > 1) continue;
      found.push(n);
    }
    return found;
  }

  /** Whether part of a post is Facebook's framing, not what someone wrote, a comment, or a post inside it. */
  function framing(n, unit) {
    if (n.closest(WORDS)) return false;
    let depth = 0;
    for (let a = n.closest("[role=article]"); a && a !== unit && unit.contains(a); a = a.parentElement.closest("[role=article]")) {
      if (/^(comment|reply)\b/i.test(a.getAttribute("aria-label") || "")) return false;
      depth++;
    }
    return depth <= (unit.matches("[role=article]") ? 0 : 1);
  }

  /** Facebook scatters an ad's label over single letters, with decoys. This reads the top line as the eye does. */
  function painted(n) {
    const letters = [];
    for (const s of n.querySelectorAll("span")) {
      if (s.childElementCount || clean(s.textContent).length !== 1) continue;
      const r = s.getBoundingClientRect(), css = getComputedStyle(s);
      if (r.width && r.height && css.visibility !== "hidden" && css.opacity !== "0") letters.push({ c: clean(s.textContent), x: r.left, y: r.top });
    }
    if (letters.length < 9) return "";
    const top = Math.min(...letters.map((l) => l.y));
    return letters.filter((l) => l.y - top < 4).sort((a, b) => a.x - b.x).map((l) => l.c).join("");
  }

  const textOf = (id) => clean(document.getElementById(id)?.textContent);

  function isAd(unit) {
    for (const n of unit.querySelectorAll("a[href*='/ads/about'], [aria-label], [aria-labelledby], svg use, svg text, a, span, div")) {
      let hit = false;
      if (n.matches("a[href*='/ads/about']")) hit = true;
      else if (n.localName === "use") hit = AD.test(textOf((n.getAttribute("href") || n.getAttribute("xlink:href") || "").slice(1)));
      else {
        hit = AD.test(clean(n.getAttribute("aria-label"))) || (n.getAttribute("aria-labelledby") || "").split(/\s+/).some((id) => id && AD.test(textOf(id)));
        const t = n.textContent;
        if (!hit && t.length < 400) hit = (!n.childElementCount && AD.test(clean(t))) || (n.localName !== "div" && n.childElementCount > 0 && t.length > 8 && AD.test(painted(n)));
      }
      if (hit && framing(n, unit)) return true;
    }
    return false;
  }

  function isSuggested(unit) {
    for (const n of unit.querySelectorAll("span, h2, h3, h4, a, div")) {
      if (!n.childElementCount && n.textContent.length < 60 && SUGGESTED.test(clean(n.textContent)) && framing(n, unit)) return /reels/i.test(n.textContent) ? "reels" : "suggestions";
    }
    // A shelf of reels or stories. A friend's own post links to one of them at most.
    const shelf = (kind) => new Set([...unit.querySelectorAll(`a[href*="/${kind}/"]`)].filter((a) => framing(a, unit)).map((a) => a.pathname)).size > 2;
    return shelf("reel") ? "reels" : !unit.querySelector(WORDS) && shelf("stories") ? "stories" : "";
  }

  const header = (unit) => [...unit.querySelectorAll(HEADER)].find((h) => framing(h, unit));
  const inGroup = (head) => !!head.querySelector("a[href*='/groups/']");

  /** Facebook puts Follow or Join beside a name only when you don't follow it. A shared post's own header doesn't count. */
  function isUnfollowed(head) {
    const want = inGroup(head) ? JOIN : UNFOLLOWED;
    return [...head.querySelectorAll("[role=button], button")].some((b) => want.test(clean(b.textContent)));
  }

  // Authors that Facebook's data marks as Pages, from reader.js. One it hasn't named counts as a friend, so a friend is never lost.
  const pages = new Set();
  function address(url) {
    try {
      const u = new URL(url, location.origin);
      if (!/(^|\.)facebook\.com$/.test(u.hostname)) return "";
      const id = u.pathname === "/profile.php" ? u.searchParams.get("id") : /^\/people\/[^/]+\/(\d+)/.exec(u.pathname)?.[1];
      return id || u.pathname.replace(/\/+$/, "").toLowerCase();
    } catch { return ""; }
  }

  /** Which choice in the Filter a post belongs to. */
  function kind(unit) {
    if (isAd(unit)) return "ads";
    const row = isSuggested(unit);
    if (row) return row;
    const head = header(unit);
    if (!head) return "";
    if (isUnfollowed(head)) return "suggestions";
    if (inGroup(head)) return "groups";
    const by = head.querySelector("a[href]");
    return by && pages.has(address(by.href)) ? "pages" : "friends";
  }

  const read = new WeakMap();
  /** Judges each post and hides what the Filter leaves out. Returns how many were hidden, by choice. */
  function sweep() {
    const left = {};
    if (!isHome()) return left;
    for (const unit of units()) {
      const now = pages.size + ":" + unit.querySelectorAll("a").length + unit.textContent;
      let was = read.get(unit);
      if (was?.now !== now) {
        // Facebook reuses a post's box for the next post, so each change is judged afresh, and shown while it's measured.
        unit.removeAttribute("data-uf-hidden");
        read.set(unit, (was = { now, kind: kind(unit) }));
      }
      if (was.kind && !on[was.kind]) { unit.setAttribute("data-uf-hidden", was.kind); left[was.kind] = (left[was.kind] || 0) + 1; }
      else unit.removeAttribute("data-uf-hidden");
    }
    return left;
  }

  // ---- The switch at the top ----------------------------------------------------------------------

  const host = document.createElement("ultra-face");
  const shade = host.attachShadow({ mode: "open" });
  // The Lens look, as in src/app/style.js. It follows Facebook's light or dark setting, since it sits on Facebook's bar.
  shade.innerHTML = `<style>
:host{all:initial;--card:#fff;--key:#fff;--well:#ececf0;--fg:#18181b;--dim:#5b5b64;--line:rgb(0 0 0/.12);--fill:#18181b;--on:#fafafa;position:fixed;z-index:9999;top:9px;left:50%;transform:translateX(-50%)}
:host([dark]){--card:#111113;--key:#1b1b1f;--well:#050506;--fg:#fafafa;--dim:#a1a1aa;--line:rgb(255 255 255/.16);--fill:#fafafa;--on:#09090b}
:host([hidden]),[hidden]{display:none!important}
/* In the small chat window the bar takes the whole of Facebook's, and holds only the two chats. */
:host([mini][chats]){box-sizing:border-box;inset:0 0 auto;transform:none;height:56px;display:grid;place-items:center;background:var(--card);border-bottom:1px solid var(--line)}
:host([mini][chats]) .bar{border-radius:19px}
.bar,.panel{font:600 13px/1 "Arial Rounded MT Bold","Segoe UI Variable",system-ui,sans-serif;color:var(--fg);border:1px solid var(--line)}
.bar{display:flex;gap:4px;align-items:center;padding:3px;border-radius:19px;background:var(--well)}
a,button{all:unset;box-sizing:border-box;height:30px;padding:0 14px;border-radius:15px;display:flex;align-items:center;color:var(--fg);cursor:pointer;white-space:nowrap}
a:hover,button:hover{background:var(--key)}
a[aria-current=page],.panel button[aria-pressed=true]{background:var(--fill);color:var(--on)}
.bar button{padding:0 12px}.bar #plain{color:var(--dim);font-size:12px}
.bar button[aria-expanded=true]{background:var(--key)}
.panel{position:absolute;top:46px;left:50%;transform:translateX(-50%);width:min(340px,calc(100vw - 24px));box-sizing:border-box;padding:14px;border-radius:12px;background:var(--card);box-shadow:0 18px 48px rgb(0 0 0/.35);display:grid;gap:14px}
.panel h2{margin:0 0 7px;font-size:12px;font-weight:600;color:var(--dim)}
.picks{display:flex;flex-wrap:wrap;gap:6px}
.picks button{border:1px solid var(--line);background:var(--key);gap:7px}
.picks button[aria-pressed=true]{border-color:transparent}
.picks button[aria-disabled=true]{cursor:default}
.picks small{font-size:11px;color:var(--dim);font-variant-numeric:tabular-nums}
p{margin:0;font-size:12px;line-height:1.45;font-weight:500;color:var(--dim)}
.foot{display:flex;justify-content:space-between;gap:8px;border-top:1px solid var(--line);padding-top:10px}
.foot button{font-size:12px;padding:0 10px}
:focus-visible{outline:2px solid var(--fg);outline-offset:1px}
/* At the bottom it would cover the box you type in, so in Messenger it stays on top. */
@media (max-width:1100px){:host(:not([chats])){top:auto;bottom:14px}.panel{top:auto;bottom:46px}}
</style><div class="bar"><button id="videos" title="Back to your videos">Videos</button><a id="feed">Feed</a><a id="chats" href="${CHATS}">Messenger</a><button id="insta" title="Instagram messages">Instagram</button><button id="filter" aria-expanded="false" aria-controls="panel">Filter</button><button id="plain"></button></div>
<div class="panel" id="panel" role="group" aria-label="Filter" hidden></div>`;
  const at = (id) => shade.getElementById(id);
  const make = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const chips = new Map();
  for (const [title, list] of FILTER) {
    const picks = make("div", { className: "picks" });
    for (const [id, name, , hint] of list) {
      const chip = make("button", { type: "button", title: hint, onclick: () => pick(id) }, name, make("small", {}));
      chips.set(id, chip);
      picks.append(chip);
    }
    at("panel").append(make("section", {}, make("h2", {}, title), picks));
  }
  at("panel").append(
    make("p", { id: "note" }, "Suggestions, reels and stories only come with Facebook's own Home, so posts are in its order, not newest first."),
    make("div", { className: "foot" }, make("button", { id: "peek", type: "button", onclick: () => { peek = !peek; paint(); } }), make("button", { id: "reset", type: "button", onclick: () => choose({ ...START }) }, "Reset")));

  const open = (yes) => { at("panel").hidden = !yes; at("filter").setAttribute("aria-expanded", String(yes)); };
  at("filter").onclick = () => open(at("panel").hidden);
  at("plain").onclick = () => setPlain(!plain);
  at("videos").onclick = () => chrome.runtime.sendMessage({ job: "open" }).catch(() => {});
  at("insta").onclick = () => chrome.runtime.sendMessage({ job: mini ? "chat" : "inbox", id: "instagram" }).catch(() => {});
  document.addEventListener("pointerdown", (e) => { if (e.target !== host) open(false); }, true);
  shade.addEventListener("keydown", (e) => { if (e.key === "Escape" && !at("panel").hidden) { e.stopPropagation(); open(false); at("filter").focus(); } });

  const lastSource = (id) => on[id] && SOURCES.includes(id) && SOURCES.filter((s) => on[s]).length === 1;
  function pick(id) {
    // A feed from nobody would just be empty.
    if (!lastSource(id)) choose({ ...on, [id]: !on[id] });
  }
  async function choose(next) {
    on = next;
    await chrome.storage.local.set({ [PICKS]: on });
    const here = isHome() && (/[?&]sk=/.test(location.search) ? location.pathname + location.search : "/");
    if (here && here !== feed()) { try { sessionStorage.setItem("uf-filter", "open"); } catch { /* it just closes */ } location.assign(feed()); }
    else paint();
  }

  function paint() {
    const left = plain ? {} : sweep(), n = Object.values(left).reduce((a, b) => a + b, 0);
    root.dataset.ufOn = Object.keys(on).filter((k) => on[k]).join(" ");
    root.classList.toggle("uf-fb", !plain);
    root.classList.toggle("uf-fb-feed", !plain && isHome());
    root.classList.toggle("uf-dm", !plain && isChats());
    root.classList.toggle("uf-fb-peek", !plain && peek);
    // No bar on a sign-in page, which has a banner too, or over a full-window photo, story or reel.
    host.hidden = !document.querySelector("[role=banner]") || !!document.querySelector("input[name=pass]") || /^\/(photo|stories|reel|watch|login|checkpoint)/.test(location.pathname);
    host.toggleAttribute("mini", mini);
    host.toggleAttribute("chats", isChats());
    host.toggleAttribute("dark", root.classList.contains("__fb-dark-mode"));
    for (const id of ["videos", "feed", "chats", "insta", "filter"]) at(id).hidden = plain || (id === "filter" && isChats()) || (mini && isChats() && (id === "videos" || id === "feed"));
    at("plain").hidden = mini && isChats();
    if (plain || isChats()) open(false);
    at("feed").href = feed();
    at("feed").setAttribute("aria-current", isHome() ? "page" : "false");
    at("chats").setAttribute("aria-current", isChats() ? "page" : "false");
    for (const [id, chip] of chips) {
      chip.setAttribute("aria-pressed", String(on[id]));
      chip.setAttribute("aria-disabled", String(lastSource(id)));
      chip.lastChild.textContent = left[id] ? `${left[id]} hidden` : "";
      chip.lastChild.hidden = !left[id];
    }
    at("note").hidden = feed() !== "/";
    at("peek").textContent = peek ? "Hide them again" : n ? `Show the ${n} hidden` : "Nothing hidden here";
    at("peek").disabled = !n && !peek;
    at("reset").hidden = Object.keys(START).every((k) => on[k] === START[k]);
    at("plain").textContent = plain ? "Clean Facebook" : "Plain";
    at("plain").title = plain ? "Only Messenger and what you follow" : "Show Facebook as it normally is";
    if (!host.isConnected && document.body) root.append(host);
  }

  // ---- Keeping up with the page -------------------------------------------------------------------

  /** Facebook's home page mixes in suggestions; its Feeds page doesn't. Goes there, and gives up if Facebook keeps sending it back. */
  function toFeed() {
    if (plain || !isHome() || /[?&]sk=/.test(location.search) || feed() === "/") return false;
    let went = [];
    try { went = JSON.parse(sessionStorage.getItem("uf-went") || "[]").filter((t) => Date.now() - t < 30000); } catch { /* start again */ }
    if (went.length >= 3) return false;
    try { sessionStorage.setItem("uf-went", JSON.stringify([...went, Date.now()])); } catch { return false; }
    location.replace(feed());
    return true;
  }

  let due = 0;
  function check() {
    due = 0;
    if (location.href !== last) {
      last = location.href;
      if (toFeed()) return;
    }
    paint();
  }
  const soon = () => { due ||= setTimeout(check, 80); };

  function setPlain(yes) {
    plain = yes;
    chrome.storage.local.set({ [KEY]: yes });
    last = "";
    check();
  }

  chrome.runtime.onMessage.addListener((m, _from, reply) => {
    if (m?.toggle) { if (!mini) setPlain(!plain); reply({ ok: true }); }
  });
  window.addEventListener("message", (e) => {
    if (e.source !== window || e.data?.from !== "ultrafeed-pages" || !Array.isArray(e.data.pages)) return;
    for (const url of e.data.pages) { const a = typeof url === "string" && address(url); if (a) pages.add(a); }
    soon();
  });
  chrome.storage.onChanged.addListener((c) => {
    if (c[PICKS]) { on = { ...START, ...c[PICKS].newValue }; soon(); }
    if (c[KEY] && !mini && !!c[KEY].newValue !== plain) { plain = !!c[KEY].newValue; last = ""; check(); }
  });
  Promise.all([chrome.storage.local.get([KEY, PICKS]), chrome.runtime.sendMessage({ job: "small" }).catch(() => null)]).then(([s, small]) => {
    mini = !!small?.yes;
    plain = !!s[KEY] && !mini;
    on = { ...START, ...s[PICKS] };
    check();
    // A choice that needed another of Facebook's pages leaves the Filter open there.
    try { if (sessionStorage.getItem("uf-filter") && !plain) open(true); sessionStorage.removeItem("uf-filter"); } catch { /* it just closes */ }
    new MutationObserver(soon).observe(root, { childList: true, subtree: true, characterData: true });
    window.navigation?.addEventListener("navigatesuccess", soon);
    window.addEventListener("popstate", soon);
  });
})();
