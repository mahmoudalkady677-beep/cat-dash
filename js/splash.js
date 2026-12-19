/* MEOW RUN - splash.js: the opening scene. The hero tosses the cat up, catches it on his shoulder and they laugh together
   while the game loads. Pure SVG + this script (no inline scripts, so the CSP stays strict). If anything fails, the old static
   splash markup is still there. Sound cues use Sfx.* and only play when the browser already allows audio. */
(function () {
  'use strict';
  var sp = document.getElementById('splash'); if (!sp) return;
  var sv = {}; try { sv = JSON.parse(localStorage.getItem('catdash.v1') || 'null') || {}; } catch (e) {}
  var EN = sv.lang === 'en', MUTED = !!sv.muted;
  var HIDS = ['kid', 'aria', 'leo', 'maya', 'nova', 'dash'], HID = HIDS.indexOf(sv.runner) >= 0 ? sv.runner : 'kid';
  var MIN = 4600;    // ms: boot.js keeps the splash at least this long so the toss and the first laughs are seen
  var HA = EN ? ['hahaha', 'hehehe', 'hahaha', 'hihihi', 'hahaha'] : ['هههههه', 'هاهاهاها', 'ههههه', 'هيهيهي', 'هههههه'];
  var LB = function (p) { var n = Math.round(p * 100); return EN ? 'Loading ' + n + '%' : 'جاري التحميل ' + n.toLocaleString('ar-EG') + '٪'; };
  var gT = 0;
  try {
    var holder = document.createElement('div');
    holder.innerHTML = `<svg class="sp-scene" viewBox="0 0 390 780" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
 <linearGradient id="spx_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c0f48"/><stop offset=".32" stop-color="#6a2a78"/><stop offset=".56" stop-color="#e5603f"/><stop offset=".74" stop-color="#ffab45"/><stop offset="1" stop-color="#ffd98a"/></linearGradient>
 <radialGradient id="spx_sunG"><stop offset="0" stop-color="#fffbe0"/><stop offset=".28" stop-color="#ffe27a"/><stop offset=".55" stop-color="#ffaa3a" stop-opacity=".6"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>
 <radialGradient id="spx_halo"><stop offset="0" stop-color="#fff2b0" stop-opacity=".85"/><stop offset=".5" stop-color="#ffc45a" stop-opacity=".3"/><stop offset="1" stop-color="#ffc45a" stop-opacity="0"/></radialGradient>
 <linearGradient id="spx_ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0a050"/><stop offset=".4" stop-color="#b8742e"/><stop offset="1" stop-color="#5a3414"/></linearGradient>
 <linearGradient id="spx_gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#ffd34d"/><stop offset=".55" stop-color="#ffb21c"/><stop offset="1" stop-color="#e07a00"/></linearGradient>
 <linearGradient id="spx_shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
 <radialGradient id="spx_vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#14041f" stop-opacity=".72"/></radialGradient>
 <radialGradient id="spx_ga"><stop offset="0" stop-color="#ffe27a" stop-opacity=".95"/><stop offset="1" stop-color="#ffcf40" stop-opacity="0"/></radialGradient>
 <linearGradient id="spx_haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf8a" stop-opacity="0"/><stop offset="1" stop-color="#ffcf8a" stop-opacity=".75"/></linearGradient>
 
 <filter id="spx_blur6"><feGaussianBlur stdDeviation="6"/></filter><filter id="spx_blur2"><feGaussianBlur stdDeviation="2"/></filter>
 <clipPath id="spx_logoClip"><text x="195" y="128" text-anchor="middle" font-size="56" font-weight="900" letter-spacing="2">MEOW RUN</text></clipPath>
</defs>
<g id="spx_cam">
 <rect x="-1500" y="-1500" width="3390" height="3600" fill="url(#spx_sky)"/>
 <circle cx="195" cy="360" r="230" fill="url(#spx_sunG)"/>
 <g id="spx_rays" style="transform-origin:195px 360px;mix-blend-mode:screen" opacity=".35"></g>
 <!-- far dunes + pyramids -->
 <path d="M-1500 470 L0 470 Q90 440 190 462 T390 450 L1890 450 V560 H-1500Z" fill="#b8683c" opacity=".7"/>
 <path d="M30 480 L120 372 L210 480Z" fill="#c9733f"/><path d="M120 372 L210 480 L150 480Z" fill="#8f4528"/>
 <path d="M190 484 L280 392 L370 484Z" fill="#d07a44"/><path d="M280 392 L370 484 L318 484Z" fill="#9a4c2c"/>
 <path d="M-30 488 L20 440 L80 488Z" fill="#a85a35" opacity=".85"/>
 <rect x="-1500" y="400" width="3390" height="150" fill="url(#spx_haze)"/>
 <!-- palms -->
 <g fill="#2a1424" opacity=".92"><path d="M18 640 Q22 520 30 430 L36 432 Q30 520 28 640Z"/><path d="M30 430 Q0 420 -20 440 Q8 428 30 436Z M30 430 Q10 396 -8 400 Q16 400 31 428Z M30 430 Q40 396 66 396 Q44 404 33 430Z M30 430 Q60 424 78 446 Q52 432 32 436Z M32 432 Q22 410 12 392 Q30 412 34 432Z"/>
 <path d="M366 640 Q364 540 356 470 L350 472 Q356 540 352 640Z"/><path d="M354 470 Q390 460 410 482 Q376 468 354 478Z M354 470 Q380 440 404 446 Q376 450 355 468Z M352 470 Q330 440 306 448 Q334 452 351 470Z M352 470 Q322 470 300 494 Q330 474 352 478Z"/></g>
 <rect x="-1500" y="560" width="3390" height="1600" fill="url(#spx_ground)"/>
 <path d="M0 560 Q100 548 200 560 T390 552 V575 H0Z" fill="#f0b565" opacity=".55"/>
 <ellipse cx="195" cy="642" rx="150" ry="16" fill="#000" opacity=".3" filter="url(#spx_blur6)"/>
 <circle cx="195" cy="420" r="190" fill="url(#spx_halo)"/>
 <!-- hero + cat -->
 <g id="spx_hroot" transform="translate(65,234) scale(2.6)">
  <g id="spx_hero"></g>
  <g id="spx_cat"></g>
  <g id="spx_fx"></g>
 </g>
 <g id="spx_bokeh"></g>
 <!-- logo -->
 <g id="spx_logo"><text x="195" y="128" text-anchor="middle" font-size="56" font-weight="900" letter-spacing="2" fill="#5a2c00" stroke="#5a2c00" stroke-width="12" stroke-linejoin="round" transform="translate(0,9)">MEOW RUN</text>
 <text x="195" y="128" text-anchor="middle" font-size="56" font-weight="900" letter-spacing="2" fill="#a35a00" stroke="#a35a00" stroke-width="10" stroke-linejoin="round" transform="translate(0,5)">MEOW RUN</text>
 <text x="195" y="128" text-anchor="middle" font-size="56" font-weight="900" letter-spacing="2" fill="url(#spx_gold)" stroke="#6b3a00" stroke-width="3" paint-order="stroke">MEOW RUN</text>
 <g clip-path="url(#spx_logoClip)"><rect id="spx_shine" x="-80" y="60" width="38" height="90" fill="#fff" opacity=".75" transform="skewX(-20)"/></g>
 <text class="ar" x="195" y="162" text-anchor="middle" font-size="22" font-weight="900" fill="#fff" stroke="#3a1a08" stroke-width="4" paint-order="stroke">${EN?'':'مياو رن'}</text></g>
 <!-- progress -->
 <g id="spx_pbar"><rect x="48" y="730" width="294" height="16" rx="8" fill="#12081f" opacity=".7" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>
 <rect id="spx_pfill" x="51" y="733" width="10" height="10" rx="5" fill="#ffb21c"/><rect id="spx_pgloss" x="51" y="733" width="10" height="4" rx="2" fill="#fff" opacity=".4"/>
 <text class="ar" id="spx_ptxt" x="195" y="722" text-anchor="middle" font-size="13" font-weight="800" fill="#ffe9c2" stroke="#2a1408" stroke-width="3" paint-order="stroke"></text></g>
</g>

<rect id="spx_flash" x="-1500" y="-1500" width="3390" height="3600" fill="#fff" opacity="0"/>
</svg>`;
    var svg = holder.firstChild; sp.insertBefore(svg, sp.firstChild); sp.className = (sp.className ? sp.className + ' ' : '') + 'sp-new';


const NS='http://www.w3.org/2000/svg',T=6;
const Hd={
 kid:{skin:'#f0c29b',hair:'#3a2418',top:'#d62839',topDk:'#a31a28',sleeve:'#f6f6f6',pants:'#3b6fb6',shoe:'#d62839',sole:'#f6f6f6'},
 aria:{skin:'#f6cfb0',hair:'#7a3e1c',top:'#c7a6f5',topDk:'#9d7ae0',sleeve:'#ff9fd0',pants:'#2b2f4d',shoe:'#ffffff',sole:'#7dffb0'},
 leo:{skin:'#d9a27a',hair:'#4a2c16',top:'#eadfc2',topDk:'#c9b98f',sleeve:'#eadfc2',pants:'#8a7350',shoe:'#6b4423',sole:'#3a2a1c'},
 maya:{skin:'#f2c6a6',hair:'#16121c',top:'#23263a',topDk:'#16182a',sleeve:'#23263a',pants:'#2c2f45',shoe:'#ff3d7f',sole:'#16182a'},
 nova:{skin:'#f0c4a0',hair:'#e3d4ff',top:'#19c6e6',topDk:'#0e8fb0',sleeve:'#e0349a',pants:'#0e8fb0',shoe:'#ff3fae',sole:'#ffffff'},
 dash:{skin:'#e8b48a',hair:'#6b4423',top:'#1c2a5a',topDk:'#121c40',sleeve:'#1c2a5a',pants:'#1a2244',shoe:'#f5b82e',sole:'#1a2244'}};
const id=HID,c=Hd[id];
const $=s=>document.getElementById('spx_'+s.slice(1));
function mk(tag,attrs,parent){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e}
/* ---- hero parts per character ---- */
let cape='',hairB='',hairF='',acc='',chest='',neck='',under='',aura='',pantsCol=c.pants,hand=c.skin,lashes=false;
const shoeSvg=`<ellipse cx="40" cy="152" rx="9.5" ry="5.5" fill="${c.shoe}"/><ellipse cx="60" cy="152" rx="9.5" ry="5.5" fill="${c.shoe}"/><rect x="31" y="154" width="19" height="3" rx="1.5" fill="${c.sole}"/><rect x="51" y="154" width="19" height="3" rx="1.5" fill="${c.sole}"/>`;
if(id==='kid'){under=`<ellipse cx="50" cy="58" rx="19" ry="9" fill="#a31a28"/>`;hairF=`<path d="M29 36 L26 15 L37 24 L41 7 L50 21 L59 7 L63 24 L74 15 L71 36 Q50 22 29 36Z" fill="${c.hair}"/><path d="M41 9 L44 20 M59 9 L56 20" stroke="#6b4a32" stroke-width="1.2" opacity=".7"/>`;chest=`<path d="M50 62V104" stroke="#a31a28" stroke-width="1.6"/><rect x="34" y="94" width="14" height="7" rx="2" fill="#a31a28" opacity=".55"/><rect x="52" y="94" width="14" height="7" rx="2" fill="#a31a28" opacity=".55"/>`}
if(id==='aria'){lashes=true;hairB=`<path d="M30 30 Q6 44 14 82 Q22 88 28 70 Q28 52 36 40Z" fill="${c.hair}"/><path d="M70 30 Q94 44 86 82 Q78 88 72 70 Q72 52 64 40Z" fill="${c.hair}"/>`;hairF=`<path d="M29 38 Q28 12 50 12 Q72 12 71 38 Q62 26 50 28 Q38 26 29 38Z" fill="${c.hair}"/><circle cx="26" cy="46" r="3.6" fill="#7dffb0"/><circle cx="74" cy="46" r="3.6" fill="#7dffb0"/>`;acc=`<path d="M28 38 Q28 7 50 7 Q72 7 72 38" fill="none" stroke="#ff8f2e" stroke-width="4.2" stroke-linecap="round"/><rect x="23" y="34" width="9" height="15" rx="4.5" fill="#ff8f2e"/><rect x="68" y="34" width="9" height="15" rx="4.5" fill="#ff8f2e"/>`}
if(id==='leo'){hairF=`<path d="M30 36 Q30 22 40 24 Q50 30 60 24 Q70 22 70 36 Q62 30 50 32 Q38 30 30 36Z" fill="${c.hair}"/>`;acc=`<ellipse cx="50" cy="22" rx="31" ry="7" fill="#b88a4a"/><path d="M33 22 Q33 2 50 2 Q67 2 67 22Z" fill="#c99a56"/><path d="M33 19h34v5H33z" fill="#6b4423"/><circle cx="50" cy="21.5" r="2.4" fill="#f2c14e"/>`;chest=`<path d="M30 60 L44 104 L30 104Z M70 60 L56 104 L70 104Z" fill="#b8a064"/><rect x="31" y="95" width="38" height="5" fill="#6b4423"/>`;neck=`<path d="M36 56 Q50 66 64 56 L64 62 Q50 72 36 62Z" fill="#d9622b"/>`}
if(id==='maya'){lashes=true;hand='#2c2f45';hairB=`<path d="M64 22 Q92 20 90 62 Q86 78 80 62 Q82 40 66 34Z" fill="${c.hair}"/>`;hairF=`<path d="M29 38 Q28 12 50 12 Q72 12 71 38 Q62 25 50 27 Q38 25 29 38Z" fill="${c.hair}"/>`;acc=`<path d="M29 28 Q50 20 71 28 L71 34 Q50 26 29 34Z" fill="#ff3d7f"/><path d="M30 29 L14 38 L20 42 L32 36Z" fill="#ff3d7f"/>`;neck=`<path d="M36 56 Q50 66 64 56 L64 62 Q50 72 36 62Z" fill="#ff3d7f"/>`;chest=`<rect x="31" y="92" width="38" height="6" rx="2" fill="#ff3d7f"/>`}
if(id==='nova'){lashes=true;cape=`<path d="M30 60 Q8 110 14 150 Q50 136 86 150 Q92 110 70 60Z" fill="#d6247f"/><path d="M14 150 Q50 136 86 150 L86 142 Q50 128 14 142Z" fill="#35f2ff"/>`;hairB=`<path d="M62 18 Q94 24 92 70 Q90 92 80 70 Q84 44 64 34Z" fill="${c.hair}"/>`;hairF=`<path d="M29 38 Q28 12 50 12 Q72 12 71 38 Q62 25 50 27 Q38 25 29 38Z" fill="${c.hair}"/>`;acc=`<rect x="30" y="31" width="40" height="13" rx="6.5" fill="#35f2ff" opacity=".55"/><rect x="30" y="31" width="40" height="13" rx="6.5" fill="none" stroke="#c8fbff" stroke-width="2"/>`;chest=`<path d="M50 66l3.2 6.6 7.2 1-5.3 5 1.4 7.2-6.5-3.6-6.5 3.6 1.4-7.2-5.3-5 7.2-1Z" fill="#fff"/>`}
if(id==='dash'){aura=`<circle cx="50" cy="84" r="58" fill="url(#spx_ga)" opacity=".6"/>`;cape=`<path d="M30 60 Q8 112 14 152 Q50 140 86 152 Q92 112 70 60Z" fill="#b3122e"/><path d="M14 152 Q50 140 86 152 L86 145 Q50 133 14 145Z" fill="#ffcf40"/>`;hairF=`<path d="M29 36 Q26 10 52 9 Q66 8 74 20 Q70 18 62 22 Q50 18 36 28 Q33 31 29 36Z" fill="${c.hair}"/>`;chest=`<path d="M32 66 Q50 76 68 66 L66 74 Q50 84 34 74Z" fill="#f5b82e"/><rect x="31" y="94" width="38" height="6" rx="2" fill="#f5b82e"/><circle cx="50" cy="86" r="5" fill="#f5b82e"/>`;acc=`<circle cx="28" cy="64" r="8" fill="#f5b82e"/><circle cx="72" cy="64" r="8" fill="#f5b82e"/>`}

const H=$('#hero');H.setAttribute('class','sp-hero');
H.innerHTML=`${aura}<g id="spx_capeG" style="transform-origin:50px 62px">${cape}</g>${hairB}
<g id="spx_bodyG"><g id="spx_legs"><rect x="38" y="98" width="11" height="50" rx="4.5" fill="${pantsCol}"/><rect x="51" y="98" width="11" height="50" rx="4.5" fill="${pantsCol}"/><rect x="38" y="98" width="11" height="50" rx="4.5" fill="url(#spx_shade)"/><rect x="51" y="98" width="11" height="50" rx="4.5" fill="url(#spx_shade)"/>${shoeSvg}</g>
<g id="spx_torsoG">${under}<rect x="30" y="56" width="40" height="50" rx="13" fill="${c.top}"/><path d="M30 92h40v8a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8z" fill="${c.topDk}" opacity=".5"/>${chest}<rect x="30" y="56" width="40" height="50" rx="13" fill="url(#spx_shade)"/></g>
<g id="spx_upL"></g><g id="spx_upR"></g><g id="spx_layerBack"></g><g id="spx_loL"></g><g id="spx_loR"></g>
<g id="spx_headG"><rect x="44" y="50" width="12" height="10" fill="${c.skin}"/>${neck}<circle cx="29" cy="40" r="4.2" fill="${c.skin}"/><circle cx="71" cy="40" r="4.2" fill="${c.skin}"/><circle cx="50" cy="36" r="21" fill="${c.skin}"/><circle cx="50" cy="36" r="21" fill="url(#spx_shade)"/>
 <g id="spx_eyeO"><g id="spx_pupils"><ellipse cx="42" cy="38" rx="3.4" ry="4.8" fill="#2a1a0a"/><ellipse cx="58" cy="38" rx="3.4" ry="4.8" fill="#2a1a0a"/><circle cx="43.2" cy="36" r="1.5" fill="#fff"/><circle cx="59.2" cy="36" r="1.5" fill="#fff"/></g></g>
 <g id="spx_eyeS" opacity="0"><path d="M37.5 39 Q42 33 46.5 39" stroke="#2a1a0a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M53.5 39 Q58 33 62.5 39" stroke="#2a1a0a" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
 ${lashes?'<path d="M38 34l-3-2M62 34l3-2" stroke="#2a1a0a" stroke-width="1.6" stroke-linecap="round"/>':''}
 <circle cx="36" cy="46" r="3.8" fill="#ff8a8a" opacity=".5"/><circle cx="64" cy="46" r="3.8" fill="#ff8a8a" opacity=".5"/>
 <path id="spx_smile" d="M44 47 Q50 53.5 56 47" stroke="#8a3b2a" stroke-width="2" fill="none" stroke-linecap="round"/>
 <g id="spx_mouthG" opacity="0"><path id="spx_mouth" d="" fill="#6b1a1a"/><ellipse id="spx_tongue" cx="50" cy="52" rx="4" ry="2.4" fill="#ff7a8a"/></g>
 <circle id="spx_tearL" cx="38" cy="42" r="1.7" fill="#8fe0ff" opacity="0"/><circle id="spx_tearR" cx="62" cy="42" r="1.7" fill="#8fe0ff" opacity="0"/>
 ${hairF}${acc}</g></g>`;
/* arms */
const L1=17,L2=16;
function armSVG(side){return `<rect x="-4.6" y="-3" width="9.2" height="${L1+4}" rx="4.6" fill="${c.sleeve}"/><rect x="-4.6" y="-3" width="9.2" height="${L1+4}" rx="4.6" fill="url(#spx_shade)"/>`}
function foreSVG(){return `<rect x="-4.2" y="-3" width="8.4" height="${L2+2}" rx="4.2" fill="${c.sleeve}"/><circle cx="0" cy="${L2+1}" r="5.2" fill="${hand}"/>`}
$('#upL').innerHTML=`<g id="spx_uL">${armSVG()}</g>`;$('#upR').innerHTML=`<g id="spx_uR">${armSVG()}</g>`;
$('#loL').innerHTML=`<g id="spx_fL">${foreSVG()}</g>`;$('#loR').innerHTML=`<g id="spx_fR">${foreSVG()}</g>`;
/* cat */
const CAT=$('#cat');
CAT.innerHTML=`<g id="spx_catT"><g id="spx_catTail" style="transform-origin:72px 90px"><path d="M72 90 Q98 86 93 58 Q92 50 84 54" stroke="#f2a24a" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M93 62 Q91 54 85 55" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".0"/></g>
<ellipse cx="50" cy="74" rx="25" ry="24" fill="#f2a24a"/><ellipse cx="50" cy="80" rx="14" ry="16" fill="#ffe2bd"/><rect x="34" y="88" width="12" height="9" rx="4.5" fill="#f2a24a"/><rect x="54" y="88" width="12" height="9" rx="4.5" fill="#f2a24a"/>
<path d="M72 74 q10 6 4 16" stroke="#b45f1a" stroke-width="2" fill="none" opacity=".4"/>
<g id="spx_catHead"><path d="M26 44 L30 10 L48 26 Q50 26 52 26 L70 10 L74 44 Q78 66 50 68 Q22 66 26 44Z" fill="#f2a24a"/><path d="M32 20 L34 34 L43 28Z M68 20 L66 34 L57 28Z" fill="#ffb3c1"/>
<path d="M42 28 l3 8 M50 26 v9 M58 28 l-3 8" stroke="#b45f1a" stroke-width="3.2" stroke-linecap="round"/>
<g id="spx_cEyeO"><ellipse cx="39" cy="46" rx="5.4" ry="7" fill="#2a1a0a"/><ellipse cx="61" cy="46" rx="5.4" ry="7" fill="#2a1a0a"/><circle cx="41" cy="43.5" r="2" fill="#fff"/><circle cx="63" cy="43.5" r="2" fill="#fff"/></g>
<g id="spx_cEyeS" opacity="0"><path d="M32 48 Q39 38 46 48" stroke="#2a1a0a" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M54 48 Q61 38 68 48" stroke="#2a1a0a" stroke-width="3.2" fill="none" stroke-linecap="round"/></g>
<path d="M46.5 55 L53.5 55 L50 59 Z" fill="#ff7a9a"/><path id="spx_cSmile" d="M50 59 Q45 65 40 61 M50 59 Q55 65 60 61" stroke="#2a1a0a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<g id="spx_cMouthG" opacity="0"><path id="spx_cMouth" d="" fill="#7a1f2a"/><ellipse id="spx_cTongue" cx="50" cy="66" rx="5" ry="3" fill="#ff7a8a"/></g>
<circle id="spx_cTearL" cx="33" cy="52" r="2.2" fill="#8fe0ff" opacity="0"/><circle id="spx_cTearR" cx="67" cy="52" r="2.2" fill="#8fe0ff" opacity="0"/>
<path d="M30 56 H14 M31 60 L16 66 M70 56 H86 M69 60 L84 66" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".85"/></g></g>`;

/* fx pools */
const FX=$('#fx');const sparks=[],has=[];
for(let i=0;i<16;i++)sparks.push(mk('path',{d:'M0-5L1.4-1.4 5 0 1.4 1.4 0 5-1.4 1.4-5 0-1.4-1.4Z',fill:i%3?'#fff6b8':'#ffd34d',opacity:0},FX));
const ring=mk('ellipse',{cx:0,cy:0,rx:1,ry:.4,fill:'none',stroke:'#fff3b0','stroke-width':1.4,opacity:0},FX);

for(let i=0;i<5;i++){const t=mk('text',{class:'ar','font-size':9,'font-weight':900,fill:'#fff','text-anchor':'middle',stroke:'#7a2a00','stroke-width':2.4,'paint-order':'stroke',opacity:0},FX);t.textContent=HA[i];has.push(t)}
/* bokeh + rays */
const bk=[];for(let i=0;i<16;i++){bk.push({e:mk('circle',{r:4+(i*7%11),fill:'#fff3c0',opacity:.2},$('#bokeh')),x:(i*97)%390,y:(i*173)%700,s:6+(i%5)*3,p:i})}
const rays=$('#rays');for(let i=0;i<14;i++){const a=i*(360/14);mk('path',{d:'M195 360 L-100 330 L-100 400Z',fill:'#fff0b0',opacity:.35,transform:`rotate(${a} 195 360)`},rays)}
/* math */
const sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function K(keys,t){if(t<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++){if(t<=keys[i][0]){const a=keys[i-1],b=keys[i];return a[1]+(b[1]-a[1])*sm((t-a[0])/(b[0]-a[0]))}}return keys[keys.length-1][1]}
const aL1=[[0,-30],[.9,-30],[1.3,-12],[1.55,168],[2.5,164],[2.9,118],[3.2,70],[3.55,-38],[5.1,-38],[5.5,-30],[T,-30]];
const aL2=[[0,-46],[.9,-46],[1.3,-26],[1.55,176],[2.5,172],[2.9,128],[3.2,80],[3.55,-78],[5.1,-78],[5.5,-46],[T,-46]];
const aR1=[[0,-30],[.9,-30],[1.3,-12],[1.55,168],[2.5,164],[2.9,118],[3.2,60],[3.55,30],[5.1,30],[5.5,-30],[T,-30]];
const aR2=[[0,-46],[.9,-46],[1.3,-26],[1.55,176],[2.5,172],[2.9,128],[3.2,70],[3.55,60],[5.1,60],[5.5,-46],[T,-46]];
const bodyY=[[0,0],[.85,0],[1.3,11],[1.55,-5],[1.85,0],[3.1,0],[3.28,6],[3.5,0],[T,0]];
const headTilt=[[0,0],[1.3,4],[1.55,-8],[2.5,-12],[3.1,-4],[3.4,6],[5.1,6],[5.6,0],[T,0]];
const lookUp=[[0,-.6],[1.3,-.8],[1.55,1],[2.6,1],[3.1,0],[T,-.6]];
const heroLaugh=[[0,.25],[.9,.35],[1.55,.8],[2.5,.9],[3.1,.5],[3.3,1],[5.1,1],[5.7,.3],[T,.25]];
const catLaugh=[[0,.75],[1.3,.9],[2.4,1],[3.2,1],[5.1,1],[5.8,.8],[T,.75]];
function polar(sx,a1,a2,S){ // shoulder S, angles outward-positive; returns elbow,hand + total thetas
 const s=sx<50?1:-1;const th1=s*a1*Math.PI/180,th2=s*a2*Math.PI/180;
 const ex=S[0]-L1*Math.sin(th1),ey=S[1]+L1*Math.cos(th1);
 const hx=ex-(L2+1)*Math.sin(th2),hy=ey+(L2+1)*Math.cos(th2);return{ex,ey,hx,hy,th1:th1*180/Math.PI,th2:th2*180/Math.PI}}
let catAttachedFront=false;
function pose(g){
 gT=g;var t=((g%T)+T)%T;
 const bob=(t>3.4&&t<5.1)?Math.sin(t*26)*1.3*sm((t-3.4)/.2)*sm((5.1-t)/.3):0;
 const by=K(bodyY,t)+bob;
 const sq=(t>1.0&&t<1.3)?1+ (t-1.0)/.3*.0:1;
 $('#bodyG').setAttribute('transform',`translate(0 ${by.toFixed(2)})`);
 // arms
 const wob=(t>3.5&&t<5.1)?Math.sin(t*9)*14:0;
 const sh=64+by*0.0;
 const L=polar(32,K(aL1,t),K(aL2,t),[32,sh]);
 const R=polar(68,K(aR1,t)+wob*.4,K(aR2,t)+wob,[68,sh]);
 $('#uL').setAttribute('transform',`translate(32 ${sh}) rotate(${L.th1})`);$('#uR').setAttribute('transform',`translate(68 ${sh}) rotate(${R.th1})`);
 $('#fL').setAttribute('transform',`translate(${L.ex} ${L.ey}) rotate(${L.th2})`);$('#fR').setAttribute('transform',`translate(${R.ex} ${R.ey}) rotate(${R.th2})`);
 // head
 const tilt=K(headTilt,t)+(t>3.4&&t<5.1?Math.sin(t*26)*1.2:0);
 $('#headG').setAttribute('transform',`rotate(${tilt} 50 58)`);
 const lu=K(lookUp,t);$('#pupils').setAttribute('transform',`translate(0 ${-lu*1.6})`);
 const hl=K(heroLaugh,t);const sqz=hl>.7?1:0;
 $('#eyeO').setAttribute('opacity',sqz?0:1);$('#eyeS').setAttribute('opacity',sqz);
 const open=Math.max(0,(hl-.3)/.7);
 $('#smile').setAttribute('opacity',open>.05?0:1);$('#mouthG').setAttribute('opacity',open>.05?1:0);
 $('#mouth').setAttribute('d',`M42.5 45.5 Q50 43.5 57.5 45.5 Q57 ${46+13*open} 50 ${47+13*open} Q43 ${46+13*open} 42.5 45.5Z`);
 $('#tongue').setAttribute('cy',(49+9*open).toFixed(1));
 const tear=(t>3.5&&t<5.1)?1:0;
 ['tearL','tearR'].forEach((k,i)=>{const e=$('#'+k);const u=((t*1.6+i*.5)%1);e.setAttribute('opacity',tear*(1-u));e.setAttribute('cy',(42+u*12).toFixed(1));e.setAttribute('cx',(i?65:35)+(i?1:-1)*u*3)});
 $('#capeG').setAttribute('transform',`skewX(${Math.sin(t*3)*5+(t>1.5&&t<3?-6:0)})`);
 // cat
 let cx,cy,rot=0,sx=1,sy=1,front=false;
 const hm=[(L.hx+R.hx)/2,(L.hy+R.hy)/2-12+by];
 const apexY=-20,sx0=50;
 if(t<1.55||t>=5.9){cx=hm[0];cy=hm[1];rot=Math.sin(t*14)*4}
 else if(t<2.45){const u=(t-1.55)/.9;const e=1-(1-u)*(1-u);cx=hm[0]+(50-hm[0])*u;cy=hm[1]+(apexY-hm[1])*e;rot=-540*u;front=true;const st=u<.15?1+.1*(1-u/.15):1;sy=st;sx=1/st}
 else if(t<3.2){const u=(t-2.45)/.75;const e=u*u;cx=50+(80-50)*sm(u*1.0);cy=apexY+(50-apexY)*e;rot=-540-180*u;front=true}
 else if(t<5.2){const u=t-3.2;cx=80+Math.sin(t*11)*.6;cy=50+Math.sin(t*26)*1.0+by*.5;rot=Math.sin(t*9)*7;front=true;const sk=Math.max(0,1-u/.35);sx=1+.22*sk*Math.sin(u*30);sy=1-.2*sk*Math.sin(u*30)}
 else{const u=(t-5.2)/.7;const e=sm(u);cx=80+(hm[0]-80)*e;cy=50+(hm[1]-50)*e-16*4*u*(1-u);rot=-360*0+(-30*Math.sin(u*Math.PI));front=u<.8}
 const pp=window.__spPop?window.__spPop(g):0;sx*=1+.28*pp;sy*=1+.28*pp;if(pp>0)rot+=Math.sin(pp*6.3)*8;
 const sc=.5;
 CAT.setAttribute('transform',`translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${rot.toFixed(1)}) scale(${(sc*sx).toFixed(3)} ${(sc*sy).toFixed(3)}) translate(-50 -62)`);
 // layering: cat behind forearms while held, in front otherwise
 const wantFront=front||t>=5.9?false:false;
 const holdBack=false;
 const par=holdBack?$('#layerBack'):$('#fx').parentNode;
 if(CAT.parentNode!==par){par===$('#layerBack')?par.appendChild(CAT):par.insertBefore(CAT,$('#fx'))}
 const cl=K(catLaugh,t);const cs=cl>.95&&((t>2.4&&t<5.4)||t<1)?1:0;const copen=Math.max(0,cl-.2);
 $('#cEyeO').setAttribute('opacity',cs?0:1);$('#cEyeS').setAttribute('opacity',cs);
 $('#cSmile').setAttribute('opacity',copen>.1?0:1);$('#cMouthG').setAttribute('opacity',copen>.1?1:0);
 $('#cMouth').setAttribute('d',`M41 58 Q50 56 59 58 Q58 ${60+12*copen} 50 ${62+10*copen} Q42 ${60+12*copen} 41 58Z`);
 $('#cTongue').setAttribute('cy',(62+7*copen).toFixed(1));
 const ct=(t>3.4&&t<5.2)?1:0;['cTearL','cTearR'].forEach((k,i)=>{const e=$('#'+k);const u=((t*1.8+i*.4)%1);e.setAttribute('opacity',ct*(1-u));e.setAttribute('cy',(52+u*14).toFixed(1))});
 $('#catTail').setAttribute('transform',`rotate(${Math.sin(t*(t>3.2&&t<5.2?14:6))*(t>3.2&&t<5.2?16:10)})`);
 $('#catHead').setAttribute('transform',`rotate(${Math.sin(t*(t>3.2&&t<5.2?22:3))*(t>3.2&&t<5.2?3:2)} 50 60)`);
 // fx: landing burst
 const lt=t-3.2;
 sparks.forEach((s,i)=>{if(lt>0&&lt<.8){const u=lt/.8,a=i*(Math.PI*2/16)+.2,d=(8+10*(i%3))*Math.sqrt(u)+4;s.setAttribute('transform',`translate(${80+Math.cos(a)*d*1.5} ${54+Math.sin(a)*d*1.2}) scale(${(1-u)*.9+.2})`);s.setAttribute('opacity',1-u)}else s.setAttribute('opacity',0)});
 if(lt>0&&lt<.6){const u=lt/.6;ring.setAttribute('cx',80);ring.setAttribute('cy',66);ring.setAttribute('rx',4+30*u);ring.setAttribute('ry',2+10*u);ring.setAttribute('opacity',.9*(1-u))}else ring.setAttribute('opacity',0);
 has.forEach((h,i)=>{const t0=3.45+i*.42,u=(t-t0)/1.3;if(u>0&&u<1){const side=i%2?-1:1;h.setAttribute('x',(80+side*(14+u*10)+(i%3)*4).toFixed(1));h.setAttribute('y',(30-u*26).toFixed(1));h.setAttribute('opacity',Math.min(1,u*5)*(1-u));h.setAttribute('transform',`rotate(${side*(-8+u*10)} ${80+side*14} ${30-u*26})`)}else h.setAttribute('opacity',0)});
 // camera
 const push=1+.025*Math.sin(t/T*Math.PI*2-1.2)+.01;
 const shake=(lt>0&&lt<.35)?(1-lt/.35)*3.5:0;
 const lau=(t>3.4&&t<5.1)?Math.sin(t*26)*.6:0;
 $('#cam').setAttribute('transform',`translate(${195*(1-push)+Math.sin(lt*70)*shake*.5} ${440*(1-push)+Math.cos(lt*83)*shake+lau}) scale(${push})`);
 // flash on launch and land
 const fl=Math.max(0,.35*(1-Math.abs(t-1.55)/.12),.5*(1-Math.abs(t-3.2)/.1));$('#flash').setAttribute('opacity',Math.max(0,fl));
 // bokeh/rays/logo/progress
 rays.setAttribute('transform',`rotate(${t*4} 195 360)`);
 bk.forEach(b=>{const y=((b.y-t*b.s*3)%760+760)%760;b.e.setAttribute('cx',b.x+Math.sin(t*.8+b.p)*8);b.e.setAttribute('cy',y);b.e.setAttribute('opacity',.1+.18*Math.sin(t*1.5+b.p)**2)});
 $('#shine').setAttribute('x',((t%3)/3)*560-120);
 const ready=false;const p=ready?1:.06+.9*Math.min(1,gT/(MIN/1000));const w=Math.max(10,288*p);$('#pfill').setAttribute('width',w);$('#pgloss').setAttribute('width',w-0);
 $('#ptxt').textContent=ready?(EN?'Ready!':'جاهز!'):LB(p);
}

    var t0 = performance.now(), prev = null;
    var CUES = [[0.35, 'giggle'], [1.5, 'toss'], [1.62, 'meow'], [3.2, 'land'], [3.45, 'laugh'], [3.6, 'chirps'], [5.25, 'leap']];
    function cue(n) {
      if (MUTED || !Sfx || !Sfx.ctx || Sfx.ctx.state !== 'running') return;
      try { Sfx.splashCue(n, HID); } catch (e) {}
    }
    function loop() {
      if (!sp.parentNode) return;
      var e = (performance.now() - t0) / 1000;
      pose(e);
      if (prev !== null) CUES.forEach(function (c) { if (Math.floor((e - c[0]) / T) > Math.floor((prev - c[0]) / T)) cue(c[1]); });
      prev = e; requestAnimationFrame(loop);
    }
    try { if (window.Sfx && !MUTED) Sfx.init(); } catch (e) {}
    
    window.__spHoldUntil = Date.now() + MIN;
    function unlock() { try { if (!MUTED && window.Sfx) { Sfx.init(); Sfx.resume(); } } catch (e) {} }
    var note = null, lastTap = 0, noteGone = true;
    var pop = -9;
    function tap(e) {
      var now = Date.now(); if (now - lastTap < 350) return; lastTap = now;
      unlock();
      var pt = (e.changedTouches && e.changedTouches[0]) || e, cat = $('#cat'); if (!cat || pt.clientX == null) return;
      var r = cat.getBoundingClientRect(), pad = 26;
      if (pt.clientX >= r.left - pad && pt.clientX <= r.right + pad && pt.clientY >= r.top - pad && pt.clientY <= r.bottom + pad) {
        try { if (!MUTED) Sfx.catVoice(sv.skin || 'tabby'); } catch (er) {}
        pop = (performance.now() - t0) / 1000;
        window.__spHoldUntil = Math.max(window.__spHoldUntil, now + 2600);
        if (note && !noteGone) { noteGone = true; note.className += ' out'; }
      }
    }
    window.__spPop = function (t) { var u = t - pop; return u >= 0 && u < .5 ? Math.sin(u / .5 * Math.PI) : 0; };
    ['touchend', 'click'].forEach(function (ev) { sp.addEventListener(ev, tap, { passive: true }); });
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { sp.addEventListener(ev, function () { if (ev !== 'keydown') return; unlock(); }, { passive: true }); });
    var tries = 0, mt = setInterval(function () {      // no button: try to start sound right away; the moment the browser allows it, music starts
      if (!sp.parentNode || ++tries > 120) { clearInterval(mt); return; }
      try { if (MUTED || !window.Sfx) return; if (!Sfx.ctx) Sfx.init(); else if (Sfx.ctx.state !== 'running') Sfx.resume(); if (Sfx.ctx && Sfx.ctx.state === 'running' && window.Music && !Music.on) Music.start('menu'); } catch (e) {}
    }, 150);
    loop();
  } catch (err) { try { console.error("splash:", err && err.message); } catch (e2) {} var old = sp.querySelector('svg.sp-scene'); if (old) old.remove(); sp.className = sp.className.replace(/\bsp-new\b/, '').trim(); }
})();
