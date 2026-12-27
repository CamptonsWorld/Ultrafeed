// A stand-in for x.com and its media hosts, with made-up posts in both of X's data shapes.
import https from "node:https";
import fs from "node:fs";
import { execSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
const M = new URL("./fixtures/media/", import.meta.url).pathname;
const id = (n) => String(1995000000000000000n + BigInt(n) * 4000000000000n);
export const POSTS = [
  [1, "stormlena", "111", "Tornado takes the roof off a barn near Enid Oklahoma, Highway 81 #okwx", 1280, 720, 12000],
  [2, "plainschaser", "111", "Unreal. Enid Oklahoma right now #okwx", 1280, 720, 12000],
  [3, "reposter9", "112", "barn roof gone, Enid Oklahoma tornado", 320, 180, 7000],
  [4, "clipsdaily", "113", "tornado vs barn", 640, 480, 12000],
  [5, "roadcam", "114", "Second angle of the barn roof near Enid Oklahoma, from Highway 81 #okwx", 640, 360, 9000],
  [6, "gardenfan", "115", "My cat reacts to the tornado siren", 640, 360, 12000],
  [7, "tallvideo", "116", "Vertical view of a dust devil", 360, 640, 15000, { locked: true }],
  [8, "adbrand", "117", "Buy storm shelters", 640, 360, 6000, { ad: true }],
];
export const NEXT = [[9, "latecomer", "117", "Shelf cloud timelapse over Kansas", 640, 360, 6000]];
const media = ([, , m, , w, h, ms, o = {}]) => ({ type: "video", id_str: m, media_url_https: `https://pbs.twimg.com/ext_tw_video_thumb/${m}/pu/img/${m}.jpg`, original_info: { width: w, height: h }, allow_download_status: { allow_download: !o.locked }, video_info: { duration_millis: ms, variants: [{ content_type: "application/x-mpegURL", url: `https://video.twimg.com/ext_tw_video/${m}/pu/pl/x.m3u8` }, { content_type: "video/mp4", bitrate: 832000, url: `https://video.twimg.com/ext_tw_video/${m}/pu/vid/avc1/${w}x${h}/${m}.mp4` }] } });
const tags = (t) => [...t.matchAll(/#(\w+)/g)].map((x) => ({ text: x[1] }));
/** More of the feed, for as long as it's scrolled. Every third part has no videos in it. */
const deep = (n) => (n % 3 === 0 ? [] : [0, 1, 2, 3].map((k) => [100 + n * 4 + k, "deep" + n + "x" + k, String(900000 + n * 40 + k * 10 + 1 + (n + k) % 6), "Part " + n + " clip " + k, 640, 360, 20000 + (n * 4 + k) * 1500]));
const answer = (posts) => ({ data: { search_by_raw_query: { search_timeline: { timeline: { instructions: [{ entries: posts.map((p) => ({ content: { itemContent: { ...(p[7]?.ad ? { promotedMetadata: { advertiser: 1 } } : {}), tweet_results: { result: { __typename: "Tweet", rest_id: id(p[0]), core: { user_results: { result: { core: { screen_name: p[1], name: p[1] } } } }, legacy: { full_text: p[3], favorite_count: 4821, entities: { hashtags: tags(p[3]), urls: [] }, extended_entities: { media: [media(p)] } } } } } } })) }] } } } } });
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
export function serve(state) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uf-cert-"));
  execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${dir}/k.pem -out ${dir}/c.pem -days 2 -subj /CN=x.com`, { stdio: "ignore" });
  const s = https.createServer({ key: fs.readFileSync(dir + "/k.pem"), cert: fs.readFileSync(dir + "/c.pem") }, (q, a) => {
    const h = q.headers.host.split(":")[0], u = new URL(q.url, "https://" + h);
    state.hits.push(h + u.pathname + u.search);
    if (h === "x.com") {
      if (u.pathname.startsWith("/i/api/")) {
        if (state.limit) { a.writeHead(429, { "x-rate-limit-reset": String(Math.floor(Date.now() / 1000) + 600) }); return a.end(); }
        a.writeHead(200, { "content-type": "application/json" });
        return a.end(JSON.stringify(answer(u.searchParams.get("page") === "1" ? POSTS : state.deep ? deep(+u.searchParams.get("page")) : NEXT)));
      }
      a.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https://pbs.twimg.com; media-src blob: https://video.twimg.com; connect-src 'self'" });
      return a.end(state.empty ? "<!doctype html><html><body><p>changed</p></body></html>" : state.app === "new" ? newApp : oldApp.replace("DEEP", String(!!state.deep)));
    }
    const file = M + path.basename(u.pathname).replace(/^9\d*(\d)\./, (_, d) => "11" + (+d % 6 + 1) + ".");
    if (!fs.existsSync(file)) { a.writeHead(404); return a.end(); }
    const buf = fs.readFileSync(file), type = file.endsWith("jpg") ? "image/jpeg" : "video/mp4";
    const r = /bytes=(\d+)-(\d*)/.exec(q.headers.range || "");
    if (r) { const b = +r[1], e = r[2] ? +r[2] : buf.length - 1; a.writeHead(206, { "content-type": type, "content-range": `bytes ${b}-${e}/${buf.length}`, "accept-ranges": "bytes", "content-length": e - b + 1 }); return a.end(buf.subarray(b, e + 1)); }
    a.writeHead(200, { "content-type": type, "content-length": buf.length, "accept-ranges": "bytes" }); a.end(buf);
  });
  return new Promise((ok) => s.listen(0, "127.0.0.1", () => ok({ port: s.address().port, close: () => s.close() })));
}
