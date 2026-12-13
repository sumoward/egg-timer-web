// Bump the version whenever the app shell changes. Updates wait until all old tabs close.
const CACHE = 'egg-exactly-web-shell-v4';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './timer.js', './manifest.webmanifest',
  './assets/dm-sans-regular.ttf', './assets/dm-sans-semibold.ttf', './assets/libre-caslon-display.ttf',
  './assets/icon-192.png', './assets/icon-512.png', './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png', './assets/bell.wav'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Do not delete other apps' caches on the shared github.io origin.
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('egg-exactly-web-shell-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  // Audio range requests must reach the full cached response, not a cached 206 fragment.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request.url, { ignoreSearch: true });
    if (cached) return cached;
    try { return await fetch(event.request); }
    catch (error) {
      if (event.request.mode === 'navigate') return cache.match('./index.html');
      throw error;
    }
  })());
});
