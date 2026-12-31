// Loads the real extension in Chromium against the stand-in sites.
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert";
import { serve } from "./server.mjs";
export const { chromium } = createRequire(import.meta.url)("playwright");
export const ext = path.resolve(new URL("..", import.meta.url).pathname);
export const shots = process.env.SHOTS;
export const state = { hits: [], app: "old", limit: false, empty: false };
export const web = await serve(state);
export const home = fs.mkdtempSync(path.join(os.tmpdir(), "uf-"));
export const dl = path.join(home, "Downloads");
fs.mkdirSync(path.join(home, "p/Default"), { recursive: true });
fs.writeFileSync(path.join(home, "p/Default/Preferences"), JSON.stringify({ download: { default_directory: dl, prompt_for_download: false } }));
export const launch = () => chromium.launchPersistentContext(path.join(home, "p"), { channel: "chromium", viewport: { width: 1320, height: 840 }, colorScheme: process.env.LIGHT ? "light" : "dark", ignoreHTTPSErrors: true, acceptDownloads: true, args: ["--screen-info={1920x1080}", `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--no-proxy-server", "--ignore-certificate-errors", `--host-resolver-rules=MAP x.com:443 127.0.0.1:${web.port},MAP *.twimg.com:443 127.0.0.1:${web.port},MAP *.pinterest.com:443 127.0.0.1:${web.port},MAP *.pinimg.com:443 127.0.0.1:${web.port},MAP www.facebook.com:443 127.0.0.1:${web.port},MAP www.instagram.com:443 127.0.0.1:${web.port},MAP claude.ai:443 127.0.0.1:${web.port},MAP raw.githubusercontent.com:443 127.0.0.1:${web.port}`] });
export const ctx = await launch();
export const page = ctx.pages()[0] || (await ctx.newPage());
// Playwright takes over downloads. Hand them back to Chromium so names and folders are the real ones.
await (await ctx.newCDPSession(page)).send("Browser.setDownloadBehavior", { behavior: "default" });
page.setDefaultTimeout(8000);
export const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error" && /ultrafeed|extension/i.test(m.text())) errors.push(m.text()); });
export const worker = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
// Adding the extension opens the guide's last page. Close it, so the page under test stays the one in front.
const guide = ctx.pages().find((p) => p.url().includes("Guide")) || (await ctx.waitForEvent("page", { timeout: 5000 }).catch(() => null));
if (!guide) throw new Error("the guide didn't open when the extension was added");
await guide.close(); await page.bringToFront();
export const get = (k) => worker.evaluate((k) => chrome.storage.local.get(k), k);
export const until = async (fn, what, ms = 20000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) { if (shots) await page.screenshot({ path: shots + "/fail.png" }); throw new Error("Timed out: " + what); } await page.waitForTimeout(150); } };
let n = 0;
export const step = async (name, fn) => { try { await fn(); console.log(`ok ${++n} ${name}`); } catch (e) { console.log(`not ok ${++n} ${name}\n  ${e.message}`); process.exitCode = 1; } };
export const shot = (name) => (shots ? page.screenshot({ path: `${shots}/${name}.png` }) : null);
export async function finish() {
  await step("no errors along the way", async () => assert.deepEqual(errors, []));
  await ctx.close(); web.close(); fs.rmSync(home, { recursive: true, force: true });
  process.exit();
}
