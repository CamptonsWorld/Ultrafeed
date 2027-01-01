const test = require("node:test");
const assert = require("node:assert");
const P = require("../src/lib/parse.js");
const M = require("../src/lib/match.js");
const T = require("../src/lib/topics.js");

const media = (n, o = {}) => ({ type: "video", id_str: "9" + n, media_url_https: `https://pbs.twimg.com/ext_tw_video_thumb/${n}/pu/img/a.jpg`, original_info: { width: 1280, height: 720 }, video_info: { duration_millis: 10000, variants: [
  { content_type: "application/x-mpegURL", url: `https://video.twimg.com/ext_tw_video/${n}/pu/pl/a.m3u8` },
  { content_type: "video/mp4", bitrate: 256000, url: `https://video.twimg.com/ext_tw_video/${n}/pu/vid/480x270/a.mp4` },
  { content_type: "video/mp4", bitrate: 2176000, url: `https://video.twimg.com/ext_tw_video/${n}/pu/vid/1280x720/b.mp4` }] }, ...o });
const ID = "1870000000000000000";
const user = { result: { core: { screen_name: "stormy", name: "Stormy" } } };
const oldPost = (id, m, extra = {}) => ({ __typename: "Tweet", rest_id: id, core: { user_results: user }, legacy: { full_text: "Barn hit #tornado", entities: { hashtags: [{ text: "Tornado" }], urls: [] }, extended_entities: { media: m } }, ...extra });

test("The guide says the same in the README, the zip and on the website, and every picture is there", () => {
  const fs = require("node:fs"), read = (f) => fs.readFileSync(require("node:path").join(__dirname, "..", f), "utf8");
  const guide = read("Install Guide.html"), readme = read("README.md");
  const steps = [...guide.matchAll(/<i>(\d)<\/i><h2>(.*?)<\/h2>/g)].map((m) => `### ${m[1]}. ${m[2]}`);
  assert.equal(steps.length, 6);
  for (const s of steps) assert.ok(readme.includes(s), s);
  const pics = (t) => [...new Set(t.match(/guide\/\w+\.webp/g))].sort();
  assert.deepEqual(pics(guide), pics(readme));
  for (const p of pics(guide)) assert.ok(read(p) === read("docs/install/" + p), p);
  assert.equal(guide, read("docs/install/index.html"), "run npm run pack");
  assert.equal(read("guide/guide.js"), read("docs/install/guide/guide.js"), "run npm run pack");
});
test("reads a post from the old app and picks the biggest file first", () => {
  const [r] = P.videosIn({ data: { entries: [{ content: { tweet_results: { result: oldPost(ID, [media("111")]) } } }] } });
  assert.equal(r.handle, "stormy");
  assert.equal(r.mediaId, "111");
  assert.equal(r.mp4[0].h, 720);
  assert.deepEqual(r.tags, ["tornado"]);
  assert.equal(new Date(r.at).getUTCFullYear(), 2024);
});
test("skips ads and counts a repost once, as the original", () => {
  const out = P.videosIn([
    { promotedMetadata: { x: 1 }, tweet_results: { result: oldPost("1870000000000000001", [media("222")]) } },
    { ...oldPost("1870000000000000002", [media("111")]), legacy: { full_text: "RT", extended_entities: { media: [media("111")] }, retweeted_status_result: { result: oldPost(ID, [media("111")]) } } },
  ]);
  assert.deepEqual(out.map((r) => r.id), [ID]);
});
test("refuses media addresses that aren't X's own", () => {
  const bad = media("1"); bad.video_info.variants = [{ content_type: "video/mp4", url: "https://evil.example/a.mp4" }];
  assert.equal(P.videosIn(oldPost(ID, [bad])).length, 0);
});
test("notices when the creator turned downloads off", () => {
  assert.equal(P.videosIn(oldPost(ID, [media("1", { allow_download_status: { allow_download: false } })]))[0].locked, true);
});
test("reads the new app's Relay store, without ads or quoted posts mixed in", () => {
  const rec = {
    t: { __id: "t", __typename: "Tweet", rest_id: ID, core: { __ref: "c" }, details: { __ref: "d" }, "media_entities2(v:1)": { __refs: ["m"] }, quoted_tweet_results: { __ref: "q" } },
    q: { __id: "q", result: { __ref: "t" } }, c: { user_results: { __ref: "u" } }, u: { result: { __ref: "u2" } }, u2: { core: { __ref: "u3" } }, u3: { screen_name: "stormy", name: "S" },
    d: { full_text: "hello", hashtag_entities: { __refs: ["h"] } }, h: { text: "Barn" }, m: { ...media("333"), video_info: { __ref: "vi" }, original_info: null }, vi: { duration_millis: 5000, variants: { __refs: ["v"] } },
    v: { content_type: "video/mp4", bitrate: 1, url: "https://video.twimg.com/ext_tw_video/333/pu/vid/avc1/640x360/z.mp4" },
    ad: { promoted_metadata: { __ref: "x" }, tweet_results: { __ref: "ar" } }, ar: { result: { __ref: "at" } }, at: { __typename: "Tweet", rest_id: "1870000000000000009", core: { __ref: "c" }, media_entities2: { __refs: ["m"] } },
  };
  const out = P.videosInRelay({ get: (k) => rec[k], getRecordIDs: () => Object.keys(rec) });
  assert.equal(out.length, 1);
  assert.equal(out[0].handle, "stormy");
  assert.equal(out[0].h, 360);
  assert.deepEqual(out[0].tags, ["barn"]);
});

