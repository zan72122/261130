/* シャボン玉ライド — the ride bubble, companions, free bubbles, berries, water drops */
(function () {
  'use strict';
  const G = window.G, U = G.U;
  const BB = (G.bubbles = {});
  const MAXC = 14;
  BB.comps = []; BB.frees = []; BB.drops = []; BB.held = [];
  const KM = [0, 0, 70, 70, 120, 120, 180, 180];

  function mkWob() { return { wob: [0, 0, 0, 0, 0, 0], wobV: [0, 0, 0, 0, 0, 0] }; }
  function stepWob(o, dt, k2, damp, eq) {
    for (let i = 0; i < 6; i++) {
      const n = 2 + (i >> 1);
      const k = (k2 || 60) * (n === 2 ? 1 : n === 3 ? 1.8 : 2.9);
      const e = eq ? eq[i] : 0;
      o.wobV[i] += (-k * (o.wob[i] - e) - (damp || 2.4) * o.wobV[i]) * dt;
      o.wob[i] += o.wobV[i] * dt;
      o.wob[i] = U.clamp(o.wob[i], -0.2, 0.2);
    }
  }
  // inward push at screen angle phi (strength s ~ 0..1)
  BB.impulse = function (o, phi, s) {
    const g = [0.9, 0.6, 0.35];
    for (let m = 0; m < 3; m++) {
      const n = m + 2;
      o.wobV[m * 2] -= s * g[m] * Math.cos(n * phi);
      o.wobV[m * 2 + 1] -= s * g[m] * Math.sin(n * phi);
    }
  };
  BB.defAt = function (o, th) {
    const w = o.wob;
    return 1 + w[0] * Math.cos(2 * th) + w[1] * Math.sin(2 * th) + w[2] * Math.cos(3 * th) + w[3] * Math.sin(3 * th) + w[4] * Math.cos(4 * th) + w[5] * Math.sin(4 * th);
  };

  /* ================= main ride bubble ================= */
  BB.init = function () {
    const B = (G.bub = Object.assign({
      x: G.W * 0.5, y: 375, vx: 0, vy: 0, r: 60, rT: 220, thick: 0.9, water: 0,
      seed: Math.random() * 3, state: 'inflate', st: 0, popT: 0, pop: [0, 0, 0],
      vort: [[0, 0, 0, 0.5], [0, 0, 0, 0.5], [0, 0, 0, 0.5]], vspin: [0, 0, 0], vi: 0,
      drip: 0.3, lastBounce: -9, bounces: 0, pops: 0, tapTimes: [], speed: 0,
      dye: [[0, 0, 0.3, 0], [0, 0, 0.3, 0], [0, 0, 0.3, 0]], dyeAge: [99, 99, 99], dyes: 0, grab: null, decor: [0, 0, 0, 0, 0, 0],
    }, mkWob()));
    BB.comps = []; BB.frees = []; BB.drops = []; BB.held = []; BB.bursts = [];
    return B;
  };
  BB.targetR = () => 228 + 92 * G.vivid + Math.min(40, G.bub.water);

  // q (bubble-local, -1..1, y down) -> film flow coordinate p used by the shader
  BB.filmCoord = function (lx, ly) {
    const B = G.bub;
    const r2 = Math.min(1, lx * lx + ly * ly), z = Math.sqrt(1 - r2);
    let px = lx * (1 + 0.28 * (1 - z)), py = ly * (1 + 0.28 * (1 - z));
    const sw = (v) => {
      if (!v[2]) return;
      const dx = px - v[0], dy = py - v[1];
      const a = v[2] * Math.exp(-(dx * dx + dy * dy) / (v[3] * v[3])), c = Math.cos(a), sn = Math.sin(a);
      px = v[0] + c * dx - sn * dy; py = v[1] + sn * dx + c * dy;
    };
    sw(B.vort[0]); sw(B.vort[1]); sw(B.vort[2]);
    const st = B.stageF || 0;
    const dx = px - 0.16, dy = py + 0.04;
    const a = (1.7 + 0.6 * Math.sin(G.t * 0.045 + B.seed * 3) + st * 0.55) * Math.exp(-(dx * dx + dy * dy) * 1.5), c = Math.cos(a), sn = Math.sin(a);
    px = 0.16 + c * dx - sn * dy; py = -0.04 + sn * dx + c * dy;
    if (st > 0) {
      const ex = px + 0.25, ey = py + 0.2, b = -st * 0.35 * Math.exp(-(ex * ex + ey * ey) * 2.5), cb = Math.cos(b), sb = Math.sin(b);
      px = -0.25 + cb * ex - sb * ey; py = -0.2 + sb * ex + cb * ey;
    }
    return [px, py];
  };
  // a tap pours fresh soap into the film: a new colour patch that keeps swirling for a long time
  BB.addDye = function (lx, ly) {
    const B = G.bub;
    let slot = 0;
    for (let i = 1; i < 3; i++) if (B.dyeAge[i] > B.dyeAge[slot]) slot = i;
    const p = BB.filmCoord(lx, ly);
    B.dye[slot] = [p[0], p[1], 0.2, 1.25];
    B.dyeAge[slot] = 0;
    B.dyes++;
    return slot;
  };
  BB.addVortex = function (lx, ly, spin, size) {
    const B = G.bub;
    // reuse the weakest slot
    let best = 0, bw = 1e9;
    for (let i = 0; i < 3; i++) { const w = Math.abs(B.vort[i][2]) + Math.abs(B.vspin[i]) * 3; if (w < bw) { bw = w; best = i; } }
    B.vort[best] = [lx, ly, B.vort[best][2] * 0.3, size || 0.45];
    B.vspin[best] = spin;
  };

  BB.update = function (dt) {
    const B = G.bub, W = G.W, H = G.H;
    B.st += dt;
    if (B.state === 'pop') {
      B.pop[2] = Math.min(2.4, B.pop[2] + dt * 9);
      if (B.st > 0.32) { B.state = 'inflate'; B.st = 0; B.r = B.rT * 0.12; B.thick = 1.0; B.pop = [0, 0, 0]; B.drip = 0; G.emit('inflate'); }
    } else if (B.state === 'inflate') {
      const rt = BB.targetR();
      const k = U.clamp(B.st / 1.5, 0, 1);
      const e = 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI * 2.5) * 0.06 * (1 - k);
      B.r = U.lerp(rt * 0.12, rt, e);
      B.rT = rt;
      if (k >= 1) { B.state = 'ok'; B.st = 0; G.emit('inflated'); }
    } else {
      B.rT = BB.targetR();
      B.r = U.damp(B.r, B.rT, 0.4, dt);
    }
    const PAL = [[1, 1, 1, 0], [1.0, 0.8, 0.42, 0.8], [1.0, 0.55, 0.8, 0.8], [0.45, 0.88, 1.0, 0.8], [0.75, 0.55, 1.0, 0.8], [1.0, 0.68, 0.5, 0.85]];
    const sg = B.stage || 0, pt = sg === 0 ? PAL[0] : PAL[1 + ((sg - 1) % 5)];
    B.tint = B.tint || [1, 1, 1, 0];
    for (let i = 0; i < 4; i++) B.tint[i] = U.damp(B.tint[i], pt[i], 1.2, dt);
    B.stageF = U.damp(B.stageF || 0, Math.min(sg, 6), 0.8, dt);
    for (let i = 0; i < 6; i++) B.decor[i] = sg > i ? Math.min(1, B.decor[i] + dt * 0.7) : 0;
    for (let i = 0; i < 3; i++) {
      B.dyeAge[i] += dt;
      const d = B.dye[i];
      if (d[3] > 0) {
        d[2] = Math.min(0.42, d[2] + dt * 0.25);           // the poured colour spreads out
        if (B.dyeAge[i] > 25) d[3] = Math.max(0, d[3] - dt / 70);  // ...and fades very slowly
      }
    }
    // ---- motion ----
    const w = G.windAt(B.x, B.y);
    let ax = (w.x - B.vx) * 0.85, ay = (w.y - B.vy) * 0.85;
    if (B.grab) {
      // held by a finger: an elastic pull toward it
      ax = (B.grab.x - B.x) * 9 - B.vx * 3.2; ay = (B.grab.y - B.y) * 9 - B.vy * 3.2;
    }
    ay += Math.sin(G.t * 0.37 + B.seed) * 3;
    const r = B.r;
    const mx = Math.min(r * 0.8, W * 0.35);
    if (B.x < mx) ax += (mx - B.x) * 2.5;
    if (B.x > W - mx) ax -= (B.x - (W - mx)) * 2.5;
    const top = r * 0.72;
    if (B.y < top) ay += (top - B.y) * 3;
    const bot = H - r * 0.42;
    if (B.y > bot) ay -= (B.y - bot) * 4;
    B.vx += ax * dt; B.vy += ay * dt;
    if (B.state === 'pop') { B.vx *= 0.9; B.vy *= 0.9; }
    B.x += B.vx * dt; B.y += B.vy * dt;
    B.speed = Math.hypot(B.vx, B.vy);
    // ---- collisions (only when intact) ----
    if (B.state !== 'pop') {
      collideClouds(B, dt);
      collideRoofs(B, dt);
    }
    // ---- wobble: stretch along motion ----
    let ang = Math.atan2(B.vy, B.vx), e = Math.min(0.06, B.speed / 900 * 0.06);
    if (B.grab) { const gx = B.grab.x - B.x, gy = B.grab.y - B.y; ang = Math.atan2(gy, gx); e = Math.min(0.16, Math.hypot(gx, gy) / B.r * 0.22 + 0.03); }
    const eq = [e * Math.cos(2 * ang), e * Math.sin(2 * ang), B.grab ? e * 0.5 * Math.cos(3 * ang) : 0, B.grab ? e * 0.5 * Math.sin(3 * ang) : 0, 0, 0];
    stepWob(B, dt, 55, 2.0, eq);
    // idle shimmer
    B.wobV[2] += Math.sin(G.t * 1.7 + B.seed) * 0.004;
    // vortices relax slowly (persistent swirls)
    for (let i = 0; i < 3; i++) {
      B.vort[i][2] += B.vspin[i] * dt;
      B.vspin[i] *= Math.exp(-dt / 3.5);
      B.vort[i][2] *= Math.exp(-dt / 90);
      B.vort[i][2] = U.clamp(B.vort[i][2], -3.2, 3.2);
    }
    // ---- film thins over time ----
    if (B.state === 'ok') {
      B.thick -= dt / 70 * (1 + Math.min(1, B.speed / 400) * 0.4);
      if (B.thick <= 0) BB.popMain(0, -0.7);
      B.water = Math.max(0, B.water - dt / 7);
      B.drip += dt / 32 * (0.6 + (1 - Math.min(1, B.thick)) * 0.8);
      if (B.drip >= 1 || (B.drip > 0.55 && B.speed > 380)) {
        B.drip = 0;
        const by = B.y + B.r * BB.defAt(B, Math.PI / 2) + 8;
        G.world.spawnFallingWater(B.x, by, B.vx * 0.3, 40, 0.7);
        G.audio.play('drip');
      }
    }
    // ---- collect drops / free bubbles / berries ----
    if (B.state !== 'pop') {
      for (const d of BB.drops) {
        if (d.dead) continue;
        if (U.dist(d.x, d.y, B.x, B.y) < B.r + d.r * 0.6) {
          d.dead = true;
          BB.absorbDrop(d);
        }
      }
      for (const f of BB.frees) {
        if (f.dead || f.age < 0.6 || f.herdPid != null || G.t < (BB.joinBlockT || 0)) continue;
        if (U.dist(f.x, f.y, B.x, B.y) < B.r + f.r) { BB.joinFree(f); }
      }
      for (const c of G.sky.clouds) {
        if (!c.vine) continue;
        for (const b of c.vine.berries) {
          if (b.grow < 0.95) continue;
          const p = BB.berryPos(c, b);
          if (U.dist(p.x, p.y, B.x, B.y) < B.r + p.r && G.t >= (BB.joinBlockT || 0)) BB.pickBerry(c, b, true);
        }
      }
    }
    BB.updateComps(dt);
    BB.updateFrees(dt);
    BB.updateDrops(dt);
    BB.updateBerries(dt);
    BB.updateBursts(dt);
    // tap history decay
    U.removeIf(B.tapTimes, (tt) => G.t - tt > 4);
  };

  function collideClouds(B, dt) {
    for (const c of G.sky.clouds) {
      if (c.kind === 'bank' || c.grow < 0.6) continue;
      if (Math.abs(c.x - B.x) > c.w * 0.6 + B.r || Math.abs(c.y - B.y) > c.h + B.r) continue;
      let best = null, bo = 0;
      for (const p of c.puffs) {
        if (p.r < c.h * 0.18) continue;
        const q = c.puffPos(p);
        const d = U.dist(q.x, q.y, B.x, B.y);
        const th = Math.atan2(q.y - B.y, q.x - B.x);
        const minD = B.r * BB.defAt(B, th) + q.r * 0.72;
        const o = minD - d;
        if (o > bo) { bo = o; best = { q, d, p }; }
      }
      if (!best) continue;
      const nx = (B.x - best.q.x) / (best.d || 1), ny = (B.y - best.q.y) / (best.d || 1);
      // the soft cloud gives way: most of the overlap pushes the cloud aside, a little nudges the bubble
      const share = B.grab ? 0.1 : 0.35;
      B.x += nx * bo * share; B.y += ny * bo * share;
      c.x -= nx * bo * (1 - share); c.y -= ny * bo * (1 - share) * 0.5;
      c.vx -= nx * 20 * dt; c.vy -= ny * 10 * dt;
      const vn = B.vx * nx + B.vy * ny;
      if (vn < 0) {
        const hard = -vn > 55;
        const rest = hard ? 0.65 : 0.05;
        B.vx -= (1 + rest) * vn * nx; B.vy -= (1 + rest) * vn * ny;
        const imp = Math.min(1, -vn / 160);
        BB.impulse(B, Math.atan2(-ny, -nx), 0.35 * imp + 0.03);
        c.poke(best.q.x, best.q.y, -nx * (-vn) * 0.5, -ny * (-vn) * 0.5, B.r * 0.35);
        c.squishV += imp * 3;
        if (hard && G.t - B.lastBounce > 0.9 && (c.bounceT || 0) < G.t) {
          B.lastBounce = G.t; B.bounces++; c.bounceT = G.t + 1.5;
          G.audio.play('cloudBounce', { v: imp });
          G.emit('bounce', { cloud: c, v: imp, x: best.q.x, y: best.q.y });
          G.addVivid(0.002);
        }
      } else {
        // resting contact: still give a soft squish
        c.squishV += 0.2 * dt;
      }
    }
  }
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const t = U.clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const qx = ax + dx * t, qy = ay + dy * t;
    return { d: U.dist(px, py, qx, qy), x: qx, y: qy };
  }
  function collideRoofs(B, dt) {
    if (B.y + B.r < 780) return;
    for (const h of G.town.fg) {
      if (!h.top || B.x + B.r < h.minX || B.x - B.r > h.maxX) continue;
      let best = null;
      for (let i = 0; i < h.top.length - 1; i++) {
        const a = h.top[i], b = h.top[i + 1];
        const s = segDist(B.x, B.y, a[0], a[1], b[0], b[1]);
        if (!best || s.d < best.d) best = s;
      }
      const pad = h.pillow ? h.w * 0.15 : 0;
      if (best && best.d < B.r + pad) {
        const o = B.r + pad - best.d;
        const nx = (B.x - best.x) / (best.d || 1), ny = (B.y - best.y) / (best.d || 1);
        B.x += nx * o * 0.7; B.y += ny * o * 0.7;
        const vn = B.vx * nx + B.vy * ny;
        if (vn < 0) {
          const rest = h.pillow ? 1.05 : 0.6;
          B.vx -= (1 + rest) * vn * nx; B.vy -= (1 + rest) * vn * ny;
          if (h.pillow) B.vy -= 40;
          const imp = Math.min(1, -vn / 150);
          BB.impulse(B, Math.atan2(-ny, -nx), 0.4 * imp + 0.06);
          h.pillowSq = h.pillow ? 0.35 : 0;
          if (G.t - B.lastBounce > 0.9 && (-vn > 35 || h.pillow) && (h.bounceT || 0) < G.t) {
            B.lastBounce = G.t; B.bounces++; h.bounceT = G.t + 1.2;
            G.audio.play(h.pillow ? 'boing' : 'roofBounce', { v: imp });
            G.emit('roofBounce', { house: h, v: imp, pillow: !!h.pillow });
          }
        }
      }
    }
  }

  BB.popMain = function (ox, oy) {
    const B = G.bub;
    if (B.state === 'pop') return;
    B.state = 'pop'; B.st = 0; B.pop = [ox || 0, oy || -0.7, 0.02]; B.pops++;
    G.audio.play('bigPop');
    G.world.burstFX(B.x, B.y, B.r, { big: true, ox: ox || 0, oy: oy || -0.7 });
    // a few heavy drops are worth catching again
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.15 + 0.7 * i / 4);
      G.world.spawnFallingWater(B.x + Math.cos(a) * B.r, B.y + Math.sin(a) * B.r * 0.8, Math.cos(a) * 40, 10, 0.55);
    }
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2, rr = B.r * Math.sqrt(Math.random());
      G.fx.spark(B.x + Math.cos(a) * rr, B.y + Math.sin(a) * rr, U.pick([[1, 0.8, 0.95], [0.8, 0.9, 1], [1, 0.95, 0.75]]));
    }
    G.emit('mainPop', { x: B.x, y: B.y });
  };

  BB.absorbDrop = function (d) {
    const B = G.bub;
    B.thick = Math.min(1.35, B.thick + 0.32);
    B.water = Math.min(60, B.water + 12);
    const a = Math.atan2(d.y - B.y, d.x - B.x);
    BB.impulse(B, a, 0.22);
    BB.addVortex(Math.cos(a) * 0.7, Math.sin(a) * 0.7, U.rand(-2, 2), 0.35);
    G.audio.play('plip');
    for (let i = 0; i < 6; i++) G.fx.spark(d.x, d.y, [0.8, 0.92, 1]);
    G.emit('drink', d);
    G.addVivid(0.01);
    G.outcome('drop:main');
  };

  /* ================= companions ================= */
  BB.newComp = function (x, y, contents) {
    const c = Object.assign({
      x, y, vx: 0, vy: 0, r: U.rand(25, 33), contents: contents ? contents.slice() : [], seed: Math.random() * 7,
      age: 0, slosh: 0, sloshV: 0, emo: 'joy', emoT: 1.2, blinkT: Math.random() * 3, look: 0,
    }, mkWob());
    BB.impulse(c, Math.random() * 6, 0.4);
    return c;
  };
  BB.addComp = function (c) {
    if (BB.comps.length >= MAXC) {
      // the friend at the very end of the line floats up to the sky and becomes a star
      const old = BB.comps.pop();
      G.world.compToStar(old);
    }
    BB.comps.push(c);
    G.stats.comps++;
    G.addVivid(0.012);
    G.audio.play('chime', { i: BB.comps.length });
    G.emit('compJoin', c);
  };
  BB.joinFree = function (f) {
    f.dead = true;
    const c = BB.newComp(f.x, f.y, f.contents);
    c.r = Math.max(24, Math.min(34, f.r * 1.2));
    c.vx = f.vx; c.vy = f.vy;
    BB.addComp(c);
    G.outcome('free:join');
  };
  BB.compAccept = function (c, kind) {
    if (c.contents.indexOf(kind) >= 0 || c.contents.length >= 2) return false;
    c.contents.push(kind);
    c.emo = 'joy'; c.emoT = 1.2;
    BB.impulse(c, Math.random() * 6, 0.35);
    G.audio.play('gain', { kind });
    G.emit('compGain', { comp: c, kind });
    G.addVivid(0.006);
    G.outcome('gain:' + kind);
    return true;
  };
  // give an item to the first companion able to take it
  BB.giveToComps = function (kind, x, y) {
    for (const c of BB.comps) {
      if (c.contents.length < 2 && c.contents.indexOf(kind) < 0) {
        if (BB.compAccept(c, kind)) { G.fx.trail(x, y, c, kind); return true; }
      }
    }
    return false;
  };
  BB.updateComps = function (dt) {
    const B = G.bub;
    const list = BB.comps;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      c.age += dt;
      const lead = i === 0 ? B : list[i - 1];
      const w = G.windAt(c.x, c.y);
      c.vx += (w.x * 0.8 - c.vx) * 1.4 * dt;
      c.vy += (w.y * 0.8 - c.vy) * 1.4 * dt + Math.sin(G.t * 1.3 + c.seed) * 8 * dt;
      // autonomous little wiggles (仲間が勝手に揺れる)
      c.vx += Math.sin(G.t * 0.9 + c.seed * 3) * 6 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      const L = (lead === B ? B.r : lead.r) + c.r + 8;
      const dx = c.x - lead.x, dy = c.y - lead.y, d = Math.hypot(dx, dy) || 1;
      if (d > L) {
        const k = Math.min(1, dt * 10);
        const pull = (d - L) * k;
        c.x -= dx / d * pull; c.y -= dy / d * pull;
        c.vx -= dx / d * pull * 2; c.vy -= dy / d * pull * 2;
      } else if (d < L * 0.92) {
        const push = (L * 0.92 - d) * Math.min(1, dt * 8);
        c.x += dx / d * push; c.y += dy / d * push;
      }
      // keep slight hang below the leader
      c.vy += 5 * dt;
      for (let j = 0; j < list.length; j++) {
        if (j === i) continue;
        const o = list[j];
        const ex = c.x - o.x, ey = c.y - o.y, ed = Math.hypot(ex, ey) || 1, md = c.r + o.r + 2;
        if (ed < md) { c.x += ex / ed * (md - ed) * 0.3; c.y += ey / ed * (md - ed) * 0.3; }
      }
      c.y = U.clamp(c.y, 30, 975); c.x = U.clamp(c.x, 10, G.W - 10);
      const ang = Math.atan2(c.vy, c.vx), e = Math.min(0.08, Math.hypot(c.vx, c.vy) / 600 * 0.08);
      stepWob(c, dt, 90, 3.0, [e * Math.cos(2 * ang), e * Math.sin(2 * ang), 0, 0, 0, 0]);
      // water slosh
      const accx = (w.x - c.vx);
      c.sloshV += (-30 * c.slosh - 2 * c.sloshV - accx * 0.004) * dt;
      c.slosh = U.clamp(c.slosh + c.sloshV * dt, -0.6, 0.6);
      if (c.emoT > 0) { c.emoT -= dt; if (c.emoT <= 0) c.emo = 'calm'; }
      c.blinkT -= dt; if (c.blinkT < -0.14) c.blinkT = U.rand(2, 5);
      // collect things on the way
      BB.compCollect(c);
    }
    for (const h of BB.held) {
      const p = G.input.pointers[h.pid];
      if (p) { h.vx = (p.x - h.x) / Math.max(dt, 0.001) * 0.3; h.vy = (p.y - h.y) / Math.max(dt, 0.001) * 0.3; h.x = U.damp(h.x, p.x, 18, dt); h.y = U.damp(h.y, p.y, 18, dt); if (Math.random() < dt * 14) G.fx.micro(h.x + U.rand(-h.r, h.r) * 0.6, h.y + U.rand(-h.r, h.r) * 0.6, -h.vx * 0.05, -h.vy * 0.05); }
      stepWob(h, dt, 90, 3.0);
      if (h.emoT > 0) h.emoT -= dt;
    }
  };
  BB.compCollect = function (c) {
    if (c.contents.length >= 2) return;
    for (const d of BB.drops) {
      if (!d.dead && U.dist(d.x, d.y, c.x, c.y) < c.r + d.r) {
        if (BB.compAccept(c, 'water')) { d.dead = true; return; }
      }
    }
    const items = G.world.items;
    for (const it of items) {
      if (it.dead || !it.kind) continue;
      if (U.dist(it.x, it.y, c.x, c.y) < c.r + (it.r || 10)) {
        if (BB.compAccept(c, it.kind)) { it.dead = true; G.fx.spark(it.x, it.y, [1, 1, 0.9]); return; }
      }
    }
    // brushing through a cushion cloud gives fluff
    if (c.contents.indexOf('fluff') < 0 && (c.fluffCD || 0) < G.t) {
      for (const cl of G.sky.clouds) {
        if (cl.kind === 'bank' || cl.face) continue;
        if (cl.contains(c.x, c.y, -c.r * 0.3)) {
          c.fluffCD = G.t + 6;
          if (BB.compAccept(c, 'fluff')) { cl.poke(c.x, c.y, c.vx * 0.5, c.vy * 0.5, 40); return; }
        }
      }
    }
    // passing near a lit window gives light
    if (c.y > 780 && c.contents.indexOf('light') < 0) {
      for (const w of G.town.windows) {
        if (w.lit > 0.6 && Math.abs(w.x - c.x) < c.r && Math.abs(w.y - c.y) < c.r) {
          if (BB.compAccept(c, 'light')) { G.fx.trail(w.x, w.y, c, 'light'); return; }
        }
      }
    }
  };
  BB.compAt = function (x, y, pad) {
    let best = null, bd = 1e9;
    for (const c of BB.comps) {
      const d = U.dist(x, y, c.x, c.y);
      if (d < c.r + (pad || 0) && d < bd) { bd = d; best = c; }
    }
    return best;
  };
  BB.releaseComp = function (c, how) {
    const i = BB.comps.indexOf(c);
    if (i >= 0) BB.comps.splice(i, 1);
    const j = BB.held.indexOf(c);
    if (j >= 0) BB.held.splice(j, 1);
    // the line visibly gets shorter: nobody new joins for a while
    if (how === 'tap' || how === 'drop') BB.joinBlockT = G.t + 7;
    G.world.popComp(c, how);
  };
  BB.holdComp = function (c, pid) {
    const i = BB.comps.indexOf(c);
    if (i >= 0) BB.comps.splice(i, 1);
    c.pid = pid; c.emo = 'surprise'; c.emoT = 0.6;
    BB.held.push(c);
    G.audio.play('boing', { v: 0.2, p: 1.8 });
  };
  BB.dropHeld = function (pid) {
    for (const c of BB.held.slice()) {
      if (c.pid !== pid) continue;
      const B = G.bub;
      if (U.dist(c.x, c.y, B.x, B.y) < B.r + c.r || c.y < 760) {
        BB.held.splice(BB.held.indexOf(c), 1);
        BB.comps.unshift(c);
        c.emo = 'joy'; c.emoT = 1.4;
        G.audio.play('chime', { i: 3 });
        for (let k = 0; k < 8; k++) G.fx.micro(c.x + U.rand(-c.r, c.r), c.y + U.rand(-c.r, c.r), U.rand(-20, 20), U.rand(-30, 0));
        G.outcome('drag:friendBack');
      } else {
        BB.releaseComp(c, 'drop');
      }
    }
  };

  /* ================= free bubbles ================= */
  BB.addFree = function (x, y, vx, vy, r, contents) {
    if (BB.frees.length > 36) { const o = BB.frees.find((f) => !f.dead); if (o) BB.popFree(o); }
    const f = Object.assign({ x, y, vx: vx || 0, vy: vy || -20, r: r || U.rand(18, 28), age: 0, life: U.rand(70, 110), seed: Math.random() * 9, contents: contents || [], dead: false }, mkWob());
    BB.impulse(f, Math.random() * 6, 0.5);
    BB.frees.push(f);
    return f;
  };
  BB.popFree = function (f, how, depth) {
    if (f.dead) return;
    f.dead = true;
    if (how === 'tap') {
      G.world.lastTapBurst = G.t;
      // a burst in a crowd sets off its neighbours, one after another
      const d = depth || 0;
      if (d < 3) {
        const near = BB.frees.filter((o) => !o.dead && !o.chain && U.dist(o.x, o.y, f.x, f.y) < f.r + o.r + 70).slice(0, 6);
        near.forEach((o, i) => { o.chain = true; setTimeout(() => { if (!o.dead) { BB.popFree(o, 'tap', d + 1); G.outcome('free:chain'); } }, 110 + i * 70); });
        if (d === 0 && near.length >= 2) G.world.clusterMist(f.x, f.y, 70 + near.length * 12);
      }
    }
    BB.burst(f, { tap: how === 'tap', chain: (depth || 0) > 0 });
    G.audio.play('pop', { v: how === 'tap' ? 0.7 : 0.4, p: 1.1 + 18 / Math.max(10, f.r) * 0.25 });
    if (how === 'tap') { G.outcome('free:burst'); G.emit('freeBurst', f); G.world.onBurst(f.x, f.y, f.r, 'free'); }
    if (f.contents && f.contents.length) G.world.popComp({ x: f.x, y: f.y, r: f.r, vx: f.vx, vy: f.vy, contents: f.contents }, 'free');
  };
  BB.updateFrees = function (dt) {
    for (const f of BB.frees) {
      if (f.dead) continue;
      f.age += dt;
      const w = G.windAt(f.x, f.y);
      f.vx += (w.x * 0.9 - f.vx) * 0.9 * dt;
      f.vy += ((w.y - 14) - f.vy) * 0.9 * dt + Math.sin(G.t * 1.1 + f.seed) * 6 * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y < 20) f.vy += 30 * dt;
      if (f.x < -40) f.x = G.W + 30; if (f.x > G.W + 40) f.x = -30;
      stepWob(f, dt, 110, 3.0);
      if (f.age > f.life) BB.popFree(f);
      // herded by a finger, or pulled along behind the big bubble being dragged
      if (f.herdPid != null) {
        const pt = G.input.pointers[f.herdPid];
        if (pt) {
          const tx = pt.x + f.hox, ty = pt.y + f.hoy;
          f.vx += ((tx - f.x) * 7 - f.vx * 2.6) * dt; f.vy += ((ty - f.y) * 7 - f.vy * 2.6) * dt;
          if (Math.random() < dt * 5) G.fx.micro(f.x + U.rand(-f.r, f.r) * 0.5, f.y + f.r * 0.6, -f.vx * 0.1, 10);
        } else f.herdPid = null;
      } else if ((f.followT || 0) > G.t) {
        const B = G.bub, dx = B.x - f.x, dy = B.y - f.y, L = Math.hypot(dx, dy) || 1;
        f.vx += (dx / L * 160 - f.vx) * 1.5 * dt; f.vy += (dy / L * 160 - f.vy) * 1.5 * dt;
      }
    }
    U.removeIf(BB.frees, (f) => f.dead);
  };
  BB.freeAt = function (x, y, pad) {
    let best = null, bd = 1e9;
    for (const f of BB.frees) {
      if (f.dead) continue;
      const d = U.dist(x, y, f.x, f.y);
      if (d < f.r + (pad || 0) && d - f.r < bd) { bd = d - f.r; best = f; }
    }
    return best;
  };

  /* ================= bursting (はじける) ================= */
  BB.bursts = [];
  BB.burst = function (o, opt) {
    opt = opt || {};
    const a = Math.random() * Math.PI * 2;
    BB.bursts.push({ x: o.x, y: o.y, r: o.r, wob: o.wob ? o.wob.slice() : [0, 0, 0, 0, 0, 0], seed: o.seed || 0, t: 0, pop: [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.02],
      water: o.contents && o.contents.indexOf('water') >= 0, glow: o.contents && o.contents.indexOf('light') >= 0 });
    G.world.burstFX(o.x, o.y, o.r, { tap: opt.tap, chain: opt.chain });
  };
  BB.updateBursts = function (dt) {
    for (const b of BB.bursts) { b.t += dt; b.pop[2] = Math.min(2.4, 0.02 + b.t * 8); }
    U.removeIf(BB.bursts, (b) => b.t > 0.3);
  };

  /* ================= water drops (雫) ================= */
  BB.addDrop = function (x, y, vx, vy, mode, r) {
    if (BB.drops.length > 30) BB.drops.shift();
    const d = { x, y, vx: vx || 0, vy: vy || 0, r: r || 13, mode: mode || 'fall', age: 0, dead: false, seed: Math.random() * 6 };
    BB.drops.push(d);
    return d;
  };
  BB.updateDrops = function (dt) {
    for (const d of BB.drops) {
      if (d.dead) continue;
      d.age += dt;
      const w = G.windAt(d.x, d.y);
      if (d.mode === 'fall') {
        d.vy = U.damp(d.vy, 46, 0.8, dt);
        d.vx = U.damp(d.vx, w.x * 0.4, 0.8, dt);
      } else if (d.mode === 'rise') {
        d.vy = U.damp(d.vy, d.y > 260 ? -38 : 0, 0.6, dt);
        d.vx = U.damp(d.vx, w.x * 0.5 + Math.sin(G.t + d.seed) * 10, 0.6, dt);
        if (d.y < 280 && d.age > 4) d.mode = 'float';
      } else if (d.mode === 'float') {
        d.vy = U.damp(d.vy, Math.sin(G.t * 0.8 + d.seed) * 8, 0.6, dt);
        d.vx = U.damp(d.vx, w.x * 0.5, 0.5, dt);
        if (d.age > 50) d.mode = 'fall';
      } else if (d.mode === 'home') {
        const B = G.bub;
        const dx = B.x - d.x, dy = B.y - d.y, L = Math.hypot(dx, dy) || 1;
        d.vx = U.damp(d.vx, dx / L * 160, 2, dt); d.vy = U.damp(d.vy, dy / L * 160, 2, dt);
        if (d.age > 6) d.mode = 'fall';
      }
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.x < -30) d.x = G.W + 20; if (d.x > G.W + 30) d.x = -20;
      if (d.mode === 'fall' && d.y > (d.landY || 0)) {
        if (!d.landY) d.landY = G.world.landYFor(d.x, d.y);
        if (d.y >= d.landY) { d.dead = true; G.world.landWater(d.x, d.landY, 0.6, d); }
      }
    }
    U.removeIf(BB.drops, (d) => d.dead);
  };
  BB.dropAt = function (x, y, pad) {
    for (const d of BB.drops) if (!d.dead && U.dist(x, y, d.x, d.y) < d.r + (pad || 0)) return d;
    return null;
  };

  /* ================= berries (泡の実) on cloud vines ================= */
  BB.growVine = function (c) {
    if (c.vine) return c.vine;
    const n = U.randi(4, 6);
    const berries = [];
    for (let i = 0; i < n; i++) {
      berries.push({ ox: (i - (n - 1) / 2) * 15 + U.rand(-4, 4), len: U.rand(34, 70) + (i % 2) * 14, r: U.rand(11, 15), grow: 0, rate: U.rand(0.08, 0.14), ph: Math.random() * 6, sway: 0, swayV: 0 });
    }
    c.vine = { ox: U.rand(-c.w * 0.18, c.w * 0.18), berries, grow: 0 };
    G.emit('vine', c);
    return c.vine;
  };
  BB.berryPos = function (c, b) {
    const ax = c.x + c.vine.ox * c.grow, ay = c.y + 6;
    const sw = Math.sin(G.t * 1.1 + b.ph) * 0.12 + b.sway + G.wind.x * 0.002;
    const L = b.len * Math.min(1, c.vine.grow);
    return { x: ax + b.ox * 0.6 + Math.sin(sw) * L, y: ay + Math.cos(sw) * L, r: b.r * U.smooth(0, 1, b.grow), ax: ax + b.ox * 0.3, ay };
  };
  BB.updateBerries = function (dt) {
    for (const c of G.sky.clouds) {
      if (!c.vine) continue;
      c.vine.grow = Math.min(1, c.vine.grow + dt * 0.4);
      for (const b of c.vine.berries) {
        if (c.vine.grow >= 1) b.grow = Math.min(1, b.grow + dt * b.rate);
        b.swayV += (-4 * b.sway - 1.2 * b.swayV) * dt;
        b.sway += b.swayV * dt;
      }
    }
  };
  BB.pickBerry = function (c, b, byBubble) {
    const p = BB.berryPos(c, b);
    b.grow = 0; b.rate = U.rand(0.05, 0.1);
    b.swayV += 3;
    if (byBubble) {
      const comp = BB.newComp(p.x, p.y, []);
      comp.r = U.rand(24, 31);
      BB.addComp(comp);
      G.outcome('berry:bubble');
    } else {
      BB.burst({ x: p.x, y: p.y, r: Math.max(16, p.r * 1.3), seed: b.ph }, { tap: true });
      G.audio.play('pop', { v: 0.7, p: 1.5 });
      G.outcome('berry:tap');
      G.world.onBurst(p.x, p.y, p.r, 'berry');
    }
    G.audio.play('pop', { v: 0.25, p: 1.8 });
    for (let i = 0; i < 5; i++) G.fx.spark(p.x, p.y, [1, 0.85, 1]);
  };
  BB.berryAt = function (x, y, pad) {
    for (const c of G.sky.clouds) {
      if (!c.vine) continue;
      for (const b of c.vine.berries) {
        if (b.grow < 0.5) continue;
        const p = BB.berryPos(c, b);
        if (U.dist(x, y, p.x, p.y) < p.r + (pad || 0)) return { c, b };
      }
    }
    return null;
  };

  /* ================= drawing ================= */
  const GLOWC = [1.0, 0.78, 0.42];
  function bubParams(o, extra) {
    return Object.assign({ x: o.x, y: o.y, r: o.r, wob: o.wob, thick: 0.8, irid: 0.8, alpha: 1, seed: o.seed || 0, vort: null, pop: null, water: null, glow: null }, extra);
  }
  BB.drawContents = function () {
    const R = G.R, t = G.t;
    const all = BB.comps.concat(BB.held);
    for (const c of all) {
      for (let k = 0; k < c.contents.length; k++) {
        const kind = c.contents[k];
        const off = c.contents.length > 1 ? (k === 0 ? -0.25 : 0.25) * c.r : 0;
        const x = c.x + off, y = c.y;
        if (kind === 'seed') R.spr('seed', x, y - c.r * 0.1, c.r * 1.0, c.r * 1.0, Math.sin(t * 1.3 + c.seed) * 0.4, 1, 1, 1, 0.95);
        else if (kind === 'petal') for (let i = 0; i < 3; i++) { const a = t * 1.2 + i * 2.1 + c.seed; R.spr('petal', x + Math.cos(a) * c.r * 0.35, y + Math.sin(a) * c.r * 0.3, c.r * 0.4, c.r * 0.4, a * 2, 1, 1, 1, 0.95); }
        else if (kind === 'star') { R.spr('glow', x, y, c.r * 2.2, c.r * 2.2, 0, 1, 0.95, 0.7, 0.5, 1); R.spr('star5', x, y, c.r * 1.0, c.r * 1.0, Math.sin(t * 2 + c.seed) * 0.3, 1, 1, 1, 1); }
        else if (kind === 'fluff') R.spr('fluff', x, y, c.r * 1.2, c.r * 1.0, Math.sin(t + c.seed) * 0.2, 1, 0.98, 1, 0.9);
        else if (kind === 'light') { const a = t * 2 + c.seed; R.spr('firefly', x + Math.cos(a) * c.r * 0.3, y + Math.sin(a * 1.3) * c.r * 0.25, c.r * 1.2, c.r * 1.2, 0, 1, 1, 1, 0.95, 1); }
      }
    }
    // water drops
    for (const d of BB.drops) {
      const s = d.r * 2.2 * (1 + 0.06 * Math.sin(t * 5 + d.seed));
      R.spr('glow', d.x, d.y, s * 2.2, s * 2.2, 0, 0.75, 0.88, 1, 0.25, 1);
      R.spr('drop', d.x, d.y, s * 0.85, s, Math.atan2(d.vx, -d.vy || -1) * 0.25, 1, 1, 1, 1);
    }
    R.flushSprites();
  };
  BB.drawFilms = function () {
    const R = G.R, B = G.bub;
    R.beginBubbles();
    // berries
    for (const c of G.sky.clouds) {
      if (!c.vine) continue;
      for (const b of c.vine.berries) {
        if (b.grow < 0.05) continue;
        const p = BB.berryPos(c, b);
        R.drawBubble(bubParams({ x: p.x, y: p.y, r: p.r, wob: [0, 0, 0, 0, 0, 0], seed: b.ph }, { thick: 0.55, irid: 1.4 * b.grow, glow: [1, 0.7, 0.9, 0.08 + 0.12 * (b.grow >= 1 ? 1 : 0)] }));
      }
    }
    for (const f of BB.frees) R.drawBubble(bubParams(f, { thick: 0.7, irid: 1.0, alpha: Math.min(1, f.age * 3) }));
    for (const b of BB.bursts) R.drawBubble(bubParams(b, { thick: 0.7, irid: 1.2, pop: b.pop, alpha: 1 - b.t * 2.5, water: b.water ? [0.12, 0, 1, 1] : null, glow: b.glow ? [GLOWC[0], GLOWC[1], GLOWC[2], 0.5] : null }));
    const all = BB.comps.concat(BB.held);
    for (const c of all) {
      const hasW = c.contents.indexOf('water') >= 0, hasL = c.contents.indexOf('light') >= 0;
      R.drawBubble(bubParams(c, {
        thick: 0.75, irid: 1.0,
        water: hasW ? [0.12, c.slosh, 1, 1] : null,
        glow: hasL ? [GLOWC[0], GLOWC[1], GLOWC[2], 0.45 + 0.15 * Math.sin(G.t * 3 + c.seed)] : null,
      }));
    }
  };
  // decorations earned only by bursting small bubbles (they never come with time)
  BB.drawDecor = function () {
    const R = G.R, B = G.bub, t = G.t, d = B.decor;
    if (B.state === 'pop' || !d.some((v) => v > 0.01)) return;
    const k = B.r / 260;
    const tn = B.tint || [1, 1, 1, 0];
    if (d[5] > 0.01) R.spr('glow', B.x, B.y, B.r * 2.9, B.r * 2.9, 0, U.lerp(1, tn[0], 0.6), U.lerp(1, tn[1], 0.6), U.lerp(1, tn[2], 0.6), 0.07 * d[5] * (0.8 + 0.2 * Math.sin(t * 1.5)), 1);
    if (d[1] > 0.01) {
      // star motifs drifting slowly inside the film
      for (let i = 0; i < 7; i++) {
        const a = t * 0.09 * (i % 2 ? 1 : -1) + i * 0.9, rr = B.r * (0.3 + 0.09 * (i % 4));
        const tw = 0.6 + 0.4 * Math.sin(t * 2 + i * 1.7);
        R.spr('star5', B.x + Math.cos(a) * rr, B.y + Math.sin(a) * rr * 0.9, 34 * k, 34 * k, t * 0.4 + i, 1, 0.92, 0.6, 0.75 * d[1] * tw, 0.25);
      }
    }
    if (d[3] > 0.01) {
      // little hearts and petals swirling the other way
      for (let i = 0; i < 6; i++) {
        const a = -t * 0.07 + i * 1.05, rr = B.r * (0.5 + 0.06 * (i % 3));
        R.spr(i % 2 ? 'heart' : 'petal', B.x + Math.cos(a) * rr, B.y + Math.sin(a) * rr * 0.85, 26 * k, 26 * k, a + Math.PI / 2, 1, 1, 1, 0.75 * d[3], 0.15);
      }
    }
    if (d[0] > 0.01) {
      // a necklace of tiny pearl bubbles hugging the rim
      const n = 20, rot = t * 0.06;
      for (let i = 0; i < n; i++) {
        if (i / n > d[0]) break;
        const a = rot + i / n * Math.PI * 2, rr = B.r * BB.defAt(B, a) * 0.995;
        const s = (14 + 4 * (i % 2)) * k;
        const x = B.x + Math.cos(a) * rr, y = B.y + Math.sin(a) * rr;
        R.spr('berry', x, y, s * 2, s * 2, 0, 1, 1, 1, Math.min(1, d[0] * 1.2));
        if ((i + Math.floor(t * 2)) % 5 === 0) R.spr('spark', x - s * 0.3, y - s * 0.3, s * 1.2, s * 1.2, 0, 1, 1, 1, 0.8 * d[0], 1);
      }
    }
    if (d[4] > 0.01) {
      // a little tiara on top
      const a = -Math.PI / 2, rr = B.r * BB.defAt(B, a);
      const bob = Math.sin(t * 2) * 2;
      R.spr('glow', B.x, B.y - rr - 10 * k + bob, 120 * k, 80 * k, 0, 1, 0.9, 0.6, 0.3 * d[4], 1);
      R.spr('crown', B.x, B.y - rr - 12 * k + bob - (1 - d[4]) * 30, 70 * k, 70 * k, Math.sin(t * 1.3) * 0.05 + B.wob[0] * 0.5, 1, 1, 1, d[4]);
      if (Math.sin(t * 3) > 0.8) R.spr('spark', B.x + 20 * k, B.y - rr - 20 * k, 26 * k, 26 * k, 0, 1, 1, 0.9, d[4], 1);
    }
    R.flushSprites();
  };
  BB.drawMain = function () {
    const R = G.R, B = G.bub;
    // rider beneath the film
    const rc = G.chars.riderCanvas;
    if (rc) {
      const rp = G.chars.riderPos();
      R.drawCanvasTex(rc, R.riderTex, rp.x, rp.y, rp.size, rp.size, 1);
    }
    R.beginBubbles();
    const irid = U.clamp(0.72 + 0.25 * G.vivid + 0.35 * (1 - Math.min(1, B.thick)), 0, 1.15);
    R.drawBubble(bubParams(B, {
      thick: 0.3 + 0.7 * Math.min(1.3, Math.max(0.02, B.thick)), irid: Math.min(1.35, irid + Math.min(B.stage || 0, 6) * 0.04), vort: B.vort, dye: B.dye, tint: B.tint, stage: B.stageF || 0, band: B.decor[2], pop: B.state === 'pop' ? B.pop : null,
    }));
    BB.drawDecor();
    // hanging drip at the bottom
    if (B.state === 'ok' && B.drip > 0.08) {
      const by = B.y + B.r * BB.defAt(B, Math.PI / 2);
      const s = 8 + B.drip * 16;
      R.spr('drop', B.x + Math.sin(G.t * 1.3) * 2, by + s * 0.38, s * 0.85, s, 0, 1, 1, 1, 0.9);
      R.flushSprites();
    }
  };
})();
