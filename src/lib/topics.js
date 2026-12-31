// The sites Ultrafeed covers: what a topic is, what the site is asked for, and what a saved file is called. Pure.
(function () {
  "use strict";
  const clean = (s) => String(s).replace(/\s+/g, " ").trim().slice(0, 200);
  const paramOf = (path, route) => { try { const u = new URL(path, "https://a.b"); return route.test(u.pathname) ? u.searchParams.get("q") || "" : ""; } catch { return ""; } };

  const x = {
    id: "x", name: "X", post: "post", home: "/home", origin: "https://x.com", sorts: true, media: ["video.twimg.com"], images: ["pbs.twimg.com"],
    owns: (host) => host === "x.com",
    /** "@name" means that person's videos. Anything else is searched as typed. */
    toQuery(text) {
      const t = clean(text);
      const who = /^@([A-Za-z0-9_]{1,15})$/.exec(t);
      const base = who ? "from:" + who[1] : t;
      return /\bfilter:(native_video|videos)\b/.test(base) ? base : base + " filter:native_video";
    },
    fromQuery: (q) => clean(q.replace(/\s*filter:native_video/g, "").replace(/^from:(\w+)$/, "@$1")) || q,
    searchPath: (query, sort) => "/search?q=" + encodeURIComponent(query) + "&src=typed_query" + (sort === "latest" ? "&f=live" : ""),
    queryOf: (path) => paramOf(path, /^\/search\/?$/),
    isHome: (path) => /^\/(home\/?)?(\?.*)?$/.test(path),
    /** Pages Ultrafeed covers. Posts, messages, settings and sign-in stay the site's own. */
    covers: (path) => /^\/(home|search|explore)\/?(\?.*)?$/.test(path),
    signIn: (path) => /^\/(i\/flow|login|logout|account|i\/oauth2)/.test(path) || path === "/",
    signedOut: () => false,
    postUrl: (r) => `https://x.com/${r.handle || "i"}/status/${r.id}`,
    small: (url) => url + "?name=small",
    mp4From: () => [],
  };

  // Pinterest gives each country its own address: www.pinterest.com, uk.pinterest.com, www.pinterest.de.
  const PIN = /^(?:www|[a-z]{2})\.pinterest\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/;
  const pinterest = {
    id: "pinterest", name: "Pinterest", post: "Pin", home: "/", origin: "https://www.pinterest.com", sorts: false, media: ["v1.pinimg.com", "v.pinimg.com", "v2.pinimg.com"], images: ["i.pinimg.com"],
    owns: (host) => PIN.test(host),
    toQuery: (text) => clean(text).replace(/^@/, ""),
    fromQuery: (q) => clean(q),
    searchPath: (query, sort) => `/search/${sort === "all" ? "pins" : "videos"}/?q=${encodeURIComponent(query)}&rs=typed`,
    queryOf: (path) => paramOf(path, /^\/search\/[a-z_]+\/?$/),
    isHome: (path) => /^\/(homefeed\/?)?(\?.*)?$/.test(path),
    covers: (path) => /^\/(homefeed\/?)?(\?.*)?$/.test(path) || /^\/search\/(pins|videos|my_pins)\/?(\?.*)?$/.test(path),
    signIn: (path) => /^\/(login|logout|signup|password|oauth|settings)/.test(path),
    /** The bare address is the feed when signed in, and Pinterest's front page when not. */
    signedOut: (doc) => !!doc.querySelector('[data-test-id="simple-login-button"],[data-test-id="simple-signup-button"],[data-test-id="login-button"],[data-test-id="unauth-header"],form [name="password"]'),
    postUrl: (r) => `https://www.pinterest.com/pin/${r.id}/`,
    small: (url) => url.replace(/(i\.pinimg\.com\/)(?:originals|1200x|736x)\/(?=.*\.jpg$)/, "$1474x/"),
    /** Some Pins come only as a stream. Pinterest usually keeps an MP4 beside it, so these are worth a try. */
    mp4From(hls) {
      const m = /^(https:\/\/v\d?\.pinimg\.com\/videos\/)([\w-]+)\/hls\/((?:[a-f0-9]{2}\/){3}[a-f0-9]{32})\w*\.m3u8/.exec(hls);
      if (!m) return [];
      const [, base, kind, file] = m;
      return [`${base}${kind}/720p/${file}.mp4`, `${base}${kind}/expMp4/${file}_720w.mp4`, `${base}${kind}/expMp4/${file}_t1.mp4`, `${base}${kind}/480p/${file}.mp4`];
    },
  };
  const SITES = { x, pinterest };
  const siteOf = (host) => Object.values(SITES).find((s) => s.owns(host));

  function fileName(r, folder = "Ultrafeed", kind = "mp4") {
    const d = new Date(r.at || Date.now()).toISOString().slice(0, 10);
    const safe = (s) => String(s).replace(/[^A-Za-z0-9_-]/g, "");
    return `${folder}/${safe(r.handle) || (r.site === "pinterest" ? "pinterest" : "unknown")}_${d}_${safe(r.id)}${r.part ? "_" + r.part : ""}.${kind}`;
  }
  const api = { ...x, clean, fileName, SITES, siteOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.UFTopics = api;
})();
