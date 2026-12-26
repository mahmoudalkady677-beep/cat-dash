/* MEOW RUN - the sculpted street: house fronts, shop fronts, awnings, cornices, tiled roofs, doors, balconies and lanterns as real relief, not only paint.
   Original shapes, made in code for this game. A house front is one shape with the house itself, so it costs no extra drawing. */
(function () {
  'use strict';
  var T = window.THREE, S = window.Street = {};
  /* a bag of flat faces. Every face is given its outward direction; corners may carry a paint-chart place (u, v) and a shade */
  function Bag() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.f = []; this.fine = 0; }
  Bag.prototype.face = function (P, n, U, k, N) {                                             // P: 3 or 4 corners in order; n: which way it looks; N: own direction for each corner (rounded shapes)
    var b = this.p.length / 3, a = P[0], e = P[1], f = P[2], x = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], y = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], d = (x[1] * y[2] - x[2] * y[1]) * n[0] + (x[2] * y[0] - x[0] * y[2]) * n[1] + (x[0] * y[1] - x[1] * y[0]) * n[2], j;
    for (j = 0; j < P.length; j++) { var q = N ? N[j] : n, kk = k == null ? 1 : k.length ? k[j] : k; this.p.push(P[j][0], P[j][1], P[j][2]); this.n.push(q[0], q[1], q[2]); this.u.push(U ? U[j][0] : 0, U ? U[j][1] : 0); this.c.push(kk, kk, kk); }
    var I = this.fine ? this.f : this.i;                                                       // (fine details are left out of the distant copy)
    if (d >= 0) { I.push(b, b + 1, b + 2); if (P.length > 3) I.push(b, b + 2, b + 3); } else { I.push(b, b + 2, b + 1); if (P.length > 3) I.push(b, b + 3, b + 2); }
  };
  Bag.prototype.geo = function (fix) {
    if (fix) fix(this);
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.f.length ? this.i.concat(this.f) : this.i);
    if (this.f.length) { var far = g.userData.far = new T.BufferGeometry(); for (var k in g.attributes) far.setAttribute(k, g.attributes[k]); far.setIndex(this.i); g.computeBoundingSphere(); far.boundingSphere = g.boundingSphere; }     // the lighter copy for the distance
    return g;
  };
  /* ---------- house fronts. Paint chart: 256 wide for the wall + 32 for plain colours; one tile = 4 floors = 9 m, 15.6 m long ---------- */
  var CW = 288, LEN = 15.6, WN = 9, TH = 9, SW = { iron: 0, white: 1, green: 2, clay: 3, pink: 4, blue: 5, yellow: 6, wood: 7 };
  S.CW = CW; S.swatches = ['#26262c', '#ffffff', '#3f9d4a', '#d9694a', '#ff8fb0', '#6ec6ff', '#ffd54a', '#6b4226'];
  S.wall = function (feats, h) { var side = 1;                                    // (made for the right-hand pavement; the left-hand one turns it round)
                                                            // unit block (stretched to width x h x LEN by the caller) with its street side in relief
    var B = new Bag(), k0 = 0, X = function (a) { return a / 256 * LEN - LEN / 2; }, Y = function (b) { return TH * (k0 + 1 - b / 256); };
    // everything below works in metres: [along, up, out of the wall]
    function uvT(a, b) { return [a / CW, Y(b) / h]; }
    function uvS(s) { return [(256 + 16) / CW, (k0 + 1 - (s * 32 + 16) / 256) * TH / h]; }
    function quad(P, n, U, k) { B.face(P, n, U, k); }
    /* a block from a0,b0 to a1,b1 (chart places) standing d0..d1 out of the wall. o.s = plain colour, o.t = [a, b] chart place for the sides, o.e = bevel in metres, o.f = front keeps the picture */
    function block(a0, b0, a1, b1, d0, d1, o) {
      var x0 = X(a0), x1 = X(a1), y1 = Y(b0), y0 = Y(b1), e = o.e || 0, us = o.s != null ? uvS(o.s) : uvT(o.t[0], o.t[1]), pic = o.s == null && o.f !== 0, ei = e / LEN * 256, ej = e / TH * 256, U = [us, us, us, us], dn = d1 - e, V = pic ? [uvT(a0 + ei, b1 - ej), uvT(a1 - ei, b1 - ej), uvT(a1 - ei, b0 + ej), uvT(a0 + ei, b0 + ej)] : U;
      if (y1 > h + 0.01) return;
      var fw = B.fine; if (d1 < 0.15) B.fine = 1; var big = B.fine;
      quad([[x0 + e, y0 + e, d1], [x1 - e, y0 + e, d1], [x1 - e, y1 - e, d1], [x0 + e, y1 - e, d1]], [0, 0, 1], V, 1);
      if (e) {
        B.fine = 1; var r = 0.707; quad([[x0, y1, dn], [x1, y1, dn], [x1 - e, y1 - e, d1], [x0 + e, y1 - e, d1]], [0, r, r], U, 1.08); quad([[x0, y0, dn], [x1, y0, dn], [x1 - e, y0 + e, d1], [x0 + e, y0 + e, d1]], [0, -r, r], U, 0.8);
        quad([[x0, y0, dn], [x0, y1, dn], [x0 + e, y1 - e, d1], [x0 + e, y0 + e, d1]], [-r, 0, r], U, 0.95); quad([[x1, y0, dn], [x1, y1, dn], [x1 - e, y1 - e, d1], [x1 - e, y0 + e, d1]], [r, 0, r], U, 0.95);
      }
      B.fine = big;
      quad([[x0, y1, d0], [x1, y1, d0], [x1, y1, dn], [x0, y1, dn]], [0, 1, 0], U, 1.05); if (y0 > 0.05) quad([[x0, y0, d0], [x1, y0, d0], [x1, y0, dn], [x0, y0, dn]], [0, -1, 0], U, 0.55);
      if (d1 < 0.3) B.fine = 1;
      quad([[x0, y0, d0], [x0, y1, d0], [x0, y1, dn], [x0, y0, dn]], [-1, 0, 0], U, 0.82); quad([[x1, y0, d0], [x1, y1, d0], [x1, y1, dn], [x1, y0, dn]], [1, 0, 0], U, 0.82); B.fine = fw;
    }
    function frame(a0, b0, a1, b1, w, d, t) { block(a0, b0, a0 + w, b1, 0, d, { t: t }); block(a1 - w, b0, a1, b1, 0, d, { t: t }); block(a0 + w, b0, a1 - w, b0 + w, 0, d, { t: t }); }
    function bars(a0, b0, a1, b1, d, n) {                                                       // an iron railing standing d out, with its two sides
      B.fine = 1; var i, I = { s: SW.iron }, D = Math.max(0.02, d); block(a0, b0, a1, b0 + 1.6, D - 0.05, D, I); block(a0, b1 - 1.4, a1, b1 - 0.4, D - 0.04, D, I);
      for (i = 0; i <= n; i++) { var a = a0 + (a1 - a0 - 0.6) * i / n, x = X(a), z = X(a + 0.6), y0 = Y(b1), y1 = Y(b0), U = [uvS(0), uvS(0), uvS(0), uvS(0)]; quad([[x, y0, D], [z, y0, D], [z, y1, D], [x, y1, D]], [0, 0, 1], U, 1.3); quad([[z, y0, D - 0.035], [z, y0, D], [z, y1, D], [z, y1, D - 0.035]], [1, 0, 0], U, 1); quad([[x, y0, D - 0.035], [x, y0, D], [x, y1, D], [x, y1, D - 0.035]], [-1, 0, 0], U, 1); }
      if (d > 0.2) [a0, a1].forEach(function (a) { var x = X(a), U = [uvS(0), uvS(0), uvS(0), uvS(0)], y1 = Y(b0), y0 = Y(b0 + 1.6), n2 = a === a0 ? -1 : 1; quad([[x, y0, 0], [x, y0, d], [x, y1, d], [x, y1, 0]], [n2, 0, 0], U, 1.2); quad([[x - 0.02, y1, 0], [x - 0.02, y1, d], [x + 0.02, y1, d], [x + 0.02, y1, 0]], [0, 1, 0], U, 1.4);
        for (var q = 1; q < 4; q++) { var z = d * q / 4; quad([[x, Y(b1), z], [x, Y(b1), z + 0.035], [x, y1, z + 0.035], [x, y1, z]], [n2, 0, 0], U, 1.2); } }); B.fine = 0;
    }
    function ball(a, b, d, r, s, sq) { var x = X(a), y = Y(b), U = [uvS(s), uvS(s), uvS(s), uvS(s)], i, j, P = function (i, j) { var t = i / 4 * Math.PI, p = j / 7 * Math.PI * 2; return [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)]; }; for (i = 0; i < 4; i++) for (j = 0; j < 7; j++) { var N = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; if (i === 0) N.splice(1, 1); else if (i === 3) N.splice(3, 1); B.face(N.map(function (n) { return [x + n[0] * r, y + n[1] * r * (sq || 1), d + n[2] * r]; }), N[0].map(function (v, k) { return v + N[1][k] + N[2][k]; }), U, 0.75 + 0.35 * (1 - i / 4), N); } }
    var tile, tiles = Math.ceil(h / TH - 0.001);
    for (tile = 0; tile < tiles; tile++) {
      k0 = tile;
      var top = TH * (tile + 1) - h;                                                            // how much of this tile is above the roof
      feats.forEach(function (F) {
        var x = F.x, y = F.y, gnd = tile === 0 && F.r === 3, tr = [128, F.r * 64 + 62], lim = function (d) { return gnd ? Math.min(d, 0.16) : d; }, i;
        if (Y(y - 5) > h - 0.25) return;
        if (F.k === 'ledge') { block(-0.6, y, 256.6, y + 4.4, 0, lim(0.2), { t: tr, e: 0.05, f: 0 }); block(0, y + 4.4, 256, y + 6.4, 0, 0.09, { t: tr, f: 0 }); }
        else if (F.k === 'win') {
          frame(x - 0.5, y - 0.5, x + 40.5, y + 44, 4, 0.1, [x + 1, y + 1]); block(x + 18.8, y + 4, x + 21.2, y + 40, 0, 0.05, { t: [x + 1, y + 1], f: 0 }); block(x + 4, y + 19.5, x + 36, y + 22.2, 0, 0.045, { t: [x + 1, y + 1], f: 0 });
          block(x - 3, y + 40.5, x + 43, y + 45, 0, lim(0.24), { t: [x + 1, y + 1], e: 0.03, f: 0 }); block(x - 2, y - 4, x + 42, y - 0.5, 0, 0.17, { t: [x + 1, y + 1], e: 0.03, f: 0 });
          if (F.ac) { block(x + 8, y + 46, x + 32, y + 58, 0, lim(0.34), { t: [x + 9, y + 47], e: 0.02 }); }
        } else if (F.k === 'arch') {
          var tc = [x + 4, y + 30], cx = X(x + 20), cy = Y(y + 14), n = 10, xo = 18.6 / 256 * LEN, xi = 14 / 256 * LEN, yo = 18.6 / 256 * TH, yi = 14 / 256 * TH, U4 = [uvT(tc[0], tc[1]), uvT(tc[0], tc[1]), uvT(tc[0], tc[1]), uvT(tc[0], tc[1])], D = 0.12;
          if (Y(y - 6) > h - 0.1) return;
          B.fine = 1; for (i = 0; i < n; i++) { var t0 = Math.PI * i / n, t1 = Math.PI * (i + 1) / n, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
            quad([[cx + c0 * xi, cy + s0 * yi, D], [cx + c0 * xo, cy + s0 * yo, D], [cx + c1 * xo, cy + s1 * yo, D], [cx + c1 * xi, cy + s1 * yi, D]], [0, 0, 1], U4, 1); quad([[cx + c0 * xo, cy + s0 * yo, 0], [cx + c0 * xo, cy + s0 * yo, D], [cx + c1 * xo, cy + s1 * yo, D], [cx + c1 * xo, cy + s1 * yo, 0]], [c0, s0, 0], U4, 0.95); quad([[cx + c0 * xi, cy + s0 * yi, 0], [cx + c0 * xi, cy + s0 * yi, D], [cx + c1 * xi, cy + s1 * yi, D], [cx + c1 * xi, cy + s1 * yi, 0]], [-c0, -s0, 0], U4, 0.62); }
          block(x + 1.4, y + 14, x + 6, y + 44, 0, D, { t: tc, f: 0 }); block(x + 34, y + 14, x + 38.6, y + 44, 0, D, { t: tc, f: 0 }); block(x - 1, y + 41.5, x + 41, y + 46, 0, lim(0.24), { t: tc, e: 0.03, f: 0 }); block(x + 17.4, y - 6.5, x + 22.6, y - 0.5, 0, 0.19, { t: tc, e: 0.03, f: 0 });   // jambs, sill and keystone
          block(x + 19, y + 0, x + 21, y + 41, 0, 0.045, { t: tc, f: 0 }); block(x + 6, y + 15, x + 34, y + 17, 0, 0.045, { t: tc, f: 0 });
          B.fine = 0; [[x + 0.6, -1], [x + 39.4, 1]].forEach(function (L) {                                  // the two leaves stand open, a little away from the wall
            var a = X(L[0]), o = L[1], w = 0.72, ang = gnd ? 0.12 : 0.5, bx = a + o * Math.cos(ang) * w, bz = 0.05 + Math.sin(ang) * w, y1 = Y(y + 5), y0 = Y(y + 44), us = uvT(x - 1, y + 7.5), V = [us, us, us, us], nn = [-o * Math.sin(ang), 0, Math.cos(ang)], q; quad([[a, y0, 0.05], [bx, y0, bz], [bx, y1, bz], [a, y1, 0.05]], nn, V, 1); quad([[a, y0, 0.05], [bx, y0, bz], [bx, y1, bz], [a, y1, 0.05]], nn.map(function (v) { return -v; }), V, 0.7);
            B.fine = 1; for (q = 0; q < 7; q++) { var yy = y0 + (y1 - y0) * (q + 0.5) / 7, m = 0.045, A = [a + o * 0.08 * Math.cos(ang) + nn[0] * m, 0.05 + 0.08 * Math.sin(ang) + nn[2] * m], C = [a + o * (w - 0.08) * Math.cos(ang) + nn[0] * m, 0.05 + (w - 0.08) * Math.sin(ang) + nn[2] * m]; quad([[A[0], yy - 0.07, A[1]], [C[0], yy - 0.07, C[1]], [C[0] - nn[0] * m, yy + 0.05, C[1] - nn[2] * m], [A[0] - nn[0] * m, yy + 0.05, A[1] - nn[2] * m]], [nn[0] * 0.8, 0.6, nn[2] * 0.8], V, 1.14); } B.fine = 0; });
        } else if (F.k === 'balc') {
          var tb = [x + 4, y + 20], out = gnd ? 0.16 : h > 9 ? 0.14 : 0.55; frame(x + 1.5, y - 2.5, x + 38.5, y + 44, 4.4, 0.1, tb); block(x + 18.8, y + 2, x + 21.2, y + 44, 0, 0.05, { t: tb, f: 0 }); block(x + 6, y + 10, x + 34, y + 12, 0, 0.045, { t: tb, f: 0 });
          block(x - 1, y - 5.5, x + 41, y - 2, 0, 0.18, { t: tb, e: 0.03, f: 0 }); block(x - 3, y + 43.5, x + 43, y + 47.5, 0, out + 0.06, { t: tb, e: 0.025, f: 0 });
          if (out > 0.3) [x + 3, x + 33].forEach(function (a) { block(a, y + 47.5, a + 4, y + 52, 0, out * 0.6, { t: tb, f: 0 }); block(a, y + 52, a + 4, y + 56, 0, out * 0.3, { t: tb, f: 0 }); });
          bars(x - 2, y + 24, x + 42, y + 43.5, out, 10);
          if (out > 0.3) { if (F.p) { block(x + 3, y + 36.5, x + 9, y + 43.5, out - 0.32, out - 0.08, { s: SW.clay, e: 0.03 }); ball(x + 6, y + 31, out - 0.2, 0.3, SW.green, 0.85); ball(x + 9, y + 34, out - 0.16, 0.18, SW.green); } else { block(x + 22, y + 24, x + 34, y + 37, out + 0.004, out + 0.03, { s: [1, 4, 5, 6][F.q & 3] }); block(x + 7, y + 24, x + 17, y + 34, out + 0.004, out + 0.03, { s: [6, 1, 4, 5][F.q & 3] }); } }
        } else if (F.k === 'shut') {
          block(x - 2, y - 4, x + 42, y + 1.5, 0, lim(0.26), { t: [x + 1, y - 1], e: 0.03, f: 0 }); [[x + 2, x + 19], [x + 21, x + 38]].forEach(function (L, j) {
            block(L[0], y + 2, L[1], y + 44, 0, 0.05, { t: [L[0] + 1, y + 3] }); block(L[0], y + 2, L[0] + 2, y + 44, 0.05, 0.1, { t: [L[0] + 0.5, y + 3], f: 0 }); block(L[1] - 2, y + 2, L[1], y + 44, 0.05, 0.1, { t: [L[0] + 0.5, y + 3], f: 0 });
            B.fine = 1; for (i = 0; i < 9; i++) { var yy = Y(y + 6.2 + i * 4.3), ha = 0.075, us = uvT(L[0] + 0.5, y + 3), V = [us, us, us, us]; quad([[X(L[0] + 2), yy - ha, 0.095], [X(L[1] - 2), yy - ha, 0.095], [X(L[1] - 2), yy + ha * 0.7, 0.05], [X(L[0] + 2), yy + ha * 0.7, 0.05]], [0, 0.35, 0.93], V, 1.05); } B.fine = 0; });
          block(x - 1, y + 43.5, x + 41, y + 47, 0, lim(0.2), { t: [x + 1, y - 1], e: 0.03, f: 0 });
        } else if (F.k === 'mash') {                                                              // the wooden mashrabiya: a lattice box standing out, a hood above, a stepped foot below
          var d = gnd ? 0.16 : 0.5, tw = [x + 10, y - 1.5]; block(x - 4, y, x + 42, y + 47, 0, d, { t: tw }); block(x - 6.5, y - 4, x + 44.5, y + 1, 0, d + 0.12, { t: tw, e: 0.04, f: 0 });
          [x - 4, x + 18, x + 40].forEach(function (a) { block(a, y + 1, a + 2.4, y + 47, d, d + 0.05, { t: tw, f: 0 }); }); [y + 15, y + 30].forEach(function (b) { block(x - 1.6, b, x + 40, b + 1.8, d, d + 0.045, { t: tw, f: 0 }); });
          block(x - 6, y + 46, x + 44, y + 50, 0, d + 0.08, { t: tw, e: 0.03, f: 0 }); if (!gnd) { block(x, y + 50, x + 38, y + 54, 0, d * 0.66, { t: tw, f: 0 }); block(x + 5, y + 54, x + 33, y + 58, 0, d * 0.33, { t: tw, f: 0 }); }
        } else if (F.k === 'pipe') {
          var a = X(x + 2), yb = Y(256), yt = Math.min(h, Y(0)), up = uvT(x + 2.5, 20), V2 = [up, up, up, up], r = 0.085; B.fine = 1; for (i = 0; i < 5; i++) { var p0 = Math.PI * i / 5, p1 = Math.PI * (i + 1) / 5, N = [[Math.cos(p0), 0, Math.sin(p0)], [Math.cos(p1), 0, Math.sin(p1)], [Math.cos(p1), 0, Math.sin(p1)], [Math.cos(p0), 0, Math.sin(p0)]]; B.face([[a + N[0][0] * r, yb, 0.03 + N[0][2] * r], [a + N[1][0] * r, yb, 0.03 + N[1][2] * r], [a + N[1][0] * r, yt, 0.03 + N[1][2] * r], [a + N[0][0] * r, yt, 0.03 + N[0][2] * r]], [Math.cos((p0 + p1) / 2), 0, Math.sin((p0 + p1) / 2)], V2, 1, N); }
          for (i = 40; i < 256; i += 64) block(x - 1, i, x + 5, i + 3, 0, 0.14, { t: [x + 2, i + 1.5], f: 0 }); B.fine = 0;
        } else if (F.k === 'cross') { block(x, y, x + 20, y + 20, 0, 0.12, { t: [x + 1, y + 1], e: 0.015 }); }
        else if (F.k === 'wash') { for (i = 0; i < 6; i++) block(12 + i * 40 + F.q[i], y + 1, 24 + i * 40 + F.q[i], y + 15 + (i * 3 % 5), 0.3, 0.33, { s: [1, 4, 5, 6, 3, 1][i] }); block(0, y, 256, y + 0.7, 0.3, 0.32, { s: SW.iron }); }
      });
      // corner stones, long and short in turn
      for (var q = 0; q < 16; q++) { var b0 = q * 16 + 1, l = q % 2 ? 7 : 11; if (Y(b0) > h) continue; block(-0.4, b0, l, b0 + 14, 0, 0.09, { t: [1, 62], e: 0.02, f: 0 }); block(256 - l, b0, 256.4, b0 + 14, 0, 0.09, { t: [255, 62], e: 0.02, f: 0 }); }
    }
    k0 = 0; block(0, 236, 256, 256, 0, 0.07, { t: [120, 62], e: 0.02, f: 0 });                   // stone foot of the wall
    var base = B.p.length / 3, dir = side > 0 ? -1 : 1;
    B.fine = 0; var out = B.geo(function (b) {
      for (var i = 0; i < base; i++) {
        var a = b.p[i * 3], y = b.p[i * 3 + 1], d = b.p[i * 3 + 2], n0 = b.n[i * 3], n1 = b.n[i * 3 + 1], n2 = b.n[i * 3 + 2], q = shadeAt(y / h) * b.c[i * 3], nx = dir * n2 * WN, ny = n1 * h, nz = (side > 0 ? n0 : -n0) * LEN, l = Math.hypot(nx, ny, nz) || 1;
        b.p[i * 3] = dir * (0.5 + d / WN); b.p[i * 3 + 1] = y / h - 0.5; b.p[i * 3 + 2] = (side > 0 ? a : -a) / LEN; b.n[i * 3] = nx / l; b.n[i * 3 + 1] = ny / l; b.n[i * 3 + 2] = nz / l; tint(b.c, i, q);
      }
      // the plain block behind: street side, back, two ends and lid, darker towards the pavement and under the cornice
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (w) { for (var j = 0; j < 8; j++) { var ya = j / 8 - 0.5, yc = (j + 1) / 8 - 0.5, P, U; if (w[0]) { P = [[w[0] / 2, ya, 0.5], [w[0] / 2, ya, -0.5], [w[0] / 2, yc, -0.5], [w[0] / 2, yc, 0.5]]; U = w[0] > 0 ? [0, 1, 1, 0] : [1, 0, 0, 1]; } else { P = [[-0.5, ya, w[1] / 2], [0.5, ya, w[1] / 2], [0.5, yc, w[1] / 2], [-0.5, yc, w[1] / 2]]; U = [0, 1, 1, 0]; }
        var s0 = b.p.length / 3; b.face(P, [w[0], 0, w[1]], P.map(function (p, m) { return [U[m] * 256 / CW, p[1] + 0.5]; }), 1); for (var m = 0; m < 4; m++) tint(b.c, s0 + m, shadeAt(P[m][1] + 0.5)); } });
    });
    // packed into small numbers, and a second, lighter copy over the same corners for houses far down the road
    var g = new T.BufferGeometry(), far = new T.BufferGeometry(), N = B.p.length / 3, P = new Int16Array(N * 4), Q = new Int8Array(N * 4), U = new Uint16Array(N * 2), K = new Uint8Array(N * 4), q; function cl(v) { return Math.max(0, Math.min(1, v)); }
    for (q = 0; q < N; q++) { for (var m = 0; m < 3; m++) { P[q * 4 + m] = Math.round(B.p[q * 3 + m] * 32767); Q[q * 4 + m] = Math.round(B.n[q * 3 + m] * 127); K[q * 4 + m] = Math.round(cl(B.c[q * 3 + m]) * 255); } P[q * 4 + 3] = 32767; K[q * 4 + 3] = 255; U[q * 2] = Math.round(cl(B.u[q * 2]) * 65535); U[q * 2 + 1] = Math.round(cl(B.u[q * 2 + 1]) * 65535); }
    var A = { position: new T.BufferAttribute(P, 4, true), normal: new T.BufferAttribute(Q, 4, true), uv: new T.BufferAttribute(U, 2, true), color: new T.BufferAttribute(K, 4, true) };
    for (var kk in A) { g.setAttribute(kk, A[kk]); far.setAttribute(kk, A[kk]); }
    var IA = N > 65535 ? Uint32Array : Uint16Array; g.setIndex(new T.BufferAttribute(new IA(B.i.concat(B.f)), 1)); far.setIndex(new T.BufferAttribute(new IA(B.i), 1));
    g.boundingSphere = far.boundingSphere = new T.Sphere(new T.Vector3(), 1); g.userData.far = far; out.dispose(); return g;
  };

  function shadeAt(y) { return Math.min(1, 0.6 + y * 1.5) * (y > 0.99 ? 0.8 : 1); }
  function tint(c, i, k) { c[i * 3] = k * 1.04; c[i * 3 + 1] = k; c[i * 3 + 2] = k * (0.93 + 0.07 * Math.min(1, k)); }

  /* a profile swept along z. pts = [[x, y]...] going round; closed ends */
  function sweep(pts, z0, z1, nz, zf, uv) {
    var B = new Bag(), i, j, n = pts.length;
    for (i = 0; i < n - 1; i++) { var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, N = [-dy / l, dx / l, 0]; for (j = 0; j < nz; j++) { var s = z0 + (z1 - z0) * j / nz, e = z0 + (z1 - z0) * (j + 1) / nz, P = [[a[0], a[1], s], [b[0], b[1], s], [b[0], b[1], e], [a[0], a[1], e]]; B.face(P, N, uv ? P.map(uv) : null, 1); } }
    return B;
  }
  /* cornice (unit block): a moulded edge instead of a plain slab */
  S.cornice = function () {
    var B = new Bag(), R = [[-0.5, 0.462], [-0.32, 0.466], [-0.22, 0.482], [0.0, 0.487], [0.12, 0.5], [0.4, 0.5], [0.5, 0.492]], i, c = [[1, 1], [1, -1], [-1, -1], [-1, 1]], k = [0.66, 0.7, 0.8, 0.92, 1, 1.05];
    for (i = 0; i < R.length - 1; i++) for (var q = 0; q < 4; q++) { var a = c[q], b = c[(q + 1) % 4], r0 = R[i][1], r1 = R[i + 1][1], n = [(a[0] + b[0]) / 2, (r0 - r1) * 12, (a[1] + b[1]) / 2], l = Math.hypot(n[0], n[1], n[2]); B.face([[a[0] * r0, R[i][0], a[1] * r0], [b[0] * r0, R[i][0], b[1] * r0], [b[0] * r1, R[i + 1][0], b[1] * r1], [a[0] * r1, R[i + 1][0], a[1] * r1]], n.map(function (v) { return v / l; }), null, k[i]); }
    var t = 0.492; B.face([[-t, 0.5, -t], [t, 0.5, -t], [t, 0.5, t], [-t, 0.5, t]], [0, 1, 0], null, 1); return B.geo();
  };
  /* pitched roof (unit prism, ridge along the street): rows of clay pantiles, a rounded ridge */
  S.tiles = function () {
    var B = new Bag(), W = 24, i, r, s, ROW = 4, amp = 0.035, H = 1, X0 = 0.5;
    function P(z, t, sd, k) { return [sd * X0 * (1 - t) * 1.0, H * t + k, z]; }
    for (s = -1; s <= 1; s += 2) for (r = 0; r < ROW; r++) for (i = 0; i < W; i++) {
      var z0 = i / W - 0.5, dz = 1 / W, t0 = r / ROW, t1 = (r + 1) / ROW, up = 0.03, z1 = z0 + dz * 0.5, z2 = z0 + dz, n1 = [s * 0.8, 0.5, -0.55], n2 = [s * 0.8, 0.5, 0.55], nm = [s * 0.85, 0.55, 0];
      [[z0, z1, 0, amp, n1, nm], [z1, z2, amp, 0, nm, n2]].forEach(function (q) { B.face([P(q[0], t0, s, q[2] + up), P(q[1], t0, s, q[3] + up), P(q[1], t1, s, q[3]), P(q[0], t1, s, q[2])], [s, 0.6, 0], null, [q[2] ? 1.04 : 0.72, q[3] ? 1.04 : 0.72, q[3] ? 0.96 : 0.62, q[2] ? 0.96 : 0.62], [q[4], q[5], q[5], q[4]]); });
    }
    [-0.5, 0.5].forEach(function (z) { B.face([[-0.5, 0, z], [0.5, 0, z], [0, 1, z]], [0, 0, z * 2], null, 0.8); });
    for (i = 0; i < 6; i++) { var a = Math.PI * i / 6 , b = Math.PI * (i + 1) / 6, f = function (t) { return [Math.cos(t) * 0.022, 0.99 + Math.sin(t) * 0.07]; }, A = f(a), C = f(b); B.face([[A[0], A[1], -0.505], [C[0], C[1], -0.505], [C[0], C[1], 0.505], [A[0], A[1], 0.505]], [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], null, 1.02); }
    return B.geo();
  };
  /* shop fronts: the painted row of four shops, with its woodwork, doors, steps and sign board standing out. Origin and size as the old flat board (x thin, 2.2 high, len long); dir = towards the street */
  S.shop = function (len, dir) {
    var B = new Bag(), X = function (a) { return (a / 1024 - 0.5) * len; }, Y = function (b) { return 1.1 - b / 160 * 2.2; }, uv = function (a, b) { return [a / 1024, 1 - b / 160]; };
    function bl(a0, b0, a1, b1, d0, d1, pic, sa, sb, dk) { var x0 = X(a0), x1 = X(a1), y1 = Y(b0), y0 = Y(b1), s = uv(sa == null ? (a0 + a1) / 2 : sa, sb == null ? (b0 + b1) / 2 : sb), U = [s, s, s, s], k = dk || 1; B.face([[x0, y0, d1], [x1, y0, d1], [x1, y1, d1], [x0, y1, d1]], [0, 0, 1], pic ? [uv(a0, b1), uv(a1, b1), uv(a1, b0), uv(a0, b0)] : U, k); if (d1 - d0 < 0.004) return; B.face([[x0, y1, d0], [x1, y1, d0], [x1, y1, d1], [x0, y1, d1]], [0, 1, 0], U, k * 1.1); B.face([[x0, y0, d0], [x1, y0, d0], [x1, y0, d1], [x0, y0, d1]], [0, -1, 0], U, k * 0.5); B.face([[x0, y0, d0], [x0, y1, d0], [x0, y1, d1], [x0, y0, d1]], [-1, 0, 0], U, k * 0.75); B.face([[x1, y0, d0], [x1, y1, d0], [x1, y1, d1], [x1, y0, d1]], [1, 0, 0], U, k * 0.75); }
    var D = 0.16; bl(0, 0, 1024, 160, -0.05, D, 1, 4, 150); B.fine = 1;
    B.fine = 0; bl(-4, 0, 1028, 24, D, D + 0.12, 1, 500, 14); B.fine = 1; bl(-6, -5, 1030, 1, D, D + 0.2, 0, 500, 3); bl(-4, 24, 1028, 29, D, D + 0.07, 0, 500, 12);
    for (var i = 0; i < 4; i++) {
      var x = i * 256 + 10, W = 236, f = [x + 2, 100], y0 = 32, H = 120; [[x - 6, x + 6], [x + W - 6, x + W + 6]].forEach(function (p) { bl(p[0], 29, p[1], 160, D, D + 0.12, 0, f[0], f[1]); bl(p[0] - 2, 29, p[1] + 2, 36, D, D + 0.15, 0, f[0], f[1]); bl(p[0] - 2, 150, p[1] + 2, 160, D, D + 0.15, 0, f[0], f[1], 0.8); });
      bl(x + 6, y0, x + W - 62, y0 + 6, D, D + 0.08, 0, f[0], f[1]); bl(x + 6, y0 + H - 14, x + W - 62, 160, D, D + 0.1, 0, f[0], f[1], 0.9); bl(x + 3 + (W - 72) / 2, y0 + 6, x + 9 + (W - 72) / 2, y0 + H - 14, D, D + 0.06, 0, f[0], f[1]);
      for (var r = 0; r < 2; r++) bl(x + 6, y0 + 38 + r * 34, x + W - 66, y0 + 42 + r * 34, D, D + 0.05, 0, x + 14, y0 + 40, 1.1);
      var dx = x + W - 58; bl(dx, y0 + 8, dx + 7, 160, D, D + 0.07, 0, f[0], f[1]); bl(dx + 43, y0 + 8, dx + 50, 160, D, D + 0.07, 0, f[0], f[1]); bl(dx + 7, y0 + 8, dx + 43, y0 + 15, D, D + 0.07, 0, f[0], f[1]); bl(dx + 7, y0 + 78, dx + 43, y0 + 86, D, D + 0.07, 0, f[0], f[1]); bl(dx + 12, y0 + 92, dx + 38, y0 + 112, D, D + 0.045, 0, f[0], f[1], 1.1); bl(dx + 38, y0 + 76, dx + 41, y0 + 88, D + 0.07, D + 0.12, 0, x + 30, 40, 1.6);
      bl(dx - 6, 153, dx + 56, 163, D, D + 0.3, 0, 4, 60, 2.4);
    }
    return B.geo(function (b) { for (var i = 0; i < b.p.length; i += 3) { var a = b.p[i], d = b.p[i + 2], n = b.n[i], m = b.n[i + 2]; b.p[i] = dir * d; b.p[i + 2] = -dir * a; b.n[i] = dir * m; b.n[i + 2] = -dir * n; } });
  };
  /* an awning: cloth sagging a little between its frame, a scalloped edge hanging in front, thin struts. Unit as the old slab (x: 1 m out, len long) */
  S.awning = function (len, dir) {
    var B = new Bag(), N = 24, i, j, K = 5, uv = function (z) { return (z / len + 0.5) * 3; };
    function pt(k, z) { var t = k / K; return [dir * (-0.5 + t * 1.05), 0.05 - 0.02 * Math.sin(t * Math.PI) - 0.10 * t * t + 0.035 * Math.abs(Math.sin((z / len + 0.5) * Math.PI * 6)) * Math.sin(t * Math.PI), z]; }
    for (i = 0; i < N; i++) {
      var a = (i / N - 0.5) * len, b = ((i + 1) / N - 0.5) * len, m = (a + b) / 2, r = (b - a) / 2, e = pt(K, a), g = pt(K, b);
      for (j = 0; j < K; j++) { var P = [pt(j, a), pt(j, b), pt(j + 1, b), pt(j + 1, a)], U = [[uv(a), 0.95], [uv(b), 0.95], [uv(b), 0.5], [uv(a), 0.5]]; B.face(P, [dir * 0.15 * (j / K + 0.4), 1, 0], U, 1); B.face(P, [0, -1, 0], U, 0.62); }
      var last = [e[0], e[1], a], S2 = 5; for (j = 1; j <= S2; j++) { var z0 = a + (b - a) * (j - 1) / S2, z1 = a + (b - a) * j / S2, d0 = 0.17 + 0.09 * Math.sqrt(Math.max(0, 1 - Math.pow((z0 - m) / r, 2))), d1 = 0.17 + 0.09 * Math.sqrt(Math.max(0, 1 - Math.pow((z1 - m) / r, 2))), Q = [[e[0], e[1], z0], [e[0], e[1], z1], [e[0] + dir * 0.02, e[1] - d1, z1], [e[0] + dir * 0.02, e[1] - d0, z0]], V = Q.map(function (q) { return [uv(m), 0.6]; }); B.face(Q, [dir, 0, 0], V, [1, 1, 0.92, 0.92]); B.face(Q, [-dir, 0, 0], V, 0.7); }
    }
    return B.geo();
  };
  /* a panelled door in its stone frame; the old slab was 0.1 x 2.2 x 1.3 */
  S.door = function (dir) {
    var B = new Bag();
    function bl(z0, y0, z1, y1, d0, d1, k) { var f = [[z0, y0, d1], [z1, y0, d1], [z1, y1, d1], [z0, y1, d1]]; B.face(f, [0, 0, 1], null, k); B.face([[z0, y1, d0], [z1, y1, d0], [z1, y1, d1], [z0, y1, d1]], [0, 1, 0], null, k * 1.1); B.face([[z0, y0, d0], [z1, y0, d0], [z1, y0, d1], [z0, y0, d1]], [0, -1, 0], null, k * 0.5); B.face([[z0, y0, d0], [z0, y1, d0], [z0, y1, d1], [z0, y0, d1]], [-1, 0, 0], null, k * 0.75); B.face([[z1, y0, d0], [z1, y1, d0], [z1, y1, d1], [z1, y0, d1]], [1, 0, 0], null, k * 0.75); }
    bl(-0.65, -1.1, 0.65, 1.1, -0.05, 0.12, 0.8); [-1, 1].forEach(function (s) { bl(s > 0 ? 0.6 : -0.76, -1.1, s > 0 ? 0.76 : -0.6, 1.16, 0, 0.24, 1.5); var a = s > 0 ? 0.03 : -0.58, c = s > 0 ? 0.58 : -0.03; bl(a, -1.06, c, 1.04, 0.12, 0.15, 1.05); [[-0.95, -0.35], [-0.22, 0.42], [0.55, 0.95]].forEach(function (p) { bl(a + 0.09, p[0], c - 0.09, p[1], 0.15, 0.185, 1.25); }); bl(s * 0.08 - 0.02, -0.1, s * 0.08 + 0.02, 0.12, 0.15, 0.23, 2.6); });
    bl(-0.82, 1.1, 0.82, 1.28, 0, 0.3, 1.6); bl(-0.9, 1.28, 0.9, 1.34, 0, 0.36, 1.7); bl(-0.85, -1.1, 0.85, -0.96, 0, 0.42, 1.9);
    return B.geo(function (b) { for (var i = 0; i < b.p.length; i += 3) { var a = b.p[i], d = b.p[i + 2], n = b.n[i], m = b.n[i + 2]; b.p[i] = dir * d; b.p[i + 2] = -dir * a; b.n[i] = dir * m; b.n[i + 2] = -dir * n; } });
  };
})();
