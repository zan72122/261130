'use strict';
// =====================================================================
//  背景（静的レイヤー）を手続き的に描く。起動時に一度だけオフスクリーンへ。
// =====================================================================
const LAYOUT = {
  glass: { x: 1372, y: 398, w: 124, h: 162 },
  frame: { x: 1346, y: 374, w: 176, h: 212 },
  door: { x: 1702, y: 404, w: 132, h: 372 },
  wreath: { x: 1768, y: 492, r: 44 },
  chimney: { x: 1590, top: 70, w: 52, base: 210 },
  apex: [1428, 168], eaveL: [1146, 334], eaveR: [1690, 344], ridgeR: [1920, 128], eaveFar: [1920, 352],
  cart: { x: 300, y: 500, w: 340, h: 270, cx: 470, top: 590 },
  crate: { x: 1700, y: 770, w: 220, h: 150 },
  logs: { x: 0, y: 515, w: 315, h: 235 },
  bucket: { x: 1118, y: 770, w: 104, h: 92 },
  sack: { x: 1040, y: 700, w: 120, h: 118 },
  bench: { x: 1122, y: 588, w: 412, h: 215 },
  fencePosts: [58, 333, 588, 902, 1063, 1240],
  railTop: x => 416 - x * 0.004,
  railBot: x => 480 - x * 0.004,
  trees: [],      // 叩ける木の当たり判定
};

const FOG = [186, 198, 222];

function rr(seed) { return mkRng(seed); }

// --------------------------------------------------------------- 空
function paintSky(g) {
  const gr = g.createLinearGradient(0, 0, 0, 340);
  gr.addColorStop(0, '#8799bd'); gr.addColorStop(0.45, '#a2b1ce'); gr.addColorStop(1, '#bcc7dd');
  g.fillStyle = gr; g.fillRect(0, 0, W, 360);
  const rg = g.createRadialGradient(1020, -80, 20, 1020, -80, 760);
  rg.addColorStop(0, 'rgba(252,216,206,0.95)'); rg.addColorStop(0.3, 'rgba(236,200,204,0.6)');
  rg.addColorStop(0.7, 'rgba(206,196,220,0.2)'); rg.addColorStop(1, 'rgba(200,196,220,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, 360);
}

// --------------------------------------------------------------- 山並み
function ridgeY(x, L) { return L.base - L.amp * (fbm(x * L.f + L.seed * 13.1, L.seed * 7.7, 5) * 1.9 - 0.55); }
function paintMountains(g) {
  const layers = [
    { base: 70, amp: 80, f: 0.0014, seed: 3, col: '#a6b5d1', top: '#c8d2e6', forest: 0.3, fog: 0.5 },
    { base: 120, amp: 75, f: 0.0019, seed: 7, col: '#8299bf', top: '#a9b8d4', forest: 0.8, fog: 0.55 },
    { base: 178, amp: 60, f: 0.0026, seed: 11, col: '#6d86b0', top: '#93a6c8', forest: 1, fog: 0.62 },
    { base: 232, amp: 40, f: 0.0034, seed: 17, col: '#6a83ad', top: '#8ea2c6', forest: 1, fog: 0.72 },
  ];
  for (const L of layers) {
    const r = rr(L.seed);
    g.beginPath(); g.moveTo(0, H);
    for (let x = -10; x <= W + 10; x += 6) g.lineTo(x, ridgeY(x, L));
    g.lineTo(W, H); g.closePath();
    const gr = g.createLinearGradient(0, L.base - L.amp, 0, L.base + 160);
    gr.addColorStop(0, L.top); gr.addColorStop(0.35, L.col); gr.addColorStop(1, L.col);
    g.fillStyle = gr; g.fill();
    // 斜面の雪すじ（光）
    g.save(); g.clip();
    for (let i = 0; i < 0; i++) {
      const x = r() * W, y = ridgeY(x, L) + r() * 70;
      g.strokeStyle = 'rgba(235,240,250,' + (0.08 + r() * 0.1) + ')';
      g.lineWidth = 1 + r() * 2;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y + 15, x + 30 + r() * 40, y + 30 + r() * 30); g.stroke();
    }
    // 森のテクスチャ
    if (L.forest > 0) {
      const dark = mixRGB(hex2rgb(L.col), [40, 55, 80], 0.32);
      for (let x = 0; x < W; x += 2.2) {
        const n = fbm(x * 0.008 + L.seed, L.seed, 3);
        if (n < 0.47 - L.forest * 0.12) continue;
        const ry = ridgeY(x, L);
        const cnt = 1 + Math.floor(r() * 3 * L.forest);
        for (let k = 0; k < cnt; k++) {
          const y = ry + 4 + r() * 90 * L.forest;
          const h = (4 + r() * 9) * (0.6 + L.forest * 0.6);
          g.fillStyle = rgbStr(dark, 0.22 + r() * 0.25);
          g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - h * 0.32, y); g.lineTo(x + h * 0.32, y); g.closePath(); g.fill();
        }
      }
    }
    g.restore();
    // 霧
    const fg = g.createLinearGradient(0, L.base - 10, 0, L.base + 110);
    fg.addColorStop(0, rgbStr(FOG, 0)); fg.addColorStop(1, rgbStr(FOG, L.fog));
    g.fillStyle = fg; g.fillRect(0, L.base - 10, W, 130);
  }
}

