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
.name{border:0;background:none;padding:0;border-radius:9px;cursor:pointer;display:flex}.name svg{width:34px;height:34px;display:block;transition:transform .22s var(--spring)}.name:hover svg{transform:scale(1.06)}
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
.who{z-index:2;align-items:center;position:absolute;left:8px;right:8px;top:8px;display:flex;justify-content:space-between;gap:8px;opacity:0;transition:opacity .12s;pointer-events:none}
.clip:hover .who,.clip:focus-within .who{opacity:1}
.who a{pointer-events:auto;padding:3px 8px;border-radius:6px;background:rgb(9 9 11/.78);color:#fafafa;text-decoration:none;font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.foot{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-top:8px;min-height:28px}
.whose{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:6px}
.foot .at{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;color:var(--fg)}
.foot .copies{flex:1 0 100%}
svg.claude{fill:#d97757;stroke:none}
/* The row's buttons have no frame: a flat picture, its own darker edge, and a soft shadow. */
.foot{--edge:#1d2a3a;min-height:32px}
.foot .key,.foot .key.small[aria-pressed]{width:32px;height:32px;padding:0;border:0;background:none;box-shadow:none;border-radius:10px;font-size:0}
.foot .key svg{width:24px;height:24px;filter:drop-shadow(0 1.5px 0 var(--edge)) drop-shadow(0 3px 3px rgb(0 0 0/.55));transition:transform .22s var(--spring)}
.foot .key:hover svg{transform:translateY(-1px) scale(1.12)}.foot .key:active svg{transform:scale(.9);transition-duration:.07s}
.foot .copy{--edge:#3f5c7d}.foot .to-claude{--edge:#8d4630}.foot .dots{--edge:#65579a}.foot .open{--edge:#8e6f2a}
.heart{--off:#ececf1;--edge:#85858f}.heart .m{fill:var(--off)}.heart[aria-pressed=true]{--off:#ee5566;--edge:#93293a}
svg.flat{stroke:none;fill:none}
.foot .open{width:26px;margin-left:-3px}.foot .open svg{width:16px;height:16px}.foot .open[aria-expanded=true] svg{transform:rotate(180deg);filter:drop-shadow(0 -1.5px 0 var(--edge))}
.foot .to-claude[aria-expanded=true] svg,.foot .dots[aria-expanded=true] svg{transform:scale(1.18)}
@media (prefers-color-scheme:light){.heart{--off:#c9ccd6;--edge:#8b8f9d}.foot .key svg{filter:drop-shadow(0 1.5px 0 var(--edge)) drop-shadow(0 3px 2px rgb(0 0 0/.25))}}
.words{margin-top:6px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--card);max-height:340px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;font:400 14px/1.5 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif}
.words p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.words .by{display:flex;flex-wrap:wrap;gap:0 8px;margin-bottom:4px;font-size:12.5px;white-space:normal}.words b{font-weight:600}.words time{color:var(--dim)}.words a{text-underline-offset:3px}
.shelf+.shelf{margin-top:30px}.shelf header{display:flex;align-items:baseline;gap:9px;margin-bottom:11px}.shelf h2{margin:0;font-size:17px;font-weight:600}
.key small{font-size:11px;opacity:.65;margin-left:-1px;font-variant-numeric:tabular-nums}
/* Narrow tiles draw the buttons closer together, so the @ still reads. */
.foot{container-type:inline-size}
@container (max-width:240px){.foot .key,.foot .key.small[aria-pressed]{width:25px;margin-left:-5px}.foot .key svg{width:19px;height:19px}.foot .open{width:20px}.foot .open svg{width:13px;height:13px}}
.more{position:absolute;z-index:7;min-width:236px;max-width:300px;padding:6px;border-radius:14px;background:var(--card);border:1px solid var(--line2);box-shadow:0 14px 36px rgb(0 0 0/.45);display:grid;gap:1px}
.more button,.gifs{display:flex;align-items:center;gap:10px;min-height:34px;padding:0 10px;border:0;border-radius:9px;background:none;text-align:left;font-size:13px;font-weight:600;white-space:nowrap}
.more button{cursor:pointer;overflow:hidden;text-overflow:ellipsis}.more button:hover{background:var(--key2)}.more button:disabled{opacity:.4;cursor:not-allowed}
.more svg{color:var(--dim)}.gifs{padding-right:4px}.gifs span{flex:1}
.gifs button{min-height:26px;min-width:32px;justify-content:center;padding:0 7px;border-radius:13px;background:var(--key);border:1px solid var(--line);font-size:12px}.gifs button+button{margin-left:-6px}
.more form{padding:2px 2px 6px}.more input{width:100%;height:34px;border-radius:9px;border:1px solid var(--line2);background:var(--well);padding:0 11px;font-size:13px}.more input::placeholder{color:var(--dim)}
.names{display:grid;max-height:min(330px,50vh);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}.names button span{flex:1}
.friends>div{display:flex}.friends>div button:first-child{flex:1;min-width:0}.friends .flat{width:20px;height:20px;flex:none}.friends .forget{opacity:0;padding:0 9px}.friends .forget svg{width:12px;height:12px}.friends>div:hover .forget,.friends .forget:focus-visible{opacity:1}
.friends:not(:empty){padding-bottom:5px;margin-bottom:4px;border-bottom:1px solid var(--line)}
.apps{display:grid;grid-template-columns:repeat(4,1fr);gap:2px}.apps button{justify-content:center;padding:0;height:50px;overflow:visible}.apps svg{width:27px;height:27px;filter:drop-shadow(0 1.5px 0 var(--edge)) drop-shadow(0 3px 3px rgb(0 0 0/.4));transition:transform .22s var(--spring)}.apps button:hover svg{transform:translateY(-1px) scale(1.1)}
.more hr{border:0;border-top:1px solid var(--line);margin:5px 4px}
.note-box{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.note-box input{flex:1;min-width:0;height:32px;border-radius:16px;border:1px solid var(--line2);background:var(--well);padding:0 12px;font-size:12.5px}
.note-box input::placeholder{color:var(--dim)}
.note-box .key{height:32px;width:36px;padding:0;border-radius:16px;background:#d97757;border-color:transparent;color:#fff}
.note-box .key svg{fill:#fff}
.dest{flex:1 0 100%;display:flex;align-items:center;gap:4px 10px;min-width:0;flex-wrap:wrap}.dest p{margin:0;font-size:11.5px;color:var(--dim)}
.to{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%;height:26px;padding:0 8px;margin-left:-2px;border:0;border-radius:9px;background:var(--key2);font-size:12px;cursor:pointer}.to span{color:var(--dim)}.to b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;max-width:190px}.to svg{width:11px;height:11px}
.names small{color:var(--dim);font-size:11px;font-weight:500}.names button span{overflow:hidden;text-overflow:ellipsis}.names p{margin:0;padding:8px 10px;color:var(--dim);font-size:12.5px;max-width:260px;white-space:normal}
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
.panel{position:absolute;right:20px;top:72px;width:min(400px,calc(100% - 24px));max-height:calc(100% - 80px);overflow:auto;padding:16px;border-radius:12px;background:var(--card);border:1px solid var(--line2);box-shadow:0 18px 48px rgb(0 0 0/.45);z-index:6;display:grid;gap:14px}
.panel h2{margin:0;font-size:14px;font-weight:600}
.field>span{display:block;color:var(--dim);margin-bottom:6px}
.picks,.field.last{display:flex;flex-wrap:wrap;gap:6px}
.field.last{border-top:1px solid var(--line);padding-top:14px}
.panel dl{display:grid;grid-template-columns:auto 1fr;gap:7px 16px;margin:0}
.panel dt{font-weight:600;font-variant-numeric:tabular-nums}
.panel dd{margin:0;color:var(--fg2)}
.seg button.new::after{content:"";position:absolute;top:5px;right:5px;width:5px;height:5px;border-radius:50%;background:currentColor}
.news{--read:"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;display:grid;grid-template-columns:minmax(210px,290px) minmax(0,1fr);gap:0 clamp(36px,4.5vw,84px);max-width:1640px;margin:0 auto;padding:0 clamp(0px,2vw,40px)}
.news p,.news h1,.news h2,.news h3{margin:0}
.news p{text-wrap:pretty}
.news a{color:inherit;text-underline-offset:4px;text-decoration-thickness:1px;text-decoration-color:color-mix(in srgb,currentColor 35%,transparent)}
.news a:hover{text-decoration-color:currentColor}
.news>header{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 32px;padding:clamp(14px,3vh,36px) 0 clamp(22px,4vh,44px)}
.news h1{font-size:clamp(38px,6vw,100px);line-height:1;letter-spacing:-.035em;font-weight:600}
.news h1 span{color:var(--dim)}
.news>header p{font-size:15px}
.brief{position:sticky;top:0;align-self:start;display:grid;max-height:calc(100vh - 130px);overflow:auto;scrollbar-width:none;border-left:1px solid var(--line)}
.brief button{border:0;background:none;padding:9px 0 9px 18px;margin-left:-1px;border-left:2px solid transparent;text-align:left;font-size:14px;line-height:1.4;font-weight:500;color:var(--dim);cursor:pointer;transition:color .12s,border-color .18s}
.brief button:hover{color:var(--fg)}
.brief button[aria-current]{color:var(--fg);border-color:var(--fg)}
.brief button:focus-visible{outline-offset:-2px}
.news b{display:inline-block;margin-left:9px;padding:1px 8px;border-radius:7px;background:var(--fill);color:var(--onfill);font-size:11px;line-height:1.5;font-weight:600;vertical-align:.1em}
.brief button{position:relative}
.brief b{position:absolute;right:0;top:15px;width:7px;height:7px;margin:0;padding:0;overflow:hidden;border-radius:50%;text-indent:20px}
.brief button:has(b){padding-right:20px}
.story{padding:clamp(36px,5vh,60px) 0;border-top:1px solid var(--line);scroll-margin-top:-14px}
.story:first-child{border:0;padding-top:0}
.kind{color:var(--dim);font-size:15px;font-weight:600;margin-bottom:10px}
.story h2{font-size:clamp(25px,2.7vw,46px);line-height:1.12;letter-spacing:-.022em;font-weight:600;text-wrap:balance;max-width:24em}
.story:first-child h2{font-size:clamp(30px,4.1vw,70px);line-height:1.04;letter-spacing:-.03em}
.tell{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:20px clamp(28px,3.5vw,60px);margin:clamp(18px,2vw,30px) 0 clamp(22px,2.4vw,36px);font-family:var(--read);font-weight:400}
.what{font-size:clamp(16.5px,1.3vw,21px);line-height:1.55}
.aside{display:grid;gap:16px;align-content:start;font-size:clamp(14.5px,1vw,16.5px);line-height:1.5;color:var(--fg2)}
.aside h3{font-size:14px;font-weight:600;color:var(--fg);margin-bottom:2px}
.sides{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);border-radius:20px;overflow:hidden;border:1px solid var(--line2)}
.sides section{display:flex;flex-direction:column;padding:clamp(20px,2.2vw,38px);background:var(--card)}
.sides .lit{background:var(--fill);color:var(--onfill)}
.sides h3{font-size:clamp(20px,1.9vw,32px);line-height:1.15;letter-spacing:-.018em;font-weight:600;text-wrap:balance}
.sides p{margin:12px 0 22px;font:400 clamp(15.5px,1.15vw,18.5px)/1.5 var(--read)}
.sides a{margin-top:auto;font-size:13.5px;line-height:1.4}
.sides .lit :focus-visible{outline-color:var(--onfill)}
.poll{display:flex;align-items:center;gap:clamp(18px,2vw,32px);margin-top:clamp(20px,2.2vw,32px)}
.poll strong{font-size:clamp(46px,5vw,84px);line-height:1;letter-spacing:-.045em;font-weight:600;font-variant-numeric:tabular-nums}
.poll p{max-width:40em;font:400 clamp(15px,1.1vw,17.5px)/1.5 var(--read);color:var(--fg2)}
.story>.dim{margin-top:20px;font-size:14px}
.story footer{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;margin-top:22px;font-size:14px;color:var(--fg2)}
.news .last{padding:26px 0 20px;border-top:1px solid var(--line);font-size:14px}
@media (max-width:1000px){.news{grid-template-columns:minmax(0,1fr)}.brief{position:static;max-height:none;margin-bottom:36px}.tell{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){.sides{grid-auto-flow:row;grid-auto-columns:auto}.poll{align-items:flex-start;flex-direction:column;gap:6px}}
.spin{width:13px;height:13px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:s .8s linear infinite}
@keyframes s{to{transform:rotate(1turn)}}
.toast{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);display:flex;gap:12px;align-items:center;padding:9px 10px 9px 16px;border-radius:22px;border:1px solid var(--line2);background:var(--key2);box-shadow:0 12px 32px rgb(0 0 0/.35);z-index:5}
.body.is-watch~.toast{bottom:92px}
.chats{position:absolute;right:26px;bottom:20px;display:grid;gap:8px;z-index:4}
.chats .key{width:46px;height:46px;padding:0;border-radius:23px;border-color:var(--line2);background:var(--key2);box-shadow:inset 0 1px 0 var(--hi),0 8px 22px rgb(0 0 0/.4)}
.chats svg{width:21px;height:21px;stroke-width:2}
.body.is-watch~.chats{bottom:104px}
.back{--bg:#09090b;--key:#1b1b1f;--key2:#232328;--well:#050506;--fg:#fafafa;--line:rgb(255 255 255/.2);--hi:rgb(255 255 255/.09);--lip:rgb(0 0 0/.55);--spring:cubic-bezier(.34,1.4,.5,1);position:fixed;left:14px;bottom:14px;z-index:2147483646;color:var(--fg);font:600 12px/1.4 "Arial Rounded MT Bold","Segoe UI Variable",system-ui,sans-serif}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
/* The header: a size up from the rest, with flat pictures like the ones under a video. */
.bar .flat{width:21px;height:21px;filter:drop-shadow(0 1.5px 0 var(--edge,transparent)) drop-shadow(0 2px 2px rgb(0 0 0/.4))}
.bar .key{height:42px;border-radius:21px;font-size:14.5px;gap:8px}.bar .key.toggle{min-width:0}
.bar .name svg{width:40px;height:40px;filter:none}
.sites button{display:flex;align-items:center;gap:8px;height:36px;padding:0 11px;border-radius:18px;font-size:14.5px}
.bar .ask .flat{left:13px;top:10.500px}.bar .ask input{height:42px;border-radius:21px;font-size:14.5px;padding:0 8px 0 41px}
.bar .seg{border-radius:22px;padding:3px}.bar .seg button{display:flex;align-items:center;gap:7px;height:36px;padding:0 13px;border-radius:18px;font-size:14.5px}.bar .seg i{height:36px;border-radius:18px}
.bar .key.slim{padding:0 14px}
/* It stays on one line. As the window narrows, words go first where a picture says enough. */
@media (max-width:2100px){.bar .key.slim{font-size:0;gap:0;width:42px;padding:0}}
@media (max-width:1900px){.bar{gap:9px}.sites button span{display:none}.sites button{padding:0 8px}.bar .ask{flex-basis:80px}.bar .key:not(.slim){padding:0 12px}.bar .seg button{padding:0 11px}}
@media (max-width:1600px){.bar .key.toggle,.bar .key:has(.flat){font-size:0;gap:0;width:42px;padding:0}}
@media (max-width:1300px){.bar .seg button:not([aria-pressed=true]) span{display:none}}
@media (max-width:1100px){.bar{gap:5px;padding-inline:12px}.sites button{padding:0 5px}.bar .seg button{padding:0 9px}}
@media (max-width:760px){.bar{padding:10px 12px}.body{padding:12px 12px 32px}.sub{padding:8px 12px 0}.col{flex-basis:min(330px,86vw)}}
@media (prefers-reduced-motion:reduce){*{transition-duration:.01ms!important}.spin{animation-duration:2.4s}}
`;
