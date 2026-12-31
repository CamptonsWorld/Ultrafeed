// A stand-in for x.com and its media hosts, with made-up posts in both of X's data shapes.
import https from "node:https";
import fs from "node:fs";
import { execSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { facebook } from "./facebook-page.mjs";
import { instagram } from "./instagram-page.mjs";
const M = new URL("./fixtures/media/", import.meta.url).pathname;
const id = (n) => String(1995000000000000000n + BigInt(n) * 4000000000000n);
export const POSTS = [
  [1, "stormlena", "111", "Tornado takes the roof off a barn near Enid Oklahoma, Highway 81 #okwx", 1280, 720, 12000],
  [2, "plainschaser", "111", "Unreal. Enid Oklahoma right now #okwx", 1280, 720, 12000],
  [3, "reposter9", "112", "barn roof gone, Enid Oklahoma tornado", 320, 180, 7000],
  [4, "clipsdaily", "113", "tornado vs barn", 640, 480, 12000],
  [5, "roadcam", "114", "Second angle of the barn roof near Enid Oklahoma, from Highway 81 #okwx", 640, 360, 9000],
  [6, "gardenfan", "115", "My cat reacts to the tornado siren", 640, 360, 12000],
  [7, "tallvideo", "116", "Vertical view of a dust devil", 360, 640, 15000, { locked: true, long: true }],
  [8, "adbrand", "117", "Buy storm shelters", 640, 360, 6000, { ad: true }],
];
export const NEXT = [[9, "latecomer", "117", "Shelf cloud timelapse over Kansas", 640, 360, 6000]];
const media = ([, , m, , w, h, ms, o = {}]) => ({ type: "video", id_str: m, media_url_https: `https://pbs.twimg.com/ext_tw_video_thumb/${m}/pu/img/${m}.jpg`, original_info: { width: w, height: h }, allow_download_status: { allow_download: !o.locked }, video_info: { duration_millis: ms, variants: [{ content_type: "application/x-mpegURL", url: `https://video.twimg.com/ext_tw_video/${m}/pu/pl/x.m3u8` }, { content_type: "video/mp4", bitrate: 832000, url: `https://video.twimg.com/ext_tw_video/${m}/pu/vid/avc1/${w}x${h}/${m}.mp4` }] } });
const tags = (t) => [...t.matchAll(/#(\w+)/g)].map((x) => ({ text: x[1] }));
/** More of the feed, for as long as it's scrolled. Every third part has no videos in it. */
const deep = (n) => (n % 3 === 0 ? [] : [0, 1, 2, 3].map((k) => [100 + n * 4 + k, "deep" + n + "x" + k, String(900000 + n * 40 + k * 10 + 1 + (n + k) % 6), "Part " + n + " clip " + k, 640, 360, 20000 + (n * 4 + k) * 1500]));
export const LONG = "Vertical view of a dust devil.\n\n" + "It crossed the field in about a minute &amp; nobody was hurt. ".repeat(14) + "More: https://t.co/aaa\n\nThe end. https://t.co/vid7";
const answer = (posts) => ({ data: { search_by_raw_query: { search_timeline: { timeline: { instructions: [{ entries: posts.map((p) => ({ content: { itemContent: { ...(p[7]?.ad ? { promotedMetadata: { advertiser: 1 } } : {}), tweet_results: { result: { __typename: "Tweet", rest_id: id(p[0]), core: { user_results: { result: { core: { screen_name: p[1], name: p[1] } } } }, ...(p[7]?.long ? { note_tweet: { note_tweet_results: { result: { text: LONG, entity_set: { urls: [{ url: "https://t.co/aaa", expanded_url: "https://www.weather.gov/oun/devils" }] } } } } } : {}), legacy: { full_text: p[3] + " https://t.co/vid" + p[0], favorite_count: 4821, entities: { hashtags: tags(p[3]), urls: [] }, extended_entities: { media: [media(p)] } } } } } } })) }] } } } } });
function relay(posts) {
  const r = {};
  for (const p of posts) {
    const k = "T" + p[0], m = media(p);
    r[k] = { __id: k, __typename: "Tweet", rest_id: id(p[0]), core: { __ref: k + "c" }, details: { __ref: k + "d" }, media_entities2: { __refs: [k + "m"] } };
    r[k + "c"] = { user_results: { __ref: k + "u" } }; r[k + "u"] = { result: { __ref: k + "U" } }; r[k + "U"] = { core: { screen_name: p[1], name: p[1] } };
    r[k + "d"] = { full_text: p[3], hashtag_entities: tags(p[3]) };
    r[k + "m"] = { ...m, video_info: { __ref: k + "v" } }; r[k + "v"] = { duration_millis: p[6], variants: m.video_info.variants };
    if (p[7]?.ad) { r[k + "ad"] = { promoted_metadata: { x: 1 }, tweet_results: { __ref: k + "R" } }; r[k + "R"] = { result: { __ref: k } }; }
  }
  return r;
}
const likes = `<article style="height:600px"><button onclick="window.liked=1">4,821 likes</button></article>`.repeat(6);
const oldApp = `<!doctype html><html><body><div id="react-root">${likes}</div><script>
document.addEventListener('keydown',e=>{if(e.key==='l')window.liked=1});
const load=(n)=>fetch('/i/api/graphql/abc/SearchTimeline?page='+n).then(r=>r.json()).catch(()=>{});
const deep=DEEP;load(1);let more=0,n=1;
if(deep)addEventListener('scroll',()=>{if(!more&&innerHeight+scrollY>=document.documentElement.scrollHeight-50){more=1;setTimeout(()=>load(++n).then(()=>{const a=document.createElement('article');a.style.height='1500px';document.querySelector('#react-root').append(a);more=0}),300)}});
else addEventListener('scroll',()=>{if(!more&&innerHeight+scrollY>=document.documentElement.scrollHeight-50){more=1;load(2)}});
</script></body></html>`;
const newApp = `<!doctype html><html data-app-version="1"><body><main>${likes}</main><script>
const rec=${JSON.stringify(relay(POSTS))};
const source={get:k=>rec[k],getRecordIDs:()=>Object.keys(rec),size:()=>Object.keys(rec).length};
const env={getStore:()=>({getSource:()=>source})};
setTimeout(()=>{const root={stateNode:{}};root.stateNode.current={memoizedProps:{},child:{memoizedProps:{router:{options:{context:{relayEnvironment:env}}}},child:null,sibling:null},sibling:null};document['__reactContainer$t']=root;
for(const c of [...document.documentElement.children])if(!['HEAD','BODY'].includes(c.tagName))c.remove();},300);
</script></body></html>`;
// A stand-in for Pinterest: the first Pins inside the page, the rest by request, and rules that block outside media.
const sig = (m) => ("a" + m).padEnd(32, "0");
const at = (m) => { const f = sig(m); return `${f.slice(0, 2)}/${f.slice(2, 4)}/${f.slice(4, 6)}/${f}`; };
const vids = (m, w, h, ms) => ({ ...(m === "116" ? {} : { V_720P: { url: `https://v1.pinimg.com/videos/mc/720p/${at(m)}.mp4`, width: w, height: h, duration: ms, thumbnail: `https://i.pinimg.com/videos/thumbnails/originals/${at(m)}.0000000.jpg` } }), V_HLSV4: { url: `https://v1.pinimg.com/videos/mc/hls/${at(m)}.m3u8`, width: w, height: h, duration: ms, thumbnail: `https://i.pinimg.com/videos/thumbnails/originals/${at(m)}.0000000.jpg` } });
const pinOf = ([n, who, m, text, w, h, ms, o = {}]) => ({ id: String(900000 + n), type: "pin", grid_title: text, description: "", created_at: "Tue, 15 Dec 2026 10:00:00 +0000", is_promoted: !!o.ad, reaction_counts: { 1: 4821 }, pinner: { id: "77" + n, username: who, full_name: who }, images: { "736x": { url: `https://i.pinimg.com/736x/${at(m || "117")}.jpg`, width: 736, height: 900 } },
  ...(m ? (o.story ? { story_pin_data: { pages: [{ blocks: [{ type: "story_pin_video_block", video: { id: "5" + n, video_list: vids(m, w, h, ms) } }] }] } } : { videos: { id: "5" + n, video_list: vids(m, w, h, ms) } }) : {}) });
const relayPin = (p) => { const o = pinOf(p); return { __typename: "Pin", id: "UGlu" + p[0], entityId: o.id, gridTitle: o.grid_title, createdAt: o.created_at, pinner: { username: p[1], fullName: p[1] }, videos: { videoList: { v720P: o.videos.video_list.V_720P, vHLSV4: o.videos.video_list.V_HLSV4 } } }; };
const PINS = [[1, "clay_studio", "111", "Throwing a tall vase", 720, 1280, 12000], [2, "repinner", "111", "vase", 720, 1280, 12000], [3, "photo_only", "", "Glaze chart"], [4, "kilnfan", "116", "Opening the kiln", 360, 640, 15000], [5, "seller", "117", "Buy a wheel", 640, 360, 6000, { ad: true }], [6, "ideas", "114", "Slab mug in five steps", 640, 360, 9000, { story: true }]];
function pinterest(state, u, a) {
  if (u.pathname.startsWith("/resource/")) {
    if (state.limit) { a.writeHead(429, { "retry-after": "600" }); return a.end(); }
    const d = JSON.parse(u.searchParams.get("data")).options;
    const list = d.page > 1 ? [[20, "wheelhouse", "115", "Pulling handles", 640, 360, 12000]] : PINS;
    a.writeHead(200, { "content-type": "application/json" });
    return a.end(JSON.stringify({ resource_response: { status: "success", data: u.pathname.includes("Search") ? { results: list.map(pinOf) } : list.map(pinOf) } }));
  }
  a.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https://*.pinimg.com; media-src blob:; connect-src 'self' https://*.pinimg.com" });
  if (state.out) return a.end('<!doctype html><html><body><div id="__PWS_ROOT__"><button data-test-id="simple-login-button">Log in</button></div></body></html>');
  const search = u.pathname.startsWith("/search/");
  const first = state.graph ? `<script>window.__PWS_RELAY_REGISTER_COMPLETED_REQUEST__&&0;(()=>{})("spec%22%7B", ${JSON.stringify({ data: { v3HomeFeed: { edges: PINS.filter((p) => p[2] === "111").map((p) => ({ node: relayPin(p) })) } } })});</script>`
    : search ? "" : `<script id="__PWS_INITIAL_PROPS__" type="application/json">${JSON.stringify({ initialReduxState: { pins: Object.fromEntries(PINS.map((p) => [String(900000 + p[0]), pinOf(p)])) } })}</script>`;
  a.end(`<!doctype html><html><body><div id="__PWS_ROOT__">${`<div style="height:600px">4,821 reactions</div>`.repeat(5)}</div>${first}<script>
document.addEventListener('keydown',()=>window.heard=1);
const load=n=>{const x=new XMLHttpRequest();x.open('GET','/resource/${search ? "BaseSearch" : "UserHomefeed"}Resource/get/?data='+encodeURIComponent(JSON.stringify({options:{page:n}})));x.send()};
${search ? "load(1);" : ""}let more=0;addEventListener('scroll',()=>{if(!more&&innerHeight+scrollY>=document.documentElement.scrollHeight-50){more=1;load(2)}});
</script></body></html>`);
}
/** A stand-in for claude.ai: a rich text box that takes pastes, or one that takes only typing and its file button. */
const claude = (state, u) => `<!doctype html><title>${{ "/chat/aaaaaaaa-1111": "Tornado research - Claude", "/project/bbbbbbbb-2222": "Storm film | Claude" }[u.pathname] || "Claude"}</title>
<nav><a href="/new">New chat</a><a href="/chat/aaaaaaaa-1111">Tornado research</a><a href="/chat/cccccccc-3333">Kiln plans</a><a href="/settings/profile">Settings</a></nav>
${u.searchParams.has("thread") ? '<div contenteditable="true" id="main" style="position:fixed;left:200px;bottom:0;width:300px;height:40px"></div>' : ""}
<form style="position:fixed;right:20px;bottom:40px;width:400px"><input type="file" hidden><div id="pics"></div><div id="box" contenteditable="true" style="min-height:40px;white-space:pre-wrap"></div></form><script>
const box=document.querySelector("#box"),pics=document.querySelector("#pics"),show=(f)=>{const i=new Image();i.src=URL.createObjectURL(f);i.alt=f.name+" "+f.size;pics.append(i)};
document.querySelector("input").onchange=(e)=>[...e.target.files].forEach(show);window.sends=0;document.querySelector("form").onsubmit=()=>{sends++};addEventListener("keydown",(e)=>{if(e.key==="Enter")sends++});
if(!${!!state.stubborn})box.addEventListener("paste",(e)=>{const f=[...e.clipboardData.files];if(f.length){e.preventDefault();return f.forEach(show)}const t=e.clipboardData.getData("text/plain");if(t){e.preventDefault();box.append(t)}});
setTimeout(()=>{const q=new URLSearchParams(location.search).get("q");if(q)box.textContent=q},400);
</script>`;
export function serve(state) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uf-cert-"));
  execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${dir}/k.pem -out ${dir}/c.pem -days 2 -subj /CN=x.com`, { stdio: "ignore" });
  const s = https.createServer({ key: fs.readFileSync(dir + "/k.pem"), cert: fs.readFileSync(dir + "/c.pem") }, (q, a) => {
    const h = q.headers.host.split(":")[0], u = new URL(q.url, "https://" + h);
    state.hits.push(h + u.pathname + u.search);
    if (h === "claude.ai") { a.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return a.end(claude(state, u)); }
    if (h === "raw.githubusercontent.com") {
      a.writeHead(state.noNews ? 503 : 200, { "content-type": "text/plain; charset=utf-8", "access-control-allow-origin": "*" });
      return a.end(state.noNews ? "" : fs.readFileSync(state.news || new URL("./fixtures/news.json", import.meta.url)));
    }
    if (h === "www.facebook.com") return facebook(state, u, a);
    if (h === "www.instagram.com") return instagram(state, u, a);
    if (h === "www.pinterest.com") return pinterest(state, u, a);
    if (/pinimg\.com$/.test(h)) {
      const n = /\/a(\d{3})0+/.exec(u.pathname)?.[1], jpg = u.pathname.endsWith(".jpg");
      // Pin 116 comes only as a stream, with a 720p MP4 beside it.
      if (!n || u.pathname.includes("m3u8") || (n === "116" && !jpg && !u.pathname.includes("/mc/720p/"))) { a.writeHead(404); return a.end(); }
      u.pathname = "/" + n + (jpg ? ".jpg" : ".mp4");
    }
    if (h === "x.com") {
      if (u.pathname.startsWith("/i/api/")) {
        if (state.limit) { a.writeHead(429, { "x-rate-limit-reset": String(Math.floor(Date.now() / 1000) + 600) }); return a.end(); }
        a.writeHead(200, { "content-type": "application/json" });
        return a.end(JSON.stringify(answer(u.searchParams.get("page") === "1" ? POSTS : state.deep ? deep(+u.searchParams.get("page")) : NEXT)));
      }
      a.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https://pbs.twimg.com; media-src blob: https://video.twimg.com; connect-src 'self'" });
      return a.end(state.empty ? "<!doctype html><html><body><p>changed</p></body></html>" : state.app === "new" ? newApp : oldApp.replace("DEEP", String(!!state.deep)));
    }
    const file = state.file?.(path.basename(u.pathname)) || M + path.basename(u.pathname).replace(/^9\d*(\d)\./, (_, d) => "11" + (+d % 6 + 1) + ".");
    if (!fs.existsSync(file)) { a.writeHead(404); return a.end(); }
    const buf = fs.readFileSync(file), type = file.endsWith("jpg") ? "image/jpeg" : "video/mp4";
    a.setHeader("access-control-allow-origin", "*");
    const r = /bytes=(\d+)-(\d*)/.exec(q.headers.range || "");
    if (r) { const b = +r[1], e = r[2] ? +r[2] : buf.length - 1; a.writeHead(206, { "content-type": type, "content-range": `bytes ${b}-${e}/${buf.length}`, "accept-ranges": "bytes", "content-length": e - b + 1 }); return a.end(buf.subarray(b, e + 1)); }
    a.writeHead(200, { "content-type": type, "content-length": buf.length, "accept-ranges": "bytes" }); a.end(buf);
  });
  return new Promise((ok) => s.listen(0, "127.0.0.1", () => ok({ port: s.address().port, close: () => s.close() })));
}
