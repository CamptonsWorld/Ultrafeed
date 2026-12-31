// A stand-in for facebook.com, with made-up people. Its shape follows what open-source Facebook cleaners
// document as of December 2026; it isn't a copy of the real page.
const scatter = (word) => {
  // The label as Facebook hides it: letters out of order, placed by position, with decoys on a second line.
  const real = [...word].map((c, i) => [c, i * 9, 0]), decoys = [..."tromelh"].map((c, i) => [c, i * 9, 30]);
  return `<a href="?__cft__[0]=AZx" style="position:relative;display:inline-block;width:100px;height:16px;overflow:hidden">${[...real, ...decoys].sort((a, b) => a[0].charCodeAt() - b[0].charCodeAt()).map(([c, x, y]) => `<span style="position:absolute;left:${x}px;top:${y}px">${c}</span>&#847;`).join("")}</a>`;
};
let n = 0;
const post = (id, who, text, { by = "", meta = `<a href="/${id}/posts/1">2h</a>`, extra = "", link = "/" + id } = {}) =>
  `<div aria-posinset="${++n}" id="${id}" class="post"><div><div data-ad-rendering-role="profile_name"><h4><a href="${link}">${who}</a>${by}</h4></div><div>${meta}</div><div data-ad-rendering-role="story_message">${text}</div>${extra}</div></div>`;
