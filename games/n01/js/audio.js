/* まほうの洗濯機 — soft generated sounds (WebAudio only, no files) */
(function () {
  'use strict';
  var N1 = (window.N1 = window.N1 || {});
  var U = N1.U;
  var A = (N1.Audio = {});

  var ctx = null, master, comp, verbIn, dryBus, noiseBuf = null;
  var loops = {};
  var lastT = {};
  var musicT = 0, musicStep = 0, musicPhrase = [];
  A.enabled = true;
  A.ready = false;
  A.count = 0; // number of sounds played (for tests)

  function now() { return ctx.currentTime; }

  A.init = function () {
    if (ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { A.enabled = false; return; }
    try { ctx = new AC(); } catch (e) { A.enabled = false; return; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    master = ctx.createGain();
    master.gain.value = 0.62;
    // gentle top roll-off so nothing is sharp
    var soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 7200;
    soft.Q.value = 0.3;
    dryBus = ctx.createGain();
    dryBus.connect(soft);
    soft.connect(comp);
    comp.connect(master);
    master.connect(ctx.destination);
    // reverb
    var conv = ctx.createConvolver();
    var len = Math.floor(ctx.sampleRate * 2.4);
    var ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = ir.getChannelData(ch);
      for (var i = 0; i < len; i++) {
        var t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * 0.5;
      }
    }
    conv.buffer = ir;
    verbIn = ctx.createGain();
    verbIn.gain.value = 0.55;
    var verbLp = ctx.createBiquadFilter();
    verbLp.type = 'lowpass';
    verbLp.frequency.value = 3800;
    verbIn.connect(conv);
    conv.connect(verbLp);
    verbLp.connect(soft);
    // noise buffer
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var nd = noiseBuf.getChannelData(0);
    for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
    makeLoops();
    A.ready = true;
  };

  A.resume = function () {
    if (!A.enabled) return;
    var fresh = !ctx;
    if (!ctx) A.init();
    if (!ctx) return;
    if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} }
    if (fresh || !A.unlocked) {
      // iOS: play a tiny silent buffer inside the first touch to unlock output
      try {
        var b = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource();
        src.buffer = b;
        src.connect(ctx.destination);
        src.start(0);
        A.unlocked = true;
      } catch (e) {}
    }
  };

  A.suspend = function () { if (ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} } };

  function ok(name, ms) {
    if (!ctx || !A.ready || ctx.state !== 'running') return false;
    var t = performance.now();
    if (lastT[name] && t - lastT[name] < ms) return false;
    lastT[name] = t;
    A.count++;
    return true;
  }

  function out(node, pan, verb) {
    var dest = node;
    if (pan && ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.value = U.clamp(pan, -0.8, 0.8);
      node.connect(p);
      dest = p;
    }
    dest.connect(dryBus);
    if (verb > 0) {
      var vg = ctx.createGain();
      vg.gain.value = verb;
      dest.connect(vg);
      vg.connect(verbIn);
    }
  }

  // soft tone with pitch glide
  function tone(o) {
    var t0 = now() + (o.delay || 0);
    var osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t0);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + (o.glide || o.dur));
    if (o.vib) {
      var lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = o.vibRate || 6;
      lg.gain.value = o.vib;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + o.dur + 0.1);
    }
    var g = ctx.createGain();
    var a = o.attack || 0.012;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + o.dur);
    var node = g;
    if (o.lp) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      osc.connect(f);
      f.connect(g);
    } else osc.connect(g);
    out(node, o.pan, o.verb === undefined ? 0.25 : o.verb);
    osc.start(t0);
    osc.stop(t0 + a + o.dur + 0.05);
  }

  function noise(o) {
    var t0 = now() + (o.delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = o.rate || 1;
    var f = ctx.createBiquadFilter();
    f.type = o.ftype || 'lowpass';
    f.frequency.setValueAtTime(o.f0, t0);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t0 + o.dur);
    f.Q.value = o.q || 0.7;
    var g = ctx.createGain();
    var a = o.attack || 0.01;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + o.dur);
    src.connect(f);
    f.connect(g);
    out(g, o.pan, o.verb === undefined ? 0.2 : o.verb);
    var off = Math.random() * 1.5;
    src.start(t0, off);
    src.stop(t0 + a + o.dur + 0.05);
  }

  function makeLoops() {
    // continuous beds: rumble (washing), rain, wind, purr
    function bed(name, ftype, freq, q, lfoRate, lfoDepth) {
      var src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      var f = ctx.createBiquadFilter();
      f.type = ftype;
      f.frequency.value = freq;
      f.Q.value = q;
      var g = ctx.createGain();
      g.gain.value = 0;
      var lg = null;
      if (lfoRate) {
        var lfo = ctx.createOscillator();
        lfo.frequency.value = lfoRate;
        lg = ctx.createGain();
        lg.gain.value = lfoDepth;
        lfo.connect(lg);
        lg.connect(f.frequency);
        lfo.start();
      }
      src.connect(f);
      f.connect(g);
      g.connect(dryBus);
      src.start();
      loops[name] = { g: g, f: f, base: freq, lfo: lg };
    }
    bed('slosh', 'lowpass', 380, 1.4, 0.9, 160);
    bed('rain', 'bandpass', 1500, 0.4, 0.13, 300);
    bed('wind', 'bandpass', 520, 0.9, 0.11, 260);
    bed('purr', 'lowpass', 140, 2.0, 0, 0);
    // purr amplitude modulation
    var am = ctx.createOscillator();
    am.frequency.value = 23;
    var amg = ctx.createGain();
    amg.gain.value = 0;
    am.connect(amg);
    amg.connect(loops.purr.g.gain);
    am.start();
    loops.purr.am = amg;
    // low hum of motor
    var hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 62;
    var hg = ctx.createGain();
    hg.gain.value = 0;
    hum.connect(hg);
    hg.connect(dryBus);
    hum.start();
    loops.hum = { g: hg, o: hum };
  }

  A.setLoop = function (name, level, extra) {
    if (!ctx || !A.ready || !loops[name]) return;
    var L = loops[name];
    var t = now();
    var lv = Math.max(0, level);
    if (name === 'slosh') {
      L.g.gain.setTargetAtTime(lv * 0.09, t, 0.3);
      L.f.frequency.setTargetAtTime(260 + lv * 420, t, 0.4);
    } else if (name === 'rain') {
      L.g.gain.setTargetAtTime(lv * 0.05, t, 0.8);
    } else if (name === 'wind') {
      L.g.gain.setTargetAtTime(lv * 0.05, t, 0.6);
    } else if (name === 'purr') {
      L.g.gain.setTargetAtTime(lv * 0.06, t, 0.2);
      L.am.gain.setTargetAtTime(lv * 0.05, t, 0.2);
    } else if (name === 'hum') {
      L.g.gain.setTargetAtTime(lv * 0.035, t, 0.4);
      L.o.frequency.setTargetAtTime(52 + lv * 40, t, 0.5);
    }
  };

  // ---------- sound vocabulary ----------
  var PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  A.splash = function (size, pan) {
    if (!ok('splash', 60)) return;
    size = size || 1;
    noise({ f0: 1800 * size, f1: 300, dur: 0.45 + size * 0.2, vol: 0.13 * size, ftype: 'lowpass', q: 0.8, pan: pan, verb: 0.3 });
    tone({ f0: 300 + Math.random() * 60, f1: 140, dur: 0.22, vol: 0.12 * size, pan: pan, verb: 0.2 });
  };
  A.bloop = function (pitch, pan) {
    if (!ok('bloop', 50)) return;
    var f = (pitch || 1) * 340;
    tone({ f0: f, f1: f * 2.2, dur: 0.14, vol: 0.1, pan: pan, verb: 0.35, glide: 0.1 });
  };
  A.pop = function (pan) {
    if (!ok('pop', 35)) return;
    var f = U.pick(PENTA) * (Math.random() < 0.5 ? 1 : 0.5);
    tone({ f0: f * 1.6, f1: f, dur: 0.09, vol: 0.075, pan: pan, verb: 0.4, glide: 0.05 });
    noise({ f0: 3000, dur: 0.03, vol: 0.02, ftype: 'bandpass', q: 1, pan: pan, verb: 0.1 });
  };
  A.drip = function (pan) {
    if (!ok('drip', 90)) return;
    var f = 900 + Math.random() * 600;
    tone({ f0: f, f1: f * 0.55, dur: 0.07, vol: 0.05, pan: pan, verb: 0.45, glide: 0.05 });
  };
  A.squish = function (pan) {
    if (!ok('squish', 70)) return;
    noise({ f0: 900, f1: 420, dur: 0.22, vol: 0.1, ftype: 'bandpass', q: 2.2, pan: pan, verb: 0.15 });
  };
  A.thud = function (pan, soft) {
    if (!ok('thud', 60)) return;
    tone({ f0: soft ? 160 : 120, f1: 60, dur: 0.18, vol: soft ? 0.12 : 0.18, pan: pan, verb: 0.15 });
    noise({ f0: 400, dur: 0.06, vol: 0.05, pan: pan, verb: 0.05 });
  };
  A.click = function (pan) {
    if (!ok('click', 40)) return;
    tone({ f0: 1250, f1: 900, dur: 0.035, vol: 0.06, type: 'triangle', pan: pan, verb: 0.1, lp: 3000 });
    noise({ f0: 2400, dur: 0.02, vol: 0.03, ftype: 'bandpass', q: 3, pan: pan, verb: 0 });
  };
  A.whoosh = function (pan, strong) {
    if (!ok('whoosh', 120)) return;
    noise({ f0: 300, f1: strong ? 1600 : 1000, dur: strong ? 0.7 : 0.4, vol: strong ? 0.07 : 0.045, ftype: 'bandpass', q: 1.2, pan: pan, attack: 0.15, verb: 0.3 });
  };
  A.bell = function (f, vol, pan, delay) {
    if (!ctx || !A.ready || ctx.state !== 'running') return;
    A.count++;
    tone({ f0: f, dur: 1.2, vol: vol || 0.06, pan: pan, verb: 0.55, delay: delay || 0, attack: 0.006 });
    tone({ f0: f * 2.01, dur: 0.6, vol: (vol || 0.06) * 0.3, pan: pan, verb: 0.55, delay: delay || 0, attack: 0.006 });
  };
  A.chime = function (notes, gap, vol) {
    if (!ok('chime', 300)) return;
    for (var i = 0; i < notes.length; i++) A.bell(notes[i], vol || 0.06, 0, i * (gap || 0.14));
  };
  A.done = function () { A.chime([783.99, 987.77, 1174.66, 1567.98], 0.16, 0.06); };
  A.sparkle = function (pan) {
    if (!ok('sparkle', 120)) return;
    for (var i = 0; i < 4; i++) {
      var f = PENTA[(Math.random() * PENTA.length) | 0] * 2;
      tone({ f0: f, dur: 0.35, vol: 0.025, pan: pan, verb: 0.7, delay: i * 0.06, attack: 0.004 });
    }
  };
  A.crystal = function (pan) {
    if (!ok('crystal', 150)) return;
    var base = U.pick([1318.5, 1567.98, 1760, 2093]);
    tone({ f0: base, dur: 1.6, vol: 0.045, pan: pan, verb: 0.8, attack: 0.004 });
    tone({ f0: base * 1.5, dur: 1.2, vol: 0.018, pan: pan, verb: 0.8, attack: 0.004, delay: 0.03 });
  };
  A.soft = function (f, pan) { // gentle music-box note
    if (!ok('soft' + f, 60)) return;
    tone({ f0: f, dur: 0.9, vol: 0.04, pan: pan, verb: 0.6, attack: 0.008 });
  };
  A.spinUp = function () {
    if (!ok('spinUp', 400)) return;
    tone({ f0: 90, f1: 220, dur: 1.2, vol: 0.05, type: 'triangle', lp: 500, verb: 0.2, glide: 1.1, attack: 0.2 });
  };
  A.door = function (open) {
    if (!ok('door', 150)) return;
    if (open) {
      tone({ f0: 210, f1: 330, dur: 0.16, vol: 0.08, verb: 0.2 });
      noise({ f0: 1600, f1: 500, dur: 0.18, vol: 0.04, ftype: 'bandpass', q: 1.4, verb: 0.2 });
    } else {
      tone({ f0: 180, f1: 90, dur: 0.2, vol: 0.14, verb: 0.15 });
      noise({ f0: 600, dur: 0.06, vol: 0.05, verb: 0.05 });
    }
  };
  A.rubber = function (pan) { // plush squeak, soft
    if (!ok('rubber', 80)) return;
    var f = 600 + Math.random() * 200;
    tone({ f0: f, f1: f * 1.5, dur: 0.12, vol: 0.06, type: 'triangle', lp: 1800, pan: pan, verb: 0.25, vib: 30, vibRate: 25 });
  };
  A.flap = function (pan) {
    if (!ok('flap', 90)) return;
    noise({ f0: 700, f1: 300, dur: 0.12, vol: 0.05, ftype: 'bandpass', q: 1.2, pan: pan, verb: 0.1 });
  };
  A.swish = function (pan) {
    if (!ok('swish', 160)) return;
    noise({ f0: 500, f1: 1400, dur: 0.25, vol: 0.035, ftype: 'bandpass', q: 1.6, pan: pan, attack: 0.06, verb: 0.2 });
  };

  // character voices: small, soft, pitched
  A.voice = function (who, emo, pan) {
    if (!ok('voice' + who, 260)) return;
    var base = who === 'mouse' ? 880 : who === 'bird' ? 1700 : who === 'cat' ? 520 : who === 'frog' ? 260 : who === 'plush' ? 700 : 600;
    var type = who === 'frog' ? 'triangle' : 'sine';
    var lp = who === 'frog' ? 900 : 2600;
    var seq;
    switch (emo) {
      case 'joy': seq = [[1, 1.25, 0.09], [1.25, 1.5, 0.09], [1.5, 1.9, 0.14]]; break;
      case 'surprise': seq = [[0.9, 1.8, 0.16]]; break;
      case 'angry': seq = [[0.75, 0.62, 0.12], [0.7, 0.55, 0.16]]; break;
      case 'sad': seq = [[1.1, 0.9, 0.22], [0.9, 0.7, 0.32]]; break;
      case 'sleepy': seq = [[0.8, 0.6, 0.5]]; break;
      case 'shy': seq = [[1.2, 1.35, 0.08], [1.3, 1.15, 0.1]]; break;
      case 'call': seq = [[1, 1.3, 0.08], [1.0, 1.3, 0.08]]; break;
      case 'dizzy': seq = [[1.2, 0.8, 0.18], [0.9, 1.1, 0.18], [1.1, 0.7, 0.2]]; break;
      case 'strain': seq = [[0.85, 0.8, 0.2]]; break;
      default: seq = [[1, 1.2, 0.1]];
    }
    if (who === 'bird') seq = emo === 'sad' ? [[1, 0.8, 0.12]] : [[1, 1.4, 0.05], [1.2, 1.6, 0.05], [1.1, 1.5, 0.06], [1.3, 1.8, 0.05]];
    if (who === 'cat') seq = emo === 'angry' ? [[0.8, 0.7, 0.25]] : emo === 'joy' ? [[1, 1.3, 0.12], [1.3, 0.9, 0.25]] : [[1, 1.35, 0.15], [1.35, 0.85, 0.3]];
    if (who === 'frog') seq = [[1, 0.9, 0.08], [1.1, 0.95, 0.12]];
    var t = 0;
    for (var i = 0; i < seq.length; i++) {
      var s = seq[i];
      tone({ f0: base * s[0], f1: base * s[1], dur: s[2], vol: who === 'bird' ? 0.035 : 0.055, type: type, lp: lp, pan: pan, verb: 0.3, delay: t, attack: 0.02, vib: who === 'cat' ? 6 : 0, vibRate: 5 });
      t += s[2] * 0.95 + 0.02;
    }
  };

  // ---------- gentle background music box ----------
  var SCALES = {
    day: [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5],
    dusk: [349.23, 392, 440, 523.25, 587.33, 698.46, 783.99, 880],
    night: [293.66, 329.63, 392, 440, 493.88, 587.33, 659.25, 783.99]
  };
  function newPhrase() {
    var p = [], idx = 3 + ((Math.random() * 2) | 0);
    for (var i = 0; i < 8; i++) {
      idx = U.clamp(idx + U.pick([-2, -1, -1, 1, 1, 2, 0]), 0, 7);
      p.push(Math.random() < 0.18 ? -1 : idx);
    }
    p[7] = -1;
    return p;
  }
  A.music = function (dt, mood, level) {
    if (!ctx || !A.ready || ctx.state !== 'running') return;
    musicT -= dt;
    if (musicT > 0) return;
    var tempo = mood === 'night' ? 0.75 : 0.55;
    musicT = tempo;
    if (!musicPhrase.length || musicStep >= musicPhrase.length) {
      musicPhrase = newPhrase();
      musicStep = 0;
      if (Math.random() < 0.35) { musicT = tempo * 6; return; } // rests between phrases
    }
    var n = musicPhrase[musicStep++];
    if (n < 0) return;
    var sc = SCALES[mood] || SCALES.day;
    var f = sc[n];
    var v = 0.022 * (level === undefined ? 1 : level);
    tone({ f0: f, dur: 1.1, vol: v, verb: 0.7, attack: 0.006, pan: (n - 3.5) * 0.08 });
    tone({ f0: f * 2, dur: 0.5, vol: v * 0.25, verb: 0.7, attack: 0.004 });
    if (musicStep === 1 || musicStep === 5) tone({ f0: sc[0] / 2, dur: 1.6, vol: v * 0.8, verb: 0.6, attack: 0.03 });
  };
})();
