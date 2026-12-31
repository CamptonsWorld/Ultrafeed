// What a video looks like when it's handed to Claude: a link that opens a new chat with the message already typed.
(function () {
  "use strict";
  const LEFT_OUT = "Explain this video: what it shows, and what's worth knowing about it.";
  /** note: what to ask, or nothing. picture: whether frames are on the clipboard. The person still presses send in Claude. */
  function message(r, site, note, picture) {
    const words = String(r.text || "").replace(/https?:\/\/t\.co\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 500);
    return [
      String(note || "").trim().slice(0, 1000) || LEFT_OUT,
      `Video${r.handle ? " by @" + r.handle : ""} on ${site.name}: ${site.postUrl(r)}`,
      words && `The ${site.post}'s own words: "${words}"`,
      picture && "The attached picture shows moments from the video, in order.",
    ].filter(Boolean).join("\n\n");
  }
  const url = (text) => "https://claude.ai/new?q=" + encodeURIComponent(text);
  /** The address of a chat, a project, or a thread on claude.ai, without the parts that change. "" for anything else. */
  function place(link) {
    let u;
    try { u = new URL(String(link).trim(), "https://claude.ai"); } catch { return ""; }
    if (u.origin !== "https://claude.ai" || u.username || !/^\/(?:chat|project|cowork|task)\/[\w-]{6,}|^\/code\/(?:session_[\w-]+|project\/[\w-]+)/.test(u.pathname)) return "";
    const thread = u.searchParams.get("thread");
    return u.origin + u.pathname.replace(/\/+$/, "") + (thread && /^[\w-]{1,120}$/.test(thread) ? "?thread=" + thread : "");
  }
  const kind = (link) => (/[?]thread=/.test(link) ? "Thread" : /\/project\//.test(link) ? "Project" : /\/code\//.test(link) ? "Code session" : "Chat");
  /** What the person typed: a link, with or without a name before it. */
  function typed(text) {
    const m = /^(.*?)\s*((?:https:\/\/)?claude\.ai\/\S+)$/s.exec(String(text).trim());
    const to = m && place(m[2].startsWith("https:") ? m[2] : "https://" + m[2]);
    return to ? { url: to, name: m[1].trim().slice(0, 80) } : null;
  }
  const api = { message, url, place, kind, typed };
  globalThis.UFClaude = api;
  if (typeof module !== "undefined") module.exports = api;
})();
