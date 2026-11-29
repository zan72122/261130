/* わたあめ工場 — util: math, colors, procedural sprites */
(function () {
  'use strict';
  const N = (window.N11 = window.N11 || {});
  const TAU = Math.PI * 2;
  N.TAU = TAU;
  N.W = 1500;
  N.H = 1000;

  N.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  N.lerp = (a, b, t) => a + (b - a) * t;
  N.smooth = (t) => { t = N.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  N.rand = (a, b) => a + Math.random() * (b - a);
  N.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  N.pick = (a) => a[Math.floor(Math.random() * a.length)];
  N.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  N.angWrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  N.hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  N.rng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  N.ease = {
    outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  };
  N.hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  N.mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  N.rgba = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')';
  N.canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  // ---- sugar colors: 0 white,1 pink,2 blue,3 lavender,4 yellow,5 mint,6 peach
  N.SUG = [
    { base: '#fbf2f6', hi: '#ffffff', lo: '#d6c6d9' },
    { base: '#f7b2d0', hi: '#fde6f1', lo: '#dc82ab' },
    { base: '#a7c5f2', hi: '#e6effd', lo: '#7696d4' },
    { base: '#c5afee', hi: '#efe7fd', lo: '#9880d2' },
    { base: '#fbe099', hi: '#fff8dc', lo: '#e0b552' },
    { base: '#ade5ca', hi: '#e6faf0', lo: '#74c29e' },
    { base: '#fbc19f', hi: '#ffe9dc', lo: '#e7936c' },
  ];
  N.SUGRGB = N.SUG.map((c) => ({ base: N.hex(c.base), hi: N.hex(c.hi), lo: N.hex(c.lo) }));
  N.XCOL = {
    cream: { base: '#fff8f1', hi: '#ffffff', lo: '#e3d4c6' },
    green: { base: '#a6d69f', hi: '#e0f4d8', lo: '#6fae74' },
    green2: { base: '#c0e3a6', hi: '#f0fae4', lo: '#86bf79' },
    rose: { base: '#f6bdd2', hi: '#fde8f0', lo: '#de8fb0' },
    rain: { base: '#cdc8de', hi: '#f2f0f8', lo: '#9d97b8' },
    lemon: { base: '#e6eaa4', hi: '#fbfbe2', lo: '#c0c477' },
    lilac: { base: '#dcc6ee', hi: '#f6eefd', lo: '#b49ad6' },
  };
  N.FLOWERCOL = ['#f6a6c6', '#9dbef0', '#c3a6f0', '#fbd567', '#fffaf4', '#fbb48e'];

  // ---------------- puff sprite (cotton candy / cloud lump) ----------------
  function paintPuff(g, S, col, variant, seed) {
    const R = N.rng(seed);
    const c = S / 2;
    const rad = S * 0.3;
    const base = N.hex(col.base), hi = N.hex(col.hi), lo = N.hex(col.lo);
    const dense = variant === 2;
    const bm = dense ? N.mixc(base, lo, 0.28) : base;
    // very soft outer glow
    const og = g.createRadialGradient(c, c, rad * 0.7, c, c, rad * 1.42);
    og.addColorStop(0, N.rgba(N.mixc(bm, hi, 0.3), dense ? 0.12 : 0.3));
    og.addColorStop(1, N.rgba(N.mixc(bm, hi, 0.3), 0));
    g.fillStyle = og;
    g.beginPath();
    g.arc(c, c, rad * 1.42, 0, TAU);
    g.fill();
    // many soft overlapping blobs → fluffy silhouette with gentle bumps
    const nb = dense ? 16 : 30;
    const blobs = [];
    for (let i = 0; i < nb; i++) {
      const a = R() * TAU;
      const d = Math.sqrt(R()) * rad * (dense ? 0.5 : 0.66);
      blobs.push([c + Math.cos(a) * d, c + Math.sin(a) * d * 0.9, rad * (0.34 + R() * 0.24)]);
    }
    blobs.sort((p, q) => q[1] - p[1]);
    for (const [x, y, r] of blobs) {
      const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.38, r * 0.05, x, y, r);
      gr.addColorStop(0, N.rgba(N.mixc(hi, bm, 0.42), 1));
      gr.addColorStop(0.55, N.rgba(bm, 1));
      gr.addColorStop(0.82, N.rgba(N.mixc(bm, lo, 0.22), 0.92));
      gr.addColorStop(1, N.rgba(N.mixc(bm, lo, 0.3), 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    g.globalCompositeOperation = 'source-atop';
    const sh = g.createRadialGradient(c - rad * 0.45, c - rad * 0.55, rad * 0.1, c, c, rad * 1.4);
    sh.addColorStop(0, 'rgba(255,255,255,0.3)');
    sh.addColorStop(0.45, 'rgba(255,255,255,0.05)');
    sh.addColorStop(0.75, N.rgba(lo, 0.08));
    sh.addColorStop(1, N.rgba(lo, 0.42));
    g.fillStyle = sh;
    g.fillRect(0, 0, S, S);
    if (variant === 1) {
      // soft rolled swirl: shaded groove + highlighted ridge
      const turns = 1.65, a0 = R() * TAU;
      const sx = c - rad * 0.06, sy = c - rad * 0.08;
      const spiral = (off, k1) => {
        g.beginPath();
        for (let k = 0; k <= 80; k++) {
          const tt = k / 80;
          const ang = a0 + tt * turns * TAU;
          const rr = rad * 0.05 + tt * rad * k1 + off;
          const x = sx + Math.cos(ang) * rr, y = sy + Math.sin(ang) * rr * 0.92;
          if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
      };
      g.lineCap = 'round';
      g.save();
      g.shadowColor = N.rgba(lo, 0.5);
      g.shadowBlur = rad * 0.18;
      spiral(0, 0.8);
      g.strokeStyle = N.rgba(lo, 0.3);
      g.lineWidth = rad * 0.13;
      g.stroke();
      g.restore();
      g.save();
      g.shadowColor = N.rgba(hi, 1);
      g.shadowBlur = rad * 0.16;
      spiral(rad * 0.15, 0.74);
      g.strokeStyle = N.rgba(hi, 0.32);
      g.lineWidth = rad * 0.15;
      g.stroke();
      g.restore();
    }
    // inner fibers
    g.lineCap = 'round';
    const fib = dense ? 60 : 240;
    for (let i = 0; i < fib; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * rad * 1.05;
      const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d;
      const len = S * (0.025 + R() * 0.06), ang = a + Math.PI / 2 + (R() - 0.5) * 1.2, bend = (R() - 0.5) * 1.6;
      g.strokeStyle = R() < 0.75 ? N.rgba(hi, 0.12 + R() * 0.2) : N.rgba(lo, 0.08 + R() * 0.1);
      g.lineWidth = S * (0.0025 + R() * 0.0035);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(ang + bend) * len * 0.6, y + Math.sin(ang + bend) * len * 0.6, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    // wispy edge fibers that escape the silhouette
    const wisp = dense ? 30 : 110;
    for (let i = 0; i < wisp; i++) {
      const a = R() * TAU;
      const d = rad * (0.85 + R() * 0.25);
      const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.95;
      const ang = a + (R() < 0.5 ? 1 : -1) * (0.9 + R() * 0.6);
      const len = S * (0.03 + R() * 0.06);
      const lit = 0.5 + 0.5 * Math.cos(a + 2.3);
      g.strokeStyle = N.rgba(N.mixc(N.mixc(bm, lo, 0.25), hi, lit * 0.8), 0.18 + R() * 0.25);
      g.lineWidth = S * (0.003 + R() * 0.004);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(ang + 0.5) * len * 0.5, y + Math.sin(ang + 0.5) * len * 0.5, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }
  }

  N.spr = {};
  N.devScale = 1;
  const PUFF_KEYS = [0, 1, 2, 3, 4, 5, 6, 'cream', 'green', 'green2', 'rose', 'rain', 'lemon', 'lilac'];

  function makeFlower(type, colHex, seed) {
    const R = N.rng(seed);
    const w = 80, h = 150;
    const c = N.canvas(w, h);
    const g = c.getContext('2d');
    const col = N.hex(colHex);
    const hi = N.mixc(col, [255, 255, 255], 0.55), lo = N.mixc(col, [120, 80, 120], 0.22);
    const hx = 40, hy = 38;
    // stem
    g.strokeStyle = '#7fbf7a';
    g.lineWidth = 4.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hx, hy + 10);
    g.quadraticCurveTo(hx + (R() - 0.5) * 16, hy + 60, 40, h - 2);
    g.stroke();
    // leaves
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const ly = hy + 55 + i * 22;
      g.save();
      g.translate(40, ly);
      g.rotate(s * (0.7 + R() * 0.3));
      const lg = g.createLinearGradient(0, -6, 0, 6);
      lg.addColorStop(0, '#b9e3a8');
      lg.addColorStop(1, '#78b872');
      g.fillStyle = lg;
      g.beginPath();
      g.ellipse(s * 13, 0, 15, 6, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    g.save();
    g.translate(hx, hy);
    if (type === 0) {
      // daisy
      const n = 9;
      for (let i = 0; i < n; i++) {
        g.save();
        g.rotate((i / n) * TAU + R() * 0.1);
        const pg = g.createLinearGradient(0, 0, 0, -30);
        pg.addColorStop(0, N.rgba(lo));
        pg.addColorStop(0.4, N.rgba(col));
        pg.addColorStop(1, N.rgba(hi));
        g.fillStyle = pg;
        g.beginPath();
        g.ellipse(0, -16, 7, 16, 0, 0, TAU);
        g.fill();
        g.restore();
      }
      const cg = g.createRadialGradient(-3, -3, 1, 0, 0, 10);
      cg.addColorStop(0, '#fff3b0');
      cg.addColorStop(1, '#f2b640');
      g.fillStyle = cg;
      g.beginPath();
      g.arc(0, 0, 9, 0, TAU);
      g.fill();
    } else if (type === 1) {
      // five petal round
      for (let i = 0; i < 5; i++) {
        g.save();
        g.rotate((i / 5) * TAU);
        const pg = g.createRadialGradient(0, -14, 2, 0, -14, 16);
        pg.addColorStop(0, N.rgba(hi));
        pg.addColorStop(0.7, N.rgba(col));
        pg.addColorStop(1, N.rgba(lo));
        g.fillStyle = pg;
        g.beginPath();
        g.arc(0, -14, 14, 0, TAU);
        g.fill();
        g.restore();
      }
      const cg = g.createRadialGradient(-2, -2, 1, 0, 0, 8);
      cg.addColorStop(0, '#fffbe0');
      cg.addColorStop(1, '#f5c860');
      g.fillStyle = cg;
      g.beginPath();
      g.arc(0, 0, 7, 0, TAU);
      g.fill();
    } else {
      // tulip
      const pg = g.createLinearGradient(-18, -20, 18, 18);
      pg.addColorStop(0, N.rgba(hi));
      pg.addColorStop(0.5, N.rgba(col));
      pg.addColorStop(1, N.rgba(lo));
      g.fillStyle = pg;
      g.beginPath();
      g.moveTo(-17, -16);
      g.quadraticCurveTo(-8, -6, 0, -20);
      g.quadraticCurveTo(8, -6, 17, -16);
      g.quadraticCurveTo(20, 16, 0, 16);
      g.quadraticCurveTo(-20, 16, -17, -16);
      g.fill();
      g.fillStyle = N.rgba(hi, 0.6);
      g.beginPath();
      g.ellipse(-7, -2, 4, 9, -0.2, 0, TAU);
      g.fill();
    }
    g.restore();
    return c;
  }

  function makeGear(S, teeth) {
    const c = N.canvas(S, S);
    const g = c.getContext('2d');
    const cx = S / 2, R = S * 0.47, r0 = S * 0.38;
    g.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * TAU;
      const d = (TAU / teeth);
      const pts = [[a - d * 0.32, r0], [a - d * 0.2, R], [a + d * 0.2, R], [a + d * 0.32, r0]];
      pts.forEach(([aa, rr], k) => {
        const x = cx + Math.cos(aa) * rr, y = cx + Math.sin(aa) * rr;
        if (i === 0 && k === 0) g.moveTo(x, y); else g.lineTo(x, y);
      });
    }
    g.closePath();
    const gr = g.createRadialGradient(cx - S * 0.15, cx - S * 0.18, S * 0.05, cx, cx, S * 0.5);
    gr.addColorStop(0, '#ffe2b0');
    gr.addColorStop(0.4, '#dba060');
    gr.addColorStop(0.8, '#b07040');
    gr.addColorStop(1, '#8a5430');
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = 'rgba(110,60,30,0.6)';
    g.lineWidth = S * 0.015;
    g.stroke();
    // inner recess
    g.fillStyle = 'rgba(120,70,35,0.35)';
    g.beginPath();
    g.arc(cx, cx, S * 0.29, 0, TAU);
    g.fill();
    const ig = g.createRadialGradient(cx - S * 0.08, cx - S * 0.1, 2, cx, cx, S * 0.26);
    ig.addColorStop(0, '#f6c58a');
    ig.addColorStop(1, '#b8763f');
    g.fillStyle = ig;
    g.beginPath();
    g.arc(cx, cx, S * 0.25, 0, TAU);
    g.fill();
    // holes
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      g.fillStyle = '#8f5a33';
      g.beginPath();
      g.arc(cx + Math.cos(a) * S * 0.16, cx + Math.sin(a) * S * 0.16, S * 0.045, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,220,170,0.4)';
      g.beginPath();
      g.arc(cx + Math.cos(a) * S * 0.16 + 1, cx + Math.sin(a) * S * 0.16 + 1.5, S * 0.02, 0, TAU);
      g.fill();
    }
    const hg = g.createRadialGradient(cx - S * 0.03, cx - S * 0.03, 1, cx, cx, S * 0.08);
    hg.addColorStop(0, '#fff0cf');
    hg.addColorStop(1, '#a8683a');
    g.fillStyle = hg;
    g.beginPath();
    g.arc(cx, cx, S * 0.075, 0, TAU);
    g.fill();
    // rim highlight
    g.strokeStyle = 'rgba(255,236,200,0.55)';
    g.lineWidth = S * 0.02;
    g.beginPath();
    g.arc(cx, cx, S * 0.34, Math.PI * 1.05, Math.PI * 1.55);
    g.stroke();
    return c;
  }

  function makeGlow(S, rgb) {
    const c = N.canvas(S, S);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, N.rgba(rgb, 1));
    gr.addColorStop(0.25, N.rgba(rgb, 0.55));
    gr.addColorStop(0.6, N.rgba(rgb, 0.15));
    gr.addColorStop(1, N.rgba(rgb, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    return c;
  }

  function makeSparkle(S) {
    const c = N.canvas(S, S);
    const g = c.getContext('2d');
    const m = S / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.3, 'rgba(255,250,255,0.25)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#ffffff';
    g.beginPath();
    const r = m * 0.95, w = m * 0.12;
    g.moveTo(m, m - r);
    g.quadraticCurveTo(m + w, m - w, m + r, m);
    g.quadraticCurveTo(m + w, m + w, m, m + r);
    g.quadraticCurveTo(m - w, m + w, m - r, m);
    g.quadraticCurveTo(m - w, m - w, m, m - r);
    g.fill();
    return c;
  }

  function makeHeart(S, colA, colB) {
    const c = N.canvas(S, S);
    const g = c.getContext('2d');
    g.translate(S / 2, S / 2 + S * 0.05);
    const s = S * 0.42;
    g.beginPath();
    g.moveTo(0, s * 0.85);
    g.bezierCurveTo(-s * 1.25, s * 0.05, -s * 0.75, -s * 0.95, 0, -s * 0.38);
    g.bezierCurveTo(s * 0.75, -s * 0.95, s * 1.25, s * 0.05, 0, s * 0.85);
    const gr = g.createRadialGradient(-s * 0.35, -s * 0.4, 1, 0, 0, s * 1.2);
    gr.addColorStop(0, colA);
    gr.addColorStop(1, colB);
    g.fillStyle = gr;
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.beginPath();
    g.ellipse(-s * 0.42, -s * 0.38, s * 0.16, s * 0.1, -0.6, 0, TAU);
    g.fill();
    return c;
  }

  function makeSugarFill(colIdx, w, h) {
    const c = N.canvas(w, h);
    const g = c.getContext('2d');
    const col = N.SUGRGB[colIdx];
    const R = N.rng(colIdx * 91 + 7);
    const lg = g.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, N.rgba(N.mixc(col.base, col.lo, 0.35)));
    lg.addColorStop(0.35, N.rgba(N.mixc(col.base, col.hi, 0.35)));
    lg.addColorStop(1, N.rgba(N.mixc(col.base, col.lo, 0.45)));
    g.fillStyle = lg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h * 0.12; i++) {
      const r = R();
      g.fillStyle = r < 0.4 ? 'rgba(255,255,255,0.75)' : r < 0.75 ? N.rgba(col.lo, 0.5) : N.rgba(col.hi, 0.9);
      const s = 0.6 + R() * 1.4;
      g.fillRect(R() * w, R() * h, s, s);
    }
    return c;
  }

  function makeRainbowFill(w, h) {
    const c = N.canvas(w, h);
    const g = c.getContext('2d');
    const R = N.rng(77);
    const cols = [1, 6, 4, 5, 2, 3];
    const bh = h / cols.length;
    cols.forEach((ci, i) => {
      g.fillStyle = N.rgba(N.SUGRGB[ci].base);
      g.beginPath();
      g.moveTo(0, i * bh + 4);
      for (let x = 0; x <= w; x += 6) g.lineTo(x, i * bh + Math.sin(x * 0.2 + i) * 3);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.fill();
    });
    for (let i = 0; i < w * h * 0.12; i++) {
      g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.3)';
      g.fillRect(R() * w, R() * h, 1.2, 1.2);
    }
    return c;
  }

  N.buildSprites = function () {
    for (const k of PUFF_KEYS) {
      const col = typeof k === 'number' ? N.SUG[k] : N.XCOL[k];
      const seedBase = typeof k === 'number' ? k * 31 + 5 : k.length * 53 + k.charCodeAt(0);
      N.spr[k] = [0, 1, 2].map((v) => {
        const L = N.canvas(192, 192);
        paintPuff(L.getContext('2d'), 192, col, v, seedBase * 17 + v * 7 + 3);
        const Sm = N.canvas(64, 64);
        Sm.getContext('2d').drawImage(L, 0, 0, 64, 64);
        return { L, S: Sm };
      });
    }
    N.flowerSpr = [];
    for (let t = 0; t < 3; t++) {
      for (let ci = 0; ci < N.FLOWERCOL.length; ci++) N.flowerSpr.push(makeFlower(t, N.FLOWERCOL[ci], t * 13 + ci * 7 + 1));
    }
    N.gearSpr = [makeGear(160, 10), makeGear(160, 14)];
    N.glowSpr = makeGlow(64, [255, 236, 200]);
    N.glowPink = makeGlow(64, [255, 200, 230]);
    N.glowWhite = makeGlow(64, [255, 255, 255]);
    N.sparkSpr = makeSparkle(48);
    N.heartSpr = makeHeart(48, '#ffd3e4', '#f07aa8');
    N.sugarFill = [];
    for (let i = 0; i < 7; i++) N.sugarFill.push(makeSugarFill(i, 64, 100));
    N.rainbowFill = makeRainbowFill(64, 100);
  };

  // draw a puff of visual body radius r centered at x,y
  N.puff = function (g, key, variant, x, y, r, rot, alpha, flip) {
    const sp = N.spr[key][variant];
    const D = r / 0.3;
    const img = D * N.devScale < 70 ? sp.S : sp.L;
    if (alpha !== undefined && alpha < 1) g.globalAlpha = alpha;
    if (rot || flip) {
      g.save();
      g.translate(x, y);
      if (rot) g.rotate(rot);
      if (flip) g.scale(-1, 1);
      g.drawImage(img, -D / 2, -D / 2, D, D);
      g.restore();
    } else {
      g.drawImage(img, x - D / 2, y - D / 2, D, D);
    }
    if (alpha !== undefined && alpha < 1) g.globalAlpha = 1;
  };

  // smooth curve through points (Catmull-Rom → bezier), path continues from current point
  N.smoothThrough = function (g, pts, moveFirst) {
    if (moveFirst) g.moveTo(pts[0][0], pts[0][1]);
    else g.lineTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      g.bezierCurveTo(c1x, c1y, c2x, c2y, p2[0], p2[1]);
    }
  };

  // rolled frosting curl (crisp)
  N.curl = function (g, x, y, r, dir, base, hi, lo, turns) {
    turns = turns || 1.6;
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, hi);
    gr.addColorStop(0.6, base);
    gr.addColorStop(1, lo);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    const sp = (off, k1) => {
      g.beginPath();
      for (let k = 0; k <= 60; k++) {
        const tt = k / 60;
        const a = -Math.PI / 2 + dir * tt * turns * TAU;
        const rr = r * 0.1 + tt * r * k1 + off;
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
    };
    g.save();
    g.lineCap = 'round';
    sp(0, 0.78);
    g.strokeStyle = lo;
    g.globalAlpha = 0.6;
    g.lineWidth = r * 0.1;
    g.stroke();
    g.translate(-r * 0.05, -r * 0.07);
    sp(r * 0.14, 0.72);
    g.strokeStyle = hi;
    g.globalAlpha = 0.75;
    g.lineWidth = r * 0.12;
    g.stroke();
    g.restore();
  };
})();