// --------------------------------------------------------------- 針葉樹
// 枝（大枝）ごとに針葉の塊＋雪の枕を描く
function drawBough(g, b, C, snowAmt, r) {
  const ca = Math.cos(b.ang), sa = Math.sin(b.ang), L = b.L;
  let nx = -sa, ny = ca; if (ny > 0) { nx = -nx; ny = -ny; }
  const th = Math.min(L * (0.36 + r() * 0.08), b.thMax || 1e9);
  const P = t => [b.x + ca * L * t + nx * L * 0.06 * Math.sin(Math.PI * t), b.y + sa * L * t + ny * L * 0.06 * Math.sin(Math.PI * t) + L * 0.12 * t * t];
  const N = 9, up = [], lo = [], mid = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = P(t);
    const hh = th * 0.5 * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95))) * (1 - 0.25 * t);
    mid.push(p);
    up.push([p[0] + nx * hh * 0.35, p[1] + ny * hh * 0.35]);
    lo.push([p[0] - nx * hh * 1.25 + (r() - 0.5) * L * 0.04, p[1] - ny * hh * 1.25 + r() * L * 0.05]);
  }
  // 針葉の塊
  g.beginPath(); g.moveTo(up[0][0], up[0][1]);
  for (let i = 1; i <= N; i++) g.lineTo(up[i][0], up[i][1]);
  for (let i = N; i >= 0; i--) g.lineTo(lo[i][0], lo[i][1]);
  g.closePath();
  g.fillStyle = b.lit ? C.mid : (b.deep ? C.dark2 : C.dark); g.fill();
  // ふちのギザギザ
  g.lineCap = 'round';
  // 針葉のテクスチャ
  g.strokeStyle = C.needle; g.lineWidth = Math.max(0.6, th * 0.05);
  for (let i = 0; i < N * 2; i++) {
    const t = r(), p = P(t);
    const hh = th * 0.4 * r();
    const px = p[0] - nx * hh, py = p[1] - ny * hh;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + (b.s > 0 ? 1 : -1) * th * 0.25, py + th * 0.22); g.stroke();
  }
  g.strokeStyle = C.fringe; g.lineWidth = Math.max(0.6, th * 0.045);
  for (let i = 1; i <= N; i++) {
    const p = lo[i];
    for (let k = 0; k < 3; k++) {
      g.beginPath(); g.moveTo(p[0] + (r() - 0.5) * L * 0.1, p[1] - th * 0.1);
      g.lineTo(p[0] + (r() - 0.5) * L * 0.1, p[1] + th * (0.06 + r() * 0.12)); g.stroke();
    }
  }
  if (snowAmt <= 0 || L < 3) return;
  // 雪の枕
  const st = th * (0.26 + r() * 0.26) * snowAmt * (b.snowK || 1);
  const t0s = b.part ? 0.15 + r() * 0.2 : 0.04, t1s = b.part ? 0.6 + r() * 0.25 : 1.0;
  const ph = r() * 6;
  const top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const t = t0s + (t1s - t0s) * i / N;
    const p = P(Math.min(1, t));
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, (i / N) * 1.02)), 0.5);
    const lump = 0.78 + 0.3 * Math.sin(t * 9 + ph) + 0.12 * r();
    const hh = th * 0.5 * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95))) * (1 - 0.25 * t);
    top.push([p[0] + nx * (hh * 0.35 + st * env * lump), p[1] + ny * (hh * 0.35 + st * env * lump)]);
    bot.push([p[0] - nx * hh * 0.25, p[1] - ny * hh * 0.25 + st * 0.15 * env]);
  }
  g.beginPath(); g.moveTo(bot[0][0], bot[0][1]);
  for (let i = 0; i <= N; i++) {
    if (i === 0) g.lineTo(top[0][0], top[0][1]);
    else g.quadraticCurveTo((top[i - 1][0] + top[i][0]) / 2 + nx * st * 0.25, (top[i - 1][1] + top[i][1]) / 2 + ny * st * 0.25, top[i][0], top[i][1]);
  }
  for (let i = N; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]);
  g.closePath();
  let minY = 1e9, maxY = -1e9;
  for (const p of top) minY = Math.min(minY, p[1]);
  for (const p of bot) maxY = Math.max(maxY, p[1]);
  const sg = g.createLinearGradient(0, minY, 0, maxY + 2);
  sg.addColorStop(0, b.lit ? C.snowH : C.snowL); sg.addColorStop(0.55, b.lit ? C.snowL : C.snowM); sg.addColorStop(1, C.snowS);
  g.fillStyle = sg; g.fill();
  // 雪の下の青い影
  g.strokeStyle = C.snowS; g.lineWidth = Math.max(1, st * 0.22);
  g.beginPath(); for (let i = 1; i < N; i++) { const p = bot[i]; if (i === 1) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); } g.stroke();
}
function drawPine(g, cx, baseY, h, w, o) {
  o = o || {};
  const r = rr(o.seed || 1);
  const fog = o.fog || 0;
  const fc = o.fogCol || FOG;
  const C = {
    dark: rgbStr(mixRGB(o.dark || [36, 56, 62], fc, fog)),
    dark2: rgbStr(mixRGB(o.dark2 || [20, 33, 38], fc, fog)),
    mid: rgbStr(mixRGB(o.mid || [56, 80, 86], fc, fog)),
    fringe: rgbStr(mixRGB(o.dark2 || [20, 33, 38], fc, fog), 0.55),
    needle: rgbStr(mixRGB([96, 124, 126], fc, fog), 0.35),
    snowL: rgbStr(mixRGB([238, 243, 251], fc, fog * 0.55)),
    snowM: rgbStr(mixRGB([206, 216, 234], fc, fog * 0.6)),
    snowS: rgbStr(mixRGB([140, 160, 196], fc, fog * 0.7), 0.8),
    snowH: rgbStr(mixRGB([255, 255, 255], fc, fog * 0.5), 0.75),
  };
  const top = baseY - h;
  const snowAmt = o.snow === undefined ? 1 : o.snow;
  if (o.trunk !== false) {
    g.fillStyle = rgbStr(mixRGB([58, 44, 40], fc, fog));
    g.beginPath(); g.moveTo(cx - w * 0.04, baseY + 4); g.lineTo(cx - w * 0.015, top + h * 0.2);
    g.lineTo(cx + w * 0.015, top + h * 0.2); g.lineTo(cx + w * 0.04, baseY + 4); g.closePath(); g.fill();
  }
  // 芯（奥の暗い部分）
  g.fillStyle = C.dark2;
  g.beginPath(); g.moveTo(cx, top); g.lineTo(cx - w * 0.3, baseY - h * 0.06); g.lineTo(cx + w * 0.3, baseY - h * 0.06); g.closePath(); g.fill();
  const tiers = [];
  let y = top + h * 0.04;
  while (y < baseY - h * 0.07) {
    const t = clamp((y - top) / h, 0, 1);
    const maxL = w / 2 * (0.16 + 0.84 * Math.pow(t, 0.85));
    const th = Math.min(0.36 * maxL, o.thMax || 34);
    const bs = [];
    const per = 1 + Math.floor(t * 1.6 + r() * 0.7);
    const stag = (tiers.length % 2 ? 1 : -1) * th * 0.45;
    for (const s of [-1, 1]) for (let k = 0; k < per; k++) {
      const L = maxL * (k === 0 ? 0.85 + 0.2 * r() : 0.5 + 0.3 * r());
      const droop = 0.1 + 0.22 * t + r() * 0.16;
      const ang = s > 0 ? droop : Math.PI - droop;
      bs.push({ x: cx + (r() - 0.5) * w * 0.03, y: y + s * stag + (r() - 0.5) * th * 0.3 + (k ? -th * 0.35 : 0), L, ang, s,
        lit: s < 0 && r() < 0.8, deep: k > 0, snowK: 0.6 + r() * 0.6, part: r() < 0.3, thMax: (o.thMax || 34) * 1.25 });
    }
    bs.sort((a, b) => (a.deep === b.deep) ? 0 : (a.deep ? -1 : 1));
    tiers.push(bs);
    y += Math.max(5, th * (o.gap || 1.05));
  }
  // 上の段から下の段へ（下の段の雪が上の段の垂れた葉に重なる）
  for (const bs of tiers) for (const b of bs) drawBough(g, b, C, snowAmt, r);
  // てっぺん
  g.fillStyle = C.dark;
  g.beginPath(); g.moveTo(cx, top - h * 0.03); g.lineTo(cx - w * 0.035, top + h * 0.07); g.lineTo(cx + w * 0.035, top + h * 0.07); g.closePath(); g.fill();
  if (snowAmt > 0) { g.fillStyle = C.snowL; g.beginPath(); g.ellipse(cx - 1, top + h * 0.03, w * 0.03, h * 0.025, 0, 0, TAU); g.fill(); }
}
// 遠景用の簡易な木
function drawFarPine(g, cx, baseY, h, w, fog, r) {
  const dark = rgbStr(mixRGB([38, 52, 74], FOG, fog));
  const snow = rgbStr(mixRGB([232, 238, 248], FOG, fog * 0.6));
  const n = 4 + Math.floor(h / 16);
  for (let i = n - 1; i >= 0; i--) {
    const t0 = i / n, t1 = (i + 1) / n;
    const y0 = baseY - h + h * t0 * 0.95, y1 = baseY - h + h * t1 * 0.95 + h * 0.06;
    const hw = w / 2 * (0.15 + 0.85 * t1);
    g.fillStyle = dark;
    g.beginPath(); g.moveTo(cx, y0); g.lineTo(cx - hw, y1); g.lineTo(cx + hw, y1); g.closePath(); g.fill();
    g.fillStyle = snow;
    g.beginPath(); g.moveTo(cx, y0 - 1); g.lineTo(cx - hw * 0.8, y1 - (y1 - y0) * 0.25);
    g.quadraticCurveTo(cx - hw * 0.2, y1 - (y1 - y0) * (0.1 + r() * 0.3), cx, y1 - (y1 - y0) * 0.35);
    g.quadraticCurveTo(cx + hw * 0.3, y1 - (y1 - y0) * (0.2 + r() * 0.3), cx + hw * 0.6, y1 - (y1 - y0) * 0.35);
    g.closePath(); g.fill();
  }
}

function paintFarForest(g) {
  const r = rr(91);
  // 霧の奥の森（密に）
  for (let i = 0; i < 260; i++) {
    const x = r() * W, base = 215 + r() * 80;
    const h = 36 + r() * 80;
    drawFarPine(g, x, base, h, h * 0.4, 0.5 + r() * 0.3, r);
  }
  const fg = g.createLinearGradient(0, 190, 0, 330);
  fg.addColorStop(0, rgbStr(FOG, 0)); fg.addColorStop(1, rgbStr(FOG, 0.5));
  g.fillStyle = fg; g.fillRect(0, 190, W, 150);
}

