/* わたあめ工場 — gentle WebAudio synthesis (no audio files) */
(function () {
  'use strict';
  const N = window.N11;
  const A = (N.Audio = { ctx: null, ready: false, last: {} });
  const PENTA = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
  A.PENTA = PENTA;

  function impulse(ctx, sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4;
        d[i] = lp * Math.pow(1 - t, 3.2);
      }
    }
    return buf;
  }

  A.init = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let ctx;
    try { ctx = new AC(); } catch (e) { return; }
    A.ctx = ctx;
    A.master = ctx.createGain();
    A.master.gain.value = 0.0;
    A.master.gain.setTargetAtTime(0.62, ctx.currentTime, 0.4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    A.master.connect(lp);
    lp.connect(comp);
    comp.connect(ctx.destination);
    A.rev = ctx.createConvolver();
    A.rev.buffer = impulse(ctx, 2.4);
    const rg = ctx.createGain();
    rg.gain.value = 0.32;
    A.rev.connect(rg);
    rg.connect(A.master);
    // shared noise
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    A.noiseBuf = nb;
    // unlock with silent buffer (iOS)
    const sb = ctx.createBufferSource();
    sb.buffer = ctx.createBuffer(1, 1, 22050);
    sb.connect(ctx.destination);
    try { sb.start(0); } catch (e) {}
    // continuous beds: spin hum, rain, wind
    A.beds = {};
    A.beds.spin = makeNoiseBed(ctx, 'bandpass', 500, 1.2);
    A.beds.rain = makeNoiseBed(ctx, 'lowpass', 1400, 0.4);
    A.beds.wind = makeNoiseBed(ctx, 'bandpass', 380, 0.9);
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 98;
    const hg = ctx.createGain();
    hg.gain.value = 0;
    hum.connect(hg);
    hg.connect(A.master);
    hum.start();
    A.beds.hum = { osc: hum, g: hg };
    if (ctx.state === 'suspended') ctx.resume();
    A.ready = true;
    A.nextMusic = ctx.currentTime + 1.5;
    A.musicStep = 4;
  };

  function makeNoiseBed(ctx, type, f, q) {
    const src = ctx.createBufferSource();
    src.buffer = A.noiseBuf;
    src.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(fl);
    fl.connect(g);
    g.connect(A.master);
    src.start();
    return { src, fl, g };
  }

  A.bed = function (name, vol, freq) {
    if (!A.ready) return;
    const b = A.beds[name];
    if (b.lv !== undefined && Math.abs(b.lv - vol) < 0.0015 && (!freq || Math.abs((b.lf || 0) - freq) < 8)) return;
    b.lv = vol; if (freq) b.lf = freq;
    const t = A.ctx.currentTime;
    b.g.gain.setTargetAtTime(vol, t, 0.25);
    if (freq && b.fl) b.fl.frequency.setTargetAtTime(freq, t, 0.3);
    if (freq && b.osc) b.osc.frequency.setTargetAtTime(freq, t, 0.3);
  };

  A.can = function (key, gap) {
    const now = performance.now();
    if (A.last[key] && now - A.last[key] < gap * 1000) return false;
    A.last[key] = now;
    return true;
  };

  function out(node, pan, rev) {
    let n = node;
    if (A.ctx.createStereoPanner && pan) {
      const p = A.ctx.createStereoPanner();
      p.pan.value = N.clamp(pan, -1, 1);
      n.connect(p);
      n = p;
    }
    n.connect(A.master);
    if (rev) {
      const s = A.ctx.createGain();
      s.gain.value = rev;
      n.connect(s);
      s.connect(A.rev);
    }
  }

  // generic tone
  A.tone = function (o) {
    if (!A.ready) return;
    const ctx = A.ctx;
    const t = ctx.currentTime + (o.delay || 0);
    const dur = o.dur || 0.3;
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || dur));
    if (o.curve) {
      o.curve.forEach(([tt, m]) => osc.frequency.linearRampToValueAtTime(o.f * m, t + tt * dur));
    }
    if (o.vib) {
      const l = ctx.createOscillator();
      l.frequency.value = o.vibRate || 6;
      const lg = ctx.createGain();
      lg.gain.value = o.f * o.vib;
      l.connect(lg);
      lg.connect(osc.frequency);
      l.start(t);
      l.stop(t + dur + 0.6);
    }
    const g = ctx.createGain();
    const vol = (o.vol || 0.2);
    const att = o.att || 0.01;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (o.rel || 0.2));
    let last = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      osc.connect(f);
      last = f;
    }
    last.connect(g);
    out(g, o.pan, o.rev === undefined ? 0.25 : o.rev);
    osc.start(t);
    osc.stop(t + dur + (o.rel || 0.2) + 0.05);
  };

  A.noise = function (o) {
    if (!A.ready) return;
    const ctx = A.ctx;
    const t = ctx.currentTime + (o.delay || 0);
    const dur = o.dur || 0.2;
    const src = ctx.createBufferSource();
    src.buffer = A.noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = ctx.createBiquadFilter();
    f.type = o.ftype || 'bandpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.1, t + (o.att || 0.02));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    out(g, o.pan, o.rev || 0.15);
    const off = Math.random() * 1.5;
    src.start(t, off);
    src.stop(t + dur + 0.05);
  };

  // music-box note
  A.chime = function (f, vol, delay, pan) {
    if (!A.ready) return;
    vol = vol || 0.08;
    A.tone({ f, dur: 0.05, rel: 1.4, vol, att: 0.004, type: 'sine', delay, pan, rev: 0.5 });
    A.tone({ f: f * 2.0, dur: 0.03, rel: 0.6, vol: vol * 0.22, att: 0.003, type: 'sine', delay, pan, rev: 0.5 });
    A.tone({ f: f * 3.01, dur: 0.02, rel: 0.25, vol: vol * 0.07, att: 0.002, type: 'triangle', delay, pan, rev: 0.4 });
  };
  A.arp = function (startIdx, n, step, vol, gap) {
    for (let i = 0; i < n; i++) {
      const idx = N.clamp(startIdx + i * (step || 1), 0, PENTA.length - 1);
      A.chime(PENTA[idx], vol || 0.06, i * (gap || 0.09));
    }
  };

  // cute voice: triangle through lowpass with vibrato and contour
  A.voice = function (pitch, curve, dur, o) {
    if (!A.ready) return;
    o = o || {};
    A.tone({
      f: 330 * pitch, curve, dur, type: o.type || 'triangle', vol: o.vol || 0.1, att: 0.03, rel: o.rel || 0.12,
      vib: o.vib === undefined ? 0.025 : o.vib, vibRate: o.vibRate || 6.5, lp: o.lp || 1800, pan: o.pan, delay: o.delay, rev: 0.2,
    });
    A.tone({
      f: 330 * pitch * 2, curve, dur, type: 'sine', vol: (o.vol || 0.1) * 0.25, att: 0.03, rel: 0.1, pan: o.pan, delay: o.delay, rev: 0.15,
    });
  };

  const EMO = {
    greet: (p, pan) => A.voice(p, [[0, 1], [0.5, 1.25], [1, 1.2]], 0.26, { pan }),
    happy: (p, pan) => { A.voice(p, [[0, 1], [0.6, 1.3], [1, 1.5]], 0.3, { pan }); A.voice(p * 1.5, [[0, 1], [1, 1.1]], 0.16, { pan, delay: 0.32, vol: 0.08 }); },
    ecstatic: (p, pan) => {
      [1, 1.25, 1.5, 2].forEach((m, i) => A.voice(p * m, [[0, 1], [1, 1.06]], 0.12, { pan, delay: i * 0.1, vol: 0.09 }));
      A.arp(5, 4, 1, 0.05, 0.08);
    },
    love: (p, pan) => { A.voice(p * 1.2, [[0, 1], [0.5, 1.35], [1, 1.1]], 0.6, { pan, vib: 0.05, vibRate: 5 }); A.chime(PENTA[7], 0.05, 0.2); },
    content: (p, pan) => A.voice(p, [[0, 1], [0.5, 1.15], [1, 1.1]], 0.3, { pan, vol: 0.08 }),
    surprised: (p, pan) => A.voice(p * 0.9, [[0, 1], [1, 1.8]], 0.22, { pan }),
    scared: (p, pan) => A.voice(p * 1.4, [[0, 1], [1, 1.25]], 0.5, { pan, vib: 0.06, vibRate: 14, vol: 0.08 }),
    sad: (p, pan) => A.voice(p * 1.1, [[0, 1], [0.4, 1.05], [1, 0.72]], 0.75, { pan, vol: 0.075, vibRate: 4.5 }),
    grumpy: (p, pan) => {
      A.voice(p * 0.75, [[0, 1], [1, 0.92]], 0.16, { pan, lp: 900, vol: 0.09 });
      A.voice(p * 0.72, [[0, 1], [1, 0.85]], 0.22, { pan, lp: 900, vol: 0.09, delay: 0.22 });
    },
    laugh: (p, pan) => [1.3, 1.18, 1.24, 1.1].forEach((m, i) => A.voice(p * m, [[0, 1], [1, 0.95]], 0.08, { pan, delay: i * 0.12, vol: 0.08 })),
    puzzled: (p, pan) => A.voice(p, [[0, 1], [0.5, 0.95], [1, 1.25]], 0.4, { pan, vol: 0.08 }),
    amazed: (p, pan) => { A.voice(p, [[0, 0.9], [1, 1.5]], 0.5, { pan, vol: 0.09 }); A.arp(6, 3, 1, 0.05, 0.12); },
    sleepy: (p, pan) => { A.voice(p * 0.9, [[0, 1], [0.4, 1.25], [1, 0.7]], 0.9, { pan, vol: 0.06, vibRate: 3 }); A.noise({ f: 700, q: 0.7, dur: 0.8, vol: 0.02, pan, delay: 0.3 }); },
    dizzy: (p, pan) => A.voice(p, [[0, 1], [0.25, 1.3], [0.5, 0.9], [0.75, 1.3], [1, 0.9]], 0.6, { pan, vol: 0.07 }),
    sneeze: (p, pan) => { A.voice(p * 1.3, [[0, 1], [1, 1.4]], 0.25, { pan, vol: 0.05 }); A.noise({ f: 2200, q: 0.6, dur: 0.18, vol: 0.09, pan, delay: 0.3 }); },
    bye: (p, pan) => A.voice(p, [[0, 1.2], [0.5, 1.0], [1, 1.1]], 0.35, { pan, vol: 0.08 }),
    angry: (p, pan) => {
      A.voice(p * 0.8, [[0, 1], [1, 0.9]], 0.14, { pan, lp: 1000, vol: 0.09 });
      A.voice(p * 0.85, [[0, 1], [1, 0.8]], 0.25, { pan, lp: 1000, vol: 0.09, delay: 0.18 });
    },
    worried: (p, pan) => A.voice(p * 1.1, [[0, 1], [0.5, 0.92], [1, 1.0]], 0.4, { pan, vol: 0.07, vibRate: 8 }),
  };
  A.emo = function (name, pitch, x) {
    if (!A.ready) return;
    const f = EMO[name] || EMO.content;
    const pan = x !== undefined ? (x / N.W - 0.5) * 1.2 : 0;
    if (!A.can('emo' + name + pitch, 0.25)) return;
    f(pitch || 1, pan);
  };

  // ---- specific sound effects ----
  A.sfx = {
    pour: (x) => {
      // sugar grains rattling
      for (let i = 0; i < 9; i++) A.noise({ f: 5200 + Math.random() * 2000, q: 3, dur: 0.05, vol: 0.03, delay: i * 0.035 + Math.random() * 0.02, pan: (x / N.W - 0.5) });
    },
    plop: (x, pitch) => {
      // syrup / water drop
      pitch = pitch || 1;
      A.tone({ f: 520 * pitch, f2: 170 * pitch, glide: 0.12, dur: 0.06, rel: 0.12, vol: 0.09, type: 'sine', pan: x !== undefined ? (x / N.W - 0.5) : 0, rev: 0.3 });
    },
    bloop: (x) => {
      A.tone({ f: 260, f2: 420, glide: 0.18, dur: 0.12, rel: 0.2, vol: 0.08, vib: 0.03, vibRate: 18, pan: (x / N.W - 0.5), rev: 0.35 });
    },
    pon: (x, p) => {
      A.tone({ f: 620 * (p || 1), f2: 380 * (p || 1), glide: 0.08, dur: 0.05, rel: 0.12, vol: 0.12, type: 'sine', pan: x !== undefined ? (x / N.W - 0.5) : 0 });
    },
    fuwa: (x, p) => {
      A.noise({ f: 900 * (p || 1), f2: 1600 * (p || 1), q: 0.8, dur: 0.35, att: 0.12, vol: 0.05, pan: x !== undefined ? (x / N.W - 0.5) : 0, rev: 0.3 });
    },
    whoosh: (x) => A.noise({ f: 400, f2: 1400, q: 0.9, dur: 0.4, att: 0.1, vol: 0.06, pan: x !== undefined ? (x / N.W - 0.5) : 0 }),
    tinkle: (x) => {
      for (let i = 0; i < 4; i++) A.tone({ f: 2200 + Math.random() * 1600, dur: 0.02, rel: 0.25, vol: 0.022, delay: i * 0.05 + Math.random() * 0.03, pan: x !== undefined ? (x / N.W - 0.5) : 0, rev: 0.5 });
    },
    glass: (x) => {
      A.tone({ f: 1480, dur: 0.02, rel: 0.6, vol: 0.04, pan: (x / N.W - 0.5), rev: 0.5 });
      A.tone({ f: 2210, dur: 0.02, rel: 0.4, vol: 0.02, pan: (x / N.W - 0.5), rev: 0.5 });
    },
    nom: (x) => {
      A.noise({ f: 500, q: 1.2, dur: 0.08, vol: 0.06, ftype: 'lowpass', pan: (x / N.W - 0.5) });
      A.tone({ f: 300, f2: 220, dur: 0.05, rel: 0.05, vol: 0.04, pan: (x / N.W - 0.5) });
    },
    chirp: (x) => {
      const p = (x / N.W - 0.5);
      A.tone({ f: 2600, f2: 3400, glide: 0.06, dur: 0.06, rel: 0.05, vol: 0.035, pan: p, rev: 0.3 });
      A.tone({ f: 3000, f2: 2300, glide: 0.07, dur: 0.07, rel: 0.05, vol: 0.03, pan: p, delay: 0.1, rev: 0.3 });
    },
    quack: (x, p) => A.voice(1.6 * (p || 1), [[0, 1], [1, 0.85]], 0.1, { pan: (x / N.W - 0.5), lp: 1500, vol: 0.05, type: 'sawtooth' }),
    mee: (p) => {
      A.tone({ f: 540 * (p || 1), curve: [[0, 1], [0.3, 1.04], [1, 0.95]], dur: 0.38, type: 'triangle', vol: 0.08, vib: 0.045, vibRate: 7.5, lp: 1500, rev: 0.2, pan: 0.15 });
    },
    sprout: (x) => {
      A.tone({ f: 700, f2: 1100, glide: 0.12, dur: 0.08, rel: 0.15, vol: 0.06, pan: (x / N.W - 0.5) });
      A.chime(PENTA[5 + Math.floor(Math.random() * 4)], 0.035, 0.08, (x / N.W - 0.5));
    },
    thunderSoft: () => A.noise({ f: 120, f2: 60, q: 0.5, ftype: 'lowpass', dur: 1.6, att: 0.3, vol: 0.06, rev: 0.4 }),
    stomp: (x) => A.tone({ f: 120, f2: 70, dur: 0.05, rel: 0.08, vol: 0.08, pan: (x / N.W - 0.5), rev: 0.1 }),
  };

  // ambient music box — sparse, gentle
  A.update = function (dt, night, spinLevel) {
    if (!A.ready) return;
    const t = A.ctx.currentTime;
    if (t >= A.nextMusic) {
      const moves = [-2, -1, -1, 1, 1, 2, 0];
      A.musicStep = N.clamp(A.musicStep + N.pick(moves), 0, PENTA.length - 3);
      const f = PENTA[A.musicStep] * (night > 0.5 ? 0.5 : 1);
      A.chime(f, 0.03, 0, (Math.random() - 0.5) * 0.6);
      if (Math.random() < 0.3) A.chime(PENTA[Math.max(0, A.musicStep - 2)] * (night > 0.5 ? 0.5 : 1), 0.018, 0.02);
      A.nextMusic = t + (night > 0.5 ? N.rand(2.2, 3.6) : N.rand(1.4, 2.8));
    }
    A.bed('spin', Math.min(0.06, spinLevel * 0.012), 380 + spinLevel * 120);
    A.bed('hum', Math.min(0.02, spinLevel * 0.004), 90 + spinLevel * 6);
  };
})();
