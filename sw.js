/* Godziny — service worker.
   Pliki aplikacji: sieć najpierw (aktualizacje wchodzą od razu), pamięć podręczna jako zapas bez zasięgu.
   Czcionki Google: pamięć podręczna najpierw. Wywołania bazy (/rest/) NIGDY nie są buforowane. */
const CACHE = "godziny-v11";
const PLIKI = ["./", "index.html", "app.css", "app.js", "config.js", "js/util.js", "js/api.js", "js/store.js", "js/ui.js", "js/suwak.js", "js/dzien.js", "js/miesiac.js", "js/rozliczenie.js", "js/admin.js",
  "manifest.webmanifest", "icon.svg", "icon-180.png", "icon-512.png", "icon-maskable-512.png",
  "wpis/", "wpis/index.html", "wpis/manifest.webmanifest"];
const klucz = req => { const u = new URL(req.url); u.search = ""; u.hash = ""; return u.href; };

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(PLIKI.map(p => c.add(new Request(p, { cache: "no-store" })).catch(() => null))))));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", e => { if (e.data === "aktywuj") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.pathname.indexOf("/rest/") >= 0) return;
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(n => { if (n.ok || n.type === "opaque") { const k = n.clone(); caches.open(CACHE).then(c => c.put(req, k)); } return n; })));
    return;
  }
  if (u.origin !== location.origin) return;
  /* Słaby zasięg (nie brak sieci): bez limitu czasu aplikacja czekałaby na każdy plik do skutku.
     Gdy jest kopia w pamięci podręcznej, sieć ma 4 s; potem idzie kopia, a świeży plik i tak się dociąga. */
  e.respondWith((async () => {
    const k = klucz(req);
    const zapas = (await caches.match(k)) || (req.mode === "navigate" ? await caches.match(new URL("index.html", location.href).href) : undefined);
    const siec = fetch(req, { cache: "no-store" }).then(r => { if (r.ok) { const kopia = r.clone(); caches.open(CACHE).then(c => c.put(k, kopia)); } return r; });
    if (!zapas) return siec.catch(() => Response.error());
    e.waitUntil(siec.catch(() => null));
    return Promise.race([siec, new Promise(ok => setTimeout(() => ok(zapas.clone()), 4000))]).catch(() => zapas.clone());
  })());
});
