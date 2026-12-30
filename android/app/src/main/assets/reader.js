// Runs inside the signed-in Instagram, TikTok and X pages, before their own scripts. It listens to what the
// page already loads and passes the posts on. It sends no requests of its own and presses nothing.
(function () {
  "use strict";
  const parse = globalThis.__uf, port = globalThis.ufPort;
  delete globalThis.__uf; delete globalThis.__ufParse; delete globalThis.ufPort;
  if (!parse || !port || window.top !== window) return;
  const ig = /instagram\.com$/.test(location.hostname);
  const x = /(^|\.)x\.com$/.test(location.hostname);
  const DATA = x ? /^\/(?:i\/api|graphql)\// : ig ? /^\/(?:graphql|api)\// : /^\/api\//;
  const POSTS = x ? /"video_info"/ : ig ? /"(?:video_versions|image_versions2)"/ : /"(?:playAddr|imagePost)"/;
  const say = (m) => port.postMessage(JSON.stringify({ page: location.pathname + location.search, ...m }));
  const sent = new Set();
  function read(text) {
    if (!text || !POSTS.test(text)) return;
    pass(parse.jsonIn(text).flatMap(x ? parse.xIn : parse.itemsIn));
  }
  function pass(all) {
    const items = all.filter((r) => !sent.has(r.key));
    if (!items.length) return;
    for (const r of items) sent.add(r.key);
    say({ kind: "items", items, post: parse.postAt(location.pathname) });
  }
  const ours = (url) => { try { const u = new URL(url, location.href); return (u.origin === location.origin || (x && u.origin === "https://api.x.com")) && DATA.test(u.pathname); } catch { return false; } };
  // X gives the moment its limit ends, the others how long to wait.
  const slow = (get) => say({ kind: "slow", wait: Math.max(0, x ? (Number(get("x-rate-limit-reset")) || 0) - Date.now() / 1000 : Number(get("retry-after")) || 0) });

  const realFetch = window.fetch;
  window.fetch = function (...args) {
    const p = realFetch.apply(this, args);
    p.then((res) => {
      if (!ours(res.url)) return;
      if (res.status === 429) slow((h) => res.headers.get(h));
      else if (res.ok) res.clone().text().then(read).catch(() => {});
    }).catch(() => {});
    return p;
  };
  const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send, urls = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url, ...rest) { urls.set(this, String(url)); return open.call(this, method, url, ...rest); };
  XMLHttpRequest.prototype.send = function (...args) {
    if (ours(urls.get(this) || "")) this.addEventListener("load", () => {
      try {
        if (this.status === 429) slow((h) => this.getResponseHeader(h));
        else if (this.status === 200) read(this.responseType === "json" ? JSON.stringify(this.response) : !this.responseType || this.responseType === "text" ? this.responseText : "");
      } catch { /* a page error must never come from here */ }
    });
    return send.apply(this, args);
  };

  // The first posts are written into the page itself.
  const done = new WeakSet();
  function scripts() {
    for (const s of document.querySelectorAll('script[type="application/json"]')) {
      if (done.has(s) || (document.readyState === "loading" && !s.nextSibling)) continue;
      done.add(s); read(s.textContent);
    }
  }
  let n = 0;
  const timer = setInterval(() => { scripts(); if (++n > 40) clearInterval(timer); }, 250);
  document.addEventListener("DOMContentLoaded", scripts);

  // X's rewritten app draws its first posts from a store inside the page, so there's no answer to listen to.
  function findStore() {
    for (const el of [document, document.documentElement, document.body, document.querySelector("main"), document.querySelector("article")]) {
      const key = el && Object.keys(el).find((k) => /^__react(Container|Fiber)\$/.test(k));
      if (!key) continue;
      let top = el[key];
      while (top?.return) top = top.return;
      const queue = [top?.stateNode?.current || top], seen = new Set();
      while (queue.length && seen.size < 4000) {
        const f = queue.shift();
        if (!f || seen.has(f)) continue;
        seen.add(f);
        const p = f.memoizedProps;
        if (p && typeof p === "object") for (const c of [p.environment, p.value?.environment, p.value, p.router?.options?.context?.relayEnvironment, p.value?.options?.context?.relayEnvironment]) if (typeof c?.getStore === "function") return c;
        queue.push(f.child, f.sibling);
      }
    }
    return null;
  }
  if (x) {
    let env = null, size = -1, tries = 0;
    const look = setInterval(() => {
      try {
        const source = document.documentElement?.hasAttribute("data-app-version") && (env ||= findStore())?.getStore()?.getSource();
        if (!source) { if (++tries > 40) clearInterval(look); return; }
        const now = typeof source.size === "function" ? source.size() : source.getRecordIDs().length;
        if (now === size) return;
        size = now;
        pass(parse.xInStore(source, new Set([...sent].map((k) => k.slice(2)))));
      } catch { env = null; if (++tries > 40) clearInterval(look); }
    }, 700);
  }

  // Behind the feed the page stays silent. The app sets `shown` while the page itself is on screen.
  const state = { shown: false };
  document.addEventListener("play", (e) => { if (!state.shown) { e.target.muted = true; e.target.pause(); } }, true);

  function scroller() {
    const d = document.scrollingElement || document.documentElement;
    if (d.scrollHeight > d.clientHeight + 80 && getComputedStyle(d).overflowY !== "hidden") return d;
    let best = d, area = 0;
    for (const e of document.querySelectorAll("main,div,section,ul")) {
      if (e.scrollHeight < e.clientHeight + 80 || e.clientHeight < innerHeight * 0.5) continue;
      const size = e.clientHeight * e.clientWidth;
      if (size > area && /auto|scroll/.test(getComputedStyle(e).overflowY)) { best = e; area = size; }
    }
    return best;
  }
  /** One step down the page, asked for by the app as you near the end of what it has. */
  Object.defineProperty(window, "__ufStep", { value: () => { const s = scroller(); s.scrollTop = s.scrollHeight; } });
  Object.defineProperty(window, "__ufShown", { value: (on) => { state.shown = !!on; } });
})();
