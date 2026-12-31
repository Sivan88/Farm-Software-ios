/* Keeps the app's own files on the phone, so it opens without internet.
   VERSION must change with every release: npm test compares it with core.js. */
const VERSION = '0.2.0';
const CACHE = 'farm-' + VERSION;
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/core.js', 'js/weather.js', 'js/store.js', 'js/platform.js', 'js/ui.js', 'js/sample.js', 'js/views.js', 'js/forms.js', 'js/app.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('farm-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
