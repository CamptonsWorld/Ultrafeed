// The video player: one set of controls, four looks. Plain DOM, so the comparison page uses this same file.
(function () {
  "use strict";
  const { icon, el, clock } = UFUi;
  const LOOKS = [["line", "Hairline"], ["dock", "Dock"], ["rail", "Rail"], ["bar", "Deck bar"]];
  const SPEEDS = [0.5, 1, 1.25, 1.5, 2];

  /**
   * prefs: { muted, volume, speed, look } shared by every player. set(patch) keeps a change.
   * save: the app's own Save button, shown beside Play.
   * quiet: starts without sound or its controls showing, for one of many playing at once. hush(on) changes the sound.
   * sources: [{ url, w, h }] best first. small: the version that fits in a tile.
   */
  function create({ sources, spare = [], poster = "", prefs, set, small = false, quiet = false, at = 0, loop = true, save = null, onprev, onnext, onexpand, onlink, onhide, onplayed, onended, onerror, onhold, onlead }) {
    let src = small ? sources.findLast((s) => Math.min(s.w, s.h) >= 480) || sources[0] : sources[0];
    const v = el("video", { playsInline: true, poster, src: src.url, loop, preload: "auto" });
    v.setAttribute("disableremoteplayback", "");
    const key = (name, label, fn, cls = "") => el("button", { type: "button", className: "pk " + cls, title: label, "aria-label": label, onclick: (e) => { e.stopPropagation(); fn(); } }, icon(name));
    let hushed = quiet;
    const swap = (b, name, label) => { if (b.dataset.i === name) return; b.dataset.i = name; b.replaceChildren(icon(name)); b.title = label; b.setAttribute("aria-label", label); };

    const playKey = key("play", "Play", toggle, "pk-play");
    const muteKey = key("mute", "Sound on", () => { const on = v.muted; if (hushed) onlead?.(); set({ muted: !on }); });
    const vol = el("input", { type: "range", min: 0, max: 100, className: "rng vol", "aria-label": "Volume", oninput: () => set({ volume: vol.value / 100, muted: vol.value === "0" }) });
    const now = el("span", { className: "tm" }, "0:00"), left = el("span", { className: "tm of" }, "0:00");
    const pos = el("input", { type: "range", min: 0, max: 1000, step: 1, value: 0, className: "rng pos", "aria-label": "Position", oninput: () => { if (v.duration) v.currentTime = (pos.value / 1000) * v.duration; } });
    const speedKey = el("button", { type: "button", className: "pk wide", onclick: () => set({ speed: SPEEDS[(SPEEDS.indexOf(prefs.speed) + 1) % SPEEDS.length] }) });
    const loopKey = key("loop", "Repeat this video", () => repeat(!v.loop));
    loopKey.setAttribute("aria-pressed", loop);
    const sizeKey = sources.length > 1 ? el("button", { type: "button", className: "pk wide", title: "Picture size", onclick: () => size() }) : null;
    const pipKey = document.pictureInPictureEnabled ? key("pip", "Keep on top of other windows", pip) : null;
    const fullKey = key("full", "Full screen", full);

    const jumps = [key("back", "Back 5 seconds", () => seek(-5), "pk-more"), key("ahead", "Forward 5 seconds", () => seek(5), "pk-more")];
    const linkKey = onlink && key("link", "Copy link", onlink, "pk-link");
    const a = small ? [playKey, save, muteKey, jumps] : [onprev && key("up", "Previous video", onprev), playKey, onnext && key("down", "Next video", onnext), save, jumps, el("span", { className: "snd" }, muteKey, vol)];
    const b = small ? [speedKey, linkKey, fullKey, onexpand && key("grow", "Open in Watch", onexpand)] : [speedKey, sizeKey, loopKey, pipKey, linkKey, onhide && key("hide", "Hide this video", onhide, "pk-more"), fullKey];
    fullKey.classList.add("pk-full"); speedKey.classList.add("pk-speed");
    const hit = el("button", { type: "button", className: "hit", tabIndex: -1, "aria-hidden": "true", onclick: toggle, ondblclick: () => (small && onexpand ? onexpand() : full()) });
    const mid = el("span", { className: "mid" }, icon("play"));
    const ui = el("div", { className: "pl-ui" }, el("div", { className: "pl-a" }, a.flat()), el("div", { className: "pl-t" }, now, pos, left), el("div", { className: "pl-b" }, b));
    // Hairline prints the time right after the first group of keys, however wide that is.
    const wide = new ResizeObserver(() => ui.style.setProperty("--tx", ui.firstChild.offsetWidth + 10 + "px"));
    wide.observe(ui.firstChild);
    const view = el("div", { className: "pl-view" }, v, hit, mid);
    const node = el("div", { className: "pl" + (small ? " small" : "") }, view, ui);

    let blocked = false, played = 0, last = 0, told = false, idle;
    function wake() { node.classList.remove("idle"); clearTimeout(idle); idle = setTimeout(() => { if (!v.paused) node.classList.add("idle"); }, 2200); }
    node.addEventListener("pointermove", wake);
    node.addEventListener("pointerleave", () => { if (!v.paused) node.classList.add("idle"); });

    /** Browsers refuse sound before the first press on a page. Then it starts quiet and the next press brings the sound. */
    function play() {
      return v.play().catch((e) => { if (e.name !== "NotAllowedError" || v.muted) return; blocked = true; v.muted = true; sync(); return v.play().catch(() => {}); });
    }
    /** Taking the sound counts as starting it, so the browser may refuse that too. */
    function hush(on) { if (hushed === on) return; hushed = on; const going = !v.paused; sync(); if (!on && going) play(); }
    function touched() { if (blocked) { blocked = false; sync(); } }
    function toggle() { if (v.paused) play(); else v.pause(); onhold?.(v.paused); wake(); }
    function repeat(on) { v.loop = on; loopKey.setAttribute("aria-pressed", on); }
    function seek(d) { if (v.duration) v.currentTime = Math.max(0, Math.min(v.duration - 0.05, v.currentTime + d)); wake(); }
    function full() {
      const root = node.getRootNode();
      if (small) onhold?.(v.paused);
      if (root.fullscreenElement) document.exitFullscreen(); else node.requestFullscreen?.().catch(() => {});
    }
    function pip() { if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {}); else v.requestPictureInPicture().catch(() => {}); }
    function size() {
      const t = v.currentTime, on = !v.paused;
      src = sources[(sources.indexOf(src) + 1) % sources.length];
      v.src = src.url;
      v.addEventListener("loadedmetadata", () => { v.currentTime = t; v.playbackRate = prefs.speed; if (on) play(); }, { once: true });
      sync();
    }
    function sync() {
      node.dataset.look = small ? "small" : prefs.look;
      v.muted = prefs.muted || blocked || hushed;
      v.volume = prefs.volume;
      v.defaultPlaybackRate = v.playbackRate = prefs.speed;
      vol.value = v.muted ? 0 : Math.round(prefs.volume * 100);
      vol.style.setProperty("--p", vol.value + "%");
      swap(muteKey, v.muted ? "mute" : "sound", v.muted ? "Sound on" : "Mute");
      speedKey.textContent = prefs.speed + "×"; speedKey.title = "Speed"; speedKey.setAttribute("aria-label", `Speed ${prefs.speed}`);
      if (sizeKey) sizeKey.textContent = Math.min(src.w, src.h) + "p";
    }
    function tick() {
      const d = v.duration || 0;
      if (d) {
        pos.value = Math.round((v.currentTime / d) * 1000);
        pos.style.setProperty("--p", (v.currentTime / d) * 100 + "%");
        pos.style.setProperty("--b", ((v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0) / d) * 100 + "%");
      }
      now.textContent = clock(Math.floor(v.currentTime) * 1000); left.textContent = clock(d * 1000);
      const step = v.currentTime - last;
      if (step > 0 && step < 1.5) played += step;
      last = v.currentTime;
      if (!told && played >= Math.min(2, (d || 2) * 0.7)) { told = true; onplayed?.(); }
    }
    for (const e of ["timeupdate", "progress", "loadedmetadata", "seeked"]) v.addEventListener(e, tick);
    v.addEventListener("play", () => { node.classList.add("on"); swap(playKey, "pause", "Pause"); if (quiet && !node.matches(":hover")) node.classList.add("idle"); else wake(); });
    v.addEventListener("pause", () => { node.classList.remove("on", "idle"); swap(playKey, "play", "Play"); });
    v.addEventListener("ended", () => onended?.());
    let others = [...spare];
    v.addEventListener("error", () => {
      if (!v.getAttribute("src")) return;
      const next = others.shift();
      if (next) { v.src = (src = next).url; sync(); play(); return; }
      if (file) return onerror?.();
      whole([...sources.slice(0, 1), ...spare].filter((s) => !/\.m3u8/.test(s.url)));
    });
    /** Some pages forbid playing straight from the media host, but allow a fetched copy. */
    let file = "", ended = false;
    async function whole(list) {
      for (const s of list) {
        try {
          const res = await fetch(s.url, { credentials: "omit" });
          if (!res.ok || /text|json|xml/.test(res.headers.get("content-type") || "")) continue;
          const blob = await res.blob();
          if (ended) return;
          file = URL.createObjectURL(blob);
          v.src = file; src = s; sync(); play();
          return;
        } catch { /* try the next */ }
      }
      if (!ended) onerror?.();
    }
    if (at) v.addEventListener("loadedmetadata", () => { v.currentTime = at; }, { once: true });
    sync();

    return {
      node, video: v, repeat, play, toggle, seek, full, pip, sync, touched, wake, hush,
      end() { ended = true; clearTimeout(idle); wide.disconnect(); if (file) setTimeout(() => URL.revokeObjectURL(file), 0); v.pause(); v.removeAttribute("src"); v.load(); node.remove(); },
    };
  }

  const css = `
.pl{container-type:size;--ink:#fafafa;--pad:14px;position:absolute;inset:0;display:flex;flex-direction:column;background:#000;color:var(--ink);overflow:hidden;font-variant-numeric:tabular-nums}
.pl-view{position:relative;flex:1;min-height:0}
.pl video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
.pl .hit{position:absolute;inset:0;width:100%;border:0;background:none;cursor:pointer}
.pl.idle,.pl.idle .hit{cursor:none}
.pl .mid{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px;border-radius:30px;display:grid;place-items:center;background:rgb(9 9 11/.72);border:1px solid rgb(255 255 255/.2);pointer-events:none;transition:opacity .14s,transform .22s cubic-bezier(.34,1.4,.5,1)}
.pl .mid svg{width:24px;height:24px;fill:currentColor;stroke:none;margin-left:3px}
.pl.on .mid{opacity:0;transform:scale(.86)}
.pl-ui{display:flex;align-items:center;gap:6px;transition:opacity .18s,transform .24s cubic-bezier(.22,1,.36,1)}
.pl-a,.pl-b,.snd{display:flex;align-items:center;gap:4px}
.pl-t{display:flex;align-items:center;gap:10px;flex:1;min-width:0}
.pk{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:1px solid transparent;border-radius:18px;background:none;color:inherit;font-family:inherit;font-size:12.5px;font-weight:600;line-height:1;cursor:pointer;flex:none;transition:transform .22s cubic-bezier(.34,1.4,.5,1),background .12s}
.pk.wide{width:auto;min-width:40px;padding:0 9px}
.pk svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round}
.pk:hover{background:rgb(255 255 255/.13)}
.pk:active{transform:scale(.93);transition-duration:.07s}
.pk[aria-pressed=true]{background:rgb(255 255 255/.16)}
.pl :focus-visible{outline:2px solid currentColor;outline-offset:1px}
.pk-save{gap:6px;padding:0 12px 0 10px!important}
.pk-save:disabled{opacity:.45;cursor:not-allowed}
.pk .spin{width:13px;height:13px}
.pl:fullscreen video{object-fit:contain}
.tm{font-size:12px;font-weight:600;min-width:32px}
.tm.of{text-align:right;opacity:.72}
.rng{--p:0%;--b:0%;-webkit-appearance:none;appearance:none;height:20px;margin:0;background:none;cursor:pointer;min-width:0}
.rng::-webkit-slider-runnable-track{height:var(--h,4px);border-radius:3px;background:linear-gradient(currentColor,currentColor) 0/var(--p) 100% no-repeat,linear-gradient(rgb(255 255 255/.3),rgb(255 255 255/.3)) 0/var(--b) 100% no-repeat,rgb(255 255 255/.24);transition:height .12s}
.rng::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:13px;margin-top:calc((var(--h,4px) - 13px)/2);border-radius:50%;background:currentColor;box-shadow:0 1px 3px rgb(0 0 0/.5)}
.rng.pos{flex:1}
.rng.vol{width:72px}
.pl.idle .pl-ui{opacity:0;pointer-events:none}
.pl.idle .pl-ui:has(:focus-visible){opacity:1;pointer-events:auto}

/* Dock: a floating pill */
.pl[data-look=dock] .pl-ui{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);width:min(1080px,calc(100% - 28px));padding:6px 8px;border-radius:25px;background:#141417;border:1px solid rgb(255 255 255/.16);box-shadow:inset 0 1px 0 rgb(255 255 255/.09),0 14px 36px rgb(0 0 0/.5)}
.pl[data-look=dock].idle .pl-ui{transform:translate(-50%,12px)}
.pl[data-look=dock] .pk-play{background:#fafafa;color:#09090b}

/* Hairline: a thin line on the bottom edge, controls just above it */
.pl[data-look=line] .pl-ui,.pl[data-look=small] .pl-ui{position:absolute;inset:auto 0 0;padding:44px var(--pad) 20px;flex-wrap:wrap;justify-content:space-between;background:linear-gradient(transparent,rgb(0 0 0/.72))}
.pl[data-look=line] .pl-t{position:absolute;inset:auto 0 0;height:14px}
.pl[data-look=line] .tm{position:absolute;bottom:31px;left:calc(var(--pad) + var(--tx,246px))}
.pl[data-look=line] .tm.of{left:calc(var(--pad) + var(--tx,246px) + 42px)}
.pl[data-look=line] .tm.of::before{content:"/ "}
.pl[data-look=line] .pos{position:absolute;inset:auto 0 0;width:100%;height:14px;--h:3px}
.pl[data-look=line] .pos::-webkit-slider-runnable-track{border-radius:0;margin-top:11px}
.pl[data-look=line] .pos:hover{--h:7px}
.pl[data-look=line] .pos:hover::-webkit-slider-runnable-track{margin-top:7px}
.pl[data-look=line] .pos::-webkit-slider-thumb{opacity:0}
.pl[data-look=line] .pos:hover::-webkit-slider-thumb{opacity:1}
.pl[data-look=line].idle .pl-ui{opacity:1;background:none;pointer-events:none}
.pl[data-look=line].idle :is(.pl-a,.pl-b,.tm){opacity:0}

/* Rail: a column of keys on the right */
.pl[data-look=rail] .pl-ui{position:absolute;inset:0;display:grid;grid-template:"x a" 1fr "x b" auto "t t" auto/1fr auto;gap:8px 0;padding:16px;pointer-events:none}
.pl[data-look=rail]:not(.idle) :is(.pl-a,.pl-b,.pl-t){pointer-events:auto}
.pl[data-look=rail] :is(.pl-a,.pl-b){flex-direction:column;gap:8px}
.pl[data-look=rail] .pl-a{grid-area:a;align-self:end}
.pl[data-look=rail] .pl-b{grid-area:b}
.pl[data-look=rail] .pl-t{grid-area:t}
.pl[data-look=rail] .pk{width:44px;height:44px;min-width:44px;padding:0;border-radius:22px;background:#141417;border-color:rgb(255 255 255/.16);box-shadow:inset 0 1px 0 rgb(255 255 255/.09)}
.pl[data-look=rail] .pk[aria-pressed=true]{background:#3a3a41}
.pl[data-look=rail] .pk-save{padding:0!important}.pl[data-look=rail] .pk-save span:not(.spin){display:none}
.pl[data-look=rail] .snd{position:relative}
.pl[data-look=rail] .vol{position:absolute;right:52px;top:12px;opacity:0;pointer-events:none;transition:opacity .12s}
.pl[data-look=rail] .snd:is(:hover,:focus-within) .vol{opacity:1;pointer-events:auto}
.pl[data-look=rail] .snd::before{content:"";position:absolute;right:44px;width:90px;height:44px}
.pl[data-look=rail].idle .pl-ui{transform:translateX(12px)}
@container (max-height:800px){.pl[data-look=rail] .pk{height:34px;border-radius:17px}.pl[data-look=rail] :is(.pl-a,.pl-b){gap:4px}.pl[data-look=rail] .vol{top:7px}}
@container (max-height:560px){.pl[data-look=rail] .pk-more{display:none}}

/* Deck bar: controls under the picture, never on it */
.pl[data-look=bar] .pl-ui{padding:8px 14px 12px;flex-wrap:wrap;justify-content:space-between;background:var(--card,#111113);color:var(--fg,#fafafa);border-top:1px solid var(--line,rgb(255 255 255/.11))}
.pl[data-look=bar].idle .pl-ui{opacity:1;pointer-events:auto}
.pl[data-look=bar] .pl-t{flex:1 0 100%;order:-1}
.pl[data-look=bar] .pk:hover,.pl[data-look=bar] .pk[aria-pressed=true]{background:var(--key2,#232328)}
.pl[data-look=bar] .rng::-webkit-slider-runnable-track{background:linear-gradient(currentColor,currentColor) 0/var(--p) 100% no-repeat,linear-gradient(var(--line2),var(--line2)) 0/var(--b) 100% no-repeat,var(--line2,rgb(255 255 255/.24))}

/* Inside a tile */
.pl.small{--pad:8px}
.pl[data-look=small] .pl-ui{padding:26px 8px 6px;gap:0}
.pl.small .pl-t{flex:1 0 100%;order:-1;padding:0 4px;gap:6px}
.pl.small :is(.pl-a,.pl-b){gap:1px}
.pl.small .pk.wide{width:auto;min-width:30px;padding:0 4px;font-size:12px}
.pl.small .pk-save{padding:0 9px 0 7px!important}
.pl.small .pk{width:30px;height:30px}
.pl.small .pk svg{width:15px;height:15px}
.pl.small .mid{width:44px;height:44px;margin:-22px}
.pl.small .mid svg{width:18px;height:18px;margin-left:2px}
.pl.small .tm{font-size:11px}
@container (max-width:1100px){.pl[data-look=dock] .pk-more{display:none}}
@container (max-width:900px){.pl[data-look=line] .pk-more,.pl[data-look=bar] .pk-more{display:none}}
@container (max-width:440px){.pl.small .pk-more{display:none}}
@container (max-width:310px){.pl.small .pk-full{display:none}}
@container (max-width:250px){.pl.small :is(.pk-speed,.pk-link){display:none}}
@container (max-width:480px){.pl:not(.small) .pk-save span:not(.spin){display:none}.pl:not(.small) .pk-link{display:none}}
@container (max-width:700px){.pl:not([data-look=rail]) .vol,.pl .pl-b .pk[title^=Keep]{display:none}.pl[data-look=line] .tm.of,.pl[data-look=line] .pl-b :is([title=Speed],[title^=Repeat]){display:none}.pl[data-look=dock] .pl-ui{flex-wrap:wrap;justify-content:space-between}.pl[data-look=dock] .pl-t{flex:1 0 100%;order:-1;padding:2px 8px 0}}
@media (prefers-reduced-motion:reduce){.pl *{transition-duration:.01ms!important}}
`;
  globalThis.UFPlayer = { create, css, LOOKS, SPEEDS };
})();
