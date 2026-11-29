// くず・きらきら・水たまり・チョコだまり・雨・粉砂糖の雪
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math, TAU = N4.TAU;

  const fx = (N4.fx = {
    crumbs: null,
    list: [],
    parts: [],
    puddles: [],
    drops: [],
    flakes: [],
    petals: [],
    pile: new Map(),
  });
  const crumbList = [];
  fx.crumbList = crumbList;
  const MAX_CRUMBS = 420;

  // ---------- くず ----------
  const crumbSprCache = {};
  function crumbSprites(col) {
    let a = crumbSprCache[col];
    if (a) return a;
    a = [];
    const S = N4.art.SPR;
    for (let k = 0; k < 4; k++) {
      const r = 6;
      const c = N4.canvas((r * 2 + 4) * S, (r * 2 + 4) * S), x = c.getContext('2d');
      x.setTransform(S, 0, 0, S, (r + 2) * S, (r + 2) * S);
      const rnd = N4.srand(k * 31 + col.length);
      x.fillStyle = N4.shade(col, -0.25);
      x.beginPath();
      N4.smoothClosed(x, N4.randPoly(r, 6, rnd).map((p) => [p[0] + 0.6, p[1] + 0.9]));
      x.fill();
      x.fillStyle = col;
      x.beginPath();
      N4.smoothClosed(x, N4.randPoly(r * 0.92, 6, rnd));
      x.fill();
      x.fillStyle = 'rgba(255,255,255,0.3)';
      x.beginPath();
      x.arc(-r * 0.3, -r * 0.3, r * 0.25, 0, TAU);
      x.fill();
      c.R = r + 2;
      a.push(c);
    }
    crumbSprCache[col] = a;
    return a;
  }
  function pileKey(x, y) { return ((x / 14) | 0) * 1000 + ((y / 10) | 0); }

  // x,y は画面上の出発点、z は地面までの高さ（地面の y = y + z）
  fx.crumbs = function (x, y, z, n, col, spread, candy) {
    for (let i = 0; i < n; i++) {
      const gy = N4.pieces.groundYAt(x, y + z + (M.random() - 0.3) * 30);
      crumbList.push({
        x: x + (M.random() - 0.5) * 10, y: gy, z: M.max(0, gy - y), vx: (M.random() - 0.5) * (spread || 100), vy: (M.random() - 0.3) * (spread || 100) * 0.4,
        vz: 60 + M.random() * 160, r: (candy ? 1.6 : 1.8) + M.random() * (candy ? 2 : 3.6) + (M.random() < 0.12 ? 3 : 0), col, rest: false, age: 0, spr: (M.random() * 4) | 0, rot: M.random() * TAU, candy: !!candy, pz: 0,
      });
    }
    while (crumbList.length > MAX_CRUMBS) {
      // 古いくずは地面のしみになって残る
      const c = crumbList.shift();
      stampCrumb(c);
      fx.crumbDirty = true;
    }
  };
  function stampCrumb(c) {
    const x = N4.scene.stampCtx();
    x.globalAlpha = 0.75;
    const sp = crumbSprites(c.col)[c.spr];
    const k = c.r / 6;
    x.drawImage(sp, c.x - sp.R * k, c.y - c.pz - sp.R * k * 0.8, sp.R * 2 * k, sp.R * 2 * k * 0.8);
    x.globalAlpha = 1;
  }
  fx.nearestCrumb = function (x, y, maxD, filter) {
    let best = null, bd = maxD * maxD;
    for (const c of crumbList) {
      if (!c.rest || c.taken) continue;
      if (filter && !filter(c)) continue;
      const d = (c.x - x) ** 2 + ((c.y - y) * 1.5) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  };
  fx.eatCrumb = function (c) {
    fx.crumbDirty = true;
    const i = crumbList.indexOf(c);
    if (i >= 0) crumbList.splice(i, 1);
    const k = pileKey(c.x, c.y);
    fx.pile.set(k, M.max(0, (fx.pile.get(k) || 0) - c.r * 0.35));
  };
  fx.crumbCount = () => crumbList.length;
  fx.crumbsNear = function (x, y, r) {
    let n = 0;
    for (const c of crumbList) if (c.rest && (c.x - x) ** 2 + (c.y - y) ** 2 < r * r) n++;
    return n;
  };
  fx.scatterCrumbs = function (x, y, r) {
    let n = 0;
    for (const c of crumbList) {
      if ((c.x - x) ** 2 + (c.y - y) ** 2 < r * r) {
        fx.crumbDirty = true;
        c.rest = false;
        c.vz = 120 + M.random() * 150;
        c.vx = (c.x - x) * 3 + (M.random() - 0.5) * 60;
        c.vy = (c.y - y) * 2;
        n++;
      }
    }
    return n;
  };

  // ---------- 粒子（きらきら・ほこり・粉） ----------
  fx.sparkles = function (x, y, n, col) {
    for (let i = 0; i < n; i++) {
      const a = M.random() * TAU, sp = 40 + M.random() * 120;
      fx.parts.push({ t: 'spark', x, y, vx: M.cos(a) * sp, vy: M.sin(a) * sp - 40, life: 0, max: 0.5 + M.random() * 0.4, s: 4 + M.random() * 5, col: col || '#fff3a8', rot: M.random() * TAU });
    }
  };
  fx.dust = function (x, y, n) {
    for (let i = 0; i < n; i++) {
      fx.parts.push({ t: 'dust', x: x + (M.random() - 0.5) * 20, y: y - 4, vx: (M.random() - 0.5) * 60, vy: -10 - M.random() * 20, life: 0, max: 0.6 + M.random() * 0.4, s: 5 + M.random() * 6 });
    }
  };
  fx.powder = function (x, y, n) {
    for (let i = 0; i < n; i++) {
      fx.parts.push({ t: 'powder', x: x + (M.random() - 0.5) * 20, y, vx: (M.random() - 0.5) * 50, vy: -20 - M.random() * 40, life: 0, max: 0.8 + M.random() * 0.6, s: 2 + M.random() * 3 });
    }
  };
  fx.ring = function (x, y, col, s) {
    fx.parts.push({ t: 'ring', x, y, vx: 0, vy: 0, life: 0, max: 0.6, s: s || 10, col: col || 'rgba(255,255,255,0.8)' });
  };
  fx.emote = function (kind, x, y, o) {
    o = o || {};
    fx.parts.push({ t: 'emote', kind, x, y, vx: o.vx || (M.random() - 0.5) * 20, vy: o.vy === undefined ? -40 : o.vy, life: 0, max: o.life || 1.4, s: o.s || 10, rot: o.rot || 0, g: o.g || 0, follow: o.follow || null, fx: o.fx || 0, fy: o.fy || 0 });
  };
  fx.confetti = function (x, y, n) {
    const cols = ['#f6a5b5', '#f8c99a', '#f6e7a0', '#b9e0a8', '#a8d3ec', '#c2b2e6', '#ffffff'];
    for (let i = 0; i < n; i++) {
      fx.parts.push({ t: 'conf', x, y, vx: (M.random() - 0.5) * 300, vy: -100 - M.random() * 200, life: 0, max: 6, s: 3 + M.random() * 3, col: N4.pick(cols), rot: M.random() * TAU, vr: (M.random() - 0.5) * 10, gy: N4.pieces.groundYAt(x + (M.random() - 0.5) * 300, 700 + M.random() * 400) });
    }
  };
  fx.chocoDrop = function (x, y, z) {
    fx.parts.push({ t: 'cdrop', x, y: y, gy: y + (z || 0), vx: (M.random() - 0.5) * 20, vy: 20, life: 0, max: 4, s: 4 });
  };

  // ---------- 水たまり・チョコだまり ----------
  fx.addPuddle = function (x, y, type, r, tint) {
    y = N4.pieces.groundYAt(x, y);
    for (const p of fx.puddles) {
      if (p.type === type && M.hypot(p.x - x, (p.y - y) * 2) < p.r + r * 0.5) {
        p.rT = M.min(type === 'choco' ? 46 : 90, M.sqrt(p.rT * p.rT + r * r * 0.6));
        if (type === 'choco') { p.liquid = true; p.age = M.min(p.age, 5); }
        if (tint) p.tint = N4.hex(tint);
        return p;
      }
    }
    if (fx.puddles.length > 24) {
      const old = fx.puddles.find((p) => p.type === 'choco') || fx.puddles[0];
      setPuddle(old);
    }
    const p = { type, x, y, r: 1, rT: r, age: 0, liquid: true, tint: tint ? N4.hex(tint) : null, ph: M.random() * TAU, seed: (M.random() * 1e4) | 0 };
    fx.puddles.push(p);
    return p;
  };
  function setPuddle(p) {
    // かたまって地面に残る
    if (p.type === 'choco') {
      const x = N4.scene.stampCtx();
      x.fillStyle = 'rgba(95,55,30,0.85)';
      x.beginPath();
      N4.smoothClosed(x, N4.randPoly(p.r, 9, N4.srand(p.seed)).map((q) => [p.x + q[0], p.y + q[1] * 0.42]));
      x.fill();
      x.fillStyle = 'rgba(160,110,80,0.35)';
      x.beginPath();
      x.ellipse(p.x - p.r * 0.25, p.y - p.r * 0.1, p.r * 0.35, p.r * 0.08, 0, 0, TAU);
      x.fill();
    }
    const i = fx.puddles.indexOf(p);
    if (i >= 0) fx.puddles.splice(i, 1);
  }
  fx.puddleAt = function (x, y, type) {
    for (const p of fx.puddles) {
      if (type && p.type !== type) continue;
      if (((p.x - x) / p.r) ** 2 + ((p.y - y) / (p.r * 0.45)) ** 2 < 1.1) return p;
    }
    return null;
  };
  fx.liquidChoco = () => fx.puddles.filter((p) => p.type === 'choco' && p.liquid);

  // ---------- 更新 ----------
  fx.update = function (dt) {
    const W = N4.world;
    // くず
    for (const c of crumbList) {
      c.age += dt;
      if (c.rest) continue;
      c.vz -= 1400 * dt;
      c.z += c.vz * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += dt * 4;
      const minY = N4.house.baselineY(c.x) + 6;
      if (c.y < minY) c.y = minY;
      if (c.y > N4.view.y1 - 6) c.y = N4.view.y1 - 6;
      if (N4.ui.inBox(c.x, c.y, 4)) c.y = N4.ui.box.y - 6;
      const k = pileKey(c.x, c.y);
      const ph = fx.pile.get(k) || 0;
      if (c.z <= ph) {
        c.z = ph;
        if (c.vz < -200) {
          c.vz = -c.vz * 0.25;
          c.vx *= 0.5; c.vy *= 0.5;
        } else {
          c.rest = true;
          c.pz = ph;
          fx.crumbDirty = true;
          fx.pile.set(k, M.min(26, ph + c.r * 0.42));
        }
      }
    }
    // 粒子
    for (let i = fx.parts.length - 1; i >= 0; i--) {
      const p = fx.parts[i];
      p.life += dt;
      if (p.life > p.max) { fx.parts.splice(i, 1); continue; }
      if (p.t === 'conf') {
        if (p.y < p.gy) {
          p.vy += 300 * dt;
          p.vx *= M.exp(-1.5 * dt);
          p.vy = M.min(p.vy, 120);
          p.x += p.vx * dt + M.sin(p.life * 5 + p.rot) * 30 * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
        } else {
          const x = N4.scene.stampCtx();
          x.fillStyle = p.col;
          x.save();
          x.translate(p.x, p.y);
          x.rotate(p.rot);
          x.fillRect(-p.s, -p.s * 0.4, p.s * 2, p.s * 0.8);
          x.restore();
          fx.parts.splice(i, 1);
        }
        continue;
      }
      if (p.t === 'cdrop') {
        p.vy += 900 * dt;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        if (p.y >= p.gy) {
          fx.addPuddle(p.x, p.gy, 'choco', 8);
          N4.audio.plip(p.x, 0.6);
          fx.parts.splice(i, 1);
        }
        continue;
      }
      if (p.follow) {
        p.fx += p.vx * dt;
        p.fy += p.vy * dt;
        p.x = p.follow.x + p.fx;
        p.y = p.follow.y - (p.follow.z || 0) + p.fy;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      if (p.t === 'spark') { p.vx *= M.exp(-3 * dt); p.vy = p.vy * M.exp(-3 * dt) + 30 * dt; }
      if (p.t === 'powder') { p.vx *= M.exp(-2 * dt); p.vy *= M.exp(-2 * dt); }
      if (p.t === 'emote') p.vy += p.g * dt;
    }
    // 水たまり
    for (let i = fx.puddles.length - 1; i >= 0; i--) {
      const p = fx.puddles[i];
      p.age += dt;
      p.r = N4.damp(p.r, p.rT, 1.2, dt);
      if (p.type === 'choco') {
        const life = 18 + W.heat * 30;
        if (p.age > life) setPuddle(p);
        else p.liquid = true;
      } else {
        if (W.rain < 0.1 && !anyLocalRain(p.x)) {
          p.rT -= dt * (0.5 + W.heat * 1.5);
          if (p.rT < 2) fx.puddles.splice(i, 1);
        }
      }
    }
    // 雨
    const rainAmt = W.rain;
    const want = rainAmt * 140;
    let spawnN = M.max(0, want * dt * 3);
    while (spawnN > 0 && fx.drops.length < 260) {
      if (M.random() > spawnN) break;
      spawnN -= 1;
      const x = N4.view.x0 + M.random() * (N4.view.x1 - N4.view.x0);
      fx.drops.push({ x, y: -20 - M.random() * 100, gy: 640 + M.random() * 560, sp: 900 + M.random() * 300 });
    }
    for (const c of N4.scene.clouds) {
      if (!c.rain) continue;
      for (let k = 0; k < 2; k++) {
        if (M.random() < dt * 40) {
          const x = c.x + (M.random() - 0.5) * (c.ew || c.w) * 0.8;
          fx.drops.push({ x, y: (c.nearY || 330) + 30, gy: N4.pieces.groundYAt(x, 760 + M.random() * 420), sp: 800 + M.random() * 200, local: true });
        }
      }
      // 雨雲の下に水たまり
      if (M.random() < dt * 0.6) fx.addPuddle(c.x + (M.random() - 0.5) * (c.ew || c.w) * 0.6, N4.house.baselineY(c.x) + 30 + M.random() * 160, 'water', 14);
    }
    const wx = W.wind * 220 * (W.windDir || 1);
    for (let i = fx.drops.length - 1; i >= 0; i--) {
      const d = fx.drops[i];
      d.y += d.sp * dt;
      d.x += wx * dt;
      if (d.y >= d.gy) {
        fx.drops.splice(i, 1);
        if (M.random() < 0.3) fx.ring(d.x, d.gy, 'rgba(255,255,255,0.6)', 4 + M.random() * 4);
        const pd = fx.puddleAt(d.x, d.gy, 'water');
        if (pd && M.random() < 0.5) fx.ring(d.x, d.gy, 'rgba(255,255,255,0.7)', 8);
        if (M.random() < 0.02) N4.audio.plip(d.x, 1.2);
      }
    }
    if (rainAmt > 0.3 && M.random() < dt * rainAmt * 0.5) {
      fx.addPuddle(N4.view.x0 + 100 + M.random() * (N4.view.x1 - N4.view.x0 - 200), 700 + M.random() * 460, 'water', 16 + M.random() * 20);
    }
    // 粉砂糖の雪
    const wantF = W.snow * 150;
    if (fx.flakes.length < wantF && M.random() < dt * 60) {
      fx.flakes.push({ x: N4.view.x0 + M.random() * (N4.view.x1 - N4.view.x0), y: -10, gy: 600 + M.random() * 600, sp: 40 + M.random() * 50, ph: M.random() * TAU, s: 2 + M.random() * 3.5 });
    }
    for (let i = fx.flakes.length - 1; i >= 0; i--) {
      const f = fx.flakes[i];
      f.y += f.sp * dt;
      f.ph += dt * 2;
      f.x += (M.sin(f.ph) * 20 + wx * 0.3) * dt;
      if (f.y >= f.gy) {
        fx.flakes.splice(i, 1);
        const x = N4.scene.stampCtx();
        x.fillStyle = 'rgba(255,255,255,0.55)';
        x.beginPath();
        x.arc(f.x, f.y, f.s, 0, TAU);
        x.fill();
      }
    }
    // 風の花びら
    if (W.wind > 0.3 && fx.petals.length < 30 && M.random() < dt * W.wind * 10) {
      const cols = ['#f5b6c8', '#ffffff', '#f6d97a', '#a9cbee'];
      const dir = W.windDir || 1;
      fx.petals.push({ x: dir > 0 ? N4.view.x0 - 10 : N4.view.x1 + 10, y: 500 + M.random() * 600, vx: dir * (150 + M.random() * 150), ph: M.random() * TAU, col: N4.pick(cols), rot: 0 });
    }
    for (let i = fx.petals.length - 1; i >= 0; i--) {
      const p = fx.petals[i];
      p.x += p.vx * dt * (0.5 + W.wind);
      p.ph += dt * 3;
      p.y += M.sin(p.ph) * 40 * dt;
      p.rot += dt * 3;
      if (p.x < N4.view.x0 - 40 || p.x > N4.view.x1 + 40) fx.petals.splice(i, 1);
    }
  };
  function anyLocalRain(x) {
    for (const c of N4.scene.clouds) if (c.rain && M.abs(c.x - x) < (c.ew || c.w) * 0.6) return true;
    return false;
  }

  // ---------- 描画 ----------
  fx.drawPuddles = function (x) {
    const W = N4.world;
    for (const p of fx.puddles) {
      const ry = p.r * 0.42;
      if (p.type === 'choco') {
        x.fillStyle = '#5e341c';
        x.beginPath();
        N4.smoothClosed(x, N4.randPoly(p.r, 9, N4.srand(p.seed)).map((q) => [p.x + q[0], p.y + q[1] * 0.42]));
        x.fill();
        x.fillStyle = '#7a4a2c';
        x.beginPath();
        x.ellipse(p.x, p.y - 1, p.r * 0.85, ry * 0.75, 0, 0, TAU);
        x.fill();
        x.fillStyle = 'rgba(255,235,210,0.35)';
        x.beginPath();
        x.ellipse(p.x - p.r * 0.3, p.y - ry * 0.35, p.r * 0.3, ry * 0.18, -0.1, 0, TAU);
        x.fill();
      } else {
        const t = p.tint;
        x.fillStyle = t ? `rgba(${t[0]},${t[1]},${t[2]},0.45)` : 'rgba(150,190,215,0.55)';
        x.beginPath();
        x.ellipse(p.x, p.y, p.r, ry, 0, 0, TAU);
        x.fill();
        x.fillStyle = 'rgba(225,240,250,0.45)';
        x.beginPath();
        x.ellipse(p.x - p.r * 0.15, p.y - ry * 0.2, p.r * 0.6, ry * 0.4, 0, 0, TAU);
        x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.5)';
        x.lineWidth = 1.5;
        x.beginPath();
        x.ellipse(p.x, p.y, p.r * (0.6 + 0.3 * M.sin(N4.time * 2 + p.ph)), ry * (0.6 + 0.3 * M.sin(N4.time * 2 + p.ph)), 0, 0, TAU);
        x.stroke();
      }
    }
  };
  // 地面に落ちついたくずは1枚の層にまとめて描く（変化したときだけ描き直す）
  let crumbLayer = null, crumbT = 0;
  fx.crumbDirty = true;
  fx.drawCrumbs = function (x) {
    const sc = N4.scene;
    if (!crumbLayer || crumbLayer.width !== sc.decal.width || crumbLayer.height !== sc.decal.height) {
      crumbLayer = N4.canvas(sc.decal.width, sc.decal.height);
      fx.crumbDirty = true;
    }
    crumbT -= 1 / 60;
    if (fx.crumbDirty && crumbT <= 0) {
      fx.crumbDirty = false;
      crumbT = 0.15;
      const cx = crumbLayer.getContext('2d');
      cx.setTransform(1, 0, 0, 1, 0, 0);
      cx.clearRect(0, 0, crumbLayer.width, crumbLayer.height);
      const DS = sc.decalDS;
      cx.setTransform(DS, 0, 0, DS, -sc.decalX0 * DS, -sc.decalY0 * DS);
      for (const c of crumbList) {
        if (!c.rest) continue;
        const sp = crumbSprites(c.col)[c.spr];
        const k = (c.r / 6) * N4.depthK(c.y);
        cx.drawImage(sp, c.x - sp.R * k, c.y - c.z - sp.R * k * 0.8, sp.R * 2 * k, sp.R * 2 * k * 0.8);
      }
    }
    x.drawImage(crumbLayer, sc.decalX0, sc.decalY0, crumbLayer.width / sc.decalDS, crumbLayer.height / sc.decalDS);
    for (const c of crumbList) {
      if (c.rest) continue;
      const sp = crumbSprites(c.col)[c.spr];
      const k = (c.r / 6) * N4.depthK(c.y);
      x.save();
      x.translate(c.x, c.y - c.z);
      x.rotate(c.rot);
      x.drawImage(sp, -sp.R * k, -sp.R * k, sp.R * 2 * k, sp.R * 2 * k);
      x.restore();
    }
  };
  fx.drawParts = function (x) {
    for (const p of fx.parts) {
      const a = 1 - p.life / p.max;
      switch (p.t) {
        case 'spark': {
          x.save();
          x.translate(p.x, p.y);
          x.rotate(p.rot + p.life * 3);
          const s = p.s * (0.5 + a * 0.7);
          x.globalAlpha = a;
          x.fillStyle = p.col;
          x.beginPath();
          x.moveTo(0, -s);
          x.quadraticCurveTo(s * 0.15, -s * 0.15, s, 0);
          x.quadraticCurveTo(s * 0.15, s * 0.15, 0, s);
          x.quadraticCurveTo(-s * 0.15, s * 0.15, -s, 0);
          x.quadraticCurveTo(-s * 0.15, -s * 0.15, 0, -s);
          x.fill();
          x.restore();
          break;
        }
        case 'dust':
          x.globalAlpha = a * 0.5;
          x.fillStyle = '#efe6c8';
          x.beginPath();
          x.arc(p.x, p.y, p.s * (1 + p.life), 0, TAU);
          x.fill();
          break;
        case 'powder':
          x.globalAlpha = a * 0.9;
          x.fillStyle = '#ffffff';
          x.beginPath();
          x.arc(p.x, p.y, p.s, 0, TAU);
          x.fill();
          break;
        case 'ring':
          x.globalAlpha = a;
          x.strokeStyle = p.col;
          x.lineWidth = 1.5;
          x.beginPath();
          x.ellipse(p.x, p.y, p.s * (0.4 + p.life * 3), p.s * 0.4 * (0.4 + p.life * 3), 0, 0, TAU);
          x.stroke();
          break;
        case 'emote': {
          const pop = M.min(1, p.life * 6);
          const s = p.s * (0.6 + 0.4 * pop) * (1 + M.sin(p.life * 10) * 0.05);
          x.save();
          x.translate(p.x, p.y);
          x.rotate(p.rot + (p.kind === 'dstar' ? p.life * 3 : 0));
          N4.art.emote(x, p.kind, s, M.min(1, a * 2.5));
          x.restore();
          break;
        }
        case 'conf':
          x.globalAlpha = 1;
          x.fillStyle = p.col;
          x.save();
          x.translate(p.x, p.y);
          x.rotate(p.rot);
          x.fillRect(-p.s, -p.s * 0.4, p.s * 2, p.s * 0.8);
          x.restore();
          break;
        case 'cdrop':
          x.globalAlpha = 1;
          x.fillStyle = N4.COL.choco;
          x.beginPath();
          x.ellipse(p.x, p.y, 3, 4.5, 0, 0, TAU);
          x.fill();
          break;
      }
    }
    x.globalAlpha = 1;
  };
  fx.drawWeather = function (x) {
    if (fx.drops.length) {
      x.strokeStyle = 'rgba(225,238,250,0.65)';
      x.lineWidth = 1.6;
      x.lineCap = 'round';
      x.beginPath();
      const wx = N4.world.wind * 0.25 * (N4.world.windDir || 1);
      for (const d of fx.drops) {
        x.moveTo(d.x, d.y);
        x.lineTo(d.x - wx * 20, d.y - 18);
      }
      x.stroke();
    }
    if (fx.flakes.length) {
      x.fillStyle = 'rgba(255,255,255,0.92)';
      for (const f of fx.flakes) {
        x.beginPath();
        x.arc(f.x, f.y, f.s, 0, TAU);
        x.fill();
      }
    }
    for (const p of fx.petals) {
      x.save();
      x.translate(p.x, p.y);
      x.rotate(p.rot);
      x.fillStyle = p.col;
      x.beginPath();
      x.ellipse(0, 0, 6, 3.5, 0, 0, TAU);
      x.fill();
      x.restore();
    }
  };
})();
