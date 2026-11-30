(function () {
  const Hana = (window.Hana = window.Hana || {});
  const M = Hana.Math;

  // Dreamy major pentatonic notes spanning gentle warm marimba/celesta range (C4 upward)
  const PENTATONIC_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33];

  class ClayAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
      this.unlocked = false;
      this.lastStrokeSound = 0;
      this.lastRainDrop = 0;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;
        this.master.connect(this.ctx.destination);

        // Pre-build 1.2s soft pink-ish noise buffer for soil stroke & gentle rain
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 1.2);
        this.noiseBuf = this.ctx.createBuffer(1, len, sr);
        const d = this.noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          d[i] = (b0 + b1 + b2 + white * 0.08) * 1.5;
        }
        this.unlocked = true;
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (e) {
        // Ignore audio errors on restricted devices
      }
    }

    midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    playTone(freq, duration, volume, type, delay, harmonicRatio) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.03);

      if (harmonicRatio) {
        const hOsc = this.ctx.createOscillator();
        const hGain = this.ctx.createGain();
        hOsc.type = 'triangle';
        hOsc.frequency.setValueAtTime(freq * harmonicRatio, now);
        hGain.gain.setValueAtTime(0.0001, now);
        hGain.gain.linearRampToValueAtTime(volume * 0.28, now + 0.01);
        hGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);
        hOsc.connect(hGain);
        hGain.connect(this.master);
        hOsc.start(now);
        hOsc.stop(now + duration * 0.6 + 0.02);
      }
    }

    // Main bloom sound: climbs gently in pitch as total flowers increase!
    playBloom(totalCount, species, warmth, isNight) {
      this.unlock();
      if (!this.ctx || this.ctx.state !== 'running') return;

      // Pitch climbs smoothly with totalCount so the child hears growth
      const baseIndex = Math.floor((totalCount - 1) / 3) % PENTATONIC_SEMITONES.length;
      const stepWithin = (totalCount - 1) % 3;
      const semitone = PENTATONIC_SEMITONES[M.clamp(baseIndex + stepWithin, 0, PENTATONIC_SEMITONES.length - 1)];
      const baseMidi = (isNight ? 57 : 60) + semitone; // Warm A3/C4 climbing up to A6
      const freq = this.midiToFreq(M.clamp(baseMidi, 55, 93));

      // Soft clay "bloop/pop" attack
      const now = this.ctx.currentTime;
      const pop = this.ctx.createOscillator();
      const popG = this.ctx.createGain();
      pop.type = 'sine';
      pop.frequency.setValueAtTime(freq * 0.55, now);
      pop.frequency.exponentialRampToValueAtTime(freq * 1.05, now + 0.075);
      popG.gain.setValueAtTime(0.0001, now);
      popG.gain.linearRampToValueAtTime(0.14, now + 0.012);
      popG.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      pop.connect(popG);
      popG.connect(this.master);
      pop.start(now);
      pop.stop(now + 0.13);

      // Species-colored gentle marimba / kalimba / celesta note
      const isSparkly = species === 'star' || species === 'nightWhite' || species === 'hydrangea';
      const wave = isSparkly ? 'sine' : 'triangle';
      const harm = isSparkly ? 3.0 : 2.0;
      const dur = 0.55 + warmth * 0.35;
      this.playTone(freq, dur, 0.22, wave, 0.015, harm);

      // Warmed big flower gets a joyful fifth sparkle chime!
      if (warmth > 0.35) {
        this.playTone(freq * 1.498, 0.48, 0.11 * warmth, 'sine', 0.07, 2.0);
      }
      if (species === 'nightWhite') {
        this.playTone(freq * 2.0, 0.85, 0.10, 'sine', 0.09);
      }
    }

    // Cozy tactile earth-petting sound
    playSoilStroke(warmth) {
      this.unlock();
      if (!this.ctx || this.ctx.state !== 'running' || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastStrokeSound < 0.13) return;
      this.lastStrokeSound = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 320 + warmth * 280;
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now, Math.random() * 0.6, 0.22);

      // Soft warm kalimba hum rising with soil warmth
      const humFreq = this.midiToFreq(52 + Math.floor(warmth * 9));
      this.playTone(humFreq, 0.26, 0.055, 'sine', 0.0);
    }

    // Gentle pitter-patter clay raindrop
    playRainDrop() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastRainDrop < 0.095) return;
      this.lastRainDrop = now;

      const pent = [74, 76, 79, 81, 86, 88];
      const note = pent[(Math.random() * pent.length) | 0];
      const f = this.midiToFreq(note);

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.045);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playBunnyHop() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.11);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playMoleGiggle() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      this.playTone(330, 0.11, 0.075, 'triangle', 0);
      this.playTone(415, 0.13, 0.075, 'triangle', 0.08);
    }

    playBirdChirp(isChick) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const base = isChick ? 1320 : 940;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.28, t + 0.065);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(isChick ? 0.055 : 0.075, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.11);
      }
    }

    // Milestone celebrations (10, 18, 25, 35, 45, 60)
    playMilestone(level) {
      this.unlock();
      if (!this.ctx || this.ctx.state !== 'running') return;
      let notes;
      if (level === 10) {
        notes = [64, 67, 72, 76]; // Hive warmth
      } else if (level === 18) {
        notes = [67, 71, 74, 79]; // Bird nest
        setTimeout(() => this.playBirdChirp(false), 380);
      } else if (level === 25) {
        notes = [60, 64, 67, 71, 76]; // Golden sunset
      } else if (level === 35) {
        notes = [69, 72, 76, 81, 76]; // Starry night lullaby
      } else if (level === 45) {
        notes = [72, 76, 79, 84]; // Baby chicks hatch!
        setTimeout(() => this.playBirdChirp(true), 240);
        setTimeout(() => this.playBirdChirp(true), 460);
      } else {
        // 60: Cloud-top flower meadow fanfare!
        notes = [60, 64, 67, 72, 76, 79, 84, 88];
      }
      notes.forEach((m, i) => {
        const f = this.midiToFreq(m);
        this.playTone(f, 0.95, 0.14, 'sine', i * 0.11, 2.0);
      });
    }
  }

  Hana.Audio = ClayAudio;
})();
