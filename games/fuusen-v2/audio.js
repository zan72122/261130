// audio.js — Gentle Watercolor Storybook WebAudio Synthesizer
// Unlocks cleanly on first pointerdown. Warm music-box, kalimba, flute & harp tones.
// Pitch gradually rises with balloon count so growth is audibly delightful.

(function (global) {
  'use strict';

  const AudioEngine = {
    ctx: null,
    master: null,
    reverbSend: null,
    unlocked: false,
    pumpOsc: null,
    pumpGain: null,
    pumpFilter: null,
    windGain: null,
    windFilter: null,
    lastChimeTime: 0,
    lastAmbientTime: 0,
  };

  // Gentle Lydian/Pentatonic scale semitones (F Lydian / C Major Pentatonic blend — dreamy & warm)
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  AudioEngine.unlock = function () {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;

    try {
      const ctx = new AC();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.42;

      // Soft warm lowpass to ensure no harsh highs ever
      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowpass';
      warmth.frequency.value = 4400;
      warmth.Q.value = 0.6;

      // Gentle storybook delay/echo network
      const delayL = ctx.createDelay(1.0);
      delayL.delayTime.value = 0.28;
      const delayR = ctx.createDelay(1.0);
      delayR.delayTime.value = 0.41;
      const fbL = ctx.createGain();
      fbL.gain.value = 0.24;
      const fbR = ctx.createGain();
      fbR.gain.value = 0.22;
      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = 2100;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.28;

      const reverbSend = ctx.createGain();
      reverbSend.gain.value = 1.0;

      reverbSend.connect(wetFilter);
      wetFilter.connect(delayL);
      wetFilter.connect(delayR);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);
      delayL.connect(wetGain);
      delayR.connect(wetGain);
      wetGain.connect(warmth);

      master.connect(warmth);
      warmth.connect(ctx.destination);

      this.master = master;
      this.reverbSend = reverbSend;
      this.unlocked = true;

      // Create soft continuous filtered noise source for gentle breeze
      this._initWindNoise();

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch (_) {
      // Audio unavailable — fail silently
    }
  };

  AudioEngine._initWindNoise = function () {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Pink-ish soft noise
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.02) * 0.6;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    gain.connect(this.reverbSend);
    src.start();

    this.windFilter = filter;
    this.windGain = gain;
  };

  // Warm celesta / marimba / music-box note helper
  AudioEngine.playBellNote = function (midi, opts) {
    if (!this.unlocked || !this.ctx) return;
    const o = opts || {};
    const ctx = this.ctx;
    const now = ctx.currentTime + (o.delay || 0);
    const dur = o.dur || 0.95;
    const vol = o.vol || 0.22;
    const freq = midiToFreq(midi);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = o.type || 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * (o.harmonic || 2), now);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();

    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(vol, now + (o.attack || 0.015));
    g1.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(vol * (o.overtone || 0.22), now + 0.012);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.45);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.master);
    g2.connect(this.master);
    g1.connect(this.reverbSend);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.05);
    osc2.stop(now + dur * 0.5 + 0.05);
  };

  // Balloon added sound — pitch ascends gradually with total balloon count!
  AudioEngine.playBalloonAdd = function (totalCount, sizeNorm, isStar) {
    if (!this.unlocked || !this.ctx) return;
    // Map total count (3..70+) into rising scale steps with gentle octave bloom
    const step = Math.min(SCALE.length - 1, Math.floor((totalCount - 3) * 0.34) % SCALE.length);
    const octaveLift = totalCount >= 40 ? 12 : totalCount >= 22 ? 5 : 0;
    // Bigger balloons sound warmer & slightly lower; smaller balloons sound bright & nimble
    const sizeOffset = sizeNorm > 0.65 ? -5 : sizeNorm < 0.3 ? 3 : 0;
    const baseMidi = 57 + SCALE[step] + Math.floor(octaveLift * 0.5) + sizeOffset;
    const clampedMidi = Math.max(52, Math.min(93, baseMidi));

    // Primary gentle marimba/celesta tone
    this.playBellNote(clampedMidi, {
      vol: 0.24,
      dur: 0.65 + sizeNorm * 0.55,
      overtone: isStar ? 0.38 : 0.2,
      harmonic: isStar ? 3 : 2,
    });

    // Soft fifth shimmer on big or star balloons
    if (sizeNorm > 0.55 || isStar) {
      this.playBellNote(clampedMidi + 7, {
        delay: 0.055,
        vol: 0.13,
        dur: 0.9,
        overtone: 0.18,
      });
    }
    if (isStar) {
      this.playBellNote(clampedMidi + 12, {
        delay: 0.11,
        vol: 0.12,
        dur: 1.15,
        overtone: 0.3,
      });
    }
  };

  // Continuous gentle rising swell while pumping (long press)
  AudioEngine.startPump = function (totalCount) {
    if (!this.unlocked || !this.ctx) return;
    this.stopPump();
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const baseFreq = midiToFreq(55 + Math.min(18, Math.floor(totalCount * 0.28)));

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.12);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    gain.connect(this.reverbSend);
    osc.start(now);

    this.pumpOsc = osc;
    this.pumpFilter = filter;
    this.pumpGain = gain;
    this._pumpBaseFreq = baseFreq;
  };

  AudioEngine.updatePump = function (progress) {
    if (!this.pumpOsc || !this.ctx) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0, Math.min(1, progress));
    this.pumpOsc.frequency.setTargetAtTime(this._pumpBaseFreq * (1 + p * 0.95), now, 0.04);
    this.pumpFilter.frequency.setTargetAtTime(420 + p * 1400, now, 0.05);
    this.pumpGain.gain.setTargetAtTime(0.075 + p * 0.065, now, 0.05);
  };

  AudioEngine.stopPump = function () {
    if (!this.pumpOsc || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.pumpGain.gain.cancelScheduledValues(now);
      this.pumpGain.gain.setValueAtTime(Math.max(0.0001, this.pumpGain.gain.value), now);
      this.pumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      this.pumpOsc.stop(now + 0.12);
    } catch (_) {}
    this.pumpOsc = null;
    this.pumpFilter = null;
    this.pumpGain = null;
  };

  // Joyful sparkle pop (never scary — cute bubble pop + harp twinkle!)
  AudioEngine.playSparklePop = function () {
    if (!this.unlocked || !this.ctx) return;
    this.stopPump();
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Soft playful bubble bloop
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.075);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);

    // Sparkling fairy harp cascade
    const notes = [76, 81, 83, 88, 93];
    for (let i = 0; i < notes.length; i++) {
      this.playBellNote(notes[i], {
        delay: 0.04 + i * 0.055,
        vol: 0.13,
        dur: 0.7,
        overtone: 0.3,
      });
    }
  };

  // Wind swoosh + wind chimes on horizontal drag
  AudioEngine.updateWind = function (speedAbs, altitude) {
    if (!this.unlocked || !this.ctx || !this.windGain) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, speedAbs / 28);
    this.windGain.gain.setTargetAtTime(0.0001 + s * 0.14, now, 0.08);
    this.windFilter.frequency.setTargetAtTime(340 + s * 680 + altitude * 240, now, 0.08);

    // Gentle pentatonic wind chime tinkles while dragging wind
    if (s > 0.25 && now - this.lastChimeTime > 0.24 - s * 0.1) {
      this.lastChimeTime = now;
      const chimeScale = [72, 74, 76, 79, 81, 84, 86, 88];
      const note = chimeScale[Math.floor(Math.random() * chimeScale.length)];
      this.playBellNote(note, { vol: 0.07 + s * 0.05, dur: 0.85, overtone: 0.35 });
    }
  };

  // Cheerful tiny birdsong chirp
  AudioEngine.playBirdChirp = function () {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const base = 1350 + Math.random() * 520;

    for (let k = 0; k < 2; k++) {
      const t0 = now + k * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * 1.38, t0 + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 1.12, t0 + 0.09);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.055, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);

      osc.connect(g);
      g.connect(this.master);
      g.connect(this.reverbSend);
      osc.start(t0);
      osc.stop(t0 + 0.11);
    }
  };

  // Soft cozy musical sheep greeting
  AudioEngine.playSheepBaa = function () {
    if (!this.unlocked || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 11;
    lfoGain.gain.value = 14;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const freq = 310 + Math.random() * 45;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.linearRampToValueAtTime(freq * 0.9, now + 0.34);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 2.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    g.connect(this.reverbSend);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.42);
    lfo.stop(now + 0.42);
  };

  // Milestone fanfares (8: birds, 16: sheep, 26: airship, 40: stars, 55: moon)
  AudioEngine.playMilestone = function (milestone) {
    if (!this.unlocked || !this.ctx) return;
    if (milestone === 8) {
      // Birds joining: playful ascending woodwind/chime motif
      [69, 72, 76, 81, 84].forEach((n, i) => {
        this.playBellNote(n, { delay: i * 0.085, vol: 0.16, dur: 0.9 });
      });
      setTimeout(() => this.playBirdChirp(), 220);
    } else if (milestone === 16) {
      // Cloud sheep: warm dreamy chord
      [60, 64, 67, 71, 76].forEach((n, i) => {
        this.playBellNote(n, { delay: i * 0.11, vol: 0.17, dur: 1.5, overtone: 0.15 });
      });
      setTimeout(() => this.playSheepBaa(), 360);
    } else if (milestone === 26) {
      // Airship greeting: storybook gentle brass-like warm triad + chimes
      const chord = [57, 64, 69, 73, 76, 81];
      chord.forEach((n, i) => {
        this.playBellNote(n, { delay: i * 0.09, vol: 0.18, dur: 1.4, type: 'triangle', overtone: 0.25 });
      });
    } else if (milestone === 40) {
      // Starry sky layer: high celestial celesta arpeggio
      [72, 76, 79, 83, 86, 91, 95].forEach((n, i) => {
        this.playBellNote(n, { delay: i * 0.075, vol: 0.15, dur: 1.6, overtone: 0.4, harmonic: 3 });
      });
    } else if (milestone === 55) {
      // Moon & Rabbits Climax: lush music-box lullaby cascade!
      const melody = [69, 73, 76, 81, 83, 88, 93, 88, 93, 95];
      melody.forEach((n, i) => {
        this.playBellNote(n, { delay: i * 0.1, vol: 0.18, dur: 1.8, overtone: 0.35, harmonic: 2 });
      });
    }
  };

  // Gentle ambient storybook notes during idle so 30s+ never feels dead
  AudioEngine.tickAmbient = function (time, altitudeLayer) {
    if (!this.unlocked || !this.ctx) return;
    if (time - this.lastAmbientTime < 3.4) return;
    this.lastAmbientTime = time;
    if (Math.random() > 0.62) return;

    const layerNotes = [
      [60, 64, 67, 72],       // 0: village warm C major
      [62, 67, 69, 74, 76],   // 1: bird sky open airy
      [60, 65, 69, 72, 77],   // 2: cloud sheep cozy F
      [57, 64, 69, 71, 76],   // 3: airship twilight
      [69, 74, 76, 81, 86],   // 4: starry sky celestial
      [72, 76, 79, 83, 88, 91], // 5: moon lullaby
    ];
    const pool = layerNotes[Math.min(5, Math.max(0, Math.floor(altitudeLayer)))];
    const n = pool[Math.floor(Math.random() * pool.length)];
    this.playBellNote(n, { vol: 0.065, dur: 2.1, attack: 0.08, overtone: 0.16 });
  };

  global.AudioEngine = AudioEngine;
})(window);
