import test from "node:test";
import assert from "node:assert/strict";
import xParse from "../src/lib/parse.js";
globalThis.__ufParse ??= xParse; // the app loads it as a plain script
await import("../android/app/src/main/assets/parse.js");
const { itemsIn, jsonIn, postAt, xIn, xInStore } = globalThis.__uf;
const pic = (n) => ({ candidates: [{ url: `https://scontent.cdninstagram.com/${n}s.jpg`, width: 320, height: 400 }, { url: `https://scontent.cdninstagram.com/${n}.jpg`, width: 1080, height: 1350 }] });
const reel = { code: "REEL1", media_type: 2, product_type: "clips", user: { username: "ana" }, caption: { text: "clay" }, like_count: 4821, taken_at: 1766000000, video_duration: 9.5, image_versions2: pic("r"), video_versions: [{ url: "https://scontent.cdninstagram.com/r480.mp4", width: 480, height: 854 }, { url: "https://scontent.cdninstagram.com/r720.mp4", width: 720, height: 1280 }] };
const tt = { id: "7500000000000000001", desc: "wheel #clay", createTime: "1766000000", author: { uniqueId: "bo" }, stats: { diggCount: 4821 }, video: { duration: 12, width: 576, height: 1024, cover: "https://p16.tiktokcdn.com/c.jpg", playAddr: "https://v16-webapp-prime.tiktok.com/play.mp4", downloadAddr: "https://v16-webapp-prime.tiktok.com/watermarked.mp4", bitrateInfo: [{ CodecType: "h265_hvc1", Bitrate: 9, PlayAddr: { UrlList: ["https://v16-webapp-prime.tiktok.com/hevc.mp4"] } }, { CodecType: "h264", Bitrate: 5, PlayAddr: { UrlList: ["https://v16-webapp-prime.tiktok.com/h264.mp4", "https://www.tiktok.com/aweme/v1/play/?x=1"] } }] } };

