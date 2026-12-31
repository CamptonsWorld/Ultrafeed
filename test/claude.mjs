// Handing a video to Claude: a note, the frames on the clipboard, and a new chat with the message typed in.
import assert from "node:assert";
import fs from "node:fs";
import { ctx, page, state, get, until, step, shot, shots, finish } from "./setup.mjs";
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
// ---- Which chat it goes to ----
const inside = async (tab) => { await tab.locator("ultra-note p").waitFor({ timeout: 25000 }); return { say: await tab.locator("ultra-note p").innerText(), text: await tab.locator("#box").innerText(), pics: await tab.locator("#pics img").count(), sends: await tab.evaluate(() => window.sends) }; };
const start = async (who) => { await clip(who).locator(".to-claude").click(); await page.locator(".note-box").waitFor(); };
const press = async () => (await Promise.all([ctx.waitForEvent("page", { timeout: 12000 }), page.keyboard.press("Enter")]))[0];
await page.keyboard.press("Escape");
await step("a new chat gets the words once and the frames by itself, and nothing is sent", async () => {
  await start("@gardenfan"); await page.keyboard.type("what breed?"); const tab = await press(), got = await inside(tab);
  assert.equal(got.text.match(/what breed\?/g).length, 1); assert.equal(got.pics, 1); assert.equal(got.sends, 0); assert.match(got.say, /Press Enter to send/);
  if (shots) await tab.screenshot({ path: shots + "/claude-new.png" });
  await tab.close(); await page.bringToFront();
});
await step("chats seen on claude.ai can be picked by name, and the choice stays", async () => {
  await until(async () => ((await get("places")).places || []).length === 2, "two chats from the sidebar, and no settings page");
  await start("@gardenfan"); await page.locator(".to").click(); await page.locator(".more").waitFor(); await page.waitForTimeout(150); await shot("claude-pick");
  await page.keyboard.type("torn"); await page.keyboard.press("Enter");
  assert.match(await page.locator(".to").innerText(), /Tornado research/); await shot("claude-to");
  await page.keyboard.type("add this one"); const tab = await press(), got = await inside(tab);
  assert.equal(tab.url(), "https://claude.ai/chat/aaaaaaaa-1111"); assert.match(got.text, /^add this one\n\nVideo by @gardenfan/); assert.equal(got.pics, 1); assert.equal(got.sends, 0);
  // Sent again, it goes to the tab that's open, after what's in the box already.
  await page.bringToFront(); const tabs = ctx.pages().length;
  await start("@tallvideo"); await page.keyboard.type("and this"); await page.keyboard.press("Enter");
  await until(async () => (await tab.locator("#pics img").count()) === 2, "a second picture in the same tab");
  assert.equal(ctx.pages().length, tabs); assert.match(await tab.locator("#box").innerText(), /add this one[\s\S]*\n\nand this/);
  await tab.close(); await page.bringToFront();
});
await step("a pasted link to a project thread works, by its name, in the box on the right", async () => {
  await start("@gardenfan"); await page.locator(".to").click();
  await page.getByLabel("Find a chat, or paste its link").fill("Feed buttons https://claude.ai/code/project/chan_123?thread=cmsg_456&tab=x"); await page.keyboard.press("Enter");
  assert.match(await page.locator(".to").innerText(), /Feed buttons/);
  const tab = await press(), got = await inside(tab);
  assert.equal(tab.url(), "https://claude.ai/code/project/chan_123?thread=cmsg_456"); assert.ok(got.text.includes("@gardenfan")); assert.equal(await tab.locator("#main").innerText(), "");
  await tab.close(); await page.bringToFront();
});
await step("a page that takes no pastes is typed into, and gets the picture through its file button", async () => {
  state.stubborn = true; await start("@gardenfan"); const tab = await press(), got = await inside(tab);
  assert.ok(got.text.includes("@gardenfan")); assert.equal(got.pics, 1); assert.match(got.say, /Press Enter/); await tab.close(); await page.bringToFront(); state.stubborn = false;
});
await step("back to a new chat", async () => {
  await start("@gardenfan"); await page.locator(".to").click(); await page.getByRole("menuitemradio", { name: "New chat" }).click();
  const tab = await press(); await tab.waitForLoadState(); assert.equal(new URL(tab.url()).pathname, "/new"); await tab.close();
});
await finish();
