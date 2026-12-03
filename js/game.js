/* Cat Dash: Street Escape - game.js : state machine, input, spawner, collisions, HUD. */
(function () {
  'use strict';
  var T = THREE, Ent = window.Ent, Sfx = window.Sfx, Music = window.Music;
  var LANE = Ent.LANE, SPAWN_Z = -95, GRAV = 38, JUMP_V = 12.0, JUMP_V_HI = 15.5;   // Super Sneakers: higher than normal, but no longer floats far above the coins
 
  var SLIDE_T = 0.7, POWER_T = 8;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- save data ---------- */
  var SAVE_KEY = 'catdash.v1';
  var save = { high: 0, coins: 0, owned: ['tabby'], skin: 'tabby', muted: false, music: true, up: { magnet: 1, shield: 1, sneakers: 1 }, pm: 1, missions: null, missionSets: 0 };
  try { var raw = localStorage.getItem(SAVE_KEY); if (raw) save = Object.assign(save, JSON.parse(raw)); } catch (e) {}
  // migrate older saves: new default cat, upgrade levels, permanent score multiplier
  if (!Array.isArray(save.owned)) save.owned = ['tabby'];
  if (save.owned.indexOf('tabby') < 0) save.owned.push('tabby');
  save.up = Object.assign({ magnet: 1, shield: 1, sneakers: 1 }, save.up || {});
  ['magnet', 'shield', 'sneakers'].forEach(function (k) { save.up[k] = Math.max(1, Math.min(5, Math.floor(save.up[k]) || 1)); });
  save.pm = Math.max(1, Math.min(10, Math.floor(save.pm) || 1));
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  /* ---------- renderer / scene ---------- */
  var canvas = $('view');
  var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  var HORIZON = 0xf6dcb8;                       // fog colour == sky colour at the horizon
  renderer.setClearColor(HORIZON);
  var scene = new T.Scene();
  scene.fog = new T.Fog(HORIZON, 30, 94);
  var camera = new T.PerspectiveCamera(60, 1, 0.1, 220);
  scene.add(new T.HemisphereLight(0xdcecff, 0x9a8a76, 2.1));
  var sun = new T.DirectionalLight(0xfff0d0, 2.6); sun.position.set(-5, 12, 8); scene.add(sun);
  var rim = new T.DirectionalLight(0xbfe0ff, 1.6); rim.position.set(3, 6, -12); scene.add(rim);   // cool back light: rim highlight on the characters

  Ent.init();
  var sky = Ent.createSky(scene, HORIZON);
  var world = Ent.createWorld(scene, renderer);
  var particles = Ent.createParticles(scene, 360);
  var dust = Ent.createParticles(scene, 140, { normal: true, size: 0.55, grav: -0.6 });
  var lines = Ent.createSpeedLines(scene, 46);
  var runner = Ent.createRunner(Ent.SKINS[0]);
  scene.add(runner.root); scene.add(runner.blob); scene.add(runner.groundGlow);

  // dogs
  var dogs = [0, 1].map(function (i) { var d = Ent.createDog(i); scene.add(d.root); d.root.visible = false; return d; });
  function makeBubble(word, color) {
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(10, 8); g.lineTo(118, 8); g.lineTo(118, 44); g.lineTo(70, 44); g.lineTo(60, 60); g.lineTo(54, 44); g.lineTo(10, 44); g.fill();
    g.fillStyle = color || '#d62839'; g.font = 'bold 28px Arial'; g.textAlign = 'center'; g.fillText(word, 64, 38);
    var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
    var s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(2.2, 1.1, 1); s.visible = false; s.renderOrder = 10; scene.add(s); return s;
  }
  var bubble = makeBubble('WOOF!'), growlBubble = makeBubble('GRRR!', '#7a1010');

  // comic speech bubbles for the moment the dogs catch him (the boy yells, the cat meows)
  function makeSpeech(fg) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 112; var g2 = cv.getContext('2d');
    var tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); sp.visible = false; sp.renderOrder = 11; scene.add(sp);
    var o = { sprite: sp, t: 0, life: 0.7 };
    o.say = function (txt) {
      g2.clearRect(0, 0, 256, 112); g2.fillStyle = '#fff'; g2.strokeStyle = '#1b1b1b'; g2.lineWidth = 6; g2.lineJoin = 'round';
      g2.beginPath(); g2.moveTo(14, 10); g2.lineTo(242, 10); g2.lineTo(242, 70); g2.lineTo(150, 70); g2.lineTo(128, 102); g2.lineTo(116, 70); g2.lineTo(14, 70); g2.closePath(); g2.fill(); g2.stroke();
      g2.fillStyle = fg; g2.font = 'bold 40px Arial'; g2.textAlign = 'center'; g2.fillText(txt, 128, 56); tex.needsUpdate = true; o.t = o.life; sp.visible = true;
    };
    return o;
  }
  var sayBoy = makeSpeech('#1d4ed8'), sayCat = makeSpeech('#e8590c');

  /* ---------- state ---------- */
  var G = {
    state: 'menu', t: 0, speed: 8, dist: 0, score: 0, runCoins: 0, mult: 1, speedMul: 1,
    spawnGap: 0, nextPower: 180, powerCount: 0, revived: false, shake: 0, camBlend: 0, deadT: 0, manual: false,
    dogTimer: 0, dogZ: 16, barkT: 0, bubbleT: 0, biteT: 0, yellT: 0, yellK: 0, biteDog: 0, sadDone: false, hits: 0, stumbles: 0, near: 0, whisk: 0, whiskT: 0, whiskBest: 0, roll: 0, baseFov: 60, fov: 0
  };
  var P = { lane: 0, x: 0, y: 0, vy: 0, grounded: true, slideT: 0, wantSlide: false, invuln: 0, magnet: 0, sneakers: 0, magnetMax: 8, sneakersMax: 8, shieldT: 0, shieldMax: 10, shield: false, stumbleT: 0, lastGround: true };
  var obstacles = [], pickups = [], coinPool = [], tunaPool = [];

  /* ---------- skin helpers ---------- */
  function skinById(id) { for (var i = 0; i < Ent.SKINS.length; i++) if (Ent.SKINS[i].id === id) return Ent.SKINS[i]; return Ent.SKINS[0]; }
    function hex(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }
  function refreshSkinUI() {                 // menu: show the selected cat in the carrier and the coin/best numbers
    Ent.applySkin(runner.cat, skinById(save.skin));
    if ($('bestScore')) $('bestScore').textContent = save.high;
    $('totalCoins').textContent = save.coins; $('mScoreMult').textContent = 'x' + save.pm;
  }


  /* ---------- upgrades (levels 1-5, saved): each level adds +25% power-up time ---------- */
  var UP_BASE = { magnet: 8, shield: 10, sneakers: 8 }, UP_MAX = 5;
  function upLevel(k) { return save.up[k] || 1; }
  function upDur(k, lvl) { return UP_BASE[k] * (1 + 0.25 * ((lvl || upLevel(k)) - 1)); }
  function upCost(k) { var l = upLevel(k); return l >= UP_MAX ? 0 : 100 * Math.pow(2, l - 1); }   // 100, 200, 400, 800
  function sm() { return G.mult * save.pm; }                                                        // run multiplier x permanent mission multiplier

  /* ---------- missions: finish all 3 to raise the permanent score multiplier ---------- */
  var M_DEFS = {
    coins:  { run: true,  base: 50,   text: function (n) { return 'Collect ' + n + ' coins in one run'; } },
    jumps:  { run: false, base: 15,   text: function (n) { return 'Jump ' + n + ' times'; } },
    slides: { run: false, base: 10,   text: function (n) { return 'Slide ' + n + ' times'; } },
    near:   { run: false, base: 6,    text: function (n) { return 'Get ' + n + ' whisker near-misses'; } },
    meow:   { run: false, base: 2,    text: function (n) { return 'Use MEOW shockwave ' + (n === 2 ? 'twice' : n + ' times'); } },
    power:  { run: false, base: 3,    text: function (n) { return 'Collect ' + n + ' power-ups'; } },
    score:  { run: true,  base: 1500, text: function (n) { return 'Score ' + n + ' in one run'; } }
  };
  function mTarget(kind) {
    var d = M_DEFS[kind], lv = save.pm - 1, raw = d.base * (1 + 0.4 * lv);
    return kind === 'meow' ? Math.min(6, d.base + Math.floor(lv / 2)) : kind === 'score' ? Math.round(raw / 100) * 100 : Math.round(raw);
  }
  function newMissions() {
    var kinds = Object.keys(M_DEFS).sort(function () { return Math.random() - 0.5; }).slice(0, 3);
    save.missions = kinds.map(function (k) { return { k: k, n: mTarget(k), p: 0, done: false }; });
    persist();
  }
  if (!save.missions || !save.missions.length || save.missions.some(function (m) { return !M_DEFS[m.k]; })) newMissions();
  function missionEvent(kind, amount) {              // amount: +1 style increments, or the run's best value for "in one run" missions
    var changed = false, anyNew = false;
    save.missions.forEach(function (m) {
      if (m.k !== kind || m.done) return;
      var before = m.p;
      m.p = M_DEFS[kind].run ? Math.max(m.p, amount) : m.p + amount;
      if (m.p !== before) changed = true;
      if (m.p >= m.n) { m.p = m.n; m.done = true; anyNew = true; }
    });
    if (anyNew) {
      Sfx.power(); toast('MISSION DONE!', true); persist(); refreshMissionUI();
      if (save.missions.every(function (m) { return m.done; })) completeMissionSet();
    } else if (changed) { missionDirty = true; }
  }
  var missionDirty = false;
  function completeMissionSet() {
    save.pm = Math.min(10, save.pm + 1); save.missionSets++;
    var b = $('banner'); $('bannerMult').textContent = 'SCORE x' + save.pm;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    Sfx.fanfare(); buzz([40, 40, 80]); G.shake = Math.max(G.shake, 0.25);
    setTimeout(function () { newMissions(); refreshMissionUI(); }, 1200);
    persist();
  }
  function missionsHTML() {
    return save.missions.map(function (m) {
      var pct = Math.min(100, Math.round(m.p / m.n * 100));
      return '<div class="mrow' + (m.done ? ' done' : '') + '"><div class="mtxt">' + (m.done ? '&#10003; ' : '') + M_DEFS[m.k].text(m.n) + '</div><div class="mbar"><i style="width:' + pct + '%"></i></div><small>' + Math.min(m.p, m.n) + ' / ' + m.n + '</small></div>';
    }).join('');
  }
  function refreshMissionUI() {
    ['missionList', 'pauseMissions'].forEach(function (id) { var el = $(id); if (el) el.innerHTML = missionsHTML(); });
    $('mScoreMult').textContent = 'x' + save.pm; $('missionMult').textContent = $('missionMult2').textContent = 'x' + save.pm; $('missionNext').textContent = 'x' + Math.min(10, save.pm + 1);
  }

  /* ---------- UI plumbing ---------- */
  var screens = { start: $('screen-start'), pause: $('screen-pause'), over: $('screen-over'), shop: $('screen-shop'), missions: $('screen-missions') };
  function showScreen(name) { for (var k in screens) screens[k].classList.toggle('hidden', k !== name); $('hud').classList.toggle('hidden', name !== null && name !== 'pause'); if (name === 'pause') $('hud').classList.remove('hidden'); }
  var toastEl = $('toast'), toastTimer = 0;
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function shareScore() {                   // "Challenge a Friend": best score + game link (share sheet, or copy to clipboard)
    var url = location.origin + location.pathname, best = Math.max(save.high, Math.floor(G.score || 0));
    var text = 'I scored ' + best + ' points in Cat Dash: Street Escape! \uD83D\uDC31\uD83D\uDC15 Think you can beat me?';
    if (navigator.share) { navigator.share({ title: 'Cat Dash: Street Escape', text: text, url: url }).catch(function () {}); return; }
    var full = text + ' ' + url;
    function fallback() { toast('COPY THIS: ' + url, true); }
    try { navigator.clipboard.writeText(full).then(function () { toast('CHALLENGE COPIED!', true); }, fallback); } catch (e) { fallback(); }
  }
  function toast(txt, small) { toastEl.textContent = txt; toastEl.classList.remove('show'); toastEl.classList.toggle('small', !!small); void toastEl.offsetWidth; toastEl.classList.add('show'); }
  function flash(red) { var f = $('flash'); f.classList.toggle('red', !!red); f.classList.add('on'); setTimeout(function () { f.classList.remove('on'); }, 60); }
  var hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }

  /* ---------- run lifecycle ---------- */
  function clearEntities() {
    obstacles.forEach(function (o) { scene.remove(o.mesh); }); obstacles.length = 0;
    pickups.forEach(function (p) { releasePickup(p); }); pickups.length = 0;
    particles.clear(); dust.clear();
  }
  /* ---------- opening cinematic: petting the cat on a street corner, dogs sneak up and bark,
     the cat goes into the carrier and the runner sprints off while the camera swings behind him ---------- */
  var INTRO_T = 2.5, IN = { t: 0, t0: 0, dz0: 7.5, spin: false, from: new T.Vector3(), fromLook: new T.Vector3(), barked: false, meowed: false, ran: false };
  function setCatHeld(held) {
    var c = runner.cat, u = c.userData;
    u.inCarrier = !held;
    u.bodyParts.forEach(function (b) { b.visible = held; });
    u.patches[1].visible = held && !!skinById(save.skin).patch;
    runner.rimPaws.forEach(function (rp) { rp.visible = !held; });
    if (!held) { c.position.set(0, runner.catBaseY, 0); c.rotation.set(0, 0, 0); }
  }
  function resetRun() {
    clearEntities(); sayBoy.t = sayCat.t = 0;
    G.dist = 0; G.score = 0; G.runCoins = 0; G.mult = 1; G.speedMul = 1; G.spawnGap = 6;
    G.meow = 1; G.meowCoins = 0; G.runJumps = 0; G.bankedCoins = 0; G.nextPower = 160; G.whisk = 0; G.whiskT = 0; G.whiskBest = 0; G.revived = false; G.hits = 0; G.stumbles = 0; G.t = 0; G.bubbleT = 0; G.lastMeow = -9;
    P.lane = 0; P.x = 0; P.y = 0; P.vy = 0; P.grounded = true; P.slideT = 0; P.wantSlide = false; P.invuln = 0; P.magnet = 0; P.sneakers = 0; P.shield = false; P.shieldT = 0; P.stumbleT = 0;
    runner.root.rotation.set(0, 0, 0); runner.root.visible = true; runner.cat.visible = true;
    Ent.applySkin(runner.cat, skinById(save.skin));
  }
  function startRun(forceStory) {
    if (forceStory !== false) { startStory(); return; }
    Sfx.init(); Sfx.resume();
    resetRun();
    G.state = 'intro'; G.speed = 0; G.dogTimer = 0; G.dogZ = 7.5;
    IN.t = 0; IN.t0 = 0; IN.dz0 = 7.5; IN.spin = false; IN.barked = IN.meowed = IN.ran = false;
    IN.from.copy(camera.position); IN.fromLook.copy(camLook);
    dogs.forEach(function (d, i) { d.root.position.x = i ? 1.45 : -1.45; d.bark = 0; d.barkT = 0; });
    setCatHeld(true);
    showScreen(null); $('hud').classList.add('hidden'); $('skipHint').classList.remove('hidden');
    Music.start();
  }
  function beginPlaying(skipped) {
    G.state = 'playing'; setCatHeld(false);
    P.y = 0; P.vy = 0; P.grounded = true; G.speed = 14; G.camBlend = 1;
    G.dogTimer = 4; G.barkT = skipped ? 0.25 : 0.7;
    if (skipped) { G.dogZ = 3; toast('RUN!'); Sfx.meow(false); runner.react.meowT = 0.5; }
    showScreen(null); $('skipHint').classList.add('hidden');
  }

  /* ---------- story cinematic (~3 s, every run): the boy feeds a stray cat from his grocery bag, two street dogs
     smell the fish, growl and charge; the cat leaps into his arms and he spins round and sprints off ---------- */
  var STORY_T = 2.45, SC = { t: 0, built: false, root: null, bag: null, cat: null, sd: [], handFish: null, cap: -1, growled: false, barked: false, meowed: false };
  var S_CAT = new T.Vector3(0.5, 0, 0.85), S_HOLD = new T.Vector3(0.0, 1.02, 0.62);
  var S_DOG0 = [new T.Vector3(-1.7, 0, 9.4), new T.Vector3(1.9, 0, 10.0)], S_DOGM = [new T.Vector3(-1.55, 0, 8.3), new T.Vector3(1.65, 0, 8.9)], S_DOG1 = [new T.Vector3(-1.45, 0, 4.4), new T.Vector3(1.45, 0, 5.1)];
  function buildStory() {
    if (SC.built) return; SC.built = true;
    SC.root = new T.Group(); SC.root.visible = false; scene.add(SC.root);
    SC.bag = Ent.createGroceryBag(); SC.bag.position.set(-0.55, 0, 0.55); SC.bag.rotation.y = 0.5; SC.root.add(SC.bag);
    SC.cat = Ent.createStoryCat(skinById(save.skin)); SC.cat.rotation.order = 'YXZ'; SC.cat.scale.setScalar(1.1); SC.root.add(SC.cat);
    SC.sd = [Ent.createDog(0), Ent.createDog(1)];
    SC.sd.forEach(function (d) { var sh = Ent.softShadow(0.75); sh.scale.set(1, 1.5, 1); d.root.add(sh); SC.root.add(d.root); });
    SC.handFish = Ent.createFish(0.42, 0xe08a2e); SC.handFish.position.set(0, -0.36, -0.05); SC.handFish.rotation.set(0, Math.PI / 2, -1.2); SC.handFish.visible = false;
    runner.elbows[0].add(SC.handFish);
  }
  function hideStory() { if (SC.root) SC.root.visible = false; if (SC.handFish) SC.handFish.visible = false; bubble.visible = false; growlBubble.visible = false; runner.torso.rotation.x = 0; runner.feet.forEach(function (f) { f.rotation.x = 0; }); }
  function startStory() {
    Sfx.init(); Sfx.resume(); resetRun(); buildStory();
    Ent.applySkin(SC.cat, skinById(save.skin)); SC.cat.userData.fish.visible = false;
    SC.root.visible = true; SC.handFish.visible = true; SC.t = 0; SC.cap = -1; SC.growled = SC.barked = SC.meowed = false;
    G.state = 'story'; G.speed = 0; G.dogTimer = 0; G.bubbleT = 0; runner.cat.visible = false;
    IN.from.copy(camera.position); IN.fromLook.copy(camLook);
    showScreen(null); $('hud').classList.add('hidden'); $('skipHint').classList.remove('hidden');
    Music.start();
  }
  function skipStory() {
    if (G.state !== 'story') return;
    hideStory(); runner.cat.visible = true; runner.root.rotation.set(0, 0, 0); beginPlaying(true);
  }
  function endStoryToIntro() {
    hideStory(); runner.cat.visible = true;
    G.state = 'intro'; G.speed = 0; G.dogTimer = 0; G.dogZ = 4.4; G.bubbleT = 0;
    IN.t = IN.t0 = 0.5; IN.dz0 = 5.9; IN.spin = true; IN.barked = IN.meowed = IN.ran = false;
    IN.from.copy(camera.position); IN.fromLook.copy(camLook);
    dogs.forEach(function (d, i) { d.root.position.x = SC.sd[i].root.position.x; d.bark = 0; d.barkT = 0; });
    setCatHeld(true);
  }
  var S_CAPS = [[0.15, 'Feeding a hungry stray...'], [1.0, 'GRRR... street dogs!'], [1.6, 'Save the cat!']];
  function updateStory(dt) {
    SC.t += dt; var t = SC.t, u = SC.cat.userData, c = SC.cat, i; G.speed = 0;
    for (i = S_CAPS.length - 1; i >= 0; i--) if (t >= S_CAPS[i][0]) { if (SC.cap < i) { SC.cap = i; toast(S_CAPS[i][1], true); } break; }
    // the cat: nibbling the fish, startled, then a leap into the boy's arms (turning in the air to face the dogs)
    var x = S_CAT.x, y = 0.43, z = S_CAT.z, fa = Math.PI + 0.35, pitch = 0.1, amp = 0;
    if (t < 1.25) { u.head.rotation.x = 0.3 + Math.max(0, Math.sin(t * 11)) * 0.18; u.head.rotation.y = 0; }
    else if (t < 1.75) {                                    // ears back, head whips round towards the growling dogs
      var lk = smooth01((t - 1.25) / 0.2); u.head.rotation.x = 0.3 * (1 - lk) - 0.1 * lk; u.head.rotation.y = 0.9 * lk;
      y += (t > 1.5 && t < 1.7) ? Math.sin((t - 1.5) / 0.2 * Math.PI) * 0.18 : 0;
      for (i = 0; i < 2; i++) u.ears[i].rotation.z = (i ? 1 : -1) * -0.7 * lk;
    } else {
      var jk = smooth01((t - 1.75) / 0.55); x = S_CAT.x + (S_HOLD.x - S_CAT.x) * jk; z = S_CAT.z + (S_HOLD.z - S_CAT.z) * jk;
      y = 0.43 + (S_HOLD.y - 0.43) * jk + Math.sin(jk * Math.PI) * 0.55; fa = Math.PI + 0.35 + (Math.PI - 0.35) * jk; pitch = -0.3 * Math.sin(jk * Math.PI); amp = 0.7 * Math.sin(jk * Math.PI);
      u.head.rotation.y = 0.9 * (1 - jk); u.head.rotation.x = 0;
    }
    c.position.set(x, y, z); c.rotation.set(pitch, fa, 0);
    u.legs[0].rotation.x = -amp; u.legs[1].rotation.x = -amp; u.legs[2].rotation.x = amp; u.legs[3].rotation.x = amp;
    u.tail.rotation.z = Math.sin(t * (t > 1.25 ? 13 : 4)) * (t > 1.25 ? 0.4 : 0.3);
    if (SC.handFish) SC.handFish.visible = t < 1.4;
    // the dogs: sniff their way in, growl, then charge
    if (!SC.growled && t >= 1.0) { SC.growled = true; Sfx.growl(); G.shake = 0.2; }
    if (!SC.barked && t >= 1.45) { SC.barked = true; Sfx.bark(true); G.shake = 0.45; buzz(40); }
    if (!SC.meowed && t >= 1.5) { SC.meowed = true; Sfx.meow(false); }
    SC.sd.forEach(function (d, k) {
      var a = S_DOG0[k], m = S_DOGM[k], b = S_DOG1[k], p, run = t >= 1.45;
      if (!run) { var wk = smooth01(t / 1.0); p = tmpV.copy(a).lerp(m, wk); }
      else { var ck = smooth01((t - 1.45) / (STORY_T - 1.45)); p = tmpV.copy(m).lerp(b, ck); }
      d.root.position.set(p.x, 0, p.z);
      d.root.rotation.y = Math.atan2(-(b.x - m.x), -(b.z - m.z)) * (run ? 0.5 : 0.2);
      d.bark = t >= 1.0 && t < 1.95 ? (t < 1.45 ? 0.55 : 1) : 0; d.lunge = 0; d.bite = 0;
      Ent.animDog(d, run ? t : t * 0.32, k);
      if (!run) { d.torso.position.y -= 0.08; d.head.rotation.x += 0.25 * (1 - smooth01((t - 0.9) / 0.2)); }   // low, stalking, nose to the ground
    });
    if (t >= STORY_T) endStoryToIntro();
  }
  function storyBubble() {
    var t = SC.t, d = SC.sd[0], d2 = SC.sd[1];
    if (t > 1.0 && t < 1.45) { var gs = 0.8 + Math.min(0.3, (t - 1.0) * 2); growlBubble.visible = true; growlBubble.position.set(d2.root.position.x - 0.8, 2.0 + (t - 1.0) * 0.4, d2.root.position.z); growlBubble.scale.set(1.7 * gs, 0.85 * gs, 1); }
    else growlBubble.visible = false;
    if (t > 1.45 && t < 2.1) { var bs = 0.8 + Math.min(0.3, (t - 1.45) * 2); bubble.visible = true; bubble.position.set(d.root.position.x + 0.9, 2.1 + (t - 1.45) * 0.5, d.root.position.z); bubble.scale.set(1.7 * bs, 0.85 * bs, 1); }
    else bubble.visible = false;
  }
  function poseStory() {
    var S = runner.shoulders, E = runner.elbows, H = runner.hips, K = runner.knees, t = SC.t;
    var crouch = 1 - smooth01((t - 1.3) / 0.3), reach = smooth01((t - 1.65) / 0.35);      // crouched feeding the cat, then arms out to catch her
    runner.rig.position.y -= 0.2 * crouch; runner.torso.rotation.x = -0.4 * crouch;
    H[0].rotation.x = H[1].rotation.x = 0.75 * crouch; K[0].rotation.x = K[1].rotation.x = -1.2 * crouch;
    runner.feet[0].rotation.x = runner.feet[1].rotation.x = 0.45 * crouch;
    S[0].rotation.x = 0.95 * crouch + 1.25 * reach; S[0].rotation.z = 0.1 * crouch + 0.25 * reach; E[0].rotation.x = 0.25 * crouch + 0.45 * reach;
    S[1].rotation.x = 0.15 * crouch + 1.25 * reach; S[1].rotation.z = -0.25 * reach; E[1].rotation.x = 0.6 * crouch + 0.45 * reach;
    runner.head.rotation.x = 0.3 * crouch - 0.05; runner.head.rotation.y = -0.5 * smooth01((t - 1.05) / 0.25) * (1 - reach);   // glance at the dogs
  }
  function skipIntro() { if (G.state === 'intro') beginPlaying(true); }
  function smooth01(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function updateIntro(dt) {
    IN.t += dt; var t = IN.t;
    // dogs creep up from behind, then bark
    if (t < 0.9) G.dogZ = IN.dz0 - (IN.dz0 - 3.3) * smooth01(t / 0.9);
    if (!IN.barked && t >= 0.9) {
      IN.barked = true; Sfx.bark(true); G.bubbleT = 0.5; G.barkDog = 0; dogs[0].barkT = dogs[1].barkT = 0.55;
      runner.react.hurtT = 0.35; G.shake = 0.35;
    }
    if (!IN.meowed && t >= 1.05) { IN.meowed = true; Sfx.meow(false); runner.react.meowT = 0.55; }
    // surprised hop
    P.y = (t > 0.92 && t < 1.27) ? Math.sin((t - 0.92) / 0.35 * Math.PI) * 0.5 : 0;
    // sprint off
    if (t >= 1.4) {
      if (!IN.ran) { IN.ran = true; toast('RUN!'); Sfx.whoosh(); }
      G.speed = 14 * smooth01((t - 1.4) / 0.8);
      G.dogZ += ((camera.aspect < 1 ? 2.9 : 1.9) - G.dogZ) * Math.min(1, dt * 2.5);
    }
    if (t >= INTRO_T) beginPlaying(false);
  }
  /* pose overrides for the intro (arms cradling + petting the cat, toss over the shoulder) */
  var HOLD_POS = new T.Vector3(0, -0.24, -0.6), BACK_POS = new T.Vector3(0, 0.1, 0);
  function poseIntro(t) {
    var it = IN.t, S = runner.shoulders, E = runner.elbows, c = runner.cat, u = c.userData;
    var toss = smooth01((it - 1.02) / 0.4);                 // 0 = in arms, 1 = in the carrier
    var hold = it < 1.02 ? 1 : 1 - smooth01((it - 1.02) / 0.25);
    if (toss < 1) {
      if (u.inCarrier) setCatHeld(true);
      c.position.lerpVectors(HOLD_POS, BACK_POS, toss); c.position.y += Math.sin(toss * Math.PI) * 1.2;
      c.rotation.set(-Math.sin(toss * Math.PI) * 0.6, Math.PI * (1 - toss), 0);
      if (it < 0.88) { u.eyes.forEach(function (e) { e.scale.y *= 0.35; }); u.head.rotation.z = Math.sin(t * 4.5) * 0.12; }   // content squint while petted
    } else if (!u.inCarrier) setCatHeld(false);
    if (it < 1.4) {
      var pet = it < 0.88 ? Math.sin(t * 9) : 0, lift = toss > 0 && toss < 1 ? Math.sin(toss * Math.PI) : 0;
      S[0].rotation.x = 0.5 * hold + lift * 2.4; S[0].rotation.z = 0.3 * hold - lift * 0.2; E[0].rotation.x = 1.1 * hold + 0.3 * (1 - hold);
      S[1].rotation.x = (0.9 + pet * 0.08) * hold + lift * 2.4; S[1].rotation.z = -0.22 * hold + lift * 0.2; E[1].rotation.x = (1.3 + pet * 0.22) * hold + 0.3 * (1 - hold);
      // look back over the shoulder at the barking dogs
      var look = smooth01((it - 0.88) / 0.12) * (1 - smooth01((it - 1.25) / 0.2));
      runner.head.rotation.y += look * 1.15; runner.torso.rotation.y += look * 0.35;
      if (P.y > 0) { var hp = P.y / 0.5; runner.hips[0].rotation.x = 0.7 * hp; runner.hips[1].rotation.x = 0.35 * hp; runner.knees[0].rotation.x = -1.1 * hp; runner.knees[1].rotation.x = -0.8 * hp; }
    }
  }
  function goMenu() {
    clearEntities(); sayBoy.t = sayCat.t = 0; Music.stop(); hideStory(); runner.cat.visible = true; setCatHeld(false); $('skipHint').classList.add('hidden'); G.state = 'menu'; G.speed = 8; P.x = 0; P.lane = 0; P.y = 0; P.magnet = P.sneakers = 0; P.shield = false; P.invuln = 0;
    runner.root.visible = true; runner.root.rotation.set(0, 0, 0); dogs.forEach(function (d) { d.root.visible = false; });
    refreshSkinUI(); showScreen('start');
  }
  function gameOver() {
    // the dogs got him: they pile on, bite and shake while the boy yells and the cat meows
    G.state = 'dying'; G.deadT = 0; G.shake = 1.2; flash(true); Sfx.crash(); Sfx.bark(true); Music.stop(true); buzz([60, 40, 120]);
    G.biteT = 0.35; G.yellT = 0; G.yellK = 0; G.sadDone = false; G.dogTimer = 5; G.dogZ = Math.max(G.dogZ, 1.2);
    particles.burst(P.x, 1.0, 0, 0xffe08a, 26, 7, 3); runner.react.hurtT = 2.5;
  }
  function updateCaught(dt) {
    var t = G.deadT;
    G.biteT -= dt;
    if (G.biteT <= 0) {
      G.biteT = 0.3 + Math.random() * 0.18; Sfx.barkOne(); if (Math.random() < 0.45) Sfx.growl();
      G.biteDog = 1 - G.biteDog; dogs[G.biteDog].barkT = 0.22; G.shake = Math.max(G.shake, 0.3);
      particles.burst(P.x + (Math.random() - 0.5) * 1.2, 0.7 + Math.random() * 0.6, 0.2, Math.random() < 0.5 ? 0xffe08a : 0xffffff, 6, 3.5, 1.2);   // impact stars
    }
    G.yellT -= dt;
    if (G.yellT <= 0) {
      G.yellT = 0.5; G.yellK++;
      if (G.yellK % 2) { sayBoy.say(['AAAH!', 'OUCH!', 'HELP!', 'GET OFF!', 'NOOO!'][(Math.random() * 5) | 0]); G.shake = Math.max(G.shake, 0.4); Sfx.land(); }
      else { sayCat.say(['MEOW!', 'MEEEOW!', 'MROWW!'][(Math.random() * 3) | 0]); Sfx.meow(Math.random() < 0.5); runner.react.meowT = 0.45; }
    }
    if (!G.sadDone && t > 1.9) { G.sadDone = true; Sfx.gameover(); }
  }
  var CONT_COST = 100, CONT_SECS = 3, contTok = 0;
  /* Rewarded-ad hook. Today it plays a 3-second simulated ad; to use a real portal SDK, replace ONLY the body of
     window.showRewardedAd, e.g. CrazyGames: window.CrazyGames.SDK.ad.requestAd('rewarded', { adFinished: function () { onComplete(true); }, adError: function () { onComplete(false); } })
     or Poki: PokiSDK.rewardedBreak().then(onComplete). onComplete(true) = reward earned, onComplete(false) = skipped/failed. */
  window.showRewardedAd = window.showRewardedAd || function (onComplete) {
    var scr = $('screen-ad'), fill = $('adFill'), cnt = $('adCount'), t0 = performance.now(), dur = 3000;
    scr.classList.remove('hidden');
    (function tick() {
      var f = Math.min(1, (performance.now() - t0) / dur);
      fill.style.width = (f * 100) + '%'; cnt.textContent = Math.max(1, Math.ceil(3 - f * 3)) + 's';
      if (f < 1) { requestAnimationFrame(tick); return; }
      scr.classList.add('hidden'); onComplete(true);
    })();
  };
  var adBusy = false;
  function watchAdToContinue() {
    if (adBusy || G.state !== 'over' || G.revived) return;
    adBusy = true; stopContinueCountdown(); G.state = 'ad';
    screens.over.classList.add('hidden'); Music.stop(); Sfx.setMuted(true);       // portals require sound off while an ad plays
    window.showRewardedAd(function (ok) {
      adBusy = false; Sfx.setMuted(save.muted); Sfx.resume();
      if (ok) revive(true);
      else { G.state = 'over'; showScreen('over'); $('contRow').classList.add('hidden'); toast('AD NOT AVAILABLE', true); }
    });
  }
  function stopContinueCountdown() { contTok++; }
  function startContinueCountdown() {
    var tok = ++contTok, row = $('contRow'), b = $('btnRevive'), t0 = performance.now();
    var can = !G.revived;
    row.classList.toggle('hidden', !can);
    if (!can) return;
    b.classList.toggle('poor', save.coins < CONT_COST);
    (function tick() {
      if (tok !== contTok || G.state !== 'over') return;
      var left = CONT_SECS - (performance.now() - t0) / 1000;
      if (left <= 0) { row.classList.add('hidden'); return; }
      $('contFill').style.width = (left / CONT_SECS * 100) + '%'; $('contCount').textContent = Math.ceil(left);
      setTimeout(tick, 50);
    })();
  }
  function showOver() {
    G.state = 'over'; $('skipHint').classList.add('hidden');
    save.coins += G.runCoins - G.bankedCoins; G.bankedCoins = G.runCoins;
    var isBest = Math.floor(G.score) > save.high; if (isBest) save.high = Math.floor(G.score);
    persist();
    $('finalCoins').textContent = G.runCoins; $('contCost').textContent = CONT_COST;
    showScreen('over');
    startContinueCountdown();
  }
  function revive(free) {                     // "Save Me": clears what is ahead and keeps running (free = rewarded-ad path)
    stopContinueCountdown();
    if (!free) { save.coins -= CONT_COST; }
    persist();
    G.revived = true; G.state = 'playing';
    obstacles.forEach(function (o) { if (o.mesh.position.z > SPAWN_Z * 0.45) { particles.burst(o.mesh.position.x, 1, o.mesh.position.z, o.hit.color, 12, 5, 2); o.dead = true; } });
    purge();
    G.dogTimer = 0; P.invuln = 2.5; P.shield = true; P.shieldMax = P.shieldT = 3; P.stumbleT = 0; P.y = 0; P.vy = 0; P.grounded = true; P.slideT = 0;
    runner.root.rotation.set(0, 0, 0);
    G.speedMul = 0.7; G.spawnGap = 22;
    showScreen(null); toast('GO GO GO!'); Sfx.power(); Sfx.meow(true); Music.start();
  }
  function pause() { if (G.state !== 'playing') return; G.state = 'paused'; refreshMissionUI(); showScreen('pause'); Music.stop(); persist(); }
  function resume() { if (G.state !== 'paused') return; G.state = 'playing'; showScreen(null); Sfx.click(); Music.start(); }

  /* ---------- pickups ---------- */
  function newPickup(kind, x, y, z) {
    var p = { kind: kind, x: x, y: y, z: z, taken: false, mag: false, spin: Math.random() * 6 };
    if (kind === 'coin') p.obj = coinPool.pop() || Ent.createCoin();
    else if (kind === 'tuna') p.obj = tunaPool.pop() || Ent.createTuna();
    else { var pw = Ent.createPower(kind); p.obj = pw.root; p.inner = pw.inner; p.glow = pw.glow; p.ring = pw.ring; }
    p.obj.position.set(x, y, z); p.obj.visible = true; scene.add(p.obj); pickups.push(p);
    return p;
  }
  function releasePickup(p) {
    scene.remove(p.obj);
    if (p.kind === 'coin') coinPool.push(p.obj); else if (p.kind === 'tuna') tunaPool.push(p.obj);
  }

  /* ---------- spawner ---------- */
  function lx(l) { return l * LANE; }
  function addObs(type, lane, z) {
    var o = Ent.createObstacle(type); o.lane = lane; o.x = type === 'laundry' ? 0 : lx(lane); o.mesh.position.set(o.x, 0, z); scene.add(o.mesh); obstacles.push(o); return o;
  }
  function coinLine(lane, z, n, y, kind) { for (var i = 0; i < n; i++) newPickup(kind || 'coin', lx(lane), y == null ? 0.85 : y, z - i * 2); return n * 2; }
  function coinArc(lane, z, n, peak) {
    for (var i = 0; i < n; i++) { var u = n === 1 ? 0 : i / (n - 1); newPickup('coin', lx(lane), 0.85 + Math.sin(u * Math.PI) * peak, z - i * 1.7); } return n * 1.7;
  }
  var LANES = [-1, 0, 1];
  function shuffled() { var a = LANES.slice(); for (var i = 2; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function lowType() { return Math.random() < 0.5 ? 'crate' : 'barrier'; }

  // distance (m) the runner covers in t seconds at the current speed, so row spacing scales with the speed ramp
  function sec(t) { return Math.max(16, G.speed) * t; }
  function mixType() { var r = Math.random(); return r < 0.35 ? 'crate' : r < 0.6 ? 'barrier' : r < 0.85 ? 'van' : 'cart'; }
  function clampLane(l) { return Math.max(-1, Math.min(1, l)); }

  var PATTERNS = [
    // ---- warm-up set: always available ----
    { w: function () { return Math.max(0.6, 2.4 - G.dist / 350); }, min: 0, f: function (z) { var l = shuffled(); return coinLine(l[0], z, 9); } },
    { w: 4, min: 0, f: function (z) { var l = shuffled(); addObs(lowType(), l[0], z); coinLine(l[1], z + 3, 8); return 3; } },
    { w: 3, min: 0, f: function (z) { var l = shuffled(); addObs(lowType(), l[0], z); coinArc(l[0], z + 4, 6, 1.1); return 3; } },
    { w: 3, min: 40, f: function (z) { var l = shuffled(); addObs(lowType(), l[0], z); addObs(lowType(), l[1], z); coinLine(l[2], z + 3, 7); return 3; } },
    { w: 3, min: 90, f: function (z) { var l = shuffled(); addObs('van', l[0], z); coinLine(l[1], z + 4, 8); return 5; } },
    { w: 3, min: 110, f: function (z) { addObs('laundry', 0, z); coinLine(Math.random() < 0.5 ? -1 : 1, z + 5, 6); return 3; } },
    { w: 3, min: 140, f: function (z) { var l = shuffled(); addObs('van', l[0], z); addObs('cart', l[1], z); coinLine(l[2], z + 4, 9); return 5; } },
    // ---- mid game ----
    { w: 3, min: 190, f: function (z) { var l = shuffled(); addObs('sign', l[0], z); addObs('sign', l[1], z); coinLine(l[2], z + 4, 6); return 3; } },
    { w: 2, min: 230, f: function (z) { addObs('barrier', -1, z); addObs('barrier', 0, z); addObs('barrier', 1, z); coinArc(0, z + 3, 6, 1.4); return 3; } },
    { w: 2, min: 250, f: function (z) { var l = shuffled(); addObs('sign', l[0], z); addObs('van', l[1], z); addObs('crate', l[2], z); return 5; } },
    { w: 2, min: 220, f: function (z) { var l = shuffled(); addObs('van', l[0], z); coinLine(l[0], z + 1.5, 4, 3.6); coinLine(l[1], z + 8, 5); return 6; } },
    // slalom: three rows, the free lane drifts by one lane each row (coins mark the way)
    { w: 3, min: 120, f: function (z) {
      var free = LANES[(Math.random() * 3) | 0], d = sec(0.8), k, l;
      for (k = 0; k < 3; k++) {
        for (l = -1; l <= 1; l++) if (l !== free) addObs(G.dist > 350 && Math.random() < 0.5 ? 'van' : lowType(), l, z - k * d);
        newPickup('coin', lx(free), 0.85, z - k * d); newPickup('coin', lx(free), 0.85, z - k * d - 1.6);
        free = free === 0 ? (Math.random() < 0.5 ? -1 : 1) : 0;   // always one lane step away, so it can be reached in time
      }
      return 3 * d; } },
    // jump the barrier wall, then slide under the laundry line right after landing
    { w: 3, min: 200, f: function (z) {
      addObs('barrier', -1, z); addObs('barrier', 0, z); addObs('barrier', 1, z); addObs('laundry', 0, z - sec(0.95));
      coinArc(0, z + 2, 5, 1.3); return 3; } },
    // two vans block the street and the only free lane has a low crate to hop
    { w: 2, min: 280, f: function (z) {
      var l = shuffled(); addObs('van', l[0], z); addObs('van', l[1], z); addObs(lowType(), l[2], z + 1.5); coinArc(l[2], z + 4, 5, 1.2); return 6; } },
    // a delivery cart rushing at you faster than the street scrolls
    { w: 3, min: 160, f: function (z) {
      var l = shuffled(), o = addObs(Math.random() < 0.5 ? 'cart' : 'van', l[0], z); o.vz = 9 + Math.random() * 4; coinLine(l[1], z, 8); return 3; } },
    { w: 2, min: 360, f: function (z) {
      var l = shuffled(), o = addObs('van', l[0], z), o2 = addObs('cart', l[1], z - 6); o.vz = 11; o2.vz = 8; coinLine(l[2], z, 9); return 3; } },
    // freight: two vans back to back in one lane, a crate in the next one
    { w: 2, min: 300, f: function (z) {
      var l = shuffled(); addObs('van', l[0], z); addObs('van', l[0], z - 7.5); addObs(lowType(), l[1], z - 3.5); coinLine(l[2], z, 10); return 5; } },
    // stutter: low, tall, slide in the same lane one after another
    { w: 2, min: 420, f: function (z) {
      var lane = LANES[(Math.random() * 3) | 0], d = sec(0.75);
      addObs(lowType(), lane, z); addObs('sign', lane, z - d); addObs('barrier', clampLane(lane + (lane === 1 ? -1 : 1)), z - 2 * d);
      coinArc(lane, z - 0.5 * d, 4, 1.1); return 3; } }
  ];
  function spawnPattern() {
    var avail = PATTERNS.filter(function (p) { return G.dist >= p.min; }), tot = 0, i;
    var wt = function (p) { return typeof p.w === 'function' ? p.w() : p.w; };
    avail.forEach(function (p) { tot += wt(p); });
    var r = Math.random() * tot, sel = avail[0];
    for (i = 0; i < avail.length; i++) { r -= wt(avail[i]); if (r <= 0) { sel = avail[i]; break; } }
    var o0 = obstacles.length, p0 = pickups.length;
    sel.f(SPAWN_Z);
    // real depth of what was just placed (vans are 5 m long, coin lines trail far behind the row)
    var obsEnd = SPAWN_Z, pkEnd = SPAWN_Z, tall = false, nObs = obstacles.length - o0;
    for (i = o0; i < obstacles.length; i++) { var ob = obstacles[i]; obsEnd = Math.min(obsEnd, ob.mesh.position.z - ob.hit.halfD); if (ob.hit.tall) tall = true; }
    var depth = SPAWN_Z - obsEnd;
    // occasional tuna can + power-ups ride behind the row
    if (Math.random() < 0.22) newPickup('tuna', lx(LANES[(Math.random() * 3) | 0]), 0.8, obsEnd - 3);
    if (G.dist >= G.nextPower) {
      G.nextPower = G.dist + 280 + Math.random() * 170;
      var kinds = ['magnet', 'sneakers', 'shield'], k = kinds[G.powerCount++ % 3];
      newPickup(k, lx(LANES[(Math.random() * 3) | 0]), 1.1, obsEnd - 8);
    }
    for (i = p0; i < pickups.length; i++) pkEnd = Math.min(pkEnd, pickups[i].z);
    // always leave at least ~1.1 s of reaction time after the back of a row (more after tall / multi-lane rows)
    var react = Math.max(0.5, 0.95 - G.dist / 4000) + (tall ? 0.12 : 0) + (nObs >= 2 ? 0.1 : 0) + Math.random() * 0.3;   // breathing room shrinks as the run goes on
    G.spawnGap = Math.max(depth + G.speed * react + 2, (SPAWN_Z - pkEnd) + 3);
  }

  /* ---------- input ---------- */
  function moveLane(d) {
    if (G.state !== 'playing') return;
    var n = Math.max(-1, Math.min(1, P.lane + d));
    if (n !== P.lane) { P.lane = n; Sfx.whoosh(); }
  }
  function jump() {
    if (G.state !== 'playing') return;
    if (P.grounded) {
      P.vy = P.sneakers > 0 ? JUMP_V_HI : JUMP_V; P.grounded = false; P.slideT = 0; P.wantSlide = false; Sfx.jump(); missionEvent('jumps', 1);
      if (G.t - (G.lastMeow || -9) > 3.5 && Math.random() < 0.3) { G.lastMeow = G.t; Sfx.meow(false); runner.react.meowT = 0.45; }
      particles.burst(P.x, 0.1, 0, 0xcccccc, 6, 2, 1);
    }
  }
  function slide() {
    if (G.state !== 'playing') return;
    if (!P.grounded) { P.vy = Math.min(P.vy, -24); P.wantSlide = true; return; }
    if (P.slideT <= 0) { P.slideT = SLIDE_T; Sfx.slide(); missionEvent('slides', 1); particles.burst(P.x, 0.1, 0.3, 0xd9cdb5, 8, 2.5, 1); }
  }

  /* ---------- MEOW shockwave: wipes the road ahead, scares the dogs back. Charges: 1 per run + 1 per 25 coins (max 3) ---------- */
  var shockRing = new T.Mesh(new T.TorusGeometry(1, 0.09, 8, 40), new T.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  shockRing.rotation.x = Math.PI / 2; shockRing.visible = false; scene.add(shockRing);
  function meowBlast() {
    if (G.state !== 'playing' || G.meow <= 0) { if (G.state === 'playing') Sfx.deny(); return; }
    G.meow--; G.shockT = 0.7; G.shake = Math.max(G.shake, 0.55);
    Sfx.shock(); Sfx.meow(true); buzz([30, 30, 70]); runner.react.meowT = 0.7; sayCat.say('MEEEOW!'); flash(false);
    obstacles.forEach(function (o) { if (o.mesh.position.z > -38 && o.mesh.position.z < 3) { particles.burst(o.mesh.position.x, 1, o.mesh.position.z, o.hit.color, 14, 6, 2); o.dead = true; G.score += 25 * sm(); } });
    purge();
    if (G.dogTimer > 0) { G.dogTimer = 0; toast('DOGS SCARED!', true); } else toast('MEOW!', true);
    missionEvent('meow', 1);
  }
  function purge() { obstacles = obstacles.filter(function (o) { if (o.dead) { scene.remove(o.mesh); return false; } return true; }); }

  var keyMap = { ArrowLeft: 'L', a: 'L', A: 'L', ArrowRight: 'R', d: 'R', D: 'R', ArrowUp: 'U', w: 'U', W: 'U', ' ': 'U', ArrowDown: 'D', s: 'D', S: 'D', p: 'P', P: 'P', m: 'M', M: 'M', Escape: 'P', Enter: 'N' };
  function act(a) {
    if (G.state === 'story') { skipStory(); return; }
    if (G.state === 'intro') { skipIntro(); return; }
    if (a === 'L') moveLane(-1); else if (a === 'R') moveLane(1); else if (a === 'U') jump(); else if (a === 'D') slide();
    else if (a === 'M') meowBlast();
    else if (a === 'P') { if (G.state === 'playing') pause(); else if (G.state === 'paused') resume(); }
    else if (a === 'N') { if (G.state === 'menu') startRun(); else if (G.state === 'over') startRun(); }
  }
  window.addEventListener('keydown', function (e) {
    var a = keyMap[e.key]; if (!a) return;
    Sfx.init(); Sfx.resume();
    if (a !== 'N' || G.state === 'menu' || G.state === 'over') e.preventDefault();
    if (e.repeat && a !== 'L' && a !== 'R') return;
    act(a);
  });
  // touch / pointer swipes
  var ptr = null;
  var stage = $('app');
  function onUI(el) { while (el && el !== stage) { if (el.classList && (el.classList.contains('ui-btn') || el.classList.contains('panel'))) return true; el = el.parentNode; } return false; }
  stage.addEventListener('pointerdown', function (e) {
    Sfx.init(); Sfx.resume();
    if (G.state === 'story') { skipStory(); return; }
    if (G.state === 'intro') { skipIntro(); return; }
    if (onUI(e.target)) return;
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), done: false };
  });
  stage.addEventListener('pointermove', function (e) {
    if (!ptr || ptr.done || e.pointerId !== ptr.id) return;
    var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y, th = Math.max(22, Math.min(window.innerWidth, window.innerHeight) * 0.045);
    if (Math.abs(dx) < th && Math.abs(dy) < th) return;
    ptr.done = true;
    if (Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 'R' : 'L'); else act(dy < 0 ? 'U' : 'D');
  });
  function endPtr(e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    ptr = null;
  }
  stage.addEventListener('pointerup', endPtr); stage.addEventListener('pointercancel', function () { ptr = null; });
  ['touchmove', 'gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach(function (n) { stage.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { pause(); persist(); } });
  window.addEventListener('blur', function () { pause(); });
  window.addEventListener('pagehide', function () { pause(); persist(); });
  document.addEventListener('freeze', function () { pause(); persist(); });
  // phone call / Siri / alarm: iOS & Android interrupt the audio context, so treat that as "pause"
  var acWatch = setInterval(function () { if (Sfx.ctx) { clearInterval(acWatch); Sfx.ctx.addEventListener('statechange', function () { if (Sfx.ctx.state !== 'running' && G.state === 'playing') pause(); }); } }, 500);

  // buttons
  function btn(id, fn) { $(id).addEventListener('click', function (e) { e.stopPropagation(); Sfx.init(); Sfx.resume(); fn(); }); }
  btn('btnPlay', function () { Sfx.click(); startRun(); });
  btn('btnPause', function () { Sfx.click(); pause(); });
  btn('btnResume', resume);
  refreshMissionUI();
  function refreshMusicBtn() { $('btnMusic').textContent = save.music ? 'MUSIC: ON' : 'MUSIC: OFF'; $('btnMusic').classList.toggle('off', !save.music); }
  btn('btnMusic', function () { save.music = !save.music; Music.setMuted(!save.music); persist(); refreshMusicBtn(); Sfx.click(); });
  btn('btnQuit', function () { Sfx.click(); goMenu(); });
  btn('btnAgain', function () { Sfx.click(); stopContinueCountdown(); startRun(); });
  btn('btnHome', function () { Sfx.click(); stopContinueCountdown(); goMenu(); });
  btn('btnShare', function () { Sfx.click(); shareScore(); });
  /* ---------- shop (cats + power-up upgrades) ---------- */
  var shopTab = 'cats';
  function fmtS(s) { return (Math.round(s * 10) / 10) + 's'; }
  function swatch(s) {                        // shop avatar: a little SVG cat face in each cat's colours
    var b = hex(s.body), l = hex(s.light || s.body), e = hex(s.eye), dark = s.body < 0x404040;
    var line = dark ? 'rgba(255,255,255,.55)' : 'rgba(60,40,30,.6)', inner = '#ff9db5';
    var v = '<svg class="sw" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M9 30 L12 4 L28 18 Z" fill="' + b + '" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M55 30 L52 4 L36 18 Z" fill="' + b + '" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M14 24 L15 11 L24 19 Z M50 24 L49 11 L40 19 Z" fill="' + inner + '"/>' +
      '<ellipse cx="32" cy="37" rx="24" ry="21" fill="' + b + '" stroke="#fff" stroke-width="2.5"/>';
    if (s.patch) v += '<path d="M12 30 Q20 18 30 22 Q28 34 14 40 Z" fill="' + hex(s.patch) + '"/><path d="M40 20 Q52 22 54 32 Q46 32 40 26 Z" fill="' + hex(s.patch2 || s.patch) + '"/>';
    if (s.stripes !== false) v += '<path d="M26 18 l2 7 M32 16 v8 M38 18 l-2 7" stroke="rgba(0,0,0,.28)" stroke-width="2.6" stroke-linecap="round"/>';
    if (s.fluffy) v += '<path d="M9 44 l-5 1 4 3 -4 3 6 0 M55 44 l5 1 -4 3 4 3 -6 0" fill="' + b + '" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>';
    v += '<ellipse cx="32" cy="47" rx="12" ry="8" fill="' + l + '"/>';
    if (s.ninja) v += '<path d="M8.5 27 Q32 21 55.5 27 L55 33 Q32 27 9 33 Z" fill="#e53935"/><path d="M54 29 l8 -3 -2 6 Z M54 31 l7 4 -6 2 Z" fill="#e53935"/><rect x="28" y="24.5" width="8" height="5" rx="1.2" fill="#cfd6e0"/>';
    v += '<ellipse cx="23" cy="38" rx="5" ry="5.6" fill="' + e + '"/><ellipse cx="41" cy="38" rx="5" ry="5.6" fill="' + e + '"/>' +
      '<ellipse cx="23" cy="38.5" rx="1.8" ry="4.2" fill="#111"/><ellipse cx="41" cy="38.5" rx="1.8" ry="4.2" fill="#111"/>' +
      '<circle cx="24.6" cy="36" r="1.3" fill="#fff"/><circle cx="42.6" cy="36" r="1.3" fill="#fff"/>' +
      '<path d="M29.5 44.5 h5 l-2.5 3 Z" fill="#ff7a9c" stroke="#d94f72" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M32 47.5 v2 M32 49.5 q-3 3 -5.5 1 M32 49.5 q3 3 5.5 1" stroke="' + line + '" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
      '<path d="M22 46 L4 43 M22 48.5 L4 50 M42 46 L60 43 M42 48.5 L60 50" stroke="' + line + '" stroke-width="1.1" stroke-linecap="round"/>';
    return v + '</svg>';
  }
  function renderShop() {
    $('shopCoins').textContent = save.coins;
    $('tabCats').classList.toggle('on', shopTab === 'cats'); $('tabUps').classList.toggle('on', shopTab === 'ups');
    var h = '';
    if (shopTab === 'cats') {
      Ent.SKINS.forEach(function (s) {
        var own = save.owned.indexOf(s.id) >= 0, sel = save.skin === s.id;
        h += '<button class="card' + (sel ? ' sel' : '') + (!own && save.coins < s.cost ? ' poor' : '') + '" data-cat="' + s.id + '">' + swatch(s) +
          '<b>' + s.name + '</b><small>' + (s.blurb || '') + '</small><em>' + (sel ? 'EQUIPPED' : own ? 'OWNED' : s.cost + ' COINS') + '</em></button>';
      });
    } else {
      [['magnet', 'MAGNET', 'Pulls coins to you'], ['shield', 'SHIELD', 'Blocks one crash'], ['sneakers', 'SUPER SNEAKERS', 'Jump higher']].forEach(function (u) {
        var k = u[0], L = upLevel(k), max = L >= UP_MAX, cost = upCost(k), pips = '';
        for (var i = 1; i <= UP_MAX; i++) pips += '<i class="' + (i <= L ? 'on' : '') + '"></i>';
        h += '<div class="urow"><div class="uinfo"><b>' + u[1] + ' <span>LV ' + L + '</span></b><small>' + u[2] + ' · ' + fmtS(upDur(k)) + (max ? '' : ' → ' + fmtS(upDur(k, L + 1))) + '</small><div class="pips">' + pips + '</div></div>' +
          '<button class="ubuy' + (!max && save.coins < cost ? ' poor' : '') + '" data-up="' + k + '"' + (max ? ' disabled' : '') + '>' + (max ? 'MAX' : cost + ' COINS') + '</button></div>';
      });
    }
    $('shopBody').innerHTML = h;
    Ent.applySkin(runner.cat, skinById(save.skin));
  }
  function openShop() { shopTab = 'cats'; showScreen('shop'); renderShop(); }
  $('shopBody').addEventListener('click', function (e) {
    var c = e.target.closest('[data-cat]'), u = e.target.closest('[data-up]');
    Sfx.init(); Sfx.resume();
    if (c) {
      var s = skinById(c.getAttribute('data-cat')), own = save.owned.indexOf(s.id) >= 0;
      if (!own) { if (save.coins < s.cost) { Sfx.deny(); toast('NOT ENOUGH COINS', true); return; } save.coins -= s.cost; save.owned.push(s.id); Sfx.buy(); }
      else Sfx.click();
      save.skin = s.id; persist(); renderShop(); refreshSkinUI();
    } else if (u) {
      var k = u.getAttribute('data-up'), cost = upCost(k);
      if (upLevel(k) >= UP_MAX) return;
      if (save.coins < cost) { Sfx.deny(); toast('NOT ENOUGH COINS', true); return; }
      save.coins -= cost; save.up[k]++; persist(); Sfx.buy(); renderShop(); refreshSkinUI();
    }
  });
  btn('btnShop', function () { Sfx.click(); openShop(); });
  btn('btnShopBack', function () { Sfx.click(); showScreen('start'); refreshSkinUI(); });
  btn('tabCats', function () { Sfx.click(); shopTab = 'cats'; renderShop(); });
  btn('tabUps', function () { Sfx.click(); shopTab = 'ups'; renderShop(); });
  btn('btnMissions', function () { Sfx.click(); refreshMissionUI(); showScreen('missions'); });
  btn('btnMissionsBack', function () { Sfx.click(); showScreen('start'); });
  btn('btnMeow', meowBlast);
  btn('btnAd', function () { Sfx.click(); watchAdToContinue(); });
  function refreshSoundBtns() {
    $('sndOn').style.display = save.muted ? 'none' : ''; $('sndOff').style.display = save.muted ? '' : 'none';
    $('hudSndOn').style.display = save.muted ? 'none' : ''; $('hudSndOff').style.display = save.muted ? '' : 'none';
    $('btnHudSound').classList.toggle('off', save.muted);
  }
  function toggleSound() { save.muted = !save.muted; Sfx.setMuted(save.muted); persist(); refreshSoundBtns(); if (!save.muted) Sfx.click(); }
  btn('btnSound', toggleSound);
  btn('btnHudSound', toggleSound);
  btn('btnRevive', function () {
    if (G.state !== 'over' || G.revived) return;
    if (save.coins < CONT_COST) { Sfx.deny(); toast('NEED ' + CONT_COST + ' COINS', true); return; }
    revive(false);
  });

  /* ---------- crash handling ---------- */
  function hitObstacle(o) {
    if (P.invuln > 0) return;
    G.hits++;
    particles.burst(o.mesh.position.x, 1, 0, o.hit.color, 18, 6, 3);
    o.dead = true;
    if (P.shield) {
      P.shield = false; P.shieldT = 0; P.invuln = 1.2; G.shake = 0.5; flash(false); Sfx.shieldBreak(); toast('SHIELD!', true); return;
    }
    if (G.dogTimer > 0) { gameOver(); return; }
    // stumble: dogs catch up for a few seconds
    G.stumbles++; P.stumbleT = 0.5; P.invuln = 1.4; G.dogTimer = 5.0; G.speedMul = 0.66; G.whisk = 0; G.whiskT = 0; G.shake = 0.8; G.bubbleT = 0.5; G.barkDog = 0; dogs[0].barkT = dogs[1].barkT = 0.5; G.barkT = 0.95;
    flash(true); Sfx.crash(); Sfx.meow(false); Sfx.bark(true); buzz(80); toast('OUCH! DOGS!', true); runner.react.hurtT = 1.0; runner.react.meowT = 0.5;
  }

  /* ---------- update ---------- */
  var tmpV = new T.Vector3(), auraCol = new T.Color(), tmpCol = new T.Color();
  function baseSpeed() { return 16 + 25 * (1 - Math.exp(-G.dist / 1700)); }   // 16 m/s at the start, ~41 m/s after a few minutes

  function updatePlaying(dt) {
    G.t += dt;
    G.speedMul += (1 - G.speedMul) * Math.min(1, dt * 0.45);
    G.speed = baseSpeed() * G.speedMul;
    var step = G.speed * dt; G.dist += step;
    G.mult = Math.min(5, 1 + Math.floor(G.dist / 500));
    G.score += step * sm() * 0.6;

    // player vertical
    var wasGrounded = P.grounded;
    if (!P.grounded) {
      P.vy -= GRAV * dt; P.y += P.vy * dt;
      if (P.y <= 0) { P.y = 0; P.vy = 0; P.grounded = true; Sfx.land(); particles.burst(P.x, 0.1, 0, 0xd9cdb5, 8, 2.5, 1); if (P.wantSlide) { P.wantSlide = false; P.slideT = SLIDE_T; Sfx.slide(); } }
    }
    if (P.slideT > 0) P.slideT -= dt;
    P.x += (lx(P.lane) - P.x) * Math.min(1, dt * 14);
    if (P.invuln > 0) P.invuln -= dt;
    if (P.stumbleT > 0) P.stumbleT -= dt;
    if (P.magnet > 0) P.magnet -= dt;
    if (P.sneakers > 0) P.sneakers -= dt;
    if (P.shield && (P.shieldT -= dt) <= 0) { P.shield = false; Sfx.shieldBreak(); toast('SHIELD GONE', true); }

    // spawner
    G.spawnGap -= step; if (G.spawnGap <= 0) spawnPattern();

    // move world entities
    var i, o, p;
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; o.pz = o.mesh.position.z; o.mesh.position.z += step + (o.vz || 0) * dt; }
    var ph = P.slideT > 0 ? 0.7 : 1.7, y0 = P.y, y1 = P.y + ph;
    for (i = 0; i < obstacles.length; i++) {
      o = obstacles[i]; if (o.dead) continue;
      var oz = o.mesh.position.z, h = o.hit, lim = h.halfD + 0.32, opz = o.pz == null ? oz : o.pz, ext = G.speed * 0.1;
      var lo = Math.min(oz, opz), hi = Math.max(oz, opz);
      if (hi < -(lim + ext) || lo > lim) continue;                              // not near the runner yet (or already behind)
      var gapX = Math.abs(P.x - o.x) - (h.halfW + 0.3), blocksY = !(y1 <= h.y0 + 0.05 || y0 >= h.y1 - 0.15);
      if (!blocksY) continue;
      if (gapX <= 0 && hi >= -lim) { hitObstacle(o); o.minGap = 99; continue; }   // swept test: fast obstacles can't tunnel through the runner
      if (o.minGap == null || o.minGap < 90) o.minGap = Math.min(o.minGap == null ? 9 : o.minGap, gapX);   // dodged: how late (the last ~0.1 s count)
    }
    // WHISKER: squeezed past an obstacle by less than a cat's whisker (late lane change) = bonus + combo
    for (i = 0; i < obstacles.length; i++) {
      o = obstacles[i];
      if (!o.dead && !o.scored && o.minGap != null && o.mesh.position.z > o.hit.halfD + 0.4) { o.scored = true; if (o.minGap < 0.8) whisker(o); }
    }
    if (G.whiskT > 0) { G.whiskT -= dt; if (G.whiskT <= 0) G.whisk = 0; }
    obstacles = obstacles.filter(function (ob) { if (ob.dead || ob.mesh.position.z > 18) { scene.remove(ob.mesh); return false; } return true; });

    // pickups
    var magnet = P.magnet > 0;
    for (i = 0; i < pickups.length; i++) {
      p = pickups[i]; p.spin += dt * 4;
      if (magnet && (p.kind === 'coin' || p.kind === 'tuna') && p.z > -8 && p.z < 2 && Math.abs(p.x - P.x) < 3.3) p.mag = true;   // only coins that are nearly in reach
      // Super Sneakers: coins under (and just ahead of) the jumping player get pulled up to him
      if (P.sneakers > 0 && !P.grounded && (p.kind === 'coin' || p.kind === 'tuna') && p.z > -7 && p.z < 1.5 && Math.abs(p.x - P.x) < 1.4 && p.y < P.y + 0.6) p.mag = true;
      if (p.mag) {
        var k = Math.min(1, dt * 9);
        p.x += (P.x - p.x) * k; p.y += (P.y + 0.9 - p.y) * k; p.z += (0 - p.z) * k + step * 0.2;
      } else p.z += step;
      p.obj.position.set(p.x, p.kind === 'coin' || p.kind === 'tuna' ? p.y : p.y + Math.sin(G.t * 3 + p.spin) * 0.12, p.z);
      if (p.kind === 'coin' || p.kind === 'tuna') p.obj.rotation.y = p.spin;
      else { p.inner.rotation.y = p.spin; var near = Math.max(0, Math.min(1, (p.z + 62) / 22)), gp = (2.4 + Math.sin(G.t * 6 + p.spin) * 0.35) * near; p.glow.scale.set(gp + 0.001, gp + 0.001, 1); p.glow.visible = near > 0.02; var rp = 1 + ((G.t * 1.5 + p.spin) % 1) * 0.6; p.ring.scale.set(rp, rp, rp); p.ring.material.opacity = 0.75 * (1 - (rp - 1) / 0.6); }
      if (!p.taken && Math.abs(p.z) < 0.95 && Math.abs(p.x - P.x) < 0.95 && p.y > y0 - 0.35 && p.y < y1 + 0.3) collect(p);
    }
    pickups = pickups.filter(function (pk) { if (pk.taken || pk.z > 16) { releasePickup(pk); return false; } return true; });

    // dogs
    if (G.dogTimer > 0) G.dogTimer -= dt;

  }

  function whisker(o) {
    G.whisk++; G.whiskT = 4; G.whiskBest = Math.max(G.whiskBest, G.whisk);
    G.score += 40 * G.whisk * sm(); missionEvent('near', 1);
    Sfx.whisker(G.whisk); buzz(15); G.shake = Math.max(G.shake, 0.12);
    particles.burst(P.x + (o.x > P.x ? 0.55 : -0.55), P.y + 0.9, 0, 0xfff3b0, 10, 5, 1.5);
    toast(G.whisk > 1 ? 'WHISKER x' + G.whisk + '!' : 'WHISKER!', true);
  }
  function coinMul() { return G.whisk >= 6 ? 3 : G.whisk >= 3 ? 2 : 1; }

  function collect(p) {
    p.taken = true;
    if (p.kind === 'coin' || p.kind === 'tuna') {
      var v = (p.kind === 'tuna' ? 5 : 1) * coinMul();
      G.runCoins += v; G.score += 10 * v * sm(); missionEvent('coins', G.runCoins);
      G.meowCoins += v; while (G.meowCoins >= 25 && G.meow < 3) { G.meowCoins -= 25; G.meow++; toast('MEOW READY!', true); } if (G.meow >= 3) G.meowCoins = 0;
      Sfx.coin(); particles.burst(p.x, p.y, p.z, p.kind === 'tuna' ? 0x6fc3ff : 0xffd54a, 5, 3.5, 1);
    } else {
      Sfx.power(); buzz(25); particles.burst(p.x, p.y, p.z, p.kind === 'magnet' ? 0xff5d8f : p.kind === 'sneakers' ? 0x3aa0ff : 0x4de3d1, 24, 6, 2);
      missionEvent('power', 1);
      if (p.kind === 'magnet') { P.magnetMax = P.magnet = upDur('magnet'); toast('MAGNET!'); }
      else if (p.kind === 'sneakers') { P.sneakersMax = P.sneakers = upDur('sneakers'); toast('SUPER SNEAKERS!'); }
      else { P.shield = true; P.shieldMax = P.shieldT = upDur('shield'); toast('SHIELD!'); }
    }
  }

  /* ---------- visuals ---------- */
  var introLook = new T.Vector3(), camPos = new T.Vector3(), camLook = new T.Vector3(), menuPos = new T.Vector3(), menuLook = new T.Vector3(), gamePos = new T.Vector3(), gameLook = new T.Vector3();
  function layoutCamera(dt) {
    var aspect = camera.aspect, tanV = Math.tan(G.baseFov * Math.PI / 360);
    var dist = Math.max(7.6, Math.min(13, 4.0 / (tanV * aspect)));   // closer chase camera: the runner reads bigger on phones
    // while the dogs are chasing right behind the runner, lift the camera and pull it in a little so the
    // dogs sit low in the frame and never cover the runner or the obstacles ahead
    var dogNear = (G.state === 'playing' || G.state === 'paused' || G.state === 'dying') ? Math.max(0, Math.min(1, (12 - G.dogZ) / 8)) : 0;
    G.camDog = (G.camDog || 0) + (dogNear - (G.camDog || 0)) * Math.min(1, dt * 2.5);
    var cd = G.camDog * (aspect >= 1 ? 0.45 : 1);   // wide screens have room: keep the dogs in frame so their snarl shows
    gamePos.set(P.x * 0.45, 1.3 + dist * 0.45 + cd * 1.5, dist * 0.92 + 0.5 - cd * dist * 0.16);
    gameLook.set(P.x * 0.3, 1.0 + cd * 0.15, -9.5 - (aspect < 1 ? 2 : 0) - cd * 2.5);
    var portrait = aspect < 1;
    menuPos.set(portrait ? 2.2 : 3.2, 2.3, portrait ? 5.6 : 6.4);
    menuLook.set(portrait ? 0.15 : 1.5, portrait ? 0.35 : 1.0, 0);
    menuPos.x += Math.sin(G.t * 0.5) * 0.35; menuPos.y += Math.sin(G.t * 0.37) * 0.07;   // slow hero-shot sway on the menu
    var target = (G.state === 'menu') ? 0 : 1;
    G.camBlend += (target - G.camBlend) * Math.min(1, dt * 3.2);
    var b = G.camBlend; b = b * b * (3 - 2 * b);
    camPos.lerpVectors(menuPos, gamePos, b); camLook.lerpVectors(menuLook, gameLook, b);
    if (G.state === 'story') {
      var sk = smooth01((SC.t - 0.9) / 1.5), spor = aspect < 1;
      tmpV.set(spor ? 1.0 : 1.8, spor ? 2.2 : 2.0, spor ? -3.0 : -2.8).lerp(introLook.set(spor ? 1.5 : 2.3, 1.75, spor ? -2.4 : -2.2), sk);
      var sl = new T.Vector3(spor ? 0.4 : 0.3, 0.5, spor ? 4.0 : 3.8).lerp(new T.Vector3(0.1, 0.9, 2.2), sk);
      var se = smooth01(SC.t / 0.4);
      camPos.lerpVectors(IN.from, tmpV, se); camLook.lerpVectors(IN.fromLook, sl, se);
      G.camBlend = 1; b = 1;
    } else if (G.state === 'intro') {
      // front three-quarter shot of the runner, then a swing around his right side to the chase camera
      var it = IN.t, sw = smooth01((it - 1.3) / 1.15), por = aspect < 1;
      var fx = por ? 1.2 : 2.4, fz = por ? -6.0 : -5.0, fy = por ? 1.8 : 1.7;
      var a0 = Math.atan2(fx, fz) - it * 0.06, r0 = Math.hypot(fx, fz) - it * 0.25, a1 = Math.atan2(gamePos.x, gamePos.z), r1 = Math.hypot(gamePos.x, gamePos.z);
      var ang = a0 + (a1 - a0) * sw, rad = r0 + (r1 - r0) * sw * sw, hy = fy + (gamePos.y - fy) * sw;
      tmpV.set(Math.min(2.9, Math.sin(ang) * rad), hy + Math.sin(sw * Math.PI) * 1.2, Math.cos(ang) * rad);   // stay between the buildings
      introLook.set(por ? -0.25 : 0, 1.15, por ? 1.6 : 1.0).lerp(gameLook, sw * sw);
      var e = smooth01((it - IN.t0) / 0.45);             // ease in from wherever the camera was
      camPos.lerpVectors(IN.from, tmpV, e); camLook.lerpVectors(IN.fromLook, introLook, e);
      G.camBlend = 1; b = 1;
    }

    if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 2.2); var s = G.shake * 0.35; camPos.x += (Math.random() - 0.5) * s; camPos.y += (Math.random() - 0.5) * s; camPos.z += (Math.random() - 0.5) * s * 0.6; }
    camera.position.copy(camPos); camera.lookAt(camLook);
    // subtle roll towards the lane we are moving into
    var laneD = lx(P.lane) - P.x;
    G.roll += (laneD * -0.03 - G.roll) * Math.min(1, dt * 10);
    camera.rotation.z += G.roll * b;
    // dynamic FOV: widens as the run gets faster (and a bit more with Super Sneakers)
    var sp01 = G.state === 'playing' ? Math.max(0, Math.min(1, (G.speed - 14) / 18)) : 0;
    var fovT = G.baseFov + (sp01 * 9 + (P.sneakers > 0 && G.state === 'playing' ? 3 : 0)) * b;
    G.fov += (fovT - G.fov) * Math.min(1, dt * 3);
    if (Math.abs(camera.fov - G.fov) > 0.01) { camera.fov = G.fov; camera.updateProjectionMatrix(); }
    sky.position.copy(camera.position);
  }

  function updateVisuals(dt) {
    var mode = 'run', playing = G.state === 'playing' || G.state === 'paused' || G.state === 'ad';
    if (G.state === 'intro') mode = IN.t < 1.4 ? 'stand' : 'run';
    else if (G.state === 'story') mode = 'stand';
    else if (G.state === 'dying' || G.state === 'over') mode = 'dead';
    else if (G.state === 'menu') mode = 'idle';
    else if (P.slideT > 0 && P.grounded) mode = 'slide';
    else if (!P.grounded) mode = 'jump';
    var t = performance.now() / 1000, R = runner.react;
    // cat reactions (smoothed so the cat pops and settles instead of snapping)
    R.meowT = Math.max(0, (R.meowT || 0) - dt); R.hurtT = Math.max(0, (R.hurtT || 0) - dt);
    var jT = (mode === 'jump') ? 1 : 0, mT = R.meowT > 0 ? 1 : 0, hT = R.hurtT > 0 ? 1 : 0;
    R.jump += (jT - R.jump) * Math.min(1, dt * (jT ? 14 : 7)); R.meow += (mT - R.meow) * Math.min(1, dt * 12); R.hurt += (hT - R.hurt) * Math.min(1, dt * 10);
    Ent.animRunner(runner, t, mode, G.speed);
    if (G.state === 'intro') poseIntro(t); else if (G.state === 'story') poseStory();
    if (runner.stepped && G.state === 'playing' && P.grounded) {
      var fx = P.x + (runner._step % 2 ? 0.16 : -0.16);
      dust.burst(fx, 0.08, 0.25, 0xcdbfa6, 2 + (G.speed > 24 ? 1 : 0), 1.1, 1.0);
    }
    if (G.state === 'playing' && P.slideT > 0 && P.grounded && Math.random() < 0.7) dust.burst(P.x, 0.08, -0.3, 0xcdbfa6, 1, 1.6, 0.8);
    runner.root.position.set(P.x, P.y, 0);
    runner.root.rotation.z = (lx(P.lane) - P.x) * -0.12;
    runner.root.rotation.y = (lx(P.lane) - P.x) * -0.18;
    if (G.state === 'menu') { runner.root.rotation.y = Math.sin(t * 0.8) * 0.25; }
    if (G.state === 'intro') runner.root.rotation.set(0, IN.spin ? Math.PI * (1 - smooth01((IN.t - IN.t0) / 0.32)) : 0, 0);
    else if (G.state === 'story') runner.root.rotation.set(0, Math.PI, 0);
    // blink while invulnerable
    runner.root.visible = !(P.invuln > 0 && G.state === 'playing' && Math.floor(t * 14) % 2 === 0);
    runner.blob.position.set(P.x, 0.03, 0); var bs = Math.max(0.4, 1 - P.y * 0.18); runner.blob.scale.set(bs, bs, bs); runner.blob.material.opacity = 0.35 * bs;
    runner.blob.visible = runner.root.visible || G.state !== 'playing';
    if (G.shockT > 0) { G.shockT -= dt; var sk2 = 1 - G.shockT / 0.7; shockRing.visible = true; shockRing.position.set(P.x, 0.5, 0); shockRing.scale.setScalar(1 + sk2 * 22); shockRing.material.opacity = 0.85 * (1 - sk2); } else shockRing.visible = false;
    // power-up visuals: shield bubble, magnet ring and a coloured glowing aura for every active power-up
    runner.shield.visible = P.shield; if (P.shield) { var sp = 1 + Math.sin(t * 6) * 0.04; runner.shield.scale.set(sp, sp, sp); runner.shield.material.opacity = 0.18 + Math.sin(t * 4) * 0.05; }
    runner.ring.visible = P.magnet > 0;
    if (P.magnet > 0) { runner.ring.scale.setScalar(1 + (t * 1.2 % 1) * 0.2); runner.ring.material.opacity = 0.8 - (t * 1.2 % 1) * 0.7; }
    var act = [];
    if (P.magnet > 0) act.push(Ent.POWER_COL.magnet); if (P.sneakers > 0) act.push(Ent.POWER_COL.sneakers); if (P.shield) act.push(Ent.POWER_COL.shield);
    var auraOn = act.length > 0 && G.state !== 'menu';
    runner.aura.visible = runner.groundGlow.visible = auraOn;
    if (auraOn) {
      // cycle through the active colours so stacked power-ups are all visible
      var ci = Math.floor(t * 1.5) % act.length, cn = (ci + 1) % act.length, cf = (t * 1.5) % 1;
      auraCol.setHex(act[ci]).lerp(tmpCol.setHex(act[cn]), act.length > 1 ? cf : 0);
      runner.aura.material.color.copy(auraCol); runner.groundGlow.material.color.copy(auraCol);
      var ap = 1 + Math.sin(t * 7) * 0.07; runner.aura.scale.set(3.0 * ap, 3.5 * ap, 1);
      runner.aura.material.opacity = 0.5 + Math.sin(t * 7) * 0.12;
      runner.aura.position.y = 1.05 + (P.slideT > 0 ? -0.45 : 0);
      runner.groundGlow.position.set(P.x, 0.05, 0); var gs = (1 + Math.sin(t * 5) * 0.1) * Math.max(0.5, 1 - P.y * 0.15); runner.groundGlow.scale.set(gs, gs, gs);
    }
    var hi = P.sneakers > 0; runner.shoeMat.color.setHex(hi ? 0x6fd0ff : 0xff4d5a); runner.shoeMat.emissive.setHex(hi ? 0x1c6aa8 : 0x000000);
    if (hi && playing && Math.random() < 0.6) particles.burst(P.x + (Math.random() - 0.5) * 0.4, P.y + 0.1, 0.25, 0x5fc8ff, 1, 1.5, 0.5);
    if (P.magnet > 0 && playing && Math.random() < 0.3) particles.burst(P.x + (Math.random() - 0.5) * 2, P.y + 0.9 + (Math.random() - 0.5) * 2, 0, 0xff7aa8, 1, 0.5, 0.2);
    if (P.shield && playing && Math.random() < 0.15) particles.burst(P.x + (Math.random() - 0.5) * 2, P.y + 0.4 + Math.random() * 1.6, 0, 0x4de3d1, 1, 0.4, 0.4);

    // dogs
    var dogActive = (G.state === 'intro' || G.state === 'playing' || G.state === 'dying' || G.state === 'over' || G.state === 'paused' || G.state === 'ad');
    var closeNow = G.dogTimer > 0, lungeK = (closeNow && G.state === 'playing') ? Math.pow(Math.max(0, Math.sin(t * 4.2)), 3) : 0, tz = closeNow ? (G.state === 'dying' || G.state === 'over' ? 0.15 : (camera.aspect < 1 ? 2.9 : 1.9) - lungeK * 0.9) : 16;
    if (G.state !== 'intro') G.dogZ += (tz - G.dogZ) * Math.min(1, dt * (closeNow ? 5 : 1.6));
    dogs.forEach(function (d, i) {
      d.root.visible = dogActive && G.dogZ < 13;
      var caught = G.state === 'dying' || G.state === 'over';
      var dx = caught ? P.x + (i ? 0.62 : -0.62) : P.x * 0.7 + (i ? 0.95 : -0.95) * (G.state === 'intro' ? 1.0 + 0.5 * (1 - smooth01((IN.t - 1.4) / 0.6)) : 1);
      d.root.position.x += (dx - d.root.position.x) * Math.min(1, dt * 6);
      d.root.position.z = G.dogZ + (i ? (caught ? 0.45 : 0.7) : 0);
      d.bite = caught ? 1 : 0;
      if (caught) d.root.position.y = Math.abs(Math.sin(t * 9 + i * 1.9)) * 0.14;
      if (d.barkT > 0) d.barkT -= dt;
      var bTarget = (d.barkT > 0 || G.state === 'dying' || G.state === 'over') ? 1 : 0;
      d.bark += (bTarget - d.bark) * Math.min(1, dt * (bTarget ? 22 : 8));
      d.lunge = lungeK * (i ? 0.7 : 1);
      Ent.animDog(d, (G.state === 'intro' && IN.t < 1.4) ? t * 0.3 : t, i);   // slow sneaking gait in the intro
    });
    if (G.state === 'playing' && closeNow) {
      G.barkT -= dt;
      if (G.barkT <= 0) { G.barkT = 0.75 + Math.random() * 0.4; Sfx.barkOne(); if (Math.random() < 0.4) Sfx.growl(); G.shake = Math.max(G.shake, 0.16); G.bubbleT = 0.45; G.barkDog = 1 - (G.barkDog || 0); dogs[G.barkDog].barkT = 0.4; }
    }
    [[sayBoy, -0.7, 2.7], [sayCat, 0.75, 2.45]].forEach(function (b) {
      var o = b[0]; if (o.t > 0) { o.t -= dt; var u = 1 - o.t / o.life; o.sprite.visible = true; o.sprite.position.set(P.x + b[1], b[2] + u * 0.5, 0.4); var sc = 0.85 + Math.min(0.3, u * 2.2); o.sprite.scale.set(2.6 * sc, 1.14 * sc, 1); } else o.sprite.visible = false;
    });
    if (G.bubbleT > 0) { G.bubbleT -= dt; bubble.visible = true; var bd = dogs[G.barkDog = (G.barkDog || 0)]; bubble.position.set(bd.root.position.x + (G.barkDog ? 0.9 : -0.9), 2.0 + (0.45 - G.bubbleT) * 0.8, bd.root.position.z); var bs2 = 0.8 + Math.min(0.3, (0.45 - G.bubbleT) * 2); bubble.scale.set(1.5 * bs2, 0.75 * bs2, 1); } else bubble.visible = false;
  }

  function updateHud() {
    setText('score', String(Math.floor(G.score)));
    setText('mult', 'x' + sm());
    var wk = G.whisk > 0 && G.state === 'playing';
    setText('whisk', wk ? 'WHISKER x' + G.whisk + (coinMul() > 1 ? '  COINS x' + coinMul() : '') : '');
    $('whisk').style.opacity = wk ? String(Math.min(1, G.whiskT / 1.2)) : '0';
    setText('coinCount', String(G.runCoins));
    var m = $('pw-magnet'), s = $('pw-sneakers'), sh = $('pw-shield');
    m.classList.toggle('on', P.magnet > 0); s.classList.toggle('on', P.sneakers > 0); sh.classList.toggle('on', P.shield);
    if (P.magnet > 0) m.querySelector('i').style.width = (P.magnet / P.magnetMax * 100) + '%';
    if (P.sneakers > 0) s.querySelector('i').style.width = (P.sneakers / P.sneakersMax * 100) + '%';
    if (P.shield) sh.querySelector('i').style.width = (Math.max(0, P.shieldT) / P.shieldMax * 100) + '%';
    setText('meowN', String(G.meow)); $('btnMeow').classList.toggle('ready', G.meow > 0);
    if (missionDirty) { missionDirty = false; refreshMissionUI(); }
    if (G.state === 'playing') missionEvent('score', Math.floor(G.score));
    $('speedfx').style.opacity = Math.max(0, Math.min(1, (G.speed - 20) / 14));
  }

  /* ---------- main loop ---------- */
  function resize() {
    var w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    G.prMax = Math.min(window.devicePixelRatio || 1, 2); G.pr = Math.min(G.pr || G.prMax, G.prMax);
    renderer.setPixelRatio(G.pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; G.baseFov = w / h < 1 ? 62 : 58; G.fov = G.fov || G.baseFov; camera.fov = G.fov; camera.updateProjectionMatrix();
  }
  var rzT = 0; function resizeSoon() { resize(); clearTimeout(rzT); rzT = setTimeout(resize, 250); }   // iOS reports the final size a moment after rotating
  window.addEventListener('resize', resizeSoon); window.addEventListener('orientationchange', resizeSoon);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeSoon);
  resize();

  function step(dt) {
    var menuSpeed = 8;
    if (G.state === 'playing') updatePlaying(dt);
    else if (G.state === 'intro') updateIntro(dt);
    else if (G.state === 'story') updateStory(dt);
    else if (G.state === 'dying') {
      G.deadT += dt; G.speed = Math.max(0, G.speed - 40 * dt); P.x += (lx(P.lane) - P.x) * Math.min(1, dt * 10);
      updateCaught(dt);
      if (G.deadT > 2.8) showOver();
    } else if (G.state === 'menu') G.speed = menuSpeed;
    else if (G.state === 'paused' || G.state === 'ad' || G.state === 'over') G.speed = 0;
    if (G.state === 'menu') { G.t += dt; }
    var ws = (G.state === 'playing' || G.state === 'intro' || G.state === 'menu' || G.state === 'dying') ? G.speed : 0;
    world.update(dt, ws);
    if (G.state === 'menu') G.dogTimer = 0;
    particles.update(dt, ws); dust.update(dt, ws);
    lines.update(dt, G.speed, G.state === 'playing' ? Math.max(0, Math.min(0.5, (G.speed - 20) / 14 * 0.5)) : 0);
    updateVisuals(dt);
    if (G.state === 'story') storyBubble();
    layoutCamera(dt);
    if (G.state === 'playing' || G.state === 'paused') updateHud();
  }
  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var raw = (now - last) / 1000; last = now;
    var dt = Math.min(0.05, raw);
    if (!G.manual) {
      // adaptive resolution: drop pixel ratio when frames run long, bring it back when there is headroom
      G.ft = (G.ft || 0.016) * 0.92 + Math.min(raw, 0.1) * 0.08; G.adT = (G.adT || 0) + raw;
      if (G.adT > 1.2) {
        G.adT = 0;
        if (G.ft > 0.024 && G.pr > 0.8) { G.pr = Math.max(0.8, G.pr - 0.2); renderer.setPixelRatio(G.pr); renderer.setSize(window.innerWidth, window.innerHeight, false); }
        else if (G.ft < 0.0185 && G.pr < G.prMax) { G.pr = Math.min(G.prMax, G.pr + 0.1); renderer.setPixelRatio(G.pr); renderer.setSize(window.innerWidth, window.innerHeight, false); }
      }
      step(dt);
    }
    sky.material.uniforms.time.value += dt;
    renderer.render(scene, camera);
  }

  goMenu();
  Sfx.setMuted(save.muted); Music.setMuted(!save.music); refreshMusicBtn(); refreshSoundBtns();
  Sfx.preload('sfx/sounds.mp3', 4);
  requestAnimationFrame(frame);

  /* test / debug hook */
  window.__cd = {
    G: G, P: P, SC: SC, runner: runner, save: save, act: act, step: step, startRun: startRun, goMenu: goMenu,
    obstacles: function () { return obstacles; }, pickups: function () { return pickups; },
    stepN: function (n, dt) { for (var i = 0; i < n; i++) step(dt || 1 / 60); renderer.render(scene, camera); },
    render: function () { renderer.render(scene, camera); },
    spawn: function (type, lane, z) { return addObs(type, lane, z); },
    coin: function (lane, y, z) { return newPickup('coin', lx(lane), y, z); },
    power: function (k, lane, z) { return newPickup(k, lx(lane), 1.1, z); },
    skipIntro: skipIntro, IN: IN, info: renderer.info, clear: clearEntities, revive: revive, gameOver: gameOver, showOver: showOver
  };
})();
