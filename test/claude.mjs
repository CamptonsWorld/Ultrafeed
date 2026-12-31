// Handing a video to Claude: a note, the frames on the clipboard, and a new chat with the message typed in.
import assert from "node:assert";
import fs from "node:fs";
import { ctx, page, state, until, step, shot, shots, finish } from "./setup.mjs";
await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
await page.goto("https://x.com/search?q=tornado%20filter%3Anative_video");
await page.getByText("4 copies · best one shown").waitFor({ timeout: 12000 });
const clip = (who) => page.locator(".clip", { hasText: who });
const picture = () => page.evaluate(async () => {
  const [i] = await navigator.clipboard.read();
  if (!i.types.includes("image/png")) return null;
  const b = await i.getType("image/png"), m = await createImageBitmap(b);
  const url = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
  return { w: m.width, h: m.height, url };
});
const sent = async (press) => {
  const [tab] = await Promise.all([ctx.waitForEvent("page", { timeout: 12000 }), press()]);
  await tab.waitForLoadState(); const u = new URL(tab.url()); await tab.close(); await page.bringToFront();
  return { at: u.origin + u.pathname, q: u.searchParams.get("q") };
};
await step("the button sits under every video, and opens a note ready to type in", async () => {
  assert.equal(await page.locator(".to-claude").count(), await page.locator(".body .clip").count());
  await clip("@gardenfan").locator(".to-claude").click();
  assert.equal(await page.evaluate(() => document.querySelector("ultra-feed").shadowRoot.activeElement.getAttribute("aria-label")), "Note for Claude");
  await page.waitForTimeout(300); await shot("claude-note");
});
await step("Enter opens a new chat with the note, the link and the post's words, and copies six frames", async () => {
  await page.keyboard.type("is the cat ok? l r e");
  const got = await sent(() => page.keyboard.press("Enter"));
  assert.equal(got.at, "https://claude.ai/new");
  assert.match(got.q, /^is the cat ok\? l r e\n\nVideo by @gardenfan on X: https:\/\/x\.com\/gardenfan\/status\/\d+\n\n.*My cat reacts to the tornado siren.*\n\nThe attached picture/);
  const p = await picture(); assert.deepEqual([p.w, p.h], [1536, 576]);
  if (shots) fs.writeFileSync(shots + "/sheet.png", Buffer.from(p.url.split(",")[1], "base64"));
  assert.equal(await page.locator(".note-box").count(), 0);
  assert.equal(await page.evaluate(() => window.liked), undefined);
});
await step("no note is fine: two presses, and it asks for an explanation", async () => {
  await clip("@tallvideo").locator(".to-claude").click();
  const got = await sent(() => page.keyboard.press("Enter"));
  assert.match(got.q, /^Explain this video/); assert.ok(got.q.includes("@tallvideo"));
  const p = await picture(); assert.ok(p.w > p.h, `${p.w}x${p.h}`);
});
await step("N opens it for the playing video, one at a time, and Escape closes it", async () => {
  await clip("@gardenfan").locator(".to-claude").click();
  await page.keyboard.press("Escape"); assert.equal(await page.locator(".note-box").count(), 0);
  await clip("@gardenfan").locator(".screen").hover(); await page.waitForTimeout(500);
  await page.keyboard.press("n"); await clip("@gardenfan").locator(".note-box").waitFor();
  assert.equal(await clip("@gardenfan").locator(".note-box input").inputValue(), "");
  await clip("@tallvideo").locator(".to-claude").click();
  assert.equal(await page.locator(".note-box").count(), 1);
  // New videos and saves redraw the tiles. What's typed stays.
  await page.keyboard.type("half a thought");
  await clip("@gardenfan").locator(".dots").click(); await page.getByRole("menuitem", { name: "Save MP4" }).click();
  await page.getByText("Saved to Downloads › Ultrafeed.").waitFor();
  assert.equal(await page.locator(".note-box input").inputValue(), "half a thought");
});
await finish();
