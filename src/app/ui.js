// Small pieces of screen. Text is always set as text, never as markup.
(function () {
  "use strict";
  const PATHS = {
    find: "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", save: "M12 4v11M7 10.5l5 5 5-5M5 20h14", play: "M7 4.5v15l12-7.5z",
    x: "M18 6 6 18M6 6l12 12", again: "M20 11a8 8 0 1 0-2 6.2M20 5v6h-6", check: "M5 12.5l4.5 4.5L19 7.5", folder: "M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6",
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
