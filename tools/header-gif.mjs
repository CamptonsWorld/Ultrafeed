// Records docs/header.gif, the picture at the top of the README, and docs/watch.webp: the real extension on the stand-in x.com,
// with the website's drawn sample videos and today's briefing. Needs Playwright, ffmpeg and gifsicle.
//   node tools/header-gif.mjs news.json
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { POSTS, NEXT } from "../test/server.mjs";
import { page, state, ctx, web, home, worker } from "../test/setup.mjs";

const W = 1320, H = 760, FPS = 10, OUT = "docs/header.gif";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "uf-gif-"));
const NAMES = ["aurora", "pines", "sea", "balloons", "city", "jelly", "rocket", "train"];
state.file = (f) => { const m = /^20(\d)\d*\.(jpg|mp4)$/.exec(f); return m && path.resolve(`docs/media/${NAMES[m[1]]}.${m[2]}`); };
const post = (n, who, k, text, s) => [n, who, "20" + NAMES.indexOf(k), text, 960, 540, s * 1000];
const aurora = [
  post(1, "northcabin", "aurora", "Northern lights over the lake in Abisko Sweden tonight #aurora", 48),
  post(2, "skywatch", "aurora", "Unreal. Abisko Sweden right now #aurora", 48),
  post(3, "dailyclips", "aurora", "northern lights, Abisko Sweden", 48),
  post(4, "tentnotes", "pines", "Second view of the northern lights from our tent in Abisko Sweden #aurora", 31),
];
const show = (l) => { POSTS.splice(0, 99, ...l); NEXT.length = 0; };
const feed = [...aurora, post(5, "saltandsail", "sea", "Last light, sailing home", 22), post(6, "dunesballoons", "balloons", "Morning flight over the dunes", 64), post(7, "padcam", "rocket", "Liftoff", 75), post(8, "alpinerail", "train", "The red train in fresh snow", 41), post(9, "deepblue", "jelly", "Jellyfish drifting by", 52), post(10, "citynights", "city", "The city after dark", 37)];
const night = [...aurora, post(7, "padcam", "rocket", "Night sky launch", 75), post(10, "citynights", "city", "Night sky over the city", 37)];

// The briefing as published, with a story that won't be old news next week in front.
const news = JSON.parse(fs.readFileSync(process.argv[2]));
const lead = Math.max(0, news.stories.findIndex((s) => s.topic === "america" || /reactor/i.test(s.title)));
news.stories.unshift(...news.stories.splice(lead, 1)); news.made = new Date(Date.now() - 6e5).toISOString();
state.news = path.join(tmp, "news.json"); fs.writeFileSync(state.news, JSON.stringify(news));

const frames = [];
const cdp = await ctx.newCDPSession(page);
let on = false;
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); if (on) frames.push({ t: metadata.timestamp, data }); });
/** Films a scene. The time between scenes, such as a page loading, is left out. */
const scenes = [];
async function film(ms, act = async () => {}) {
  frames.length = 0; on = true;
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 96, maxWidth: W, maxHeight: H });
  const end = Date.now() + ms; await act(); await page.waitForTimeout(Math.max(0, end - Date.now()));
  on = false; await cdp.send("Page.stopScreencast");
  // A still picture sends no frames, so the last one stands until the scene is over.
  scenes.push([...frames, { ...frames.at(-1), t: Math.max(frames.at(-1).t, end / 1000) }]);
}
const body = (y) => page.evaluate((y) => new Promise((ok) => { const b = document.querySelector("ultra-feed").shadowRoot.querySelector(".body"), a = b.scrollTop, t = performance.now(); (function go() { const k = Math.min(1, (performance.now() - t) / 900), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; b.scrollTop = a + (y - a) * e; k < 1 ? requestAnimationFrame(go) : ok(); })(); }), y);
const playing = () => page.waitForFunction(() => { const v = [...document.querySelector("ultra-feed").shadowRoot.querySelectorAll(".clip video")]; return v.length && v.every((x) => x.currentTime > .3); });

await page.setViewportSize({ width: W, height: H });
show(feed);
await page.goto("https://x.com/home"); await page.locator(".clip").nth(4).waitFor(); await page.mouse.move(5, H - 5);
await page.waitForTimeout(1500); await playing();
await film(3600, async () => { await page.waitForTimeout(1300); await body(330); });
await body(0); show(night);
await film(1500, async () => { const q = page.getByPlaceholder("Topic or @name"); await q.click(); await q.pressSequentially("night sky", { delay: 90 }); });
// A video that's been seen is left out next time, so forget these.
await page.waitForTimeout(600); await worker.evaluate(() => chrome.storage.local.remove("seen"));
await page.keyboard.press("Enter"); await page.waitForURL(/search/); await page.locator(".clip").nth(3).waitFor(); await page.mouse.move(5, H - 5); await page.waitForTimeout(1800);
await film(2800);
await page.keyboard.press("3"); await page.locator(".col").nth(1).waitFor(); await page.waitForTimeout(1800);
await film(2200);
await page.keyboard.press("2"); await page.locator(".clip").first().waitFor(); await page.locator(".clip .screen").first().hover(); await page.waitForTimeout(200);
await page.keyboard.press("4"); await page.waitForTimeout(1500); await page.mouse.move(5, H - 5); await page.waitForTimeout(2500);
await film(2300);
await page.screenshot({ path: path.join(tmp, "watch.png") });
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(tmp, "watch.png"), "-c:v", "libwebp", "-quality", "82", "docs/watch.webp"]);
await page.keyboard.press("6"); await page.locator(".story").first().waitFor(); await page.waitForTimeout(800);
await film(4600, async () => { await page.waitForTimeout(1900); await body(430); });

// Even frames from each scene, by the time they were drawn.
let n = 0;
for (const s of scenes) {
  const end = s.at(-1).t;
  for (let t = s[0].t, i = 0; t <= end; t += 1 / FPS) { while (s[i + 1]?.t <= t) i++; fs.writeFileSync(path.join(tmp, String(n++).padStart(4, "0") + ".jpg"), Buffer.from(s[i].data, "base64")); }
  console.log("scene ends at", (n / FPS).toFixed(1), "from", s.length, "frames");
}
const raw = path.join(tmp, "raw.gif");
execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(tmp, "%04d.jpg"), "-vf", "scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", raw]);
execFileSync("gifsicle", ["-O3", "--lossy=60", raw, "-o", OUT]);
console.log(OUT, (fs.statSync(OUT).size / 1e6).toFixed(1) + " MB");
await ctx.close(); web.close(); fs.rmSync(home, { recursive: true, force: true }); fs.rmSync(tmp, { recursive: true, force: true });
process.exit();
