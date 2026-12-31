// Puts words in a site's own message box, as a paste, or as typing when the box takes no pastes. It never presses send.
(function () {
  "use strict";
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const squash = (s) => String(s || "").replace(/\s+/g, "");
  const textIn = (n) => squash(n.value ?? n.innerText);
  function toEnd(n) {
    n.focus();
    if ("value" in n) return n.setSelectionRange(n.value.length, n.value.length);
    const s = getSelection(); s.selectAllChildren(n); s.collapseToEnd();
  }
  function paste(n, fill) {
    const data = new DataTransfer();
    fill(data);
    // True when the page took it.
    return !n.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }
  /** gap goes between what's in the box already and these words. */
  async function putText(n, text, gap = "\n\n") {
    const there = () => textIn(n).includes(squash(text).slice(0, 200));
    const settled = async (tries) => { for (let i = 0; i < tries && !there(); i++) await wait(100); return there(); };
    toEnd(n);
    const full = (textIn(n) ? gap : "") + text;
    // A page that took the paste can be a moment late to show it. Typing it as well would put it in twice.
    if (!("value" in n) && await settled(paste(n, (d) => d.setData("text/plain", full)) ? 10 : 2)) return true;
    toEnd(n);
    document.execCommand("insertText", false, full);
    return settled(3);
  }
  globalThis.UFTyping = { wait, squash, textIn, toEnd, paste, putText };
})();
