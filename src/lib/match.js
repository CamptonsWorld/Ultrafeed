// Finds copies of the same video, and different videos of the same moment.
// Pure: takes records, fingerprints and a query; returns groups. Runs in the app and in tests.
(function () {
  "use strict";

  // ---- Fingerprints: 64 bits as 16 hex digits -------------------------------------------------

  /** Cuts plain bars off the edges, so a letterboxed copy matches the original. */
  function trimBars(g, w, h) {
    const flatRow = (y) => { let a = 255, b = 0; for (let x = 0; x < w; x++) { const v = g[y * w + x]; if (v < a) a = v; if (v > b) b = v; } return b - a < 14; };
    const flatCol = (x) => { let a = 255, b = 0; for (let y = 0; y < h; y++) { const v = g[y * w + x]; if (v < a) a = v; if (v > b) b = v; } return b - a < 14; };
    let t = 0, b = h - 1, l = 0, r = w - 1;
    while (t < h * 0.4 && flatRow(t)) t++;
    while (b > h * 0.6 && flatRow(b)) b--;
    while (l < w * 0.4 && flatCol(l)) l++;
    while (r > w * 0.6 && flatCol(r)) r--;
    return { l, t, w: r - l + 1, h: b - t + 1 };
  }

  function shrink(g, w, box, n) {
    const out = new Float64Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const x0 = box.l + Math.floor((x * box.w) / n), x1 = Math.max(x0 + 1, box.l + Math.floor(((x + 1) * box.w) / n));
      const y0 = box.t + Math.floor((y * box.h) / n), y1 = Math.max(y0 + 1, box.t + Math.floor(((y + 1) * box.h) / n));
      let s = 0;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) s += g[j * w + i];
      out[y * n + x] = s / ((x1 - x0) * (y1 - y0));
    }
    return out;
  }

  const N = 32;
  const COS = Array.from({ length: 9 }, (_, u) => Float64Array.from({ length: N }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / (2 * N))));

  /** A perceptual hash (DCT). Returns "" for a frame with too little in it to compare. */
  function fingerprint(rgba, w, h) {
    const g = new Float64Array(w * h);
    let sum = 0, sq = 0;
    for (let i = 0; i < g.length; i++) {
      const v = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
      g[i] = v; sum += v; sq += v * v;
    }
    const mean = sum / g.length;
    if (sq / g.length - mean * mean < 60) return "";
    const s = shrink(g, w, trimBars(g, w, h), N);
    const c = [];
    for (let v = 1; v <= 8; v++) for (let u = 1; u <= 8; u++) {
      let t = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) t += s[y * N + x] * COS[u][x] * COS[v][y];
      c.push(t);
    }
    const mid = [...c].sort((a, b) => a - b)[32];
    let hex = "";
    for (let i = 0; i < 64; i += 4) hex += ((c[i] > mid) * 8 + (c[i + 1] > mid) * 4 + (c[i + 2] > mid) * 2 + (c[i + 3] > mid) * 1).toString(16);
    return hex;
  }

  const BITS = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
  function distance(a, b) {
    if (!a || !b || a.length !== b.length) return 64;
    let d = 0;
    for (let i = 0; i < a.length; i++) d += BITS[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
    return d;
  }

  const NEAR = 12;
  /** Slides one clip along the other, one second at a time, to catch trimmed copies. */
  function sameFootage(a, b) {
    if (!a?.length || !b?.length) return false;
    const need = Math.min(4, a.filter(Boolean).length, b.filter(Boolean).length);
    if (need < 3) return false;
    for (let off = -(b.length - 1); off < a.length; off++) {
      let both = 0, hit = 0;
      const kinds = new Set();
      for (let i = Math.max(0, off); i < a.length && i - off < b.length; i++) {
        if (!a[i] || !b[i - off]) continue;
        both++;
        if (distance(a[i], b[i - off]) <= NEAR) { hit++; kinds.add(a[i]); }
      }
      // A still picture with sound matches any other still of it, so one repeated frame isn't enough.
      if (both >= need && hit / both >= 0.75 && (kinds.size > 1 || both >= Math.min(a.length, b.length))) return true;
    }
    return false;
  }

  // ---- Words ----------------------------------------------------------------------------------

  const STOP = new Set(("near a an and are as at be but by for from had has have he her his i if in into is it its just me my new no not now of on one or our out over she so some than that the their them then there these they this to up us was we were what when who will with you your " +
    "video videos watch clip footage full via rt amp https http www com breaking live today more here like get got see look omg wow lol de la el en que los las un una por con del se es y").split(" "));
  function words(text) {
    return (String(text).toLowerCase().replace(/https?:\/\/\S+/g, " ").replace(/[@]\w+/g, " ").match(/[\p{L}\p{N}]{2,}/gu) || []).filter((w) => !STOP.has(w) && !/^\d{1,2}$/.test(w));
  }
  const stem = (w) => (w.length > 5 ? w.replace(/(?:ing|ers?|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
  const plainQuery = (q) => String(q).replace(/-?\b\w+:\S+/g, " ");

  function vectors(items, query) {
    const asked = new Set(words(plainQuery(query)).map(stem));
    const docs = items.map((r) => {
      const m = new Map();
      for (const w of [...words(r.text), ...r.tags, ...r.tags]) { const s = stem(w); if (!asked.has(s)) m.set(s, (m.get(s) || 0) + 1); }
      return m;
    });
    const df = new Map();
    for (const d of docs) for (const w of d.keys()) df.set(w, (df.get(w) || 0) + 1);
    return docs.map((d) => {
      let n = 0;
      const v = new Map();
      for (const [w, c] of d) { const x = (1 + Math.log(c)) * Math.log(1 + items.length / df.get(w)); v.set(w, x); n += x * x; }
      n = Math.sqrt(n) || 1;
      for (const [w, x] of v) v.set(w, x / n);
      return v;
    });
  }
  function cosine(a, b) {
    let s = 0;
    for (const [w, x] of a) s += x * (b.get(w) || 0);
    return s;
  }
  const linkKey = (l) => { try { const u = new URL(l); return /(^|\.)(x|twitter|t)\.co?m?$/.test(u.hostname) ? "" : u.hostname + u.pathname.replace(/\/$/, ""); } catch { return ""; } };

  function likeness(a, b, va, vb) {
    let shared = 0;
    for (const w of va.keys()) if (vb.has(w)) shared++;
    const links = a.links.map(linkKey).filter(Boolean);
    const link = links.some((l) => b.links.map(linkKey).includes(l));
    if (shared < 2 && !link) return 0;
    const days = a.at && b.at ? Math.abs(a.at - b.at) / 864e5 : 0;
    return Math.min(1, cosine(va, vb) + (link ? 0.4 : 0)) * Math.exp(-days / 10);
  }

  // ---- Groups ---------------------------------------------------------------------------------

  const better = (a, b) => b.w * b.h - a.w * a.h || (Math.abs(b.ms - a.ms) > 1000 ? b.ms - a.ms : 0) || a.at - b.at;

  /**
   * prints: { [mediaId]: { cover: "hex", frames: ["hex" | ""] } }
   * Returns moments: [{ copies: [[record, ...best first], ...] }] in the order X gave.
   */
  function group(items, prints = {}, query = "") {
    const n = items.length;
    const root = items.map((_, i) => i);
    const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    const join = (i, j) => { const a = find(i), b = find(j); if (a !== b) root[Math.max(a, b)] = Math.min(a, b); };
    const first = new Map();
    items.forEach((r, i) => (first.has(r.mediaId) ? join(i, first.get(r.mediaId)) : first.set(r.mediaId, i)));
    const uploads = [...first.values()];
    for (let x = 0; x < uploads.length; x++) for (let y = x + 1; y < uploads.length; y++) {
      const i = uploads[x], j = uploads[y];
      if (find(i) !== find(j) && sameClip(items[i], items[j], prints)) join(i, j);
    }
    const copies = new Map();
    for (let i = 0; i < n; i++) { const r = find(i); if (!copies.has(r)) copies.set(r, []); copies.get(r).push(i); }

    const vec = vectors(items, query);
    const moments = [];
    for (const set of copies.values()) {
      let best = null, top = 0.34;
      for (const m of moments) {
        let sum = 0, k = 0;
        for (const other of m) { let hi = 0; for (const i of set) for (const j of other) hi = Math.max(hi, likeness(items[i], items[j], vec[i], vec[j])); sum += hi; k++; }
        if (sum / k > top) { top = sum / k; best = m; }
      }
      if (best) best.push(set); else moments.push([set]);
    }
    return moments.map((m) => ({ copies: m.map((s) => s.map((i) => items[i]).sort(better)) }));
  }

  /**
   * Adds to a list that's being scrolled without moving it. Everything down to the last moment that has been
   * on screen keeps its place and its best copy; new copies tuck in behind, and the rest goes underneath.
   */
  function steady(prev, next, onScreen) {
    const top = prev.findLastIndex((m) => m.copies.some((s) => s.some(onScreen)));
    if (top < 0) return next;
    const head = prev.slice(0, top + 1).map((m) => ({ copies: m.copies.map((s) => [...s]) }));
    const home = new Map();
    for (const m of head) for (const s of m.copies) for (const r of s) { home.set(r.key, s); if (r.mediaId) home.set(r.mediaId, s); }
    const rest = [];
    for (const m of next) {
      const left = [];
      for (const s of m.copies) {
        const at = s.find((r) => home.has(r.key) || home.has(r.mediaId));
        if (!at) { left.push(s); continue; }
        const set = home.get(at.key) || home.get(at.mediaId);
        for (const r of s) if (!home.has(r.key)) { set.push(r); home.set(r.key, set); }
      }
      if (left.length) rest.push({ copies: left });
    }
    return [...head, ...rest];
  }

  /** Groups what's new against the last 120 above it, so a long scroll stays quick. */
  function extend(prev, items, prints, query, onScreen) {
    const top = prev.findLastIndex((m) => m.copies.some((s) => s.some(onScreen)));
    const above = prev.slice(0, top + 1).flatMap((m) => m.copies.flat());
    const kept = new Set(above.map((r) => r.key));
    return steady(prev, group([...above.slice(-120), ...items.filter((r) => !kept.has(r.key))], prints, query), onScreen);
  }

  function sameClip(a, b, prints) {
    const p = prints[a.mediaId], q = prints[b.mediaId];
    if (p?.frames?.length && q?.frames?.length) return sameFootage(p.frames, q.frames);
    // Covers alone count only when the length agrees too.
    return !!p?.cover && !!q?.cover && distance(p.cover, q.cover) <= 8 && a.ms > 0 && Math.abs(a.ms - b.ms) <= 600;
  }

  /** Pairs the covers can't settle. Their frames are worth a closer look. Closest first. */
  function doubtful(items, prints, query = "", max = 12) {
    const seen = new Map();
    for (const r of items) if (!seen.has(r.mediaId)) seen.set(r.mediaId, r);
    const list = [...seen.values()].filter((r) => r.kind === "video" && r.mp4.length && r.ms > 0 && r.ms <= 180000);
    const vec = vectors(list, query);
    const pairs = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const p = prints[a.mediaId], q = prints[b.mediaId];
      if ((p?.frames && q?.frames) || sameClip(a, b, prints)) continue;
      const cover = distance(p?.cover, q?.cover);
      const alike = likeness(a, b, vec[i], vec[j]);
      const len = Math.abs(a.ms - b.ms);
      const score = (cover <= 14 ? 1 - cover / 30 : 0) + (alike > 0.25 ? alike : 0) + (len <= 500 ? 0.3 : 0);
      if (score >= 0.3 + 1e-9) pairs.push([score, a, b]);
    }
    pairs.sort((x, y) => y[0] - x[0]);
    const pick = new Map();
    for (const [, a, b] of pairs) {
      const add = [a, b].filter((r) => !pick.has(r.mediaId) && !prints[r.mediaId]?.frames);
      if (pick.size + add.length > max) break;
      for (const r of add) pick.set(r.mediaId, r);
    }
    return [...pick.values()];
  }

  /** Words and tags that keep turning up beside the topic. The person picks which to search. */
  function alsoTry(items, query, tried = [], max = 4) {
    const asked = new Set(words(plainQuery(query)).map(stem));
    const before = new Set(tried.map((t) => t.toLowerCase()));
    const score = new Map();
    const people = new Map();
    const bump = (k, r, w) => {
      if (!people.has(k)) people.set(k, new Set());
      if (people.get(k).has(r.handle)) return;
      people.get(k).add(r.handle);
      score.set(k, (score.get(k) || 0) + w);
    };
    for (const r of items) {
      for (const t of r.tags) if (!asked.has(stem(t)) && !STOP.has(t)) bump("#" + t, r, 1.6);
      const w = words(r.text.replace(/#\S+/g, " "));
      for (let i = 0; i + 1 < w.length; i++) {
        const a = stem(w[i]), b = stem(w[i + 1]);
        if (a !== b && !(asked.has(a) && asked.has(b))) bump(w[i] + " " + w[i + 1], r, 1);
      }
    }
    const out = [];
    const used = new Set();
    for (const [k] of [...score].filter(([k]) => people.get(k).size >= 2 && !before.has(k)).sort((a, b) => b[1] - a[1])) {
      const parts = k.replace("#", "").split(" ").map(stem);
      if (parts.some((p) => used.has(p))) continue;
      parts.forEach((p) => used.add(p));
      out.push(k);
      if (out.length >= max) break;
    }
    return out;
  }

  // ---- Seen before ----------------------------------------------------------------------------

  /** seen: { [mediaId]: [when, cover, ms] }. Sorted by length, so a re-upload is found without checking every one. */
  function seenIndex(seen) {
    const byLength = new Map();
    for (const [, cover, ms] of Object.values(seen)) {
      if (!cover || !ms) continue;
      const k = Math.floor(ms / 600);
      if (!byLength.has(k)) byLength.set(k, []);
      byLength.get(k).push([cover, ms]);
    }
    return { ids: new Set(Object.keys(seen)), byLength };
  }
  /** True for a video that was seen, or a re-upload with the same cover and the same length. */
  function wasSeen(r, prints, index) {
    if (index.ids.has(r.mediaId)) return true;
    const cover = prints[r.mediaId]?.cover;
    if (!cover || !r.ms) return false;
    const k = Math.floor(r.ms / 600);
    return [k - 1, k, k + 1].some((n) => (index.byLength.get(n) || []).some(([c, ms]) => Math.abs(ms - r.ms) <= 600 && distance(c, cover) <= 6));
  }

  const api = { steady, extend, seenIndex, wasSeen, fingerprint, distance, sameFootage, group, doubtful, alsoTry, words };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.UFMatch = api;
})();
