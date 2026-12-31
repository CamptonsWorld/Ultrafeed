// The guide is one page in four places: the website, the downloaded folder, the folder Start Here makes, and the
// extension itself. This works out which one it is and leaves only the steps that are left.
{
  const $ = (id) => document.getElementById(id), all = (q) => document.querySelectorAll(q);
  const ua = navigator.userAgent, here = decodeURIComponent(location.pathname).replace(/\/[^/]*$/, "");
  const file = location.protocol === "file:", inside = location.protocol === "chrome-extension:";
  const phone = /Android|iPhone|iPad|Mobile/.test(ua), win = /Windows/.test(ua) || phone;
  const made = file && /^\/[a-z]:\/Users\/[^/]+\/Ultrafeed( Extension)?$/i.test(here);
  const done = (n) => { const s = $("s" + n); s.classList.add("done"); s.querySelector("i").textContent = "✓"; };

  $("phone").hidden = !phone;
  if (!win) {
    for (const e of all(".win")) e.hidden = true;
    for (const e of all(".mac")) e.hidden = false;
    if (/Mac/.test(ua)) for (const e of all(".cmd")) e.textContent = "Cmd";
  }
  if (/ Edg\//.test(ua)) {
    $("page").textContent = "edge://extensions";
    $("dev").textContent = "In Edge the switch is in the menu on the left of that page. In Chrome it's at the top right, as in the picture.";
  }
  if (file && (made || !win)) {
    $("path").textContent = /^\/[a-z]:/i.test(here) ? here.slice(1).replaceAll("/", "\\") : here;
    $("where").hidden = $("known").hidden = false; $("unknown").hidden = true;
    done(1); done(2);
    $("title").textContent = "Four steps left.";
    if (made) $("ready").textContent = "Start Here already copied the address. If something else gets pasted, press Copy here first.";
  } else if (file) {
    done(1);
    $("title").textContent = "Five steps left.";
  }
  if (inside) {
    for (const n of [1, 2, 3, 4, 5]) done(n);
    $("title").textContent = "You're in.";
    $("intro").textContent = "Ultrafeed is added. To keep its button in view, press the puzzle piece at the top right of your browser, then the pin beside Ultrafeed.";
    document.querySelector("ol").prepend($("s6"));
  }
  if (location.hash === "#update" && made) { $("updated").hidden = false; $("intro").hidden = true; $("title").textContent = "Ultrafeed is up to date."; }

  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    const code = $(b.dataset.copy);
    let ok = true;
    try { await navigator.clipboard.writeText(code.textContent); }
    catch { getSelection().selectAllChildren(code); ok = document.execCommand("copy"); }
    b.textContent = ok ? "Copied" : "Press Ctrl C";
    setTimeout(() => { b.textContent = "Copy"; }, 2000);
  });
}
