'use strict';
// =====================================================================
//  世界の状態：地面の雪、足跡、水たまり、粒子、降雪、天気
// =====================================================================
const G = {
  t: 0, dt: 0.016, frame: 0, ids: 1,
  stacks: [], items: [], puddles: [], fx: [], flakes: [], proj: [], screenSplats: [],
  W: { snow: 0.55, snowT: 0.55, sun: 0, sunT: 0, night: 0, nightT: 0, wind: 0.08, windT: 0.08, gust: 0, dawn: 0, dawnT: 0, heavy: 0, heavyT: 0, aurora: 0, auroraT: 0 },
  prog: { score: 0, flags: {}, decor: { smoke: 0, window: 0, wreath: 0, bench: 0, lantern: 0, cat: 0 }, decorT: { smoke: 0, window: 0, wreath: 0, bench: 0, lantern: 0, cat: 0 }, hats: [0, 1, 2], scarves: [0, 1, 2], cartFill: 3, crateFill: 3 },
  lastInput: -999, inputs: 0,
  focus: null,
  hover: null,
  cornice: 0.2,
  icicles: [],
  log: [],
  stat: { balls: 0, stacked: 0, woke: 0, items: 0, melted: 0, repaired: 0, taps: 0, drags: 0 },
};
function logEv(s) { G.log.push([Math.round(G.t * 10) / 10, s]); if (G.log.length > 200) G.log.shift(); }

