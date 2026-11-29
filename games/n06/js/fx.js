'use strict';
/* 粒子：切った雲のかけら、雨・雪・花びら・ひかり・あわ、霧、しずく */
(function () {
  const FX = (window.FX = {});
  const TAU = U.TAU; const HZ = 690;
  const clumps = (FX.clumps = []), parts = (FX.parts = []), mists = (FX.mists = []), wisps = (FX.wisps = []), sparks = (FX.sparks = []), splashes = (FX.splashes = []), tears = (FX.tears = []), birds = (FX.birds = []), puffs = (FX.puffs = []);
  FX.lumps = L.lumps.map((l, i) => ({ x: l.x, y: l.y, load: 0.3, grow: 0, ph: i * 2, wob: 0 }));
  function groundY(fromY) {
    if (fromY > HZ + 10) return Math.min(1076, fromY + 20 + Math.random() * Math.max(10, 1076 - fromY - 20));
    return HZ + 14 + Math.pow(Math.random(), 0.75) * 370;
  }
  FX.groundY = groundY;
  let bubbleN = 0;
  FX.spawn = function (k, x, y, o = {}) {
    if (parts.length > 900) return;
    if (k === 'bubble') { if (bubbleN > 36) return; bubbleN++; }
    const gy = o.gy ?? groundY(y); const dep = Town.ds(gy);
    const p = { k, x, y, vx: o.vx ?? U.rand(-10, 10), vy: o.vy ?? (k === 'bubble' ? -20 : 20), gy, s: dep * (o.s ?? 1), rot: Math.random() * TAU, vr: U.rand(-1.5, 1.5), hue: o.hue ?? 0, ph: Math.random() * 10, life: o.life ?? 1, v: (Math.random() * 3) | 0 };
    parts.push(p); return p;
  };
  FX.flakeAt = (x, y, gy) => FX.spawn('snow', x, y, { gy });
  FX.petalAt = (x, y, gy) => FX.spawn('petal', x, y, { gy });
  // 雲のかけら
  FX.clumpFrom = function (cut, cl, kind, hue) {
    const ps = []; let cx = 0, cy = 0, n = 0;
    cut.pos.forEach((q, i) => { if (!q) return; cx += q.x; cy += q.y; n++; });
    if (!n) return null; cx /= n; cy /= n; let mass = 0;
    cut.pos.forEach((q, i) => { if (!q) return; const p = cut.removed[i]; ps.push({ dx: q.x - cx, dy: q.y - cy, r: q.r, c: p.c, h: p.h, d: p.d, k: (cut.tf.id + i) % 3 }); mass += q.r * q.r; });
    const a = cut.tf.dir + U.rand(-0.4, 0.4);
    const c = { ps, x: cx, y: cy, drift: cut.tf.side * U.rand(10, 70) + U.rand(-30, 30), vx: Math.cos(a) * U.rand(50, 120) + cut.tf.side * U.rand(20, 90), vy: Math.sin(a) * U.rand(40, 90) - 40, rot: 0, vr: U.rand(-1.2, 1.2), mass, mass0: mass, kind, hue, key: cl.key, foam: cut.tf.foam, held: false, age: 0, acc: 0, sc: 1 };
    clumps.push(c);
    for (let i = 0; i < 3; i++) wisps.push({ x: cx + U.rand(-10, 10), y: cy + U.rand(-10, 10), vx: U.rand(-30, 30), vy: U.rand(-40, -10), rot: Math.random() * 3, vr: U.rand(-2, 2), life: 1, s: U.rand(0.5, 0.9) });
    return c;
  };
  FX.hitClump = function (x, y) { for (let i = clumps.length - 1; i >= 0; i--) { const c = clumps[i]; const R = Math.sqrt(c.mass) * 0.9 * c.sc + 22; if (Math.hypot(c.x - x, c.y - y) < R) return c; } return null; };
  function emit(c, n) {
    for (let i = 0; i < n; i++) {
      const R = Math.sqrt(c.mass) * 0.6 * c.sc; const x = c.x + U.rand(-R, R), y = c.y + R * 0.4;
      const k = c.kind === 'color' ? 'color' : c.kind; if (k === 'bubble' && Math.random() < 0.6) continue;
      const p = FX.spawn(k, x, y, { hue: c.kind === 'color' ? (c.hue + U.rand(-25, 25) + 360) % 360 : 0, vx: c.vx * 0.3 + U.rand(-8, 8), vy: k === 'bubble' ? U.rand(-30, -10) : U.rand(10, 40), s: k === 'bubble' ? U.rand(0.7, 1.5) : 1 });
      if (p && c.held) p.gy = groundY(Math.max(y, HZ - 40));
    }
  }
  FX.emit = emit;

  // 霧（虹のスプレー）
  FX.mistAt = function (x, y, vx, vy, hue) { if (mists.length > 120) return; mists.push({ x, y, vx, vy, hue, r: 8, life: 1, hi: Town.hueIndex(hue) }); };
  FX.sparkle = function (x, y, n = 3, col = '255,255,255') { for (let i = 0; i < n; i++) if (sparks.length < 220) sparks.push({ x: x + U.rand(-8, 8), y: y + U.rand(-8, 8), vx: U.rand(-20, 20), vy: U.rand(-40, -5), life: 1, s: U.rand(0.25, 0.5), col }); };
  FX.splash = function (x, y, s, hue) { if (splashes.length > 160) return; for (let i = 0; i < 3; i++) splashes.push({ x, y, vx: U.rand(-30, 30) * s, vy: U.rand(-70, -30) * s, life: 1, s, hue }); };
  FX.blow = function (x, y) { for (let i = 0; i < 5; i++) puffs.push({ x: x + U.rand(-6, 6), y, vx: U.rand(-15, 15), vy: U.rand(-90, -50), r: U.rand(6, 12), life: 1 }); };
  FX.zzz = function (x, y) { puffs.push({ x, y, vx: U.rand(5, 15), vy: -22, r: 6, life: 1.3, ring: true }); };
  FX.tear = function (cl, side) { if (tears.length < 12) tears.push({ cl, side, t: 0 }); };
  FX.birdTakeoff = function (x, y) { birds.push({ x, y, vx: U.rand(-60, 60) || 30, vy: -60, flap: 0, life: 8, s: U.rand(0.5, 0.7), mode: 'fly', hue: U.pick([200, 30, 0]) }); A.chirp(); };
  FX.flock = function (dir, landOn) {
    const y0 = U.rand(170, 320), x0 = dir > 0 ? -60 : 1500;
    for (let i = 0; i < 5; i++) birds.push({ x: x0 - dir * i * 40 + U.rand(-20, 20), y: y0 + U.rand(-30, 30) + i * 8, vx: dir * U.rand(70, 90), vy: U.rand(-5, 5), flap: Math.random() * 6, life: 40, s: U.rand(0.7, 0.95), mode: 'fly', land: landOn && i < 2 ? landOn[i] : null, hue: U.pick([200, 30, 0, 200]) });
  };

  FX.update = function (dt, t) {
    const wind = W.wind * 40 + W.gust;
    // かけら
    for (let i = clumps.length - 1; i >= 0; i--) {
      const c = clumps[i]; c.age += dt;
      if (!c.held) { const below = c.y > 600; c.vy += ((below ? 26 : 95) - c.vy) * dt * 1.3; c.vx += ((below ? wind + (c.drift || 0) : c.vx) - c.vx) * dt * 0.5; c.x += c.vx * dt; c.y += c.vy * dt + Math.sin(t * 2 + c.age) * 6 * dt; c.rot += c.vr * dt; c.vr *= 0.995; }
      const precip = c.held || c.age > 4 || c.y > 590;
      if (precip) {
        const rate = c.held ? 14 : 10 + Math.sqrt(c.mass) * 0.12; c.acc += rate * dt;
        while (c.acc > 1) { c.acc -= 1; emit(c, 1); c.mass -= c.mass0 * (c.held ? 0.014 : 0.05) + (c.held ? 3 : 10); }
        c.sc = Math.max(0.15, Math.sqrt(Math.max(0, c.mass) / c.mass0));
      }
      if (c.mass <= c.mass0 * 0.06 || c.y > 1150 || c.x < -250 || c.x > 1700) {
        for (let k = 0; k < 2; k++) wisps.push({ x: c.x, y: c.y, vx: U.rand(-20, 20), vy: U.rand(-20, 0), rot: Math.random() * 3, vr: U.rand(-2, 2), life: 0.8, s: 0.5 });
        if (c.held) FX.onHeldGone && FX.onHeldGone(c);
        clumps.splice(i, 1);
      }
    }
    // 降るもの
    let rainN = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.ph += dt;
      if (p.k === 'rain' || p.k === 'color') { rainN++; p.vy = Math.min(380, p.vy + 700 * dt); p.vx += (wind - p.vx) * dt * 0.8; }
      else if (p.k === 'snow') { p.vy += (62 - p.vy) * dt * 2; p.vx += (wind * 1.4 + Math.sin(p.ph * 1.7) * 28 - p.vx) * dt * 1.5; p.rot += p.vr * dt; }
      else if (p.k === 'petal') { p.vy += (48 - p.vy) * dt * 2; p.vx += (wind * 1.6 + Math.sin(p.ph * 2.3) * 40 - p.vx) * dt * 2; p.rot += p.vr * dt * 2; }
      else if (p.k === 'spark') { p.vy += (55 - p.vy) * dt * 2; p.vx += (wind + Math.sin(p.ph * 3) * 20 - p.vx) * dt; }
      else if (p.k === 'bubble') { p.vy += (-34 - p.vy) * dt; p.vx += (wind + Math.sin(p.ph * 1.6) * 24 - p.vx) * dt; p.life -= dt * 0.11; if (p.life <= 0 || p.y < -30) { FX.pop(p, false); parts.splice(i, 1); bubbleN--; } continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y >= p.gy) {
        if (p.k === 'rain') Town.landRain(p.x, p.gy); else if (p.k === 'snow') Town.landSnow(p.x, p.gy, 1); else if (p.k === 'color') Town.landColor(p.x, p.gy, p.hue); else if (p.k === 'petal') Town.landPetal(p.x, p.gy); else if (p.k === 'spark') Town.landSpark(p.x, p.gy);
        if ((p.k === 'rain' || p.k === 'color') && Math.random() < 0.18) A.drip(p.gy); else if (p.k === 'snow' && Math.random() < 0.04) A.snowTink();
        parts.splice(i, 1);
      }
    }
    A.rainBed(rainN);
    // 霧
    const cl = Customer.cur;
    for (let i = mists.length - 1; i >= 0; i--) {
      const m = mists[i]; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - dt * 1.6; m.vy *= 1 - dt * 1.6; m.vy -= 6 * dt; m.r += dt * 26; m.life -= dt * 0.55;
      if (cl && cl.state === 'seated' && m.life > 0.4) { const n = cl.mist(m.x, m.y, m.r * 0.7, m.hue); if (n) { m.life -= 0.02; cl.styleCount += 0.02; } }
      if (Math.abs(m.x - Barber.x) < 80 && Math.abs(m.y - (Barber.y + 18)) < 50) { Barber.fog = Math.min(1, Barber.fog + dt * 0.8); Barber.fogHue = m.hue; }
      if (m.life <= 0) { W.rainbow = Math.min(1, W.rainbow + 0.0015); mists.splice(i, 1); }
    }
    for (let i = wisps.length - 1; i >= 0; i--) { const w = wisps[i]; w.x += w.vx * dt; w.y += w.vy * dt; w.vy += 10 * dt; w.rot += w.vr * dt; w.life -= dt * 0.5; if (w.life <= 0) wisps.splice(i, 1); }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 20 * dt; s.life -= dt * 0.9; if (s.life <= 0) sparks.splice(i, 1); }
    for (let i = splashes.length - 1; i >= 0; i--) { const s = splashes[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; s.life -= dt * 3; if (s.life <= 0) splashes.splice(i, 1); }
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.98; p.vy *= 0.985; p.r += dt * (p.ring ? 4 : 10); p.life -= dt * (p.ring ? 0.45 : 0.9); if (p.life <= 0) puffs.splice(i, 1); }
    // 涙：ほおを伝って落ちる
    for (let i = tears.length - 1; i >= 0; i--) {
      const tr = tears[i]; tr.t += dt * 0.55; const c = tr.cl;
      if (c.state !== 'seated' || tr.t >= 1) { if (tr.t >= 1) { const p = tearPos(tr); FX.spawn('rain', p[0], p[1], { vy: 40, s: 0.9 }); } tears.splice(i, 1); }
    }
    // 雲の下のしずく（たまってから落ちる）
    for (const l of FX.lumps) {
      l.load = Math.min(1, l.load + dt * (0.015 + W.rainRecent * 0.06));
      l.grow += dt * (0.12 + l.load * 0.5); l.wob += dt;
      if (l.grow >= 1) { l.grow = 0; l.load = Math.max(0, l.load - 0.05); const p = FX.spawn('rain', l.x + Math.sin(l.ph) * 30, l.y + 46, { vy: 30 }); l.ph += 2.1; A.drip(700, true); }
    }
    W.rainRecent = Math.max(0, W.rainRecent - dt * 0.12); W.snowRecent = Math.max(0, W.snowRecent - dt * 0.12);
    // 鳥
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i]; b.flap += dt * 14; b.life -= dt;
      if (b.land && b.mode === 'fly') { const h = b.land; const tx = h.x, ty = h.y - 58 * h.s; const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy); if (d < 220) { b.vx += (dx / d * 60 - b.vx) * dt * 2; b.vy += (dy / d * 60 - b.vy) * dt * 2; } if (d < 8) { h.birds = Math.min(3, h.birds + 1); A.chirp(); birds.splice(i, 1); continue; } }
      else { b.vy += (Math.sin(b.flap * 0.2) * 10 - b.vy) * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0 || b.x < -120 || b.x > 1580 || b.y < -80) birds.splice(i, 1);
    }
  };
  function tearPos(tr) { const c = tr.cl; const [hx, hy] = c.headPos(); const sc = c.s * c.T.scale; return [hx + tr.side * (40 + tr.t * 18) * sc, hy + (24 + tr.t * 70) * sc]; }
  FX.pop = function (p, tapped) { FX.sparkle(p.x, p.y, 4, '230,240,255'); for (let i = 0; i < 2; i++) FX.spawn('rain', p.x + U.rand(-6, 6), p.y, { vy: 20, s: 0.6 }); A.pop(); if (tapped) W.rainbow = Math.min(1, W.rainbow + 0.004); };
  FX.hitBubble = function (x, y) { for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if (p.k === 'bubble' && Math.hypot(p.x - x, p.y - y) < 18 * p.s + 8) { parts.splice(i, 1); bubbleN--; return p; } } return null; };

  // ---------- 描画 ----------
  FX.drawLumps = function (ctx, t) {
    for (const l of FX.lumps) {
      const k = l === FX.lumps[0] ? 0 : 1; const bob = Math.sin(t * 0.8 + k * 2) * 3;
      T.draw(ctx, SP.lump[k], l.x, l.y + bob, 1);
      if (l.load > 0.4) { ctx.globalAlpha = (l.load - 0.4) * 0.35; T.draw(ctx, SP.lump[k], l.x, l.y + bob + 2, 1); ctx.globalAlpha = 1; }
      const g = l.grow; const dx = l.x + Math.sin(l.ph) * 30, dy = l.y + 40 + bob;
      if (g > 0.05) T.draw2(ctx, SP.drop, dx, dy + g * 10, 0.4 + g * 0.35, 0.3 + g * 0.6, 0, Math.min(1, g * 2));
    }
  };
  FX.drawClumps = function (ctx, t) {
    for (const c of clumps) {
      const s = c.sc; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      const sp = SP.puff[c.key];
      for (const p of c.ps) {
        const sc = (p.r / 26) * s; const base = p.c ? SP.puff.fuwa[p.k] : sp[p.k];
        T.draw(ctx, base, p.dx * s, p.dy * s, sc);
        if (p.d > 0.03) T.draw(ctx, SP.dye[Town.hueIndex(p.h)][p.k], p.dx * s, p.dy * s, sc, 0, Math.min(1, p.d));
        if (c.foam > 0.05) T.draw(ctx, SP.foam[p.k % 2], p.dx * s, p.dy * s, sc * 0.9, 0, Math.min(1, c.foam));
      }
      ctx.restore();
      if (c.held) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(c.x, c.y, Math.sqrt(c.mass0) * 0.8 * s + 14 + Math.sin(t * 6) * 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    }
  };
  FX.drawParts = function (ctx, t) {
    for (const p of parts) {
      if (p.k === 'rain') T.draw2(ctx, SP.drop, p.x, p.y, p.s * 0.78, p.s * 0.85);
      else if (p.k === 'color') T.draw2(ctx, SP.dropHue[Town.hueIndex(p.hue)], p.x, p.y, p.s * 0.8, p.s * 0.85);
      else if (p.k === 'snow') T.draw(ctx, SP.flake[p.v], p.x, p.y, p.s * 0.72, p.rot);
      else if (p.k === 'petal') T.draw2(ctx, SP.petal[p.v % 2], p.x, p.y, p.s * 0.9, p.s * 0.9 * Math.abs(Math.cos(p.ph * 3)) + 0.2, p.rot);
      else if (p.k === 'spark') T.draw(ctx, SP.spark, p.x, p.y, p.s * (0.6 + Math.sin(p.ph * 8) * 0.15), p.ph);
      else if (p.k === 'bubble') T.draw(ctx, SP.bubble, p.x, p.y, p.s * 0.6 * (1 + Math.sin(p.ph * 5) * 0.04), 0, Math.min(1, p.life * 3));
    }
    for (const s of splashes) { ctx.fillStyle = s.hue != null ? U.rgba(U.hsl(s.hue, 60, 75), s.life) : `rgba(200,225,245,${s.life})`; ctx.beginPath(); ctx.arc(s.x, s.y, 1.6 * s.s + 0.4, 0, TAU); ctx.fill(); }
    for (const b of birds) FX.drawBird(ctx, b.x, b.y, b.s, b.flap, b.vx < 0 ? -1 : 1, b.hue);
  };
  FX.drawTop = function (ctx, t) {
    for (const m of mists) T.draw(ctx, SP.mist[m.hi], m.x, m.y, m.r / 26, 0, Math.min(1, m.life * 1.2) * 0.9);
    for (const w of wisps) T.draw(ctx, SP.wisp, w.x, w.y, w.s, w.rot, w.life * 0.9);
    for (const p of puffs) { if (p.ring) { ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, p.life) * 0.9})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.stroke(); } else T.draw(ctx, SP.soft, p.x, p.y, p.r / 30, 0, p.life * 0.8); }
    for (const tr of tears) { const p = tearPos(tr); T.draw2(ctx, SP.drop, p[0], p[1], 0.45, 0.55, 0); }
  };
  FX.drawSparks = function (ctx) { for (const s of sparks) T.draw(ctx, SP.spark, s.x, s.y, s.s * (0.6 + s.life * 0.6), s.life * 3, Math.min(1, s.life * 1.5)); };
  FX.drawBird = function (ctx, x, y, s, flap, dir, hue) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * (dir || 1), s);
    const col = hue === 30 ? '#f3d9b8' : hue === 0 ? '#f6f4f0' : '#bcd6ea';
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 14, 9, -0.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -5, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f0a050'; ctx.beginPath(); ctx.moveTo(16, -5); ctx.lineTo(22, -3); ctx.lineTo(16, -2); ctx.fill();
    ctx.fillStyle = '#3d302c'; ctx.beginPath(); ctx.arc(12, -7, 1.3, 0, TAU); ctx.fill();
    const w = Math.sin(flap) * 0.9; ctx.fillStyle = U.rgba(U.mix(U.hex(col), [120, 140, 170], 0.25));
    ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(-2, -18 * w - 2, 6, -2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.ellipse(0, 0, 11, 6.5, -0.1, 0.2, 2.8); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  };
})();
