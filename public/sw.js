// Keeps the last copy of the app so it opens without signal. The network always wins when there is one.
const CACHE = 'bagfares-1', FILES = ['/', '/style.css', '/app.js', '/fares.js', '/fonts/overpass-latin-wght-normal.woff2'];
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = u.pathname; // shared trips (/?from=...) are the same page
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && FILES.includes(key)) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); }
    return r;
  }).catch(async () => await caches.match(key) || (e.request.mode === 'navigate' && await caches.match('/')) || Response.error()));
});
