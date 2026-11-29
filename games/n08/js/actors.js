/* actors: behaviour + emotion state machines for every resident, floating things and particles */
(function () {
  'use strict';
  const N8 = window.N8, SPR = N8.SPR, GEO = N8.GEO, A = N8.AUDIO;
  const { clamp, lerp, rand, pick, pscale } = N8;
  const actors = (N8.actors = []);
  const parts = (N8.parts = []);
  const decals = (N8.decals = []);
  N8.attention = { x: 720, y: 700, t: -10 };
  const panOf = (x) => (x / N8.W - 0.5) * 1.4;
  N8.panOf = panOf;

  // ======================= particles =======================
  // kinds: drop (2.5D droplet), icon (note/heart/sparkle/anger/bubble), ring, rain
  N8.spawnDrop = function (x, y, vx, vy, vz, size, opts) {
    if (parts.length > 420) return;
    parts.push({ k: 'drop', x, y, z: (opts && opts.z) || 0, vx, vy, vz, r: size || 2, life: 4, quiet: opts && opts.quiet, col: opts && opts.col });
  };
  N8.splash = function (x, y, power, n) {
    n = n || Math.round(6 + power * 10);
    const s = pscale(y);
    for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), sp = rand(30, 90) * power * s; N8.spawnDrop(x + Math.cos(a) * 4, y + Math.sin(a) * 2, Math.cos(a) * sp, Math.sin(a) * sp * 0.35, rand(120, 260) * (0.5 + power * 0.6) * s, rand(1.4, 2.8) * s, { quiet: true }); }
    parts.push({ k: 'crown', x, y, s: s * (0.6 + power * 0.6), life: 0.45, max: 0.45 });
  };
  N8.icon = function (type, x, y, opts) {
    if (parts.length > 420) return;
    opts = opts || {};
    parts.push({ k: 'icon', type, x, y, vx: opts.vx || rand(-8, 8), vy: opts.vy || -28, life: opts.life || 1.6, max: opts.life || 1.6, s: opts.s || 1, col: opts.col || '#f0c04a', kind: opts.kind });
  };
  N8.rainDrop = function (x, gy, speed) {
    parts.push({ k: 'rain', x, y: gy - 700 - rand(0, 300), gy, vy: speed || rand(900, 1200), life: 3 });
  };
  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.k === 'drop') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= 900 * dt; p.z += p.vz * dt;
        if (p.z <= 0) {
          if (N8.isWater(p.x, p.y)) { N8.drop(p.x, p.y, 5 * pscale(p.y), 0.06 * p.r, 0.1); if (!p.quiet && Math.random() < 0.5) N8.playAt(p.x, p.y, 0.12, 'drip'); }
          else { N8.addWet(p.x, p.y, 4, 0.35); if (Math.random() < 0.3) decals.push({ k: 'spot', x: p.x, y: p.y, r: p.r * 1.6, life: 30, max: 30 }); }
          parts.splice(i, 1); continue;
        }
      } else if (p.k === 'icon') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 0.985; }
      else if (p.k === 'rain') {
        p.y += p.vy * dt; p.x += (N8.weather ? N8.weather.wind * 140 : 0) * dt;
        if (p.y >= p.gy) {
          if (N8.isWater(p.x, p.gy)) { if (Math.random() < 0.7) N8.drop(p.x, p.gy, 6.5 * pscale(p.gy), 0.12, 0.05); if (Math.random() < 0.05) N8.playAt(p.x, p.gy, 0.08, 'rain'); }
          else { N8.addWet(p.x, p.gy, 6, 0.25); if (Math.random() < 0.3) parts.push({ k: 'crown', x: p.x, y: p.gy, s: pscale(p.gy) * 0.35, life: 0.25, max: 0.25 }); }
          parts.splice(i, 1); continue;
        }
      }
      if (p.life <= 0) parts.splice(i, 1);
    }
    for (let i = decals.length - 1; i >= 0; i--) { const d = decals[i]; d.life -= dt; if (d.life <= 0) decals.splice(i, 1); }
    if (decals.length > 360) decals.splice(0, decals.length - 360);
  }
  N8.updateParts = updateParts;
  N8.drawDecals = function (ctx) {
    for (const d of decals) {
      const a = clamp(d.life / d.max, 0, 1);
      if (d.k === 'foot') SPR.footprint(ctx, d, a);
      else if (d.k === 'spot') { ctx.fillStyle = 'rgba(70,64,58,' + (a * 0.28).toFixed(3) + ')'; SPR.ellipse(ctx, d.x, d.y, d.r * 1.6, d.r * 0.7); ctx.fill(); }
      else if (d.k === 'stain') { ctx.fillStyle = 'rgba(96,70,40,' + (a * 0.32).toFixed(3) + ')'; SPR.ellipse(ctx, d.x, d.y, d.r, d.r * 0.45, d.rot || 0); ctx.fill(); }
      else if (d.k === 'trail') {
        ctx.strokeStyle = 'rgba(235,240,245,' + (a * 0.55).toFixed(3) + ')'; ctx.lineWidth = 2.2 * pscale(d.y); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x2, d.y2); ctx.stroke();
      }
    }
  };
  N8.drawParts = function (ctx) {
    for (const p of parts) {
      if (p.k === 'drop') {
        const sy = p.y - p.z;
        ctx.fillStyle = N8.K(p.col || '#eef6ff', 0.85); SPR.ellipse(ctx, p.x, sy, p.r * 0.8, p.r * 1.1); ctx.fill();
      } else if (p.k === 'crown') {
        const t = 1 - p.life / p.max, s = p.s;
        ctx.strokeStyle = N8.K('#ffffff', 0.75 * (1 - t)); ctx.lineWidth = 1.6;
        for (let i = -3; i <= 3; i++) { const x = p.x + i * 5 * s * (1 + t), h = (10 - Math.abs(i) * 2) * s * Math.sin(t * Math.PI) * 1.6; ctx.beginPath(); ctx.moveTo(p.x + i * 3 * s, p.y); ctx.quadraticCurveTo(x, p.y - h * 0.6, x + i * s, p.y - h); ctx.stroke(); }
      } else if (p.k === 'rain') {
        const w = N8.weather ? N8.weather.wind : 0;
        ctx.strokeStyle = 'rgba(225,232,240,0.55)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - w * 8, p.y - 22); ctx.stroke();
      } else if (p.k === 'icon') {
        const a = clamp(p.life / p.max * 1.6, 0, 1), s = p.s * (0.8 + 0.4 * Math.min(1, (p.max - p.life) * 4));
        if (p.type === 'note') SPR.note(ctx, p.x, p.y, s, p.col, a, p.kind);
        else if (p.type === 'heart') SPR.heart(ctx, p.x, p.y, s * 1.3, '#ef6f7f', a);
        else if (p.type === 'sparkle') SPR.sparkle(ctx, p.x, p.y, s, p.col || '#fff3b0', a);
        else if (p.type === 'anger') SPR.anger(ctx, p.x, p.y, s, a);
        else if (p.type === 'bubble') SPR.bubble(ctx, p.x, p.y, 3 * s, a);
        else if (p.type === 'puff') { ctx.fillStyle = N8.K('#ffffff', a * 0.6); SPR.ellipse(ctx, p.x, p.y, 6 * s * (2 - a), 4 * s * (2 - a)); ctx.fill(); }
      }
    }
  };

  // ======================= helpers =======================
  N8.edgeSpot = function (pud, angle) {
    if (!pud) return null;
    for (let tries = 0; tries < 12; tries++) {
      const a = angle === undefined ? rand(0, Math.PI * 2) : angle + rand(-0.4, 0.4) * tries * 0.3;
      const rx = (pud.x1 - pud.x0) / 2 + 20, ry = (pud.y1 - pud.y0) / 2 + 12;
      let lastWet = null;
      for (let k = 0; k <= 30; k++) {
        const f = k / 30;
        const x = pud.cx + Math.cos(a) * rx * f * 1.3, y = pud.cy + Math.sin(a) * ry * f * 1.3;
        if (N8.isWater(x, y)) lastWet = [x, y];
        else if (lastWet) {
          const px = x + Math.cos(a) * 8, py = y + Math.sin(a) * 4;
          if (px > 60 && px < 1380 && py > 340 && py < 1030 && !N8.inUmbrella(px, py - 10)) return [px, py];
          break;
        }
      }
    }
    return null;
  };
  N8.waterSpot = function (pud) {
    if (!pud) return null;
    for (let i = 0; i < 30; i++) { const x = rand(pud.x0, pud.x1), y = rand(pud.y0, pud.y1); if (N8.depthAt(x, y) > N8.WTH * 1.6) return [x, y]; }
    return [pud.cx, pud.cy];
  };
  N8.bigPuddles = function (minArea) { return N8.DEPTH.puddles.filter((p) => p.area > (minArea || 6000) && p.cy > 380); };
  N8.nearestPuddle = function (x, y, minArea) {
    let best = null, bd = 1e9;
    for (const p of N8.DEPTH.puddles) { if (p.area < (minArea || 2500) || p.cy < 360) continue; const d = Math.hypot(p.cx - x, (p.cy - y) * 2); if (d < bd) { bd = d; best = p; } }
    return best;
  };

  // face presets
  const FACE = {
    neutral: { eyeType: 'normal', smile: 0.35 }, happy: { eyeType: 'happy', smile: 1, blush: 0.7 }, joy: { eyeType: 'happy', smile: 1, open: 0.7, blush: 0.9 },
    surprised: { eyeType: 'wide', smile: 0, open: 0.8 }, scared: { eyeType: 'wide', smile: -0.4, wavy: true, sweat: 1 }, angry: { eyeType: 'angry', smile: -0.9, puff: 1 },
    sad: { eyeType: 'sad', smile: -0.8, tear: 1 }, sleepy: { eyeType: 'normal', eye: 0.32, smile: 0.15 }, asleep: { eyeType: 'closed', smile: 0.3 },
    love: { eyeType: 'happy', smile: 1, blush: 1 }, sing: { eyeType: 'happy', smile: 0.6, open: 0.65, blush: 0.4 }, curious: { eyeType: 'normal', smile: 0.1, open: 0.25 },
    shy: { eyeType: 'happy', smile: 0.5, blush: 1 }, dizzy: { eyeType: 'closed', smile: -0.2, wavy: true },
  };
  N8.FACE = FACE;
  // arm gestures (frog local coords)
  const GEST = {
    rest: [-15, -4, 15, -4], up: [-26, -62, 26, -62], cross: [7, -16, -7, -19], cheeks: [-19, -40, 19, -40], cover: [-9, -52, 9, -52],
    droop: [-12, 0, 12, 0], hatHold: [-9, -66, 9, -66], hips: [-24, -20, 24, -20], hug: [-4, -24, 4, -24],
  };

  // ======================= FROG =======================
  let frogCount = 0;
  class Frog {
    constructor(x, y, opts) {
      opts = opts || {};
      this.type = 'frog'; this.id = ++frogCount; this.x = x; this.y = y; this.z = 0; this.hue = opts.hue === undefined ? (this.id - 1) % 5 : opts.hue;
      this.dir = opts.dir || 1; this.state = opts.state || 'sit'; this.emo = opts.emo || 'neutral'; this.emoT = 0;
      this.t = rand(0, 10); this.blinkT = rand(1, 4); this.blink = 0; this.arms = { lx: -15, ly: -4, rx: 15, ry: -4 }; this.gesture = 'rest'; this.gestT = 0;
      this.squash = 0; this.sac = 0; this.lookX = 0; this.lookY = 0; this.taps = []; this.idleT = 0; this.sleepAt = rand(35, 60); this.actT = rand(3, 7);
      this.hat = 0; this.iconT = 0; this.leg = 0; this.jump = null; this.swimT = 0; this.target = null; this.voice = pick([48, 50, 52, 55, 57]);
      this.leader = !!opts.leader; this.baton = 0; this.ride = null; this.reactT = 0; this.headBob = 0; this.mouthOpen = 0;
    }
    get s() { return pscale(this.y) * 1.7; }
    setEmo(e, dur) { this.emo = e; this.emoT = dur || 3; this.iconT = 0; }
    gest(g, dur) { this.gesture = g; this.gestT = dur || 2; }
    inWater() { return N8.isWater(this.x, this.y); }
    jumpTo(tx, ty, h, dur, then) {
      if (this.pad) { this.pad.frog = null; this.pad = null; }
      this.jump = { x0: this.x, y0: this.y, x1: tx, y1: ty, h: h || 90, t: 0, d: dur || 0.7, then };
      this.state = 'air'; this.dir = tx >= this.x ? 1 : -1; this.squash = 0.6;
    }
    hopToWater(pud) {
      pud = pud || N8.nearestPuddle(this.x, this.y, 3000) || pick(N8.bigPuddles());
      const sp = N8.waterSpot(pud); if (!sp) return false;
      this.jumpTo(sp[0], sp[1], 70 + Math.hypot(sp[0] - this.x, sp[1] - this.y) * 0.25, 0.55 + Math.hypot(sp[0] - this.x, sp[1] - this.y) / 900);
      return true;
    }
    hopToEdge(pud) {
      pud = pud || N8.puddleAt(this.x, this.y) || N8.nearestPuddle(this.x, this.y);
      const sp = N8.edgeSpot(pud); if (!sp) return false;
      this.jumpTo(sp[0], sp[1], 60, 0.55); return true;
    }
    land() {
      const j = this.jump; this.jump = null; this.z = 0; this.squash = 0.7;
      const pad = N8.padNear && N8.padNear(this.x, this.y, 34 * this.s + 12);
      if (pad && pad.grow > 0.6) {
        this.state = 'sit'; this.pad = pad; pad.frog = this; this.x = pad.x; this.y = pad.y - 1;
        N8.drop(pad.x, pad.y, 9 * this.s, 0.5, 0.1); A.pat(0.4, panOf(this.x));
        this.setEmo('joy', 2); this.singT = 0.5; const Z = N8.zoneById(pad.zone); A.croak(Z.notes[0] - 12, 'sing', panOf(this.x), true);
        N8.icon('heart', this.x, this.y - 70 * this.s); N8.discover('frog:pad:' + pad.zone, true);
        if (j && j.then) j.then(this);
        return;
      }
      if (this.inWater()) {
        const p = N8.puddleAt(this.x, this.y);
        N8.drop(this.x, this.y, 10 * this.s, 1.3, 0.8); N8.splash(this.x, this.y, 0.9);
        A.splash(0.7, panOf(this.x));
        N8.playAt(this.x, this.y, 0.75, 'frog');
        this.state = 'swim'; this.swimT = rand(5, 11); this.target = null;
        if (this.emo === 'surprised' || this.emo === 'neutral') this.setEmo('joy', 1.6);
        N8.react && N8.react('splash', this.x, this.y, 1, this);
      } else {
        this.state = 'sit'; A.pat(0.5, panOf(this.x));
        // landed on umbrella? slide off
        if (N8.inUmbrella(this.x, this.y - 20)) { this.setEmo('surprised', 1); this.hopToWater(); }
      }
      if (j && j.then) j.then(this);
    }
    tap(px, py) {
      const now = N8.time;
      this.taps = this.taps.filter((t) => now - t < 5); this.taps.push(now);
      this.idleT = 0;
      N8.attention = { x: this.x, y: this.y, t: now };
      if (this.state === 'sleep') { this.state = 'sit'; this.setEmo('surprised', 1.2); this.squash = -0.5; this.z = 0; A.croak(this.voice + 7, 'surprised', panOf(this.x)); this.gest('cheeks', 1.2); this.after = { t: 1.3, f: () => { this.setEmo('sleepy', 2.5); this.gest('cover', 1); } }; return 'wake'; }
      if (this.state === 'sulk') {
        this.forgive = (this.forgive || 0) + 1;
        if (this.forgive >= 3) { this.state = 'sit'; this.forgive = 0; this.taps = []; this.setEmo('joy', 2.5); this.gest('up', 1.5); A.croak(this.voice + 5, 'cheer', panOf(this.x)); for (let i = 0; i < 3; i++) N8.icon('heart', this.x + rand(-15, 15), this.y - 70 * this.s); return 'forgive'; }
        this.dir = -this.dir; A.croak(this.voice - 5, 'grumpy', panOf(this.x)); N8.icon('anger', this.x + 18 * this.s, this.y - 75 * this.s); return 'hmph';
      }
      if (this.taps.length >= 4) {
        this.state = 'sulk'; this.sulkT = 7; this.forgive = 0; this.setEmo('angry', 7); this.gest('cross', 7); this.dir = (px > this.x ? -1 : 1);
        A.croak(this.voice - 5, 'grumpy', panOf(this.x)); N8.icon('anger', this.x + 18 * this.s, this.y - 75 * this.s); return 'sulk';
      }
      if (this.state === 'swim') {
        this.setEmo('happy', 1.5); this.dive = 1.2; N8.drop(this.x, this.y, 8 * this.s, 0.9, 0.5); A.bubble(1, 400);
        for (let i = 0; i < 4; i++) N8.icon('bubble', this.x + rand(-10, 10), this.y - rand(0, 10), { vy: -20, life: 1 });
        const p = N8.puddleAt(this.x, this.y); const sp = N8.waterSpot(p); if (sp) { this.x = lerp(this.x, sp[0], 0.6); this.y = lerp(this.y, sp[1], 0.6); }
        return 'dive';
      }
      if (this.state === 'ride') { this.ride = null; this.state = 'sit'; this.setEmo('joy', 1.5); this.hopToWater(); A.croak(this.voice + 4, 'happy', panOf(this.x)); return 'rideJump'; }
      if (this.state === 'sit' || this.state === 'dance' || this.state === 'shelter') {
        const w = N8.weather;
        if (w && w.rain > 0.4 && this.state !== 'dance') { this.state = 'dance'; this.danceT = 4; this.setEmo('joy', 4); A.croak(this.voice + 4, 'cheer', panOf(this.x)); return 'rainDance'; }
        this.setEmo('surprised', 0.6); A.croak(this.voice + 5, 'surprised', panOf(this.x));
        // jump high like the painting, into the nearest puddle
        const pud = N8.puddleAt(this.x, this.y + 18) || N8.nearestPuddle(this.x, this.y, 2500);
        const sp = N8.waterSpot(pud) || [this.x + rand(-60, 60), this.y + rand(10, 40)];
        this.jumpTo(sp[0], sp[1], 110 + rand(0, 40), 0.85);
        this.after = { t: 0.35, f: () => this.setEmo('joy', 1.4) };
        return 'leap';
      }
      return 'none';
    }
    pick() { if (this.pad) { this.pad.frog = null; this.pad = null; } if (this.ride) { this.ride.rider = null; } this.jump = null; this.z = 0; this.state = 'held'; this.ride = null; this.setEmo('surprised', 0.7); this.after = { t: 0.8, f: () => this.setEmo('happy', 5) }; A.croak(this.voice + 7, 'surprised', panOf(this.x)); return true; }
    drop(x, y) {
      this.x = x; this.y = Math.max(345, y); this.state = 'air';
      const h = 60;
      this.jump = { x0: x, y0: this.y, x1: x, y1: this.y, h: h, t: 0.5, d: 1.0, fall: true };
      // floating thing to ride?
      const fl = N8.floaterAt(x, y, 30);
      if (fl && !fl.rider) { this.jump.then = (f) => { if (N8.isWater(fl.x, fl.y)) { f.state = 'ride'; f.ride = fl; fl.rider = f; f.setEmo('love', 3); N8.icon('heart', f.x, f.y - 60 * f.s); N8.discover('ride:' + fl.type); } }; }
      else if (!N8.isWater(x, this.y)) this.jump.then = (f) => { if (f.state === 'sit') { f.setEmo('dizzy', 1.4); f.after = { t: 1.4, f: () => f.hopToWater() }; } };
    }
    update(dt) {
      this.t += dt; this.idleT += dt;
      if (this.emoT > 0) { this.emoT -= dt; if (this.emoT <= 0 && this.state !== 'sulk' && this.state !== 'sleep') this.emo = 'neutral'; }
      if (this.gestT > 0) { this.gestT -= dt; if (this.gestT <= 0) this.gesture = 'rest'; }
      if (this.after) { this.after.t -= dt; if (this.after.t <= 0) { const f = this.after.f; this.after = null; f(); } }
      this.squash *= Math.pow(0.02, dt);
      this.reactT -= dt;
      // blinking
      this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 0.14; this.blinkT = rand(2, 5); } if (this.blink > 0) this.blink -= dt;
      // look at attention
      const at = N8.attention;
      if (N8.time - at.t < 4) { this.lookX = lerp(this.lookX, clamp((at.x - this.x) / 160, -1, 1) * this.dir, 0.1); this.lookY = lerp(this.lookY, clamp((at.y - this.y) / 160, -1, 1), 0.1); }
      else { this.lookX = lerp(this.lookX, Math.sin(this.t * 0.3) * 0.5, 0.02); this.lookY = lerp(this.lookY, 0.2, 0.02); }
      // sac breathing
      const tgtSac = this.singT > 0 ? 0.9 : 0.06 + Math.sin(this.t * 2.2) * 0.05;
      this.sac = lerp(this.sac, tgtSac, 0.2);
      if (this.singT > 0) this.singT -= dt;
      if (this.dive > 0) this.dive -= dt;
      if (this.pad) { if (this.state === 'sit' || this.state === 'sleep' || this.state === 'sulk') { this.x = this.pad.x; this.y = this.pad.y - 1 + (this.pad.bob || 0) * 0.5; } else { this.pad.frog = null; this.pad = null; } }
      switch (this.state) {
        case 'air': {
          const j = this.jump; j.t += dt; const f = clamp(j.t / j.d, 0, 1);
          this.x = lerp(j.x0, j.x1, f); this.y = lerp(j.y0, j.y1, f); this.z = j.fall ? j.h * (1 - f * f) : 4 * j.h * f * (1 - f);
          this.leg = f < 0.75 ? 1 : 1 - (f - 0.75) * 3;
          if (f >= 1) this.land();
          break;
        }
        case 'held': this.leg = 1; this.z = 0; break;
        case 'swim': {
          this.swimT -= dt;
          if (!this.inWater()) { this.state = 'sit'; break; }
          if (!this.target || Math.hypot(this.target[0] - this.x, this.target[1] - this.y) < 8) this.target = N8.waterSpot(N8.puddleAt(this.x, this.y));
          if (this.target) {
            const dx = this.target[0] - this.x, dy = this.target[1] - this.y, d = Math.hypot(dx, dy) || 1, sp = 22 * this.s;
            const nx = this.x + dx / d * sp * dt, ny = this.y + dy / d * sp * dt * 0.6;
            if (N8.isWater(nx, ny)) { this.x = nx; this.y = ny; } else this.target = null;
            this.dir = dx >= 0 ? 1 : -1;
            if (Math.random() < dt * 5) N8.drop(this.x - this.dir * 10 * this.s, this.y + 2, 5 * this.s, 0.12);
          }
          if (this.swimT < 0) { if (!this.hopToEdge()) this.swimT = 3; }
          break;
        }
        case 'ride': {
          const fl = this.ride;
          if (!fl || !fl.alive || fl.sunk) { this.state = 'swim'; this.ride = null; this.swimT = 4; this.setEmo('surprised', 1); break; }
          this.x = fl.x; this.y = fl.y - 2; this.z = 6 * pscale(fl.y);
          if (Math.random() < dt * 0.05) { fl.rider = null; this.ride = null; this.state = 'sit'; this.hopToWater(); }
          break;
        }
        case 'sulk': this.sulkT -= dt; if (this.sulkT <= 0) { this.state = 'sit'; this.setEmo('shy', 2); this.gest('hug', 1.5); A.croak(this.voice, 'happy', panOf(this.x)); this.taps = []; } break;
        case 'sleep':
          this.emo = 'asleep';
          this.iconT -= dt; if (this.iconT < 0) { this.iconT = 1.1; N8.icon('bubble', this.x + 14 * this.s, this.y - 62 * this.s, { vy: -16, vx: 6, life: 2 }); }
          if (Math.random() < dt * 0.04) A.croak(this.voice - 12, 'sleepy', panOf(this.x));
          break;
        case 'dance':
          this.danceT -= dt; this.squash = Math.sin(this.t * 10) * 0.25;
          if (this.danceT <= 0) { this.state = 'sit'; }
          break;
        case 'sing': break;
        case 'shelter':
          if (!N8.weather || N8.weather.rain < 0.3) { this.state = 'sit'; this.setEmo('happy', 2); this.gest('up', 1); this.hopToWater(); }
          break;
        case 'sit': default: {
          this.z = 0;
          if (this.idleT > this.sleepAt && !(N8.weather && N8.weather.rain > 0.3)) { this.state = 'sleep'; this.setEmo('asleep', 999); break; }
          this.actT -= dt;
          if (this.actT < 0) {
            this.actT = rand(4, 9);
            const r = Math.random();
            if (N8.weather && N8.weather.rain > 0.55 && Math.random() < 0.5 && !N8.umbShelterFull()) { this.goShelter(); break; }
            const home = N8.puddleAt(this.x, this.y + 14) || N8.nearestPuddle(this.x, this.y, 300);
            if (home && home.area < 2600 && N8.bigPuddles(9000).length) { this.setEmo('sad', 2.6); this.gest('droop', 2.6); A.croak(this.voice - 3, 'sad', panOf(this.x)); this.after = { t: 2.6, f: () => { if (this.state === 'sit') { this.setEmo('happy', 1.5); this.hopToWater(N8.bigPuddles(9000).sort((a, b) => b.area - a.area)[0]); } } }; N8.discover('frog:puddleDried', true); break; }
            if (r < 0.28) { this.singT = 0.5; this.setEmo('sing', 0.8); const pud = N8.nearestPuddle(this.x, this.y); A.croak(pud ? N8.SCALE[pud.note] - 12 + 12 : this.voice, 'happy', panOf(this.x)); }
            else if (r < 0.45) this.hopToWater();
            else if (r < 0.55) { this.gest('up', 1); this.squash = -0.4; }
            else if (r < 0.62) { this.dir = -this.dir; }
            else if (r < 0.7) { this.setEmo('curious', 2); }
          }
        }
      }
      // react to ripples nearby
      if (this.state === 'sit' || this.state === 'swim' || this.state === 'sleep') {
        const e = N8.waveEnergy(this.x, this.y + (this.state === 'swim' ? 0 : 12), 26);
        if (e > 0.02 && this.reactT < 0) {
          this.reactT = 1.4;
          if (this.state === 'sleep') { if (e > 0.045) { this.state = 'sit'; this.idleT = 0; this.setEmo('surprised', 1); this.squash = -0.6; A.croak(this.voice + 7, 'surprised', panOf(this.x)); } }
          else if (e > 0.07 && this.state === 'sit') { this.setEmo('surprised', 0.8); this.squash = -0.6; this.idleT = 0; }
          else {
            this.setEmo(Math.random() < 0.5 ? 'happy' : 'sing', 1.2); this.headBob = 1; this.idleT = 0;
            const budget = (N8.leapLog || []).filter((t) => N8.time - t < 3).length < 3;
            if (budget && this.state === 'sit' && Math.random() < 0.65) { (N8.leapLog = N8.leapLog || []).push(N8.time); this.jumpTo(this.x + this.dir * 6, this.y, 26 + e * 300, 0.42); N8.discover('frog:rippleHop', true); }
            else if (budget && this.state === 'swim' && e > 0.03 && Math.random() < 0.5) { (N8.leapLog = N8.leapLog || []).push(N8.time); this.setEmo('joy', 1.5); this.jumpTo(this.x + this.dir * rand(20, 50), this.y + rand(-6, 6), 85 + e * 400, 0.75); N8.discover('frog:rippleLeap', true); }
            if (Math.random() < 0.4) { this.singT = 0.4; const p = N8.nearestPuddle(this.x, this.y); A.croak(p ? N8.SCALE[p.note] + 7 - 12 : this.voice, 'happy', panOf(this.x)); }
          }
        }
      }
      this.headBob *= Math.pow(0.05, dt);
      // emotion icons
      this.iconT -= dt;
      if (this.iconT < 0 && this.state !== 'sleep') {
        this.iconT = 0.8;
        const hx = this.x + 18 * this.s, hy = this.y - this.z - 78 * this.s;
        if (this.emo === 'joy' || this.emo === 'happy') N8.icon('sparkle', hx + rand(-20, 10), hy, { s: this.s, col: '#fff1a8', life: 1 });
        else if (this.emo === 'love') N8.icon('heart', hx, hy, { s: this.s });
        else if (this.emo === 'angry') N8.icon('anger', hx, hy + 8, { s: this.s, vy: -4, life: 0.8 });
        else if (this.emo === 'sing') N8.icon('note', hx, hy, { s: this.s, col: pick(['#5b8fd0', '#e0705a', '#5aa86a', '#c58ad8']), kind: Math.random() < 0.5 });
      }
    }
    goShelter() {
      const U = N8.umb; const spots = [[U.cx - 40, U.baseY + 6], [U.cx + 20, U.baseY + 10], [U.cx + 90, U.baseY - 4], [U.cx - 110, U.baseY - 8]];
      const sp = spots[(this.id) % spots.length];
      this.jumpTo(sp[0], sp[1], 70, 0.7, (f) => { f.state = 'shelter'; f.setEmo('shy', 3); f.dir = -1; });
      N8.discover('frog:shelter');
    }
    face() {
      const F = FACE[this.emo] || FACE.neutral;
      const p = { eyeType: F.eyeType, smile: F.smile, open: F.open || 0, blush: F.blush || 0, puff: F.puff || 0, tear: F.tear || 0, sweat: F.sweat || 0, wavy: F.wavy, eye: F.eye === undefined ? 1 : F.eye };
      if (this.blink > 0 && p.eyeType === 'normal') p.eye = 0.05;
      if (this.singT > 0) { p.open = Math.max(p.open, 0.6); }
      return p;
    }
    armPose() {
      let g = GEST[this.gesture] || GEST.rest;
      let L = [g[0], g[1]], R = [g[2], g[3]];
      const t = this.t;
      if (this.state === 'dance') { L = [-24, -50 + Math.sin(t * 10) * 12]; R = [24, -50 - Math.sin(t * 10) * 12]; }
      else if (this.gesture === 'wave') { L = [-15, -4]; R = [28 + Math.sin(t * 12) * 5, -56 + Math.cos(t * 12) * 4]; }
      else if (this.gesture === 'point') { const a = this.pointA || 0; L = [-15, -4]; R = [Math.cos(a) * 34, -30 + Math.sin(a) * 18]; }
      else if (this.gesture === 'clap') { const c = Math.abs(Math.sin(t * 9)); L = [-3 - c * 10, -40]; R = [3 + c * 10, -40]; }
      else if (this.gesture === 'conduct') { L = [-22, -20]; R = [22 + Math.sin(t * 6) * 10, -46 + Math.cos(t * 3) * 12]; }
      else if (this.state === 'held') { L = [-26, -40 + Math.sin(t * 14) * 6]; R = [26, -40 - Math.sin(t * 14) * 6]; }
      else if (this.state === 'air') { L = [-24, -56]; R = [26, -52]; }
      this.arms.lx = lerp(this.arms.lx, L[0], 0.25); this.arms.ly = lerp(this.arms.ly, L[1], 0.25);
      this.arms.rx = lerp(this.arms.rx, R[0], 0.25); this.arms.ry = lerp(this.arms.ry, R[1], 0.25);
      return this.arms;
    }
    params() {
      const f = this.face();
      const swim = this.state === 'swim' || this.state === 'sit' && false;
      return Object.assign(f, {
        x: this.x, y: this.y - this.z, s: this.s, dir: this.dir, hue: this.hue, squash: this.squash,
        pose: this.state === 'air' || this.state === 'held' ? 'jump' : swim ? 'swim' : 'sit', leg: this.leg, arms: this.armPose(),
        lookX: this.lookX, lookY: this.lookY, sac: this.sac, hat: this.hat, baton: this.gesture === 'conduct' ? -1.2 + Math.sin(this.t * 6) * 0.8 : 0, headBob: -this.headBob * 3,
      });
    }
    draw(ctx) {
      const P = this.params();
      if (this.state === 'swim') {
        if (this.dive > 0.2) return;
        ctx.save();
        const wl = this.y;
        ctx.beginPath(); ctx.rect(this.x - 80, wl - 200, 160, 200 - 1); ctx.clip();
        P.y = this.y + 26 * this.s; P.pose = 'swim';
        SPR.frog(ctx, P);
        ctx.restore();
        ctx.strokeStyle = N8.K('#f4f8fb', 0.55); ctx.lineWidth = 1.4;
        SPR.ellipse(ctx, this.x, wl, 26 * this.s + Math.sin(this.t * 3) * 2, 7 * this.s); ctx.stroke();
        return;
      }
      if (this.z > 2 || this.state === 'held') { ctx.fillStyle = 'rgba(40,40,45,0.16)'; SPR.ellipse(ctx, this.x, this.y + (this.state === 'held' ? 30 : 0), 22 * this.s, 6 * this.s); ctx.fill(); }
      SPR.frog(ctx, P);
    }
    drawRefl(ctx) {
      if (this.state === 'swim' || this.state === 'held') return;
      if (!N8.isWater(this.x, this.y + 14) && !N8.isWater(this.x, this.y + 30)) return;
      const P = this.params();
      ctx.save(); ctx.translate(0, 2 * this.y); ctx.scale(1, -1); P.y = this.y + this.z; SPR.frog(ctx, P); ctx.restore();
    }
    hit(x, y) { const s = this.s; const cy = this.y - this.z - (this.state === 'swim' ? 8 : 34) * s; return Math.abs(x - this.x) < 34 * s + 10 && Math.abs(y - cy) < 38 * s + 10; }
  }
  N8.Frog = Frog;

  // ======================= DUCK FAMILY =======================
  class Duck {
    constructor(x, y, baby, fam, idx) {
      this.type = baby ? 'duckling' : 'duck'; this.baby = baby; this.fam = fam; this.idx = idx;
      this.x = x; this.y = y; this.z = 0; this.dir = -1; this.t = rand(0, 5); this.walk = 0; this.flap = 0; this.beak = 0; this.headBob = 0;
      this.emo = 'neutral'; this.emoT = 0; this.trail = []; this.state = 'walk'; this.tapT = []; this.lost = false; this.held = false; this.flipT = 0;
    }
    get s() { return pscale(this.y) * (this.baby ? 1.5 : 1.55); }
    setEmo(e, d) { this.emo = e; this.emoT = d || 2; }
    get swim() { return N8.isWater(this.x, this.y); }
    update(dt) {
      this.t += dt;
      if (this.emoT > 0) { this.emoT -= dt; if (this.emoT <= 0) this.emo = 'neutral'; }
      this.flap *= Math.pow(0.03, dt); this.beak *= Math.pow(0.01, dt);
      if (this.flipT > 0) this.flipT -= dt;
      if (this.held) return;
      if (this.z > 0) { this.vz -= 900 * dt; this.z = Math.max(0, this.z + this.vz * dt); }
      const fam = this.fam;
      let tx, ty, sp;
      if (!this.baby) { tx = fam.tx; ty = fam.ty; sp = fam.speed; }
      else {
        const lead = this.lost ? null : (this.idx === 0 ? fam.mom : fam.kids[this.idx - 1]);
        if (lead && lead.trail.length > 6) { const p = lead.trail[0]; tx = p[0]; ty = p[1]; } else if (lead) { tx = lead.x; ty = lead.y; } else { tx = this.x; ty = this.y; }
        sp = fam.speed * 1.25;
      }
      const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      const minD = this.baby ? 22 * this.s : 6;
      if (d > minD) {
        const v = Math.min(sp, d * 2.5) * (this.swim ? 1 : 0.8);
        this.x += dx / d * v * dt; this.y += dy / d * v * dt;
        if (Math.abs(dx) > 2) this.dir = dx > 0 ? 1 : -1;
        this.walk += dt * 14;
        if (this.swim && Math.random() < dt * 6) N8.drop(this.x - this.dir * 10 * this.s, this.y + 1, 4.5 * this.s, 0.1);
      }
      this.trail.push([this.x, this.y]); if (this.trail.length > 10) this.trail.shift();
      // react to ripples
      const e = N8.waveEnergy(this.x, this.y, 30);
      if (e > 0.075 && this.emo !== 'scared' && this.swim) {
        this.setEmo('scared', 1.3); this.z = 0.1; this.vz = 160; this.flap = 1; if (this.baby) A.peep(1, 1.2, panOf(this.x)); else A.quack(0.8, 'alarm', panOf(this.x));
        if (this.baby) fam.huddle = 2; else fam.protect = 1.5;
      } else if (e > 0.025 && this.emo === 'neutral' && this.swim && Math.random() < 0.02) { this.setEmo('happy', 1.5); this.headBob = 1; if (this.baby) A.peep(0.6, rand(0.9, 1.2), panOf(this.x)); }
      if (this.baby && N8.weather && N8.weather.rain > 0.4 && Math.random() < dt * 0.3) { this.setEmo('happy', 1.5); this.flap = 1; A.peep(0.5, 1.1, panOf(this.x)); }
      // nibble floating leaves
      if (this.baby && this.swim && Math.random() < dt * 0.5) {
        const lf = N8.floaterAt(this.x + this.dir * 20, this.y, 40);
        if (lf && lf.type === 'leaf') { this.beak = 1; lf.vx += this.dir * 20; lf.spin += 3; this.setEmo('happy', 1); A.peep(0.4, 1.3, panOf(this.x)); N8.discover('duckling:nibble'); }
      }
      this.headBob *= Math.pow(0.05, dt);
    }
    tap() {
      const now = N8.time; this.tapT = this.tapT.filter((t) => now - t < 3); this.tapT.push(now);
      N8.attention = { x: this.x, y: this.y, t: now };
      if (!this.baby) { this.beak = 1; this.flap = 1; this.setEmo('happy', 1.5); A.quack(1, 'happy', panOf(this.x)); this.fam.gather = 3; this.fam.kids.forEach((k, i) => N8.later((300 + i * 160) / 1000, () => { k.beak = 1; k.setEmo('happy', 1); A.peep(0.7, 1 + i * 0.12, panOf(k.x)); })); return 'momQuack'; }
      if (this.tapT.length >= 2 && this.swim) { this.flipT = 1.4; this.setEmo('happy', 1.5); N8.drop(this.x, this.y, 7 * this.s, 0.5, 0.3); A.bubble(1, 700); return 'dabble'; }
      this.flap = 1; this.beak = 1; this.z = 0.1; this.vz = 140; this.setEmo(this.lost ? 'sad' : 'happy', 1.4); A.peep(1, 1, panOf(this.x));
      return this.lost ? 'lostPeep' : 'peep';
    }
    pick() { if (!this.baby) return false; this.held = true; this.setEmo('surprised', 1); this.flap = 1; A.peep(1, 1.3, panOf(this.x)); return true; }
    drop(x, y) {
      this.held = false; this.x = x; this.y = Math.max(350, y); this.z = 30; this.vz = 0;
      const fam = this.fam;
      const momP = N8.puddleAt(fam.mom.x, fam.mom.y), myP = N8.puddleAt(this.x, this.y);
      if (myP && momP && myP.id !== momP.id) { this.lost = true; this.setEmo('sad', 3); A.peep(0.8, 0.85, panOf(this.x)); fam.mom.setEmo('surprised', 2); A.quack(0.8, 'alarm', panOf(fam.mom.x)); fam.seek = this; N8.discover('duckling:moved'); }
      else { this.lost = false; this.setEmo('happy', 2); A.peep(0.8, 1.2, panOf(this.x)); }
    }
    params() {
      const et = this.emo === 'happy' ? 'happy' : this.emo === 'scared' || this.emo === 'surprised' ? 'wide' : this.emo === 'sad' ? 'sad' : this.emo === 'sleep' ? 'closed' : 'normal';
      const flap = this.flap > 0.05 ? Math.abs(Math.sin(this.t * 22)) * this.flap : 0;
      return { x: this.x, y: this.y - this.z, s: this.s, dir: this.dir, swim: this.swim && !this.held, walk: this.walk, flap, beak: this.beak, eyeType: et, headBob: Math.sin(this.t * 3) * 0.8 + this.headBob * -3, blush: this.emo === 'happy' ? 1 : 0, rot: this.flipT > 0 ? Math.sin(Math.min(1, (1.4 - this.flipT) * 3) * Math.PI) * 1.2 * (this.flipT > 0.2 ? 1 : this.flipT * 5) : 0 };
    }
    draw(ctx) {
      const P = this.params();
      if (this.held) { P.y -= 0; P.swim = false; }
      if (P.swim) {
        ctx.save(); ctx.beginPath(); ctx.rect(this.x - 80, this.y - 120, 160, 120 - (this.baby ? 1 : 2) * this.s); ctx.clip();
        P.y = this.y + (this.baby ? 3 : 5) * this.s;
        if (this.flipT > 0.2) P.y += 10 * this.s;
        (this.baby ? SPR.duckling : SPR.duck)(ctx, P); ctx.restore();
        ctx.strokeStyle = N8.K('#f4f8fb', 0.55); ctx.lineWidth = 1.2;
        SPR.ellipse(ctx, this.x, this.y, (this.baby ? 16 : 30) * this.s, (this.baby ? 4 : 6) * this.s); ctx.stroke();
      } else (this.baby ? SPR.duckling : SPR.duck)(ctx, P);
      if (this.lost && this.emo !== 'happy' && Math.random() < 0.02) N8.icon('note', this.x, this.y - 40 * this.s, { s: this.s * 0.8, col: '#7a8fb0' });
    }
    drawRefl(ctx) {
      if (!this.swim || this.held) return;
      const P = this.params(); P.swim = true;
      ctx.save(); ctx.translate(0, 2 * this.y); ctx.scale(1, -1); (this.baby ? SPR.duckling : SPR.duck)(ctx, P); ctx.restore();
    }
    hit(x, y) { const s = this.s, w = this.baby ? 22 : 36, h = this.baby ? 26 : 40; return Math.abs(x - this.x) < w * s + 10 && Math.abs(y - (this.y - this.z - h * 0.5 * s)) < h * s * 0.6 + 10; }
  }
  class DuckFamily {
    constructor() {
      this.type = 'ducks'; this.alive = true; this.t = 0; this.stay = rand(70, 100);
      const sx = 1400, sy = 440;
      this.mom = new Duck(sx, sy, false, this, -1);
      this.kids = []; for (let i = 0; i < 4; i++) this.kids.push(new Duck(sx + 30 + i * 26, sy + 6 + i * 4, true, this, i));
      this.tx = sx; this.ty = sy; this.speed = 55; this.phase = 'arrive'; this.goal = null; this.huddle = 0; this.protect = 0; this.gather = 0; this.seek = null;
      this.pickGoal();
    }
    members() { return [this.mom].concat(this.kids); }
    pickGoal() {
      const ps = N8.bigPuddles(9000);
      const pud = this.pud && ps.find((p) => p.id === this.pud.id) ? this.pud : (ps.sort((a, b) => b.area - a.area)[0]);
      this.pud = pud;
      const sp = pud ? N8.waterSpot(pud) : [700, 700];
      this.tx = sp[0]; this.ty = sp[1];
    }
    update(dt) {
      this.t += dt;
      const m = this.mom;
      if (this.phase === 'arrive') { if (Math.hypot(m.x - this.tx, m.y - this.ty) < 20) { this.phase = 'swim'; m.setEmo('happy', 2); A.quack(0.8, 'happy', panOf(m.x)); } }
      else if (this.phase === 'swim') {
        if (Math.hypot(m.x - this.tx, m.y - this.ty) < 14 || Math.random() < dt * 0.08) this.pickGoal();
        if (this.seek) {
          const k = this.seek; this.tx = k.x; this.ty = k.y; this.speed = 70;
          if (Math.hypot(m.x - k.x, m.y - k.y) < 40) { k.lost = false; k.setEmo('joy', 2); k.flap = 1; m.setEmo('happy', 2); A.peep(1, 1.3, panOf(k.x)); A.quack(0.8, 'happy', panOf(m.x)); this.seek = null; this.speed = 55; N8.discover('ducks:reunion'); for (let i = 0; i < 3; i++) N8.icon('heart', k.x + rand(-10, 10), k.y - 30); }
        }
        if (this.t > this.stay) { this.phase = 'leave'; this.tx = -80; this.ty = 470; this.speed = 60; m.setEmo('happy', 2); A.quack(0.7, 'happy', panOf(m.x)); }
      } else if (this.phase === 'leave') { if (m.x < -40) this.alive = false; }
      if (this.seekPoint) {
        const S = this.seekPoint; S.t -= dt; this.tx = S.x; this.ty = S.y; this.speed = 85;
        if (this.phase === 'leave') { this.phase = 'swim'; this.stay = this.t + 25; }
        if (Math.hypot(m.x - S.x, m.y - S.y) < 26 || S.t < 0) {
          this.seekPoint = null; this.speed = 55; if (this.phase === 'arrive') this.phase = 'swim';
          const Z = N8.zoneAt(m.x, m.y);
          this.kids.forEach((k, i) => N8.later(0.2 + i * 0.25, () => { if (k.swim) { k.flipT = 1.4; N8.addFlot('bubble', k.x, k.y, { s: 1 }); N8.drop(k.x, k.y, 6 * k.s, 0.4, 0.2); } A.water(Z.notes[i % Z.notes.length] - 12, 0.35, { timbre: Z.inst, pan: panOf(k.x) }); }));
          m.setEmo('happy', 2); A.quack(0.8, 'happy', panOf(m.x)); N8.discover('ducks:dabble:' + Z.id, true);
        }
      }
      if (this.protect > 0) { this.protect -= dt; m.flap = 1; m.setEmo('surprised', 0.5); }
      if (this.huddle > 0) this.huddle -= dt;
      m.update(dt); this.kids.forEach((k) => k.update(dt));
    }
  }
  N8.DuckFamily = DuckFamily;

  // ======================= FLOATERS: leaves & boats =======================
  const floaters = (N8.floaters = []);
  N8.floaterAt = function (x, y, r) { let best = null, bd = r || 30; for (const f of floaters) { if (!f.alive || f.state === 'held') continue; const d = Math.hypot(f.x - x, (f.y - y) * 1.5); if (d < bd) { bd = d; best = f; } } return best; };
  class Leaf {
    constructor(x, y, opts) {
      opts = opts || {};
      this.type = 'leaf'; this.alive = true; this.x = x; this.y = y; this.z = opts.z || 0; this.vx = 0; this.vy = 0; this.rot = rand(0, 6.28); this.spin = 0;
      this.col = opts.col || pick(['#b98a3d', '#9b6a33', '#c99f45', '#d4a83f', '#a8742e', '#c27a35']); this.size = rand(10, 14); this.soak = 0; this.state = this.z > 0 ? 'fall' : 'ground';
      this.sway = rand(0, 6); this.sunk = false; this.alpha = 1; this.rider = null;
      if (this.state === 'ground' && N8.isWater(x, y)) this.state = 'float';
    }
    get s() { return pscale(this.y); }
    update(dt) {
      if (this.state === 'hop') {
        const h = this.hop; h.t += dt; const f = clamp(h.t / h.d, 0, 1);
        this.x = lerp(h.x0, h.x1, f); this.y = lerp(h.y0, h.y1, f); this.z = Math.sin(f * Math.PI) * 80; this.rot += dt * 5; this.sway += dt * 6;
        if (f >= 1) { this.z = 0; this.hop = null; if (N8.isWater(this.x, this.y)) { this.state = 'float'; N8.drop(this.x, this.y, 5 * this.s, 0.3); N8.playAt(this.x, this.y, 0.35, 'leaf'); } else this.state = 'ground'; }
        return;
      }
      if (this.state === 'fall') {
        this.sway += dt * 3; this.z -= 60 * dt; this.x += Math.sin(this.sway) * 40 * dt + (N8.weather ? N8.weather.wind * 120 * dt : 0); this.rot += Math.cos(this.sway) * dt * 2;
        if (this.z <= 0) { this.z = 0; if (N8.isWater(this.x, this.y)) { this.state = 'float'; N8.drop(this.x, this.y, 5 * this.s, 0.25); N8.playAt(this.x, this.y, 0.25, 'leaf'); } else this.state = 'ground'; }
        return;
      }
      if (this.state === 'float') {
        const w = N8.waveAt(this.x, this.y);
        this.vx += -w.sx * 5200 * dt; this.vy += -w.sy * 2600 * dt;
        this.vx += (N8.weather ? N8.weather.wind * 18 : 0) * dt;
        this.vx *= Math.pow(0.4, dt); this.vy *= Math.pow(0.4, dt);
        const sp = Math.hypot(this.vx, this.vy); if (sp > 60) { this.vx *= 60 / sp; this.vy *= 60 / sp; }
        const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt * 0.5;
        if (N8.isWater(nx, ny)) { this.x = nx; this.y = ny; } else { this.vx *= -0.5; this.vy *= -0.5; }
        if (!N8.isWater(this.x, this.y)) this.state = 'ground';
        this.spin *= Math.pow(0.3, dt); this.rot += (this.spin + this.vx * 0.01) * dt;
        this.soak = Math.min(1.2, this.soak + dt / (this.rider ? 50 : 95));
        if (this.soak >= 1) { this.alpha -= dt / 8; if (this.alpha <= 0) { this.alive = false; this.sunk = true; decals.push({ k: 'stain', x: this.x, y: this.y, r: this.size * this.s * 1.1, rot: this.rot, life: 120, max: 120 }); } }
      } else if (this.state === 'ground') {
        if (N8.isWater(this.x, this.y)) this.state = 'float';
      }
    }
    tap() { if (this.state === 'float') { this.spin = 6; N8.drop(this.x, this.y, 5 * this.s, 0.3); N8.playAt(this.x, this.y, 0.4, 'leaf'); return 'leafSpin'; } this.z = 30; this.state = 'fall'; A.rustle(0.6, panOf(this.x)); return 'leafFlip'; }
    pick() { this.state = 'held'; A.rustle(0.4, panOf(this.x)); return true; }
    drop(x, y) {
      this.x = x; this.y = Math.max(330, y); this.z = 20; this.state = 'fall';
      // onto a frog -> hat
      for (const a of actors) if (a.type === 'frog' && a.state !== 'held' && (a.hit(x, y) || a.hit(x, y + 20))) {
        this.alive = false; a.hat = this.col === '#c99f45' ? 2 : 1; a.setEmo('love', 3); a.gest('hatHold', 1.2); A.croak(a.voice + 5, 'happy', panOf(a.x)); N8.icon('heart', a.x, a.y - 80 * a.s); N8.discover('leaf:hat'); return;
      }
    }
    params() { return { x: this.x, y: this.y - this.z, s: this.s, rot: this.rot, col: this.col, size: this.size, soak: this.soak, alpha: this.alpha, flat: this.state === 'fall' || this.state === 'hop' ? 0.4 + Math.abs(Math.sin(this.sway)) * 0.5 : 0.55 }; }
    draw(ctx) { if (this.state === 'held') { const P = this.params(); P.flat = 0.8; SPR.leaf(ctx, P); return; } SPR.leaf(ctx, this.params()); }
    drawRefl(ctx) { if ((this.state === 'fall' || this.state === 'hop') && this.z > 4) { const P = this.params(); ctx.save(); ctx.translate(0, 2 * this.y); ctx.scale(1, -1); P.y = this.y + this.z; SPR.leaf(ctx, P); ctx.restore(); } }
    hit(x, y) { const s = this.s * this.size * 2 + 14; return Math.abs(x - this.x) < s && Math.abs(y - (this.y - this.z)) < s * 0.7; }
  }
  N8.Leaf = Leaf;
  class Boat {
    constructor(x, y) { this.type = 'boat'; this.alive = true; this.x = x; this.y = y; this.vx = 8; this.vy = 0; this.rot = 0; this.sag = 0; this.state = 'float'; this.rider = null; this.t = 0; this.z = 0; this.age = 0; }
    get s() { return pscale(this.y) * 1.25; }
    update(dt) {
      this.t += dt; this.age += dt;
      if (this.state === 'held') return;
      if (this.target) { const T = this.target; T.t -= dt; const dx = T.x - this.x, dy = T.y - this.y, d = Math.hypot(dx, dy); if (d > 15) { this.vx += dx / d * 70 * dt; this.vy += dy / d * 70 * dt; } if (T.t < 0 || d < 15) { this.target = null; N8.discover('boat:arrive', true); } }
      const w = N8.waveAt(this.x, this.y);
      this.vx += -w.sx * 3200 * dt + (N8.weather ? N8.weather.wind * 30 : 0) * dt; this.vy += -w.sy * 1600 * dt;
      this.vx *= Math.pow(0.5, dt); this.vy *= Math.pow(0.5, dt);
      const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt * 0.5;
      if (N8.isWater(nx, ny)) { this.x = nx; this.y = ny; } else { this.vx *= -0.6; this.vy *= -0.6; }
      this.rot = Math.sin(this.t * 1.7) * 0.06 + w.sx * 6;
      this.sag = clamp((this.age - 45) / 40, 0, 1);
      if (this.sag >= 1) {
        this.alive = false; decals.push({ k: 'stain', x: this.x, y: this.y, r: 26 * this.s, life: 90, max: 90 });
        N8.drop(this.x, this.y, 10 * this.s, 0.6); A.bubble(1, 300); N8.later((200) / 1000, () => A.bubble(0.8, 420));
        if (this.rider) { this.rider.setEmo('surprised', 1.2); }
        for (const a of actors) if (a.type === 'frog' && Math.hypot(a.x - this.x, a.y - this.y) < 260) { a.setEmo('sad', 3); a.gest('droop', 3); }
        N8.discover('boat:sank');
      }
      if (!N8.isWater(this.x, this.y)) { const p = N8.nearestPuddle(this.x, this.y); if (p) { this.x = lerp(this.x, p.cx, 0.02); this.y = lerp(this.y, p.cy, 0.02); } }
    }
    tap() { this.vx += rand(-40, 40); this.vy += rand(-20, 20); N8.drop(this.x, this.y, 6 * this.s, 0.4); N8.playAt(this.x, this.y, 0.4, 'boat'); return 'boatPush'; }
    pick() { this.state = 'held'; return true; }
    drop(x, y) { this.x = x; this.y = y; this.state = 'float'; if (!N8.isWater(x, y)) { const p = N8.nearestPuddle(x, y); const sp = N8.waterSpot(p); if (sp) { this.x = sp[0]; this.y = sp[1]; } } N8.drop(this.x, this.y, 8 * this.s, 0.5); }
    draw(ctx) { const s = this.s; SPR.boat(ctx, { x: this.x, y: this.y, s, rot: this.rot, sag: this.sag }); ctx.strokeStyle = N8.K('#f4f8fb', 0.5); ctx.lineWidth = 1.2; SPR.ellipse(ctx, this.x, this.y + 1, 28 * s, 5 * s); ctx.stroke(); }
    drawRefl(ctx) { ctx.save(); ctx.translate(0, 2 * this.y); ctx.scale(1, -1); SPR.boat(ctx, { x: this.x, y: this.y, s: this.s, rot: -this.rot, sag: this.sag }); ctx.restore(); }
    hit(x, y) { const s = this.s; return Math.abs(x - this.x) < 32 * s + 8 && Math.abs(y - (this.y - 12 * s)) < 22 * s + 8; }
  }
  N8.Boat = Boat;

  // ======================= ROBIN =======================
  class Robin {
    constructor() {
      this.type = 'robin'; this.alive = true; this.t = 0; this.state = 'flyIn'; this.fly = true; this.wing = 0; this.dir = 1;
      this.x = -30; this.y = 380; this.z = 260; this.emo = 'neutral'; this.emoT = 0; this.stay = rand(35, 55); this.actT = 2; this.flap = 0; this.head = 0; this.fluff = 0; this.beak = 0;
      this.pickSpot();
    }
    get s() { return pscale(this.y) * 1.7; }
    pickSpot() { const p = pick(N8.bigPuddles(5000)) || N8.DEPTH.puddles[0]; const sp = N8.edgeSpot(p) || [600, 600]; this.tx = sp[0]; this.ty = sp[1]; this.pud = p; }
    setEmo(e, d) { this.emo = e; this.emoT = d || 2; }
    update(dt) {
      this.t += dt; this.wing += dt * 26;
      if (this.emoT > 0) { this.emoT -= dt; if (this.emoT <= 0) this.emo = 'neutral'; }
      this.beak *= Math.pow(0.02, dt); this.flap *= Math.pow(0.05, dt);
      if (this.state === 'flyIn' || this.state === 'flyOut' || this.state === 'flee') {
        const tz = this.state === 'flyIn' ? 0 : 280;
        const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
        const sp = this.state === 'flee' ? 420 : 260;
        if (d > 4) { this.x += dx / d * Math.min(sp * dt, d); this.y += dy / d * Math.min(sp * dt, d); this.dir = dx >= 0 ? 1 : -1; }
        this.z = lerp(this.z, tz, dt * 1.8);
        if (this.state === 'flyIn' && d < 6 && this.z < 3) { this.state = 'stand'; this.fly = false; this.z = 0; this.setEmo('happy', 1); A.chirp([67, 72, 74], panOf(this.x)); if (this.bathNext && N8.isWater(this.x, this.y)) { this.bathNext = false; this.state = 'bathe'; this.actT = rand(2.5, 4); A.splash(0.4, panOf(this.x)); N8.discover('robin:bath'); } }
        if ((this.state === 'flyOut') && d < 10) this.alive = false;
        if (this.state === 'flee' && d < 10) { this.state = 'perch'; this.perchT = rand(3, 5); }
        return;
      }
      if (this.state === 'perch') { this.fly = false; this.perchT -= dt; if (this.perchT < 0) { this.pickSpot(); this.state = 'flyIn'; this.fly = true; } return; }
      this.stay -= dt;
      if (this.stay < 0) { this.state = 'flyOut'; this.fly = true; this.tx = 1500; this.ty = 300; return; }
      this.actT -= dt;
      if (this.state === 'bathe') {
        this.fluff = 1; this.flap = 1;
        if (Math.random() < dt * 10) { N8.drop(this.x + rand(-8, 8), this.y + rand(-2, 3), 4 * this.s, 0.18, 0.15); N8.spawnDrop(this.x, this.y - 8, rand(-50, 50), rand(-10, 10), rand(80, 160), 1.5, { quiet: Math.random() < 0.8 }); }
        if (this.actT < 0) { this.state = 'stand'; this.fluff = 0; this.actT = 2; this.setEmo('happy', 2); }
        return;
      }
      if (this.actT < 0) {
        this.actT = rand(1.5, 3.5);
        const r = Math.random();
        if (r < 0.3) { // hop
          const a = rand(0, 6.28); const nx = this.x + Math.cos(a) * 26, ny = this.y + Math.sin(a) * 8; this.x = nx; this.y = ny; this.dir = Math.cos(a) > 0 ? 1 : -1;
          if (N8.isWater(this.x, this.y) && Math.random() < 0.6) { this.state = 'bathe'; this.actT = rand(2.5, 4); N8.discover('robin:bath'); A.splash(0.4, panOf(this.x)); }
        } else if (r < 0.55) { this.head = 0.8; N8.later((500) / 1000, () => (this.head = 0)); N8.drop(this.x + this.dir * 10 * this.s, this.y + 4, 3.5 * this.s, 0.12); }
        else if (r < 0.85) { this.sing(); }
        else this.dir = -this.dir;
      }
    }
    sing() { this.beak = 1; this.setEmo('happy', 1.2); const mem = N8.melody && N8.melody.length ? N8.melody.slice(-4).map((m) => m.m) : [72, 74, 76, 79]; A.chirp(mem.map((m) => m - 12), panOf(this.x)); N8.icon('note', this.x, this.y - 40 * this.s, { s: this.s * 0.8, col: '#d9773a' }); }
    tap() { if (this.fly) return 'none'; this.state = 'flee'; this.fly = true; this.setEmo('surprised', 2); A.chirp([79, 84], panOf(this.x)); const tr = pick(GEO.trees); this.tx = tr.x; this.ty = tr.y + 30; return 'robinFlee'; }
    startle() { if (this.state === 'stand' || this.state === 'bathe') { this.tap(); } }
    draw(ctx) {
      const s = this.s, y = this.y - this.z;
      if (this.z > 2) { ctx.fillStyle = 'rgba(40,40,45,0.12)'; SPR.ellipse(ctx, this.x, this.y, 10 * s, 3 * s); ctx.fill(); }
      const et = this.emo === 'happy' ? 'happy' : this.emo === 'surprised' ? 'wide' : 'normal';
      if (this.state === 'bathe') { ctx.save(); ctx.beginPath(); ctx.rect(this.x - 50, y - 80, 100, 79); ctx.clip(); SPR.robin(ctx, { x: this.x, y: y + 6 * s, s, dir: this.dir, fly: false, fluff: 1, flap: Math.abs(Math.sin(this.t * 20)), eyeType: 'happy' }); ctx.restore(); return; }
      SPR.robin(ctx, { x: this.x, y, s, dir: this.dir, fly: this.fly, wing: this.wing, flap: this.flap, head: this.head, beak: this.beak, eyeType: et, rot: this.fly ? -0.1 : 0 });
    }
    drawRefl(ctx) { if (this.state === 'stand' && N8.isWater(this.x, this.y + 10)) { ctx.save(); ctx.translate(0, 2 * this.y); ctx.scale(1, -1); SPR.robin(ctx, { x: this.x, y: this.y, s: this.s, dir: this.dir }); ctx.restore(); } }
    hit(x, y) { const s = this.s; return Math.abs(x - this.x) < 24 * s + 10 && Math.abs(y - (this.y - this.z - 15 * s)) < 22 * s + 10; }
  }
  N8.Robin = Robin;

  // ======================= SNAIL =======================
  class Snail {
    constructor() {
      this.type = 'snail'; this.alive = true; this.t = 0; this.side = Math.random() < 0.5 ? 'L' : 'R';
      this.x = this.side === 'L' ? 700 : 1080; this.y = this.side === 'L' ? GEO.leftCurbY(700) - 2 : GEO.rightCurbY(1080) - 3; this.dir = this.side === 'L' ? -1 : 1;
      this.out = 0; this.stalk = 1; this.emo = 'neutral'; this.hideT = 0; this.lastTrail = [this.x, this.y]; this.taps = 0; this.speed = 5;
    }
    get s() { return pscale(this.y) * 1.5; }
    update(dt) {
      this.t += dt;
      const rain = N8.weather ? N8.weather.rain : 0;
      if (this.hideT > 0) { this.hideT -= dt; this.out = lerp(this.out, 0, dt * 8); if (this.hideT <= 0) { this.emo = 'shy'; this.peekT = 1.5; } return; }
      if (this.peekT > 0) { this.peekT -= dt; this.out = lerp(this.out, 0.35, dt * 3); if (this.peekT <= 0) this.emo = rain > 0.2 ? 'happy' : 'neutral'; return; }
      this.out = lerp(this.out, 1, dt * 1.5);
      this.stalk = 0.85 + Math.sin(this.t * 2) * 0.15;
      if (this.goal || this.atWater) {
        if (this.goal) {
          const dx = this.goal[0] - this.x, dy = this.goal[1] - this.y, d = Math.hypot(dx, dy) || 1, sp = 20 * this.s * dt;
          if (d < 8 || N8.isWater(this.x + dx / d * 12, this.y + dy / d * 5)) { this.goal = null; this.atWater = 30; this.emo = 'happy'; A.pop(panOf(this.x)); N8.discover('snail:visit', true); }
          else { this.x += dx / d * sp; this.y += dy / d * sp; this.dir = dx < 0 ? -1 : 1; }
          if (Math.hypot(this.x - this.lastTrail[0], this.y - this.lastTrail[1]) > 10) { decals.push({ k: 'trail', x: this.lastTrail[0], y: this.lastTrail[1], x2: this.x - this.dir * 14 * this.s, y2: this.y, life: 60, max: 60 }); this.lastTrail = [this.x - this.dir * 14 * this.s, this.y]; }
        } else { this.atWater -= dt; if (this.atWater <= 0) this.alive = false; }
        return;
      }
      const sp = this.speed * (1 + rain * 1.5) * this.s;
      this.x += this.dir * sp * dt;
      this.y = this.side === 'L' ? GEO.leftCurbY(this.x) - 2 : GEO.rightCurbY(this.x) - 3;
      if (Math.hypot(this.x - this.lastTrail[0], this.y - this.lastTrail[1]) > 10) { decals.push({ k: 'trail', x: this.lastTrail[0], y: this.lastTrail[1], x2: this.x - this.dir * 14 * this.s, y2: this.y, life: 60, max: 60 }); this.lastTrail = [this.x - this.dir * 14 * this.s, this.y]; }
      if (rain > 0.3) this.emo = 'happy';
      if (this.x < 40 || this.x > 1400) this.alive = false;
      // splashed by drops / ripple energy near the kerb
      if (N8.time - (N8.lastSplash ? N8.lastSplash.t : -9) < 0.1 && Math.hypot(N8.lastSplash.x - this.x, (N8.lastSplash.y - this.y) * 1.5) < 120) this.hide();
    }
    hide() { if (this.hideT > 0) return; this.hideT = 3; this.emo = 'surprised'; A.pop(panOf(this.x)); }
    tap() { this.taps++; this.hide(); return this.taps > 2 ? 'snailShy' : 'snailHide'; }
    draw(ctx) { SPR.snail(ctx, { x: this.x, y: this.y, s: this.s, dir: this.dir, out: this.out, stalk: this.stalk, eyeType: this.emo === 'happy' ? 'happy' : 'normal', blush: this.emo === 'shy' }); }
    drawRefl() { }
    hit(x, y) { const s = this.s; return Math.abs(x - this.x) < 26 * s + 12 && Math.abs(y - (this.y - 12 * s)) < 18 * s + 12; }
  }
  N8.Snail = Snail;

  // ======================= CAT =======================
  class Cat {
    constructor() {
      this.type = 'cat'; this.alive = true; this.t = 0; this.x = 1450; this.y = 392; this.tx = 1290; this.state = 'walkIn'; this.emo = 'curious'; this.emoT = 0;
      this.arch = 0; this.tail = 0; this.ears = 0; this.headTilt = 0; this.mouth = 0; this.taps = []; this.stay = rand(60, 90); this.lookX = 0; this.dir = -1;
    }
    get s() { return pscale(this.y) * 1.55; }
    setEmo(e, d) { this.emo = e; this.emoT = d || 2; }
    update(dt) {
      this.t += dt;
      if (this.emoT > 0) { this.emoT -= dt; if (this.emoT <= 0) this.emo = 'neutral'; }
      this.arch = lerp(this.arch, this.emo === 'startle' ? 1 : 0, dt * 8);
      this.mouth *= Math.pow(0.05, dt);
      this.tail = Math.sin(this.t * (this.emo === 'angry' ? 7 : 1.6)) * (this.emo === 'angry' ? 1.5 : 1);
      const at = N8.attention; this.lookX = lerp(this.lookX, clamp((at.x - this.x) / 200, -1, 1), 0.05);
      if (this.visit) {
        const V = this.visit; V.t += dt;
        if (V.phase === 'go' || V.phase === 'back') {
          const tx = V.phase === 'go' ? V.x : V.home[0], ty = V.phase === 'go' ? V.y : V.home[1];
          const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
          if (d > 3) { this.x += dx / d * Math.min(d, 95 * dt); this.y += dy / d * Math.min(d, 95 * dt); this.dir = dx < 0 ? -1 : 1; }
          else if (V.phase === 'go') { V.phase = 'paw'; V.t = 0; } else { this.visit = null; this.state = 'sit'; }
        } else if (V.phase === 'paw') {
          if (V.t > 0.7 && !V.touched) {
            V.touched = true; let wx = this.x, wy = this.y + 14;
            for (let k = 0; k < 20 && !N8.isWater(wx, wy); k++) wy += 6;
            if (N8.isWater(wx, wy)) { N8.drop(wx, wy, 7 * pscale(wy), 0.6, 0.2); N8.playAt(wx, wy, 0.5, 'cat'); }
            this.setEmo('startle', 1); this.mouth = 1; A.meow('startle', panOf(this.x));
          }
          if (V.t > 2) { this.setEmo('happy', 2); V.phase = 'back'; N8.discover('cat:paw', true); }
        }
        return;
      }
      if (this.state === 'walkIn' || this.state === 'leave') {
        const d = this.tx - this.x; this.x += Math.sign(d) * Math.min(Math.abs(d), 45 * dt); this.y = GEO.rightCurbY(this.x) - 10;
        this.dir = d < 0 ? -1 : 1;
        if (Math.abs(d) < 2) { if (this.state === 'walkIn') { this.state = 'sit'; this.setEmo('happy', 2); A.meow('hello', panOf(this.x)); } else this.alive = false; }
        return;
      }
      this.dir = -1;
      this.stay -= dt; if (this.stay < 0) { this.state = 'leave'; this.tx = 1500; return; }
      // enjoys music
      if (N8.time - (N8.lastNoteT || -9) < 1.2 && this.emo === 'neutral') { this.headTilt = Math.sin(this.t * 4) * 0.2; } else this.headTilt = lerp(this.headTilt, 0, 0.1);
      // startled by big splashes
      const ls = N8.lastSplash;
      if (ls && N8.time - ls.t < 0.1 && ls.power > 0.8 && Math.hypot(ls.x - this.x, ls.y - this.y) < 360 && this.emo !== 'startle') { this.setEmo('startle', 1.2); this.mouth = 1; A.meow('startle', panOf(this.x)); N8.discover('cat:startle'); N8.later((1300) / 1000, () => this.setEmo('neutral', 1)); }
    }
    tap() {
      const now = N8.time; this.taps = this.taps.filter((t) => now - t < 5); this.taps.push(now);
      N8.attention = { x: this.x, y: this.y, t: now };
      if (this.taps.length >= 4) { this.setEmo('angry', 2.5); this.ears = -1; A.meow('startle', panOf(this.x)); N8.icon('anger', this.x + 10, this.y - 70 * this.s); N8.later((2600) / 1000, () => { if (this.alive && this.emo === 'angry') { this.state = 'leave'; this.tx = 1500; } }); return 'catAnnoyed'; }
      this.setEmo('happy', 2.5); this.mouth = 0.6; A.purr(panOf(this.x)); N8.icon('heart', this.x, this.y - 70 * this.s, { s: this.s }); return 'catPurr';
    }
    draw(ctx) {
      const et = this.emo === 'happy' ? 'happy' : this.emo === 'startle' ? 'wide' : this.emo === 'sleepy' ? 'closed' : 'normal';
      SPR.cat(ctx, { x: this.x, y: this.y, s: this.s, dir: this.dir, arch: this.arch, tail: this.tail, ears: this.ears, headTilt: this.headTilt, mouth: this.mouth, eyeType: et, lookX: this.lookX, blush: this.emo === 'happy' ? 1 : 0 });
    }
    drawRefl() { }
    hit(x, y) { const s = this.s; return Math.abs(x - this.x) < 26 * s + 10 && Math.abs(y - (this.y - 30 * s)) < 34 * s + 10; }
  }
  N8.Cat = Cat;

  // ======================= DRAGONFLY =======================
  class Dragonfly {
    constructor() { this.type = 'dragonfly'; this.alive = true; this.t = 0; this.x = -20; this.y = 600; this.z = 80; this.dir = 1; this.wing = 0; this.life = rand(22, 32); this.dipT = 2; this.pick(); }
    get s() { return pscale(this.y) * 1.3; }
    pick() { const p = pick(N8.bigPuddles(3000)); const sp = p ? N8.waterSpot(p) : [rand(200, 1200), rand(500, 950)]; this.tx = sp[0]; this.ty = sp[1]; }
    update(dt) {
      this.t += dt; this.wing += dt * 60; this.life -= dt;
      if (this.life < 0) { this.tx = 1550; this.ty = 400; }
      const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
      if (d > 5) { const sp = this.flee ? 600 : 160; this.x += dx / d * Math.min(d, sp * dt); this.y += dy / d * Math.min(d, sp * dt); this.dir = dx >= 0 ? 1 : -1; }
      else if (this.life > 0) {
        this.dipT -= dt; this.z = lerp(this.z, this.dipT < 0.3 ? 4 : 40, dt * 6);
        if (this.dipT < 0) { if (N8.isWater(this.x, this.y)) { N8.drop(this.x, this.y, 3.5 * this.s, 0.3, 0.2); N8.playAt(this.x, this.y, 0.3, 'dragonfly'); } this.dipT = rand(0.8, 1.6); if (this.focus > 0) { this.tx += rand(-30, 30); this.ty += rand(-10, 10); } else if (Math.random() < 0.6) this.pick(); }
      }
      if (this.flee) { this.fleeT -= dt; if (this.fleeT < 0) this.flee = false; }
      if (this.focus > 0) this.focus -= dt;
      if (this.life < 0 && this.x > 1500) this.alive = false;
    }
    tap() { this.flee = true; this.fleeT = 1.2; this.tx = this.x + rand(-300, 300); this.ty = clamp(this.y + rand(-200, 100), 420, 1000); return 'dragonflyDart'; }
    draw(ctx) { const s = this.s; ctx.fillStyle = 'rgba(40,40,45,0.1)'; SPR.ellipse(ctx, this.x, this.y, 10 * s, 2 * s); ctx.fill(); SPR.dragonfly(ctx, { x: this.x, y: this.y - this.z, s, dir: this.dir, wing: this.wing }); }
    drawRefl(ctx) { if (N8.isWater(this.x, this.y)) { ctx.save(); ctx.translate(0, 2 * this.y); ctx.scale(1, -1); SPR.dragonfly(ctx, { x: this.x, y: this.y + this.z, s: this.s, dir: this.dir, wing: this.wing }); ctx.restore(); } }
    hit(x, y) { return Math.abs(x - this.x) < 30 && Math.abs(y - (this.y - this.z)) < 26; }
  }
  N8.Dragonfly = Dragonfly;

  // ======================= RAIN CLOUD (player made) =======================
  class Cloud {
    constructor(x, y) {
      this.type = 'cloud'; this.alive = true; this.x = x; this.y = clamp(y, 70, 190); this.s = 1; this.t = 0; this.life = 22; this.dark = 0; this.alpha = 0; this.vx = 6;
      this.puffs = []; for (let i = 0; i < 9; i++) this.puffs.push([rand(-55, 55), rand(-14, 10) - (1 - Math.abs(i - 4) / 4) * 14, rand(22, 38), rand(0, 6)]);
      this.rainAcc = 0; this.held = false;
    }
    update(dt) {
      this.t += dt; this.life -= dt;
      this.alpha = Math.min(1, this.t * 1.5) * clamp(this.life / 3, 0, 1);
      if (this.target) {
        const T = this.target; T.t -= dt; this.x = lerp(this.x, T.x, Math.min(1, dt * 1.5)); this.dark = 1;
        if (Math.random() < dt * 30) N8.rainDrop(this.x + rand(-55, 55), T.y + rand(-50, 50), rand(800, 1000));
        if (Math.random() < dt * 6) N8.addWater(T.x + rand(-30, 30), T.y + rand(-15, 15), 40, 0.012);
        if (T.t < 0) this.target = null;
      } else if (!this.held) this.x += this.vx * dt;
      this.dark = lerp(this.dark, this.t > 1 && this.life > 2 ? 0.75 : 0.1, dt);
      if (this.t > 1 && this.life > 1.5) {
        this.rainAcc += dt * 22 * this.dark;
        while (this.rainAcc > 1) { this.rainAcc -= 1; const gx = this.x + rand(-60, 60), gy = rand(470, 1020); N8.rainDrop(gx, gy, rand(800, 1000)); }
        if (Math.random() < dt * 4) N8.addWater(this.x + rand(-60, 60), rand(500, 1000), 30, 0.012);
      }
      if (this.life <= 0 || this.x > 1600) this.alive = false;
    }
    tap() { this.life = Math.max(this.life, 12); this.dark = 1; this.rainAcc += 10; A.swish(0.4, panOf(this.x)); return 'cloudSqueeze'; }
    pick() { this.held = true; return true; }
    drop() { this.held = false; }
    draw(ctx) { SPR.cloud(ctx, { x: this.x, y: this.y, s: 1, dark: this.dark, alpha: this.alpha, puffs: this.puffs }); }
    drawRefl(ctx) {
      // mirrored through the sky-reflection mapping used by the water shader
      const H = N8.HOR, ry = H + (H - this.y) / 0.36;
      ctx.save(); ctx.translate(this.x, ry); ctx.scale(1, -1 / 0.36 * 0.5); ctx.translate(-this.x, -this.y);
      SPR.cloud(ctx, { x: this.x, y: this.y, s: 1, dark: this.dark, alpha: this.alpha * 0.8, puffs: this.puffs }); ctx.restore();
    }
    hit(x, y) { return Math.abs(x - this.x) < 80 && Math.abs(y - this.y) < 45; }
  }
  N8.Cloud = Cloud;

  // ======================= UMBRELLA helpers =======================
  N8.inUmbrella = function (x, y) {
    const U = N8.umb || GEO.umb;
    const c = Math.cos(-U.rot), s = Math.sin(-U.rot), dx = x - U.cx, dy = y - U.cy;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    return (lx * lx) / (U.rx * U.rx * 1.05) + (ly * ly) / (U.ry * U.ry * 1.1) < 1;
  };
  N8.umbShelterFull = function () { return actors.filter((a) => a.type === 'frog' && a.state === 'shelter').length >= 3; };
})();