// --------------------------------------------------------------- 丘
function hillY(x) {
  return 318 - 78 * Math.exp(-Math.pow((x - 880) / 300, 2)) - 30 * Math.exp(-Math.pow((x - 1480) / 220, 2))
    - 20 * Math.exp(-Math.pow((x - 220) / 240, 2)) + 6 * Math.sin(x * 0.006);
}
function paintHills(g) {
  g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) g.lineTo(x, hillY(x));
  g.lineTo(W, H); g.closePath();
  const gr = g.createLinearGradient(0, 220, 0, 560);
  gr.addColorStop(0, '#e2e8f3'); gr.addColorStop(0.4, '#cfd8e8'); gr.addColorStop(1, '#bccadf');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  const r = rr(5);
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = 260 + r() * 260;
    const rx = 120 + r() * 260;
    const lit = r() < 0.5;
    const rg = g.createRadialGradient(x, y, 0, x, y, rx);
    rg.addColorStop(0, lit ? 'rgba(244,247,252,0.45)' : 'rgba(150,168,204,0.22)');
    rg.addColorStop(1, lit ? 'rgba(244,247,252,0)' : 'rgba(150,168,204,0)');
    g.fillStyle = rg; g.save(); g.translate(x, y); g.scale(1, 0.28); g.translate(-x, -y);
    g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
  }
  // 丘の稜線のやわらかい影
  g.strokeStyle = 'rgba(170,186,214,0.35)'; g.lineWidth = 3;
  g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, hillY(x) + 3); g.stroke();
  g.restore();
  // 枯れた茂み
  const r2 = rr(44);
  const bushes = [[640, 312], [700, 320], [760, 330], [1110, 300], [590, 360], [180, 330]];
  for (const b of bushes) twigBush(g, b[0], b[1], 30 + r2() * 30, r2, 'rgba(95,90,105,0.55)');
}

function twigBush(g, x, y, h, r, col) {
  g.strokeStyle = col; g.lineCap = 'round';
  const n = 6 + Math.floor(r() * 6);
  for (let i = 0; i < n; i++) {
    let a = -Math.PI / 2 + (r() - 0.5) * 1.3, px = x + (r() - 0.5) * 10, py = y;
    let len = h * (0.5 + r() * 0.6);
    g.lineWidth = 1.6;
    for (let s = 0; s < 4; s++) {
      const nx = px + Math.cos(a) * len / 4, ny = py + Math.sin(a) * len / 4;
      g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      if (r() < 0.5) {
        const ba = a + (r() < 0.5 ? -0.6 : 0.6);
        g.lineWidth = 0.9;
        g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(ba) * len * 0.2, ny + Math.sin(ba) * len * 0.2); g.stroke();
        g.lineWidth = 1.4;
      }
      px = nx; py = ny; a += (r() - 0.5) * 0.4;
    }
  }
}

// --------------------------------------------------------------- 中景の木
function paintMidTrees(g) {
  LAYOUT.trees.length = 0;
  const r = rr(123);
  const T = [];
  // 丘の向こうの森（遠いほど小さく霧の中）
  for (let x = 440; x < 1910; x += 26 + r() * 40) {
    const dens = fbm(x * 0.004, 3.3, 2);
    if (dens < 0.36 && r() < 0.7) continue;
    for (let k = 0; k < (dens > 0.55 ? 2 : 1); k++) {
      const d = r();
      const xx = x + (r() - 0.5) * 30;
      const base = hillY(xx) - 26 + d * 64;
      const h = 80 + d * 190 + r() * 30;
      T.push([xx, base, h, h * (0.4 + r() * 0.14), 0.62 - d * 0.34]);
    }
  }
  // 手前の大きな木
  T.push([280, 292, 330, 200, 0.16], [1870, 240, 300, 220, 0.12], [1300, 268, 250, 150, 0.2], [1175, 262, 240, 140, 0.22],
    [520, 306, 210, 96, 0.2], [610, 300, 180, 84, 0.24], [405, 348, 285, 196, 0.05], [100, 336, 440, 318, 0.0]);
  T.sort((a, b) => b[4] - a[4]);
  T.forEach((t, i) => {
    drawPine(g, t[0], t[1], t[2], t[3], { seed: 40 + i * 7, fog: t[4], tierH: t[2] > 250 ? 19 : 15 });
    if (t[4] < 0.3) LAYOUT.trees.push({ x: t[0], y: t[1], h: t[2], w: t[3] });
  });
}

// --------------------------------------------------------------- 柵
function woodGrad(g, x0, y0, x1, y1, a, b, c) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, a); gr.addColorStop(0.45, b); gr.addColorStop(1, c);
  return gr;
}
function paintFence(g) {
  const r = rr(21);
  // 柵の向こう側の雪面（柵の足元）
  // レール
  const rails = [[LAYOUT.railTop, 20], [LAYOUT.railBot, 18]];
  for (const [fy, th] of rails) {
    for (let x0 = -20; x0 < 1290; x0 += 300) {
      const x1 = Math.min(x0 + 310, 1290);
      g.beginPath();
      g.moveTo(x0, fy(x0) - th / 2);
      g.quadraticCurveTo((x0 + x1) / 2, fy((x0 + x1) / 2) - th / 2 + 3, x1, fy(x1) - th / 2);
      g.lineTo(x1, fy(x1) + th / 2);
      g.quadraticCurveTo((x0 + x1) / 2, fy((x0 + x1) / 2) + th / 2 + 3, x0, fy(x0) + th / 2);
      g.closePath();
      g.fillStyle = woodGrad(g, 0, fy(x0) - th / 2, 0, fy(x0) + th / 2, '#7a604f', '#5a4538', '#2f241f');
      g.fill();
      g.strokeStyle = 'rgba(30,20,16,0.35)'; g.lineWidth = 1;
      for (let k = 0; k < 5; k++) {
        const yy = fy(x0) - th / 2 + 3 + r() * (th - 6);
        g.beginPath(); g.moveTo(x0 + r() * 40, yy); g.lineTo(x1 - r() * 40, yy + (r() - 0.5) * 3); g.stroke();
      }
    }
    // レールの上の雪
    g.fillStyle = '#eef2f8';
    for (let x = -20; x < 1290; x += 14) {
      if (fbm(x * 0.01, th, 2) < 0.38) continue;
      const yy = fy(x) - th / 2 + 1;
      g.beginPath(); g.ellipse(x + 7, yy, 11, 4 + r() * 4, 0, Math.PI, TAU); g.fill();
    }
    g.fillStyle = 'rgba(160,176,206,0.5)';
    for (let x = -20; x < 1290; x += 14) {
      if (fbm(x * 0.01, th, 2) < 0.38) continue;
      g.fillRect(x, fy(x) - th / 2, 14, 1.5);
    }
  }
  // 支柱
  for (const px of LAYOUT.fencePosts) {
    const top = LAYOUT.railTop(px) - 40 - r() * 8, bot = 560;
    const w = 34 + r() * 8;
    g.beginPath();
    g.moveTo(px - w / 2, bot); g.lineTo(px - w / 2 + 2, top + 6);
    g.quadraticCurveTo(px, top - 4, px + w / 2 - 2, top + 6); g.lineTo(px + w / 2, bot); g.closePath();
    g.fillStyle = woodGrad(g, px - w / 2, 0, px + w / 2, 0, '#7d6352', '#574236', '#2c211c');
    g.fill();
    g.strokeStyle = 'rgba(30,20,15,0.4)'; g.lineWidth = 1.2;
    for (let k = 0; k < 4; k++) {
      const xx = px - w / 2 + 5 + r() * (w - 10);
      g.beginPath(); g.moveTo(xx, top + 10 + r() * 20); g.lineTo(xx + (r() - 0.5) * 3, bot - r() * 40); g.stroke();
    }
    // 雪のキャップ
    const cg = g.createLinearGradient(0, top - 18, 0, top + 8);
    cg.addColorStop(0, '#f6f8fc'); cg.addColorStop(1, '#c4cfe2');
    g.fillStyle = cg;
    g.beginPath(); g.ellipse(px, top + 2, w / 2 + 5, 15, 0, Math.PI, TAU);
    g.quadraticCurveTo(px + w / 2 + 3, top + 9, px, top + 8); g.quadraticCurveTo(px - w / 2 - 3, top + 9, px - w / 2 - 5, top + 2);
    g.fill();
  }
}

