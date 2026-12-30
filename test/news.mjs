import assert from "node:assert";
import { page, worker, state, get, until, step, shot, finish } from "./setup.mjs";
const asks = () => state.hits.filter((h) => h.startsWith("raw.githubusercontent.com")).length;
const news = () => page.getByRole("button", { name: "News", exact: true });

await step("says so when the briefing can't load, and tries again", async () => {
  state.noNews = true;
  await page.goto("https://x.com/home"); await page.locator(".clip").first().waitFor();
  await news().click();
  await page.getByText("The briefing didn't load").waitFor();
  state.noNews = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await page.locator(".story").first().waitFor();
});
await step("shows both sides, why it matters and the sources, and drops a one-sided story", async () => {
  assert.equal(await page.locator(".story").count(), 2);
  const text = await page.locator(".news").innerText();
  for (const t of ["It's fair", "It's too little", "Why it matters", "like the plan.", "River Post", "Today's isn't out yet"]) assert.ok(text.includes(t), t);
  assert.ok(!text.includes("ONE SIDED"));
  assert.equal(await page.locator(".story a").first().getAttribute("rel"), "noopener noreferrer");
});
await step("topics narrow the list", async () => {
  await page.getByRole("button", { name: "AI", exact: true }).click();
  await until(async () => (await page.locator(".story").count()) === 1, "one AI story");
  await page.getByRole("button", { name: "All", exact: true }).click();
  await until(async () => (await page.locator(".story").count()) === 2, "both again");
});
await step("opens from what's kept, and Refresh checks again without reloading X", async () => {
  await page.goto("https://x.com/home"); await page.locator(".clip").first().waitFor();
  const before = asks(), loads = state.hits.filter((h) => h === "x.com/home").length;
  await page.keyboard.press("6"); await page.locator(".story").first().waitFor();
  assert.equal(asks(), before);
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await until(() => asks() === before + 1, "one more check");
  assert.equal(state.hits.filter((h) => h === "x.com/home").length, loads);
});
await step("a dot marks an update, and only the story that changed says New", async () => {
  assert.equal(await news().evaluate((n) => n.classList.contains("new")), false);
  await page.keyboard.press("1"); await page.locator(".clip").first().waitFor();
  await worker.evaluate(async () => { const { news } = await chrome.storage.local.get("news"); news.brief.made += 6e4; news.brief.stories[1].title = "A second library joins"; await chrome.storage.local.set({ news }); });
  await until(() => news().evaluate((n) => n.classList.contains("new")), "the dot");
  await page.keyboard.press("6");
  await until(async () => (await page.locator(".story b").count()) === 1, "one story marked New");
  assert.match(await page.locator(".story", { has: page.locator("b") }).innerText(), /A second library joins/);
  assert.equal(await page.locator(".brief b").count(), 1);
});
await step("Find videos opens one search", async () => {
  await page.keyboard.press("6");
  await page.getByRole("button", { name: "Find videos" }).click();
  await page.waitForURL(/\/search\?q=river%20deal/);
  assert.equal(state.hits.filter((h) => h.startsWith("x.com/search")).length, 1);
});
await step("works on Pinterest, whose rules block outside requests", async () => {
  await page.goto("https://www.pinterest.com/"); await page.locator(".clip").first().waitFor();
  await page.keyboard.press("6"); await page.locator(".story").first().waitFor();
});
if (process.env.NEWS_FILE) await step("draws the real briefing", async () => {
  state.news = process.env.NEWS_FILE;
  await page.goto("https://x.com/home"); await page.locator(".clip").first().waitFor();
  await page.keyboard.press("6"); await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await until(async () => (await page.locator(".story").count()) > 4, "the real stories");
  const scroll = (y) => page.evaluate((y) => { document.querySelector("ultra-feed").shadowRoot.querySelector(".body").scrollTop = y; }, y);
  const wide = () => page.evaluate(() => { const b = document.querySelector("ultra-feed").shadowRoot.querySelector(".body"); return b.scrollWidth - b.clientWidth; });
  for (const [name, width, height] of [["news", 1920, 1000], ["news-laptop", 1320, 800], ["news-tablet", 900, 900], ["news-narrow", 430, 900]]) {
    await page.setViewportSize({ width, height }); await scroll(0); await page.waitForTimeout(350); await shot(name);
    assert.equal(await wide(), 0, name + " scrolls sideways");
  }
  await page.setViewportSize({ width: 1920, height: 1000 }); await scroll(560); await page.waitForTimeout(250); await shot("news-poll");
  await page.locator(".brief button").nth(2).click(); await page.waitForTimeout(900); await shot("news-2");
  assert.equal(await page.locator(".brief button").nth(2).getAttribute("aria-current"), "true");
});
await finish();
