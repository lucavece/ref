const CACHE_NAME = 'grimorio-android-v12';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './css/themes.css',
  './css/app.css',
  './js/identity.js',
  './js/db.js',
  './js/roles.js',
  './js/vendor/qr-svg.js',
  './js/sync.js',
  './js/dm.js',
  './js/realtime.js',
  './js/battlemap.js',
  './js/compendium.js',
  './js/help.js',
  './js/rules.js',
  './js/live.js',
  './js/demo-campaigns.js',
  './js/icons.js',
  './js/guide.js',
  './js/views/scheda.js',
  './js/views/incantesimi.js',
  './js/views/inventario.js',
  './js/views/sessione.js',
  './js/views/combattimento.js',
  './js/views/diario.js',
  './js/views/party.js',
  './js/views/archivio.js',
  './js/views/sync.js',
  './js/views/dm-regia.js',
  './js/views/dm-campagna.js',
  './js/views/dm-bestiario.js',
  './js/views/dm-incontri.js',
  './js/views/dm-note.js',
  './js/views/guida.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Cache-first for local app assets and Google Fonts
  const isLocal = url.origin === self.location.origin;
  const isGoogleFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

  if (isLocal || isGoogleFont) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((resp) => {
          if (resp && (resp.status === 200 || resp.type === 'opaque')) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return resp;
        }).catch(() => cached);
      })
    );
  }
});
