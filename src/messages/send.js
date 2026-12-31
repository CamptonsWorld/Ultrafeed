// In the small chat window: puts the link you're sending into the chat you open. It never presses send.
// It does nothing until a link is on its way. Then it keeps that one chat's name and address, for the list of friends.
(function () {
  "use strict";
  if (window.top !== window) return;
  const { place } = UFFriends, { wait, putText } = UFTyping;
  const APP = location.hostname === "www.instagram.com" ? "instagram" : "messenger";
  const ask = (job, data) => chrome.runtime.sendMessage({ job, app: APP, ...data }).catch(() => ({}));
  const here = () => place(location.href)?.url || "";

  // held: the link, where it's going, the chat that was open when it came, and what's been pressed since.
  let held = null, busy = false;
  const seen = (n) => { const b = n.getBoundingClientRect(); return b.width > 80 && b.height > 8 && getComputedStyle(n).visibility !== "hidden"; };
  /** The chat's message box: the lowest one, since a search box sits above it. */
  const box = () => [...document.querySelectorAll('[role="textbox"][contenteditable="true"],[contenteditable="true"][aria-label],main textarea,[role="main"] textarea')].filter(seen).sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0] || null;

  const tidy = (s) => String(s || "").replace(/[\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const NOT_NAMES = /^(chats?|messages?|messenger|instagram|facebook|inbox|direct|details|requests|primary|general|message\W*|aa|new messages?.*)$/i;
  /** Who the open chat is with, from the page's own labels for it. */
  function nameOf(n) {
    const id = here().split("/").at(-2), main = n.closest('[role="main"],main') || document.querySelector('[role="main"],main');
    const tries = [
      () => /^(?:write to|message)\s+(.+)$/i.exec(tidy(n.getAttribute("aria-label")))?.[1],
      () => /conversation (?:titled|with)\s+(.+)$/i.exec(tidy(main?.getAttribute("aria-label") || main?.querySelector("[aria-label*='onversation ']")?.getAttribute("aria-label")))?.[1],
      () => /profile page of (.+)$/i.exec(tidy(main?.querySelector("[aria-label*='profile page of']")?.getAttribute("aria-label")))?.[1],
      () => [...document.querySelectorAll(`a[href*="/t/${CSS.escape(id)}"]`)].map((a) => tidy(a.innerText.split("\n").find((l) => tidy(l)))).find(Boolean),
      () => [...(main?.querySelectorAll("h1,h2,h3") || [])].map((h) => tidy(h.innerText.split("\n")[0])).find((t) => t && !NOT_NAMES.test(t)),
    ];
    for (const t of tries) { const name = t(); if (name && !NOT_NAMES.test(name)) return name; }
    return "";
  }

  // ---- One line at the top ------------------------------------------------------------------------

  let note, noteTimer;
  /** While it waits, it sits under the list of chats, or over an open chat's messages. Presses go through it. */
  function say(text, stay) {
    note?.remove(); clearTimeout(noteTimer);
    if (!text) return;
    note = document.createElement("ultra-note");
    const shade = note.attachShadow({ mode: "open" }), p = document.createElement("p"), look = new CSSStyleSheet();
    look.replaceSync((stay && !box() ? "p{bottom:64px;" : "p{top:66px;") + "position:fixed;pointer-events:none;left:50%;transform:translateX(-50%);z-index:2147483647;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);margin:0;padding:9px 16px;border-radius:18px;background:#1b1b1f;color:#fafafa;border:1px solid rgb(255 255 255/.2);box-shadow:0 10px 28px rgb(0 0 0/.35);font:600 13px/1.4 system-ui,sans-serif;display:flex;gap:12px;align-items:center}button{all:unset;pointer-events:auto;cursor:pointer;color:#c4c4cc;padding:3px 9px;border-radius:12px;background:#303037}button:hover{color:#fff}button:focus-visible{outline:2px solid #fff}");
    shade.adoptedStyleSheets = [look];
    p.setAttribute("role", "status"); p.append(text);
    if (stay) { const b = document.createElement("button"); b.type = "button"; b.textContent = "Cancel"; b.onclick = () => { held = null; say(""); ask("friend-done", {}); }; p.append(b); }
    else noteTimer = setTimeout(() => say(""), 8000);
    shade.append(p); document.documentElement.append(note);
  }

  // ---- Waiting for the chat ------------------------------------------------------------------------

  for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, (e) => {
    if (!held || !e.isTrusted || e.composedPath().includes(note) || (type === "keydown" && e.key !== "Enter")) return;
    if (type === "pointerdown" && box()?.contains(e.target)) held.chosen = here();
    else held.pressed = true;
  }, true);
  /** The chat to fill, once it's sure. Messenger opens the last chat by itself, so only one that was pressed counts. */
  function ready() {
    const at = here();
    if (held.to) return at === held.to;
    return !!at && (at === held.chosen || (held.pressed && at !== held.from));
  }
  async function run() {
    if (busy) return;
    busy = true;
    let last = null, since = 0;
    while (held && chrome.runtime?.id) {
      if (Date.now() - held.at > 10 * 60000) { held = null; say(""); ask("friend-done", {}); break; }
      const n = ready() ? box() : null, key = n && here();
      if (n !== last?.n || key !== last?.key) { last = { n, key }; since = Date.now(); }
      // The page draws its box, then often draws it again. Wait for the one that stays.
      else if (n && Date.now() - since > 500) {
        const { text } = held;
        held = null;
        const typed = await putText(n, text, " "), name = nameOf(n);
        ask("friend-done", { url: key, name });
        say(typed ? `The link is in the message box. Press Enter to send it${name ? " to " + name : ""}.` : "Click in the message box and press Ctrl+V to add the link.");
        break;
      }
      await wait(150);
    }
    busy = false;
    if (held) run();
  }
  async function take() {
    const got = await ask("friend-link");
    if (!got?.link) return;
    held = { ...got.link, from: here() };
    say(held.to ? "Opening the chat." : "Open the chat to send this video to.", true);
    run();
  }
  chrome.runtime.onMessage.addListener((m, _, reply) => { if (m?.friend) { reply({ ok: true }); take(); } });
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", take, { once: true }); else take();
})();
