// The heart, the Saved area it fills, and reading a post without leaving.
import assert from "node:assert";
import fs from "node:fs";
import { ctx, page, dl, get, worker, until, step, shot, finish } from "./setup.mjs";
await page.goto("https://x.com/search?q=tornado%20filter%3Anative_video");
await page.getByText("4 copies · best one shown").waitFor({ timeout: 12000 });
const clip = (who) => page.locator(".clip", { hasText: who }), heart = (who) => clip(who).locator(".foot .heart");
const hearts = async () => Object.values((await get("hearts")).hearts || {});
const item = (name) => page.locator(".more").getByRole("menuitem", { name });
const saved = () => page.getByRole("group", { name: "Mode" }).getByRole("button", { name: "Saved" }).click();
const shelves = () => page.evaluate(() => [...document.querySelector("ultra-feed").shadowRoot.querySelectorAll(".shelf")].map((s) => [s.querySelector("h2").textContent, s.querySelectorAll(".clip").length]));
await step("no words on any button in the row, and each says what it is when pointed at", async () => {
  const keys = await clip("@gardenfan").locator(".foot .key").evaluateAll((l) => l.map((k) => [k.innerText, !!k.title, !!k.getAttribute("aria-label")]));
  assert.deepEqual(keys, Array(5).fill(["", true, true]));
});
await step("the heart comes first, then Claude, the link and more", async () => {
  assert.deepEqual(await clip("@gardenfan").locator(".foot > .key").evaluateAll((l) => l.map((k) => k.className.split(" ").at(-1))), ["heart", "to-claude", "copy", "dots"]);
});
await step("the header has a picture on every button, and stays on one line", async () => {
  for (const width of [1920, 1601, 1440, 1301, 1024]) {
    await page.setViewportSize({ width, height: 840 }); await page.waitForTimeout(250);
    const got = await page.locator(".bar").evaluate((b) => ({ h: b.offsetHeight, bare: [...b.querySelectorAll("button")].filter((k) => k.offsetWidth && !k.querySelector(".flat")).map((k) => k.textContent), cut: [...b.querySelectorAll("button")].filter((k) => k.scrollWidth > k.offsetWidth + 1).length, find: b.querySelector("input").offsetWidth }));
    assert.ok(got.h < 75 && got.cut === 0 && got.find > 100 && got.bare.join() === "Top first", width + JSON.stringify(got));
  }
  await page.setViewportSize({ width: 1320, height: 840 }); await page.waitForTimeout(250);
});
await step("the button beside the @ opens the whole post, with no replies and no counts", async () => {
  const c = clip("@tallvideo"), b = c.locator(".open");
  const [at, open] = [await c.locator(".at").boundingBox(), await b.boundingBox()];
  assert.ok(open.x >= at.x + at.width - 5 && open.x - at.x - at.width < 8, "right beside the name");
  await b.click(); await c.locator(".words").waitFor();
  const text = await c.locator(".words").innerText();
  assert.ok(text.includes("a minute & nobody was hurt") && text.includes("The end.") && text.length > 850, text);
  assert.ok(!/t\.co|4,?821|like|repl/i.test(text), text);
  assert.equal(await c.locator(".words a").getAttribute("href"), "https://www.weather.gov/oun/devils");
  await page.waitForTimeout(300); await shot("words");
  await b.click(); await c.locator(".words").waitFor({ state: "hidden" });
});
await step("the heart keeps a video in Saved, sorted by topic, and downloads nothing", async () => {
  await heart("@gardenfan").click(); await page.getByText("Saved in ").waitFor();
  await heart("@tallvideo").click(); await heart("@stormlena").click();
  await until(async () => (await hearts()).length === 3, "three kept");
  assert.equal(await heart("@gardenfan").getAttribute("aria-pressed"), "true");
  assert.equal(fs.existsSync(dl + "/Ultrafeed"), false);
  await page.mouse.move(5, 700); await page.waitForTimeout(500); await shot("heart");
  // No bubble behind any of them, on or off.
  const backs = await page.locator(".foot .key").evaluateAll((l) => [...new Set(l.map((k) => { const s = getComputedStyle(k); return s.backgroundColor + s.borderTopWidth + s.boxShadow; }))]);
  assert.deepEqual(backs, ["rgba(0, 0, 0, 0)0pxnone"]);
  await saved(); await until(async () => (await shelves()).reduce((n, s) => n + s[1], 0) === 3, "all three");
});
await step("a video moves to another topic, or a new one", async () => {
  await clip("@gardenfan").locator(".dots").click(); await item("Move to another topic").click();
  await page.waitForTimeout(150); await shot("move");
  const b = await page.locator(".more").boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= 840 && b.x + b.width <= 1320, JSON.stringify(b));
  await page.locator(".names").hover(); await page.mouse.wheel(0, 200); await page.waitForTimeout(150); assert.equal(await page.locator(".more").count(), 1);
  await page.getByLabel("New topic").fill("Cat reactions"); await page.keyboard.press("Enter");
  await until(async () => (await hearts()).some((h) => h.topic === "Cat reactions" && h.record.handle === "gardenfan"), "moved");
  await page.waitForTimeout(200); assert.ok((await shelves()).some(([n, k]) => n === "Cat reactions" && k === 1));
  await shot("saved");
  await clip("@gardenfan").locator(".dots").click(); await item("Move to another topic").click(); await page.keyboard.press("Escape"); assert.equal(await page.locator(".more").count(), 0);
});
await step("Copy list copies every video shown, by topic, with its link", async () => {
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "https://x.com" });
  const copied = async () => { await page.getByRole("button", { name: "Copy list" }).click(); await page.getByText("copied. Paste the list anywhere.").first().waitFor(); return page.evaluate(() => navigator.clipboard.readText()); };
  const all = await copied();
  assert.equal(all.match(/https:\/\/x\.com\/\w+\/status\/\d+/g)?.length, 3, all);
  assert.ok(/^Cat reactions\n1\. @gardenfan: /m.test(all) && all.includes("Weather and nature\n1. @"), all);
  await page.getByLabel("Topic", { exact: true }).fill("gardenfan"); await until(async () => (await shelves()).length === 1, "searched");
  const one = await copied(); assert.ok(one.startsWith("Cat reactions\n1. @gardenfan") && !one.includes("2."), one);
  await page.getByLabel("Topic", { exact: true }).fill(""); await until(async () => (await shelves()).length > 1, "all again"); await shot("copy-list");
});
await step("one topic at a time, and Watch plays only that one", async () => {
  await page.getByRole("button", { name: /^Weather and nature/ }).click();
  await until(async () => (await shelves()).length === 1, "one topic"); assert.equal((await shelves())[0][0], "Weather and nature");
  await page.getByRole("group", { name: "Mode" }).getByRole("button", { name: "Watch" }).click();
  await page.locator(".watch .info", { hasText: "1 of 2" }).waitFor();
  assert.equal(await page.locator(".watch .heart").getAttribute("aria-pressed"), "true"); await page.mouse.move(500, 400); await page.waitForTimeout(250); await shot("watch");
});
await step("taking a heart off removes it, with an undo, and it's all there after a restart", async () => {
  await saved(); await heart("@gardenfan").click(); await until(async () => (await hearts()).length === 2, "one less");
  await page.getByRole("button", { name: "Undo" }).click(); await until(async () => (await hearts()).length === 3, "back");
  await worker.evaluate(() => chrome.storage.local.set({ seen: {} }));
  await page.goto("https://x.com/home"); await clip("@gardenfan").waitFor();
  assert.equal(await heart("@gardenfan").getAttribute("aria-pressed"), "true");
  await clip("@gardenfan").locator(".screen").hover(); await page.waitForTimeout(500);
  await page.keyboard.press("l"); await until(async () => (await hearts()).length === 2, "L takes it off");
  await page.keyboard.press("t"); await clip("@gardenfan").locator(".words").waitFor();
  assert.equal(await page.evaluate(() => window.liked), undefined);
});
await step("MP4s saved before hearts existed are in Saved too, under a topic", async () => {
  const [h] = await hearts();
  await worker.evaluate((r) => chrome.storage.local.set({ saved: { old1: { record: { ...r, mediaId: "old1", key: r.id + ":old1", text: "New GPU for machine learning", tags: [] }, downloadId: 1, at: 5, state: "done" } } }), h.record);
  await saved(); await until(async () => (await shelves()).some(([n]) => n === "AI"), "an AI topic");
});
await finish();
