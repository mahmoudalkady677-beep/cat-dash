/* Cat Dash service worker: makes the game installable and playable offline.
   Bump VERSION on every release so players get the new files. */
var VERSION = 'catdash-v238';
var CORE = [
  './', 'index.html', 'style.css', 'manifest.json',
  'js/i18n.js', 'js/audio.js', 'js/splash.js', 'js/flora.js', 'js/heroes.js', 'js/hero-kid.js', 'js/hero-aria.js', 'js/hero-leo.js', 'js/hero-maya.js', 'js/hero-nova.js', 'js/hero-dash.js', 'js/beasts.js', 'js/figures.js', 'js/figs-road.js', 'js/figs-life.js', 'js/figs-things.js', 'js/street.js', 'js/entities.js', 'js/game.js', 'js/boot.js', 'lib/three.min.js',
  'sfx/sounds.mp3.0', 'sfx/sounds.mp3.1', 'sfx/sounds.mp3.2', 'sfx/sounds.mp3.3', 'sfx/moves.mp3',
  // every cat recording and hero voice line, so a run sounds the same with no internet
  'sfx/cat-bella.mp3', 'sfx/cat-kuro.mp3', 'sfx/cat-milo.mp3', 'sfx/cat-shadow.mp3',
  'sfx/cat-simba.mp3', 'sfx/cat-snowball.mp3',
  'sfx/voice-aria_0.mp3', 'sfx/voice-aria_1.mp3', 'sfx/voice-aria_2.mp3', 'sfx/voice-aria_3.mp3',
  'sfx/voice-aria_4.mp3', 'sfx/voice-aria_5.mp3', 'sfx/voice-dash_0.mp3', 'sfx/voice-dash_1.mp3',
  'sfx/voice-dash_2.mp3', 'sfx/voice-dash_3.mp3', 'sfx/voice-dash_4.mp3', 'sfx/voice-dash_5.mp3',
  'sfx/voice-evagain_aria_ar.mp3', 'sfx/voice-evagain_dash_ar.mp3', 'sfx/voice-evagain_kid_ar.mp3', 'sfx/voice-evagain_leo_ar.mp3',
  'sfx/voice-evagain_maya_ar.mp3', 'sfx/voice-evagain_nova_ar.mp3', 'sfx/voice-evalex_aria_ar.mp3', 'sfx/voice-evalex_dash_ar.mp3',
  'sfx/voice-evalex_kid_ar.mp3', 'sfx/voice-evalex_leo_ar.mp3', 'sfx/voice-evalex_maya_ar.mp3', 'sfx/voice-evalex_nova_ar.mp3',
  'sfx/voice-evcoins_aria_ar.mp3', 'sfx/voice-evcoins_dash_ar.mp3', 'sfx/voice-evcoins_kid_ar.mp3', 'sfx/voice-evcoins_leo_ar.mp3',
  'sfx/voice-evcoins_maya_ar.mp3', 'sfx/voice-evcoins_nova_ar.mp3', 'sfx/voice-evdogs_aria_ar.mp3', 'sfx/voice-evdogs_dash_ar.mp3',
  'sfx/voice-evdogs_kid_ar.mp3', 'sfx/voice-evdogs_leo_ar.mp3', 'sfx/voice-evdogs_maya_ar.mp3', 'sfx/voice-evdogs_nova_ar.mp3',
  'sfx/voice-evhover_aria_ar.mp3', 'sfx/voice-evhover_dash_ar.mp3', 'sfx/voice-evhover_kid_ar.mp3', 'sfx/voice-evhover_leo_ar.mp3',
  'sfx/voice-evhover_maya_ar.mp3', 'sfx/voice-evhover_nova_ar.mp3', 'sfx/voice-evkhan_aria_ar.mp3', 'sfx/voice-evkhan_dash_ar.mp3',
  'sfx/voice-evkhan_kid_ar.mp3', 'sfx/voice-evkhan_leo_ar.mp3', 'sfx/voice-evkhan_maya_ar.mp3', 'sfx/voice-evkhan_nova_ar.mp3',
  'sfx/voice-evluxor_aria_ar.mp3', 'sfx/voice-evluxor_dash_ar.mp3', 'sfx/voice-evluxor_kid_ar.mp3', 'sfx/voice-evluxor_leo_ar.mp3',
  'sfx/voice-evluxor_maya_ar.mp3', 'sfx/voice-evluxor_nova_ar.mp3', 'sfx/voice-evmagnet_aria_ar.mp3', 'sfx/voice-evmagnet_dash_ar.mp3',
  'sfx/voice-evmagnet_kid_ar.mp3', 'sfx/voice-evmagnet_leo_ar.mp3', 'sfx/voice-evmagnet_maya_ar.mp3', 'sfx/voice-evmagnet_nova_ar.mp3',
  'sfx/voice-evnear_aria_ar.mp3', 'sfx/voice-evnear_dash_ar.mp3', 'sfx/voice-evnear_kid_ar.mp3', 'sfx/voice-evnear_leo_ar.mp3',
  'sfx/voice-evnear_maya_ar.mp3', 'sfx/voice-evnear_nova_ar.mp3', 'sfx/voice-evnight_aria_ar.mp3', 'sfx/voice-evnight_dash_ar.mp3',
  'sfx/voice-evnight_kid_ar.mp3', 'sfx/voice-evnight_leo_ar.mp3', 'sfx/voice-evnight_maya_ar.mp3', 'sfx/voice-evnight_nova_ar.mp3',
  'sfx/voice-evnile_aria_ar.mp3', 'sfx/voice-evnile_dash_ar.mp3', 'sfx/voice-evnile_kid_ar.mp3', 'sfx/voice-evnile_leo_ar.mp3',
  'sfx/voice-evnile_maya_ar.mp3', 'sfx/voice-evnile_nova_ar.mp3', 'sfx/voice-evrain_aria_ar.mp3', 'sfx/voice-evrain_dash_ar.mp3',
  'sfx/voice-evrain_kid_ar.mp3', 'sfx/voice-evrain_leo_ar.mp3', 'sfx/voice-evrain_maya_ar.mp3', 'sfx/voice-evrain_nova_ar.mp3',
  'sfx/voice-evrecord_aria_ar.mp3', 'sfx/voice-evrecord_dash_ar.mp3', 'sfx/voice-evrecord_kid_ar.mp3', 'sfx/voice-evrecord_leo_ar.mp3',
  'sfx/voice-evrecord_maya_ar.mp3', 'sfx/voice-evrecord_nova_ar.mp3', 'sfx/voice-evsuq_kid_ar.mp3', 'sfx/voice-evcanal_kid_ar.mp3', 'sfx/voice-evfields_kid_ar.mp3', 'sfx/voice-evstad_kid_ar.mp3', 'sfx/voice-evairport_kid_ar.mp3', 'sfx/voice-evgiza_kid_ar.mp3', 'sfx/voice-evqait_kid_ar.mp3', 'sfx/voice-evkulthum_kid_ar.mp3', 'sfx/voice-evaswan_kid_ar.mp3', 'sfx/voice-evsuq_aria_ar.mp3', 'sfx/voice-evcanal_aria_ar.mp3', 'sfx/voice-evfields_aria_ar.mp3', 'sfx/voice-evstad_aria_ar.mp3', 'sfx/voice-evairport_aria_ar.mp3', 'sfx/voice-evgiza_aria_ar.mp3', 'sfx/voice-evqait_aria_ar.mp3', 'sfx/voice-evkulthum_aria_ar.mp3', 'sfx/voice-evaswan_aria_ar.mp3', 'sfx/voice-evsuq_leo_ar.mp3', 'sfx/voice-evcanal_leo_ar.mp3', 'sfx/voice-evfields_leo_ar.mp3', 'sfx/voice-evstad_leo_ar.mp3', 'sfx/voice-evairport_leo_ar.mp3', 'sfx/voice-evgiza_leo_ar.mp3', 'sfx/voice-evqait_leo_ar.mp3', 'sfx/voice-evkulthum_leo_ar.mp3', 'sfx/voice-evaswan_leo_ar.mp3', 'sfx/voice-evsuq_maya_ar.mp3', 'sfx/voice-evcanal_maya_ar.mp3', 'sfx/voice-evfields_maya_ar.mp3', 'sfx/voice-evstad_maya_ar.mp3', 'sfx/voice-evairport_maya_ar.mp3', 'sfx/voice-evgiza_maya_ar.mp3', 'sfx/voice-evqait_maya_ar.mp3', 'sfx/voice-evkulthum_maya_ar.mp3', 'sfx/voice-evaswan_maya_ar.mp3', 'sfx/voice-evsuq_nova_ar.mp3', 'sfx/voice-evcanal_nova_ar.mp3', 'sfx/voice-evfields_nova_ar.mp3', 'sfx/voice-evstad_nova_ar.mp3', 'sfx/voice-evairport_nova_ar.mp3', 'sfx/voice-evgiza_nova_ar.mp3', 'sfx/voice-evqait_nova_ar.mp3', 'sfx/voice-evkulthum_nova_ar.mp3', 'sfx/voice-evaswan_nova_ar.mp3', 'sfx/voice-evsuq_dash_ar.mp3', 'sfx/voice-evcanal_dash_ar.mp3', 'sfx/voice-evfields_dash_ar.mp3', 'sfx/voice-evstad_dash_ar.mp3', 'sfx/voice-evairport_dash_ar.mp3', 'sfx/voice-evgiza_dash_ar.mp3', 'sfx/voice-evqait_dash_ar.mp3', 'sfx/voice-evkulthum_dash_ar.mp3', 'sfx/voice-evaswan_dash_ar.mp3',
  'sfx/voice-evtrain_kid_ar.mp3', 'sfx/voice-evtrain_aria_ar.mp3', 'sfx/voice-evtrain_leo_ar.mp3', 'sfx/voice-evtrain_maya_ar.mp3', 'sfx/voice-evtrain_nova_ar.mp3', 'sfx/voice-evtrain_dash_ar.mp3',
  'sfx/voice-evwed_aria_ar.mp3', 'sfx/voice-evwed_dash_ar.mp3',
  'sfx/voice-evwed_kid_ar.mp3', 'sfx/voice-evwed_leo_ar.mp3', 'sfx/voice-evwed_maya_ar.mp3', 'sfx/voice-evwed_nova_ar.mp3',
  'sfx/voice-kid_0.mp3', 'sfx/voice-kid_1.mp3', 'sfx/voice-kid_3.mp3', 'sfx/voice-kid_4.mp3',
  'sfx/voice-kid_5.mp3', 'sfx/voice-kid_c_ginger.mp3', 'sfx/voice-kid_c_midnight.mp3', 'sfx/voice-kid_c_ninja.mp3',
  'sfx/voice-kid_c_smoky.mp3', 'sfx/voice-kid_c_snowy.mp3', 'sfx/voice-kid_c_tabby.mp3', 'sfx/voice-leo_0.mp3',
  'sfx/voice-leo_1.mp3', 'sfx/voice-leo_2.mp3', 'sfx/voice-leo_3.mp3', 'sfx/voice-leo_4.mp3',
  'sfx/voice-leo_5.mp3', 'sfx/voice-maya_0.mp3', 'sfx/voice-maya_1.mp3', 'sfx/voice-maya_2.mp3',
  'sfx/voice-maya_3.mp3', 'sfx/voice-maya_4.mp3', 'sfx/voice-maya_5.mp3', 'sfx/voice-nova_0.mp3',
  'sfx/voice-nova_1.mp3', 'sfx/voice-nova_2.mp3', 'sfx/voice-nova_3.mp3', 'sfx/voice-nova_4.mp3',
  'sfx/voice-nova_5.mp3', 'sfx/voice-pain_aria_ar.mp3', 'sfx/voice-pain_dash_ar.mp3', 'sfx/voice-pain_kid_ar.mp3',
  'sfx/voice-pain_leo_ar.mp3', 'sfx/voice-pain_maya_ar.mp3', 'sfx/voice-pain_nova_ar.mp3', 'sfx/voice-rescue_aria_ar.mp3',
  'sfx/voice-rescue_dash_ar.mp3', 'sfx/voice-rescue_kid_ar.mp3', 'sfx/voice-rescue_leo_ar.mp3', 'sfx/voice-rescue_maya_ar.mp3',
  'sfx/scene-sneak.mp3', 'sfx/scene-can.mp3',
  'sfx/voice-hush_kid_ar.mp3', 'sfx/voice-hush_aria_ar.mp3', 'sfx/voice-hush_leo_ar.mp3', 'sfx/voice-hush_maya_ar.mp3', 'sfx/voice-hush_nova_ar.mp3', 'sfx/voice-hush_dash_ar.mp3', 'sfx/voice-sorry_kid_ar.mp3', 'sfx/voice-sorry_aria_ar.mp3', 'sfx/voice-sorry_leo_ar.mp3', 'sfx/voice-sorry_maya_ar.mp3', 'sfx/voice-sorry_nova_ar.mp3', 'sfx/voice-sorry_dash_ar.mp3',
  'sfx/voice-rescue_nova_ar.mp3', 'sfx/voice-saved_aria_ar.mp3', 'sfx/voice-saved_dash_ar.mp3', 'sfx/voice-saved_kid_ar.mp3',
  'sfx/voice-saved_leo_ar.mp3', 'sfx/voice-saved_maya_ar.mp3', 'sfx/voice-saved_nova_ar.mp3', 'sfx/voice-st_boy_play.mp3',
  'sfx/voice-st_boy_yes.mp3', 
  'sfx/voice-st_lady_rain.mp3', 'sfx/voice-st_man_dogs.mp3',
  'sfx/voice-st_man_rain.mp3', 'sfx/voice-st_mother.mp3', 'sfx/voice-st_ramses.mp3',
  'sfx/voice-stumble_aria_ar.mp3', 'sfx/voice-stumble_dash_ar.mp3', 'sfx/voice-stumble_kid_ar.mp3',
  'sfx/voice-stumble_leo_ar.mp3', 'sfx/voice-stumble_maya_ar.mp3', 'sfx/voice-stumble_nova_ar.mp3',
  'sfx/chant-ahly.mp3', 'sfx/chant-zamalek.mp3',
  'img/street.webp', 'img/street-blur.webp', 'img/logo.webp', 'img/logo-ar.webp', 'img/dog-0.webp', 'img/dog-1.webp', 'img/sit-kid.webp', 'img/sit-cat.webp',
  'img/alb-0.webp', 'img/alb-1.webp', 'img/alb-2.webp', 'img/alb-3.webp', 'img/alb-4.webp', 'img/alb-5.webp', 'img/alb-6.webp', 'img/alb-7.webp', 'img/alb-8.webp', 'img/alb-9.webp', 'img/alb-10.webp', 'img/alb-11.webp', 'img/alb-12.webp', 'img/alb-13.webp', 'img/alb-14.webp',
  'img/face-kid.webp', 'img/win-kid.webp', 'img/face-aria.webp', 'img/win-aria.webp', 'img/face-leo.webp', 'img/win-leo.webp', 'img/face-maya.webp', 'img/win-maya.webp', 'img/face-nova.webp', 'img/win-nova.webp', 'img/face-dash.webp', 'img/win-dash.webp', 'img/face-tabby.webp', 'img/win-tabby.webp', 'img/face-smoky.webp', 'img/win-smoky.webp', 'img/face-midnight.webp', 'img/win-midnight.webp', 'img/face-ginger.webp', 'img/win-ginger.webp', 'img/face-snowy.webp', 'img/win-snowy.webp', 'img/face-ninja.webp', 'img/win-ninja.webp',
  'img/run-kid.webp', 'img/run-aria.webp', 'img/run-leo.webp', 'img/run-maya.webp', 'img/run-nova.webp', 'img/run-dash.webp',
  'fonts/cairo-arabic.woff2', 'fonts/cairo-latin.woff2', 'fonts/lalezar-arabic-400-normal.woff2', 'fonts/lilita-one-latin-400-normal.woff2',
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
var savedClients = {};
function openPage(e) {
  var req = e.request, id = e.resultingClientId;
  var net = fetch(req).then(function (res) { if (res && res.ok && !new URL(req.url).search) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); } return res; });
  function saved() { return caches.match(req, { ignoreSearch: true }).then(function (m) { return m || (req.url.indexOf('.html') < 0 ? caches.match('index.html') : null); }); }
  return new Promise(function (ok, no) {
    var done = false;
    var t = setTimeout(function () { saved().then(function (m) { if (m && !done) { done = true; if (id) savedClients[id] = 1; ok(m); } }); }, 4000);
    net.then(function (r) { clearTimeout(t); if (!done) { done = true; ok(r); } }, function (err) { clearTimeout(t); saved().then(function (m) { if (!done) { done = true; if (m) { if (id) savedClients[id] = 1; ok(m); } else no(err); } }); });
  });
}
/* network first (so updates show up straight away), cache as the offline fallback */
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  /* very slow connection: if the page itself has not arrived in 4 s, open the whole saved game (page and files together, never a mix) */
  if (req.mode === 'navigate') { e.respondWith(openPage(e)); return; }
  if (e.clientId && savedClients[e.clientId]) { e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (m) { return m || fetch(req); })); return; }
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok && !url.search) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (m) { return m || caches.match('index.html'); });
  }));
});
