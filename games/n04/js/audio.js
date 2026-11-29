// やさしい WebAudio 合成音（外部ファイルなし）
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math;
  const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

  const A = (N4.audio = {
    ctx: null,
    master: null,
    noiseBuf: null,
    last: {},
    voices: 0,
    maxVoices: 22,
    loops: {},
    ok: false,

    unlock() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this.ctx = new AC();
          const comp = this.ctx.createDynamicsCompressor();
          comp.threshold.value = -18;
          comp.knee.value = 12;
          comp.ratio.value = 4;
          comp.attack.value = 0.004;
          comp.release.value = 0.2;
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 7000; // 鋭い音を避ける
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.55;
          this.master.connect(lp);
          lp.connect(comp);
          comp.connect(this.ctx.destination);
          const len = this.ctx.sampleRate * 2;
          this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = M.random() * 2 - 1;
          this.ok = true;
        }
        if (this.ctx.state !== 'running') this.ctx.resume();
      } catch (e) {
        /* 音が出なくても遊べる */
      }
    },

    can(name, gap) {
      if (!this.ok || this.ctx.state !== 'running') return false;
      if (this.voices > this.maxVoices) return false;
      const t = performance.now();
      if (this.last[name] && t - this.last[name] < (gap || 40)) return false;
      this.last[name] = t;
      return true;
    },

    _track(node, dur) {
      this.voices++;
      setTimeout(() => { this.voices--; }, (dur + 0.1) * 1000);
      return node;
    },

    // エンベロープ付きゲイン
    env(t0, a, peak, d, dest) {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
      g.connect(dest || this.master);
      return g;
    },

    tone(type, f0, f1, t0, a, peak, d, dest, glide) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + (glide || a + d));
      const g = this.env(t0, a, peak, d, dest);
      o.connect(g);
      o.start(t0);
      o.stop(t0 + a + d + 0.05);
      this._track(o, a + d);
      return o;
    },

    noise(t0, dur, ftype, freq, q, peak, a, dest, f1) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = ftype;
      f.frequency.setValueAtTime(freq, t0);
      if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      f.Q.value = q;
      const g = this.env(t0, a || 0.004, peak, dur, dest);
      s.connect(f);
      f.connect(g);
      s.start(t0, M.random() * 1.5);
      s.stop(t0 + dur + 0.05);
      this._track(s, dur);
      return s;
    },

    pan(x) {
      // 画面の左右で少しだけ定位
      if (!this.ctx.createStereoPanner) return this.master;
      const p = this.ctx.createStereoPanner();
      p.pan.value = N4.clamp(((x || 800) - 800) / 1100, -0.6, 0.6);
      p.connect(this.master);
      setTimeout(() => p.disconnect(), 3000);
      return p;
    },

    // ---------- 素材の音 ----------
    crunch(x, size, wet) {
      if (!this.can('crunch', 45)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      size = size || 1;
      if (wet) {
        this.noise(t, 0.16, 'lowpass', 700, 0.8, 0.22 * size, 0.01, out, 300);
        this.tone('sine', 160, 90, t, 0.01, 0.12, 0.12, out);
        return;
      }
      const n = 3 + ((M.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const tt = t + i * (0.018 + M.random() * 0.02);
        this.noise(tt, 0.03 + M.random() * 0.03, 'bandpass', 1300 + M.random() * 1500, 1.3, 0.13 * size, 0.003, out);
      }
      this.tone('sine', 180, 110, t, 0.005, 0.09 * size, 0.06, out);
    },
    crumble(x, n) {
      if (!this.can('crumble', 90)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      n = n || 6;
      for (let i = 0; i < n; i++) {
        this.noise(t + 0.03 + i * 0.035 + M.random() * 0.03, 0.02, 'bandpass', 2200 + M.random() * 1500, 2, 0.06, 0.002, out);
      }
    },
    crackTick(x, k) {
      if (!this.can('crack', 70)) return;
      const t = this.ctx.currentTime;
      this.noise(t, 0.025, 'bandpass', 2600 + (k || 0) * 400, 3, 0.1, 0.002, this.pan(x));
    },
    snap(x) {
      if (!this.can('snap', 60)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.noise(t, 0.07, 'bandpass', 1300, 1.2, 0.17, 0.003, out);
      this.tone('triangle', 420, 160, t, 0.004, 0.1, 0.09, out);
      this.crumble(x, 4);
    },
    chime(x, idx, vol) {
      if (!this.can('chime' + (idx | 0), 60)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      const f = PENTA[N4.clamp(idx | 0, 0, PENTA.length - 1)];
      vol = vol || 1;
      this.tone('sine', f, f, t, 0.004, 0.09 * vol, 0.9, out);
      this.tone('sine', f * 2.76, f * 2.76, t, 0.002, 0.025 * vol, 0.35, out);
      this.tone('triangle', f * 0.5, f * 0.5, t, 0.004, 0.03 * vol, 0.4, out);
    },
    shatter(x) {
      if (!this.can('shatter', 120)) return;
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          this.last['chime' + (7 - i)] = 0;
          this.chime(x, 7 - i * 2 + (M.random() < 0.5 ? 1 : 0), 0.6);
        }, i * 55);
      }
      this.noise(this.ctx.currentTime, 0.12, 'highpass', 3000, 0.7, 0.05, 0.003, this.pan(x));
    },
    boing(x, pitch) {
      if (!this.can('boing', 50)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      const f = 260 * (pitch || 1);
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * 1.6, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
      o.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.16);
      o.frequency.exponentialRampToValueAtTime(f * 0.9, t + 0.26);
      const g = this.env(t, 0.006, 0.16, 0.28, out);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.35);
      this._track(o, 0.3);
      this.noise(t, 0.06, 'lowpass', 500, 1, 0.08, 0.004, out);
    },
    squish(x) {
      if (!this.can('squish', 60)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.noise(t, 0.12, 'bandpass', 700, 2.5, 0.12, 0.01, out, 1400);
      this.tone('sine', 300, 520, t, 0.01, 0.05, 0.1, out);
    },
    poof(x) {
      if (!this.can('poof', 60)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.noise(t, 0.2, 'lowpass', 600, 0.7, 0.2, 0.02, out, 200);
      this.tone('sine', 140, 100, t, 0.01, 0.06, 0.14, out);
    },
    plip(x, pitch) {
      if (!this.can('plip', 70)) return;
      const t = this.ctx.currentTime;
      const f = 700 * (pitch || 1) * (0.9 + M.random() * 0.3);
      this.tone('sine', f, f * 2.1, t, 0.003, 0.06, 0.08, this.pan(x), 0.05);
    },
    blop(x) {
      if (!this.can('blop', 120)) return;
      const t = this.ctx.currentTime;
      this.tone('sine', 220, 90, t, 0.005, 0.12, 0.16, this.pan(x));
    },
    petta(x) {
      if (!this.can('petta', 60)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.noise(t, 0.08, 'lowpass', 900, 1, 0.2, 0.004, out);
      this.tone('sine', 190, 120, t, 0.004, 0.14, 0.1, out);
      this.tone('sine', 880, 1320, t + 0.06, 0.01, 0.04, 0.18, out);
    },
    tick(x, mat) {
      if (!this.can('tick', 35)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      if (mat === 'candy') this.tone('sine', 1800 + M.random() * 600, 0, t, 0.002, 0.03, 0.12, out);
      else if (mat === 'soft') this.noise(t, 0.05, 'lowpass', 400, 1, 0.08, 0.004, out);
      else this.tone('triangle', 500 + M.random() * 300, 300, t, 0.002, 0.05, 0.05, out);
    },
    knock(x) {
      if (!this.can('knock', 70)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.tone('sine', 230, 160, t, 0.003, 0.18, 0.12, out);
      this.noise(t, 0.04, 'bandpass', 900, 2, 0.12, 0.002, out);
    },
    doorKnock(x) {
      this.last.knock = 0;
      this.knock(x);
      setTimeout(() => { this.last.knock = 0; this.knock(x); }, 170);
    },
    lick(x) {
      if (!this.can('lick', 90)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.tone('sine', 700, 1250, t, 0.02, 0.06, 0.16, out);
      this.noise(t, 0.1, 'bandpass', 3000, 3, 0.03, 0.02, out);
    },
    sparkle(x) {
      if (!this.can('sparkle', 80)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      for (let i = 0; i < 3; i++) {
        const f = PENTA[5 + ((M.random() * 4) | 0)] * 1.0;
        this.tone('sine', f, f, t + i * 0.06, 0.003, 0.035, 0.3, out);
      }
    },
    pop(x) {
      if (!this.can('pop', 80)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.noise(t, 0.05, 'bandpass', 1100, 1, 0.12, 0.003, out);
      this.tone('sine', 600, 200, t, 0.003, 0.09, 0.08, out);
    },
    whoosh(x) {
      if (!this.can('whoosh', 300)) return;
      const t = this.ctx.currentTime;
      this.noise(t, 0.5, 'bandpass', 400, 0.8, 0.07, 0.2, this.pan(x), 1200);
    },
    thud(x, k) {
      if (!this.can('thud', 60)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.tone('sine', 120, 70, t, 0.004, 0.14 * (k || 1), 0.15, out);
      this.noise(t, 0.05, 'lowpass', 600, 1, 0.08 * (k || 1), 0.003, out);
    },
    arpeggio(x, up) {
      if (!this.can('arp', 400)) return;
      const seq = up === false ? [7, 5, 3, 1] : [2, 4, 5, 7];
      seq.forEach((n, i) => setTimeout(() => { this.last['chime' + n] = 0; this.chime(x, n, 0.8); }, i * 110));
    },
    fanfare() {
      if (!this.can('fanfare', 1500)) return;
      [0, 2, 4, 5, 7].forEach((n, i) => setTimeout(() => { this.last['chime' + n] = 0; this.chime(800, n, 0.9); }, i * 120));
    },

    // ---------- 生き物の声 ----------
    chirp(x, kind) {
      if (!this.can('chirp', 180)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      const base = 2400 + M.random() * 700;
      const n = kind === 'one' ? 1 : 2 + ((M.random() * 2) | 0);
      for (let i = 0; i < n; i++) {
        const tt = t + i * 0.11;
        const o = this.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(base, tt);
        o.frequency.exponentialRampToValueAtTime(base * 1.35, tt + 0.03);
        o.frequency.exponentialRampToValueAtTime(base * 0.85, tt + 0.07);
        const g = this.env(tt, 0.006, 0.035, 0.07, out);
        o.connect(g);
        o.start(tt);
        o.stop(tt + 0.1);
        this._track(o, 0.1);
      }
    },
    flutter(x) {
      if (!this.can('flutter', 200)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      for (let i = 0; i < 4; i++) this.noise(t + i * 0.05, 0.035, 'lowpass', 900, 0.8, 0.05, 0.004, out);
    },
    // ジンジャーちゃんの声（ことばではなく、ハミング）
    voice(kind, x) {
      if (!this.can('voice', 350)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      const bus = this.ctx.createBiquadFilter();
      bus.type = 'lowpass';
      bus.frequency.value = 2200;
      bus.connect(out);
      setTimeout(() => bus.disconnect(), 2500);
      const hum = (f0, f1, st, d, vol, type, vib) => {
        const o = this.ctx.createOscillator();
        o.type = type || 'triangle';
        o.frequency.setValueAtTime(f0, t + st);
        o.frequency.exponentialRampToValueAtTime(f1, t + st + d);
        if (vib) {
          const l = this.ctx.createOscillator(), lg = this.ctx.createGain();
          l.frequency.value = 7;
          lg.gain.value = f0 * 0.03;
          l.connect(lg);
          lg.connect(o.frequency);
          l.start(t + st);
          l.stop(t + st + d + 0.05);
        }
        const g = this.env(t + st, 0.03, vol, d, bus);
        o.connect(g);
        o.start(t + st);
        o.stop(t + st + d + 0.08);
        this._track(o, d);
      };
      switch (kind) {
        case 'joy': hum(620, 880, 0, 0.12, 0.08); hum(780, 1050, 0.14, 0.16, 0.08); break;
        case 'love': hum(700, 950, 0, 0.3, 0.07, 'sine', true); break;
        case 'yum': hum(420, 470, 0, 0.14, 0.08, 'sine'); hum(430, 500, 0.2, 0.2, 0.08, 'sine'); break;
        case 'surprise': hum(500, 1150, 0, 0.12, 0.09); break;
        case 'angry': hum(330, 260, 0, 0.35, 0.07, 'sawtooth'); break;
        case 'sad': hum(720, 380, 0, 0.6, 0.06, 'sine', true); break;
        case 'scared': hum(800, 700, 0, 0.3, 0.05, 'sine', true); hum(780, 650, 0.33, 0.25, 0.04, 'sine', true); break;
        case 'giggle': for (let i = 0; i < 3; i++) hum(820 + i * 40, 720, i * 0.1, 0.07, 0.07); break;
        case 'proud': hum(520, 660, 0, 0.12, 0.07); hum(660, 990, 0.15, 0.22, 0.07); break;
        case 'dizzy': hum(600, 400, 0, 0.25, 0.05, 'sine', true); hum(420, 640, 0.25, 0.25, 0.05, 'sine', true); break;
        case 'sleepy': hum(420, 300, 0, 0.5, 0.05, 'sine'); break;
        case 'hum': hum(620, 660, 0, 0.18, 0.05, 'sine'); hum(700, 620, 0.22, 0.2, 0.05, 'sine'); hum(780, 840, 0.46, 0.25, 0.05, 'sine'); break;
        case 'wave': hum(700, 900, 0, 0.18, 0.06, 'sine'); break;
        case 'worried': hum(600, 520, 0, 0.2, 0.05, 'sine'); hum(560, 600, 0.24, 0.24, 0.05, 'sine'); break;
        case 'cold': hum(500, 470, 0, 0.4, 0.05, 'sine', true); break;
        default: hum(600, 700, 0, 0.15, 0.05, 'sine');
      }
    },
    woof(x, kind) {
      if (!this.can('woof', 300)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      if (kind === 'whine') {
        this.tone('sine', 900, 1250, t, 0.03, 0.05, 0.4, out);
        return;
      }
      if (kind === 'happy') {
        this.tone('sine', 700, 1100, t, 0.02, 0.05, 0.14, out);
        this.tone('sine', 760, 1200, t + 0.18, 0.02, 0.05, 0.14, out);
        return;
      }
      this.noise(t, 0.09, 'bandpass', 700, 2, 0.12, 0.01, out);
      this.tone('triangle', 420, 280, t, 0.01, 0.09, 0.1, out);
    },
    critter(x) {
      if (!this.can('critter', 250)) return;
      const t = this.ctx.currentTime, out = this.pan(x);
      this.tone('sine', 900, 1300, t, 0.01, 0.05, 0.1, out);
      this.tone('sine', 1100, 1500, t + 0.14, 0.01, 0.05, 0.1, out);
    },

    // ---------- 環境音（ループ） ----------
    loop(name, level, ftype, freq, q) {
      if (!this.ok) return;
      let L = this.loops[name];
      if (!L) {
        if (level < 0.002) return;
        const s = this.ctx.createBufferSource();
        s.buffer = this.noiseBuf;
        s.loop = true;
        const f = this.ctx.createBiquadFilter();
        f.type = ftype;
        f.frequency.value = freq;
        f.Q.value = q;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        s.connect(f);
        f.connect(g);
        g.connect(this.master);
        s.start();
        L = this.loops[name] = { s, f, g };
      }
      L.g.gain.setTargetAtTime(level, this.ctx.currentTime, 0.4);
    },
    musicNote(i, vol) {
      if (!this.can('music', 200)) return;
      const t = this.ctx.currentTime;
      const f = PENTA[N4.clamp(i | 0, 0, PENTA.length - 1)];
      this.tone('sine', f, f, t, 0.01, 0.03 * (vol || 1), 1.4, this.master);
      this.tone('sine', f * 2, f * 2, t, 0.01, 0.008 * (vol || 1), 0.8, this.master);
    },
  });
})();
