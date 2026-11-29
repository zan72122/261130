'use strict';
// =====================================================================
//  雪玉・雪だるま（スタック）と小物
// =====================================================================
const TILT = 0.4, CT = Math.cos(TILT), STL = Math.sin(TILT);
const MAXS = 235, MIN_BALL = 18;
let BASE = { s: 1, ox: 0, oy: 0 };
function setLocal(ctx, x, y, ang, sx, sy) {
  const c = Math.cos(ang), s = Math.sin(ang), S = BASE.s;
  ctx.setTransform(S * c * sx, S * s * sx, -S * s * sy, S * c * sy, S * x + BASE.ox, S * y + BASE.oy);
}
function resetT(ctx) { ctx.setTransform(BASE.s, 0, 0, BASE.s, BASE.ox, BASE.oy); }

function genLumps(n) {
  const a = [];
  for (let i = 0; i < n; i++) a.push({ v: randUnit(), sz: 0.09 + Math.random() * 0.15, light: Math.random() < 0.5, a: 0.45 + Math.random() * 0.45 });
  return a;
}
function newPart(s) {
  return { s, maxS: s, M: matRotAxis(matIdent(), 0, 1, 0, Math.random() * TAU), lumps: genLumps(28), specks: [], embeds: [], marks: [], wet: 0, slump: 0, ortho: 0, ver: 0, cache: null, cKey: '' };
}
function newStack(x, y, sizes) {
  return {
    id: G.ids++, x, y, z: 0, parts: sizes.map(s => newPart(s)),
    items: { hat: null, scarf: null, nose: null, armL: null, armR: null, buttons: [] },
    awake: false, emo: 'idle', emoT: 0, emoDur: 0,
    face: { eye: 0, happy: 0, mouth: 0.3, open: 0, brow: 0, browA: 0, blush: 0.2, size: 1, gx: 0, gy: 0, swirl: 0, wink: 0 },
    A: { hop: 0, hv: 0, sq: 1, sqv: 0, lean: 0, leanT: 0, shake: 0, armL: 0.3, armR: 0.3, armLT: 0.3, armRT: 0.3, hatHop: 0, hatV: 0, hatSlip: 0, wob: 0, walkPh: 0 },
    vx: 0, vy: 0, held: null, born: G.t, blinkT: rand(1, 4), blink: 0,
    fav: null, dis: null, disShown: {}, energy: 1,
    affection: 0, friend: {}, bubble: null, lookAt: null, lookT: 0, idleT: rand(3, 7),
    tapN: 0, tapT: -9, snowCap: 0, topHeavy: false, talk: null, busyT: 0,
    L: null, trackAcc: 0, dispScale: 1, walk: null, bumpT: 0, dirtK: 0, lastHopPrint: 0, perched: 0,
  };
}
function hasItems(st) { const I = st.items; return !!(I.hat || I.scarf || I.nose || I.armL || I.armR || I.buttons.length); }
function isBall(st) { return st.parts.length === 1 && !hasItems(st) && !st.awake; }
function isChar(st) { return st.parts.length >= 2 || hasItems(st) || st.awake; }
function topPart(st) { return st.parts[st.parts.length - 1]; }
function maxSlump(st) { let m = 0; for (const p of st.parts) m = Math.max(m, p.slump); return m; }
function hasArms(st) { return !!(st.items.armL || st.items.armR); }

// ---------------------------------------------------------------- 配置
function layoutStack(st) {
  const p = persp(st.y) * st.dispScale;
  const A = st.A;
  const gy = st.y - st.z - A.hop * p;
  const parts = [];
  let pcy = 0, pry = 0;
  for (let i = 0; i < st.parts.length; i++) {
    const pt = st.parts[i];
    const R = pt.s * p, sl = pt.slump;
    const rx = R * (1 + 0.1 * sl) / Math.sqrt(A.sq), ry = R * (1 - 0.2 * sl) * A.sq;
    const cy = i === 0 ? gy - ry * 0.86 : pcy - pry * (0.8 - 0.1 * sl) - ry * (0.74 - 0.1 * sl);
    parts.push({ cx: st.x, cy, rx, ry, R });
    pcy = cy; pry = ry;
  }
  const lean = A.lean + A.wob;
  const sh = A.shake ? Math.sin(G.t * 46) * 2.2 * p * A.shake : 0;
  for (const q of parts) q.cx = st.x + Math.sin(lean) * (gy - q.cy) + sh;
  const L = { p, gy, parts, lean, n: parts.length, head: parts[parts.length - 1] };
  L.armPart = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  L.top = L.head.cy - L.head.ry;
  st.L = L;
  return L;
}
function proj(M, v) {
  const w = matApply(M, v[0], v[1], v[2]);
  return [w[0], w[1] * CT - w[2] * STL, w[1] * STL + w[2] * CT];
}
function headTop(st) { const L = st.L || layoutStack(st); return [L.head.cx, L.head.cy - L.head.ry]; }

// ---------------------------------------------------------------- 描画：玉
function drawShadow(ctx, st, L) {
  const b = L.parts[0];
  const lift = st.z + st.A.hop * L.p;
  const k = 1 / (1 + lift / 60);
  const rx = b.rx * 1.18 * (0.6 + 0.4 * k), ry = b.rx * 0.26 * (0.6 + 0.4 * k);
  ctx.globalAlpha = 0.55 * k;
  ctx.drawImage(softDot('#3e4c7c', 64, 0.45), st.x - rx + b.rx * 0.12, st.y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 0.5 * k;
  ctx.drawImage(softDot('#2c3866', 64, 0.5), st.x - b.rx * 0.7, st.y - b.rx * 0.08, b.rx * 1.4, b.rx * 0.16);
  ctx.globalAlpha = 1;
}
function drawSnowLip(ctx, st, L) {
  if (st.z > 3 || st.A.hop > 3) return;
  const b = L.parts[0];
  ctx.globalAlpha = 0.7;
  ctx.drawImage(softDot('#f4f7fc', 64, 0.5), st.x - b.rx * 0.95, st.y - b.rx * 0.1, b.rx * 1.9, b.rx * 0.24);
  ctx.globalAlpha = 1;
}
function drawPartRaw(ctx, pt, q) {
  const { cx, cy, rx, ry, R } = q;
  ctx.drawImage(sphereSprite(false), cx - rx, cy - ry, rx * 2, ry * 2);
  if (pt.wet > 0.05) { ctx.globalAlpha = pt.wet * 0.55; ctx.drawImage(sphereSprite(true), cx - rx, cy - ry, rx * 2, ry * 2); ctx.globalAlpha = 1; }
  const lL = lumpSprite(true), lD = lumpSprite(false);
  for (const l of pt.lumps) {
    const s = proj(pt.M, l.v);
    if (s[2] <= 0.06) continue;
    const px = cx + s[0] * rx * 0.86, py = cy - s[1] * ry * 0.86;
    const litK = clamp(0.5 - s[0] * 0.4 + s[1] * 0.45, 0.08, 1);
    const a = l.a * Math.min(1, s[2] * 1.4) * (l.light ? litK : (1.2 - litK));
    if (a < 0.03) continue;
    const sz = l.sz * R;
    ctx.globalAlpha = a;
    setLocal(ctx, px, py, Math.atan2(-s[1], s[0]), Math.max(0.3, s[2]), 1);
    ctx.drawImage(l.light ? lL : lD, -sz, -sz, sz * 2, sz * 2);
  }
  resetT(ctx); ctx.globalAlpha = 1;
  // 付いたもの（土・松葉・きらきら）
  for (const sp of pt.specks) {
    const s = proj(pt.M, sp.v);
    if (s[2] <= 0.1) continue;
    const px = cx + s[0] * rx * 0.95, py = cy - s[1] * ry * 0.95;
    ctx.globalAlpha = Math.min(1, s[2] * 1.6) * (sp.a || 0.8);
    if (sp.k === 'n') {
      ctx.strokeStyle = sp.c; ctx.lineWidth = Math.max(1, R * 0.02);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(sp.ang) * R * 0.1 * s[2], py + Math.sin(sp.ang) * R * 0.1); ctx.stroke();
    } else if (sp.k === 's') {
      if ((G.t * 3 + sp.ang * 5) % 2 < 0.6) { ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1.5, py - 1.5, 3, 3); }
    } else {
      ctx.fillStyle = sp.c; const z = R * sp.sz;
      ctx.beginPath(); ctx.ellipse(px, py, z * Math.max(0.35, s[2]), z * 0.7, Math.atan2(-s[1], s[0]), 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // 埋まった松ぼっくり・石炭
  for (const e of pt.embeds) {
    const s = proj(pt.M, e.v);
    if (s[2] <= 0.15) continue;
    const px = cx + s[0] * rx * 0.96, py = cy - s[1] * ry * 0.96;
    ctx.globalAlpha = Math.min(1, s[2] * 2);
    if (e.k === 'cone') pinecone(ctx, px, py, R * 0.011 * Math.max(0.5, s[2]), e.ang);
    else coalDot(ctx, px, py, R * 0.075 * Math.max(0.5, s[2]));
  }
  ctx.globalAlpha = 1;
  // 跡（なでた跡・当たった雪）
  for (const m of pt.marks) {
    const s = proj(pt.M, m.v);
    if (s[2] <= 0.1) continue;
    const px = cx + s[0] * rx * 0.9, py = cy - s[1] * ry * 0.9;
    const sz = R * m.sz, fs = Math.max(0.3, s[2]), an = Math.atan2(-s[1], s[0]);
    if (m.k === 'pat') {
      ctx.fillStyle = 'rgba(108,124,170,0.28)';
      ctx.beginPath(); ctx.ellipse(px, py, sz * fs, sz * 0.8, an, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(px + Math.cos(an) * sz * 0.25, py + 1 + Math.sin(an) * sz * 0.25, sz * fs * 0.8, sz * 0.3, an, 0, Math.PI); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(250,252,255,0.95)';
      ctx.beginPath();
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, rr = sz * (0.7 + 0.4 * Math.sin(i * 2.3 + m.sz * 50)); ctx.lineTo(px + Math.cos(a) * rr * fs, py + Math.sin(a) * rr * 0.85); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(150,166,204,0.4)';
      ctx.beginPath(); ctx.ellipse(px + sz * 0.2, py + sz * 0.35, sz * 0.5 * fs, sz * 0.2, 0, 0, Math.PI); ctx.fill();
    }
  }
}
function drawPartWet(ctx, pt, q) {
  const { cx, cy, rx, ry, R } = q;
  // 濡れ・しずくの筋
  if (pt.wet > 0.25 && pt.slump > 0.05) {
    ctx.strokeStyle = 'rgba(232,242,255,' + (0.45 * pt.wet) + ')'; ctx.lineWidth = Math.max(1, R * 0.03); ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      const x = cx + Math.sin(a) * rx * 0.82;
      const y0 = cy + ry * 0.15, y1 = cy + Math.cos(a) * ry * 0.92 * (0.6 + 0.4 * ((G.t * 0.4 + i * 0.37) % 1));
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + 0.5, y1); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,' + (0.6 * pt.wet) + ')';
    ctx.beginPath(); ctx.ellipse(cx - rx * 0.4, cy - ry * 0.45, rx * 0.12, ry * 0.05, -0.7, 0, TAU); ctx.fill();
  }
}

// 玉の見た目をキャッシュ（転がったり変化したときだけ描き直す）
function partKey(pt, R) {
  const b = Math.max(1, Math.round(Math.log(Math.max(2, R * BASE.s)) / 0.05));
  return pt.ver + '|' + b + '|' + Math.round(pt.wet * 8) + '|' + pt.marks.length + '|' + pt.specks.length + '|' + pt.embeds.length;
}
function drawPart(ctx, pt, q) {
  const { cx, cy, rx, ry, R } = q;
  const key = partKey(pt, R);
  if (pt.cKey !== key) {
    const pr = Math.min(220, Math.ceil(R * BASE.s * 1.04) + 2);
    if (!pt.cache || pt.cache.width < pr * 2 || pt.cache.width > pr * 3) pt.cache = mkCanvas(pr * 2, pr * 2);
    const c = pt.cache, g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    const save = BASE; const k = (pr - 2) / (R * 1.04);
    BASE = { s: k, ox: c.width / 2, oy: c.height / 2 };
    g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
    drawPartRaw(g, pt, { cx: 0, cy: 0, rx: R, ry: R, R });
    BASE = save;
    pt.cKey = key; pt.cR = R; pt.cW = c.width / k;
  }
  const sx = rx / pt.cR, sy = ry / pt.cR;
  ctx.drawImage(pt.cache, cx - pt.cW / 2 * sx, cy - pt.cW / 2 * sy, pt.cW * sx, pt.cW * sy);
  if (pt.wet > 0.25 && pt.slump > 0.05) drawPartWet(ctx, pt, q);
}
function coalSprite() {
  if (SP.coal) return SP.coal;
  const S = 48, c = mkCanvas(S, S), g = c.getContext('2d'), r = S / 2 - 2, x = S / 2, y = S / 2;
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
  gr.addColorStop(0, '#5d5c66'); gr.addColorStop(0.45, '#26252c'); gr.addColorStop(1, '#0e0d12');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.9, 0.3, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.4, r * 0.18, 0, TAU); g.fill();
  SP.coal = c; return c;
}
function coalDot(ctx, x, y, r) { ctx.drawImage(coalSprite(), x - r, y - r, r * 2, r * 2); }

