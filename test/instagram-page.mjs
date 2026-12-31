// A stand-in for instagram.com's inbox, with made-up people. The colour names are the real site's (read from its sign-in page,
// December 2026); the layout is a sketch, since the real inbox needs an account.
export function instagram(state, u, a) {
  a.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; require-trusted-types-for 'script'" });
  const w = state.wideMenu ? 244 : 72, inbox = u.pathname.startsWith("/direct");
  const rows = ["Ana Ruiz", "Ben Okafor", "Cy Young", "Dee Pro"].map((n, i) => `<div role="button" class="row${i ? "" : " on"}"><i></i><span><b>${n}</b><br>${["Soup later?", "Sent a reel", "ha, yes", "See you Friday"][i]}</span></div>`).join("");
  a.end(`<!doctype html><html class="${process.env.LIGHT ? "" : "__fb-dark-mode"}"><head><title>Instagram</title><style>
html{--ig-primary-background:255,255,255;--ig-primary-text:0,0,0;--ig-separator:219,219,219;--ig-highlight-background:239,239,239;--chat-incoming-message-bubble-background-color:#f0f0f0}
html.__fb-dark-mode{--ig-primary-background:12,16,20;--ig-primary-text:245,245,245;--ig-separator:38,38,38;--ig-highlight-background:38,38,38;--chat-incoming-message-bubble-background-color:#303030}
body{margin:0;font:14px/1.4 system-ui;background:rgb(var(--ig-primary-background));color:rgb(var(--ig-primary-text));display:flex;height:100vh}
#gap{width:${w}px;flex:none}#menu{position:fixed;inset:0 auto 0 0;width:${w}px;box-sizing:border-box;border-right:1px solid rgb(var(--ig-separator));background:rgb(var(--ig-primary-background))}#menu a{display:block;padding:14px;color:inherit}
#list{width:397px;flex:none;border-right:1px solid rgb(var(--ig-separator))}h2{padding:20px 24px 8px;margin:0;font-size:20px}.row{display:flex;gap:12px;padding:8px 24px;align-items:center}.row.on{background:rgb(var(--ig-highlight-background))}i{width:52px;height:52px;border-radius:50%;background:#8b8b94;flex:none}
[role=main]{flex:1;display:flex;flex-direction:column;justify-content:flex-end;padding:16px;gap:8px}.in,.me{padding:8px 12px;border-radius:18px;background:var(--chat-incoming-message-bubble-background-color);align-self:flex-start}.me{background:#4a5df9;color:#fff;align-self:flex-end}[role=textbox]{border:1px solid rgb(var(--ig-separator));border-radius:22px;padding:11px 18px}
@media(max-width:767px){#gap{width:0}#menu{inset:auto 0 0;width:auto;height:50px;border:0;border-top:1px solid rgb(var(--ig-separator))}#menu>div{display:flex;justify-content:space-around}#list{width:100%;border:0}[role=main]{display:none!important}}
</style></head><body><div id="gap"><div><div id="menu"><div><a href="/">Home</a><a href="/reels/">Reels</a><a href="/explore/">Find</a><a href="/direct/inbox/">Chats</a></div></div></div></div>
${inbox ? `<div id="list"><h2>camp</h2>${rows}</div><div role="main"><div class="in">Made soup today</div><div class="me">Save me some</div><div class="in">Soup later?</div><div role="textbox" contenteditable="true">Message...</div></div>` : `<div role="main">${u.pathname}</div>`}
<script>addEventListener('click',e=>{const l=e.target.closest('a');if(l){e.preventDefault();history.pushState({},'',l.getAttribute('href'));document.body.append(document.createElement('u'))}})</script></body></html>`);
}
