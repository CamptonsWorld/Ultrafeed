// Turns what Instagram, TikTok and X send their own web pages into plain records. No page access here,
// so `npm test` can run it. Field names follow yt-dlp's extractors (checked Dec 2026).
(function (root) {
  "use strict";
  const web = (u) => (typeof u !== "string" ? "" : u.startsWith("//") ? "https:" + u : u.startsWith("https://") ? u : "");
  const uniq = (list) => [...new Set(list.filter(Boolean))];
  const byWidth = (a, b) => (b.width || 0) - (a.width || 0);

  /* Instagram */
  const picture = (m) => [...(m.image_versions2?.candidates || [])].sort(byWidth)[0] || {};
  function piece(m) {
    const vids = [...(m.video_versions || [])].sort(byWidth);
    const p = picture(m);
    if (vids.length) return { video: true, urls: uniq(vids.map((v) => web(v.url))), w: vids[0].width || 0, h: vids[0].height || 0 };
    return { video: false, urls: uniq([web(p.url)]), w: p.width || 0, h: p.height || 0 };
  }
  const isIg = (o) => typeof o.code === "string" && o.user && (o.video_versions || o.image_versions2 || o.carousel_media);
  function igItem(m, ad) {
    const media = (m.carousel_media?.length ? m.carousel_media : [m]).map(piece).filter((p) => p.urls.length);
    if (!media.length || m.product_type === "story") return null;
    return {
      key: "ig:" + m.code, site: "ig", link: `https://www.instagram.com/${m.product_type === "clips" ? "reel" : "p"}/${m.code}/`,
      who: m.user.username || "", text: m.caption?.text || "", cover: web(picture(m).url) || web(picture(m.carousel_media?.[0] || {}).url),
      media, ms: Math.round((m.video_duration || 0) * 1000), at: (m.taken_at || 0) * 1000,
      ad: !!(ad || m.ad_id || m.is_ad || m.dr_ad_type),
    };
  }

  /* TikTok */
  const isTt = (o) => /^\d{10,}$/.test(o.id || "") && (o.author?.uniqueId || typeof o.author === "string") && (o.video || o.imagePost);
  // www.tiktok.com play addresses don't work outside its own page.
  const direct = (u) => { u = web(u); return /^https:\/\/www\.tiktok\.com\//.test(u) ? "" : u; };
  function ttItem(o) {
    const v = o.video || {}, who = o.author.uniqueId || o.author;
    let media;
    if (o.imagePost?.images?.length) {
      media = o.imagePost.images.map((i) => ({ video: false, urls: uniq((i.imageURL?.urlList || []).map(web)), w: i.imageWidth || 0, h: i.imageHeight || 0 }));
    } else {
      // downloadAddr is the copy with the watermark, so it's never read. H.264 plays and edits everywhere.
      const h264 = (v.bitrateInfo || []).filter((b) => /h264/i.test(b.CodecType || "")).sort((a, b) => (b.Bitrate || 0) - (a.Bitrate || 0));
      const play = Array.isArray(v.playAddr) ? v.playAddr.map((p) => p.src) : [v.playAddr];
      media = [{ video: true, urls: uniq([...h264.flatMap((b) => b.PlayAddr?.UrlList || []), ...play].map(direct)), w: v.width || 0, h: v.height || 0 }];
    }
    media = media.filter((m) => m.urls.length);
    if (!media.length) return null;
    // What TikTok itself says the post is about: its labels, the writing on the video and the searches it suggests.
    const labels = [...(Array.isArray(o.diversificationLabels) ? o.diversificationLabels : []), ...(o.IsAigc || o.isAigc ? ["AI generated"] : [])].filter((l) => typeof l === "string").slice(0, 6);
    const hint = [...(o.stickersOnItem || []).flatMap((s) => s?.stickerText || []), ...(o.suggestedWords || []), ...(o.textExtra || []).map((t) => t?.hashtagName && "#" + t.hashtagName)].filter((t) => typeof t === "string").join(" \n ").slice(0, 600);
    return {
      labels, hint,
      key: "tt:" + o.id, site: "tt", link: `https://www.tiktok.com/@${who}/${o.imagePost ? "photo" : "video"}/${o.id}`,
      who, text: o.desc || "", cover: web(v.originCover) || web(v.cover) || (media[0].video ? "" : media[0].urls[0]),
      media, ms: (v.duration || 0) * 1000, at: Number(o.createTime || 0) * 1000, ad: !!(o.isAd || o.ad_info || o.adInfo),
    };
  }

  /* X. The browser extension's own parser (src/lib/parse.js) reads its data; this puts it in the app's shape. */
  const X = root.__ufParse;
  function xItems(records) {
    const posts = new Map();
    for (const r of records) {
      // Best first, but not 4K: it's slow to start and no sharper on a phone.
      const mp4 = [...r.mp4].sort((a, b) => (Math.min(a.w, a.h) > 1080) - (Math.min(b.w, b.h) > 1080) || b.w * b.h - a.w * a.h || b.bitrate - a.bitrate);
      if (!mp4.length) continue;
      const piece = { video: true, urls: uniq(mp4.map((v) => web(v.url))), w: r.w, h: r.h };
      const had = posts.get(r.id);
      if (had) { had.media.push(piece); had.locked ||= r.locked; continue; }
      posts.set(r.id, { key: "x:" + r.id, site: "x", link: `https://x.com/${r.handle || "i"}/status/${r.id}`, who: r.handle, text: r.text, cover: r.poster, media: [piece], ms: r.ms, at: r.at, locked: r.locked });
    }
    return [...posts.values()];
  }

  function itemsIn(json) {
    const out = new Map();
    (function walk(o, ad, depth) {
      if (!o || typeof o !== "object" || depth > 60) return;
      if (Array.isArray(o)) { for (const x of o) walk(x, ad, depth + 1); return; }
      const r = isIg(o) ? igItem(o, ad) : isTt(o) ? ttItem(o) : undefined;
      if (r !== undefined) { if (r && !r.ad && !out.has(r.key)) out.set(r.key, r); return; }
      const here = ad || !!o.ad || !!o.is_ad;
      for (const k in o) walk(o[k], here || k === "ad", depth + 1);
    })(json, false, 0);
    return [...out.values()];
  }
  /** One answer can hold several JSON lines, or start with a guard such as "for (;;);". */
  function jsonIn(text) {
    const t = text.replace(/^\s*(?:for\s*\(;;\);|\)\]\}',?)/, "");
    try { return [JSON.parse(t)]; } catch { /* lines, perhaps */ }
    return t.split("\n").flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } });
  }
  /** The id of the single post a page is about, or "". */
  function postAt(path) {
    const x = /\/status\/(\d{5,})/.exec(path);
    if (x) return "x:" + x[1];
    const tt = /\/(?:video|photo)\/(\d{10,})/.exec(path), ig = /\/(?:p|reel|reels|tv)\/([\w-]{5,})/.exec(path);
    return tt ? "tt:" + tt[1] : ig ? "ig:" + ig[1] : "";
  }
  root.__uf = { itemsIn, jsonIn, postAt, xIn: (json) => xItems(X.videosIn(json)), xInStore: (store, had) => xItems(X.videosInRelay(store, had)) };
})(globalThis);
