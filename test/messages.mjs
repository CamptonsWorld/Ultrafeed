// Messenger and Instagram messages, and getting between them and the videos.
import assert from "node:assert";
import { ctx, page, worker, state, get, until, step, shot, shots, finish } from "./setup.mjs";
const at = (part) => until(async () => { for (const p of ctx.pages()) if (p.url().includes(part) && (await p.evaluate(() => document.visibilityState)) === "visible") return p; }, "a tab in front at " + part, 8000);
const rail = (p) => p.locator("ultra-inbox nav");
const width = (p) => p.evaluate(() => document.querySelector("ultra-inbox")?.getBoundingClientRect().width || 0);
const press = () => worker.evaluate(async () => { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); await chrome.action.onClicked.dispatch(t); });
let fb, ig;

await step("Messages in the bar opens Messenger, with a way to Instagram and back to the videos", async () => {
  await page.goto("https://x.com/home");
  await page.getByRole("button", { name: "Messages", exact: true }).click();
  fb = await at("facebook.com/messages/");
  const ui = fb.locator("ultra-face");
  await ui.locator("#insta").waitFor();
  assert.equal(await ui.locator("#filter").isVisible(), false);
  assert.equal(await fb.locator("[aria-label=Chats]").isVisible(), true);
  if (shots) await fb.screenshot({ path: shots + "/messenger.png" });
  await ui.locator("#insta").click();
  ig = await at("instagram.com/direct/inbox/");
});
await step("Ultrafeed's strip stands exactly where Instagram's menu was, and the chats don't move", async () => {
  await rail(ig).waitFor();
  assert.equal(await width(ig), 72);
  assert.equal(await ig.locator("#menu").isVisible(), false);
  assert.equal(await ig.evaluate(() => document.querySelector("#list").getBoundingClientRect().left), 72);
  if (!process.env.LIGHT) assert.equal(await ig.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(9, 9, 11)");
  await ig.locator("[role=textbox]").fill("On my way"); assert.equal(await ig.locator("[role=textbox]").innerText(), "On my way");
  if (shots) await ig.screenshot({ path: shots + "/instagram.png" });
});
await step("each switch goes to the tab that's already open", async () => {
  const n = ctx.pages().length;
  await ig.locator("ultra-inbox #messenger").click(); assert.equal(await at("facebook.com/messages/"), fb);
  await fb.locator("ultra-face #insta").click(); assert.equal(await at("instagram.com/direct/"), ig);
  await ig.locator("ultra-inbox #videos").click(); assert.equal(await at("x.com/home"), page);
  await page.getByRole("button", { name: "Messages", exact: true }).click(); assert.equal(await at("instagram.com/direct/"), ig, "the inbox used last");
  assert.equal(ctx.pages().length, n);
});
await step("Plain and Alt+U give Instagram's menu back, and it sticks until Messages is pressed", async () => {
  await ig.locator("ultra-inbox #plain").click();
  await until(() => ig.locator("#menu").isVisible(), "menu"); assert.equal(await rail(ig).isVisible(), false);
  assert.equal((await get("plain:instagram"))["plain:instagram"], true);
  await ig.reload(); await ig.waitForTimeout(400); assert.equal(await rail(ig).isVisible(), false);
  await press(); await rail(ig).waitFor();
});
await step("the rest of Instagram is left alone, and coming back to the inbox brings the strip back", async () => {
  await ig.evaluate(() => { history.pushState({}, "", "/explore/"); document.body.append(document.createElement("u")); });
  await until(() => ig.locator("#menu").isVisible(), "menu"); assert.equal(await rail(ig).isVisible(), false);
  assert.equal(await ig.evaluate(() => document.documentElement.classList.contains("uf-dm")), false);
  await ig.locator('#menu a[href="/direct/inbox/"]').click(); await rail(ig).waitFor();
});
await step("a wide menu gets a wide strip, and a narrow window stays Instagram's own", async () => {
  state.wideMenu = true; await ig.reload(); await until(async () => (await width(ig)) === 244, "wide strip");
  await ig.setViewportSize({ width: 600, height: 800 }); await until(async () => !(await rail(ig).isVisible()), "no strip");
});
await step("in a narrow Messenger the bar stays off the box you type in", async () => {
  await fb.bringToFront(); await fb.setViewportSize({ width: 800, height: 800 });
  assert.ok(await fb.evaluate(() => document.querySelector("ultra-face").getBoundingClientRect().top) < 20);
});
await step("a round button at the bottom right opens a small chat window there, and brings it back", async () => {
  const windows = () => worker.evaluate(async () => (await chrome.windows.getAll({ populate: true })).map((w) => ({ id: w.id, type: w.type, w: w.width, h: w.height, right: w.left + w.width, bottom: w.top + w.height, url: w.tabs[0].url || w.tabs[0].pendingUrl })));
  const small = async (part) => until(async () => (await windows()).find((w) => w.type === "popup" && w.url.includes(part)), "a chat window at " + part);
  const tab = (part) => until(async () => { for (const p of ctx.pages()) if (p.url().includes(part) && p !== fb && p !== ig) return p; }, "its page");
  await page.bringToFront();
  const before = await worker.evaluate(async () => { const [t] = await chrome.tabs.query({ active: true, url: "https://x.com/*" }); const w = await chrome.windows.get(t.windowId); return { right: w.left + w.width, bottom: w.top + w.height }; });
  // Playwright gives every window the test's own size, so the size asked for is what's checked.
  await worker.evaluate(() => { self.asked = []; const make = chrome.windows.create.bind(chrome.windows); chrome.windows.create = (o) => (self.asked.push(o), make(o)); return chrome.storage.local.set({ "plain:instagram": true }); });
  const asked = () => worker.evaluate(() => self.asked.at(-1));
  if (shots) await page.screenshot({ path: shots + "/bubbles.png" });
  await page.getByRole("button", { name: "Messenger", exact: true }).click();
  await small("facebook.com/messages");
  const w = await asked(); assert.deepEqual([w.width, w.height, before.right - w.left - w.width, before.bottom - w.top - w.height], [420, 640, 24, 24]);
  const chat = await tab("facebook.com/messages"); await chat.setViewportSize({ width: 404, height: 600 }); const ui = chat.locator("ultra-face");
  await ui.locator("#insta").waitFor();
  for (const id of ["#videos", "#feed", "#plain", "#filter"]) assert.equal(await ui.locator(id).isVisible(), false, id);
  assert.deepEqual(await chat.evaluate(() => { const r = document.querySelector("ultra-face").getBoundingClientRect(); return [r.left, r.top, r.width === innerWidth, r.height]; }), [0, 0, true, 56]);
  if (shots) await chat.screenshot({ path: shots + "/chat-messenger.png" });
  await ui.locator("#insta").click();
  await small("instagram.com/direct"); assert.equal((await windows()).filter((x) => x.type === "popup").length, 2);
  const insta = await tab("instagram.com/direct"); await insta.setViewportSize({ width: 404, height: 600 }); await rail(insta).waitFor();
  assert.ok(await insta.evaluate(() => { const r = document.querySelector("ultra-inbox").getBoundingClientRect(); return r.height === 51 || r.height === 50; }));
  if (shots) await insta.screenshot({ path: shots + "/chat-instagram.png" });
  await page.getByRole("button", { name: "Messenger", exact: true }).click(); await page.waitForTimeout(500);
  assert.equal((await windows()).filter((x) => x.type === "popup").length, 2, "the same windows again");
  await chat.close(); await page.getByRole("button", { name: "Messenger", exact: true }).click(); await small("facebook.com/messages");
  // The tab's own inbox isn't confused with the small window.
  await page.getByRole("button", { name: "Messages", exact: true }).click(); await until(() => fb.evaluate(() => document.visibilityState === "visible"), "the full page");
});
await finish();
