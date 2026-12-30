// Takes one frame a second from the smallest copy of a video and fingerprints it, and draws a few moments onto one picture for Claude.
const SECONDS = 45;
const wait = (el, ev, ms) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error("slow")), ms);
  el.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
  el.addEventListener("error", () => { clearTimeout(t); no(new Error("bad")); }, { once: true });
});
/** Opens a video from its address and hands it over, ready to draw. */
async function withVideo(url, most, fn) {
  const res = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(20000) });
  if (!res.ok || Number(res.headers.get("content-length")) > most) return null;
  const src = URL.createObjectURL(await res.blob());
  const v = document.createElement("video");
  try {
    v.muted = true; v.preload = "auto"; v.src = src;
    await wait(v, "loadeddata", 10000);
    return await fn(v);
  } finally { v.removeAttribute("src"); v.load(); URL.revokeObjectURL(src); }
}
async function goTo(v, t) { const there = wait(v, "seeked", 4000); v.currentTime = t; await there; }
const framesOf = async (url) => (await withVideo(url, 15e6, async (v) => {
  const k = Math.min(1, 160 / Math.max(v.videoWidth, v.videoHeight));
  const w = Math.max(8, Math.round(v.videoWidth * k)), h = Math.max(8, Math.round(v.videoHeight * k));
  const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
  const out = [];
  for (let t = 0.5; t < Math.min(v.duration, SECONDS); t++) {
    await goTo(v, t);
    c.drawImage(v, 0, 0, w, h);
    out.push(UFMatch.fingerprint(c.getImageData(0, 0, w, h).data, w, h));
  }
  return out;
})) || [];

const LONG = 512, MOMENTS = 6;
const fit = (w, h, most) => { const k = Math.min(1, most / Math.max(w, h)); return [Math.round(w * k), Math.round(h * k)]; };
const png = async (canvas) => {
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
};
/** Moments spread over the whole video: two rows of three, or one row when it's tall. */
const sheetOf = (url) => withVideo(url, 40e6, async (v) => {
  const [w, h] = fit(v.videoWidth, v.videoHeight, LONG), across = h > w ? MOMENTS : 3;
  const canvas = new OffscreenCanvas(w * across, h * Math.ceil(MOMENTS / across)), c = canvas.getContext("2d");
  for (let i = 0; i < MOMENTS; i++) {
    await goTo(v, (v.duration * (i + 0.5)) / MOMENTS);
    c.drawImage(v, (i % across) * w, Math.floor(i / across) * h, w, h);
  }
  return png(canvas);
});
async function coverOf(url) {
  const res = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(8000) });
  if (!res.ok) return "";
  const img = await createImageBitmap(await res.blob()), [w, h] = fit(img.width, img.height, 1280);
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d").drawImage(img, 0, 0, w, h);
  return png(canvas);
}
async function sheet({ videos, cover }) {
  for (const url of videos) { try { const got = await sheetOf(url); if (got) return got; } catch { /* try the next */ } }
  try { return cover ? await coverOf(cover) : ""; } catch { return ""; }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.to !== "sheet" || sender.id !== chrome.runtime.id) return;
  sheet(m).then(reply, () => reply(""));
  return true;
});
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.to !== "frames" || sender.id !== chrome.runtime.id) return;
  (async () => {
    const found = {};
    for (const i of m.items) { try { found[i.mediaId] = { frames: await framesOf(i.url) }; } catch { found[i.mediaId] = { frames: [] }; } }
    reply(found);
  })();
  return true;
});
