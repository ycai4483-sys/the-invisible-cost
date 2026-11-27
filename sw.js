const scope = self.registration.scope;
const prefix = 'the-invisible-cost:' + scope + ':';
const version = prefix + 'v3';
const shell = [
  './', './index.html', './styles.css', './app.mjs', './model.mjs',
  './receipt-image.mjs', './manifest.webmanifest', './icons/icon-192.png',
  './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch.png',
].map((path) => new URL(path, scope).href);
const assets = new Set(shell);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(version).then((cache) =>
    cache.addAll(shell.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(prefix) && key !== version)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  if (!assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    return (await cache.match(url.href)) || fetch(request);
  })());
});