// --------------------------------------------------------------- 広場の地面
function softBlob(g, x, y, rx, ry, col, a) {
  const rg = g.createRadialGradient(x, y, 0, x, y, rx);
  rg.addColorStop(0, rgbStr(col, a)); rg.addColorStop(1, rgbStr(col, 0));
  g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y);
  g.fillStyle = rg; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
}
function paintGround(g) {
  const r = rr(77);
  g.beginPath(); g.moveTo(0, 548);
  for (let x = 0; x <= W; x += 20) g.lineTo(x, 540 + 10 * Math.sin(x * 0.013) + 6 * fbm(x * 0.02, 3, 2));
  g.lineTo(W, H); g.lineTo(0, H); g.closePath();
  const gr = g.createLinearGradient(0, 530, 0, H);
  gr.addColorStop(0, '#b7c4dd'); gr.addColorStop(0.18, '#bfcae0'); gr.addColorStop(0.45, '#c8d0e3');
  gr.addColorStop(0.72, '#cbcadb'); gr.addColorStop(1, '#bbb9cc');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  // 大きなうねり（光と影）
  for (let i = 0; i < 90; i++) {
    const y = 560 + Math.pow(r(), 0.8) * 720, x = r() * W;
    const p = persp(y);
    const rx = (90 + r() * 280) * p * 1.6;
    const lit = r() < 0.55;
    softBlob(g, x, y, rx, rx * 0.26, lit ? [244, 247, 253] : [132, 148, 190], lit ? 0.38 : 0.2);
  }
  // 小さな凸凹
  for (let i = 0; i < 900; i++) {
    const y = 570 + Math.pow(r(), 0.7) * 710, x = r() * W, p = persp(y);
    const rx = (8 + r() * 26) * p * 1.4;
    softBlob(g, x, y, rx, rx * 0.45, r() < 0.5 ? [250, 251, 255] : [128, 142, 182], 0.18 + r() * 0.12);
  }
  // こんもりした雪のかたまり
  for (let i = 0; i < 46; i++) {
    const y = 760 + Math.pow(r(), 0.8) * 520, x = r() * W, p = persp(y);
    const rx = (30 + r() * 70) * p * 1.5;
    softBlob(g, x + rx * 0.15, y + rx * 0.12, rx * 1.1, rx * 0.32, [124, 140, 186], 0.22);
    softBlob(g, x, y, rx, rx * 0.3, [252, 253, 255], 0.55);
  }
  // 雪の粒
  for (let i = 0; i < 6000; i++) {
    const y = 545 + r() * 740, x = r() * W, p = persp(y);
    const s = (0.6 + r() * 1.5) * p;
    g.fillStyle = r() < 0.6 ? 'rgba(255,255,255,' + (0.25 + r() * 0.5) + ')' : 'rgba(120,135,178,' + (0.08 + r() * 0.14) + ')';
    g.fillRect(x, y, s, s * 0.8);
  }
  // 足跡の列
  for (let tr = 0; tr < 9; tr++) {
    let x = 350 + r() * 1200, y = 780 + r() * 480;
    let a = r() * TAU;
    const steps = 6 + Math.floor(r() * 14);
    for (let s = 0; s < steps; s++) {
      const p = persp(y);
      footprint(g, x, y, p * (1.7 + r() * 0.5), a, r, s % 2 ? 1 : -1);
      x += Math.cos(a) * 60 * p; y += Math.sin(a) * 34 * p;
      a += (r() - 0.5) * 0.5;
      if (y < 760 || y > 1270) break;
    }
  }
  // 薄い土色の踏み跡
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const x = lerp(880, 1000, t) + Math.sin(t * 5) * 70 + (r() - 0.5) * 70, y = lerp(1290, 860, t);
    const p = persp(y);
    softBlob(g, x, y, 95 * p, 30 * p, [140, 118, 116], 0.11);
  }
  g.restore();
  // 柵の根元の青い影
  const sg = g.createLinearGradient(0, 535, 0, 600);
  sg.addColorStop(0, 'rgba(120,136,178,0.35)'); sg.addColorStop(1, 'rgba(120,136,178,0)');
  g.fillStyle = sg; g.fillRect(0, 535, 1260, 65);
}
function footprint(g, x, y, p, ang, r, side) {
  const fx = x + Math.cos(ang + Math.PI / 2) * 7 * p * side, fy = y + Math.sin(ang + Math.PI / 2) * 4 * p * side;
  g.save(); g.translate(fx, fy); g.scale(1, 0.5); g.rotate(ang);
  g.fillStyle = 'rgba(112,128,172,0.22)';
  g.beginPath(); g.ellipse(0, 0, 13 * p, 7 * p, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(96,110,156,0.16)';
  g.beginPath(); g.ellipse(-2 * p, -1 * p, 9 * p, 4.5 * p, 0, 0, TAU); g.fill();
  g.restore();
  softBlob(g, fx, fy + 5 * p, 13 * p, 3.5 * p, [252, 253, 255], 0.35);
}

// --------------------------------------------------------------- 丸太の山
function logEnd(g, x, y, rx, ry, r) {
  const gr = g.createRadialGradient(x - rx * 0.2, y - ry * 0.2, 0, x, y, Math.max(rx, ry));
  gr.addColorStop(0, '#c49a6c'); gr.addColorStop(0.55, '#a47a52'); gr.addColorStop(0.85, '#7c5838'); gr.addColorStop(1, '#4a3324');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(110,75,45,0.35)'; g.lineWidth = 1;
  for (let k = 1; k < 5; k++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, rx * k / 5.4, ry * k / 5.4, 0, 0, TAU); g.stroke(); }
  g.strokeStyle = 'rgba(70,45,30,0.5)'; g.lineWidth = 1.3;
  const a = r() * TAU;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rx * 0.8, y + Math.sin(a) * ry * 0.8); g.stroke();
  g.strokeStyle = '#3d2a1e'; g.lineWidth = 2.5;
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke();
}
function logBody(g, x, y, R, len, ang, r) {
  // 端(x,y)から奥へ伸びる丸太
  g.save(); g.translate(x, y); g.rotate(ang);
  const gr = g.createLinearGradient(0, -R, 0, R);
  gr.addColorStop(0, '#8a6a52'); gr.addColorStop(0.3, '#6b4e3b'); gr.addColorStop(0.75, '#43312a'); gr.addColorStop(1, '#271c18');
  g.fillStyle = gr; g.fillRect(-len, -R, len, R * 2);
  g.strokeStyle = 'rgba(30,20,15,0.45)'; g.lineWidth = 1.2;
  for (let k = 0; k < 9; k++) {
    const yy = -R + r() * R * 2;
    g.beginPath(); g.moveTo(-len + r() * 20, yy); g.lineTo(-r() * 20, yy + (r() - 0.5) * 4); g.stroke();
  }
  g.restore();
}
function snowCapOn(g, x0, x1, y, th, r) {
  const cg = g.createLinearGradient(0, y - th, 0, y + th * 0.6);
  cg.addColorStop(0, '#f7f9fd'); cg.addColorStop(1, '#c1cce0');
  g.fillStyle = cg;
  g.beginPath(); g.moveTo(x0, y + th * 0.3);
  const n = Math.max(2, Math.floor((x1 - x0) / 18));
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    g.lineTo(x, y - th * (0.6 + r() * 0.5) * Math.sin(Math.PI * (0.15 + 0.7 * i / n)));
  }
  g.lineTo(x1, y + th * 0.3);
  for (let i = n; i >= 0; i--) g.lineTo(lerp(x0, x1, i / n), y + th * (0.15 + r() * 0.45));
  g.closePath(); g.fill();
}
function paintLogPile(g) {
  const r = rr(31);
  const rows = [
    { y: 540, xs: [120, 180, 238], R: 26 },
    { y: 590, xs: [40, 98, 156, 214, 272], R: 27 },
    { y: 645, xs: [16, 72, 130, 188, 246], R: 28 },
    { y: 700, xs: [40, 98, 156, 214, 272], R: 29 },
  ];
  for (const row of rows) {
    for (const x of row.xs) logBody(g, x, row.y, row.R, 150, -0.12, r);
    for (const x of row.xs) logEnd(g, x, row.y, row.R * 0.86, row.R, r);
  }
  // 上に積もった雪
  snowCapOn(g, 90, 270, 516, 14, r);
  snowCapOn(g, 0, 300, 566, 10, r);
  snowCapOn(g, 0, 130, 620, 8, r);
  snowCapOn(g, 240, 310, 620, 8, r);
  // 足元の吹きだまり
  drift(g, 160, 748, 200, 26, r);
}
function drift(g, cx, y, rx, ry, r) {
  const gr = g.createLinearGradient(0, y - ry, 0, y + ry);
  gr.addColorStop(0, '#f3f6fb'); gr.addColorStop(0.6, '#d9e0ed'); gr.addColorStop(1, 'rgba(200,210,230,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(cx - rx, y + ry * 0.6);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    g.lineTo(cx - rx + t * rx * 2, y - ry * Math.sin(Math.PI * t) * (0.7 + r() * 0.4));
  }
  g.lineTo(cx + rx, y + ry * 0.8); g.closePath(); g.fill();
}

