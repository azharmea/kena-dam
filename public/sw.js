// নেট থাকলে সবসময় নতুন ফাইল, না থাকলে জমা রাখা ফাইল
const C = "kd-shell-18";
const SHELL = ["/", "/app.css", "/js/app.js", "/js/calc.js", "/js/i18n.js", "/js/api.js", "/js/add.js", "/js/scan.js", "/js/barcode.js", "/js/sell.js", "/js/grid.js", "/js/paper.js", "/js/names.js", "/js/xlsx.js", "/js/ui.js", "/fonts/bn.woff2", "/fonts/la.woff2", "/fonts/ar.woff2", "/icons/icon.svg", "/manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("kd-shell-") && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  const key = e.request.mode === "navigate" ? "/" : e.request;
  if (u.pathname.startsWith("/fonts/")) return e.respondWith(caches.match(key).then((r) => r || fetch(e.request)));
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(C).then((c) => c.put(key, copy))); }
    return r;
  }).catch(() => caches.match(key).then((r) => r || Response.error())));
});
