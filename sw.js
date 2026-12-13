// Bump the version whenever the app shell changes. Updates wait until all old tabs close.
const CACHE = 'egg-exactly-web-shell-v7';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './timer.js', './manifest.webmanifest', './LICENSE',
  './assets/dm-sans-OFL.txt', './assets/libre-caslon-OFL.txt',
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
  // Keep full files in the cache; serve media probes/ranges as real partial responses.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request.url, { ignoreSearch: true });
    if (cached) return rangeResponse(event.request, cached);
    try { return await fetch(event.request); }
    catch (error) {
      if (event.request.mode === 'navigate') return cache.match('./index.html');
      throw error;
    }
  })());
});

async function rangeResponse(request, cached) {
  const range = request.headers?.get('Range');
  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  // Unsupported/malformed or multipart ranges may be ignored with a full 200 response.
  if (!match || (!match[1] && !match[2]) || cached.status !== 200) return cached;
  const bytes = await cached.arrayBuffer();
  const size = bytes.byteLength;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  const headers = new Headers(cached.headers);
  headers.delete('Content-Encoding');
  headers.set('Accept-Ranges', 'bytes');
  if (start >= size || start > end) {
    headers.set('Content-Range', `bytes */${size}`);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), { status: 206, headers });
}
