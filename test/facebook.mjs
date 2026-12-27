import assert from "node:assert";
import { page, worker, state, get, until, step, shot, finish } from "./setup.mjs";
const shown = () => page.evaluate(() => [...document.querySelectorAll(".post")].filter((p) => p.checkVisibility()).map((p) => p.id));
const seen = (sel) => page.locator(sel).first().isVisible();
const FOLLOWED = ["ana", "mygroup", "ben", "cy", "page"];
const press = () => worker.evaluate(async () => { const [t] = (await chrome.tabs.query({ active: true })); await chrome.action.onClicked.dispatch(t); });
const cleaned = () => page.waitForFunction(() => document.querySelector("[data-uf-hidden]"));

await step("Facebook's home opens as its newest-first Feeds page", async () => {
  await page.goto("https://www.facebook.com/").catch(() => {});
  await page.waitForURL(/filter=all&sk=h_chr/);
});
await step("only posts from friends, pages and groups you follow are left", async () => {
  await cleaned();
  assert.deepEqual(await shown(), FOLLOWED);
  await shot("facebook-feed");
});
await step("the tabs, side menus, stories and Menu are gone; search, chats, bell and profile stay", async () => {
  for (const s of ["[aria-label=Facebook][role=navigation]", "[aria-label=Feeds]", "[role=complementary]", "[aria-label=Stories]", "[aria-label=Menu]"]) assert.equal(await seen(s), false, s);
  for (const s of ["[role=banner] input", "[aria-label=Messenger]", "[aria-label=Notifications]", "[aria-label='Your profile']"]) assert.equal(await seen(s), true, s);
});
await step("the hidden count shows what was left out", async () => {
  const mid = await page.evaluate(() => { const r = document.querySelector("ultra-face").getBoundingClientRect(); return [r.right - 90, r.top + 18]; });
  await page.mouse.click(...mid);
  await until(async () => (await shown()).length === 13, "all shown"); await shot("facebook-peek");
  await page.mouse.click(...mid);
  await until(async () => (await shown()).length === 5, "hidden again");
});
await step("a box reused for another post is judged again, both ways", async () => {
  await page.evaluate(() => { const a = document.querySelector("#stranger"), b = document.querySelector("#ana"); window.kept = [a.firstChild, b.firstChild]; a.replaceChildren(window.kept[1]); b.replaceChildren(window.kept[0]); });
  await until(async () => { const s = await shown(); return s.includes("stranger") && !s.includes("ana"); }, "swapped");
});
await step("pressing Home inside Facebook comes back to the clean feed", async () => {
  await page.locator('a[aria-label=Facebook]').click();
  await page.waitForURL(/sk=h_chr/);
  await cleaned(); assert.deepEqual(await shown(), FOLLOWED);
});
await step("Messenger keeps its chat list, Marketplace chats and chat info", async () => {
  await page.goto("https://www.facebook.com/messages/");
  await page.waitForFunction(() => document.documentElement.classList.contains("uf-fb"));
  for (const s of ["[aria-label=Chats]", "[role=main]", "[role=complementary]"]) assert.equal(await seen(s), true, s);
  assert.equal(await seen("[aria-label=Facebook][role=navigation]"), false);
  await shot("facebook-messenger");
});
await step("the toolbar button shows plain Facebook, stays that way, and comes back", async () => {
  await page.goto("https://www.facebook.com/?filter=all&sk=h_chr"); await cleaned();
  await press();
  await until(async () => (await shown()).length === 13, "all posts back");
  assert.equal(await seen("[role=complementary]"), true);
  assert.equal((await get("plain:facebook"))["plain:facebook"], true);
  await page.goto("https://www.facebook.com/"); await page.waitForTimeout(500);
  assert.ok(!page.url().includes("sk="), "plain Facebook keeps its own home");
  await press(); await page.waitForURL(/sk=h_chr/);
});
await step("nothing is added to the sign-in page", async () => {
  state.out = true;
  await page.goto("https://www.facebook.com/?filter=all&sk=h_chr"); await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => !document.querySelector("ultra-face")?.checkVisibility()), true);
  state.out = false;
});
await finish();
