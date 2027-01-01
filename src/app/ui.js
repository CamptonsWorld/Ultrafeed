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
    copy: "M9 9h11v11H9zM5.500 15H4V4h11v1.500",
    loop: "M17 2.5l3.5 3.5L17 9.5M3.5 11V9a3 3 0 0 1 3-3h14M7 21.5 3.5 18 7 14.5M20.5 13v2a3 3 0 0 1-3 3h-14", link: "M10 13.5a4.5 4.5 0 0 0 6.6.4l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11.5 6.200M14 10.5a4.5 4.5 0 0 0-6.6-.4l-2.6 2.600a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3",
    back: "M11 6 5 12l6 6M19 6l-6 6 6 6", ahead: "M13 6l6 6-6 6M5 6l6 6-6 6", hide: "M4 4l16 16M9.9 5.200A9.5 9.5 0 0 1 21.5 12a13 13 0 0 1-2.6 3.500M6.2 6.700A13 13 0 0 0 2.5 12a9.6 9.6 0 0 0 13.8 5.300M10 10a2.9 2.9 0 0 0 4 4",
    send: "M21 3 10.500 13.500M21 3l-6.500 18-4-7.500L3 9.500z",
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
    x: '<path fill="currentColor" d="M18.240 2.250h3.310l-7.230 8.260 8.500 11.240h-6.660l-5.210-6.820-5.970 6.820H1.680l7.730-8.840L1.250 2.250h6.830l4.710 6.230zm-1.160 17.520h1.830L7.080 4.130H5.120z"/>',
    pinterest: '<circle cx="12" cy="12" r="10.500" fill="#d64a5b"/><path d="M10 18.300l2-8.600M8.900 13.100a3.800 3.800 0 1 1 3.500 1.900c-.8 0-1.500-.4-1.700-1" fill="none" stroke="#fff" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"/>',
    messages: '<path fill="#7fb0e6" d="M12 2.500c-5.600 0-10 3.700-10 8.500 0 2.700 1.400 5 3.600 6.600L5 21.800l4.600-2.500c.8.1 1.600.2 2.400.2 5.600 0 10-3.700 10-8.500s-4.400-8.500-10-8.500z"/><g fill="#2f5480"><circle cx="7.500" cy="11" r="1.500"/><circle cx="12" cy="11" r="1.500"/><circle cx="16.500" cy="11" r="1.500"/></g>',
    find: '<path d="M15.500 15.500l5.300 5.300" stroke="#b98a5a" stroke-width="4" stroke-linecap="round"/><circle cx="9.800" cy="9.800" r="6.600" fill="#cfe2f5" fill-opacity=".25" stroke="#93b4d8" stroke-width="2.800"/>',
    feed: '<rect x="2" y="2" width="20" height="20" rx="5.500" fill="#6f9fd6"/><path d="M9.300 7.600v8.800l7-4.400z" fill="#fff" stroke="#fff" stroke-width="1.600" stroke-linejoin="round"/>',
    hunt: '<circle cx="12" cy="12" r="10.500" fill="#dd5a68"/><circle cx="12" cy="12" r="7" fill="#f1eeea"/><circle cx="12" cy="12" r="3.600" fill="#dd5a68"/>',
    deck: '<rect x="1.800" y="3" width="6" height="18" rx="2" fill="#a998dc"/><rect x="9" y="3" width="6" height="18" rx="2" fill="#7fb0e6"/><rect x="16.200" y="3" width="6" height="18" rx="2" fill="#86c49c"/>',
    watch: '<path d="M8 2l4 4.500L16 2" fill="none" stroke="#9aa0ad" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="1.500" y="6" width="21" height="15.500" rx="4" fill="#c08a5a"/><rect x="4.300" y="8.800" width="12" height="9.900" rx="2" fill="#a5d8e6"/><circle cx="19.400" cy="11" r="1.300" fill="#5d3d22"/><circle cx="19.400" cy="15.200" r="1.300" fill="#5d3d22"/>',
    saved: '<path d="M2 6.500A2.500 2.500 0 0 1 4.500 4h4.200l2.500 2.500h8.300A2.500 2.500 0 0 1 22 9v9.500a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 2 18.500z" fill="#e2bb62"/><path d="M12 18.300l-3.700-3.700a2.350 2.350 0 0 1 3.300-3.300l.4.4.4-.4a2.350 2.350 0 0 1 3.300 3.300z" fill="#dd5a68"/>',
    news: '<path d="M18 8h2.500A1.500 1.500 0 0 1 22 9.500V18a3 3 0 0 1-3 3h-2z" fill="#a9aebb"/><path d="M2 5a2 2 0 0 1 2-2h12.500a2 2 0 0 1 2 2v13.500A2.500 2.500 0 0 0 20 21H4.500A2.500 2.500 0 0 1 2 18.500z" fill="#e6e3da"/><path d="M5 7h10.500M11.500 11.500h4M11.500 15h4M5 18h10.500" stroke="#7d8391" stroke-width="1.700" stroke-linecap="round"/><rect x="4.500" y="10.300" width="5" height="5.200" rx="1" fill="#6b8fb8"/>',
    again: '<path d="M19.500 13.500a7.700 7.700 0 1 1-2-7" fill="none" stroke="#86c49c" stroke-width="3.400" stroke-linecap="round"/><path d="M20.800 2.800v7h-7z" fill="#86c49c" stroke="#86c49c" stroke-width="1.600" stroke-linejoin="round"/>',
    play: '<path d="M7 4.500v15l12.500-7.500z" fill="#6fb588" stroke="#6fb588" stroke-width="3" stroke-linejoin="round"/>',
    all: '<rect x="2" y="2" width="9.200" height="9.200" rx="2.800" fill="#6f9fd6"/><rect x="12.800" y="2" width="9.200" height="9.200" rx="2.800" fill="#dd5a68"/><rect x="2" y="12.800" width="9.200" height="9.200" rx="2.800" fill="#e2b04e"/><rect x="12.800" y="12.800" width="9.200" height="9.200" rx="2.800" fill="#6fb588"/>',
    sound: '<path d="M3 9.200h3.800L12 4.500v15l-5.200-4.700H3z" fill="#93b4d8" stroke="#93b4d8" stroke-width="2" stroke-linejoin="round"/><path d="M15.700 9a4.300 4.300 0 0 1 0 6M18.600 6.200a8.300 8.300 0 0 1 0 11.600" fill="none" stroke="#e2b04e" stroke-width="2.400" stroke-linecap="round"/>',
    mute: '<path d="M3 9.200h3.800L12 4.500v15l-5.200-4.700H3z" fill="#9aa0ad" stroke="#9aa0ad" stroke-width="2" stroke-linejoin="round"/><path d="M16 9.300l5.400 5.400M21.400 9.300L16 14.700" stroke="#dd5a68" stroke-width="2.700" stroke-linecap="round"/>',
    view: '<path d="M5 3v18M12 3v18M19 3v18" stroke="#8a7bc0" stroke-width="2.600" stroke-linecap="round"/><g fill="#c3b6ea"><rect x="1.800" y="12.500" width="6.400" height="4.600" rx="2"/><rect x="8.800" y="5.500" width="6.400" height="4.600" rx="2"/><rect x="15.800" y="13.500" width="6.400" height="4.600" rx="2"/></g>',
    plain: '<rect x="1.800" y="3" width="20.400" height="18" rx="4" fill="#b4bac8"/><path d="M1.800 8.500V7a4 4 0 0 1 4-4h12.400a4 4 0 0 1 4 4v1.500z" fill="#7d8391"/><g fill="#e6e8ee"><circle cx="5.800" cy="5.800" r="1.100"/><circle cx="9.200" cy="5.800" r="1.100"/></g>',
    messenger: '<path d="M12 2C6.300 2 2 6.100 2 11.500c0 2.900 1.200 5.300 3.200 7V22l3.300-1.800c1.100.3 2.300.5 3.500.5 5.700 0 10-4 10-9.300S17.700 2 12 2z" fill="#6f8fe6"/><path d="M6.300 14l3.700-4 3.400 2.600L17.700 9.500" fill="none" stroke="#fff" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"/>',
    instagram: '<rect x="2" y="2" width="20" height="20" rx="6" fill="#d8608f"/><circle cx="12" cy="12" r="4.300" fill="none" stroke="#fff" stroke-width="2.200"/><circle cx="17.200" cy="6.800" r="1.400" fill="#fff"/>',
    whatsapp: '<path d="M12 1.800a10.100 10.100 0 0 0-8.700 15.200L2 22l5.200-1.300A10.100 10.100 0 1 0 12 1.800z" fill="#62b883"/><path d="M8.300 7.300c.9-.4 1.300 0 1.500.6l.5 1.300c.2.600-.7 1.200-.7 1.500.7 1.400 1.700 2.300 3.200 3 .4.100.9-1 1.500-.8l1.500.7c.6.300.7.800.4 1.500-.6 1.400-2.200 1.800-3.700 1.300-2.900-1-5-3.100-5.900-5.800-.4-1.400.4-2.800 1.700-3.300z" fill="#fff"/>',
    telegram: '<circle cx="12" cy="12" r="10.300" fill="#5fb0dc"/><path d="M5.800 11.800l11.700-4.700-2 10.300-3.700-2.800-1.900 1.800-.4-3.100z" fill="#fff" stroke="#fff" stroke-width=".9" stroke-linejoin="round"/><path d="M9.700 13.300l5-3.900" stroke="#5fb0dc" stroke-width="1.100" stroke-linecap="round"/>',
    xchat: '<rect x="2" y="2" width="20" height="20" rx="6" fill="#3b3c44"/><path d="M7.300 7.300l9.400 9.400M16.700 7.300l-9.400 9.400" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>',
    discord: '<path d="M8.500 4.300C6.800 4.600 5.300 5.200 4.300 5.900 2.400 9 1.500 12.800 1.700 16.900c1.500 1.300 3.200 2.100 4.900 2.600l1.500-2.300h7.800l1.500 2.300c1.700-.5 3.400-1.300 4.900-2.600.2-4.100-.7-7.900-2.600-11-1-.7-2.500-1.300-4.200-1.600l-.8 1.500H9.300z" fill="#7f88e0"/><g fill="#fff"><ellipse cx="8.700" cy="12.500" rx="1.800" ry="2"/><ellipse cx="15.300" cy="12.500" rx="1.800" ry="2"/></g>',
    text: '<path d="M5.500 3h13A3.500 3.500 0 0 1 22 6.500v8a3.500 3.500 0 0 1-3.500 3.500H11l-5 4v-4h-.5A3.500 3.500 0 0 1 2 14.500v-8A3.500 3.500 0 0 1 5.500 3z" fill="#86c49c"/><path d="M6.500 8.300h11M6.500 12.500h7" stroke="#2f6644" stroke-width="2.100" stroke-linecap="round"/>',
    email: '<rect x="1.800" y="4" width="20.400" height="16" rx="3" fill="#e6e3da"/><path d="M2.600 5.800L12 13l9.400-7.200" fill="none" stroke="#d8636f" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
    logo: '<rect width="128" height="128" rx="32" fill="#1b1b20"/><rect x="1.500" y="1.500" width="125" height="125" rx="30.500" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="3"/><path d="M35 32V69A29 29 0 0 0 93 69V32" fill="none" stroke="#fafafa" stroke-width="15" stroke-linecap="round"/><path d="M56 40v25l21-12.500z" fill="#fafafa" stroke="#fafafa" stroke-width="7" stroke-linejoin="round"/>',
  };
  // The darker lower edge of each.
  const EDGE = { pinterest: "#7c2632", messages: "#3f6796", find: "#4a6788", feed: "#345a87", hunt: "#7f2c36", deck: "#454064", watch: "#67452a", saved: "#8a6b2a", news: "#777b86", again: "#3f7253", play: "#2f6644", all: "#4b4b55", sound: "#4a6788", mute: "#50545f", view: "#51467c", plain: "#5b606c", messenger: "#3a4f91", instagram: "#83304f", whatsapp: "#2f6b48", telegram: "#2f6787", xchat: "#8b8b94", discord: "#444a8c", text: "#3f7253", email: "#8b877b" };
  const drawnFlat = {};
  /** The drawings above are fixed text of our own, so they can be read as markup. */
  function emoji(name) {
    drawnFlat[name] ||= document.importNode(new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${name === "logo" ? "128 128" : "24 24"}" class="flat" aria-hidden="true">${FLAT[name]}</svg>`, "image/svg+xml").documentElement, true);
    const s = drawnFlat[name].cloneNode(true);
    if (EDGE[name]) s.style.setProperty("--edge", EDGE[name]);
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
  globalThis.UFUi = { icon, emoji, el, clock, ago, plural, arrange };
})();
