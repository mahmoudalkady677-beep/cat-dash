/* Cat Dash - audio.js : real recorded animal sounds + a marimba/percussion music loop, all played from one
   small sample pack (sfx/sounds.mp3) through the Web Audio API. UI blips are still synthesised.
   Sample credits: see CREDITS.md */
(function (global) {
  'use strict';

  var Sfx = {
    ctx: null, master: null, mbus: null, level: 1, mlevel: 1, noiseBuf: null, muted: false,
    coinStep: 0, lastCoinT: 0,

    init: function () {
      if (this.ctx) { this.resume(); return; }
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        var self0 = this; setTimeout(function () { self0.voicesFor(); }, 0);   // decode this hero's lines as soon as audio exists
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.55 * this.level;                 // effects and voices
        this.mbus = this.ctx.createGain(); this.mbus.gain.value = 0.55 * this.mlevel;                 // the music has its own fader
        var comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp); this.mbus.connect(comp); comp.connect(this.ctx.destination);
        var len = this.ctx.sampleRate, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = b;
      } catch (e) { this.ctx = null; }
      this._makeMoves(); this._decode(); this._decodeMoves();
      for (var ck in this._chantRaw) this._decodeChant(ck);
      for (var ck in this._catRaw) this._decodeCat(ck);                         // decode every cat voice / catchphrase up front
    },
    /* iOS: the ringer switch mutes Web Audio unless the page's audio session is "playback"; the context can also be 'interrupted', not just 'suspended' */
    resume: function () {
      try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
      this._silentLoop();
      var c = this.ctx; if (!c || c.state === 'running') return;
      try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    },
    _silentLoop: function () {      // older iOS (no audioSession API): a looping silent <audio> flips the session to playback so the mute switch no longer silences us
      if (this._sl || typeof Audio === 'undefined') return;
      try {
        var a = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA');
        a.loop = true; a.volume = 0.01; a.setAttribute('playsinline', ''); this._sl = a;
        var pr = a.play(); if (pr && pr.catch) pr.catch(function () { Sfx._sl = null; });
      } catch (e) { this._sl = null; }
    },
    setMuted: function (m) {
      this.muted = m;
      if (this.master) this.master.gain.value = m ? 0 : 0.55 * this.level;
    },
    /* slider positions 0-100; 70 is the loudness the game was mixed at */
    lev: function (v) { return Math.pow(Math.max(0, Math.min(100, v)) / 70, 1.5); },
    setLevels: function (fx, music) {
      this.level = this.lev(fx); this.mlevel = this.lev(music); this.setMuted(this.muted);
      if (this.mbus) this.mbus.gain.setTargetAtTime(0.55 * this.mlevel, this.ctx.currentTime, 0.03);
    },

    /* oscillator with pitch glide + envelope */
    tone: function (f0, dur, o) {
      var c = this.ctx; if (!c || this.muted) return;
      o = o || {};
      var t = c.currentTime + (o.delay || 0), osc = c.createOscillator(), g = c.createGain(), vol = o.vol == null ? 0.3 : o.vol;
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(f0, t);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.012));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      var out = g;
      if (o.filter) {
        var f = c.createBiquadFilter(); f.type = o.filter; f.frequency.value = o.ff || 1200; f.Q.value = o.q || 1;
        osc.connect(f); f.connect(g);
      } else osc.connect(g);
      if (o.vib) {                       // vibrato
        var lfo = c.createOscillator(), lg = c.createGain();
        lfo.frequency.value = o.vib; lg.gain.value = f0 * 0.06;
        lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
      }
      out.connect(this.master);
      osc.start(t); osc.stop(t + dur + 0.05);
    },
    /* filtered noise burst with frequency sweep */
    noise: function (dur, o) {
      var c = this.ctx; if (!c || this.muted) return;
      o = o || {};
      var t = c.currentTime + (o.delay || 0), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = this.noiseBuf; src.loop = true;
      f.type = o.type || 'bandpass'; f.Q.value = o.q || 1.2;
      f.frequency.setValueAtTime(o.f0 || 800, t);
      if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.vol == null ? 0.3 : o.vol, t + (o.attack || 0.02));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
    },

    whoosh: function () { this.mk('side', 0.6, 0.94 + Math.random() * 0.12); },
    jump: function () { this.mk('jump', 1, 0.96 + Math.random() * 0.08); },
    slide: function () { this.mk('slide', 1, 0.96 + Math.random() * 0.08); },
    land: function () { this.mk('land', 0.45, 0.95 + Math.random() * 0.1); },
    coin: function () {                    // the same two notes for every coin: a row of coins becomes a steady rhythm
      this.mk('coin', 0.85);
    },
    horn: function (kind) {                // friendly cartoon "beep-beep": squeaky for tuk-tuks, rounder for cars, deeper for trucks
      if (!this.ctx || this.muted) return;
      var f = kind === 'moto' ? 930 : kind === 'tuktuk' ? 780 : kind === 'truck' ? 300 : kind === 'taxi' ? 470 : 400;
      if (kind === 'moto') {               // a scooter's "teet-teet", clear above the music
        for (var m = 0; m < 2; m++) { this.tone(620, 0.13, { type: 'square', vol: 0.17, delay: m * 0.19, filter: 'lowpass', ff: 2600, to: 612 }); this.tone(784, 0.13, { type: 'square', vol: 0.12, delay: m * 0.19, filter: 'lowpass', ff: 2600 }); }
        return;
      }
      for (var i = 0; i < 2; i++) {
        this.tone(f, 0.11, { type: 'square', vol: 0.05, delay: i * 0.17, filter: 'lowpass', ff: 1700, to: f * 0.98 });
        this.tone(f * 1.26, 0.11, { type: 'square', vol: 0.035, delay: i * 0.17, filter: 'lowpass', ff: 1700 });
      }
    },
    heart: function () {                   // soft sparkle for the cat's love
      this.tone(1319, 0.16, { type: 'sine', vol: 0.1 }); this.tone(1760, 0.22, { type: 'sine', vol: 0.09, delay: 0.07 }); this.tone(2349, 0.28, { type: 'triangle', vol: 0.05, delay: 0.14 });
    },
    purr: function (sec, vol) {            // a low rumbling purr: ~22 soft pulses a second
      if (!this.ctx || this.muted) return;
      var n = Math.min(44, Math.round((sec || 1.2) * 22)), v = vol == null ? 1 : vol;
      for (var i = 0; i < n; i++) {
        var env = Math.min(1, (i + 1) / 5, (n - i) / 7);
        this.tone(86 + ((i * 37) % 19), 0.055, { type: 'sawtooth', vol: 0.06 * v * env, filter: 'lowpass', ff: 360, delay: i * 0.045, attack: 0.008 });
      }
    },
    dash: function () {                    // fast-fall slam: a falling whoosh
      this.noise(0.22, { type: 'bandpass', f0: 3200, f1: 320, q: 0.8, vol: 0.24, attack: 0.02 });
      this.tone(520, 0.14, { to: 170, type: 'triangle', vol: 0.12 });
    },
    flutter: function (n) {                // a flock of pigeons taking off: a quick ragged burst of wing claps + one soft coo
      var k = Math.min(6, 3 + (n || 3));
      for (var i = 0; i < k; i++) this.noise(0.05, { type: 'bandpass', f0: 900 + Math.random() * 900, f1: 500, q: 1.4, vol: 0.045 + Math.random() * 0.03, delay: i * 0.035 + Math.random() * 0.03 });
      this.tone(420, 0.22, { to: 330, type: 'sine', vol: 0.05, delay: 0.05 });
    },
    baa: function (k) {                    // a wobbly sheep "baaa" (k: 0..1 picks a voice)
      var f = 380 + (k || 0) * 260; this.tone(f, 0.55, { type: 'sawtooth', to: f * 0.92, vib: 13, vol: 0.07, filter: 'lowpass', ff: 1500, attack: 0.04 });
      this.tone(f * 2, 0.5, { type: 'triangle', to: f * 1.8, vib: 13, vol: 0.03, attack: 0.05 });
    },
    camel: function () {                   // a grumpy camel groan: low gargling growl
      this.tone(95, 0.9, { type: 'sawtooth', to: 70, vib: 23, vol: 0.12, filter: 'lowpass', ff: 520, attack: 0.08 });
      this.noise(0.8, { type: 'lowpass', f0: 420, f1: 180, vol: 0.06, attack: 0.1 });
    },
    whistle: function () {                 // traffic policeman: two sharp trilled blasts
      this.tone(2900, 0.28, { type: 'sine', vib: 38, vol: 0.09, attack: 0.01 });
      this.tone(2900, 0.5, { type: 'sine', vib: 38, vol: 0.09, attack: 0.01, delay: 0.36 });
    },
    /* ---------- opening scene (splash.js): hero laughs, the cat chirps lightly ---------- */
    whooshHigh: function () { this.noise(0.32, { type: 'bandpass', f0: 380, f1: 3200, q: 0.8, vol: 0.22, attack: 0.07 }); },
    suspendHard: function () { try { if (this.ctx && this.ctx.state === 'running') { var p = this.ctx.suspend(); if (p && p.catch) p.catch(function () {}); } } catch (e) {} },
    whisker: function (n) {                // near-miss: airy zip + a bright pip that climbs with the chain
      this.noise(0.16, { type: 'bandpass', f0: 1200, f1: 5200, q: 1.1, vol: 0.2, attack: 0.02 });
      var f = 988 * Math.pow(2, Math.min(7, (n || 1) - 1) * 2 / 12);
      this.tone(f, 0.12, { type: 'triangle', vol: 0.2, delay: 0.03 });
      this.tone(f * 1.5, 0.18, { type: 'sine', vol: 0.16, delay: 0.09 });
    },
    power: function () {
      if (this.mv('power')) return;
      var n = [523, 659, 784, 1047, 1319];
      for (var i = 0; i < n.length; i++) this.tone(n[i], 0.22, { type: 'triangle', vol: 0.2, delay: i * 0.065 });
      this.tone(2093, 0.4, { vol: 0.08, delay: 0.3 });
    },
    /* realistic-ish cat "Meee-ow": two detuned saw voices -> 3 parallel formant filters whose centres glide
       from a closed "m" through a bright "ee" to a rounder "ow", pitch 400 -> 850 -> 500 Hz */

    /* ---------- recorded sample pack (see CREDITS.md) ---------- */
    /* one small mp3 holds every sample back to back: start offset and length of each, in seconds */
    LEAD: 0.05,
    NAMES: ['kick', 'mar55', 'mar65', 'mar72', 'mar79', 'mar89', 'mar96', 'bongoH', 'bongoL', 'bongoM', 'shakeD', 'shakeU', 'wood', 'tamb', 'meowA', 'meowB', 'meowC', 'bark1', 'bark2', 'growl'],
    OFFS: [0.05, 0.71, 1.87, 3.03, 4.09, 5.15, 6.11, 6.97, 7.48, 8.04, 8.4, 8.72, 8.9064, 9.2664, 9.8264, 10.7509, 11.5586, 11.9872, 12.4734, 12.9811],
    LENS: [0.6, 1.1, 1.1, 1.0, 1.0, 0.9, 0.8, 0.45, 0.5, 0.3, 0.26, 0.126, 0.3, 0.5, 0.864, 0.748, 0.369, 0.426, 0.448, 0.608],
    pack: null, packDelay: 0, _raw: null, _decoding: false,
    /* the pack is served as a few byte-parts (url.0, url.1 ...) that are joined back together here */
    preload: function (url, parts) {
      var self = this; if (this._pre) return; this._pre = true;           // js/splash.js asks first, js/game.js again later
      try {
        var list = [];
        for (var i = 0; i < (parts || 1); i++) list.push(parts ? url + '.' + i : url);
        Promise.all(list.map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }); }))
          .then(function (bufs) {
            var n = 0, o = 0; bufs.forEach(function (b) { n += b.byteLength; });
            var all = new Uint8Array(n); bufs.forEach(function (b) { all.set(new Uint8Array(b), o); o += b.byteLength; });
            self._raw = all.buffer; self._decode();
          }).catch(function () { self.packFail = true; });
      } catch (e) {}
    },
    _decode: function () {
      var self = this, c = this.ctx;
      if (!c || !this._raw || this._decoding || this.pack) return;
      this._decoding = true;
      var ab = this._raw;
      var ok = function (buf) {
        // mp3 decoders add a few ms of priming silence: measure it on the first slot (a sharp kick drum)
        var d = buf.getChannelData(0), sr = buf.sampleRate, end = Math.min(d.length, (sr * 0.6) | 0), pk = 0, i;
        for (i = 0; i < end; i++) pk = Math.max(pk, Math.abs(d[i]));
        for (i = 0; i < end; i++) if (Math.abs(d[i]) > pk * 0.04) break;
        self.packDelay = Math.max(0, Math.min(0.2, i / sr - self.LEAD));
        self.pack = buf; self._decoding = false;
      };
      var bad = function () { self._decoding = false; self.packFail = true; };
      try { var pr = c.decodeAudioData(ab.slice(0), ok, bad); if (pr && pr.catch) pr.catch(bad); } catch (e) { bad(); }
    },
    /* ---------- recorded movement / coin / menu sounds: one small mp3 with every clip back to back (sfx/moves.mp3) ----------
       every sound below keeps its synthesised version as the fallback while this file is still loading */
    MV: ['click', 'jump', 'land', 'slide', 'whoosh', 'stumble', 'crash', 'coin', 'buy', 'photo', 'power', 'gift', 'record', 'road0', 'road1', 'road2', 'road3', 'sand0', 'sand1', 'sand2', 'sand3'],
    MVO: [0.05, 0.2639, 0.5893, 0.8599, 1.3949, 1.6355, 1.8811, 2.6206, 3.1588, 3.7318, 4.0155, 4.9795, 6.4923, 8.6186, 8.9086, 9.1986, 9.4886, 9.7786, 10.0686, 10.3586, 10.6486],
    MVL: [0.094, 0.205, 0.151, 0.415, 0.121, 0.126, 0.62, 0.418, 0.453, 0.164, 0.844, 1.393, 2.006, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17, 0.17],
    MVG: [0.121, 0.297, 0.404, 0.285, 0.138, 0.6, 0.541, 0.227, 0.522, 0.392, 0.297, 0.768, 0.421, 0.159, 0.154, 0.159, 0.147, 0.122, 0.087, 0.1, 0.101],
    mvBuf: null, mvDelay: 0, _mvRaw: null, _mvBusy: false,
    loadMoves: function (url) {
      var self = this; if (this._mvAsked) return; this._mvAsked = true;
      try { fetch(url).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { self._mvRaw = b; self._decodeMoves(); }).catch(function () { self._mvAsked = false; }); } catch (e) {}
    },
    _decodeMoves: function () {
      var self = this, c = this.ctx; if (!c || !this._mvRaw || this._mvBusy || this.mvBuf) return;
      this._mvBusy = true;
      var ok = function (buf) {              // same trick as the other pack: find the first click to learn how much silence the decoder added
        var d = buf.getChannelData(0), sr = buf.sampleRate, end = Math.min(d.length, (sr * 0.2) | 0), pk = 0, i;
        for (i = 0; i < end; i++) pk = Math.max(pk, Math.abs(d[i]));
        for (i = 0; i < end; i++) if (Math.abs(d[i]) > pk * 0.04) break;
        self.mvDelay = Math.max(0, Math.min(0.12, i / sr - 0.0515)); self.mvBuf = buf; self._mvBusy = false; self._mvRaw = null;
      }, bad = function () { self._mvBusy = false; };
      try { var pr = c.decodeAudioData(this._mvRaw.slice(0), ok, bad); if (pr && pr.catch) pr.catch(bad); } catch (e) { bad(); }
    },
    /* ---------- jump, landing, slide and coin: made here from filtered air and pure tones, original to this game (no file, no download) ---------- */
    gen: null,
    _makeMoves: function () {
      var c = this.ctx, sr = c.sampleRate, self = this, TAU = Math.PI * 2; if (this.gen) return; this.gen = {};
      function make(name, len, f) { var b = c.createBuffer(1, Math.ceil(len * sr), sr), d = b.getChannelData(0), n = d.length, i, fade = sr * 0.012; f(d, n); for (i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / fade); self.gen[name] = b; }
      /* a breath of air: noise through a moving two-stage band filter; f = pitch of the air, a = loudness, both over 0..1 */
      function air(d, n, f, q, a) { var l1 = 0, b1 = 0, l2 = 0, b2 = 0, i, k, g, h; for (i = 0; i < n; i++) { k = i / n; g = 2 * Math.sin(Math.PI * Math.min(0.16, f(k) / sr)); h = (Math.random() * 2 - 1) - l1 - q * b1; b1 += g * h; l1 += g * b1; h = b1 * q - l2 - q * b2; b2 += g * h; l2 += g * b2; d[i] += b2 * q * a(k); } }
      function bell(k, p) { return k < p ? Math.pow(Math.sin(k / p * Math.PI / 2), 2) : Math.pow(Math.cos((k - p) / (1 - p) * Math.PI / 2), 2); }
      /* short and dry: each move is a puff of about a tenth of a second with its own colour, so quick moves never smear into each other */
      make('jump', 0.12, function (d, n) { air(d, n, function (k) { return 250 + 230 * k; }, 0.5, function (k) { return 1.5 * bell(k, 0.35); });
        for (var i = 0, ph = 0; i < n; i++) { var k = i / n; ph += TAU * (230 + 210 * k) / sr; d[i] += Math.sin(ph) * 0.16 * bell(k, 0.3); } });
      make('slide', 0.12, function (d, n) { air(d, n, function (k) { return 960 * Math.pow(0.42, k); }, 0.42, function (k) { return 1.25 * bell(k, 0.3); });
        for (var i = 0, ph = 0; i < n; i++) { var k = i / n; ph += TAU * 900 * Math.pow(0.42, k) / sr; d[i] += Math.sin(ph) * 0.09 * bell(k, 0.25); } });
      make('side', 0.075, function (d, n) { air(d, n, function (k) { return 560 - 240 * k; }, 0.5, function (k) { return 1.2 * bell(k, 0.25); }); });
      make('land', 0.085, function (d, n) { air(d, n, function () { return 380; }, 0.9, function (k) { return 0.35 * bell(k, 0.06); });
        for (var i = 0, ph = 0; i < n; i++) { var k = i / n; ph += TAU * (130 + 110 * Math.exp(-k * 7)) / sr; d[i] += Math.sin(ph) * 0.3 * bell(k, 0.06); } });
      /* coin: a quick low note that hands over to a higher one that rings (D, then A) */
      make('coin', 0.25, function (d, n) { for (var i = 0; i < n; i++) { var t = i / sr, u = t - 0.034, a = t < 0.036 ? Math.min(1, t / 0.002) * Math.min(1, (0.036 - t) / 0.003) : 0, b = u > 0 ? Math.min(1, u / 0.003) * Math.exp(-u * 13) : 0;
        d[i] = a * (0.19 * Math.sin(TAU * 1174.66 * t) + 0.03 * Math.sin(TAU * 2349.3 * t)) + b * (0.15 * Math.sin(TAU * 1760 * u) + 0.028 * Math.sin(TAU * 3520 * u) * Math.exp(-u * 12)); } });
    },
    mk: function (name, vol, rate) {
      var c = this.ctx, b = this.gen && this.gen[name]; if (!c || !b || this.muted) return;
      var s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate || 1; g.gain.value = vol; s.connect(g); g.connect(this.master); s.start();
    },
    /* play one recorded clip; false = not loaded yet, use the synthesised one */
    mv: function (name, vol, rate, delay) {
      var c = this.ctx, i = this.MV.indexOf(name); if (!c || !this.mvBuf || i < 0) return false;
      if (this.muted) return true;
      var src = c.createBufferSource(), g = c.createGain();
      src.buffer = this.mvBuf; src.playbackRate.value = rate || 1; g.gain.value = this.MVG[i] * (vol == null ? 1 : vol);
      src.connect(g); g.connect(this.master);
      src.start(c.currentTime + (delay || 0), this.MVO[i] + this.mvDelay, this.MVL[i] + 0.03);
      return true;
    },
    _stepN: 0,
    step: function (sand) {                  // one footfall, called when a shoe touches the ground: never the same clip twice in a row
      this._stepN = (this._stepN + 1 + (Math.random() < 0.4 ? 1 : 0)) % 4;
      this.mv((sand ? 'sand' : 'road') + this._stepN, 0.85 + Math.random() * 0.3, 0.94 + Math.random() * 0.12);
    },
    /* opening scene: the tiptoe tune, his careful steps and the tin can */
    loadScene: function (dir) { var self = this; ['sneak', 'can'].forEach(function (n) { try { fetch(dir + '/scene-' + n + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { self._scRaw[n] = b; self._scDecode(n); }).catch(function () {}); } catch (e) {} }); },
    _scRaw: {}, scBuf: {},
    _scDecode: function (n) { var self = this, c = this.ctx, b = this._scRaw[n]; if (!c || !b || this.scBuf[n]) return; delete this._scRaw[n]; try { c.decodeAudioData(b, function (d) { self.scBuf[n] = d; if (n === 'sneak' && self._snWant) self._snGo(); }, function () {}); } catch (e) {} },
    sneak: function (sec) { var c = this.ctx; this.sneakStop(); if (!c) return; this._snWant = c.currentTime + sec; this._scDecode('sneak'); this._scDecode('can'); this._snGo(); },
    _snGo: function () {
      var c = this.ctx, b = this.scBuf.sneak, left = (this._snWant || 0) - (c ? c.currentTime : 0); if (!b || left < 0.3 || Music.muted) return;
      var s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = 0.9; s.connect(g); g.connect(this.mbus); s.start(); this._sn = { s: s, g: g };
    },
    sneakDip: function (sec) { var n = this._sn, c = this.ctx; if (n && c) { n.g.gain.setTargetAtTime(0.4, c.currentTime, 0.08); n.g.gain.setTargetAtTime(0.9, c.currentTime + sec, 0.25); } },      // softer while he whispers
    sneakStop: function () { this._snWant = 0; var n = this._sn, c = this.ctx; this._sn = null; if (n && c) try { n.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.03); n.s.stop(c.currentTime + 0.2); } catch (e) {} },
    tip: function () { this._stepN = (this._stepN + 1) % 4; this.mv('road' + this._stepN, 0.55, 1.18); },
    can: function () {
      var c = this.ctx, b = this.scBuf.can; if (!c || this.muted) return; if (!b) { if (!this.mv('crash', 0.7, 1.3)) this.crash(); return; }
      var s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = 0.85; s.connect(g); g.connect(this.master); s.start();
    },
    photo: function () { if (!this.mv('photo')) this.power(); },
    gift: function () { if (!this.mv('gift')) this.fanfare(); },
    stumble: function () { if (!this.mv('stumble')) this.crash(); },
    has: function () { return !!this.pack; },
    /* play one slot: o = { vol, rate, delay, dest, len } ; returns the source or null */
    play: function (name, o) {
      var c = this.ctx; if (!c || !this.pack || this.muted && !(o && o.dest)) return null;
      o = o || {};
      var idx = this.NAMES.indexOf(name); if (idx < 0) return null;
      var t = o.at || (c.currentTime + (o.delay || 0));
      var src = c.createBufferSource(), g = c.createGain();
      src.buffer = this.pack; src.playbackRate.value = o.rate || 1;
      g.gain.value = o.vol == null ? 1 : o.vol;
      src.connect(g); g.connect(o.dest || this.master);
      var off = Math.max(0, this.OFFS[idx] + this.packDelay - 0.002), len = o.len || this.LENS[idx] + 0.01;
      src.start(t, off, len);
      return src;
    },

    /* real cat meow: big = the MEOW shockwave (fuller, slightly lower and louder) */
    meow: function (big) {
      if (this.catBuf(this.catId)) return this.catVoice(this.catId, big);       // the equipped cat's own real voice
      if (!this.has()) { this._decode(); return; }
      if (this.muted) return;
      this.play(['meowA', 'meowB', 'meowC'][(Math.random() * 3) | 0], { vol: big ? 1.0 : 0.85 });
    },
    /* ---------- Cairo Stadium: a synthesized crowd chanting "أوه أهلاوي" / "أوه زملكاوي" (a stack of detuned voices through vowel formants, clapping and drums) ---------- */
    chantBufs: {}, _chantRaw: {},
    loadChants: function (dir) {
      var self = this;
      ['ahly', 'zamalek'].forEach(function (t) {
        if (self._chantRaw[t] || self.chantBufs[t]) return;
        try { fetch(dir + '/chant-' + t + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { self._chantRaw[t] = b; self._decodeChant(t); }).catch(function () {}); } catch (e) {}
      });
    },
    _decodeChant: function (t) {
      var c = this.ctx, raw = this._chantRaw[t]; if (!c || !raw || this.chantBufs[t]) return;
      var self = this, ok = function (b) { self.chantBufs[t] = b; }, bad = function () {};
      try { var pr = c.decodeAudioData(raw.slice(0), ok, bad); if (pr && pr.catch) pr.catch(bad); } catch (e) { bad(); }
    },
    chantStop: function () {
      try { if (typeof Voice !== 'undefined' && this._chant && this._chant.real) { Voice._duckUntil = 0; Voice.unduck(0); } } catch (e) {}
      var C = this._chant; if (!C) return; this._chant = null;
      try { var c = this.ctx, t = c.currentTime; C.bus.gain.cancelScheduledValues(t); C.bus.gain.setTargetAtTime(0, t, 0.08); setTimeout(function () { try { C.bus.disconnect(); } catch (e) {} }, 700); } catch (e) {}
    },
    chant: function (team, vol, maxDur) {
      var c = this.ctx; if (!c || this.muted) return 0;
      if (!this.chantBufs[team]) this._decodeChant(team);
      var rb = this.chantBufs[team];
      if (rb) {                                    // the real recorded crowd
        this.chantStop();
        var rbus = c.createGain(), now = c.currentTime, d = maxDur ? Math.min(maxDur, rb.duration) : rb.duration;   // both clubs get the same length
        rbus.gain.setValueAtTime(0.0001, now); rbus.gain.linearRampToValueAtTime(vol == null ? 1 : vol, now + 0.8);
        rbus.gain.setValueAtTime(vol == null ? 1 : vol, now + d - 1.5); rbus.gain.linearRampToValueAtTime(0.0001, now + d);
        rbus.connect(this.master); var rs0 = c.createBufferSource(); rs0.buffer = rb; rs0.connect(rbus); rs0.start(now); rs0.stop(now + d + 0.1);
        this._chant = { bus: rbus, real: true }; this._chEnd = now + d; return d;
      }
      this.chantStop();
      var bus = c.createGain(); bus.gain.value = vol == null ? 1 : vol; bus.connect(this.master); this._chant = { bus: bus }; this._chEnd = c.currentTime + 16;
      var zam = team === 'zamalek', bpm = zam ? 112 : 100, B = 60 / bpm, t0 = c.currentTime + 0.08, base = zam ? 215 : 175, loops = 2, per = 6;
      var FM = { o: [520, 900], a: [800, 1250], i: [320, 2350] };
      var seq = zam
        ? [['o', 0, 1.6, 2], ['a', 2, 0.5, 4, 'z'], ['a', 2.5, 0.5, 4, 'm'], ['a', 3, 0.5, 5, 'k'], ['i', 3.5, 0.5, 7, 'w'], ['a', 4, 0.5, 4, 'z'], ['a', 4.5, 0.5, 4, 'm'], ['a', 5, 0.5, 5, 'k'], ['i', 5.5, 0.5, 9, 'w']]
        : [['o', 0, 1.7, 0], ['a', 2, 0.5, 3, 'h'], ['a', 2.5, 0.5, 3, 'l'], ['i', 3, 1.0, 7, 'w'], ['a', 4, 0.5, 3, 'h'], ['a', 4.5, 0.5, 3, 'l'], ['i', 5, 0.9, 8, 'w']];
      var nb = this.noiseBuf;
      function noise(t, dur, f, q, vol2) { if (!nb) return; var src = c.createBufferSource(); src.buffer = nb; var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(bp); bp.connect(g); g.connect(bus); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05); }
      function kick(t) { var o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.14); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.25); }
      function syl(t, dur, vowel, semi, cons) {
        var f = FM[vowel], hz = base * Math.pow(2, semi / 12), mixG = c.createGain(), env = c.createGain(), end = t + dur * B;
        mixG.gain.value = 0.045;
        for (var k = 0; k < 10; k++) { var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz * (1 + (Math.random() - 0.5) * 0.035) * (k % 3 === 0 ? 0.5 : 1); o.connect(mixG); o.start(t); o.stop(end + 0.1); }
        [[f[0], 1.0], [f[1], 0.7]].forEach(function (q) { var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = q[0]; bp.Q.value = 4; var g = c.createGain(); g.gain.value = q[1] * 3; mixG.connect(bp); bp.connect(g); g.connect(env); });
        env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.5, t + 0.06); env.gain.setValueAtTime(0.5, Math.max(t + 0.07, end - 0.12)); env.gain.exponentialRampToValueAtTime(0.0001, end + 0.08); env.connect(bus);
        if (cons) noise(t - 0.02, 0.07, cons === 'h' ? 3200 : cons === 'z' ? 5200 : cons === 'k' ? 2200 : 1200, 1.2, cons === 'l' || cons === 'w' || cons === 'm' ? 0.03 : 0.12);
      }
      // the roar of the stands underneath: swells in, holds, fades
      var total = loops * per * B;
      if (nb) { var rs = c.createBufferSource(); rs.buffer = nb; rs.loop = true; var rb = c.createBiquadFilter(); rb.type = 'bandpass'; rb.frequency.value = 800; rb.Q.value = 0.5; var rg = c.createGain(); rg.gain.setValueAtTime(0.0001, t0); rg.gain.linearRampToValueAtTime(0.13, t0 + 1.2); rg.gain.setValueAtTime(0.13, t0 + total - 1.0); rg.gain.linearRampToValueAtTime(0.0001, t0 + total + 1.2); rs.connect(rb); rb.connect(rg); rg.connect(bus); rs.start(t0); rs.stop(t0 + total + 1.3); }
      for (var L = 0; L < loops; L++) {
        var lt = t0 + L * per * B;
        seq.forEach(function (n) { syl(lt + n[1] * B, n[2], n[0], n[3], n[4]); });
        for (var b = 0; b < per; b++) { kick(lt + b * B); noise(lt + (b + 0.5) * B, 0.09, 1800, 0.9, 0.16); noise(lt + (b + 0.5) * B + 0.015, 0.08, 2600, 0.9, 0.1); }
      }
      return total + 1.2;
    },
    /* فرح: a street-wedding band (maqsoum tabla rhythm, riq, a reedy mizmar playing a hijaz tune). Volume follows how close the wedding is (k 0..1); k = 0 stops it. */
    wedLoop: function (k) {
      var c = this.ctx; if (!c) return;
      var W = this._wed;
      if (!W) {
        if (k <= 0.02 || this.muted) return;
        var g = c.createGain(); g.gain.value = 0; g.connect(this.master); W = this._wed = { g: g, next: c.currentTime + 0.05, step: 0 };
      }
      var on = k > 0.02 && !this.muted;
      W.g.gain.setTargetAtTime(on ? Math.min(1, k * 1.15) * 0.8 : 0, c.currentTime, 0.2);
      if (!on) { W.off = (W.off || 0) + 1; if (W.off > 400) { try { W.g.disconnect(); } catch (e) {} this._wed = null; } return; }
      W.off = 0;
      var now = c.currentTime; if (W.next < now - 0.2) W.next = now + 0.05;
      var E = 0.17, out = W.g, self = this;
      var PAT = [1, 2, 0, 2, 1, 0, 2, 0];
      var MEL = [[440, 1], [466.16, 1], [440, 1], [392, 1], [369.99, 2], [392, 1], [440, 1], [587.33, 2], [523.25, 1], [466.16, 1], [440, 1], [392, 1], [369.99, 1], [293.66, 1]];
      if (!W.mel) { W.mel = []; var pos = 0; MEL.forEach(function (n) { W.mel[pos] = n; pos += n[1]; }); W.mlen = pos; }
      function noise(t, dur, f, vol, type) { var s = c.createBufferSource(), fl = c.createBiquadFilter(), gg = c.createGain(); s.buffer = self.noiseBuf; fl.type = type || 'highpass'; fl.frequency.value = f; gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(gg); gg.connect(out); s.start(t, Math.random() * 0.5, dur + 0.02); }
      function tone(t, f, f2, dur, type, vol, lp, vib) { var o = c.createOscillator(), gg = c.createGain(), fl = c.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
        fl.type = 'lowpass'; fl.frequency.value = lp || 4000; gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(vol, t + (vib ? 0.03 : 0.008)); gg.gain.setValueAtTime(vol, t + Math.max(0.04, dur - 0.06)); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        if (vib) { var lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = 5.5; lg.gain.value = f * 0.012; lf.connect(lg); lg.connect(o.frequency); lf.start(t); lf.stop(t + dur + 0.05); }
        o.connect(fl); fl.connect(gg); gg.connect(out); o.start(t); o.stop(t + dur + 0.05); }
      while (W.next < now + 0.35 && this.noiseBuf) {
        var t = W.next, st = W.step, e8 = st % 8, h = PAT[e8];
        if (h === 1) { tone(t, 150, 52, 0.22, 'sine', 0.95, 600); noise(t, 0.04, 400, 0.25, 'lowpass'); }                   // dum
        else if (h === 2) { tone(t, 420, 300, 0.07, 'triangle', 0.35, 3000); noise(t, 0.07, 2500, 0.32); }                  // tak
        noise(t + E * 0.5, 0.03, 6500, 0.09);                                                                                // riq jingle
        if (e8 === 3 || e8 === 7) noise(t, 0.09, 1500, 0.22, 'bandpass');                                                    // hand-clap
        var mp = st % W.mlen, nt = W.mel[mp];
        if (nt) { tone(t, nt[0], 0, nt[1] * E * 0.96, 'sawtooth', 0.2, 2600, true); tone(t, nt[0] * 2, 0, nt[1] * E * 0.9, 'square', 0.05, 3200, true); }
        if (e8 === 0 && Math.floor(st / 8) % 4 === 3) { for (var zi = 0; zi < 6; zi++) tone(t + zi * 0.07, 1500 + (zi % 2) * 300, 2100, 0.1, 'sine', 0.06, 4500, true); }   // zaghrouta trill
        W.next += E; W.step++;
      }
    },
    /* a continuous siren for a moving ambulance (hi-lo two-tone) or police car (rising and falling wail); volume follows how close it is */
    sirenLoop: function (kind, k, t) {
      var c = this.ctx; if (!c) return;
      var S = this._sir;
      if (!kind || this.muted) {
        if (S && S.g.gain.value > 0.0005) S.g.gain.setTargetAtTime(0, c.currentTime, 0.12);
        else if (S) { try { S.o.stop(); S.o2.stop(); } catch (e) {} this._sir = null; }
        return;
      }
      if (!S) {
        var o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
        o.type = 'square'; o2.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 1600; g.gain.value = 0;
        var mix = c.createGain(); mix.gain.value = 0.5; o2.connect(mix); o.connect(f); mix.connect(f); f.connect(g); g.connect(this.master); o.start(); o2.start();
        S = this._sir = { o: o, o2: o2, g: g, f: f };
      }
      var fq = kind === 'ambu' ? (Math.floor(t / 0.42) % 2 ? 770 : 960) : 620 + 640 * (0.5 - 0.5 * Math.cos(t * 2 * Math.PI / 2.4));
      S.o.frequency.setTargetAtTime(fq, c.currentTime, kind === 'ambu' ? 0.01 : 0.05); S.o2.frequency.setTargetAtTime(fq * 2, c.currentTime, kind === 'ambu' ? 0.01 : 0.05);
      S.f.frequency.setTargetAtTime(900 + k * 2600, c.currentTime, 0.1);
      S.g.gain.setTargetAtTime(0.012 + k * k * 0.075, c.currentTime, 0.08);
    },
    /* distant sirens as a street event comes into view (soft, lowpassed so they sit behind the music) */
    siren: function (kind) {
      var f = { filter: 'lowpass', ff: 1800, attack: 0.05 };
      function o(x) { var r = {}; for (var k in f) r[k] = f[k]; for (k in x) r[k] = x[k]; return r; }
      if (kind === 'ambulance') for (var i = 0; i < 8; i++) this.tone(i % 2 ? 770 : 960, 0.34, o({ type: 'square', vol: 0.05, delay: i * 0.36 }));
      else if (kind === 'police') for (var j = 0; j < 3; j++) { this.tone(620, 0.5, o({ to: 1250, type: 'sawtooth', vol: 0.045, delay: j * 1.0 })); this.tone(1250, 0.5, o({ to: 620, type: 'sawtooth', vol: 0.045, delay: j * 1.0 + 0.5 })); }
      else if (kind === 'fire') for (var k = 0; k < 2; k++) { this.tone(380, 1.0, o({ to: 880, type: 'sawtooth', vol: 0.05, delay: k * 1.8 })); this.tone(880, 0.8, o({ to: 380, type: 'sawtooth', vol: 0.05, delay: k * 1.8 + 1.0 })); }
      else { this.tone(392, 0.22, o({ type: 'square', vol: 0.05 })); this.tone(392, 0.4, o({ type: 'square', vol: 0.05, delay: 0.3 })); }   // car horn
    },
    /* ---------- every cat has its OWN real recorded voice (separate small mp3s, played at normal speed: no pitch shifting) ---------- */
    CAT_FILES: { tabby: 'milo', smoky: 'bella', midnight: 'shadow', ginger: 'simba', snowy: 'snowball', ninja: 'kuro' },
    catId: 'tabby', cats: {}, _catRaw: {}, _catBusy: {},
    loadCats: function (dir) {
      var self = this;
      Object.keys(this.CAT_FILES).forEach(function (id) {
        try { fetch(dir + '/cat-' + self.CAT_FILES[id] + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { self._catRaw[id] = b; self._decodeCat(id); }).catch(function () {}); } catch (e) {}
      });
    },
    _decodeCat: function (id) {
      var self = this, c = this.ctx, raw = this._catRaw[id];
      if (!c || !raw || this.cats[id] || this._catBusy[id]) return;
      this._catBusy[id] = true;
      var ok = function (buf) { self.cats[id] = buf; self._catBusy[id] = false; }, bad = function () { self._catBusy[id] = false; };
      try { var pr = c.decodeAudioData(raw.slice(0), ok, bad); if (pr && pr.catch) pr.catch(bad); } catch (e) { bad(); }
    },
    catBuf: function (id) { if (!this.cats[id]) this._decodeCat(id); return this.cats[id] || null; },
    /* ---------- recorded hero voice lines (real mp3s, so they play on iPhone too, where Web Speech is unreliable) ---------- */
    VOICE_CLIPS: (function () {
      var L = []; ['kid', 'aria', 'leo', 'maya', 'nova', 'dash'].forEach(function (h) {
        for (var n = 0; n < 12; n++) if (h !== 'kid' || n !== 2) L.push(h + '_' + n);      // the kid's third line is the one with the cat's name
        ['rescue', 'pain', 'stumble', 'saved', 'hush', 'sorry'].concat(['rain', 'night', 'wed', 'near', 'dogs', 'magnet', 'hover', 'coins', 'record', 'khan', 'nile', 'luxor', 'alex', 'again', 'train', 'suq', 'canal', 'fields', 'stad', 'airport', 'giza', 'qait', 'kulthum', 'aswan'].map(function (e) { return 'ev' + e; })).forEach(function (w) { L.push(w + '_' + h + '_ar'); });
      });
      return L.concat(['tabby', 'smoky', 'midnight', 'ginger', 'snowy', 'ninja'].map(function (c) { return 'kid_c_' + c; }));
    })(),
    /* the people of the street: heard only beside their owner, softer than the hero and never over him */
    STREET_CLIPS: ['mother', 'boy_yes', 'boy_play', 'man_rain', 'man_dogs', 'ramses', 'lady_rain'],
    vclips: {}, _vRaw: {}, _vBusy: {},
    /* step 0: the few lines he may say on the first screens; 1: everything he and the street can say in a run; 2: the other heroes. A weak connection used to spend its first minute on voices nobody was about to hear */
    _vAsk: {}, _vStep: -1, _vQ: [], _vN: 0,
    /* English players hear the same characters speaking English (sfx/en/, same names). The street and the cry of pain are the same for everybody */
    _en: false, _vGen: 0,
    voiceLang: function (en) {
      window.__enVoices = en; if (en === this._en) return; this._en = en;
      this._vGen++; this.voiceStop(); this.vclips = {}; this._vRaw = {}; this._vBusy = {}; this._vAsk = {}; this._vQ = [];
      if (this._vDir) this.loadVoices(this._vDir, 0);
    },
    loadVoices: function (dir, step) {
      var self = this, h = this._vHero; this._vDir = dir; this._vStep = Math.max(this._vStep, step);
      this.VOICE_CLIPS.concat(this.STREET_CLIPS.map(function (k) { return 'st_' + k; })).forEach(function (k) {
        if (self._vAsk[k]) return; var st = k.indexOf('st_') === 0, own = k.indexOf(h + '_') === 0 || k.indexOf('_' + h + '_') > 0;
        if (self._vStep < 2 && !(own && (self._vStep > 0 || k.indexOf('ev') !== 0)) && !(st && self._vStep > 0)) return;
        self._vAsk[k] = 1; self._vQ[own ? 'unshift' : 'push'](k);
      });
      while (this._vN < 6 && this._vQ.length) this._vNext();
    },
    _vNext: function () {
      var self = this, k = this._vQ.shift(); if (!k) return; this._vN++;
      var gen = this._vGen, sub = this._en && k.indexOf('st_') !== 0 && k.indexOf('pain_') !== 0 ? '/en' : '';
      function end() { self._vN--; self._vNext(); }
      try { fetch(this._vDir + sub + '/voice-' + k + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { if (gen !== self._vGen) return; self._vRaw[k] = b; if (self._vWant(k)) self.voiceBuf(k); }).catch(function () { if (gen === self._vGen) self._vAsk[k] = 0; }).then(end); } catch (e) { this._vN--; }
    },
    /* only the lines of the hero who is running (and, once a run starts, the street) are kept unpacked in memory; another hero's are unpacked when he is tried on */
    _vHero: 'kid', _vStreet: false,
    _vWant: function (k) { return k.indexOf('st_') === 0 ? this._vStreet : k.indexOf(this._vHero + '_') === 0 || k.indexOf('_' + this._vHero + '_') > 0; },
    voicesFor: function (hero, street) {
      if (hero && hero !== this._vHero) { this._vHero = hero; if (this._vDir) this.loadVoices(this._vDir, 0); } if (street) this._vStreet = true;
      for (var o in this.vclips) if (!this._vWant(o)) delete this.vclips[o];
      for (var k in this._vRaw) if (this._vWant(k)) this.voiceBuf(k);
    },
    voiceBuf: function (k) {
      var self = this, c = this.ctx, raw = this._vRaw[k];
      if (this.vclips[k]) return this.vclips[k];
      if (c && raw && !this._vBusy[k]) {
        this._vBusy[k] = true;
        var gen = this._vGen, ok = function (buf) { if (gen !== self._vGen) return; self.vclips[k] = buf; self._vBusy[k] = false; }, bad = function () { self._vBusy[k] = false; };
        try { var pr = c.decodeAudioData(raw.slice(0), ok, bad); if (pr && pr.catch) pr.catch(bad); } catch (e) { bad(); }
      }
      return null;
    },
    /* plays a recorded line; returns its length in seconds, or 0 when it is not available (then Web Speech is the fallback) */
    playVoice: function (k, rate) {
      this.init(); this.resume();
      var buf = this.voiceBuf(k), c = this.ctx;
      if (!buf || !c) return 0;
      if (this._vSrc) { try { this._vSrc.stop(); } catch (e) {} }
      this.streetStop(); this._vEnd = c.currentTime + buf.duration / (rate || 1);
      var src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; src.playbackRate.value = rate || 1; g.gain.value = 2.0;                    // speech sits clearly above the music
      src.connect(g); g.connect(this.master); src.start(c.currentTime + 0.01); this._vSrc = src;
      return buf.duration / (rate || 1);
    },
    voiceStop: function () { if (this._vSrc) { try { this._vSrc.stop(); } catch (e) {} this._vSrc = null; } },
    /* true while anybody (hero, street, stadium) is speaking */
    talking: function () { var c = this.ctx, t = c ? c.currentTime : 0; return !!c && (t < (this._vEnd || 0) || t < (this._stEnd || 0) || !!(this._chant && t < this._chEnd)); },
    /* somebody in the street: pan = which side, near = 0..1. Returns the length, or 0 when it cannot be heard now (the hero or the stadium is speaking) */
    street: function (k, pan, near) {
      var c = this.ctx; if (!c || this.muted || c.state !== 'running') return 0;
      var t = c.currentTime; if (t < (this._vEnd || 0) + 0.5 || t < (this._stEnd || 0) + 0.12 || (this._chant && t < this._chEnd)) return 0;
      var buf = this.voiceBuf('st_' + k); if (!buf) return 0;
      var src = c.createBufferSource(), g = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : null, v = 2;
      src.buffer = buf; g.gain.setValueAtTime(v * (0.55 + 0.45 * near), t); g.gain.linearRampToValueAtTime(v, t + Math.min(1, buf.duration * 0.7));     // he swells a little as we come up to him
      src.connect(g); if (pn) { pn.pan.value = Math.max(-0.7, Math.min(0.7, pan)); g.connect(pn); pn.connect(this.master); } else g.connect(this.master);
      src.start(t + 0.01); this._st = { s: src, g: g }; this._stEnd = t + buf.duration; return buf.duration;
    },
    streetStop: function () {
      var S = this._st, c = this.ctx; if (!S || !c) return; this._st = null; var t = c.currentTime; if (t >= this._stEnd) return;
      try { S.g.gain.cancelScheduledValues(t); S.g.gain.setTargetAtTime(0, t, 0.04); S.s.stop(t + 0.2); } catch (e) {} this._stEnd = t;
    },
    catVoice: function (id, big) {
      this.init(); this.resume();
      var buf = this.catBuf(id), c = this.ctx;
      if (!buf) { if (this.has()) { if (!this.muted) this.play('meowA', { vol: 0.9 }); } return; }
      if (this.muted || !c) return;
      if (this._catSrc) { try { this._catSrc.stop(); } catch (e) {} }               // a new tap cuts the previous meow instead of stacking
      var src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; src.playbackRate.value = 1;                                // natural speed and pitch
      g.gain.value = big ? 1.0 : 0.85; src.connect(g); g.connect(this.master);
      src.start(c.currentTime + 0.005); this._catSrc = src;
    },
    /* ---------- signature sound effect per hero (the Arabic catchphrase itself comes from Voice) ---------- */
    runnerVoice: function (id) {
      this.init(); this.resume();
      if (this.muted || !this.ctx) return;
      if (this._catSrc) { try { this._catSrc.stop(); } catch (e) {} }
      var fx = this['fx_' + id]; if (fx) fx.call(this);
    },
    fx_kid: function () {                     // two-note street whistle ("wheet-whee-oo")
      this.tone(1500, 0.16, { to: 2600, type: 'sine', vol: 0.2, attack: 0.02 });
      this.tone(2400, 0.34, { to: 1700, type: 'sine', vol: 0.2, delay: 0.19, vib: 9 });
      this.noise(0.4, { f0: 2400, f1: 2000, q: 6, vol: 0.04 });
    },
    fx_aria: function () {                    // pop sparkle: bright major arpeggio with a shimmer on top
      var n = [784, 988, 1175, 1568];
      for (var i = 0; i < n.length; i++) this.tone(n[i], 0.25, { type: 'triangle', vol: 0.12, delay: i * 0.06 });
      this.tone(3136, 0.5, { type: 'sine', vol: 0.06, delay: 0.24, vib: 8 });
    },
    fx_nova: function () {                    // cosmic power-up: rising sweep with a sparkly tail
      this.tone(220, 0.6, { to: 1760, type: 'sawtooth', vol: 0.06, filter: 'lowpass', ff: 2400 });
      this.tone(440, 0.6, { to: 2637, type: 'sine', vol: 0.1, delay: 0.05 });
      for (var i = 0; i < 4; i++) this.tone(2093 + i * 300, 0.18, { type: 'sine', vol: 0.05, delay: 0.45 + i * 0.07 });
    },
    fx_leo: function () {                     // Finn: rope whoosh, a wooden knock and a short adventure horn
      this.noise(0.35, { type: 'bandpass', f0: 500, f1: 1800, q: 1.2, vol: 0.22 });
      this.tone(180, 0.09, { to: 110, type: 'triangle', vol: 0.35, attack: 0.003, delay: 0.32 });
      this.tone(392, 0.16, { type: 'sawtooth', vol: 0.05, delay: 0.42, filter: 'lowpass', ff: 1500 }); this.tone(523, 0.3, { type: 'sawtooth', vol: 0.05, delay: 0.58, filter: 'lowpass', ff: 1500 });
    },

    fx_maya: function () {                    // ninja: two fast sword swishes and a soft gong
      this.noise(0.14, { type: 'highpass', f0: 1800, f1: 5000, q: 0.8, vol: 0.25 });
      this.noise(0.14, { type: 'highpass', f0: 2200, f1: 6000, q: 0.8, vol: 0.22, delay: 0.17 });
      this.tone(196, 0.9, { type: 'sine', vol: 0.12, delay: 0.32 }); this.tone(392, 0.6, { type: 'sine', vol: 0.05, delay: 0.32 });
    },

    fx_dash: function () {                    // heroic brass fanfare: ta-ta-taaa on a filtered sawtooth chord
      var self = this, notes = [[392, 0, 0.13], [392, 0.15, 0.13], [523, 0.3, 0.55]];
      notes.forEach(function (n) {
        [1, 1.26, 1.5].forEach(function (m) {
          self.tone(n[0] * m, n[2], { type: 'sawtooth', vol: 0.07, delay: n[1], filter: 'lowpass', ff: 2200, attack: 0.03 });
        });
      });
      this.tone(131, 0.7, { type: 'triangle', vol: 0.18, delay: 0.3 });
    },
    /* real dog barks: an aggressive double bark ("woof-woof!"), optionally with a growl under it */
    bark: function (growl) {
      if (!this.has()) { this._decode(); return; }          // the real recording or nothing: never a computer-made bark
      if (this.muted) return;
      var r = 0.94 + Math.random() * 0.1;
      this.play('bark1', { vol: 1.0, rate: r });
      this.play('bark2', { vol: 0.95, rate: r * 0.97, delay: 0.24 });
      if (growl) this.play('growl', { vol: 0.75, rate: 0.95, delay: 0.05 });
    },
    barkOne: function () {
      if (!this.has()) { this._decode(); return; }          // the real recording or nothing: never a computer-made bark
      if (this.muted) return;
      this.play(Math.random() < 0.5 ? 'bark1' : 'bark2', { vol: 0.85, rate: 0.92 + Math.random() * 0.14 });
    },
    growl: function () { if (this.has() && !this.muted) this.play('growl', { vol: 0.8, rate: 0.95 }); },

    crash: function () {
      if (this.mv('crash')) return;
      this.noise(0.5, { type: 'lowpass', f0: 900, f1: 90, q: 0.8, vol: 0.7, attack: 0.005 });
      this.tone(130, 0.4, { to: 38, vol: 0.55, attack: 0.005 });
    },
    thunder: function () {                                                   // crack + long rolling rumble
      this.noise(0.14, { type: 'highpass', f0: 2000, f1: 900, vol: 0.32, attack: 0.004 });
      this.noise(3.0, { type: 'lowpass', f0: 560, f1: 70, q: 0.7, vol: 1.0, attack: 0.12 });
      this.noise(1.8, { type: 'lowpass', f0: 280, f1: 50, q: 0.7, vol: 0.8, attack: 0.3, delay: 0.55 });
      this.tone(64, 2.4, { to: 30, vol: 0.55, attack: 0.1 });
    },
    motoLoop: function (k, pan, rate) {      // the delivery bike's engine: swells as it comes, on its own side, and drops in pitch once it has gone by
      var c = this.ctx; if (!c || !this.noiseBuf) return;
      var M = this._moto, on = k > 0.01 && !this.muted;
      if (!M) {
        if (!on) return;
        var g = c.createGain(), puff = c.createGain(), lp = c.createBiquadFilter(), a = c.createOscillator(), b = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : null;
        g.gain.value = 0; puff.gain.value = 0.62; lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 1.2; a.type = 'sawtooth'; b.type = 'square'; l.type = 'sine'; lg.gain.value = 0.38; n.buffer = this.noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.8; ng.gain.value = 0.5;
        a.connect(lp); b.connect(lp); lp.connect(puff); n.connect(nf); nf.connect(ng); ng.connect(puff); l.connect(lg); lg.connect(puff.gain); puff.connect(g); if (pn) { g.connect(pn); pn.connect(this.master); } else g.connect(this.master);
        M = this._moto = { g: g, a: a, b: b, l: l, n: n, pn: pn, out: pn || g, off: 0 }; [a, b, l].forEach(function (o) { o.frequency.value = 100; o.start(); }); n.start();
      }
      var t = c.currentTime;
      if (on) { M.off = 0; M.g.gain.setTargetAtTime(Math.min(1, k) * 0.5, t, 0.05); M.a.frequency.setTargetAtTime(118 * rate, t, 0.04); M.b.frequency.setTargetAtTime(59 * rate, t, 0.04); M.l.frequency.setTargetAtTime(29.5 * rate, t, 0.04); if (M.pn) M.pn.pan.setTargetAtTime(pan, t, 0.05); return; }
      if (!M.off) { M.off = t; M.g.gain.setTargetAtTime(0, t, 0.08); }
      else if (t - M.off > 0.8) { [M.a, M.b, M.l, M.n].forEach(function (o) { try { o.stop(); o.disconnect(); } catch (e) {} }); try { M.out.disconnect(); } catch (e) {} this._moto = null; }
    },
    rainSet: function (k) {                                                  // steady rain hiss, follows the storm intensity
      var c = this.ctx; if (!c || !this.noiseBuf) return;
      if (!this._rain) {
        if (k <= 0.01) return;
        var src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        src.buffer = this.noiseBuf; src.loop = true; f.type = 'highpass'; f.frequency.value = 2400; g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(this.master); src.start(); this._rain = { g: g };
      }
      this._rain.g.gain.setTargetAtTime(this.muted ? 0 : k * 0.09, c.currentTime, 0.4);
    },
    shieldBreak: function () {
      this.noise(0.3, { type: 'highpass', f0: 2500, f1: 6000, vol: 0.25, attack: 0.005 });
      this.tone(900, 0.25, { to: 200, type: 'triangle', vol: 0.25 });
    },
    shock: function () {
      this.tone(160, 0.5, { to: 700, type: 'sawtooth', vol: 0.2, filter: 'lowpass', ff: 2000 });
      this.noise(0.5, { f0: 300, f1: 3000, vol: 0.25 });
    },
    click: function () { if (this.mv('click')) return; this.tone(660, 0.07, { type: 'triangle', vol: 0.18 }); },
    fanfare: function () {                 // missions complete: bright rising arpeggio + sparkle
      if (this.mv('record')) return;
      var n = [523, 659, 784, 1047, 1319];
      for (var i = 0; i < n.length; i++) this.tone(n[i], 0.28, { type: 'triangle', vol: 0.22, delay: i * 0.09 });
      this.tone(1568, 0.7, { type: 'sine', vol: 0.18, delay: 0.5 }); this.tone(2093, 0.8, { type: 'sine', vol: 0.12, delay: 0.62 });
    },
    buy: function () { if (this.mv('buy')) return; this.tone(880, 0.09, { type: 'triangle', vol: 0.2 }); this.tone(1320, 0.16, { type: 'triangle', vol: 0.2, delay: 0.08 }); },
    deny: function () { this.tone(180, 0.18, { type: 'square', vol: 0.12, to: 120 }); },
    gameover: function () {
      var n = [392, 330, 262, 196];
      for (var i = 0; i < n.length; i++) this.tone(n[i], 0.3, { type: 'triangle', vol: 0.22, delay: i * 0.16 });
    }
  };

  /* ---------- background chiptune loop (scheduled ahead with a look-ahead timer) ---------- */
  var BPM = 138, STEP = 60 / BPM / 4;                     // 16th-note length
  var _ = null;
  // 4 bars x 16 steps; numbers are semitones above C5
  var LEAD_A = [12,_,_,7, _,_,9,_, 7,_,4,_, 7,_,_,_,   9,_,_,4, _,_,7,_, 4,_,2,_, 4,_,_,_,
                5,_,_,9, _,_,12,_, 9,_,7,_, 5,_,7,_,   7,_,11,_, 14,_,_,12, 11,_,7,_, 2,_,4,_];
  var LEAD_B = [12,_,14,_, 16,_,12,_, 14,_,_,12, 9,_,7,_,   9,_,12,_, 16,_,_,14, 12,_,9,_, 7,_,_,_,
                5,_,9,_, 12,_,_,14, 12,_,9,_, 7,_,5,_,   7,_,_,11, _,_,14,_, 12,_,_,_, _,_,_,_];
  var ROOTS = [130.81, 110.0, 87.31, 98.0];                // C3 A2 F2 G2
  var CHORD = [[0, 4, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7]];
  /* marimba + hand-percussion chase groove played from recorded samples (VCSL, CC0) */
  var MBPM = 128, MSTEP = 60 / MBPM / 4;
  var MBASES = [55, 65, 72, 79, 89, 96];
  // 4 bars: C - Am - F - G ; bass roots (MIDI) and chord tones for the arpeggio
  var MROOT = [48, 45, 41, 43];
  var MCHORD = [[60, 64, 67, 72], [57, 60, 64, 69], [57, 60, 65, 69], [59, 62, 67, 71]];
  var ARP = [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2];
  // percussion grids (16ths): x = hit
  var P_KICK  = 'x.....x...x.....';
  var P_BONGH = '..x...x.....x.x.';
  var P_BONGL = '...x.....x.x....';
  var P_BONGM = '.x.......x......';
  var P_TAMB  = '....x.......x...';
  var P_WOOD  = '..............x.';
  function hit(p, b) { return p.charCodeAt(b) === 120; }
  var Music = {
    on: false, muted: false, gain: null, step: 0, nextT: 0, timer: null, mode: 'run',
    vol: function () { return (Sfx.has() ? 0.2 : 0.24) * (this.mode === 'menu' ? 0.8 : 1); },   // the opening and the menu play the very same tune as the run, a little quieter
    _ensure: function () {
      var c = Sfx.ctx; if (!c) return null;
      if (!this.gain) { this.gain = c.createGain(); this.gain.gain.value = 0; this.gain.connect(Sfx.mbus); }
      return c;
    },
    setMuted: function (m) { this.muted = m; if (this.gain && Sfx.ctx) this.gain.gain.setTargetAtTime(m || !this.on ? 0 : this.vol(), Sfx.ctx.currentTime, 0.08); },
    start: function (mode) {
      var c = this._ensure(); if (!c) return;
      mode = mode || 'run';
      if (!Sfx.has()) Sfx._decode();
      if (this.on) { if (this.mode !== mode) { this.mode = mode; this.gain.gain.cancelScheduledValues(c.currentTime); this.gain.gain.setTargetAtTime(this.muted ? 0 : this.vol(), c.currentTime, 0.4); } return; }
      this.mode = mode;
      this.on = true; this.step = 0; this.nextT = c.currentTime + 0.06;
      this.gain.gain.cancelScheduledValues(c.currentTime);
      this.gain.gain.setTargetAtTime(this.muted ? 0 : this.vol(), c.currentTime, 0.05);
      var self = this; clearInterval(this.timer);
      this.timer = setInterval(function () { self._pump(); }, 25); this._pump();
    },
    stop: function (fade) {
      if (!this.on) return; this.on = false; clearInterval(this.timer); this.timer = null;
      if (this.gain && Sfx.ctx) { this.gain.gain.cancelScheduledValues(Sfx.ctx.currentTime); this.gain.gain.setTargetAtTime(0, Sfx.ctx.currentTime, fade ? 0.25 : 0.03); }
    },
    _pump: function () {
      var c = Sfx.ctx; if (!c || !this.on) return;
      if (this.nextT < c.currentTime - 0.2) this.nextT = c.currentTime + 0.02;   // fell behind (tab was throttled)
      var real = Sfx.has();
      if (!real && !Sfx.packFail) { this.step = 0; this.nextT = c.currentTime + 0.06; return; }   // wait for the recorded instruments instead of starting with buzzy computer tones
      var ahead = c.currentTime + (document.getElementById('splash') ? 3 : global.__gameBusy ? 0.7 : 0.15);              // while the game is still building behind the loading scene, queue further ahead so the tune never stutters
      while (this.nextT < ahead) {
        if (real) this._mar(this.step, this.nextT); else this._note(this.step, this.nextT);
        this.step = (this.step + 1) % 128; this.nextT += real ? MSTEP : STEP;
      }
    },
    _osc: function (type, f, t, d, vol, slide) {
      var c = Sfx.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(this.gain); o.start(t); o.stop(t + d + 0.02);
    },
    _noise: function (t, d, vol, type, f) {
      var c = Sfx.ctx, src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      src.buffer = Sfx.noiseBuf; fl.type = type; fl.frequency.value = f;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      src.connect(fl); fl.connect(g); g.connect(this.gain); src.start(t, Math.random() * 0.5); src.stop(t + d + 0.02);
    },
    _marNote: function (midi, t, vol, len) {
      var best = MBASES[0];
      for (var i = 1; i < MBASES.length; i++) if (Math.abs(MBASES[i] - midi) < Math.abs(best - midi)) best = MBASES[i];
      Sfx.play('mar' + best, { at: t, rate: Math.pow(2, (midi - best) / 12), vol: vol, dest: this.gain, len: len });
    },
    _mar: function (st, t) {
      var s = st % 64, bar = (s / 16) | 0, b = s % 16, pass = (st / 64) | 0, g = this.gain, sw = (b % 2) ? MSTEP * 0.12 : 0;
      var tt = t + sw;                                          // a touch of swing on the off 16ths
      // percussion
      if ((hit(P_KICK, b) || (pass % 2 && b === 14 && bar === 3))) Sfx.play('kick', { at: t, vol: 0.95, dest: g });
      if (hit(P_BONGH, b)) Sfx.play('bongoH', { at: tt, vol: 0.5, dest: g, rate: 1.02 });
      if (hit(P_BONGL, b)) Sfx.play('bongoL', { at: tt, vol: 0.55, dest: g });
      if (hit(P_BONGM, b)) Sfx.play('bongoM', { at: tt, vol: 0.45, dest: g });
      if (hit(P_TAMB, b)) Sfx.play('tamb', { at: t, vol: 0.42, dest: g });
      if (hit(P_WOOD, b) && bar % 2) Sfx.play('wood', { at: t, vol: 0.38, dest: g });
      Sfx.play(b % 2 ? 'shakeU' : 'shakeD', { at: tt, vol: b % 4 === 2 ? 0.34 : 0.2, dest: g });
      // bass marimba: root on 1, octave bounce on the off-beats
      var r = MROOT[bar];
      if (b === 0 || b === 10) this._marNote(r, t, 0.95, 0.9);
      else if (b === 3 || b === 6 || b === 14) this._marNote(r + 12, tt, 0.6, 0.5);
      // rolling 16th arpeggio (soft)
      this._marNote(MCHORD[bar][ARP[b]], tt, (b % 4 === 0 ? 0.32 : 0.2), 0.35);
      // lead hook (second pass of every 8 bars plays the answer phrase)
      var L = pass % 2 ? LEAD_B : LEAD_A, n = L[s];
      if (n !== null && n !== undefined) this._marNote(72 + n, tt, 0.72, 0.8);
    },
    _note: function (st, t) {
      var s = st % 64, bar = (s / 16) | 0, b = s % 16, pass = (st / 64) | 0;
      // drums: four-on-the-floor kick, snare on 2 & 4, off-beat hats
      if (b % 4 === 0) this._osc('sine', 150, t, 0.16, 0.9, 42);
      if (b === 4 || b === 12) { this._noise(t, 0.14, 0.42, 'bandpass', 1800); this._osc('triangle', 220, t, 0.07, 0.25, 140); }
      if (b % 4 === 2) this._noise(t, 0.05, 0.22, 'highpass', 7000);
      else if (b % 2 === 1) this._noise(t, 0.025, 0.08, 'highpass', 8000);
      // bass: bouncing root / octave on 8ths
      if (b % 2 === 0) { var r = ROOTS[bar] * ((b % 4 === 2) ? 2 : 1); this._osc('square', r, t, STEP * 1.6, 0.16); this._osc('triangle', r, t, STEP * 1.8, 0.32); }
      // chord stabs on the off-beats
      if (b % 4 === 2 && pass % 2 === 1) CHORD[bar].forEach(function (iv) { this._osc('triangle', ROOTS[bar] * 2 * Math.pow(2, iv / 12), t, STEP * 1.2, 0.06); }, this);
      // lead melody (pulse wave), alternating between two variations
      var L = pass % 2 ? LEAD_B : LEAD_A, n = L[s];
      if (n !== null) {
        var len = 1; while (len < 4 && L[s + len] === null && (s + len) % 16 !== 0) len++;
        var f = 523.25 * Math.pow(2, n / 12);
        this._osc('square', f, t, STEP * len * 0.92, 0.075);
        this._osc('triangle', f * 2, t, STEP * len * 0.6, 0.03);
      }
    }
  };

  /* ---------- Arabic catchphrases: Web Speech API (ar-EG, then ar-SA, then any Arabic voice), gender-matched,
     with music ducking while the hero talks. {cat} becomes the equipped cat's Arabic name. ---------- */
  var Voice = {
    LINES: {
      kid:  ['يلا بينا نطير!', 'مش هتقدروا تمسكوني!', 'إمسك كويس يا {cat}!', 'أنا ملك الشوارع!', 'إيه الجمال ده!', 'يلا نجري أسرع!',
        'حاسب، الطريق زحمة!', 'ياااه، كانت هتعدّي على شعرة!', 'هو الشارع ده مالوش آخر؟', 'الكلاب دي مابتتعبش ولا إيه؟', 'استحملي معايا، قربنا!', 'أنا جعان… بعد الجري ده عايز كشري!'],
      aria: ['عاش يا بطل!', 'السرعة دي لعبتي!', 'يلا نجمع دهب!', 'الشارع ده بتاعي!', 'ولا يهمني!', 'يلا ورايا!',
        'حاسبي، الطريق زحمة!', 'ياااه، كانت هتعدّي على شعرة!', 'هو الشارع ده مالوش آخر؟', 'الكلاب دي مابتتعبش ولا إيه؟', 'استحملي معايا، قربنا!', 'أنا جعانة… بعد الجري ده عايزة كشري!'],
      leo:  ['المغامرة لسه بتبدأ!', 'طريقنا سالك!', 'هنهرب منهم بسهولة!', 'أنا عارف الطريق!', 'خطوة كمان ونوصل!', 'يا سلام على المغامرات!',
        'حاسب، الطريق زحمة!', 'ياااه، كانت هتعدّي على شعرة!', 'هو الشارع ده مالوش آخر؟', 'الكلاب دي مابتتعبش ولا إيه؟', 'استحملي معايا، قربنا!', 'أنا جعان… بعد الجري ده عايز كشري!'],
      maya: ['أسرع من البرق!', 'محدش يقدر يوقفني!', 'حركة نينجا!', 'خفيفة زي الريشة!', 'مش هتلحقوني!', 'نطة واحدة وخلاص!',
        'حاسبي، الطريق زحمة!', 'ياااه، كانت هتعدّي على شعرة!', 'هو الشارع ده مالوش آخر؟', 'الكلاب دي مابتتعبش ولا إيه؟', 'استحملي معايا، قربنا!', 'أنا جعانة… بعد الجري ده عايزة كشري!'],
      nova: ['طاقة كاملة للانطلاق!', 'إحنا قد التحدي!', 'محدش يلحقنا!', 'طيران يا جماعة!', 'النجوم مستنيانا!', 'ولا حاجة توقفنا!',
        'حاسبي، الطريق زحمة!', 'ياااه، كانت هتعدّي على شعرة!', 'هو الشارع ده مالوش آخر؟', 'الكلاب دي مابتتعبش ولا إيه؟', 'استحملي معايا، قربنا!', 'أنا جعانة… بعد الجري ده عايزة كشري!'],
      dash: ['الأسطورة وصل!', 'مفيش مستحيل!', 'القوة والسرعة معانا!', 'أنا قدها وقدود!', 'سيبوا الطريق للأسطورة!', 'مفيش خوف!',
        'حاسب، الطريق زحمة!', 'ياااه، كانت هتعدّي على شعرة!', 'هو الشارع ده مالوش آخر؟', 'الكلاب دي مابتتعبش ولا إيه؟', 'استحملي معايا، قربنا!', 'أنا جعان… بعد الجري ده عايز كشري!']
    },
    FEMALE: /hoda|salma|laila|layla|zariyah|mariam|maryam|amina|fatima|sara|noura|nora|reem|amira|samantha|karen|moira|tessa|victoria|zira|aria|jenny|susan|serena|female|woman/i,
    MALE: /maged|majed|naayf|naif|tarik|tareq|hamed|shakir|omar|hamdan|fahed|daniel|alex|fred|david|mark|guy|tom|aaron|arthur|\bmale|\bman\b/i,
    _all: [],
    _voices: [], _last: {}, _unlocked: false, _duckUntil: 0,
    ok: function () { return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'; },
    init: function () {
      if (!this.ok() || this._inited) return; this._inited = true;
      var self = this, load = function () { try { self._all = speechSynthesis.getVoices(); self._voices = self._all.filter(function (v) { return /^ar/i.test(v.lang); }); } catch (e) {} };
      load(); try { speechSynthesis.addEventListener('voiceschanged', load); } catch (e) { speechSynthesis.onvoiceschanged = load; }
    },
    /* iOS only lets speech start from a tap: speak a silent blank on the first touch so later lines (every 60 s) can play */
    unlock: function () {
      if (this._unlocked || !this.ok()) return; this._unlocked = true; this.init();
    },
    pick: function (male, lang) {
      var en = lang === 'en', vs = en ? this._all.filter(function (v) { return /^en/i.test(v.lang); }) : this._voices; if (!vs.length) return null;
      var rank = en ? function (v) { return (/^en[-_]US/i.test(v.lang) ? 0 : /^en[-_]GB/i.test(v.lang) ? 1 : 2) + (v.localService ? 0 : 0.5); }
        : function (v) { return (/^ar[-_]EG/i.test(v.lang) ? 0 : /^ar[-_]SA/i.test(v.lang) ? 1 : 2) + (v.localService ? 0 : 0.5); };
      var g = vs.filter(function (v) { return male ? Voice.MALE.test(v.name) : Voice.FEMALE.test(v.name); });
      var list = (g.length ? g : vs).slice().sort(function (a, b) { return rank(a) - rank(b); });
      return { v: list[0], matched: g.length > 0 };
    },
    line: function (id, catName) {
      var L = (this.LINES[id] || this.LINES.kid).concat(['متخافيش، إحنا في أمان! يلا نجري!']), i;
      // shuffle bag: every line is used once before any repeats, and never the same line twice in a row
      this._bag = this._bag || {}; var bag = this._bag[id];
      if (!bag || !bag.length) { bag = this._bag[id] = []; for (var n = 0; n < L.length; n++) bag.push(n); for (n = bag.length - 1; n > 0; n--) { var r = (Math.random() * (n + 1)) | 0, tmp = bag[n]; bag[n] = bag[r]; bag[r] = tmp; } if (bag.length > 1 && bag[bag.length - 1] === this._last[id]) bag.unshift(bag.pop()); }
      i = bag.pop();
      this._last[id] = i; this.lastKey = i === L.length - 1 ? 'rescue_' + (this.LINES[id] ? id : 'kid') + '_ar' : (this.LINES[id] ? id : 'kid') + (L[i].indexOf('{cat}') >= 0 ? '_c_' + (this._catId || 'tabby') : '_' + i);
      return L[i].replace('{cat}', catName || '');
    },
    /* speaks the text (if sound is on) and returns how long the speech bubble should stay up, in seconds */
    RATE: { kid: 1.16, aria: 1.1, leo: 1.08, maya: 1.14, nova: 1.1, dash: 1.04 },   // a slight pitch-up for a bouncier cartoon feel   // clips play at their natural speed and pitch (no pitch shifting: it made the Arabic sound unnatural)
    say: function (text, male, muted, lang, key, hero, again) {
      var dur = Math.max(2, 0.75 + text.length * 0.075), self1 = this;
      if (key && !muted && !again && Sfx._vRaw[key] && !Sfx.vclips[key]) {                 // downloaded but still packed: a moment to unpack it, then the real recording speaks
        Sfx.init(); Sfx.voiceBuf(key); var n = 0; clearInterval(this._wait);
        this._wait = setInterval(function () { if (Sfx.vclips[key] || ++n > 12) { clearInterval(self1._wait); self1.say(text, male, Sfx.muted, lang, key, hero, true); } }, 40);
        return dur;
      }
      clearInterval(this._wait);
      if (key && !muted) {
        var len = Sfx.playVoice(key, this.RATE[hero] || 1);
        if (len) { this.stop(); this.duck(len + 0.2); return Math.max(2, len + 0.5); }
      }
      if (muted || !this.ok() || Sfx._en) return dur;                             // the written words are Arabic: an English player hears the recording or nothing
      this.init();
      try {
        speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text), p = this.pick(male, lang);
        u.lang = p ? p.v.lang : (lang === 'en' ? 'en-US' : 'ar-EG'); if (p) u.voice = p.v;
        u.rate = 1.05; u.volume = Math.min(1, Sfx.level);
        u.pitch = male ? (p && p.matched ? 1.0 : 0.8) : (p && p.matched ? 1.15 : 1.45);   // no voice of the right gender: shift the pitch instead
        var self = this; u.onend = u.onerror = function () { self.unduck(0.25); };
        this.duck(dur);
        speechSynthesis.speak(u);
      } catch (e) {}
      return dur;
    },
    /* lower the music smoothly while the hero speaks (at least 2 s), then bring it back */
    duck: function (sec, k) {
      var c = Sfx.ctx, g = Music.gain; if (!c || !g) return;
      var now = c.currentTime; this._duckUntil = now + Math.max(2, sec);
      g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(Music.muted || !Music.on ? 0 : Music.vol() * (k == null ? 0.28 : k), now, 0.12);
      var self = this; clearTimeout(this._dt); this._dt = setTimeout(function () { self.unduck(0); }, Math.max(2, sec) * 1000 + 50);
    },
    unduck: function (minLeft) {
      var c = Sfx.ctx, g = Music.gain; if (!c || !g) return;
      var now = c.currentTime;
      if (now < this._duckUntil - 0.05) { var self = this; clearTimeout(this._dt); this._dt = setTimeout(function () { self.unduck(0); }, (this._duckUntil - now) * 1000 + 30); return; }
      g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(Music.muted || !Music.on ? 0 : Music.vol(), now, 0.35);
    },
    stop: function () { if (this.ok()) try { speechSynthesis.cancel(); } catch (e) {} }
  };

  global.Sfx = Sfx;
  global.Music = Music;
  global.Voice = Voice;
})(window);
