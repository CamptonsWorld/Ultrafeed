import assert from "node:assert";
import { ctx, page, worker, state, get, until, step, shot, finish } from "./setup.mjs";
const video = (sel) => page.evaluate((sel) => { const v = document.querySelector("ultra-feed").shadowRoot.querySelector(sel + " video"); return v && { t: v.currentTime, src: v.currentSrc, muted: v.muted }; }, sel);
const clips = page.locator(".body .clip");

await step("covers Pinterest's home and shows only the videos in it, repins once", async () => {
  await page.goto("https://www.pinterest.com/");
  await until(async () => (await clips.count()) >= 3, "three clips");
  await page.getByText("2 copies · best one shown").waitFor();
  assert.ok(!/4,821|Buy a wheel|Glaze|Throwing/.test(await page.locator(".uf").innerText()));
  assert.ok(await page.evaluate(() => [...document.querySelector("ultra-feed").shadowRoot.querySelectorAll(".clip img")].some((i) => i.complete && i.naturalWidth > 0)), "covers load");
  await shot("pin-feed");
});
await step("plays by itself, under Pinterest's own media rules", async () => {
  await until(async () => (await video(".clip"))?.t > 0.2, "autoplay");
});
await step("scrolling loads more under", async () => {
  await until(async () => (await clips.count()) === 4, "a fourth clip");
});
await step("a Pin that comes only as a stream still plays and saves", async () => {
  const c = page.locator(".clip", { hasText: "@kilnfan" });
  // Autoplay may have reached it already.
  if (!(await c.locator("video").count())) await c.getByRole("button", { name: /Play video/ }).click();
  await until(async () => { const v = await video(".clip"); return /^blob:/.test(v?.src) && v.t > 0.1; }, "plays the MP4 beside it");
  await c.locator(".dots").click(); await page.getByRole("menuitem", { name: "Save MP4" }).click();
  await until(async () => Object.values((await get("saved")).saved || {})[0]?.state === "done", "saved");
  assert.match(Object.values((await get("saved")).saved)[0].file.replaceAll("\\", "/"), /Ultrafeed\/kilnfan_2026-12-15_900004\.mp4$/);
});
await step("a topic opens one Pinterest video search", async () => {
  await page.getByLabel("Topic").fill("pottery"); await page.getByLabel("Topic").press("Enter");
  await page.waitForURL(/\/search\/videos\/\?q=pottery/);
  await clips.first().waitFor().catch(() => {});
  await until(async () => (await get("topics:pinterest"))["topics:pinterest"]?.[0].items.length >= 4, "kept");
  assert.equal((await get("topics")).topics, undefined, "X's topics stay apart");
});
await step("remembers what was seen here too", async () => {
  await page.goto("https://www.pinterest.com/");
  await until(async () => Object.keys((await get("seen")).seen || {}).some((k) => k.startsWith("pin_a111")), "seen kept", 9000);
  await page.keyboard.press("r"); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /Show \d seen/ }).waitFor();
  await worker.evaluate(() => chrome.storage.local.remove("seen"));
});
await step("reads Pinterest's newer GraphQL pages", async () => {
  state.graph = true;
  await page.goto("https://www.pinterest.com/nobody/"); await worker.evaluate(() => chrome.storage.local.remove("seen"));
  await page.goto("https://www.pinterest.com/");
  await page.getByText("2 copies · best one shown").waitFor();
  state.graph = false;
});
await step("leaves the front page alone when signed out", async () => {
  state.out = true;
  await page.goto("https://www.pinterest.com/");
  await until(async () => (await page.locator(".uf").count()) === 0, "uncovered", 4000);
  assert.equal(await page.evaluate(() => document.body.inert), false);
  state.out = false;
});
await step("stops when Pinterest says slow down", async () => {
  state.limit = true;
  await page.goto("https://www.pinterest.com/search/videos/?q=pottery");
  await page.getByText("Pinterest asked for a pause").waitFor();
  assert.ok((await get("pauseUntil:pinterest"))["pauseUntil:pinterest"] > Date.now()); assert.equal((await get("pauseUntil")).pauseUntil, undefined);
  state.limit = false; await worker.evaluate(() => chrome.storage.local.remove("pauseUntil:pinterest"));
});
const press = (tab) => worker.evaluate(async (u) => { const [t] = (await chrome.tabs.query({})).filter((t) => u ? t.url?.startsWith(u) : !t.url); await chrome.action.onClicked.dispatch(t); }, tab);
await step("the button opens Ultrafeed from any tab, and comes back to the tab that has it", async () => {
  await page.goto("https://www.pinterest.com/"); await page.locator(".uf").waitFor();
  const other = await ctx.newPage(); await other.goto("about:blank");
  const n = ctx.pages().length;
  await press("");
  await until(() => page.evaluate(() => document.visibilityState === "visible"), "back on Pinterest");
  assert.equal(ctx.pages().length, n);
  await page.goto("https://www.pinterest.com/nobody/"); await other.bringToFront();
  const [fresh] = await Promise.all([ctx.waitForEvent("page"), press("")]);
  await fresh.waitForURL("https://www.pinterest.com/"); await fresh.locator(".uf").waitFor();
  await fresh.close(); await other.close();
});
await step("switches site from the top bar", async () => {
  await page.goto("https://www.pinterest.com/"); await page.locator(".uf").waitFor();
  const [x] = await Promise.all([ctx.waitForEvent("page"), page.getByRole("button", { name: "X", exact: true }).click()]);
  await x.waitForURL("https://x.com/home"); await x.locator(".clip").first().waitFor(); await x.close();
});
await step("uf in the address bar hunts, on either site", async () => {
  await page.bringToFront();
  const type = (t) => worker.evaluate((t) => chrome.omnibox.onInputEntered.dispatch(t, "currentTab"), t);
  await type("pin glaze & fire"); await page.waitForURL(/www\.pinterest\.com\/search\/videos\/\?q=glaze%20%26%20fire/);
  await type("x tornado"); await page.waitForURL(/x\.com\/search\?q=tornado%20filter%3Anative_video/);
  await page.locator(".uf").waitFor();
  assert.equal((await worker.evaluate(() => chrome.commands.getAll())).find((c) => c.name === "_execute_action")?.shortcut, "Alt+U");
});
await finish();
