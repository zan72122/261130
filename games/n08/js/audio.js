/* soft generative sound: water notes, creature voices, ambient beds (WebAudio only) */
(function () {
  'use strict';
  const N8 = window.N8;
  const A = (N8.AUDIO = { ready: false, voices: 0, log: [] });
  let ctx = null, master, bus, revSend, noiseBuf, rainGain, windGain, rainFilt, windFilt;
  const MAXV = 30;

  function impulse(sec, decay) {
    const len = Math.floor(sec * ctx.sampleRate), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; lp = lp + (w - lp) * (0.25 + 0.5 * (1 - i / len)); d[i] = lp * Math.pow(1 - i / len, decay); }
    }
    return b;
  }
  A.init = function () {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    try { ctx = A.ctx = new AC(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = 0.6;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22; comp.knee.value = 16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.3;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000; lp.Q.value = 0.5;
    master.connect(lp); lp.connect(comp); comp.connect(ctx.destination);
    const rev = ctx.createConvolver(); rev.buffer = impulse(2.6, 2.4);
    revSend = ctx.createGain(); revSend.gain.value = 0.38; revSend.connect(rev); rev.connect(master);
    bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(revSend);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // ambient rain bed
    const rn = ctx.createBufferSource(); rn.buffer = noiseBuf; rn.loop = true;
    rainFilt = ctx.createBiquadFilter(); rainFilt.type = 'bandpass'; rainFilt.frequency.value = 2600; rainFilt.Q.value = 0.5;
    const rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 4200;
    rainGain = ctx.createGain(); rainGain.gain.value = 0;
    rn.connect(rainFilt); rainFilt.connect(rl); rl.connect(rainGain); rainGain.connect(master); rn.start();
    // wind bed
    const wn = ctx.createBufferSource(); wn.buffer = noiseBuf; wn.loop = true; wn.playbackRate.value = 0.5;
    windFilt = ctx.createBiquadFilter(); windFilt.type = 'lowpass'; windFilt.frequency.value = 400; windFilt.Q.value = 2;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wn.connect(windFilt); windFilt.connect(windGain); windGain.connect(master); wn.start();
    // iOS unlock blip (silent)
    const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0.0001; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.02);
    A.ready = true;
  };
  function ok(prio) { if (!ctx || ctx.state !== 'running') return false; if (A.voices > MAXV && !prio) return false; return true; }
  function voice(dur) { A.voices++; setTimeout(() => { A.voices--; }, dur * 1000 + 60); }
  function panNode(p) {
    if (ctx.createStereoPanner) { const n = ctx.createStereoPanner(); n.pan.value = N8.clamp(p || 0, -0.8, 0.8); n.connect(bus); return n; }
    return bus;
  }
  function env(g, t, peak, att, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function osc(type, f, t, dur, dest) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o; }
  function noise(t, dur, dest, rate) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rate || 1; s.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s; }
  const mtof = N8.mtof;
  A.log = [];
  function note(kind, extra) { A.log.push({ k: kind, t: N8.time, x: extra }); if (A.log.length > 200) A.log.shift(); }

  // ---- water note: timbre = clear | glass | wood | mud | deep | sky
  A.water = function (midi, vel, o) {
    o = o || {}; note('water', midi);
    if (!ok(o.prio)) return;
    const t = ctx.currentTime + (o.delay || 0), f = mtof(midi), tb = o.timbre || 'clear';
    vel = N8.clamp(vel === undefined ? 0.7 : vel, 0.05, 1);
    const low = N8.clamp((60 - midi) / 20, 0, 1);
    const dur = (tb === 'deep' ? 2.6 : tb === 'mud' ? 0.55 : tb === 'wood' ? 0.6 : tb === 'pluck' ? 1.1 : tb === 'harp' ? 2.0 : tb === 'flute' ? 1.4 : tb === 'chime' ? 2.4 : 1.0 + low * 1.1) * (o.long || 1);
    voice(dur);
    const out = ctx.createGain();
    let dest = panNode(o.pan);
    if (tb === 'mud') { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 650; f2.connect(dest); dest = f2; }
    out.connect(dest);
    env(out, t, 0.2 * vel * (1 + low * 0.5) * (tb === 'chime' ? 0.7 : 1), tb === 'deep' ? 0.02 : tb === 'flute' ? 0.06 : 0.006, dur);
    // droplet chirp (rising) for the attack
    const ch = ctx.createGain(); ch.connect(out); env(ch, t, 0.9, 0.003, 0.09);
    const oc = osc('sine', f * 0.55, t, 0.1, ch); oc.frequency.exponentialRampToValueAtTime(f * 1.02, t + 0.06);
    // body
    const b = ctx.createGain(); b.connect(out); b.gain.value = 1;
    osc('sine', f, t, dur, b);
    const p2 = ctx.createGain(); p2.connect(out); env(p2, t, tb === 'wood' ? 0.5 : 0.28, 0.004, dur * 0.35);
    osc('sine', f * (tb === 'wood' ? 3.98 : 2.0), t, dur * 0.4, p2);
    if (tb === 'glass' || tb === 'sky') {
      const p3 = ctx.createGain(); p3.connect(out); env(p3, t, 0.16, 0.01, dur * 1.2);
      osc('sine', f * 2.004, t, dur * 1.2, p3); osc('sine', f * 3.01, t, dur * 0.8, p3);
      const p4 = ctx.createGain(); p4.connect(out); env(p4, t + 0.02, 0.07, 0.03, dur);
      osc('sine', f * 4.2, t, dur, p4);
    }
    if (tb === 'deep') {
      const s = ctx.createGain(); s.connect(out); env(s, t, 0.7, 0.03, dur);
      osc('sine', f * 0.5, t, dur, s);
      const bl = ctx.createGain(); bl.connect(out); env(bl, t, 0.5, 0.005, 0.25);
      const ob = osc('sine', f * 3, t, 0.25, bl); ob.frequency.exponentialRampToValueAtTime(f * 1.2, t + 0.2);
    }
    if (tb === 'wood') { const w = ctx.createGain(); w.connect(out); env(w, t, 0.5, 0.002, 0.12); osc('triangle', f * 1.5, t, 0.12, w); }
    if (tb === 'pluck') { // kalimba: bright inharmonic tine
      const k1 = ctx.createGain(); k1.connect(out); env(k1, t, 0.45, 0.002, 0.25); osc('sine', f * 5.4, t, 0.25, k1);
      const k2 = ctx.createGain(); k2.connect(out); env(k2, t, 0.3, 0.003, 0.6); osc('triangle', f, t, 0.6, k2);
    }
    if (tb === 'harp') { // harp: soft triangle string with a gentle octave
      const h1 = ctx.createGain(); h1.connect(out); env(h1, t, 0.5, 0.004, dur); osc('triangle', f, t, dur, h1);
      const h2 = ctx.createGain(); h2.connect(out); env(h2, t + 0.01, 0.14, 0.01, dur * 0.6); osc('sine', f * 2, t, dur * 0.6, h2);
    }
    if (tb === 'flute') { // breathy sine with vibrato
      const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 5.2; vg.gain.value = f * 0.012; v.connect(vg); v.start(t); v.stop(t + dur + 0.05);
      const fl = ctx.createGain(); fl.connect(out); env(fl, t, 0.6, 0.08, dur); const of = osc('sine', f, t, dur, fl); vg.connect(of.frequency);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; const br = ctx.createGain(); bp.connect(br); br.connect(out); env(br, t, 0.25, 0.05, dur * 0.5); noise(t, dur * 0.5, bp);
    }
    if (tb === 'chime') { // little bell: inharmonic partials
      const c1 = ctx.createGain(); c1.connect(out); env(c1, t, 0.35, 0.003, dur); osc('sine', f * 2.76, t, dur, c1);
      const c2 = ctx.createGain(); c2.connect(out); env(c2, t, 0.18, 0.003, dur * 0.5); osc('sine', f * 5.4, t, dur * 0.5, c2);
    }
    if (o.harm) { // a soft third/fifth above when the puddle has "grown up"
      const hg = ctx.createGain(); hg.connect(out); env(hg, t + 0.03, 0.35, 0.02, dur * 0.8); osc('sine', mtof(midi + o.harm), t + 0.03, dur * 0.8, hg);
    }
    if (tb === 'mud') { const m = ctx.createGain(); m.connect(out); env(m, t, 0.7, 0.004, 0.22); const om = osc('sine', f * 1.6, t, 0.22, m); om.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.2); }
  };
  A.bubble = function (vel, f0) {
    note('bubble'); if (!ok()) return;
    const t = ctx.currentTime, f = f0 || 500 + Math.random() * 500; voice(0.15);
    const g = ctx.createGain(); g.connect(panNode((Math.random() - 0.5) * 0.6)); env(g, t, 0.05 * (vel || 1), 0.004, 0.12);
    const o = osc('sine', f, t, 0.13, g); o.frequency.exponentialRampToValueAtTime(f * 2.3, t + 0.1);
  };
  A.splash = function (vel, pan) {
    note('splash'); if (!ok()) return;
    const t = ctx.currentTime, d = 0.35; voice(d);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(2200, t); bp.frequency.exponentialRampToValueAtTime(700, t + d);
    const g = ctx.createGain(); bp.connect(g); g.connect(panNode(pan)); env(g, t, 0.09 * (vel || 1), 0.008, d);
    noise(t, d, bp);
  };
  A.pat = function (vel, pan) {
    note('pat'); if (!ok()) return;
    const t = ctx.currentTime; voice(0.15);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const g = ctx.createGain(); lp.connect(g); g.connect(panNode(pan)); env(g, t, 0.2 * (vel || 1), 0.004, 0.1);
    noise(t, 0.12, lp, 0.6);
    const g2 = ctx.createGain(); g2.connect(panNode(pan)); env(g2, t, 0.05, 0.003, 0.08);
    const o = osc('sine', 160, t, 0.1, g2); o.frequency.exponentialRampToValueAtTime(70, t + 0.08);
  };
  // frog voice: mood = happy | sing | grumpy | surprised | sad | sleepy | cheer
  let lastCroak = 0, lastPeep = 0;
  A.croak = function (midi, mood, pan, prio) {
    note('croak', mood); if (!ok(prio)) return;
    if (!prio && ctx.currentTime - lastCroak < 0.22) return; lastCroak = ctx.currentTime;
    const t = ctx.currentTime;
    const f = mtof(midi || 50);
    const pulses = mood === 'grumpy' ? 1 : mood === 'sing' ? 1 : mood === 'sad' ? 2 : mood === 'cheer' ? 3 : mood === 'sleepy' ? 1 : 2;
    const pl = mood === 'sing' ? 0.42 : mood === 'grumpy' ? 0.38 : mood === 'sad' ? 0.3 : mood === 'sleepy' ? 0.5 : 0.085;
    const gap = mood === 'sad' ? 0.36 : 0.12;
    const dur = pulses * (pl + gap) + 0.1; voice(dur);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(1800, f * 3.2); bp.Q.value = 2.2;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000;
    const g = ctx.createGain(); bp.connect(lp); lp.connect(g); g.connect(panNode(pan)); g.gain.value = mood === 'sleepy' ? 0.35 : 0.9;
    const sg = ctx.createGain(); sg.connect(panNode(pan)); sg.gain.value = 0;
    for (let i = 0; i < pulses; i++) {
      const t0 = t + i * (pl + gap);
      const e = ctx.createGain(); e.connect(bp); env(e, t0, 0.32, 0.012, pl);
      const o = osc('sawtooth', f, t0, pl, e);
      let f1 = f;
      if (mood === 'happy' || mood === 'cheer') f1 = f * (1 + 0.12 * (i + 1));
      else if (mood === 'surprised') f1 = f * 1.7;
      else if (mood === 'grumpy') f1 = f * 0.75;
      else if (mood === 'sad') f1 = f * 0.8;
      o.frequency.setValueAtTime(f * (mood === 'surprised' ? 0.9 : 1), t0);
      o.frequency.exponentialRampToValueAtTime(f1, t0 + pl);
      // AM grit
      const am = ctx.createOscillator(), amg = ctx.createGain(); am.frequency.value = mood === 'sing' ? 7 : 32; amg.gain.value = mood === 'sing' ? 0.06 : 0.5;
      am.connect(amg); amg.connect(e.gain); am.start(t0); am.stop(t0 + pl + 0.05);
      if (mood === 'sing') { const e2 = ctx.createGain(); e2.connect(sg); sg.gain.value = 1; env(e2, t0, 0.09, 0.03, pl + 0.15); const os = osc('sine', f * 2, t0, pl + 0.15, e2); os.frequency.setValueAtTime(f * 2, t0); }
    }
  };
  A.peep = function (vel, pitch, pan) {
    note('peep'); if (!ok()) return;
    if (ctx.currentTime - lastPeep < 0.1) return; lastPeep = ctx.currentTime;
    const t = ctx.currentTime, f = 1250 * (pitch || 1); voice(0.12);
    const g = ctx.createGain(); g.connect(panNode(pan)); env(g, t, 0.045 * (vel || 1), 0.01, 0.1);
    const o = osc('sine', f, t, 0.11, g); o.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.05); o.frequency.exponentialRampToValueAtTime(f * 1.1, t + 0.1);
    const g2 = ctx.createGain(); g2.connect(panNode(pan)); env(g2, t, 0.012 * (vel || 1), 0.01, 0.08); osc('sine', f * 2, t, 0.09, g2);
  };
  A.quack = function (vel, mood, pan) {
    note('quack'); if (!ok()) return;
    const t = ctx.currentTime, d = mood === 'alarm' ? 0.12 : 0.18, n = mood === 'happy' ? 2 : 1; voice(n * 0.25);
    for (let i = 0; i < n; i++) {
      const t0 = t + i * 0.22;
      const b1 = ctx.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 1050; b1.Q.value = 3;
      const b2 = ctx.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 2300; b2.Q.value = 4;
      const g = ctx.createGain(); b1.connect(g); b2.connect(g); g.connect(panNode(pan)); env(g, t0, 0.22 * (vel || 1), 0.012, d);
      const o = osc('sawtooth', 300, t0, d, b1); o.connect(b2); o.frequency.exponentialRampToValueAtTime(mood === 'alarm' ? 340 : 220, t0 + d);
    }
  };
  A.chirp = function (notes, pan) {
    note('chirp'); if (!ok()) return;
    const t = ctx.currentTime; let tt = t; voice(notes.length * 0.12 + 0.2);
    for (const m of notes) {
      const f = mtof(m + 24);
      const g = ctx.createGain(); g.connect(panNode(pan)); env(g, tt, 0.035, 0.008, 0.11);
      const o = osc('sine', f * 0.9, tt, 0.12, g); o.frequency.exponentialRampToValueAtTime(f * 1.15, tt + 0.05); o.frequency.exponentialRampToValueAtTime(f, tt + 0.1);
      tt += 0.09 + Math.random() * 0.06;
    }
  };
  A.meow = function (mood, pan) {
    note('meow', mood); if (!ok()) return;
    const t = ctx.currentTime, d = mood === 'startle' ? 0.18 : 0.5; voice(d);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.8;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const g = ctx.createGain(); bp.connect(lp); lp.connect(g); g.connect(panNode(pan)); env(g, t, 0.13, 0.04, d);
    const o = osc('sawtooth', 480, t, d, bp);
    if (mood === 'startle') { o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(900, t + d); }
    else { o.frequency.setValueAtTime(430, t); o.frequency.exponentialRampToValueAtTime(680, t + d * 0.35); o.frequency.exponentialRampToValueAtTime(400, t + d); }
  };
  A.purr = function (pan) {
    note('purr'); if (!ok()) return;
    const t = ctx.currentTime, d = 1.4; voice(d);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const g = ctx.createGain(); lp.connect(g); g.connect(panNode(pan)); env(g, t, 0.22, 0.2, d);
    const am = ctx.createOscillator(), amg = ctx.createGain(); am.frequency.value = 24; amg.gain.value = 0.18; am.connect(amg); amg.connect(g.gain); am.start(t); am.stop(t + d);
    noise(t, d, lp, 0.4);
  };
  A.swish = function (vel, pan) {
    note('swish'); if (!ok()) return;
    const t = ctx.currentTime, d = 0.45; voice(d);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(2200, t + d * 0.6); bp.frequency.exponentialRampToValueAtTime(900, t + d);
    const g = ctx.createGain(); bp.connect(g); g.connect(panNode(pan)); env(g, t, 0.07 * (vel || 1), 0.08, d);
    noise(t, d, bp);
  };
  A.rustle = function (vel, pan) {
    note('rustle'); if (!ok()) return;
    const t = ctx.currentTime, d = 0.6; voice(d);
    const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 3200; hp.Q.value = 0.7;
    const g = ctx.createGain(); hp.connect(g); g.connect(panNode(pan)); g.gain.value = 0;
    for (let i = 0; i < 7; i++) { const t0 = t + i * 0.07 + Math.random() * 0.03; g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.03 * (vel || 1), t0 + 0.01); g.gain.linearRampToValueAtTime(0.0001, t0 + 0.06); }
    noise(t, d, hp);
  };
  A.pop = function (pan) {
    note('pop'); if (!ok()) return;
    const t = ctx.currentTime; voice(0.12);
    const g = ctx.createGain(); g.connect(panNode(pan)); env(g, t, 0.12, 0.003, 0.1);
    const o = osc('sine', 700, t, 0.11, g); o.frequency.exponentialRampToValueAtTime(220, t + 0.09);
  };
  A.chime = function (midis, gap, vel, prio) {
    note('chime'); if (!ok(prio)) return;
    const t = ctx.currentTime; gap = gap === undefined ? 0.1 : gap; voice(midis.length * gap + 1.6);
    midis.forEach((m, i) => {
      const f = mtof(m), t0 = t + i * gap;
      const g = ctx.createGain(); g.connect(panNode((i / midis.length - 0.5) * 0.8)); env(g, t0, 0.07 * (vel || 1), 0.006, 1.5);
      osc('sine', f, t0, 1.5, g);
      const g2 = ctx.createGain(); g2.connect(g); g2.gain.value = 0.2; osc('sine', f * 3.0, t0, 0.6, g2);
    });
  };
  A.whoosh = function () {
    note('whoosh'); if (!ok()) return;
    const t = ctx.currentTime, d = 2.4; voice(d);
    const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.Q.value = 0.8; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(900, t + 1); lp.frequency.exponentialRampToValueAtTime(350, t + d);
    const g = ctx.createGain(); lp.connect(g); g.connect(master); env(g, t, 0.09, 0.7, d);
    noise(t, d, lp, 0.7);
  };
  A.hum = function (midis, dur) { // soft pad for chorus / rainbow
    note('hum'); if (!ok(true)) return;
    const t = ctx.currentTime; voice(dur);
    for (const m of midis) {
      const g = ctx.createGain(); g.connect(bus); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      osc('triangle', mtof(m), t, dur, g); osc('sine', mtof(m) * 1.003, t, dur, g);
    }
  };
  A.setBeds = function (rain, wind) {
    if (!ctx) return; const t = ctx.currentTime;
    rainGain.gain.setTargetAtTime(0.045 * rain, t, 0.6);
    windGain.gain.setTargetAtTime(0.06 * wind, t, 0.8);
    windFilt.frequency.setTargetAtTime(300 + wind * 500, t, 0.8);
  };
})();
