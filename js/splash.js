/* MEOW RUN - splash.js: the opening scene. The equipped hero sprints down the street with the cat on their shoulder and the two dogs behind.
   Every moving part is a CSS transform on a pre-rendered sprite sheet (img/run-*.webp, taken from the game's own 3D models), so it stays light
   while the game loads. This file only picks the hero and the language, counts the progress and plays the sounds the browser allows. */
(function () {
  'use strict';
  var sp = document.getElementById('splash'); if (!sp) return;
  var sv = {}; try { sv = JSON.parse(localStorage.getItem('catdash.v1') || 'null') || {}; } catch (e) {}
  var EN = sv.lang === 'en', MUTED = !!sv.muted, $ = function (id) { return document.getElementById(id); };
  var FW = { kid: 277, aria: 275, leo: 284, maya: 298, nova: 332, dash: 325 };          // width of one frame (every frame is 540 high, 8 x 4 frames in a sheet)
  var HID = FW[sv.runner] ? sv.runner : 'kid', MIN = 3400;                              // ms the scene stays on screen, counted from the moment everything in it is visible
  if (EN) { sp.dir = 'ltr'; sp.className = 'en'; $('spTxt').textContent = 'Loading'; }
  var he = $('spHero'); he.style.setProperty('--fw', FW[HID]);
  /* builds a flipbook out of a picture sheet. seq = order of the frames; every frame gets the same animation, each one starting a slot later */
  window.__flip = function (box, url, cols, rows, seq, dur, size, shift, back) {          // back = play there and back again
    box.innerHTML = ''; box.classList.add('flip'); var N = seq.length, name = 'flip' + N;
    seq.forEach(function (f, k) {
      var i = document.createElement('i'), x = f % cols, y = Math.floor(f / cols), st = i.style;
      st.backgroundImage = 'url(' + url + ')';
      if (size) { st.backgroundSize = 'calc(' + size[0] + '*' + cols + ') calc(' + size[1] + '*' + rows + ')'; st.backgroundPosition = 'calc(' + size[0] + '*' + -x + ') calc(' + size[1] + '*' + -y + ')'; }
      else { st.backgroundSize = cols * 100 + '% ' + rows * 100 + '%'; st.backgroundPosition = x / (cols - 1) * 100 + '% ' + y / (rows - 1) * 100 + '%'; }
      st.animation = back ? 'wv' + k + ' ' + dur + 's linear infinite alternate' : name + ' ' + dur + 's linear ' + (k * dur / N - dur - (shift || 0)).toFixed(5) + 's infinite'; box.appendChild(i);
    });
  };
  function upTo(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  window.__flip(he, 'img/run-' + HID + '.webp', 8, 4, upTo(32), 0.5333);
  [0, 1].forEach(function (d) { window.__flip(sp.querySelector('.s-dog.d' + d), 'img/dog-' + d + '.webp', 6, 4, upTo(24), 0.4, null, d * 0.17); });
  var strip = '', n; for (n = 0; n <= 24; n++) strip += n * 4 + '%<br>'; $('spPct').firstChild.innerHTML = strip;   // the number is a moving strip, so it can never disagree with the bar
  window.__spHoldUntil = Date.now() + 20000;
  /* Nothing is shown half-finished: the street, hero, dogs and logo are downloaded and decoded first, then they all appear together and start moving.
     The heavy game scripts start only after that. */
  var t0 = 0, prev = -1, on = false, CUES = [[0.3, 'bark'], [0.9, 'meow'], [1.9, 'bark'], [2.6, 'chirps']];
  function show() {
    if (on) return; on = true; sp.classList.add('go'); if (!sv.nick) { var wv = new Image(); wv.src = 'img/wave-kid.webp'; window.__spPics.push(wv); } t0 = performance.now(); window.__spHoldUntil = Date.now() + MIN; loop();
    setTimeout(function () {
      ['lib/three.min.js', 'js/flora.js', 'js/entities.js', 'js/game.js', 'js/boot.js'].forEach(function (u) { var e = document.createElement('script'); e.src = u; e.async = false; document.body.appendChild(e); });
    }, 350);
  }
  window.__spPics = [];                          // keeps the decoded pictures alive while the scene is on
  var pics = ['street', 'logo', 'dog-0', 'dog-1', 'run-' + HID].concat(EN ? [] : ['logo-ar']), left = pics.length;
  pics.forEach(function (p) {
    var im = new Image(), done = false; window.__spPics.push(im);
    function ok() { if (done) return; done = true; if (!--left) setTimeout(function () { requestAnimationFrame(show); }, 120); }
    im.onerror = ok; im.onload = function () { if (im.decode) im.decode().then(ok, ok); else ok(); }; im.src = 'img/' + p + '.webp';
  });
  setTimeout(show, 6000);                       // very slow network: go on anyway
  function cue(n) {
    if (MUTED || !window.Sfx || !Sfx.ctx || Sfx.ctx.state !== 'running') return;
    try { if (n === 'bark') Sfx.bark(false); else Sfx.splashCue(n, HID); } catch (e) {}
  }
  function loop() {
    if (!sp.parentNode) return;
    var e = (performance.now() - t0) / 1000;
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
})();
