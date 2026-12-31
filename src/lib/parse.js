// Turns the JSON X sends its own page into plain video records.
// Pure: no DOM, no network. Runs in the page (reader.js) and in tests.
(function () {
  "use strict";
  const X_EPOCH = 1288834974657n;
  const isObj = (v) => v !== null && typeof v === "object";
  const digits = (v) => (/^\d{1,25}$/.test(String(v ?? "")) ? String(v) : "");

  /** Post ids carry their own time, so a date never depends on a field X may rename. */
  function timeOf(id) {
    try { return Number((BigInt(id) >> 22n) + X_EPOCH); } catch { return 0; }
  }

  const twimg = (url, host) => {
    try {
      const u = new URL(url);
      return u.protocol === "https:" && u.hostname === host ? u.href : "";
    } catch { return ""; }
  };

  /** The id of the uploaded file itself. Every post that shares one upload has the same one. */
  function mediaIdOf(media, urls) {
    for (const u of [...urls, media.media_url_https || ""]) {
      const m = /\/(?:ext_tw_video|amplify_video|tweet_video|ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\/([A-Za-z0-9_-]+)/.exec(u);
      if (m) return m[1].replace(/\.\w+$/, "");
    }
    return digits(media.id_str) || String(media.media_key || "");
  }

  function mediaRecord(media, post) {
    const info = media && media.video_info;
    if (!info || !Array.isArray(info.variants)) return null;
    const mp4 = [];
    let hls = "";
    for (const v of info.variants) {
      if (!isObj(v)) continue;
      const url = twimg(v.url, "video.twimg.com");
      if (!url) continue;
      if (v.content_type === "video/mp4") {
        const s = /\/(\d+)x(\d+)\//.exec(url);
        mp4.push({ url, bitrate: Number(v.bitrate ?? v.bit_rate) || 0, w: s ? +s[1] : 0, h: s ? +s[2] : 0 });
      } else if (/mpegurl/i.test(String(v.content_type)) || /\.m3u8(\?|$)/.test(url)) hls = url;
    }
    if (!mp4.length && !hls) return null;
    mp4.sort((a, b) => b.w * b.h - a.w * a.h || b.bitrate - a.bitrate);
    const size = media.original_info || {};
    const ratio = Array.isArray(info.aspect_ratio) ? info.aspect_ratio : [];
    const w = Number(size.width) || mp4[0]?.w || Number(ratio[0]) || 16;
    const h = Number(size.height) || mp4[0]?.h || Number(ratio[1]) || 9;
    const mediaId = mediaIdOf(media, [...mp4.map((v) => v.url), hls]);
    if (!mediaId) return null;
    return {
      key: post.id + ":" + mediaId, id: post.id, mediaId,
      kind: media.type === "animated_gif" ? "gif" : "video",
      handle: post.handle, name: post.name, text: post.text, tags: post.tags, links: post.links,
      at: timeOf(post.id), poster: twimg(media.media_url_https, "pbs.twimg.com"),
      ms: Number(info.duration_millis) || 0, w, h, mp4, hls,
      locked: media.allow_download_status?.allow_download === false,
    };
  }

  function readPost(t) {
    const id = digits(t.rest_id) || digits(t.id_str) || digits(t.legacy?.id_str);
    if (!id) return [];
    const old = t.legacy || t;
    // A repost carries the original's media too. The original is read on its own.
    if (old.retweeted_status_result || old.retweeted_status_results || t.retweeted_status_results || t.retweeted_status_result) return [];
    const list = t.media_entities2 || t.media_entities || old.extended_entities?.media || old.entities?.media;
    if (!Array.isArray(list)) return [];
    const u = t.core?.user_results?.result || t.user || {};
    const user = u.user || u;
    const handle = String(user.core?.screen_name || user.legacy?.screen_name || user.screen_name || "");
    const tags = t.details?.hashtag_entities || old.entities?.hashtags || [];
    // A long post is cut short in the usual place. Its whole text, and the links in it, sit in a note.
    const long = t.note_tweet?.note_tweet_results?.result;
    const links = long?.entity_set?.urls || t.url_entities || old.entities?.urls || [];
    const post = {
      id,
      handle: /^[A-Za-z0-9_]{1,15}$/.test(handle) ? handle : "",
      name: String(user.core?.name || user.legacy?.name || user.name || "").slice(0, 80),
      text: String(long?.text || t.details?.full_text || old.full_text || old.text || "").slice(0, 6000),
      tags: (Array.isArray(tags) ? tags : []).map((h) => String(h?.text || "").toLowerCase()).filter(Boolean).slice(0, 12),
      links: (Array.isArray(links) ? links : []).map((l) => String(l?.expanded_url || "")).filter((l) => /^https?:/.test(l)).slice(0, 6),
    };
    return list.map((m) => mediaRecord(m, post)).filter(Boolean);
  }

  const PROMO = ["promotedMetadata", "promoted_metadata", "promoted_content"];
  const isPromo = (o) => PROMO.some((k) => isObj(o[k]));

  /** Every video in a response, wherever X nests it. Ads are skipped whole. */
  function videosIn(root) {
    const out = new Map();
    const stack = [root];
    const seen = new Set();
    let budget = 250000;
    while (stack.length && budget-- > 0) {
      const o = stack.pop();
      if (!isObj(o) || seen.has(o)) continue;
      seen.add(o);
      if (Array.isArray(o)) { for (let i = o.length - 1; i >= 0; i--) stack.push(o[i]); continue; }
      if (isPromo(o)) continue;
      const isPost = o.__typename === "Tweet" || (o.rest_id && (o.legacy?.full_text !== undefined || o.details)) || (o.id_str && o.extended_entities);
      if (isPost) for (const r of readPost(o)) if (!out.has(r.key)) out.set(r.key, r);
      const vals = Object.values(o);
      for (let i = vals.length - 1; i >= 0; i--) if (isObj(vals[i])) stack.push(vals[i]);
    }
    return [...out.values()];
  }

  /** Relay keeps a flat table of records that point at each other. Rebuilds the posts from it. */
  function videosInRelay(source, skip = new Set()) {
    if (typeof source?.get !== "function" || typeof source.getRecordIDs !== "function") return [];
    const refsOf = (v) => (typeof v?.__ref === "string" ? [v.__ref] : Array.isArray(v?.__refs) ? v.__refs.filter(Boolean) : []);
    const ads = new Set();
    const posts = [];
    for (const key of source.getRecordIDs()) {
      const r = source.get(key);
      if (!isObj(r)) continue;
      if (r.__typename === "Tweet" && !skip.has(String(r.rest_id))) posts.push(key);
      if (Object.keys(r).some((k) => PROMO.includes(k.split("(")[0]) && r[k])) {
        let ring = [key];
        for (let d = 0; d < 4; d++) {
          ring = ring.flatMap((k) => Object.entries(source.get(k) || {}).flatMap(([f, v]) => (/tweet|result|content/i.test(f) ? refsOf(v) : [])));
          for (const k of ring) ads.add(k);
        }
      }
    }
    const build = (key, depth, trail) => {
      const r = source.get(key);
      if (!isObj(r) || depth > 7 || trail.has(key)) return null;
      const next = new Set(trail).add(key);
      const o = {};
      for (const [k, v] of Object.entries(r)) {
        if (k === "__id") continue;
        const name = k.split("(")[0];
        // Quoted and replied-to posts have records of their own.
        if (/^(quoted|reply_to|in_reply)/.test(name)) continue;
        if (/^retweeted_status_results?$/.test(name)) { if (v) o[name] = {}; continue; }
        if (typeof v?.__ref === "string") o[name] = build(v.__ref, depth + 1, next);
        else if (Array.isArray(v?.__refs)) o[name] = v.__refs.map((x) => (x ? build(x, depth + 1, next) : null)).filter(Boolean);
        else o[name] = v;
      }
      return o;
    };
    const out = new Map();
    for (const key of posts) {
      if (ads.has(key)) continue;
      const post = build(key, 0, new Set());
      if (post) for (const r of readPost(post)) if (!out.has(r.key)) out.set(r.key, r);
    }
    return [...out.values()];
  }

  const api = { videosIn, videosInRelay, timeOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else Object.defineProperty(globalThis, "__ufParse", { value: api, configurable: true, enumerable: false });
})();
