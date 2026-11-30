(function (global) {
  'use strict';

  // WebAudio gentle stained-glass bell & crystal harp sound engine
  // Starts automatically on first user gesture (iPad Safari safe)
  const NijiAudio = {
    ctx: null,
    master: null,
    delayNode: null,
    unlocked: false,
    lastRainSoundTime: 0
  };

  // Lush Lydian / pentatonic crystal scale (Hz) across multiple octaves
  // C4, D4, E4, F#4, G4, A4, B4, C5, D5, E5, G5, A5, B5, C6, D6, E6, G6
  const SCALE_WARM = [
    261.63, 293.66, 329.63, 392.00, 440.00,
    523.25, 587.33, 659.25, 783.99, 880.00,
    1046.50, 1174.66, 1318.51, 1567.98, 1760.00
  ];
  const SCALE_COOL = [
    246.94, 293.66, 329.63, 369.99, 440.00,
    493.88, 587.33, 659.25, 739.99, 880.00,
    987.77, 1174.66, 1318.51, 1479.98, 1760.00
  ];

  NijiAudio.unlock = function () {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;

      // Subtle cathedral glass echo
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.24;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.26;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;

      this.delayNode.connect(lp);
      lp.connect(fb);
      fb.connect(this.delayNode);
      lp.connect(this.master);

      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(function () {});
    }
    this.unlocked = true;
  };

  // Single crystal glass bell voice with soft harmonic shimmer
  NijiAudio._bellVoice = function (freq, startTime, duration, volume, brightness) {
    if (!this.ctx || !this.unlocked) return;
    const t = startTime || this.ctx.currentTime;
    const dur = duration || 1.6;
    const vol = volume || 0.14;
    const br = brightness !== undefined ? brightness : 0.6;

    // Fundamental sine
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t);

    // Glass bell overtone (gentle 2x + 3x crystalline partial)
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.002, t);

    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3.005, t);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.linearRampToValueAtTime(vol, t + 0.014);
    g1.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(vol * 0.28 * br, t + 0.009);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.55);

    const g3 = this.ctx.createGain();
    g3.gain.setValueAtTime(0.0001, t);
    g3.gain.linearRampToValueAtTime(vol * 0.14 * br, t + 0.006);
    g3.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.32);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);

    g1.connect(this.master);
    g2.connect(this.master);
    g3.connect(this.master);
    g1.connect(this.delayNode);
    g2.connect(this.delayNode);

    osc1.start(t);
    osc2.start(t);
    osc3.start(t);
    osc1.stop(t + dur + 0.05);
    osc2.stop(t + dur * 0.6 + 0.05);
    osc3.stop(t + dur * 0.38 + 0.05);
  };

  // Play rainbow arc chime: pitch rises with arcCount, chord thickens with arcCount!
  NijiAudio.playArcChime = function (arcCount, warmth, isThick, isRainBoosted) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const scale = warmth >= 0.5 ? SCALE_WARM : SCALE_COOL;
    // Gentle ascending progression with arcCount (loops smoothly into higher sparkle)
    const idx = Math.min(scale.length - 1, Math.floor((arcCount - 2) * 0.45) % scale.length);
    const rootFreq = scale[idx];
    const br = isRainBoosted ? 1.0 : 0.68;

    // Base voice
    this._bellVoice(rootFreq, now, isThick ? 2.4 : 1.7, isThick ? 0.17 : 0.14, br);

    // Thick chord progression as arcs accumulate
    if (arcCount >= 4 || isThick) {
      const thirdIdx = Math.min(scale.length - 1, idx + 2);
      this._bellVoice(scale[thirdIdx], now + 0.045, 1.8, 0.10, br);
    }
    if (arcCount >= 10 || isThick) {
      const fifthIdx = Math.min(scale.length - 1, idx + 4);
      this._bellVoice(scale[fifthIdx], now + 0.09, 2.0, 0.09, br);
    }
    if (arcCount >= 20 || isRainBoosted) {
      // Shimmering high octave glass glint
      const octFreq = Math.min(2400, rootFreq * 2);
      this._bellVoice(octFreq, now + 0.13, 1.5, 0.075, 1.0);
    }
    if (isThick) {
      // Deep warm cathedral bass bell
      this._bellVoice(rootFreq * 0.5, now, 2.6, 0.15, 0.45);
    }
    if (arcCount >= 35) {
      const ninthIdx = Math.min(scale.length - 1, idx + 6);
      this._bellVoice(scale[ninthIdx], now + 0.17, 2.1, 0.065, 0.95);
    }
  };

  // Gentle glass raindrop patter during downward drag
  NijiAudio.playRaindrop = function (xNorm) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    if (now - this.lastRainSoundTime < 0.055) return;
    this.lastRainSoundTime = now;

    const scale = SCALE_COOL;
    const idx = 5 + Math.floor(NijiMath.clamp(xNorm, 0, 0.99) * 8);
    const freq = scale[Math.min(scale.length - 1, idx)] * (0.98 + Math.random() * 0.04);
    this._bellVoice(freq, now, 0.45, 0.055, 0.85);
  };

  // Cute animal hop / giggle voice
  NijiAudio.playAnimalChirp = function (kind) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const base = kind === 'bear' ? 330 : kind === 'fox' ? 520 : kind === 'rabbit' ? 660 : 587;
    this._bellVoice(base, now, 0.35, 0.08, 0.7);
    this._bellVoice(base * 1.25, now + 0.08, 0.45, 0.075, 0.85);
  };

  // Water splash shimmer (river tap or animal slide splash)
  NijiAudio.playSplash = function () {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 783.99, 1046.50, 1318.51];
    for (let i = 0; i < notes.length; i++) {
      this._bellVoice(notes[i] * (0.97 + Math.random() * 0.06), now + i * 0.042, 0.55, 0.055, 0.95);
    }
  };

  // Cottage window warm bell
  NijiAudio.playWindowLight = function () {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    this._bellVoice(659.25, now, 0.7, 0.06, 0.75);
    this._bellVoice(880.0, now + 0.07, 0.9, 0.055, 0.85);
  };

  // Joyful milestone crystal harp fanfare (for 3, 10, 18, 28, 40)
  NijiAudio.playMilestone = function (milestone) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    let notes;
    if (milestone === 3) {
      notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    } else if (milestone === 10) {
      notes = [329.63, 440.0, 523.25, 659.25, 880.0, 1046.5];
    } else if (milestone === 18) {
      notes = [293.66, 392.0, 493.88, 587.33, 783.99, 1174.66];
    } else if (milestone === 28) {
      notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51];
    } else {
      // Grand 40 festival cathedral fanfare
      notes = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
    }
    for (let i = 0; i < notes.length; i++) {
      this._bellVoice(notes[i], now + i * 0.075, 2.2, 0.11, 0.95);
    }
  };

  // Subtle idle breeze glass chime (very soft)
  NijiAudio.playGentleBreeze = function () {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const idx = 7 + Math.floor(Math.random() * 6);
    this._bellVoice(SCALE_WARM[idx], now, 1.5, 0.028, 0.6);
  };

  global.NijiAudio = NijiAudio;
})(window);
