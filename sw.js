const cacheName = 'daily-plate-shell-v4';
const files = ['./index.html', './app.js', './catalog.js', './style.css',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const assets = new Set(files.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(file => new Request(new URL(file, self.registration.scope), { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('daily-plate-shell-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const home = new URL(self.registration.scope);
  const documentRequest = event.request.mode === 'navigate' && url.origin === home.origin &&
    [home.pathname, home.pathname + 'index.html'].includes(url.pathname);
  if (!documentRequest && !assets.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    await cache.match(documentRequest ? './index.html' : event.request) || fetch(event.request)));
});
