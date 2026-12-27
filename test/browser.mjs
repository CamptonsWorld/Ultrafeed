// Loads the real extension in Chromium against the stand-in x.com.
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert";
import { serve } from "./server.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const ext = path.resolve(new URL("..", import.meta.url).pathname);
const shots = process.env.SHOTS;
const state = { hits: [], app: "old", limit: false, empty: false };
const web = await serve(state);
const home = fs.mkdtempSync(path.join(os.tmpdir(), "uf-"));
const dl = path.join(home, "Downloads");
fs.mkdirSync(path.join(home, "p/Default"), { recursive: true });
fs.writeFileSync(path.join(home, "p/Default/Preferences"), JSON.stringify({ download: { default_directory: dl, prompt_for_download: false } }));
const launch = () => chromium.launchPersistentContext(path.join(home, "p"), { channel: "chromium", viewport: { width: 1320, height: 840 }, colorScheme: process.env.LIGHT ? "light" : "dark", ignoreHTTPSErrors: true, acceptDownloads: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--no-proxy-server", "--ignore-certificate-errors", `--host-resolver-rules=MAP x.com:443 127.0.0.1:${web.port},MAP *.twimg.com:443 127.0.0.1:${web.port}`] });
const ctx = await launch();
const page = ctx.pages()[0] || (await ctx.newPage());
// Playwright takes over downloads. Hand them back to Chromium so names and folders are the real ones.
await (await ctx.newCDPSession(page)).send("Browser.setDownloadBehavior", { behavior: "default" });
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error" && /ultrafeed|extension/i.test(m.text())) errors.push(m.text()); });
const worker = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
const get = (k) => worker.evaluate((k) => chrome.storage.local.get(k), k);
const until = async (fn, what, ms = 20000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) { if (shots) await page.screenshot({ path: shots + "/fail.png" }); throw new Error("Timed out: " + what); } await page.waitForTimeout(150); } };
let n = 0;
const step = async (name, fn) => { try { await fn(); console.log(`ok ${++n} ${name}`); } catch (e) { console.log(`not ok ${++n} ${name}\n  ${e.message}`); process.exitCode = 1; } };
const shot = (name) => (shots ? page.screenshot({ path: `${shots}/${name}.png` }) : null);
const searches = () => state.hits.filter((h) => h.startsWith("x.com/search")).length;

