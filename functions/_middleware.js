// The old names are no longer websites: they forward to flint.jaybulb.com.
// /api stays put, because apps already installed call it on these hosts.
const OLD = ['sparkjar.pages.dev', 'melete.jaybulb.com', 'thinkpond.jaybulb.com', 'hikko.jaybulb.com'];

// Old visitors have a service worker holding the old pages and icon. A redirected sw.js
// would be ignored, so serve one that empties the cache, removes itself and reloads.
const GOODBYE = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) await caches.delete(key);
  await self.registration.unregister();
  for (const tab of await self.clients.matchAll({ type: 'window' })) tab.navigate(tab.url);
})()));`;

export function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (!OLD.includes(url.hostname) || url.pathname.startsWith('/api/')) return next();
  if (url.pathname === '/sw.js') {
    return new Response(GOODBYE, { headers: { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' } });
  }
  url.hostname = 'flint.jaybulb.com';
  return Response.redirect(url.href, 301);
}
