// Sending a video to a friend: the apps it can go through, and which chat addresses can be remembered. Pure.
(function () {
  "use strict";
  const q = encodeURIComponent;
  /** chat: opens in Ultrafeed's small chat window. to(link, by): the app's own address for sharing. paste: it has none that takes a link. */
  const APPS = [
    { id: "messenger", name: "Messenger", chat: true },
    { id: "instagram", name: "Instagram", chat: true },
    { id: "whatsapp", name: "WhatsApp", to: (link) => "https://wa.me/?text=" + q(link) },
    { id: "telegram", name: "Telegram", to: (link) => "https://t.me/share/url?url=" + q(link) },
    { id: "xchat", name: "X messages", to: (link) => "https://x.com/messages/compose?text=" + q(link) },
    { id: "discord", name: "Discord", to: () => "https://discord.com/channels/@me", paste: true },
    { id: "text", name: "Text message", to: (link) => "sms:?body=" + q(link), local: true },
    { id: "email", name: "Email", to: (link, by) => `mailto:?subject=${q("Video" + (by ? " by @" + by : ""))}&body=${q(link)}`, local: true },
  ];
  /** One chat's address on Messenger or Instagram, without the parts that change. null for anything else. */
  function place(link) {
    let u;
    try { u = new URL(String(link)); } catch { return null; }
    if (u.username || u.port) return null;
    if (u.origin === "https://www.facebook.com") { const m = /^\/messages\/(e2ee\/)?t\/([\w.-]+)\/?$/.exec(u.pathname); return m && { app: "messenger", url: `${u.origin}/messages/${m[1] || ""}t/${m[2]}/` }; }
    if (u.origin === "https://www.instagram.com") { const m = /^\/direct\/t\/(\w+)\/?$/.exec(u.pathname); return m && { app: "instagram", url: `${u.origin}/direct/t/${m[1]}/` }; }
    return null;
  }
  const api = { APPS, place };
  globalThis.UFFriends = api;
  if (typeof module !== "undefined") module.exports = api;
})();
