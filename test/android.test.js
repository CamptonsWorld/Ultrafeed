import test from "node:test";
import assert from "node:assert/strict";
import "../android/app/src/main/assets/parse.js";
const { itemsIn, jsonIn, postAt } = globalThis.__uf;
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
