// Runs inside the signed-in Instagram and TikTok pages, before their own scripts. It listens to what the
// page already loads and passes the posts on. It sends no requests of its own and presses nothing.
(function () {
  "use strict";
  const parse = globalThis.__uf, port = globalThis.ufPort;
  delete globalThis.__uf; delete globalThis.ufPort;
  if (!parse || !port || window.top !== window) return;
  const ig = /instagram\.com$/.test(location.hostname);
  const DATA = ig ? /^\/(?:graphql|api)\// : /^\/api\//;
  const POSTS = ig ? /"(?:video_versions|image_versions2)"/ : /"(?:playAddr|imagePost)"/;
  const say = (m) => port.postMessage(JSON.stringify({ page: location.pathname + location.search, ...m }));
  const sent = new Set();
  function read(text) {
    if (!text || !POSTS.test(text)) return;
    const items = parse.jsonIn(text).flatMap(parse.itemsIn).filter((r) => !sent.has(r.key));
    if (!items.length) return;
    for (const r of items) sent.add(r.key);
    say({ kind: "items", items, post: parse.postAt(location.pathname) });
  }
  const ours = (url) => { try { const u = new URL(url, location.href); return u.origin === location.origin && DATA.test(u.pathname); } catch { return false; } };
  const slow = (wait) => say({ kind: "slow", wait: Number(wait) || 0 });

  const realFetch = window.fetch;
  window.fetch = function (...args) {
    const p = realFetch.apply(this, args);
    p.then((res) => {
      if (!ours(res.url)) return;
      if (res.status === 429) slow(res.headers.get("retry-after"));
      else if (res.ok) res.clone().text().then(read).catch(() => {});
    }).catch(() => {});
    return p;
  };
  const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send, urls = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url, ...rest) { urls.set(this, String(url)); return open.call(this, method, url, ...rest); };
  XMLHttpRequest.prototype.send = function (...args) {
    if (ours(urls.get(this) || "")) this.addEventListener("load", () => {
      try {
        if (this.status === 429) slow(this.getResponseHeader("retry-after"));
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
