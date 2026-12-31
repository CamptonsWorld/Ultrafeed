// Draws the guide's pictures, guide/*.webp. Chrome's extensions page is the real one with Ultrafeed loaded;
// the Windows parts are drawn. Needs Playwright and ffmpeg.   node tools/guide-pics.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(new URL("..", import.meta.url).pathname), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "uf-pics-"));
const url = (f) => `data:image/${f.endsWith("svg") ? "svg+xml" : "png"};base64,` + fs.readFileSync(f).toString("base64");

const ctx = await chromium.launchPersistentContext(path.join(tmp, "p"), { headless: true, channel: "chromium", colorScheme: "dark", args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`], viewport: { width: 1100, height: 440 }, deviceScaleFactor: 2 });
const ext = await ctx.newPage();
await ext.goto("chrome://extensions"); await ext.locator("extensions-item").first().waitFor();
const clean = (empty) => ext.evaluate((empty) => {
  const all = (n, out = []) => { for (const e of n.querySelectorAll("*")) { out.push(e); if (e.shadowRoot) all(e.shadowRoot, out); } return out; };
  document.activeElement?.blur?.();
  for (const e of all(document)) {
    if (/managed/i.test(e.id + e.className) || e.localName === "managed-footnote") e.style.display = "none";
    if (e.localName === "extensions-item") e.style.visibility = empty ? "hidden" : "";
    if (e.localName === "input") e.blur();
  }
}, empty);
const take = async (name, empty) => { await clean(empty); await ext.waitForTimeout(400); await ext.screenshot({ path: `${tmp}/${name}.png` }); return url(`${tmp}/${name}.png`); };
const box = (l) => ext.locator(l).first().boundingBox();
const atDev = await box("#devMode"), off = await take("off", true);
await ext.locator("#devMode").click(); await ext.waitForTimeout(700);
const atLoad = await box("#loadUnpacked"), dev = await take("dev", true), card = await take("card", false), atReload = await box("#dev-reload-button");
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(root, "docs/header.gif"), "-frames:v", "1", `${tmp}/feed.png`]);
const feed = url(`${tmp}/feed.png`), logo = url(path.join(root, "docs/logo.svg"));

const css = `*{box-sizing:border-box;margin:0}body{width:1100px;background:#17171b;font:500 15px/1.4 Inter,"Segoe UI",sans-serif;color:#e8e8ea;padding:28px;position:relative;overflow:hidden}
.win{border-radius:12px;overflow:hidden;background:#202124;box-shadow:0 0 0 1px #ffffff1f,0 18px 50px #0009;position:relative}
.tabs{display:flex;align-items:end;height:42px;background:#0f1012;padding:0 12px;gap:4px}.tab{background:#35363a;border-radius:10px 10px 0 0;padding:8px 16px;font-size:13px;min-width:200px}.tab.b{background:none;color:#9aa0a6}
.bar{display:flex;align-items:center;gap:14px;height:52px;background:#35363a;padding:0 16px;color:#c4c7c5}.addr{flex:1;height:34px;border-radius:17px;background:#202124;padding:0 16px;display:flex;align-items:center;font-size:15px;color:#e8eaed}
.ring{position:absolute;border:4px solid #ffd54a;border-radius:14px;box-shadow:0 0 0 5px #ffd54a40}.n{position:absolute;width:38px;height:38px;border-radius:50%;background:#ffd54a;color:#1a1500;font-weight:800;font-size:19px;display:grid;place-items:center;box-shadow:0 3px 12px #000a}
.sel{background:#3b6fd4;color:#fff}.k{border:1px solid #ffffff40;border-bottom-width:3px;border-radius:8px;padding:6px 14px;background:#2b2b31;font-weight:700;font-size:17px}
.dlg{background:#2b2b2b;border-radius:9px;box-shadow:0 0 0 1px #ffffff26,0 24px 60px #000c;overflow:hidden}.btn{border:1px solid #ffffff2e;background:#3a3a3a;border-radius:5px;padding:7px 0;width:150px;text-align:center;font-size:14px}
.pill{background:#ffd54a;color:#1a1500;border-radius:16px;padding:3px 14px;margin-left:22px;font-size:14px}.exp .hd{display:grid;grid-template-columns:1fr 210px 190px;padding:9px 22px;color:#a9a9ad;font-size:13px;border-bottom:1px solid #ffffff14}.exp .f{display:grid;grid-template-columns:28px 1fr 210px 190px;align-items:center;padding:9px 22px;font-size:15px}.exp .f span:nth-child(n+3){color:#a9a9ad;font-size:14px;padding-left:4px}`;
const chrome = (tab, addr, body, right = "") => `<div class="win"><div class="tabs"><div class="tab">${tab}</div></div><div class="bar"><span>←</span><span>→</span><span>⟳</span><div class="addr">${addr}</div>${right}</div>${body}</div>`;
/** A spot on the captured page to ring. The capture is 1100 wide and is shown 1044 wide. */
const spot = (b, n = "") => `<div data-ring="${n}" style="position:absolute;left:${b.x * 1044 / 1100}px;top:${b.y * 1044 / 1100}px;width:${b.width * 1044 / 1100}px;height:${b.height * 1044 / 1100}px"></div>`;
const fold = `<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#f4c04e" d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`;
const doc = (c) => `<svg width="20" height="20" viewBox="0 0 24 24"><path fill="${c}" d="M6 3h8l4 4v14H6z"/></svg>`;
const row = (i, n, t, s = "", c = "") => `<div class="f ${c}">${i}<span>${n}</span><span>${t}</span><span>${s}</span></div>`;
const page = (src, h, spots = "") => `<div style="position:relative;height:${h}px"><img src="${src}" style="width:1044px;height:${h}px;object-fit:cover;object-position:top left;display:block">${spots}</div>`;

const pics = {
  download: chrome("Ultrafeed on GitHub", "github.com/CamptonsWorld/Ultrafeed", `<div style="height:236px;background:#0d1117;padding:34px 40px"><div style="font-size:26px;font-weight:700">Install</div><div style="margin-top:14px;font-size:17px">1. <u data-ring="1" style="color:#6cb2ff">Download Ultrafeed</u></div></div>
   <div class="dlg" style="position:absolute;right:26px;top:92px;width:390px;padding:16px 18px"><div style="font-size:13px;color:#a9a9ad">Recent download history</div><div data-ring="2" style="display:flex;gap:14px;align-items:center;margin-top:16px">${fold}<div><div style="font-size:16px">Ultrafeed-main.zip</div><div style="font-size:13px;color:#a9a9ad">Done</div></div></div></div>`, `<span style="font-size:20px">⤓</span>`),
  start: `<div class="win exp"><div class="tabs" style="background:#1c1c1c"><div class="tab" style="background:#2b2b2b">${"Ultrafeed-main"}</div></div><div class="bar" style="background:#2b2b2b;font-size:14px"><span>←</span><span>→</span><span>↑</span><div class="addr" style="border-radius:6px;font-size:14px;background:#383838">Downloads &nbsp;›&nbsp; Ultrafeed-main.zip &nbsp;›&nbsp; Ultrafeed-main</div></div><div style="background:#191919;padding-bottom:12px"><div class="hd"><span>Name</span><span>Type</span><span>Size</span></div>
   ${row(fold, "guide", "File folder")}${row(fold, "icons", "File folder")}${row(fold, "src", "File folder")}${row(doc("#7db3ff"), "Install Guide", "HTML Document", "8 KB")}${row(doc("#ccc"), "manifest", "JSON File", "6 KB")}${row(doc("#ccc"), "README", "MD File", "9 KB")}${row(doc("#9fd6a4"), `<b data-ring style="padding-right:8px">Start Here</b><b class="pill">double-click</b>`, "Windows Batch File", "4 KB", "sel")}</div></div>`,
  warning: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:28px">${[0, 1].map((b) => `<div style="background:#0067c0;border-radius:8px;padding:26px 28px;height:330px;position:relative;color:#fff"><div style="font-size:23px;font-weight:600">Windows protected your PC</div><p style="margin-top:16px;font-size:14px">Microsoft Defender SmartScreen prevented an unrecognized app from starting. Running this app might put your PC at risk.</p>${b ? `<p style="margin-top:14px;font-size:14px">App: &nbsp; Start Here.bat<br>Publisher: &nbsp; Unknown publisher</p>` : `<p style="margin-top:14px;font-size:14px"><u data-ring="1">More info</u></p>`}<div style="position:absolute;right:24px;bottom:22px;display:flex;gap:12px">${b ? `<div class="btn" data-ring="2" style="background:#ffffff26;border-color:#ffffff80">Run anyway</div>` : ""}<div class="btn" style="background:#ffffff26;border-color:#ffffff80">Don't run</div></div></div>`).join("")}</div>`,
  address: `<div class="win"><div class="tabs"><div class="tab b">Install Ultrafeed</div><div class="tab">New Tab</div><span style="padding:8px">+</span></div><div class="bar"><span>←</span><span>→</span><span>⟳</span><div class="addr" data-ring>chrome://extensions</div></div><div style="height:170px;display:flex;gap:16px;align-items:center;justify-content:center"><span class="k">Ctrl</span>+<span class="k">T</span><span style="padding:0 18px;color:#9aa0a6">then</span><span class="k">Ctrl</span>+<span class="k">V</span><span style="padding:0 18px;color:#9aa0a6">then</span><span class="k">Enter</span></div></div>`,
  developer: chrome("Extensions", "chrome://extensions", page(off, 210, spot(atDev))),
  load: chrome("Extensions", "chrome://extensions", page(dev, 400, spot(atLoad, "1"))) +
   `<div class="dlg" style="position:absolute;left:330px;top:248px;width:700px"><div style="padding:12px 18px;font-size:14px;background:#1f1f1f">Select the extension directory.</div><div style="padding:14px 18px;font-size:14px;color:#a9a9ad;height:92px;background:#191919">This PC &nbsp;›&nbsp; Windows (C:) &nbsp;›&nbsp; Users &nbsp;›&nbsp; you</div><div style="display:flex;align-items:center;gap:14px;padding:16px 18px 10px;font-size:14px">Folder:<div data-ring="2" style="flex:1;background:#1c1c1c;border:1px solid #ffffff30;border-bottom-color:#a8c7fa;border-radius:4px;padding:7px 12px">C:\\Users\\you\\Ultrafeed</div></div><div style="display:flex;gap:22px;justify-content:end;padding:12px 18px 20px"><div class="btn" data-ring="3">Select Folder</div><div class="btn">Cancel</div></div></div>`,
  update: chrome("Extensions", "chrome://extensions", page(card, 400, spot(atReload))),
  done: chrome("Home / X", "x.com/home", `<img src="${feed}" style="width:1044px;display:block">`, `<img src="${logo}" width="26" height="26">`),
};
const draw = await ctx.newPage(); await draw.setViewportSize({ width: 1100, height: 800 });
for (const [name, html] of Object.entries(pics)) {
  await draw.setContent(`<!doctype html><style>${css}</style>${html}`); await draw.waitForTimeout(150);
  await draw.evaluate(() => { for (const e of [...document.querySelectorAll("[data-ring]")]) { const r = e.getBoundingClientRect(), x = r.x - 9, y = r.y - 7; document.body.insertAdjacentHTML("beforeend", `<i class="ring" style="left:${x}px;top:${y}px;width:${r.width + 18}px;height:${r.height + 14}px"></i>` + (e.dataset.ring ? `<b class="n" style="left:${x - 25}px;top:${y - 22}px">${e.dataset.ring}</b>` : "")); } });
  await draw.locator("body").screenshot({ path: `${tmp}/${name}.png` });
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${tmp}/${name}.png`, "-vf", "scale=1650:-1:flags=lanczos", "-c:v", "libwebp", "-quality", "80", path.join(root, `guide/${name}.webp`)]);
}
await ctx.close(); fs.rmSync(tmp, { recursive: true, force: true });
