/* Living scenery: leafy trees, palms, climbers, grass and crops that sway in the wind, soft ground shadows, birds and drifting petals.
   Every plant is one draw call: leaves are small cards cut out of one shared texture atlas, trunks use the atlas' bark cell. */
(function (global) {
  'use strict';
  var T = global.THREE, F = { time: { value: 0 }, wind: { value: 1 } };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }

  /* ---------- atlas: 4 x 2 cells of 256 px. 0 broad leaves, 1 blossom, 2 palm frond, 3 bark, 4 grass, 5 fine leaves, 6 crop, 7 wheat ---------- */
  var CELL = 256, atlas = null;
  function leaf(g, x, y, a, len, wid, l) {
    g.save(); g.translate(x, y); g.rotate(a);
    var gr = g.createLinearGradient(0, -wid, 0, wid), c1 = Math.min(255, l + 34) | 0, c2 = Math.max(0, l - 26) | 0;
    gr.addColorStop(0, 'rgb(' + c1 + ',' + c1 + ',' + c1 + ')'); gr.addColorStop(0.5, 'rgb(' + (l | 0) + ',' + (l | 0) + ',' + (l | 0) + ')'); gr.addColorStop(1, 'rgb(' + c2 + ',' + c2 + ',' + c2 + ')');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, -wid, len, 0); g.quadraticCurveTo(len * 0.45, wid, 0, 0); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(2, 0); g.lineTo(len * 0.9, 0); g.stroke();
    g.restore();
  }
  function makeAtlas() {
    var W = CELL * 4, H = CELL * 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d');
    function cell(i, fn) { g.save(); g.translate((i % 4) * CELL, (i >> 2) * CELL); g.beginPath(); g.rect(3, 3, CELL - 6, CELL - 6); g.clip(); fn(); g.restore(); }
    cell(0, function () { for (var i = 0; i < 74; i++) { var k = 1 - i / 74, a = Math.random() * 6.283, r = 18 + 74 * k * Math.sqrt(Math.random()); leaf(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + rnd(-0.9, 0.9), rnd(28, 42), rnd(9, 14), 130 + 95 * (1 - k) + rnd(-18, 18)); } });
    cell(1, function () {
      for (var i = 0; i < 26; i++) { var a = Math.random() * 6.283, r = 88 * Math.sqrt(Math.random()), x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, s = rnd(13, 19), l = 165 + i * 3; for (var p = 0; p < 5; p++) { var pa = p * 1.2566 + i; g.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'; g.beginPath(); g.ellipse(x + Math.cos(pa) * s * 0.62, y + Math.sin(pa) * s * 0.62, s * 0.72, s * 0.5, pa, 0, 7); g.fill(); } g.fillStyle = 'rgb(120,120,120)'; g.beginPath(); g.arc(x, y, s * 0.2, 0, 7); g.fill(); }
    });
    cell(2, function () {                                                  // a frond along u, rib in the middle, leaflets slanting to the tip
      for (var sd = -1; sd <= 1; sd += 2) for (var i = 0; i < 34; i++) { var u = i / 34, L = 116 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.8)) * rnd(0.88, 1.04); leaf(g, 6 + u * 228, 128, sd * (1.12 - u * 0.62), L, 5.6, 150 + rnd(-22, 40)); }
      g.strokeStyle = 'rgb(225,225,205)'; g.lineWidth = 5; g.beginPath(); g.moveTo(3, 128); g.lineTo(236, 128); g.stroke();
    });
    cell(3, function () {
      g.fillStyle = 'rgb(205,205,205)'; g.fillRect(0, 0, CELL, CELL);
      for (var i = 0; i < 220; i++) { var l = 130 + Math.random() * 110 | 0; g.strokeStyle = 'rgba(' + l + ',' + l + ',' + l + ',.5)'; g.lineWidth = 1 + Math.random() * 4; var x = Math.random() * CELL, y = Math.random() * CELL; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-5, 5), y + rnd(20, 60)); g.stroke(); }
    });
    cell(4, function () { for (var i = 0; i < 60; i++) { var x = rnd(14, 242), h = rnd(80, 225), b = rnd(-34, 34), l = rnd(130, 235) | 0; g.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'; g.beginPath(); g.moveTo(x - 5, 254); g.quadraticCurveTo(x + b * 0.2, 254 - h * 0.6, x + b, 254 - h); g.quadraticCurveTo(x + b * 0.2 + 5, 254 - h * 0.55, x + 5, 254); g.fill(); } });
    cell(5, function () { for (var i = 0; i < 170; i++) { var k = 1 - i / 170, a = Math.random() * 6.283, r = 12 + 88 * k * Math.sqrt(Math.random()); leaf(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + rnd(-0.7, 0.7), rnd(22, 34), rnd(3.6, 5.6), 125 + 95 * (1 - k) + rnd(-20, 20)); } });
    cell(6, function () { for (var p = 0; p < 5; p++) { var x = 28 + p * 50 + rnd(-7, 7), h = rnd(165, 225); g.strokeStyle = 'rgb(170,170,170)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 254); g.lineTo(x, 254 - h); g.stroke(); for (var i = 0; i < 9; i++) leaf(g, x, 250 - h * (i + 0.6) / 9.4, i % 2 ? -0.75 + rnd(-0.2, 0.2) : Math.PI + 0.75 + rnd(-0.2, 0.2), rnd(44, 66), 8, 140 + i * 9); } });
    cell(7, function () { for (var i = 0; i < 46; i++) { var x = rnd(12, 244), h = rnd(130, 215), b = rnd(-16, 16), l = rnd(170, 235) | 0; g.strokeStyle = 'rgb(' + (l - 30) + ',' + (l - 30) + ',' + (l - 30) + ')'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 254); g.quadraticCurveTo(x, 254 - h * 0.6, x + b, 254 - h); g.stroke(); g.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'; for (var e = 0; e < 5; e++) { g.beginPath(); g.ellipse(x + b + (e % 2 ? 3 : -3), 254 - h - e * 6, 4, 6.5, e % 2 ? 0.5 : -0.5, 0, 7); g.fill(); } } });
    // colour and alpha are kept apart, so the shrunken copies used far away do not get black fringes round the leaves
    var al = g.getImageData(0, 0, W, H).data, c2 = document.createElement('canvas'); c2.width = W; c2.height = H; var g2 = c2.getContext('2d'); g2.fillStyle = 'rgb(168,168,168)'; g2.fillRect(0, 0, W, H); g2.drawImage(cv, 0, 0);
    var d = new Uint8Array(g2.getImageData(0, 0, W, H).data.buffer); for (var i = 3; i < d.length; i += 4) d[i] = al[i];
    var t = new T.DataTexture(d, W, H, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  function uvOf(c, u, v) { return [((c % 4) + 0.02 + u * 0.96) / 4, ((c >> 2) + 0.02 + (1 - v) * 0.96) / 2]; }

  /* ---------- one material for every plant: cut-out leaves, soft rounded lighting, wind ---------- */
  F.material = function () {
    if (F.mat) return F.mat;
    atlas = atlas || makeAtlas();
    var m = new T.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.36, side: T.DoubleSide });
    m.userData.keep = true;
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uT = F.time; sh.uniforms.uW = F.wind;
      sh.vertexShader = 'attribute float sway; uniform float uT, uW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        'vec3 transformed = position;\n float wp = modelMatrix[0].x * 5.0 + modelMatrix[0].z * 9.0;\n' +
        ' float gust = 0.6 + 0.4 * sin(uT * 0.55 + wp);\n' +
        ' transformed.x += sway * uW * gust * (sin(uT * 1.5 + wp + position.y * 0.35) * 0.13 + sin(uT * 4.7 + position.z * 3.1 + position.x * 2.3) * 0.035);\n' +
        ' transformed.z += sway * uW * gust * (cos(uT * 1.2 + wp + position.y * 0.3) * 0.09 + sin(uT * 5.3 + position.x * 3.7) * 0.03);\n' +
        ' transformed.y += sway * uW * sin(uT * 3.1 + position.x * 2.9 + position.z * 2.1) * 0.022;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    return (F.mat = m);
  };

  /* ---------- geometry builder ---------- */
  function B() { this.p = []; this.n = []; this.c = []; this.u = []; this.s = []; this.i = []; this.k = 0; }
  B.prototype.v = function (x, y, z, nx, ny, nz, col, cell, u, v, sw) { var q = uvOf(cell, u, v); this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); this.u.push(q[0], q[1]); this.s.push(sw); return this.k++; };
  B.prototype.quad = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };
  B.prototype.solid = function (geo, m, colFn, sw) {
    var pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv, N = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), n = new T.Vector3(), o = this.k;
    for (var i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m); n.fromBufferAttribute(na, i).applyMatrix3(N).normalize(); this.v(v.x, v.y, v.z, n.x, n.y, n.z, colFn(v), 3, 0.05 + 0.9 * ua.getX(i), 0.05 + 0.9 * ua.getY(i), typeof sw === 'function' ? sw(v) : sw || 0); }
    if (geo.index) for (i = 0; i < geo.index.count; i++) this.i.push(geo.index.getX(i) + o); else for (i = 0; i < pa.count; i++) this.i.push(i + o);
  };
  B.prototype.geo = function () {
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('sway', new T.Float32BufferAttribute(this.s, 1)); g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 0.4; return g;
  };
  function C(h, k) { var c = new T.Color(h); return c.multiplyScalar(k || 1); }
  function mixed(a, b, t, k) { var c = a.clone().lerp(b, Math.max(0, Math.min(1, t))); return c.multiplyScalar(k || 1); }
  var X = new T.Vector3(), Y = new T.Vector3(), D = new T.Vector3(), Q = new T.Vector3();
  function card(b, px, py, pz, dir, size, cell, col, nrm, sw) {              // a leafy card facing dir, spun at random, lit as part of a round crown
    D.copy(dir).normalize(); X.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(D).normalize(); Y.crossVectors(D, X);
    var h = size / 2, id = [], S = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    for (var i = 0; i < 4; i++) { var s = S[i]; id.push(b.v(px + X.x * h * s[0] + Y.x * h * s[1], py + X.y * h * s[0] + Y.y * h * s[1], pz + X.z * h * s[0] + Y.z * h * s[1], nrm.x, nrm.y, nrm.z, col, cell, s[2], s[3], sw)); }
    b.quad(id[0], id[1], id[2], id[3]);
  }
  function limb(b, x0, y0, z0, x1, y1, z1, r0, r1, col, seg) {
    var a = new T.Vector3(x0, y0, z0), e = new T.Vector3(x1, y1, z1), L = a.distanceTo(e), g = new T.CylinderGeometry(r1, r0, L, seg || 6, 1, true), m = new T.Matrix4();
    m.compose(a.clone().add(e).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), e.clone().sub(a).normalize()), new T.Vector3(1, 1, 1));
    b.solid(g, m, function (v) { return C(col, 0.95 + 0.25 * Math.min(1, v.y / 2)); }, 0);
  }
  /* a grown limb: one smooth skin round a curved path, with ridges of bark running up it. pts = [[x, y, z]...], rs = radii */
  function bough(b, pts, rs, col, seg, ridge) {
    var c = new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), n = Math.max(2, (pts.length - 1) * 2), ring = [], i, j, U = new T.Vector3(0.31, 0.07, 0.95).normalize();
    for (i = 0; i <= n; i++) {
      var t = i / n, o = c.getPoint(t), d = c.getTangent(t), s = new T.Vector3().crossVectors(U, d).normalize(), w = new T.Vector3().crossVectors(d, s), f = t * (rs.length - 1), k = Math.min(rs.length - 2, f | 0), r = rs[k] + (rs[k + 1] - rs[k]) * (f - k), row = [];
      for (j = 0; j <= seg; j++) { var a = j / seg * Math.PI * 2, g = Math.sin(a * 3 + 1 + t * 1.7) * 0.6 + Math.sin(a * 5 - t * 2.3) * 0.4, q = r * (1 + ridge * g), nx = s.x * Math.cos(a) + w.x * Math.sin(a), ny = s.y * Math.cos(a) + w.y * Math.sin(a), nz = s.z * Math.cos(a) + w.z * Math.sin(a), m = Math.cos(a * 3 + 1 + t * 1.7) * ridge * 1.4; row.push(b.v(o.x + nx * q, o.y + ny * q, o.z + nz * q, nx + (s.x * Math.sin(a) - w.x * Math.cos(a)) * m, ny, nz + (s.z * Math.sin(a) - w.z * Math.cos(a)) * m, C(col, (0.98 + 0.25 * Math.min(1, o.y / 2)) * (1 + g * 0.2)), 3, 0.05 + 0.9 * j / seg, 0.05 + 0.9 * t, 0)); }
      ring.push(row);
    }
    for (i = 0; i < n; i++) for (j = 0; j < seg; j++) b.quad(ring[i][j], ring[i][j + 1], ring[i + 1][j + 1], ring[i + 1][j]);
  }
  /* crown = lumps [radius, x, y, z, flatness]; cols = [shade, body, sunlit]; bloom = [cell-1 colours], fruit = colour */
  function makeTree(o) {
    var b = new B(), sh = C(o.cols[0], 1.35), mid = C(o.cols[1], 1.65), hi = C(o.cols[2], 1.75), lo = 1e9, top = -1e9;
    o.crown.forEach(function (q) { lo = Math.min(lo, q[2] - q[0] * q[4]); top = Math.max(top, q[2] + q[0] * q[4]); });
    var th = o.th, r = o.r || 0.17;
    bough(b, [[0, -0.04, 0], [0.02, th * 0.12, 0.01], [0.07, th * 0.5, 0.04], [0, th * 1.02, 0]], [r * 1.75, r * 1.18, r * 0.98, r * 0.86], o.bark, 10, 0.13);
    for (var q = 0; q < 5; q++) { var ra = q * 1.257 + 0.3, rc = Math.cos(ra), rs = Math.sin(ra); bough(b, [[rc * r * 0.6, th * 0.13, rs * r * 0.6], [rc * r * 1.5, 0.05, rs * r * 1.5], [rc * r * 2.7, -0.05, rs * r * 2.7]], [r * 0.4, r * 0.36, 0.02], o.bark, 5, 0.05); }   // roots gripping the ground
    o.crown.forEach(function (q, i) { if (i) bough(b, [[0, th * 0.86, 0], [q[1] * 0.22, th * 0.86 + (q[2] - th * 0.86) * 0.42, q[3] * 0.22], [q[1] * 0.8, q[2] - q[0] * q[4] * 0.35, q[3] * 0.8]], [r * 0.66, r * 0.42, r * 0.2], o.bark, 6, 0.08); else bough(b, [[0, th, 0], [q[1] * 0.4 + 0.03, (th + q[2]) / 2, q[3] * 0.4], [q[1], q[2], q[3]]], [r * 0.84, r * 0.55, r * 0.3], o.bark, 6, 0.08); });
    var cy = (lo + top) / 2;
    o.crown.forEach(function (q) {
      var R = q[0], f = q[4];
      b.solid(new T.IcosahedronGeometry(1, 1), new T.Matrix4().compose(new T.Vector3(q[1], q[2], q[3]), new T.Quaternion(), new T.Vector3(R * 0.72, R * 0.72 * f, R * 0.72)), function (v) { return mixed(sh, mid, (v.y - lo) / (top - lo) * 0.7, 0.62); }, function (v) { return 0.5 * Math.min(1, v.y / top); });   // dark heart of the crown
      var n = Math.round((o.n || 21) * R * R * (0.6 + 0.4 * f) + 7);
      for (var i = 0; i < n; i++) {
        var y = 1 - 1.72 * (i + 0.5) / n, a = i * 2.39996 + R * 9, rr = Math.sqrt(1 - y * y), k = rnd(0.82, 1.04);
        Q.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
        var px = q[1] + Q.x * R * k, py = q[2] + Q.y * R * f * k, pz = q[3] + Q.z * R * k, t = (py - lo) / (top - lo);
        var nr = new T.Vector3(px * 0.75 + Q.x * 0.6, (py - cy) * 0.9 + Q.y * 0.5 + 0.35, pz * 0.75 + Q.z * 0.6).normalize();
        var dir = new T.Vector3(Q.x + rnd(-0.5, 0.5), Q.y * 0.8 + rnd(-0.4, 0.5), Q.z + rnd(-0.5, 0.5)), sw = 0.45 + 0.75 * Math.min(1, py / top);
        var bl = o.bloom && Math.random() < (o.bloomK || 0.6) * (0.25 + t);
        var col = bl ? C(pick(o.bloom), (0.95 + 0.75 * t) * rnd(0.82, 1.15)) : t < 0.5 ? mixed(sh, mid, t * 2, rnd(0.85, 1.12)) : mixed(mid, hi, t * 2 - 1, rnd(0.88, 1.14));
        card(b, px, py, pz, dir, (o.size || 0.95) * rnd(0.8, 1.2) * (bl ? 0.9 : 1), bl ? 1 : o.cell || 0, col, nr, sw);
      }
      if (o.fruit) for (i = 0; i < 7; i++) { var fa = Math.random() * 6.28, fy = rnd(-0.7, 0.5), fr = Math.sqrt(1 - fy * fy); b.solid(new T.IcosahedronGeometry(0.095, 1), new T.Matrix4().makeTranslation(q[1] + Math.cos(fa) * fr * R * 1.02, q[2] + fy * R * f, q[3] + Math.sin(fa) * fr * R * 1.02), function () { return C(o.fruit, 1.35); }, 0.8); }
    });
    return b.geo();
  }
  F.TREES = [
    { id: 'ficus', w: 24, bark: 0x7a6a58, th: 2.3, cols: [0x1f5a2c, 0x3b8a3c, 0x86c455], crown: [[1.35, 0, 3.5, 0, 0.92], [0.95, 0.75, 3.9, 0.3, 0.9], [0.95, -0.7, 3.8, -0.35, 0.9], [0.9, 0.1, 4.5, 0, 0.85], [0.8, -0.2, 3.3, 0.8, 0.85]] },
    { id: 'poinciana', w: 15, bark: 0x80695a, th: 2.5, bloom: [0xf0381f, 0xff5a2a, 0xe02a22], bloomK: 0.72, cols: [0x2e6b2c, 0x4f9c3c, 0x9ccc5a], crown: [[1.35, 0, 3.75, 0, 0.5], [1.05, 1.0, 3.75, 0.3, 0.5], [1.05, -1.0, 3.7, -0.3, 0.5], [0.95, 0.1, 4.0, 0.8, 0.5], [0.95, -0.1, 4.05, -0.8, 0.5]] },
    { id: 'jacaranda', w: 12, bark: 0x6e5d50, th: 2.4, bloom: [0x8a5fd6, 0xa884ec, 0x7549c4], bloomK: 0.72, cols: [0x3f6b3c, 0x63964a, 0xa6c46a], crown: [[1.25, 0, 3.7, 0, 0.8], [0.9, 0.8, 4.1, 0.2, 0.8], [0.9, -0.75, 4.0, -0.3, 0.8], [0.8, 0, 4.75, 0, 0.8]] },
    { id: 'lebbek', w: 14, bark: 0x6b5844, th: 2.6, cell: 5, cols: [0x3c6a24, 0x6ba232, 0xc3da62], crown: [[1.3, 0, 3.8, 0, 0.75], [1.0, 0.95, 4.1, -0.2, 0.7], [1.0, -0.9, 4.05, 0.3, 0.7], [0.85, 0, 4.7, 0, 0.75]] },
    { id: 'orange', w: 10, bark: 0x6a5440, th: 1.7, r: 0.12, fruit: 0xff8a1e, cols: [0x1d5426, 0x2f7d34, 0x6db24a], crown: [[1.15, 0, 2.7, 0, 0.95], [0.7, 0.4, 3.3, 0.2, 0.9], [0.7, -0.45, 3.1, -0.25, 0.9]] },
    { id: 'cypress', w: 7, bark: 0x5a4634, th: 0.8, r: 0.13, cell: 5, n: 34, size: 0.8, cols: [0x173f26, 0x2a6338, 0x5a9450], crown: [[0.72, 0, 1.7, 0, 1.5], [0.66, 0.02, 2.9, 0, 1.6], [0.48, 0, 4.1, 0, 1.7], [0.28, 0, 5.1, 0, 1.9]] },
    { id: 'olive', w: 7, bark: 0x8a7a66, th: 1.6, r: 0.2, cell: 5, cols: [0x55684a, 0x7f966c, 0xc2cfa2], crown: [[1.1, 0, 2.75, 0, 0.8], [0.75, 0.65, 3.15, 0.2, 0.8], [0.75, -0.6, 3.05, -0.25, 0.8]] },
    { id: 'oleander', w: 9, bark: 0x6e5a48, th: 1.4, r: 0.1, bloom: [0xff6fae, 0xff9cc8, 0xf04f94], bloomK: 0.8, cols: [0x2a602f, 0x4a8d42, 0x90bf5f], crown: [[1.0, 0, 2.4, 0, 1], [0.7, 0.4, 3.1, 0.1, 0.95], [0.7, -0.4, 2.9, -0.2, 0.95]] }
  ];
  var treeGeo = {}, palmG = [];
  F.tree = function (i) { return treeGeo[i] || (treeGeo[i] = makeTree(F.TREES[i])); };

  /* ---------- date palm: diamond-scarred trunk, a full crown of arching feathered fronds, an old brown skirt, date bunches ---------- */
  function makePalm(H) {
    var b = new B(), lx = rnd(-0.5, 0.5), n = 9, i, j;
    function cx(t) { return lx * t * t; }
    n = Math.round(H * 3.2);                                                    // the trunk: rings of cut leaf stumps, each flaring out over the one below and turned half a step
    for (i = 0; i < n; i++) {
      var t0 = i / n, t1 = (i + 1) / n, S = 8, R0 = 0.225 - 0.07 * t0 + 0.09 * Math.pow(1 - t0, 9), lo = [], hi = [], tt = [], dk = C(0x6f5433, 0.95), lt = C(i % 2 ? 0x9a7c56 : 0x8b6d48, 1.12);
      for (j = 0; j <= S; j++) { var a0 = (j + (i % 2) * 0.5) / S * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), up = j % 2 ? 0.055 : -0.02, u3 = 0.05 + 0.9 * j / S;
        lo.push(b.v(cx(t0) + c0 * R0, H * t0 - 0.03, s0 * R0, c0, -0.1, s0, dk, 3, u3, 0.1, 0)); hi.push(b.v(cx(t1) + c0 * R0 * 1.22, H * t1 + up, s0 * R0 * 1.22, c0, 0.25, s0, lt, 3, u3, 0.6, 0)); tt.push(b.v(cx(t1) + c0 * R0 * 0.93, H * t1 + 0.01, s0 * R0 * 0.93, c0 * 0.3, 0.95, s0 * 0.3, dk, 3, u3, 0.9, 0)); }
      for (j = 0; j < S; j++) { b.quad(lo[j], hi[j], hi[j + 1], lo[j + 1]); b.quad(hi[j], tt[j], tt[j + 1], hi[j + 1]); }
    }
    b.solid(new T.IcosahedronGeometry(0.34, 1), new T.Matrix4().makeTranslation(lx, H, 0), function () { return C(0x6f5a34, 1.1); }, 0.2);
    var FN = 22;
    for (i = 0; i < FN; i++) {
      var ring = i % 3, a = i * 2.39996, up = [1.15, 0.72, 0.25][ring] + rnd(-0.12, 0.12), L = [2.5, 3.0, 2.8][ring] * rnd(0.92, 1.08), W = 0.66, dead = ring === 2 && i % 4 === 2, N = 6;
      var ca = Math.cos(a), sa = Math.sin(a), px = 0, py = 0, ang = up, prev = null, base = dead ? C(0xa8844a, 1.35) : mixed(C(0x2c6426), C(0x5f9e38), rnd(0.2, 0.9), 1.55), tip = dead ? C(0xc9a565, 1.4) : C(0xa2c856, 1.5);
      for (j = 0; j <= N; j++) {
        var u = j / N, w = W * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.7))), bx = lx + ca * px, bz = sa * px, by = H + 0.12 + py, col = mixed(base, tip, u * 0.8, 1), sw = 0.35 + u * 1.5;
        var ny = Math.cos(ang), nh = -Math.sin(ang), dr = 0.2 * w / W, row = [];
        for (var e = -1; e <= 1; e++) row.push(b.v(bx - sa * w * e, by - Math.abs(e) * dr, bz + ca * w * e, nh * ca - sa * e * 0.5, ny * 0.9 + 0.25, nh * sa + ca * e * 0.5, col, 2, u, 0.5 + e * 0.5, sw));
        if (prev) { b.quad(prev[0], row[0], row[1], prev[1]); b.quad(prev[1], row[1], row[2], prev[2]); }
        prev = row; px += Math.cos(ang) * L / N; py += Math.sin(ang) * L / N; ang -= (0.16 + 0.045 * (2 - ring) + 0.045 * j);
      }
    }
    for (i = 0; i < 4; i++) { var da = i * 1.57 + 0.4; for (j = 0; j < 9; j++) b.solid(new T.IcosahedronGeometry(0.09, 0), new T.Matrix4().makeTranslation(lx + Math.cos(da) * 0.42 + rnd(-0.13, 0.13), H - 0.25 - j * 0.055, Math.sin(da) * 0.42 + rnd(-0.13, 0.13)), function () { return C(pick([0xc8541c, 0xe07a22, 0xa83c18]), 1.3); }, 0.4); }
    return b.geo();
  }
  F.palm = function (i) { return palmG[i] || (palmG[i] = makePalm([6.4, 7.4, 5.6][i % 3])); };
  F.mesh = function (geo) { var m = new T.Mesh(geo, F.material()); return m; };

  /* ---------- small plants ---------- */
  function tuft(b, x, y, z, w, h, cell, c0, c1, sw) {                       // two crossed cards standing on the ground
    var a = Math.random() * 3.14;
    for (var k = 0; k < 2; k++) { var dx = Math.cos(a + k * 1.57) * w / 2, dz = Math.sin(a + k * 1.57) * w / 2; b.quad(b.v(x - dx, y, z - dz, 0, 1, 0.2, c0, cell, 0, 0, 0), b.v(x + dx, y, z + dz, 0, 1, 0.2, c0, cell, 1, 0, 0), b.v(x + dx, y + h, z + dz, 0, 1, 0.2, c1, cell, 1, 1, sw), b.v(x - dx, y + h, z - dz, 0, 1, 0.2, c1, cell, 0, 1, sw)); }
  }
  function bush(b, x, y, z, r, cols, bloom, bk) {
    var n = Math.round(13 + r * 26), sh = C(cols[0], 1.3), hi = C(cols[1], 1.7);
    b.solid(new T.IcosahedronGeometry(r * 0.7, 1), new T.Matrix4().makeTranslation(x, y + r * 0.55, z), function () { return sh.clone().multiplyScalar(0.6); }, 0.2);
    for (var i = 0; i < n; i++) { var yy = 1 - 1.2 * (i + 0.5) / n, a = i * 2.39996, rr = Math.sqrt(Math.max(0, 1 - yy * yy)), v = new T.Vector3(Math.cos(a) * rr, yy, Math.sin(a) * rr), bl = bloom && Math.random() < (bk || 0.5); card(b, x + v.x * r, y + r * 0.55 + v.y * r * 0.85, z + v.z * r, new T.Vector3(v.x + rnd(-0.4, 0.4), v.y + rnd(-0.2, 0.5), v.z + rnd(-0.4, 0.4)), r * rnd(0.85, 1.2), bl ? 1 : 0, bl ? C(pick(bloom), 1.55) : mixed(sh, hi, 0.5 + yy * 0.5, rnd(0.85, 1.12)), new T.Vector3(v.x, v.y + 0.5, v.z).normalize(), 0.35); }
  }
  var GREEN = [0x2a652c, 0x6fb044];
  F.flowerBed = function (cols) {                                           // stone-edged bed: three flowering shrubs with grass between them
    var b = new B(); [[0, -1.6, 0.36], [0.1, 0, 0.42], [-0.05, 1.5, 0.36]].forEach(function (q) { bush(b, q[0], 0, q[1], q[2], GREEN, cols, 0.55); });
    for (var i = 0; i < 9; i++) tuft(b, rnd(-0.22, 0.22), 0, rnd(-2.1, 2.1), 0.42, rnd(0.22, 0.4), 4, C(0x2f6a28, 1.4), C(0x8cc04e, 1.6), 0.4);
    return b.geo();
  };
  F.pot = function (cols) {
    var b = new B(); b.solid(new T.CylinderGeometry(0.3, 0.21, 0.42, 12), new T.Matrix4().makeTranslation(0, 0.21, 0), function (v) { return C(0xc4572f, v.y > 0.38 ? 1.5 : 1.15); }, 0); b.solid(new T.CylinderGeometry(0.33, 0.33, 0.08, 12), new T.Matrix4().makeTranslation(0, 0.42, 0), function () { return C(0xd66a3c, 1.4); }, 0);
    bush(b, 0, 0.42, 0, 0.42, GREEN, cols, 0.45); return b.geo();
  };
  F.climber = function (cols, H) {                                         // bougainvillea spilling down a wall (the wall is the plane x = 0, leaves grow towards +x)
    var b = new B(), n = 90, sh = C(0x2c6a2e, 1.35), hi = C(0x6aa844, 1.6);
    for (var i = 0; i < n; i++) { var u = Math.random(), v = Math.pow(Math.random(), 0.7), w = 0.4 + 1.5 * v * (0.7 + 0.3 * Math.sin(v * 9)), z = (u - 0.5) * 2 * w + Math.sin(v * 4) * 0.35, bl = Math.random() < 0.35 + 0.45 * v, out = 0.1 + 0.42 * (1 - Math.abs(u - 0.5) * 2) * (0.4 + 0.6 * v); card(b, out, 0.4 + v * (H - 0.4), z, new T.Vector3(1, rnd(-0.2, 0.7), rnd(-0.7, 0.7)), rnd(0.6, 0.95), bl ? 1 : 0, bl ? C(pick(cols), 1.55 * rnd(0.85, 1.1)) : mixed(sh, hi, v, rnd(0.85, 1.1)), new T.Vector3(1, 0.7, (u - 0.5) * 1.2).normalize(), 0.35); }
    limb(b, 0.08, 0, 0.1, 0.1, H * 0.6, -0.05, 0.07, 0.04, 0x6e5a44, 5); return b.geo();
  };
  F.lawn = function (W, L) {                                                // short uneven blades for a planted island
    var b = new B(), i, c0 = C(0x3f7a2c, 1.35), c1 = C(0x9fd05a, 1.6); for (i = 0; i < 70; i++) tuft(b, rnd(-W / 2, W / 2), 0, rnd(-L / 2, L / 2), rnd(0.3, 0.5), rnd(0.1, 0.22), 3, c0, c1, 0.4);
    return b.geo();
  };
  F.verge = function (kind, SEG) {                                         // one road segment of grass / wheat / maize along the edge of a field (x grows away from the road)
    var b = new B(), i, r;
    if (kind === 'grass' || kind === 'dry') { var c0 = kind === 'dry' ? C(0x8a7440, 1.3) : C(0x3a702a, 1.35), c1 = kind === 'dry' ? C(0xd6bd74, 1.5) : C(0x9cc856, 1.6); for (i = 0; i < (kind === 'dry' ? 18 : 60); i++) tuft(b, Math.pow(Math.random(), 1.6) * 5, 0, rnd(-SEG / 2, SEG / 2), rnd(0.5, 0.95), rnd(0.28, 0.62), 4, c0, mixed(c0, c1, rnd(0.6, 1)), 0.45); }
    else {
      var wh = kind === 'wheat', H = wh ? 0.85 : 1.15, cc = wh ? [C(0x9a7428, 1.4), C(0xf2cf6a, 1.6)] : [C(0x27571f, 1.35), C(0x86c048, 1.65)];
      for (r = 0; r < 8; r++) for (i = 0; i < 10; i++) { var z0 = -SEG / 2 + i * SEG / 10, x = 0.5 + r * 0.95 + rnd(-0.08, 0.08), h = H * rnd(0.85, 1.12), k = rnd(0.88, 1.1), lo = cc[0].clone().multiplyScalar(k), hi = cc[1].clone().multiplyScalar(k), dx = rnd(-0.25, 0.25), z1 = z0 + SEG / 10 + 0.12; b.quad(b.v(x - dx, 0, z0, -0.2, 1, 0.3, lo, wh ? 7 : 6, 0, 0, 0), b.v(x + dx, 0, z1, -0.2, 1, 0.3, lo, wh ? 7 : 6, 1, 0, 0), b.v(x + dx, h, z1, -0.2, 1, 0.3, hi, wh ? 7 : 6, 1, 1, 0.6), b.v(x - dx, h, z0, -0.2, 1, 0.3, hi, wh ? 7 : 6, 0, 1, 0.6));
        tuft(b, x + 0.45, 0, z0 + rnd(0, 1.4), 0.95, h * 0.95, wh ? 7 : 6, lo, hi, 0.6); }
    }
    return b.geo();
  };

  /* ---------- soft shadows on the ground: two instanced decals (plain blobs, and dappled light under trees) ---------- */
  function shTex(dapple) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 128; var g = cv.getContext('2d');
    if (!dapple) { var r = g.createRadialGradient(64, 64, 6, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.66)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
    else for (var i = 0; i < 230; i++) { var a = Math.random() * 6.28, q = 52 * Math.sqrt(Math.random()), s = 3 + Math.random() * 8 * (1 - q / 75); g.fillStyle = 'rgba(255,255,255,' + (0.35 * (1 - q / 80)).toFixed(2) + ')'; g.beginPath(); g.ellipse(64 + Math.cos(a) * q, 64 + Math.sin(a) * q, s, s * 0.7, a, 0, 7); g.fill(); }
    return new T.CanvasTexture(cv);
  }
  var bT = null; F.blobTex = function () { return bT || (bT = shTex(false)); };
  F.shadows = function (scene) {
    var g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    function layer(dap, max, op) { var m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: 0x141a30, map: dap ? shTex(true) : F.blobTex(), transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), max); m.frustumCulled = false; m.count = 0; m.renderOrder = 1; m.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(m); return { m: m, n: 0, max: max, op: op }; }
    var L = [layer(false, 220, 0.62), layer(true, 60, 0.8)];
    return {
      begin: function (k) { L[0].n = L[1].n = 0; L[0].m.material.opacity = L[0].op * k; L[1].m.material.opacity = L[1].op * k; },
      add: function (l, x, y, z, sx, sz) { var q = L[l]; if (q.n >= q.max) return; var a = q.m.instanceMatrix.array, o = q.n++ * 16; a[o] = sx; a[o + 1] = a[o + 2] = a[o + 3] = a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = a[o + 7] = a[o + 8] = a[o + 9] = 0; a[o + 10] = sz; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; },
      end: function () { L.forEach(function (q) { q.m.count = q.n; q.m.visible = q.n > 0; q.m.instanceMatrix.needsUpdate = true; }); }
    };
  };

  /* ---------- the air: a flock of white birds wheeling over the street, petals and leaves drifting past ---------- */
  F.air = function (scene) {
    var NB = 9, NP = 34, bg = window.Figures.geo('gull', 0);                       // sculpted white birds with grey backs and dark wing tips; the wings bend from the shoulder
    var bm = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x23282e, side: T.DoubleSide, fog: false }); bm.onBeforeCompile = function (s) { s.uniforms.uT = F.time; s.vertexShader = '#if __VERSION__ >= 300\n#define BIRD_ID float(gl_InstanceID)\n#else\n#define BIRD_ID (instanceMatrix[3].x * 3.0 + instanceMatrix[3].z)\n#endif\nuniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; float id = BIRD_ID, fl = (0.15 + sin(uT * 8.0 + id * 1.7)) * smoothstep(-0.5, 0.4, sin(uT * 0.6 + id * 0.35)), ax = abs(position.x), a1 = fl * 0.55 + 0.12, a2 = fl * 0.75 - 0.18, in1 = min(ax, 0.42), out1 = max(0.0, ax - 0.42); transformed.x = sign(position.x) * (in1 * cos(a1) + out1 * cos(a2)); transformed.y += in1 * sin(a1) + out1 * sin(a2);'); };
    var birds = new T.InstancedMesh(bg, bm, NB); birds.frustumCulled = false; scene.add(birds);
    var pg = (function () { var v = [0, 0, -0.055, 0.026, 0.008, -0.022, 0.03, 0.012, 0.012, 0.012, 0.006, 0.042, -0.012, 0.006, 0.042, -0.03, 0.012, 0.012, -0.026, 0.008, -0.022], n = [], g = new T.BufferGeometry(); for (var i = 0; i < 7; i++) n.push(0, 1, 0); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex([0, 6, 1, 6, 5, 1, 1, 5, 2, 5, 4, 2, 2, 4, 3]); return g; })(),   // a curved petal, not a paper square
      pm = new T.MeshLambertMaterial({ side: T.DoubleSide }), pet = new T.InstancedMesh(pg, pm, NP); pet.frustumCulled = false; scene.add(pet);
    var P = [], o = new T.Object3D(), cols = [0xff7ab0, 0xf0482c, 0xa884ec, 0x9cc856, 0xffd86a, 0xffffff];
    for (var i = 0; i < NP; i++) { P.push({ x: rnd(-7, 7), y: rnd(0.4, 6), z: rnd(-34, 6), a: Math.random() * 6.28, v: rnd(0.35, 0.8) }); pet.setColorAt(i, new T.Color(cols[i % cols.length])); }
    var flock = { a: 0, r: 24, y: 19 };
    return function (dt, speed, show) {
      birds.visible = pet.visible = show; if (!show) return; var t = F.time.value;
      flock.a += dt * 0.16;
      for (var i = 0; i < NB; i++) { var row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1, a = flock.a - row * 0.075, r = flock.r + sd * row * 1.3; o.position.set(Math.cos(a) * r, flock.y + Math.sin(a * 2.0) * 2.5 + Math.sin(t * 0.9 + i) * 0.4, -62 + Math.sin(a) * r * 0.55); o.rotation.set(0, -a + Math.PI, 0); o.rotation.z = 0.25; o.scale.setScalar(1.15); o.updateMatrix(); birds.setMatrixAt(i, o.matrix); }
      birds.instanceMatrix.needsUpdate = true;
      for (i = 0; i < NP; i++) { var p = P[i]; p.y -= p.v * dt; p.x += (0.5 + Math.sin(t * 1.3 + p.a) * 0.9) * dt; p.z += speed * dt; if (p.y < 0.1 || p.z > 7) { p.y = p.z > 7 ? rnd(0.8, 6) : rnd(3, 6); p.z = p.z > 7 ? rnd(-36, -22) : p.z; p.x = rnd(-7, 6); } o.position.set(p.x, p.y, p.z); o.rotation.set(t * 1.8 + p.a, p.a, t * 1.1 + p.a * 2); o.scale.setScalar(Math.max(0, Math.min(1, (-0.5 - p.z) / 6))); o.updateMatrix(); pet.setMatrixAt(i, o.matrix); }
      pet.instanceMatrix.needsUpdate = true;
    };
  };

  /* ---------- a dancing crowd in one draw call: hops, swaying, waving and clapping arms are done on the graphics chip ---------- */
  F.crowdMat = function () {
    if (F.cm) return F.cm; var m = new T.MeshLambertMaterial({ vertexColors: true }); m.userData.keep = true;
    m.onBeforeCompile = function (s) { s.uniforms.uT = F.time; s.vertexShader = 'attribute vec4 aD; attribute vec3 aP; attribute vec2 aX; attribute vec2 aO; uniform float uT;\n vec3 rot(vec3 v, vec3 k, float a){ return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }\n' + s.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed = position; vec3 R = vec3(aX.x, 0.0, -aX.y), Fw = vec3(aX.y, 0.0, aX.x); float ph = uT * 5.2 + aD.x;\n' +
      ' float bt = sin(ph), q = aD.z < 0.5 ? 0.0 : 1.0, D = aD.z;\n' +
      ' if (aD.y != 0.0) { float ax = 0.0, az = 0.0, s2 = sin(ph * 2.0); if (D < 0.5) { ax = -0.35; az = aD.y * (aD.y > 0.0 ? 0.1 : 0.05); } else if (D < 1.5) ax = -0.75 + aD.y * s2 * 0.4; else if (D < 2.5) az = aD.y * (2.15 + sin(ph + aD.y) * 0.3); else if (D < 4.5) { ax = -1.0; az = -aD.y * (0.12 + 0.24 * s2); } else if (D < 5.5) { if (aD.y > 0.0) { ax = -2.3 + bt * 0.55; az = 0.25 + cos(ph) * 0.3; } else { ax = -0.2; az = -1.1 + bt * 0.2; } } else ax = aD.y > 0.0 ? -1.15 : -0.35;\n' +
      '  transformed = aP + rot(rot(position - aP, Fw, az), R, ax); }\n' +
      ' vec3 C = vec3(aO.x, 0.0, aO.y); float dance = D > 1.5 && D < 5.5 ? 1.0 : 0.0, lat = dot(position - C, R), up = position.y - aD.w;\n' +
      ' if (aD.y == 0.0 && up < 0.8 && D > 1.5 && D < 2.5) { float st = max(0.0, lat > 0.0 ? bt : -bt); transformed.y += st * 0.13 * (1.0 - up / 0.8 * 0.6); }\n' +                                                   // stepping from foot to foot
      ' transformed += R * sin(ph * 0.5) * 0.05 * dance * smoothstep(0.5, 0.95, up) * (1.0 - smoothstep(0.95, 1.4, up));\n' +                                                                                          // hips
      ' transformed.y += abs(sin(ph * mix(0.5, 1.0, q))) * mix(0.02, 0.085, q * dance); transformed += R * sin(ph * mix(0.5, 1.0, q)) * 0.05 * up * mix(0.5, 1.0, dance);\n' +
      ' float tw = sin(ph * 0.5 + 1.0) * 0.42 * dance; transformed = C + rot(transformed - C, vec3(0.0, 1.0, 0.0), tw);'); };
    return (F.cm = m);
  };
  F.bakeCrowd = function (root) {
    root.updateMatrixWorld(true); var inv = root.matrixWorld.clone().invert(), P = [], N = [], C2 = [], A = [], V = [], XX = [], O = [], I = [], n = 0, kill = [];
    root.traverse(function (w) {
      if (w.name !== 'wp') return; kill.push(w); var u = w.userData, mode = u.d || 0, OX = 0, OZ = 0, M0 = new T.Matrix4().multiplyMatrices(inv, w.matrixWorld), ry = w.rotation.y, by = w.position.y; OX = M0.elements[12]; OZ = M0.elements[14];
      w.traverse(function (m) {
        if (!m.isMesh) return; var arm = 0, pv = new T.Vector3(), q = m; while (q !== w) { if (q.name === 'wl' || q.name === 'wr') { arm = q.name === 'wl' ? -1 : 1; pv.setFromMatrixPosition(new T.Matrix4().multiplyMatrices(inv, q.matrixWorld)); } q = q.parent; }
        var g = m.geometry, M = new T.Matrix4().multiplyMatrices(inv, m.matrixWorld), NM = new T.Matrix3().getNormalMatrix(M), a = new T.Vector3(), ca = g.attributes.color, mc = m.material.color;
        for (var i = 0; i < g.attributes.position.count; i++) { a.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M); P.push(a.x, a.y, a.z); a.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(NM).normalize(); N.push(a.x, a.y, a.z); if (ca && m.material.vertexColors) C2.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else C2.push(mc.r, mc.g, mc.b); A.push(u.ph, arm, mode, by); V.push(pv.x, pv.y, pv.z); XX.push(Math.cos(ry), Math.sin(ry)); O.push(OX, OZ); }
        if (g.index) for (i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + n); else for (i = 0; i < g.attributes.position.count; i++) I.push(i + n); n += g.attributes.position.count;
      });
    });
    kill.forEach(function (w) { w.parent.remove(w); }); if (!n) return null;
    var G = new T.BufferGeometry(); [['position', P, 3], ['normal', N, 3], ['color', C2, 3], ['aD', A, 4], ['aP', V, 3], ['aX', XX, 2], ['aO', O, 2]].forEach(function (q) { G.setAttribute(q[0], new T.Float32BufferAttribute(q[1], q[2])); }); G.setIndex(I);
    var me = new T.Mesh(G, F.crowdMat()); root.add(me); return me;
  };
  global.Flora = F;
})(window);
