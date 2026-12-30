// The ⋯ menu under each video: a GIF, a frame, and the small things.
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { ctx, page, dl, state, until, step, shot, shots, finish } from "./setup.mjs";
await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
await page.goto("https://x.com/search?q=tornado%20filter%3Anative_video");
await page.getByText("4 copies · best one shown").waitFor({ timeout: 12000 });
const clip = (who) => page.locator(".clip", { hasText: who }), menu = page.locator(".more"), item = (name) => menu.getByRole("menuitem", { name });
const open = async (who) => { await clip(who).locator(".dots").click(); await menu.waitFor(); };
const gifs = () => fs.existsSync(path.join(dl, "Ultrafeed")) ? fs.readdirSync(path.join(dl, "Ultrafeed")).filter((f) => f.endsWith(".gif")) : [];
await step("the menu opens above its button, stays on screen, and closes three ways", async () => {
  await open("@roadcam"); await page.waitForTimeout(200); await shot("more");
  const b = await menu.boundingBox(); assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1320 && b.y + b.height <= 840, JSON.stringify(b));
  await page.keyboard.press("Escape"); assert.equal(await menu.count(), 0);
  await open("@roadcam"); await page.mouse.click(1100, 700); assert.equal(await menu.count(), 0);
  await open("@roadcam"); await clip("@roadcam").locator(".dots").click(); assert.equal(await menu.count(), 0);
});
await step("Make into a GIF saves a moving GIF beside the MP4s, the length that was asked for", async () => {
  await open("@roadcam"); await item("Make a 3 second GIF").click();
  await page.getByText("GIF saved to Downloads › Ultrafeed.").waitFor({ timeout: 30000 });
  const [f] = gifs(); assert.match(f, /^roadcam_\d{4}-\d\d-\d\d_\d+\.gif$/);
  const bytes = fs.readFileSync(path.join(dl, "Ultrafeed", f)); assert.equal(bytes.subarray(0, 6).toString(), "GIF89a");
  if (shots) fs.writeFileSync(shots + "/made.gif", bytes);
  const got = await page.evaluate(async (b64) => {
    const d = new ImageDecoder({ type: "image/gif", data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }); await d.tracks.ready; await d.completed;
    const n = d.tracks.selectedTrack.frameCount; let us = 0, w, h; for (let i = 0; i < n; i++) { const { image } = await d.decode({ frameIndex: i }); us += image.duration; w = image.displayWidth; h = image.displayHeight; image.close(); }
    return { n, s: us / 1e6, w, h };
  }, bytes.toString("base64"));
  assert.deepEqual({ ...got, s: Math.round(got.s * 100) / 100 }, { n: 36, s: 3, w: 480, h: 270 });
});
await step("G makes one from the playing video, and a second doesn't replace the first", async () => {
  for (let i = 0; i < 2; i++) {
    await clip("@roadcam").locator(".screen").hover(); await page.waitForTimeout(500);
    await page.keyboard.press("g"); await page.getByText("Making the GIF.").waitFor();
    await until(() => gifs().length === 2 + i, "one more GIF", 40000);
    await page.getByText("GIF saved to").waitFor();
  }
});
await step("no GIF when the creator turned downloads off", async () => {
  await open("@tallvideo"); assert.equal(await item("Make a 6 second GIF").isDisabled(), true); await page.keyboard.press("Escape");
});
await step("Copy this frame copies the picture that's showing", async () => {
  await open("@gardenfan"); await item("Copy this frame").click(); await page.getByText("Frame copied.").waitFor();
  const size = await page.evaluate(async () => { const [i] = await navigator.clipboard.read(), m = await createImageBitmap(await i.getType("image/png")); return [m.width, m.height]; });
  assert.deepEqual(size, [640, 360]);
});
await step("it opens the post, Watch, and more from that person", async () => {
  await open("@gardenfan"); const [tab] = await Promise.all([ctx.waitForEvent("page"), item("Open the post").click()]);
  await tab.waitForURL(/x\.com\/gardenfan\/status\/\d+/); await tab.close(); await page.bringToFront();
  await open("@gardenfan"); await item("Open in Watch").click(); await page.locator(".watch .info", { hasText: "@gardenfan" }).waitFor();
  await page.keyboard.press("2"); await clip("@gardenfan").waitFor();
  const had = state.hits.filter((h) => h.startsWith("x.com/search")).length;
  await open("@gardenfan"); await item("More from @gardenfan").click(); await page.waitForURL(/q=from%3Agardenfan/);
  await page.locator(".body").waitFor(); assert.equal(state.hits.filter((h) => h.startsWith("x.com/search")).length, had + 1);
});
await finish();
