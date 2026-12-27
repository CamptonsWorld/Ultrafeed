import assert from "node:assert";
import { page, worker, state, get, until, step, shot, finish } from "./setup.mjs";
const shown = () => page.evaluate(() => [...document.querySelectorAll(".post")].filter((p) => p.checkVisibility()).map((p) => p.id));
const seen = (sel) => page.locator(sel).first().isVisible();
const FOLLOWED = ["ana", "mygroup", "ben", "cy", "pro"], ALL = 15;
const ui = (sel, o) => page.locator("ultra-face").locator(sel, o);
const chip = (name) => ui(".picks button", { hasText: name });
const same = (want, what) => until(async () => JSON.stringify(await shown()) === JSON.stringify(want), what, 6000).catch(async () => assert.deepEqual(await shown(), want));
const press = () => worker.evaluate(async () => { const [t] = (await chrome.tabs.query({ active: true })); await chrome.action.onClicked.dispatch(t); });
const cleaned = () => page.waitForFunction(() => document.querySelector("[data-uf-hidden]"));

await step("Facebook's home opens as its newest-first Feeds page", async () => {
  await page.goto("https://www.facebook.com/").catch(() => {});
  await page.waitForURL(/filter=all&sk=h_chr/);
});
await step("only friends and groups are left; Pages you follow go, a friend in professional mode stays", async () => {
  await cleaned();
  await same(FOLLOWED, "friends and groups");
  await shot("facebook-feed");
});
await step("the tabs, side menus, stories and Menu are gone; search, chats, bell and profile stay", async () => {
  for (const s of ["[aria-label=Facebook][role=navigation]", "[aria-label=Feeds]", "[role=complementary]", "[aria-label=Stories]", "[aria-label=Menu]"]) assert.equal(await seen(s), false, s);
  for (const s of ["[role=banner] input", "[aria-label=Messenger]", "[aria-label=Notifications]", "[aria-label='Your profile']"]) assert.equal(await seen(s), true, s);
});
await step("the Filter holds every choice, counts what's hidden, and can show it", async () => {
  await ui("#filter").click();
  assert.deepEqual(await ui(".picks button[aria-pressed=true]").allInnerTexts(), ["Friends", "Groups"]);
  assert.match(await chip("Pages").innerText(), /2 hidden/);
  await shot("facebook-filter");
  await ui("#peek").click(); assert.equal((await shown()).length, ALL);
  await ui("#peek").click(); assert.equal((await shown()).length, 5);
});
await step("Pages and Ads come back at once, without leaving the page", async () => {
  await chip("Pages").click(); await same([...FOLLOWED.slice(0, 4), "page", "page2", "pro"], "pages too");
  await chip("Ads").click(); await until(async () => (await shown()).includes("shop"), "ads");
  assert.deepEqual((await get("filter:facebook"))["filter:facebook"].pages, true);
});
await step("one kind alone opens Facebook's own page for it, and the last one can't be turned off", async () => {
  await ui("#reset").click(); await same(FOLLOWED, "reset");
  await chip("Groups").click(); await page.waitForURL(/filter=friends&sk=h_chr/);
  await chip("Friends").waitFor(); await same(["ana", "ben", "cy", "pro"], "friends only");
  await chip("Friends").click({ force: true }); assert.equal(await chip("Friends").getAttribute("aria-pressed"), "true");
});
await step("Stories, Reels and menus bring back Facebook's Home and its parts", async () => {
  await chip("Stories").click(); await page.waitForURL("https://www.facebook.com/");
  await until(() => seen("[aria-label=Stories]"), "stories"); assert.equal(await seen("#reels"), false);
  await chip("Reels").click(); await until(() => seen("#reels"), "reels");
  await chip("menus").click(); await until(() => seen("[aria-label=Shortcuts]"), "menus");
  await chip("Right column").click(); await until(() => seen("[role=complementary]"), "column");
  assert.equal(await ui("#note").isVisible(), true);
  await ui("#reset").click(); await page.waitForURL(/filter=all&sk=h_chr/); await same(FOLLOWED, "reset");
  await ui("#filter").press("Escape"); assert.equal(await ui("#panel").isVisible(), false);
});
await step("a box reused for another post is judged again, both ways", async () => {
  await page.evaluate(() => { const a = document.querySelector("#stranger"), b = document.querySelector("#ana"); window.kept = [a.firstChild, b.firstChild]; a.replaceChildren(window.kept[1]); b.replaceChildren(window.kept[0]); });
  await until(async () => { const s = await shown(); return s.includes("stranger") && !s.includes("ana"); }, "swapped");
});
await step("pressing Home inside Facebook comes back to the clean feed", async () => {
  await page.locator('a[aria-label=Facebook]').click();
  await page.waitForURL(/sk=h_chr/);
  await cleaned(); await same(FOLLOWED, "clean again");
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
  await until(async () => (await shown()).length === ALL, "all posts back");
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
