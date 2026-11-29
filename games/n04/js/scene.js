// 背景：空・雲・太陽・丘・草原・ぺろぺろキャンディの木・花
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math, TAU = N4.TAU;

  const scene = (N4.scene = {
    clouds: [],
    trees: [],
    sprouts: [],
    fgGrass: [],
    stars: [],
    flowerSprites: [],
    decal: null,
    sunSpin: 0,
    sunPulse: 0,
  });

  const FLOWER_COLS = [
    ['#f5b6c8', '#f7d76a'], ['#ffffff', '#f5cf5a'], ['#a9cbee', '#f7e08a'],
    ['#f6d97a', '#f2a65a'], ['#f4c1d6', '#fff0a0'], ['#c9b5ec', '#f7d76a'], ['#ffd6b0', '#f7c45a'],
  ];

  // ---------- スプライト ----------
  function flowerSprite(petal, center, r, petals) {
    const S = N4.art.SPR, pad = 6;
    const size = M.ceil((r + pad) * 2 * S);
    const c = N4.canvas(size, size), x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, (r + pad) * S, (r + pad) * S);
    x.shadowColor = 'rgba(60,80,40,0.3)';
    x.shadowBlur = 3 * S;
    x.shadowOffsetY = 1.5 * S;
    x.fillStyle = petal;
    x.beginPath();
    const n = petals || 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - M.PI / 2;
      x.moveTo(0, 0);
      x.ellipse(M.cos(a) * r * 0.52, M.sin(a) * r * 0.52, r * 0.5, r * 0.36, a, 0, TAU);
    }
    x.fill();
    x.shadowColor = 'transparent';
    x.strokeStyle = N4.shade(petal, -0.12, 0.5);
    x.lineWidth = 0.8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - M.PI / 2;
      x.beginPath();
      x.moveTo(M.cos(a) * r * 0.25, M.sin(a) * r * 0.25);
      x.lineTo(M.cos(a) * r * 0.7, M.sin(a) * r * 0.7);
      x.stroke();
    }
    x.fillStyle = center;
    x.beginPath();
    x.arc(0, 0, r * 0.28, 0, TAU);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.45)';
    x.beginPath();
    x.arc(-r * 0.08, -r * 0.08, r * 0.1, 0, TAU);
    x.fill();
    N4.texturize(x, 0.6, 'paper');
    c.r = r + pad;
    return c;
  }
  function cloverSprite(r) {
    const S = N4.art.SPR, pad = 5;
    const size = M.ceil((r + pad) * 2 * S);
    const c = N4.canvas(size, size), x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, (r + pad) * S, (r + pad) * S);
    x.shadowColor = 'rgba(40,70,30,0.3)';
    x.shadowBlur = 3 * S;
    x.shadowOffsetY = 1.5 * S;
    x.fillStyle = '#7fb36a';
    for (let i = 0; i < 3; i++) {
      x.save();
      x.rotate((i / 3) * TAU);
      x.beginPath();
      x.translate(0, -r * 0.5);
      x.rotate(M.PI);
      N4.art.heartPath(x, r * 0.5, 0);
      x.fill();
      x.restore();
    }
    x.shadowColor = 'transparent';
    N4.texturize(x, 0.6, 'paper');
    c.r = r + pad;
    return c;
  }

  function cloudSprite(w, h, seed) {
    const S = N4.art.SPR * 0.8;
    const pad = 30;
    const W = w + pad * 2, H = h + pad * 2;
    const c = N4.canvas(W * S, H * S), x = c.getContext('2d');
    const rnd = N4.srand(seed);
    x.setTransform(S, 0, 0, S, pad * S, pad * S);
    const blobs = [];
    const n = 7 + ((w / 60) | 0);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const bx = w * (0.08 + t * 0.84);
      const top = M.sin(t * M.PI);
      const br = h * (0.25 + top * 0.28 + rnd() * 0.12);
      blobs.push([bx, h - br * 0.9 - rnd() * h * 0.1, br]);
    }
    for (let i = 0; i < 4; i++) blobs.push([w * (0.25 + rnd() * 0.5), h * (0.35 + rnd() * 0.25), h * (0.28 + rnd() * 0.12)]);
    const shape = () => {
      x.beginPath();
      for (const b of blobs) { x.moveTo(b[0] + b[2], b[1]); x.arc(b[0], b[1], b[2], 0, TAU); }
    };
    x.save();
    x.shadowColor = 'rgba(110,150,190,0.45)';
    x.shadowBlur = 14 * S;
    x.shadowOffsetY = 7 * S;
    x.fillStyle = '#f4f6f8';
    shape();
    x.fill();
    x.restore();
    // 綿のふわふわ
    const inside = (px, py) => blobs.some((b) => M.hypot(px - b[0], py - b[1]) < b[2]);
    const nn = (w * h) / 22;
    for (let i = 0; i < nn; i++) {
      const px = rnd() * w, py = rnd() * h;
      if (!inside(px, py)) continue;
      const shadeY = py / h;
      x.fillStyle = rnd() < 0.25 + shadeY * 0.35 ? `rgba(196,212,228,${0.25 + rnd() * 0.35})` : `rgba(255,255,255,${0.5 + rnd() * 0.5})`;
      x.beginPath();
      x.arc(px, py, 1.5 + rnd() * 4.5, 0, TAU);
      x.fill();
    }
    // 縁のけば
    for (const b of blobs) {
      for (let k = 0; k < b[2] * 1.4; k++) {
        const a = rnd() * TAU;
        const px = b[0] + M.cos(a) * b[2] * (0.92 + rnd() * 0.16), py = b[1] + M.sin(a) * b[2] * (0.92 + rnd() * 0.16);
        if (py > h * 0.95) continue;
        x.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.4})`;
        x.beginPath();
        x.arc(px, py, 1 + rnd() * 3, 0, TAU);
        x.fill();
      }
    }
    x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.6, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(160,185,210,0.35)');
    x.fillStyle = g;
    x.fillRect(-pad, -pad, W, H);
    x.globalCompositeOperation = 'source-over';
    c.lw = W;
    c.lh = H;
    c.pad = pad;
    return c;
  }

  function sunSprite(r) {
    const S = N4.art.SPR * 0.9, pad = r * 0.7;
    const R = r + pad;
    const c = N4.canvas(R * 2 * S, R * 2 * S), x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, R * S, R * S);
    const rays = (n, len, w, col, rot) => {
      x.fillStyle = col;
      x.beginPath();
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * TAU;
        const ca = M.cos(a), sa = M.sin(a);
        const px = -sa, py = ca;
        x.moveTo(ca * r * 0.7 + px * w, sa * r * 0.7 + py * w);
        x.quadraticCurveTo(ca * len * 0.85 + px * w * 0.5, sa * len * 0.85 + py * w * 0.5, ca * len, sa * len);
        x.quadraticCurveTo(ca * len * 0.85 - px * w * 0.5, sa * len * 0.85 - py * w * 0.5, ca * r * 0.7 - px * w, sa * r * 0.7 - py * w);
        x.closePath();
      }
      x.fill();
    };
    x.shadowColor = 'rgba(200,150,60,0.35)';
    x.shadowBlur = 6 * S;
    x.shadowOffsetY = 2 * S;
    rays(12, r * 1.55, r * 0.22, '#f3d27c', 0);
    rays(12, r * 1.3, r * 0.2, '#f8e099', M.PI / 12);
    const discs = [[0.04, 0.05, 1.0, '#f3d683'], [-0.06, -0.04, 0.92, '#f8e3a2'], [0.05, -0.08, 0.8, '#fbe9b2'], [-0.03, 0.04, 0.66, '#f9e19b']];
    for (const d of discs) {
      x.fillStyle = d[3];
      x.beginPath();
      N4.wobbleCircle(x, d[0] * r, d[1] * r, d[2] * r, 0.06, 20, N4.srand(d[2] * 100));
      x.fill();
    }
    x.shadowColor = 'transparent';
    N4.texturize(x, 0.8, 'paper');
    c.R = R;
    return c;
  }
  function moonSprite(r) {
    const S = N4.art.SPR * 0.9, pad = 10, R = r + pad;
    const c = N4.canvas(R * 2 * S, R * 2 * S), x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, R * S, R * S);
    x.shadowColor = 'rgba(255,240,180,0.6)';
    x.shadowBlur = 10 * S;
    x.fillStyle = '#fff4c8';
    x.beginPath();
    x.arc(0, 0, r, 0, TAU);
    x.fill();
    x.shadowColor = 'transparent';
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = '#000';
    x.beginPath();
    x.arc(r * 0.45, -r * 0.25, r * 0.85, 0, TAU);
    x.fill();
    x.globalCompositeOperation = 'source-over';
    // ねむそうな目
    x.strokeStyle = 'rgba(170,140,90,0.8)';
    x.lineWidth = 2;
    x.lineCap = 'round';
    x.beginPath();
    x.arc(-r * 0.55, 0, r * 0.12, 0.2, M.PI - 0.2);
    x.stroke();
    x.fillStyle = 'rgba(250,170,170,0.6)';
    x.beginPath();
    x.arc(-r * 0.6, r * 0.25, r * 0.08, 0, TAU);
    x.fill();
    N4.texturize(x, 0.6, 'paper');
    c.R = R;
    return c;
  }
  function lollipopSprite(r, c1, c2, seed) {
    const S = N4.art.SPR, pad = 8, R = r + pad;
    const c = N4.canvas(R * 2 * S, R * 2 * S), x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, R * S, R * S);
    x.shadowColor = 'rgba(60,60,80,0.35)';
    x.shadowBlur = 6 * S;
    x.shadowOffsetY = 3 * S;
    x.fillStyle = '#fbf6f4';
    x.beginPath();
    x.arc(0, 0, r, 0, TAU);
    x.fill();
    x.shadowColor = 'transparent';
    x.save();
    x.beginPath();
    x.arc(0, 0, r * 0.95, 0, TAU);
    x.clip();
    const arm = (col, off, w) => {
      x.strokeStyle = col;
      x.lineWidth = w;
      x.lineCap = 'round';
      x.beginPath();
      for (let i = 0; i <= 120; i++) {
        const t = i / 120;
        const a = off + t * TAU * 2.3;
        const rr = t * r * 1.02;
        const px = M.cos(a) * rr, py = M.sin(a) * rr;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke();
    };
    arm(c1, 0, r * 0.2);
    arm(c2, M.PI, r * 0.2);
    arm(N4.shade(c1, 0.35), M.PI * 0.5, r * 0.06);
    x.restore();
    x.strokeStyle = N4.shade(c1, -0.1);
    x.lineWidth = r * 0.06;
    x.beginPath();
    x.arc(0, 0, r * 0.97, 0, TAU);
    x.stroke();
    const g = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(60,40,80,0.18)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, r, 0, TAU);
    x.fill();
    N4.texturize(x, 0.6, 'paper');
    c.R = R;
    return c;
  }
  function tuftPath(x, cx, by, w, h, n, rnd, lean) {
    x.beginPath();
    for (let i = 0; i < n; i++) {
      const bx = cx - w / 2 + (i + rnd() * 0.6) * (w / n);
      const bh = h * (0.45 + rnd() * 0.55);
      const bw = (w / n) * (1.1 + rnd() * 0.7);
      const tip = bx + (rnd() - 0.5) * bw * 1.4 + (lean || 0) * bh * 0.3;
      x.moveTo(bx - bw / 2, by);
      x.quadraticCurveTo(bx - bw * 0.2, by - bh * 0.6, tip, by - bh);
      x.quadraticCurveTo(bx + bw * 0.25, by - bh * 0.5, bx + bw / 2, by);
      x.closePath();
    }
  }
  function grassClumpSprite(w, h, seed, cols) {
    const S = N4.art.SPR, pad = 10;
    const c = N4.canvas((w + pad * 2) * S, (h + pad) * S), x = c.getContext('2d');
    x.setTransform(S, 0, 0, S, (w / 2 + pad) * S, (h + pad) * S);
    const rnd = N4.srand(seed);
    x.shadowColor = 'rgba(30,60,25,0.35)';
    x.shadowBlur = 6 * S;
    x.shadowOffsetX = -2 * S;
    x.shadowOffsetY = -1 * S;
    for (let k = 0; k < cols.length; k++) {
      x.fillStyle = cols[k];
      tuftPath(x, (rnd() - 0.5) * w * 0.2, 0, w * (1 - k * 0.15), h * (1 - k * 0.18), 6 + ((rnd() * 4) | 0), rnd);
      x.fill();
    }
    x.shadowColor = 'transparent';
    N4.texturize(x, 0.7, 'paper');
    c.lw = w + pad * 2;
    c.lh = h + pad;
    return c;
  }

  // ---------- 丘の形 ----------
  function ridge(rnd, x0, x1, base, amp, wmin, wmax) {
    const pts = [];
    let x = x0 - 80;
    pts.push([x, base + (rnd() - 0.5) * amp]);
    while (x < x1 + 80) {
      const w = wmin + rnd() * (wmax - wmin);
      x += w / 2;
      pts.push([x, base - amp * (0.3 + rnd() * 0.7)]);
      x += w / 2;
      pts.push([x, base + amp * (rnd() * 0.3)]);
    }
    return pts;
  }

  scene.init = function () {
    const rnd = N4.srand(4242);
    // 雲
    const cdefs = [[400, 105, 520, 150], [1180, 80, 320, 110], [1560, 175, 300, 140], [40, 150, 280, 150], [800, 225, 200, 80], [1900, 90, 280, 110], [-250, 80, 260, 110]];
    cdefs.forEach((d, i) => {
      scene.clouds.push({ x: d[0], y: d[1], w: d[2], h: d[3], spr: cloudSprite(d[2], d[3], 100 + i), vx: 3 + rnd() * 4, rain: 0, near: 0, nearT: 0, dark: 0, home: d[1], held: false, scale: 1 });
    });
    scene.sun = sunSprite(92);
    scene.moon = moonSprite(52);
    // 星
    for (let i = 0; i < 46; i++) scene.stars.push({ x: rnd() * 2200 - 300, y: 20 + rnd() * 210, r: 2 + rnd() * 4, ph: rnd() * TAU, sp: 1 + rnd() * 2 });
    // キャンディの木
    const tdefs = [
      [22, 478, 96, '#f3a3bf', '#f8d2df', 765],
      [247, 539, 86, '#9fd3be', '#d8efe4', 790],
      [1447, 525, 72, '#b796d8', '#e0d0f2', 690],
      [1616, 440, 72, '#9fd3be', '#d8efe4', 610],
      [1578, 694, 98, '#a688cf', '#f3b6cf', 950],
      [-170, 560, 80, '#f6c37f', '#fbe3bd', 820],
      [1780, 600, 80, '#f3a3bf', '#f8d2df', 860],
    ];
    tdefs.forEach((d, i) => {
      scene.trees.push({
        x: d[0], y: d[1], r: d[2], base: d[5], spr: lollipopSprite(d[2] * 1.1, d[3], d[4], i), c1: d[3],
        rot: rnd() * TAU, vrot: 0.05 + rnd() * 0.05, bend: 0, bendV: 0, grow: 0.8, note: [2, 4, 5, 6, 3, 1, 7][i], licks: 0, held: false,
      });
    });
    // 花スプライト
    for (const fc of FLOWER_COLS) {
      scene.flowerSprites.push(flowerSprite(fc[0], fc[1], 13, 5));
      scene.flowerSprites.push(flowerSprite(fc[0], fc[1], 20, fc[0] === '#ffffff' ? 8 : 5));
    }
    scene.clover = cloverSprite(14);
    scene.cloverBig = cloverSprite(26);
    // 前景の草
    const gcols = [['#5f9550', '#76aa5f', '#8cbc70'], ['#6a9f57', '#82b366']];
    const gdefs = [[505, 1212, 150, 120], [700, 1215, 120, 90], [1010, 1215, 140, 100], [1170, 1210, 170, 150], [1335, 1212, 150, 120], [1480, 1205, 190, 170], [1640, 1210, 180, 160], [1790, 1210, 200, 170], [-120, 1210, 180, 160]];
    gdefs.forEach((d, i) => scene.fgGrass.push({ x: d[0], y: d[1], spr: grassClumpSprite(d[2], d[3], 50 + i, gcols[i % 2]), ph: rnd() * TAU }));
    scene.flowerSpots = makeFlowerSpots();
  };

  // 草原の花の位置（全体）。最初は一部だけ咲いていて、遊ぶほど増える
  function makeFlowerSpots() {
    const rnd = N4.srand(777);
    const spots = [];
    let tries = 0;
    while (spots.length < 150 && tries < 5000) {
      tries++;
      const x = -250 + rnd() * 2100, y = 560 + rnd() * 640;
      if (N4.house && N4.house.footprintNear(x, y, 40)) continue;
      if (N4.isOnPath && N4.isOnPath(x, y)) continue;
      if (x > 1120 && y > 930) continue; // お菓子箱
      if (spots.some((s) => M.hypot(s.x - x, (s.y - y) * 1.6) < 46)) continue;
      const big = y > 950 && rnd() < 0.5;
      spots.push({ x, y, ci: (rnd() * FLOWER_COLS.length) | 0, big, clover: rnd() < 0.14, stem: y > 900 && rnd() < 0.6, done: false, seed: rnd() });
    }
    spots.sort((a, b) => a.seed - b.seed);
    return spots;
  }

  // ---------- ベイク ----------
  scene.bake = function () {
    const V = N4.view;
    const W = V.W, H = V.H;
    // 空
    const sky = (scene.skyC = scene.skyC && scene.skyC.width === W && scene.skyC.height === H ? scene.skyC : N4.canvas(W, H));
    let x = sky.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    x.setTransform(V.S, 0, 0, V.S, V.ox * V.S, V.oy * V.S);
    const X0 = V.x0 - 20, X1 = V.x1 + 20, Y0 = V.y0 - 20, Y1 = V.y1 + 20;
    const g = x.createLinearGradient(0, Y0, 0, 760);
    g.addColorStop(0, '#86b9d9');
    g.addColorStop(0.45, '#a6cde5');
    g.addColorStop(1, '#d2e7ef');
    x.fillStyle = g;
    x.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    const rnd = N4.srand(99);
    const skyBands = [[170, 80, '#a3cce4'], [255, 70, '#b6d8eb']];
    for (const b of skyBands) {
      const pts = ridge(rnd, X0, X1, b[0], b[1], 800, 1300);
      x.save();
      x.shadowColor = 'rgba(70,110,150,0.25)';
      x.shadowBlur = 12 * V.S;
      x.shadowOffsetY = -3 * V.S;
      x.fillStyle = b[2];
      x.beginPath();
      N4.smoothOpen(x, pts);
      x.lineTo(X1 + 100, 800);
      x.lineTo(X0 - 100, 800);
      x.closePath();
      x.fill();
      x.restore();
      x.strokeStyle = 'rgba(255,255,255,0.35)';
      x.lineWidth = 1.5;
      x.beginPath();
      N4.smoothOpen(x, pts);
      x.stroke();
    }
    N4.texturize(x, 0.55, 'paperSoft', V.S / 1.7 * 1.3);

    // 丘と草原
    const hills = (scene.hillsC = scene.hillsC && scene.hillsC.width === W && scene.hillsC.height === H ? scene.hillsC : N4.canvas(W, H));
    x = hills.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    x.setTransform(V.S, 0, 0, V.S, V.ox * V.S, V.oy * V.S);
    const layers = [
      [318, 78, '#b2d3d6', 520, 900, 0],
      [362, 60, '#9fc6c0', 420, 760, 0],
      [392, 56, '#b1d095', 320, 600, 1],
      [452, 54, '#88b46f', 280, 540, 1],
      [512, 46, '#a6c886', 260, 500, 1],
      [570, 40, '#78a961', 240, 460, 1],
      [616, 30, '#adcc8a', 300, 560, 1],
    ];
    const rh = N4.srand(1234);
    for (const L of layers) {
      const pts = ridge(rh, X0, X1, L[0], L[1], L[3], L[4]);
      x.save();
      x.shadowColor = 'rgba(30,60,30,0.42)';
      x.shadowBlur = 16 * V.S;
      x.shadowOffsetY = -4 * V.S;
      x.fillStyle = L[2];
      x.beginPath();
      N4.smoothOpen(x, pts);
      x.lineTo(X1 + 100, Y1 + 50);
      x.lineTo(X0 - 100, Y1 + 50);
      x.closePath();
      x.fill();
      x.restore();
      x.strokeStyle = 'rgba(255,255,235,0.3)';
      x.lineWidth = 1.6;
      x.beginPath();
      N4.smoothOpen(x, pts);
      x.stroke();
      if (L[5]) {
        // 稜線の草
        for (let i = 0; i < pts.length - 1; i++) {
          if (rh() < 0.15) continue;
          const p = pts[i], q = pts[i + 1];
          const u = rh();
          x.fillStyle = N4.shade(L[2], -0.3 - rh() * 0.12);
          tuftPath(x, N4.lerp(p[0], q[0], u), N4.lerp(p[1], q[1], u) + 10, 60 + rh() * 70, 26 + rh() * 34, 6, rh);
          x.fill();
        }
      }
    }
    // 草原
    {
      const pts = ridge(rh, X0, X1, 652, 14, 400, 700);
      x.save();
      x.shadowColor = 'rgba(30,60,30,0.4)';
      x.shadowBlur = 12 * V.S;
      x.shadowOffsetY = -3 * V.S;
      const mg = x.createLinearGradient(0, 620, 0, 1200);
      mg.addColorStop(0, '#bfd292');
      mg.addColorStop(0.45, '#c6d699');
      mg.addColorStop(1, '#a9c480');
      x.fillStyle = mg;
      x.beginPath();
      N4.smoothOpen(x, pts);
      x.lineTo(X1 + 100, Y1 + 50);
      x.lineTo(X0 - 100, Y1 + 50);
      x.closePath();
      x.fill();
      x.restore();
      // 家のまわりの明るい地面
      const lg = x.createRadialGradient(950, 930, 50, 950, 930, 520);
      lg.addColorStop(0, 'rgba(236,230,170,0.45)');
      lg.addColorStop(1, 'rgba(236,230,170,0)');
      x.fillStyle = lg;
      x.fillRect(420, 400, 1060, 1060);
      // 地面のこまかい草
      for (let i = 0; i < 260; i++) {
        const px = X0 + rh() * (X1 - X0), py = 660 + rh() * 560;
        if (N4.house.footprintNear(px, py, 10)) continue;
        x.strokeStyle = `rgba(110,150,80,${0.15 + rh() * 0.25})`;
        x.lineWidth = 1.2;
        x.beginPath();
        x.moveTo(px, py);
        x.quadraticCurveTo(px + 2, py - 5, px + (rh() - 0.5) * 8, py - 8 - rh() * 8);
        x.stroke();
      }
    }
    // 家の左右のなだらかな丘
    const sideHills = [
      { pts: [[X0 - 80, 600], [X0 + 200, 575], [200, 610], [420, 690], [560, 800], [660, 905]], col: '#9cc47e' },
      { pts: [[1150, 905], [1260, 790], [1380, 700], [1560, 640], [1760, 610], [X1 + 80, 630]], col: '#9cc47e' },
    ];
    for (const f of sideHills) {
      x.save();
      x.shadowColor = 'rgba(30,60,30,0.4)';
      x.shadowBlur = 14 * V.S;
      x.shadowOffsetY = -3 * V.S;
      x.fillStyle = f.col;
      x.beginPath();
      N4.smoothOpen(x, f.pts);
      x.lineTo(f.pts[f.pts.length - 1][0], 900);
      x.lineTo(f.pts[0][0], 900);
      x.closePath();
      x.fill();
      x.restore();
      const g2 = x.createLinearGradient(0, 600, 0, 900);
      g2.addColorStop(0, 'rgba(195,214,152,0)');
      g2.addColorStop(1, 'rgba(195,214,152,1)');
      x.fillStyle = g2;
      x.beginPath();
      N4.smoothOpen(x, f.pts);
      x.lineTo(f.pts[f.pts.length - 1][0], 905);
      x.lineTo(f.pts[0][0], 905);
      x.closePath();
      x.fill();
      for (let i = 0; i < 18; i++) {
        const t = i / 17;
        const seg = M.min(f.pts.length - 2, (t * (f.pts.length - 1)) | 0);
        const lt = t * (f.pts.length - 1) - seg;
        const p = [N4.lerp(f.pts[seg][0], f.pts[seg + 1][0], lt), N4.lerp(f.pts[seg][1], f.pts[seg + 1][1], lt)];
        x.fillStyle = rh() < 0.5 ? '#5f9450' : '#6fa25a';
        tuftPath(x, p[0], p[1] + 8, 50 + rh() * 50, 26 + rh() * 34, 6, rh);
        x.fill();
      }
    }
    // 草原のまだら
    for (let i = 0; i < 26; i++) {
      const px = X0 + rh() * (X1 - X0), py = 700 + rh() * 500;
      if (N4.house.footprintNear(px, py, 30)) continue;
      x.fillStyle = rh() < 0.5 ? 'rgba(140,180,100,0.18)' : 'rgba(230,235,170,0.2)';
      x.beginPath();
      x.ellipse(px, py, 80 + rh() * 120, 20 + rh() * 30, 0, 0, TAU);
      x.fill();
    }
    // 手前の丘（左下・右下）
    const fg = [
      { pts: [[X0 - 80, 780], [X0 + 120, 800], [160, 860], [330, 980], [470, 1240]], col: '#98c077' },
      { pts: [[940, 1240], [1100, 1120], [1300, 1040], [1500, 990], [X1 + 80, 930]], col: '#9ac17a' },
    ];
    for (const f of fg) {
      x.save();
      x.shadowColor = 'rgba(40,70,40,0.35)';
      x.shadowBlur = 14 * V.S;
      x.shadowOffsetY = -3 * V.S;
      x.fillStyle = f.col;
      x.beginPath();
      N4.smoothOpen(x, f.pts);
      x.lineTo(f.pts[f.pts.length - 1][0], Y1 + 50);
      x.lineTo(f.pts[0][0], Y1 + 50);
      x.closePath();
      x.fill();
      x.restore();
      x.strokeStyle = 'rgba(255,255,235,0.3)';
      x.lineWidth = 1.6;
      x.beginPath();
      N4.smoothOpen(x, f.pts);
      x.stroke();
      // 縁の草
      for (let i = 0; i < 26; i++) {
        const t = i / 25;
        const seg = M.min(f.pts.length - 2, (t * (f.pts.length - 1)) | 0);
        const lt = t * (f.pts.length - 1) - seg;
        const p = [N4.lerp(f.pts[seg][0], f.pts[seg + 1][0], lt), N4.lerp(f.pts[seg][1], f.pts[seg + 1][1], lt)];
        x.fillStyle = rh() < 0.5 ? '#6a9f57' : '#7cae63';
        tuftPath(x, p[0], p[1] + 10, 40 + rh() * 40, 30 + rh() * 40, 5, rh);
        x.fill();
      }
    }
    // はじめから咲いている花
    const spots = scene.flowerSpots;
    const initial = (spots.length * 0.5) | 0;
    for (let i = 0; i < initial; i++) {
      drawFlowerAt(x, spots[i], 1);
      spots[i].done = true;
    }
    N4.texturize(x, 0.6, 'paperSoft', V.S / 1.7 * 1.3);

    // ふちを少し暗く（紙工作の写真っぽく）
    if (!scene.vig) {
      const vc = N4.canvas(320, 240), vx = vc.getContext('2d');
      const g = vx.createRadialGradient(160, 110, 60, 160, 120, 210);
      g.addColorStop(0, 'rgba(60,40,20,0)');
      g.addColorStop(0.7, 'rgba(60,40,20,0.06)');
      g.addColorStop(1, 'rgba(50,30,15,0.28)');
      vx.fillStyle = g;
      vx.fillRect(0, 0, 320, 240);
      scene.vig = vc;
    }
    // 地面の痕跡キャンバス（くず・しみ・花）
    const DS = V.S * 0.85;
    const dw = (X1 - X0) * DS, dh = (Y1 - 380) * DS;
    const old = scene.decalInfo;
    scene.decal = N4.canvas(dw, dh);
    scene.decalDS = DS;
    scene.decalX0 = X0;
    scene.decalY0 = 380;
    if (old) {
      const dx = scene.decal.getContext('2d');
      dx.drawImage(old.c, (old.x0 - X0) * DS, 0, old.c.width * (DS / old.ds), old.c.height * (DS / old.ds));
    }
    scene.decalInfo = { c: scene.decal, x0: X0, ds: DS };
  };

  function drawFlowerAt(x, s, scale) {
    const dsc = 0.75 + ((s.y - 600) / 600) * 0.6;
    const k = dsc * scale;
    if (s.clover) {
      const sp = s.big ? scene.cloverBig : scene.clover;
      x.drawImage(sp, s.x - sp.r * k, s.y - sp.r * k * 0.8, sp.r * 2 * k, sp.r * 2 * k * 0.8);
      return;
    }
    const sp = scene.flowerSprites[s.ci * 2 + (s.big ? 1 : 0)];
    if (s.stem) {
      x.strokeStyle = '#6f9f58';
      x.lineWidth = 2.2 * k;
      x.beginPath();
      x.moveTo(s.x, s.y + 4);
      x.quadraticCurveTo(s.x + 3 * k, s.y - 14 * k, s.x, s.y - 26 * k);
      x.stroke();
      x.fillStyle = '#7fb06a';
      x.beginPath();
      x.ellipse(s.x + 6 * k, s.y - 8 * k, 6 * k, 2.6 * k, -0.5, 0, TAU);
      x.fill();
      x.drawImage(sp, s.x - sp.r * k, s.y - 26 * k - sp.r * k * 0.85, sp.r * 2 * k, sp.r * 2 * k * 0.85);
    } else {
      x.drawImage(sp, s.x - sp.r * k, s.y - sp.r * k * 0.7, sp.r * 2 * k, sp.r * 2 * k * 0.7);
    }
  }

  // 痕跡キャンバスに描く
  scene.stampCtx = function () {
    const x = scene.decal.getContext('2d');
    const DS = scene.decalDS;
    x.setTransform(DS, 0, 0, DS, -scene.decalX0 * DS, -scene.decalY0 * DS);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    return x;
  };

  // ---------- 花の成長 ----------
  scene.sprout = function (x, y, opts) {
    opts = opts || {};
    if (scene.sprouts.length > 30) return;
    if (y < 560 || N4.house.footprintNear(x, y, 6)) return;
    const s = { x, y, ci: opts.ci === undefined ? (M.random() * FLOWER_COLS.length) | 0 : opts.ci, big: opts.big !== undefined ? opts.big : y > 940 && M.random() < 0.5, clover: opts.clover || false, stem: y > 880 && M.random() < 0.6, t: 0, sway: M.random() * TAU };
    scene.sprouts.push(s);
    return s;
  };
  scene.bloomNext = function () {
    const spots = scene.flowerSpots;
    for (const s of spots) {
      if (!s.done) {
        s.done = true;
        scene.sprouts.push({ x: s.x, y: s.y, ci: s.ci, big: s.big, clover: s.clover, stem: s.stem, t: 0, sway: M.random() * TAU });
        return true;
      }
    }
    return false;
  };

  // ---------- 更新 ----------
  scene.update = function (dt) {
    const W = N4.world, V = N4.view;
    const wind = W.wind;
    for (const c of scene.clouds) {
      if (!c.held) {
        c.x += (c.vx * (1 + wind * 6)) * dt * (W.windDir || 1);
        const span = V.x1 - V.x0 + 700;
        if (c.x > V.x1 + 350) c.x -= span;
        if (c.x < V.x0 - 350) c.x += span;
      }
      // 呼ばれた雨雲は家の上に来て雨を降らせる
      if (c.nearT > 0) {
        c.nearT -= dt;
        c.near = N4.damp(c.near, 1, 3, dt);
        if (!c.held) {
          c.x = N4.damp(c.x, c.nearX, 1.5, dt);
        }
      } else {
        c.near = N4.damp(c.near, 0, 1.2, dt);
      }
      c.rain = c.near > 0.6 ? 1 : 0;
      c.ew = N4.lerp(c.w * c.scale, M.min(c.w * c.scale * 1.3, 340), c.near);
      if (c.puff) c.scale = N4.damp(c.scale, 1, 1.5, dt);
      c.dark = N4.damp(c.dark, c.rain ? 0.5 : W.rain * 0.6, 2, dt);
    }
    scene.sunSpin += dt * (0.03 + scene.sunPulse * 2);
    scene.sunPulse = N4.damp(scene.sunPulse, 0, 1.5, dt);
    const growT = 0.8 + 0.2 * W.bloom;
    for (const t of scene.trees) {
      t.rot += t.vrot * dt;
      t.vrot = N4.damp(t.vrot, 0.05, 0.6, dt);
      if (!t.held) {
        t.bendV += (-t.bend * 60 - t.bendV * 4) * dt;
        t.bendV += M.sin(N4.time * 1.3 + t.x) * wind * 6 * dt;
        t.bend += t.bendV * dt;
      }
      t.grow = N4.damp(t.grow, M.max(t.grow, growT), 0.5, dt);
    }
    // 花の成長
    for (let i = scene.sprouts.length - 1; i >= 0; i--) {
      const s = scene.sprouts[i];
      s.t += dt * 0.9;
      if (s.t >= 1.6) {
        drawFlowerAt(scene.stampCtx(), s, 1);
        scene.sprouts.splice(i, 1);
      }
    }
  };

  // ---------- 描画 ----------
  scene.sunPos = function () {
    return N4.world.sun;
  };
  scene.drawSkyDyn = function (x) {
    const W = N4.world;
    const V = N4.view;
    // 夕焼け・朝焼けの空
    const warm = M.max(W.sunset, W.dawn * 0.8);
    if (warm > 0.02) {
      const g = x.createLinearGradient(0, V.y0, 0, 620);
      g.addColorStop(0, `rgba(238,150,170,${0.55 * warm})`);
      g.addColorStop(0.55, `rgba(255,190,150,${0.6 * warm})`);
      g.addColorStop(1, `rgba(255,222,160,${0.7 * warm})`);
      x.fillStyle = g;
      x.fillRect(V.x0, V.y0, V.x1 - V.x0, 640 - V.y0);
    }
    if (W.night > 0.02) {
      const g = x.createLinearGradient(0, V.y0, 0, 620);
      g.addColorStop(0, `rgba(20,30,90,${0.55 * W.night})`);
      g.addColorStop(1, `rgba(70,80,150,${0.3 * W.night})`);
      x.fillStyle = g;
      x.fillRect(V.x0, V.y0, V.x1 - V.x0, 640 - V.y0);
    }
    // 虹
    if (W.rainbow > 0.01) {
      x.save();
      x.globalAlpha = W.rainbow * 0.75;
      const cols = ['#f6a5b5', '#f8c99a', '#f6e7a0', '#b9e0a8', '#a8d3ec', '#c2b2e6'];
      for (let i = 0; i < cols.length; i++) {
        x.strokeStyle = cols[i];
        x.lineWidth = 22;
        x.beginPath();
        x.arc(820, 760, 640 - i * 21, M.PI * 1.06, M.PI * 1.94);
        x.stroke();
      }
      x.restore();
    }
    // 太陽
    const s = W.sun;
    if (s.vis > 0.01) {
      const sp = scene.sun;
      const k = 1 + scene.sunPulse * 0.18 + W.heat * 0.08 + M.sin(N4.time * 2) * 0.01;
      x.save();
      x.translate(s.x, s.y);
      x.rotate(scene.sunSpin);
      x.globalAlpha = s.vis;
      x.drawImage(sp, -sp.R * k, -sp.R * k, sp.R * 2 * k, sp.R * 2 * k);
      x.restore();
      // 顔（にっこり）
      x.save();
      x.translate(s.x, s.y);
      x.globalAlpha = s.vis * 0.75;
      x.strokeStyle = '#d9a64a';
      x.lineWidth = 3;
      x.lineCap = 'round';
      const happy = scene.sunPulse > 0.2 || W.heat > 0.5;
      x.beginPath();
      if (happy) {
        x.arc(-22, -8, 8, M.PI + 0.3, -0.3);
        x.moveTo(30, -8);
        x.arc(22, -8, 8, M.PI + 0.3, -0.3);
      } else {
        x.arc(-22, -10, 7, 0.3, M.PI - 0.3);
        x.moveTo(29, -10);
        x.arc(22, -10, 7, 0.3, M.PI - 0.3);
      }
      x.moveTo(-14, 14);
      x.quadraticCurveTo(0, 28, 14, 14);
      x.stroke();
      x.fillStyle = 'rgba(245,150,130,0.45)';
      x.beginPath();
      x.arc(-38, 10, 9, 0, TAU);
      x.arc(38, 10, 9, 0, TAU);
      x.fill();
      x.restore();
    }
    // 雲（遠く）
    for (const c of scene.clouds) {
      if (c.near > 0.3) continue;
      drawCloud(x, c, 1);
    }
  };
  function drawCloud(x, c, k) {
    const sp = c.spr;
    const sc = N4.lerp(c.scale, M.min(c.scale * 1.3, 340 / c.w), c.near) * k;
    const y = N4.lerp(c.y, c.nearY || 330, c.near);
    x.save();
    x.translate(c.x, y);
    x.scale(sc, sc);
    x.drawImage(sp, -sp.lw / 2, -sp.lh / 2, sp.lw, sp.lh);
    if (c.dark > 0.02) {
      x.globalAlpha = M.min(1, c.dark * 0.7);
      x.drawImage(scene.darkCloud(c), -sp.lw / 2, -sp.lh / 2, sp.lw, sp.lh);
    }
    x.restore();
  }
  // 雲の暗い版（キャッシュ）
  scene.darkCloud = function (c) {
    if (c.darkSpr) return c.darkSpr;
    const s = c.spr;
    const d = N4.canvas(s.width, s.height), x = d.getContext('2d');
    x.drawImage(s, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(150,165,190,0.8)';
    x.fillRect(0, 0, d.width, d.height);
    c.darkSpr = d;
    return d;
  };
  // 空をタップ：小さなわた雲
  scene.addPuff = function (x, y) {
    const puffs = scene.clouds.filter((c) => c.puff);
    if (puffs.length >= 5) {
      const i = scene.clouds.indexOf(puffs[0]);
      scene.clouds.splice(i, 1);
    }
    const w = 90 + M.random() * 60;
    const c = { x, y: N4.clamp(y, 40, 300), w, h: w * 0.45, spr: cloudSprite(w, w * 0.45, (M.random() * 1e5) | 0), vx: 4 + M.random() * 4, rain: 0, near: 0, nearT: 0, dark: 0, held: false, scale: 0.2, puff: true };
    scene.clouds.push(c);
  };
  scene.drawNearClouds = function (x) {
    for (const c of scene.clouds) if (c.near > 0.3) drawCloud(x, c, 1);
  };

  scene.drawTrees = function (x) {
    for (const t of scene.trees) {
      const g = t.grow;
      const r = t.r * g;
      x.save();
      x.translate(t.x, t.base);
      x.rotate(t.bend * 0.6);
      const hy = (t.y - t.base) * (0.85 + g * 0.15);
      // 棒
      const sw = M.max(9, r * 0.17);
      x.fillStyle = '#7e5c42';
      x.fillRect(-sw / 2 + 2, hy, sw, -hy + 4);
      x.fillStyle = '#9a7556';
      x.fillRect(-sw / 2, hy, sw * 0.7, -hy + 4);
      x.fillStyle = 'rgba(255,240,220,0.25)';
      x.fillRect(-sw / 2 + 1, hy, 2, -hy);
      x.translate(0, hy);
      x.rotate(t.bend * 0.5 + t.rot);
      const sp = t.spr;
      const k = g * (1 + (t.squash || 0) * 0.08);
      x.drawImage(sp, -sp.R * k, -sp.R * k, sp.R * 2 * k, sp.R * 2 * k);
      x.restore();
      // 根元の草
      x.fillStyle = '#76aa5f';
      x.save();
      x.translate(t.x, t.base + 6);
      const rr = N4.srand(t.note * 13);
      tuftPath(x, 0, 0, 70 * g, 40 * g, 6, rr);
      x.fill();
      x.restore();
    }
  };

  scene.drawDecal = function (x) {
    const V = N4.view;
    x.drawImage(scene.decal, scene.decalX0, scene.decalY0, scene.decal.width / scene.decalDS, scene.decal.height / scene.decalDS);
  };

  scene.drawSprouts = function (x) {
    for (const s of scene.sprouts) {
      const k = N4.sstep(0, 1, s.t) * (1 + M.sin(M.min(1, s.t) * M.PI) * 0.25);
      if (k <= 0.01) continue;
      x.save();
      x.translate(s.x, s.y);
      x.rotate(M.sin(N4.time * 2 + s.sway) * 0.05);
      x.translate(-s.x, -s.y);
      drawFlowerAt(x, s, k);
      x.restore();
    }
  };

  scene.drawForeground = function (x) {
    const wind = N4.world.wind;
    for (const g of scene.fgGrass) {
      const sp = g.spr;
      const sway = M.sin(N4.time * 1.1 + g.ph) * (0.03 + wind * 0.12);
      x.save();
      x.translate(g.x, g.y);
      x.transform(1, 0, sway, 1, 0, 0);
      x.drawImage(sp, -sp.lw / 2, -sp.lh, sp.lw, sp.lh);
      x.restore();
    }
  };

  // 夜の光るもの（星・月）
  scene.drawNightSky = function (x, night) {
    if (night < 0.02) return;
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (const s of scene.stars) {
      const a = night * (0.55 + 0.45 * M.sin(N4.time * s.sp + s.ph));
      x.globalAlpha = a * 0.9;
      x.fillStyle = '#fff6c8';
      x.save();
      x.translate(s.x, s.y);
      x.beginPath();
      N4.art.starPath(x, s.r, s.r * 0.45, 5);
      x.fill();
      x.restore();
    }
    x.restore();
    const m = N4.world.moon;
    if (m.vis > 0.01) {
      x.save();
      x.globalAlpha = m.vis;
      const sp = scene.moon;
      x.translate(m.x, m.y);
      x.rotate(-0.3);
      x.drawImage(sp, -sp.R, -sp.R, sp.R * 2, sp.R * 2);
      x.restore();
    }
  };

  // ---------- 当たり判定と操作 ----------
  scene.hitSky = function (px, py) {
    const W = N4.world;
    // 太陽・月
    const s = W.sun;
    if (s.vis > 0.3 && N4.dist(px, py, s.x, s.y) < 110) return sunHandler;
    const m = W.moon;
    if (m.vis > 0.3 && N4.dist(px, py, m.x, m.y) < 80) return sunHandler;
    // 雲（近い雨雲を優先）
    const cl = scene.clouds.slice().sort((a, b) => b.near - a.near);
    for (const c of cl) {
      const sc = N4.lerp(c.scale, M.min(c.scale * 1.3, 340 / c.w), c.near);
      const cy = N4.lerp(c.y, c.nearY || 330, c.near);
      const dx = (px - c.x) / ((c.w / 2) * sc), dy = (py - cy) / ((c.h / 2) * sc + 10);
      if (dx * dx + dy * dy < 1.1) return cloudHandler(c);
    }
    return null;
  };
  scene.hitTree = function (px, py) {
    for (const t of scene.trees) {
      const hy = t.base + (t.y - t.base) * (0.85 + t.grow * 0.15);
      const hx = t.x + M.sin(t.bend * 0.6) * (t.base - hy);
      if (N4.dist(px, py, hx, hy) < t.r * t.grow * 1.05) return treeHandler(t);
    }
    return null;
  };

  const sunHandler = {
    kind: 'sun',
    tap(px, py) {
      scene.sunPulse = 1;
      N4.world.sunBoost();
      N4.audio.arpeggio(px);
      N4.fx.sparkles(px, py, 8, '#fff2a0');
      N4.bus.emit('sun', { x: px, y: py });
    },
    dragStart() { N4.world.scrubbing = true; },
    dragMove(px, py) { N4.world.scrubTo(px, py); },
    dragEnd() { N4.world.scrubbing = false; },
  };
  function cloudHandler(c) {
    return {
      kind: 'cloud',
      tap(px, py) {
        c.nearT = 7;
        c.nearX = N4.clamp(px < 300 || px > 1400 ? 900 : px, 400, 1400);
        c.nearY = 250;
        c.squash = 1;
        N4.audio.poof(px);
        N4.audio.whoosh(px);
        N4.bus.emit('cloudcall', { cloud: c });
      },
      dragStart(px, py) { c.held = true; c.grabDX = c.x - px; },
      dragMove(px, py) {
        c.x = px + c.grabDX;
        if (py > 250) {
          c.nearT = M.max(c.nearT, 1.5);
          c.nearX = c.x;
          c.nearY = N4.clamp(py - 40, 250, 420);
        } else {
          c.y = N4.clamp(py, 40, 260);
        }
      },
      dragEnd() { c.held = false; if (c.nearT > 0) c.nearT = M.max(c.nearT, 4); },
    };
  }
  function treeHandler(t) {
    return {
      kind: 'tree',
      tap(px, py) {
        t.vrot += 6;
        t.bendV += (px < t.x ? 1 : -1) * 1.2;
        t.licks++;
        N4.audio.chime(px, t.note, 1);
        N4.fx.sparkles(px, py, 4, '#ffffff');
        // キャンディのかけらが草に落ちる（残る）
        const sx = t.x + (M.random() - 0.5) * 60, sy = t.base + 10 + M.random() * 30;
        const x = scene.stampCtx();
        x.fillStyle = N4.css(t.c1, 0.85);
        for (let i = 0; i < 4; i++) {
          x.beginPath();
          x.arc(sx + (M.random() - 0.5) * 30, sy + (M.random() - 0.5) * 10, 1.5 + M.random() * 2, 0, TAU);
          x.fill();
        }
        if (t.licks % 3 === 0) scene.sprout(t.x + (M.random() - 0.5) * 120, t.base + 20 + M.random() * 60);
        N4.bus.emit('tree', { tree: t, x: px, y: py });
      },
      dragStart() { t.held = true; },
      dragMove(px, py) {
        const hy = t.base + (t.y - t.base) * (0.85 + t.grow * 0.15);
        t.bend = N4.clamp((px - t.x) / (t.base - hy) / 0.6, -0.7, 0.7);
      },
      dragEnd(px) {
        t.held = false;
        t.bendV = -t.bend * 4;
        t.vrot += 3;
        N4.audio.boing(px, 0.8);
        N4.audio.chime(px, t.note + 1, 0.7);
      },
    };
  }
})();
