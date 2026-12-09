const CACHE_NAME = 'shift-tracker-v2.2.4';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './icon.svg',
  './css/theme.css',
  './css/layout.css',
  './css/components.css',
  './vendor/monolith/monolith.css',
  './vendor/monolith/monolith.mjs',
  './js/main.js',
  './js/app.js',
  './js/utils/date.js',
  './js/utils/security.js',
  './js/utils/haptics.js',
  './js/utils/tasks.js',
  './js/services/database.js',
  './js/services/weather.js',
  './js/state/appState.js',
  './js/state/paymentCalculator.js',
  './js/ui/feedback.js',
  './js/ui/shiftsView.js',
  './js/ui/listsView.js',
  './js/ui/summaryView.js',
  './js/ui/settingsView.js',
  './js/ui/modals.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (
    url.hostname === 'api.open-meteo.com' ||
    url.hostname === 'nominatim.openstreetmap.org' ||
    url.hostname === 'api.bigdatacloud.net'
  ) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && url.origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
