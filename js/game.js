/* Cat Dash: Street Escape - game.js : state machine, input, spawner, collisions, HUD. */
(async function () {
  'use strict';
  var nap = function (p) { if (window.__sp) window.__sp(p); return new Promise(function (r) { setTimeout(r, 40); }); };   // let the loading screen draw between the heavy steps
  var T = THREE, Ent = window.Ent, Sfx = window.Sfx, Music = window.Music;
  /* The sun and sky on the plain surfaces are worked out per corner instead of per dot of the screen: the street looks the same, and a mid-range phone draws it clearly faster. */
  (function () {
    var L = T.ShaderLib.lambert, V = L.vertexShader, F = L.fragmentShader, cut = /#include <lights_lambert_fragment>\s*#include <lights_fragment_begin>\s*#include <lights_fragment_maps>\s*#include <lights_fragment_end>/;
    if (!cut.test(F) || V.indexOf('#include <fog_vertex>') < 0) return;
    L.vertexShader = V.replace('#include <common>', '#include <common>\n#include <lights_pars_begin>\n#ifndef FLAT_SHADED\nvarying vec3 vLitF;\n#ifdef DOUBLE_SIDED\nvarying vec3 vLitB;\n#endif\nvec3 litBy(vec3 n) {\n vec3 c = ambientLightColor;\n' +
      '#if NUM_HEMI_LIGHTS > 0\n#pragma unroll_loop_start\nfor ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) { c += getHemisphereLightIrradiance( hemisphereLights[ i ], n ); }\n#pragma unroll_loop_end\n#endif\n' +
      '#if NUM_DIR_LIGHTS > 0\n#pragma unroll_loop_start\nfor ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {\nc += max( dot( n, directionalLights[ i ].direction ), 0.0 ) * directionalLights[ i ].color;\n}\n#pragma unroll_loop_end\n#endif\n return c;\n}\n#endif')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifndef FLAT_SHADED\n vec3 litN = normalize( transformedNormal );\n vLitF = litBy( litN );\n#ifdef DOUBLE_SIDED\n vLitB = litBy( - litN );\n#endif\n#endif');
    L.fragmentShader = F.replace('#include <common>', '#include <common>\n#ifndef FLAT_SHADED\nvarying vec3 vLitF;\n#ifdef DOUBLE_SIDED\nvarying vec3 vLitB;\n#endif\n#endif')
      .replace(cut, function (all) { return '#ifdef FLAT_SHADED\n' + all + '\n#else\n#ifdef DOUBLE_SIDED\n vec3 litC = faceDirection > 0.0 ? vLitF : vLitB;\n#else\n vec3 litC = vLitF;\n#endif\n reflectedLight.directDiffuse += litC * BRDF_Lambert( diffuseColor.rgb );\n#endif'; });
  })();
  var LANE = Ent.LANE, SPAWN_Z = -95, GRAV = 31, JUMP_V = 12.6, JUMP_V_HI = 18.6;   // an easy, floating jump: 0.81 s in the air, 2.55 m high.   // Super Sneakers: a really high jump (about 5.5 m, over cars and trucks)
 
  var SLIDE_T = 0.7;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- save data ---------- */
  var SAVE_KEY = 'catdash.v1';
  var save = { high: 0, coins: 0, owned: ['tabby'], skin: 'tabby', runner: 'kid', ownedRunners: ['kid'], muted: false, music: true, up: { magnet: 0, shield: 0, sneakers: 0, meow: 0, hover: 0, dbl: 0 }, upV: 2, pm: 1, missions: null, missionSets: 0, board: [], nick: '', dev: '' };
  var rawSave = null;
  try { var raw = localStorage.getItem(SAVE_KEY); if (raw) { rawSave = JSON.parse(raw); if (rawSave && typeof rawSave === 'object' && !Array.isArray(rawSave)) save = Object.assign(save, rawSave); else rawSave = null; } } catch (e) { rawSave = null; }
  // migrate older saves: new default cat, upgrade levels, permanent score multiplier
  if (save.lang !== 'en' && save.lang !== 'ar') save.lang = rawSave ? 'ar' : window.__lang || 'ar';      // first visit: the phone's language (i18n.js); English and Arabic on the toggle
  if (!Array.isArray(save.owned)) save.owned = ['tabby'];
  if (save.owned.indexOf('tabby') < 0) save.owned.push('tabby');
  if (!Array.isArray(save.ownedRunners)) save.ownedRunners = ['kid'];
  if (save.ownedRunners.indexOf('kid') < 0) save.ownedRunners.push('kid');
  // upgrades are now levels 0-5 (0 = not upgraded); older saves stored 1-5 with 1 = base
  var oldUp = (rawSave && rawSave.upV !== 2 && rawSave.up) || null;
  save.up = Object.assign({ magnet: 0, shield: 0, sneakers: 0, meow: 0, hover: 0, dbl: 0 }, save.up || {});
  if (oldUp) { ['magnet', 'shield', 'sneakers'].forEach(function (k) { save.up[k] = (Math.floor(oldUp[k]) || 1) - 1; }); save.up.meow = 0; }
  save.upV = 2;
  ['magnet', 'shield', 'sneakers', 'meow', 'hover', 'dbl'].forEach(function (k) { save.up[k] = Math.max(0, Math.min(5, Math.floor(save.up[k]) || 0)); });
  save.pm = Math.max(1, Math.min(10, Math.floor(save.pm) || 1));
  save.coins = Math.max(0, Math.floor(+save.coins) || 0); save.high = Math.max(0, Math.floor(+save.high) || 0); save.highCoins = Math.max(0, Math.floor(+save.highCoins) || 0);   // a damaged save never shows NaN or negative coins
  ['volM', 'volF'].forEach(function (k) { save[k] = typeof save[k] === 'number' && save[k] >= 0 && save[k] <= 100 ? Math.round(save[k]) : 70; }); save.vib = save.vib !== false; save.fxOff = !!save.fxOff;
  if (!save.heroRuns || typeof save.heroRuns !== 'object' || Array.isArray(save.heroRuns)) save.heroRuns = {};
  if (!Array.isArray(save.missions)) save.missions = null;
  if (!Array.isArray(save.boardC)) save.boardC = []; save.boardC = save.boardC.filter(function (e) { return e && +e.s > 0; }).slice(0, 10).map(function (e) { return { n: String(e.n || '').slice(0, 30), s: Math.floor(+e.s), d: Math.floor(+e.d) || 0, st: Math.max(0, Math.floor(+e.st) || 0), t: +e.t || 0 }; }); save.nick = typeof save.nick === 'string' ? save.nick.slice(0, 30) : ''; save.dev = typeof save.dev === 'string' && /^[a-z0-9]{16,32}$/.test(save.dev) ? save.dev : '';
  /* daily gift: g.n = days taken in this round of seven, g.last = the local day of the last one. photo album: the places reached so far */
  save.gift = save.gift && typeof save.gift === 'object' ? { n: Math.max(0, Math.min(7, Math.floor(+save.gift.n) || 0)), last: /^\d{4}-\d\d-\d\d$/.test(save.gift.last) ? save.gift.last : '' } : { n: 0, last: '' };
  if (!Array.isArray(save.album)) { save.album = []; var far = save.boardC.reduce(function (m, e) { return Math.max(m, e.st > 14 ? 0 : e.st); }, -1); for (var ai = 0; ai <= far && ai < 15; ai++) save.album.push(ai); }   // players from before the album keep the places they had already reached
  save.album = save.album.filter(function (v, i, a) { return v === Math.floor(v) && v >= 0 && v < Ent.STAGE_NAMES.length && a.indexOf(v) === i; });
  if (!save.albumPaid && !save.albumOwed) { var a15 = 0; save.album.forEach(function (v) { if (v < 15) a15++; }); if (a15 === 15 && save.album.length === 15) save.albumOwed = true; }      // had found every place before the eight new ones came: the prize stays theirs to take
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  /* ---------- renderer / scene ---------- */
  var canvas = $('view'), CLK = performance.now() / 1000;
  T.ShaderChunk.colorspace_fragment += '\n { float lumA = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)); gl_FragColor.rgb = clamp(mix(vec3(lumA), gl_FragColor.rgb, 1.2) * 1.05 - 0.028, 0.0, 1.0); }';   // richer, deeper colours everywhere
  /* hidden things cost nothing: while the scene is being drawn, branches that are not on show (or are resting, see the far pavements)
     are skipped when positions are worked out, and are brought up to date the moment they appear */
  (function () {
    var base = T.Object3D.prototype.updateMatrixWorld, drawing = false;
    T.Object3D.prototype.updateMatrixWorld = function (force) {
      if (drawing && (!this.visible || this.resting)) { this.staleM = true; return; }
      if (this.staleM) { this.staleM = false; force = true; }
      base.call(this, force);
    };
    T.Scene.prototype.updateMatrixWorld = function (force) { drawing = true; try { base.call(this, force); } finally { drawing = false; } };
  })();
  var renderer;
  try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false }); }      // a phone that is short of room can refuse the first request and accept a lighter one
  // Very old phones only have the first WebGL. three.js reads the joints of a body with a WebGL2-only call there, so
  // the hero, the dogs and the cats were not drawn at all. On those phones every body keeps its joints in one 32x32 picture read the old way.
  if (!renderer.capabilities.isWebGL2) {
    T.Material.prototype.extensions = { derivatives: true };      // (the brick joints and the fine stripes need it asked for by name there)
    T.ShaderChunk.skinning_pars_vertex = T.ShaderChunk.skinning_pars_vertex.replace(/mat4 getBoneMatrix\([\s\S]*?return mat4\( v1, v2, v3, v4 \);\s*}/,
      'vec4 boneRow( const in float j ) { return texture2D( boneTexture, ( vec2( mod( j, 32.0 ), floor( j / 32.0 ) ) + 0.5 ) / 32.0 ); }\n' +
      'mat4 getBoneMatrix( const in float i ) { float j = i * 4.0; return mat4( boneRow( j ), boneRow( j + 1.0 ), boneRow( j + 2.0 ), boneRow( j + 3.0 ) ); }');
    T.Skeleton.prototype.computeBoneTexture = function () {
      var a = new Float32Array(32 * 32 * 4); a.set(this.boneMatrices);
      var t = new T.DataTexture(a, 32, 32, T.RGBAFormat, T.FloatType); t.needsUpdate = true;
      this.boneMatrices = a; this.boneTexture = t; return this;
    };
  }
  // near things first: what they cover is then not painted at all (three.js goes by material, and painted much of the far street only to cover it again)
  renderer.setOpaqueSort(function (a, b) { return a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.material.id - b.material.id || a.id - b.id; });
  var HORIZON = 0xf6dcb8;                       // fog colour == sky colour at the horizon
  renderer.setClearColor(HORIZON);
  var scene = new T.Scene();
  scene.fog = new T.Fog(HORIZON, 54, 100);
  var camera = new T.PerspectiveCamera(60, 1, 0.1, 220);
  var hemi = new T.HemisphereLight(0xdcecff, 0x9a8a76, 2.1); scene.add(hemi);
  var sun = new T.DirectionalLight(0xfff0d0, 2.6); sun.position.set(-5, 12, 8); scene.add(sun);
  var rim = new T.DirectionalLight(0xbfe0ff, 1.6); rim.position.set(3, 6, -12); scene.add(rim);   // cool back light: rim highlight on the characters

  Ent.init();
  Ent.onFlock = function (n) { if ((G.state === 'playing' || G.state === 'intro') && G.t - (G.lastFlutter == null ? -99 : G.lastFlutter) > 8) { G.lastFlutter = G.t; Sfx.flutter(n); } };   // pigeons bursting into the air as the runner nears
  /* voices of the street: a few seconds of quiet between any two, the same call not again for over a minute, each rain line once in a shower */
  var CALLS = { rain: { mother: 1, boy_yes: 1, boy_play: 1, man_rain: 1, lady_rain: 1 }, at: {}, next: 0, n: 0 };
  function callsReset() { CALLS.at = {}; CALLS.next = 0; }
  Ent.onCall = function (k, side, z, reply) {
    var r = CALLS.rain[k], t = G.t; if (G.state !== 'playing' || TUT.on || Sfx.muted || t < 60) return false;                     // the first minute of a run belongs to the runner alone
    if (CALLS.at[k] != null && (r ? CALLS.at[k] === 'r' + world.rain.n : t - CALLS.at[k] < 75)) return false;
    if (!reply && (world.rain.hold > 0 || t < CALLS.next || G.sayT > 42.5)) return false;                     // the hero is about to speak: leave him the floor
    var len = Sfx.street(k, side * 0.55, 1 - Math.min(1, -z / 45)); if (!len) return false;
    CALLS.at[k] = r ? 'r' + world.rain.n : t; CALLS.next = t + len + (r ? 2.5 : 14); CALLS.n++; Voice.duck(len + 0.2, 0.35); return true;
  };
  scene.add(Ent.coinInstanced()); scene.updateMatrixWorld = function (f) { if (world) hideBehind(); T.Scene.prototype.updateMatrixWorld.call(this, f); };      // before the positions are worked out: a pavement coming back into view must never be drawn with old ones
  var NEWYEAR = (function () {                                          // 31 December to 2 January (see entities.js)
    var d = new Date(), m = d.getMonth(), k = d.getDate(), y = d.getFullYear();
    if (location.hostname === 'localhost' && localStorage.getItem('newyear')) return 2027;
    return m === 11 && k === 31 ? y + 1 : m === 0 && k <= 2 ? y : 0;
  })(), NYGIFT = 2027;
  if (NEWYEAR) document.body.classList.add('ny');
  var fireworks = NEWYEAR ? (function () {                              // three quiet shells: a streak climbs, opens into sparks with tails, and they fall and fade; always far behind the street
    var N = 36, TAIL = 5, UP = 0.9, LIFE = 2.3, SETS = [[0xff2f62, 0xffb21a], [0x2f6bff, 0xffffff], [0xffa000, 0xff4d3d], [0xa03dff, 0xff7ac0], [0x12a35a, 0xffd84a]];
    var cv = document.createElement('canvas'); cv.width = cv.height = 32; var c2 = cv.getContext('2d'), gr = c2.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 32, 32);
    var dot = new T.CanvasTexture(cv), A = new T.Color(), B = new T.Color();
    var list = [0, 1, 2].map(function (i) {
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * TAIL * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(N * TAIL * 4), 4));
      var p = new T.Points(g, new T.PointsMaterial({ map: dot, size: 5 * Math.min(2, window.devicePixelRatio || 1), sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
      p.frustumCulled = false; p.layers.enable(1); p.visible = false; scene.add(p); return { p: p, t: -0.4 - i * 1.3, dir: new Float32Array(N * 3), n: i, x: 0, y: 0, r: 6 };
    });
    function aim(f) {
      f.n++; var S = SETS[(Math.random() * SETS.length) | 0]; f.a = S[0]; f.b = S[1]; f.x = (f.n % 2 ? 1 : -1) * (5 + Math.random() * 10); f.y = (G.state === 'menu' ? 27 : 19) + Math.random() * 8; f.r = 5.5 + Math.random() * 3;
      for (var k = 0; k < N; k++) { var u = 1 - 2 * (k + 0.5) / N, q = Math.sqrt(1 - u * u), h = k * 2.39996 + f.n, v = 0.82 + Math.random() * 0.3; f.dir[k * 3] = Math.cos(h) * q * v; f.dir[k * 3 + 1] = u * v; f.dir[k * 3 + 2] = Math.sin(h) * q * v; }
    }
    var last = 0;
    return function () {
      var now = performance.now() / 1000, dt = Math.min(0.05, now - last); last = now; if (G.state === 'paused') return;
      for (var i = 0; i < list.length; i++) {
        var f = list[i], was = f.t; f.t += dt; if (f.t < 0) continue; if (was < 0) aim(f);
        if (f.t > UP + LIFE) { f.t = -0.5 - Math.random() * 1.2; f.p.visible = false; continue; }
        var P0 = f.p.geometry.attributes.position, C0 = f.p.geometry.attributes.color, cx = camera.position.x + f.x, cz = camera.position.z - 95, n = 0, k, j;
        f.p.visible = true; A.set(f.a); B.set(f.b);
        for (k = 0; k < N; k++) for (j = 0; j < TAIL; j++, n++) {
          if (f.t < UP) {                                                // the climb: only the first few points, one short gold streak
            var on = k < 3, u0 = f.t / UP - (k * TAIL + j) * 0.012, e0 = 1 - (1 - u0) * (1 - u0);
            P0.setXYZ(n, cx, f.y - 24 * (1 - e0), cz); C0.setXYZW(n, 1, 0.62, 0.12, on && u0 > 0 ? (1 - (k * TAIL + j) / 15) * Math.min(1, (1 - f.t / UP) * 4) * 0.8 : 0);
          } else {
            var tt = Math.max(0, f.t - UP - j * 0.055), w = tt / LIFE, e = f.r * (1 - Math.exp(-3.4 * tt)), m = Math.min(1, w * 1.6);
            P0.setXYZ(n, cx + f.dir[k * 3] * e, f.y + f.dir[k * 3 + 1] * e - 0.7 * tt * tt, cz + f.dir[k * 3 + 2] * e);
            C0.setXYZW(n, A.r + (B.r - A.r) * m, A.g + (B.g - A.g) * m, A.b + (B.b - A.b) * m, Math.min(1, (f.t - UP) * 7) * Math.pow(1 - w, 1.3) * (1 - j / TAIL) * 0.95);
          }
        }
        P0.needsUpdate = C0.needsUpdate = true;
      }
    };
  })() : null;
  scene.onBeforeRender = function () { Ent.syncCoins(scene); if (world) world.syncSmall(); if (fireworks) fireworks(); };   // one draw call for every coin on the road
  var sky = Ent.createSky(scene, HORIZON);
  await nap(80);
  var world = null;                               // the street is built after the start screen is up (see buildStreet)
  /* ---------- soft shadows under everything that stands on the ground, plus wind, birds and petals (flora.js) ---------- */
  var SHD = Flora.shadows(scene), airLife = null;
  function groundLife(dt, speed) {
    Flora.time.value += dt; Flora.wind.value = 1 + WX.k * 1.6; airLife(dt, speed, atmN < 0.5 && world.stage() >= 0 && !(G.tunK > 0.3));
    SHD.begin((1 - 0.45 * Math.max(0, atmN)) * (1 - 0.6 * WX.k)); var i, j, segs = world.segs, z, flat = !FEAT.length;
    for (i = 0; i < segs.length; i++) {
      var sd = segs[i], gz = sd.grp.position.z; if (gz < -78 || gz > 20) continue;
      for (j = 0; j < 2; j++) { var tr = j ? sd.tree2 : sd.tree; if (!tr.visible) continue; var k = tr.scale.x, tx = tr.position.x + 0.5; z = gz + tr.position.z - 0.5; SHD.add(1, tx, 0.292, z, 3.9 * k, 4.4 * k); if (flat) SHD.add(1, tx, 0.014, z, 3.9 * k, 4.4 * k); SHD.add(0, tr.position.x, 0.294, gz + tr.position.z, 0.9, 0.9); }
      if (gz < -50) continue;
      for (j = 0; j < sd.people.length; j++) { var p = sd.people[j]; if (p.active && p.root.visible) SHD.add(0, p.root.position.x + 0.1, 0.296, gz + p.root.position.z - 0.08, 1.5, 1.25); }
      if (sd.kiosk.visible) SHD.add(0, sd.kiosk.position.x, 0.293, gz + sd.kiosk.position.z, 2.6, 3.0);
      if (sd.cart.visible) SHD.add(0, sd.cart.position.x, 0.293, gz + sd.cart.position.z, 2.2, 2.8);
      if (sd.lamp.visible && !sd.high) SHD.add(0, sd.lamp.position.x, 0.293, gz, 0.9, 0.9);
    }
    for (i = 0; i < WEDS.length; i++) for (j = -4; j <= 4; j += 2) SHD.add(0, WEDS[i].side * 4.15, 0.296, WEDS[i].z + j, 1.7, 3.2);
    if (flat) for (i = 0; i < obstacles.length; i++) { var o = obstacles[i]; z = o.mesh.position.z; if (o.dead || !o.mesh.visible || z < -80 || z > 8 || o.hit.wide || o.hit.slide || o.hit.isl) continue; SHD.add(0, o.mesh.position.x, 0.018, z, o.hit.halfW * 2.9 + 0.3, o.hit.halfD * 2.6 + 0.5); }
    if (BKR.on && BKR.z > -80) SHD.add(0, BKR.s * 3.52, 0.02 + gh(BKR.z), BKR.z, 1.1, 2.6);
    SHD.end();
  }
  /* ---------- bridges and tunnels: FEAT holds the structures on the road; gh(z) is the road height at z ---------- */
  var FEAT = [];
  function gh(z) { var h = 0; for (var i = 0; i < FEAT.length; i++) { var f = FEAT[i]; h += Ent.profile(f.z - z, f.L, f.R, f.H); } return h; }
  function ceilAt(z) { for (var i = 0; i < FEAT.length; i++) { var f = FEAT[i], s = f.z - z; if (f.kind === 'tunnel' && s > f.c0 - 1 && s < f.c1 + 1) return -0.6; } return 1e9; }

  /* ---------- time of day: sunny day -> sunset -> neon night, one step every 1,000 score points ---------- */
  var ATM = [
    { hor: 0xf6d3a0, top: 0x0f55d6, mid: 0x4aa8f4, sun: 0xffe6b0, hemiS: 0xfff4e4, hemiG: 0x8a7a66, hemiI: 1.9, sunC: 0xffe6b8, sunI: 3.1, rimC: 0xbfe0ff, rimI: 1.6, night: 0 },
    { hor: 0xf2a07a, top: 0x3b3f94, mid: 0xe58a74, sun: 0xffb070, hemiS: 0xffd2b0, hemiG: 0x806060, hemiI: 1.9, sunC: 0xff9a58, sunI: 2.3, rimC: 0xff8fb0, rimI: 1.5, night: 0.3 },
    { hor: 0x5a3a9c, top: 0x0d0d4c, mid: 0x33268e, sun: 0x8fa0ff, hemiS: 0x7480d8, hemiG: 0x2a2450, hemiI: 1.5, sunC: 0x93a4ff, sunI: 1.5, rimC: 0xff4fd8, rimI: 2.0, night: 1 },
    { hor: 0xf7c88a, top: 0x2a6bc2, mid: 0xefb878, sun: 0xffd27a, hemiS: 0xfff0d8, hemiG: 0xa08a6a, hemiI: 2.0, sunC: 0xffd890, sunI: 2.8, rimC: 0xffd0a0, rimI: 1.4, night: 0 }
  ];
  /* one real-time gameplay clock (G.clockT, only runs while playing, so pause / ads / countdown freeze it); each phase lasts 5 minutes:
     0-5 morning/day, 5-10 golden afternoon, 10-15 sunset, 15-20 neon night, then it loops back to day. The last ~35 s of a phase blend into the next. */
  var PHASE_SEC = 300, ATM_CYC = [0, 3, 1, 2];
  var atmV = 0, atmN = -1, tc1 = new T.Color(), tc2 = new T.Color();
  var STAGE_TINT = [null, 0xf0cc98, 0xcfe4d8, 0xd8e6a8, 0xf3cf7a, 0xd6e4f2, 0xf2dcae, 0xe8c9a0, 0xbfdcec, 0xe0d6c2, 0xcfe6ee, 0xf0d8b0, 0xf2d9a2, 0xc7e0ee, 0xf3d6a0, 0xecd9b8, 0xeccb9c, 0xf5dcae, 0xf4d8a8, 0xbfe9ee, 0xecc8ac, 0xcfe0e6, 0xe9c79e], stTint = new T.Color(HORIZON), stK = 0;
  function mixC(out, a, b, k) { tc1.setHex(a); tc2.setHex(b); out.copy(tc1).lerp(tc2, k); }
  /* Night is earned and comes in waves, by coins collected in the run: from NIGHT_ON coins the sky slowly dims (day -> golden -> sunset -> night, ~30 s),
     and when the coin count reaches CYCLE it brightens back to day (~7 s). It repeats every CYCLE coins (night 500-850, day 850-1350, night 1350-1700 ...).
     Small toasts say how many coins are left before the next night (at 200 and 100 left). */
  var NIGHT_ON = 500, CYCLE = 850;
  function isNightCoins(c) { return c >= NIGHT_ON && (c % CYCLE) >= NIGHT_ON; }
  function nightCheck() {
    if (TUT.on) return;
    var c = G.runCoins || 0, nt = isNightCoins(c);
    if (nt !== !!G.nightOn) { G.nightOn = nt; G.nightHint = 0; if (!nt) G.dayT0 = G.clockT || 0; if (nt) evWant('night', 24, 2); toast(nt ? L('الليل نزل! 🌙', 'Night falls! 🌙') : L('طلع النهار! ☀️', 'Daybreak! ☀️'), true); return; }
    if (nt) return;
    var left = Math.floor(c / CYCLE) * CYCLE + NIGHT_ON - c;                                   // coins until the next night
    var msg = L('باقي ' + left + ' عملة ويجي الليل 🌙', left + ' coins left until night 🌙');
    if (G.nightHint < 2 && left <= 100) { G.nightHint = 2; toast(msg, true); }
    else if (G.nightHint < 1 && left <= 200) { G.nightHint = 1; toast(msg, true); }
  }
  function stepAtm(live, dt) {                                       // atmV: 0 day, 1 golden, 2 sunset, 3 night, 4 = day again (wraps to 0)
    if (!live) { if (atmV > 2.5) { atmV += dt * 0.5; if (atmV >= 4) atmV -= 4; } else atmV += (0 - atmV) * Math.min(1, dt * 1.2); return; }   // menu: winds back to daylight
    if (G.nightOn) { if (atmV < 3) atmV = Math.min(3, atmV + dt * 0.1); else if (atmV > 3) atmV = Math.max(3, atmV - dt * 0.15); }   // dusk: ~30 s from full day
    else if (atmV > 2.5) { atmV += dt * 0.15; if (atmV >= 4) atmV -= 4; }                                                              // dawn: ~7 s night -> day
    else { var cl = Math.min(Math.max(0, (G.clockT || 0) - (G.dayT0 || 0)) / PHASE_SEC, 2.0); atmV += (cl - atmV) * Math.min(1, dt * (cl < atmV ? 1.2 : 2.5)); }   // before night: slow day -> golden drift
  }
  function updateAtmosphere(dt) {
    var live = (G.state === 'playing' || G.state === 'dying' || G.state === 'over' || G.state === 'paused');
    stepAtm(live, dt);
    var base = Math.floor(atmV), u = atmV - base, u2 = u * u * (3 - 2 * u);     // smooth blend across the whole step between two sky looks
    var A = ATM[ATM_CYC[base % 4]], B = ATM[ATM_CYC[(base + 1) % 4]];
    var c = new T.Color();
    mixC(c, A.hor, B.hor, u2);
    var nn = A.night + (B.night - A.night) * u2, sti = world.stage(), tint = STAGE_TINT[sti];   // each village stage hazes the horizon its own colour (by day)
    if (tint != null) stTint.lerp(tc1.setHex(tint), Math.min(1, dt * 0.5));
    stK += ((tint != null ? 0.3 : 0) - stK) * Math.min(1, dt * 0.5);
    if (stK > 0.003) c.lerp(stTint, stK * (1 - nn));
    var tin = G.state !== 'menu' && ceilAt(0) < 0 ? 1 : 0; G.tunK = (G.tunK || 0) + (tin - (G.tunK || 0)) * Math.min(1, dt * 3);
    scene.fog.color.copy(c); renderer.setClearColor(c); sky.material.uniforms.hor.value.copy(c);
    mixC(sky.material.uniforms.top.value, A.top, B.top, u2); mixC(sky.material.uniforms.mid.value, A.mid, B.mid, u2); mixC(sky.material.uniforms.sun.value, A.sun, B.sun, u2);
    mixC(hemi.color, A.hemiS, B.hemiS, u2); mixC(hemi.groundColor, A.hemiG, B.hemiG, u2); hemi.intensity = A.hemiI + (B.hemiI - A.hemiI) * u2;
    mixC(sun.color, A.sunC, B.sunC, u2); sun.intensity = A.sunI + (B.sunI - A.sunI) * u2;
    mixC(rim.color, A.rimC, B.rimC, u2); rim.intensity = A.rimI + (B.rimI - A.rimI) * u2;
    if (G.tunK > 0.01) { hemi.intensity *= 1 - 0.45 * G.tunK; sun.intensity *= 1 - 0.75 * G.tunK; rim.intensity *= 1 - 0.3 * G.tunK; hemi.color.lerp(tc2.setHex(0xffd9a0), 0.4 * G.tunK); }   // sodium-lit underpass
    var n = A.night + (B.night - A.night) * u2; sky.material.uniforms.night.value = n;
    if (Math.abs(n - atmN) > 0.004) { atmN = n; world.setNight(n); }
    wxApply();
  }

  /* ---------- storm: every 420 s of real gameplay a rain + lightning + thunder spell (60-90 s), then it clears up smoothly ---------- */
  var WX = { cd: 110, heavy: true, on: false, left: 0, k: 0, nextBolt: 6, flashT: -1, flash: 0, thunderT: -1, bolt: null, rainSnd: 0 };
  var RAIN_N = 420, rainPos = new Float32Array(RAIN_N * 6), rainLoc = [], rainGeo = new T.BufferGeometry();
  for (var ri = 0; ri < RAIN_N; ri++) rainLoc.push({ x: (Math.random() - 0.5) * 22, y: Math.random() * 13, z: 4 - Math.random() * 46, v: 22 + Math.random() * 9 });
  rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3).setUsage(T.DynamicDrawUsage));      // moves in every picture: its copy must stay (see Ent.freeCopies)
  var rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0, depthWrite: false }));
  rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  var SPL_N = 36, SPL_SEG = 10, splPos = new Float32Array(SPL_N * SPL_SEG * 6), splCol = new Float32Array(SPL_N * SPL_SEG * 6), spl = [], splGeo = new T.BufferGeometry();
  for (var si = 0; si < SPL_N; si++) spl.push({ x: 0, z: 0, a: 1 });                 // a = age in seconds (>= 0.45 means free)
  splGeo.setAttribute('position', new T.BufferAttribute(splPos, 3).setUsage(T.DynamicDrawUsage)); splGeo.setAttribute('color', new T.BufferAttribute(splCol, 3).setUsage(T.DynamicDrawUsage));
  var splash = new T.LineSegments(splGeo, new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  splash.frustumCulled = false; splash.visible = false; scene.add(splash);
  /* the rainbow after the rain: one soft arch at the end of the street, there for a quarter of a minute */
  var rainbow = (function () {
    var C = [0xff4d4d, 0xff9a3c, 0xffe14d, 0x4fd16b, 0x46a6ff, 0x8a63e8], pos = [], col = [], ix = [], q = new T.Color(), N = 48, B = C.length * 2 + 1;
    for (var i = 0; i <= N; i++) { var a = Math.PI * (0.03 + 0.94 * i / N), foot = Math.min(1, Math.sin(a) * 2.2);
      for (var b = 0; b < B; b++) { var r = 62 - b * 0.62, u = b / (B - 1), e = Math.sin(u * Math.PI); q.setHex(C[Math.min(C.length - 1, Math.floor(u * C.length))]); pos.push(Math.cos(a) * r, Math.sin(a) * r * 0.86, 0); col.push(q.r, q.g, q.b, Math.pow(e, 0.7) * foot);
        if (i < N && b < B - 1) { var o = i * B + b; ix.push(o, o + 1, o + B, o + 1, o + B + 1, o + B); } } }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 4)); g.setIndex(ix);
    var m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, side: T.DoubleSide })); m.position.set(8, -6, -148); m.frustumCulled = false; m.visible = false; scene.add(m); return m;
  })();
  function afterRain(dt, live) {
    if (WX.k > 0.5) WX.wasWet = true;
    if (WX.wasWet && !WX.on && WX.k < 0.22) { WX.wasWet = false; if (live && atmN < 0.45) WX.bow = 17; }                 // daylight only
    if (!(WX.bow > 0)) { if (rainbow.visible) rainbow.visible = false; return; }
    WX.bow -= dt; if (WX.on) WX.bow = Math.min(WX.bow, 2);
    rainbow.material.opacity = 0.36 * Math.min(1, (17 - WX.bow) / 4, Math.max(0, WX.bow) / 4) * (1 - Math.max(0, atmN)); rainbow.position.x = 8 + camera.position.x; rainbow.visible = rainbow.material.opacity > 0.005 && !(G.tunK > 0.3);
  }
  /* wheels of passing cars throw up a low sheet of water to the kerb side */
  var SPLASHERS = { tuktuk: 1, truck: 1, taxi: 1, van: 1, ambu: 1, cop: 1, moto: 1, tractor: 1 };
  function carSplash(dt) {
    if (WX.k < 0.35 || G.state !== 'playing') return;
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i]; if (o.dead || !(o.vz > 0.5) || !SPLASHERS[o.type]) continue;
      var z = o.mesh.position.z; if (z < -48 || z > 1 || ceilAt(z) < 0) continue;
      o.spT = (o.spT == null ? Math.random() * 0.5 : o.spT) - dt; if (o.spT > 0) continue;
      o.spT = 0.55 + Math.random() * 0.7; o.spN = 7;
    }
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; if (!(o.spN > 0) || o.dead) continue; o.spN--; var sd = o.x > 0.5 ? 1 : o.x < -0.5 ? -1 : (o.spN & 1 ? 1 : -1); spray.sheet(o.x + sd * (o.hit.halfW + 0.1), 0.1, o.mesh.position.z + o.hit.halfD * 0.65, sd); }
  }
  var stormC = new T.Color(0x76809a), stormTop = new T.Color(0x2e3548), stormMid = new T.Color(0x586279), whiteC = new T.Color(0xffffff);
  function startStorm() { WX.on = true; WX.heavy = Math.random() < 0.45; WX.left = 55 + Math.random() * 35; WX.nextBolt = 5 + Math.random() * 4; toast(WX.heavy ? L('عاصفة مطر!', 'Storm rolling in!') : L('بتشتّي...', 'It started to rain...'), true); }
  function endStorm() { WX.on = false; WX.cd = 150 + Math.random() * 120; }
  function wxReset() { WX.on = false; WX.cd = 100 + Math.random() * 70; WX.k = 0; WX.flashT = -1; WX.flash = 0; WX.thunderT = -1; if (WX.bolt) WX.bolt.visible = false; WX.bow = 0; WX.wasWet = false; rainbow.visible = false; world.setRain(false, 0, false, true); }
  function makeBolt() {
    if (WX.bolt) { scene.remove(WX.bolt); WX.bolt.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); }
    var x = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 30), y = 56, z = -84, pts = [];
    while (y > 4) { pts.push([x, y]); y -= 3 + Math.random() * 5; x += (Math.random() - 0.5) * 7; }
    pts.push([x, 1]);
    var grp = new T.Group();
    if (!WX.boltM) WX.boltM = [0xf2f7ff, 0x9cc4ff].map(function (c) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }); });   // shared: no new material (or shader) per strike
    [[0.32, 1, 0], [1.6, 0.28, 1]].forEach(function (cfg) {
      var v = [], ix = [];
      pts.forEach(function (q, i) { var w = cfg[0] * (1 - i / pts.length * 0.45); v.push(q[0] - w, q[1], z, q[0] + w, q[1], z); if (i) { var b = (i - 1) * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix);
      var m = new T.Mesh(g, WX.boltM[cfg[2]]);
      m.userData.o = cfg[1]; m.frustumCulled = false; grp.add(m);
    });
    grp.visible = false; scene.add(grp); WX.bolt = grp;
  }
  function strike() { makeBolt(); WX.flashT = 0; WX.thunderT = 0; WX.bolt.visible = true; }

  /* puddles on the road + droplets on the "lens": the rain looks wet, not just falling lines */
  var PUD_N = 9, puds = [], pudTex = (function () { var cv = document.createElement('canvas'); cv.width = cv.height = 128; var g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    gr.addColorStop(0, 'rgba(120,150,190,.85)'); gr.addColorStop(0.55, 'rgba(60,75,100,.7)'); gr.addColorStop(0.9, 'rgba(20,26,38,.35)'); gr.addColorStop(1, 'rgba(20,26,38,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(52, 50, 20, 8, -0.4, 0, 6.3); g.stroke();
    var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; })();
  for (var pi2 = 0; pi2 < PUD_N; pi2++) {
    var pm = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: pudTex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    pm.rotation.x = -Math.PI / 2; pm.visible = false; pm.userData = { x: 0, z: 0 }; scene.add(pm); puds.push(pm);
  }
  function placePud(pm, far) { var w = 1.6 + Math.random() * 2.2; pm.scale.set(w, w * (0.55 + Math.random() * 0.3), 1); pm.userData.x = (Math.random() - 0.5) * 7.2; pm.userData.z = far ? -(30 + Math.random() * 60) : -(4 + Math.random() * 50); pm.rotation.z = Math.random() * 3; }
  puds.forEach(function (pm) { placePud(pm, false); });
  var rainCv = document.createElement('canvas'), rainCx = rainCv.getContext('2d'), drops = [], viewEl = document.getElementById('view');
  rainCv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity .4s';
  if (viewEl && viewEl.parentNode) viewEl.parentNode.insertBefore(rainCv, viewEl.nextSibling);
  function lensRain(dt, k) {
    var show = k > 0.05; rainCv.style.opacity = show ? Math.min(1, k * 1.3) : 0; if (!show && !drops.length) return;
    var W = 270, H = Math.max(200, Math.round(W * (window.innerHeight || 700) / Math.max(1, window.innerWidth || 390)));
    if (rainCv.width !== W || rainCv.height !== H) { rainCv.width = W; rainCv.height = H; drops.length = 0; }
    if (show && drops.length < 9 && Math.random() < k * dt * 5) drops.push({ x: (Math.random() < 0.5 ? Math.random() * 0.22 : 1 - Math.random() * 0.22) * W, y: Math.random() * H * 0.55, r: 1.2 + Math.random() * 2, v: 0, life: 1.6 + Math.random() * 2.4, t: 0, tr: [] });
    rainCx.clearRect(0, 0, W, H);
    for (var i = drops.length - 1; i >= 0; i--) {
      var d = drops[i]; d.t += dt; if (d.t > d.life * 0.55) d.v += dt * 34; d.y += d.v * dt; if (d.v > 6) { d.tr.push(d.x, d.y); if (d.tr.length > 16) d.tr.splice(0, 2); }
      var a = Math.max(0, 1 - Math.max(0, d.t - d.life * 0.7) / (d.life * 0.3 + 0.01));
      if (d.t > d.life || d.y > H + 10) { drops.splice(i, 1); continue; }
      rainCx.globalAlpha = 0.3 * a; rainCx.strokeStyle = 'rgba(210,228,250,.8)'; rainCx.lineWidth = d.r * 0.7; rainCx.lineCap = 'round';
      if (d.tr.length > 3) { rainCx.beginPath(); rainCx.moveTo(d.tr[0], d.tr[1]); for (var q = 2; q < d.tr.length; q += 2) rainCx.lineTo(d.tr[q], d.tr[q + 1]); rainCx.stroke(); }
      var gr = rainCx.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, 0.2, d.x, d.y, d.r);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.6, 'rgba(170,200,235,.45)'); gr.addColorStop(1, 'rgba(120,150,190,.05)');
      rainCx.globalAlpha = 0.55 * a; rainCx.fillStyle = gr; rainCx.beginPath(); rainCx.ellipse(d.x, d.y, d.r, d.r * 1.25, 0, 0, 6.3); rainCx.fill();
    }
    rainCx.globalAlpha = 1;
  }
  function updatePuddles(dt, k, sp) {
    for (var i = 0; i < PUD_N; i++) {
      var pm = puds[i], u = pm.userData; u.z += sp * dt; if (u.z > 8) placePud(pm, true);
      pm.visible = k > 0.08; if (!pm.visible) continue;
      pm.position.set(u.x, 0.035, u.z); pm.material.opacity = Math.min(0.5, k * 0.55) * Math.max(0, Math.min(1, (u.z + 80) / 25));
    }
  }
  function splashAt(x, z) { for (var i = 0; i < SPL_N; i++) if (spl[i].a >= 0.45) { spl[i].x = x; spl[i].z = z; spl[i].a = 0; return; } }
  function updateWeather(dt) {
    var live = G.state === 'playing' || G.state === 'paused' || G.state === 'dying' || G.state === 'over';
    if (G.state === 'playing' && !TUT.on) {
      if (!WX.on) { WX.cd -= dt; if (WX.cd <= 0) startStorm(); } else { WX.left -= dt; if (WX.left <= 0) endStorm(); }
      if (WX.on && WX.heavy && WX.k > 0.6) { WX.nextBolt -= dt; if (WX.nextBolt <= 0 && WX.flashT < 0) { strike(); WX.nextBolt = 6 + Math.random() * 9; } }
    }
    var tgt = (WX.on && live) ? (WX.heavy ? 1 : 0.6) : 0;
    WX.k += (tgt - WX.k) * Math.min(1, dt * (live ? (tgt ? 0.45 : 0.35) : 3));          // ~5 s to roll in, ~7 s to clear up
    if (WX.k < 0.003) WX.k = 0;
    WX.flash = 0;                                                                         // lightning: double flash (~120 ms) + a fading afterglow, thunder 0.4 s later
    if (WX.flashT >= 0) {
      WX.flashT += dt; var ft = WX.flashT;
      WX.flash = ft < 0.04 ? 1 : ft < 0.07 ? 0.25 : ft < 0.12 ? 1 : ft < 0.32 ? (1 - (ft - 0.12) / 0.2) * 0.45 : 0;
      if (WX.bolt) { WX.bolt.position.x = camera.position.x * 0.9; WX.bolt.visible = ft < 0.34; WX.bolt.children.forEach(function (m) { m.material.opacity = m.userData.o * Math.min(1, WX.flash * 1.4 + 0.05); }); }
      if (ft > 0.4) { WX.flashT = -1; if (WX.bolt) WX.bolt.visible = false; }
    }
    if (WX.thunderT >= 0) { WX.thunderT += dt; if (WX.thunderT >= 0.4) { WX.thunderT = -1; Sfx.thunder(); G.shake = Math.max(G.shake, 0.14); buzz([30, 30, 50]); } }
    var k = WX.k;
    if (Math.abs(k - WX.rainSnd) > 0.02 || (k === 0 && WX.rainSnd)) { WX.rainSnd = k; Sfx.rainSet(k); }
    world.setRain(live && (WX.on ? k > 0.1 : k > 0.3), k, save.lang === 'en'); afterRain(dt, live); carSplash(dt);
    lensRain(dt, k); updatePuddles(dt, k, G.state === 'playing' ? G.speed : 0);
    rain.visible = splash.visible = k > 0.01;
    if (!rain.visible) return;
    rain.material.opacity = 0.3 * k;
    var cp = camera.position, n = Math.floor(RAIN_N * Math.min(1, k * 1.5)), sp = G.state === 'playing' ? G.speed : 0;
    for (var i = 0; i < n; i++) {
      var r = rainLoc[i]; r.y -= r.v * dt; r.x -= 3.2 * dt;
      if (r.y < 0) {
        if (Math.abs(cp.x + r.x) < 4.3 && r.z < 2 && r.z > -34 && Math.random() < 0.5) splashAt(cp.x + r.x, cp.z + r.z);
        r.y = 12 + Math.random() * 2; r.x = (Math.random() - 0.5) * 22; r.z = 4 - Math.random() * 46;
      }
      var hx = cp.x + r.x, hz = cp.z + r.z, o = i * 6;
      rainPos[o] = hx; rainPos[o + 1] = r.y; rainPos[o + 2] = hz; rainPos[o + 3] = hx + 0.38; rainPos[o + 4] = r.y + 0.95; rainPos[o + 5] = hz;
    }
    rainGeo.setDrawRange(0, n * 2); rainGeo.attributes.position.needsUpdate = true;
    for (var j = 0; j < SPL_N; j++) {
      var q = spl[j], b = j * SPL_SEG * 6;
      if (q.a >= 0.45) { if (q.a < 9) { q.a = 9; for (var z0 = 0; z0 < SPL_SEG * 6; z0++) { splPos[b + z0] = 0; splCol[b + z0] = 0; } } continue; }
      q.a += dt; q.z += sp * dt; var u = q.a / 0.45, rad = 0.06 + u * 0.5, fade = (1 - u) * 0.8 * k;
      for (var sg = 0; sg < SPL_SEG; sg++) {
        var a0 = sg / SPL_SEG * 6.2832, a1 = (sg + 1) / SPL_SEG * 6.2832, o2 = b + sg * 6;
        splPos[o2] = q.x + Math.cos(a0) * rad; splPos[o2 + 1] = 0.04; splPos[o2 + 2] = q.z + Math.sin(a0) * rad * 0.8;
        splPos[o2 + 3] = q.x + Math.cos(a1) * rad; splPos[o2 + 4] = 0.04; splPos[o2 + 5] = q.z + Math.sin(a1) * rad * 0.8;
        for (var cc = 0; cc < 2; cc++) { splCol[o2 + cc * 3] = 0.7 * fade; splCol[o2 + cc * 3 + 1] = 0.82 * fade; splCol[o2 + cc * 3 + 2] = fade; }
      }
    }
    splGeo.attributes.position.needsUpdate = true; splGeo.attributes.color.needsUpdate = true;
  }
  function wxApply() {                                                                    // overlay on the time-of-day colours: storm greys, wet road, lightning flash
    var k = WX.k, f = WX.flash;
    if (k <= 0 && f <= 0) { if (world.roadMat.roughness < 0.949) { world.roadMat.roughness = 0.95; world.roadMat.color.setScalar(1); } scene.fog.far = 100; return; }
    var c = scene.fog.color; c.lerp(stormC, 0.62 * k); if (f > 0) c.lerp(whiteC, 0.6 * f);
    renderer.setClearColor(c); sky.material.uniforms.hor.value.copy(c);
    var su = sky.material.uniforms; su.top.value.lerp(stormTop, 0.7 * k); su.mid.value.lerp(stormMid, 0.65 * k);
    if (f > 0) { su.top.value.lerp(whiteC, 0.35 * f); su.mid.value.lerp(whiteC, 0.5 * f); }
    hemi.intensity = hemi.intensity * (1 - 0.14 * k) + 4.4 * f; sun.intensity *= (1 - 0.3 * k);
    scene.fog.far = 100 - 18 * k;
    world.roadMat.roughness = 0.95 - 0.7 * k; world.roadMat.color.setScalar(1 - 0.22 * k);
  }
  var particles = Ent.createParticles(scene, 360);
  var dust = Ent.createParticles(scene, 140, { normal: true, size: 0.55, grav: -0.6 });
  [particles, dust].forEach(function (ps) { var b0 = ps.burst; ps.burst = function (x, y, z) { var a = Array.prototype.slice.call(arguments); a[1] = y + gh(z); return b0.apply(ps, a); }; });
  var spray = Ent.createParticles(scene, 200, { normal: true, size: 0.36, grav: 9, alpha: 0.95 });
  spray.sheet = function (x, y, z, sd) { for (var i = 0; i < 5; i++) { var u = Math.random(); spray.jet(x + sd * u * 0.25, y + gh(z), z + (Math.random() - 0.5) * 0.7, sd * (1.4 + u * 2.2), 1.4 + (1 - u) * 1.7, -0.5 - Math.random() * 1.5, Math.random() < 0.4 ? 0xffffff : 0xbfdcff); }; };
  var lines = Ent.createSpeedLines(scene, 46);
  var runner = Ent.createRunner(Ent.SKINS[0]);
  scene.add(runner.root); scene.add(runner.blob); scene.add(runner.groundGlow);
  // shop showcase pedestal (rises out of the street while the shop is open)
  var pedestal = new T.Group(), PED_H = 0.26;
  (function () {
    var base = new T.Mesh(new T.CylinderGeometry(1.1, 1.22, PED_H, 40), new T.MeshStandardMaterial({ color: 0xd0761a, roughness: 0.5, metalness: 0.25 }));
    base.position.y = PED_H / 2; pedestal.add(base);
    var top = new T.Mesh(new T.CircleGeometry(1.06, 40), new T.MeshStandardMaterial({ color: 0xffc94a, roughness: 0.42, metalness: 0.15 })); top.rotation.x = -Math.PI / 2; top.position.y = PED_H + 0.002; pedestal.add(top);
    var rim = new T.Mesh(new T.TorusGeometry(1.1, 0.035, 8, 48), new T.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.85, roughness: 0.25, emissive: 0x3a2600 })); rim.rotation.x = Math.PI / 2; rim.position.y = PED_H; pedestal.add(rim);
    for (var i = 0; i < 4; i++) { var st = new T.Mesh(new T.BoxGeometry(1.7, 0.012, 0.09), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })); st.position.y = PED_H + 0.006; st.rotation.y = i * Math.PI / 4; pedestal.add(st); }
  })();
  var shopGlow = new T.Mesh(new T.RingGeometry(1.15, 1.9, 48), new T.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  shopGlow.rotation.x = -Math.PI / 2; shopGlow.position.y = 0.04; pedestal.add(shopGlow);
  pedestal.visible = false; scene.add(pedestal);

  // dogs
  var dogs = [0, 1].map(function (i) { var d = Ent.createDog(i); scene.add(d.root); d.root.visible = false; return d; });
  function makeBubble(word, color) {
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; var g = cv.getContext('2d');
    function paint(word, en) { g.clearRect(0, 0, 128, 64);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(10, 8); g.lineTo(118, 8); g.lineTo(118, 44); g.lineTo(70, 44); g.lineTo(60, 60); g.lineTo(54, 44); g.lineTo(10, 44); g.fill();
    g.fillStyle = color || '#d62839'; g.font = '900 28px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.direction = en ? 'ltr' : 'rtl'; g.fillText(word, 64, 36); }
    paint(word);
    var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
    var s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(2.2, 1.1, 1); s.visible = false; s.renderOrder = 10; scene.add(s); s.say = function (w, en) { paint(w, en); t.needsUpdate = true; }; return s;
  }
  var bubble = makeBubble('هَوْ هَوْ!'), growlBubble = makeBubble('جررر!', '#7a1010');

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
  sayCat.say = sayBoy.say = function () {};          // the cat's "meow" is sound only: no text bubble
  /* ---------- Arabic catchphrases: the hero talks (Web Speech) with a comic speech bubble above the head ---------- */
  var heroSay = { t: 0 }, _hv = new T.Vector3();
  function heroSpeak(runnerId, catId) {
    var d = Ent.RUNNERS.filter(function (r) { return r.id === runnerId; })[0] || Ent.RUNNERS[0];
    var c = Ent.SKINS.filter(function (k) { return k.id === catId; })[0] || Ent.SKINS[0];
    Voice._catId = c.id; var txt = Voice.line(d.id, c.ar || c.name);
    heroSpeakText(txt, d.male, 'ar', Voice.lastKey, d.id);
  }
  function heroSpeakText(txt, male, lang, key, hero) {                     // the speech bubble is switched off: only the voice plays
    Voice.say(txt, male, Sfx.muted, lang || save.lang, key, hero);
    heroSay.t = 0; $('heroSay').style.display = 'none';
  }
  /* ---------- the hero talks about what is happening to him: each line once in a run, never within 20 s of another line of his, never over anybody ---------- */
  var EV = {
    near: 'يا ساتر! عدّت على خير!', hover: 'وسّع السكة!', magnet: 'الدهب جاي لوحده!', wed: 'ألف مبروك يا عرسان!', rain: 'الدنيا بتمطر! يلا بسرعة!', record: 'كسرنا الرقم!',
    night: 'الليل دخل والشارع نوّر!', khan: 'خان الخليلي! ريحة زمان!', nile: 'هوا النيل يرد الروح!', luxor: 'الأقصر! بلد الفراعنة!', alex: 'إسكندرية! شامم ريحة البحر!',
    train: 'إوعى القطر يا عم الحاج!', coins: 'الجيب تقل!', dogs: 'هو أنا عملتلكم إيه؟!', again: 'جولة كمان؟ المرة دي هنوصل!',
    suq: 'سوق الخميس! كل حاجة هنا بالكوم!', canal: 'قناة السويس! شايف المراكب؟', fields: 'الغيطان! الخضرة ترد الروح!', stad: 'استاد القاهرة! جمهور الأهلي والزمالك مولّعين الدنيا هنا!',
    airport: 'المطار! حد مسافر معايا؟', giza: 'الأهرامات! سبع تلاف سنة حضارة!', qait: 'قلعة قايتباي! حارسة البحر!', kulthum: 'ميدان أم كلثوم! عظمة على عظمة يا ست!', aswan: 'أسوان! بلد الدهب والناس الطيبة!'
  }, EV_PLACE = { 1: 'suq', 2: 'canal', 3: 'fields', 5: 'airport', 6: 'giza', 10: 'qait', 11: 'kulthum', 14: 'aswan', 7: 'khan', 8: 'nile', 12: 'luxor', 13: 'alex' }, EVQ = { said: {}, q: {}, at: -99, over: 0, trT: -99 };
  function evReset() { EVQ.said = {}; EVQ.q = {}; EVQ.at = EVQ.trT = -99; }
  function evWant(k, ttl, wait) { if (!TUT.on && !EVQ.said[k] && !EVQ.q[k]) EVQ.q[k] = { a: G.t + (wait || 0), b: G.t + (wait || 0) + ttl }; }     // worth saying from a to b, then it is stale
  function evSpeak(k) {
    var d = runnerById(curRunner()), key = 'ev' + k + '_' + d.id + '_ar'; if (Sfx.muted || !Sfx._vRaw[key]) return false;
    EVQ.said[k] = 1; EVQ.at = G.t; heroSpeakText(EV[k], d.male, 'ar', key, d.id); return true;
  }
  /* Cairo Stadium: the hero says his line as the stands come into view, and the crowd starts only when he has finished */
  function stadReady(sd) {
    if (EVQ.said.stad) { var dt = G.t - EVQ.at; return dt > 7 || (dt > 1 && !Sfx.talking()); }
    if (Sfx.talking() && sd < -20) return false;                                                        // somebody is still speaking: he waits his turn
    if (Sfx.talking() || !evSpeak('stad')) return true;
    G.sayT = Math.min(G.sayT, 25); if (!HV.active) G.gestT = 1.6; return false;
  }
  function evTick() {
    if (WX.on && WX.k > 0.3) evWant('rain', 24);
    if (G.runCoins >= 100) evWant('coins', 24);
    if (save.highCoins >= 50 && G.runCoins > save.highCoins) evWant('record', 24);
    var tr = 0; for (var i = 0; i < obstacles.length; i++) { var o = obstacles[i]; if ((o.type !== 'train' && o.type !== 'loco') || o.dead) continue; EVQ.trT = G.t; var tz = -(o.mesh.position.z + o.hit.halfD); if (tz > (G.speed + (o.vz || 0)) * 0.9 && tz < (G.speed + (o.vz || 0)) * 2.6) tr = 1; }
    if (EVQ.said.train && G.t - EVQ.trT > 15) EVQ.said.train = 0;                                       // the warning is for each visit to the railway road, not for each train
    if (tr) evWant('train', 0.3);
    var quiet = !Sfx.talking(), free = G.t - EVQ.at >= 20 && quiet;
    var pk = EV_PLACE[G.stage], pq = pk && EVQ.q[pk];                                                   // a new place: its name comes before anything else he has to say, and never once he has left it
    for (var ps in EV_PLACE) if (EV_PLACE[ps] !== pk) delete EVQ.q[EV_PLACE[ps]];
    for (var k in EV) {
      var e = EVQ.q[k]; if (!e || G.t < e.a) continue;
      if (G.t > e.b) { delete EVQ.q[k]; if (k === 'coins' || k === 'record' || k === 'rain') EVQ.said[k] = 1; continue; }
      if (pq && k !== pk && k !== 'train') continue;
      if (!(k === 'train' ? quiet && G.t - EVQ.at >= 4 : k === pk ? quiet && G.t - EVQ.at >= 7 : free)) continue;                               // a warning can't wait for the usual gap
      delete EVQ.q[k]; if (evSpeak(k)) { G.sayT = Math.min(G.sayT, 25); if (!HV.active) G.gestT = 1.6; return; }
    }
  }
  function updateHeroSay(dt) {
    var el = $('heroSay'), on = heroSay.t > 0 && (G.state === 'playing' || G.state === 'dying' || G.state === 'intro' || (G.shop && G.shopK > 0.5));
    heroSay.t = Math.max(0, heroSay.t - dt);
    if (!on) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
    runner.head.updateWorldMatrix(true, false); _hv.setFromMatrixPosition(runner.head.matrixWorld); _hv.y += 0.7; _hv.project(camera);
    var W = canvas.clientWidth, Hh = canvas.clientHeight, x = (_hv.x + 1) / 2 * W, y = (1 - _hv.y) / 2 * Hh, side = y < 96;
    if (side) {                                   // close-up in the shop: the head is near the top, so the bubble sits beside it
      _hv.setFromMatrixPosition(runner.head.matrixWorld); _hv.project(camera); x = (_hv.x + 1) / 2 * W + Math.min(150, W * 0.3); y = (1 - _hv.y) / 2 * Hh - 6;
    }
    el.classList.toggle('side', side);
    el.style.display = 'block'; el.style.left = Math.max(100, Math.min(W - 100, x)) + 'px'; el.style.top = Math.max(96, y) + 'px';
    el.style.opacity = String(Math.min(1, heroSay.t * 4));
  }
  /* wave or fist-pump with the right arm while running, timed with the catchphrase */
  function poseGesture(t, w) {
    var S1 = runner.shoulders[1], E1 = runner.elbows[1], d = runner.def || {}, k = G.gestT;
    var bl = function (o, key, v) { o[key] = o[key] * (1 - w) + v * w; };
    if (d.gesture === 'wave') { bl(S1.rotation, 'x', 2.8); bl(S1.rotation, 'z', 0.5 + Math.sin(t * 13) * 0.3); bl(E1.rotation, 'x', 0.45 + Math.sin(t * 13 + 1) * 0.35); }
    else { var pump = Math.max(0, Math.sin((1.6 - k) * Math.PI * 2 * 2.2)); bl(S1.rotation, 'x', 2.55 + pump * 0.4); bl(S1.rotation, 'z', 0.18); bl(E1.rotation, 'x', 0.95 - pump * 0.75); }
    bl(runner.head.rotation, 'x', -0.12);
  }

  /* ---------- state ---------- */
  var G = {
    trial: null, shop: false, shopK: 0, spin: 0, spinV: 0, waveT: 0, stretchT: 0, danceT: 0, danceId: 'kid',
    state: 'menu', t: 0, speed: 8, dist: 0, score: 0, runCoins: 0, mult: 1, speedMul: 1,
    spawnGap: 0, nextPower: 180, powerCount: 0, revived: false, shake: 0, camBlend: 0, deadT: 0, manual: false,
    dogTimer: 0, dogZ: 16, barkT: 0, bubbleT: 0, biteT: 0, yellT: 0, yellK: 0, biteDog: 0, sadDone: false, hits: 0, stumbles: 0, near: 0, whisk: 0, whiskT: 0, whiskBest: 0, camX: 0, camV: 0, baseFov: 60, fov: 0
  };
  var P = { lane: 0, x: 0, y: 0, vy: 0, grounded: true, slideT: 0, wantSlide: false, invuln: 0, magnet: 0, sneakers: 0, dbl: 0, dblMax: 8, magnetMax: 8, sneakersMax: 8, shieldT: 0, shieldMax: 10, shield: false, stumbleT: 0, lastGround: true };
  var obstacles = [], pickups = [], coinPool = [], tunaPool = [];

  /* ---------- skin helpers ---------- */
  if (!Ent.SKINS.some(function (s) { return s.id === save.skin; })) save.skin = 'tabby';
  Sfx.catId = save.skin;                         // in-run meows use the equipped cat's own voice
  if (!Ent.RUNNERS.some(function (r) { return r.id === save.runner; })) save.runner = 'kid';
  function skinById(id) { for (var i = 0; i < Ent.SKINS.length; i++) if (Ent.SKINS[i].id === id) return Ent.SKINS[i]; return Ent.SKINS[0]; }
    function refreshSkinUI() {                 // menu: show the selected cat in the carrier and the coin/best numbers
    Ent.applySkin(runner.cat, skinById(save.skin)); Ent.applyRunner(runner, runnerById(save.runner));
    $('totalCoins').textContent = fmt(save.coins); $('bestScore').textContent = fmt(save.high); $('bestScore').parentElement.parentElement.classList.toggle('long', (fmt(save.coins) + fmt(save.high)).length > 14); sideDots(); $('mScoreMult').textContent = 'x' + save.pm;
    homeCat(); homeShow(save.runner); HOME.frame = null;
  }


  /* ---------- upgrades (levels 1-5, saved): each level adds +25% power-up time ---------- */
  var UP_BASE = { magnet: 8, shield: 10, sneakers: 8, hover: 10, dbl: 8 }, UP_MAX = 5, UP_COSTS = [500, 1500, 3500, 7500, 15000];
  function upLevel(k) { return save.up[k] || 0; }
  function upDur(k, lvl) { return UP_BASE[k] * (1 + 0.2 * (lvl == null ? upLevel(k) : lvl)) * (lvl == null && perk('power15') ? 1 + 0.15 * lvK() : 1) * (lvl == null && perk('shieldLong') && k === 'shield' ? 1.5 : 1); }   // +20% time per level (x Finn's +15%)
  function upCost(k) { var l = upLevel(k); return l >= UP_MAX ? 0 : UP_COSTS[l]; }
  function meowReach(l) { return 1 + 0.12 * (l == null ? upLevel('meow') : l); }                       // MEOW Power: +12% reach per level
  function meowStart(l) { return Math.min(3, 1 + Math.floor((l == null ? upLevel('meow') : l) / 2)); } // ...and extra starting charges at Lv2 / Lv4
  function runnerById(id) { for (var i = 0; i < Ent.RUNNERS.length; i++) if (Ent.RUNNERS[i].id === id) return Ent.RUNNERS[i]; return Ent.RUNNERS[0]; }
  function curRunner() { return G.trial ? G.trial.runner : save.runner; }
  function curCat() { return G.trial ? G.trial.cat : save.skin; }
  /* hero levels: every 8 finished runs with a hero = +1 level (max 5); levels make the % perks and start boosts stronger (+15% per level) */
  function heroLv(id) { if (G.trial) return 1; var n = (save.heroRuns && save.heroRuns[id]) || 0; return Math.min(5, 1 + Math.floor(n / 8)); }
  function lvK() { return 1 + 0.15 * (heroLv(curRunner()) - 1); }
  function perk(p) { return [].concat(runnerById(curRunner()).perk || [], skinById(curCat()).perk || []).indexOf(p) >= 0; }
  function sm() { return G.mult * save.pm * (P.dbl > 0 ? 2 : 1) * (perk('score10') ? 1 + 0.1 * lvK() : perk('score15') ? 1.15 : 1); }                          // run x permanent mission multiplier (x Aria's +10% score)
  function L(ar, en) { return save.lang === 'en' ? en : ar; }
  function fmt(n) { return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* ---------- missions: finish all 3 to raise the permanent score multiplier ---------- */
  var M_DEFS = {
    coins:  { run: true,  base: 50,   text: function (n) { return 'Collect ' + n + ' coins in one run'; } },
    jumps:  { run: false, base: 15,   text: function (n) { return 'Jump ' + n + ' times'; } },
    slides: { run: false, base: 10,   text: function (n) { return 'Slide ' + n + ' times'; } },
    power:  { run: false, base: 3,    text: function (n) { return 'Collect ' + n + ' power-ups'; } },
    score:  { run: true,  base: 1500, text: function (n) { return 'Score ' + n + ' in one run'; } }
  };
  function mTarget(kind) {
    var d = M_DEFS[kind], lv = save.pm - 1, raw = d.base * (1 + 0.4 * lv);
    return kind === 'score' ? Math.round(raw / 100) * 100 : Math.round(raw);
  }
  function newMissions() {
    var kinds = Object.keys(M_DEFS).sort(function () { return Math.random() - 0.5; }).slice(0, 3);
    save.missions = kinds.map(function (k) { return { k: k, n: mTarget(k), p: 0, done: false }; });
    persist();
  }
  if (!save.missions || !save.missions.length || save.missions.some(function (m) { return !m || !M_DEFS[m.k]; })) newMissions();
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
      return '<div class="mrow' + (m.done ? ' done' : '') + '"><div class="mtxt">' + (m.done ? '<b class="mchk">&#10003;</b> ' : '') + M_DEFS[m.k].text(m.n) + '</div><div class="mbar"><i style="width:' + pct + '%"></i></div><small>' + Math.min(m.p, m.n) + ' / ' + m.n + '</small></div>';
    }).join('');
  }
  function refreshMissionUI() {
    ['missionList', 'pauseMissions'].forEach(function (id) { var el = $(id); if (el) el.innerHTML = missionsHTML(); });
    $('mScoreMult').textContent = 'x' + save.pm; $('missionMult').textContent = $('missionMult2').textContent = 'x' + save.pm; $('missionNext').textContent = 'x' + Math.min(10, save.pm + 1);
  }

  /* ---------- UI plumbing ---------- */
  var screens = { start: $('screen-start'), pause: $('screen-pause'), over: $('screen-over'), shop: $('screen-shop'), missions: $('screen-missions'), board: $('screen-board'), gift: $('screen-gift'), album: $('screen-album'), record: $('screen-record'), ad: $('screen-ad') };
  function showScreen(name) { if (name !== null) wedWarnOff(); for (var k in screens) screens[k].classList.toggle('hidden', k !== name); $('hud').classList.toggle('hidden', name !== null && name !== 'pause'); if (name === 'pause') $('hud').classList.remove('hidden'); if (name !== null && name !== 'pause') { $('letters').classList.add('hidden'); $('scooterBar').classList.add('hidden'); } }
  var toastEl = $('toast');
  function buzz(ms) { try { if (save.vib && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function shareScore() {                   // "Challenge a Friend": best score + game link (share sheet, or copy to clipboard)
    var url = location.origin + location.pathname, best = Math.max(save.highCoins, Math.floor(G.runCoins || 0));
    var text = 'I collected ' + best + ' coins in one run of MeowRun: Street Escape! \uD83D\uDC31\uD83D\uDC15 Think you can beat me?';
    if (window.MeowApp) { MeowApp.share(text + ' ' + url); return; }          // the app with the game inside it has no share sheet of its own
    if (navigator.share) { navigator.share({ title: 'MeowRun: Street Escape', text: text, url: url }).catch(function () {}); return; }
    var full = text + ' ' + url;
    function fallback() { toast('COPY THIS: ' + url, true); }
    try { navigator.clipboard.writeText(full).then(function () { toast('CHALLENGE COPIED!', true); }, fallback); } catch (e) { fallback(); }
  }
  function toast(txt, small) { toastEl.textContent = txt; toastEl.classList.remove('show'); toastEl.classList.toggle('small', !!small); void toastEl.offsetWidth; toastEl.classList.add('show'); }
  function flash(red) { var f = $('flash'); f.classList.toggle('red', !!red); f.classList.add('on'); setTimeout(function () { f.classList.remove('on'); }, 60); }
  var hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
  var styleCache = {};
  function setStyle(el, key, prop, v) { if (styleCache[key] !== v) { styleCache[key] = v; el.style[prop] = v; } }   // skip DOM writes when nothing changed
  function barW(el, key, f) { setStyle(el.querySelector('i'), key, 'width', (Math.round(Math.max(0, Math.min(1, f)) * 200) / 2) + '%'); }

  /* ---------- run lifecycle ---------- */
  function dropObs(o) { scene.remove(o.mesh); if (o.mrig) o.mesh.traverse(function (m) { if (m.isSkinnedMesh) m.skeleton.dispose(); }); }      // (a horse or a camel has joints of its own: they are let go with it)
  function clearEntities() { clearWeds(); clearRoads(); bakerOff();
    obstacles.forEach(dropObs); obstacles.length = 0;
    pickups.forEach(function (p) { releasePickup(p); }); pickups.length = 0;
    particles.clear(); dust.clear(); spray.clear();
    xings.forEach(function (x) { scene.remove(x.mesh); }); xings.length = 0;
    FEAT.forEach(function (f) { scene.remove(f.mesh); }); FEAT.length = 0; if (world) world.setGround(null); G.ground = 0; G.hadFeat = true;
  }
  /* ---------- opening cinematic: petting the cat on a street corner, dogs sneak up and bark,
     the cat goes into the carrier and the runner sprints off while the camera swings behind him ---------- */
  var INTRO_T = 2.5, IN = { t: 0, t0: 0, dz0: 7.5, spin: false, from: new T.Vector3(), fromLook: new T.Vector3(), barked: false, meowed: false, ran: false };
  function setCatHeld(held) {
    var c = runner.cat, u = c.userData;
    u.inCarrier = !held;
    u.bust(!held);
    runner.rimPaws.forEach(function (rp) { rp.visible = !held; });
    if (!held) { c.position.set(0, runner.catBaseY, runner.catBaseZ); c.rotation.set(0, 0, 0); }
  }
  /* ---------- village stages: every 800 m the street turns into the next place (looping after the 5th). The scenery switches ~130 m early,
     so the new houses / fields are already in view when the banner drops. ---------- */
  var ORD = Ent.STAGE_ORDER, ROUND = ORD.length;
  function idAt(si) { return ORD[((si % ROUND) + ROUND) % ROUND]; }                        // which place is the si-th stretch of 800 m
  var STAGE_LEN = 800;
  function arNum(n) { return String(n); }
  function stageTick() {
    var ws = idAt(Math.floor((G.dist + 130) / STAGE_LEN));
    if (ws !== world.stage()) world.setStage(ws);
    var si = Math.floor(G.dist / STAGE_LEN), cur = idAt(si);
    if (cur !== G.stage) {
      G.stage = cur; for (var sk = 0; sk <= si && sk < ROUND; sk++) G.seen[ORD[sk]] = 1; G.stageMax = ORD[Math.min(si, ROUND - 1)]; var newPic = albumAdd(cur);
      var nm = Ent.STAGE_NAMES[cur], el = $('stageBan');
      if (el) { el.querySelector('small').textContent = L('المرحلة ', 'STAGE ') + arNum(si + 1) + (newPic ? L(' · صورة جديدة 📷', ' · NEW PHOTO 📷') : ''); el.querySelector('b').textContent = L(nm[0], nm[1]); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
      if (newPic && si > 0) Sfx.photo(); else if (si > 0) Sfx.power();
      if (EV_PLACE[cur]) evWant(EV_PLACE[cur], 40, 1.2);                       // good for as long as he is still in that place
    }
  }
  function resetRun() {
    stageExit();
    clearEntities(); catBack(); sayBoy.t = sayCat.t = 0; heroSay.t = 0; G.sayT = 0; G.gestT = 0;
    G.coinChain = 0; G.clockT = 0; G.nightOn = false; G.dayT0 = 0; G.nightHint = 0; G.cdT = 0; P.jumpBuf = 0; P.fastFall = false; if ($('countdown')) $('countdown').classList.add('hidden'); G.carHit = 0; G.dist = 0; G.score = 0; G.runCoins = 0; G.mult = 1; G.speedMul = 1; G.spawnGap = 6;
    G.meow = meowStart(); G.meowCoins = 0; G.coinBonus = 0; G.runJumps = 0; G.bankedCoins = 0; G.nextPower = 160; G.evUsed = {}; G.chantDone = {}; G.chantAt = {}; G.scSpawn = {}; Sfx.chantStop(); G.evCount = 0; G.nextEvent = 380 + Math.random() * 260; G.nextCrate = 120 + Math.random() * 120; G.whisk = 0; G.whiskT = 0; G.whiskBest = 0; G.revived = false; G.hits = 0; G.stumbles = 0; G.t = 0; G.bubbleT = 0; G.lastMeow = -9; G.lastAnyMeow = -99; G.lastFlutter = -99;
    G.stage = -1; G.stageMax = 0; G.seen = {}; G.ruralSeen = {}; G.nextWed = 650 + Math.random() * 250; clearWeds(); clearRoads(); bakerOff(); G.goldAt = 0; G.nextBaker = 150 + Math.random() * 100; G.nextRoad = 40; G.rdN = 0; G.sgnS = -1; G.motoSaid = false; G.nextMoto = 170 + Math.random() * 60; G.nextIsl = 260 + Math.random() * 120; G.slowAt = 0; Sfx.wedLoop(0); Sfx.motoLoop(0, 0, 1); G.nextFeat = 380 + Math.random() * 120; G.featN = Math.random() < 0.5 ? 0 : 1; G.featEnd = null; G.tunK = 0; G.camG = 0; G.camC = 0; if (world.stage() !== 0) world.setStage(0, true);
    wxReset(); G.letterGot = [false, false, false, false]; G.letterLive = false; G.nextLetter = 130; HV.active = false; HV.t = 0; HV.charges = 1; HV.k = 0; HV.jumps = 0; HV.flip = 0; if (HV.grp) HV.grp.visible = false; refreshLetters(); tutStop(false);
    P.lane = 0; P.x = 0; P.y = 0; P.vy = 0; P.grounded = true; P.slideT = 0; P.wantSlide = false; P.invuln = 0; P.magnet = 0; P.dbl = 0; P.sneakers = 0; P.shield = false; P.shieldT = 0; P.stumbleT = 0; G.adUsed = false; ADS.pending = null;
    runner.root.rotation.set(0, 0, 0); runner.root.visible = true; runner.cat.visible = true;
    Ent.applySkin(runner.cat, skinById(curCat())); Ent.applyRunner(runner, runnerById(curRunner())); Sfx.catId = curCat();
  }
  /* ---------- the street: fetched and built once the start screen is showing. A run asked for before that waits here, with a real percentage ---------- */
  var STREET = { ready: false, wanted: null, pct: 0 };
  function streetSay(p) {
    STREET.pct = p; var el = $('streetWait'); if (!el) return;
    el.querySelector('b').textContent = (save.lang === 'en' ? 'Getting the street ready… ' : 'بنجهّز الشارع… ') + p + '%';
  }
  function streetAsk(forceStory) {
    STREET.wanted = { s: forceStory };
    if ($('streetWait')) return;
    var d = document.createElement('div'); d.id = 'streetWait'; d.dir = save.lang === 'en' ? 'ltr' : 'rtl'; d.innerHTML = '<b></b>'; document.body.appendChild(d); streetSay(STREET.pct);
  }
  function steps(g, from, to) {                                      // runs a long piece of building a little at a time, so the start screen never stands still
    return new Promise(function (ok, no) {
      var n = 0, end = performance.now();
      (function go() {
        try {
          var t = performance.now(), r, turn = STREET.wanted ? 90 : Math.max(24, Math.min(90, t - end));      // on a slow phone the building gets as much time as the drawing
          do { r = g.next(); n++; } while (!r.done && performance.now() - t < turn);
          if (r.done) { ok(r.value); return; }
          streetSay(Math.round(from + (to - from) * (1 - Math.exp(-n / 60)))); end = performance.now(); setTimeout(go, 8);
        } catch (e) { no(e); }
      })();
    });
  }
  function buildStreet() {
    var files = (window.__later || []).slice(), breathe = function () { return new Promise(function (r) { setTimeout(r, 60); }); };
    var got = 0, ALL = 6334474;                                       // bytes of the three figure files: the percentage counts what really arrived
    Promise.all(files.map(function (u) {
      var mine = 0;
      return fetch(u).then(function (r) {
        if (!r.ok) throw new Error(u + ' ' + r.status);
        if (!r.body) return r.arrayBuffer();
        var rd = r.body.getReader();
        return (function more() {
          return rd.read().then(function (x) {
            if (x.done) return;
            mine += x.value.length; got += x.value.length; streetSay(Math.min(75, Math.round(75 * got / ALL)));
            return more();
          });
        })();
      }).catch(function (e) { got -= mine; throw e; });
    })).then(function () { window.__streetGot = true; Sfx.loadVoices('sfx', 1);      // boot.js saves the game on the phone from here
                                                                       // run them in the listed order, a breath between each so the screen stays alive
      return files.reduce(function (p, u, i) {
        return p.then(function () {
          return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = function () { streetSay(76 + i * 2); ok(); }; s.onerror = function () { s.remove(); no(new Error(u)); }; document.body.appendChild(s); }).then(breathe);
        });
      }, Promise.resolve());
    }).then(function () {
      return steps(Ent.createWorld(scene, renderer), 80, 92);
    }).then(function (w) {
      world = w; airLife = Flora.air(scene); if (window.__cd) window.__cd.world = world; streetSay(92); return breathe();
    }).then(function () { return steps(warmShaders(), 92, 99); }).then(function () {
      STREET.ready = true; streetSay(100);
      var w = STREET.wanted, el = $('streetWait'); STREET.wanted = null; if (el) el.remove();
      if (w && (G.state === 'menu' || G.state === 'over')) startRun(w.s);
    }).catch(function (e) {                                                        // a file was lost on the way: try again in a moment
      console.error(e); STREET.tries = (STREET.tries || 0) + 1; if (!world) setTimeout(buildStreet, Math.min(60000, 3000 * STREET.tries * STREET.tries));      // 3 s, 12 s, 27 s ... never a storm of downloads
    });
  }
  (function soon() { if (document.getElementById('splash') || !window.__gameUp) setTimeout(soon, 200); else setTimeout(buildStreet, 400); })();
  function startRun(forceStory) { if (!STREET.ready) { streetAsk(forceStory); return; } callsReset(); evReset(); Sfx.voiceStop(); winPreload(); Sfx.voicesFor(curRunner(), true); Sfx.loadChants('sfx');                             // the stadium crowds (the two biggest sounds) are fetched while he runs: the stadium is minutes away
   
    if (forceStory !== false) { startStory(); return; }
    Sfx.init(); Sfx.resume();
    resetRun();
    G.state = 'intro'; G.speed = 0; G.dogTimer = 0; G.dogZ = 7.5;
    IN.t = 0; IN.t0 = 0; IN.dz0 = 7.5; IN.spin = false; IN.rescue = false; IN.barked = IN.meowed = IN.ran = false;
    IN.from.copy(camera.position); IN.fromLook.copy(camLook);
    dogs.forEach(function (d, i) { d.root.position.x = i ? 1.45 : -1.45; d.bark = 0; d.barkT = 0; });
    setCatHeld(true);
    showScreen(null); $('hud').classList.add('hidden'); $('skipHint').classList.remove('hidden');
    Music.start();
  }
  function beginPlaying(skipped) {
    if (perk('startShield')) { P.shield = true; P.shieldMax = P.shieldT = upDur('shield'); }
    if (perk('startMagnet')) { P.magnetMax = P.magnet = 5 * lvK(); }
    if (perk('startSneakers')) { P.sneakersMax = P.sneakers = 8 * lvK(); }
    if (perk('startDbl')) { P.dblMax = P.dbl = 12 * lvK(); }
    heroEntrance();
    G.state = 'playing'; setCatHeld(false);
    P.y = 0; P.vy = 0; P.grounded = true; G.speed = 14; G.camBlend = 1;
    G.dogTimer = 4; G.barkT = skipped ? 0.25 : 0.7; G.sayT = 22;
    if (skipped) G.dogZ = 3;
    G.lastAnyMeow = G.t;                                              // no meow in the first seconds of a run
    showScreen(null); $('skipHint').classList.add('hidden'); G.peekCd = 9 + Math.random() * 3; catLove(2.4, 7, false); Sfx.heart();
    var tut = !save.tutDone && !G.trial; openingGold(tut); if (tut) { tutStart(); G.dogTimer = 0; }
  }

  /* ---------- opening scene "The sleeping dog" (full once each time the game is opened, a shorter cut after that; one tap skips it).
     Two big dogs sleep in the road with the cat trapped behind them. He tiptoes in between them, takes her, hushes her, tiptoes back... and steps on a tin can.
     One eye opens. He smiles, says sorry, and runs. Every shot has its own camera on a tripod with one slow push: no shake, no sideways swing.
     A: the problem, over his shoulder - B: he takes her - C: the way back - D: the can - E: the eye - F: "sorry!" - G: off they go ---------- */
  var SH = { A: 0, B: 1.5, C: 3.1, D: 4.2, E: 4.75, F: 5.6, G: 7.2, END: 7.75 }, STRIDE = 0.52;
  var SC = { t: 0, built: false, root: null, cat: null, sd: [], done: {}, yaw: 0, z: 0, full: true, seen: false, zz: [], can: null };
  var S_CAT = new T.Vector3(0.12, 0, 6.1), S_CAN = new T.Vector3(0.17, 0.115, 0.95), CARR = new T.Vector3();
  function zTex(txt, col) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 128; var g = cv.getContext('2d'); g.font = '900 104px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(16,40,90,.85)'; g.strokeText(txt, 64, 68); g.fillStyle = col; g.fillText(txt, 64, 68);
    var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function buildCan() {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; var g = cv.getContext('2d'), c = new T.Group();
    g.fillStyle = '#b3261e'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#ffd25a'; g.fillRect(0, 8, 256, 9); g.fillRect(0, 111, 256, 9);
    g.font = '900 62px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = '#fff6dc'; g.fillText('فول', 64, 60); g.fillText('فول', 192, 60);
    var tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
    var tin = new T.MeshStandardMaterial({ color: 0xd9dee4, roughness: 0.3, metalness: 0.55 }), b = new T.Mesh(new T.CylinderGeometry(0.115, 0.115, 0.27, 20, 1, true), new T.MeshStandardMaterial({ map: tx, roughness: 0.4, side: T.DoubleSide }));
    c.add(b); [-1, 1].forEach(function (s) { var r = new T.Mesh(new T.TorusGeometry(0.115, 0.01, 6, 22), tin); r.rotation.x = Math.PI / 2; r.position.y = s * 0.135; c.add(r); });
    var bt = new T.Mesh(new T.CircleGeometry(0.112, 20), tin); bt.rotation.x = Math.PI / 2; bt.position.y = -0.13; c.add(bt);
    var lid = new T.Mesh(new T.CircleGeometry(0.11, 20), tin); lid.position.set(0, 0.175, -0.1); lid.rotation.x = 0.35; lid.material.side = T.DoubleSide; c.add(lid);
    var o = new T.Group(); c.rotation.z = Math.PI / 2; o.add(c); o.userData.c = c; return o;                                   // lying on its side across the way
  }
  function buildStory() {
    if (SC.built) return; SC.built = true;
    SC.root = new T.Group(); SC.root.visible = false; scene.add(SC.root);
    SC.cat = Ent.createStoryCat(skinById(save.skin)); SC.cat.rotation.order = 'YXZ'; SC.cat.scale.setScalar(1.1); SC.root.add(SC.cat);
    SC.sd = [Ent.createDog(0), Ent.createDog(1)];
    SC.sd.forEach(function (d) { var sh = Ent.softShadow(0.75); sh.scale.set(1, 1.5, 1); d.root.add(sh); SC.root.add(d.root); });
    SC.can = buildCan(); SC.root.add(SC.can);
    var zt = zTex('z', '#dff1ff'); for (var i = 0; i < 6; i++) { var s = new T.Sprite(new T.SpriteMaterial({ map: zt, transparent: true, depthWrite: false })); s.visible = false; SC.root.add(s); SC.zz.push(s); }
    SC.bang = new T.Sprite(new T.SpriteMaterial({ map: bangTex(), transparent: true, depthTest: false })); SC.bang.visible = false; SC.bang.renderOrder = 12; SC.root.add(SC.bang);
  }
  function bangTex() {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; var g = cv.getContext('2d'), i; g.translate(128, 96); g.beginPath();
    for (i = 0; i < 24; i++) { var a = i * Math.PI / 12, k = i % 2 ? 0.7 : 1; g.lineTo(Math.cos(a) * 124 * k, Math.sin(a) * 92 * k); } g.closePath(); g.fillStyle = '#ffd02e'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#b3261e'; g.stroke();
    g.font = '900 62px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = '#b3261e'; g.fillText('طاخ!', 0, 4);
    var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function hideStory() {
    runner.root.visible = true; if (SC.root) SC.root.visible = false; bubble.visible = false; growlBubble.visible = false; Sfx.sneakStop();
    runner.torso.rotation.x = 0; runner.head.rotation.z = 0; runner.feet.forEach(function (f) { f.rotation.x = 0; }); runner.elbows.forEach(function (e) { e.rotation.z = 0; });
  }
  function startStory() {
    Sfx.init(); Sfx.resume(); resetRun(); buildStory();
    Ent.applySkin(SC.cat, skinById(curCat())); SC.cat.userData.fish.visible = false;
    SC.full = !SC.seen; SC.seen = true; SC.root.visible = true; SC.t = SC.full ? 0 : SH.C + 0.3; SC.done = {}; SC.stepN = Math.floor(heroZ(SC.t) / STRIDE); SC.can.userData.c.scale.set(1, 1, 1); SC.can.rotation.set(0, 0.25, 0); SC.can.position.copy(S_CAN); SC.bang.visible = false;
    G.state = 'story'; G.speed = 0; G.dogTimer = 0; G.bubbleT = 0; setCatHeld(false); runner.cat.visible = false; P.x = 0; P.y = 0;
    showScreen(null); $('hud').classList.add('hidden'); $('skipHint').classList.remove('hidden');
    Music.stop(true); Sfx.sneak(SH.D + 0.12 - SC.t);                 // a quiet tiptoe tune plays until the can; then silence, and the running music comes in with his first step
  }
  function skipStory() {
    if (G.state !== 'story') return;
    hideStory(); Voice._duckUntil = 0; Voice.unduck(0); Music.start(); runner.cat.visible = true; runner.root.rotation.set(0, 0, 0); P.lane = 0; P.x = 0; P.y = 0; G.fov = G.baseFov; beginPlaying(true);
  }
  function endStoryToIntro() {
    hideStory(); Music.start(); runner.cat.visible = true;
    G.state = 'intro'; G.speed = 0; G.dogTimer = 0; G.dogZ = 3.3; G.bubbleT = 0;
    IN.t = IN.t0 = 1.28; IN.dz0 = 3.3; IN.spin = false; IN.rescue = true; IN.barked = IN.meowed = true; IN.ran = false;
    IN.from.copy(camera.position); IN.fromLook.copy(camLook);
    P.x = 0; P.y = 0; P.lane = 0;
    dogs.forEach(function (d, i) { d.root.position.x = SC.sd[i].root.position.x; d.bark = 0; d.barkT = 0.5; });
  }
  function once(k, at) { if (SC.done[k] || SC.t < at || SC.t > at + 0.5) return false; SC.done[k] = 1; return true; }
  function seg(t, a, b) { return smooth01((t - a) / (b - a)); }
  /* where he is on the road and how far he has crept (his feet follow the distance, so they never slide) */
  function heroZ(t) {
    if (t < SH.B) return -0.7 + 2.5 * (t / SH.B);
    if (t < SH.C) return 3.65 + 1.62 * Math.min(1, (t - SH.B) / 0.62);
    if (t < SH.D) return 3.0 - 1.72 * ((t - SH.C) / (SH.D - SH.C));
    if (t < SH.G) return 1.28 - 0.26 * seg(t, SH.D, SH.D + 0.16);
    return 1.02 * (1 - smooth01((t - SH.G) / (SH.END - SH.G)));
  }
  function updateStory(dt) {
    SC.t += dt; var t = SC.t, u = SC.cat.userData, c = SC.cat, i, id = runnerById(curRunner()); G.speed = 0;
    runner.root.visible = true; P.x = t < SH.B ? -0.42 * (1 - smooth01(t / SH.B)) : 0; SC.z = heroZ(t);
    SC.yaw = t < SH.C ? Math.PI : 0;
    // the start he gets from the noise: up off the ground for a blink
    P.y = t > SH.D + 0.2 && t < SH.D + 0.5 ? Math.sin((t - SH.D - 0.2) / 0.3 * Math.PI) * 0.22 : 0;
    // the cat: small and still behind the dogs, up into his arm, then into the backpack as he bolts
    var got = seg(t, SH.B + 0.72, SH.B + 1.08), pack = seg(t, SH.G - 0.08, SH.G + 0.3), fw = SC.yaw ? 1 : -1, sway = Math.sin(t * 5.2) * 0.015;
    var hx = P.x + 0.31 * fw, hy = 0.98 + P.y + sway, hz = SC.z + 0.3 * fw, cs = 1.1 - 0.42 * got;
    var x = S_CAT.x + (hx - S_CAT.x) * got, y = 0.4 + (hy - 0.4) * got, z = S_CAT.z + (hz - S_CAT.z) * got, yaw = Math.PI * (1 - got), happy = t > SH.B + 1.0 && t < SH.C ? 1 : 0;
    if (t >= SH.C) yaw = Math.PI;
    if (pack > 0) { runner.carrier.getWorldPosition(CARR); x += (CARR.x - x) * pack; y += (CARR.y - y) * pack + Math.sin(pack * Math.PI) * 0.55; z += (CARR.z - z) * pack; }
    if (got <= 0) x += Math.sin(t * 60) * 0.006;
    c.visible = pack < 1; runner.cat.visible = !c.visible; c.position.set(x, y, z); c.scale.setScalar(cs); c.rotation.set(got > 0 && got < 1 ? -0.3 * Math.sin(got * Math.PI) : 0, yaw, 0);
    var hold = got > 0.3 ? 1 : 0, scare = t > SH.D + 0.12 ? 1 : 0;
    u.head.rotation.set(got <= 0 ? 0.12 : 0, got <= 0 ? Math.sin(t * 2.6) * 0.75 : scare ? 0 : Math.sin(t * 2.2) * 0.3, happy ? 0.2 : 0);           // watching one dog, then the other
    for (i = 0; i < 2; i++) u.ears[i].rotation.z = (i ? 1 : -1) * (got <= 0 || scare ? -0.8 : 0);
    u.blush[0].visible = u.blush[1].visible = !!happy; u.blushM.opacity = 0.5; u.look((happy ? 1 - 0.9 * seg(t, SH.B + 1.0, SH.B + 1.16) : scare ? 1.2 : 1.06) * u.blink(t));
    var lg = hold * 0.5; u.legs[0].rotation.x = u.legs[1].rotation.x = -lg; u.legs[2].rotation.x = u.legs[3].rotation.x = lg; u.tail.rotation.z = Math.sin(t * (scare ? 14 : 3.5)) * (scare ? 0.2 : 0.35);
    // sounds and lines, each on its own beat
    var stepN = Math.floor(SC.z / STRIDE); if (stepN !== SC.stepN && t < SH.D && !(t > SH.B + 0.66 && t < SH.C)) Sfx.tip(); SC.stepN = stepN;
    if (once('hush', SH.B + 0.78)) { heroSpeakText('ششش! تعالي معايا بالراحة.', id.male, 'ar', 'hush_' + id.id + '_ar', id.id); Sfx.sneakDip(1.7); }
    if (once('heart', SH.B + 1.0)) spawnHearts(3, true);
    if (once('can', SH.D + 0.12)) { Sfx.sneakStop(); Sfx.can(); buzz(35); dust.burst(S_CAN.x, 0.06, S_CAN.z, 0xd9cdb5, 8, 1.8, 0.7); }
    if (once('growl', SH.E + 0.42)) Sfx.growl();
    if (once('sorry', SH.F + 0.3)) heroSpeakText('معلش يا رجالة! كمّلوا نوم!', id.male, 'ar', 'sorry_' + id.id + '_ar', id.id);
    if (once('bark', SH.G - 0.14)) { Sfx.bark(true); buzz(40); }
    if (once('run', SH.G)) { Music.start(); Sfx.whoosh(); dust.burst(0, 0.08, 1.1, 0xd9cdb5, 14, 2.6, 1.1); }
    // the can: flattened under his shoe, then it skids away
    var cr = seg(t, SH.D + 0.08, SH.D + 0.15), sk = Math.max(0, Math.min(1, (t - SH.D - 0.24) / 0.7)), so = 1 - Math.pow(1 - sk, 3);
    SC.can.userData.c.scale.set(1 - 0.62 * cr, 1 + 0.12 * cr, 1 + 0.2 * cr); SC.can.position.set(S_CAN.x + so * 0.95, S_CAN.y * (1 - 0.62 * cr) + Math.abs(Math.sin(sk * Math.PI * 2)) * 0.07 * (1 - sk), S_CAN.z - so * 0.35); SC.can.rotation.y = 0.25 + so * 7;
    var bk = (t - SH.D - 0.1) / 0.5; SC.bang.visible = bk > 0 && bk < 1; if (SC.bang.visible) { var bz = 0.44 * Math.min(1, 0.4 + bk * 5) * (1 + 0.12 * Math.max(0, 1 - bk * 5)); SC.bang.position.set(0.5, 0.52, S_CAN.z - 0.3); SC.bang.scale.set(bz * 1.33, bz, 1); SC.bang.material.opacity = Math.min(1, (1 - bk) * 5); }
    // the dogs: asleep, one eye, up on their feet, and after him
    var gone = seg(t, SH.G, SH.END);
    SC.sd.forEach(function (d, k) {
      var sg = k ? 1 : -1, wake = seg(t, SH.F + 0.35 + k * 0.22, SH.F + 1.0 + k * 0.22);
      Ent.sleepDog(d, t + k * 1.3, k, wake, k ? seg(t, SH.F + 0.2, SH.F + 0.4) : seg(t, SH.E + 0.3, SH.E + 0.42), k ? 0 : seg(t, SH.E + 0.12, SH.E + 0.3), gone, t > SH.G - 0.2 ? 1 : 0);
      d.root.position.set(sg * (1.02 + 0.43 * gone), 0, 3.05 + k * 0.12 + (0.25 + k * 0.58) * gone); d.root.rotation.y = sg * (0.2 - 0.14 * wake) * (1 - gone);
    });
    for (i = 0; i < 6; i++) {                                                   // z z z, drifting up from each sleeping head
      var s = SC.zz[i], kk = i % 2, q = (t * 0.55 + (i >> 1) / 3 + kk * 0.17) % 1, hd = SC.sd[kk].root.position, on = t < SH.D + 0.12; s.visible = on; if (!on) continue;
      s.position.set(hd.x + (kk ? 1 : -1) * (0.1 + q * 0.42) + Math.sin(q * 7 + i) * 0.05, 0.85 + q * 1.15, hd.z - 0.85); var zs = 0.16 + q * 0.26; s.scale.set(zs, zs, 1); s.material.opacity = Math.min(1, q * 5) * (1 - q * q);
    }
    if (t >= SH.END) endStoryToIntro();
  }
  /* his acting. Every joint is set here, on top of the plain standing pose; when he bolts he blends into the normal run */
  function poseStory() {
    var t = SC.t, r = runner, S = r.shoulders, E = r.elbows, H = r.hips, K = r.knees, F = r.feet, i;
    if (t >= SH.G + 0.1) { for (i = 0; i < 2; i++) { F[i].rotation.x = 0; } return; }
    var creep = t < SH.B + 0.62 ? 1 - seg(t, SH.B + 0.5, SH.B + 0.66) : t < SH.C ? 0 : 1 - seg(t, SH.D + 0.02, SH.D + 0.14);
    var ph = SC.z / STRIDE * Math.PI, got = seg(t, SH.B + 0.72, SH.B + 1.0), kneel = seg(t, SH.B + 0.52, SH.B + 0.72) * (1 - seg(t, SH.B + 0.8, SH.B + 1.1)), arm = t >= SH.C ? 1 : got;
    var still = t > SH.D + 0.14 ? 1 : 0, fr = seg(t, SH.D + 0.16, SH.D + 0.3), y = 0.95 - 0.07 * creep - 0.42 * kneel, wide = 0;
    r.rig.rotation.x = -0.1 * creep - 0.12 * kneel; r.torso.rotation.set(-0.16 * creep - 0.3 * kneel, 0, 0);
    r.head.rotation.set(0.1 * creep, 0, 0);
    for (i = 0; i < 2; i++) {
      var s = Math.sin(ph + (i ? Math.PI : 0)), up = Math.max(0, Math.cos(ph + (i ? Math.PI : 0))), sd = i ? 1 : -1;
      if (t < SH.C) { up = Math.max(0, -Math.cos(ph + (i ? Math.PI : 0))); s = -s; }                                     // walking the other way: the same step, seen from his own side
      H[i].rotation.x = creep * (0.18 + s * 0.42 + up * 0.75) + kneel * (i ? 1.65 : 0.55); K[i].rotation.x = -creep * (0.36 + up * 1.25) - kneel * (i ? 1.75 : 2.0) - 0.05; F[i].rotation.x = -0.5 * creep * (1 - up * 0.5);      // up on his toes, knees high
      H[i].rotation.z = sd * 0.04;
      S[i].rotation.x = creep * (0.55 - s * 0.22) + kneel * 1.25; S[i].rotation.z = sd * creep * (0.62 + 0.08 * Math.sin(ph)); E[i].rotation.x = 0.2 + creep * 1.0 + kneel * 0.2;
    }
    y += 0.05 * creep * Math.abs(Math.sin(ph));
    if (arm > 0) { S[0].rotation.x += (0.62 - S[0].rotation.x) * arm; S[0].rotation.z += (0.3 - S[0].rotation.z) * arm; E[0].rotation.x += (1.5 - E[0].rotation.x) * arm; }       // she sits on his left arm
    // "shhh": a finger to his lips, first to her, then on the way out to us
    var sh = seg(t, SH.B + 0.98, SH.B + 1.18) * (1 - seg(t, SH.C + 0.42, SH.C + 0.66)); if (sh > 0) { S[1].rotation.x += (1.3 - S[1].rotation.x) * sh; S[1].rotation.z += (-0.86 - S[1].rotation.z) * sh; E[1].rotation.x += (1.75 - E[1].rotation.x) * sh; r.head.rotation.x += 0.08 * sh; r.head.rotation.z = -0.1 * sh * (t < SH.C ? 1 : 0); }
    if (t < SH.B) r.head.rotation.y = Math.sin(t * 3.1) * 0.45 * creep;                                                  // checking both dogs
    if (still) {
      // caught: shoulders up to his ears, one foot on the can; a slow look back; then the brave smile and a small wave
      var look = seg(t, SH.F + 0.0, SH.F + 0.24) * (1 - seg(t, SH.F + 0.62, SH.F + 0.86)), wave = seg(t, SH.F + 0.4, SH.F + 0.62) * (1 - seg(t, SH.G - 0.24, SH.G - 0.08)), shr = fr * (1 - seg(t, SH.F + 0.3, SH.F + 0.55));
      wide = fr; H[1].rotation.x = 0.35 * fr; K[1].rotation.x = -0.42 * fr; H[0].rotation.x = -0.12 * fr; K[0].rotation.x = -0.12; y -= 0.035 * fr;
      S[1].rotation.x = 0.35 * shr; S[1].rotation.z = 0.95 * shr; E[1].rotation.x = 0.35 + 0.5 * shr; r.head.rotation.x = -0.1 * shr;
      r.head.rotation.y = 1.25 * look; r.torso.rotation.y = 0.55 * look; r.torso.rotation.x = 0.06 * fr;
      if (wave > 0) { S[1].rotation.x += (2.35 - S[1].rotation.x) * wave; S[1].rotation.z += (0.55 + Math.sin(t * 15) * 0.2 - S[1].rotation.z) * wave; E[1].rotation.x += (0.75 + Math.sin(t * 15 + 0.8) * 0.28 - E[1].rotation.x) * wave; r.head.rotation.z = 0.14 * wave; r.head.rotation.x += 0.06 * wave; }
      var off = seg(t, SH.G - 0.12, SH.G + 0.1); if (off > 0) { y -= 0.1 * Math.sin(off * Math.PI); r.torso.rotation.x -= 0.22 * off; H[1].rotation.x += 0.7 * off; K[1].rotation.x -= 0.9 * off; S[0].rotation.x += 1.9 * off; }
    }
    r.rig.position.y = y;
  }
  /* the camera of each shot: from, to (one slow push), what it looks at, and the lens. Portrait is the main one; a wide screen stands a little closer */
  var SHOTS = [
    { a: 'A', b: 'B', p: [1.6, 2.45, -5.0], q: [1.25, 2.1, -4.0], l: [-0.1, 0.75, 2.4], m: [-0.1, 0.7, 2.8], f: 52 },
    { a: 'B', b: 'C', p: [1.75, 1.45, 9.7], q: [1.35, 1.4, 8.95], l: [0.05, 0.9, 5.2], m: [0.1, 1.08, 5.25], f: 46 },
    { a: 'C', b: 'D', p: [-0.75, 1.2, -3.3], q: [-0.55, 1.2, -3.0], l: [0, 1.0, 2.2], m: [0, 0.98, 1.5], f: 50 },
    { a: 'D', b: 'E', p: [1.15, 0.5, -1.15], q: [1.1, 0.48, -1.05], l: [0.14, 0.36, 0.98], m: [0.14, 0.36, 0.98], f: 44 },
    { a: 'E', b: 'F', p: [-0.5, 1.0, -0.6], q: [-0.58, 0.92, -0.2], l: [-0.87, 0.46, 2.1], m: [-0.87, 0.46, 2.1], f: 42 },
    { a: 'F', b: 'G', p: [-0.42, 1.55, -4.0], q: [-0.34, 1.5, -3.6], l: [-0.02, 1.05, 1.5], m: [-0.02, 1.08, 1.5], f: 48 },
    { a: 'G', b: 'END', p: [0, 2.5, 8.6], q: [0, 3.1, 8.9], l: [0, 1.0, -2], m: [0, 1.0, -4], f: 60 }
  ];
  function storyCam(aspect) {
    var t = SC.t, s = SHOTS[0], i; for (i = 0; i < SHOTS.length; i++) if (t >= SH[SHOTS[i].a]) s = SHOTS[i];
    var k = smooth01((t - SH[s.a]) / (SH[s.b] - SH[s.a])), w = aspect > 1 ? { E: 0.55, B: 1, D: 1 }[s.a] || 0.8 : 1;
    camLook.set(s.l[0] + (s.m[0] - s.l[0]) * k, s.l[1] + (s.m[1] - s.l[1]) * k, s.l[2] + (s.m[2] - s.l[2]) * k);
    camPos.set(s.p[0] + (s.q[0] - s.p[0]) * k, s.p[1] + (s.q[1] - s.p[1]) * k, s.p[2] + (s.q[2] - s.p[2]) * k); if (w < 1) camPos.sub(camLook).multiplyScalar(w).add(camLook);
    G.fov = s.f;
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
    if (!IN.meowed && t >= 1.05) { IN.meowed = true; runner.react.meowT = 0.55; }
    // surprised hop
    P.y = (t > 0.92 && t < 1.27) ? Math.sin((t - 0.92) / 0.35 * Math.PI) * 0.5 : 0;
    // sprint off
    if (t >= 1.4) {
      if (!IN.ran) { IN.ran = true; Sfx.whoosh(); }
      G.speed = 14 * smooth01((t - 1.4) / 0.8);
      G.dogZ += ((camera.aspect < 1 ? 2.9 : 1.9) - G.dogZ) * Math.min(1, dt * 2.5);
    }
    if (t >= INTRO_T) beginPlaying(false);
  }
  /* pose overrides for the intro (arms cradling + petting the cat, toss over the shoulder) */
  var HOLD_POS = new T.Vector3(0, -0.24, -0.6), BACK_POS = new T.Vector3(0, 0.088, 0.035);
  /* hero dances (u = seconds into the dance, w = blend weight so it eases in and out of the stand pose).
     Returns an extra Y spin for the whole body. */
  function sm01(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function poseDance(id, u, w) {
    var r = runner, H = r.hips, K = r.knees, S = r.shoulders, E = r.elbows, rig = r.rig, to = r.torso, hd = r.head;
    var L = function (a, b, k) { return a + (b - a) * k; };
    var set = function (o, k, v) { o[k] = o[k] * (1 - w) + v * w; };
    var spin = 0, TAU = Math.PI * 2;
    to.rotation.z = 0; rig.position.x = 0; rig.rotation.z = 0;
    if (r.hat) { r.hat.position.set(0, 0.17, 0); r.hat.rotation.set(-0.06, 0, 0); }
    if (id === 'aria') {
      // pop star: tip-toe 360° spin with both arms up, then hip-sway claps on the beat
      var sp = sm01(u / 1.0), k = sm01((u - 0.95) / 0.25), cb = (u - 1.1) * TAU * 2.6, open = 0.5 + 0.5 * Math.cos(cb), hop = Math.max(0, Math.sin(cb / 2));
      spin = TAU * sp * w;
      set(rig.position, 'y', L(1.0 + Math.sin(sp * Math.PI) * 0.06, 0.93 + hop * 0.05, k));
      set(H[0].rotation, 'x', L(-0.05, 0.08 + hop * 0.2, k)); set(H[1].rotation, 'x', L(0.35, 0.08, k));
      set(K[0].rotation, 'x', L(-0.05, -0.12 - hop * 0.35, k)); set(K[1].rotation, 'x', L(-0.9, -0.12, k));
      set(to.rotation, 'z', L(0, Math.sin(cb / 2) * 0.16, k)); set(to.rotation, 'y', L(0, Math.sin(cb / 2) * 0.12, k));
      set(S[0].rotation, 'x', L(2.9, 1.35, k)); set(S[1].rotation, 'x', L(2.9, 1.35, k));
      set(S[0].rotation, 'z', L(-0.3, L(0.32, -0.55, open), k)); set(S[1].rotation, 'z', L(0.3, L(-0.32, 0.55, open), k));
      set(E[0].rotation, 'x', L(0.3, 0.55, k)); set(E[1].rotation, 'x', L(0.3, 0.55, k));
      set(hd.rotation, 'x', L(-0.2, 0.0, k)); set(hd.rotation, 'z', L(0, -Math.sin(cb / 2) * 0.14, k));
    } else if (id === 'leo') {
      // Finn: swings in on a jungle rope (right hand up), lands, then tips his hat with a little bow
      var sw = 1 - sm01((u - 0.9) / 0.35), ang = Math.sin(u * 5.2) * 0.42 * sw, ld = sm01((u - 1.25) / 0.25), tip = Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 1.4) / 0.9)));
      set(rig.position, 'y', 0.95 + 0.22 * sw); set(rig.position, 'x', -Math.sin(ang) * 0.5);
      set(rig.rotation, 'z', ang);
      set(H[0].rotation, 'x', L(0.6 + Math.sin(u * 5.2) * 0.3, 0.04, 1 - sw)); set(H[1].rotation, 'x', L(0.9 - Math.sin(u * 5.2) * 0.3, -0.04, 1 - sw));
      set(K[0].rotation, 'x', L(-0.9, -0.06 - (1 - ld) * 0.5, 1 - sw)); set(K[1].rotation, 'x', L(-1.3, -0.06 - (1 - ld) * 0.5, 1 - sw));
      set(S[1].rotation, 'x', L(3.05, 2.35, 1 - sw)); set(S[1].rotation, 'z', L(0.1, 0.25, 1 - sw)); set(E[1].rotation, 'x', L(0.15, 1.95, 1 - sw));
      set(S[0].rotation, 'x', L(0.8, 0.15 + tip * 0.4, 1 - sw)); set(S[0].rotation, 'z', L(-0.9, -0.15, 1 - sw)); set(E[0].rotation, 'x', L(0.3, 0.6 + tip * 0.6, 1 - sw));
      set(to.rotation, 'x', L(0, 0.3 * tip, 1 - sw)); set(hd.rotation, 'x', L(-0.15, 0.25 * tip, 1 - sw));
      if (r.hat) { r.hat.position.y = 0.17 + tip * 0.12 * w; r.hat.position.z = -tip * 0.08 * w; r.hat.rotation.x = -0.06 - tip * 0.55 * w; }
    } else if (id === 'maya') {
      // ninja: guard stance -> spinning crescent kick -> knife-hand chop -> fist-in-palm bow
      var kq = Math.max(0, Math.min(1, (u - 0.5) / 0.7)), kick = Math.sin(Math.PI * kq), ch = sm01((u - 1.25) / 0.15), bw = sm01((u - 1.85) / 0.25);
      spin = TAU * sm01(kq) * w;
      var guard = 1 - ch;
      set(rig.position, 'y', L(0.84 + kick * 0.12, L(0.86, 0.95, bw), ch));
      set(H[0].rotation, 'x', L(0.45 - kick * 0.2, L(0.5, 0.04, bw), ch)); set(H[1].rotation, 'x', L(-0.15 + kick * 1.6, L(-0.25, -0.04, bw), ch));
      set(K[0].rotation, 'x', L(-0.8 + kick * 0.4, L(-0.8, -0.06, bw), ch)); set(K[1].rotation, 'x', L(-0.6 + kick * 0.55, L(-0.3, -0.06, bw), ch));
      set(rig.rotation, 'z', kick * 0.25);
      set(S[0].rotation, 'x', L(L(1.3, 0.3, kick), L(0.2, 1.25, bw), ch)); set(S[0].rotation, 'z', L(L(0.1, -1.2, kick), L(-0.2, 0.42, bw), ch)); set(E[0].rotation, 'x', L(L(2.0, 0.2, kick), L(1.9, 1.5, bw), ch));
      set(S[1].rotation, 'x', L(L(1.1, 0.3, kick), L(1.6, 1.25, bw), ch)); set(S[1].rotation, 'z', L(L(-0.1, 1.2, kick), L(0.1, -0.42, bw), ch)); set(E[1].rotation, 'x', L(L(2.1, 0.2, kick), L(0.05, 1.5, bw), ch));
      set(to.rotation, 'y', L(guard * 0.3, L(-0.35, 0, bw), ch)); set(to.rotation, 'x', L(0, 0.32, bw));
      set(hd.rotation, 'x', L(0, L(-0.05, 0.3, bw), ch)); set(hd.rotation, 'y', L(-guard * 0.25, 0, ch));
    } else if (id === 'nova') {
      // cosmic heroine: rises off the pedestal, twirls twice with arms floating out, then lands softly
      var lev = Math.min(sm01(u / 0.5), 1 - sm01((u - 2.0) / 0.45)), tw = sm01((u - 0.35) / 1.6), fl = Math.sin(u * 4);
      spin = TAU * 2 * tw * w;
      set(rig.position, 'y', 0.95 + lev * (0.5 + fl * 0.05));
      set(H[0].rotation, 'x', 0.1 * lev); set(H[1].rotation, 'x', -0.05 + 0.5 * lev);
      set(K[0].rotation, 'x', -0.08 - 0.1 * lev); set(K[1].rotation, 'x', -0.08 - 0.9 * lev);
      set(S[0].rotation, 'x', 0.2 + fl * 0.15); set(S[1].rotation, 'x', 0.2 - fl * 0.15);
      set(S[0].rotation, 'z', -0.15 - 1.15 * lev + Math.sin(u * 6) * 0.12 * lev); set(S[1].rotation, 'z', 0.15 + 1.15 * lev - Math.sin(u * 6) * 0.12 * lev);
      set(E[0].rotation, 'x', 0.25); set(E[1].rotation, 'x', 0.25);
      set(hd.rotation, 'x', -0.25 * lev); set(hd.rotation, 'z', Math.sin(u * 3) * 0.1 * lev); set(to.rotation, 'x', -0.1 * lev);
    } else if (id === 'dash') {
      // Atlas: sweeping royal cape flourish, chest-pounds, then a hands-on-hips power pose with his chin up
      var fq = sm01(u / 0.55), fo = sm01((u - 0.7) / 0.2), p = (u - 0.8) * TAU * 3, pd = (u > 0.8 && u < 1.75) ? 1 : 0, p0 = Math.max(0, Math.sin(p)) * pd, p1 = Math.max(0, -Math.sin(p)) * pd, pw = sm01((u - 1.75) / 0.25);
      spin = Math.sin(Math.PI * Math.min(1, u / 0.9)) * 0.7 * w;
      set(rig.position, 'y', 0.95 - fq * (1 - fo) * 0.06);
      set(H[0].rotation, 'x', L(0.04, 0.12, pw)); set(H[1].rotation, 'x', L(-0.04, -0.12, pw)); set(K[0].rotation, 'x', -0.06); set(K[1].rotation, 'x', -0.06);
      var flo = fq * (1 - fo);
      set(S[1].rotation, 'x', L(L(0.9 + p1 * 0.45, 0.8, flo), -0.2, pw)); set(S[1].rotation, 'z', L(L(-0.42, 1.7, flo), 0.6, pw)); set(E[1].rotation, 'x', L(L(1.95 - p1 * 0.3, 0.2, flo), 2.0, pw));
      set(S[0].rotation, 'x', L(0.9 + p0 * 0.45, -0.2, pw)); set(S[0].rotation, 'z', L(L(0.42, -0.3, flo), -0.6, pw)); set(E[0].rotation, 'x', L(L(1.95 - p0 * 0.3, 0.6, flo), 2.0, pw));
      set(hd.rotation, 'x', L(-0.12 + (p0 + p1) * 0.05, -0.28, pw)); set(to.rotation, 'x', L(-0.05, -0.12, pw)); set(to.rotation, 'y', flo * -0.35);
    } else {
      // Dash: hip-hop bounce on the beat, rolling shoulders and a head nod, then a big wave
      var bt = u * TAU * 2.2, dn = 0.5 + 0.5 * Math.cos(bt), wv = sm01((u - 1.1) / 0.3);
      set(rig.position, 'y', 0.95 - dn * 0.08);
      set(H[0].rotation, 'x', 0.1 + dn * 0.32); set(H[1].rotation, 'x', 0.1 + dn * 0.32);
      set(K[0].rotation, 'x', -0.15 - dn * 0.6); set(K[1].rotation, 'x', -0.15 - dn * 0.6);
      set(to.rotation, 'z', Math.sin(bt / 2) * 0.13); set(to.rotation, 'y', Math.sin(bt / 2) * 0.15);
      set(hd.rotation, 'x', 0.05 + (1 - dn) * 0.2); set(hd.rotation, 'z', -Math.sin(bt / 2) * 0.1);
      set(S[0].rotation, 'x', 0.45 + Math.sin(bt) * 0.25); set(S[0].rotation, 'z', -0.3 - Math.max(0, Math.sin(bt / 2)) * 0.25); set(E[0].rotation, 'x', 1.45);
      set(S[1].rotation, 'x', L(0.45 + Math.sin(bt + 1) * 0.25, 2.75, wv)); set(S[1].rotation, 'z', L(0.3 + Math.max(0, -Math.sin(bt / 2)) * 0.25, 0.55 + Math.sin(u * 13) * 0.3, wv));
      set(E[1].rotation, 'x', L(1.45, 0.5 + Math.sin(u * 13 + 1) * 0.35, wv));
    }
    return spin;
  }
  function poseIntro(t) {
    var it = IN.t, S = runner.shoulders, E = runner.elbows, c = runner.cat, u = c.userData;
    var toss = smooth01((it - 1.02) / 0.4);                 // 0 = in arms, 1 = in the carrier
    var hold = it < 1.02 ? 1 : 1 - smooth01((it - 1.02) / 0.25);
    if (toss < 1) {
      if (u.inCarrier) setCatHeld(true);
      c.position.lerpVectors(HOLD_POS, BACK_POS, toss); c.position.y += Math.sin(toss * Math.PI) * 1.2;
      c.rotation.set(-Math.sin(toss * Math.PI) * 0.6, Math.PI * (1 - toss), 0);
      if (it < 0.88) { u.look(0.3); u.head.rotation.z = Math.sin(t * 4.5) * 0.12; }   // content squint while petted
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
  /* ---------- home stage: the start screen and the shop show the hero in the same sunny street as the loading scene (img/street.webp). The street is not drawn at all
     there (camera layer 1 holds only the stage), so the menu is light; it is still sent to the GPU with a 1x1-pixel draw so a run starts smoothly. ---------- */
  var HOME = { on: false, id: 'kid', cat: null, warm: 3, frame: null, waveIn: 1.2, FOV: 30, splash: !!document.getElementById('splash'), drawn: 0, t0: performance.now() };
  function stageLayers(o) { o.traverse(function (c) { c.layers.enable(1); }); }
  var stageBack = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map: { value: null }, asp: { value: 1 }, py: { value: 0.4 } },
    vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = vec4(position.xy, 0.999, 1.0); }',
    /* the picture covers the screen exactly like the CSS background of the loading scene (cover, 50% / 40%); the glow and the blue foot are in the picture */
    fragmentShader: 'varying vec2 v; uniform sampler2D map; uniform float asp, py; void main() { vec2 im = vec2(860.0, 1864.0), p = vec2(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5);' +
      ' vec2 sz = im * max(asp / im.x, 1.0 / im.y), q = (p * vec2(asp, 1.0) - (vec2(asp, 1.0) - sz) * vec2(0.5, py)) / sz;' +
      ' vec3 c = texture2D(map, vec2(q.x, 1.0 - q.y)).rgb; gl_FragColor = vec4(c, 1.0); }' }));
  (function () {
    function set(im) { var x = new T.Texture(im); x.generateMipmaps = false; x.minFilter = x.magFilter = T.LinearFilter; x.needsUpdate = true; stageBack.material.uniforms.map.value = x; }
    var im = window.__street; if (im && im.complete && im.naturalWidth) { set(im); return; }
    im = new Image(); im.onload = function () { set(im); }; im.src = 'img/street.webp';
  })();
  var homeShade = new T.Group(); [[-0.2, 0, 0.5], [0.74, 0.45, 0.4]].forEach(function (a) { var s = Ent.softShadow(a[2]); s.position.set(a[0], PED_H + 0.004, a[1]); s.scale.set(1.25, 0.8, 1); s.material.opacity = 0.4; homeShade.add(s); }); scene.add(homeShade);   // they stand on the asphalt
  stageBack.frustumCulled = false; stageBack.renderOrder = -1000; stageBack.layers.set(1); scene.add(stageBack);
  [hemi, sun, rim].forEach(function (l) { l.layers.enable(1); }); [pedestal, homeShade, runner.root].forEach(stageLayers); stageLayers(particles.points);
  ['applyRunner', 'applySkin'].forEach(function (k) { var f = Ent[k]; Ent[k] = function (o, d) { var r = f.call(Ent, o, d); if (o === runner || o === runner.cat) stageLayers(runner.root); return r; }; });
  function isHome() { return G.state === 'menu' && !G.shop; }
  function loveCat() { return G.state === 'story' ? SC.cat : HOME.on && HOME.cat ? HOME.cat : runner.cat; }
  function homeCat() {
    if (!HOME.cat) { var c = HOME.cat = Ent.createStoryCat(skinById(save.skin)); c.position.set(0.74, PED_H + 0.37, 0.45); c.rotation.y = -0.18; c.visible = false; scene.add(c); }
    Ent.applySkin(HOME.cat, skinById(save.skin)); HOME.cat.userData.fish.visible = false; stageLayers(HOME.cat);
  }
  function homeShow(id) {                                          // hero + name plate; a locked hero shows the price instead of the role
    var it = runnerById(id), own = save.ownedRunners.indexOf(id) >= 0, el = $('homeTag'); HOME.id = id;
    el.querySelector('b').textContent = it.name; el.classList.toggle('locked', !own);
    el.querySelector('small').innerHTML = own ? it.role : '&#128274; <i class="coin-ic"></i>' + fmt(it.cost);
  }
  function homeStep(d) {
    var l = Ent.RUNNERS, i = 0; for (var k = 0; k < l.length; k++) if (l[k].id === HOME.id) i = k;
    var it = l[(i + d + l.length) % l.length]; homeShow(it.id); Ent.applyRunner(runner, it);
    if (save.ownedRunners.indexOf(it.id) >= 0) { save.runner = it.id; persist(); }
    prev.cat = save.skin; dance(it.id);
  }
  function homeLeave() {                                           // from the stage back to the street: one short fade hides the change of scene
    if (HOME.cat) HOME.cat.visible = false;
    if (HOME.on) { HOME.on = false; runner.cat.visible = true; runner.rimPaws.forEach(function (p) { p.visible = true; }); }
  }
  function stageExit() {
    if (G.state !== 'menu') return;
    if (!G.trial && HOME.id !== save.runner) setTimeout(function () { toast(L('بتجري بـ ' + runnerById(save.runner).ar, 'Running as ' + runnerById(save.runner).name), true); }, 500);
    homeLeave(); camera.position.set(3.3, 2.9, -4.2); camLook.set(0.1, 2.25, 0); G.fov = G.baseFov; G.shopK = 0;
    var f = $('stageFade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  }
  function homeMeasure() {                                         // where the hero has to stand on this screen: between the logo and the buttons
    var W = window.innerWidth, H = window.innerHeight, lg = $('homeLogo'), bt = $('homeBottom'), land = W > H && H <= 520; if (!bt.offsetHeight) return HOME.frame;
    var top = land ? $('homeTop').offsetTop + $('homeTop').offsetHeight + 4 : lg.offsetTop + lg.offsetHeight + 6, bot = land ? H - 14 : bt.offsetTop - 14;
    var wpp = Math.max(3.55 / Math.max(120, bot - top), 2.45 / W);
    HOME.frame = { x: land ? -(0.475 - 0.5) * W * wpp : 0, y: -0.3 + (bot - H / 2) * wpp, d: H * wpp / 2 / Math.tan(HOME.FOV * Math.PI / 360), cy: 1 - (bot - 1.75 / wpp) / H * 2 };
    return HOME.frame;
  }
  function homeUpdate(dt, t) {
    var on = isHome(), c = HOME.cat;
    if (on !== HOME.on) { if (on) { HOME.on = true; HOME.waveIn = 0.9; } else homeLeave(); }
    if (!on || !c) return;
    c.visible = true; runner.cat.visible = false; runner.rimPaws.forEach(function (p) { p.visible = false; });
    if (G.danceT <= 0 && G.waveT <= 0 && (HOME.waveIn -= dt) <= 0) { HOME.waveIn = 5.5 + Math.random() * 3; G.waveT = 1.8; }
    var u = c.userData, R = runner.react, joy = (t % 9) > 7.2 || R.petT > 0, pet = R.petT > 0 ? 1 : 0, m = R.meow || 0;
    u.head.rotation.z = Math.sin(t * (pet ? 9 : 1.7)) * (0.09 + pet * 0.05); u.head.rotation.x = -0.08 - m * 0.2; u.head.rotation.y = -0.12 + Math.sin(t * 0.9) * 0.16;
    if (u.tail) u.tail.rotation.z = Math.sin(t * 2.6) * 0.35;
    c.scale.y = 1 + Math.sin(t * 2.2) * 0.012;
    u.shut = (u.shut || 0) + ((joy ? 1 : 0) - (u.shut || 0)) * Math.min(1, dt * 12); u.look(1.06 * (1 - u.shut) * u.blink(t)); u.blush[0].visible = u.blush[1].visible = true; u.blushM.opacity = 0.18 + 0.4 * u.shut; u.mouth.visible = m > 0.04; u.mouth.scale.set(0.8, 0.12 + m * 0.75, 0.5);
  }
  /* the hero is never a mannequin on the start screen: a hand on the hip and a light bounce, then two happy jumps with an arm in the air */
  function homePose(k, free, t) {
    var S = runner.shoulders, E = runner.elbows, H = runner.hips, K = runner.knees, c = t % 4.6, j = c < 1.7 ? Math.pow(Math.sin(c / 0.85 * Math.PI), 2) : 0, up = j * k * free, st = k * (1 - up);
    function to(o, a, v, w) { o.rotation[a] += (v - o.rotation[a]) * w; }
    var b = Math.sin(t * 4.4);
    to(S[0], 'x', -0.1, st); to(S[0], 'z', -0.85, st); to(E[0], 'x', 0.35, st); E[0].rotation.z = 1.75 * st; H[0].rotation.z = -0.1 * st; H[1].rotation.z = 0.1 * st;                       // hand on the hip
    runner.rig.position.y -= (0.02 + b * 0.02) * st; to(K[0], 'x', -0.14 - b * 0.06, st); to(K[1], 'x', -0.14 - b * 0.06, st); to(H[0], 'x', 0.1 + b * 0.03, st); to(H[1], 'x', 0.1 + b * 0.03, st);
    runner.torso.rotation.z += b * 0.02 * st;
    if (up < 0.002) return;
    var L = c < 0.85 ? 0 : 1;                                       // the other knee on the second jump
    to(S[1], 'x', 2.9, up); to(S[1], 'z', 0.35, up); to(E[1], 'x', 0.25, up); to(S[0], 'x', -0.7, up); to(S[0], 'z', -0.25, up); to(E[0], 'x', 1.5, up);
    to(H[L], 'x', 1.25, up); to(K[L], 'x', -1.5, up); to(H[1 - L], 'x', -0.45, up); to(K[1 - L], 'x', -0.75, up);
    runner.root.position.y += 0.3 * up; runner.torso.rotation.z += 0.08 * up; runner.head.rotation.z += 0.1 * up;
  }
  /* New Year: on the home screen the hero holds up a board that greets the player by name */
  var BOARD = null;
  function star5(c, x, y, r, rot) { c.beginPath(); for (var i = 0; i < 10; i++) { var a = rot + i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
  function boardPaint() {
    var nick = String(save.nick || '').trim(); if (nick.length > 14) nick = nick.split(/\s+/).slice(0, 2).join(' '); var key = save.lang + '|' + nick, W = 1024, H = 620, c = BOARD.cv.getContext('2d'), en = save.lang === 'en', i;
    if (BOARD.key === key) return; BOARD.key = key;
    var g = c.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H / 2, W * 0.62); g.addColorStop(0, '#2c46b8'); g.addColorStop(0.55, '#1b2a80'); g.addColorStop(1, '#0e1650'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    [[170, H - 112, 74, '#ffb21a'], [W - 170, H - 112, 74, '#ff5d8f']].forEach(function (b) {   // painted fireworks in the corners
      c.strokeStyle = b[3]; c.lineCap = 'round'; for (var k = 0; k < 14; k++) { var a = k / 14 * Math.PI * 2, r0 = b[2] * 0.36, r1 = b[2] * (k % 2 ? 0.72 : 1); c.globalAlpha = 0.85; c.lineWidth = 5; c.beginPath(); c.moveTo(b[0] + Math.cos(a) * r0, b[1] + Math.sin(a) * r0); c.lineTo(b[0] + Math.cos(a) * r1, b[1] + Math.sin(a) * r1); c.stroke(); } c.globalAlpha = 1; });
    c.fillStyle = '#ffd766'; [[90, 62, 15], [W - 90, 62, 15], [300, 50, 10], [W - 300, 50, 10], [300, H - 60, 13], [W - 300, H - 60, 13]].forEach(function (q, k) { star5(c, q[0], q[1], q[2], k * 0.4); });
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    function line(txt, y, size, max, fill, edge, dir) {
      function F() { return '900 ' + size + 'px Cairo, Tahoma, Arial'; } c.font = F(); c.direction = dir; while (size > 40 && c.measureText(txt).width > max) { size -= 4; c.font = F(); }
      c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 10; c.shadowOffsetY = 6; c.strokeStyle = edge; c.lineWidth = 14; c.strokeText(txt, W / 2, y, max); c.shadowColor = 'transparent';
      if (Array.isArray(fill)) { var q = c.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5); q.addColorStop(0, fill[0]); q.addColorStop(1, fill[1]); fill = q; } c.fillStyle = fill; c.fillText(txt, W / 2, y, max);
    }
    line(en ? 'Happy New Year' : 'كل سنة وانت طيب', nick ? 158 : 235, 148, 745, '#ffffff', '#0b1140', en ? 'ltr' : 'rtl');
    if (nick) line(nick, 336, 172, 900, ['#fff3b0', '#ffb21a'], '#5a2a00', /[\u0600-\u06ff]/.test(nick) ? 'rtl' : 'ltr');
    line(String(NEWYEAR), nick ? 505 : 430, nick ? 112 : 180, 600, ['#d9f4ff', '#5cc4ff'], '#0b1140', 'ltr');
    BOARD.tex.needsUpdate = true;
  }
  function holdBoard(hm) {
    if (!BOARD) {
      var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 620; var tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      var W = 1.03, H = 0.622, thumbM = new T.MeshStandardMaterial({ roughness: 0.7 }), nailM = new T.MeshStandardMaterial({ color: 0xffd9cf, roughness: 0.45, emissive: 0x3a2a26 }), g = new T.Group();
      var slab = function (w, h, r, d, mat, z) { var x = w / 2, y = h / 2, p = new T.Shape(); p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.quadraticCurveTo(x, -y, x, -y + r); p.lineTo(x, y - r); p.quadraticCurveTo(x, y, x - r, y); p.lineTo(-x + r, y); p.quadraticCurveTo(-x, y, -x, y - r); p.lineTo(-x, -y + r); p.quadraticCurveTo(-x, -y, -x + r, -y);
        var geo = d ? new T.ExtrudeGeometry(p, { depth: d, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 }) : new T.ShapeGeometry(p, 6);
        if (!d) { var P0 = geo.attributes.position, U = geo.attributes.uv; for (var i = 0; i < P0.count; i++) U.setXY(i, P0.getX(i) / w + 0.5, P0.getY(i) / h + 0.5); }
        var m = new T.Mesh(geo, mat); m.position.z = z; g.add(m); };
      slab(W, H, 0.07, 0.03, new T.MeshStandardMaterial({ color: 0xf0a51e, roughness: 0.38, metalness: 0.35 }), -0.015);        // gold frame
      slab(W - 0.07, H - 0.07, 0.045, 0, new T.MeshBasicMaterial({ map: tex, toneMapped: false }), 0.03);
      [-1, 1].forEach(function (s) {                                                    // the palm sits behind the edge and four fingers curl over it to the front
        var w2 = W / 2 + 0.012, palm = new T.Mesh(new T.SphereGeometry(1, 18, 14), thumbM); palm.scale.set(0.062, 0.102, 0.056); palm.position.set(s * (w2 - 0.012), -0.08, -0.04); g.add(palm);
        [[0.044, -0.014, 0.0285, -0.004], [0.054, -0.06, 0.03, -0.003], [0.048, -0.106, 0.0285, 0], [0.034, -0.148, 0.0245, 0.005]].forEach(function (q) {
          var len = q[0], y = q[1], r = q[2], cu = new T.CatmullRomCurve3([[w2 - 0.004, y, -0.05], [w2 + 0.02, y, -0.008], [w2 + 0.014, y, 0.038], [w2 - 0.012, y + q[3] * 0.4, 0.06], [w2 - len, y + q[3], 0.047]].map(function (p) { return new T.Vector3(s * p[0], p[1], p[2]); }));
          var N = 18, R = 12, geo = new T.TubeGeometry(cu, N, r, R, false), P = geo.attributes.position, c = new T.Vector3(), v = new T.Vector3();
          for (var i = 0; i <= N; i++) { cu.getPointAt(i / N, c); for (var j = 0; j <= R; j++) { var k = i * (R + 1) + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(1 - 0.12 * i / N).add(c); P.setXYZ(k, v.x, v.y, v.z); } }
          g.add(new T.Mesh(geo, thumbM)); var e = cu.getPointAt(1), tip = new T.Mesh(new T.SphereGeometry(r * 0.88, 14, 10), thumbM); tip.position.copy(e); g.add(tip);
          var nail = new T.Mesh(new T.SphereGeometry(1, 12, 8), nailM); nail.scale.set(r * 0.56, r * 0.46, r * 0.2); nail.position.set(e.x - s * r * 0.12, e.y, e.z + r * 0.76); g.add(nail);
        }); });
      g.position.set(0, 0.3, -0.39); g.rotation.y = Math.PI; stageLayers(g); runner.torso.add(g); BOARD = { cv: cv, tex: tex, mesh: g, thumb: thumbM, key: null };
      if (document.fonts) document.fonts.load('900 60px Cairo', 'كل سنة').then(function () { BOARD.key = null; boardPaint(); });
    }
    var on = hm > 0.9 && G.danceT <= 0; if (!on) { boardOff(); return; } BOARD.mesh.visible = true;
    G.waveT = 0; boardPaint(); if (BOARD.who !== runner.def) { BOARD.who = runner.def; BOARD.thumb.color.copy(runner.mats.skin.color).lerp(new T.Color(0xffffff), 0.06); BOARD.thumb.emissive.copy(BOARD.thumb.color).multiplyScalar(0.14); }
    for (var i = 0; i < 2; i++) reach(i, i ? 1 : -1);
  }
  /* both hands take hold of the board's sides: elbows out and bent, palms behind the edge, fingers over the front (see holdBoard) */
  var _dn = new T.Vector3(0, -1, 0), _d = new T.Vector3(), _e = new T.Vector3(), _p = new T.Vector3(), _q = new T.Quaternion();
  function reach(i, s) {
    var S = runner.shoulders[i], E = runner.elbows[i], L1 = 0.34, L2 = 0.3;
    _d.set(s * 0.43, 0.24, -0.285).sub(S.position); var d = Math.min(_d.length(), L1 + L2 - 0.004); _d.normalize();
    var a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    _p.set(s, -0.3, 0.1); _p.addScaledVector(_d, -_p.dot(_d)).normalize();
    _e.copy(_d).multiplyScalar(a).addScaledVector(_p, h); _p.copy(_d).multiplyScalar(d).sub(_e).normalize();
    S.quaternion.setFromUnitVectors(_dn, _e.normalize()); _q.copy(S.quaternion).invert(); _p.applyQuaternion(_q); E.quaternion.setFromUnitVectors(_dn, _p);
  }
  function boardOff() {
    if (!BOARD || !BOARD.mesh.visible) return; BOARD.mesh.visible = false;
    runner.shoulders.concat(runner.elbows).forEach(function (o) { o.rotation.set(0, 0, 0); });          // the next pose starts from straight arms
  }
  function drawFrame() {
    if (G.state !== 'menu') boardOff();
    for (var ti = 0; ti < obstacles.length; ti++) { var tr = obstacles[ti]; if (isTrain(tr)) tr.mesh.visible = tr.mesh.position.z - tr.hit.halfD < camera.position.z - 1.7; }      // the tail of a train slides past right under the lens: gone before the lens could look inside it for one picture
    if (G.state === 'menu' && HOME.warm > 0) { HOME.warm--; tinyDraw(); }
    renderer.render(scene, camera);
  }
  /* pavements that have already passed the camera are not drawn (their wide outlines used to slip through the renderer's own check) */
  var bhD = new T.Vector3();
  function hideBehind() {
    var fwd = G.state === 'playing' && camera.getWorldDirection(bhD).z < -0.75, L = world.segs;
    for (var i = 0; i < L.length; i++) L[i].grp.visible = !(fwd && L[i].grp.position.z - Ent.SEG / 2 - 0.4 > camera.position.z);
  }
  function tinyDraw() {                                            // draw the street into one pixel: uploads whatever changed in it
    var ly = camera.layers.mask; camera.layers.set(0); renderer.getViewport(_pv); renderer.setViewport(0, 0, 1, 1);
    try { renderer.render(scene, camera); } finally { renderer.setViewport(_pv); camera.layers.mask = ly; }
  }
  btn('homePrev', function () { homeStep(-1); }); btn('homeNext', function () { homeStep(1); });
  btn('homeTag', function () { Sfx.click(); var id = HOME.id; openShop(); if (id !== prev.runner) { prev.runner = id; renderShop(true); scrollToCard('.scard[data-id="' + id + '"]'); } });
  /* ---------- love: floating hearts, the cat nuzzles / purrs / thanks the hero, and can be petted on the start screen & in the shop ---------- */
  var HEARTS = { pool: [], tex: null, v: new T.Vector3(), v2: new T.Vector3() };
  function heartTex() {
    if (HEARTS.tex) return HEARTS.tex;
    var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d');
    x.translate(32, 34); x.beginPath(); x.moveTo(0, 22); x.bezierCurveTo(-34, -2, -22, -30, 0, -12); x.bezierCurveTo(22, -30, 34, -2, 0, 22); x.closePath();
    var g = x.createRadialGradient(-8, -8, 2, 0, 0, 30); g.addColorStop(0, '#ffc2d3'); g.addColorStop(0.55, '#ff5d8f'); g.addColorStop(1, '#e0245e');
    x.fillStyle = g; x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.92)'; x.stroke();
    x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.ellipse(-12, -8, 5, 3, -0.6, 0, 7); x.fill();
    HEARTS.tex = new T.CanvasTexture(c); HEARTS.tex.colorSpace = T.SRGBColorSpace; return HEARTS.tex;
  }
  function spawnHearts(n, big) {
    if (G.shop) return;                                                    // no floating hearts over the shop title
    var head = loveCat().userData.head; head.getWorldPosition(HEARTS.v); HEARTS.v.y += 0.12;
    for (var i = 0; i < n; i++) {
      var h = null;
      for (var k = 0; k < HEARTS.pool.length; k++) if (!HEARTS.pool[k].userData.alive) { h = HEARTS.pool[k]; break; }
      if (!h) {
        if (HEARTS.pool.length >= 40) return;
        h = new T.Sprite(new T.SpriteMaterial({ map: heartTex(), transparent: true, depthTest: false, depthWrite: false })); h.renderOrder = 20; h.layers.enable(1); h.userData = {}; scene.add(h); HEARTS.pool.push(h);
      }
      var d = h.userData; d.alive = true; d.t = -i * 0.09; d.life = 1.5 + Math.random() * 0.7; d.vx = (Math.random() - 0.5) * 0.7; d.vy = 0.8 + Math.random() * 0.6;
      d.sz = (0.2 + Math.random() * 0.14) * (big ? 1.35 : 1); d.ph = Math.random() * 6;
      h.position.set(HEARTS.v.x + (Math.random() - 0.5) * 0.45, HEARTS.v.y + 0.12 + Math.random() * 0.2, HEARTS.v.z + (camera.position.z < HEARTS.v.z ? -1 : 1) * (0.2 + Math.random() * 0.15)); h.visible = false;
      if (G.state === 'story') { var hs = i % 2 ? 1 : -1; h.position.x = HEARTS.v.x + hs * (0.62 + Math.random() * 0.4); h.position.y = HEARTS.v.y - 0.1 + Math.random() * 0.4; d.vx = hs * (0.15 + Math.random() * 0.3); }      // round the two of them, never over his face
    }
  }
  function updateHearts(dt) {
    for (var i = 0; i < HEARTS.pool.length; i++) {
      var h = HEARTS.pool[i], d = h.userData; if (!d.alive) continue;
      d.t += dt; if (d.t < 0) continue;
      var k = d.t / d.life; if (k >= 1) { d.alive = false; h.visible = false; continue; }
      h.visible = true; h.position.x += (d.vx + Math.sin(d.t * 5 + d.ph) * 0.3) * dt; h.position.y += d.vy * dt * (1 - k * 0.35);
      var pop = Math.min(1, d.t * 7) * (1 + 0.12 * Math.sin(d.t * 9 + d.ph)); h.scale.set(d.sz * pop, d.sz * pop, 1);
      h.material.opacity = 1 - smooth01((k - 0.6) / 0.4); h.material.rotation = Math.sin(d.t * 4 + d.ph) * 0.25;
    }
  }
  function catLove(sec, hearts, sound) {
    var R = runner.react; R.loveT = Math.max(R.loveT || 0, sec);
    if (hearts) spawnHearts(hearts);
    if (sound && G.t - (G.lastLoveSnd || -9) > 1.1) { G.lastLoveSnd = G.t; Sfx.heart(); if (meowOk(8)) { Sfx.meow(false); R.meowT = 0.35; } }
  }
  /* one shared budget for the cat's meows during a run, so it doesn't meow every few seconds */
  function meowOk(gap) { if (G.t - (G.lastAnyMeow == null ? -99 : G.lastAnyMeow) < gap) return false; G.lastAnyMeow = G.t; return true; }
  function catHit(px, py) {                  // is the finger on (or near) the cat? projected head position + a generous radius
    var rect = renderer.domElement.getBoundingClientRect(), v = HEARTS.v2;
    loveCat().userData.head.getWorldPosition(v); v.y += 0.12;
    if (HOME.on) v.y -= 0.3;                                                // on the stage the whole cat counts, not only her head
    var dist = Math.max(0.5, v.distanceTo(camera.position)); v.project(camera);
    var sx = rect.left + (v.x * 0.5 + 0.5) * rect.width, sy = rect.top + (-v.y * 0.5 + 0.5) * rect.height;
    var ppu = rect.height / (2 * Math.tan(camera.fov * Math.PI / 360) * dist);
    return Math.hypot(px - sx, py - sy) < Math.max(46, (HOME.on ? 0.72 : 0.6) * ppu);
  }
  function petCat(quiet) {                   // quiet = the shop already played the cat's own voice
    var R = runner.react; R.petT = 1.7; R.loveT = Math.max(R.loveT || 0, 2.4); spawnHearts(9, true); Sfx.heart(); buzz(12);
    if (G.t - (G.lastPurr || -9) > 1.2) { G.lastPurr = G.t; Sfx.purr(1.6); }
    if (!quiet && !HOME.on && meowOk(5)) { Sfx.meow(false); R.meowT = 0.35; }
  }
  var petDown = null;
  stage_hook();
  function stage_hook() {
    var st = $('app');
    st.addEventListener('pointerdown', function (e) { var vs = document.querySelector('.screen:not(.hidden)'); petDown = (G.state === 'menu' && vs && (vs.id === 'screen-start' || vs.id === 'screen-shop')) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, true);
    st.addEventListener('pointerup', function (e) {
      var d = petDown; petDown = null; if (!d || G.state !== 'menu' || G.shop || ageGateOpen()) return;      // nothing starts behind the name / age window           // (the shop has its own tap handler on the showcase)
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14 || performance.now() - d.t > 600) return;
      if (e.target.closest && e.target.closest('button,.scard,.carousel,.panel,.ui-btn,a,input,select,label,.tabs,.stats')) return;
      var sc = document.querySelector('.screen:not(.hidden)'); if (sc && sc.id !== 'screen-start' && sc.id !== 'screen-shop') return;
      if (catHit(e.clientX, e.clientY)) petCat(); else { Sfx.init(); Sfx.resume(); prev.cat = save.skin; dance(HOME.id); }      // a tap on the stage makes the hero dance; only the big button starts a run (a miss next to an arrow used to start one)
    });
  }
  function updateLove(dt) {
    var R = runner.react, nowS = CLK;
    R.loveT = Math.max(0, (R.loveT || 0) - dt); R.petT = Math.max(0, (R.petT || 0) - dt);
    var amb = 0;
    if (G.state === 'menu') {                                  // idling on the start screen: she cuddles up to him, then looks around for a moment
      var cyc = nowS % 7.5; amb = cyc < 5.3 ? 1 : 0;
      G.loveHT = (G.loveHT == null ? 0.6 : G.loveHT) - dt;
      if (amb && G.loveHT <= 0) { G.loveHT = 1.5 + Math.random() * 0.5; spawnHearts(1 + (Math.random() < 0.4 ? 1 : 0)); }
    } else G.loveHT = 0.6;
    if (G.state === 'playing' && !TUT.on && !HV.active) {      // calm stretch: she peeks over his shoulder for a gentle head-rub
      if (G.peekCd == null) G.peekCd = 9;
      G.peekCd -= dt;
      if (G.peekCd <= 0) {
        var calm = P.grounded && G.dogTimer <= 0 && !obstacles.some(function (o) { return !o.dead && o.mesh.position.z > -34 && o.mesh.position.z < 3; });
        if (calm) { catLove(2.2, 2, false); Sfx.purr(1.0, 0.45); G.peekCd = 11 + Math.random() * 7; } else G.peekCd = 1.2;
      }
    }
    var lT = (R.loveT > 0 && G.state !== 'dying' && G.state !== 'over') ? 1 : amb, pT = R.petT > 0 ? 1 : 0;
    R.love += (lT - R.love) * Math.min(1, dt * 6); R.pet += (pT - R.pet) * Math.min(1, dt * 12);
    updateHearts(dt);
  }
  function goMenu() {
    if (GUARD) runForget(); if ($('runBack')) $('runBack').classList.add('hidden');
    clearEntities(); catBack(); sayBoy.t = sayCat.t = 0; Music.stop(); hideStory(); runner.cat.visible = true; setCatHeld(false); $('skipHint').classList.add('hidden'); G.state = 'menu'; menuMusic(); G.speed = 0; HOME.warm = 3; P.x = 0; P.lane = 0; P.y = 0; P.magnet = P.sneakers = P.dbl = 0; P.shield = false; P.invuln = 0;
    runner.root.visible = true; runner.root.rotation.set(0, 0, 0); dogs.forEach(function (d) { d.root.visible = false; });
    if (world && world.stage() !== 0) world.setStage(0, true); if ($('stageBan')) $('stageBan').classList.remove('show');
    refreshSkinUI(); showScreen('start');
  }
  function gameOver() {
    runForget(); wedWarnOff();
    Sfx.sirenLoop(null); Sfx.wedLoop(0); Sfx.motoLoop(0, 0, 1); Sfx.chantStop(); Sfx.streetStop();
    // the dogs got him: they pile on, bite and shake while the boy yells and the cat meows
    G.dieSpeed = G.speed; G.state = 'dying'; G.deadT = 0; G.shake = 1.2; flash(true); Sfx.crash(); Sfx.bark(true); Music.stop(true); buzz([60, 40, 120]);
    G.biteT = 0.35; G.yellT = 0; G.yellK = 0; G.sadDone = false; G.dogTimer = 5; G.dogZ = Math.max(G.dogZ, 1.2);
    particles.burst(P.x, 1.0, 0, 0xffe08a, 26, 7, 3); runner.react.hurtT = 2.5;
    catToSafety();
    var rd = runnerById(curRunner());     // the hero groans in pain
    setTimeout(function () { heroSpeakText('آآآه!', rd.male, 'ar', 'pain_' + rd.id + '_ar', rd.id); }, 250);
  }
  /* family-friendly catch: the cat leaps out of the carrier onto the sidewalk, unharmed, and waits there for the hero */
  var SAFE = { cat: null, t: -1, from: new T.Vector3(), to: new T.Vector3() };
  function catToSafety() {
    if (!SAFE.cat) { SAFE.cat = Ent.createStoryCat(skinById(curCat())); SAFE.cat.rotation.order = 'YXZ'; SAFE.cat.scale.setScalar(1.05); scene.add(SAFE.cat); }
    Ent.applySkin(SAFE.cat, skinById(curCat())); SAFE.cat.userData.fish.visible = false;
    runner.carrier.getWorldPosition(SAFE.from); SAFE.from.y += 0.3;
    var side = P.x > 0.3 ? 1 : P.x < -0.3 ? -1 : (Math.random() < 0.5 ? -1 : 1);
    SAFE.to.set(side * 3.9, 0.28 + 0.37, -2.3);                         // sidewalk top is 0.28 m above the road, curb at 3.6 m
    SAFE.t = 0; SAFE.run = 0; SAFE.cat.visible = true; runner.cat.visible = false; runner.rimPaws.forEach(function (rp) { rp.visible = false; });
  }
  function catBack() {
    if (SAFE.t < 0) return;
    SAFE.t = -1; if (SAFE.cat) SAFE.cat.visible = false;
    runner.cat.visible = true; runner.rimPaws.forEach(function (rp) { rp.visible = true; });
  }
  function updateSafeCat(dt, t) {
    if (SAFE.t < 0 || !SAFE.cat) return;
    SAFE.t += dt; var c = SAFE.cat, u = c.userData;
    if (SAFE.t < 0.55) {                                                     // leap out of the carrier onto the sidewalk
      var k = smooth01(SAFE.t / 0.55), fly = Math.sin(k * Math.PI);
      c.position.lerpVectors(SAFE.from, SAFE.to, k); c.position.y += fly * 1.3;
      c.rotation.set(-0.35 * fly, Math.atan2(SAFE.to.x - SAFE.from.x, SAFE.to.z - SAFE.from.z), 0);
      var amp = 0.7 * fly; u.legs[0].rotation.x = -amp; u.legs[1].rotation.x = -amp; u.legs[2].rotation.x = amp; u.legs[3].rotation.x = amp;
      u.tail.rotation.z = Math.sin(t * 6) * 0.45; u.head.rotation.x = -0.1; return;
    }
    // ...and then she RUNS: down the sidewalk, away from the dogs (she never just stands there)
    var r = SAFE.t - 0.55, turn = smooth01(r / 0.25), spd = Math.min(11, r * 38);
    SAFE.run = (SAFE.run || 0) + spd * dt;
    var from = Math.atan2(SAFE.to.x - SAFE.from.x, SAFE.to.z - SAFE.from.z);
    c.position.set(SAFE.to.x, SAFE.to.y + Math.abs(Math.sin(r * 17)) * 0.16, SAFE.to.z - SAFE.run);
    c.rotation.set(0, from + (Math.PI - from) * turn, 0);
    var ph = Math.sin(r * 17) * 0.95; u.legs[0].rotation.x = ph; u.legs[1].rotation.x = ph * 0.7; u.legs[2].rotation.x = -ph; u.legs[3].rotation.x = -ph * 0.7;
    u.tail.rotation.z = Math.sin(t * 9) * 0.3; u.head.rotation.x = 0.05; u.look(1.15);
    c.visible = c.position.z > -80;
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
      if (G.yellK % 2) { G.shake = Math.max(G.shake, 0.4); Sfx.land(); }
      else { sayCat.say(['MEOW!', 'MEEEOW!', 'MROWW!'][(Math.random() * 3) | 0]); Sfx.meow(Math.random() < 0.5); runner.react.meowT = 0.45; }
    }
    if (!G.sadDone && t > 1.9) { G.sadDone = true; Sfx.gameover(); }
  }
  function stopContinueCountdown() {}
  /* ---------- reward ads: only inside the Android app that can show them ----------
     That app opens a message channel to the game. The game sends 'ad:show'; the app answers 'ad:earned' or 'ad:closed'.
     No channel (browser, older app, iPhone) means no ad buttons. */
  var ADS = { port: null, pending: null, COINS: 100, PER_DAY: 5 };
  window.__adHook = function (p) { ADS.port = p; p.onmessage = function (m) { adReply(m.data); }; sideDots(); };      // i18n.js catches the channel
  if (window.__adPort) setTimeout(function () { window.__adHook(window.__adPort); }, 0);      // it came before the game did
  function adsReady() { return !!ADS.port && navigator.onLine !== false; }
  function adCoinsLeft() { var d = dayKey(new Date()); if (!save.adCoins || save.adCoins.day !== d) save.adCoins = { day: d, n: 0 }; return ADS.PER_DAY - save.adCoins.n; }
  function adAsk(kind) { if (!ADS.port || (ADS.pending && Date.now() - ADS.at < 3000)) return; ADS.pending = kind; ADS.at = Date.now(); ADS.port.postMessage('ad:show'); }
  function adReply(data) {
    if (!ADS.pending || (data !== 'ad:earned' && data !== 'ad:closed')) return;
    var kind = ADS.pending, won = data === 'ad:earned'; ADS.pending = null;
    if (!won) toast(L('مفيش مكافأة دلوقتي، جرّب كمان شوية', 'No reward this time, try again later'), true);
    if (kind === 'continue' && G.state === 'ad') { if (won) revive(); else endOffer(); }
    else if (kind === 'coins' && won && adCoinsLeft() > 0) { save.adCoins.n++; save.coins += ADS.COINS; persist(); Sfx.gift(); $('totalCoins').textContent = fmt(save.coins); toast('+' + ADS.COINS + L(' كوين', ' coins'), true); sideDots(); }
  }
  function afterCaught() {
    if (!adsReady() || G.adUsed || G.trial) { showOver(); return; }
    G.state = 'ad'; G.adUsed = true; bankRun(); persist();
    $('adTitle').textContent = L('متقفش هنا!', 'Don’t stop now!');
    $('adSub').textContent = L('القطة لسه محتاجاك، كمّل من نفس المكان', 'Your cat still needs you. Carry on from here');
    $('adScoreL').textContent = L('نتيجتك', 'Your score'); $('adScore').textContent = String(Math.floor(G.score));
    $('adCoinL').textContent = L('عملاتك', 'Your coins'); $('adCoin').textContent = String(G.runCoins);
    $('adYesTxt').textContent = L('شاهد إعلان وكمّل', 'Watch an ad and continue');
    $('adYesSub').textContent = L('مرة واحدة في الجرية', 'Once per run');
    $('btnAdNo').textContent = L('لا، شكرًا', 'No, thanks');
    showScreen('ad');
  }
  function endOffer() { ADS.pending = null; G.state = 'dying'; showScreen(null); showOver(); }
  function revive() {
    for (var i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].mesh.position.z > -40) { dropObs(obstacles[i]); obstacles.splice(i, 1); }      // a clear road to start again
    catBack(); sayBoy.t = sayCat.t = 0; runner.react.hurtT = 0; runner.root.rotation.set(0, 0, 0);
    P.y = 0; P.vy = 0; P.grounded = true; P.slideT = 0; P.wantSlide = false; P.stumbleT = 0; P.invuln = 6;      // (3 s of countdown pass before he moves)
    G.dogTimer = 0; G.dogZ = 7.5; G.speed = G.dieSpeed; G.state = 'paused'; G.cdT = 0; resume();
  }
  function countHeroRun() {               // one finished run with the hero = progress to his next level (trial runs do not count)
    if (G.trial || !(G.score > 0)) return;
    var id = curRunner(), before = heroLv(id); save.heroRuns = save.heroRuns || {}; save.heroRuns[id] = (save.heroRuns[id] || 0) + 1;
    if (heroLv(id) > before) G.lvUp = { id: id, lv: heroLv(id) };
  }
  function heroEntrance() {               // premium heroes arrive with a burst in their own colour
    var d = runnerById(curRunner()); if (d.rarity === 'common') return;
    var c = d.trail || d.topDk, n = d.rarity === 'legendary' ? 40 : d.rarity === 'epic' ? 30 : 20;
    try { particles.burst(0, 1.1, 0, c, n, 7, 3); particles.burst(0, 0.3, 0, 0xffffff, 10, 4, 1.5); } catch (e) {}
  }
  function showOver() {
    G.state = 'over'; $('skipHint').classList.add('hidden');
    bankRun();
    countHeroRun();
    var sc = Math.floor(G.score), cn = Math.floor(G.runCoins || 0), isBest = cn > save.highCoins && cn > 0; if (cn > save.highCoins) save.highCoins = cn; if (sc > save.high) save.high = sc; if ($('resBest')) $('resBest').textContent = save.high;
    boardAdd(cn);
    persist();
    var rd = runnerById(curRunner()), notes = '';
    for (var n = 0; n < 4; n++) notes += '<span class="note" style="left:' + (8 + n * 24) + '%;top:' + (n % 2 ? 6 : 20) + '%;animation-delay:' + (n * 0.4) + 's">' + (n % 2 ? '♫' : '♪') + '</span>';
    var hero = '<img class="win-hero" src="' + winSrc(rd.id) + '" alt="">'; $('resHero').innerHTML = hero + hugScene() + notes; $('recHero').innerHTML = hero + hugScene();
    $('resScore').textContent = sc; $('finalCoins').textContent = G.runCoins;
    $('resMult').textContent = 'x' + (Math.round(sm() * 10) / 10);
    if (isBest) showRecord(cn); else showResults();
    if (G.lvUp) { var lu = G.lvUp; G.lvUp = null; setTimeout(function () { if (G.state === 'over') toast(L('ترقّت شخصيتك! المستوى ' + lu.lv, 'Hero level up! Level ' + lu.lv), true); }, 1800); }
    setTimeout(menuMusic, isBest ? 2200 : 900);                      // the soft tune comes back under the results (after the record fanfare)
  }
  var recTok = 0;
  function showRecord(sc) {
    var tok = ++recTok, t0 = performance.now(), el = $('recScore'), ready = false;
    showScreen('record'); Sfx.fanfare(); buzz([30, 30, 60]);
    var old = document.querySelector('.rec-conf'); if (old) old.parentNode.removeChild(old);
    var cf = document.createElement('div'); cf.className = 'rec-conf'; var cols = ['#fff3b0', '#ff5d8f', '#4de3d1', '#ffffff', '#7ee0ff'];
    for (var i = 0; i < 28; i++) { var c = document.createElement('i'); c.style.cssText = 'left:' + ((i * 37) % 100) + '%;background:' + cols[i % 5] + ';animation-delay:' + ((i % 9) * 0.18) + 's;animation-duration:' + (2.2 + (i % 5) * 0.4) + 's'; cf.appendChild(c); }
    $('screen-record').appendChild(cf);
    (function tick() {
      if (tok !== recTok) return;
      var f = Math.min(1, (performance.now() - t0) / 1300); el.textContent = Math.floor(sc * (1 - Math.pow(1 - f, 3)));
      if (f < 1) requestAnimationFrame(tick); else ready = true;
    })();
    $('screen-record').onclick = function () { if (performance.now() - t0 < 700 && !ready) return; recTok++; Sfx.click(); showResults(); };
  }
  function showResults() {
    if (G.state !== 'over') return;
    showScreen('over'); showTrialOffer();
    if (EVQ.over++ % 3 === 0) setTimeout(function again(n) { if (G.state !== 'over') return; if (Sfx.talking() && !(n > 8)) setTimeout(again, 250, (n || 0) + 1); else evSpeak('again'); }, 700);     // one loss in three, so it never becomes a refrain
  }

  function bankRun() { var d = G.runCoins - G.bankedCoins; if (d > 0) { save.coins += d; G.bankedCoins = G.runCoins; } }      // the coins of this run are his from the moment he pauses, leaves or closes the game
  function pause() { if (G.state !== 'playing') return; G.state = 'paused'; Sfx.sirenLoop(null); Sfx.wedLoop(0); Sfx.motoLoop(0, 0, 1); Sfx.chantStop(); Sfx.streetStop(); refreshMissionUI(); showScreen('pause'); var sbn = $('stageBan'); if (sbn) sbn.classList.remove('show'); Music.stop(); bankRun(); persist(); if (!GUARD.lost && !GUARD.going) runForget(); }
  function resume() {                                                    // 3 .. 2 .. 1 before the world moves again
    if (G.state !== 'paused' || G.cdT > 0) return;
    G.cdT = 3.0; G.cdShown = 0; showScreen(null); if ($('runBack')) $('runBack').classList.add('hidden'); $('hud').classList.remove('hidden'); Sfx.click(); $('countdown').classList.remove('hidden'); updateCountdown();
  }
  function updateCountdown() {
    var n = Math.ceil(G.cdT); if (n === G.cdShown) return; G.cdShown = n;
    var el = $('cdNum'); el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); Sfx.tone(n === 1 ? 880 : 560, 0.1, { type: 'triangle', vol: 0.16 });
  }
  function tickCountdown(dt) {
    G.cdT -= dt;
    if (G.cdT <= 0) { G.cdT = 0; $('countdown').classList.add('hidden'); G.state = 'playing'; Music.start(); Sfx.power(); return; }
    updateCountdown();
  }
  function autoPause() {                                                 // tab hidden / app switched / phone call: freeze the game and silence everything
    if (G.state === 'paused' && G.cdT > 0) { G.cdT = 0; $('countdown').classList.add('hidden'); showScreen('pause'); }
    else { var st = G.state === 'playing' && performance.now() - GUARD.last > 2500; if (st) { GUARD.raf = GUARD.raf || 1; GUARD.lost = GUARD.lost || false; } pause(); if (st) runNote('stuck'); }
    Music.stop(); Sfx.suspendHard(); persist();
  }

  /* ---------- pickups ---------- */
  function newPickup(kind, x, y, z) {
    var p = { kind: kind, x: x, y: y, z: z, taken: false, mag: false, spin: kind === 'coin' ? (z * 0.22) % 6.2832 : Math.random() * 6 };
    if (kind === 'coin') p.obj = coinPool.pop() || Ent.createCoin();
    else if (kind === 'tuna') p.obj = tunaPool.pop() || Ent.createTuna();
    else if (kind === 'letter') { p.letter = 0; p.obj = new T.Group(); }
    else { var pw = Ent.createPower(kind); p.obj = pw.root; p.inner = pw.inner; p.glow = pw.glow; p.ring = pw.ring; p.rays = pw.rays; }
    p.obj.position.set(x, y, z); p.obj.scale.setScalar(1); p.obj.visible = true; scene.add(p.obj); pickups.push(p);
    return p;
  }
  function releasePickup(p) {
    scene.remove(p.obj); if (p.kind === 'letter') { if (!p.got) G.letterLive = false; if (p.spr) p.spr.material.dispose(); }
    if (p.kind === 'coin') coinPool.push(p.obj); else if (p.kind === 'tuna') tunaPool.push(p.obj);
  }

  /* ---------- spawner ---------- */
  function lx(l) { return l * LANE; }
  /* ---- anti-overlap: nothing may spawn (or drive) into another object in its lane. Wide objects (laundry lines) block every lane. ---- */
  var MIN_GAP_Z = 2.0, MIN_GAP_MOVING = 1.2;
  function sameLane(a, b) {                                            // (the delivery bike rides on the line between two lanes, lane = ±0.5: only something wide enough to reach that line is in its way)
    if (a.type === 'crossing' || b.type === 'crossing') return false;       // only dressing: the trains roll over it
    if (a.hit.wide || b.hit.wide || a.cross || b.cross || a.lane === b.lane) return true;       // (an animal on its way across uses every lane)
    return (a.type === 'moto' || b.type === 'moto') && Math.abs(a.lane - b.lane) < 0.9 && a.hit.halfW + b.hit.halfW > 1.12;
  }
  /* would the mover m (further back, at zm) run into the obstacle s (nearer the runner, at zs) in the same lane before - or just after - s reaches the runner?
     If so the mover would brake right behind s and park, deadly, just past it (jump a crate, land in a taxi). */
  function catchesUp(m, zm, s, zs) {
    var v = m.vz || 0; if (v < 0.5 || zs <= zm) return false;
    var dist = zs - zm - m.hit.halfD - s.hit.halfD, sp = Math.max(16, G.speed);
    return dist / v < Math.max(0, -zs) / sp + 1.6;
  }
  function laneClear(o, z) {
    for (var i = 0; i < obstacles.length; i++) {
      var q = obstacles[i]; if (q.dead || !sameLane(q, o)) continue;
      if (Math.abs(q.mesh.position.z - z) < q.hit.halfD + o.hit.halfD + MIN_GAP_Z) return false;
      if (catchesUp(q, q.mesh.position.z, o, z)) return false;               // an existing mover would catch the new obstacle
    }
    return true;
  }
  var ONRAIL = { train: 1, loco: 1, ramp: 1, crossing: 1 };
  function addObs(type, lane, z) {
    if (type === 'pothole' && (G.nightOn || (atmV > 2.3 && atmV < 3.7))) return { skipped: true };       // a black hole on a black road can't be seen: no potholes from nightfall until it is light again
    if (!ONRAIL[type] && world.railIn(z - 4, z + 4)) return { skipped: true };                          // the tracks belong to the trains: nobody walks, stands or drives on them
    var o = Ent.createObstacle(type); o.lane = type === 'laundry' ? 0 : lane; o.x = type === 'laundry' ? 0 : lx(lane);
    if (!laneClear(o, z)) { o.skipped = true; return o; }                       // not placed: patterns may still set o.vz on it harmlessly
    o.mesh.position.set(o.x, 0, z); scene.add(o.mesh); obstacles.push(o); return o;
  }
  /* moving vehicles brake behind whatever is ahead in their lane and never merge into it */
  function keepDistance(dt) {
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i]; if (o.dead || !(o.vz0 || o.vz)) continue;
      if (o.vz0 == null) o.vz0 = o.vz;
      var lead = null, gap = 1e9, oz = o.mesh.position.z;
      for (var j = 0; j < obstacles.length; j++) {
        var a = obstacles[j]; if (a === o || a.dead || !sameLane(a, o)) continue;
        var d = a.mesh.position.z - oz; if (d <= 0) continue;
        d -= a.hit.halfD + o.hit.halfD; if (d < gap) { gap = d; lead = a; }
      }
      var want = o.vz0;
      if (lead) {
        var lv = lead.vz || 0, safe = MIN_GAP_MOVING + Math.max(0, o.vz - lv) * 0.35;
        if (gap < safe + 3) want = Math.min(want, lv + Math.max(0, gap - MIN_GAP_MOVING) * 1.5);
      }
      o.vz += (want - o.vz) * Math.min(1, dt * (want < o.vz ? 9 : 2));
      if (lead) {                                                              // hard guarantee: bounding boxes never touch
        var minZ = lead.mesh.position.z - lead.hit.halfD - o.hit.halfD - MIN_GAP_MOVING;
        if (oz > minZ) { o.mesh.position.z = minZ; o.vz = Math.min(o.vz, lead.vz || 0); }
      }
    }
  }
  /* some tuk-tuks and compact cars signal (amber blinker, 0.8 s) and then drift into an open neighbouring lane, far from the hero.
     They only do it when nothing else is near them in z (so a row's escape gap is never closed) and never in the tutorial. */
  var LS_P = { tuktuk: 0.5, taxi: 0.35 };
  function laneShiftOk(o, nl) {
    var z = o.mesh.position.z;
    for (var j = 0; j < obstacles.length; j++) {
      var q = obstacles[j]; if (q === o || q.dead) continue;
      var dz = Math.abs(q.mesh.position.z - z), w = q.hit.halfD + o.hit.halfD;
      if (dz < w + 9) return false;                                                  // keep rows intact: only isolated vehicles move
      if ((q.hit.wide || q.lane === nl || (q.type === 'moto' && Math.abs(q.lane - nl) < 0.9)) && dz < w + 20) return false;                // room in the target lane, front and back
    }
    for (var pj = 0; pj < pickups.length; pj++) { var pc = pickups[pj]; if (pc.taken || (pc.kind !== 'coin' && pc.kind !== 'tuna')) continue; if (Math.abs(pc.x - lx(nl)) < 1.2 && pc.z > z - 4 && catchesUp(o, z, { hit: { halfD: 0.3 } }, pc.z)) return false; }   // never into a lane whose coins it would overtake

    return true;
  }
  function trafficLanes(dt) {
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i]; if (o.dead || !LS_P[o.type] || !(o.vz > 2)) continue;
      var z = o.mesh.position.z;
      if (o.ls == null) o.ls = Math.random() < LS_P[o.type] ? 0 : 9;                 // 0 = wants to switch, 9 = never
      var room = -z / (G.speed + o.vz) - 1.05;                                      // seconds left for the blinker: 0.6 s to drift across + 0.45 s in the new lane before it reaches the hero
      if (o.ls === 0 && z < -58 && z > -90 && room < 0.45) o.ls = 9;                 // too late at this speed: it keeps its lane, never a surprise swerve
      if (o.ls === 0 && z < -58 && z > -90 && !TUT.on) {
        o.lsWait = (o.lsWait || 0) - dt; if (o.lsWait > 0) continue; o.lsWait = 0.35;
        var cands = [o.lane - 1, o.lane + 1].filter(function (l) { return l >= -1 && l <= 1; }); if (Math.random() < 0.5) cands.reverse();
        for (var c = 0; c < cands.length; c++) if (laneShiftOk(o, cands[c])) { o.lsTo = cands[c]; o.ls = 1; o.lsT = Math.min(0.8, room); o.sig = lx(cands[c]) > o.x ? 1 : -1; o.lsFrom = o.x; o.lane = cands[c]; break; }   // lane reserved as soon as it signals
      } else if (o.ls === 0 && z >= -58) o.ls = 9;
      else if (o.ls === 1) { o.lsT -= dt; if (o.lsT <= 0) { o.ls = 2; o.lsP = 0; } }
      else if (o.ls === 2) {
        o.lsP = Math.min(1, o.lsP + dt / 0.6); var e = o.lsP * o.lsP * (3 - 2 * o.lsP), tx = lx(o.lsTo);
        o.x = o.lsFrom + (tx - o.lsFrom) * e; o.mesh.position.x = o.x;
        var dir = o.sig, bell = Math.sin(o.lsP * Math.PI);                            // lean into the turn, nose swings the way it goes
        o.tilt = dir * bell; o.yaw = dir * bell;
        if (o.lsP >= 1) { o.ls = 3; o.sig = 0; o.tilt = 0; o.yaw = 0; o.x = tx; o.mesh.position.x = tx; }
      }
    }
  }
  function exhaust(dt) {                                                             // little cartoon puffs from moving tuk-tuks and trucks
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i]; if (o.dead || !(o.vz > 0.5) || (o.type !== 'tuktuk' && o.type !== 'truck' && o.type !== 'tractor' && o.type !== 'boatcar')) continue;
      var z = o.mesh.position.z; if (z < -62 || z > 6) continue;
      o.exT = (o.exT == null ? Math.random() * 0.2 : o.exT) - dt; if (o.exT > 0) continue;
      o.exT = 0.13 + Math.random() * 0.08;
      if (o.type === 'tractor') dust.burst(o.x + 0.32, 2.7, z + 0.2, 0x5a5a60, 1, 0.9, 0.9);                   // black puffs out of the tall stack
      else dust.burst(o.x + (o.type === 'truck' ? 0.7 : 0.25), o.type === 'truck' ? 0.7 : 0.45, z - o.hit.halfD - 0.15, 0x8c8c94, 1, 0.9, 0.9);
    }
  }
  /* ---- once-per-run street events ---- */
  function spawnEvent(z) {
    var left = Ent.EVENTS.filter(function (e) { return !G.evUsed[e]; });
    if (!left.length) { G.nextEvent = 1e9; return false; }
    var type = left[(Math.random() * left.length) | 0], lane = Math.random() < 0.5 ? -1 : 1, s = lane;
    var o = Ent.createEvent(type, s); o.lane = lane; o.x = lx(lane);
    var cz = z - o.hit.halfD;
    if (!laneClear(o, cz)) return false;
    o.mesh.position.set(o.x, 0, cz); scene.add(o.mesh); obstacles.push(o);
    world.clearSide(s, cz, o.hit.halfD + 1.5);
    G.evUsed[type] = true; G.evCount++;
    G.nextEvent = G.dist + 800 + Math.random() * 400;                          // the next surprise is far away
    coinLine(0, z, 10);
    if (G.dist > 600 && Math.random() < 0.5) addLow(-lane, z - 6);
    else coinLine(-lane, z - 4, 6);
    return true;
  }
  /* zebra crossing + overhead traffic light (green until you come near, then amber, then red: you run it anyway) */
  var xings = [];
  function crossing(z) {
    var s = Math.random() < 0.5 ? -1 : 1, x = Ent.createCrossing(s); x.mesh.position.z = z; x.s = s; scene.add(x.mesh); Ent.setLight(x, 2); xings.push(x); return x;
  }
  function updateXings(dt, step, t) {
    for (var i = xings.length - 1; i >= 0; i--) {
      var x = xings[i], z = (x.mesh.position.z += step);
      if (z > 24) { scene.remove(x.mesh); xings.splice(i, 1); continue; }
      if (x.light === 2 && z > -46) { Ent.setLight(x, 1); x.t = 0.6; }
      else if (x.light === 1 && (x.t -= dt) <= 0) { Ent.setLight(x, 0); }
      if (x.light === 0 && !x.blown && z > -24) { x.blown = true; Sfx.whistle(); }
      if (x.light === 0 && !x.passed && z > 0.5) { x.passed = true; G.score += 50 * sm(); toast(L('عدّيت في الأحمر! 🚦 +٥٠', 'RAN THE RED LIGHT! 🚦 +50'), true); }
      if (z > -60 && z < 14) Ent.animCop(x, t);
    }
  }
  /* ---------- road furniture: painted words, arrows, zebra crossings with people waiting, and the green sign that names the next stage ---------- */
  var ROADS = [], RD_Z = -99, ASPH = { 15: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1, 0: 1, 1: 1, 2: 1, 4: 1, 5: 1, 6: 1, 8: 1, 11: 1, 12: 1, 13: 1, 14: 1 };
  function clearRoads() { while (ROADS.length) scene.remove(ROADS.pop().mesh); G.rdQ = []; }
  function stageAt(d) { return idAt(Math.floor(d / STAGE_LEN)); }
  function roadFree(z, half) {                                         // nothing on a bridge, in a tunnel, under an island, on another crossing or across a wedding
    var i; for (i = 0; i < FEAT.length; i++) if (z - half < FEAT[i].z + 8 && z + half > FEAT[i].z - FEAT[i].L - 8) return false;
    for (i = 0; i < obstacles.length; i++) { var o = obstacles[i]; if (!o.dead && (o.hit.isl || o.event) && Math.abs(o.mesh.position.z - z) < o.hit.halfD + half + 8) return false; }
    for (i = 0; i < xings.length; i++) if (Math.abs(xings[i].mesh.position.z - z) < half + 12) return false;
    for (i = 0; i < WEDS.length; i++) if (Math.abs(WEDS[i].z - z) < half + 12) return false;
    for (i = 0; i < ROADS.length; i++) if (Math.abs(ROADS[i].z - z) < half + ROADS[i].half + 1) return false;
    return true;
  }
  function roadBusy(z, half) { for (var i = 0; i < ROADS.length; i++) if (Math.abs(ROADS[i].z - z) < half + ROADS[i].half) return true; return !!(G.rdQ && G.rdQ.length); }
  function putRoad(kind, z, half) {
    var m = Ent.createRoad(kind); if (m.parent) return null; if (kind === 'word') G.place = Ent.nextPlace(); m.position.set(0, 0, z); scene.add(m); var r = { k: kind, mesh: m, z: z, half: half }; ROADS.push(r);
    if (kind.indexOf('zebra') === 0) { world.clearSide(-1, z, 1); world.clearSide(1, z, 1); } return r;
  }
  function updateRoads(step) {
    var i, q; for (i = ROADS.length - 1; i >= 0; i--) { var r = ROADS[i]; r.z += step; r.mesh.position.z = r.z; if (r.z > (r.k === 'gantry' ? 1 : 16)) { scene.remove(r.mesh); ROADS.splice(i, 1); } }
    if (TUT.on) return;
    var at = G.dist - RD_Z, left = STAGE_LEN - at % STAGE_LEN, si = Math.floor(at / STAGE_LEN);           // the green sign: one per stage, at the first clear spot from 500 m before the next one (always a true round distance)
    if (G.sgnS !== si && left <= 500 && left >= 148 && left % 50 > 48 - step && roadFree(RD_Z, 1)) {
      G.sgnS = si; var nm = Ent.STAGE_NAMES[idAt(si + 1)], gm = Ent.createRoad('gantry'); if (!gm.parent) { gm.userData.set(nm[0], nm[1], Math.round(left / 50) * 50); putRoad('gantry', RD_Z, 1); }
    }
    if (!G.rdQ.length) {
      if (G.dist < G.nextRoad) return;
      var n = G.rdN++ % 4, zk = 'zebra' + (G.rdN % 2);
      G.rdQ = n === 0 ? (G.dist >= G.slowAt ? [['slow', 5], [zk, 3]] : [[zk, 3]]) : n === 1 ? [['arrows', 3]] : n === 2 ? [['word', 4], [Ent.placeIsSchool() ? 'zebra2' : zk, 3]] : [[zk, 3]]; G.rdAt = G.dist; G.rdTry = G.dist + 90;
    }
    if (G.dist < G.rdAt) return; q = G.rdQ[0];
    if (G.dist > G.rdTry) { G.rdQ = []; G.nextRoad = G.dist + 60; return; }
    if (!ASPH[world.stage()] || !ASPH[stageAt(at)] || !ASPH[stageAt(at + 30)]) return;                      // no paint on the farm track, cobbles, paving or the railway road
    if (!roadFree(RD_Z, q[1]) || (q[0].indexOf('zebra') === 0 && (world.stationNear(-1, RD_Z, 2) || world.stationNear(1, RD_Z, 2)))) return;
    putRoad(q[0], RD_Z, q[1]); if (q[0] === 'slow') G.slowAt = G.slowAt ? Infinity : 6000; G.rdQ.shift();   // the painted "slow down": twice in a run, no more
    G.rdAt = G.dist + 17; G.rdTry = G.dist + 70;
    if (!G.rdQ.length) G.nextRoad = G.dist + 170 + Math.random() * 130;
  }
  /* the bread man pedals along the kerb the same way as the runner; never beside a wedding, an accident, a crossing, a bridge or a tunnel */
  var BKR = { on: false, z: 0, s: 1 };
  function bakerOff() { if (BKR.on) { BKR.on = false; scene.remove(Ent.baker); } }
  function bakerBlocked() {                                            // something wide just ahead of him: he waits by the kerb instead of riding into it
    var z = BKR.z, i, o, d; if (world.railIn(z - 9, z)) return true; for (i = 0; i < FEAT.length; i++) if (FEAT[i].z < z + 3 && FEAT[i].z > z - 12) return true;
    for (i = 0; i < WEDS.length; i++) if (Math.abs(WEDS[i].z + 5 - z) < 13) return true;
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; if (o.dead || !(o.hit.wide || o.event || o.hit.halfW > 1.12)) continue; d = z - o.mesh.position.z; if (d > -1 && d < o.hit.halfD + 7) return true; }
    return false;
  }
  function updateBaker(step, dt) {
    if (!BKR.on) {
      if (TUT.on || G.dist < G.nextBaker || !ASPH[world.stage()] || world.railIn(-126, 10) || !roadFree(-84, 40) || !WEDS.every(function (w) { return w.z > 20; })) return;
      var b = Ent.baker || (Ent.baker = Ent.createBaker()); BKR.on = true; BKR.s = Math.random() < 0.5 ? -1 : 1; BKR.z = -92; BKR.v = 3.4; BKR.p = 0; b.rotation.y = Math.PI; scene.add(b); G.nextBaker = G.dist + 520 + Math.random() * 320;
    }
    BKR.v += ((bakerBlocked() ? 0 : 3.4) - BKR.v) * Math.min(1, dt * 5); BKR.p += BKR.v * dt; BKR.z += step - BKR.v * dt; if (BKR.z > 14) { bakerOff(); return; }
    Ent.baker.position.set(BKR.s * 3.52, gh(BKR.z), BKR.z); Ent.baker.userData.anim(BKR.p, 1);
  }
  /* the delivery bike: beeps far away and again just before it slips past between two lanes */
  function moto(z) {
    var l = Math.random() < 0.5 ? -0.5 : 0.5, o = addObs('moto', l, z); if (!o.skipped) launch(o, 8 + Math.random() * 2); return o;
  }
  var RAMSES = { 15: 1, 22: 1, 0: 1, 1: 1, 4: 1, 5: 1, 6: 1, 8: 1 };                                            // microbuses to Ramses are called only in the Cairo streets
  function updateMotos() {
    var mk = 0, mp = 0, mr = 1;
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i], oz = o.mesh.position.z;
      if (!o.dead && oz > -30 && oz < -12) { if (o.micro && RAMSES[world.stage()]) Ent.onCall('ramses', Math.sign(o.mesh.position.x - P.x) * 0.7, oz); }
      if (o.type !== 'moto' || o.dead) continue; var z = o.mesh.position.z;
      o.mesh.rotation.z = Math.sin(G.t * 3.1 + o.lane) * 0.05; if (G.state !== 'playing') continue;
      var mq = z < 0 ? Math.pow(Math.max(0, 1 + z / 78), 1.8) : Math.max(0, 1 - z / 26); if (mq > mk) { mk = mq; mp = Math.max(-0.8, Math.min(0.8, (o.mesh.position.x - P.x) * 0.5)); mr = 1.12 - 0.24 / (1 + Math.exp(-z / 2.2)); }   // engine: nearest bike wins
      if (!o.b1 && z > -66) { o.b1 = 1; Sfx.horn('moto'); if (!G.motoSaid) { G.motoSaid = true; toast(L('موتوسيكل دليفري! 🛵', 'DELIVERY BIKE! 🛵'), true); } }
      else if (!o.b2 && z > -30) { o.b2 = 1; Sfx.horn('moto'); }
    }
    Sfx.motoLoop(mk, mp, mr);
  }
  /* the planted island fills the centre lane: the runner takes its right or its left side and cannot step onto it */
  function islandAt(ahead) { for (var i = 0; i < obstacles.length; i++) { var o = obstacles[i]; if (o.hit.isl && !o.dead && o.mesh.position.z + o.hit.halfD > -ahead && o.mesh.position.z - o.hit.halfD < 0.4) return o; } return null; }
  function hitIsland(o) {
    if (P.lane !== 0) return;                                          // already stepping off it
    var room = function (l) { for (var i = 0; i < obstacles.length; i++) { var q = obstacles[i]; if (q !== o && !q.dead && q.lane === l && q.mesh.position.z > -16 && q.mesh.position.z < q.hit.halfD + 1) return false; } return true; };
    var s = P.x < 0 ? -1 : P.x > 0 ? 1 : Math.random() < 0.5 ? -1 : 1; if (!room(s) && room(-s)) s = -s;
    P.lx0 = P.x; P.lt = 0; P.lane = s; hitObstacle(o); if (G.state === 'playing') o.dead = false;
  }
  function herd(z) {
    var s = Math.random() < 0.5 ? -1 : 1, camLane = -s;          // the herd comes from side s; the camel has dug in on the far lane
    crossing(z + 1.5);
    var c = Ent.createObstacle('camel'); c.lane = camLane; c.x = lx(camLane);
    if (laneClear(c, z)) { c.mesh.position.set(c.x, 0, z); c.mesh.rotation.y = camLane > 0 ? 0 : Math.PI; scene.add(c.mesh); obstacles.push(c); c.herd = true; }
    var ta = -z / Math.max(16, G.speed), lanes = LANES.filter(function (l) { return l !== camLane; }), n = 3 + ((Math.random() * 3) | 0);
    for (var i = 0; i < n; i++) {                                // sheep and goats trotting across: each reaches its spot in a free lane just as you arrive (hop over them)
      var sh = Ent.createObstacle('sheep'), vx = -s * (0.8 + Math.random() * 0.5), tgt = lx(lanes[i % 2]) + (Math.random() - 0.5) * 0.7, zz = z + (i - (n - 1) / 2) * 1.15 + (Math.random() - 0.5) * 0.3;
      sh.x = tgt - vx * ta; sh.lane = lanes[i % 2]; sh.vx = vx; sh.mesh.position.set(sh.x, 0, zz); sh.mesh.rotation.y = vx > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(sh.mesh); obstacles.push(sh);
    }
    coinArc(lanes[0], z + 3.5, 6, 1.3);
    return 6;
  }
  /* the Pyramids: horses and camels with their riders, along the road or straight across it. A crossing one reaches its lane just as the runner does; the lanes behind it are open again by then */
  function mountCross(type, s, lane, z) {
    if (world.railIn(z - 4, z + 4)) return { skipped: true };
    var o = Ent.createObstacle(type), v = type === 'horse' ? 1.7 : 1.15, vx = -s * v, h = o.hit, d = h.halfD; h.halfD = h.halfW; h.halfW = d - 0.1; o.cross = true; o.lane = lane;
    if (!laneClear(o, z)) { o.skipped = true; return o; }
    o.vx = vx; o.x = lx(lane) - s * 0.35 - vx * (-z / Math.max(16, G.speed)); o.mesh.position.set(o.x, 0, z); o.mesh.rotation.y = vx > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(o.mesh); obstacles.push(o); return o;
  }
  function mountWalk(type, lane, z) { return drive(type, lane, z, type === 'horse' ? 3.4 + Math.random() : 1.3); }
  function aMount() { return Math.random() < 0.5 ? 'horse' : 'camelw'; }
  /* harder economy: coin rows get shorter the further you run (60% of the old length, then down to about 40%) */
  function thin(n) { return Math.max(3, Math.round(n * Math.max(0.4, 0.6 - G.dist / 15000))); }
  function coinLine(lane, z, n, y, kind) { n = thin(n); for (var i = 0; i < n; i++) newPickup(kind || 'coin', lx(lane), y == null ? 0.85 : y, z - i * 2); return n * 2; }
  function coinArc(lane, z, n, peak) {
    n = thin(n);
    for (var i = 0; i < n; i++) { var u = n === 1 ? 0 : i / (n - 1); newPickup('coin', lx(lane), 0.85 + Math.sin(u * Math.PI) * peak * 1.3, z - i * 1.9); } return n * 1.9;
  }
  var LANES = [-1, 0, 1];
  function shuffled() { var a = LANES.slice(); for (var i = 2; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  /* a low thing to hop over. Wooden crates are rare (one every ~450-650 m, never two in sight); most of the time it is a barrier, a pothole or simply a clear lane */
  function addLow(lane, z) {
    if (Math.random() < 0.5) { addObs('barrier', lane, z); return; }
    if (G.dist >= G.nextCrate) { if (!addObs('crate', lane, z).skipped) G.nextCrate = G.dist + 450 + Math.random() * 200; return; }
    var r = Math.random(); if (r < 0.25) addObs('barrier', lane, z); else if (r < 0.65) addObs('pothole', lane, z);
  }

  // distance (m) the runner covers in t seconds at the current speed, so row spacing scales with the speed ramp
  function sec(t) { return Math.max(16, G.speed) * t; }
  function village(t) { return (G.stage >= 2 && G.stage < 5 || G.stage === 17 || G.stage === 18 || G.stage === 20) && t === 'taxi' ? 'tuktuk' : t; }        // out by the canal and the fields there are no taxis, only tuk-tuks
  function trafficType() { var r = Math.random(); return village(r < 0.3 ? 'taxi' : r < 0.6 ? 'tuktuk' : r < 0.78 ? 'van' : r < 0.9 ? 'truck' : 'cart'); }
  /* a moving vehicle closes in faster than the street scrolls, so it is spawned further back: it then reaches the runner exactly when a parked obstacle at z would,
     and can never catch up with the row in front of it (that used to leave no room to recover after a jump) */
  function launch(o, v) {
    o.vz = v; if (o.skipped) return o;
    var sp = Math.max(16, G.speed), z = o.mesh.position.z; o.eqZ = z; o.mesh.position.z = z * (sp + v) / sp;
    if (world.railIn(o.mesh.position.z - 6, z)) { scene.remove(o.mesh); obstacles.splice(obstacles.indexOf(o), 1); o.skipped = true; return o; }      // it would have to drive along the tracks to get here
    for (var i = 0; i < obstacles.length; i++) {                              // never launch a mover that would catch something already in its lane
      var s = obstacles[i]; if (s === o || s.dead || !sameLane(s, o)) continue;
      if (catchesUp(o, o.mesh.position.z, s, s.mesh.position.z)) { scene.remove(o.mesh); obstacles.splice(obstacles.indexOf(o), 1); o.skipped = true; break; }
    }
    return o;
  }
  /* the trains of the railway road come rolling towards the runner, all at one speed so none ever runs into another.
     n of them are coupled nose to tail; the first one's nose meets him where it would have stood at z. gold = a line of coins on the roofs, riding along. */
  var TRAIN_V = 9;
  function rollTrain(type, lane, z, n, gold, ramp) {
    var sp = Math.max(16, G.speed), k = (sp + TRAIN_V) / sp, nose = null, first = null, back = 0, i, c;
    if (STAGE_LEN - (G.dist + 130) % STAGE_LEN < 70) ramp = false;                                                     // the end of the line: no room for a longer train
    for (i = ramp ? -1 : 0; i < (n || 1); i++) {
      var o = Ent.createObstacle(i < 0 ? 'ramp' : type), hd = o.hit.halfD; o.lane = lane; o.x = lx(lane); o.vz = o.vz0 = TRAIN_V;
      if (nose == null) nose = z * k;
      if (!laneClear(o, nose - hd)) break;
      o.mesh.position.set(o.x, 0, nose - hd); scene.add(o.mesh); obstacles.push(o); first = first || o;
      back += (hd * 2 + 2.1) / k; o.eqZ = z - back + hd;                      // how much road it takes up, seen from the runner
      if (i < 0) for (c = 2; c < 10.5; c += 2.6) newPickup('coin', o.x, c / 10.5 * 3.4 + 0.85, nose - c).vz = TRAIN_V;
      else if (gold) for (c = 3; c < hd * 2 - 2; c += 2.6) { var q = newPickup('coin', o.x, o.hit.y1 + 0.85, nose - c); q.vz = TRAIN_V; }
      nose -= hd * 2 + 2.1;
    }
    return first;
  }
  /* coins that climb in front of a train: follow them with a jump and he lands on its roof */
  function climbGold(lane, z) {
    for (var t = 0.06; t < 0.5; t += 0.1) { var c = newPickup('coin', lx(lane), 0.85 + JUMP_V_ROOF * t - GRAV * t * t / 2, z + (0.52 - t) * Math.max(16, G.speed)); c.climb = true; }
  }
  function drive(type, lane, z, v) { return launch(addObs(type, lane, z), v); }
  function clampLane(l) { return Math.max(-1, Math.min(1, l)); }
  var AREA_NAMES = ['البلد', 'السوق', 'القناة', 'الغيطان', 'الاستاد', 'المطار', 'الأهرامات', 'الحسين', 'النيل', 'المحطة', 'القلعة', 'أم كلثوم', 'الأقصر', 'الإسكندرية', 'أسوان', 'وسط البلد', 'المعز', 'سيوة', 'النوبة', 'الغردقة', 'سانت كاترين', 'بورسعيد', 'الفوانيس'];
  /* weddings (فرح): a tent, the couple and a crowd beside the road, with a dancing crowd filling one lane; two or more thousand metres apart */
  var WEDS = [], wedPool = { '-1': [], '1': [] };
  function spawnWedding(side, z) {
    var r = wedPool[side].pop(); if (!r) { r = Ent.createWedding(side); } r.position.set(0, 0, z); r.visible = true; scene.add(r); world.clearSide(side, z, 6);
    WEDS.push({ root: r, z: z, side: side, wl: r.userData.wl, warned: false });
  }
  function clearWeds() { while (WEDS.length) { var w = WEDS.pop(); scene.remove(w.root); wedPool[w.side].push(w.root); } }
  var wedWarnT = 0;
  function wedWarnOff() { var el = $('wedWarn'); if (el) el.className = ''; }
  function wedWarn(side) {
    var el = $('wedWarn'); if (!el) return;
    el.className = ''; void el.offsetWidth; el.classList.add('show', side > 0 ? 'r' : 'l');
    el.querySelector('.ww-ar').textContent = side > 0 ? '→' : '←';
    el.querySelector('.ww-tx').textContent = side > 0 ? L('🎉 فرح\nعلى يمينك!', '🎉 Wedding\non the right!') : L('🎉 فرح\nعلى شمالك!', '🎉 Wedding\non the left!');
    clearTimeout(wedWarnT); wedWarnT = setTimeout(function () { el.className = ''; }, 4200);
    Sfx.tone(988, 0.16, { type: 'triangle', vol: 0.25 }); Sfx.tone(1319, 0.16, { type: 'triangle', vol: 0.25, delay: 0.16 }); Sfx.tone(1568, 0.3, { type: 'triangle', vol: 0.25, delay: 0.32 });
  }
  function updateWeds(dt, step) {
    var near = 0;
    for (var i = WEDS.length - 1; i >= 0; i--) {
      var w = WEDS[i]; w.z += step; w.root.position.z = w.z;
      if (w.z > 40) { scene.remove(w.root); wedPool[w.side].push(w.root); WEDS.splice(i, 1); continue; }
      if (w.z > -80 && w.z < 12) Ent.wedAnim(w.wl, G.t, 1);
      if (w.z > -40 && w.z < 0 && G.state === 'playing') evWant('wed', 2.5);
      if (!w.warned && G.state === 'playing') { w.warned = true; wedWarn(w.side); }
      near = Math.max(near, Math.pow(Math.max(0, 1 - Math.abs(w.z + 2) / 75), 1.4));
    }
    Sfx.wedLoop(G.state === 'playing' ? near : 0);
  }
  function feature(z) {                                              // a bridge or a tunnel; the obstacles and coins on it sit on its slopes and deck
    var kind = (G.featN++ % 2) ? 'tunnel' : 'bridge', sea = Ent.byWater(stageAt(G.dist - z + 42)), nm = (kind === 'bridge' ? 'كوبري ' : 'نفق ') + AREA_NAMES[stageAt(G.dist - z + 42)];
    var f = Ent.createStructure(kind, nm); if (f.track) f.track.visible = !sea; f.z = z; f.mesh.position.z = z; scene.add(f.mesh); FEAT.push(f);
    var l = shuffled(), mid = f.L / 2;
    coinLine(l[0], z - 4, 8); coinArc(l[1], z - mid + 6, 6, 1.3);
    if (kind === 'bridge') { addObs('barrier', l[1], z - mid); addLow(l[2], z - mid - 16); coinLine(l[0], z - mid - 10, 6); }
    else { addObs('van', l[2], z - f.c0 - 12); addLow(l[1], z - f.c0 - 30); coinLine(l[0], z - f.c0 - 22, 7); }
    G.featEnd = z - f.L; G.nextFeat = G.dist + 650 + Math.random() * 350;
    return f.L;
  }
  function buffalo(lane, z) {                                      // a water buffalo standing across the lane, facing either way
    var o = addObs('buffalo', lane, z); if (!o.skipped) o.mesh.rotation.y = Math.random() < 0.5 ? 0 : Math.PI; return o;
  }

  var PATTERNS = [
    { w: function () { var at = G.dist % (STAGE_LEN * ROUND) - ORD.indexOf(4) * STAGE_LEN; return G.dist >= G.nextWed && !(at > -250 && at < 750) ? 70 : 0; }, min: 450,      // (not beside the stadium: two big crowds in one picture were the heaviest moment of the whole trip, so the wedding waits a little)
       f: function (z) {
      var side = Math.random() < 0.5 ? -1 : 1; if (world.stationNear(side, z, 8)) side = -side; var l = shuffled().filter(function (x) { return x !== side; }); addObs('zaffa', side, z); spawnWedding(side, z); coinLine(l[0], z + 2, 8); coinArc(l[1], z - 2, 6, 1.2);
      G.nextWed = G.dist + 2000 + Math.random() * 700; return 7; } },
    // ---- a bridge to climb or a tunnel to dive into, every 650-1000 m ----
    // ---- the planted island: right or left, coins on both sides. Only twice in a run: once near the start, once in the very last stage ----
    { w: function () { return G.dist >= G.nextIsl && ASPH[world.stage()] && ASPH[stageAt(G.dist + 150)] && !roadBusy(SPAWN_Z - 14, 32) ? 45 : 0; }, min: 260, f: function (z) {
      var o = Ent.createObstacle('island'), c = z - o.hit.halfD, s = Math.random() < 0.5 ? -1 : 1; o.lane = 0; o.x = 0; if (!laneClear(o, c)) return 3; o.mesh.position.set(0, 0, c); scene.add(o.mesh); obstacles.push(o);
      coinLine(s, z - 2, 9); coinLine(-s, z - 14, 7); if (G.dist > 700) addLow(-s, z - 9); G.nextIsl = G.dist < (ROUND - 2) * STAGE_LEN ? (ROUND - 1) * STAGE_LEN + 150 + Math.random() * 150 : Infinity; return 36; } },
    // ---- the delivery bike, between the lanes, behind an easy row ----
    { w: function () { return G.dist >= G.nextMoto ? 35 : 0; }, min: 170, f: function (z) {
      var o = moto(z); if (!o.skipped) G.nextMoto = G.dist + 230 + Math.random() * 200; var l = shuffled(); addLow(l[0], z - 7); coinLine(l[1], z, 8); return 8; } },
    { w: function () { return G.dist >= G.nextFeat && !roadBusy(SPAWN_Z - 60, 66) ? 40 : 0; }, min: 300, f: function (z) { return feature(z); } },
    // ---- village stages: each brings its own obstacle (st = stage index; full weight on its stage, a little afterwards) ----
    { w: 6, st: 1, min: 0, f: function (z) { var l = shuffled(); drive('karo', l[0], z, 3 + Math.random() * 2); coinLine(l[1], z, 8); return 4; } },
    { w: 4, st: 1, min: 0, f: function (z) { var l = shuffled(); drive('karo', l[0], z, 3 + Math.random() * 1.5); addLow(l[1], z - 2); coinArc(l[1], z + 2, 5, 1.2); return 4; } },
    // ---- the Pyramids: horses and camels, along the road and across it ----
    { w: 22, only: [6], min: 0, f: function (z) { var l = shuffled(); mountWalk(aMount(), l[0], z); if (G.dist > 1000 && Math.random() < 0.5) addLow(l[1], z - 2); coinLine(l[2], z, 7); return 4; } },
    { w: 22, only: [6], min: 0, f: function (z) { var s = Math.random() < 0.5 ? -1 : 1, l = Math.random() < 0.5 ? 0 : -s; mountCross(aMount(), s, l, z); coinLine(s, z + 1, 7); return 3; } },
    { w: 15, only: [6], min: 1000, f: function (z) { var s = Math.random() < 0.5 ? -1 : 1; mountCross('camelw', s, -s, z); mountCross(aMount(), s, 0, z - 6.5); coinLine(s, z, 7); return 7; } },
    { w: 12, only: [6], min: 1000, f: function (z) { var l = shuffled(); mountWalk('horse', l[0], z); mountWalk('camelw', l[1], z - 3); coinLine(l[2], z, 7); return 6; } },
    // ---- Alexandria: lorries carrying fishing boats ----
    { w: 28, only: [10, 13, 19, 21], min: 0, f: function (z) { var l = shuffled(); drive('boatcar', l[0], z, 5 + Math.random() * 3); if (G.dist > 1000 && Math.random() < 0.45) addLow(l[1], z - 1); coinLine(l[2], z, 8); return 7; } },
    { w: 14, only: [10, 13, 19, 21], min: 1000, f: function (z) { var l = shuffled(); drive('boatcar', l[0], z, 6 + Math.random() * 2); drive(trafficType(), l[1], z - 3, 6 + Math.random() * 2); coinLine(l[2], z, 8); return 8; } },
    { w: 6, st: 3, only: [3], min: 0, f: function (z) { var l = shuffled(); buffalo(l[0], z); coinLine(l[1], z + 3, 8); return 3; } },
    { w: 4, st: 3, only: [3], min: 0, f: function (z) { var l = shuffled(); buffalo(l[0], z); addObs('hay', l[1], z - 1); coinArc(l[1], z + 3, 5, 1.3); return 3; } },
    { w: 6, st: 3, min: 0, f: function (z) { var l = shuffled(); drive('tractor', l[0], z, 5 + Math.random() * 3); coinLine(l[1], z, 8); return 4; } },
    { w: 4, st: 3, min: 0, f: function (z) { var l = shuffled(); drive('tractor', l[0], z, 5 + Math.random() * 2); addObs('hay', l[1], z); coinLine(l[2], z, 8); return 4; } },
    { w: 6, st: 4, min: 0, f: function (z) { var l = shuffled(); addObs('balls', l[0], z); coinArc(l[0], z + 4, 6, 1.4); coinLine(l[1], z + 3, 6); return 3; } },
    { w: 4, st: 4, min: 0, f: function (z) { var l = shuffled(); addObs('balls', l[0], z); addObs('balls', l[1], z); coinArc(l[2], z + 3, 6, 1.2); return 3; } },
    { w: 3, st: 4, min: 0, f: function (z) { addObs('balls', -1, z); addObs('balls', 0, z); addObs('balls', 1, z); coinArc(0, z + 3, 6, 1.5); return 3; } },
    // ---- railway road: big passenger trains and locomotives to dodge by changing lane, a level crossing ----
    { w: 6, st: 9, min: 0, f: function (z) { var l = shuffled(); rollTrain('train', l[0], z, STAGE_LEN - (G.dist + 130) % STAGE_LEN > 95 ? 3 : 2, true, true); coinLine(l[1], z, 9); return 4; } },
    { w: 5, st: 9, min: 0, f: function (z) { var l = shuffled(); rollTrain('train', l[0], z, 2, true, true); rollTrain('train', l[1], z - 16, 1, true); coinLine(l[2], z, 10); return 5; } },
    { w: 5, st: 9, min: 0, f: function (z) { var l = shuffled(); rollTrain('train', l[0], z, 1, true, true); rollTrain('train', l[1], z - 22, 2, true); coinLine(l[2], z, 8); coinLine(l[2], z - 26, 8); return 6; } },      // from one roof across to the next
    { w: 4, st: 9, min: 0, f: function (z) { var l = shuffled(); rollTrain('train', l[0], z, 1, true); climbGold(l[0], z); rollTrain('train', l[1], z - 4, 1, true); coinLine(l[2], z, 9); return 5; } },
    { w: 3, st: 9, min: 0, f: function (z) { var l = shuffled(); addObs('crossing', 0, z); rollTrain('train', l[0], z - 14, 1, true, true); coinLine(l[1], z, 8); coinLine(l[2], z - 10, 8); return 5; } },
    // ---- airport road: luggage trolleys left in the road, airport taxis ----
    { w: 3, st: null, min: 200, f: function (z) { var l = shuffled(); addObs('pothole', l[0], z); coinArc(l[0], z + 3, 5, 1.2); coinLine(l[1], z, 7); return 3; } },
    { w: 3, st: null, min: 260, f: function (z) { var l = shuffled(); addObs('licorice', l[0], z); coinLine(l[1], z, 8); return 3; } },
    { w: 3, st: null, min: 320, f: function (z) { var l = shuffled(); addObs('sugarcane', l[0], z); coinLine(l[1], z + 2, 7); return 3; } },
    { w: 6, st: 14, min: 0, f: function (z) { var l = shuffled(); addObs('licorice', l[0], z); addObs('sugarcane', l[1], z - 4); coinLine(l[2], z, 8); return 4; } },
    { w: 5, st: 14, min: 0, f: function (z) { var l = shuffled(); addObs('pothole', l[0], z); addObs('pothole', l[1], z - 3); coinArc(l[2], z + 3, 6, 1.2); return 3; } },
    { w: 5, st: 14, min: 0, f: function (z) { var l = shuffled(); drive('tuktuk', l[0], z, 9 + Math.random() * 3); addObs('licorice', l[1], z - 6); coinLine(l[2], z, 8); return 4; } },
    { w: 6, st: 5, min: 0, f: function (z) { var l = shuffled(); addObs('bags', l[0], z); coinArc(l[0], z + 4, 6, 1.4); drive('taxi', l[1], z - 10, 4 + Math.random() * 2); return 3; } },
    { w: 4, st: 5, min: 0, f: function (z) { var l = shuffled(); addObs('bags', l[0], z); addObs('bags', l[1], z - 6); coinLine(l[2], z, 8); return 7; } },
    // ---- the newer places (15-22): their own things to pass round or hop over, camels in the oasis and the mountains, carts in the old street (places.js) ----
    { w: 20, only: [15, 16, 17, 18, 19, 21, 22], min: 0, f: function (z) { var l = shuffled(); addObs(ownBig(), l[0], z); if (G.dist > 1200 && Math.random() < 0.5) addObs(ownLow(), l[1], z - 3); coinLine(l[2], z, 8); return 4; } },
    { w: 20, only: [15, 16, 17, 18, 19, 20, 21, 22], min: 0, f: function (z) { var l = shuffled(); addObs(ownLow(), l[0], z); coinArc(l[0], z + 4, 6, 1.4); if (G.dist > 1200 && Math.random() < 0.6) addObs(ownLow(), l[1], z - 5); return 4; } },
    { w: 10, only: [15, 16, 17, 18, 19, 21, 22], min: 1000, f: function (z) { var l = shuffled(); addObs(ownBig(), l[0], z); addObs(ownLow(), l[1], z); addObs(ownLow(), l[2], z - sec(0.8)); coinArc(l[2], z - sec(0.8) + 4, 6, 1.3); return 6; } },
    { w: 18, only: [17, 20], min: 0, f: function (z) { var l = shuffled(); mountWalk('camelw', l[0], z); if (Math.random() < 0.6) addObs(ownLow(), l[1], z - 2); coinLine(l[2], z, 7); return 4; } },
    { w: 14, only: [17, 20], min: 0, f: function (z) { var s = Math.random() < 0.5 ? -1 : 1, l = Math.random() < 0.5 ? 0 : -s; mountCross('camelw', s, l, z); coinLine(s, z + 1, 7); return 3; } },
    { w: 14, only: [20], min: 0, f: function (z) { var l = shuffled(); addObs('barrier', l[0], z); addObs('rocks', l[1], z - 1); coinLine(l[2], z, 7); return 4; } },
    { w: 14, only: [16], min: 0, f: function (z) { var l = shuffled(); drive('karo', l[0], z, 3 + Math.random() * 2); addObs('trays', l[1], z - 3); coinLine(l[2], z, 8); return 4; } },
    // ---- warm-up set: always available ----
    { w: function () { return Math.max(0.12, 1.6 - G.dist / 200); }, min: 0, f: function (z) { var l = shuffled(); return coinLine(l[0], z, 9); } },
    { w: 4, min: 0, f: function (z) { var l = shuffled(); addLow(l[0], z); coinLine(l[1], z + 3, 8); return 3; } },
    { w: 3, min: 0, f: function (z) { var l = shuffled(); addLow(l[0], z); coinArc(l[0], z + 4, 6, 1.1); return 3; } },
    { w: 3, min: 40, f: function (z) { var l = shuffled(); addLow(l[0], z); addLow(l[1], z); coinLine(l[2], z + 3, 7); return 3; } },
    { w: 3, min: 90, f: function (z) { var l = shuffled(); addObs('van', l[0], z); coinLine(l[1], z + 4, 8); return 5; } },
    { w: 3, min: 110, f: function (z) { var l = shuffled(); addObs('sign', l[0], z); coinLine(l[1], z + 5, 6); return 3; } },
    { w: 3, min: 140, f: function (z) { var l = shuffled(); addObs('van', l[0], z); addObs('cart', l[1], z); coinLine(l[2], z + 4, 9); return 5; } },
    // ---- city traffic: taxis, tuk-tuks and trucks driving at you (all lethal) + people crossing the street ----
    { w: 4, min: 60, f: function (z) { var l = shuffled(); drive(trafficType(), l[0], z, 8 + Math.random() * 5); coinLine(l[1], z, 8); return 3; } },
    { w: 3, min: 70, f: function (z) { var l = shuffled(); drive(Math.random() < 0.5 ? 'ambu' : 'cop', l[0], z, 13 + Math.random() * 3); drive(Math.random() < 0.5 ? 'taxi' : 'tuktuk', l[1], z - 9, 9 + Math.random() * 3); coinLine(l[2], z, 9); return 3; } },
    { w: 3, min: 100, f: function (z) { var l = shuffled(); drive('tuktuk', l[0], z, 9 + Math.random() * 4); drive('taxi', l[1], z - 8, 10 + Math.random() * 4); coinLine(l[2], z, 8); return 3; } },
    { w: 3, min: 150, f: function (z) { var l = shuffled(); drive('truck', l[0], z, 7 + Math.random() * 3); addLow(l[1], z + 2); coinArc(l[2], z + 3, 6, 1.1); return 5; } },
    { w: 3, min: 180, f: function (z) { var l = shuffled(); drive('taxi', l[0], z, 11); drive('truck', l[1], z - 5, 8); coinLine(l[2], z, 9); return 5; } },
    { w: 2, min: 260, f: function (z) { var l = shuffled(); drive('tuktuk', l[0], z, 12); drive('tuktuk', l[1], z - 11, 10); drive('taxi', l[0], z - 24, 13); coinLine(l[2], z, 9); return 6; } },
    // ---- funny street life: a Bedouin hauling a stubborn camel while his sheep and goats wander across the zebra crossing ----
    { w: 2, min: 150, f: function (z) { return herd(z); } },
    { w: 2, min: 60, f: function (z) { crossing(z); var l = shuffled(); addLow(l[0], z - 4); coinLine(l[1], z + 2, 9); return 4; } },
    // ---- mid game ----
    { w: 3, min: 190, f: function (z) { var l = shuffled(); addObs('sign', l[0], z); addObs('sign', l[1], z); coinLine(l[2], z + 4, 6); return 3; } },
    { w: 2, min: 230, f: function (z) { addObs('barrier', -1, z); addObs('barrier', 0, z); addObs('barrier', 1, z); coinArc(0, z + 3, 6, 1.4); return 3; } },
    { w: 2, min: 250, f: function (z) { var l = shuffled(); addObs('sign', l[0], z); addObs('van', l[1], z); addLow(l[2], z); return 5; } },
    { w: 2, min: 220, f: function (z) { var l = shuffled(); addObs('van', l[0], z); coinLine(l[0], z + 1.5, 4, 3.6); coinLine(l[1], z + 8, 5); return 6; } },
    // slalom: three rows, the free lane drifts by one lane each row (coins mark the way)
    { w: 3, min: 120, f: function (z) {
      var free = LANES[(Math.random() * 3) | 0], d = sec(0.8), k, l;
      for (k = 0; k < 3; k++) {
        for (l = -1; l <= 1; l++) if (l !== free) { if (G.dist > 350 && Math.random() < 0.5) addObs('van', l, z - k * d); else addLow(l, z - k * d); }
        newPickup('coin', lx(free), 0.85, z - k * d); newPickup('coin', lx(free), 0.85, z - k * d - 1.6);
        free = free === 0 ? (Math.random() < 0.5 ? -1 : 1) : 0;   // always one lane step away, so it can be reached in time
      }
      return 3 * d; } },
    // jump the barrier wall, then slide under the laundry line right after landing
    { w: 3, min: 200, f: function (z) {
      addObs('barrier', -1, z); addObs('barrier', 0, z); addObs('barrier', 1, z); addObs('sign', shuffled()[0], z - sec(0.95));
      coinArc(0, z + 2, 5, 1.3); return 3; } },
    // two vans block the street and the only free lane has a low crate to hop
    { w: 2, min: 280, f: function (z) {
      var l = shuffled(); addObs('van', l[0], z); addObs('van', l[1], z); addLow(l[2], z + 1.5); coinArc(l[2], z + 4, 5, 1.2); return 6; } },
    // a delivery cart rushing at you faster than the street scrolls
    { w: 3, min: 160, f: function (z) {
      var l = shuffled(); drive(Math.random() < 0.5 ? 'cart' : 'van', l[0], z, 9 + Math.random() * 4); coinLine(l[1], z, 8); return 3; } },
    { w: 2, min: 360, f: function (z) {
      var l = shuffled(); drive('van', l[0], z, 11); drive('cart', l[1], z - 6, 8); coinLine(l[2], z, 9); return 3; } },
    // freight: two vans back to back in one lane, a crate in the next one
    { w: 2, min: 300, f: function (z) {
      var l = shuffled(); addObs('van', l[0], z); addObs('van', l[0], z - 7.5); addLow(l[1], z - 3.5); coinLine(l[2], z, 10); return 5; } },
    // stutter: low, tall, slide in the same lane one after another
    { w: 2, min: 420, f: function (z) {
      var lane = LANES[(Math.random() * 3) | 0], d = sec(0.75);
      addLow(lane, z); addObs('sign', lane, z - d); addObs('barrier', clampLane(lane + (lane === 1 ? -1 : 1)), z - 2 * d);
      coinArc(lane, z - 0.5 * d, 4, 1.1); return 3; } }
  ];
  /* coins never vanish in front of the player. Only out in the haze, as a row is placed, is a coin that would sit in a vehicle's way left out;
     if a vehicle does reach a coin later on, the coin hops over its roof and lands back on the road behind it (coinLift) */
  function coinLift(p) {
    var up = 0;
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i], h = o.hit; if (o.dead || h.wide || h.slide || h.isl || Math.abs(p.x - o.x) > h.halfW + 0.35 || p.y < h.y0 - 0.2 || p.y > h.y1 + 0.45) continue;
      var d = Math.abs(p.z - o.mesh.position.z) - h.halfD - 0.35; if (d >= 3.2) continue;
      var k = d <= 0 ? 1 : 1 - d / 3.2; up = Math.max(up, (h.y1 + 0.5 - p.y) * k * k * (3 - 2 * k));
    }
    return up;
  }
  /* gold from the very first second: four short rows laid out ahead of the runner, popping up one after the other */
  function openingGold(short) {
    var a = Math.random() < 0.5 ? -1 : 1, n = 0;
    [[0, -12], [a, -31], [-a, -50], [0, -69]].slice(0, short ? 1 : 4).forEach(function (q) { for (var i = 0; i < 6; i++) { var c = newPickup('coin', lx(q[0]), 0.85, q[1] - i * 2); c.pop = -0.035 * n++; c.obj.scale.setScalar(0.001); } });
  }
  function coinUnsafe(pk) {
    if (pk.climb || pk.vz) return false;                                        // laid out together with its train
    var cz = pk.z, ghost = { hit: { halfD: 0.3 } };
    for (var i = 0; i < obstacles.length; i++) {
      var q = obstacles[i]; if (q.dead || q.hit.wide || q.hit.slide || q.type === 'moto') continue;
      if (Math.abs(pk.x - q.x) > q.hit.halfW + 1.0) continue;
      var qz = q.mesh.position.z;
      if (Math.abs(cz - qz) < q.hit.halfD + 0.5 && pk.y > q.hit.y0 - 0.2 && pk.y < q.hit.y1 + 0.15) return true;   // inside it
      if ((q.vz || 0) > 0.5 && qz < cz && pk.y < q.hit.y1 + 0.15 && catchesUp(q, qz, ghost, cz)) return true;       // it would overtake the coin
    }
    return false;
  }
  function sanitizeCoins() {
    for (var i = 0; i < pickups.length; i++) { var pk = pickups[i]; if ((pk.kind === 'coin' || pk.kind === 'tuna') && !pk.taken && !pk.mag && pk.z < -86 && coinUnsafe(pk)) pk.taken = true;
      else if (pk.kind === 'coin' && !pk.taken && pk.z < -60) for (var j = 0; j < obstacles.length; j++) { var q = obstacles[j]; if (!q.dead && q.hit.isl && Math.abs(pk.x - q.x) < q.hit.halfW + 0.3 && Math.abs(pk.z - q.mesh.position.z) < q.hit.halfD + 0.5) { pk.taken = true; break; } } }
  }
  /* what may be placed at the horizon: 1 = the railway (only trains), 0 = an ordinary street, -1 = where one turns into the other: a little gold and nothing else */
  function railZone() {
    var ws = world.stage(), left = STAGE_LEN - (G.dist + 130) % STAGE_LEN;                              // metres until the horizon changes
    if (ws === 9) return left > 50 && !world.roadIn(SPAWN_Z - 28, SPAWN_Z + 3) ? 1 : -1;
    return world.railIn(SPAWN_Z - 31, SPAWN_Z + 6) || (ws === 8 && left < 70) ? -1 : 0;
  }
  /* a row that came out empty (only coins, or its obstacles found no room) gets one thing to dodge, in a lane without coins: never a long bare street */
  function filler(z, p0) {
    var used = {}, i; for (i = p0; i < pickups.length; i++) used[Math.round(pickups[i].x / LANE)] = 1;
    var l = shuffled().filter(function (q) { return !used[q]; }); if (!l.length) return;
    if (G.stage === 6 && world.stage() === 6) mountWalk(aMount(), l[0], z); else if (Math.random() < 0.55) drive(trafficType(), l[0], z, 5 + Math.random() * 3); else addObs(Math.random() < 0.6 ? 'barrier' : 'pothole', l[0], z);
  }
  function ownOf(k) { var d = G.dist - SPAWN_Z, id = stageAt(d), W = stageAt(d - 8) === id && stageAt(d + 30) === id && Places.WAY[id], a = W && W[k].filter(function (t) { return Places.OB[t]; }); return a && a.length ? a[(Math.random() * a.length) | 0] : k ? 'barrier' : 'cart'; }
  function ownBig() { return ownOf(0); }
  function ownLow() { return ownOf(1); }
  function spawnPattern() {
    var zone = railZone();
    var wt = function (p) { var w = typeof p.w === 'function' ? p.w() : p.w; if (p.st === 9 || zone > 0) return p.st === 9 && zone > 0 ? w : 0; if (p.only && (p.only.indexOf(G.stage) < 0 || p.only.indexOf(world.stage()) < 0)) return 0; if (p.st != null && p.st !== G.stage && (G.stage > 14 || world.stage() > 14)) return 0; if (p.st != null) w *= G.stage === p.st ? 1 : G.seen[p.st] ? 0.25 : 0; return w; };
    var avail = PATTERNS.filter(function (p) { return G.dist >= p.min * 0.3 && wt(p) > 0; }), tot = 0, i;
    avail.forEach(function (p) { tot += wt(p); });
    var r = Math.random() * tot, sel = avail[0] || PATTERNS.filter(function (p) { return p.st == null; })[0];
    for (i = 0; i < avail.length; i++) { r -= wt(avail[i]); if (r <= 0) { sel = avail[i]; break; } }
    var o0 = obstacles.length, p0 = pickups.length;
    if (zone < 0) coinLine(LANES[(Math.random() * 3) | 0], SPAWN_Z, 7);
    else if (!(G.dist >= G.nextEvent && !zone && spawnEvent(SPAWN_Z))) sel.f(SPAWN_Z);   // the railway has no road traffic: only trains, locomotives and crossings
    if (!zone && G.dist > 120 && obstacles.length === o0 && G.featEnd == null) filler(SPAWN_Z, p0);
    // real depth of what was just placed (vans are 5 m long, coin lines trail far behind the row)
    var obsEnd = SPAWN_Z, pkEnd = SPAWN_Z, tall = false, nObs = obstacles.length - o0;
    var rail = false;
    for (i = o0; i < obstacles.length; i++) { var ob = obstacles[i]; obsEnd = Math.min(obsEnd, (ob.eqZ != null ? ob.eqZ : ob.mesh.position.z) - ob.hit.halfD); if (ob.hit.tall) tall = true; if (ob.type === 'train' || ob.type === 'loco') rail = true; }
    if (G.featEnd != null) { obsEnd = Math.min(obsEnd, G.featEnd); G.featEnd = null; tall = true; }
    var depth = SPAWN_Z - obsEnd;
    // occasional tuna can + power-ups ride behind the row
    if (Math.random() < 0.12) newPickup('tuna', lx(LANES[(Math.random() * 3) | 0]), 0.8, obsEnd - 3);
    // a hover-scooter lying on the road to ride: once early in the run, again after 300 coins and after 700 coins
    G.scSpawn = G.scSpawn || {};
    var scKey = !G.scSpawn.a && G.dist >= 140 ? 'a' : !G.scSpawn.b && G.runCoins >= 300 ? 'b' : !G.scSpawn.c && G.runCoins >= 700 ? 'c' : null;
    if (scKey && !HV.active) { G.scSpawn[scKey] = 1; newPickup('hover', lx(LANES[(Math.random() * 3) | 0]), 0.95, obsEnd - 10); }
    if (G.dist >= G.nextPower) {
      G.nextPower = G.dist + 380 + Math.random() * 220;
      var kinds = ['magnet', 'sneakers', 'double', 'shield'], k = kinds[G.powerCount++ % 4];
      newPickup(k, lx(LANES[(Math.random() * 3) | 0]), 1.1, obsEnd - 8);
    }
    if (G.dist >= G.nextLetter && !G.letterLive) {
      G.nextLetter = G.dist + 480 + Math.random() * 260; G.letterLive = true;
      var lp = newPickup('letter', lx(LANES[(Math.random() * 3) | 0]), 1.35, obsEnd - 14); lp.letter = nextLetterIdx();
    }
    sanitizeCoins();
    // never a long dry stretch: a row without gold, a while after the last one, gets a short line of coins behind it in a lane that is clear
    var gotGold = false; for (i = p0; i < pickups.length; i++) if (pickups[i].kind === 'coin' && !pickups[i].taken) gotGold = true;
    if (!gotGold && G.dist - (G.goldAt || 0) > 40) {
      var gl = shuffled(), gz = Math.min(obsEnd, SPAWN_Z) - 3;
      for (i = 0; i < 3 && !gotGold; i++) { var ok = true; for (var gi = 0; gi < 4; gi++) if (coinUnsafe({ x: lx(gl[i]), y: 0.85, z: gz - gi * 2 })) ok = false; if (ok) { gotGold = true; for (gi = 0; gi < 4; gi++) newPickup('coin', lx(gl[i]), 0.85, gz - gi * 2); } }
    }
    if (gotGold) G.goldAt = G.dist;
    var coinEnd = SPAWN_Z; for (i = p0; i < pickups.length; i++) if (!pickups[i].vz) { if (pickups[i].kind === 'coin') coinEnd = Math.min(coinEnd, pickups[i].z); else pkEnd = Math.min(pkEnd, pickups[i].z); }
    // always leave at least ~1.1 s of reaction time after the back of a row (more after tall / multi-lane rows)
    var hard = Math.max(0, Math.min(1, (G.dist - 300) / 1500));                                       // rows come close together early in the run; never much tighter than the old hardest
    var react = Math.max(0.5, 0.58 - G.dist / 6000) - 0.03 * hard + (tall ? 0.12 : 0) + (nObs >= 2 ? 0.05 : 0) + (rail ? 0.55 : 0) + Math.random() * 0.1;   // a whole train needs room to switch lanes again afterwards   // breathing room shrinks as the run goes on
    var room = depth + G.speed * react + 2;                  // a long trail of coins no longer pushes the next row far away: it may run on beside it (sanitizeCoins clears any coin that would be unsafe)
    G.spawnGap = Math.max(room, (SPAWN_Z - pkEnd) + 3, Math.min(SPAWN_Z - coinEnd + 3, room + 3));
  }

  /* ---------- input ---------- */
  function moveLane(d) {
    if (G.state !== 'playing') return;
    var n = Math.max(-1, Math.min(1, P.lane + d));
    if (n === 0 && P.lane !== 0 && islandAt(Math.max(4, G.speed * 0.22))) { if (G.t - (G.islT || -9) > 0.25) { G.islT = G.t; Sfx.tone(190, 0.09, { type: 'triangle', vol: 0.16, to: 150 }); } return; }   // the kerb of the island: stay on your side
    if (n !== P.lane) { P.lx0 = P.x; P.lt = 0; P.lane = n; Sfx.whoosh(); tutAction('lr'); }
  }
  var VEH = { boatcar: 1, van: 1, taxi: 1, tuktuk: 1, truck: 1, cart: 1, tractor: 1 };
  var LANE_T = 0.16;
  // a train / locomotive roof is solid ground: you can land on it and run along it. With the Super Sneakers every car, van and truck is too
  function roofed(o) { return isTrain(o) ? 1 : P.snk && LETHAL[o.type] ? 2 : 0; }
  function roofAt() {
    var r = 0;
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i], k = o.dead ? 0 : roofed(o); if (!k) continue;
      var h = o.hit, z = o.mesh.position.z;
      if (Math.abs(P.x - o.x) < h.halfW + (k > 1 ? 0.3 : -0.1) && Math.abs(z) < h.halfD + (k > 1 ? 0.35 : 1.15) && !(h.ramp && z + h.halfD < 0) && topOf(o) > r) { r = topOf(o); if (h.ramp) G.onRamp = G.t; }
    }
    return r;
  }
  /* on the railway his jump is just high enough to get onto a train that is close (his ordinary jump is 2.55 m, a roof is 3.4 m) */
  var JUMP_V_ROOF = 15.8;
  function isTrain(o) { return o.type === 'train' || o.type === 'loco' || o.type === 'ramp'; }
  function topOf(o) { return o.hit.ramp ? Math.max(0, Math.min(1, (o.mesh.position.z + o.hit.halfD) / o.hit.ramp)) * o.hit.y1 : o.hit.y1; }      // how high its top is right where he stands: the ramp wagon climbs
  function trainNear() {
    if (P.y > 0.6) return false;
    for (var i = 0; i < obstacles.length; i++) { var o = obstacles[i]; if (o.dead || !isTrain(o) || o.hit.ramp) continue; var z = o.mesh.position.z, d = o.hit.halfD; if (z - d < 1 && z + d > -(G.speed + (o.vz || 0)) * 1.05) return true; }
    return false;
  }
  function jump() {
    if (G.state !== 'playing') return;
    if (!P.grounded) { P.jumpBuf = 0.14; return; }                             // jump pressed a hair before landing: it fires on touchdown
    if (P.grounded) {
      P.vy = P.v0 = P.sneakers > 0 ? JUMP_V_HI : trainNear() ? JUMP_V_ROOF : JUMP_V; P.grounded = false; P.slideT = 0; P.wantSlide = false; Sfx.jump(); if (P.sneakers > 0) Sfx.whooshHigh(); missionEvent('jumps', 1); tutAction('up');
      if (Math.random() < 0.12 && meowOk(14)) { Sfx.meow(false); runner.react.meowT = 0.45; }
      particles.burst(P.x, 0.1, 0, 0xcccccc, 6, 2, 1);
    }
  }
  function slide() {
    if (G.state !== 'playing') return;
    if (!P.grounded) { if (!P.wantSlide) Sfx.dash(); P.vy = Math.min(P.vy, -36); P.wantSlide = true; P.fastFall = true; particles.burst(P.x, P.y + 0.3, 0.2, 0xdfe6f2, 5, 2.5, 1); return; }
    if (P.slideT <= 0) { P.slideT = SLIDE_T; Sfx.slide(); missionEvent('slides', 1); tutAction('down'); particles.burst(P.x, 0.1, 0.3, 0xd9cdb5, 8, 2.5, 1); }
  }

  /* ---------- MEOW shockwave: wipes the road ahead, scares the dogs back. Charges: 1 per run + 1 per 25 coins (max 3) ---------- */
  var shockRing = new T.Mesh(new T.TorusGeometry(1, 0.09, 8, 40), new T.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  shockRing.rotation.x = Math.PI / 2; shockRing.visible = false; scene.add(shockRing);

  var keyMap = { ArrowLeft: 'L', a: 'L', A: 'L', ArrowRight: 'R', d: 'R', D: 'R', ArrowUp: 'U', w: 'U', W: 'U', ' ': 'U', ArrowDown: 'D', s: 'D', S: 'D', p: 'P', P: 'P', m: 'M', M: 'M', Escape: 'P', Enter: 'N', e: 'S', E: 'S', q: 'S', Q: 'S' };
  function act(a) {
    if (G.state === 'story') { skipStory(); return; }
    if (G.state === 'intro') { skipIntro(); return; }
    if (tutGate(a)) return;
    if (a === 'L') moveLane(-1); else if (a === 'R') moveLane(1); else if (a === 'U') jump(); else if (a === 'D') slide();
    else if (a === 'P') { if (G.state === 'playing') pause(); else if (G.state === 'paused' && !(G.cdT > 0)) resume(); }
    else if (a === 'S') summonScooter();
    else if (a === 'N') { if (ageGateOpen() || !$('screen-settings').classList.contains('hidden')) return; if (G.state === 'menu') startRun(); else if (G.state === 'over') startRun(); }
  }
  window.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;       // typing a name must not steer the cat
    var a = keyMap[e.key]; if (!a) return;
    Sfx.init(); Sfx.resume();
    if (a !== 'N' || G.state === 'menu' || G.state === 'over') e.preventDefault();
    if (e.repeat && a !== 'L' && a !== 'R') return;
    act(a);
  });
  // touch / pointer swipes
  var ptr = null;
  var stage = $('app');
  function onUI(el) { while (el && el !== stage) { if (el.id === 'scChip' || (el.classList && (el.classList.contains('ui-btn') || el.classList.contains('panel')))) return true; el = el.parentNode; } return false; }
  var lastTap = null, oriTried = false;
  function lockPortrait() {                                          // best effort: only works on installed/fullscreen mobile; silently ignored elsewhere
    if (oriTried) return; oriTried = true;
    try { var o = screen.orientation; if (o && o.lock) { var pr = o.lock('portrait'); if (pr && pr.catch) pr.catch(function () {}); } } catch (er) {}
  }
  stage.addEventListener('pointerdown', function (e) {
    Sfx.init(); Sfx.resume(); lockPortrait();
    if (G.state === 'story') { skipStory(); return; }
    if (G.state === 'intro') { skipIntro(); return; }
    if (onUI(e.target) || G.shop) return;
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), done: false };
    if (G.state === 'playing' && lastTap && ptr.t - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 110) {     // 2nd touch within 300 ms of a tap: a scooter if it lifts as a tap, a normal swipe if the finger moves
      lastTap = null; ptr.dbl = true;
    }
  });
  stage.addEventListener('pointermove', function (e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    if (ptr.done) return;                                                         // swipeConsumed: one gesture = one move (one lane), until the finger lifts
    var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y, th = 22;                 // fires the moment the finger has moved 22 px: no waiting for touchend
    if (Math.abs(dx) < th && Math.abs(dy) < th) return;
    ptr.done = true;
    if (Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 'R' : 'L'); else act(dy < 0 ? 'U' : 'D');
  });
  function endPtr(e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    var p0 = ptr; ptr = null;
    if (p0.dbl && !p0.done) { if (G.state === 'playing') summonScooter(); return; }   // double tap confirmed (the 2nd touch did not turn into a swipe)
    if (!p0.done && performance.now() - p0.t < 280 && G.state === 'playing') lastTap = { t: performance.now(), x: e.clientX, y: e.clientY };   // a quick tap is remembered for the double-tap
  }
  stage.addEventListener('pointerup', endPtr); stage.addEventListener('pointercancel', function () { ptr = null; });
  ['touchmove', 'gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach(function (n) {
    stage.addEventListener(n, function (e) {
      if (n === 'touchmove' && e.target.closest && e.target.closest('.carousel, .scrollable, .age-card') && !e.target.closest('.vol')) return;   // let the shop cards (and lists) scroll natively
      e.preventDefault();
    }, { passive: false });
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) autoPause(); else { Sfx.resume(); menuMusic(); } });
  /* soft background music on the main menu and the results screen (it needs a first tap on iPhone before any sound may play) */
  function menuMusic() { if ((G.state === 'menu' || G.state === 'over') && !document.hidden && Sfx.ctx) Music.start('menu'); }
  window.addEventListener('blur', function () { autoPause(); });
  window.addEventListener('pagehide', function () { autoPause(); });
  /* the phone's back button / back swipe must never throw a run away: it pauses the game, closes the open screen, or goes home.
     One guard entry is added on a touch; pressing back twice in a row without touching the screen really leaves. */
  var backArmed = !!(history.state && history.state.mr);
  function backArm() { if (backArmed) return; try { history.pushState({ mr: 1 }, ''); backArmed = true; } catch (e) {} }
  window.addEventListener('pointerdown', backArm, true); window.addEventListener('keydown', backArm, true);
  window.addEventListener('popstate', function () {
    if (!backArmed) return; backArmed = false;
    if (G.state === 'playing') { pause(); return; }
    var open = [['screen-legal', 'legalBack'], ['screen-name', 'nmBack'], ['screen-settings', 'setBack'], ['screen-missions', 'btnMissionsBack'], ['screen-board', 'btnBoardBack'], ['screen-gift', 'btnGiftBack'], ['screen-album', 'btnAlbumBack'], ['screen-shop', 'btnShopBack'], ['screen-over', 'btnHome'], ['screen-ad', 'btnAdNo']];
    for (var i = 0; i < open.length; i++) if (!$(open[i][0]).classList.contains('hidden')) { $(open[i][1]).click(); return; }
    toast(L('اضغط رجوع تاني للخروج', 'Press back again to exit'), true);
  });
  document.addEventListener('freeze', function () { autoPause(); });
  // phone call / Siri / alarm: iOS & Android interrupt the audio context, so treat that as "pause"
  var acWatch = setInterval(function () { if (Sfx.ctx) { clearInterval(acWatch); Sfx.ctx.addEventListener('statechange', function () { if (Sfx.ctx.state !== 'running' && G.state === 'playing') pause(); }); } }, 500);

  $('scChip').addEventListener('click', function (e) { e.stopPropagation(); Sfx.init(); Sfx.resume(); summonScooter(); });     // on-screen button: a second way to call the scooter
  // buttons
  function btn(id, fn) { $(id).addEventListener('click', function (e) { e.stopPropagation(); Sfx.init(); Sfx.resume(); fn(); }); }
  btn('btnPause', function () { Sfx.click(); pause(); });
  btn('btnResume', resume);
  refreshMissionUI();
  function refreshMusicBtn() { var on = !save.muted && !!save.music; $('btnMusic').textContent = on ? 'MUSIC: ON' : 'MUSIC: OFF'; $('btnMusic').classList.toggle('off', !on); }
  btn('btnMusic', function () { setMusicOn(!musicOn()); Sfx.click(); });
  btn('btnQuit', function () {                                              // leaving a run keeps what he earned in it, the same as when the dogs catch him
    Sfx.click(); bankRun(); save.high = Math.max(save.high, Math.floor(G.score) || 0); save.highCoins = Math.max(save.highCoins, G.runCoins); boardAdd(G.runCoins); persist(); goMenu();
  });
  btn('btnAgain', function () { Sfx.click(); stopContinueCountdown(); endTrial(); startRun(); });
  btn('btnHome', function () { Sfx.click(); stopContinueCountdown(); endTrial(); goMenu(); });
  btn('btnShopOver', function () { Sfx.click(); stopContinueCountdown(); endTrial(); goMenu(); openShop(); });
  /* ---------- free trial: play one full run with a locked hero or cat before paying for it ---------- */
  function trialItem() { if (!G.trial) return null; return G.trial.kind === 'runner' ? runnerById(G.trial.runner) : skinById(G.trial.cat); }
  function startTrial() {
    var kind = shopTab === 'cats' ? 'cat' : 'runner', it = kind === 'cat' ? skinById(prev.cat) : runnerById(prev.runner);
    if (itemState(kind, it).own) return;
    G.trial = { kind: kind, runner: kind === 'runner' ? it.id : save.runner, cat: kind === 'cat' ? it.id : save.skin };
    Sfx.click(); G.shop = false; pendingBuy = null; G.danceT = 0;
    startRun();
    setTimeout(function () { toast('FREE TRIAL: ' + it.name.toUpperCase(), true); }, 400);
  }
  function showTrialOffer() {
    var it = trialItem(), row = $('trialRow');
    if (!it) { row.classList.add('hidden'); return; }
    var kind = G.trial.kind, own = itemState(kind, it).own;
    row.classList.toggle('hidden', own);
    if (own) return;
    $('trialArt').innerHTML = faceArt(it);
    $('trialName').textContent = 'LIKED ' + it.name.toUpperCase() + '?';
    $('trialPerk').textContent = it.perkText ? '★ ' + it.perkText : it.blurb;
    $('trialCoins').innerHTML = '<i class="coin-ic"></i>' + fmt(it.cost);
    $('trialCoins').classList.toggle('poor', save.coins < it.cost);
  }
  function endTrial() {
    if (!G.trial) return;
    G.trial = null; Sfx.catId = save.skin; $('trialRow').classList.add('hidden'); refreshSkinUI();
  }
  btn('trialCoins', function () {
    var it = trialItem(); if (!it) return;
    if (save.coins < it.cost) { Sfx.deny(); toast('NEED ' + fmt(it.cost) + ' COINS', true); return; }
    save.coins -= it.cost; (G.trial.kind === 'runner' ? save.ownedRunners : save.owned).push(it.id);
    if (G.trial.kind === 'runner') save.runner = it.id; else { save.skin = it.id; }
    persist(); Sfx.buy(); toast(it.name.toUpperCase() + ' UNLOCKED!', true); showTrialOffer();
  });
  btn('btnShare', function () { Sfx.click(); shareScore(); });
  /* ---------- shop: 3D showcase on top, card carousel at the bottom (characters, cats, upgrades) ---------- */
  var shopTab = 'runners', prev = { runner: save.runner, cat: save.skin }, pendingBuy = null;
  var RAR = { common: 'COMMON', rare: 'RARE', epic: 'EPIC', legendary: 'LEGENDARY' };
  /* portraits and cheering figures are pictures of the game's own 3D models: img/face-<id>.webp (shop cards) and img/win-<id>.webp (result screens) */
  function faceArt(it) { return '<img class="art-svg" src="img/face-' + it.id + '.webp" width="220" height="220" alt="">'; }
  function winSrc(id) { return 'img/win-' + id + '.webp'; }
  function winPreload() { [curRunner(), curCat()].forEach(function (id, i) { var im = winPreload[i] = new Image(); im.src = winSrc(id); }); }
  function hugScene() {                      // the cat leaps over the hero's head and lands beside them, then they dance together with hearts
    var hs = '', cols = ['#ff5d8f', '#ff2d6f', '#ff8fb0', '#e0245e'];
    for (var i = 0; i < 7; i++) hs += '<i class="hh" style="left:' + (46 + (i * 17) % 40) + '%;color:' + cols[i % 4] + ';animation-delay:' + (1.7 + i * 0.32) + 's;font-size:' + (14 + (i % 3) * 5) + 'px">&#9829;</i>';
    return '<div class="hug-follow"><div class="hug-flip"><div class="hug-cat"><img src="' + winSrc(curCat()) + '" alt=""></div>' + hs + '</div></div>';
  }
  var UP_DEFS = [
    { k: 'hover', name: 'HOVER-SCOOTER', rarity: 'epic', icon: '<ellipse cx="50" cy="78" rx="30" ry="7" fill="#6ff3ff" opacity=".5"/><rect x="20" y="58" width="60" height="10" rx="5" fill="#cfd8e6" stroke="#5b6b82" stroke-width="2"/><rect x="62" y="22" width="6" height="38" rx="3" fill="#2ee6d6" stroke="#0d7a74" stroke-width="2"/><rect x="54" y="18" width="22" height="7" rx="3" fill="#1d2b44"/><circle cx="30" cy="68" r="7" fill="#2ee6d6" stroke="#0d7a74" stroke-width="2"/>' },
    { k: 'dbl', name: '2X SCORE', rarity: 'legendary', icon: '<circle cx="50" cy="50" r="38" fill="#ffc83d" stroke="#a86a00" stroke-width="4"/><text x="50" y="64" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="40" fill="#fff" stroke="#7a4a00" stroke-width="3" paint-order="stroke">x2</text>' },
    { k: 'magnet', name: 'MAGNET', rarity: 'epic', icon: '<path d="M22 18 h18 v34 a10 10 0 0 0 20 0 V18 h18 v34 a28 28 0 0 1 -56 0 Z" fill="#ff4d5a" stroke="#9e1b2b" stroke-width="2"/><rect x="22" y="18" width="18" height="12" fill="#e8ecf4"/><rect x="60" y="18" width="18" height="12" fill="#e8ecf4"/><path d="M84 30 l8 -6 M86 42 h10 M16 30 l-8 -6 M14 42 h-10" stroke="#ffd45a" stroke-width="3" stroke-linecap="round"/>' },
    { k: 'shield', name: 'SHIELD', rarity: 'rare', icon: '<path d="M50 10 l32 12 v24 c0 20 -14 36 -32 44 c-18 -8 -32 -24 -32 -44 V22 Z" fill="#4de3d1" stroke="#178a7e" stroke-width="2.5"/><path d="M50 20 l22 8 v18 c0 14 -9 25 -22 31 Z" fill="#c8fff7"/>' },
    { k: 'sneakers', name: 'SUPER SNEAKERS', rarity: 'rare', icon: '<path d="M8 62 c0 -10 6 -12 14 -12 l12 -16 12 8 c4 4 12 8 24 12 c12 4 20 8 20 16 v4 H8 Z" fill="#3aa0ff" stroke="#1c5fa8" stroke-width="2"/><rect x="8" y="70" width="82" height="10" rx="5" fill="#fff"/><path d="M40 46 l8 5 M46 42 l8 5" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M4 40 h16 M2 50 h12" stroke="#7fd4ff" stroke-width="3" stroke-linecap="round"/>' }
  ];
  function upText(u, l) {
    if (u.k === 'meow') return 'Reach ' + Math.round(meowReach(l) * 100) + '% · ' + meowStart(l) + ' start charge' + (meowStart(l) > 1 ? 's' : '');
    return fmtS(upDur(u.k, l)) + ' duration';
  }
  function fmtS(s) { return (Math.round(s * 10) / 10) + 's'; }
  function itemState(kind, it) {
    var own = kind === 'runner' ? save.ownedRunners.indexOf(it.id) >= 0 : save.owned.indexOf(it.id) >= 0;
    var eq = kind === 'runner' ? save.runner === it.id : save.skin === it.id;
    return { own: own, eq: eq };
  }
  function cardHTML(kind, it) {
    var st = itemState(kind, it), isPrev = (kind === 'runner' ? prev.runner : prev.cat) === it.id, key = kind + ':' + it.id, label, cls;
    if (st.eq) { label = 'EQUIPPED'; cls = 'eq'; }
    else if (st.own) { label = 'SELECT'; cls = 'sel'; }
    else if (pendingBuy === key) { label = 'CONFIRM?'; cls = 'confirm'; }
    else { label = '<i class="coin-ic"></i>' + fmt(it.cost); cls = 'buy' + (save.coins < it.cost ? ' poor' : ''); }
    return '<div class="scard r-' + it.rarity + (isPrev ? ' prev' : '') + (st.own ? '' : ' locked') + '" data-kind="' + kind + '" data-id="' + it.id + '">' +
      '<span class="rtag">' + RAR[it.rarity] + '</span>' + (kind === 'runner' && st.own && it.perk ? '<span class="lvtag">' + L('م', 'Lv') + heroLv(it.id) + '</span>' : '') + '<div class="art">' + faceArt(it) + (st.own ? '' : '<span class="lock">&#128274;</span>') + '</div>' +
      '<b>' + it.name + '</b><span class="role">' + (it.role || '') + '</span><small>' + (it.perkText ? '&#9733; ' + it.perkText : '') + '</small>' +
      '<button class="cbtn ' + cls + '" data-act="' + key + '">' + label + '</button>' + '</div>';
  }
  function upCardHTML(u) {
    var L = upLevel(u.k), max = L >= UP_MAX, cost = upCost(u.k), key = 'up:' + u.k, bars = '';
    for (var i = 1; i <= UP_MAX; i++) bars += '<i class="' + (i <= L ? 'on' : '') + '"></i>';
    var label = max ? 'MAXED' : pendingBuy === key ? 'CONFIRM?' : '<i class="coin-ic"></i>' + fmt(cost);
    var cls = max ? 'eq' : pendingBuy === key ? 'confirm' : 'buy' + (save.coins < cost ? ' poor' : '');
    return '<div class="scard up r-' + u.rarity + '" data-kind="up" data-id="' + u.k + '"><span class="rtag">LV ' + L + ' / ' + UP_MAX + '</span>' +
      '<div class="art"><svg viewBox="0 0 100 100" class="art-svg">' + u.icon + '</svg></div><b>' + u.name + '</b>' +
      '<small>' + upText(u, L) + (max ? '' : '<br><em>&rarr; ' + upText(u, L + 1) + '</em>') + '</small><div class="lvl">' + bars + '</div>' +
      '<button class="cbtn ' + cls + '" data-act="' + key + '"' + (max ? ' disabled' : '') + '>' + label + '</button></div>';
  }
  function setInfo() {
    var it, kind;
    if (shopTab === 'cats') { it = skinById(prev.cat); kind = 'cat'; } else { it = runnerById(prev.runner); kind = 'runner'; }
    if (shopTab === 'ups') { $('shopTry').classList.add('hidden'); $('shopName').textContent = 'POWER-UPS'; $('shopRole').textContent = ''; $('shopRarity').className = 'rar r-legendary'; $('shopRarity').textContent = 'UPGRADES'; $('shopPerk').textContent = 'Longer power-ups, level by level.'; return; }
    $('shopRarity').className = 'rar r-' + it.rarity; $('shopRarity').textContent = RAR[it.rarity];
    $('shopName').textContent = it.name; $('shopRole').textContent = it.role || ''; $('shopPerk').textContent = it.perkText ? '★ ' + it.perkText + (kind === 'runner' && itemState(kind, it).own ? '  ·  ' + L('المستوى ', 'Level ') + heroLv(it.id).toString() + '/5' : '') : it.blurb;
    $('shopTry').classList.toggle('hidden', itemState(kind, it).own);
  }
  function renderShop(keepScroll) {
    var body = $('shopBody'), sx = body.scrollLeft;
    $('shopCoins').textContent = fmt(save.coins);
    ['runners', 'cats', 'ups'].forEach(function (t) { $('tab-' + t).classList.toggle('on', shopTab === t); });
    var h = '';
    if (shopTab === 'runners') Ent.RUNNERS.forEach(function (r) { h += cardHTML('runner', r); });
    else if (shopTab === 'cats') Ent.SKINS.forEach(function (s) { h += cardHTML('cat', s); });
    else UP_DEFS.forEach(function (u) { h += upCardHTML(u); });
    body.innerHTML = h; if (keepScroll) body.scrollLeft = sx;
    setInfo();
    Ent.applyRunner(runner, runnerById(prev.runner)); Ent.applySkin(runner.cat, skinById(prev.cat));
    shopGlow.material.color.setHex({ common: 0x8fb4ff, rare: 0x3aa0ff, epic: 0xb45cff, legendary: 0xffc83d }[(shopTab === 'cats' ? skinById(prev.cat) : runnerById(prev.runner)).rarity]);
  }
  function openShop() { shopTab = 'runners'; prev.runner = save.runner; prev.cat = save.skin; pendingBuy = null; G.shop = true; G.spinV = 0; showScreen('shop'); renderShop(); $('shopBody').scrollLeft = 0; }
  /* each hero has a signature ~2.5 s dance on the pedestal, with a catchphrase and a sound effect */
  var DANCE_LEN = 2.5;
  function dance(id) { G.danceId = id; G.danceT = DANCE_LEN; G.danceBeat = -1; G.waveT = 0; Sfx.runnerVoice(id); heroSpeak(id, prev.cat || save.skin); }
  window.__dance = dance;
  function closeShop() { G.shop = false; if (shopTab === 'cats') G.shopK = 0; pendingBuy = null; showScreen('start'); refreshSkinUI(); }
  function buyOrSelect(key) {
    var p = key.split(':'), kind = p[0], id = p[1];
    if (kind === 'up') {
      var cost = upCost(id); if (upLevel(id) >= UP_MAX) return;
      if (save.coins < cost) { Sfx.deny(); toast('NEED ' + fmt(cost) + ' COINS', true); pendingBuy = null; return renderShop(true); }
      if (pendingBuy !== key) { pendingBuy = key; Sfx.click(); return renderShop(true); }
      save.coins -= cost; save.up[id]++; pendingBuy = null; persist(); Sfx.buy(); toast(UP_DEFS.filter(function (u) { return u.k === id; })[0].name + ' LV ' + save.up[id] + '!', true); return renderShop(true);
    }
    var it = kind === 'runner' ? runnerById(id) : skinById(id), st = itemState(kind, it);
    if (kind === 'runner') { prev.runner = id; dance(id); } else { prev.cat = id; if (st.own || save.coins >= it.cost) Sfx.catVoice(it.id); }
    if (st.eq) { if (kind !== 'runner') Sfx.click(); return renderShop(true); }
    if (!st.own) {
      if (save.coins < it.cost) { Sfx.deny(); toast('NEED ' + fmt(it.cost) + ' COINS', true); pendingBuy = null; return renderShop(true); }
      if (pendingBuy !== key) { pendingBuy = key; Sfx.click(); return renderShop(true); }
      save.coins -= it.cost; (kind === 'runner' ? save.ownedRunners : save.owned).push(id); Sfx.buy(); if (kind !== 'runner') G.waveT = 1.8; runner.react.meowT = 0.6; toast('UNLOCKED!', true);
    } else if (kind !== 'runner') Sfx.click();
    if (kind === 'runner') save.runner = id; else { save.skin = id; Sfx.catId = id; }
    pendingBuy = null; persist(); renderShop(true);
  }
  $('shopBody').addEventListener('click', function (e) {
    Sfx.init(); Sfx.resume();
    var bt = e.target.closest('[data-act]'), card = e.target.closest('.scard');
    if (bt) { buyOrSelect(bt.getAttribute('data-act')); return; }
    if (!card) return;
    var kind = card.getAttribute('data-kind'), id = card.getAttribute('data-id');
    if (kind === 'up') return;
    pendingBuy = null;
    if (kind === 'runner') { prev.runner = id; dance(id); } else { prev.cat = id; Sfx.catVoice(id); G.waveT = 0; runner.react.meowT = 0.5; G.stretchT = 1.2; }
    renderShop(true);
  });
  // stage: tap = the runner waves and the cat meows & stretches; drag = spin the pedestal
  (function () {
    var st = $('shopStage'), d = null;
    st.addEventListener('pointerdown', function (e) { if (e.target.closest('#shopTry')) { d = null; return; } d = { x: e.clientX, x0: e.clientX, t: performance.now() }; });
    st.addEventListener('pointermove', function (e) { if (!d) return; var dx = e.clientX - d.x; d.x = e.clientX; G.spin += dx * 0.012; G.spinV = dx * 0.6; });
    function up(e) {
      if (!d) return; var moved = Math.abs(e.clientX - d.x0); d = null;
      if (moved < 8) { Sfx.init(); Sfx.resume(); if (shopTab === 'cats') { G.waveT = 1.8; G.stretchT = 1.4; runner.react.meowT = 0.7; Sfx.catVoice(prev.cat); petCat(true); } else dance(prev.runner); }
    }
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', function () { d = null; });
  })();
  function scrollToCard(sel) {
    var body = $('shopBody'), c = body.querySelector(sel); if (!c) return;
    var left = c.offsetLeft - (body.clientWidth - c.offsetWidth) / 2;
    try { body.scrollTo({ left: left, behavior: 'smooth' }); } catch (e) { body.scrollLeft = left; }
  }
  function shopStep(d) {                       // the ◀ ▶ buttons: cycle through the characters / cats (or slide the upgrade cards)
    pendingBuy = null;
    if (shopTab === 'ups') { var b2 = $('shopBody'); try { b2.scrollBy({ left: d * 160, behavior: 'smooth' }); } catch (e) { b2.scrollLeft += d * 160; } Sfx.click(); return; }
    var list = shopTab === 'cats' ? Ent.SKINS : Ent.RUNNERS, cur = shopTab === 'cats' ? prev.cat : prev.runner, i = 0;
    for (var k = 0; k < list.length; k++) if (list[k].id === cur) i = k;
    var nx = list[(i + d + list.length) % list.length];
    if (shopTab === 'cats') { prev.cat = nx.id; Sfx.catVoice(nx.id); G.stretchT = 1.2; runner.react.meowT = 0.5; }
    else { prev.runner = nx.id; dance(nx.id); }
    renderShop(true); scrollToCard('.scard[data-id="' + nx.id + '"]');
  }
  btn('shopTry', startTrial);
  btn('shopPrev', function () { shopStep(-1); });
  btn('shopNext', function () { shopStep(1); });
  btn('btnShop', function () { Sfx.click(); openShop(); });
  btn('btnShopBack', function () { Sfx.click(); closeShop(); });
  ['runners', 'cats', 'ups'].forEach(function (t) { btn('tab-' + t, function () { Sfx.click(); shopTab = t; pendingBuy = null; renderShop(); $('shopBody').scrollLeft = 0; }); });
  /* "RIVALS" tab: a local, offline ranking against made-up in-game rivals (not real players, nothing is sent anywhere).
     Your best run on this device takes its place among them, so you climb as you beat their numbers. */
  var boardTab = 'world';
  var RIVAL_NAMES = ['كريم', 'منة', 'يوسف', 'ليلى', 'عمر', 'نور', 'حسن', 'سلمى', 'مصطفى', 'هنا', 'أحمد', 'مريم', 'محمود', 'جنى', 'خالد', 'فرح', 'إسلام', 'ملك', 'عبدالله', 'رودينا', 'طارق', 'ياسمين', 'زياد', 'دنيا', 'مازن', 'آية', 'سيف', 'روان', 'بلال', 'هبة', 'ياسر', 'شهد', 'أدهم', 'رنا', 'علي', 'جودي', 'هاني', 'سارة', 'تامر', 'لجين', 'ماجد', 'أسماء', 'رامي', 'نادين', 'وليد', 'إيمان', 'فادي', 'بسمة', 'شريف', 'ميار'];
  var RIVAL_EN = ['Karim', 'Menna', 'Youssef', 'Laila', 'Omar', 'Nour', 'Hassan', 'Salma', 'Mostafa', 'Hana', 'Ahmed', 'Mariam', 'Mahmoud', 'Gana', 'Khaled', 'Farah', 'Islam', 'Malak', 'Abdallah', 'Rodina', 'Tarek', 'Yasmine', 'Ziad', 'Donia', 'Mazen', 'Aya', 'Seif', 'Rawan', 'Belal', 'Heba', 'Yasser', 'Shahd', 'Adham', 'Rana', 'Ali', 'Joudy', 'Hany', 'Sara', 'Tamer', 'Logine', 'Maged', 'Asmaa', 'Ramy', 'Nadine', 'Walid', 'Iman', 'Fady', 'Basma', 'Sherif', 'Mayar'];      // the same players, written for the English screens
  function rivalRows() {
    /* the rivals look alive: their numbers drift a little every day (same for everyone, no server) and slowly climb over the months, so the order keeps shuffling */
    var day = Math.floor(Date.now() / 864e5), grow = 1 + Math.min(Math.max(day - 20806, 0), 120) * 0.001;
    function h(i, d) { var x = Math.sin(i * 127.1 + d * 311.7) * 43758.5453; return x - Math.floor(x); }
    var rows = RIVAL_NAMES.map(function (n, i) {
      var base = 4700 * Math.pow(0.935, i - 3) + 30, s = i < 3 ? [6470, 5200, 5000][i] : Math.min(4990 - i * 10, Math.round(base * grow * (0.97 + h(i, day) * 0.06)));      // the podium keeps its numbers; fourth starts just under third and the steps go down gently
      return { n: L(n, RIVAL_EN[i]), s: s, d: 900 + Math.round(s * 7.5), st: ORD[Math.floor((900 + s * 7.5) / STAGE_LEN) % ROUND], r: 1 };
    }).sort(function (a, b) { return b.s - a.s; });
    var best = save.boardC[0], mine = best ? { n: save.nick || L('أنت', 'You'), s: best.s, d: best.d, st: best.st, me: 1 } : null;
    if (mine) { rows.push(mine); rows.sort(function (a, b) { return b.s - a.s || (a.me ? -1 : 1); }); }
    return rows.slice(0, 50);
  }
  function boardAdd(sc) {
    if (!(sc > 0)) return; G.lastBoard = { n: save.nick || '', s: sc, d: Math.floor(G.dist || 0), st: Math.max(0, G.stageMax || 0), t: Date.now() };
    save.boardC.push(G.lastBoard); save.boardC.sort(function (a, b) { return b.s - a.s; }); save.boardC = save.boardC.slice(0, 10);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function bSub(e) { var sn = Ent.STAGE_NAMES[Math.min(e.st | 0, Ent.STAGE_NAMES.length - 1)]; return L(sn[0], sn[1]) + ' · ' + (e.d | 0) + L(' م', ' m'); }
  function ord(n) { if (save.lang !== 'en') return String(n); var m = n % 100, r = n % 10; return n + (m >= 11 && m <= 13 ? 'th' : r === 1 ? 'st' : r === 2 ? 'nd' : r === 3 ? 'rd' : 'th'); }
  var boardMore = false;
  function isMe(e) { return boardTab === 'mine' ? e === G.lastBoard : !!e.me; }
  var CI = '<i class="coin-ic mini"></i>';
  function paintBoard() {
    var full = boardTab === 'world' ? rivalRows() : [], rows = boardTab === 'world' ? full.slice(0, 10) : save.boardC, pod = $('boardPodium'), el = $('boardList'), me = $('boardMe'), hint = $('boardHint');
    $('bTabWorld').classList.toggle('on', boardTab === 'world'); $('bTabMine').classList.toggle('on', boardTab === 'mine'); $('bTabWorld').textContent = L('المنافسون', 'RIVALS'); $('bTabMine').textContent = L('جولاتي', 'MY RUNS');
    pod.innerHTML = ''; el.innerHTML = ''; me.innerHTML = ''; $('boardCap').textContent = L('الترتيب بالعملات في جولة واحدة', 'Ranked by coins in one run'); $('boardNick').style.display = boardTab === 'world' ? 'none' : '';
    hint.textContent = boardTab === 'world' ? L('منافسون افتراضيين من اللعبة', 'Virtual in-game rivals') : L('أكتر عملات لمّيتها في جولة واحدة على الجهاز ده.', 'Your most coins in a single run, on this device.');
    if (!rows.length) { el.innerHTML = '<div class="board-empty">' + L('لسه مفيش جولات. اجري وسجّل رقمك!', 'No runs yet. Go run and set a score!') + '</div>'; return; }
    var medal = ['👑', '🥈', '🥉'];
    pod.innerHTML = [1, 0, 2].map(function (i) {
      var e = rows[i]; if (!e) return '<div class="pod p' + (i + 1) + ' empty"></div>';
      return '<div class="pod p' + (i + 1) + (isMe(e) ? ' me' : '') + '"><span class="pm">' + medal[i] + '</span><b class="pn">' + esc(e.n || L('لاعب', 'Player')) + '</b><span class="ps">' + CI + String(e.s) + '</span><span class="pb">' + ord(i + 1) + '</span></div>';
    }).join('');
    var rest = rows.slice(3, 10);
    el.parentNode.classList.toggle('open', boardMore);
    el.innerHTML = rest.map(function (e, k) {
      return '<div class="brow' + (k >= 4 && !boardMore ? ' extra' : '') + (isMe(e) ? ' me' : '') + '"><span class="rk">' + ord(k + 4) + '</span><span class="nm">' + esc(e.n || L('لاعب', 'Player')) + '<small>' + bSub(e) + '</small></span><span class="pt">' + CI + String(e.s) + '</span></div>';
    }).join('');
    var mb = $('boardMore'); mb.style.display = rest.length > 4 ? '' : 'none'; mb.textContent = boardMore ? L('عرض أقل ▲', 'Show less ▲') : L('عرض المزيد ▼', 'Show more ▼');
    var mi = -1; rows.forEach(function (e, i) { if (mi < 0 && isMe(e)) mi = i; });
    if (boardTab === 'world') {
      /* only the top 10 are shown; you appear among them once your best run is good enough, and until then you see how far the 10th place is */
      var bestS = save.boardC[0] ? save.boardC[0].s : 0;
      me.innerHTML = mi >= 0 ? '<span>' + L('ترتيبك', 'Your rank') + '</span><b>#' + String(mi + 1) + '</b><span>' + String(rows[mi].s) + '</span>'
        : bestS > 0 ? '<span>' + L('أحسن جولة ليك', 'Your best') + '</span><b>' + String(bestS) + '</b>'
        : '<span>' + L('اجري وسجّل رقمك عشان تقرّب من أول 10', 'Run to start chasing the top 10') + '</span>';
    }
  }
  function renderBoard() { var n = $('boardNick'); n.placeholder = L('اكتب اسمك', 'Your name'); n.value = save.nick || ''; paintBoard(); }
  btn('btnPlay', function () { Sfx.click(); if (G.state === 'menu' && !ageGateOpen()) startRun(); });
  btn('btnBoard', function () { Sfx.click(); renderBoard(); showScreen('board'); });
  btn('bTabWorld', function () { Sfx.click(); boardTab = 'world'; boardMore = false; renderBoard(); });
  btn('bTabMine', function () { Sfx.click(); boardTab = 'mine'; paintBoard(); });
  btn('boardMore', function () { Sfx.click(); boardMore = !boardMore; paintBoard(); });
  btn('btnBoardBack', function () { Sfx.click(); persist(); showScreen('start'); });
  if ($('boardNick')) $('boardNick').addEventListener('input', function () { save.nick = this.value.replace(/[<>&"]/g, '').slice(0, 30); persist(); paintBoard(); });
  /* ---------- daily gift ---------- */
  var GIFTS = [200, 300, 400, 500, 700, 1000, 2500], ALBUM_PRIZE = 5000;
  function dayKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function giftReady() {
    var today = dayKey(new Date()), tm = new Date(); tm.setDate(tm.getDate() + 1);
    if (save.gift.last > dayKey(tm)) { save.gift.last = today; persist(); }   // the clock had been set ahead: carry on from tomorrow instead of locking the gift
    return today > save.gift.last;
  }
  function nyReady() { return !!NEWYEAR && save.nyGift !== NEWYEAR; }     // once for each player
  function sideDots() {
    $('btnGift').classList.toggle('on', giftReady() || nyReady());
    $('btnAdCoins').classList.toggle('hidden', !(adsReady() && adCoinsLeft() > 0));
    if (adsReady()) { $('adCoinsTxt').textContent = L('شاهد إعلان', 'Watch ad'); $('adLeft').textContent = String(adCoinsLeft()); }
    $('btnAlbum').classList.toggle('on', (save.album.length >= Ent.STAGE_NAMES.length || !!save.albumOwed) && !save.albumPaid);
  }
  function paintGift() {
    var ready = giftReady(), n = ready && save.gift.n >= 7 ? 0 : save.gift.n;
    $('giftDays').innerHTML = GIFTS.map(function (v, i) {
      return '<div class="gd' + (i < n ? ' got' : i === n && ready ? ' now' : '') + (i === 6 ? ' last' : '') + '"><small>' + L('يوم ', 'Day ') + (i + 1) + '</small><i class="coin-ic"></i><b>' + fmt(v) + '</b>' + (i < n ? '<em>✓</em>' : '') + '</div>';
    }).join('');
    $('giftMsg').textContent = ready ? L('هدية النهارده مستنياك!', 'Today’s gift is waiting!') : L('خدت هدية النهارده. تعالى بكرة تاخد اللي بعدها!', 'You have today’s gift. Come back tomorrow for the next one!');
    $('btnGiftTake').textContent = ready ? L('خد الهدية', 'Take it') : L('رجوع', 'Back');
    if (nyReady()) { $('giftMsg').textContent = L('كل سنة وانت طيب! هدية راس السنة ' + NYGIFT + ' كوين', 'Happy New Year! ' + NYGIFT + ' coins for you'); $('btnGiftTake').textContent = L('خد هدية راس السنة', 'Take the New Year gift'); }
  }
  btn('btnGift', function () { Sfx.click(); paintGift(); showScreen('gift'); });
  btn('btnAdCoins', function () { Sfx.click(); if (adsReady() && adCoinsLeft() > 0) adAsk('coins'); });
  btn('btnAdYes', function () { Sfx.click(); adAsk('continue'); });
  btn('btnAdNo', function () { Sfx.click(); endOffer(); });
  btn('btnGiftBack', function () { Sfx.click(); sideDots(); showScreen('start'); });
  btn('btnGiftTake', function () {
    if (nyReady()) { save.nyGift = NEWYEAR; save.coins += NYGIFT; persist(); Sfx.gift(); buzz([30, 30, 60]); $('totalCoins').textContent = fmt(save.coins); toast('+' + fmt(NYGIFT) + L(' كوين', ' coins'), true); paintGift(); sideDots(); return; }
    if (!giftReady()) { $('btnGiftBack').click(); return; }
    if (save.gift.n >= 7) save.gift.n = 0;
    save.coins += GIFTS[save.gift.n]; save.gift.n++; save.gift.last = dayKey(new Date()); persist();
    Sfx.gift(); buzz([30, 30, 60]); $('totalCoins').textContent = fmt(save.coins); paintGift(); sideDots();
  });
  /* ---------- photo album: one picture for each place, kept the first time it is reached ---------- */
  function albumAdd(st) { if (save.album.indexOf(st) >= 0) return false; save.album.push(st); persist(); return true; }
  function paintAlbum() {
    var n = save.album.length, all = Ent.STAGE_NAMES.length, full = n >= all, due = (full || save.albumOwed) && !save.albumPaid;
    $('albMsg').textContent = full ? L('جمعت الـ ' + all + ' مكان كلهم!', 'You found all ' + all + ' places!') : L('معاك ' + n + ' من ' + all, n + ' of ' + all) + (due || save.albumPaid ? '' : L(' · كمّلهم وخد ' + fmt(ALBUM_PRIZE) + ' عملة', ' · find them all for ' + fmt(ALBUM_PRIZE) + ' coins'));
    $('albGrid').innerHTML = ORD.map(function (i, at) {
      var nm = Ent.STAGE_NAMES[i];
      var got = save.album.indexOf(i) >= 0;
      return '<button class="alb' + (got ? '' : ' no') + '" data-i="' + i + '"' + (got ? '' : ' disabled') + '><span class="ph">' + (got ? '<img src="img/alb-' + i + '.webp" width="480" height="300" alt="">' : '<b>' + L('؟', '?') + '</b><small>' + fmt(at * STAGE_LEN) + L(' م', ' m') + '</small>') + '</span><span class="nm">' + L(nm[0], nm[1]) + '</span></button>';
    }).join('');
    $('albPrize').style.display = due ? '' : 'none'; $('albPrize').textContent = L('خد ' + fmt(ALBUM_PRIZE) + ' عملة', 'Take ' + fmt(ALBUM_PRIZE) + ' coins');
    $('albBig').classList.remove('show');
  }
  btn('btnAlbum', function () { Sfx.click(); paintAlbum(); showScreen('album'); $('albGrid').scrollTop = 0; });
  btn('btnAlbumBack', function () { Sfx.click(); if ($('albBig').classList.contains('show')) { $('albBig').classList.remove('show'); return; } sideDots(); showScreen('start'); });
  btn('albBig', function () { Sfx.click(); $('albBig').classList.remove('show'); });
  btn('albPrize', function () { if (save.albumPaid || !save.albumOwed && save.album.length < Ent.STAGE_NAMES.length) return; save.albumPaid = true; save.coins += ALBUM_PRIZE; persist(); Sfx.fanfare(); buzz([40, 40, 80]); $('totalCoins').textContent = fmt(save.coins); toast('+' + fmt(ALBUM_PRIZE), true); paintAlbum(); });
  $('albGrid').addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.alb:not(.no)'); if (!b) return; Sfx.click(); var i = +b.dataset.i, nm = Ent.STAGE_NAMES[i], big = $('albBig');
    big.querySelector('img').src = 'img/alb-' + i + '.webp'; big.querySelector('b').textContent = L(nm[0], nm[1]); big.querySelector('small').textContent = L('اضغط للرجوع', 'Tap to go back'); big.classList.add('show');
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) sideDots(); });   // left open overnight: the new gift shows by itself
  btn('btnMissions', function () { Sfx.click(); refreshMissionUI(); showScreen('missions'); });
  btn('btnMissionsBack', function () { Sfx.click(); showScreen('start'); });
  function refreshSoundBtns() {
    var off = !musicOn() && !fxOn(); $('sndOn').style.display = off ? 'none' : ''; $('sndOff').style.display = off ? '' : 'none';
    $('hudSndOn').style.display = off ? 'none' : ''; $('hudSndOff').style.display = off ? '' : 'none';
    $('btnHudSound').classList.toggle('off', off);
  }
  /* three switches: save.muted (the speaker button: everything), save.music and save.fxOff (settings), and a level for each */
  function musicOn() { return !save.muted && !!save.music; }
  function fxOn() { return !save.muted && !save.fxOff; }
  function applySound() {
    Sfx.setMuted(!fxOn()); Sfx.setLevels(save.volF, save.volM); Music.setMuted(!musicOn()); persist();
    refreshSoundBtns(); refreshMusicBtn(); refreshSettings();
  }
  function setMusicOn(on) { if (on && save.muted) { save.muted = false; save.fxOff = true; } save.music = on; if (on && !save.volM) save.volM = 70; applySound(); }
  function setFxOn(on) { if (on && save.muted) { save.muted = false; save.music = false; } save.fxOff = !on; if (on && !save.volF) save.volF = 70; applySound(); }
  function toggleSound() {
    if (!musicOn() && !fxOn()) { save.muted = false; if (!save.music && save.fxOff) { save.music = true; save.fxOff = false; } if (!save.volM && !save.volF) save.volM = save.volF = 70; } else save.muted = true;
    applySound(); Sfx.click();
  }
  btn('btnSound', toggleSound);
  /* Arabic / English: the start-screen tagline, the rescue cinematic's captions and the hero's shout */
  function applyLang() { Ent.newYearLang(save.lang === 'en');
    if (window.I18N) I18N.set(save.lang);
    Sfx.voiceLang(save.lang === 'en');                                             // the hero speaks the language on the screen
    $('tagline').textContent = L('أنقذ قطتك واهرب بأقصى سرعة!', 'Rescue your cat and dash at top speed!');
    var en = save.lang === 'en'; bubble.say(L('هَوْ هَوْ!', 'WOOF!'), en); growlBubble.say(L('جررر!', 'GRRR!'), en);
    refreshMusicBtn(); refreshMissionUI(); if (typeof refreshSettings === 'function') refreshSettings();
  }
  btn('btnLang', function () { save.lang = save.lang === 'ar' ? 'en' : 'ar'; persist(); applyLang(); Sfx.click(); });
  btn('btnHudSound', toggleSound);

  /* ---------- v2 UI: settings, legal pages, age gate ---------- */
  function ov(id, on) { $(id).classList.toggle('hidden', !on); }
  var SET_ICO = {
    vib: '<path d="M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 8 3zm.8 2.500v11h6.400v-11zM12 17.800a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM3.200 8H5v8H3.200zM19 8h1.800v8H19zM.500 10h1.700v4H.500zM21.800 10h1.700v4h-1.700z"/>',
    name: '<path d="M12 12a4.800 4.800 0 1 0 0-9.600 4.800 4.800 0 0 0 0 9.600zm0 2c-4.600 0-8.600 2.300-8.600 5.600V21h17.200v-1.400c0-3.300-4-5.600-8.600-5.600z"/>',
    music: '<path d="M9 18.5a3 3 0 1 1-2-2.8V5.2l12-2.4v12.7a3 3 0 1 1-2-2.8V7.3L9 8.9z"/>',
    sound: '<path d="M3 9v6h4l5 4.5v-15L7 9zm11.5-.9v7.8a4.4 4.4 0 0 0 0-7.8zm0-4.3v2.1a6.6 6.6 0 0 1 0 12.2v2.1a8.6 8.6 0 0 0 0-16.4z"/>',
    lang: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-2.9a15 15 0 0 0-1.4-3.5A8 8 0 0 1 18.9 8zM12 4.100c.8 1.200 1.500 2.500 1.900 3.900h-3.800c.4-1.400 1.100-2.700 1.900-3.900zM4.300 14a8 8 0 0 1 0-4h3.400a16 16 0 0 0 0 4zm.8 2h2.900c.3 1.200.8 2.400 1.400 3.500A8 8 0 0 1 5.100 16zM8 8H5.100a8 8 0 0 1 4.300-3.500A15 15 0 0 0 8 8zm4 11.900c-.8-1.200-1.500-2.500-1.900-3.900h3.800c-.4 1.400-1.100 2.700-1.900 3.900zm2.300-5.900H9.700a14 14 0 0 1 0-4h4.600a14 14 0 0 1 0 4zm.3 5.500c.6-1.100 1.100-2.300 1.400-3.500h2.900a8 8 0 0 1-4.300 3.500zm1.700-5.500a16 16 0 0 0 0-4h3.400a8 8 0 0 1 0 4z"/>',
    tut: '<path d="M12 5V1.500L6.500 6.500 12 11.500V8a5.500 5.500 0 1 1-5.500 5.500h-3A8.500 8.500 0 1 0 12 5z"/>'
  };
  function setRow(id, ico, label, on, text) {                          // icon, name, then a switch (on = true / false) or a plain value
    var b = $(id); b.innerHTML = '<span class="set-l"><svg viewBox="0 0 24 24" aria-hidden="true">' + SET_ICO[ico] + '</svg>' + label + '</span><span class="set-r"><em>' + text + '</em>' + (on == null ? '<i class="set-go"></i>' : '<i class="set-sw"></i>') + '</span>';
    b.classList.toggle('is-off', on === false); if (on != null) { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); }
  }
  function refreshSettings() {
    var onT = L('شغّالة', 'ON'), offT = L('مقفولة', 'OFF');
    setRow('setMusic', 'music', L('الموسيقى', 'Music'), musicOn(), musicOn() ? save.volM + '%' : offT);
    setRow('setSound', 'sound', L('المؤثرات الصوتية', 'Sound effects'), fxOn(), fxOn() ? save.volF + '%' : offT);
    [['volMusic', musicOn() ? save.volM : 0, L('درجة صوت الموسيقى', 'Music volume')], ['volSound', fxOn() ? save.volF : 0, L('درجة صوت المؤثرات', 'Effects volume')]].forEach(function (q) { var el = $(q[0]); el.style.setProperty('--v', q[1] / 100); el.setAttribute('aria-valuenow', q[1]); el.setAttribute('aria-label', q[2]); });
    var canVib = !!navigator.vibrate && !/iPhone|iPad|iPod/.test(navigator.userAgent); $('setVib').hidden = !canVib; $('setGrid').classList.toggle('novib', !canVib);     // iPhones have no vibration for web games
    setRow('setVib', 'vib', L('الاهتزاز', 'Vibration'), !!save.vib, save.vib ? L('شغّال', 'ON') : L('مقفول', 'OFF'));
    setRow('setName', 'name', L('الاسم', 'Name'), null, ''); $('setName').querySelector('em').textContent = save.nick || L('اكتب اسمك', 'Your name');
    setRow('setLang', 'lang', L('اللغة', 'Language'), null, L('العربية', 'English'));
    setRow('setTut', 'tut', L('إعادة الشرح', 'Replay tutorial'), null, '');
    $('setBack').textContent = L('رجوع', 'Back');
    $('legalBack').textContent = L('رجوع', 'Back');
  }
  var LEGAL = {
    privacy: {
      ar: ['سياسة الخصوصية',
        ['المعلومات اللي بنحفظها', 'اللعبة بتحفظ تقدّمك (النقاط والعملات والشخصيات والإعدادات والسن اللي اخترته) على جهازك أنت بس، جوه المتصفح. مفيش حساب ولا إيميل ولا رقم تليفون، واحنا نفسنا مش بنجمع أي بيانات شخصية عنك.'],
        ['السن', 'بنسألك عن سنّك مرة واحدة عشان نظبط التجربة. السن بيتحفظ على جهازك ومبيتبعتش لأي سيرفر من عندنا.'],
        ['الإعلانات', 'تطبيق الأندرويد ممكن يعرض إعلانات فيديو اختيارية من Google AdMob، ومش بتشتغل إلا لو أنت اخترت تتفرج. مفيش إعلانات إجبارية، ونسخة الموقع مفيهاش إعلانات.'],
        ['بيانات الإعلانات', 'عشان يعرض الإعلان، نظام إعلانات جوجل ممكن يجمع معرّف الإعلانات في جهازك، وعنوان الإنترنت (IP) ومنه مكانك التقريبي، وتفاعلك مع الإعلان، ومعلومات فنية عن الجهاز والأعطال، لعرض الإعلانات وقياسها ومنع الغش. تقدر تمسح المعرّف أو توقفه من إعدادات أندرويد.'],
        ['مسح البيانات', 'تقدر تمسح كل اللي اتحفظ في أي وقت من إعدادات المتصفح (مسح بيانات الموقع)، وهيرجع تقدّمك من الأول.'],
        ['الأطفال', 'اللعبة مناسبة لكل الأعمار. ننصح الأطفال بأخذ إذن ولي الأمر قبل أي شراء.']],
      en: ['Privacy Policy',
        ['What we store', 'The game saves your progress (score, coins, characters, settings and the age you chose) only on your own device, inside your browser. There is no account, email or phone number, and we ourselves do not collect personal data about you.'],
        ['Age', 'We ask your age once to tune the experience. It is stored on your device and is not sent to any server of ours.'],
        ['Ads', 'The Android app may show optional video ads from Google AdMob. They play only when you choose to watch. There are no forced ads, and the website version has no ads.'],
        ['Ad data', "To show ads, Google's ads software may collect your device's advertising ID, IP address (which gives an approximate location), ad interactions, and device and crash information, to deliver and measure ads and prevent fraud. You can delete or turn off the advertising ID in Android settings."],
        ['Deleting your data', 'You can erase everything the game saved at any time from your browser settings (clear site data). Your progress will start over.'],
        ['Children', 'The game is suitable for all ages. Children should ask a parent before any purchase.']]
    },
    terms: {
      ar: ['شروط الاستخدام',
        ['الاستخدام', 'اللعبة مجانية للعب الشخصي. باستخدامك ليها أنت موافق على الشروط دي.'],
        ['العملات والشخصيات', 'العملات والشخصيات والتطويرات عناصر داخل اللعبة وملهاش قيمة نقدية ومينفعش تتبدل بفلوس.'],
        ['الشراء', 'مفيش أي شراء بفلوس حقيقية. كل الأبطال والقطط والتطويرات بتتفتح بعملات التونة اللي بتكسبها من اللعب، والعناصر المفتوحة بتفضل على جهازك.'],
        ['اللعب النظيف', 'ممنوع التلاعب باللعبة أو محاولة اختراقها أو استغلال أخطاء فيها بشكل يضر بالتجربة.'],
        ['إخلاء المسؤولية', 'اللعبة بتتقدّم كما هي، وممكن نعدّلها أو نحدّثها في أي وقت. بنبذل جهدنا إنها تشتغل بدون أخطاء لكن مش بنضمن ده.'],
        ['تغيير الشروط', 'ممكن نحدّث الشروط دي، واستمرارك في اللعب بعد التحديث معناه موافقتك عليها.']],
      en: ['Terms of Use',
        ['Use', 'The game is free for personal play. By using it you agree to these terms.'],
        ['Coins and characters', 'Coins, characters and upgrades are in-game items with no cash value and cannot be exchanged for money.'],
        ['Purchases', 'There are no real-money purchases. Every hero, cat and upgrade is unlocked with Tuna Coins earned by playing, and unlocked items stay on your device.'],
        ['Fair play', 'Do not tamper with, hack or exploit the game in ways that harm the experience.'],
        ['Disclaimer', 'The game is provided as is and may be changed or updated at any time. We work to keep it error-free but cannot guarantee it.'],
        ['Changes', 'We may update these terms; continuing to play after an update means you accept them.']]
    }
  };
  function openLegal(kind) {
    var d = LEGAL[kind][save.lang === 'en' ? 'en' : 'ar'], h = '';
    for (var i = 1; i < d.length; i++) h += '<h4>' + d[i][0] + '</h4><p>' + d[i][1] + '</p>';
    $('legalTitle').textContent = d[0]; $('legalBody').innerHTML = h; $('legalBody').scrollTop = 0;
    $('legalBody').dir = save.lang === 'en' ? 'ltr' : 'rtl';
    ov('screen-legal', true);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-legal]'), function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); Sfx.click(); openLegal(a.getAttribute('data-legal')); });
  });
  btn('legalBack', function () { Sfx.click(); ov('screen-legal', false); });
  btn('btnSettings', function () { Sfx.click(); refreshSettings(); ov('screen-settings', true); });
  btn('setBack', function () { Sfx.click(); ov('screen-settings', false); });
  btn('setMusic', function () { setMusicOn(!musicOn()); Sfx.click(); });
  btn('setSound', function () { setFxOn(!fxOn()); Sfx.click(); });
  btn('setVib', function () { save.vib = !save.vib; persist(); refreshSettings(); Sfx.click(); buzz(60); });
  /* volume sliders: drag anywhere on the bar, or the arrow keys */
  [['volMusic', 'volM', musicOn, setMusicOn], ['volSound', 'volF', fxOn, setFxOn]].forEach(function (q) {
    var el = $(q[0]), k = q[1], drag = false;
    function put(v) {
      v = Math.max(0, Math.min(100, Math.round(v / 5) * 5)); if (v === save[k] && (v > 0) === q[2]()) return;
      save[k] = v; if ((v > 0) !== q[2]()) q[3](v > 0); else applySound();
    }
    function at(e) { var r = el.getBoundingClientRect(), u = (e.clientX - r.left - 12) / (r.width - 24); put((getComputedStyle(el).direction === 'rtl' ? 1 - u : u) * 100); }
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); Sfx.init(); Sfx.resume(); drag = true; try { el.setPointerCapture(e.pointerId); } catch (x) {} at(e); });
    el.addEventListener('pointermove', function (e) { if (drag) at(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { el.addEventListener(n, function () { if (drag && k === 'volF') Sfx.power(); drag = false; }); });      // a sample at the new loudness
    el.addEventListener('keydown', function (e) { var d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); if (getComputedStyle(el).direction === 'rtl' && /Left|Right/.test(e.key)) d = -d; put((q[2]() ? save[k] : 0) + d); });
  });
  /* change the player's name */
  btn('setName', function () { Sfx.click(); $('nmTitle').textContent = L('غيّر اسمك', 'Change your name'); $('nmIn').placeholder = L('اكتب اسمك هنا', 'Type your name'); $('nmIn').value = save.nick || ''; $('nmErr').textContent = ''; $('nmOk').textContent = L('حفظ', 'Save'); $('nmBack').textContent = L('رجوع', 'Back'); ov('screen-name', true); });
  btn('nmBack', function () { Sfx.click(); $('nmIn').blur(); ov('screen-name', false); });
  btn('nmOk', function () {
    var nm = $('nmIn').value.replace(/[<>&"]/g, '').trim().slice(0, 30);
    if (!nm) { Sfx.deny(); $('nmErr').textContent = L('اكتب اسمك الأول', 'Please type your name first'); $('nmIn').focus(); return; }
    save.nick = nm; persist(); $('nmIn').blur(); refreshSettings(); Sfx.power(); ov('screen-name', false);
  });
  $('nmIn').addEventListener('input', function () { $('nmErr').textContent = ''; });
  $('nmIn').addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') $('nmOk').click(); });
  $('nmIn').addEventListener('blur', function () { setTimeout(function () { window.scrollTo(0, 0); }, 200); });
  btn('setLang', function () { $('btnLang').click(); });
  btn('setTut', function () { Sfx.click(); save.tutDone = false; persist(); try { localStorage.removeItem('tutorialCompleted'); } catch (e) {} ov('screen-settings', false); if (G.state === 'menu') startRun(false); });
  function ageGateOpen() { return !$('screen-age').classList.contains('hidden'); }
  function showAgeGate() {
    $('ageTitle').textContent = L('أهلاً يا بطل!', 'Hey, champ!'); $('ageOk').textContent = L('يلا نلعب', "Let's play");
    $('nameLbl').textContent = L('اسمك إيه؟', "What's your name?"); $('ageLbl').textContent = L('عندك كام سنة؟', 'How old are you?');
    $('nameIn').placeholder = L('اكتب اسمك هنا', 'Type your name'); $('nameIn').value = save.nick || '';
    setAge(save.age > 0 ? save.age : 18); ov('screen-age', true);
    fitAge(); if (window.__flip) sitScene();
  }
  function sitScene() {                                              // the hero waving from the edge of the card, the cat beside him tilting its head and blinking
    var W = window.__sit, seq = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]; window.__sit = null;
    [['sit-kid', '.ag-hero', 0.62], ['sit-cat', '.ag-cat', 1.5]].forEach(function (q, k) {
      var im = W && W[k]; if (!im) { im = new Image(); im.src = 'img/' + q[0] + '.webp'; }
      function go() { im.onload = null; if (ageGateOpen()) window.__flip(document.querySelector(q[1]), im, 8, 2, seq, q[2], null, 0, true); im.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; }
      if (im.complete && im.naturalWidth) go(); else im.onload = go;
    });
  }
  function fitAge() {                                                // his height: what is left between the logo and the card (his seat is 70% down the picture)
    if (!ageGateOpen() || $('screen-age').classList.contains('typing')) return; var c = document.querySelector('.ag-card'), l = document.querySelector('.ag-logo'); c.style.setProperty('--pad', '0px');
    var gap = c.offsetTop - (l.offsetHeight ? l.offsetTop + l.offsetHeight : 18) + 10, room = 76, h = gap / 0.7;                 // room: from the edge of the card down to the name box, his shoes must not cover it
    if (h * 0.3 > room) { h = Math.min(340, gap + room); c.style.setProperty('--pad', Math.max(0, h * 0.3 - room) + 'px'); }
    if (document.documentElement.lang === 'en') h = Math.min(h, 240);
    c.style.setProperty('--ah', Math.max(0, h) + 'px'); c.classList.toggle('nofit', h < 120);
  }
  window.addEventListener('resize', fitAge);
  function setAge(n) { n = Math.max(1, Math.min(99, n)); $('ageRange').value = n; $('ageVal').textContent = n; $('agePrev').textContent = n > 1 ? n - 1 : ''; $('ageNext').textContent = n < 99 ? n + 1 : ''; }
  [['ageMinus', -1], ['agePlus', 1]].forEach(function (p) {          // tap = one year, press and hold = keeps counting, faster and faster
    var el = $(p[0]), tm = 0, n = 0;
    function tick() { setAge(+$('ageRange').value + p[1]); n++; tm = setTimeout(tick, n < 2 ? 380 : n < 8 ? 130 : 55); }
    function stop() { clearTimeout(tm); tm = 0; }
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); stop(); n = 0; Sfx.init(); Sfx.resume(); Sfx.click(); tick(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { el.addEventListener(ev, stop); });
    el.addEventListener('click', function (e) { if (e.detail === 0) setAge(+$('ageRange').value + p[1]); });          // keyboard
  });
  var typT = 0;                                                      // while the keyboard is up the card moves to the top so it never covers the name
  $('nameIn').addEventListener('focus', function () { clearTimeout(typT); $('screen-age').classList.add('typing'); $('ageErr').textContent = ''; });
  $('nameIn').addEventListener('input', function () { $('ageErr').textContent = ''; });
  $('nameIn').addEventListener('blur', function () { typT = setTimeout(function () { $('screen-age').classList.remove('typing'); window.scrollTo(0, 0); fitAge(); }, 260); });
  $('nameIn').addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') $('nameIn').blur(); });
  btn('ageOk', function () {
    var n = +$('ageRange').value, nm = $('nameIn').value.replace(/[<>&"]/g, '').trim().slice(0, 30), el = $('nameIn');
    if (!nm) { Sfx.deny(); el.focus(); $('ageErr').textContent = L('اكتب اسمك الأول', 'Please type your name first'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = 'pulse .4s 2'; return; }
    $('ageErr').textContent = ''; save.age = n; save.ageDone = true; save.nick = nm; persist(); el.blur(); Sfx.power(); ov('screen-age', false); ['.ag-hero', '.ag-cat'].forEach(function (q) { var e = document.querySelector(q); if (window.__unflip) window.__unflip(e); else e.innerHTML = ''; }); HOME.waveIn = 0.2;
  });

  /* ---------- v2 gameplay: hover-scooter (double tap), M-E-O-W letters, first-run tutorial ---------- */
  var HV = { active: false, t: 0, max: 10, charges: 1, k: 0, grp: null, rim: null, flash: 0, jumps: 0, flip: 0 };
  function buildHover() {
    if (HV.grp) return;
    var g = new T.Group();
    var gun = new T.MeshStandardMaterial({ color: 0x24324c, metalness: 0.4, roughness: 0.4 });
    var deck = Ent.createBoard(); deck.position.y = 0.2; g.add(deck);
    var led = new T.Mesh(new T.SphereGeometry(0.075, 10, 8), new T.MeshBasicMaterial({ color: 0xfff6c8 })); led.position.set(0, 0.46, -1.2); g.add(led);     // headlamp on the nose
    var beam = new T.Mesh(new T.ConeGeometry(1.05, 6.5, 20, 1, true), new T.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    beam.rotation.x = Math.PI / 2; beam.position.set(0, 0.3, -1.05 - 3.25); g.add(beam); HV.beam = beam;
    HV.flames = []; HV.rings = [];
    [-1, 1].forEach(function (sd) {                                                // twin plasma thrusters
      var hx = sd * 0.2;
      var hous = new T.Mesh(new T.CylinderGeometry(0.075, 0.095, 0.34, 12), gun); hous.rotation.x = Math.PI / 2; hous.position.set(hx, 0.1, 0.82); g.add(hous);
      [[0.075, 0.55, 0x35c8ff, 0.5], [0.04, 0.36, 0xe8ffff, 0.9]].forEach(function (c) {
        var fl = new T.Mesh(new T.ConeGeometry(c[0], c[1], 12, 1, true), new T.MeshBasicMaterial({ color: c[2], transparent: true, opacity: c[3], blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
        fl.rotation.x = Math.PI / 2; fl.position.set(hx, 0.1, 0.99 + c[1] / 2); fl.userData.len = c[1]; g.add(fl); HV.flames.push(fl);
      });
      for (var i = 0; i < 2; i++) {                                                // energy rings pulsing out under the thruster
        var er = new T.Mesh(new T.TorusGeometry(0.2, 0.018, 6, 22), new T.MeshBasicMaterial({ color: 0x6af0ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
        er.rotation.x = Math.PI / 2; er.position.set(hx, 0.02, 0.8); er.userData.ph = i * 0.5 + (sd > 0 ? 0.25 : 0); g.add(er); HV.rings.push(er);
      }
    });
    var halo = new T.Mesh(new T.CircleGeometry(0.8, 28), new T.MeshBasicMaterial({ color: 0x38d8ff, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.025; halo.scale.set(0.9, 1.5, 1); g.add(halo); HV.rim = halo;
    g.visible = false; scene.add(g); HV.grp = g; HV.bank = 0; HV.pitch = 0;
  }
  function summonScooter() {
    if (G.state !== 'playing' || HV.active) return;
    if (tutGate('S')) return;
    if (HV.charges <= 0) { Sfx.deny(); toast(L('مفيش سكوتر دلوقتي', 'No scooter charge'), true); return; }
    buildHover(); HV.charges--; HV.active = true; HV.max = HV.t = upDur('hover'); Sfx.power(); Sfx.whoosh(); buzz(30); G.shake = Math.max(G.shake, 0.2); catLove(1.6, 6, true);
    particles.burst(P.x, 0.3, 0, 0x6ff3ff, 24, 6, 2); toast(L('سكوتر الطيران!', 'HOVER-SCOOTER!'), true); tutAction('tap'); evWant('hover', 3, 0.5);
  }
  function breakScooter() {                                         // crash shield: the scooter absorbs the hit in a shockwave that wipes out everything close by
    HV.active = false; HV.t = 0; P.invuln = 1.6; G.shake = 0.9; flash(false); Sfx.shieldBreak(); Sfx.shock && Sfx.shock(); buzz([40, 30, 60, 30, 90]);
    G.shockT = 0.7;
    obstacles.forEach(function (o) {
      if (o.dead || o.event) return;
      var oz = o.mesh.position.z;
      if (oz > 4 || oz < -30) return;
      particles.burst(o.mesh.position.x, 1, oz, o.hit.color, 16, 7, 3); o.dead = true; G.score += 25 * sm();
    });
    particles.burst(P.x, 0.5, 0, 0x6ff3ff, 40, 10, 3.5); particles.burst(P.x, 0.5, 0, 0xffffff, 22, 8, 3); particles.burst(P.x, 0.8, 0, 0xffd45a, 18, 9, 3);
    toast(L('السكوتر اتحطم وفجّر اللي قدامك!', 'SCOOTER BLAST!'), true);
  }
  function flipPose(o) {                                            // turns the board and its rider around one shared point at his waist
    if (!(HV.flip > 0)) return;
    var u = HV.flip, a = -Math.PI * 2 * (0.5 * u + 0.5 * u * u * (3 - 2 * u)), py = (G.ground || 0) + P.y + 1.12, y = o.position.y - py, z = o.position.z;
    o.position.y = py + y * Math.cos(a) - z * Math.sin(a); o.position.z = y * Math.sin(a) + z * Math.cos(a); o.rotation.x += a;
  }
  function updateHover(dt, tt) {
    if (HV.active) { HV.t -= dt; if (HV.t <= 0) { HV.active = false; HV.t = 0; particles.burst(P.x, 0.4, 0, 0x6ff3ff, 14, 4, 1.5); } }
    HV.k += ((HV.active ? 1 : 0) - HV.k) * Math.min(1, dt * 10);
    if (HV.flip > 0) { HV.flip += dt / 0.6 * (P.grounded || P.wantSlide || !HV.active ? 3 : 1); if (HV.flip >= 1 || G.state !== 'playing' && G.state !== 'paused') HV.flip = 0; }
    if (!HV.grp) return;
    var vis = HV.k > 0.02 && (G.state === 'playing' || G.state === 'paused' || G.state === 'dying');
    HV.grp.visible = vis; if (!vis) return;
    var err = lx(P.lane) - P.x;                                                           // lane-switch banking: up to ~20 deg into the turn, then back upright
    var bt = Math.max(-0.35, Math.min(0.35, err * -0.17));
    HV.bank += (bt - HV.bank) * Math.min(1, dt * 11);
    var pt = P.grounded ? 0 : Math.max(-0.4, Math.min(0.4, -P.vy * 0.035 + 0.14));        // nose up on jumps (rider leans back)
    if (P.slideT > 0 && P.grounded) pt -= 0.32;                                           // ducking: the nose dips hard with the rider
    // jump trick: a full forward flip (board + rider together) on the first jump and then every third one; landing squash, takeoff stretch
    if (!P.grounded) { if (!HV.wasAir) { HV.wasAir = true; if (HV.active && P.vy > 0 && HV.jumps++ % 3 === 0) HV.flip = 1e-4; } }
    else if (HV.wasAir) { HV.wasAir = false; HV.sq = 1; if (G.state === 'playing') particles.burst(P.x, 0.12 + (G.ground || 0), 0.4, 0x6ff3ff, 12, 3.5, 1); }
    HV.sq = Math.max(0, (HV.sq || 0) - dt * 4.5);
    HV.pitch += (pt - HV.pitch) * Math.min(1, dt * 8);
    var bob = Math.sin(tt * 6.5) * 0.035 * HV.k;
    if (G.state === 'playing' && Math.random() < dt * 12) particles.burst(P.x + (Math.random() - 0.5) * 0.5, 0.16 + (G.ground || 0) + P.y, 0.9, 0x6ff3ff, 1, 2.2, 0.7);   // glowing exhaust trail
    var duck = (P.slideT > 0 && P.grounded) ? 1 : 0;
    HV.grp.position.set(P.x, (G.ground || 0) + P.y + 0.04 + bob - 0.05 * duck, -0.05);
    HV.grp.rotation.set(HV.pitch + Math.sin(tt * 4.3) * 0.015, runner.root.rotation.y * 0.6, HV.bank); flipPose(HV.grp);
    var stretch = (!P.grounded && P.vy > 0) ? Math.min(0.1, P.vy * 0.008) : 0, hk = Math.max(0.01, HV.k);
    HV.grp.scale.set(hk * (1 + 0.12 * HV.sq - stretch * 0.4), hk * (1 - 0.2 * HV.sq + stretch), hk * (1 + 0.12 * HV.sq - stretch * 0.4));
    HV.rim.material.opacity = 0.13 + Math.sin(tt * 12) * 0.03;
    for (var i = 0; i < HV.flames.length; i++) { var f = HV.flames[i], L0 = f.userData.len, fl = 0.85 + 0.2 * Math.sin(tt * 38 + i * 2.1) + 0.1 * Math.sin(tt * 73 + i); f.scale.set(1 + 0.12 * Math.sin(tt * 50 + i), fl, 1 + 0.12 * Math.cos(tt * 47 + i)); f.position.z = 0.99 + L0 * fl / 2; }
    for (var r = 0; r < HV.rings.length; r++) { var er = HV.rings[r], ph = (tt * 1.9 + er.userData.ph) % 1; er.scale.setScalar(0.5 + ph * 1.2); er.material.opacity = (1 - ph) * 0.3; }
    HV.beam.material.opacity = Math.max(atmN > 0 ? atmN : 0, WX.k * 0.8) * (0.1 + Math.sin(tt * 9) * 0.015);
    if (G.state === 'playing' && Math.random() < 0.7) particles.burst(P.x + (Math.random() > 0.5 ? 0.27 : -0.27), 0.14, 1.2, 0x62efff, 1, 1.6, 0.5);
  }
  /* M-E-O-W letters: gold glowing tiles that float along the lanes; spell the word for +150 coins (was +1,000: far too generous) */
  var LETTERS = 'MEOW', letterTex = [], LET_BONUS = 150;
  function letterSprite(i) {
    if (!letterTex[i]) {
      var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
      var g = x.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, 'rgba(255,240,150,.95)'); g.addColorStop(.55, 'rgba(255,190,40,.55)'); g.addColorStop(1, 'rgba(255,160,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      x.beginPath(); x.arc(64, 64, 40, 0, 6.2832); x.fillStyle = '#ffcf3a'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff6c9'; x.stroke();
      x.font = '900 52px Arial Rounded MT Bold, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = '#a35a00'; x.strokeText(LETTERS[i], 64, 68); x.fillStyle = '#fff'; x.fillText(LETTERS[i], 64, 68);
      letterTex[i] = new T.CanvasTexture(c);
    }
    var s = new T.Sprite(new T.SpriteMaterial({ map: letterTex[i], transparent: true, depthWrite: false })); s.scale.set(1.9, 1.9, 1); return s;
  }
  function refreshLetters() {
    var els = $('letters').children;
    for (var i = 0; i < 4; i++) els[i].classList.toggle('on', !!G.letterGot[i]);
  }
  function collectLetter(p) {
    var i = p.letter; p.got = true; G.letterGot[i] = true; G.letterLive = false; Sfx.power(); buzz(20);
    particles.burst(p.x, p.y, p.z, 0xffd54a, 16, 5, 2); refreshLetters();
    if (G.letterGot.every(Boolean)) {
      G.runCoins += LET_BONUS; G.score += 200 * sm(); missionEvent('coins', G.runCoins); HV.charges++;
      for (var k = 0; k < 2; k++) particles.burst(P.x + (Math.random() - 0.5) * 2, 1 + Math.random() * 1.6, (Math.random() - 0.5) * 3, k % 2 ? 0xffd54a : 0xfff3b0, 14, 7, 3);
      Sfx.fanfare(); buzz([40, 40, 90]); G.shake = Math.max(G.shake, 0.35); toast(L('مكافأة M-E-O-W! +' + LET_BONUS, 'M-E-O-W BONUS! +' + LET_BONUS)); catLove(2.6, 12, true);
      G.letterGot = [false, false, false, false]; setTimeout(refreshLetters, 900);
    }
  }
  function nextLetterIdx() { for (var i = 0; i < 4; i++) if (!G.letterGot[i]) return i; return 0; }
  /* first-run tutorial: scripted obstacles, the world crawls to a stop in front of each one until the gesture is made */
  var TUT = { on: false, step: 0, phase: 'off', delay: 0, obs: null, need: '', trig: 0, fz: 1, wait: 0, frozen: false };
  /* the card only appears at the action point: the world stops and the prompt shows in the same frame; only the asked-for gesture is accepted */
  var TUT_STEPS = [
    { s: 'lr', need: 'lr', type: 'van', trig: 15, ar: 'اسحب يميناً أو يساراً للتنقل', en: 'Swipe left or right to move' },
    { s: 'up', need: 'up', type: 'crate', trig: 6.5, ar: 'اسحب للأعلى للقفز', en: 'Swipe up to jump' },
    { s: 'down', need: 'down', type: 'sign', trig: 5, ar: 'اسحب للأسفل للانزلاق', en: 'Swipe down to slide' },
    { s: 'tap', need: 'tap', type: null, trig: 0, ar: 'اضغط مرتين لتفعيل السكوتر', en: 'Double-tap to activate the scooter' }
  ];
  function tutStart() { TUT.on = true; TUT.step = 0; TUT.phase = 'spawn'; TUT.delay = 0.35; TUT.fz = 1; TUT.obs = null; TUT.frozen = false; $('tut').classList.add('hidden'); }
  function tutStop(done) {
    if (done && TUT.on && G.state === 'playing') openingGold();
    TUT.on = false; TUT.phase = 'off'; TUT.fz = 1; TUT.frozen = false; $('tut').classList.add('hidden');
    if (done) { save.tutDone = true; persist(); try { localStorage.setItem('tutorialCompleted', 'true'); } catch (e) {} }
  }
  function tutSpawn() {
    var d = TUT_STEPS[TUT.step]; TUT.need = d.need; TUT.trig = d.trig; TUT.obs = null; TUT.frozen = false; TUT.fz = 1; TUT.wait = 0;
    if (d.type) { TUT.obs = addObs(d.type, P.lane, -(d.trig + 18)); if (TUT.obs.skipped) TUT.obs = null; }
    if (TUT.step === 3) { HV.charges = Math.max(1, HV.charges); TUT.delay = 0.45; }
    TUT.phase = 'approach';                                                    // hero keeps running at full speed; nothing is shown yet
  }
  function tutFreeze() {                                                       // reached the obstacle: stop + show the card, same frame
    var d = TUT_STEPS[TUT.step]; TUT.phase = 'wait'; TUT.frozen = true;
    $('tut').setAttribute('data-s', d.s); $('tutTxt').textContent = L(d.ar, d.en); $('tut').classList.remove('hidden');
  }
  function tutGate(a) {                                                        // true = swallow this input (only the requested gesture passes while frozen)
    if (!TUT.on || G.state !== 'playing' || a === 'P' || a === 'N') return false;
    var n = TUT.need, ok = TUT.phase === 'wait' && TUT.frozen && ((n === 'lr' && (a === 'L' || a === 'R')) || (n === 'up' && a === 'U') || (n === 'down' && a === 'D') || (n === 'tap' && a === 'S'));
    return !ok;
  }
  function tutAction(kind) {
    if (!TUT.on || TUT.phase !== 'wait' || !TUT.frozen || kind !== TUT.need) return;
    $('tut').classList.add('hidden');                                          // 0 ms: card gone the instant the gesture lands; the hero's move was already applied
    TUT.frozen = false; TUT.phase = 'pass'; TUT.delay = 0.45; Sfx.power(); toast(L('برافو!', 'Great!'), true);
    if (TUT.step === 3) tutStop(true);
  }
  function tutUpdate(dt) {
    if (TUT.phase === 'spawn') { TUT.delay -= dt; if (TUT.delay <= 0) tutSpawn(); }
    else if (TUT.phase === 'approach') {
      var o = TUT.obs;
      if (o && !o.dead) { if (-o.mesh.position.z <= TUT.trig) tutFreeze(); }
      else { TUT.delay -= dt; if (TUT.delay <= 0) tutFreeze(); }
    } else if (TUT.phase === 'wait') {
      TUT.fz += (0 - TUT.fz) * Math.min(1, dt * 22);                           // brake to a stop in ~0.1 s
      if (TUT.fz < 0.01) TUT.fz = 0;
    } else if (TUT.phase === 'pass') {
      TUT.fz += (1 - TUT.fz) * Math.min(1, dt * 8);                            // smooth restart
      TUT.delay -= dt;
      if (TUT.delay <= 0) { TUT.step++; TUT.phase = 'spawn'; TUT.delay = 0.1; }               /* next lesson right behind this one */
    }
  }

  /* ---------- crash handling ---------- */
  /* after a stumble the hero catches himself: "hold on tight, <cat>!" (the kid has it with each cat's name) + "we nearly fell!" */
  function stumbleLine() {
    if (Sfx.muted || G.state !== 'playing') return;
    if (!EVQ.said.dogs && (G.stumbles > 1 || Math.random() < 0.5) && evSpeak('dogs')) return;            // the dogs are at his heels: once in a run he complains to them instead
    EVQ.at = G.t;
    var id = runnerById(curRunner()).id, rate = Voice.RATE[id] || 1, t = 0;
    if (id === 'kid') t = Sfx.playVoice('kid_c_' + curCat(), rate);
    setTimeout(function () { if (G.state === 'playing') Sfx.playVoice('stumble_' + id + '_ar', rate); }, t * 1000 + 60);
    Voice.duck(t + 1.4);
  }
  var RURAL_NEW = { boatcar: ['مركب رايحة البحر! ⛵', 'BOAT ON THE ROAD! ⛵'], camelw: ['جمال وخيول الهرم! 🐪', 'CAMELS AND HORSES! 🐪'], karo: ['عربية كارو جاية! 🫏', 'DONKEY CART AHEAD! 🫏'], buffalo: ['جاموسة واقفة في الطريق! 🐃', 'BUFFALO IN THE ROAD! 🐃'], tractor: ['جرار جاي عليك! 🚜', 'TRACTOR COMING! 🚜'], hay: ['بالات قش! نط فوقها 🌾', 'HAY BALES! JUMP! 🌾'], balls: ['عربية كور! نط فوقها ⚽', 'BALL CART! JUMP! ⚽'], wagon: ['عربية قطر! نط فوقها 🚂', 'TRAIN WAGON! JUMP! 🚂'], ramp: ['اطلع السلم واجري فوق القطر! 🚆', 'RUN UP THE RAMP, ONTO THE TRAIN! 🚆'], crossing: ['مزلقان! 🚧', 'LEVEL CROSSING! 🚧'], bags: ['عربية شنط سايبة! نط ✈️', 'LUGGAGE TROLLEY! JUMP! ✈️'] };
  var LETHAL = { ambu: 1, cop: 1, van: 1, cart: 1, tuktuk: 1, taxi: 1, truck: 1, accident: 1, ambulance: 1, fire: 1, karo: 1, tractor: 1, boatcar: 1 };
  /* a train never vanishes. Head-on it ends the run like a car does; a shield or the scooter takes the blow and throws him up onto its roof.
     Running into its side only knocks him back into the lane he came from. */
  function coupled(o) {                                                     // another car hangs right in front of this one: he stepped into the gap from the side, that is no head-on crash
    var nose = o.mesh.position.z + o.hit.halfD;
    for (var i = 0; i < obstacles.length; i++) { var q = obstacles[i]; if (q !== o && !q.dead && isTrain(q) && q.lane === o.lane) { var gap = q.mesh.position.z - q.hit.halfD - nose; if (gap > -0.5 && gap < 3) return true; } }
    return false;
  }
  function hitTrain(o, front) {
    if (front && (P.invuln > 0 || P.shield || HV.active)) {
      if (!(P.invuln > 0)) { if (HV.active) breakScooter(); else { P.shield = false; P.shieldT = 0; G.shake = 0.5; flash(false); Sfx.shieldBreak(); } }
      P.invuln = Math.max(P.invuln, 0.8); P.slideT = 0; P.wantSlide = P.fastFall = false; P.grounded = false; P.v0 = JUMP_V_HI; P.vy = Math.max(P.vy, Math.sqrt(2 * GRAV * (o.hit.y1 + 0.5 - P.y))); P.y = Math.max(P.y, 0.02);
      return;
    }
    if (front) { G.hits++; particles.burst(P.x, 1, 0, o.hit.color, 18, 6, 3); for (var i = 0; i < obstacles.length; i++) if (isTrain(obstacles[i])) obstacles[i].vz = obstacles[i].vz0 = 0; G.carHit = 0.45; var d = Math.min(0, -(o.hit.halfD + 2.7) - o.mesh.position.z); o.mesh.position.z += d; for (i = 0; i < obstacles.length; i++) if (obstacles[i] !== o && isTrain(obstacles[i]) && obstacles[i].lane === o.lane && obstacles[i].mesh.position.z < o.mesh.position.z) obstacles[i].mesh.position.z += d; gameOver(); return; }
    var side = P.x < o.x ? -1 : 1, home = Math.max(-1, Math.min(1, o.lane + side));
    if (home !== P.lane) { P.lx0 = P.x; P.lt = 0; P.lane = home; }
    if (P.invuln > 0) return;
    G.hits++; particles.burst((P.x + o.x) / 2, 1.2, 0, o.hit.color, 12, 5, 3);
    if (HV.active) { breakScooter(); P.invuln = Math.max(P.invuln, 0.8); return; }
    if (P.shield) { P.shield = false; P.shieldT = 0; P.invuln = 1.2; G.shake = 0.5; flash(false); Sfx.shieldBreak(); return; }
    if (G.dogTimer > 0) { gameOver(); return; }
    stumble();
  }
  function hitObstacle(o) {
    if (P.invuln > 0) return;
    G.hits++;
    particles.burst(o.mesh.position.x, 1, 0, o.hit.color, 18, 6, 3);
    var lethal = LETHAL[o.type];
    if (HV.active) { o.dead = true; breakScooter(); return; }                 // the hover-scooter takes the crash instead of the run ending
    if (P.shield) {
      o.dead = true; P.shield = false; P.shieldT = 0; P.invuln = 1.2; G.shake = 0.5; flash(false); Sfx.shieldBreak(); toast('SHIELD!', true); return;
    }
    if (lethal) {                 // the vehicle does not vanish: it stops dead and he is knocked down right in front of it
      o.vz = o.vz0 = 0; o.mesh.position.z = Math.min(o.mesh.position.z, -(o.hit.halfD + 2.7)); G.carHit = 0.45; gameOver(); return;
    }
    o.dead = true;
    if (G.dogTimer > 0) { gameOver(); return; }     // a car / van / ambulance / fire truck is instant death (the dogs jump on him); a small obstacle is only a stumble
    stumble();
  }
  function stumble() {                                                     // the dogs catch up for a few seconds
    G.stumbles++; P.stumbleT = 0.5; P.invuln = 1.4; G.dogTimer = 5.0; G.speedMul = 0.66; G.whisk = 0; G.whiskT = 0; G.shake = 0.8; G.bubbleT = 0.5; G.barkDog = 0; dogs[0].barkT = dogs[1].barkT = 0.5; G.barkT = 0.95;
    flash(true); Sfx.stumble(); Sfx.meow(false); Sfx.bark(true); buzz(80); setTimeout(stumbleLine, 350); runner.react.hurtT = 1.0; runner.react.meowT = 0.5;
  }

  /* ---------- update ---------- */
  var tmpV = new T.Vector3(), auraCol = new T.Color(), tmpCol = new T.Color();
  var MAX_SPEED = 37;          // top speed cap: faster than this the houses and people beside the road turn into a blur that tires the eyes
  var SPEED_RAMP = [[0, 19], [500, 25], [1500, 30], [4000, 34], [8000, 37]];   // metres run -> m/s: lively from the start, then an even climb without jumps
  function baseSpeed() {
    var d = G.dist, r = SPEED_RAMP, i;
    if (d <= 0) return r[0][1]; if (d >= r[r.length - 1][0]) return r[r.length - 1][1];
    for (i = 1; i < r.length; i++) if (d < r[i][0]) return r[i - 1][1] + (r[i][1] - r[i - 1][1]) * (d - r[i - 1][0]) / (r[i][0] - r[i - 1][0]);
  }

  function updatePlaying(dt) { var magR = perk('magnet25') ? 1 + 0.25 * lvK() : 1;
    G.t += dt;
    G.sayT = (G.sayT || 0) + dt;
    evTick();
    if (G.sayT >= 25 && G.t - EVQ.at >= 12) {          // every 25 s of running: the cat meows, then the hero says something different
      G.sayT = 0; G.gestT = 1.6;
      G.lastAnyMeow = G.t; Sfx.catVoice(curCat()); sayCat.say(L('مياو~', 'Meow~')); runner.react.meowT = 0.5;
      var rid = curRunner(), cid = curCat();
      EVQ.at = G.t + 1; setTimeout(function () { if (G.state === 'playing') heroSpeak(rid, cid); }, 1000);
    }
    G.speedMul += (1 - G.speedMul) * Math.min(1, dt * 0.45);
    G.speed = Math.min(MAX_SPEED, baseSpeed() * G.speedMul);
    if (TUT.on) { tutUpdate(dt); G.speed *= TUT.fz; G.dogTimer = 0; }
    if (G.state === 'playing') { G.clockT = (G.clockT || 0) + dt; nightCheck(); }
    var step = G.speed * dt; G.dist += step;
    if (G.state === 'playing' && !TUT.on) stageTick();
    G.mult = Math.min(5, 1 + Math.floor(G.dist / 500));
    G.score += step * sm() * 0.6;

    // player vertical
    P.snk = P.sneakers > 0 || (!!P.snk && P.y > 0);                             // the shoes ran out while he is still up there: roofs stay safe until he is back on the road
    if (!P.grounded) {
      var prevY = P.y; P.vy -= GRAV * dt; P.y += P.vy * dt;
      var rfY = roofAt(), flY = (rfY > 0 && prevY >= rfY - (G.onRamp === G.t ? 0.9 : 0.15)) ? rfY : 0;       // came down from above a train's roof: land on it
      if (P.y <= flY) { P.y = flY; P.vy = 0; P.grounded = true; Sfx.land(); particles.burst(P.x, flY + 0.1, 0, 0xd9cdb5, 8, 2.5, 1); if (P.wantSlide) { P.wantSlide = false; P.slideT = SLIDE_T; Sfx.slide(); if (P.fastFall) { G.shake = Math.max(G.shake, 0.18); particles.burst(P.x, 0.12, 0.2, 0xd9cdb5, 12, 3.5, 1.2); missionEvent('slides', 1); tutAction('down'); } P.fastFall = false; }
        else if (P.jumpBuf > 0) { P.jumpBuf = 0; jump(); } }
      if (P.jumpBuf > 0) P.jumpBuf -= dt;
    } else if (roofAt() > P.y && G.onRamp === G.t && roofAt() - P.y < 1.3) P.y = roofAt();                  // running up the ramp wagon
    else if (P.y > 0 && roofAt() < P.y - 0.01) { P.grounded = false; P.vy = 0; }   // ran off the end of the roof (or changed to a lane with no train): fall
    if (P.slideT > 0) P.slideT -= dt;
    if (P.lt != null && P.lt < 1) { P.lt = Math.min(1, P.lt + dt / LANE_T); var lk = 1 - Math.pow(1 - P.lt, 2.2); P.x = P.lx0 + (lx(P.lane) - P.lx0) * lk; }   // adjacent lane in ~0.16 s, gentle ease-out
    else P.x += (lx(P.lane) - P.x) * Math.min(1, dt * 14);
    if (P.invuln > 0) P.invuln -= dt;
    if (P.stumbleT > 0) P.stumbleT -= dt;
    if (P.magnet > 0) P.magnet -= dt;
    if (P.dbl > 0) P.dbl -= dt;
    if (P.sneakers > 0) P.sneakers -= dt;
    if (P.shield && (P.shieldT -= dt) <= 0) { P.shield = false; Sfx.shieldBreak(); toast('SHIELD GONE', true); }

    // spawner
    if (!TUT.on) { G.spawnGap -= step; if (G.spawnGap <= 0) spawnPattern(); }
    updateHover(dt, CLK);

    // move world entities
    var i, o, p;
    keepDistance(dt);
    if (G.state === 'playing') { trafficLanes(dt); exhaust(dt); }
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; o.pz = o.mesh.position.z; o.mesh.position.z += step + (o.vz || 0) * dt; if (o.type === 'pedestrian') { o.lift = Math.abs(Math.sin(G.t * 9 + o.x * 3)) * 0.07; o.mesh.rotation.z = Math.sin(G.t * 9 + o.x * 3) * 0.05; }
      if (o.vx) { o.x += o.vx * dt; o.mesh.position.x = o.x; if (Math.abs(o.x) > 7 && o.x * o.vx > 0) o.vx = 0; } }
    updateXings(dt, step, G.t); Ent.updateHerd(G.t, obstacles); Ent.updateRural(G.t, dt, obstacles);
    updateWeds(dt, step); updateRoads(step); updateMotos(); updateBaker(step, dt);
    for (i = FEAT.length - 1; i >= 0; i--) { var ft = FEAT[i]; ft.z += step; ft.mesh.position.z = ft.z; if (ft.z - ft.L > 34) { scene.remove(ft.mesh); FEAT.splice(i, 1); } }
    world.setGround(FEAT.length ? gh : null); G.ground = gh(0);
    if (FEAT.length || G.hadFeat) {                                       // where the road rides over a bridge: no flags or lanterns at eye level, and the bridge's own lamps instead of the street's
      G.hadFeat = FEAT.length > 0;
      for (i = 0; i < world.segs.length; i++) { var hs = world.segs[i], hz = hs.grp.position.z, up = Math.max(gh(hz), gh(hz - 5), gh(hz + 5)) > 0.9; if (up !== !!hs.high) { hs.high = up; hs.bunt.scale.setScalar(up ? 0.0001 : 1); hs.lant.scale.setScalar(up ? 0.0001 : 1); } }
    }
    if (NEWYEAR) for (i = 0; i < world.segs.length; i++) {                   // the greeting and lights stay off bridges and never cover the green road sign
      var ns = world.segs[i]; if (!ns.nyl) continue; var nz = ns.grp.position.z, off = !!ns.high; for (var rj = 0; rj < ROADS.length && !off; rj++) off = ROADS[rj].k === "gantry" && nz > ROADS[rj].z - 6 && nz < ROADS[rj].z + 26;
      ns.ny.scale.setScalar(off ? 0.0001 : 1);
    }
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; var oz2 = o.mesh.position.z, gy = FEAT.length ? gh(oz2) : 0; o.mesh.position.y = (o.lift || 0) + gy; o.mesh.rotation.x = FEAT.length ? -Math.atan((gh(oz2 + 0.6) - gh(oz2 - 0.6)) / 1.2) : 0; }
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; var rn = RURAL_NEW[o.type]; if (rn && o.type === 'camelw' && G.stage > 14) rn = ['جمال على الطريق! 🐪', 'CAMELS ON THE ROAD! 🐪']; if (rn && !G.ruralSeen[o.type] && !o.dead && o.mesh.position.z > -58) { G.ruralSeen[o.type] = true; toast(L(rn[0], rn[1]), true); if (o.type === 'buffalo') Sfx.camel(); } }
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; if (o.herd && !o.announced && o.mesh.position.z > -55) { o.announced = true; Sfx.camel(); Sfx.baa(0.3); setTimeout(function () { Sfx.baa(0.8); }, 380); toast(L('قطيع معدّي! 🐪🐑', 'HERD CROSSING! 🐪🐑'), true); } }
    var stSi = Math.floor(G.dist / STAGE_LEN), stIn = G.dist - stSi * STAGE_LEN;      // Cairo Stadium (stage 4): the Ahly stands as you approach, the Zamalek stands a little further on
    var CHANT_LEN = G.chantAt && G.chantAt.len || 14.5, aAt = G.chantAt && G.chantAt['a' + Math.floor(stSi / ROUND)];
    Ent.fanClub = (idAt(stSi) === 4 && aAt != null && G.t - aAt > CHANT_LEN - 130 / Math.max(16, G.speed)) || idAt(stSi) === 5 ? 'zamalek' : 'ahly';   // the crowd you can see ahead matches the chant you will hear next
    if (G.state === 'playing' && idAt(stSi) === 3 && stIn > 670 || idAt(stSi) === 4) {
      var sd = idAt(stSi) === 4 ? stIn : stIn - STAGE_LEN, ck = Math.floor((stSi + (idAt(stSi) === 3 ? 1 : 0)) / ROUND);
      G.chantDone = G.chantDone || {};
      if (G.state === 'playing' && sd > -130 && sd < 250 && !G.chantDone['a' + ck] && stadReady(sd)) { G.chantDone['a' + ck] = 1; G.chantAt = G.chantAt || {}; G.chantAt['a' + ck] = G.t; G.chantAt.len = CHANT_LEN = Math.max(8, Math.min(14.5, 330 / Math.max(16, G.speed))); var cl = Sfx.chant('ahly', 1, CHANT_LEN); if (cl) { Voice.duck(cl, 0.12); toast(L('🔴 جمهور الأهلي: أوه أهلاوي!', '🔴 Al Ahly fans: Oh Ahlawy!'), true); } }
      if (G.state === 'playing' && sd > 0 && G.chantAt && G.chantAt['a' + ck] != null && G.t - G.chantAt['a' + ck] >= CHANT_LEN + 0.4 && !G.chantDone['z' + ck]) { G.chantDone['z' + ck] = 1; var cl = Sfx.chant('zamalek', 1, CHANT_LEN); if (cl) { Voice.duck(cl, 0.12); toast(L('⚪ جمهور الزمالك: أوه زملكاوي!', '⚪ Zamalek fans: Oh Zamalkawy!'), true); } }
    }
    var sirK = 0, sirT = null;                                                 // the nearest moving ambulance / police car sets the siren's loudness
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; if ((o.type === 'ambu' || o.type === 'cop') && !o.dead) { var sz2 = o.mesh.position.z, k2 = sz2 < 14 && sz2 > -80 ? 1 - Math.max(0, -sz2 - 6) / 74 : 0; if (k2 > sirK) { sirK = k2; sirT = o.type; } } }
    Sfx.sirenLoop(G.state === 'playing' && sirT ? sirT : null, sirK, G.t);
    for (i = 0; i < obstacles.length; i++) { o = obstacles[i]; if (o.event && !o.announced && o.mesh.position.z > -64) { o.announced = true; Sfx.siren(o.event); toast(Ent.EVENT_NAMES[o.event], true); } }
    var ph = P.slideT > 0 ? 0.7 : 1.7, y0 = P.y, y1 = P.y + ph;
    for (i = 0; i < obstacles.length; i++) {
      o = obstacles[i]; if (o.dead) continue;
      var oz = o.mesh.position.z, h = o.hit, lim = h.halfD + 0.32, opz = o.pz == null ? oz : o.pz, ext = G.speed * 0.1;
      var lo = Math.min(oz, opz), hi = Math.max(oz, opz);
      if (hi < -(lim + ext) || lo > lim) continue;                              // not near the runner yet (or already behind)
      var gapX = Math.abs(P.x - o.x) - (h.halfW + 0.3), blocksY = !(y1 <= h.y0 + 0.05 || y0 >= h.y1 - 0.15);
      if (!blocksY) continue;
      if (h.isl) { if (gapX <= 0 && hi >= -lim) hitIsland(o); continue; }
      if (o.ghost) continue;
      if ((P.snk || isTrain(o)) && !h.ramp && gapX <= 0 && y0 >= h.y1 - 1.1 && roofed(o)) {                 // his shoes catch the edge of the roof: a small hop up onto it, never a crash
        if (hi >= -lim && oz < 0 && P.vy < 5) { P.vy = Math.sqrt(2 * GRAV * (h.y1 - y0 + 0.2)); P.grounded = false; P.wantSlide = P.fastFall = false; }
        continue;
      }
      if (h.ramp && gapX <= 0 && y0 >= topOf(o) - 1.3) continue;                 // he is on the slope
      if (isTrain(o)) { if (gapX <= 0 && hi >= -lim) hitTrain(o, (opz + h.halfD < -0.1 || Math.abs(P.x - o.x) < 0.7) && !coupled(o)); continue; }
      if (gapX <= 0 && hi >= -lim) { hitObstacle(o); if (o.type === 'moto' && G.state === 'playing') { o.dead = false; o.ghost = true; } o.minGap = 99; continue; }   // swept test: fast obstacles can't tunnel through the runner
      if (o.minGap == null || o.minGap < 90) o.minGap = Math.min(o.minGap == null ? 9 : o.minGap, gapX);   // dodged: how late (the last ~0.1 s count)
    }
    if (G.state === 'playing' && !EVQ.said.near && !HV.active) for (i = 0; i < obstacles.length; i++) {   // a vehicle that missed him by a hand's breadth
      o = obstacles[i]; if (o.dead || o.ghost || o.passed || !LETHAL[o.type] || o.mesh.position.z - o.hit.halfD < 0.6) continue;
      o.passed = true; if (o.minGap != null && o.minGap < 0.6) evWant('near', 1.2, 0.15);
    }
    // (the WHISKER / near-miss bonus was removed on request: it popped up too often and cluttered the screen)
    if (G.state === 'playing' && G.t - (G.lastHorn || -9) > 1.3) {            // a moving car / tuk-tuk beeps as it rushes past close by
      for (i = 0; i < obstacles.length; i++) {
        o = obstacles[i];
        if (o.dead || o.honked || !VEH[o.type] || !(o.vz > 0.5)) continue;
        var hz = o.mesh.position.z; if (hz < -15 || hz > -2 || Math.abs(o.x - P.x) > 3.4) continue;
        o.honked = true; o.flashT = 0.15;                                                  // high-beam flash (150 ms) on every close pass; the beep follows most of the time
        if (Math.random() < 0.75) { G.lastHorn = G.t; Sfx.horn(o.type === 'boatcar' ? 'truck' : o.type); break; }
      }
    }
    obstacles = obstacles.filter(function (ob) { if (ob.dead || ob.mesh.position.z > (ob.hit.isl ? 18 + ob.hit.halfD : Math.max(18, camera.position.z + 1.5 + ob.hit.halfD))) { dropObs(ob); return false; } return true; });

    twinkle(dt);
    // pickups
    var magnet = P.magnet > 0;
    for (i = 0; i < pickups.length; i++) {
      p = pickups[i]; p.spin += dt * 4;
      if (magnet && (p.kind === 'coin' || p.kind === 'tuna') && p.z > -8 * magR && p.z < 2 && Math.abs(p.x - P.x) < 3.3 * magR) p.mag = true;   // only coins that are nearly in reach
      // Super Sneakers: coins under (and just ahead of) the jumping player get pulled up to him
      if (P.sneakers > 0 && !P.grounded && (p.kind === 'coin' || p.kind === 'tuna') && p.z > -7 && p.z < 1.5 && Math.abs(p.x - P.x) < 1.4 && p.y < P.y + 0.6) p.mag = true;
      if (p.mag) {
        var k = Math.min(1, dt * 9);
        p.x += (P.x - p.x) * k; p.y += (P.y + 0.9 - p.y) * k; p.z += (0 - p.z) * k + step * 0.2;
      } else p.z += step + (p.vz || 0) * dt;
      var gold = p.kind === 'coin' || p.kind === 'tuna';
      if (gold && p.mag && p.lift) { p.y += p.lift; p.lift = 0; } else if (!p.mag) p.lift = p.z < 6 && p.z > -92 ? coinLift(p) : 0;   // (a letter or a power-up rides over a passing car in the same way)
      if (p.pop != null) { p.pop += dt; var pu = Math.max(0, Math.min(1, p.pop / 0.22)); p.obj.scale.setScalar(Math.max(0.001, pu * (1 + 0.35 * Math.sin(pu * Math.PI)))); if (pu >= 1) p.pop = null; }
      p.obj.position.set(p.x, (p.lift || 0) + (gold ? p.y : p.y + Math.sin(G.t * 3 + p.spin) * 0.12) + (FEAT.length ? gh(p.z) : 0), p.z);
      if (p.kind === 'letter') { if (!p.spr) { p.spr = letterSprite(p.letter); p.obj.add(p.spr); } p.obj.position.y = (p.lift || 0) + p.y + Math.sin(G.t * 3 + p.spin) * 0.18 + (FEAT.length ? gh(p.z) : 0); var ls = 1.9 + Math.sin(G.t * 5 + p.spin) * 0.18; p.spr.scale.set(ls, ls, 1); }
      else if (p.kind === 'coin') p.obj.rotation.y = p.spin - 0.4 * Math.sin(2 * p.spin);      // lingers face-on, so the cat can be seen
      else if (p.kind === 'tuna') p.obj.rotation.y = p.spin;
      else { p.inner.rotation.y = p.spin; var near = Math.max(0, Math.min(1, (p.z + 62) / 22)), gp = (2.4 + Math.sin(G.t * 6 + p.spin) * 0.35) * near; p.glow.scale.set(gp + 0.001, gp + 0.001, 1); p.glow.visible = near > 0.02; p.rays.visible = near > 0.02; var rs = (4.3 + Math.sin(G.t * 4 + p.spin) * 0.18) * near; p.rays.scale.set(rs + 0.001, rs + 0.001, 1); p.rays.material.rotation = G.t * 0.7; var rp = 1 + ((G.t * 1.5 + p.spin) % 1) * 0.6; p.ring.scale.set(rp, rp, rp); p.ring.material.opacity = 0.75 * (1 - (rp - 1) / 0.6); }
      if (!p.taken && !p.missed && p.kind === 'coin' && p.z > 1.3) { p.missed = true; G.coinChain = 0; }   // a coin slipped past: the chime restarts low
      if (!p.taken && Math.abs(p.z) < 0.95 && Math.abs(p.x - P.x) < 0.95 && p.y + (p.lift || 0) > y0 - 0.35 && p.y + (p.lift || 0) < y1 + 0.3) collect(p);
    }
    pickups = pickups.filter(function (pk) { if (pk.taken || pk.z > 16) { releasePickup(pk); return false; } return true; });

    // dogs
    if (G.dogTimer > 0) G.dogTimer -= dt;

  }

  /* a small star flashes at the hero for a seventh of a second with every coin */
  var twk = Ent.coinStar(), twkT = 9; scene.add(twk);
  function twinkle(dt) {
    if (twkT > 0.15) { if (twk.visible) twk.visible = false; return; }
    twkT += dt; var k = Math.min(1, twkT / 0.15), s = 1.2 + 1.0 * Math.sqrt(k); twk.visible = true; twk.scale.set(s, s, 1); twk.material.opacity = 1 - k * k; twk.position.x = P.x;
  }

  function coinMul() { return 1; }

  function collect(p) {
    p.taken = true;
    if (p.kind === 'coin' || p.kind === 'tuna') {
      var v = (p.kind === 'tuna' ? 5 : 1) * coinMul();
      if (perk('coin2x') && Math.random() < 0.25) { v *= 2; particles.burst(P.x, P.y + 1.2, 0, 0xffd45a, 6, 2.5, 1.5); }   // Atlas: 25% chance a coin counts double
      G.runCoins += v; G.score += 10 * v * sm(); missionEvent('coins', G.runCoins);
      if (perk('coins10') || perk('coins15')) { G.coinBonus += v * (perk('coins15') ? 0.15 * lvK() : 0.1); if (G.coinBonus >= 1) { var cb = Math.floor(G.coinBonus); G.coinBonus -= cb; G.runCoins += cb; } }
      Sfx.coin(G.coinChain); G.coinChain++; particles.burst(p.x, p.y, p.z, p.kind === 'tuna' ? 0x6fc3ff : 0xffd54a, 5, 3.5, 1); twkT = 0; twk.material.rotation = (G.coinChain % 4) * 0.35; twk.position.set(P.x, P.y + (FEAT.length ? gh(0) : 0) + 1.15, -0.55);
    } else if (p.kind === 'letter') { collectLetter(p);
    } else {
      Sfx.power(); buzz(25); particles.burst(p.x, p.y, p.z, p.kind === 'magnet' ? 0xff5d8f : p.kind === 'sneakers' ? 0x3aa0ff : p.kind === 'double' ? 0xffc83d : p.kind === 'hover' ? 0x6ff3ff : 0x4de3d1, 24, 6, 2);
      missionEvent('power', 1);
      if (p.kind === 'magnet') { P.magnetMax = P.magnet = upDur('magnet'); toast('MAGNET!'); evWant('magnet', 3, 0.4); }
      else if (p.kind === 'double') { P.dblMax = P.dbl = upDur('dbl'); toast(L('سكور ×2!', '2X SCORE!')); }
      else if (p.kind === 'hover') { if (HV.active) { HV.charges++; toast(L('سكوتر زيادة!', 'EXTRA SCOOTER!')); } else { HV.charges++; summonScooter(); } }
      else if (p.kind === 'sneakers') { P.sneakersMax = P.sneakers = upDur('sneakers'); toast('SUPER SNEAKERS!'); }
      else { P.shield = true; P.shieldMax = P.shieldT = upDur('shield'); toast('SHIELD!'); }
    }
  }

  /* ---------- visuals ---------- */
  var introLook = new T.Vector3(), camPos = new T.Vector3(), camLook = new T.Vector3(), menuPos = new T.Vector3(), menuLook = new T.Vector3(), gamePos = new T.Vector3(), gameLook = new T.Vector3();
  function layoutCamera(dt) {
    camera.layers.set(G.state === 'menu' ? 1 : 0);
    if (window.__camHold) return;                // test hook: lets automated screenshots frame the scene
    var aspect = camera.aspect, tanV = Math.tan(G.baseFov * Math.PI / 360);
    var dist = Math.max(7.6, Math.min(13, 4.0 / (tanV * aspect)));   // closer chase camera: the runner reads bigger on phones
    // while the dogs are chasing right behind the runner, lift the camera and pull it in a little so the
    // dogs sit low in the frame and never cover the runner or the obstacles ahead
    var dogNear = (G.state === 'playing' || G.state === 'paused' || G.state === 'dying') ? Math.max(0, Math.min(1, (12 - G.dogZ) / 8)) : 0;
    G.camDog = (G.camDog || 0) + (dogNear - (G.camDog || 0)) * Math.min(1, dt * 2.5);
    var cd = G.camDog * (aspect >= 1 ? 0.45 : 1);   // wide screens have room: keep the dogs in frame so their snarl shows
    // lane changes: the camera glides after the runner (soft start, soft stop) and never tilts or turns, so the street stays steady
    if (G.state === 'playing' || G.state === 'paused' || G.state === 'dying' || G.state === 'over') {
      for (var cl = Math.min(dt, 0.1); cl > 0; cl -= 1 / 120) { var ch = Math.min(cl, 1 / 120); G.camV += ((P.x - G.camX) * 81 - G.camV * 18) * ch; G.camX += G.camV * ch; }
    } else { G.camX = P.x; G.camV = 0; }
    gamePos.set(G.camX * 0.45, 1.3 + dist * 0.45 + cd * 1.5, dist * 0.92 + 0.5 - cd * dist * 0.16);
    gameLook.set(G.camX * 0.45, 1.0 + cd * 0.15, -9.5 - (aspect < 1 ? 2 : 0) - cd * 2.5);
    // bridges / tunnels: the camera rides the road height, and ducks under a tunnel roof (looking a little ahead so it never pops)
    G.camG = (G.camG || 0) + ((G.ground || 0) - (G.camG || 0)) * Math.min(1, dt * 8);
    gamePos.y += G.camG; gameLook.y += G.camG * 0.6 + (FEAT.length ? gh(gameLook.z) : 0) * 0.4;
    var wantC = 0;
    if (FEAT.length) for (var ca = 0; ca <= 36; ca += 4) { var cy = ceilAt(gamePos.z - ca); if (cy < 1e8) wantC = Math.min(wantC, (cy - 0.9 - gamePos.y) * (1 - Math.max(0, ca - 14) / 26)); }
    G.camC = (G.camC || 0) + (wantC - (G.camC || 0)) * Math.min(1, dt * (wantC < G.camC ? 5 : 2.2));
    gamePos.y += G.camC; gamePos.z += G.camC * 0.35;
    var portrait = aspect < 1;
    if (G.shop && G.shopK < 0.02 && shopTab === 'cats') G.shopK = 1;                       // the cats tab looks from the other side: cut instead of flying through the hero
    var hf = HOME.frame || homeMeasure() || { x: 0, y: 1.6, d: 11, cy: 0 };
    menuPos.set(hf.x + Math.sin(G.t * 0.5) * 0.1, hf.y + 0.35, hf.d); menuLook.set(hf.x, hf.y, 0);       // home stage: the hero between the logo and the buttons, with a very slow sway
    stageBack.material.uniforms.asp.value = aspect; stageBack.material.uniforms.py.value = aspect > 1 && window.innerHeight <= 520 ? 0.56 : 0.4;
    G.shopK += ((G.shop && G.state === 'menu' ? 1 : 0) - G.shopK) * Math.min(1, dt * 4);
    if (G.shopK > 0.001) {                     // showcase framing: runner on the pedestal in the upper part of the screen (left part in landscape)
      var sk3 = G.shopK * G.shopK * (3 - 2 * G.shopK);
      var catV = shopTab === 'cats', sf = sk3;      // cats tab: look at the cat on his back
      if (catV) tmpV.set(portrait ? 0.5 : 0.2, portrait ? 2.1 : 1.9, portrait ? -5.8 : -4.7); else tmpV.set(portrait ? 0 : -0.2, portrait ? 2.0 : 1.5, portrait ? 7.6 : 5.6);
      menuPos.lerp(tmpV, sf);
      if (catV) tmpV.set(portrait ? 0.35 : -1.75, portrait ? 0.35 : 1.2, 0); else tmpV.set(portrait ? 0 : 1.85,        // landscape: he stands in the free left part, not behind the cards
        portrait ? -0.15 : 1.0, 0);
      menuLook.lerp(tmpV, sf);
    }
    var target = (G.state === 'menu') ? 0 : 1;
    G.camBlend = target ? G.camBlend + (target - G.camBlend) * Math.min(1, dt * 3.2) : 0;          // back to the stage: cut, no swing through the street
    var b = G.camBlend; b = b * b * (3 - 2 * b);
    camPos.lerpVectors(menuPos, gamePos, b); camLook.lerpVectors(menuLook, gameLook, b);
    if (G.state === 'story') {
      storyCam(aspect); G.camBlend = 1; b = 1;
    } else if (G.state === 'intro' && IN.rescue) {          // after the rescue: one smooth glide back to the chase camera, no swing
      var gl = smooth01((IN.t - IN.t0) / (INTRO_T - IN.t0));
      camPos.lerpVectors(IN.from, gamePos, gl); camLook.lerpVectors(IN.fromLook, gameLook, gl);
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

    if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 2.2); var s = Math.min(1, G.shake) * 0.09; camPos.x += Math.sin(CLK * 47) * s * 0.6; camPos.y += Math.sin(CLK * 39 + 1) * s; }      // a short soft nudge, never a random tremble
    camera.position.copy(camPos); camera.lookAt(camLook);
    // the view keeps one width at every speed: widening it made the houses at the sides race past
    var fovT = G.baseFov + 1.5 * b;
    if (G.state === 'menu') { var hk = G.shopK * G.shopK * (3 - 2 * G.shopK); G.fov = HOME.FOV + (G.baseFov - HOME.FOV) * hk; } else if (G.state !== 'story') G.fov += (fovT - G.fov) * Math.min(1, dt * 3);
    if (Math.abs(camera.fov - G.fov) > 0.01) { camera.fov = G.fov; camera.updateProjectionMatrix(); }
    sky.position.copy(camera.position);
  }

  function updateVisuals(dt) {
    var mode = 'run', playing = G.state === 'playing' || G.state === 'paused' || G.state === 'ad';
    if (G.state === 'intro') mode = IN.t < 1.4 && !IN.rescue ? 'stand' : 'run';               // out of the opening scene he is already running: no pause in between
    else if (G.state === 'story') mode = SC.t < SH.G + 0.1 ? 'stand' : 'run';
    else if (G.state === 'dying' || G.state === 'over' || G.state === 'ad') mode = 'dead';
    else if (G.state === 'menu') mode = 'stand';
    else if (P.slideT > 0 && P.grounded) mode = 'slide';
    else if (!P.grounded) mode = 'jump';
    var t = CLK, R = runner.react;
    // cat reactions (smoothed so the cat pops and settles instead of snapping)
    R.meowT = Math.max(0, (R.meowT || 0) - dt); R.hurtT = Math.max(0, (R.hurtT || 0) - dt); R.glanceT = Math.max(0, (R.glanceT || 0) - dt);
    var chT = (G.state === 'playing' && (HV.active || (!P.grounded && P.y > 1.2))) ? 1 : 0, glT = R.glanceT > 0 ? 1 : 0;
    updateLove(dt);
    R.cheer += (chT - R.cheer) * Math.min(1, dt * 9); R.glance += (glT - R.glance) * Math.min(1, dt * 12);
    var jT = (mode === 'jump') ? 1 : 0, mT = R.meowT > 0 ? 1 : 0, hT = R.hurtT > 0 ? 1 : 0;
    R.jump += (jT - R.jump) * Math.min(1, dt * (jT ? 14 : 7)); R.meow += (mT - R.meow) * Math.min(1, dt * 12); R.hurt += (hT - R.hurt) * Math.min(1, dt * 10);
    runner.surf = HV.k; runner.lean = HV.pitch || 0; runner.bankIn = HV.bank || 0; runner.airK = (runner.airK || 0) + ((P.grounded ? 0 : 1) - (runner.airK || 0)) * Math.min(1, dt * 10);
    if (mode === 'jump') { var v0 = P.v0 || JUMP_V; runner.v0 = v0; runner.air = (v0 - P.vy) / (2 * v0); }
    else if (mode === 'run' && runner.wasMode === 'jump' && playing) runner.land = 1;
    if (runner.land > 0) runner.land = Math.max(0, runner.land - dt * 5.5);
    runner.slideU = 1 - Math.max(0, P.slideT) / SLIDE_T; runner.wasMode = mode;
    var cT = HV.k > 0.5 ? ((P.slideT > 0 && P.grounded) ? 1 : (!P.grounded ? 0.4 : 0) + 0.7 * (HV.sq || 0)) : 0;      // deep crouch for ducks, a tuck in the air, a bend on landing
    runner.crouch = (runner.crouch || 0) + (Math.min(1.2, cT) - (runner.crouch || 0)) * Math.min(1, dt * 14);
        Ent.animRunner(runner, t, mode, G.speed); Ent.animGear(runner, t, mode, G.danceT > 0);
    if (G.state === 'intro') { if (!IN.rescue) poseIntro(t); } else if (G.state === 'story') poseStory();
    if (G.gestT > 0) { G.gestT = Math.max(0, G.gestT - dt); if (G.state === 'playing' && mode === 'run') { poseGesture(t, Math.min(1, G.gestT * 4, (1.6 - G.gestT) * 5)); Ent.keepPose(runner); } else G.gestT = 0; }
    if (runner.stepped && G.state === 'playing' && P.grounded) {
      var fx = P.x + (runner._step % 2 ? 0.16 : -0.16), stg = world.stage();
      if (P.slideT <= 0 && HV.k < 0.3) Sfx.step(P.y < 0.2 && (stg === 3 || stg === 6 || stg === 12 || stg === 14 || stg === 17 || stg === 20));        // sand in the fields, at the pyramids, Luxor and Aswan
      dust.burst(fx, 0.08, 0.25, 0xcdbfa6, 2 + (G.speed > 24 ? 1 : 0), 1.1, 1.0);
    }
    if (G.state === 'playing' && P.slideT > 0 && P.grounded && Math.random() < 0.7) dust.burst(P.x, 0.08, -0.3, 0xcdbfa6, 1, 1.6, 0.8);
    var trail = runner.def && runner.def.trail;                                   // premium heroes leave their own coloured trail
    if (trail && G.state === 'playing' && Math.random() < 0.55) particles.burst(P.x + (Math.random() - 0.5) * 0.35, P.y + 0.12 + Math.random() * 0.5, 0.45, trail, 1, 0.5, 0.6);
    var G0 = G.ground || 0;
    runner.root.position.set(P.x, G0 + P.y + 0.3 * HV.k + 0.04 * HV.k + (HV.grp && HV.k > 0.02 ? Math.sin(CLK * 6.5) * 0.035 * HV.k : 0), 0);
    runner.root.rotation.z = (lx(P.lane) - P.x) * -0.12 + (HV.k > 0.02 ? (HV.bank || 0) * 0.8 * HV.k : 0);
    runner.root.rotation.y = (lx(P.lane) - P.x) * -0.18;
    runner.root.rotation.x = 0; if (G.state === 'playing' || G.state === 'paused') flipPose(runner.root);
    pedestal.visible = G.state === 'menu' && !!G.shop; homeShade.visible = G.state === 'menu' && !G.shop; homeUpdate(dt, t);
    if (G.state === 'menu') {
      var pk = 1, hm = 1 - G.shopK;                                                       // hm: 1 on the home stage, 0 in the shop
      if (!G.shop || G.danceT > 0) { var tgtSpin = Math.round(G.spin / (Math.PI * 2)) * Math.PI * 2; G.spin += (tgtSpin - G.spin) * Math.min(1, dt * 7); G.spinV = 0; }   // dance faces the camera
      else { G.spin += (0.45 + G.spinV) * dt; G.spinV *= Math.exp(-dt * 2.5); }
      pedestal.position.set(0, 0, 0); pedestal.scale.set(1, Math.max(0.01, pk), 1); pedestal.rotation.y = G.spin;
      runner.root.position.y = PED_H * pk; runner.root.position.x -= 0.2 * hm; runner.blob.visible = false;
      runner.root.rotation.y = runner.root.rotation.y * (1 - pk) + (G.spin + Math.PI + Math.sin(t * 0.8) * 0.14 * hm) * pk;   // start facing the camera
      G.danceT = Math.max(0, G.danceT - dt);
      if (G.danceT > 0) runner.root.rotation.y += poseDance(G.danceId, DANCE_LEN - G.danceT, Math.min(1, G.danceT * 4, (DANCE_LEN - G.danceT) * 6)) * pk;
      else { runner.torso.rotation.z = 0; runner.rig.position.x = 0; runner.rig.rotation.z = 0; }
      var beat = G.danceT > 0 ? Math.pow(Math.max(0, Math.cos((DANCE_LEN - G.danceT) * Math.PI * 2 * 2.2)), 4) : 0;
      if (hm > 0.5) shopGlow.material.color.setHex(0xffc83d);
      shopGlow.material.opacity = (0.16 + Math.sin(t * 3) * 0.05 + beat * 0.2) * pk;
      if (G.danceT > 0) {                // confetti and sparkles in the hero's colours on the beat
        var dd = runnerById(G.danceId), bi = Math.floor((DANCE_LEN - G.danceT) / 0.45);
        if (bi !== G.danceBeat) { G.danceBeat = bi; var cols = [dd.trail || dd.topDk, dd.top, dd.shoe, 0xffffff];
          for (var cf = 0; cf < 4; cf++) particles.burst((Math.random() - 0.5) * 1.6, PED_H + 1.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.0, cols[cf], 3, 2.2, 1.5); }
      } else if (G.shop && runnerById(prev.runner).rarity !== 'common' && shopTab !== 'cats' && Math.random() < 0.08) {
        var pd = runnerById(prev.runner); particles.burst((Math.random() - 0.5) * 1.4, PED_H + 0.3 + Math.random() * 2, (Math.random() - 0.5) * 0.8, pd.trail || pd.topDk, 1, 0.4, 0.8);
      }
      G.waveT = Math.max(0, G.waveT - dt); G.stretchT = Math.max(0, G.stretchT - dt);
      if (G.waveT > 0) {                        // wave with the right arm
        var wv = Math.min(1, G.waveT * 3, (1.8 - G.waveT) * 6), S1 = runner.shoulders[1], E1 = runner.elbows[1];
        S1.rotation.x = S1.rotation.x * (1 - wv) + 2.75 * wv; S1.rotation.z = S1.rotation.z * (1 - wv) + (0.55 + Math.sin(t * 13) * 0.3) * wv;
        E1.rotation.x = E1.rotation.x * (1 - wv) + (0.5 + Math.sin(t * 13 + 1) * 0.35) * wv;
        runner.head.rotation.z = Math.sin(t * 6) * 0.08 * wv;
      } else if (G.danceT <= 0) runner.head.rotation.z = 0;
      homePose(G.danceT > 0 ? 0 : hm, NEWYEAR ? 0 : G.waveT > 0 ? 1 - wv : 1, t);
      if (NEWYEAR) holdBoard(hm);
      var stv = G.stretchT > 0 ? Math.sin((1.4 - G.stretchT) / 1.4 * Math.PI) : 0;   // the cat stretches up out of the carrier
      runner.cat.scale.set(0.86 * (1 - stv * 0.06), 0.86 * (1 + stv * 0.22), 0.86);
    } else { if (runner.cat.scale.y !== 0.86) runner.cat.scale.setScalar(0.86); G.danceT = 0; runner.torso.rotation.z = 0; runner.rig.position.x = 0; runner.rig.rotation.z = 0; runner.elbows[0].rotation.z = runner.hips[0].rotation.z = runner.hips[1].rotation.z = 0; }
    if (G.state === 'intro') runner.root.rotation.set(0, IN.spin ? Math.PI * (1 - smooth01((IN.t - IN.t0) / 0.32)) : 0, 0);
    else if (G.state === 'story') { runner.root.rotation.set(0, SC.yaw, 0); runner.root.position.z = SC.z; }
    // blink while invulnerable
    runner.root.visible = !(P.invuln > 0 && G.state === 'playing' && Math.floor(t * 14) % 2 === 0);
    runner.blob.position.set(P.x, 0.03 + G0, G.state === 'story' ? SC.z : 0); var bs = Math.max(0.4, 1 - P.y * 0.18); runner.blob.scale.set(bs, bs, bs); runner.blob.material.opacity = 1.7 * 0.35 * bs;
    runner.blob.visible = runner.root.visible || G.state !== 'playing';
    if (G.shockT > 0) { G.shockT -= dt; var sk2 = 1 - G.shockT / 0.7; shockRing.visible = true; shockRing.position.set(P.x, 0.5, 0); shockRing.scale.setScalar(1 + sk2 * 22 * meowReach() * (perk('meowWide') ? 1.5 : 1)); shockRing.material.opacity = 0.85 * (1 - sk2); } else shockRing.visible = false;
    // power-up visuals: shield bubble, magnet ring and a coloured glowing aura for every active power-up
    runner.shield.visible = P.shield; if (P.shield) { var sp = 1 + Math.sin(t * 6) * 0.04; runner.shield.scale.set(sp, sp, sp); runner.shield.material.opacity = 0.18 + Math.sin(t * 4) * 0.05; }
    runner.ring.visible = P.magnet > 0;
    if (P.magnet > 0) { runner.ring.scale.setScalar(1 + (t * 1.2 % 1) * 0.2); runner.ring.material.opacity = 0.8 - (t * 1.2 % 1) * 0.7; }
    var act = [];
    if (P.magnet > 0) act.push(Ent.POWER_COL.magnet); if (P.sneakers > 0) act.push(Ent.POWER_COL.sneakers); if (P.shield) act.push(Ent.POWER_COL.shield); if (P.dbl > 0) act.push(Ent.POWER_COL.double);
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
      runner.groundGlow.position.set(P.x, 0.05 + G0, 0); var gs = (1 + Math.sin(t * 5) * 0.1) * Math.max(0.5, 1 - P.y * 0.15); runner.groundGlow.scale.set(gs, gs, gs);
    }
    var hi = P.sneakers > 0; runner.shoeMat.color.setHex(hi ? 0x6fd0ff : (runner.shoeBase || 0xff4d5a)); runner.shoeMat.emissive.setHex(hi ? 0x1c6aa8 : (runner.shoeGlow || 0x000000));
    if (hi && playing && Math.random() < 0.6) particles.burst(P.x + (Math.random() - 0.5) * 0.4, P.y + 0.1, 0.25, 0x5fc8ff, 1, 1.5, 0.5);
    if (P.magnet > 0 && playing && Math.random() < 0.3) particles.burst(P.x + (Math.random() - 0.5) * 2, P.y + 0.9 + (Math.random() - 0.5) * 2, 0, 0xff7aa8, 1, 0.5, 0.2);
    if (P.shield && playing && Math.random() < 0.15) particles.burst(P.x + (Math.random() - 0.5) * 2, P.y + 0.4 + Math.random() * 1.6, 0, 0x4de3d1, 1, 0.4, 0.4);

    // dogs
    var dogActive = (G.state === 'intro' || G.state === 'playing' || G.state === 'dying' || G.state === 'over' || G.state === 'paused' || G.state === 'ad');
    var closeNow = G.dogTimer > 0, lungeK = (closeNow && G.state === 'playing') ? Math.pow(Math.max(0, Math.sin(t * 4.2)), 3) : 0, tz = closeNow ? (G.state === 'dying' || G.state === 'over' ? 0.15 : (camera.aspect < 1 ? 2.9 : 1.9) - lungeK * 0.9) : 16;
    if (G.state !== 'intro') G.dogZ += (tz - G.dogZ) * Math.min(1, dt * (closeNow ? 5 : 1.6));
    var dIsl = P.lane !== 0 && obstacles.some(function (o) { return o.hit.isl && o.mesh.position.z + o.hit.halfD > -1 && o.mesh.position.z - o.hit.halfD < G.dogZ + 2; });
    dogs.forEach(function (d, i) {
      d.root.visible = dogActive && G.dogZ < 13;
      var caught = G.state === 'dying' || G.state === 'over';
      var dx = caught ? P.x + (i ? 0.62 : -0.62) : P.x * 0.7 + (i ? 0.95 : -0.95) * (G.state === 'intro' ? 1.0 + 0.5 * (1 - smooth01((IN.t - 1.4) / 0.6)) : 1);
      if (dIsl && Math.abs(dx) < 1.35 || dIsl && dx * P.x < 0) dx = P.x < 0 ? -1.35 : 1.35;                              // beside the planted island both dogs keep to his side of it
      d.root.position.x += (dx - d.root.position.x) * Math.min(1, dt * 6);
      d.root.position.z = G.dogZ + (i ? (caught ? 0.45 : 0.7) : 0);
      d.bite = caught ? 1 : 0;
      d.root.position.y = (caught ? Math.abs(Math.sin(t * 9 + i * 1.9)) * 0.14 : 0) + (FEAT.length ? gh(d.root.position.z) : 0);
      if (d.barkT > 0) d.barkT -= dt;
      var bTarget = (d.barkT > 0 || G.state === 'dying' || G.state === 'over') ? 1 : 0;
      d.bark += (bTarget - d.bark) * Math.min(1, dt * (bTarget ? 22 : 8));
      d.lunge = lungeK * (i ? 0.7 : 1);
      Ent.animDog(d, (G.state === 'intro' && IN.t < 1.4 && !IN.rescue) ? t * 0.3 : t, i);   // slow sneaking gait in the intro
    });
    if (G.state === 'playing' && closeNow) {
      G.barkT -= dt;
      if (G.barkT <= 0) { G.barkT = 0.75 + Math.random() * 0.4; Sfx.barkOne(); if (Math.random() < 0.4) Sfx.growl(); G.bubbleT = 0.45; G.barkDog = 1 - (G.barkDog || 0); dogs[G.barkDog].barkT = 0.4; }
    }
    [[sayBoy, -0.7, 2.7], [sayCat, 0.75, 2.45]].forEach(function (b) {
      var o = b[0]; if (o.t > 0) { o.t -= dt; var u = 1 - o.t / o.life; o.sprite.visible = true; o.sprite.position.set(P.x + b[1], b[2] + u * 0.5, 0.4);
        if (o === sayCat && SAFE.t >= 0) o.sprite.position.set(SAFE.cat.position.x - Math.sign(SAFE.cat.position.x) * 0.6, SAFE.cat.position.y + 1.0 + u * 0.4, SAFE.cat.position.z); var sc = 0.85 + Math.min(0.3, u * 2.2); o.sprite.scale.set(2.6 * sc, 1.14 * sc, 1); } else o.sprite.visible = false;
    });
    if (G.bubbleT > 0) { G.bubbleT -= dt; bubble.visible = true; var bd = dogs[G.barkDog = (G.barkDog || 0)]; bubble.position.set(bd.root.position.x + (G.barkDog ? 0.9 : -0.9), 2.0 + (0.45 - G.bubbleT) * 0.8, bd.root.position.z); var bs2 = 0.8 + Math.min(0.3, (0.45 - G.bubbleT) * 2); bubble.scale.set(1.5 * bs2, 0.75 * bs2, 1); } else bubble.visible = false;
  }

  function updateHud() {
    setText('score', String(Math.floor(G.score)));
    setText('mult', 'x' + (Math.round(sm() * 10) / 10));
    var wk = false;
    setText('whisk', wk ? 'WHISKER x' + G.whisk + (coinMul() > 1 ? '  COINS x' + coinMul() : '') : '');
    setStyle($('whisk'), 'whisk', 'opacity', wk ? String(Math.round(Math.min(1, G.whiskT / 1.2) * 50) / 50) : '0');
    setText('coinCount', String(G.runCoins));
    var nl = String(Math.floor(G.score)).length, cl = String(G.runCoins).length;               // long scores shrink a little instead of running into the coin box
    if (nl !== hudCache.nl || cl !== hudCache.cl) { hudCache.nl = nl; hudCache.cl = cl; $('score').style.setProperty('--n', nl); $('hud').style.setProperty('--c', cl); }
    $('letters').classList.toggle('hidden', G.state !== 'playing' && G.state !== 'paused');
    var sb = $('scooterBar'); sb.classList.toggle('hidden', !HV.active);
    if (HV.active) barW(sb, 'sb', HV.t / HV.max);
    setText('scChip', HV.active ? '' : (HV.charges > 0 ? '\uD83D\uDEF4 \u00D7' + HV.charges : ''));
    var m = $('pw-magnet'), s = $('pw-sneakers'), sh = $('pw-shield'), dbEl = $('pw-dbl');
    dbEl.classList.toggle('on', P.dbl > 0); if (P.dbl > 0) barW(dbEl, 'db', P.dbl / P.dblMax);
    m.classList.toggle('on', P.magnet > 0); s.classList.toggle('on', P.sneakers > 0); sh.classList.toggle('on', P.shield);
    if (P.magnet > 0) barW(m, 'mg', P.magnet / P.magnetMax);
    if (P.sneakers > 0) barW(s, 'sn', P.sneakers / P.sneakersMax);
    if (P.shield) barW(sh, 'sh', P.shieldT / P.shieldMax);
   
    if (missionDirty && G.state === 'paused') { missionDirty = false; refreshMissionUI(); }   // lists are only on screen when paused (pause/menu open re-render them anyway)
    if (G.state === 'playing') missionEvent('score', Math.floor(G.score));
    setStyle($('speedfx'), 'speedfx', 'opacity', '0');
  }

  /* ---------- main loop ---------- */
  function resize() {
    HOME.frame = null;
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

  /* one clock for everything that moves: the hero's legs used to follow the real time and the street the picture time, so a picture that came a little late put them out of step */
  function step(dt) {
    CLK += dt; Ent.clock = CLK;
    var menuSpeed = 0;
    if (G.state !== 'playing' && Sfx._moto) Sfx.motoLoop(0, 0, 1);
    if (G.state === 'playing') updatePlaying(dt);
    else if (G.state === 'intro') updateIntro(dt);
    else if (G.state === 'story') updateStory(dt);
    else if (G.state === 'dying') {
      G.deadT += dt; G.speed = Math.max(0, G.speed - 40 * dt); P.x += (lx(P.lane) - P.x) * Math.min(1, dt * 10);
      if (G.carHit > 0) { G.carHit = Math.max(0, G.carHit - dt); P.y = Math.sin((1 - G.carHit / 0.45) * Math.PI) * 0.55; } else P.y = 0;   // knocked up and back by the car
      updateCaught(dt); updateSafeCat(dt, CLK);
      if (G.deadT > 2.8) afterCaught();
    } else if (G.state === 'menu') G.speed = G.shop ? Math.max(0, G.speed - 30 * dt) : menuSpeed;
    else if (G.state === 'paused' || G.state === 'ad' || G.state === 'over') { if (G.state === 'paused' && G.cdT > 0) tickCountdown(dt); G.speed = 0; if (G.state === 'over') updateSafeCat(dt, CLK); }
    if (G.state === 'menu') { G.t += dt; }
    var ws = (G.state === 'playing' || G.state === 'intro' || G.state === 'menu' || G.state === 'dying') ? G.speed : 0;
    if (!world) { particles.update(dt, 0); updateVisuals(dt); updateHeroSay(dt); layoutCamera(dt); return; }      // only the start screen exists yet
    updateWeather(dt); updateAtmosphere(dt);
    world.update(dt, ws); groundLife(dt, ws);
    world.updateLife(dt, CLK, G.state === 'playing' && G.speed > 10, G.dogTimer > 0);
    Ent.updateFx(CLK, obstacles);
    Ent.updateDrivers(CLK, obstacles, P.x);
    Ent.updateVehicles(CLK, (G.state === 'paused' || G.state === 'ad') ? 0 : dt * (TUT.on ? TUT.fz : 1), obstacles, Math.max(0, Math.min(1, atmN)));
    if (G.state === 'menu') G.dogTimer = 0;
    particles.update(dt, G.shopK > 0.5 ? 0 : ws); dust.update(dt, ws); spray.update(dt, ws);
    lines.update(dt, G.speed, 0);      // no streaks over the street: they tired the eyes
    updateVisuals(dt);
    updateHeroSay(dt);
    layoutCamera(dt);
    if (G.state === 'playing' || G.state === 'paused') updateHud();
  }
  var last = performance.now();
  function prebuildStep() {                                          // build the next street event / vehicle variant and send it to the GPU
        Ent.freeCopies(upDone, function (t) { renderer.initTexture(t); });      // let go of copies while the rest is still being built: the loading minute is when an iPhone runs short
        var pm = null; if (G.wedBuilt) try { pm = Ent.prebuildNext(); if (pm) { renderer.compile(pm, camera, scene); upTex(pm); preUpload(pm); } } catch (e) { pm = null; }
        if (!pm && !G.wedBuilt) { var ws2 = wedPool['1'].length ? '-1' : '1', wr = Ent.createWedding(+ws2); wedPool[ws2].push(wr); if (ws2 === '-1') G.wedBuilt = true; try { renderer.compile(wr, camera, scene); upTex(wr); preUpload(wr); } catch (e) {} }          // the two weddings (the heaviest) are built first, so the first one never hitches a run
        else if (!pm) {                                                                // then send the remaining textures (wall colours, vehicle decals...) to the GPU, a few per tick
          if (!G.linesUp) { G.linesUp = true; var lv = [lines.obj, rain, splash], lw = lv.map(function (o) { return o.visible; }); lv.forEach(function (o) { o.visible = true; }); try { tinyDraw(); } finally { lv.forEach(function (o, i) { o.visible = lw[i]; }); } }      // speed streaks and rain are line drawings: draw them once now, not first in the middle of a run
          var sent = 0, all = Ent.allTex;
          for (var ti = G.texI || 0; ti < all.length && sent < 4; ti++) { var tx = all[ti]; if (!upDone.has(tx)) { upDone.add(tx); try { renderer.initTexture(tx); } catch (e) {} sent++; } }
          G.texI = ti; if (ti >= all.length) { var lt = Ent.lateModels.shift(); if (lt) preUpload(lt); else G.prebuilt = true; }          // last: the stadium's stands and fans (25 MB), which used to be sent while he was running past them
        }
  }
  /* ---------- the run is never lost ----------
     A phone can take the graphics chip away from a page in the middle of a run (or stop drawing it): the picture then stands still. Once a second the run leaves a note of where it is;
     when the picture stopped by itself the page is loaded again and the run opens, paused, at the same place. Nothing is sent anywhere: the note stays on the phone. */
  var RUNKEY = 'catdash.run', GUARD = { n: 0, last: performance.now(), err: '', lost: false, stuck: false, longest: 0, at: 0, d: -1, dT: 0 };
  try { GUARD.saved = JSON.parse(localStorage.getItem(RUNKEY)); } catch (e) {}
  function guardNote(m) { GUARD.n++; if (GUARD.err.length < 260) GUARD.err += (GUARD.err ? ' | ' : '') + String(m).slice(0, 200); }
  function runNote(st) {
    if (G.trial || TUT.on || G.dist < 60) return;
    try { localStorage.setItem(RUNKEY, JSON.stringify({ t: Date.now(), st: st, d: Math.round(G.dist), s: Math.floor(G.score), c: G.runCoins, b: G.bankedCoins, j: G.runJumps, l: G.letterGot, h: HV.charges, m: G.meow, sp: G.speed, rv: G.revived, ck: G.clockT, k: G.slowAt, hit: G.hits, stu: G.stumbles, r: curRunner(), n: (GUARD.back || 0),
      why: [GUARD.lost ? 'GPU' : '', GUARD.raf ? 'RAF' + GUARD.raf : '', GUARD.still ? 'STILL' : '', 'e' + GUARD.n, 'ms' + Math.round((G.ft || 0) * 1000), 'max' + Math.round(GUARD.longest), 'px' + (G.pr || 0).toFixed(1), Sfx.ctx ? Sfx.ctx.state : 'noaudio', GUARD.err].join(' ') })); } catch (e) {}
  }
  function runForget() { try { localStorage.removeItem(RUNKEY); } catch (e) {} }
  function guardReload() {
    if (GUARD.going || document.hidden) return; GUARD.going = true;
    if (G.state === 'playing' || G.state === 'paused') runNote('stuck');
    if ((GUARD.back || 0) < 3) location.reload();                                  // never round in circles
  }
  canvas.addEventListener('webglcontextlost', function () {
    GUARD.lost = true; if (G.state === 'playing') { runNote('stuck'); pause(); }
    setTimeout(function () { if (GUARD.lost) guardReload(); }, 1500);
  });
  setInterval(function () {
    if (document.hidden || G.manual) { GUARD.last = performance.now(); return; }
    var idle = performance.now() - GUARD.last;
    if (GUARD.lost) { guardReload(); return; }
    if (idle > 3000) { GUARD.raf = (GUARD.raf || 0) + 1; cancelAnimationFrame(GUARD.id); GUARD.id = requestAnimationFrame(frame); if (GUARD.raf > 3) guardReload(); }       // the phone stopped asking for pictures: ask again
    if (G.state !== 'playing') { GUARD.d = -1; return; }
    if (G.dist === GUARD.d && !TUT.on) { if (++GUARD.dT > 4) { GUARD.still = true; guardReload(); } } else { GUARD.dT = 0; GUARD.raf = idle > 3000 ? GUARD.raf : 0; }
    GUARD.d = G.dist; runNote('playing');
  }, 1000);
  function runBack() {                                                            // after such a reload: the same run, paused, one tap to go on
    var r = GUARD.saved; GUARD.saved = null;
    runForget(); if (!r || typeof r !== 'object' || !(r.d > 0) || G.state !== 'menu' || !save.ageDone || !save.nick) return;
    if (r.st === 'paused' || !(Date.now() - r.t < 600000) || r.r !== curRunner()) return;
    callsReset(); evReset(); winPreload(); Sfx.voicesFor(curRunner(), true); Sfx.loadChants('sfx'); resetRun(); beginPlaying(true);
    G.dist = r.d; G.score = +r.s || 0; G.runCoins = Math.max(0, r.c | 0); G.bankedCoins = Math.min(G.runCoins, Math.max(0, r.b | 0)); G.runJumps = r.j | 0; G.meow = r.m == null ? G.meow : r.m; HV.charges = r.h | 0; G.revived = !!r.rv; G.clockT = +r.ck || 0; G.slowAt = r.k || 0; G.hits = r.hit | 0; G.stumbles = r.stu | 0; G.speed = Math.max(14, Math.min(24, +r.sp || 14));
    if (Array.isArray(r.l) && r.l.length === 4) { G.letterGot = r.l.map(Boolean); refreshLetters(); }
    ['nextPower', 'nextEvent', 'nextCrate', 'nextWed', 'nextBaker', 'nextRoad', 'nextMoto', 'nextIsl', 'nextFeat', 'nextLetter'].forEach(function (k) { G[k] = r.d + (G[k] || 100); });
    G.scSpawn = {}; world.setStage(idAt(Math.floor((G.dist + 130) / STAGE_LEN)), true); GUARD.back = (r.n | 0) + 1; P.invuln = 3;
    $('hud').classList.remove('hidden'); pause();
    var bx = $('runBack'); if (bx) { bx.querySelector('b').textContent = L('رجّعناك لمكانك! كمّل من هنا', 'You are back where you were!'); bx.lastElementChild.textContent = /^cat-dash-beta\./.test(location.hostname) ? '' : 'm' + r.d + ' ' + r.st + ' ' + String(r.why || '').slice(0, 420); bx.classList.remove('hidden'); }
  }
  (function wait() { if (document.getElementById('splash') || !STREET.ready || !G.prebuilt && performance.now() < 30000) setTimeout(wait, 400); else runBack(); })();
  canvas.addEventListener('webglcontextrestored', function () { GUARD.lost = false; if (Ent.freed) { GUARD.lost = true; guardReload(); } });      // the phone took the graphics chip away and gave it back: load everything again
  window.__gameBusy = true;
  function frame(now) {
    GUARD.id = requestAnimationFrame(frame);
    var pn = performance.now(); if (G.state === 'playing') GUARD.longest = Math.max(GUARD.longest, pn - GUARD.last); GUARD.last = pn;
    var raw = (now - last) / 1000; last = now;
    /* phones report the time of a picture a little early or late (Safari only in whole milliseconds): even that out, so the street glides instead of trembling. Really missed pictures are not touched. */
    var dt = Math.min(0.05, raw), sm = G.sm || (G.sm = { a: raw, debt: 0, off: 0 });
    if (raw > 0 && Math.abs(raw - sm.a) < sm.a * 0.35) { sm.off = 0; sm.a += (raw - sm.a) * 0.06; sm.debt += raw; dt = Math.min(0.05, sm.a + (sm.debt - sm.a) * 0.08); sm.debt -= dt; }
    else if (++sm.off > 8) { sm.a = Math.max(0.004, Math.min(0.05, raw)); sm.debt = 0; sm.off = 0; }
    if (!G.manual) {
      if (G.pbSkip) G.pbSkip = false;                                   // the frame after a background pre-build is not a sign of a slow phone
      else G.ft = (G.ft || 0.016) * 0.92 + Math.min(raw, 0.1) * 0.08;
      if (G.pbSkip || raw > 0.25) G.pbSkip = false;                     // the frame after a background pre-build, or after coming back to the game, says nothing about the phone
      else { G.adT = (G.adT || 0) + raw; G.qN = (G.qN || 0) + 1; }
      /* Only the run itself is judged. While the menu is still building the street the phone is busy with that, a softer picture does not help, and the rule used to
         conclude "useless here" and lock itself for a minute and a half: the whole run then stayed at full sharpness and crawled on a mid-range phone. */
      if (G.state !== 'playing') { G.adT = G.qN = 0; if (G.q && G.q.trial) { G.q.trial = 0; G.q.slow = 0; } }
      if (G.adT > 1.2) {
        /* Sharpness is only given up when giving it up really makes the game faster. When the pace drops, one lower setting is tried and timed:
           no clear gain (battery saver holding 30 pictures a second, a phone busy with something else) -> the full sharpness comes straight back.
           A lower setting that did help is not for ever either: every so often the sharper one is tried again and kept if the pace holds. */
        var qms = G.adT / G.qN, Q = G.q || (G.q = { trial: 0, ms: 0, from: 0, wait: 0, bad: 0, upW: 15, up: 0, slow: 0 }), full = G.prMax, lv = [full, full * 0.86, full * 0.72, full * 0.55, full * 0.42, full * 0.33].map(function (v, i) { return i ? Math.min(full, Math.max(0.65, v)) : v; }), need = [0, 0.0205, 0.0205, 0.029, 0.034, 0.042];
        var setPr = function (v) { G.pr = v; renderer.setPixelRatio(v); renderer.setSize(window.innerWidth, window.innerHeight, false); };
        var at = 0; while (at < 5 && G.pr < lv[at] - 0.01) at++;
        Q.wait -= G.adT; Q.up -= G.adT; G.adT = 0; G.qN = 0;
        if (Q.trial) {
          if (Q.trial === 1) {                                                                          // went lower: was it worth it?
            if (qms <= 0.0178 || qms <= Q.ms * 0.9) { Q.up = Q.upW; Q.bad = 0; Q.trial = 0; }
            else if (at - Q.from < 3 && at < 5 && qms > need[at + 1] && lv[at + 1] < G.pr - 0.02) setPr(lv[at + 1]);         // not yet: one more notch before giving up
            else { setPr(lv[Q.from]); Q.bad = Q.ms; Q.wait = Q.pause = Math.min(300, (Q.pause || 30) * 2); Q.trial = 0; }
          }
          else { if (qms > 0.0188 && qms > Q.ms * 1.08) { setPr(lv[Q.from]); Q.no = true; Q.upW = Math.min(180, Q.upW * 2); Q.up = Q.upW; }                                                     // went sharper: did it hold?
            else Q.up = 5; Q.trial = 0; }
          Q.slow = 0;
        } else if (at < 5 && qms > need[at + 1] && lv[at + 1] < G.pr - 0.02) {
          if (++Q.slow >= 2 && Q.wait <= 0) { Q.trial = 1; Q.ms = qms; Q.from = at; setPr(lv[at + 1]); }                                                       // two slow readings in a row, not one hiccup
        } else { Q.slow = 0; if (at > 0 && Q.up <= 0 && !(Q.no && G.state === 'playing')) { Q.trial = 2; Q.ms = qms; Q.from = at; setPr(lv[at - 1]); } }
      }
      try { step(dt); } catch (e) { guardNote((e && (e.message + ' @' + String(e.stack || '').split('\n').slice(0, 3).join(' ').replace(/https?:\/\/[^\/]+\//g, ''))) || e); }      // one bad moment must not stop the whole game
      if (!G.prebuilt && (STREET.ready || HOME.splash)) {
        if (!world) { } else if (HOME.splash && document.getElementById('splash')) {                       // the loading scene is still up (it moves on its own): build as much as possible behind it, so the screens after it never hitch
          var bt0 = performance.now(); G.pbSkip = true; while (!G.prebuilt && performance.now() - bt0 < 90) prebuildStep();
          if (!G.prebuilt && performance.now() - HOME.t0 < (window.__spQuick ? 250 : 1600)) return;
        } else if ((G.state === 'menu' || G.state === 'intro' || G.state === 'over') && (G.pbT = (G.pbT || 0) + raw) > 0.12) { G.pbT = 0; G.pbSkip = true; prebuildStep(); }
      }
      if (G.prebuilt && (G.fcT = (G.fcT || 0) - raw) < 0) G.fcT = Ent.freeCopies(upDone, function (t) { renderer.initTexture(t); }) ? 0.05 : 3;      // let go of copies the graphics chip already has
      if (HOME.splash && (G.prebuilt || performance.now() - HOME.t0 > (window.__spQuick ? 250 : 1600)) && ++HOME.drawn > (window.__spQuick ? 2 : 6)) { HOME.splash = false; window.__gameBusy = false; (function rest() { if (!STREET.ready && performance.now() - HOME.t0 < 90000) { setTimeout(rest, 1000); return; } setTimeout(function () { Sfx.loadVoices('sfx', 2); HeroBody.loadAll(Ent.RUNNERS.map(function (r) { return r.id; })); }, 1800); })(); }      // a few finished frames first, then the loading scene may leave
    }
    sky.material.uniforms.time.value += dt;
    try { drawFrame(); GUARD.bad = 0; } catch (e) {                          // a picture that cannot be drawn: if that goes on, load again at the same place instead of standing still
      GUARD.bad = (GUARD.bad || 0) + 1; if (GUARD.bad < 3) guardNote('DRAW ' + (e && e.message)); if (GUARD.bad > 40 && !G.manual) guardReload();
    }
  }

  /* send a freshly built model's vertex buffers to the GPU now (one 1x1-pixel draw while the menu idles) instead of on the frame it first
     shows up mid-run: a herd of sheep and a camel used to arrive with a visible stutter */
  var _pv = new T.Vector4(), _pd = new T.Vector3();
  function preUpload(pm) {
    var p0 = pm.position.clone(), q0 = pm.quaternion.clone();
    camera.getWorldDirection(_pd); pm.position.copy(camera.position).addScaledVector(_pd, 12); scene.add(pm); pm.updateMatrixWorld(true);
    var fc = []; pm.traverse(function (o) { if (o.isMesh && o.frustumCulled) { if (!o.boundingSphere && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); fc.push(o); o.frustumCulled = false; } });      // long models (the planted island) reach behind the camera: send every part to the GPU, not only the visible ones
    try { tinyDraw(); } finally { fc.forEach(function (o) { o.frustumCulled = true; }); scene.remove(pm); pm.position.copy(p0); pm.quaternion.copy(q0); pm.updateMatrixWorld(true); }
  }
  /* compile every shader up front (hidden storm, scooter, night and effect materials too), so nothing stalls the first time it shows up mid-run */
  var upDone = new Set();
  Ent.sendTex = function (t) { if (upDone.has(t)) return; upDone.add(t); try { renderer.initTexture(t); } catch (e) {} };      // a picture made ahead of its place goes to the graphics chip in its own quiet frame
  function upTex(root) {
    root.traverse(function (o) {
      if (!o.material) return;
      [].concat(o.material).forEach(function (m) {
        ['map', 'emissiveMap', 'bumpMap', 'normalMap', 'alphaMap', 'roughnessMap'].forEach(function (k) {
          var t = m[k]; if (!t || upDone.has(t) || !t.image) return; upDone.add(t);
          try { renderer.initTexture(t); } catch (e) {}
        });
      });
    });
  }
  function* warmShaders() {
    try {
      if (!WX.bolt) makeBolt(); buildStory();
      var hid = [];
      var tmp = [], jobs = [];
      ['crate', 'barrier', 'sign', 'laundry', 'cart', 'van', 'taxi', 'ambu', 'cop', 'tuktuk', 'truck', 'ambulance', 'fire', 'accident', 'karo', 'buffalo', 'tractor', 'hay', 'balls', 'train', 'loco', 'ramp', 'crossing', 'bags', 'licorice', 'sugarcane', 'pothole', 'zaffa', 'moto', 'island', 'boatcar', 'horse', 'camelw'].forEach(function (k, i) {   // obstacles are built lazily: compile one of each now, not mid-run
        jobs.push(function () { try { var o = Ent.createObstacle(k); o.mesh.position.set(0, 0, -30 - i * 8); scene.add(o.mesh); tmp.push(o.mesh); } catch (e) {} });
      });
      for (var jb = 0; jb < jobs.length; jb++) { yield; jobs[jb](); }
      yield;
      ['hover', 'magnet', 'sneakers', 'double', 'shield', 'tuna'].forEach(function (k, i) { try { var g = k === 'tuna' ? Ent.createTuna() : Ent.createPower(k).root; g.position.set(0, 1, -20 - i * 3); scene.add(g); tmp.push(g); } catch (e) {} });      // gifts too: the first scooter (140 m into every run) used to stop the picture for a moment
      ['bridge', 'tunnel'].forEach(function (k, i) { try { var f = Ent.createStructure(k); f.mesh.position.set(0, 0, -20 - i * 110); scene.add(f.mesh); tmp.push(f.mesh); } catch (e) {} });
      Object.keys(Ent.fieldMats || {}).forEach(function (k) { var q = new T.Mesh(new T.PlaneGeometry(1, 1), Ent.fieldMats[k]); scene.add(q); tmp.push(q); });      // fields, sand and both seas
      scene.traverse(function (o) { if (!o.visible) { hid.push(o); o.visible = true; } });
      renderer.compile(scene, camera);
      for (var i = 0; i < hid.length; i++) hid[i].visible = false;
      var all = []; scene.traverse(function (o) { if (o.material) all.push(o); });
      for (var j = 0; j < tmp.length; j++) scene.remove(tmp[j]);
      for (var u = 0; u < all.length; u++) { if (u % 8 === 0) yield; upTex({ traverse: function (fn) { fn(all[u]); } }); }      // upload every texture now, so none is first sent to the GPU mid-run
    } catch (e) {}
  }
  await nap(92);
  goMenu(); applyLang(); if (!save.ageDone || !save.nick) showAgeGate();
  ['touchend', 'pointerup', 'click'].forEach(function (n) { document.addEventListener(n, function () { Voice.unlock(); Sfx.init(); Sfx.resume(); if (!Music.on) menuMusic(); }, { capture: true, passive: true }); });
  Voice.init();
  applySound();
  Sfx.preload('sfx/sounds.mp3', 4); Sfx.loadMoves('sfx/moves.mp3'); Sfx.loadCats('sfx'); Sfx._vHero = curRunner(); Sfx.loadVoices('sfx', 0); Sfx.loadScene('sfx');
  GUARD.id = requestAnimationFrame(frame);

  /* test hook, only on the developer's own computer: on the live site nobody can reach the coins, the save or the game state through it */
  if (location.hostname === 'localhost') window.__cd = {
    scene: scene, camera: camera, renderer: renderer, world: world,
    G: G, P: P, SC: SC, runner: runner, save: save, act: act, step: step, startRun: startRun, goMenu: goMenu,
    obstacles: function () { return obstacles; }, pickups: function () { return pickups; },
    spawnEvent: function () { G.nextEvent = 0; return spawnEvent(SPAWN_Z); }, keepDistance: keepDistance, laneClear: laneClear,
    stepN: function (n, dt) { for (var i = 0; i < n; i++) step(dt || 1 / 60); drawFrame(); },
    render: function () { renderer.render(scene, camera); },
    spawn: function (type, lane, z) { return addObs(type, lane, z); }, drive: function (type, lane, z, v) { return drive(type, lane, z, v); }, buffalo: function (l, z) { return buffalo(l, z); }, stageTick: stageTick, patterns: PATTERNS, feature: function (z) { return feature(z); }, FEAT: FEAT, gh: gh,
    coin: function (lane, y, z) { return newPickup('coin', lx(lane), y, z); },
    power: function (k, lane, z) { return newPickup(k, lx(lane), 1.1, z); },
    wedding: function (side, z) { return spawnWedding(side, z); }, BKR: BKR, putRoad: putRoad, ROADS: ROADS, moto: moto, WX: WX, strike: strike, herd: function (z) { return herd(z); }, crossing: function (z) { return crossing(z); }, xings: function () { return xings; }, startStorm: startStorm, obstaclesRef: function () { return obstacles; }, catLove: catLove, petCat: petCat, catHit: catHit, HEARTS: HEARTS, skipIntro: skipIntro, IN: IN, HV: HV, TUT: TUT, summon: summonScooter, showRecord: showRecord, openLegal: openLegal, applyLang: applyLang,  SAFE: SAFE, info: renderer.info, clear: clearEntities, gameOver: gameOver, showOver: showOver
  };
  window.__gameUp = true;                       // the whole game has started (splash.js watches for this)
})().catch(function (e) { window.__gameFail = String(e && e.message || e); console.error(e); });
