/* Cat Dash service worker: makes the game installable and playable offline.
   Bump VERSION on every release so players get the new files. */
var VERSION = 'catdash-v36';
var CORE = [
  './', 'index.html', 'style.css', 'manifest.json',
  'js/i18n.js', 'js/audio.js', 'js/entities.js', 'js/game.js', 'lib/three.min.js',
  'sfx/sounds.mp3.0', 'sfx/sounds.mp3.1', 'sfx/sounds.mp3.2', 'sfx/sounds.mp3.3',
  'privacy.html',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* network first (so updates show up straight away), cache as the offline fallback */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (m) { return m || caches.match('index.html'); });
  }));
});
