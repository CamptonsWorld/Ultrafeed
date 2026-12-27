// Runs inside Pinterest's page. Listens to what Pinterest already loads and passes on the videos in it.
// It never asks Pinterest for anything: no requests, no clicks, no scrolling.
(function () {
  "use strict";
  const parse = globalThis.__ufPins;
  delete globalThis.__ufPins;
  // The same address family holds business, ads and help pages. Those are left alone.
  if (!parse || window.top !== window || !/^(?:www|[a-z]{2})\.pinterest\./.test(location.hostname)) return;

  const sent = new Set();
  const page = () => location.pathname + location.search;
  const send = (msg) => window.postMessage({ from: "ultrafeed-reader", ...msg }, location.origin);
  const hasVideo = (t) => /pinimg\.com\\?\/videos\\?\//.test(t);
  function pass(records, where) {
    const fresh = records.filter((r) => !sent.has(r.key));
    if (!fresh.length) return;
    for (const r of fresh) sent.add(r.key);
    send({ kind: "videos", page: where, records: fresh });
  }
  const FEED = /\/resource\/(?:UserHomefeed|BaseSearch|[A-Za-z]*(?:Homefeed|Search|Feed)[A-Za-z]*)Resource\/|graphql/i;
  // Typing in Pinterest's search box asks for suggestions, which aren't an answer to the search.
  const NOT = /Typeahead|Autocomplete|Bubble|Guide|Notification|Badge/i;
  const ours = (url) => { try { const u = new URL(url, location.href); return u.origin === location.origin && /^\/(resource|_\/graphql|_graphql|graphql)/.test(u.pathname) ? u.pathname : ""; } catch { return ""; } };

  function onAnswer(path, status, wait, text, where) {
    const feed = FEED.test(path) && !NOT.test(path);
    if (status === 429) return send({ kind: "slow-down", until: Number(wait) > 0 ? Date.now() + Number(wait) * 1000 : 0 });
    if (status !== 200 || !text) return;
    // An answer about the feed counts only if it holds Pins, since many small ones share the address.
    if (feed && /pinimg\.com/.test(text)) send({ kind: "answer" });
    if (!NOT.test(path) && hasVideo(text)) for (const j of parse.jsonIn(text)) pass(parse.pinsIn(j), where);
  }

  const realFetch = window.fetch;
  window.fetch = function (...args) {
    const where = page();
    const p = realFetch.apply(this, args);
    p.then((res) => {
      const path = ours(res.url);
      if (!path) return;
      const wait = res.headers.get("retry-after");
      if (res.status !== 200) return onAnswer(path, res.status, wait, "", where);
      res.clone().text().then((t) => onAnswer(path, 200, wait, t, where)).catch(() => {});
    }).catch(() => {});
    return p;
  };
  const open = XMLHttpRequest.prototype.open, sendXhr = XMLHttpRequest.prototype.send;
  const urls = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url, ...rest) { urls.set(this, String(url)); return open.call(this, method, url, ...rest); };
  XMLHttpRequest.prototype.send = function (...args) {
    const path = ours(urls.get(this) || "");
    if (path) {
      const where = page();
      this.addEventListener("load", () => {
        try {
          const text = this.responseType === "" || this.responseType === "text" ? this.responseText : this.responseType === "json" ? JSON.stringify(this.response) : "";
          onAnswer(path, this.status, this.status === 429 ? this.getResponseHeader("retry-after") : 0, text, where);
        } catch { /* a page error must never come from here */ }
      });
    }
    return sendXhr.apply(this, args);
  };

  // The first Pins are written into the page itself, in script tags.
  const done = new WeakSet();
  const first = page();
  function scripts() {
    if (page() !== first) return;
    for (const s of document.scripts) {
      if (done.has(s) || s.src) continue;
      // While the page is still arriving, the last script may be only half here.
      if (document.readyState === "loading" && !s.nextSibling) continue;
      done.add(s);
      const text = s.textContent;
      if (!/pinimg\.com/.test(text)) continue;
      if (hasVideo(text)) for (const j of parse.jsonIn(text)) { try { pass(parse.pinsIn(j), first); } catch { /* not Pins */ } }
      if (/"(?:grid_title|gridTitle|pinner)"/.test(text)) send({ kind: "answer" });
    }
  }
  let n = 0;
  const timer = setInterval(() => { scripts(); if (++n > 60) clearInterval(timer); }, 250);
  document.addEventListener("DOMContentLoaded", scripts);
})();
