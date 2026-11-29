/* シャボン玉ライド — soft generated sounds (WebAudio only) */
(function () {
  'use strict';
  const G = window.G, U = G.U;
  const A = (G.audio = { ok: false, last: {}, active: 0 });
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

  A.init = function () {
    if (A.ctx) { if (A.ctx.state !== 'running') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { A.ctx = new AC(); } catch (e) { return; }
    const ctx = A.ctx;
    A.master = ctx.createGain(); A.master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.25;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500; lp.Q.value = 0.4;
    A.master.connect(lp); lp.connect(comp); comp.connect(ctx.destination);
    // soft reverb
    A.verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * 0.6;
    }
    A.verb.buffer = ir;
    A.verbIn = ctx.createGain(); A.verbIn.gain.value = 0.35;
    A.verbIn.connect(A.verb); A.verb.connect(A.master);
    A.dry = ctx.createGain(); A.dry.gain.value = 1; A.dry.connect(A.master);
    // noise buffer
    const nl = ctx.sampleRate * 2;
    A.noise = ctx.createBuffer(1, nl, ctx.sampleRate);
    const nd = A.noise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < nl; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
      nd[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    }
    // continuous beds: wind & rain & ambient pad
    A.windG = loopNoise('bandpass', 500, 0.6, 0);
    A.rainG = loopNoise('lowpass', 2400, 0.3, 0, 300);
    A.pad();
    A.ok = true;
  };
  function loopNoise(type, f, q, g, hp) {
    const ctx = A.ctx;
    const src = ctx.createBufferSource(); src.buffer = A.noise; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const gn = ctx.createGain(); gn.gain.value = g;
    src.connect(fl);
    if (hp) { const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; fl.connect(h); h.connect(gn); } else fl.connect(gn);
    gn.connect(A.dry); gn.connect(A.verbIn);
    src.start();
    gn.filter = fl;
    return gn;
  }
  A.pad = function () {
    const ctx = A.ctx;
    A.padG = ctx.createGain(); A.padG.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    A.padG.connect(lp); lp.connect(A.verbIn); lp.connect(A.dry);
    A.padOsc = [];
    const notes = [48, 55, 59, 64];
    notes.forEach((n, i) => {
      const o = ctx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = mtof(n);
      o.detune.value = (i - 1.5) * 4;
      const g = ctx.createGain(); g.gain.value = 0.25;
      o.connect(g); g.connect(A.padG); o.start();
      A.padOsc.push(o);
    });
    A.padG.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 4);
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  A.update = function (dt) {
    if (!A.ok) return;
    A.windLvl = U.damp(A.windLvl || 0, A.windT || 0, 2.5, dt);
    A.windT = (A.windT || 0) * Math.exp(-dt * 2);
    A.acc = (A.acc || 0) + dt;
    if (A.acc < 0.1) return;   // audio params change slowly: 10 updates per second is plenty
    A.acc = 0;
    const ctx = A.ctx, now = ctx.currentTime;
    // the pad drifts between two gentle chords with the light
    const ci = G.phase > 0.5 ? 1 : 0;
    if (ci !== A.chordI) {
      A.chordI = ci;
      const chord = ci ? [45, 52, 57, 64] : [48, 55, 59, 64];
      A.padOsc.forEach((o, i) => { o.frequency.cancelScheduledValues(now); o.frequency.setTargetAtTime(mtof(chord[i]), now, 3); });
    }
    const base = 0.008 + Math.min(1, Math.hypot(G.wind.x, G.wind.y) / 60) * 0.012;
    const wg = base + A.windLvl * 0.07, wf = 380 + A.windLvl * 700, rg = (A.rainT || 0) * 0.05;
    if (Math.abs(wg - (A.lwg || 0)) > 0.001) { A.windG.gain.cancelScheduledValues(now); A.windG.gain.setTargetAtTime(wg, now, 0.15); A.lwg = wg; }
    if (Math.abs(wf - (A.lwf || 0)) > 8) { A.windG.filter.frequency.cancelScheduledValues(now); A.windG.filter.frequency.setTargetAtTime(wf, now, 0.2); A.lwf = wf; }
    if (Math.abs(rg - (A.lrg || 0)) > 0.001) { A.rainG.gain.cancelScheduledValues(now); A.rainG.gain.setTargetAtTime(rg, now, 0.6); A.lrg = rg; }
  };
  A.wind = function (v) { A.windT = Math.max(A.windT || 0, v); };
  A.rain = function (v) { A.rainT = v; };

  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function osc(type, f0, f1, t, dur, peak, att, verb, glideT) {
    const ctx = A.ctx;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + (glideT || dur));
    const g = ctx.createGain();
    env(g, t, att || 0.01, peak, dur);
    o.connect(g); g.connect(A.dry);
    if (verb) { const s = ctx.createGain(); s.gain.value = verb; g.connect(s); s.connect(A.verbIn); }
    o.start(t); o.stop(t + (att || 0.01) + dur + 0.05);
    A.active++; o.onended = () => { A.active--; };
    return o;
  }
  function noise(t, dur, peak, type, f, q, att, verb, f1) {
    const ctx = A.ctx;
    const s = ctx.createBufferSource(); s.buffer = A.noise;
    const fl = ctx.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.setValueAtTime(f || 1000, t); fl.Q.value = q || 1;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, att || 0.005, peak, dur);
    s.connect(fl); fl.connect(g); g.connect(A.dry);
    if (verb) { const v = ctx.createGain(); v.gain.value = verb; g.connect(v); v.connect(A.verbIn); }
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.1);
    A.active++; s.onended = () => { A.active--; };
  }
  const MININT = { boing: 0.09, pop: 0.05, chime: 0.07, plip: 0.06, drip: 0.15, cloudBounce: 0.2, roofBounce: 0.2, splash: 0.12, sparkle: 0.1, twinkle: 0.12, chirp: 0.25, door: 0.3, grow: 0.15, light: 0.2, fluff: 0.2, gain: 0.08, bigPop: 0.5, bell: 2, rainbow: 2, inflate: 1, tap: 0.06 };
  A.play = function (name, o) {
    if (!A.ok || A.active > 28) return;
    const now = A.ctx.currentTime;
    if (A.last[name] && now - A.last[name] < (MININT[name] || 0.05)) return;
    A.last[name] = now;
    o = o || {};
    const v = o.v == null ? 1 : o.v, p = o.p || 1;
    const t = now + 0.005;
    switch (name) {
      case 'boing': { // jelly wobble of the soap film
        const f = 260 * p;
        const ob = osc('sine', f * 1.4, f * 0.75, t, 0.42, 0.13 * (0.4 + v * 0.6), 0.012, 0.3, 0.3);
        const lfo = A.ctx.createOscillator(); lfo.frequency.value = 14; const lg = A.ctx.createGain(); lg.gain.value = f * 0.06;
        lfo.connect(lg); lg.connect(ob.frequency); lfo.start(t); lfo.stop(t + 0.5);
        osc('triangle', f * 2.8, f * 1.5, t, 0.2, 0.025 * v, 0.01, 0.2);
        break;
      }
      case 'tap': osc('sine', 700 * p, 980 * p, t, 0.12, 0.05 * v, 0.008, 0.3); break;
      case 'pop':
        noise(t, 0.05, 0.11 * v, 'bandpass', 1900 * p, 1.4, 0.002, 0.25);
        osc('sine', 900 * p, 1500 * p, t, 0.06, 0.05 * v, 0.003, 0.3);
        break;
      case 'bigPop':
        noise(t, 0.09, 0.16, 'bandpass', 1300, 1.1, 0.003, 0.45);
        osc('sine', 600, 1300, t, 0.1, 0.07, 0.003, 0.4);
        for (let i = 0; i < 5; i++) osc('sine', 1600 + i * 330, 2100 + i * 300, t + 0.05 + i * 0.045, 0.12, 0.022, 0.004, 0.6);
        break;
      case 'inflate':
        noise(t, 1.3, 0.05, 'bandpass', 300, 2, 0.4, 0.3, 1200);
        osc('sine', 220, 520, t, 1.3, 0.05, 0.3, 0.4, 1.2);
        break;
      case 'plip': osc('sine', 650 * p, 1350 * p, t, 0.14, 0.11 * v, 0.004, 0.45, 0.07); break;
      case 'drip': osc('sine', 1100 * p, 520 * p, t, 0.1, 0.06 * v, 0.003, 0.5, 0.06); break;
      case 'chime': {
        const i = (o.i || 0) % PENTA.length;
        const f = mtof(72 + PENTA[i]);
        osc('sine', f, null, t, 1.1, 0.07 * v, 0.004, 0.7);
        osc('sine', f * 2.01, null, t, 0.5, 0.018 * v, 0.004, 0.6);
        break;
      }
      case 'gain': {
        const base = { water: 74, light: 79, seed: 76, petal: 81, star: 84, fluff: 72 }[o.kind] || 76;
        osc('sine', mtof(base), null, t, 0.6, 0.06, 0.004, 0.6);
        osc('sine', mtof(base + 7), null, t + 0.09, 0.7, 0.05, 0.004, 0.6);
        break;
      }
      case 'cloudBounce':
        noise(t, 0.22, 0.07 * (0.4 + v), 'lowpass', 420, 0.7, 0.01, 0.3);
        osc('sine', 150, 95, t, 0.25, 0.08 * (0.4 + v * 0.6), 0.01, 0.2);
        break;
      case 'roofBounce':
        osc('triangle', 210, 150, t, 0.16, 0.06 * (0.4 + v * 0.6), 0.005, 0.25);
        noise(t, 0.08, 0.03, 'lowpass', 900, 0.7, 0.003, 0.2);
        break;
      case 'splash':
        noise(t, 0.3, 0.07, 'bandpass', 1400, 0.8, 0.005, 0.4, 700);
        for (let i = 0; i < 3; i++) osc('sine', 800 + Math.random() * 700, 1400 + Math.random() * 500, t + 0.04 + i * 0.06, 0.08, 0.035, 0.003, 0.5);
        break;
      case 'sparkle':
        for (let i = 0; i < 3; i++) osc('sine', 1800 + Math.random() * 900, null, t + i * 0.07, 0.35, 0.022, 0.003, 0.8);
        break;
      case 'twinkle':
        for (let i = 0; i < 4; i++) osc('sine', mtof(88 + PENTA[(Math.random() * 5) | 0]), null, t + i * 0.09, 0.5, 0.02, 0.003, 0.9);
        break;
      case 'grow':
        osc('triangle', 300, 260, t, 0.09, 0.05 * v, 0.003, 0.2);
        [0, 4, 7].forEach((n, i) => osc('sine', mtof(67 + n), null, t + 0.08 + i * 0.08, 0.5, 0.045 * v, 0.004, 0.6));
        break;
      case 'light':
        [0, 4, 7, 12].forEach((n, i) => osc('sine', mtof(64 + n), null, t + i * 0.03, 1.6, 0.035, 0.03, 0.8));
        break;
      case 'fluff':
        noise(t, 0.4, 0.05, 'bandpass', 600, 0.6, 0.08, 0.4, 300);
        osc('sine', 330, 440, t, 0.4, 0.035, 0.06, 0.6);
        break;
      case 'chirp':
        for (let i = 0; i < 2 + ((Math.random() * 2) | 0); i++) osc('sine', 2400 + Math.random() * 500, 3200 + Math.random() * 400, t + i * 0.1, 0.06, 0.022 * (o.v || 0.7), 0.004, 0.4, 0.05);
        break;
      case 'door': osc('triangle', 180, 140, t, 0.12, 0.03, 0.005, 0.3); break;
      case 'bell': {
        const f = 392;
        [1, 2.0, 2.76, 5.4].forEach((m, i) => osc('sine', f * m, null, t, 2.8 / (1 + i * 0.6), 0.045 / (1 + i), 0.005, 1));
        [1, 2.0, 2.76].forEach((m, i) => osc('sine', f * 1.335 * m, null, t + 0.8, 2.4 / (1 + i * 0.6), 0.035 / (1 + i), 0.005, 1));
        break;
      }
      case 'rainbow':
        [0, 4, 7, 11, 14, 19].forEach((n, i) => osc('sine', mtof(67 + n), null, t + i * 0.12, 1.4, 0.04, 0.01, 0.9));
        break;
    }
  };

  // a resident plays a little flute tune
  A.melody = function (n) {
    if (!A.ok) return;
    const songs = [[0, 2, 4, 7, 9, 7, 4], [4, 7, 9, 12, 9, 7], [7, 4, 2, 0, 2, 4, 7], [0, 4, 7, 12, 7, 4, 0], [9, 7, 4, 2, 4, 7, 9]];
    const song = songs[(Math.max(1, n) - 1) % songs.length];
    const t0 = A.ctx.currentTime + 0.02;
    song.forEach((iv, i) => {
      const f = mtof(72 + iv);
      const o = osc('sine', f, null, t0 + i * 0.19, 0.38, 0.05, 0.03, 0.6);
      const l = A.ctx.createOscillator(); l.frequency.value = 5.5; const lg = A.ctx.createGain(); lg.gain.value = f * 0.008;
      l.connect(lg); lg.connect(o.frequency); l.start(t0 + i * 0.19); l.stop(t0 + i * 0.19 + 0.5);
      osc('triangle', f * 2, null, t0 + i * 0.19, 0.16, 0.007, 0.02, 0.4);
    });
  };

  /* ---- tiny formant voices to carry the characters' feelings ---- */
  const VOW = { a: [800, 1200], o: [500, 900], u: [350, 800], e: [500, 1800], i: [320, 2300], m: [300, 1000] };
  const CHAR = { rider: 1.35, kid: 1.4, res1: 1.0, res2: 1.15, old: 0.82, cloud: 0.7, cat: 1.6 };
  function voc(t, f0s, vowel, dur, peak, who) {
    const ctx = A.ctx;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const n = f0s.length;
    o.frequency.setValueAtTime(f0s[0], t);
    for (let i = 1; i < n; i++) o.frequency.linearRampToValueAtTime(f0s[i], t + dur * i / (n - 1));
    const vib = ctx.createOscillator(); vib.frequency.value = 6; const vg = ctx.createGain(); vg.gain.value = f0s[0] * 0.02;
    vib.connect(vg); vg.connect(o.frequency);
    const g = ctx.createGain(); env(g, t, 0.03, peak, dur);
    const out = ctx.createGain(); out.gain.value = 1;
    const fm = VOW[vowel] || VOW.a;
    fm.forEach((f, i) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (who === 'cloud' ? 0.8 : who === 'rider' || who === 'kid' ? 1.15 : 1); bp.Q.value = 6;
      const bg = ctx.createGain(); bg.gain.value = i ? 0.5 : 1;
      o.connect(bp); bp.connect(bg); bg.connect(g);
    });
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.connect(lp); lp.connect(A.dry);
    const s = ctx.createGain(); s.gain.value = 0.35; lp.connect(s); s.connect(A.verbIn);
    o.start(t); vib.start(t); o.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
    A.active++; o.onended = () => { A.active--; };
  }
  A.voice = function (emo, who) {
    if (!A.ok || A.active > 24) return;
    const now = A.ctx.currentTime;
    const key = 'v_' + who;
    if (A.last[key] && now - A.last[key] < 0.7) return;
    A.last[key] = now;
    const m = CHAR[who] || 1;
    const t = now + 0.01, P = 240 * m, pk = who === 'cloud' ? 0.06 : 0.05;
    if (who === 'cat') {
      if (emo === 'angry') voc(t, [520, 600, 420], 'a', 0.35, 0.035, who);
      else if (emo === 'love' || emo === 'joy' || emo === 'sleepy') { for (let i = 0; i < 3; i++) osc('sine', 70, 60, t + i * 0.22, 0.18, 0.04, 0.03, 0.1); }
      else voc(t, [500, 760, 560], 'e', 0.4, 0.035, who);
      return;
    }
    switch (emo) {
      case 'joy': case 'clap': case 'whee':
        voc(t, [P, P * 1.25], 'a', 0.13, pk, who); voc(t + 0.15, [P * 1.25, P * 1.5, P * 1.4], 'e', 0.22, pk, who); break;
      case 'laugh':
        for (let i = 0; i < 4; i++) voc(t + i * 0.12, [P * 1.3, P * 1.2], 'e', 0.08, pk * 0.8, who); break;
      case 'surprise': case 'point': case 'curious':
        voc(t, [P * 0.9, P * 1.6], 'o', 0.2, pk, who); break;
      case 'amazed': case 'love':
        voc(t, [P * 0.9, P * 1.3, P * 1.05], 'o', 0.55, pk, who); break;
      case 'sad':
        voc(t, [P * 1.1, P * 0.95, P * 0.75], 'u', 0.7, pk * 0.8, who); break;
      case 'angry': case 'grumpy':
        voc(t, [P * 0.75, P * 0.7], 'm', 0.16, pk * 0.9, who); voc(t + 0.2, [P * 0.8, P * 0.62], 'u', 0.2, pk * 0.9, who); break;
      case 'scared': case 'nervous': case 'hold':
        voc(t, [P * 1.3, P * 1.45, P * 1.3, P * 1.45], 'i', 0.4, pk * 0.6, who); break;
      case 'sleepy':
        voc(t, [P * 1.0, P * 0.7], 'a', 0.8, pk * 0.5, who); break;
      case 'wave':
        voc(t, [P * 1.1, P * 1.35], 'e', 0.18, pk * 0.8, who); voc(t + 0.2, [P * 1.35, P * 1.2], 'i', 0.2, pk * 0.8, who); break;
      case 'wet':
        voc(t, [P * 1.2, P * 1.0], 'u', 0.25, pk * 0.7, who); break;
      default:
        voc(t, [P, P * 1.1], 'm', 0.15, pk * 0.6, who);
    }
  };
})();
