// Sending a video to a friend from the ⋯ menu: the small chat window, the friends it remembers, and the other apps.
import assert from "node:assert";
import { ctx, page, worker, get, until, step, shot, shots, finish } from "./setup.mjs";
await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
await page.goto("https://x.com/search?q=tornado%20filter%3Anative_video");
await page.getByText("4 copies · best one shown").waitFor({ timeout: 12000 });
const clip = (who) => page.locator(".clip", { hasText: who }), menu = page.locator(".more"), item = (name) => menu.getByRole("menuitem", { name, exact: true });
const open = async (who) => { await page.bringToFront(); await clip(who).locator(".dots").click(); await item("Send to a friend").click(); await menu.locator(".apps").waitFor(); };
const windowAt = (part, not = []) => until(async () => { for (const p of ctx.pages()) if (p.url().includes(part) && !not.includes(p)) return p; }, "a window at " + part);
const box = (p) => p.locator("[role=textbox]"), note = (p) => p.locator("ultra-note p");
const friends = async () => (await get("friends")).friends || [];
const link = (who) => new RegExp(`https://x\\.com/${who}/status/\\d+`);
let fb, ig;

await step("⋯ has Send to a friend, with every app as a picture that has a name", async () => {
  await open("@gardenfan"); await page.waitForTimeout(200); await shot("friend-first");
  assert.deepEqual(await menu.locator(".apps button").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label"))), ["Messenger", "Instagram", "WhatsApp", "Telegram", "X messages", "Discord", "Text message", "Email"]);
  const b = await menu.boundingBox(); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1320 && b.y + b.height <= 840);
  assert.equal(await menu.locator(".friends > div").count(), 0);
});
await step("Messenger opens small, and the link waits for the chat you press, without being sent", async () => {
  await item("Messenger").click(); fb = await windowAt("facebook.com/messages"); await fb.setViewportSize({ width: 404, height: 600 });
  assert.equal(await worker.evaluate(async () => (await chrome.windows.getAll()).filter((w) => w.type === "popup").length), 1);
  await note(fb).filter({ hasText: "Open the chat" }).waitFor();
  // Messenger goes to the last chat by itself. That one must not get the link.
  await fb.evaluate(() => history.replaceState({}, "", "/messages/t/77/")); await fb.waitForTimeout(1200); assert.equal(await box(fb).innerText(), "");
  if (shots) await fb.screenshot({ path: shots + "/friend-wait.png" });
  await fb.locator('a[href="/messages/t/1/"]').click();
  await note(fb).filter({ hasText: "Press Enter to send it to Ana Ruiz." }).waitFor();
  assert.match(await box(fb).innerText(), link("gardenfan")); assert.equal((await box(fb).innerText()).match(/https/g).length, 1);
  assert.equal(await fb.evaluate(() => window.sends), 0);
  if (shots) await fb.screenshot({ path: shots + "/friend-ready.png" });
  await until(async () => (await friends())[0]?.name === "Ana Ruiz", "the friend is kept");
});
await step("next time that friend is one press, and it uses the window that's open", async () => {
  await open("@roadcam"); await page.waitForTimeout(200); await shot("friend-list");
  const n = ctx.pages().length; await item("Ana Ruiz").click();
  await until(async () => /roadcam/.test(await box(fb).innerText()), "the second link"); assert.equal(ctx.pages().length, n);
  assert.match(await box(fb).innerText(), /gardenfan\/status\/\d+ https:\/\/x\.com\/roadcam/);
  await fb.close(); await open("@roadcam"); await item("Ana Ruiz").click();
  fb = await windowAt("facebook.com/messages/t/1/"); await until(async () => /roadcam/.test(await box(fb).innerText()), "the link in a new window");
});
await step("Instagram works the same, with its own name for the chat", async () => {
  await open("@gardenfan"); await item("Instagram").click(); ig = await windowAt("instagram.com/direct"); await ig.setViewportSize({ width: 404, height: 600 });
  await note(ig).filter({ hasText: "Open the chat" }).waitFor(); await ig.locator(".row", { hasText: "Ben Okafor" }).click();
  await note(ig).filter({ hasText: "to Ben Okafor." }).waitFor(); assert.match(await box(ig).innerText(), link("gardenfan"));
  if (shots) await ig.screenshot({ path: shots + "/friend-instagram.png" });
  await until(async () => (await friends()).map((f) => f.app + ":" + f.name).join() === "instagram:Ben Okafor,messenger:Ana Ruiz", "both friends");
});
await step("pressing the box of the chat that's open means that chat, and Cancel calls it off", async () => {
  await open("@tallvideo"); await item("Instagram").click(); await note(ig).filter({ hasText: "Open the chat" }).waitFor();
  await note(ig).locator("button").click(); await ig.waitForTimeout(300); await box(ig).click(); await ig.waitForTimeout(1200); assert.doesNotMatch(await box(ig).innerText(), /tallvideo/);
  await open("@tallvideo"); await item("Instagram").click(); await note(ig).filter({ hasText: "Open the chat" }).waitFor();
  await box(ig).click(); await until(async () => /tallvideo/.test(await box(ig).innerText()), "the link");
});
await step("a full-page inbox never gets the link", async () => {
  await ig.close(); await page.bringToFront(); await page.getByRole("button", { name: "Messages", exact: true }).click();
  const full = await windowAt("instagram.com/direct"); await open("@gardenfan"); await item("Instagram").click();
  ig = await windowAt("instagram.com/direct", [full]); await note(ig).waitFor(); assert.equal(await full.locator("ultra-note").count(), 0); await full.close(); await ig.close();
});
await step("the other apps open at their own share page with the link, and it's copied too", async () => {
  for (const [name, at] of [["WhatsApp", /^https:\/\/wa\.me\/\?text=https%3A%2F%2Fx\.com%2Fgardenfan/], ["Telegram", /^https:\/\/t\.me\/share\/url\?url=https%3A/], ["X messages", /^https:\/\/x\.com\/messages\/compose\?text=https%3A/], ["Discord", /^https:\/\/discord\.com\/channels\/@me/]]) {
    await open("@gardenfan"); await page.evaluate(() => navigator.clipboard.writeText("old"));
    const asked = ctx.waitForEvent("request", { predicate: (q) => at.test(q.url()), timeout: 8000 });
    const [tab] = await Promise.all([ctx.waitForEvent("page"), item(name).click()]); await asked; await tab.close(); await page.bringToFront();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), link("gardenfan"), name);
  }
});
await step("D opens it for the playing video, and a friend can be taken off the list", async () => {
  await clip("@gardenfan").locator(".screen").hover(); await page.waitForTimeout(500); await page.keyboard.press("d"); await menu.locator(".apps").waitFor();
  await menu.getByRole("button", { name: "Take Ben Okafor off this list" }).click(); await until(async () => (await friends()).length === 1, "one friend left");
  assert.equal(await menu.locator(".friends > div").count(), 1); await page.keyboard.press("Escape"); assert.equal(await menu.count(), 0);
});
await finish();
