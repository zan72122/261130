/* シャボン玉ライド — world: wind, particles, items, payload effects (combination matrix), events */
(function () {
  'use strict';
  const G = window.G, U = G.U;
  const Wd = (G.world = {});
  Wd.items = []; Wd.payloads = [];
  Wd.pref = { x: 0, y: 0 }; Wd.prefT = 0;
  Wd.phaseTarget = 0;

  /* ================= wind ================= */
  G.windAt = function (x, y) {
    let wx = G.wind.x + G.gust.x, wy = G.wind.y + G.gust.y;
    const st = G.stamps;
    for (let i = 0; i < st.length; i++) {
      const s = st[i];
      const dx = x - s.x, dy = y - s.y;
      const d2 = dx * dx + dy * dy, r2 = s.r * s.r;
      if (d2 > r2 * 4) continue;
      const f = s.life * Math.exp(-d2 / r2);
      wx += s.vx * f; wy += s.vy * f;
    }
    return { x: wx, y: wy };
  };
  Wd.updateWind = function (dt) {
    const t = G.t, B = G.bub;
    const wanderX = G.W * 0.5 + Math.sin(t * 0.043) * G.W * 0.27 + Math.sin(t * 0.11 + 1) * G.W * 0.07;
    const wanderY = 380 + Math.sin(t * 0.061 + 2) * 120 + Math.sin(t * 0.023) * 60;
    let tx = (wanderX - B.x) * 0.12, ty = (wanderY - B.y) * 0.1;
    const m = Math.hypot(tx, ty), mx = 26;
    if (m > mx) { tx *= mx / m; ty *= mx / m; }
    if (Wd.prefT > 0) {
      Wd.prefT -= dt;
      const k = Math.min(1, Wd.prefT / 5);
      tx = U.lerp(tx, Wd.pref.x, k); ty = U.lerp(ty, Wd.pref.y, k);
    }
    if (Wd.eventWindT > 0) { Wd.eventWindT -= dt; tx = U.lerp(tx, Wd.eventWind.x, 0.8); ty = U.lerp(ty, Wd.eventWind.y, 0.8); }
    const wr = Wd.prefT > 7 ? 1.6 : 0.45;
    G.wind.x = U.damp(G.wind.x, tx, wr, dt);
    G.wind.y = U.damp(G.wind.y, ty, wr, dt);
    G.gust.x *= Math.exp(-dt / 1.5); G.gust.y *= Math.exp(-dt / 1.5);
    for (const s of G.stamps) s.life -= dt / 1.3;
    U.removeIf(G.stamps, (s) => s.life <= 0);
  };
  Wd.lastStir = 0;
  Wd.dragWind = function (x, y, vx, vy) {
    let sp = Math.hypot(vx, vy);
    if (sp < 8) return;
    const cap = 1100;
    if (sp > cap) { vx *= cap / sp; vy *= cap / sp; sp = cap; }
    G.stamps.push({ x, y, vx: vx * 0.42, vy: vy * 0.42, r: 175, life: 1 });
    if (G.stamps.length > 40) G.stamps.shift();
    G.gust.x += vx * 0.01; G.gust.y += vy * 0.01;
    const gm = Math.hypot(G.gust.x, G.gust.y);
    if (gm > 170) { G.gust.x *= 170 / gm; G.gust.y *= 170 / gm; }
    Wd.pref = { x: vx / sp * 36, y: vy / sp * 24 }; Wd.prefT = 9;
    for (const c of G.sky.clouds) {
      if (Math.abs(c.x - x) < c.w * 0.7 + 80 && Math.abs(c.y + c.top * 0.5 - y) < c.h + 80) c.poke(x, y, vx * (c.kind === 'bank' ? 0.05 : 0.12), vy * (c.kind === 'bank' ? 0.05 : 0.12), 70);
    }
    const B = G.bub;
    const dx = (x - B.x) / B.r, dy = (y - B.y) / B.r;
    if (dx * dx + dy * dy < 1.15 && G.t - Wd.lastStir > 0.12) {
      Wd.lastStir = G.t;
      const cross = dx * vy - dy * vx;
      G.bubbles.addVortex(U.clamp(dx, -0.9, 0.9), U.clamp(dy, -0.9, 0.9), U.clamp(cross / 300, -3, 3), 0.42);
      G.bubbles.impulse(B, Math.atan2(dy, dx), Math.min(0.12, sp / 6000));
      G.outcome('stir');
    }
    if (Math.random() < 0.5) G.fx.streak(x, y, vx, vy);
    G.audio.wind(Math.min(1, sp / 900));
  };

  /* ================= particles ================= */
  const P = [];
  const fx = (G.fx = { list: P });
  fx.add = function (o) {
    if (P.length > 900) P.shift();
    const p = Object.assign({ x: 0, y: 0, vx: 0, vy: 0, life: 1, max: 1, size: 10, size1: null, rot: 0, vr: 0, col: [1, 1, 1], a: 1, add: 0, grav: 0, drag: 0, spr: 'glow', fade: 1, wind: 0, onLand: null, landY: 0, sx: 1 }, o);
    p.max = p.life;
    P.push(p);
    return p;
  };
  fx.spark = (x, y, col) => fx.add({ x, y, vx: U.rand(-60, 60), vy: U.rand(-70, 30), life: U.rand(0.4, 0.9), size: U.rand(8, 16), size1: 0, spr: 'spark', col: col || [1, 1, 1], add: 1, drag: 2, rot: Math.random() });
  fx.mist = (x, y, r) => {
    const cols = [[1, 0.7, 0.9], [0.7, 0.85, 1], [1, 0.95, 0.7], [0.75, 1, 0.85]];
    for (let i = 0; i < 6; i++) fx.add({ x: x + U.rand(-r, r) * 0.5, y: y + U.rand(-r, r) * 0.5, vx: U.rand(-20, 20), vy: U.rand(-20, 10), life: U.rand(0.6, 1.2), size: r * 1.2, size1: r * 2.4, spr: 'soft', col: cols[i % 4], a: 0.35, add: 1, drag: 1 });
  };
  fx.streak = (x, y, vx, vy) => {
    const sp = Math.hypot(vx, vy) || 1;
    fx.add({ x: x + U.rand(-30, 30), y: y + U.rand(-30, 30), vx: vx * 0.3, vy: vy * 0.3, life: 0.9, size: U.rand(40, 90), sx: 0.12, rot: Math.atan2(vy, vx), spr: 'streak', a: 0.45 * Math.min(1, sp / 400), add: 0.6, drag: 1.2 });
  };
  fx.ring = (x, y, r, col) => fx.add({ x, y, life: 0.7, size: r * 0.4, size1: r * 2, spr: 'ring', col: col || [1, 1, 1], a: 0.6, add: 0.5, sx: 0.4 });
  fx.splash = function (x, y, s) {
    s = s || 1;
    fx.ring(x, y, 18 * s, [0.85, 0.92, 1]);
    for (let i = 0; i < 5; i++) fx.add({ x, y, vx: U.rand(-50, 50) * s, vy: U.rand(-110, -50) * s, life: 0.5, size: 5 * s, spr: 'drop', col: [1, 1, 1], a: 0.9, grav: 380, rot: 0 });
  };
  fx.smoke = (x, y, col) => fx.add({ x, y, vx: 0, vy: -14, life: U.rand(4, 6), size: 5, size1: 22, spr: 'smoke', col: col || [0.92, 0.88, 0.92], a: 0.5, wind: 0.6, drag: 0.3, rot: Math.random() * 6, vr: U.rand(-0.3, 0.3) });
  fx.heart = (x, y) => fx.add({ x, y, vx: U.rand(-15, 15), vy: -40, life: 1.6, size: 12, size1: 16, spr: 'heart', a: 1, drag: 0.5 });
  fx.trail = function (x, y, target, kind) {
    const col = kind === 'light' ? [1, 0.85, 0.5] : kind === 'water' ? [0.7, 0.85, 1] : kind === 'star' ? [1, 0.95, 0.7] : [1, 1, 1];
    fx.add({ x, y, life: 0.8, size: 16, spr: 'glow', col, add: 1, home: target });
  };
  // tiny trailing bubbles: float up for a few seconds, then pop with a twinkle
  fx.micro = function (x, y, vx, vy) {
    if (P.filter((p) => p.micro).length > 140) return null;
    return fx.add({ x, y, vx: vx || 0, vy: vy || 0, life: U.rand(3, 6), size: U.rand(7, 15), spr: 'berry', a: 0.95, drag: 1.4, grav: -10, wind: 0.25, micro: true, fade: 1,
      onEnd: (p) => { fx.add({ x: p.x, y: p.y, life: 0.35, size: p.size * 0.5, size1: p.size * 1.6, spr: 'thinring', col: [1, 1, 1], a: 0.7, add: 0.6 }); fx.add({ x: p.x, y: p.y, life: 0.4, size: p.size * 0.8, size1: 0, spr: 'spark', col: [1, 0.95, 1], add: 1 }); } });
  };
  fx.update = function (dt) {
    for (const p of P) {
      p.life -= dt;
      if (p.life <= 0 && p.onEnd) { const f = p.onEnd; p.onEnd = null; f(p); }
      if (p.home) {
        const k = 1 - p.life / p.max;
        p.x = U.lerp(p.x, p.home.x, Math.min(1, dt * (3 + k * 10)));
        p.y = U.lerp(p.y, p.home.y, Math.min(1, dt * (3 + k * 10)));
        continue;
      }
      if (p.wind) { const w = G.windAt(p.x, p.y); p.vx += (w.x - p.vx) * p.wind * dt; p.vy += (w.y * 0.3 - 14 - p.vy) * p.wind * dt * 0.3; }
      p.vy += p.grav * dt;
      if (p.drag) { p.vx *= Math.exp(-p.drag * dt); p.vy *= Math.exp(-p.drag * dt); }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.landY && p.y >= p.landY) { p.life = 0; if (p.onLand) p.onLand(p); }
    }
    U.removeIf(P, (p) => p.life <= 0);
  };
  fx.draw = function () {
    const R = G.R;
    for (const p of P) {
      const k = U.clamp(p.life / p.max, 0, 1);
      const s = p.size1 == null ? p.size : U.lerp(p.size1, p.size, k);
      let a = p.a * (p.fade ? Math.min(1, k * 3) : 1);
      if (p.tw) a *= 0.45 + 0.55 * Math.abs(Math.sin(G.t * p.tw + p.x));
      R.spr(p.spr, p.x, p.y, s, s * (p.sx === 1 ? 1 : p.sx), p.rot, p.col[0], p.col[1], p.col[2], a, p.add);
    }
  };

  /* ================= collectible items (fireflies, seeds, petals, star bits, lanterns) ================= */
  Wd.addItem = function (kind, x, y, o) {
    if (Wd.items.length > 70) Wd.items.shift();
    const it = Object.assign({ kind, x, y, vx: 0, vy: 0, r: 14, age: 0, life: 60, ph: Math.random() * 6, mode: 'drift', dead: false }, o || {});
    Wd.items.push(it);
    return it;
  };
  Wd.updateItems = function (dt) {
    const B = G.bub, t = G.t;
    for (const it of Wd.items) {
      if (it.dead) continue;
      it.age += dt;
      const w = G.windAt(it.x, it.y);
      if (it.kind === 'light' && !it.lantern) {
        // firefly wander
        it.vx = U.damp(it.vx, w.x * 0.3 + Math.sin(t * 0.9 + it.ph) * 26, 1, dt);
        it.vy = U.damp(it.vy, Math.cos(t * 0.7 + it.ph * 2) * 18 + (it.y > (it.hy || 620) ? -14 : 6), 1, dt);
      } else if (it.lantern) {
        it.vx = U.damp(it.vx, w.x * 0.4, 0.5, dt);
        it.vy = U.damp(it.vy, -22, 0.5, dt);
        if (it.y < 90) { it.dead = true; G.sky.addStar(it.x, it.y, it.x, it.y); G.audio.play('twinkle'); G.outcome('lantern:star'); }
      } else if (it.kind === 'seed') {
        it.vx = U.damp(it.vx, w.x * 0.9 + 10, 0.8, dt);
        it.vy = U.damp(it.vy, w.y * 0.5 - 12 + Math.sin(t * 1.3 + it.ph) * 14, 0.8, dt);
      } else if (it.kind === 'petal') {
        it.vx = U.damp(it.vx, w.x * 0.8 + Math.sin(t * 2 + it.ph) * 20, 1, dt);
        it.vy = U.damp(it.vy, 18 + Math.cos(t * 1.7 + it.ph) * 12, 1, dt);
        if (it.y > 960) it.dead = true;
      } else if (it.kind === 'fluff') {
        it.vx = U.damp(it.vx, w.x * 0.5 + Math.sin(t * 0.8 + it.ph) * 10, 0.8, dt);
        it.vy = U.damp(it.vy, Math.sin(t * 0.9 + it.ph) * 8 + 4, 0.8, dt);
      } else if (it.kind === 'star') {
        it.vx = U.damp(it.vx, w.x * 0.2 + Math.sin(t + it.ph) * 12, 0.8, dt);
        it.vy = U.damp(it.vy, it.y < 520 ? 14 : -6, 0.6, dt);
      }
      it.x += it.vx * dt; it.y += it.vy * dt;
      if (it.x < -40) it.x = G.W + 30; if (it.x > G.W + 40) it.x = -30;
      if (it.age > it.life) it.dead = true;
      // the ride bubble passes items on to friends
      if (B.state !== 'pop' && U.dist(it.x, it.y, B.x, B.y) < B.r + it.r) {
        if (G.bubbles.giveToComps(it.kind, it.x, it.y)) { it.dead = true; G.outcome('item:main:' + it.kind); }
        else if (G.bubbles.comps.length < 9 && (it.cd || 0) < G.t) {
          const c = G.bubbles.newComp(it.x, it.y, [it.kind]);
          G.bubbles.addComp(c);
          it.dead = true;
          G.outcome('item:new:' + it.kind);
        } else {
          const dx = it.x - B.x, dy = it.y - B.y, L = Math.hypot(dx, dy) || 1;
          it.vx += dx / L * 80; it.vy += dy / L * 80; it.cd = G.t + 1;
        }
      }
    }
    U.removeIf(Wd.items, (it) => it.dead);
  };
  Wd.itemAt = function (x, y, pad) {
    for (const it of Wd.items) if (!it.dead && U.dist(x, y, it.x, it.y) < it.r + (pad || 0)) return it;
    return null;
  };
  Wd.drawItems = function () {
    const R = G.R, t = G.t;
    for (const it of Wd.items) {
      const fade = Math.min(1, it.age * 2, (it.life - it.age) / 2);
      if (it.kind === 'light') {
        if (it.lantern) {
          R.spr('lantern', it.x, it.y, 30, 30, Math.sin(t + it.ph) * 0.1, 1, 1, 1, fade);
        } else {
          const tw = 0.6 + 0.4 * Math.sin(t * 4 + it.ph);
          R.spr('firefly', it.x, it.y, 34 * tw, 34 * tw, 0, 1, 1, 1, fade * tw, 1);
        }
      } else if (it.kind === 'seed') R.spr('seed', it.x, it.y, 26, 26, Math.sin(t * 1.4 + it.ph) * 0.4, 1, 1, 1, fade);
      else if (it.kind === 'petal') R.spr('petal', it.x, it.y, 12, 12, t * 2 + it.ph, 1, 1, 1, fade);
      else if (it.kind === 'fluff') R.spr('fluff', it.x, it.y, 30, 26, Math.sin(t + it.ph) * 0.2, 1, 0.98, 1, fade * 0.95);
      else if (it.kind === 'star') { R.spr('glow', it.x, it.y, 46, 46, 0, 1, 0.95, 0.7, 0.5 * fade, 1); R.spr('star5', it.x, it.y, 24, 24, Math.sin(t * 2 + it.ph) * 0.3, 1, 1, 1, fade); }
    }
  };

  /* ================= water that falls from the sky ================= */
  Wd.landYFor = (x, y) => Math.max(y + 30, U.rand(815, 985));
  Wd.spawnFallingWater = function (x, y, vx, vy, amount) {
    if (amount >= 0.5) {
      const d = G.bubbles.addDrop(x, y, vx, vy, 'fall', 11 + amount * 4);
      d.landY = Wd.landYFor(x, y);
      return d;
    }
    const landY = Wd.landYFor(x, y);
    return fx.add({ x, y, vx, vy, life: 8, size: 7, spr: 'drop', col: [1, 1, 1], a: 0.9, grav: 260, drag: 0.4, landY, fade: 0, onLand: (p) => Wd.landWater(p.x, landY, 0.2) });
  };
  Wd.lastPuddle = 0;
  Wd.landWater = function (x, y, amount, drop) {
    fx.splash(x, y, 0.5 + amount * 0.6);
    const h = G.town.houseAt(x, y);
    if (h) {
      h.wetT = Math.max(h.wetT, 4 + amount * 6);
      if (h.resident && amount > 0.5 && Math.random() < 0.5) {
        const r = h.resident;
        if (r.state === 'out') G.chars.resReact(r, 'surprise', 1.2);
      }
      G.outcome('drip:house');
      return;
    }
    for (const p of G.town.puddles) if (U.dist(p.x, p.y, x, y) < p.r * 1.3) { p.max = Math.min(p.max * 1.12, 46); p.age = Math.min(p.age, 1); G.outcome('drip:puddle'); return; }
    if (amount >= 0.5 || G.t - Wd.lastPuddle > 2.5) {
      Wd.lastPuddle = G.t;
      G.town.addPuddle(x, y, 8 + amount * 10, 'water', (p) => { if (Math.random() < 0.7) G.town.addFlower(p.x + U.rand(-4, 4), p.y, U.randi(0, 5)); });
      G.outcome('drip:ground');
    }
    if (amount > 0.3) G.audio.play('drip', { v: 0.4 });
  };
  Wd.compToStar = function (c) {
    G.audio.play('twinkle');
    fx.add({ x: c.x, y: c.y, vx: 0, vy: -160, life: 2.2, size: 28, spr: 'glow', col: [1, 0.95, 0.8], add: 1, drag: 0.2, fade: 0, onLand: null });
    G.sky.addStar(c.x, c.y, c.x + U.rand(-60, 60), U.rand(60, 260));
    G.outcome('overflow:star');
  };

  /* ================= releasing a companion: payloads ================= */
  const COMBOS = {
    'light+water': 'rainbow', 'seed+water': 'blossomtree', 'light+seed': 'glowflower', 'fluff+light': 'lanterncloud',
    'fluff+water': 'raincloud', 'light+star': 'starshower', 'petal+water': 'pinkpond', 'petal+seed': 'blossomtree2',
    'light+petal': 'glowpetals', 'fluff+petal': 'candycloud', 'fluff+seed': 'cloudgarden', 'seed+star': 'starflower',
    'star+water': 'starpond', 'petal+star': 'twinklepetals', 'fluff+star': 'moonglow',
  };
  const RISERS = { star: 1, fluff: 1, lanterncloud: 1, raincloud: 1, candycloud: 1, cloudgarden: 1, moonglow: 1 };
  const INSTANT = { rainbow: 1, starshower: 1, glowpetals: 1, twinklepetals: 1 };
  Wd.popComp = function (c, how) {
    if (how !== 'free') { G.audio.play('pop', { v: 0.7, p: 1 + Math.random() * 0.3 }); G.bubbles.burst(c, { tap: how === 'tap' }); }
    if (how === 'tap' || how === 'drop') Wd.onBurst(c.x, c.y, c.r, 'friend');
    G.emit('compPop', c);
    G.stats.releases = (G.stats.releases || 0) + 1;
    const ks = c.contents.slice().sort();
    let kinds;
    if (ks.length === 2 && COMBOS[ks.join('+')]) kinds = [COMBOS[ks.join('+')]];
    else if (ks.length) kinds = ks;
    else kinds = ['plain'];
    const exact = how === 'drop' && c.y > 790;
    for (const k of kinds) {
      if (INSTANT[k]) { Wd.instant(k, c.x, c.y); continue; }
      Wd.payloads.push({
        kind: k, x: c.x, y: c.y, vx: c.vx * 0.2, vy: RISERS[k] ? -30 : 20, age: 0,
        landY: exact ? c.y : Wd.landYFor(c.x, c.y), riseTo: U.rand(140, 330), seed: Math.random() * 6, passed: null,
      });
    }
    G.outcome('release:' + kinds.join('+'));
  };
  Wd.updatePayloads = function (dt) {
    for (const p of Wd.payloads) {
      p.age += dt;
      const w = G.windAt(p.x, p.y);
      const k = p.kind;
      if (RISERS[k]) {
        p.vy = U.damp(p.vy, k === 'star' ? -120 : -75, 1.5, dt);
        p.vx = U.damp(p.vx, w.x * 0.4, 1, dt);
        // passing through clouds
        for (const cl of G.sky.clouds) {
          if (cl.kind === 'bank' || cl === p.passed || cl.grow < 0.8) continue;
          if (cl.contains(p.x, p.y)) {
            p.passed = cl;
            if (k === 'star') { cl.sparkles = 1.5; G.outcome('star:cloud'); G.audio.play('twinkle'); }
            else if (k === 'fluff') { Wd.cloudGrow(cl); p.done = true; G.outcome('fluff:cloud'); }
            else { Wd.effect(k, 'cloud', p.x, p.y, cl); p.done = true; }
            break;
          }
        }
        if (!p.done && p.y < p.riseTo) { Wd.effect(k, 'sky', p.x, p.y, null); p.done = true; }
      } else {
        const fall = k === 'water' || k === 'plain' || k === 'pinkpond' || k === 'starpond' ? 170 : k === 'light' || k === 'glowflower' ? 55 : 40;
        p.vy = U.damp(p.vy, fall, 1.2, dt);
        p.vx = U.damp(p.vx, w.x * (k === 'water' ? 0.15 : 0.5) + Math.sin(p.age * 2 + p.seed) * (k === 'petal' || k === 'seed' ? 20 : 0), 1, dt);
        // light homes in on a nearby unlit house window
        if (k === 'light' && p.y > 700 && !p.home) {
          let best = null, bd = 160;
          for (const h of G.town.houses) {
            if (h.windows.every((wn) => wn.player)) continue;
            const d = U.dist(p.x, p.landY, h.x, h.y - h.hw);
            if (d < bd) { bd = d; best = h; }
          }
          if (best) { p.home = best; p.landY = best.y - best.hw * 0.5; }
        }
        if (p.home) p.x = U.damp(p.x, p.home.x, 1.5, dt);
        // falling onto a cushion cloud on the way
        if (p.y < 600 && /^(water|light|seed|petal|plain)$/.test(k)) {
          for (const cl of G.sky.clouds) {
            if (cl.kind === 'bank' || cl.grow < 0.8) continue;
            if (p.age > 0.4 && cl.contains(p.x, p.y)) { Wd.effect(k, cl.rainCloud ? 'raincloud' : 'cloud', p.x, p.y, cl); p.done = true; break; }
          }
        }
        if (!p.done && p.y >= p.landY) { Wd.resolveLanding(p); p.done = true; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    U.removeIf(Wd.payloads, (p) => p.done);
  };
  Wd.drawPayloads = function () {
    const R = G.R, t = G.t;
    const look = { water: 'drop', light: 'firefly', seed: 'seed', petal: 'petal', star: 'star5', fluff: 'fluff', plain: 'foam' };
    for (const p of Wd.payloads) {
      const k = p.kind;
      const base = look[k] || (/cloud|glow/.test(k) ? 'fluff' : /pond|water/.test(k) ? 'drop' : /flower|tree/.test(k) ? 'seed' : 'star5');
      if (k === 'water' || base === 'drop') { for (let i = 0; i < 3; i++) R.spr('drop', p.x + (i - 1) * 7, p.y - i * 6, 11, 13, 0, 1, 1, 1, 0.95); }
      else if (k === 'petal') { for (let i = 0; i < 4; i++) R.spr('petal', p.x + Math.cos(t * 2 + i * 1.6) * 12, p.y + Math.sin(t * 2.3 + i) * 8, 12, 12, t * 3 + i, 1, 1, 1, 1); }
      else R.spr(base, p.x, p.y, 28, 28, Math.sin(t * 2 + p.seed) * 0.3, 1, 1, 1, 1, base === 'firefly' ? 1 : 0);
      if (k !== 'water' && k !== 'plain') R.spr('glow', p.x, p.y, 50, 50, 0, 1, 0.92, 0.75, 0.3, 1);
    }
  };

  Wd.resolveLanding = function (p) {
    const x = p.x, y = p.landY, k = p.kind;
    const C = G.chars, T = G.town;
    // resident or kid nearby?
    const r = C.residentNear(x, y, 34);
    if (r && Math.random() < 0.75) return Wd.effect(k, r.isKid ? 'kid' : 'resident', x, y, r);
    if (C.cat && U.dist(x, y, C.cat.x, C.cat.y) < 30) return Wd.effect(k, 'cat', x, y, C.cat);
    const f = T.fountain;
    if (Math.pow((x - f.x) / (f.rx + 10), 2) + Math.pow((y - f.baseY) / (f.ry + 10), 2) < 1.6) return Wd.effect(k, 'fountain', x, y, f);
    for (const pd of T.puddles) if (U.dist(x, y, pd.x, pd.y) < pd.r * 1.4 + 4) return Wd.effect(k, 'puddle', x, y, pd);
    const h = p.home || T.houseAt(x, y);
    if (h) return Wd.effect(k, 'house', x, y, h);
    const tr = T.treeAt(x, y, 6);
    if (tr) return Wd.effect(k, 'tree', x, y, tr);
    return Wd.effect(k, 'ground', x, y, null);
  };

  Wd.cloudGrow = function (cl) {
    const n = cl.puffs.length < 44 ? 4 : 0;
    for (let i = 0; i < n; i++) {
      const x = U.rand(-0.5, 0.5) * cl.w * 1.1, r = cl.h * U.rand(0.2, 0.32);
      cl.puffs.push({ ox: x, oy: U.rand(cl.top * 0.6, -r * 0.4), r, dx: 0, dy: 30, vx: 0, vy: -40, v: (Math.random() * 4) | 0, flip: 1, hn: U.rand(0.4, 1), ph: Math.random() * 6 });
    }
    cl.w = Math.min(cl.w * 1.08, 340);
    cl.squishV += 2;
    G.audio.play('fluff');
    G.addVivid(0.008);
  };
  Wd.newMiniCloud = function (x, y, opts) {
    const cushions = G.sky.cushions();
    if (cushions.length > 8) {
      // the oldest small cloud drifts away to make room
      const old = cushions.find((c) => !c.face && c.mini) || cushions.find((c) => !c.face && !c.vine);
      if (old) G.sky.clouds.splice(G.sky.clouds.indexOf(old), 1);
    }
    const c = G.sky.cushion(x, U.clamp(y, 140, 560), Math.random() * 99, Object.assign({ w: U.rand(120, 160), h: U.rand(60, 74), grow: 0, mini: true }, opts || {}));
    G.audio.play('fluff');
    G.addVivid(0.012);
    return c;
  };

  /* ================= the combination matrix ================= */
  Wd.effect = function (k, tgt, x, y, o) {
    const T = G.town, C = G.chars, S = G.sky, A = G.audio;
    G.outcome(k + '>' + tgt);
    G.emit('effect', { k, tgt, x, y });
    const res = (tgt === 'resident' || tgt === 'kid') ? o : (tgt === 'house' && o ? o.resident : null);
    const sparkle = (n, col) => { for (let i = 0; i < (n || 8); i++) fx.spark(x + U.rand(-20, 20), y + U.rand(-20, 10), col); };
    switch (k) {
      case 'water':
        fx.splash(x, y, 1.4); A.play('splash');
        if (tgt === 'house') {
          o.wetT = 10; o.flowerBoxT = G.t + 6;
          setTimeout(() => { o.flowerBox = 1; A.play('grow'); }, 6000);
          if (res) C.resReact(res, res.wet > 0 ? 'angry' : 'surprise', res.wet > 0 ? 3 : 1.4), res.wet = 8;
          if (res) setTimeout(() => { if (res.emo !== 'angry') C.resReact(res, 'laugh', 2.5); }, 2200);
        } else if (tgt === 'tree') {
          o.grow = Math.min(1, o.grow + 0.55); sparkle(6, [0.8, 1, 0.8]);
          if (o.grow > 0.8 || o.watered) o.blossom = 1;
          o.watered = true; A.play('grow');
        } else if (tgt === 'resident' || tgt === 'kid') {
          const again = o.wet > 0;
          o.wet = 8;
          C.resReact(o, again ? 'angry' : 'surprise', again ? 3.2 : 1.2);
          if (!again) setTimeout(() => C.resReact(o, 'wet', 2.5), 1300), setTimeout(() => C.resReact(o, 'laugh', 2.5), 4000);
        } else if (tgt === 'cat') {
          o.wet = 10; C.catReact('angry', 3.5);
          setTimeout(() => { const hs = T.fg.filter((h) => h !== o.house && h.top); if (hs.length) C.placeCat(U.pick(hs)); C.catReact('grumpy', 3); }, 3600);
        } else if (tgt === 'fountain') {
          o.level = Math.min(4, (o.level || 1) + 1); A.play('chime', { i: 6 });
        } else if (tgt === 'puddle') {
          o.max = Math.min(o.max * 1.4, 60); o.age = 0.2; fx.ring(x, y, 30);
        } else if (tgt === 'ground') {
          T.addPuddle(x, y, 24, 'water', (p) => { for (let i = 0; i < 3; i++) T.addFlower(p.x + U.rand(-10, 10), p.y + U.rand(-3, 3)); A.play('grow', { v: 0.5 }); });
        } else if (tgt === 'cloud') {
          o.rain = 14; o.tintT = [0.82, 0.84, 0.92];
          setTimeout(() => { o.tintT = [1, 1, 1]; if (Math.random() < 0.6) S.addRainbow(o.x); }, 14000);
        } else if (tgt === 'raincloud') {
          o.face.emo = 'sad'; o.face.emoT = 2; o.rain = Math.max(o.rain, 10);
        }
        break;
      case 'light':
        A.play('light'); sparkle(10, [1, 0.9, 0.6]);
        if (tgt === 'house') { T.lightHouse(o); if (res) C.resReact(res, Math.random() < 0.5 ? 'joy' : 'love', 3); }
        else if (tgt === 'tree') { o.fairy = 1; }
        else if (tgt === 'resident' || tgt === 'kid') { C.resReact(o, 'love', 3.5); T.lamps.push({ x: o.x + 14, y: o.y, s: T.scaleAt(o.y) * 0.9 }); }
        else if (tgt === 'cat') { C.catReact('love', 4); }
        else if (tgt === 'fountain') { o.glow = 1; }
        else if (tgt === 'puddle') { o.kind = 'glow'; o.dry = 60; o.onDry = (p) => T.plants.push({ x: p.x, y: p.y, s: T.scaleAt(p.y), type: 'glowflower', grow: 0, growT: 4, kind: 2 }); }
        else if (tgt === 'ground') { T.lamps.push({ x, y, s: T.scaleAt(y) }); }
        else if (tgt === 'cloud') { o.glowT = Math.min(0.9, o.glowT + 0.6); }
        else if (tgt === 'raincloud') { Wd.cheer(o, 2); }
        break;
      case 'seed':
        A.play('grow');
        if (tgt === 'house') { o.roofGarden = 1; if (res) C.resReact(res, 'curious', 1.5), setTimeout(() => C.resReact(res, 'joy', 2), 1600); }
        else if (tgt === 'tree') { o.fruit = 1; sparkle(6, [1, 0.8, 0.7]); }
        else if (tgt === 'resident' || tgt === 'kid') { C.resReact(o, 'love', 3); T.addFlower(o.x - 12, o.y + 2, 0, T.scaleAt(o.y) * 1.2); }
        else if (tgt === 'cat') { C.catReact('curious', 2); T.addFlower(x + 6, y, 3); }
        else if (tgt === 'fountain' || tgt === 'puddle') { T.plants.push({ x, y, s: T.scaleAt(y), type: 'lily', grow: 0, growT: 3 }); }
        else if (tgt === 'ground') { T.plants.push({ x, y, s: T.scaleAt(y) * 1.2, type: Math.random() < 0.5 ? 'tree' : 'fruit', grow: 0, growT: 10 }); G.stats.trees++; G.addVivid(0.01); }
        else if (tgt === 'cloud') { o.flowers.push({ ox: U.rand(-0.3, 0.3) * o.w, oy: 0, kind: U.randi(0, 5), grow: 0 }); }
        else if (tgt === 'raincloud') { o.flowers.push({ ox: 0, oy: 0, kind: 0, grow: 0 }); Wd.cheer(o, 1); }
        break;
      case 'petal':
        A.play('sparkle');
        for (let i = 0; i < 8; i++) fx.add({ x: x + U.rand(-20, 20), y: y - 10, vx: U.rand(-30, 30), vy: U.rand(-40, 0), life: 2, size: 9, spr: 'petal', grav: 40, drag: 1, vr: U.rand(-4, 4) });
        if (tgt === 'house') { o.petals = 1; if (res) C.resReact(res, 'amazed', 2.5); }
        else if (tgt === 'tree') { o.blossom = 1; }
        else if (tgt === 'resident' || tgt === 'kid') { C.resReact(o, 'love', 3); for (let i = 0; i < 3; i++) fx.heart(o.x, o.y - o.h); }
        else if (tgt === 'cat') { C.catReact('surprise', 1); setTimeout(() => C.catReact('joy', 3), 1100); }
        else if (tgt === 'fountain' || tgt === 'puddle') { if (o.kind !== undefined) o.kind = 'pink'; else T.carpets.push({ x, y, r: 26, age: 0 }); }
        else if (tgt === 'ground') { T.carpets.push({ x, y, r: 22 + T.scaleAt(y) * 14, age: 0 }); }
        else if (tgt === 'cloud') { o.tintT = [1.1, 0.86, 0.96]; }
        else if (tgt === 'raincloud') { Wd.cheer(o, 2); }
        break;
      case 'star':
        if (tgt === 'sky') {
          const nearMoon = U.dist(x, y, S.moon.x, S.moon.y) < 220 && S.moon.a > 0.3;
          S.addStar(x, y, x, U.clamp(y - 40, 50, 330), true);
          if (nearMoon) { S.moonBoost = true; G.outcome('star:moon'); }
          A.play('twinkle');
        } else if (tgt === 'raincloud') Wd.cheer(o, 2);
        break;
      case 'fluff':
        if (tgt === 'sky') { Wd.newMiniCloud(x, y); }
        break;
      case 'plain':
        fx.mist(x, y, 18); A.play('pop', { v: 0.3, p: 1.6 });
        if (tgt === 'house') { T.foams.push({ x, y: Math.max(y, o.y - o.hw), s: T.scaleAt(o.y), life: 9 }); if (res) { C.resReact(res, 'laugh', 2.5); res.wand = true; res.wandT = 4; } else if (o.resident) { C.resReact(o.resident, 'curious', 2); } }
        else if (tgt === 'tree') { o.grow = Math.min(1, o.grow + 0.2); G.bubbles.addFree(x, y - 20, 0, -30, 14); }
        else if (tgt === 'resident' || tgt === 'kid') { C.resReact(o, 'laugh', 2.5); o.wand = true; o.wandT = 5; }
        else if (tgt === 'cat') { C.catReact('surprise', 1.2); setTimeout(() => C.catReact('curious', 2), 1300); }
        else if (tgt === 'fountain' || tgt === 'puddle') { T.foams.push({ x, y, s: T.scaleAt(y), life: 7 }); }
        else if (tgt === 'ground') { T.foams.push({ x, y, s: T.scaleAt(y), life: 8, onDone: (f) => { T.addFlower(f.x, f.y, 2); } }); }
        else if (tgt === 'cloud') { o.sparkles = 1; }
        else if (tgt === 'raincloud') { Wd.cheer(o, 1); }
        break;
      // ---- combinations ----
      case 'blossomtree': case 'blossomtree2':
        A.play('grow'); sparkle(10, [1, 0.8, 0.9]);
        if (tgt === 'tree') { o.blossom = 1; o.grow = 1; }
        else if (tgt === 'house') { o.roofGarden = 1; o.petals = 1; if (res) C.resReact(res, 'amazed', 3); }
        else if (tgt === 'resident' || tgt === 'kid') { C.resReact(o, 'amazed', 3); T.plants.push({ x: o.x - 20, y: o.y + 2, s: T.scaleAt(o.y) * 1.2, type: 'blossom', grow: 0, growT: 3 }); }
        else T.plants.push({ x, y, s: T.scaleAt(y) * 1.4, type: 'blossom', grow: 0, growT: 3 });
        if (k === 'blossomtree2') for (let i = 0; i < 6; i++) Wd.addItem('petal', x + U.rand(-30, 30), y - 40, { life: 20 });
        break;
      case 'glowflower':
        A.play('light');
        if (tgt === 'house') { T.lightHouse(o); o.roofGarden = 1; if (res) C.resReact(res, 'love', 3); }
        else if (tgt === 'tree') { o.fairy = 1; o.blossom = 1; }
        else T.plants.push({ x, y, s: T.scaleAt(y) * 1.2, type: 'glowflower', grow: 0, growT: 3, kind: U.randi(0, 5) });
        if (res && tgt !== 'house') C.resReact(res, 'love', 3);
        break;
      case 'starflower':
        A.play('twinkle');
        if (tgt === 'house') { o.roofGarden = 1; o.fairy = 1; }
        else T.plants.push({ x, y, s: T.scaleAt(y) * 1.2, type: 'starflower', grow: 0, growT: 3 });
        break;
      case 'pinkpond': case 'starpond':
        A.play('splash');
        if (tgt === 'puddle') { o.kind = k === 'pinkpond' ? 'pink' : 'star'; o.max = Math.min(60, o.max * 1.3); }
        else if (tgt === 'house') { o.wetT = 10; o.petals = k === 'pinkpond' ? 1 : o.petals; o.fairy = k === 'starpond' ? 1 : o.fairy; if (res) C.resReact(res, 'surprise', 1.5); }
        else T.addPuddle(x, y, 26, k === 'pinkpond' ? 'pink' : 'star', (p) => { for (let i = 0; i < 4; i++) T.addFlower(p.x + U.rand(-14, 14), p.y + U.rand(-4, 4), k === 'pinkpond' ? 0 : 5); });
        break;
      case 'lanterncloud': Wd.newMiniCloud(x, y, { glowT: 0.8, glow: 0.2 }); A.play('light'); break;
      case 'raincloud': { const c = Wd.newMiniCloud(x, y, { rainy: true }); c.rain = 8; break; }
      case 'candycloud': { const c = Wd.newMiniCloud(x, y); c.tintT = [1.12, 0.84, 0.96]; c.tint = c.tintT.slice(); break; }
      case 'cloudgarden': { const c = Wd.newMiniCloud(x, y); for (let i = 0; i < 3; i++) c.flowers.push({ ox: (i - 1) * 34, oy: 0, kind: U.randi(0, 5), grow: -i * 0.3 }); break; }
      case 'moonglow': { const c = Wd.newMiniCloud(x, y, { glowT: 0.5 }); c.sparkles = 999; S.moonBoost = true; break; }
    }
  };
  Wd.instant = function (k, x, y) {
    const S = G.sky, C = G.chars, A = G.audio;
    G.outcome('combo:' + k);
    if (k === 'rainbow') {
      S.addRainbow(x, 80); A.play('rainbow');
      for (const r of C.residents) if (r.state === 'out' || Math.random() < 0.5) C.resReact(r, Math.random() < 0.5 ? 'amazed' : 'clap', 3, Math.random() < 0.4);
    } else if (k === 'starshower') {
      A.play('rainbow');
      for (let i = 0; i < 6; i++) setTimeout(() => Wd.shootingStar(i < 3), i * 500);
      for (let i = 0; i < 3; i++) S.addStar(x + U.rand(-120, 120), y, x + U.rand(-200, 200), U.rand(60, 260), true);
    } else if (k === 'glowpetals') {
      A.play('light');
      for (let i = 0; i < 5; i++) Wd.addItem('light', x + U.rand(-30, 30), y + U.rand(-20, 20), { life: 50, hy: y });
      for (let i = 0; i < 10; i++) fx.add({ x, y, vx: U.rand(-70, 70), vy: U.rand(-60, 20), life: 2.5, size: 10, spr: 'petal', grav: 25, drag: 0.8, vr: 3, col: [1, 0.95, 0.8] });
    } else if (k === 'twinklepetals') {
      A.play('twinkle');
      for (let i = 0; i < 10; i++) Wd.addItem('petal', x + U.rand(-40, 40), y + U.rand(-20, 20), { life: 25 });
      S.addStar(x, y, x, U.rand(80, 250));
    }
  };
  Wd.cheer = function (cl, n) {
    const f = cl.face; if (!f) return;
    f.cheer = (f.cheer || 0) + n;
    f.emo = 'laugh'; f.emoT = 1.5; f.emoAge = 0;
    G.audio.voice('laugh', 'cloud');
    if (f.cheer >= 3 && f.base !== 'joy') {
      f.base = 'joy'; f.emo = 'joy'; f.emoT = 3;
      cl.rain = 0;
      G.sky.addRainbow(cl.x, 80);
      G.audio.play('rainbow');
      G.addVivid(0.03);
      G.outcome('raincloud:cheered');
      for (const r of G.chars.residents) if (r.state === 'out') G.chars.resReact(r, 'clap', 3, false);
      G.chars.riderEmo('joy', 3, 2);
      setTimeout(() => { f.base = 'calm'; }, 20000);
    }
  };

  /* ================= rain, fountain, smoke ================= */
  Wd.rainOver = function (x) {
    for (const c of G.sky.clouds) if (c.rain > 0 && Math.abs(x - c.x) < c.w * 0.45) return true;
    return false;
  };
  Wd.updateWeather = function (dt) {
    let raining = 0;
    const C = G.chars;
    for (const c of G.sky.clouds) {
      if (c.rainy && c.rain <= 0 && Math.random() < dt / 22) c.rain = 7;
      if (c.rain <= 0) continue;
      raining = Math.max(raining, Math.min(1, c.rain));
      const n = dt * 70 * Math.min(1, c.rain);
      for (let i = 0; i < n || Math.random() < n - i; i++) {
        if (i > 4) break;
        const x = c.x + U.rand(-0.38, 0.38) * c.w, y = c.y + 4;
        const landY = Wd.landYFor(x, y);
        fx.add({ x, y, vx: G.wind.x * 0.3, vy: 320, life: 6, size: 26, sx: 0.09, rot: Math.PI / 2 - Math.atan2(G.wind.x * 0.3, 320), spr: 'streak', col: [0.88, 0.93, 1], a: 0.75, landY, fade: 0, onLand: (p) => { if (Math.random() < 0.15) fx.ring(p.x, landY, 6, [0.9, 0.95, 1]); if (Math.random() < 0.012) Wd.landWater(p.x, landY, 0.3); } });
      }
      // companions under the rain fill with water
      for (const cp of G.bubbles.comps) if (Math.abs(cp.x - c.x) < c.w * 0.4 && cp.y > c.y) G.bubbles.compAccept(cp, 'water');
      if (c.rainCloud && Math.random() < dt * 0.6) {
        G.bubbles.addDrop(c.x + U.rand(-30, 30), c.y + 10, 0, 20, 'fall', 12);
      }
    }
    G.audio.rain(raining);
    // fountain spray & rising water orbs
    const f = G.town.fountain;
    f.level = f.level || 1;
    f.t = (f.t || 0) + dt;
    if (Math.random() < dt * (6 + f.level * 5)) {
      const wc = f.colorI ? FOUNT[f.colorI % FOUNT.length] : [1, 1, 1];
      fx.add({ x: f.x + U.rand(-2, 2), y: f.y - 2, vx: U.rand(-24, 24) * (1 + f.level * 0.1), vy: -U.rand(60, 90) - f.level * 22, life: 3, size: 4.5 + f.level * 0.4, spr: 'drop', col: wc, a: 0.85, grav: 210, landY: f.baseY - 2, fade: 0 });
    }
    // a soap fountain: small bubbles keep rising from the plaza, ready to be popped
    f.bubT = (f.bubT == null ? 3 : f.bubT) - dt;
    const want = 5 + Math.min(4, f.level);
    if (f.bubT <= 0 && G.t - (Wd.lastTapBurst || -99) > 7) {
      f.bubT = f.level >= 4 ? 2.2 : 4.5;
      if (G.bubbles.frees.length < want) G.bubbles.addFree(f.x + U.rand(-14, 14), f.y - 16, U.rand(-14, 14), -U.rand(22, 34), U.rand(20, 30));
    }
    if (f.t > 15 - f.level * 2.5) {
      f.t = 0;
      if (G.bubbles.drops.filter((d) => d.mode !== 'fall').length < 3) {
        G.bubbles.addDrop(f.x, f.y - 10, U.rand(-15, 15), -70, 'rise', 13);
        G.audio.play('plip', { v: 0.3, p: 0.8 });
        G.outcome('fountain:orb');
      }
    }
    // chimney smoke drifting with the wind
    const T = G.town;
    if (T.chimneys.length && Math.random() < dt * (2 + G.phase * 3)) {
      const h = U.pick(T.chimneys);
      fx.smoke(h.chimney.x, h.chimney.y, h.chimneyTint || null).size1 = 14 + h.s * 14;
    }
    // drips from wet roofs
    for (const h of T.houses) {
      if (h.wetT > 0 && h.top && Math.random() < dt * 3) {
        const e = Math.random() < 0.5 ? h.top[0] : h.top[3];
        fx.add({ x: e[0] + U.rand(-2, 2), y: e[1] + 2, vx: 0, vy: 10, life: 2, size: 4 + h.s * 2, spr: 'drop', grav: 260, landY: h.y + 2, fade: 0, a: 0.9 });
      }
    }
    // cloud undersides slowly drip water (collectible)
    for (const c of G.sky.cushions()) {
      c.dripT = (c.dripT || U.rand(5, 14)) - dt;
      if (c.dripT <= 0) {
        c.dripT = U.rand(14, 26);
        if (G.bubbles.drops.length < 8) { G.bubbles.addDrop(c.x + U.rand(-0.3, 0.3) * c.w, c.y + 8, 0, 4, 'fall', 13).landY = 0; G.outcome('cloud:drip'); }
      }
    }
  };

  /* ================= world events (次々と起きる出来事) ================= */
  Wd.shootingStar = function (dropBits) {
    const fromX = U.rand(G.W * 0.15, G.W * 0.85), fromY = U.rand(40, 140);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const vx = dir * U.rand(420, 560), vy = U.rand(120, 180);
    const head = fx.add({ x: fromX, y: fromY, vx, vy, life: 1.1, size: 30, spr: 'spark', col: [1, 0.97, 0.85], add: 1, fade: 0 });
    for (let i = 0; i < 12; i++) fx.add({ x: fromX - vx * i * 0.012, y: fromY - vy * i * 0.012, vx, vy, life: 1.1 - i * 0.04, size: 18 - i, spr: 'glow', col: [1, 0.9, 0.7], add: 1, a: 0.6 });
    G.audio.play('twinkle');
    if (dropBits) {
      setTimeout(() => {
        for (let i = 0; i < 3; i++) Wd.addItem('star', head.x + U.rand(-40, 40), head.y + U.rand(-20, 20), { life: 70, vy: 10 });
        G.chars.interest = { x: head.x, y: head.y };
      }, 900);
    }
    G.emit('shootingStar');
  };
  Wd.spawnRainCloud = function () {
    if (G.sky.clouds.some((c) => c.face && c.face.base === 'sad')) return false;
    const friends = G.sky.clouds.filter((c) => c.rainCloud);
    if (friends.length >= 2) G.sky.clouds.splice(G.sky.clouds.indexOf(friends[0]), 1);
    const fromLeft = G.bub.x > G.W * 0.5;
    const c = G.sky.cushion(fromLeft ? -150 : G.W + 150, U.rand(200, 330), Math.random() * 99, { w: 190, h: 90, grow: 1 });
    c.face = { emo: 'sad', base: 'sad', emoT: 0, cheer: 0 };
    c.tintT = [0.8, 0.82, 0.92]; c.tint = c.tintT.slice();
    c.rain = 999; c.rainCloud = true;
    c.vx = fromLeft ? 30 : -30;
    c.bornT = G.t;
    G.chars.interest = c;
    G.audio.voice('sad', 'cloud');
    G.emit('rainCloud', c);
    return true;
  };
  Wd.updateRainClouds = function (dt) {
    for (const c of G.sky.clouds) {
      if (!c.face) continue;
      const f = c.face;
      // drift toward the middle while sad
      if (f.base === 'sad') {
        c.x += (G.W * 0.5 + Math.sin(G.t * 0.1) * G.W * 0.3 - c.x) * dt * 0.06;
        c.tintT = [0.8, 0.82, 0.92];
        if (G.t - c.bornT > 70) { f.base = 'calm'; f.emo = 'calm'; c.rain = 0; c.tintT = [1, 1, 1]; G.outcome('raincloud:calmed'); }
      } else {
        c.tintT = f.base === 'joy' ? [1.06, 0.98, 1.0] : [1, 1, 1];
        if (f.base === 'calm' && G.phase > 0.7 && f.emoT <= 0) f.emo = 'sleepy';
      }
    }
  };
  Wd.dandelions = function () {
    const n = 14;
    for (let i = 0; i < n; i++) {
      setTimeout(() => Wd.addItem('seed', U.rand(0, G.W * 0.3), U.rand(720, 790), { vy: -40, vx: 30, life: 55 }), i * 220);
    }
    Wd.eventWind = { x: 34, y: -6 }; Wd.eventWindT = 6;
    G.audio.wind(0.6);
    G.chars.interest = { x: G.W * 0.15, y: 700 };
    G.emit('dandelions');
  };
  Wd.fireflies = function (n) {
    for (let i = 0; i < (n || 10); i++) {
      setTimeout(() => Wd.addItem('light', U.rand(G.W * 0.05, G.W * 0.95), U.rand(760, 900), { vy: -30, life: 80, hy: U.rand(520, 700) }), i * 300);
    }
    G.emit('fireflies');
  };
  Wd.lanterns = function () {
    const rs = G.chars.residents;
    rs.forEach((r, i) => {
      setTimeout(() => {
        G.chars.resReact(r, 'joy', 2.5, i % 2 === 0);
        Wd.addItem('light', r.x, r.y - r.h, { lantern: true, vy: -20, life: 120, r: 16 });
      }, i * 700);
    });
    G.audio.play('bell');
    G.emit('lanterns');
  };
  Wd.petalBreeze = function () {
    const src = G.town.trees.filter((t) => t.blossom).concat(G.town.plants.filter((p) => p.type === 'blossom'));
    if (!src.length) return false;
    for (let i = 0; i < 12; i++) { const s = U.pick(src); Wd.addItem('petal', s.x + U.rand(-10, 10), s.y - 20, { vy: -30, life: 30 }); }
    Wd.eventWind = { x: U.rand(-30, 30), y: -10 }; Wd.eventWindT = 4;
    return true;
  };
  Wd.bell = function () {
    G.audio.play('bell');
    for (const b of G.chars.roofBirds) { b.emo = 'surprise'; b.emoT = 1; }
    for (const r of G.chars.residents) if (r.state === 'out') G.chars.resReact(r, 'curious', 1.5, false);
    const ch = G.town.churches && G.town.churches[0];
    if (ch) for (const w of ch.windows) if (w.bell) w.player = true;
    G.emit('bell');
  };
  Wd.newVine = function () {
    const cs = G.sky.cushions().filter((c) => !c.vine && !c.face);
    if (!cs.length) return false;
    const B = G.bub;
    cs.sort((a, b) => U.dist(a.x, a.y, B.x, B.y) - U.dist(b.x, b.y, B.x, B.y));
    G.bubbles.growVine(cs[0]);
    G.chars.interest = cs[0];
    G.audio.play('grow');
    return true;
  };
  Wd.catWalk = function () {
    const C = G.chars;
    if (!C.cat) return false;
    const hs = G.town.fg.filter((h) => h !== C.cat.house && h.top);
    if (!hs.length) return false;
    C.placeCat(U.pick(hs));
    C.catReact('curious', 2);
    return true;
  };


  // a resident with a talent does it on their own (bubbles, balloons, music, paint...)
  Wd.residentShow = function (talent) {
    const C = G.chars;
    const r = C.residents.find((q) => q.talent === talent) || U.pick(C.residents);
    if (!r) return false;
    C.callOut(r); r.out = Math.max(r.out, 0.2); r.outT = Math.max(r.outT, 25);
    setTimeout(() => C.doTalent(r), 700);
    C.interest = r;
    return true;
  };
  // a small sleepy cloud drifts in to visit
  Wd.cloudVisitor = function () {
    if (G.sky.cushions().length > 8) return false;
    const fromLeft = G.bub.x > G.W * 0.5;
    const c = G.sky.cushion(fromLeft ? -120 : G.W + 120, U.rand(170, 330), Math.random() * 99, { w: U.rand(120, 150), h: 66, grow: 1, mini: true });
    c.face = { emo: 'sleepy', base: 'sleepy', emoT: 0, emoAge: 0, cheer: 0 }; c.mood = 0;
    c.vx = fromLeft ? 40 : -40;
    G.chars.interest = c;
    G.audio.voice('sleepy', 'cloud');
    G.emit('cloudVisitor', c);
    return true;
  };
  // everybody comes out: music, claps, balloons
  Wd.parade = function () {
    const C = G.chars;
    C.residents.forEach((r, i) => setTimeout(() => { C.callOut(r); r.outT = 30; C.resReact(r, i % 2 ? 'clap' : 'joy', 4, i < 2); }, i * 250));
    setTimeout(() => G.audio.melody(4), 600);
    setTimeout(() => Wd.residentShow('balloon'), 1200);
    setTimeout(() => Wd.residentShow('flags'), 2000);
    G.emit('parade');
    return true;
  };

  // director: first appearances are ordered, then varied repeats
  const OPENING = [
    [6, () => Wd.newVine()],
    [22, () => { G.bubbles.addDrop(G.town.fountain.x, G.town.fountain.y - 10, 0, -70, 'rise', 14); G.audio.play('plip'); }],
    [14, () => Wd.soapStream(5)],
    [34, () => G.chars.spawnFlock()],
    [44, () => Wd.cloudVisitor()],
    [50, () => Wd.dandelions()],
    [66, () => Wd.spawnRainCloud()],
    [76, () => Wd.soapStream(6)],
    [84, () => G.chars.kiteBreak()],
    [100, () => { Wd.phaseTarget = 1; Wd.phaseHold = 70; }],
    [112, () => Wd.newVine()],
    [122, () => Wd.fireflies(10)],
    [138, () => Wd.shootingStar(true)],
    [156, () => Wd.lanterns()],
    [172, () => Wd.bell()],
  ];
  const DECK = [
    { f: () => G.chars.spawnFlock(), w: 1 },
    { f: () => Wd.dandelions(), w: 1 },
    { f: () => Wd.spawnRainCloud(), w: 0.8 },
    { f: () => G.chars.kiteBreak(), w: 0.7 },
    { f: () => (G.phase > 0.4 ? Wd.shootingStar(true) : false), w: 1 },
    { f: () => (G.phase > 0.5 ? Wd.fireflies(8) : false), w: 1 },
    { f: () => (G.phase > 0.5 ? Wd.lanterns() : false), w: 0.6 },
    { f: () => Wd.petalBreeze(), w: 0.8 },
    { f: () => Wd.bell(), w: 0.5 },
    { f: () => Wd.newVine(), w: 0.6 },
    { f: () => Wd.catWalk(), w: 0.5 },
    { f: () => Wd.soapStream(5), w: 1.2 },
    { f: () => Wd.cloudVisitor(), w: 0.6 },
    { f: () => { Wd.eventWind = { x: U.rand(-36, 36), y: U.rand(-14, 10) }; Wd.eventWindT = 7; G.audio.wind(0.7); return true; }, w: 0.6 },
  ];
  Wd.director = { i: 0, next: 190, last: -1 };
  Wd.updateDirector = function (dt) {
    const t = G.playT;
    const D = Wd.director;
    while (D.i < OPENING.length && t >= OPENING[D.i][0]) {
      try { OPENING[D.i][1](); } catch (e) { console.error(e); }
      D.i++;
    }
    if (t >= D.next) {
      let tries = 0, ok = false;
      while (!ok && tries < 8) {
        tries++;
        let sum = 0; for (const d of DECK) sum += d.w;
        let r = Math.random() * sum, pick = 0;
        for (let i = 0; i < DECK.length; i++) { r -= DECK[i].w; if (r <= 0) { pick = i; break; } }
        if (pick === D.last) continue;
        try { ok = DECK[pick].f() !== false; } catch (e) { console.error(e); ok = true; }
        if (ok) D.last = pick;
      }
      D.next = t + U.rand(14, 22);
    }
    // golden hour <-> twilight breathing after the first evening
    if (Wd.phaseHold != null) {
      Wd.phaseHold -= dt;
      if (Wd.phaseHold <= 0) { Wd.phaseTarget = Wd.phaseTarget > 0.5 ? 0.15 : 1; Wd.phaseHold = Wd.phaseTarget > 0.5 ? 75 : 85; }
    }
    G.phase = U.damp(G.phase, Wd.phaseTarget, 1 / 22, dt);
    if (G.phase > 0.55 && Math.random() < dt / 14 && Wd.items.filter((i) => i.kind === 'light').length < 6) Wd.fireflies(3);
    if (G.chars.interest && Math.random() < dt / 8) G.chars.interest = null;
  };


  /* ================= bursting: droplets, lingering ring, soap marks ================= */
  Wd.remnants = [];
  Wd.burstFX = function (x, y, r, o) {
    o = o || {};
    const big = !!o.big;
    // the film snaps back into a ring of droplets that fly out and then fall
    const n = big ? 40 : Math.round(U.clamp(r / 1.6, 14, 22));
    let marks = big ? 9 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      const sp = (big ? U.rand(70, 190) : U.rand(45, 110));
      const px = x + Math.cos(a) * r * 0.95, py = y + Math.sin(a) * r * 0.95;
      const landY = Wd.landYFor(px, py);
      const leaveMark = marks > 0 && (i % Math.max(1, Math.floor(n / (big ? 9 : 2))) === 0);
      if (leaveMark) marks--;
      fx.add({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (big ? 60 : 40), life: 9, size: big ? U.rand(8, 13) : U.rand(10, 14), spr: 'drop', a: 1, grav: 300, drag: 0.6, landY, fade: 0,
        onLand: (p) => { fx.splash(p.x, landY, big ? 0.6 : 0.35); if (leaveMark) G.town.addMark(p.x, landY, big ? 1.4 : 0.8); } });
      // each droplet glints as it flies
      if (!big) fx.add({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.9, size: 12, size1: 3, spr: 'spark', col: [[1, 0.7, 0.85], [0.7, 0.9, 1], [1, 0.95, 0.65], [0.7, 1, 0.8]][i % 4], a: 1, add: 1, grav: 300, drag: 0.6 });
    }
    // a thin rainbow ring stays in the air for a moment, sags and dribbles
    const rr = big ? r : Math.max(26, r * 1.25);
    Wd.remnants.push({ x, y, r: rr, age: 0, life: big ? 5.5 : 5, seed: Math.random() * 6, big, ox: o.ox || 0, oy: o.oy || 0 });
    if (Wd.remnants.length > 24) Wd.remnants.shift();
    // "pop!" lines bursting outward + a soft flash where it tore + shimmering mist
    const nl = big ? 16 : 10;
    for (let i = 0; i < nl; i++) {
      const a = i / nl * Math.PI * 2 + 0.2;
      fx.add({ x: x + Math.cos(a) * rr * 1.05, y: y + Math.sin(a) * rr * 1.05, vx: Math.cos(a) * (big ? 420 : 240), vy: Math.sin(a) * (big ? 420 : 240), rot: a, life: big ? 0.45 : 0.38, size: big ? 70 : 34, size1: 4, sx: 0.16, spr: 'streak', col: [1, 0.97, 0.92], a: 0.95, add: 0.7, drag: 4 });
    }
    fx.add({ x, y, life: 0.5, size: rr * (big ? 1.6 : 0.6), size1: rr * (big ? 2.4 : 3.4), spr: big ? 'thinring' : 'ring', col: [1, 0.95, 1], a: big ? 0.7 : 0.95, add: 0.6 });
    if (!big) { fx.add({ x, y, life: 0.8, size: rr * 0.8, size1: rr * 4.2, spr: 'thinring', col: [0.8, 0.9, 1], a: 0.7, add: 0.7 }); for (let i = 0; i < 3; i++) fx.add({ x: x + U.rand(-8, 8), y: y + U.rand(-8, 8), life: 0.8, size: rr, size1: rr * 2.4, spr: 'soft', col: [[1, 0.7, 0.9], [0.7, 0.85, 1], [1, 0.95, 0.7]][i], a: o.chain ? 0.18 : 0.45, add: 1 }); }
    fx.add({ x: x + (o.ox || 0) * r, y: y + (o.oy || 0) * r, life: 0.3, size: r * 0.2, size1: r * (big ? 0.5 : 1.4), spr: 'glow', col: [1, 1, 1], a: big ? 0.4 : (o.chain ? 0.35 : 0.75), add: 1 });
    if (!big && !o.chain) fx.mist(x, y, r);
    else for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283; fx.add({ x: x + Math.cos(a) * r * 0.85, y: y + Math.sin(a) * r * 0.85, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, life: 1, size: 40, size1: 90, spr: 'soft', col: U.pick([[1, 0.7, 0.9], [0.7, 0.85, 1], [1, 0.95, 0.7]]), a: 0.25, add: 1, drag: 1 }); }
    for (let i = 0; i < (big ? 26 : 7); i++) { const a = Math.random() * 6.283, rr = r * Math.sqrt(Math.random()); fx.spark(x + Math.cos(a) * rr, y + Math.sin(a) * rr, U.pick([[1, 0.8, 0.95], [0.8, 0.9, 1], [1, 0.95, 0.75]])); }
    // rainbow glitter that hangs in the air where it popped and twinkles while slowly drifting down
    const RB = [[1, 0.55, 0.7], [1, 0.8, 0.45], [1, 1, 0.6], [0.6, 1, 0.7], [0.55, 0.85, 1], [0.8, 0.6, 1]];
    const ng = big ? 30 : 22;
    for (let i = 0; i < ng; i++) {
      const a = Math.random() * 6.283, rr = (big ? r : Math.max(r, 24)) * (0.4 + 0.9 * Math.random());
      fx.add({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr, vx: Math.cos(a) * 14, vy: U.rand(4, 12), life: U.rand(7, 10), size: U.rand(10, 18), spr: 'spark', col: RB[i % RB.length], a: 1, add: 1, drag: 0.3, tw: U.rand(3, 6), rot: Math.random() });
      if (i % 3 === 0) fx.add({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr, vx: Math.cos(a) * 14, vy: U.rand(4, 12), life: U.rand(6, 9), size: 26, spr: 'glow', col: RB[i % RB.length], a: 0.35, add: 1, drag: 0.3, tw: 2 });
    }
    // the droplets gather into a small rainbow puddle under the spot (or right there, if near the ground)
    const py = y > 770 ? y + r * 0.5 : Wd.landYFor(x, y);
    const delay = y > 770 ? 150 : Math.min(2200, Math.sqrt(2 * Math.max(0, py - y) / 300) * 1000 + 250);
    setTimeout(() => { G.town.addMark(x + U.rand(-6, 6), py, big ? 2.2 : 1.35, true); }, delay);
    G.stats.bursts = (G.stats.bursts || 0) + 1;
    G.outcome(big ? 'burst:big' : 'burst:small');
  };
  Wd.updateRemnants = function (dt) {
    for (const m of Wd.remnants) {
      m.age += dt;
      const k = m.age / m.life;
      m.sag = k * k * m.r * 0.9;
      m.dripT = (m.dripT || 0) - dt;
      if (m.age > 0.6 && m.dripT <= 0 && k < 0.95) {
        m.dripT = m.big ? 0.12 : 0.22;
        const sy = 1 - 0.55 * U.smooth(0.15, 1, k);
        const bx = m.x + U.rand(-0.35, 0.35) * m.r * (1 - k * 0.6), by = m.y + m.sag + m.r * sy * 0.95;
        const landY = Wd.landYFor(bx, by);
        fx.add({ x: bx, y: by, vx: 0, vy: 15, life: 8, size: m.big ? 7 : 4.5, spr: 'drop', a: 0.9, grav: 280, landY, fade: 0, onLand: (p) => { if (Math.random() < 0.15) G.town.addMark(p.x, landY, 0.6); fx.ring(p.x, landY, 6, [0.9, 0.95, 1]); } });
      }
    }
    U.removeIf(Wd.remnants, (m) => m.age >= m.life);
  };
  Wd.drawRemnants = function () {
    const R = G.R, t = G.t;
    for (const m of Wd.remnants) {
      const k = m.age / m.life;
      const a = Math.min(1, m.age * 8) * (1 - U.smooth(0.7, 1, k));
      const sc = 1 - 0.25 * k, sy = 1 - 0.55 * U.smooth(0.15, 1, k);
      const y = m.y + (m.sag || 0);
      const h1 = t * 0.7 + m.seed, wob = 1 + 0.03 * Math.sin(t * 9 + m.seed);
      const c1 = [0.75 + 0.25 * Math.sin(h1), 0.75 + 0.25 * Math.sin(h1 + 2.1), 0.8 + 0.2 * Math.sin(h1 + 4.2)];
      if (m.big) {
        // a delicate rainbow hoop of film left hanging where the big bubble was
        for (let j = 0; j < 3; j++) {
          const hh = h1 + j * 2.1;
          R.spr('thinring', m.x, y + j * 1.5, m.r * (2.0 - j * 0.03) * sc * wob, m.r * (2.0 - j * 0.03) * sc * sy / wob, 0, 0.75 + 0.25 * Math.sin(hh), 0.75 + 0.25 * Math.sin(hh + 2.1), 0.8 + 0.2 * Math.sin(hh + 4.2), a * 0.55, 0.6);
        }
      } else {
        R.spr('ring', m.x, y, m.r * 2.1 * sc * wob, m.r * 2.1 * sc * sy / wob, 0, c1[0], c1[1], c1[2], a, 0.35);
        R.spr('ring', m.x, y + 1, m.r * 1.95 * sc, m.r * 1.95 * sc * sy, 0, c1[2], c1[0], c1[1], a * 0.7, 0.6);
        R.spr('thinring', m.x, y, m.r * 2.3 * sc, m.r * 2.3 * sc * sy, 0, 1, 1, 1, a * 0.5, 0.8);
      }
      // the heavy droplet gathering at the bottom of the ring
      R.spr('drop', m.x, y + m.r * sc * sy * 0.98, 6 + m.r * 0.08, 8 + m.r * 0.1, 0, 1, 1, 1, a);
    }
  };

  /* ================= tap on empty sky: call the ride bubble over ================= */
  Wd.steerTo = function (x, y) {
    const B = G.bub;
    const dx = x - B.x, dy = y - B.y, L = Math.hypot(dx, dy) || 1;
    Wd.pref = { x: dx / L * 62, y: dy / L * 55 }; Wd.prefT = 8;
    G.gust.x += dx / L * 70; G.gust.y += dy / L * 50;
    B.vx += dx / L * 80; B.vy += dy / L * 75;
    // swirl rings pulling in toward the tap, and a sparkle path from the bubble
    for (let i = 0; i < 3; i++) fx.add({ x, y, life: 0.9 + i * 0.2, size: 90 - i * 18, size1: 8, spr: 'ring', col: [1, 0.97, 0.9], a: 0.55, add: 0.6 });
    for (let i = 0; i < 10; i++) {
      const k = i / 9;
      fx.add({ x: U.lerp(B.x, x, k) + U.rand(-8, 8), y: U.lerp(B.y, y, k) + U.rand(-8, 8), vx: dx / L * 30, vy: dy / L * 30, life: 0.5 + k * 0.6, size: 10, size1: 0, spr: 'spark', col: [1, 0.95, 0.8], add: 1, drag: 1 });
    }
    for (let i = 0; i < 6; i++) fx.streak(x - dx / L * 60 + U.rand(-30, 30), y - dy / L * 60 + U.rand(-30, 30), dx / L * 500, dy / L * 500);
    G.audio.wind(0.6);
    G.audio.play('chime', { i: 4, v: 0.5 });
    G.outcome('tap:steer');
  };

  /* ================= clouds: wake up, giggle, shower, rainbow ================= */
  Wd.tapCloud = function (cl, x, y) {
    const C = G.chars, A = G.audio;
    cl.poke(x, y, 0, 110, 60); cl.squishV += 3;
    A.play('cloudBounce', { v: 0.6 });
    for (let i = 0; i < 6; i++) fx.add({ x: x + U.rand(-20, 20), y: y + U.rand(-10, 10), vx: U.rand(-50, 50), vy: U.rand(-50, 10), life: 1.2, size: 14, size1: 30, spr: 'smoke', col: [1, 0.96, 0.96], a: 0.6, drag: 1.5 });
    if (cl.rainCloud && cl.face && cl.face.base === 'sad') { Wd.cheer(cl, 1); return 'raincloud'; }
    if (cl.kind === 'bank') {
      cl.taps = (cl.tapT && G.t - cl.tapT < 8) ? (cl.taps || 0) + 1 : 1; cl.tapT = G.t;
      const d = G.bubbles.addDrop(x, cl.y + 10, 0, 10, 'fall', 13); d.landY = 0;
      if (cl.taps >= 3) { cl.rain = 4; G.outcome('bank:drizzle'); }
      return 'bank';
    }
    const st = cl.mood || 0;
    if (!cl.face) cl.face = { emo: 'surprise', base: 'calm', emoT: 1.2, emoAge: 0, cheer: 0 };
    const f = cl.face;
    f.emoAge = 0;
    let what;
    if (st === 0) {
      // fast asleep -> wakes up with a start, then smiles
      f.emo = 'surprise'; f.emoT = 1.1; f.base = 'calm';
      setTimeout(() => { f.emo = 'joy'; f.emoT = 1.6; }, 1100);
      C.voiceAt && C.voiceAt('surprise', 'cloud');
      G.audio.voice('surprise', 'cloud');
      const d = G.bubbles.addDrop(x, cl.y + 10, 0, 10, 'fall', 13); d.landY = 0;
      cl.mood = 1; what = 'cloud:wake';
    } else if (st === 1) {
      // ticklish: giggles and sprinkles a light drizzle
      f.emo = 'laugh'; f.emoT = 2.2; cl.rain = Math.max(cl.rain, 3);
      G.audio.voice('laugh', 'cloud');
      cl.mood = 2; what = 'cloud:giggle';
    } else if (st === 2) {
      // too much tickling: grumpy, pours rain on the town...
      f.emo = 'angry'; f.emoT = 6; f.base = 'grumpy'; cl.rain = 7; cl.tintT = [0.84, 0.86, 0.94];
      G.audio.voice('angry', 'cloud');
      cl.mood = 3; what = 'cloud:storm';
      setTimeout(() => { if (cl.mood === 3) { f.base = 'joy'; f.emo = 'joy'; f.emoT = 3; cl.tintT = [1, 1, 1]; cl.rain = 0; G.sky.addRainbow(cl.x, 60); cl.mood = 4; G.outcome('cloud:rainbow'); } }, 7000);
    } else {
      // a happy cloud gives a little present: a flower on top and a tuft of fluff
      f.emo = 'love'; f.emoT = 2.5; f.base = 'joy';
      cl.flowers.push({ ox: U.rand(-0.3, 0.3) * cl.w, oy: 0, kind: U.randi(0, 5), grow: 0 });
      if (cl.flowers.length > 6) cl.flowers.shift();
      Wd.addItem('fluff', x, y + 20, { vy: 20, life: 40, r: 16 });
      G.audio.play('grow');
      G.audio.voice('love', 'cloud');
      what = 'cloud:gift';
    }
    G.outcome(what);
    return what;
  };
  // pulling a cloud apart with a finger makes two clouds
  Wd.splitCloud = function (cl, x, y) {
    if (cl.kind === 'bank' || cl.puffs.length < 10) return false;
    const dir = x < cl.x ? -1 : 1;
    const moved = cl.puffs.filter((p) => p.ox * dir > 0).slice(0, Math.floor(cl.puffs.length * 0.45));
    if (moved.length < 4) return false;
    const nc = G.sky.cushion(x, y, Math.random() * 99, { w: cl.w * 0.55, h: cl.h * 0.85, grow: 1 });
    nc.puffs = moved.map((p) => Object.assign({}, p, { ox: p.ox - dir * cl.w * 0.25, dx: 0, dy: 0 }));
    nc.puffs.sort((a, b) => b.oy - a.oy);
    nc.top = Math.min(...nc.puffs.map((p) => p.oy - p.r));
    cl.puffs = cl.puffs.filter((p) => moved.indexOf(p) < 0);
    cl.w *= 0.65;
    nc.face = { emo: 'surprise', base: 'calm', emoT: 1.2, emoAge: 0, cheer: 0 }; nc.mood = 1;
    if (!cl.face) cl.face = { emo: 'surprise', base: 'calm', emoT: 1.2, emoAge: 0, cheer: 0 };
    else { cl.face.emo = 'surprise'; cl.face.emoT = 1.2; }
    cl.mood = Math.max(cl.mood || 0, 1);
    setTimeout(() => { nc.face.emo = 'laugh'; nc.face.emoT = 1.6; if (cl.face) { cl.face.emo = 'laugh'; cl.face.emoT = 1.6; } }, 1200);
    G.audio.play('fluff'); G.audio.voice('surprise', 'cloud');
    G.outcome('cloud:split');
    return true;
  };


  /* ================= the fountain answers taps ================= */
  const FOUNT = [[1, 1, 1], [1, 0.75, 0.85], [0.7, 0.9, 1], [1, 0.95, 0.6], [0.75, 1, 0.8], [0.9, 0.75, 1]];
  Wd.fountainHit = function (x, y) {
    const f = G.town.fountain;
    return Math.pow((x - f.x) / 70, 2) + Math.pow((y - (f.baseY - 14)) / 42, 2) < 1;
  };
  Wd.tapFountain = function () {
    const f = G.town.fountain, T = G.town, A = G.audio, C = G.chars;
    f.level = Math.min(7, (f.level || 1) + 1);
    f.taps = (f.taps || 0) + 1;
    // a big splash right away
    for (let i = 0; i < 34; i++) fx.add({ x: f.x + U.rand(-4, 4), y: f.y - 4, vx: U.rand(-70, 70), vy: -U.rand(230, 360), life: 4, size: U.rand(5, 9), spr: 'drop', col: f.colorI ? FOUNT[f.colorI % FOUNT.length] : [1, 1, 1], a: 0.95, grav: 300, landY: f.baseY + U.rand(-8, 10), fade: 0, onLand: (p) => { if (Math.random() < 0.3) fx.ring(p.x, p.landY, 8, [0.9, 0.95, 1]); } });
    fx.ring(f.x, f.baseY, 60, [0.85, 0.95, 1]);
    fx.add({ x: f.x, y: f.y - 30, life: 0.7, size: 30, size1: 120, spr: 'soft', col: [0.85, 0.95, 1], a: 0.4, add: 1 });
    A.play('splash'); A.play('chime', { i: 3 + f.level });
    // ...and the plaza keeps growing with every tap
    const lv = f.taps;
    if (lv === 2) { for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4; T.lamps.push({ x: f.x + Math.cos(a) * 120, y: f.baseY + Math.sin(a) * 36 + 4, s: T.scaleAt(f.baseY) }); } A.play('light'); }
    if (lv >= 3) { f.colorI = (f.colorI || 0) + 1; f.glow = 1; }
    if (lv === 4) { for (let i = 0; i < 6; i++) G.bubbles.addFree(f.x + U.rand(-20, 20), f.y - 20, U.rand(-30, 30), -U.rand(40, 70), U.rand(20, 30)); }
    if (lv === 5) { for (let i = 0; i < 10; i++) T.addFlower(f.x + Math.cos(i / 10 * 6.283) * 75, f.baseY + Math.sin(i / 10 * 6.283) * 24 + 6, i % 6, 1.4); A.play('grow'); }
    if (lv >= 6) { Wd.parade(); }
    const kid = C.kid; if (kid) C.resReact(kid, 'joy', 2.2);
    G.addVivid(0.01);
    G.outcome('fountain:' + Math.min(lv, 6));
    return lv;
  };

  /* ================= the town answers taps: a ripple of lights ================= */
  Wd.townRipple = function (x, y) {
    let n = 0;
    for (const w of G.town.windows) {
      const d = U.dist(w.x, w.y, x, y);
      if (d < 160 && !w.player) {
        n++;
        setTimeout(() => { w.player = true; w.lit = Math.max(w.lit, 0.6); fx.add({ x: w.x, y: w.y, life: 0.6, size: w.w * 2, size1: w.w * 6 + 6, spr: 'glow', col: [1, 0.85, 0.5], a: 0.8, add: 1 }); }, d * 4);
      }
    }
    for (let i = 0; i < 3; i++) fx.add({ x, y, life: 0.9 + i * 0.25, size: 10, size1: 160 + i * 50, spr: 'thinring', col: [1, 0.88, 0.6], a: 0.6, add: 0.7, sx: 0.4 });
    if (n) { G.stats.lit += n; G.addVivid(0.004 * n); G.audio.play('light'); }
    G.outcome(n ? 'town:ripple' : 'town:ripple0');
    return n;
  };

  /* ================= growth from taps: bursts gather around the big bubble ================= */
  const PR = (G.prog = { bursts: 0, orbs: 0, stage: 0, flying: [], rewards: [] });
  const ORB = [[1, 0.6, 0.75], [1, 0.85, 0.5], [0.7, 1, 0.7], [0.6, 0.85, 1], [0.85, 0.65, 1]];
  Wd.onBurst = function (x, y, r, src) {
    const B = G.bub;
    PR.bursts++;
    G.addVivid(0.01);
    // the spray of a bubble popped close by splashes onto the big bubble's film
    if (B.state === 'ok' && U.dist(x, y, B.x, B.y) < B.r + 150) {
      const a = Math.atan2(y - B.y, x - B.x);
      G.bubbles.addDye(Math.cos(a) * 0.75, Math.sin(a) * 0.75);
      G.bubbles.addVortex(Math.cos(a) * 0.7, Math.sin(a) * 0.7, U.rand(-1.3, 1.3), 0.4);
      G.bubbles.impulse(B, a, 0.18);
      G.outcome('burst:splashFilm');
    }
    // bursting inside a cloud makes it sparkle and giggle
    for (const cl of G.sky.clouds) {
      if (cl.kind !== 'bank' && cl.contains(x, y, 20)) { cl.sparkles = 2; if (cl.face) { cl.face.emo = 'laugh'; cl.face.emoT = 1.5; } G.outcome('burst:cloud'); break; }
    }
    if (y > 760 && Wd.fountainHit(x, y + 20)) { G.town.fountain.level = Math.min(7, (G.town.fountain.level || 1) + 1); G.outcome('burst:fountain'); }
    // a little light flies to the big bubble and joins the circle around it
    const slot = PR.orbs;
    PR.orbs++;
    PR.flying.push({ x, y, x0: x, y0: y, t: 0, slot });
    G.audio.play('chime', { i: 2 + slot * 2, v: 0.6 });
    if (PR.orbs >= 5) { PR.orbs = 0; setTimeout(() => Wd.stageUp(), 900); }
    G.emit('burstGrow', { slot });
  };
  Wd.orbPos = function (i, n) {
    const B = G.bub;
    const a = G.t * 0.7 + i * (Math.PI * 2 / 5);
    return { x: B.x + Math.cos(a) * (B.r + 34), y: B.y + Math.sin(a) * (B.r + 34) };
  };
  Wd.updateProg = function (dt) {
    for (const g of PR.flying) {
      g.t += dt;
      const k = Math.min(1, g.t / 0.9);
      const tp = Wd.orbPos(g.slot);
      const e = k * k * (3 - 2 * k);
      g.x = U.lerp(g.x0, tp.x, e) + Math.sin(k * Math.PI) * 40; g.y = U.lerp(g.y0, tp.y, e) - Math.sin(k * Math.PI) * 60;
      if (Math.random() < 0.5) fx.add({ x: g.x, y: g.y, life: 0.5, size: 9, size1: 0, spr: 'spark', col: ORB[g.slot % 5], add: 1 });
    }
    U.removeIf(PR.flying, (g) => g.t >= 0.9);
  };
  Wd.drawProg = function () {
    const R = G.R, B = G.bub;
    if (B.state === 'pop') return;
    const arrived = PR.orbs - PR.flying.filter((g) => g.slot < PR.orbs).length;
    // the circle of collected lights (no numbers: just glowing beads around the bubble)
    for (let i = 0; i < PR.orbs; i++) {
      if (PR.flying.some((g) => g.slot === i)) continue;
      const p = Wd.orbPos(i), c = ORB[i % 5], tw = 0.8 + 0.2 * Math.sin(G.t * 4 + i);
      R.spr('glow', p.x, p.y, 84 * tw, 84 * tw, 0, c[0], c[1], c[2], 0.75, 1);
      R.spr('star5', p.x, p.y, 38, 38, G.t + i, c[0], c[1], c[2], 1, 0.3);
    }
    if (PR.orbs > 0) for (let i = PR.orbs; i < 5; i++) { const p = Wd.orbPos(i); R.spr('thinring', p.x, p.y, 30, 30, 0, 1, 1, 1, 0.55, 0.5); R.spr('glow', p.x, p.y, 30, 30, 0, 1, 1, 1, 0.15, 1); }
    for (const g of PR.flying) { const c = ORB[g.slot % 5]; R.spr('glow', g.x, g.y, 70, 70, 0, c[0], c[1], c[2], 0.85, 1); R.spr('star5', g.x, g.y, 34, 34, G.t * 3, c[0], c[1], c[2], 1, 0.3); }
    void arrived;
  };
  Wd.stageUp = function () {
    const B = G.bub, C = G.chars, S = G.sky, A = G.audio;
    PR.stage++;
    B.stage = PR.stage;
    // the beads pour into the bubble: new colour, new swirl
    for (let i = 0; i < 5; i++) { const p = Wd.orbPos(i); fx.add({ x: p.x, y: p.y, life: 0.7, size: 26, spr: 'glow', col: ORB[i], add: 1, home: { x: B.x, y: B.y } }); }
    for (let i = 0; i < 3; i++) fx.add({ x: B.x, y: B.y, life: 1.2 + i * 0.3, size: B.r * 0.5, size1: B.r * (2.6 + i * 0.4), spr: 'thinring', col: ORB[(PR.stage + i) % 5], a: 0.7, add: 0.7 });
    G.bubbles.addDye(U.rand(-0.3, 0.3), U.rand(-0.4, 0)); G.bubbles.addVortex(U.rand(-0.3, 0.3), -0.2, 1.4, 0.55);
    G.bubbles.impulse(B, 0, 0.35);
    A.play('rainbow');
    C.riderEmo('amazed', 2.5, 5);
    setTimeout(() => C.riderEmo('joy', 2, 4), 2500);
    for (const r of C.residents) if (r.state === 'out') C.resReact(r, 'clap', 2.5, false);
    G.addVivid(0.06);
    // and something new appears in the world
    const st = PR.stage;
    const kind = ['rainbow', 'fish', 'ship', 'butterflies', 'fish', 'shower'][(st - 1) % 6];
    if (kind === 'rainbow') S.addRainbow(G.W * U.rand(0.3, 0.7), 120);
    else if (kind === 'fish') C.addFish();
    else if (kind === 'ship') C.addShip();
    else if (kind === 'butterflies') C.addButterflies(5);
    else {
      for (let i = 0; i < 12; i++) G.bubbles.addFree(B.x + U.rand(-B.r, B.r), B.y + U.rand(-B.r, B.r), U.rand(-60, 60), -U.rand(30, 80), U.rand(18, 28));
      for (let i = 0; i < 3; i++) S.addStar(B.x + U.rand(-200, 200), U.rand(60, 260));
    }
    PR.rewards.push(kind);
    if (st <= 6) { G.outcome('decor:' + ['pearls', 'stars', 'band', 'hearts', 'tiara', 'aura'][st - 1]); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; fx.add({ x: B.x + Math.cos(a) * B.r, y: B.y + Math.sin(a) * B.r, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 1.2, size: 18, size1: 0, spr: 'spark', col: ORB[i % 5], add: 1, drag: 1.5 }); } }
    G.outcome('stage:' + st); G.outcome('reward:' + kind);
    G.emit('stageUp', { stage: st, kind });
  };
  // where a whole crowd of bubbles burst, a soft rainbow haze and a ring of sparkle stay for a while
  Wd.clusterMist = function (x, y, r) {
    const RB = [[1, 0.7, 0.85], [1, 0.9, 0.6], [0.7, 1, 0.8], [0.7, 0.85, 1], [0.85, 0.7, 1]];
    for (let i = 0; i < 5; i++) fx.add({ x: x + U.rand(-r, r) * 0.5, y: y + U.rand(-r, r) * 0.4, vx: U.rand(-6, 6), vy: U.rand(2, 8), life: U.rand(6, 8), size: r * 0.6, size1: r * 1.1, spr: 'soft', col: RB[i % 5], a: 0.12, add: 1, tw: 1.2 });
    for (let i = 0; i < 2; i++) fx.add({ x, y, life: 1.2 + i * 0.4, size: r * 0.4, size1: r * (2.4 + i), spr: 'thinring', col: [1, 0.95, 1], a: 0.8, add: 0.6 });
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; fx.add({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.8, vx: Math.cos(a) * 8, vy: 6, life: U.rand(6, 9), size: U.rand(12, 18), spr: 'spark', col: RB[i % 5], a: 1, add: 1, tw: 4, drag: 0.4 }); }
    G.audio.play('sparkle');
    G.outcome('burst:cluster');
  };
  Wd.soapStream = function (n) {
    const f = G.town.fountain;
    for (let i = 0; i < (n || 5); i++) setTimeout(() => G.bubbles.addFree(f.x + U.rand(-16, 16), f.y - 16, U.rand(-20, 20), -U.rand(28, 40), U.rand(20, 30)), i * 600);
    G.chars.interest = { x: f.x, y: f.y - 60 };
    return true;
  };

  Wd.update = function (dt) {
    Wd.updateWind(dt);
    Wd.updateItems(dt);
    Wd.updatePayloads(dt);
    Wd.updateWeather(dt);
    Wd.updateRainClouds(dt);
    Wd.updateDirector(dt);
    Wd.updateRemnants(dt);
    Wd.updateProg(dt);
    fx.update(dt);
  };
})();
