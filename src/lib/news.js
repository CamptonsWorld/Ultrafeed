// The daily briefing: where it's kept, and what a story must have before it's shown. Pure.
// The same check runs before a briefing is published (tools/check-news.mjs).
(function () {
  "use strict";
  const URL_ = "https://raw.githubusercontent.com/CamptonsWorld/Ultrafeed/news/news.json";
  const TOPICS = [["world", "World"], ["ai", "AI"], ["america", "America"]];
  const DAY = /^\d{4}-\d\d-\d\d$/;
  const host = (u) => { try { const x = new URL(u); return x.protocol === "https:" && !x.username ? x.hostname.replace(/^www\./, "") : ""; } catch { return ""; } };

  /** Returns the briefing with only the stories that pass, and what was wrong with the rest. */
  function read(raw) {
    const wrong = [];
    if (!raw || typeof raw !== "object" || !DAY.test(raw.date) || !Number.isFinite(Date.parse(raw.made)) || !Array.isArray(raw.stories)) return { brief: null, wrong: ["needs date, made and stories"] };
    const stories = [];
    raw.stories.slice(0, 10).forEach((s, i) => {
      const bad = [];
      const text = (v, name, max, optional) => {
        if (v === undefined && optional) return "";
        if (typeof v !== "string" || !v.trim()) { bad.push(`${name} is missing`); return ""; }
        if (v.length > max) bad.push(`${name} is ${v.length} characters, over ${max}`);
        return v.trim();
      };
      const link = (v, name) => { if (!host(v)) bad.push(`${name} isn't an https link`); return v; };
      const out = {
        topic: s?.topic, title: text(s?.title, "title", 110), what: text(s?.what, "what", 520), why: text(s?.why, "why", 260),
        next: text(s?.next, "next", 220, true), hunt: text(s?.hunt, "hunt", 60, true), note: text(s?.note, "note", 160, true), views: [], sources: [], poll: null,
      };
      if (!TOPICS.some(([id]) => id === s?.topic)) bad.push("topic isn't world, ai or america");
      for (const v of Array.isArray(s?.views) ? s.views.slice(0, 3) : []) out.views.push({ side: text(v?.side, "a view's side", 50), who: text(v?.who, "a view's who", 110), say: text(v?.say, "a view's say", 340), url: link(v?.url, "a view's url") });
      if (out.views.length < 2) bad.push("needs both sides");
      if (s?.poll) out.poll = { text: text(s.poll.text, "poll", 260), url: link(s.poll.url, "poll url") };
      for (const x of Array.isArray(s?.sources) ? s.sources.slice(0, 6) : []) out.sources.push({ name: text(x?.name, "a source's name", 50), url: link(x?.url, "a source's url") });
      if (new Set(out.sources.map((x) => host(x.url))).size < 2) bad.push("needs two different sources");
      if (bad.length) wrong.push(...bad.map((b) => `story ${i + 1}: ${b}`)); else stories.push(out);
    });
    if (!stories.length) wrong.push("no story passed");
    return { brief: stories.length ? { date: raw.date, made: Date.parse(raw.made), stories } : null, wrong };
  }
  const api = { URL: URL_, TOPICS, read };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.UFNews = api;
})();
