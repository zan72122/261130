(function () {
  'use strict';
  const AWA = (window.AWA = window.AWA || {});

  // Gentle pentatonic frequencies across 3 octaves (C major / warm Japanese Yo-scale feel)
  const PENTA = [
    261.63, 293.66, 329.63, 392.0, 440.0,
    523.25, 587.33, 659.25, 783.99, 880.0,
    1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
  ];

  class SentoAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
      this.showerNode = null;
      this.showerGain = null;
      this.showerFilter = null;
      this.unlocked = false;
      this.lastPopTime = 0;
      this.lastScrubTime = 0;
    }

    unlock() {
      if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;

        // Soft warm compressor to keep everything gentle for 5-year-old ears
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 24;
        comp.ratio.value = 4;
        comp.attack.value = 0.01;
        comp.release.value = 0.2;

        this.master.connect(comp);
        comp.connect(this.ctx.destination);

        this._buildNoiseBuffer();
        this._buildShowerChannel();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    }

    _buildNoiseBuffer() {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      // Pink-ish warm filtered noise
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
      this.noiseBuf = buf;
    }

    _buildShowerChannel() {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1350;
      bp.Q.value = 0.7;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;

      src.connect(bp);
      bp.connect(lp);
      lp.connect(gain);
      gain.connect(this.master);
      src.start();

      this.showerNode = src;
      this.showerFilter = bp;
      this.showerGain = gain;
    }

    // Continuous gentle water shower sound modulated by dragging
    setShower(active, speedNorm) {
      if (!this.ctx || !this.showerGain) return;
      const now = this.ctx.currentTime;
      const targetGain = active ? 0.16 + AWA.clamp(speedNorm, 0, 1) * 0.14 : 0.0001;
      const targetFreq = 1100 + AWA.clamp(speedNorm, 0, 1) * 1100;
      this.showerGain.gain.setTargetAtTime(targetGain, now, 0.06);
      this.showerFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
    }

    // Main bubble growth chime: pitch ascends steadily with totalCount so progress is audible
    playBubbleGrow(totalCount, grain) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastPopTime < 0.055) return;
      this.lastPopTime = now;

      // Map totalCount 0..75 smoothly up the pentatonic scale with small playful variation
      const baseIdx = Math.min(PENTA.length - 3, Math.floor((totalCount / 68) * (PENTA.length - 3)));
      const jitter = Math.floor(Math.random() * 3);
      const freq = PENTA[AWA.clamp(baseIdx + jitter, 0, PENTA.length - 1)];

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      // Axis 2: fine whipped foam = bright crystalline sine-bell; big bubble = warm round bloop
      osc.type = grain > 0.5 ? 'sine' : 'triangle';
      const startFreq = grain > 0.5 ? freq * 0.92 : freq * 0.72;
      const endFreq = grain > 0.5 ? freq * 1.18 : freq * 1.06;

      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.09);

      const dur = grain > 0.5 ? 0.14 : 0.24;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(grain > 0.5 ? 0.11 : 0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    // Playful bubbly scrub fizz when oscillating back and forth
    playScrub(totalCount) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastScrubTime < 0.075) return;
      this.lastScrubTime = now;

      const idx = Math.min(PENTA.length - 1, Math.floor((totalCount / 65) * 10) + 3 + Math.floor(Math.random() * 2));
      const freq = PENTA[idx];

      // Two quick rising micro-bubbles
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.04;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * (0.9 + i * 0.22), t);
        osc.frequency.exponentialRampToValueAtTime(freq * (1.35 + i * 0.2), t + 0.06);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.08, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.1);
      }
    }

    // Juicy faucet tap: warm brass clink + buoyant big-bubble glissando + happy chime
    playFaucetTap(totalCount) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = Math.min(PENTA.length - 4, Math.floor((totalCount / 65) * 9));

      // Warm metallic-wood faucet turn click
      const click = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(420, now);
      click.frequency.exponentialRampToValueAtTime(190, now + 0.045);
      cg.gain.setValueAtTime(0.18, now);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      click.connect(cg);
      cg.connect(this.master);
      click.start(now);
      click.stop(now + 0.06);

      // 3-note ascending happy bubble chord
      const notes = [PENTA[step], PENTA[step + 2], PENTA[step + 3]];
      notes.forEach((f, i) => {
        const t = now + 0.03 + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * 0.88, t);
        osc.frequency.exponentialRampToValueAtTime(f, t + 0.04);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    }

    // Soft ambient bubble pop (used when outer bubbles melt/pop during idle too)
    playSoftPop(volume) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 460 + Math.random() * 520;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.75, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.045);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume || 0.035, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.07);
    }

    // Glass milk bottle gentle clink when Banda-san places one or child taps shelf
    playMilkClink() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      [1567.98, 2349.32].forEach((f, i) => {
        const t = now + i * 0.045;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }

    // Character playful musical voices
    playCharacterVoice(who) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      if (who === 'capybara') {
        // Warm low cozy marimba hum
        [261.63, 329.63].forEach((f, i) => {
          const t = now + i * 0.09;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.14, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t);
          osc.stop(t + 0.28);
        });
      } else if (who === 'penguin') {
        // Cheerful high chirp-chirp!
        [880, 1174.66, 1318.51].forEach((f, i) => {
          const t = now + i * 0.065;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f * 0.9, t);
          osc.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.06);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.12, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t);
          osc.stop(t + 0.14);
        });
      } else if (who === 'turtle') {
        // Gentle warm koto/kalimba two-note nod
        [392.0, 523.25].forEach((f, i) => {
          const t = now + i * 0.12;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.12, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t);
          osc.stop(t + 0.38);
        });
      } else if (who === 'cat') {
        // Sweet gentle upward-downward meow glide
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880.0, now + 0.11);
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.28);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.12, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.34);
      }
    }

    // Sauna opening steam whoosh + warm ascending arpeggio
    playSaunaOpen() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(520, now);
        filter.frequency.exponentialRampToValueAtTime(1600, now + 0.5);
        filter.frequency.exponentialRampToValueAtTime(600, now + 1.4);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.45, now + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.master);
        src.start(now);
        src.stop(now + 1.55);
      }

      [392.0, 440.0, 523.25, 659.25, 783.99].forEach((f, i) => {
        const t = now + 0.15 + i * 0.09;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.13, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.52);
      });
    }

    // Big curling wave whoosh + joyous surfing harp sweep (Milestone 50)
    playWaveSurf() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(360, now);
        lp.frequency.exponentialRampToValueAtTime(1800, now + 0.7);
        lp.frequency.exponentialRampToValueAtTime(420, now + 1.9);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.42, now + 0.5);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);
        src.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        src.start(now);
        src.stop(now + 2.05);
      }

      const sweep = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1318.51];
      sweep.forEach((f, i) => {
        const t = now + 0.08 + i * 0.075;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.13, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    }

    // Milestone / Celebration chime (warm music-box chord)
    playMilestone(isClimax) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const notes = isClimax
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 1046.5, 1318.51]
        : [523.25, 659.25, 783.99, 1046.5];

      notes.forEach((f, i) => {
        const t = now + i * (isClimax ? 0.1 : 0.085);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(isClimax ? 0.15 : 0.12, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (isClimax ? 0.85 : 0.45));
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + (isClimax ? 0.9 : 0.48));
      });
    }
  }

  AWA.SentoAudio = SentoAudio;
})();
