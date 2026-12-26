/* Cat Dash - entities.js : every mesh / texture is built procedurally (no external assets). */
(function (global) {
  'use strict';
  var T = THREE;
  var Ent = { allTex: [] };

  /* ---------- helpers ---------- */
  var geoCache = {}, matCache = {};
  function boxG(w, h, d) { var k = 'b' + w + ',' + h + ',' + d; return geoCache[k] || (geoCache[k] = new T.BoxGeometry(w, h, d)); }
  var LOWP = false;                                 // crowds of small distant people are built from coarser spheres and capsules
  function sphG(r, ws, hs) { if (LOWP === 2) { ws = Math.min(ws || 12, r < 0.04 ? 4 : r < 0.09 ? 5 : r < 0.14 ? 6 : 8); hs = Math.min(hs || 9, r < 0.04 ? 2 : r < 0.09 ? 3 : r < 0.14 ? 4 : 5); } else if (LOWP) { ws = Math.min(ws || 12, r < 0.09 ? 5 : r < 0.3 ? 8 : 12); hs = Math.min(hs || 9, r < 0.09 ? 3 : r < 0.3 ? 6 : 9); } var k = 's' + r + ',' + ws + ',' + hs; return geoCache[k] || (geoCache[k] = new T.SphereGeometry(r, ws || 12, hs || 9)); }
  function cylG(rt, rb, h, s) { if (LOWP && rt < 0.3) s = Math.min(s || 12, LOWP === 2 ? 5 : 7); var k = 'c' + rt + ',' + rb + ',' + h + ',' + s; return geoCache[k] || (geoCache[k] = new T.CylinderGeometry(rt, rb, h, s || 12)); }
  function std(c, extra) {                         // smoother, slightly glossy shading for the characters
    var k = 'S' + c + JSON.stringify(extra || {});
    return matCache[k] || (matCache[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.62, metalness: 0 }, extra || {})));
  }
  function lam(c, extra) {
    var k = c + JSON.stringify(extra || {});
    return matCache[k] || (matCache[k] = new T.MeshLambertMaterial(Object.assign({ color: c }, extra || {})));
  }
  function mat(c) { return (c && c.isMaterial) ? c : lam(c); }
  var glowCache = {}; function glow(c) { return glowCache[c] || (glowCache[c] = new T.MeshBasicMaterial({ color: c })); }        // shared self-lit colours (bulbs, lanterns)
  function box(w, h, d, c, x, y, z, parent) {
    var m = new T.Mesh(boxG(w, h, d), mat(c)); m.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(m); return m;
  }
  function sph(r, c, x, y, z, parent, sx, sy, sz) {
    var m = new T.Mesh(sphG(r), mat(c)); m.position.set(x || 0, y || 0, z || 0);
    if (sx) m.scale.set(sx, sy, sz); if (parent) parent.add(m); return m;
  }
  function cyl(rt, rb, h, c, x, y, z, parent, seg) {
    var m = new T.Mesh(cylG(rt, rb, h, seg), mat(c)); m.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(m); return m;
  }
  function canvasTex(w, h, fn, srgb) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    fn(cv.getContext('2d'), w, h);
    var t = new T.CanvasTexture(cv); t.colorSpace = srgb === false ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 4; Ent.allTex.push(t);
    return t;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  Ent.rnd = rnd; Ent.pick = pick;


  /* merge direct child meshes that share a material into one mesh (fewer draw calls) */
  var _nm = new T.Matrix3();
  function putGeo(g, M, P, N, o) {                                   // writes a model's points and normals, moved by M, straight into the big arrays
    var pa = g.attributes.position, p = pa.array, q = g.attributes.normal.array, e = M.elements, m = _nm.getNormalMatrix(M).elements, c = pa.count * 3, i, x, y, z, a, b, d, l;
    for (i = 0; i < c; i += 3, o += 3) {
      x = p[i]; y = p[i + 1]; z = p[i + 2]; P[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      x = q[i]; y = q[i + 1]; z = q[i + 2]; a = m[0] * x + m[3] * y + m[6] * z; b = m[1] * x + m[4] * y + m[7] * z; d = m[2] * x + m[5] * y + m[8] * z; l = Math.sqrt(a * a + b * b + d * d) || 1; N[o] = a / l; N[o + 1] = b / l; N[o + 2] = d / l;
    }
  }
  function bufGeo(P, N, U, C, I) {
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3));
    if (U) geo.setAttribute('uv', new T.BufferAttribute(U, 2)); if (C) geo.setAttribute('color', new T.BufferAttribute(C, 3)); geo.setIndex(new T.BufferAttribute(I, 1)); return geo;
  }
  function mergeByMaterial(group, skip) {
    var buckets = new Map(), list = [];
    group.children.forEach(function (ch) { if (ch.isMesh && ch.visible && !(skip && skip.indexOf(ch) >= 0) && !Array.isArray(ch.material) && !ch.geometry.attributes.aD && !ch.geometry.attributes.sway) list.push(ch); });   // plants and crowds carry extra wind / dance data: never re-merged
    list.forEach(function (ch) {
      if (!ch.userData.rel) ch.updateMatrix();                        // (bake has already worked out the matrix of its parts)
      var b = buckets.get(ch.material); if (!b) { b = { l: [], n: 0, k: 0 }; buckets.set(ch.material, b); }
      b.l.push(ch); b.n += ch.geometry.attributes.position.count; b.k += ch.geometry.index.count; group.remove(ch);
    });
    buckets.forEach(function (b, material) {
      var P = new Float32Array(b.n * 3), N = new Float32Array(b.n * 3), U = new Float32Array(b.n * 2), I = new (b.n > 65535 ? Uint32Array : Uint16Array)(b.k), n = 0, k = 0;
      b.l.forEach(function (ch) {
        var g = ch.geometry, ua = g.attributes.uv, c = g.attributes.position.count, ix = g.index, j;
        putGeo(g, ch.matrix, P, N, n * 3); if (ua) for (j = 0; j < c; j++) { U[(n + j) * 2] = ua.getX(j); U[(n + j) * 2 + 1] = ua.getY(j); }
        for (j = 0; j < ix.count; j++) I[k++] = ix.array[j] + n;
        n += c;
      });
      group.add(new T.Mesh(bufGeo(P, N, U, null, I), material));
    });
    return group;
  }

  /* ---------- cat skins ---------- */
  /* rarity: common | rare | epic | legendary (card border glow in the shop) */
  Ent.SKINS = [
    { id: 'tabby',    name: 'Oliver',   ar: 'أوليفر', role: 'Default Tabby',       blurb: 'Warm & friendly street cat',             body: 0xa8825a, light: 0xeadcc0, patch: null, eye: 0xffc83d, cost: 0, egp: 0,     rarity: 'common' },
    { id: 'smoky',    name: 'Cleo',     ar: 'كليو',   role: 'Cute Grey Kitten',    blurb: 'Soft, cute and curious',                 body: 0x8d96a3, light: 0xe6ebf2, patch: null, eye: 0xffc83d, cost: 200000, egp: 100,   rarity: 'common' },
    { id: 'midnight', name: 'Bagio', ar: 'باجيو', role: 'Sleek Black Alley Cat', blurb: 'Deep, cool and sneaky',                body: 0x23242c, light: 0x4a4b57, patch: null, eye: 0xffe14d, cost: 350000, egp: 200,  rarity: 'rare', stripes: false },
    { id: 'ginger',   name: 'Simba',    ar: 'سيمبا',  role: 'Playful Ginger Cat',  blurb: 'Energetic and playful',       body: 0xf08a24, light: 0xffe3b8, patch: null, eye: 0x3aa655, cost: 500000, egp: 400,  rarity: 'epic', perk: 'coins10', perkText: '+10% coins earned' },
    { id: 'snowy',    name: 'Dotty',    ar: 'دوتي', role: 'Royal White Persian', blurb: 'Fluffy royal cat, golden collar', body: 0xf4f6fa, light: 0xffffff, patch: null, eye: 0x4aa8ff, cost: 800000, egp: 700,  rarity: 'epic', stripes: false, fluffy: true, collar: true, perk: 'score15', perkText: '+15% score' },
    { id: 'ninja',    name: 'Ryu',      ar: 'ريو',    role: 'Legendary Ninja Cat', blurb: 'Red headband & ninja aura',      body: 0x1b1c22, light: 0x3a3b46, patch: null, eye: 0xfff1a8, cost: 1000000, egp: 1000, rarity: 'legendary', stripes: false, ninja: true, perk: ['startShield', 'shieldLong'], perkText: 'Free Shield every run · Shield lasts longer' }
  ];
  /* runners (characters). Colours feed the runner's own materials; gear lists the accessory keys that are switched on.
     ids are kept from earlier versions so saved purchases carry over: kid = Dash, leo = Finn, dash = Atlas. */
  Ent.RUNNERS = [
    { id: 'kid',  name: 'Dash',  ar: 'داش',  male: true,  role: 'Street Adventurer', blurb: 'Spiky hair & hoodie vest', cost: 0, egp: 0, rarity: 'common',
      top: 0xd62839, topDk: 0xa31a28, sleeve: 0xf6f6f6, fore: 0xf0c29b, pants: 0x3b6fb6, shin: 0xf0c29b, shoe: 0xd62839, sole: 0xf6f6f6, skin: 0xf0c29b, hair: 0x3a2418,
      gear: ['spikes', 'hood', 'shorts', 'hightops'], gesture: 'wave' },
    { id: 'aria', name: 'Aria',  ar: 'آريا', male: false, role: 'Pop & Skate Star', blurb: 'Pigtails & glowing skates', cost: 200000, egp: 100, rarity: 'rare', perk: ['score10', 'startMagnet'], perkText: '+10% score · 5s start magnet',
      top: 0xc7a6f5, topDk: 0x9d7ae0, sleeve: 0xff9fd0, pants: 0x2b2f4d, shoe: 0xffffff, shoeGlow: 0x0b5a3c, sole: 0x7dffb0, skin: 0xf6cfb0, hair: 0x7a3e1c, neon: 0x7dffb0, mouth: 0xd9506a,
      gear: ['bangs', 'longHair', 'pigtails', 'retroPhones', 'bomber', 'skates', 'lashes'], trail: 0xff8ad8, gesture: 'wave' },
    { id: 'leo',  name: 'Finn',  ar: 'فين',  male: true,  role: 'Temple Explorer', blurb: 'Explorer hat, vest & scarf', cost: 350000, egp: 200, rarity: 'rare', perk: ['power15', 'startSneakers'], perkText: '+15% power-up time · 8s start high-jump',
      top: 0xeadfc2, topDk: 0xc9b98f, sleeve: 0xeadfc2, fore: 0xd9a27a, pants: 0x8a7350, shoe: 0x6b4423, sole: 0x3a2a1c, skin: 0xd9a27a, hair: 0x4a2c16, scarf: 0xd9622b, capeTip: 0xf2c14e,
      gear: ['bangs', 'hat', 'vest', 'belt', 'boots', 'scarf'], trail: 0xe8c070, gesture: 'fist' },
    { id: 'maya', name: 'Maya',  ar: 'مايا', male: false, role: 'Acrobatic Ninja', blurb: 'Ninja headband & scarf', cost: 500000, egp: 400, rarity: 'epic', perk: ['coins15', 'meowWide'], perkText: '+15% coins earned · wider MEOW',
      top: 0x23263a, topDk: 0x16182a, sleeve: 0x23263a, pants: 0x2c2f45, shoe: 0xff3d7f, sole: 0x16182a, skin: 0xf2c6a6, hair: 0x16121c, scarf: 0xff3d7f, capeTip: 0xffffff, mouth: 0xd9506a,
      gear: ['bangs', 'longHair', 'pony', 'headband', 'scarf', 'wraps', 'sash', 'lashes'], trail: 0xff3d7f, gesture: 'fist' },
    { id: 'nova', name: 'Nova',  ar: 'نوفا', male: false, role: 'Cosmic Heroine', blurb: 'Glowing visor & hero cape', cost: 800000, egp: 700, rarity: 'epic', perk: 'startShield', perkText: 'Free Shield every run',
      top: 0x19c6e6, topDk: 0x0e8fb0, sleeve: 0xe0349a, pants: 0x0e8fb0, shin: 0xe0349a, shoe: 0xff3fae, shoeGlow: 0x5a0a38, sole: 0xffffff, skin: 0xf0c4a0, hair: 0xe3d4ff, neon: 0xc8fbff, cape: 0xd6247f, capeTip: 0x35f2ff, mouth: 0xd9506a,
      gear: ['bangs', 'longHair', 'pony', 'visor', 'neon', 'cape', 'boots', 'star', 'lashes'], trail: 0x35f2ff, gesture: 'wave' },
    { id: 'dash', name: 'Atlas', ar: 'أطلس', male: true,  role: 'Golden Guardian', blurb: 'Gold armour, cape & aura', cost: 1000000, egp: 1000, rarity: 'legendary', perk: ['magnet25', 'coin2x', 'startDbl'], perkText: '+25% magnet · 2x coin chance · 2x score at start',
      top: 0x1c2a5a, topDk: 0x121c40, sleeve: 0x1c2a5a, pants: 0x1a2244, shoe: 0xf5b82e, goldBoots: true, sole: 0x1a2244, skin: 0xe8b48a, hair: 0x6b4423, cape: 0xb3122e, capeTip: 0xffcf40,
      gear: ['quiff', 'armor', 'cape', 'boots', 'goldAura'], trail: 0xffcf40, gesture: 'fist' }
  ];

  /* ---------- cat (faces +z, i.e. towards the camera) ---------- */
  /* merge every plain-coloured (untextured, opaque Lambert/Standard) direct child mesh into ONE vertex-coloured mesh: 1 draw call */
  var vcMat = null;
  function mergeVC(group, noGlow) {          // noGlow: leave emissive (glowing) parts as they are
    vcMat = vcMat || new T.MeshLambertMaterial({ vertexColors: true });
    var list = [], n = 0, k = 0, vn = 0, kn = 0, c = new T.Color();
    group.children.forEach(function (ch) {
      var m = ch.material;
      if (ch.isMesh && ch.visible && m && !Array.isArray(m) && !m.map && !m.transparent && !m.vertexColors && (m.isMeshLambertMaterial || m.isMeshStandardMaterial) && !m.userData.keep && !(noGlow && m.emissive && m.emissive.getHex())) list.push(ch);
    });
    if (list.length < 2) return group;
    list.forEach(function (ch) { var g = ch.geometry; vn += g.attributes.position.count; kn += (g.index || g.attributes.position).count; });
    var P = new Float32Array(vn * 3), N = new Float32Array(vn * 3), C = new Float32Array(vn * 3), I = new (vn > 65535 ? Uint32Array : Uint16Array)(kn);
    list.forEach(function (ch) {
      ch.updateMatrix();
      var g = ch.geometry, pc = g.attributes.position.count, j;
      c.copy(ch.material.color); if (ch.material.isMeshStandardMaterial) c.multiplyScalar(1.15);
      putGeo(g, ch.matrix, P, N, n * 3); for (j = n * 3; j < (n + pc) * 3; j += 3) { C[j] = c.r; C[j + 1] = c.g; C[j + 2] = c.b; }
      if (g.index) { for (j = 0; j < g.index.count; j++) I[k++] = g.index.array[j] + n; } else for (j = 0; j < pc; j++) I[k++] = j + n;
      n += pc; group.remove(ch);
    });
    group.add(new T.Mesh(bufGeo(P, N, null, C, I), vcMat));
    return group;
  }
  function capG(r, len, cs, rs) { if (LOWP) { cs = LOWP === 2 && r < 0.12 ? 1 : 2; rs = LOWP === 2 ? (r > 0.12 ? 7 : 5) : r > 0.12 ? 8 : 6; } var k = 'p' + r + ',' + len + (LOWP ? 'L' + LOWP : ''); return geoCache[k] || (geoCache[k] = new T.CapsuleGeometry(r, len, cs || 4, rs || 10)); }
  function cap(r, len, c, x, y, z, parent) { var m = new T.Mesh(capG(r, len), mat(c)); m.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(m); return m; }
  function grp(x, y, z, parent) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; }

  /* ---------- the cats (beasts.js): one sculpted cat, painted in the colours of each skin ---------- */
  function smallParts(root) { skinBake(root); }
  function createCat() { return Beasts.cat(smallParts); }
  Ent.createCat = createCat;
  Ent.applySkin = function (catGroup, skin) { catGroup.userData.paint(skin); };

  /* ---------- runner (faces -z; pet carrier on his back, cat peeking out towards the camera) ---------- */
  var T_CARRIER;
  Ent.createRunner = function (skin) {
    var root = new T.Group(), rig = grp(0, 0.95, 0, root);
    root.scale.setScalar(1.08);                                                      // a bit bigger on screen
    function own(c, r) { return new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 }); }        // per-runner materials so a character change recolours only him / her
    var hood = own(0x1fa59a, 0.8), hoodDk = own(0x15857b, 0.8), sleeve = own(0x1fa59a, 0.8), fore = own(0x1fa59a, 0.8), jeans = own(0x2f3e66, 0.85), shin = own(0x2f3e66, 0.85),
      skinC = own(0xf0c29b, 0.55), hair = own(0x3a2418, 0.6), mouthM = own(0x7a2a22, 0.5), capeM = own(0xb3122e, 0.6), scarfM = own(0xd9622b, 0.7);
    capeM.side = T.DoubleSide; scarfM.side = T.DoubleSide;
    var shoe = new T.MeshStandardMaterial({ color: 0xff4d5a, emissive: 0x000000, roughness: 0.4, metalness: 0 }), sole = own(0xf6f6f6, 0.5);
    var neonM = new T.MeshBasicMaterial({ color: 0x35f2ff }), tipM = new T.MeshBasicMaterial({ color: 0xffcf40 });
    var goldM = new T.MeshStandardMaterial({ color: 0xffcf40, metalness: 0.85, roughness: 0.25, emissive: 0x3a2600 });
    var white = std(0xffffff, { roughness: 0.3 }), black = std(0x111111, { roughness: 0.2 });
    /* every piece of gear is registered under a key; a hero's def.gear lists the keys that are visible */
    var acc = {}, chains = [];
    function A(key) { var l = acc[key] || (acc[key] = []); for (var i = 1; i < arguments.length; i++) l.push(arguments[i]); return arguments[1]; }
    // a hanging cloth strip (scarf tail, headband tail, cape panel) made of hinged segments that the game animates
    function chain(key, kind, parent, x, y, z, ry, n, w, len, m, grow) {
      var par = grp(x, y, z, parent), segs = []; par.rotation.y = ry; A(key, par);
      for (var i = 0; i < n; i++) {
        var seg = grp(0, 0, i ? len : 0, i ? segs[i - 1] : par);
        box(w * (1 + i * (grow || 0)), kind === 'cape' ? 0.022 : 0.014, len + 0.01, i === n - 1 && kind !== 'band' ? tipM : m, 0, 0, len / 2, seg);
        if (i === n - 1 && kind !== 'band') box(w * (1 + i * (grow || 0)), 0.024, len * 0.55, m, 0, 0, len * 0.27, seg);
        segs.push(seg);
      }
      chains.push({ key: key, kind: kind, segs: segs }); return segs;
    }

    // torso (twists with the stride; legs hang from the rig so they do not twist)
    var torso = grp(0, 0, 0, rig);
    var tb = cap(0.27, 0.3, hood, 0, 0.4, 0, torso); tb.scale.set(1.1, 1, 0.68);
    cyl(0.29, 0.29, 0.1, hoodDk, 0, 0.04, 0, torso, 14).scale.z = 0.7;                  // jacket hem
    // Dash: bunched hood, drawstrings, kangaroo pocket and a white zip on the hoodie vest
    A('hood', sph(0.16, hoodDk, 0, 0.8, 0.1, torso, 1.4, 0.55, 0.9), box(0.34, 0.14, 0.05, hoodDk, 0, 0.24, -0.19, torso), box(0.03, 0.5, 0.02, 0xf6f6f6, 0, 0.5, -0.2, torso));
    for (var ds = -1; ds <= 1; ds += 2) A('hood', cyl(0.012, 0.012, 0.22, 0xf6f6f6, ds * 0.07, 0.64, -0.2, torso, 6), sph(0.02, 0xf6f6f6, ds * 0.07, 0.52, -0.2, torso));
    var head = grp(0, 1.0, 0, torso);
    cyl(0.08, 0.09, 0.14, skinC, 0, -0.17, 0, head, 8);                                 // neck
    sph(0.23, skinC, 0, 0, 0, head, 1, 1.06, 1);
    sph(0.235, hair, 0, 0.05, 0.06, head, 1, 1, 1).scale.set(1, 0.96, 0.98);
    // face: big glossy cartoon eyes, brows, rosy cheeks and a big smile
    var iris = std(0x5a3a22, { roughness: 0.2 });
    for (var se = -1; se <= 1; se += 2) {
      sph(0.064, white, se * 0.092, 0.0, -0.188, head, 0.9, 1.18, 0.55);
      sph(0.038, iris, se * 0.09, -0.006, -0.218, head, 1, 1.12, 0.5);
      sph(0.02, black, se * 0.09, -0.006, -0.229, head, 1, 1.1, 0.5);
      sph(0.011, 0xffffff, se * 0.09 + 0.014, 0.016, -0.237, head);
      sph(0.005, 0xffffff, se * 0.09 - 0.01, -0.022, -0.236, head);
      var brow = box(0.085, 0.022, 0.025, hair, se * 0.092, 0.092, -0.205, head); brow.rotation.z = se * -0.22;
      sph(0.032, std(0xf2a0a0, { roughness: 0.6 }), se * 0.145, -0.08, -0.168, head, 1, 0.7, 0.5);   // rosy cheeks
      // girls: long upper lashes flicking outwards
      for (var lsh = 0; lsh < 3; lsh++) { var la = box(0.012, 0.045, 0.012, black, se * (0.115 + lsh * 0.018), 0.07 - lsh * 0.012, -0.208, head); la.rotation.z = se * -(0.5 + lsh * 0.35); A('lashes', la); }
    }
    sph(0.03, skinC, 0, -0.045, -0.235, head, 1, 0.9, 1);                               // nose
    var grin = new T.Mesh(new T.TorusGeometry(0.06, 0.013, 6, 14, Math.PI), mouthM); grin.position.set(0, -0.1, -0.205); grin.rotation.z = Math.PI; head.add(grin);
    sph(0.05, white, 0, -0.118, -0.2, head, 1, 0.35, 0.4);                              // teeth in the grin
    head.scale.setScalar(1.2); head.position.y = 1.03;
    for (var s0 = -1; s0 <= 1; s0 += 2) sph(0.055, skinC, s0 * 0.225, -0.01, 0, head, 0.6, 1, 1);   // ears

    /* ---------- hair styles ---------- */
    var hairTop = new T.Mesh(new T.SphereGeometry(0.25, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.44), hair); hairTop.position.set(0, 0.025, 0.01); head.add(hairTop);
    [[-0.13, 0.12, -0.165, 0.5], [-0.045, 0.15, -0.19, 0.2], [0.05, 0.15, -0.19, -0.15], [0.14, 0.11, -0.16, -0.55]].forEach(function (b) {
      var bm = sph(0.075, hair, b[0], b[1], b[2], head, 1.15, 0.62, 0.55); bm.rotation.z = b[3]; A('bangs', bm);
    });
    A('longHair', sph(0.17, hair, 0, -0.13, 0.11, head, 1.3, 1.05, 0.85));            // girls: hair falls past the ears at the back
    // Dash: spiky cartoon hair
    var cone = new T.ConeGeometry(0.075, 0.21, 6), up = new T.Vector3(0, 1, 0);
    [[0, 1, -0.25], [-0.45, 0.85, -0.15], [0.45, 0.85, -0.15], [0, 0.85, 0.5], [-0.5, 0.6, 0.45], [0.5, 0.6, 0.45], [-0.25, 0.75, -0.65], [0.25, 0.75, -0.65], [0, 0.45, 0.85], [-0.62, 0.55, -0.1], [0.62, 0.55, -0.1]].forEach(function (d) {
      var v = new T.Vector3(d[0], d[1], d[2]).normalize(), sp = new T.Mesh(cone, hair);
      sp.position.copy(v).multiplyScalar(0.22); sp.position.y += 0.04; sp.quaternion.setFromUnitVectors(up, v); head.add(sp); A('spikes', sp);
    });
    // Atlas: sculpted hero quiff with a side sweep
    var qf = sph(0.13, hair, 0.02, 0.2, -0.12, head, 1.35, 0.72, 1.05); qf.rotation.x = -0.45; qf.rotation.z = -0.15; A('quiff', qf);
    A('quiff', sph(0.09, hair, -0.12, 0.17, -0.1, head, 1.2, 0.7, 1), sph(0.1, hair, 0.11, 0.2, 0.02, head, 1.2, 0.6, 1.2));
    // Aria: cartoon pigtails with neon hair ties
    for (var pg = -1; pg <= 1; pg += 2) {
      A('pigtails', sph(0.1, hair, pg * 0.27, 0.02, 0.06, head, 0.85, 1.2, 0.85), sph(0.08, hair, pg * 0.31, -0.13, 0.08, head, 0.85, 1.35, 0.85), sph(0.06, hair, pg * 0.3, -0.26, 0.09, head, 0.8, 1.1, 0.8));
      var tie = new T.Mesh(new T.TorusGeometry(0.045, 0.018, 6, 12), neonM); tie.position.set(pg * 0.255, 0.09, 0.05); tie.rotation.set(Math.PI / 2, 0, pg * 0.6); head.add(tie); A('pigtails', tie);
    }
    // Maya & Nova: high ponytail
    A('pony', sph(0.1, hair, 0, 0.12, 0.2, head, 0.9, 1, 1), sph(0.08, hair, 0, -0.02, 0.28, head, 0.8, 1.6, 0.8), sph(0.06, hair, 0, -0.18, 0.31, head, 0.7, 1.3, 0.7));
    // Finn: explorer hat (r.hat moves for the hat-tip in his dance)
    var hatM = std(0xb08a55, { roughness: 0.8 }), hat = grp(0, 0.17, 0.0, head); hat.rotation.x = -0.06; A('hat', hat);
    cyl(0.37, 0.37, 0.025, hatM, 0, 0, 0, hat, 22); cyl(0.2, 0.235, 0.17, hatM, 0, 0.09, 0, hat, 18); cyl(0.238, 0.238, 0.045, std(0x4a2c16, { roughness: 0.7 }), 0, 0.03, 0, hat, 18);
    box(0.06, 0.03, 0.34, std(0x8f6c3e, { roughness: 0.8 }), 0, 0.175, 0, hat);
    // Maya: red ninja headband with two tails
    var hb = new T.Mesh(new T.TorusGeometry(0.245, 0.026, 6, 24), std(0xe0245e, { roughness: 0.6 })); hb.rotation.x = Math.PI / 2 - 0.1; hb.position.y = 0.1; head.add(hb); A('headband', hb);
    A('headband', box(0.06, 0.05, 0.03, std(0xe0245e, { roughness: 0.6 }), 0, 0.12, 0.25, head));
    var hbM = std(0xe0245e, { roughness: 0.6 }); hbM.side = T.DoubleSide;
    chain('headband', 'band', head, -0.03, 0.12, 0.25, -0.35, 3, 0.05, 0.11, hbM); chain('headband', 'band', head, 0.03, 0.12, 0.25, 0.35, 3, 0.05, 0.13, hbM);
    // Aria: retro headphones (orange cups, cream pads)
    var phM = std(0xff8a3d, { roughness: 0.4 }), padM = std(0xfff1d6, { roughness: 0.7 });
    var band = new T.Mesh(new T.TorusGeometry(0.27, 0.024, 6, 22, Math.PI), std(0x2b2f4d, { roughness: 0.4 })); band.position.y = 0.02; head.add(band); A('retroPhones', band);
    for (var cp = -1; cp <= 1; cp += 2) {
      var cup = cyl(0.095, 0.095, 0.07, phM, cp * 0.27, -0.01, 0, head, 16); cup.rotation.z = Math.PI / 2;
      var pad = cyl(0.08, 0.08, 0.03, padM, cp * 0.235, -0.01, 0, head, 14); pad.rotation.z = Math.PI / 2;
      var dot = cyl(0.04, 0.04, 0.01, neonM, cp * 0.308, -0.01, 0, head, 12); dot.rotation.z = Math.PI / 2;
      A('retroPhones', cup, pad, dot);
    }
    // Nova: wrap-around glowing visor
    var visor = new T.Mesh(new T.CylinderGeometry(0.245, 0.245, 0.08, 20, 1, true, Math.PI * 0.55, Math.PI * 0.9), new T.MeshStandardMaterial({ color: 0x35f2ff, emissive: 0x12a8c0, roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.9, side: T.DoubleSide }));
    visor.position.set(0, 0.0, 0); head.add(visor); A('visor', visor);

    /* ---------- outfits ---------- */
    // neon trims: zip line + hem glow (Nova's hero suit), rib collar / hem (Aria's bomber)
    A('neon', box(0.025, 0.55, 0.02, neonM, 0, 0.45, -0.205, torso), box(0.6, 0.025, 0.02, neonM, 0, 0.09, -0.2, torso));
    var rib = new T.Mesh(new T.TorusGeometry(0.15, 0.04, 8, 18), neonM); rib.rotation.x = Math.PI / 2; rib.position.set(0, 0.86, 0); torso.add(rib); A('bomber', rib);
    var hemB = cyl(0.3, 0.3, 0.05, neonM, 0, 0.03, 0, torso, 16); hemB.scale.z = 0.7; A('bomber', hemB);
    A('bomber', box(0.03, 0.55, 0.02, std(0xe6e9f2, { roughness: 0.3, metalness: 0.4 }), 0.0, 0.48, -0.205, torso), box(0.12, 0.1, 0.012, std(0xff8ad8, { roughness: 0.5 }), -0.13, 0.62, -0.2, torso));
    // Finn: explorer vest with pockets, utility belt with pouches
    var vestM = std(0x5f6b3a, { roughness: 0.85 }), leather = std(0x6b4423, { roughness: 0.7 });
    for (var vs = -1; vs <= 1; vs += 2) {
      var vp = box(0.2, 0.62, 0.04, vestM, vs * 0.15, 0.48, -0.19, torso); vp.rotation.y = vs * 0.28;
      A('vest', vp, box(0.1, 0.09, 0.02, std(0x4c5630, { roughness: 0.85 }), vs * 0.16, 0.36, -0.222, torso), box(0.1, 0.025, 0.022, std(0x4c5630), vs * 0.16, 0.41, -0.226, torso));
      A('vest', box(0.07, 0.07, 0.24, vestM, vs * 0.3, 0.72, 0.0, torso));
      A('belt', box(0.1, 0.12, 0.08, leather, vs * 0.22, 0.12, -0.17, torso));
    }
    var beltR = cyl(0.31, 0.31, 0.07, leather, 0, 0.13, 0, torso, 16); beltR.scale.z = 0.72; A('belt', beltR, box(0.09, 0.08, 0.03, goldM, 0, 0.13, -0.225, torso));
    // Maya: ninja sash (belt) and a wrapped collar for her scarf
    var sashM = std(0xe0245e, { roughness: 0.6 }), sash = cyl(0.31, 0.31, 0.08, sashM, 0, 0.13, 0, torso, 16); sash.scale.z = 0.72; A('sash', sash, box(0.1, 0.12, 0.05, sashM, 0.12, 0.1, -0.21, torso));
    // scarf (Finn, Maya): neck wrap + two tails that stream out behind
    var collar = new T.Mesh(new T.TorusGeometry(0.15, 0.05, 8, 18), scarfM); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.86, 0.0); torso.add(collar); A('scarf', collar);
    chain('scarf', 'scarf', torso, -0.2, 0.84, 0.12, -0.45, 5, 0.12, 0.14, scarfM, -0.08); chain('scarf', 'scarf', torso, 0.2, 0.84, 0.12, 0.45, 5, 0.12, 0.14, scarfM, -0.08);
    // Nova: gold star emblem on the chest
    var star = new T.Shape(); for (var k = 0; k < 10; k++) { var ra = k % 2 ? 0.035 : 0.085, an = Math.PI / 2 + k * Math.PI / 5; if (k) star.lineTo(Math.cos(an) * ra, Math.sin(an) * ra); else star.moveTo(Math.cos(an) * ra, Math.sin(an) * ra); }
    var starM = new T.Mesh(new T.ExtrudeGeometry(star, { depth: 0.02, bevelEnabled: false }), goldM); starM.position.set(0, 0.6, -0.215); starM.rotation.y = Math.PI; torso.add(starM); A('star', starM);
    // Atlas: royal gold trim on the navy armour (chest V, belt, collar)
    for (var av = -1; av <= 1; av += 2) { var vb = box(0.035, 0.34, 0.02, goldM, av * 0.09, 0.66, -0.205, torso); vb.rotation.z = av * 0.45; A('armor', vb); }
    var aBelt = cyl(0.31, 0.31, 0.07, goldM, 0, 0.12, 0, torso, 16); aBelt.scale.z = 0.72;
    var gem = cyl(0.06, 0.06, 0.03, std(0xd62839, { roughness: 0.3 }), 0, 0.12, -0.225, torso, 12); gem.rotation.x = Math.PI / 2;
    A('armor', aBelt, gem, box(0.5, 0.03, 0.02, goldM, 0, 0.84, -0.18, torso));
    // capes (Nova, Atlas): two panels from the shoulders that flow past the pet carrier so the cat stays visible
    chain('cape', 'cape', torso, -0.34, 0.86, 0.1, -0.32, 5, 0.17, 0.17, capeM, 0.12); chain('cape', 'cape', torso, 0.34, 0.86, 0.1, 0.32, 5, 0.17, 0.17, capeM, 0.12);
    A('cape', box(0.72, 0.05, 0.08, capeM, 0, 0.88, 0.08, torso));

    // the cloth bag with the cat in it (beasts.js)
    var carrier = grp(0, 0.42, 0.27, torso), bag = Beasts.bag(), strapM = std(0x2b2b33, { roughness: 0.9 }); carrier.add(bag.root);
    for (var s1 = -1; s1 <= 1; s1 += 2) {
      box(0.075, 0.05, 0.5, strapM, s1 * 0.17, 0.82, 0.03, torso);                        // straps over the shoulders
      box(0.075, 0.5, 0.04, strapM, s1 * 0.17, 0.55, -0.22, torso);
    }
    var cat = createCat(); cat.position.set(0, 0.088, 0.035); cat.scale.setScalar(0.86); carrier.add(cat);
    cat.userData.inCarrier = true; cat.userData.bust(true);
    Ent.applySkin(cat, skin || Ent.SKINS[0]);
    var rimPaws = [];
    for (var s2 = -1; s2 <= 1; s2 += 2) { var rp = Beasts.rimPaw(cat.userData.pawM); rp.position.set(s2 * 0.125, 0.318, 0.182); carrier.add(rp); rimPaws.push(rp); }

    var hips = [], knees = [], feet = [], shoulders = [], elbows = [];
    var wheelM = new T.MeshBasicMaterial({ color: 0x7dffb0 });
    for (var s = -1; s <= 1; s += 2) {
      // leg: hip -> knee -> foot
      var hip = grp(s * 0.15, 0, 0, rig); hips.push(hip);
      cap(0.105, 0.22, jeans, 0, -0.2, 0, hip);
      A('shorts', cyl(0.13, 0.12, 0.1, jeans, 0, -0.36, 0, hip, 12));                 // Dash: rolled denim shorts cuff
      var knee = grp(0, -0.42, 0, hip); knees.push(knee);
      cap(0.09, 0.22, shin, 0, -0.19, 0, knee);
      var foot = grp(0, -0.4, 0, knee); feet.push(foot);
      box(0.21, 0.07, 0.38, sole, 0, -0.075, -0.06, foot);
      box(0.19, 0.14, 0.28, shoe, 0, 0.0, -0.01, foot);
      sph(0.098, shoe, 0, -0.03, -0.16, foot, 1, 0.75, 1.1);
      box(0.215, 0.035, 0.18, sole, 0, 0.0, -0.04, foot);                                // side stripe
      box(0.12, 0.06, 0.04, sole, 0, 0.06, 0.14, foot);                                  // heel tab
      for (var lc = 0; lc < 3; lc++) box(0.11, 0.018, 0.02, sole, 0, 0.075 - lc * 0.004, -0.04 - lc * 0.05, foot);   // laces
      sph(0.07, sole, 0, -0.05, -0.2, foot, 1.25, 0.6, 1);                              // toe cap
      // Dash: oversized high-tops (ankle collar + star patch)
      A('hightops', cyl(0.115, 0.11, 0.16, shoe, 0, 0.13, 0.03, foot, 14), cyl(0.118, 0.118, 0.03, sole, 0, 0.21, 0.03, foot, 14), sph(0.035, sole, s * 0.11, 0.12, 0.04, foot, 0.4, 1, 1));
      // boots (Finn, Nova, Atlas): tall shaft + turned-down cuff
      A('boots', cyl(0.115, 0.105, 0.26, shoe, 0, 0.18, 0.03, foot, 14), cyl(0.125, 0.125, 0.05, sole, 0, 0.3, 0.03, foot, 14));
      A('armor', cyl(0.13, 0.13, 0.04, goldM, 0, 0.3, 0.03, foot, 14));
      // Aria: glowing skate wheels under the sneakers
      for (var wz = -1; wz <= 1; wz += 2) { var wl = cyl(0.045, 0.045, 0.16, wheelM, 0, -0.14, -0.06 + wz * 0.12, foot, 12); wl.rotation.z = Math.PI / 2; A('skates', wl); }
      foot.scale.setScalar(1.15);
      // arm: shoulder -> elbow -> hand
      var sh = grp(s * 0.36, 0.66, 0, torso); shoulders.push(sh);
      cap(0.078, 0.2, sleeve, 0, -0.17, 0, sh);
      A('neon', box(0.024, 0.26, 0.024, neonM, s * 0.079, -0.17, 0, sh));              // Nova: glowing suit lines
      A('armor', sph(0.125, goldM, s * 0.02, 0.0, 0, sh, 1.25, 0.75, 1.25), cyl(0.1, 0.1, 0.03, goldM, s * 0.005, -0.06, 0, sh, 14));   // Atlas: gold pauldrons
      A('hood', cyl(0.085, 0.085, 0.05, hoodDk, 0, -0.2, 0, sh, 12));                   // Dash: short tee sleeve hem
      var el = grp(0, -0.34, 0, sh); elbows.push(el);
      cap(0.066, 0.17, fore, 0, -0.13, 0, el);
      A('bomber', cyl(0.074, 0.074, 0.05, neonM, 0, -0.24, 0, el, 10));                // bomber cuffs
      A('neon', cyl(0.07, 0.07, 0.025, neonM, 0, -0.24, 0, el, 10));
      A('wraps', cyl(0.07, 0.07, 0.03, 0xf3ead6, 0, -0.18, 0, el, 10), cyl(0.07, 0.07, 0.03, 0xf3ead6, 0, -0.23, 0, el, 10));   // Maya: wrapped wrists
      A('armor', cyl(0.078, 0.07, 0.12, goldM, 0, -0.2, 0, el, 12));                    // Atlas: gold bracers
      A('vest', cyl(0.072, 0.072, 0.06, std(0xeadfc2, { roughness: 0.85 }), 0, -0.03, 0, el, 10));   // Finn: rolled-up sleeves
      sph(0.072, skinC, 0, -0.3, 0, el);
    }

    // Atlas: glowing golden aura at his feet
    var gAura = new T.Mesh(new T.PlaneGeometry(1.9, 1.9), new T.MeshBasicMaterial({ map: GLOW_TEX, color: 0xffc83d, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending }));
    gAura.rotation.x = -Math.PI / 2; gAura.position.y = 0.06; root.add(gAura); A('goldAura', gAura);
    var gRing = new T.Mesh(new T.TorusGeometry(0.62, 0.025, 6, 40), new T.MeshBasicMaterial({ color: 0xffd45a, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending }));
    gRing.rotation.x = Math.PI / 2; gRing.position.y = 0.07; root.add(gRing); A('goldAura', gRing);

    // power-up decorations
    var shield = new T.Mesh(new T.SphereGeometry(1.25, 20, 14), new T.MeshBasicMaterial({ color: 0x4de3d1, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending }));
    shield.position.y = 1.0; shield.visible = false; root.add(shield);
    var ring = new T.Mesh(new T.TorusGeometry(1.55, 0.05, 6, 32), new T.MeshBasicMaterial({ color: 0xff9ac1, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.95; ring.visible = false; root.add(ring);
    var aura = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX, color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending }));
    aura.position.set(0, 1.05, -0.4); aura.scale.set(3.2, 3.6, 1); aura.visible = false; root.add(aura);
    var groundGlow = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: GLOW_TEX, color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending }));
    groundGlow.rotation.x = -Math.PI / 2; groundGlow.position.y = 0.05; groundGlow.visible = false;
    var blob = new T.Mesh(new T.PlaneGeometry(1.75, 1.6), new T.MeshBasicMaterial({ color: 0x0c1024, map: Flora.blobTex(), transparent: true, opacity: 0.35, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03;

    return {
      root: root, rig: rig, torso: torso, head: head, hips: hips, knees: knees, feet: feet, shoulders: shoulders, elbows: elbows,
      legs: hips, arms: shoulders, cat: cat, mats: { top: hood, topDk: hoodDk, sleeve: sleeve, fore: fore, pants: jeans, shin: shin, skin: skinC, hair: hair, sole: sole, mouth: mouthM, cape: capeM, scarf: scarfM, tip: tipM },
      acc: acc, chains: chains, hat: hat, gAura: gAura, gRing: gRing, neonM: neonM, def: null, carrier: carrier, rimPaws: rimPaws, bag: bag, strapM: strapM, catBaseY: 0.088, catBaseZ: 0.035, shoeMat: shoe,
      shield: shield, ring: ring, aura: aura, groundGlow: groundGlow, blob: blob,
      react: { jump: 0, meow: 0, hurt: 0, cheer: 0, glance: 0, glanceDir: 1, love: 0, pet: 0, loveT: 0, petT: 0 }, stepped: false, _step: 0
    };
  };

  /* Draw-call saver: the hero is built from ~150 small parts. Once the hero's gear is chosen, the visible parts that hang from the
     same joint and share a material are copied into one mesh and the originals hidden. Joints still move, so animation is unchanged.
     The carrier (with the cat) and the power-up effects are left alone. Re-run on every hero change. */
  /* draw-call saver: inside every joint group, meshes that share a material are merged into one mesh (the originals are only hidden,
     so unbake restores them exactly). skipGroup(g) leaves a subtree alone; skipMesh(m) keeps a mesh separate (parts toggled during play). */
  function unbakeTree(list) {
    if (!list) return;
    list.forEach(function (b) { b.parent.remove(b.mesh); b.mesh.geometry.dispose(); b.parts.forEach(function (p) { p.visible = true; }); });
  }
  /* materials that differ only in colour can share one draw call: the colour moves into the vertices (material colour x vertex
     colour gives exactly the same shading). Transparent or game-driven materials (userData.live) are never mixed. */
  var SKIP_KEY = { uuid: 1, name: 1, id: 1, version: 1, color: 1, userData: 1, _listeners: 1 }, vcTwins = new Map();
  function matKey(m) {
    if (m.transparent || m.vertexColors || m.userData.live || m.userData.keep || m.hasOwnProperty('onBeforeCompile')) return m.uuid;
    var k = m.type;
    for (var p in m) {
      if (SKIP_KEY[p] || p.charAt(0) === '_') continue;
      var x = m[p], t = typeof x;
      if (t === 'function') continue;
      if (x === null || t === 'number' || t === 'boolean' || t === 'string' || t === 'undefined') k += '|' + x;
      else if (x.isTexture) k += '|' + x.uuid;
      else if (x.isColor) k += '|' + x.getHex();
      else if (x.isVector2) k += '|' + x.x + ',' + x.y;
      else if (x.isEuler) k += '|' + x.x + ',' + x.y + ',' + x.z;
      else if (Object.getPrototypeOf(x) === Object.prototype || Array.isArray(x)) { try { k += '|' + JSON.stringify(x); } catch (e) { return m.uuid; } }
      else return m.uuid;
    }
    return k;
  }
  function vcTwin(m, key) {
    var t = vcTwins.get(key); if (t) return t;
    t = m.clone(); t.color.setHex(0xffffff); t.vertexColors = true; vcTwins.set(key, t); return t;
  }
  function bakeTree(root, skipGroup, skipMesh) {
    var baked = [], v = new T.Vector3();
    (function walk(g) {
      if ((skipGroup && skipGroup(g)) || !g.visible) return;
      var buckets = new Map();
      g.children.forEach(function (ch) {
        if (!ch.isMesh || !ch.visible || ch.children.length || (skipMesh && skipMesh(ch)) || Array.isArray(ch.material) || !ch.geometry.index || !ch.geometry.attributes.normal) return;
        var key = matKey(ch.material) + '|' + ch.renderOrder;
        var l = buckets.get(key); if (!l) buckets.set(key, l = []); l.push(ch);
      });
      buckets.forEach(function (list, key) {
        if (list.length < 2) return;
        var mixed = list.some(function (ch) { return ch.material !== list[0].material; });
        var pos = [], nor = [], uv = [], col = mixed ? [] : null, idx = [], n = 0, c = new T.Color();
        list.forEach(function (ch) {
          ch.updateMatrix();
          var geo = ch.geometry, pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv, mx = ch.matrix, nm = new T.Matrix3().getNormalMatrix(mx);
          if (mixed) c.copy(ch.material.color);
          for (var i = 0; i < pa.count; i++) {
            v.fromBufferAttribute(pa, i).applyMatrix4(mx); pos.push(v.x, v.y, v.z);
            v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
            if (ua) uv.push(ua.getX(i), ua.getY(i)); else uv.push(0, 0);
            if (mixed) col.push(c.r, c.g, c.b);
          }
          var ix = geo.index; for (var j = 0; j < ix.count; j++) idx.push(ix.getX(j) + n);
          n += pa.count;
        });
        var geo = new T.BufferGeometry(), material = mixed ? vcTwin(list[0].material, key) : list[0].material;
        geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        if (mixed) geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        geo.setIndex(n > 65535 ? new T.Uint32BufferAttribute(idx, 1) : new T.Uint16BufferAttribute(idx, 1));
        var mesh = new T.Mesh(geo, material); mesh.renderOrder = list[0].renderOrder; g.add(mesh);
        list.forEach(function (ch) { ch.visible = false; });
        baked.push({ parent: g, mesh: mesh, parts: list });
      });
      g.children.slice().forEach(function (ch) { if (!ch.isMesh) walk(ch); });
    })(root);
    return baked;
  }
  /* one draw call per material for a whole jointed figure: every part becomes a vertex of ONE skinned mesh whose "bones" are the
     existing joint groups (weight 1 to the joint it hangs from), so the game still animates by rotating those groups.
     Only for figures whose groups are never hidden during play (dogs, the hero without the cat carrier). */
  function skinBake(root, skipGroup, skipMesh) {
    root.updateMatrixWorld(true);
    var bones = [], meshes = [], v = new T.Vector3();
    (function walk(g) {
      if ((skipGroup && skipGroup(g)) || !g.visible) return;
      bones.push(g);
      g.children.forEach(function (ch) {
        if (ch.isMesh) { if (ch.visible && !ch.isSkinnedMesh && !ch.children.length && !(skipMesh && skipMesh(ch)) && !Array.isArray(ch.material) && ch.geometry.index && ch.geometry.attributes.normal) meshes.push(ch); }
        else walk(ch);
      });
    })(root);
    var buckets = new Map();
    meshes.forEach(function (ch) { var key = matKey(ch.material) + '|' + ch.renderOrder; var l = buckets.get(key); if (!l) buckets.set(key, l = []); l.push(ch); });
    var inv = new T.Matrix4().copy(root.matrixWorld).invert(), M = new T.Matrix4(), N = new T.Matrix3(), baked = [], skel = new T.Skeleton(bones), c = new T.Color();
    buckets.forEach(function (list, key) {
      if (list.length < 2) return;
      var mixed = list.some(function (ch) { return ch.material !== list[0].material; });
      var pos = [], nor = [], uv = [], col = [], sk = [], sw = [], idx = [], n = 0;
      list.forEach(function (ch) {
        var bi = bones.indexOf(ch.parent); M.multiplyMatrices(inv, ch.matrixWorld); N.getNormalMatrix(M);
        var geo = ch.geometry, pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv; c.copy(ch.material.color || c.setHex(0xffffff));
        for (var i = 0; i < pa.count; i++) {
          v.fromBufferAttribute(pa, i).applyMatrix4(M); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(na, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
          if (ua) uv.push(ua.getX(i), ua.getY(i)); else uv.push(0, 0);
          if (mixed) col.push(c.r, c.g, c.b);
          sk.push(bi, 0, 0, 0); sw.push(1, 0, 0, 0);
        }
        var ix = geo.index; for (var j = 0; j < ix.count; j++) idx.push(ix.getX(j) + n);
        n += pa.count;
      });
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      if (mixed) geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(sk, 4)); geo.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
      geo.setIndex(n > 65535 ? new T.Uint32BufferAttribute(idx, 1) : new T.Uint16BufferAttribute(idx, 1));
      geo.computeBoundingSphere(); geo.boundingSphere.radius += 1.2;            // room for every pose (limbs swing, cloth streams)
      var mesh = new T.SkinnedMesh(geo, mixed ? vcTwin(list[0].material, key) : list[0].material);
      mesh.renderOrder = list[0].renderOrder; mesh.boundingSphere = geo.boundingSphere.clone();
      root.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(skel, mesh.matrixWorld);
      list.forEach(function (ch) { ch.visible = false; });
      baked.push({ parent: root, mesh: mesh, parts: list });
    });
    return baked;
  }
  function unbakeRunner(r) { unbakeTree(r.baked); r.baked = null; }
  function bakeRunner(r) { r.shoeMat.userData.live = true; r.baked = skinBake(r.rig, function (g) { return g === r.carrier; }); }
  Ent.applyRunner = function (r, d) {
    r.want = d;
    if (!HeroBody.has(d.id) && !HeroBody.lost(d.id)) {                 // his figure is still on its way: whoever is dressed now stays until it is here, then they swap in one go
      HeroBody.load(d.id, function () { if (r.want === d) Ent.applyRunner(r, d); });
      if (r.def) return;
    }
    unbakeRunner(r); HeroBody.off(r);
    r.bag.set(d.id); r.strapM.color.setHex(r.bag.trim).multiplyScalar(0.8);
    var m = r.mats; r.def = d;
    m.top.color.setHex(d.top); m.topDk.color.setHex(d.topDk); m.sleeve.color.setHex(d.sleeve); m.fore.color.setHex(d.fore != null ? d.fore : d.sleeve);
    m.pants.color.setHex(d.pants); m.shin.color.setHex(d.shin != null ? d.shin : d.pants);
    m.skin.color.setHex(d.skin); m.hair.color.setHex(d.hair); m.sole.color.setHex(d.sole); m.mouth.color.setHex(d.mouth || 0x7a2a22);
    m.cape.color.setHex(d.cape || 0xb3122e); m.scarf.color.setHex(d.scarf || 0xd9622b); m.tip.color.setHex(d.capeTip || 0xffcf40);
    r.shoeBase = d.shoe; r.shoeGlow = d.shoeGlow || 0x000000; r.shoeMat.color.setHex(d.shoe); r.shoeMat.emissive.setHex(r.shoeGlow);
    r.shoeMat.metalness = d.goldBoots ? 0.7 : 0; r.shoeMat.roughness = d.goldBoots ? 0.3 : 0.4;
    r.neonM.color.setHex(d.neon || 0x35f2ff);
    var g = d.gear || [];
    for (var k in r.acc) { var on = g.indexOf(k) >= 0; r.acc[k].forEach(function (p) { p.visible = on; }); }
    if (r.hat) { r.hat.position.set(0, 0.17, 0); r.hat.rotation.set(-0.06, 0, 0); }
    if (HeroBody.has(d.id)) HeroBody.on(r, d.id);
    else bakeRunner(r);                                                 // no figure to be had (line dropped): the plain one
  };

  /* cloth (scarf tails, headband tails, capes) streams out behind while running and sways when standing; Atlas's aura pulses */
  Ent.animGear = function (r, t, mode, dance) {
    if (!r.def) return;
    var g = r.def.gear || [], moving = mode === 'run' || mode === 'jump' || mode === 'slide';
    for (var c = 0; c < r.chains.length; c++) {
      var chn = r.chains[c]; if (g.indexOf(chn.key) < 0) continue;
      var ch = chn.segs, cape = chn.kind === 'cape', band = chn.kind === 'band';
      var amp = moving ? (cape ? 0.16 : 0.28) : (dance ? (cape ? 0.3 : 0.22) : (cape ? 0.04 : 0.07));
      var base = moving ? (cape ? 0.35 : 0.12) : (dance ? (cape ? 0.95 : 0.7) : (cape ? 1.42 : band ? 1.1 : 1.25));
      for (var i = 0; i < ch.length; i++) {
        var w = Math.sin(t * (moving ? (cape ? 11 : 15) : 3) - i * 1.1 + c * 0.7) * amp * (0.5 + i * 0.25);
        ch[i].rotation.x = (i === 0 ? base : (moving ? (cape ? 0.05 : -0.04) : 0.06)) + w;
        ch[i].rotation.z = Math.sin(t * (moving ? 11 : 2) - i * 0.9 + c) * amp * (cape ? 0.25 : 0.5);
      }
    }
    if (g.indexOf('goldAura') >= 0) {
      var p = 0.5 + 0.5 * Math.sin(t * 3);
      r.gAura.material.opacity = 0.45 + p * 0.35; r.gAura.scale.setScalar(0.92 + p * 0.16);
      var q = (t * 0.7) % 1; r.gRing.scale.setScalar(0.7 + q * 0.7); r.gRing.material.opacity = 0.85 * (1 - q);
    }
  };

  /* the hover-scooter's deck: a long board with a lifted nose and tail, gold rim, tent-maker (khayamiya) star on top, sunrise over the pyramids underneath */
  var boardTex = null;
  function boardArt() {
    if (boardTex) return boardTex;
    function cv(draw) { var c = document.createElement('canvas'); c.width = 256; c.height = 640; draw(c.getContext('2d')); var x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; return x; }
    function star(g, x, y, R, r2, n, col) { g.beginPath(); for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r2 : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = col; g.fill(); }
    var top = cv(function (g) {
      g.fillStyle = '#0a9fd8'; g.fillRect(0, 0, 256, 640);
      g.fillStyle = '#0c5fc0'; g.fillRect(0, 150, 256, 340);
      [150, 490].forEach(function (y) { g.fillStyle = '#ffd23c'; g.fillRect(0, y - 9, 256, 18); });
      for (var i = 0; i < 8; i++) for (var k = 0; k < 2; k++) { var y0 = k ? 512 : 128, d = k ? 46 : -46; g.fillStyle = i % 2 ? '#ffffff' : '#ff4a3d'; g.beginPath(); g.moveTo(i * 32, y0); g.lineTo(i * 32 + 32, y0); g.lineTo(i * 32 + 16, y0 + d); g.fill(); }
      star(g, 128, 320, 118, 74, 8, '#ffd23c'); star(g, 128, 320, 98, 60, 8, '#ff4a3d'); star(g, 128, 320, 70, 40, 8, '#ffffff'); star(g, 128, 320, 44, 24, 8, '#0a9fd8');
      g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(128, 320, 13, 0, 7); g.fill();
      [[128, 48], [128, 592]].forEach(function (p) { star(g, p[0], p[1], 34, 15, 8, '#ffd23c'); });
    });
    var bot = cv(function (g) {
      var gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, '#ff3f7f'); gr.addColorStop(0.45, '#ff8a1f'); gr.addColorStop(0.7, '#ffd23c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 640);
      g.fillStyle = 'rgba(255,255,255,.28)'; for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; g.beginPath(); g.moveTo(128, 300); g.lineTo(128 + Math.cos(a) * 420, 300 + Math.sin(a) * 420); g.lineTo(128 + Math.cos(a + 0.22) * 420, 300 + Math.sin(a + 0.22) * 420); g.fill(); }
      g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(128, 300, 62, 0, 7); g.fill();
      g.fillStyle = '#8a3a12'; g.beginPath(); g.moveTo(-10, 440); g.lineTo(84, 300); g.lineTo(178, 440); g.fill(); g.fillStyle = '#b5521a'; g.beginPath(); g.moveTo(100, 440); g.lineTo(182, 330); g.lineTo(266, 440); g.fill();
      g.fillStyle = '#0a7fd0'; g.fillRect(0, 438, 256, 202); g.strokeStyle = '#ffffff'; g.lineWidth = 9; for (var w = 0; w < 4; w++) { g.beginPath(); for (var x = 0; x <= 256; x += 8) g.lineTo(x, 474 + w * 40 + Math.sin(x / 20 + w) * 8); g.stroke(); }
    });
    return (boardTex = [top, bot]);
  }
  Ent.createBoard = function () {
    var g = new T.Group(), art = boardArt(), HW = 0.52, HL = 1.2, NI = 26, NJ = 6;
    function hw(s) { return HW * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 3.4)), 0.5); }
    function lift(s) { var n = Math.max(0, -s - 0.5) / 0.5, b = Math.max(0, s - 0.6) / 0.4; return n * n * 0.3 + b * b * 0.2; }     // s = -1 is the nose
    function face(y, m, flip) {
      var P = [], U = [], I = [], i, j;
      for (i = 0; i <= NI; i++) { var s = Math.sin((i / NI - 0.5) * Math.PI); for (j = 0; j <= NJ; j++) { var x = (j / NJ * 2 - 1) * hw(s); P.push(x, y + lift(s), s * HL); U.push(0.5 + x / HW / 2, 0.5 - s / 2); } }
      for (i = 0; i < NI; i++) for (j = 0; j < NJ; j++) { var a = i * (NJ + 1) + j, b = a + NJ + 1; if (flip) I.push(a, a + 1, b, a + 1, b + 1, b); else I.push(a, b, a + 1, a + 1, b, b + 1); }
      var q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals();
      var o = new T.Mesh(q, m); g.add(o); return o;
    }
    function mt(tx) { return new T.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.4, metalness: 0 }); }
    face(0.05, mt(art[0]), false); face(-0.05, mt(art[1]), true);
    var pts = [], k; for (k = 0; k < 44; k++) { var an = k / 44 * Math.PI * 2, sz = Math.sin(an), sg = Math.cos(an) >= 0 ? 1 : -1; pts.push(new T.Vector3(sg * hw(sz), lift(sz), sz * HL)); }
    var rim = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 80, 0.062, 8, true), new T.MeshStandardMaterial({ color: 0xffc62e, emissive: 0x7a4a00, emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.25 })); g.add(rim);
    return g;
  };

  /* mode: 'run' | 'jump' | 'slide' | 'dead' | 'idle'.  r.react.{jump,meow,hurt} are 0..1 values driven by the game. */
  Ent.keepPose = function (r) {                                       // a gesture was laid over the run: the next move starts from there
    var g = r._gb || (r._gb = new Float32Array(r._J ? r._J.length : 20)); if (r._J) { for (var j = 0; j < g.length; j++) g[j] = r._J[j][0][r._J[j][1]]; r._gest = g; }
  };
  Ent.animRunner = function (r, t, mode, speed) {
    // run cadence: the phase is integrated (no jumps when the speed changes) and capped at a natural sprint rhythm
    var RUN_CYCLE_MAX = 14.5, runCycleSpeed = Math.min(RUN_CYCLE_MAX, 7.5 + speed * 0.3);
    var fdt = r._t == null ? 0 : Math.max(0, Math.min(0.1, t - r._t)); r._t = t;
    r._ph = (r._ph || 0) + fdt * runCycleSpeed;
    var ph = r._ph, sn = Math.sin(ph), cs = Math.cos(ph);
    var H = r.hips, K = r.knees, F = r.feet, S = r.shoulders, E = r.elbows;
    var live = mode === 'run' || mode === 'jump' || mode === 'slide';
    r.rig.position.z = 0; r.rig.rotation.y = 0; if (live) { H[0].rotation.z = H[1].rotation.z = 0; r.torso.rotation.x = 0; }
    var idx = Math.floor(ph / Math.PI); r.stepped = (mode === 'run' || mode === 'idle') && idx !== r._step; r._step = idx;
    if (mode === 'run' || mode === 'idle') {
      var a = 0.85;
      r.rig.position.y = 0.95 + Math.abs(cs) * 0.09; r.rig.rotation.x = -0.14;
      r.torso.rotation.y = sn * 0.16; r.torso.rotation.x = 0;
      H[0].rotation.x = sn * a; H[1].rotation.x = -sn * a;
      K[0].rotation.x = -(0.2 + Math.max(0, cs) * 1.55); K[1].rotation.x = -(0.2 + Math.max(0, -cs) * 1.55);
      S[0].rotation.x = -sn * 0.9; S[1].rotation.x = sn * 0.9; S[0].rotation.z = -0.12; S[1].rotation.z = 0.12;
      E[0].rotation.x = 1.35 - sn * 0.25; E[1].rotation.x = 1.35 + sn * 0.25;
      r.head.rotation.x = 0.08; r.head.rotation.y = -sn * 0.1;
      var ld = r.land || 0;                                             // touchdown: the knees soak up the landing, then he is running again
      if (ld > 0) { r.rig.position.y -= 0.14 * ld; r.rig.rotation.x -= 0.1 * ld; for (var l = 0; l < 2; l++) { H[l].rotation.x += 0.35 * ld; K[l].rotation.x -= 0.6 * ld; S[l].rotation.z += (l ? 0.55 : -0.55) * ld; } }
    } else if (mode === 'jump') {                                         // push-off -> arms open wide at the top -> knees come forward to land (r.air: 0 at take-off, 1 at touchdown)
      var ar = Math.max(0, Math.min(1, r.air == null ? 0.5 : r.air)), hi = ar > 0.5, w = hi ? ar * 2 - 1 : ar * 2; w = w * w * (3 - 2 * w);
      var k3 = function (p, q, z) { return hi ? q + (z - q) * w : p + (q - p) * w; }, pd = sn * 0.12;
      r.rig.position.y = 0.95; r.rig.rotation.x = k3(-0.24, 0.03, -0.12); r.torso.rotation.y = k3(0.14, 0, 0);
      H[0].rotation.x = k3(1.25, 0.8, 0.8) + pd; H[1].rotation.x = k3(-0.6, 0.05, 0.45) - pd; K[0].rotation.x = k3(-1.55, -1.15, -0.8); K[1].rotation.x = k3(-0.3, -0.95, -0.7);
      S[0].rotation.x = k3(-0.8, 0.1, 0.35); S[1].rotation.x = k3(-0.5, 0.1, 0.35);
      S[1].rotation.z = k3(0.35, 1.72, 1.05) + sn * 0.05; S[0].rotation.z = -S[1].rotation.z;
      E[0].rotation.x = E[1].rotation.x = k3(0.6, 0.15, 0.45); r.head.rotation.x = k3(0.1, -0.05, 0.12); r.head.rotation.y = 0;
    } else if (mode === 'slide') {                                        // a full forward roll, tucked in a ball around his middle, straight back up into the run (r.slideU: 0..1)
      var su = Math.max(0, Math.min(1, r.slideU || 0)), tk = Math.min(1, su / 0.12 + 0.3, (1 - su) / 0.13); tk = tk * tk * (3 - 2 * tk);
      var th = -Math.PI * 2 * su;
      r.rig.position.y = 0.95 + (0.58 - 0.34 * Math.cos(th) - 0.95) * tk; r.rig.position.z = -0.34 * Math.sin(th) * tk; r.rig.rotation.x = th - 0.14 * (1 - tk);
      r.torso.rotation.y = 0; r.torso.rotation.x = -0.75 * tk;
      H[0].rotation.x = 2.05 * tk + 0.35 * (1 - tk); H[1].rotation.x = 1.85 * tk - 0.2 * (1 - tk); K[0].rotation.x = -0.3 - 1.95 * tk; K[1].rotation.x = -0.3 - 1.75 * tk;
      S[0].rotation.x = S[1].rotation.x = 1.25 * tk; S[0].rotation.z = -0.15; S[1].rotation.z = 0.15;
      E[0].rotation.x = E[1].rotation.x = 0.9 + 0.7 * tk; r.head.rotation.x = -0.6 * tk; r.head.rotation.y = 0;
    } else if (mode === 'stand') {
      var br = Math.sin(t * 2.2);
      r.rig.position.y = 0.95 + br * 0.008; r.rig.rotation.x = 0; r.torso.rotation.y = 0; r.torso.rotation.x = 0;
      H[0].rotation.x = 0.04; H[1].rotation.x = -0.04; K[0].rotation.x = K[1].rotation.x = -0.06;
      S[0].rotation.x = S[1].rotation.x = 0.05; S[0].rotation.z = -0.1; S[1].rotation.z = 0.1;
      E[0].rotation.x = E[1].rotation.x = 0.25; r.head.rotation.x = 0.05 + br * 0.02; r.head.rotation.y = 0;
    } else if (mode === 'dead') {
      var fl = Math.sin(t * 21), fl2 = Math.sin(t * 17 + 1.3);       // flailing and kicking under the dogs
      r.rig.position.y = 0.5 + Math.abs(fl2) * 0.04; r.rig.rotation.x = -1.25 + fl * 0.05; r.torso.rotation.y = fl2 * 0.18;
      H[0].rotation.x = 0.3 + fl * 0.45; H[1].rotation.x = -0.2 - fl2 * 0.45; K[0].rotation.x = -0.5 - Math.max(0, fl2) * 0.9; K[1].rotation.x = -0.5 - Math.max(0, -fl) * 0.9;
      S[0].rotation.x = 2.8 + fl2 * 0.4; S[1].rotation.x = 2.8 - fl * 0.4; S[0].rotation.z = -0.3 - fl * 0.25; S[1].rotation.z = 0.3 + fl2 * 0.25; E[0].rotation.x = E[1].rotation.x = 0.2 + Math.abs(fl) * 0.5;
      r.head.rotation.x = -0.3 + fl2 * 0.15; r.head.rotation.y = fl * 0.3;
    }
    if (r.surf > 0.02 && mode !== 'dead' && mode !== 'idle') {          // riding the board: stands sideways, knees soft, arms out, the whole body leans with every move
      var sk = Math.min(1, r.surf), sw = Math.sin(t * 5) * 0.05, ln = (r.lean || 0), bk = (r.bankIn || 0), cr = Math.min(1.2, r.crouch || 0), up = r.airK || 0;
      var tr = function (cur, tg) { return cur + (tg - cur) * sk; };
      r.rig.position.y = tr(r.rig.position.y, 0.92 - 0.58 * cr + sw * 0.2); r.rig.position.z = tr(r.rig.position.z, 0.05);
      r.rig.rotation.x = tr(r.rig.rotation.x, -0.12 - ln * 0.5 - 0.3 * cr); r.rig.rotation.y = tr(0, -1.0);
      r.torso.rotation.x = tr(r.torso.rotation.x, -0.12 - 1.2 * cr); r.torso.rotation.y = tr(r.torso.rotation.y, 0.3 + sw * 0.5);
      H[0].rotation.x = tr(H[0].rotation.x, 0.4 + 1.0 * cr); H[1].rotation.x = tr(H[1].rotation.x, 0.3 + 1.0 * cr);
      H[0].rotation.z = tr(0, -0.42 - 0.12 * cr); H[1].rotation.z = tr(0, 0.42 + 0.12 * cr);
      K[0].rotation.x = tr(K[0].rotation.x, -0.65 - 1.25 * cr); K[1].rotation.x = tr(K[1].rotation.x, -0.65 - 1.25 * cr);
      S[0].rotation.x = tr(S[0].rotation.x, 0.15 + 0.3 * cr); S[1].rotation.x = tr(S[1].rotation.x, 0.15 + 0.3 * cr);
      S[0].rotation.z = tr(S[0].rotation.z, -1.2 - 0.5 * up + sw + bk * 1.3); S[1].rotation.z = tr(S[1].rotation.z, 1.2 + 0.5 * up + sw + bk * 1.3);
      E[0].rotation.x = tr(E[0].rotation.x, 0.3); E[1].rotation.x = tr(E[1].rotation.x, 0.3);
      r.head.rotation.y = tr(r.head.rotation.y, 0.6); r.head.rotation.x = tr(r.head.rotation.x, 0.05 + 0.6 * cr);
    }
    if (live) {                                                         // every move flows out of the one before it: cross-fade from the pose he was in
      var J = r._J || (r._J = [[r.rig.position, 'y'], [r.rig.position, 'z'], [r.rig.rotation, 'x'], [r.rig.rotation, 'y'], [r.torso.rotation, 'x'], [r.torso.rotation, 'y'], [r.head.rotation, 'x'], [r.head.rotation, 'y'],
        [H[0].rotation, 'x'], [H[1].rotation, 'x'], [H[0].rotation, 'z'], [H[1].rotation, 'z'], [K[0].rotation, 'x'], [K[1].rotation, 'x'], [S[0].rotation, 'x'], [S[1].rotation, 'x'], [S[0].rotation, 'z'], [S[1].rotation, 'z'], [E[0].rotation, 'x'], [E[1].rotation, 'x']]);
      var fr = r._from || (r._from = new Float32Array(J.length)), ls = r._last || (r._last = new Float32Array(J.length)), j;
      if (r._mode !== mode) {
        if (r._gest) { for (j = 0; j < J.length; j++) ls[j] = r._gest[j]; }
        if (r._live) { fr.set(ls); if (mode !== 'slide' && fr[2] < -Math.PI) fr[2] += Math.PI * 2; r._bl = 0; r._bd = mode === 'run' ? 0.13 : 0.085; } else r._bl = 1;
        r._mode = mode;
      }
      if (r._bl < 1) {
        r._bl = Math.min(1, r._bl + fdt / r._bd); var q = r._bl * r._bl * (3 - 2 * r._bl);
        for (j = 0; j < J.length; j++) J[j][0][J[j][1]] = fr[j] + (J[j][0][J[j][1]] - fr[j]) * q;
      }
      for (j = 0; j < J.length; j++) ls[j] = J[j][0][J[j][1]];
    } else r._mode = null;
    r._live = live; r._gest = null;
    // keep the soles roughly parallel to the ground
    for (var i = 0; i < 2; i++) F[i].rotation.x = -(H[i].rotation.x + K[i].rotation.x + r.rig.rotation.x) * 0.75;

    // the cat reacts: pops up & flattens its ears on jumps, opens its mouth to meow, squints when hurt
    var c = r.cat, u = c.userData, R = r.react;
    var jmp = R.jump, mw = R.meow, hurt = R.hurt, ch = R.cheer || 0, gl = R.glance || 0, gd = R.glanceDir || 1;
    mw = Math.max(mw, ch * (0.35 + 0.35 * Math.sin(t * 11)));
    if (u.inCarrier) c.position.y = r.catBaseY + jmp * 0.17 + mw * 0.12 + ch * (0.1 + Math.abs(Math.sin(t * 12)) * 0.05) + ((mode === 'run' || mode === 'idle') ? Math.abs(sn) * 0.025 : 0);
    u.head.rotation.x = -mw * 0.5 + jmp * 0.12;
    u.head.rotation.z = Math.sin(t * 3.1) * 0.09 * (1 - mw);
    u.head.rotation.y = Math.sin(t * 1.3) * 0.15 * (1 - jmp) * (1 - gl) + gl * gd * 0.95;
    u.head.rotation.z += gl * gd * -0.22; u.head.rotation.x -= gl * 0.12;
    for (var e = 0; e < 2; e++) {
      var sd = e ? 1 : -1;
      u.ears[e].rotation.x = -jmp * 0.95 - hurt * 0.7 + mw * 0.15 - ch * 0.35;
      u.ears[e].rotation.z = -sd * (jmp * 0.5 + hurt * 0.4) + Math.sin(t * 9 + e) * 0.04;
      r.rimPaws[e].position.y = 0.318 + jmp * (0.2 + e * 0.04) + mw * 0.08 + ch * (0.3 + Math.sin(t * 13 + e * 2.4) * 0.07);   // cheering: both paws shoot up and wave
      r.rimPaws[e].position.z = 0.182 + jmp * 0.06 + ch * 0.03;
      r.rimPaws[e].rotation.z = sd * ch * 0.5;
    }
    u.mouth.visible = mw > 0.04;
    u.mouth.scale.set(0.8, 0.12 + mw * 0.75, 0.5);
    u.tail.rotation.z = Math.sin(t * (7 + ch * 8)) * (0.35 + ch * 0.2); u.tail.rotation.x = Math.sin(t * 5) * 0.15;

    /* love: she nuzzles the hero's head & shoulder, eyes closed happy "^ ^", rosy cheeks, licks a cheek; a tap on her makes her lean into the finger and wag */
    var lv = R.love || 0, pk = R.pet || 0, lw = Math.max(lv, pk), on = lw > 0.3;
    u.blush[0].visible = u.blush[1].visible = lw > 0.12;
    u.shut = (u.shut || 0) + ((on ? 1 : 0) - (u.shut || 0)) * 0.25;                              // loved: the eyes close softly; startled: wide open; and she blinks
    u.look((1.06 + jmp * 0.18 + gl * 0.1) * (1 - hurt * 0.75) * (1 - u.shut) * u.blink(t));
    u.blushM.opacity = Math.min(0.62, lw * 0.75);
    var rub = Math.sin(t * 8.5), swp = Math.sin(t * 0.85);
    if (lw > 0.001) {
      u.head.rotation.y = u.head.rotation.y * (1 - lv) + (swp * 0.5 + rub * 0.07) * lv;          // leans toward the hero's head, sweeping across it, face still turned to us
      u.head.rotation.z += lv * (-swp * 0.34 + rub * 0.12);
      u.head.rotation.x = u.head.rotation.x * (1 - lv * 0.7) - lv * 0.14 + pk * 0.12;            // chin a little up to rub his cheek / forward into a petting hand
      var lick = Math.pow(Math.max(0, Math.sin(t * 4.6)), 4) * lv;
      if (lick > 0.05) { u.mouth.visible = true; u.mouth.scale.set(0.8, 0.14 + lick * 0.45, 0.5); }
      u.tail.rotation.z = Math.sin(t * (9 + pk * 10)) * (0.35 + lw * 0.3); u.tail.rotation.x += lw * 0.25;
      for (var q = 0; q < 2; q++) { r.rimPaws[q].position.y += lw * 0.05 + Math.max(0, Math.sin(t * 6 + q * 1.7)) * lv * 0.05; }
    }
    if (u.inCarrier) { c.rotation.x = -lv * 0.1 + pk * 0.08; c.rotation.z = -swp * lv * 0.12 + rub * lv * 0.035; }
    if (u.inCarrier) c.position.y += lw * (0.03 + Math.abs(rub) * 0.012) + pk * 0.05;
    u.head.position.z = u.hz + pk * 0.05; u.head.position.y = u.hy - pk * 0.02;
  };

  /* ---------- dogs (face -z, chase from behind) ---------- */
  Ent.createDog = function (variant) { return Beasts.dog(variant, smallParts); };           // sculpted in beasts.js
  /* the opening scene: w 0 = asleep on his belly, 1 = up on his feet and snarling; eye: how open his eyes are (dog 0 opens one first); ear: a listening ear; run: into the gallop */
  Ent.sleepDog = function (d, t, k, w, eye, ear, run, bark) {
    var L = d.legs, Lo = d.lowers, i, br = Math.sin(t * 2.1), z = 1 - w, m = function (a, b) { return a + (b - a) * w; };
    if (run > 0) { d.bark = bark; d.lunge = 0; d.bite = 0; Ent.animDog(d, t, k); }
    else {
      var sn = Math.sin(t * 9 + k) * 0.5 + 0.5;
      d.torso.position.y = m(0.31 + br * 0.012, 0.8); d.torso.rotation.x = m(0, 0.05) + Math.sin(w * Math.PI) * 0.28;             // front end first, then the back
      d.torso.scale.set(1 + br * 0.018 * z, 1 + br * 0.03 * z, 1);
      for (i = 0; i < 2; i++) { L[i].rotation.x = m(1.42, 0.08); Lo[i].rotation.x = m(0.12, -0.05); L[i + 2].rotation.x = m(1.3, -0.1); Lo[i + 2].rotation.x = m(-2.35, 0.1); d.paws[i].rotation.x = m(-1.25, 0); d.paws[i + 2].rotation.x = 0; }
      d.head.position.set(0, m(br * 0.008, 0.3), m(-0.8, -0.86)); d.head.rotation.set(m(0, 0.12), bark * d.side * 0.25 * w, m((k ? -1 : 1) * 0.10, 0));
      d.jaw.rotation.x = -(w * (0.2 + sn * 0.12) + bark * 0.55 * sn); d.jowl.position.y = -0.11 + bark * sn * 0.02;
      for (i = 0; i < 3; i++) d.tsegs[i].rotation.y = m(0.5 * (k ? -1 : 1), Math.sin(t * 5 - i) * 0.12);
      d.tail.rotation.x = m(0.45, 0.15);
      d.ears[0].rotation.set(-0.25 * w, 0, -m(0.12, d.ez + 0.1)); d.ears[1].rotation.set(-0.25 * w, 0, m(0.12, d.ez + 0.1));
      if (ear > 0) d.ears[1].rotation.z += (2.1 + Math.sin(t * 26) * 0.12) * ear * z;                                                // the ear pops up at the noise
    }
    for (i = 0; i < 2; i++) { var o = Math.max(k ? eye : i ? eye : Math.max(0, Math.min(1, w * 3)), run), a = Math.max(w, run); d.face(o * (0.85 - 0.02 * a), -0.12 + o * (k ? 0.35 : 0.56), i); }
  };
  Ent.animDog = function (d, t, k) {
    var ph = t * (d.bite ? 8 : 14) + k * 1.7, s = Math.sin(ph), c = Math.cos(ph), L = d.legs, Lo = d.lowers, b = d.bark;
    // gallop: front pair and rear pair in counter-phase with slight lag between left & right
    L[0].rotation.x = s * 0.85; L[1].rotation.x = Math.sin(ph + 0.5) * 0.85;
    L[2].rotation.x = -s * 0.8; L[3].rotation.x = -Math.sin(ph + 0.5) * 0.8;
    Lo[0].rotation.x = -Math.max(0, -c) * 1.3; Lo[1].rotation.x = -Math.max(0, -Math.cos(ph + 0.5)) * 1.3;
    Lo[2].rotation.x = Math.max(0, c) * 1.0; Lo[3].rotation.x = Math.max(0, Math.cos(ph + 0.5)) * 1.0;
    d.torso.position.y = 0.82 + Math.abs(c) * 0.14; d.torso.rotation.x = s * 0.09;
    for (var i = 0; i < d.tsegs.length; i++) d.tsegs[i].rotation.y = Math.sin(t * 18 - i * 0.7) * 0.45;
    var er = d.runEar, ea = er * 0.7;
    d.ears[0].rotation.z = -er + Math.sin(ph + 1) * ea * (1 - b) - b * ea; d.ears[1].rotation.z = er - Math.sin(ph + 1.3) * ea * (1 - b) + b * ea; d.tail.rotation.x = 0.4;
    d.jowl.position.y = -0.11 + Math.sin(ph * 2 + 0.6) * 0.012 + b * Math.sin(t * 30) * 0.01; for (i = 0; i < 4; i++) d.paws[i].rotation.x = Math.max(0, i < 2 ? -c : c) * -0.7;   // lips and paws follow the gallop
    d.ears[0].rotation.x = d.ears[1].rotation.x = Math.sin(ph) * 0.25 - b * 0.4;
    // bark: head turns to the side so the open mouth reads from the chase camera
    var lg = d.lunge || 0;
    d.head.rotation.y = d.side * b * 1.05; d.head.rotation.x = b * 0.35 - s * 0.06 + lg * 0.25;
    d.head.position.z = -0.8 - lg * 0.28; d.head.position.y = 0.36 - lg * 0.06;
    d.torso.rotation.x += lg * 0.22; d.torso.position.y -= lg * 0.12;
    d.jaw.rotation.x = -(0.34 + (Math.sin(t * 15 + k) * 0.5 + 0.5) * 0.16 + b * 0.7 + lg * 0.35);   // always snarling, wide open when barking / lunging
    if (d.bite) {                                   // caught him: shake the head and chomp, over and over
      var bs = Math.sin(t * 19 + k * 2.1), bk = bs * 0.5 + 0.5;
      d.head.rotation.x = 0.45 + bs * 0.3; d.head.rotation.y = -d.side * 0.55 + Math.sin(t * 13 + k) * 0.35;
      d.head.position.z = -0.8 - bk * 0.3; d.head.position.y = 0.36 - bk * 0.08;
      d.torso.rotation.x += 0.2 + bk * 0.12; d.torso.position.y += bk * 0.05;
      d.jaw.rotation.x = -(0.05 + bk * 0.85);
    }
  };

  /* ---------- story cinematic actors: a fish stall, a fish, and a free-roaming cat on four legs ---------- */
  function softShadow(r) {
    var m = new T.Mesh(new T.CircleGeometry(r, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.025; return m;
  }
  Ent.softShadow = softShadow;
  Ent.createFish = function (len, color) {
    var g = new T.Group(), body = new T.MeshLambertMaterial({ color: color || 0x6f9fc8 }), belly = lam(0xe4eef7), fin = lam(0x3f6c94);
    sph(0.5 * len, body, 0, 0, 0, g, 1, 0.34, 0.26);                               // body along +x
    sph(0.36 * len, belly, 0.02 * len, -0.06 * len, 0, g, 1, 0.3, 0.22);
    var tail = new T.Mesh(new T.ConeGeometry(0.24 * len, 0.34 * len, 3), fin); tail.rotation.z = Math.PI / 2; tail.position.x = -0.58 * len; tail.scale.z = 0.3; g.add(tail);
    var df = new T.Mesh(new T.ConeGeometry(0.1 * len, 0.2 * len, 3), fin); df.position.set(0, 0.17 * len, 0); df.scale.z = 0.3; g.add(df);
    sph(0.045 * len, 0xffffff, 0.34 * len, 0.04 * len, 0.1 * len, g); sph(0.026 * len, 0x111111, 0.35 * len, 0.04 * len, 0.12 * len, g);
    sph(0.045 * len, 0xffffff, 0.34 * len, 0.04 * len, -0.1 * len, g); sph(0.026 * len, 0x111111, 0.35 * len, 0.04 * len, -0.12 * len, g);
    g.userData.tail = tail; return g;
  };
  Ent.createStoryCat = function (skin) {
    var c = createCat(), u = c.userData; Ent.applySkin(c, skin);
    var fish = Ent.createFish(0.62, 0xe08a2e); fish.position.set(0, 0.03, 0.3); fish.rotation.y = Math.PI / 2; fish.visible = false; u.head.add(fish); u.fish = fish;
    var sh = softShadow(0.34); sh.position.y = -0.37; c.add(sh); return c;
  };

  /* ---------- obstacles ---------- */
  var T_CRATE, T_STRIPE, T_AWN, T_SLIDE, T_HAZ, T_SLIDEROAD, T_VAN, T_FOOD, GLOW_TEX, BEAM_TEX, RAY_TEX, STAR_TEX;
  function initTextures() {
    GLOW_TEX = canvasTex(128, 128, function (g) {
      var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    RAY_TEX = canvasTex(256, 256, function (g) {                                // light fanning out behind a power-up: wide and narrow rays that melt away before the edge
      g.translate(128, 128);
      for (var i = 0; i < 14; i++) {
        var a = i * Math.PI / 7, L = i % 2 ? 92 : 124, hw = i % 2 ? 0.075 : 0.13, gr = g.createRadialGradient(0, 0, 0, 0, 0, L);
        gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.45, 'rgba(255,250,225,.6)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - hw) * L, Math.sin(a - hw) * L); g.lineTo(Math.cos(a + hw) * L, Math.sin(a + hw) * L); g.closePath(); g.fill();
      }
      var c = g.createRadialGradient(0, 0, 0, 0, 0, 62); c.addColorStop(0, 'rgba(255,255,255,.95)'); c.addColorStop(0.5, 'rgba(255,250,225,.55)'); c.addColorStop(1, 'rgba(255,244,205,0)'); g.fillStyle = c; g.fillRect(-64, -64, 128, 128);
    });
    STAR_TEX = canvasTex(128, 128, function (g) {                               // the quick twinkle when a coin is picked up
      g.translate(64, 64);
      function star(R, q, col) { g.fillStyle = col; g.beginPath(); for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8, d = i % 2 ? R * q : i % 4 ? R * 0.62 : R; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.fill(); }
      star(62, 0.3, 'rgba(255,205,80,.75)'); star(50, 0.3, '#ffffff');
    });
    BEAM_TEX = canvasTex(4, 128, function (g) {
      var gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,.8)');
      g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    });
    T_CARRIER = canvasTex(128, 112, function (g, w, h) {
      g.fillStyle = '#3a2a1a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c98a2a'; g.lineWidth = 5; for (var x = 12; x < w; x += 18) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x, h - 6); g.stroke(); }
      g.strokeStyle = '#ffd27a'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#ff8fb0'; g.beginPath(); g.ellipse(64, 72, 10, 8, 0, 0, 7); g.fill();
      [[51, 58], [59, 53], [69, 53], [77, 58]].forEach(function (p) { g.beginPath(); g.ellipse(p[0], p[1], 4, 5, 0, 0, 7); g.fill(); });
    });
    T_VAN = arTex(256, 96, function (g, w, h) {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e63946'; g.fillRect(0, h - 18, w, 18);
      g.fillStyle = '#c98a3a'; g.fillRect(14, 18, 52, 44); g.fillStyle = '#a8692a'; g.fillRect(14, 18, 52, 8); g.fillStyle = '#e9c98f'; g.fillRect(36, 18, 8, 44);
      g.fillStyle = '#1d2b4a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; fitText(g, 'توصيل سريع', 172, 40, '900'); g.fillText('توصيل سريع', 162, 42);
    });
    T_FOOD = arTex(256, 96, function (g, w, h) {
      g.fillStyle = '#7a1f1f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffc83d'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = '#ffc83d'; fitText(g, 'أكلات بلدي', w - 34, 46, '900'); g.fillText('أكلات بلدي', w / 2, 38); g.fillStyle = '#ffffff'; fitText(g, 'طازة كل يوم', w - 60, 24, '700'); g.fillText('طازة كل يوم', w / 2, 74);
    });
    T_CRATE = canvasTex(128, 128, function (g, w, h) {
      g.fillStyle = '#b87a3d'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#c4864a' : '#a96d33'; g.fillRect(0, i * 32, w, 30); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, i * 32 + 30, w, 2); }
      g.strokeStyle = '#6b3d14'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      g.lineWidth = 8; g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.moveTo(w - 10, 10); g.lineTo(10, h - 10); g.stroke();
    });
    T_STRIPE = canvasTex(128, 32, function (g, w, h) {
      for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e63946'; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16, h); g.lineTo(i * 16 - 16, h); g.fill(); }
    });
    T_AWN = canvasTex(128, 32, function (g, w, h) {
      for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff7b29'; g.fillRect(i * 16, 0, 16, h); }
    });
    T_SLIDE = arTex(256, 180, function (g, w, h) {
      g.fillStyle = '#ffc83d'; g.fillRect(0, 0, w, h);
      for (var i = -2; i < 16; i++) { g.fillStyle = '#1d1d1d'; g.beginPath(); g.moveTo(i * 24, 0); g.lineTo(i * 24 + 12, 0); g.lineTo(i * 24 + 24, 18); g.lineTo(i * 24 + 12, 18); g.fill(); }
      g.fillRect(0, h - 6, w, 6);
      g.fillStyle = '#1d1d1d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; fitText(g, 'انزلق', w - 30, 66, '900'); g.fillText('انزلق', w / 2, 58);
      for (var a = 0; a < 3; a++) { var x = 58 + a * 70; g.beginPath(); g.moveTo(x - 26, 104); g.lineTo(x + 26, 104); g.lineTo(x, 150); g.closePath(); g.fill(); }
    });
    T_HAZ = canvasTex(32, 128, function (g, w, h) {
      g.fillStyle = '#ffc83d'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1d1d';
      for (var i = -1; i < 9; i++) { g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16 + 10); g.lineTo(w, i * 16 + 18); g.lineTo(0, i * 16 + 8); g.fill(); }
    });
    T_SLIDEROAD = canvasTex(128, 96, function (g, w, h) {
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,200,61,0.95)'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
      for (var k = 0; k < 2; k++) { var y = 22 + k * 40; g.beginPath(); g.moveTo(20, y); g.lineTo(64, y + 26); g.lineTo(108, y); g.stroke(); }
    });
  }

  // yellow chevrons painted on the road under every slide-under obstacle
  var slideDecalMat = null;
  function slideDecal(g, w) {
    slideDecalMat = slideDecalMat || new T.MeshBasicMaterial({ map: T_SLIDEROAD, transparent: true, depthWrite: false, opacity: 0.9 });
    var d = new T.Mesh(new T.PlaneGeometry(w, 1.5), slideDecalMat);
    d.rotation.x = -Math.PI / 2; d.position.set(0, 0.025, 0.9); d.renderOrder = 1; g.add(d);
  }
  /* headlight halos + light pools on the road: shared additive materials whose opacity follows the night factor (invisible by day) */
  function glowMats() {
    if (Ent.headGlowMat) return;
    var rt = canvasTex(64, 64, function (g, w, h) { var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,244,190,1)'); gr.addColorStop(0.35, 'rgba(255,220,130,.55)'); gr.addColorStop(1, 'rgba(255,200,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    Ent.headGlowMat = new T.MeshBasicMaterial({ map: rt, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false });
    Ent.beamMat = new T.MeshBasicMaterial({ map: rt, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: true });
  }
  function headlights(g, xs, y, z, beamLen) {
    glowMats();
    xs.forEach(function (x) {
      var h = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), Ent.headGlowMat); h.position.set(x, y, z + 0.06); g.add(h);
      var b = new T.Mesh(new T.PlaneGeometry(1.3, beamLen), Ent.beamMat); b.rotation.x = -Math.PI / 2; b.position.set(x, 0.04, z + beamLen / 2); b.renderOrder = 2; g.add(b);
    });
  }

  /* ---------- cartoon drivers: a seated figure with its own head (turns towards the hero, looks over the shoulder when passed) and a horn arm.
     Built into a group named 'drv' and added AFTER the vehicle's merge so head + arm can be animated per clone. Faces +z like the vehicle. ---------- */
  var DRV_SKIN = [0xf1c8a4, 0xd9a066, 0xb98050, 0x8d5a34], DRV_SHIRT = [0xf4f4f0, 0x2f6fd0, 0xc9302c, 0x58b368, 0xf2c94c, 0x7a5cbf, 0xe07b39, 0x37474f];
  var GLASS_M = null;
  function glassMat() { return GLASS_M || (GLASS_M = glossy(new T.MeshLambertMaterial({ color: 0x35536a, transparent: true, opacity: 0.28, depthWrite: false }), 0.75, true)); }
  function addDriver(g, sx, sy, sz, sc, di) {
    var skin = DRV_SKIN[di % 4], shirt = DRV_SHIRT[(di * 3 + 1) % DRV_SHIRT.length], hair = [0x17100c, 0x2a1a12, 0x0e0e0e, 0x3a2a1c][di % 4], dr = new T.Group();
    dr.name = 'drv'; dr.position.set(sx, sy, sz); dr.scale.setScalar(sc);
    var body = new T.Group(); dr.add(body);
    box(0.54, 0.62, 0.32, shirt, 0, 0.46, 0, body);                                   // torso
    box(0.5, 0.2, 0.5, 0x2a3040, 0, 0.08, 0.14, body);                                // lap
    box(0.14, 0.14, 0.52, shirt, -0.3, 0.6, 0.26, body); sph(0.08, skin, -0.3, 0.52, 0.55, body);   // left arm + hand on the wheel
    cyl(0.22, 0.22, 0.04, 0x1d1d22, 0, 0.55, 0.56, body, 14).rotation.x = 1.15;       // steering wheel
    mergeVC(mergeByMaterial(body), true);
    var arm = new T.Group(); arm.name = 'drvArm'; arm.position.set(0.3, 0.7, 0.05); arm.rotation.x = 0.55; dr.add(arm);
    box(0.14, 0.14, 0.5, shirt, 0, 0, 0.25, arm); sph(0.085, skin, 0, 0, 0.52, arm);   // right arm (presses the horn)
    mergeVC(mergeByMaterial(arm), true);
    var head = new T.Group(); head.name = 'drvHead'; head.position.set(0, 0.86, 0.02); dr.add(head);
    sph(0.25, skin, 0, 0.22, 0, head, 1, 1.08, 1);                                    // big cartoon head
    sph(0.05, skin, 0, 0.18, 0.25, head);                                              // nose
    sph(0.05, skin, -0.25, 0.2, 0, head); sph(0.05, skin, 0.25, 0.2, 0, head);         // ears
    if (di % 2 === 0) {                                                                // sunglasses
      box(0.46, 0.09, 0.07, 0x0c0c10, 0, 0.28, 0.22, head); box(0.17, 0.12, 0.05, 0x14141a, -0.12, 0.27, 0.245, head); box(0.17, 0.12, 0.05, 0x14141a, 0.12, 0.27, 0.245, head);
    } else {
      sph(0.045, 0xffffff, -0.1, 0.28, 0.21, head); sph(0.045, 0xffffff, 0.1, 0.28, 0.21, head); sph(0.022, 0x1a1a1a, -0.1, 0.28, 0.25, head); sph(0.022, 0x1a1a1a, 0.1, 0.28, 0.25, head);
    }
    if (di % 4 === 1 || di % 4 === 3) box(0.26, 0.055, 0.06, hair, 0, 0.1, 0.235, head);   // moustache
    box(0.16, 0.035, 0.05, 0x7a2a22, 0, 0.03, 0.235, head);                            // smile
    if (di % 4 === 0) { cyl(0.255, 0.26, 0.14, 0x2f6fd0, 0, 0.43, 0, head, 14); box(0.3, 0.03, 0.2, 0x2f6fd0, 0, 0.38, 0.27, head); }   // cap
    else if (di % 4 === 2) { cyl(0.2, 0.24, 0.16, 0xffffff, 0, 0.45, 0, head, 14); }                                                   // white skull cap
    else { var hr = new T.Mesh(new T.SphereGeometry(0.255, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(hair)); hr.position.set(0, 0.26, -0.01); head.add(hr); }
    mergeVC(mergeByMaterial(head), true);
    g.add(dr); return dr;
  }

  /* ---------- vehicle lighting + moving parts (added after the merge so each clone can animate its own copy) ----------
     body group (bounces / rolls on its springs), spinning axles, amber blinkers (+x side / -x side), red tail lights + a red pool on the road behind,
     and two hidden high-beam flare sprites. Per-clone materials are created in Ent.createObstacle. */
  /* car-body helpers: a side outline [z, y] extruded across the car with softened edges, slanted glass, round lamps */
  function profG(pts, W, bev, holes) {
    var sh = new T.Shape(); pts.forEach(function (p, i) { if (i) { if (p.length > 2) sh.absarc(p[0], p[1], p[2], p[3], p[4], p[5]); else sh.lineTo(p[0], p[1]); } else sh.moveTo(p[0], p[1]); });
    var g = new T.ExtrudeGeometry(sh, { depth: W - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 7 });
    g.translate(0, 0, -(W - bev * 2) / 2); g.rotateY(-Math.PI / 2); var n = g.attributes.position.count, ix = []; for (var i = 0; i < n; i++) ix.push(i); g.setIndex(ix); crease(g, 0.72); return g;
  }
  /* round the shading over soft edges (keeps real corners sharp), so panels read as pressed metal */
  function crease(g, lim) {
    var p = g.attributes.position.array, n = p.length / 3, fn = [], map = {}, N = new Float32Array(p.length), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), i, k;
    for (i = 0; i < n; i += 3) { a.fromArray(p, i * 3); b.fromArray(p, i * 3 + 3).sub(a); c.fromArray(p, i * 3 + 6).sub(a); b.cross(c); var len = b.length() || 1; fn.push([b.x, b.y, b.z, len]); for (k = 0; k < 3; k++) { var q = (i + k) * 3, key = Math.round(p[q] * 500) + '_' + Math.round(p[q + 1] * 500) + '_' + Math.round(p[q + 2] * 500); (map[key] = map[key] || []).push(i + k); } }
    Object.keys(map).forEach(function (key) { var L = map[key]; L.forEach(function (v) { var f = fn[(v / 3) | 0], x = 0, y = 0, z = 0; L.forEach(function (w) { var h = fn[(w / 3) | 0]; if ((f[0] * h[0] + f[1] * h[1] + f[2] * h[2]) / (f[3] * h[3]) > lim) { x += h[0]; y += h[1]; z += h[2]; } }); var l = Math.sqrt(x * x + y * y + z * z) || 1; N[v * 3] = x / l; N[v * 3 + 1] = y / l; N[v * 3 + 2] = z / l; }); });
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
  }
  /* lacquer and glass: the panel mirrors the sky, the horizon and the sun, more strongly at glancing angles */
  var GLOSS = { value: 1 }, carVC = null;
  function glossy(m, amt, glass) {
    m.userData.keep = true; m.customProgramCacheKey = function () { return 'gloss' + amt + (glass ? 'g' : ''); };
    m.onBeforeCompile = function (o) {
      o.uniforms.uDay = GLOSS;
      o.fragmentShader = 'uniform float uDay;\n' + o.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n vec3 cV = normalize(vViewPosition); vec3 cW = inverseTransformDirection(reflect(-cV, normal), viewMatrix); float cF = pow(1.0 - clamp(dot(normal, cV), 0.0, 1.0), 3.0);\n' +
        ' float street = 0.16 + 0.1 * step(0.35, fract(cW.z * 2.3)) + 0.07 * step(0.6, fract(cW.z * 5.1 + 0.3)); vec3 sky = mix(vec3(0.95, 0.96, 0.97), vec3(0.3, 0.56, 0.92), smoothstep(0.1, 0.75, cW.y)); vec3 low = mix(vec3(0.62, 0.52, 0.42), vec3(0.13, 0.13, 0.14), smoothstep(0.02, -0.12, cW.y));\n' +
        ' vec3 env = mix(low, sky, smoothstep(street - 0.03, street + 0.05, cW.y)); float sunS = pow(max(dot(cW, normalize(vec3(-5.0, 12.0, 8.0))), 0.0), 90.0);\n' +
        ' float cK = ' + amt.toFixed(2) + ' * (' + (glass ? '0.22 + 0.78' : '0.05 + 0.95') + ' * cF); gl_FragColor.rgb = mix(gl_FragColor.rgb, env * mix(0.12, 1.0, uDay), cK) + vec3(1.0, 0.95, 0.85) * sunS * uDay * ' + (glass ? '0.9' : '0.55') + ';\n' + (glass ? ' gl_FragColor.a = clamp(gl_FragColor.a + cK * 0.9 + sunS * uDay, 0.0, 1.0);\n' : '')); };
    return m;
  }
  function prof(pts, W, bev, c, p) { var m = new T.Mesh(profG(pts, W, bev), mat(c)); p.add(m); return m; }
  function bar(x, z0, y0, z1, y1, w, c, p) { var dz = z1 - z0, dy = y1 - y0, m = box(w, Math.sqrt(dz * dz + dy * dy), w, c, x, (y0 + y1) / 2, (z0 + z1) / 2, p); m.rotation.x = Math.atan2(dz, dy); return m; }
  function lampF(x, y, z, r, p) { cyl(r * 1.22, r * 1.22, 0.05, 0xd5dae0, x, y, z, p, 14).rotation.x = Math.PI / 2; cyl(r, r, 0.08, 0xfff2b8, x, y, z + 0.01, p, 14).rotation.x = Math.PI / 2; }
  function shine() {}                                                    // (the glass now makes its own reflections)
  var plateM = null, motoGlow = null, MOTO_K = 1.38;
  function plate(y, z, p) {                                             // Egyptian number plate: blue strip with "مصر", the digits below
    if (!plateM) plateM = new T.MeshLambertMaterial({ map: arTex(128, 48, function (c, w, h) { c.fillStyle = '#f7f7f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#3f8fd0'; c.fillRect(0, 0, w, 15); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 13px Cairo, Arial'; c.fillText('مصر   EGYPT', w / 2, 8); c.fillStyle = '#15171c'; c.font = '900 25px Cairo, Arial'; c.fillText('٢٧٤١  م ن', w / 2, 33); c.strokeStyle = '#15171c'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2); }) });
    box(0.54, 0.2, 0.02, 0x23262d, 0, y, z - Math.sign(z) * 0.008, p); var m = new T.Mesh(boxG(0.5, 0.17, 0.02), plateM); m.position.set(0, y, z); p.add(m);
  }
  function headL(x, y, z, w, h, p) {                                     // wrap-round headlamp: dark housing, two chrome reflectors with lit cores
    box(w, h, 0.07, 0x2a2e36, x, y, z - 0.02, p); [-0.24, 0.24].forEach(function (q) { cyl(h * 0.42, h * 0.42, 0.05, 0xdfe5ec, x + q * w, y, z + 0.01, p, 14).rotation.x = Math.PI / 2; cyl(h * 0.27, h * 0.27, 0.06, 0xfffbe6, x + q * w, y, z + 0.015, p, 12).rotation.x = Math.PI / 2; });
    box(w + 0.03, 0.02, 0.09, 0xd5dae0, x, y + h / 2 + 0.01, z - 0.02, p);
  }
  function arch(x, r, z, p) { var a = new T.Mesh(geoCache['arch' + r] || (geoCache['arch' + r] = new T.TorusGeometry(r, 0.035, 5, 14, Math.PI)), lam(0x1d2026)); a.position.set(x, 0.4, z); a.rotation.y = Math.PI / 2; p.add(a); }
  function mirror(x, y, z, c, p) { var q = Math.sign(x); box(0.12, 0.035, 0.05, 0x23262d, x, y - 0.05, z, p); sph(0.11, c, x + q * 0.12, y + 0.01, z, p, 1.0, 0.75, 0.7); box(0.15, 0.11, 0.015, 0xaec4d4, x + q * 0.12, y + 0.01, z - 0.075, p); }
  /* a proper three-box saloon: rounded wings with wheel arches, sloping bonnet, slanted windscreen, real glass all round (faces +z) */
  function saloon(g, paint, lower) {
    var P = Math.PI, gl = glassMat(), DK = 0x23262d, CH = 0xd5dae0;
    prof([[-2.1, 0.36], [-1.76, 0.34], [-1.3, 0.4, 0.45, P, 0, true], [0.86, 0.32], [1.3, 0.4, 0.45, P, 0, true], [2.08, 0.34], [2.18, 0.46], [2.17, 0.68], [2.08, 0.84], [1.86, 0.93], [1.5, 0.99], [1.02, 1.05], [-1.42, 1.09], [-1.86, 1.08], [-2.1, 1.02], [-2.18, 0.84], [-2.19, 0.52]], 1.9, 0.09, paint, g);
    box(1.62, 0.42, 3.0, 0x101216, 0, 0.56, 0, g);                                                      // dark underbody seen through the arches
    prof([[-1.52, 1.04], [1.12, 1.03], [0.86, 1.28], [0.42, 1.68], [0.3, 1.75], [-0.92, 1.76], [-1.06, 1.7]], 1.56, 0, gl, g);       // low, raked glasshouse
    prof([[-1.12, 1.71], [-0.98, 1.785], [-0.5, 1.83], [0.1, 1.82], [0.42, 1.74], [0.34, 1.72]], 1.5, 0.05, paint, g);        // curved roof skin
    [-0.77, 0.77].forEach(function (x) { bar(x, 1.12, 1.03, 0.38, 1.75, 0.075, paint, g); bar(x, -1.54, 1.05, -1.04, 1.75, 0.13, paint, g); bar(x, -0.26, 1.05, -0.3, 1.77, 0.07, DK, g); bar(x, 0.42, 1.76, -1.06, 1.76, 0.07, paint, g);
      var q = Math.sign(x);
      box(0.02, 0.02, 2.62, CH, q * 0.945, 1.055, -0.2, g);                                            // chrome line under the windows
      box(0.025, 0.055, 2.0, lower || DK, q * 0.95, 0.56, 0, g);                                       // rubbing strip
      [0.78, -0.28, -1.0].forEach(function (z, n) { var dg = box(0.014, n === 2 ? 0.34 : 0.6, 0.018, DK, q * 0.951, n === 2 ? 0.88 : 0.74, z, g); if (n === 2) dg.rotation.x = 0.5; });   // door gaps
      box(0.045, 0.035, 0.17, CH, q * 0.955, 0.93, -0.08, g); box(0.045, 0.035, 0.17, CH, q * 0.955, 0.93, -0.8, g);       // door handles
      arch(q * 0.945, 0.465, 1.3, g); arch(q * 0.945, 0.465, -1.3, g); mirror(q * 0.93, 1.13, 0.8, paint, g);
      headL(q * 0.65, 0.74, 2.14, 0.42, 0.17, g); cyl(0.055, 0.055, 0.04, 0xfff3c8, q * 0.66, 0.46, 2.265, g, 10).rotation.x = P / 2;      // headlamps, fog lamps
      box(0.4, 0.17, 0.06, 0x7a0f14, q * 0.68, 0.84, -2.165, g); box(0.1, 0.15, 0.07, 0xf6e6e0, q * 0.55, 0.84, -2.167, g);         // tail clusters
      box(0.03, 0.03, 0.62, DK, q * 0.32, 1.075, 1.02, g).rotation.y = q * 1.1; });                    // wipers
    prof([[2.12, 0.58], [2.2, 0.58], [2.18, 0.82], [2.1, 0.82]], 0.78, 0.02, 0x15171c, g); for (var i = 0; i < 4; i++) box(0.74, 0.018, 0.03, CH, 0, 0.625 + i * 0.05, 2.2, g); cyl(0.055, 0.055, 0.03, CH, 0, 0.71, 2.215, g, 12).rotation.x = P / 2;   // grille and badge
    [1, -1].forEach(function (q) { prof(q > 0 ? [[2.08, 0.32], [2.23, 0.34], [2.27, 0.44], [2.24, 0.56], [2.08, 0.56]] : [[-2.08, 0.32], [-2.08, 0.58], [-2.24, 0.58], [-2.27, 0.44], [-2.23, 0.34]], 1.94, 0.03, lower || paint, g); box(1.2, 0.09, 0.02, 0x15171c, 0, 0.4, q * 2.272, g); plate(0.5, q * 2.28, g); });
    cyl(0.04, 0.04, 0.16, 0x9aa3ae, -0.55, 0.3, -2.25, g, 8).rotation.x = P / 2; cyl(0.008, 0.012, 0.5, DK, 0.6, 1.98, -0.85, g, 5).rotation.x = -0.35;                    // exhaust, aerial
    box(1.46, 0.1, 0.34, DK, 0, 1.03, 0.78, g); box(1.4, 0.44, 0.2, 0x3a332c, 0, 1.12, -0.95, g); [-0.4, 0.4].forEach(function (x) { box(0.46, 0.52, 0.12, 0x3a332c, x, 1.1, -0.2, g); box(0.24, 0.13, 0.1, 0x3a332c, x, 1.43, -0.22, g); });       // dashboard, seats
  }
  /* the cab of a van / ambulance: short sloping nose, big slanted windscreen */
  function truckCab(g, rm, rg) {                                         // the lorry's cab, shared by the goods lorry and the one that carries boats
      prof([[1.74, 0.62], [3.32, 0.62], [3.38, 0.8], [3.36, 1.3], [3.26, 1.64], [1.74, 1.64]], 2.0, 0.07, rm, g);     // cab
      prof([[1.84, 1.62], [3.2, 1.62], [2.98, 2.56], [1.84, 2.56]], 1.78, 0, rg, g);
      prof([[1.72, 2.54], [3.14, 2.54], [2.96, 2.72], [1.72, 2.74]], 1.94, 0.05, rm, g);
      [-0.9, 0.9].forEach(function (x) { bar(x, 3.23, 1.6, 3.0, 2.58, 0.1, rm, g); bar(x, 1.84, 1.6, 1.84, 2.58, 0.14, rm, g); box(0.1, 0.4, 0.16, 0x23262d, x * 1.2, 2.05, 3.2, g); headL(x * 0.78, 0.98, 3.37, 0.42, 0.24, g); });
      box(1.0, 0.36, 0.05, 0x23262d, 0, 1.1, 3.37, g); for (var gb = 0; gb < 3; gb++) box(0.98, 0.03, 0.06, 0xc9ced6, 0, 1.0 + gb * 0.1, 3.38, g);
      box(1.7, 0.1, 0.4, 0x23262d, 0, 1.66, 2.95, g); shine(-0.36, 2.09, 3.13, 0.22, 0.8, -0.23, g); shine(-0.05, 2.09, 3.13, 0.08, 0.8, -0.23, g);
  }
  function vanCab(g, paint) {
    var gl = glassMat(), DK = 0x23262d, P = Math.PI;
    prof([[0.4, 0.5], [1.22, 0.5], [1.7, 0.46, 0.5, P, 0, true], [2.3, 0.5], [2.38, 0.66], [2.36, 1.0], [2.12, 1.3], [0.4, 1.34]], 1.94, 0.07, paint, g);
    prof([[0.5, 1.32], [2.08, 1.3], [1.72, 2.3], [0.5, 2.3]], 1.72, 0, gl, g);
    prof([[0.4, 2.28], [1.82, 2.28], [1.6, 2.44], [0.4, 2.46]], 1.86, 0.05, paint, g);
    [-0.87, 0.87].forEach(function (x) { bar(x, 2.11, 1.28, 1.74, 2.32, 0.1, paint, g); bar(x, 0.52, 1.28, 0.52, 2.32, 0.14, paint, g);
      box(0.02, 0.72, 0.025, DK, x * 1.12, 0.96, 0.62, g); box(0.05, 0.05, 0.2, 0xc9ced6, x * 1.125, 1.16, 0.8, g);
      box(0.1, 0.3, 0.16, DK, x * 1.22, 1.62, 1.98, g); headL(x * 0.76, 0.92, 2.36, 0.4, 0.2, g); arch(Math.sign(x) * 0.965, 0.51, 1.7, g); box(0.03, 0.03, 0.66, DK, x * 0.4, 1.36, 2.04, g).rotation.y = Math.sign(x) * 1.15; });
    prof([[2.32, 0.8], [2.4, 0.8], [2.39, 1.04], [2.31, 1.04]], 0.86, 0.02, 0x15171c, g); for (var vg = 0; vg < 3; vg++) box(0.8, 0.02, 0.03, 0xd5dae0, 0, 0.86 + vg * 0.06, 2.405, g); box(1.6, 0.1, 0.4, DK, 0, 1.36, 1.8, g);
    prof([[2.26, 0.44], [2.46, 0.44], [2.46, 0.64], [2.26, 0.64]], 1.98, 0.03, 0x3a3f49, g); plate(0.56, 2.475, g); cyl(0.06, 0.06, 0.03, 0xfff3c8, -0.72, 0.54, 2.47, g, 10).rotation.x = P / 2; cyl(0.06, 0.06, 0.03, 0xfff3c8, 0.72, 0.54, 2.47, g, 10).rotation.x = P / 2;
    shine(-0.36, 1.8, 1.94, 0.22, 0.84, -0.35, g); shine(-0.05, 1.8, 1.94, 0.08, 0.84, -0.35, g);
  }
  function addVehicleFX(g, rig, hit, czShift) {
    var body = new T.Group(); body.name = 'vbody';
    g.children.slice().forEach(function (c) { body.add(c); });
    g.add(body);
    var hz = hit.halfD, lx = rig.lamp, ly = rig.ly + (rig.bl == null ? 0.32 : rig.bl);
    var amber = new T.MeshBasicMaterial({ color: 0x4a3000 });
    function lampSet(sign, name) {
      var grp = new T.Group();
      box(0.17, 0.09, 0.04, amber, sign * lx, ly, hz + 0.01, grp); box(0.17, 0.09, 0.04, amber, sign * lx, ly, -hz - 0.02, grp);
      mergeByMaterial(grp); var m = grp.children[0]; m.name = name; body.add(m);
    }
    lampSet(1, 'blP'); lampSet(-1, 'blN');
    var tg = new T.Group(), red = new T.MeshBasicMaterial({ color: 0x5a0c0c });
    box(0.32, 0.15, 0.05, red, -lx * 0.85, rig.ly + 0.08, -hz - 0.03, tg); box(0.32, 0.15, 0.05, red, lx * 0.85, rig.ly + 0.08, -hz - 0.03, tg);
    mergeByMaterial(tg); tg.children[0].name = 'tail'; body.add(tg.children[0]);
    var pool = new T.Mesh(new T.PlaneGeometry(lx * 2.2, 2.6), new T.MeshBasicMaterial({ map: glowTex2(), color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: true }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.05, -hz - 1.3); pool.renderOrder = 2; pool.name = 'tailPool'; body.add(pool);
    rig.lights.forEach(function (x) {
      var sp = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX, color: 0xfff6d0, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
      sp.position.set(x, rig.ly, hz + 0.2); sp.scale.setScalar(3.4); sp.name = 'hflash'; body.add(sp);
    });
    var hubM = lam(0xc9ced8), tireM = lam(0x1a1a1f);
    rig.ax.forEach(function (a) {
      var ag = new T.Group(); ag.name = 'axle'; ag.userData.r = a.r; ag.position.set(0, a.r, a.z + czShift);
      a.xs.forEach(function (x) {
        var tk = 'ty' + a.r + ',' + a.w, h2 = a.w / 2, w = new T.Mesh(geoCache[tk] || (geoCache[tk] = new T.LatheGeometry([[a.r * 0.6, -h2], [a.r * 0.88, -h2], [a.r * 0.98, -h2 * 0.7], [a.r, -h2 * 0.3], [a.r, h2 * 0.3], [a.r * 0.98, h2 * 0.7], [a.r * 0.88, h2], [a.r * 0.6, h2]].map(function (q) { return new T.Vector2(q[0], q[1]); }), 18)), tireM); w.position.set(x, 0, 0); w.rotation.z = Math.PI / 2; ag.add(w);
        var rm = cyl(a.r * 0.66, a.r * 0.66, a.w + 0.02, 0x3a3e47, x, 0, 0, ag, 14); rm.rotation.z = Math.PI / 2;
        for (var sp5 = 0; sp5 < 5; sp5++) { var an5 = sp5 / 5 * Math.PI * 2, sk5 = box(a.w + 0.05, a.r * 0.62, a.r * 0.2, hubM, x, Math.cos(an5) * a.r * 0.32, Math.sin(an5) * a.r * 0.32, ag); sk5.rotation.x = an5; }   // five-spoke rims, so the spin reads
        var hc = cyl(a.r * 0.17, a.r * 0.17, a.w + 0.09, hubM, x, 0, 0, ag, 8); hc.rotation.z = Math.PI / 2;
      });
      mergeByMaterial(ag); g.add(ag);
    });
    return body;
  }
  var GT2 = null;
  function glowTex2() { return GT2 || (GT2 = canvasTex(64, 64, function (g) { var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); })); }
  var VAN_COLORS = [0xf2c94c, 0x4a90d9, 0xe35d6a, 0x58b368, 0xf2f2f2, 0xa66cd1];
  var _hay = null, _stripesR = {};
  function hayTex() {
    return _hay || (_hay = canvasTex(128, 64, function (g, w, h) {
      g.fillStyle = '#d9b456'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 520; i++) { g.strokeStyle = pick(['#f0d37a', '#c49a3e', '#e8c66a', '#a8803a']); g.lineWidth = 1; var x = Math.random() * w, y = Math.random() * h, a = rnd(-0.5, 0.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); g.stroke(); }
    }));
  }
  function stripeTexR(c1, c2) {
    var k = c1 + c2;
    return _stripesR[k] || (_stripesR[k] = canvasTex(64, 16, function (g) { for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * 8, 0, 8, 16); } }));
  }
  /* Railway Road: the big green-and-cream Egyptian passenger train (model 1 of the design sheet). The front of the train (headlights) faces the runner (+z). */
  var TR_GREEN = 0x1d6b4a, TR_CREAM = 0xefe6cf, TR_GOLD = 0xf2c14e, TR_RED = 0xd33a2c, TR_GLASS = 0x9fd3ee, TR_DARK = 0x1f1f24, TR_LEN_CAR = 8.4, TR_LEN_LOCO = 6.0;
  function trainWheels(g, zc, nAx, r) {
    for (var i = 0; i < nAx; i++) for (var sx = -1; sx <= 1; sx += 2) { var w = cyl(r, r, 0.12, TR_DARK, sx * 0.78, r, zc + (i - (nAx - 1) / 2) * 0.95, g, 14); w.rotation.z = Math.PI / 2; box(0.14, 0.12, 0.12, 0xb9bec6, sx * 0.78, r, zc + (i - (nAx - 1) / 2) * 0.95, g); }
    box(2.0, 0.16, (nAx - 1) * 0.95 + 0.7, 0x3a3a42, 0, r + 0.12, zc, g);
  }
  /* the look of the trains: one livery = main colour + darker shade; the sides, the windscreen and the nose are drawn once on canvases and shared by every train */
  var TR_LIV = [{ c: '#1d6b4a', d: '#124a33', h: TR_GREEN, no: '3009' }, { c: '#b8322a', d: '#7d1d19', h: 0xb8322a, no: '2114' }], trTex = {}, trGlow = null;
  function trMat(key, w, h, draw, basic) { return trTex[key] || (trTex[key] = new (basic ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ map: arTex(w, h, draw) })); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function trainPaint(c, w, h, L) {                                       // shared paintwork: cream above, livery colour below, gold line, soft light from the roof edge
    c.fillStyle = '#f3ead2'; c.fillRect(0, 0, w, h); c.fillStyle = L.c; c.fillRect(0, h * 0.62, w, h * 0.38); c.fillStyle = L.d; c.fillRect(0, h * 0.93, w, h * 0.07);
    c.fillStyle = '#f2c14e'; c.fillRect(0, h * 0.59, w, h * 0.035); c.fillStyle = L.c; c.fillRect(0, 0, w, h * 0.075);
    var q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,.28)'); q.addColorStop(0.3, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = q; c.fillRect(0, 0, w, h);
  }
  function trainGlass(c, x, y, w, h) {                                    // a window: dark rubber, blue glass, two bright reflections
    c.fillStyle = '#20262e'; rr(c, x - 5, y - 5, w + 10, h + 10, 12); c.fill(); var q = c.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#cdeaf8'); q.addColorStop(0.55, '#7fb9d8'); q.addColorStop(1, '#4c7f9e'); c.fillStyle = q; rr(c, x, y, w, h, 8); c.fill();
  }
  function trainShineC(c, x, y, w, h) { c.save(); rr(c, x, y, w, h, 8); c.clip(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.moveTo(x + w * 0.12, y + h); c.lineTo(x + w * 0.45, y); c.lineTo(x + w * 0.66, y); c.lineTo(x + w * 0.33, y + h); c.fill(); c.restore(); }
  function trainHead(c, x, y, r, skin, shirt, cap) { c.fillStyle = shirt; rr(c, x - r * 1.7, y + r * 0.9, r * 3.4, r * 3, r); c.fill(); c.fillStyle = skin; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = cap; c.beginPath(); c.arc(x, y - r * 0.18, r * 1.04, Math.PI, 0); c.fill(); }
  function trainSideCar(li) { var L = TR_LIV[li]; return trMat('car' + li, 1024, 256, function (c, w, h) {
    trainPaint(c, w, h, L); var SK = ['#c98e62', '#e0ab80', '#a86f48'], SH = ['#e4572e', '#2e86ab', '#f2c14e', '#7a4ea3', '#4caf6d'], CP = ['#2a1c14', '#1b1b20', '#f4efe4', '#5a3a22'];
    [44, 900].forEach(function (x) { c.fillStyle = '#d9b45a'; rr(c, x, 42, 80, 204, 10); c.fill(); c.strokeStyle = '#8c6a22'; c.lineWidth = 4; c.stroke(); trainGlass(c, x + 18, 60, 44, 70); trainShineC(c, x + 18, 60, 44, 70); c.fillStyle = '#8c6a22'; c.fillRect(x + 62, 160, 7, 30); });
    for (var i = 0; i < 7; i++) { var x = 152 + i * 105; trainGlass(c, x, 50, 82, 78); c.save(); rr(c, x, 50, 82, 78, 8); c.clip(); c.fillStyle = 'rgba(214,72,56,.85)'; c.fillRect(x, 50, 12, 78); c.fillRect(x + 70, 50, 12, 78); if (i % 3 !== 1) trainHead(c, x + 40, 98, 13, SK[i % 3], SH[i % 5], CP[i % 4]); c.restore(); trainShineC(c, x, 50, 82, 78); }
    c.fillStyle = '#fff6dc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; fitText(c, 'سكة حديد مياو', 420, 48, '900'); c.fillText('سكة حديد مياو', w / 2, 202); c.fillStyle = '#f2c14e'; c.fillRect(200, 199, 70, 6); c.fillRect(754, 199, 70, 6);
  }); }
  function trainSideLoco() { var L = TR_LIV[0]; return trMat('loco', 512, 256, function (c, w, h) {
    c.fillStyle = L.c; c.fillRect(0, 0, w, h); c.fillStyle = '#f3ead2'; c.fillRect(0, h * 0.62, w, h * 0.2); c.fillStyle = '#f2c14e'; c.fillRect(0, h * 0.585, w, h * 0.035); c.fillRect(0, h * 0.82, w, h * 0.035); c.fillStyle = L.d; c.fillRect(0, h * 0.93, w, h * 0.07);
    for (var k = 0; k < 2; k++) { var x = 40 + k * 150; c.fillStyle = L.d; rr(c, x, 34, 124, 96, 8); c.fill(); for (var i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#0c3323' : '#3a8a66'; c.fillRect(x + 8, 42 + i * 10.4, 108, 5); } }
    c.fillStyle = '#d9b45a'; rr(c, 380, 28, 84, 212, 10); c.fill(); c.strokeStyle = '#8c6a22'; c.lineWidth = 4; c.stroke(); trainGlass(c, 398, 44, 48, 72); trainShineC(c, 398, 44, 48, 72); c.fillStyle = '#8c6a22'; c.fillRect(392, 160, 7, 30);
    c.fillStyle = L.c; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 40px Cairo, Arial, sans-serif'; c.fillText(L.no, 190, 186);
  }); }
  function trainNose(li) { var L = TR_LIV[li]; return trMat('nose' + li, 512, 220, function (c, w, h) {       // the painted front under the windscreen: livery colour with two gold-and-cream wings meeting at the number
    var q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, L.c); q.addColorStop(1, L.d); c.fillStyle = q; c.fillRect(0, 0, w, h);
    [['#f3ead2', 0, 44], ['#f2c14e', 52, 18]].forEach(function (b) { c.fillStyle = b[0]; c.beginPath(); c.moveTo(0, 8 + b[1]); c.lineTo(w / 2, 92 + b[1]); c.lineTo(w, 8 + b[1]); c.lineTo(w, 8 + b[1] + b[2]); c.lineTo(w / 2, 92 + b[1] + b[2]); c.lineTo(0, 8 + b[1] + b[2]); c.fill(); });
    c.fillStyle = '#16181d'; rr(c, w / 2 - 74, 74, 148, 66, 12); c.fill(); c.strokeStyle = '#f2c14e'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 50px Cairo, Arial, sans-serif'; c.fillText(L.no, w / 2, 110);
  }); }
  function trainScreen(li) { var L = TR_LIV[li]; return trMat('screen' + li, 512, 256, function (c, w, h) {             // the cab: two separate windows in the painted steel with a wide post between them, the driver and his mate, wipers
    c.fillStyle = L.c; c.fillRect(0, 0, w, h); c.fillStyle = '#16181d'; c.fillRect(0, 0, w, 52); c.fillStyle = '#f2c14e'; c.fillRect(w / 2 - 30, 52, 9, h); c.fillRect(w / 2 + 21, 52, 9, h);
    [[34, 1], [298, 0]].forEach(function (a) { trainGlass(c, a[0], 72, 180, 150); c.save(); rr(c, a[0], 72, 180, 150, 8); c.clip(); trainHead(c, a[0] + 90, 164, 34, a[1] ? '#c98e62' : '#a86f48', a[1] ? '#2f5f9e' : '#e9e2d0', a[1] ? '#1f3350' : '#2a1c14');
      if (a[1]) { c.fillStyle = '#f2c14e'; c.fillRect(a[0] + 56, 153, 68, 6); } c.fillStyle = '#16181d'; c.beginPath(); c.arc(a[0] + 78, 170, 4, 0, 7); c.arc(a[0] + 102, 170, 4, 0, 7); c.fill(); c.strokeStyle = '#16181d'; c.lineWidth = 4; c.beginPath(); c.arc(a[0] + 90, 176, 11, 0.5, 2.64); c.stroke(); c.restore(); trainShineC(c, a[0], 72, 180, 150); c.strokeStyle = '#16181d'; c.lineWidth = 7; c.beginPath(); c.moveTo(a[0] + 20, 224); c.lineTo(a[0] + 60, 150); c.stroke(); });
  }); }
  function trainSign() { return trMat('sign', 384, 64, function (c, w, h) { c.fillStyle = '#120d06'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb52e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; fitText(c, 'القاهرة - أسوان', w - 24, 46, '900'); c.fillText('القاهرة - أسوان', w / 2, h / 2 + 2); }, true); }
  function trPlane(w, h, m, x, y, z, g) { var p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); g.add(p); return p; }
  function trainFront(g, zf, li) {                                        // everything on the face of a train, zf = its nose; the body profile below follows the same slope
    var WH = glow(0xfffbe6), k, q, tilt = 0.4964, dark = 0x1a1c21;
    trPlane(2.6, 1.1, trainNose(li), 0, 1.3, zf + 0.065, g);
    var sc = trPlane(2.56, 1.3, trainScreen(li), 0, 2.62, zf - 0.51, g); sc.rotation.x = -tilt; var sn = trPlane(1.5, 0.23, trainSign(), 0, 3.08, zf - 0.755, g); sn.rotation.x = -tilt;
    trGlow = trGlow || new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, map: canvasTex(64, 64, function (c) { var q = c.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,248,220,.95)'); q.addColorStop(0.35, 'rgba(255,228,150,.4)'); q.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }) });
    for (q = -1; q <= 1; q += 2) {
      box(0.74, 0.36, 0.1, dark, q * 0.88, 1.12, zf + 0.09, g);                                              // lamp clusters: a big headlight and a small red marker in a dark surround
      cyl(0.17, 0.17, 0.08, 0xdfe4ea, q * 0.76, 1.12, zf + 0.13, g, 18).rotation.x = Math.PI / 2; cyl(0.135, 0.135, 0.1, WH, q * 0.76, 1.12, zf + 0.14, g, 18).rotation.x = Math.PI / 2;
      cyl(0.075, 0.075, 0.1, glow(0xff3a2a), q * 1.08, 1.12, zf + 0.13, g, 12).rotation.x = Math.PI / 2; trPlane(1.15, 1.15, trGlow, q * 0.76, 1.12, zf + 0.24, g);
      cyl(0.1, 0.1, 0.34, 0x5a606a, q * 0.86, 0.68, zf + 0.3, g, 12).rotation.x = Math.PI / 2; cyl(0.23, 0.23, 0.07, 0xaab1bb, q * 0.86, 0.68, zf + 0.48, g, 18).rotation.x = Math.PI / 2;     // buffers
      box(0.05, 0.62, 0.05, 0xffd23a, q * 1.36, 1.55, zf - 0.12, g); box(0.16, 0.3, 0.1, dark, q * 1.44, 2.5, zf - 0.75, g);                                                              // handrails, mirrors
    }
    cyl(0.27, 0.3, 0.3, 0x2c3037, 0, 3.5, zf - 1.0, g, 18).rotation.x = Math.PI / 2; cyl(0.21, 0.21, 0.06, WH, 0, 3.5, zf - 0.84, g, 18).rotation.x = Math.PI / 2; trPlane(1.3, 1.3, trGlow, 0, 3.5, zf - 0.78, g);   // the one big lamp on the roof
    for (q = -1; q <= 1; q += 2) cyl(0.09, 0.035, 0.42, 0xd9b45a, q * 0.55, 3.46, zf - 1.05, g, 10).rotation.x = Math.PI / 2;                                                              // twin horns
    for (q = -1; q <= 1; q += 2) for (k = 0; k < 3; k++) box(0.09, 0.09, 0.62, 0xaab1bb, q * (0.18 + k * 0.36), 0.3, zf + 0.42 - k * 0.1, g).rotation.x = 0.75;                        // cow-catcher bars
    for (k = 0; k < 9; k++) box(0.302, 0.24, 0.1, k % 2 ? dark : 0xffc31f, -1.208 + k * 0.302, 0.68, zf + 0.1, g);                                                                        // hazard beam
    box(0.2, 0.26, 0.3, 0x3a3e46, 0, 0.62, zf + 0.26, g); var pl = box(2.3, 0.36, 0.1, 0x33373f, 0, 0.36, zf + 0.12, g); pl.rotation.x = 0.35;                                             // coupling and rail guard
  }
  function trainShell(g, zc, len, col, nose) {                            // the painted body: straight sides, rounded roof edge; with a nose the front leans back from the lamps to the roof
    var z0 = -len / 2, z1 = len / 2 - 0.05, pts = nose ? [[z0, 0.62], [z1, 0.62], [z1, 1.86], [z1 - 0.2, 2.04], [z1 - 0.86, 3.24], [z1 - 1.02, 3.32], [z0, 3.32]] : [[z0, 0.62], [z1, 0.62], [z1, 3.32], [z0, 3.32]];
    prof(pts, 2.62, 0.05, col, g).position.z = zc;
    box(2.4, 0.3, len - 0.3, TR_DARK, 0, 0.58, zc, g); box(2.2, 0.05, len - (nose ? 1.6 : 0.4), 0xcfd3da, 0, 3.375, zc - (nose ? 0.6 : 0), g);
  }
  function trainSide(g, zc, len, m) { for (var q = -1; q <= 1; q += 2) trPlane(len, 2.5, m, q * 1.372, 1.98, zc, g).rotation.y = q * Math.PI / 2; }
  function trainCar(g, zc, len, li, lead) {                               // carriage; lead = it carries the driver's cab (a train without a separate locomotive)
    var h = TR_LIV[li].h; trainShell(g, zc, len, lead ? h : TR_CREAM, lead);
    if (lead) trainFront(g, zc + len / 2, li); else { box(1.5, 2.2, 0.36, 0x2a2a2e, 0, 1.95, zc + len / 2 + 0.1, g); }                                                                    // rubber gangway between carriages
    trainSide(g, zc - (lead ? 0.6 : 0), len - (lead ? 1.25 : 0.06), trainSideCar(li));
    for (var a = 0; a < 3; a++) box(1.3, 0.03, 1.2, 0x9aa1ab, 0, 3.4, zc - (lead ? 0.6 : 0) + (a - 1) * (len * 0.27), g);                                                                 // air conditioners, flush with the roof you can run on
    trainWheels(g, zc + len * 0.3, 2, 0.4); trainWheels(g, zc - len * 0.3, 2, 0.4);
  }
  function trainLoco(g, zc) {                                             // diesel locomotive: the same face, grilles on the sides, two fans in the roof
    var L = TR_LEN_LOCO; trainShell(g, zc, L, TR_GREEN, true); trainFront(g, zc + L / 2, 0); trainSide(g, zc - 0.6, L - 1.25, trainSideLoco());
    for (var f = 0; f < 2; f++) { cyl(0.52, 0.52, 0.03, 0x2a2a2e, 0, 3.4, zc - 0.7 - f * 1.3, g, 18); cyl(0.3, 0.3, 0.04, 0x6d747e, 0, 3.4, zc - 0.7 - f * 1.3, g, 14); }
    box(1.9, 0.42, 1.5, 0x2c3037, 0, 0.45, zc, g); trainWheels(g, zc + 1.8, 2, 0.42); trainWheels(g, zc - 1.8, 2, 0.42);
  }
  /* a smooth body from rings along a path in the x-y plane: st = [x, y, half height, half width] */
  function loft(st, seg, c, p) {
    var P = [], I = [], n = st.length, i, j;
    for (i = 0; i < n; i++) {
      var a = st[Math.max(0, i - 1)], b = st[Math.min(n - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.sqrt(tx * tx + ty * ty) || 1, q = st[i];
      for (j = 0; j < seg; j++) { var u = j / seg * Math.PI * 2, cu = Math.cos(u) * q[2]; P.push(q[0] - ty / l * cu, q[1] + tx / l * cu, Math.sin(u) * q[3]); }
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < seg; j++) { var k = i * seg + j, m = i * seg + (j + 1) % seg; I.push(k, m, k + seg, m, m + seg, k + seg); }
    [0, n - 1].forEach(function (r) { var o = P.length / 3; P.push(st[r][0], st[r][1], 0); for (j = 0; j < seg; j++) { var k = r * seg + j, m = r * seg + (j + 1) % seg; if (r) I.push(k, m, o); else I.push(m, k, o); } });
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals();
    var me = new T.Mesh(g, mat(c)); p.add(me); return me;
  }
  /* an Alexandrian fishing boat (felucca hull): painted strakes outside, bare planks inside. bow towards +z, keel amidships at y = 0 */
  function buildBoat(C, name, p) {
    var L = 5.5, N = 16, bm = 1.02, i;
    function beam(u) { return u < 0.55 ? bm * (0.72 + 0.28 * Math.sin(u / 0.55 * Math.PI / 2)) : bm * Math.pow(Math.max(0, 1 - Math.pow((u - 0.55) / 0.45, 2.3)), 0.8); }
    function top(u) { return 0.86 + 0.1 * Math.pow(1 - u, 2) + 0.62 * Math.pow(u, 3.2); }
    function keel(u) { return 0.05 * Math.pow(1 - u, 2) + 0.52 * Math.pow(Math.max(0, (u - 0.7) / 0.3), 2.2); }
    function pt(u, v, k) { var h = top(u), q = keel(u), w = Math.pow(1 - v, 0.42) * beam(u) * k; return [w, q + (h - q) * (1 - v), (u - 0.5) * L + (1 - v) * 0.34 * Math.pow(u, 6)]; }
    function strip(v0, v1, k, c, inn) {
      [-1, 1].forEach(function (s) {
        var P = [], I = [], M = 4, r, o; for (r = 0; r <= N; r++) for (o = 0; o <= M; o++) { var q = pt(r / N, v0 + (v1 - v0) * o / M, k); P.push(q[0] * s, q[1] + (inn ? 0.03 : 0), q[2]); }
        for (r = 0; r < N; r++) for (o = 0; o < M; o++) { var a = r * (M + 1) + o, b = a + 1, d = a + M + 1, e = d + 1; if ((s > 0) !== !!inn) I.push(a, d, b, b, d, e); else I.push(a, b, d, b, e, d); }
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); p.add(new T.Mesh(g, mat(c)));
      });
    }
    strip(0, 0.13, 1.02, C[0]); strip(0.13, 0.2, 1.03, C[1]); strip(0.2, 0.62, 1.0, C[2]); strip(0.62, 0.7, 1.01, C[1]); strip(0.7, 1, 1.0, C[3]); strip(0, 1, 0.93, 0xb98a54, true);
    for (i = 0; i < N; i++) [-1, 1].forEach(function (s) {                                       // gunwale, following the sheer
      var a = pt(i / N, 0, 0.985), b = pt((i + 1) / N, 0, 0.985); if (a[0] < 0.02) return; var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz), m = box(0.11, 0.07, l + 0.03, C[1], s * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.02, (a[2] + b[2]) / 2, p);
      m.rotation.order = 'YXZ'; m.rotation.y = s * Math.atan2(dx, dz); m.rotation.x = -Math.asin(dy / l); });
    var ty = top(0), kb = beam(0); prof([[-0.05, 0.1], [0.05, 0.1], [0.05, ty], [-0.05, ty]], kb * 1.7, 0.02, C[0], p).position.z = -L / 2;     // transom
    [[0.2, 0.66], [0.45, 0.72], [0.68, 0.72]].forEach(function (q) { box(beam(q[0]) * 1.82, 0.05, 0.26, 0xd2a266, 0, q[1], (q[0] - 0.5) * L, p); });            // thwarts
    box(0.1, 0.42, 0.12, C[1], 0, top(1) + 0.08, L / 2 + 0.3, p);                               // stem post
    [-1, 1].forEach(function (s) {                                                              // the painted eye that watches the sea, and the boat's name
      var q = pt(0.86, 0.36, 1.02), e = grp(s * q[0], q[1], q[2], p); e.rotation.y = s * 0.98; sph(0.13, 0xffffff, 0, 0, 0, e, 1.35, 0.8, 0.3); sph(0.065, 0x1c4f9a, 0.01, 0, 0.03, e, 1, 1, 0.4); sph(0.03, 0x101216, 0.01, 0, 0.05, e, 1, 1, 0.4); box(0.32, 0.035, 0.03, 0x101216, 0, 0.13, 0.01, e);
      var n = pt(0.5, 0.36, 1.0), nm = new T.Mesh(new T.PlaneGeometry(1.5, 0.28), new T.MeshLambertMaterial({ map: textTex(256, 48, '#' + ('00000' + C[2].toString(16)).slice(-6), '#1c3f7a', name, 38) })); nm.position.set(s * (n[0] + 0.05), n[1], n[2]); nm.rotation.y = s * Math.PI / 2; nm.rotation.order = 'YXZ'; nm.rotation.x = 0.16; p.add(nm);
    });
    return { top: top, L: L };
  }
  function buildObstacle(type, vi, di) {
    var g = new T.Group(), hit, rig = null;
    if (type === 'crate') {
      var m = new T.MeshLambertMaterial({ map: T_CRATE });
      box(1.4, 1.1, 1.4, m, 0, 0.55, 0, g);
      hit = { halfW: 0.7, halfD: 0.7, y0: 0, y1: 1.1, color: 0xb87a3d };
    } else if (type === 'barrier') {
      var s = new T.MeshLambertMaterial({ map: T_STRIPE });
      box(2.0, 0.28, 0.14, s, 0, 0.5, 0, g); box(2.0, 0.28, 0.14, s, 0, 0.82, 0, g);
      box(0.12, 0.95, 0.14, 0xdddddd, -0.94, 0.47, 0, g); box(0.12, 0.95, 0.14, 0xdddddd, 0.94, 0.47, 0, g);
      box(0.4, 0.12, 0.5, 0x444444, -0.94, 0.06, 0, g); box(0.4, 0.12, 0.5, 0x444444, 0.94, 0.06, 0, g);
      sph(0.09, new T.MeshBasicMaterial({ color: 0xffb020 }), 0, 1.02, 0, g);
      hit = { halfW: 1.0, halfD: 0.4, y0: 0, y1: 0.95, color: 0xe63946 };
    } else if (type === 'laundry') {
      // tall laundry line across the whole street: clothes hang HIGH, wide-open gap underneath -> slide
      var pole = lam(0x6b5440);
      box(0.18, 3.6, 0.18, pole, -3.45, 1.8, 0, g); box(0.18, 3.6, 0.18, pole, 3.45, 1.8, 0, g);
      box(0.5, 0.1, 0.5, 0x444444, -3.45, 0.05, 0, g); box(0.5, 0.1, 0.5, 0x444444, 3.45, 0.05, 0, g);
      box(6.9, 0.045, 0.045, 0xf4efe4, 0, 3.25, 0, g);
      var cols = [0xff5d8f, 0xffc83d, 0x4aa8ff, 0xffffff, 0x7be0a0, 0xff8a3d, 0xb07cff];
      for (var i = 0; i < 9; i++) {
        var cx = -2.95 + i * 0.74, top = 3.22, bot = rnd(1.36, 1.55), col = pick(cols), kind = i % 3;
        if (kind === 0) {             // t-shirt with sleeves
          box(0.56, top - bot, 0.05, col, cx, (top + bot) / 2, 0, g);
          box(0.82, 0.24, 0.05, col, cx, top - 0.14, 0, g);
        } else if (kind === 1) {      // long towel / sheet
          box(0.6, top - bot, 0.04, col, cx, (top + bot) / 2, 0, g);
          box(0.6, 0.07, 0.045, 0xffffff, cx, bot + 0.12, 0, g);
        } else {                      // trousers (two legs)
          box(0.5, 0.42, 0.05, col, cx, top - 0.21, 0, g);
          box(0.21, top - bot - 0.4, 0.05, col, cx - 0.13, (top - 0.4 + bot) / 2, 0, g);
          box(0.21, top - bot - 0.4, 0.05, col, cx + 0.13, (top - 0.4 + bot) / 2, 0, g);
        }
        box(0.05, 0.1, 0.07, 0xc98a3a, cx - 0.15, top + 0.02, 0, g); box(0.05, 0.1, 0.07, 0xc98a3a, cx + 0.15, top + 0.02, 0, g); // pegs
      }
      slideDecal(g, 6.6);
      hit = { halfW: 3.5, halfD: 0.3, y0: 1.3, y1: 3.3, color: 0xff8a3d, wide: true, slide: true };
    } else if (type === 'sign') {
      // street archway over one lane with a big hanging "SLIDE" banner: hangs high, open underneath
      var post = new T.MeshLambertMaterial({ map: T_HAZ });
      box(0.24, 3.4, 0.24, post, -1.08, 1.7, 0, g); box(0.24, 3.4, 0.24, post, 1.08, 1.7, 0, g);
      box(2.5, 0.3, 0.3, 0x2f3a4a, 0, 3.4, 0, g);
      box(0.03, 0.42, 0.03, 0x222222, -0.8, 3.05, 0, g); box(0.03, 0.42, 0.03, 0x222222, 0.8, 3.05, 0, g); // hanging ropes
      box(2.0, 1.4, 0.07, new T.MeshLambertMaterial({ map: T_SLIDE }), 0, 2.15, 0, g);
      slideDecal(g, 2.0);
      hit = { halfW: 1.05, halfD: 0.3, y0: 1.38, y1: 3.4, color: 0xffc83d, slide: true };
    } else if (type === 'van') {
      if (vi >= VAN_COLORS.length) {                                       // ميكروباص: a white minibus with a coloured stripe, a band of windows, passengers and luggage on the roof
        var mc2 = vi % 2 ? 0x1f5fae : 0xc8323c, mw = lam(0xf4f5f3), P2 = Math.PI; vanCab(g, mw);
        prof([[-2.3, 0.5], [-1.6, 0.5], [-1.1, 0.46, 0.5, P2, 0, true], [0.5, 0.5], [0.5, 1.36], [-2.26, 1.36], [-2.34, 1.0]], 1.96, 0.07, mw, g);
        prof([[-2.24, 1.32], [0.5, 1.32], [0.5, 2.24], [-2.14, 2.24]], 1.78, 0, glassMat(), g);
        prof([[-2.26, 2.2], [0.5, 2.2], [0.5, 2.46], [-2.0, 2.46], [-2.2, 2.36]], 1.9, 0.07, mw, g);
        [-0.9, 0.9].forEach(function (x) { [-2.18, -1.32, -0.42, 0.44].forEach(function (z) { box(0.07, 0.94, 0.1, mw, x, 1.78, z, g); }); box(0.03, 0.17, 4.2, mc2, x * 1.092, 1.1, -0.2, g); box(0.03, 0.05, 4.2, 0xf2b630, x * 1.092, 0.97, -0.2, g); arch(Math.sign(x) * 0.975, 0.51, -1.1, g); box(0.02, 0.8, 0.02, 0x23262d, x * 1.09, 0.95, -0.42, g);
          cyl(0.02, 0.02, 2.3, 0x8d949e, x * 0.88, 2.66, -0.85, g, 6).rotation.x = P2 / 2; [-1.9, -0.85, 0.2].forEach(function (z) { cyl(0.016, 0.016, 0.18, 0x8d949e, x * 0.88, 2.57, z, g, 5); }); });
        [[-0.45, -1.6, 0.7, 0.34, 0.5, 0x7a4a2a], [0.35, -1.45, 0.6, 0.42, 0.62, 0x2f6fae], [-0.2, -0.7, 0.8, 0.26, 0.55, 0xb5342a], [0.45, -0.55, 0.4, 0.34, 0.5, 0x4a7a4a]].forEach(function (q) { box(q[2], q[3], q[4], q[5], q[0], 2.53 + q[3] / 2, q[1], g); box(q[2] + 0.02, 0.03, q[4] + 0.02, 0x1d1d20, q[0], 2.53 + q[3] * 0.6, q[1], g); });      // suitcases
        [[-0.5, -0.1], [0.0, -0.1], [0.5, -0.1], [-0.5, -1.0], [0.45, -1.0], [-0.1, -1.8]].forEach(function (q, n) { box(0.4, 0.46, 0.24, [0x2f6fae, 0xd62839, 0x2a9d8f, 0xf2b630, 0x6d597a, 0xf4f1e8][n], q[0], 1.4, q[1], g); sph(0.15, [0xe0ac84, 0xc98e62, 0xf1c8a4][n % 3], q[0], 1.8, q[1], g); sph(0.158, n % 3 === 1 ? 0xd9a0b0 : 0x1b1310, q[0], 1.85, q[1] - 0.02, g, 1, 0.9, 1); });   // passengers
        var rsg = new T.MeshLambertMaterial({ map: textTex(256, 56, '#1f5fae', '#ffffff', ['الجيزة - رمسيس', 'المحطة - الموقف'][vi % 2], 40) }); box(1.1, 0.22, 0.05, rsg, 0, 2.6, 1.55, g);
        box(1.7, 0.4, 4.3, 0x101216, 0, 0.6, 0, g); prof([[-2.44, 0.42], [-2.28, 0.42], [-2.28, 0.62], [-2.44, 0.62]], 1.98, 0.03, 0x3a3f49, g); plate(0.8, -2.36, g);
        hit = { halfW: 1.02, halfD: 2.5, y0: 0, y1: 2.5, color: 0xf4f5f3, tall: true };
        rig = { sx: 0.45, sy: 0.7, sz: 1.35, sc: 0.85, lights: [-0.65, 0.65], ly: 0.92, bl: -0.38, lamp: 0.87, ax: [{ z: -1.1, r: 0.43, xs: [-0.88, 0.88], w: 0.26 }, { z: 1.7, r: 0.43, xs: [-0.88, 0.88], w: 0.26 }] };
      } else {
      var c = VAN_COLORS[vi], bm = lam(c); vanCab(g, bm);
      prof([[-2.2, 0.5], [-1.6, 0.5], [-1.1, 0.46, 0.5, Math.PI, 0, true], [0.5, 0.5], [0.5, 2.48], [-2.1, 2.48], [-2.2, 2.36]], 2.0, 0.08, bm, g);   // rounded cargo body
      box(1.7, 0.4, 4.2, 0x1b1e24, 0, 0.6, 0, g);
      box(0.03, 1.75, 0.03, 0x23262d, 0, 1.45, -2.21, g); box(0.62, 0.5, 0.03, 0x22384f, -0.45, 1.9, -2.21, g); box(0.62, 0.5, 0.03, 0x22384f, 0.45, 1.9, -2.21, g);   // rear doors with windows
      prof([[-2.32, 0.42], [-2.16, 0.42], [-2.16, 0.62], [-2.32, 0.62]], 1.98, 0.03, 0x3a3f49, g);
      var decal = new T.MeshLambertMaterial({ map: T_VAN });
      box(0.02, 0.9, 2.3, decal, 1.01, 1.62, -0.85, g); box(0.02, 0.9, 2.3, decal, -1.01, 1.62, -0.85, g);
      box(1.2, 0.1, 0.24, 0xff8a00, 0, 2.52, 0.9, g);                                    // roof beacon bar
      hit = { halfW: 1.02, halfD: 2.5, y0: 0, y1: 2.5, color: c, tall: true };
      rig = { sx: 0.45, sy: 0.7, sz: 1.35, sc: 0.85, lights: [-0.65, 0.65], ly: 0.92, bl: -0.38, lamp: 0.87, ax: [{ z: -1.1, r: 0.43, xs: [-0.88, 0.88], w: 0.26 }, { z: 1.7, r: 0.43, xs: [-0.88, 0.88], w: 0.26 }] };
      [-1, 1].forEach(function (q) { arch(q * 0.995, 0.51, -1.1, g); }); plate(0.72, -2.24, g);
      }
    } else if (type === 'tuktuk') {
      var tc = [0x2e8b57, 0xf2c94c, 0x2f6fd0][vi % 3], tm = lam(tc), tg = glassMat();
      prof([[-1.02, 0.42], [-0.95, 0.42], [-0.6, 0.38, 0.38, Math.PI, 0, true], [0.78, 0.42], [0.92, 0.6], [0.8, 0.72], [-0.35, 0.72], [-0.5, 1.22], [-1.04, 1.26], [-1.1, 0.9]], 1.36, 0.06, tm, g);   // tub with rear wheel arches
      prof([[0.6, 0.5], [0.96, 0.5], [1.18, 0.68], [1.5, 0.74], [1.58, 0.9], [1.2, 1.12], [0.84, 1.3], [0.6, 1.3]], 0.86, 0.09, tm, g);   // rounded front shield
      box(1.16, 0.5, 0.16, 0x3a2e24, 0, 1.36, -0.82, g); box(1.16, 0.14, 0.5, 0x3a2e24, 0, 0.95, -0.58, g);
      prof([[0.78, 1.26], [0.82, 1.26], [0.6, 2.0], [0.56, 2.0]], 1.2, 0, tg, g); shine(-0.2, 1.62, 0.74, 0.16, 0.6, -0.28, g);
      prof([[-1.12, 1.98], [0.74, 1.98], [0.8, 2.04], [0.5, 2.14], [-0.95, 2.14], [-1.12, 2.08]], 1.42, 0.05, 0x1f2a24, g);
      [-0.62, 0.62].forEach(function (x) { bar(x, 0.82, 1.22, 0.58, 2.02, 0.065, 0xc9ced6, g); bar(x, -1.0, 1.2, -1.0, 2.02, 0.065, 0xc9ced6, g); box(0.16, 0.11, 0.05, 0x23262d, x * 1.22, 1.6, 0.74, g); });
      [-0.55, -0.33, -0.11, 0.11, 0.33, 0.55].forEach(function (x, i) { box(0.18, 0.12, 0.03, i % 2 ? 0xf2c14e : 0xd62839, x, 1.93, 0.72, g); });   // fringe over the windscreen
      lampF(0, 0.98, 1.44, 0.13, g); box(0.34, 0.1, 0.03, 0xf6f6f0, 0, 0.7, 1.58, g); [-1, 1].forEach(function (q) { box(0.02, 0.16, 1.5, 0xf6f1de, q * 0.69, 0.6, 0.05, g); for (var z = 0; z < 5; z++) box(0.03, 0.09, 0.09, [0xd62839, 0xf2c14e, 0x1f5f9e][z % 3], q * 0.692, 0.6, -0.5 + z * 0.27, g).rotation.x = 0.785; mirror(q * 0.66, 1.55, 0.72, 0x23262d, g); }); var fnd = new T.Mesh(new T.TorusGeometry(0.4, 0.05, 6, 12, Math.PI), tm); fnd.position.set(0, 0.34, 1.3); fnd.rotation.y = Math.PI / 2; fnd.scale.z = 3; g.add(fnd);
      hit = { halfW: 0.8, halfD: 1.1, y0: 0, y1: 2.1, color: tc, tall: true };
      rig = { sx: 0, sy: 0.85, sz: 0.3, sc: 0.78, lights: [0], ly: 0.8, bl: 0.02, lamp: 0.3, ax: [{ z: 1.3, r: 0.33, xs: [0], w: 0.2 }, { z: -0.6, r: 0.33, xs: [-0.7, 0.7], w: 0.2 }] };
    } else if (type === 'taxi') {
      var priv = [0, 0xc3c8ce, 0x8c1f2b, 0x1f3f6e, 0xf1f1ee, 0x2f5a4a][vi], yl = lam(priv || 0xf5c518); saloon(g, yl);
      if (!priv) {
      var chk = new T.MeshLambertMaterial({ map: canvasTex(256, 16, function (c, w, h) { for (var i = 0; i < 32; i++) for (var j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#15171c' : '#ffffff'; c.fillRect(i * 8, j * 8, 8, 8); } }) });
      box(0.02, 0.13, 3.3, chk, 0.958, 0.78, -0.02, g).scale.z = 0.5; box(0.02, 0.13, 3.3, chk, -0.958, 0.78, -0.02, g).scale.z = 0.5;   // chequered band along the doors
      box(0.74, 0.24, 0.22, 0xffffff, 0, 1.96, -0.2, g); var tsn = new T.MeshLambertMaterial({ map: textTex(128, 40, '#fff8d8', '#15171c', 'تاكسي', 34), emissive: 0x2a2612 }); box(0.72, 0.22, 0.235, tsn, 0, 1.96, -0.2, g);
      } else if (vi % 2) { [-0.62, 0.62].forEach(function (x) { box(0.04, 0.05, 1.3, 0x8d949e, x, 1.87, -0.3, g); }); }      // roof rails on some family cars
      hit = { halfW: 1.0, halfD: 2.1, y0: 0, y1: 1.9, color: priv || 0xf5c518, tall: true };
      rig = { sx: 0.4, sy: 0.6, sz: 0.12, sc: 0.68, lights: [-0.62, 0.62], ly: 0.74, bl: -0.28, lamp: 0.83, ax: [{ z: -1.3, r: 0.4, xs: [-0.86, 0.86], w: 0.24 }, { z: 1.3, r: 0.4, xs: [-0.86, 0.86], w: 0.24 }] };
    } else if (type === 'ambu') {                                            // سيارة إسعاف تمشي في الشارع، بسرينة وكشاف أحمر وأزرق
      var aw = lam(0xf4f6f8), ar = lam(0xd62839); vanCab(g, aw);
      prof([[-2.32, 0.5], [-1.7, 0.5], [-1.2, 0.46, 0.5, Math.PI, 0, true], [0.5, 0.5], [0.5, 2.48], [-2.22, 2.48], [-2.32, 2.36]], 2.0, 0.08, aw, g);
      box(1.7, 0.4, 4.3, 0x1b1e24, 0, 0.6, 0, g);
      [1, -1].forEach(function (q) { box(0.025, 0.2, 2.7, ar, q * 1.0, 1.06, -0.9, g); box(0.025, 0.2, 1.5, ar, q * 0.975, 1.06, 1.2, g); box(0.025, 0.06, 2.7, 0xf2a01e, q * 1.0, 0.88, -0.9, g); });
      var acr = new T.MeshLambertMaterial({ map: canvasTex(128, 128, function (cg) { cg.fillStyle = '#f4f6f8'; cg.fillRect(0, 0, 128, 128); cg.fillStyle = '#d62839'; cg.fillRect(48, 16, 32, 96); cg.fillRect(16, 48, 96, 32); }) });
      box(0.02, 0.8, 0.8, acr, 1.01, 1.82, -1.6, g); box(0.02, 0.8, 0.8, acr, -1.01, 1.82, -1.6, g); box(0.8, 0.8, 0.02, acr, 0, 1.8, -2.34, g);
      var atx = new T.MeshLambertMaterial({ map: textTex(256, 84, '#f4f6f8', '#d62839', 'إسعاف', 66) }); box(0.02, 0.56, 1.5, atx, 1.01, 1.82, -0.35, g); box(0.02, 0.56, 1.5, atx, -1.01, 1.82, -0.35, g);
      prof([[-2.44, 0.42], [-2.28, 0.42], [-2.28, 0.62], [-2.44, 0.62]], 1.98, 0.03, 0x3a3f49, g);
      lightbar(g, [0xff2a3a, 0x2a6bff], 1.1, 2.6, 9);
      [[-0.85, -2.34], [0.85, -2.34]].forEach(function (q, i) { box(0.16, 0.16, 0.06, flashM(0xff2a3a, 0x4a0a10, 9, i * Math.PI), q[0], 2.2, q[1], g); });
      hit = { halfW: 1.02, halfD: 2.6, y0: 0, y1: 2.5, color: 0xd62839, tall: true };
      rig = { sx: 0.45, sy: 0.7, sz: 1.35, sc: 0.85, lights: [-0.65, 0.65], ly: 0.92, bl: -0.38, lamp: 0.87, ax: [{ z: -1.2, r: 0.43, xs: [-0.88, 0.88], w: 0.26 }, { z: 1.7, r: 0.43, xs: [-0.88, 0.88], w: 0.26 }] };
    } else if (type === 'cop') {                                              // عربية شرطة بيضا وكحلي، بسرينة وكشاف
      var pw = lam(0xf2f4f6), pn = lam(0x1c2b4a); saloon(g, pw, pn);
      [0.95, -0.95].forEach(function (x) { box(0.03, 0.27, 1.62, pn, x, 0.77, -0.02, g); });
      var ptx = new T.MeshLambertMaterial({ map: textTex(256, 48, '#1c2b4a', '#ffffff', 'شرطة', 42) });
      box(0.02, 0.27, 1.5, ptx, 0.97, 0.77, 0, g); box(0.02, 0.27, 1.5, ptx, -0.97, 0.77, 0, g).rotation.y = Math.PI;
      prof([[1.06, 1.045], [1.5, 0.99], [1.86, 0.93], [1.86, 0.945], [1.5, 1.005], [1.06, 1.06]], 0.6, 0, pn, g);                         // dark-blue bonnet stripe
      lightbar(g, [0xff2a3a, 0x2a6bff], -0.2, 1.95, 8);
      hit = { halfW: 1.0, halfD: 2.1, y0: 0, y1: 1.9, color: 0x1c2b4a, tall: true };
      rig = { sx: 0.4, sy: 0.6, sz: 0.12, sc: 0.68, lights: [-0.62, 0.62], ly: 0.74, bl: -0.28, lamp: 0.83, ax: [{ z: -1.3, r: 0.4, xs: [-0.86, 0.86], w: 0.24 }, { z: 1.3, r: 0.4, xs: [-0.86, 0.86], w: 0.24 }] };
    } else if (type === 'truck') {
      var rc = [0x8a5a2b, 0x4f6d7a, 0xb04a3a][vi % 3], rm = lam(rc), rg = glassMat(), cw = 0xe6dcc2;
      prof([[-3.68, 0.95], [1.66, 0.95], [1.66, 3.34], [-3.68, 3.34]], 2.1, 0.06, cw, g);                 // cargo body
      box(2.16, 0.16, 5.4, rm, 0, 3.3, -1.0, g); box(2.16, 0.2, 5.4, rm, 0, 1.06, -1.0, g);
      for (var tr = 0; tr < 7; tr++) [1.07, -1.07].forEach(function (x) { box(0.05, 2.1, 0.1, rm, x, 2.18, -3.5 + tr * 0.83, g); });     // ribs
      [1.075, -1.075].forEach(function (x) { for (var d = 0; d < 6; d++) { var dm = box(0.03, 0.36, 0.36, [0xd62839, 0xf2c14e, 0x2e7d4f][d % 3], x, 2.18, -3.08 + d * 0.83, g); dm.rotation.x = Math.PI / 4; } });   // painted diamonds, as on Egyptian lorries
      box(1.96, 1.9, 0.04, 0xcfc4a6, 0, 2.2, -3.7, g); box(0.04, 1.9, 0.05, 0x5a5448, 0, 2.2, -3.72, g);
      truckCab(g, rm, rg);
      box(1.7, 0.3, 7.0, 0x1b1e24, 0, 0.78, -0.2, g);
      prof([[3.26, 0.44], [3.48, 0.44], [3.48, 0.66], [3.26, 0.66]], 2.06, 0.03, 0xdfe3e8, g); plate(0.55, 3.49, g); var lsg = new T.MeshLambertMaterial({ map: textTex(256, 48, '#7a1e2b', '#ffe9a8', 'ما شاء الله', 38) }); box(1.5, 0.28, 0.05, lsg, 0, 2.86, 2.9, g);
      hit = { halfW: 1.1, halfD: 3.5, y0: 0, y1: 3.4, color: rc, tall: true };
      rig = { sx: 0.5, sy: 1.25, sz: 2.35, sc: 0.8, lights: [-0.65, 0.65], ly: 0.98, bl: -0.43, lamp: 0.86, ax: [{ z: -1.6, r: 0.5, xs: [-1.05, 1.05], w: 0.34 }, { z: 0.3, r: 0.5, xs: [-1.05, 1.05], w: 0.34 }, { z: 2.2, r: 0.5, xs: [-1.05, 1.05], w: 0.34 }] };
    } else if (type === 'boatcar') {                                     // Alexandria: a lorry taking a fishing boat home, the boat on wooden blocks with its bow over the cab, a fisherman sitting in it
      var bc = [[0x1d6fb8, 0xf2c230, 0xf7f3e8, 0xb8352e], [0xc8392f, 0xf6efe0, 0x35a7c4, 0x1f4f7a], [0x1f8a5b, 0xf6efe0, 0xf4c640, 0xb8352e]][vi % 3], bk = lam([0x2f6d8c, 0xb04a3a, 0x3d6b4a][vi % 3]);
      var lcb = grp(0, 0.05, 0, g); lcb.scale.y = 0.86; truckCab(lcb, bk, glassMat());                                       // a lower cab, so that the boat shows above it
      box(2.14, 0.14, 5.3, 0x9a6a3a, 0, 1.02, -1.04, g); [-1.06, 1.06].forEach(function (x) { box(0.05, 0.34, 5.3, bk, x, 1.2, -1.04, g); for (var d = 0; d < 6; d++) { var dm2 = box(0.03, 0.2, 0.2, [0xd62839, 0xf2c14e, 0x2e7d4f][d % 3], x * 1.03, 1.2, -3.2 + d * 0.86, g); dm2.rotation.x = Math.PI / 4; } });   // flat bed with low painted sides
      box(1.7, 0.3, 7.0, 0x1b1e24, 0, 0.78, -0.2, g);
      [-2.7, -1.2, 0.3].forEach(function (z, n) { box(1.9, 0.42, 0.2, 0x7a5230, 0, 1.3, z, g); [-0.68, 0.68].forEach(function (x) { var w = box(0.16, 0.5, 0.2, 0x7a5230, x, 1.68 + n * 0.12, z, g); w.rotation.z = x > 0 ? -0.6 : 0.6; }); });   // blocks and wedges under the keel
      var bt = grp(0, 1.72, -0.8, g); bt.rotation.x = -0.1; bt.scale.set(1.12, 1.1, 1); var bi = buildBoat(bc, ['بنت البحر', 'نسمة البحر', 'عروس البحر'][vi % 3], bt);
      [-2.3, 0.75].forEach(function (z) { [-1, 1].forEach(function (q) { limbM(0.022, 0xf0e2c0, q * 1.07, 1.3, z, q * 1.12, 2.78 + z * 0.1, z - 0.05, g); }); limbM(0.022, 0xf0e2c0, -1.12, 2.78 + z * 0.1, z - 0.05, 1.12, 2.78 + z * 0.1, z - 0.05, g); });   // ropes over the boat
      [[-0.3, -1.95, 0.34], [0.28, -1.75, 0.3], [0, -2.15, 0.3]].forEach(function (q, n) { sph(q[2], [0x2f8f86, 0x3aa396, 0x2a7f78][n], q[0], 0.62, q[1], bt, 1.25, 0.75, 1); });                          // a heap of green nets
      [[-0.55, -2.2, 0xff7a1f], [0.52, -2.3, 0xff7a1f], [0.45, -1.3, 0xffffff], [-0.5, -1.35, 0xff7a1f], [-0.38, 1.35, 0xff7a1f], [0.3, 1.55, 0xffffff]].forEach(function (q) { sph(0.17, q[2], q[0], 0.95, q[1], bt); });   // floats
      [-1, 1].forEach(function (q) { var oar = cyl(0.03, 0.03, 3.0, 0xd9b070, q * 0.62, 0.98, 0.1, bt, 6); oar.rotation.x = Math.PI / 2; box(0.16, 0.03, 0.6, 0xf4f1e8, q * 0.62, 0.98, 1.75, bt); });
      var fm2 = visitor('man', { ride: 1, fit: 0, arm: [[-0.5, -0.35, -0.5], [0, 2.55, 0, 0.3]], hat: 0xf3e2b4, band: 0x1d6fb8, face: 1, c: { shirt: [0xf2f2ee, 0xffd23f, 0x3fa7d6][vi % 3], pants: 0x2f4a6a, skin: 0xb98050, hair: 0x1b1310 } });
      var fmm = new T.Mesh(fm2, new T.MeshLambertMaterial({ vertexColors: true })); fmm.position.set(0, 0.05, 0.02);
      [lcb, bt].forEach(function (q) { bake(q); mergeVC(q); }); bt.add(fmm);                              // (he carries his own colours, so he joins after the merge)
      plate(0.55, 3.49, g); box(1.96, 0.3, 0.05, bk, 0, 1.2, -3.7, g);
      hit = { halfW: 1.1, halfD: 3.5, y0: 0, y1: 3.2, color: bc[0], tall: true };
      rig = { sx: 0.5, sy: 1.08, sz: 2.35, sc: 0.74, lights: [-0.65, 0.65], ly: 0.89, bl: -0.38, lamp: 0.86, ax: [{ z: -1.6, r: 0.5, xs: [-1.05, 1.05], w: 0.34 }, { z: 0.3, r: 0.5, xs: [-1.05, 1.05], w: 0.34 }, { z: 2.2, r: 0.5, xs: [-1.05, 1.05], w: 0.34 }] };
    } else if (type === 'horse') {                                       // the Pyramids: an Arabian horse in festive tack with its rider. Faces +z (built along x, then turned)
      var hc = [[0xece6da, 0xcfc6b6, 0xd8d0c2], [0x7d4726, 0x1c1512, 0x5a3018], [0xb5682f, 0xe2b877, 0x8e4d20]][vi % 3], hr = grp(0, 0, 0, g); hr.rotation.y = -Math.PI / 2; var hb = grp(0, 0, 0, hr); hb.name = 'mbody';
      loft([[-0.98, 1.3, 0.1, 0.08], [-0.92, 1.29, 0.24, 0.19], [-0.72, 1.3, 0.33, 0.29], [-0.45, 1.3, 0.33, 0.3], [-0.1, 1.25, 0.32, 0.29], [0.25, 1.24, 0.34, 0.28], [0.52, 1.28, 0.36, 0.25], [0.72, 1.32, 0.27, 0.19], [0.82, 1.34, 0.12, 0.1]], 14, hc[0], hb);
      var tl = [[-0.95, 1.5, 0.05, 0.05], [-1.12, 1.52, 0.07, 0.06], [-1.25, 1.32, 0.09, 0.08], [-1.28, 1.0, 0.1, 0.08], [-1.24, 0.72, 0.05, 0.05]]; loft(tl, 8, hc[1], hb);
      var scl = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.62, 16, 1, true, -0.5, Math.PI + 1.0), lam([0xb8262e, 0x1f6f8a, 0xb8262e][vi % 3])); scl.rotation.z = Math.PI / 2; scl.position.set(-0.08, 1.28, 0); hb.add(scl);          // saddle cloth
      [-0.4, 0.24].forEach(function (x) { var e = new T.Mesh(new T.CylinderGeometry(0.366, 0.366, 0.06, 16, 1, true, -0.5, Math.PI + 1.0), lam(0xf2c14e)); e.rotation.z = Math.PI / 2; e.position.set(x, 1.28, 0); hb.add(e); });
      for (var ht = 0; ht < 5; ht++) [-1, 1].forEach(function (q) { cyl(0.02, 0.035, 0.12, [0xf2c14e, 0x2fae62, 0xffffff, 0x2f7fd0, 0xf08a2a][ht], -0.34 + ht * 0.13, 1.02, q * 0.33, hb, 6); });   // tassels
      box(0.42, 0.1, 0.3, 0x5a3018, -0.08, 1.64, 0, hb); [-0.27, 0.12].forEach(function (x) { sph(0.09, 0x5a3018, x, 1.7, 0, hb, 0.6, 1, 1.5); });                                        // saddle
      for (var bs = 0; bs < 7; bs++) { var ba = -1.2 + bs * 0.4; sph(0.035, [0xf2c14e, 0xd62839][bs % 2], 0.7 - Math.abs(ba) * 0.05, 1.2 - Math.cos(ba) * 0.12, Math.sin(ba) * 0.25, hb); }                               // breast collar
      mergeVC(mergeByMaterial(hb));
      var hn = grp(0.62, 1.42, 0, hb); hn.name = 'mneck'; hn.scale.setScalar(1.12);
      loft([[-0.12, -0.12, 0.27, 0.17], [0.06, 0.08, 0.24, 0.14], [0.2, 0.3, 0.19, 0.11], [0.3, 0.5, 0.15, 0.095], [0.35, 0.64, 0.1, 0.08]], 12, hc[0], hn);
      loft([[0.22, 0.72, 0.09, 0.075], [0.32, 0.7, 0.135, 0.1], [0.44, 0.6, 0.12, 0.095], [0.58, 0.46, 0.085, 0.07], [0.7, 0.34, 0.075, 0.065], [0.76, 0.28, 0.045, 0.045]], 12, hc[0], hn);
      sph(0.06, hc[2], 0.73, 0.3, 0, hn, 1, 1, 1.05);
      loft([[0.3, 0.84, 0.05, 0.03], [0.16, 0.76, 0.09, 0.04], [0.04, 0.54, 0.11, 0.045], [-0.08, 0.32, 0.11, 0.045], [-0.24, 0.16, 0.06, 0.03]], 8, hc[1], hn);                              // mane
      sph(0.06, hc[1], 0.4, 0.76, 0, hn, 1.3, 0.6, 0.7);
      [-1, 1].forEach(function (q) { var er = new T.Mesh(new T.ConeGeometry(0.04, 0.16, 7), lam(hc[0])); er.position.set(0.27, 0.86, q * 0.065); er.rotation.x = q * 0.2; hn.add(er); sph(0.026, 0x120d0a, 0.42, 0.65, q * 0.088, hn); sph(0.014, 0x2a1a12, 0.74, 0.31, q * 0.045, hn);
        limbM(0.014, 0xb8262e, 0.36, 0.78, q * 0.09, 0.62, 0.36, q * 0.075, hn); limbM(0.014, 0xb8262e, 0.62, 0.38, q * 0.078, -0.45, 0.42, q * 0.1, hn); sph(0.035, 0xf2c14e, 0.36, 0.76, q * 0.1, hn); });      // bridle and reins
      box(0.03, 0.03, 0.17, 0xb8262e, 0.42, 0.76, 0, hn); box(0.03, 0.03, 0.16, 0xb8262e, 0.62, 0.52, 0, hn); [0, 1, 2].forEach(function (q) { sph(0.032, [0xf2c14e, 0x2f7fd0, 0xf2c14e][q], 0.45, 0.76, -0.05 + q * 0.05, hn); });
      mergeVC(mergeByMaterial(hn));
      for (var hl = 0; hl < 4; hl++) {
        var hf = hl < 2, hg = grp(hf ? 0.5 : -0.68, 1.12, hl % 2 ? 0.15 : -0.15, hb); hg.name = 'mleg' + hl;
        loft([[0, 0.16, hf ? 0.14 : 0.2, 0.11], [0, -0.1, hf ? 0.12 : 0.15, 0.1], [hf ? 0 : -0.05, -0.38, 0.072, 0.066]], 9, hc[0], hg);
        var hk = grp(hf ? 0 : -0.05, -0.4, 0, hg); hk.name = 'mknee' + hl;
        loft([[0, 0.06, 0.076, 0.07], [0, -0.04, 0.066, 0.06], [hf ? 0 : 0.02, -0.34, 0.049, 0.046], [0.02, -0.48, 0.062, 0.058], [0.05, -0.6, 0.052, 0.052]], 8, vi % 3 === 1 ? hc[1] : hc[2], hk); cyl(0.068, 0.088, 0.12, 0x2a211b, 0.06, -0.66, 0, hk, 9);
        mergeVC(mergeByMaterial(hk)); mergeVC(mergeByMaterial(hg));
      }
      var hv2 = visitor(vi % 3 === 2 ? 'man' : 'galabiya', vi % 3 === 2 ? { ride: 1, fit: 0, arm: [[-0.75, 0.12, -0.75], [-0.75, -0.12, -0.75]], hat: 0xe9d3a0, shades: 1, c: { shirt: 0x2fb39a, pants: 0xcdb98c, skin: 0xf0c4a0 } } : { ride: 1, arm: [[-0.75, 0.12, -0.75], [-0.75, -0.12, -0.75]], face: 1, turban: 1, c: { shirt: vi % 3 ? 0xf3eee0 : 0x5d8fc4 } });
      var hvm = new T.Mesh(hv2, new T.MeshLambertMaterial({ vertexColors: true })); hvm.name = 'mrider'; hvm.rotation.y = Math.PI / 2; hvm.position.set(-0.08, 0.9, 0); hb.add(hvm);
      hit = { halfW: 0.6, halfD: 1.35, y0: 0, y1: 2.3, color: hc[0], tall: true };
    } else if (type === 'camelw') {                                      // the Pyramids: the same dromedary, off the rope and walking, with somebody on its back. Faces +z
      var cs0 = buildObstacle('camel').mesh, cw2 = grp(0, 0, 0, g), cbd = null, cnk = null; cw2.rotation.y = -Math.PI / 2; cs0.traverse(function (q) { if (q.name === 'cam') cbd = q; if (q.name === 'neck') cnk = q; });
      cbd.name = 'mbody'; cw2.add(cbd); cbd.position.set(0, 0, 0); var ln2 = 0; cbd.children.forEach(function (q) { if (!q.isMesh) { q.rotation.z = 0; q.name = 'mleg' + ln2++; } });
      cnk.name = 'mneck'; cbd.add(cnk); cnk.position.set(0.78, 1.62, 0); cnk.rotation.z = 0.1;
      var cv2 = visitor(['man', 'galabiya', 'woman'][vi % 3], [{ ride: 1, fit: 0, arm: [[-0.75, 0.12, -0.75], [-0.75, -0.12, -0.75]], hat: 0xe9d3a0, shades: 1, neckCam: 1, c: { shirt: 0xff8a5c, pants: 0xcdb98c, skin: 0xf0c4a0 } }, { ride: 1, arm: [[-0.75, 0.12, -0.75], [-0.75, -0.12, -0.75]], face: 1, turban: 1, c: { shirt: 0x8fb4d8 } }, { ride: 1, fit: 1, arm: [[-0.75, 0.12, -0.75], [0, 2.5, 0, 0.35]], hat: 0xf6ead0, band: 0xb03a8a, c: { shirt: 0xe84f8a, pants: 0x4a6a94, skin: 0xd99e74, hair: 0x3a2012 } }][vi % 3]);
      var cvm = new T.Mesh(cv2, new T.MeshLambertMaterial({ vertexColors: true })); cvm.name = 'mrider'; cvm.rotation.y = Math.PI / 2; cvm.position.set(-0.02, 1.45, 0); cbd.add(cvm);
      hit = { halfW: 0.7, halfD: 1.5, y0: 0, y1: 2.6, color: 0xc89a5c, tall: true };
    } else if (type === 'pedestrian') {
      var pc = [0xc9302c, 0x2f6fd0, 0x58b368, 0xf2c94c, 0xeeeeee][vi % 5], sk = [0xd9a066, 0xb98050, 0x8d5a34][vi % 3];
      var phair = lam([0x1b1310, 0x2a1a12, 0x3a2a1c][vi % 3]);
      for (var pl = -1; pl <= 1; pl += 2) { cap(0.095, 0.55, 0x37474f, pl * 0.1, 0.45, 0, g); box(0.15, 0.08, 0.26, 0x2a2a2e, pl * 0.1, 0.04, 0.04, g); }
      var ptorso = cap(0.21, 0.34, pc, 0, 1.13, 0, g); ptorso.scale.set(1.14, 1, 0.8);
      var psh = cap(0.16, 0.12, pc, 0, 1.28, 0, g); psh.rotation.z = Math.PI / 2; psh.scale.set(0.9, 1.3, 0.85);
      box(0.4, 0.055, 0.25, 0x241a14, 0, 0.93, 0, g);
      cyl(0.07, 0.08, 0.14, sk, 0, 1.47, 0, g, 8); sph(0.18, sk, 0, 1.65, 0, g, 1, 1.08, 1);
      var phh = new T.Mesh(new T.SphereGeometry(0.19, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), phair); phh.position.set(0, 1.7, -0.01); g.add(phh);
      sph(0.026, 0xffffff, -0.062, 1.68, 0.14, g, 1, 1.15, 0.5); sph(0.026, 0xffffff, 0.062, 1.68, 0.14, g, 1, 1.15, 0.5); sph(0.015, 0x1b1b1b, -0.062, 1.68, 0.16, g, 1, 1.2, 0.5); sph(0.015, 0x1b1b1b, 0.062, 1.68, 0.16, g, 1, 1.2, 0.5);
      box(0.4, 0.1, 0.4, 0xf5f5f0, 0, 1.9, 0, g);
      for (var pa = -1; pa <= 1; pa += 2) { cap(0.068, 0.44, pc, pa * 0.28, 1.1, 0, g); sph(0.07, sk, pa * 0.28, 0.82, 0.01, g, 1, 1.1, 0.85); sph(0.074, pc, pa * 0.27, 1.34, 0, g); }
      hit = { halfW: 0.35, halfD: 0.3, y0: 0, y1: 1.9, color: pc };
    } else if (type === 'sheep') {                                       // vi 0: Barki sheep (white fleece, tan face, fat tail), 1: brown Baladi goat with a white blaze, 2: black goat. Built facing +z
      var goat = vi > 0;
      function sp(r, c, x, y, z, par, sx, sy, sz) { var w = r >= 0.15 ? 11 : r >= 0.07 ? 7 : r >= 0.03 ? 6 : 5, m = new T.Mesh(sphG(r, w, Math.max(4, Math.round(w * 0.65))), mat(c)); m.position.set(x, y, z); if (sx) m.scale.set(sx, sy, sz); par.add(m); return m; }
      function lim(r, len, c, x, y, z, par, rx, rz) { var m = cap(r, len, c, x, y, z, par); m.rotation.set(rx || 0, 0, rz || 0); return m; }
      var bodyG = grp(0, 0, 0, g), coat, face, legC, hoofC = 0x2a221c;
      if (!goat) {
        coat = 0xf1ebdd; face = 0xc89a6a; legC = 0xb88a5c;
        sp(0.3, coat, 0, 0.7, 0, bodyG, 1.05, 0.95, 1.5);                                                             // fleece core
        for (var ci = 0; ci < 34; ci++) {                                                                             // tight curls hugging the fleece (golden-angle spread, none underneath)
          var cy = 1 - (ci + 0.5) / 34 * 1.55, cr = Math.sqrt(Math.max(0, 1 - cy * cy)), ca = ci * 2.39996;
          sp(0.085 + (ci % 3) * 0.012, ci % 5 === 2 ? 0xe6dfcf : coat, Math.cos(ca) * cr * 0.3, 0.7 + cy * 0.27, Math.sin(ca) * cr * 0.43, bodyG);
        }
        sp(0.13, coat, 0, 0.6, -0.5, bodyG, 1.3, 1.15, 0.8);                                                          // fat Barki tail
        sp(0.14, coat, 0, 0.86, 0.4, bodyG, 1, 1.05, 1);                                                              // woolly neck
      } else {
        coat = vi === 1 ? 0x8a5a32 : 0x262220; face = coat; legC = coat;
        var brl = cap(0.21, 0.5, coat, 0, 0.76, 0, bodyG); brl.rotation.x = Math.PI / 2; brl.scale.set(0.9, 1, 1.08);  // lean barrel
        sp(0.19, coat, 0, 0.8, 0.27, bodyG, 0.95, 1.08, 1);                                                           // chest
        sp(0.19, coat, 0, 0.8, -0.28, bodyG, 0.98, 1.02, 1);                                                          // haunch
        if (vi === 1) { sp(0.16, 0xf3ece0, 0.12, 0.74, 0.05, bodyG, 0.6, 1, 1.6); sp(0.1, 0xf3ece0, 0, 0.6, 0.32, bodyG); }   // white blaze + bib
        else sp(0.12, 0x4a3a30, 0, 0.94, -0.05, bodyG, 0.6, 0.4, 2.2);                                                // dark dorsal stripe
        lim(0.03, 0.08, coat, 0, 0.96, -0.47, bodyG, -0.9);                                                           // perky tail
        lim(0.085, 0.22, coat, 0, 0.94, 0.42, bodyG, 0.65);                                                           // neck
      }
      var head = grp(0, goat ? 1.08 : 0.97, goat ? 0.55 : 0.55, g); head.name = 'head';
      var hd = grp(0, 0, 0, head); hd.rotation.x = 0.45;                                                              // nose tipped down
      sp(0.1, face, 0, 0, 0.02, hd, 0.85, 0.95, 1.25);                                                               // skull
      sp(0.075, face, 0, -0.02, 0.15, hd, 0.85, 0.85, 1.25);                                                         // long muzzle
      sp(0.05, goat ? 0x3a2c24 : 0xe8c8b0, 0, -0.03, 0.235, hd, 1.1, 0.8, 0.7);                                       // nose pad
      sp(0.012, 0x221810, 0.022, -0.012, 0.268, hd); sp(0.012, 0x221810, -0.022, -0.012, 0.268, hd);                  // nostrils
      for (var e = -1; e <= 1; e += 2) {
        sp(0.026, 0xf6f0e0, e * 0.075, 0.035, 0.05, hd); sp(0.016, 0x2a1a0a, e * 0.093, 0.035, 0.06, hd, 0.6, 0.7, 1.4);   // side-set eyes with dark pupils
        var ear = sp(goat ? 0.075 : 0.055, face, e * (goat ? 0.105 : 0.12), goat ? -0.07 : 0.0, -0.01, hd, 0.32, goat ? 1.5 : 0.9, 0.75);   // goats: long floppy Baladi ears; sheep: droopy side ears
        ear.rotation.z = e * (goat ? 0.3 : 1.1);
      }
      if (!goat) sp(0.085, coat, 0, 0.08, -0.02, hd, 1.15, 0.7, 1.1);                                                 // wool topknot
      else {
        for (var hn = -1; hn <= 1; hn += 2) {                                                                         // horns sweeping back
          var curve = new T.CatmullRomCurve3([new T.Vector3(hn * 0.04, 0.06, 0.0), new T.Vector3(hn * 0.05, 0.11, -0.04), new T.Vector3(hn * 0.06, 0.12, -0.1), new T.Vector3(hn * 0.07, 0.09, -0.14)]);
          var horn = new T.Mesh(new T.TubeGeometry(curve, 8, 0.016, 6, false), lam(0x8a7a60)); hd.add(horn); sp(0.022, 0x8a7a60, hn * 0.04, 0.055, 0, hd);
        }
        var beard = cyl(0.03, 0.004, 0.13, coat === 0x262220 ? 0x111111 : 0xd8cbb4, 0, -0.12, 0.1, hd, 6); beard.rotation.x = -0.3;
      }
      mergeVC(hd); 
      var legTop = goat ? 0.58 : 0.52;
      for (var lg = 0; lg < 4; lg++) {
        var leg = grp((lg % 2 ? 0.13 : -0.13) * (goat ? 0.85 : 1), legTop, lg < 2 ? 0.27 : -0.27, g); leg.name = 'leg' + lg;
        if (!goat) sp(0.095, coat, 0, -0.04, 0, leg, 1, 1.2, 1); else sp(0.075, coat, 0, 0.0, lg < 2 ? 0.02 : -0.04, leg, 1, 1.9, 1.25);   // thigh
        cap(goat ? 0.026 : 0.03, legTop - 0.2, legC, 0, -(legTop - 0.05) / 2 - 0.06, 0, leg);                       // slender shank
        sp(goat ? 0.03 : 0.034, legC, 0, -legTop * 0.55, 0.005, leg);                                                // knee
        cyl(0.032, 0.036, 0.06, hoofC, 0, -legTop + 0.03, 0.01, leg, 8);                                              // hoof
        mergeVC(leg);
      }
      mergeVC(bodyG);
      hit = { halfW: 0.5, halfD: 0.25, y0: 0, y1: 0.95, color: goat ? coat : 0xf1ebdd };
    } else if (type === 'camel') {                                       // a stubborn dromedary planted in the lane, its Bedouin owner hauling on the rope. Faces +x
      var fur = 0xc9a06a, furL = 0xdcbc8c, furD = 0xa97c48, pad = 0x6b5038;
      function cs(r, c, x, y, z, par, sx, sy, sz) { var w = r >= 0.3 ? 14 : r >= 0.1 ? 10 : r >= 0.04 ? 7 : 5, m = new T.Mesh(sphG(r, w, Math.max(4, Math.round(w * 0.65))), mat(c)); m.position.set(x, y, z); if (sx) m.scale.set(sx, sy, sz); par.add(m); return m; }
      var cam = grp(0, 0, 0, g); cam.name = 'cam';
      cs(0.6, fur, 0, 1.5, 0, cam, 1.25, 0.6, 0.55);                                                                 // barrel
      cs(0.4, fur, 0.55, 1.44, 0, cam, 1.0, 1.05, 0.85);                                                            // deep chest
      cs(0.42, fur, -0.6, 1.52, 0, cam, 1.0, 0.95, 0.82);                                                           // rump
      cs(0.45, furL, 0.05, 1.27, 0, cam, 1.3, 0.55, 0.7);                                                           // pale belly
      cs(0.44, fur, -0.05, 1.86, 0, cam, 1.15, 0.85, 0.72);                                                         // hump
      cs(0.28, furD, -0.05, 2.16, 0, cam, 1.25, 0.75, 0.85);                                                        // shaggy hump top
      cs(0.12, furD, 0.62, 1.12, 0, cam, 1, 0.6, 1.2);                                                              // chest pad
      // bright Bedouin saddle blanket draped over the hump, with a yellow fringe and woolly pompoms
      var blk = new T.Mesh(new T.CylinderGeometry(0.47, 0.47, 0.82, 18, 1, true, -0.35, Math.PI + 0.7), lam(0xc0392b)); blk.rotation.z = Math.PI / 2; blk.position.set(-0.05, 1.78, 0); cam.add(blk);
      var frg = new T.Mesh(new T.CylinderGeometry(0.475, 0.475, 0.86, 18, 1, true, -0.42, 0.18), lam(0xf1c40f)); frg.rotation.z = Math.PI / 2; frg.position.set(-0.05, 1.78, 0); cam.add(frg);
      var frg2 = new T.Mesh(new T.CylinderGeometry(0.475, 0.475, 0.86, 18, 1, true, Math.PI + 0.24, 0.18), lam(0xf1c40f)); frg2.rotation.z = Math.PI / 2; frg2.position.set(-0.05, 1.78, 0); cam.add(frg2);
      for (var tz = -1; tz <= 1; tz += 2) for (var tx = 0; tx < 5; tx++) cs(0.05, [0xf1c40f, 0x27ae60, 0xffffff, 0x2980b9, 0xe67e22][tx], -0.4 + tx * 0.175, 1.52, tz * 0.49, cam);   // pompoms
      var tail = cyl(0.025, 0.04, 0.55, furD, -1.0, 1.32, 0, cam, 6); tail.rotation.z = -0.25; cs(0.05, 0x5a4028, -1.06, 1.05, 0, cam, 1, 1.6, 1);   // tail + tuft
      for (var cl = 0; cl < 4; cl++) {                                                                                 // long knobbly legs, braced: feet dug in ahead of the shoulders
        var front = cl < 2, lgg = grp(front ? 0.52 : -0.55, 1.32, cl % 2 ? 0.2 : -0.2, cam); lgg.rotation.z = front ? 0.17 : 0.06;
        cap(front ? 0.095 : 0.12, 0.28, fur, 0, -0.26, 0, lgg);                                                      // thigh / forearm
        cs(0.075, furD, 0, -0.58, 0, lgg);                                                                            // knobbly knee (camel callus)
        cap(0.05, 0.42, fur, 0, -0.86, 0, lgg);                                                                       // thin shank
        cs(0.055, fur, 0, -1.12, 0, lgg);                                                                             // fetlock
        cyl(0.1, 0.12, 0.08, pad, 0.03, -1.28, 0, lgg, 10);                                                           // broad padded foot
        mergeVC(lgg);
      }
      mergeVC(cam);
      var neck = grp(0.78, 1.62, 0, g); neck.name = 'neck'; neck.rotation.z = -0.35;                                  // pulled forward against the rope
      var ncurve = new T.CatmullRomCurve3([new T.Vector3(-0.05, 0, 0), new T.Vector3(0.22, -0.12, 0), new T.Vector3(0.5, 0.02, 0), new T.Vector3(0.66, 0.36, 0), new T.Vector3(0.7, 0.5, 0)]);
      neck.add(new T.Mesh(new T.TubeGeometry(ncurve, 12, 0.125, 8, false), lam(fur)));
      cs(0.2, fur, -0.02, 0, 0, neck, 1, 1.1, 0.8); cs(0.13, fur, 0.7, 0.5, 0, neck);                                // blend into chest and head
      cs(0.09, furD, 0.3, 0.05, 0, neck, 1.6, 0.8, 0.9);                                                              // shaggy throat
      mergeVC(neck);
      var chead = grp(0.74, 0.56, 0, neck); chead.name = 'chead';
      cs(0.13, fur, 0.08, 0.02, 0, chead, 1.45, 0.92, 0.85);                                                         // skull
      cs(0.1, fur, 0.3, -0.03, 0, chead, 1.35, 0.85, 0.8);                                                           // long muzzle
      cs(0.065, furL, 0.42, -0.08, 0, chead, 1, 0.7, 1.15);                                                          // droopy split upper lip
      cs(0.012, 0x3a2414, 0.43, -0.01, 0.045, chead, 2, 0.6, 0.6); cs(0.012, 0x3a2414, 0.43, -0.01, -0.045, chead, 2, 0.6, 0.6);   // slit nostrils
      for (var ce = -1; ce <= 1; ce += 2) {
        cs(0.038, 0x1a120c, 0.12, 0.06, ce * 0.1, chead);                                                            // big dark eye
        cs(0.046, fur, 0.115, 0.085, ce * 0.098, chead, 1.05, 0.55, 1.0);                                            // heavy, unimpressed lid
        box(0.06, 0.012, 0.012, 0x1a120c, 0.15, 0.058, ce * 0.137, chead).rotation.z = -0.3;                         // long lashes
        cs(0.04, fur, -0.04, 0.13, ce * 0.085, chead, 0.7, 1.1, 0.6);                                                // small round ears
        box(0.03, 0.12, 0.02, 0xd63031, 0.24, 0.01, ce * 0.085, chead);                                              // red halter
      }
      box(0.03, 0.03, 0.2, 0xd63031, 0.24, 0.07, 0, chead); box(0.03, 0.03, 0.2, 0xd63031, 0.24, -0.06, 0, chead); cs(0.04, 0xf1c40f, 0.24, -0.12, 0, chead);   // noseband + pompom
      mergeVC(chead);
      var jaw = grp(0.32, -0.11, 0, chead); jaw.name = 'jaw'; cs(0.07, furL, 0.06, 0, 0, jaw, 1.5, 0.55, 0.9); box(0.08, 0.03, 0.07, 0xf2eedc, 0.1, 0.03, 0, jaw);   // chewing lower lip + teeth
      mergeVC(jaw);
      // the Bedouin: white robe, red-and-white shemagh with a black agal, moustache, rope in both hands, stick on his back
      var bed = grp(2.75, 0, 0.3, g); bed.name = 'bed'; bed.rotation.y = Math.PI / 2;                                // faces +x (away from the camel), leaning back
      var bod = grp(0, 0, 0, bed); bod.name = 'bod';
      cyl(0.22, 0.36, 1.25, 0xf3efe2, 0, 0.62, 0, bod, 10); cap(0.2, 0.25, 0xf3efe2, 0, 1.32, 0, bod);
      sph(0.15, 0xb07a4e, 0, 1.68, 0, bod); box(0.14, 0.035, 0.04, 0x1a1210, 0, 1.63, 0.14, bod);                      // face + moustache
      sph(0.022, 0x111111, 0.05, 1.71, 0.135, bod); sph(0.022, 0x111111, -0.05, 1.71, 0.135, bod);
      sph(0.175, 0xd8343a, 0, 1.73, -0.02, bod, 1.05, 0.95, 1.05); box(0.34, 0.45, 0.06, 0xd8343a, 0, 1.52, -0.16, bod);   // shemagh + drape
      box(0.36, 0.05, 0.36, 0xffffff, 0, 1.79, 0, bod);
      var agal = new T.Mesh(new T.TorusGeometry(0.15, 0.025, 6, 16), lam(0x151515)); agal.rotation.x = Math.PI / 2; agal.position.set(0, 1.86, -0.01); bod.add(agal);
      var stick = cyl(0.025, 0.025, 1.3, 0x7a4a22, 0.12, 1.0, -0.2, bod, 6); stick.rotation.z = 0.5;
      cyl(0.04, 0.04, 0.12, 0x3a2a1a, 0.1, 0.03, 0.1, bod, 6); cyl(0.04, 0.04, 0.12, 0x3a2a1a, -0.1, 0.03, 0.1, bod, 6);   // sandals
      mergeVC(mergeByMaterial(bod));
      var arms = grp(0, 1.38, 0, bed); arms.name = 'arms';
      for (var ar = -1; ar <= 1; ar += 2) { var a1 = cyl(0.06, 0.055, 0.6, 0xf3efe2, ar * 0.2, -0.05, -0.28, arms, 7); a1.rotation.x = Math.PI / 2 + 0.25; sph(0.06, 0xb07a4e, ar * 0.12, -0.12, -0.58, arms); }
      mergeVC(mergeByMaterial(arms));
      bod.rotation.x = -0.2; arms.rotation.x = -0.25; g.updateMatrixWorld(true);                                      // rope: from his fists to the camel's halter
      var ra = arms.localToWorld(new T.Vector3(0, -0.12, -0.58)), rb = chead.localToWorld(new T.Vector3(0.36, -0.05, 0)), rl = ra.distanceTo(rb);
      var rope = new T.Mesh(cylG(0.02, 0.02, 1, 5), lam(0xc9b27a)); rope.scale.y = rl; rope.position.copy(ra).add(rb).multiplyScalar(0.5);
      rope.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), rb.clone().sub(ra).normalize()); g.add(rope);
      g.children.forEach(function (c) { c.position.x -= 0.45; });                                          // centre camel + man on the lane
      hit = { halfW: 1.35, halfD: 0.65, y0: 0, y1: 2.5, color: 0xc89a5c, tall: true };
    } else if (type === 'karo') {                                        // عربية كارو: a grey donkey pulling a flat wooden cart heaped with clover, a farmer on the front board. Faces +z
      var dk = 0x8d8781, dkL = 0xd8d2c8, wd = 0x9a6a3a, wdD = 0x6e4a26;
      box(1.5, 0.12, 2.0, wd, 0, 0.95, -0.6, g);                                     // cart bed
      for (var kb = -1; kb <= 1; kb += 2) { box(0.08, 0.3, 2.0, wdD, kb * 0.72, 1.12, -0.6, g); }   // side boards
      box(1.5, 0.3, 0.08, wdD, 0, 1.12, -1.58, g);
      for (var sh = -1; sh <= 1; sh += 2) { var shaft = box(0.07, 0.07, 1.9, wdD, sh * 0.36, 1.0, 1.15, g); shaft.rotation.x = 0.12; }   // shafts to the donkey
      for (var cv = 0; cv < 7; cv++) sph(0.32, [0x4f8a2e, 0x5e9a36, 0x3f7a26][cv % 3], -0.45 + (cv % 3) * 0.45, 1.25, -1.2 + Math.floor(cv / 3) * 0.45, g, 1, 0.6, 1);   // green clover (برسيم)
      for (var mt = 0; mt < 3; mt++) sph(0.17, [0xe8533b, 0xf0a531, 0x7a3fa0][mt], -0.4 + mt * 0.4, 1.32, -0.1, g);             // tomatoes, oranges, aubergines on top
      // the farmer: galabiya, white turban (عمة), sitting on the front edge, legs dangling
      box(0.5, 0.62, 0.36, 0x6f7f8f, 0, 1.4, 0.25, g); sph(0.17, 0xb07a4e, 0, 1.86, 0.27, g);
      cyl(0.19, 0.2, 0.14, 0xf4f1e8, 0, 2.0, 0.27, g, 12); sph(0.18, 0xf4f1e8, 0, 2.06, 0.27, g, 1, 0.55, 1);
      box(0.12, 0.5, 0.14, 0x6f7f8f, -0.13, 0.82, 0.48, g); box(0.12, 0.5, 0.14, 0x6f7f8f, 0.13, 0.82, 0.48, g);
      box(0.13, 0.12, 0.5, 0x6f7f8f, -0.28, 1.5, 0.5, g); box(0.13, 0.12, 0.5, 0x6f7f8f, 0.28, 1.5, 0.5, g);       // arms holding the reins
      var whip = cyl(0.015, 0.015, 1.1, 0x5a3a1a, 0.34, 2.0, 0.7, g, 5); whip.rotation.x = -0.5;
      for (var kw = -1; kw <= 1; kw += 2) {                                          // two big spoked wheels (spin in Ent.updateRural)
        var wg = grp(kw * 0.86, 0.58, -0.55, g); wg.name = 'kw' + (kw < 0 ? 0 : 1);
        var rim2 = new T.Mesh(new T.TorusGeometry(0.54, 0.05, 6, 18), lam(0x4a3420)); rim2.rotation.y = Math.PI / 2; wg.add(rim2);
        for (var sp2 = 0; sp2 < 4; sp2++) { var spk = box(0.04, 1.06, 0.05, wd, 0, 0, 0, wg); spk.rotation.x = sp2 * Math.PI / 4; }
        cyl(0.09, 0.09, 0.12, 0x3a2a1a, 0, 0, 0, wg, 8).rotation.z = Math.PI / 2;
        mergeVC(mergeByMaterial(wg));
      }
      var don = grp(0, 0, 1.95, g); don.name = 'don';                                 // the donkey
      sph(0.34, dk, 0, 1.0, 0, don, 0.78, 0.82, 1.45); sph(0.3, dkL, 0, 0.88, 0, don, 0.7, 0.55, 1.2);   // body + pale belly
      box(0.5, 0.06, 0.6, 0xb8342a, 0, 1.3, -0.05, don);                              // red saddle cloth
      cyl(0.03, 0.05, 0.4, dk, 0, 0.95, -0.55, don, 6).rotation.x = 0.4;              // tail
      mergeVC(mergeByMaterial(don));
      var dhead = grp(0, 1.22, 0.45, don); dhead.name = 'dhead'; dhead.rotation.x = 0.5;
      cap(0.11, 0.28, dk, 0, 0.12, 0, dhead).rotation.x = -0.3;                       // neck
      sph(0.14, dk, 0, 0.32, 0.12, dhead, 0.9, 0.9, 1.5); sph(0.1, dkL, 0, 0.27, 0.3, dhead, 1, 0.9, 0.9);   // head + pale muzzle
      for (var de = -1; de <= 1; de += 2) { var ear2 = cap(0.04, 0.24, dk, de * 0.08, 0.55, 0.04, dhead); ear2.rotation.z = -de * 0.25; sph(0.025, 0x111111, de * 0.11, 0.38, 0.17, dhead); }   // long ears + eyes
      box(0.04, 0.3, 0.04, 0x222222, 0, 0.35, 0.02, dhead);                           // mane
      mergeVC(mergeByMaterial(dhead));
      for (var dl = 0; dl < 4; dl++) {
        var dleg = grp(dl % 2 ? 0.13 : -0.13, 0.78, dl < 2 ? 0.32 : -0.32, don); dleg.name = 'dl' + dl;
        cap(0.055, 0.5, dk, 0, -0.35, 0, dleg); cyl(0.05, 0.055, 0.07, 0x2a221c, 0, -0.75, 0, dleg, 8);
        mergeVC(mergeByMaterial(dleg));
      }
      hit = { halfW: 0.95, halfD: 1.9, y0: 0, y1: 2.0, color: 0x9a6a3a, tall: true };
    } else if (type === 'buffalo') {                                     // جاموسة: a black water buffalo standing across the lane (faces +x), an egret riding on its back
      var bf = 0x2f2c2b, bfD = 0x1e1c1b, bfH = 0x8a8478;
      var bb2 = grp(0, 0, 0, g);
      sph(0.55, bf, 0, 1.08, 0, bb2, 1.6, 0.85, 0.8); sph(0.45, bf, 0.55, 1.12, 0, bb2, 1, 1.05, 0.85); sph(0.44, bf, -0.62, 1.1, 0, bb2, 1, 0.95, 0.85);
      sph(0.36, 0x4a4542, 0.05, 0.86, 0, bb2, 1.4, 0.5, 0.7);                         // dusty belly
      var btail = cyl(0.03, 0.04, 0.7, bf, -1.05, 0.85, 0, bb2, 6); btail.rotation.z = -0.2;
      for (var mudp = 0; mudp < 4; mudp++) sph(0.16, 0x6b5a40, -0.5 + mudp * 0.32, 0.72 + (mudp % 2) * 0.1, (mudp % 2 ? 1 : -1) * 0.3, bb2, 1.4, 0.6, 0.3);   // dried mud on the flanks
      mergeVC(mergeByMaterial(bb2));
      var bhead = grp(1.05, 1.15, 0, g); bhead.name = 'head';
      sph(0.24, bf, 0.14, -0.05, 0, bhead, 1.3, 0.95, 0.9); sph(0.15, 0x3a3634, 0.38, -0.16, 0, bhead, 1, 0.8, 1.05);   // head + broad muzzle
      for (var bh = -1; bh <= 1; bh += 2) {
        var hcv = new T.CatmullRomCurve3([new T.Vector3(0.08, 0.12, bh * 0.14), new T.Vector3(-0.02, 0.2, bh * 0.38), new T.Vector3(-0.22, 0.18, bh * 0.5), new T.Vector3(-0.32, 0.05, bh * 0.42)]);
        bhead.add(new T.Mesh(new T.TubeGeometry(hcv, 10, 0.05, 6, false), lam(bfH)));   // crescent horns swept back
        sph(0.03, 0x111111, 0.26, 0.04, bh * 0.15, bhead); sph(0.07, bf, 0.05, 0.02, bh * 0.25, bhead, 0.5, 1, 1.5);      // eyes + ears
      }
      mergeVC(mergeByMaterial(bhead));
      for (var bl = 0; bl < 4; bl++) {
        var bleg = grp(bl < 2 ? 0.6 : -0.65, 0.8, bl % 2 ? 0.24 : -0.24, g); bleg.name = 'leg' + bl;
        cap(0.1, 0.45, bf, 0, -0.32, 0, bleg); cyl(0.09, 0.1, 0.08, bfD, 0, -0.75, 0, bleg, 8);
        mergeVC(mergeByMaterial(bleg));
      }
      var egret = grp(-0.2, 1.55, 0, g); egret.name = 'egret';                       // أبو قردان
      sph(0.1, 0xffffff, 0, 0.12, 0, egret, 1.5, 0.8, 0.8); cap(0.025, 0.14, 0xffffff, 0.1, 0.25, 0, egret).rotation.z = -0.4;
      sph(0.045, 0xffffff, 0.16, 0.34, 0, egret); cyl(0.008, 0.016, 0.1, 0xf2c14e, 0.23, 0.33, 0, egret, 5).rotation.z = Math.PI / 2;
      cyl(0.008, 0.008, 0.12, 0x222222, 0.02, 0.0, 0.03, egret, 4); cyl(0.008, 0.008, 0.12, 0x222222, -0.02, 0.0, -0.03, egret, 4);
      mergeVC(mergeByMaterial(egret));
      hit = { halfW: 1.25, halfD: 0.45, y0: 0, y1: 1.7, color: 0x3a3634, tall: true };
    } else if (type === 'tractor') {                                     // جرار: red farm tractor with a canvas sunshade, huge rear wheels. Faces +z
      var trc = [0xc0392b, 0x2f6fb0][vi % 2], trm = lam(trc);
      box(0.9, 0.75, 1.6, trm, 0, 1.05, 0.95, g);                                    // bonnet
      box(0.92, 0.12, 1.62, 0x2a2a2e, 0, 1.47, 0.95, g);
      box(0.7, 0.4, 0.08, 0x30343a, 0, 1.0, 1.78, g);                                // grille
      box(1.2, 0.18, 0.3, 0x3a3a40, 0, 0.55, 1.85, g);                               // front weights
      box(1.0, 0.5, 1.0, trm, 0, 0.95, -0.55, g);                                    // body over the rear axle
      for (var fe = -1; fe <= 1; fe += 2) box(0.42, 0.08, 1.3, trm, fe * 0.78, 1.62, -0.55, g);   // mudguards
      box(0.5, 0.12, 0.45, 0x222226, 0, 1.55, -0.55, g); box(0.5, 0.5, 0.1, 0x222226, 0, 1.8, -0.8, g);   // seat
      cyl(0.05, 0.05, 1.1, 0x2a2a2e, 0.32, 2.0, 1.4, g, 6); cyl(0.07, 0.05, 0.1, 0x2a2a2e, 0.32, 2.58, 1.4, g, 6);   // exhaust stack
      for (var px2 = -1; px2 <= 1; px2 += 2) for (var pz2 = -1; pz2 <= 1; pz2 += 2) box(0.05, 1.3, 0.05, 0xcfcfcf, px2 * 0.6, 2.25, -0.55 + pz2 * 0.55, g);
      box(1.5, 0.06, 1.5, new T.MeshLambertMaterial({ map: stripeTexR('#f2c14e', '#2e7d4f') }), 0, 2.92, -0.55, g);   // striped sunshade
      box(1.2, 0.2, 0.3, 0x3a3a40, 0, 0.7, -1.4, g);                                 // rear hitch
      hit = { halfW: 1.05, halfD: 1.7, y0: 0, y1: 2.9, color: trc, tall: true };
      rig = { sx: 0, sy: 1.6, sz: -0.5, sc: 0.85, lights: [-0.3, 0.3], ly: 1.2, lamp: 0.45, ax: [{ z: -0.55, r: 0.78, xs: [-0.82, 0.82], w: 0.38 }, { z: 1.25, r: 0.42, xs: [-0.62, 0.62], w: 0.22 }] };
    } else if (type === 'hay') {                                         // بالات قش: two golden straw bales tied with twine, low enough to jump
      var hayM = new T.MeshLambertMaterial({ map: hayTex() });
      box(1.9, 0.6, 0.85, hayM, 0, 0.3, 0, g); box(1.1, 0.5, 0.75, hayM, 0.25, 0.85, 0.02, g);
      for (var tw2 = -1; tw2 <= 1; tw2 += 2) { box(0.04, 0.62, 0.87, 0x8a5a2a, tw2 * 0.5, 0.3, 0, g); box(0.04, 0.52, 0.77, 0x8a5a2a, 0.25 + tw2 * 0.3, 0.85, 0.02, g); }
      for (var st2 = 0; st2 < 6; st2++) { var stw = box(0.3, 0.02, 0.03, 0xe8c66a, -0.8 + st2 * 0.3, 0.02, 0.5 + (st2 % 2) * 0.1, g); stw.rotation.y = st2; }   // loose straw on the road
      hit = { halfW: 1.0, halfD: 0.45, y0: 0, y1: 1.05, color: 0xe0b44c };
    } else if (type === 'balls') {                                       // عربية كور: a cart piled with footballs and training cones, low enough to jump
      var bm = lam(0x3a7bd5), bk = lam(0x2a2a30);
      box(1.8, 0.08, 0.9, bm, 0, 0.32, 0, g); box(0.05, 0.75, 0.9, bm, -0.9, 0.68, 0, g); box(0.05, 0.5, 0.9, bm, 0.9, 0.55, 0, g);
      for (var kw = -1; kw <= 1; kw += 2) for (var kz = -1; kz <= 1; kz += 2) { var kwh = cyl(0.13, 0.13, 0.08, bk, kw * 0.7, 0.13, kz * 0.36, g, 10); kwh.rotation.z = Math.PI / 2; }
      for (var bi = 0; bi < 9; bi++) { sph(0.2, bi % 3 === 1 ? 0xe9e9e9 : 0xffffff, -0.55 + (bi % 3) * 0.55, 0.62 + (bi > 5 ? 0.3 : 0), -0.22 + (bi % 2) * 0.38, g); sph(0.08, 0x222222, -0.55 + (bi % 3) * 0.55 + 0.1, 0.68 + (bi > 5 ? 0.3 : 0), -0.22 + (bi % 2) * 0.38 + 0.15, g); }
      cyl(0.0, 0.12, 0.3, 0xff7a1a, 0.55, 1.1, 0.2, g, 8);
      hit = { halfW: 1.0, halfD: 0.45, y0: 0, y1: 1.1, color: 0x3a7bd5 };
    } else if (type === 'licorice') {                                    // عرقسوس: a street seller with a tall brass urn on his back and a belt of glasses (stands across the lane)
      var rob = pick([0x2f6f5e, 0x8a4b2f, 0x2f5d7c]), brass = lam(0xd9a431);
      cyl(0.2, 0.26, 1.0, rob, 0, 0.5, 0, g, 12); sph(0.19, pick([0xd9a27a, 0xc68a5e]), 0, 1.22, 0, g); cyl(0.16, 0.19, 0.1, 0xf2ece0, 0, 1.4, 0, g, 12);      // robe, head, white cap
      box(0.5, 0.1, 0.34, 0xc4272d, 0, 0.78, 0, g);                                                                            // red sash
      cyl(0.17, 0.12, 1.15, brass, 0, 1.25, -0.38, g, 14); cyl(0.2, 0.17, 0.12, brass, 0, 1.86, -0.38, g, 14); cyl(0.11, 0.2, 0.2, brass, 0, 1.98, -0.38, g, 14); sph(0.07, 0xc4272d, 0, 2.12, -0.38, g);  // the urn
      var spout = cyl(0.03, 0.03, 0.55, brass, 0.22, 1.0, -0.12, g, 6); spout.rotation.z = -0.9;
      for (var gl = 0; gl < 5; gl++) { var ga = -0.5 + gl * 0.25; cyl(0.05, 0.04, 0.12, 0xdfeff2, ga * 0.5, 0.88, 0.2, g, 8); }  // glasses on the belt
      hit = { halfW: 0.5, halfD: 0.45, y0: 0, y1: 2.15, color: 0xd9a431, tall: true };
    } else if (type === 'sugarcane') {                                   // عصير قصب: a juice cart with a bundle of green canes, a red-wheel press and a striped awning
      var swh = lam(0x1c1c1c), cartM = lam(0xb9792f);
      box(1.7, 0.14, 1.0, cartM, 0, 0.72, 0, g); box(1.7, 0.4, 0.06, cartM, 0, 0.95, 0.5, g); box(1.7, 0.4, 0.06, cartM, 0, 0.95, -0.5, g);
      for (var cw = -1; cw <= 1; cw += 2) { var cwh = cyl(0.36, 0.36, 0.1, swh, cw * 0.88, 0.36, 0.1, g, 14); cwh.rotation.z = Math.PI / 2; }
      for (var cn = 0; cn < 9; cn++) { var cane = cyl(0.04, 0.05, 1.7, pick([0x4f9a3c, 0x6bb04a, 0x3f8a32]), -0.55 + (cn % 5) * 0.12, 1.55, -0.28 + Math.floor(cn / 5) * 0.14, g, 6); cane.rotation.z = 0.22 - (cn % 3) * 0.05; }
      box(0.5, 0.6, 0.45, 0x9aa3ae, 0.5, 1.2, 0.0, g); var rw = cyl(0.2, 0.2, 0.05, 0xd63031, 0.5, 1.35, 0.27, g, 12); rw.rotation.x = Math.PI / 2;
      for (var aw = 0; aw < 6; aw++) box(0.3, 0.05, 1.3, aw % 2 ? 0xffffff : 0x2f9d4a, -0.75 + aw * 0.3, 2.1 + 0.0, 0, g);
      for (var ap2 = -1; ap2 <= 1; ap2 += 2) box(0.05, 1.4, 0.05, 0x6b4a2a, ap2 * 0.8, 1.4, 0.55, g);
      cyl(0.09, 0.07, 0.16, 0xdfeff2, -0.1, 0.87, 0.25, g, 8);
      hit = { halfW: 0.95, halfD: 0.65, y0: 0, y1: 2.15, color: 0x6bb04a, tall: true };
    } else if (type === 'pothole') {                                     // حفرة في الأسفلت: a dark broken hole with rubble and two cones, low enough to jump over
      var hl = cyl(0.95, 0.95, 0.03, 0x111214, 0, 0.04, 0, g, 18); hl.scale.z = 0.75;
      for (var rb = 0; rb < 10; rb++) { var ra = rb / 10 * 6.283; box(0.24, 0.14, 0.2, pick([0x55504a, 0x6a645c, 0x45413c]), Math.cos(ra) * 1.0, 0.08, Math.sin(ra) * 0.78, g).rotation.y = ra; }
      for (var cc = -1; cc <= 1; cc += 2) { cyl(0.02, 0.17, 0.5, 0xff6a1a, cc * 0.95, 0.27, 0.9, g, 10); cyl(0.17, 0.17, 0.05, 0xff6a1a, cc * 0.95, 0.03, 0.9, g, 10); cyl(0.095, 0.115, 0.1, 0xffffff, cc * 0.95, 0.3, 0.9, g, 10); }
      hit = { halfW: 0.95, halfD: 0.65, y0: 0, y1: 0.45, color: 0x222222 };
    } else if (type === 'zaffa') {                                       // زفّة: a lane full of dancing guests, a drummer and a man with a mizmar (tall: change lane)
      [[-0.55, -0.55, 'man'], [0.0, -0.6, 'man'], [0.55, -0.5, 'woman'], [-0.52, 0.15, 'woman'], [0.05, 0.62, 'drummer'], [0.62, 0.2, 'man'], [-0.6, 0.85, 'man'], [0.68, 0.85, 'kid']].forEach(function (d, ix) { wPerson(g, d[0], d[1], { kind: d[2], d: d[2] === 'drummer' ? 1 : [2, 5, 2, 3, 1, 3, 2, 2][ix], ry: (ix % 3 ? 0 : Math.PI) + (ix % 3 - 1) * 0.4, i: ix }); });
      for (var zc = 0; zc < 8; zc++) sph(0.05, glow(pick([0xff5d8f, 0xffd23f, 0x6fd16f, 0x9be8ff])), -0.7 + zc * 0.2, 2.1 + (zc % 2) * 0.12, -0.9 + (zc % 3) * 0.5, g);
      Flora.bakeCrowd(g);
      hit = { halfW: 1.0, halfD: 1.05, y0: 0, y1: 1.9, color: 0xf2b630, tall: true };
    } else if (type === 'train') {                                      // قطر ركاب كبير: locomotive + 1-2 carriages, or two carriages; tall, change lane to avoid it
      var nCar = vi === 0 ? 2 : 1, hasLoco = vi !== 2, tl = (hasLoco ? TR_LEN_LOCO : 0) + (vi === 2 ? 2 : nCar) * TR_LEN_CAR + ((hasLoco ? 1 : 0) + (vi === 2 ? 2 : nCar) - 1) * 0.35, tz0 = tl / 2;
      if (hasLoco) { trainLoco(g, tz0 - TR_LEN_LOCO / 2); tz0 -= TR_LEN_LOCO + 0.35; }
      for (var tcn = 0; tcn < (vi === 2 ? 2 : nCar); tcn++) { trainCar(g, tz0 - TR_LEN_CAR / 2, TR_LEN_CAR, vi === 2 ? 1 : 0, vi === 2 && tcn === 0); tz0 -= TR_LEN_CAR + 0.35; }
      hit = { halfW: 1.4, halfD: tl / 2, y0: 0, y1: 3.4, color: TR_GREEN, tall: true };
    } else if (type === 'ramp') {                                         // عربية نقل فاضية: an empty flat wagon coupled in front of a train, its deck rises like a stairway to the roofs
      var rL = 10.5, rA = Math.atan(3.4 / rL), rS = Math.sqrt(rL * rL + 3.4 * 3.4), rq;
      var rm = trMat('ramp', 256, 1024, function (c, w, h) {
        for (var k = 0; k < 16; k++) { c.fillStyle = k % 2 ? '#b9803f' : '#c98f4a'; c.fillRect(0, k * 64, w, 64); c.fillStyle = 'rgba(60,30,8,.45)'; c.fillRect(0, k * 64 + 60, w, 4); }
        c.lineWidth = 30; c.lineJoin = 'round'; for (k = 0; k < 5; k++) { var y = 70 + k * 200; c.strokeStyle = '#7a4a12'; c.beginPath(); c.moveTo(62, y + 88); c.lineTo(128, y + 22); c.lineTo(194, y + 88); c.stroke(); c.strokeStyle = '#ffd23c'; c.beginPath(); c.moveTo(62, y + 78); c.lineTo(128, y + 12); c.lineTo(194, y + 78); c.stroke(); } });
      var rp = trPlane(2.5, rS, rm, 0, 1.72, 0.75, g); rp.rotation.x = -Math.PI / 2 + rA;
      box(2.6, 0.16, rS, 0x6d4a22, 0, 1.6, 0.75, g).rotation.x = rA;
      box(2.6, 0.18, 1.55, 0xc98f4a, 0, 3.3, -5.25, g);
      for (rq = 0; rq < 12; rq++) { var rt = (rq + 0.6) / 12; box(2.42, 0.09, 0.13, 0xfff1c9, 0, 3.4 * rt + 0.05, 6 - rL * rt, g).rotation.x = rA; }                       // the steps
      for (rq = -1; rq <= 1; rq += 2) {
        box(0.16, 0.3, rS, 0x1f6fb5, rq * 1.32, 1.72, 0.75, g).rotation.x = rA; box(0.16, 0.3, 1.6, 0x1f6fb5, rq * 1.32, 3.36, -5.25, g);
        for (var rz = -5.7; rz < 3; rz += 1.7) { var ry = rz < -4.5 ? 3.25 : (6 - rz) / rL * 3.4 - 0.1; box(0.14, ry - 0.6, 0.14, 0xf2c14e, rq * 1.2, (ry + 0.6) / 2, rz, g); }
      }
      box(2.5, 0.28, 9.2, 0x2c3037, 0, 0.62, -1.4, g); trainWheels(g, 1.2, 2, 0.4); trainWheels(g, -4.2, 2, 0.4);
      hit = { halfW: 1.4, halfD: 6, y0: 0, y1: 3.4, color: 0xf2c14e, tall: true, ramp: rL };
    } else if (type === 'loco') {                                         // a single green locomotive on its own: tall, change lane
      trainLoco(g, 0);
      hit = { halfW: 1.4, halfD: TR_LEN_LOCO / 2, y0: 0, y1: 3.4, color: TR_GREEN, tall: true };
    } else if (type === 'crossing') {                                      // مزلقان: rails across the road with gates and a flashing X sign (harmless: only dressing)
      for (var cx = -4.4; cx <= 4.41; cx += 0.55) box(0.24, 0.06, 2.2, 0x4a3a2c, cx, 0.03, 0, g);
      box(9.2, 0.07, 0.1, 0x9aa0a8, 0, 0.1, -0.72, g); box(9.2, 0.07, 0.1, 0x9aa0a8, 0, 0.1, 0.72, g);
      for (var gs = -1; gs <= 1; gs += 2) {
        var gx = gs * 4.35; cyl(0.07, 0.07, 2.6, 0xf4f4f4, gx, 1.3, 1.4, g, 6);
        var arm = box(3.0, 0.1, 0.1, 0xd62839, gx - gs * 1.1, 2.1, 1.4, g); arm.rotation.z = gs * 0.95; box(0.5, 0.12, 0.1, 0xf4f4f4, gx - gs * 0.35, 1.6, 1.4, g);
        var xa = box(0.9, 0.14, 0.04, 0xf4f4f4, gx, 2.5, 1.4, g); xa.rotation.z = 0.6; var xb = box(0.9, 0.14, 0.04, 0xf4f4f4, gx, 2.5, 1.4, g); xb.rotation.z = -0.6;
        sph(0.12, new T.MeshBasicMaterial({ color: 0xff2a2a }), gx - gs * 0.28, 2.1, 1.36, g); sph(0.12, new T.MeshBasicMaterial({ color: 0xff2a2a }), gx + gs * 0.28, 2.1, 1.36, g);
      }
      hit = { halfW: 0.4, halfD: 1.2, y0: -3, y1: -2, color: 0xd62839 };
    } else if (type === 'bags') {                                        // عربية شنط: an airport luggage trolley piled with suitcases, low enough to jump
      var tm = lam(0x9aa3ae), tk = lam(0x2a2a30);
      box(1.8, 0.08, 0.9, tm, 0, 0.32, 0, g); box(0.05, 0.75, 0.9, tm, -0.9, 0.68, 0, g);
      for (var bw = -1; bw <= 1; bw += 2) for (var bz = -1; bz <= 1; bz += 2) { var bwh = cyl(0.13, 0.13, 0.08, tk, bw * 0.7, 0.13, bz * 0.36, g, 10); bwh.rotation.z = Math.PI / 2; }
      var BC = [0xd62839, 0x1f5f9e, 0x2a2a30, 0xe0b44c, 0x2e8b57, 0x8e44ad];
      box(0.75, 0.42, 0.62, BC[(Math.random() * 6) | 0], -0.42, 0.57, 0, g); box(0.8, 0.46, 0.6, BC[(Math.random() * 6) | 0], 0.42, 0.59, 0.02, g);
      box(0.7, 0.3, 0.52, BC[(Math.random() * 6) | 0], 0.05, 0.95, 0, g).rotation.y = 0.15;
      box(0.22, 0.04, 0.05, tk, -0.42, 0.8, 0, g); box(0.22, 0.04, 0.05, tk, 0.42, 0.84, 0, g);    // handles
      hit = { halfW: 1.0, halfD: 0.45, y0: 0, y1: 1.1, color: 0x1f5f9e };
    } else if (type === 'moto') {                                            // موتوسيكل الدليفري: a slim scooter that slips between two lanes, rider in a helmet, big box behind
      var mr = lam([0xe4342b, 0x1f8f5a, 0xf08a1c][vi % 3]), mk = 0x1b1d22, sk = 0xc98e62, jk = lam([0xff7a14, 0xc6e01e, 0xff7a14][vi % 3]), hm = lam([0xffffff, 0xffd21f, 0xffffff][vi % 3]);   // bright delivery jacket and helmet, seen from far off
      [-0.72, 0.74].forEach(function (z) { cyl(0.27, 0.27, 0.13, mk, 0, 0.27, z, g, 16).rotation.z = Math.PI / 2; cyl(0.15, 0.15, 0.15, 0xc9ced8, 0, 0.27, z, g, 12).rotation.z = Math.PI / 2; });
      prof([[-0.98, 0.42], [-0.45, 0.36], [0.28, 0.3], [0.34, 0.4], [-0.3, 0.44], [-0.42, 0.72], [-0.98, 0.74]], 0.32, 0.05, mr, g);          // tail and footboard
      prof([[0.36, 0.3], [0.5, 0.34], [0.72, 1.0], [0.62, 1.04], [0.34, 0.42]], 0.44, 0.05, mr, g);                                      // leg shield
      prof([[0.48, 0.5], [0.95, 0.5], [0.8, 0.62], [0.56, 0.64]], 0.17, 0.03, mr, g);                                                       // front mudguard
      box(0.3, 0.1, 0.72, mk, 0, 0.8, -0.42, g); bar(0, 0.74, 0.3, 0.6, 1.1, 0.07, 0xaab0b8, g); box(0.62, 0.05, 0.05, mk, 0, 1.13, 0.56, g);
      lampF(0, 1.02, 0.7, 0.1, g); [-1, 1].forEach(function (q) { box(0.03, 0.16, 0.03, mk, q * 0.24, 1.22, 0.56, g); box(0.13, 0.08, 0.03, 0xaebccb, q * 0.27, 1.32, 0.56, g); });
      var mpl = new T.MeshLambertMaterial({ map: textTex(160, 72, '#fff8e2', '#c4271d', 'دليفري', 52) }); box(0.36, 0.17, 0.02, mpl, 0, 0.72, 0.7, g).rotation.x = -0.32;
      [-1, 1].forEach(function (q) {                                                                                                       // the rider: seated, knees forward, hands on the bars
        limbM(0.085, lam(0x2f3a4f), q * 0.1, 0.92, -0.28, q * 0.17, 0.86, 0.14, g); limbM(0.07, lam(0x2f3a4f), q * 0.17, 0.86, 0.14, q * 0.15, 0.44, 0.1, g); box(0.11, 0.09, 0.26, 0x15161a, q * 0.15, 0.43, 0.18, g);
        limbM(0.07, jk, q * 0.22, 1.42, -0.2, q * 0.31, 1.17, 0.08, g); limbM(0.058, jk, q * 0.31, 1.17, 0.08, q * 0.27, 1.16, 0.5, g); sph(0.065, sk, q * 0.27, 1.17, 0.54, g);
      });
      limbM(0.185, jk, 0, 0.98, -0.3, 0, 1.36, -0.2, g); box(0.36, 0.06, 0.02, 0xffffff, 0, 1.2, -0.05, g); box(0.36, 0.06, 0.02, 0xffffff, 0, 1.08, -0.08, g); cyl(0.06, 0.07, 0.12, sk, 0, 1.55, -0.17, g, 10);
      sph(0.125, sk, 0, 1.68, -0.12, g, 1, 1.1, 1); sph(0.178, hm, 0, 1.75, -0.16, g, 1, 0.98, 1.08); box(0.27, 0.05, 0.05, 0x16202c, 0, 1.81, 0.02, g).rotation.x = -0.25; sph(0.105, sk, 0, 1.68, -0.055, g, 1.05, 1.1, 1); [-1, 1].forEach(function (q) { sph(0.017, 0x15161a, q * 0.045, 1.71, 0.045, g); }); box(0.07, 0.012, 0.02, 0x7a2a22, 0, 1.635, 0.043, g); box(0.24, 0.03, 0.05, 0x15161a, 0, 1.575, -0.08, g);
      box(0.56, 0.52, 0.5, mr, 0, 1.16, -0.86, g); box(0.6, 0.05, 0.54, 0xf6f1de, 0, 1.43, -0.86, g); box(0.58, 0.07, 0.52, 0xf6f1de, 0, 1.0, -0.86, g);
      motoGlow = motoGlow || new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, map: canvasTex(64, 64, function (c) { var q = c.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,250,220,1)'); q.addColorStop(0.3, 'rgba(255,226,140,0.55)'); q.addColorStop(1, 'rgba(255,210,110,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }) });
      var mgl = new T.Mesh(new T.PlaneGeometry(1.05, 1.05), motoGlow); mgl.position.set(0, 1.02, 0.86); g.add(mgl);                            // headlight on, day and night
      hit = { halfW: 0.42, halfD: 1.3, y0: 0, y1: 2.3, color: 0xe4342b, tall: true };
    } else if (type === 'island') {                                          // جزيرة: a planted island in the middle of the street (centre lane), low enough never to hide the road
      var IL = 17, kb = new T.MeshLambertMaterial({ map: stripeTexR('#f4f2ea', '#22252b') });
      [-1, 1].forEach(function (q) { for (var z = 0; z < 17; z++) box(0.2, 0.3, 2, z % 2 ? 0xf6f4ec : 0x23262c, q * 0.86, 0.15, -IL + 1 + z * 2, g); });
      [IL, -IL].forEach(function (z) { var c = cyl(0.96, 0.96, 0.3, 0xf2c21a, 0, 0.15, z, g, 22); c.scale.z = 0.75; }); box(1.54, 0.26, IL * 2, 0x5d9b3c, 0, 0.14, 0, g); 
      [IL, -IL].forEach(function (z) { var c = cyl(0.74, 0.74, 0.02, 0x5d9b3c, 0, 0.31, z, g, 20); c.scale.z = 0.72; });
      cyl(0.045, 0.045, 1.7, 0x9aa3ae, 0, 1.0, IL + 0.1, g, 8);                                                                       // "either side" sign: a round blue plate with two arrows, over a black-and-yellow board
      var kr = new T.MeshBasicMaterial({ transparent: true, alphaTest: 0.4, map: canvasTex(128, 128, function (c) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#1560b8'; c.beginPath(); c.arc(64, 64, 55, 0, 7); c.fill(); c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = 11; c.lineCap = 'round';
        [-1, 1].forEach(function (q) { c.beginPath(); c.moveTo(64 + q * 8, 38); c.lineTo(64 + q * 27, 82); c.stroke(); c.beginPath(); c.moveTo(64 + q * 37, 100); c.lineTo(64 + q * 10, 88); c.lineTo(64 + q * 41, 74); c.fill(); }); }) });
      var rs = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), kr); rs.position.set(0, 2.15, IL + 0.16); g.add(rs);
      var cb = new T.MeshLambertMaterial({ map: canvasTex(128, 64, function (c, w, h) { c.fillStyle = '#ffce1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#16181d'; [-1, 1].forEach(function (q) { for (var i = 0; i < 2; i++) { var x = 64 + q * (12 + i * 28); c.beginPath(); c.moveTo(x, 4); c.lineTo(x + q * 13, 4); c.lineTo(x + q * 27, 32); c.lineTo(x + q * 13, 60); c.lineTo(x, 60); c.lineTo(x + q * 14, 32); c.fill(); } }); }) });
      box(1.35, 0.62, 0.06, cb, 0, 1.02, IL + 0.16, g);
      hit = { halfW: 0.95, halfD: IL + 0.75, y0: 0, y1: 9, color: 0x5d9b3c, tall: true, long: true, isl: true };
    } else { // cart
      var wood = lam(0xa8672e), wh = lam(0x2a2a30);
      box(1.7, 0.9, 2.2, wood, 0, 0.95, 0, g);
      box(1.74, 0.12, 2.24, 0xf1d9a7, 0, 1.46, 0, g);
      for (var px = -1; px <= 1; px += 2) for (var pz = -1; pz <= 1; pz += 2) box(0.08, 0.9, 0.08, 0xcccccc, px * 0.8, 1.9, pz * 1.0, g);
      box(1.9, 0.08, 2.5, new T.MeshLambertMaterial({ map: T_AWN }), 0, 2.38, 0, g);
      for (var f = 0; f < 6; f++) sph(0.13, pick([0xe63946, 0xffc83d, 0x58b368, 0xff8a3d]), -0.6 + (f % 3) * 0.6, 1.62, -0.5 + Math.floor(f / 3) * 0.7, g);
      var w1 = cyl(0.4, 0.4, 0.14, wh, -0.92, 0.4, 0.2, g, 14); w1.rotation.z = Math.PI / 2;
      var w2 = cyl(0.4, 0.4, 0.14, wh, 0.92, 0.4, 0.2, g, 14); w2.rotation.z = Math.PI / 2;
      box(1.5, 0.5, 0.04, new T.MeshLambertMaterial({ map: T_FOOD }), 0, 0.95, 1.12, g);  // sign facing the runner
      cyl(0.22, 0.2, 0.3, 0x9aa3ae, 0.45, 1.67, -0.6, g, 12); cyl(0.24, 0.24, 0.04, 0x6d7580, 0.45, 1.83, -0.6, g, 12); // pot + lid
      box(0.6, 0.06, 0.5, 0x2b2b2b, -0.35, 1.55, -0.6, g);                               // griddle
      for (var lb = -1; lb <= 1; lb += 2) sph(0.1, new T.MeshBasicMaterial({ color: 0xffe08a }), lb * 0.75, 2.25, 1.15, g); // bulbs
      hit = { halfW: 0.95, halfD: 1.3, y0: 0, y1: 2.45, color: 0xff7b29, tall: true };
    }
    var czShift = 0;
    mergeByMaterial(g); mergeVC(g, true);          // the static body's many colours in one draw call
    if (rig) g.children.forEach(function (c) { if (c.isMesh && c.material === vcMat) c.material = carVC || (carVC = glossy(new T.MeshLambertMaterial({ vertexColors: true }), 0.42)); });   // painted, polished bodywork
    if (type === 'van' || type === 'cart' || type === 'tuktuk' || type === 'taxi' || type === 'ambu' || type === 'cop' || type === 'truck' || type === 'karo' || type === 'tractor') {   // centre the model on its hit box so the visible nose is exactly where it hurts
      var bb = new T.Box3().setFromObject(g), cz = (bb.max.z + bb.min.z) / 2;
      g.children.forEach(function (c) { c.position.z -= cz; }); czShift = -cz;
      hit.halfD = (bb.max.z - bb.min.z) / 2;
    }
    if (type === 'island') {
      for (var ip = 0; ip < 5; ip++) { var pm = Flora.mesh(Flora.palm(ip % 3)); pm.scale.setScalar([0.42, 0.37, 0.48][ip % 3]); pm.position.set(0, 0.26, 13.2 - ip * 6.7); pm.rotation.y = ip * 1.9; g.add(pm); }
      var IB = Ent._islBeds || (Ent._islBeds = [[0xe8344a, 0xff7a8a], [0xffc21a, 0xffe25a], [0xff6fb0, 0xffb4d6]].map(Flora.flowerBed));
      for (var ib = 0; ib < 5; ib++) { var bd = Flora.mesh(IB[ib % 3]); bd.scale.set(0.95, 0.85, 1); bd.position.set(0, 0.27, 16 - ib * 6.7); g.add(bd); }
      var ar2 = new T.Mesh(new T.PlaneGeometry(6.2, 5.2), roadPaint('split')); ar2.rotation.x = -Math.PI / 2; ar2.position.set(0, 0.02, IL + 5.6); ar2.renderOrder = -2; g.add(ar2);
      return { mesh: g, hit: hit, type: type };
    }
    var sbb = new T.Box3().setFromObject(g);                              // soft ground shadow under every vehicle (cheap, crisp, no shadow maps)
    var shd = new T.Mesh(new T.PlaneGeometry((sbb.max.x - sbb.min.x) * 1.25, (sbb.max.z - sbb.min.z) * 1.2), softShadowMat());
    shd.rotation.x = -Math.PI / 2; shd.position.set((sbb.max.x + sbb.min.x) / 2, 0.035, (sbb.max.z + sbb.min.z) / 2); shd.renderOrder = -1; g.add(shd);
    if (rig) {                                                           // driver + night headlights go in after the merge/centering
      var host = addVehicleFX(g, rig, hit, czShift);
      addDriver(host, rig.sx, rig.sy, rig.sz + czShift, rig.sc, (di === undefined ? vi : di) + (type === "taxi" ? 2 : type === "truck" ? 1 : 0));
      headlights(host, rig.lights, rig.ly, hit.halfD, 5);
    }
    return { mesh: g, hit: hit, type: type, drv: !!rig };
  }
  var _softShadow = null;
  function softShadowMat() {
    if (_softShadow) return _softShadow;
    var cv = document.createElement('canvas'); cv.width = cv.height = 64; var cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 4, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.34)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
    _softShadow = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.85 });
    return _softShadow;
  }
  var protoCache = {};

  /* ================= فرح: street wedding (the crowd that blocks one lane, plus the tent, the couple and the lights beside it) ================= */
  var WED_DRESS = [0xd63a6a, 0x2f9d6a, 0xf2b630, 0x7a3fc4, 0x2a86d6, 0xe8603a, 0xc2185b];
  function wPerson(parent, x, z, o) {                                   // a guest: the same jointed townsfolk in party clothes, posed for the dance that the shader plays
    var FK = Ent.folkKit(), look = FK.look, paintFolk = FK.paintFolk, folk = FK.folk, latM = FK.latM, psph = FK.psph, pcyl = FK.pcyl;
    var g = grp(x, 0, z, parent), k = o.kind, i = o.i || 0, fem = k === 'bride' || k === 'woman' || k === 'hijab', kid = k === 'kid', M = {}, R = Math.random;
    g.name = 'wp'; g.userData = { ph: R() * 6.28, k: k, i: i, d: o.d }; if (o.ry) g.rotation.y = o.ry;
    ['skin', 'shirt', 'pants', 'hair', 'acc', 'shoe'].forEach(function (q) { M[q] = new T.MeshLambertMaterial(); });
    var fk = k === 'bride' ? 'woman' : k === 'groom' ? 'man' : k === 'drummer' ? 'galabiya' : k === 'man' && i % 4 === 2 ? 'galabiya' : k === 'woman' && i % 2 ? 'hijab' : k, w = look(fk); w.bag = 0; w.cap = 0; if (w.face === 3) w.face = 0;
    paintFolk(M, fk, w);
    if (k === 'bride') { w.fit = 2; w.hair = 2; w.band = false; M.shirt.color.setHex(0xfffaf2); M.pants.color.setHex(0xfffaf2); M.acc.color.setHex(0xf0dcae); M.hair.color.setHex(0x3a2012); M.skin.color.setHex(0xf1c8a4); }
    else if (k === 'groom') { w.fit = 1; w.hair = 2; w.face = 0; M.shirt.color.setHex(0x1a2036); M.pants.color.setHex(0x1a2036); M.acc.color.setHex(0x2a3252); M.shoe.color.setHex(0x111111); M.hair.color.setHex(0x1b1310); M.skin.color.setHex(0xe0ac84); }
    else if (fk === 'man') { w.fit = i % 3 ? 1 : 3; var sc = pick([0x1d2a4a, 0x3a3d46, 0x5a2030, 0x2f4a40, 0x7a6a52]); M.shirt.color.setHex(w.fit === 3 ? pick([0xf6f3ea, 0x9cc4e4, 0xe8c4cc]) : sc); M.pants.color.setHex(w.fit === 3 ? 0x23283a : sc); M.acc.color.setHex(w.fit === 3 ? pick([0xb5342a, 0x1f3a63, 0xd9a431]) : sc).multiplyScalar(w.fit === 3 ? 1 : 1.35); M.shoe.color.setHex(0x1a1512); }
    else if (fk === 'woman' || fk === 'hijab') { w.fit = fk === 'woman' ? pick([0, 2]) : 0; var dc = pick(WED_DRESS); M.shirt.color.setHex(dc); M.pants.color.setHex(dc); M.acc.color.setHex(0xf2cf74); if (fk === 'hijab') M.hair.color.setHex(dc).lerp(new T.Color(0xffffff), 0.45); }
    else if (kid) { M.shirt.color.setHex(w.girl ? pick([0xff9ec4, 0xfff2e0, 0xb58af0]) : 0xf6f3ea); M.pants.color.setHex(0x23304f); M.acc.color.setHex(w.girl ? 0xffffff : 0xb5342a); w.fit = w.girl ? 0 : 0; }
    if (kid) g.scale.setScalar(0.64);
    var b = grp(0, 0, 0, g); b.name = 'wb'; var J = { body: b, hips: [], knees: [], sh: [], el: [], head: grp(0, kid ? 1.55 : 1.6, 0, b) }; J.head.scale.setScalar(kid ? 1.34 : 1.1);
    var mode = o.d, bend = k === 'bride' || k === 'groom' ? -0.95 : k === 'drummer' ? -0.9 : mode === 3 ? -0.8 : mode === 5 ? -0.5 : -0.75;
    [-1, 1].forEach(function (q) {
      var hip = grp(q * 0.1, 0.82, 0, b); J.hips.push(hip); J.knees.push(grp(0, -0.375, 0, hip));
      var a = grp(q * (fem || kid ? 0.235 : 0.262), 1.355, 0, b); a.name = q < 0 ? 'wl' : 'wr'; J.sh.push(a); var el = grp(0, -0.27, 0, a); J.el.push(el);
      if (mode === 2) el.rotation.z = q * 0.8; else el.rotation.x = bend;                                                                              // raised arms curve in over the head
    });
    folk(fk, w, M, J);
    if (k === 'bride') {
      latM('bg', [[0.62, 0.03], [0.56, 0.18], [0.42, 0.5], [0.26, 0.84], [0.17, 1.02]], 0xfffaf2, b, 0.95, 18); [[0.6, 0.1], [0.5, 0.33], [0.385, 0.58]].forEach(function (z, n) { latM('bgr' + n, [[z[0] + 0.035, z[1] - 0.03], [z[0] + 0.02, z[1] + 0.05]], 0xf3e6cf, b, 0.95, 18); });     // layered ball gown
      var vl = new T.Mesh(geoCache.veil || (geoCache.veil = new T.CylinderGeometry(0.2, 0.52, 1.5, 12, 1, true, Math.PI * 0.62, Math.PI * 0.76)), new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide })); vl.position.set(0, 1.0, 0.0); b.add(vl);
      var ti = new T.Mesh(geoCache.tiara || (geoCache.tiara = new T.TorusGeometry(0.17, 0.02, 5, 14, Math.PI)), lam(0xf2c14e)); ti.position.set(0, 0.17, 0.05); ti.rotation.x = -0.5; J.head.add(ti); [-1, 0, 1].forEach(function (z) { psph(z ? 0.024 : 0.034, lam(0xfff3c4), z * 0.07, 0.31 - Math.abs(z) * 0.02, 0.14, J.head); });
      for (var fl = 0; fl < 9; fl++) psph(0.062, lam([0xff7fa8, 0xffffff, 0xffb0c8][fl % 3]), Math.cos(fl * 0.8) * (fl ? 0.085 : 0), 1.02 + Math.sin(fl * 0.8) * (fl ? 0.085 : 0), 0.44, b); pcyl(0.03, 0.02, 0.2, lam(0x4f9a4a), 0, 0.9, 0.42, b);
    }
    if (k === 'groom') { [-1, 1].forEach(function (z) { box(0.07, 0.055, 0.03, 0xb5202c, z * 0.04, 1.4, 0.15, b); }); psph(0.035, lam(0xff7fa8), 0.13, 1.28, 0.168, b); }
    if (k === 'drummer') { var dr = cyl(0.3, 0.3, 0.3, 0xa83224, 0, 1.0, 0.42, b, 16); dr.rotation.z = Math.PI / 2; [-1, 1].forEach(function (z) { cyl(0.29, 0.29, 0.02, 0xf6ecd6, z * 0.16, 1.0, 0.42, b, 16).rotation.z = Math.PI / 2; cyl(0.31, 0.31, 0.03, 0xf2c14e, z * 0.13, 1.0, 0.42, b, 16).rotation.z = Math.PI / 2; }); box(0.05, 0.62, 0.02, 0x3a2418, 0.1, 1.26, 0.17, b).rotation.z = 0.35; J.el.forEach(function (e) { pcyl(0.014, 0.018, 0.34, lam(0xe0b878), 0, -0.32, 0.12, e).rotation.x = 1.2; }); }   // big tabla baladi
    if (mode === 5) pcyl(0.018, 0.022, 1.15, lam(0xb8803c), 0, -0.3, 0.1, J.el[1]).rotation.x = 1.5;                                                       // tahtib stick
    if (mode === 6) box(0.075, 0.15, 0.015, 0x14161c, 0, -0.34, 0.05, J.el[1]);                                                                             // filming on the phone
    return g;
  }
  Ent.wedAnim = function (L, t, near) {                                   // dancing: hops, waving hands, clapping; the couple only sways
    for (var i = 0; i < L.length; i++) {
      var p = L[i], ph = t * 5.2 + p.ph; if (!p.b) continue;
      if (p.k === 'bride' || p.k === 'groom') { p.b.position.y = Math.abs(Math.sin(ph * 0.5)) * 0.025; p.b.rotation.z = Math.sin(ph * 0.5) * 0.05; p.l.rotation.x = -0.6; p.r.rotation.x = -0.6; continue; }
      p.b.position.y = Math.abs(Math.sin(ph)) * 0.09; p.b.rotation.z = Math.sin(ph) * 0.06;
      if (p.k === 'drummer') { p.l.rotation.x = -1.3 + Math.sin(ph * 2) * 0.35; p.r.rotation.x = -1.3 - Math.sin(ph * 2) * 0.35; }
      else if (p.i % 2 === 0) { p.l.rotation.z = -2.4 + Math.sin(ph) * 0.4; p.r.rotation.z = 2.4 - Math.sin(ph + 1) * 0.4; }
      else { var c = Math.sin(ph * 2) * 0.35; p.l.rotation.x = -1.35 + c; p.r.rotation.x = -1.35 - c; p.l.rotation.z = -0.25; p.r.rotation.z = 0.25; }
    }
  };
  function wedBanner() {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; var g = cv.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, '#9b1b30'); gr.addColorStop(0.5, '#c4272d'); gr.addColorStop(1, '#9b1b30'); g.fillStyle = gr; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#f2c14e'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 112); g.fillStyle = '#ffe9a8'; g.font = '800 62px Cairo, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('ألف مبروك', 256, 68);
    var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  }
  var wedBannerTex = null, khayT = null;
  var glowDC = {}; function glowD(c) { return glowDC[c] || (glowDC[c] = new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); }
  Ent.createWedding = function (side) {                                    // tent + kosha + couple + crowd + string lights over the road; the road side is -side
    var R = new T.Group(), S = side, face = -S * Math.PI / 2, i;
    var PX = S * 5.3;
    // a khayamiya tent: striped cloth roof with a scalloped edge, appliqué walls behind the guests, turned poles, hanging lanterns
    var RC = [0xb5202c, 0xf3e6cf, 0x1f4f8a, 0xf3e6cf];
    for (i = 0; i < 22; i++) { var rz = -5.25 + i * 0.5, rf = box(1.5, 0.05, 0.5, RC[i % 4], S * 5.5, 3.72, rz, R); rf.rotation.z = -S * 0.16; cyl(0.25, 0.25, 0.04, RC[i % 4], S * 4.76, 3.72, rz, R, 12).rotation.z = Math.PI / 2; box(0.045, 0.26, 0.5, RC[i % 4], S * 4.76, 3.8, rz, R); }
    box(0.09, 0.07, 11.1, 0xd9a431, S * 4.75, 3.95, 0, R);
    if (!khayT) khayT = canvasTex(256, 256, function (c) {
      c.fillStyle = '#a81c28'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#f3e6cf'; c.fillRect(0, 0, 256, 12); c.fillRect(0, 244, 256, 12); c.fillStyle = '#1f4f8a'; c.fillRect(0, 14, 256, 26); c.fillRect(0, 216, 256, 26);
      for (var q = 0; q < 8; q++) { c.fillStyle = q % 2 ? '#f2c14e' : '#f3e6cf'; [27, 229].forEach(function (y) { c.beginPath(); c.moveTo(q * 32 + 16, y - 10); c.lineTo(q * 32 + 26, y); c.lineTo(q * 32 + 16, y + 10); c.lineTo(q * 32 + 6, y); c.fill(); }); }
      function star(x, y, r1, n, col, r2) { c.fillStyle = col; c.beginPath(); for (var a = 0; a < n * 2; a++) { var rr = a % 2 ? r2 : r1, an = a * Math.PI / n; c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } c.fill(); }
      star(128, 128, 84, 12, '#f3e6cf', 60); star(128, 128, 68, 12, '#1f4f8a', 48); star(128, 128, 52, 8, '#f2c14e', 30); star(128, 128, 30, 8, '#a81c28', 17); star(128, 128, 14, 8, '#f3e6cf', 8);
      [[0, 128], [256, 128]].forEach(function (p) { star(p[0], p[1], 40, 8, '#1f7a4a', 24); star(p[0], p[1], 24, 8, '#f3e6cf', 13); }); });
    var khM = new T.MeshLambertMaterial({ map: khayT });
    [-4.4, -2.55, 2.55, 4.4].forEach(function (zz) { var kp = new T.Mesh(new T.PlaneGeometry(1.82, 3.3), khM); kp.position.set(S * 6.02, 1.95, zz); kp.rotation.y = -S * Math.PI / 2; R.add(kp); });
    [-5.3, -1.75, 1.75, 5.3].forEach(function (zz) { cyl(0.05, 0.05, 3.7, 0xf3e6cf, S * 4.76, 1.85, zz, R, 8); [0.5, 1.5, 2.5, 3.4].forEach(function (y) { cyl(0.075, 0.075, 0.12, 0xd9a431, S * 4.76, y, zz, R, 8); }); });
    for (i = 0; i < 8; i++) { var lc = [0xff5a4a, 0x46c46a, 0xffc83d, 0x4aa8ff][i % 4], lz = -4.7 + i * 1.34; cyl(0.012, 0.012, 0.3, 0x3a2a1a, S * 4.95, 3.42, lz, R, 4); sph(0.15, glow(lc), S * 4.95, 3.05, lz, R, 1, 1.25, 1); cyl(0.05, 0.12, 0.09, 0xd9a431, S * 4.95, 3.25, lz, R, 8); cyl(0.1, 0.03, 0.09, 0xd9a431, S * 4.95, 2.86, lz, R, 8); }
    // kosha: a white and gold stage, draped backdrop, one big arch of roses, a love seat and flower columns
    box(1.56, 0.34, 3.5, 0xfaf4e8, PX, 0.17, 0, R); box(1.6, 0.05, 3.56, 0xd9a431, PX, 0.36, 0, R); box(0.42, 0.17, 1.5, 0xfaf4e8, PX - S * 0.95, 0.085, 0, R); box(0.44, 0.03, 0.9, 0xb5202c, PX - S * 0.95, 0.185, 0, R); box(1.5, 0.02, 0.9, 0xb5202c, PX, 0.395, 0, R);   // steps and a red runner
    for (i = 0; i < 15; i++) cyl(0.13, 0.15, 3.0, i % 2 ? 0xfff6ea : 0xf6dfe0, PX + S * 0.72, 1.86, -1.6 + i * 0.229, R, 8);                                                    // pleated drapes
    box(0.12, 0.12, 3.5, 0xd9a431, PX + S * 0.66, 3.38, 0, R);
    for (i = 0; i < 6; i++) { var sg = new T.Mesh(new T.TorusGeometry(0.29, 0.055, 5, 10, Math.PI), lam(i % 2 ? 0xf2b8c6 : 0xffffff)); sg.position.set(PX + S * 0.52, 3.3, -1.45 + i * 0.58); sg.rotation.set(Math.PI, Math.PI / 2, 0); R.add(sg); }                         // swags
    var ROSE = [0xff6f9a, 0xffffff, 0xffa9c2, 0xe8395f, 0xfff0d8];
    for (i = 0; i < 46; i++) { var aa = Math.PI * i / 45, wob = (i % 3 - 1) * 0.09; sph(0.1 + (i % 4) * 0.018, i % 5 === 4 ? 0x5a9a4a : ROSE[i % 5], PX + S * (0.42 - (i % 2) * 0.09), 0.55 + Math.sin(aa) * (2.25 + wob), Math.cos(aa) * (1.38 + wob), R); }
    [-1.58, 1.58].forEach(function (zz) { cyl(0.13, 0.17, 0.95, 0xf3e6cf, PX - S * 0.5, 0.86, zz, R, 10); cyl(0.19, 0.19, 0.06, 0xd9a431, PX - S * 0.5, 1.36, zz, R, 10); for (var c = 0; c < 11; c++) { var a2 = c * 2.4, v2 = 1 - c / 11 * 1.1; sph(0.1, c % 4 === 3 ? 0x5a9a4a : ROSE[c % 5], PX - S * 0.5 + Math.cos(a2) * 0.17, 1.56 + v2 * 0.17, zz + Math.sin(a2) * 0.17, R); } });
    box(0.6, 0.3, 1.75, 0xfaf4e8, PX + S * 0.3, 0.68, 0, R); box(0.16, 0.85, 1.75, 0xfaf4e8, PX + S * 0.53, 1.15, 0, R); box(0.18, 0.05, 1.8, 0xd9a431, PX + S * 0.53, 1.59, 0, R); [-0.9, 0.9].forEach(function (zz) { box(0.62, 0.5, 0.12, 0xfaf4e8, PX + S * 0.28, 0.82, zz, R); cyl(0.09, 0.09, 0.64, 0xd9a431, PX + S * 0.28, 1.08, zz, R, 10).rotation.z = Math.PI / 2; }); box(0.05, 0.1, 1.76, 0xd9a431, PX - S * 0.01, 0.56, 0, R);
    [['groom', -0.36], ['bride', 0.42]].forEach(function (cp, ci) { var pp = wPerson(R, PX - S * 0.28, cp[1], { kind: cp[0], ry: face, i: ci, d: 0 }); pp.position.y = 0.4; pp.scale.setScalar(1.14); });
    // loudspeakers either side
    [-5.0, 5.0].forEach(function (zz) { box(0.5, 0.75, 0.55, 0x1c1d22, S * 5.6, 0.68, zz, R); box(0.46, 0.55, 0.5, 0x24262c, S * 5.6, 1.33, zz, R); [[0.66, 0.2], [1.36, 0.15]].forEach(function (q) { cyl(q[1], q[1], 0.03, 0x6d737e, S * 5.34, q[0], zz, R, 14).rotation.z = Math.PI / 2; cyl(q[1] * 0.45, q[1] * 0.45, 0.05, 0x14151a, S * 5.33, q[0], zz, R, 10).rotation.z = Math.PI / 2; }); });
    // banner on the road-side edge of the canopy
    if (!wedBannerTex) wedBannerTex = wedBanner();
    var bn = new T.Mesh(new T.PlaneGeometry(3.4, 0.85), new T.MeshBasicMaterial({ map: wedBannerTex, side: T.DoubleSide })); bn.position.set(S * 4.72, 4.35, 0); bn.rotation.y = S > 0 ? -Math.PI / 2 : Math.PI / 2; R.add(bn);
    // the guests, with room to dance: a clapping half circle, women dancing with raised arms, a stick dance, children, friends filming
    [['woman', 4.3, -1.35, 2], ['man', 3.98, -2.0, 5], ['man', 4.55, -2.35, 5], ['woman', 4.05, -2.8, 3], ['kid', 4.02, -0.72, 2], ['man', 4.6, -3.25, 3], ['woman', 4.1, -3.6, 2], ['man', 4.35, -4.3, 6],
     ['man', 4.25, 1.4, 2], ['woman', 4.0, 2.05, 2], ['woman', 4.6, 2.4, 3], ['man', 4.05, 2.85, 3], ['kid', 4.02, 0.8, 2], ['drummer', 4.4, 3.4, 1], ['woman', 4.05, 4.0, 6], ['man', 4.6, 4.35, 3]].forEach(function (q, n) {
      wPerson(R, S * q[1], q[2], { kind: q[0], i: n, d: q[3], ry: q[3] === 6 ? Math.atan2(S * (5.3 - q[1]), -q[2]) : q[3] === 5 ? (n % 2 ? Math.PI : 0) + (Math.random() - 0.5) * 0.5 : face + (q[2] < 0 ? -1 : 1) * S * 0.45 + (Math.random() - 0.5) * 0.7 }); });
    R.children.forEach(function (c) { c.position.y += 0.28; });                 // everything so far stands on the pavement, not in it
    // string lights and little flags across the road
    [-5.5, 5.5].forEach(function (zz) {
      for (i = 0; i <= 12; i++) { var u = i / 12, xx3 = (u - 0.5) * 12.2, yy = 5.0 - Math.sin(u * Math.PI) * 0.55; sph(0.075, glow(pick([0xfff0b0, 0xffd23f, 0xff8fb0, 0x9be8ff])), xx3, yy, zz, R);
        if (i % 2 === 1) { var fl = new T.Mesh(new T.PlaneGeometry(0.32, 0.4), glowD(pick([0xe63946, 0x2f9d4a, 0xffc83d, 0x2a86d6]))); fl.position.set(xx3, yy - 0.28, zz); R.add(fl); } }
      box(12.2, 0.03, 0.03, 0x2b2b2b, 0, 5.0, zz, R); cyl(0.05, 0.05, 5.0, 0x555555, S * 6.1, 2.5, zz, R, 6); cyl(0.05, 0.05, 5.0, 0x555555, -S * 6.1, 2.5, zz, R, 6);
    });
    mergeByMaterial(R); mergeVC(R, true); Flora.bakeCrowd(R);
    R.userData.wl = [];
    return R;
  };
  Ent.createObstacle = function (type) {
    var vi = type === 'taxi' ? pick([0, 0, 0, 1, 2, 3, 4, 5]) : type === 'van' ? (Math.random() * (VAN_COLORS.length + 2)) | 0 : (type === 'laundry' || type === 'tuktuk' || type === 'truck' || type === 'moto') ? (Math.random() * 3) | 0 : type === 'pedestrian' ? (Math.random() * 15) | 0 : type === 'sheep' ? (Math.random() * 3) | 0 : type === 'tractor' ? (Math.random() * 2) | 0 : (type === 'wagon' || type === 'boatcar' || type === 'horse' || type === 'camelw') ? (Math.random() * 3) | 0 : type === 'train' ? (Math.random() * 3) | 0 : 0, k = type + vi;
    var p = protoCache[k] || (protoCache[k] = buildObstacle(type, vi));
    var m = p.mesh.clone(), o = { mesh: m, hit: p.hit, type: type, micro: type === 'van' && vi >= VAN_COLORS.length }; if (type === 'moto') m.scale.setScalar(MOTO_K);
    if (type === 'sheep' || type === 'camel') {                     // handles to the joints that animate (Ent.updateHerd)
      o.ap = {}; ['head', 'leg0', 'leg1', 'leg2', 'leg3', 'neck', 'chead', 'jaw', 'bed', 'bod', 'arms'].forEach(function (n) { var c = m.getObjectByName(n); if (c) o.ap[n] = c; });
      o.ph = Math.random() * 6;
    }
    if (type === 'horse' || type === 'camelw') {
      o.mp = {}; ['mbody', 'mneck', 'mrider', 'mleg0', 'mleg1', 'mleg2', 'mleg3', 'mknee0', 'mknee1', 'mknee2', 'mknee3', 'jaw'].forEach(function (n) { var c = m.getObjectByName(n); if (c) o.mp[n] = c; }); o.ph = Math.random() * 6; o.hit = Object.assign({}, p.hit);      // (its own box: it is turned when the animal crosses)
    }
    if (type === 'karo' || type === 'buffalo') {                     // handles for Ent.updateRural (kept apart from o.ap, which Ent.updateHerd animates)
      o.rp = {}; ['kw0', 'kw1', 'don', 'dhead', 'dl0', 'dl1', 'dl2', 'dl3', 'head', 'leg0', 'leg1', 'leg2', 'leg3', 'egret'].forEach(function (n) { var c = m.getObjectByName(n); if (c) o.rp[n] = c; });
      o.ph = Math.random() * 6;
    }
    if (p.drv) {                                                    // each clone owns the materials it animates (lamps, flare) and keeps handles to its moving parts
      var vp = { body: m.getObjectByName('vbody'), axles: [], flash: [] };
      m.traverse(function (c) { if (c.name === 'axle') vp.axles.push(c); });
      ['blP', 'blN', 'tail', 'tailPool'].forEach(function (n) { var c = m.getObjectByName(n); if (c) { c.material = c.material.clone(); vp[n] = c; } });
      var fm = null; m.traverse(function (c) { if (c.name === 'hflash') { if (!fm) fm = c.material.clone(); c.material = fm; vp.flash.push(c); } });
      vp.lamps = []; m.traverse(function (c) { if (c.material && (c.material === Ent.headGlowMat || c.material === Ent.beamMat)) vp.lamps.push(c); });
      vp.fm = fm; o.vp = vp;
    }
    return o;
  };
  /* per-frame: wheels turn with the vehicle's own speed, springs bounce (tuk-tuks the most), blinkers blink, brake lights flare, high-beam flash.
     night = 0..1 time-of-day factor. Obstacle fields used: vz, vz0, sig (-1/+1 = blinking towards -x/+x), tilt, yaw, brk, flashT. */
  Ent.updateVehicles = function (t, dt, list, night) {
    GLOSS.value = 1 - 0.88 * night;
    for (var i = 0; i < list.length; i++) {
      var o = list[i], vp = o.vp; if (!vp || o.dead) continue;
      var mv = Math.max(0, o.vz || 0), ph = o.ph == null ? (o.ph = Math.random() * 6.28) : o.ph, moving = mv > 0.5, k = (moving ? 1 : 0.35) * (o.type === 'tuktuk' ? 2.2 : 1);
      for (var a = 0; a < vp.axles.length; a++) vp.axles[a].rotation.x += mv / vp.axles[a].userData.r * dt;
      var b = vp.body, tl = o.tilt || 0;
      b.position.y = Math.abs(Math.sin(t * (8 + mv * 0.12) + ph)) * 0.03 * k;
      b.rotation.z = Math.sin(t * 6.3 + ph) * 0.014 * k - tl * 0.16;
      b.rotation.x = Math.sin(t * 4.7 + ph * 2) * 0.012 * k;
      b.rotation.y = (o.yaw || 0) * 0.35;
      // blinkers
      var on = o.sig && (Math.floor(t * 5 + ph) % 2 === 0);
      vp.blP.material.color.setHex(on && o.sig > 0 ? 0xffb000 : 0x4a3000); vp.blN.material.color.setHex(on && o.sig < 0 ? 0xffb000 : 0x4a3000);
      // brake lights: flare when the vehicle is slowing or held back by the traffic ahead
      var pv = o.pvz == null ? mv : o.pvz; o.pvz = mv;
      var slowing = (pv - mv) / Math.max(dt, 0.001) > 1.5 || (o.vz0 > 0.5 && mv < o.vz0 * 0.7);
      o.brk = (o.brk || 0) + ((slowing ? 1 : 0) - (o.brk || 0)) * Math.min(1, dt * 12);
      var base = 0.3 + 0.45 * night, c = base + (1 - base) * o.brk;
      vp.tail.material.color.setRGB(c, c * 0.12, c * 0.1);
      vp.tailPool.material.opacity = o.brk * 0.5 + night * 0.22;
      // 150 ms high-beam flash
      if (o.flashT > 0) { o.flashT -= dt; vp.fm.opacity = o.flashT > 0 ? 1 : 0; } else if (vp.fm.opacity) vp.fm.opacity = 0;
      // fully transparent glows still cost a draw call each: skip them while they are invisible (daytime, no braking, no flash)
      vp.tailPool.visible = vp.tailPool.material.opacity > 0.004;
      for (var fi = 0; fi < vp.flash.length; fi++) vp.flash[fi].visible = vp.fm.opacity > 0;
      for (var li = 0; li < vp.lamps.length; li++) vp.lamps[li].visible = vp.lamps[li].material.opacity > 0.004;
    }
  };

  /* ---------- once-per-run street events: a cinematic set-piece parked in an OUTER lane (the hit box covers that lane only);
     crowds, medics, firefighters and police stand on the sidewalk next to it. Built once per side, then cloned. ---------- */
  var FX = [];                                                     // flashing lights shared by every clone (one event on screen at a time)
  function flashM(on, off, rate, ph) { var m = new T.MeshBasicMaterial({ color: off }); FX.push({ m: m, on: on, off: off, rate: rate, ph: ph || 0 }); return m; }
  function haloS(col, rate, ph, parent, x, y, z, sc) {
    var m = new T.SpriteMaterial({ map: GLOW_TEX, color: col, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    FX.push({ s: m, rate: rate, ph: ph || 0 });
    var sp = new T.Sprite(m); sp.position.set(x, y, z); sp.scale.setScalar(sc || 1.6); parent.add(sp); return sp;
  }
  function inAnim(o, root) { while (o && o !== root) { if (o.userData.anim) return true; o = o.parent; } return false; }
  function bake(root) {                                            // flatten nested groups (posed arms, figures) into the root, then merge by material
    root.updateMatrixWorld(true);
    var inv = new T.Matrix4().copy(root.matrixWorld).invert(), list = [];
    root.traverse(function (o) { if (o.isMesh && o.parent !== root && !inAnim(o, root)) list.push(o); });
    list.forEach(function (m) {
      var M = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld), g = m.geometry, n;
      if (Array.isArray(m.material) || g.attributes.aD || g.attributes.sway) { g = g.clone(); g.applyMatrix4(M); n = new T.Mesh(g, m.material); }
      else { n = new T.Mesh(g, m.material); n.matrix.copy(M); n.userData.rel = 1; }                       // merged right below: no need to copy the model first
      m.parent.remove(m); root.add(n);
    });
    return mergeByMaterial(root);
  }
  var EV_SKIN = [0xf1c8a4, 0xe0ac84, 0xc98e62, 0xa86e48, 0x8a5634];
  /* a standing / kneeling / lying person. o: { top, legs, skin, hair, hat, pose, y } ; faces +z before ry */
  function figure(p, x, z, ry, o) {
    var f = grp(x, o.y || 0, z, p); f.rotation.y = ry || 0;
    var skin = o.skin || pick(EV_SKIN), kneel = o.pose === 'kneel', up = grp(0, kneel ? -0.4 : 0, 0, f);
    if (kneel) { for (var k = -1; k <= 1; k += 2) { var sh = cap(0.075, 0.5, o.legs, k * 0.1, 0.12, -0.2, f); sh.rotation.x = Math.PI / 2; cap(0.08, 0.3, o.legs, k * 0.1, 0.34, 0.05, f).rotation.x = 0.4; } }
    else for (var s = -1; s <= 1; s += 2) { cap(0.085, 0.58, o.legs, s * 0.1, 0.45, 0, f); box(0.14, 0.07, 0.24, 0x2a2a2e, s * 0.1, 0.035, 0.04, f); }
    var t = cap(0.2, 0.36, o.top, 0, 1.12, 0, up); t.scale.set(1.12, 1, 0.78);
    var shl = cap(0.16, 0.12, o.top, 0, 1.27, 0, up); shl.rotation.z = Math.PI / 2; shl.scale.set(0.9, 1.3, 0.85);                      // broad shoulders
    if (o.badge) { box(0.17, 0.17, 0.02, o.badge[0], -0.08, 1.2, 0.17, up); box(0.13, 0.13, 0.03, o.badge[1], -0.08, 1.2, 0.17, up); box(0.065, 0.065, 0.035, o.badge[2], -0.08, 1.2, 0.17, up); }   // club badge on the chest
    if (o.pose !== 'lie' && !o.noBelt) { box(0.4, 0.055, 0.25, 0x241a14, 0, 0.92, 0, up); }                                              // belt
    var sleeveShort = o.sleeves == null ? (o.pose === 'run' || o.pose === 'cheer' || o.pose === 'one' || o.pose === 'clap' || o.pose === 'wave' || o.pose === 'vee' || o.pose === 'hips') : o.sleeves;
    if (o.neck) { var nk = cyl(0.13, 0.19, 0.1, o.neck[0], 0, 1.41, 0, up, 10); nk.scale.z = 0.9; box(0.09, 0.34, 0.03, o.neck[0], 0.09, 1.24, 0.17, up); box(0.095, 0.08, 0.035, o.neck[1], 0.09, 1.2, 0.17, up); box(0.095, 0.05, 0.035, o.neck[1], 0.09, 1.09, 0.17, up); }   // club scarf round the neck
    if (o.vest) { var v = cap(0.185, 0.2, o.vest, 0, 1.18, 0, up); v.scale.set(1.07, 1, 0.76); }
    cyl(0.07, 0.08, 0.14, skin, 0, 1.46, 0, up, 8);
    sph(0.17, skin, 0, 1.63, 0, up, 1, 1.08, 1);
    sph(0.027, 0xffffff, -0.062, 1.66, 0.135, up, 1, 1.15, 0.5); sph(0.027, 0xffffff, 0.062, 1.66, 0.135, up, 1, 1.15, 0.5);
    sph(0.016, 0x1b1b1b, -0.062, 1.66, 0.155, up, 1, 1.2, 0.5); sph(0.016, 0x1b1b1b, 0.062, 1.66, 0.155, up, 1, 1.2, 0.5);
    box(0.06, 0.012, 0.02, 0xa0504a, 0, 1.55, 0.162, up);
    if (o.hat === 'helmet') { sph(0.2, o.hatCol, 0, 1.72, 0, up, 1, 0.8, 1.1); cyl(0.27, 0.27, 0.03, o.hatCol, 0, 1.64, -0.03, up, 14); }
    else if (o.hat === 'cap') { cyl(0.18, 0.18, 0.13, o.hatCol, 0, 1.78, 0, up, 12); box(0.28, 0.025, 0.16, o.hatCol, 0, 1.72, 0.16, up); if (o.band) cyl(0.182, 0.182, 0.035, o.band, 0, 1.74, 0, up, 12); }
    else if (o.hat === 'scarf') { sph(0.19, o.hatCol, 0, 1.66, -0.04, up, 1.02, 1.2, 1); }
    else { var hst = o.style == null ? ((x * 7 + z * 13) | 0) % 3 : o.style; if (hst < 0) hst = -hst; hst %= 3; var hc = o.hair || 0x2a1a12, hr = new T.Mesh(new T.SphereGeometry(0.18, LOWP === 2 ? 7 : 10, LOWP === 2 ? 4 : 7, 0, Math.PI * 2, 0, Math.PI * (hst === 2 ? 0.66 : 0.55)), mat(hc)); hr.position.set(0, 1.68, -0.01); up.add(hr); if (hst === 1) box(0.26, 0.05, 0.1, hc, 0.02, 1.8, 0.12, up); }
    sph(0.018, o.hair || 0x2a1a12, -0.062, 1.72, 0.15, up, 3.3, 0.5, 0.5); sph(0.018, o.hair || 0x2a1a12, 0.062, 1.72, 0.15, up, 3.3, 0.5, 0.5);   // eyebrows
    // arms: [left, right] pitch (negative = raised forward) and roll
    var A = { stand: [[0.08, 0.06], [0.08, -0.06]], point: [[0.08, 0.06], [-1.45, -0.1]], phone: [[0.08, 0.06], [-2.5, 0.35]], film: [[-1.3, 0.25], [-1.3, -0.25]],
      hose: [[-1.15, 0.3], [-1.2, -0.05]], stop: [[0.08, 0.06], [-2.9, -0.2]], fold: [[-0.9, 0.9], [-0.9, -0.9]], help: [[-0.9, 0.1], [-0.9, -0.1]], cheer: [[-2.9, -0.42], [-2.9, 0.42]], clap: [[-1.45, 0.42], [-1.45, -0.42]], wave: [[-2.75, -0.3], [0.08, -0.06]], vee: [[-2.6, -0.85], [-2.6, 0.85]], hips: [[0.35, -0.75], [0.35, 0.75]], run: [[-0.8, 0.12], [0.8, -0.12]], one: [[0.08, 0.06], [-2.9, -0.2]] }[o.pose] || [[0.08, 0.06], [0.08, -0.06]];
    for (var a = 0; a < 2; a++) {
      var sd = a ? 1 : -1, pv = grp(sd * 0.25, 1.36, 0, up); pv.rotation.x = A[a][0]; pv.rotation.z = A[a][1];
      if (sleeveShort && !o.armCol) { cap(0.072, 0.2, o.top, 0, -0.16, 0, pv); cap(0.055, 0.26, skin, 0, -0.4, 0, pv); } else cap(0.065, 0.44, o.armCol || o.top, 0, -0.26, 0, pv);
      sph(0.072, o.armCol || o.top, 0, 0.01, 0, pv, 1, 0.9, 1); sph(0.07, skin, 0, -0.56, 0, pv, 1, 1.1, 0.85);
      if (a && o.pose === 'phone') box(0.04, 0.14, 0.08, 0x1b1b1b, 0.02, -0.56, 0.06, pv);
      if (a && o.pose === 'film') box(0.16, 0.1, 0.02, 0x1b1b1b, -0.1, -0.58, 0.02, pv);
      if (a && o.pose === 'stop') box(0.05, 0.03, 0.22, 0xffffff, 0, -0.6, 0, pv);
    }
    if (o.pose === 'lie') { f.rotation.x = -Math.PI / 2; f.position.y = (o.y || 0) + 0.18; }
    return f;
  }
  function cone(p, x, z, y) {
    var or = lam(0xff7a1a); cyl(0.035, 0.2, 0.62, or, x, (y || 0) + 0.33, z, p, 10); cyl(0.1, 0.13, 0.11, 0xffffff, x, (y || 0) + 0.36, z, p, 10); box(0.44, 0.04, 0.44, or, x, (y || 0) + 0.02, z, p);
  }
  function wheels(p, xs, zs, r) { xs.forEach(function (x) { zs.forEach(function (z) { var w = cyl(r, r, 0.26, 0x1a1a1f, x, r, z, p, 14); w.rotation.z = Math.PI / 2; cyl(r * 0.5, r * 0.5, 0.27, 0xc9ced6, x, r, z, p, 10).rotation.z = Math.PI / 2; }); }); }
  var GLASS = 0x22384f;
  function textTex(w, h, bg, fg, txt, sz) { return arTex(w, h, function (g) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; fitText(g, txt, w - 14, sz, '900'); g.fillText(txt, w / 2, h / 2 + 2); }); }
  function sedan(p, body, roof, opts) {                                // faces +z (towards the runner)
    box(1.82, 0.6, 4.3, body, 0, 0.62, 0, p);
    box(1.6, 0.52, 2.1, GLASS, 0, 1.17, -0.25, p);
    box(1.66, 0.09, 1.8, roof || body, 0, 1.47, -0.3, p);
    box(1.84, 0.2, 0.14, 0x9aa3ae, 0, 0.42, 2.16, p); box(1.84, 0.2, 0.14, 0x9aa3ae, 0, 0.42, -2.16, p);
    box(0.36, 0.14, 0.05, 0xfff3c0, -0.6, 0.78, 2.16, p); box(0.36, 0.14, 0.05, 0xfff3c0, 0.6, 0.78, 2.16, p);
    box(0.36, 0.14, 0.05, 0xb01e28, -0.6, 0.78, -2.16, p); box(0.36, 0.14, 0.05, 0xb01e28, 0.6, 0.78, -2.16, p);
    box(0.5, 0.15, 0.03, 0xffffff, 0, 0.42, 2.24, p);
    wheels(p, [-0.86, 0.86], [-1.35, 1.35], 0.36);
  }
  function lightbar(root, cols, z, y, rate) {                          // flashing roof bar: cols = [left colour, right colour]
    box(1.3, 0.1, 0.3, 0x2b2b30, 0, y - 0.07, z, root);
    for (var i = 0; i < 2; i++) {
      var sd = i ? 1 : -1, ph = i ? Math.PI : 0;
      box(0.55, 0.16, 0.26, flashM(cols[i], new T.Color(cols[i]).multiplyScalar(0.25).getHex(), rate, ph), sd * 0.33, y + 0.05, z, root);
      haloS(cols[i], rate, ph, root, sd * 0.45, y + 0.15, z, 2.2);
    }
  }
  function buildEvent(type, s) {
    var root = new T.Group(), side = s, hit, onW = 0.28;            // sidewalk top is 0.28 m above the road; local x = s*1.4 is the curb
    var SW = function (d) { return side * (1.5 + d); };              // x on the sidewalk, d metres from the curb
    var face = function (fx, fz, tx, tz) { return Math.atan2(tx - fx, tz - fz); };
    var anim = new T.Group(); anim.userData.anim = true; anim.name = 'anim'; root.add(anim);
    if (type === 'accident') {
      var car = grp(side * 0.05, 0, 0, root); car.rotation.y = -side * 0.16;               // skidded to a stop, nose turned to the curb
      var red = 0xc8323c; sedan(car, red, red);
      var hood = box(1.7, 0.08, 1.2, red, 0, 0.98, 1.55, car); hood.rotation.x = -0.28;    // crumpled, popped-up hood
      box(1.84, 0.24, 0.2, 0x6b7380, 0.2, 0.38, 2.22, car).rotation.z = 0.12;             // bent bumper
      [[-0.85, 2.12], [0.85, 2.12], [-0.85, -2.12], [0.85, -2.12]].forEach(function (q, i) { box(0.18, 0.14, 0.1, flashM(0xffa21a, 0x5a3200, 4.2, 0), q[0], 0.8, q[1] + (q[1] > 0 ? 0.04 : -0.04), car); haloS(0xffa21a, 4.2, 0, car, q[0], 0.8, q[1] * 1.04, 1.2); });
      var tri = grp(0, 0, -3.0, root); box(0.6, 0.05, 0.05, 0xd62839, 0, 0.35, 0, tri); var t1 = box(0.6, 0.05, 0.05, 0xd62839, -0.15, 0.17, 0, tri); t1.rotation.z = 1.05; var t2 = box(0.6, 0.05, 0.05, 0xd62839, 0.15, 0.17, 0, tri); t2.rotation.z = -1.05;
      for (var c = 0; c < 3; c++) cone(root, -0.7 + c * 0.7, 3.0 - Math.abs(c - 1) * 0.25);
      // drivers arguing / on the phone + onlookers filming and pointing on the sidewalk
      var spots = [[0.2, 1.8, 'phone'], [0.55, 0.6, 'fold'], [0.35, -0.6, 'point'], [1.0, -1.4, 'film'], [1.25, 0.2, 'stand'], [0.9, 1.3, 'film']];
      var tops = [0x3a7bd5, 0xe9c46a, 0x2a9d8f, 0xd62839, 0x6d597a, 0xf4f1e8];
      spots.forEach(function (q, i) { var x = SW(q[0]), z = q[1]; figure(root, x, z, face(x, z, 0, 0), { top: tops[i], legs: i % 2 ? 0x2f3e66 : 0x3d3d45, pose: q[2], y: onW, hat: i === 4 ? 'scarf' : null, hatCol: 0xb5838d, hair: i % 3 ? 0x2a1a12 : 0x5a3a1c }); });
      hit = { halfW: 1.05, halfD: 3.25, y0: 0, y1: 1.5, color: 0xff7a1a, tall: true };
    } else if (type === 'ambulance') {
      var amb = grp(side * 0.15, 0, -0.2, root), W = 0xf4f6f8, R = 0xd62839;
      box(2.1, 2.25, 3.8, W, 0, 1.55, -0.7, amb);                                    // patient box
      box(1.95, 1.45, 1.55, W, 0, 1.12, 2.0, amb);                                   // cab
      box(1.8, 0.62, 0.06, GLASS, 0, 1.55, 2.79, amb); box(0.06, 0.55, 1.0, GLASS, 0.98, 1.55, 2.0, amb); box(0.06, 0.55, 1.0, GLASS, -0.98, 1.55, 2.0, amb);
      box(2.13, 0.26, 5.4, R, 0, 0.95, 0.05, amb); box(2.13, 0.08, 3.84, R, 0, 2.55, -0.7, amb);
      var cross = new T.MeshLambertMaterial({ map: canvasTex(128, 128, function (g) { g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d62839'; g.fillRect(48, 16, 32, 96); g.fillRect(16, 48, 96, 32); }) });
      box(0.02, 1.0, 1.0, cross, 1.06, 1.75, -0.8, amb); box(0.02, 1.0, 1.0, cross, -1.06, 1.75, -0.8, amb); box(1.0, 1.0, 0.02, cross, 0, 1.75, -2.61, amb);
      box(1.7, 0.36, 0.03, new T.MeshLambertMaterial({ map: textTex(256, 52, '#f4f6f8', '#d62839', 'إسعاف', 44) }), 0, 1.0, 2.79, amb);
      box(1.96, 0.18, 0.12, 0x9aa3ae, 0, 0.45, 2.8, amb); box(0.34, 0.16, 0.05, 0xfff3c0, -0.62, 0.72, 2.79, amb); box(0.34, 0.16, 0.05, 0xfff3c0, 0.62, 0.72, 2.79, amb);
      wheels(amb, [-0.95, 0.95], [-1.7, 1.8], 0.4);
      lightbar(amb, [0xff2a3a, 0x2a6bff], 1.85, 1.95, 9);
      [[-1.0, -2.55], [1.0, -2.55]].forEach(function (q, i) { box(0.16, 0.16, 0.06, flashM(0xff2a3a, 0x4a0a10, 9, i * Math.PI), q[0], 2.55, q[1], amb); });
      // stretcher with a patient on the sidewalk, two medics helping, a few worried neighbours
      var sx = SW(0.95), str = grp(sx, onW, 0.2, root);
      box(0.62, 0.1, 1.95, 0xe8eaee, 0, 0.78, 0, str); box(0.6, 0.12, 0.5, 0xffffff, 0, 0.88, -0.75, str);
      [[-0.26, -0.85], [0.26, -0.85], [-0.26, 0.85], [0.26, 0.85]].forEach(function (q) { box(0.04, 0.72, 0.04, 0x9aa3ae, q[0], 0.37, q[1], str); sph(0.06, 0x1a1a1f, q[0], 0.06, q[1], str); });
      var pat = figure(str, 0, 0.75, 0, { top: 0x8ab17d, legs: 0x2f3e66, pose: 'stand', y: 0.66 }); pat.rotation.x = -Math.PI / 2; pat.position.set(0, 1.0, 0.75);
      box(0.56, 0.06, 1.0, 0x6ec6ff, 0, 1.06, 0.25, str);                                        // blanket
      var MG = 0x2e8b57, VR = 0xffd24a;
      figure(root, SW(0.3), 0.5, face(SW(0.3), 0.5, sx, 0.4), { top: MG, legs: MG, pose: 'help', y: onW, vest: VR, hat: 'cap', hatCol: MG });
      figure(root, SW(1.6), 0.9, face(SW(1.6), 0.9, sx, 0.6), { top: MG, legs: MG, pose: 'kneel', y: onW, vest: VR });
      figure(root, SW(1.1), -1.6, face(SW(1.1), -1.6, sx, 0), { top: 0xe9c46a, legs: 0x3d3d45, pose: 'fold', y: onW, hat: 'scarf', hatCol: 0x264653 });
      figure(root, SW(1.65), -0.9, face(SW(1.65), -0.9, sx, 0), { top: 0x3a7bd5, legs: 0x2f3e66, pose: 'phone', y: onW });
      hit = { halfW: 1.05, halfD: 2.95, y0: 0, y1: 2.7, color: 0xd62839, tall: true };
    } else if (type === 'fire') {
      var ft = grp(side * 0.1, 0, -1.5, root), FR = 0xc8141e, CH = new T.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.8, roughness: 0.3 });
      box(2.15, 1.75, 4.6, FR, 0, 1.4, -1.1, ft);                                   // equipment body
      box(2.05, 1.7, 1.8, FR, 0, 1.38, 2.1, ft);                                    // cab
      box(1.9, 0.68, 0.06, GLASS, 0, 1.75, 3.01, ft); box(0.06, 0.6, 1.2, GLASS, 1.03, 1.75, 2.2, ft); box(0.06, 0.6, 1.2, GLASS, -1.03, 1.75, 2.2, ft);
      box(2.17, 0.14, 6.4, 0xf4f1e8, 0, 0.9, -0.2, ft);                             // white stripe
      for (var cpi = 0; cpi < 3; cpi++) { box(0.03, 1.0, 1.2, CH, 1.09, 1.45, -2.9 + cpi * 1.35, ft); box(0.03, 1.0, 1.2, CH, -1.09, 1.45, -2.9 + cpi * 1.35, ft); }
      box(2.1, 0.24, 0.16, CH, 0, 0.5, 3.03, ft); box(0.36, 0.18, 0.05, 0xfff3c0, -0.66, 0.85, 3.02, ft); box(0.36, 0.18, 0.05, 0xfff3c0, 0.66, 0.85, 3.02, ft);
      box(1.6, 0.32, 0.03, new T.MeshLambertMaterial({ map: textTex(256, 52, '#c8141e', '#ffffff', 'مطافي', 44) }), 0, 1.15, 3.02, ft);
      for (var rl = -1; rl <= 1; rl += 2) box(0.07, 0.07, 6.0, CH, rl * 0.45, 2.42, -0.5, ft);      // ladder on the roof
      for (var rg = 0; rg < 13; rg++) box(0.9, 0.05, 0.05, CH, 0, 2.42, -3.4 + rg * 0.48, ft);
      cyl(0.32, 0.32, 1.7, 0xf4f1e8, 0, 2.5, -2.2, ft, 12).rotation.z = Math.PI / 2;               // hose reel
      wheels(ft, [-0.98, 0.98], [-2.6, -1.6, 2.1], 0.46);
      lightbar(ft, [0xff2a3a, 0xffffff], 2.55, 2.33, 7.5);
      // the small fire: a burning dumpster at the edge of the lane, orange warning barriers in front of it
      var dz = 2.8, dx = side * 0.45;
      box(1.3, 0.95, 1.0, 0x2f5d3a, dx, 0.5, dz, root); box(1.36, 0.08, 1.06, 0x1f3d27, dx, 0.98, dz, root);
      box(1.2, 0.04, 0.9, 0x2b2b2b, dx, 1.0, dz, root);
      var flameMats = [new T.MeshBasicMaterial({ color: 0xff5a14 }), new T.MeshBasicMaterial({ color: 0xffb21a }), new T.MeshBasicMaterial({ color: 0xffef7a })];
      for (var fl = 0; fl < 5; fl++) { var fm = new T.Mesh(new T.ConeGeometry(0.22 - (fl % 3) * 0.04, 0.9 - (fl % 3) * 0.2, 7), flameMats[fl % 3]); fm.position.set(dx + (fl - 2) * 0.22, 1.35, dz + ((fl * 37) % 5 - 2) * 0.07); fm.userData = { k: 'flame', i: fl, by: 1.35 }; anim.add(fm); }
      haloS(0xff7a1a, 13, 0, root, dx, 1.4, dz, 3.2).material.userData.flicker = true;
      var smokeM = new T.MeshLambertMaterial({ color: 0x5a5a60, transparent: true, opacity: 0.55, depthWrite: false });
      for (var sm = 0; sm < 6; sm++) { var pf = new T.Mesh(sphG(0.35, 9, 7), smokeM); pf.userData = { k: 'smoke', i: sm, x: dx, z: dz }; anim.add(pf); }
      var water = new T.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.8, depthWrite: false });
      var fx0 = SW(0.55), fz0 = 0.9, nx = fx0 - side * 0.25, nz = fz0 + 0.55;          // nozzle in the firefighter's hands
      for (var wd = 0; wd < 14; wd++) { var dr = new T.Mesh(sphG(0.09, 6, 5), water); dr.userData = { k: 'drop', i: wd, x0: nx, y0: onW + 1.25, z0: nz, x1: dx, y1: 1.25, z1: dz }; anim.add(dr); }
      var bar = new T.MeshLambertMaterial({ map: canvasTex(128, 32, function (g) { for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff7a1a'; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16, 32); g.lineTo(i * 16 - 16, 32); g.fill(); } }) });
      for (var bi = -1; bi <= 1; bi += 2) { box(0.95, 0.24, 0.1, bar, bi * 0.52, 0.85, 4.3, root); box(0.95, 0.24, 0.1, bar, bi * 0.52, 0.5, 4.3, root); box(0.08, 0.95, 0.4, 0xff7a1a, bi * 0.98, 0.47, 4.3, root); box(0.08, 0.95, 0.4, 0xff7a1a, bi * 0.06, 0.47, 4.3, root); }
      haloS(0xffa21a, 5, 0, root, -0.98, 1.05, 4.3, 0.9); haloS(0xffa21a, 5, Math.PI, root, 0.98, 1.05, 4.3, 0.9);
      var FF = 0x3a3428, RS = 0xd8ff3a;
      figure(root, fx0, fz0, face(fx0, fz0, dx, dz), { top: FF, legs: FF, pose: 'hose', y: onW, vest: RS, hat: 'helmet', hatCol: 0xffd21a });
      var hose = new T.MeshLambertMaterial({ color: 0xe9d9a0 });                                   // hose from the truck to the nozzle
      for (var hs = 0; hs < 6; hs++) { var u = hs / 5, hx = side * 0.95 * (1 - u) + fx0 * u, hz = -1.2 * (1 - u) + fz0 * u; cyl(0.06, 0.06, 0.55, hose, hx, onW * u + 0.1, hz, root, 6).rotation.x = Math.PI / 2; }
      figure(root, SW(1.6), -1.8, face(SW(1.6), -1.8, dx, dz), { top: FF, legs: FF, pose: 'point', y: onW, vest: RS, hat: 'helmet', hatCol: 0xffd21a });
      figure(root, SW(1.7), 2.6, face(SW(1.7), 2.6, dx, dz), { top: 0xd62839, legs: 0x2f3e66, pose: 'film', y: onW });
      hit = { halfW: 1.05, halfD: 4.7, y0: 0, y1: 2.6, color: 0xc8141e, tall: true };
    } else { // police checkpoint
      var pc = grp(side * 0.1, 0, -0.6, root), BK = 0x15171c, WT = 0xf4f6f8; pc.rotation.y = side * 0.12;
      sedan(pc, BK, WT);
      box(1.84, 0.42, 1.9, WT, 0, 0.66, -0.25, pc);                                                    // white doors
      box(0.02, 0.22, 1.2, new T.MeshLambertMaterial({ map: textTex(256, 48, '#f4f6f8', '#15171c', 'شرطة', 42) }), 0.93, 0.68, -0.25, pc);
      box(0.02, 0.22, 1.2, new T.MeshLambertMaterial({ map: textTex(256, 48, '#f4f6f8', '#15171c', 'شرطة', 42) }), -0.93, 0.68, -0.25, pc).rotation.y = Math.PI;
      lightbar(pc, [0xff2a3a, 0x2a6bff], -0.3, 1.58, 8);
      for (var ci = 0; ci < 4; ci++) cone(root, -0.85 + ci * 0.57, 2.6 + ci * 0.28 * side);              // a diagonal line of cones
      var sign = grp(-side * 0.3, 0, -3.1, root); box(0.06, 1.0, 0.06, 0x8a8a8a, 0, 0.5, 0, sign);
      box(0.7, 0.5, 0.04, new T.MeshLambertMaterial({ map: textTex(128, 92, '#d62839', '#ffffff', 'قف', 56) }), 0, 1.2, 0, sign);
      var NV = 0x1f2a44;
      figure(root, SW(0.25), 1.4, face(SW(0.25), 1.4, 0, 6), { top: NV, legs: NV, pose: 'stop', y: onW, vest: 0xd8ff3a, hat: 'cap', hatCol: NV, band: 0xffffff });
      figure(root, SW(0.55), -1.4, face(SW(0.55), -1.4, 0, -0.6), { top: NV, legs: NV, pose: 'point', y: onW, hat: 'cap', hatCol: NV, band: 0xffffff });
      figure(root, SW(1.5), -0.3, face(SW(1.5), -0.3, 0, -0.5), { top: 0xe8e2d0, legs: 0x2b2b30, pose: 'fold', y: onW, hat: null });
      hit = { halfW: 1.05, halfD: 3.35, y0: 0, y1: 1.7, color: 0x2a6bff, tall: true };
    }
    bake(root); mergeVC(root);
    return { mesh: root, hit: hit, type: type };
  }
  Ent.EVENTS = ['accident', 'ambulance', 'fire', 'police'];
  /* background pre-build: one street event or obstacle variant per call (run while the menu is showing), so none of them
     is built for the first time in the middle of a run. Returns the built mesh (for shader compiling) or null when all are done. */
  var prebuildJobs = null;
  Ent.prebuildNext = function () {
    if (!prebuildJobs) {
      prebuildJobs = [];
      Ent.EVENTS.forEach(function (e) { prebuildJobs.push(['ev', e, -1], ['ev', e, 1]); });
      VAN_COLORS.forEach(function (c, i) { prebuildJobs.push(['ob', 'van', i]); }); prebuildJobs.push(['ob', 'van', VAN_COLORS.length], ['ob', 'van', VAN_COLORS.length + 1]);
      for (var tx = 0; tx < 6; tx++) prebuildJobs.push(['ob', 'taxi', tx]);
      ['tuktuk', 'truck'].forEach(function (t) { for (var i = 0; i < 3; i++) prebuildJobs.push(['ob', t, i]); });
      for (var i = 0; i < 15; i++) prebuildJobs.push(['ob', 'pedestrian', i]);
      for (var hv = 0; hv < 3; hv++) prebuildJobs.push(['ob', 'sheep', hv]);
      for (var pm = 0; pm < 3; pm++) prebuildJobs.push(['ob', 'boatcar', pm], ['ob', 'horse', pm], ['ob', 'camelw', pm]);
      prebuildJobs.push(['ob', 'camel', 0], ['xg', 1], ['xg', -1], ['ob', 'moto', 0], ['ob', 'moto', 1], ['ob', 'moto', 2], ['ob', 'island', 0]);
      ['zebra0', 'zebra1', 'zebra2', 'gantry', 'slow', 'word', 'arrows'].forEach(function (k) { prebuildJobs.push(['rd', k]); }); prebuildJobs.push(['bk']);
      ['magnet', 'shield', 'sneakers', 'double'].forEach(function (k) { prebuildJobs.push(['pw', k]); });
    }
    while (prebuildJobs.length) {
      var j = prebuildJobs.shift();
      if (j[0] === 'bk') { if (Ent.baker) continue; return (Ent.baker = Ent.createBaker()); }
      if (j[0] === 'pw') { if (powerProto[j[1]]) continue; powerProto[j[1]] = buildPower(j[1]); return powerProto[j[1]].root; }
      if (j[0] === 'rd') { if (roadProto[j[1]]) continue; return Ent.createRoad(j[1]); }
      if (j[0] === 'xg') { if (xingProto[j[1]]) continue; xingProto[j[1]] = buildCrossing(j[1]); return xingProto[j[1]].mesh; }
      if (j[0] === 'ev') { if (evCache[j[1] + j[2]]) continue; evCache[j[1] + j[2]] = buildEvent(j[1], j[2]); return evCache[j[1] + j[2]].mesh; }
      var k = j[1] + j[2];                                             // (a model the shader warm-up already made still has to be sent to the GPU, so it is returned as well)
      return (protoCache[k] || (protoCache[k] = buildObstacle(j[1], j[2]))).mesh;
    }
    return null;
  };
  /* ---------- zebra crossing with an overhead traffic light and a traffic policeman on his little podium ---------- */
  var xingProto = {};
  function buildCrossing(s) {
    var g = new T.Group(), RW = 7.2;
    var zeb = new T.Group(); g.add(zeb);
    for (var i = 0; i < 10; i++) box(0.42, 0.02, 2.6, 0xf4f4ee, (i - 4.5) * 2.2 / 3, 0.012, 0, zeb);                        // two of the bars lie exactly on the lane lines, so no dash shows between the stripes
    box(RW, 0.02, 0.14, 0xf4f4ee, 0, 0.012, -1.75, zeb);                                                               // stop line
    mergeByMaterial(zeb);
    var px = s * (RW / 2 + 0.35), pole = new T.Group(); g.add(pole);
    cyl(0.09, 0.11, 5.2, 0x2f3a3f, px, 2.6, -2.0, pole, 8);
    var armL = 3.3; box(armL, 0.12, 0.12, 0x2f3a3f, px - s * armL / 2, 5.05, -2.0, pole);
    box(0.5, 1.35, 0.42, 0x1d2326, px - s * (armL - 0.25), 4.45, -2.0, pole);                                       // signal head over the road
    box(0.62, 1.5, 0.05, 0xf1c40f, px - s * (armL - 0.25), 4.45, -2.23, pole);                                       // yellow backboard
    box(0.3, 0.85, 0.28, 0x1d2326, px - s * 0.2, 2.6, -1.85, pole);                                                  // small signal on the pole
    for (var v = 0; v < 3; v++) box(0.42, 0.05, 0.2, 0x1d2326, px - s * (armL - 0.25), 4.98 - v * 0.42, -1.72, pole);  // visors
    mergeVC(mergeByMaterial(pole));
    var lampCols = [0xff2a1a, 0xffc01a, 0x1aff5a], lamps = [];
    for (var k = 0; k < 3; k++) {
      var lm = new T.MeshBasicMaterial({ color: lampCols[k] }); lm.userData.on = lampCols[k]; lamps.push(lm);
      sph(0.15, lm, px - s * (armL - 0.25), 4.87 - k * 0.42, -1.78, g, 1, 1, 0.5);
      sph(0.09, lm, px - s * 0.2, 2.87 - k * 0.27, -1.7, g, 1, 1, 0.5);
    }
    // traffic policeman (white summer uniform, black beret and belt, white gloves) on a red-and-white podium by the curb
    var cop = new T.Group(); cop.position.set(s * (RW / 2 + 1.0), 0.28, 0.6); cop.rotation.y = -s * Math.PI / 2 + s * 0.5; g.add(cop);
    var cb = new T.Group(); cop.add(cb);
    cyl(0.42, 0.45, 0.3, 0xd63031, 0, 0.15, 0, cb, 14); cyl(0.43, 0.43, 0.1, 0xffffff, 0, 0.32, 0, cb, 14);
    cyl(0.1, 0.09, 0.8, 0xf7f7f2, 0.1, 0.78, 0, cb, 7); cyl(0.1, 0.09, 0.8, 0xf7f7f2, -0.1, 0.78, 0, cb, 7);
    cap(0.2, 0.36, 0xf7f7f2, 0, 1.45, 0, cb); box(0.42, 0.07, 0.3, 0x111111, 0, 1.2, 0, cb);
    sph(0.15, 0xc98e62, 0, 1.88, 0, cb); sph(0.16, 0x111111, 0.03, 1.98, -0.02, cb, 1.1, 0.5, 1.05);                 // head + black beret
    box(0.13, 0.03, 0.04, 0x1a1210, 0, 1.83, 0.14, cb);
    sph(0.022, 0x111111, 0.05, 1.91, 0.135, cb); sph(0.022, 0x111111, -0.05, 1.91, 0.135, cb);
    box(0.06, 0.03, 0.1, 0xc0c0c0, 0, 1.79, 0.18, cb);                                                                // whistle
    mergeVC(mergeByMaterial(cb));
    var arms = [];
    for (var a = -1; a <= 1; a += 2) { var sh = grp(a * 0.27, 1.6, 0, cop); cyl(0.06, 0.055, 0.6, 0xf7f7f2, 0, -0.3, 0, sh, 7); sph(0.07, 0xffffff, 0, -0.62, 0, sh); mergeVC(mergeByMaterial(sh)); arms.push(sh); }
    return { mesh: g, lamps: lamps, arms: arms, cop: cop };
  }
  Ent.createCrossing = function (s) {
    var p = xingProto[s] || (xingProto[s] = buildCrossing(s)), m = p.mesh.clone(), lamps = p.lamps.map(function (l) { return l.clone(); }), arms = [];
    m.traverse(function (c) { if (c.material && c.material.isMeshBasicMaterial && c.material.userData.on) c.material = lamps[p.lamps.indexOf(c.material)]; });
    var cop = m.children[p.mesh.children.indexOf(p.cop)]; arms = p.arms.map(function (a) { return cop.children[p.cop.children.indexOf(a)]; });
    return { mesh: m, lamps: lamps, arms: arms, light: 2, t: 0 };
  };
  var DIM = new T.Color(0x2a2a2a);
  Ent.setLight = function (x, k) { x.light = k; for (var i = 0; i < 3; i++) x.lamps[i].color.setHex(x.lamps[i].userData.on).lerp(DIM, i === k ? 0 : 0.85); };
  Ent.animCop = function (x, t) {                     // red: one gloved hand up "STOP!" while the other waves you on anyway; green: windmills the traffic through
    var A = x.arms;
    if (x.light === 0) { A[0].rotation.set(0, 0, 2.7 + Math.sin(t * 9) * 0.12); A[1].rotation.set(-1.4 + Math.sin(t * 7) * 0.5, 0, 0); }
    else { A[0].rotation.set(0, 0, 1.4 + Math.sin(t * 4) * 0.6); A[1].rotation.set(0, 0, -1.4 - Math.sin(t * 4 + 1) * 0.6); }
  };
  /* sheep trot, the camel chews and shakes its head "no", the Bedouin heaves on the rope */
  /* the horse trots (diagonal pairs, folding its knees), the camel paces (both legs of one side together), their riders sway with them */
  function mountAnim(o, ph) {
    var m = o.mp, i, v = Math.max(Math.abs(o.vz || 0), Math.abs(o.vx || 0)), go = v > 0.2 ? 1 : 0;
    if (o.type === 'horse') {
      var w = ph * (5 + v * 1.1);
      for (i = 0; i < 4; i++) { var a = w + (i === 0 || i === 3 ? 0 : Math.PI), l = m['mleg' + i], k = m['mknee' + i]; l.rotation.z = Math.sin(a) * 0.5 * go; k.rotation.z = -Math.max(0, Math.cos(a)) * (i < 2 ? 1.0 : 0.75) * go; }
      m.mbody.position.y = Math.abs(Math.sin(w)) * 0.06 * go; m.mbody.rotation.z = Math.sin(w * 2) * 0.012 * go; m.mneck.rotation.z = Math.sin(w * 2 + 0.6) * 0.05 * go + (go ? 0 : Math.sin(ph * 0.8) * 0.08); m.mrider.position.y = 0.9 + Math.abs(Math.cos(w)) * 0.05 * go;
    } else {
      var c = ph * 3.6;
      for (i = 0; i < 4; i++) m['mleg' + i].rotation.z = Math.sin(c + (i % 2 ? Math.PI : 0) + (i < 2 ? 0 : 0.45)) * 0.34 * go;
      m.mbody.position.y = Math.abs(Math.sin(c)) * 0.05 * go; m.mbody.rotation.x = Math.sin(c) * 0.025 * go; m.mneck.rotation.z = 0.1 + Math.sin(c * 2 + 0.6) * 0.06; if (m.jaw) m.jaw.rotation.y = Math.sin(ph * 6) * 0.2;
    }
  }
  /* rural obstacles: the donkey trots and the cart wheels turn with its speed; the buffalo chews, flicks its head, and its egret pecks */
  Ent.updateRural = function (t, dt, obstacles) {
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i], r = o.rp; if (o.wp && !o.dead) { var wz = o.mesh.position.z; if (wz > -75 && wz < 10) Ent.wedAnim(o.wp, t, 1); }
      if (o.mp && !o.dead) { var mz = o.mesh.position.z; if (mz > -130 && mz < 10) mountAnim(o, t + o.ph); }
      if (!r || o.dead) continue; var z = o.mesh.position.z; if (z < -75 || z > 10) continue;
      var ph = t + o.ph;
      if (o.type === 'karo') {
        var v = Math.max(0, o.vz || 0), gait = v > 0.3 ? 1 : 0.1, s = Math.sin(ph * 9) * 0.55 * gait;
        if (r.dl0) { r.dl0.rotation.x = s; r.dl3.rotation.x = s; r.dl1.rotation.x = -s; r.dl2.rotation.x = -s; }
        if (r.dhead) r.dhead.rotation.x = 0.5 + Math.sin(ph * 9) * 0.08 * gait + (gait < 1 ? Math.max(0, Math.sin(ph * 1.7)) * 0.3 : 0);
        if (r.don) r.don.position.y = Math.abs(Math.sin(ph * 9)) * 0.05 * gait;
        if (r.kw0) { r.kw0.rotation.x += v / 0.58 * dt; r.kw1.rotation.x = r.kw0.rotation.x; }
        o.mesh.rotation.z = Math.sin(ph * 4.5) * 0.012 * gait;                                                    // the cart rocks on the dirt road
      } else {
        if (r.head) { r.head.rotation.y = Math.sin(ph * 0.9) * 0.25; r.head.rotation.z = -0.15 + Math.sin(ph * 6) * 0.04; }   // slow, unimpressed look + chewing
        if (r.egret) { r.egret.rotation.z = Math.max(0, Math.sin(ph * 2.3)) * 0.6; }
        if (r.leg0) r.leg0.rotation.z = Math.max(0, Math.sin(ph * 0.7)) * 0.15;                                     // shifts its weight now and then
      }
    }
  };
  Ent.updateHerd = function (t, obstacles) {
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i], a = o.ap; if (!a) continue; var z = o.mesh.position.z; if (z < -70 || z > 8) continue;
      var ph = t + o.ph;
      if (o.type === 'sheep') {
        var mv = o.vx ? 1 : 0.15, sw = Math.sin(ph * 11) * 0.5 * mv;
        a.leg0.rotation.x = sw; a.leg3.rotation.x = sw; a.leg1.rotation.x = -sw; a.leg2.rotation.x = -sw;
        a.head.rotation.x = o.vx ? Math.sin(ph * 11) * 0.08 : 0.5 + Math.max(0, Math.sin(ph * 3)) * 0.4;        // trotting nod, or grazing
        o.lift = Math.abs(Math.sin(ph * 11)) * 0.05 * mv;                                                   // (the game adds the road height)
      } else {
        a.chead.rotation.y = Math.sin(ph * 2.2) * 0.45;                                                               // "nope"
        a.jaw.rotation.y = Math.sin(ph * 9) * 0.25; a.jaw.position.y = -0.14 - Math.abs(Math.sin(ph * 9)) * 0.03;     // chewing sideways
        a.neck.rotation.z = -0.35 + Math.max(0, Math.sin(ph * 1.6)) * 0.08;
        var tug = Math.max(0, Math.sin(ph * 3.2));
        a.bod.rotation.x = -0.2 - tug * 0.1; a.arms.rotation.x = -0.25 - tug * 0.2; a.arms.position.y = 1.38 - tug * 0.05;   // leaning back and heaving
      }
    }
  };
  /* ================= road furniture: painted words and arrows, plain zebra crossings with people waiting, the green overhead signs ================= */
  function limbM(r, c, x0, y0, z0, x1, y1, z1, p) { var a = new T.Vector3(x0, y0, z0), b = new T.Vector3(x1, y1, z1), d = b.clone().sub(a), m = cap(r, d.length(), c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, p); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m; }
  var _paint = {};
  function paintArrow(g, x, y0, y1, w, turn) {                               // y0 = near end, y1 = tip; turn: -1 / 1 bends the tip to one side
    var hw = w * 0.17;
    if (!turn) { g.fillRect(x - hw, y1 + w * 0.9, hw * 2, y0 - y1 - w * 0.9); g.beginPath(); g.moveTo(x, y1); g.lineTo(x + w * 0.5, y1 + w); g.lineTo(x - w * 0.5, y1 + w); g.fill(); return; }
    g.lineWidth = hw * 2; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x, y1 + w * 0.7, x + turn * w * 0.8, y1 + w * 0.6); g.stroke();
    g.beginPath(); g.moveTo(x + turn * w * 1.55, y1 + w * 0.6); g.lineTo(x + turn * w * 0.7, y1); g.lineTo(x + turn * w * 0.7, y1 + w * 1.2); g.fill();
  }
  function wearOff(g, w, h) { g.globalCompositeOperation = 'destination-out'; for (var i = 0; i < 260; i++) { g.fillStyle = 'rgba(0,0,0,' + (0.15 + Math.random() * 0.4).toFixed(2) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 7); } g.globalCompositeOperation = 'source-over'; }
  /* the places painted on the asphalt, one after the other, so no word comes back before all the others had their turn. One texture, repainted while it is off the road */
  var PLACES = ['مستشفى', 'قسم شرطة', 'مدرسة', 'مطافي', 'جامعة', 'بنك', 'سوق', 'نادي'], placeI = PLACES.length - 1;
  Ent.nextPlace = function () {
    placeI = (placeI + 1) % PLACES.length; var t = roadPaint('word').map, im = t.image, c = im.getContext('2d'); c.clearRect(0, 0, im.width, im.height); arTexList.forEach(function (a) { if (a.t === t) a.draw(c, im.width, im.height); }); t.needsUpdate = true;
    return PLACES[placeI];
  };
  Ent.placeIsSchool = function () { return PLACES[(placeI + 1) % PLACES.length] === 'مدرسة'; };
  function roadPaint(kind) {
    if (_paint[kind]) return _paint[kind];
    var W = 512, H = 512, t = arTex(W, H, function (g) {
      g.fillStyle = '#f7f5ea';
      if (kind === 'zebra') { for (var i = 0; i < 8; i++) g.fillRect(41 + i * 56, 90, 38, 332); g.fillRect(0, 470, W, 22); g.fillRect(0, 20, W, 22); }
      else if (kind === 'arrows') [85, 256, 427].forEach(function (x) { paintArrow(g, x, 500, 20, 88); });
      else if (kind === 'split') { paintArrow(g, 190, 500, 40, 92, -1); paintArrow(g, 322, 500, 40, 92, 1); }
      else {
        var L = kind === 'word' ? [PLACES[placeI]] : ['هدّي', 'السرعة'], bh = H / L.length; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
        L.forEach(function (s, i) { g.save(); fitText(g, s, 9999, 150, '900'); var tw = g.measureText(s).width; g.translate(W / 2, bh * (i + 0.5)); g.scale(Math.min(L.length > 1 ? 430 : 480, tw * 1.5) / tw, L.length > 1 ? 1.35 : 2.1); g.fillText(s, 0, 0); g.restore(); });
      }
      wearOff(g, W, H);
    });
    t.anisotropy = 8; t.userData.redraw = kind === 'word';
    return (_paint[kind] = new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, opacity: kind === 'zebra' ? 1 : 0.93, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  }
  function waitPerson(parent, x, z, ry, kind, pose) {                         // someone standing on the kerb: the same townsfolk as the pavements, arms at rest / on the phone / raised to ask the cars to stop
    var FK = Ent.folkKit(), w = FK.look(kind), M = {}, kid = kind === 'kid', fem = kind === 'woman' || kind === 'hijab', g = grp(x, 0.28, z, parent); g.rotation.y = ry;
    ['skin', 'shirt', 'pants', 'hair', 'acc', 'shoe'].forEach(function (q) { M[q] = new T.MeshLambertMaterial(); }); FK.paintFolk(M, kind, w); if (kid) g.scale.setScalar(0.68);
    var b = grp(0, 0, 0, g), J = { body: b, hips: [], knees: [], sh: [], el: [], head: grp(0, kid ? 1.55 : 1.6, 0, b) }; J.head.scale.setScalar(kid ? 1.3 : 1.08);
    [-1, 1].forEach(function (q) {
      var hip = grp(q * 0.1, 0.82, 0, b); J.hips.push(hip); J.knees.push(grp(0, -0.375, 0, hip));
      var a = grp(q * (fem || kid ? 0.235 : 0.262), 1.355, 0, b), el = grp(0, -0.27, 0, a); J.sh.push(a); J.el.push(el); a.rotation.z = q * 0.07; el.rotation.x = -0.12;
      if (q > 0 && pose === 'phone') { a.rotation.x = -0.45; el.rotation.x = -1.75; } else if (q > 0 && pose === 'stop') { a.rotation.x = -1.45; el.rotation.x = -0.25; } else if (q > 0 && pose === 'wave') { a.rotation.z = 2.55; el.rotation.z = 0.35; }
    });
    FK.folk(kind, w, M, J); if (pose === 'phone') box(0.075, 0.15, 0.015, 0x14161c, 0, -0.34, 0.05, J.el[1]);
    return g;
  }
  /* Giza: visitors on the sand and camels walking past the pyramids. Real folk of the game (same bodies as the pavements), each pose baked to one geometry and drawn as instances. */
  function joinVC(gs) {                                                                         // several vertex-coloured geometries -> one
    var n = 0, k = 0, P, N, C, I; gs.forEach(function (g) { n += g.attributes.position.count; k += g.index.count; }); P = new Float32Array(n * 3); N = new Float32Array(n * 3); C = new Float32Array(n * 3); I = new Uint16Array(k); n = k = 0;
    gs.forEach(function (g) { P.set(g.attributes.position.array, n * 3); N.set(g.attributes.normal.array, n * 3); C.set(g.attributes.color.array, n * 3); for (var i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + n; n += g.attributes.position.count; });
    return bufGeo(P, N, null, C, I);
  }
  function visitor(kind, o) {
    var FK = Ent.folkKit(), w = FK.look(kind), M = {}, fem = kind === 'woman' || kind === 'hijab', P = new T.Group(); w.cap = 0; w.hair = 0; w.band = 0; w.fit = o.fit || 0; w.bag = o.bag || 0; w.face = o.face || 0;
    ['skin', 'shirt', 'pants', 'hair', 'acc', 'shoe'].forEach(function (q) { M[q] = new T.MeshLambertMaterial(); }); FK.paintFolk(M, kind, w); for (var c in o.c) M[c].color.setHex(o.c[c]);
    var b = grp(0, 0, 0, P), J = { body: b, hips: [], knees: [], sh: [], el: [], head: grp(0, 1.6, 0, b) }; J.head.scale.setScalar(1.08);
    [-1, 1].forEach(function (q, i) {
      var hip = grp(q * 0.1, 0.82, 0, b), kn = grp(0, -0.375, 0, hip), a = grp(q * (fem ? 0.235 : 0.262), 1.355, 0, b), el = grp(0, -0.27, 0, a), ar = o.arm[i];
      J.hips.push(hip); J.knees.push(kn); J.sh.push(a); J.el.push(el); a.rotation.set(ar[0], 0, ar[1]); el.rotation.set(ar[2], 0, ar[3] || 0);
      if (o.ride) { hip.rotation.set(-0.95, 0, q * 0.62); kn.rotation.x = 1.0; }
    });
    FK.folk(kind, w, M, J);
    if (o.hat) { cyl(0.34, 0.36, 0.03, o.hat, 0, 0.13, -0.01, J.head, 14); cyl(0.17, 0.215, 0.17, o.hat, 0, 0.215, -0.01, J.head, 12); cyl(0.218, 0.222, 0.05, o.band || 0x8a4a2a, 0, 0.165, -0.01, J.head, 12); }
    if (o.turban) { sph(0.19, 0xf6f1e4, 0, 0.12, -0.02, J.head, 1.05, 0.62, 1.08); box(0.2, 0.3, 0.05, 0xf6f1e4, 0, -0.08, -0.17, J.head); }
    if (o.shades) { box(0.1, 0.055, 0.03, 0x15161c, -0.062, 0.03, 0.155, J.head); box(0.1, 0.055, 0.03, 0x15161c, 0.062, 0.03, 0.155, J.head); }
    if (o.cam) { box(0.2, 0.13, 0.09, 0x22242c, 0, 1.66, 0.33, b); var ln = cyl(0.045, 0.05, 0.09, 0x3a3d48, 0, 1.66, 0.41, b, 10); ln.rotation.x = Math.PI / 2; }
    if (o.neckCam) { box(0.16, 0.11, 0.08, 0x22242c, 0, 1.12, 0.21, b); [-1, 1].forEach(function (q) { var st = box(0.02, 0.36, 0.015, 0x3a2a20, q * 0.09, 1.31, 0.17, b); st.rotation.z = -q * 0.12; }); }
    if (o.phone) box(0.085, 0.16, 0.015, 0x14161c, 0, -0.33, 0.04, J.el[1]);
    bake(P); mergeVC(P); var gs = [], c0 = new T.Color(); P.updateMatrixWorld(true);
    P.traverse(function (q) {                                                                    // anything the bake left apart is brought in, painted in its own colour
      if (!q.isMesh) return; var g = q.geometry.clone().applyMatrix4(q.matrixWorld), n = g.attributes.position.count, j;
      if (!g.attributes.color) { var C = new Float32Array(n * 3); c0.copy(q.material.color); for (j = 0; j < n; j++) { C[j * 3] = c0.r; C[j * 3 + 1] = c0.g; C[j * 3 + 2] = c0.b; } g.setAttribute('color', new T.BufferAttribute(C, 3)); }
      gs.push(g);
    });
    return joinVC(gs);
  }
  var ZEB = [[['man', -1, 'stop'], ['woman', -1, ''], ['hijab', 1, 'phone'], ['galabiya', 1, ''], ['kid', 1, 'wave']], [['hijab', 1, ''], ['man', 1, 'phone'], ['man', -1, 'phone'], ['woman', -1, '']], [['kid', -1, 'wave'], ['kid', -1, ''], ['woman', -1, 'stop'], ['kid', 1, ''], ['kid', 1, 'wave'], ['man', 1, '']]];
  function buildZebra(i) {
    var g = new T.Group(), n = { '-1': 0, '1': 0 }, P = new T.Group(); g.add(P);
    ZEB[i].forEach(function (q) { var s = q[1], k = n[s]++; waitPerson(P, s * (ROAD_W / 2 + 0.62 + (k % 2) * 0.55), -1.0 + k * 0.95, -s * Math.PI / 2 + (q[2] === 'wave' ? s * 0.75 : s * 0.2 * (k - 1)), q[0], q[2]); });
    bake(P); mergeVC(P);
    var F = new T.Group(); g.add(F);
    var sg = new T.MeshBasicMaterial({ map: canvasTex(128, 128, function (c) { c.fillStyle = '#1560b8'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.strokeRect(5, 5, 118, 118); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(64, 14); c.lineTo(116, 108); c.lineTo(12, 108); c.fill();
      c.strokeStyle = c.fillStyle = '#14161c'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.arc(66, 42, 7, 0, 7); c.fill(); c.beginPath(); c.moveTo(65, 54); c.lineTo(62, 76); c.lineTo(50, 98); c.moveTo(62, 76); c.lineTo(76, 98); c.moveTo(65, 58); c.lineTo(50, 72); c.moveTo(65, 58); c.lineTo(80, 70); c.stroke(); }) });
    [-1, 1].forEach(function (s) { cyl(0.045, 0.045, 3.0, 0x9aa3ae, s * (ROAD_W / 2 + 0.36), 1.78, 2.3, F, 8); box(0.8, 0.8, 0.05, sg, s * (ROAD_W / 2 + 0.42), 2.9, 2.36, F); });
    mergeByMaterial(F);
    var z = new T.Mesh(new T.PlaneGeometry(ROAD_W - 0.5, 5.4), roadPaint('zebra')); z.rotation.x = -Math.PI / 2; z.position.y = 0.02; z.renderOrder = -2; g.add(z);
    return g;
  }
  /* the big green sign over the road. set(ar, en, metres) repaints the one board, once per stage */
  function buildGantry() {
    var g = new T.Group(), px = ROAD_W / 2 + 0.55, st = 0x8f98a3, by = 9.75;
    [-1, 1].forEach(function (s) { cyl(0.13, 0.17, 11.1, st, s * px, 5.8, 0, g, 10); cyl(0.32, 0.32, 0.12, 0x6c747d, s * px, 0.32, 0, g, 10); });
    [8.45, 11.1].forEach(function (y) { box(px * 2, 0.14, 0.14, st, 0, y, -0.12, g); }); for (var i = 0; i < 8; i++) { var d = box(0.07, 2.8, 0.07, st, -px + 0.52 + i * 1.03, by, -0.2, g); d.rotation.z = i % 2 ? 0.36 : -0.36; }
    box(7.0, 2.62, 0.08, 0x5a636c, 0, by, -0.02, g); mergeByMaterial(g); mergeVC(g);
    var info = { ar: 'الأقصر', en: 'Luxor', m: 500 }, t = arTex(768, 288, function (c, w, h) {
      c.fillStyle = '#ffffff'; rr(c, 0, 0, w, h, 26); c.fill(); c.fillStyle = '#0c7a43'; rr(c, 8, 8, w - 16, h - 16, 20); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 4; rr(c, 17, 17, w - 34, h - 34, 14); c.stroke();
      c.fillStyle = '#ffffff'; c.textBaseline = 'middle'; c.textAlign = 'right'; c.direction = 'rtl'; fitText(c, info.ar, 545, 104, '900'); c.fillText(info.ar, w - 44, 104);
      c.textAlign = 'left'; c.direction = 'ltr'; fitText(c, info.en, 330, 46, '800'); c.fillText(info.en, 44, 224);
      c.textAlign = 'right'; c.font = '900 70px Cairo, Tahoma, Arial'; c.fillStyle = '#ffe14d'; c.direction = 'rtl'; c.fillText(info.m + ' متر', w - 44, 222);
      c.fillStyle = '#ffffff'; paintArrow(c, 100, 176, 34, 84);
    });
    t.anisotropy = 8; t.userData.redraw = true; var f = new T.Mesh(new T.PlaneGeometry(6.9, 2.55), new T.MeshBasicMaterial({ map: t })); f.position.set(0, by, 0.04); g.add(f);
    g.userData.set = function (ar, en, m) { info.ar = ar; info.en = en; info.m = m; var im = t.image, c = im.getContext('2d'); c.clearRect(0, 0, im.width, im.height); arTexList.forEach(function (a) { if (a.t === t) a.draw(c, im.width, im.height); }); t.needsUpdate = true; };
    return g;
  }
  var roadProto = {};
  Ent.createRoad = function (kind) {                                       // one of each exists; the game never shows two of the same kind at once
    if (roadProto[kind]) return roadProto[kind];
    var m; if (kind.indexOf('zebra') === 0) m = buildZebra(+kind.charAt(5)); else if (kind === 'gantry') m = buildGantry();
    else { m = new T.Group(); var p = new T.Mesh(kind === 'arrows' ? new T.PlaneGeometry(6.6, 4.6) : new T.PlaneGeometry(6.0, kind === 'slow' ? 9.5 : 6), roadPaint(kind)); p.rotation.x = -Math.PI / 2; p.position.y = 0.02; p.renderOrder = -2; m.add(p); }
    return (roadProto[kind] = m);
  };
  /* راجل العيش: the bread man on his bicycle, a palm-wood tray of baladi loaves on his head. He rides along the kerb (root faces +z). anim(t, v) turns the pedals */
  Ent.createBaker = function () {
    var FK = Ent.folkKit(), g = new T.Group(), B = grp(0, 0, 0, g), M = {}, w = FK.look('man'); w.fit = 0; w.cap = 0; w.bag = 0; w.face = 2; w.hair = 0;
    ['skin', 'shirt', 'pants', 'hair', 'acc', 'shoe'].forEach(function (q) { M[q] = new T.MeshLambertMaterial(); }); FK.paintFolk(M, 'man', w); M.shirt.color.setHex(0xf2efe4); M.acc.color.setHex(0x2f6fb0); M.pants.color.setHex(0x34507a); M.hair.color.setHex(0x1b1310);
    var HY = 0.95, HZ = -0.2, b = grp(0, HY - 0.82, HZ, B), J = { body: b, hips: [], knees: [], sh: [], el: [], head: grp(0, 1.6, 0.03, b) }; J.head.scale.setScalar(1.08);
    [-1, 1].forEach(function (q) { J.hips.push(new T.Group()); J.knees.push(new T.Group()); var a = grp(q * 0.262, 1.355, 0, b), el = grp(0, -0.27, 0, a); J.sh.push(a); J.el.push(el); if (q > 0) { a.rotation.z = 2.72; el.rotation.z = 0.12; } else { a.rotation.x = -0.85; a.rotation.z = 0.05; el.rotation.x = -0.35; } });
    FK.folk('man', w, M, J);
    var BK = 0x1f6f54, ST = 0xaab2ba, TY = 0x202024; [-0.56, 0.56].forEach(function (z) { var tr = new T.Mesh(new T.TorusGeometry(0.32, 0.03, 6, 20), mat(TY)); tr.position.set(0, 0.35, z); tr.rotation.y = Math.PI / 2; B.add(tr); for (var i = 0; i < 4; i++) box(0.012, 0.62, 0.012, ST, 0, 0.35, z, B).rotation.x = i * Math.PI / 4; });
    limbM(0.022, BK, 0, 0.36, 0, 0, 0.82, -0.2, B); limbM(0.022, BK, 0, 0.36, 0, 0, 0.8, 0.42, B); limbM(0.022, BK, 0, 0.78, -0.18, 0, 0.82, 0.4, B); limbM(0.018, BK, 0, 0.36, 0, 0, 0.35, -0.56, B); limbM(0.018, BK, 0, 0.78, -0.18, 0, 0.35, -0.56, B); limbM(0.022, BK, 0, 0.35, 0.56, 0, 1.02, 0.36, B);
    limbM(0.018, ST, -0.27, 1.04, 0.28, 0.27, 1.04, 0.28, B); limbM(0.018, ST, 0, 1.02, 0.36, 0, 1.04, 0.28, B); box(0.17, 0.06, 0.26, 0x3a2418, 0, 0.87, -0.24, B); box(0.03, 0.26, 0.26, 0x8a5a2a, 0, 0.62, -0.72, B); sph(0.045, 0xe63946, 0, 0.74, -0.82, B);
    var TYY = HY - 0.82 + 1.6 + 0.34, PW = 0xc79a58, PD = 0x9a6d34; [-0.36, 0, 0.36].forEach(function (x) { box(0.05, 0.04, 1.2, PD, x, TYY - 0.02, HZ, B); }); for (var i = 0; i < 9; i++) box(0.84, 0.03, 0.07, i % 2 ? PW : 0xd9b070, 0, TYY + 0.01, HZ - 0.56 + i * 0.14, B); [-1, 1].forEach(function (q) { box(0.04, 0.1, 1.2, PW, q * 0.42, TYY + 0.06, HZ, B); box(0.84, 0.1, 0.04, PW, 0, TYY + 0.06, HZ + q * 0.6, B); });
    for (var ly = 0; ly < 2; ly++) for (var lx1 = 0; lx1 < 3 - ly; lx1++) for (var lz = 0; lz < 4 - ly; lz++) { var lf = cyl(0.135, 0.135, 0.05, [0xdba45c, 0xe6bd80, 0xcf9249][(lx1 + lz + ly) % 3], (lx1 - (2 - ly) / 2) * 0.27, TYY + 0.065 + ly * 0.06, HZ + (lz - (3 - ly) / 2) * 0.28, B, 12); lf.rotation.set((lz % 2 - 0.5) * 0.14, 0, (lx1 % 2 - 0.5) * 0.14); }
    bake(B); mergeVC(B);
    var legs = [0, 1].map(function (i) { var h = J.hips[i], k = J.knees[i]; mergeVC(h); mergeVC(k); h.position.set(i ? 0.1 : -0.1, HY, HZ); g.add(h); h.add(k); k.position.set(0, -0.375, 0); return [h, k]; });
    g.userData.anim = function (t, v) {
      for (var i = 0; i < 2; i++) { var a = t * v * 1.25 + i * Math.PI, py = 0.41 + Math.cos(a) * 0.15 - HY, pz = Math.sin(a) * 0.15 - HZ, d = Math.min(0.735, Math.hypot(py, pz)), base = Math.atan2(-pz, -py), kn = Math.acos(Math.max(-1, Math.min(1, d / 0.75))); legs[i][0].rotation.x = base - kn; legs[i][1].rotation.x = kn * 2; }
      g.rotation.z = Math.sin(t * 2.1) * 0.025;
    };
    g.userData.anim(0, 1); return g;
  };
  /* محطة بنزين: canopy, pumps, cars filling up, an attendant, the little shop and the price totem. Origin = middle of the road at the middle of the plot */
  function buildGas(s) {
    var g = new T.Group(), F = ROAD_W / 2 + 0.5, RD = 0xd8322a, WH = 0xf6f4ee, X = function (d) { return s * (F + d); };
    box(14.4, 0.3, 15.9, 0x8e9196, X(7.25), 0.155, 0, g);
    [-3.4, 3.4].forEach(function (z) { [0.42, 6.6].forEach(function (d) { cyl(0.15, 0.15, 4.5, WH, X(d), 2.5, z, g, 12); box(0.44, 0.9, 0.44, RD, X(d), 0.73, z, g); }); });
    box(7.4, 0.75, 11.6, WH, X(3.75), 5.05, 0, g); box(7.5, 0.24, 11.7, RD, X(3.75), 4.86, 0, g); box(7.0, 0.04, 11.2, 0xffffff, X(3.75), 4.66, 0, g);
    [-3, 0, 3].forEach(function (z) { box(1.3, 0.05, 0.6, new T.MeshBasicMaterial({ color: 0xfff6d8 }), X(3.75), 4.62, z, g); });
    var nm = structSign2('بنزينة مياو', '#d8322a'), a1 = new T.Mesh(new T.PlaneGeometry(5.2, 0.8), nm); a1.position.set(X(2.75), 5.1, 5.87); g.add(a1);
    var a2 = new T.Mesh(new T.PlaneGeometry(6.2, 0.95), nm); a2.position.set(X(-0.03), 5.1, 0); a2.rotation.y = -s * Math.PI / 2; g.add(a2);
    [-1.75, 1.75].forEach(function (z, k) {                                                                                           // two pump islands
      box(1.1, 0.16, 2.6, 0xe9e6da, X(3.25), 0.36, z, g); [-0.62, 0.62].forEach(function (q) { box(0.62, 1.5, 0.52, k ? 0x2a6fc0 : RD, X(3.25), 1.18, z + q, g); box(0.66, 0.34, 0.56, WH, X(3.25), 2.08, z + q, g); box(0.4, 0.3, 0.02, 0x14202c, X(3.25), 1.5, z + q + 0.27, g); box(0.02, 0.3, 0.34, 0x14202c, X(3.25) - s * 0.32, 1.5, z + q, g); });
    });
    var cars = [[1.2, 2.1, 0xf5c518, 0], [1.25, -3.7, 0x2f6fb5, Math.PI], [4.8, -0.8, 0xe9e9e4, 0]];
    cars.forEach(function (c) { var q = grp(X(c[0] + 0.35), 0.28, c[1], g); q.rotation.y = c[3]; q.scale.setScalar(0.95); saloon(q, lam(c[2])); wheels(q, [-0.84, 0.84], [-1.3, 1.3], 0.4); });
    [[2.95, 1.2, 2.45, 0.95, 0.9], [2.95, 1.2, 2.5, 0.95, -2.6]].forEach(function (h, i) { var zz = i ? -2.4 : 1.4; limbM(0.03, 0x15161a, X(h[0]), h[1] + 0.4, zz, X((h[0] + h[2]) / 2 + 0.2), 0.62, (zz + h[4]) / 2, g); limbM(0.03, 0x15161a, X((h[0] + h[2]) / 2 + 0.2), 0.62, (zz + h[4]) / 2, X(h[2]), h[3], h[4], g); });   // hoses to the cars
    figure(g, X(2.75), 3.4, -s * 1.2, { top: RD, legs: 0x23304f, pose: 'point', y: 0.28, hat: 'cap', hatCol: RD }); figure(g, X(2.2), -0.75, s * 2.2, { top: 0x2a6fc0, legs: 0x23304f, pose: 'hips', y: 0.28, hat: 'cap', hatCol: 0x2a6fc0 }); figure(g, X(1.3), 5.6, s * 0.4, { top: 0xe8e2d0, legs: 0x3a3f4a, pose: 'phone', y: 0.28 });
    box(3.0, 3.6, 13.0, 0xf1ead8, X(11.2), 2.05, 0, g); box(3.3, 0.35, 13.3, RD, X(11.2), 4.0, 0, g); box(0.06, 1.9, 8.6, 0x9fd0e6, X(9.68), 1.55, -0.8, g); for (var i = 0; i < 6; i++) box(0.08, 1.9, 0.1, WH, X(9.66), 1.55, -5.0 + i * 1.7, g);
    var sh = new T.Mesh(new T.PlaneGeometry(6, 0.75), structSign2('سوبر ماركت', '#1f5f9e')); sh.position.set(X(9.6), 3.1, -0.8); sh.rotation.y = -s * Math.PI / 2; g.add(sh);
    var tx = s * (ROAD_W / 2 + 1.35), tz = 7.4; box(0.24, 6.2, 0.24, 0x6c747d, tx, 3.3, tz, g);                                                          // price totem by the kerb
    var tt = new T.MeshBasicMaterial({ map: arTex(256, 384, function (c, w, h) { c.fillStyle = '#d8322a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; [[128, 78, 27, 22], [88, 44, 12, 15], [115, 30, 12, 15], [142, 30, 12, 15], [168, 44, 12, 15]].forEach(function (q) { c.beginPath(); c.ellipse(q[0], q[1], q[2], q[3], 0, 0, 7); c.fill(); });
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; fitText(c, 'بنزين', w - 40, 74, '900'); c.fillText('بنزين', w / 2, 146); ['80', '92', '95'].forEach(function (n, i) { c.fillStyle = '#fff6dc'; c.fillRect(24, 194 + i * 62, w - 48, 52); c.fillStyle = ['#1d7a45', '#1f5f9e', '#b5202c'][i]; c.font = '900 46px Arial'; c.fillText(n, w / 2, 222 + i * 62); }); }) });
    var tp = new T.Mesh(new T.PlaneGeometry(1.7, 2.55), tt); tp.position.set(tx, 5.2, tz + 0.16); g.add(tp); box(1.78, 2.63, 0.22, 0xf6f4ee, tx, 5.2, tz + 0.02, g);
    bake(g); mergeVC(g, true); return g;
  }
  function structSign2(txt, bg) { return new T.MeshBasicMaterial({ map: arTex(512, 80, function (c, w, h) { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; fitText(c, txt, w - 30, 58, '900'); c.fillText(txt, w / 2, h / 2 + 3); }) }); }

  Ent.EVENT_NAMES = { accident: 'ACCIDENT AHEAD!', ambulance: 'AMBULANCE AHEAD!', fire: 'FIRE AHEAD!', police: 'POLICE CHECKPOINT!' };
  var evCache = {};
  Ent.createEvent = function (type, s) {
    var k = type + s, p = evCache[k] || (evCache[k] = buildEvent(type, s));
    return { mesh: p.mesh.clone(), hit: p.hit, type: type, event: type };
  };
  /* flashing emergency lights, flames, smoke and the water jet (call every frame with the live obstacle list) */
  /* drivers: head follows the hero (looks over the shoulder once passed); a driver honks (arm pumps) when the hero is close ahead in a nearby lane */
  Ent.updateDrivers = function (t, list, px) {
    for (var i = 0; i < list.length; i++) {
      var o = list[i]; if (!o.drv_ && o.drv_ !== false) { var d = o.mesh.getObjectByName('drv'); o.drv_ = d ? { head: d.getObjectByName('drvHead'), arm: d.getObjectByName('drvArm') } : false; }
      var r = o.drv_; if (!r || o.dead) continue;
      var m = o.mesh, dz = -m.position.z, dx = px - m.position.x, near = dz > -2 && dz < 30;
      var yaw = dz < -1 ? (dx > 0 ? 0.9 : -0.9) * 0.9 + Math.sin(t * 3 + i) * 0.05 : Math.max(-0.6, Math.min(0.6, dx * 0.14));
      r.head.rotation.y += (yaw - r.head.rotation.y) * 0.18;
      r.head.rotation.z = Math.sin(t * 2.1 + i * 1.7) * 0.04;
      var hon = near && Math.abs(dx) < 3.2 && dz > 0 && dz < 22;
      r.arm.rotation.x = hon ? 1.25 + Math.abs(Math.sin(t * 9 + i)) * 0.35 : 0.55 + Math.sin(t * 1.5 + i) * 0.03;
    }
  };

  Ent.updateFx = function (t, list) {
    for (var i = 0; i < FX.length; i++) {
      var f = FX[i], v = Math.sin(t * f.rate + f.ph);
      if (f.m) f.m.color.setHex(v > 0 ? f.on : f.off);
      else f.s.opacity = f.s.userData.flicker ? 0.55 + 0.25 * Math.sin(t * 23) * Math.sin(t * 7.3) : (v > 0 ? 0.95 : 0);
    }
    for (var j = 0; j < list.length; j++) {
      var o = list[j]; if (!o.event) continue;
      var an = o.anim || (o.anim = o.mesh.getObjectByName('anim')); if (!an) continue;
      for (var k = 0; k < an.children.length; k++) {
        var c = an.children[k], d = c.userData;
        if (d.k === 'flame') { var fl = 0.8 + 0.35 * Math.abs(Math.sin(t * (9 + d.i * 1.7) + d.i)); c.scale.set(1, fl, 1); c.position.y = d.by + (fl - 1) * 0.35; }
        else if (d.k === 'smoke') { var u = (t * 0.35 + d.i / 6) % 1; c.position.set(d.x + Math.sin(u * 5 + d.i) * 0.3, 1.6 + u * 3.2, d.z - u * 0.6); c.scale.setScalar(0.6 + u * 1.8); }
        else if (d.k === 'drop') { var w = (t * 1.8 + d.i / 14) % 1; c.position.set(d.x0 + (d.x1 - d.x0) * w, d.y0 + (d.y1 - d.y0) * w + Math.sin(w * Math.PI) * 0.9, d.z0 + (d.z1 - d.z0) * w); c.scale.setScalar(0.7 + w * 0.8); }
      }
    }
  };

  /* ---------- pickups ---------- */
  var coinGeo, coinMat, labelTex, coinGlowMat;
  function initPickups() {
    /* a thick minted coin: ridged edge, bright raised rim, deep orange bowl and our cat standing out of it. The light is painted in, so gold looks the same by day and by night */
    var cR = 0.43, cH = 0.085, pos = [], uvs = [], ix = [], SG = 24;
    function ring(pts, back) {                                                 // one face, from the centre out to the rim
      var o = pos.length / 3, n = pts.length;
      for (var a = 0; a <= SG; a++) for (var k = 0; k < n; k++) { var t = a / SG * Math.PI * 2, x = Math.cos(t) * pts[k][0], y = Math.sin(t) * pts[k][0]; pos.push(x, y, back ? -pts[k][1] : pts[k][1]); uvs.push(0.25 + (back ? -x : x) / (cR * 2) * 0.48, 0.5 + y / (cR * 2) * 0.96); }
      for (a = 0; a < SG; a++) for (k = 0; k < n - 1; k++) { var q = o + a * n + k; if (back) ix.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); else ix.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
    }
    var face = [[0, cH - 0.04], [0.30, cH - 0.04], [0.33, cH], [cR - 0.015, cH], [cR, cH - 0.015]]; ring(face, false); ring(face, true);
    var eo = pos.length / 3; for (var ea = 0; ea <= SG; ea++) { var et = ea / SG * Math.PI * 2, ex = Math.cos(et) * cR, ey = Math.sin(et) * cR, ev = 0.5 + Math.sin(et) * 0.48; pos.push(ex, ey, cH - 0.015, ex, ey, 0.015 - cH); uvs.push(ea % 2 ? 0.76 : 0.99, ev, ea % 2 ? 0.76 : 0.99, ev); if (ea < SG) { var eq = eo + ea * 2; ix.push(eq, eq + 1, eq + 2, eq + 1, eq + 3, eq + 2); } }
    coinGeo = new T.BufferGeometry(); coinGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); coinGeo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); coinGeo.setIndex(ix);
    var coinTex = canvasTex(512, 256, function (g) {
      function lin(x0, y0, x1, y1, st) { var q = g.createLinearGradient(x0, y0, x1, y1); st.forEach(function (c, i) { q.addColorStop(i / (st.length - 1), c); }); return q; }
      function disc(r, f) { g.fillStyle = f; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }
      g.fillStyle = '#f59a00'; g.fillRect(0, 0, 512, 256);
      disc(128, '#e07800'); disc(121, lin(50, 20, 200, 236, ['#fff27a', '#ffd91f', '#ffb600']));                 // rim, lit from the top left
      disc(96, lin(60, 50, 190, 210, ['#b84a00', '#e87400', '#ffc23a'])); disc(88, lin(70, 50, 180, 206, ['#e06c00', '#f58a00', '#ffa51a']));     // the bowl: shadow under the upper rim, light on the lower one
      function cat(dx, dy, col) {
        g.fillStyle = col; g.beginPath(); g.moveTo(76 + dx, 130 + dy); g.lineTo(74 + dx, 66 + dy); g.lineTo(112 + dx, 91 + dy); g.lineTo(144 + dx, 91 + dy); g.lineTo(182 + dx, 66 + dy); g.lineTo(180 + dx, 130 + dy); g.closePath(); g.fill();
        g.beginPath(); g.ellipse(128 + dx, 138 + dy, 55, 47, 0, 0, 7); g.fill();
      }
      cat(4, 7, '#b85000'); cat(-2, -3, '#fff59a'); cat(0, 0, lin(80, 70, 176, 186, ['#ffe840', '#ffd21c', '#ffbe0a']));
      g.fillStyle = '#b04c00'; [[105, 132], [151, 132]].forEach(function (q) { g.beginPath(); g.ellipse(q[0], q[1], 9.5, 13, 0, 0, 7); g.fill(); });
      g.beginPath(); g.moveTo(117, 153); g.lineTo(139, 153); g.lineTo(128, 165); g.closePath(); g.fill();
      g.fillStyle = lin(0, 0, 0, 256, ['#fff04a', '#ffb400', '#d86400']); g.fillRect(256, 0, 256, 256); g.fillStyle = lin(256, 0, 512, 0, ['rgba(190,80,0,.55)', 'rgba(190,80,0,0)']); g.fillRect(256, 0, 256, 256);   // the edge: every other ridge falls into shade
    });
    coinMat = new T.MeshBasicMaterial({ map: coinTex, toneMapped: false });
    coinGlowMat = new T.MeshBasicMaterial({ map: GLOW_TEX, color: 0xffb43a, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false });
    labelTex = canvasTex(128, 64, function (g, w, h) {
      g.fillStyle = '#2c7be5'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(64, 32, 26, 12, 0, 0, 7); g.fill();
      g.fillStyle = '#2c7be5'; g.beginPath(); g.moveTo(88, 32); g.lineTo(108, 18); g.lineTo(108, 46); g.fill(); g.fillRect(48, 30, 8, 3);
    });
  }
  /* all road coins draw in ONE instanced call: each coin is an empty Group (the game moves/spins it as before) and
     syncCoins copies the world matrix of every coin that is on screen into the instanced mesh right before a render */
  var coinHalo = null, haloM = new T.Matrix4(), coinInst = null, coinList = [], COIN_CAP = 256;
  Ent.coinInstanced = function () {
    coinInst = new T.InstancedMesh(coinGeo, coinMat, COIN_CAP); coinInst.count = 0; coinInst.frustumCulled = false;
    coinInst.instanceMatrix.setUsage(T.DynamicDrawUsage);
    coinHalo = new T.InstancedMesh(new T.PlaneGeometry(1.75, 1.75), coinGlowMat, COIN_CAP); coinHalo.count = 0; coinHalo.frustumCulled = false; coinHalo.instanceMatrix.setUsage(T.DynamicDrawUsage); coinInst.add(coinHalo); return coinInst;
  };
  Ent.coinNight = function (n) { if (coinGlowMat) coinGlowMat.opacity = 0.34 + 0.22 * Math.max(0, Math.min(1, n)); };    // the warm halo shows a little more after dark
  Ent.syncCoins = function (scene) {
    if (!coinInst) return; var n = 0;
    for (var i = 0; i < coinList.length; i++) { var o = coinList[i]; while (o && o.visible && o !== scene) o = o.parent; if (o === scene) { var e = coinList[i].matrixWorld; coinInst.setMatrixAt(n, e); haloM.makeTranslation(e.elements[12], e.elements[13], e.elements[14] - 0.45); coinHalo.setMatrixAt(n++, haloM); } }
    if (n || coinInst.count) coinInst.instanceMatrix.needsUpdate = coinHalo.instanceMatrix.needsUpdate = true; coinInst.count = coinHalo.count = n;
  };
  Ent.createCoin = function () {
    var g = new T.Group();
    if (coinInst && coinList.length < COIN_CAP) coinList.push(g); else g.add(new T.Mesh(coinGeo, coinMat));
    return g;
  };
  Ent.createTuna = function () {
    var g = new T.Group();
    var side = new T.MeshLambertMaterial({ map: labelTex }), metal = new T.MeshLambertMaterial({ color: 0xcfd6df, emissive: 0x333a44 });
    var m = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.4, 16), [side, metal, metal]); m.rotation.x = Math.PI / 2; g.add(m);
    return g;
  };
  /* one twinkle is enough for a whole row of coins: it restarts on every pickup */
  Ent.coinStar = function () { var m = new T.Sprite(new T.SpriteMaterial({ map: STAR_TEX, transparent: true, depthWrite: false })); m.visible = false; return m; };
  var POWER_COL = { magnet: 0xff4d8a, sneakers: 0x3aa0ff, shield: 0x2fe0c8, double: 0xffc83d, hover: 0x7dff6a }, powerMats = {};
  Ent.POWER_COL = POWER_COL;
  /* each power-up type is built once; every spawn is a clone that shares its geometry, materials and textures (no GPU leak per pickup) */
  var powerProto = {};
  Ent.createPower = function (kind) {
    var pr = powerProto[kind] || (powerProto[kind] = buildPower(kind));
    var root = pr.root.clone(true), idx = pr.root.children.indexOf(pr.inner), gi = pr.root.children.indexOf(pr.glow), ri = pr.root.children.indexOf(pr.ring);
    return { root: root, rays: root.getObjectByName('rays'), inner: root.children[idx], glow: root.children[gi], ring: root.children[ri] };
  };
  function buildPower(kind) {
    var col = POWER_COL[kind];
    var pm = powerMats[kind] || (powerMats[kind] = {
      glow: new T.SpriteMaterial({ map: GLOW_TEX, color: col, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending }),
      rays: new T.SpriteMaterial({ map: RAY_TEX, color: new T.Color(0xffffff).lerp(new T.Color(col), 0.18), transparent: true, opacity: 0.85, depthWrite: false }),
      beam: new T.MeshBasicMaterial({ map: BEAM_TEX, color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }),
      ring: new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })
    });
    var g = new T.Group(), inner = new T.Group(); g.add(inner);
    var glow = new T.Sprite(pm.glow); glow.scale.set(2.6, 2.6, 1); g.add(glow);
    var rays = new T.Sprite(pm.rays); rays.name = 'rays'; rays.position.z = -0.5; rays.renderOrder = -1; g.add(rays);
    // (no tall light beam: through the fog it read as a white glitch on the horizon)
    var ring = new T.Mesh(new T.RingGeometry(0.62, 0.72, 32), pm.ring); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.95; g.add(ring);
    function em(c, e) { return new T.MeshLambertMaterial({ color: c, emissive: e }); }
    if (kind === 'magnet') {
      var u = new T.Mesh(new T.TorusGeometry(0.3, 0.12, 8, 16, Math.PI), em(0xe63946, 0x5a0a14)); u.rotation.z = Math.PI; u.position.y = 0.1; inner.add(u);
      box(0.24, 0.2, 0.24, em(0xeeeeee, 0x555555), -0.3, -0.05, 0, inner); box(0.24, 0.2, 0.24, em(0xeeeeee, 0x555555), 0.3, -0.05, 0, inner);
      inner.scale.setScalar(1.3);
    } else if (kind === 'sneakers') {
      var bl = em(0x2f8bff, 0x0a2c66), wt = em(0xffffff, 0x444444);
      box(0.62, 0.28, 0.3, bl, 0, 0.0, 0, inner); box(0.34, 0.3, 0.28, bl, -0.14, 0.2, 0, inner);
      box(0.66, 0.1, 0.34, wt, 0, -0.18, 0, inner); box(0.1, 0.12, 0.31, wt, 0.3, 0.02, 0, inner);
      var wing = box(0.3, 0.04, 0.2, wt, -0.34, 0.26, 0.2, inner); wing.rotation.z = 0.5;
      inner.scale.setScalar(1.35);
    } else if (kind === 'double') {
      var dc = canvasTex(128, 128, function (g) {
        g.fillStyle = '#ffc83d'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#a86a00'; g.stroke();
        g.font = '900 64px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#7a4a00'; g.strokeText('x2', 64, 68); g.fillStyle = '#fff'; g.fillText('x2', 64, 68);
      });
      var dsp = new T.Sprite(new T.SpriteMaterial({ map: dc, transparent: true })); dsp.scale.set(1.0, 1.0, 1); inner.add(dsp);
    } else if (kind === 'hover') {                                   // the board itself, standing tilted so its star reads from far away
      var bd = Ent.createBoard(); bd.rotation.set(1.05, 0, 0); inner.add(bd); inner.scale.setScalar(0.95);
    } else {
      var sp = new T.Mesh(new T.SphereGeometry(0.44, 14, 10), new T.MeshBasicMaterial({ color: 0x4de3d1, transparent: true, opacity: 0.45 })); inner.add(sp);
      box(0.34, 0.42, 0.1, em(0xffffff, 0x666666), 0, 0, 0, inner); box(0.22, 0.3, 0.12, em(0x2bbfae, 0x0a4a40), 0, 0, 0, inner);
    }
    return { root: g, inner: inner, glow: glow, ring: ring };
  }

  /* ---------- particles ---------- */
  /* opts: { normal: true } for soft opaque dust (normal blending), size, grav */
  Ent.createParticles = function (scene, N, opts) {
    opts = opts || {};
    var pos = new Float32Array(N * 3), col = new Float32Array(N * 4), geo = new T.BufferGeometry(), grav = opts.grav == null ? 9 : opts.grav;
    geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute('color', new T.BufferAttribute(col, 4).setUsage(T.DynamicDrawUsage));
    var spr = canvasTex(64, 64, function (g) {
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      if (opts.normal) { gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
      else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    var pts = new T.Points(geo, new T.PointsMaterial({ size: opts.size || 0.5, map: spr, vertexColors: true, transparent: true, depthWrite: false, blending: opts.normal ? T.NormalBlending : T.AdditiveBlending, sizeAttenuation: true }));
    pts.frustumCulled = false; scene.add(pts);
    var vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), base = new Float32Array(N * 3), next = 0, tmp = new T.Color();
    for (var i = 0; i < N; i++) pos[i * 3 + 1] = -999;
    return {
      points: pts,
      jet: function (x, y, z, vx, vy, vz, color) { tmp.setHex(color); var i = next; next = (next + 1) % N; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz; life[i] = max[i] = 0.4 + Math.random() * 0.25; base[i * 3] = tmp.r; base[i * 3 + 1] = tmp.g; base[i * 3 + 2] = tmp.b; },
      burst: function (x, y, z, color, n, speed, up) {
        tmp.setHex(color);
        for (var k = 0; k < n; k++) {
          var i = next; next = (next + 1) % N;
          pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
          var a = Math.random() * 6.283, el = Math.random() * 3.1416 - 1.57, sp = speed * (0.4 + Math.random() * 0.8);
          vel[i * 3] = Math.cos(a) * Math.cos(el) * sp; vel[i * 3 + 1] = Math.sin(el) * sp + (up || 0); vel[i * 3 + 2] = Math.sin(a) * Math.cos(el) * sp;
          life[i] = max[i] = 0.35 + Math.random() * 0.45;
          base[i * 3] = tmp.r; base[i * 3 + 1] = tmp.g; base[i * 3 + 2] = tmp.b;
        }
      },
      update: function (dt, worldSpeed) {
        for (var i = 0; i < N; i++) {
          if (life[i] <= 0) { pos[i * 3 + 1] = -999; continue; }
          life[i] -= dt;
          var f = Math.max(0, life[i] / max[i]);
          vel[i * 3 + 1] -= grav * dt;
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt + worldSpeed * dt;
          if (pos[i * 3 + 1] < 0.05) { pos[i * 3 + 1] = 0.05; vel[i * 3 + 1] *= -0.3; }
          if (opts.normal) { col[i * 4] = base[i * 3]; col[i * 4 + 1] = base[i * 3 + 1]; col[i * 4 + 2] = base[i * 3 + 2]; col[i * 4 + 3] = f * (opts.alpha || 0.5); }
          else { col[i * 4] = base[i * 3] * f; col[i * 4 + 1] = base[i * 3 + 1] * f; col[i * 4 + 2] = base[i * 3 + 2] * f; col[i * 4 + 3] = f; }
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      },
      clear: function () { for (var i = 0; i < N; i++) { life[i] = 0; pos[i * 3 + 1] = -999; } geo.attributes.position.needsUpdate = true; }
    };
  };

  /* ---------- speed lines ---------- */
  Ent.createSpeedLines = function (scene, N) {
    var pos = new Float32Array(N * 6), geo = new T.BufferGeometry(), ln = [];
    geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    var m = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    var obj = new T.LineSegments(geo, m); obj.frustumCulled = false; scene.add(obj);
    function reset(i, far) {
      // keep the streaks out of the centre of the view (near the vanishing point they read as a white beam)
      var sx = Math.random() < 0.5 ? -1 : 1, x = sx * (3.3 + Math.random() * 2.2);
      ln[i] = { x: x, y: 0.15 + Math.random() * 1.1, z: far ? -45 - Math.random() * 15 : -55 + Math.random() * 65, len: 1.2 + Math.random() * 1.8 };
    }
    for (var i = 0; i < N; i++) reset(i, false);
    return {
      obj: obj,
      update: function (dt, speed, opacity) {
        m.opacity = opacity; obj.visible = opacity > 0.01; if (!obj.visible) return;
        for (var i = 0; i < N; i++) {
          var l = ln[i]; l.z += speed * 1.7 * dt;
          if (l.z > 14) reset(i, true);
          pos[i * 6] = l.x; pos[i * 6 + 1] = l.y; pos[i * 6 + 2] = l.z;
          pos[i * 6 + 3] = l.x; pos[i * 6 + 4] = l.y; pos[i * 6 + 5] = l.z - l.len * (0.5 + speed / 40);
        }
        geo.attributes.position.needsUpdate = true;
      }
    };
  };

  /* ---------- world: road, pavements, buildings, props ---------- */
  var LANE = 2.2, SEG = 16, NSEG = 9, ROAD_W = 7.2; Ent.SEG = SEG;
  Ent.LANE = LANE;
  /* ---------- the street: richer facades, shopfronts, roofs, road and sky ---------- */
  // [wall, trim, shutters, accent]
  var PALETTES = [
    ['#e8b074', '#fff2dc', '#2f6f5e', '#c4572f'], ['#d9694a', '#f9e4cf', '#2f5d7c', '#f2c14e'], ['#9fc08b', '#f6f0d8', '#8a4b2f', '#d9694a'],
    ['#e9c35c', '#fffaf0', '#2d5a8a', '#b5533c'], ['#74b6c9', '#f8f4e8', '#b5533c', '#f2c14e'], ['#dc8fa9', '#fff2ec', '#3d6b5e', '#ffffff'],
    ['#b7a6d6', '#fff8e8', '#5b3a6b', '#f2c14e'], ['#f1ddb8', '#ffffff', '#2e7d6b', '#c4572f'],
    // cream, brick red, soft blue, ochre, olive
    ['#efe3c6', '#ffffff', '#2e7d6b', '#c4572f'], ['#b5523b', '#f3e2cf', '#2f4f6b', '#f2c14e'], ['#8fb4d4', '#fbf7ee', '#8a4b2f', '#f2c14e'],
    ['#d4a03c', '#fff4dc', '#2f5d7c', '#b5533c'], ['#8f9a5a', '#f6f0d8', '#5a3a2a', '#e9c35c'],
    // village (13-18): mud plaster, whitewash with blue doors, sky-blue lime wash, raw red brick, pale green, ochre
    ['#c8a57a', '#e8dcc4', '#5a7f9e', '#8a5a3a'], ['#f1ece0', '#ffffff', '#2f6fa8', '#d9a441'], ['#9ec7d9', '#f4f0e6', '#7a4a2a', '#e0b44c'],
    ['#a85a3e', '#d8c9b4', '#3d4a52', '#e0b44c'], ['#b9cf9a', '#f4f0e0', '#6b4a2a', '#d9694a'], ['#d6a85a', '#f7ecd6', '#2f5d7c', '#b5533c'],
    // Nubian houses (19-23): turquoise, orange, sunny yellow, pink, sky blue — painted walls with white and brown trim
    ['#2fb5c0', '#ffffff', '#6b3f1f', '#ffd23f'], ['#f08a3c', '#fff4e0', '#2f6fa8', '#ffffff'], ['#f5cf3a', '#ffffff', '#c4572f', '#2fb5c0'], ['#ec7fa5', '#fff2ec', '#2f5d7c', '#ffffff'], ['#6fb4e8', '#ffffff', '#8a4b2f', '#f2c14e']
  ];
  /* ---------- village stages: each has its own house colours, building mix, ground tint, shop signs and street names ---------- */
  var STAGES = [
    { pals: [13, 14, 15, 16, 17, 18, 9, 11, 3, 6], house: 0.5, shops: 0.38, field: 0, flat: 0.3, tall: false, village: true, ground: 0x6a6258, pad: 0xffffff, crop: null,
      signs: ['بقالة الحاج سيد', 'فرن العيش البلدي', 'كشري التحرير', 'قهوة المعلم', 'فول وطعمية', 'صيدلية الإسعاف', 'حلواني العبد', 'مكتبة النور'],
      streets: ['شارع البلد', 'حارة الجامع', 'حارة العمدة', 'شارع المدرسة'] },
    { pals: [13, 14, 16, 17, 18, 9, 11], house: 0.3, shops: 0.6, field: 0, flat: 0.6, tall: false, ground: 0x7a6548, pad: 0xf2e6cf, crop: null, bunt: 0.65,
      signs: ['خضار وفاكهة', 'جزارة الأمانة', 'سمك طازج', 'أقمشة الحاجة زينب', 'قهوة السوق', 'عصير قصب'],
      streets: ['شارع السوق', 'حارة الخضرية', 'سكة الموقف', 'حارة الفرن'] },
    { pals: [14, 16, 17, 18, 9], house: 0.3, shops: 0.5, field: 0.8, flat: 0.8, tall: false, ground: 0xcdb482, pad: 0xe9dfc4, crop: 'suez',
      signs: ['هيئة قناة السويس', 'مرشدو الملاحة', 'ميناء بورسعيد', 'كافيه الإسماعيلية', 'وكالة الملاحة', 'مطعم السمك'],
      streets: ['طريق القناة', 'كوبري السلام', 'شارع الإسماعيلية', 'ميناء بورسعيد'] },
    { pals: [13, 15, 17, 18], house: 0.6, shops: 0.38, field: 0.7, flat: 0.9, tall: false, ground: 0x5b6a30, pad: 0xd8c8a4, crop: 'crop',
      signs: ['جمعية زراعية', 'كيماوي وتقاوي', 'علف ونخالة', 'ورشة الحدادة', 'صيدلية بيطرية', 'بذور الخير'],
      streets: ['سكة الغيط', 'طريق الجمعية', 'حارة النخل', 'سكة الطاحونة'] },
    { pals: [0, 2, 5, 6, 9, 11, 14, 16], house: 0.35, shops: 0.5, field: 0.8, flat: 0.8, tall: false, ground: 0x6f7a50, pad: 0xe4e2da, crop: 'stadium',
      signs: ['كافيه المشجعين', 'ملابس رياضية', 'كشك التذاكر', 'عصير قصب', 'سندوتشات الكابتن', 'متجر الجمهور'],
      streets: ['شارع الاستاد', 'طريق الملاعب', 'سكة المشجعين', 'بوابة ٥'] },
    { pals: [0, 2, 5, 6, 9, 11, 14], house: 0.2, shops: 0.5, field: 0.85, flat: 0.6, tall: false, ground: 0x707262, pad: 0xe4e2da, crop: 'airport',
      signs: ['استراحة المسافرين', 'تاكسي المطار', 'صرافة', 'كافيتريا الطيارة', 'شحن وتخليص جمركي', 'فندق المطار'],
      streets: ['طريق المطار', 'شارع صالة السفر', 'طريق الشحن', 'بوابة ٣'] },
    { pals: [13, 16, 18, 17, 14], house: 0.55, shops: 0.35, field: 0.96, flat: 0.9, tall: false, ground: 0xc9a868, pad: 0xe9d9b0, crop: 'desert',
      signs: ['جمال للإيجار', 'كازينو الأهرامات', 'بازار الهرم', 'بردي وبابيروس', 'تحف فرعونية', 'استراحة الجيزة'],
      streets: ['طريق الأهرامات', 'شارع الهرم', 'طريق الفيوم', 'سكة أبو الهول'] },
    { pals: [0, 2, 5, 6, 9, 11, 14, 16], house: 0.1, shops: 0.85, field: 0, flat: 0.3, tall: false, ground: 0x6f5a45, pad: 0xe6d3a8, crop: null, bunt: 0.9,
      signs: ['نحاس وتحف', 'فوانيس رمضان', 'توابل وعطارة', 'عطور الحسين', 'خيامية وقماش', 'ذهب وفضة', 'قهوة الفيشاوي'],
      streets: ['شارع المعز', 'حارة خان الخليلي', 'سكة الصاغة', 'شارع الأزهر'] },
    { pals: [0, 1, 2, 5, 9, 11], house: 0.15, shops: 0.4, field: 0.45, flat: 0.5, tall: true, ground: 0x7a8466, pad: 0xe4e2da, crop: 'canal',
      signs: ['فلوكة النيل', 'كافيه الكورنيش', 'ذرة مشوي', 'شاي على النيل', 'مطعم السمك', 'فندق النيل'],
      streets: ['كورنيش النيل', 'كوبري قصر النيل', 'شارع التحرير', 'ميدان طلعت حرب'] },
    { pals: [13, 16, 18, 17, 14], house: 0.4, shops: 0.5, field: 0.75, flat: 0.8, tall: false, ground: 0x7d7566, pad: 0xe6dcc8, crop: 'rail',
      signs: ['بوفيه المحطة', 'كشك التذاكر', 'مكتب الحجز', 'كافيه القطر', 'صرافة المحطة', 'ورشة السكة'],
      streets: ['شارع المحطة', 'سكة الحديد', 'طريق القطر', 'مزلقان البلد'] },
    { pals: [0, 1, 2, 5, 9], house: 0.1, shops: 0.5, field: 1, flat: 0.3, tall: false, ground: 0x2d8fae, pad: 0xe6dcc8, crop: 'sea',
      signs: ['مطعم أسماك الأنفوشي', 'صنارة وشباك', 'كافيه القلعة', 'قوارب الصيد', 'بوفيه الكورنيش', 'آيس كريم البحر'],
      streets: ['شارع قلعة قايتباي', 'كورنيش الأنفوشي', 'سكة الصيادين', 'حارة الميناء'] },
    { pals: [0, 2, 5, 6, 9, 11, 14, 16], house: 0.1, shops: 0.5, field: 0.38, flat: 0.4, tall: true, ground: 0x8d8a82, pad: 0xe9e0c8, crop: 'plaza',
      signs: ['أسطوانات كوكب الشرق', 'كافيه الطرب', 'ورد وهدايا', 'مكتبة الفن', 'حلواني الميدان', 'عود وآلات موسيقية'],
      streets: ['ميدان أم كلثوم', 'شارع الفن', 'شارع الأوبرا', 'حارة الطرب'] },
    { pals: [13, 16, 18, 17, 14], house: 0.5, shops: 0.4, field: 0.92, flat: 0.9, tall: false, ground: 0xdcb878, pad: 0xe9d9b0, crop: 'sand',
      signs: ['بازار الأقصر', 'بردي وتحف فرعونية', 'حنطور الكرنك', 'كافيه الكباش', 'ألباستر الأقصر', 'استراحة المعابد'],
      streets: ['شارع الكرنك', 'طريق الكباش', 'كورنيش الأقصر', 'شارع المعابد'] },
    { pals: [0, 1, 2, 5, 9, 11, 14], house: 0.05, shops: 0.35, field: 1, fieldSide: 1, flat: 0.2, tall: true, ground: 0x2d8fae, pad: 0xe9e2cf, crop: 'corniche',
      signs: ['مطعم أسماك', 'كافيه الكورنيش', 'آيس كريم جلاتي', 'ذرة مشوي', 'حلويات الإسكندرية', 'فندق البحر'],
      streets: ['كورنيش الإسكندرية', 'شارع الجيش', 'ميدان سعد زغلول', 'سكة الصيادين'] },
    { pals: [19, 20, 21, 22, 23], house: 0.6, shops: 0.35, field: 0.45, flat: 0.85, tall: false, ground: 0xd9b878, pad: 0xe9d9b0, crop: 'canal',
      signs: ['بازار أسوان', 'كركديه وسوداني', 'قهوة النوبة', 'تحف نوبية', 'فلوكة أسوان', 'بهارات وتمر'],
      streets: ['كورنيش أسوان', 'شارع السوق', 'طريق السد العالي', 'قرية النوبة'] }
  ];
  Ent.STAGE_NAMES = [['شارع البلد', 'Village Main Street'], ['سوق الخميس', 'Thursday Market'], ['طريق قناة السويس', 'Suez Canal Road'], ['الغيطان', 'The Fields'], ['استاد القاهرة', 'Cairo Stadium'], ['طريق المطار', 'Airport Road'], ['طريق الأهرامات', 'Pyramids Road'], ['خان الخليلي', 'Khan el-Khalili'], ['كورنيش النيل', 'Nile Corniche'], ['طريق القطر', 'Railway Road'], ['شارع قلعة قايتباي', 'Qaitbay Citadel Street'], ['ميدان أم كلثوم', 'Umm Kulthum Square'], ['الأقصر', 'Luxor'], ['كورنيش الإسكندرية', 'Alexandria Corniche'], ['أسوان', 'Aswan']];
  /* Arabic text on canvases: drawn now with whatever font is ready, redrawn once Cairo has loaded */
  var arTexList = [], arReady = false;
  function arTex(w, h, draw) {
    var t = canvasTex(w, h, draw); arTexList.push({ t: t, draw: draw }); return t;
  }
  function redrawArabic() { arTexList.forEach(function (a) { var g = a.t.image.getContext('2d'); g.clearRect(0, 0, a.t.image.width, a.t.image.height); a.draw(g, a.t.image.width, a.t.image.height); a.t.needsUpdate = true; }); arReady = true; }
  try { if (document.fonts && document.fonts.load) document.fonts.load('800 34px Cairo').then(function () { setTimeout(redrawArabic, 0); }, function () {}); } catch (e) {}
  function fitText(g, txt, maxW, size, weight) {
    var s = size; g.font = weight + ' ' + s + 'px Cairo, Tahoma, Arial'; while (g.measureText(txt).width > maxW && s > 12) { s -= 2; g.font = weight + ' ' + s + 'px Cairo, Tahoma, Arial'; }
  }
  var SIGN_BG = [['#2e7d4f', '#fff6dc'], ['#1f5f9e', '#ffffff'], ['#f3e6c4', '#7a2e1e'], ['#b5342a', '#fff2d8'], ['#e0b44c', '#3a2414'], ['#ffffff', '#1f5f9e']];
  function shopSignTex(txt, k) {
    var c = SIGN_BG[k % SIGN_BG.length];
    return arTex(640, 92, function (g, w, h) {
      g.fillStyle = c[0]; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 260; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (Math.random() * 0.06).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 1 + Math.random() * 2); }   // hand-painted, sun-worn board
      g.strokeStyle = c[1]; g.lineWidth = 3; g.strokeRect(6, 5, w - 12, h - 10);
      g.fillStyle = c[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      fitText(g, txt, w - 70, 62, '800'); g.fillText(txt, w / 2, h / 2 + 3);
      g.beginPath(); g.arc(22, h / 2, 5, 0, 7); g.arc(w - 22, h / 2, 5, 0, 7); g.fill();          // little painted dots either side
    });
  }
  /* roadside billboards: an empty "advertise here" board (the point of the space) and two playful house ads */
  function billTex(kind) {
    var cols = [['#f4c430', '#2b1608', '#b3122e'], ['#1d8f6a', '#fff6dc', '#ffd54a'], ['#2a4fa8', '#ffffff', '#ffc83d']][kind % 3];
    return arTex(512, 232, function (g, w, h) {
      g.fillStyle = cols[0]; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 160; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (Math.random() * 0.05).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 9, 2 + Math.random() * 3); }
      g.strokeStyle = cols[1]; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
      if (kind < 3) { g.setLineDash([16, 10]); g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52); g.setLineDash([]); }
      g.fillStyle = cols[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      var L1 = kind < 3 ? 'مساحة إعلانية' : kind === 3 ? 'ميو ران' : 'قطتك جعانة؟', L2 = kind < 3 ? 'حط إعلانك هنا' : kind === 3 ? 'العب دلوقتي والتقط التونة' : 'اجري وهات التونة';
      fitText(g, L1, w - 80, 46, '700'); g.fillText(L1, w / 2, 62);
      g.fillStyle = cols[2]; fitText(g, L2, w - 70, 78, '800'); g.fillText(L2, w / 2, 140);
      if (kind < 3) { g.fillStyle = cols[1]; fitText(g, 'تواصل معانا', w - 200, 34, '700'); g.fillText('تواصل معانا', w / 2, 200); }
    });
  }
  function plaqueTex(txt) {                       // the blue enamel street plaque every Egyptian corner has: white border, white Arabic name
    return arTex(256, 104, function (g, w, h) {
      g.fillStyle = '#1d4f8f'; rr(g, 0, 0, w, h, 10); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 5; rr(g, 8, 8, w - 16, h - 16, 7); g.stroke();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      fitText(g, txt, w - 36, 48, '800'); g.fillText(txt, w / 2, h / 2 + 3);
    });
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }

  function wallTex(pal) {
    var wins = [];                                                           // every window pane (for the night-time glow map)
    var tex = canvasTex(512, 512, function (g, w, h) {                       // 4 storeys x 4 bays, drawn at twice the size
      g.scale(2, 2); w = 256; h = 256;
      var wall = pal[0], trim = pal[1], shut = pal[2], acc = pal[3];
      g.fillStyle = wall; g.fillRect(0, 0, w, h);
      for (var n = 0; n < 900; n++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (Math.random() * 0.06).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 3); }
      for (var st = 0; st < 6; st++) { var sx = Math.random() * w, gr = g.createLinearGradient(0, 0, 0, 90); gr.addColorStop(0, 'rgba(0,0,0,.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(sx, Math.random() * h); g.fillStyle = gr; g.fillRect(0, 0, 8 + Math.random() * 14, 90); g.restore(); }   // damp stains
      for (var r = 0; r < 4; r++) {
        var fy = r * 64;
        g.fillStyle = trim; g.fillRect(0, fy + 60, w, 4); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, fy + 64 > h ? h - 2 : fy + 64, w, 2);   // floor ledge
        for (var c = 0; c < 4; c++) {
          var x = c * 64 + 12, y = fy + 8, kind = Math.random(), lit = Math.random() < 0.3;
          if (kind < 0.2) {                                                     // arched window with open shutters
            g.fillStyle = shut; g.fillRect(x - 4, y + 6, 8, 38); g.fillRect(x + 36, y + 6, 8, 38);
            g.fillStyle = 'rgba(0,0,0,.25)'; for (var l = 0; l < 5; l++) { g.fillRect(x - 4, y + 10 + l * 7, 8, 1); g.fillRect(x + 36, y + 10 + l * 7, 8, 1); }
            g.fillStyle = trim; g.beginPath(); g.moveTo(x + 2, y + 44); g.lineTo(x + 2, y + 14); g.arc(x + 20, y + 14, 18, Math.PI, 0); g.lineTo(x + 38, y + 44); g.fill();
            wins.push([x + 7, y + 14, 26, 30]); g.fillStyle = lit ? '#ffd98a' : '#3d5f84'; g.beginPath(); g.moveTo(x + 6, y + 44); g.lineTo(x + 6, y + 14); g.arc(x + 20, y + 14, 14, Math.PI, 0); g.lineTo(x + 34, y + 44); g.fill();
          } else if (kind < 0.42) {                                               // balcony door with iron railing, plant and laundry
            wins.push([x + 6, y + 2, 28, 42]); g.fillStyle = trim; g.fillRect(x + 2, y - 2, 36, 46); g.fillStyle = lit ? '#ffd98a' : '#3d5f84'; g.fillRect(x + 6, y + 2, 28, 42);
            g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 6, y + 2, 28, 8); g.fillStyle = trim; g.fillRect(x + 19, y + 2, 2, 42);
            g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 2, y + 44, 44, 5);
            g.fillStyle = '#26262c'; g.fillRect(x - 2, y + 30, 44, 2); for (var b = 0; b < 8; b++) g.fillRect(x - 1 + b * 6, y + 30, 1.5, 14);
            if (Math.random() < 0.5) { g.fillStyle = '#3f9d4a'; g.beginPath(); g.arc(x + 8, y + 28, 6, 0, 7); g.fill(); g.fillStyle = '#d9694a'; g.fillRect(x + 4, y + 30, 8, 5); }
            else { g.fillStyle = pick(['#fff', '#ff8fb0', '#6ec6ff', '#ffd54a']); g.fillRect(x + 22, y + 32, 12, 10); g.fillStyle = pick(['#ffffff', '#ffb74d', '#81c784']); g.fillRect(x + 8, y + 32, 10, 8); }
          } else if (kind < 0.51) {                                              // closed wooden shutters (green slatted leaves) under a small hood
            g.fillStyle = trim; g.fillRect(x - 1, y - 3, 42, 5); g.fillStyle = '#2f6b4f'; g.fillRect(x + 2, y + 2, 36, 42); g.fillStyle = '#3d8264'; g.fillRect(x + 2, y + 2, 17, 42); g.fillRect(x + 21, y + 2, 17, 42);
            g.fillStyle = 'rgba(0,0,0,.28)'; for (var sl = 0; sl < 10; sl++) { g.fillRect(x + 3, y + 5 + sl * 4, 15, 1.4); g.fillRect(x + 22, y + 5 + sl * 4, 15, 1.4); }
            g.fillStyle = trim; g.fillRect(x + 19, y + 2, 2, 42); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, y + 44, 40, 3);
          } else if (kind < 0.6) {                                               // wooden mashrabiya oriel: a lattice box that juts out
            g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 3, y + 2, 46, 50); g.fillStyle = '#6b4226'; g.fillRect(x - 4, y, 46, 48); g.fillStyle = '#8a5a34'; g.fillRect(x - 1, y + 3, 40, 42);
            g.strokeStyle = '#4a2c16'; g.lineWidth = 1.4; for (var ml = 0; ml <= 40; ml += 6) { g.beginPath(); g.moveTo(x - 1 + ml, y + 3); g.lineTo(x - 1 + ml, y + 45); g.stroke(); } for (ml = 0; ml <= 42; ml += 6) { g.beginPath(); g.moveTo(x - 1, y + 3 + ml); g.lineTo(x + 39, y + 3 + ml); g.stroke(); }
            g.fillStyle = '#5a3720'; g.fillRect(x - 6, y - 3, 50, 5); g.fillRect(x - 6, y + 47, 50, 4);
            wins.push([x + 2, y + 8, 12, 12]); wins.push([x + 20, y + 8, 12, 12]);
          } else {                                                               // plain framed window, sometimes with curtains and an AC unit
            wins.push([x + 4, y + 4, 32, 36]); g.fillStyle = trim; g.fillRect(x, y, 40, 44); g.fillStyle = lit ? '#ffd98a' : '#3d5f84'; g.fillRect(x + 4, y + 4, 32, 36);
            var gl = g.createLinearGradient(0, y + 4, 0, y + 40); gl.addColorStop(0, lit ? 'rgba(255,255,255,.35)' : 'rgba(170,215,245,.5)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(x + 4, y + 4, 32, 36);
            g.fillStyle = trim; g.fillRect(x + 19, y + 4, 2, 36); g.fillRect(x + 4, y + 20, 32, 2);
            if (lit) { g.fillStyle = 'rgba(190,90,70,.55)'; g.fillRect(x + 4, y + 4, 9, 30); g.fillRect(x + 27, y + 4, 9, 30); }
            g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, y + 44, 40, 3);
            if (Math.random() < 0.18) { g.fillStyle = '#d7dbe0'; g.fillRect(x + 8, y + 46, 24, 12); g.fillStyle = '#9aa0a8'; for (var gv = 0; gv < 4; gv++) g.fillRect(x + 10, y + 49 + gv * 2.5, 20, 1); }
          }
        }
        if (Math.random() < 0.16) {                                              // a washing line across the facade
          var ly = fy + 56; g.strokeStyle = '#444'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, ly); g.quadraticCurveTo(w / 2, ly + 5, w, ly); g.stroke();
          for (var k = 0; k < 6; k++) { g.fillStyle = pick(['#fff', '#ff6b6b', '#4ecdc4', '#ffe66d', '#a78bfa']); g.fillRect(14 + k * 40 + Math.random() * 8, ly + 1, 9, 12 + Math.random() * 5); }
        }
      }
      // facade character: corner pilasters, floor-line shadows, flaking plaster over brick, a drain pipe and the odd painted pharmacy / clinic board
      var pg1 = g.createLinearGradient(0, 0, 14, 0); pg1.addColorStop(0, trim); pg1.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 0.7; g.fillStyle = pg1; g.fillRect(0, 0, 14, h);
      var pg2 = g.createLinearGradient(w - 14, 0, w, 0); pg2.addColorStop(0, 'rgba(255,255,255,0)'); pg2.addColorStop(1, trim); g.fillStyle = pg2; g.fillRect(w - 14, 0, 14, h); g.globalAlpha = 1;
      for (var fr = 0; fr < 4; fr++) { var sg = g.createLinearGradient(0, fr * 64 + 64, 0, fr * 64 + 84); sg.addColorStop(0, 'rgba(0,0,0,.22)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sg; g.fillRect(0, fr * 64 + 64 > h - 20 ? h - 20 : fr * 64 + 64, w, 20); }
      for (var pt = 0; pt < 1; pt++) {                                       // plaster has flaked away: red brick shows through
        var bx = 64 * (1 + ((Math.random() * 3) | 0)) - 13, by = 64 * ((Math.random() * 4) | 0) + 10, bw = 24, bh = 30 + Math.random() * 14;
        g.save(); g.beginPath(); for (var bq = 0; bq < 13; bq++) { var ba = bq / 13 * 6.283, br = 0.7 + Math.random() * 0.3; g[bq ? 'lineTo' : 'moveTo'](bx + bw / 2 + Math.cos(ba) * bw / 2 * br, by + bh / 2 + Math.sin(ba) * bh / 2 * br); } g.closePath(); g.clip();
        g.fillStyle = '#a45a3c'; g.fillRect(bx, by, bw, bh);
        g.strokeStyle = 'rgba(60,25,15,.55)'; g.lineWidth = 1; for (var bj = 0; bj < bh; bj += 5) { g.beginPath(); g.moveTo(bx, by + bj); g.lineTo(bx + bw, by + bj); g.stroke(); for (var bk2 = (bj / 5) % 2 ? 4 : 9; bk2 < bw; bk2 += 10) { g.beginPath(); g.moveTo(bx + bk2, by + bj); g.lineTo(bx + bk2, by + bj + 5); g.stroke(); } }
        g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); g.restore();
      }
      var px0 = Math.random() < 0.5 ? 20 : w - 24; g.fillStyle = '#7d828a'; g.fillRect(px0, 0, 4, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(px0, 0, 1.5, h); g.fillStyle = '#5c6068'; for (var pb = 40; pb < h; pb += 64) g.fillRect(px0 - 1, pb, 6, 3);
      if (Math.random() < 0.5) {
        var gy = 64 * (1 + ((Math.random() * 2) | 0)) + 14, gx = 96 + Math.random() * 90;
        g.fillStyle = '#ffffff'; g.fillRect(gx, gy, 20, 20); g.fillStyle = '#1f9d55'; g.fillRect(gx + 7, gy + 2, 6, 16); g.fillRect(gx + 2, gy + 7, 16, 6);
      }
      g.fillStyle = acc; g.globalAlpha = 0.0; g.globalAlpha = 1;
    });
    tex.userData.em = canvasTex(256, 256, function (g, w, h) {                // neon night: ~60% of the windows light up in warm / pink / cyan
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      var cols = ['#ffc862', '#ffc862', '#ffb648', '#ffa234', '#ffd98a', '#ff9fc4'];
      wins.forEach(function (r) { if (Math.random() < 0.6) { g.fillStyle = pick(cols); g.fillRect(r[0], r[1], r[2], r[3]); } });
    });
    return tex;
  }
  function shopTex(pal, sign) {                    // a row of four real little shops: greengrocer, bakery, cafe, grocery: lit shelves full of goods, glass, doors, steps
    return canvasTex(1024, 160, function (g, w, h) {
      g.fillStyle = '#3a332e'; g.fillRect(0, 0, w, h);
      g.fillStyle = pal[3]; g.fillRect(0, 0, w, 26); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 2, w, 3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 24, w, 5);
      var kinds = ['veg', 'bread', 'cafe', 'shop'].sort(function () { return Math.random() - 0.5; });
      for (var i = 0; i < 4; i++) {
        var x = i * 256 + 10, W = 236, y0 = 32, H = 120, k = kinds[i], a, b, frame = pick(['#6b4226', '#2f5d50', '#7a2f2a', '#2f4a6b']);
        g.fillStyle = frame; g.fillRect(x, y0, W, H);
        var gl = g.createLinearGradient(0, y0, 0, y0 + H); gl.addColorStop(0, '#ffe9b4'); gl.addColorStop(0.55, '#e0a860'); gl.addColorStop(1, '#8a5a34'); g.fillStyle = gl; g.fillRect(x + 6, y0 + 6, W - 72, H - 12);
        // shelves and what stands on them
        for (var r = 0; r < 3; r++) {
          var sy = y0 + 38 + r * 34; 
          for (a = x + 12; a < x + W - 76; a += k === 'bread' ? 17 : 12) {
            if (k === 'veg') { var c = pick(['#d8321f', '#f28a1a', '#58a83a', '#f0c83a', '#7a2a6a']); for (b = 0; b < 3; b++) { g.fillStyle = c; g.beginPath(); g.arc(a + 3 + (b % 2) * 5, sy - 5 - (b >> 1) * 6, 5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(a + 1 + (b % 2) * 5, sy - 8 - (b >> 1) * 6, 2, 2); } }
            else if (k === 'bread') { g.fillStyle = pick(['#d9964a', '#c47d34', '#e8b46a']); g.beginPath(); g.ellipse(a + 7, sy - 6, 8, 5.5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,200,.45)'; g.fillRect(a + 3, sy - 9, 8, 2); }
            else if (k === 'cafe') { g.fillStyle = pick(['#ffffff', '#c9d6dc', '#b5533c', '#2e7d6b']); g.fillRect(a + 1, sy - 13, 7, 13); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(a + 6, sy - 13, 2, 13); }
            else { var hh = 12 + Math.random() * 13; g.fillStyle = pick(['#e63946', '#2a7fd0', '#ffc83d', '#3aa85a', '#ffffff', '#8a4fc0']); g.fillRect(a, sy - hh, 9, hh); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(a + 1, sy - hh * 0.65, 7, 3); }
          }
          g.fillStyle = '#5a3a22'; g.fillRect(x + 6, sy, W - 72, 4); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 6, sy + 4, W - 72, 5);
        }
        g.fillStyle = frame; g.fillRect(x + 6 + (W - 72) / 2 - 2, y0 + 6, 5, H - 12);
        g.fillStyle = 'rgba(255,255,255,.17)'; g.beginPath(); g.moveTo(x + 20, y0 + 6); g.lineTo(x + 62, y0 + 6); g.lineTo(x + 18, y0 + H - 6); g.lineTo(x + 6, y0 + H - 6); g.lineTo(x + 6, y0 + 40); g.fill();      // glass reflection
        // door with panes, handle and a step
        var dx = x + W - 58; g.fillStyle = '#2a2018'; g.fillRect(dx - 3, y0 + 4, 56, H); g.fillStyle = frame; g.fillRect(dx, y0 + 8, 50, H - 8); g.fillStyle = '#ffdf9a'; g.fillRect(dx + 7, y0 + 16, 36, 62); g.fillStyle = 'rgba(120,70,30,.5)'; g.fillRect(dx + 7, y0 + 50, 36, 28); g.fillStyle = frame; g.fillRect(dx + 23, y0 + 16, 4, 62); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(dx + 7, y0 + 86, 36, 24); g.fillStyle = '#e8c45a'; g.fillRect(dx + 42, y0 + 72, 4, 12);
      }
      var sh = g.createLinearGradient(0, h - 22, 0, h); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = sh; g.fillRect(0, h - 22, w, 22);
    });
  }
  function awnTex(c1) {
    return canvasTex(128, 32, function (g, w, h) { for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : c1; g.fillRect(i * 16, 0, 16, h); } g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 5, w, 5); });
  }

  /* ---------- bridges and tunnels: the road climbs onto a concrete overpass or dips into an underpass.
     Profile: s = metres into the structure (0 = near end), ramps of length R, height H (+ bridge, - tunnel), total length L. ---------- */
  function smooth5(u) { u = Math.max(0, Math.min(1, u)); return u * u * u * (u * (u * 6 - 15) + 10); }
  Ent.profile = function (s, L, R, H) { if (s <= 0 || s >= L) return 0; return H * smooth5(Math.min(s / R, (L - s) / R)); };
  function ribbon(L, step, pts) {          // a strip along -z: pts(s) -> [[x,y],[x,y],...] cross-section polyline; quads between consecutive samples
    var pos = [], idx = [], n = 0, cnt = 0;
    for (var s = 0; s <= L + 0.001; s += step) {
      var cs = pts(Math.min(s, L)); cnt = cs.length;
      cs.forEach(function (q) { pos.push(q[0], q[1], -Math.min(s, L)); });
      n++;
    }
    for (var r = 0; r < n - 1; r++) for (var c = 0; c < cnt - 1; c++) { var a = r * cnt + c, b = a + 1, d = a + cnt, e = d + 1; idx.push(a, d, b, b, d, e); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  var _concrete = null;
  function concreteTex() {
    return _concrete || (_concrete = canvasTex(128, 128, function (g, w, h) {
      g.fillStyle = '#c9c2b4'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '60,50,40') + ',' + (Math.random() * 0.08).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 4); }
      g.fillStyle = 'rgba(0,0,0,.12)'; for (var y = 0; y < h; y += 32) g.fillRect(0, y, w, 2);
    }));
  }
  function structSign(txt, bg) {
    var t = arTex(512, 128, function (g, w, h) {
      g.fillStyle = bg; rr(g, 0, 0, w, h, 14); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 6; rr(g, 10, 10, w - 20, h - 20, 9); g.stroke();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; fitText(g, txt, w - 60, 66, '900'); g.fillText(txt, w / 2, h / 2 + 4);
    });
    return new T.MeshBasicMaterial({ map: t });
  }
  Ent.createStructure = function (kind, name) {
    var g = new T.Group(), W2 = ROAD_W / 2, cm = new T.MeshLambertMaterial({ map: concreteTex(), side: T.DoubleSide });
    var st = kind === 'bridge' ? { L: 84, R: 26, H: 4.6 } : { L: 104, R: 30, H: -7 };
    var hf = function (s) { return Ent.profile(s, st.L, st.R, st.H); };
    if (kind === 'bridge') {
      [-1, 1].forEach(function (sd) {
        g.add(new T.Mesh(ribbon(st.L, 1, function (s) { var h = hf(s); return [[sd * W2, h - 0.75], [sd * W2, h + 0.95], [sd * (W2 + 0.3), h + 0.95], [sd * (W2 + 0.3), h - 0.75]]; }), cm));   // deck edge + parapet wall
      });
      g.add(new T.Mesh(ribbon(st.L, 1, function (s) { var h = hf(s); return [[-W2, h - 0.75], [W2, h - 0.75]]; }), cm));                                         // underside of the deck
      var dirt = new T.Mesh(new T.PlaneGeometry(ROAD_W + 0.6, st.L), lam(0x7a6a52)); dirt.rotation.x = -Math.PI / 2; dirt.position.set(0, -0.1, -st.L / 2); g.add(dirt);   // ground under the bridge (kept below the asphalt: at the same height it flickered through as a yellow line where the ramp starts)
      for (var s = 12; s < st.L - 10; s += 9) { var h = hf(s); if (h < 1.6) continue; [-2.3, 2.3].forEach(function (x) { box(0.8, h - 0.75, 0.8, cm, x, (h - 0.75) / 2, -s, g); }); box(ROAD_W, 0.5, 0.9, cm, 0, h - 1.0, -s, g); }   // piers + cross beams
      for (var r = -1; r <= 1; r += 2) box(60, 0.12, 0.12, 0x8a8a90, 0, 0.1, -st.L / 2 + r * 0.72, g);                                                 // the railway it crosses
      for (var sl = -29; sl <= 29; sl += 1.2) box(0.25, 0.08, 2.1, 0x5a4632, sl, 0.04, -st.L / 2, g);
      for (var lp = 8; lp < st.L - 6; lp += 16) { var lh = hf(lp); [-1, 1].forEach(function (sd) { cyl(0.06, 0.08, 3.6, 0x3a3f4a, sd * (W2 + 0.15), lh + 0.95 + 1.8, -lp, g, 6); box(0.8, 0.08, 0.1, 0x3a3f4a, sd * (W2 - 0.25), lh + 3.7, -lp, g); sph(0.15, new T.MeshBasicMaterial({ color: 0xfff1b0 }), sd * (W2 - 0.6), lh + 3.62, -lp, g); }); }
      var sg = new T.Mesh(new T.PlaneGeometry(3.2, 0.8), structSign(name || 'كوبري القرية', '#1f6b3a')); sg.position.set(W2 + 1.4, 3.3, -1); g.add(sg);
      cyl(0.07, 0.07, 3.0, 0x6a6e78, W2 + 0.3, 1.5, -1, g, 6); cyl(0.07, 0.07, 3.0, 0x6a6e78, W2 + 2.5, 1.5, -1, g, 6);
    } else {
      var c0 = st.R + 3, c1 = st.L - st.R - 3;                                         // covered part, where the road is fully down
      [-1, 1].forEach(function (sd) {
        g.add(new T.Mesh(ribbon(st.L, 1, function (s) { var h = hf(s); return [[sd * W2, h - 0.05], [sd * W2, 0.32], [sd * (W2 + 0.35), 0.32]]; }), cm));   // retaining walls
      });
      box(ROAD_W + 0.7, 0.9, c1 - c0, cm, 0, -0.15, -(c0 + c1) / 2, g);               // the deck over the tunnel (level with the street)
      var zebra = new T.Mesh(new T.PlaneGeometry(ROAD_W, 3), new T.MeshLambertMaterial({ map: stripeTexR('#f4f4f4', '#3d414b') })); zebra.rotation.x = -Math.PI / 2; zebra.position.set(0, 0.31, -(c0 + c1) / 2); g.add(zebra);
      var lampM = new T.MeshBasicMaterial({ color: 0xffe2a0 });
      for (var tl = c0 + 2; tl < c1; tl += 4) { box(0.25, 0.06, 1.6, lampM, 0, -0.62, -tl, g); [-1, 1].forEach(function (sd) { box(0.06, 0.18, 1.2, lampM, sd * (W2 - 0.04), st.H + 4.2, -tl, g); }); }
      var tm = new T.Mesh(ribbon(c1 - c0, 2, function () { return [[-W2 + 0.03, st.H + 1.0], [-W2 + 0.03, st.H + 2.2]]; }), new T.MeshLambertMaterial({ color: 0xe8b04a, side: T.DoubleSide })); tm.position.z = -c0; g.add(tm);   // painted stripe along the walls
      var tm2 = tm.clone(); tm2.scale.x = -1; g.add(tm2);
      var ps = new T.Mesh(new T.PlaneGeometry(4.2, 0.8), structSign(name || 'نفق القرية', '#1d4f8f')); ps.position.set(0, -0.15, -c0 + 0.47); g.add(ps);
    }
    mergeByMaterial(g);
    return { mesh: g, L: st.L, R: st.R, H: st.H, kind: kind, c0: kind === 'tunnel' ? st.R + 3 : -1, c1: kind === 'tunnel' ? st.L - st.R - 3 : -1 };
  };
  /* ---------- airport (طريق المطار): plane, control tower, terminal, runway and perimeter fence ---------- */
  function makePlane(gear) {                                   // nose towards +z; ~20 m long before scaling
    var g = new T.Group(), W = lam(0xf4f6f8), TL = lam(0x138a7a), DK = lam(0x1d2733), GR = lam(0x9aa3ae);
    var f = cyl(1.25, 1.25, 15, W, 0, 0, 0, g, 16); f.rotation.x = Math.PI / 2;
    sph(1.25, W, 0, 0, 7.5, g, 1, 1, 2.0);
    var tc = cyl(1.25, 0.35, 4.5, W, 0, 0.35, -9.7, g, 16); tc.rotation.x = -Math.PI / 2 + 0.08;
    box(1.4, 0.32, 0.9, DK, 0, 0.55, 9.3, g);                                                             // cockpit windows
    box(2.53, 0.22, 12, DK, 0, 0.38, -0.5, g); box(2.55, 0.16, 15.5, TL, 0, -0.08, 0, g);                  // cabin windows + livery stripe
    for (var sd = -1; sd <= 1; sd += 2) {
      var w = box(8.2, 0.26, 3.4, W, sd * 4.6, -0.55, 0.4, g); w.rotation.y = sd * 0.32;
      var e = cyl(0.62, 0.55, 2.6, GR, sd * 4.0, -1.25, 1.9, g, 12); e.rotation.x = Math.PI / 2; cyl(0.5, 0.5, 0.05, DK, sd * 4.0, -1.25, 3.21, g, 12).rotation.x = Math.PI / 2;
      var hs = box(3.4, 0.18, 1.5, W, sd * 1.9, 0.5, -10.6, g); hs.rotation.y = sd * 0.35;
      if (gear) { cyl(0.08, 0.08, 1.2, GR, sd * 1.4, -1.6, 0.0, g, 6); var gw = cyl(0.45, 0.45, 0.4, DK, sd * 1.4, -2.25, 0.0, g, 10); gw.rotation.z = Math.PI / 2; }
    }
    var fin = box(0.24, 3.6, 3.2, TL, 0, 2.6, -10.6, g); fin.rotation.x = -0.42;
    if (gear) { cyl(0.07, 0.07, 1.1, GR, 0, -1.5, 6.8, g, 6); var nw = cyl(0.35, 0.35, 0.3, DK, 0, -2.1, 6.8, g, 10); nw.rotation.z = Math.PI / 2; }
    mergeVC(mergeByMaterial(g)); return g;
  }
  function makeTower() {
    var g = new T.Group(), C = lam(0xdcd6c8), GL = new T.MeshLambertMaterial({ color: 0x2c4f6e, emissive: 0x0a1a28 }), WT = lam(0xf4f6f8);
    cyl(1.0, 1.5, 16, C, 0, 8, 0, g, 12); cyl(2.6, 1.3, 1.4, C, 0, 16.4, 0, g, 8);
    cyl(3.0, 2.5, 2.6, GL, 0, 18.4, 0, g, 8); cyl(3.3, 3.3, 0.35, WT, 0, 19.85, 0, g, 8); cyl(1.0, 1.4, 0.8, WT, 0, 20.4, 0, g, 8);
    cyl(0.06, 0.06, 3.0, lam(0xd62839), 0, 22.2, 0, g, 5); sph(0.16, lam(0xd62839), 0, 23.75, 0, g);
    var dish = sph(0.9, WT, 1.6, 21.0, 0, g, 1, 0.35, 1); dish.rotation.z = 0.7;
    mergeVC(mergeByMaterial(g)); return g;
  }
  function makeTerminal(s) {                                   // glass hall facing the road (local -s*x), Arabic sign on the roof
    var g = new T.Group(), WT = lam(0xe9ebee), GL = new T.MeshLambertMaterial({ color: 0x5f88a8, emissive: 0x0e2234 }), FR = lam(0x9aa3ae);
    box(8, 5.5, 14.5, WT, 0, 2.75, 0, g);
    box(0.12, 3.6, 13.4, GL, -s * 4.02, 2.4, 0, g); for (var m = 0; m < 8; m++) box(0.16, 3.6, 0.12, FR, -s * 4.06, 2.4, -6.6 + m * 1.885, g);
    box(10.5, 0.45, 15.8, lam(0x6d7884), -s * 0.9, 5.8, 0, g);                                       // overhanging roof canopy
    for (var c = 0; c < 4; c++) cyl(0.12, 0.12, 5.5, FR, -s * 5.6, 2.9, -6 + c * 4, g, 6);
    var sign = new T.Mesh(new T.PlaneGeometry(9, 1.5), (function () {
      var t = arTex(512, 86, function (q, w, h) { q.fillStyle = '#123a6b'; rr(q, 0, 0, w, h, 10); q.fill(); q.fillStyle = '#ffffff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.direction = 'rtl';
        fitText(q, 'مطار البلد الدولي ✈', w - 50, 54, '900'); q.fillText('مطار البلد الدولي ✈', w / 2, h / 2 + 3); });
      return new T.MeshBasicMaterial({ map: t });
    })());
    sign.position.set(-s * 6.22, 7.05, 0); sign.rotation.y = -s * Math.PI / 2; g.add(sign);
    box(0.14, 1.66, 9.2, 0x0d2b50, -s * 6.12, 7.05, 0, g); for (var sb = -1; sb <= 1; sb++) box(1.2, 0.12, 0.12, FR, -s * 5.5, 6.7, sb * 3.6, g);   // the board stands on the front edge of the canopy, clear of the roof
    mergeVC(mergeByMaterial(g)); return g;
  }
  function runwayTex() {
    var t = canvasTex(128, 256, function (g, w, h) {
      g.fillStyle = '#4b4d50'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.06)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.fillStyle = '#f1f1ea'; g.fillRect(6, 0, 4, h); g.fillRect(w - 10, 0, 4, h); g.fillRect(w / 2 - 2, 20, 4, 110);
      g.fillStyle = 'rgba(20,20,20,.35)'; g.fillRect(w / 2 - 14, 0, 28, h);                              // tyre rubber down the middle
    }, true);
    return t;
  }
  function fenceTex() {
    var t = canvasTex(64, 64, function (g, w, h) { g.clearRect(0, 0, w, h); g.strokeStyle = '#c7ccd2'; g.lineWidth = 2.2;
      for (var k = -w; k < w * 2; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); } });
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(SEG / 1.1, 2); return t;
  }
  /* ---------- police station (قسم شرطة): facade, Arabic sign and the Egyptian flag ---------- */
  var POL_W = 9, POL_H = 9;
  function policeWallTex() {
    return canvasTex(512, 288, function (g, w, h) {
      g.fillStyle = '#eef0ec'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f4e9a'; g.fillRect(0, h - 34, w, 34); g.fillRect(0, 132, w, 8);          // blue base and floor band
      for (var r = 0; r < 2; r++) for (var c = 0; c < 6; c++) {
        if (r === 1 && (c === 2 || c === 3)) continue;
        var x = 22 + c * 82, y = r ? 168 : 40;
        g.fillStyle = '#c9cfd6'; g.fillRect(x - 5, y - 5, 58, 74); g.fillStyle = '#29415e'; g.fillRect(x, y, 48, 64);
        g.fillStyle = '#e9edf2'; for (var b = 1; b < 5; b++) g.fillRect(x + b * 9.6 - 1, y, 2.5, 64);           // window bars
      }
      g.fillStyle = '#5b4632'; g.fillRect(196, 164, 120, 90); g.fillStyle = '#3e2f22'; g.fillRect(254, 164, 4, 90);   // big wooden double door
      g.fillStyle = '#d4a437'; g.fillRect(190, 158, 132, 6);
    }, true);
  }
  function egyptFlagTex() {
    return canvasTex(192, 128, function (g, w, h) {
      g.fillStyle = '#ce1126'; g.fillRect(0, 0, w, h / 3); g.fillStyle = '#ffffff'; g.fillRect(0, h / 3, w, h / 3); g.fillStyle = '#111111'; g.fillRect(0, h * 2 / 3, w, h / 3 + 1);
      g.fillStyle = '#c09300'; g.beginPath(); g.moveTo(w / 2, h / 2 - 17); g.lineTo(w / 2 + 15, h / 2 - 4); g.lineTo(w / 2 + 9, h / 2 + 17); g.lineTo(w / 2 - 9, h / 2 + 17); g.lineTo(w / 2 - 15, h / 2 - 4); g.closePath(); g.fill();   // eagle of Saladin (simplified)
      g.beginPath(); g.arc(w / 2, h / 2 - 18, 5, 0, 7); g.fill();
    }, true);
  }
  function policeSignMat() {
    var t = arTex(512, 112, function (g, w, h) {
      g.fillStyle = '#1d3f8f'; rr(g, 0, 0, w, h, 10); g.fill(); g.strokeStyle = '#d4a437'; g.lineWidth = 5; rr(g, 8, 8, w - 16, h - 16, 7); g.stroke();
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      fitText(g, 'قسم شرطة البلد', w - 70, 50, '900'); g.fillText('قسم شرطة البلد', w / 2, 46);
      g.fillStyle = '#f3d27a'; fitText(g, 'الشرطة في خدمة الشعب', w - 120, 24, '700'); g.fillText('الشرطة في خدمة الشعب', w / 2, 88);
    });
    return new T.MeshBasicMaterial({ map: t });
  }
  function buildPolice(s) {                                    // local origin = building centre on the ground; road side is local -s*x
    var g = new T.Group(), fx = -s * POL_W / 2, NV = 0x1f2a44;
    var sgn = new T.Mesh(new T.PlaneGeometry(7.2, 1.55), policeSignMat()); sgn.position.set(fx - s * 0.08, 7.05, 0); sgn.rotation.y = -s * Math.PI / 2; g.add(sgn);
    // flag on the roof, double sided, slightly waving
    cyl(0.05, 0.06, 4.2, 0xc9ced6, -s * 1.5, POL_H + 2.1, 4.5, g, 6); sph(0.1, 0xd4a437, -s * 1.5, POL_H + 4.25, 4.5, g);
    var fg = new T.PlaneGeometry(1.8, 1.2, 6, 1), fp = fg.attributes.position; for (var i = 0; i < fp.count; i++) fp.setZ(i, Math.sin((fp.getX(i) + 0.9) * 2.6) * 0.12 * (fp.getX(i) + 0.9) / 1.8);
    var flag = new T.Mesh(fg, new T.MeshLambertMaterial({ map: egyptFlagTex(), side: T.DoubleSide })); flag.position.set(-s * 1.5, POL_H + 3.55, 4.5 - 0.92); flag.rotation.y = Math.PI / 2; g.add(flag); flag.name = 'flag';
    // guard booth with red-white stripes, a guard, and a barrier pole across the entrance
    var bx = fx - s * 1.0, booth = grp(bx, 0.28, -2.9, g);
    box(1.1, 2.1, 1.1, new T.MeshLambertMaterial({ map: stripeTexR('#d62839', '#ffffff') }), 0, 1.05, 0, booth);
    box(1.3, 0.12, 1.3, 0x1f4e9a, 0, 2.16, 0, booth); box(0.05, 0.6, 0.7, GLASS, -s * 0.56, 1.45, 0, booth);
    figure(g, fx - s * 0.95, -1.65, -s * Math.PI / 2, { top: NV, legs: NV, pose: 'fold', y: 0.28, hat: 'cap', hatCol: NV, band: 0xd62839 });
    // parked police pickup by the kerb, nose towards the runner
    var carsAt = [[3.6, 0.92, 0], [-6.2, 0.9, Math.PI]];
    carsAt.forEach(function (cz) {
    var pc = grp(-s * (POL_W / 2 + 2.45 - 1.1), 0.28, cz[0], g); pc.scale.setScalar(cz[1]); pc.rotation.y = cz[2];
    sedan(pc, 0x1f4e9a, 0xf4f6f8); box(1.84, 0.3, 1.9, 0xf4f6f8, 0, 0.7, -0.25, pc);
    var lb = arTex(256, 64, function (q, w, h) { q.fillStyle = '#f4f6f8'; q.fillRect(0, 0, w, h); q.fillStyle = '#1f4e9a'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.direction = 'rtl'; fitText(q, 'شرطة', w - 30, 44, '900'); q.fillText('شرطة', w / 2, h / 2 + 2); });
    var lm = new T.MeshLambertMaterial({ map: lb });
    box(0.02, 0.26, 1.2, lm, 0.93, 0.72, -0.25, pc); box(0.02, 0.26, 1.2, lm, -0.93, 0.72, -0.25, pc).rotation.y = Math.PI;
    box(1.2, 0.1, 0.28, 0x2b2b30, 0, 1.55, -0.3, pc); box(0.5, 0.14, 0.24, 0xd62839, -0.32, 1.66, -0.3, pc); box(0.5, 0.14, 0.24, 0x2a6bff, 0.32, 1.66, -0.3, pc);
    });
    // more officers: two in white summer uniform chatting by the door, a black-uniform officer near the second car
    var WHU = 0xf4f4f4;
    figure(g, fx - s * 1.5, 0.1, Math.PI / 2 * -s + 0.5, { top: WHU, legs: NV, pose: 'stand', y: 0.28, hat: 'cap', hatCol: WHU, band: 0xd62839 });
    figure(g, fx - s * 1.5, 1.05, -Math.PI / 2 * -s - 0.5, { top: WHU, legs: NV, pose: 'fold', y: 0.28, hat: 'cap', hatCol: WHU, band: 0xd62839 });
    figure(g, fx - s * 1.35, -5.0, -s * Math.PI / 2, { top: 0x22252b, legs: 0x22252b, pose: 'stand', y: 0.28, hat: 'cap', hatCol: 0x22252b, band: 0xd62839 });
    // red-white bollards and a concrete barrier by the kerb, blue/red beacons on the roof corners
    for (var bo = 0; bo < 5; bo++) cyl(0.1, 0.1, 0.7, bo % 2 ? 0xf4f4f4 : 0xd62839, -s * (POL_W / 2 + 2.3), 0.63, -7.2 + bo * 0.9 + 0.2, g, 8);
    box(0.5, 0.5, 1.5, 0xb9b9b2, -s * (POL_W / 2 + 2.15), 0.53, -3.9, g); box(0.5, 0.12, 1.5, 0xd62839, -s * (POL_W / 2 + 2.15), 0.82, -3.9, g);
    box(0.6, 0.3, 0.6, 0x2a6bff, fx, POL_H + 0.15, -6.5, g); box(0.6, 0.3, 0.6, 0xd62839, fx, POL_H + 0.15, 6.5, g);
    bake(g); mergeVC(g);
    // golden police emblem (star in a shield) and the 122 emergency plaque on the facade
    var em = new T.Mesh(new T.PlaneGeometry(1.5, 1.7), new T.MeshLambertMaterial({ map: arTex(150, 170, function (c, w, h) {
      c.fillStyle = '#d4a437'; c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w - 6, 24); c.lineTo(w - 12, h * 0.62); c.quadraticCurveTo(w / 2, h - 2, w / 2, h - 2); c.quadraticCurveTo(w / 2, h - 2, 12, h * 0.62); c.lineTo(6, 24); c.closePath(); c.fill();
      c.fillStyle = '#1d3f8f'; c.beginPath(); c.moveTo(w / 2, 16); c.lineTo(w - 20, 32); c.lineTo(w - 25, h * 0.58); c.lineTo(w / 2, h - 18); c.lineTo(25, h * 0.58); c.lineTo(20, 32); c.closePath(); c.fill();
      c.fillStyle = '#f3d27a'; c.beginPath(); for (var i = 0; i < 10; i++) { var rr2 = i % 2 ? 14 : 34, aa = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(w / 2 + Math.cos(aa) * rr2, h * 0.42 + Math.sin(aa) * rr2); } c.closePath(); c.fill(); }), transparent: true, alphaTest: 0.4 }));
    em.position.set(fx - s * 0.1, 5.3, 0); em.rotation.y = -s * Math.PI / 2; g.add(em);
    var pl = new T.Mesh(new T.PlaneGeometry(1.9, 0.9), new T.MeshLambertMaterial({ map: arTex(190, 90, function (c, w, h) {
      c.fillStyle = '#1d3f8f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.font = '800 24px Cairo, Tahoma, Arial'; c.fillText('نجدة', w / 2, 24); c.font = '900 44px Arial'; c.fillText('122', w / 2, 62); }) }));
    pl.position.set(fx - s * 0.1, 2.9, -6.0); pl.rotation.y = -s * Math.PI / 2; g.add(pl);
    return g;
  }

  /* Cairo Stadium stage: a stadium wall with a gate and sign, a small football pitch with players and a crowd of fans outside (local x = world x, mirrored by s) */
  var PITCH_MAT = null;
  var SQM = null;
  function squadMesh(list) {
    var P = [], N = [], C = [], A = [], H = [], R = [], I = [], n = 0, v = new T.Vector3(), c = new T.Color(), nm = new T.Matrix3();
    list.forEach(function (q) { q.g.children.forEach(function (m) {
      m.updateMatrix(); nm.getNormalMatrix(m.matrix); c.copy(m.material.color); var g = m.geometry, p = g.attributes.position, na = g.attributes.normal;
      for (var i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); P.push(v.x + q.h[0], v.y + q.h[1], v.z + q.h[2]); v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); A.push(m.userData.l || 0, m.userData.p || 0, q.ball || 0); H.push(q.h[0], q.h[1], q.h[2]); R.push(q.r[0], q.r[1], q.r[2], q.r[3]); }
      for (i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + n); n += p.count; }); });
    var G = new T.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['aL', A, 3], ['aH', H, 3], ['aR', R, 4]].forEach(function (q) { G.setAttribute(q[0], new T.Float32BufferAttribute(q[1], q[2])); }); G.setIndex(I);
    if (!SQM) { SQM = new T.MeshLambertMaterial({ vertexColors: true }); SQM.userData.keep = true; SQM.onBeforeCompile = function (k) { k.uniforms.uT = Flora.time; k.vertexShader = 'attribute vec3 aL, aH; attribute vec4 aR; uniform float uT;\n' + k.vertexShader
      .replace('#include <beginnormal_vertex>', 'float th = uT * aR.w + aR.z, gait = uT * 11.0 + aR.z * 3.0; vec2 vel = vec2(-sin(th) * aR.x, cos(th) * aR.y) * sign(aR.w); float hd = atan(vel.x, vel.y), ch = cos(hd), sh = sin(hd), la = sin(gait) * 0.85 * aL.x, cl = cos(la), sl = sin(la);\n vec3 nn = vec3(normal.x, normal.y * cl - normal.z * sl, normal.y * sl + normal.z * cl); vec3 objectNormal = vec3(nn.x * ch + nn.z * sh, nn.y, -nn.x * sh + nn.z * ch);')
      .replace('#include <begin_vertex>', 'vec3 lp = position - aH; if (aL.x != 0.0) { float yy = lp.y - aL.y; lp = vec3(lp.x, aL.y + yy * cl - lp.z * sl, yy * sl + lp.z * cl); }\n lp.y += aL.z > 0.5 ? abs(sin(uT * 4.2)) * 0.32 : abs(sin(gait)) * 0.06;\n vec3 transformed = vec3(lp.x * ch + lp.z * sh, lp.y, -lp.x * sh + lp.z * ch) + aH + vec3(cos(th) * aR.x, 0.0, sin(th) * aR.y);'); }; }
    var me = new T.Mesh(G, SQM); G.computeBoundingSphere(); G.boundingSphere.radius += 4; return me;
  }
  function buildStadium(s, club) {
    var FC = ROAD_W / 2 + 2.5, OUT = s * Math.PI / 2, TOWARD = -s * Math.PI / 2, RED = 0xd62839, WH = 0xf4f4f4, JEANS = 0x2b3a55;
    var AHLY = club !== 'zamalek', SHIRT = AHLY ? RED : WH, ALT = AHLY ? WH : RED, BADGE = AHLY ? [0xe8c258, 0xb3121f, 0xffffff] : [0xd62839, 0xffffff, 0xd62839];   // Al Ahly fans wear red, Zamalek fans wear white; a small club badge on the chest
    var FAN_POSES = ['cheer', 'vee', 'clap', 'one', 'wave', 'clap', 'vee', 'film', 'point', 'wave', 'phone', 'hips', 'stand'], FAN_LEGS = [JEANS, 0x1c1c20, 0x3a4a6a, 0x5a5448, 0x24304a];
    function fan(p, x, z, ry, pose) {
      var hat = Math.random(), r2 = Math.random(), top = r2 < 0.56 ? SHIRT : r2 < 0.74 ? ALT : r2 < 0.84 ? 0x1c1c20 : r2 < 0.92 ? 0x3a6fb0 : 0xb9a98a;   // mostly club shirts, some in white / black / green
      var fo = { skin: pick(EV_SKIN),  top: top, legs: pick(FAN_LEGS), pose: pose || pick(FAN_POSES), hat: hat < 0.3 ? 'cap' : hat < 0.55 ? 'scarf' : null, hatCol: top === WH ? RED : top === RED ? (hat < 0.42 ? WH : 0x9c1420) : pick([RED, WH]), band: top === WH ? WH : RED, badge: top === SHIRT ? BADGE : null, y: 0, neck: Math.random() < 0.45 ? (top === SHIRT ? [ALT, SHIRT] : [SHIRT, ALT]) : null }, f = figure(p, x, z, ry, fo); f.userData.o = fo;
      f.scale.setScalar(Math.random() < 0.14 ? 0.62 : 0.88 + Math.random() * 0.24);                              // some children among them
      return f;
    }
    function scarfUp(p, x, z, ry) {                                  // two fans hold a long club scarf above their heads
      var sc = grp(x, 2.55, z, p); sc.rotation.y = ry;
      for (var q = 0; q < 6; q++) box(0.34, 0.04, 0.3, q % 2 ? ALT : SHIRT, (q - 2.5) * 0.34, 0, 0, sc);
      return sc;
    }
    function flare(p, x, z) {                                        // a red flare with smoke
      cyl(0.03, 0.03, 0.5, 0x333333, x, 2.4, z, p, 5); sph(0.09, 0xff5a2a, x, 2.7, z, p, 1, 1.3, 1);
      sph(0.3, 0xcfcfd2, x, 3.25, z, p, 1, 1.1, 1); sph(0.4, 0xe3e3e6, x, 3.85, z, p, 1, 1, 1);
    }
    function crowdRows(parent, n, gen) {                              // n separately merged rows of fans, each hops on its own beat
      for (var q = 0; q < n; q++) { var row = new T.Group(), hi = new T.Group(); gen(hi, q);
        var lo = new T.Group(); hi.children.forEach(function (f) {                       // the same fans as simple shapes, for far away
          var o = f.userData.o, g = new T.Group(), up = /cheer|vee|one|wave|film|clap/.test(o.pose); g.position.copy(f.position); g.rotation.copy(f.rotation); g.scale.copy(f.scale); lo.add(g);
          [-0.1, 0.1].forEach(function (x) { box(0.15, 0.86, 0.17, o.legs, x, 0.43, 0, g); }); var b = cyl(0.23, 0.2, 0.56, o.top, 0, 1.13, 0, g, 6); b.scale.z = 0.75; sph(0.17, o.skin, 0, 1.6, 0, g);
          sph(0.18, o.hat ? o.hatCol : 0x2a1a12, 0, 1.69, -0.02, g, 1, 0.75, 1); [-1, 1].forEach(function (e) { box(0.11, 0.56, 0.11, o.top, e * (up ? 0.32 : 0.28), up ? 1.56 : 1.08, up ? 0.08 : 0, g).rotation.z = up ? -e * 0.25 : e * 0.08; });
        }); [hi, lo].forEach(function (g) { bake(g); mergeVC(g); row.add(g); }); lo.visible = false;      // the second copy, without faces and badges, is for far away
        row.userData.bob = q; row.userData.lod = 1; parent.add(row); }
    }
    /* the club flag: a simple drawn crest (a gold-ringed disc with a bird and the club name), hung on poles and from the stand wall */
    var CREST = new T.MeshLambertMaterial({ map: arTex(256, 170, function (g, w, h) {
      var nm = AHLY ? 'الأهلي' : 'الزمالك', bg = AHLY ? '#c8101f' : '#f7f7f7', fg = AHLY ? '#ffffff' : '#c8101f';
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
      g.beginPath(); g.arc(w / 2, 66, 46, 0, 7); g.fillStyle = AHLY ? '#ffffff' : '#c8101f'; g.fill(); g.lineWidth = 6; g.strokeStyle = AHLY ? '#e8b923' : '#1d3b8a'; g.stroke();
      g.fillStyle = AHLY ? '#c8101f' : '#ffffff';
      g.beginPath(); g.moveTo(w / 2, 36); g.lineTo(w / 2 + 34, 60); g.lineTo(w / 2 + 12, 58); g.lineTo(w / 2 + 20, 88); g.lineTo(w / 2, 76); g.lineTo(w / 2 - 20, 88); g.lineTo(w / 2 - 12, 58); g.lineTo(w / 2 - 34, 60); g.closePath(); g.fill();   // spread-wing bird
      g.beginPath(); g.arc(w / 2, 46, 8, 0, 7); g.fill();
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; fitText(g, nm, w - 40, 38, '900'); g.fillText(nm, w / 2, 140); }), side: T.DoubleSide });
    var CREST_W = clothM(CREST.clone(), 0.2);
    function crestFlag(p, x, y, z, w, ry, wave) { var m = new T.Mesh(new T.PlaneGeometry(w, w * 0.66, wave ? 10 : 1, 1), wave ? CREST_W : CREST); m.position.set(x, y, z); m.rotation.y = ry; p.add(m); return m; }
    function clothM(m, amp) { m.side = T.DoubleSide; m.userData.keep = true; m.customProgramCacheKey = function () { return 'cloth' + amp; }; m.onBeforeCompile = function (k) { k.uniforms.uT = Flora.time; k.vertexShader = 'uniform float uT;\n' + k.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * sin(uT * 7.0 - uv.x * 7.5 + position.z * 1.7) * uv.x * ' + amp.toFixed(2) + ';'); }; return m; }
    var CL = {}, flagG = new T.PlaneGeometry(1.05, 0.62, 7, 1);
    function flag(p, x, z, col, h) {                                 // cloth ripples in the wind (fixed edge at the pole)
      cyl(0.03, 0.03, h, 0xc9ced6, x, h / 2, z, p, 5); var m = new T.Mesh(flagG, CL[col] || (CL[col] = clothM(new T.MeshLambertMaterial({ color: col }), 0.16)));
      m.rotation.y = -Math.PI / 2; m.position.set(x, h - 0.33, z + 0.54); p.add(m);
    }
    /* --- stand: the stadium's outer wall --- */
    var stand = new T.Group(), cream = lam(0xe8dfc8), crestSide = [];
    var HB = SEG / 2 + 0.02, SAND = 0xd2c4a0, GLS = 0x24384e, FRM = 0xfaf4e2;
    box(9, 13, SEG + 0.04, cream, s * (FC + 6.5), 6.5, 0, stand);
    function band(y, h, col, out) { box(9 + out * 2, h, SEG + 0.04 + out * 2, col, s * (FC + 6.5), y, 0, stand); }
    band(0.55, 1.1, SAND, 0.06); band(5.35, 0.22, SAND, 0.09); band(9.35, 0.3, FRM, 0.12); band(13.1, 0.5, 0x8f2a2a, 0.3); band(12.76, 0.18, FRM, 0.18);
    function arch(put, u, y, w, h) {                                  // framed arched window with glass, bars and a sill
      put(0.05, h + 0.16, w + 0.34, FRM, u, y + 0.05, 0.03); put.disc((w + 0.34) / 2, FRM, u, y + h / 2 + 0.1, 0.03); put(0.05, h, w, GLS, u, y, 0.07); put.disc(w / 2, GLS, u, y + h / 2, 0.07);
      put(0.05, h + w * 0.42, 0.06, FRM, u, y + w * 0.2, 0.1); put(0.05, 0.06, w, FRM, u, y + h / 2 - 0.1, 0.1); put(0.2, 0.12, w + 0.5, SAND, u, y - h / 2 - 0.1, 0.12);
    }
    function road(t, h, w, c, u, y, o) { box(t, h, w, c, s * (FC + 2 - o), y, u, stand); }                       // on the road front
    function face(rd, c, x, y, z, ry) { var m = new T.Mesh(new T.CircleGeometry(rd, 18), mat(c)); m.position.set(x, y, z); m.rotation.y = ry; stand.add(m); }
    road.disc = function (rd, c, u, y, o) { face(rd, c, s * (FC + 1.974 - o), y, u, -s * Math.PI / 2); };
    [-6.4, -3.7, 3.7, 6.4].forEach(function (u) { arch(road, u, 3.1, 1.3, 1.9); }); [-6.4, -3.2, 0, 3.2, 6.4].forEach(function (u) { arch(road, u, 7.0, 1.3, 1.7); });
    [-7.75, -5.05, -2.45, 2.45, 5.05, 7.75].forEach(function (u) { road(0.16, 11.6, 0.42, 0xf1e9d2, u, 6.9, 0.08); });   // pilasters
    [1].forEach(function (e) {                                                                                       // the side wall that faces the runner, finished like the front (nobody ever sees the other one)
      function side(t, h, w, c, u, y, o) { box(w, h, t, c, s * (FC + 6.5 + u), y, e * (HB + o), stand); }
      side.disc = function (rd, c, u, y, o) { face(rd, c, s * (FC + 6.5 + u), y, e * (HB + o + 0.026), 0); };
      [-2.8, 0, 2.8].forEach(function (u) { arch(side, u, 3.1, 1.3, 1.9); arch(side, u, 7.0, 1.3, 1.7); }); [-4.25, -1.4, 1.4, 4.25].forEach(function (u) { side(0.16, 11.6, 0.42, 0xf1e9d2, u, 6.9, 0.08); });
      for (var k = 0; k < 4; k++) side(0.08, 1.0, 2.2, k % 2 ? ALT : SHIRT, -3.3 + k * 2.2, 10.7, 0.1);
      var cr = new T.Mesh(new T.PlaneGeometry(3.4, 2.2), CREST); cr.position.set(s * (FC + 6.5), 11.0, e * (HB + 0.2)); cr.rotation.y = e > 0 ? 0 : Math.PI; crestSide.push(cr);
    });
    [-6, 6].forEach(function (z) { cyl(0.14, 0.2, 7, 0x9aa3ae, s * (FC + 8.5), 16.6, z, stand, 8); box(0.3, 1.7, 3.0, 0x6d7884, s * (FC + 8.4), 20.4, z, stand); for (var l = 0; l < 8; l++) sph(0.26, 0xfff6d8, s * (FC + 8.2), 20.0 + (l >> 2) * 0.75, z - 1.05 + (l % 4) * 0.7, stand, 0.4, 1, 1); });   // floodlights
    for (var bs = 0; bs < 8; bs++) box(0.12, 1.0, 2.02, bs % 2 ? ALT : SHIRT, s * (FC + 1.9), 10.4, -7 + bs * 2, stand);
    box(0.14, 3.8, 4.2, 0x6a4326, s * (FC + 1.93), 1.9, 0, stand); box(0.2, 0.34, 4.9, 0xd4a437, s * (FC + 1.86), 3.95, 0, stand);   // main gate: carved wooden leaves, gold lintel and studs
    for (var gd = 0; gd < 4; gd++) { box(0.06, 3.3, 0.86, 0x7f5430, s * (FC + 1.84), 1.8, -1.56 + gd * 1.04, stand); for (var gs = 0; gs < 4; gs++) sph(0.07, 0xe8c258, s * (FC + 1.8), 0.7 + gs * 0.75, -1.56 + gd * 1.04, stand, 0.6, 1, 1); }
    for (var fp = 0; fp < 4; fp++) flag(stand, s * (FC + 1.6), -6 + fp * 4, fp % 2 ? ALT : SHIRT, 3.6);
    scarfUp(stand, s * (FC + 1.0), -3.2, OUT); scarfUp(stand, s * (FC + 1.4), 3.4, OUT); flare(stand, s * (FC + 0.9), 0.2);
    bake(stand); mergeVC(stand); crestSide.forEach(function (c) { stand.add(c); });
    crowdRows(stand, 3, function (row, q) { for (var sf = q; sf < 16; sf += 3) fan(row, s * (FC + 0.5 + Math.random() * 1.6), -7.2 + sf * 0.95 + Math.random() * 0.4, TOWARD + (Math.random() - 0.5) * 0.9, null); });
    var sgn = new T.Mesh(new T.PlaneGeometry(9, 1.5), new T.MeshLambertMaterial({ map: arTex(640, 106, function (g, w, h) {
      g.fillStyle = '#1d6b3f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c258'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#fff6dc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; fitText(g, 'استاد القاهرة الدولي', w - 70, 64, '900'); g.fillText('استاد القاهرة الدولي', w / 2, h / 2 + 3); }) }));
    sgn.position.set(s * (FC + 1.88), 11.9, 0); sgn.rotation.y = -s * Math.PI / 2; stand.add(sgn);
    crestFlag(stand, s * (FC + 1.88), 8.0, -4.6, 3.6, -s * Math.PI / 2); crestFlag(stand, s * (FC + 1.88), 8.0, 4.6, 3.6, -s * Math.PI / 2);   // two big club flags on the wall
    /* --- side pitch: turf with lines, goals, fence, two teams, a ball and spectators --- */
    var pitch = new T.Group();
    if (!PITCH_MAT) PITCH_MAT = new T.MeshLambertMaterial({ map: canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#4f9a3a'; g.fillRect(0, 0, w, h); for (var i = 0; i < w; i += 32) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, i, w, 16); }
      g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); g.beginPath(); g.moveTo(8, h / 2); g.lineTo(w - 8, h / 2); g.stroke();
      g.beginPath(); g.arc(w / 2, h / 2, 30, 0, 7); g.stroke(); g.strokeRect(w / 2 - 52, 8, 104, 40); g.strokeRect(w / 2 - 52, h - 48, 104, 40); }) });
    var pm = new T.Mesh(new T.PlaneGeometry(15, 15), PITCH_MAT); pm.rotation.x = -Math.PI / 2; pm.position.set(s * (FC + 9.8), 0.03, 0); pitch.add(pm);
    var PX = FC + 9.8;
    for (var gz = -1; gz <= 1; gz += 2) { box(0.1, 2.0, 0.1, WH, s * (PX - 1.8), 1.0, gz * 7.3, pitch); box(0.1, 2.0, 0.1, WH, s * (PX + 1.8), 1.0, gz * 7.3, pitch); box(3.7, 0.1, 0.1, WH, s * PX, 2.0, gz * 7.3, pitch); box(3.6, 1.9, 0.04, 0xe8e8e8, s * PX, 1.0, gz * 7.7, pitch); }
    for (var fq = 0; fq < 5; fq++) cyl(0.05, 0.05, 1.9, 0x8a9099, s * (FC + 1.4), 0.95, -7 + fq * 3.5, pitch, 5);
    box(0.05, 0.06, SEG, 0x8a9099, s * (FC + 1.4), 1.9, 0, pitch); box(0.03, 0.03, SEG, 0x8a9099, s * (FC + 1.4), 1.2, 0, pitch); box(0.03, 0.03, SEG, 0x8a9099, s * (FC + 1.4), 0.5, 0, pitch);
    var TA = [[-3, -3.5], [2, -4.5], [-1, -1.2], [3.5, -0.4], [-4, 1.6], [0.5, 3.2]], TB = [[3, -2.8], [-2.5, -0.6], [1.5, 0.9], [-3.8, 3.4], [4, 4.2], [-0.5, 5.8]];
    /* the far tribune: stepped rows full of supporters, a roof and a club banner */
    var TX = FC + 18.1, trib = [new T.Group(), new T.Group(), new T.Group()], tribLo = [new T.Group(), new T.Group(), new T.Group()];
    for (var st = 0; st < 6; st++) box(0.9, 0.9 + st * 0.62, SEG - 0.3, st % 2 ? 0xd9d3c4 : 0xe6e0d0, s * (TX + st * 0.9), (0.9 + st * 0.62) / 2, 0, pitch);
    for (var bn2 = 0; bn2 < 8; bn2++) box(0.08, 0.8, 1.96, bn2 % 2 ? ALT : SHIRT, s * (TX - 0.5), 0.45, -6.85 + bn2 * 1.96, pitch);
    box(6.4, 0.22, SEG - 0.2, 0x8f2a2a, s * (TX + 2.7), 7.7, 0, pitch); box(0.2, 0.6, SEG - 0.2, ALT, s * (TX - 0.45), 7.6, 0, pitch); box(0.3, 7.6, SEG - 0.2, 0xcfc5ae, s * (TX + 5.2), 3.8, 0, pitch);
    for (var cl = -1; cl <= 1; cl++) cyl(0.1, 0.1, 7.2, 0x9aa3ae, s * (TX - 0.3), 4.0, cl * 7.2, pitch, 6);
    for (var rw = 0; rw < 6; rw++) for (var sc2 = 0; sc2 < 21; sc2++) {
      if (Math.random() < 0.07) continue; var bx = s * (TX + rw * 0.9), by = 0.9 + rw * 0.62, bz = -7.3 + sc2 * 0.73 + rnd(-0.1, 0.1), r3 = Math.random(), cc = r3 < 0.62 ? SHIRT : r3 < 0.85 ? ALT : r3 < 0.93 ? 0x23262d : 0x3a6fb0, sk = pick(EV_SKIN), tg3 = trib[(sc2 + rw) % 3], arm = Math.random();
      function lo(geo, c, x, y, z, rx) { var m = new T.Mesh(geo, mat(c)); m.position.set(x, y, z); if (rx) m.rotation.x = rx; tg3.add(m); }
      [[boxG(0.36, 0.62, 0.3), cc, 0.42, 0], [boxG(0.25, 0.25, 0.25), sk, 0.86, 0], [boxG(0.27, 0.12, 0.27), 0x2a1a12, 1.0, 0.03]].forEach(function (q) { var m = new T.Mesh(q[0], mat(q[1])); m.position.set(bx + s * q[3], by + q[2], bz); tribLo[(sc2 + rw) % 3].add(m); });      // the same supporter from far away: a few pixels tall
      if (arm < 0.6) [-0.26, 0.26].forEach(function (e) { var m = new T.Mesh(boxG(0.08, 0.46, 0.08), mat(cc)); m.position.set(bx, by + 0.95, bz + e); tribLo[(sc2 + rw) % 3].add(m); });
      lo(cylG(0.17, 0.2, 0.62, 6), cc, bx, by + 0.42, bz); lo(sphG(0.145, 7, 5), sk, bx, by + 0.88, bz); lo(sphG(0.15, 7, 4), Math.random() < 0.3 ? ALT : 0x2a1a12, bx + s * 0.03, by + 0.94, bz);
      if (arm < 0.6) { lo(boxG(0.08, 0.46, 0.08), cc, bx, by + 0.95, bz - 0.26, -0.35); lo(boxG(0.08, 0.46, 0.08), cc, bx, by + 0.95, bz + 0.26, 0.35); } else if (arm < 0.75) lo(boxG(0.05, 0.2, 0.7), rw % 2 ? SHIRT : ALT, bx - s * 0.12, by + 1.25, bz);
    }
    /* both teams really play: legs and arms swing, each player runs his own loop and looks where he goes, and the ball is chased (all in one draw call) */
    var squad = [];
    function player(q, top, legs, i, keeper) {
      var g = new T.Group(), sk = pick(EV_SKIN), hr = pick([0x17100c, 0x2a1a12, 0x3a2a1c]);
      function lb(geo, c, x, y, z, l, pv) { var m = new T.Mesh(geo, mat(c)); m.position.set(x, y, z); m.userData.l = l || 0; m.userData.p = pv || 0; g.add(m); return m; }
      lb(capG(0.19, 0.34), top, 0, 1.12, 0).scale.set(1.1, 1, 0.78); lb(boxG(0.14, 0.2, 0.02), top === WH ? 0x2a4a9a : WH, 0, 1.18, -0.16); lb(cylG(0.2, 0.23, 0.24, 8), legs, 0, 0.84, 0);
      lb(sphG(0.17, 10, 8), sk, 0, 1.62, 0); lb(sphG(0.18, 9, 6), hr, 0, 1.68, -0.035); lb(cylG(0.07, 0.08, 0.14, 6), sk, 0, 1.45, 0);
      [-1, 1].forEach(function (e) { lb(capG(0.085, 0.2), legs, e * 0.1, 0.7, 0, e, 0.84); lb(capG(0.065, 0.2), sk, e * 0.1, 0.48, 0, e, 0.84); lb(capG(0.07, 0.22), top, e * 0.1, 0.24, 0, e, 0.84); lb(boxG(0.12, 0.08, 0.24), 0x1b1b1f, e * 0.1, 0.05, 0.04, e, 0.84);
        lb(capG(0.065, 0.16), top, e * 0.26, 1.22, 0, -e * 0.8, 1.32); lb(capG(0.052, 0.24), keeper ? top : sk, e * 0.27, 0.99, 0.03, -e * 0.8, 1.32); });
      squad.push({ g: g, h: [s * (PX + q[0]), 0.03, q[1]], r: keeper ? [1.1, 0.25, i, 0.9] : [rnd(0.7, 1.5), rnd(0.8, 1.6), i * 1.9, rnd(0.9, 1.35) * (i % 2 ? 1 : -1)] });
    }
    TA.forEach(function (q, i) { player(q, RED, WH, i); }); TB.forEach(function (q, i) { player(q, WH, 0x2a4a9a, i + 6); });
    player([0, -6.6], 0xf2c14e, 0x1c1c20, 0, true); player([0, 6.7], 0x2e9a5a, 0x1c1c20, 2, true);
    player([0, 0], RED, WH, 0); squad[squad.length - 1].r = [2.7, 3.2, 0, 0.95];                             // the one on the ball
    (function () { var g = new T.Group(), b = new T.Mesh(sphG(0.17, 12, 9), mat(0xffffff)); b.position.y = 0.17; g.add(b); for (var k = 0; k < 5; k++) { var d = new T.Mesh(sphG(0.06, 5, 4), mat(0x222222)); d.position.set(Math.cos(k * 1.256) * 0.13, 0.22, Math.sin(k * 1.256) * 0.13); g.add(d); } squad.push({ g: g, h: [s * PX, 0.03, 0], r: [2.7, 3.2, 0.24, 0.95], ball: 1 }); })();
    var sqB = new T.Box3(), sqS = new T.Vector3(), sqC = new T.Vector3(), squadLo = squadMesh(squad.map(function (q) {            // the same match in plain blocks, for far away
      var g = new T.Group(); q.g.children.forEach(function (m) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); sqB.copy(m.geometry.boundingBox); sqB.getSize(sqS); sqB.getCenter(sqC); if (sqS.y < 0.13 && q.g.children.length > 8) return; var b = new T.Mesh(boxG(sqS.x * 0.9, sqS.y, sqS.z * 0.9), m.material); b.position.copy(m.position); b.scale.copy(m.scale); b.userData = m.userData; g.add(b); });
      return { g: g, h: q.h, r: q.r }; }));
    var squads = new T.Group(); squads.userData.bob = 0; squads.userData.lod = 2; squads.add(squadMesh(squad), squadLo); squadLo.visible = false;
    bake(pitch); mergeVC(pitch); pitch.add(squads);
    trib.forEach(function (g, q) { var row = new T.Group(); [g, tribLo[q]].forEach(function (h) { mergeVC(mergeByMaterial(h)); row.add(h); }); tribLo[q].visible = false; row.userData.bob = q; row.userData.lod = 1; pitch.add(row); });
    crowdRows(pitch, 3, function (row, q) { for (var sp = q; sp < 12; sp += 3) fan(row, s * (FC + 0.5 + Math.random() * 1.2), -6.8 + sp * 1.2 + Math.random() * 0.4, OUT + (Math.random() - 0.5) * 0.6, null); });
    /* --- fans outside: a big crowd with flags, balloons and a banner --- */
    var fans = new T.Group();
    for (var fl = 0; fl < 9; fl++) flag(fans, s * (FC + 1.5 + Math.random() * 6), -6.8 + fl * 1.7, fl % 2 ? ALT : SHIRT, 2.4 + Math.random() * 0.9);
    for (var su = 0; su < 4; su++) scarfUp(fans, s * (FC + 1.5 + Math.random() * 5.5), -6 + su * 3.6 + Math.random(), OUT);
    flare(fans, s * (FC + 2.5), -5.2); flare(fans, s * (FC + 4.8), 2.8);
    box(0.06, 1.1, 2.6, 0xe8c258, s * (FC + 3.2), 2.2, 6.0, fans); box(0.07, 0.8, 2.2, SHIRT, s * (FC + 3.2), 2.2, 6.0, fans);   // hand-held banner
    for (var bl = 0; bl < 3; bl++) { var bx2 = s * (FC + 2 + bl * 2.6), bz2 = -4 + bl * 4; for (var bb = 0; bb < 5; bb++) sph(0.2, [SHIRT, ALT, SHIRT, ALT, 0xf2c14e][bb], bx2 + (bb - 2) * 0.12, 2.9 + (bb % 2) * 0.25, bz2, fans); cyl(0.01, 0.01, 1.8, 0xdddddd, bx2, 1.9, bz2, fans, 3); }
    cyl(0.04, 0.04, 3.4, 0x666b73, s * (FC + 1.0), 1.7, -3.2, fans, 6); cyl(0.04, 0.04, 3.4, 0x666b73, s * (FC + 1.0), 1.7, 3.2, fans, 6);
    bake(fans); mergeVC(fans);
    crowdRows(fans, 3, function (row, q) { for (var fn2 = 0; fn2 < 15; fn2++) fan(row, s * (FC + 0.7 + Math.random() * 7.5), -7 + Math.random() * 14, Math.random() < 0.7 ? TOWARD + (Math.random() - 0.5) * 1.2 : Math.random() * 6.28, null); });
    [[-4.5, 3.0], [4.8, 4.8], [0.5, 6.4]].forEach(function (q) {
      var px = s * (FC + 1.6 + (q[0] > 0 ? 1.2 : 0)); cyl(0.04, 0.04, 5.0, 0xc9ced6, px, 2.5, q[0], fans, 6);
      crestFlag(fans, px, 4.3, q[0] + s * q[1] * 0.275, q[1] * 0.55, -s * Math.PI / 2, true);
    });
    var bnTxt = AHLY ? 'الأهلي' : 'الزمالك';
    var bn = new T.Mesh(new T.PlaneGeometry(6.2, 1.1), new T.MeshLambertMaterial({ map: arTex(512, 90, function (g, w, h) {
      g.fillStyle = AHLY ? '#d62839' : '#f6f6f6'; g.fillRect(0, 0, w, h); g.strokeStyle = AHLY ? '#ffffff' : '#d62839'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = AHLY ? '#ffffff' : '#d62839'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; fitText(g, bnTxt, w - 60, 62, '900'); g.fillText(bnTxt, w / 2, h / 2 + 3); }), side: T.DoubleSide }));
    bn.position.set(s * (FC + 1.0), 3.0, 0); bn.rotation.y = -s * Math.PI / 2; fans.add(bn);
    return { stand: stand, pitch: pitch, fans: fans };
  }

  /* Railway Road stage: a station platform with a shelter, benches and waiting passengers, and a long passenger train that thunders along the track beside the road */
  function buildPlatform(s) {
    var g = new T.Group(), FC = ROAD_W / 2 + 2.5, PX = FC + 3.3, TRK = s * Math.PI / 2;
    box(2.4, 0.6, SEG + 0.04, 0xcfc7b4, s * PX, 0.3, 0, g); box(0.14, 0.02, SEG + 0.04, 0xf2c14e, s * (PX + 1.05), 0.61, 0, g);
    for (var pz = -6; pz <= 6; pz += 6) cyl(0.07, 0.07, 3.0, 0x666b73, s * (PX - 0.6), 2.1, pz, g, 6);
    box(2.9, 0.12, SEG - 0.5, 0x2a7a5a, s * PX, 3.62, 0, g); box(2.9, 0.06, SEG - 0.5, 0xf4f4f4, s * PX, 3.54, 0, g);
    box(0.5, 0.1, 1.8, 0x7a5a3a, s * (PX - 0.55), 0.95, -3.4, g); box(0.5, 0.1, 1.8, 0x7a5a3a, s * (PX - 0.55), 0.95, 3.2, g);
    box(0.08, 0.5, 1.8, 0x7a5a3a, s * (PX - 0.8), 1.2, -3.4, g); box(0.08, 0.5, 1.8, 0x7a5a3a, s * (PX - 0.8), 1.2, 3.2, g);
    var kinds = [['stand', 0x3a7bd5], ['phone', 0xd62839], ['stand', 0xf4a261], ['fold', 0x2a9d8f], ['stand', 0x6d597a]];
    kinds.forEach(function (k, i) { figure(g, s * (PX + 0.3 + (i % 2) * 0.35), -6 + i * 2.7, TRK + (Math.random() - 0.5) * 0.7, { top: k[1], legs: 0x2f3e66, pose: k[0], y: 0.6, hair: i % 2 ? 0x2a1a12 : 0x5a3a1c }); });
    bake(g); mergeVC(g);
    var nm = new T.Mesh(new T.PlaneGeometry(4.2, 0.85), new T.MeshLambertMaterial({ map: arTex(420, 85, function (c, w, h) {
      c.fillStyle = '#1d3f8f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; fitText(c, 'محطة البلد', w - 50, 56, '900'); c.fillText('محطة البلد', w / 2, h / 2 + 2); }) }));
    nm.position.set(s * (PX - 1.0), 3.05, 0); nm.rotation.y = -s * Math.PI / 2; g.add(nm);
    return g;
  }
  Ent.fanClub = 'ahly';
  Ent.createWorld = function (scene, renderer) {
    var CR = buildCritters(scene), ballGeo = vcMerge([[sphG(0.11, 12, 9), 0xfafafa, new T.Matrix4()], [sphG(0.05, 6, 4), 0x222222, TRS(0, 0.075, 0.045)], [sphG(0.05, 6, 4), 0x222222, TRS(0.07, -0.03, -0.05)], [sphG(0.05, 6, 4), 0x222222, TRS(-0.07, -0.02, -0.05)]]), ballMat = new T.MeshLambertMaterial({ vertexColors: true });
    var maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    var wallBase = PALETTES.map(wallTex);
    // road surface: one texture per kind of street (worn asphalt, dusty, dirt, cobbles, paving stones...), swapped in with the stage
    var ROAD_STYLES = [
      { k: 'asph', base: '#3d414b', cracks: 6, patch: 2, man: 1, edge: '#ffd24a', lane: 0.92 },                                            // 0 village street
      { k: 'asph', base: '#46444a', cracks: 8, patch: 4, man: 1, edge: '#ffd24a', lane: 0.8, dust: '#b99a6a', dustA: 0.5 },              // 1 market: dusty, patched
      { k: 'asph', base: '#3f4348', cracks: 4, patch: 1, man: 0, edge: '#f0f0f0', lane: 0.9, dust: '#d8c38a', dustA: 0.3 },              // 2 Suez canal road: sandy edges
      { k: 'dirt', base: '#8c7650', cracks: 0, patch: 0, man: 0, edge: null, lane: 0.38, dust: '#5f8a34', dustA: 0.55 },                  // 3 fields: farm track
      { k: 'asph', base: '#2e3138', cracks: 1, patch: 0, man: 0, edge: '#f4f4f4', lane: 1.0, fresh: true },                              // 4 stadium: fresh asphalt
      { k: 'asph', base: '#2a2d33', cracks: 0, patch: 0, man: 0, edge: '#ffffff', lane: 1.0, fresh: true, mid: '#ffd24a' },              // 5 airport
      { k: 'asph', base: '#4a4640', cracks: 4, patch: 2, man: 0, edge: '#ffd24a', lane: 0.85, dust: '#d9b87a', dustA: 0.7, drift: true },  // 6 pyramids: sand drifts
      { k: 'cobble', base: '#7a6a58', lane: 0.5 },                                                                                         // 7 khan el-khalili
      { k: 'asph', base: '#4b4f58', cracks: 2, patch: 1, man: 0, edge: '#f4f4f4', lane: 1.0, fresh: true },                              // 8 nile corniche
      { k: 'asph', base: '#403f3c', cracks: 7, patch: 3, man: 1, edge: '#ffd24a', lane: 0.8, dust: '#8a6a4a', dustA: 0.45 },              // 9 railway road
      { k: 'paving', base: '#8c7d66', lane: 0.55 },                                                                                         // 10 qaitbay
      { k: 'asph', base: '#35373e', cracks: 1, patch: 0, man: 0, edge: '#e3b23c', lane: 0.95, fresh: true, gold: true },                 // 11 umm kulthum square
      { k: 'asph', base: '#5b5143', cracks: 4, patch: 1, man: 0, edge: '#f0e2b8', lane: 0.8, dust: '#d9b87a', dustA: 0.7, drift: true },  // 12 luxor
      { k: 'asph', base: '#3a3f4a', cracks: 2, patch: 1, man: 0, edge: '#f4f4f4', lane: 1.0, salt: true },                                // 13 alexandria corniche
      { k: 'asph', base: '#4d4640', cracks: 3, patch: 1, man: 0, edge: '#ffd24a', lane: 0.85, dust: '#d9b87a', dustA: 0.55 }               // 14 aswan: warm dusty asphalt
    ];
    function makeRoadTex(st) {
      return canvasTex(512, 512, function (g, w, h) {
        g.fillStyle = st.base; g.fillRect(0, 0, w, h);
        var i, x, y;
        if (st.k === 'cobble') {
          g.fillStyle = '#4a4036'; g.fillRect(0, 0, w, h);                                // worn stone setts: staggered, chamfered, each with its own tone, lit edge and shaded edge
          for (y = 0; y < h; y += 32) for (x = -((y / 32) % 2) * 20; x < w; x += 40) { var cl = 96 + Math.random() * 42, cw = 36 - Math.random() * 3, ch2 = 28 - Math.random() * 2, cx0 = x + 2 + Math.random() * 1.5, cy0 = y + 2; g.fillStyle = 'rgb(' + (cl * 1.08 | 0) + ',' + (cl * 0.97 | 0) + ',' + (cl * 0.84 | 0) + ')'; g.beginPath(); if (g.roundRect) g.roundRect(cx0, cy0, cw, ch2, 7); else g.rect(cx0, cy0, cw, ch2); g.fill(); g.fillStyle = 'rgba(255,245,225,.16)'; g.fillRect(cx0 + 5, cy0 + 2, cw - 10, 3); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(cx0 + 5, cy0 + ch2 - 5, cw - 10, 4); for (var gq = 0; gq < 5; gq++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.08)'; g.fillRect(cx0 + 4 + Math.random() * (cw - 10), cy0 + 5 + Math.random() * (ch2 - 11), 3, 2); } }
        } else if (st.k === 'paving') {
          for (y = 0; y < h; y += 32) { var off = (y / 32) % 2 ? 24 : 0; for (x = -off; x < w; x += 48) { g.fillStyle = pick(['#97886f', '#85765f', '#a09177', '#8f806a']); g.fillRect(x + 1.5, y + 1.5, 45, 29); } }
          g.strokeStyle = 'rgba(40,30,20,.45)'; g.lineWidth = 2; for (y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        } else if (st.k === 'dirt') {
          for (i = 0; i < 6000; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,235,190' : '50,35,15') + ',' + (Math.random() * 0.14).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 4); }
          [w * 0.32, w * 0.68].forEach(function (cx) { var tg = g.createLinearGradient(cx - 40, 0, cx + 40, 0); tg.addColorStop(0, 'rgba(40,28,12,0)'); tg.addColorStop(0.5, 'rgba(40,28,12,.38)'); tg.addColorStop(1, 'rgba(40,28,12,0)'); g.fillStyle = tg; g.fillRect(cx - 40, 0, 80, h); });
          for (i = 0; i < 160; i++) { g.fillStyle = pick(['#b7a27a', '#6f5c3e', '#9c8760']); g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.5, 0, 7); g.fill(); }
        } else {
          for (i = 0; i < 5000; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (Math.random() * (st.fresh ? 0.05 : 0.08)).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
          if (!st.fresh) {
            var lc = [w * (ROAD_W / 2 - LANE) / ROAD_W, w * 0.5, w * (ROAD_W / 2 + LANE) / ROAD_W];
            lc.forEach(function (cx) { [-0.28, 0.28].forEach(function (o) { var tg = g.createLinearGradient(cx + o * LANE / ROAD_W * w - 22, 0, cx + o * LANE / ROAD_W * w + 22, 0); tg.addColorStop(0, 'rgba(0,0,0,0)'); tg.addColorStop(0.5, 'rgba(0,0,0,.16)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = tg; g.fillRect(cx + o * LANE / ROAD_W * w - 22, 0, 44, h); }); });
          }
          g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; for (var c = 0; c < (st.cracks || 0); c++) { var cx0 = Math.random() * w, cy0 = Math.random() * h; g.beginPath(); g.moveTo(cx0, cy0); for (var s2 = 0; s2 < 5; s2++) { cx0 += (Math.random() - 0.4) * 24; cy0 += Math.random() * 20; g.lineTo(cx0, cy0); } g.stroke(); }
          for (i = 0; i < (st.patch || 0); i++) { var pcx = 60 + Math.random() * (w - 180), pcy = Math.random() * (h - 60), pcw = 50 + Math.random() * 60, pch = 26 + Math.random() * 26; g.fillStyle = 'rgba(20,22,28,.16)'; g.beginPath(); g.roundRect ? g.roundRect(pcx, pcy, pcw, pch, 7) : g.rect(pcx, pcy, pcw, pch); g.fill(); g.strokeStyle = 'rgba(10,12,16,.3)'; g.lineWidth = 2; g.stroke(); }
          if (st.man) { g.fillStyle = '#2b2e36'; g.beginPath(); g.arc(w * 0.62, h * 0.82, 17, 0, 7); g.fill(); g.strokeStyle = '#555a66'; g.lineWidth = 3; g.stroke(); }
          if (st.salt) { for (i = 0; i < 900; i++) { g.fillStyle = 'rgba(225,235,245,' + (0.05 + Math.random() * 0.14).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 5); } }
        }
        if (st.dust) {                                                     // sand / moss / grass blown in from both edges
          [0, 1].forEach(function (sd) {
            var ex = sd ? w : 0, dir = sd ? -1 : 1, dg = g.createLinearGradient(ex, 0, ex + dir * 120, 0); dg.addColorStop(0, st.dust); dg.addColorStop(1, 'rgba(0,0,0,0)');
            g.globalAlpha = st.dustA; g.fillStyle = dg; g.fillRect(sd ? w - 120 : 0, 0, 120, h); g.globalAlpha = 1;
            if (st.drift) for (var d = 0; d < 420; d++) { g.fillStyle = st.dust; g.globalAlpha = 0.1 + Math.random() * 0.2; g.fillRect(ex + dir * Math.pow(Math.random(), 2) * 210, Math.random() * h, 1 + Math.random() * 2, 6 + Math.random() * 26); g.globalAlpha = 1; }
          });
        }
        var x1 = (ROAD_W / 2 - LANE / 2) / ROAD_W * w, x2 = (ROAD_W / 2 + LANE / 2) / ROAD_W * w;
        g.fillStyle = '#f4f4f4'; g.globalAlpha = st.lane; g.fillRect(x1 - 4, 0, 8, h * 0.5); g.fillRect(x2 - 4, 0, 8, h * 0.5); g.globalAlpha = 1;
        if (st.mid) { g.fillStyle = st.mid; g.fillRect(w * 0.5 - 3, 0, 6, h * 0.5); }
        if (st.edge) {
          g.fillStyle = st.edge; g.fillRect(6, 0, 8, h); g.fillRect(w - 14, 0, 8, h);
          g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(14, 0, 4, h); g.fillRect(w - 18, 0, 4, h);
          if (st.gold) { g.fillStyle = 'rgba(227,178,60,.8)'; g.fillRect(22, 0, 3, h); g.fillRect(w - 25, 0, 3, h); }
        }
      });
    }
    var roadTexes = ROAD_STYLES.map(function () { return null; });
    function roadTexFor(i) {
      if (!roadTexes[i]) { var t = makeRoadTex(ROAD_STYLES[i]); t.wrapS = T.ClampToEdgeWrapping; t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; t.repeat.set(1, 220 / 8); t.offset.y = roadTex ? roadTex.offset.y : 0; roadTexes[i] = t; }
      return roadTexes[i];
    }
    var roadTex = null;
    roadTex = roadTexFor(0);
    var roadLen = 220, tile = 8;
    var road = new T.Mesh(new T.PlaneGeometry(ROAD_W, roadLen, 1, roadLen), new T.MeshStandardMaterial({ map: roadTex, roughness: 0.95, metalness: 0 }));   // 1 m rows: the road can rise onto a bridge or dip into a tunnel
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -roadLen / 2 + 30); road.frustumCulled = false; scene.add(road);
    var roadBent = false;
    function setRoadStyle(i) { var t = roadTexFor(Math.min(i, ROAD_STYLES.length - 1)); if (t !== roadTex) { roadTex = t; road.material.map = t; road.material.needsUpdate = true; } }

    /* sidewalk surfaces (u = 0 is the kerb side): small pavers with a yellow tactile strip, big flagstones, or a packed-earth footpath */
    function makePadTex(kind) {
      return canvasTex(256, 256, function (g, w, h) {
        var i, x, y;
        g.fillStyle = kind === 'dirt' ? '#cfc2a2' : '#c9c1b2'; g.fillRect(0, 0, w, h);
        if (kind === 'dirt') {
          for (i = 0; i < 3500; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,240,200' : '70,50,25') + ',' + (Math.random() * 0.16).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 3); }
          var wg = g.createLinearGradient(60, 0, 190, 0); wg.addColorStop(0, 'rgba(70,50,25,0)'); wg.addColorStop(0.5, 'rgba(70,50,25,.28)'); wg.addColorStop(1, 'rgba(70,50,25,0)'); g.fillStyle = wg; g.fillRect(60, 0, 130, h);   // worn walking line
          for (i = 0; i < 90; i++) { g.fillStyle = pick(['#a99a78', '#8d7d5c', '#e2d6b4']); g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.2, 0, 7); g.fill(); }
          for (i = 0; i < 14; i++) { var tx = 200 + Math.random() * 50, ty = Math.random() * h; g.strokeStyle = pick(['#5f8a34', '#7aa244', '#4a7a2a']); g.lineWidth = 1.5; for (var q = 0; q < 4; q++) { g.beginPath(); g.moveTo(tx + q * 2, ty); g.lineTo(tx + q * 3 - 4, ty - 8 - Math.random() * 6); g.stroke(); } }
        } else {
          var cols = kind === 'flag' ? 4 : 8, rows = kind === 'flag' ? 5 : 10, cw = w / cols, rh = h / rows;
          for (var r = 0; r < rows; r++) for (var c = 0; c < cols + 1; c++) {
            x = c * cw - (r % 2 ? cw / 2 : 0); y = r * rh;
            var v = Math.floor(Math.random() * 3);
            g.fillStyle = ['#d3cbbb', '#c5bdad', '#dad3c4'][v]; g.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
            g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 2, y + 2, cw - 5, 2); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(x + 2, y + rh - 4, cw - 5, 2);
            if (Math.random() < 0.18) { g.fillStyle = 'rgba(60,45,30,' + (0.05 + Math.random() * 0.1).toFixed(3) + ')'; g.beginPath(); g.ellipse(x + cw / 2, y + rh / 2, cw * 0.35, rh * 0.3, 0, 0, 7); g.fill(); }
          }
          g.strokeStyle = 'rgba(70,60,48,.55)'; g.lineWidth = 2; for (r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(0, r * rh); g.lineTo(w, r * rh); g.stroke(); }
          for (i = 0; i < 4; i++) { var kx = Math.random() * w, ky = Math.random() * h; g.strokeStyle = 'rgba(40,30,20,.4)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(kx, ky); g.lineTo(kx + rnd(-10, 10), ky + rnd(6, 16)); g.lineTo(kx + rnd(-14, 14), ky + rnd(16, 30)); g.stroke(); }
          for (i = 0; i < 10; i++) { g.fillStyle = pick(['#6a9a3a', '#7fae48']); g.fillRect(Math.random() * w, Math.floor(Math.random() * rows) * rh, 3, 2); }
          if (kind === 'pave') {                                           // yellow tactile strip along the kerb
            g.fillStyle = '#e9c23f'; g.fillRect(14, 0, 34, h);
            for (y = 6; y < h; y += 16) for (x = 20; x < 46; x += 11) { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.arc(x + 1, y + 1, 3.1, 0, 7); g.fill(); g.fillStyle = '#f7dc6c'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
          }
        }
        var kg = g.createLinearGradient(0, 0, 14, 0); kg.addColorStop(0, 'rgba(0,0,0,.4)'); kg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = kg; g.fillRect(0, 0, 14, h);          // dark gutter shadow under the kerb
        var bg = g.createLinearGradient(w - 36, 0, w, 0); bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = bg; g.fillRect(w - 36, 0, 36, h);   // wall shadow
      });
    }
    var PAD_KINDS = ['pave', 'pave', 'dirt', 'dirt', 'pave', 'pave', 'pave', 'flag', 'pave', 'pave', 'flag', 'flag', 'pave', 'pave', 'pave'], padTexes = {}, padTex = null;
    function padTexFor(k) { if (!padTexes[k]) { var t = makePadTex(k); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; t.repeat.set(1, 220 / 3); padTexes[k] = t; } return padTexes[k]; }
    padTex = padTexFor('pave');
    var padMat = new T.MeshLambertMaterial({ map: padTex });
    function setPadKind(i) { var t = padTexFor(PAD_KINDS[Math.min(i, PAD_KINDS.length - 1)]); if (t !== padTex) { t.offset.y = padTex.offset.y; padTex = t; padMat.map = t; padMat.needsUpdate = true; } }
    var curbMat = lam(0xd9d3c4), curbTopMat = lam(0xf1ece0);
    [-1, 1].forEach(function (s) {
      var pg = new T.PlaneGeometry(2.4, roadLen); if (s < 0) { var uv = pg.attributes.uv; for (var ui = 0; ui < uv.count; ui++) uv.setX(ui, 1 - uv.getX(ui)); }
      var pad = new T.Mesh(pg, padMat); pad.rotation.x = -Math.PI / 2; pad.position.set(s * (ROAD_W / 2 + 1.2), 0.28, -roadLen / 2 + 30); scene.add(pad);
      var curb = new T.Mesh(new T.BoxGeometry(0.2, 0.28, roadLen), curbMat); curb.position.set(s * (ROAD_W / 2 + 0.1), 0.14, -roadLen / 2 + 30); scene.add(curb);
      var ctop = new T.Mesh(new T.PlaneGeometry(0.2, roadLen), curbTopMat); ctop.rotation.x = -Math.PI / 2; ctop.position.set(s * (ROAD_W / 2 + 0.1), 0.2815, -roadLen / 2 + 30); scene.add(ctop);   // pale rounded-looking kerb top
    });
    var groundMat = lam(0x6a6258);
    [-1, 1].forEach(function (s) {                                          // two strips either side of the road (none underneath it, so the road can dip into a tunnel)
      var gw = 100 - ROAD_W / 2, ground = new T.Mesh(new T.PlaneGeometry(gw, roadLen + 40), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.set(s * (ROAD_W / 2 + gw / 2), -0.02, -roadLen / 2 + 30); scene.add(ground);
    });
    [road.geometry.index].concat(Object.values(road.geometry.attributes)).forEach(function (q) { q.keepCopy = true; });      // the road bends to follow the ground of every stage
    var underRoad = new T.Mesh(new T.PlaneGeometry(ROAD_W, roadLen + 40), groundMat); underRoad.rotation.x = -Math.PI / 2; underRoad.position.set(0, -12, -roadLen / 2 + 30); scene.add(underRoad);   // far below: never a hole to the sky

    // buildings & props recycled in segments
    var HEIGHTS = [9, 13, 18], HOUSE_H = [5, 6.5], wallMats = {}, glowMats = [], shopGlow = [];
    HEIGHTS.concat(HOUSE_H).forEach(function (h) {
      wallMats[h] = PALETTES.map(function (c, i) {
        var t = wallBase[i].clone(); t.needsUpdate = true; Ent.allTex.push(t); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; t.repeat.set(1, h / 9);   // small houses: taller storeys
        var et = wallBase[i].userData.em.clone(); et.needsUpdate = true; Ent.allTex.push(et); et.wrapS = et.wrapT = T.RepeatWrapping; et.repeat.copy(t.repeat);
        var wm = new T.MeshLambertMaterial({ map: t, emissiveMap: et, emissive: 0x000000, vertexColors: true }); glowMats.push(wm);
        return wm;
      });
    });
    var awnMats = ['#ff7b29', '#d62839', '#2a9d8f', '#3a7bd5'].map(function (c) { return new T.MeshLambertMaterial({ map: awnTex(c) }); });
    var shopSigns = ['BAKERY', 'FRUIT & VEG', 'CAFE', 'TEA HOUSE', 'SWEETS', 'TAILOR', 'FALAFEL', 'SPICES'];
    var shopMats = PALETTES.map(function (p, i) { var mp = shopTex(p, shopSigns[i % shopSigns.length]), sm2 = new T.MeshLambertMaterial({ map: mp, emissiveMap: mp, emissive: 0x000000 }); shopGlow.push(sm2); return sm2; });
    var trimMats = PALETTES.map(function (p) { return lam(new T.Color(p[1]).getHex()); });
    var tankMat = lam(0x5f8fb3), dishMat = lam(0xf2f2f2), legMat = lam(0x55555c), hutMat = lam(0xd9cdb0);
    // pitched roof prism (base width 1, height 1, ridge along the street) + tile colours, doors, 3D balconies
    var prismG = new T.CylinderGeometry(1, 1, 1, 3, 1); prismG.rotateX(-Math.PI / 2); prismG.translate(0, 0.5, 0); prismG.scale(1 / 1.732, 1 / 1.5, 1); prismG.computeVertexNormals();
    var roofMats = [0xb5523b, 0x9c4a2f, 0x7a5a48, 0xc46a3a, 0x6b6b70].map(function (c) { return new T.MeshLambertMaterial({ color: c, flatShading: true }); });
    var doorMat = lam(0x6b4226), slabMat = lam(0xe9e2d2), railMat = lam(0x2b2b30), plantMat = lam(0x4aa85a), potMat = lam(0xc4572f);
    var FACE = ROAD_W / 2 + 2.5;
    /* ---- village scenery: fields (crops / canal / wheat), palms, rooftop dovecotes and straw, Arabic shop boards and street plaques ---- */
    var curStage = 0, groundTgt = new T.Color(0x6a6258), padTgt = new T.Color(0xffffff);
    function fieldTex(kind) {
      var t = canvasTex(256, 256, function (g, w, h) {
        if (kind === 'crop') {                                      // rows of young crops (clover, maize) with dark soil between, running along the road
          g.fillStyle = '#5a4630'; g.fillRect(0, 0, w, h);
          for (var x = 0; x < w; x += 32) { g.fillStyle = pick(['#4f8f2e', '#5e9e36', '#47862a']); g.fillRect(x + 4, 0, 22, h); for (var k = 0; k < 90; k++) { g.fillStyle = pick(['#6fb846', '#3c7424', '#7cc452']); g.beginPath(); g.arc(x + 6 + Math.random() * 18, Math.random() * h, 2 + Math.random() * 4, 0, 7); g.fill(); } }
        } else if (kind === 'wheat') {                              // ripe wheat, wind-combed, with paler stubble stripes
          g.fillStyle = '#d9b456'; g.fillRect(0, 0, w, h);
          for (var i = 0; i < 1600; i++) { g.strokeStyle = pick(['#f0d37a', '#c49a3e', '#e8c66a', '#b88a36']); g.lineWidth = 1.4; var px = Math.random() * w, py = Math.random() * h; g.beginPath(); g.moveTo(px, py); g.lineTo(px + rnd(-2, 2), py - 7); g.stroke(); }
          for (var sx = 0; sx < w; sx += 64) { g.fillStyle = 'rgba(255,240,200,.18)'; g.fillRect(sx, 0, 10, h); }
        } else if (kind === 'desert') {                             // Giza sand: warm dunes with wind ripples
          g.fillStyle = '#d6b574'; g.fillRect(0, 0, w, h);
          for (var d = 0; d < 1600; d++) { g.fillStyle = pick(['#e2c488', '#caa660', '#dcbc7c', '#c29c58']); g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 1 + Math.random() * 2); }
          for (var rp = 0; rp < h; rp += 24) { g.fillStyle = 'rgba(255,240,200,.10)'; g.fillRect(0, rp, w, 6); }
        } else if (kind === 'sea' || kind === 'corniche') {         // Mediterranean: turquoise with white-capped ripples
          g.fillStyle = '#2d8fae'; g.fillRect(0, 0, w, h);
          for (var sw2 = 0; sw2 < 90; sw2++) { g.strokeStyle = 'rgba(230,250,255,' + (0.14 + Math.random() * 0.3).toFixed(2) + ')'; g.lineWidth = 1.6 + Math.random() * 1.6; var wx = Math.random() * w, wy = Math.random() * h; g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx + 9, wy - 5, wx + 20, wy); g.stroke(); }
          for (var sb = 0; sb < h; sb += 64) { g.fillStyle = 'rgba(20,90,130,.10)'; g.fillRect(0, sb, w, 18); }
        } else if (kind === 'plaza') {                              // stone paving: pale slabs with joints, a darker border band
          g.fillStyle = '#d9cfb4'; g.fillRect(0, 0, w, h);
          for (var py = 0; py < h; py += 32) for (var px = 0; px < w; px += 32) { g.fillStyle = pick(['#e2d9be', '#d3c8a8', '#dcd2b6', '#cfc4a4']); g.fillRect(px + 1, py + 1, 30, 30); }
          g.fillStyle = 'rgba(120,100,60,.25)'; for (var pl = 0; pl < w; pl += 32) { g.fillRect(pl, 0, 1.5, h); g.fillRect(0, pl, w, 1.5); }
        } else if (kind === 'sand') {                               // Luxor: warm orange sand with wind ripples
          g.fillStyle = '#dcb878'; g.fillRect(0, 0, w, h);
          for (var sd2 = 0; sd2 < 1800; sd2++) { g.fillStyle = pick(['#e8c88c', '#cfa862', '#e2c084', '#c89e58']); g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 1 + Math.random() * 2); }
          for (var sr = 0; sr < h; sr += 20) { g.fillStyle = 'rgba(255,235,190,.12)'; g.fillRect(0, sr, w, 5); }
        } else if (kind === 'rail') {                               // railway verge: dusty earth, pebbles, a few tufts of weed
          g.fillStyle = '#8a7f69'; g.fillRect(0, 0, w, h);
          for (var rv = 0; rv < 1800; rv++) { g.fillStyle = pick(['#9a8f78', '#776d5a', '#a39a85', '#7f8a56']); g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
        } else if (kind === 'stadium') {                            // well-kept grass around the stadium, broad mower stripes
          g.fillStyle = '#5f9a3c'; g.fillRect(0, 0, w, h);
          for (var sg = 0; sg < 1800; sg++) { g.fillStyle = pick(['#6aa745', '#58903a', '#74b04c', '#4f8a34']); g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
          for (var sm = 0; sm < w; sm += 64) { g.fillStyle = 'rgba(255,255,230,.12)'; g.fillRect(sm, 0, 32, h); }
        } else if (kind === 'airport') {                            // mown airfield grass, paler mower stripes
          g.fillStyle = '#7e9a4c'; g.fillRect(0, 0, w, h);
          for (var a = 0; a < 1800; a++) { g.fillStyle = pick(['#88a554', '#738f44', '#93ad60', '#a19a62']); g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
          for (var ms = 0; ms < w; ms += 64) { g.fillStyle = 'rgba(255,255,220,.10)'; g.fillRect(ms, 0, 32, h); }
        } else if (kind === 'suez') {                               // sandy canal bank with pale gravel and wind ripples
          g.fillStyle = '#d3b77a'; g.fillRect(0, 0, w, h);
          for (var sz = 0; sz < 2200; sz++) { g.fillStyle = pick(['#e3c98d', '#c8aa68', '#dcc283', '#bfa165', '#efdba6']); g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 1 + Math.random() * 2); }
          for (var sy = 0; sy < w; sy += 48) { g.fillStyle = 'rgba(255,245,215,.12)'; g.fillRect(0, sy, w, 14); }
        } else {                                                    // canal bank: rough grass and mud
          g.fillStyle = '#5f8a3a'; g.fillRect(0, 0, w, h);
          for (var j = 0; j < 2200; j++) { g.fillStyle = pick(['#6f9c44', '#4f7a2e', '#7fae4c', '#6b5a3a']); g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 4); }
        }
      });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; t.repeat.set(kind === 'crop' ? 9 : 5, 4); return t;
    }
    var RR_MAT = new T.MeshLambertMaterial({ map: canvasTex(256, 512, function (g, w, h) {
      g.fillStyle = '#7f7a6e'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 6000; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (Math.random() * 0.14).toFixed(3) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5); }
      var ppm = w / ROAD_W, pz = h / SEG;
      [-1, 0, 1].forEach(function (l) {
        var cx = w / 2 + l * LANE * ppm;
        g.fillStyle = 'rgba(40,36,30,.35)'; g.fillRect(cx - 1.2 * ppm, 0, 2.4 * ppm, h);
        for (var q = 0; q < 25; q++) { var y0 = q * h / 25 + 4; g.fillStyle = q % 3 ? '#4a3a2c' : '#3d2f23'; g.fillRect(cx - 1.0 * ppm, y0, 2.0 * ppm, 0.26 * pz); }
        [-0.72, 0.72].forEach(function (o) { g.fillStyle = '#6d727a'; g.fillRect(cx + o * ppm - 3.5, 0, 7, h); g.fillStyle = '#c3c8d0'; g.fillRect(cx + o * ppm - 1.5, 0, 3, h); });
      });
    }) });
    RR_MAT.polygonOffset = true; RR_MAT.polygonOffsetFactor = -2; RR_MAT.polygonOffsetUnits = -2;
    var RR_GEO = {};
    [-1, 1].forEach(function (sg) { var gg = new T.PlaneGeometry(ROAD_W / 2, SEG), uv = gg.attributes.uv; for (var u = 0; u < uv.count; u++) uv.setX(u, (sg > 0 ? 0.5 : 0) + uv.getX(u) * 0.5); RR_GEO[sg] = gg; });
    var fieldMats = {}; ['crop', 'wheat', 'canal', 'suez', 'airport', 'desert', 'stadium', 'rail', 'sea', 'corniche', 'plaza', 'sand'].forEach(function (k) { fieldMats[k] = new T.MeshLambertMaterial({ map: fieldTex(k) }); });
    Ent.fieldMats = fieldMats;                                       // game.js prepares every one of them behind the loading scene
    ['sea', 'corniche'].forEach(function (k) {                       // living water: rollers coming in, foam on the crests and along the shore, sun glints; deeper blue further out
      var m = fieldMats[k], calm = k === 'corniche'; m.customProgramCacheKey = function () { return 'water' + k; }; m.onBeforeCompile = function (o) {
        o.uniforms.uT = Flora.time; o.uniforms.uG = { value: groundMat.color }; o.vertexShader = 'varying vec2 vS;\n' + o.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vS = vec2(abs((modelMatrix * vec4(position, 1.0)).x) - ' + (FACE + 2.2).toFixed(2) + ', position.y);');
        o.fragmentShader = 'varying vec2 vS; uniform float uT; uniform vec3 uG;\n' + o.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float K = 6.2831853 / ' + SEG.toFixed(1) + ', a = vS.y * K, x = max(vS.x, 0.0);\n' +
          ' vec3 sh = ' + (calm ? 'vec3(0.10, 0.42, 0.45), dp = vec3(0.03, 0.20, 0.32)' : 'vec3(0.10, 0.58, 0.60), dp = vec3(0.02, 0.20, 0.42)') + '; diffuseColor.rgb = mix(diffuseColor.rgb, mix(sh, dp, smoothstep(1.0, 16.0, x)), 0.86);\n' +
          ' float p = x * 1.55 + uT * ' + (calm ? '0.7' : '1.25') + ' + sin(a * 2.0 + uT * 0.4) * 0.8 + sin(a * 5.0 - uT * 0.3) * 0.35; float w = sin(p); diffuseColor.rgb *= 0.9 + 0.16 * w;\n' +
          ' float br = 0.5 + 0.5 * sin(a * 3.0 + floor((p + 1.5708) / 6.2831853) * 2.4); float foam = smoothstep(0.9, 0.985, w) * smoothstep(' + (calm ? '0.72, 0.98' : '0.35, 0.8') + ', br);\n' +
          ' float ed = x - 0.45 - 0.3 * sin(a * 4.0 + uT * 1.1) - 0.25 * sin(uT * 0.9); foam = max(foam, (1.0 - smoothstep(0.0, 0.35, abs(ed))) * ' + (calm ? '0.35' : '0.85') + ');\n' +
          ' float gl = sin(x * 9.0 + sin(a * 7.0) * 2.0 + uT * 2.0) * sin(a * 23.0 + uT * 1.6); foam = max(foam, smoothstep(0.95, 1.0, gl) * (0.5 + 0.5 * sin(a * 6.0 + x * 1.3)) * 0.4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.98, 1.0), foam * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, uG, smoothstep(17.0, 25.5, x));'); };
    });
    var waterTex = canvasTex(128, 128, function (g, w, h) {
      g.fillStyle = '#4a8a88'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 60; i++) { g.strokeStyle = 'rgba(220,245,240,' + (0.12 + Math.random() * 0.2).toFixed(2) + ')'; g.lineWidth = 1.5; var x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 3, x + 14, y); g.stroke(); }
    });
    waterTex.wrapS = waterTex.wrapT = T.RepeatWrapping; waterTex.repeat.set(1.5, 4);
    var waterMat = new T.MeshLambertMaterial({ map: waterTex, emissive: 0x0c2a2a });
    var suezTex = canvasTex(256, 256, function (g, w, h) {            // deep turquoise canal water with ripples and sun glints
      g.fillStyle = '#1f8fa0'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 70; i++) { g.fillStyle = 'rgba(8,70,95,' + (0.1 + Math.random() * 0.15).toFixed(2) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 50, 3 + Math.random() * 4); }
      for (var j = 0; j < 140; j++) { g.strokeStyle = 'rgba(230,252,250,' + (0.18 + Math.random() * 0.3).toFixed(2) + ')'; g.lineWidth = 1.6; var x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 18, y); g.stroke(); }
    });
    suezTex.wrapS = suezTex.wrapT = T.RepeatWrapping; suezTex.repeat.set(2, 5);
    var suezWaterMat = new T.MeshLambertMaterial({ map: suezTex, emissive: 0x0a3a44 });
    var fieldG = new T.PlaneGeometry(26, SEG + 0.04), waterG = new T.PlaneGeometry(5, SEG + 0.04), suezWaterG = new T.PlaneGeometry(15, SEG + 0.04);
    var palmProtos = [0, 1, 2].map(function (i) { return Flora.mesh(Flora.palm(i)); });
    var SAIL_M = new T.MeshLambertMaterial({ color: 0xfdf8ea, side: T.DoubleSide, emissive: 0x3a372e }); SAIL_M.userData.keep = true;
    function makeBoat(s) {                                           // a little wooden felucca moored in the canal, sail furled
      var b = new T.Group(), sh = new T.Shape(); sh.moveTo(0, 1.9); sh.quadraticCurveTo(0.62, 1.0, 0.6, -0.4); sh.quadraticCurveTo(0.56, -1.4, 0.34, -1.6); sh.lineTo(-0.34, -1.6); sh.quadraticCurveTo(-0.56, -1.4, -0.6, -0.4); sh.quadraticCurveTo(-0.62, 1.0, 0, 1.9);
      function slab(k, d, y, c) { var g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 6 }), ix = []; for (var i = 0; i < g.attributes.position.count; i++) ix.push(i); g.setIndex(ix); g.scale(k, k, 1); g.rotateX(-Math.PI / 2); g.scale(1, 1, -1); for (i = 0; i < ix.length; i += 3) { var q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } g.setIndex(ix); g.computeVertexNormals(); var m = new T.Mesh(g, mat(c)); m.position.y = y; b.add(m); }
      slab(0.86, 0.2, 0, 0x5a3418); slab(1, 0.2, 0.18, 0x8a5428); slab(1.05, 0.07, 0.37, 0xf4efe2); slab(0.92, 0.04, 0.42, 0x3f86b8);   // pointed hull: dark keel, planks, white rail, blue deck
      box(0.9, 0.06, 0.24, 0xa8713e, 0, 0.5, -0.7, b); cyl(0.045, 0.06, 2.5, 0x6b4a2a, 0, 1.6, 0.6, b, 7);
      var yd = cyl(0.03, 0.04, 4.5, 0x7a5630, 0, 2.95, 0.12, b, 6); yd.rotation.x = -0.62;                                          // the long slanting yard of a felucca
      var sv = [], si = [], NS = 8; for (var u = 0; u <= NS; u++) for (var v = 0; v <= NS; v++) { var U = u / NS, V = v / NS, y0 = 1.12 + U * 3.6, z0 = 1.42 - U * 2.6, y1 = 1.0, z1 = -1.5; var yy = y0 + (y1 - y0) * V * (1 - 0) , zz = z0 + (z1 - z0) * V; sv.push(s * -0.42 * Math.sin(Math.PI * Math.min(1, V * 1.05)) * Math.sin(Math.PI * (0.15 + U * 0.8)), yy, zz); }
      for (u = 0; u < NS; u++) for (v = 0; v < NS; v++) { var k0 = u * (NS + 1) + v; si.push(k0, k0 + 1, k0 + NS + 1, k0 + 1, k0 + NS + 2, k0 + NS + 1); }
      var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sv, 3)); sg.setIndex(si); sg.computeVertexNormals();
      b.userData.sail = new T.Mesh(sg, SAIL_M); figure(b, 0, -1.0, 0, { top: 0xf4f1e8, legs: 0xe8e2d2, pose: 'stand', hat: 'cap', hatCol: 0xffffff, y: 0.42 }).scale.setScalar(0.62);
      bake(b); mergeVC(b); b.add(b.userData.sail); delete b.userData.sail; return b;
    }
    var SHIP_LEN = SEG - 0.6;
    function hullPrism(W, L, h, col, y, b, grow) {                   // plan-view hull: pointed bow, square stern, extruded up
      var g = grow || 1, sh = new T.Shape();
      sh.moveTo(-W / 2 * g, L / 2); sh.lineTo(W / 2 * g, L / 2); sh.lineTo(W / 2 * g, -L / 2 + 3.6); sh.lineTo(W * 0.2 * g, -L / 2 - 0.8); sh.lineTo(0, -L / 2 - 1.8); sh.lineTo(-W * 0.2 * g, -L / 2 - 0.8); sh.lineTo(-W / 2 * g, -L / 2 + 3.6); sh.closePath();
      var geo = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }); geo.rotateX(Math.PI / 2); geo.translate(0, h + y, 0);
      var hn = geo.attributes.position.count, hi = []; for (var q = 0; q < hn; q++) hi.push(q); geo.setIndex(hi);   // extrude output is non-indexed; the merger wants an index   // shape y -> world -z, extrusion -> up
      var m = new T.Mesh(geo, lam(col)); b.add(m); return m;
    }
    function makeShip(kind, hullCol, deckCol) {                      // a Suez Canal ship seen from the road side, bow towards -z: 'cont' container ship, 'tank' tanker
      var b = new T.Group(), L = SHIP_LEN, W = 5.6, HH = 2.9;
      hullPrism(W, L, HH, hullCol, 0, b); hullPrism(W, L, 0.7, 0xb3262c, 0, b, 1.012);                              // hull with a red boot-top
      box(0.05, 0.22, L - 3, 0xf4f4f4, W / 2 + 0.03, 2.2, 0.6, b); box(0.05, 0.22, L - 3, 0xf4f4f4, -W / 2 - 0.03, 2.2, 0.6, b);   // white stripe along the hull sides
      for (var pi2 = 0; pi2 < 6; pi2++) { box(0.05, 0.16, 0.16, 0xfff1b8, W / 2 + 0.04, 2.55, L / 2 - 0.8 - pi2 * 0.55, b); box(0.05, 0.16, 0.16, 0xfff1b8, -W / 2 - 0.04, 2.55, L / 2 - 0.8 - pi2 * 0.55, b); }   // portholes aft
      var DK = HH + 0.05;
      box(W - 0.15, 0.14, L - 1.0, 0x8c949c, 0, DK, 0.5, b);                                                         // main deck
      for (var sd2 = -1; sd2 <= 1; sd2 += 2) { box(0.06, 0.55, L - 2.8, 0xd6dbe0, sd2 * (W / 2 - 0.1), DK + 0.34, 0.9, b); box(0.07, 0.07, L - 2.8, 0xd6dbe0, sd2 * (W / 2 - 0.1), DK + 0.62, 0.9, b); }   // bulwark rails
      // accommodation block + bridge at the stern
      var AZ = L / 2 - 2.0;
      box(W - 0.5, 1.5, 3.0, 0xf4f4f4, 0, DK + 0.85, AZ, b); box(W - 0.9, 1.3, 2.6, 0xf1f1f1, 0, DK + 2.2, AZ, b); box(W - 0.5, 1.0, 2.0, 0xf6f6f6, 0, DK + 3.35, AZ + 0.2, b);
      box(W + 0.3, 0.22, 1.0, 0xf1f1f1, 0, DK + 3.2, AZ - 0.9, b);                                                    // bridge wing deck
      for (var wl = 0; wl < 3; wl++) for (var wx = -2; wx <= 2; wx++) { box(0.5, 0.3, 0.04, 0x23384f, wx * 0.9, DK + 0.85 + wl * 1.3, AZ - 1.52, b); }
      box(W - 1.0, 0.36, 0.05, 0x1c3248, 0, DK + 3.4, AZ - 0.84, b);                                                  // bridge windscreen
      box(0.22, 0.22, 0.05, 0xd62839, -W / 2 - 0.1, DK + 3.2, AZ - 1.4, b); box(0.22, 0.22, 0.05, 0x2fa86b, W / 2 + 0.1, DK + 3.2, AZ - 1.4, b);   // port / starboard lights
      cyl(0.05, 0.05, 2.4, 0xc9ced6, 0, DK + 5.5, AZ + 0.3, b, 5); box(1.3, 0.06, 0.06, 0xc9ced6, 0, DK + 5.9, AZ + 0.3, b); box(0.5, 0.18, 0.3, 0x9aa3ac, 0, DK + 4.5, AZ + 0.3, b);   // radar mast
      cyl(0.5, 0.62, 1.7, 0xd9762a, 0, DK + 3.2, AZ + 1.5, b, 10); cyl(0.52, 0.52, 0.34, 0x2a2a2e, 0, DK + 4.15, AZ + 1.5, b, 10); cyl(0.51, 0.51, 0.2, 0xffffff, 0, DK + 3.6, AZ + 1.5, b, 10);   // funnel with a white band
      for (var lb = -1; lb <= 1; lb += 2) box(0.7, 0.45, 1.8, 0xff7a1a, lb * (W / 2 - 0.45), DK + 1.9, AZ + 0.3, b);   // lifeboats
      // forecastle: windlass, mast and a jack staff with the red-white-black flag
      cyl(0.18, 0.18, 0.5, 0x555a62, 0, DK + 0.3, -L / 2 + 1.7, b, 8); box(0.9, 0.12, 0.3, 0x555a62, 0, DK + 0.1, -L / 2 + 1.1, b);
      cyl(0.04, 0.04, 2.0, 0xc9ced6, 0, DK + 1.1, -L / 2 + 0.2, b, 5); box(0.04, 0.2, 0.6, 0xce1126, 0, DK + 1.9, -L / 2 + 0.05, b); box(0.04, 0.2, 0.6, 0xffffff, 0, DK + 1.7, -L / 2 + 0.05, b); box(0.04, 0.2, 0.6, 0x111111, 0, DK + 1.5, -L / 2 + 0.05, b);
      if (kind === 'cont') {
        var cc = [0xd62839, 0x2a6bff, 0xf2c14e, 0x2fa86b, 0xe8e8e8, 0xff7a1a, 0x6d597a, 0x0f7b8c];
        for (var ci = 0; ci < 4; ci++) {                              // four bays of containers, each 2 wide, stacked up to 4 high, a gap between bays
          var bz = -L / 2 + 2.4 + ci * 3.0;
          for (var cj = -1; cj <= 1; cj += 2) for (var ck = 0; ck < 2 + ((ci + (cj > 0 ? 1 : 0)) % 3); ck++) {
            var col = cc[(ci * 5 + (cj > 0 ? 3 : 0) + ck * 2) % cc.length];
            box(2.25, 1.06, 2.75, col, cj * 1.18, DK + 0.6 + ck * 1.1, bz, b);
            box(2.28, 0.05, 2.78, 0x2a2a2e, cj * 1.18, DK + 1.15 + ck * 1.1, bz, b);                              // dark frame between tiers
            box(0.04, 0.8, 0.9, 0xffffff, cj * 1.18 + (cj > 0 ? -1.13 : 1.13), DK + 0.6 + ck * 1.1, bz, b);      // white company mark
          }
        }
        for (var gc = 0; gc < 2; gc++) { cyl(0.07, 0.07, 2.2, 0xe8e8e8, 0, DK + 1.3, -L / 2 + 3.9 + gc * 6.0, b, 6); box(0.2, 0.2, 1.5, 0xe8e8e8, 0, DK + 2.4, -L / 2 + 3.9 + gc * 6.0, b); }   // deck cranes
      } else {
        for (var ti = 0; ti < 4; ti++) for (var tj = -1; tj <= 1; tj += 2) { cyl(1.0, 1.0, 0.7, deckCol, tj * 1.3, DK + 0.5, -L / 2 + 2.4 + ti * 2.9, b, 14); cyl(0.4, 0.5, 0.3, 0xcfd3d8, tj * 1.3, DK + 0.95, -L / 2 + 2.4 + ti * 2.9, b, 10); }   // cargo tank domes
        box(0.2, 0.2, L - 3.4, 0x555a62, 0, DK + 0.5, -0.5, b); box(0.9, 0.08, L - 3.4, 0x6b727a, 0, DK + 0.22, -0.5, b);   // central pipe run and catwalk
        for (var pp = 0; pp < 6; pp++) box(2.6, 0.1, 0.1, 0xc4202e, 0, DK + 0.64, -L / 2 + 2.0 + pp * 2.2, b);   // red cross-pipes
        cyl(0.05, 0.05, 3.4, 0xc9ced6, 0, DK + 1.9, -L / 2 + 5.4, b, 5); box(0.9, 0.06, 0.06, 0xc9ced6, 0, DK + 3.2, -L / 2 + 5.4, b);   // fore mast
      }
      // foam at the bow and along the waterline
      box(W + 0.9, 0.07, 1.1, 0xf4fbfb, 0, 0.12, -L / 2 - 1.2, b); box(0.5, 0.06, L, 0xe9f7f7, W / 2 + 0.35, 0.1, 0.2, b); box(0.5, 0.06, L, 0xe9f7f7, -W / 2 - 0.35, 0.1, 0.2, b); box(W + 1.4, 0.07, 1.6, 0xf4fbfb, 0, 0.12, L / 2 + 1.2, b);
      mergeVC(mergeByMaterial(b)); return b;
    }
    function makeTug() {                                             // a small orange-and-white tug / pilot boat
      var b = new T.Group();
      hullPrism(2.6, 6.4, 1.1, 0x2a3f58, 0, b); box(2.5, 0.12, 5.4, 0xd62839, 0, 1.2, 0.4, b); hullPrism(2.6, 6.4, 0.3, 0xd62839, 0, b, 1.01);
      box(1.9, 1.1, 2.0, 0xf6f6f6, 0, 1.85, 0.8, b); box(1.5, 0.7, 1.4, 0xf6f6f6, 0, 2.75, 0.6, b); box(1.55, 0.28, 0.05, 0x1c3248, 0, 2.8, -0.12, b);
      for (var tw = 0; tw < 3; tw++) box(0.35, 0.25, 0.04, 0x1c3248, -0.6 + tw * 0.6, 1.9, -0.22, b);
      cyl(0.3, 0.34, 0.9, 0xd62839, 0, 3.4, 1.6, b, 8); cyl(0.04, 0.04, 1.8, 0xc9ced6, 0, 3.6, 0.7, b, 5);
      for (var tb = -1; tb <= 1; tb += 2) cyl(0.28, 0.28, 0.3, 0x1b1b1f, tb * 1.3, 0.7, -1.6, b, 8);                 // rubber fenders
      box(3.4, 0.07, 1.0, 0xf4fbfb, 0, 0.12, -3.8, b);
      mergeVC(mergeByMaterial(b)); return b;
    }
    function makeCrane() {                                           // a red-and-white quay gantry crane
      var c = new T.Group();
      for (var q = -1; q <= 1; q += 2) for (var r2 = -1; r2 <= 1; r2 += 2) { cyl(0.13, 0.15, 9, 0xe8e8e8, q * 2.3, 4.5, r2 * 2.1, c, 6); }
      for (var lv = 0; lv < 3; lv++) { box(4.6, 0.12, 0.12, 0xc4202e, 0, 1.5 + lv * 3, 2.1, c); box(4.6, 0.12, 0.12, 0xc4202e, 0, 1.5 + lv * 3, -2.1, c); box(0.12, 0.12, 4.2, 0xc4202e, 2.3, 1.5 + lv * 3, 0, c); box(0.12, 0.12, 4.2, 0xc4202e, -2.3, 1.5 + lv * 3, 0, c); }   // cross bracing
      box(5.2, 0.4, 5.0, 0xc4202e, 0, 9.2, 0, c); box(1.5, 0.6, 16, 0xc4202e, 0, 9.7, -5, c); box(1.2, 0.5, 5, 0x555a62, 0, 9.0, 0.2, c);
      box(0.5, 5.6, 0.5, 0xe8e8e8, 0, 12.2, 2.0, c); box(1.1, 0.35, 0.8, 0xc4202e, 0, 15.1, 2.0, c);
      [[-12.4, 10.0], [-5.5, 10.0], [4.4, 9.5]].forEach(function (e) { [-0.5, 0.5].forEach(function (x) { var dz = e[0] - 2, dy = e[1] - 15, L = Math.sqrt(dz * dz + dy * dy), st = box(0.09, 0.09, L, 0x555a62, x, 15 + dy / 2, 2 + dz / 2, c); st.rotation.x = -Math.atan2(dy, dz); }); });   // stays holding the boom up
      cyl(0.04, 0.04, 5.4, 0x333333, 0, 6.8, -9, c, 5); box(2.2, 0.45, 1.6, 0x2a6bff, 0, 4.0, -9, c); box(0.5, 0.5, 0.5, 0xf2c14e, 0, 11.0, -9, c);
      mergeVC(mergeByMaterial(c)); return c;
    }
    function makeLighthouse() {                                      // a red-and-white canal light tower
      var c = new T.Group();
      for (var i = 0; i < 4; i++) cyl(0.8 - i * 0.07, 0.9 - i * 0.07, 1.6, i % 2 ? 0xffffff : 0xc4202e, 0, 0.8 + i * 1.6, 0, c, 12);
      cyl(0.95, 0.95, 0.2, 0x333333, 0, 6.5, 0, c, 12); cyl(0.5, 0.5, 0.9, 0xfff2b0, 0, 7.0, 0, c, 10); cyl(0.65, 0.2, 0.5, 0xc4202e, 0, 7.7, 0, c, 10);
      mergeVC(mergeByMaterial(c)); return c;
    }
    function makeBuoy(col) { var c = new T.Group(); cyl(0.38, 0.5, 0.6, col, 0, 0.3, 0, c, 8); cyl(0.12, 0.3, 1.0, col, 0, 1.0, 0, c, 8); sph(0.12, 0xfff2b0, 0, 1.6, 0, c); mergeVC(mergeByMaterial(c)); return c; }
    function makeContainerStack() {                                  // containers stacked on the quay
      var c = new T.Group(), cc = [0xd62839, 0x2a6bff, 0xf2c14e, 0x2fa86b, 0xe8e8e8, 0xff7a1a, 0x6d597a];
      for (var i = 0; i < 3; i++) for (var j = 0; j < 2; j++) for (var k = 0; k < 1 + ((i + j) % 3); k++) { box(2.4, 1.1, 5.4, cc[(i * 3 + j * 2 + k) % cc.length], j * 2.5, 0.55 + k * 1.12, i * 1.2 - 1.2, c); }
      mergeVC(mergeByMaterial(c)); return c;
    }
    var EG_FLAG_TEX = canvasTex(96, 64, function (g, w, h) { g.fillStyle = '#ce1126'; g.fillRect(0, 0, w, h / 3); g.fillStyle = '#ffffff'; g.fillRect(0, h / 3, w, h / 3); g.fillStyle = '#111111'; g.fillRect(0, 2 * h / 3, w, h / 3); g.fillStyle = '#c09300'; g.beginPath(); g.arc(w / 2, h / 2, 7, 0, 7); g.fill(); });
    var SHIP_PROTOS = [makeShip('cont', 0x1f3a5f), makeShip('cont', 0x2c3e2f), makeShip('tank', 0x3a3f46, 0xdedede), makeShip('tank', 0x8a2a2a, 0xe8e8e8), makeShip('cont', 0x6b1e24), makeTug()], CRANE_PROTO = makeCrane(), LIGHT_PROTO = makeLighthouse(), BUOY_R = makeBuoy(0xd62839), BUOY_G = makeBuoy(0x2fa86b), STACK_PROTO = makeContainerStack();
    function makeStack() {                                           // a round straw stack (كومة قش) on the threshing ground
      var k = new T.Group(), hm = new T.MeshLambertMaterial({ map: hayTex() });
      cyl(1.1, 1.3, 1.3, hm, 0, 0.65, 0, k, 12); var cn = new T.Mesh(new T.ConeGeometry(1.15, 1.0, 12), hm); cn.position.y = 1.8; k.add(cn);
      mergeByMaterial(k); return k;
    }
    var stackProto = makeStack();
    var POLICE_P = { '-1': buildPolice(-1), '1': buildPolice(1) }, GAS_P = { '-1': buildGas(-1), '1': buildGas(1) };
    LOWP = 2; var STAD_P = { '-1': { ahly: buildStadium(-1, 'ahly'), zamalek: buildStadium(-1, 'zamalek') }, '1': { ahly: buildStadium(1, 'ahly'), zamalek: buildStadium(1, 'zamalek') } }; LOWP = false;
    Ent.lateModels = []; ['-1', '1'].forEach(function (q) { ['ahly', 'zamalek'].forEach(function (c) { Object.keys(STAD_P[q][c]).forEach(function (k) { var o = STAD_P[q][c][k]; if (o && o.isObject3D && !o.parent) Ent.lateModels.push(o); }); }); });
    var PLAT_P = { '-1': buildPlatform(-1), '1': buildPlatform(1) };
    var PYR_MAT = new T.MeshLambertMaterial({ map: (function () { var t = canvasTex(256, 256, function (g, w, h) { g.fillStyle = '#e0c185'; g.fillRect(0, 0, w, h); for (var y = 0; y < h; y += 16) { for (var x = (y / 16) % 2 ? 0 : 16; x < w; x += 32) { g.fillStyle = pick(['#e8cb92', '#d6b577', '#dfc084', '#cfae70']); g.fillRect(x + 1, y + 1, 30, 14); } g.fillStyle = 'rgba(80,50,10,.35)'; g.fillRect(0, y, w, 1.5); } }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(4, 4); return t; })() });
    var AIR = { plane: makePlane(false), tower: makeTower(), term: { '-1': makeTerminal(-1), '1': makeTerminal(1) }, last: { '-1': '', '1': '' },
      rwMat: new T.MeshLambertMaterial({ map: runwayTex() }), fenceMat: new T.MeshLambertMaterial({ map: fenceTex(), transparent: true, alphaTest: 0.4, side: T.DoubleSide }),
      rwG: new T.PlaneGeometry(14, SEG + 0.04), fenceG: new T.PlaneGeometry(SEG + 0.04, 2.4) };
    var AIR_X = FACE + 18;
    // a plane coming in to land over the airport stage (one in the sky at a time)
    var flyer = makePlane(true); flyer.visible = false; scene.add(flyer); flyer.scale.setScalar(1.15);
    var flyGlow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX, color: 0xfff2c8, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); flyGlow.scale.setScalar(5); flyGlow.position.set(0, -1.2, 9); flyer.add(flyGlow);
    var FLY = { t: 6, on: false, k: 0 };
    /* airport stage: planes take off and climb away over the right-hand runway, others glide in to land (also from the left now and then) */
    var AFL = [0, 1].map(function () {
      var m = makePlane(true); m.visible = false; scene.add(m);
      m.traverse(function (o) { if (o.isMesh) { o.material = o.material.clone(); o.material.fog = false; } });          // planes stay visible far away (the road fog is only ~95 m)
      var gl = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX, color: 0xfff2c8, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); gl.scale.setScalar(5); gl.position.set(0, -1.2, 9); m.add(gl);
      return { m: m, gl: gl, on: false, k: 0, typ: 'land', x: 20 };
    });
    var AIRQ = { t: 1.0, n: 0 };
    function airLaunch(typ, x) {
      var a = null; for (var i = 0; i < AFL.length; i++) if (!AFL[i].on) { a = AFL[i]; break; }
      if (!a) return;
      a.on = true; a.k = 0; a.typ = typ; a.x = x; a.m.visible = true; a.m.rotation.set(0, typ === 'off' ? Math.PI : 0, 0);
    }
    var reedG = (function () { var parts = []; [FACE + 1.6, FACE + 6.8].forEach(function (bx) { for (var i = 0; i < 26; i++) { var h = rnd(0.8, 1.6); parts.push([cylG(0.02, 0.03, h, 4), i % 3 ? 0x6f9a3a : 0x8aa84a, TRS(bx + rnd(-0.4, 0.4), h / 2, -SEG / 2 + 0.3 + i * (SEG - 0.6) / 25, rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2))]); } }); return vcMerge(parts); })();   // both canal banks in one mesh
    var billMats = [0, 1, 2, 3, 4].map(function (k) { return new T.MeshLambertMaterial({ map: billTex(k) }); }), billG = new T.PlaneGeometry(7.6, 3.44);
    var signMats = {}, plaqueMats = {}, nightNow = 0, signG = new T.PlaneGeometry(4.6, 0.7), plaqueG = new T.PlaneGeometry(1.5, 0.62);
    function stageSign(st, k) {
      var key = st + ':' + k; if (signMats[key]) return signMats[key];
      var t = shopSignTex(STAGES[st].signs[k], k + st), m = new T.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: 0x000000 });
      m.emissive.setRGB(nightNow * 0.75, nightNow * 0.7, nightNow * 0.6); shopGlow.push(m); return (signMats[key] = m);
    }
    function stagePlaque(st, k) {
      var key = st + ':' + k; if (plaqueMats[key]) return plaqueMats[key];
      var t = plaqueTex(STAGES[st].streets[k]); return (plaqueMats[key] = new T.MeshLambertMaterial({ map: t }));
    }
    var doveMat = lam(0xc8a57a), doveHole = lam(0x3a2a1e), strawMat = new T.MeshLambertMaterial({ map: hayTex() }), rebarMat = lam(0x5a4a40);
    function makeBalconies(s, h, parent) {
      var g = new T.Group(); g.position.x = s * FACE; parent.add(g);
      for (var y = 4.5, fl = 0; y < h - 1.4; y += 2.25, fl++) for (var zi = -1; zi <= 1; zi++) {
        var z = zi * 4.6;
        box(0.8, 0.12, 2.3, slabMat, -s * 0.4, y, z, g);
        box(0.06, 0.05, 2.3, railMat, -s * 0.78, y + 0.9, z, g);
        box(0.8, 0.05, 0.05, railMat, -s * 0.4, y + 0.9, z - 1.13, g); box(0.8, 0.05, 0.05, railMat, -s * 0.4, y + 0.9, z + 1.13, g);
        for (var b = 0; b < 7; b++) box(0.03, 0.85, 0.03, railMat, -s * 0.78, y + 0.47, z - 1.05 + b * 0.35, g);
        if ((fl + zi + 3) % 3 === 0) { cyl(0.14, 0.11, 0.22, potMat, -s * 0.5, y + 0.17, z + 0.7, g, 8); sph(0.24, plantMat, -s * 0.5, y + 0.42, z + 0.7, g); }
      }
      mergeByMaterial(g); mergeVC(g); return g;
    }

  /* ---------- sidewalk critters: pigeon flocks and street cats. Every critter of a kind shares instanced meshes,
     so all the pigeons cost 3 draw calls (body + two wings) and all the cats 2 (body + head), however many there are. ---------- */
  function vcMerge(parts) {                  // parts: [geometry, hex colour, Matrix4] -> one vertex-coloured geometry
    var pos = [], nor = [], col = [], idx = [], n = 0, v = new T.Vector3(), N = new T.Matrix3(), c = new T.Color();
    parts.forEach(function (pt) {
      var g = pt[0], M = pt[2], pa = g.attributes.position, na = g.attributes.normal; N.getNormalMatrix(M); c.setHex(pt[1]);
      for (var i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(M); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(na, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b);
      }
      for (var j = 0; j < g.index.count; j++) idx.push(g.index.getX(j) + n); n += pa.count;
    });
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx); return geo;
  }
  function TRS(x, y, z, rx, ry, rz, sx, sy, sz) {
    return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
  }
  function critterMesh(geo, cap, side) {
    var m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: side || T.FrontSide }), cap);
    m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.setColorAt(0, new T.Color(1, 1, 1)); m.instanceColor.setUsage(T.DynamicDrawUsage); return m;
  }
  var PIGEON_TINTS = [0xffffff, 0xe8e8ee, 0xcfcfd8, 0xfff4ea, 0xb8a898], CAT_TINTS = [0xffa04a, 0x8d8d94, 0x2e2a2a, 0xf4efe6, 0xc9a27a, 0x6b5a4a];
  function buildCritters(scene) {
    var C = {};
    // pigeon (faces +z, ~0.3 m long): plump grey body, darker head with a green-violet sheen on the neck, beak, tail
    C.pigeon = critterMesh(vcMerge([
      [sphG(0.08, 10, 7), 0xb4bcc8, TRS(0, 0.115, -0.005, -0.18, 0, 0, 0.92, 0.86, 1.6)],                      // slim body, chest up
      [sphG(0.062, 8, 6), 0x9aa6b8, TRS(0, 0.135, 0.07, 0, 0, 0, 0.95, 1.05, 0.95)],
      [sphG(0.04, 8, 6), 0x4f9a80, TRS(0, 0.18, 0.1, 0.35, 0, 0, 0.92, 1.25, 0.9)], [sphG(0.034, 7, 5), 0x8a6fb0, TRS(0, 0.155, 0.112, 0, 0, 0, 1, 0.7, 0.8)],   // green and violet neck
      [sphG(0.038, 8, 6), 0x7d8899, TRS(0, 0.225, 0.125, 0, 0, 0, 0.92, 0.95, 1.1)],
      [cylG(0.003, 0.01, 0.04, 6), 0x3a3230, TRS(0, 0.22, 0.178, Math.PI / 2 + 0.2)], [sphG(0.009, 5, 4), 0xf4f0e8, TRS(0, 0.23, 0.163)],
      [sphG(0.009, 5, 4), 0xe8641e, TRS(0.031, 0.232, 0.138)], [sphG(0.009, 5, 4), 0xe8641e, TRS(-0.031, 0.232, 0.138)],
      [boxG(0.05, 0.012, 0.15), 0x8b95a5, TRS(0, 0.095, -0.17, -0.12)], [boxG(0.085, 0.01, 0.05), 0x3c424e, TRS(0, 0.086, -0.25, -0.12)],                          // tail with its dark band
      [cylG(0.007, 0.007, 0.07, 5), 0xd9563f, TRS(0.028, 0.035, 0.01)], [cylG(0.007, 0.007, 0.07, 5), 0xd9563f, TRS(-0.028, 0.035, 0.01)]
    ]), 160);
    C.wing = critterMesh((function () {                                 // a real wing outline: broad at the shoulder, swept to a dark tip
      var P = [[0, 0, 0.07], [0, 0, -0.075], [0.13, 0.008, 0.085], [0.14, 0.008, -0.08], [0.24, 0.004, 0.045], [0.23, 0.004, -0.085], [0.33, -0.004, -0.05]], K = [0xc3cad5, 0xc3cad5, 0xb4bcc8, 0x9aa3b0, 0x6b7382, 0x5a6170, 0x343a46], p = [], c = [], n = [], q = new T.Color();
      P.forEach(function (v, i) { p.push(v[0], v[1], v[2]); n.push(0, 1, 0); q.setHex(K[i]); c.push(q.r, q.g, q.b); });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5]); return g;
    })(), 320, T.DoubleSide);
    // street cat sitting up (faces +z): body, haunches, front legs, curled tail; the head is its own instance so it can turn
    C.cat = critterMesh(vcMerge([
      [sphG(0.12, 10, 8), 0xffffff, TRS(0, 0.17, -0.02, -0.35, 0, 0, 0.85, 1.25, 0.95)],
      [sphG(0.1, 10, 8), 0xffffff, TRS(0.06, 0.08, -0.06, 0, 0, 0, 0.7, 0.8, 1.2)], [sphG(0.1, 10, 8), 0xffffff, TRS(-0.06, 0.08, -0.06, 0, 0, 0, 0.7, 0.8, 1.2)],
      [cylG(0.025, 0.028, 0.2, 6), 0xffffff, TRS(0.045, 0.1, 0.07)], [cylG(0.025, 0.028, 0.2, 6), 0xffffff, TRS(-0.045, 0.1, 0.07)],
      [sphG(0.03, 6, 4), 0xf2ece4, TRS(0.045, 0.01, 0.085)], [sphG(0.03, 6, 4), 0xf2ece4, TRS(-0.045, 0.01, 0.085)],
      [sphG(0.075, 8, 6), 0xf2ece4, TRS(0, 0.22, 0.06, 0, 0, 0, 0.9, 1.2, 0.6)],
      [cylG(0.022, 0.026, 0.3, 6), 0xffffff, TRS(0.1, 0.02, -0.04, 0, 0.5, Math.PI / 2 - 0.1)]
    ]), 40);
    C.head = critterMesh(vcMerge([
      [sphG(0.085, 12, 9), 0xffffff, TRS(0, 0, 0, 0, 0, 0, 1.05, 0.92, 0.95)],
      [cylG(0, 0.04, 0.07, 4), 0xffffff, TRS(0.05, 0.08, -0.005, 0, Math.PI / 4, -0.3)], [cylG(0, 0.04, 0.07, 4), 0xffffff, TRS(-0.05, 0.08, -0.005, 0, Math.PI / 4, 0.3)],
      [cylG(0, 0.026, 0.045, 4), 0xf0a0a8, TRS(0.05, 0.075, 0.005, 0, Math.PI / 4, -0.3)], [cylG(0, 0.026, 0.045, 4), 0xf0a0a8, TRS(-0.05, 0.075, 0.005, 0, Math.PI / 4, 0.3)],
      [sphG(0.045, 8, 6), 0xf6f0e8, TRS(0, -0.025, 0.06, 0, 0, 0, 1.1, 0.75, 0.8)],
      [sphG(0.019, 8, 6), 0x9acd32, TRS(0.033, 0.015, 0.072)], [sphG(0.019, 8, 6), 0x9acd32, TRS(-0.033, 0.015, 0.072)],
      [sphG(0.009, 6, 4), 0x101010, TRS(0.034, 0.015, 0.088, 0, 0, 0, 0.5, 1, 1)], [sphG(0.009, 6, 4), 0x101010, TRS(-0.034, 0.015, 0.088, 0, 0, 0, 0.5, 1, 1)],
      [sphG(0.012, 6, 4), 0xe07a8a, TRS(0, -0.005, 0.105)]
    ]), 40);
    C.umb = critterMesh((function () {                                  // umbrella: a domed canopy of eight panels, light and deep by turns, with a scalloped rim, a handle and a tip; the hand is at the origin
      var P = [], K = [], H = [[0, 1.2], [0.42, 1.1], [0.74, 0.88]], q = new T.Color();
      function v(r, y, a, c) { P.push(Math.cos(a) * r, y, Math.sin(a) * r); q.setHex(c); K.push(q.r, q.g, q.b); }
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, b = a + Math.PI / 4, m = a + Math.PI / 8, c = i % 2 ? 0xffffff : 0xd4d4d4, d = i % 2 ? 0xf0f0f0 : 0xbcbcbc;
        v(0, H[0][1], a, c); v(H[1][0], H[1][1], b, c); v(H[1][0], H[1][1], a, c);
        v(H[1][0], H[1][1], a, c); v(H[1][0], H[1][1], b, c); v(H[2][0], H[2][1], a, d); v(H[1][0], H[1][1], b, c); v(H[2][0], H[2][1], b, d); v(H[2][0], H[2][1], a, d);
        v(H[2][0], H[2][1], a, d); v(H[2][0], H[2][1], b, d); v(H[2][0] * 0.93, H[2][1] + 0.03, m, d); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.computeVertexNormals();
      var ix = []; for (i = 0; i < P.length / 3; i++) ix.push(i); g.setIndex(ix);
      var st = vcMerge([[cylG(0.016, 0.016, 1.22, 5), 0x8a8a92, TRS(0, 0.58, 0)], [cylG(0.024, 0.024, 0.13, 5), 0x5a4030, TRS(0, -0.03, 0)], [cylG(0.004, 0.018, 0.1, 5), 0x8a8a92, TRS(0, 1.24, 0)]]);
      var n0 = P.length / 3, G2 = new T.BufferGeometry(); ['position', 'normal', 'color'].forEach(function (k) { var A = g.attributes[k].array, B = st.attributes[k].array, O = new Float32Array(A.length + B.length); if (B instanceof Float32Array) O.set(B, A.length); else for (var z = 0; z < B.length; z++) O[A.length + z] = B[z] / 255; O.set(A, 0); G2.setAttribute(k, new T.BufferAttribute(O, 3)); });
      G2.setIndex(ix.concat(Array.prototype.map.call(st.index.array, function (e2) { return e2 + n0; }))); return G2;
    })(), 56, T.DoubleSide);
    C.umb.material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });          // full, bright colour of its own: it stands out in the grey light and at night
    [C.pigeon, C.wing, C.cat, C.head, C.umb].forEach(function (m) { scene.add(m); });
    var M = new T.Matrix4(), W = new T.Matrix4(), H = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pv = new T.Vector3(), sv = new T.Vector3(), tc = new T.Color();
    C.begin = function () { C.np = 0; C.nc = 0; C.nu = 0; };
    C.brolly = function (x, y, z, yaw, k, tint, w) {
      if (C.nu >= 56) return;
      e.set(0.08, yaw, 0); q.setFromEuler(e); M.compose(pv.set(x, y, z), q, sv.set((0.15 + 0.85 * k) * w, (0.6 + 0.4 * k) * (0.5 + 0.5 * w), (0.15 + 0.85 * k) * w));
      C.umb.setMatrixAt(C.nu, M); C.umb.setColorAt(C.nu, tc.setHex(tint)); C.nu++;
    };
    C.bird = function (x, y, z, yaw, pitch, flap, tint, up) {           // flap: wing angle (0 = folded along the body)
      if (C.np >= 160) return;
      e.set(pitch, yaw, 0); q.setFromEuler(e); M.compose(pv.set(x, y, z), q, sv.set(1.3, 1.3, 1.3));
      C.pigeon.setMatrixAt(C.np, M); C.pigeon.setColorAt(C.np, tc.setHex(tint));
      for (var k = 0; k < 2; k++) {
        var sgn = k ? -1 : 1;                     // folded: wing tucked down along the flank
        if (up) W.makeRotationZ(sgn * (flap * 1.7 - 0.7)); else { W.makeRotationY(sgn * 1.42); W.premultiply(H.makeRotationZ(-sgn * 1.05)); }
        W.premultiply(H.makeTranslation(sgn * 0.058, up ? 0.16 : 0.165, up ? 0 : 0.045)); W.scale(sv.set(sgn * (up ? 1 : 0.62), 1, 1));
        C.wing.setMatrixAt(C.np * 2 + k, W.premultiply(M)); C.wing.setColorAt(C.np * 2 + k, tc.setHex(tint));
      }
      C.np++;
    };
    C.kitty = function (x, y, z, yaw, headYaw, headTilt, tint) {
      if (C.nc >= 40) return;
      e.set(0, yaw, 0); q.setFromEuler(e); M.compose(pv.set(x, y, z), q, sv.set(1, 1, 1));
      C.cat.setMatrixAt(C.nc, M); C.cat.setColorAt(C.nc, tc.setHex(tint));
      e.set(-0.1, yaw + headYaw, headTilt); q.setFromEuler(e); W.compose(pv.set(x + Math.sin(yaw) * 0.06, y + 0.34, z + Math.cos(yaw) * 0.06), q, sv.set(1, 1, 1));
      C.head.setMatrixAt(C.nc, W); C.head.setColorAt(C.nc, tc.setHex(tint));
      C.nc++;
    };
    C.end = function () {
      C.pigeon.count = C.np; C.wing.count = C.np * 2; C.cat.count = C.head.count = C.nc; if (C.nu || C.umb.count) { C.umb.count = C.nu; C.umb.instanceMatrix.needsUpdate = C.umb.instanceColor.needsUpdate = true; }
      [C.pigeon, C.wing, C.cat, C.head].forEach(function (m) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
    };
    return C;
  }

  /* ---------- street life: pedestrians, couples, kiosks and ful carts on the sidewalks (never in the 3 lanes) ---------- */
  var SKINS_P = [0xf1c8a4, 0xe0ac84, 0xc98e62, 0xa86e48, 0x8a5634];
  /* townspeople are small on screen and there are ~80 of them: build them from low-facet parts (about a quarter of the triangles) */
  function psph(r, c, x, y, z, parent, sx, sy, sz) { var w = r >= 0.17 ? 10 : r >= 0.1 ? 8 : 5, m = new T.Mesh(sphG(r, w, w >= 10 ? 7 : w > 5 ? 5 : 3), mat(c)); m.position.set(x || 0, y || 0, z || 0); if (sx) m.scale.set(sx, sy, sz); if (parent) parent.add(m); return m; }
  function pcap(r, len, c, x, y, z, parent) { var k = 'pl' + r + ',' + len, g = geoCache[k] || (geoCache[k] = new T.CapsuleGeometry(r, len, 2, 6)); var m = new T.Mesh(g, mat(c)); m.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(m); return m; }
  function pcyl(rt, rb, h, c, x, y, z, parent, seg) { return cyl(rt, rb, h, c, x, y, z, parent, Math.min(seg || 12, 8)); }
  /* a jointed townsperson. kind: man | galabiya | woman | hijab | kid. o = {fit, hair, girl, bag, face, shal}: what they wear.
     M = the live materials (skin, shirt, pants, hair, acc, shoe), J = the joint groups the parts hang on. Used by the pavements and by the wedding. */
  function latP(key, pts, seg) { var k = 'lt' + key; return geoCache[k] || (geoCache[k] = new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 10)); }
  function latM(key, pts, c, par, sz, seg) { var m = new T.Mesh(latP(key, pts, seg), mat(c)); m.scale.set(1, 1, sz || 0.7); par.add(m); return m; }
  function smile(r, c, x, y, z, par) { var k = 'smile' + r, g = geoCache[k] || (geoCache[k] = new T.TorusGeometry(r, r * 0.2, 3, 6, Math.PI)), m = new T.Mesh(g, mat(c)); m.rotation.z = Math.PI; m.position.set(x, y, z); par.add(m); return m; }
  function folk(kind, o, M, J) {
    var kid = kind === 'kid', girl = kid && o.girl, fem = kind === 'woman' || kind === 'hijab' || girl, W = lam(0xf6f3ea), DK = lam(0x2b2b30), b = J.body, h = J.head, f = o.fit, si;
    var robe = kind === 'galabiya' || (kind === 'hijab' && f === 0), longSk = (kind === 'woman' || kind === 'hijab') && f === 2, dress = (kind === 'woman' && f === 0) || (girl && f < 2), shorts = kid && !girl && f < 2;
    var bib = kid && f === 2, sleeve = robe || kind === 'hijab' || (kind === 'man' && f > 0) || (kind === 'woman' && f === 1);
    for (si = 0; si < 2; si++) {
      var q = si ? 1 : -1, hip = J.hips[si], kn = J.knees[si], sh = J.sh[si], el = J.el[si];
      var th = robe || longSk ? DK : dress ? (kid ? W : DK) : M.pants, shin = shorts ? M.skin : th;
      pcyl(0.108, 0.086, 0.38, th, 0, -0.18, 0, hip); psph(0.086, shin, 0, 0, 0, kn); if (shorts) pcyl(0.105, 0.118, 0.2, M.pants, 0, -0.26, 0, hip);
      pcyl(0.084, shorts || dress ? 0.055 : 0.078, 0.34, shin, 0, -0.18, 0, kn); if (shorts) pcyl(0.077, 0.074, 0.14, W, 0, -0.27, 0, kn);
      if (!shorts && !dress && !robe && !longSk) pcyl(0.08, 0.092, 0.2, th, 0, -0.24, 0, kn);                                   // trouser hem over the shoe
      psph(0.1, M.shoe, 0, -0.375, 0.05, kn, 0.82, 0.6, 1.5); box(0.15, 0.03, 0.27, W, 0, -0.42, 0.05, kn);                     // rounded shoe with a pale sole
      psph(0.085, M.shirt, 0, 0, 0, sh, 1, 0.95, 1);
      if (sleeve) { pcyl(0.08, 0.066, 0.27, M.shirt, 0, -0.135, 0, sh); psph(0.066, M.shirt, 0, 0, 0, el); pcyl(0.066, 0.056, 0.22, M.shirt, 0, -0.11, 0, el); if (robe) pcyl(0.066, 0.1, 0.16, M.shirt, 0, -0.18, 0, el); else pcyl(0.066, 0.066, 0.035, f === 3 ? W : M.shirt, 0, -0.215, 0, el); }
      else { pcyl(0.078, 0.092, 0.17, M.shirt, 0, -0.09, 0, sh); pcap(0.055, 0.14, M.skin, 0, -0.18, 0, sh); pcap(0.05, 0.17, M.skin, 0, -0.11, 0, el); }
      psph(0.06, M.skin, 0, -0.275, 0.008, el, 0.85, 1.15, 0.7); psph(0.024, M.skin, -q * 0.045, -0.25, 0.03, el, 1, 1.5, 1);    // palm and thumb
    }
    // body: a shaped torso, then the clothes that make each person different
    if (fem) latM('tw', [[0.001, 0.8], [0.17, 0.82], [0.195, 0.9], [0.15, 1.05], [0.175, 1.2], [0.2, 1.31], [0.17, 1.4], [0.065, 1.46]], M.shirt, b, 0.72);
    else latM('tm', [[0.001, 0.8], [0.165, 0.82], [0.185, 0.92], [0.19, 1.05], [0.215, 1.22], [0.235, 1.33], [0.19, 1.42], [0.07, 1.47]], M.shirt, b, 0.66);
    if (!robe && !dress && !longSk) latM('hp', [[0.001, 0.72], [0.15, 0.74], [0.205, 0.84], [0.2, 0.93], [0.19, 0.955]], M.pants, b, 0.72);
    if (robe) { latM(fem ? 'rw' : 'rm', [[fem ? 0.31 : 0.3, 0.07], [0.27, 0.35], [0.235, 0.75], [fem ? 0.17 : 0.205, 1.05], [0.2, 1.2]], M.shirt, b, 0.8, 12); box(0.05, fem ? 1.1 : 0.34, 0.02, M.acc, 0, fem ? 0.72 : 1.2, fem ? 0.215 : 0.155, b).rotation.x = fem ? -0.09 : 0.02; }
    if (longSk) { latM('sk', [[0.27, 0.12], [0.255, 0.4], [0.225, 0.75], [0.17, 1.0]], M.pants, b, 0.8, 12); pcyl(0.17, 0.175, 0.05, M.acc, 0, 0.99, 0, b).scale.z = 0.75; }
    if (dress) { latM(kid ? 'dk' : 'dw', kid ? [[0.33, 0.5], [0.29, 0.62], [0.22, 0.85], [0.15, 1.02]] : [[0.3, 0.36], [0.28, 0.5], [0.235, 0.78], [0.155, 1.03]], M.shirt, b, 0.85, 12); latM(kid ? 'dkh' : 'dwh', kid ? [[0.336, 0.49], [0.322, 0.54]] : [[0.306, 0.35], [0.297, 0.41]], M.acc, b, 0.86, 12); pcyl(0.158, 0.16, 0.055, M.acc, 0, 1.03, 0, b).scale.z = 0.76; if (kid) { psph(0.05, M.acc, -0.05, 1.03, -0.13, b, 1.2, 0.8, 0.5); psph(0.05, M.acc, 0.05, 1.03, -0.13, b, 1.2, 0.8, 0.5); } }
    if (kind === 'man' || (kid && !girl && f < 2)) {
      if (f === 0) { latM('st1', [[0.224, 1.2], [0.237, 1.27]], M.acc, b, 0.67); latM('st2', [[0.2, 1.06], [0.212, 1.12]], M.acc, b, 0.67); }
      if (f === 1 && !kid) { box(0.12, 0.44, 0.03, W, 0, 1.17, 0.138, b); [-1, 1].forEach(function (z) { var l = box(0.075, 0.27, 0.025, M.acc, z * 0.085, 1.27, 0.152, b); l.rotation.z = z * 0.22; }); }          // open jacket over a white tee
      if (f === 1 && kid) { box(0.15, 0.15, 0.02, W, 0, 1.17, -0.142, b); box(0.035, 0.11, 0.03, M.acc, -0.03, 1.17, -0.145, b); box(0.035, 0.11, 0.03, M.acc, 0.035, 1.17, -0.145, b); latM('st1', [[0.224, 1.2], [0.237, 1.27]], M.acc, b, 0.67); }   // football shirt, number on the back
      if (f === 2) { var hd = new T.Mesh(geoCache.hood || (geoCache.hood = new T.TorusGeometry(0.105, 0.05, 6, 10)), M.shirt); hd.position.set(0, 1.44, -0.03); hd.rotation.x = 1.25; b.add(hd); box(0.22, 0.13, 0.03, M.acc, 0, 1.0, 0.135, b); box(0.014, 0.13, 0.014, W, -0.04, 1.33, 0.155, b); box(0.014, 0.13, 0.014, W, 0.04, 1.33, 0.155, b); }   // hoodie
      if (f === 3) { box(0.05, 0.36, 0.02, M.acc, 0, 1.2, 0.152, b); box(0.06, 0.05, 0.03, M.acc, 0, 1.39, 0.13, b); [-1, 1].forEach(function (z) { box(0.075, 0.045, 0.05, W, z * 0.05, 1.435, 0.1, b).rotation.z = -z * 0.5; }); }   // shirt and tie
      if (f !== 2 && f !== 3) pcyl(0.078, 0.09, 0.04, f === 1 && !kid ? W : M.acc, 0, 1.455, 0, b);
      if (!kid) { box(0.36, 0.045, 0.245, lam(0x241a14), 0, 0.945, 0, b); box(0.06, 0.05, 0.02, lam(0xc9a54a), 0, 0.945, 0.128, b); }
    }
    if (kind === 'woman' && f === 1) { box(0.13, 0.42, 0.03, W, 0, 1.18, 0.135, b); latM('cg', [[0.215, 0.72], [0.2, 0.88], [0.165, 1.03]], M.shirt, b, 0.76); }                  // cardigan over a white top
    if (kind === 'hijab' && f === 1) { latM('tu', [[0.265, 0.55], [0.23, 0.8], [0.16, 1.04]], M.shirt, b, 0.78, 12); latM('tuh', [[0.27, 0.54], [0.26, 0.59]], M.acc, b, 0.79, 12); }     // tunic over trousers
    if (bib) { box(0.24, 0.24, 0.03, M.pants, 0, 1.12, 0.145, b); [-1, 1].forEach(function (z) { box(0.045, 0.34, 0.02, M.pants, z * 0.09, 1.28, 0.148, b).rotation.x = -0.12; box(0.045, 0.42, 0.02, M.pants, z * 0.09, 1.24, -0.15, b); psph(0.02, lam(0xf2c14e), z * 0.09, 1.21, 0.165, b); }); box(0.1, 0.08, 0.02, M.acc, 0, 1.1, 0.163, b); latM('hp2', [[0.21, 0.84], [0.2, 0.98], [0.192, 1.02]], M.pants, b, 0.74); }
    if (o.shal) { [-1, 1].forEach(function (z) { box(0.09, 0.52, 0.025, M.acc, z * 0.12, 1.2, 0.15, b).rotation.z = z * 0.08; }); var sl = new T.Mesh(geoCache.shal || (geoCache.shal = new T.TorusGeometry(0.115, 0.045, 5, 10)), M.acc); sl.position.set(0, 1.42, 0); sl.rotation.x = 1.45; b.add(sl); }   // shawl over the galabiya
    if (o.bag === 1) { box(0.28, 0.34, 0.14, M.acc, 0, 1.17, -0.21, b); box(0.2, 0.14, 0.05, M.pants, 0, 1.1, -0.295, b); [-1, 1].forEach(function (z) { box(0.045, 0.32, 0.02, M.acc, z * 0.13, 1.25, 0.147, b).rotation.x = -0.1; }); }     // backpack / school bag
    if (o.bag === 2) { box(0.09, 0.19, 0.24, M.acc, 0.27, 0.86, 0, b); box(0.1, 0.05, 0.06, lam(0xd9b45a), 0.275, 0.92, 0, b); var st = box(0.022, 0.66, 0.03, M.acc, 0.1, 1.17, 0.12, b); st.rotation.z = 0.6; st = box(0.022, 0.66, 0.03, M.acc, 0.1, 1.17, -0.14, b); st.rotation.z = 0.6; }                                  // handbag on a cross strap
    // head
    pcyl(0.062, 0.072, 0.14, M.skin, 0, -0.1, 0, h, 8);
    psph(0.18, M.skin, 0, 0.09, 0, h, 1, 1.08, 1); psph(0.12, M.skin, 0, -0.02, 0.05, h, 1.08, 0.75, 0.95);                                        // skull and chin
    for (var e = -1; e <= 1; e += 2) {
      psph(0.036, lam(0xffffff), e * 0.068, 0.1, 0.152, h, 1, 1.2, 0.45); psph(0.024, lam(o.eye || 0x3a2212), e * 0.066, 0.098, 0.168, h, 1, 1.15, 0.4); psph(0.009, lam(0xffffff), e * 0.066 + 0.008, 0.112, 0.178, h);
      if (kind !== 'hijab') psph(0.036, M.skin, e * 0.182, 0.08, -0.005, h, 0.5, 1.1, 0.8);                                                       // ears
      psph(0.04, lam(0xe8918a), e * 0.112, 0.035, 0.128, h, 1, 0.65, 0.4);
      if (fem) { var ls = box(0.085, 0.016, 0.02, lam(0x1b1310), e * 0.072, 0.147, 0.16, h); ls.rotation.z = -e * 0.1; ls.position.y += 0.006; }
      else { var bw = box(0.08, 0.02, 0.02, kind === 'galabiya' || o.grey ? M.hair : lam(0x21160f), e * 0.07, 0.165, 0.158, h); bw.rotation.z = -e * 0.05; bw.position.y += 0.012; }
    }
    psph(0.028, M.skin, 0, 0.055, 0.182, h, 0.85, 1.1, 1);
    if (o.face === 1) { psph(0.05, M.hair, 0, 0.012, 0.165, h, 1.5, 0.35, 0.5); psph(0.12, M.hair, 0, -0.055, 0.052, h, 1.12, 0.62, 0.98); smile(0.032, lam(0xffffff), 0, 0.0, 0.176, h); }        // full beard
    else { if (o.face === 2) psph(0.05, M.hair, 0, 0.018, 0.172, h, 1.5, 0.35, 0.45); smile(0.04, lam(fem ? 0xc2434a : 0x9a4038), 0, 0.012, 0.163, h); }
    if (o.face === 3) { [-1, 1].forEach(function (z) { box(0.1, 0.07, 0.02, lam(0x111318), z * 0.068, 0.105, 0.176, h); }); box(0.34, 0.018, 0.02, lam(0x111318), 0, 0.13, 0.165, h); }                 // sunglasses
    // hair and headwear
    function dome(R0, m, a, y, z, rx) { var k = 'dm' + R0 + ',' + a, g = geoCache[k] || (geoCache[k] = new T.SphereGeometry(R0, 10, 5, 0, Math.PI * 2, 0, Math.PI * a)), q = new T.Mesh(g, m); q.position.set(0, y, z); q.rotation.x = rx || 0; h.add(q); return q; }
    function curls(n) { for (var c = 0; c < n; c++) { var a = c * 2.4, v = 1 - c / n * 0.95, rr = Math.sqrt(1 - v * v); psph(0.07, M.hair, Math.cos(a) * rr * 0.17, 0.12 + v * 0.16, Math.sin(a) * rr * 0.16 - 0.045, h); } }
    if (kind === 'hijab') {
      dome(0.205, M.hair, 0.72, 0.09, -0.035, -0.28); var fr = new T.Mesh(geoCache.hij || (geoCache.hij = new T.TorusGeometry(0.155, 0.045, 6, 14)), M.hair); fr.position.set(0, 0.065, 0.075); fr.scale.set(1, 1.18, 1); fr.rotation.x = -0.1; h.add(fr);
      latM('hd', [[0.25, -0.27], [0.21, -0.18], [0.155, -0.08], [0.17, 0.02]], M.hair, h, 0.85); var fl = box(0.12, 0.34, 0.025, M.hair, 0.07, -0.24, 0.165, h); fl.rotation.set(0.1, 0, 0.2); box(0.22, 0.035, 0.03, M.acc, 0, 0.215, 0.135, h).rotation.x = -0.5; return;
    }
    if (kind === 'galabiya' && o.hair === 0) { pcyl(0.165, 0.185, 0.13, W, 0, 0.23, -0.01, h, 10); dome(0.188, M.hair, 0.6, 0.085, -0.02, -0.4); }                         // taqiya
    else if (kind === 'galabiya' && o.hair === 1) { [0, 1, 2].forEach(function (z) { var tr = new T.Mesh(geoCache.turb || (geoCache.turb = new T.TorusGeometry(0.145, 0.055, 6, 12)), W); tr.position.set(0, 0.19 + z * 0.045, -0.015); tr.rotation.set(1.57 + (z - 1) * 0.22, (z - 1) * 0.2, 0); tr.scale.setScalar(1.06 - z * 0.1); h.add(tr); }); psph(0.13, W, 0, 0.27, -0.01, h, 1, 0.6, 1); }   // white turban
    else if (kind === 'woman' || girl) {
      dome(0.2, M.hair, 0.56, 0.105, -0.015, -0.32); psph(0.09, M.hair, -0.07, 0.235, 0.09, h, 1.3, 0.5, 0.8); psph(0.09, M.hair, 0.08, 0.23, 0.085, h, 1.2, 0.5, 0.8);
      if (o.hair === 0) { pcap(0.14, 0.2, M.hair, 0, -0.07, -0.1, h).scale.set(1.18, 1, 0.62); [-1, 1].forEach(function (z) { pcap(0.045, 0.2, M.hair, z * 0.17, -0.02, 0.01, h); }); }                                       // long loose hair
      else if (o.hair === 1) { psph(0.05, M.acc, 0, 0.17, -0.2, h); pcap(0.062, 0.24, M.hair, 0, 0.0, -0.25, h).rotation.x = 0.25; }                                  // ponytail
      else if (o.hair === 2 && !kid) { psph(0.095, M.hair, 0, 0.27, -0.12, h); }                                                                             // bun
      else if (kid) { [-1, 1].forEach(function (z) { psph(0.045, M.acc, z * 0.19, 0.15, -0.03, h, 0.8, 1.1, 1.1); pcap(0.055, 0.14, M.hair, z * 0.235, 0.03, -0.03, h).rotation.z = z * 0.35; }); }                  // pigtails with bows
      if (o.band) { var bd = new T.Mesh(geoCache.band || (geoCache.band = new T.TorusGeometry(0.2, 0.018, 5, 14, Math.PI)), M.acc); bd.position.set(0, 0.1, 0.03); h.add(bd); }
    } else if (o.cap) { dome(0.202, M.acc, 0.5, 0.115, -0.01, 0); var pk = psph(0.13, M.acc, 0, 0.13, o.cap > 1 ? -0.2 : 0.2, h, 1.05, 0.16, 0.95); pk.rotation.x = o.cap > 1 ? -0.1 : 0.1; psph(0.024, W, 0, 0.32, -0.01, h); dome(0.19, M.hair, 0.62, 0.085, -0.025, -0.45); }   // baseball cap, some worn backwards
    else if (o.hair === 1) curls(15);
    else { dome(0.196, M.hair, 0.55, 0.105, -0.018, -0.36); if (o.hair === 2) { psph(0.1, M.hair, 0.01, 0.27, 0.075, h, 1.35, 0.6, 0.9); } else { psph(0.075, M.hair, -0.06, 0.24, 0.1, h, 1.5, 0.5, 0.7); psph(0.06, M.hair, 0.09, 0.235, 0.09, h, 1.2, 0.5, 0.7); } [-1, 1].forEach(function (z) { box(0.025, 0.09, 0.05, M.hair, z * 0.178, 0.1, 0.04, h); }); }
  }
  function look(kind) {                                                  // a random outfit for a slot
    var R = Math.random, i = function (n) { return (R() * n) | 0; }, o = { fit: i(3), hair: i(3), face: 0, bag: 0 };
    if (kind === 'man') { o.fit = i(4); o.face = [0, 0, 1, 2, 3][i(5)]; o.cap = o.fit !== 3 && R() < 0.25 ? 1 : 0; o.bag = o.fit !== 3 && R() < 0.25 ? 1 : 0; }
    else if (kind === 'galabiya') { o.face = 1 + i(2); o.shal = R() < 0.5; }
    else if (kind === 'woman') { o.bag = R() < 0.6 ? 2 : 0; o.band = R() < 0.25; if (R() < 0.15) o.face = 3; }
    else if (kind === 'hijab') o.bag = R() < 0.55 ? 2 : 0;
    else { o.girl = R() < 0.5; o.bag = R() < 0.4 ? 1 : 0; o.cap = R() < 0.3 ? 1 + i(2) : 0; o.band = o.girl && o.hair === 0; }
    return o;
  }
  Ent.folkKit = function () { return { look: look, paintFolk: paintFolk, folk: folk, latM: latM, psph: psph, pcyl: pcyl }; };
  var NB = 10;                                                           // joints per person: body, hips, shoulders, head, knees, elbows
  function createPerson(kind) {             // the cut of the clothes is fixed per slot; the colours change on recycle
    var root = new T.Group(), body = grp(0, 0, 0, root); root.userData.life = 'ped';
    var o = look(kind), M = {}; ['skin', 'shirt', 'pants', 'hair', 'acc', 'shoe'].forEach(function (k) { M[k] = new T.MeshLambertMaterial(); });
    var p = { root: root, body: body, legs: [], arms: [], knees: [], elbows: [], kind: kind, o: o, mats: M, mode: 'walk', ph: Math.random() * 6, look: 0, wave: 0, s: 1, spd: 0.85 + Math.random() * 0.35, pose: (Math.random() * 3) | 0,
      long: kind === 'galabiya' || (kind === 'hijab' && o.fit !== 1) || (kind === 'woman' && o.fit === 2) };
    for (var s = -1; s <= 1; s += 2) { var hip = grp(s * 0.1, 0.82, 0, body), sh = grp(s * (kind === 'man' || kind === 'galabiya' ? 0.262 : 0.235), 1.355, 0, body); p.legs.push(hip); p.knees.push(grp(0, -0.375, 0, hip)); p.arms.push(sh); p.elbows.push(grp(0, -0.27, 0, sh)); }
    p.head = grp(0, 1.6, 0, body);
    folk(kind, o, M, { body: body, hips: p.legs, knees: p.knees, sh: p.arms, el: p.elbows, head: p.head });
    p.food = box(0.16, 0.05, 0.07, lam(0xd9a45a), 0, -0.3, 0.05, p.elbows[1]); p.food.visible = false;   // sandwich / phone
    bakeFar(p);
    return p;
  }
  /* one draw call per person: the whole body is ONE vertex-coloured skinned mesh whose "bones" are the existing joint groups
     (body, hips, shoulders, head), so animPerson still just rotates those groups. Far away the joints simply stop animating. */
  var farMat = new T.MeshLambertMaterial({ vertexColors: true }), tmpC = new T.Color();
  function slotsOf(p) { var m = p.mats; return [m.skin, m.shirt, m.pants, m.hair, m.acc, m.shoe]; }
  function bakeFar(p) {
    var root = p.root; root.updateMatrixWorld(true);
    var bones = [p.body, p.legs[0], p.legs[1], p.arms[0], p.arms[1], p.head, p.knees[0], p.knees[1], p.elbows[0], p.elbows[1]];
    var inv = new T.Matrix4().copy(root.matrixWorld).invert(), M = new T.Matrix4(), N = new T.Matrix3(), v = new T.Vector3();
    var pos = [], nor = [], idx = [], src = [], sk = [], sw = [], n = 0, slots = slotsOf(p), parts = [];
    p.body.traverse(function (m) {
      if (!m.isMesh || m === p.food) return;
      parts.push(m);
      var bi = 0; for (var a = m.parent; a; a = a.parent) { var k = bones.indexOf(a); if (k >= 0) { bi = k; break; } }
      M.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(M);
      var g = m.geometry, pa = g.attributes.position, na = g.attributes.normal, slot = slots.indexOf(m.material);
      for (var i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(M); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(na, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
        src.push(slot >= 0 ? slot : m.material.color.getHex());          // live slot (re-coloured on dress) or a fixed colour
        sk.push(bi, 0, 0, 0); sw.push(1, 0, 0, 0);
      }
      var ix = g.index, i0 = idx.length; for (var j = 0; j < ix.count; j++) idx.push(ix.getX(j) + n);
      if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) > 0.125) { var lr = p.lowRuns = p.lowRuns || []; if (lr.length && lr[lr.length - 1][1] === i0) lr[lr.length - 1][1] = idx.length; else lr.push([i0, idx.length]); }   // parts big enough to be seen from afar
      n += pa.count;
    });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); geo.setIndex(idx);
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(sk, 4)); geo.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    p.far = new T.SkinnedMesh(geo, farMat); p.farSrc = src; root.add(p.far);
    p.far.boundingSphere = new T.Sphere(new T.Vector3(0, 0.95, 0), 1.6);    // fixed: covers every pose (waving arm included)
    p.far.updateMatrixWorld(true); p.far.bind(new T.Skeleton(bones), p.far.matrixWorld);
    parts.forEach(function (m) { if (m.children.length) m.visible = false; else m.parent.remove(m); });      // the separate meshes were only the source of the bake
  }
  /* all 8 townspeople of a sidewalk share ONE skinned mesh (one draw call instead of 8). Each person keeps their own joint
     groups as bones; a hidden person's bones are collapsed to a point just before the draw, so they vanish as before. */
  function bakeCrowd(people, grp) {
    grp.updateMatrixWorld(true);
    var inv = new T.Matrix4().copy(grp.matrixWorld).invert(), M = new T.Matrix4(), N = new T.Matrix3(), v = new T.Vector3();
    var total = 0, itotal = 0; people.forEach(function (p) { total += p.far.geometry.attributes.position.count; itotal += p.far.geometry.index.count; });
    var pos = new Float32Array(total * 3), nor = new Int8Array(total * 4), sk = new Uint16Array(total * 4), sw = new Uint8Array(total * 4), idx = new Uint32Array(itotal);
    var bones = [], n = 0, ni = 0;
    var col = new T.BufferAttribute(new Uint8Array(total * 4), 4, true);
    people.forEach(function (p, j) {
      var g = p.far.geometry, pa = g.attributes.position, na = g.attributes.normal, ska = g.attributes.skinIndex, ix = g.index;
      M.multiplyMatrices(inv, p.far.matrixWorld); N.getNormalMatrix(M);
      for (var i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(M); pos[(n + i) * 3] = v.x; pos[(n + i) * 3 + 1] = v.y; pos[(n + i) * 3 + 2] = v.z;
        v.fromBufferAttribute(na, i).applyMatrix3(N).normalize(); nor[(n + i) * 4] = Math.round(v.x * 127); nor[(n + i) * 4 + 1] = Math.round(v.y * 127); nor[(n + i) * 4 + 2] = Math.round(v.z * 127);
        sk[(n + i) * 4] = ska.getX(i) + j * NB; sw[(n + i) * 4] = 255;
      }
      for (var k = 0; k < ix.count; k++) idx[ni + k] = ix.getX(k) + n;
      p.far.skeleton.bones.forEach(function (b) { bones.push(b); });
      p.crowdCol = col; p.crowdOff = n;
      n += pa.count; ni += ix.count; p.idxN = ix.count;
      p.root.remove(p.far); g.dispose(); p.far = null;
    });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); geo.setAttribute('color', col); col.keepCopy = true;   // re-coloured whenever people change clothes
    geo.setAttribute('skinIndex', new T.BufferAttribute(sk, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true));
    var crowd = new T.SkinnedMesh(geo, farMat); grp.add(crowd);
    crowd.boundingSphere = new T.Sphere(new T.Vector3(people[0].s * (ROAD_W / 2 + 2.5), 1, 0), 10);   // the sidewalk strip of this segment, every pose
    crowd.updateMatrixWorld(true); crowd.bind(new T.Skeleton(bones), crowd.matrixWorld);
    people.forEach(colourFar);
    /* index = [everyone on show, all parts][everyone on show, big parts only]: rebuilt only when a different set of people is on show
       (once per recycled pavement), so nothing is sent to the GPU while the street scrolls. Far pavements draw the second half. */
    var runs = [], at = 0, last = -1, nF = 0, nL = 0; people.forEach(function (p) { var st = at; runs.push({ full: [st, st + p.idxN], low: p.lowRuns.map(function (q) { return [q[0] + st, q[1] + st]; }) }); at += p.idxN; });
    var Ix = total < 65536 ? Uint16Array : Uint32Array, full = new Ix(idx), out = new Ix(itotal * 2), ib = new T.BufferAttribute(out, 1); ib.keepCopy = true; geo.setIndex(ib);
    pos = nor = sk = sw = idx = null;                                                    // the graphics chip has them; no second copy stays behind
    crowd.trim = function (far) {
      var key = 0, k = 0, j; for (j = 0; j < people.length; j++) if (people[j].root.visible) key |= 1 << j;
      if (key !== last) {
        last = key; for (j = 0; j < people.length; j++) if (key >> j & 1) { out.set(full.subarray(runs[j].full[0], runs[j].full[1]), k); k += runs[j].full[1] - runs[j].full[0]; } nF = k;
        for (j = 0; j < people.length; j++) if (key >> j & 1) runs[j].low.forEach(function (q) { out.set(full.subarray(q[0], q[1]), k); k += q[1] - q[0]; }); nL = k - nF;
        ib.clearUpdateRanges(); ib.addUpdateRange(0, k); ib.needsUpdate = true;
      }
      if (far) geo.setDrawRange(nF, nL); else geo.setDrawRange(0, nF);
    };
    crowd.posed = function () { return seen === last; };            // has everyone on show been drawn in their own place yet? until then the pavement may not rest (they would stand in the middle of the road)
    crowd.repose = function () { seen = -2; };
    /* bones are worked out relative to the pavement itself, so a far pavement (its people only stroll) can keep the same pose for a few frames
       while it scrolls: no maths and nothing sent to the GPU for it on those frames */
    var sk0 = crowd.skeleton, invW = new T.Matrix4(), bm4 = new T.Matrix4(), bind0 = crowd.bindMatrix.clone(), seen = -2; crowd.bindMode = 'detached';
    sk0.update = function () {
      if (crowd.rest && seen === last) return; seen = last;
      invW.copy(crowd.matrixWorld).invert().premultiply(bind0);
      for (var j = 0; j < people.length; j++) if (people[j].root.visible) for (var b = j * NB; b < j * NB + NB; b++) { bm4.multiplyMatrices(invW, sk0.bones[b].matrixWorld).multiply(sk0.boneInverses[b]).toArray(sk0.boneMatrices, b * 16); }
      if (sk0.boneTexture) sk0.boneTexture.needsUpdate = true;
    };
    return crowd;
  }
  function colourFar(p) {
    var col = p.crowdCol || p.far.geometry.attributes.color, off = p.crowdOff || 0, slots = slotsOf(p), last = -1;
    for (var i = 0; i < p.farSrc.length; i++) {
      var s = p.farSrc[i]; if (s !== last) { if (s < 6) tmpC.copy(slots[s].color); else tmpC.setHex(s); last = s; }
      if (col.normalized) { var q = (off + i) * 4, ca = col.array; ca[q] = tmpC.r * 255 + 0.5; ca[q + 1] = tmpC.g * 255 + 0.5; ca[q + 2] = tmpC.b * 255 + 0.5; ca[q + 3] = 255; } else col.setXYZ(off + i, tmpC.r, tmpC.g, tmpC.b);
    }
    col.needsUpdate = true;
  }
  /* colour sets that go together: [top, bottom, accent, shoes] */
  var WEAR = {
    man: [[0x2f5f9e, 0x2b2f3a, 0xffffff, 0xf4f4f4], [0xf4f1e8, 0x34507a, 0xc8323c, 0x8a5a34], [0x2e7d5b, 0xcdb98c, 0xf2e3b8, 0x5a3a22], [0xb5342a, 0x2a3550, 0xf4f1e8, 0xf4f4f4], [0x33363f, 0x4a6a94, 0xf2b630, 0xd9d9d9], [0x8fb6d8, 0x2b2f3a, 0x1f3a63, 0x3a2418], [0xe2a03a, 0x3a3f4c, 0x4a2f1a, 0x3a2418], [0x6b7f4a, 0xc9b48a, 0x2b2f2a, 0x8a5a34]],
    woman: [[0xd9557a, 0x34507a, 0xf6d8a8, 0xf4f1e8], [0x2a9d8f, 0xf0e6d2, 0xf2c14e, 0x8a5a34], [0xf2b630, 0x34507a, 0xb5342a, 0xf4f4f4], [0x7a4fa3, 0x2b2f3a, 0xf3c6d8, 0x2b2b30], [0xf4f1e8, 0x9e3b4f, 0x9e3b4f, 0xc98a5a], [0x3f7fc4, 0xf0e6d2, 0xffffff, 0xf4f4f4], [0xe8745a, 0x4a3a5a, 0x4a3a5a, 0x3a2418]],
    hijab: [[0x33506e, 0x2b2f3a, 0xd9b45a, 0x2b2b30], [0x8a4a62, 0x4a2f3a, 0xf0dcc0, 0x3a2418], [0x5f7f6a, 0xe8dcc4, 0xe8dcc4, 0x8a5a34], [0xc9a27a, 0x5a4030, 0x7a4a2e, 0x3a2418], [0x4a4458, 0x2b2b30, 0xc98aa8, 0x2b2b30], [0x3d8a94, 0x26424a, 0xf4f1e8, 0xf4f1e8]],
    galabiya: [[0xeee6d2, 0, 0x7a2e1e, 0x5a3a22], [0x8fa8bc, 0, 0xf4f1e8, 0x3a2418], [0xb9a47c, 0, 0x4a3a28, 0x5a3a22], [0x5c6f82, 0, 0xe8dcc4, 0x3a2418], [0xf6f3ea, 0, 0x2e5f4a, 0x5a3a22], [0x7a8a62, 0, 0xf0e6d2, 0x3a2418]],
    kid: [[0xf2c230, 0x2f5f9e, 0xe63946, 0xe63946], [0xe63946, 0x2b3a63, 0xffffff, 0xffffff], [0x38a3d9, 0xf08a2a, 0xffe08a, 0xf2c230], [0x5cb85c, 0x4a5a8a, 0xffffff, 0xf08a2a], [0xff7fae, 0x7a5cbf, 0xffffff, 0xff7fae], [0xa66cd1, 0x3a8a8a, 0xffd23f, 0xffffff], [0xffffff, 0xd62839, 0x2f6fd0, 0x2f6fd0], [0x7fd4c4, 0x8a5a9a, 0xff8fb0, 0xffffff]]
  };
  var SCARF2 = [0xe9d8c4, 0xc98a9a, 0x3a8a86, 0x6d597a, 0xd9775a, 0x2f4560, 0xf0b8a0, 0x9ab58a, 0xf4f1e8, 0x7a3048];
  function paintFolk(m, kind, o) {
    var w = pick(WEAR[kind]); m.skin.color.setHex(pick(SKINS_P)); m.shirt.color.setHex(w[0]); m.pants.color.setHex(w[1] || 0x2b2b30); m.acc.color.setHex(w[2]); m.shoe.color.setHex(w[3]);
    m.hair.color.setHex(kind === 'hijab' ? pick(SCARF2) : kind === 'kid' ? pick([0x1b1310, 0x2a1a10, 0x4a2c16, 0x6a4320]) : kind === 'galabiya' ? pick([0x1b1310, 0x8a8a8a, 0xd8d8d4, 0x3a2418]) : kind === 'woman' ? pick([0x1b1310, 0x3a2012, 0x5a3218, 0x7a4a24]) : pick([0x1b1310, 0x2a1a10, 0x3a2418, 0x77777a]));
  }
  function dressPerson(p) {
    var kind = p.kind; paintFolk(p.mats, kind, p.o);
    p.root.scale.setScalar((kind === 'woman' || kind === 'hijab' ? 0.95 : kind === 'kid' ? 0.64 : 1.02) * rnd(0.95, 1.06));
    p.head.scale.setScalar(kind === 'kid' ? 1.34 : 1.1); p.head.position.y = kind === 'kid' ? 1.55 : 1.6; p.food.visible = false; phoneFood(p, false); p.look = 0; p.wave = 0; p.waver = false; p.rx = null; p.raced = false; p.rn = null; p.cover = 0; p.umb = 0; p.umbK = 0; p.sc = 0; p.pull = 0; p.md0 = null; p.bl = 0; p.legs[0].rotation.z = p.legs[1].rotation.z = 0; p.body.rotation.set(0, 0, 0); p.head.rotation.set(0, 0, 0); p.arms[0].rotation.set(0, 0, 0); p.arms[1].rotation.set(0, 0, 0); colourFar(p);
  }
  function phoneFood(p, on) { p.food.material = lam(on ? 0x15181f : 0xd9a45a); if (on) p.food.scale.set(0.5, 0.4, 2); else p.food.scale.set(1, 1, 1); }
  function personKind() { var r = Math.random(); return r < 0.3 ? 'man' : r < 0.5 ? 'galabiya' : r < 0.72 ? 'hijab' : 'woman'; }
  /* pose for this moment; when somebody stops walking the limbs ease into the standing pose (a quarter of a second) instead of snapping */
  function animPerson(p, dt, t) {
    var J = p.J || (p.J = p.legs.concat(p.knees, p.arms, p.elbows)), i;
    if (p.md0 !== p.mode) { p.bl = 0; if (dt > 0 && p.md0) { p.bl = 1; p.j0 = p.j0 || []; for (i = 0; i < 8; i++) p.j0[i] = J[i].rotation.x; } p.md0 = p.mode; }
    poseP(p, dt, t);
    if (p.bl > 0) { p.bl = Math.max(0, p.bl - dt * 4); var k = p.bl * p.bl * (3 - 2 * p.bl); if (k > 0) for (i = 0; i < 8; i++) J[i].rotation.x += (p.j0[i] - J[i].rotation.x) * k; }
  }
  function poseP(p, dt, t) {
    var L = p.legs, A = p.arms, K = p.knees, E = p.elbows, md = p.mode;
    if (md === 'run' || md === 'walk' || md === 'skip') {
      var run = md === 'run', sk = md === 'skip'; p.ph += dt * (run ? 11.5 : sk ? 8.5 : p.walk ? Math.max(3.2, Math.min(9, Math.abs(p.walk) / p.root.scale.x * (p.long ? 6.5 : 3.95))) : 6.0 * (p.spd || 1));   // the steps match the ground covered: no skating
      var s = Math.sin(p.ph), c = Math.cos(p.ph), am = run ? 0.9 : sk ? 0.75 : p.long ? 0.17 : 0.52, kb = run ? 1.5 : sk ? 1.35 : p.long ? 0.2 : 0.95;
      L[0].rotation.x = s * am - (run ? 0.2 : 0); L[1].rotation.x = -s * am - (run ? 0.2 : 0);
      K[0].rotation.x = 0.06 + Math.max(0, -c) * kb; K[1].rotation.x = 0.06 + Math.max(0, c) * kb;                         // the knee folds while the leg swings forward
      var aw = run ? 0.95 : sk ? 0.8 : 0.42; A[0].rotation.x = -s * aw; A[1].rotation.x = s * aw; E[0].rotation.x = run ? -1.5 : -0.28 - Math.max(0, s) * 0.45; E[1].rotation.x = run ? -1.5 : -0.28 - Math.max(0, -s) * 0.45;
      A[0].rotation.z = -0.07; A[1].rotation.z = 0.07;
      if (p.food.visible) { A[1].rotation.x = -0.5; E[1].rotation.x = -1.25; }
      p.body.position.y = (run ? 0.1 : sk ? 0.14 : 0.03) * Math.abs(run || sk ? c : s) - (run || sk ? 0 : 0.015); p.body.rotation.x = run ? 0.16 : 0.03; p.body.rotation.y = s * (run ? 0.1 : 0.07); p.body.rotation.z = c * 0.025;
      p.head.rotation.x = p.food.visible ? 0.3 : -Math.abs(s) * 0.03; p.head.rotation.z = -c * 0.02;
    } else {
      var br = Math.sin(t * 1.6 + p.ph), sh = Math.sin(t * 0.35 + p.ph * 3), ps = p.pose;
      L[0].rotation.z = L[1].rotation.z = 0; L[0].rotation.x = L[1].rotation.x = 0; K[0].rotation.x = p.long ? 0 : Math.max(0, sh) * 0.22; K[1].rotation.x = p.long ? 0 : Math.max(0, -sh) * 0.22; L[0].rotation.x = -K[0].rotation.x * 0.5; L[1].rotation.x = -K[1].rotation.x * 0.5;   // weight on one leg, the other knee relaxed
      p.body.position.y = 0; p.body.rotation.x = 0; p.head.rotation.x = br * 0.02;
      A[0].rotation.x = 0.04 + br * 0.03; A[1].rotation.x = 0.04 - br * 0.03; A[0].rotation.z = -0.08; A[1].rotation.z = 0.08; E[0].rotation.x = E[1].rotation.x = -0.22;
      if (md === 'eat') { var bt = Math.max(0, Math.sin(t * 1.3 + p.ph)); A[1].rotation.x = -0.45 - bt * 0.35; E[1].rotation.x = -1.35 - bt * 0.75; }                       // bites of the sandwich
      else if (md === 'phone') { A[1].rotation.x = -0.45; E[1].rotation.x = -1.35; A[1].rotation.z = -0.1; p.head.rotation.x = 0.34; if (ps === 1) { A[0].rotation.x = -0.4; E[0].rotation.x = -1.4; A[0].rotation.z = 0.1; } }
      else if (md === 'talk') {                                                                                                                                            // talking with the hands, nodding
        var g1 = Math.sin(t * 3.1 + p.ph), g2 = Math.sin(t * 2.2 + p.ph * 2); A[1].rotation.x = -0.4 + g1 * 0.18; E[1].rotation.x = -1.15 + g2 * 0.45; A[1].rotation.z = 0.12 + g1 * 0.1;
        if (ps === 1) { A[0].rotation.x = -0.35 - g1 * 0.15; E[0].rotation.x = -1.1 - g2 * 0.4; } else if (ps === 2) { A[0].rotation.x = 0.35; A[0].rotation.z = -0.62; E[0].rotation.x = -1.2; }
        p.head.rotation.x = Math.sin(t * 2.3 + p.ph) * 0.09; p.head.rotation.z = g2 * 0.05;
      }
      else if (md === 'serve') { A[0].rotation.x = -0.6 + Math.sin(t * 2.4 + p.ph) * 0.3; A[1].rotation.x = -0.6 + Math.sin(t * 2.4 + p.ph + 1.5) * 0.3; E[0].rotation.x = E[1].rotation.x = -0.75; }
      else if (md === 'kick') {                                                                   // kids' football: a real swing of the right leg as the ball arrives
        var kk = p.kick || 0; L[1].rotation.x = 0.35 - kk * 1.45; K[1].rotation.x = 0.75 * (1 - kk); L[0].rotation.x = -0.12; K[0].rotation.x = 0.25;
        A[0].rotation.x = -0.3 - kk * 0.7; A[1].rotation.x = 0.3 + kk * 0.5; A[0].rotation.z = -0.5; A[1].rotation.z = 0.5; E[0].rotation.x = E[1].rotation.x = -0.6; p.body.rotation.x = -kk * 0.14; p.body.position.y = Math.abs(Math.sin(t * 7 + p.ph)) * 0.03;
      }
      else if (md === 'hop') {                                                                    // skipping rope: knees tucked on every turn of the rope
        var hy2 = p.hopy || 0; p.body.position.y = hy2 * 0.36; L[0].rotation.x = L[1].rotation.x = -hy2 * 0.75; K[0].rotation.x = K[1].rotation.x = 0.15 + hy2 * 1.3; A[0].rotation.x = A[1].rotation.x = -0.2 - hy2 * 0.3; A[0].rotation.z = -0.35 - hy2 * 0.5; A[1].rotation.z = 0.35 + hy2 * 0.5; E[0].rotation.x = E[1].rotation.x = -0.9;
      }
      else if (md === 'sit') {                                                                    // on a café chair: a move on the backgammon board, a sip of tea, a word to the other one
        var ac = Math.max(0, Math.sin(t * 1.5 + p.ph)), up1 = p.pose === 2 ? ac : 0;
        L[0].rotation.x = -1.5; L[1].rotation.x = -1.44; L[0].rotation.z = -0.12; L[1].rotation.z = 0.12; K[0].rotation.x = 1.5; K[1].rotation.x = 1.38; p.body.position.y = -0.37;
        A[0].rotation.x = -0.55; E[0].rotation.x = -0.85; A[1].rotation.x = -0.62 - ac * 0.3 - up1 * 0.25; E[1].rotation.x = -0.8 - (p.pose === 2 ? ac * 1.35 : -ac * 0.35); p.head.rotation.x = p.pose === 2 ? 0.08 - ac * 0.12 : 0.24 + br * 0.05;
      }
      else if (md === 'lower') {                                                                  // hand over hand on the basket's rope, looking down at it
        var g3 = Math.sin(t * 3.4) * (p.pull || 0); A[0].rotation.x = -1.05 + g3 * 0.3; A[1].rotation.x = -1.05 - g3 * 0.3; E[0].rotation.x = -0.55 - g3 * 0.3; E[1].rotation.x = -0.55 + g3 * 0.3; A[0].rotation.z = 0.14; A[1].rotation.z = -0.14; p.head.rotation.x = 0.42;
      }
      else if (md === 'reach') {                                                                  // the grocer below: looks up at it, reaches for it when it arrives
        var rk = p.pull || 0; A[0].rotation.x = -0.2 - rk * 1.35; A[1].rotation.x = -0.2 - rk * 1.35; E[0].rotation.x = E[1].rotation.x = -0.35; p.head.rotation.x = -0.42 + rk * 0.3;
      }
      else if (md === 'kite') { var kp = Math.sin(t * 2.6 + p.ph); A[0].rotation.x = -1.9 + kp * 0.25; A[1].rotation.x = -2.25 - kp * 0.25; E[0].rotation.x = E[1].rotation.x = -0.35; p.head.rotation.x = -0.4; }
      else if (md === 'turn') {                                                                   // turning the rope: little circles with the forearms
        A[0].rotation.x = A[1].rotation.x = -0.55; E[0].rotation.x = -0.75 + Math.sin(t * 8.8 + p.ph) * 0.35; E[1].rotation.x = -0.75 + Math.sin(t * 8.8 + p.ph) * 0.35; p.body.position.y = Math.abs(Math.sin(t * 4.4 + p.ph)) * 0.02;
      }
      else if (ps === 1) { A[0].rotation.x = 0.35; A[0].rotation.z = -0.62; E[0].rotation.x = -1.25; }                                                                     // a hand on the hip
      else if (ps === 2 && !p.food.visible) { A[0].rotation.x = A[1].rotation.x = 0.5; A[0].rotation.z = 0.12; A[1].rotation.z = -0.12; E[0].rotation.x = E[1].rotation.x = -0.1; }                                   // hands clasped behind the back
      p.body.rotation.z = br * 0.01 + sh * 0.03; p.body.rotation.y = Math.sin(t * 0.3 + p.ph) * 0.05;
      p.body.scale.y = 1 + br * 0.005;
      if (md === 'talk' || md === 'idle') p.head.rotation.y += Math.sin(t * 0.55 + p.ph * 2.1) * 0.02;                                  // glances around
    }
    if (md === 'waiter') {                                                                        // one arm folded up under the tray, the other swinging
      p.ph += dt * 6.4; var ws = Math.sin(p.ph), wc = Math.cos(p.ph), wl = p.long ? 0.17 : 0.48; L[0].rotation.x = ws * wl; L[1].rotation.x = -ws * wl; K[0].rotation.x = 0.06 + Math.max(0, -wc) * wl * 1.6; K[1].rotation.x = 0.06 + Math.max(0, wc) * wl * 1.6;
      A[0].rotation.x = -ws * 0.4; E[0].rotation.x = -0.35; A[1].rotation.x = -0.6; E[1].rotation.x = -2.1; A[1].rotation.z = 0.12; p.body.position.y = 0;
    }
    if (p.cover > 0.01) { var cv = p.cover, ca = p.kind === 'kid' ? 0 : 1; A[ca].rotation.x += (-2.5 - A[ca].rotation.x) * cv; A[ca].rotation.z += ((ca ? -0.18 : 0.18) - A[ca].rotation.z) * cv; E[ca].rotation.x += (-0.95 - E[ca].rotation.x) * cv; p.head.rotation.x += 0.22 * cv; }   // rain: a hand (or a bag) held over the head
    if (p.umbK > 0.01) { var uk = p.umbK; A[1].rotation.x += (-0.72 - A[1].rotation.x) * uk; A[1].rotation.z += (-0.12 - A[1].rotation.z) * uk; E[1].rotation.x += (-1.55 - E[1].rotation.x) * uk; }                                      // the umbrella arm
    if (md === 'call') { var cw = Math.sin(t * 7 + p.ph); A[1].rotation.x = -2.55; A[1].rotation.z = 0.35 + cw * 0.4; E[1].rotation.x = -0.35; A[0].rotation.x = -0.75; E[0].rotation.x = -1.7; A[0].rotation.z = 0.25; p.body.rotation.x = 0.16; p.head.rotation.x = 0.3; }   // a mother at the balcony rail, waving her boy in
    if (p.wave > 0.01) { var wv = p.wave; A[1].rotation.x *= 1 - wv; A[1].rotation.z += (2.45 + Math.sin(t * 9 + p.ph) * 0.3 - A[1].rotation.z) * wv; E[1].rotation.x += (-0.2 - E[1].rotation.x) * wv; }
    if (p.sc > 0) {                                                                               // the dogs! a start, hands up, a hop back towards the wall
      var u9 = 1.1 - p.sc, sk9 = Math.min(1, u9 * 9) * Math.min(1, p.sc * 3); p.body.position.y += Math.sin(Math.min(1, u9 / 0.32) * Math.PI) * 0.22; p.body.rotation.x = -0.2 * sk9;
      for (var a9 = 0; a9 < 2; a9++) { A[a9].rotation.x += (-1.75 - A[a9].rotation.x) * sk9; A[a9].rotation.z += ((a9 ? 0.45 : -0.45) - A[a9].rotation.z) * sk9; E[a9].rotation.x += (-1.0 - E[a9].rotation.x) * sk9; }
    }
    // reaction to the runner flashing past: head turns to the road, some wave in surprise
    var hy = p.look * p.lookYaw; p.head.rotation.y += (hy - p.head.rotation.y) * Math.min(1, dt * 8);
  }
  function stripeTex(c1, c2) {
    return canvasTex(64, 16, function (g) { for (var i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * 8, 0, 8, 16); } }, true);
  }
  function createKiosk(s) {                 // newsstand / snack kiosk, opening faces the road (local -s*x)
    var k = new T.Group(), col = lam(0x2a9d8f), trim = lam(0xf4f1e8);
    box(0.06, 2.1, 1.7, lam(0x1f6f66), s * 0.45, 1.05, 0, k);                      // back wall (hollow booth so the shopkeeper shows through the window)
    box(0.95, 2.1, 0.06, col, 0, 1.05, -0.82, k); box(0.95, 2.1, 0.06, col, 0, 1.05, 0.82, k);
    box(0.06, 0.9, 1.7, col, -s * 0.45, 0.45, 0, k);                               // front below the counter
    box(0.06, 0.32, 1.7, col, -s * 0.45, 1.96, 0, k);                              // header above the window
    box(0.3, 0.08, 1.6, trim, -s * 0.6, 0.92, 0, k);                               // counter
    var aw = new T.Mesh(boxG(0.8, 0.06, 1.85), new T.MeshLambertMaterial({ map: stripeTex('#ffffff', '#d62839') })); aw.position.set(-s * 0.62, 2.05, 0); aw.rotation.z = s * 0.35; k.add(aw);
    box(1.0, 0.18, 1.75, trim, 0, 2.15, 0, k);
    var cols = [0xd62839, 0xffc83d, 0x3a7bd5, 0x7be0a0, 0xff8a3d, 0xffffff];
    for (var i = 0; i < 6; i++) box(0.18, 0.05 + (i % 3) * 0.03, 0.2, cols[i], -s * 0.62, 0.98 + (i % 2) * 0.03, -0.6 + i * 0.24, k);   // snacks & papers
    for (var j = 0; j < 4; j++) box(0.03, 0.3, 0.22, cols[(j + 2) % 6], -s * 0.49, 1.55, -0.5 + j * 0.33, k);                     // magazines on display
    box(0.9, 0.35, 0.05, lam(0xffc83d), -s * 0.1, 2.45, 0, k).rotation.y = Math.PI / 2;
    mergeByMaterial(k); mergeVC(k); k.userData.life = 'stall';
    return k;
  }
  function createFulCart(s) {                // ful medames cart: copper pot (qidra), bread, little umbrella
    var c = new T.Group(), wood = lam(0x9a6a3a), copper = new T.MeshStandardMaterial({ color: 0xc8743a, metalness: 0.75, roughness: 0.35 });
    box(0.75, 0.55, 1.5, lam(0x2a7bd5), 0, 0.72, 0, c);
    box(0.85, 0.06, 1.62, wood, 0, 1.02, 0, c);
    for (var w = -1; w <= 1; w += 2) { var wh = cyl(0.3, 0.3, 0.07, 0x2b2b30, s * 0.1, 0.3, w * 0.55, c, 14); wh.rotation.x = Math.PI / 2; wh.rotation.z = Math.PI / 2; }
    var pot = new T.Group(); pot.position.set(0, 1.05, -0.35); c.add(pot);
    cyl(0.2, 0.26, 0.42, copper, 0, 0.21, 0, pot, 16); sph(0.2, copper, 0, 0.44, 0, pot, 1, 0.55, 1); cyl(0.03, 0.03, 0.12, copper, 0, 0.58, 0, pot, 6); mergeByMaterial(pot);
    for (var b = 0; b < 4; b++) cyl(0.09, 0.09, 0.03, lam(0xe0b070), 0.05, 1.08 + b * 0.035, 0.35, c, 10);      // baladi bread stack
    for (var q = 0; q < 3; q++) cyl(0.05, 0.04, 0.06, lam(0xffffff), -s * 0.25, 1.08, 0.0 + q * 0.13, c, 8);    // little bowls
    cyl(0.025, 0.025, 1.5, 0x8a8a8a, s * 0.3, 1.8, 0.6, c, 6);
    var umb = new T.Mesh(new T.ConeGeometry(0.95, 0.35, 10), new T.MeshLambertMaterial({ map: stripeTex('#ffc83d', '#2a9d8f') })); umb.position.set(s * 0.3, 2.6, 0.6); c.add(umb);
    mergeByMaterial(c); mergeVC(c); c.userData.life = 'stall';
    return c;
  }
    /* rain covers: blue tarpaulins (مشمع) thrown over the ful cart and the market tables, tied down at the corners */
    var TARP_M = new T.MeshLambertMaterial({ vertexColors: true }), TARP_G = (function () {
      var B1 = 0x2468c8, B2 = 0x1c54a6, RO = 0xf0e2c0;
      function sheet(w, h, d, z) { var a = [[boxG(w, 0.05, d), B1, TRS(0, h, z)], [boxG(0.04, h, d), B2, TRS(-w / 2, h / 2, z)], [boxG(0.04, h, d), B2, TRS(w / 2, h / 2, z)], [boxG(w, h, 0.04), B2, TRS(0, h / 2, z - d / 2)], [boxG(w, h, 0.04), B2, TRS(0, h / 2, z + d / 2)]];
        for (var i = 1; i < 4; i++) a.push([boxG(w + 0.02, 0.06, 0.05), 0x3a80dc, TRS(0, h + 0.012, z - d / 2 + d * i / 4)]);                                     // folds
        a.push([boxG(w + 0.07, 0.025, 0.025), RO, TRS(0, h * 0.45, z + d / 2)], [boxG(w + 0.07, 0.025, 0.025), RO, TRS(0, h * 0.45, z - d / 2)], [boxG(0.025, 0.025, d + 0.05), RO, TRS(-w / 2 - 0.02, h * 0.45, z)], [boxG(0.025, 0.025, d + 0.05), RO, TRS(w / 2 + 0.02, h * 0.45, z)]); return a; }
      var cg = vcMerge(sheet(1.12, 0.74, 1.9, 0)), cp = cg.attributes.position; for (var v = 0; v < cp.count; v++) { var vy = cp.getY(v), tp = 1 - 0.3 * Math.max(0, Math.min(1, vy / 0.74)); cp.setX(v, cp.getX(v) * tp); cp.setZ(v, cp.getZ(v) * (tp * 0.5 + 0.5)); if (vy > 0.6) cp.setY(v, vy - 0.12 * Math.pow(Math.abs(cp.getZ(v)), 2)); } cg.computeVertexNormals();   // hangs loose: narrower on top, sagging at the ends
      return { cart: cg, stall: vcMerge(sheet(1.42, 0.42, 2.02, -2.5).concat(sheet(1.42, 0.42, 2.02, 0), sheet(1.42, 0.42, 2.02, 2.5))) };
    })();
  function buildGizaLife(scene) {
    function inst(geo, cap) { var m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ vertexColors: true }), cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(m); return m; }
    // the walking camel is the one from the crossing, let off the rope
    var lp0 = LOWP; LOWP = 2;                                                                   // seen from a few metres away at a run: light geometry
    var ob = buildObstacle('camel').mesh, cam = null, neck = null; ob.traverse(function (q) { if (q.name === 'cam') cam = q; if (q.name === 'neck') neck = q; });
    var legs = cam.children.filter(function (q) { return !q.isMesh; }), body = cam.children.filter(function (q) { return q.isMesh; })[0].geometry;
    neck.position.set(0, 0, 0); neck.rotation.set(0, 0, 0); neck.updateMatrixWorld(true);
    var NP = new T.Group(), n0 = neck.matrixWorld.clone().invert(); neck.traverse(function (q) { if (q.isMesh) { var m = new T.Mesh(q.geometry.clone().applyMatrix4(n0.clone().multiply(q.matrixWorld)), q.material); NP.add(m); } });
    var parts = []; NP.children.forEach(function (m) { parts.push(m.geometry); });
    var NG = joinVC(parts), HANG = [[0.05, 0.07, -0.12], [0.05, -0.07, -0.12]];
    var K = { body: inst(body, 32), neck: inst(NG, 32), legF: inst(legs[0].children[0].geometry, 64), legB: inst(legs[2].children[0].geometry, 64) };
    var UP = [-1.62, -0.16, -1.05, 0.35], UPL = [-1.62, 0.16, -1.05, -0.35];
    var V = {                                                                                   // who is there
      photo: visitor('man', { fit: 0, arm: [UP, UPL], hat: 0xe9d3a0, cam: 1, bag: 1, c: { shirt: 0x3fa7d6, pants: 0xcdb98c, skin: 0xf0c4a0, hair: 0x8a5a2a } }),
      point: visitor('woman', { fit: 1, arm: [[0, -0.07, -0.3], [-1.75, 0.25, -0.05]], hat: 0xf6ead0, band: 0xd8344a, shades: 1, neckCam: 1, c: { shirt: 0xff8a5c, pants: 0xf4f1e8, skin: 0xf3cdb0, hair: 0xc98a3a } }),
      selfie: visitor('woman', { fit: 0, arm: [[0, -0.5, -1.6], [-1.9, 0.12, -0.15]], hat: 0xf3e2b4, band: 0x2a7f9e, shades: 1, phone: 1, c: { shirt: 0xffd23f, acc: 0x2a7f9e, skin: 0xd99e74, hair: 0x2a1a10 } }),
      look: visitor('man', { fit: 1, arm: [[0, -0.07, -0.2], [-2.5, -0.35, -1.0, -0.5]], hat: 0xb98a54, band: 0x4a2f1a, bag: 1, neckCam: 1, c: { shirt: 0xf4f1e8, pants: 0x6b7f4a, skin: 0xe2ab84, hair: 0xb8b8b8 } }),
      guide: visitor('galabiya', { arm: [[0, -0.07, -0.15], [-1.95, 0.35, -0.1]], face: 1, turban: 1, c: { shirt: 0x8fb4d8 } }),
      lead: visitor('galabiya', { arm: [[0.1, -0.07, -0.25], [0.55, 0.2, -0.35]], face: 1, turban: 1, c: { shirt: 0xf3eee0 } }),
      rideA: visitor('man', { ride: 1, fit: 0, arm: [[-0.75, 0.12, -0.75], [-0.75, -0.12, -0.75]], hat: 0xe9d3a0, shades: 1, neckCam: 1, c: { shirt: 0x2fb39a, pants: 0xcdb98c, skin: 0xf0c4a0 } }),
      rideB: visitor('woman', { ride: 1, fit: 1, arm: [[-0.75, 0.12, -0.75], [0, 2.5, 0, 0.35]], hat: 0xf6ead0, band: 0xb03a8a, c: { shirt: 0xe84f8a, pants: 0x4a6a94, skin: 0xd99e74, hair: 0x3a2012 } })
    }, k; for (k in V) V[k] = inst(V[k], 18);
    LOWP = lp0; 
    var all = [K.body, K.neck, K.legF, K.legB]; for (k in V) all.push(V[k]);
    var A = new T.Matrix4(), B = new T.Matrix4(), LP = legs.map(function (l) { return l.position; });
    function put(m, M) { if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, M); }
    function camel(x, z, ry, ph, walk, rider) {
      var bob = walk ? Math.abs(Math.sin(ph)) * 0.05 : Math.sin(ph * 0.3) * 0.01, i;
      A.copy(TRS(x, bob, z, 0, ry, walk ? Math.sin(ph * 2) * 0.012 : 0)); put(K.body, A);
      put(K.neck, B.copy(TRS(0.78, 1.62, 0, 0, 0, 0.12 + (walk ? Math.sin(ph * 2 + 0.6) * 0.07 : Math.sin(ph * 0.35) * 0.06))).premultiply(A));
      for (i = 0; i < 4; i++) put(i < 2 ? K.legF : K.legB, B.copy(TRS(LP[i].x, LP[i].y - bob * 0.6, LP[i].z, 0, 0, walk ? Math.sin(ph + (i % 2 ? Math.PI : 0) + (i < 2 ? 0 : 0.45)) * 0.34 : 0)).premultiply(A));   // a camel paces: both legs of a side together
      if (rider) put(rider, B.copy(TRS(-0.02, 1.45, 0, 0, Math.PI / 2, 0)).premultiply(A));
    }
    var L = {
      dress: function (sd) {                                                                    // what is on this stretch of sand?
        var q = Math.random(), s = sd.s, d = Math.random() < 0.6 ? 1 : -1;
        sd.gz = q < 0.42 ? { t: 'walk', d: d, x: s * (8.3 + Math.random() * 1.8), z: -d * 2.4, ph: Math.random() * 6, a: Math.random() < 0.5 } : q < 0.66 ? { t: 'pose', x: s * (8.6 + Math.random() * 1.6), z: rnd(-2.5, 2.5), ph: Math.random() * 6 } : q < 0.9 ? { t: 'group', x: s * (8.4 + Math.random() * 1.8), z: rnd(-2.5, 2.5), ph: Math.random() * 6, a: Math.random() < 0.5 } : null;
        sd.palms.forEach(function (p) { if (sd.gz && p.visible) p.position.x = s * rnd(14, 19); });                                  // room for them between the palms and the road
      },
      begin: function () { all.forEach(function (m) { m.count = 0; }); },
      draw: function (sd, gz, dt, t) {
        var g = sd.gz, s = sd.s, F = Math.PI, tr = Math.sin(t * 0.8 + g.ph) * 0.12; g.ph += dt * (g.t === 'walk' ? 3.4 : 1);
        if (g.t === 'walk') {                                                                   // a little caravan: the camel man on foot, then two camels with visitors on their backs
          g.z += g.d * 1.05 * dt; var z = gz + g.z, ry = -g.d * F / 2;
          put(V.lead, A.copy(TRS(g.x, 0.02 + Math.abs(Math.sin(g.ph)) * 0.04, z + g.d * 3.0, 0, g.d > 0 ? 0 : F, Math.sin(g.ph) * 0.03)));
          camel(g.x + 0.1, z, ry, g.ph, true, g.a ? V.rideA : V.rideB); camel(g.x - 0.1, z - g.d * 3.7, ry, g.ph + 1.7, true, g.a ? V.rideB : V.rideA);
        } else if (g.t === 'pose') {                                                            // a camel standing for a photograph
          camel(g.x + s * 0.9, gz + g.z, s > 0 ? F * 0.86 : F * 0.14, g.ph, false, null);
          put(V.guide, A.copy(TRS(g.x + s * 2.7, 0, gz + g.z + 0.5, 0, -s * 0.5 + tr * 0.4)));
          put(V.selfie, A.copy(TRS(g.x - s * 0.35, 0, gz + g.z + 1.15, 0, -s * 0.35 + tr)));
          put(V.photo, A.copy(TRS(g.x - s * 0.7, 0, gz + g.z + 3.7, 0, F - s * 0.25 + tr * 0.3)));
        } else {                                                                                // visitors with their guide, turned towards the pyramids
          put(V.guide, A.copy(TRS(g.x + s * 0.2, 0, gz + g.z - 1.7, 0, -s * 0.9 + tr)));
          put(V.photo, A.copy(TRS(g.x - s * 0.7, 0, gz + g.z + 0.2, 0, F + s * 0.35 + tr * 0.4)));
          put(g.a ? V.point : V.look, A.copy(TRS(g.x + s * 0.35, 0, gz + g.z + 0.6, 0, F - s * 0.2 + tr * 0.7)));
          put(g.a ? V.look : V.selfie, A.copy(TRS(g.x + s * 1.5, 0, gz + g.z + 0.1, 0, g.a ? F - s * 0.3 : -s * 0.2)));
        }
      },
      end: function () { all.forEach(function (m) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = true; }); }
    };
    L.camelGeo = { body: body, neck: NG, legF: legs[0].children[0].geometry, legB: legs[2].children[0].geometry, LP: LP };
    return L;
  }
    var segs = [], GZ = buildGizaLife(scene);
    /* ================= stages 10-13: Qaitbay Citadel, Umm Kulthum Square, Luxor, Alexandria Corniche ================= */
    function nb(g, geo, c, x, y, z, rx, ry, rz) { var m = new T.Mesh(geo, mat(c)); m.position.set(x || 0, y || 0, z || 0); if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; }
    var nxBoards = {};
    function nxBoard(txt, sub, w, h, bg, fg, gold) {
      var key = txt + '|' + sub + '|' + w + '|' + h; if (nxBoards[key]) return nxBoards[key];
      var t = arTex(512, Math.round(512 * h / w), function (g, cw, ch) {
        g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
        g.strokeStyle = gold; g.lineWidth = 8; g.strokeRect(10, 10, cw - 20, ch - 20); g.lineWidth = 3; g.strokeRect(24, 24, cw - 48, ch - 48);
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
        if (sub) { fitText(g, txt, cw - 90, 86, '800'); g.fillText(txt, cw / 2, ch * 0.36); g.fillStyle = gold; fitText(g, sub, cw - 130, 42, '700'); g.fillText(sub, cw / 2, ch * 0.76); }
        else { fitText(g, txt, cw - 90, 110, '800'); g.fillText(txt, cw / 2, ch / 2 + 4); }
      });
      return (nxBoards[key] = new T.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: 0x303030 }));
    }
    var NXC = { stone: 0xd8c79a, stone2: 0xc9b583, stone3: 0xb9a97f, dark: 0x4a3f2c, sand: 0xe0be82, bronze: 0x7a5a30, gold: 0xe0b44c };
    /* a standing person, one merged mesh (promenade strollers, fishermen) */
    function nxPerson(shirt, pants, skin, hair, rod) {
      var p = new T.Group();
      nb(p, cylG(0.1, 0.09, 0.8, 7), pants, -0.1, 0.4, 0); nb(p, cylG(0.1, 0.09, 0.8, 7), pants, 0.1, 0.4, 0);
      nb(p, cylG(0.2, 0.23, 0.72, 9), shirt, 0, 1.15, 0); nb(p, sphG(0.17), skin, 0, 1.66, 0); nb(p, sphG(0.18), hair, 0, 1.72, -0.03, 0, 0, 0).scale.set(1, 0.7, 1);
      nb(p, cylG(0.055, 0.05, 0.62, 6), shirt, -0.27, 1.12, 0, 0, 0, 0.12); nb(p, cylG(0.055, 0.05, 0.62, 6), shirt, 0.27, 1.12, 0, 0, 0, -0.12);
      if (rod) { nb(p, cylG(0.018, 0.012, 3.0, 5), 0x6b4a2a, 0.15, 1.9, 1.1, 1.0, 0, 0); }
      mergeVC(p); return p;
    }
    /* ---- Qaitbay Citadel (Alexandria): square curtain wall, four round towers, tall keep with a small mosque on top, flag ---- */
    function nxFort(s) {
      var g = new T.Group(), W = NXC.stone, half = 11, i, j;
      nb(g, boxG(26, 1.6, 28), NXC.stone3, 0, -0.4, 0);
      nb(g, boxG(22, 5, 1.5), W, 0, 2.9, -half); nb(g, boxG(22, 5, 1.5), W, 0, 2.9, half); nb(g, boxG(1.5, 5, 22), W, -half, 2.9, 0); nb(g, boxG(1.5, 5, 22), W, half, 2.9, 0);
      for (i = -10; i <= 10; i += 2.2) { nb(g, boxG(1.0, 0.9, 1.0), W, i, 5.85, -half); nb(g, boxG(1.0, 0.9, 1.0), W, i, 5.85, half); nb(g, boxG(1.0, 0.9, 1.0), W, -half, 5.85, i); nb(g, boxG(1.0, 0.9, 1.0), W, half, 5.85, i); }
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {                        // round corner towers with crenellated tops
        var x = c[0] * half, z = c[1] * half;
        nb(g, cylG(2.7, 3.1, 9, 16), NXC.stone2, x, 4.9, z); nb(g, cylG(3.15, 2.8, 0.8, 16), W, x, 9.7, z); nb(g, cylG(2.5, 2.5, 0.3, 16), NXC.stone3, x, 10.2, z);
        for (j = 0; j < 8; j++) { var a = j * Math.PI / 4; nb(g, boxG(0.8, 0.8, 0.8), W, x + Math.cos(a) * 2.9, 10.5, z + Math.sin(a) * 2.9); }
        for (j = 0; j < 3; j++) nb(g, boxG(0.5, 1.3, 0.2), NXC.dark, x - c[0] * 0.2, 5 + j * 1.8, z - c[1] * 2.75);
      });
      nb(g, boxG(9, 11, 9), W, 0, 5.9, 0); nb(g, boxG(9.8, 0.7, 9.8), NXC.stone2, 0, 11.7, 0);   // the keep
      nb(g, boxG(6, 3.2, 6), NXC.stone2, 0, 13.6, 0); nb(g, boxG(6.6, 0.5, 6.6), W, 0, 15.4, 0);
      for (i = -2.7; i <= 2.8; i += 1.8) { nb(g, boxG(0.9, 0.8, 0.9), W, i, 15.9, -3.1); nb(g, boxG(0.9, 0.8, 0.9), W, i, 15.9, 3.1); nb(g, boxG(0.9, 0.8, 0.9), W, -3.1, 15.9, i); nb(g, boxG(0.9, 0.8, 0.9), W, 3.1, 15.9, i); }
      nb(g, cylG(1.5, 1.6, 1.4, 12), NXC.stone2, 0, 16.4, 0); nb(g, sphG(1.5), 0xe9dcb4, 0, 17.1, 0).scale.set(1, 0.8, 1);   // the little mosque dome
      nb(g, cylG(0.08, 0.08, 4.2, 6), 0x444444, 0, 19.2, 0);
      nb(g, boxG(0.12, 0.4, 1.9), 0xce1126, -0.0, 20.7, 1.0); nb(g, boxG(0.13, 0.4, 1.9), 0xffffff, 0, 20.3, 1.0); nb(g, boxG(0.14, 0.4, 1.9), 0x111111, 0, 19.9, 1.0);   // the flag
      for (i = -1; i <= 1; i++) for (j = 0; j < 2; j++) { nb(g, boxG(0.2, 1.7, 1.0), NXC.dark, -s * 4.55, 7.6 + j * 2.6, i * 2.7); nb(g, boxG(0.2, 1.6, 0.9), NXC.dark, 4.55 * -s, 13.4, i * 1.9); }
      nb(g, boxG(0.3, 3.4, 2.8), NXC.dark, -s * 11.3, 2.7, 0);                         // the gate
      // masonry: courses of darker stone round the walls, towers and keep, corner buttresses, arched windows and a pointed gate
      var CO = NXC.stone3, k2;
      for (k2 = 0; k2 < 4; k2++) { var by = 1.1 + k2 * 1.2; nb(g, boxG(22.1, 0.12, 1.6), CO, 0, by + 0.4, -half); nb(g, boxG(22.1, 0.12, 1.6), CO, 0, by + 0.4, half); nb(g, boxG(1.6, 0.12, 22.1), CO, -half, by + 0.4, 0); nb(g, boxG(1.6, 0.12, 22.1), CO, half, by + 0.4, 0); }
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { for (var r = 0; r < 6; r++) nb(g, cylG(2.78 + r * 0.04, 2.8 + r * 0.04, 0.14, 16), CO, c[0] * half, 1.0 + r * 1.45, c[1] * half); });
      for (k2 = 0; k2 < 5; k2++) nb(g, boxG(9.12, 0.14, 9.12), CO, 0, 1.6 + k2 * 2.05, 0);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { nb(g, boxG(0.9, 11.2, 0.9), NXC.stone2, c[0] * 4.55, 5.9, c[1] * 4.55); });
      for (i = -1; i <= 1; i++) for (j = 0; j < 2; j++) { var wy = 7.6 + j * 2.6; nb(g, cylG(0.5, 0.5, 0.2, 10), NXC.dark, -s * 4.55, wy + 0.85, i * 2.7, 0, 0, Math.PI / 2).scale.set(1, 1, 1); }
      nb(g, cylG(1.4, 1.4, 0.3, 12), NXC.dark, -s * 11.3, 4.4, 0, 0, 0, Math.PI / 2); nb(g, boxG(0.5, 0.3, 3.4), NXC.gold, -s * 11.4, 0.9, 0);          // the gate gets a round arch and a gold threshold
      for (i = 0; i < 26; i++) { var a2 = i * 2.399, rr2 = 14 + (i % 3) * 0.8; nb(g, boxG(1.7, 1.2, 1.7), 0xb3b0a6, Math.cos(a2) * rr2 * 0.95, -0.25 + (i % 2) * 0.3, Math.sin(a2) * rr2 * 1.02, i * 0.7, i * 1.3, i * 0.4); }   // breakwater blocks all round
      mergeVC(g); return g;
    }
    function nxQaitbaySign(s) {
      var m = new T.Mesh(new T.PlaneGeometry(9, 3.0), nxBoard('قلعة قايتباي', 'الإسكندرية', 9, 3.0, '#1d5a3e', '#fff6dc', '#e0b44c'));
      m.position.set(-s * 6.8, 9.3, 0); m.rotation.y = -s * Math.PI / 2 + s * 0.45; return m;
    }
    /* ---- Umm Kulthum statue: bronze figure, dark glasses, handkerchief in hand, on a stepped pedestal ---- */
    function nxStatue(s) {
      var g = new T.Group(), B = NXC.bronze, F = 0xa08048, HR = 0x35260f;
      nb(g, cylG(3.9, 4.1, 0.35, 20), 0xcdbf9a, 0, 0.17, 0); nb(g, cylG(3.1, 3.3, 0.35, 20), 0xdacdaa, 0, 0.5, 0);
      nb(g, boxG(2.3, 2.5, 2.3), 0xe8dfc4, 0, 1.95, 0); nb(g, boxG(2.5, 0.22, 2.5), NXC.gold, 0, 3.3, 0); nb(g, boxG(2.5, 0.22, 2.5), NXC.gold, 0, 0.78, 0);
      var st = new T.Group(); st.position.y = 3.4; st.scale.setScalar(1.35); g.add(st);
      function lt(pts, c, sg) { var m = nb(st, new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), sg || 20), c, 0, 0, 0); return m; }
      function limb(a, b, r0, r1, c) { var A = new T.Vector3(a[0], a[1], a[2]), D = new T.Vector3(b[0], b[1], b[2]).sub(A), m = nb(st, cylG(r1, r0, D.length(), 10), c, 0, 0, 0); m.position.copy(A).addScaledVector(D, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), D.normalize()); nb(st, sphG(r1 * 1.04), c, b[0], b[1], b[2]); }
      lt([[0, 0], [0.8, 0], [0.82, 0.08], [0.74, 0.3], [0.62, 0.85], [0.5, 1.45], [0.41, 1.85], [0.4, 1.95]], B); lt([[0.79, 0.02], [0.86, 0.05], [0.84, 0.17], [0.77, 0.2]], NXC.gold);     // long evening dress with a gold hem
      for (var fd = 0; fd < 10; fd++) { var fa = fd / 10 * 6.283; limb([Math.sin(fa) * 0.77, 0.14, Math.cos(fa) * 0.77], [Math.sin(fa) * 0.43, 1.75, Math.cos(fa) * 0.43], 0.045, 0.02, 0x7a5426); }   // folds of the skirt
      lt([[0.4, 1.9], [0.43, 2.1], [0.46, 2.4], [0.44, 2.6], [0.3, 2.78], [0.13, 2.86]], B).scale.z = 0.72; lt([[0.4, 1.86], [0.44, 1.9], [0.44, 1.98], [0.4, 2.02]], NXC.gold).scale.z = 0.86;
      nb(st, sphG(0.17), B, -0.4, 2.62, 0).scale.set(1, 0.85, 0.9); nb(st, sphG(0.17), B, 0.4, 2.62, 0).scale.set(1, 0.85, 0.9);
      limb([0, 2.78, 0], [0, 3.02, 0.02], 0.12, 0.105, F); for (var pn2 = 0; pn2 < 9; pn2++) { var pa2 = -1.25 + pn2 * 0.3125; nb(st, sphG(0.028, 6, 5), 0xf4ecd6, Math.sin(pa2) * 0.17, 2.8 - Math.cos(pa2) * 0.05, 0.05 + Math.cos(pa2) * 0.17); }   // pearl necklace
      nb(st, sphG(0.27), F, 0, 3.24, 0.02).scale.set(0.9, 1.12, 0.94); nb(st, sphG(0.15), F, 0, 3.06, 0.09).scale.set(1.15, 0.75, 0.95);                                                                // face and chin
      nb(st, sphG(0.29), HR, 0, 3.36, -0.075).scale.set(1.02, 0.92, 0.98); nb(st, sphG(0.17), HR, 0, 3.34, -0.36).scale.set(1.1, 1, 0.9); [-1, 1].forEach(function (e) { nb(st, sphG(0.1), HR, e * 0.22, 3.36, 0.06).scale.set(0.6, 1.5, 1.2);            // swept-back hair and a chignon
        nb(st, cylG(0.095, 0.095, 0.03, 14), 0x101012, e * 0.105, 3.25, 0.268, Math.PI / 2, 0, -e * 0.12).scale.set(1.08, 1, 0.82); nb(st, boxG(0.02, 0.025, 0.24), 0x101012, e * 0.225, 3.27, 0.15); nb(st, sphG(0.035, 7, 5), NXC.gold, e * 0.245, 3.11, 0.04); });   // her famous dark glasses, and earrings
      nb(st, boxG(0.06, 0.022, 0.025), 0x101012, 0, 3.27, 0.285); nb(st, sphG(0.036), F, 0, 3.165, 0.29).scale.set(0.8, 1.2, 0.9); nb(st, sphG(0.05), 0x8a4a34, 0, 3.055, 0.225).scale.set(1.35, 0.42, 0.5);
      limb([-0.44, 2.6, 0], [-0.62, 2.12, 0.1], 0.115, 0.085, B); limb([-0.62, 2.12, 0.1], [-0.42, 1.86, 0.4], 0.085, 0.06, B); nb(st, sphG(0.085), F, -0.38, 1.84, 0.46).scale.set(1.1, 0.8, 1.2);
      limb([0.44, 2.6, 0], [0.74, 2.28, 0.2], 0.115, 0.085, B); limb([0.74, 2.28, 0.2], [0.7, 2.62, 0.58], 0.085, 0.06, B); nb(st, sphG(0.085), F, 0.7, 2.69, 0.63).scale.set(0.9, 1.15, 0.9);                                                           // right hand raised, holding...
      [[0, 0.62, 0.17, 0], [0.09, 0.5, 0.12, 0.22], [-0.08, 0.54, 0.12, -0.18]].forEach(function (h) { nb(st, cylG(0.03, h[2], h[1], 7), 0xf9f5ea, 0.7 + h[0], 2.62 - h[1] / 2, 0.7, 0, 0, h[3]).scale.z = 0.35; });                                           // ...the handkerchief, hanging in folds
      mergeVC(st); mergeVC(g);
      var pl = new T.Mesh(new T.PlaneGeometry(2.0, 1.1), nxBoard('أم كلثوم', 'كوكب الشرق', 2.0, 1.1, '#1d4f3a', '#fff6dc', '#e0b44c'));
      pl.position.set(0, 1.95, 1.17); g.add(pl);
      var pb = new T.Mesh(new T.PlaneGeometry(2.0, 1.1), pl.material); pb.position.set(0, 1.95, -1.17); pb.rotation.y = Math.PI; g.add(pb);
      var out = new T.Group(); out.add(g); g.rotation.y = -s * Math.PI / 2 + s * 0.3; return out;
    }
    function nxGarden() {                                                           // plaza garden: round fountain with a spray, flower beds
      var g = new T.Group(), i;
      nb(g, cylG(3.0, 3.2, 0.7, 18), 0xdacdaa, 0, 0.35, 0); nb(g, cylG(2.6, 2.6, 0.2, 18), 0x4aa8c8, 0, 0.62, 0); nb(g, cylG(0.5, 0.7, 1.4, 10), 0xcdbf9a, 0, 1.2, 0); nb(g, cylG(1.2, 0.4, 0.3, 14), 0xdacdaa, 0, 2.0, 0);
      for (i = 0; i < 6; i++) { var a = i / 6 * 6.283; nb(g, cylG(0.06, 0.02, 1.6, 5), 0xcfeaf5, Math.cos(a) * 0.7, 2.5, Math.sin(a) * 0.7, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); }
      for (i = 0; i < 10; i++) { var b = i / 10 * 6.283; nb(g, sphG(0.45), 0x3f9d4a, Math.cos(b) * 4.6, 0.3, Math.sin(b) * 4.6).scale.set(1, 0.7, 1); nb(g, sphG(0.14), [0xff5d8f, 0xffc83d, 0xffffff][i % 3], Math.cos(b) * 4.6, 0.62, Math.sin(b) * 4.6); }
      mergeVC(g); return g;
    }
    /* ---- Luxor ---- */
    var STONE_L = 0xd4b884, STONE_D = 0xbf9f66;
    function nxRam() {                                                              // criosphinx: lion body, ram head with curled horns, little pharaoh between the paws; faces -x
      var g = new T.Group();
      nb(g, boxG(3.2, 0.3, 1.5), STONE_D, 0, 0.15, 0); nb(g, boxG(2.1, 0.95, 0.95), STONE_L, 0.3, 0.78, 0); nb(g, boxG(0.9, 0.7, 0.8), STONE_D, 1.0, 0.7, 0);
      nb(g, boxG(0.9, 0.35, 0.3), STONE_L, -0.95, 0.5, -0.28); nb(g, boxG(0.9, 0.35, 0.3), STONE_L, -0.95, 0.5, 0.28);
      nb(g, boxG(0.5, 0.5, 0.45), STONE_L, -0.85, 1.1, 0).rotation.z = 0; nb(g, sphG(0.34), STONE_L, -1.0, 1.35, 0).scale.set(1.25, 1, 0.9);
      nb(g, sphG(0.14), STONE_D, -1.3, 1.25, 0); nb(g, cylG(0.1, 0.12, 0.32, 6), STONE_D, -1.1, 1.68, 0.17, 0, 0, 1.2); nb(g, cylG(0.1, 0.12, 0.32, 6), STONE_D, -1.1, 1.68, -0.17, 0, 0, 1.2);
      nb(g, boxG(0.22, 0.5, 0.2), STONE_D, -1.18, 0.62, 0);
      mergeVC(g); return g;
    }
    function nxObelisk() {
      var g = new T.Group();
      nb(g, boxG(2.6, 0.7, 2.6), STONE_D, 0, 0.35, 0); nb(g, boxG(1.9, 0.5, 1.9), STONE_L, 0, 0.95, 0);
      nb(g, cylG(0.45, 0.8, 11.5, 4), 0xcf9d9a, 0, 7.0, 0, 0, Math.PI / 4, 0); nb(g, cylG(0, 0.45, 1.0, 4), NXC.gold, 0, 13.25, 0, 0, Math.PI / 4, 0);
      for (var i = 0; i < 7; i++) nb(g, boxG(0.16, 0.5, 0.05), 0x8a4f4a, 0, 3 + i * 1.3, 0.62 - i * 0.03);
      mergeVC(g); return g;
    }
    function nxColossus() {                                                         // seated pharaoh, 'Colossi of Memnon' style; faces -x
      var g = new T.Group();
      nb(g, boxG(5.2, 2.6, 3.4), STONE_D, 0, 1.3, 0); nb(g, boxG(3.6, 0.4, 3.0), STONE_L, 0.4, 2.8, 0);
      nb(g, boxG(1.8, 3.0, 2.4), STONE_L, 0.3, 4.4, 0); nb(g, boxG(1.6, 1.2, 0.9), STONE_L, -1.2, 3.6, -1.2); nb(g, boxG(1.6, 1.2, 0.9), STONE_L, -1.2, 3.6, 1.2);
      nb(g, boxG(0.8, 1.8, 0.9), STONE_L, -1.9, 1.9, -0.9); nb(g, boxG(0.8, 1.8, 0.9), STONE_L, -1.9, 1.9, 0.9);
      nb(g, sphG(0.75), STONE_L, 0.1, 6.5, 0).scale.set(1, 1.1, 0.9); nb(g, boxG(1.9, 0.5, 2.0), 0x2f5aa8, 0.1, 7.15, 0); nb(g, boxG(0.5, 1.8, 0.4), 0x2f5aa8, 0.15, 6.2, -0.95); nb(g, boxG(0.5, 1.8, 0.4), 0x2f5aa8, 0.15, 6.2, 0.95);
      mergeVC(g); return g;
    }
    function nxPylon(s) {                                                           // Karnak temple gateway: two sloping towers, flag masts, carved panels
      var g = new T.Group(), i;
      nb(g, boxG(5.5, 1.2, 14), STONE_D, 0, 0.6, 0);
      [-4.4, 4.4].forEach(function (z) { nb(g, boxG(4.6, 6, 5.4), STONE_L, 0, 4.2, z); nb(g, boxG(4.1, 6, 4.9), STONE_L, 0, 10.2, z); nb(g, boxG(4.5, 0.5, 5.2), STONE_D, 0, 13.3, z);
        nb(g, boxG(0.2, 3.2, 1.8), 0x8a6a3a, -s * 2.3, 7.5, z); nb(g, cylG(0.1, 0.1, 9, 6), 0x555555, -s * 2.6, 9.5, z + 1.9); nb(g, boxG(0.1, 1.6, 0.9), 0xce1126, -s * 2.6, 13.4, z + 2.4); });
      nb(g, boxG(4.6, 2.2, 3.5), STONE_L, 0, 11.5, 0); nb(g, boxG(0.3, 7, 3.2), 0x3a2f20, -s * 2.0, 3.8, 0);
      for (i = 0; i < 5; i++) nb(g, boxG(0.12, 0.7, 4.0), 0x8a6a3a, -s * 2.35, 3 + i * 1.7, -4.4);
      mergeVC(g); return g;
    }
    function nxColumns() {                                                          // Karnak hall: papyrus-bud columns under an architrave
      var g = new T.Group(), i;
      for (i = -2; i <= 2; i++) { var z = i * 3.2; nb(g, cylG(0.95, 1.1, 0.6, 12), STONE_D, 0, 0.3, z); nb(g, cylG(0.75, 0.95, 6.2, 12), STONE_L, 0, 3.7, z); nb(g, cylG(1.25, 0.8, 1.3, 12), STONE_L, 0, 7.4, z); nb(g, cylG(0.7, 0.9, 0.5, 8), STONE_D, 0, 4.2, z); }
      nb(g, boxG(2.4, 0.9, 17), STONE_D, 0, 8.4, 0);
      mergeVC(g); return g;
    }
    function nxDunes() { var g = new T.Group(); for (var i = 0; i < 3; i++) nb(g, sphG(5 + i * 1.4), [0xe3c488, 0xd8b576, 0xe9cf98][i], 13 + i * 5, -1.1, -5 + i * 5).scale.set(1.5, 0.28, 1.2); mergeVC(g); return g; }
    /* ---- Alexandria Corniche / sea edge ---- */
    function nxSeaWall(s, rail) {
      var g = new T.Group(), i;
      nb(g, boxG(2.4, 0.9, SEG + 0.04), 0xcdbf9a, s * (FACE + 1.0), -0.42, 0); nb(g, boxG(0.5, 0.12, SEG + 0.04), 0xe8dfc4, s * (FACE + 2.0), 0.04, 0);
      if (rail) { for (i = 0; i < 4; i++) nb(g, cylG(0.05, 0.05, 1.0, 6), 0x2e3238, s * (FACE + 2.0), 0.5, -SEG / 2 + 2 + i * 4); nb(g, boxG(0.07, 0.07, SEG + 0.04), 0x2e3238, s * (FACE + 2.0), 1.02, 0); nb(g, boxG(0.05, 0.05, SEG + 0.04), 0x2e3238, s * (FACE + 2.0), 0.55, 0); }
      mergeVC(g); return g;
    }
    function nxRocks(s) {
      var g = new T.Group();
      for (var i = 0; i < 7; i++) nb(g, boxG(1.3, 0.9, 1.3), 0xb3b0a6, s * (FACE + 2.8 + (i % 3) * 0.7), -0.3 + (i % 2) * 0.25, -SEG / 2 + 1.2 + i * 2.3, i * 0.9, i * 1.7, i * 0.5);
      mergeVC(g); return g;
    }
    function nxSwimmer(cap) {                                                       // head, cap, shoulders and outstretched arms: one merged mesh (one draw call)
      var g = new T.Group(), sk = pick([0xd9a27a, 0xc68a5e, 0xe8b88e]);
      nb(g, sphG(0.17), sk, 0, 0.2, 0); nb(g, sphG(0.18), cap, 0, 0.25, -0.01).scale.set(1, 0.75, 1);
      nb(g, boxG(0.42, 0.14, 0.26), sk, 0, 0.0, 0.05);
      nb(g, cylG(0.05, 0.045, 0.6, 6), sk, -0.25, 0.04, 0.3, Math.PI / 2 + 0.3, 0, 0); nb(g, cylG(0.05, 0.045, 0.6, 6), sk, 0.25, 0.04, 0.3, Math.PI / 2 - 0.3, 0, 0);
      mergeVC(g); return g;
    }
    var nxFloat = new T.Mesh(new T.TorusGeometry(0.34, 0.11, 8, 16), mat(0xff5d3f)); nxFloat.rotation.x = Math.PI / 2;
    function makeNx(s, field) {
      var R = new T.Group(); field.add(R);
      var nx = { root: R, s: s, swim: [], flo: [], fortSign: null };
      nx.wall = nxSeaWall(s, true); R.add(nx.wall);
      nx.rocks = nxRocks(s); R.add(nx.rocks);
      if (s > 0) { nx.fort = nxFort(s); nx.fort.position.set(FACE + 15, 0, 0); R.add(nx.fort); nx.fortSign = nxQaitbaySign(s); nx.fort.add(nx.fortSign); nx.fort.visible = false;
        [-5.2, 5.2].forEach(function (z) { var pst = new T.Mesh(boxG(0.4, 2.8, 0.4), mat(0x555555)); pst.position.set(-s * 6.4, 6.7, z * 0.7); nx.fort.add(pst); }); }
      nx.statue = nxStatue(s); nx.statue.position.set(s * (FACE + 7.5), 0, 0); R.add(nx.statue);
      nx.garden = nxGarden(); nx.garden.position.set(s * (FACE + 8), 0, 0); R.add(nx.garden);
      nx.lux = {};
      nx.lux.rams = new T.Group(); [-5.5, 0, 5.5].forEach(function (z) { var r = nxRam(); r.position.set(s * (FACE + 3.2), 0, z); if (s < 0) r.rotation.y = Math.PI; nx.lux.rams.add(r); }); R.add(nx.lux.rams);
      nx.lux.obelisk = nxObelisk(); nx.lux.obelisk.position.set(s * (FACE + 7), 0, 0); R.add(nx.lux.obelisk);
      nx.lux.colossus = new T.Group(); [-4.8, 4.8].forEach(function (z) { var c = nxColossus(); c.position.set(s * (FACE + 7.5), 0, z); if (s < 0) c.rotation.y = Math.PI; nx.lux.colossus.add(c); }); nx.lux.colossus.scale.setScalar(0.85); R.add(nx.lux.colossus);
      nx.lux.pylon = nxPylon(s); nx.lux.pylon.position.set(s * (FACE + 10), 0, 0); R.add(nx.lux.pylon);
      var pb = new T.Mesh(new T.PlaneGeometry(6.5, 1.6), nxBoard('معبد الكرنك', '', 6.5, 1.6, '#3a2a18', '#f2d27a', '#c9a24a')); pb.position.set(-s * 2.5, 15.2, 0); pb.rotation.y = -s * Math.PI / 2 + s * 0.4; nx.lux.pylon.add(pb);
      nx.lux.columns = nxColumns(); nx.lux.columns.position.set(s * (FACE + 6), 0, 0); R.add(nx.lux.columns);
      nx.dunes = nxDunes(); nx.dunes.scale.x = s; R.add(nx.dunes); nx.dunes.position.x = s * FACE;
      nx.people = []; var cols = [[0xd9534f, 0x2f4a7a], [0x4a8f6a, 0x3a3a3a], [0xf2c14e, 0x2b2b30], [0x3a7bd5, 0x6b5a3a], [0xf0eee6, 0x3a4a6a], [0xc24a7a, 0x2b2b30], [0xe0e0d0, 0x4a3a2a]];
      for (var i = 0; i < 7; i++) { var pp = nxPerson(cols[i][0], cols[i][1], pick([0xd9a27a, 0xc68a5e, 0xe8b88e]), pick([0x2a1c10, 0x3a2a1a, 0x111111]), i >= 5); pp.visible = false; R.add(pp); nx.people.push(pp); }
      for (var k = 0; k < 4; k++) { var sw = nxSwimmer(pick([0xff5d3f, 0xffd23f, 0x3a7bd5, 0xffffff])); sw.visible = false; R.add(sw); nx.swim.push({ g: sw, ph: Math.random() * 6.28 }); }
      nx.boat = makeBoat(s); nx.boat.visible = false; R.add(nx.boat);
      nx.ring = nxFloat.clone(); nx.ring.visible = false; R.add(nx.ring);
      return nx;
    }
    var SEAY = -0.55, BOATY = -0.2, NXF = { cool: 0 };
    function nxApply(sd, kind) {
      var nx = sd.nx, s = sd.s, k, i, sea = kind === 'sea', cor = kind === 'corniche', plz = kind === 'plaza', snd = kind === 'sand';
      sd.fPlane.position.y = 0; sd.fPlane.position.x = s * (ROAD_W / 2 + 15.4 + ((sea || cor) ? 2.2 : 0));   // (it used to sit below the flat ground sheet, which hid every wave)
      nx.wall.visible = sea || cor; nx.rocks.visible = sea;
      if (nx.fort) { if (sea) { if (NXF.cool <= 0) { nx.fort.visible = true; NXF.cool = 3; } else { nx.fort.visible = false; NXF.cool--; } } else nx.fort.visible = false; }
      var sdw = plz && Math.random() < 0.85; nx.statue.visible = sdw; nx.garden.visible = plz && !sdw;
      for (k in nx.lux) nx.lux[k].visible = false;
      nx.dunes.visible = snd;
      if (snd) { var v = pick(['rams', 'rams', 'rams', 'obelisk', 'colossus', 'pylon', 'columns', 'columns']); nx.lux[v].visible = true; }
      nx.people.forEach(function (p) { p.visible = false; });
      nx.swim.forEach(function (w) { w.g.visible = false; }); nx.boat.visible = false; nx.ring.visible = false;
      if (cor) {
        for (i = 0; i < nx.people.length; i++) { var p = nx.people[i]; if (Math.random() < 0.8) { p.visible = true; var fish = i >= 5; p.position.set(s * (FACE + (fish ? 1.7 : rnd(0.5, 1.6))), 0, -6.4 + i * 1.9 + rnd(-0.5, 0.5)); p.rotation.y = s * Math.PI / 2; } }
        var ns = 3 + ((Math.random() * 2) | 0);
        for (i = 0; i < nx.swim.length; i++) { var w = nx.swim[i]; w.g.visible = i < ns; w.g.scale.setScalar(1.7); w.g.position.set(s * (FACE + 3.8 + rnd(0, 5)), SEAY + 0.1, -6.5 + i * 3.6 + rnd(-0.8, 0.8)); w.g.rotation.y = s > 0 ? rnd(-0.5, 0.5) : Math.PI + rnd(-0.5, 0.5); w.ph = Math.random() * 6.28; }
        nx.ring.visible = Math.random() < 0.5; nx.ring.position.set(s * (FACE + rnd(4, 8)), SEAY + 0.05, rnd(-6, 6));
        nx.boat.visible = Math.random() < 0.5; nx.boat.scale.setScalar(1.7); nx.boat.position.set(s * (FACE + rnd(12, 18)), BOATY, rnd(-5, 5)); nx.boat.rotation.y = rnd(-0.3, 0.3);
      } else if (sea) {
        nx.boat.visible = Math.random() < 0.45; nx.boat.scale.setScalar(1.45); nx.boat.position.set(s * (FACE + rnd(5.5, 9)), BOATY, rnd(-5, 5)); nx.boat.rotation.y = rnd(-0.2, 0.2);
        var f0 = nx.people[5]; f0.visible = Math.random() < 0.6; f0.position.set(s * (FACE + 1.5), 0, rnd(-5, 5)); f0.rotation.y = s * Math.PI / 2;
      }
      if (sea || cor || (plz && sdw)) sd.palms.forEach(function (p) { p.visible = false; });
    }
    var bunting = [0xff5d8f, 0xffc83d, 0x4aa8ff, 0x7be0a0, 0xff8a3d, 0xffffff];
    var VINES = [[0xd92a7a, 0xf04a94, 0xc21d68], [0xe8482c, 0xf27a3a], [0xb23ad0, 0x8f2fb4]].map(function (c, i) { return Flora.climber(c, [4.6, 5.4, 4.2][i]); });
    var BED_G = [[0xe8344a, 0xff7a8a], [0xffc21a, 0xffe25a], [0xff6fb0, 0xffb4d6], [0xffffff, 0xfff3c4], [0xa066e0, 0xc9a2f0]].map(Flora.flowerBed), POT_G = [[0xff5d8f], [0xffc83d], [0xffffff, 0xff8fb0]].map(Flora.pot);
    var VERGE_G = {}; ['grass', 'dry', 'wheat', 'maize'].forEach(function (k) { VERGE_G[k] = Flora.verge(k, SEG); });
    var VERGE_OF = { crop: 'maize', wheat: 'wheat', canal: 'grass', airport: 'grass', rail: 'dry', desert: 'dry', suez: 'dry' };
    var lampHalo = new T.MeshBasicMaterial({ color: 0xffd78a, transparent: true, opacity: 0.02, depthWrite: false, blending: T.AdditiveBlending });
    var WALL_G = (function () {                                             // unit box whose walls darken towards the pavement and under the cornice (soft contact shading)
      var g = new T.BoxGeometry(1, 1, 1, 1, 8, 1), p = g.attributes.position, c = []; for (var i = 0; i < p.count; i++) { var y = p.getY(i) + 0.5, k = Math.min(1, 0.6 + y * 1.5) * (y > 0.99 ? 0.8 : 1); c.push(k * 1.04, k, k * (0.93 + 0.07 * k)); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; })();
    function makeSide(s, z) {
      var grp = new T.Group(); grp.position.z = z; scene.add(grp);
      var b = new T.Mesh(WALL_G, wallMats[9][0]); grp.add(b);
      var roof = new T.Mesh(boxG(1, 1, 1), trimMats[0]); grp.add(roof);                      // cornice / parapet
      var gable = new T.Mesh(prismG, roofMats[0]); grp.add(gable);                            // pitched roof (small houses)
      var door = new T.Mesh(boxG(0.1, 2.2, 1.3), doorMat); door.position.set(s * (FACE - 0.03), 1.1, 1.5); grp.add(door);
      var bal = { 13: makeBalconies(s, 13, grp), 18: makeBalconies(s, 18, grp) };
      var awn = new T.Mesh(boxG(1, 0.1, SEG - 0.6), awnMats[0]); awn.position.set(s * (ROAD_W / 2 + 2.4 - 0.5), 3.2, 0); awn.rotation.z = s * 0.18; grp.add(awn);
      var shop = new T.Mesh(boxG(0.1, 2.2, SEG - 2), shopMats[0]); shop.position.set(s * (ROAD_W / 2 + 2.45), 1.5, 0); grp.add(shop);
      LOWP = 2; var lamp = new T.Group(); lamp.position.set(s * (ROAD_W / 2 + 0.7), 0, 0); grp.add(lamp);
      // classic Egyptian street lamp: flared cast-iron foot, ringed pole, curved arm over the road, a glass lantern with a cap and a soft glow
      var LP = 0x2c3636, LG = 0xb48c3a, glass = new T.MeshBasicMaterial({ color: 0xffeaa8 });
      cyl(0.2, 0.27, 0.22, LP, 0, 0.11, 0, lamp, 10); cyl(0.12, 0.2, 0.5, LP, 0, 0.45, 0, lamp, 10); cyl(0.13, 0.13, 0.06, LG, 0, 0.72, 0, lamp, 10);
      cyl(0.06, 0.1, 4.0, LP, 0, 2.7, 0, lamp, 8); cyl(0.115, 0.115, 0.07, LG, 0, 1.4, 0, lamp, 10); cyl(0.1, 0.1, 0.07, LG, 0, 3.9, 0, lamp, 10);
      sph(0.1, LG, 0, 4.7, 0, lamp);
      var arm = new T.Mesh(new T.TorusGeometry(0.4, 0.034, 6, 10, Math.PI / 2), mat(LP)); arm.position.set(-s * 0.4, 4.65, 0); if (s < 0) arm.rotation.y = Math.PI; lamp.add(arm);
      cyl(0.015, 0.1, 0.16, LP, -s * 0.4, 5.1, 0, lamp, 8); sph(0.035, LG, -s * 0.4, 5.2, 0, lamp);          // cap and finial
      cyl(0.18, 0.12, 0.06, LG, -s * 0.4, 5.0, 0, lamp, 8); sph(0.17, glass, -s * 0.4, 4.84, 0, lamp, 1, 1.25, 1); cyl(0.1, 0.13, 0.06, LP, -s * 0.4, 4.66, 0, lamp, 8);
      LOWP = false; var halo = sph(0.62, lampHalo, -s * 0.4, 4.84, 0, lamp); halo.renderOrder = 2; LOWP = false;
      var tree = new T.Group(); tree.position.set(s * (ROAD_W / 2 + 1.3), 0.28, 4); grp.add(tree);
      // street trees (see flora.js): 8 Egyptian species plus a date palm; geometry is shared by every segment, one kind is shown at a time
      var treeKinds = Flora.TREES.map(function (K, i) { var tm = Flora.mesh(Flora.tree(i)); tree.add(tm); tm.visible = false; return tm; });
      var stPalm = Flora.mesh(Flora.palm(s > 0 ? 0 : 2)); tree.add(stPalm); stPalm.visible = false; treeKinds.push(stPalm);
      var treeW = Flora.TREES.map(function (K) { return K.w; }).concat([14]);
      var tree2 = new T.Group(); tree2.position.set(s * (ROAD_W / 2 + 1.75), 0.28, 7.4); grp.add(tree2);                 // a second tree at the joint between two buildings
      var tree2Kinds = treeKinds.map(function (k) { var c = k.clone(); tree2.add(c); return c; });
      var vine = Flora.mesh(VINES[0]); vine.visible = false; grp.add(vine);
      // roadside flower patches: 5 colour schemes, 3 small beds each; one scheme (or none) per segment
      var flw = new T.Group(); flw.position.set(s * (ROAD_W / 2 + 1.05), 0.28, 0); grp.add(flw);
      var flwKinds = BED_G.map(function (g) { var fg = Flora.mesh(g); flw.add(fg); fg.visible = false; return fg; });
      var bin = new T.Group(); bin.position.set(s * (ROAD_W / 2 + 2.1), 0.28, -4.5); grp.add(bin);   // pot plants by the shop doors
      bin.add(Flora.mesh(POT_G[(segs.length >> 1) % POT_G.length]));
      var roofTop = new T.Group(); grp.add(roofTop);                                         // rooftop water tank, dish and hut
      var tank = new T.Group(); roofTop.add(tank); cyl(0.7, 0.7, 1.2, tankMat, 0, 1.2, 0, tank, 12); cyl(0.04, 0.04, 0.6, legMat, -0.4, 0.3, 0.3, tank, 5); cyl(0.04, 0.04, 0.6, legMat, 0.4, 0.3, -0.3, tank, 5); cyl(0.04, 0.04, 0.6, legMat, 0.4, 0.3, 0.3, tank, 5); cyl(0.04, 0.04, 0.6, legMat, -0.4, 0.3, -0.3, tank, 5); mergeVC(mergeByMaterial(tank));
      var dish = new T.Group(); roofTop.add(dish); dish.position.set(2, 0, 3); cyl(0.03, 0.03, 0.8, legMat, 0, 0.4, 0, dish, 5); var dsh = sph(0.4, dishMat, 0, 0.95, 0, dish, 1, 0.35, 1); dsh.rotation.x = -0.8; mergeVC(mergeByMaterial(dish));
      var hut = new T.Group(); roofTop.add(hut); hut.position.set(-1.5, 0, -4); box(1.8, 1.3, 1.6, hutMat, 0, 0.65, 0, hut); box(2, 0.1, 1.8, 0x8c8472, 0, 1.35, 0, hut); mergeVC(mergeByMaterial(hut));
      // village roofs: a mud dovecote (برج حمام), a heap of straw, and rebar left sticking up for "the next floor"
      var dove = new T.Group(); roofTop.add(dove); cyl(0.7, 1.05, 2.4, doveMat, 0, 1.2, 0, dove, 10); cyl(0.05, 0.75, 0.8, doveMat, 0, 2.8, 0, dove, 10);
      for (var dh = 0; dh < 10; dh++) { var da = dh * 1.3; sph(0.08, doveHole, Math.cos(da) * (0.95 - (dh % 3) * 0.1), 0.6 + (dh % 3) * 0.6, Math.sin(da) * (0.95 - (dh % 3) * 0.1), dove); }
      for (var dp = 0; dp < 4; dp++) box(1.8, 0.04, 0.04, 0x6b4a2a, 0, 0.9 + dp * 0.45, 0, dove).rotation.y = dp * 0.8;   // perches
      mergeVC(mergeByMaterial(dove));
      var straw = new T.Group(); roofTop.add(straw); sph(1.0, strawMat, 0, 0.1, 0, straw, 1.4, 0.55, 1.6); mergeByMaterial(straw);
      var rebar = new T.Group(); roofTop.add(rebar); for (var rb = 0; rb < 6; rb++) cyl(0.025, 0.025, 1.1, rebarMat, (rb % 2 ? 1 : -1) * 1.6, 0.55, -5 + (rb >> 1) * 5, rebar, 4); mergeByMaterial(rebar);
      // Arabic shop board and blue street-name plaque (materials picked per stage in randomize)
      var sign = new T.Mesh(signG, shopMats[0]); sign.position.set(s * (ROAD_W / 2 + 1.75), 2.6, 0); sign.rotation.y = -s * Math.PI / 2 + s * 0.3; sign.visible = false; grp.add(sign);   // angled towards the camera behind the runner, one end flush with the wall
      var bill = new T.Group(); bill.visible = false; grp.add(bill);
      var billFace = new T.Mesh(billG, billMats[0]); billFace.position.y = 3.1; bill.add(billFace);
      cyl(0.09, 0.09, 3.2, 0x555a62, -2.4, 1.6, -0.05, bill, 6); cyl(0.09, 0.09, 3.2, 0x555a62, 2.4, 1.6, -0.05, bill, 6); box(7.8, 0.12, 0.2, 0x3a3f46, 0, 4.88, -0.05, bill);
      var plaque = new T.Mesh(plaqueG, shopMats[0]); plaque.position.set(s * (FACE - 0.03), 3.95, 6.4); plaque.rotation.y = -s * Math.PI / 2; plaque.visible = false; grp.add(plaque);
      // open countryside instead of a building: field / canal / wheat, palms, a boat or straw stacks
      var field = new T.Group(); field.visible = false; field.position.y = 0.26; grp.add(field);   // level with the sidewalk, so no kerb face is needed
      var fPlane = new T.Mesh(fieldG, fieldMats.crop); fPlane.rotation.x = -Math.PI / 2; fPlane.position.set(s * (ROAD_W / 2 + 2.4 + 13), 0.0, 0); field.add(fPlane);
      var water = new T.Mesh(waterG, waterMat); water.rotation.x = -Math.PI / 2; water.position.set(s * (FACE + 4.2), 0.02, 0); field.add(water);
      var reedA = new T.Mesh(reedG, ballMat); reedA.scale.x = s; field.add(reedA);   // mirrored for the left side
      var boat = makeBoat(s); boat.position.set(s * (FACE + 4.2), 0.02, 0); field.add(boat);
      var suez = new T.Group(); suez.visible = false; field.add(suez);                                   // Suez Canal stage: a wide blue channel with ships, rock banks and a quay crane
      var sWater = new T.Mesh(suezWaterG, suezWaterMat); sWater.rotation.x = -Math.PI / 2; sWater.position.set(s * (FACE + 10.2), 0.03, 0); suez.add(sWater);
      suez.add(new T.Mesh(new T.BoxGeometry(1.2, 0.4, SEG + 0.04), new T.MeshLambertMaterial({ color: 0x8b8576 }))); suez.children[1].position.set(s * (FACE + 2.5), 0.12, 0);
      suez.add(new T.Mesh(new T.BoxGeometry(1.2, 0.4, SEG + 0.04), new T.MeshLambertMaterial({ color: 0x8b8576 }))); suez.children[2].position.set(s * (FACE + 17.9), 0.12, 0);
      var suezShips = SHIP_PROTOS.map(function (pr) { var sh = pr.clone(); sh.position.set(s * (FACE + 8.4), -0.85, 0); sh.visible = false; suez.add(sh); return sh; });
      var suezCrane = CRANE_PROTO.clone(); suezCrane.visible = false; suez.add(suezCrane);
      var suezLight = LIGHT_PROTO.clone(); suezLight.visible = false; suez.add(suezLight);
      var suezStack = STACK_PROTO.clone(); suezStack.visible = false; suez.add(suezStack);
      var suezBuoys = [BUOY_R.clone(), BUOY_G.clone()]; suezBuoys.forEach(function (bu) { bu.visible = false; suez.add(bu); });
      var suezFlag = new T.Group(); suez.add(suezFlag); cyl(0.05, 0.05, 4.2, 0xc9ced6, 0, 2.1, 0, suezFlag, 6);
      var egFlag = new T.Mesh(new T.PlaneGeometry(1.5, 1.0), new T.MeshLambertMaterial({ map: EG_FLAG_TEX, side: T.DoubleSide })); egFlag.position.set(0.76, 3.6, 0); suezFlag.add(egFlag); suezFlag.visible = false;
      var stacks = [stackProto.clone(), stackProto.clone(), stackProto.clone(), stackProto.clone()]; stacks.forEach(function (k) { field.add(k); });
      var verge = Flora.mesh(VERGE_G.grass); verge.scale.x = s; field.add(verge);
      var palms = [palmProtos[0].clone(), palmProtos[1].clone()]; palms.forEach(function (p) { field.add(p); });
      var stBobs = [];
      function stad2(k) { var a = STAD_P[s].ahly[k].clone(), z = STAD_P[s].zamalek[k].clone(); a.visible = z.visible = false; field.add(a); field.add(z); [a, z].forEach(function (g) { g.children.forEach(function (c) { if (c.userData && c.userData.bob != null) stBobs.push(c); }); }); return { a: a, z: z, set: function (v, club) { a.visible = v && club !== 'zamalek'; z.visible = v && club === 'zamalek'; } }; }
      var stStand = stad2('stand'), stPitch = stad2('pitch'), stFans = stad2('fans');
      var rail = new T.Group(); rail.visible = false; field.add(rail);                                  // railway beside the road: ballast, sleepers, rails, an overhead-wire mast and a signal
      var RXS = s * (FACE + 7.8);
      box(4.4, 0.12, SEG + 0.04, 0x8f897c, RXS, 0.06, 0, rail);
      for (var rq = 0; rq < 16; rq++) box(2.3, 0.08, 0.28, 0x4a3a2c, RXS, 0.16, -SEG / 2 + 0.5 + rq, rail);
      box(0.1, 0.14, SEG + 0.04, 0x9aa0a8, RXS - 0.72, 0.27, 0, rail); box(0.1, 0.14, SEG + 0.04, 0x9aa0a8, RXS + 0.72, 0.27, 0, rail);
      cyl(0.1, 0.12, 7.2, 0x666b73, RXS + s * 2.5, 3.6, -4, rail, 6); box(3.2, 0.12, 0.14, 0x666b73, RXS + s * 0.9, 6.9, -4, rail); box(0.04, 0.04, SEG + 0.04, 0x1e1e22, RXS, 6.4, 0, rail);
      cyl(0.05, 0.05, 3.2, 0x555a62, RXS - s * 2.2, 1.6, 5.5, rail, 6); sph(0.14, 0xd62839, RXS - s * 2.2, 3.15, 5.5, rail); sph(0.1, 0x2fa86b, RXS - s * 2.2, 2.85, 5.5, rail);
      var rrGrp = new T.Group(); rrGrp.visible = false; grp.add(rrGrp); var rrails = new T.Group(); rrGrp.add(rrails);
      var railRoad = new T.Mesh(RR_GEO[s], RR_MAT); railRoad.position.set(s * ROAD_W / 4, 0.015, 0); railRoad.rotation.x = -Math.PI / 2; rrGrp.add(railRoad);   // the road itself becomes a railway: ballast, sleepers, three double tracks
      for (var rl2 = -1; rl2 <= 1; rl2++) for (var rr2 = -1; rr2 <= 1; rr2 += 2) { var rx2 = rl2 * LANE + rr2 * 0.72; if (rx2 * s > 0) box(0.1, 0.1, SEG + 0.04, 0xaab0b8, rx2, 0.06, 0, rrails); }   // raised steel rails
      mergeVC(mergeByMaterial(rrails));
      mergeVC(mergeByMaterial(rail));
      var plat = PLAT_P[s].clone(); plat.visible = false; field.add(plat);
      var nx = makeNx(s, field);
      var air = new T.Group(); air.visible = false; field.add(air);
      var rw = new T.Mesh(AIR.rwG, AIR.rwMat); rw.rotation.x = -Math.PI / 2; rw.position.set(s * AIR_X, 0.02, 0); air.add(rw);
      var fence = new T.Mesh(AIR.fenceG, AIR.fenceMat); fence.rotation.y = Math.PI / 2; fence.position.set(s * (FACE + 0.6), 1.2, 0); air.add(fence);
      var fposts = new T.Group(); for (var fq = 0; fq < 4; fq++) cyl(0.05, 0.05, 2.6, 0x8a9099, s * (FACE + 0.6), 1.3, -SEG / 2 + 2 + fq * 4, fposts, 5);
      box(0.04, 0.04, SEG, 0x8a9099, s * (FACE + 0.6), 2.45, 0, fposts); mergeByMaterial(fposts); air.add(fposts);
      var airTower = AIR.tower.clone(), airTerm = AIR.term[s].clone(), airPlane = AIR.plane.clone(); air.add(airTower); air.add(airTerm); air.add(airPlane);
      airTower.position.set(s * (FACE + 5), 0, 0); airTerm.position.set(s * (FACE + 5.3), 0, 0); airPlane.position.set(s * AIR_X, 2.4, 0); airPlane.scale.setScalar(0.75);
      var pyr = new T.Group(); pyr.visible = false; field.add(pyr);                         // Giza: limestone-block pyramids with a pale capstone, and the Sphinx (lion body, paws, nemes headdress)
      [[27, 44, 0, 0xe3c487], [19, 21, 3, 0xdcbb7c], [9, 17, -3, 0xd8b673]].forEach(function (q) {
        var pm = new T.Mesh(cylG(0, q[0], q[0] * 1.12, 4), PYR_MAT); pm.position.set(s * (FACE + q[1]), q[0] * 0.56, q[2]); pm.rotation.y = Math.PI / 4; pyr.add(pm);
        var cap = new T.Mesh(cylG(0, q[0] * 0.16, q[0] * 0.18, 4), lam(0xf1e2b8)); cap.position.set(s * (FACE + q[1]), q[0] * 1.12 - q[0] * 0.09, q[2]); cap.rotation.y = Math.PI / 4; pyr.add(cap);
      });
      var sphx = new T.Group(), SB = lam(0xd6b573), SD = lam(0xc19a58), SN = lam(0x2f5aa8);
      box(2.6, 1.8, 6.4, SB, 0, 1.1, -0.8, sphx); box(2.8, 1.4, 2.4, SD, 0, 1.0, -3.4, sphx);          // body and haunches
      box(0.9, 0.7, 3.6, SB, -0.8, 0.45, 3.3, sphx); box(0.9, 0.7, 3.6, SB, 0.8, 0.45, 3.3, sphx);       // paws stretched forward
      box(1.5, 1.5, 1.5, SB, 0, 2.7, 1.9, sphx); sph(0.8, SB, 0, 3.0, 2.0, sphx);                         // neck and face
      box(0.35, 2.1, 1.3, SN, -1.05, 2.7, 1.6, sphx); box(0.35, 2.1, 1.3, SN, 1.05, 2.7, 1.6, sphx); box(1.6, 0.35, 1.5, SN, 0, 3.8, 1.7, sphx);   // blue-striped nemes
      sphx.position.set(s * (FACE + 6.5), 0, -4); sphx.scale.setScalar(1.7); sphx.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; sphx.visible = false; field.add(sphx);
      mergeByMaterial(pyr); mergeByMaterial(sphx);
      var mosque = new T.Group(); grp.add(mosque); mosque.visible = false;                   // mosque: dome, crescent and a tall minaret (replaces the plain roof when picked)
      var mwall = lam(0xf3ecd8), mgold = new T.MeshLambertMaterial({ color: 0xd4a437 }), mgreen = lam(0x2e8b57);
      sph(2.6, mgreen, 0, 0.6, 0, mosque, 1, 0.85, 1);
      cyl(0.08, 0.08, 1.0, mgold, 0, 3.1, 0, mosque, 6); sph(0.28, mgold, 0, 3.7, 0, mosque);
      cyl(0.7, 0.8, 9.5, mwall, 3.6, 4.7, 2.6, mosque, 12);
      cyl(1.0, 0.9, 0.3, mgold, 3.6, 8.7, 2.6, mosque, 12);
      cyl(0.6, 0.7, 1.6, mwall, 3.6, 9.7, 2.6, mosque, 12);
      cyl(0.0, 0.7, 1.5, mgreen, 3.6, 11.2, 2.6, mosque, 12);
      sph(0.22, mgold, 3.6, 12.2, 2.6, mosque);
      box(0.06, 0.06, 0.06, mgold, 3.6, 12.4, 2.6, mosque);
      for (var wy = 0; wy < 3; wy++) box(0.5, 0.35, 0.05, lam(0x2a4a3a), 3.6, 3 + wy * 2.2, 3.1, mosque);
      mergeVC(mergeByMaterial(mosque));
      var police = POLICE_P[s].clone(); police.visible = false; grp.add(police); var gas = GAS_P[s].clone(); gas.visible = false; grp.add(gas);
      var bunt = new T.Group(); bunt.position.y = 10.8; grp.add(bunt);
      if (s === -1) {
        box(ROAD_W + 5, 0.03, 0.03, 0x333333, 0, 0, 0, bunt);
        for (var i = 0; i < 16; i++) { var f = box(0.38, 0.5, 0.03, bunting[i % 6], -ROAD_W / 2 - 2.2 + i * ((ROAD_W + 4.4) / 15), -0.27, 0, bunt); f.rotation.z = Math.PI / 4 * (i % 2 ? 1 : -1) * 0.2; }
        mergeVC(mergeByMaterial(bunt));
      }
      var lant = new T.Group(); lant.position.y = 9.2; lant.visible = false; grp.add(lant);       // Khan el-Khalili: strings of brass lanterns across the lane
      if (s === -1) {
        var LC = [0xe8442a, 0x2fa86b, 0xf2b632, 0x3a7fd5, 0xd9487f], LB = lam(0xb8862e);
        for (var lr = 0; lr < 2; lr++) { box(ROAD_W + 5, 0.03, 0.03, 0x444444, 0, -lr * 0.5, lr * 5 - 2.5, lant);
          for (var li = 0; li < 9; li++) { var lx0 = -ROAD_W / 2 - 1.6 + li * ((ROAD_W + 3.2) / 8), ly = -0.45 - lr * 0.5 - (li % 2) * 0.3;
            cyl(0.02, 0.02, 0.4, 0x444444, lx0, ly + 0.3, lr * 5 - 2.5, lant, 4);
            cyl(0.06, 0.12, 0.11, LB, lx0, ly + 0.1, lr * 5 - 2.5, lant, 6); cyl(0.13, 0.13, 0.3, glow(LC[(li + lr) % 5]), lx0, ly - 0.12, lr * 5 - 2.5, lant, 8); cyl(0.12, 0.04, 0.09, LB, lx0, ly - 0.31, lr * 5 - 2.5, lant, 6); } }
        mergeByMaterial(lant);
      }
      LOWP = 2; var stalls = new T.Group(); stalls.visible = false; grp.add(stalls);                          // Thursday market: two striped-canopy produce stalls on the sidewalk
      var SX = s * (ROAD_W / 2 + 1.85), STRIPE = [0xd62839, 0xffffff, 0x2a9d8f, 0xf2b632, 0x3a7bd5, 0xff7b29], WOOD = lam(0x8a6038), CRATE = lam(0xb98a52);
      var PROD = [[0xd8321f, 0.11], [0xf28a1a, 0.12], [0x4aa03a, 0.1], [0xe8c43a, 0.1], [0x6e2a6a, 0.11], [0xc0392b, 0.12]];
      for (var sk = 0; sk < 3; sk++) {
        var sz = [-6.0, -3.5, -1.0][sk], sc = STRIPE[(sk * 2 + (s > 0 ? 1 : 0)) % STRIPE.length], sc2 = STRIPE[(sk * 2 + (s > 0 ? 1 : 0) + 3) % STRIPE.length];
        for (var px2 = -1; px2 <= 1; px2 += 2) for (var pz2 = -1; pz2 <= 1; pz2 += 2) cyl(0.03, 0.03, 2.2, 0x555555, SX + px2 * 0.55, 1.38, sz + pz2 * 0.95, stalls, 5);
        for (var cs = 0; cs < 6; cs++) { var cw = box(1.34, 0.05, 0.3, cs % 2 ? sc2 : sc, SX - s * 0.02 + 0, 2.49 - cs * 0.0, sz - 0.9 + cs * 0.36, stalls); cw.rotation.x = 0; cw.position.y = 2.5; cw.rotation.z = -s * 0.16; }
        box(1.25, 0.72, 1.9, WOOD, SX, 0.64, sz, stalls);
        for (var bz = 0; bz < 3; bz++) {                                                                   // three crates of produce on the table
          var pc = PROD[(sk * 3 + bz + (s > 0 ? 2 : 0)) % PROD.length], bzz = sz - 0.62 + bz * 0.62;
          box(0.9, 0.16, 0.5, CRATE, SX, 1.08, bzz, stalls);
          for (var pr = 0; pr < 3; pr++) for (var pq = 0; pq < 4; pq++) { var fr2 = new T.Mesh(sphG(pc[1], 5, 3), mat(pc[0])); fr2.position.set(SX - 0.3 + pr * 0.3, 1.2 + (pq % 2) * 0.06, bzz - 0.18 + pq * 0.12); stalls.add(fr2); }
        }
        sph(0.2, 0x2f7d32, SX + s * 0.7, 0.55, sz - 0.5, stalls, 1.2, 0.95, 1); sph(0.2, 0x2f7d32, SX + s * 0.75, 0.55, sz + 0.1, stalls, 1.2, 0.95, 1);   // watermelons on the ground beside the table
        for (var hb = 0; hb < 4; hb++) sph(0.07, hb % 2 ? 0xe8c43a : 0xf28a1a, SX - s * 0.2 + (hb - 1.5) * 0.18, 2.1, sz - 0.9, stalls, 1, 1.4, 1);   // hanging fruit under the canopy front
      }
      mergeVC(mergeByMaterial(stalls)); LOWP = false;
      mergeVC(mergeByMaterial(lamp));
      // street life slots (shown/hidden and re-dressed every time the segment is recycled)
      var kiosk = createKiosk(s); kiosk.position.set(s * (ROAD_W / 2 + 2.0), 0.28, -3.2); grp.add(kiosk);
      var cart = createFulCart(s); cart.position.set(s * (ROAD_W / 2 + 1.85), 0.28, -3.0); grp.add(cart);
      var tarps = new T.Mesh(TARP_G.cart, TARP_M), tarpS = new T.Mesh(TARP_G.stall, TARP_M); tarps.position.set(cart.position.x, 1.3, cart.position.z); tarpS.position.set(SX, 1.0, -3.5); tarps.visible = tarpS.visible = false; grp.add(tarps); grp.add(tarpS);
      var people = [];
      var KINDS = [Math.random() < 0.6 ? 'galabiya' : 'man', 'man', Math.random() < 0.6 ? 'hijab' : 'woman', 'man', personKind(), 'man', Math.random() < 0.5 ? 'hijab' : 'woman', 'kid', 'kid', 'kid'];
      for (var pi = 0; pi < KINDS.length; pi++) { var pp = createPerson(KINDS[pi]); pp.s = s; pp.lookYaw = 0; grp.add(pp.root); people.push(pp); }
      var crowd = bakeCrowd(people, grp);
      var ball = new T.Mesh(ballGeo, ballMat); ball.visible = false; grp.add(ball);
      return { tarpC: tarps, tarpS: tarpS, wet: null, crowd: crowd, ball: ball, flock: null, kit: null, foot: null, kiosk: kiosk, cart: cart, people: people, grp: grp, b: b, roof: roof, gable: gable, door: door, bal: bal, awn: awn, shop: shop, verge: verge, vine: vine, tree2: tree2, tree2Kinds: tree2Kinds, tree: tree, treeKinds: treeKinds, treeW: treeW, flw: flw, flwKinds: flwKinds, bin: bin, lamp: lamp, bunt: bunt, lant: lant, stalls: stalls, roofTop: roofTop, tank: tank, dish: dish, hut: hut, mosque: mosque, police: police, gas: gas, s: s,
        dove: dove, straw: straw, rebar: rebar, sign: sign, bill: bill, billFace: billFace, plaque: plaque, field: field, fPlane: fPlane, water: water, reedA: reedA, boat: boat, suez: suez, ships: suezShips, crane: suezCrane, light: suezLight, stack: suezStack, buoys: suezBuoys, sflag: suezFlag, stacks: stacks, palms: palms, stStand: stStand, stBobs: stBobs, stPitch: stPitch, stFans: stFans, rail: rail, railRoad: rrGrp, plat: plat, pyr: pyr, sphx: sphx, nx: nx, air: air, airTower: airTower, airTerm: airTerm, airPlane: airPlane };
    }
    var MOSQUE = { cool: 6, side: 1 }, POLICE = { cool: 9, side: -1 }, GAS = { cool: 22, side: 1 }, policeWall = new T.MeshLambertMaterial({ map: policeWallTex() });
    var lastB = { '-1': { t: '', p: -1 }, '1': { t: '', p: -1 } };     // neighbours on the same side never share a colour (and rarely a type)
    function randomize(sd) { sd.wet = null; sd.mos = false; sd.tarpC.visible = sd.tarpS.visible = false; if (sd.crowd.boundingSphere.radius !== 10) sd.crowd.boundingSphere.radius = 10; dressSeg(sd); if (RN.on) rainStart(sd, true); }
    function dressSeg(sd) {
      var st = STAGES[curStage], rural = curStage > 0 || !!st.village, L = lastB[sd.s], r = Math.random(), pi;
      var type = r < st.house ? 'house' : r < st.house + st.shops ? 'shops' : 'apt';
      var isField = st.fieldSide ? sd.s === st.fieldSide : st.field > 0 && Math.random() < st.field, isMosque = false, isPolice = false, isGas = false; sd.gas.visible = false;
      if (!isField) {
        if (MOSQUE.cool <= 0 && sd.s === MOSQUE.side && Math.random() < 0.5) { isMosque = true; MOSQUE.cool = 14; MOSQUE.side = -MOSQUE.side; } else MOSQUE.cool--;
        if (!isMosque) { if (POLICE.cool <= 0 && sd.s === POLICE.side && Math.random() < 0.5) { isPolice = true; POLICE.cool = 22; POLICE.side = -POLICE.side; } else POLICE.cool--; }
        if (!isMosque && !isPolice && curStage !== 7 && curStage !== 1) { if (GAS.cool <= 0 && sd.s === GAS.side && Math.random() < 0.5) { isGas = true; GAS.cool = 26; GAS.side = -GAS.side; } else GAS.cool--; }
        if (type === L.t && Math.random() < 0.75) type = type === 'house' ? (st.tall ? 'apt' : 'shops') : type === 'apt' ? 'shops' : 'house';
      }
      var pals = st.pals;
      do { pi = pals[(Math.random() * pals.length) | 0]; } while (pi === L.p && pals.length > 1);
      L.t = isField ? 'field' : type; L.p = pi;
      sd.gz = null; sd.field.visible = isField; sd.railRoad.visible = st.crop === 'rail';            // the tracks run on past the houses too
      var bld = !isField;
      sd.b.visible = sd.roof.visible = bld;
      sd.sign.visible = sd.plaque.visible = sd.bill.visible = false;
      if (isField) {
        sd.gable.visible = sd.door.visible = sd.bal[13].visible = sd.bal[18].visible = false;
        sd.mosque.visible = sd.police.visible = sd.roofTop.visible = sd.bunt.visible = sd.lant.visible = sd.stalls.visible = sd.awn.visible = sd.shop.visible = false;
        var kind = st.crop || 'crop', canal = kind === 'canal', airport = kind === 'airport';
        var stad = kind === 'stadium', sr = Math.random();
        sd.stStand.set(stad && sr < 0.4, Ent.fanClub); sd.stPitch.set(stad && sr >= 0.4 && sr < 0.78, Ent.fanClub); sd.stFans.set(stad && sr >= 0.78, Ent.fanClub);
        var rl = kind === 'rail'; sd.rail.visible = rl; sd.plat.visible = rl && Math.random() < 0.3;
        sd.fPlane.material = fieldMats[kind]; sd.air.visible = airport; sd.pyr.visible = false; sd.sphx.visible = false;   // Giza is now one far landmark (see giza below)
        if (airport) {
          var ap = AIR.last[sd.s], pr = Math.random(), pick2 = pr < 0.3 ? 'tower' : pr < 0.6 ? 'term' : 'plane';
          if (pick2 === ap && pick2) pick2 = pick2 === 'plane' ? 'term' : 'plane';
          AIR.last[sd.s] = pick2;
          sd.airTower.visible = pick2 === 'tower'; sd.airTerm.visible = pick2 === 'term'; sd.airPlane.visible = pick2 === 'plane';
          if (pick2 === 'plane') { var nf = Math.random() < 0.5; sd.airPlane.rotation.y = nf ? 0 : Math.PI; sd.airPlane.position.y = 1.9; }
        }
        sd.water.visible = sd.reedA.visible = canal; sd.boat.visible = canal && Math.random() < 0.35;
        var suezK = kind === 'suez'; sd.suez.visible = suezK;
        if (suezK) {
          var shi = Math.random() < 0.15 ? 5 : (Math.random() * 5) | 0, shOn = Math.random() < 0.8;
          sd.ships.forEach(function (m, i) { m.visible = shOn && i === shi; m.rotation.y = Math.random() < 0.5 ? 0 : Math.PI; m.position.x = sd.s * (FACE + (i === 5 ? 5.2 : 8.6)); });
          var qk = Math.random();                                    // the quay: a crane, container stacks, a light tower, a flag, or bare bank
          sd.crane.visible = qk < 0.2; sd.crane.position.set(sd.s * (FACE + 1.9), 0, rnd(-3, 3)); sd.crane.rotation.y = -sd.s * Math.PI / 2;
          sd.stack.visible = qk >= 0.2 && qk < 0.3; sd.stack.position.set(sd.s * (FACE + 2.0), 0, rnd(-1, 1)); sd.stack.scale.setScalar(0.7);
          sd.light.visible = qk >= 0.3 && qk < 0.4; sd.light.position.set(sd.s * (FACE + 17.2), 0, rnd(-3, 3));
          sd.sflag.visible = qk >= 0.4 && qk < 0.7; sd.sflag.position.set(sd.s * (FACE + 1.0), 0, rnd(-5, 5)); sd.sflag.scale.x = sd.s;
          sd.buoys.forEach(function (bu, i) { bu.visible = Math.random() < 0.6; bu.position.set(sd.s * (FACE + (i ? 4.0 : 15.5)), 0.0, rnd(-6, 6)); });
        }
        if (sd.boat.visible) { sd.boat.position.z = rnd(-4, 4); sd.boat.rotation.y = rnd(-0.08, 0.08); }
        sd.stacks.forEach(function (k, i) { k.visible = kind === 'wheat' && (i < 3 || Math.random() < 0.6); k.position.set(sd.s * (FACE + rnd(2.5, 11)), 0, -6.5 + i * 4.2 + rnd(-0.8, 0.8)); k.scale.setScalar(rnd(1.0, 1.6)); k.rotation.y = Math.random() * 6.28; });
        sd.palms.forEach(function (p, i) {
          p.visible = (stad || rl) ? false : kind === 'suez' ? (i === 0 && Math.random() < 0.35) : airport ? i === 0 && Math.random() < 0.3 : i === 0 ? Math.random() < 0.75 : Math.random() < 0.4;
          p.position.set(sd.s * (canal ? (i ? FACE + 8.6 : FACE + 0.9) : kind === 'suez' ? FACE + 0.8 : airport ? FACE + 2.2 : FACE + rnd(1.2, 12)), 0, i ? rnd(0.5, 7) : rnd(-7, -0.5)); p.rotation.y = Math.random() * 6.28; p.scale.setScalar(rnd(0.85, 1.15));
        });
        nxApply(sd, (kind === 'sea' || kind === 'corniche' || kind === 'plaza' || kind === 'sand') ? kind : null);
        sd.vine.visible = false; var vk = VERGE_OF[kind]; sd.verge.visible = !!vk; if (vk) { sd.verge.geometry = VERGE_G[vk]; sd.verge.position.x = sd.s * (FACE + (canal ? 0 : kind === 'airport' ? 0.9 : 0.15)); }
        sd.tree.visible = false; sd.flw.visible = false; sd.bin.visible = false; sd.lamp.visible = Math.random() < 0.5; if (kind === 'desert') GZ.dress(sd);
        sd.tree2.visible = (kind === 'crop' || kind === 'wheat' || canal || stad) && Math.random() < 0.7; if (sd.tree2.visible) dressTree(sd.tree2, sd.tree2Kinds, curStage);
        placeLife(sd); return;
      }
      if (isMosque || isPolice) type = 'shops';
      var house = type === 'house', h = house ? pick(HOUSE_H) : type === 'shops' ? (rural ? pick([5, 6.5, 9]) : 9) : (st.tall ? pick([13, 18]) : 13);
      if (isMosque) h = 9;
      if (isPolice) h = POL_H;
      var flat = house && rural && Math.random() < st.flat, w = isPolice ? POL_W : house ? rnd(7, 9) : rnd(7, 11), cx = sd.s * (ROAD_W / 2 + 2.5 + w / 2);
      sd.b.material = isPolice ? policeWall : wallMats[h][pi];
      sd.b.scale.set(w, h, SEG - 0.4); sd.b.position.set(cx, h / 2, 0);
      var low = house || h < 9;
      sd.roof.material = trimMats[pi]; sd.roof.scale.set(w + (low ? 0.9 : 0.5), low ? 0.22 : 0.55, SEG - 0.1); sd.roof.position.set(cx, h + (low ? 0.11 : 0.27), 0);
      if (!isMosque && !isPolice && h >= 9 && Math.random() < 0.07) {   // a billboard on the roof, angled to face the runner
        var bk = Math.random() < 0.6 ? (Math.random() * 3) | 0 : 3 + ((Math.random() * 2) | 0);
        sd.billFace.material = billMats[bk]; sd.bill.visible = true;
        sd.bill.position.set(sd.s * (ROAD_W / 2 + 2.5 + 4.2), h + 0.3, rnd(-3, 3)); sd.bill.rotation.y = -sd.s * Math.PI / 2 + sd.s * 0.3; sd.bill.scale.setScalar(0.75);
      }
      sd.gable.visible = house && !flat; sd.door.visible = house;
      if (house && !flat) { sd.gable.material = pick(roofMats); sd.gable.scale.set(w + 0.9, rnd(1.7, 2.6), SEG - 0.3); sd.gable.position.set(cx, h + 0.2, 0); }
      if (house) sd.door.position.z = rnd(-4, 4);
      sd.bal[13].visible = type === 'apt' && h === 13; sd.bal[18].visible = type === 'apt' && h === 18;
      sd.mosque.visible = isMosque; if (isMosque) sd.mosque.position.set(cx, h + 0.55, 0);
      sd.police.visible = isPolice; if (isPolice) { sd.police.position.set(cx, 0, 0); sd.roof.material = trimMats[0]; }
      sd.roofTop.visible = (!house || flat) && !isMosque && !isPolice;
      sd.roofTop.position.set(cx, h + (low ? 0.22 : 0.55), 0);
      sd.tank.visible = Math.random() < (rural ? 0.35 : 0.5); sd.dish.visible = Math.random() < 0.5; sd.hut.visible = !low && Math.random() < 0.35;
      sd.dove.visible = rural && Math.random() < 0.35; sd.straw.visible = rural && Math.random() < 0.4; sd.rebar.visible = rural && Math.random() < 0.45;
      var spots = [[-w / 4, -5], [w / 5, 0], [-w / 5, 4.5], [w / 4, -3], [0, 6]].sort(function () { return Math.random() - 0.5; });   // never two props in the same spot
      [sd.tank, sd.dish, sd.hut, sd.dove, sd.straw].forEach(function (o, i) { o.position.set(spots[i][0] + rnd(-0.3, 0.3), 0, spots[i][1] + rnd(-0.5, 0.5)); });
      sd.tree.visible = Math.random() < 0.72; sd.bin.visible = Math.random() < 0.6; sd.lamp.visible = Math.random() < 0.8;
      if (sd.tree.visible) dressTree(sd.tree, sd.treeKinds, curStage);
      sd.tree2.visible = !isPolice && Math.random() < 0.6; if (sd.tree2.visible) dressTree(sd.tree2, sd.tree2Kinds, curStage);
      sd.vine.visible = !isPolice && !isMosque && Math.random() < 0.42;                    // bougainvillea on the wall
      if (sd.vine.visible) { sd.vine.geometry = pick(VINES); sd.vine.position.set(sd.s * FACE, 0.1, (Math.random() < 0.5 ? -1 : 1) * rnd(5.6, 6.6)); sd.vine.rotation.y = sd.s > 0 ? Math.PI : 0; sd.vine.scale.setScalar(rnd(0.85, 1.1)); }
      sd.flw.visible = Math.random() < 0.42; if (sd.flw.visible) { var fk = (Math.random() * sd.flwKinds.length) | 0; sd.flwKinds.forEach(function (g, gi) { g.visible = gi === fk; }); sd.flw.position.z = rnd(-0.6, 0.6); }
      sd.bunt.visible = sd.s === -1 && !house && Math.random() < (st.bunt || 0.3);
      sd.lant.visible = sd.s === -1 && curStage === 7 && Math.random() < 0.7;
      sd.stalls.visible = !isMosque && !isPolice && ((curStage === 1 && Math.random() < 0.95) || (curStage === 7 && Math.random() < 0.3));
      sd.awn.visible = sd.shop.visible = type === 'shops' ? Math.random() < 0.95 : type === 'apt' ? Math.random() < 0.5 : false;
      if (isMosque) { sd.awn.visible = sd.shop.visible = false; sd.tank.visible = sd.dish.visible = sd.hut.visible = sd.dove.visible = sd.straw.visible = sd.rebar.visible = false; }
      sd.awn.material = awnMats[(Math.random() * awnMats.length) | 0]; sd.shop.material = shopMats[pi];
      if (sd.shop.visible && h >= 5 && Math.random() < 0.55) { sd.sign.visible = true; sd.sign.material = stageSign(curStage, (Math.random() * st.signs.length) | 0); sd.sign.position.z = rnd(-3.2, 3.2); }
      if (isPolice) { sd.awn.visible = sd.shop.visible = sd.sign.visible = sd.bunt.visible = sd.tree.visible = sd.flw.visible = sd.bin.visible = false; placeLife(sd); clearLife(sd); return; }
      if (!isMosque && Math.random() < 0.45) { sd.plaque.visible = true; sd.plaque.material = stagePlaque(curStage, (Math.random() * st.streets.length) | 0); sd.plaque.position.z = (Math.random() < 0.5 ? -1 : 1) * 6.5; sd.plaque.position.y = Math.min(3.95, h - 0.7); }
      if (type === 'apt' && !sd.shop.visible) { sd.door.visible = true; sd.door.position.z = rnd(-1.5, 1.5); }                 // a block of flats has a street door
      sd.mos = isMosque; placeLife(sd);
      if (!isGas && !isMosque) stageLive(sd, type, h, low);
      if (isGas) {                                                          // the station takes the whole plot: no building, no shop front, nothing left on its pavement
        sd.gas.visible = true; [sd.b, sd.roof, sd.gable, sd.door, sd.bal[13], sd.bal[18], sd.mosque, sd.police, sd.roofTop, sd.bunt, sd.lant, sd.stalls, sd.awn, sd.shop, sd.sign, sd.plaque, sd.bill, sd.vine, sd.tree, sd.tree2, sd.flw, sd.bin, sd.lamp].forEach(function (o) { o.visible = false; }); clearLife(sd);
      }
    }
    function dressTree(g, kinds, st) {                                                     // desert and Upper Egypt streets are lined with palms, the rest with a mix
      var palmy = st === 6 || st === 12 || st === 14 || st === 2 || st === 13, k = kinds.length - 1;
      if (!(palmy && Math.random() < 0.55)) { var W = Flora.TREES, tot = 14, r, a = 0; W.forEach(function (q) { tot += q.w; }); r = Math.random() * tot; for (k = 0; k < W.length; k++) { a += W[k].w; if (r < a) break; } }
      for (var i = 0; i < kinds.length; i++) kinds[i].visible = i === k;
      var sc = k === kinds.length - 1 ? rnd(0.72, 0.9) : rnd(0.9, 1.18); g.scale.set(sc, sc * rnd(0.94, 1.08), sc); g.rotation.y = Math.random() * 6.28;
    }
    /* ---------- little street scenes, one set of props for each side, handed to a pavement far away in the haze as it is recycled. The people are the pavement's own
       (no extra figures to draw): the café (قهوة بلدي), the basket let down from a balcony (السبت), a boy on the roof with a kite ---------- */
    function buildCafe(s) {
      var g = new T.Group(), X = s * (ROAD_W / 2 + 1.85), WD = 0x7a4a26, WL = 0xa8703a, BR = 0xd9a441, TEA = 0xb4441c, GL = 0xeaf4f6; LOWP = 2;
      [-2.1, 2.1].forEach(function (z, ti) {
        cyl(0.37, 0.37, 0.05, BR, X, 0.98, z, g, 14); cyl(0.035, 0.035, 0.66, 0x3a3a40, X, 0.64, z, g, 6); cyl(0.2, 0.24, 0.04, 0x3a3a40, X, 0.31, z, g, 8);
        if (!ti) { box(0.52, 0.035, 0.42, WD, X, 1.02, z, g); [-1, 1].forEach(function (q) { box(0.235, 0.02, 0.36, 0xe8cf9a, X + q * 0.125, 1.04, z, g); for (var c = 0; c < 6; c++) cyl(0.026, 0.026, 0.02, c % 2 ? 0x2a1a12 : 0xf4efe2, X + q * (0.06 + (c % 3) * 0.06), 1.06, z + (c < 3 ? -0.14 : 0.14), g, 6); }); }
        [[0.26, 0.2], [-0.24, -0.24], [0.27, -0.1]].slice(ti ? 0 : 2).forEach(function (q) { cyl(0.036, 0.03, 0.085, TEA, X + q[0], 1.05, z + q[1], g, 7); cyl(0.038, 0.037, 0.03, GL, X + q[0], 1.105, z + q[1], g, 7); cyl(0.065, 0.065, 0.012, 0xf4f1e8, X + q[0], 1.012, z + q[1], g, 8); });
        [-1, 1].forEach(function (q) {                                              // bentwood chairs facing each other over the table
          var cz = z + q * 0.72; box(0.42, 0.045, 0.4, WL, X, 0.73, cz, g); [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { box(0.04, 0.44, 0.04, WD, X + a * 0.18, 0.5, cz + b * 0.17, g); }); box(0.04, 0.5, 0.04, WD, X + a * 0.18, 0.98, cz + q * 0.2, g); });
          box(0.4, 0.13, 0.03, WL, X, 1.18, cz + q * 0.2, g); box(0.4, 0.05, 0.03, WL, X, 0.97, cz + q * 0.2, g);
        });
      });
      LOWP = false; mergeVC(g); g.visible = false; scene.add(g); return g;
    }
    function buildTray() { var g = new T.Group(); cyl(0.2, 0.18, 0.025, 0xc9ced6, 0, 0, 0, g, 14); [[0.08, 0.06], [-0.08, 0.05], [0, -0.09]].forEach(function (q) { cyl(0.032, 0.027, 0.08, 0xb4441c, q[0], 0.05, q[1], g, 7); cyl(0.034, 0.033, 0.028, 0xeaf4f6, q[0], 0.1, q[1], g, 7); }); mergeVC(g); g.position.set(0.27, 1.5, 0.3); g.visible = false; return g; }
    function buildBasket(s) {
      var g = new T.Group(), b = new T.Group(); g.add(b); LOWP = 2;
      cyl(0.27, 0.2, 0.25, 0xc08a48, 0, 0.13, 0, b, 12); cyl(0.29, 0.29, 0.05, 0x8a5a2a, 0, 0.26, 0, b, 12); cyl(0.245, 0.235, 0.04, 0x9a6a34, 0, 0.12, 0, b, 12);
      [[-0.1, 0.06], [0.1, 0.02], [0, -0.12]].forEach(function (q, i) { var l = cyl(0.12, 0.12, 0.035, i % 2 ? 0xe3b878 : 0xd39a52, q[0], 0.31 + i * 0.02, q[1], b, 10); l.rotation.set(0.35 - i * 0.3, 0, 0.3 * (i - 1)); }); sph(0.075, 0xd8321f, 0.13, 0.31, -0.13, b); sph(0.07, 0x4aa03a, -0.14, 0.31, -0.1, b);
      for (var i = 0; i < 3; i++) { var a = i * 2.094, m = box(0.018, 0.5, 0.018, 0xf0e2c0, Math.cos(a) * 0.14, 0.5, Math.sin(a) * 0.14, b); m.rotation.set(-Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55); }
      LOWP = false; mergeVC(b); var rope = box(0.024, 1, 0.024, 0xf0e2c0, 0, 0, 0, g); g.visible = false; scene.add(g); return { g: g, b: b, rope: rope };
    }
    var kiteMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x222222 });
    function buildKite(c1, c2, c3) {
      var g = new T.Group(), k = new T.Group(), tl = new T.Group(); g.add(k); k.add(tl); tl.position.y = -0.95;
      function tri(par, pts, cols) { var geo = new T.BufferGeometry(), C = [], q = new T.Color(); cols.forEach(function (c) { q.setHex(c); for (var i = 0; i < 3; i++) C.push(q.r, q.g, q.b); }); geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); geo.computeVertexNormals(); var m = new T.Mesh(geo, kiteMat); par.add(m); return m; }
      tri(k, [0, 0.75, 0, -0.7, 0.12, 0, 0, 0.12, 0.09, 0, 0.75, 0, 0, 0.12, 0.09, 0.7, 0.12, 0, 0, -0.95, 0, 0, 0.12, 0.09, -0.7, 0.12, 0, 0, -0.95, 0, 0.7, 0.12, 0, 0, 0.12, 0.09], [c1, c2, c2, c1]);
      var P = [], Q = []; for (var i = 0; i < 5; i++) { var y = -0.3 - i * 0.42, x = Math.sin(i * 1.3) * 0.12, x2 = Math.sin((i + 1) * 1.3) * 0.12; P.push(x - 0.02, y + 0.42, 0, x + 0.02, y + 0.42, 0, x2, y, 0); Q.push(c3); P.push(x2, y, 0, x2 - 0.2, y + 0.1, 0, x2 - 0.2, y - 0.1, 0, x2, y, 0, x2 + 0.2, y - 0.1, 0, x2 + 0.2, y + 0.1, 0); Q.push(i % 2 ? c1 : c3, i % 2 ? c1 : c3); } tri(tl, P, Q);
      var line = box(0.022, 1, 0.022, 0xffffff, 0, 0, 0, g); k.scale.setScalar(1.45); g.visible = false; scene.add(g); return { g: g, k: k, tail: tl, line: line };
    }
    var cafeTex = arTex(736, 112, function (g, w, h) { g.fillStyle = '#14532f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8b84a'; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; fitText(g, 'قهوة بلدي', w - 80, 78, '900'); g.fillText('قهوة بلدي', w / 2, h / 2 + 4); });
    var cafeSign = new T.MeshLambertMaterial({ map: cafeTex, emissiveMap: cafeTex, emissive: 0x000000 }); shopGlow.push(cafeSign);
    var LIVE = { cafe: { '-1': buildCafe(-1), '1': buildCafe(1) }, tray: { '-1': buildTray(), '1': buildTray() }, bask: { '-1': buildBasket(-1), '1': buildBasket(1) }, kite: [buildKite(0xe63946, 0xffd23f, 0x2f6fd0), buildKite(0x2a9d8f, 0xffffff, 0xe63946), buildKite(0x7a4fa3, 0xff9a3c, 0xffffff)], wait: { cafe: 9, bask: 12, kite: 8 } };
    var upY = new T.Vector3(0, 1, 0), tA = new T.Vector3(), tB = new T.Vector3();
    function stretch(m, ax, ay, az, bx, by, bz) { tB.set(bx - ax, by - ay, bz - az); var l = tB.length(); m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); m.scale.y = l; m.quaternion.setFromUnitVectors(upY, tB.divideScalar(l)); }
    function dropLive(sd) { var L = sd.live; sd.live = null; L.g.visible = false; if (L.tray) { L.tray.visible = false; scene.add(L.tray); } scene.add(L.g); }
    function cast(sd, ok, x, y, z, yaw, mode) {                                          // dress one of the pavement's people who is not on show for a part
      for (var i = 0; i < sd.people.length; i++) { var q = sd.people[i]; if (q.active || !ok(q)) continue; dressPerson(q); q.root.visible = q.active = true; q.walk = 0; q.circ = null; q.hopy = 0; q.food.visible = false; q.mode = mode; q.root.position.set(x, y, z); q.root.rotation.y = q.base = yaw; animPerson(q, 0, 0); return q; }
      return null;
    }
    function isMan(q) { return q.kind === 'man'; } function isGuy(q) { return q.kind === 'man' || q.kind === 'galabiya'; } function isLady(q) { return q.kind === 'woman' || q.kind === 'hijab'; } function isKid(q) { return q.kind === 'kid'; }
    function stageLive(sd, type, h, low) {
      var W = LIVE.wait, s = sd.s, k; for (k in W) W[k]--;
      if (sd.stalls.visible || nightNow > 0.9 && W.cafe > 0) return;
      if (W.cafe <= 0 && type !== 'house' && sd.shop.visible && !LIVE.cafe[s].visible) {
        clearLife(sd); [sd.tree, sd.flw, sd.bin, sd.vine].forEach(function (o) { o.visible = false; }); sd.sign.visible = true; sd.sign.material = cafeSign; sd.sign.position.z = 0;
        var X = s * (ROAD_W / 2 + 1.85), g = LIVE.cafe[s], tr = LIVE.tray[s]; g.visible = tr.visible = true; g.position.z = 0; sd.grp.add(g);
        [[-2.1, -1, 0], [-2.1, 1, 1], [2.1, 1, 2], [2.1, -1, 2]].forEach(function (q) { var m = cast(sd, isMan, X, 0.28, q[0] + q[1] * 0.72, q[1] > 0 ? Math.PI : 0, 'sit'); if (m) { m.pose = q[2]; animPerson(m, 0, 0); } });
        var w = cast(sd, isGuy, s * (ROAD_W / 2 + 1.0), 0.28, -3, 0, 'waiter') || cast(sd, isLady, s * (ROAD_W / 2 + 1.0), 0.28, -3, 0, 'waiter'); w.walk = 0.95; w.root.add(tr);
        sd.live = { t: 'cafe', g: g, w: w, tray: tr }; W.cafe = 20 + (Math.random() * 8 | 0); W.bask = Math.max(W.bask, 3); return;
      }
      if (W.bask <= 0 && sd.shop.visible && (sd.bal[13].visible || sd.bal[18].visible) && !LIVE.bask[s].g.visible) {
        clearLife(sd); [sd.tree, sd.flw, sd.bin, sd.vine, sd.awn, sd.sign].forEach(function (o) { o.visible = false; });
        var bz = Math.random() < 0.5 ? -4.6 : 4.6, B = LIVE.bask[s], lady = cast(sd, isLady, s * (FACE - 0.42), 4.56, bz, -s * Math.PI / 2, 'lower'), man = cast(sd, isGuy, s * (ROAD_W / 2 + 0.95), 0.28, bz, s * Math.PI / 2, 'reach');
        B.g.visible = true; B.g.position.set(s * (FACE - 0.98), 0, bz); sd.grp.add(B.g); sd.live = { t: 'bask', g: B.g, b: B, up: lady, dn: man, ph: Math.random() * 6 }; W.bask = 12 + (Math.random() * 8 | 0); W.cafe = Math.max(W.cafe, 3); return;
      }
      if (W.kite <= 0 && sd.roofTop.visible && h <= 9 && nightNow < 0.5) {
        var K = LIVE.kite.filter(function (q) { return !q.g.visible; })[0]; if (!K) return;
        var ky = h + (low ? 0.22 : 0.55), kid = cast(sd, isKid, s * (FACE + 0.45), ky, rnd(-3, 3), -s * Math.PI / 2, 'kite'); if (!kid) return;
        K.g.visible = true; K.g.position.set(0, 0, 0); sd.grp.add(K.g); sd.live = { t: 'kite', g: K.g, k: K, kid: kid, y: ky, ph: Math.random() * 6, x: s * rnd(5.2, 7.2), hgt: rnd(4.6, 6.2) }; W.kite = 9 + (Math.random() * 6 | 0);
      }
    }
    function animLive(sd, t) {
      var L = sd.live, s = sd.s;
      if (sd.wet && L.t !== 'bask') return;
      if (L.t === 'cafe') { var w = L.w, z = w.root.position.z; if (z > 3.6 && w.walk > 0) w.walk = -w.walk; else if (z < -3.6 && w.walk < 0) w.walk = -w.walk; var ya = w.walk > 0 ? 0 : Math.PI; w.root.rotation.y += (ya - w.root.rotation.y) * 0.12; }
      else if (L.t === 'bask') {
        var c = Math.sin(t * 0.75 + L.ph), d = (Math.max(-1, Math.min(1, c * 1.5)) * 0.5 + 0.5) * (1 - RN.k), y = 1.62 + (1 - d) * 2.75, sw = Math.sin(t * 1.9 + L.ph) * 0.05 * (1 - d * 0.4); L.b.b.position.set(sw, y, sw * 0.7); L.b.b.rotation.y = Math.sin(t * 0.5) * 0.5;
        stretch(L.b.rope, sw, y + 0.72, sw * 0.7, s * 0.12, 5.62, 0); if (L.up) L.up.pull = Math.abs(c) < 0.67 ? 1 : 0; if (L.dn) L.dn.pull = Math.max(0, d * 3 - 2);
      } else {
        var a = t * 0.8 + L.ph, kx = L.x + Math.sin(a) * 0.9, ky = L.y + L.hgt + Math.sin(a * 1.7) * 0.6, kz = L.kid.root.position.z - 2.5 + Math.cos(a * 0.7) * 0.8, K = L.k;
        K.k.position.set(kx, ky, kz); K.k.rotation.set(-0.35, 0, Math.sin(a * 1.3) * 0.28 + s * 0.2); K.tail.rotation.z = Math.sin(t * 3.1 + L.ph) * 0.3 - K.k.rotation.z * 0.6; K.tail.rotation.x = Math.sin(t * 2.3) * 0.2;
        stretch(K.line, L.kid.root.position.x - s * 0.25, L.y + 1.15, L.kid.root.position.z, kx, ky, kz);
      }
    }
    var X_WALK = ROAD_W / 2 + 1.0, X_WALK2 = ROAD_W / 2 + 1.42;                 // sidewalk walking lines (curb at 3.7, shop fronts at 6.05)
    function clearLife(sd) {                                     // the police station keeps its own sidewalk (guard, booth, parked pickup)
      sd.people.forEach(function (p) { p.root.visible = false; p.active = false; });
      sd.kiosk.visible = sd.cart.visible = sd.ball.visible = false; sd.foot = null; sd.flock = null; sd.kit = null; killPlay(sd);
    }
    function killPlay(sd) { sd.play = null; if (sd.wet) { sd.wet.play = sd.wet.foot = null; } if (sd.live) dropLive(sd); if (sd.ropeBits) sd.ropeBits.forEach(function (b) { b.visible = false; }); }
    function placeLife(sd) {
      var s = sd.s, P = sd.people, NA = P.length - 3, r = Math.random(), used = 0, usedK = 0;
      P.forEach(function (p) { p.root.visible = false; p.active = false; }); if (sd.crowd) sd.crowd.repose();
      sd.kiosk.visible = sd.cart.visible = false; sd.ball.visible = false; sd.foot = null; sd.flock = null; sd.kit = null; killPlay(sd);
      function take(kid) { if (kid ? usedK >= 3 : used >= NA) return null; var q = kid ? P[NA + usedK++] : P[used++]; dressPerson(q); q.root.visible = q.active = true; q.walk = 0; q.mode = 'idle'; q.circ = null; q.hopy = 0; q.body.rotation.x = 0; return q; }
      function put(q, x, z, yaw, y) { q.root.position.set(x, y == null ? 0.28 : y, z); q.root.rotation.y = yaw; q.base = yaw; }
      var marketSide = sd.stalls.visible, scene = marketSide ? null : r < 0.24 ? 'kiosk' : r < 0.45 ? 'cart' : null, busyNeg = marketSide, busyPos = false;
      if (marketSide) {
        sd.tree.visible = false; sd.bin.visible = false;
        [-6.0, -3.5, -1.0].forEach(function (mz) {                                          // shoppers browsing at each stall
          if (Math.random() < 0.78) { var mq = take(); if (!mq) return; put(mq, s * (ROAD_W / 2 + 1.05 + rnd(-0.05, 0.1)), mz + rnd(-0.35, 0.35), s * Math.PI / 2 + rnd(-0.3, 0.3)); mq.mode = Math.random() < 0.5 ? 'talk' : 'idle'; mq.food.visible = false; }
        });
      }
      if (scene) {
        busyNeg = true; sd.tree.visible = false; sd.bin.visible = false;
        var hub = scene === 'kiosk' ? sd.kiosk : sd.cart; hub.visible = true;
        var hz = hub.position.z, face = s * Math.PI / 2;                                  // customers face the stall (towards the shop side)
        var v = take(); v.mode = scene === 'cart' ? 'serve' : 'idle';                     // vendor inside / behind the stall, facing the road
        put(v, s * (ROAD_W / 2 + (scene === 'kiosk' ? 2.05 : 2.55)), hz + (scene === 'kiosk' ? 0 : 0.2), -face, scene === 'kiosk' ? 0.38 : 0.28);
        var nc = 2 + (Math.random() < 0.55 ? 1 : 0);                                       // a little queue of shoppers
        for (var i = 0; i < nc; i++) {
          var c = take(); if (!c) break;
          var cz = hz - 0.75 + i * (1.5 / (nc - 1)) + rnd(-0.08, 0.08);
          var yaw = face + (scene === 'cart' ? (i - (nc - 1) / 2) * -0.5 * s : rnd(-0.25, 0.25));
          put(c, s * (ROAD_W / 2 + (scene === 'kiosk' ? 1.12 : 1.05) + rnd(-0.05, 0.08)), cz, yaw);
          c.mode = scene === 'cart' && Math.random() < 0.7 ? 'eat' : (Math.random() < 0.4 ? 'talk' : 'idle'); c.food.visible = c.mode === 'eat' || (scene === 'kiosk' && Math.random() < 0.4);
        }
      }
      // a cluster of 3-4 friends / neighbours chatting in a circle (near the shop side, away from the walkers' line)
      if (Math.random() < (scene ? 0.3 : 0.5) && NA - used >= 3) {
        busyPos = true; sd.tree.visible = false;
        var n = Math.min(NA - used, Math.random() < 0.5 ? 3 : 4), ccx = s * (ROAD_W / 2 + 1.55), ccz = rnd(2.6, 4.6), rad = 0.5, a0 = Math.random() * 6;
        for (var k = 0; k < n; k++) {
          var q = take(), ang = a0 + k * Math.PI * 2 / n, px = ccx + Math.cos(ang) * rad * 0.9, pz = ccz + Math.sin(ang) * rad;
          put(q, px, pz, Math.atan2(ccx - px, ccz - pz));
          q.mode = k === 0 ? 'talk' : ['talk', 'idle', 'phone'][(Math.random() * 3) | 0]; if (q.mode === 'phone') { phoneFood(q, true); q.food.visible = true; }
        }
      }
      // two kids kicking a football back and forth on the open half of the sidewalk
      if ((!busyNeg || !busyPos) && Math.random() < 0.17) {
        var fz = !busyPos ? rnd(2.8, 4.2) : rnd(-4.2, -2.8); if (!busyPos) { busyPos = true; sd.tree.visible = false; } else { busyNeg = true; sd.bin.visible = false; }
        var fx = s * (ROAD_W / 2 + 1.75), ka = take(1), kb = take(1);
        [ka, kb].forEach(function (k, i) { put(k, fx, fz + (i ? 1.45 : -1.45), i ? Math.PI : 0); k.mode = 'kick'; k.kick = 0; k.ph = Math.random() * 6; });
        sd.foot = { a: ka, b: kb, x: fx, z0: fz - 1.2, z1: fz + 1.2, ph: Math.random() * 2, spd: rnd(0.62, 0.78) }; sd.ball.visible = true;
      }
      // kids' games on the open half of the sidewalk: skipping rope (نط الحبل) or a game of tag (ماسكة)
      if (usedK === 0 && (!busyNeg || !busyPos) && !sd.foot && Math.random() < 0.2) {
        var gzp = !busyPos ? rnd(3.0, 4.6) : rnd(-4.6, -3.0); if (!busyPos) { busyPos = true; sd.tree.visible = false; } else { busyNeg = true; sd.bin.visible = false; }
        var gx = s * (ROAD_W / 2 + 1.6), tk1 = take(1), tk2 = take(1), tk3 = take(1), kids = [tk1, tk2, tk3];
        kids.forEach(function (k) { k.food.visible = false; k.p0 = 0; });
        if (Math.random() < 0.5) {
          put(tk1, gx, gzp - 1.2, 0); put(tk2, gx, gzp + 1.2, Math.PI); put(tk3, gx, gzp, 0); tk1.mode = tk2.mode = 'turn'; tk3.mode = 'hop'; tk3.hopy = 0;
          if (!sd.ropeBits) { sd.ropeBits = []; for (var rb = 0; rb < 9; rb++) { var rm = new T.Object3D(); rm.visible = false;                                   // (drawn by SMALL)
            sd.grp.add(rm); sd.ropeBits.push(rm); } }
          sd.play = { type: 'rope', x: gx, z: gzp, a0: Math.random() * 6, j: tk3 }; sd.ropeBits.forEach(function (b) { b.visible = true; });
        } else {
          var wdir = Math.random() < 0.5 ? 1 : -1;
          kids.forEach(function (k, i) { k.mode = 'run'; k.circ = { x: gx, z: gzp, r: 0.85, a: i * 2.1 + Math.random() * 0.4, w: wdir * (2.7 + i * 0.12) }; k.root.position.set(gx + Math.cos(k.circ.a) * 0.85, 0.28, gzp + Math.sin(k.circ.a) * 0.85); });   // on the circle from the very first moment
        }
      }
      // pigeons pecking by the curb (they burst into the air when the runner gets close)
      if (Math.random() < 0.14) {                                   // now and then, a small flock (was 38% of sidewalks, up to 9 birds)
        var bz = (Math.random() < 0.5 ? -1 : 1) * rnd(1.3, 5.5), bx = s * (ROAD_W / 2 + rnd(0.35, 0.9)), nb = 3 + ((Math.random() * 3) | 0), birds = [];
        for (var bi = 0; bi < nb; bi++) birds.push({ x: bx + rnd(-0.45, 0.45), z: bz + rnd(-0.8, 0.8), y: 0.28, yaw: Math.random() * 6.28, ph: Math.random() * 6, hop: 0,
          tint: pick(PIGEON_TINTS), vx: 0, vy: 0, vz: 0, fly: 0, delay: rnd(0, 0.25) });
        sd.flock = { birds: birds, up: false, z: bz };
      }
      // a street cat sitting by a shop front, watching the street (its head follows the runner)
      if (Math.random() < 0.3 && (!busyPos || !busyNeg)) sd.kit = { x: s * (ROAD_W / 2 + rnd(2.0, 2.25)), z: (!busyPos ? 1 : -1) * (Math.random() < 0.5 ? rnd(1.2, 2.8) : rnd(5.6, 6.6)), yaw: -s * Math.PI / 2 + rnd(-0.5, 0.5), tint: pick(CAT_TINTS), hy: 0, ph: Math.random() * 6, lick: 0 };
      // walkers: singles, couples and families (mum, dad and a child) strolling away from whatever stands in the segment
      var groups = busyNeg && busyPos ? 0 : (!busyNeg && !busyPos && Math.random() < 0.5) ? 2 : (Math.random() < 0.85 ? 1 : 0);
      for (var gi = 0; gi < groups && used < NA; gi++) {
        var dir, z0;
        if (groups === 2) { dir = gi ? 1 : -1; z0 = gi ? rnd(1, 5) : rnd(-5, -1); }
        else if (busyNeg) { dir = 1; z0 = rnd(0.5, 5); }
        else if (busyPos) { dir = -1; z0 = rnd(-5, -0.5); }
        else { dir = Math.random() < 0.5 ? 1 : -1; z0 = rnd(-5, 5); }
        var left = NA - used, kr = Math.random(), kind = left >= 2 && usedK < 3 && kr < 0.4 ? 'family' : left >= 2 && kr < 0.72 ? 'couple' : 'single';
        var spd = (kind === 'family' ? rnd(0.85, 1.05) : rnd(1.0, 1.4)) * dir, yaw0 = dir > 0 ? 0 : Math.PI, ph0 = Math.random() * 6;
        var w1 = take(); put(w1, s * X_WALK, z0, yaw0); w1.walk = spd; w1.mode = 'walk'; w1.ph = ph0; if (kind === 'single' && Math.random() < 0.3) { phoneFood(w1, true); w1.food.visible = true; }
        if (kind !== 'single') { var w2 = take(); put(w2, s * X_WALK2, z0 + rnd(-0.15, 0.15), yaw0); w2.walk = spd; w2.mode = 'walk'; w2.ph = ph0 + Math.PI * 0.6; }
        if (kind === 'family') { var ch = take(1); put(ch, s * (X_WALK + X_WALK2) / 2, z0 + dir * 0.8, yaw0); ch.walk = spd; ch.mode = Math.random() < 0.6 ? 'skip' : 'walk'; ch.ph = ph0 + 1.3; }
      }
      // a few of them notice the runner: one waves, one is startled by the dogs, now and then a child races him along the kerb
      var rr = Math.random(), some = P.filter(function (q) { return q.active && (q.mode === 'idle' || q.mode === 'talk' || q.mode === 'walk'); });
      if (rr < 0.09 && some.length) pick(some).rx = 'wave'; var stroll = some.filter(function (q) { return q.mode === 'walk' && q.kind !== 'kid' && !q.rx; }); if (stroll.length && Math.random() < 0.5) pick(stroll).rx = 'dogs';
      if (Math.random() < 0.035 && usedK < 3 && curStage !== 7) { var rk = take(1); put(rk, s * (ROAD_W / 2 + 0.3), 6.4, -s * Math.PI / 2); rk.rx = 'race'; }
    }
    /* ================= the town in the rain =================
       When it starts, everybody has somewhere to go: home through the nearest door (a hand or a newspaper over the head), under the shop awning, or on their way with an
       umbrella; children drop the ball and the rope and run. Every person remembers what they were doing, and goes back to it when it clears up.
       Pavements that come round during the rain are dressed as if it had been raining for a while. */
    var RN = { on: false, k: 0, win: 0, winS: -1, mom: 0, calls: 0, n: 0, hold: 0 }, UMBS = [0xff2d3f, 0xffd21f, 0x19c2ff, 0xff4fa8, 0x2fd44f, 0xff8a1f, 0xa05cff], umbN = 0;
    function nextUmb() { return UMBS[(umbN += 1 + (Math.random() * 2 | 0)) % UMBS.length]; }                                 // never the same colour twice running
    function glowWin() { var n = nightNow * 1.12, w = Math.max(n, RN.win * 0.62); glowMats.forEach(function (m) { m.emissive.setRGB(w, w * (0.9 - 0.12 * (w - n)), w * (0.75 - 0.3 * (w - n))); }); }   // lamps lit behind the windows, a little warmer than at night
    var momTex = [['ادخل يا واد من المطرة!', 'rtl'], ['Come in, it\'s raining!', 'ltr']].map(function (q) {
      return arTex(640, 200, function (g, w, h) {
        g.fillStyle = '#ffffff'; g.strokeStyle = '#1f3a5f'; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath();
        var r = 40, b = h - 52; g.moveTo(6 + r, 6); g.arcTo(w - 6, 6, w - 6, b, r); g.arcTo(w - 6, b, 6, b, r); g.lineTo(w / 2 + 34, b); g.lineTo(w / 2, h - 8); g.lineTo(w / 2 - 34, b); g.arcTo(6, b, 6, 6, r); g.arcTo(6, 6, w - 6, 6, r); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#c1121f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = q[1]; fitText(g, q[0], w - 60, 78, '900'); g.fillText(q[0], w / 2, b / 2 + 6);
      });
    });
    var momSay = new T.Sprite(new T.SpriteMaterial({ map: momTex[0], transparent: true, depthWrite: false, depthTest: false, fog: false })); momSay.renderOrder = 5; momSay.visible = false; scene.add(momSay);
    function indoorsZ(sd, z) { return sd.door.visible ? sd.door.position.z : Math.max(-6, Math.min(6, z)); }
    function rainStart(sd, now) {
      if (sd.wet) return;
      var s = sd.s, open = sd.field.visible, W = sd.wet = { foot: sd.foot, play: sd.play, ball: sd.ball.visible, end: false, tarp: now ? 1 : 0, t: 0 }, awn = 0, brol = 0, strolls = sd.people.some(function (p) { return p.active && p.mode === 'walk' && p.kind !== 'kid'; }), tight = sd.kiosk.visible || sd.cart.visible || sd.stalls.visible, maxU = tight ? 2 : 3, uz = rnd(-6, -4), ud = Math.random() < 0.5 ? 1 : -1;
      sd.crowd.boundingSphere.radius = 22;
      if (sd.foot) { sd.foot = null; sd.ball.position.y = 0.39; }                                                // the ball is left where it rolled
      if (sd.play) { sd.play = null; if (sd.ropeBits) sd.ropeBits.forEach(function (b, i) { b.position.y = 0.3; b.position.x += Math.sin(i * 1.7) * 0.05; }); }
      if (sd.flock && !sd.flock.up) { if (now) sd.flock = null; else sd.flock.up = true; }                        // the pigeons go too
      sd.people.forEach(function (p, i) {
        if (!p.active) return;
        var q = p.root.position, m = { st: 'wait', d: rnd(0.2, 4.6), mode: p.mode, x: q.x, y: q.y, z: Math.max(-7, Math.min(7, q.z)), yaw: p.root.rotation.y, walk: p.walk, circ: p.circ, food: p.food.visible, phone: p.food.scale.z === 2, to: 'home' }; p.rn = m; p.rx = null;
        if (q.y > 1) m.to = p.mode === 'kite' ? 'kite' : 'stay';                                                 // on a balcony or a roof
        else if (p.mode === 'serve' || (sd.kiosk.visible && q.y > 0.3)) m.to = 'stay';                             // the seller stays under his own cover
        else if (p.kind !== 'kid') {
          if (p.walk && p.mode === 'walk') { m.to = 'umb'; brol++; }                                                   // whoever is walking puts up an umbrella and walks on
          else if (!strolls && brol < maxU && p.mode !== 'waiter' && p.mode !== 'sit') { m.to = 'umb'; m.conv = true; m.lane = s * (tight || brol !== 1 ? X_WALK : X_WALK2); m.ws = rnd(1.05, 1.3) * (tight || brol !== 1 ? ud : -ud); m.sz = uz + brol * 4.2; brol++; }   // a street with nobody strolling: some of those standing set off under one
          else if ((sd.awn.visible || sd.mos) && awn < 3 && p.mode !== 'waiter' && Math.random() < 0.6) { m.to = 'awn'; m.tx = s * (ROAD_W / 2 + 2.12); m.slot = awn++; }
        } else if (strolls && p.walk && Math.random() < 0.6) m.to = 'umb';                                            // a child out with the family has a small one
        if (m.to === 'home' && (open || sd.mos)) { m.to = 'away'; m.dir = Math.random() < 0.5 ? 1 : -1; }           // nothing to go into here: runs on down the road
        if (m.to === 'awn') m.tz = awnSpot(sd, m.slot); else if (m.to === 'home') m.tz = indoorsZ(sd, m.z);
        m.v = p.long ? rnd(2.5, 2.9) : p.kind === 'kid' ? rnd(4, 4.8) : rnd(3.3, 4.2); m.paper = p.kind !== 'kid' && Math.random() < 0.4;
        if (p.kind === 'kid') m.d *= 0.5;
        if (now) {
          if (m.to === 'home' || m.to === 'away') { m.st = 'in'; p.root.visible = false; }
          else if (m.to === 'kite') { m.st = 'in'; p.root.visible = false; if (sd.live) sd.live.g.visible = false; }
          else if (m.to === 'awn') { m.st = 'pose'; p.walk = 0; p.circ = null; p.food.visible = false; q.set(m.tx, 0.28, m.tz); p.root.rotation.y = -s * Math.PI / 2; p.mode = 'idle'; p.pose = 2; }
          else if (m.to === 'umb') { m.st = 'umb'; p.umb = nextUmb(); p.umbK = 1; p.food.visible = false; if (m.conv) { setOff(p, m); q.set(m.lane, 0.28, m.sz); p.root.rotation.y = m.ws > 0 ? 0 : Math.PI; } }
          else m.st = 'stay';
        }
      });
      if (sd.live && sd.live.tray) sd.live.tray.visible = !now && sd.live.tray.visible;
      if (RN.mom > 0) mother(sd, now);
    }
    function setOff(p, m) { p.mode = 'walk'; p.walk = m.ws; p.circ = null; p.hopy = 0; }
    function awnSpot(sd, k) { var a = (sd.kiosk.visible || sd.cart.visible || sd.stalls.visible) ? [0.9, 1.75, 5.2] : [-3.4, -2.5, 3.2]; return a[k % 3] + rnd(-0.1, 0.1); }
    /* once in a rain: a mother comes out on her balcony and calls her boy in from the street */
    function mother(sd, now) {
      var gz = sd.grp.position.z; if (gz > -44 || gz < -126 || sd.live || sd.field.visible || sd.stalls.visible || !(sd.bal[13].visible || sd.bal[18].visible)) return;
      var z = [-4.6, 4.6][(Math.random() * 2) | 0], up = cast(sd, isLady, sd.s * (FACE - 0.5), 4.56, z, -sd.s * Math.PI / 2, 'call'); if (!up) up = recast(sd, isLady, sd.s * (FACE - 0.5), 4.56, z, -sd.s * Math.PI / 2, 'call'); if (!up) return;
      var boy = cast(sd, isKid, sd.s * (ROAD_W / 2 + 1.05), 0.28, z + 1.4, sd.s * Math.PI / 2, 'idle') || recast(sd, isKid, sd.s * (ROAD_W / 2 + 1.05), 0.28, z + 1.4, sd.s * Math.PI / 2, 'idle');
      up.rn = { st: 'stay', to: 'stay', mum: true }; if (boy) { boy.rn = { st: 'hear', to: 'home', d: 0, mode: 'idle', x: boy.root.position.x, y: 0.28, z: boy.root.position.z, yaw: boy.root.rotation.y, walk: 0, circ: null, tz: indoorsZ(sd, z), v: 4.4, extra: true }; }
      sd.wet.mum = up; sd.wet.boy = boy; sd.vine.visible = false; RN.mom = 0;
    }
    function recast(sd, ok, x, y, z, yaw, mode) {                                                                   // someone who has already gone in plays the part
      for (var i = 0; i < sd.people.length; i++) { var q = sd.people[i]; if (q.active && ok(q) && q.rn && q.rn.st === 'in') { q.active = false; return cast(sd, ok, x, y, z, yaw, mode); } } return null;
    }
    function rainEnd(sd) {
      var W = sd.wet; if (!W || W.end) return; W.end = true;
      if (sd.grp.position.z < -80) { sd.people.forEach(function (p) { if (p.rn && p.active) resume(p); }); rainDone(sd); return; }     // still far off in the haze: simply back to normal
      sd.people.forEach(function (p) { var m = p.rn; if (!m || !p.active) return; m.d = rnd(0.3, 4.5); m.st2 = m.st; m.st = 'dry'; });
    }
    function rainDone(sd) {                                                                                          // everybody is back at what they were doing
      var W = sd.wet; sd.wet = null; sd.foot = W.foot; sd.play = W.play; sd.tarpC.visible = sd.tarpS.visible = false; sd.crowd.boundingSphere.radius = 10;
      if (sd.play && sd.ropeBits) sd.ropeBits.forEach(function (b) { b.visible = true; });
      if (sd.live) { sd.live.g.visible = true; if (sd.live.tray) sd.live.tray.visible = true; }
    }
    function resume(p) { var m = p.rn; p.rn = null; p.cover = 0; if (m.phone != null) phoneFood(p, m.phone); if (m.mum || m.extra) { p.active = p.root.visible = false; return; } p.mode = m.mode; p.walk = m.walk; p.circ = m.circ; p.umb = 0; p.umbK = 0; p.food.visible = m.food; p.root.position.set(m.x, m.y, m.z); p.root.rotation.y = m.yaw; p.root.visible = true; }
    function rainReset() { segs.forEach(function (sd) { if (!sd.wet) return; sd.people.forEach(function (p) { if (p.rn && p.active) resume(p); p.umb = 0; p.umbK = 0; p.cover = 0; }); rainDone(sd); }); momSay.visible = false; }
    function setRain(on, k, en, hard) {
      RN.k = k;
      if (hard) { if (RN.on || segs.some(function (q) { return q.wet; })) { RN.on = false; rainReset(); } return; }
      if (on === RN.on) return; RN.on = on;
      if (on) { RN.n++; RN.mom = 1; momSay.material.map = momTex[en ? 1 : 0]; segs.forEach(function (sd) { if (sd.wet) { sd.people.forEach(function (p) { if (p.rn && p.active) resume(p); }); rainDone(sd); } rainStart(sd, sd.grp.position.z < -84); }); }
      else { RN.mom = 0; segs.forEach(rainEnd); }
    }
    function rainTick(dt) {
      if (RN.hold > 0) RN.hold -= dt;
      RN.win += ((RN.k > 0.2 ? 1 : 0) - RN.win) * Math.min(1, dt * 0.9); if (RN.win < 0.004) RN.win = 0;
      if (Math.abs(RN.win - RN.winS) > 0.012 || (!RN.win && RN.winS)) { RN.winS = RN.win; glowWin(); }
      if (!RN.on && momSay.visible) momSay.visible = false; }
    /* who on this pavement has something to call out just now (the game decides whether it is heard: Ent.onCall) */
    function callOuts(sd, gz, dogs) {
      var say = Ent.onCall, W = sd.wet, s = sd.s, i, p, z; if (!say || gz < -100 || gz > 12) return;
      if (W && W.mum && !W.end) {
        z = gz + W.mum.root.position.z; if (!W.mumS) { if (z > -92 && z < -8) RN.hold = 0.4; if (z > -58 && z < -12 && say('mother', s, z, true)) W.mumS = 1; }          // the others keep quiet until she has called
        else if (W.mumS === 1 && W.boy && z < 10 && say('boy_yes', s, z, true)) W.mumS = 2;
      }
      for (i = 0; i < sd.people.length; i++) {
        p = sd.people[i]; if (!p.active || !p.root.visible) continue; z = gz + p.root.position.z; if (z < -26 || z > -5) continue;
        if (p.rn) {
          if (p.rn.st === 'umb' && isGuy(p)) say('man_rain', s, z); else if (p.rn.st === 'pose' && isLady(p)) say('lady_rain', s, z);
          else if (W && W.end && isKid(p)) say('boy_play', s, z);
        } else if (dogs && isGuy(p) && p.rx !== 'wave' && p.rx !== 'race' && p.mode !== 'serve' && z > -16) say('man_dogs', s, z);
      }
    }
    function turnTo(p, yaw, dt) { var d = yaw - p.root.rotation.y; p.root.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 9); }
    /* one pavement: covers over the goods, the mother's call, and the end of it */
    function rainSeg(sd, dt, gz) {
      var W = sd.wet, tg = W.end ? 0 : 1; W.t += dt; W.tarp += Math.max(-dt * 0.8, Math.min(dt * 0.8, tg - W.tarp)); if (W.t < 1.4 && !W.end && W.tarp < 1) W.tarp = Math.min(W.tarp, 0.02);
      var e = W.tarp * W.tarp * (3 - 2 * W.tarp); sd.tarpC.visible = sd.cart.visible && e > 0.03; sd.tarpS.visible = sd.stalls.visible && e > 0.03;
      if (sd.tarpC.visible) sd.tarpC.scale.set(1, 0.3 + 0.7 * e, e); if (sd.tarpS.visible) sd.tarpS.scale.set(e, 0.3 + 0.7 * e, 1);
      if (W.mum) {
        var mz = gz + W.mum.root.position.z, say = !W.end && W.mum.active && mz > -48 && mz < -6;
        if (say && !W.called) { W.called = true; RN.calls++; }
        if (say) { W.say = Math.min(1, (W.say || 0) + dt * 5); var b = 1 - Math.pow(1 - W.say, 3); momSay.visible = true; var ms = 2.6 + Math.max(0, -mz) * 0.085; momSay.position.set(sd.s * (FACE - 0.6 - ms * 0.42), 6.4 + ms * 0.2, mz); momSay.scale.set(ms * b, ms * 0.3125 * b, 1); } else if (W.say) { W.say = 0; momSay.visible = false; }
        if (W.boy && W.boy.rn && W.boy.rn.st === 'hear' && mz > -34) { W.boy.rn.st = 'go'; W.boy.mode = 'run'; }
      }
      if (W.end && W.tarp <= 0 && !sd.people.some(function (p) { return p.active && p.rn; })) rainDone(sd);
    }
    /* one person: true while hurrying somewhere */
    function rainMove(sd, p, dt, gz) {
      var m = p.rn, q = p.root.position, s = sd.s, inX = s * (FACE + 0.5);
      if (m.st === 'wait') { if ((m.d -= dt) > 0) { if (p.umbK) p.umbK = Math.max(0, p.umbK - dt * 4); return false; }
        if (m.to === 'stay') { m.st = 'stay'; return false; }
        if (m.to === 'umb') { m.st = 'umb'; p.umb = nextUmb(); p.food.visible = false; if (m.conv) setOff(p, m); return false; }
        if (m.to === 'kite') { m.st = 'in'; p.root.visible = false; if (sd.live) sd.live.g.visible = false; return false; }
        if (p.mode === 'waiter' && sd.live && sd.live.tray) sd.live.tray.visible = false;
        p.walk = 0; p.circ = null; p.hopy = 0; p.food.visible = false; q.y = 0.28; p.mode = p.long ? 'walk' : 'run'; p.spd0 = p.spd; if (p.long) p.spd = 1.9; m.st = 'go'; m.leg = Math.abs(q.z - (m.tz || 0)) > 1.2 && m.to !== 'away' ? 0 : 1;
        if (m.paper) { p.food.material = lam(0xf4f1e8); p.food.scale.set(2.3, 0.7, 4.4); p.food.visible = true; } }
      if (m.st === 'umb') { p.umbK = Math.min(1, p.umbK + dt * 3); if (m.conv) q.x += Math.max(-dt, Math.min(dt, m.lane - q.x)); if (p.walk) { if (q.z * p.walk > 0 && Math.abs(q.z) > 6.9) p.walk = -p.walk; turnTo(p, p.walk > 0 ? 0 : Math.PI, dt); } return false; }
      if (m.st === 'go') {
        p.cover = Math.min(1, p.cover + dt * 4);
        var tx, tz; if (m.to === 'away') { tx = s * (ROAD_W / 2 + 1.0); tz = m.dir * 40; } else if (!m.leg) { tx = s * (ROAD_W / 2 + 1.0); tz = m.tz; } else { tx = m.to === 'awn' ? m.tx : inX; tz = m.tz; }
        if (step1(p, tx, tz, m.v * dt, dt)) { if (!m.leg) m.leg = 1; else arrive(sd, p, m); }
        else if (m.to === 'away' && Math.abs(q.z) > 18) { m.st = 'in'; p.root.visible = false; p.cover = 0; }
        return true;
      }
      if (m.st === 'pose') { p.cover = Math.max(0, p.cover - dt * 3); turnTo(p, -s * Math.PI / 2, dt); return p.cover > 0; }
      if (m.st === 'dry') {
        if ((m.d -= dt) > 0) return false; var was = m.st2; if (m.mum && gz > -70 && gz < 12) return false;                     // she stays at the rail until we are past
        if (was === 'umb') { p.umbK = Math.max(0, p.umbK - dt * 2.5); if (p.umbK <= 0) { p.umb = 0; if (m.conv) { p.walk = 0; m.st = 'back'; m.leg = 1; p.mode = 'walk'; return true; } p.rn = null; if (!p.walk && Math.abs(q.z) > 7) p.mode = 'idle'; } return false; }
        if (was === 'wait' || was === 'stay' || was === 'hear' || m.mum || m.extra || m.to === 'kite') { if (m.extra && was !== 'in') { m.st = 'go'; m.leg = 0; m.st2 = 'in'; m.quit = true; return false; } resume(p); return false; }
        if (m.to === 'away') { if (gz > -40) { p.active = p.root.visible = false; p.rn = null; } else resume(p); return false; }   // out here nobody can step out of a door: only where the haze still hides it
        m.st = 'back'; m.leg = was === 'in' ? 0 : 1; p.cover = 0; p.food.visible = false; if (was === 'in') { if (m.tz == null) { resume(p); return false; } q.set(inX, 0.28, m.tz); p.root.rotation.y = -s * Math.PI / 2; } p.root.visible = true; p.mode = p.kind === 'kid' ? 'skip' : 'walk'; if (p.spd0) p.spd = p.spd0;
      }
      if (m.st === 'back') {
        var v = (p.kind === 'kid' ? 2.6 : 1.5) * dt;
        if (!m.leg) { if (step1(p, s * (ROAD_W / 2 + 1.05), m.tz, v, dt)) m.leg = 1; return true; }
        if (step1(p, m.x, m.z, v, dt)) resume(p); return true;
      }
      return false;
    }
    function arrive(sd, p, m) { if (m.to === 'awn') { m.st = 'pose'; p.mode = 'idle'; p.pose = 2; if (p.food.visible) phoneFood(p, false); p.food.visible = false; if (p.spd0) p.spd = p.spd0; } else { m.st = 'in'; p.root.visible = false; p.cover = 0; if (p.food.visible) phoneFood(p, false); p.food.visible = false; if (sd.wet && sd.wet.end) { p.active = false; p.rn = null; } } }
    function step1(p, tx, tz, d, dt) { var q = p.root.position, dx = tx - q.x, dz = tz - q.z, l = Math.sqrt(dx * dx + dz * dz); if (l <= d + 0.03) { q.x = tx; q.z = tz; return true; } q.x += dx / l * d; q.z += dz / l * d; turnTo(p, Math.atan2(dx, dz), dt); return false; }
    for (var i = 0; i < NSEG; i++) {
      var z = 20 - i * SEG, sl = makeSide(-1, z), sr = makeSide(1, z);
      randomize(sl); randomize(sr); segs.push(sl, sr);
    }
    /* every street lamp, skipping rope and thing held in a hand, drawn together: one draw each instead of three per lamp, nine per rope and one per person */
    var SMALL = (function () {
      var M = new T.Matrix4(), S = new T.Matrix4(), ROPE = new T.Color(0xf2d36b), BOX = 260, L = [];
      function inst(geo, m, cap) { var q = new T.InstancedMesh(geo, m, cap); q.count = 0; q.frustumCulled = false; q.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(q); return q; }
      function put(q, m) { if (q.count < q.instanceMatrix.count) q.setMatrixAt(q.count++, m); }
      var poles = {}, glass = {}, halo = {};                             // one set per side of the road: the arm and its bulb point the other way
      segs.forEach(function (sd) {
        var ch = sd.lamp.children.slice(), rec = { sd: sd }; if (ch.length !== 3) return;
        ch.forEach(function (o) {
          o.updateMatrix(); var k = o.material === lampHalo ? 'halo' : o.material.isMeshBasicMaterial ? 'glass' : 'pole'; rec[k] = o.matrix.clone();
          if (k === 'pole') { if (!poles[sd.s]) poles[sd.s] = inst(o.geometry, o.material, segs.length); else o.geometry.dispose(); }
          else if (k === 'glass') { if (!glass[sd.s]) glass[sd.s] = inst(o.geometry, o.material, segs.length); }
          else if (!halo[sd.s]) { halo[sd.s] = inst(o.geometry, o.material, segs.length); halo[sd.s].renderOrder = 2; }
          sd.lamp.remove(o);
        });
        L.push(rec);
      });
      var box = inst(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), BOX); box.setColorAt(0, ROPE); box.instanceColor.setUsage(T.DynamicDrawUsage);
      segs.forEach(function (sd) { sd.people.forEach(function (p) { p.food.layers.disableAll(); }); });          // still posed with the arm, drawn from here
      var ALL = [poles[1], poles[-1], glass[1], glass[-1], halo[1], halo[-1], box];
      function putBox(o, w, h, d, c) { if (box.count >= BOX) return; box.setColorAt(box.count, c); put(box, M.multiplyMatrices(o.matrixWorld, S.makeScale(w, h, d))); }
      return function () {                                             // called once per picture, when all positions are known
        var i, j, sd, on = lampHalo.opacity > 0.03; ALL.forEach(function (q) { q.count = 0; });      // by day the glow is too faint to see: not drawn
        for (i = 0; i < L.length; i++) {
          sd = L[i].sd; if (!sd.lamp.visible || !sd.grp.visible || sd.high) continue; var W = sd.lamp.matrixWorld;
          put(poles[sd.s], M.multiplyMatrices(W, L[i].pole)); put(glass[sd.s], M.multiplyMatrices(W, L[i].glass)); if (on) put(halo[sd.s], M.multiplyMatrices(W, L[i].halo));
        }
        for (i = 0; i < segs.length; i++) {
          sd = segs[i]; if (!sd.grp.visible) continue; var P = sd.people, R = sd.ropeBits;
          for (j = 0; j < P.length; j++) if (P[j].food.visible && P[j].root.visible) putBox(P[j].food, 0.16, 0.05, 0.07, P[j].food.material.color);
          if (R && R[0].visible) for (j = 0; j < R.length; j++) putBox(R[j], 0.045, 0.045, 0.3, ROPE);
        }
        ALL.forEach(function (q) { if (q.count) q.instanceMatrix.needsUpdate = true; }); if (box.count) box.instanceColor.needsUpdate = true;
      };
    })();

    function lifeCritters(sd, gz, dt, t) {
      var f = sd.flock;
      if (f) {
        var wz = gz + f.z;
        if (!f.up && wz > -11 && wz < 6) { f.up = true; if (Ent.onFlock) Ent.onFlock(f.birds.length); }   // the runner is coming: everyone takes off
        var alive = false;
        for (var k = 0; k < f.birds.length; k++) {
          var b = f.birds[k];
          if (f.up && b.fly === 0) { b.delay -= dt; if (b.delay <= 0) { b.fly = 0.001; b.vx = -sd.s * rnd(0.15, 0.5); b.vy = rnd(5.2, 6.8); b.vz = rnd(-2.2, -0.6); b.yaw = Math.atan2(b.vx, b.vz); } }
          if (b.fly > 0) {
            b.fly += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy = Math.max(1.8, b.vy - dt * 2.2); if (b.y > 2.9) { b.vx += sd.s * dt * 3.2; b.yaw = Math.atan2(b.vx, b.vz); }   // straight up over the kerb first, and only then over people's heads towards the roofs
            
            if (b.y > 14) continue;
            alive = true; CR.bird(b.x, b.y, gz + b.z, b.yaw, -0.45, 0.55 + 0.55 * Math.sin(b.fly * 30 + b.ph), b.tint, true);
          } else {
            alive = true; b.ph += dt;
            var peck = Math.max(0, Math.sin(b.ph * 5.5 + k)) * 0.55;                                    // head-down pecks
            if (Math.random() < dt * 0.35) { b.hop = 1; b.yaw += rnd(-1.2, 1.2); }                     // a little hop round to a new crumb
            if (b.hop > 0) { b.hop = Math.max(0, b.hop - dt * 4); b.x += Math.sin(b.yaw) * dt * 0.5; b.z += Math.cos(b.yaw) * dt * 0.5; }
            CR.bird(b.x, 0.28 + Math.sin(b.hop * Math.PI) * 0.08, gz + b.z, b.yaw, peck, 0, b.tint);
          }
        }
        if (!alive) sd.flock = null;
      }
      var c = sd.kit;
      if (c) {
        var cz = gz + c.z;
        if (cz > -60 && cz < 14) {
          var want = cz > -22 && cz < 8 ? Math.atan2(-c.x, -cz) - c.yaw : Math.sin(t * 0.4 + c.ph) * 0.5;   // watches the runner go by, else looks about
          want = Math.atan2(Math.sin(want), Math.cos(want)); want = Math.max(-1.3, Math.min(1.3, want));
          c.hy += (want - c.hy) * Math.min(1, dt * 4);
          CR.kitty(c.x, 0.28, cz, c.yaw, c.hy, Math.sin(t * 1.1 + c.ph) * 0.12, c.tint);
        }
      }
      var pl = sd.play;
      if (pl && pl.type === 'rope') {                                                                  // the rope swings round between the two turners; the jumper hops as it passes under
        var ra = t * 4.4 + pl.a0, bits = sd.ropeBits;
        pl.j.hopy = Math.abs(Math.sin(ra / 2));
        for (var rb2 = 0; rb2 < 9; rb2++) { var ru = rb2 / 8, rd = Math.sin(Math.PI * ru) * 0.5; bits[rb2].position.set(pl.x + Math.sin(ra) * rd * sd.s * 0.0 + Math.sin(ra) * rd * 0.0, 0.28 + 0.52 + Math.cos(ra) * rd, pl.z - 1.2 + ru * 2.4); bits[rb2].rotation.x = Math.cos(ra) * 0.0; bits[rb2].position.x = pl.x + Math.sin(ra) * rd; }
      }
      var fb = sd.foot;
      if (fb) sd.ball.visible = fb.a.root.visible || fb.b.root.visible;
      if (fb && sd.ball.visible) {
        fb.ph = (fb.ph + dt * fb.spd) % 2; var u = fb.ph % 1, toB = fb.ph < 1, e = u * u * (3 - 2 * u);
        var z = toB ? fb.z0 + (fb.z1 - fb.z0) * e : fb.z1 + (fb.z0 - fb.z1) * e;
        sd.ball.position.set(fb.x + Math.sin(u * Math.PI) * 0.12 * sd.s, 0.39 + Math.sin(u * Math.PI) * (toB ? 0.32 : 0.12), z);
        sd.ball.rotation.x += dt * (toB ? 9 : -9);
        var kickA = toB ? Math.max(0, 1 - u / 0.18) : Math.max(0, 1 - (1 - u) / 0.18), kickB = toB ? Math.max(0, 1 - (1 - u) / 0.18) : Math.max(0, 1 - u / 0.18);
        fb.a.kick = kickA * kickA; fb.b.kick = kickB * kickB;
      }
    }


    /* Giza from afar: the three great pyramids in their diagonal and the Sphinx, standing at the end of the road on Pyramids Road only.
       They sit beyond the fog, so they are hazed by hand towards the horizon colour and fade in/out with the stage. */
    /* the far landmarks stand beyond the fog: their feet melt into the horizon colour, so they rise out of the haze and never seem to hang in the air */
    function footHaze(m, top) {
      m.flatShading = true; m.userData.hz = { value: new T.Color(0xf6d3a0) };
      m.onBeforeCompile = function (sh) {
        sh.uniforms.uHz = m.userData.hz;
        sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vHy;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n vHy = (modelMatrix * vec4(transformed, 1.0)).y;');
        sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uHz; varying float vHy;\nvoid main() {').replace('#include <colorspace_fragment>', ' gl_FragColor.rgb = mix(uHz, gl_FragColor.rgb, smoothstep(-1.0, ' + top.toFixed(1) + ', vHy));\n#include <colorspace_fragment>');
      };
      m.customProgramCacheKey = function () { return 'foot' + top; };
      return m;
    }
    var giza = new T.Group(), gizaMats = [], gizaK = 0;
    (function () {
      function gm(hex, rep) { var m = new T.MeshLambertMaterial({ color: hex, fog: false, transparent: true, opacity: 0 }); footHaze(m, rep || 13); gizaMats.push({ m: m, base: new T.Color(hex) }); return m; }
      // real courses of stone: a stack of square steps (each one catches the light on its ledge) over a texture of blocks, no two courses quite alike
      var stone = canvasTex(256, 256, function (c, w, h) {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
        for (var y = 0; y < 8; y++) for (var x = -1; x < 9; x++) { var v = 205 + Math.random() * 50 | 0; c.fillStyle = 'rgb(' + v + ',' + (v - 4) + ',' + (v - 14) + ')'; c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 32 + 1, 30.5, 30); }
        for (var i = 0; i < 260; i++) { c.fillStyle = 'rgba(90,60,20,' + (Math.random() * 0.18).toFixed(2) + ')'; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 9, 2 + Math.random() * 4); }
      });
      stone.wrapS = stone.wrapT = T.RepeatWrapping; stone.anisotropy = 4;
      function pyramid(r, x, z, hex, n, casing) {
        var hw = r / Math.SQRT2, H = r * 0.9, st = H / n, P = [], N = [], U = [], I = [], c, f, m = gm(hex); m.map = stone;
        function quad(a, b2, c2, d, nx, ny, nz, uw, uh, u0) { var k = P.length / 3; P.push.apply(P, a.concat(b2, c2, d)); for (var i = 0; i < 4; i++) N.push(nx, ny, nz); U.push(u0, 0, u0 + uw, 0, u0 + uw, uh, u0, uh); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
        var top = casing ? Math.round(n * (1 - casing)) : n;
        for (c = 0; c < top; c++) {
          var w = hw * (1 - c / n) * (0.992 + Math.random() * 0.012), y0 = c * st, y1 = y0 + st, w2 = hw * (1 - (c + 1) / n) * 0.98, uw = w * 2 / 12, uh = 0.25, u0 = Math.random();
          quad([-w, y0, w], [w, y0, w], [w, y1, w], [-w, y1, w], 0, 0, 1, uw, uh, u0); quad([-w, y0, -w], [-w, y0, w], [-w, y1, w], [-w, y1, -w], -1, 0, 0, uw, uh, u0); quad([w, y0, w], [w, y0, -w], [w, y1, -w], [w, y1, w], 1, 0, 0, uw, uh, u0);
          quad([-w, y1, w], [w, y1, w], [w2, y1, w2], [-w2, y1, w2], 0, 1, 0, uw, 0.1, u0);
        }
        var g = new T.Mesh(bufGeo(new Float32Array(P), new Float32Array(N), new Float32Array(U), null, new Uint16Array(I)), m); g.position.set(x, 0, z); giza.add(g);
        if (casing) { var cw = hw * casing * 1.06, chh = H * casing, cg = new T.CylinderGeometry(0, cw * Math.SQRT2, chh, 4); cg.rotateY(Math.PI / 4); var cs = new T.Mesh(cg, gm(0xf0e2bd)); cs.position.set(x, H - chh / 2, z); giza.add(cs); }       // the smooth old casing still sits on top of Khafre
      }
      pyramid(58, -20, -205, 0xe2c48a, 34);              // Khufu: the biggest, furthest
      pyramid(52, 32, -190, 0xe4c78f, 32, 0.24);         // Khafre: nearly as tall, a little nearer, to the right
      pyramid(27, 66, -165, 0xe6ca94, 20);               // Menkaure, with the little queens' pyramids beside it
      pyramid(9, 86, -158, 0xdcbd84, 9); pyramid(8, 97, -156, 0xdcbd84, 8); pyramid(8.5, -58, -160, 0xdcbd84, 9);
      // sand under and around them (fades into the haze)
      var sand = new T.Mesh(new T.PlaneGeometry(520, 150), gm(0xd9bd82)); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -0.08, -170); giza.add(sand);
      // the Sphinx, seen from the front-left: lion body, paws, haunches, head with nemes and a worn face
      var sp = new T.Group(), SB = gm(0xd2b06f), SD = gm(0xc09a5a), SN = gm(0xb88f4f), SG = gm(0xe0c58e), SS = gm(0x7a5a30);
      function b(w, h, d, m, x, y, z, rx) { var q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); if (rx) q.rotation.x = rx; sp.add(q); return q; }
      function ball(r, m, x, y, z, sx, sy, sz) { var q = new T.Mesh(new T.SphereGeometry(r, 14, 10), m); q.position.set(x, y, z); q.scale.set(sx || 1, sy || 1, sz || 1); sp.add(q); return q; }
      b(8, 0.6, 17, SD, 0, 0.3, 0);                                                            // rock base
      ball(2.9, SB, 0, 2.7, -2.2, 1, 0.9, 2.1); ball(2.7, SD, 0, 2.6, -6.4, 1, 0.95, 1.1);    // rounded back and haunches
      b(1.7, 1.5, 8.2, SB, -1.8, 1.35, 6.4); b(1.7, 1.5, 8.2, SB, 1.8, 1.35, 6.4);            // front paws stretched out
      ball(0.95, SB, -1.8, 1.0, 10.5, 1, 0.8, 1.3); ball(0.95, SB, 1.8, 1.0, 10.5, 1, 0.8, 1.3);
      b(2.6, 3.0, 2.8, SB, 0, 3.7, 3.4, -0.18);                                                // chest and neck, rising
      // the head: a striped nemes that flares down to the shoulders, and the worn face looking up the road
      function hood(rt, rb, h, m, y, z, dz) { var hg = new T.CylinderGeometry(rt, rb, h, 8); hg.rotateY(Math.PI / 8); hg.scale(1, 1, dz); var q = new T.Mesh(hg, m); q.position.set(0, y, z); sp.add(q); return q; }
      hood(1.75, 2.75, 3.6, SN, 5.3, 3.5, 0.62); hood(1.05, 1.75, 0.75, SN, 7.45, 3.6, 0.8);
      for (var st = 0; st < 5; st++) hood(1.8 + st * 0.2, 1.86 + st * 0.2, 0.2, SG, 6.9 - st * 0.7, 3.5, 0.63);
      ball(1.4, SG, 0, 5.45, 4.3, 0.92, 1.22, 0.85);                                            // face
      b(1.9, 0.34, 0.5, SN, 0, 6.62, 5.0);                                                     // brow band
      b(0.42, 0.75, 0.4, SB, 0, 5.4, 5.5);                                                     // worn nose
      b(0.52, 0.2, 0.2, SS, -0.55, 5.85, 5.36); b(0.52, 0.2, 0.2, SS, 0.55, 5.85, 5.36);      // eyes
      b(0.8, 0.14, 0.2, SS, 0, 4.72, 5.36);                                                    // mouth
      b(0.3, 0.6, 0.3, SG, 0, 7.1, 5.05);                                                      // uraeus
      b(0.5, 0.5, 6, SD, 3.4, 0.9, -7);                                                        // tail
      sp.scale.setScalar(2.6); sp.position.set(-25, 0, -122); sp.rotation.y = 0.62; giza.add(sp);
      // a long dune on the right, and a caravan crossing its crest against the pyramids
      var DX0 = 9, DX1 = 170, DZ = -128, sh = new T.Shape(), di; function crest(x) { var u = (x - DX0) / (DX1 - DX0); return u <= 0 || u >= 1 ? 0 : 9.4 * Math.pow(Math.sin(Math.min(1, u * 2.4) * Math.PI / 2), 0.8) * Math.min(1, (1 - u) * 2.2) + Math.sin(x * 0.16) * 0.5 * Math.min(1, u * 2) * (1 - u); }
      sh.moveTo(DX0, -2); for (di = 0; di <= 40; di++) { var dx = DX0 + (DX1 - DX0) * di / 40; sh.lineTo(dx, crest(dx)); } sh.lineTo(DX1, -2);
      var dn = new T.Mesh(new T.ShapeGeometry(sh), gm(0xd6ac66, 7)); dn.position.z = DZ; giza.add(dn);
      var CG = GZ.camelGeo, cm = new T.MeshLambertMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0 }), fn = 5, mk = function (g, n) { var q = new T.InstancedMesh(g, cm, n); q.frustumCulled = false; q.instanceMatrix.setUsage(T.DynamicDrawUsage); giza.add(q); return q; };
      gizaMats.push({ m: cm, base: new T.Color(0xffffff) }); cm.userData.hz = { value: new T.Color() };
      var FB = mk(CG.body, fn), FN = mk(CG.neck, fn), FF = mk(CG.legF, fn * 2), FH = mk(CG.legB, fn * 2), fA = new T.Matrix4(), fB = new T.Matrix4();
      giza.userData.walk = function (t) {
        for (var i = 0; i < fn; i++) {
          var x = 74 - ((t * 1.5) % 62) - i * 8.4; if (x < 14) x += 62; var y = crest(x), sl = Math.atan2(crest(x - 2) - crest(x + 2), 4), ph = t * 3 + i * 1.3, k = 2.5 * Math.min(1, Math.max(0.01, (x - 14) / 5), Math.max(0.01, (76 - x) / 5));
          fA.copy(TRS(x, y - 0.15, DZ + 1.2, 0, Math.PI, 0, k)); fB.makeRotationZ(sl); fA.multiply(fB); FB.setMatrixAt(i, fA); FN.setMatrixAt(i, fB.copy(TRS(0.78, 1.62, 0, 0, 0, 0.12 + Math.sin(ph * 2) * 0.06)).premultiply(fA));
          for (var j = 0; j < 4; j++) (j < 2 ? FF : FH).setMatrixAt(i * 2 + j % 2, fB.copy(TRS(CG.LP[j].x, CG.LP[j].y, CG.LP[j].z, 0, 0, Math.sin(ph + (j % 2 ? Math.PI : 0) + (j < 2 ? 0 : 0.45)) * 0.34)).premultiply(fA));
        }
        FB.instanceMatrix.needsUpdate = FN.instanceMatrix.needsUpdate = FF.instanceMatrix.needsUpdate = FH.instanceMatrix.needsUpdate = true;
      };
    })();
    giza.visible = false; scene.add(giza);
    /* Cairo Stadium from afar: the big arcaded bowl with its red-and-white crown and four floodlight pylons, at the end of the road on the stadium stage only (hazed like Giza) */
    var arena = new T.Group(), arenaMats = [], arenaK = 0;
    (function () {
      function am(hex, emi) { var m = new T.MeshLambertMaterial({ color: hex, fog: false, transparent: true, opacity: 0 }); if (emi) m.emissive = new T.Color(emi); arenaMats.push({ m: m, base: new T.Color(hex) }); return m; }
      var CX = 46, CZ = -170, R = 40;
      var wall = new T.Mesh(new T.CylinderGeometry(R, R * 1.03, 17, 40, 1, true), am(0xe8dfc8)); wall.material.side = T.DoubleSide; wall.position.set(CX, 8.5, CZ); arena.add(wall);
      var inner = new T.Mesh(new T.CylinderGeometry(R * 0.78, R * 0.98, 15, 40, 1, true), am(0xb9ae94)); inner.material.side = T.DoubleSide; inner.position.set(CX, 7.5, CZ); arena.add(inner);
      var pit = new T.Mesh(new T.CircleGeometry(R * 0.78, 40), am(0x4f9a3a)); pit.rotation.x = -Math.PI / 2; pit.position.set(CX, 0.4, CZ); arena.add(pit);
      var crown = new T.Mesh(new T.CylinderGeometry(R * 1.04, R * 1.04, 2.2, 40, 1, true), am(0xd62839)); crown.material.side = T.DoubleSide; crown.position.set(CX, 17.6, CZ); arena.add(crown);
      var crownW = new T.Mesh(new T.CylinderGeometry(R * 1.05, R * 1.05, 0.9, 40, 1, true), am(0xf4f4f4)); crownW.material.side = T.DoubleSide; crownW.position.set(CX, 16.2, CZ); arena.add(crownW);
      var archM = am(0x5b4a38);
      for (var a2 = 0; a2 < 36; a2++) { var an = a2 / 36 * Math.PI * 2; if (Math.sin(an) > -0.1) { var ar = new T.Mesh(new T.BoxGeometry(2.0, 6.5, 0.6), archM); ar.position.set(CX + Math.cos(an) * (R * 1.025 - 0.2), 4.4, CZ + Math.sin(an) * (R * 1.025 - 0.2)); ar.rotation.y = -an + Math.PI / 2; arena.add(ar); } }
      var mastM = am(0xbfc5cc), panelM = am(0xf6f2d8, 0x403c20);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        var mx = CX + q[0] * R * 0.92, mz = CZ + q[1] * R * 0.92;
        var m = new T.Mesh(new T.CylinderGeometry(0.7, 1.0, 46, 6), mastM); m.position.set(mx, 23, mz); arena.add(m);
        var pn = new T.Mesh(new T.BoxGeometry(11, 5.5, 0.8), panelM); pn.position.set(mx, 47.5, mz); pn.rotation.y = q[0] * 0.5; arena.add(pn);
      });
      var gnd = new T.Mesh(new T.PlaneGeometry(520, 160), am(0x6f8a4a)); gnd.rotation.x = -Math.PI / 2; gnd.position.set(0, -0.08, CZ); arena.add(gnd);
    })();
    arena.visible = false; scene.add(arena);
    /* Luxor from afar: the pylon gate of a great temple flanked by two obelisks and a line of papyrus columns, at the end of the road on the Luxor stage only */
    var temple = new T.Group(), templeMats = [], templeK = 0;
    (function () {
      function tm(hex) { var m = new T.MeshLambertMaterial({ color: hex, fog: false, transparent: true, opacity: 0 }); footHaze(m, 15); templeMats.push({ m: m, base: new T.Color(hex) }); return m; }
      var ST = tm(0xd8b783), SD2 = tm(0xc29f68), GD = tm(0xd9a93c), DK = tm(0x4a3a28);
      function bx(w, h, d, m, x, y, z, rz) { var q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); if (rz) q.rotation.z = rz; temple.add(q); return q; }
      var Z = -165, X = 30;
      [-1, 1].forEach(function (k) {
        var tg = new T.CylinderGeometry(15, 19, 38, 4); tg.rotateY(Math.PI / 4); tg.scale(1, 1, 0.45); var tw = new T.Mesh(tg, ST); tw.position.set(X + k * 22, 19, Z); temple.add(tw);   // sloping pylon tower
        bx(23, 2.2, 11, SD2, X + k * 22, 38.6, Z);
        bx(2.4, 10, 0.5, GD, X + k * 22, 24, Z + 6.2);                                                                                             // gilded banner recess
      });
      bx(16, 28, 8, ST, X, 14, Z - 1); bx(8, 14, 0.6, DK, X, 7, Z + 3.2); bx(22, 2.4, 9, SD2, X, 29, Z - 1);                                        // gateway, door, lintel
      [-1, 1].forEach(function (k) { var ob = new T.Mesh(new T.CylinderGeometry(1.1, 2.4, 48, 4), SD2); ob.rotation.y = Math.PI / 4; ob.position.set(X + k * 50, 24, Z + 14); temple.add(ob); var tip = new T.Mesh(new T.CylinderGeometry(0, 1.1, 3.6, 4), GD); tip.rotation.y = Math.PI / 4; tip.position.set(X + k * 50, 49.8, Z + 14); temple.add(tip); });
      for (var c = 0; c < 8; c++) for (var sdx = -1; sdx <= 1; sdx += 2) { var col = new T.Mesh(new T.CylinderGeometry(1.5, 1.8, 15, 10), ST); col.position.set(X - 70 + sdx * 0 + c * 0, 7.5, 0); col.position.set(X + sdx * 12, 7.5, Z + 18 + c * 9); temple.add(col); var cap = new T.Mesh(new T.CylinderGeometry(2.4, 1.5, 2.2, 10), SD2); cap.position.set(X + sdx * 12, 16, Z + 18 + c * 9); temple.add(cap); }
      var gnd = new T.Mesh(new T.PlaneGeometry(520, 160), tm(0xdcb878)); gnd.rotation.x = -Math.PI / 2; gnd.position.set(0, -0.08, Z); temple.add(gnd);
    })();
    temple.visible = false; scene.add(temple);
    return {
      segs: segs, critters: CR, LIVE: LIVE, forcePolice: function () { POLICE.cool = 0; },
      roadMat: road.material,
      /* night factor 0..1: windows and shop displays light up, headlight halos fade in */
      /* village stage 0..4: segments recycled from now on are dressed for it; ground and sidewalk tints drift over a few seconds (instant = true snaps them) */
      setStage: function (i, instant) {
        curStage = Math.max(0, Math.min(STAGES.length - 1, i | 0)); setRoadStyle(curStage); setPadKind(curStage); groundTgt.setHex(STAGES[curStage].ground); padTgt.setHex(STAGES[curStage].pad);
        if (instant) { setRoadStyle(curStage); groundMat.color.copy(groundTgt); padMat.color.copy(padTgt); for (var k = 0; k < segs.length; k++) randomize(segs[k]); }
      },
      stage: function () { return curStage; },
      flyer: flyer, flyNow: function () { FLY.t = 0; }, airNow: function (typ, x) { airLaunch(typ, x); }, airInfo: function () { return AFL.map(function (a) { return [a.on, a.typ, +a.m.position.x.toFixed(1), +a.m.position.y.toFixed(1), +a.m.position.z.toFixed(1), a.m.visible]; }); },
      /* bend the road to the ground height h(z) (null = flat again) */
      setGround: function (h) {
        if (!h && !roadBent) return;
        var pa = road.geometry.attributes.position, rz = road.position.z;
        for (var i = 0; i < pa.count; i++) pa.setZ(i, h ? h(rz - pa.getY(i)) : 0);
        pa.needsUpdate = true; road.geometry.computeVertexNormals(); roadBent = !!h;
      },
      /* the town in the rain: on = it is raining, k = how hard (0..1) */
      setRain: setRain, rain: RN,
      setNight: function (n) {
        nightNow = n;
        glowWin();
        lampHalo.opacity = 0.02 + n * 0.4; Ent.coinNight(n);
        shopGlow.forEach(function (m) { m.emissive.setRGB(n * 0.95, n * 0.82, n * 0.6); });
        if (Ent.headGlowMat) Ent.headGlowMat.opacity = Math.min(1, n * 1.7) * 0.9;
        if (Ent.beamMat) Ent.beamMat.opacity = Math.min(1, n * 1.6) * 0.55;
      },
      update: function (dt, speed) {
        roadTex.offset.y = (roadTex.offset.y + speed * dt / tile) % 1;
        padTex.offset.y = (padTex.offset.y + speed * dt / 3) % 1;
        var ck = Math.min(1, dt * 0.6); groundMat.color.lerp(groundTgt, ck); padMat.color.lerp(padTgt, ck);
        gizaK += ((curStage === 6 ? 1 : 0) - gizaK) * Math.min(1, dt * 0.7);
        if (gizaK < 0.01 && !giza.visible) { /* hidden */ } else {
          giza.visible = gizaK >= 0.01; if (giza.visible) giza.userData.walk(Ent.clock || 0);
          var fc = scene.fog ? scene.fog.color : null;
          for (var gi = 0; gi < gizaMats.length; gi++) { var gmx = gizaMats[gi]; gmx.m.opacity = gizaK; if (fc) { gmx.m.color.copy(gmx.base).lerp(fc, 0.22); gmx.m.userData.hz.value.copy(fc); } }
        }

        templeK += ((curStage === 12 ? 1 : 0) - templeK) * Math.min(1, dt * 0.7);
        if (templeK < 0.01 && !temple.visible) { /* hidden */ } else {
          temple.visible = templeK >= 0.01;
          var fc3 = scene.fog ? scene.fog.color : null;
          for (var ti = 0; ti < templeMats.length; ti++) { var tmx = templeMats[ti]; tmx.m.opacity = templeK; if (fc3) { tmx.m.color.copy(tmx.base).lerp(fc3, 0.2); tmx.m.userData.hz.value.copy(fc3); } }
        }
        arenaK += ((curStage === 4 ? 1 : 0) - arenaK) * Math.min(1, dt * 0.7);
        if (arenaK < 0.01 && !arena.visible) { /* hidden */ } else {
          arena.visible = arenaK >= 0.01;
          var fc2 = scene.fog ? scene.fog.color : null;
          for (var ai = 0; ai < arenaMats.length; ai++) { var amx = arenaMats[ai]; amx.m.opacity = arenaK; if (fc2) amx.m.color.copy(amx.base).lerp(fc2, 0.18); }
        }
        waterTex.offset.y = (waterTex.offset.y + dt * 0.05) % 1;
        if (curStage === 10 || curStage === 13) { fieldMats.sea.map.offset.y = (fieldMats.sea.map.offset.y + dt * 0.03) % 1; fieldMats.corniche.map.offset.y = fieldMats.sea.map.offset.y; }
        if (FLY.on) {                                          // approach: from far ahead, high, descending over the right-hand side and passing overhead
          FLY.k += dt / 7.5; var u = FLY.k; flyer.position.set(FLY.x, 66 - 34 * u, -340 + 400 * u); flyer.rotation.x = 0.06; flyer.rotation.z = Math.sin(u * 3) * 0.03;
          flyGlow.material.opacity = 0.35 + nightNow * 0.65;
          if (u >= 1) { FLY.on = false; flyer.visible = false; }
        } else if (curStage === 8) { FLY.t -= dt; if (FLY.t <= 0) { FLY.t = rnd(10, 16); FLY.on = true; FLY.k = 0; FLY.x = (Math.random() < 0.5 ? -1 : 1) * rnd(9, 13); flyer.visible = true; } }
        if (STAGES[curStage].crop === 'airport') {              // schedule: take-off (right), landing (right), landing (left), repeat
          AIRQ.t -= dt;
          if (AIRQ.t <= 0) { AIRQ.t = rnd(2.8, 4.6); var aq = AIRQ.n++ % 3; if (aq === 0) airLaunch('off', 21); else if (aq === 1) airLaunch('land', 22); else airLaunch('land', -22); }
        }
        for (var ai = 0; ai < AFL.length; ai++) {
          var a = AFL[ai]; if (!a.on) continue;
          a.k += dt / (a.typ === 'off' ? 9 : 8); var au = a.k;
          if (a.typ === 'off') { a.m.position.set(a.x, 1.8 + 58 * au * au, -22 - 320 * au); a.m.rotation.x = 0.1 + 0.25 * Math.min(1, au * 3); }   // rolls, lifts its nose and climbs away
          else { a.m.position.set(a.x, 3 + 44 * Math.pow(Math.max(0, 1 - au), 1.5), -340 + 360 * au); a.m.rotation.x = 0.09; }                       // long shallow glide down to the runway
          a.gl.material.opacity = 0.35 + nightNow * 0.65;
          if (au >= 1) { a.on = false; a.m.visible = false; }
        }
        var span = NSEG * SEG;
        for (var i = 0; i < segs.length; i++) {
          var s = segs[i]; s.grp.position.z += speed * dt;
          if (s.grp.position.z > 26) { s.grp.position.z -= span; randomize(s); }
        }
      },
      /* make room on the sidewalk for a street event (world z range zw +- half): hide stalls, people, trees and lamps there */
      /* are there railway tracks on the road anywhere between these two points? (z0 further away than z1) */
      railIn: function (z0, z1) { return segs.some(function (sd) { var z = sd.grp.position.z; return sd.railRoad.visible && z + SEG / 2 > z0 && z - SEG / 2 < z1; }); },
      roadIn: function (z0, z1) { return segs.some(function (sd) { var z = sd.grp.position.z; return !sd.railRoad.visible && z + SEG / 2 > z0 && z - SEG / 2 < z1; }); },
      stationNear: function (s, zw, half) { return segs.some(function (sd) { return sd.s === s && (sd.police.visible || sd.gas.visible) && Math.abs(sd.grp.position.z - zw) < half + SEG / 2; }); },
      syncSmall: SMALL,
      clearSide: function (s, zw, half) {
        for (var i = 0; i < segs.length; i++) {
          var sd = segs[i]; if (sd.s !== s) continue;
          var gz = sd.grp.position.z; if (gz + SEG / 2 < zw - half - 1.5 || gz - SEG / 2 > zw + half + 1.5) continue;
          sd.kiosk.visible = sd.cart.visible = sd.tree.visible = sd.tree2.visible = sd.flw.visible = sd.bin.visible = sd.lamp.visible = sd.stalls.visible = false;
          if (half <= 1 && !sd.play && !sd.foot && !sd.live && !sd.wet) {           // a zebra crossing needs only its own two metres: the rest of the pavement keeps its people
            sd.people.forEach(function (p) { if (!p.active) return; if (Math.abs(gz + p.root.position.z - zw) < half + 1.8) { p.active = p.root.visible = false; } else if (p.walk) { p.walk = 0; p.mode = 'idle'; } });
            continue;
          }
          sd.people.forEach(function (p) { p.active = false; p.root.visible = false; });
          sd.foot = null; sd.flock = null; sd.kit = null; sd.ball.visible = false; killPlay(sd);
        }
      },
      /* animate the townspeople; react = true while the runner is sprinting (heads turn, some wave as he flashes past) */
      updateLife: function (dt, t, react, dogs) {
        CR.begin(); GZ.begin(); dt = Math.min(dt, 0.1); rainTick(dt);
        for (var i = 0; i < segs.length; i++) {
          var sd = segs[i], gz = sd.grp.position.z;
          if (gz < -110 || gz > 30) { sd.crowd.visible = false; continue; }
          if (sd.gz && gz > -100 && gz < 12) GZ.draw(sd, gz, dt, t); lifeCritters(sd, gz, dt, t); if (sd.live && gz > -96) animLive(sd, t);
          if (sd.stBobs.length && sd.field.visible) for (var bi = 0; bi < sd.stBobs.length; bi++) { var bg = sd.stBobs[bi]; if (bg.parent.visible) { if (bg.userData.lod) { bg.children[0].visible = gz >= -24; bg.children[1].visible = gz < -24; if (gz < -60 || bg.userData.lod === 2) continue; } var bu = bg.userData.bob; var bw = t * 5.4 - bu * 0.95; bg.position.y = Math.pow(Math.abs(Math.sin(bw * 0.5)), 1.3) * (bu % 2 ? 0.26 : 0.17); bg.position.z = Math.sin(t * 1.9 + bu * 1.7) * 0.07; } }   // the fans jump up and down, each row out of step
          if (sd.nx && sd.nx.boat.visible) { sd.nx.boat.position.y = BOATY + Math.sin(t * 1.1 + sd.grp.id) * 0.07; sd.nx.boat.rotation.z = Math.sin(t * 0.9 + sd.grp.id) * 0.05; }   // boats ride the swell
          if (sd.nx && sd.nx.swim[0].g.visible) {                              // the swimmers bob in the Mediterranean and windmill their arms
            for (var wi = 0; wi < sd.nx.swim.length; wi++) { var sw = sd.nx.swim[wi]; if (!sw.g.visible) continue; sw.g.position.y = SEAY + 0.08 + Math.sin(t * 2.1 + sw.ph) * 0.05; sw.g.rotation.z = Math.sin(t * 3 + sw.ph) * 0.35; sw.g.rotation.x = Math.sin(t * 2.2 + sw.ph) * 0.12; }
          }
          var anyP = false, hurry = false; if (sd.wet) rainSeg(sd, dt, gz); callOuts(sd, gz, dogs);
          for (var j = 0; j < sd.people.length; j++) {
            var p = sd.people[j]; if (!p.active) continue;
            if (p.rn && rainMove(sd, p, dt, gz)) { hurry = true; }
            if (!p.root.visible) continue;
            if (p.circ) { var cc = p.circ; cc.a += dt * cc.w; var sg = cc.w > 0 ? 1 : -1; p.root.position.set(cc.x + Math.cos(cc.a) * cc.r, 0.28, cc.z + Math.sin(cc.a) * cc.r); p.root.rotation.y = Math.atan2(-Math.sin(cc.a) * sg, Math.cos(cc.a) * sg); }
            if (p.walk) { p.root.position.z += p.walk * dt * Math.max(0, Math.cos(p.root.rotation.y) * (p.walk > 0 ? 1 : -1));   /* turns round first, then sets off: never walks backwards */ if (Math.abs(p.root.position.z) > 7.3) { p.walk = 0; p.mode = 'idle'; } }
            var wz = gz + p.root.position.z;                                   // world z (runner is at 0, camera behind at +z)
            if (gz < -94 || gz > 18) continue;                                 // a whole pavement at a time: far ones are lost in the haze anyway
            anyP = true;
            if (p.umb) CR.brolly(p.root.position.x + Math.cos(p.root.rotation.y) * 0.2 + Math.sin(p.root.rotation.y) * 0.22, p.root.position.y + 1.2 * p.root.scale.x, wz - Math.sin(p.root.rotation.y) * 0.2 + Math.cos(p.root.rotation.y) * 0.22, p.root.rotation.y, p.umbK, p.umb, p.kind === 'kid' ? 0.74 : 1);
            if (wz <= -19 && !(p.rn && wz > -52 && (p.rn.st === 'go' || p.rn.st === 'back' || p.rn.st === 'pose' || p.mode === 'call'))) { if (wz > -64 && (p.walk || p.circ) && (p.mode === 'walk' || p.mode === 'run' || p.mode === 'skip' || p.mode === 'waiter')) animPerson(p, dt, t); continue; }   // strollers keep stepping until they are lost in the haze (they used to slide along with stiff legs)
                                                     // far away: the joints stop animating (still one draw call)
            var near = false;                                                  // most townspeople mind their own business; only the few picked in placeLife take notice
            if (p.rx && react) {
              if (p.rx === 'wave') { near = wz > -18 && wz < 2; p.waver = true; if (near) { p.walk = 0; p.mode = 'idle'; var tw = -p.s * (wz < -4 ? 0.9 : 1.6) - p.root.rotation.y; p.root.rotation.y += Math.atan2(Math.sin(tw), Math.cos(tw)) * Math.min(1, dt * 8); } }
              else if (p.rx === 'race') { if (p.mode === 'idle' && !p.raced && wz > -9) { p.raced = true; p.mode = 'run'; p.walk = -7.5; p.root.rotation.y = Math.PI; } else if (p.mode === 'idle' && wz < 3) { p.root.rotation.y = -p.s * Math.PI / 2; near = p.waver = true; } }
              else if (p.rx === 'dogs' && dogs && !(p.sc > 0) && wz > -5 && wz < 0) { p.rx = null; p.sc = 1.1; p.walk = 0; p.mode = 'idle'; p.food.visible = false; }
            }
            if (p.sc > 0) { p.sc = Math.max(0, p.sc - dt); if (p.sc > 0.75 && Math.abs(p.root.position.x) < ROAD_W / 2 + 1.7) p.root.position.x += p.s * dt * 0.9; var ty = -p.s * Math.PI / 2 - p.root.rotation.y; p.root.rotation.y += Math.atan2(Math.sin(ty), Math.cos(ty)) * Math.min(1, dt * 12); }
            // head turns towards the road (and the runner) relative to the body
            var toRoad = -p.s * Math.PI / 2, rel = toRoad - p.root.rotation.y; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
            p.lookYaw = Math.max(-1.2, Math.min(1.2, rel));
            p.look += ((near ? 1 : 0) - p.look) * Math.min(1, dt * (near ? 10 : 2));
            p.wave += ((near && p.waver ? 1 : 0) - p.wave) * Math.min(1, dt * (near ? 9 : 2.5));
            animPerson(p, dt, t);
          }
          sd.crowd.visible = anyP; if (anyP) { sd.crowd.trim(gz < -21); var rest = gz < -30 && !hurry && sd.crowd.posed() && (sd.tick = (sd.tick || i) + 1) % 4 !== 0; sd.crowd.rest = rest; for (j = 0; j < sd.people.length; j++) sd.people[j].root.resting = rest && !sd.people[j].food.visible; }
        }
        CR.end(); GZ.end();
      }
    };
  };

  /* sky dome: the colour at the horizon is exactly the fog colour, so the street fades seamlessly into the sky.
     Soft drifting clouds and a warm sun glow sit above it. */
  Ent.createSky = function (scene, horizon) {
    var m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: true, fog: false,
      uniforms: { top: { value: new T.Color(0x1f63c9) }, mid: { value: new T.Color(0x6fb8ee) }, hor: { value: new T.Color(horizon) }, sun: { value: new T.Color(0xffe6b0) }, time: { value: 0 }, night: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
      fragmentShader: 'uniform vec3 top, mid, hor, sun; uniform float time, night; varying vec3 vD; vec3 dN;\n' +
        'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
        'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
        'float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }\n' +
        'void main(){ dN = normalize(vD); float h = dN.y; vec3 c = mix(hor, mid, smoothstep(0.0, 0.2, h)); c = mix(c, top, smoothstep(0.16, 0.7, h));\n' +
        ' float sd = max(0.0, dot(dN, normalize(vec3(-0.35, 0.22, -1.0))));\n' +
        ' c += sun * (pow(sd, 90.0) * 0.3 + pow(sd, 9.0) * 0.13);\n' +
        ' if (h > 0.02) { vec2 uv = dN.xz / (h + 0.28) * 1.4 + vec2(time * 0.012, time * 0.004); float n = fbm(uv * 1.4);\n' +
        '   float cl = smoothstep(0.52, 0.8, n) * smoothstep(0.03, 0.2, h) * (1.0 - smoothstep(0.6, 0.95, h));\n' +
        '   float shade = smoothstep(0.5, 0.9, fbm(uv * 1.4 + vec2(0.15, 0.22)));\n' +
        '   vec3 cc = mix(vec3(1.0, 0.97, 0.92), vec3(1.0, 0.8, 0.62), pow(sd, 2.0)); cc = mix(cc, mid * 0.95, shade * 0.35); cc = mix(cc, mid * 1.5 + sun * 0.13, smoothstep(0.3, 1.0, night) * 0.92);\n' +
        '   c = mix(c, cc, cl * 0.88); }\n' +
        ' float disc = smoothstep(0.99835, 0.99885, sd); c = mix(c, mix(sun, vec3(1.0, 0.99, 0.93), 0.72), disc * 0.96); c += sun * smoothstep(0.985, 0.9984, sd) * 0.2 * (1.0 - disc);\n' +   // a round sun (the moon at night) with a soft halo
        ' if (night > 0.01 && h > 0.05) { vec2 sq = dN.xz / (h + 0.3) * 46.0, sp = floor(sq); float hs = hash(sp); vec2 so = fract(sq) - 0.3 - 0.4 * vec2(hash(sp + 7.0), hash(sp + 13.0)); float st = step(0.94, hs) * smoothstep(0.1 + 0.14 * fract(hs * 91.0), 0.02, length(so)); float tw = 0.6 + 0.4 * sin(time * 3.0 + hash(sp) * 40.0); c += vec3(1.0, 0.95, 0.85) * st * tw * night * smoothstep(0.05, 0.3, h); }\n' +
        ' gl_FragColor = vec4(c, 1.0);\n #include <colorspace_fragment>\n}'
    });
    var dome = new T.Mesh(new T.SphereGeometry(150, 32, 18), m); dome.renderOrder = 1000; dome.frustumCulled = false; scene.add(dome);
    return dome;
  };

  /* Memory: once a picture or a model is on the graphics chip, the page's own copy is never read again, yet it used to stay for the whole visit
     (about 200 MB, enough for an iPhone to throw the page out and reload it). The copies are let go here, in small groups.
     Kept: anything redrawn later (painted words, overhead signs), re-coloured later (keepCopy) or small. */
  var spare = [];
  T.BufferAttribute.prototype.onUploadCallback = function () { if (this.count >= 600 && this.usage === T.StaticDrawUsage && !this.isInstancedBufferAttribute && !this.keepCopy && !this.version) spare.push(this); };
  Ent.freed = false;
  /* A model whose copy has been let go can no longer be changed: asking for it used to make every later picture fail (the rain did exactly that, and the screen stood still). Such a request is now simply passed over. */
  Object.defineProperty(T.BufferAttribute.prototype, 'needsUpdate', { configurable: true, set: function (v) { if (v !== true) return; if (this.letGo) { Ent.lateAsk = (Ent.lateAsk || 0) + 1; return; } this.version++; } });
  Ent.freeCopies = function (done, send) {
    for (var n = 0; spare.length && n < 60; n++) { var a = spare.pop(); if (a.array.length && !a.keepCopy) { a.array = new a.array.constructor(0); a.letGo = true; Ent.freed = true; } }
    var all = Ent.allTex, i = 0; n = 0;
    for (; i < all.length && n < 20; i++) { var t = all[i], im = t.image; if (!im || !im.getContext || !im.width || t.freed || !done.has(t)) continue; if (t.userData.redraw || (!arReady && arTexList.some(function (q) { return q.t === t; }))) continue; if (all.some(function (q) { return q !== t && q.image === im && !done.has(q); })) continue;      // the same drawing is still waiting to be sent for another surface
      send(t); t.freed = true; im.width = im.height = 0; Ent.freed = true; n++; }
    return spare.length > 0 || n > 0;
  };
  Ent.init = function () { initTextures(); initPickups(); };
  global.Ent = Ent;
})(window);
