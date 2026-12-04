// Jaspar Learn service worker. It makes the app installable and lets the
// shell open on a weak connection. Network first, always: a learner online
// always gets the newest version. The API (/api/) is never cached.
var CACHE = 'lp-shell-v2';
var SHELL = ['/', '/app.js', '/app.css', '/daylight.css', '/theme.js', '/content.json', '/manifest.webmanifest', '/icons/icon-192.png', '/logo.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') === 0 || url.pathname === '/healthz') return;
  e.respondWith(fetch(req).then(function (res) {
    if (res.ok && res.type === 'basic') {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req.mode === 'navigate' ? '/' : req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req.mode === 'navigate' ? '/' : req).then(function (hit) {
      return hit || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    });
  }));
});