const rec = (id, mediaId, text, o = {}) => ({ key: id + ":" + mediaId, id, mediaId, kind: "video", handle: "h" + id, name: "", text, tags: [], links: [], at: 1.7e12, ms: 10000, w: 640, h: 360, mp4: [{ url: "x" }], ...o });
const noise = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const hash = (seed) => { const r = noise(seed); return Array.from({ length: 16 }, () => Math.floor(r() * 16).toString(16)).join(""); };

test("groups one upload shared by two people, best copy first", () => {
  const g = M.group([rec("1", "a", "x"), rec("2", "a", "y", { w: 1280, h: 720 }), rec("3", "b", "z")]);
  assert.equal(g.length, 2);
  assert.equal(g[0].copies[0][0].id, "2");
});
test("a trimmed copy matches, a different clip doesn't", () => {
  const a = Array.from({ length: 12 }, (_, i) => hash(i * 977 + 13));
  assert.equal(M.sameFootage(a, a.slice(4, 10)), true);
  assert.equal(M.sameFootage(a, Array.from({ length: 12 }, (_, i) => hash(i * 501 + 90001))), false);
});
test("covers alone need the same length", () => {
  const p = { a: { cover: hash(5) }, b: { cover: hash(5) } };
  assert.equal(M.group([rec("1", "a", ""), rec("2", "b", "")], p).length, 1);
  assert.equal(M.group([rec("1", "a", ""), rec("2", "b", "", { ms: 30000 })], p).length, 2);
});
test("same moment comes from shared detail, not from the words you searched", () => {
  const g = M.group([
    rec("1", "a", "Tornado tears roof off barn near Enid Oklahoma on Highway 81"),
    rec("2", "b", "Another angle of the Enid Oklahoma barn roof, Highway 81"),
    rec("3", "c", "Tornado drill at my school in Ohio"),
    rec("4", "d", "Tornado siren test"),
  ], {}, "tornado");
  assert.deepEqual(g.map((m) => m.copies.length), [2, 1, 1]);
});
test("also try offers words from two or more people, never ones already asked", () => {
  const items = [rec("1", "a", "Tornado near Enid Oklahoma", { tags: ["okwx"] }), rec("2", "b", "Tornado hits Enid Oklahoma", { tags: ["okwx"] }), rec("3", "c", "tornado lonely words")];
  const out = M.alsoTry(items, "tornado");
  assert.ok(out.includes("#okwx") && out.includes("enid oklahoma"));
  assert.ok(!out.some((t) => t.includes("lonely")));
});
test("topics turn into searches and file names stay safe", () => {
  assert.equal(T.toQuery("@nasa"), "from:nasa filter:native_video");
  assert.equal(T.queryOf(T.searchPath(T.toQuery("barn & storm"), "latest")), "barn & storm filter:native_video");
  assert.equal(T.fileName({ handle: "../a", id: "12", at: 0 || 1.7e12 }), "Ultrafeed/a_2023-11-14_12.mp4");
  assert.ok(T.covers("/home") && T.covers("/search?q=a") && !T.covers("/i/flow/login") && !T.covers("/messages") && !T.covers("/nasa/status/1"));
});
test("adds underneath without moving what's on screen", () => {
  const r = (key) => ({ key });
  const [a, b, c, d, e, f] = "abcdef".split("").map(r);
  const prev = [{ copies: [[a]] }, { copies: [[b]] }, { copies: [[c]] }];
  const next = [{ copies: [[d, a], [e]] }, { copies: [[c, b]] }, { copies: [[f]] }];
  const out = M.steady(prev, next, (x) => x.key === "b").map((m) => m.copies.map((s) => s.map((x) => x.key).join("")));
  assert.deepEqual(out, [["ad"], ["bc"], ["e"], ["f"]]);
  assert.equal(M.steady(prev, next, () => false), next);
});
test("remembers what was seen, and knows a re-upload by its cover and length", () => {
  const seen = M.seenIndex({ a: [1, "ffff0000ffff0000", 12000] });
  const prints = { b: { cover: "ffff0000ffff0001" }, c: { cover: "ffff0000ffff0001" }, d: { cover: "00000000ffffffff" } };
  assert.ok(M.wasSeen({ mediaId: "a", ms: 12000 }, {}, seen));
  assert.ok(M.wasSeen({ mediaId: "b", ms: 12590 }, prints, seen));
  assert.ok(!M.wasSeen({ mediaId: "c", ms: 14000 }, prints, seen));
  assert.ok(!M.wasSeen({ mediaId: "d", ms: 12000 }, prints, seen));
  assert.ok(!M.wasSeen({ mediaId: "e", ms: 12000 }, prints, seen));
});
test("Pinterest: addresses, searches and MP4s beside a stream", () => {
  const P = T.siteOf("www.pinterest.co.uk");
  assert.equal(P.id, "pinterest"); assert.equal(T.siteOf("uk.pinterest.com").id, "pinterest"); assert.equal(T.siteOf("x.com").id, "x");
  for (const h of ["pinterest.com.evil.io", "ads.pinterest.com", "business.pinterest.com", "help.pinterest.com"]) assert.equal(T.siteOf(h), undefined);
  assert.equal(P.queryOf(P.searchPath("clay & kiln")), "clay & kiln");
  assert.ok(P.covers("/") && P.covers("/homefeed/") && !P.covers("/pin/12/") && !P.covers("/someone/board/") && !P.covers("/settings/"));
  assert.equal(P.mp4From("https://v1.pinimg.com/videos/mc/hls/aa/bb/cc/" + "aabbcc".padEnd(32, "0") + ".m3u8")[0], "https://v1.pinimg.com/videos/mc/720p/aa/bb/cc/" + "aabbcc".padEnd(32, "0") + ".mp4");
  assert.deepEqual(P.mp4From("https://evil.io/videos/mc/hls/x.m3u8"), []);
});
test("Pinterest: finds JSON inside a script's call", () => {
  const { jsonIn } = require("../src/lib/pins.js");
  assert.deepEqual(jsonIn('f("a%7B{", {"a":"}\\"{","b":[1]});').at(-1), { a: '}"{', b: [1] });
});
test("News: keeps a story only with both sides, two sources and safe links", () => {
  const N = require("../src/lib/news.js"), raw = require("./fixtures/news.json");
  const { brief, wrong } = N.read(raw);
  assert.equal(brief.stories.length, 2);
  for (const w of ["needs both sides", "needs two different sources", "a view's url isn't an https link"]) assert.ok(wrong.includes("story 3: " + w), w);
  assert.equal(N.read({ ...raw, stories: raw.stories.slice(2) }).brief, null);
  for (const x of [null, [], "x", { date: "today" }]) assert.equal(N.read(x).brief, null);
});

