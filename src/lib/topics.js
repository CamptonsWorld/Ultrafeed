// What a topic is, what X is asked for, and what a saved file is called. Pure.
(function () {
  "use strict";
  const clean = (s) => String(s).replace(/\s+/g, " ").trim().slice(0, 200);

  /** "@name" means that person's videos. Anything else is searched as typed. */
  function toQuery(text) {
    const t = clean(text);
    const who = /^@([A-Za-z0-9_]{1,15})$/.exec(t);
    const base = who ? "from:" + who[1] : t;
    return /\bfilter:(native_video|videos)\b/.test(base) ? base : base + " filter:native_video";
  }
  const searchPath = (query, sort) => "/search?q=" + encodeURIComponent(query) + "&src=typed_query" + (sort === "latest" ? "&f=live" : "");
  function queryOf(path) {
    try { const u = new URL(path, "https://x.com"); return /^\/search\/?$/.test(u.pathname) ? u.searchParams.get("q") || "" : ""; } catch { return ""; }
  }
  const isHome = (path) => /^\/(home\/?)?(\?.*)?$/.test(path);
  /** Pages Ultrafeed covers. Posts, messages, settings and sign-in stay X's own. */
  const covers = (path) => /^\/(home|search|explore)\/?(\?.*)?$/.test(path);

  function fileName(r, folder = "Ultrafeed") {
    const d = new Date(r.at || Date.now()).toISOString().slice(0, 10);
    const safe = (s) => String(s).replace(/[^A-Za-z0-9_-]/g, "");
    return `${folder}/${safe(r.handle) || "unknown"}_${d}_${safe(r.id)}${r.part ? "_" + r.part : ""}.mp4`;
  }
  const api = { clean, toQuery, searchPath, queryOf, isHome, covers, fileName };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.UFTopics = api;
})();
