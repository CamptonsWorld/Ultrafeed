// Instagram's messages in Ultrafeed: its own inbox, with Ultrafeed's strip where Instagram's menu was.
// It looks only at where that menu is and how wide. It never reads, sends or keeps a message, and does nothing outside /direct/.
(function () {
  "use strict";
  if (window.top !== window) return;
  const KEY = "plain:instagram";
  const root = document.documentElement;
  let plain = true, menu = null;
  const isInbox = () => /^\/direct(\/|$)/.test(location.pathname);
  const ask = (job, more) => chrome.runtime.sendMessage({ job, ...more }).catch(() => {});

  const host = document.createElement("ultra-inbox");
  const shade = host.attachShadow({ mode: "open" });
  shade.innerHTML = `<style>
:host{all:initial;--bg:#fafafa;--fg:#18181b;--dim:#5b5b64;--key:#ececf0;--line:rgb(0 0 0/.12);--fill:#18181b;--on:#fafafa;position:fixed;inset:0 auto 0 0;z-index:2147483645}
:host([dark]){--bg:#09090b;--fg:#fafafa;--dim:#a1a1aa;--key:#1b1b1f;--line:rgb(255 255 255/.11);--fill:#fafafa;--on:#09090b}
:host([hidden]){display:none!important}
nav{box-sizing:border-box;height:100%;padding:14px 4px;display:flex;flex-direction:column;align-items:center;gap:6px;background:var(--bg);color:var(--fg);border-right:1px solid var(--line);font:600 10.5px/1.2 "Arial Rounded MT Bold","Segoe UI Variable",system-ui,sans-serif}
button{all:unset;box-sizing:border-box;width:62px;padding:8px 0 7px;border-radius:14px;display:grid;justify-items:center;gap:5px;color:var(--dim);cursor:pointer;text-align:center}
button:hover{background:var(--key);color:var(--fg)}
button[aria-current]{background:var(--fill);color:var(--on);cursor:default}
button:focus-visible{outline:2px solid var(--fg);outline-offset:1px}
svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#plain{margin-top:auto}
</style><nav aria-label="Ultrafeed">
<button id="videos" title="Back to your videos"><svg viewBox="20 20 88 88" aria-hidden="true"><path d="M35 32V69A29 29 0 0 0 93 69V32" stroke-width="13"/><path d="M56 40v25l21-12.5z" fill="currentColor" stroke-width="7"/></svg>Videos</button>
<button id="messenger"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c-5 0-9 3.600-9 8.200 0 2.500 1.200 4.700 3.100 6.200V21l2.900-1.600c.9.300 2 .4 3 .4 5 0 9-3.600 9-8.100s-4-8.200-9-8.200zM7.500 13.500l3-3 3 2.500 3-2.800"/></svg>Messenger</button>
<button id="instagram" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3.500h8A4.500 4.500 0 0 1 20.500 8v8a4.500 4.500 0 0 1-4.500 4.500H8A4.500 4.500 0 0 1 3.500 16V8A4.500 4.500 0 0 1 8 3.500zM12 8.300a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400zM16.800 7.200h.01"/></svg>Instagram</button>
<button id="plain" title="Show Instagram's own menu (Alt+U)">Plain</button></nav>`;
  shade.getElementById("videos").onclick = () => ask("open");
  shade.getElementById("messenger").onclick = () => ask("inbox", { id: "messenger" });
  shade.getElementById("plain").onclick = () => setPlain(true);

  /** Instagram's menu down the left: the outermost narrow, full-height box around its Explore and Reels links. */
  function findMenu() {
    for (const a of document.querySelectorAll('a[href="/explore/"], a[href="/reels/"], a[href^="/direct/inbox"]')) {
      let found = null;
      for (let n = a.parentElement; n && n !== document.body; n = n.parentElement) {
        const r = n.getBoundingClientRect();
        if (r.width > 345 || n.querySelector("[role=main], [role=textbox]")) break;
        if (r.left > -2 && r.left < 2 && r.width >= 48 && r.height > innerHeight * 0.8) found = n;
      }
      if (found) return found;
    }
    return null;
  }

  // The menu is wider on some screens, and while the pointer was on it.
  const sized = new ResizeObserver(() => { if (menu) host.style.width = menu.getBoundingClientRect().width + "px"; });
  function paint() {
    const now = !plain && isInbox() ? findMenu() : null;
    if (now !== menu) {
      menu?.removeAttribute("data-uf-menu");
      sized.disconnect();
      if (now) { now.setAttribute("data-uf-menu", ""); sized.observe(now); }
      menu = now;
    }
    // With no menu to stand in for, as on a narrow window, the page stays Instagram's own.
    host.hidden = !menu;
    root.classList.toggle("uf-dm", !plain && isInbox());
    host.toggleAttribute("dark", root.matches(".__ig-dark-mode, .__fb-dark-mode"));
    if (menu && !host.isConnected) root.append(host);
  }

  let due = 0;
  const soon = () => { due ||= setTimeout(() => { due = 0; paint(); }, 80); };
  function setPlain(yes) { plain = yes; chrome.storage.local.set({ [KEY]: yes }); paint(); }
  chrome.runtime.onMessage.addListener((m, _from, reply) => {
    if (m?.toggle && isInbox()) { setPlain(!plain); reply({ ok: true }); }
    else if (m?.toggle) reply({ ok: false });
  });
  chrome.storage.onChanged.addListener((c) => { if (c[KEY]) { plain = !!c[KEY].newValue; paint(); } });
  chrome.storage.local.get(KEY).then((s) => {
    plain = !!s[KEY];
    paint();
    new MutationObserver(soon).observe(root, { childList: true, subtree: true });
    window.navigation?.addEventListener("navigatesuccess", soon);
    window.addEventListener("popstate", soon);
    window.addEventListener("resize", soon);
  });
})();