// --------------------------------------------------------------- 荷車
function paintCart(g) {
  const r = rr(55);
  // 取っ手
  g.lineCap = 'round';
  g.strokeStyle = '#4a372c'; g.lineWidth = 11;
  g.beginPath(); g.moveTo(400, 612); g.lineTo(296, 540); g.stroke();
  g.beginPath(); g.moveTo(430, 590); g.lineTo(372, 500); g.stroke();
  g.strokeStyle = 'rgba(150,115,85,0.6)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(398, 607); g.lineTo(298, 537); g.stroke();
  g.beginPath(); g.moveTo(428, 586); g.lineTo(372, 503); g.stroke();
  // 箱（側面）
  g.beginPath(); g.moveTo(395, 612); g.lineTo(625, 598); g.lineTo(618, 690); g.lineTo(410, 708); g.closePath();
  g.fillStyle = woodGrad(g, 0, 598, 0, 708, '#8b6c52', '#6c513f', '#3f2e25'); g.fill();
  g.strokeStyle = 'rgba(35,24,18,0.6)'; g.lineWidth = 2;
  for (let k = 1; k < 4; k++) { const t = k / 4; g.beginPath(); g.moveTo(lerp(395, 410, t), lerp(612, 708, t)); g.lineTo(lerp(625, 618, t), lerp(598, 690, t)); g.stroke(); }
  // 角柱
  g.fillStyle = '#4b382c'; g.fillRect(398, 606, 14, 104); g.fillRect(606, 594, 14, 98);
  // 縁
  g.fillStyle = '#9a7a5e'; g.fillRect(392, 598, 236, 10);
  // 脚
  g.fillStyle = '#3d2d24'; g.fillRect(580, 686, 12, 58);
  // 車輪
  const wx = 432, wy = 712, wr = 46;
  g.lineWidth = 9; g.strokeStyle = '#3a2a22'; g.beginPath(); g.arc(wx, wy, wr, 0, TAU); g.stroke();
  g.lineWidth = 3; g.strokeStyle = '#8a6a50'; g.beginPath(); g.arc(wx, wy, wr - 3, -2.6, -0.6); g.stroke();
  g.lineWidth = 5; g.strokeStyle = '#4e3a2e';
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr); g.stroke(); }
  g.fillStyle = '#2d211b'; g.beginPath(); g.arc(wx, wy, 9, 0, TAU); g.fill();
  g.fillStyle = '#eef2f8'; g.beginPath(); g.ellipse(wx - 6, wy - wr - 2, 22, 5, -0.1, Math.PI, TAU); g.fill();
  drift(g, 500, 760, 170, 22, r);
  // 竹ぼうき
  g.strokeStyle = '#7d5f43'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(590, 432); g.lineTo(652, 640); g.stroke();
  g.strokeStyle = 'rgba(180,140,100,0.6)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(588, 434); g.lineTo(650, 640); g.stroke();
  const bx = 655, by = 640;
  for (let k = 0; k < 46; k++) {
    const t = k / 46;
    g.strokeStyle = k % 3 ? '#a8854e' : '#7e6036'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx - 8 + t * 16, by - 10); g.quadraticCurveTo(bx - 10 + t * 30, by + 30, bx - 26 + t * 72, by + 70 + r() * 6); g.stroke();
  }
  g.fillStyle = '#5b4228'; g.fillRect(bx - 12, by - 12, 26, 8); g.fillRect(bx - 14, by + 4, 30, 6);
}

