/**
 * service-worker.js — Crystal Rush PWA Service Worker
 * Provides offline caching so the game works without a network connection.
 * Uses a cache-first strategy for static assets and a network-first fallback.
 */

const CACHE_NAME = 'crystal-rush-v1';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

/* ── Install ──────────────────────────────────────────────────────────
 * Pre-cache all application shell assets on first install.
 */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Pre-caching app shell');
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  // Immediately activate without waiting for existing clients to close.
  self.skipWaiting();
});

/* ── Activate ─────────────────────────────────────────────────────────
 * Clean up old caches when a new version is deployed.
 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => {
            console.log('[SW] Removing old cache:', key);
            return caches.delete(key);
          })
      )
    )
  );
  // Claim all open clients immediately.
  self.clients.claim();
});

/* ── Fetch ────────────────────────────────────────────────────────────
 * Cache-first strategy: serve from cache, fall back to network,
 * and cache the network response for next time.
 */
self.addEventListener('fetch', (event) => {
  // Only handle GET requests.
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(event.request)
        .then((networkResponse) => {
          // Cache valid responses for future offline use.
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // If both cache and network fail, return a fallback for HTML pages.
          if (event.request.headers.get('accept')?.includes('text/html')) {
            return caches.match('./index.html');
          }
        });
    })
  );
});
