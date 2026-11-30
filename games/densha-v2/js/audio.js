/**
 * Gentle procedural WebAudio soundscape for 5-year-old players.
 * Starts cleanly on the very first touch/click (iPad Safari safe).
 * Warm music-box/marimba tones, cozy wooden-train steam whistle,
 * soft mechanical coupler "ガシャン", and ascending scale that reflects train length!
 */

// Joyful C-major pentatonic scale spanning 3 octaves (Hz)
const PENTATONIC = [
  261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);

      // Pre-bake soft pink-ish noise buffer for gentle steam puffs & coupler click
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 0.45;
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    } catch {
      // Ignore audio init errors in restricted environments
    }
  }

  _playTone(freq, startTime, duration, volume = 0.18, type = 'sine', slideTo = null) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  // Coupling "ガシャン!" + ascending scale note based on total car count + car-type accent
  playCouple(totalCars, carKind) {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Cozy wooden-metallic coupler "ガシャン"
    const clackOsc = this.ctx.createOscillator();
    const clackGain = this.ctx.createGain();
    clackOsc.type = 'triangle';
    clackOsc.frequency.setValueAtTime(165, now);
    clackOsc.frequency.exponentialRampToValueAtTime(58, now + 0.085);
    clackGain.gain.setValueAtTime(0.28, now);
    clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    clackOsc.connect(clackGain);
    clackGain.connect(this.master);
    clackOsc.start(now);
    clackOsc.stop(now + 0.11);

    // Metallic snap click
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 2.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.22, now + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      src.start(now + 0.01);
      src.stop(now + 0.09);
    }

    // 2. Ascending musical chime reflecting total car count!
    // Pitch gently climbs with totalCars so the child hears growth
    const baseStep = Math.min(PENTATONIC.length - 3, Math.floor((totalCars - 3) * 0.28));
    const melodicOffset = (totalCars - 3) % 3;
    const idx = Math.min(PENTATONIC.length - 1, baseStep + melodicOffset);
    const f = PENTATONIC[idx];

    this._playTone(f, now + 0.03, 0.42, 0.2, 'sine');
    this._playTone(f * 2.0, now + 0.035, 0.22, 0.06, 'triangle');

    // 3. Whimsical car-type sonic accent
    if (carKind === 'piano') {
      this._playTone(f * 1.25, now + 0.1, 0.34, 0.12, 'triangle');
      this._playTone(f * 1.5, now + 0.17, 0.36, 0.12, 'sine');
    } else if (carKind === 'flower' || carKind === 'carousel') {
      this._playTone(f * 1.5, now + 0.08, 0.35, 0.1, 'sine');
      this._playTone(f * 2.0, now + 0.15, 0.3, 0.08, 'sine');
    } else if (carKind === 'giraffe' || carKind === 'elephant') {
      this._playTone(f * 0.75, now + 0.09, 0.2, 0.12, 'triangle', f * 1.12);
    } else if (carKind === 'bell') {
      this._playTone(f * 2.0, now + 0.05, 0.55, 0.11, 'sine');
    }
  }

  // Soft steam puff chug synced to wheel rotation
  playChug(speedNorm = 0.5) {
    if (!this.unlocked || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 520 + speedNorm * 380;
    lp.Q.value = 1.1;

    const gain = this.ctx.createGain();
    const vol = 0.032 + speedNorm * 0.025;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.14);
  }

  // Warm wooden train steam whistle ("mellow" | "peppy" | "celebrate")
  playWhistle(style = 'mellow') {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;

    const blow = (t0, dur, baseHz, vol = 0.11) => {
      // Classic warm 3-pipe wooden train whistle chord (1 : 1.25 : 1.5)
      const ratios = [1.0, 1.25, 1.5];
      for (let i = 0; i < ratios.length; i++) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(baseHz * ratios[i] * 0.97, t0);
        osc.frequency.linearRampToValueAtTime(baseHz * ratios[i], t0 + 0.06);
        osc.frequency.setValueAtTime(baseHz * ratios[i], t0 + dur - 0.08);
        osc.frequency.linearRampToValueAtTime(baseHz * ratios[i] * 0.96, t0 + dur);

        const v = vol * (i === 0 ? 1.0 : 0.62);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(v, t0 + 0.05);
        gain.gain.setValueAtTime(v * 0.9, t0 + dur - 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      }
    };

    if (style === 'peppy') {
      blow(now, 0.18, 523.25, 0.11);
      blow(now + 0.24, 0.22, 587.33, 0.12);
    } else if (style === 'celebrate') {
      blow(now, 0.3, 523.25, 0.13);
      blow(now + 0.36, 0.62, 587.33, 0.14);
    } else {
      blow(now, 0.62, 440.0, 0.1);
    }
  }

  // Cheerful miniature Station Departure Bell (発車ベル) on long-press!
  playDepartureBell() {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 783.99, 880.0, 1046.5, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.115;
      this._playTone(f, t, 0.45, 0.16, 'sine');
      this._playTone(f * 2.0, t, 0.22, 0.045, 'sine');
    });
  }

  // Gentle miniature brass railroad crossing bell ("カン、カン")
  playCrossingDing() {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (let k = 0; k < 2; k++) {
      const t = now + k * 0.28;
      this._playTone(1396.9, t, 0.24, 0.05, 'sine');
      this._playTone(2093.0, t, 0.14, 0.025, 'sine');
    }
  }

  // Joyful milestone fanfare (8, 16, 24, 36, 50 cars)
  playMilestoneFanfare(milestone) {
    if (!this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const chords =
      milestone >= 50
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5];
    chords.forEach((f, idx) => {
      const t = now + idx * 0.1;
      this._playTone(f, t, 0.72, 0.15, 'sine');
      this._playTone(f * 1.5, t + 0.02, 0.48, 0.05, 'triangle');
    });
  }
}
