/* シャボン玉ライド — sky: cloud banks, cushion clouds, stars, rainbows, moon */
(function () {
  'use strict';
  const G = window.G, U = G.U;
  const S = (G.sky = {});
  S.clouds = []; S.stars = []; S.rainbows = []; S.lines = [];
  S.moon = { x: 0, y: 0, r: 22, a: 0 };

  /* ---------- cloud construction ---------- */
  function Cloud(o) {
    Object.assign(this, {
      x: 0, y: 0, w: 200, h: 90, kind: 'bank', layer: 0, vx: 0, vy: 0,
      tint: [1, 1, 1], tintT: [1, 1, 1], glow: 0, glowT: 0, alpha: 1, rain: 0, sad: 0,
      flowers: [], sparkles: 0, drip: [], vine: null, face: null, born: 0, grow: 1, puffs: [],
      squish: 0, squishV: 0, seed: Math.random() * 100, anchorX: 0, anchorY: 0, drift: 0, warm: 0.6,
    }, o);
    this.anchorX = this.x; this.anchorY = this.y;
    this.gen();
  }
  Cloud.prototype.gen = function () {
    const rng = U.mulberry((this.seed * 1000) | 0);
    const n = Math.round(U.clamp(this.w * this.h / 1400, 10, this.kind === 'bank' ? 46 : 26));
    const P = [];
    // body puffs: dome profile, flat-ish base
    for (let i = 0; i < n; i++) {
      const u = (rng() - 0.5) * 2;
      const x = u * Math.pow(Math.abs(u), 0.15) * this.w * 0.46;
      const prof = Math.sqrt(Math.max(0, 1 - Math.pow(x / (this.w * 0.52), 2)));
      const top = -this.h * (0.25 + 0.75 * prof) * (0.85 + 0.3 * rng());
      const r = this.h * (0.16 + 0.22 * rng()) * (0.55 + 0.6 * prof);
      const y = U.lerp(-r * 0.55, top + r * 0.8, Math.pow(rng(), 0.8));
      P.push({ ox: x, oy: y, r, dx: 0, dy: 0, vx: 0, vy: 0, v: (rng() * 4) | 0, flip: rng() < 0.5 ? -1 : 1, hn: 0, ph: rng() * 6.28 });
    }
    // base layer: wide flatter puffs along the bottom
    const nb = Math.max(3, Math.round(this.w / (this.h * 0.55)));
    for (let i = 0; i < nb; i++) {
      const x = ((i + 0.5) / nb - 0.5) * this.w * 0.9 + (rng() - 0.5) * 10;
      const r = this.h * (0.2 + 0.1 * rng());
      P.push({ ox: x, oy: -r * 0.35, r, dx: 0, dy: 0, vx: 0, vy: 0, v: (rng() * 4) | 0, flip: rng() < 0.5 ? -1 : 1, hn: 0, ph: rng() * 6.28, base: true });
    }
    let minY = 0;
    for (const p of P) minY = Math.min(minY, p.oy - p.r);
    for (const p of P) p.hn = U.clamp((p.oy - p.r * 0.3) / (minY || -1), 0, 1);
    // draw order: lower first so upper sunlit crowns overlap
    P.sort((a, b) => b.oy - a.oy);
    this.puffs = P;
    this.top = minY;
  };
  Cloud.prototype.update = function (dt) {
    const t = G.t;
    // drift
    const wf = this.kind === 'bank' ? 0.05 : 0.35;
    this.vx = U.damp(this.vx, G.wind.x * wf, 0.5, dt);
    this.vy = U.damp(this.vy, G.wind.y * wf * 0.3, 0.5, dt);
    if (this.kind === 'bank') {
      this.drift = U.clamp(this.drift + this.vx * dt, -60, 60);
      this.x = this.anchorX + this.drift + Math.sin(t * 0.017 + this.seed) * 22;
      this.y = this.anchorY + Math.sin(t * 0.013 + this.seed * 2) * 6;
    } else {
      this.x += this.vx * dt;
      this.y += this.vy * dt + Math.sin(t * 0.3 + this.seed) * 2 * dt;
      // keep in the sky band
      const yMin = 120 + this.h * 0.2, yMax = 590;
      if (this.y < yMin) this.y += (yMin - this.y) * dt;
      if (this.y > yMax) this.y += (yMax - this.y) * dt;
      const m = this.w * 0.6 + 40;
      if (this.x < -m) { this.x = G.W + m - 5; }
      if (this.x > G.W + m) { this.x = -m + 5; }
    }
    this.grow = Math.min(1, this.grow + dt * 0.25);
    // squish spring
    const acc = -60 * this.squish - 6 * this.squishV;
    this.squishV += acc * dt; this.squish += this.squishV * dt;
    // puff springs (dents & smears relax slowly -> visible traces)
    const k = this.kind === 'bank' ? 1.0 : 1.1, damp = this.kind === 'bank' ? 1.6 : 1.4;
    for (const p of this.puffs) {
      p.vx += (-k * p.dx - damp * p.vx) * dt;
      p.vy += (-k * p.dy - damp * p.vy) * dt;
      p.dx += p.vx * dt; p.dy += p.vy * dt;
    }
    for (let i = 0; i < 3; i++) this.tint[i] = U.damp(this.tint[i], this.tintT[i], 0.5, dt);
    this.glow = U.damp(this.glow, this.glowT, 0.6, dt);
    if (this.rain > 0) this.rain -= dt;
    if (this.sparkles > 0) this.sparkles -= dt * 0.02;
  };
  Cloud.prototype.puffPos = function (p) {
    const g = this.grow;
    const br = 1 + 0.025 * Math.sin(G.t * 0.4 + p.ph);
    const sqx = 1 + this.squish * 0.5, sqy = 1 - this.squish * 0.6;
    return { x: this.x + (p.ox * sqx + p.dx) * g, y: this.y + (p.oy * sqy + p.dy) * g, r: p.r * g * br };
  };
  // push puffs near a point (impact or smear)
  Cloud.prototype.poke = function (x, y, fx, fy, rad) {
    for (const p of this.puffs) {
      const q = this.puffPos(p);
      const d = U.dist(q.x, q.y, x, y);
      if (d < rad + q.r) {
        const f = 1 - d / (rad + q.r);
        p.vx += fx * f; p.vy += fy * f;
      }
    }
  };
  Cloud.prototype.contains = function (x, y, pad) {
    // loose box first (dented puffs may hang below the cloud's base for a while)
    if (Math.abs(x - this.x) > this.w * 0.8 + 40 + (pad || 0) || y > this.y + this.h * 0.9 + 40 + (pad || 0) || y < this.y + this.top - 40 - (pad || 0)) return false;
    for (const p of this.puffs) {
      const q = this.puffPos(p);
      if (U.dist(q.x, q.y, x, y) < q.r * 0.85 + (pad || 0)) return true;
    }
    return false;
  };
  Cloud.prototype.draw = function (bb) {
    const R = G.R;
    const sunDist = Math.hypot((this.x - G.sun.x) / G.W, (this.y - G.sun.y) / G.H * 0.6);
    const warm = U.clamp(1.25 - sunDist * 0.8, 0.55, 1) * this.warm;
    const tn = this.tint;
    let grey = tn[0] < 1 ? U.clamp((1 - tn[1]) * 5, 0, 1) : 0;
    if (this.rain > 0) grey = Math.max(grey, Math.min(1, this.rain) * 0.45);
    const pink = U.clamp((tn[0] - 1) * 9, 0, 1);
    const uv = R.puffUV;
    const st = this.stretch || 1;
    const hw = this.w * 0.5;
    for (const p of this.puffs) {
      const q = this.puffPos(p);
      const s = q.r * 3.2;
      const hx = U.clamp(p.ox / hw, -1, 1) * 0.5 + 0.5;
      R.pb.quad(q.x, q.y, s * st, s, 0, p.flip < 0 ? [uv[p.v][2], uv[p.v][1], uv[p.v][0], uv[p.v][3]] : uv[p.v], grey, pink, this.glow, this.alpha * (p.base ? 0.85 : 1), p.hn, warm, hx, this.flat || 0);
      if (bb) {
        const ex = s * st * 0.5, ey = s * 0.5;
        if (q.x - ex < bb[0]) bb[0] = q.x - ex; if (q.y - ey < bb[1]) bb[1] = q.y - ey;
        if (q.x + ex > bb[2]) bb[2] = q.x + ex; if (q.y + ey > bb[3]) bb[3] = q.y + ey;
      }
    }
  };

  /* ---------- world setup ---------- */
  S.build = function () {
    const W = G.W;
    S.clouds = [];
    const bank = (x, y, w, h, warm, seed) => S.clouds.push(new Cloud({ x, y, w, h, kind: 'bank', warm, seed }));
    // composition after the concept: heavy banks left & right, soft mass behind the bubble, layered horizon
    bank(W * 0.11, 205, W * 0.36, 210, 0.95, 11);
    bank(W * 0.02, 470, W * 0.28, 150, 1.0, 12);
    bank(W * 0.92, 190, W * 0.32, 170, 0.85, 13);
    bank(W * 0.9, 560, W * 0.36, 260, 0.92, 14);
    bank(W * 0.47, 600, W * 0.36, 150, 0.95, 15);
    const strat = (x, y, w, h, warm, seed) => S.clouds.push(new Cloud({ x, y, w, h, kind: 'bank', warm, seed, stretch: 2.4, flat: 1 }));
    strat(W * 0.2, 652, W * 0.42, 46, 1.0, 16);
    strat(W * 0.78, 664, W * 0.4, 40, 0.85, 17);
    strat(W * 0.5, 676, W * 0.5, 30, 1.0, 19);
    // cushion clouds (interactive)
    S.cushion(W * 0.2, 330, 1);
    S.cushion(W * 0.78, 300, 2);
    S.cushion(W * 0.62, 150, 3);
    S.cushion(W * 0.06, 150, 4);
    S.stars = []; S.rainbows = []; S.lines = [];
  };
  S.cushion = function (x, y, seed, opts) {
    const c = new Cloud(Object.assign({ x, y, w: U.rand(170, 230), h: U.rand(78, 100), kind: 'cushion', warm: 0.85, seed: seed + 40 }, opts || {}));
    S.clouds.push(c);
    return c;
  };
  S.cushions = () => S.clouds.filter((c) => c.kind !== 'bank');

  S.update = function (dt) {
    for (const c of S.clouds) c.update(dt);
    // stars
    for (const s of S.stars) { s.age += dt; s.y = U.damp(s.y, s.ty, 1.2, dt); s.x = U.damp(s.x, s.tx, 1.2, dt); }
    for (const r of S.rainbows) r.age += dt;
    U.removeIf(S.rainbows, (r) => r.age > r.life);
    // moon follows twilight
    const m = S.moon;
    m.x = G.W * 0.8; m.r = 22;
    m.y = U.lerp(560, 150, U.smooth(0.2, 1, G.phase));
    m.a = U.smooth(0.25, 0.8, G.phase) * (S.moonBoost ? 1 : 0.85);
  };
  S.addStar = function (x, y, tx, ty, big) {
    const s = { x, y, tx: tx == null ? x : tx, ty: ty == null ? y : ty, age: 0, size: big ? 1.4 : 1, ph: Math.random() * 6.28 };
    S.stars.push(s);
    G.stats.stars++;
    G.addVivid(0.01);
    // constellation: connect to nearby stars
    let best = null, bd = 1e9;
    for (const o of S.stars) {
      if (o === s) continue;
      const d = U.dist(o.tx, o.ty, s.tx, s.ty);
      if (d < 190 && d < bd) { bd = d; best = o; }
    }
    if (best) S.lines.push({ a: best, b: s, age: 0 });
    if (S.stars.length > 60) { const old = S.stars.shift(); U.removeIf(S.lines, (l) => l.a === old || l.b === old); }
    return s;
  };
  S.addRainbow = function (x, life) {
    const r = { cx: x, cy: G.horizon + 60, rad: U.rand(420, 560), age: 0, life: life || 70 };
    S.rainbows.push(r);
    if (S.rainbows.length > 2) S.rainbows.shift();
    G.emit('rainbow', r);
    return r;
  };
  S.rainbowUniforms = function () {
    const out = [[0, 0, 1, 0], [0, 0, 1, 0]];
    S.rainbows.slice(-2).forEach((r, i) => {
      const a = U.smooth(0, 4, r.age) * (1 - U.smooth(r.life - 8, r.life, r.age));
      out[i] = [r.cx, r.cy, r.rad, a * (0.6 + 0.4 * G.vivid)];
    });
    return out;
  };

  /* ---------- drawing ---------- */
  S.drawStars = function () {
    const R = G.R, t = G.t;
    const vis = 0.35 + 0.65 * G.phase;
    for (const l of S.lines) {
      l.age += G.dt;
      const a = Math.min(1, l.age / 2) * 0.35 * vis;
      R.sb.line(l.a.x, l.a.y, l.b.x, l.b.y, 3, R.atlas.streak, 1, 0.95, 0.85, a, 1);
    }
    for (const s of S.stars) {
      const tw = 0.7 + 0.3 * Math.sin(t * 2.2 + s.ph);
      const sz = 16 * s.size * Math.min(1, s.age * 1.5);
      R.spr('glow', s.x, s.y, sz * 2.5, sz * 2.5, 0, 1, 0.92, 0.75, 0.4 * tw * vis, 1);
      R.spr('spark', s.x, s.y, sz * 1.5 * tw, sz * 1.5 * tw, 0, 1, 0.97, 0.88, tw * vis, 1);
    }
  };
  S.drawBanks = function () {
    const bb = [1e9, 1e9, -1e9, -1e9];
    for (const c of S.clouds) if (c.kind === 'bank') c.draw(bb);
    G.R.drawCloudLayer(clampBB(bb), -0.6, 0.42);
  };
  function clampBB(bb) { return [Math.max(0, bb[0]), Math.max(0, bb[1]), Math.min(G.W, bb[2]), Math.min(G.H, bb[3])]; }
  S.drawCushions = function () {
    const R = G.R;
    const bb = [1e9, 1e9, -1e9, -1e9];
    for (const c of S.clouds) {
      if (c.kind === 'bank') continue;
      c.draw(bb);
    }
    if (bb[2] > bb[0]) G.R.drawCloudLayer(clampBB(bb), -0.6, 0.42);
    else G.R.pb.n = 0;
    // decorations on clouds
    const t = G.t;
    for (const c of S.clouds) {
      if (c.kind === 'bank') continue;
      for (const f of c.flowers) {
        f.grow = Math.min(1, f.grow + G.dt * 0.5);
        const x = c.x + f.ox * c.grow, y = c.y + c.top * 0.78 * c.grow + f.oy;
        const sz = 30 * f.grow;
        if (f.kind === 'star') R.spr('star5', x, y - sz * 0.3, sz * 0.8, sz * 0.8, Math.sin(t + f.ox) * 0.2, 1, 1, 1, f.grow);
        else R.spr('flower' + f.kind, x, y - sz * 0.35, sz, sz, Math.sin(t * 1.3 + f.ox) * 0.08, 1, 1, 1, f.grow);
      }
      if (c.sparkles > 0) {
        for (let i = 0; i < 5; i++) {
          const a = t * 0.3 + i * 1.25 + c.seed;
          const x = c.x + Math.cos(a) * c.w * 0.32, y = c.y + c.top * 0.45 + Math.sin(a * 1.7) * c.h * 0.25;
          const tw = Math.max(0, Math.sin(t * 3 + i * 2));
          R.spr('spark', x, y, 18 * tw, 18 * tw, 0, 1, 1, 1, Math.min(1, c.sparkles) * tw, 1);
        }
      }
      if (c.glow > 0.05) R.spr('glow', c.x, c.y + c.top * 0.4, c.w * 1.4, c.h * 1.6, 0, 1, 0.75, 0.45, c.glow * 0.35, 1);
    }
  };
  S.Cloud = Cloud;
})();
