'use strict';
/* やさしい音（WebAudioで生成・外部ファイルなし） */
(function () {
  const A = (window.A = {});
  let ac = null, master, verb, noiseBuf, rainGain, sprayGain, sprayFilt, windGain, brushGain;
  const last = {};
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const nf = (base, semi) => base * Math.pow(2, semi / 12);
  function rl(key, gap) { const t = performance.now() / 1000; if (last[key] && t - last[key] < gap) return false; last[key] = t; return true; }
  A.ready = () => !!ac && ac.state === 'running';
  A.init = function () {
    try {
      if (ac) { if (ac.state !== 'running') ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.62;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.3;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 5; comp.attack.value = 0.01; comp.release.value = 0.3;
      master.connect(lp); lp.connect(comp); comp.connect(ac.destination);
      // 残響
      const len = ac.sampleRate * 2.4, ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * 0.6; }
      verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = 0.42; verb.connect(vg); vg.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const nd = noiseBuf.getChannelData(0); let b = 0;
      for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; nd[i] = w * 0.5 + b * 2.5; }
      // 持続音：雨・スプレー・風・ブラシ
      const loop = (filtType, freq, q) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = filtType; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(); return [g, f]; };
      [rainGain] = loop('lowpass', 900, 0.4); [sprayGain, sprayFilt] = loop('bandpass', 2600, 0.7); [windGain] = loop('lowpass', 380, 0.5); [brushGain] = loop('bandpass', 1500, 0.6);
      windGain.gain.value = 0.012;
      if (ac.state !== 'running') ac.resume();
    } catch (e) { ac = null; }
  };
  function out(node, wet = 0.3) { node.connect(master); if (wet > 0) { const s = ac.createGain(); s.gain.value = wet; node.connect(s); s.connect(verb); } }
  function tone(o) {
    if (!A.ready()) return; const t = ac.currentTime + (o.t0 || 0);
    const os = ac.createOscillator(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.f, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || o.d || 0.2));
    const g = ac.createGain(); const a = o.a || 0.006, d = o.d || 0.3, peak = o.g || 0.05;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    let last = os;
    if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; os.connect(f); last = f; }
    if (o.vib) { const l = ac.createOscillator(); l.frequency.value = o.vib; const lg = ac.createGain(); lg.gain.value = o.f * 0.025; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + a + d + 0.1); }
    last.connect(g); out(g, o.wet ?? 0.3); os.start(t); os.stop(t + a + d + 0.1);
  }
  function noise(o) {
    if (!A.ready()) return; const t = ac.currentTime + (o.t0 || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = o.ft || 'lowpass'; f.frequency.setValueAtTime(o.f || 800, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.d || 0.2)); f.Q.value = o.q || 0.7;
    const g = ac.createGain(); const a = o.a || 0.01, d = o.d || 0.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.g || 0.05, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    s.connect(f); f.connect(g); out(g, o.wet ?? 0.2); s.start(t, Math.random() * 1.5); s.stop(t + a + d + 0.05);
  }
  // 声（ハミングのような柔らかい声）
  function hum(base, notes, o = {}) {
    if (!A.ready()) return; let t0 = 0;
    for (const n of notes) {
      const [ratio, dur, ratio2] = n; const f = base * ratio;
      tone({ f, f2: ratio2 ? base * ratio2 : undefined, glide: dur, type: 'triangle', a: 0.03, d: dur, g: o.g || 0.05, lp: o.lp || 1500, vib: o.vib ?? 5.5, t0, wet: 0.25 });
      tone({ f: f * 2, f2: ratio2 ? base * ratio2 * 2 : undefined, glide: dur, type: 'sine', a: 0.03, d: dur * 0.8, g: (o.g || 0.05) * 0.18, t0, wet: 0.2 });
      t0 += dur * (o.gap || 0.85);
    }
  }
  const VOICE = {
    content: [[1, 0.22], [1.25, 0.3]], happy: [[1, 0.14], [1.25, 0.14], [1.5, 0.3]], giggle: [[1.5, 0.08], [1.33, 0.08], [1.5, 0.08], [1.26, 0.1], [1.4, 0.14]],
    surprised: [[0.9, 0.22, 1.7]], delighted: [[1, 0.12], [1.25, 0.12], [1.5, 0.12], [2, 0.35]], sad: [[1.1, 0.6, 0.78]], grumpy: [[0.72, 0.16, 0.66], [0.66, 0.2]],
    bothered: [[0.9, 0.2, 0.8]], sleep: [[0.8, 0.8, 0.7]], shy: [[1.8, 0.1, 2.0], [1.7, 0.12]], sneezePre: [[1, 0.2, 1.2], [1.2, 0.22, 1.45]], relaxed: [[1.2, 0.7, 0.95]],
    proud: [[1, 0.14], [1.5, 0.3]], curious: [[1, 0.18, 1.3]], boop: [[1.3, 0.12, 1.6]], wave: [[1.25, 0.14], [1.5, 0.24]], clap: [[1.25, 0.12], [1.5, 0.12], [1.25, 0.2]], puzzled: [[1, 0.2, 1.15], [0.95, 0.2]], wipe: [[1, 0.4, 0.85]],
  };
  A.voice = function (pitch, kind) {
    if (!A.ready() || !rl('voice', 0.25)) return;
    if (kind === 'sneeze') { hum(pitch, [[1.1, 0.12]], { g: 0.04 }); noise({ f: 1400, f2: 500, ft: 'bandpass', q: 0.8, a: 0.01, d: 0.28, g: 0.09, t0: 0.08 }); return; }
    const v = VOICE[kind]; if (v) hum(pitch, v, { g: kind === 'sleep' ? 0.025 : 0.045 });
  };
  A.barberVoice = function (kind) {
    if (!A.ready() || !rl('bvoice', 0.4)) return; const p = 300;
    const m = { happy: [[1, 0.14], [1.25, 0.24]], laugh: [[1.25, 0.1], [1.12, 0.1], [1.25, 0.1], [1, 0.18]], surprised: [[0.9, 0.25, 1.6]], worried: [[1, 0.3, 0.85], [0.95, 0.3, 0.8]], proud: [[1, 0.16], [1.33, 0.3]], yawn: [[1.2, 0.8, 0.7]], look: [[1, 0.2, 1.2]] }[kind];
    if (m) hum(p, m, { g: 0.045, lp: 1100 });
  };
  // ---- 道具・素材 ----
  A.snip = function () { if (!rl('snip', 0.16)) return; noise({ f: 1900, ft: 'bandpass', q: 1.2, a: 0.004, d: 0.05, g: 0.045, wet: 0.12 }); tone({ f: 1100, f2: 820, a: 0.003, d: 0.06, g: 0.014, wet: 0.12 }); };
  A.poff = function (size = 1) { if (!rl('poff', 0.12)) return; noise({ f: 520 + Math.random() * 200, ft: 'lowpass', a: 0.015, d: 0.22 + size * 0.05, g: 0.06, wet: 0.35 }); tone({ f: 180 + Math.random() * 40, f2: 120, a: 0.01, d: 0.18, g: 0.035 }); };
  A.drip = function (y, soft) { if (!rl('drip', soft ? 0.05 : 0.11)) return; const base = soft ? 700 : 520 + (1080 - y) * 0.8; const f = nf(base, U.pick(PENTA)); tone({ f, f2: f * 1.5, glide: 0.05, a: 0.003, d: 0.12, g: soft ? 0.022 : 0.03, wet: 0.45 }); };
  A.snowTink = function () { if (!rl('snow', 0.25)) return; tone({ f: nf(1046, U.pick(PENTA)), a: 0.01, d: 0.5, g: 0.012, wet: 0.6 }); };
  A.bloom = function (x) { if (!rl('bloom', 0.13)) return; const f = nf(523, PENTA[(Math.abs(x | 0) % 7) + 2]); tone({ f, a: 0.01, d: 0.45, g: 0.03, wet: 0.5 }); tone({ f: f * 1.5, a: 0.01, d: 0.4, g: 0.015, t0: 0.08, wet: 0.5 }); };
  A.plant = function () { if (!rl('plant', 0.1)) return; tone({ f: 330, f2: 440, a: 0.01, d: 0.14, g: 0.035, wet: 0.2 }); noise({ f: 300, a: 0.01, d: 0.08, g: 0.03 }); };
  A.knock = function () { tone({ f: 392, a: 0.003, d: 0.12, g: 0.04, type: 'triangle', lp: 900 }); tone({ f: 392, a: 0.003, d: 0.12, g: 0.035, type: 'triangle', lp: 900, t0: 0.13 }); tone({ f: 784, a: 0.02, d: 0.5, g: 0.02, t0: 0.3, wet: 0.5 }); };
  A.townVoice = function () { if (!rl('town', 0.2)) return; tone({ f: 880 + Math.random() * 200, f2: 1200, a: 0.01, d: 0.12, g: 0.025, type: 'triangle', lp: 2000 }); tone({ f: 1100, f2: 1500, a: 0.01, d: 0.12, g: 0.02, type: 'triangle', lp: 2000, t0: 0.12 }); };
  A.rustle = function () { noise({ f: 1800, ft: 'bandpass', q: 0.6, a: 0.03, d: 0.35, g: 0.04 }); };
  A.pop = function () { if (!rl('pop', 0.06)) return; tone({ f: 600, f2: 1400, glide: 0.04, a: 0.002, d: 0.07, g: 0.04, wet: 0.3 }); };
  A.chirp = function () { if (!rl('chirp', 0.3)) return; for (let i = 0; i < 2; i++) tone({ f: 2200 + Math.random() * 300, f2: 2900, glide: 0.05, a: 0.005, d: 0.06, g: 0.012, t0: i * 0.1, wet: 0.3 }); };
  A.blow = function () { if (!rl('blow', 0.5)) return; noise({ f: 900, f2: 400, ft: 'bandpass', q: 0.5, a: 0.04, d: 0.35, g: 0.05 }); };
  A.chime = function (i) { const f = nf(784, PENTA[i % PENTA.length]); tone({ f, a: 0.004, d: 1.4, g: 0.035, wet: 0.6 }); tone({ f: f * 2.76, a: 0.004, d: 0.6, g: 0.008, wet: 0.6 }); };
  A.comb = function () { if (!rl('comb', 0.09)) return; noise({ f: 2400, ft: 'bandpass', q: 2.5, a: 0.003, d: 0.03, g: 0.018, wet: 0.15 }); };
  A.brush = function (on) { if (!ac) return; brushGain.gain.setTargetAtTime(on ? 0.035 : 0, ac.currentTime, 0.06); };
  A.spray = function (on, hue) { if (!ac) return; sprayGain.gain.setTargetAtTime(on ? 0.04 : 0, ac.currentTime, on ? 0.04 : 0.12); if (on) sprayFilt.frequency.setTargetAtTime(2000 + (hue || 0) * 4, ac.currentTime, 0.1); };
  A.rainBed = function (n) { if (!ac) return; rainGain.gain.setTargetAtTime(Math.min(0.045, n * 0.0007), ac.currentTime, 0.4); };
  A.wind = function (w) { if (!ac) return; windGain.gain.setTargetAtTime(0.01 + Math.min(0.05, w * 0.05), ac.currentTime, 0.5); };
  A.whoosh = function () { if (!rl('whoosh', 0.3)) return; noise({ f: 300, f2: 900, ft: 'bandpass', q: 0.6, a: 0.12, d: 0.5, g: 0.05, wet: 0.3 }); };
  A.arrive = function () { tone({ f: 523, a: 0.01, d: 0.16, g: 0.04, type: 'triangle', lp: 1500 }); tone({ f: 659, a: 0.01, d: 0.3, g: 0.04, type: 'triangle', lp: 1500, t0: 0.16 }); };
  A.fanfare = function () { [0, 4, 7, 12].forEach((s, i) => tone({ f: nf(523, s), a: 0.01, d: 0.5, g: 0.035, t0: i * 0.12, wet: 0.5 })); };
  A.sparkle = function () { if (!rl('sparkle', 0.2)) return; [0, 7, 12, 16].forEach((s, i) => tone({ f: nf(1046, s), a: 0.005, d: 0.3, g: 0.012, t0: i * 0.06, wet: 0.6 })); };
  A.warm = function () { [0, 4, 7].forEach((s, i) => tone({ f: nf(392, s), a: 0.15, d: 1.0, g: 0.025, t0: i * 0.1, wet: 0.5 })); };
  A.towel = function () { noise({ f: 600, ft: 'lowpass', a: 0.1, d: 0.6, g: 0.04, wet: 0.3 }); };
  A.foam = function () { for (let i = 0; i < 5; i++) tone({ f: 500 + Math.random() * 500, f2: 1200, glide: 0.05, a: 0.003, d: 0.06, g: 0.02, t0: i * 0.07, wet: 0.3 }); };
  A.cape = function () { noise({ f: 700, f2: 1500, ft: 'bandpass', q: 0.5, a: 0.05, d: 0.3, g: 0.05 }); };
  A.boing = function () { tone({ f: 220, f2: 330, a: 0.01, d: 0.2, g: 0.04, type: 'triangle', lp: 900 }); };
  A.shoot = function () { [0, 4, 7, 11, 14].forEach((s, i) => tone({ f: nf(1318, s), a: 0.01, d: 0.4, g: 0.01, t0: i * 0.05, wet: 0.7 })); };
  // ---- 背景のオルゴール ----
  let beat = 0, nextBeat = 0, chord = 0;
  const CH = [[0, 4, 7, 11], [5, 9, 12, 16], [7, 11, 14, 17], [9, 12, 16, 19]];
  A.music = function (now, night, busy) {
    if (!A.ready()) return; if (now < nextBeat) return;
    const spb = night > 0.6 ? 0.9 : 0.62; nextBeat = now + spb; beat++;
    if (beat % 8 === 0) chord = (chord + 1) % CH.length;
    const base = night > 0.6 ? 262 : 392; const c = CH[chord];
    if (beat % 4 === 0) tone({ f: nf(base / 2, c[0]), a: 0.05, d: 1.4, g: 0.012, type: 'sine', wet: 0.6 });
    if (Math.random() < (busy ? 0.45 : 0.32)) tone({ f: nf(base, U.pick(c) + (Math.random() < 0.3 ? 12 : 0)), a: 0.004, d: 0.9, g: 0.011, type: 'sine', wet: 0.7 });
  };
})();