test("the message for Claude carries the note, or asks for an explanation, and names the picture only when there is one", () => {
  const C = require("../src/lib/claude.js"), r = { id: "7", handle: "stormy", text: "Barn hit & gone #tornado\n\nwow" };
  const m = C.message(r, T.SITES.x, "  is this real? ", true);
  assert.ok(m.startsWith("is this real?\n\nVideo by @stormy on X: https://x.com/stormy/status/7\n\n"));
  assert.match(m, /"Barn hit & gone #tornado wow"/); assert.match(m, /attached picture/);
  assert.match(C.message(r, T.SITES.x, "", false), /^Explain this video/); assert.ok(!/picture/.test(C.message(r, T.SITES.x, "", false)));
  assert.equal(new URL(C.url(m)).searchParams.get("q"), m);
});

test("a kept video goes under the topic its words point to", () => {
  const S = require("../src/lib/shelves.js");
  const at = (text, hunted, tags = []) => S.topicOf({ text, tags }, hunted);
  assert.equal(at("OpenAI just shipped a new LLM"), "AI");
  assert.equal(at("J'ai un chat, il a mangé"), S.OTHER);
  assert.equal(at("Tornado near Enid #okwx", "", ["okwx"]), "Weather and nature");
  assert.equal(at("Python code for a website"), "Software");
  assert.equal(at("wow", "ai"), "AI");
  assert.equal(at("wow", "knife sharpening"), "Knife sharpening");
  assert.equal(at("wow", "@someone"), S.OTHER);
  assert.equal(at("My cat reacts to the siren"), "Animals");
  assert.equal(at("look", "from:nasa rocket launch"), "Science and space");
});