// ---------------------------------------------------------------- 地面の雪
const GR = { cell: 24, cols: 80, rows: 37, y0: GROUND_TOP, d: null, nz: null, small: null, sctx: null, img: null, track: null, tctx: null, dirty: true, acc: 0 };
function groundInit() {
  GR.d = new Float32Array(GR.cols * GR.rows);
  GR.nz = new Float32Array(GR.cols * GR.rows);
  for (let j = 0; j < GR.rows; j++) for (let i = 0; i < GR.cols; i++) {
    const x = (i + 0.5) * GR.cell, y = GR.y0 + (j + 0.5) * GR.cell;
    const k = j * GR.cols + i;
    GR.nz[k] = fbm(x * 0.012, y * 0.02, 3);
    let d = 0.92 + 0.16 * fbm(x * 0.004 + 3, y * 0.006, 3);
    // 既存の踏み跡
    const px = lerp(880, 1000, clamp((1290 - y) / 430, 0, 1));
    if (y > 860 && Math.abs(x - px) < 70) d -= 0.28;
    GR.d[k] = d;
  }
  GR.small = mkCanvas(GR.cols, GR.rows);
  GR.sctx = GR.small.getContext('2d');
  GR.img = GR.sctx.createImageData(GR.cols, GR.rows);
  GR.track = mkCanvas(W / 2, (H - GR.y0) / 2);
  GR.tctx = GR.track.getContext('2d');
  GR.tctx.setTransform(0.5, 0, 0, 0.5, 0, -GR.y0 * 0.5);
  GR.dirty = true;
}
function gIdx(x, y) {
  const i = Math.floor(x / GR.cell), j = Math.floor((y - GR.y0) / GR.cell);
  if (i < 0 || j < 0 || i >= GR.cols || j >= GR.rows) return -1;
  return j * GR.cols + i;
}
function depthAt(x, y) { const k = gIdx(x, y); return k < 0 ? 0.5 : GR.d[k]; }
// 足元の雪を取る（平均の深さを返す）
function takeSnow(x, y, rad, frac) {
  const rc = Math.max(1, Math.ceil(rad / GR.cell));
  const ci = Math.floor(x / GR.cell), cj = Math.floor((y - GR.y0) / GR.cell);
  let sum = 0, n = 0;
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - rc; i <= ci + rc; i++) {
    if (i < 0 || j < 0 || i >= GR.cols || j >= GR.rows) continue;
    const k = j * GR.cols + i;
    const cx = (i + 0.5) * GR.cell;
    const w = 1 - Math.abs(cx - x) / (rad + GR.cell);
    if (w <= 0) continue;
    const d = GR.d[k];
    sum += d * w; n += w;
    GR.d[k] = Math.max(0, d - d * frac * w);
  }
  GR.dirty = true; GR.trackDirty = true;
  return n > 0 ? sum / n : 0;
}
function addSnow(x, y, rad, amt) {
  const rc = Math.max(1, Math.ceil(rad / GR.cell));
  const ci = Math.floor(x / GR.cell), cj = Math.floor((y - GR.y0) / GR.cell);
  for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) {
    if (i < 0 || j < 0 || i >= GR.cols || j >= GR.rows) continue;
    const dx = (i + 0.5) * GR.cell - x, dy = (GR.y0 + (j + 0.5) * GR.cell - y) * 1.6;
    const w = 1 - Math.hypot(dx, dy) / (rad + GR.cell);
    if (w <= 0) continue;
    const k = j * GR.cols + i;
    GR.d[k] = Math.min(1.7, GR.d[k] + amt * w);
  }
  GR.dirty = true;
}
function groundUpdate(dt) {
  GR.acc += dt;
  if (GR.acc < 0.25) return;
  const step = GR.acc; GR.acc = 0;
  const W_ = G.W;
  const refill = (0.011 * W_.snow + 0.012 * W_.heavy) * step;
  const melt = 0.004 * W_.sun * step;
  for (let k = 0; k < GR.d.length; k++) {
    let d = GR.d[k];
    if (d < 1.05) d += refill * (1.1 - d * 0.5);
    else if (d > 1.05) d -= 0.0025 * step; // ふわふわの盛り上がりはゆっくり落ち着く
    d -= melt * (0.5 + GR.nz[k]);
    GR.d[k] = clamp(d, 0, 1.7);
  }
  // 足跡キャンバスも雪で少しずつ埋まる
  const fade = 0.004 * W_.snow + 0.007 * W_.heavy + 0.0015 * W_.sun;
  if (fade > 0.0005) {
    const c = GR.tctx;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = 'rgba(0,0,0,' + Math.min(0.05, fade * step * 2.2) + ')';
    c.fillRect(0, 0, GR.track.width, GR.track.height);
    c.restore();
    GR.trackDirty = true;
  }
  GR.dirty = true; GR.trackDirty = true;
}
function groundMask(k) {
  if (!GR.mask) {
    GR.mask = new Uint8Array(GR.cols * GR.rows);
    for (let j = 0; j < GR.rows; j++) for (let i = 0; i < GR.cols; i++) {
      const x = (i + 0.5) * GR.cell, y = GR.y0 + (j + 0.5) * GR.cell;
      GR.mask[j * GR.cols + i] = (y >= groundMinY(x) - 40 || (x < 1140 && y > 425 && y < 575)) ? 1 : 0;
    }
  }
  return GR.mask[k];
}
function groundRefreshSmall() {
  if (!GR.dirty) return;
  GR.dirty = false;
  const data = GR.img.data;
  for (let k = 0; k < GR.d.length; k++) {
    const d = GR.d[k], n = GR.nz[k];
    const o = k * 4;
    if (!groundMask(k)) { data[o + 3] = 0; continue; }
    if (d < 0.5) {
      const a = Math.pow((0.5 - d) / 0.5, 0.8) * (0.55 + 0.45 * n);
      data[o] = 124 + n * 26; data[o + 1] = 112 + n * 16; data[o + 2] = 112 + n * 10; data[o + 3] = a * 150;
    } else if (d > 1.02) {
      data[o] = 252; data[o + 1] = 253; data[o + 2] = 255; data[o + 3] = Math.min(0.6, (d - 1.02) * 1.1) * 255;
    } else data[o + 3] = 0;
  }
  GR.sctx.putImageData(GR.img, 0, 0);
}
function drawGroundLayers(ctx) {
  ctx.drawImage(GR.track, 0, GR.y0, W, H - GR.y0);
  groundRefreshSmall();
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(GR.small, 0, GR.y0 - GR.cell * 0.5, W, GR.rows * GR.cell);
  ctx.restore();
}
// ---- 足跡キャンバスへのスタンプ
function stampRoll(x, y, R, ang) {
  const c = GR.tctx;
  GR.trackDirty = true;
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(1, 0.42);
  c.fillStyle = 'rgba(100,116,164,0.022)';
  c.beginPath(); c.ellipse(0, 0, R * 0.35, R * 0.9, 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(92,106,152,0.02)';
  c.beginPath(); c.ellipse(0, 0, R * 0.25, R * 0.6, 0, 0, TAU); c.fill();
  c.restore();
  // 押し出された雪の縁（やわらかい盛り上がり）
  const nx = -Math.sin(ang), ny = Math.cos(ang) * 0.42;
  c.fillStyle = 'rgba(255,255,255,0.05)';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(x + nx * R * 0.95 * s, y + ny * R * 0.95 * s, R * 0.09 + 1, 0, TAU); c.fill(); }
  // 玉の模様
  c.fillStyle = 'rgba(100,115,160,0.07)';
  for (let i = 0; i < 2; i++) { c.beginPath(); c.ellipse(x + (Math.random() - 0.5) * R, y + (Math.random() - 0.5) * R * 0.35, 2 + R / 30, 1 + R / 60, 0, 0, TAU); c.fill(); }
}
function stampPrint(x, y, p, kind, ang) {
  const c = GR.tctx;
  GR.trackDirty = true;
  if (kind === 'mitten') {
    c.save(); c.translate(x, y); c.scale(1, 0.45); c.rotate(ang || 0);
    c.fillStyle = 'rgba(100,116,165,0.3)';
    c.beginPath(); c.ellipse(0, 0, 16 * p, 20 * p, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(-16 * p, 4 * p, 6 * p, 10 * p, -0.6, 0, TAU); c.fill();
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath(); c.ellipse(x, y + 8 * p, 15 * p, 3 * p, 0, 0, Math.PI); c.fill();
  } else if (kind === 'hare') {
    c.fillStyle = 'rgba(100,116,165,0.28)';
    const s = ang > 0 ? 1 : -1;
    c.beginPath(); c.ellipse(x, y, 5 * p, 2.5 * p, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(x + 9 * p * s, y - 2 * p, 4 * p, 2 * p, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(x + 26 * p * s, y - 4 * p, 9 * p, 3 * p, 0.2 * s, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(x + 24 * p * s, y + 5 * p, 9 * p, 3 * p, -0.2 * s, 0, TAU); c.fill();
  } else if (kind === 'hop') {
    c.fillStyle = 'rgba(100,116,165,0.12)';
    c.beginPath(); c.ellipse(x, y, 34 * p, 10 * p, 0, 0, TAU); c.fill();
  } else if (kind === 'scoop') {
    c.fillStyle = 'rgba(96,110,160,0.28)';
    c.beginPath(); c.ellipse(x, y, 26 * p, 9 * p, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.beginPath(); c.ellipse(x, y + 6 * p, 24 * p, 4 * p, 0, 0, Math.PI); c.fill();
  } else if (kind === 'line') {
    c.fillStyle = 'rgba(96,112,160,0.22)';
    c.beginPath(); c.ellipse(x, y, 7 * p, 3.2 * p, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.beginPath(); c.ellipse(x, y + 3 * p, 6 * p, 1.5 * p, 0, 0, TAU); c.fill();
  }
}
function stampDamp(x, y, r) {
  const c = GR.tctx;
  GR.trackDirty = true;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(92,108,150,0.16)'); g.addColorStop(1, 'rgba(92,108,150,0)');
  c.save(); c.translate(x, y); c.scale(1, 0.38); c.translate(-x, -y);
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
}
function stampMound(x, y, r) {
  const c = GR.tctx;
  GR.trackDirty = true;
  c.save(); c.translate(x, y); c.scale(1, 0.4); c.translate(-x, -y);
  const g = c.createRadialGradient(x, y + r * 0.35, 0, x, y + r * 0.35, r);
  g.addColorStop(0, 'rgba(110,124,170,0.18)'); g.addColorStop(1, 'rgba(110,124,170,0)');
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2.4);
  const g2 = c.createRadialGradient(x - r * 0.15, y - r * 0.2, 0, x, y, r * 0.85);
  g2.addColorStop(0, 'rgba(255,255,255,0.85)'); g2.addColorStop(0.6, 'rgba(246,248,253,0.55)'); g2.addColorStop(1, 'rgba(246,248,253,0)');
  c.fillStyle = g2; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
function stampSparkle(x, y, r) {
  const c = GR.tctx;
  GR.trackDirty = true;
  for (let i = 0; i < 6; i++) {
    c.fillStyle = 'rgba(255,255,255,0.9)';
    const a = Math.random() * TAU, d = Math.random() * r;
    c.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.4, 2.5, 2.5);
  }
}

// ---------------------------------------------------------------- 水たまり
function addWater(x, y, amt) {
  let best = null, bd = 1e9;
  for (const p of G.puddles) {
    const d = Math.hypot(p.x - x, (p.y - y) * 2.2);
    const r = puddleR(p) + 30 * persp(y) + 10;
    if (d < r && d < bd) { best = p; bd = d; }
  }
  if (!best) {
    if (G.puddles.length > 22) {
      for (const p of G.puddles) { const d = Math.hypot(p.x - x, (p.y - y) * 2.2); if (d < bd) { bd = d; best = p; } }
    } else {
      best = { x, y, water: 0, frozen: G.W.night > 0.7 ? 0.6 : 0, cover: 0, rip: [], seed: Math.random() * 100, born: G.t };
      G.puddles.push(best);
      logEv('puddle');
    }
  }
  best.water = Math.min(40, best.water + amt);
  if (best.frozen < 0.5) best.rip.push({ x: x - best.x, y: y - best.y, t: 0 });
  best.cover = Math.max(0, best.cover - amt * 0.2);
  if (Math.random() < 0.3) stampDamp(x, y, 30 * persp(y) + Math.sqrt(best.water) * 8);
  return best;
}
function puddleR(p) { return (10 + Math.sqrt(p.water) * 11) * persp(p.y); }
function puddleAt(x, y) {
  for (const p of G.puddles) {
    const r = puddleR(p);
    if (Math.hypot(x - p.x, (y - p.y) * 2.6) < r) return p;
  }
  return null;
}
function updatePuddles(dt) {
  const W_ = G.W;
  for (const p of G.puddles) {
    const tf = W_.night > 0.6 && W_.sun < 0.2 ? 1 : (W_.sun > 0.3 ? 0 : p.frozen);
    p.frozen = approach(p.frozen, tf, dt * 0.08);
    p.cover = clamp(p.cover + (W_.snow * 0.004 + W_.heavy * 0.008 - W_.sun * 0.03) * dt * (p.frozen > 0.5 ? 1.5 : 0.6), 0, 0.8);
    p.water = Math.max(0.6, p.water - W_.sun * dt * 0.006);
    for (const r of p.rip) r.t += dt;
    p.rip = p.rip.filter(r => r.t < 1.4);
    if (p.rip.length > 8) p.rip.splice(0, p.rip.length - 8);
  }
}
function drawPuddle(ctx, p) {
  const R = puddleR(p), ry = R * 0.36;
  const x = p.x, y = p.y;
  // にじんだ湿り
  ctx.fillStyle = 'rgba(100,116,160,0.14)';
  ctx.beginPath(); ctx.ellipse(x, y, R * 1.22, ry * 1.3, 0, 0, TAU); ctx.fill();
  // 水面
  const a = clamp(p.water / 3, 0.3, 1);
  const g = ctx.createLinearGradient(x, y - ry, x, y + ry);
  const ice = p.frozen;
  g.addColorStop(0, rgbStr(mixRGB([150, 166, 204], [222, 232, 246], ice), 0.85 * a));
  g.addColorStop(0.5, rgbStr(mixRGB([108, 126, 170], [196, 214, 236], ice), 0.85 * a));
  g.addColorStop(1, rgbStr(mixRGB([168, 182, 214], [230, 238, 250], ice), 0.85 * a));
  ctx.fillStyle = g;
  ctx.beginPath();
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const t = i / n * TAU;
    const w = 1 + 0.12 * Math.sin(t * 3 + p.seed) + 0.06 * Math.sin(t * 5 + p.seed * 2);
    const px = x + Math.cos(t) * R * w, py = y + Math.sin(t) * ry * w;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  // 映り込み（空と窓の明かり）
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(235,240,252,' + (0.35 + ice * 0.3) + ')';
  ctx.beginPath(); ctx.ellipse(x - R * 0.25, y - ry * 0.35, R * 0.5, ry * 0.18, -0.05, 0, TAU); ctx.fill();
  const wl = G.prog.decor.window;
  if (wl > 0.1 && p.x > 1000) {
    ctx.fillStyle = 'rgba(255,196,120,' + (0.22 * wl * (1 - ice * 0.5)) + ')';
    ctx.beginPath(); ctx.ellipse(x + R * 0.2, y, R * 0.25, ry * 0.5, 0, 0, TAU); ctx.fill();
  }
  if (ice > 0.4) {
    ctx.strokeStyle = 'rgba(255,255,255,' + (ice * 0.6) + ')'; ctx.lineWidth = 1.2;
    const r = mkRng(Math.floor(p.seed));
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); let cx = x + (r() - 0.5) * R, cy = y + (r() - 0.5) * ry;
      ctx.moveTo(cx, cy);
      for (let k = 0; k < 3; k++) { cx += (r() - 0.5) * R * 0.5; cy += (r() - 0.5) * ry * 0.5; ctx.lineTo(cx, cy); }
      ctx.stroke();
    }
    if ((G.t * 2 + p.seed) % 3 < 0.2) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(x - R * 0.3, y - 2, 3, 3); }
  }
  // 波紋
  for (const r of p.rip) {
    const k = r.t / 1.4;
    ctx.strokeStyle = 'rgba(240,245,255,' + (0.5 * (1 - k)) + ')'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.ellipse(x + r.x, y + r.y * 0.5, 3 + k * R * 0.6, (3 + k * R * 0.6) * 0.36, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
  // 積もった雪
  if (p.cover > 0.02) {
    ctx.fillStyle = 'rgba(236,240,248,' + p.cover + ')';
    ctx.beginPath(); ctx.ellipse(x, y, R * 1.02, ry * 1.05, 0, 0, TAU); ctx.fill();
  }
}

// ---------------------------------------------------------------- 粒子
function fx(type, x, y, o) {
  if (G.fx.length > 420) G.fx.shift();
  const f = Object.assign({ type, x, y, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, size: 10, rot: 0, vr: 0, a: 1 }, o || {});
  G.fx.push(f);
  return f;
}
function puff(x, y, n, s, o) {
  for (let i = 0; i < n; i++) fx('puff', x + (Math.random() - 0.5) * s, y + (Math.random() - 0.5) * s * 0.4, Object.assign({ vx: (Math.random() - 0.5) * 60, vy: -10 - Math.random() * 40, life: 0.6 + Math.random() * 0.6, size: s * (0.3 + Math.random() * 0.4) }, o || {}));
}
function chunks(x, gy, z, n, s, spread) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = (spread || 120) * (0.4 + Math.random() * 0.6);
    fx('chunk', x, gy, { z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.35, vz: 80 + Math.random() * 180, life: 3, size: s * (0.4 + Math.random() * 0.7) });
  }
}
function updateFx(dt) {
  const keep = [];
  for (const f of G.fx) {
    f.t += dt;
    switch (f.type) {
      case 'chunk': case 'drop': case 'flakeLand': case 'crystal': case 'sweat': case 'tear': {
        if (f.type === 'crystal' || f.type === 'flakeLand') {
          f.x += (f.vx + G.W.wind * 40 + Math.sin(f.t * 2 + f.size) * 15) * dt;
          f.z -= (f.type === 'crystal' ? 40 : 70) * dt;
          f.rot += f.vr * dt;
        } else {
          f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vz -= 520 * dt;
        }
        if (f.z <= 0) {
          f.z = 0;
          const p = persp(f.y);
          if (f.type === 'chunk') { stampMound(f.x, f.y, f.size * 1.4 * p); addSnow(f.x, f.y, f.size, 0.08); }
          else if (f.type === 'drop' || f.type === 'tear' || f.type === 'sweat') {
            const pd = addWater(f.px !== undefined ? f.px : f.x, f.py !== undefined ? f.py : f.y, f.w || 0.15);
            if (pd && pd.frozen < 0.5) { if (Math.random() < 0.5) Snd.plip(f.x); else Snd.blup(f.x); }
          }
          else if (f.type === 'flakeLand') { addSnow(f.x, f.y, 30, 0.06); if (Math.random() < 0.3) stampSparkle(f.x, f.y, 20 * p); }
          else if (f.type === 'crystal') { stampSparkle(f.x, f.y, 14 * p); addSnow(f.x, f.y, 24, 0.12); }
          continue;
        }
        break;
      }
      case 'puff': f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.96; f.vy *= 0.96; break;
      case 'smoke': f.x += (f.vx + G.W.wind * 60 + G.W.gust * 120) * dt; f.y += f.vy * dt; f.size += dt * 14; break;
      case 'heart': case 'note': case 'bubble': case 'zz':
        f.x += (f.vx + Math.sin(f.t * 3 + f.size) * 14) * dt; f.y += f.vy * dt; break;
      case 'spark': case 'burst': case 'anger': case 'swirl': case 'star': case 'tapring': break;
      case 'shoot': f.x += f.vx * dt; f.y += f.vy * dt; break;
    }
    if (f.t < f.life) keep.push(f);
  }
  G.fx = keep;
}
function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.9, y - s * 0.25, x - s * 0.45, y - s * 0.9, x, y - s * 0.38);
  ctx.bezierCurveTo(x + s * 0.45, y - s * 0.9, x + s * 0.9, y - s * 0.25, x, y + s * 0.35);
  ctx.closePath();
}
function drawFx(ctx, layer) {
  for (const f of G.fx) {
    const k = f.t / f.life;
    if (layer === 'ground' && !(f.type === 'chunk' || f.type === 'drop' || f.type === 'tear' || f.type === 'sweat')) continue;
    if (layer !== 'ground' && (f.type === 'chunk' || f.type === 'drop' || f.type === 'tear' || f.type === 'sweat')) continue;
    if (layer === 'sky' && f.type !== 'smoke' && f.type !== 'shoot') continue;
    if (layer === 'air' && (f.type === 'smoke' || f.type === 'shoot')) continue;
    const p = persp(f.y);
    switch (f.type) {
      case 'chunk': {
        const sy = f.y - f.z;
        ctx.fillStyle = 'rgba(80,96,140,0.15)';
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.size * p, f.size * p * 0.3, 0, 0, TAU); ctx.fill();
        ctx.drawImage(sphereSprite(false), f.x - f.size * p, sy - f.size * p, f.size * p * 2, f.size * p * 2);
        break;
      }
      case 'drop': case 'tear': case 'sweat': {
        const sy = f.y - f.z;
        ctx.fillStyle = 'rgba(190,214,246,0.85)';
        ctx.beginPath(); ctx.ellipse(f.x, sy, 2.4 * p + 1, 3.6 * p + 1.4, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(f.x - 1, sy - 2, 1.5, 1.5);
        break;
      }
      case 'puff': {
        ctx.globalAlpha = (1 - k) * 0.85 * f.a;
        const s = f.size * (0.6 + k * 0.9);
        ctx.drawImage(softDot(f.col || '#ffffff', 64, 0.35), f.x - s, f.y - s, s * 2, s * 2);
        ctx.globalAlpha = 1; break;
      }
      case 'smoke': {
        ctx.globalAlpha = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.35 * f.a;
        ctx.drawImage(softDot('#c9cbd6', 64, 0.2), f.x - f.size, f.y - f.size, f.size * 2, f.size * 2);
        ctx.globalAlpha = 1; break;
      }
      case 'heart': {
        ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
        heartPath(ctx, f.x, f.y, f.size); ctx.fillStyle = f.col || '#e2566a'; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(f.x - f.size * 0.3, f.y - f.size * 0.35, f.size * 0.12, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1; break;
      }
      case 'note': {
        ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
        ctx.fillStyle = f.col || '#5b6fa8'; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = f.size * 0.14;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.size * 0.32, f.size * 0.24, -0.4, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(f.x + f.size * 0.28, f.y - 2); ctx.lineTo(f.x + f.size * 0.28, f.y - f.size); ctx.quadraticCurveTo(f.x + f.size * 0.6, f.y - f.size * 0.8, f.x + f.size * 0.7, f.y - f.size * 0.5); ctx.stroke();
        ctx.globalAlpha = 1; break;
      }
      case 'bubble': case 'zz': {
        ctx.globalAlpha = (k > 0.6 ? (1 - k) / 0.4 : 1) * 0.8;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6;
        ctx.fillStyle = 'rgba(220,232,250,0.3)';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size * (0.6 + k * 0.6), 0, TAU); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = 1; break;
      }
      case 'spark': case 'star': {
        const s = f.size * Math.sin(Math.PI * k);
        ctx.fillStyle = f.col || 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.moveTo(f.x, f.y - s); ctx.quadraticCurveTo(f.x, f.y, f.x + s, f.y); ctx.quadraticCurveTo(f.x, f.y, f.x, f.y + s);
        ctx.quadraticCurveTo(f.x, f.y, f.x - s, f.y); ctx.quadraticCurveTo(f.x, f.y, f.x, f.y - s); ctx.fill();
        break;
      }
      case 'burst': {
        ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i - 2.5) * 0.42;
          const r0 = f.size * (0.7 + k * 0.5), r1 = r0 + f.size * 0.4;
          ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0); ctx.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); ctx.stroke();
        }
        break;
      }
      case 'anger': {
        const s = f.size * (k < 0.2 ? k / 0.2 : 1) * (1 + 0.1 * Math.sin(f.t * 20));
        ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.strokeStyle = '#d84a3c'; ctx.lineWidth = s * 0.22; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(i * Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(s * 0.18, -s * 0.55); ctx.quadraticCurveTo(s * 0.2, -s * 0.2, s * 0.55, -s * 0.18); ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1; break;
      }
      case 'swirl': {
        ctx.strokeStyle = 'rgba(120,140,200,' + (1 - k) + ')'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 30; i++) { const a = i * 0.45 + f.t * 8, r = i * f.size / 30; const px = f.x + Math.cos(a) * r, py = f.y + Math.sin(a) * r * 0.5; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
        ctx.stroke(); break;
      }
      case 'flakeLand': case 'crystal': {
        const sy = f.y - f.z;
        ctx.save(); ctx.translate(f.x, sy); ctx.rotate(f.rot);
        const s = f.size * (f.type === 'crystal' ? 1 : 0.5);
        ctx.drawImage(f.type === 'crystal' ? crystalSprite() : flakeSprite(1), -s, -s, s * 2, s * 2);
        ctx.restore(); break;
      }
      case 'tapring': {
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - k)) + ')'; ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.size * (0.4 + k * 1.2), f.size * (0.4 + k * 1.2) * 0.75, 0, 0, TAU); ctx.stroke();
        break;
      }
      case 'shoot': {
        ctx.strokeStyle = 'rgba(255,250,230,' + (1 - k) + ')'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 0.12, f.y - f.vy * 0.12); ctx.stroke();
        break;
      }
    }
  }
}

