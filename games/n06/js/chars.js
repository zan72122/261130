'use strict';
/* キャラクター：雲のお客さん（髪の毛のシミュレーション）と太陽の床屋さん */
(function () {
  const TAU = U.TAU;
  const INK = '#3d302c';
  const EXPR = {
    content: { eye: 'smile', mouth: 'smile', blush: 0.55 },
    happy: { eye: 'smile', mouth: 'grin', blush: 0.85, bounce: 1, hands: 'up' },
    giggle: { eye: 'squeeze', mouth: 'laugh', blush: 0.95, shake: 1, hands: 'mouth' },
    surprised: { eye: 'wide', mouth: 'o', brow: 'up', blush: 0.45, hop: 1 },
    delighted: { eye: 'sparkle', mouth: 'grin', blush: 0.95, bounce: 1, hands: 'up' },
    sad: { eye: 'sad', mouth: 'wobble', brow: 'worried', blush: 0.3, tears: 1 },
    grumpy: { eye: 'angry', mouth: 'pout', brow: 'angry', blush: 1.0, puff: 1 },
    bothered: { eye: 'open', mouth: 'blow', brow: 'worried', blush: 0.5 },
    sleep: { eye: 'sleep', mouth: 'o', blush: 0.5, zzz: 1 },
    shy: { eye: 'smile', mouth: 'wobble', blush: 1.25, sweat: 1, hands: 'head' },
    sneezePre: { eye: 'squeeze', mouth: 'o', blush: 0.75, brow: 'up' },
    sneeze: { eye: 'squeeze', mouth: 'laugh', blush: 0.75, shake: 1 },
    relaxed: { eye: 'sleep', mouth: 'smile', blush: 0.95 },
    proud: { eye: 'wink', mouth: 'grin', blush: 0.75, hands: 'up' },
    curious: { eye: 'open', mouth: 'o', blush: 0.5 },
    boop: { eye: 'wide', mouth: 'o', blush: 1.0, hop: 1 },
    wave: { eye: 'smile', mouth: 'grin', blush: 0.75, hands: 'wave' },
    clap: { eye: 'smile', mouth: 'grin', blush: 0.85, hands: 'clap' },
    puzzled: { eye: 'open', mouth: 'flat', brow: 'tilt', tilt: 0.2 },
    wipe: { eye: 'squeeze', mouth: 'wobble', blush: 0.5, hands: 'eyes', tears: 1 },
  };
  window.EXPR = EXPR;

  // ---------- 顔の描画（共通） ----------
  function drawFace(ctx, f, s, t, extra = {}) {
    const ink = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const ex = 36, ey = 16, lk = f.look || [0, 0];
    // ほっぺ
    const bl = f.blush ?? 0.5, puff = f.puff ? 1.25 : 1;
    if (bl > 0.02) for (const sx of [-1, 1]) {
      const gr = ctx.createRadialGradient(sx * 62, 42, 1, sx * 62, 42, 20 * puff);
      gr.addColorStop(0, `rgba(${extra.cheek || '244,150,162'},${Math.min(0.85, bl * 0.62)})`); gr.addColorStop(1, `rgba(${extra.cheek || '244,150,162'},0)`);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(sx * 62, 42, 22 * puff, 15 * puff, 0, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 3.4;
    const eye = f.blink > 0.5 && f.eye !== 'sleep' && f.eye !== 'smile' && f.eye !== 'squeeze' ? 'blink' : f.eye;
    for (const sx of [-1, 1]) {
      const x = sx * ex, y = ey;
      let e = eye; if (e === 'wink') e = sx < 0 ? 'open' : 'smile';
      ctx.beginPath();
      if (e === 'smile') { ctx.arc(x, y + 4, 10, Math.PI + 0.45, TAU - 0.45); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - sx * 9, y + 1); ctx.lineTo(x - sx * 13, y - 2); ctx.stroke(); ctx.lineWidth = 3.4; }
      else if (e === 'sleep') { ctx.arc(x, y - 4, 10, 0.45, Math.PI - 0.45); ctx.stroke(); }
      else if (e === 'blink') { ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.stroke(); }
      else if (e === 'squeeze') { ctx.moveTo(x + sx * 8, y - 7); ctx.lineTo(x - sx * 4, y); ctx.lineTo(x + sx * 8, y + 7); ctx.stroke(); }
      else if (e === 'sparkle') {
        const p = T.starPts(x, y, 11, 4.5, 4, 0); ctx.fillStyle = '#fff4c2'; ctx.beginPath(); p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 3.4; ctx.fillStyle = ink;
      } else {
        const big = e === 'wide' ? 1.35 : 1; const rx = 5.4 * big, ry = 6.6 * big;
        ctx.ellipse(x + lk[0] * 3, y + lk[1] * 2, rx, ry, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + lk[0] * 3 - 1.8 * big, y + lk[1] * 2 - 2.4 * big, 1.9 * big, 0, TAU); ctx.fill(); ctx.fillStyle = ink;
        if (e === 'sad') { ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y + 1, 9, 0.3, Math.PI - 0.3); ctx.stroke(); ctx.lineWidth = 3.4; }
      }
    }
    // まゆ
    if (f.brow) {
      ctx.lineWidth = 2.6;
      for (const sx of [-1, 1]) {
        const x = sx * ex, y = ey - 17; ctx.beginPath();
        if (f.brow === 'up') { ctx.arc(x, y + 4, 9, Math.PI + 0.6, TAU - 0.6); }
        else if (f.brow === 'worried') { ctx.moveTo(x - sx * 8, y - 4 + 0); ctx.lineTo(x + sx * 7, y + 3); ctx.moveTo(x - sx * 8, y - 4); }
        else if (f.brow === 'angry') { ctx.moveTo(x - sx * 9, y + 4); ctx.lineTo(x + sx * 7, y - 3); }
        else if (f.brow === 'tilt') { if (sx > 0) { ctx.arc(x, y + 2, 9, Math.PI + 0.6, TAU - 0.6); } else { ctx.moveTo(x - 7, y + 2); ctx.lineTo(x + 7, y + 2); } }
        ctx.stroke();
      }
      ctx.lineWidth = 3.4;
    }
    // 口
    const my = 44; const m = f.mouth; ctx.beginPath();
    if (m === 'smile') { ctx.arc(0, my - 6, 9, 0.5, Math.PI - 0.5); ctx.stroke(); }
    else if (m === 'grin') { ctx.moveTo(-10, my - 2); ctx.quadraticCurveTo(0, my + 14, 10, my - 2); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e88a94'; ctx.beginPath(); ctx.ellipse(0, my + 5, 4.5, 2.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = ink; }
    else if (m === 'laugh') { ctx.moveTo(-12, my - 4); ctx.quadraticCurveTo(0, my + 20, 12, my - 4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e88a94'; ctx.beginPath(); ctx.ellipse(0, my + 8, 6, 3.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = ink; }
    else if (m === 'o') { const o = 1 + Math.sin(t * 3) * 0.08; ctx.ellipse(0, my, 5 * o, 6.5 * o, 0, 0, TAU); ctx.fill(); }
    else if (m === 'frown') { ctx.arc(0, my + 8, 9, Math.PI + 0.6, TAU - 0.6); ctx.stroke(); }
    else if (m === 'pout') { ctx.moveTo(-6, my - 2); ctx.quadraticCurveTo(-1, my + 2, -2, my + 4); ctx.quadraticCurveTo(-1, my + 7, 5, my + 9); ctx.stroke(); }
    else if (m === 'flat') { ctx.moveTo(-7, my); ctx.lineTo(7, my + 1); ctx.stroke(); }
    else if (m === 'wobble') { ctx.moveTo(-10, my + 2); ctx.quadraticCurveTo(-5, my - 3, 0, my + 1); ctx.quadraticCurveTo(5, my + 4, 10, my - 1); ctx.stroke(); }
    else if (m === 'blow') { ctx.ellipse(4, my - 2, 4, 3.4, 0, 0, TAU); ctx.fill(); }
    // 汗
    if (f.sweat) { ctx.fillStyle = 'rgba(150,200,235,0.9)'; ctx.beginPath(); const sy = 0 + Math.sin(t * 2) * 2; ctx.moveTo(92, -20 + sy); ctx.quadraticCurveTo(100, -4 + sy, 92, 0 + sy); ctx.quadraticCurveTo(84, -4 + sy, 92, -20 + sy); ctx.fill(); ctx.fillStyle = ink; }
  }
  window.drawFace = drawFace;

  // ---------- 雲のお客さん ----------
  let NEXT_ID = 1;
  class Cloudling {
    constructor(key, style) {
      this.id = NEXT_ID++; this.key = key; this.T = TYPES[key];
      this.x = 1700; this.y = 300; this.s = 0.5; this.state = 'arrive';
      this.outline = T.circlesOutline(this.T.circles, 160);
      this.face = { eye: 'smile', mouth: 'smile', blush: 0.5, blink: 0, look: [0, 0] };
      this.expr = ''; this.exprT = 0; this.mood = { content: 0.3, sad: -0.7, grumpy: -0.6, happy: 0.6, curious: 0.2, shy: 0.1 }[this.T.mood];
      this.blinkT = U.rand(1, 4); this.ph = Math.random() * 10;
      this.bounce = 0; this.bounceV = 0; this.shakeT = 0; this.tiltA = 0; this.tiltAV = 0;
      this.hands = { l: { x: -92, y: 22 }, r: { x: 92, y: 22 } };
      this.cape = 0; this.capeOn = 0; this.cutCount = 0; this.styleCount = 0; this.time = 0; this.towel = 0; this.sneezeBuild = 0;
      this.coverT = 0; this.sleepy = 0; this.lastShy = -99; this.voiceT = 0; this.tearT = 1;
      this.buildTufts(style || U.pick(['shaggy', 'mohawk', 'sideL', 'sideR', 'curly', 'even']));
    }
    rayHit(a) { // 頭の輪郭への距離
      const dx = Math.cos(a), dy = Math.sin(a); let tm = 0;
      for (const c of this.T.circles) { const b = dx * c[0] + dy * c[1], disc = b * b - (c[0] * c[0] + c[1] * c[1] - c[2] * c[2]); if (disc >= 0) tm = Math.max(tm, b + Math.sqrt(disc)); }
      return tm;
    }
    buildTufts(style) {
      this.tufts = []; const T0 = this.T; const n = 13; let id = 0;
      const mk = (a, inner) => {
        const R = this.rayHit(a); const k = inner ? 0.55 : 0.9;
        const tf = { id: id++, ax: Math.cos(a) * R * k, ay: Math.sin(a) * R * k + (inner ? 10 : 0), dir: inner ? -Math.PI / 2 + (Math.cos(a)) * 0.5 : a, r: T0.r * (inner ? 1.08 : 1) * U.rand(0.92, 1.08), inner, p: [], L: 0, pos: [],
          fluff: 0, sleek: 0, sweep: 0, foam: 0, curl: T0.curl * U.rand(0.8, 1.2), cph: Math.random() * 10, wob: 0, wobV: 0, grow: U.rand(0.035, 0.06), maxL: inner ? 8.6 : 7.6, cutT: 0, side: Math.cos(a) >= 0 ? 1 : -1 };
        if (Math.abs(Math.cos(a)) < 0.2) tf.side = (id % 2) ? 1 : -1;
        let L = U.rand(T0.len[0], T0.len[1]) * 1.15;
        const c = Math.cos(a);
        if (style === 'mohawk') L *= Math.abs(c) < 0.45 ? 1.3 : 0.55;
        if (style === 'sideL') L *= c < 0 ? 1.3 : 0.6;
        if (style === 'sideR') L *= c > 0 ? 1.3 : 0.6;
        if (style === 'curly') tf.curl *= 1.6;
        if (style === 'even') L = (T0.len[0] + T0.len[1]) / 2;
        tf.L = U.clamp(L, 0.8, tf.maxL); for (let j = 0; j < Math.ceil(tf.L); j++) tf.p.push({ c: 0, h: 0, d: 0 });
        this.tufts.push(tf);
      };
      for (let i = 0; i < n; i++) { const a = -Math.PI + 0.42 + (i / (n - 1)) * (Math.PI - 0.84); mk(a, false); }
      for (let i = 0; i < 6; i++) { const a = -Math.PI + 0.85 + (i / 5) * (Math.PI - 1.7); mk(a, true); }
      this.style = style;
    }
    get hx() { return this.x; }
    headPos() { return [this.x + Math.sin(this.tiltA) * 0, this.y + L.headDY * this.s * this.T.scale + this.bounce]; }
    setExpr(name, dur, voice = true) {
      if (this.state === 'sky' && name !== 'wave' && name !== 'giggle' && name !== 'happy') return;
      this.expr = name; this.exprT = dur; const e = EXPR[name];
      if (e && e.hop) this.bounceV -= 160; if (e && e.bounce) this.bounceV -= 90;
      if (voice && this.voiceT <= 0 && this.state !== 'sky') { A.voice(this.T.pitch, name); this.voiceT = 0.5; }
      if (name !== 'sleep') this.sleepy = 0;
    }
    curExpr() {
      if (this.exprT > 0 && EXPR[this.expr]) return this.expr;
      if (this.towel > 0) return 'relaxed';
      if (this.sleepy > 1) return 'sleep';
      if (this.coverT > 1.2) return 'bothered';
      if (this.mood < -0.25) return this.T.mood === 'sad' ? 'sad' : this.T.mood === 'grumpy' ? 'grumpy' : 'puzzled';
      if (this.T.mood === 'curious' && this.mood < 0.5) return 'curious';
      return 'content';
    }
    // 髪の位置計算（頭のローカル座標→世界座標）
    computeHair(t) {
      const [hx, hy] = this.headPos(); const sc = this.s * this.T.scale; const rot = this.tiltA; const cr = Math.cos(rot), sr = Math.sin(rot);
      const windSway = 0.04 + W.wind * 0.12;
      for (const tf of this.tufts) {
        const n = tf.p.length; tf.pos.length = n; if (!n) continue;
        const sp = tf.r * (0.68 - 0.18 * tf.sleek) * (1 + tf.fluff * 0.2);
        const a0 = tf.dir + tf.sweep * (0.4 + tf.sleek * 0.8) + tf.wob * 0.5;
        let bt = U.angDiff(a0, Math.PI / 2); if (Math.abs(bt) > 2.5 || (tf.inner && Math.abs(bt) > 2.0)) bt = tf.side * (tf.inner ? 2.7 : 2.5);
        const heavy = (this.key === 'ame' ? 1.25 : 1) * (1 + tf.sleek * 0.5) * (1 - tf.fluff * 0.35) * (this.key === 'kaminari' ? 0.6 : 1);
        let x = tf.ax, y = tf.ay, prevD = 0;
        for (let k = 0; k < n; k++) {
          const j = n - 1 - k; const D = Math.max(0.2, (tf.L - j)) * sp; const u = D / sp;
          const droop = bt * Math.min(1, Math.pow(U.clamp((u - (tf.inner ? 1.6 : 2.0)) / 4.2, 0, 1), 1.25) * heavy);
          const curl = tf.curl * 0.42 * Math.sin(u * 1.9 + tf.cph) * (1 - tf.sleek * 0.8);
          const sway = Math.sin(t * 1.6 + tf.cph + u * 0.5) * windSway * Math.min(1, u / 3);
          const a = a0 + droop + curl + sway + (this.key === 'kaminari' ? (k % 2 ? 0.35 : -0.35) * (1 - tf.sleek) : 0);
          const step = D - prevD; x += Math.cos(a) * step; y += Math.sin(a) * step; prevD = D;
          const taper = 0.78 + 0.22 * Math.min(1, (k + 1) / 2) - (j === 0 ? 0.12 : 0);
          const r = tf.r * (1 + tf.fluff * 0.35) * taper * (0.88 + 0.24 * (((tf.id * 7 + j * 13) % 10) / 10)) * (j === 0 && tf.L % 1 > 0 ? 0.55 + 0.45 * (tf.L % 1 || 1) : 1);
          const wx = hx + (x * cr - y * sr) * sc, wy = hy + (x * sr + y * cr) * sc;
          const q = tf.pos[j] || (tf.pos[j] = {}); q.x = wx; q.y = wy; q.r = r * sc; q.a = a + rot; q.lx = x; q.ly = y;
        }
      }
    }
    update(dt, t) {
      this.time += dt; this.exprT -= dt; this.voiceT -= dt; this.shakeT = Math.max(0, this.shakeT - dt);
      // まばたき
      this.blinkT -= dt; if (this.blinkT < 0) { this.face.blink = 1; if (this.blinkT < -0.13) { this.blinkT = U.rand(2, 5); this.face.blink = 0; } }
      // ばね
      this.bounceV += (-this.bounce * 140 - this.bounceV * 9) * dt; this.bounce += this.bounceV * dt;
      const e = EXPR[this.curExpr()] || EXPR.content;
      const tgtTilt = (e.tilt || 0) + (this.coverT > 1 ? Math.sin(t * 2) * 0.05 : 0);
      this.tiltAV += ((tgtTilt - this.tiltA) * 60 - this.tiltAV * 8) * dt; this.tiltA += this.tiltAV * dt;
      // 顔
      const f = this.face; f.eye = e.eye; f.mouth = e.mouth; f.brow = e.brow; f.blush = U.lerp(f.blush, e.blush * (0.85 + this.capeOn * 0.15) + Math.max(0, this.mood) * 0.15, dt * 4); f.puff = e.puff; f.sweat = e.sweat;
      // 手
      const hs = e.hands || 'rest'; const H = this.hands; let L1 = [-92, 22], R1 = [92, 22];
      if (this.state !== 'seated' && this.state !== 'mirror') { L1 = [-70, -10]; R1 = [70, -10]; }
      if (hs === 'up') { L1 = [-100, -150 + Math.sin(t * 9) * 8]; R1 = [100, -150 - Math.sin(t * 9) * 8]; }
      else if (hs === 'mouth') { L1 = [-26, -146]; R1 = [26, -144]; }
      else if (hs === 'head') { L1 = [-70, -296]; R1 = [70, -296]; }
      else if (hs === 'wave') { R1 = [112 + Math.sin(t * 10) * 14, -160]; }
      else if (hs === 'clap') { const k = Math.abs(Math.sin(t * 11)) * 18; L1 = [-20 - k, -112]; R1 = [20 + k, -112]; }
      else if (hs === 'eyes') { L1 = [-42, -170 + Math.sin(t * 8) * 4]; R1 = [42, -170 - Math.sin(t * 8) * 4]; }
      H.l.x += (L1[0] - H.l.x) * dt * 10; H.l.y += (L1[1] - H.l.y) * dt * 10; H.r.x += (R1[0] - H.r.x) * dt * 10; H.r.y += (R1[1] - H.r.y) * dt * 10;
      // 気分
      const base = { content: 0.3, sad: -0.7, grumpy: -0.6, happy: 0.6, curious: 0.2, shy: 0.1 }[this.T.mood];
      const cutLift = Math.min(1.3, this.cutCount * 0.035 + this.styleCount * 0.02);
      this.mood += (U.clamp(base + cutLift, -1, 1) - this.mood) * dt * 0.5;
      if (this.towel > 0) { this.towel -= dt; if (this.towel <= 0) this.afterTowel(); }
      // 髪の成長
      if (this.state === 'seated') {
        const gm = (this.towel > 0 ? 3 : 1) * (W.night > 0.6 ? 0.8 : 1);
        for (const tf of this.tufts) {
          if (tf.L < tf.maxL) { tf.L = Math.min(tf.maxL, tf.L + tf.grow * gm * dt); while (tf.p.length < Math.ceil(tf.L - 0.0001)) tf.p.push({ c: this.key === 'ame' && this.mood > 0 ? 1 : 0, h: 0, d: 0 }); }
          tf.foam = Math.max(0, tf.foam - dt * 0.012); tf.cutT = Math.max(0, tf.cutT - dt * 0.35);
          tf.wobV += (-tf.wob * 60 - tf.wobV * 6) * dt; tf.wob += tf.wobV * dt;
        }
      } else for (const tf of this.tufts) { tf.wobV += (-tf.wob * 60 - tf.wobV * 6) * dt; tf.wob += tf.wobV * dt; tf.cutT = Math.max(0, tf.cutT - dt * 0.35); }
      this.computeHair(t);
      // 前髪が目にかかる？
      if (this.state === 'seated') {
        const [hx, hy] = this.headPos(); const sc = this.s * this.T.scale; let cover = false;
        for (const tf of this.tufts) { for (const q of tf.pos) { if (!q) continue; if (Math.abs(Math.abs(q.lx) - 36) < 16 && q.ly > -2 && q.ly < 34) { cover = true; break; } } if (cover) break; }
        this.coverT = cover ? this.coverT + dt : 0;
        if (this.coverT > 2.4 && Math.random() < dt * 0.8) { // ふーっと吹く
          for (const tf of this.tufts) if (tf.inner) { tf.wobV -= tf.side * 6; }
          FX.blow(hx + 6 * sc, hy + 40 * sc); A.blow();
        }
        // 悲しい雲の涙
        if (this.curExpr() === 'sad' || this.curExpr() === 'wipe') { this.tearT -= dt; if (this.tearT < 0) { this.tearT = U.rand(0.8, 1.6); FX.tear(this, Math.random() < 0.5 ? -1 : 1); } }
        // 眠気
        this.sleepy = W.idle > 28 && this.exprT <= 0 ? this.sleepy + dt : 0;
        if (this.sleepy > 1 && Math.random() < dt * 0.4) FX.zzz(hx + 70 * sc, hy - 40 * sc);
      }
      this.capeOn += ((this.state === 'seated' || this.state === 'mirror' ? 1 : 0) - this.capeOn) * dt * 3;
    }
    avgLen() { let s = 0; for (const tf of this.tufts) s += tf.L; return s / this.tufts.length; }
    analyze() {
      let dye = 0, n = 0, sleek = 0, fluff = 0, foam = 0, lsum = 0, rsum = 0;
      for (const tf of this.tufts) { for (const p of tf.p) { dye += p.d; n++; } sleek += tf.sleek; fluff += tf.fluff; foam += tf.foam; if (tf.ax < -10) lsum += tf.L; else if (tf.ax > 10) rsum += tf.L; }
      const k = this.tufts.length;
      return { dye: n ? dye / n : 0, sleek: sleek / k, fluff: fluff / k, foam: foam / k, len: this.avgLen(), asym: Math.abs(lsum - rsum) / (lsum + rsum + 1) };
    }
    // ---- 操作 ----
    cutSeg(ax, ay, bx, by, rad) {
      const out = [];
      for (const tf of this.tufts) {
        const n = tf.p.length; if (!n) continue; let hit = -1;
        for (let j = 0; j < n; j++) { const q = tf.pos[j]; const h = q && U.segDist(q.x, q.y, ax, ay, bx, by) < q.r * 0.65 + rad; if (h) hit = j; else if (hit >= 0) break; }
        if (hit < 0) continue;
        const removed = tf.p.splice(0, hit + 1), pos = tf.pos.splice(0, hit + 1);
        tf.L = Math.max(0, tf.L - (hit + 1)); tf.cutT = 1; tf.wobV += tf.side * 4;
        out.push({ tf, removed, pos });
      }
      if (out.length) { this.cutCount += out.length; }
      return out;
    }
    comb(x, y, vx, vy, rad) {
      let n = 0;
      for (const tf of this.tufts) for (const q of tf.pos) { if (q && Math.hypot(q.x - x, q.y - y) < rad + q.r) { tf.sleek = Math.min(1, tf.sleek + 0.06); tf.fluff = Math.max(0, tf.fluff - 0.05); tf.sweep += (U.clamp(vx * 0.006, -1, 1) - tf.sweep) * 0.12; tf.wobV += vx * 0.002; n++; break; } }
      return n;
    }
    brush(x, y, vx, vy, rad) {
      let n = 0;
      for (const tf of this.tufts) for (const q of tf.pos) { if (q && Math.hypot(q.x - x, q.y - y) < rad + q.r) { tf.fluff = Math.min(1, tf.fluff + 0.06); tf.sleek = Math.max(0, tf.sleek - 0.06); tf.curl = Math.min(2.2, tf.curl + 0.01); tf.sweep *= 0.96; tf.wobV += (Math.random() - 0.5) * 3; n++; break; } }
      return n;
    }
    mist(x, y, rad, hue) {
      let n = 0;
      for (const tf of this.tufts) for (const p of tf.p.keys()) { const q = tf.pos[p]; if (!q) continue; if (Math.hypot(q.x - x, q.y - y) < rad + q.r * 0.6) { const pp = tf.p[p]; pp.h = pp.d > 0.05 ? U.hueMix(pp.h, pp.d, hue, 0.35) : hue; pp.d = Math.min(1, pp.d + 0.16); n++; } }
      return n;
    }
    lather() { for (const tf of this.tufts) { tf.foam = 1; tf.wobV += (Math.random() - 0.5) * 4; } }
    afterTowel() { for (const tf of this.tufts) { tf.L = Math.min(tf.maxL, tf.L + 1.2); while (tf.p.length < Math.ceil(tf.L)) tf.p.push({ c: 0, h: 0, d: 0 }); tf.curl = Math.min(2.2, tf.curl + 0.35); tf.fluff = Math.min(1, tf.fluff + 0.2); } this.setExpr('happy', 2); }
    growBurst(k) { for (const tf of this.tufts) { tf.L = Math.min(tf.maxL, tf.L + k * U.rand(0.6, 1.2)); while (tf.p.length < Math.ceil(tf.L)) tf.p.push({ c: 0, h: 0, d: 0 }); tf.wobV += (Math.random() - 0.5) * 5; } }
    hitHead(x, y, pad = 0) { const [hx, hy] = this.headPos(); const sc = this.s * this.T.scale; return Math.abs(x - hx) < 128 * sc + pad && y > hy - 110 * sc - pad && y < hy + 110 * sc + pad; }
    hitHair(x, y, pad = 0) { for (const tf of this.tufts) for (const q of tf.pos) if (q && Math.hypot(q.x - x, q.y - y) < q.r + pad) return true; return false; }
    hitAny(x, y) { return this.hitHead(x, y, 10) || this.hitHair(x, y, 10); }

    // ---- 描画 ----
    drawBody(ctx, t) {
      const sc = this.s * this.T.scale;
      if (this.capeOn > 0.5 && (this.state === 'seated' || this.state === 'mirror')) {
        const sw = Math.sin(t * 2 + this.ph) * 0.06;
        T.draw(ctx, SP.foot, this.x - 24 * sc, this.y + 112 * sc + Math.sin(t * 3) * 2, sc, -0.2 + sw);
        T.draw(ctx, SP.foot, this.x + 24 * sc, this.y + 112 * sc - Math.sin(t * 3) * 2, sc, 0.2 - sw);
        T.draw(ctx, SP.cape[this.cape], this.x, this.y + Math.sin(t * 1.6) * 1.5, sc);
      } else {
        T.draw(ctx, SP.foot, this.x - 22 * sc, this.y + 24 * sc, sc, -0.2 + Math.sin(t * 3 + this.ph) * 0.15);
        T.draw(ctx, SP.foot, this.x + 22 * sc, this.y + 24 * sc, sc, 0.2 - Math.sin(t * 3 + this.ph) * 0.15);
        T.draw(ctx, SP.cbody, this.x, this.y - 40 * sc + this.bounce * 0.3, sc);
      }
      // 腕と手
      for (const k of ['l', 'r']) {
        const h = this.hands[k]; const hx = this.x + h.x * sc, hy = this.y + h.y * sc + (h.y < -100 ? this.bounce : 0);
        if (h.y < -20) { const sx = this.x + (k === 'l' ? -54 : 54) * sc, sy = this.y - 60 * sc; ctx.strokeStyle = '#f4f2ec'; ctx.lineWidth = 17 * sc; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + hx) / 2 + (k === 'l' ? -14 : 14) * sc, (sy + hy) / 2, hx, hy); ctx.stroke(); ctx.strokeStyle = 'rgba(160,170,190,0.25)'; ctx.lineWidth = 3 * sc; ctx.stroke(); }
        T.draw(ctx, SP.hand, hx, hy, sc);
      }
    }
    drawHead(ctx, t, opts = {}) {
      const [hx, hy] = this.headPos(); const sc = this.s * this.T.scale;
      const sq = 1 + Math.sin(t * 1.6 + this.ph) * 0.012 + this.bounceV * 0.00015;
      const shake = (EXPR[this.curExpr()] || {}).shake ? Math.sin(t * 40) * 2.5 : 0;
      ctx.save(); ctx.translate(hx + shake, hy); ctx.rotate(this.tiltA);
      ctx.drawImage(SP.headOf[this.key].c, -SP.headOf[this.key].ox * sc / sq, -SP.headOf[this.key].oy * sc * sq, SP.headOf[this.key].w * sc / sq, SP.headOf[this.key].h * sc * sq);
      ctx.scale(sc, sc);
      if (this.key === 'kaminari') { ctx.fillStyle = '#f2d266'; ctx.strokeStyle = '#c9a43c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(84, -40); ctx.lineTo(100, -64); ctx.lineTo(94, -52); ctx.lineTo(108, -70); ctx.lineTo(98, -40); ctx.lineTo(104, -50); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      if (this.key === 'yuki') { ctx.globalAlpha = 0.8; T.draw(ctx, SP.flake[0], -90, 0, 0.6); T.draw(ctx, SP.flake[1], 92, -8, 0.5); ctx.globalAlpha = 1; }
      if (!opts.noFace) drawFace(ctx, this.face, sc, t, { cheek: this.T.cheek.join(',') });
      ctx.restore();
    }
    drawHair(ctx, t) {
      const sp = SP.puff[this.key], white = SP.puff.fuwa;
      for (let pass = 0; pass < 2; pass++) for (const tf of this.tufts) {
        if (tf.inner !== (pass === 1)) continue; const n = tf.p.length;
        for (let j = n - 1; j >= 0; j--) {
          const q = tf.pos[j]; if (!q) continue; const p = tf.p[j]; const k = (tf.id + j) % 3; const base = p.c ? white[k] : sp[k];
          const sl = tf.sleek; const s = q.r / 26;
          if (sl > 0.05) T.draw2(ctx, base, q.x, q.y, s * (1 + 0.35 * sl), s * (1 - 0.28 * sl), q.a);
          else T.draw(ctx, base, q.x, q.y, s);
          if (p.d > 0.03) { const di = Town.hueIndex(p.h); if (sl > 0.05) T.draw2(ctx, SP.dye[di][k], q.x, q.y, s * (1 + 0.35 * sl), s * (1 - 0.28 * sl), q.a, Math.min(1, p.d * 1.05)); else T.draw(ctx, SP.dye[di][k], q.x, q.y, s, 0, Math.min(1, p.d * 1.05)); }
          if (tf.foam > 0.04) T.draw(ctx, SP.foam[k % 2], q.x, q.y - q.r * 0.2, s * 0.9, 0, Math.min(1, tf.foam * 1.3));
          if (j === 0 && tf.cutT > 0) { // 切り口のけば
            ctx.strokeStyle = `rgba(255,255,255,${0.7 * tf.cutT})`; ctx.lineWidth = 0.8;
            for (let m = 0; m < 6; m++) { const a = q.a + (m - 2.5) * 0.35; const l = q.r * (0.5 + (m % 3) * 0.2) * tf.cutT; ctx.beginPath(); ctx.moveTo(q.x + Math.cos(a) * q.r * 0.6, q.y + Math.sin(a) * q.r * 0.6); ctx.quadraticCurveTo(q.x + Math.cos(a + 0.3) * (q.r * 0.6 + l * 0.6), q.y + Math.sin(a + 0.3) * (q.r * 0.6 + l * 0.6), q.x + Math.cos(a) * (q.r * 0.6 + l), q.y + Math.sin(a) * (q.r * 0.6 + l)); ctx.stroke(); }
          }
        }
      }
    }
    draw(ctx, t) {
      this.drawBody(ctx, t);
      this.drawHead(ctx, t);
      this.drawHair(ctx, t);
      if (this.towel > 0) { const [hx, hy] = this.headPos(); const sc = this.s * this.T.scale; T.draw(ctx, SP.towelOn, hx, hy - 78 * sc, sc * 1.25, Math.sin(t * 2) * 0.03, Math.min(1, this.towel * 2)); for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; T.draw(ctx, SP.soft, hx + (i - 1) * 50 * sc, hy - 120 * sc - k * 60 * sc, sc * (0.2 + k * 0.3), 0, (1 - k) * 0.6); } }
    }
    snapshot() {
      // 空に浮かぶ時の姿をキャッシュ
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of this.outline) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
      for (const tf of this.tufts) for (const q of tf.pos) if (q) { x0 = Math.min(x0, q.lx - tf.r * 1.6); y0 = Math.min(y0, q.ly - tf.r * 1.6); x1 = Math.max(x1, q.lx + tf.r * 1.6); y1 = Math.max(y1, q.ly + tf.r * 1.6); }
      y1 = Math.max(y1, 240); x0 -= 20; y0 -= 20; x1 += 20; y1 += 20;
      const me = this;
      this.snap = T.mk(x1 - x0, y1 - y0, -x0, -y0, (g) => {
        T.draw(g, SP.foot, -22, 214, 1, -0.2); T.draw(g, SP.foot, 22, 214, 1, 0.2); T.draw(g, SP.cbody, 0, 150, 1);
        const hs = SP.headOf[me.key]; g.drawImage(hs.c, -hs.ox, -hs.oy, hs.w, hs.h);
        const sp = SP.puff[me.key];
        for (let pass = 0; pass < 2; pass++) for (const tf of me.tufts) {
          if (tf.inner !== (pass === 1)) continue;
          for (let j = tf.p.length - 1; j >= 0; j--) {
            const q = tf.pos[j]; if (!q) continue; const p = tf.p[j]; const k = (tf.id + j) % 3; const s = q.r / (me.s * me.T.scale) / 26;
            T.draw(g, p.c ? SP.puff.fuwa[k] : sp[k], q.lx, q.ly, s);
            if (p.d > 0.03) T.draw(g, SP.dye[Town.hueIndex(p.h)][k], q.lx, q.ly, s, 0, Math.min(1, p.d));
          }
        }
      }, T.getScale() * 0.55);
    }
    drawWaiting(ctx, t) {
      // 待っている間は髪が伸びないので、姿をキャッシュして顔だけ動かす
      if (!this.snap) { this.computeHair(t); this.snapshot(); }
      const [hx, hy] = this.headPos(); const sc = this.s * this.T.scale;
      T.draw(ctx, this.snap, hx, hy, sc);
      for (const k of ['l', 'r']) { const h = this.hands[k]; T.draw(ctx, SP.hand, this.x + h.x * sc, this.y + h.y * sc, sc); }
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(this.tiltA); ctx.scale(sc, sc); drawFace(ctx, this.face, sc, t, { cheek: this.T.cheek.join(',') }); ctx.restore();
    }
    drawSky(ctx, t) {
      if (!this.snap) return; const sc = this.s * this.T.scale; const bob = Math.sin(t * 0.8 + this.ph) * 5;
      T.draw(ctx, this.snap, this.x, this.y + bob, sc);
      ctx.save(); ctx.translate(this.x, this.y + bob); ctx.scale(sc, sc); drawFace(ctx, this.face, sc, t, { cheek: this.T.cheek.join(',') }); ctx.restore();
    }
  }
  window.Cloudling = Cloudling;

  // ---------- 太陽の床屋さん ----------
  const Barber = (window.Barber = {
    x: L.barber.x, y: L.barber.y, expr: '', exprT: 0, pose: 'hold', poseT: 0,
    face: { eye: 'smile', mouth: 'smile', blush: 0.6, blink: 0, look: [0, 0] }, blinkT: 2,
    hands: { l: { x: 960, y: 474 }, r: { x: 1004, y: 438 } }, sunA: 0, sunV: 0.06, glasses: 1, glassesX: 0, glassesY: 0, fog: 0, fogHue: 0, bounce: 0, bounceV: 0, voiceT: 0, nod: 0,
    setExpr(name, dur, pose, voice = true) { this.expr = name; this.exprT = dur; if (pose) { this.pose = pose; this.poseT = dur; } if (name === 'surprised') this.bounceV -= 120; if (name === 'laugh' || name === 'happy') this.bounceV -= 70; if (voice && this.voiceT <= 0) { A.barberVoice(name); this.voiceT = 0.8; } },
    update(dt, t) {
      this.exprT -= dt; this.poseT -= dt; this.voiceT -= dt; if (this.poseT <= 0 && this.pose !== 'hold' && this.pose !== 'search') this.pose = 'hold';
      this.blinkT -= dt; if (this.blinkT < 0) { this.face.blink = 1; if (this.blinkT < -0.13) { this.blinkT = U.rand(2, 5); this.face.blink = 0; } }
      this.bounceV += (-this.bounce * 120 - this.bounceV * 8) * dt; this.bounce += this.bounceV * dt;
      this.sunV += (0.06 + W.warm * 0.6 - this.sunV) * dt * 0.8; this.sunA += this.sunV * dt;
      this.fog = Math.max(0, this.fog - dt * 0.05);
      const ex = this.exprT > 0 ? this.expr : (this.pose === 'search' ? 'worried' : W.night > 0.7 ? 'sleepy' : 'smile');
      const F = { smile: ['smile', 'smile', 0], happy: ['smile', 'grin', 0], laugh: ['squeeze', 'laugh', 0], surprised: ['wide', 'o', 'up'], worried: ['open', 'wobble', 'worried'], proud: ['smile', 'grin', 0], sleepy: ['sleep', 'smile', 0], yawn: ['squeeze', 'o', 0], look: ['open', 'smile', 0] }[ex] || ['smile', 'smile', 0];
      this.face.eye = F[0]; this.face.mouth = F[1]; this.face.brow = F[2] || null; this.face.blush = 0.6; this.face.sweat = ex === 'worried';
      // 手のポーズ
      let l = [960, 474], r = [1004, 438]; const bx = this.x, by = this.y;
      switch (this.pose) {
        case 'cheer': l = [bx - 80, by + 10 + Math.sin(t * 10) * 10]; r = [bx + 84, by + 4 - Math.sin(t * 10) * 10]; break;
        case 'clap': { const k = Math.abs(Math.sin(t * 10)) * 22; l = [bx - 20 - k, by + 130]; r = [bx + 20 + k, by + 126]; break; }
        case 'cheeks': l = [bx - 88, by + 40]; r = [bx + 90, by + 38]; break;
        case 'wave': l = [bx - 60, by + 160]; r = [bx + 120 + Math.sin(t * 9) * 16, by - 20]; break;
        case 'point': l = [bx - 150, by + 40 + Math.sin(t * 6) * 6]; r = [bx + 60, by + 170]; break;
        case 'mirror': l = [bx - 250, by - 10]; r = [bx + 60, by + 170]; break;
        case 'cape': l = [bx - 170, by + 80 + Math.sin(t * 12) * 18]; r = [bx - 120, by + 70 - Math.sin(t * 12) * 18]; break;
        case 'search': l = [bx - 70 + Math.sin(t * 3) * 20, by + 175]; r = [bx + 70 - Math.sin(t * 3) * 20, by + 175]; break;
        case 'yawn': l = [bx - 20, by + 60]; r = [bx + 60, by + 170]; break;
        case 'tool': l = [this.toolX ?? bx - 150, this.toolY ?? by]; r = [bx + 60, by + 160]; break;
        case 'free': l = [bx - 60, by + 165]; r = [bx + 60, by + 165]; break;
        case 'trim': l = [this.toolX ?? 930, this.toolY ?? 420]; r = [(this.toolX ?? 930) + 40, (this.toolY ?? 420) + 20]; break;
        default: if (SC.held || SC.auto) { l = [bx - 60, by + 165]; r = [bx + 60, by + 165]; } else { l = [SC.x + 34, SC.y + 66]; r = [SC.x + 76, SC.y + 32]; }
      }
      const H = this.hands; const k = Math.min(1, dt * 9);
      H.l.x += (l[0] - H.l.x) * k; H.l.y += (l[1] - H.l.y) * k; H.r.x += (r[0] - H.r.x) * k; H.r.y += (r[1] - H.r.y) * k;
      // 視線：はさみを見る
      const tx = SC.held ? SC.x : Customer.cur ? Customer.cur.x : 652, ty = SC.held ? SC.y : 280;
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1; this.face.look = [dx / d, dy / d];
      if (this.glasses < 1 && this.pose !== 'search') this.glasses = Math.min(1, this.glasses + dt * 2);
    },
    hit(x, y) { return Math.abs(x - this.x) < 120 && y > this.y - 170 && y < this.y + 270; },
    draw(ctx, t) {
      const x = this.x, y = this.y + this.bounce;
      const sunAlpha = 1 - W.night * 0.35;
      T.draw(ctx, SP.sunGlow, x, y - 10, 1 + W.warm * 0.3 + Math.sin(t * 1.3) * 0.03, 0, (0.55 + W.warm * 0.4) * sunAlpha);
      T.draw(ctx, SP.sun, x + 6, y - 6, 1 + Math.sin(t * 1.3) * 0.015 + W.warm * 0.08, this.sunA, sunAlpha);
      T.draw(ctx, SP.barberCloud, x + 12, y + 286 + Math.sin(t * 0.9) * 3);
      T.draw(ctx, SP.barberBody, x, y + 92 + this.bounce * 0.3);
      // 頭
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.1) * 0.02 + this.nod * 0.06);
      T.draw(ctx, SP.barberHead, 0, 0, 1);
      ctx.save(); ctx.scale(1.06, 1.06); drawFace(ctx, this.face, 1, t); ctx.restore();
      if (this.glasses > 0.98) {
        T.draw(ctx, SP.glasses, 0, 18, 1);
        if (this.fog > 0.02) { for (const sx of [-40, 40]) { ctx.fillStyle = U.rgba(U.hsl(this.fogHue + sx, 70, 82), this.fog * 0.75); ctx.beginPath(); ctx.arc(sx, 18, 25, 0, TAU); ctx.fill(); } }
      }
      ctx.restore();
      if (this.glasses <= 0.98 && this.pose !== 'search') T.draw(ctx, SP.glasses, x, y + 18 - (1 - this.glasses) * 30, this.glasses, 0, this.glasses);
      // 腕
      for (const k of ['l', 'r']) {
        const h = this.hands[k]; const sx = x + (k === 'l' ? -48 : 50), sy = y + 132;
        ctx.strokeStyle = '#f5f3ee'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + h.x) / 2, (sy + h.y) / 2 + 18, h.x, h.y); ctx.stroke();
        ctx.strokeStyle = 'rgba(150,165,190,0.25)'; ctx.lineWidth = 4; ctx.stroke();
      }
    },
    drawHands(ctx) { for (const k of ['l', 'r']) { const h = this.hands[k]; T.draw(ctx, SP.hand, h.x, h.y, 1.35); } },
  });

  // ---------- はさみ ----------
  const SC = (window.SC = {
    x: 916, y: 404, rot: -2.32, open: 0.25, held: false, auto: false, ph: 0, scale: 1, restX: 916, restY: 404,
    tipPos() { return [this.x, this.y]; },
    update(dt, t) {
      if (!this.held && !this.auto) {
        this.x += (this.restX - this.x) * dt * 6; this.y += (this.restY - this.y) * dt * 6;
        this.rot += (-2.32 - this.rot) * dt * 6;
        this.open += ((0.18 + Math.sin(t * 2.2) * 0.12 * (Math.sin(t * 0.37) > 0.6 ? 1 : 0)) - this.open) * dt * 8;
      }
    },
    draw(ctx) {
      // (x,y) は刃が交わる位置。支点は少し手前
      const s = this.scale, bx = Math.cos(this.rot), by = Math.sin(this.rot);
      const px = this.x - bx * 40 * s, py = this.y - by * 40 * s;
      T.draw(ctx, SP.scB, px, py, s, this.rot + this.open);
      T.draw(ctx, SP.scA, px, py, s, this.rot - this.open);
      T.draw(ctx, SP.screw, px, py, s);
    },
    hit(x, y) { const s = this.scale, bx = Math.cos(this.rot), by = Math.sin(this.rot); const px = this.x - bx * 40 * s, py = this.y - by * 40 * s; return U.segDist(x, y, px - bx * 60 * s, py - by * 60 * s, px + bx * 140 * s, py + by * 140 * s) < 34; },
  });

  // 客の管理
  window.Customer = { cur: null, queue: [], sky: [], leaving: [] };
})();
