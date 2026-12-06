// Service worker – appka funguje i offline. Nejdřív síť (aby se nové verze
// projevily hned), při výpadku z mezipaměti. Při vydání zvyš CACHE.
const CACHE = 'dojo-v14';
const CORE = ['./', 'index.html', 'css/style.css?v=14', 'js/config.js?v=14', 'js/data.js?v=14', 'js/audio.js?v=14', 'js/strokes.js?v=14', 'js/app.js?v=14', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname.includes('script.google')) return; // synchronizace jde vždy přímo
  const isFont = url.hostname.includes('fonts.g') || url.hostname === 'unpkg.com'; // písma + ikony Lucide (pevná verze)
  if (isFont) {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/audio/')) { // nahrávky se podle jména nemění – stačí stáhnout jednou (při změně hlasu zvyš ?r= v app.js)
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    })));
    return;
  }
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
