// Zorgt dat de app ook opent zonder internet. Bewaart alleen de bestanden van de app, nooit je plekken.
const CACHE = 'life-dashboard-app-v2';
const FILES = [
  './', 'css/style.css', 'js/app.js', 'js/icons.js', 'js/map-style.js', 'js/pages.js', 'js/store.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'vendor/maplibre/maplibre-gl.mjs', 'vendor/maplibre/maplibre-gl-worker.mjs', 'vendor/maplibre/maplibre-gl.css',
  'vendor/fonts/barlow-latin-500-normal.woff2', 'vendor/fonts/barlow-latin-700-normal.woff2',
  'vendor/fonts/barlow-condensed-latin-700-normal.woff2'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('life-dashboard-app-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Eerst het internet (dan heb je altijd de nieuwste versie), na 4 seconden of zonder internet de bewaarde kopie.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fromCache = async () => (await caches.open(CACHE)).match(e.request, { ignoreSearch: true });
  const fromNet = fetch(e.request).then(async (r) => {
    if (r.ok) {
      const copy = r.clone();
      const clean = new Request(url.origin + url.pathname);
      await (await caches.open(CACHE)).put(clean, copy);
    }
    return r;
  });
  e.waitUntil(fromNet.catch(() => {}));
  e.respondWith((async () => {
    const slow = new Promise((resolve) => setTimeout(resolve, 4000));
    const first = await Promise.race([fromNet.catch(() => undefined), slow]);
    return first ?? (await fromCache()) ?? fromNet;
  })());
});
