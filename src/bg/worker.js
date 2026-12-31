// Saves files, fingerprints covers and frames, and opens Ultrafeed. Talks only to the sites' media hosts, and GitHub for the daily briefing.
importScripts("../lib/match.js", "../lib/topics.js", "../lib/news.js", "../lib/claude.js", "../lib/friends.js");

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
const { SITES } = UFTopics;
const MEDIA = Object.values(SITES).flatMap((s) => s.media), IMAGES = Object.values(SITES).flatMap((s) => s.images);
const from = (url, hosts) => { try { const u = new URL(url); return u.protocol === "https:" && hosts.includes(u.hostname); } catch { return false; } };

async function remember(found) {
  await change("prints", {}, (all) => {
    for (const [id, p] of Object.entries(found)) all[id] = { ...all[id], ...p, t: Date.now() };
    const ids = Object.keys(all);
    if (ids.length > 1200) for (const id of ids.sort((a, b) => all[a].t - all[b].t).slice(0, ids.length - 900)) delete all[id];
  });
}

async function coverPrint(url) {
  const u = new URL(url);
  if (u.hostname === "pbs.twimg.com") u.searchParams.set("name", "small");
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
  const todo = items.filter((i) => from(i.url, IMAGES) && known[i.mediaId]?.cover === undefined).slice(0, 80);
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
/** The hidden page where videos can be opened and drawn. */
const openRoom = () =>
  (room ||= (async () => {
    if (!(await chrome.offscreen.hasDocument())) await chrome.offscreen.createDocument({ url: "src/bg/frames.html", reasons: ["BLOBS"], justification: "Compares a few frames of two videos to see if they are copies, and draws a few onto a picture or a GIF when asked." });
  })().catch((e) => { room = null; throw e; }));
async function frames(items) {
  const todo = items.filter((i) => from(i.url, MEDIA)).slice(0, 12);
  if (!todo.length) return;
  await openRoom();
  const found = await chrome.runtime.sendMessage({ to: "frames", items: todo });
  if (found) await remember(found);
}

/** For a video that came only as a stream: the first MP4 beside it that really exists. */
async function beside(r) {
  for (const url of from(r.hls, MEDIA) ? SITES[r.site || "x"].mp4From(r.hls) : []) {
    try {
      const res = await fetch(url, { credentials: "omit", headers: { Range: "bytes=0-1" }, signal: AbortSignal.timeout(8000) });
      res.body?.cancel();
      if (res.ok && !/text|xml|json/.test(res.headers.get("content-type") || "")) return { url };
    } catch { /* try the next */ }
  }
  return null;
}

/** What to draw a video from: a file big enough to read what's on screen, then the smallest, then its cover. */
async function drawn(r) {
  const files = (r?.mp4 || []).filter((v) => from(v.url, MEDIA));
  const clear = files.findLast((v) => Math.min(v.w, v.h) >= 360) || files[0] || (r?.hls ? await beside(r) : null);
  await openRoom();
  return { videos: [...new Set([clear?.url, files.at(-1)?.url].filter(Boolean))], cover: from(r?.poster, IMAGES) ? r.poster : "" };
}
/** Six moments of a video on one picture, or the one showing now. Its cover when the file can't be read. */
async function picture(to, r, at = 0) {
  const png = await chrome.runtime.sendMessage({ to, ...(await drawn(r)), at: Number(at) || 0 });
  return png ? { png } : { error: "none" };
}
/** Makes a GIF and saves it beside the MP4s. Answers once the file is there. */
async function gif({ record: r, at, seconds }) {
  if (r.locked) return { error: "locked" };
  const url = await chrome.runtime.sendMessage({ to: "gif", ...(await drawn(r)), at: Number(at) || 0, seconds: Math.min(10, Math.max(1, Number(seconds) || 6)) });
  if (!url) return { error: "none" };
  try {
    const downloadId = await chrome.downloads.download({ url, filename: UFTopics.fileName(r, "Ultrafeed", "gif"), conflictAction: "uniquify", saveAs: false });
    for (let i = 0; i < 100; i++) {
      const [f] = await chrome.downloads.search({ id: downloadId });
      if (f?.state === "complete") return { downloadId };
      if (!f || f.state === "interrupted") break;
      await new Promise((ok) => setTimeout(ok, 100));
    }
    return { error: "failed" };
  } catch { return { error: "failed" }; }
  finally { chrome.runtime.sendMessage({ to: "gif-done", url }).catch(() => {}); }
}

async function save(r) {
  const best = (r.mp4 || []).find((v) => from(v.url, MEDIA)) || (await beside(r));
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
// ---- Claude -------------------------------------------------------------------------------------

/** Opens a new chat, or one the person picked, and leaves the message for page.js to put in its box. Nothing is sent. */
let handing = Promise.resolve();
function toClaude({ text, png, to }, tab) {
  text = String(text).slice(0, 4000);
  const url = UFClaude.place(to || ""), what = { text, png: String(png || ""), to: url, at: Date.now() };
  const job = handing.then(async () => {
    // The tab that has that chat open already, when there is one.
    if (url) for (const t of await chrome.tabs.query({ url: "https://claude.ai/*" })) {
      if (UFClaude.place(t.url) !== url) continue;
      const got = await chrome.tabs.sendMessage(t.id, { draft: what }).catch(() => null);
      if (!got?.ok) continue;
      await chrome.tabs.update(t.id, { active: true });
      await chrome.windows.update(t.windowId, { focused: true });
      return {};
    }
    const made = await go(tab, url || UFClaude.url(text));
    await chrome.storage.session.set({ ["draft:" + made.id]: what });
    return {};
  });
  handing = job.catch(() => {});
  return job;
}
/** What was meant for this tab, once. */
async function draft({ at }, tab) {
  await handing;
  const key = "draft:" + tab.id, d = (await chrome.storage.session.get(key))[key];
  if (!d) return {};
  if (Date.now() - d.at > 10 * 60000) { await chrome.storage.session.remove(key); return {}; }
  // Signing in, or a page on the way, comes first.
  if (d.to ? UFClaude.place(at) !== d.to : !/^https:\/\/claude\.ai\/new\b/.test(at)) return { wait: true };
  await chrome.storage.session.remove(key);
  return { draft: d };
}
/** Remembers the names and addresses of chats, newest first. "here" is the one that's open; "listed" are in Claude's own sidebar. */
const places = ({ here, listed = [] }) => change("places", [], (all) => {
  const put = (p, at, opened) => {
    const url = UFClaude.place(p?.url || ""), name = String(p?.name || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!url) return;
    const had = all.find((x) => x.url === url);
    if (had) { if (name && !had.named) had.name = name; if (p.named) { had.name = name || had.name; had.named = true; } if (opened) had.at = at; }
    else if (name) all.push({ url, name, at, ...(p.named ? { named: true } : {}) });
  };
  listed.slice(0, 40).forEach((p, i) => put(p, Date.now() - 864e5 - i * 1000));
  if (here) put(here, Date.now(), true);
  all.sort((a, b) => b.at - a.at).splice(80);
});

// ---- A friend -----------------------------------------------------------------------------------

/** Opens the small chat window, at one friend's chat or at the list, and leaves the link for send.js to put in the box. Nothing is sent. */
let calling = Promise.resolve();
function friend({ app, text, to }, tab) {
  const chat = UFFriends.place(to || "");
  if (!Object.hasOwn(INBOXES, app) || (to && chat?.app !== app)) return { error: "failed" };
  const job = calling.then(async () => {
    await openChat(app, tab, { url: chat?.url || "", link: { text: String(text).slice(0, 2000), to: chat?.url || "", at: Date.now() } });
    return {};
  });
  calling = job.catch(() => {});
  return job;
}
/** Whether a tab is that app's small chat window. The full-page inbox never gets a link by surprise. */
const isChat = async (app, tab) => Object.hasOwn(INBOXES, app) && (await chrome.storage.session.get("chats")).chats?.[app] === tab.windowId;
async function friendLink({ app }, tab) {
  await calling;
  const key = "friend:" + app, link = (await chrome.storage.session.get(key))[key];
  return link && Date.now() - link.at < 10 * 60000 && (await isChat(app, tab)) ? { link } : {};
}
/** The link is in a box, or was called off. The chat it went to is kept by name, so next time it's one press. */
async function friendDone({ app, url, name }, tab) {
  if (!(await isChat(app, tab))) return;
  await chrome.storage.session.remove("friend:" + app);
  const chat = UFFriends.place(url || "");
  if (chat?.app !== app) return;
  await change("friends", [], (all) => {
    const had = all.find((f) => f.url === chat.url);
    name = String(name || "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (had) { had.at = Date.now(); if (name) had.name = name; } else all.push({ ...chat, name, at: Date.now() });
    all.sort((a, b) => b.at - a.at).splice(30);
  });
}
const friendForget = ({ url }) => change("friends", [], (all) => { const i = all.findIndex((f) => f.url === url); if (i >= 0) all.splice(i, 1); });

/** Hearts, or un-hearts, videos. Each keeps its record, its topic, and when. */
const keep = ({ items, off }) => change("hearts", {}, (all) => {
  for (const id of off || []) delete all[id];
  for (const h of items || []) if (h?.record?.mediaId) all[h.record.mediaId] = { record: h.record, topic: String(h.topic).slice(0, 40), at: Number(h.at) || Date.now() };
});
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

/** Gets the day's briefing, at most twice an hour unless asked. Nothing about the person is sent. */
async function news({ force }) {
  const kept = (await chrome.storage.local.get("news")).news;
  if (!force && kept && Date.now() - kept.got < 30 * 60000) return {};
  const res = await fetch(UFNews.URL, { credentials: "omit", cache: "no-cache", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(12000) });
  if (!res.ok) return { error: "failed" };
  const { brief } = UFNews.read(await res.json());
  if (!brief) return { error: "failed" };
  await chrome.storage.local.set({ news: { got: Date.now(), brief } });
  return {};
}

const jobs = {
  sheet: (m) => picture("sheet", m.record),
  still: (m) => picture("still", m.record, m.at),
  gif,
  claude: toClaude,
  draft,
  friend,
  "friend-link": friendLink,
  "friend-done": friendDone,
  "friend-forget": friendForget,
  places: (m) => places(m),
  news,
  seen: (m) => seen(m.items),
  forget: () => change("seen", {}, (all) => { for (const k of Object.keys(all)) delete all[k]; }),
  hide,
  keep,
  open: async (m, tab) => openSite(m.site || (await lastSite()), tab),
  inbox: (m, tab) => openInbox(m.id, tab),
  chat: (m, tab) => openChat(m.id, tab),
  small: async (_, tab) => ({ yes: (await chrome.windows.get(tab.windowId)).type === "popup" }),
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
  Promise.resolve(jobs[m.job](m, sender.tab)).then((r) => reply(r || {}), () => reply({ error: "failed" }));
  return true;
});

// ---- The fast way in ----------------------------------------------------------------------------

/** Goes to Ultrafeed on a site: the tab that already has it, or a new one. */
async function openSite(id, tab, path) {
  const site = SITES[id] || SITES.x;
  await chrome.storage.local.set({ [site.id === "x" ? "plain" : "plain:" + site.id]: false });
  if (path) return void (await go(tab, site.origin + path));
  const tabs = (await chrome.tabs.query({})).filter((t) => { try { const u = new URL(t.url); return site.owns(u.hostname) && site.covers(u.pathname + u.search); } catch { return false; } });
  const there = tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
  if (!there) return void (await go(tab, site.origin + site.home));
  await chrome.tabs.update(there.id, { active: true });
  await chrome.windows.update(there.windowId, { focused: true });
  chrome.tabs.sendMessage(there.id, { show: true }).catch(() => chrome.tabs.reload(there.id));
}
const go = (tab, url) => chrome.tabs.create({ url, ...(tab ? { index: tab.index + 1, windowId: tab.windowId } : {}) });

const INBOXES = {
  messenger: { page: "https://www.facebook.com/messages/", here: /^https:\/\/www\.facebook\.com\/(messages|login)/, plain: "plain:facebook" },
  instagram: { page: "https://www.instagram.com/direct/inbox/", tabs: "https://www.instagram.com/direct/*", here: /^https:\/\/www\.instagram\.com\/(direct|accounts)\//, plain: "plain:instagram" },
};
/** Goes to an inbox, or the one used last: the tab that already has it, or a new one. */
async function openInbox(id, tab) {
  if (!Object.hasOwn(INBOXES, id)) id = (await chrome.storage.local.get("inbox")).inbox || "messenger";
  const box = INBOXES[id];
  await chrome.storage.local.set({ inbox: id, [box.plain]: false });
  // The small chat windows are apart from this.
  const [there] = (await chrome.tabs.query({ url: box.tabs || box.page + "*", windowType: "normal" })).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  if (!there) return void (await go(tab, box.page));
  await chrome.tabs.update(there.id, { active: true });
  await chrome.windows.update(there.windowId, { focused: true });
}

/** Opens an inbox as a small window at the bottom right of the one it's asked from, or brings that window to the front.
 *  url: the one chat to open. link: what send.js should put in its box. */
async function openChat(id, tab, { url = "", link } = {}) {
  if (!Object.hasOwn(INBOXES, id)) return;
  const { chats = {} } = await chrome.storage.session.get("chats");
  await chrome.storage.local.set({ inbox: id });
  const key = "friend:" + id;
  if (link) await chrome.storage.session.set({ [key]: link });
  if (chats[id]) try {
    const [t] = await chrome.tabs.query({ windowId: chats[id] });
    if (url ? UFFriends.place(t.url || "")?.url !== url : !INBOXES[id].here.test(t.url || "")) await chrome.tabs.update(t.id, { url: url || INBOXES[id].page });
    // A page from before an update or a reload of Ultrafeed doesn't answer. Loading it again does.
    else if (link) await chrome.tabs.sendMessage(t.id, { friend: true }).catch(() => chrome.tabs.reload(t.id));
    return void (await chrome.windows.update(chats[id], { focused: true, state: "normal" }));
  } catch { /* it was closed */ }
  // A link left from a window that was closed doesn't turn up in the next one.
  if (!link) await chrome.storage.session.remove(key);
  // The other chat's window, or the browser window they asked from, says where this one goes.
  const by = await chrome.windows.get(tab.windowId);
  const { chatSize = { width: 420, height: 640 } } = await chrome.storage.local.get("chatSize");
  const size = { width: Math.min(chatSize.width, by.width), height: Math.min(chatSize.height, by.height) };
  const spot = by.type === "popup" ? { left: by.left, top: by.top } : { left: by.left + by.width - size.width - 24, top: by.top + by.height - size.height - 24 };
  const box = { url: url || INBOXES[id].page, type: "popup", ...size };
  const made = await chrome.windows.create({ ...box, ...spot }).catch(() => chrome.windows.create(box));
  await chrome.storage.session.set({ chats: { ...(await chrome.storage.session.get("chats")).chats, [id]: made.id } });
}
// A chat window made bigger or smaller opens that size next time.
chrome.windows.onBoundsChanged.addListener(async (w) => {
  const { chats = {} } = await chrome.storage.session.get("chats");
  if (w.state === "normal" && Object.values(chats).includes(w.id)) await chrome.storage.local.set({ chatSize: { width: w.width, height: w.height } });
});
const lastSite = async () => (await chrome.storage.local.get("site")).site || "x";

// The toolbar button and Alt+U. On a covered page they switch to the plain site and back; anywhere else they open Ultrafeed.
chrome.action.onClicked.addListener(async (tab) => {
  const got = await chrome.tabs.sendMessage(tab.id, { toggle: true }).catch(() => null);
  if (!got?.ok) await openSite(await lastSite(), tab);
});

// "uf" and a space in the address bar. "uf storm" hunts on the site used last; "uf pin storm" and "uf x storm" pick one.
async function asked(text) {
  const m = /^\s*(?:(x|pin|pins|pinterest)\b)?\s*([\s\S]*)$/i.exec(text);
  const id = m[1] ? (m[1].toLowerCase() === "x" ? "x" : "pinterest") : await lastSite();
  return { id, words: UFTopics.clean(m[2]) };
}
const xml = (s) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
  const { id, words } = await asked(text);
  chrome.omnibox.setDefaultSuggestion({ description: words ? `Hunt ${SITES[id].name} for ${xml(words)}` : `Open Ultrafeed on ${SITES[id].name}` });
  const other = id === "x" ? "pinterest" : "x";
  suggest([{ content: `${other} ${words}`.trim() + (words ? "" : " "), description: words ? `Hunt ${SITES[other].name} for ${xml(words)}` : `Open Ultrafeed on ${SITES[other].name}` }]);
});
chrome.omnibox.onInputEntered.addListener(async (text, where) => {
  const { id, words } = await asked(text);
  const site = SITES[id];
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!words) return openSite(id, tab);
  const { sort = "top" } = await chrome.storage.local.get("sort");
  const url = site.origin + site.searchPath(site.toQuery(words), sort);
  await chrome.storage.local.set({ [id === "x" ? "plain" : "plain:" + id]: false });
  if (where === "currentTab" && tab) return chrome.tabs.update(tab.id, { url });
  return chrome.tabs.create({ url, active: where !== "newBackgroundTab" });
});

// The first time it's added, the guide's last page says so. Updates and reloads open nothing.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("Install Guide.html") });
});
