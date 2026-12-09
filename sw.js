'use strict';

const VERSION = 'lumen-v1';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'lumen-slots:' + SCOPE + ':';
const CACHE = CACHE_PREFIX + VERSION;
const INDEX = new URL('./index.html', SCOPE).href;
const FILES = new Set([
  './index.html', './styles.css', './rng.js', './progress.js', './state.js', './math.js',
  './bonus.js', './audio.js', './reels.js', './ui.js', './pwa.js', './main.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
].map((path) => new URL(path, SCOPE).href));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll([...FILES].map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  url.search = '';
  if (request.method !== 'GET' || !url.href.startsWith(SCOPE)) return;
  const navigation = request.mode === 'navigate';
  if (!navigation && !FILES.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(navigation && url.href === SCOPE ? INDEX : url.href);
    if (cached) return cached;
    if (!navigation) return fetch(request);

    const response = await fetch(request).catch(() => null);
    if (response && response.status !== 404) return response;
    const fallback = await cache.match(INDEX);
    if (!fallback) return response || Response.error();
    // На вложенном URL относительные скрипты иначе искались бы не в каталоге игры.
    return new URL('./', url).href === SCOPE ? fallback : Response.redirect(SCOPE);
  })());
});
