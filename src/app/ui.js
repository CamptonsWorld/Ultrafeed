// Small pieces of screen. Text is always set as text, never as markup.
(function () {
  "use strict";
  const PATHS = {
    messenger: "M12 3.500c-5 0-9 3.600-9 8.200 0 2.500 1.200 4.700 3.100 6.200V21l2.900-1.600c.9.300 2 .4 3 .4 5 0 9-3.600 9-8.100s-4-8.200-9-8.200zM7.500 13.500l3-3 3 2.500 3-2.800",
    instagram: "M8 3.500h8A4.500 4.500 0 0 1 20.500 8v8a4.500 4.500 0 0 1-4.500 4.500H8A4.500 4.500 0 0 1 3.500 16V8A4.500 4.500 0 0 1 8 3.500zM12 8.300a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400zM16.800 7.200h.01",
    find: "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", save: "M12 4v11M7 10.5l5 5 5-5M5 20h14", play: "M7 4.5v15l12-7.5z",
    x: "M18 6 6 18M6 6l12 12", again: "M20 11a8 8 0 1 0-2 6.2M20 5v6h-6", check: "M5 12.5l4.5 4.5L19 7.5", folder: "M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6",
    pause: "M8 5v14M16 5v14", sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11", mute: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5",
    full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", grow: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7", pip: "M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h5M13 14h8v6h-8z",
    loop: "M17 2.5l3.5 3.5L17 9.5M3.5 11V9a3 3 0 0 1 3-3h14M7 21.5 3.5 18 7 14.5M20.5 13v2a3 3 0 0 1-3 3h-14", link: "M10 13.5a4.5 4.5 0 0 0 6.6.4l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11.5 6.200M14 10.5a4.5 4.5 0 0 0-6.6-.4l-2.6 2.600a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3",
    back: "M11 6 5 12l6 6M19 6l-6 6 6 6", ahead: "M13 6l6 6-6 6M5 6l6 6-6 6", hide: "M4 4l16 16M9.9 5.200A9.5 9.5 0 0 1 21.5 12a13 13 0 0 1-2.6 3.500M6.2 6.700A13 13 0 0 0 2.5 12a9.6 9.6 0 0 0 13.8 5.300M10 10a2.9 2.9 0 0 0 4 4",
    gif: "M3 6h18v12H3zM10 10.5H7.500a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1H10V12M13 10v4M16 14v-4h2.500M16 12h2", picture: "M4 5h16v14H4zM4 16l4.500-4.500 4 4 2.500-2.500 5 5M15.500 9h.01", out: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
    claude: "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z",
    heart: "M12 20.3 4.600 12.900a4.900 4.900 0 0 1 0-6.900 4.900 4.900 0 0 1 6.900 0l.5.5.5-.5a4.900 4.900 0 0 1 6.900 0 4.900 4.900 0 0 1 0 6.900z", shelf: "M4 5h16M4 12h10M4 19h7M17 13v7M13.500 16.500h7",
    all: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", dots: "M5 12h.01M12 12h.01M19 12h.01", view: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  };
  function icon(name) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    if (name === "claude") s.setAttribute("class", "claude");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", PATHS[name]);
    s.append(p);
    return s;
  }
  // The row under a video: flat, matte, one or two colours each, like emoji. "m" marks the part a heart fills in.
  const FLAT = {
    link: '<g transform="rotate(-45 12 12)" fill="none" stroke-width="3.1"><rect x="10.200" y="8.300" width="11.800" height="7.400" rx="3.700" stroke="#6b8fb8"/><rect x="2" y="8.300" width="11.800" height="7.400" rx="3.700" stroke="#93b4d8"/></g>',
    heart: '<path class="m" d="M12 21.200 3.700 12.900a5.500 5.500 0 0 1 0-7.700 5.400 5.400 0 0 1 7.700 0l.6.6.6-.6a5.400 5.400 0 0 1 7.700 0 5.500 5.500 0 0 1 0 7.700z"/>',
    dots: '<g fill="#a998dc"><circle cx="4.300" cy="12" r="2.700"/><circle cx="12" cy="12" r="2.700"/><circle cx="19.700" cy="12" r="2.700"/></g>',
    open: '<path d="M6.200 9.500h11.600L12 16z" fill="#e2bb62" stroke="#e2bb62" stroke-width="3" stroke-linejoin="round"/>',
    logo: '<rect width="128" height="128" rx="32" fill="#1b1b20"/><rect x="1.500" y="1.500" width="125" height="125" rx="30.500" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="3"/><path d="M35 32V69A29 29 0 0 0 93 69V32" fill="none" stroke="#fafafa" stroke-width="15" stroke-linecap="round"/><path d="M56 40v25l21-12.500z" fill="#fafafa" stroke="#fafafa" stroke-width="7" stroke-linejoin="round"/>',
  };
  const drawnFlat = {};
  /** The drawings above are fixed text of our own, so they can be read as markup. */
  function emoji(name) {
    drawnFlat[name] ||= document.importNode(new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${name === "logo" ? "128 128" : "24 24"}" class="flat" aria-hidden="true">${FLAT[name]}</svg>`, "image/svg+xml").documentElement, true);
    return drawnFlat[name].cloneNode(true);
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
  globalThis.UFUi = { icon, emoji, el, clock, ago, plural, arrange };
})();
