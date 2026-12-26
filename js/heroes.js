/* MEOW RUN - heroes.js : puts the sculpted figures on the hero's joints. One skinned mesh per hero hung on the existing joints, so every
   move of the game drives it unchanged. The figures themselves are in hero-<id>.js; the equipped hero is loaded first, the rest quietly later. */
(function () {
  var DATA = window.HeroData = window.HeroData || {};
  /* faces: eye colours (dark -> light), pupil ring, skin of the lids, lashes, lips. girl = longer lashes and fuller lips */
  var FACE = {
    kid:  { iris: ['#3a1a0a', '#7d4119', '#c9782e'], ring: '#2a1207', skin: 0xf5c0a2, lash: 0x2a150b, lip: 0xb0573f },
    aria: { iris: ['#1d3a1c', '#3f8a4a', '#9adf7a'], ring: '#12260f', skin: 0xf3b9a0, lash: 0x2a120c, lip: 0xe0506e, girl: 1 },
    leo:  { iris: ['#2c1508', '#6a3a16', '#b8772c'], ring: '#1e0e05', skin: 0xdc9f76, lash: 0x24130a, lip: 0xa0503a },
    maya: { iris: ['#1c1030', '#4d2f86', '#a479e6'], ring: '#120a20', skin: 0xf0b294, lash: 0x120c14, lip: 0xe0406a, girl: 1 },
    nova: { iris: ['#0b2a5a', '#1f7fd0', '#7fe0ff'], ring: '#08183a', skin: 0xf0b498, lash: 0x2a1c3c, lip: 0xe04a86, girl: 1 },
    dash: { iris: ['#4a2606', '#a8641a', '#f2b93c'], ring: '#2c1604', skin: 0xe6ae86, lash: 0x2a160a, lip: 0xa8543c }
  };
  /* hanging cloth: width at the root and at the end, main colour, border colour (none = plain), hem colour */
  var CLOTH = {
    leo:  { scarf: [.085, .125, 0xe06a26, 0xffc24a, 0xffc24a] },
    maya: { scarf: [.085, .12, 0xff3d7f, 0, 0xffffff], headband: [.05, .062, 0xf02a68, 0, 0xffffff] },
    nova: { cape: [.19, .38, 0xe0288a, 0x35e8ff, 0x35e8ff] },
    dash: { cape: [.19, .38, 0xc4162e, 0xffc83a, 0xffc83a] }
  };
  function raw(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; }
  function four(a,w){var n=a.length/3,o=new a.constructor(n*4);for(var i=0;i<n;i++){o[i*4]=a[i*3];o[i*4+1]=a[i*3+1];o[i*4+2]=a[i*3+2];o[i*4+3]=w}return o}
  function build(r, id) {
  var D=DATA[id],F=FACE[id];
  var T=THREE,d={mz:Array.prototype.map.call(new Int16Array(raw(D.mz)),function(v){return v/8000})},mine=[];
  var glow={uShoe:{value:r.shoeMat.color},uGlow:{value:r.shoeMat.emissive},uRest:{value:new T.Color(r.shoeGlow||0)},uKid:{value:id==='kid'?1:0}};
  // a soft light of his own, so his face is never in the shade; the shoes follow the shoe power-up
  function lit(m,feet){m.onBeforeCompile=function(s){var add='\n totalEmissiveRadiance += diffuseColor.rgb * 0.31;';
    if(feet){s.uniforms.uShoe=glow.uShoe;s.uniforms.uGlow=glow.uGlow;s.uniforms.uRest=glow.uRest;s.uniforms.uKid=glow.uKid;s.vertexShader='varying float vFoot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFoot = (skinIndex.x > 6.5 && skinIndex.x < 8.5) ? 1.0 : 0.0;');
      s.fragmentShader='varying float vFoot; uniform vec3 uShoe; uniform vec3 uGlow; uniform vec3 uRest; uniform float uKid;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n float gl = step(0.02, distance(uGlow, uRest)) * vFoot; diffuseColor.rgb = mix(diffuseColor.rgb, uShoe, gl * mix(0.72, smoothstep(0.05, 0.3, diffuseColor.r - diffuseColor.g), uKid));');add+='\n totalEmissiveRadiance += uGlow * gl + diffuseColor.rgb * (1.0 - vColor.a) * 0.75;'}
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>'+add)};m.customProgramCacheKey=function(){return feet?'heroBody':'heroFace'};return m}
  var all=[r.rig,r.torso,r.head].concat(r.hips,r.knees,r.feet,r.shoulders,r.elbows,[r.hat]);
  var keepR=all.map(function(g){return[g.position.clone(),g.rotation.clone()]});
  all.forEach(function(g){g.rotation.set(0,0,0)});r.rig.position.set(0,.95,0);r.torso.position.set(0,0,0);r.hat.position.set(0,.17,0);
  function own(par,m){m.userData.body=true;par.add(m);mine.push(m);return m}
  var P=new Float32Array(new Int16Array(raw(D.p)));for(var q=0;q<P.length;q++)P[q]/=8000;
  var g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(four(new Int8Array(raw(D.n)),0),4,true));
  var C8=new Uint8Array(raw(D.c));if(C8.length===P.length)C8=four(C8,255);g.setAttribute('color',new T.BufferAttribute(C8,4,true));
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(raw(D.i)),4));g.setAttribute('skinWeight',new T.BufferAttribute(new Uint8Array(raw(D.w)),4,true));g.setIndex(new T.BufferAttribute(new Uint16Array(raw(D.f)),1));
  var m=own(r.rig,new T.SkinnedMesh(g,lit(new T.MeshStandardMaterial({vertexColors:true,roughness:.8}),true)));m.frustumCulled=false;m.boundingSphere=new T.Sphere(new T.Vector3(0,.2,0),2.4);r.root.updateMatrixWorld(true);m.bind(new T.Skeleton(all),m.matrixWorld);
  all.forEach(function(g,i){g.position.copy(keepR[i][0]);g.rotation.copy(keepR[i][1])});
  // small face parts are gathered here and become one mesh per material
  var bag={};function stick(key,mat,geo,obj,col){var b=bag[key]||(bag[key]={m:mat,p:[],n:[],c:[],u:[],i:[]});obj.updateMatrix();var o=b.p.length/3,v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(obj.matrix),c=new T.Color(col==null?0xffffff:col),A=geo.attributes;
    for(var i=0;i<A.position.count;i++){v.fromBufferAttribute(A.position,i).applyMatrix4(obj.matrix);b.p.push(v.x,v.y,v.z);v.fromBufferAttribute(A.normal,i).applyMatrix3(nm).normalize();b.n.push(v.x,v.y,v.z);b.c.push(c.r,c.g,c.b);if(A.uv)b.u.push(A.uv.getX(i),A.uv.getY(i));else b.u.push(0,0)}
    for(i=0;i<geo.index.count;i++)b.i.push(o+geo.index.getX(i))}
  var ID=new T.Object3D(),faceM=lit(new T.MeshStandardMaterial({vertexColors:true,roughness:.8})),flatM=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  // eyes
  var c=document.createElement('canvas');c.width=c.height=512;var x=c.getContext('2d'),wg=x.createLinearGradient(0,60,0,460);wg.addColorStop(0,'#e4e0e2');wg.addColorStop(.3,'#ffffff');wg.addColorStop(1,'#ffffff');x.fillStyle=wg;x.fillRect(0,0,512,512);
  x.save();x.beginPath();x.ellipse(256,252,166,178,0,0,7);x.clip();var G=x.createLinearGradient(0,92,0,412);G.addColorStop(0,F.iris[0]);G.addColorStop(.5,F.iris[1]);G.addColorStop(1,F.iris[2]);x.fillStyle=G;x.fillRect(70,60,380,390);
  x.lineWidth=3;for(var k=0;k<90;k++){var an=k/90*Math.PI*2+(k%3)*.02;x.strokeStyle=k%2?'rgba(255,200,110,.20)':'rgba(40,16,4,.22)';x.beginPath();x.moveTo(256+Math.cos(an)*70,252+Math.sin(an)*78);x.lineTo(256+Math.cos(an)*138,252+Math.sin(an)*154);x.stroke()}
  x.lineWidth=20;x.strokeStyle=F.ring;x.beginPath();x.ellipse(256,252,160,172,0,0,7);x.stroke();x.restore();
  x.fillStyle='#0f0603';x.beginPath();x.ellipse(256,250,98,110,0,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.ellipse(312,182,50,54,0,0,7);x.fill();x.globalAlpha=.75;x.beginPath();x.arc(200,326,24,0,7);x.fill();
  var tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;var em=lit(new T.MeshStandardMaterial({map:tx,roughness:.2}));
  var skin=F.skin,lash=F.lash,X1=new T.Vector3(1,0,0);
  for(var s=-1;s<=1;s+=2){
    var sg=new T.SphereGeometry(1,24,18),p=sg.attributes.position,uv=sg.attributes.uv;for(var j=0;j<p.count;j++)uv.setXY(j,p.getZ(j)<0?.5-p.getX(j)*.5-s*.012:0,p.getZ(j)<0?.5+p.getY(j)*.5:0);
    var e=new T.Object3D();e.scale.set(.081,.094,.036);e.position.set(s*.116,.036,-.236);e.rotation.set(0,-s*.34,s*.06);stick('eye',em,sg,e);
    var put=function(g,m){var q=new T.Object3D();q.position.copy(e.position);q.rotation.copy(e.rotation);stick('face',faceM,g,q,m)};
    var lid=function(frac,tilt,dn,sx,sy,sz){var g=new T.SphereGeometry(1,22,7,0,Math.PI*2,0,Math.PI*frac);g.rotateX(tilt);if(dn){g.rotateX(0);var pp=g.attributes.position;for(var i=0;i<pp.count;i++)pp.setY(i,-pp.getY(i));var ix=g.index;for(i=0;i<ix.count;i+=3){var a=ix.getX(i);ix.setX(i,ix.getX(i+1));ix.setX(i+1,a)}}g.scale(sx,sy,sz);g.computeVertexNormals();put(g,skin)};
    var edge=function(frac,tilt,dn,sx,sy,sz,rad,flick,m){var L=[];for(var i=0;i<=24;i++){var an=Math.PI+Math.PI*i/24,rr=Math.sin(Math.PI*frac);var v=new T.Vector3(Math.cos(an)*rr*1.01,Math.cos(Math.PI*frac),Math.sin(an)*rr*1.04).applyAxisAngle(X1,tilt);if(dn)v.y=-v.y;L.push(v.multiply(new T.Vector3(sx,sy,sz)))}
      if(flick){var o=s<0?L[0]:L[24],f=o.clone().add(new T.Vector3(s*.012,.010,-.004));s<0?L.unshift(f):L.push(f)}
      var tg=new T.TubeGeometry(new T.CatmullRomCurve3(L),20,rad,5);put(tg,m)};
    lid(.33,.42,0,.084,.098,.041);edge(.33,.42,0,.084,.098,.041,F.girl?.0088:.0052,0,lash);
    if(F.girl)[[.30,.0,.050],[.05,.02,.043],[-.18,.05,.034]].forEach(function(q){var an=s<0?Math.PI+.10+(.30-q[0])*1.1:2*Math.PI-.10-(.30-q[0])*1.1,rr=Math.sin(Math.PI*.33),v=new T.Vector3(Math.cos(an)*rr,Math.cos(Math.PI*.33),Math.sin(an)*rr).applyAxisAngle(X1,.42).multiply(new T.Vector3(.084,.098,.041)),e2=v.clone().add(new T.Vector3(s*q[2]*(.75-q[1]*3),q[2]*(.45+q[1]*7),-.006)),c2=v.clone().lerp(e2,.55).add(new T.Vector3(s*.006,-.006,0));
      var tg=new T.TubeGeometry(new T.QuadraticBezierCurve3(v,c2,e2),6,.0062,5),pp=tg.attributes.position,cv=new T.QuadraticBezierCurve3(v,c2,e2),t0=new T.Vector3();for(var i=0;i<=6;i++){var pt=cv.getPointAt(i/6);for(var j=0;j<=5;j++){t0.fromBufferAttribute(pp,i*6+j).sub(pt).multiplyScalar(1-i/6*.92).add(pt);pp.setXYZ(i*6+j,t0.x,t0.y,t0.z)}}put(tg,lash)});      // upper lid and lashes
  }
  // mouth, laid on the skin
  function zAt(X,Y){var a=Math.max(0,Math.min(51.99,(X+.13)/.005)),b=Math.max(0,Math.min(33.99,(Y+.25)/.005)),i=a|0,k=b|0,u=a-i,v=b-k,z=function(p,q){return d.mz[p*35+q]};return(z(i,k)*(1-u)+z(i+1,k)*u)*(1-v)+(z(i,k+1)*(1-u)+z(i+1,k+1)*u)*v}
  function patch(fT,fB,w,col,off,ro){var P=[],I=[],N=20,M=5;for(var a=0;a<=N;a++)for(var b=0;b<=M;b++){var X=-w+2*w*a/N,Y=fT(X/w)+(fB(X/w)-fT(X/w))*b/M;P.push(X,Y,zAt(X,Y)-off)}
    for(a=0;a<N;a++)for(b=0;b<M;b++){var k=a*(M+1)+b;I.push(k,k+1,k+M+1,k+1,k+M+2,k+M+1)}var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
    stick(id==='dash'?'mouth':'flat',flatM,g,ID,col)}
  var MW=.086,top=function(u){return -.128+.026*u*u},bot=function(u){return top(u)-.052*Math.pow(Math.max(0,1-u*u),.75)};
  patch(top,bot,MW,0x7d1f22,.003);patch(function(u){return top(u)-.001},function(u){return top(u)-.0185*Math.pow(1-u*u,.5)},MW*.86,0xfff6ee,.0055,.25);
  patch(function(u){return bot(u*.55)+.02*(1-u*u)},function(u){return bot(u*.55)+.002},MW*.5,0xff8784,.005);
  function lip(f,rad,col,w){var L=[];for(var i=0;i<=22;i++){var u=-1+i/11,X=u*w,Y=f(u);L.push(new T.Vector3(X,Y,zAt(X,Y)-.0035))}var g=new T.TubeGeometry(new T.CatmullRomCurve3(L),22,rad,5),p=g.attributes.position,C=new T.Vector3();for(i=0;i<=22;i++){var cv=new T.CatmullRomCurve3(L).getPointAt(i/22),k=.35+.65*Math.sin(Math.PI*i/22);for(var j=0;j<=5;j++){var o=i*6+j;C.fromBufferAttribute(p,o).sub(cv).multiplyScalar(k).add(cv);p.setXYZ(o,C.x,C.y,C.z)}}g.computeVertexNormals();stick('face',faceM,g,ID,col)}
  lip(function(u){return top(u)+.001},F.girl?.0062:.0030,F.lip,MW*1.04);if(F.girl)lip(function(u){return bot(u)-.003},.0072,F.lip,MW*.93);
  Object.keys(bag).forEach(function(k){var b=bag[k],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));if(k==='eye')g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));else g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.setIndex(b.i);var me=new T.Mesh(g,b.m);own(r.head,me);if(k==='mouth')live(r,me,own,faceM,flatM,F,-.128,zAt(0,-.128));});
  cloth(r,id,own);if(id==='nova')visor(r,own);
  return mine;
  }
  /* a living face: he blinks, and his lips follow the loudness of his own voice clip while he talks */
  function loud() {                                                     // 0..1 right now, or -1 when he is silent
    var S = window.Sfx, c = S && S.ctx, src = S && S._vSrc;
    if (c && src && src.buffer && c.currentTime < S._vEnd) {
      var b = src.buffer, rate = src.playbackRate.value || 1, at = ((c.currentTime - (S._vEnd - b.duration / rate)) * rate * b.sampleRate) | 0;
      var a = b.getChannelData(0), sum = 0, n = 0; for (var i = Math.max(0, at - 700); i < Math.min(a.length, at + 700); i += 7) { sum += a[i] * a[i]; n++; }
      return n ? Math.min(1, Math.sqrt(sum / n) * 6) : 0;
    }
    if (window.speechSynthesis && speechSynthesis.speaking) return .5 + .5 * Math.sin(performance.now() / 55);
    return -1;
  }
  function live(r, mouth, own, faceM, flatM, F, my, mz) {
    var T = THREE, g = mouth.geometry; g.translate(0, -my, -mz); mouth.position.set(0, my, mz);   // opens downwards from the top lip
    var lids = [];
    for (var s = -1; s <= 1; s += 2) {
      var box = new T.Group(); box.position.set(s * .116, .036, -.236); box.rotation.set(0, -s * .34, s * .06);
      var sg = new T.SphereGeometry(1, 20, 16); sg.translate(0, -1, 0);
      var col = new Float32Array(sg.attributes.position.count * 3), c = new T.Color(F.skin); for (var i = 0; i < col.length; i += 3) { col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b; }
      sg.setAttribute('color', new T.BufferAttribute(col, 3));
      var lid = new T.Mesh(sg, faceM); lid.position.y = .099; box.add(lid);
      var L = []; for (i = 0; i <= 12; i++) { var u = -1 + i / 6; L.push(new T.Vector3(u * .074, -.018 - .022 * (1 - u * u), -.040 * Math.sqrt(Math.max(.12, 1 - u * u * .9)) - .006)); }
      var lg = new T.TubeGeometry(new T.CatmullRomCurve3(L), 16, .0062, 5), lc = new Float32Array(lg.attributes.position.count * 3); c.setHex(F.lash);
      for (i = 0; i < lc.length; i += 3) { lc[i] = c.r; lc[i + 1] = c.g; lc[i + 2] = c.b; }
      lg.setAttribute('color', new T.BufferAttribute(lc, 3));
      var line = new T.Mesh(lg, flatM); box.add(line); lid.userData.body = line.userData.body = true; own(r.head, box); lids.push({ box: box, lid: lid, line: line });
      box.visible = false;
    }
    var open = 1, next = 1.5, last = 0;
    mouth.onBeforeRender = function () {
      var t = performance.now() / 1000; if (t - last < .012) return; var dt = Math.min(.1, t - last); last = t;
      var v = loud(), want = v < 0 ? 1 : .2 + v * 1.35; open += (want - open) * Math.min(1, dt * 28);
      mouth.scale.set(v < 0 ? 1 : 1.06 - .16 * Math.max(0, open - .6), open, 1); mouth.updateMatrixWorld();
      if (t > next + .2) next = t + 2 + Math.random() * 2.5;
      var k = t < next ? 0 : Math.max(0, 1 - Math.abs(t - next - .09) / .09); k = Math.min(1, k * 1.5);
      lids.forEach(function (e) { e.box.visible = k > .05; e.lid.scale.set(.085, .099 * k, .045); e.line.visible = k > .8; e.box.updateMatrixWorld(true); });
    };
  }
  /* scarf tails, headband tails and capes: smooth strips bent by the game's own hinges (Ent.animGear) */
  function cloth(r, id, own) {
    var T = THREE, L = CLOTH[id]; if (!L) return;
    var bones = [], P = [], C = [], I = [], SI = [], SW = [], c = new T.Color(), v = new T.Vector3();
    r.torso.updateWorldMatrix(true, false); var inv = new T.Matrix4().copy(r.torso.matrixWorld).invert();
    var list = r.chains.filter(function (h) { return L[h.key]; });
    list.forEach(function (h) { h.segs.forEach(function (s) { s.rotation.set(0, 0, 0); }); h.segs[0].parent.updateWorldMatrix(true, true); });
    list.forEach(function (h) {
      var q = L[h.key], n = h.segs.length, len = n > 1 ? h.segs[1].position.z : .1, tot = n * len, b0 = bones.length, cape = h.kind === 'cape', NS = n * 4, NW = cape ? 12 : 6, th = cape ? .010 : .012, sd = h.segs[0].parent.position.x < 0 ? -1 : 1;
      h.segs.forEach(function (s) { bones.push(s); });
      for (var side = 0; side < 2; side++) for (var i = 0; i <= NS; i++) for (var j = 0; j <= NW; j++) {
        var t = i / NS, u = j / NW * 2 - 1, w = (q[0] + (q[1] - q[0]) * Math.pow(t, cape ? .8 : 1)) / 2;
        var end = cape ? 1 - .10 * u * u - .05 * (1 + u * sd) : 1 - (h.kind === 'band' ? .12 : .0) * u * sd, z = t * tot * end - (cape ? .05 : .02) * (1 - t);
        var y = cape ? Math.sin(u * 6.5 + sd) * .022 * (.25 + t) + (1 - u * u) * .03 : (1 - u * u) * .012 + Math.sin(u * 5) * .004 * t;
        v.set(u * w, y + (side ? -th : th) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 6))), z).applyMatrix4(h.segs[0].parent.matrixWorld).applyMatrix4(inv); P.push(v.x, v.y, v.z);
        var hem = cape ? t > .9 : t > .86, rim = q[3] && Math.abs(u) > (cape ? .84 : .7); c.setHex(hem ? q[4] : rim ? q[3] : q[2]); var sh = cape ? .86 + .14 * Math.sin(u * 6.5 + sd + 1.2) : 1; if (side) sh *= .8;
        C.push(c.r * sh, c.g * sh, c.b * sh);
        var k = z / len, a = Math.max(0, Math.min(n - 1, Math.floor(k))), f = k - a, o = f < .5 ? Math.max(0, a - 1) : Math.min(n - 1, a + 1), wo = o === a ? 0 : Math.max(0, f < .5 ? .5 - f * 1.4 : f * 1.4 - .9);
        SI.push(b0 + a, b0 + o, 0, 0); SW.push(1 - wo, wo, 0, 0);
      }
      var row = NW + 1, base = P.length / 3 - 2 * (NS + 1) * row, bk = (NS + 1) * row;
      for (i = 0; i < NS; i++) for (j = 0; j < NW; j++) { var e = base + i * row + j; I.push(e, e + row, e + 1, e + 1, e + row, e + row + 1); e += bk; I.push(e, e + 1, e + row, e + 1, e + row + 1, e + row); }
      for (j = 0; j < NW; j++) { e = base + NS * row + j; I.push(e, e + bk, e + 1, e + 1, e + bk, e + bk + 1); }
    });
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4)); g.setIndex(I); g.computeVertexNormals();
    var mt = new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: T.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0 });
    mt.onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.31;'); }; mt.customProgramCacheKey = function () { return 'heroCloth'; };
    var m = own(r.torso, new T.SkinnedMesh(g, mt)); m.frustumCulled = false; m.boundingSphere = new T.Sphere(new T.Vector3(0, .3, .5), 2.4); m.updateMatrixWorld(true); m.bind(new T.Skeleton(bones), m.matrixWorld);
  }
  /* Nova's glass visor: a clear glowing band across the eyes, with two bright rims */
  function visor(r, own) {
    var T = THREE, P = [], C = [], I = [], N = 36, M = 6, i, j;
    for (i = 0; i <= N; i++) for (j = 0; j <= M; j++) {
      var a = (i / N - .5) * 3.5, h = .078 - .022 * Math.pow(Math.abs(a) / 1.75, 2), y = .042 + (j / M * 2 - 1) * h, R = .333 - .010 * Math.pow(j / M * 2 - 1, 2), rim = j === 0 || j === M;
      P.push(Math.sin(a) * R * .985, y, -Math.cos(a) * R - .002 + .004); var e0 = Math.abs(j / M * 2 - 1); C.push(rim ? .75 : .05, rim ? 1 : .85, 1, rim ? .95 : .12 + .42 * e0 * e0);
    }
    for (i = 0; i < N; i++) for (j = 0; j < M; j++) { var e = i * (M + 1) + j; I.push(e, e + 1, e + M + 1, e + 1, e + M + 2, e + M + 1); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals();
    own(r.head, new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, roughness: .12, metalness: 0, emissive: 0x18b8d8, emissiveIntensity: .45 }))).renderOrder = 3;
  }
  /* put a figure on / take it off: the drawn parts of the plain figure are only hidden and the joints moved */
  function pose(r, D) {
    var o = r._joint || (r._joint = { y: r.head.position.y, k: r.head.scale.x, f: r.feet[0].scale.x, x: Math.abs(r.shoulders[0].position.x), sy: r.shoulders[0].position.y }), sx = D ? D.sx || .30 : o.x, sy = D ? D.sy || .68 : o.sy;
    r.head.position.y = D ? 1.06 : o.y; r.head.scale.setScalar(D ? 1 : o.k);
    for (var i = 0; i < 2; i++) { r.feet[i].scale.setScalar(D ? 1 : o.f); r.shoulders[i].position.set((i ? 1 : -1) * sx, sy, 0); }
    r.chains.forEach(function (h) {                                              // cloth hangs from the new neck, shoulders and headband
      var g = h.segs[0].parent, p = h.at || (h.at = g.position.clone()), s = p.x < 0 ? -1 : 1; if (!D) { g.position.copy(p); return; }
      if (h.kind === 'cape') g.position.set(s * .25, .775, .135); else if (h.kind === 'scarf') g.position.set(s * .13, .80, .13); else g.position.set(s * .04, .185, .36);
    });
  }
  var wait = {}, lost = {};
  window.HeroBody = {
    has: function (id) { return !!DATA[id]; },
    lost: function (id) { return !!lost[id]; },
    load: function (id, done) {
      if (DATA[id]) { if (done) done(); return; }
      if (wait[id]) { if (done) wait[id].push(done); return; }
      var l = wait[id] = done ? [done] : [], s = document.createElement('script'); s.src = 'js/hero-' + id + '.js'; s.async = true;
      s.onload = function () { delete wait[id]; l.forEach(function (f) { f(); }); };
      s.onerror = function () { delete wait[id]; lost[id] = 1; s.remove(); setTimeout(function () { delete lost[id]; }, 8000); l.forEach(function (f) { f(); }); }; document.body.appendChild(s);
    },
    loadAll: function (ids) { var i = 0; (function next() { while (i < ids.length && DATA[ids[i]]) i++; if (i < ids.length) HeroBody.load(ids[i++], function () { setTimeout(next, 250); }); })(); },
    on: function (r, id) {
      pose(r, DATA[id]); var all = r.bodies || (r.bodies = {}), b = all[id] || (all[id] = build(r, id));
      r.bodyHid = []; r.body = b; (function w(g) { if (g === r.carrier) return; g.children.forEach(function (o) { if (o.isMesh && !o.userData.body && o.visible) { o.visible = false; r.bodyHid.push(o); } w(o); }); })(r.rig);
      b.forEach(function (m) { m.visible = true; });
    },
    off: function (r) { if (!r.bodyHid) return; r.bodyHid.forEach(function (o) { o.visible = true; }); r.bodyHid = null; r.body.forEach(function (m) { m.visible = false; }); r.body = null; pose(r, null); }
  };
})();
