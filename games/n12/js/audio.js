'use strict';
// =====================================================================
//  やわらかい合成音（WebAudio のみ。外部音声ファイルは使わない）
// =====================================================================
const Snd = (() => {
  let ac = null, master = null, bus = null, noiseBuf = null, amb = null, ambGain = null, ambFilt = null;
  const last = {};
  let started = false;

  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch (e) { ac = null; return; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -22; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.008; comp.release.value = 0.3;
    const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 6500; soft.Q.value = 0.3;
    master = ac.createGain(); master.gain.value = 0.62;
    bus = ac.createGain(); bus.gain.value = 1;
    bus.connect(soft); soft.connect(master); master.connect(comp); comp.connect(ac.destination);
    // ノイズ
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // iOS 解錠用の無音
    const sb = ac.createBuffer(1, 1, 22050), ss = ac.createBufferSource(); ss.buffer = sb; ss.connect(ac.destination); ss.start(0);
    if (ac.state !== 'running') ac.resume();
    startAmbient();
    started = true;
  }
  function ready() { return ac && ac.state === 'running'; }
  function gate(key, gap) {
    if (!ready()) return false;
    const t = ac.currentTime;
    if (last[key] !== undefined && t - last[key] < gap) return false;
    last[key] = t; return true;
  }
  function out(pan) {
    if (pan !== undefined && ac.createStereoPanner) {
      const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -0.8, 0.8); p.connect(bus); return p;
    }
    return bus;
  }
  function panOf(x) { return x === undefined ? undefined : (x / W - 0.5) * 1.4; }
  function envG(peak, t, a, d) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  function tone(type, f0, f1, dur, peak, opt) {
    opt = opt || {};
    const t = ac.currentTime + (opt.delay || 0);
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (opt.mid) { o.frequency.linearRampToValueAtTime(opt.mid, t + dur * 0.4); o.frequency.linearRampToValueAtTime(f1, t + dur); }
    else o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    let node = o;
    if (opt.vib) {
      const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = opt.vib; lg.gain.value = opt.vibD || 8;
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1);
    }
    if (opt.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; f.Q.value = opt.q || 0.7; node.connect(f); node = f; }
    const g = envG(peak, t, opt.a || 0.012, dur);
    node.connect(g); g.connect(out(opt.pan));
    o.start(t); o.stop(t + dur + 0.08);
  }
  function noise(ftype, f0, f1, q, dur, peak, opt) {
    opt = opt || {};
    const t = ac.currentTime + (opt.delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    s.playbackRate.value = opt.rate || 1;
    const f = ac.createBiquadFilter(); f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = envG(peak, t, opt.a || 0.008, dur);
    s.connect(f); f.connect(g); g.connect(out(opt.pan));
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.1);
  }
  // 声：三角波＋フォルマント風フィルタ
  function voice(steps, pitch, peak, pan) {
    let tt = 0;
    for (const s of steps) {
      const t = ac.currentTime + tt;
      const o = ac.createOscillator(); o.type = 'triangle';
      const o2 = ac.createOscillator(); o2.type = 'sine';
      o.frequency.setValueAtTime(s[0] * pitch, t);
      o.frequency.linearRampToValueAtTime(s[1] * pitch, t + s[2]);
      o2.frequency.setValueAtTime(s[0] * pitch * 2, t);
      o2.frequency.linearRampToValueAtTime(s[1] * pitch * 2, t + s[2]);
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = (s[3] || 900) * Math.sqrt(pitch); f.Q.value = 1.1;
      const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 2400;
      const g2 = ac.createGain(); g2.gain.value = 0.35;
      const g = envG(peak, t, 0.025, s[2]);
      o.connect(f); o2.connect(g2); g2.connect(f); f.connect(f2); f2.connect(g); g.connect(out(pan));
      if (s[4]) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = s[4]; lg.gain.value = 9 * pitch; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + s[2] + 0.1); }
      o.start(t); o.stop(t + s[2] + 0.1); o2.start(t); o2.stop(t + s[2] + 0.1);
      tt += s[2] + (s[5] || 0.02);
    }
  }
  function startAmbient() {
    if (amb) return;
    amb = ac.createBufferSource(); amb.buffer = noiseBuf; amb.loop = true;
    ambFilt = ac.createBiquadFilter(); ambFilt.type = 'lowpass'; ambFilt.frequency.value = 360; ambFilt.Q.value = 0.5;
    ambGain = ac.createGain(); ambGain.gain.value = 0.012;
    amb.connect(ambFilt); ambFilt.connect(ambGain); ambGain.connect(bus);
    amb.start();
  }
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1568];

  const api = {
    init, ready,
    get started() { return started; },
    ambient(wind, night) {
      if (!ready() || !ambGain) return;
      const t = ac.currentTime;
      ambGain.gain.setTargetAtTime(0.01 + wind * 0.03, t, 0.8);
      ambFilt.frequency.setTargetAtTime(280 + wind * 520 - night * 60, t, 0.8);
    },
    crunch(size, spd, x) {
      if (!gate('crunch', 0.075)) return;
      const f = clamp(1900 - size * 5, 700, 1900) * (0.85 + Math.random() * 0.3);
      noise('bandpass', f, f * 0.7, 0.9, 0.07 + size * 0.0004, clamp(0.03 + spd * 0.004, 0.03, 0.07), { pan: panOf(x) });
      if (size > 110 && Math.random() < 0.5) noise('lowpass', 260, 140, 0.6, 0.14, 0.05, { pan: panOf(x) });
    },
    scoop(x) {
      if (!gate('scoop', 0.08)) return;
      noise('lowpass', 1200, 380, 0.7, 0.2, 0.09, { pan: panOf(x) });
      tone('sine', 320, 190, 0.14, 0.05, { pan: panOf(x) });
    },
    pat(x) {
      if (!gate('pat', 0.06)) return;
      noise('lowpass', 700, 300, 0.7, 0.1, 0.08, { pan: panOf(x) });
    },
    thump(size, x) {
      if (!gate('thump', 0.1)) return;
      const f = clamp(220 - size * 0.6, 70, 200);
      tone('sine', f, f * 0.45, 0.28, 0.16, { pan: panOf(x) });
      noise('lowpass', 500, 200, 0.6, 0.18, 0.07, { pan: panOf(x) });
    },
    pop(x) { if (!gate('pop', 0.05)) return; tone('sine', 420, 880, 0.12, 0.06, { pan: panOf(x) }); },
    fluff(x) { if (!gate('fluff', 0.08)) return; noise('bandpass', 900, 2200, 1.3, 0.26, 0.05, { pan: panOf(x) }); },
    tok(x) {
      if (!gate('tok', 0.05)) return;
      tone('triangle', 680, 600, 0.07, 0.07, { pan: panOf(x) });
      tone('sine', 1360, 1300, 0.05, 0.025, { pan: panOf(x) });
    },
    clink(x) {
      if (!gate('clink', 0.06)) return;
      tone('sine', 1700, 1650, 0.22, 0.025, { pan: panOf(x) });
      tone('sine', 2550, 2500, 0.16, 0.012, { pan: panOf(x) });
    },
    whoosh(x) { if (!gate('whoosh', 0.1)) return; noise('bandpass', 500, 1800, 1, 0.22, 0.035, { pan: panOf(x) }); },
    splat(x) { if (!gate('splat', 0.06)) return; noise('lowpass', 1100, 300, 0.8, 0.13, 0.08, { pan: panOf(x) }); },
    chime(n, x) {
      if (!gate('chime', 0.25)) return;
      const base = Math.floor(Math.random() * 3);
      for (let i = 0; i < (n || 3); i++) tone('sine', PENTA[base + i * 2] || 1046, PENTA[base + i * 2] || 1046, 0.6, 0.035, { delay: i * 0.09, a: 0.01, pan: panOf(x) });
    },
    unlock() {
      if (!gate('unlock', 0.6)) return;
      [0, 2, 4, 5, 7].forEach((k, i) => {
        tone('sine', PENTA[k] * 1, PENTA[k], 0.9, 0.03, { delay: i * 0.11, a: 0.01 });
        tone('triangle', PENTA[k] * 2, PENTA[k] * 2, 0.4, 0.006, { delay: i * 0.11, a: 0.01 });
      });
    },
    sparkle(x) {
      if (!gate('sparkle', 0.12)) return;
      const f = PENTA[4 + Math.floor(Math.random() * 5)] * 2;
      tone('sine', f, f, 0.45, 0.014, { pan: panOf(x) });
    },
    plip(x) {
      if (!gate('plip', 0.11)) return;
      const f = 1300 + Math.random() * 700;
      tone('sine', f, f * 0.55, 0.07, 0.02, { pan: panOf(x) });
    },
    blup(x) {
      if (!gate('blup', 0.14)) return;
      const f = 280 + Math.random() * 160;
      tone('sine', f, f * 2.1, 0.09, 0.03, { pan: panOf(x) });
    },
    splash(x) {
      if (!gate('splash', 0.2)) return;
      noise('bandpass', 1800, 900, 0.9, 0.3, 0.06, { pan: panOf(x) });
      for (let i = 0; i < 3; i++) tone('sine', 300 + i * 90, 700 + i * 120, 0.08, 0.025, { delay: 0.05 + i * 0.07, pan: panOf(x) });
    },
    slide(x) { if (!gate('slide', 0.3)) return; noise('highpass', 2600, 4200, 0.7, 0.45, 0.02, { pan: panOf(x) }); },
    wind(str) {
      if (!gate('wind', 1.5)) return;
      const t = ac.currentTime;
      const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
      f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(820, t + 1.3); f.frequency.linearRampToValueAtTime(300, t + 3.2);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05 * str, t + 1.1); g.gain.linearRampToValueAtTime(0.0001, t + 3.4);
      s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + 3.5);
    },
    chirp(x) {
      if (!gate('chirp', 0.35)) return;
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) tone('sine', 2700 + Math.random() * 400, 3600 + Math.random() * 500, 0.06, 0.016, { delay: i * 0.1, pan: panOf(x) });
    },
    flap(x) { if (!gate('flap', 0.2)) return; noise('bandpass', 700, 500, 0.8, 0.15, 0.025, { pan: panOf(x) }); },
    hop(x) { if (!gate('hop', 0.12)) return; tone('sine', 150, 90, 0.07, 0.035, { pan: panOf(x) }); },
    munch(x) { if (!gate('munch', 0.5)) return; for (let i = 0; i < 4; i++) tone('triangle', 520 + Math.random() * 80, 440, 0.04, 0.03, { delay: i * 0.12, pan: panOf(x) }); },
    hoot() {
      if (!gate('hoot', 2)) return;
      tone('sine', 410, 380, 0.32, 0.035, { a: 0.08 });
      tone('sine', 400, 360, 0.45, 0.035, { a: 0.1, delay: 0.5 });
    },
    purr(x) {
      if (!gate('purr', 1.5)) return;
      const t = ac.currentTime;
      const s = ac.createBufferSource(); s.buffer = noiseBuf;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
      const g = ac.createGain(); g.gain.value = 0;
      const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 24; lg.gain.value = 0.035;
      l.connect(lg); lg.connect(g.gain);
      const g2 = envG(1, t, 0.15, 1.1);
      s.connect(f); f.connect(g); g.connect(g2); g2.connect(out(panOf(x)));
      s.start(t); s.stop(t + 1.4); l.start(t); l.stop(t + 1.4);
    },
    meow(x) { if (!gate('meow', 1)) return; voice([[520, 780, 0.12, 1400], [780, 560, 0.25, 1200]], 1, 0.04, panOf(x)); },
    rumble(x) {
      if (!gate('rumble', 1)) return;
      noise('lowpass', 320, 90, 0.6, 1.2, 0.1, { pan: panOf(x), a: 0.05 });
      noise('lowpass', 900, 300, 0.6, 0.5, 0.05, { pan: panOf(x), delay: 0.5 });
    },
    tinkle(x) {
      if (!gate('tinkle', 0.3)) return;
      [2350, 3120, 3710].forEach((f, i) => tone('sine', f, f * 0.98, 0.5, 0.016, { delay: i * 0.06, pan: panOf(x) }));
    },
    note(i, x) {
      if (!ready()) return;
      const f = PENTA[clamp(i, 0, PENTA.length - 1)];
      tone('sine', f, f, 0.7, 0.03, { a: 0.01, pan: panOf(x) });
      tone('triangle', f * 2, f * 2, 0.3, 0.006, { a: 0.01, pan: panOf(x) });
    },
    // ---- 雪だるまの声（感情ごと） ----
    emote(kind, size, x) {
      if (!gate('emote', 0.22)) return;
      const p = clamp(1.55 - size / 150, 0.72, 1.55);
      const pan = panOf(x);
      const pk = 0.05;
      switch (kind) {
        case 'joy': voice([[520, 700, 0.12, 1000], [600, 760, 0.15, 1100]], p, pk, pan); break;
        case 'delight': voice([[560, 820, 0.12, 1200], [700, 940, 0.12, 1300], [800, 1000, 0.2, 1300, 7]], p, pk, pan); break;
        case 'laugh': voice([[600, 680, 0.07, 1100], [640, 720, 0.07, 1100], [600, 690, 0.07, 1100], [560, 640, 0.1, 1000]], p, pk * 0.9, pan); break;
        case 'sad': voice([[470, 330, 0.7, 700, 5]], p, pk * 0.8, pan); break;
        case 'angry': voice([[230, 210, 0.16, 600], [250, 200, 0.24, 600, 11]], p, pk * 0.9, pan); break;
        case 'surprise': voice([[380, 960, 0.16, 1300]], p, pk, pan); break;
        case 'fear': voice([[600, 560, 0.4, 900, 13]], p, pk * 0.7, pan); break;
        case 'yawn': voice([[300, 430, 0.35, 700], [430, 240, 0.5, 600]], p, pk * 0.7, pan); break;
        case 'love': voice([[600, 820, 0.5, 1100, 4]], p, pk * 0.8, pan); break;
        case 'hello': voice([[500, 640, 0.1, 1000], [640, 560, 0.16, 1000]], p, pk, pan); break;
        case 'hum': voice([[520, 530, 0.18, 800], [590, 600, 0.18, 800], [660, 650, 0.3, 800, 5]], p, pk * 0.6, pan); break;
        case 'grumble': voice([[260, 240, 0.3, 500, 9]], p, pk * 0.7, pan); break;
        case 'sneeze':
          voice([[420, 640, 0.22, 900]], p, pk * 0.8, pan);
          noise('bandpass', 2200, 900, 0.8, 0.16, 0.06, { delay: 0.26, pan });
          break;
        case 'ooh': voice([[420, 560, 0.5, 700, 3]], p, pk * 0.8, pan); break;
        case 'snore': noise('lowpass', 260, 180, 0.6, 0.7, 0.022, { pan, a: 0.3 }); break;
        case 'giggle': voice([[700, 780, 0.06, 1300], [740, 820, 0.06, 1300], [700, 760, 0.08, 1300]], p, pk * 0.8, pan); break;
        case 'wake': voice([[360, 560, 0.25, 800], [560, 720, 0.18, 1100]], p, pk, pan); break;
      }
    },
  };
  return api;
})();
