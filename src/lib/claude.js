// What a video looks like when it's handed to Claude: a link that opens a new chat with the message already typed.
(function () {
  "use strict";
  const LEFT_OUT = "Explain this video: what it shows, and what's worth knowing about it.";
  /** note: what to ask, or nothing. picture: whether frames are on the clipboard. The person still presses send in Claude. */
  function message(r, site, note, picture) {
    const words = String(r.text || "").replace(/\s+/g, " ").trim().slice(0, 500);
    return [
      String(note || "").trim().slice(0, 1000) || LEFT_OUT,
      `Video${r.handle ? " by @" + r.handle : ""} on ${site.name}: ${site.postUrl(r)}`,
      words && `The ${site.post}'s own words: "${words}"`,
      picture && "The attached picture shows moments from the video, in order.",
    ].filter(Boolean).join("\n\n");
  }
  const url = (text) => "https://claude.ai/new?q=" + encodeURIComponent(text);
  const api = { message, url };
  globalThis.UFClaude = api;
  if (typeof module !== "undefined") module.exports = api;
})();
