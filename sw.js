// v3: network-first. Read-first kept returning visitors on stale pages and
// stale stylesheets after every deploy; the cache is now only the offline fallback.
const CACHE = 'flint-v4';
const ASSETS = ['/', '/index.html', '/theme.js', '/icon-192.svg', '/icon-512.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

// A built app's first visit happens before this worker is watching, so the page says what to keep.
self.addEventListener('message', e => {
  if (e.data && Array.isArray(e.data.keep)) e.waitUntil(caches.open(CACHE).then(c => c.addAll(e.data.keep)));
});

self.addEventListener('fetch', e => {
  // Own pages, plus built apps, so an installed one opens with no signal. Cross-origin calls (the App Store lookup) go straight to the network.
  if (e.request.method !== 'GET' || (e.request.url.includes('/api/') && !e.request.url.includes('/api/ai?type=app&')) || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok && new URL(e.request.url).origin === location.origin) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
