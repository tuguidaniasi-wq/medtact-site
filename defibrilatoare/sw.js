const cacheName = 'medtact-iasi-v16';
const files = [
  './', './index.html', './style.css?v=16', './app.js?v=16',
  './assets/dea-romania.js?v=13', './assets/judete.js?v=13', './manifest.webmanifest', './assets/medtact-logo.png',
  './assets/icon-192.png', './assets/icon-512.png', './MedTact-DEA-Iasi.pdf'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('medtact-iasi-') && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    try {
      return await fetch(request);
    } catch {
      const match = await caches.match(request);
      if (match) return match;
      if (request.mode === 'navigate') {
        const homepage = await caches.match('./');
        if (homepage) return homepage;
      }
      return Response.error();
    }
  })());
});
