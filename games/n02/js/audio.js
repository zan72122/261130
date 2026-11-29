// audio.js — soft, synthesized sounds only (WebAudio). No files.
(function () {
  'use strict';
  const G = window.G, M = G.M;
  const A = (G.Audio = { on: false });
  let ac = null, master, bus, wet, rainG, rainSrc, pourG, pourF;
  const lastT = {};
  function ok(key, gap) {
    if (!ac) return false;
    const t = ac.currentTime;
    if (lastT[key] && t - lastT[key] < gap) return false;
    lastT[key] = t;
    return true;
  }
  function noiseBuf(sec) {
    const b = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  let NB = null;
  A.unlock = function () {
    if (ac) {
      if (ac.state !== 'running') ac.resume();
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C();
    A.ac = ac;
    master = ac.createGain();
    master.gain.value = 0.55;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 20; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.3;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 6500; lp.Q.value = 0.3;
    master.connect(comp); comp.connect(lp); lp.connect(ac.destination);
    bus = ac.createGain();
    bus.connect(master);
    // soft room reverb
    const conv = ac.createConvolver();
    const len = Math.floor(ac.sampleRate * 1.8);
    const ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lpv = 0;
      for (let i = 0; i < len; i++) {
        lpv = lpv * 0.7 + (Math.random() * 2 - 1) * 0.3;
        d[i] = lpv * Math.pow(1 - i / len, 2.6);
      }
    }
    conv.buffer = ir;
    wet = ac.createGain();
    wet.gain.value = 0.22;
    bus.connect(conv); conv.connect(wet); wet.connect(master);
    NB = noiseBuf(2);
    // rain bed
    rainSrc = ac.createBufferSource();
    rainSrc.buffer = NB; rainSrc.loop = true;
    const rf = ac.createBiquadFilter();
    rf.type = 'bandpass'; rf.frequency.value = 1400; rf.Q.value = 0.5;
    rainG = ac.createGain(); rainG.gain.value = 0;
    rainSrc.connect(rf); rf.connect(rainG); rainG.connect(master);
    rainSrc.start();
    // pour bed (caramel stream)
    const ps = ac.createBufferSource();
    ps.buffer = NB; ps.loop = true;
    pourF = ac.createBiquadFilter();
    pourF.type = 'lowpass'; pourF.frequency.value = 500; pourF.Q.value = 2;
    pourG = ac.createGain(); pourG.gain.value = 0;
    ps.connect(pourF); pourF.connect(pourG); pourG.connect(bus);
    ps.start();
    A.on = true;
    A.musicT = ac.currentTime + 1.5;
    // iOS: play a silent buffer inside the gesture to fully unlock output
    try {
      const sb = ac.createBufferSource();
      sb.buffer = ac.createBuffer(1, 1, 22050);
      sb.connect(ac.destination);
      sb.start(0);
    } catch (e) {}
    if (ac.state !== 'running') ac.resume();
  };

  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(type, f0, f1, dur, vol, when, dest) {
    const t = (when || 0) + ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, Math.min(0.02, dur * 0.2), vol, dur);
    o.connect(g); g.connect(dest || bus);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function noise(dur, f, q, vol, when, type, f1) {
    const t = (when || 0) + ac.currentTime;
    const s = ac.createBufferSource();
    s.buffer = NB;
    const fl = ac.createBiquadFilter();
    fl.type = type || 'bandpass'; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain();
    env(g, t, 0.015, vol, dur);
    s.connect(fl); fl.connect(g); g.connect(bus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---- material sounds ----
  A.boing = function (size) {
    if (!ok('boing', 0.07)) return;
    size = M.clamp(size || 1, 0.2, 2);
    const f = 170 / Math.sqrt(size) * (0.9 + Math.random() * 0.2);
    const o = tone('sine', f * 1.5, f * 0.8, 0.5, 0.16 * Math.min(1, size), 0);
    // wobble vibrato
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 9; lg.gain.value = f * 0.06;
    lfo.connect(lg); lg.connect(o.frequency);
    lfo.start(); lfo.stop(ac.currentTime + 0.6);
    tone('sine', f * 3.02, f * 1.6, 0.18, 0.03, 0);
  };
  A.squish = function (amt) {
    if (!ok('squish', 0.12)) return;
    noise(0.22, 380 + Math.random() * 200, 3, 0.05 * (amt || 1), 0, 'bandpass', 220);
    tone('sine', 140, 95, 0.2, 0.04, 0);
  };
  A.scoop = function () {
    if (!ok('scoop', 0.15)) return;
    noise(0.28, 700, 4, 0.07, 0, 'bandpass', 260);
    tone('sine', 320, 140, 0.25, 0.08, 0);
    tone('sine', 520, 900, 0.07, 0.03, 0.18);
  };
  A.plop = function (size) {
    if (!ok('plop', 0.06)) return;
    const s = M.clamp(size || 1, 0.3, 2);
    tone('sine', 220 / s, 700 / s, 0.09, 0.12, 0);
    tone('sine', 120 / s, 80 / s, 0.25, 0.08, 0.02);
  };
  A.drip = function (v) {
    if (!ok('drip', 0.18)) return;
    const f = 600 + Math.random() * 500;
    tone('sine', f, f * 2.2, 0.06, 0.04 * (v || 1), 0);
  };
  A.pop = function (size) {
    if (!ok('pop', 0.09)) return;
    const f = 900 + Math.random() * 700 / (size || 1);
    tone('sine', f * 0.6, f * 1.6, 0.05, 0.05, 0);
  };
  A.splash = function () {
    if (!ok('splash', 0.2)) return;
    noise(0.3, 900, 1.2, 0.05, 0, 'bandpass', 400);
    tone('sine', 300, 600, 0.08, 0.05, 0);
  };
  A.pon = function (pitch) {
    if (!ok('pon', 0.05)) return;
    const f = 520 * (pitch || 1);
    tone('triangle', f, f * 0.98, 0.25, 0.08, 0);
    tone('sine', f * 2, f * 2, 0.12, 0.03, 0);
  };
  A.cream = function () {
    if (!ok('cream', 0.1)) return;
    noise(0.28, 1600, 0.8, 0.04, 0, 'lowpass', 600);
    tone('sine', 380, 260, 0.2, 0.03, 0.02);
  };
  A.whoosh = function () {
    if (!ok('whoosh', 0.3)) return;
    noise(0.6, 300, 0.7, 0.06, 0, 'bandpass', 1500);
  };
  A.chime = function (n) {
    if (!ok('chime', 0.3)) return;
    const sc = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (let k = 0; k < (n || 4); k++) {
      const f = sc[k % sc.length];
      tone('sine', f, f, 0.9, 0.07, k * 0.11);
      tone('triangle', f * 2, f * 2, 0.3, 0.015, k * 0.11);
    }
  };
  // a small pudding as an instrument (marimba-ish)
  const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568, 1760];
  A.note = function (i, soft) {
    if (!ac) return;
    const f = SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length];
    tone('sine', f, f * 0.995, 0.7, soft ? 0.05 : 0.1, 0);
    tone('sine', f * 4.0, f * 4.0, 0.08, 0.02, 0);
    tone('sine', f * 0.5, f * 0.5, 0.3, 0.03, 0);
  };
  A.bird = function () {
    if (!ok('bird', 0.4)) return;
    for (let k = 0; k < 3; k++) {
      const f = 2200 + Math.random() * 800;
      tone('sine', f, f * 1.35, 0.07, 0.025, k * 0.12);
    }
  };
  A.kettle = function () {
    if (!ok('kettle', 2)) return;
    const o = tone('sine', 1400, 1500, 1.6, 0.025, 0);
    noise(1.8, 3000, 2, 0.015, 0, 'bandpass', 2500);
  };
  A.glug = function () {
    if (!ok('glug', 0.3)) return;
    for (let k = 0; k < 4; k++) tone('sine', 160 + k * 30, 380 + k * 40, 0.12, 0.07, k * 0.16);
  };
  A.thump = function () {
    if (!ok('thump', 0.2)) return;
    tone('sine', 120, 60, 0.3, 0.12, 0);
  };
  A.setRain = function (v) {
    if (!ac) return;
    rainG.gain.setTargetAtTime(v * 0.05, ac.currentTime, 0.8);
  };
  A.setPour = function (v) {
    if (!ac) return;
    pourG.gain.setTargetAtTime(v * 0.09, ac.currentTime, 0.08);
    pourF.frequency.setTargetAtTime(350 + v * 300 + Math.random() * 100, ac.currentTime, 0.05);
  };

  // ---- character voices: emotion contours ----
  A.voice = function (pitch, emo, who) {
    if (!ac || !ok('voice' + (who || 0), 0.35) || !ok('voiceAll', 0.12)) return;
    const p = pitch || 1;
    const b = 520 * p;
    const syl = (f0, f1, d, w, v, type) => {
      const t = ac.currentTime + w;
      const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + d);
      fl.type = 'lowpass'; fl.frequency.value = 2200; fl.Q.value = 1;
      env(g, t, 0.02, v || 0.06, d);
      o.connect(fl); fl.connect(g); g.connect(bus);
      o.start(t); o.stop(t + d + 0.05);
    };
    switch (emo) {
      case 'happy': syl(b, b * 1.25, 0.12, 0); syl(b * 1.25, b * 1.5, 0.14, 0.13); break;
      case 'love': syl(b * 1.1, b * 1.5, 0.18, 0, 0.05, 'sine'); syl(b * 1.5, b * 1.2, 0.25, 0.18, 0.05, 'sine'); break;
      case 'laugh': for (let k = 0; k < 4; k++) syl(b * (1.3 + k * 0.08), b * (1.15 + k * 0.08), 0.07, k * 0.1, 0.05 - k * 0.008); break;
      case 'surprised': syl(b * 0.9, b * 1.9, 0.16, 0, 0.07); break;
      case 'scared': syl(b * 1.5, b * 1.3, 0.35, 0, 0.04, 'sine'); syl(b * 1.4, b * 1.2, 0.3, 0.2, 0.03, 'sine'); break;
      case 'sad': syl(b * 1.0, b * 0.7, 0.45, 0, 0.05, 'sine'); break;
      case 'cry': syl(b * 1.2, b * 0.8, 0.4, 0, 0.05, 'sine'); syl(b * 1.15, b * 0.75, 0.45, 0.45, 0.04, 'sine'); break;
      case 'angry': for (let k = 0; k < 3; k++) syl(b * 0.55, b * 0.5, 0.09, k * 0.12, 0.06, 'square'); break;
      case 'grumpy': syl(b * 0.6, b * 0.5, 0.3, 0, 0.04, 'square'); break;
      case 'yum': syl(b * 0.8, b * 1.0, 0.1, 0, 0.05); syl(b * 0.8, b * 1.05, 0.1, 0.16, 0.05); syl(b * 1.1, b * 1.4, 0.15, 0.32, 0.05); break;
      case 'sleepy': syl(b * 0.7, b * 0.55, 0.6, 0, 0.03, 'sine'); break;
      case 'dizzy': syl(b * 1.2, b * 0.8, 0.2, 0, 0.04); syl(b * 0.8, b * 1.2, 0.2, 0.2, 0.04); break;
      case 'curious': syl(b * 0.9, b * 1.3, 0.2, 0, 0.05, 'sine'); break;
      case 'proud': syl(b, b * 1.3, 0.1, 0); syl(b * 1.3, b * 1.3, 0.2, 0.12); break;
      case 'hello': syl(b * 1.2, b * 1.4, 0.1, 0); syl(b * 1.4, b * 1.1, 0.16, 0.12); break;
      case 'wee': syl(b * 1.0, b * 2.0, 0.4, 0, 0.05, 'sine'); break;
      default: syl(b, b * 1.1, 0.1, 0);
    }
  };

  // ---- gentle generative music box ----
  const PENTA = [0, 2, 4, 7, 9];
  A.update = function (dt, mood) {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime;
    if (t > A.musicT) {
      const density = 0.4 + (mood ? mood.rich : 0) * 0.6;
      const root = mood && mood.dusk ? 57 : 60;
      const deg = PENTA[(Math.random() * 5) | 0] + 12 * ((Math.random() * 2) | 0) + 12;
      const f = 440 * Math.pow(2, (root + deg - 69) / 12);
      tone('sine', f, f, 1.6, 0.022, 0);
      tone('sine', f * 2, f * 2, 0.4, 0.006, 0);
      if (Math.random() < 0.3) {
        const f2 = f * Math.pow(2, PENTA[(Math.random() * 5) | 0] / 12);
        tone('sine', f2, f2, 1.4, 0.015, 0.25);
      }
      A.musicT = t + (1.2 + Math.random() * 2.4) / density;
    }
  };
})();
