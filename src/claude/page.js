// On claude.ai: puts a video that was handed over into the message box, and keeps a list of chats to pick from.
// It never presses send. The list, names and links only, stays in this browser.
(function () {
  "use strict";
  if (window.top !== window) return;
  const { place } = UFClaude;
  const ask = (job, data) => chrome.runtime.sendMessage({ job, ...data }).catch(() => ({}));
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const squash = (s) => String(s || "").replace(/\s+/g, "");

  // ---- The message box --------------------------------------------------------------------------

  /** The box to type in. A page can show two, a chat and a thread beside it; the thread's is the one on the right. */
  function box() {
    const all = [...document.querySelectorAll('[contenteditable="true"],textarea')].filter((n) => { const b = n.getBoundingClientRect(); return b.width > 120 && b.height > 8 && !n.disabled && !n.readOnly && getComputedStyle(n).visibility !== "hidden" && !n.parentElement.closest('[contenteditable="true"]'); });
    const at = (n) => n.getBoundingClientRect();
    const right = /[?&]thread=/.test(location.search);
    return all.sort((a, b) => (right ? at(b).right - at(a).right : at(b).bottom - at(a).bottom))[0] || null;
  }
  async function find() {
    let last = null, since = 0;
    for (let i = 0; i < 125; i++) {
      const n = box();
      if (n !== last) { last = n; since = Date.now(); }
      // The page draws its box, then often draws it again. Wait for the one that stays.
      if (n && Date.now() - since > 700) return n;
      await wait(160);
    }
    return null;
  }
  const textIn = (n) => squash(n.value ?? n.innerText);
  function toEnd(n) {
    n.focus();
    if ("value" in n) return n.setSelectionRange(n.value.length, n.value.length);
    const s = getSelection(); s.selectAllChildren(n); s.collapseToEnd();
  }
  function paste(n, fill) {
    const data = new DataTransfer();
    fill(data);
    // True when the page took it.
    return !n.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }
  async function putText(n, text) {
    const there = () => textIn(n).includes(squash(text).slice(0, 200));
    toEnd(n);
    const full = (textIn(n) ? "\n\n" : "") + text;
    if (!("value" in n)) { paste(n, (d) => d.setData("text/plain", full)); await wait(150); }
    if (!there()) { toEnd(n); document.execCommand("insertText", false, full); await wait(150); }
    return there();
  }
  async function putPicture(n, b64) {
    const file = new File([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))], "video-frames.png", { type: "image/png" });
    toEnd(n);
    if (paste(n, (d) => d.items.add(file))) return true;
    let near = n;
    while (near && !near.querySelector('input[type="file"]')) near = near.parentElement;
    const input = near?.querySelector('input[type="file"]');
    if (!input) return false;
    const d = new DataTransfer(); d.items.add(file); input.files = d.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  let filling = false;
  async function fill({ text, png, to }) {
    if (filling) return;
    filling = true;
    try {
      const n = await find();
      if (!n) return say("Click in the message box and press Ctrl+V to add the video.");
      // A new chat gets its words from its address. Give them a moment before typing them in.
      if (!to) for (let i = 0; i < 15 && !textIn(n); i++) await wait(160);
      const typed = textIn(n).includes(squash(text).slice(0, 200)) || (await putText(n, text));
      const pictured = !png || (await putPicture(n, png));
      if (n.isConnected) toEnd(n);
      say(typed && pictured ? "The video is in the message box. Press Enter to send it." : typed ? "Press Ctrl+V to add the video's frames, then Enter to send." : "Click in the message box and press Ctrl+V to add the video.");
    } finally { filling = false; }
  }
  /** One line at the top of the page, for a few seconds. */
  let note;
  function say(text) {
    note?.remove();
    note = document.createElement("ultra-note");
    const shade = note.attachShadow({ mode: "open" }), p = document.createElement("p"), look = new CSSStyleSheet();
    look.replaceSync("p{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;margin:0;padding:10px 18px;border-radius:20px;background:#1b1b1f;color:#fafafa;border:1px solid rgb(255 255 255/.2);box-shadow:0 10px 28px rgb(0 0 0/.35);font:600 13px/1.4 system-ui,sans-serif}");
    shade.adoptedStyleSheets = [look];
    p.setAttribute("role", "status"); p.textContent = text; shade.append(p);
    document.documentElement.append(note);
    const mine = note; setTimeout(() => mine.remove(), 9000);
  }

  // ---- The list of chats ------------------------------------------------------------------------

  const nameOf = (s) => String(s || "").replace(/^\(\d+\)\s*/, "").replace(/\s*[-|\\–—·]\s*Claude(?: Code)?\s*$/i, "").replace(/\s+/g, " ").trim();
  let told = "";
  function tell() {
    const here = place(location.href), name = nameOf(document.title);
    const listed = [...document.querySelectorAll('nav a[href],aside a[href],[role="navigation"] a[href]')].map((a) => ({ url: place(a.href), name: nameOf((a.innerText || a.getAttribute("aria-label") || "").split("\n")[0]) })).filter((x) => x.url && x.name).slice(0, 40);
    const now = here && name && !/^(claude|new chat|untitled)$/i.test(name) ? { url: here, name } : null;
    const sig = JSON.stringify([now, listed]);
    if (sig === told || (!now && !listed.length)) return;
    told = sig;
    ask("places", { here: now, listed });
  }

  // ---- Start ------------------------------------------------------------------------------------

  chrome.runtime.onMessage.addListener((m, _, reply) => { if (m?.draft) { reply({ ok: true }); fill(m.draft); } });
  let seen = "", waiting = true;
  async function look() {
    if (!chrome.runtime?.id) return clearInterval(timer);
    if (waiting && seen !== location.href) {
      seen = location.href;
      const got = await ask("draft", { at: seen });
      waiting = !!got?.wait;
      if (got?.draft) fill(got.draft);
    }
    if (!document.hidden) tell();
  }
  const timer = setInterval(look, 1500);
  look();
})();