// ---------------------------------------------------------------- 降雪
function flakesInit() {
  G.flakes = [];
  for (let i = 0; i < 400; i++) {
    const z = i < 200 ? 0 : (i < 360 ? 1 : 2);
    G.flakes.push({ x: Math.random() * W, y: Math.random() * H, z, u: Math.random(), ph: Math.random() * TAU,
      s: z === 0 ? 1.2 + Math.random() * 1.4 : (z === 1 ? 3 + Math.random() * 3.5 : 12 + Math.random() * 16),
      v: z === 0 ? 34 + Math.random() * 18 : (z === 1 ? 62 + Math.random() * 30 : 120 + Math.random() * 60) });
  }
}
G.swirl = null;
function updateFlakes(dt) {
  const W_ = G.W;
  const wind = (W_.wind + W_.gust * 2.2) * 70;
  const sp = 0.8 + W_.heavy * 0.4;
  for (const f of G.flakes) {
    f.ph += dt * (1 + f.z);
    f.x += (wind * (0.5 + f.z * 0.4) + Math.sin(f.ph) * (8 + f.z * 6)) * dt;
    f.y += f.v * sp * dt;
    if (G.swirl) {
      const dx = f.x - G.swirl.x, dy = f.y - G.swirl.y, d = Math.hypot(dx, dy);
      if (d < 260) { const k = (1 - d / 260) * dt * 3; f.x += G.swirl.vx * k + (-dy) * k * 0.6; f.y += G.swirl.vy * k + dx * k * 0.6; }
    }
    if (f.y > H + 30) { f.y = -30; f.x = Math.random() * W; }
    if (f.x > W + 40) f.x = -40; else if (f.x < -40) f.x = W + 40;
  }
}
function drawFlakes(ctx, layer) {
  const W_ = G.W;
  const act = clamp(W_.snow * 1.0 + W_.heavy * 0.5 + 0.05, 0.05, 1.25);
  const fl1 = flakeSprite(1), fl2 = flakeSprite(2);
  for (const f of G.flakes) {
    const lz = layer === 'back0' ? 0 : (layer === 'back' ? 1 : 2);
    if (f.z !== lz) continue;
    const vis = (act - f.u * (f.z === 2 ? 1.3 : 1)) * 8;
    if (vis <= 0) continue;
    const a = Math.min(1, vis);
    const big = 1 + W_.heavy * (f.z === 1 ? 0.7 : 0.3);
    if (f.z === 0) { ctx.globalAlpha = 0.75 * a; ctx.fillStyle = '#ffffff'; ctx.fillRect(f.x, f.y, f.s, f.s); }
    else if (f.z === 1) { ctx.globalAlpha = 0.9 * a; const s = f.s * big; ctx.drawImage(fl1, f.x - s, f.y - s, s * 2, s * 2); }
    else { ctx.globalAlpha = 0.55 * a; const s = f.s; ctx.drawImage(fl2, f.x - s, f.y - s, s * 2, s * 2); }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- 天気
function updateWeather(dt) {
  const w = G.W;
  const k = (a, b, r) => approach(a, b, 1 - Math.exp(-dt * r));
  w.snow = k(w.snow, w.snowT, 0.35);
  w.sun = k(w.sun, w.sunT, 0.3);
  w.night = k(w.night, w.nightT, 0.18);
  w.dawn = k(w.dawn, w.dawnT, 0.25);
  w.heavy = k(w.heavy, w.heavyT, 0.4);
  w.wind = k(w.wind, w.windT, 0.4);
  w.aurora = k(w.aurora, w.auroraT, 0.25);
  w.gust = Math.max(0, w.gust - dt * 0.35);
}
