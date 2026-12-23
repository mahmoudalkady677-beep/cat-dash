/* MEOW RUN - splash.js: the opening scene. The equipped hero sprints down the street with the cat on their shoulder and the two dogs behind.
   Every moving part is a CSS transform on a pre-rendered sprite sheet (img/run-*.webp, taken from the game's own 3D models), so it stays light
   while the game loads. This file only picks the hero and the language, counts the progress and plays the sounds the browser allows. */
(function () {
  'use strict';
  var sp = document.getElementById('splash'); if (!sp) return;
  var sv = {}; try { sv = JSON.parse(localStorage.getItem('catdash.v1') || 'null') || {}; } catch (e) {}
  var EN = sv.lang === 'en', MUTED = !!sv.muted, $ = function (id) { return document.getElementById(id); };
  var FW = { kid: 309, aria: 306, leo: 316, maya: 332, nova: 371, dash: 363 };          // width of one frame (every frame is 600 high)
  var HID = FW[sv.runner] ? sv.runner : 'kid', MIN = 3400;                              // ms: boot.js keeps the scene at least this long
  if (EN) { sp.dir = 'ltr'; sp.className = 'en'; $('spTxt').textContent = 'Loading'; }
  var he = $('spHero'); he.style.setProperty('--fw', FW[HID]); he.firstChild.style.backgroundImage = 'url(img/run-' + HID + '.webp)';
  window.__spMin = MIN; window.__spHoldUntil = Date.now() + MIN;
  var t0 = performance.now(), prev = -1, CUES = [[0.3, 'bark'], [0.9, 'meow'], [1.9, 'bark'], [2.6, 'chirps']];
  function cue(n) {
    if (MUTED || !window.Sfx || !Sfx.ctx || Sfx.ctx.state !== 'running') return;
    try { if (n === 'bark') Sfx.bark(false); else Sfx.splashCue(n, HID); } catch (e) {}
  }
  function loop() {
    if (!sp.parentNode) return;
    var e = (performance.now() - t0) / 1000, k = Math.min(1, e / (MIN / 1000)), p = 0.96 * (1 - (1 - k) * (1 - k));
    $('spPct').textContent = Math.round(p * 100) + '%';
    CUES.forEach(function (c) { if (prev < c[0] && e >= c[0]) cue(c[1]); });
    prev = e; requestAnimationFrame(loop);
  }
  function unlock() { try { if (!MUTED && window.Sfx) { Sfx.init(); Sfx.resume(); } } catch (e) {} }
  unlock();
  var lastTap = 0;
  function tap() {                              // a tap switches the sound on and the cat answers in her own voice
    var now = Date.now(); if (now - lastTap < 350) return; lastTap = now; unlock();
    try { if (!MUTED) Sfx.catVoice(sv.skin || 'tabby'); } catch (er) {}
  }
  ['touchend', 'click'].forEach(function (ev) { sp.addEventListener(ev, tap, { passive: true }); });
  sp.addEventListener('keydown', unlock, { passive: true });
  var tries = 0, mt = setInterval(function () {      // try to start sound right away; the moment the browser allows it, music starts
    if (!sp.parentNode || ++tries > 120) { clearInterval(mt); return; }
    try { if (MUTED || !window.Sfx) return; if (!Sfx.ctx) Sfx.init(); else if (Sfx.ctx.state !== 'running') Sfx.resume(); if (Sfx.ctx && Sfx.ctx.state === 'running' && window.Music && !Music.on) Music.start('menu'); } catch (e) {}
  }, 150);
  loop();
})();
