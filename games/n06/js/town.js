'use strict';
/* 下の町：地形の生成、雨・雪・花・住人の蓄積 */
(function () {
  const Town = (window.Town = {});
  const TAU = U.TAU;
  const HZ = 690;
  Town.ds = (y) => U.clamp(0.3 + ((y - HZ) / 390) * 0.95, 0.25, 1.3); // 奥行きの縮尺

  // ---------- 川 ----------
  const RIVER_CTRL = [[720, 690], [744, 697], [788, 707], [802, 717], [774, 730], [714, 744], [694, 758], [722, 776], [796, 794], [824, 816], [788, 842], [708, 862], [654, 888], [668, 918], [756, 946], [806, 976], [780, 1010], [702, 1040], [656, 1072], [646, 1120]];
  function catmull(pts, per) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    out.push(pts[pts.length - 1]); return out;
  }
  const RIV = catmull(RIVER_CTRL, 14);
  const rivW = (y) => 3 + Math.max(0, y - HZ) * 0.155;
  const RIVN = RIV.map((p, i) => { const a = RIV[Math.max(0, i - 1)], b = RIV[Math.min(RIV.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; return [-ty / l, tx / l]; });
  Town.riverDist = function (x, y) { // 川の中心からの距離（川幅比）
    let best = 1e9; for (let i = 0; i < RIV.length; i += 2) { const d = Math.hypot(RIV[i][0] - x, RIV[i][1] - y); if (d < best) best = d; }
    return best / (rivW(y) * 0.5 + 0.01);
  };
  Town.inRiver = (x, y) => Town.riverDist(x, y) < 1.05;

  // ---------- 地形（丘と畑のパッチワーク） ----------
  const BANDS = [];
  function ridgeY(b, x) {
    let y = b.y + (U.noise1(x * b.fq + b.seed) - 0.5) * 2 * b.amp;
    for (const h of b.hills) y -= h[1] * Math.exp(-Math.pow((x - h[0]) / h[2], 2));
    return y;
  }
  Town.groundTop = function (x) { // その x での地面のいちばん奥の高さ
    return BANDS.length ? ridgeY(BANDS[0], x) : HZ;
  };
  function makeBands() {
    const rnd = U.mkRng(4242); const ys = [702, 718, 738, 764, 796, 836, 884, 942, 1012];
    ys.forEach((y, i) => {
      const t = i / (ys.length - 1); const hills = [];
      const nh = 2 + ((rnd() * 2) | 0);
      for (let k = 0; k < nh; k++) hills.push([-150 + rnd() * 1750, (6 + rnd() * 22) * (0.5 + t * 1.6), 120 + rnd() * 260]);
      BANDS.push({ y, t, amp: 3 + t * 9, fq: 0.004 + rnd() * 0.004, seed: rnd() * 100, hills });
    });
  }
  const FIELD = [[150, 186, 104], [126, 166, 86], [178, 198, 118], [110, 150, 80], [196, 204, 134], [142, 178, 98], [168, 190, 110], [204, 186, 130], [120, 160, 96]];
  const HAZE = [190, 208, 206];

  function drawMountain(g, cx, peak, hw, base, col, snow, rnd) {
    const h = base - peak;
    const pts = [[cx - hw, base + 40], [cx - hw * 0.72, base - h * 0.22], [cx - hw * 0.42, base - h * 0.55], [cx - hw * 0.16, peak + h * 0.1], [cx - hw * 0.04, peak], [cx + hw * 0.07, peak + h * 0.03], [cx + hw * 0.22, peak + h * 0.2], [cx + hw * 0.5, base - h * 0.46], [cx + hw * 0.78, base - h * 0.18], [cx + hw, base + 40]];
    const path = T.felt(g, T.rpoly(pts, Math.min(14, hw * 0.08)), col, { inset: 4, stc: U.mix(col, [255, 255, 255], 0.35), blur: 6, sy: 2, hi: 0.18, lo: 0.2 });
    g.save(); g.clip(path); g.fillStyle = U.rgba(U.mix(col, [40, 40, 70], 0.3), 0.35);
    g.beginPath(); g.moveTo(cx + 2, peak); g.lineTo(cx + hw * 0.2, peak + (base - peak) * 0.5); g.lineTo(cx + hw * 0.1, base + 40); g.lineTo(cx + hw + 10, base + 40); g.lineTo(cx + hw * 0.4, peak); g.fill(); g.restore();
    if (snow > 0) {
      const sh = (base - peak) * snow; const sp = [];
      sp.push([cx - hw * 0.05, peak - 1]); sp.push([cx + hw * 0.08, peak + 2]);
      const n = 9; for (let i = 0; i <= n; i++) { const t = i / n; const x = U.lerp(cx + hw * 0.07 + sh * 0.75, cx - hw * 0.04 - sh * 0.85, t); sp.push([x, peak + sh * (0.7 + (i % 2) * 0.4 + (rnd() - 0.5) * 0.2)]); }
      T.felt(g, T.rpoly(sp, 3), [250, 251, 254], { stitch: false, blur: 3, sy: 1, hi: 0.4 });
    }
  }
  function drawRock(g, pts, col) { T.felt(g, T.rpoly(pts, 14), col, { inset: 5, stc: U.mix(col, [255, 255, 255], 0.3), blur: 6, sy: 3, hi: 0.25, lo: 0.25 }); }

  function riverRibbon(g, i0, i1) {
    i0 = U.clamp(i0, 0, RIV.length - 1); i1 = U.clamp(i1, 0, RIV.length - 1); if (i1 <= i0) return;
    const L = [], R = [];
    for (let i = i0; i <= i1; i++) { const p = RIV[i], n = RIVN[i], w = rivW(p[1]) / 2; L.push([p[0] + n[0] * w, p[1] + n[1] * w]); R.push([p[0] - n[0] * w, p[1] - n[1] * w]); }
    const poly = L.concat(R.reverse());
    const path = new Path2D(); path.moveTo(poly[0][0], poly[0][1]); for (const p of poly) path.lineTo(p[0], p[1]); path.closePath();
    // 土手
    g.save(); g.lineWidth = 5; g.strokeStyle = 'rgba(214,224,178,0.9)'; g.stroke(path); g.restore();
    g.fillStyle = '#6f9fc9'; g.fill(path);
    g.save(); g.clip(path);
    const gr = g.createLinearGradient(0, RIV[i0][1], 0, RIV[i1][1] + 1); gr.addColorStop(0, 'rgba(160,196,224,0.5)'); gr.addColorStop(1, 'rgba(60,110,170,0.25)'); g.fillStyle = gr; g.fillRect(-300, RIV[i0][1] - 40, 2200, RIV[i1][1] - RIV[i0][1] + 80);
    for (let k = 0; k < 3; k++) {
      g.beginPath(); for (let i = i0; i <= i1; i++) { const p = RIV[i], n = RIVN[i], w = rivW(p[1]) / 2; const o = (k - 1) * 0.42 * w + Math.sin(i * 0.4 + k) * w * 0.12; if (i === i0) g.moveTo(p[0] + n[0] * o, p[1] + n[1] * o); else g.lineTo(p[0] + n[0] * o, p[1] + n[1] * o); }
      g.strokeStyle = k === 1 ? 'rgba(200,224,242,0.55)' : 'rgba(90,140,190,0.4)'; g.lineWidth = 1.2 + k * 0.4; g.stroke();
    }
    T.texFill(g, { x: -200, y: RIV[i0][1] - 30, w: 1840, h: RIV[i1][1] - RIV[i0][1] + 60 }, 0.7);
    g.restore();
    const Lp = new Path2D(); L.forEach((p, i) => (i ? Lp.lineTo(p[0], p[1]) : Lp.moveTo(p[0], p[1])));
    const Rp = new Path2D(); R.forEach((p, i) => (i ? Rp.lineTo(p[0], p[1]) : Rp.moveTo(p[0], p[1])));
    T.stitch(g, Lp, 'rgba(240,244,220,0.8)', 1.1, [3, 3]); T.stitch(g, Rp, 'rgba(240,244,220,0.8)', 1.1, [3, 3]);
  }

  Town.buildLand = function () {
    makeBands();
    const x0 = -200, y0 = 560;
    SP.land = T.mk(1840, 540, -x0, -y0, (g) => {
      const rnd = U.mkRng(99);
      // 遠い山並み
      const far = [[300, 652, 120], [470, 664, 120], [610, 656, 130], [800, 646, 150], [960, 660, 120], [1100, 650, 130], [-120, 650, 140]];
      for (const m of far) drawMountain(g, m[0], m[1], m[2], 700, [170, 172, 190], 0.32, rnd);
      // 左の大きな山
      drawMountain(g, 92, 588, 200, 712, [158, 128, 118], 0.28, rnd);
      drawRock(g, [[-40, 712], [10, 650], [80, 640], [120, 690], [110, 730]], [176, 146, 132]);
      drawRock(g, [[150, 716], [190, 668], [250, 676], [290, 720]], [146, 118, 110]);
      // 右の大きな山（岩がゴロゴロ）
      drawMountain(g, 1346, 604, 190, 716, [160, 130, 118], 0.26, rnd);
      drawRock(g, [[1250, 720], [1280, 672], [1330, 664], [1360, 700], [1350, 730]], [182, 152, 136]);
      drawRock(g, [[1380, 716], [1410, 668], [1470, 660], [1520, 700], [1510, 730]], [150, 122, 112]);
      drawRock(g, [[1430, 728], [1460, 700], [1500, 700], [1520, 730]], [190, 160, 146]);
      // 丘のパッチワーク
      let ri = 0;
      BANDS.forEach((b, bi) => {
        const t = b.t; const hz = (1 - t) * 0.5;
        const ridge = []; for (let x = -210; x <= 1650; x += 10) ridge.push([x, ridgeY(b, x)]);
        const bandPath = new Path2D(); bandPath.moveTo(-210, 1120); ridge.forEach((p) => bandPath.lineTo(p[0], p[1])); bandPath.lineTo(1650, 1120); bandPath.closePath();
        g.save();
        g.shadowColor = 'rgba(40,70,50,0.25)'; g.shadowBlur = 8 * T.getScale(); g.shadowOffsetY = -2 * T.getScale();
        g.fillStyle = U.rgba(U.mix(FIELD[1], HAZE, hz)); g.fill(bandPath); g.restore();
        g.save(); g.clip(bandPath);
        // 畑
        let x = -210; const VP = [720, 520];
        const bound = (xx) => { const y = ridgeY(b, xx); let dx = xx - VP[0], dy = y - VP[1]; const l = Math.hypot(dx, dy); return [xx, y, dx / l, dy / l]; };
        let left = bound(x);
        while (x < 1650) {
          const w = (60 + rnd() * 140) * (0.45 + t * 1.3); const xr = Math.min(1660, x + w); const right = bound(xr);
          let col = FIELD[(rnd() * FIELD.length) | 0]; col = U.mix(col, HAZE, hz);
          const poly = [[left[0], left[1]]]; for (let xx = x + 10; xx < xr; xx += 10) poly.push([xx, ridgeY(b, xx)]);
          poly.push([right[0], right[1]]); poly.push([right[0] + right[2] * 500, right[1] + right[3] * 500]); poly.push([left[0] + left[2] * 500, left[1] + left[3] * 500]);
          const fp = new Path2D(); poly.forEach((p, i) => (i ? fp.lineTo(p[0], p[1]) : fp.moveTo(p[0], p[1]))); fp.closePath();
          g.fillStyle = U.rgba(col); g.fill(fp);
          const kind = rnd();
          if (kind < 0.55) { // 畝
            g.save(); g.clip(fp); g.strokeStyle = U.rgba(U.mix(col, rnd() < 0.5 ? [255, 255, 230] : [60, 90, 40], 0.22), 0.6); g.lineWidth = 0.6 + t * 1.2;
            const step = 4 + t * 7;
            if (kind < 0.3) { for (let k = 1; k < 40; k++) { g.beginPath(); ridge.forEach((p, i) => (i ? g.lineTo(p[0], p[1] + k * step) : g.moveTo(p[0], p[1] + k * step))); g.stroke(); } }
            else { for (let k = 0; k <= 12; k++) { const u = k / 12; const ax = U.lerp(left[0], right[0], u), ay = ridgeY(b, ax), dx = U.lerp(left[2], right[2], u), dy = U.lerp(left[3], right[3], u); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + dx * 400, ay + dy * 400); g.stroke(); } }
            g.restore();
          }
          // 生け垣 or 縫い目
          if (rnd() < 0.45) {
            const n = 14 + ((t * 20) | 0); for (let k = 0; k < n; k++) { const u = k / n; const px = right[0] + right[2] * u * 120 * (0.4 + t), py = right[1] + right[3] * u * 120 * (0.4 + t); const r = (1.6 + t * 2.6) * (0.8 + rnd() * 0.4); g.fillStyle = U.rgba(U.mix([70, 112, 62], HAZE, hz)); g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(170,210,130,0.45)'; g.beginPath(); g.arc(px - r * 0.3, py - r * 0.35, r * 0.45, 0, TAU); g.fill(); }
          } else {
            const p = new Path2D(); p.moveTo(right[0], right[1]); p.lineTo(right[0] + right[2] * 160, right[1] + right[3] * 160);
            T.stitch(g, p, 'rgba(238,240,206,0.55)', 0.7 + t * 0.6, [3 + t * 2, 3 + t * 2]);
          }
          left = right; x = xr;
        }
        // 丘の陰影
        const gr = g.createLinearGradient(0, b.y - 40, 0, b.y + 50 + t * 60);
        gr.addColorStop(0, 'rgba(255,255,230,0.20)'); gr.addColorStop(0.4, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(30,60,40,0.20)');
        g.fillStyle = gr; g.fillRect(-210, b.y - 80, 1870, 260);
        g.restore();
        // 稜線のハイライトと縫い目
        const rp = new Path2D(); ridge.forEach((p, i) => (i ? rp.lineTo(p[0], p[1]) : rp.moveTo(p[0], p[1])));
        g.lineWidth = 1.6 + t * 1.5; g.strokeStyle = U.rgba(U.mix([206, 226, 150], HAZE, hz), 0.8); g.stroke(rp);
        const rp2 = new Path2D(); ridge.forEach((p, i) => (i ? rp2.lineTo(p[0], p[1] + 3 + t * 3) : rp2.moveTo(p[0], p[1] + 3 + t * 3)));
        T.stitch(g, rp2, 'rgba(245,248,215,0.6)', 0.6 + t * 0.7, [2.5 + t * 2, 2.5 + t * 2]);
      });
      riverRibbon(g, 0, RIV.length - 1);
      // 小道と柵
      const path = []; for (let i = 0; i <= 20; i++) { const t = i / 20; path.push([U.lerp(958, 880, t) + Math.sin(t * 4) * 20, U.lerp(1100, 900, t)]); }
      const L = [], R = []; path.forEach((p) => { const w = 4 + (p[1] - 880) * 0.08; L.push([p[0] - w, p[1]]); R.push([p[0] + w, p[1]]); });
      T.felt(g, L.concat(R.reverse()), [214, 192, 150], { stitch: false, blur: 3, sy: 1 });
      const fence = (pts) => { g.strokeStyle = '#a07a58'; g.lineCap = 'round'; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], s = Town.ds(a[1]); g.lineWidth = 2.2 * s; g.beginPath(); g.moveTo(a[0], a[1] - 9 * s); g.lineTo(b[0], b[1] - 9 * s); g.moveTo(a[0], a[1] - 4 * s); g.lineTo(b[0], b[1] - 4 * s); g.stroke(); g.lineWidth = 3 * s; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0], a[1] - 13 * s); g.stroke(); } };
      const f1 = []; for (let i = 0; i < 9; i++) f1.push([980 + i * 16, 1046 - i * 6]); fence(f1);
      const f2 = []; for (let i = 0; i < 7; i++) f2.push([560 + i * 15, 958 + i * 3]); fence(f2);
      const f3 = []; for (let i = 0; i < 8; i++) f3.push([880 + i * 13, 960 + Math.sin(i) * 2]); fence(f3);
      // 全体に繊維
      g.save(); g.globalCompositeOperation = 'source-atop'; T.texFill(g, { x: -200, y: 560, w: 1840, h: 540 }, 0.7); g.restore();
    });
    // 山の雪（後から積もる分）
    SP.mtnSnow = T.mk(1840, 200, 200, -560, (g) => {
      const rnd = U.mkRng(5);
      const caps = [[92, 588, 200, 712], [1346, 604, 190, 716], [300, 652, 120, 700], [470, 664, 120, 700], [610, 656, 130, 700], [800, 646, 150, 700], [960, 660, 120, 700], [1100, 650, 130, 700], [-120, 650, 140, 700]];
      for (const m of caps) {
        const [cx, peak, hw, base] = m; const sh = (base - peak) * 0.62; const sp = [[cx - hw * 0.06 - 3, peak], [cx + hw * 0.08 + 3, peak + 1]];
        const n = 9; for (let i = 0; i <= n; i++) { const t = i / n; sp.push([U.lerp(cx + hw * 0.08 + sh * 1.1, cx - hw * 0.06 - sh * 1.1, t), peak + sh * (0.7 + (i % 2) * 0.3 + (rnd() - 0.5) * 0.2)]); }
        T.felt(g, sp, [250, 251, 254], { stitch: false, blur: 3, sy: 1, hi: 0.4 });
      }
    });
  };

  // ---------- 町の物 ----------
  const houses = (Town.houses = []);
  const trees = (Town.trees = []);
  const flowers = (Town.flowers = []);
  const residents = (Town.residents = []);
  const snowmen = (Town.snowmen = []);
  const puddles = (Town.puddles = []);
  const ripples = (Town.ripples = []);
  const floaters = (Town.floaters = []);
  const critters = (Town.critters = []); // ちょうちょ・ほたる
  const roofBirds = (Town.roofBirds = []);
  const nests = (Town.nests = []);
  const kites = (Town.kites = []);
  Town.mtnSnow = 0.0; Town.river = 0.3;
  const COLS = 36, ROWS = 12, X0 = -200, CW = 1840 / COLS;
  const rowY = []; for (let r = 0; r <= ROWS; r++) rowY.push(HZ + 400 * Math.pow(r / ROWS, 1.35));
  const cells = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push({ c, r, snow: 0, wet: 0, lush: 0, hue: -1, tint: 0, jx: Math.random() - 0.5, jy: Math.random() - 0.5, v: (Math.random() * 3) | 0, river: false, n: 0 });
  Town.cells = cells;
  function cellAt(x, y) {
    if (y < HZ) return null; let r = 0; while (r < ROWS - 1 && y > rowY[r + 1]) r++;
    const c = U.clamp(Math.floor((x - X0) / CW), 0, COLS - 1); return cells[r * COLS + c];
  }
  Town.cellAt = cellAt;
  const cellCenter = (cl) => [X0 + (cl.c + 0.5) * CW, (rowY[cl.r] + rowY[cl.r + 1]) / 2];
  let dirtyGround = true;

  const HOUSE_POS = [[756, 874, 0], [808, 858, 1], [860, 886, 2], [912, 864, 0], [828, 914, 1], [890, 938, 0], [964, 906, 2], [884, 1012, 1], [568, 974, 0], [516, 918, 2], [606, 1034, 1], [382, 846, 0], [452, 822, 1], [560, 792, 0], [636, 778, 2], [1012, 800, 0], [1080, 828, 1], [302, 902, 1], [1150, 884, 0], [1212, 952, 2]];
  const HAT = [[220, 110, 110], [110, 150, 210], [240, 200, 90], [120, 180, 130], [200, 140, 210], [250, 160, 120]];
  Town.init = function () {
    for (const h of HOUSE_POS) houses.push({ x: h[0], y: h[1], v: h[2], s: Town.ds(h[1]), snow: 0, light: 0, lightT: 0, smoke: 0, birds: 0 });
    // 木
    const rnd = U.mkRng(31337); let tries = 0;
    while (trees.length < 78 && tries < 3000) {
      tries++; const y = HZ + 12 + Math.pow(rnd(), 0.8) * 380; const x = -180 + rnd() * 1800;
      if (Town.riverDist(x, y) < 1.6) continue;
      if (houses.some((h) => Math.abs(h.x - x) < 40 * h.s && Math.abs(h.y - y) < 26 * h.s)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, (t.y - y) * 1.8) < 22 * Town.ds(y))) continue;
      if (x > 900 && x < 990 && y > 900) continue; // 小道
      trees.push({ x, y, v: (rnd() * 8) | 0, s: Town.ds(y) * (0.8 + rnd() * 0.5), snow: 0, bloom: 0, shake: 0, ph: rnd() * 10, nest: false });
    }
    // 手前の大きな木
    for (const p of [[420, 1040], [500, 1060], [360, 990], [1040, 1050], [1120, 1000], [250, 1050], [1000, 980]]) trees.push({ x: p[0], y: p[1], v: (p[0] * 7) % 5 | 0, s: Town.ds(p[1]) * 1.25, snow: 0, bloom: 0, shake: 0, ph: Math.random() * 10, nest: false });
    for (const cl of cells) { const [x, y] = cellCenter(cl); cl.river = Town.inRiver(x, y); }
    // 住人
    for (let i = 0; i < 7; i++) { const h = houses[[0, 3, 7, 8, 12, 15, 5][i]]; residents.push(makeResident(h, i)); }
  };
  function makeResident(h, i) {
    return { home: h, x: h.x + U.rand(-30, 30), y: h.y + U.rand(4, 14), tx: h.x, ty: h.y + 10, hat: HAT[i % HAT.length], face: 1, hop: 0, hopV: 0, state: 'walk', st: U.rand(1, 4), umb: 0, cheer: 0, inside: false, alpha: 1, carry: 0, wave: 0 };
  }

  // ---------- 着地イベント ----------
  function addRipple(x, y, s, col) { if (ripples.length < 90) ripples.push({ x, y, r: 1, max: (6 + Math.random() * 6) * s, a: 0.8, col: col || '255,255,255' }); }
  Town.addRipple = addRipple;
  function nearFlowers(x, y, rad, fn) { for (const f of flowers) { if (Math.abs(f.x - x) < rad && Math.abs(f.y - y) < rad * 0.6) fn(f); } }
  function addFlower(x, y, stage, hue) {
    if (flowers.length > 760) return null; if (Town.inRiver(x, y) || y < HZ + 4) return null;
    const cl = cellAt(x, y); if (cl && cl.n > 12) return null; if (cl) cl.n++;
    const f = { x, y, stage, hue: hue ?? -1, water: 0, s: Town.ds(y) * U.rand(1.3, 1.8), ph: Math.random() * 10, pop: 0, cell: cl };
    flowers.push(f); return f;
  }
  Town.addFlower = addFlower;
  function hueIndex(h) { let best = 0, bd = 999; DYE_HUES.forEach((d, i) => { const dd = Math.abs(U.angDiff(h * Math.PI / 180, d * Math.PI / 180)); if (dd < bd) { bd = dd; best = i; } }); return best; }
  Town.hueIndex = hueIndex;
  function bloom(f, hue) {
    if (f.bloomed && hue == null) return;
    f.bloomed = true; f.stage = 3; f.pop = 1; if (hue != null) f.hue = hueIndex(hue); else if (f.hue < 0) f.hue = (Math.random() * (DYE_HUES.length + 2)) | 0;
    Town.bloomCount = (Town.bloomCount || 0) + 1; A.bloom(f.x);
    FX.sparkle(f.x, f.y - 6 * f.s, 3, '255,250,210');
  }
  Town.landRain = function (x, y, amt = 1) {
    Town.rainCount = (Town.rainCount || 0) + 1;
    const s = Town.ds(y); W.rainRecent = Math.min(3, W.rainRecent + 0.05 * amt);
    if (Town.inRiver(x, y)) { addRipple(x, y, s, '220,236,250'); Town.river = Math.min(1, Town.river + 0.004 * amt); return; }
    const pd = puddles.find((p) => Math.abs(p.x - x) < 36 * p.s * p.size && Math.abs(p.y - y) < 12 * p.s * p.size);
    if (pd) { addRipple(x, y, s, '230,240,255'); pd.size = Math.min(1.3, pd.size + 0.02); return; }
    const cl = cellAt(x, y); if (!cl) return;
    cl.wet = Math.min(1.2, cl.wet + 0.07 * amt); cl.lush = Math.min(1, cl.lush + 0.02 * amt);
    if (cl.snow > 0) cl.snow = Math.max(0, cl.snow - 0.03 * amt);
    dirtyGround = true; FX.splash(x, y, s);
    if (Math.random() < 0.22) addFlower(x + U.rand(-14, 14) * s, y + U.rand(-4, 4) * s, 1, null);
    nearFlowers(x, y, 40 * s, (f) => { f.water += 0.34 * amt; if (f.water >= 1 && f.stage < 3) { f.water = 0; f.stage++; f.pop = 1; if (f.stage === 3) bloom(f); } });
    // 屋根・木
    for (const h of houses) if (Math.abs(h.x - x) < 30 * h.s && y > h.y - 50 * h.s && y < h.y + 8) { h.snow = Math.max(0, h.snow - 0.05); }
  };
  Town.landSnow = function (x, y, amt = 1, hue) {
    const s = Town.ds(y); W.snowRecent = Math.min(3, W.snowRecent + 0.05 * amt);
    if (Town.inRiver(x, y)) { addRipple(x, y, s * 0.6); return; }
    Town.mtnSnow = Math.min(1, Town.mtnSnow + 0.0018 * amt);
    for (const h of houses) if (Math.abs(h.x - x) < 34 * h.s && y > h.y - 60 * h.s && y < h.y + 10) { h.snow = Math.min(1, h.snow + 0.08 * amt); if (h.birds > 0 && Math.random() < 0.3) { h.birds--; FX.birdTakeoff(h.x, h.y - 40 * h.s); } }
    for (const t of trees) if (Math.abs(t.x - x) < 24 * t.s && y > t.y - 70 * t.s && y < t.y + 6) t.snow = Math.min(1, t.snow + 0.08 * amt);
    const cl = cellAt(x, y); if (!cl) return;
    cl.snow = Math.min(1.25, cl.snow + 0.06 * amt);
    if (hue != null) { cl.hue = cl.tint > 0.05 ? U.hueMix(cl.hue, cl.tint, hue, 0.4) : hue; cl.tint = Math.min(0.9, cl.tint + 0.1); }
    dirtyGround = true;
  };
  Town.landColor = function (x, y, hue) {
    const s = Town.ds(y);
    if (Town.inRiver(x, y)) { addRipple(x, y, s, '255,255,255'); if (floaters.length < 40) floaters.push({ i: nearestRiverIndex(x, y), off: U.rand(-0.3, 0.3), kind: 'lily', hue: hueIndex(hue), rot: Math.random() * 6, life: 1 }); return; }
    const cl = cellAt(x, y);
    if (cl && cl.snow > 0.3) { cl.hue = cl.tint > 0.05 ? U.hueMix(cl.hue, cl.tint, hue, 0.5) : hue; cl.tint = Math.min(0.95, cl.tint + 0.18); dirtyGround = true; return; }
    let done = false;
    nearFlowers(x, y, 26 * s, (f) => { if (!done) { const prev = f.hue; bloom(f, hue); if (prev >= 0 && prev !== f.hue) f.pop = 1; done = true; } });
    if (!done) { const f = addFlower(x, y, 3, null); if (f) bloom(f, hue); }
    if (cl) { cl.wet = Math.min(1.2, cl.wet + 0.04); cl.lush = Math.min(1, cl.lush + 0.03); dirtyGround = true; }
    FX.splash(x, y, s, hue);
  };
  Town.landPetal = function (x, y) {
    if (Town.inRiver(x, y)) { if (floaters.length < 50) floaters.push({ i: nearestRiverIndex(x, y), off: U.rand(-0.35, 0.35), kind: 'petal', hue: 0, rot: Math.random() * 6, life: 1 }); return; }
    let best = null, bd = 1e9; for (const t of trees) { const d = Math.hypot(t.x - x, (t.y - y) * 1.5); if (d < bd) { bd = d; best = t; } }
    if (best && bd < 90) { best.bloom = Math.min(1, best.bloom + 0.12); }
    const cl = cellAt(x, y); if (cl) { cl.hue = cl.tint > 0.05 ? U.hueMix(cl.hue, cl.tint, 340, 0.3) : 340; cl.tint = Math.min(0.5, cl.tint + 0.03); dirtyGround = true; }
    if (Math.random() < 0.35) { const f = addFlower(x, y, 3, null); if (f) bloom(f, 335); }
  };
  Town.landSpark = function (x, y) {
    let best = null, bd = 1e9; for (const h of houses) { const d = Math.hypot(h.x - x, (h.y - y) * 1.4); if (d < bd) { bd = d; best = h; } }
    if (best && bd < 160) { best.light = Math.min(1, best.light + 0.5); best.lightT = 60 + Math.random() * 40; }
    if (Math.random() < 0.5) { const f = addFlower(x, y, 3, null); if (f) { f.glow = 1; bloom(f, 52); } }
    FX.sparkle(x, y - 4, 4, '255,244,190');
  };
  Town.plant = function (x, y, quiet) {
    if (y < HZ + 6) return false; const f = addFlower(x, y, 1, null); if (!f) return false;
    f.pop = 1; if (!quiet) A.plant(); return true;
  };
  function nearestRiverIndex(x, y) { let bi = 0, bd = 1e9; for (let i = 0; i < RIV.length; i++) { const d = Math.hypot(RIV[i][0] - x, RIV[i][1] - y); if (d < bd) { bd = d; bi = i; } } return bi; }

  // ---------- タップ ----------
  Town.tap = function (x, y) {
    for (const h of houses) {
      if (Math.abs(h.x - x) < 34 * h.s + 8 && y > h.y - 64 * h.s - 6 && y < h.y + 8) {
        h.light = h.light > 0.5 ? 0 : 1; h.lightT = 80; h.smoke = 1; h.bump = 1; A.knock();
        const r = residents.find((q) => q.home === h && q.inside) || residents.find((q) => q.home === h);
        if (r) { r.inside = false; r.alpha = 1; r.x = h.x + 4; r.y = h.y + 6; r.hopV = -120; r.wave = 2.5; r.state = 'walk'; }
        else if (residents.length < 14) { const nr = makeResident(h, residents.length); nr.hopV = -120; nr.wave = 2.5; residents.push(nr); }
        return true;
      }
    }
    for (const r of residents) {
      if (r.inside) continue; const s = Town.ds(r.y);
      if (Math.abs(r.x - x) < 16 * s + 8 && y > r.y - 34 * s - 6 && y < r.y + 8) { r.hopV = -150; r.wave = 2; r.cheer = 1.5; A.townVoice(); return true; }
    }
    for (const t of trees) {
      if (Math.abs(t.x - x) < 22 * t.s + 4 && y > t.y - 70 * t.s && y < t.y + 4) {
        t.shake = 1; A.rustle();
        if (t.snow > 0.1) { for (let i = 0; i < 6; i++) FX.flakeAt(t.x + U.rand(-15, 15) * t.s, t.y - 50 * t.s, t.y + U.rand(2, 10)); t.snow *= 0.3; }
        if (t.bloom > 0.1) { for (let i = 0; i < 5; i++) FX.petalAt(t.x + U.rand(-15, 15) * t.s, t.y - 50 * t.s, t.y + U.rand(6, 30)); }
        if (t.nest) { FX.birdTakeoff(t.x, t.y - 60 * t.s); }
        // 木の下に小さな芽
        Town.plant(t.x + U.rand(-20, 20) * t.s, t.y + U.rand(4, 14) * t.s, true);
        return true;
      }
    }
    return false;
  };

  // ---------- 更新 ----------
  let groundTimer = 0;
  Town.update = function (dt) {
    const warmth = (1 - W.night) * 0.6 + W.warm * 1.2; // 日なたで雪が溶ける
    groundTimer += dt;
    if (groundTimer > 0.5) {
      const k = groundTimer; groundTimer = 0;
      for (const cl of cells) {
        if (cl.snow > 0) {
          const melt = (0.004 + warmth * 0.01) * k * (W.coldBoost > 0 ? 0.2 : 1);
          const m = Math.min(cl.snow, melt); cl.snow -= m; cl.wet = Math.min(1.2, cl.wet + m * 1.4); if (cl.snow < 0.02) { cl.snow = 0; cl.tint *= 0.5; }
          dirtyGround = true;
        }
        if (cl.wet > 0) {
          cl.wet = Math.max(0, cl.wet - (0.006 + (1 - W.night) * 0.006) * k); dirtyGround = true;
          if (!cl.river && cl.wet > 0.35 && Math.random() < cl.wet * 0.12 * k && cl.n < 8) { const [cx, cy] = cellCenter(cl); addFlower(cx + U.rand(-0.5, 0.5) * CW, cy + U.rand(-0.5, 0.5) * (rowY[cl.r + 1] - rowY[cl.r]), 1, null); }
          if (!cl.river && cl.wet > 0.9 && !puddles.some((p) => p.cell === cl) && puddles.length < 10) { const [cx, cy] = cellCenter(cl); if (!Town.inRiver(cx, cy)) puddles.push({ x: cx + cl.jx * 10, y: cy, s: Town.ds(cy), size: 0.2, cell: cl }); }
        }
      }
      // 雪だるま
      for (const r of residents) {
        if (r.inside || r.carry) continue; const cl = cellAt(r.x, r.y);
        if (cl && cl.snow > 0.7 && snowmen.length < 7 && Math.random() < 0.05 * k && !snowmen.some((s) => Math.abs(s.x - r.x) < 50 && Math.abs(s.y - r.y) < 30)) { r.state = 'build'; r.st = 3; snowmen.push({ x: r.x + 14 * Town.ds(r.y), y: r.y + 2, s: Town.ds(r.y), grow: 0, melt: 0, hat: r.hat }); }
      }
    }
    for (let i = puddles.length - 1; i >= 0; i--) { const p = puddles[i]; const tgt = p.cell.wet > 0.4 ? 1 : 0; p.size += (tgt - p.size) * dt * 0.15; if (p.size < 0.08 && tgt === 0) puddles.splice(i, 1); }
    for (let i = snowmen.length - 1; i >= 0; i--) {
      const s = snowmen[i]; s.grow = Math.min(1, s.grow + dt * 0.35); const cl = cellAt(s.x, s.y);
      if (cl && cl.snow < 0.25) s.melt += dt * 0.05 * (1 + W.warm * 3);
      if (s.melt >= 1) { snowmen.splice(i, 1); if (cl) { cl.wet = Math.min(1.2, cl.wet + 0.6); dirtyGround = true; } for (let k = 0; k < 3; k++) addFlower(s.x + U.rand(-16, 16) * s.s, s.y + U.rand(-4, 6), 2, null); }
    }
    Town.mtnSnow = Math.max(0, Town.mtnSnow - dt * 0.0012 * (1 - W.night) * (W.coldBoost > 0 ? 0 : 1));
    Town.river += (0.3 - Town.river) * dt * 0.01;
    for (const h of houses) {
      h.snow = Math.max(0, h.snow - dt * 0.006 * warmth); if (h.lightT > 0) h.lightT -= dt;
      const want = W.night > 0.5 ? 1 : h.lightT > 0 ? h.light : 0; h.glow = (h.glow || 0) + (Math.max(want, h.lightT > 0 ? h.light : 0) - (h.glow || 0)) * dt * 1.5;
      h.smoke = Math.max(0, h.smoke - dt * 0.1); if (h.bump) h.bump = Math.max(0, h.bump - dt * 3);
    }
    for (const t of trees) { t.snow = Math.max(0, t.snow - dt * 0.005 * warmth); t.shake = Math.max(0, t.shake - dt * 1.6); }
    for (const f of flowers) {
      if (f.pop > 0) f.pop = Math.max(0, f.pop - dt * 2);
      if (f.stage < 3 && f.cell && f.cell.wet > 0.15 && f.cell.snow < 0.3) { f.water += dt * 0.09 * Math.min(1, f.cell.wet); if (f.water >= 1) { f.water = 0; f.stage++; f.pop = 1; if (f.stage === 3) bloom(f); } }
    }
    for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += dt * 18; r.a -= dt * 1.2; if (r.a <= 0 || r.r > r.max) ripples.splice(i, 1); }
    for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.i += dt * (0.9 + Town.river * 1.2) * (f.i < 60 ? 0.5 : 1); f.rot += dt * 0.3; if (f.i >= RIV.length - 1) floaters.splice(i, 1); }
    updateResidents(dt); updateCritters(dt);
  };

  function updateResidents(dt) {
    const raining = W.rainRecent > 0.3, snowing = W.snowRecent > 0.3;
    for (const r of residents) {
      r.wave = Math.max(0, r.wave - dt); r.cheer = Math.max(0, r.cheer - dt);
      r.umb += ((raining ? 1 : 0) - r.umb) * dt * 3;
      // 夜は家に帰る
      if (W.night > 0.75 && !r.inside && r.wave <= 0) { r.tx = r.home.x; r.ty = r.home.y + 4; if (Math.hypot(r.x - r.tx, r.y - r.ty) < 6) { r.inside = true; } }
      if (r.inside) { r.alpha = Math.max(0, r.alpha - dt * 2); if (W.night < 0.3) { r.inside = false; } continue; } else r.alpha = Math.min(1, r.alpha + dt * 2);
      r.st -= dt;
      if (r.state === 'build') { if (r.st <= 0) { r.state = 'walk'; r.cheer = 1.5; r.hopV = -130; A.townVoice(); } continue; }
      if (r.st <= 0) {
        r.st = U.rand(2, 6);
        // 花や雪があれば寄っていく
        let target = null;
        if (snowing || Math.random() < 0.4) { const fl = flowers.length ? flowers[(Math.random() * flowers.length) | 0] : null; if (fl && fl.stage === 3 && Math.hypot(fl.x - r.home.x, fl.y - r.home.y) < 200) target = [fl.x + 10, fl.y + 2]; }
        if (!target) target = [r.home.x + U.rand(-90, 90) * r.home.s * 1.5, r.home.y + U.rand(-4, 40) * r.home.s];
        if (!Town.inRiver(target[0], target[1]) && target[1] > HZ + 10) { r.tx = target[0]; r.ty = target[1]; }
        if (Math.random() < 0.25) { r.hopV = -110; }
      }
      const dx = r.tx - r.x, dy = r.ty - r.y, d = Math.hypot(dx, dy); const sp = 16 * Town.ds(r.y);
      if (d > 2) { r.x += (dx / d) * sp * dt; r.y += (dy / d) * sp * dt * 0.7; r.face = dx < 0 ? -1 : 1; r.walk = (r.walk || 0) + dt * 8; }
      // 花が咲いていると時々おどる
      if (Town.bloomCount > 20 && Math.random() < dt * 0.05) { r.hopV = -120; r.cheer = 1; }
    }
    for (const r of residents) { if (r.hopV !== 0 || r.hop > 0) { r.hop += -r.hopV * dt; r.hopV += 500 * dt; if (r.hop <= 0) { r.hop = 0; r.hopV = 0; } } }
  }
  function updateCritters(dt) {
    const day = 1 - W.night; const blooms = Town.bloomCount || 0;
    const wantBf = day > 0.6 && blooms > 6 ? Math.min(6, (blooms / 8) | 0) : 0, wantFf = W.night > 0.6 && blooms > 3 ? Math.min(14, (blooms / 3) | 0) : 0;
    const nb = critters.filter((c) => c.k === 'bf').length, nf = critters.filter((c) => c.k === 'ff').length;
    if (nb < wantBf && Math.random() < dt) { const f = flowers[(Math.random() * flowers.length) | 0]; if (f) critters.push({ k: 'bf', x: f.x, y: f.y - 20, tx: f.x, ty: f.y, hue: Math.random() * 360, ph: Math.random() * 10, life: 1 }); }
    if (nf < wantFf && Math.random() < dt * 2) { const f = flowers[(Math.random() * flowers.length) | 0]; if (f) critters.push({ k: 'ff', x: f.x, y: f.y - 10, tx: f.x, ty: f.y - 10, ph: Math.random() * 10, life: 1 }); }
    for (let i = critters.length - 1; i >= 0; i--) {
      const c = critters[i]; c.ph += dt;
      if ((c.k === 'bf' && day < 0.4) || (c.k === 'ff' && W.night < 0.4)) { c.life -= dt * 0.5; if (c.life <= 0) { critters.splice(i, 1); continue; } }
      if (Math.random() < dt * 0.4) { const f = flowers[(Math.random() * flowers.length) | 0]; if (f && Math.hypot(f.x - c.x, f.y - c.y) < 220) { c.tx = f.x; c.ty = f.y - (c.k === 'ff' ? 14 : 6); } }
      c.x += (c.tx - c.x) * dt * 0.5 + Math.sin(c.ph * 3) * dt * 14; c.y += (c.ty - c.y) * dt * 0.5 + Math.cos(c.ph * 2.3) * dt * 10;
    }
  }

  // ---------- 描画 ----------
  let groundCv = null, groundG = null, groundS = 1;
  function redrawGround() {
    if (!groundCv) { groundS = T.getScale() * 0.5; groundCv = T.cv(1840 * groundS, 420 * groundS); groundG = groundCv.getContext('2d'); }
    const g = groundG; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, groundCv.width, groundCv.height);
    g.setTransform(groundS, 0, 0, groundS, 200 * groundS, -680 * groundS);
    for (const cl of cells) {
      if (cl.river) continue; const [cx, cy] = cellCenter(cl); const rh = rowY[cl.r + 1] - rowY[cl.r]; const s = Town.ds(cy);
      if (cl.lush > 0.02) { g.globalAlpha = Math.min(0.75, cl.lush * 0.7); g.fillStyle = 'rgba(110,184,72,0.55)'; g.beginPath(); g.ellipse(cx + cl.jx * 8, cy, CW * 0.8, rh * 0.9, 0, 0, TAU); g.fill(); }
      if (cl.wet > 0.03) { g.globalAlpha = Math.min(0.9, cl.wet * 0.75); g.drawImage(SP.wetBlob.c, cx - CW * 0.95 + cl.jx * 10, cy - rh * 1.1 + cl.jy * 4, CW * 1.9, rh * 2.2); }
    }
    for (const cl of cells) {
      if (cl.river || cl.snow < 0.03) continue; const [cx, cy] = cellCenter(cl); const rh = rowY[cl.r + 1] - rowY[cl.r];
      const sz = 0.55 + Math.min(1, cl.snow) * 0.75; const w = CW * 1.5 * sz, h = rh * 1.6 * sz + 4;
      g.globalAlpha = Math.min(1, cl.snow * 1.6); g.drawImage(SP.snowBlob[cl.v].c, cx - w / 2 + cl.jx * 12, cy - h / 2 + cl.jy * 5, w, h);
      if (cl.tint > 0.04 && cl.hue >= 0) { g.globalAlpha = Math.min(0.85, cl.tint) * Math.min(1, cl.snow * 1.6); g.globalCompositeOperation = 'source-atop'; const m = SP.mist[hueIndex(cl.hue)]; g.drawImage(m.c, cx - w * 0.6 + cl.jx * 12, cy - h * 0.7, w * 1.2, h * 1.4); g.globalCompositeOperation = 'source-over'; }
    }
    g.globalAlpha = 1;
  }
  let groundT = 0;
  Town.drawGround = function (ctx, dt) {
    groundT += dt; if (dirtyGround && groundT > 0.2) { groundT = 0; dirtyGround = false; redrawGround(); }
    if (groundCv) ctx.drawImage(groundCv, -200, 680, 1840, 420);
    if (Town.mtnSnow > 0.01) T.draw(ctx, SP.mtnSnow, 0, 0, 1, 0, Math.min(1, Town.mtnSnow * 1.4));
    // 川のきらめき
    const tt = W.t; const n = 34;
    for (let k = 0; k < n; k++) {
      const u = ((k / n) + tt * 0.012 * (0.6 + Town.river)) % 1; const fi = u * (RIV.length - 2); const i = fi | 0; const p = RIV[i], q = RIV[i + 1];
      const w = rivW(p[1]); const off = Math.sin(k * 2.7) * 0.3 * w; const nn = RIVN[i];
      const x = p[0] + nn[0] * off, y = p[1] + nn[1] * off; const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
      const len = (3 + w * 0.18) * (0.6 + Town.river * 0.8); ctx.strokeStyle = `rgba(240,248,255,${0.25 + Town.river * 0.45})`; ctx.lineWidth = 0.8 + w * 0.03;
      ctx.beginPath(); ctx.moveTo(x - dx / l * len, y - dy / l * len); ctx.lineTo(x + dx / l * len, y + dy / l * len); ctx.stroke();
    }
    for (const f of floaters) {
      const i = Math.min(RIV.length - 2, f.i | 0), p = RIV[i], nn = RIVN[i], w = rivW(p[1]) * 0.5; const x = p[0] + nn[0] * f.off * w, y = p[1] + nn[1] * f.off * w; const s = Town.ds(y);
      if (f.kind === 'lily') { ctx.fillStyle = 'rgba(110,160,90,0.95)'; ctx.beginPath(); ctx.ellipse(x, y, 7 * s, 3 * s, 0, 0.3, TAU - 0.1); ctx.fill(); T.draw(ctx, SP.flower[f.hue], x, y - 2 * s, 0.7 * s); }
      else T.draw(ctx, SP.petal[0], x, y, 0.8 * s, f.rot);
    }
    for (const p of puddles) T.draw2(ctx, SP.puddle, p.x, p.y, p.s * p.size * 0.9, p.s * p.size * 0.9);
    for (const r of ripples) { ctx.strokeStyle = `rgba(${r.col},${r.a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.36, 0, 0, TAU); ctx.stroke(); }
    // 花（茎はまとめて一度に描く）
    const stems = new Path2D();
    for (const f of flowers) { if (f.stage < 3 || (f.cell && f.cell.snow > 0.55)) continue; const sw = Math.sin(W.t * 2 + f.ph) * (0.12 + W.wind * 0.25); const s = f.s * (1 + f.pop * 0.5); stems.moveTo(f.x, f.y); stems.lineTo(f.x + Math.sin(sw) * 9 * s, f.y - 9 * s); }
    ctx.strokeStyle = '#5e8f45'; ctx.lineWidth = 1.3; ctx.stroke(stems);
    for (const f of flowers) {
      if (f.cell && f.cell.snow > 0.55) continue;
      const sw = Math.sin(W.t * 2 + f.ph) * (0.12 + W.wind * 0.25); const pop = 1 + f.pop * 0.5; const s = f.s * pop;
      if (f.stage <= 1) T.draw(ctx, SP.sprout, f.x + sw * 3 * s, f.y, s * 0.8);
      else if (f.stage === 2) { T.draw(ctx, SP.leaf, f.x + sw * 3 * s, f.y, s * 0.9); ctx.fillStyle = f.hue >= 0 && f.hue < DYE_HUES.length ? U.rgba(U.hsl(DYE_HUES[f.hue], 60, 70)) : '#e9a7b8'; ctx.beginPath(); ctx.ellipse(f.x + Math.sin(sw) * 8 * s, f.y - 10 * s, 2.6 * s, 3.4 * s, sw, 0, TAU); ctx.fill(); }
      else { T.draw(ctx, SP.flower[Math.max(0, f.hue)], f.x + Math.sin(sw) * 9 * s, f.y - 10 * s, s * 0.95); }
    }
  };
  Town.drawObjects = function (ctx) {
    const list = [];
    for (const t of trees) list.push([t.y, 0, t]); for (const h of houses) list.push([h.y, 1, h]); for (const s of snowmen) list.push([s.y, 2, s]);
    for (const r of residents) if (r.alpha > 0.02) list.push([r.y, 3, r]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, k, o] of list) {
      if (k === 0) {
        const sw = Math.sin(W.t * 1.3 + o.ph) * 0.015 * (1 + W.wind * 3) + Math.sin(W.t * 30) * o.shake * 0.08;
        T.draw(ctx, SP.tree[o.v], o.x, o.y, o.s, sw);
        if (o.bloom > 0.02 && o.v < 5) { const rr = U.mkRng((o.x * 13) | 0); ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(sw); ctx.scale(o.s, o.s); for (let i = 0; i < 14 * o.bloom; i++) { const a = rr() * TAU, d = rr() * 20; ctx.fillStyle = i % 3 ? '#f8c6d6' : '#fde4ec'; ctx.beginPath(); ctx.arc(Math.cos(a) * d, -38 + Math.sin(a) * d * 0.8, 2.6, 0, TAU); ctx.fill(); } ctx.restore(); }
        if (o.snow > 0.03) T.draw(ctx, SP.treeSnow[o.v < 5 ? 0 : 1], o.x, o.y, o.s, sw, Math.min(1, o.snow * 1.4));
        if (o.nest) T.draw(ctx, SP.nest, o.x + 6 * o.s, o.y - 44 * o.s, o.s * 0.45, sw);
      } else if (k === 1) {
        const b = 1 + (o.bump || 0) * 0.08;
        T.draw2(ctx, SP.house[o.v], o.x, o.y, o.s * b, o.s / b);
        if (o.snow > 0.03) T.draw2(ctx, SP.roofSnow[o.v], o.x, o.y, o.s * b, o.s / b, 0, Math.min(1, o.snow * 1.3));
        if (o.birds > 0) for (let i = 0; i < o.birds; i++) FX.drawBird(ctx, o.x - 10 * o.s + i * 12 * o.s, o.y - 58 * o.s, o.s * 0.5, 0, 0, i);
        const hd = SP.houseDim[o.v]; o.wx = [-hd.w / 2 + 10, hd.w / 2 - 10]; o.wy = -hd.h + 10.5;
      } else if (k === 2) {
        const sq = 1 - o.melt * 0.7; T.draw2(ctx, SP.snowman, o.x, o.y, o.s * 0.7 * o.grow * (1 + o.melt * 0.3), o.s * 0.7 * o.grow * sq, o.melt * 0.3);
      } else drawResident(ctx, o);
    }
    // ちょうちょ
    for (const c of critters) if (c.k === 'bf') { const s = Town.ds(c.y) * 1.2; const f = Math.abs(Math.sin(c.ph * 14)); ctx.fillStyle = U.rgba(U.hsl(c.hue, 70, 78), c.life); ctx.beginPath(); ctx.ellipse(c.x - 3 * s * f, c.y, 3.4 * s * f + 0.5, 2.8 * s, -0.4, 0, TAU); ctx.ellipse(c.x + 3 * s * f, c.y, 3.4 * s * f + 0.5, 2.8 * s, 0.4, 0, TAU); ctx.fill(); }
  };
  Town.drawGlows = function (ctx) {
    // 夜の窓の明かり・ほたる
    for (const h of houses) if (h.glow > 0.02 && h.wx) { for (const wx of h.wx) T.draw(ctx, SP.windowGlow, h.x + wx * h.s, h.y + h.wy * h.s, h.s * 0.75, 0, h.glow * 0.85); }
    for (const c of critters) if (c.k === 'ff') { const a = (0.5 + 0.5 * Math.sin(c.ph * 4)) * c.life; T.draw(ctx, SP.glow, c.x, c.y, 0.14 + a * 0.06, 0, a); }
    for (const f of flowers) if (f.glow && f.stage === 3) T.draw(ctx, SP.glow, f.x, f.y - 10 * f.s, 0.16 * f.s, 0, 0.35 + 0.25 * Math.sin(W.t * 2 + f.ph) * W.night + W.night * 0.3);
    for (const h of houses) if (h.smoke > 0.02) { for (let i = 0; i < 4; i++) { const k = (W.t * 0.4 + i / 4) % 1; T.draw(ctx, SP.soft, h.x + 12 * h.s + Math.sin(k * 6) * 4, h.y - 60 * h.s - k * 40 * h.s, h.s * (0.15 + k * 0.25), 0, h.smoke * (1 - k) * 0.7); } }
  };
  function drawResident(ctx, r) {
    const s = Town.ds(r.y) * 1.05; const walk = Math.sin((r.walk || 0)) * 0.12;
    ctx.save(); ctx.globalAlpha *= r.alpha; ctx.translate(r.x, r.y - r.hop * s);
    ctx.fillStyle = 'rgba(40,60,40,0.22)'; ctx.beginPath(); ctx.ellipse(0, r.hop * s, 7 * s, 2.4 * s, 0, 0, TAU); ctx.fill();
    ctx.scale(s * r.face, s); ctx.rotate(walk * 0.5);
    // 傘
    if (r.umb > 0.05) { ctx.save(); ctx.scale(1, r.umb); ctx.strokeStyle = '#6b5a4a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(3, -10); ctx.lineTo(3, -36); ctx.stroke(); ctx.fillStyle = U.rgba(r.hat); ctx.beginPath(); ctx.arc(3, -34, 13, Math.PI, 0); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(3, -34, 11, Math.PI, 0); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); }
    ctx.fillStyle = U.rgba(r.hat); ctx.beginPath(); ctx.ellipse(0, -7, 6, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fbf3e6'; ctx.beginPath(); ctx.arc(0, -17, 5.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2e2a'; ctx.beginPath(); ctx.arc(-1.8, -17.5, 0.8, 0, TAU); ctx.arc(2.2, -17.5, 0.8, 0, TAU); ctx.fill();
    if (r.cheer > 0) { ctx.beginPath(); ctx.arc(0.2, -15.2, 1.5, 0, Math.PI); ctx.fill(); }
    ctx.fillStyle = U.rgba(U.mix(r.hat, [255, 255, 255], 0.3)); ctx.beginPath(); ctx.arc(0, -20.5, 5.2, Math.PI, 0); ctx.fill();
    // 手
    ctx.fillStyle = '#fbf3e6'; const wv = r.wave > 0 || r.cheer > 0 ? Math.sin(W.t * 14) * 3 : 0;
    if (r.wave > 0 || r.cheer > 0) { ctx.beginPath(); ctx.arc(-7, -14 + wv, 1.9, 0, TAU); ctx.arc(7, -14 - wv, 1.9, 0, TAU); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(-6.5, -6, 1.8, 0, TAU); ctx.arc(6.5, -6, 1.8, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  Town.anySnow = () => cells.reduce((a, c) => a + c.snow, 0);
  Town.anyWet = () => cells.reduce((a, c) => a + c.wet, 0);
  Town.RIV = RIV;
})();