test("Instagram: best file, no counts, no ads, no stories", () => {
  const feed = { data: { xdt_api__v1__feed__timeline__connection: { edges: [
    { node: { media: reel, ad: null } }, { node: { explore_story: { media: { ...reel, code: "SUGG1" } }, ad: null } },
    { node: { media: null, ad: { items: [{ ...reel, code: "ADAD1" }] } } }, { node: { media: { ...reel, code: "ADAD2", ad_id: "9" } } }, { node: { media: { ...reel, code: "STORY", product_type: "story" } } } ] } } };
  const got = itemsIn(feed);
  assert.deepEqual(got.map((i) => i.key), ["ig:REEL1", "ig:SUGG1"]);
  assert.equal(got[0].media[0].urls[0], "https://scontent.cdninstagram.com/r720.mp4");
  assert.equal(got[0].link, "https://www.instagram.com/reel/REEL1/");
  assert.equal(got[0].ms, 9500);
  assert.ok(!JSON.stringify(got).includes("4821"));
});
test("Instagram: a carousel is one post with its parts in order", () => {
  const [c] = itemsIn({ code: "CARO1", media_type: 8, user: { username: "ana" }, caption: null, carousel_media: [{ image_versions2: pic("a") }, { ...reel, code: "part" }] });
  assert.deepEqual(c.media.map((m) => m.video), [false, true]);
  assert.equal(c.cover, "https://scontent.cdninstagram.com/a.jpg");
});
test("TikTok: clean H.264 first, never the watermarked copy or HEVC", () => {
  const [v] = itemsIn({ itemList: [tt, { ...tt, id: "7500000000000000002", isAd: true }] });
  assert.deepEqual(v.media[0].urls, ["https://v16-webapp-prime.tiktok.com/h264.mp4", "https://v16-webapp-prime.tiktok.com/play.mp4"]);
  assert.equal(v.ms, 12000);
  assert.equal(itemsIn({ itemList: [tt, { ...tt, id: "7500000000000000002", isAd: true }] }).length, 1);
});
test("TikTok: photo posts, and a post inside its own page", () => {
  const [p] = itemsIn({ __DEFAULT_SCOPE__: { "webapp.video-detail": { itemInfo: { itemStruct: { ...tt, imagePost: { images: [{ imageURL: { urlList: ["https://p16.tiktokcdn.com/1.jpg"] }, imageWidth: 1080, imageHeight: 1440 }] } } } } } });
  assert.equal(p.media[0].video, false);
  assert.match(p.link, /\/photo\//);
});
test("guards, JSON lines and post addresses", () => {
  assert.deepEqual(jsonIn('for (;;);{"a":1}'), [{ a: 1 }]);
  assert.equal(jsonIn('{"a":1}\n{"b":2}').length, 2);
  assert.equal(postAt("/@bo/video/7500000000000000001"), "tt:7500000000000000001");
  assert.equal(postAt("/ana/reel/REEL1/"), "ig:REEL1");
  assert.equal(postAt("/reels/"), "");
});

const mp4 = (w, h, bitrate) => ({ content_type: "video/mp4", bitrate, url: `https://video.twimg.com/ext_tw_video/11${w}/pu/vid/avc1/${w}x${h}/a.mp4` });
const clip = (over) => ({ type: "video", id_str: "111", media_url_https: "https://pbs.twimg.com/ext_tw_video_thumb/111/pu/img/a.jpg", original_info: { width: 1080, height: 1920 }, video_info: { duration_millis: 9000, variants: [mp4(320, 568, 1), mp4(2160, 3840, 9), mp4(1080, 1920, 5), { content_type: "application/x-mpegURL", url: "https://video.twimg.com/a.m3u8" }] }, ...over });
const post = (id, media, extra) => ({ __typename: "Tweet", rest_id: id, core: { user_results: { result: { core: { screen_name: "roadcam", name: "Road" } } } }, legacy: { full_text: "Shelf cloud", favorite_count: 4821, extended_entities: { media } }, ...extra });
test("X: one item per post, sharp but not 4K, no counts, no ads, no text-only posts", () => {
  const got = xIn({ data: [{ tweet_results: { result: post("1995000000000000001", [clip(), clip({ id_str: "112", media_url_https: "https://pbs.twimg.com/ext_tw_video_thumb/112/pu/img/a.jpg", video_info: { duration_millis: 5, variants: [{ ...mp4(320, 568, 1), url: "https://video.twimg.com/ext_tw_video/222/pu/vid/320x568/b.mp4" }] } })]) } },
    { promotedMetadata: { a: 1 }, tweet_results: { result: post("1995000000000000002", [clip()]) } }, { tweet_results: { result: post("1995000000000000003", [{ type: "photo", media_url_https: "https://pbs.twimg.com/media/a.jpg" }]) } }] });
  assert.deepEqual(got.map((i) => [i.key, i.link, i.who, i.media.length]), [["x:1995000000000000001", "https://x.com/roadcam/status/1995000000000000001", "roadcam", 2]]);
  assert.match(got[0].media[0].urls[0], /1080x1920/); assert.match(got[0].media[0].urls.at(-1), /2160x3840/);
  assert.ok(!JSON.stringify(got).includes("4821"));
});
test("X: the first posts, from the store of its rewritten app; downloads turned off is kept", () => {
  const r = { T: { __typename: "Tweet", rest_id: "1995000000000000009", details: { __ref: "d" }, media_entities2: { __refs: ["m"] } }, d: { full_text: "Hail" }, m: { ...clip({ allow_download_status: { allow_download: false } }), video_info: { __ref: "v" } }, v: clip().video_info };
  const [i] = xInStore({ get: (k) => r[k], getRecordIDs: () => Object.keys(r) }, new Set());
  assert.equal(i.key, "x:1995000000000000009"); assert.equal(i.locked, true); assert.equal(i.link, "https://x.com/i/status/1995000000000000009");
  assert.equal(xInStore({ get: (k) => r[k], getRecordIDs: () => Object.keys(r) }, new Set(["1995000000000000009"])).length, 0);
  assert.equal(postAt("/roadcam/status/1995000000000000001"), "x:1995000000000000001");
});

test("TikTok: its own topic labels, the writing on the video and hashtags come along", () => {
  const [v] = itemsIn({ itemList: [{ ...tt, diversificationLabels: ["Science", "Education"], suggestedWords: ["black hole"], stickersOnItem: [{ stickerText: ["How a star dies"] }], textExtra: [{ hashtagName: "space" }, {}], IsAigc: true }] });
  assert.deepEqual(v.labels, ["Science", "Education", "AI generated"]);
  assert.equal(v.hint, "How a star dies \n black hole \n #space");
  const [bare] = itemsIn({ itemList: [tt] }); assert.deepEqual([bare.labels, bare.hint], [[], ""]);
});
