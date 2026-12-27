// Clean Facebook: Messenger, and a feed of only the friends, pages and groups you follow.
// It hides parts of the page Facebook already sent. It never clicks, scrolls, or asks Facebook for more.
(function () {
  "use strict";
  if (window.top !== window) return;
  const KEY = "plain:facebook";
  // Facebook's own Feeds page: newest first, only what you follow.
  const FEED = "/?filter=all&sk=h_chr", CHATS = "/messages/";
  const root = document.documentElement;
  let plain = true, peek = false, last = "";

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
      if (!n.childElementCount && n.textContent.length < 60 && SUGGESTED.test(clean(n.textContent)) && framing(n, unit)) return true;
    }
    // A shelf of reels or stories. A friend's own post links to one of them at most.
    const shelf = (kind) => new Set([...unit.querySelectorAll(`a[href*="/${kind}/"]`)].filter((a) => framing(a, unit)).map((a) => a.pathname)).size > 2;
    return shelf("reel") || (!unit.querySelector(WORDS) && shelf("stories"));
  }

  /** Facebook puts Follow or Join beside a name only when you don't follow it. A shared post's own header doesn't count. */
  function isUnfollowed(unit) {
    const head = [...unit.querySelectorAll(HEADER)].find((h) => framing(h, unit));
    if (!head) return false;
    const want = head.querySelector("a[href*='/groups/']") ? JOIN : UNFOLLOWED;
    return [...head.querySelectorAll("[role=button], button")].some((b) => want.test(clean(b.textContent)));
  }

  const why = (unit) => (isAd(unit) ? "ad" : isSuggested(unit) ? "suggested" : isUnfollowed(unit) ? "not followed" : "");

  const read = new WeakMap();
  function sweep() {
    if (!isHome()) return 0;
    let n = 0;
    for (const unit of units()) {
      const now = unit.textContent + unit.querySelectorAll("a").length;
      if (read.get(unit) !== now) {
        // Facebook reuses a post's box for the next post, so each change is judged afresh, and shown while it's measured.
        unit.removeAttribute("data-uf-hidden");
        const reason = why(unit);
        if (reason) unit.setAttribute("data-uf-hidden", reason);
        read.set(unit, now);
      }
      if (unit.hasAttribute("data-uf-hidden")) n++;
    }
    return n;
  }

  // ---- The switch at the top ----------------------------------------------------------------------

  const host = document.createElement("ultra-face");
  const shade = host.attachShadow({ mode: "closed" });
  // The Lens look, as in src/app/style.js. It follows Facebook's light or dark setting, since it sits on Facebook's bar.
  shade.innerHTML = `<style>
:host{all:initial;--key:#fff;--well:#ececf0;--fg:#18181b;--dim:#5b5b64;--line:rgb(0 0 0/.12);--fill:#18181b;--on:#fafafa;position:fixed;z-index:9999;top:9px;left:50%;transform:translateX(-50%)}
:host([dark]){--key:#1b1b1f;--well:#050506;--fg:#fafafa;--dim:#a1a1aa;--line:rgb(255 255 255/.16);--fill:#fafafa;--on:#09090b}
:host([hidden]),[hidden]{display:none!important}
div{display:flex;gap:4px;align-items:center;padding:3px;border:1px solid var(--line);border-radius:19px;background:var(--well);font:600 13px/1 "Arial Rounded MT Bold","Segoe UI Variable",system-ui,sans-serif}
a,button{all:unset;box-sizing:border-box;height:30px;padding:0 14px;border-radius:15px;display:flex;align-items:center;color:var(--fg);cursor:pointer;white-space:nowrap}
a:hover,button:hover{background:var(--key)}
a[aria-current=page],button[aria-pressed=true]{background:var(--fill);color:var(--on)}
button{color:var(--dim);font-size:12px;padding:0 10px}
:focus-visible{outline:2px solid var(--fg);outline-offset:1px}
@media (max-width:900px){:host{top:auto;bottom:14px}}
</style><div><a id="feed" href="${FEED}">Feed</a><a id="chats" href="${CHATS}">Messenger</a><button id="peek"></button><button id="plain"></button></div>`;
  const at = (id) => shade.getElementById(id);
  at("peek").onclick = () => { peek = !peek; paint(); };
  at("plain").onclick = () => setPlain(!plain);

  function paint() {
    const n = plain ? 0 : sweep();
    root.classList.toggle("uf-fb", !plain);
    root.classList.toggle("uf-fb-feed", !plain && isHome());
    root.classList.toggle("uf-fb-peek", !plain && peek);
    // No bar on a sign-in page or over a full-window photo, story or reel.
    host.hidden = !document.querySelector("[role=banner]") || /^\/(photo|stories|reel|watch|login|checkpoint)/.test(location.pathname);
    host.toggleAttribute("dark", root.classList.contains("__fb-dark-mode"));
    for (const id of ["feed", "chats"]) at(id).hidden = plain;
    at("feed").toggleAttribute("aria-current", false); at("chats").toggleAttribute("aria-current", false);
    if (isHome()) at("feed").setAttribute("aria-current", "page");
    if (isChats()) at("chats").setAttribute("aria-current", "page");
    at("peek").hidden = !n;
    at("peek").textContent = peek ? `Hide ${n}` : `${n} hidden`;
    at("peek").title = peek ? "Hide these posts again" : "Show the posts that were left out";
    at("peek").setAttribute("aria-pressed", String(peek));
    at("plain").textContent = plain ? "Clean Facebook" : "Plain";
    at("plain").title = plain ? "Only Messenger and what you follow" : "Show Facebook as it normally is";
    if (!host.isConnected && document.body) root.append(host);
  }

  // ---- Keeping up with the page -------------------------------------------------------------------

  /** Facebook's home page mixes in suggestions; its Feeds page doesn't. Goes there, and gives up if Facebook keeps sending it back. */
  function toFeed() {
    if (plain || !isHome() || /[?&]sk=/.test(location.search)) return false;
    let went = [];
    try { went = JSON.parse(sessionStorage.getItem("uf-went") || "[]").filter((t) => Date.now() - t < 30000); } catch { /* start again */ }
    if (went.length >= 3) return false;
    try { sessionStorage.setItem("uf-went", JSON.stringify([...went, Date.now()])); } catch { return false; }
    location.replace(FEED);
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

  function setPlain(on) {
    plain = on;
    chrome.storage.local.set({ [KEY]: on });
    last = "";
    check();
  }

  chrome.runtime.onMessage.addListener((m, _from, reply) => {
    if (m?.toggle) { setPlain(!plain); reply({ ok: true }); }
  });
  chrome.storage.onChanged.addListener((c) => {
    if (c[KEY] && !!c[KEY].newValue !== plain) { plain = !!c[KEY].newValue; last = ""; check(); }
  });
  chrome.storage.local.get(KEY).then((s) => {
    plain = !!s[KEY];
    check();
    new MutationObserver(soon).observe(root, { childList: true, subtree: true, characterData: true });
    window.navigation?.addEventListener("navigatesuccess", soon);
    window.addEventListener("popstate", soon);
  });
})();
