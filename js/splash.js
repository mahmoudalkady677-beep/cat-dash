/* MEOW RUN - splash.js: the opening scene. The equipped hero sprints down the street with the cat in the bag and the two dogs behind.
   Every moving part is a CSS transform on a pre-rendered sprite sheet (img/run-*.webp, taken from the game's own 3D models), so it stays light
   while the game loads. This file only picks the hero and the language, counts the progress and plays the sounds the browser allows. */
(function () {
  'use strict';
  var sp = document.getElementById('splash'); if (!sp) return;
  var sv = {}; try { sv = JSON.parse(localStorage.getItem('catdash.v1') || 'null') || {}; } catch (e) {}
  var EN = window.__lang === 'en', MUTED = !!sv.muted, FXOFF = MUTED || !!sv.fxOff, $ = function (id) { return document.getElementById(id); };
  try { Sfx.setMuted(FXOFF); Sfx.setLevels(typeof sv.volF === 'number' ? sv.volF : 70, typeof sv.volM === 'number' ? sv.volM : 70); Music.setMuted(MUTED || sv.music === false); } catch (e) {}
  var FW = { kid: 319, aria: 322, leo: 329, maya: 326, nova: 343, dash: 339 };          // width of one frame (every frame is 590 high, 8 x 3 frames in a sheet)
  window.__spQuick = !!sv.nick;
  var HID = FW[sv.runner] ? sv.runner : 'kid', MIN = sv.nick ? 700 : 1800;                              // ms the scene stays on screen, counted from the moment everything in it is visible
  if (EN) { sp.dir = 'ltr'; sp.className = 'en'; $('spTxt').textContent = 'Loading'; $('spTip').textContent = 'The cat is ready… let’s run!'; }
  var he = $('spHero'); he.style.setProperty('--fw', FW[HID]);
  /* builds a flipbook out of a loaded picture sheet. seq = order of the frames; every frame gets the same animation, each one starting a slot later.
     Each frame is a small canvas at the picture's own size: layers painted at screen size took 4-5 times the memory and iPhones reloaded the page. */
  window.__flip = function (box, im, cols, rows, seq, dur, size, shift, back) {          // back = play there and back again
    box.innerHTML = ''; box.classList.add('flip'); var N = seq.length, name = 'flip' + N, W = im.naturalWidth / cols, H = im.naturalHeight / rows; if (!W) return;
    seq.forEach(function (f, k) {
      var i = document.createElement('canvas'), st = i.style; i.width = W; i.height = H;
      i.getContext('2d').drawImage(im, f % cols * W, Math.floor(f / cols) * H, W, H, 0, 0, W, H);
      if (size) { st.width = 'calc(' + size[0] + ')'; st.height = 'calc(' + size[1] + ')'; }
      st.animation = back ? 'wv' + k + ' ' + dur + 's linear infinite alternate' : name + ' ' + dur + 's linear ' + (k * dur / N - dur - (shift || 0)).toFixed(5) + 's infinite'; box.appendChild(i);
    });
  };
  /* gives the memory of a flipbook back at once: iPhones keep a removed canvas for a long time unless it is shrunk to nothing first */
  window.__unflip = function (box) { if (!box) return; box.querySelectorAll('canvas').forEach(function (c) { c.width = c.height = 0; }); box.innerHTML = ''; };
  function drop(im) { im.onload = im.onerror = null; im.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; }      // the unpacked picture sheet is not needed once its frames are cut
  function upTo(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function build(p, im) {
    if (p === 'run-' + HID) window.__flip(he, im, 8, 3, upTo(24), 0.5333);
    else if (p.slice(0, 4) === 'dog-') window.__flip(sp.querySelector('.s-dog.d' + p.slice(4)), im, 6, 4, upTo(24), 0.4, null, +p.slice(4) * 0.17);
  }
  /* a real progress number: it moves only when something has really arrived (pictures, then each game file by its size) or been built (game.js) */
  var pct = 0;
  window.__sp = function (p) {
    p = Math.max(pct, Math.min(100, Math.round(p))); pct = p; if (!sp || !sp.parentNode) return;
    var x = 'translateX(calc(var(--s) * ' + (100 - p) + '%))', u = sp.querySelector('.s-bar u i'), b = sp.querySelector('.s-bar b');
    u.style.transform = b.style.transform = x; $('spPct').firstChild.textContent = p + '%';
  };
  window.__sp(1);
  var SIZE = { 'lib/three.min.js': 165, 'js/flora.js': 8, 'js/heroes.js': 6, 'js/beasts.js': 550, 'js/figures.js': 4, 'js/figs-road.js': 1080, 'js/figs-life.js': 690, 'js/figs-things.js': 1180, 'js/street.js': 20, 'js/places.js': 20, 'js/entities.js': 170, 'js/game.js': 100, 'js/boot.js': 2 };
  window.__spHoldUntil = Date.now() + 20000;
  /* Nothing is shown half-finished: the street, hero, dogs and logo are downloaded and decoded first, then they all appear together and start moving.
     The heavy game scripts start only after that. */
  var t0 = 0, prev = -1, on = false, CUES = [[1.9, 'bark']];
  var CODE = ['lib/three.min.js', 'js/flora.js', 'js/heroes.js', 'js/hero-' + HID + '.js', 'js/beasts.js', 'js/figures.js', 'js/street.js', 'js/places.js', 'js/entities.js', 'js/game.js', 'js/boot.js'], down = 0, LATER = window.__later = ['js/figs-road.js', 'js/figs-life.js', 'js/figs-things.js'], ALL = CODE.reduce(function (t, u) { return t + (SIZE[u] || 280); }, 0);
  var got = 0;
  function fetchCode() { setTimeout(function () { waits = 1; freeDogs(); }, 9000); CODE.forEach(function (u) { var l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = u; l.onload = function () { down += SIZE[u] || 280; window.__sp(12 + 58 * down / ALL); if (++got === CODE.length) freeDogs(); }; document.head.appendChild(l); }); }   // the game itself is downloaded first of all
  /* The game's own files have all been tried: is it running? If a file was lost on the way, or the phone refused the graphics, the menu used to appear dead, with no scene and no hero.
     Now the page is loaded again by itself (twice at most), and after that it says so and offers a button. */
  var why = '';
  function check() {
    var K = 'catdash.try', n = 0; try { n = +sessionStorage.getItem(K) || 0; } catch (e) { n = 2; }
    if (window.__gameUp) { try { sessionStorage.removeItem(K); } catch (e) {} return; }
    if (n < 2) { try { sessionStorage.setItem(K, n + 1); } catch (e) {} setTimeout(function () { location.reload(); }, 1200 + n * 2000); return; }
    var d = document.createElement('div'), css = function (el, s) { for (var k in s) el.style[k] = s[k]; return el; }, add = function (tag, tx, s) { var el = css(document.createElement(tag), s); el.textContent = tx; d.appendChild(el); return el; };
    css(d, { position: 'fixed', left: '20px', right: '20px', top: '50%', transform: 'translateY(-50%)', zIndex: 9999, maxWidth: '340px', margin: '0 auto', background: '#fffaf0', borderRadius: '22px', padding: '22px 18px', textAlign: 'center', color: '#5a2a0c', fontFamily: 'Cairo, Tahoma, sans-serif', boxShadow: '0 6px 0 #e0a83e' });
    d.id = 'noStart'; d.dir = EN ? 'ltr' : 'rtl';
    add('div', EN ? 'The game could not open' : 'اللعبة ماقدرتش تفتح', { fontSize: '22px', fontWeight: '800', marginBottom: '8px' });
    add('div', EN ? 'Close other open pages of the game, check your connection, then try again.' : 'اقفل أي صفحة تانية مفتوحة للعبة، واتأكد من النت، وجرّب تاني.', { fontSize: '16px', lineHeight: '1.6', marginBottom: '14px' });
    var b = add('button', EN ? 'Try again' : 'جرّب تاني', { fontSize: '20px', fontWeight: '800', fontFamily: 'inherit', padding: '10px 34px', border: '0', borderRadius: '16px', background: '#ffc83d', color: '#5a2a0c', cursor: 'pointer' });
    b.addEventListener('click', function () { try { sessionStorage.setItem(K, 1); } catch (e) {} location.reload(); });
    add('div', why || 'unknown', { fontSize: '11px', opacity: '.6', marginTop: '12px', direction: 'ltr', wordBreak: 'break-word' });
    sp.appendChild(d);
  }
  function wait() {                             // game.js builds the street in steps, so wait until it says it is up (or that it failed)
    if (window.__gameUp) return check();
    if (window.__gameFail) { why = why || window.__gameFail; return check(); }
    setTimeout(wait, 250);
  }
  function show() {
    if (on) return; on = true; sp.classList.add('go'); if (!sv.nick) window.__sit = [new Image(), new Image()]; t0 = performance.now(); window.__spHoldUntil = Date.now() + MIN; loop();
    setTimeout(function () {
      window.addEventListener('error', function (ev) { if (ev.message && !why) why = String(ev.message).slice(0, 90) + ' ' + String(ev.filename || '').split('/').pop() + ':' + (ev.lineno || 0); });
      CODE.forEach(function (u, i) {
        var e = document.createElement('script'), last = i === CODE.length - 1; e.src = u; e.async = false;
        e.onerror = function () { why = 'file ' + u; if (last) wait(); }; e.onload = function () { if (last && window.__sit) window.__sit.forEach(function (w, j) { w.fetchPriority = 'low'; w.src = 'img/' + ['sit-kid', 'sit-cat'][j] + '.webp'; }); if (i < CODE.length - 2) window.__sp(70 + 8 * (i + 1) / (CODE.length - 2)); if (last) wait(); }; document.body.appendChild(e);
      });
    }, 350);
  }
  var pics = ['street', 'logo', 'dog-0', 'dog-1', 'run-' + HID].concat(EN ? [] : ['logo-ar']), first = pics.filter(function (p) { return !/^(run|dog)-/.test(p); }), left = first.length, line = Promise.resolve();      // the street and the name are enough to start; the runner and the dogs join as they arrive, and never hold the game back on a weak connection
  fetchCode(); var chase = [], waits = 2;                               // he comes first, then the game's code, and the dogs after both
  function freeDogs() { if (--waits > 0 || !chase) return; var c = chase; chase = null; c.forEach(function (f) { f(); }); }
  pics.forEach(function (p) {
    var im = new Image(), done = false, own = first.indexOf(p) < 0; im.fetchPriority = own ? 'low' : 'high'; if (p === 'street') window.__street = im;   // the home screen uses the same street
    function ok() { if (done) return; done = true; if (!own) window.__sp(12 * (first.length - left + 1) / first.length); if (sp.parentNode) { build(p, im); if (own) sp.classList.add(p.slice(0, 4) === 'dog-' ? 'on-d' + p.slice(4) : 'on-h'); } if (own) drop(im); if (p.slice(0, 4) === 'run-') freeDogs(); if (!own && !--left) setTimeout(function () { requestAnimationFrame(show); }, 120); }
    im.onerror = ok; im.onload = function () { line = line.then(function () { return im.decode ? im.decode().then(ok, ok) : ok(); }); };   // one picture unpacked at a time: the iPhone never holds all the big sheets at once
    function get() { im.src = 'img/' + p + '.webp'; } if (p.slice(0, 4) === 'dog-' && chase) chase.push(get); else get();
  });
  setTimeout(show, 6000);                       // very slow network: go on anyway
  function cue(n) {
    if (FXOFF || !window.Sfx || !Sfx.ctx || Sfx.ctx.state !== 'running') return;
    try { if (n === 'bark') Sfx.bark(false); } catch (e) {}
  }
  function loop() {
    if (!sp.parentNode) return;
    var e = (performance.now() - t0) / 1000;
    CUES.forEach(function (c) { if (prev < c[0] && e >= c[0]) cue(c[1]); });
    prev = e; requestAnimationFrame(loop);
  }
  function unlock() { try { if (!MUTED && window.Sfx) { Sfx.init(); Sfx.resume(); } } catch (e) {} }
  try { Sfx.preload('sfx/sounds.mp3', 4); } catch (e) {}      // the recorded instruments and barks come first, before the game scripts
  unlock();
  var lastTap = 0;
  function tap() {                              // a tap switches the sound on
    var now = Date.now(); if (now - lastTap < 350) return; lastTap = now; unlock();
  }
  ['touchend', 'click'].forEach(function (ev) { sp.addEventListener(ev, tap, { passive: true }); });
  sp.addEventListener('keydown', unlock, { passive: true });
  var tries = 0, mt = setInterval(function () {      // try to start sound right away; the moment the browser allows it, music starts
    if (!sp.parentNode || ++tries > 120) { clearInterval(mt); return; }
    try { if (MUTED || !window.Sfx) return; if (!Sfx.ctx) Sfx.init(); else if (Sfx.ctx.state !== 'running') Sfx.resume(); if (Sfx.ctx && Sfx.ctx.state === 'running' && window.Music && !Music.on) Music.start('menu'); } catch (e) {}
  }, 150);
})();
