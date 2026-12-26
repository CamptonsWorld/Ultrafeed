// Runs inside x.com's page. Listens to what X already loads and passes on the videos in it.
// It never asks X for anything: no requests, no clicks, no scrolling.
(function () {
  "use strict";
  const parse = globalThis.__ufParse;
  delete globalThis.__ufParse;
  if (!parse || window.top !== window) return;

  const DATA = /\/(?:i\/api|graphql)\//;
  const sent = new Set();
  const send = (msg) => window.postMessage({ from: "ultrafeed-reader", ...msg }, location.origin);
  const page = () => location.pathname + location.search;

  function pass(records, where) {
    const fresh = records.filter((r) => !sent.has(r.key));
    if (!fresh.length) return;
    for (const r of fresh) sent.add(r.key);
    send({ kind: "videos", page: where, records: fresh });
  }

  const opOf = (url) => /\/graphql\/[^/]+\/([A-Za-z0-9_]+)/.exec(url)?.[1] || "";

  function onAnswer(url, status, reset, text, where) {
    const op = opOf(url);
    const feed = /Timeline|Search|Tweets|Media/i.test(op);
    if (status === 429 && feed) return send({ kind: "slow-down", until: Number(reset) * 1000 || 0 });
    if (!text || text.length < 40) return;
    if (feed && status === 200) send({ kind: "answer" });
    if (!text.includes("video_info")) return;
    try { pass(parse.videosIn(JSON.parse(text)), where); }
    catch {
      // Some answers arrive as one JSON object per line.
      for (const line of text.split("\n")) {
        if (!line.includes("video_info")) continue;
        try { pass(parse.videosIn(JSON.parse(line)), where); } catch { /* not JSON */ }
      }
    }
  }

  const realFetch = window.fetch;
  window.fetch = function (...args) {
    const where = page();
    const p = realFetch.apply(this, args);
    p.then((res) => {
      if (!DATA.test(res.url)) return;
      const reset = res.headers.get("x-rate-limit-reset");
      if (res.status === 429) return onAnswer(res.url, 429, reset, "", where);
      res.clone().text().then((t) => onAnswer(res.url, res.status, reset, t, where)).catch(() => {});
    }).catch(() => {});
    return p;
  };

  const open = XMLHttpRequest.prototype.open;
  const sendXhr = XMLHttpRequest.prototype.send;
  const urls = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    urls.set(this, String(url));
    return open.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    const url = urls.get(this) || "";
    if (DATA.test(url)) {
      const where = page();
      this.addEventListener("load", () => {
        try {
          const text = this.responseType === "" || this.responseType === "text" ? this.responseText
            : this.responseType === "json" ? JSON.stringify(this.response) : "";
          onAnswer(url, this.status, this.status === 429 ? this.getResponseHeader("x-rate-limit-reset") : 0, text, where);
        } catch { /* a page error must never come from here */ }
      });
    }
    return sendXhr.apply(this, args);
  };

  // X's rewritten app (December 2026) draws its first posts from data inside the page, so there is
  // no answer to listen to. Its Relay store holds them, and this reads that store.
  let env = null;
  function findEnv() {
    const starts = [document, document.documentElement, document.body, document.querySelector("main"), document.querySelector("article")];
    for (const el of starts) {
      if (!el) continue;
      const key = Object.keys(el).find((k) => /^__react(Container|Fiber)\$/.test(k));
      if (!key) continue;
      let top = el[key];
      while (top?.return) top = top.return;
      const queue = [top?.stateNode?.current || top];
      const seen = new Set();
      while (queue.length && seen.size < 4000) {
        const f = queue.shift();
        if (!f || seen.has(f)) continue;
        seen.add(f);
        const p = f.memoizedProps;
        if (p && typeof p === "object") {
          for (const c of [p.environment, p.value?.environment, p.value, p.router?.options?.context?.relayEnvironment, p.value?.options?.context?.relayEnvironment]) {
            if (typeof c?.getStore === "function") return c;
          }
        }
        queue.push(f.child, f.sibling);
      }
    }
    return null;
  }
  let size = -1;
  let tries = 0;
  const timer = setInterval(() => {
    if (!document.documentElement?.hasAttribute("data-app-version")) { if (++tries > 40) clearInterval(timer); return; }
    try {
      env ||= findEnv();
      const source = env?.getStore()?.getSource();
      if (!source) { if (++tries > 40) clearInterval(timer); return; }
      const n = typeof source.size === "function" ? source.size() : source.getRecordIDs().length;
      if (n === size) return;
      size = n;
      send({ kind: "answer" });
      pass(parse.videosInRelay(source, new Set([...sent].map((k) => k.split(":")[0]))), page());
    } catch { env = null; }
  }, 700);
})();