// ---------------------------------------------------------------- 描画：小物
function drawTwig(ctx, x, y, ang, len, seed, wig, ice) {
  const r = mkRng(seed);
  const pts = [[x, y]];
  let a = ang, px = x, py = y;
  for (let i = 0; i < 4; i++) {
    a += (r() - 0.5) * 0.4 + wig * 0.06;
    px += Math.cos(a) * len / 4; py += Math.sin(a) * len / 4;
    pts.push([px, py]);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const col = ice ? 'rgba(214,232,250,0.9)' : '#4b3427', hi = ice ? 'rgba(255,255,255,0.9)' : 'rgba(150,110,80,0.7)';
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.4, len * 0.085 * (1 - i * 0.17));
    ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
  }
  ctx.strokeStyle = col;
  // 枝分かれ
  const f1 = pts[2], fa = Math.atan2(pts[2][1] - pts[1][1], pts[2][0] - pts[1][0]) + (r() < 0.5 ? -0.75 : 0.75);
  ctx.lineWidth = Math.max(1, len * 0.035);
  ctx.beginPath(); ctx.moveTo(f1[0], f1[1]); ctx.lineTo(f1[0] + Math.cos(fa) * len * 0.28, f1[1] + Math.sin(fa) * len * 0.28); ctx.stroke();
  // 指
  const tp = pts[4], ta = Math.atan2(pts[4][1] - pts[3][1], pts[4][0] - pts[3][0]);
  ctx.lineWidth = Math.max(1, len * 0.03);
  for (const d of [-0.6, 0.05, 0.6]) {
    const l = len * (0.12 + r() * 0.06);
    ctx.beginPath(); ctx.moveTo(tp[0], tp[1]); ctx.lineTo(tp[0] + Math.cos(ta + d) * l, tp[1] + Math.sin(ta + d) * l); ctx.stroke();
  }
  ctx.strokeStyle = hi; ctx.lineWidth = Math.max(0.6, len * 0.018);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1] - len * 0.02); ctx.lineTo(pts[2][0], pts[2][1] - len * 0.02); ctx.stroke();
  return tp;
}
function drawCarrot(ctx, bx, by, tx, ty, w, kind) {
  const ang = Math.atan2(ty - by, tx - bx), len = Math.hypot(tx - bx, ty - by);
  ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
  if (kind === 'icicle') {
    ctx.fillStyle = 'rgba(214,232,250,0.85)';
    ctx.beginPath(); ctx.moveTo(0, -w); ctx.lineTo(len, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(0, -w * 0.5, len * 0.7, w * 0.2);
  } else {
    const g = ctx.createLinearGradient(0, -w, 0, w);
    g.addColorStop(0, '#f39a4a'); g.addColorStop(0.5, '#e2752a'); g.addColorStop(1, '#b4521a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, -w); ctx.quadraticCurveTo(len * 0.5, -w * 0.6, len, 0); ctx.quadraticCurveTo(len * 0.5, w * 0.6, 0, w);
    ctx.quadraticCurveTo(-w * 0.35, 0, 0, -w); ctx.fill();
    ctx.strokeStyle = 'rgba(140,60,20,0.45)'; ctx.lineWidth = Math.max(0.8, w * 0.12);
    for (let i = 1; i < 4; i++) { const x = len * i / 4.5, hw = w * (1 - i / 4.5) * 0.8; ctx.beginPath(); ctx.moveTo(x, -hw); ctx.lineTo(x + w * 0.2, -hw * 0.2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,220,170,0.5)'; ctx.beginPath(); ctx.ellipse(len * 0.3, -w * 0.4, len * 0.22, w * 0.12, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function drawHatAt(ctx, hv, x, y, width, ang) {
  const sp = hatSprite(hv);
  const base = HATS[hv].kind === 'tophat' ? 160 : 200;
  const k = width / base / sp.s;
  setLocal(ctx, x, y, ang, k, k);
  ctx.drawImage(sp.c, -sp.ax, -sp.ay);
  resetT(ctx);
}
function scarfBand(ctx, sc, nx, ny, w, bt, p) {
  const base = hex2rgb(sc.col);
  const N = 14;
  const top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N * Math.PI;
    const x = nx + Math.cos(t) * w / 2, y = ny + Math.sin(t) * w * 0.14;
    top.push([x, y - bt / 2]); bot.push([x, y + bt / 2 + Math.sin(t) * bt * 0.08]);
  }
  ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
  for (let i = 1; i <= N; i++) ctx.lineTo(top[i][0], top[i][1]);
  for (let i = N; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(nx - w / 2, 0, nx + w / 2, 0);
  const dk = rgbStr(mixRGB(base, [10, 10, 25], 0.45)), lt = rgbStr(mixRGB(base, [255, 255, 255], 0.12));
  g.addColorStop(0, dk); g.addColorStop(0.3, lt); g.addColorStop(0.6, sc.col); g.addColorStop(1, dk);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  const dkS = rgbStr(mixRGB(base, [10, 10, 25], 0.5), 0.5), ltS = rgbStr(mixRGB(base, [255, 255, 255], 0.3), 0.4);
  const cols = Math.max(6, Math.round(w / Math.max(5, bt * 0.28)));
  for (let i = 0; i < cols; i++) {
    const t = (i + 0.5) / cols * Math.PI;
    const x = nx + Math.cos(t) * w / 2, y0 = ny + Math.sin(t) * w * 0.14;
    if (sc.col2) {
      if (sc.nordic) { if (i % 2 === 0) { ctx.fillStyle = sc.col2; ctx.fillRect(x - bt * 0.08, y0 - bt * 0.08, bt * 0.16, bt * 0.16); ctx.fillRect(x - bt * 0.05, y0 - bt * 0.38, bt * 0.1, bt * 0.08); ctx.fillRect(x - bt * 0.05, y0 + bt * 0.3, bt * 0.1, bt * 0.08); } }
      else if (i % 4 < 2) { ctx.fillStyle = sc.col2; ctx.fillRect(x - w / cols * 0.5, y0 - bt, w / cols * Math.abs(Math.sin(t)) + 1, bt * 2); }
    }
    for (let r = -1; r <= 1; r++) knitV(ctx, x, y0 + r * bt * 0.3, Math.max(3, bt * 0.25), dkS, ltS);
  }
  ctx.restore();
  return { top, bot };
}
function scarfTail(ctx, sc, rope, bt) {
  const base = hex2rgb(sc.col);
  const n = rope.length;
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = rope[Math.max(0, i - 1)], b = rope[Math.min(n - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    const w = bt * 0.5 * (1 - i / n * 0.12);
    left.push([rope[i].x - dy / l * w, rope[i].y + dx / l * w]); right.push([rope[i].x + dy / l * w, rope[i].y - dx / l * w]);
  }
  ctx.beginPath(); ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fillStyle = sc.col; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = rgbStr(mixRGB(base, [10, 10, 25], 0.3), 0.35); ctx.fillRect(rope[0].x, rope[0].y - 400, 400, 800);
  const dkS = rgbStr(mixRGB(base, [10, 10, 25], 0.5), 0.5), ltS = rgbStr(mixRGB(base, [255, 255, 255], 0.3), 0.4);
  for (let i = 0; i < n - 1; i++) {
    for (let t = 0; t < 1; t += 0.34) {
      const x = lerp(rope[i].x, rope[i + 1].x, t), y = lerp(rope[i].y, rope[i + 1].y, t);
      if (sc.col2 && !sc.nordic && (i % 2 === 0)) { ctx.fillStyle = sc.col2; ctx.fillRect(x - bt, y - bt * 0.12, bt * 2, bt * 0.24); }
      if (sc.nordic && t < 0.1) { ctx.fillStyle = sc.col2; ctx.fillRect(x - bt * 0.08, y - bt * 0.08, bt * 0.16, bt * 0.16); }
      knitV(ctx, x - bt * 0.18, y, Math.max(3, bt * 0.22), dkS, ltS);
      knitV(ctx, x + bt * 0.18, y, Math.max(3, bt * 0.22), dkS, ltS);
    }
  }
  ctx.restore();
  // ふさ
  const e = rope[n - 1], pe = rope[n - 2];
  const ea = Math.atan2(e.y - pe.y, e.x - pe.x);
  ctx.strokeStyle = sc.col; ctx.lineWidth = Math.max(1, bt * 0.07); ctx.lineCap = 'round';
  for (let k = -3; k <= 3; k++) {
    const ox = e.x - Math.sin(ea) * bt * 0.12 * k, oy = e.y + Math.cos(ea) * bt * 0.12 * k;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(ea) * bt * 0.4, oy + Math.sin(ea) * bt * 0.4); ctx.stroke();
  }
}
function updateRope(it, ax, ay, segL, dt, gscale) {
  if (!it.rope || it.rope.length !== 6) {
    it.rope = [];
    for (let i = 0; i < 6; i++) it.rope.push({ x: ax + i * 0.15 * segL, y: ay + i * segL, px: ax, py: ay + i * segL });
  }
  const R = it.rope;
  R[0].x = ax; R[0].y = ay; R[0].px = ax; R[0].py = ay;
  const wind = (G.W.wind * 0.6 + G.W.gust * 3.2) * 900 * gscale;
  for (let i = 1; i < R.length; i++) {
    const n = R[i];
    const vx = (n.x - n.px) * 0.92, vy = (n.y - n.py) * 0.92;
    n.px = n.x; n.py = n.y;
    n.x += vx + (wind + Math.sin(G.t * 3 + i) * 60 * G.W.gust) * dt * dt * i * 0.4;
    n.y += vy + 1400 * gscale * dt * dt;
  }
  for (let it2 = 0; it2 < 3; it2++) {
    for (let i = 1; i < R.length; i++) {
      const a = R[i - 1], b = R[i];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
      const diff = (d - segL) / d;
      if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
      else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
    }
  }
}

// ---------------------------------------------------------------- 飾りの位置（描画と「飛んでいく先」で共用）
const easeOutBack = t => { const c = 1.9; t = clamp(t, 0, 1) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const easeOutBounce = t => { t = clamp(t, 0, 1); const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };
function attachGrow(it, dur) { if (!it || it.attT === undefined) return 1; return clamp((G.t - it.attT) / (dur || 0.5), 0, 1); }
function neckPose(L) {
  const h = L.head;
  if (L.n >= 2) { const b = L.parts[L.n - 2]; return { x: h.cx, y: h.cy + h.ry * 0.8, w: Math.min(h.rx * 2.1, b.rx * 1.95), bt: h.R * 0.44 }; }
  return { x: h.cx, y: h.cy + h.ry * 0.5, w: h.rx * 1.75, bt: h.R * 0.34 };
}
function hatPose(st, L, hv) {
  const h = L.head, kind = HATS[hv].kind;
  return { x: h.cx, y: h.cy - h.ry * (kind === 'tophat' ? 0.72 : 0.3), w: kind === 'tophat' ? h.rx * 1.25 : h.rx * 2.02 };
}
function shoulderPose(L, side) {
  const ap = L.armPart, s = side === 'armR' ? 1 : -1;
  return { x: ap.cx + s * Math.cos(-0.5) * ap.rx * 0.9, y: ap.cy + Math.sin(-0.5) * ap.ry * 0.9, len: ap.R * 0.9 + 14 * L.p };
}
function buttonPose(st, L, k) {
  const bodyParts = L.n >= 2 ? L.parts.slice(0, L.n - 1).reverse() : [];
  let q, yk;
  if (L.n === 1) { q = L.parts[0]; yk = 0.5 + k * 0.18; }
  else if (bodyParts.length === 1 || k < 3) { q = bodyParts[0]; yk = -0.38 + k * 0.36; }
  else { q = bodyParts[1]; yk = -0.3 + (k - 3) * 0.36; }
  return { x: q.cx + st.face.gx * q.R * 0.12, y: q.cy + yk * q.ry, r: q.R * 0.085, R: q.R };
}
function nosePose(st, L) {
  const h = L.head, R = h.R, F = st.face;
  return { x: h.cx + F.gx * R * 0.26, y: h.cy + R * 0.07 + F.gy * R * 0.08, len: R * 0.55, R };
}
// 飛んでいく先の見た目の位置・大きさ
function slotPose(st, slot, it) {
  const L = st.L || layoutStack(st);
  if (slot === 'hat') { const P = hatPose(st, L, it.v); return { x: P.x, y: P.y, w: P.w, ang: 0 }; }
  if (slot === 'scarf') { const N = neckPose(L); return { x: N.x, y: N.y, w: N.w, ang: 0 }; }
  if (slot === 'nose') { const N = nosePose(st, L); return { x: N.x + N.len * 0.3, y: N.y, w: N.len, ang: 0 }; }
  if (slot === 'armL' || slot === 'armR') { const S = shoulderPose(L, slot); const s = slot === 'armR' ? 1 : -1; return { x: S.x + s * S.len * 0.45, y: S.y - S.len * 0.15, w: S.len, ang: slot === 'armR' ? -0.3 : Math.PI + 0.3 }; }
  const B = buttonPose(st, L, Math.min(st.items.buttons.length, 4));
  return { x: B.x, y: B.y, w: B.r * 2, ang: 0 };
}
// 飾りの段階（6つの雪の結晶）
const PETALS = ['armL', 'scarf', 'hat', 'nose', 'buttons', 'armR'];
function petalFilled(st, k) { const I = st.items; return k === 'buttons' ? I.buttons.length > 0 : !!I[k]; }
function dressCount(st) { let n = 0; for (const k of PETALS) if (petalFilled(st, k)) n++; return n; }
function drawProgressRing(ctx, st, L) {
  const b = L.parts[0], p = L.p;
  const rx = b.rx * 1.2 + 34 * p, ry = rx * 0.3;
  if (st.complete) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.22 + 0.08 * Math.sin(G.t * 2 + st.id);
    ctx.drawImage(softDot('#ffd890', 64, 0.2), st.x - rx * 1.1, st.y - ry * 0.9, rx * 2.2, ry * 2.2);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  const cr = crystalSprite(), cd = crystalSprite(true);
  const done = st.complete;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.06 + 0.88 * i / 5);
    const x = st.x + Math.cos(a) * rx * -1, y = st.y + Math.sin(a) * ry + 4 * p;
    const filled = petalFilled(st, PETALS[i]);
    const ft = st.petalT ? st.petalT[i] : undefined;
    const pop = filled && ft !== undefined ? easeOutBack(clamp((G.t - ft) / 0.6, 0, 1)) : 1;
    const s = (16 + 16 * p) * (filled ? 1.05 * pop : 0.82);
    if (filled) {
      const tw = 0.75 + 0.25 * Math.sin(G.t * 3 + i * 1.3 + st.id);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (done ? 0.55 : 0.4) * tw;
      ctx.drawImage(softDot('#ffd890', 64, 0.15), x - s * 1.6, y - s * 0.9, s * 3.2, s * 1.8);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.95;
      setLocal(ctx, x, y, G.t * 0.3 + i, 1, 0.55);
      ctx.drawImage(cr, -s, -s, s * 2, s * 2);
      resetT(ctx);
    } else {
      ctx.globalAlpha = 0.5;
      setLocal(ctx, x, y, i * 0.5, 1, 0.55);
      ctx.drawImage(cd, -s, -s, s * 2, s * 2);
      resetT(ctx);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- 描画：雪だるま全体
function drawStack(ctx, st) {
  const L = st.L || layoutStack(st);
  if (isChar(st)) drawProgressRing(ctx, st, L);
  drawShadow(ctx, st, L);
  const I = st.items, A = st.A;
  for (let i = 0; i < L.n; i++) {
    drawPart(ctx, st.parts[i], L.parts[i]);
    if (i === 0) drawSnowLip(ctx, st, L);
  }
  if (!isChar(st)) { if (st.hoverGlow) drawGlow(ctx, L); return; }
  // ボタン
  I.buttons.forEach((b, k) => {
    const B = buttonPose(st, L, k), g = easeOutBack(attachGrow(b, 0.45));
    if (g <= 0.01) return;
    if (b.kind === 'cone') pinecone(ctx, B.x, B.y, B.R * 0.008 * g, 0.2);
    else coalDot(ctx, B.x, B.y, B.r * g);
  });
  // 腕（にょきっと生える）
  const wig = Math.sin(G.t * 9 + st.id) * (st.emo === 'joy' || st.emo === 'delight' ? 1 : 0.2);
  for (const side of ['armR', 'armL']) {
    const it = I[side]; if (!it) continue;
    const S = shoulderPose(L, side);
    const g = easeOutBack(attachGrow(it, 0.55));
    const grow = attachGrow(it, 0.55) < 1 ? Math.sin(G.t * 30) * 0.15 * (1 - attachGrow(it, 0.55)) : 0;
    const ang = side === 'armR' ? -A.armR + grow : Math.PI + A.armL - grow;
    it.tip = drawTwig(ctx, S.x, S.y, ang, Math.max(2, S.len * (it.kind === 'icicle' ? 0.8 : 1) * g), it.seed + (side === 'armL' ? 7 : 0), side === 'armR' ? wig : -wig, it.kind === 'icicle');
  }
  // マフラー（くるっと巻きつく）
  const h = L.head;
  if (I.scarf) {
    const sc = SCARVES[I.scarf.v];
    const N = neckPose(L);
    const g = attachGrow(I.scarf, 0.6);
    const w = N.w * (0.35 + 0.65 * easeOutBack(g)), bt = N.bt;
    scarfBand(ctx, sc, N.x, N.y, w, bt, L.p);
    const ax = N.x - w * 0.2, ay = N.y + bt * 0.35;
    updateRope(I.scarf, ax, ay, bt * 0.7 * Math.max(0.15, g), G.dt, L.p);
    if (g < 1) for (const n of I.scarf.rope) n.px -= Math.sin(G.t * 20) * 2 * (1 - g);
    scarfTail(ctx, sc, I.scarf.rope, bt);
    ctx.fillStyle = sc.col;
    ctx.beginPath(); ctx.ellipse(ax, ay - bt * 0.15, bt * 0.42, bt * 0.36, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(ax - bt * 0.12, ay - bt * 0.25, bt * 0.2, bt * 0.12, 0, 0, TAU); ctx.fill();
  }
  // 顔
  drawFace(ctx, st, L);
  if (I.nose) drawNose(ctx, st, L, I.nose);
  // 帽子（ぽすっと乗る）
  if (I.hat) {
    const hv = I.hat.v;
    const P = hatPose(st, L, hv);
    const g = attachGrow(I.hat, 0.55);
    const slip = A.hatSlip + maxSlump(st) * 0.25;
    const ang = L.lean * 0.6 + (I.hat.tilt || 0) + Math.sin(G.t * 2 + st.id) * 0.01 + (A.hatSpin || 0);
    const kind = HATS[hv].kind;
    const drop = (1 - easeOutBounce(g)) * h.ry * 0.7;
    const squash = 1 + 0.16 * Math.sin(g * Math.PI) * (g > 0.3 ? 1 : 0);
    const wid = P.w * squash;
    const hy = P.y + slip * h.ry * 0.5 - A.hatHop * L.p - drop;
    drawHatAt(ctx, hv, h.cx + Math.sin(ang) * h.ry * 0.3, hy, wid, ang);
    if (st.snowCap > 0.05) {
      const top = kind === 'beanie' ? hy - wid * 0.6 : hy - wid * (kind === 'tophat' ? 1.2 : 0.75);
      snowCapDraw(ctx, h.cx, top + wid * 0.08, wid * (kind === 'beanie' ? 0.32 : 0.6), st.snowCap);
    }
  } else if (st.snowCap > 0.05) snowCapDraw(ctx, h.cx, h.cy - h.ry * 0.94, h.rx * 0.7, st.snowCap);
  // 完成した雪だるまの星
  if (st.complete) {
    const ph = (G.t * 0.5 + st.id * 0.37) % 1;
    if (ph < 0.35) {
      const k = ph / 0.35, s = (10 + 10 * L.p) * Math.sin(k * Math.PI);
      const sx = h.cx + h.rx * 0.9, sy = h.cy - h.ry * 1.7;
      ctx.fillStyle = 'rgba(255,240,190,0.95)';
      ctx.beginPath(); ctx.moveTo(sx, sy - s); ctx.quadraticCurveTo(sx, sy, sx + s, sy); ctx.quadraticCurveTo(sx, sy, sx, sy + s); ctx.quadraticCurveTo(sx, sy, sx - s, sy); ctx.quadraticCurveTo(sx, sy, sx, sy - s); ctx.fill();
    }
  }
  if (st.hoverGlow) drawGlow(ctx, L);
}
function snowCapDraw(ctx, x, y, w, k) {
  const g = ctx.createLinearGradient(0, y - w * 0.3 * k, 0, y + 2);
  g.addColorStop(0, '#fbfcfe'); g.addColorStop(1, '#c7d2e6');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y, w * (0.6 + 0.4 * k), w * 0.28 * k + 1, 0, Math.PI, TAU); ctx.fill();
}
function drawGlow(ctx, L) {
  const h = L.head;
  const k = 0.5 + 0.5 * Math.sin(G.t * 8);
  ctx.strokeStyle = 'rgba(255,240,190,' + (0.35 + 0.35 * k) + ')'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(h.cx, h.cy, h.rx * 1.12, h.ry * 1.12, 0, 0, TAU); ctx.stroke();
}
function drawFace(ctx, st, L) {
  const h = L.head, F = st.face, R = h.R;
  const hx = h.cx + F.gx * R * 0.2, hy = h.cy + F.gy * R * 0.1;
  const es = R * 0.1 * F.size;
  // ほっぺ
  if (F.blush > 0.03) {
    ctx.globalAlpha = Math.min(1, F.blush) * 0.85;
    const sp = softDot(st.emo === 'angry' || st.emo === 'grumble' ? '#e8404c' : '#f0849a', 64, 0.3);
    for (const s of [-1, 1]) ctx.drawImage(sp, hx + s * R * 0.47 - R * 0.17, hy + R * 0.17 - R * 0.11, R * 0.34, R * 0.22);
    ctx.globalAlpha = 1;
  }
  const coal = '#1c1b22';
  for (const s of [-1, 1]) {
    const x = hx + s * R * 0.3 * (1 - F.gx * s * 0.12), y = hy - R * 0.1;
    if (F.swirl > 0.5) {
      ctx.strokeStyle = coal; ctx.lineWidth = Math.max(1, es * 0.35); ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = i * 0.7 + G.t * 9 * s, r = es * 1.3 * i / 16; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      ctx.stroke(); continue;
    }
    const open = F.eye * (1 - st.blink) * (s > 0 && F.wink ? 0 : 1);
    if (st.emo === 'love' && open > 0.2) {
      heartPath(ctx, x, y + es * 0.2, es * 1.5); ctx.fillStyle = '#d8394f'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(x - es * 0.4, y - es * 0.2, es * 0.25, 0, TAU); ctx.fill();
    } else if (F.happy > 0.5 && open > 0.2) {
      ctx.strokeStyle = coal; ctx.lineWidth = Math.max(1.2, es * 0.62); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y + es * 0.55, es * 1.05, Math.PI + 0.45, TAU - 0.45); ctx.stroke();
    } else if (open < 0.2) {
      ctx.strokeStyle = coal; ctx.lineWidth = Math.max(1.2, es * 0.5); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y - es * 0.35, es * 1.0, 0.35, Math.PI - 0.35); ctx.stroke();
    } else {
      const eh = es * (0.35 + 0.72 * open);
      ctx.drawImage(coalSprite(), x - es * 1.05, y - eh * 1.05, es * 2.1, eh * 2.1);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(x - es * 0.32 + F.gx * es * 0.3, y - es * 0.35 * open, es * 0.26, 0, TAU); ctx.fill();
    }
    if (F.brow > 0.05) {
      ctx.globalAlpha = Math.min(1, F.brow);
      ctx.strokeStyle = coal; ctx.lineWidth = Math.max(1.6, es * 0.62); ctx.lineCap = 'round';
      const by = y - es * (1.9 + (F.browA < 0 ? -F.browA * 0.5 : 0));
      const tilt = F.browA * 0.5 * s;
      ctx.beginPath();
      ctx.moveTo(x - es * 1.3, by + Math.sin(tilt) * es * 1.5);
      ctx.lineTo(x + es * 1.3, by - Math.sin(tilt) * es * 1.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // 涙・汗
  if (st.emo === 'sad' || st.emo === 'reach') {
    for (const s of [-1, 1]) {
      const k = (G.t * 0.9 + (s > 0 ? 0.5 : 0)) % 1;
      const x = hx + s * R * 0.3, y = hy - R * 0.02 + k * R * 0.32;
      ctx.globalAlpha = 0.9 * (1 - k * 0.5);
      ctx.fillStyle = '#9fcaf2';
      ctx.beginPath(); ctx.moveTo(x, y - es * 0.9); ctx.quadraticCurveTo(x + es * 0.7, y + es * 0.2, x, y + es * 0.6); ctx.quadraticCurveTo(x - es * 0.7, y + es * 0.2, x, y - es * 0.9); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - es * 0.15, y, es * 0.15, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  if (st.emo === 'fear' || st.emo === 'worried') {
    const x = hx + R * 0.62, y = hy - R * 0.38 + Math.sin(G.t * 3) * R * 0.03;
    ctx.fillStyle = 'rgba(170,210,245,0.9)';
    ctx.beginPath(); ctx.moveTo(x, y - es * 1.2); ctx.quadraticCurveTo(x + es * 0.9, y + es * 0.3, x, y + es * 0.8); ctx.quadraticCurveTo(x - es * 0.9, y + es * 0.3, x, y - es * 1.2); ctx.fill();
  }
  // 口
  const my = hy + R * 0.36, mw = R * 0.46;
  if (F.open > 0.45) {
    ctx.fillStyle = '#2a2530';
    ctx.beginPath(); ctx.ellipse(hx, my - R * 0.02, R * (0.07 + F.open * 0.05) * (F.mouth > 0.5 ? 1.5 : 1), R * 0.1 * F.open, 0, 0, TAU); ctx.fill();
    if (F.mouth > 0.5) { ctx.fillStyle = '#d26a78'; ctx.beginPath(); ctx.ellipse(hx, my + R * 0.04 * F.open, R * 0.06, R * 0.03 * F.open, 0, 0, TAU); ctx.fill(); }
  } else {
    const n = 6, cur = F.mouth * R * 0.17;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) * 2 - 1;
      let x = hx + t * mw * 0.5, y = my + cur * (1 - t * t) - cur * 0.4;
      if (st.emo === 'fear') y += Math.sin(t * 6 + G.t * 20) * R * 0.015;
      coalDot(ctx, x, y, R * 0.034 * (1 - Math.abs(t) * 0.15));
    }
  }
  // 吹き出し
  if (st.bubble) drawBubble(ctx, st, L);
}
function drawNose(ctx, st, L, it) {
  const h = L.head, R = h.R, F = st.face;
  const N = nosePose(st, L), bx = N.x, by = N.y;
  const g = easeOutBack(attachGrow(it, 0.45));
  if (it.kind === 'cone') { pinecone(ctx, bx, by, R * 0.012 * g, 1.4 + F.gx * 0.5); return; }
  const len = R * 0.55 * (it.len || 1) * g;
  const dir = clamp(F.gx * 1.7 + (it.side || 0.5), -1, 1);
  const tx = bx + dir * len, ty = by + len * 0.12;
  drawCarrot(ctx, bx, by, tx, ty, R * 0.12, it.kind);
}
function drawBubble(ctx, st, L) {
  const b = st.bubble;
  const k = clamp(b.t / 0.25, 0, 1) * clamp((b.dur - b.t) / 0.3, 0, 1);
  if (k <= 0) return;
  const h = L.head;
  const s = Math.max(84, h.R * 1.0) * (0.6 + 0.4 * k);
  const side = st.x > 1300 ? -1 : 1;
  const x = h.cx + side * (h.rx * 0.9 + s * 0.5), y = h.cy - h.ry - s * 0.55 + Math.sin(G.t * 2) * 3;
  ctx.globalAlpha = k;
  ctx.fillStyle = 'rgba(255,255,255,0.93)';
  ctx.strokeStyle = 'rgba(150,165,205,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.moveTo(x + Math.cos(a) * s * 0.42 + s * 0.2, y + Math.sin(a) * s * 0.3); ctx.arc(x + Math.cos(a) * s * 0.42, y + Math.sin(a) * s * 0.3, s * 0.2, 0, TAU); }
  ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y, s * 0.5, s * 0.38, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x - side * s * 0.45, y + s * 0.42, s * 0.08, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x - side * s * 0.62, y + s * 0.58, s * 0.05, 0, TAU); ctx.fill(); ctx.stroke();
  drawIcon(ctx, b.icon, x, y, s * 0.78);
  ctx.globalAlpha = 1;
}
function drawIcon(ctx, ic, x, y, s) {
  switch (ic.t) {
    case 'hat': drawHatAt(ctx, ic.v, x, y + s * 0.25, s * 0.75, 0); break;
    case 'scarf': { const sp = scarfGroundSprite(ic.v); const k = s / 220 / sp.s * 1.6; setLocal(ctx, x, y, -0.2, k, k); ctx.drawImage(sp.c, -sp.ax, -sp.ay); resetT(ctx); break; }
    case 'carrot': drawCarrot(ctx, x - s * 0.35, y, x + s * 0.4, y + s * 0.1, s * 0.13); break;
    case 'twig': drawTwig(ctx, x - s * 0.4, y + s * 0.1, -0.3, s * 0.85, 5, 0, false); break;
    case 'heart': heartPath(ctx, x, y + s * 0.1, s * 0.45); ctx.fillStyle = '#e2566a'; ctx.fill(); break;
    case 'sun':
      ctx.fillStyle = '#ffc94a'; ctx.beginPath(); ctx.arc(x, y, s * 0.22, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffb53a'; ctx.lineWidth = s * 0.06;
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s * 0.3, y + Math.sin(a) * s * 0.3); ctx.lineTo(x + Math.cos(a) * s * 0.42, y + Math.sin(a) * s * 0.42); ctx.stroke(); }
      break;
    case 'flake': ctx.drawImage(crystalSprite(), x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8); ctx.globalCompositeOperation = 'source-atop'; ctx.globalCompositeOperation = 'source-over'; break;
    case 'moon':
      ctx.fillStyle = '#f5df8a'; ctx.beginPath(); ctx.arc(x, y, s * 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.93)'; ctx.beginPath(); ctx.arc(x + s * 0.14, y - s * 0.08, s * 0.26, 0, TAU); ctx.fill(); break;
    case 'ball': ctx.drawImage(sphereSprite(false), x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.6); break;
    case 'bird': drawBirdIcon(ctx, x, y, s * 0.5); break;
    case 'note': ctx.fillStyle = '#5b6fa8'; ctx.beginPath(); ctx.ellipse(x - s * 0.1, y + s * 0.15, s * 0.14, s * 0.1, -0.4, 0, TAU); ctx.fill(); ctx.fillRect(x + s * 0.02, y - s * 0.3, s * 0.05, s * 0.45); break;
    case 'snowman': ctx.drawImage(sphereSprite(false), x - s * 0.25, y - s * 0.05, s * 0.5, s * 0.5); ctx.drawImage(sphereSprite(false), x - s * 0.17, y - s * 0.35, s * 0.34, s * 0.34); break;
  }
}
function drawBirdIcon(ctx, x, y, s) {
  ctx.fillStyle = '#6d7488'; ctx.beginPath(); ctx.ellipse(x, y, s * 0.5, s * 0.4, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d6604d'; ctx.beginPath(); ctx.ellipse(x - s * 0.08, y + s * 0.12, s * 0.36, s * 0.26, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1e1d22'; ctx.beginPath(); ctx.ellipse(x - s * 0.3, y - s * 0.22, s * 0.22, s * 0.18, 0, 0, TAU); ctx.fill();
}

// ---------------------------------------------------------------- 当たり判定
function hitStack(st, x, y) {
  const L = st.L || layoutStack(st);
  const I = st.items, h = L.head;
  if (isChar(st)) {
    if (I.hat) {
      const top = h.cy - h.ry * 0.3 - h.rx * 2.02 * 0.9;
      if (Math.abs(x - h.cx) < h.rx * 1.05 && y > top - 20 * L.p && y < h.cy - h.ry * 0.35) return { zone: 'hat' };
    }
    if (I.nose) { const nx = h.cx + st.face.gx * h.R * 0.26 + h.R * 0.2, ny = h.cy + h.R * 0.07; if (Math.hypot(x - nx, y - ny) < Math.max(22, h.R * 0.32)) return { zone: 'nose' }; }
    for (const side of ['armL', 'armR']) {
      const it = I[side];
      if (it && it.tip) {
        const ap = L.armPart;
        const sx = ap.cx + (side === 'armR' ? 1 : -1) * ap.rx * 0.78, sy = ap.cy - ap.ry * 0.43;
        const tx = it.tip[0], ty = it.tip[1];
        const dx = tx - sx, dy = ty - sy, l2 = dx * dx + dy * dy;
        const t = clamp(((x - sx) * dx + (y - sy) * dy) / l2, 0.25, 1);
        if (Math.hypot(x - (sx + dx * t), y - (sy + dy * t)) < Math.max(22, ap.R * 0.18)) return { zone: side };
      }
    }
    if (I.scarf && L.n >= 1) {
      const ny = L.n >= 2 ? h.cy + h.ry * 0.78 : h.cy + h.ry * 0.5;
      if (Math.abs(y - ny) < h.R * 0.3 && Math.abs(x - h.cx) < h.rx) return { zone: 'scarf' };
    }
  }
  for (let i = L.n - 1; i >= 0; i--) {
    const q = L.parts[i];
    const dx = (x - q.cx) / (q.rx + 6), dy = (y - q.cy) / (q.ry + 6);
    if (dx * dx + dy * dy <= 1) return { zone: i === L.n - 1 && isChar(st) ? 'head' : 'body', part: i };
  }
  return null;
}

// ---------------------------------------------------------------- 感情
const EMO = {
  idle: { eye: 1, happy: 0, mouth: 0.4, open: 0, brow: 0, browA: 0, blush: 0.25, size: 1 },
  joy: { eye: 1, happy: 1, mouth: 0.95, open: 0.2, brow: 0, browA: 0, blush: 0.6, size: 1 },
  delight: { eye: 1, happy: 1, mouth: 1, open: 0.75, brow: 0.3, browA: -0.4, blush: 0.95, size: 1 },
  laugh: { eye: 1, happy: 1, mouth: 1, open: 0.8, brow: 0, browA: 0, blush: 0.7, size: 1 },
  giggle: { eye: 1, happy: 1, mouth: 0.9, open: 0.3, brow: 0, browA: 0, blush: 0.7, size: 1 },
  hello: { eye: 1, happy: 0.6, mouth: 0.8, open: 0.5, brow: 0, browA: 0, blush: 0.4, size: 1 },
  sad: { eye: 0.75, happy: 0, mouth: -0.9, open: 0, brow: 0.9, browA: -1, blush: 0.1, size: 0.95 },
  angry: { eye: 0.8, happy: 0, mouth: -0.6, open: 0.1, brow: 1, browA: 1, blush: 1.1, size: 0.95 },
  grumble: { eye: 0.6, happy: 0, mouth: -0.4, open: 0, brow: 0.8, browA: 0.6, blush: 0.6, size: 0.95 },
  surprise: { eye: 1, happy: 0, mouth: 0, open: 0.95, brow: 0.9, browA: -0.6, blush: 0.3, size: 1.4 },
  fear: { eye: 1, happy: 0, mouth: -0.3, open: 0.2, brow: 0.8, browA: -0.8, blush: 0.05, size: 1.15 },
  worried: { eye: 0.9, happy: 0, mouth: -0.35, open: 0, brow: 0.7, browA: -0.7, blush: 0.1, size: 1.05 },
  sleepy: { eye: 0.35, happy: 0, mouth: 0.2, open: 0, brow: 0, browA: 0, blush: 0.3, size: 1 },
  sleep: { eye: 0, happy: 0, mouth: 0.3, open: 0, brow: 0, browA: 0, blush: 0.25, size: 1 },
  yawn: { eye: 0.1, happy: 0, mouth: 0, open: 1, brow: 0, browA: 0, blush: 0.25, size: 1 },
  love: { eye: 1, happy: 1, mouth: 0.8, open: 0, brow: 0, browA: 0, blush: 1.1, size: 1 },
  dizzy: { eye: 1, happy: 0, mouth: 0.1, open: 0.4, brow: 0, browA: 0, blush: 0.4, size: 1 },
  proud: { eye: 0.55, happy: 0, mouth: 0.75, open: 0, brow: 0.4, browA: 0.2, blush: 0.4, size: 1 },
  wake: { eye: 1, happy: 0, mouth: 0.4, open: 0.4, brow: 0.5, browA: -0.5, blush: 0.3, size: 1.2 },
  peek: { eye: 0.8, happy: 0, mouth: 0.2, open: 0, brow: 0, browA: 0, blush: 0.25, size: 1 },
  sneeze: { eye: 0.2, happy: 0, mouth: 0, open: 0.8, brow: 0.5, browA: -0.3, blush: 0.6, size: 1 },
  hum: { eye: 0.2, happy: 0.6, mouth: 0.6, open: 0.45, brow: 0, browA: 0, blush: 0.5, size: 1 },
  catch: { eye: 1, happy: 0.6, mouth: 0.7, open: 0.6, brow: 0, browA: 0, blush: 0.5, size: 1 },
  reach: { eye: 1, happy: 0, mouth: -0.5, open: 0.3, brow: 0.8, browA: -0.8, blush: 0.2, size: 1.1 },
  throw: { eye: 1, happy: 0.5, mouth: 0.6, open: 0.3, brow: 0.4, browA: 0.5, blush: 0.6, size: 1 },
  dance: { eye: 1, happy: 1, mouth: 0.9, open: 0.3, brow: 0, browA: 0, blush: 0.6, size: 1 },
  slide: { eye: 1, happy: 0.5, mouth: 1, open: 0.8, brow: 0.3, browA: -0.4, blush: 0.6, size: 1.2 },
  ooh: { eye: 1, happy: 0, mouth: 0.4, open: 0.7, brow: 0.6, browA: -0.5, blush: 0.4, size: 1.25 },
};
const EMO_SND = { joy: 'joy', delight: 'delight', laugh: 'laugh', giggle: 'giggle', hello: 'hello', sad: 'sad', angry: 'angry', grumble: 'grumble', surprise: 'surprise', fear: 'fear', yawn: 'yawn', love: 'love', dizzy: 'giggle', proud: 'hum', wake: 'wake', sneeze: 'sneeze', hum: 'hum', catch: 'joy', reach: 'sad', slide: 'delight', ooh: 'ooh', throw: 'joy' };

function emote(st, kind, dur, opt) {
  opt = opt || {};
  if (!st.awake && !['wake', 'peek', 'yawn'].includes(kind)) return;
  if (st.emo === kind && st.emoT < 0.3 && !opt.force) return;
  st.emo = kind; st.emoT = 0; st.emoDur = dur || 2;
  if (!opt.quiet && EMO_SND[kind]) Snd.emote(EMO_SND[kind], topPart(st).s, st.x);
  const L = st.L || layoutStack(st), A = st.A, h = L.head;
  const tx = h.cx, ty = h.cy - h.ry;
  switch (kind) {
    case 'joy': case 'hello': A.hv = 200 * st.energy; break;
    case 'delight':
      A.hv = 380 * st.energy;
      for (let i = 0; i < 4; i++) fx('heart', tx + rand(-40, 40) * L.p, ty - 10, { vy: -60 - Math.random() * 40, life: 1.6, size: 10 + 10 * L.p });
      for (let i = 0; i < 6; i++) fx('spark', tx + rand(-70, 70) * L.p, ty + rand(-30, 50) * L.p, { life: 0.7, size: 10 * L.p + 4 });
      break;
    case 'surprise': A.hv = 300; fx('burst', tx, ty - 6, { life: 0.5, size: 26 * L.p + 10 }); break;
    case 'angry':
      fx('anger', tx + h.rx * 0.7, ty + h.ry * 0.2, { life: 1.4, size: 16 * L.p + 8 });
      puff(tx, ty, 3, 26 * L.p, { col: '#e6ecf6' });
      break;
    case 'love': for (let i = 0; i < 3; i++) fx('heart', tx + rand(-30, 30) * L.p, ty, { vy: -50, life: 1.8, size: 9 + 8 * L.p }); break;
    case 'wake':
      A.sqv = -4; A.hv = 160;
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; fx('spark', h.cx + Math.cos(a) * h.rx * 1.3, h.cy + Math.sin(a) * h.ry * 1.3, { life: 0.9, size: 10 * L.p + 5, col: '#fff7d6' }); }
      break;
    case 'sneeze':
      setTimeout(() => { const L2 = st.L; if (!L2) return; puff(L2.head.cx + L2.head.R * 0.4, L2.head.cy + L2.head.R * 0.1, 6, 30 * L2.p); st.A.sqv = 3; st.snowCap = 0; }, 300);
      break;
    case 'dizzy': fx('swirl', tx, ty - 20 * L.p, { life: 1.6, size: 34 * L.p + 10 }); break;
    case 'laugh': case 'giggle': A.hv = 90; break;
  }
}

// ---------------------------------------------------------------- 更新
function baseMood(st) {
  if (!st.awake) return 'sleep';
  if (G.dance && G.dance.members.includes(st)) return 'dance';
  const m = maxSlump(st);
  if (m > 0.6) return 'sad';
  if (G.W.sun > 0.45 && !inShade(st)) return 'worried';
  if (G.W.night > 0.8) return 'sleepy';
  if (st.topHeavy) return 'worried';
  return 'idle';
}
function inShade(st) { return st.x > 1120 && st.y < 920; }

function updateStack(st, dt) {
  const A = st.A, F = st.face;
  // ---- 移動
  if (!st.held) {
    const sp = Math.hypot(st.vx, st.vy);
    if (sp > 2) {
      const ox = st.x, oy = st.y;
      st.x += st.vx * dt; st.y += st.vy * dt;
      const c = clampGround(st.x, st.y); st.x = c[0]; st.y = c[1];
      const pd = puddleAt(st.x, st.y);
      const icy = pd && pd.frozen > 0.5;
      const fr = icy ? 0.5 : (isBall(st) ? 2.6 : 5);
      st.vx *= Math.exp(-dt * fr); st.vy *= Math.exp(-dt * fr);
      if (isBall(st)) rollBall(st, st.x - ox, st.y - oy);
      else if (icy) { if (st.emo !== 'slide') emote(st, 'slide', 1.5); Snd.slide(st.x); }
      collide(st);
    } else { st.vx = 0; st.vy = 0; }
    if (st.z > 0) { st.z = Math.max(0, st.z - dt * 600); if (st.z === 0 && isBall(st)) { Snd.thump(st.parts[0].s, st.x); puff(st.x, st.y, 3, 30 * persp(st.y)); } }
    st.dispScale = approach(st.dispScale, 1, dt * 6);
  }
  if (st.walk && !st.held) {
    const w = st.walk;
    const dx = w.x - st.x, dy = w.y - st.y, d = Math.hypot(dx, dy);
    w.t = (w.t || 0) + dt;
    if (d < 6 || w.t > 8) {
      st.walk = null;
      const it = w.fetch;
      if (it && it.state === 'ground' && Math.hypot(it.x - st.x, it.y - st.y) < 220) {
        attachItem(it, st, it.kind === 'carrot' ? 'head' : 'body', st.x + (it.kind === 'twig' ? (w.side || 1) * 50 : 0));
        logEv('fetch ' + it.kind);
      }
    }
    else {
      A.walkPh += dt * 7;
      const step = Math.min(d, 26 * dt * st.energy);
      st.x += dx / d * step; st.y += dy / d * step;
      A.hop = Math.abs(Math.sin(A.walkPh)) * 10;
      if (Math.sin(A.walkPh) * Math.sin(A.walkPh - dt * 7) < 0) stampPrint(st.x, st.y, persp(st.y), 'hop');
    }
  }
  // ---- 重ならないように少しずつ離れる
  if (!st.held && !st.walk && st.z === 0) {
    const pa = persp(st.y), ra = st.parts[0].s * pa;
    for (const o of G.stacks) {
      if (o === st || o.held) continue;
      const dx = st.x - o.x, dy = (st.y - o.y) * 2.4, d = Math.hypot(dx, dy) || 0.01;
      const md = (ra + o.parts[0].s * persp(o.y)) * 0.86;
      if (d < md) {
        const k = Math.min(1, (md - d) * dt * 2.5);
        const c = clampGround(st.x + dx / d * k, st.y + dy / d * k * 0.3);
        st.x = c[0]; st.y = c[1];
      }
    }
  }
  // ---- 跳ねる・つぶれる
  if (A.hop > 0 || A.hv > 0) {
    A.hv -= 1500 * dt; A.hop += A.hv * dt;
    if (A.hop <= 0) {
      A.hop = 0;
      if (A.hv < -120) { A.sqv -= A.hv * 0.004; if (G.t - st.lastHopPrint > 0.2) { stampPrint(st.x, st.y, persp(st.y), 'hop'); st.lastHopPrint = G.t; } }
      A.hv = 0;
    }
  }
  A.sqv += (1 - A.sq) * 260 * dt; A.sqv *= Math.exp(-dt * 9); A.sq += A.sqv * dt;
  A.sq = clamp(A.sq, 0.75, 1.25);
  A.hatV -= 900 * dt; A.hatHop = Math.max(0, A.hatHop + A.hatV * dt); if (A.hatHop === 0) A.hatV = 0;
  A.hatSlip = approach(A.hatSlip, 0, dt * 0.6);
  if (A.hatSpin) { A.hatSpin *= Math.exp(-dt * (A.hatHop > 0 ? 1.5 : 7)); if (Math.abs(A.hatSpin) < 0.005) A.hatSpin = 0; }
  if (A.tapShake) A.tapShake = Math.max(0, A.tapShake - dt * 2.5);
  // 頭でっかちはぐらぐら
  if (st.topHeavy && !st.held) A.wob = Math.sin(G.t * 2.4 + st.id) * 0.05;
  else A.wob = approach(A.wob, 0, dt * 3);
  // ---- 溶ける
  meltStack(st, dt);
  // ---- 雪が積もる
  st.snowCap = clamp(st.snowCap + dt * (0.005 * G.W.snow + 0.02 * G.W.heavy - 0.06 * G.W.sun), 0, 1);
  if (st.held || A.hop > 4) st.snowCap = Math.max(0, st.snowCap - dt * 0.5);
  if (!isChar(st)) { layoutStack(st); return; }
  // ---- 感情とふるまい
  st.emoT += dt;
  if (st.emoT > st.emoDur) {
    const m = baseMood(st);
    if (st.emo !== m) { st.emo = m; st.emoT = 0; st.emoDur = 4 + Math.random() * 4; }
    else { st.emoT = 0; st.emoDur = 4 + Math.random() * 4; }
  }
  behave(st, dt);
  // 表情を目標へ
  const E = EMO[st.emo] || EMO.idle;
  const kf = 1 - Math.exp(-dt * 10);
  for (const key of ['eye', 'happy', 'mouth', 'open', 'brow', 'browA', 'size']) F[key] = lerp(F[key], E[key], kf);
  F.blush = lerp(F.blush, Math.max(E.blush, Math.min(0.7, st.affection * 0.15)), kf * 0.5);
  F.swirl = st.emo === 'dizzy' ? 1 : 0;
  F.wink = st.emo === 'peek' ? 1 : 0;
  if (st.emo === 'peek') F.eye = 0.8;
  // まばたき
  st.blinkT -= dt;
  if (st.blinkT < 0) { st.blink = 1; st.blinkT = rand(2.5, 5.5); }
  st.blink = Math.max(0, st.blink - dt * 7);
  // 視線
  let tx = null, ty = null;
  if (st.lookAt && st.lookT > 0) { st.lookT -= dt; const o = st.lookAt; tx = o.x; ty = o.y; }
  else if (G.focus && G.t - G.focus.t < 3 && Math.abs(G.focus.x - st.x) < 1100) { tx = G.focus.x; ty = G.focus.y; }
  const h = st.L ? st.L.head : null;
  let gx = Math.sin(G.t * 0.4 + st.id * 1.7) * 0.4, gy = 0.1;
  if (tx !== null && h) { gx = clamp((tx - h.cx) / 380, -1, 1); gy = clamp((ty - h.cy) / 500, -0.8, 0.8); }
  if (st.emo === 'sad') gy = 0.6;
  if (st.emo === 'catch' || st.emo === 'ooh') gy = -0.8;
  F.gx = approach(F.gx, gx, dt * 4); F.gy = approach(F.gy, gy, dt * 4);
  // 吹き出し
  if (st.bubble) { st.bubble.t += dt; if (st.bubble.t > st.bubble.dur) st.bubble = null; }
  A.lean = approach(A.lean, A.leanT, dt * 6);
  A.armL = approach(A.armL, A.armLT, 1 - Math.exp(-dt * 14));
  A.armR = approach(A.armR, A.armRT, 1 - Math.exp(-dt * 14));
  layoutStack(st);
}
function behave(st, dt) {
  const A = st.A, t = st.emoT, e = st.emo;
  const L = st.L || layoutStack(st);
  let aL = 0.3 + Math.sin(G.t * 1.3 + st.id) * 0.06, aR = 0.3 + Math.sin(G.t * 1.1 + st.id * 2) * 0.06, lean = 0, shake = 0;
  const slump = maxSlump(st);
  const h = L.head;
  switch (e) {
    case 'joy': aR = 1.0 + 0.4 * Math.sin(t * 13); aL = 0.75; if (A.hop === 0 && (t % 0.7) < dt) A.hv = 150 * st.energy; break;
    case 'delight': aL = 1.2 + 0.3 * Math.sin(t * 12); aR = 1.2 + 0.3 * Math.sin(t * 12 + 1); if (A.hop === 0 && (t % 0.55) < dt) A.hv = 260 * st.energy; lean = Math.sin(t * 8) * 0.05; break;
    case 'laugh': case 'giggle': A.sqv += Math.sin(t * 34) * 30 * dt; aL = 0.55 + 0.25 * Math.sin(t * 26); aR = 0.55 + 0.25 * Math.sin(t * 26 + 2); break;
    case 'hello': aR = 1.05 + 0.45 * Math.sin(t * 13); break;
    case 'sad':
      aL = aR = -0.75; lean = 0.03;
      if ((t % 0.9) < dt && st.awake) for (const s of [-1, 1]) fx('tear', h.cx + s * h.R * 0.3, st.y + 2, { z: st.y - (h.cy - h.R * 0.05), vx: s * 25, vy: 6, vz: 30, life: 3, w: 0.08, px: st.x + L.parts[0].rx * 0.25, py: st.y + 8 * L.p });
      break;
    case 'angry':
      shake = 1; aL = 0.9 + 0.55 * Math.sin(t * 15); aR = 0.9 + 0.55 * Math.sin(t * 15 + Math.PI);
      if ((t % 0.9) < dt && t > 0.3) fx('anger', h.cx + h.rx * 0.7 * (Math.random() < 0.5 ? 1 : -1), h.cy - h.ry * 0.8, { life: 0.9, size: 14 * L.p + 8 });
      break;
    case 'grumble': aL = aR = -0.2; lean = -0.04; break;
    case 'surprise': aL = aR = 1.35; break;
    case 'fear': shake = 0.35; aL = aR = -0.1; lean = -0.04; break;
    case 'worried':
      aL = aR = 0.0 + Math.sin(G.t * 3) * 0.05;
      if (G.W.sun > 0.4 && (G.t + st.id) % 2.4 < dt) fx('sweat', h.cx + h.rx * 0.8, st.y, { z: st.y - h.cy + h.ry * 0.4, vx: 60, vy: 10, vz: 120, life: 2, w: 0.04, px: st.x + L.parts[0].rx * 0.25, py: st.y + 8 * L.p });
      break;
    case 'sleep': {
      A.sqv += Math.sin(G.t * 1.7 + st.id) * 0.4 * dt;
      st.sleepFx = (st.sleepFx || 0) - dt;
      if (st.sleepFx < 0) { st.sleepFx = 2.4 + Math.random(); fx('bubble', h.cx + h.rx * 0.55, h.cy - h.ry * 0.4, { vy: -22, vx: 10, life: 2.4, size: 6 + 6 * L.p }); if (Math.random() < 0.35) Snd.emote('snore', topPart(st).s, st.x); }
      aL = aR = -0.35;
      break;
    }
    case 'sleepy': aL = aR = -0.4; A.sqv += Math.sin(G.t * 1.5 + st.id) * 0.3 * dt; break;
    case 'yawn': aL = aR = 1.3; A.sqv -= 0.6 * dt; break;
    case 'love': lean = Math.sin(t * 3) * 0.05; aL = aR = 0.9; if ((t % 0.5) < dt) fx('heart', h.cx + rand(-30, 30) * L.p, h.cy - h.ry, { vy: -45, life: 1.6, size: 8 + 8 * L.p }); break;
    case 'dizzy': lean = Math.sin(t * 6) * 0.08; aL = 0.6 + Math.sin(t * 6) * 0.4; aR = 0.6 - Math.sin(t * 6) * 0.4; break;
    case 'proud': aL = aR = -0.45; A.sqv += (1.05 - A.sq) * 20 * dt; break;
    case 'wake': aL = aR = 1.35 - t * 0.4; break;
    case 'peek': aL = aR = -0.35; break;
    case 'sneeze': lean = t < 0.3 ? -0.06 : 0.04; break;
    case 'hum':
      lean = Math.sin(t * 3.2) * 0.05; aL = 0.5 + Math.sin(t * 3.2) * 0.2; aR = 0.5 - Math.sin(t * 3.2) * 0.2;
      if ((t % 0.6) < dt) fx('note', h.cx + h.rx * 0.8, h.cy - h.ry * 0.6, { vy: -40, vx: 15, life: 1.6, size: 16 * L.p + 8, col: ['#5b6fa8', '#a15a8c', '#4f8a6b'][Math.floor(Math.random() * 3)] });
      break;
    case 'catch': aL = 1.3 + Math.sin(t * 5) * 0.15; aR = 1.3 + Math.sin(t * 5 + 1) * 0.15; if (A.hop === 0 && (t % 1.1) < dt) A.hv = 120; break;
    case 'reach': { const d = st.reachDir || 1; if (d > 0) { aR = 0.15; aL = 0.6; } else { aL = 0.15; aR = 0.6; } lean = d * 0.06; break; }
    case 'throw': { const k = t / st.emoDur; aR = k < 0.4 ? 1.5 : -0.2; lean = k < 0.4 ? -0.05 : 0.06; break; }
    case 'slide': aL = aR = 1.1; lean = clamp(st.vx / 400, -0.15, 0.15); break;
    case 'ooh': aL = 0.4; aR = 1.2; break;
    case 'dance': {
      const ph = G.dance ? G.dance.beat : G.t * 2;
      lean = Math.sin(ph * Math.PI) * 0.1;
      aL = 0.8 + Math.sin(ph * Math.PI) * 0.5; aR = 0.8 - Math.sin(ph * Math.PI) * 0.5;
      break;
    }
  }
  if (st.items.hat && HATS[st.items.hat.v].kind === 'bucket' && e === 'idle' && Math.random() < dt * 0.05) { A.hatSlip = 0.9; emote(st, 'surprise', 1.2); Snd.clink(st.x); }
  // 溶けると腕がたれる
  aL = Math.max(-0.7, aL - slump * 0.6); aR = Math.max(-0.7, aR - slump * 0.6);
  A.armLT = aL; A.armRT = aR; A.leanT = lean + (st.hugLean || 0); A.shake = Math.max(shake, A.tapShake || 0);
  // ひまなときのしぐさ
  if (e === 'idle' && st.awake && !st.talk) {
    st.idleT -= dt;
    if (st.idleT < 0) {
      st.idleT = rand(5, 11);
      const I = st.items, opts = [];
      if (I.armL || I.armR) opts.push('hello');
      if (I.scarf) opts.push('hum');
      if (I.hat && HATS[I.hat.v].pom) opts.push('hop');
      if (I.hat && HATS[I.hat.v].kind === 'tophat') opts.push('proud');
      if (I.nose && I.nose.kind === 'carrot' && G.W.snow > 0.4) opts.push('sneeze');
      if (G.W.heavy > 0.4) opts.push('catch', 'catch');
      opts.push('look', 'giggle');
      if (st.fav && !hasFav(st) && Math.random() < 0.5) opts.push('wish', 'wish');
      const o = pick(opts);
      if (o === 'hop') { A.hv = 240; Snd.hop(st.x); A.hatV = 150; }
      else if (o === 'look') { st.lookAt = { x: rand(200, 1700), y: rand(300, 1000) }; st.lookT = 2; }
      else if (o === 'wish') { st.bubble = { icon: { t: st.fav.kind, v: st.fav.v }, t: 0, dur: 3 }; emote(st, 'worried', 1.5, { quiet: true }); }
      else emote(st, o, o === 'hum' ? 2.4 : 1.6);
    }
  }
}
function hasFav(st) {
  if (!st.fav) return true;
  const it = st.items[st.fav.kind];
  return it && it.v === st.fav.v;
}

// ---------------------------------------------------------------- 溶ける
function meltStack(st, dt) {
  const sun = G.W.sun;
  for (const pt of st.parts) {
    if (sun < 0.05) { pt.wet = Math.max(0, pt.wet - dt * 0.02); pt.slump = clamp(1 - pt.s / pt.maxS, 0, 0.5) * 2; continue; }
  }
  if (sun < 0.05) {
    const heal = (0.04 * G.W.snow + 0.25 * G.W.heavy) * dt;
    if (heal > 0) for (const pt of st.parts) if (pt.s < pt.maxS) { pt.s = Math.min(pt.maxS, pt.s + heal); pt.slump = clamp(1 - pt.s / pt.maxS, 0, 0.5) * 2; }
    return;
  }
  const shade = inShade(st) ? 0.35 : 1;
  const L = st.L || layoutStack(st);
  for (let i = 0; i < st.parts.length; i++) {
    const pt = st.parts[i];
    const rate = 0.75 * sun * shade * dt * (0.55 + 38 / pt.s) * (isBall(st) ? 0.45 : 1);
    const before = pt.s;
    pt.s = Math.max(pt.maxS * 0.48, Math.max(MIN_BALL, pt.s - rate));
    pt.slump = clamp(1 - pt.s / pt.maxS, 0, 0.5) * 2;
    pt.wet = Math.min(1, pt.wet + dt * 0.25 * sun * shade);
    if (before > pt.s && Math.random() < dt * sun * shade * (0.5 + pt.s / 70) * (isBall(st) ? 0.35 : 1)) {
      const q = L.parts[i];
      const a = rand(-1.1, 1.1);
      fx('drop', q.cx + Math.sin(a) * q.rx * 0.9, st.y + rand(2, 8) * L.p, { z: Math.max(4, st.y - (q.cy + q.ry * 0.6)), vx: Math.sin(a) * 30, vy: 4, vz: 0, life: 4, w: 0.18, px: st.x + L.parts[0].rx * 0.25, py: st.y + 8 * L.p });
    }
  }
  if (!G.prog.flags.melt && maxSlump(st) > 0.25) milestone('melt');
  const I = st.items;
  if (I.nose && I.nose.kind === 'icicle') { I.nose.len = Math.max(0.55, I.nose.len - dt * 0.02 * sun); }
  const sl = maxSlump(st);
  if (sl > 0.9 && Math.random() < dt * 0.01) emote(st, 'sad', 2.5);
}

// ---------------------------------------------------------------- 転がす
function addSpeck(pt, v, k, c, sz) {
  const j = [v[0] + (Math.random() - 0.5) * 0.4, v[1] + (Math.random() - 0.5) * 0.4, v[2] + (Math.random() - 0.5) * 0.4];
  const l = Math.hypot(j[0], j[1], j[2]) || 1;
  pt.specks.push({ v: [j[0] / l, j[1] / l, j[2] / l], k, c, sz: sz || 0.03 + Math.random() * 0.03, ang: Math.random() * TAU, a: 0.7 + Math.random() * 0.3 });
  if (pt.specks.length > 70) pt.specks.splice(0, 1);
}
function needleZone(x, y) { return (x < 300 && y > 1050) || (x > 1560 && x < 1830 && y > 820 && y < 990) || (x > 980 && x < 1180 && y < 760); }
function rollBall(st, dx, dy) {
  const pt = st.parts[0];
  const p = persp(st.y);
  const dd = Math.hypot(dx, dy * 1.8) / p;
  if (dd < 0.05) return;
  const ang = dd / pt.s;
  const ax = dy * 1.8, az = -dx, al = Math.hypot(ax, az) || 1;
  pt.M = matRotAxis(pt.M, ax / al, 0, az / al, ang);
  pt.ver = (pt.ver || 0) + 1;
  if (++pt.ortho > 25) { pt.M = matOrtho(pt.M); pt.ortho = 0; }
  if (st.z > 3) return;
  const pd = puddleAt(st.x, st.y);
  if (pd) {
    if (pd.frozen < 0.5) { pt.wet = 1; if (Math.random() < 0.1) { pd.rip.push({ x: st.x - pd.x, y: st.y - pd.y, t: 0 }); Snd.splash(st.x); } pd.water = Math.max(0.6, pd.water - dd * 0.004); }
    else Snd.slide(st.x);
  }
  const depth = takeSnow(st.x, st.y, pt.s * p * 0.7, clamp(0.45 * dd / (pt.s * 0.6), 0, 0.6));
  const W_ = G.W;
  const stick = 1 + 0.6 * W_.sun + 0.25 * W_.heavy - 0.2 * W_.night + pt.wet * 0.25;
  const ds = 0.075 * dd * Math.min(depth, 1.4) * stick / (1 + pt.s / 85);
  pt.s = Math.min(MAXS, pt.s + ds);
  pt.maxS = Math.max(pt.maxS, pt.s);
  pt.slump = clamp(1 - pt.s / pt.maxS, 0, 0.5) * 2;
  const contact = matTApply(pt.M, 0, -1, 0);
  if (depth < 0.38 && Math.random() < dd * 0.06) { addSpeck(pt, contact, 'd', pick(['#6e5a4b', '#7c6654', '#5e5045', '#6f6a52'])); st.dirtK += 0.02; }
  if (needleZone(st.x, st.y) && Math.random() < dd * 0.05) addSpeck(pt, contact, 'n', pick(['#2f4b3b', '#3c5c47']));
  if ((W_.night > 0.5 || depth > 1.1) && Math.random() < dd * 0.02) addSpeck(pt, contact, 's', '#fff');
  if (Math.random() < dd * 0.025) {
    const i = Math.floor(Math.random() * pt.lumps.length);
    const j = [contact[0] + (Math.random() - 0.5) * 0.5, contact[1] + (Math.random() - 0.5) * 0.5, contact[2] + (Math.random() - 0.5) * 0.5];
    const l = Math.hypot(j[0], j[1], j[2]) || 1;
    pt.lumps[i] = { v: [j[0] / l, j[1] / l, j[2] / l], sz: 0.12 + Math.random() * 0.2, light: Math.random() < 0.55, a: 0.3 + Math.random() * 0.45 };
  }
  // 地面の小物がくっつく
  for (const it of G.items) {
    if (it.state !== 'ground' || (it.kind !== 'cone' && it.kind !== 'coal')) continue;
    if (Math.abs(it.x - st.x) < pt.s * p * 0.8 && Math.abs(it.y - st.y) < 14) {
      it.state = 'dead';
      pt.embeds.push({ v: contact.slice(), k: it.kind, ang: Math.random() * TAU });
      if (pt.embeds.length > 6) pt.embeds.shift();
      Snd.tok(st.x); logEv('embed ' + it.kind);
    }
  }
  st.trackAcc += dd * p;
  if (st.trackAcc > 7) { st.trackAcc = 0; stampRoll(st.x, st.y + 2, pt.s * p, Math.atan2(dy, dx)); }
  Snd.crunch(pt.s, dd / Math.max(0.008, G.dt) * 0.05, st.x);
  if (pt.s > 95 && !G.prog.flags.bigball) milestone('bigball');
}
function collide(st) {
  for (const o of G.stacks) {
    if (o === st || o.held) continue;
    const p = persp(st.y);
    const ra = st.parts[0].s * p, rb = o.parts[0].s * persp(o.y);
    const dx = st.x - o.x, dy = (st.y - o.y) * 2.4, d = Math.hypot(dx, dy);
    const md = (ra + rb) * 0.82;
    if (d < md && d > 0.01) {
      const push = (md - d);
      st.x += dx / d * push * 0.6; st.y += dy / d * push * 0.25;
      const sp = Math.hypot(st.vx, st.vy);
      if (G.t - st.bumpT > 0.5 && sp > 40) {
        st.bumpT = G.t;
        if (isChar(o) && o.awake) {
          const hard = sp > 220;
          emote(o, hard ? (Math.random() < 0.5 ? 'angry' : 'surprise') : 'giggle', hard ? 1.8 : 1.2);
          o.lookAt = { x: st.x, y: st.y - 50 }; o.lookT = 1.5;
          if (hard && st.parts[0].s < 75) {
            o.parts[0].marks.push({ v: matTApply(o.parts[0].M, 0, 0.1, 1), k: 'splat', sz: 0.2 }); o.parts[0].ver++;
            if (hasArms(o) && Math.random() < 0.6) scheduleThrowBack(o);
          }
        } else if (isBall(o)) { o.vx += st.vx * 0.5; o.vy += st.vy * 0.5; }
        Snd.thump(Math.min(st.parts[0].s, o.parts[0].s), st.x);
        puff((st.x + o.x) / 2, (st.y + o.y) / 2 - 20, 4, 30 * p);
      }
      const vdot = st.vx * dx / d + st.vy * dy / d;
      if (vdot < 0) { st.vx -= dx / d * vdot * 1.4; st.vy -= dy / d * vdot * 0.6; }
    }
  }
}

// ---------------------------------------------------------------- 小物
const ITEM_KINDS = ['hat', 'scarf', 'twig', 'carrot', 'coal', 'cone', 'icicle'];
function newItem(kind, v, x, y) {
  const it = { id: G.ids++, kind, v: v || 0, seed: Math.floor(Math.random() * 1e6), x, y, z: 0, vx: 0, vy: 0, vz: 0, rot: rand(-0.4, 0.4), vr: 0, state: 'ground', owner: null, slot: null, snow: 0, len: 1, rope: null, born: G.t, side: Math.random() < 0.5 ? 0.45 : -0.45 };
  G.items.push(it);
  return it;
}
function tossItem(it, vx, vy, vz) {
  it.state = 'fly'; it.vx = vx; it.vy = vy; it.vz = vz; it.vr = rand(-4, 4); it.owner = null; it.slot = null; it.rope = null;
  if (!G.items.includes(it)) G.items.push(it);
}
// ---- 雪だるまへ向かって飛んでいく
function groundWidth(it) {
  const p = persp(it.y);
  return { hat: 78, scarf: 110, twig: 100, carrot: 56, icicle: 60, coal: 22, cone: 26 }[it.kind] * p;
}
function needSlot(st, kind) {
  const I = st.items;
  switch (kind) {
    case 'hat': return I.hat ? null : 'hat';
    case 'scarf': return I.scarf ? null : 'scarf';
    case 'carrot': case 'icicle': return I.nose ? null : 'nose';
    case 'twig': return !I.armR ? 'armR' : (!I.armL ? 'armL' : null);
    case 'coal': return I.buttons.length < (st.parts.length >= 3 ? 5 : 3) ? 'button' : null;
    case 'cone': return !I.nose ? 'nose' : (I.buttons.length < 3 ? 'button' : null);
  }
  return null;
}
function reserved(st, slot) { return G.items.some(o => o.state === 'homing' && o.home.st === st && o.home.slot === slot && slot !== 'button'); }
// 誰に付けるか：最後にさわった雪だるま → 近くで足りない子 → 雪玉（雪ん子になる）
function pickReceiver(kind, fx_, fy_) {
  const cands = G.stacks.filter(s => !s.held && (isChar(s)));
  const want = s => { const sl = needSlot(s, kind); return sl && !reserved(s, sl) ? sl : null; };
  const lt = G.lastTouched;
  if (lt && G.stacks.includes(lt) && !lt.held && isChar(lt) && G.t - G.lastTouchedT < 25 && want(lt)) return { st: lt, slot: want(lt) };
  let best = null, bd = 1e9;
  for (const s of cands) { const sl = want(s); if (!sl) continue; const d = Math.hypot(s.x - fx_, (s.y - fy_) * 1.3) - (s.awake ? 0 : 120); if (d < bd) { bd = d; best = { st: s, slot: sl }; } }
  if (best) return best;
  if (kind === 'hat' || kind === 'scarf' || kind === 'carrot' || kind === 'twig') {
    const balls = G.stacks.filter(s => isBall(s) && !s.held && s.parts[0].s > 34);
    for (const s of balls) { const d = Math.hypot(s.x - fx_, (s.y - fy_) * 1.3); if (d < bd) { bd = d; best = { st: s, slot: needSlot(s, kind) }; } }
  }
  return best;
}
function sendItemTo(it, st, slot, dur) {
  const sx = it.state === 'held' ? it.x : it.x, sy = it.y - it.z;
  it.state = 'homing';
  it.home = { st, slot, t: 0, dur, x0: sx, y0: sy, w0: groundWidth(it) * (it.dispP ? it.dispP / persp(it.y) : 1), r0: it.rot, sp: rand(-1, 1) };
  it.hx = sx; it.hy = sy; it.hw = it.home.w0; it.hang = it.rot;
  if (!G.items.includes(it)) G.items.push(it);
  // 受け取る側はわくわくして待つ
  st.lookAt = { get x() { return it.hx; }, get y() { return it.hy; } }; st.lookT = dur + 0.3;
  if (st.awake) emote(st, 'ooh', dur + 0.2, { quiet: true });
  else if (isChar(st)) { st.emo = 'peek'; st.emoT = 0; st.emoDur = dur + 0.3; }
  Snd.whoosh(sx);
  logEv('send ' + it.kind + ' -> ' + st.id);
}
function sendToReceiver(it, fx_, fy_) {
  const r = pickReceiver(it.kind, fx_, fy_);
  if (!r) return false;
  const P = slotPose(r.st, r.slot, it);
  const d = Math.hypot(P.x - it.x, P.y - (it.y - it.z));
  sendItemTo(it, r.st, r.slot, clamp(0.45 + d / 1500, 0.5, 1.1));
  return true;
}
function updateHoming(it, dt) {
  const h = it.home, st = h.st;
  h.t += dt;
  if (!G.stacks.includes(st) || st.held) { it.state = 'fly'; it.x = it.hx; it.y = clamp(Math.max(it.hy + 120, groundMinY(it.hx) + 10), 0, GROUND_MAXY); it.z = Math.max(0, it.y - it.hy); it.vx = 0; it.vy = 0; it.vz = 0; return; }
  const P = slotPose(st, h.slot, it);
  const k = clamp(h.t / h.dur, 0, 1), e = k * k * (3 - 2 * k);
  const arc = Math.min(260, 80 + Math.hypot(P.x - h.x0, P.y - h.y0) * 0.35);
  it.hx = lerp(h.x0, P.x, e); it.hy = lerp(h.y0, P.y, e) - Math.sin(k * Math.PI) * arc;
  it.hw = lerp(h.w0, P.w, e);
  it.hang = lerp(h.r0, P.ang, e) + Math.sin(k * Math.PI) * h.sp * 1.2;
  if (Math.random() < dt * 30) fx('spark', it.hx + rand(-10, 10), it.hy + rand(-10, 10), { life: 0.5, size: 7 + Math.random() * 5, col: '#fff6d8' });
  if (k >= 1) {
    attachItem(it, st, h.slot === 'nose' ? 'head' : 'body', h.slot === 'armL' ? st.x - 100 : st.x + 100, h.slot);
  }
}
function drawHoming(ctx, it) {
  const x = it.hx, y = it.hy, w = it.hw, a = it.hang;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35;
  ctx.drawImage(softDot('#fff0c8', 64, 0.2), x - w * 0.8, y - w * 0.6, w * 1.6, w * 1.2);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  switch (it.kind) {
    case 'hat': drawHatAt(ctx, it.v, x, y, w, a); break;
    case 'scarf': { const sp = scarfGroundSprite(it.v); const k = w / 220 / sp.s * 1.1; setLocal(ctx, x, y, a, k, k); ctx.drawImage(sp.c, -sp.ax, -sp.ay); resetT(ctx); break; }
    case 'twig': drawTwig(ctx, x - Math.cos(a) * w * 0.5, y - Math.sin(a) * w * 0.5, a, w, it.seed, 0, false); break;
    case 'carrot': case 'icicle': drawCarrot(ctx, x - w * 0.5, y, x + w * 0.5, y + w * 0.05, w * 0.2, it.kind); break;
    case 'coal': coalDot(ctx, x, y, w * 0.5); break;
    case 'cone': pinecone(ctx, x, y, w / 26, a + 1.3); break;
  }
}
function updateItem(it, dt) {
  if (it.state === 'homing') { updateHoming(it, dt); return; }
  if (it.state === 'fly') {
    it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt; it.vz -= 900 * dt; it.rot += it.vr * dt;
    if (G.W.gust > 0.2) it.vx += G.W.gust * 260 * dt;
    if (it.x < GROUND_MINX || it.x > GROUND_MAXX) it.vx *= -0.6;
    it.x = clamp(it.x, GROUND_MINX, GROUND_MAXX);
    const minY = groundMinY(it.x);
    if (it.y < minY) { it.y = minY; it.vy = Math.abs(it.vy) * 0.3; }
    if (it.y > GROUND_MAXY) { it.y = GROUND_MAXY; it.vy = -Math.abs(it.vy) * 0.3; }
    if (it.z <= 0) {
      it.z = 0;
      if (it.vz < -200) { it.vz = -it.vz * 0.3; it.vx *= 0.5; it.vy *= 0.5; puff(it.x, it.y, 2, 20 * persp(it.y)); }
      else { it.state = 'ground'; it.vr = 0; it.rot = Math.atan2(Math.sin(it.rot), Math.cos(it.rot)); it.rot = clamp(it.rot, -0.45, 0.45); stampPrint(it.x, it.y, persp(it.y) * 0.7, 'scoop'); }
    }
  } else if (it.state === 'ground') {
    it.snow = clamp(it.snow + dt * (0.006 * G.W.snow + 0.02 * G.W.heavy - 0.05 * G.W.sun), 0, 1);
    if (it.kind === 'icicle' && G.W.sun > 0.3) { it.len -= dt * 0.015 * G.W.sun; if (it.len < 0.25) { it.state = 'dead'; addWater(it.x, it.y, 0.5); } }
    if (G.W.gust > 0.6 && (it.kind === 'hat' || it.kind === 'scarf') && Math.random() < dt * 0.3) tossItem(it, rand(120, 260), rand(-30, 30), rand(80, 160));
  }
}
function drawItem(ctx, it) {
  const p = it.dispP || persp(it.y);
  const x = it.x, y = it.y - it.z;
  // 影
  if (it.state !== 'held') {
    ctx.globalAlpha = 0.35 / (1 + it.z / 60);
    ctx.drawImage(softDot('#3e4c7c', 64, 0.45), it.x - 34 * p, it.y - 7 * p, 68 * p, 14 * p);
    ctx.globalAlpha = 1;
  }
  const sc = (it.state === 'held' ? 1.15 : 1);
  switch (it.kind) {
    case 'hat': drawHatAt(ctx, it.v, x, y - 4 * p, 78 * p * sc, it.rot); break;
    case 'scarf': { const sp = scarfGroundSprite(it.v); const k = 0.5 * p * sc / sp.s; setLocal(ctx, x, y - 8 * p, it.state === 'fly' ? it.rot : clamp(it.rot, -0.4, 0.4) * 0.5, k, k); ctx.drawImage(sp.c, -sp.ax, -sp.ay); resetT(ctx); break; }
    case 'twig': drawTwig(ctx, x - 50 * p * sc, y - 6 * p, it.rot * 0.3 - 0.15, 100 * p * sc, it.seed, 0, false); break;
    case 'icicle': drawCarrot(ctx, x - 30 * p, y - 6 * p, x + 30 * p * it.len, y - 3 * p, 7 * p * sc, 'icicle'); break;
    case 'carrot': drawCarrot(ctx, x - 26 * p * sc, y - 8 * p, x + 30 * p * sc * it.len, y - 2 * p, 9 * p * sc); break;
    case 'coal': coalDot(ctx, x, y - 8 * p, 11 * p * sc); break;
    case 'cone': pinecone(ctx, x, y - 12 * p, 1.1 * p * sc, it.rot + 1.3); break;
  }
  if (it.snow > 0.08 && it.state === 'ground') snowCapDraw(ctx, x, y - 12 * p, 26 * p, it.snow);
}

// ---------------------------------------------------------------- くっつける／はずす
function slotFor(it, st, zone, wx) {
  const I = st.items;
  switch (it.kind) {
    case 'hat': return 'hat';
    case 'scarf': return 'scarf';
    case 'twig': {
      const ap = (st.L || layoutStack(st)).armPart;
      let side = wx < ap.cx ? 'armL' : 'armR';
      if (I[side] && !I[side === 'armL' ? 'armR' : 'armL']) side = side === 'armL' ? 'armR' : 'armL';
      return side;
    }
    case 'carrot': return 'nose';
    case 'icicle': {
      if (zone === 'head' || st.parts.length === 1) return 'nose';
      const ap = (st.L || layoutStack(st)).armPart;
      let side = wx < ap.cx ? 'armL' : 'armR';
      if (I[side] && !I[side === 'armL' ? 'armR' : 'armL']) side = side === 'armL' ? 'armR' : 'armL';
      return side;
    }
    case 'cone': return (zone === 'head' && !I.nose) || st.parts.length === 1 && !I.nose ? 'nose' : 'button';
    case 'coal': return 'button';
  }
  return null;
}
function attachItem(it, st, zone, wx, forceSlot) {
  const slot = forceSlot || slotFor(it, st, zone, wx);
  if (!slot) return false;
  const I = st.items;
  const wasAwake = st.awake;
  const before = dressCount(st);
  if (slot === 'button') {
    if (I.buttons.length >= (st.parts.length >= 3 ? 5 : 3)) { const old = I.buttons.shift(); old.state = 'dead'; }
    I.buttons.push(it);
  } else {
    const old = I[slot];
    if (old && old !== it) { old.attT = undefined; tossItem(old, rand(-140, 140), rand(20, 60), rand(220, 320)); }
    I[slot] = it;
  }
  it.state = 'attached'; it.owner = st; it.slot = slot; it.rope = null; it.snow = 0; it.home = null; it.attT = G.t;
  if (slot === 'nose' && it.kind === 'carrot') it.side = 0.5;
  if (it.kind === 'icicle') it.len = Math.max(it.len, 0.8);
  G.stat.items++;
  G.lastTouched = st; G.lastTouchedT = G.t;
  const L = st.L || layoutStack(st);
  // くっつく瞬間の手ごたえ
  const sndK = { hat: () => Snd.fluff(st.x), scarf: () => Snd.fluff(st.x), twig: () => Snd.tok(st.x), carrot: () => Snd.pop(st.x), coal: () => Snd.clink(st.x), cone: () => Snd.tok(st.x), icicle: () => Snd.tinkle(st.x) };
  (sndK[it.kind] || (() => Snd.pop(st.x)))();
  st.A.sqv = slot === 'hat' ? -3.2 : -1.8; st.A.hv = Math.max(st.A.hv, 60);
  const P = slotPose(st, slot, it);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; fx('spark', P.x + Math.cos(a) * P.w * 0.45, P.y + Math.sin(a) * P.w * 0.3, { life: 0.6, size: 9 * L.p + 5, col: '#fff3cc' }); }
  puff(P.x, P.y, 3, 22 * L.p);
  // 段階（結晶）が光る
  const after = dressCount(st);
  if (!st.petalT) st.petalT = [];
  PETALS.forEach((k, i) => { if (petalFilled(st, k) && st.petalT[i] === undefined) { st.petalT[i] = G.t; } });
  if (after > before) setTimeout(() => Snd.note(Math.min(8, 1 + after), st.x), 180);
  st.energy = (st.energyBase || 1) * (1 + after * 0.05);
  if (!wasAwake) { wakeUp(st); checkComplete(st); return true; }
  // 好き嫌い（でも付けた物はずっと付いたまま）
  const fav = st.fav && st.fav.kind === slot && st.fav.v === it.v;
  const dis = st.dis && st.dis.kind === slot && st.dis.v === it.v;
  if (fav) { emote(st, 'delight', 2.6, { force: true }); st.affection += 1; st.bubble = { icon: { t: 'heart' }, t: 0, dur: 1.8 }; milestone('fav'); }
  else if (dis) { emote(st, 'grumble', 1.4, { force: true }); setTimeout(() => { if (G.stacks.includes(st)) emote(st, 'giggle', 1.4, { force: true }); }, 1500); }
  else emote(st, pick(['joy', 'joy', 'hello', 'giggle']), 1.8, { force: true });
  if (slot === 'hat' && HATS[it.v].kind === 'tophat') setTimeout(() => emote(st, 'proud', 2), 1800);
  checkComplete(st);
  return true;
}
// 6つそろったらお祝い
function checkComplete(st) {
  if (st.complete || dressCount(st) < 6) return;
  st.complete = true;
  G.stat.complete = (G.stat.complete || 0) + 1;
  logEv('complete ' + st.id);
  setTimeout(() => {
    if (!G.stacks.includes(st)) return;
    emote(st, 'delight', 3.4, { force: true });
    st.A.hv = 460;
    const L = st.L;
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; fx('spark', L.head.cx + Math.cos(a) * L.head.rx * 1.8, L.head.cy + Math.sin(a) * L.head.ry * 1.6, { life: 1.2, size: 12 + Math.random() * 10, col: i % 2 ? '#fff1c0' : '#ffffff' }); }
    for (let i = 0; i < 6; i++) fx('heart', L.head.cx + rand(-60, 60) * L.p, L.head.cy - L.head.ry, { vy: -70, life: 2, size: 12 + 10 * L.p });
    [0, 2, 4, 5, 7, 9].forEach((n, i) => setTimeout(() => Snd.note(Math.min(8, n), st.x), i * 120));
    for (const o of G.stacks) if (o !== st && o.awake && Math.random() < 0.8) setTimeout(() => { if (G.stacks.includes(o)) { emote(o, Math.random() < 0.5 ? 'delight' : 'hello', 1.8); o.lookAt = st; o.lookT = 2; } }, 300 + Math.random() * 600);
    if (CR.birds.length < 4 && typeof spawnBird === 'function') spawnBird();
    milestone('complete'); if (G.stat.complete >= 2) milestone('complete2'); if (G.stat.complete >= 3) milestone('complete3');
  }, 650);
}
function detachItem(st, slot) {
  const I = st.items;
  let it;
  if (slot === 'button') { it = I.buttons.pop(); }
  else { it = I[slot]; I[slot] = null; }
  if (!it) return null;
  it.owner = null; it.slot = null; it.rope = null;
  const L = st.L || layoutStack(st);
  it.x = st.x; it.y = st.y + 6; it.z = Math.max(0, st.y - L.head.cy);
  return it;
}
function wakeUp(st) {
  st.awake = true;
  // 性格：帽子・素材で変わる
  const I = st.items;
  st.energy = 1;
  if (I.hat) { const k = HATS[I.hat.v]; if (k.pom) st.energy = 1.25; if (k.name === 'gray') st.energy = 0.75; }
  if (st.dirtK > 0.5) st.energy *= 1.15;
  st.energyBase = st.energy;
  const pool = [];
  for (const h of G.prog.hats) pool.push({ kind: 'hat', v: h });
  for (const s of G.prog.scarves) pool.push({ kind: 'scarf', v: s });
  st.fav = pick(pool);
  if (Math.random() < 0.55) { do { st.dis = pick(pool); } while (st.dis.kind === st.fav.kind && st.dis.v === st.fav.v); }
  emote(st, 'wake', 1.3, { force: true });
  Snd.chime(3, st.x);
  setTimeout(() => { emote(st, 'hello', 1.8, { force: true }); }, 1300);
  setTimeout(() => { if (st.fav && !hasFav(st)) st.bubble = { icon: { t: st.fav.kind, v: st.fav.v }, t: 0, dur: 3.2 }; }, 3400);
  G.stat.woke++;
  milestone('woke');
  if (G.stacks.filter(s => s.awake).length >= 2) milestone('woke2');
  if (G.stacks.filter(s => s.awake).length >= 4) milestone('woke4');
  logEv('wake ' + st.id);
}

// ---------------------------------------------------------------- 積む
function stackOnto(ball, target) {
  const pt = ball.parts[0];
  G.stacks.splice(G.stacks.indexOf(ball), 1);
  const L = target.L || layoutStack(target);
  let repaired = false;
  // 溶けていたら直す
  let worst = null, wd = 0;
  for (const q of target.parts) { const d = q.maxS - q.s; if (d > wd) { wd = d; worst = q; } }
  if (worst && wd > 6) {
    const add = Math.cbrt(Math.pow(worst.s, 3) + Math.pow(pt.s, 3) * 0.9) - worst.s;
    worst.s = Math.min(MAXS, worst.s + add);
    worst.maxS = Math.max(worst.maxS, worst.s);
    worst.slump = clamp(1 - worst.s / worst.maxS, 0, 0.5) * 2;
    worst.wet *= 0.5;
    repaired = true;
    G.stat.repaired++; milestone('repair');
  } else if (target.parts.length < 3) {
    const below = topPart(target);
    target.parts.push(pt);
    if (pt.s > below.s * 1.15) target.topHeavy = true;
    G.stat.stacked++;
    if (target.parts.length === 2) { milestone('snowman'); if (G.stacks.filter(s => s.parts.length >= 2).length >= 3) milestone('snowman3'); if (G.stacks.filter(s => s.parts.length >= 2).length >= 5) milestone('snowman5'); }
    if (target.parts.length === 3) milestone('tall');
    // 載せた小物は頭へ
    if (target.items.hat) { target.items.hat.tilt = 0; }
  } else {
    const q = topPart(target);
    q.s = Math.min(MAXS, Math.cbrt(Math.pow(q.s, 3) + Math.pow(pt.s, 3) * 0.8));
    q.maxS = Math.max(q.maxS, q.s);
  }
  target.A.sqv = -2.5; target.A.hv = 60;
  Snd.thump(pt.s, target.x);
  puff(target.x, L.head.cy - L.head.ry * 0.6, 6, 40 * L.p);
  layoutStack(target);
  if (target.awake) {
    if (repaired) { emote(target, 'delight', 2.4, { force: true }); fx('heart', L.head.cx, L.head.cy - L.head.ry, { vy: -50, life: 1.6, size: 16 }); }
    else if (target.topHeavy) emote(target, 'fear', 2, { force: true });
    else emote(target, 'surprise', 1.2, { force: true });
  }
  logEv(repaired ? 'repair ' + target.id : 'stack ' + target.id + ' n=' + target.parts.length);
  return repaired;
}

// ---------------------------------------------------------------- 雪合戦
function scheduleThrowBack(st) {
  if (st.throwPending) return;
  st.throwPending = true;
  setTimeout(() => {
    st.throwPending = false;
    if (!G.stacks.includes(st) || !hasArms(st)) return;
    emote(st, 'throw', 0.8, { force: true });
    setTimeout(() => {
      const L = st.L; if (!L) return;
      G.proj.push({ x: L.armPart.cx + L.armPart.rx, y: L.armPart.cy - 20, z: 0, toScreen: true, t: 0, life: 0.9, sx: L.armPart.cx, sy: L.armPart.cy });
      Snd.whoosh(st.x);
      setTimeout(() => emote(st, 'laugh', 1.8, { force: true }), 900);
    }, 320);
  }, 900);
}
function throwAt(from, to) {
  const L = from.L, L2 = to.L; if (!L || !L2) return;
  const hand = from.items.armR && from.items.armR.tip ? from.items.armR.tip : [L.armPart.cx + L.armPart.rx, L.armPart.cy];
  const tq = L2.parts[Math.max(0, L2.n - 2)];
  G.proj.push({ x0: hand[0], y0: hand[1], x1: tq.cx + rand(-0.3, 0.3) * tq.rx, y1: tq.cy + rand(-0.3, 0.3) * tq.ry, t: 0, life: 0.75, from, to, size: 10 * L.p + 4 });
  Snd.whoosh(from.x);
}
function updateProj(dt) {
  const keep = [];
  for (const pr of G.proj) {
    pr.t += dt;
    if (pr.toScreen) {
      if (pr.t >= pr.life) { G.screenSplats.push({ x: pr.sx * 0.5 + 960 * 0.5, y: rand(300, 700), r: rand(70, 110), t: 0, seed: Math.random() * 100 }); Snd.splat(960); continue; }
    } else if (pr.t >= pr.life) {
      const to = pr.to;
      if (to && G.stacks.includes(to)) {
        const L2 = to.L, idx = Math.max(0, L2.n - 2);
        to.parts[idx].marks.push({ v: matTApply(to.parts[idx].M, rand(-0.4, 0.4), rand(-0.3, 0.4), 1), k: 'splat', sz: 0.16 + Math.random() * 0.08 });
        if (to.parts[idx].marks.length > 12) to.parts[idx].marks.shift();
        to.parts[idx].ver++;
        puff(pr.x1, pr.y1, 6, 30 * L2.p);
        Snd.splat(pr.x1);
        if (to.awake) emote(to, Math.random() < 0.65 ? 'laugh' : (Math.random() < 0.5 ? 'angry' : 'surprise'), 1.6, { force: true });
      }
      continue;
    }
    keep.push(pr);
  }
  G.proj = keep;
  for (const s of G.screenSplats) s.t += dt;
  G.screenSplats = G.screenSplats.filter(s => s.t < 9);
}
function drawProj(ctx) {
  for (const pr of G.proj) {
    const k = pr.t / pr.life;
    if (pr.toScreen) {
      const s = 10 + k * k * 220;
      const x = lerp(pr.sx, 960, k * 0.6), y = lerp(pr.sy, 600, k * 0.6) - Math.sin(k * Math.PI) * 120;
      ctx.drawImage(sphereSprite(false), x - s, y - s, s * 2, s * 2);
    } else {
      const x = lerp(pr.x0, pr.x1, k), y = lerp(pr.y0, pr.y1, k) - Math.sin(k * Math.PI) * 90;
      ctx.drawImage(sphereSprite(false), x - pr.size, y - pr.size, pr.size * 2, pr.size * 2);
    }
  }
}
function drawScreenSplats(ctx) {
  for (const s of G.screenSplats) {
    const k = s.t / 9;
    const a = Math.min(1, s.t * 8, (1 - k) * 2.5);
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    const r = mkRng(Math.floor(s.seed * 100));
    const R = s.r * (s.t < 0.12 ? 0.6 + s.t / 0.12 * 0.4 : 1);
    ctx.fillStyle = 'rgba(248,250,255,0.95)';
    // たれる雪どけ水
    for (let i = 0; i < 4; i++) {
      const dx = (r() - 0.5) * R * 1.1, w = 9 + r() * 9, len = Math.min(220, s.t * (14 + r() * 26));
      const y0 = s.y + R * 0.3;
      ctx.beginPath(); ctx.moveTo(s.x + dx - w / 2, y0); ctx.lineTo(s.x + dx - w * 0.35, y0 + len); ctx.arc(s.x + dx, y0 + len, w * 0.5, Math.PI, 0, true); ctx.lineTo(s.x + dx + w / 2, y0); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(s.x, s.y, R * 0.72, 0, TAU); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const an = i / 8 * TAU + r(), d = R * (0.5 + r() * 0.25), rr = R * (0.2 + r() * 0.2);
      ctx.beginPath(); ctx.arc(s.x + Math.cos(an) * d, s.y + Math.sin(an) * d * 0.85, rr, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = a * 0.5;
    ctx.drawImage(softDot('#9aaad0', 64, 0.3), s.x - R * 0.1, s.y - R * 0.05, R * 0.9, R * 0.7);
    ctx.globalAlpha = a * 0.9;
    ctx.drawImage(softDot('#ffffff', 64, 0.3), s.x - R * 0.6, s.y - R * 0.6, R * 0.7, R * 0.5);
    ctx.globalAlpha = 1;
  }
}
