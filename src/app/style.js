// The Lens look: matte, monochrome, hairlines, raised keys and recessed fields. Values follow
// LensUI's DESIGN.md (2.1 colour, 2.2 type, 4.2 buttons, 5.1 feel).
globalThis.UFStyle = `
:host{all:initial}
*{box-sizing:border-box}
[hidden]{display:none!important}
.uf{--bg:#09090b;--card:#111113;--key:#1b1b1f;--key2:#232328;--well:#050506;--fg:#fafafa;--fg2:#d0d0d6;--dim:#a1a1aa;--line:rgb(255 255 255/.11);--line2:rgb(255 255 255/.2);--hi:rgb(255 255 255/.09);--lip:rgb(0 0 0/.55);--fill:#fafafa;--onfill:#09090b;--bad:#fca5a5;
 --spring:cubic-bezier(.34,1.4,.5,1);--out:cubic-bezier(.22,1,.36,1);
 position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);font:500 12.5px/1.45 "Arial Rounded MT Bold","Arial Rounded","Segoe UI Variable",system-ui,sans-serif;-webkit-font-smoothing:antialiased;color-scheme:dark}
@media (prefers-color-scheme:light){.uf,.back{--bg:#fafafa!important;--card:#fff!important;--key:#fff!important;--key2:#f1f1f3!important;--well:#ececf0!important;--fg:#18181b!important;--fg2:#2e2e34!important;--dim:#5b5b64!important;--line:rgb(0 0 0/.12)!important;--line2:rgb(0 0 0/.22)!important;--hi:rgb(255 255 255/.9)!important;--lip:rgb(0 0 0/.14)!important;--fill:#18181b!important;--onfill:#fafafa!important;--bad:#9f1239!important;color-scheme:light!important}}
button,input,a{font:inherit;color:inherit}
svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;flex:none}
:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.key{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border-radius:18px;border:1px solid var(--line);background:var(--key);font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap;text-decoration:none;box-shadow:inset 0 1px 0 var(--hi),0 1px 0 var(--lip);transition:transform .22s var(--spring),background .12s,box-shadow .22s}
.key:hover{background:var(--key2)}
.key:active{transform:translateY(1px) scale(.97);background:var(--well);box-shadow:inset 0 1px 3px var(--lip);transition-duration:.07s}
.key.main{background:var(--fill);color:var(--onfill);border-color:transparent}
.key.main:active{transform:translateY(1.5px) scale(.955)}
.key.small{height:28px;padding:0 11px;font-size:12px;border-radius:14px}
.key.round{width:32px;height:32px;padding:0;border-radius:16px}
.key.quiet{background:none;border-color:transparent;box-shadow:none}
.key.quiet:hover{background:var(--key)}
.key:disabled{opacity:.4;cursor:not-allowed;transform:none}
.bar{display:flex;align-items:center;gap:12px;padding:12px 20px 10px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.name{font-size:13px;font-weight:600;margin-right:4px;border:0;background:none;padding:6px 0;cursor:pointer}
.key.toggle{min-width:92px;color:var(--dim)}
.key.toggle[aria-pressed=true],.key.small[aria-pressed=true]{background:var(--fill);color:var(--onfill);border-color:transparent}
.key.small svg{width:12px;height:12px}
.sites{display:flex;gap:2px}
.sites button{border:0;background:none;height:28px;padding:0 9px;border-radius:14px;color:var(--dim);font-weight:600;cursor:pointer}
.sites button:hover{color:var(--fg)}
.sites button[aria-pressed=true]{color:var(--fg);background:var(--key2)}
.ask{position:relative;flex:1 1 150px;max-width:520px;display:flex}
.ask svg{position:absolute;left:13px;top:10px;color:var(--dim);pointer-events:none}
.ask input{width:100%;height:36px;border-radius:18px;border:1px solid var(--line);background:var(--well);padding:0 14px 0 36px;box-shadow:inset 0 1px 3px var(--lip);font-size:13px}
.ask input::placeholder{color:var(--dim)}
.seg{display:flex;position:relative;border:1px solid var(--line);background:var(--well);border-radius:18px;padding:3px;box-shadow:inset 0 1px 2px var(--lip)}
.seg button{position:relative;z-index:1;height:28px;padding:0 13px;border:0;background:none;border-radius:14px;font-weight:600;color:var(--fg2);cursor:pointer;transition:color .12s}
.seg button[aria-pressed=true]{color:var(--onfill)}
.seg i{position:absolute;top:3px;left:0;height:28px;border-radius:14px;background:var(--fill);transition:transform .24s var(--out),width .24s var(--out)}
.grow{flex:1}
.sub{display:flex;align-items:center;gap:8px;padding:10px 20px 0;flex-wrap:wrap;min-height:38px}
.sub .label,.dim{color:var(--dim)}
.sub .label{font-size:12px;margin-right:2px}
.note{margin:14px 20px 0;padding:12px 14px;border:1px solid var(--line2);border-radius:8px;background:var(--card);display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.note p{margin:0;flex:1 1 260px}
.body{flex:1;overflow:auto;overscroll-behavior:contain;padding:14px 20px 40px;scrollbar-width:thin;scrollbar-color:var(--line2) transparent}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--tile,270px),1fr));gap:16px}
[data-size=s]{--tile:190px}[data-size=l]{--tile:420px}
.moment{grid-column:1/-1;border:1px solid var(--line);border-radius:12px;padding:12px 14px 14px;background:var(--card)}
.moment h2,.col h2{margin:0;font-size:13px;font-weight:600}
.moment header{display:flex;gap:8px;align-items:baseline;margin-bottom:10px}
.clip{min-width:0}
.screen{position:relative;aspect-ratio:16/10;border-radius:8px;overflow:hidden;background:var(--well);border:1px solid var(--line)}
.screen img,.screen video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;border:0}
.screen .go{position:absolute;inset:0;width:100%;border:0;background:none;cursor:pointer;display:grid;place-items:center;color:#fff}
.go span{width:44px;height:44px;border-radius:22px;background:rgb(9 9 11/.72);border:1px solid rgb(255 255 255/.2);display:grid;place-items:center;transition:transform .22s var(--spring)}
.go:active span{transform:scale(.93)}
.go svg{fill:currentColor;stroke:none;width:18px;height:18px;margin-left:2px}
.go:focus-visible{outline-offset:-4px}
.tag{position:absolute;left:8px;bottom:8px;padding:2px 7px;border-radius:6px;background:rgb(9 9 11/.78);color:#fafafa;font-size:11px;font-variant-numeric:tabular-nums;pointer-events:none}
.playing .tag,.playing .go{display:none}
.key.round.small{width:26px;height:26px;padding:0;pointer-events:auto;background:rgb(9 9 11/.78);color:#fafafa;border-color:transparent;box-shadow:none}
.nears{position:absolute;left:50%;top:50%;width:140px;height:36px;margin:-18px -70px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;opacity:0;transform:scale(.9);transition:opacity .12s,transform .22s var(--spring)}
.clip:hover .nears,.clip:focus-within .nears{opacity:1;transform:none}
.playing .nears{display:none}
.nears .key.round{width:36px;height:36px;border-radius:18px;padding:0;pointer-events:none;background:rgb(9 9 11/.72);color:#fafafa;border-color:rgb(255 255 255/.2);box-shadow:none}
.clip:hover .nears .key,.clip:focus-within .nears .key{pointer-events:auto}
.nears .key:hover{background:#2b2b31}
.nears .key span:not(.spin){display:none}
.menu{position:absolute;right:8px;top:40px;display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:12px;background:var(--card);border:1px solid var(--line2);box-shadow:0 10px 28px rgb(0 0 0/.4);z-index:3}
.menu .key{justify-content:flex-start}
.who{z-index:2;align-items:center;position:absolute;left:8px;right:8px;top:8px;display:flex;justify-content:space-between;gap:8px;opacity:0;transition:opacity .12s;pointer-events:none}
.clip:hover .who,.clip:focus-within .who{opacity:1}
.who a{pointer-events:auto;padding:3px 8px;border-radius:6px;background:rgb(9 9 11/.78);color:#fafafa;text-decoration:none;font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.foot{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-top:8px;min-height:28px}
.foot .grow{min-width:0}
.foot .at{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;color:var(--fg)}
.foot .copies{flex:1 0 100%}
[data-size=s] .foot .copy{width:28px;padding:0}[data-size=s] .foot .copy span{display:none}
.heard{border-color:var(--fg)}
.link{border:0;background:none;padding:4px 0;font-size:12px;color:var(--fg2);cursor:pointer;text-align:left}
.link:hover{color:var(--fg);text-decoration:underline;text-underline-offset:3px}
.others{list-style:none;margin:6px 0 0;padding:0;border-top:1px solid var(--line)}
.others li{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--line);font-size:12px}
.others a{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none}
.others a:hover{text-decoration:underline}
.end{display:flex;justify-content:center;align-items:center;gap:12px;padding:24px 0 0}
.empty{max-width:420px;margin:12vh auto 0;text-align:center}
.empty h1{font-size:20px;font-weight:600;margin:0 0 6px;text-wrap:balance}
.empty p{margin:0 0 16px;color:var(--dim);font-size:13px}
.body.is-watch .empty{padding-top:12vh;margin-top:0}
.empty .row{display:flex;justify-content:center;gap:8px;flex-wrap:wrap}
.deck{display:flex;gap:14px;height:100%;align-items:stretch;overflow-x:auto;padding-bottom:4px}
.body.is-deck{overflow:hidden;padding-bottom:14px}
.col{flex:0 0 330px;display:flex;flex-direction:column;border:1px solid var(--line);border-radius:12px;background:var(--card);min-height:0}
.col>header{display:flex;align-items:center;gap:4px;padding:10px 8px 8px 14px;border-bottom:1px solid var(--line)}
.col>header div{flex:1;min-width:0}
.col h2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.col small{font-size:11px;color:var(--dim)}
.list{flex:1;overflow:auto;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:14px;scrollbar-width:thin;scrollbar-color:var(--line2) transparent}
.body.is-watch{overflow:hidden;padding:0;display:flex}
.watch{position:relative;flex:1;min-width:0;color:#fafafa}
.watch .empty{color:var(--fg)}
.watch .info{position:absolute;left:18px;top:14px;display:flex;gap:10px;align-items:center;padding:5px 11px;border-radius:14px;background:rgb(9 9 11/.72);color:#fafafa;font-variant-numeric:tabular-nums;transition:opacity .18s}
.pl.idle .info{opacity:0}
.slot{display:inline-flex}
.panel{position:absolute;right:20px;top:62px;width:min(400px,calc(100% - 24px));max-height:calc(100% - 80px);overflow:auto;padding:16px;border-radius:12px;background:var(--card);border:1px solid var(--line2);box-shadow:0 18px 48px rgb(0 0 0/.45);z-index:6;display:grid;gap:14px}
.panel h2{margin:0;font-size:14px;font-weight:600}
.field>span{display:block;color:var(--dim);margin-bottom:6px}
.picks,.field.last{display:flex;flex-wrap:wrap;gap:6px}
.field.last{border-top:1px solid var(--line);padding-top:14px}
.panel dl{display:grid;grid-template-columns:auto 1fr;gap:7px 16px;margin:0}
.panel dt{font-weight:600;font-variant-numeric:tabular-nums}
.panel dd{margin:0;color:var(--fg2)}
.seg button.new::after{content:"";position:absolute;top:5px;right:5px;width:5px;height:5px;border-radius:50%;background:currentColor}
.news{max-width:820px;margin:0 auto;font-size:14px;line-height:1.55}
.news>header{padding:10px 0 18px}
.news h1{margin:0;font-size:24px;line-height:1.25;font-weight:600}
.brief{display:grid;gap:2px;padding:0 0 20px}
.brief .link{font-size:14px;padding:5px 0}
.story b,.brief b{margin-left:9px;padding:1px 7px;border-radius:6px;background:var(--key2);color:var(--fg);font-size:11px;font-weight:600}
.news p{margin:0;text-wrap:pretty}
.news a{color:var(--fg2);text-underline-offset:3px;text-decoration-color:var(--line2)}
.news a:hover{color:var(--fg);text-decoration-color:currentColor}
.story{display:grid;gap:12px;padding:22px 0;border-top:1px solid var(--line)}
.story>.dim:first-child{font-size:12px;margin-bottom:-8px}
.story h2{margin:0;font-size:19px;line-height:1.3;font-weight:600;text-wrap:balance}
.story h3{margin:0 0 3px;font-size:12.5px;font-weight:600}
.part p{color:var(--fg2)}
.sides{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.sides section{display:flex;flex-direction:column;gap:6px;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.sides h3{margin:0;font-size:13.5px}
.sides a{margin-top:auto;padding-top:4px;font-size:12px}
.story footer{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;font-size:12px}
.news .last{padding:22px 0 10px;border-top:1px solid var(--line)}
.spin{width:13px;height:13px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:s .8s linear infinite}
@keyframes s{to{transform:rotate(1turn)}}
.toast{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);display:flex;gap:12px;align-items:center;padding:9px 10px 9px 16px;border-radius:22px;border:1px solid var(--line2);background:var(--key2);box-shadow:0 12px 32px rgb(0 0 0/.35);z-index:5}
.body.is-watch~.toast{bottom:92px}
.back{--bg:#09090b;--key:#1b1b1f;--key2:#232328;--well:#050506;--fg:#fafafa;--line:rgb(255 255 255/.2);--hi:rgb(255 255 255/.09);--lip:rgb(0 0 0/.55);--spring:cubic-bezier(.34,1.4,.5,1);position:fixed;left:14px;bottom:14px;z-index:2147483646;color:var(--fg);font:600 12px/1.4 "Arial Rounded MT Bold","Segoe UI Variable",system-ui,sans-serif}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
/* The bar stays on one line: Refresh and Sound keep their pictures and drop their words. */
@media (max-width:1500px){.bar{gap:8px}.bar .key:not(.slim){padding:0 10px}.bar .ask{flex-basis:120px}.key.slim{font-size:0;gap:0;width:36px;min-width:0;padding:0}}
@media (max-width:760px){.bar{padding:10px 12px}.body{padding:12px 12px 32px}.sub{padding:8px 12px 0}.name{display:none}.col{flex-basis:min(330px,86vw)}}
@media (prefers-reduced-motion:reduce){*{transition-duration:.01ms!important}.spin{animation-duration:2.4s}}
`;