// --------------------------------------------------------------- 小屋
function logStripe(g, x0, x1, y, h, r, warm) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, warm ? '#86624a' : '#7a5a44'); gr.addColorStop(0.3, '#694a37');
  gr.addColorStop(0.8, '#47322a'); gr.addColorStop(1, '#2a1d17');
  g.fillStyle = gr; g.fillRect(x0, y, x1 - x0, h);
  g.strokeStyle = 'rgba(28,18,12,0.35)'; g.lineWidth = 1;
  for (let k = 0; k < 4; k++) {
    const yy = y + 3 + r() * (h - 6);
    const xa = x0 + r() * (x1 - x0) * 0.3;
    g.beginPath(); g.moveTo(xa, yy); g.bezierCurveTo(xa + 60, yy + 2, xa + 120, yy - 2, Math.min(x1, xa + 80 + r() * (x1 - x0) * 0.6), yy + (r() - 0.5) * 3); g.stroke();
  }
  g.strokeStyle = 'rgba(190,150,110,0.12)';
  for (let k = 0; k < 2; k++) {
    const yy = y + 2 + r() * 4;
    g.beginPath(); g.moveTo(x0 + r() * 40, yy); g.lineTo(x1 - r() * 40, yy); g.stroke();
  }
  if (r() < 0.5) {
    const kx = x0 + r() * (x1 - x0), ky = y + h * 0.5;
    g.fillStyle = 'rgba(40,26,18,0.6)'; g.beginPath(); g.ellipse(kx, ky, 5, 3, 0, 0, TAU); g.fill();
  }
}
function paintCabin(g) {
  const r = rr(61);
  const A = LAYOUT.apex, EL = LAYOUT.eaveL, ER = LAYOUT.eaveR, RR = LAYOUT.ridgeR, EF = LAYOUT.eaveFar;
  // --- 側面の壁（右）
  g.save();
  g.beginPath(); g.rect(1650, 330, 280, 470); g.clip();
  for (let y = 330; y < 800; y += 27) logStripe(g, 1650, 1930, y, 27, r, false);
  g.restore();
  // 扉
  const D = LAYOUT.door;
  g.fillStyle = '#2b1e18'; g.fillRect(D.x - 10, D.y - 12, D.w + 20, D.h + 14);
  for (let k = 0; k < 5; k++) {
    const px = D.x + k * D.w / 5;
    const gr = g.createLinearGradient(px, 0, px + D.w / 5, 0);
    gr.addColorStop(0, '#6b4c39'); gr.addColorStop(0.5, '#5a3f30'); gr.addColorStop(1, '#3f2c22');
    g.fillStyle = gr; g.fillRect(px + 1, D.y, D.w / 5 - 2, D.h);
    g.strokeStyle = 'rgba(25,16,12,0.35)'; g.lineWidth = 1;
    for (let j = 0; j < 3; j++) { const xx = px + 4 + r() * (D.w / 5 - 8); g.beginPath(); g.moveTo(xx, D.y + 5); g.lineTo(xx + (r() - 0.5) * 3, D.y + D.h - 5); g.stroke(); }
  }
  g.fillStyle = '#4e382b'; g.fillRect(D.x, D.y + 70, D.w, 16); g.fillRect(D.x, D.y + D.h - 90, D.w, 16);
  g.save(); g.translate(D.x, D.y + 86); g.rotate(-Math.atan2(D.h - 176, D.w)); g.fillRect(0, 0, Math.hypot(D.w, D.h - 176), 14); g.restore();
  // 取っ手
  g.strokeStyle = '#2a2a2e'; g.lineWidth = 4; g.beginPath(); g.arc(D.x + 22, D.y + 222, 10, 0, TAU); g.stroke();
  g.fillStyle = '#55555c'; g.fillRect(D.x + 14, D.y + 205, 16, 10);
  // --- 正面（切妻）の壁
  g.save();
  g.beginPath(); g.moveTo(1250, 800); g.lineTo(1250, 338); g.lineTo(A[0], A[1] + 34); g.lineTo(1652, 340); g.lineTo(1652, 800); g.closePath(); g.clip();
  for (let y = 180; y < 800; y += 30) logStripe(g, 1240, 1660, y, 30, r, true);
  // 軒下の影
  const sh = g.createLinearGradient(0, 170, 0, 420);
  sh.addColorStop(0, 'rgba(18,12,14,0.75)'); sh.addColorStop(1, 'rgba(18,12,14,0)');
  g.fillStyle = sh; g.fillRect(1240, 170, 420, 250);
  // 地面付近の陰
  const sh2 = g.createLinearGradient(0, 650, 0, 800);
  sh2.addColorStop(0, 'rgba(18,12,14,0)'); sh2.addColorStop(1, 'rgba(18,12,14,0.5)');
  g.fillStyle = sh2; g.fillRect(1240, 650, 420, 150);
  g.restore();
  // 側壁の軒下影
  const sh3 = g.createLinearGradient(0, 340, 0, 470);
  sh3.addColorStop(0, 'rgba(18,12,14,0.7)'); sh3.addColorStop(1, 'rgba(18,12,14,0)');
  g.fillStyle = sh3; g.fillRect(1650, 340, 280, 130);
  // 角の柱と丸太の小口
  g.fillStyle = woodGrad(g, 1632, 0, 1672, 0, '#7f5e46', '#5b4031', '#2e2019');
  g.fillRect(1632, 330, 40, 470);
  for (let y = 350; y < 790; y += 30) { logEnd(g, 1252, y + 15, 10, 14, r); }
  // 窓
  const F = LAYOUT.frame, G = LAYOUT.glass;
  g.fillStyle = '#3b2a1f'; g.fillRect(F.x, F.y, F.w, F.h);
  g.fillStyle = woodGrad(g, 0, F.y, 0, F.y + F.h, '#6f523e', '#57402f', '#3a2a20');
  g.fillRect(F.x + 4, F.y + 4, F.w - 8, 18); g.fillRect(F.x + 4, F.y + 4, 22, F.h - 8); g.fillRect(F.x + F.w - 26, F.y + 4, 22, F.h - 8);
  const gl = g.createLinearGradient(G.x, G.y, G.x + G.w, G.y + G.h);
  gl.addColorStop(0, '#3b3d50'); gl.addColorStop(1, '#25242f');
  g.fillStyle = gl; g.fillRect(G.x, G.y, G.w, G.h);
  // 窓の下の板
  g.fillStyle = woodGrad(g, 0, 566, 0, 592, '#8a674d', '#6a4c39', '#3a2a20');
  g.fillRect(F.x - 14, 566, F.w + 28, 24);
  snowCapOn(g, F.x - 12, F.x + F.w + 12, 566, 9, r);
  // --- 屋根の構造（破風板）
  g.lineCap = 'butt';
  const board = (a, b, th, col) => {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    g.save(); g.translate(a[0], a[1]); g.rotate(ang);
    g.fillStyle = woodGrad(g, 0, 0, 0, th, col[0], col[1], col[2]); g.fillRect(-6, 0, len + 12, th);
    g.restore();
  };
  board([A[0], A[1] + 10], [EL[0] + 4, EL[1] + 4], 26, ['#8a6a50', '#634837', '#3a2a20']);
  board([A[0], A[1] + 12], [ER[0] - 30, ER[1] - 6], 22, ['#6e5240', '#4e3a2d', '#2e2119']);
  // 母屋の小口
  for (const t of [0.22, 0.55, 0.86]) {
    logEnd(g, lerp(A[0], EL[0], t) + 4, lerp(A[1], EL[1], t) + 46, 14, 15, r);
  }
  for (const t of [0.45, 0.88]) {
    logEnd(g, lerp(A[0], ER[0], t) + 2, lerp(A[1], ER[1], t) + 40, 13, 14, r);
  }
  // --- 屋根の雪（右の面）
  g.beginPath();
  g.moveTo(A[0] - 6, A[1] - 6);
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    g.lineTo(lerp(A[0], RR[0], t), lerp(A[1], RR[1], t) - 10 - 8 * Math.sin(t * 9) - r() * 6);
  }
  g.lineTo(EF[0] + 4, EF[1] - 6);
  // 軒先の分厚い雪
  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    g.lineTo(lerp(ER[0] - 8, EF[0], t), lerp(ER[1], EF[1], t) + 10 + 9 * Math.sin(t * 17 + 1) + r() * 6);
  }
  g.closePath();
  const rg = g.createLinearGradient(1500, 120, 1700, 380);
  rg.addColorStop(0, '#f8fafd'); rg.addColorStop(0.55, '#e4eaf4'); rg.addColorStop(1, '#bfcbe0');
  g.fillStyle = rg; g.fill();
  // 軒先の厚みの影
  g.beginPath();
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = lerp(ER[0] - 8, EF[0], t), y = lerp(ER[1], EF[1], t);
    if (i === 0) g.moveTo(x, y - 20); else g.lineTo(x, y - 20 - 3 * Math.sin(t * 11));
  }
  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    g.lineTo(lerp(ER[0] - 8, EF[0], t), lerp(ER[1], EF[1], t) + 10 + 9 * Math.sin(t * 17 + 1));
  }
  g.closePath();
  const eg = g.createLinearGradient(0, 320, 0, 370);
  eg.addColorStop(0, 'rgba(190,204,226,0.4)'); eg.addColorStop(1, 'rgba(150,168,204,0.95)');
  g.fillStyle = eg; g.fill();
  // 屋根面の起伏
  g.save();
  for (let i = 0; i < 26; i++) {
    const t = r(), u = r();
    const x = lerp(lerp(A[0], RR[0], t), lerp(ER[0], EF[0], t), u), y = lerp(lerp(A[1], RR[1], t), lerp(ER[1], EF[1], t), u);
    const rgd = g.createRadialGradient(x, y, 0, x, y, 60);
    rgd.addColorStop(0, r() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(170,186,214,0.25)'); rgd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rgd; g.beginPath(); g.ellipse(x, y, 60, 22, -0.1, 0, TAU); g.fill();
  }
  g.restore();
  // --- 左の斜面の雪（厚く張り出す）
  g.beginPath();
  g.moveTo(A[0] + 8, A[1] - 14);
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    g.lineTo(lerp(A[0], EL[0], t) - 4, lerp(A[1], EL[1], t) - 16 - 5 * Math.sin(t * 7) - r() * 4);
  }
  g.lineTo(EL[0] - 18, EL[1] + 4);
  g.quadraticCurveTo(EL[0] - 14, EL[1] + 22, EL[0] + 4, EL[1] + 18);
  for (let i = 10; i >= 0; i--) {
    const t = i / 10;
    g.lineTo(lerp(A[0], EL[0], t) + 6, lerp(A[1], EL[1], t) + 8 + 6 * Math.sin(t * 13) + r() * 4);
  }
  g.closePath();
  const lg = g.createLinearGradient(A[0], A[1] - 20, A[0] - 60, A[1] + 60);
  lg.addColorStop(0, '#fbfcfe'); lg.addColorStop(1, '#cdd7e7');
  g.fillStyle = lg; g.fill();
  g.strokeStyle = 'rgba(150,166,200,0.6)'; g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = lerp(A[0], EL[0], t) + 6, y = lerp(A[1], EL[1], t) + 8 + 6 * Math.sin(t * 13);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  // --- 煙突
  const C = LAYOUT.chimney;
  const cgr = g.createLinearGradient(C.x, 0, C.x + C.w, 0);
  cgr.addColorStop(0, '#5e5a5c'); cgr.addColorStop(0.35, '#8f8a88'); cgr.addColorStop(0.6, '#6c6766'); cgr.addColorStop(1, '#3c393b');
  g.fillStyle = cgr; g.fillRect(C.x + 6, C.top + 14, C.w - 12, C.base - C.top - 14);
  g.fillRect(C.x, C.top, C.w, 18);
  g.fillStyle = 'rgba(30,25,25,0.6)'; g.fillRect(C.x + 6, C.top + 18, C.w - 12, 4);
  g.fillStyle = 'rgba(60,40,30,0.35)'; g.fillRect(C.x + 6, C.top + 60, C.w - 12, 8);
  g.fillStyle = '#eef2f8';
  g.beginPath(); g.ellipse(C.x + C.w / 2, C.top + 2, C.w / 2 + 3, 7, 0, Math.PI, TAU); g.fill();
  g.beginPath(); g.ellipse(C.x + C.w / 2, C.base - 6, C.w / 2 + 16, 14, 0, Math.PI, TAU); g.fill();
  // 小屋の足元の雪
  drift(g, 1450, 795, 230, 22, r);
  drift(g, 1790, 790, 160, 24, r);
}

