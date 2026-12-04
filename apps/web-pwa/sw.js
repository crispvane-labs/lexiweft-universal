/**
 * PlainPage Universal Snippet Vault — Offline Static Assets Service Worker
 * Caches local app shell assets only; never caches external API requests or user snippets.
 * Zero-PII PWA module.
 */
const CACHE_NAME = 'plainpage-vault-shell-v1';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './core/defaults.js',
  './core/safety-guard.js',
  './core/site-rules.js',
  './core/prompt-builder.js',
  './core/ai-client.js',
  './core/snippet-vault.js',
  './core/platform-profiles.js',
  './core/safety-lists/safety-data.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
