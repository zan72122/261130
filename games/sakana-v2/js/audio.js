(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { clamp, lerp, rand } = NS.M;

  // Dreamy D-major pentatonic scale across warm octaves (always consonant for a 5-year-old)
  // D4, E4, F#4, A4, B4, D5, E5, F#5, A5, B5, D6
  const SCALE_MIDI = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  class OceanAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.toneFilter = null;
      this.started = false;
      this.dragGain = null;
      this.dragFilter = null;
      this.ambientGain = null;
      this.ambientFilter = null;
      this.lastTapSoundAt = 0;
      this.depth = 0;
      this.mood = 0;
      this.noiseBuffer = null;
    }

    unlock() {
      if (this.started && this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }

        // Gentle master limiter/compressor so rapid tapping never clips
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.008;
        comp.release.value = 0.18;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;

        // Global depth warmth filter: deeper water -> rounder, lower tone
        this.toneFilter = this.ctx.createBiquadFilter();
        this.toneFilter.type = 'lowpass';
        this.toneFilter.frequency.value = 3400;
        this.toneFilter.Q.value = 0.6;

        this.toneFilter.connect(comp);
        comp.connect(this.master);
        this.master.connect(this.ctx.destination);

        this._buildNoiseBuffer();
        this._setupContinuousLayers();
        this.started = true;
      } catch (e) {
        // Silently degrade if WebAudio blocked
      }
    }

    _buildNoiseBuffer() {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      // Soft pink-ish noise
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = clamp((b0 + b1 + b2 + white * 0.02) * 1.8, -1, 1);
      }
      this.noiseBuffer = buf;
    }

    _setupContinuousLayers() {
      // 1. Subtle deep-ocean ambient bed
      const ambSrc = this.ctx.createBufferSource();
      ambSrc.buffer = this.noiseBuffer;
      ambSrc.loop = true;

      this.ambientFilter = this.ctx.createBiquadFilter();
      this.ambientFilter.type = 'lowpass';
      this.ambientFilter.frequency.value = 210;
      this.ambientFilter.Q.value = 0.7;

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.045;

      ambSrc.connect(this.ambientFilter);
      this.ambientFilter.connect(this.ambientGain);
      this.ambientGain.connect(this.master);
      ambSrc.start();

      // 2. Drag water-current flow sound (silent until dragging)
      const dragSrc = this.ctx.createBufferSource();
      dragSrc.buffer = this.noiseBuffer;
      dragSrc.loop = true;

      this.dragFilter = this.ctx.createBiquadFilter();
      this.dragFilter.type = 'bandpass';
      this.dragFilter.frequency.value = 420;
      this.dragFilter.Q.value = 1.6;

      this.dragGain = this.ctx.createGain();
      this.dragGain.gain.value = 0.0001;

      dragSrc.connect(this.dragFilter);
      this.dragFilter.connect(this.dragGain);
      this.dragGain.connect(this.toneFilter);
      dragSrc.start();
    }

    updateEnvironment(depth, mood, dragSpeed) {
      this.depth = clamp(depth, 0, 1);
      this.mood = clamp(mood, -1, 1);
      if (!this.started || !this.ctx) return;

      const now = this.ctx.currentTime;
      // Deeper water -> warmer, lower cutoff; excited mood -> slightly brighter
      const baseCut = lerp(3800, 1350, this.depth);
      const moodCut = this.mood * 480;
      this.toneFilter.frequency.setTargetAtTime(clamp(baseCut + moodCut, 850, 5200), now, 0.12);

      // Ambient ocean hum deepens softly with depth
      this.ambientFilter.frequency.setTargetAtTime(lerp(240, 130, this.depth), now, 0.25);

      // Drag water flow noise scales cleanly with drag speed
      const normSpeed = clamp(dragSpeed / 900, 0, 1);
      const targetDragGain = normSpeed > 0.02 ? 0.015 + normSpeed * 0.19 : 0.0001;
      const targetDragFreq = lerp(260, 1150, normSpeed) * lerp(1.0, 0.68, this.depth);
      this.dragGain.gain.setTargetAtTime(targetDragGain, now, 0.06);
      this.dragFilter.frequency.setTargetAtTime(targetDragFreq, now, 0.06);
    }

    // Play tap chime + water/bubble droplet; pitch rises gradually with fishCount
    playTap(fishCount, normX, mood) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastTapSoundAt < 0.045) return;
      this.lastTapSoundAt = now;

      // Map total fish count (3..120) smoothly up the pentatonic scale with gentle octave cycle
      const progress = clamp((fishCount - 3) / 110, 0, 1);
      const baseIdx = Math.floor(progress * (SCALE_MIDI.length - 1));
      const jitter = Math.random() < 0.35 ? 1 : Math.random() < 0.2 ? -1 : 0;
      const idx = clamp(baseIdx + jitter, 0, SCALE_MIDI.length - 1);

      // Deeper water drops the register softly (-0 to -5 semitones) for rounder warmth
      const depthShift = -Math.round(this.depth * 5);
      const midi = SCALE_MIDI[idx] + depthShift;
      const freq = midiToFreq(midi);

      // Primary soft harp/kalimba chime
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();

      osc.type = 'sine';
      osc2.type = mood > 0.25 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      const g2 = this.ctx.createGain();
      g2.gain.value = lerp(0.14, 0.28, clamp((mood + 1) * 0.5, 0, 1)) * lerp(1, 0.45, this.depth);

      const peak = 0.18;
      const decay = lerp(0.58, 0.92, clamp((1 - mood) * 0.5, 0, 1));
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);

      osc.connect(g);
      osc2.connect(g2);
      g2.connect(g);
      g.connect(this.toneFilter);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + decay + 0.05);
      osc2.stop(now + decay + 0.05);

      // Layered varied water / bubble sound (3 distinct types!)
      const variant = Math.floor(Math.random() * 3);
      if (variant === 0) {
        this._playBubblePop(now + 0.01, lerp(340, 620, normX));
      } else if (variant === 1) {
        this._playWaterDrop(now + 0.005, lerp(480, 820, 1 - this.depth * 0.4));
      } else {
        this._playSoftSplash(now);
        this._playBubblePop(now + 0.04, rand(420, 720));
      }
    }

    _playBubblePop(t, baseFreq) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f0 = baseFreq * lerp(1.0, 0.72, this.depth);
      osc.frequency.setValueAtTime(f0 * 0.72, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.65, t + 0.075);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

      osc.connect(g);
      g.connect(this.toneFilter);
      osc.start(t);
      osc.stop(t + 0.11);
    }

    _playWaterDrop(t, baseFreq) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 1.15, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, t + 0.035);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, t + 0.11);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

      osc.connect(g);
      g.connect(this.toneFilter);
      osc.start(t);
      osc.stop(t + 0.16);
    }

    _playSoftSplash(t) {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(lerp(900, 520, this.depth), t);
      f.Q.value = 1.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

      src.connect(f);
      f.connect(g);
      g.connect(this.toneFilter);
      src.start(t, rand(0, 1.2), 0.18);
    }

    // Soft arpeggio when formation changes
    playFormationArpeggio(formationName) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const patterns = {
        vortex: [0, 2, 3, 5, 7],
        whale: [0, 1, 3, 4, 5],
        ribbon: [1, 3, 4, 6, 8],
        heart: [2, 3, 5, 7, 9]
      };
      const seq = patterns[formationName] || patterns.vortex;
      const depthShift = -Math.round(this.depth * 7);

      seq.forEach((step, i) => {
        const t = now + i * 0.085;
        const freq = midiToFreq(SCALE_MIDI[step] + depthShift);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);

        osc.connect(g);
        g.connect(this.toneFilter);
        osc.start(t);
        osc.stop(t + 1.0);
      });
    }

    // Gentle magical swell for milestones (jellyfish, guardian, chest, midnight, whale, festival)
    playMilestone(kind) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const depthShift = -Math.round(this.depth * 5);

      if (kind === 'chest') {
        // Golden coin sparkle cascade
        const notes = [4, 5, 7, 8, 9, 10, 9, 10];
        notes.forEach((step, i) => {
          const t = now + i * 0.065;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(midiToFreq(SCALE_MIDI[step] + 2), t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.095, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
          osc.connect(g);
          g.connect(this.toneFilter);
          osc.start(t);
          osc.stop(t + 0.7);
        });
        return;
      }

      const chords = {
        jellyfish: [3, 5, 7],
        guardian: [0, 3, 5],
        midnight: [0, 2, 4, 7],
        whale: [0, 3, 5, 8],
        festival: [0, 2, 3, 5, 7, 9, 10]
      };
      const chord = chords[kind] || [0, 3, 5];
      chord.forEach((step, i) => {
        const t = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(midiToFreq(SCALE_MIDI[step] + depthShift), t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.09);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        osc.connect(g);
        g.connect(this.toneFilter);
        osc.start(t);
        osc.stop(t + 1.7);
      });
    }

    // Tiny gentle shimmer when a fish eats plankton
    playPlanktonNibble() {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const idx = 5 + Math.floor(Math.random() * 5);
      osc.frequency.setValueAtTime(midiToFreq(SCALE_MIDI[idx] - Math.round(this.depth * 4)), now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.032, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(this.toneFilter);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  NS.Audio = new OceanAudio();
})(window);
