// Turns the JSON Pinterest sends its own page into the same video records as X's.
// Pinterest has several shapes (resource answers, a stored page state, GraphQL), so this looks for Pins
// wherever they sit and reads both spellings of each field. Pure: no DOM, no network.
(function () {
  "use strict";
  const isObj = (v) => v !== null && typeof v === "object";
  const pick = (o, ...names) => { for (const n of names) if (o?.[n] !== undefined && o[n] !== null) return o[n]; };
  const digits = (...all) => { for (const v of all) if (/^\d{1,25}$/.test(String(v ?? ""))) return String(v); return ""; };
  const pinimg = (url, kind) => { try { const u = new URL(url); return u.protocol === "https:" && (kind === "video" ? /^v\d?\.pinimg\.com$/ : /^i\.pinimg\.com$/).test(u.hostname) ? u.href : ""; } catch { return ""; } };
  const isPin = (o) => !!digits(o.entityId, o.id) && !!(pick(o, "images", "image_signature", "imageSignature", "pinner", "grid_title", "gridTitle", "story_pin_data", "storyPinData") || o.type === "pin" || o.__typename === "Pin");

  /** Every video list inside one Pin, without stepping into another Pin. */
  function listsIn(node, out = [], depth = 0) {
    if (!isObj(node) || depth > 9) return out;
    const list = pick(node, "video_list", "videoList");
    if (isObj(list)) { out.push({ list, id: node.id }); return out; }
    for (const v of Array.isArray(node) ? node : Object.values(node)) if (isObj(v) && !(depth > 0 && !Array.isArray(v) && isPin(v) && (v.pinner || v.type === "pin"))) listsIn(v, out, depth + 1);
    return out;
  }

  function biggest(images, want) {
    const all = Object.values(isObj(images) ? images : {}).filter((i) => pinimg(i?.url, "image")).map((i) => ({ url: i.url, w: Number(i.width) || 0 })).sort((a, b) => a.w - b.w);
    return (all.find((i) => i.w >= want) || all.at(-1))?.url || "";
  }

  function recordOf(pin, { list }, n) {
    const mp4 = [];
    let hls = "", ms = 0, w = 0, h = 0, thumb = "";
    for (const v of Object.values(list)) {
      const url = pinimg(v?.url, "video");
      if (!url) continue;
      const vw = Number(v.width) || 0, vh = Number(v.height) || 0;
      ms = Math.max(ms, Number(v.duration) || 0);
      if (vw * vh > w * h) { w = vw; h = vh; }
      thumb ||= pinimg(v.thumbnail, "image");
      if (/\.m3u8(\?|$)/.test(url)) { if (!hls || !/_(audio|cmfa)/.test(url)) hls ||= url; }
      else if (/\.mp4(\?|$)/.test(url) && !mp4.some((m) => m.url === url)) mp4.push({ url, bitrate: 0, w: vw, h: vh });
    }
    if (!mp4.length && !hls) return null;
    mp4.sort((a, b) => b.w * b.h - a.w * a.h);
    const file = /([a-f0-9]{32})/.exec(mp4[0]?.url || hls)?.[1];
    const id = digits(pin.entityId, pin.id);
    const who = pick(pin, "native_creator", "nativeCreator", "pinner", "closeup_attribution", "closeupAttribution") || {};
    const handle = String(who.username || "");
    const text = [pick(pin, "grid_title", "gridTitle"), pin.title, pick(pin, "closeup_unified_description", "closeupUnifiedDescription"), pin.description, pick(pin, "seo_alt_text", "seoAltText", "auto_alt_text", "autoAltText")]
      .filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim());
    const words = [...new Set(text)].join("\n\n").slice(0, 6000);
    const link = typeof pin.link === "string" && /^https?:/.test(pin.link) ? [pin.link] : [];
    return {
      key: id + ":pin_" + (file || id + "_" + n), id, mediaId: "pin_" + (file || id + "_" + n), kind: "video", site: "pinterest",
      handle: /^\w{1,30}$/.test(handle) ? handle : "", name: String(pick(who, "full_name", "fullName") || "").slice(0, 80),
      text: words, tags: [...words.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase()).slice(0, 12), links: link,
      at: Date.parse(pick(pin, "created_at", "createdAt") || "") || 0,
      poster: thumb || biggest(pin.images, 474), ms, w: w || 9, h: h || 16, mp4, hls, locked: false,
    };
  }

  function pinsIn(json) {
    const out = new Map(), seen = new Set(), stack = [json];
    while (stack.length && seen.size < 200000) {
      const o = stack.pop();
      if (!isObj(o) || seen.has(o)) continue;
      seen.add(o);
      if (!Array.isArray(o) && isPin(o)) {
        if (pick(o, "is_promoted", "isPromoted") || pick(o, "promoter")) continue;
        const lists = listsIn(o);
        lists.forEach((l, i) => { const r = recordOf(o, l, i); if (r && !out.has(r.key)) out.set(r.key, r); });
        if (lists.length) continue;
      }
      const kids = Array.isArray(o) ? o : Object.values(o);
      for (let i = kids.length - 1; i >= 0; i--) if (isObj(kids[i])) stack.push(kids[i]);
    }
    return [...out.values()];
  }

  /** The JSON objects written into a script tag, whether it is all JSON or a call with JSON in it. */
  function jsonIn(text) {
    try { return [JSON.parse(text)]; } catch { /* a call, not plain JSON */ }
    const out = [];
    for (let i = text.indexOf("{"); i >= 0 && out.length < 20; ) {
      let depth = 0, str = "", end = -1;
      for (let j = i; j < text.length; j++) {
        const c = text[j];
        if (str) { if (c === "\\") j++; else if (c === str) str = ""; continue; }
        if (c === '"') str = c;
        else if (c === "{") depth++;
        else if (c === "}" && --depth === 0) { end = j; break; }
      }
      if (end < 0) break;
      let next = end + 1;
      try { out.push(JSON.parse(text.slice(i, end + 1))); } catch { next = i + 1; }
      i = text.indexOf("{", next);
    }
    return out;
  }

  const api = { pinsIn, jsonIn };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.__ufPins = api;
})();
