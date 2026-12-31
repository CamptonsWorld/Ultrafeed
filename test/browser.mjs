import assert from "node:assert";
import { page, worker, state, get, until, step, shot, finish } from "./setup.mjs";
const searches = () => state.hits.filter((h) => h.startsWith("x.com/search")).length;

// One at a time here. test/together.mjs covers every video at once.
await worker.evaluate(() => chrome.storage.local.set({ player: { all: false } }));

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
  await page.keyboard.press("j"); await page.keyboard.press("l"); await page.keyboard.press("l");
  assert.equal(await page.evaluate(() => window.liked), undefined);
});
await step("saves the MP4 into Downloads/Ultrafeed under a readable name", async () => {
  // The row under a video is pictures only. Save MP4 is in its ⋯ menu.
  assert.deepEqual(await page.locator(".moment .clip").first().locator(".foot .key").allInnerTexts(), ["", "", "", "", ""]);
  const dots = page.locator(".moment .clip").first().locator(".dots");
  await dots.click(); await page.getByRole("menuitem", { name: "Save MP4" }).click();
  await page.getByText("Saved to Downloads › Ultrafeed.").waitFor();
  await page.getByRole("button", { name: "Show in folder", exact: true }).waitFor();
  await until(async () => Object.values((await get("saved")).saved || {})[0]?.state === "done", "saved");
  const s = Object.values((await get("saved")).saved)[0];
  assert.equal(s.record.h, 720);
  assert.match(s.file.replaceAll("\\", "/"), /Ultrafeed\/stormlena_\d{4}-\d\d-\d\d_\d+\.mp4$/);
  await dots.click(); await page.getByRole("menuitem", { name: "Show the MP4 in its folder" }).waitFor(); await page.keyboard.press("Escape");
});
await step("greys out the button when the creator turned downloads off", async () => {
  await page.locator(".clip", { hasText: "@tallvideo" }).locator(".dots").click();
  assert.equal(await page.getByRole("menuitem", { name: "Save MP4" }).isDisabled(), true); await page.keyboard.press("Escape");
});
await step("More loads one more batch, once", async () => {
  const before = state.hits.filter((h) => h.includes("SearchTimeline")).length;
  await page.getByRole("button", { name: "More", exact: true }).click();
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
await step("Save sits beside Play on hover, before and while it plays", async () => {
  const c = page.locator(".clip", { hasText: "@gardenfan" });
  await c.locator(".screen").hover();
  const got = await page.evaluate(() => {
    const root = document.querySelector("ultra-feed").shadowRoot, bar = root.querySelector(".clip .pl");
    const box = (q) => bar.querySelector(q).getBoundingClientRect(), w = bar.getBoundingClientRect();
    const keys = [...bar.querySelectorAll(".pk")].filter((k) => k.offsetWidth);
    return { gap: box(".pk-save").left - box(".pk-play").right, names: keys.map((k) => k.getAttribute("aria-label")), out: keys.filter((k) => k.getBoundingClientRect().right > w.right || k.getBoundingClientRect().left < w.left).length, lines: new Set(keys.map((k) => Math.round(k.getBoundingClientRect().top))).size };
  });
  assert.ok(got.gap >= 0 && got.gap < 8, String(got.gap));
  assert.equal(got.out, 0); assert.equal(got.lines, 1);
  for (const n of ["Save the MP4", "Copy link", "Open in Watch"]) assert.ok(got.names.includes(n), n + " in " + got.names);
  await shot("tile-controls");
  // At every tile size the keys stay on one line, inside the picture, without touching.
  for (const px of [0, 188, 230, 270, 312, 420, 460]) {
    const f = await page.evaluate((px) => {
      const bar = document.querySelector("ultra-feed").shadowRoot.querySelector(".clip .pl");
      bar.style.width = px ? px + "px" : "";
      const w = bar.getBoundingClientRect(), keys = [...bar.querySelectorAll(".pk")].filter((k) => k.offsetWidth), b = keys.map((k) => k.getBoundingClientRect());
      const ok = b.every((r, i) => r.left >= w.left && r.right <= w.right && Math.abs(r.top - b[0].top) < 1 && (!i || r.left >= b[i - 1].right)) && keys.every((k) => k.scrollWidth <= k.offsetWidth);
      bar.style.width = "";
      return { px, ok, keys: keys.length };
    }, px);
    assert.ok(f.ok, JSON.stringify(f));
  }
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await c.locator(".pl").getByRole("button", { name: "Copy link" }).click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^https:\/\/x\.com\/gardenfan\/status\/\d+$/);
  await c.locator(".pl").getByRole("button", { name: "Save the MP4" }).click();
  await c.locator(".pl").getByRole("button", { name: "Saved, show in folder" }).waitFor();
  assert.equal(Object.values((await get("saved")).saved).filter((s) => s.record.handle === "gardenfan" && s.state === "done").length, 1);
  const still = page.locator(".clip:not(:has(video))").first();
  await still.locator(".screen").hover();
  await page.waitForTimeout(250); await shot("tile-still");
  assert.equal(await still.locator(".nears").evaluate((n) => getComputedStyle(n).opacity), "1");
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
  await until(async () => (await page.locator(".body .clip").count()) === 2, "two saved clips");
  await shot("saved");
});
await step("hides a person with an undo, and a length with a way back", async () => {
  await page.getByRole("button", { name: "Hunt", exact: true }).click();
  await until(async () => (await page.locator(".body .clip").count()) === 5, "five clips");
  await page.locator(".clip", { hasText: "@gardenfan" }).hover();
  await page.locator(".clip", { hasText: "@gardenfan" }).locator(".dots").click();
  await shot("hide");
  await page.getByRole("menuitem", { name: "Hide @gardenfan" }).click();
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
await finish();
