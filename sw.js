const CACHE_NAME = 'accessug-v1';
const ASSETS = [
  '/AccessUg/',
  '/AccessUg/index.html',
  '/AccessUg/manifest.json',
  '/AccessUg/icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