await step("covers x.com/home and shows the feed's videos", async () => {
  await page.goto("https://x.com/home");
  await page.locator(".clip").first().waitFor();
  assert.equal(await page.getByText("4,821").count() > 0, true);
  assert.equal(await page.evaluate(() => document.elementFromPoint(300, 400).tagName), "ULTRA-FEED");
});
await step("one press opens one X search for videos only", async () => {
  await page.getByLabel("Topic").fill("tornado");
  await page.getByLabel("Topic").press("Enter");
  await page.waitForURL(/\/search\?q=tornado%20filter%3Anative_video/);
  await page.locator(".clip").first().waitFor();
  assert.equal(searches(), 1);
});
await step("groups the shared, trimmed and letterboxed copies, best one first", async () => {
  await until(() => page.getByText("4 copies · best one shown").count(), "4 copies", 12000);
  const all = await get("topics");
  assert.equal(all.topics[0].items.length, 7);
});
await step("puts the other angle in the same moment, and leaves the rest alone", async () => {
  await page.getByText("Same moment").waitFor();
  assert.equal(await page.locator(".moment .clip").count(), 2);
  assert.equal(await page.locator(".body .clip").count(), 4);
});
await step("hides likes, captions and ads", async () => {
  const text = await page.locator(".uf").innerText();
  assert.ok(!/4,821|likes|takes the roof|shelters|adbrand/i.test(text), text);
  await shot("hunt");
});
await step("keys never reach X", async () => {
  await page.locator(".bar .grow").click({ force: true, position: { x: 1, y: 0 } }).catch(() => {});
  await page.keyboard.press("l");
  assert.equal(await page.evaluate(() => window.liked), undefined);
});
await step("saves the MP4 into Downloads/Ultrafeed under a readable name", async () => {
  await page.locator(".moment .clip").first().getByRole("button", { name: /Save MP4/ }).click();
  await until(async () => Object.values((await get("saved")).saved || {})[0]?.state === "done", "saved");
  const s = Object.values((await get("saved")).saved)[0];
  assert.equal(s.record.h, 720);
  assert.match(s.file.replaceAll("\\", "/"), /Ultrafeed\/stormlena_\d{4}-\d\d-\d\d_\d+\.mp4$/);
  await page.locator(".moment .clip").first().getByRole("button", { name: "Saved" }).waitFor();
});
await step("greys out the button when the creator turned downloads off", async () => {
  assert.equal(await page.locator('.clip button[title="The creator turned downloads off"]').isDisabled(), true);
});
await step("More loads one more batch, once", async () => {
  const before = state.hits.filter((h) => h.includes("SearchTimeline")).length;
  await page.getByRole("button", { name: "More" }).click();
  await until(async () => (await page.locator(".body .clip").count()) === 5, "a fifth clip", 9000);
  assert.equal(state.hits.filter((h) => h.includes("SearchTimeline")).length, before + 1);
});
const tile = (fn) => page.evaluate(`(${fn})(document.querySelector("ultra-feed").shadowRoot.querySelector(".clip video"))`);
await step("one video plays by itself, muted, while it's in view", async () => {
  await until(() => tile((v) => v && !v.paused && v.muted && v.currentTime > 0.2), "autoplay");
  assert.equal(await page.locator(".clip video").count(), 1);
});
await step("Autoplay and Sound switch, and stick", async () => {
  await page.getByRole("button", { name: "Autoplay" }).click();
  await until(async () => (await page.locator(".clip video").count()) === 0, "autoplay off");
  await page.keyboard.press("m");
  await page.getByRole("button", { name: "Sound", exact: true }).waitFor();
  const { player } = await get("player");
  assert.equal(player.autoplay, false); assert.equal(player.muted, false);
});
await step("plays a video in place", async () => {
  await page.getByRole("button", { name: "Play video from @gardenfan" }).click();
  await until(() => page.evaluate(() => { const v = document.querySelector("ultra-feed").shadowRoot.querySelector("video"); return v && !v.muted && v.currentTime > 0.2; }), "playing with sound");
});
await step("Watch, Deck and Saved all draw", async () => {
  await page.getByRole("button", { name: "Watch", exact: true }).click();
  await page.getByText("1 of 5").waitFor();
  await page.keyboard.press("ArrowDown");
  await page.getByText("2 of 5").waitFor();
  assert.equal(await page.evaluate(() => document.querySelector("ultra-feed").shadowRoot.querySelector(".watch .pl").dataset.look), "line");
  for (const look of ["Hairline", "Rail", "Deck bar", "Dock"]) {
    await page.getByRole("button", { name: "View", exact: true }).click();
    if (look === "Rail") await shot("view");
    await page.getByRole("button", { name: look, exact: true }).click();
    await page.keyboard.press("Escape");
    await page.mouse.move(500 + look.length * 9, 400);
    await page.waitForTimeout(350); await shot("watch-" + look.replace(" ", "").toLowerCase());
  }
  const watched = () => page.evaluate(() => document.querySelector("ultra-feed").shadowRoot.querySelector(".watch video").currentTime);
  const at = await watched(); await page.keyboard.press("ArrowRight");
  await until(async () => (await watched()) >= at + 4.5, "five seconds on", 3000);
  await page.getByRole("button", { name: "Full screen" }).click();
  await until(() => page.evaluate(() => !!document.fullscreenElement), "full screen");
  await page.keyboard.press("ArrowDown"); await page.getByText("3 of 5").waitFor();
  assert.ok(await page.evaluate(() => !!document.fullscreenElement));
  await page.evaluate(() => document.exitFullscreen());
  await page.getByRole("button", { name: "Deck" }).click();
  await until(async () => (await page.locator(".col").count()) === 2, "two columns");
  await page.waitForTimeout(300); await shot("deck");
  await page.getByRole("button", { name: "Saved", exact: true }).first().click();
  await until(async () => (await page.locator(".body .clip").count()) === 1, "one saved clip");
  await shot("saved");
});
await step("hides a person with an undo, and a length with a way back", async () => {
  await page.getByRole("button", { name: "Hunt", exact: true }).click();
  await until(async () => (await page.locator(".body .clip").count()) === 5, "five clips");
  await page.locator(".clip", { hasText: "@gardenfan" }).hover();
  await page.locator(".clip", { hasText: "@gardenfan" }).getByRole("button", { name: "Hide", exact: true }).click();
  await shot("hide");
  await page.getByRole("button", { name: "Hide @gardenfan" }).click();
  await until(async () => (await page.locator(".body .clip").count()) === 4, "four clips");
  await page.getByRole("button", { name: "Undo" }).click();
  await until(async () => (await page.locator(".body .clip").count()) === 5, "five again");
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("button", { name: "Over 5 min" }).click();
  await page.getByText("Nothing here fits").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Any length" }).click();
  await until(async () => (await page.locator(".body .clip").count()) === 5, "all lengths");
});
await step("Refresh asks X once more and leaves out what's been seen", async () => {
  await page.locator(".body .clip").last().scrollIntoViewIfNeeded();
  await until(async () => Object.keys((await get("seen")).seen || {}).length === 7, "seven seen", 9000).catch(async (e) => { throw new Error(e.message + JSON.stringify((await get("seen")).seen)); });
  const before = searches();
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await page.getByText(/You've seen all/).waitFor();
  assert.equal(searches(), before + 1);
  await shot("seen");
  await page.getByRole("button", { name: "Show them again" }).click();
  await until(async () => (await page.locator(".body .clip").count()) >= 4, "shown again");
});
await step("Feed goes back to the home feed, and Refresh loads it again", async () => {
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await page.waitForURL("https://x.com/home");
  await page.getByText(/You've seen all/).waitFor();
  const loads = () => state.hits.filter((h) => h === "x.com/home").length, before = loads();
  await page.keyboard.press("r");
  await until(() => loads() === before + 1, "one more load");
  await page.getByText(/You've seen all/).waitFor();
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("button", { name: "Forget what I've seen" }).click();
  await page.locator(".clip").first().waitFor();
  await shot("feed");
});
await step("the feed keeps filling as it's scrolled, and nothing above moves", async () => {
  state.deep = true;
  await page.goto("https://x.com/home");
  const parts = () => state.hits.filter((h) => h.includes("SearchTimeline")).length;
  const at = (k) => page.evaluate((k) => { const b = document.querySelector("ultra-feed").shadowRoot.querySelector(".body"); const c = [...b.querySelectorAll(".clip a")].slice(0, 8).map((a) => a.textContent); return k ? (b.scrollTop = b.scrollHeight, c) : c; }, k);
  await until(async () => (await page.locator(".body .clip").count()) >= 12, "filled past the first screen", 15000);
  await at(true); await page.waitForTimeout(500); const top = await at();
  for (let i = 0; i < 3; i++) { const had = await page.locator(".body .clip").count(); await page.mouse.move(600, 500); await page.mouse.wheel(0, 9000); await until(async () => (await page.locator(".body .clip").count()) > had, "more under " + had, 12000); }
  assert.deepEqual(await at(), top);
  await shot("deep");
  // Left alone, it stops after a few steps.
  await page.getByRole("button", { name: "View", exact: true }).click(); await page.getByRole("button", { name: "Over 5 min" }).click(); await page.keyboard.press("Escape");
  const from = parts(); await page.waitForTimeout(17500); const rest = parts();
  assert.ok(rest - from <= 7, `took ${rest - from} steps`);
  await page.waitForTimeout(3000); assert.equal(parts(), rest);
  await page.getByRole("button", { name: "Any length" }).click();
});
await step("Watch keeps going past the last video", async () => {
  await page.goto("https://x.com/nasa/status/1"); await page.waitForTimeout(400);
  await worker.evaluate(() => chrome.storage.local.set({ seen: {} }));
  await page.goto("https://x.com/home"); await page.locator(".clip").first().waitFor();
  await page.keyboard.press("4");
  await page.locator(".watch").waitFor();
  const n = () => page.locator(".info span").innerText().then((t) => t.split(" of ").map(Number));
  const [, first] = await n();
  for (let i = 0; i < first + 1; i++) { await page.keyboard.press("ArrowDown"); await page.waitForTimeout(60); }
  await until(async () => { const [a, b] = await n(); return a > first && b > first; }, "past the end", 15000);
  state.deep = false;
  await page.goto("https://x.com/nasa/status/1"); await page.waitForTimeout(400);
  await worker.evaluate(() => chrome.storage.local.set({ seen: {} }));
  await page.goto("https://x.com/search?q=tornado%20filter%3Anative_video"); await page.locator(".clip").first().waitFor();
});
await step("Plain X is one press away, and stays", async () => {
  await page.getByRole("button", { name: "Plain X" }).click();
  assert.notEqual(await page.evaluate(() => document.elementFromPoint(300, 300).tagName), "ULTRA-FEED");
  await page.reload();
  await page.locator(".back button").waitFor();
  await page.locator(".back button").click();
  await page.locator(".clip").first().waitFor();
});
await step("posts and sign-in pages stay X's own", async () => {
  await page.goto("https://x.com/nasa/status/1");
  await page.locator(".back").waitFor();
  assert.equal(await page.locator(".uf").count(), 0);
  await page.goto("https://x.com/i/flow/login");
  await page.waitForTimeout(500);
  assert.equal(await page.locator(".back").count(), 0);
});
await step("stops when X says slow down", async () => {
  state.limit = true;
  await page.goto("https://x.com/search?q=tornado%20filter%3Anative_video");
  await page.getByText("X asked for a pause").waitFor();
  const before = searches();
  await page.getByLabel("Topic").fill("snow"); await page.getByLabel("Topic").press("Enter");
  await page.waitForTimeout(500);
  assert.equal(searches(), before);
  state.limit = false;
  await worker.evaluate(() => chrome.storage.local.set({ pauseUntil: 0 }));
});
await step("reads X's rewritten app too, and survives it redrawing the page", async () => {
  state.app = "new";
  await page.getByLabel("Topic").fill("barn storm"); await page.getByLabel("Topic").press("Enter");
  await page.waitForURL(/barn%20storm/);
  await until(() => page.getByText("4 copies · best one shown").count(), "4 copies", 12000);
  await until(async () => (await get("topics")).topics[0].items.length === 7, "seven stored videos", 5000);
});
await step("says so when it can't read the page", async () => {
  state.empty = true;
  await page.goto("https://x.com/home");
  await page.getByText("Ultrafeed can't read this page").waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "Open plain X" }).click();
  assert.equal(await page.locator(".uf").count(), 0);
});
await step("no errors along the way", async () => assert.deepEqual(errors, []));
await ctx.close(); web.close(); fs.rmSync(home, { recursive: true, force: true });
process.exit();
