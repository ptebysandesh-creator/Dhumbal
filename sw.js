const FILES = ['/', '/client.js', '/manifest.webmanifest', '/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open('v1').then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (!FILES.includes(u.pathname)) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(u.pathname)));
});