const act = (word) => `<span aria-hidden="true"> · </span><div role="button" tabindex="0" style="display:inline"><span>${word}</span></div>`;
const comment = (text) => `<div role="article" aria-label="Comment by Sam"><h3><a href="/sam">Sam</a></h3><div role="button">Follow</div><span>${text}</span></div>`;
const reels = [1, 2, 3, 4].map((k) => `<a href="/reel/${k}/">clip</a>`).join("");
const POSTS = () => ((n = 0), [
  post("ana", "Ana Ruiz", "Made soup today"),
  post("shop", "Kettle Shop", "Half price kettles", { meta: scatter("Sponsored") }),
  post("about", "Bed Brand", "Sleep well", { meta: `<a href="https://www.facebook.com/ads/about/?x=1"><span>Sponsored</span></a>` }),
  post("svgad", "Shoe Brand", "New shoes", { meta: `<a href="#"><svg width="60" height="16"><use href="#gid1"></use></svg></a>` }),
  post("stranger", "Viral Clips", "You won't believe it", { by: act("Follow") }),
  post("joinme", "Dog Lovers", "Who's a good dog", { by: act("Join"), link: "/groups/1/" }),
  post("mygroup", "Street Neighbours", "Bins go out Tuesday", { by: ` <a href="/lee">Lee</a>${act("Follow")}`, link: "/groups/2/" }),
  post("ben", "Ben Okafor", "Suggested for you", { extra: comment("Sponsored") + comment("Suggested for you") }),
  post("cy", "Cy Young", "Look at this", { extra: `<div class="shared"><div data-ad-rendering-role="profile_name"><h4><a href="/clips">Viral Clips</a>${act("Follow")}</h4></div><a href="/reel/9/">clip</a></div>` }),
  post("sug", "Cooking Daily", "Ten soups", { meta: "<span>Suggested for you</span>" }),
  `<div data-virtualized="false" id="reels" class="post"><h3><span>Reels and short videos</span></h3>${reels}</div>`,
  `<div data-virtualized="false" id="pymk" class="post"><h3><span>People you may know</span></h3><a href="/friends/">See all</a></div>`,
  post("page", "City Library", "Open late on Friday", { link: "https://www.facebook.com/CityLibrary?__cft__[0]=AZx" }),
  post("page2", "Tram Museum", "New tram", { link: "/profile.php?id=9002&__tn__=x" }),
  post("pro", "Dee Pro", "I paint now", { link: "/dee.pro" }),
].join(""));
const nav = (label, links) => `<div role="navigation" aria-label="${label}">${links}</div>`;
const MENU = ["/friends/", "/watch/", "/marketplace/?ref=app_tab", "/groups/feed/", "/gaming/play/"].map((h) => `<a href="${h}">${h.split("/")[1]}</a> `).join("");
// Facebook's data for the authors: Pages are marked as extra profiles. Dee is a person in professional mode.
const actor = (id, url, extra, page) => ({ node: { __typename: "Story", actors: [{ __typename: "User", id, url: "https://www.facebook.com/" + url }], sections: { photo: { actors: [{ __typename: "User", id, is_additional_profile_plus: extra, delegate_page: page ? { id: "5" + id, is_business_page_active: false } : null }] } } } });
const FIRST = [actor("9001", "CityLibrary", true, true), actor("9003", "dee.pro", false, true), actor("9004", "ana", false, false)];
const LATER = [actor("9002", "profile.php?id=9002", true, true)];
export function facebook(state, u, a) {
  if (u.pathname === "/api/graphql/") { a.writeHead(200, { "content-type": "text/html" }); return a.end(LATER.map((x) => JSON.stringify(x)).join("\n") + '\n{"label":"end"}'); }
  a.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; require-trusted-types-for 'script'" });
  if (state.out) return a.end('<!doctype html><html><body><div role="banner">f</div><form><input name="email"><input name="pass" type="password"><button>Log in</button></form></body></html>');
  const home = u.pathname === "/", feeds = u.searchParams.has("sk");
  const top = `<div role="banner"><a href="/" aria-label="Facebook">f</a> <input placeholder="Search Facebook"></div>${nav("Facebook", `<a href="/">home</a> ${MENU}`)}<div class="acct" role="navigation" aria-label="Account controls and settings"><div role="button" aria-label="Menu">menu</div><div role="button" aria-label="Messenger">chats</div><div role="button" aria-label="Notifications">bell</div><div role="button" aria-label="Your profile">me</div></div>`;
  const side = feeds ? nav("Feeds", '<a href="/?filter=all&sk=h_chr">All</a> <a href="/?filter=friends&sk=h_chr">Friends</a>') : nav("Shortcuts", MENU);
  const body = home
    ? `${side}<div role="main"><div role="region" aria-label="Stories">stories</div><div class="feed">${POSTS()}</div></div><div role="complementary">Sponsored<br>Birthdays<br>Contacts</div>`
    : u.pathname.startsWith("/messages") ? `${nav("Chats", '<a href="/messages/t/1/">Ana Ruiz</a><br><a href="/messages/marketplace/">Marketplace</a>')}<div role="main">Hi! Soup later?<div role="textbox" contenteditable="true" aria-label="Write to Ana Ruiz" style="min-height:24px">${""}</div></div><div role="complementary">Chat info</div>`
    : `<div role="main">${u.pathname}</div>`;
  a.end(`<!doctype html><html class="${process.env.LIGHT ? "" : "__fb-dark-mode"}"><head><title>Facebook</title><style>
body{margin:0;font:15px/1.4 system-ui;background:#f0f2f5;color:#111;padding-top:56px}.__fb-dark-mode body{background:#1c1c1d;color:#e2e5e9}
[role=banner]{position:fixed;inset:0 0 auto;height:56px;background:#fff;line-height:56px;padding-left:16px}.__fb-dark-mode [role=banner],.__fb-dark-mode .post{background:#252728}
[aria-label=Facebook][role=navigation]{position:fixed;top:18px;left:0;right:0;text-align:center}.acct{position:fixed;top:18px;right:16px;display:flex;gap:12px}
[aria-label=Shortcuts],[aria-label=Feeds]{position:fixed;left:16px;top:80px;width:260px}[role=complementary]{position:fixed;right:16px;top:80px;width:200px}
[aria-label=Chats]{position:fixed;left:16px;top:80px;width:260px}[role=main]{width:640px;margin:16px auto}.post{background:#fff;border-radius:8px;padding:12px 16px;margin-bottom:14px}h3,h4{margin:0}a{color:inherit;text-decoration:none}
</style></head><body><div style="position:absolute;left:-999px"><span id="gid1">Sponsored</span></div><script type="application/json" data-sjs>${JSON.stringify({ require: [[0, FIRST]] })}</script>${top}${body}<script>
const x=new XMLHttpRequest();x.open('POST','/api/graphql/');x.send();
window.sends=0;addEventListener('keydown',e=>{if(e.key==='Enter')sends++});for(const a of document.querySelectorAll('a[href*="/messages/t/"]'))a.onclick=e=>{e.preventDefault();history.pushState({},'',a.getAttribute('href'));const b=document.querySelector('[role=textbox]');b.replaceWith(b.cloneNode())};
document.querySelector('[aria-label=Facebook][href="/"]').onclick=e=>{e.preventDefault();history.pushState({},'','/');document.title='Home'; document.body.append(document.createElement('i'))};
</script></body></html>`);
}
