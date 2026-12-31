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
await finish();
