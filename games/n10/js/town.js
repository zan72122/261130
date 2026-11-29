/* シャボン玉ライド — the miniature town at golden hour */
(function () {
  'use strict';
  const G = window.G, U = G.U;
  const T = (G.town = {});

  T.scaleAt = (y) => {
    if (y <= 795) return 0.22 * Math.max(0.3, 1 - (795 - y) / 120);
    return 0.22 + 2.0 * Math.pow(Math.min(1.3, (y - 795) / 205), 1.4);
  };

  const WALLS = [[238, 216, 192], [230, 203, 182], [242, 225, 204], [226, 200, 186], [236, 212, 198], [232, 214, 186]];
  const ROOFS = [[150, 116, 110], [134, 108, 114], [158, 124, 112], [124, 104, 116], [164, 130, 116], [142, 118, 124], [118, 104, 112]];

  T.build = function (seed) {
    const W = G.W, H = G.H;
    const rng = U.mulberry(seed || 20261130);
    const y0 = 640; T.y0 = y0;
    const sc = Math.min(G.rs, 2.0); T.sc = sc;
    T.houses = []; T.trees = []; T.fg = []; T.chimneys = [];
    T.flowers = []; T.plants = []; T.puddles = []; T.lamps = []; T.foams = []; T.carpets = []; T.lilies = []; T.marks = []; T.garlands = [];
    T.fireTrees = [];
    const vpX = W * 0.5;

    /* ---------- far layer at half resolution (soft, tilt-shift) ---------- */
    const fsc = sc * 0.5;
    const far = G.makeCanvas(W * fsc, (H - y0) * fsc);
    const f = far.getContext('2d');
    f.setTransform(fsc, 0, 0, fsc, 0, -y0 * fsc);
    // base land gradient
    let g = f.createLinearGradient(0, 690, 0, H);
    g.addColorStop(0, 'rgb(184,156,112)');
    g.addColorStop(0.08, 'rgb(162,146,98)');
    g.addColorStop(0.3, 'rgb(126,124,80)');
    g.addColorStop(0.6, 'rgb(98,104,64)');
    g.addColorStop(1, 'rgb(66,74,48)');
    f.fillStyle = g; f.fillRect(0, 690, W, H - 690);
    // far ridges
    const ridge = (base, amp, fr, off, colTop, colBot, bump) => {
      f.beginPath(); f.moveTo(-5, H);
      for (let x = -5; x <= W + 5; x += 4) {
        let y = base - amp * U.noise1(x * fr + off) - amp * 0.4 * U.noise1(x * fr * 3.1 + off * 2);
        if (bump) y -= bump.h * Math.exp(-Math.pow((x - bump.x) / bump.w, 2));
        f.lineTo(x, y);
      }
      f.lineTo(W + 5, H); f.closePath();
      const gg = f.createLinearGradient(0, base - amp * 2 - (bump ? bump.h : 0), 0, base + 30);
      gg.addColorStop(0, colTop); gg.addColorStop(1, colBot);
      f.fillStyle = gg; f.fill();
    };
    ridge(694, 12, 0.006, 3, 'rgb(148,128,150)', 'rgb(172,146,146)', { x: W * 0.93, w: W * 0.07, h: 18 });
    ridge(700, 8, 0.009, 9, 'rgb(136,122,128)', 'rgb(156,140,118)', { x: W * 0.06, w: W * 0.12, h: 10 });
    ridge(706, 6, 0.012, 17, 'rgb(146,140,110)', 'rgb(150,146,106)');
    // horizon haze line
    g = f.createLinearGradient(0, 686, 0, 716);
    g.addColorStop(0, 'rgba(255,214,170,0)'); g.addColorStop(0.5, 'rgba(255,214,170,0.25)'); g.addColorStop(1, 'rgba(255,214,170,0)');
    f.fillStyle = g; f.fillRect(0, 686, W, 30);
    // rolling hills
    const hills = [
      [728, 10, 0.004, 1.2], [748, 12, 0.0035, 5.1], [772, 14, 0.003, 8.7], [800, 16, 0.0028, 12.3], [835, 18, 0.0025, 3.3],
    ];
    hills.forEach((hh, i) => {
      const [base, amp, fr, off] = hh;
      f.beginPath(); f.moveTo(-5, H);
      const pts = [];
      for (let x = -5; x <= W + 5; x += 5) {
        const y = base - amp * Math.sin(x * fr * 6.28 + off) - amp * 0.6 * U.noise1(x * fr * 4 + off);
        pts.push([x, y]); f.lineTo(x, y);
      }
      f.lineTo(W + 5, H); f.closePath();
      const t = i / hills.length;
      const gg = f.createLinearGradient(0, base - amp * 1.6, 0, base + 60);
      gg.addColorStop(0, U.rgb(U.mixc([186, 160, 108], [150, 140, 86], t)));
      gg.addColorStop(0.35, U.rgb(U.mixc([152, 140, 92], [118, 120, 74], t)));
      gg.addColorStop(1, U.rgb(U.mixc([124, 120, 80], [94, 100, 62], t)));
      f.fillStyle = gg; f.fill();
      // soft sunlit crest on each hill (light from the left)
      const crest = f.createLinearGradient(0, base - amp * 1.6, 0, base + 14);
      crest.addColorStop(0, 'rgba(255,212,150,' + (0.16 * (1 - t * 0.6)).toFixed(3) + ')');
      crest.addColorStop(1, 'rgba(255,212,150,0)');
      f.save(); f.clip(); f.fillStyle = crest; f.fillRect(0, base - amp * 2, W * 0.75, amp * 2 + 16); f.restore();
    });
    // patchwork fields
    const FIELD = [[166, 150, 104], [138, 136, 92], [176, 156, 110], [126, 128, 86], [184, 164, 118], [150, 146, 100]];
    for (let i = 0; i < 70; i++) {
      const y = U.lerp(712, 860, Math.pow(rng(), 1.2));
      const s = T.scaleAt(Math.max(y, 760)) * 0.9 + 0.25;
      const x = rng() * W;
      const w = (40 + rng() * 70) * s * 1.6, h = (6 + rng() * 10) * s;
      const sk = -(x - vpX) / W * 0.6 * h * 2;
      f.beginPath();
      f.moveTo(x - w / 2, y); f.lineTo(x + w / 2, y); f.lineTo(x + w / 2 + sk, y - h); f.lineTo(x - w / 2 + sk, y - h); f.closePath();
      f.fillStyle = U.rgb(U.pick(FIELD), 0.3 + rng() * 0.3); f.fill();
      if (rng() < 0.5) {
        f.strokeStyle = 'rgba(90,100,60,0.18)'; f.lineWidth = 0.8;
        for (let r = 1; r < 5; r++) { const yy = y - h * r / 5; f.beginPath(); f.moveTo(x - w / 2 + sk * r / 5, yy); f.lineTo(x + w / 2 + sk * r / 5, yy); f.stroke(); }
      }
    }
    // forests / tree lines
    const forest = (x0, x1, yfn, dens, rmin, rmax) => {
      for (let x = x0; x < x1; x += 2.2 / dens) {
        const y = yfn(x) + (rng() - 0.5) * 6;
        const r = rmin + rng() * (rmax - rmin);
        f.fillStyle = 'rgb(50,60,42)'; f.beginPath(); f.arc(x, y, r, 0, 6.283); f.fill();
        f.fillStyle = 'rgba(118,118,74,0.8)'; f.beginPath(); f.arc(x - r * 0.3, y - r * 0.35, r * 0.55, 0, 6.283); f.fill();
      }
    };
    forest(0, W * 0.34, (x) => 712 + x * 0.04 + 6 * Math.sin(x * 0.02), 1.4, 2.2, 4.2);
    forest(W * 0.66, W, (x) => 726 - (x - W * 0.66) * 0.02 + 5 * Math.sin(x * 0.03), 1.2, 2.2, 4.4);
    forest(W * 0.02, W * 0.2, (x) => 742 + 8 * Math.sin(x * 0.05), 0.9, 2.5, 4.6);
    forest(W * 0.8, W * 0.98, (x) => 752 + 6 * Math.sin(x * 0.04), 0.9, 2.5, 4.8);
    for (let i = 0; i < 60; i++) {
      const x = rng() * W, y = U.lerp(716, 800, rng()), r = 1.8 + T.scaleAt(y) * 6 * rng();
      f.fillStyle = 'rgb(56,66,44)'; f.beginPath(); f.arc(x, y, r, 0, 6.283); f.fill();
      f.fillStyle = 'rgba(130,128,80,0.75)'; f.beginPath(); f.arc(x - r * 0.3, y - r * 0.35, r * 0.5, 0, 6.283); f.fill();
    }
    // roads
    const road = (pts, w0, w1, col) => {
      for (let pass = 0; pass < 2; pass++) {
        f.beginPath(); f.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
          f.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
        }
        f.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        f.lineCap = 'round'; f.lineJoin = 'round';
        f.lineWidth = pass ? (w0 + w1) / 2 : (w0 + w1) / 2 + 2;
        f.strokeStyle = pass ? col : 'rgba(90,86,80,0.35)';
        f.stroke();
      }
    };
    road([[-10, 744], [W * 0.3, 752], [W * 0.62, 748], [W + 10, 736]], 2.5, 2.5, 'rgb(186,170,160)');
    road([[-10, 858], [W * 0.22, 830], [W * 0.52, 808], [W * 0.8, 800], [W + 10, 790]], 7, 5, 'rgb(184,168,162)');
    f.setTransform(1, 0, 0, 1, 0, 0);

    /* ---------- main canvas ---------- */
    const cv = G.makeCanvas(W * sc, (H - y0) * sc);
    const c = cv.getContext('2d');
    c.drawImage(far, 0, 0, cv.width, cv.height);
    c.setTransform(sc, 0, 0, sc, 0, -y0 * sc);
    T.ctx = c;

    // town ground: soft paving + lawns
    const groundBlob = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.283); c.fill(); };
    for (let i = 0; i < 40; i++) {
      const y = U.lerp(805, 1000, rng()), s = T.scaleAt(y);
      const x = U.lerp(W * 0.18, W * 1.02, rng());
      groundBlob(x, y, 40 * s + 10, 10 * s + 3, U.rgb(U.pick([[176, 164, 150], [160, 156, 124], [150, 152, 104], [184, 170, 160]]), 0.35));
    }
    // plaza & fountain
    const fx = W * 0.5, fy = 948;
    groundBlob(fx, fy + 4, 150, 46, 'rgba(190,176,170,0.85)');
    groundBlob(fx, fy + 4, 150, 46, 'rgba(255,220,180,0.10)');
    c.strokeStyle = 'rgba(150,136,136,0.35)'; c.lineWidth = 0.8;
    for (let r = 1; r <= 4; r++) { c.beginPath(); c.ellipse(fx, fy + 4, 34 + r * 26, 12 + r * 8, 0, 0, 6.283); c.stroke(); }
    // road into the plaza from the bottom
    c.fillStyle = 'rgba(184,170,164,0.9)';
    c.beginPath(); c.moveTo(fx - 90, H + 5); c.quadraticCurveTo(fx - 40, 985, fx - 30, 965); c.lineTo(fx + 30, 965); c.quadraticCurveTo(fx + 40, 985, fx + 90, H + 5); c.closePath(); c.fill();
    T.fountain = { x: fx, y: fy - 22, baseY: fy, rx: 36, ry: 12 };

    /* ---------- layout houses & trees ---------- */
    const items = [];
    const townDens = (x, y) => {
      const nx = (x - W * 0.56) / (W * 0.56), ny = (y - 905) / 150;
      let d = 1 - U.smooth(0.55, 1.05, Math.hypot(nx, ny));
      if (x < W * 0.16 && y > 870) d *= 0.12;
      if (y < 815) d *= 0.75;
      return d;
    };
    const inPlaza = (x, y) => Math.pow((x - fx) / 165, 2) + Math.pow((y - fy) / 56, 2) < 1;
    let y = 800;
    while (y < 1045) {
      const s = T.scaleAt(y);
      let x = -20 + rng() * 30 * s;
      while (x < W + 30) {
        const hw = 44 * s;
        const jy = y + (rng() - 0.5) * 6 * s;
        const d = townDens(x, jy);
        const front = Math.abs(x - fx) < 120 + hw * 0.7 && jy > fy - 70;
        if (inPlaza(x, jy) || front) {
          if (rng() < 0.25) items.push({ type: 'tree', x, y: jy, s: s * (0.8 + rng() * 0.4) });
        } else if (rng() < d * 0.78) {
          items.push({ type: 'house', x, y: jy, s: s * (0.85 + rng() * 0.3) });
          if (rng() < 0.55) items.push({ type: 'tree', x: x + hw * (0.6 + rng() * 0.3) * (rng() < 0.5 ? -1 : 1), y: jy + 4 * s, s: s * (0.7 + rng() * 0.5) });
        } else if (rng() < 0.55 + d * 0.4) {
          items.push({ type: 'tree', x, y: jy, s: s * (0.7 + rng() * 0.6) });
        }
        x += hw * (1.2 + rng() * 1.0);
      }
      y += 8.5 * s + 4;
    }
    // churches
    items.push({ type: 'church', x: W * 0.385, y: 912, s: T.scaleAt(912) * 1.05 });
    items.push({ type: 'church', x: W * 0.765, y: 842, s: T.scaleAt(842) * 1.15 });
    // remove houses overlapping church footprint
    U.removeIf(items, (it) => it.type !== 'church' && (Math.abs(it.x - W * 0.385) < 60 && Math.abs(it.y - 912) < 20 || Math.abs(it.x - W * 0.765) < 32 && Math.abs(it.y - 842) < 10));
    items.sort((a, b) => a.y - b.y);

    for (const it of items) {
      if (it.type === 'tree') drawTree(c, it.x, it.y, it.s, rng);
      else if (it.type === 'house') drawHouse(c, makeHouse(it.x, it.y, it.s, rng, vpX, W), rng);
      else drawChurch(c, it.x, it.y, it.s, rng, vpX, W);
      if (Math.abs(it.y - fy) < 6 && !T._fountainDrawn) { /* noop */ }
      if (!T._fountainDrawn && it.y > fy) { drawFountain(c, fx, fy); T._fountainDrawn = true; }
    }
    if (!T._fountainDrawn) drawFountain(c, fx, fy);
    T._fountainDrawn = false;

    /* ---------- foreground bokeh trees (low-res, upscaled) ---------- */
    const bsc = sc * 0.22;
    const fg = G.makeCanvas(W * bsc, (H - y0) * bsc);
    const b = fg.getContext('2d');
    b.setTransform(bsc, 0, 0, bsc, 0, -y0 * bsc);
    const bokehTree = (x, y, r, dark) => {
      const cols = dark ? ['rgb(40,48,34)', 'rgb(62,72,46)', 'rgba(150,140,90,0.8)'] : ['rgb(56,66,44)', 'rgb(84,94,58)', 'rgba(170,156,100,0.85)'];
      b.fillStyle = cols[0]; b.beginPath(); b.arc(x, y, r, 0, 6.283); b.fill();
      b.fillStyle = cols[1]; b.beginPath(); b.arc(x - r * 0.15, y - r * 0.15, r * 0.8, 0, 6.283); b.fill();
      b.fillStyle = cols[2]; b.beginPath(); b.arc(x - r * 0.42, y - r * 0.45, r * 0.38, 0, 6.283); b.fill();
    };
    bokehTree(-20, 1000, 70, true); bokehTree(40, 965, 46, false); bokehTree(W * 0.08, 1010, 58, true);
    bokehTree(W * 0.2, 1040, 50, true); bokehTree(W * 0.98, 1010, 66, true); bokehTree(W * 0.9, 1035, 44, true);
    bokehTree(W * 0.33, 1045, 36, true); bokehTree(W * 0.68, 1050, 40, true);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(fg, 0, 0, cv.width, cv.height);
    T.fgTrees = [{ x: -20, y: 1000, r: 70 }, { x: 40, y: 965, r: 46 }, { x: W * 0.08, y: 1010, r: 58 }];

    // bottom vignette for depth
    c.setTransform(sc, 0, 0, sc, 0, -y0 * sc);
    g = c.createLinearGradient(0, 930, 0, H);
    g.addColorStop(0, 'rgba(30,24,40,0)'); g.addColorStop(1, 'rgba(30,24,40,0.36)');
    c.fillStyle = g; c.fillRect(0, 930, W, H - 930);
    g = c.createLinearGradient(0, 690, 0, 760);
    g.addColorStop(0, 'rgba(255,200,140,0.3)'); g.addColorStop(1, 'rgba(255,200,140,0)');
    c.fillStyle = g; c.fillRect(0, 690, W, 70);

    if (T.tex) G.gl.deleteTexture(T.tex);
    T.canvas = cv;
    T.tex = G.texFromSource(cv, {});

    // pick resident houses (foreground)
    const occluded = (h) => T.houses.some((o) => o !== h && o.y > h.y + 2 && o.top && h.door.x > o.minX - 6 && h.door.x < o.maxX + 6 && h.door.y - h.door.h - 30 > o.minY);
    const cands = T.houses.filter((h) => h.y > 872 && h.y < 992 && h.x > W * 0.06 && h.x < W * 0.95 && !h.church && !occluded(h));
    cands.sort((a, b2) => b2.s - a.s);
    for (const h of cands) {
      if (T.fg.length >= 7) break;
      if (T.fg.every((o) => Math.abs(o.x - h.x) > W * 0.09)) { h.fg = true; T.fg.push(h); }
    }
    T.fg.sort((a, b2) => a.x - b2.x);
    // initial roof cushions on two foreground houses
    const pil = T.fg.slice().sort(() => rng() - 0.5).slice(0, 2);
    pil.forEach((h) => { h.pillow = 1; });
    T.windows = [];
    for (const h of T.houses) for (const w of h.windows) { w.house = h; T.windows.push(w); }
    T.trees.sort((a, b2) => a.y - b2.y);
  };

  /* ---------- house geometry ---------- */
  function makeHouse(x, y, s, rng, vpX, W) {
    const ridge = rng() < 0.55 ? 'x' : 'z';
    const h = {
      x, y, s, ridge,
      w: (38 + rng() * 14) * s, dz: (26 + rng() * 10) * s, hw: (22 + rng() * 9) * s, hr: (14 + rng() * 8) * s,
      o: 2.5 * s, kx: -(x - vpX) / W * 0.6, kz: 0.42,
      wall: U.pick(WALLS), roof: U.pick(ROOFS),
      windows: [], id: T.houses.length,
      pillow: 0, flowerBox: 0, roofGarden: 0, petals: 0, wetT: 0, fairy: 0, chimneyTint: null,
      knocks: 0, resident: null,
    };
    h.side = h.kx >= 0 ? 1 : -1;
    T.houses.push(h);
    return h;
  }
  const P = (h, X, Y, Z) => [h.x + X + Z * h.kx, h.y - Y - Z * h.kz];
  T.P = P;
  function poly(c, pts, fill) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  const shade = (col, m, add) => [col[0] * m + (add ? add[0] : 0), col[1] * m + (add ? add[1] : 0), col[2] * m + (add ? add[2] : 0)];

  function drawHouse(c, h, rng) {
    const { w, dz, hw, hr, o, s } = h;
    const X = h.side * w / 2;
    // soft ground shadow
    c.fillStyle = 'rgba(40,34,44,0.20)';
    c.beginPath(); c.ellipse(h.x + w * 0.08 + dz * h.kx * 0.5, h.y + 1, w * 0.62, 3.2 * s + 1, 0, 0, 6.283); c.fill();
    const sideLit = h.side < 0;
    const wallF = U.rgb(shade(h.wall, 0.95));
    const wallS = U.rgb(sideLit ? shade(h.wall, 1.02, [12, 6, -4]) : shade(h.wall, 0.70, [4, 2, 14]));
    // side wall
    poly(c, [P(h, X, 0, 0), P(h, X, 0, dz), P(h, X, hw, dz), P(h, X, hw, 0)], wallS);
    if (h.ridge === 'x') poly(c, [P(h, X, hw, 0), P(h, X, hw, dz), P(h, X, hw + hr, dz / 2)], wallS);
    // front wall
    poly(c, [P(h, -w / 2, 0, 0), P(h, w / 2, 0, 0), P(h, w / 2, hw, 0), P(h, -w / 2, hw, 0)], wallF);
    if (h.ridge === 'z') poly(c, [P(h, -w / 2, hw, 0), P(h, w / 2, hw, 0), P(h, 0, hw + hr, 0)], wallF);
    // side window
    if (s > 0.5) {
      const sw = Math.min(dz * 0.22, 6 * s), sh = 6.5 * s;
      const a = P(h, X, hw * 0.45 + sh / 2, dz * 0.5 - sw / 2), b = P(h, X, hw * 0.45 + sh / 2, dz * 0.5 + sw / 2);
      const cc = P(h, X, hw * 0.45 - sh / 2, dz * 0.5 + sw / 2), d = P(h, X, hw * 0.45 - sh / 2, dz * 0.5 - sw / 2);
      poly(c, [a, b, cc, d], 'rgb(84,74,92)');
    }
    // roof
    const roofLit = U.rgb(shade(h.roof, 1.12, [14, 8, 0]));
    const roofMid = U.rgb(shade(h.roof, 1.0));
    const roofDk = U.rgb(shade(h.roof, 0.78, [0, 0, 8]));
    let top;
    if (h.ridge === 'x') {
      poly(c, [P(h, -w / 2 - o, hw, dz + o), P(h, w / 2 + o, hw, dz + o), P(h, w / 2 + o, hw + hr, dz / 2), P(h, -w / 2 - o, hw + hr, dz / 2)], roofDk);
      poly(c, [P(h, -w / 2 - o, hw, -o), P(h, w / 2 + o, hw, -o), P(h, w / 2 + o, hw + hr, dz / 2), P(h, -w / 2 - o, hw + hr, dz / 2)], roofMid);
      // tiles hint
      c.strokeStyle = 'rgba(90,60,60,0.18)'; c.lineWidth = Math.max(0.4, 0.5 * s);
      const rows = s > 1.2 ? 7 : s > 0.6 ? 5 : 3;
      for (let i = 1; i < rows; i++) {
        const tt = i / rows;
        const a = P(h, -w / 2 - o, hw + hr * tt, -o + (dz / 2 + o) * tt), b = P(h, w / 2 + o, hw + hr * tt, -o + (dz / 2 + o) * tt);
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      }
      const r0 = P(h, -w / 2 - o, hw + hr, dz / 2), r1 = P(h, w / 2 + o, hw + hr, dz / 2);
      c.strokeStyle = U.rgb(shade(h.roof, 1.35, [20, 14, 6])); c.lineWidth = Math.max(0.6, 1.1 * s);
      c.beginPath(); c.moveTo(r0[0], r0[1]); c.lineTo(r1[0], r1[1]); c.stroke();
      top = [P(h, -w / 2 - o, hw, -o), r0, r1, P(h, w / 2 + o, hw, -o)];
    } else {
      poly(c, [P(h, -w / 2 - o, hw, -o), P(h, 0, hw + hr, -o), P(h, 0, hw + hr, dz + o), P(h, -w / 2 - o, hw, dz + o)], roofLit);
      poly(c, [P(h, w / 2 + o, hw, -o), P(h, 0, hw + hr, -o), P(h, 0, hw + hr, dz + o), P(h, w / 2 + o, hw, dz + o)], roofDk);
      if (s > 0.6) {
        c.strokeStyle = 'rgba(80,56,60,0.16)'; c.lineWidth = Math.max(0.4, 0.45 * s);
        const rows = s > 1.2 ? 7 : 4;
        for (let i = 1; i < rows; i++) {
          const zz = -o + (dz + 2 * o) * i / rows;
          const a = P(h, -w / 2 - o, hw, zz), b = P(h, 0, hw + hr, zz), d2 = P(h, w / 2 + o, hw, zz);
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d2[0], d2[1]); c.stroke();
        }
      }
      const r0 = P(h, 0, hw + hr, -o), r1 = P(h, 0, hw + hr, dz + o);
      c.strokeStyle = U.rgb(shade(h.roof, 1.35, [20, 14, 6])); c.lineWidth = Math.max(0.6, 1.1 * s);
      c.beginPath(); c.moveTo(r0[0], r0[1]); c.lineTo(r1[0], r1[1]); c.stroke();
      // eave highlight on the lit slope edge
      const e0 = P(h, -w / 2 - o, hw, -o);
      c.strokeStyle = 'rgba(255,220,170,0.35)'; c.lineWidth = Math.max(0.5, 0.8 * s);
      c.beginPath(); c.moveTo(e0[0], e0[1]); c.lineTo(r0[0], r0[1]); c.stroke();
      top = [e0, r0, r1, P(h, w / 2 + o, hw, dz + o)];
    }
    h.top = top;
    h.minY = Math.min(...top.map((p) => p[1]));
    h.minX = Math.min(h.x - w / 2 - o, ...top.map((p) => p[0]));
    h.maxX = Math.max(h.x + w / 2 + o, ...top.map((p) => p[0]), P(h, X, 0, dz)[0]);
    // eave shadow on front wall
    c.fillStyle = 'rgba(50,36,50,0.22)';
    c.fillRect(h.x - w / 2, h.y - hw, w, Math.max(1, 2.2 * s));
    // chimney
    if (rng() < 0.6) {
      const cxp = (rng() < 0.5 ? -1 : 1) * w * 0.26, cz = dz * 0.35;
      const cw = 4.5 * s, ch0 = hw + hr * 0.35, ch1 = hw + hr + 5 * s;
      const p0 = P(h, cxp - cw / 2, ch0, cz), p1 = P(h, cxp + cw / 2, ch0, cz), p2 = P(h, cxp + cw / 2, ch1, cz), p3 = P(h, cxp - cw / 2, ch1, cz);
      poly(c, [p0, p1, p2, p3], 'rgb(150,104,94)');
      const q1 = P(h, cxp + cw / 2, ch0, cz + cw), q2 = P(h, cxp + cw / 2, ch1, cz + cw);
      poly(c, [p1, q1, q2, p2], 'rgb(118,84,82)');
      poly(c, [p3, p2, q2, P(h, cxp - cw / 2, ch1, cz + cw)], 'rgb(90,70,70)');
      h.chimney = { x: (p2[0] + p3[0]) / 2, y: p2[1] - 1 };
      T.chimneys.push(h);
    }
    // windows & door
    const nw = w > 30 ? (rng() < 0.5 ? 3 : 2) : (rng() < 0.6 ? 2 : 1);
    const ww = Math.max(1.2, 5.6 * s), wh = Math.max(1.5, 7.2 * s);
    const doorSlot = (rng() * (nw + 1)) | 0;
    const slots = nw + 1;
    const wy = h.y - hw * 0.52;
    for (let i = 0; i < slots; i++) {
      const cx = h.x - w / 2 + w * (i + 0.5) / slots;
      if (i === doorSlot) {
        const dw = 6.4 * s, dh = Math.min(hw * 0.62, 12 * s);
        c.fillStyle = 'rgb(112,80,70)'; c.fillRect(cx - dw / 2, h.y - dh, dw, dh);
        c.fillStyle = 'rgba(255,220,180,0.25)'; c.fillRect(cx - dw / 2, h.y - dh, dw, Math.max(0.6, s * 0.8));
        h.door = { x: cx, y: h.y, w: dw, h: dh };
      } else {
        c.fillStyle = 'rgb(240,226,210)'; c.fillRect(cx - ww / 2 - 0.7 * s, wy - wh / 2 - 0.7 * s, ww + 1.4 * s, wh + 1.4 * s);
        c.fillStyle = 'rgb(76,68,86)'; c.fillRect(cx - ww / 2, wy - wh / 2, ww, wh);
        if (s > 0.7) { c.fillStyle = 'rgba(240,226,210,0.8)'; c.fillRect(cx - 0.4 * s, wy - wh / 2, 0.8 * s, wh); }
        h.windows.push({ x: cx, y: wy, w: ww, h: wh, lit: 0, target: 0, player: false, th: rng(), ph: rng() * 6.28 });
      }
    }
    if (h.ridge === 'z' && s > 0.5) {
      const ay = h.y - hw - hr * 0.38;
      c.fillStyle = 'rgb(76,68,86)'; c.beginPath(); c.arc(h.x, ay, 2.4 * s, 0, 6.283); c.fill();
      h.windows.push({ x: h.x, y: ay, w: 4.2 * s, h: 4.2 * s, lit: 0, target: 0, player: false, th: rng(), ph: rng() * 6.28, attic: true });
    }
    if (!h.door) h.door = { x: h.x, y: h.y, w: 6 * s, h: 10 * s };
    if (s > 0.5) {
      const wg = c.createLinearGradient(h.x - w / 2, h.y - hw, h.x + w / 2, h.y);
      wg.addColorStop(0, 'rgba(255,210,150,0.16)'); wg.addColorStop(1, 'rgba(90,70,110,0.12)');
      c.fillStyle = wg; c.fillRect(h.x - w / 2, h.y - hw, w, hw);
    }
    // warm rim on lit edges
    c.fillStyle = 'rgba(255,214,160,0.20)';
    c.fillRect(h.x - w / 2, h.y - hw, Math.max(0.8, 1.2 * s), hw);
  }

  function drawChurch(c, x, y, s, rng, vpX, W) {
    const h = makeHouse(x, y, s, rng, vpX, W);
    h.church = true; h.ridge = 'z';
    h.w = 40 * s; h.dz = 56 * s; h.hw = 30 * s; h.hr = 20 * s;
    h.wall = [242, 228, 212]; h.roof = [128, 102, 112];
    const tw = 15 * s;
    // nave behind
    h.x = x + 12 * s;
    drawHouse(c, h, U.mulberry(5));
    // tower
    const tx = x - 14 * s, ty = y + 2 * s;
    const th = 62 * s;
    const kx = h.kx;
    c.fillStyle = 'rgba(40,34,44,0.2)'; c.beginPath(); c.ellipse(tx + 4 * s, ty, tw, 3 * s, 0, 0, 6.283); c.fill();
    const side = kx >= 0 ? 1 : -1;
    const Pt = (X, Y, Z) => [tx + X + Z * kx, ty - Y - Z * 0.42];
    poly(c, [Pt(side * tw / 2, 0, 0), Pt(side * tw / 2, 0, tw), Pt(side * tw / 2, th, tw), Pt(side * tw / 2, th, 0)], side < 0 ? 'rgb(246,226,204)' : 'rgb(178,160,162)');
    poly(c, [Pt(-tw / 2, 0, 0), Pt(tw / 2, 0, 0), Pt(tw / 2, th, 0), Pt(-tw / 2, th, 0)], 'rgb(236,220,204)');
    // bell opening & clock-like round window
    c.fillStyle = 'rgb(84,74,92)';
    c.beginPath(); c.moveTo(tx - 3.5 * s, ty - th + 18 * s); c.lineTo(tx - 3.5 * s, ty - th + 9 * s); c.arc(tx, ty - th + 9 * s, 3.5 * s, Math.PI, 0); c.lineTo(tx + 3.5 * s, ty - th + 18 * s); c.closePath(); c.fill();
    c.fillStyle = 'rgb(248,236,214)'; c.beginPath(); c.arc(tx, ty - th + 30 * s, 3.6 * s, 0, 6.283); c.fill();
    c.strokeStyle = 'rgb(120,100,100)'; c.lineWidth = 0.6 * s; c.stroke();
    // spire
    const apex = Pt(0, th + 30 * s, tw / 2);
    poly(c, [Pt(-tw / 2 - 1.5 * s, th, -1.5 * s), Pt(tw / 2 + 1.5 * s, th, -1.5 * s), apex], 'rgb(118,96,108)');
    poly(c, [Pt(side * (tw / 2 + 1.5 * s), th, -1.5 * s), Pt(side * (tw / 2 + 1.5 * s), th, tw + 1.5 * s), apex], side < 0 ? 'rgb(150,118,118)' : 'rgb(92,78,94)');
    c.strokeStyle = 'rgba(255,220,180,0.4)'; c.lineWidth = 0.8 * s;
    const e = Pt(-tw / 2 - 1.5 * s, th, -1.5 * s);
    c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(apex[0], apex[1]); c.stroke();
    // big door
    c.fillStyle = 'rgb(104,74,66)';
    c.beginPath(); c.moveTo(tx - 4 * s, ty); c.lineTo(tx - 4 * s, ty - 8 * s); c.arc(tx, ty - 8 * s, 4 * s, Math.PI, 0); c.lineTo(tx + 4 * s, ty); c.closePath(); c.fill();
    h.spire = { x: apex[0], y: apex[1] };
    h.tower = { x: tx, y: ty, w: tw, h: th };
    h.windows.push({ x: tx, y: ty - th + 13 * s, w: 6 * s, h: 9 * s, lit: 0, target: 0, player: false, th: 0.05, ph: 0, bell: true });
    h.minY = Math.min(h.minY, apex[1]);
    h.minX = Math.min(h.minX, tx - tw / 2);
    if (!T.churches) T.churches = [];
    T.churches.push(h);
  }

  function drawTree(c, x, y, s, rng) {
    const r = 9.5 * s;
    c.fillStyle = 'rgba(40,36,40,0.22)';
    c.beginPath(); c.ellipse(x + r * 0.35, y + 1, r * 1.05, r * 0.28 + 0.5, 0, 0, 6.283); c.fill();
    c.fillStyle = 'rgb(84,66,56)'; c.fillRect(x - r * 0.1, y - r * 0.9, r * 0.2, r * 0.9);
    const cy = y - r * 1.45;
    const blobs = [[0, 0, 1], [-0.45, 0.15, 0.68], [0.45, 0.12, 0.7], [-0.15, -0.45, 0.65], [0.25, -0.4, 0.6]];
    const dark = [52 + rng() * 10, 64 + rng() * 10, 42], mid = [80 + rng() * 14, 94 + rng() * 12, 56], lit = [132 + rng() * 20, 130 + rng() * 14, 80];
    for (const b of blobs) { c.fillStyle = U.rgb(dark); c.beginPath(); c.arc(x + b[0] * r, cy + b[1] * r, r * b[2], 0, 6.283); c.fill(); }
    for (const b of blobs) { c.fillStyle = U.rgb(mid); c.beginPath(); c.arc(x + b[0] * r - r * 0.12 * b[2], cy + b[1] * r - r * 0.12 * b[2], r * b[2] * 0.74, 0, 6.283); c.fill(); }
    for (const b of blobs) { c.fillStyle = U.rgb(lit, 0.85); c.beginPath(); c.arc(x + b[0] * r - r * 0.32 * b[2], cy + b[1] * r - r * 0.3 * b[2], r * b[2] * 0.36, 0, 6.283); c.fill(); }
    T.trees.push({ x, y: cy, base: y, r: r * 1.2, s, blossom: 0, fairy: 0, fruit: 0, grow: 0, kite: false, petals: 0 });
  }

  function drawFountain(c, x, y) {
    c.fillStyle = 'rgba(40,34,44,0.25)'; c.beginPath(); c.ellipse(x + 4, y + 4, 40, 13, 0, 0, 6.283); c.fill();
    c.fillStyle = 'rgb(206,194,188)'; c.beginPath(); c.ellipse(x, y, 36, 12, 0, 0, 6.283); c.fill();
    c.fillStyle = 'rgb(170,160,160)'; c.fillRect(x - 36, y, 72, 5);
    c.beginPath(); c.ellipse(x, y + 5, 36, 12, 0, 0, Math.PI); c.fill();
    const g = c.createLinearGradient(0, y - 9, 0, y + 9);
    g.addColorStop(0, 'rgb(236,214,206)'); g.addColorStop(1, 'rgb(178,188,214)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 31, 9.5, 0, 0, 6.283); c.fill();
    c.fillStyle = 'rgb(198,186,182)'; c.fillRect(x - 3.5, y - 22, 7, 22);
    c.beginPath(); c.ellipse(x, y - 22, 9, 3.5, 0, 0, 6.283); c.fill();
  }

  /* ---------- runtime: lights, smoke, items ---------- */
  T.autoFraction = () => 0.10 + 0.40 * G.vivid + 0.28 * G.phase;
  T.update = function (dt) {
    const frac = T.autoFraction();
    let lit = 0;
    for (const w of T.windows) {
      const tgt = w.player || w.th < frac ? 1 : 0;
      w.target = tgt;
      const rate = tgt > w.lit ? 1.6 : 0.35;
      w.lit = U.damp(w.lit, tgt, rate, dt);
      if (w.lit > 0.5) lit++;
    }
    T.litCount = lit;
    for (const h of T.houses) { if (h.wetT > 0) h.wetT -= dt; }
    // puddles spread & dry
    for (const p of T.puddles) {
      p.age += dt;
      if (p.age < 1.2) p.r = U.lerp(p.r, p.max, 1 - Math.exp(-dt * 4));
      else p.r = Math.max(0, p.r - dt * p.max / p.dry);
    }
    U.removeIf(T.puddles, (p) => {
      if (p.r <= 0.5 && p.age > 1.2) { if (p.onDry) p.onDry(p); return true; }
      return false;
    });
    for (const fo of T.foams) fo.life -= dt;
    U.removeIf(T.foams, (fo) => { if (fo.life <= 0) { if (fo.onDone) fo.onDone(fo); return true; } return false; });
    for (const pl of T.plants) pl.grow = Math.min(1, pl.grow + dt / (pl.growT || 6));
    for (const fl of T.flowers) fl.grow = Math.min(1, fl.grow + dt / 1.6);
    for (const cp of T.carpets) cp.age += dt;
    for (const m of T.marks) m.age += dt;
    for (const h of T.houses) if (h.paint) h.paintA = Math.min(1, (h.paintA || 0) + dt * 1.5);
    if (T.plants.length > 120) T.plants.splice(0, T.plants.length - 120);
    if (T.lamps.length > 60) T.lamps.splice(0, T.lamps.length - 60);
    if (T.carpets.length > 40) T.carpets.splice(0, T.carpets.length - 40);
    if (T.foams.length > 30) T.foams.splice(0, T.foams.length - 30);
    for (const t of T.trees) { if (t.grow > 0) t.grow = Math.max(0, t.grow - dt * 0.02); }
  };

  T.addFlower = function (x, y, kind, s) {
    T.flowers.push({ x, y, kind: kind == null ? U.randi(0, 5) : kind, s: s || T.scaleAt(y), grow: 0, sway: Math.random() * 6 });
    if (T.flowers.length > 260) T.flowers.shift();
    G.stats.flowers++;
    G.addVivid(0.004);
  };
  // soapy ring left where a burst bubble's droplets landed
  T.addMark = function (x, y, k, puddle) {
    const s = T.scaleAt(y);
    // a light that lands on a roof switches on that house's windows
    const h = T.houseAt(x, y);
    if (puddle && h) { T.lightHouse(h, 2); G.outcome('mark:roofLight'); }
    T.marks.push({ x, y, r: (6 + s * 10) * (k || 1), age: 0, seed: Math.random() * 6, puddle: !!puddle });
    if (puddle) G.stats.puddles = (G.stats.puddles || 0) + 1;
    if (T.marks.length > 80) T.marks.shift();
    G.outcome('mark');
  };
  T.addPuddle = function (x, y, size, kind, onDry) {
    const s = T.scaleAt(y);
    const p = { x, y, r: 2, max: (size || 14) * (0.4 + s), age: 0, dry: 18 + Math.random() * 10, kind: kind || 'water', onDry };
    T.puddles.push(p);
    if (T.puddles.length > 40) T.puddles.shift();
    return p;
  };

  T.houseAt = function (x, y) {
    let best = null;
    for (const h of T.houses) {
      if (x >= h.minX && x <= h.maxX && y >= h.minY && y <= h.y + 1) {
        if (!best || h.y > best.y) best = h;
      }
    }
    return best;
  };
  T.treeAt = function (x, y, pad) {
    let best = null;
    for (const t of T.trees) {
      const rr = t.r * (1 + (t.grow || 0) * 0.4) + (pad || 0);
      if (U.dist(x, y, t.x, t.y) < rr && (!best || t.y > best.y)) best = t;
    }
    return best;
  };
  T.lightHouse = function (h, n) {
    let c = 0;
    for (const w of h.windows) {
      if (!w.player && c < (n || 99)) { w.player = true; c++; }
    }
    if (c) { G.stats.lit += c; G.addVivid(0.012 * c); }
    return c;
  };

  /* ---------- drawing dynamic town layers (GL sprites) ---------- */
  T.drawBase = function () {
    const R = G.R;
    R.sb.quad(G.W / 2, (T.y0 + G.H) / 2, G.W, G.H - T.y0, 0, [0, 0, 1, 1], 1, 1, 1, 1, 0, 0, 0, 0);
    R.sb.flush(R.spriteP, T.tex);
  };

  T.drawDynamic = function () {
    const R = G.R, t = G.t, ph = G.phase;
    // freshly painted walls
    for (const h of T.houses) {
      if (!h.paint) continue;
      const c = h.paint, a = 0.5 * h.paintA;
      R.spr('winlight', h.x, h.y - h.hw / 2, h.w * 1.04, h.hw * 1.06, 0, c[0], c[1], c[2], a);
    }
    // soap rings left by burst bubbles (they stay a long time, very slowly fading)
    for (const m of T.marks) {
      const a = Math.min(1, m.age * 3) * (0.85 - 0.5 * Math.min(1, m.age / 300));
      const hue = t * 0.6 + m.seed;
      if (m.puddle) {
        // a little rainbow puddle of soap water: spreads out, shimmers
        const sp = Math.min(1, m.age * 1.5), rr = m.r * (0.4 + 0.6 * sp);
        R.spr('puddle', m.x, m.y, rr * 2.6, rr * 2.6, 0, 0.8 + 0.2 * Math.sin(hue), 0.8 + 0.2 * Math.sin(hue + 2.1), 0.85 + 0.15 * Math.sin(hue + 4.2), a * 0.95);
        R.spr('thinring', m.x, m.y, rr * 2.3, rr * 0.95, 0, 0.8 + 0.2 * Math.sin(hue + 1), 0.8 + 0.2 * Math.sin(hue + 3), 0.9, a * 0.8, 0.5);
        R.spr('glow', m.x, m.y, rr * 3, rr * 1.2, 0, 0.8 + 0.2 * Math.sin(hue + 2), 0.75, 0.9 + 0.1 * Math.sin(hue), a * 0.25, 1);
        if (Math.sin(t * 2.3 + m.seed * 5) > 0.7) R.spr('spark', m.x + Math.sin(t + m.seed) * rr * 0.6, m.y - rr * 0.1, rr * 0.9, rr * 0.9, 0, 1, 1, 1, a, 1);
      } else {
        R.spr('ring', m.x, m.y, m.r * 2, m.r * 0.8, 0, 1, 1, 1, a);
        R.spr('ring', m.x, m.y, m.r * 1.6, m.r * 0.62, 0, 0.8 + 0.2 * Math.sin(hue), 0.8 + 0.2 * Math.sin(hue + 2), 0.85 + 0.15 * Math.sin(hue + 4), a * 0.7, 0.6);
        R.spr('glow', m.x - m.r * 0.3, m.y - m.r * 0.1, m.r * 0.8, m.r * 0.4, 0, 1, 1, 1, a * 0.35, 1);
      }
    }
    // the fountain's water column: taller, coloured and glowing as the plaza grows
    {
      const f = T.fountain, lv = f.level || 1;
      const FC = [[1, 1, 1], [1, 0.75, 0.85], [0.7, 0.9, 1], [1, 0.95, 0.6], [0.75, 1, 0.8], [0.9, 0.75, 1]];
      const c = f.colorI ? FC[f.colorI % FC.length] : [0.92, 0.96, 1];
      const hgt = 14 + lv * 14 + Math.sin(t * 6) * 2;
      R.sb.line(f.x, f.y - 2, f.x, f.y - 2 - hgt, 6 + lv * 0.8, R.atlas.streak, c[0], c[1], c[2], 0.75, 0.3);
      R.spr('soft', f.x, f.y - 2 - hgt, 14 + lv * 3, 10 + lv * 2, 0, c[0], c[1], c[2], 0.55, 0.5);
      if (f.glow) R.spr('glow', f.x, f.baseY - 4, 120, 50, 0, c[0], c[1], c[2], 0.35 + 0.1 * Math.sin(t * 2), 1);
    }
    // puddles (beneath everything)
    for (const p of T.puddles) {
      if (p.r < 0.5) continue;
      let col = p.kind === 'pink' ? [1.0, 0.78, 0.86] : p.kind === 'glow' ? [1.0, 0.9, 0.6] : p.kind === 'star' ? [0.85, 0.85, 1.0] : [0.92, 0.86, 0.92];
      col = U.mixc(col, [0.75, 0.6, 0.7], ph * 0.4);
      R.spr('puddle', p.x, p.y, p.r * 2.4, p.r * 2.4, 0, col[0], col[1], col[2], 0.85);
      if (p.kind === 'glow' || p.kind === 'star') R.spr('glow', p.x, p.y, p.r * 4, p.r * 2, 0, 1, 0.85, 0.5, 0.35, 1);
      if (p.kind === 'star' && Math.sin(t * 3 + p.x) > 0.6) R.spr('spark', p.x + Math.sin(t + p.y) * p.r * 0.6, p.y, p.r * 0.8, p.r * 0.8, 0, 1, 1, 1, 0.8, 1);
    }
    for (const cp of T.carpets) {
      const a = Math.min(1, cp.age * 2);
      R.spr('carpet', cp.x, cp.y, cp.r * 2.2, cp.r * 2.2, 0, 1, 1, 1, a * 0.95);
    }
    for (const fo of T.foams) {
      const a = Math.min(1, fo.life / 3);
      const sc = fo.s * (0.6 + 0.4 * a) * (1 + 0.04 * Math.sin(t * 6 + fo.x));
      R.spr('foam', fo.x, fo.y - sc * 6, sc * 30, sc * 30, 0, 1, 1, 1, a * 0.9);
    }
    // windows: warm lights
    const warm = U.mixc([1.0, 0.80, 0.46], [1.0, 0.74, 0.42], ph);
    for (const w of T.windows) {
      if (w.lit < 0.02) continue;
      const fl = 0.92 + 0.08 * Math.sin(t * 2.3 + w.ph) * Math.sin(t * 3.7 + w.ph * 2);
      const a = w.lit * fl;
      R.spr('winlight', w.x, w.y, w.w * 1.18, w.h * 1.18, 0, warm[0], warm[1], warm[2], a);
      R.spr('glow', w.x, w.y + w.h * 0.3, w.w * 4.5 + 4, w.h * 3.2 + 3, 0, 1.0, 0.66, 0.36, a * (0.22 + 0.12 * ph), 1);
    }
    // house extras
    for (const h of T.houses) {
      if (h.flowerBox) {
        for (const w of h.windows) { if (w.attic || w.bell) continue; R.spr('flowerbox', w.x, w.y + w.h * 0.75, w.w * 1.9, w.w * 1.9, 0, 1, 1, 1, Math.min(1, h.flowerBox)); }
      }
      if (h.roofGarden && h.top) {
        const a = h.top[1], b = h.top[2];
        const mx = (h.top[0][0] + h.top[3][0]) / 2, my = (a[1] + b[1]) / 2 + h.hr * 0.45;
        R.spr('roofgarden', mx, my, h.w * 1.0, h.w * 0.45, 0, 1, 1, 1, Math.min(1, h.roofGarden));
      }
      if (h.petals && h.top) {
        const mx = (h.top[0][0] + h.top[3][0]) / 2, my = (h.top[1][1] + h.top[2][1]) / 2 + h.hr * 0.4;
        R.spr('carpet', mx, my, h.w * 1.1, h.w * 0.9, 0, 1, 1, 1, Math.min(0.95, h.petals));
      }
      if (h.pillow && h.top) {
        const pp = T.pillowPos(h);
        const sq = 1 + (h.pillowSq || 0);
        R.spr('pillow', pp.x, pp.y, h.w * 0.62 * sq, h.w * 0.36 / sq, pp.rot, 1, 1, 1, Math.min(1, h.pillow));
      }
      if (h.fairy) {
        const n = 7;
        for (let i = 0; i < n; i++) {
          const tt = i / (n - 1);
          const x = U.lerp(h.top[0][0], h.top[3][0], tt);
          const y = U.lerp(h.top[0][1], h.top[3][1], tt) + 2 + Math.sin(tt * Math.PI) * 3;
          const tw = 0.6 + 0.4 * Math.sin(t * 3 + i);
          R.spr('glow', x, y, 9 * h.s, 9 * h.s, 0, 1, 0.8, 0.5, tw * Math.min(1, h.fairy), 1);
        }
      }
    }
    // trees: extras (blossom overlay, fairy lights, fruit, growth)
    for (const tr of T.trees) {
      const big = 1 + tr.grow * 0.35;
      if (tr.grow > 0.02) R.spr('tree', tr.x, tr.y + tr.r * 0.55, tr.r * 2.6 * big, tr.r * 2.6 * big, 0, 1, 1, 1, Math.min(1, tr.grow * 2));
      if (tr.blossom) R.spr('blossom', tr.x, tr.y + tr.r * 0.55, tr.r * 2.6 * big, tr.r * 2.6 * big, 0, 1, 1, 1, Math.min(1, tr.blossom));
      if (tr.fruit) {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.3 + tr.x;
          R.spr('fruit', tr.x + Math.cos(a) * tr.r * 0.55, tr.y + Math.sin(a) * tr.r * 0.45, tr.r * 0.35, tr.r * 0.35, 0, 1, 1, 1, Math.min(1, tr.fruit));
        }
      }
      if (tr.fairy) {
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4 + tr.x * 0.1;
          const tw = 0.55 + 0.45 * Math.sin(t * 2.5 + i * 1.7);
          const x = tr.x + Math.cos(a) * tr.r * 0.7 * big, y = tr.y + Math.sin(a * 1.3) * tr.r * 0.55 * big;
          R.spr('glow', x, y, tr.r * 0.7, tr.r * 0.7, 0, 1, 0.82, 0.45, tw * Math.min(1, tr.fairy), 1);
          R.spr('dot', x, y, tr.r * 0.1, tr.r * 0.1, 0, 1, 0.95, 0.8, tw * Math.min(1, tr.fairy), 1);
        }
      }
    }
    // plants grown by the player
    for (const pl of T.plants) {
      const g = U.smooth(0, 1, pl.grow);
      const s = pl.s;
      if (pl.type === 'sprout' || g < 0.35) {
        R.spr('sprout', pl.x, pl.y - 6 * s * Math.min(1, g * 3), 14 * s * Math.min(1, g * 3 + 0.2), 14 * s * Math.min(1, g * 3 + 0.2), Math.sin(t * 1.5 + pl.x) * 0.08, 1, 1, 1, 1);
        if (pl.type === 'sprout') continue;
      }
      const gg = U.smooth(0.3, 1, pl.grow);
      const sw = Math.sin(t * 1.2 + pl.x * 0.1) * 0.03;
      if (pl.type === 'tree' || pl.type === 'blossom' || pl.type === 'fruit') {
        const sz = 30 * s * gg;
        R.spr(pl.type === 'blossom' ? 'blossom' : 'tree', pl.x, pl.y - sz * 0.42, sz, sz, sw, 1, 1, 1, 1);
        if (pl.type === 'fruit') for (let i = 0; i < 4; i++) R.spr('fruit', pl.x + Math.cos(i * 1.6) * sz * 0.2, pl.y - sz * 0.55 + Math.sin(i * 1.6) * sz * 0.15, sz * 0.12, sz * 0.12, 0, 1, 1, 1, gg);
      } else if (pl.type === 'glowflower') {
        const sz = 22 * s * gg;
        R.spr('flower' + (pl.kind || 2), pl.x, pl.y - sz * 0.3, sz, sz, sw, 1, 1, 1, 1);
        R.spr('glow', pl.x, pl.y - sz * 0.4, sz * 3, sz * 3, 0, 1, 0.9, 0.55, (0.45 + 0.2 * Math.sin(t * 2 + pl.x)) * gg, 1);
      } else if (pl.type === 'starflower') {
        const sz = 22 * s * gg;
        R.spr('flower5', pl.x, pl.y - sz * 0.3, sz, sz, sw, 1, 1, 1, 1);
        R.spr('star5', pl.x, pl.y - sz * 0.75, sz * 0.7, sz * 0.7, t * 0.5, 1, 1, 1, gg, 0.5);
      } else if (pl.type === 'lily') {
        R.spr('lily', pl.x, pl.y, 18 * s * gg, 18 * s * gg, 0, 1, 1, 1, 1);
      }
    }
    for (const fl of T.flowers) {
      const g = U.smooth(0, 1, fl.grow), sz = 16 * fl.s * g;
      R.spr('flower' + fl.kind, fl.x, fl.y - sz * 0.32, sz, sz, Math.sin(t * 1.4 + fl.sway) * 0.06, 1, 1, 1, 1);
    }
    for (const l of T.lamps) {
      const sz = 22 * l.s * Math.min(1, l.grow = Math.min(1, (l.grow || 0) + 0.02));
      R.spr('lamp', l.x, l.y - sz * 0.42, sz, sz, 0, 1, 1, 1, 1);
      R.spr('glow', l.x, l.y - sz * 0.75, sz * 2.4, sz * 2.4, 0, 1, 0.8, 0.5, 0.45 + 0.08 * Math.sin(t * 2 + l.x), 1);
    }
  };

  T.pillowPos = function (h) {
    const a = h.top[1], b = h.top[2], e0 = h.top[0], e1 = h.top[3];
    const x = (a[0] + b[0]) / 2 * 0.5 + (e0[0] + e1[0]) / 2 * 0.5;
    const y = (a[1] + b[1]) / 2 * 0.62 + (e0[1] + e1[1]) / 2 * 0.38;
    return { x, y: y - h.w * 0.08, rot: h.ridge === 'z' ? 0 : 0 };
  };
})();
