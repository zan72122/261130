/* わたあめ工場 — prerendered static scenery (background, stall, counter, ground, foreground) */
(function () {
  'use strict';
  const N = window.N11;
  const TAU = N.TAU;
  const Sc = (N.Scene = {});

  // ---- layout constants (world units, 1500x1000) ----
  const L = (N.L = {
    dome: { x: 715, y: 470, r: 172 },
    head: { x: 715, y: 600 },
    rim: { x: 715, y: 612, rx: 196, ry: 28 },
    hopper: { x: 586, y: 384 },
    porthole: { x: 715, y: 670, r: 19 },
    counter: { L: 212, R: 1328, top: 752, front: 774, bot: 906 },
    platform: { x0: 965, x1: 1328, top: 702 },
    jars: [
      { x: 292, c: 1 },
      { x: 358, c: 2 },
      { x: 424, c: 3 },
      { x: 490, c: 4 },
      { x: 556, c: 5 },
    ],
    rainbowJar: { x: 238 },
    bowls: [{ x: 646, y: 770, kind: 'sprinkle' }, { x: 792, y: 770, kind: 'star' }],
    lamb: { x: 922, y: 752 },
    spots: [{ x: 336, y: 982, from: -140 }, { x: 1168, y: 982, from: 1640 }],
    plume: [[842, 372], [990, 340], [1120, 170], [1440, 36]],
    gears: [
      { x: 548, y: 562, r: 40, t: 0, dir: 1 },
      { x: 604, y: 648, r: 27, t: 1, dir: -1 },
      { x: 876, y: 560, r: 31, t: 0, dir: -1 },
      { x: 900, y: 478, r: 21, t: 1, dir: 1 },
      { x: 806, y: 706, r: 19, t: 1, dir: 1 },
    ],
  });

  function layer(x0, y0, x1, y1, S, fn) {
    const c = N.canvas((x1 - x0) * S, (y1 - y0) * S);
    const g = c.getContext('2d');
    g.setTransform(S, 0, 0, S, -x0 * S, -y0 * S);
    fn(g);
    return { c, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  Sc.layer = layer;

  // ---------------- helpers ----------------
  function vgrad(g, y0, y1, stops) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach((s, i) => gr.addColorStop(s[0], s[1]));
    return gr;
  }
  function hgrad(g, x0, x1, stops) {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    stops.forEach((s) => gr.addColorStop(s[0], s[1]));
    return gr;
  }
  function rrect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  Sc.rrect = rrect;
  const COPPER = [[0, '#7a4727'], [0.12, '#b47540'], [0.3, '#f0c088'], [0.42, '#e2a868'], [0.7, '#b57440'], [1, '#71411f']];
  Sc.COPPER = COPPER;

  function pipe(g, pts, w) {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const path = () => {
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    };
    g.save();
    g.shadowColor = 'rgba(80,40,30,0.3)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 3;
    path();
    g.strokeStyle = '#7f4a28';
    g.lineWidth = w;
    g.stroke();
    g.restore();
    path();
    g.strokeStyle = '#c4874c';
    g.lineWidth = w * 0.72;
    g.stroke();
    g.save();
    g.translate(-w * 0.16, -w * 0.16);
    path();
    g.strokeStyle = 'rgba(250,214,160,0.85)';
    g.lineWidth = w * 0.22;
    g.stroke();
    g.restore();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0 || i === pts.length - 1) continue;
      joint(g, pts[i][0], pts[i][1], w * 0.78);
    }
  }
  function joint(g, x, y, r) {
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffe1b0');
    gr.addColorStop(0.5, '#d29457');
    gr.addColorStop(1, '#7f4a28');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      g.fillStyle = '#8d552e';
      g.beginPath();
      g.arc(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, r * 0.1, 0, TAU);
      g.fill();
    }
  }
  Sc.joint = joint;
  function gauge(g, x, y, r) {
    joint(g, x, y, r);
    const fg = g.createRadialGradient(x - r * 0.2, y - r * 0.25, 1, x, y, r * 0.75);
    fg.addColorStop(0, '#fffdf5');
    fg.addColorStop(1, '#efe0c8');
    g.fillStyle = fg;
    g.beginPath();
    g.arc(x, y, r * 0.7, 0, TAU);
    g.fill();
    g.strokeStyle = '#b48a62';
    g.lineWidth = 1;
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * 0.75 + (k / 8) * Math.PI * 1.5;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
      g.lineTo(x + Math.cos(a) * r * 0.64, y + Math.sin(a) * r * 0.64);
      g.stroke();
    }
    g.strokeStyle = '#d0607e';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(-0.6) * r * 0.5, y + Math.sin(-0.6) * r * 0.5);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.ellipse(x - r * 0.25, y - r * 0.3, r * 0.25, r * 0.12, -0.6, 0, TAU);
    g.fill();
  }
  function valve(g, x, y, r) {
    g.strokeStyle = '#d87c8c';
    g.lineWidth = r * 0.22;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      g.lineWidth = r * 0.14;
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,220,225,0.7)';
    g.lineWidth = r * 0.08;
    g.beginPath();
    g.arc(x - r * 0.05, y - r * 0.05, r, Math.PI * 1.1, Math.PI * 1.6);
    g.stroke();
    joint(g, x, y, r * 0.3);
  }

  function puffCluster(g, cx, cy, list, keys, variantFn, alpha) {
    const items = list.map((p, i) => ({ x: cx + p[0], y: cy + p[1], r: p[2], k: keys[i % keys.length], v: variantFn ? variantFn(i) : 0 }));
    items.sort((a, b) => a.y - b.y);
    for (const it of items) N.puff(g, it.k, it.v, it.x, it.y, it.r, 0, alpha);
  }
  Sc.puffCluster = puffCluster;

  function twinSwirl(g, x, y, s) {
    const base = '#f1d8bb', hi = '#fff5e6', lo = '#c9a27c';
    g.save();
    g.shadowColor = 'rgba(110,60,30,0.35)';
    g.shadowBlur = 5 * s;
    g.shadowOffsetY = 2 * s;
    g.strokeStyle = base;
    g.lineCap = 'round';
    g.lineWidth = 9 * s;
    g.beginPath();
    g.moveTo(x - 30 * s, y + 4 * s);
    g.bezierCurveTo(x - 10 * s, y + 18 * s, x + 10 * s, y - 14 * s, x + 30 * s, y + 0 * s);
    g.stroke();
    g.restore();
    N.curl(g, x - 32 * s, y - 2 * s, 17 * s, -1, base, hi, lo, 1.5);
    N.curl(g, x + 32 * s, y - 4 * s, 17 * s, 1, base, hi, lo, 1.5);
    g.strokeStyle = 'rgba(255,248,236,0.7)';
    g.lineWidth = 3 * s;
    g.beginPath();
    g.moveTo(x - 26 * s, y + 1 * s);
    g.bezierCurveTo(x - 10 * s, y + 13 * s, x + 10 * s, y - 18 * s, x + 26 * s, y - 5 * s);
    g.stroke();
  }

  // ---------------- background ----------------
  const FAR = [[-20, 470], [140, 448], [300, 457], [460, 434], [640, 450], [820, 432], [1000, 444], [1180, 426], [1340, 440], [1520, 430]];
  function farY(x) {
    for (let i = 0; i < FAR.length - 1; i++) {
      if (x >= FAR[i][0] && x <= FAR[i + 1][0]) {
        const t = (x - FAR[i][0]) / (FAR[i + 1][0] - FAR[i][0]);
        return N.lerp(FAR[i][1], FAR[i + 1][1], N.smooth(t));
      }
    }
    return 440;
  }

  function lollipop(g, x, y, r, key) {
    g.strokeStyle = '#b68e70';
    g.lineWidth = Math.max(2, r * 0.18);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + r * 1.3);
    g.stroke();
    puffCluster(g, x, y, [[0, 0, r * 0.75], [-r * 0.45, r * 0.15, r * 0.5], [r * 0.45, r * 0.12, r * 0.52], [0, -r * 0.35, r * 0.55]], [key], null, 1);
  }

  function tent(g, o) {
    const { x0, x1, apex, eave, val, ctop, cbot, a, b } = o;
    const cx = (x0 + x1) / 2, w = x1 - x0;
    // poles
    g.fillStyle = hgrad(g, 0, 1, [[0, '#efe3d2'], [1, '#efe3d2']]);
    g.fillStyle = '#ecdcc8';
    g.fillRect(x0 + 2, eave, 5, cbot - eave + 8);
    g.fillRect(x1 - 7, eave, 5, cbot - eave + 8);
    // interior
    g.fillStyle = vgrad(g, eave, ctop, [[0, '#d9c0b0'], [1, '#f1e2d6']]);
    g.fillRect(x0 + 7, eave, w - 14, ctop - eave);
    // back shelf goods
    const R = N.rng(Math.floor(x0 * 7 + 3));
    for (let i = 0; i < Math.floor(w / 16); i++) {
      const gx = x0 + 14 + i * 16 + R() * 3, gy = val + (ctop - val) * 0.45;
      const col = N.hex(N.pick([N.SUG[1].base, N.SUG[2].base, N.SUG[3].base, N.SUG[4].base, N.SUG[5].base, N.SUG[6].base]));
      g.fillStyle = N.rgba(N.mixc(col, [180, 150, 160], 0.15), 0.9);
      g.beginPath();
      g.arc(gx, gy, 5 + R() * 2, 0, TAU);
      g.fill();
    }
    // counter
    g.fillStyle = vgrad(g, ctop, cbot, [[0, o.counter || '#fbefe4'], [1, o.counter2 || '#efd5c6']]);
    rrect(g, x0 + 2, ctop, w - 4, cbot - ctop, 4);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillRect(x0 + 2, ctop, w - 4, 3);
    // counter stripes
    if (o.cstripe) {
      g.save();
      rrect(g, x0 + 2, ctop + 8, w - 4, cbot - ctop - 8, 4);
      g.clip();
      for (let sx = x0; sx < x1; sx += 18) {
        g.fillStyle = o.cstripe;
        g.fillRect(sx, ctop, 9, cbot - ctop);
      }
      g.restore();
    }
    // goods on counter
    const n = Math.floor(w / 15);
    for (let i = 0; i < n; i++) {
      const gx = x0 + 10 + i * ((w - 20) / (n - 1 || 1)), gy = ctop;
      const ci = 1 + Math.floor(R() * 6);
      const col = N.SUGRGB[ci];
      const kind = R();
      const s = o.scale || 1;
      if (kind < 0.45) {
        // cupcake
        g.fillStyle = '#f3d8c2';
        g.beginPath();
        g.moveTo(gx - 6 * s, gy - 9 * s);
        g.lineTo(gx + 6 * s, gy - 9 * s);
        g.lineTo(gx + 4.5 * s, gy);
        g.lineTo(gx - 4.5 * s, gy);
        g.fill();
        N.puff(g, ci, 0, gx, gy - 12 * s, 6.5 * s);
      } else if (kind < 0.75) {
        // stick candy
        g.strokeStyle = '#f5ecdc';
        g.lineWidth = 1.5 * s;
        g.beginPath();
        g.moveTo(gx, gy);
        g.lineTo(gx, gy - 12 * s);
        g.stroke();
        N.puff(g, ci, 0, gx, gy - 17 * s, 6 * s);
        N.puff(g, ci, 0, gx, gy - 24 * s, 5 * s);
      } else {
        g.fillStyle = N.rgba(col.base);
        g.beginPath();
        g.arc(gx, gy - 5 * s, 5 * s, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.6)';
        g.beginPath();
        g.arc(gx - 1.5 * s, gy - 6.5 * s, 1.6 * s, 0, TAU);
        g.fill();
      }
    }
    // canopy
    const ext = 8;
    const canopy = () => {
      g.beginPath();
      g.moveTo(x0 - ext, eave);
      g.quadraticCurveTo(cx - w * 0.28, apex + (eave - apex) * 0.3, cx, apex);
      g.quadraticCurveTo(cx + w * 0.28, apex + (eave - apex) * 0.3, x1 + ext, eave);
      g.lineTo(x1 + ext, val);
      g.lineTo(x0 - ext, val);
      g.closePath();
    };
    canopy();
    g.fillStyle = a;
    g.fill();
    g.save();
    canopy();
    g.clip();
    const ns = Math.max(4, Math.round(w / 22));
    for (let i = 0; i < ns; i += 2) {
      const xa = x0 - ext + ((w + ext * 2) * i) / ns, xb = x0 - ext + ((w + ext * 2) * (i + 1)) / ns;
      g.fillStyle = b;
      g.beginPath();
      g.moveTo(cx + (xa - cx) * 0.08, apex - 2);
      g.lineTo(xa, val + 2);
      g.lineTo(xb, val + 2);
      g.lineTo(cx + (xb - cx) * 0.08, apex - 2);
      g.fill();
    }
    g.fillStyle = vgrad(g, apex, val, [[0, 'rgba(255,255,255,0.35)'], [0.6, 'rgba(255,255,255,0)'], [1, 'rgba(150,110,120,0.18)']]);
    g.fillRect(x0 - ext, apex, w + ext * 2, val - apex);
    g.restore();
    // scalloped valance
    const sw = (w + ext * 2) / ns;
    for (let i = 0; i < ns; i++) {
      const sx = x0 - ext + i * sw;
      g.fillStyle = i % 2 ? b : a;
      g.beginPath();
      g.moveTo(sx, val - 1);
      g.lineTo(sx + sw, val - 1);
      g.lineTo(sx + sw, val + 3);
      g.arc(sx + sw / 2, val + 3, sw / 2, 0, Math.PI);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(140,100,110,0.12)';
      g.beginPath();
      g.arc(sx + sw / 2, val + 3, sw / 2, 0.2, Math.PI - 0.2);
      g.arc(sx + sw / 2, val + 1, sw / 2 - 2, Math.PI - 0.2, 0.2, true);
      g.fill();
    }
    // apex knob
    g.fillStyle = '#f2d9a8';
    g.beginPath();
    g.arc(cx, apex - 3, 3.5, 0, TAU);
    g.fill();
    // string lights along eave
    const nb = Math.floor(w / 14);
    for (let i = 0; i <= nb; i++) {
      const lx = x0 + (w * i) / nb;
      const ly = val + 10 + Math.sin((i / nb) * Math.PI) * 6;
      g.fillStyle = '#fff6d8';
      g.beginPath();
      g.arc(lx, ly, 2.2, 0, TAU);
      g.fill();
      Sc.lights.push([lx, ly, 0.8]);
    }
    g.strokeStyle = 'rgba(120,100,90,0.35)';
    g.lineWidth = 0.8;
    g.beginPath();
    for (let i = 0; i <= nb; i++) {
      const lx = x0 + (w * i) / nb;
      const ly = val + 8 + Math.sin((i / nb) * Math.PI) * 6;
      if (i === 0) g.moveTo(lx, ly); else g.lineTo(lx, ly);
    }
    g.stroke();
  }

  function drawBG(g) {
    const R = N.rng(42);
    // far ridge
    g.beginPath();
    N.smoothThrough(g, FAR, true);
    g.lineTo(1520, 830);
    g.lineTo(-20, 830);
    g.closePath();
    g.fillStyle = vgrad(g, 420, 560, [[0, '#e6eee7'], [1, '#d4e7d6']]);
    g.fill();
    for (let i = 0; i < 70; i++) {
      const x = R() * 1500;
      N.puff(g, R() < 0.35 ? 'rose' : 'green2', 0, x, farY(x) + 5 + R() * 22, 4 + R() * 7, 0, 0.5);
    }
    // haze
    g.fillStyle = vgrad(g, 410, 520, [[0, 'rgba(255,246,250,0.55)'], [1, 'rgba(255,246,250,0)']]);
    g.fillRect(0, 400, 1500, 140);
    // left hill
    g.beginPath();
    N.smoothThrough(g, [[-30, 318], [70, 296], [190, 316], [310, 352], [430, 398], [560, 440], [700, 470], [840, 480]], true);
    g.lineTo(840, 830);
    g.lineTo(-30, 830);
    g.closePath();
    g.fillStyle = vgrad(g, 290, 600, [[0, '#d5ecce'], [0.4, '#c2e2be'], [1, '#b4d9b1']]);
    g.fill();
    // right hill
    g.beginPath();
    N.smoothThrough(g, [[660, 484], [860, 472], [1010, 454], [1140, 420], [1260, 374], [1380, 332], [1530, 306]], true);
    g.lineTo(1530, 830);
    g.lineTo(660, 830);
    g.closePath();
    g.fillStyle = vgrad(g, 300, 600, [[0, '#d2eacb'], [0.4, '#c0e0bb'], [1, '#b2d7ae']]);
    g.fill();
    // hill rim light
    g.strokeStyle = 'rgba(240,250,232,0.7)';
    g.lineWidth = 4;
    g.beginPath();
    N.smoothThrough(g, [[-30, 320], [70, 298], [190, 318], [310, 354], [430, 400]], true);
    g.stroke();
    g.beginPath();
    N.smoothThrough(g, [[1140, 422], [1260, 376], [1380, 334], [1530, 308]], true);
    g.stroke();
    // soft hill texture
    for (let i = 0; i < 40; i++) {
      const x = R() * 1500, y = 380 + R() * 200;
      g.fillStyle = R() < 0.5 ? 'rgba(255,255,240,0.10)' : 'rgba(120,170,120,0.07)';
      g.beginPath();
      g.ellipse(x, y, 30 + R() * 50, 8 + R() * 10, 0, 0, TAU);
      g.fill();
    }
    // trees on hills
    [[120, 300, 17, 'green2'], [178, 318, 21, 'green'], [240, 334, 16, 'rose'], [300, 350, 19, 'green2'], [362, 374, 15, 'green'], [410, 395, 13, 'rose'],
      [1160, 404, 15, 'green'], [1212, 386, 19, 'green2'], [1268, 364, 15, 'rose'], [1320, 345, 21, 'green'], [1250, 410, 12, 'lilac']].forEach(([x, y, r, k]) => lollipop(g, x, y, r, k));
    // big pink cotton tree (left)
    g.strokeStyle = '#a97f63';
    g.lineWidth = 11;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(70, 600);
    g.quadraticCurveTo(62, 480, 66, 370);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(66, 430);
    g.quadraticCurveTo(90, 405, 110, 390);
    g.stroke();
    puffCluster(g, 62, 322, [[-52, 22, 36], [46, 28, 35], [0, 34, 40], [-32, -20, 40], [32, -24, 40], [0, -52, 34], [-70, -12, 27], [70, -8, 29], [0, 0, 44], [-20, 50, 28], [24, 52, 26]],
      ['rose', 1, 'rose', 'rose', 1], (i) => (i % 4 === 0 ? 1 : 0), 1);
    // right trees
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(1452, 600);
    g.lineTo(1450, 380);
    g.stroke();
    puffCluster(g, 1452, 352, [[-46, 16, 34], [44, 18, 33], [0, 24, 38], [-26, -22, 36], [28, -24, 36], [0, -46, 30], [0, 0, 40]], ['green', 'green2'], null, 1);
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(1390, 600);
    g.lineTo(1390, 440);
    g.stroke();
    puffCluster(g, 1390, 418, [[-30, 10, 24], [30, 12, 24], [0, 16, 28], [-16, -16, 25], [18, -16, 25], [0, -32, 21]], ['lilac', 'rose'], (i) => (i === 2 ? 1 : 0), 1);
    // grass plain
    g.fillStyle = vgrad(g, 560, 830, [[0, 'rgba(203,232,192,0)'], [0.15, '#cbe8c0'], [1, '#bfe1b4']]);
    g.fillRect(0, 560, 1500, 270);
    // grass flowers dots far
    for (let i = 0; i < 160; i++) {
      const x = R() * 1500, y = 590 + R() * 120;
      g.fillStyle = N.pick(['#f7c3d6', '#fff7f0', '#cfe0fb', '#fbe7a6', '#dccbf5']);
      g.beginPath();
      g.arc(x, y, 1.4 + R() * 1.6, 0, TAU);
      g.fill();
    }
    // poles for bunting
    Sc.bgPoles.forEach(([x, y, yb]) => {
      g.fillStyle = hgrad(g, x - 3, x + 3, [[0, '#c99c70'], [0.4, '#ecc89e'], [1, '#b98a5e']]);
      g.fillRect(x - 3, y, 6, yb - y);
      g.fillStyle = '#f4d7a8';
      g.beginPath();
      g.arc(x, y, 5, 0, TAU);
      g.fill();
    });
    // tents (back)
    tent(g, { x0: 305, x1: 440, apex: 462, eave: 490, val: 508, ctop: 572, cbot: 612, a: '#fff4ee', b: '#f5cfdf', scale: 0.8 });
    tent(g, { x0: 168, x1: 330, apex: 446, eave: 478, val: 498, ctop: 566, cbot: 614, a: '#fbf7f2', b: '#c9dcf4', scale: 0.85, cstripe: 'rgba(200,220,245,0.5)' });
    tent(g, { x0: 1160, x1: 1296, apex: 468, eave: 494, val: 512, ctop: 570, cbot: 610, a: '#fbf7f2', b: '#c6daf3', scale: 0.8 });
    tent(g, { x0: 1268, x1: 1400, apex: 452, eave: 480, val: 500, ctop: 568, cbot: 612, a: '#fff8f0', b: '#cdebdc', scale: 0.82 });
    // tents (front)
    tent(g, { x0: -40, x1: 172, apex: 392, eave: 452, val: 484, ctop: 588, cbot: 690, a: '#fff6ea', b: '#f6cbbd', scale: 1.15, counter: '#fdf3e8', counter2: '#f2d9c8', cstripe: 'rgba(246,203,189,0.45)' });
    tent(g, { x0: 1362, x1: 1540, apex: 406, eave: 466, val: 498, ctop: 594, cbot: 684, a: '#fbf8ff', b: '#d9cbf2', scale: 1.1, counter: '#fbf6ff', counter2: '#eadff5', cstripe: 'rgba(217,203,242,0.5)' });
  }

  // ---------------- ground ----------------
  const SAND = [[-20, 686], [120, 690], [206, 714], [216, 760], [1330, 760], [1400, 720], [1520, 700], [1520, 838], [1466, 868], [1420, 930], [1440, 1012], [60, 1012], [92, 950], [44, 884], [-20, 834]];
  function sandPath(g) {
    g.beginPath();
    g.moveTo(SAND[0][0], SAND[0][1]);
    for (let i = 1; i < SAND.length; i++) {
      const p = SAND[i], q = SAND[(i + 1) % SAND.length];
      g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    g.closePath();
  }
  Sc.inSand = function (x, y) {
    // approximate test using canvas path on a tiny context
    if (!Sc._sandCtx) {
      Sc._sandCtx = N.canvas(2, 2).getContext('2d');
    }
    const g = Sc._sandCtx;
    sandPath(g);
    return g.isPointInPath(x, y);
  };
  Sc.STONECOL = ['#f7cbd8', '#cdebdc', '#cfdcf4', '#ddd0f2', '#f6e8d2', '#fbd9c4', '#e3f0c9'];
  Sc.stones = [];

  function stone(g, x, y, rx, ry, col) {
    const c = N.hex(col);
    g.fillStyle = 'rgba(170,130,110,0.22)';
    g.beginPath();
    g.ellipse(x + 1, y + ry * 0.35, rx * 1.02, ry * 1.0, 0, 0, TAU);
    g.fill();
    const gr = g.createRadialGradient(x - rx * 0.35, y - ry * 0.6, 1, x, y, rx * 1.05);
    gr.addColorStop(0, N.rgba(N.mixc(c, [255, 255, 255], 0.6)));
    gr.addColorStop(0.55, N.rgba(c));
    gr.addColorStop(1, N.rgba(N.mixc(c, [150, 120, 130], 0.18)));
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = Math.max(1, ry * 0.12);
    g.beginPath();
    g.ellipse(x, y - ry * 0.08, rx * 0.88, ry * 0.75, 0, Math.PI * 1.1, Math.PI * 1.75);
    g.stroke();
  }

  function grassTuft(g, x, y, s, R) {
    g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (R() - 0.5) * 1.2;
      const len = (8 + R() * 10) * s;
      g.strokeStyle = R() < 0.5 ? '#96cc8c' : '#b4dea6';
      g.lineWidth = 2.2 * s;
      g.beginPath();
      g.moveTo(x + (R() - 0.5) * 6 * s, y);
      g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + 3 * s, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
  }
  Sc.grassTuft = grassTuft;

  function drawGround(g) {
    const R = N.rng(7);
    g.fillStyle = vgrad(g, 640, 1000, [[0, '#c6e7ba'], [1, '#b2daa5']]);
    g.fillRect(0, 640, 1500, 360);
    // grass texture
    for (let i = 0; i < 500; i++) {
      const x = R() * 1500, y = 640 + R() * 360;
      g.strokeStyle = R() < 0.5 ? 'rgba(140,195,130,0.35)' : 'rgba(225,245,210,0.4)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (R() - 0.5) * 4, y - 4 - R() * 5);
      g.stroke();
    }
    // sand
    sandPath(g);
    g.fillStyle = vgrad(g, 690, 1000, [[0, '#f5e7d6'], [0.5, '#f2dfcb'], [1, '#eed5bf']]);
    g.fill();
    g.save();
    sandPath(g);
    g.clip();
    for (let i = 0; i < 3200; i++) {
      const x = R() * 1500, y = 680 + R() * 330;
      g.fillStyle = R() < 0.5 ? 'rgba(220,190,160,0.45)' : 'rgba(255,250,240,0.7)';
      g.fillRect(x, y, 1.3, 1.3);
    }
    // shadow under counter
    const sg = g.createRadialGradient(770, 905, 10, 770, 905, 620);
    sg.addColorStop(0, 'rgba(160,120,110,0.35)');
    sg.addColorStop(1, 'rgba(160,120,110,0)');
    g.fillStyle = sg;
    g.save();
    g.scale(1, 0.06);
    g.beginPath();
    g.arc(770, 905 / 0.06, 620, 0, TAU);
    g.fill();
    g.restore();
    // stones
    const rows = [
      { y: 708, rx: 11, ry: 4.2, x0: -10, x1: 205 }, { y: 728, rx: 13, ry: 5, x0: -10, x1: 212 }, { y: 724, rx: 13, ry: 5, x0: 1335, x1: 1510 },
      { y: 748, rx: 15, ry: 5.6, x0: 1335, x1: 1510 }, { y: 754, rx: 15, ry: 5.6, x0: -10, x1: 212 }, { y: 784, rx: 17, ry: 6.3, x0: -10, x1: 200 },
      { y: 780, rx: 17, ry: 6.3, x0: 1340, x1: 1510 }, { y: 816, rx: 20, ry: 7.2, x0: -10, x1: 186 }, { y: 814, rx: 20, ry: 7.2, x0: 1345, x1: 1510 },
      { y: 852, rx: 23, ry: 8, x0: 20, x1: 175 }, { y: 852, rx: 23, ry: 8, x0: 1350, x1: 1470 }, { y: 890, rx: 25, ry: 8.6, x0: 60, x1: 200 },
      { y: 890, rx: 25, ry: 8.6, x0: 1340, x1: 1440 },
      { y: 922, rx: 22, ry: 7.5, x0: 80, x1: 1430 }, { y: 944, rx: 26, ry: 9, x0: 70, x1: 1440 }, { y: 968, rx: 31, ry: 10.5, x0: 60, x1: 1450 }, { y: 996, rx: 36, ry: 12, x0: 50, x1: 1460 },
    ];
    rows.forEach((row, ri) => {
      let x = row.x0 + R() * row.rx;
      let k = ri * 3;
      while (x < row.x1) {
        if (R() > 0.1) {
          const rx = row.rx * (0.8 + R() * 0.35), ry = row.ry * (0.85 + R() * 0.3);
          const col = Sc.STONECOL[(k + Math.floor(R() * 3)) % Sc.STONECOL.length];
          const sy = row.y + (R() - 0.5) * row.ry * 0.8;
          stone(g, x, sy, rx, ry, col);
          Sc.stones.push({ x, y: sy, rx, ry, col });
        }
        k++;
        x += row.rx * (2.15 + R() * 0.45);
      }
    });
    // sprinkles
    for (let i = 0; i < 380; i++) {
      const x = R() * 1500, y = 700 + R() * 300;
      const a = R() * Math.PI;
      g.strokeStyle = N.pick(['#f49ac0', '#8fb6ef', '#bfa0ef', '#f8d56a', '#94d9b4', '#ffffff', '#f9b08c']);
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 3.5, y + Math.sin(a) * 2);
      g.stroke();
    }
    g.restore();
    // grass tufts at sand edges
    for (let i = 0; i < SAND.length; i++) {
      const p = SAND[i], q = SAND[(i + 1) % SAND.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (p[1] > 755 && q[1] > 755 && p[0] > 300 && p[0] < 1300) continue;
      for (let d = 0; d < len; d += 22) {
        const t = d / len;
        grassTuft(g, N.lerp(p[0], q[0], t) + (R() - 0.5) * 8, N.lerp(p[1], q[1], t) + 4, 0.9, R);
      }
    }
    // cotton puffs resting near counter base
    [[300, 916, 14, 0], [380, 922, 10, 2], [560, 918, 12, 1], [905, 920, 16, 2], [960, 924, 11, 0], [1250, 916, 15, 3], [1300, 926, 9, 1], [470, 928, 8, 3]].forEach(([x, y, r, k]) => {
      g.fillStyle = 'rgba(160,120,110,0.18)';
      g.beginPath();
      g.ellipse(x, y + r * 0.6, r * 1.1, r * 0.3, 0, 0, TAU);
      g.fill();
      N.puff(g, k, 0, x, y, r);
    });
  }

  // ---------------- foreground ----------------
  function drawFG(g) {
    const R = N.rng(99);
    // bottom-left bushes
    puffCluster(g, 10, 958, [[-30, 10, 52], [40, 26, 40], [0, -30, 40], [70, -6, 30], [-50, -40, 30]], ['rose', 1, 'rose'], (i) => (i === 2 ? 1 : 0), 1);
    puffCluster(g, 118, 1000, [[0, 0, 34], [36, 6, 26], [-24, 10, 24]], ['lilac', 3], null, 1);
    puffCluster(g, -6, 862, [[0, 0, 30], [22, 14, 22], [-10, 24, 24]], ['green2', 'green'], null, 1);
    // bottom-right bushes
    puffCluster(g, 1452, 958, [[-30, 14, 44], [30, 18, 44], [0, -24, 44], [60, -10, 30], [-56, -14, 30]], ['lemon', 'green2'], (i) => (i === 2 ? 1 : 0), 1);
    puffCluster(g, 1500, 868, [[0, 0, 40], [-30, 22, 30], [-20, -24, 28]], ['rose', 1], null, 1);
    puffCluster(g, 1338, 1006, [[0, 0, 28], [30, 4, 22], [-26, 6, 20]], ['green', 'green2'], null, 1);
    // flowers
    const fl = [[150, 1002, 0.42], [184, 990, 0.36], [216, 1004, 0.4], [96, 912, 0.34], [60, 1004, 0.4], [250, 1002, 0.3],
      [1400, 1004, 0.42], [1372, 990, 0.35], [1298, 1004, 0.36], [1250, 1006, 0.3], [1478, 1004, 0.38], [1430, 900, 0.34],
      [560, 1006, 0.26], [680, 1008, 0.24], [870, 1008, 0.26], [1010, 1006, 0.25]];
    fl.forEach(([x, y, s], i) => {
      const spr = N.flowerSpr[(i * 7 + 3) % N.flowerSpr.length];
      g.drawImage(spr, x - 40 * s, y - 150 * s, 80 * s, 150 * s);
    });
    for (let i = 0; i < 30; i++) {
      const x = R() < 0.5 ? R() * 260 : 1240 + R() * 260;
      grassTuft(g, x, 1000 - R() * 12, 1.2, R);
    }
  }

  // ---------------- stall ----------------
  function post(g, x, y, w, h) {
    g.fillStyle = hgrad(g, x, x + w, [[0, '#b47b4a'], [0.25, '#e8b47c'], [0.55, '#d79d64'], [1, '#a56c3e']]);
    rrect(g, x, y, w, h, 5);
    g.fill();
    g.strokeStyle = 'rgba(140,90,50,0.25)';
    g.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(x + 8 + i * 9, y + 10);
      g.bezierCurveTo(x + 10 + i * 9, y + h * 0.3, x + 6 + i * 9, y + h * 0.6, x + 9 + i * 9, y + h - 10);
      g.stroke();
    }
    g.fillStyle = hgrad(g, x - 6, x + w + 6, [[0, '#b47b4a'], [0.3, '#f0c08a'], [1, '#a56c3e']]);
    rrect(g, x - 6, y, w + 12, 16, 4);
    g.fill();
  }
  function wood(g, x, y, w, h, r) {
    g.fillStyle = vgrad(g, y, y + h, [[0, '#ecbf8a'], [0.5, '#d9a26a'], [1, '#bd844f']]);
    rrect(g, x, y, w, h, r);
    g.fill();
  }

  const TABCOL = ['#d9cdf1', '#c3d8f3', '#f4cde0', '#efe9f7', '#cdeadf', '#f8eac2'];
  Sc.TABCOL = TABCOL;
  Sc.tabs = [];
  function drawStall(g) {
    // back wall
    g.fillStyle = vgrad(g, 292, 760, [[0, '#8f684f'], [0.12, '#ad8263'], [0.5, '#c39672'], [1, '#d2a67e']]);
    g.fillRect(468, 292, 626, 468);
    for (let x = 476; x < 1090; x += 44) {
      g.fillStyle = 'rgba(110,72,48,0.22)';
      g.fillRect(x, 300, 2, 460);
      g.fillStyle = 'rgba(255,230,200,0.1)';
      g.fillRect(x + 2, 300, 2, 460);
    }
    // warm light spill
    const lg = g.createRadialGradient(715, 520, 40, 715, 520, 380);
    lg.addColorStop(0, 'rgba(255,225,190,0.35)');
    lg.addColorStop(1, 'rgba(255,225,190,0)');
    g.fillStyle = lg;
    g.fillRect(468, 292, 626, 468);
    // back pipes
    pipe(g, [[1012, 760], [1012, 560], [1040, 540], [1040, 330]], 16);
    gauge(g, 1040, 430, 20);
    pipe(g, [[506, 760], [506, 330]], 14);
    gauge(g, 506, 470, 17);
    pipe(g, [[800, 318], [934, 318], [934, 646], [902, 646]], 15);
    valve(g, 934, 470, 18);
    pipe(g, [[640, 300], [640, 286]], 13);
    pipe(g, [[790, 300], [790, 286]], 13);
    // posts
    post(g, 426, 282, 46, 482);
    post(g, 1094, 282, 46, 482);
    // beam
    wood(g, 418, 280, 732, 26, 5);
    // corbel swirls
    const cb = '#f2dcc2', ch = '#fff6ea', cl = '#c8a07c';
    g.save();
    g.shadowColor = 'rgba(90,50,30,0.35)';
    g.shadowBlur = 6;
    g.shadowOffsetY = 3;
    N.curl(g, 449, 350, 26, 1, cb, ch, cl, 1.7);
    N.curl(g, 497, 320, 16, -1, cb, ch, cl, 1.5);
    N.curl(g, 1117, 350, 26, -1, cb, ch, cl, 1.7);
    N.curl(g, 1069, 320, 16, 1, cb, ch, cl, 1.5);
    g.restore();
    // ---- roof ----
    const rb = [221, 211, 236], rh = [249, 246, 252], rl = [181, 168, 207];
    g.save();
    g.shadowColor = 'rgba(110,90,130,0.3)';
    g.shadowBlur = 14;
    g.shadowOffsetY = 6;
    g.beginPath();
    g.moveTo(252, 214);
    g.bezierCurveTo(246, 150, 292, 110, 364, 104);
    g.lineTo(944, 100);
    g.bezierCurveTo(1010, 104, 1022, 152, 1016, 212);
    g.closePath();
    g.fillStyle = vgrad(g, 98, 216, [[0, N.rgba(rh)], [0.6, N.rgba(rb)], [1, N.rgba(N.mixc(rb, rl, 0.4))]]);
    g.fill();
    g.restore();
    // roof soft vertical folds
    for (let x = 320; x < 980; x += 48) {
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath();
      g.ellipse(x, 160, 10, 46, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(160,140,190,0.10)';
      g.beginPath();
      g.ellipse(x + 22, 165, 8, 42, 0, 0, TAU);
      g.fill();
    }
    // top frosting mounds (one union fill → soft continuous ridge)
    g.beginPath();
    for (let x = 330, i = 0; x <= 960; x += 40, i++) {
      const r = 24 + (i % 3) * 5;
      const y = 112 + Math.sin(i * 1.7) * 3;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
    g.fillStyle = vgrad(g, 84, 140, [[0, N.rgba(rh)], [0.55, N.rgba(N.mixc(rb, rh, 0.4))], [1, N.rgba(rb)]]);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 2.5;
    for (let x = 330, i = 0; x <= 960; x += 40, i++) {
      const r = 24 + (i % 3) * 5;
      const y = 112 + Math.sin(i * 1.7) * 3;
      g.beginPath();
      g.arc(x, y, r - 4, Math.PI * 1.15, Math.PI * 1.6);
      g.stroke();
    }
    // rolled lower lip (union fill, soft scallops)
    g.save();
    g.shadowColor = 'rgba(110,90,140,0.35)';
    g.shadowBlur = 10;
    g.shadowOffsetY = 6;
    g.beginPath();
    for (let x = 268, i = 0; x <= 1004; x += 30, i++) {
      const y = 198 + Math.sin(i * 0.9) * 2;
      g.moveTo(x + 25, y);
      g.arc(x, y, 25, 0, TAU);
    }
    g.fillStyle = vgrad(g, 172, 224, [[0, N.rgba(rh)], [0.45, N.rgba(rb)], [1, N.rgba(N.mixc(rb, rl, 0.65))]]);
    g.fill();
    g.restore();
    for (let x = 268, i = 0; x <= 1004; x += 30, i++) {
      const y = 198 + Math.sin(i * 0.9) * 2;
      g.strokeStyle = 'rgba(255,255,255,0.6)';
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(x, y, 19, Math.PI * 1.15, Math.PI * 1.75);
      g.stroke();
      g.strokeStyle = N.rgba(rl, 0.35);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y + 1, 22, Math.PI * 0.2, Math.PI * 0.8);
      g.stroke();
    }
    // corner curls & top ornaments
    const cB = N.rgba(rb), cH = N.rgba(rh), cL = N.rgba(rl);
    g.save();
    g.shadowColor = 'rgba(110,90,130,0.35)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    N.curl(g, 262, 194, 36, -1, cB, cH, cL, 1.8);
    N.curl(g, 1008, 190, 36, 1, cB, cH, cL, 1.8);
    N.curl(g, 668, 88, 22, 1, cB, cH, cL, 1.6);
    N.curl(g, 700, 80, 15, -1, cB, cH, cL, 1.5);
    N.curl(g, 880, 92, 18, 1, cB, cH, cL, 1.6);
    g.restore();
    // ---- valance tabs ----
    let ti = 0;
    for (let x = 272; x < 1000; x += 52) {
      const w = 50, top = 214, bot = 268;
      const col = N.hex(TABCOL[ti % TABCOL.length]);
      const hi = N.mixc(col, [255, 255, 255], 0.55), lo = N.mixc(col, [120, 100, 140], 0.28);
      g.fillStyle = 'rgba(100,70,90,0.18)';
      g.beginPath();
      g.ellipse(x + w / 2 + 2, bot + 26, w * 0.45, 8, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x + w, top);
      g.lineTo(x + w, bot);
      g.ellipse(x + w / 2, bot, w / 2, 24, 0, 0, Math.PI);
      g.closePath();
      g.fillStyle = vgrad(g, top, bot + 24, [[0, N.rgba(lo)], [0.18, N.rgba(col)], [0.65, N.rgba(N.mixc(col, hi, 0.4))], [1, N.rgba(N.mixc(col, lo, 0.4))]]);
      g.fill();
      g.fillStyle = N.rgba(hi, 0.55);
      rrect(g, x + 6, top + 10, 7, bot - top + 6, 3.5);
      g.fill();
      g.fillStyle = N.rgba(lo, 0.35);
      g.fillRect(x + w - 5, top, 5, bot - top);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x + w / 2, bot, w / 2 - 4, 20, 0, 0.35, Math.PI - 0.35);
      g.stroke();
      Sc.tabs.push({ x: x + w / 2, y: bot + 6, i: ti });
      ti++;
    }
    // trim band
    g.fillStyle = vgrad(g, 206, 220, [[0, N.rgba(N.mixc(rb, rl, 0.6))], [1, N.rgba(rb)]]);
    g.fillRect(262, 208, 748, 9);
  }

  // ---------------- machine base (copper bowl) ----------------
  function drawMachineBase(g) {
    const { x: cx, y: rimY, rx, ry } = L.rim;
    const bot = 720;
    // legs
    [600, 715, 830].forEach((x) => {
      g.fillStyle = hgrad(g, x - 11, x + 11, COPPER);
      g.fillRect(x - 10, bot - 8, 20, 40);
      g.fillStyle = hgrad(g, x - 20, x + 20, COPPER);
      g.beginPath();
      g.ellipse(x, 750, 21, 7, 0, 0, TAU);
      g.fill();
    });
    // bowl body
    g.beginPath();
    g.moveTo(cx + rx, rimY);
    g.bezierCurveTo(cx + rx, rimY + 62, cx + rx * 0.74, bot, cx + rx * 0.52, bot);
    g.lineTo(cx - rx * 0.52, bot);
    g.bezierCurveTo(cx - rx * 0.74, bot, cx - rx, rimY + 62, cx - rx, rimY);
    g.ellipse(cx, rimY, rx, ry, 0, Math.PI, 0, true);
    g.closePath();
    g.fillStyle = hgrad(g, cx - rx, cx + rx, COPPER);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = vgrad(g, rimY, bot, [[0, 'rgba(255,230,190,0.15)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(80,40,20,0.3)']]);
    g.fillRect(cx - rx, rimY - 10, rx * 2, bot - rimY + 10);
    // bands with rivets
    [[30, 0.97], [80, 0.8]].forEach(([dy, k]) => {
      g.strokeStyle = 'rgba(110,60,30,0.6)';
      g.lineWidth = 9;
      g.beginPath();
      g.ellipse(cx, rimY + dy, rx * k, ry * 0.9, 0, 0.05, Math.PI - 0.05);
      g.stroke();
      g.strokeStyle = 'rgba(255,214,160,0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(cx, rimY + dy - 5, rx * k, ry * 0.9, 0, 0.1, Math.PI - 0.1);
      g.stroke();
      for (let a = 0.18; a < Math.PI - 0.1; a += 0.2) {
        const px = cx + Math.cos(a) * rx * k, py = rimY + dy + Math.sin(a) * ry * 0.9;
        g.fillStyle = '#8c552f';
        g.beginPath();
        g.arc(px, py, 2.6, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(255,225,180,0.8)';
        g.beginPath();
        g.arc(px - 0.8, py - 0.9, 1, 0, TAU);
        g.fill();
      }
    });
    g.restore();
    // rim front half (torus)
    g.beginPath();
    g.ellipse(cx, rimY, rx + 9, ry + 7, 0, Math.PI, 0, true);
    g.ellipse(cx, rimY, rx - 7, ry - 5, 0, 0, Math.PI, false);
    g.closePath();
    g.fillStyle = hgrad(g, cx - rx, cx + rx, [[0, '#8a552f'], [0.25, '#f7cf98'], [0.45, '#e8b273'], [0.8, '#b87843'], [1, '#7d4a28']]);
    g.fill();
    g.strokeStyle = 'rgba(255,240,210,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(cx, rimY + 2, rx + 2, ry + 2, 0, 0.3, Math.PI - 0.3);
    g.stroke();
    // porthole ring
    const P = L.porthole;
    const pg = g.createRadialGradient(P.x - 8, P.y - 10, 2, P.x, P.y, P.r + 10);
    pg.addColorStop(0, '#fff0c8');
    pg.addColorStop(0.6, '#d8a060');
    pg.addColorStop(1, '#7d4a28');
    g.fillStyle = pg;
    g.beginPath();
    g.arc(P.x, P.y, P.r + 9, 0, TAU);
    g.fill();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      g.fillStyle = '#8c552f';
      g.beginPath();
      g.arc(P.x + Math.cos(a) * (P.r + 5), P.y + Math.sin(a) * (P.r + 5), 1.8, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#4a3040';
    g.beginPath();
    g.arc(P.x, P.y, P.r, 0, TAU);
    g.fill();
    // side swirl plates
    twinSwirl(g, 610, 690, 0.45);
    twinSwirl(g, 822, 690, 0.45);
  }

  // ---------------- counter ----------------
  function drawCounter(g) {
    const C = L.counter, P = L.platform;
    // platform (raised right)
    g.fillStyle = vgrad(g, P.top - 6, P.top + 12, [[0, '#f0c896'], [1, '#dcab76']]);
    rrect(g, P.x0, P.top - 6, P.x1 - P.x0, 18, 5);
    g.fill();
    g.fillStyle = vgrad(g, P.top + 12, C.top, [[0, '#c99460'], [1, '#b17b49']]);
    g.fillRect(P.x0 + 3, P.top + 12, P.x1 - P.x0 - 6, C.top - P.top - 12);
    for (let x = P.x0 + 40; x < P.x1; x += 70) twinSwirl(g, x, P.top + 30, 0.35);
    // left rack stand (behind jars)
    g.fillStyle = vgrad(g, 640, 752, [[0, '#d7a46e'], [1, '#b97f4c']]);
    rrect(g, 316, 646, 222, 106, 6);
    g.fill();
    g.fillStyle = vgrad(g, 640, 656, [[0, '#f1c994'], [1, '#d8a46e']]);
    rrect(g, 312, 640, 230, 16, 5);
    g.fill();
    // right rack holders
    g.fillStyle = vgrad(g, 690, 704, [[0, '#f1c994'], [1, '#d6a16a']]);
    rrect(g, 980, 688, 336, 16, 5);
    g.fill();
    // main top surface
    g.fillStyle = vgrad(g, C.top - 2, C.front, [[0, '#f1c896'], [1, '#e0ae78']]);
    g.beginPath();
    g.moveTo(C.L + 6, C.top - 2);
    g.lineTo(C.R - 6, C.top - 2);
    g.quadraticCurveTo(C.R + 2, C.top - 2, C.R + 2, C.top + 8);
    g.lineTo(C.R + 2, C.front);
    g.lineTo(C.L - 2, C.front);
    g.lineTo(C.L - 2, C.top + 8);
    g.quadraticCurveTo(C.L - 2, C.top - 2, C.L + 6, C.top - 2);
    g.fill();
    g.fillStyle = 'rgba(255,240,215,0.7)';
    g.fillRect(C.L, C.front - 3, C.R - C.L, 2);
    // front rack holder
    g.fillStyle = vgrad(g, 738, 754, [[0, '#f1c994'], [1, '#d6a16a']]);
    rrect(g, 968, 738, 350, 15, 5);
    g.fill();
    // front face
    g.save();
    g.shadowColor = 'rgba(90,50,40,0.25)';
    g.shadowBlur = 12;
    g.shadowOffsetY = 6;
    g.fillStyle = vgrad(g, C.front, C.bot, [[0, '#dba670'], [0.5, '#c88f5a'], [1, '#ad7444']]);
    rrect(g, C.L - 2, C.front, C.R - C.L + 4, C.bot - C.front, 7);
    g.fill();
    g.restore();
    // panels
    const panels = [[C.L + 12, 330], [C.L + 352, 330], [C.L + 692, 404]];
    panels.forEach(([x, w]) => {
      g.fillStyle = 'rgba(255,225,185,0.12)';
      rrect(g, x, C.front + 14, w, C.bot - C.front - 30, 10);
      g.fill();
      g.strokeStyle = 'rgba(120,70,35,0.12)';
      g.lineWidth = 1.5;
      g.stroke();
      g.strokeStyle = 'rgba(255,235,205,0.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + 10, C.front + 15.5);
      g.lineTo(x + w - 10, C.front + 15.5);
      g.stroke();
    });
    // grain
    g.strokeStyle = 'rgba(130,80,40,0.12)';
    g.lineWidth = 1;
    const R = N.rng(5);
    for (let i = 0; i < 30; i++) {
      const y = C.front + 10 + R() * (C.bot - C.front - 20);
      const x = C.L + R() * (C.R - C.L - 200);
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + 50, y - 3, x + 100, y + 3, x + 160, y);
      g.stroke();
    }
    // carvings
    twinSwirl(g, 520, 842, 1.05);
    twinSwirl(g, 945, 848, 1.1);
    twinSwirl(g, 1205, 840, 0.9);
    // static gears on face
    [[336, 836, 25, 0], [700, 868, 19, 1], [1268, 860, 20, 1], [1080, 830, 14, 0]].forEach(([x, y, r, t]) => {
      g.save();
      g.shadowColor = 'rgba(80,40,20,0.35)';
      g.shadowBlur = 4;
      g.shadowOffsetY = 2;
      g.drawImage(N.gearSpr[t], x - r, y - r, r * 2, r * 2);
      g.restore();
    });
    // bottom lip
    g.fillStyle = 'rgba(110,65,35,0.35)';
    g.fillRect(C.L + 4, C.bot - 6, C.R - C.L - 8, 5);
  }

  // ---------------- vignette ----------------
  function buildVignette() {
    const c = N.canvas(300, 200);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(150, 92, 60, 150, 100, 190);
    gr.addColorStop(0, 'rgba(120,80,120,0)');
    gr.addColorStop(0.7, 'rgba(120,80,120,0.05)');
    gr.addColorStop(1, 'rgba(110,70,120,0.22)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 300, 200);
    return c;
  }

  Sc.bgPoles = [[152, 424, 640], [290, 440, 600], [420, 462, 600], [1242, 462, 600], [1372, 446, 640], [1486, 424, 650]];
  Sc.bgBunting = [
    { a: [-10, 412], b: [152, 424], sag: 14 },
    { a: [152, 424], b: [290, 440], sag: 13 },
    { a: [290, 440], b: [420, 462], sag: 12 },
    { a: [1130, 474], b: [1242, 462], sag: 10 },
    { a: [1242, 462], b: [1372, 446], sag: 13 },
    { a: [1372, 446], b: [1486, 424], sag: 13 },
    { a: [1486, 424], b: [1520, 420], sag: 3 },
  ];

  Sc.build = function (S) {
    Sc.lights = [];
    Sc.stones = [];
    Sc.tabs = [];
    const out = {};
    out.bg = layer(0, 280, 1500, 830, S, drawBG);
    out.ground = layer(0, 640, 1500, 1000, S, drawGround);
    out.stall = layer(232, 60, 1150, 766, S, drawStall);
    out.machine = layer(500, 570, 940, 762, S, drawMachineBase);
    out.counter = layer(196, 680, 1340, 930, S, drawCounter);
    out.fg = layer(-10, 800, 1510, 1000, S, drawFG);
    out.vignette = buildVignette();
    // stall light bulbs (under awning string)
    return out;
  };
})();
