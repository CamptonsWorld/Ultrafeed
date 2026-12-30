// Small pieces of screen. Text is always set as text, never as markup.
(function () {
  "use strict";
  const PATHS = {
    find: "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", save: "M12 4v11M7 10.5l5 5 5-5M5 20h14", play: "M7 4.5v15l12-7.5z",
    x: "M18 6 6 18M6 6l12 12", again: "M20 11a8 8 0 1 0-2 6.2M20 5v6h-6", check: "M5 12.5l4.5 4.5L19 7.5", folder: "M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6",
    pause: "M8 5v14M16 5v14", sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11", mute: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5",
    full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", grow: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7", pip: "M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h5M13 14h8v6h-8z",
    loop: "M17 2.5l3.5 3.5L17 9.5M3.5 11V9a3 3 0 0 1 3-3h14M7 21.5 3.5 18 7 14.5M20.5 13v2a3 3 0 0 1-3 3h-14", link: "M10 13.5a4.5 4.5 0 0 0 6.6.4l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11.5 6.200M14 10.5a4.5 4.5 0 0 0-6.6-.4l-2.6 2.600a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3",
    back: "M11 6 5 12l6 6M19 6l-6 6 6 6", ahead: "M13 6l6 6-6 6M5 6l6 6-6 6", hide: "M4 4l16 16M9.9 5.200A9.5 9.5 0 0 1 21.5 12a13 13 0 0 1-2.6 3.500M6.2 6.700A13 13 0 0 0 2.5 12a9.6 9.6 0 0 0 13.8 5.300M10 10a2.9 2.9 0 0 0 4 4",
    all: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", dots: "M5 12h.01M12 12h.01M19 12h.01", view: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  };
  function icon(name) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", PATHS[name]);
    s.append(p);
    return s;
  }
  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (k in n && k !== "list" && k !== "role") n[k] = v;
      else n.setAttribute(k, v === true ? "" : v);
    }
    n.append(...kids.flat().filter((c) => c !== null && c !== undefined && c !== false));
    return n;
  }
  const clock = (ms) => { const s = Math.round(ms / 1000); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? "yesterday" : `${Math.round(m / 1440)} days ago`;
  }
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  /** Puts children in order without moving the ones already in place, so a playing video keeps playing. */
  function arrange(parent, kids) {
    const keep = new Set(kids);
    for (const c of [...parent.childNodes]) if (!keep.has(c)) c.remove();
    kids.forEach((k, i) => { if (parent.childNodes[i] !== k) parent.insertBefore(k, parent.childNodes[i] || null); });
  }
  globalThis.UFUi = { icon, el, clock, ago, plural, arrange };
})();