// --------------------------------------------------------------- 作業台まわり
function paintBench(g) {
  const r = rr(71);
  const B = LAYOUT.bench;
  // 立てかけた道具（台の左）
  g.lineCap = 'round';
  g.strokeStyle = '#6e5038'; g.lineWidth = 9; g.beginPath(); g.moveTo(1205, 600); g.lineTo(1238, 458); g.stroke();
  g.fillStyle = '#7d7f86'; g.beginPath(); g.moveTo(1226, 452); g.lineTo(1262, 470); g.lineTo(1256, 488); g.lineTo(1232, 478); g.closePath(); g.fill();
  g.strokeStyle = '#7a5a40'; g.lineWidth = 7; g.beginPath(); g.moveTo(1262, 600); g.lineTo(1300, 470); g.stroke();
  g.strokeStyle = '#3c3a3e'; g.lineWidth = 5; g.beginPath(); g.moveTo(1297, 468); g.lineTo(1318, 452); g.stroke();
  // 台の下の丸太
  const ys = [770, 742, 714];
  ys.forEach((y, i) => { for (let k = 0; k < 5 - i; k++) logEnd(g, 1218 + k * 40 + i * 20, y, 17, 19, r); });
  // 袋
  g.fillStyle = woodGrad(g, 0, 712, 0, 790, '#a48a68', '#84694d', '#5a4532');
  g.beginPath(); g.moveTo(1440, 790); g.quadraticCurveTo(1430, 730, 1462, 716); g.quadraticCurveTo(1500, 706, 1522, 728); g.quadraticCurveTo(1540, 760, 1528, 790); g.closePath(); g.fill();
  // 天板と脚
  g.fillStyle = '#3f2e24';
  g.fillRect(B.x + 26, 628, 16, 176); g.fillRect(B.x + B.w - 70, 622, 16, 178); g.fillRect(B.x + 160, 632, 12, 150);
  g.beginPath(); g.moveTo(B.x, 612); g.lineTo(B.x + B.w - 30, 594); g.lineTo(B.x + B.w, 612); g.lineTo(B.x + 26, 634); g.closePath();
  g.fillStyle = woodGrad(g, 0, 594, 0, 634, '#9b7a5c', '#86664b', '#6a4f3b'); g.fill();
  g.fillStyle = woodGrad(g, 0, 612, 0, 650, '#6a4e3a', '#4f3a2c', '#33251d');
  g.beginPath(); g.moveTo(B.x, 612); g.lineTo(B.x + 26, 634); g.lineTo(B.x + B.w, 612); g.lineTo(B.x + B.w, 630); g.lineTo(B.x + 26, 654); g.lineTo(B.x, 632); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(40,28,20,0.4)'; g.lineWidth = 1;
  for (let k = 0; k < 6; k++) { const t = r(); g.beginPath(); g.moveTo(B.x + 20, 614 + t * 14); g.lineTo(B.x + B.w - 20, 600 + t * 14); g.stroke(); }
  // 台の上の雪と木片
  snowCapOn(g, B.x + 8, B.x + 90, 608, 8, r);
  g.fillStyle = '#b48a5c'; g.fillRect(1180, 592, 40, 20); g.fillStyle = '#8a6646'; g.fillRect(1180, 608, 40, 4);
  // シャベル
  g.strokeStyle = '#6a4c35'; g.lineWidth = 8; g.beginPath(); g.moveTo(1592, 548); g.lineTo(1565, 700); g.stroke();
  g.strokeStyle = '#2f2f33'; g.lineWidth = 6; g.beginPath(); g.moveTo(1578, 545); g.lineTo(1610, 551); g.stroke();
  const sg = g.createLinearGradient(1530, 0, 1600, 0);
  sg.addColorStop(0, '#5c6168'); sg.addColorStop(0.5, '#9aa0a8'); sg.addColorStop(1, '#4b5056');
  g.fillStyle = sg;
  g.beginPath(); g.moveTo(1540, 695); g.lineTo(1592, 703); g.quadraticCurveTo(1596, 760, 1560, 784); g.quadraticCurveTo(1530, 760, 1540, 695); g.closePath(); g.fill();
  // 手前の小さなモミ
  drawPine(g, 1075, 690, 235, 190, { seed: 501, fog: 0, tierH: 24, dark: [34, 62, 52], dark2: [18, 38, 32], mid: [56, 92, 74], snow: 0.55 });
  // バケツ（石炭）
  paintBucket(g, LAYOUT.bucket.x, LAYOUT.bucket.y, 1, true, r);
  // 袋（にんじん）
  paintSack(g, LAYOUT.sack.x, LAYOUT.sack.y, r);
  drift(g, 1080, 812, 120, 16, r);
}
function paintBucket(g, cx, cy, s, coal, r) {
  g.save(); g.translate(cx, cy); g.scale(s, s);
  const bg = g.createLinearGradient(-50, 0, 50, 0);
  bg.addColorStop(0, '#5f666e'); bg.addColorStop(0.3, '#b9c0c7'); bg.addColorStop(0.55, '#8c939b'); bg.addColorStop(1, '#4c5259');
  g.fillStyle = bg;
  g.beginPath(); g.moveTo(-50, -38); g.lineTo(50, -38); g.lineTo(42, 40); g.quadraticCurveTo(0, 48, -42, 40); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(50,55,60,0.7)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-48, -18); g.quadraticCurveTo(0, -12, 48, -18); g.stroke();
  g.beginPath(); g.moveTo(-44, 22); g.quadraticCurveTo(0, 30, 44, 22); g.stroke();
  g.fillStyle = '#6d747b'; g.beginPath(); g.ellipse(0, -38, 51, 10, 0, 0, TAU); g.fill();
  g.fillStyle = '#2b2d31'; g.beginPath(); g.ellipse(0, -38, 45, 7, 0, 0, TAU); g.fill();
  if (coal) {
    for (let k = 0; k < 16; k++) {
      const x = (r() - 0.5) * 80, y = -40 - r() * 14 + Math.abs(x) * 0.18;
      const cr = 7 + r() * 6;
      const cg = g.createRadialGradient(x - cr * 0.3, y - cr * 0.3, 0, x, y, cr);
      cg.addColorStop(0, '#5a5a62'); cg.addColorStop(0.4, '#2a2a30'); cg.addColorStop(1, '#101014');
      g.fillStyle = cg; g.beginPath(); g.ellipse(x, y, cr, cr * 0.85, r(), 0, TAU); g.fill();
    }
  }
  g.restore();
}
function paintSack(g, cx, cy, r) {
  // にんじんの葉と先
  for (let k = 0; k < 6; k++) {
    const x = cx - 30 + k * 12, y = cy - 50 - r() * 10;
    g.strokeStyle = '#4f7a3a'; g.lineWidth = 3;
    for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (j - 1) * 8, y - 18, x + (j - 1) * 14 + (r() - 0.5) * 6, y - 30 - r() * 10); g.stroke(); }
  }
  g.fillStyle = woodGrad(g, 0, cy - 60, 0, cy + 50, '#b59c76', '#9a8059', '#6b573c');
  g.beginPath();
  g.moveTo(cx - 52, cy + 48); g.quadraticCurveTo(cx - 64, cy - 10, cx - 40, cy - 46);
  g.quadraticCurveTo(cx - 10, cy - 56, cx + 10, cy - 50); g.quadraticCurveTo(cx + 44, cy - 54, cx + 50, cy - 30);
  g.quadraticCurveTo(cx + 66, cy + 10, cx + 54, cy + 48); g.quadraticCurveTo(cx, cy + 56, cx - 52, cy + 48); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(80,60,40,0.4)'; g.lineWidth = 1;
  for (let k = 0; k < 14; k++) { const x = cx - 45 + k * 7; g.beginPath(); g.moveTo(x, cy - 40); g.lineTo(x + (r() - 0.5) * 6, cy + 45); g.stroke(); }
  for (let k = 0; k < 10; k++) { const y = cy - 36 + k * 8; g.beginPath(); g.moveTo(cx - 50, y); g.lineTo(cx + 52, y + (r() - 0.5) * 4); g.stroke(); }
  // 口の折り返し
  g.fillStyle = '#7a6244'; g.beginPath(); g.ellipse(cx - 4, cy - 46, 42, 10, -0.05, 0, TAU); g.fill();
  // にんじん
  for (let k = 0; k < 5; k++) {
    const x = cx - 26 + k * 13 + (r() - 0.5) * 4, y = cy - 48;
    g.fillStyle = '#e07a2c'; g.beginPath(); g.ellipse(x, y, 6, 9, (r() - 0.5) * 0.5, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,190,120,0.5)'; g.beginPath(); g.ellipse(x - 2, y - 3, 2, 4, 0, 0, TAU); g.fill();
  }
  g.fillStyle = '#eef2f8'; g.beginPath(); g.ellipse(cx + 18, cy - 50, 22, 6, 0.1, Math.PI, TAU); g.fill();
}
function paintCrate(g) {
  const r = rr(81);
  const C = LAYOUT.crate;
  g.fillStyle = woodGrad(g, 0, C.y, 0, C.y + C.h, '#9a7656', '#7b5c43', '#4a362a');
  g.beginPath(); g.moveTo(C.x, C.y + 14); g.lineTo(C.x + C.w, C.y); g.lineTo(C.x + C.w, C.y + C.h - 6); g.lineTo(C.x + 6, C.y + C.h); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(40,28,20,0.65)'; g.lineWidth = 3;
  for (let k = 1; k < 3; k++) { const t = k / 3; g.beginPath(); g.moveTo(C.x + 2, C.y + 14 + t * (C.h - 14)); g.lineTo(C.x + C.w, C.y + t * (C.h - 6)); g.stroke(); }
  g.fillStyle = '#5a4232'; g.fillRect(C.x + 4, C.y + 10, 14, C.h - 10); g.fillRect(C.x + C.w - 18, C.y, 14, C.h - 6);
  // 地面の松の枝と松ぼっくり
  pineBranch(g, 1640, 880, 150, -0.5, r, 1);
  pineBranch(g, 1700, 905, 110, -0.15, r, 1);
  pinecone(g, 1838, 940, 1, 0.3);
  pinecone(g, 1612, 812, 0.8, -0.4);
  drift(g, 1800, 922, 140, 14, r);
}
function pineBranch(g, x, y, len, ang, r, alpha) {
  g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = alpha;
  g.strokeStyle = '#3d2c22'; g.lineWidth = 3.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -6, len, 4); g.stroke();
  for (let i = 0; i < 120; i++) {
    const t = i / 120, bx = len * t, by = -6 * Math.sin(t * Math.PI) + 4 * t * t;
    const l = 24 * (1 - t * 0.5) * (0.8 + r() * 0.4);
    const s = i % 2 ? 1 : -1, k = r();
    g.strokeStyle = k < 0.4 ? '#1f362c' : (k < 0.8 ? '#2d4a3a' : '#44664f'); g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + l * 0.25, by + s * l * 0.4, bx + l * 0.5, by + s * l * 0.8); g.stroke();
  }
  for (let i = 0; i < 3; i++) softBlob(g, len * (0.2 + r() * 0.6), -6, 16, 6, [238, 242, 250], 0.8);
  g.restore();
}
function pinecone(g, x, y, s, ang) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
  for (let row = 0; row < 7; row++) {
    const yy = -16 + row * 5, w = 11 * Math.sin((row + 1) / 8 * Math.PI) + 2;
    for (let k = -2; k <= 2; k++) {
      g.fillStyle = (row + k) % 2 ? '#7a4f2e' : '#5e3b22';
      g.beginPath(); g.ellipse(k * w * 0.35, yy, w * 0.3, 3.6, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(200,150,100,0.35)'; g.beginPath(); g.ellipse(k * w * 0.35, yy - 1, w * 0.2, 1.2, 0, 0, TAU); g.fill();
    }
  }
  g.restore();
}

