// Service worker : l'application fonctionne hors connexion une fois ouverte une première fois.
const VERSION = "v1.1.0";  // à changer à chaque mise à jour
const CACHE = "visionneuse-chore-" + VERSION;
const FILES = [
  "./", "index.html", "manifest.webmanifest", "css/style.css",
  "js/app.js", "js/chore.js", "js/zip.js", "js/store.js", "js/markdown.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
  "exemple/Demonstration.chore",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("visionneuse-chore-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Cache d'abord (rapide, même sans réseau), mise à jour en arrière-plan pour la prochaine ouverture
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    const network = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    if (cached) { e.waitUntil(network.catch(() => {})); return cached; }
    return network.catch(() => cache.match("index.html"));
  }));
});
