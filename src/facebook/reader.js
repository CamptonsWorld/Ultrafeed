// Runs inside facebook.com's page. Facebook's data says which authors are Pages; the page itself doesn't show it.
// This listens to what Facebook already loads and passes on only those Pages' addresses. It asks for nothing.
(function () {
  "use strict";
  if (window.top !== window) return;
  const HINT = /"is_additional_profile_plus":\s*true|"__typename":\s*"Page"/;

  /** Every Page in one piece of data. The mark and the address can sit in different copies of the same author. */
  function pagesIn(data) {
    const pages = new Set(), urls = new Map(), todo = [data];
    while (todo.length) {
      const o = todo.pop();
      if (!o || typeof o !== "object") continue;
      if (typeof o.id === "string") {
        // Someone in professional mode has a Page behind them too, but isn't marked as an extra profile.
        if (o.is_additional_profile_plus === true || o.__typename === "Page") pages.add(o.id);
        for (const u of [o.url, o.profile_url]) if (typeof u === "string") (urls.get(o.id) || urls.set(o.id, new Set()).get(o.id)).add(u);
      }
      for (const v of Object.values(o)) if (v && typeof v === "object") todo.push(v);
    }
    return [...pages].flatMap((id) => ["https://www.facebook.com/profile.php?id=" + id, ...(urls.get(id) || [])]);
  }

  function take(text) {
    if (!text || !HINT.test(text)) return;
    // Later parts of an answer arrive as one JSON object per line.
    let parts = [text];
    try { JSON.parse(text); } catch { parts = text.split("\n"); }
    const found = [];
    for (const p of parts) if (HINT.test(p)) try { found.push(...pagesIn(JSON.parse(p))); } catch { /* not JSON */ }
    if (found.length) window.postMessage({ from: "ultrafeed-pages", pages: found }, location.origin);
  }
  const DATA = /\/api\/graphql/;

  const realFetch = window.fetch;
  window.fetch = function (...args) {
    const p = realFetch.apply(this, args);
    p.then((res) => { if (DATA.test(res.url)) res.clone().text().then(take).catch(() => {}); }).catch(() => {});
    return p;
  };
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener("load", () => {
      try { if (DATA.test(this.responseURL) && /^(text)?$/.test(this.responseType)) take(this.responseText); } catch { /* leave it */ }
    });
    return send.apply(this, args);
  };

  // The first posts come inside the page, in inert JSON.
  const read = new WeakSet();
  const scan = () => {
    for (const s of document.querySelectorAll('script[type="application/json"]')) if (!read.has(s)) { read.add(s); take(s.textContent); }
  };
  new MutationObserver((list) => {
    if (list.some((m) => [...m.addedNodes].some((n) => n.localName === "script" || n.firstElementChild))) scan();
  }).observe(document, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", () => {
    // A script seen while it was still arriving is read again whole.
    for (const s of document.querySelectorAll('script[type="application/json"]')) read.delete(s);
    scan();
  });
})();
