// Every video on screen at once, and what's under each one.
import assert from "node:assert";
import { page, worker, state, get, until, step, shot, finish } from "./setup.mjs";
const vids = () => page.evaluate(() => [...document.querySelector("ultra-feed").shadowRoot.querySelectorAll(".clip")].map((c) => {
  const v = c.querySelector("video"), b = c.querySelector(".screen").getBoundingClientRect(), seen = Math.max(0, Math.min(b.bottom, innerHeight) - Math.max(b.top, 80)) / b.height;
  return { who: c.querySelector(".at")?.textContent, seen, on: !!v && !v.paused && v.currentTime > 0.1, muted: v?.muted, t: v?.currentTime, heard: c.querySelector(".screen").classList.contains("heard"), idle: c.querySelector(".pl")?.classList.contains("idle") };
}));
let lastSeen;
const allOn = (least = 2) => until(async () => { const l = lastSeen = (await vids()).filter((v) => v.seen > 0.7); return l.length >= least && l.every((v) => v.on) && l; }, "every video on screen playing", 9000).catch((e) => { throw new Error(e.message + JSON.stringify(lastSeen)); });
const playAll = page.getByRole("button", { name: "Play all" });

state.deep = true;
await page.goto("https://x.com/home");
await step("every video on screen plays at once, muted, with nothing drawn over it", async () => {
  await until(async () => (await page.locator(".clip").count()) >= 12, "a full screen");
  const l = await allOn();
  assert.ok(l.every((v) => v.muted && v.idle), JSON.stringify(l));
  assert.equal(await playAll.getAttribute("aria-pressed"), "true");
  await shot("all");
});
await step("ones scrolled away stop, and the new ones start", async () => {
  await page.mouse.move(600, 500); await page.mouse.wheel(0, 900);
  await page.waitForTimeout(700);
  await allOn();
  assert.ok((await vids()).filter((v) => v.seen === 0).every((v) => !v.on));
  await page.evaluate(() => { document.querySelector("ultra-feed").shadowRoot.querySelector(".body").scrollTop = 0; });
  await page.waitForTimeout(700); await allOn();
});
await step("only the one pointed at has sound", async () => {
  await page.keyboard.press("m");
  for (const i of [1, 2]) {
    await page.locator(".clip .screen").nth(i).hover();
    await until(async () => { const l = await vids(); return !l[i].muted && l[i].heard && l.filter((v) => v.on && !v.muted).length === 1; }, "sound on " + i);
  }
  // A tile's own sound key, pressed before the pointer has rested there, gives that one the sound.
  await page.evaluate(() => document.querySelector("ultra-feed").shadowRoot.querySelectorAll(".clip")[0].querySelector('.pk[aria-label="Sound on"]').click());
  await until(async () => { const l = await vids(); return !l[0].muted && l.filter((v) => v.on && !v.muted).length === 1; }, "sound moved");
  await allOn();
  await page.keyboard.press("m");
});
await step("a paused one stays paused while the rest go on", async () => {
  await page.locator(".clip .screen").nth(1).hover(); await page.waitForTimeout(400);
  await page.keyboard.press("Space"); await page.waitForTimeout(900);
  assert.equal((await vids())[1].on, false);
  // One that has just started over reads as still for a moment, so look more than once.
  await until(async () => { const l = await vids(); return !l[1].on && l[0].on && l[2].on; }, "the others playing", 3000);
  await page.keyboard.press("Space"); await allOn();
});
await step("the @ and the link are under the video, and each copies with one press", async () => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const c = page.locator(".clip").first(), who = await c.locator(".at").innerText(), clip = () => page.evaluate(() => navigator.clipboard.readText());
  assert.match(who, /^@\w+$/);
  assert.ok(await c.evaluate((n) => n.querySelector(".at").getBoundingClientRect().top >= n.querySelector(".screen").getBoundingClientRect().bottom));
  await c.locator(".copy").click(); await page.getByText("Link copied.").waitFor();
  assert.match(await clip(), new RegExp(`^https://x\\.com/${who.slice(1)}/status/\\d+$`));
  await c.locator(".at").click(); await page.getByText(who + " copied.").waitFor();
  assert.equal(await clip(), who);
});
await step("the row under a video fits at every tile size", async () => {
  for (const size of ["Small", "Large", "Medium"]) {
    await page.getByRole("button", { name: "View", exact: true }).click();
    await page.getByRole("button", { name: size, exact: true }).click(); await page.keyboard.press("Escape");
    await page.mouse.move(5, 835); await page.waitForTimeout(600); await allOn(); await shot("all-" + size.toLowerCase());
    const bad = await page.evaluate(() => [...document.querySelector("ultra-feed").shadowRoot.querySelectorAll(".foot")].filter((f) => { const k = [...f.children].map((x) => x.getBoundingClientRect()), w = f.getBoundingClientRect(); return k.some((r, i) => r.right > w.right + 1 || (i && r.top < k[i - 1].bottom && r.left < k[i - 1].right)) || k[0].width < 80 || k.slice(0, 5).some((r) => Math.abs(r.top + r.height / 2 - k[0].top - k[0].height / 2) > 2) || [...f.querySelectorAll(".key svg")].some((g) => { const a = g.getBoundingClientRect(), b = g.parentNode.getBoundingClientRect(); return a.left < b.left || a.right > b.right; }) || (k.length < 6 && w.height > 40); }).length);
    assert.equal(bad, 0, size);
  }
});
await step("the switch goes back to one at a time, and sticks", async () => {
  await playAll.click();
  await until(async () => (await vids()).filter((v) => v.on).length === 1, "one playing");
  await page.waitForTimeout(600); assert.equal(await page.locator(".clip video").count(), 1);
  assert.equal((await get("player")).player.all, false);
  await page.keyboard.press("e"); await allOn();
  await page.getByRole("button", { name: "Autoplay" }).click();
  await until(async () => (await page.locator(".clip video").count()) === 0, "all off");
  await playAll.click(); await allOn();
});
await step("Deck plays every column, and Watch only its own", async () => {
  await page.keyboard.press("3"); await page.locator(".col").first().waitFor(); await page.waitForTimeout(500);
  await until(async () => { const l = (await vids()).filter((v) => v.seen > 0.7); return l.length && l.every((v) => v.on); }, "deck"); await shot("all-deck");
  await page.keyboard.press("4"); await page.locator(".watch video").waitFor();
  assert.equal(await page.locator("ultra-feed video").count(), 1);
});
await step("copies, a moment and new posts don't stop the others", async () => {
  state.deep = false;
  await worker.evaluate(() => chrome.storage.local.set({ seen: {} }));
  await page.goto("https://x.com/search?q=tornado%20filter%3Anative_video");
  await page.getByText("4 copies · best one shown").waitFor({ timeout: 12000 });
  await page.waitForTimeout(800); await allOn(); await shot("all-hunt");
});
await finish();
