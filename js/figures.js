/* MEOW RUN - figures.js : the sculpted people, animals and vehicles of the street (packed numbers in figs-*.js). Original models, shaped in code for this game.
   Every figure is one mesh; all copies on the road share its shape on the graphics chip. */
(function () {
  var D = window.FigData = window.FigData || {}, SH = {}, MAT = {}, KEEP = /^(wheel|dB|dW|pas\d|tcab|tbox|bus|moto|twheel|karo[cw]|farmer|shirt|gown|trous|cv.)$/;
  function raw(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; }
  function shape(k) {
    if (SH[k]) return SH[k]; var T = THREE, d = D[k], q = new Int16Array(raw(d.p)), n = q.length / 3, P = new Float32Array(q.length), N = new Int8Array(n * 4), m = new Int8Array(raw(d.n)), i, s = {};
    for (i = 0; i < q.length; i++) P[i] = q[i] / 8000; for (i = 0; i < n; i++) { N[i * 4] = m[i * 3]; N[i * 4 + 1] = m[i * 3 + 1]; N[i * 4 + 2] = m[i * 3 + 2]; }
    s.p = new T.BufferAttribute(P, 3); s.n = new T.BufferAttribute(N, 4, true); s.f = new T.BufferAttribute(new Uint16Array(raw(d.f)), 1);
    s.c = d.c.map(function (c) { c = new Uint8Array(raw(c)); var o = new Uint16Array(c.length); for (var j = 0; j < c.length; j++) o[j] = j % 4 === 3 ? c[j] * 257 : Math.round(c[j] * c[j] / 65025 * 65535); return new T.BufferAttribute(o, 4, true); });
    if (d.i) { s.i = new T.BufferAttribute(new Uint8Array(raw(d.i)), 4); s.w = new T.BufferAttribute(new Uint8Array(raw(d.w)), 4, true); }
    s.g = s.c.map(function (c) { var g = new T.BufferGeometry(); g.setAttribute('position', s.p); g.setAttribute('normal', s.n); g.setAttribute('color', c); if (s.i) { g.setAttribute('skinIndex', s.i); g.setAttribute('skinWeight', s.w); } g.setIndex(s.f); return g; });
    s.g.forEach(function (g, i) { if (i) { g.boundingBox = s.g[0].boundingBox; g.boundingSphere = s.g[0].boundingSphere; } else { g.computeBoundingBox(); g.computeBoundingSphere(); } });     // measured now: the numbers are handed back to the phone once the graphics chip has them
    if (KEEP.test(k)) [s.p, s.n, s.f].concat(s.c).forEach(function (a) { a.keepCopy = true; });                       // (these are joined into bigger shapes later)
    if (d.x) { s.cut = d.x; s.ix = s.f.array; }
    D[k] = 1; return SH[k] = s;
  }
  /* painted cloth, wood and coat: a little light of its own so nothing sinks into the shade, fine hair where the colour's fourth number says "coat" */
  function mat(kind) {
    if (MAT[kind]) return MAT[kind]; var m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'paint' ? .38 : .82, metalness: 0 });
    m.onBeforeCompile = function (s) {
      s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position;');
      s.fragmentShader = 'varying vec3 vO;\nfloat fh(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}\nfloat fn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y);}\n'
        + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float fd = 1. - smoothstep(.3, 1.1, fwidth(vO.y * 70.)); diffuseColor.rgb *= 1. + vColor.a * fd * .20 * (fn(vec2(vO.z * 16. + vO.x * 9., (vO.y + vO.z * .25) * 80.)) - .5); diffuseColor.a = 1.; }')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .26;');
    };
    m.customProgramCacheKey = function () { return 'fig' + kind; }; return MAT[kind] = m;
  }
  /* a piece of a person: one shape per colour slot; "tint" holds its soft shading, multiplied into whatever colour the wearer has. flip = the left arm / leg */
  var PC = {};
  function piece(k, flip) {
    var id = k + (flip ? '-' : ''); if (PC[id]) return PC[id]; var T = THREE, d = D.folk[k], out = [];
    for (var s in d) {
      var q = new Int16Array(raw(d[s].p)), m = new Int8Array(raw(d[s].n)), t = new Uint8Array(raw(d[s].t)), I = new Uint16Array(raw(d[s].f)), c = q.length, P = new Float32Array(c), N = new Float32Array(c), S = new Float32Array(c), i, g = new T.BufferGeometry(), a;
      for (i = 0; i < c; i++) { P[i] = q[i] / 16000; N[i] = m[i] / 127; S[i] = t[i] * t[i] / 65025; }
      var LV = [d[s].l, d[s].v].map(function (z) { return new Uint16Array(raw(z)); }); g.userData.lite = LV[0]; g.userData.far = LV[1];
      if (flip) { for (i = 0; i < c; i += 3) { P[i] = -P[i]; N[i] = -N[i]; } [I].concat(LV).forEach(function (I) { for (i = 0; i < I.length; i += 3) { a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } }); }
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('tint', new T.BufferAttribute(S, 3)); g.setIndex(new T.BufferAttribute(I, 1)); for (a in g.attributes) g.attributes[a].keepCopy = true; g.index.keepCopy = true; g.computeBoundingSphere(); out.push({ s: s, g: g });
    }
    return PC[id] = out;
  }
  /* folk pieces also carry two shorter triangle lists over the same corners: l = people standing beside the road, v = people far away */
  function lite(k, flip) {                                               // the piece with fewer corners, for people who only stand in the background
    var id = k + (flip ? '-' : '') + '~'; if (PC[id]) return PC[id];
    return PC[id] = piece(k, flip).map(function (q) {
      var L = q.g.userData.lite, M = {}, at = 0, I = Array.from(L, function (i) { return M[i] == null ? (M[i] = at++) : M[i]; }), g = new THREE.BufferGeometry(), n;
      for (n in q.g.attributes) { var s = q.g.attributes[n].array, d = new Float32Array(at * 3); for (var i in M) for (var c = 0; c < 3; c++) d[M[i] * 3 + c] = s[i * 3 + c]; g.setAttribute(n, new THREE.BufferAttribute(d, 3)); g.attributes[n].keepCopy = true; }
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); g.index.keepCopy = true; g.computeBoundingSphere(); return { s: q.s, g: g };
    });
  }
  function G(x, y, z, p) { var g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; }
  /* joints: [name, parent index, x, y, z] in the figure's own space */
  var RIG = {
    sheep: [['body', -1, 0, .7, 0], ['head', 0, 0, .88, .40], ['leg0', 0, -.12, .52, .26], ['leg1', 0, .12, .52, .26], ['leg2', 0, -.12, .52, -.27], ['leg3', 0, .12, .52, -.27]],
    buffalo: [['body', -1, 0, 1.1, 0], ['head', 0, 0, 1.2, .92], ['leg0', 0, -.235, .85, .60], ['leg1', 0, .235, .85, .60], ['leg2', 0, -.235, .85, -.66], ['leg3', 0, .235, .85, -.66]],
    horse: [['body', -1, 0, 1.1, 0], ['neck', 0, 0, 1.34, .52], ['leg0', 0, -.165, 1.0, .43], ['leg1', 0, .165, 1.0, .43], ['leg2', 0, -.175, 1.02, -.54], ['leg3', 0, .175, 1.02, -.54], ['knee0', 2, -.155, .55, .44], ['knee1', 3, .155, .55, .44], ['knee2', 4, -.165, .57, -.69], ['knee3', 5, .165, .57, -.69], ['rider', 0, 0, 1.58, -.12], ['tail', 0, 0, 1.42, -.82]],
    camel: [['body', -1, 0, 1.5, 0], ['neck', 0, 0, 1.55, .72], ['leg0', 0, -.20, 1.30, .50], ['leg1', 0, .20, 1.30, .50], ['leg2', 0, -.21, 1.32, -.58], ['leg3', 0, .21, 1.32, -.58], ['knee0', 2, -.19, .74, .50], ['knee1', 3, .19, .74, .50], ['knee2', 4, -.20, .78, -.66], ['knee3', 5, .20, .78, -.66], ['rider', 0, 0, 2.1, -.05], ['tail', 0, 0, 1.6, -.98]]
  };
  /* the same animal without a rider: its reins are left out of the drawing */
  function noRein(k, v, g) {
    var s = SH[k], id = '-' + k + v % s.g.length, x = s.cut; if (SH[id]) return SH[id]; var q = new THREE.BufferGeometry(), a = s.ix; for (var n in g.attributes) q.setAttribute(n, g.attributes[n]);
    var I = new Uint16Array(a.length - x[1]); I.set(a.subarray(0, x[0])); I.set(a.subarray(x[0] + x[1]), x[0]); q.setIndex(new THREE.BufferAttribute(I, 1)); q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; return SH[id] = q;
  }
  RIG.stub = RIG.camel; RIG.donkey = RIG.horse.map(function (r) { return [r[0], r[1], r[2] * .82, r[3] * .82, r[4] * .82]; });
  window.Figures = {
    has: function (k) { return !!D[k]; }, count: function (k) { return shape(k).g.length; }, geo: function (k, v) { var g = shape(k).g; return g[(v || 0) % g.length]; }, mat: mat, piece: piece, lite: lite, setMat: function (k, m) { MAT[k] = m; },
    /* several figures standing still together, as one shape: list of [name, colours, x, y, z, sx, sy, sz] */
    combine: function (key, L) {
      if (SH['+' + key]) return SH['+' + key]; var T = THREE, nv = 0, ni = 0; L = L.map(function (l) { var g = window.Figures.geo(l[0], l[1]); nv += g.attributes.position.count; ni += g.index.count; return [g].concat(l.slice(2)); });
      var P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint16Array(nv * 4), I = new Uint16Array(ni), v = 0, k = 0;
      L.forEach(function (l) {
        var a = l[0].attributes, p = a.position.array, n = a.normal.array, c = a.color.array, x = l[1] || 0, y = l[2] || 0, z = l[3] || 0, sx = l[4] || 1, sy = l[5] || sx, sz = l[6] || sx, cnt = a.position.count, ix = l[0].index.array, i;
        for (i = 0; i < cnt; i++) { P[(v + i) * 3] = p[i * 3] * sx + x; P[(v + i) * 3 + 1] = p[i * 3 + 1] * sy + y; P[(v + i) * 3 + 2] = p[i * 3 + 2] * sz + z; }
        N.set(n, v * 4); C.set(c, v * 4); for (i = 0; i < ix.length; i++) I[k++] = ix[i] + v; v += cnt;
      });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); return (g.computeBoundingBox(), g.computeBoundingSphere(), SH['+' + key] = g);
    },
    /* the horse trots on diagonal pairs and folds its knees; the camel paces, both legs of a side together. ph = phase, go = 0 standing .. 1 moving */
    pose: function (rig, j, ph, go) {
      var i, a, s = Math.sin, c = Math.cos, B = j.body.position, y0 = j.body.userData.y0;
      if (rig === 'horse') {
        for (i = 0; i < 4; i++) { a = ph + (i === 0 || i === 3 ? 0 : Math.PI); j['leg' + i].rotation.x = (-s(a) * .50 - (i > 1 ? .05 : 0)) * go; j['knee' + i].rotation.x = (Math.max(0, c(a)) * (i < 2 ? 1.05 : .80) + (i > 1 ? .06 : 0)) * go; }
        B.y = y0 + Math.abs(s(ph)) * .055 * go; j.body.rotation.x = s(ph * 2) * .014 * go; j.neck.rotation.x = s(ph * 2 + .6) * .05 * go + (1 - go) * (.06 + s(ph * .5) * .05); j.tail.rotation.set(-.35 * go - .05 * s(ph * 2), 0, s(ph) * .10); j.rider.position.y = j.rider.userData.y0 + Math.abs(c(ph)) * .035 * go; j.rider.rotation.x = .05 * go + s(ph * 2 + 1.2) * .03 * go;
      } else {
        for (i = 0; i < 4; i++) { a = ph + (i % 2 ? Math.PI : 0) + (i < 2 ? 0 : .45); j['leg' + i].rotation.x = -s(a) * .34 * go; j['knee' + i].rotation.x = Math.max(0, c(a)) * .55 * go; }
        B.y = y0 + Math.abs(s(ph)) * .04 * go; j.body.rotation.z = s(ph) * .025 * go; j.neck.rotation.x = s(ph * 2 + .6) * .05 * go + (1 - go) * s(ph * .5) * .05; j.tail.rotation.z = s(ph * 1.7) * .25; j.rider.rotation.set(s(ph * 2 + .9) * .05 * go, 0, -s(ph) * .03 * go);
      }
    },
    make: function (k, v, rig, sub, sv) {
      var T = THREE, g = window.Figures.geo(k, v), root = new T.Group(), j = {};
      if (rig === 'stub') g = noRein(k, v, g);
      if (!rig) { root.add(new T.Mesh(g, mat('cloth'))); return { root: root, j: j }; }
      var R = RIG[rig], B = [];
      R.forEach(function (r) { var p = r[1] < 0 ? null : R[r[1]], b = G(r[2] - (p ? p[2] : 0), r[3] - (p ? p[3] : 0), r[4] - (p ? p[4] : 0), p ? B[r[1]] : root); b.userData.y0 = b.position.y; B.push(b); j[r[0]] = b; });
      var m = new T.SkinnedMesh(g, mat('cloth')); m.boundingSphere = new T.Sphere(new T.Vector3(0, 1.4, 0), 2.6); root.add(m); root.updateMatrixWorld(true); m.bind(new T.Skeleton(B), m.matrixWorld.clone()); j.mesh = m; if (sub) { var sm = new T.Mesh(window.Figures.geo(sub, sv), mat('cloth')), rb = R[10]; sm.position.set(0, (rig === 'horse' ? 1.60 : 2.285) - rb[3], (rig === 'horse' ? -.12 : -.10) - rb[4]); j.rider.add(sm); } return { root: root, j: j };
    }
  };
})();