test("the copied list has each topic, and one line of words above each link", () => {
  const { asText } = require("../src/lib/shelves.js"), url = "https://x.com/a/status/1";
  assert.equal(asText([["AI", [{ who: "@a", text: "One\n\ntwo https://t.co/x", url }, { who: "@b", text: "", url }]], ["Games", [{ who: "", text: "", url }]]]),
    `AI\n1. @a: One two\n   ${url}\n2. @b\n   ${url}\n\nGames\n1. Video\n   ${url}`);
  const long = asText([["AI", [{ who: "@a", text: "🌪".repeat(200), url }]]]);
  assert.ok(long.includes("🌪".repeat(139) + "…\n") && long.isWellFormed());
});

test("a friend's chat is an address on Messenger or Instagram, and every app gets the link whole", () => {
  const { APPS, place } = require("../src/lib/friends.js");
  assert.deepEqual(place("https://www.facebook.com/messages/t/123?x=1#y"), { app: "messenger", url: "https://www.facebook.com/messages/t/123/" });
  assert.deepEqual(place("https://www.facebook.com/messages/e2ee/t/99/"), { app: "messenger", url: "https://www.facebook.com/messages/e2ee/t/99/" });
  assert.deepEqual(place("https://www.instagram.com/direct/t/178/"), { app: "instagram", url: "https://www.instagram.com/direct/t/178/" });
  for (const bad of ["https://www.facebook.com/messages/", "https://www.instagram.com/direct/inbox/", "https://www.facebook.com.evil.com/messages/t/1/", "http://www.facebook.com/messages/t/1/", "https://www.facebook.com/messages/t/../../x", "javascript:alert(1)", ""]) assert.equal(place(bad), null, bad);
  const link = "https://x.com/a/status/1?s=2&t=3";
  for (const a of APPS.filter((x) => x.to && !x.paste)) assert.ok(a.to(link, "a").includes(encodeURIComponent(link)), a.id);
});
test("only chats, projects and threads on claude.ai can be sent to", () => {
  const { place, typed } = require("../src/lib/claude.js");
  assert.equal(place("https://claude.ai/chat/1b2c3d4e-0000?x=1#y"), "https://claude.ai/chat/1b2c3d4e-0000");
  assert.equal(place("https://claude.ai/code/project/chan_1?thread=cmsg_2&a=b"), "https://claude.ai/code/project/chan_1?thread=cmsg_2");
  assert.equal(place("https://claude.ai/code/session_01abc"), "https://claude.ai/code/session_01abc");
  for (const bad of ["https://claude.ai/new", "https://claude.ai/settings/profile", "https://claude.ai.evil.com/chat/12345678", "https://evil.com/chat/12345678", "http://claude.ai/chat/12345678", "javascript:alert(1)", ""]) assert.equal(place(bad), "", bad);
  assert.deepEqual(typed("My film claude.ai/project/12345678"), { url: "https://claude.ai/project/12345678", name: "My film" });
  assert.equal(typed("kiln"), null);
});
