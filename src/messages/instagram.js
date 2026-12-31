// Instagram's messages in Ultrafeed: its own inbox, with Ultrafeed's strip where Instagram's menu was.
// It looks only at where that menu is and how wide. It never reads, sends or keeps a message, and does nothing outside /direct/.
(function () {
  "use strict";
  if (window.top !== window) return;
  const KEY = "plain:instagram";
  const root = document.documentElement;
  // Whether this is the small chat window. There Instagram is as on a phone, with its menu along the bottom.
  let mini = false;
  let plain = true, menu = null;
  const isInbox = () => /^\/direct(\/|$)/.test(location.pathname);
  const ask = (job, more) => chrome.runtime.sendMessage({ job, ...more }).catch(() => {});

  const host = document.createElement("ultra-inbox");
  const shade = host.attachShadow({ mode: "open" });
  shade.innerHTML = `<style>
:host{all:initial;--bg:#fafafa;--fg:#18181b;--dim:#5b5b64;--key:#ececf0;--line:rgb(0 0 0/.12);--fill:#18181b;--on:#fafafa;position:fixed;inset:0 auto 0 0;z-index:2147483645}
:host([dark]){--bg:#09090b;--fg:#fafafa;--dim:#a1a1aa;--key:#1b1b1f;--line:rgb(255 255 255/.11);--fill:#fafafa;--on:#09090b}
:host([hidden]){display:none!important}
:host([mini]){inset:auto 0 0}
:host([mini]) nav{flex-direction:row;justify-content:center;padding:4px;border:0;border-top:1px solid var(--line);font-size:13px}
:host([mini]) button{width:auto;height:36px;padding:0 15px;display:flex;align-items:center;border-radius:18px}
:host([mini]) :is(svg,#videos,#plain){display:none}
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
  shade.getElementById("messenger").onclick = () => ask(mini ? "chat" : "inbox", { id: "messenger" });
  shade.getElementById("plain").onclick = () => setPlain(true);

  /** Instagram's menu: the outermost narrow box around its Explore and Reels links, down the left or along the bottom. */
  function findMenu() {
    for (const a of document.querySelectorAll('a[href="/explore/"], a[href="/reels/"], a[href^="/direct/inbox"]')) {
      let found = null;
      for (let n = a.parentElement; n && n !== document.body; n = n.parentElement) {
        const r = n.getBoundingClientRect();
        if (Math.min(r.width, r.height) > 345 || n.querySelector("[role=main], [role=textbox]")) break;
        if (r.left > -2 && r.left < 2 && r.width >= 48 && r.height > innerHeight * 0.8 && r.width <= 345) found = n;
        if (Math.abs(r.bottom - innerHeight) < 3 && r.height >= 36 && r.height <= 100 && r.width > innerWidth * 0.9) found = n;
      }
      if (found) return found;
    }
    return null;
  }

  // The menu is wider on some screens, and while the pointer was on it.
  const sized = new ResizeObserver(() => { if (menu) host.style[mini ? "height" : "width"] = menu.getBoundingClientRect()[mini ? "height" : "width"] + "px"; });
  function paint() {
    let now = !plain && isInbox() ? findMenu() : null;
    // A narrow tab has its menu along the bottom too. Only the chat window has a strip for there.
    if (now && mini !== now.getBoundingClientRect().width > innerWidth * 0.9) now = null;
    if (now !== menu) {
      menu?.removeAttribute("data-uf-menu");
      sized.disconnect();
      if (now) { now.setAttribute("data-uf-menu", ""); sized.observe(now); }
      menu = now;
    }
    // With no menu to stand in for, as on a narrow window, the page stays Instagram's own.
    host.hidden = !menu;
    root.classList.toggle("uf-dm", !plain && isInbox());
    host.toggleAttribute("mini", mini);
    host.toggleAttribute("dark", root.matches(".__ig-dark-mode, .__fb-dark-mode"));
    if (menu && !host.isConnected) root.append(host);
  }

  let due = 0;
  const soon = () => { due ||= setTimeout(() => { due = 0; paint(); }, 80); };
  function setPlain(yes) { plain = yes; chrome.storage.local.set({ [KEY]: yes }); paint(); }
  chrome.runtime.onMessage.addListener((m, _from, reply) => {
    if (m?.toggle && (mini || isInbox())) { if (!mini) setPlain(!plain); reply({ ok: true }); }
    else if (m?.toggle) reply({ ok: false });
  });
  chrome.storage.onChanged.addListener((c) => { if (c[KEY] && !mini) { plain = !!c[KEY].newValue; paint(); } });
  Promise.all([chrome.storage.local.get(KEY), chrome.runtime.sendMessage({ job: "small" }).catch(() => null)]).then(([s, small]) => {
    mini = !!small?.yes;
    plain = !!s[KEY] && !mini;
    paint();
    new MutationObserver(soon).observe(root, { childList: true, subtree: true });
    window.navigation?.addEventListener("navigatesuccess", soon);
    window.addEventListener("popstate", soon);
    window.addEventListener("resize", soon);
  });
})();
