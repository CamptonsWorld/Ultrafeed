// Takes one frame a second from the smallest copy of a video and fingerprints it.
const SECONDS = 45;
const wait = (el, ev, ms) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error("slow")), ms);
  el.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
  el.addEventListener("error", () => { clearTimeout(t); no(new Error("bad")); }, { once: true });
});
async function framesOf(url) {
  const res = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(20000) });
  if (!res.ok || Number(res.headers.get("content-length")) > 15e6) return [];
  const src = URL.createObjectURL(await res.blob());
  const v = document.createElement("video");
  try {
    v.muted = true; v.preload = "auto"; v.src = src;
    await wait(v, "loadeddata", 10000);
    const k = Math.min(1, 160 / Math.max(v.videoWidth, v.videoHeight));
    const w = Math.max(8, Math.round(v.videoWidth * k)), h = Math.max(8, Math.round(v.videoHeight * k));
    const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
    const out = [];
    for (let t = 0.5; t < Math.min(v.duration, SECONDS); t++) {
      const seen = wait(v, "seeked", 4000);
      v.currentTime = t;
      await seen;
      c.drawImage(v, 0, 0, w, h);
      out.push(UFMatch.fingerprint(c.getImageData(0, 0, w, h).data, w, h));
    }
    return out;
  } finally { v.removeAttribute("src"); v.load(); URL.revokeObjectURL(src); }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.to !== "frames" || sender.id !== chrome.runtime.id) return;
  (async () => {
    const found = {};
    for (const i of m.items) { try { found[i.mediaId] = { frames: await framesOf(i.url) }; } catch { found[i.mediaId] = { frames: [] }; } }
    reply(found);
  })();
  return true;
});
