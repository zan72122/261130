(function (global) {
  'use strict';

  const Hotaru = (global.Hotaru = global.Hotaru || {});
  const M = Hotaru.Math;

  // Warm Japanese Yo / Major Pentatonic scale (D4 -> A6) — soothing, never dissonant
  const PENTATONIC_HZ = [
    293.66, // D4
    329.63, // E4
    392.00, // G4
    440.00, // A4
    493.88, // B4
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.00, // A5
    987.77, // B5
    1174.66,// D6
    1318.51,// E6
    1567.98,// G6
  ];

  // Warm harmonizing pitches for the 5 frogs (low pentatonic wooden tones)
  const FROG_HZ = [146.83, 164.81, 196.00, 220.00, 246.94];

  class Soundscape {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.unlocked = false;
      this.noiseBuf = null;
      this.breezeGain = null;
      this.breezeFilter = null;
      this.ambientGain = null;
      this.lastBreezeTime = 0;
    }

    unlock() {
      if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.52;

        // Gentle lowpass warmth filter so nothing ever sounds harsh to a 5-year-old
        const masterLP = this.ctx.createBiquadFilter();
        masterLP.type = 'lowpass';
        masterLP.frequency.value = 5200;
        masterLP.Q.value = 0.5;
        this.master.connect(masterLP);
        masterLP.connect(this.ctx.destination);

        this._createNoiseBuffer();
        this._setupContinuousBreeze();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      // iOS Safari unlock silent ping
      try {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        g.gain.value = 0.0001;
        osc.connect(g);
        g.connect(this.master);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.02);
      } catch (e) {}

      this.unlocked = true;
    }

    _createNoiseBuffer() {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const out = buf.getChannelData(0);
      // Soft pink-ish filtered noise for gentle night breeze
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        out[i] = (b0 + b1 + b2 + white * 0.04) * 0.35;
      }
      this.noiseBuf = buf;
    }

    _setupContinuousBreeze() {
      if (!this.noiseBuf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 460;
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.001;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();

      this.breezeFilter = filter;
      this.breezeGain = gain;
    }

    playFireflyBirth(totalCount, variantIdx, heightLayer) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Pitch climbs gently as total firefly count grows, so the child hears the tree growing!
      const growthStep = Math.floor(totalCount / 6);
      const layerNudge = heightLayer === 2 ? 2 : (heightLayer === 0 ? -1 : 0);
      const baseIdx = M.clamp(growthStep + (totalCount % 3) + layerNudge, 0, PENTATONIC_HZ.length - 1);
      const freq = PENTATONIC_HZ[baseIdx];

      // Gentle bell / celesta / koto timbre depending on firefly variant
      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const hGain = this.ctx.createGain();

      osc.type = variantIdx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * (variantIdx === 1 || variantIdx === 3 ? 2.0 : 3.0), now);

      const dur = 0.85 + (variantIdx % 3) * 0.22;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      hGain.gain.setValueAtTime(0.0001, now);
      hGain.gain.linearRampToValueAtTime(0.032, now + 0.01);
      hGain.gain.exponentialRampToValueAtTime(0.0005, now + dur * 0.55);

      osc.connect(gain);
      harm.connect(hGain);
      hGain.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      harm.start(now);
      osc.stop(now + dur + 0.04);
      harm.stop(now + dur * 0.6 + 0.04);
    }

    playScatterChime() {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Sparkling playful harp flutter (never scary!)
      const notes = [5, 7, 8, 10, 11];
      notes.forEach((nIdx, i) => {
        const t = now + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(PENTATONIC_HZ[nIdx], t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0006, t + 0.72);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.75);
      });
    }

    updateBreeze(speedNorm, nearPond) {
      if (!this.unlocked || !this.ctx || !this.breezeGain) return;
      const now = this.ctx.currentTime;
      const targetGain = 0.012 + M.clamp(speedNorm, 0, 1) * 0.14;
      const targetFreq = 320 + M.clamp(speedNorm, 0, 1) * 780;
      this.breezeGain.gain.setTargetAtTime(targetGain, now, 0.14);
      this.breezeFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);

      // Occasional airy wind-chime note when sweeping a gentle breeze
      if (speedNorm > 0.35 && now - this.lastBreezeTime > 0.36) {
        this.lastBreezeTime = now;
        const idx = nearPond ? (2 + Math.floor(Math.random() * 4)) : (6 + Math.floor(Math.random() * 5));
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(PENTATONIC_HZ[idx], now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.85);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.9);
      }
    }

    playFrogCroak(frogIndex, stillnessRichness, isHarmony) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const baseHz = FROG_HZ[frogIndex % FROG_HZ.length];

      // Cute, warm wooden-marimba double-pulse frog croak ("kero-kero")
      const pulses = isHarmony ? 1 : 2;
      for (let p = 0; p < pulses; p++) {
        const t = now + p * 0.135;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseHz * 0.92, t);
        osc.frequency.exponentialRampToValueAtTime(baseHz * 1.18, t + 0.065);
        osc.frequency.exponentialRampToValueAtTime(baseHz * 0.98, t + 0.12);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(baseHz * 2.4, t);
        filter.Q.value = 3.2;

        const vol = (0.048 + M.clamp(stillnessRichness || 0, 0, 1) * 0.038) * (isHarmony ? 0.72 : 1.0);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0006, t + 0.135);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.master);

        osc.start(t);
        osc.stop(t + 0.16);
      }
    }

    playOwlHoot() {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Soft wooden ocarina two-note hoot ("hoo... hooo")
      const notes = [
        { offset: 0,    freq: 392.0, dur: 0.28, vol: 0.065 },
        { offset: 0.36, freq: 329.6, dur: 0.56, vol: 0.075 },
      ];
      for (const n of notes) {
        const t = now + n.offset;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq * 1.03, t);
        osc.frequency.exponentialRampToValueAtTime(n.freq, t + n.dur * 0.45);
        osc.frequency.exponentialRampToValueAtTime(n.freq * 0.97, t + n.dur);

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(n.vol, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0006, t + n.dur);

        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + n.dur + 0.05);
      }
    }

    playFishSplash(strength) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Cheerful water-droplet bubble plop
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f0 = 320 + Math.random() * 140;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, now + 0.09);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065 * (strength || 1), now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 0.14);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playMilestoneChime(milestone) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Distinct warm koto/harp celebration phrase per milestone (10, 20, 35, 50, 70)
      const phrases = {
        10: [0, 2, 4, 5],
        20: [2, 4, 5, 7, 8],
        35: [0, 2, 4, 5, 7, 9, 10],
        50: [0, 3, 5, 7, 8, 10, 12],
        70: [0, 2, 4, 5, 7, 8, 10, 11, 12],
      };
      const seq = phrases[milestone] || [0, 2, 5, 7];
      seq.forEach((nIdx, i) => {
        const t = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const over = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        over.type = 'triangle';
        const f = PENTATONIC_HZ[nIdx];
        osc.frequency.setValueAtTime(f, t);
        over.frequency.setValueAtTime(f * 2, t);

        const og = this.ctx.createGain();
        og.gain.value = 0.15;

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0007, t + 1.45);

        osc.connect(g);
        over.connect(og);
        og.connect(g);
        g.connect(this.master);

        osc.start(t);
        over.start(t);
        osc.stop(t + 1.5);
        over.stop(t + 0.8);
      });
    }
  }

  Hotaru.Soundscape = Soundscape;
})(window);
