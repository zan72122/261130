(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  // Cozy C-major pentatonic scale across warm octaves (Hz)
  const PENTATONIC = [
    261.63, 293.66, 329.63, 392.0, 440.0, // C4 D4 E4 G4 A4
    523.25, 587.33, 659.25, 783.99, 880.0, // C5 D5 E5 G5 A5
    1046.5, 1174.66, 1318.51, // C6 D6 E6
  ];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.unlocked = false;
      this.muted = false;
      this.ambientTimer = 0;
      this.ambientStep = 0;
      this.lastRustleTime = 0;
    }

    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = this._createSoftNoiseBuffer();
        this.unlocked = true;
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_e) {
        this.unlocked = false;
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
      }
      return this.muted;
    }

    _createSoftNoiseBuffer() {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.2);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.08 * white) / 1.08;
        data[i] = last * 2.5;
      }
      return buf;
    }

    _ready() {
      return this.unlocked && this.ctx && !this.muted && this.ctx.state === 'running';
    }

    // Gentle wooden marimba / wool-bell tone
    _playWarmTone(freq, delay, duration, volume, type, shimmer) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(freq * 4.5, 3600), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.4, 320), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      osc.stop(now + duration + 0.04);

      if (shimmer) {
        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, now);
        gain2.gain.setValueAtTime(0.0001, now);
        gain2.gain.linearRampToValueAtTime(volume * 0.25, now + 0.012);
        gain2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.65);
        osc2.connect(gain2);
        gain2.connect(this.master);
        osc2.start(now);
        osc2.stop(now + duration * 0.7);
      }
    }

    // Soft wool-winding rustle while circling
    playKnitRustle(speedNorm) {
      if (!this._ready() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      if (now - this.lastRustleTime < 0.095) return;
      this.lastRustleTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650 + speedNorm * 450, now);
      filter.Q.value = 2.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      const offset = Math.random() * 0.6;
      src.start(now, offset, 0.12);
    }

    // Ascending joyful wrap completion chime (pitch climbs with wrapCount!)
    playWrapComplete(wrapCount, colorIdx, patternType) {
      if (!this._ready()) return;
      // Smoothly ascends through pentatonic notes as wraps accumulate
      const baseIndex = Math.min(PENTATONIC.length - 3, Math.floor((wrapCount % 24) * 0.52));
      const octaveLift = wrapCount >= 24 ? (wrapCount >= 48 ? 1.122 : 1.059) : 1.0;
      const freq = PENTATONIC[baseIndex] * octaveLift;
      const fifth = freq * 1.498;

      this._playWarmTone(freq, 0, 0.42, 0.24, 'triangle', true);
      if (patternType === 1) {
        // Polka dots: cute double bounce note
        this._playWarmTone(fifth, 0.075, 0.30, 0.14, 'sine', false);
      } else if (patternType === 2) {
        // Zigzag: playful three-step mini arpeggio
        this._playWarmTone(freq * 1.25, 0.055, 0.24, 0.13, 'triangle', false);
        this._playWarmTone(fifth, 0.11, 0.30, 0.14, 'sine', true);
      } else {
        // Stripes: cozy warm fifth resonance
        this._playWarmTone(fifth, 0.04, 0.36, 0.11, 'sine', false);
      }

      // Subtle felt thump for tactile satisfaction
      this._playWarmTone(130 + (colorIdx % 6) * 8, 0, 0.11, 0.16, 'sine', false);
    }

    // Plump yarn ball tap sound
    playYarnTap(colorIdx) {
      if (!this._ready()) return;
      const freq = PENTATONIC[(colorIdx * 2) % 10];
      this._playWarmTone(freq, 0, 0.32, 0.22, 'triangle', true);
      this._playWarmTone(freq * 0.5, 0, 0.14, 0.12, 'sine', false);
    }

    // Long-press soft rising sparkle tick
    playHoldTick(progress) {
      if (!this._ready()) return;
      const idx = Math.min(PENTATONIC.length - 1, Math.floor(progress * 8) + 2);
      this._playWarmTone(PENTATONIC[idx], 0, 0.18, 0.08 + progress * 0.06, 'sine', false);
    }

    // Bird chirp (delightful FM whistle)
    playBirdChirp(pitchMult) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const mult = pitchMult || 1.0;

      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const f0 = (1180 + i * 210) * mult;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.38, t + 0.055);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.12, t + 0.095);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.10);

        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.11);
      }
    }

    // Mouse soft cozy squeak
    playMouseSqueak() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(1480, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(1080, now + 0.13);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    // Rabbit / Fox joyful hop chime
    playHopChime(higher) {
      if (!this._ready()) return;
      const f = higher ? 659.25 : 523.25;
      this._playWarmTone(f, 0, 0.22, 0.16, 'triangle', false);
      this._playWarmTone(f * 1.25, 0.07, 0.28, 0.15, 'sine', true);
    }

    // Cat gentle purr-plink
    playCatPurr() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, now);
      lfo.frequency.setValueAtTime(22, now);
      lfoGain.gain.value = 0.05;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.10, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      osc.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.45);
      lfo.stop(now + 0.45);
    }

    // Duck gentle quack-quack
    playDuckQuack(baby) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const base = baby ? 560 : 350;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.13;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(base * 1.15, t);
        osc.frequency.exponentialRampToValueAtTime(base * 0.85, t + 0.09);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(base * 2.6, t);
        filter.Q.value = 3.2;

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.10);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.11);
      }
    }

    // Giraffe friendly soft marimba-nuzzle
    playGiraffeNuzzle() {
      if (!this._ready()) return;
      this._playWarmTone(392.0, 0, 0.28, 0.16, 'triangle', false);
      this._playWarmTone(523.25, 0.09, 0.34, 0.16, 'sine', true);
    }

    // Magical warm music-box milestone fanfare
    playMilestoneFanfare(stageIdx) {
      if (!this._ready()) return;
      const melodies = [
        [392.0, 440.0, 523.25, 659.25],
        [523.25, 587.33, 659.25, 783.99, 1046.5],
        [440.0, 523.25, 659.25, 783.99, 880.0],
        [523.25, 659.25, 783.99, 880.0, 1046.5],
        [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51],
      ];
      const notes = melodies[Math.min(melodies.length - 1, Math.max(0, stageIdx - 1))];
      notes.forEach((f, i) => {
        this._playWarmTone(f, i * 0.11, 0.72, 0.18, 'triangle', true);
      });
    }

    // Very soft, comforting ambient winter music-box notes (keeps world alive during 30s idle)
    updateAmbient(dt, stageIdx) {
      if (!this._ready()) return;
      this.ambientTimer -= dt;
      if (this.ambientTimer > 0) return;

      // Slightly livelier gentle pacing as more friends gather
      const baseInterval = Math.max(1.85, 3.4 - stageIdx * 0.28);
      this.ambientTimer = baseInterval + Math.random() * 1.4;

      const motif = [0, 2, 4, 5, 4, 2, 3, 5, 7, 5, 4, 2];
      const noteIdx = motif[this.ambientStep % motif.length];
      this.ambientStep++;

      const freq = PENTATONIC[noteIdx];
      this._playWarmTone(freq, 0, 1.35, 0.042, 'sine', stageIdx >= 3);
      if (stageIdx >= 4 && this.ambientStep % 2 === 0) {
        this._playWarmTone(PENTATONIC[noteIdx + 2], 0.18, 1.2, 0.032, 'sine', true);
      }
    }
  }

  M.SoundEngine = SoundEngine;
})(window);
