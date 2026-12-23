/* Cat Dash service worker: makes the game installable and playable offline.
   Bump VERSION on every release so players get the new files. */
var VERSION = 'catdash-v174';
var CORE = [
  './', 'index.html', 'style.css', 'manifest.json',
  'js/config.js', 'js/i18n.js', 'js/audio.js', 'js/splash.js', 'js/flora.js', 'js/entities.js', 'js/game.js', 'js/boot.js', 'lib/three.min.js',
  'sfx/sounds.mp3.0', 'sfx/sounds.mp3.1', 'sfx/sounds.mp3.2', 'sfx/sounds.mp3.3',
  // every cat recording and hero voice line, so a run sounds the same with no internet
  'sfx/cat-bella.mp3', 'sfx/cat-kuro.mp3', 'sfx/cat-milo.mp3', 'sfx/cat-shadow.mp3',
  'sfx/cat-simba.mp3', 'sfx/cat-snowball.mp3', 'sfx/voice-aria_0.mp3', 'sfx/voice-aria_1.mp3',
  'sfx/voice-aria_2.mp3', 'sfx/voice-dash_0.mp3', 'sfx/voice-dash_1.mp3', 'sfx/voice-dash_2.mp3',
  'sfx/voice-kid_0.mp3', 'sfx/voice-kid_1.mp3', 'sfx/voice-kid_c_ginger.mp3', 'sfx/voice-kid_c_midnight.mp3',
  'sfx/voice-kid_c_ninja.mp3', 'sfx/voice-kid_c_smoky.mp3', 'sfx/voice-kid_c_snowy.mp3', 'sfx/voice-kid_c_tabby.mp3',
  'sfx/voice-leo_0.mp3', 'sfx/voice-leo_1.mp3', 'sfx/voice-leo_2.mp3', 'sfx/voice-maya_0.mp3',
  'sfx/voice-maya_1.mp3', 'sfx/voice-maya_2.mp3', 'sfx/voice-nova_0.mp3', 'sfx/voice-nova_1.mp3',
  'sfx/voice-nova_2.mp3', 'sfx/voice-pain_aria_ar.mp3', 'sfx/voice-pain_dash_ar.mp3', 'sfx/voice-pain_f_en.mp3',
  'sfx/voice-pain_kid_ar.mp3', 'sfx/voice-pain_leo_ar.mp3', 'sfx/voice-pain_m_en.mp3', 'sfx/voice-pain_maya_ar.mp3',
  'sfx/voice-pain_nova_ar.mp3', 'sfx/voice-rescue_aria_ar.mp3', 'sfx/voice-rescue_dash_ar.mp3', 'sfx/voice-rescue_f_en.mp3',
  'sfx/voice-rescue_kid_ar.mp3', 'sfx/voice-rescue_leo_ar.mp3', 'sfx/voice-rescue_m_en.mp3', 'sfx/voice-rescue_maya_ar.mp3',
  'sfx/voice-rescue_nova_ar.mp3', 'sfx/voice-saved_aria_ar.mp3', 'sfx/voice-saved_dash_ar.mp3', 'sfx/voice-saved_kid_ar.mp3',
  'sfx/voice-saved_leo_ar.mp3', 'sfx/voice-saved_maya_ar.mp3', 'sfx/voice-saved_nova_ar.mp3', 'sfx/voice-stumble_aria_ar.mp3',
  'sfx/voice-stumble_dash_ar.mp3', 'sfx/voice-stumble_kid_ar.mp3', 'sfx/voice-stumble_leo_ar.mp3', 'sfx/voice-stumble_maya_ar.mp3',
  'sfx/voice-stumble_nova_ar.mp3',
  'sfx/chant-ahly.mp3', 'sfx/chant-zamalek.mp3',
  'img/street.webp', 'img/street-blur.webp', 'img/logo.webp', 'img/logo-ar.webp', 'img/dog-0.webp', 'img/dog-1.webp', 'img/wave-kid.webp',
  'img/run-kid.webp', 'img/run-aria.webp', 'img/run-leo.webp', 'img/run-maya.webp', 'img/run-nova.webp', 'img/run-dash.webp',
  'fonts/lalezar-arabic-400-normal.woff2', 'fonts/lilita-one-latin-400-normal.woff2',
  'privacy.html',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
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
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {     // the Cairo font: from the cache when there is no internet
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (m) { return m || caches.match('index.html'); });
  }));
});
