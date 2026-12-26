// Saves files, and fingerprints covers and frames. Talks only to X's two media hosts.
importScripts("../lib/match.js", "../lib/topics.js");

let line = Promise.resolve();
/** One storage change at a time, so two tabs can't undo each other's writes. */
function change(key, fallback, fn) {
  const job = line.then(async () => {
    const v = (await chrome.storage.local.get(key))[key] ?? fallback;
    const out = await fn(v);
    await chrome.storage.local.set({ [key]: v });
    return out;
  });
  line = job.catch(() => {});
  return job;
}
const from = (url, host) => { try { const u = new URL(url); return u.protocol === "https:" && u.hostname === host; } catch { return false; } };

async function remember(found) {
  await change("prints", {}, (all) => {
    for (const [id, p] of Object.entries(found)) all[id] = { ...all[id], ...p, t: Date.now() };
    const ids = Object.keys(all);
    if (ids.length > 1200) for (const id of ids.sort((a, b) => all[a].t - all[b].t).slice(0, ids.length - 900)) delete all[id];
  });
}

async function coverPrint(url) {
  const u = new URL(url);
  u.searchParams.set("name", "small");
  const res = await fetch(u, { credentials: "omit" });
  if (!res.ok) return "";
  const img = await createImageBitmap(await res.blob());
  const k = Math.min(1, 192 / Math.max(img.width, img.height));
  const w = Math.max(8, Math.round(img.width * k)), h = Math.max(8, Math.round(img.height * k));
  const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
  c.drawImage(img, 0, 0, w, h);
  img.close();
  return UFMatch.fingerprint(c.getImageData(0, 0, w, h).data, w, h);
}

async function covers(items) {
  const known = (await chrome.storage.local.get("prints")).prints || {};
  const todo = items.filter((i) => from(i.url, "pbs.twimg.com") && known[i.mediaId]?.cover === undefined).slice(0, 80);
  const found = {};
  const next = async () => {
    for (let i; (i = todo.shift()); ) {
      try { found[i.mediaId] = { cover: await coverPrint(i.url) }; } catch { found[i.mediaId] = { cover: "" }; }
    }
  };
  await Promise.all([next(), next(), next(), next()]);
  if (Object.keys(found).length) await remember(found);
}

let room = null;
async function frames(items) {
  const todo = items.filter((i) => from(i.url, "video.twimg.com")).slice(0, 12);
  if (!todo.length) return;
  room ||= (async () => {
    if (!(await chrome.offscreen.hasDocument())) await chrome.offscreen.createDocument({ url: "src/bg/frames.html", reasons: ["BLOBS"], justification: "Compares a few frames of two videos to see if they are copies." });
  })().catch((e) => { room = null; throw e; });
  await room;
  const found = await chrome.runtime.sendMessage({ to: "frames", items: todo });
  if (found) await remember(found);
}

async function save(r) {
  const best = (r.mp4 || []).find((v) => from(v.url, "video.twimg.com"));
  if (!best) return { error: "none" };
  const filename = UFTopics.fileName(r);
  let downloadId;
  try { downloadId = await chrome.downloads.download({ url: best.url, filename, conflictAction: "uniquify", saveAs: false }); }
  catch { return { error: "failed" }; }
  await change("saved", {}, (all) => { all[r.mediaId] = { record: r, file: filename, downloadId, at: Date.now(), state: "saving" }; });
  // A small file can finish before the line above is written.
  const [now] = await chrome.downloads.search({ id: downloadId });
  if (now && now.state !== "in_progress") await settle(downloadId, now.state === "complete" ? "done" : "failed", now.filename);
  return { downloadId };
}
const settle = (id, state, file) => change("saved", {}, (all) => {
  for (const s of Object.values(all)) if (s.downloadId === id) { s.state = state; if (file) s.file = file; }
});
chrome.downloads.onChanged.addListener(async (d) => {
  if (d.state?.current === "complete") {
    const [f] = await chrome.downloads.search({ id: d.id });
    settle(d.id, "done", f?.filename);
  } else if (d.state?.current === "interrupted") settle(d.id, "failed");
});

/** Keeps what was seen, newest 8,000. */
const seen = (items) => change("seen", {}, (all) => {
  for (const [id, cover, ms] of items) all[id] = [Date.now(), cover, ms];
  const ids = Object.keys(all);
  if (ids.length > 8500) for (const id of ids.sort((a, b) => all[a][0] - all[b][0]).slice(0, ids.length - 8000)) delete all[id];
});
/** Hides or brings back one video or one person. */
const hide = ({ what, id, on }) => change("hidden", { videos: {}, people: {} }, (all) => {
  if (what !== "videos" && what !== "people") return;
  if (on) all[what][id] = Date.now(); else delete all[what][id];
});

const jobs = {
  seen: (m) => seen(m.items),
  forget: () => change("seen", {}, (all) => { for (const k of Object.keys(all)) delete all[k]; }),
  hide,
  covers: (m) => covers(m.items),
  frames: (m) => frames(m.items),
  save: (m) => save(m.record),
  show: async (m) => {
    const [f] = await chrome.downloads.search({ id: m.downloadId });
    if (!f || !f.exists) return { error: "gone" };
    chrome.downloads.show(m.downloadId);
    return {};
  },
};
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !sender.tab || !Object.hasOwn(jobs, m?.job)) return;
  jobs[m.job](m).then((r) => reply(r || {}), () => reply({ error: "failed" }));
  return true;
});
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { toggle: true }).catch(() => chrome.tabs.create({ url: "https://x.com/home" }));
});