// --------------------------------------------------------------- 前景
function fgFrond(g, x, y, len, ang, r, blur) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.strokeStyle = '#2a261f'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -8, len, 6); g.stroke();
  for (let i = 0; i < 160; i++) {
    const t = i / 160, bx = len * t, by = -8 * Math.sin(t * Math.PI) + 6 * t * t;
    const l = 44 * (1 - t * 0.6) * (0.8 + r() * 0.4);
    const s = i % 2 ? 1 : -1;
    const k = r();
    g.strokeStyle = k < 0.4 ? '#1d3029' : (k < 0.8 ? '#2b4438' : '#3f5f4c'); g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + l * 0.25, by + s * l * 0.4, bx + l * 0.55, by + s * l * 0.8); g.stroke();
  }
  for (let i = 0; i < 4; i++) softBlob(g, len * (0.25 + r() * 0.6), -10, 26, 9, [236, 240, 248], 0.75);
  g.restore();
}
function paintForeground(g) {
  const r = rr(99);
  g.save();
  g.filter = 'blur(2px)';
  fgFrond(g, -30, 1300, 300, -0.8, r);
  fgFrond(g, 20, 1310, 230, -1.1, r);
  fgFrond(g, -40, 1190, 210, -0.38, r);
  fgFrond(g, 70, 1300, 170, -1.4, r);
  // 右下にも小枝と松ぼっくり
  fgFrond(g, 1950, 1300, 200, -2.3, r);
  fgFrond(g, 1960, 1220, 150, -2.75, r);
  g.restore();
  pinecone(g, 1840, 1262, 1.6, 0.6);
  // 手前の雪のふくらみ（ぼけ）
  g.save(); g.filter = 'blur(3px)';
  for (const m of [[600, 1290, 260, 40], [1150, 1295, 300, 36], [1560, 1290, 220, 34]]) {
    softBlob(g, m[0], m[1] - 6, m[2], m[3], [246, 248, 253], 0.55);
    softBlob(g, m[0] + 20, m[1] + 18, m[2] * 0.9, m[3] * 0.6, [150, 164, 204], 0.25);
  }
  g.restore();
}

// --------------------------------------------------------------- まとめ
function paintBackground(g) {
  paintSky(g);
  paintMountains(g);
  paintFarForest(g);
  paintHills(g);
  paintMidTrees(g);
  // 木々の根元の霧
  const mg = g.createLinearGradient(0, 170, 0, 340);
  mg.addColorStop(0, 'rgba(200,210,230,0)'); mg.addColorStop(0.6, 'rgba(206,214,232,0.38)'); mg.addColorStop(1, 'rgba(214,222,238,0.1)');
  g.fillStyle = mg; g.fillRect(430, 170, 1490, 170);
  paintFence(g);
  paintGround(g);
  paintLogPile(g);
  paintCart(g);
  paintCabin(g);
  paintBench(g);
  paintCrate(g);
}
