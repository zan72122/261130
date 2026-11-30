// watercolor.js — Procedural Watercolor Storybook Art & Sprite Engine
// Renders genuine wet-on-wet watercolor textures, pigment pooling, paper grain,
// ragged wet-edge storybook margins, and hand-inked sprites onto offscreen canvases.

(function (global) {
  'use strict';

  const WC = {};

  // Deterministic PRNG for organic hand-crafted variation
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  WC.mulberry32 = mulberry32;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  WC.makeCanvas = makeCanvas;

  // Color helpers
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(rgb, a) {
    return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${a.toFixed(3)})`;
  }
  function mixRgb(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
  }
  function darkenRgb(rgb, f) {
    return [rgb[0] * (1 - f), rgb[1] * (1 - f), rgb[2] * (1 - f)];
  }
  function lightenRgb(rgb, f) {
    return [
      rgb[0] + (255 - rgb[0]) * f,
      rgb[1] + (255 - rgb[1]) * f,
      rgb[2] + (255 - rgb[2]) * f,
    ];
  }
  WC.hexToRgb = hexToRgb;
  WC.rgba = rgba;
  WC.mixRgb = mixRgb;
  WC.darkenRgb = darkenRgb;
  WC.lightenRgb = lightenRgb;

  // Concept-faithful storybook watercolor palette
  WC.PALETTE = {
    paper: '#f1ead8',
    paperWarm: '#e9dec7',
    ink: '#3f3126',
    inkSoft: '#59483b',
    balloons: [
      { name: 'vermilion', base: '#c95348', light: '#e88b7b', deep: '#8e2d29', stripe: '#f2e4cc' },
      { name: 'ochre',     base: '#e1b14c', light: '#f6dc8d', deep: '#a87424', stripe: '#f5ebd1' },
      { name: 'slateBlue', base: '#4c7399', light: '#87acc9', deep: '#294869', stripe: '#efe8d8' },
      { name: 'sage',      base: '#5e9176', light: '#99c4aa', deep: '#35614a', stripe: '#efe8d5' },
      { name: 'oliveGold', base: '#b0ab63', light: '#dcd99a', deep: '#757235', stripe: '#f4edd7' },
      { name: 'peach',     base: '#dc8d6c', light: '#f3bea3', deep: '#a2563c', stripe: '#f7ecda' },
      { name: 'teal',      base: '#4c8887', light: '#88bab8', deep: '#2a595a', stripe: '#f0ead8' },
      { name: 'plumMist',  base: '#8d759a', light: '#beabc9', deep: '#5b4469', stripe: '#f1e9dd' },
      { name: 'creamSky',  base: '#7ea2bf', light: '#bdd3e5', deep: '#466a88', stripe: '#f4eedf' },
      { name: 'starGold',  base: '#f2c85b', light: '#fff0b2', deep: '#be8828', stripe: '#fff7de' },
    ],
  };

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
  WC.roundedRectPath = roundedRectPath;

  // Organic hand-drawn closed/open curve helper
  function drawWobblyPolygon(ctx, pts, close, jitter, rand) {
    if (!pts.length) return;
    ctx.beginPath();
    const n = pts.length;
    const j = () => (rand() - 0.5) * jitter;
    if (close) {
      const firstMidX = (pts[n - 1][0] + pts[0][0]) * 0.5 + j();
      const firstMidY = (pts[n - 1][1] + pts[0][1]) * 0.5 + j();
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const next = pts[(i + 1) % n];
        const mx = (p[0] + next[0]) * 0.5 + j();
        const my = (p[1] + next[1]) * 0.5 + j();
        ctx.quadraticCurveTo(p[0] + j(), p[1] + j(), mx, my);
      }
      ctx.closePath();
    } else {
      ctx.moveTo(pts[0][0] + j(), pts[0][1] + j());
      for (let i = 1; i < n - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) * 0.5 + j();
        const my = (pts[i][1] + pts[i + 1][1]) * 0.5 + j();
        ctx.quadraticCurveTo(pts[i][0] + j(), pts[i][1] + j(), mx, my);
      }
      ctx.lineTo(pts[n - 1][0] + j(), pts[n - 1][1] + j());
    }
  }
  WC.drawWobblyPolygon = drawWobblyPolygon;

  // Soft irregular watercolor blotch
  function paintWetBlotch(ctx, cx, cy, rx, ry, rgb, alpha, seed) {
    const rand = mulberry32(seed);
    const steps = 16;
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const rVar = 0.78 + rand() * 0.42;
      pts.push([cx + Math.cos(a) * rx * rVar, cy + Math.sin(a) * ry * rVar]);
    }
    ctx.save();
    drawWobblyPolygon(ctx, pts, true, Math.min(rx, ry) * 0.14, rand);
    const grad = ctx.createRadialGradient(
      cx - rx * 0.15, cy - ry * 0.15, Math.min(rx, ry) * 0.08,
      cx, cy, Math.max(rx, ry) * 1.15
    );
    const edgeRgb = darkenRgb(rgb, 0.18);
    grad.addColorStop(0, rgba(lightenRgb(rgb, 0.14), alpha * 0.85));
    grad.addColorStop(0.68, rgba(rgb, alpha));
    grad.addColorStop(0.93, rgba(edgeRgb, alpha * 1.15));
    grad.addColorStop(1, rgba(edgeRgb, 0));
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }
  WC.paintWetBlotch = paintWetBlotch;

  // =========================================================================
  // 1. COLD-PRESSED WATERCOLOR PAPER GRAIN TILE
  // =========================================================================
  function createPaperTile() {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const rand = mulberry32(4217);

    // Coarse grid for soft cold-press paper bumps
    const gSize = 32;
    const grid = new Float32Array(gSize * gSize);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();

    function sampleGrid(x, y) {
      const gx = (x / size) * gSize;
      const gy = (y / size) * gSize;
      const x0 = Math.floor(gx) & (gSize - 1);
      const y0 = Math.floor(gy) & (gSize - 1);
      const x1 = (x0 + 1) & (gSize - 1);
      const y1 = (y0 + 1) & (gSize - 1);
      const fx = gx - Math.floor(gx);
      const fy = gy - Math.floor(gy);
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const a = grid[y0 * gSize + x0];
      const b = grid[y0 * gSize + x1];
      const c1 = grid[y1 * gSize + x0];
      const d = grid[y1 * gSize + x1];
      return (a * (1 - sx) + b * sx) * (1 - sy) + (c1 * (1 - sx) + d * sx) * sy;
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const coarse = sampleGrid(x, y);
        const fine = rand();
        const fiber = Math.sin(x * 0.25 + y * 0.08 + coarse * 3.0) * 0.5 + 0.5;
        const val = coarse * 0.45 + fine * 0.4 + fiber * 0.15;
        // Neutral warm paper tone for multiply blending
        const lum = Math.round(233 + (val - 0.5) * 32);
        data[idx] = Math.min(255, lum + 3);
        data[idx + 1] = Math.min(255, lum);
        data[idx + 2] = Math.max(0, lum - 7);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Tiny subtle organic paper flecks
    for (let i = 0; i < 90; i++) {
      const fx = rand() * size;
      const fy = rand() * size;
      const r = 0.5 + rand() * 1.4;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(130,108,82,0.09)' : 'rgba(255,250,238,0.14)';
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  // =========================================================================
  // 2. RAGGED WATERCOLOR STORYBOOK EDGE FRAME (matching concept-fuusen-v2.webp)
  // =========================================================================
  function createPaperFrame(w, h) {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(9081);

    // Fill with warm cream paper color
    ctx.fillStyle = WC.PALETTE.paper;
    ctx.fillRect(0, 0, w, h);

    // Subtle paper warmth variation in margins
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? rand() * w * 0.14 : w - rand() * w * 0.14;
      const py = rand() * h;
      paintWetBlotch(ctx, side, py, w * 0.05, h * 0.08, [224, 212, 186], 0.25, 100 + i);
    }

    // Carve out the inner painting window with organic ragged watercolor edges
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';

    const marginX = Math.max(24, w * 0.052);
    const marginY = Math.max(8, h * 0.014);
    const pts = [];
    const stepsV = 34;
    const stepsH = 26;

    // Top edge (slightly wavy)
    for (let i = 0; i <= stepsH; i++) {
      const t = i / stepsH;
      const x = marginX + (w - marginX * 2) * t;
      const y = marginY + (rand() - 0.5) * h * 0.022;
      pts.push([x, y]);
    }
    // Right ragged watercolor edge
    for (let i = 1; i < stepsV; i++) {
      const t = i / stepsV;
      const wave = Math.sin(t * Math.PI * 5) * w * 0.012 + (rand() - 0.5) * w * 0.036;
      const x = w - marginX + wave;
      const y = marginY + (h - marginY * 2) * t;
      pts.push([x, y]);
    }
    // Bottom edge
    for (let i = stepsH; i >= 0; i--) {
      const t = i / stepsH;
      const x = marginX + (w - marginX * 2) * t;
      const y = h - marginY + (rand() - 0.5) * h * 0.02;
      pts.push([x, y]);
    }
    // Left ragged watercolor edge
    for (let i = stepsV - 1; i >= 1; i--) {
      const t = i / stepsV;
      const wave = Math.sin(t * Math.PI * 5 + 1.2) * w * 0.012 + (rand() - 0.5) * w * 0.036;
      const x = marginX + wave;
      const y = marginY + (h - marginY * 2) * t;
      pts.push([x, y]);
    }

    // Safari-safe soft multi-pass feathered watercolor bleed carve (no ctx.filter dependency!)
    const strokePasses = [
      { lw: 26, a: 0.16 },
      { lw: 16, a: 0.24 },
      { lw: 8,  a: 0.42 },
    ];
    for (const sp of strokePasses) {
      drawWobblyPolygon(ctx, pts, true, 5, rand);
      ctx.strokeStyle = `rgba(0,0,0,${sp.a})`;
      ctx.lineWidth = sp.lw;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    drawWobblyPolygon(ctx, pts, true, 4, rand);
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.fill();

    // Extra ragged wet notches eating gently into the left & right paper borders
    for (let i = 0; i < 65; i++) {
      const isLeft = i % 2 === 0;
      const bx = isLeft ? marginX + (rand() - 0.65) * w * 0.045 : w - marginX + (rand() - 0.35) * w * 0.045;
      const by = rand() * h;
      const rx = w * (0.008 + rand() * 0.022);
      const ry = h * (0.012 + rand() * 0.038);
      const ng = ctx.createRadialGradient(bx, by, Math.min(rx, ry) * 0.15, bx, by, Math.max(rx, ry));
      ng.addColorStop(0, `rgba(0,0,0,${(0.45 + rand() * 0.45).toFixed(2)})`);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Add authentic tiny watercolor pigment splatters along the paper margins (like concept-fuusen-v2.webp!)
    const splatterColors = [
      [56, 74, 108],
      [94, 86, 105],
      [168, 134, 88],
      [120, 96, 74],
      [84, 104, 84],
    ];
    for (let i = 0; i < 190; i++) {
      const isLeft = rand() < 0.5;
      const edgeDist = Math.pow(rand(), 1.5) * marginX * 1.15;
      const sx = isLeft ? marginX - edgeDist + (rand() - 0.3) * 14 : w - marginX + edgeDist + (rand() - 0.7) * 14;
      const sy = rand() * h;
      const r = 0.7 + Math.pow(rand(), 2.2) * 3.8;
      // Bias top splatters toward indigo, bottom splatters toward ochre/olive
      const col = sy < h * 0.45
        ? splatterColors[Math.floor(rand() * 2)]
        : splatterColors[2 + Math.floor(rand() * 3)];
      ctx.fillStyle = rgba(col, 0.25 + rand() * 0.48);
      ctx.beginPath();
      ctx.ellipse(sx, sy, r, r * (0.7 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    return c;
  }
  WC.createPaperFrame = createPaperFrame;

  // =========================================================================
  // 3. WATERCOLOR SKY LAYER WASHES (5 distinct atmospheric stages)
  // =========================================================================
  function createSkyWash(theme, seed) {
    const w = 640;
    const h = 360;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(seed);

    // Base rich multi-stop watercolor gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    for (let i = 0; i < theme.stops.length; i++) {
      grad.addColorStop(theme.stops[i][0], theme.stops[i][1]);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Large wet-on-wet watercolor sky blooms (organic pigment pooling)
    for (let i = 0; i < 36; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const bandT = cy / h;
      const colHex = bandT < 0.38
        ? theme.bloomsTop[Math.floor(rand() * theme.bloomsTop.length)]
        : bandT < 0.72
          ? theme.bloomsMid[Math.floor(rand() * theme.bloomsMid.length)]
          : theme.bloomsBot[Math.floor(rand() * theme.bloomsBot.length)];
      const rgb = hexToRgb(colHex);
      const rx = 55 + rand() * 140;
      const ry = 32 + rand() * 90;
      paintWetBlotch(ctx, cx, cy, rx, ry, rgb, 0.14 + rand() * 0.18, seed + i * 17);
    }

    // Soft horizontal watercolor brush sweeps
    for (let i = 0; i < 18; i++) {
      const y = rand() * h;
      const colHex = y < h * 0.5
        ? theme.bloomsTop[Math.floor(rand() * theme.bloomsTop.length)]
        : theme.bloomsBot[Math.floor(rand() * theme.bloomsBot.length)];
      const rgb = hexToRgb(colHex);
      ctx.fillStyle = rgba(rgb, 0.06 + rand() * 0.08);
      ctx.beginPath();
      ctx.ellipse(rand() * w, y, 120 + rand() * 180, 14 + rand() * 28, (rand() - 0.5) * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine granulation & watercolor salt-bloom highlights
    for (let i = 0; i < 80; i++) {
      const gx = rand() * w;
      const gy = rand() * h;
      const gr = 1.5 + rand() * 8;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(255,248,230,0.055)' : 'rgba(28,36,58,0.05)';
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    return c;
  }

  function createAllSkyWashes() {
    // 6 distinct layers matching the vertical journey:
    // 0: Village Golden Dawn/Dusk, 1: Cerulean Bird Sky, 2: Peach-Lavender Cloud Layer,
    // 3: Deep Twilight Airship Layer, 4: Prussian Indigo Starry Night, 5: Radiant Lunar Midnight
    const themes = [
      {
        stops: [[0, '#5a789d'], [0.32, '#8da7bd'], [0.64, '#e3c99b'], [0.86, '#f2d9a4'], [1, '#e8be7d']],
        bloomsTop: ['#4d6b91', '#6e8cae', '#7d8fa8'],
        bloomsMid: ['#a9b4bf', '#d2be9e', '#e7cea0'],
        bloomsBot: ['#f5dfb0', '#dfb06c', '#cfa166'],
      },
      {
        stops: [[0, '#3d5e87'], [0.35, '#668ab0'], [0.68, '#a9bcc9'], [1, '#e8cfa4']],
        bloomsTop: ['#31517a', '#5378a3', '#6e90b5'],
        bloomsMid: ['#85a2bf', '#b3bfd0', '#d4c3b2'],
        bloomsBot: ['#ebd3a8', '#dfb984', '#c9b3a1'],
      },
      {
        stops: [[0, '#2d456b'], [0.36, '#566d93'], [0.68, '#9a8fa8'], [1, '#e2be96']],
        bloomsTop: ['#23395d', '#445d85', '#5d7198'],
        bloomsMid: ['#7a7d9d', '#a692a6', '#c5a8a3'],
        bloomsBot: ['#e7c398', '#d7a982', '#bfa09b'],
      },
      {
        stops: [[0, '#1f3152'], [0.38, '#374f78'], [0.72, '#716c8d'], [1, '#c89b80']],
        bloomsTop: ['#182745', '#2a4168', '#3c537c'],
        bloomsMid: ['#525d83', '#7f7293', '#9d8290'],
        bloomsBot: ['#cf9c7d', '#b88376', '#8d7a90'],
      },
      {
        stops: [[0, '#14203b'], [0.38, '#22365c'], [0.74, '#3e527a'], [1, '#79718e']],
        bloomsTop: ['#0e182e', '#1a2c4f', '#283d66'],
        bloomsMid: ['#2e436c', '#4b5a82', '#646285'],
        bloomsBot: ['#7e708c', '#988190', '#606687'],
      },
      {
        stops: [[0, '#101b34'], [0.35, '#1d3158'], [0.70, '#364d78'], [1, '#6c688a']],
        bloomsTop: ['#0c152b', '#1b2d52', '#2b4470'],
        bloomsMid: ['#2d4572', '#4c5f8a', '#6f6b8e'],
        bloomsBot: ['#887b92', '#b09a8e', '#586288'],
      },
    ];
    return themes.map((t, i) => createSkyWash(t, 1200 + i * 313));
  }

  // =========================================================================
  // 4. WATERCOLOR BALLOON SPRITES (round, oval, heart, star x patterns)
  // =========================================================================
  function buildBalloonPath(ctx, shape, r) {
    ctx.beginPath();
    if (shape === 'heart') {
      ctx.moveTo(0, r * 0.92);
      ctx.bezierCurveTo(-r * 1.12, r * 0.28, -r * 1.15, -r * 0.72, -r * 0.48, -r * 0.86);
      ctx.bezierCurveTo(-r * 0.14, -r * 0.93, 0, -r * 0.56, 0, -r * 0.44);
      ctx.bezierCurveTo(0, -r * 0.56, r * 0.14, -r * 0.93, r * 0.48, -r * 0.86);
      ctx.bezierCurveTo(r * 1.15, -r * 0.72, r * 1.12, r * 0.28, 0, r * 0.92);
      ctx.closePath();
    } else if (shape === 'star') {
      const spikes = 5;
      const outerR = r * 1.04;
      const innerR = r * 0.54;
      const pts = [];
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes - Math.PI / 2;
        const rad = i % 2 === 0 ? outerR : innerR;
        pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
      }
      // Soft puffy rounded star (just like the yellow star balloon in concept-fuusen-v2.webp!)
      const n = pts.length;
      const mx0 = (pts[n - 1][0] + pts[0][0]) * 0.5;
      const my0 = (pts[n - 1][1] + pts[0][1]) * 0.5;
      ctx.moveTo(mx0, my0);
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const next = pts[(i + 1) % n];
        const mx = (p[0] + next[0]) * 0.5;
        const my = (p[1] + next[1]) * 0.5;
        ctx.quadraticCurveTo(p[0], p[1], mx, my);
      }
      ctx.closePath();
    } else if (shape === 'oval') {
      // Classic tall storybook oval balloon slightly tapered at bottom
      ctx.moveTo(0, r * 1.02);
      ctx.bezierCurveTo(-r * 0.72, r * 0.82, -r * 0.96, r * 0.1, -r * 0.86, -r * 0.42);
      ctx.bezierCurveTo(-r * 0.74, -r * 0.96, -r * 0.28, -r * 1.08, 0, -r * 1.08);
      ctx.bezierCurveTo(r * 0.28, -r * 1.08, r * 0.74, -r * 0.96, r * 0.86, -r * 0.42);
      ctx.bezierCurveTo(r * 0.96, r * 0.1, r * 0.72, r * 0.82, 0, r * 1.02);
      ctx.closePath();
    } else {
      // Plump round watercolor balloon
      ctx.moveTo(0, r * 0.98);
      ctx.bezierCurveTo(-r * 0.78, r * 0.88, -r * 1.02, r * 0.22, -r * 0.94, -r * 0.34);
      ctx.bezierCurveTo(-r * 0.86, -r * 0.88, -r * 0.36, -r * 1.0, 0, -r * 1.0);
      ctx.bezierCurveTo(r * 0.36, -r * 1.0, r * 0.86, -r * 0.88, r * 0.94, -r * 0.34);
      ctx.bezierCurveTo(r * 1.02, r * 0.22, r * 0.78, r * 0.88, 0, r * 0.98);
      ctx.closePath();
    }
  }

  function drawMiniStar(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const balloonSpriteCache = new Map();

  WC.getBalloonSprite = function (shape, colorIdx, pattern, variant) {
    const key = `${shape}_${colorIdx}_${pattern}_${variant}`;
    if (balloonSpriteCache.has(key)) return balloonSpriteCache.get(key);

    const size = 148;
    const cx = size / 2;
    const cy = size / 2 - 4;
    const r = 52;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rand = mulberry32(colorIdx * 997 + variant * 131 + pattern.charCodeAt(0) * 37 + shape.charCodeAt(0) * 19);
    const pal = WC.PALETTE.balloons[colorIdx % WC.PALETTE.balloons.length];
    const baseRgb = hexToRgb(pal.base);
    const lightRgb = hexToRgb(pal.light);
    const deepRgb = hexToRgb(pal.deep);
    const stripeRgb = hexToRgb(pal.stripe);

    ctx.save();
    ctx.translate(cx, cy);

    // Clip to balloon contour for rich watercolor fills
    ctx.save();
    buildBalloonPath(ctx, shape, r);
    ctx.clip();

    // 1. Base translucent watercolor gradient wash (light upper-left to pooled lower-right)
    const baseGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.08, r * 0.08, r * 0.12, r * 1.32);
    baseGrad.addColorStop(0, rgba(lightenRgb(lightRgb, 0.3), 0.94));
    baseGrad.addColorStop(0.42, rgba(baseRgb, 0.9));
    baseGrad.addColorStop(0.84, rgba(deepRgb, 0.88));
    baseGrad.addColorStop(1, rgba(darkenRgb(deepRgb, 0.15), 0.95));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8);

    // 2. Wet-on-wet pigment blooms inside the balloon
    for (let i = 0; i < 6; i++) {
      const bx = (rand() - 0.5) * r * 1.2;
      const by = (rand() - 0.5) * r * 1.2;
      const bCol = i % 2 === 0 ? lightRgb : deepRgb;
      paintWetBlotch(ctx, bx, by, r * (0.28 + rand() * 0.35), r * (0.25 + rand() * 0.32), bCol, 0.24 + rand() * 0.14, 500 + i * 29 + variant);
    }

    // 3. Patterns (stripes, stars, dots, marbled, glow-star)
    if (pattern === 'stripes') {
      ctx.save();
      ctx.rotate((rand() - 0.5) * 0.55);
      const count = 5;
      for (let i = -count; i <= count; i++) {
        if (i % 2 === 0) {
          const y0 = i * (r * 0.36);
          ctx.fillStyle = rgba(stripeRgb, 0.68);
          ctx.beginPath();
          ctx.moveTo(-r * 1.4, y0 - r * 0.13);
          ctx.quadraticCurveTo(0, y0 - r * 0.02 + (rand() - 0.5) * 4, r * 1.4, y0 - r * 0.13);
          ctx.lineTo(r * 1.4, y0 + r * 0.11);
          ctx.quadraticCurveTo(0, y0 + r * 0.22 + (rand() - 0.5) * 4, -r * 1.4, y0 + r * 0.11);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (pattern === 'stars' || pattern === 'glowStar') {
      const starCol = pattern === 'glowStar' ? [255, 246, 188] : darkenRgb(baseRgb, 0.22);
      const starCol2 = [255, 244, 198];
      for (let i = 0; i < 7; i++) {
        const sx = (rand() - 0.5) * r * 1.35;
        const sy = (rand() - 0.5) * r * 1.35;
        const sr = 5.5 + rand() * 7.5;
        ctx.fillStyle = rgba(i % 2 === 0 ? starCol2 : starCol, pattern === 'glowStar' ? 0.82 : 0.62);
        drawMiniStar(ctx, sx, sy, sr, rand() * Math.PI);
      }
      if (shape === 'star' || pattern === 'glowStar') {
        // Warm luminous inner star outline like the yellow star balloon in concept
        ctx.strokeStyle = 'rgba(255,248,205,0.55)';
        ctx.lineWidth = 2.4;
        ctx.save();
        ctx.scale(0.62, 0.62);
        buildBalloonPath(ctx, 'star', r);
        ctx.stroke();
        ctx.restore();
      }
    } else if (pattern === 'dots') {
      for (let i = 0; i < 11; i++) {
        const dx = (rand() - 0.5) * r * 1.45;
        const dy = (rand() - 0.5) * r * 1.45;
        const dr = 4.5 + rand() * 6.5;
        ctx.fillStyle = rgba(stripeRgb, 0.55 + rand() * 0.2);
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pattern === 'marbled') {
      const altPal = WC.PALETTE.balloons[(colorIdx + 2) % WC.PALETTE.balloons.length];
      const altRgb = hexToRgb(altPal.base);
      paintWetBlotch(ctx, r * 0.28, -r * 0.15, r * 0.62, r * 0.66, altRgb, 0.45, 777 + variant);
      paintWetBlotch(ctx, -r * 0.24, r * 0.34, r * 0.52, r * 0.46, lightRgb, 0.34, 888 + variant);
    }

    // 4. Lifted watercolor paper highlight (soft pale crescent upper-left)
    const hiGrad = ctx.createRadialGradient(-r * 0.36, -r * 0.38, 2, -r * 0.32, -r * 0.34, r * 0.48);
    hiGrad.addColorStop(0, 'rgba(255,252,240,0.72)');
    hiGrad.addColorStop(0.5, 'rgba(255,250,235,0.22)');
    hiGrad.addColorStop(1, 'rgba(255,250,235,0)');
    ctx.fillStyle = hiGrad;
    ctx.beginPath();
    ctx.ellipse(-r * 0.33, -r * 0.35, r * 0.34, r * 0.22, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // 5. Dried watercolor pigment edge pooling (inner rim darkening)
    buildBalloonPath(ctx, shape, r);
    ctx.strokeStyle = rgba(deepRgb, 0.46);
    ctx.lineWidth = 5.5;
    ctx.stroke();

    // 6. Subtle watercolor granulation specks
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 2 === 0 ? rgba(deepRgb, 0.18) : 'rgba(255,250,236,0.16)';
      ctx.beginPath();
      ctx.arc((rand() - 0.5) * r * 1.7, (rand() - 0.5) * r * 1.7, 0.8 + rand() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore(); // end clip

    // 7. Delicate hand-inked warm sepia contour (with subtle organic double-stroke)
    buildBalloonPath(ctx, shape, r);
    ctx.strokeStyle = 'rgba(63,49,38,0.68)';
    ctx.lineWidth = 2.0;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Tiny knot at bottom of balloon
    const knotY = shape === 'heart' ? r * 0.92 : shape === 'star' ? r * 0.86 : r * 0.99;
    ctx.fillStyle = rgba(deepRgb, 0.9);
    ctx.beginPath();
    ctx.moveTo(0, knotY - 2);
    ctx.lineTo(-4.5, knotY + 5.5);
    ctx.lineTo(4.5, knotY + 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(63,49,38,0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();

    balloonSpriteCache.set(key, c);
    return c;
  };

  // =========================================================================
  // 5. WATERCOLOR CLOUDS (3 atmospheric tints: warm cream, lavender-peach, twilight)
  // =========================================================================
  function createCloudSprite(tintType, variant) {
    const w = 320;
    const h = 150;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(3100 + tintType * 197 + variant * 73);

    const palettes = [
      // 0: Warm sunlit cream & honey peach
      { main: [244, 231, 206], warm: [235, 198, 150], shade: [179, 165, 162] },
      // 1: Lavender-rose mist cloud
      { main: [232, 218, 214], warm: [225, 186, 168], shade: [148, 138, 164] },
      // 2: Deep twilight periwinkle cloud
      { main: [148, 158, 186], warm: [188, 162, 168], shade: [78, 92, 128] },
    ];
    const pal = palettes[tintType % palettes.length];

    // Layered billowing puffs
    const puffs = [
      { x: 0.25, y: 0.62, rx: 0.18, ry: 0.22 },
      { x: 0.40, y: 0.46, rx: 0.22, ry: 0.29 },
      { x: 0.56, y: 0.43, rx: 0.23, ry: 0.30 },
      { x: 0.72, y: 0.58, rx: 0.19, ry: 0.23 },
      { x: 0.48, y: 0.64, rx: 0.30, ry: 0.20 },
    ];

    // Under-shadow wash first
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const ox = (rand() - 0.5) * 14;
      const oy = (rand() - 0.5) * 8;
      paintWetBlotch(ctx, p.x * w + ox, p.y * h + oy + 10, p.rx * w, p.ry * h * 0.9, pal.shade, 0.34, 4100 + i * 31 + variant);
    }
    // Warm sunlit mid-wash
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const ox = (rand() - 0.5) * 12;
      const oy = (rand() - 0.5) * 8;
      paintWetBlotch(ctx, p.x * w + ox, p.y * h + oy, p.rx * w * 0.94, p.ry * h * 0.92, pal.warm, 0.35, 4200 + i * 31 + variant);
    }
    // Bright fluffy top wash
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const ox = (rand() - 0.5) * 10;
      const oy = (rand() - 0.5) * 6;
      paintWetBlotch(ctx, p.x * w + ox, p.y * h + oy - 6, p.rx * w * 0.82, p.ry * h * 0.78, pal.main, 0.52, 4300 + i * 31 + variant);
    }

    return c;
  }

  // =========================================================================
  // 6. WATERCOLOR VILLAGE PANORAMA (matching concept-fuusen-v2.webp bottom)
  // =========================================================================
  function createVillageLayer() {
    const w = 1600;
    const h = 320;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(7721);

    // 1. Soft misty distant hills
    const hillColors = [
      [182, 169, 130],
      [146, 152, 108],
      [114, 130, 88],
    ];
    for (let layer = 0; layer < 3; layer++) {
      const baseY = 188 + layer * 28;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 32) {
        const y = baseY
          + Math.sin(x * 0.0045 + layer * 1.9) * (16 - layer * 2)
          + Math.cos(x * 0.011 + layer) * 8;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, baseY - 25, 0, h);
      g.addColorStop(0, rgba(hillColors[layer], 0.72));
      g.addColorStop(0.5, rgba(mixRgb(hillColors[layer], [218, 198, 146], 0.3), 0.88));
      g.addColorStop(1, rgba(darkenRgb(hillColors[layer], 0.16), 0.95));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }

    // 2. Patchwork sunlit fields (warm ochre & olive washes)
    for (let i = 0; i < 34; i++) {
      const fx = rand() * w;
      const fy = 205 + rand() * 90;
      const col = rand() > 0.5 ? [216, 191, 126] : [132, 146, 94];
      paintWetBlotch(ctx, fx, fy, 45 + rand() * 80, 12 + rand() * 20, col, 0.35, 7800 + i * 19);
    }

    // Winding warm cream village lane
    ctx.save();
    ctx.strokeStyle = 'rgba(236, 218, 178, 0.72)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h);
    ctx.bezierCurveTo(w * 0.48, 265, w * 0.53, 250, w * 0.5, 224);
    ctx.stroke();
    ctx.restore();

    // Helper: watercolor storybook tree
    function drawTree(tx, ty, scale) {
      const col = rand() > 0.4 ? [102, 124, 78] : [126, 138, 82];
      // Trunk
      ctx.strokeStyle = 'rgba(92,72,54,0.65)';
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + (rand() - 0.5) * 3, ty - 11 * scale);
      ctx.stroke();
      // Foliage blotches
      paintWetBlotch(ctx, tx, ty - 15 * scale, 12 * scale, 10 * scale, col, 0.8, Math.floor(tx * 13 + ty));
      paintWetBlotch(ctx, tx - 5 * scale, ty - 12 * scale, 8 * scale, 7 * scale, darkenRgb(col, 0.16), 0.55, Math.floor(tx * 7 + ty));
    }

    // Helper: storybook cottage with pitched roof & window positions recorded
    const windows = [];
    const chimneys = [];

    function drawHouse(hx, hy, bw, bh, isChurch) {
      const roofPal = [
        [184, 104, 76],  // terracotta
        [156, 94, 74],   // warm sienna
        [114, 102, 96],  // slate brown
        [176, 124, 78],  // ochre tile
      ];
      const roofCol = isChurch ? [116, 100, 92] : roofPal[Math.floor(rand() * roofPal.length)];
      const wallCol = [240, 229, 206];
      const shadeWall = [212, 198, 174];

      // Soft ground shadow
      ctx.fillStyle = 'rgba(72,64,48,0.18)';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 2, bw * 0.7, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main front wall
      ctx.fillStyle = rgba(wallCol, 0.94);
      ctx.fillRect(hx - bw * 0.5, hy - bh, bw * 0.68, bh);
      // Side wall in gentle shadow
      ctx.fillStyle = rgba(shadeWall, 0.94);
      ctx.fillRect(hx + bw * 0.18, hy - bh, bw * 0.32, bh);

      // Hand-inked wall outlines
      ctx.strokeStyle = 'rgba(68,54,42,0.62)';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(hx - bw * 0.5, hy - bh, bw, bh);

      // Pitched roof
      const roofH = isChurch ? bh * 0.65 : bh * 0.58;
      ctx.beginPath();
      ctx.moveTo(hx - bw * 0.58, hy - bh + 1);
      ctx.lineTo(hx - bw * 0.08, hy - bh - roofH);
      ctx.lineTo(hx + bw * 0.56, hy - bh + 1);
      ctx.closePath();
      ctx.fillStyle = rgba(roofCol, 0.92);
      ctx.fill();
      ctx.strokeStyle = 'rgba(63,49,38,0.68)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Church steeple (iconic center landmark from concept-fuusen-v2.webp!)
      if (isChurch) {
        const tw = bw * 0.34;
        const th = bh * 1.15;
        const tx = hx - tw * 0.5;
        const ty = hy - bh - roofH * 0.4;
        ctx.fillStyle = rgba(wallCol, 0.95);
        ctx.fillRect(tx, ty - th, tw, th);
        ctx.strokeRect(tx, ty - th, tw, th);
        // Tall spire
        ctx.beginPath();
        ctx.moveTo(tx - 3, ty - th);
        ctx.lineTo(hx, ty - th - 36);
        ctx.lineTo(tx + tw + 3, ty - th);
        ctx.closePath();
        ctx.fillStyle = rgba([98, 86, 78], 0.95);
        ctx.fill();
        ctx.stroke();
        // Tiny cross finial
        ctx.beginPath();
        ctx.moveTo(hx, ty - th - 36);
        ctx.lineTo(hx, ty - th - 44);
        ctx.moveTo(hx - 3, ty - th - 41);
        ctx.lineTo(hx + 3, ty - th - 41);
        ctx.stroke();
        windows.push({ x: hx, y: ty - th * 0.55, w: 4, h: 7 });
      } else if (rand() < 0.55) {
        // Cozy chimney
        const chx = hx + bw * 0.16;
        const chy = hy - bh - roofH * 0.72;
        ctx.fillStyle = rgba([132, 92, 76], 0.9);
        ctx.fillRect(chx - 2.5, chy - 7, 5, 9);
        chimneys.push({ x: chx, y: chy - 7 });
      }

      // Tiny warm windows (drawn dark initially, lit golden dynamically!)
      const winCount = bw > 30 ? 2 : 1;
      for (let wi = 0; wi < winCount; wi++) {
        const wx = hx - bw * 0.34 + wi * (bw * 0.28);
        const wy = hy - bh * 0.58;
        ctx.fillStyle = 'rgba(78,64,52,0.75)';
        ctx.fillRect(wx, wy, 4.5, 5.5);
        windows.push({ x: wx + 2.25, y: wy + 2.75, w: 5, h: 6 });
      }
    }

    // Distant row of tiny houses
    for (let x = 90; x < w - 90; x += 38 + rand() * 28) {
      if (Math.abs(x - w * 0.5) < 40) continue;
      const hy = 212 + Math.sin(x * 0.008) * 10 + (rand() - 0.5) * 10;
      if (rand() < 0.32) drawTree(x, hy + 2, 0.65 + rand() * 0.3);
      else drawHouse(x, hy, 18 + rand() * 12, 13 + rand() * 8, false);
    }

    // Center iconic church right at middle of village
    drawHouse(w * 0.5, 240, 38, 28, true);

    // Midground cozy cottages & trees
    for (let x = 130; x < w - 130; x += 48 + rand() * 34) {
      if (Math.abs(x - w * 0.5) < 42) continue;
      const hy = 256 + Math.sin(x * 0.006 + 1) * 14 + (rand() - 0.5) * 14;
      drawHouse(x, hy, 26 + rand() * 18, 18 + rand() * 12, false);
      if (rand() < 0.7) drawTree(x + (rand() > 0.5 ? 24 : -24), hy + 4, 0.85 + rand() * 0.45);
    }

    // Foreground lush watercolor greenery border
    for (let x = 50; x < w - 50; x += 34 + rand() * 30) {
      drawTree(x, 294 + rand() * 22, 1.05 + rand() * 0.55);
    }

    return { canvas: c, windows, chimneys };
  }

  // =========================================================================
  // 7. WATERCOLOR BEAR (faithful to concept-fuusen-v2.webp)
  // =========================================================================
  WC.drawBear = function (ctx, state) {
    // state: { time, mood, kickPhase, wave, blink, scale }
    const s = state.scale || 1;
    const kick = Math.sin(state.kickPhase || 0);
    const kick2 = Math.sin((state.kickPhase || 0) + Math.PI * 0.85);
    const blink = state.blink;
    const mood = state.mood || 'happy'; // happy, excited, surprised, awe

    ctx.save();
    ctx.scale(s, s);

    const furMain = [152, 112, 78];
    const furLight = [196, 158, 118];
    const furDeep = [108, 76, 52];
    const snoutCol = [234, 214, 184];
    const ink = 'rgba(60,44,32,0.82)';

    // Back leg (kicking gently)
    ctx.save();
    ctx.translate(6, 20);
    ctx.rotate(-0.18 + kick2 * 0.24);
    ctx.fillStyle = rgba(furDeep, 0.92);
    ctx.beginPath();
    ctx.ellipse(0, 10, 7.5, 11, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Front leg
    ctx.save();
    ctx.translate(-8, 22);
    ctx.rotate(0.18 + kick * 0.24);
    ctx.fillStyle = rgba(furMain, 0.95);
    ctx.beginPath();
    ctx.ellipse(0, 10, 7.8, 11.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    // Little paw pad glow
    ctx.fillStyle = rgba(furLight, 0.7);
    ctx.beginPath();
    ctx.ellipse(0, 16, 4.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 10, 7.8, 11.5, 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Chubby round watercolor body
    const bodyGrad = ctx.createRadialGradient(-4, 0, 3, 2, 6, 26);
    bodyGrad.addColorStop(0, rgba(furLight, 0.96));
    bodyGrad.addColorStop(0.55, rgba(furMain, 0.96));
    bodyGrad.addColorStop(1, rgba(furDeep, 0.98));
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(1, 6, 17, 21, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Soft warm tummy patch
    ctx.fillStyle = rgba(snoutCol, 0.42);
    ctx.beginPath();
    ctx.ellipse(-2, 8, 9.5, 12.5, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(1, 6, 17, 21, -0.1, 0, Math.PI * 2);
    ctx.stroke();

    // Back arm reaching up to hold strings (left side, matching concept!)
    ctx.save();
    ctx.translate(-9, -6);
    ctx.rotate(0.52);
    ctx.fillStyle = rgba(furDeep, 0.94);
    ctx.beginPath();
    ctx.ellipse(-6, -3, 11, 5.8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.55;
    ctx.stroke();
    ctx.restore();

    // Head (slightly tilted up looking joyfully toward balloons / sky)
    ctx.save();
    ctx.translate(1, -21);
    ctx.rotate(mood === 'awe' ? -0.1 : mood === 'surprised' ? 0.12 : -0.05);

    // Cute round ears
    const earPositions = [[-11, -13], [11, -11]];
    for (let i = 0; i < 2; i++) {
      const [ex, ey] = earPositions[i];
      ctx.fillStyle = rgba(i === 0 ? furMain : furDeep, 0.96);
      ctx.beginPath();
      ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(snoutCol, 0.55);
      ctx.beginPath();
      ctx.arc(ex, ey + 0.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Head watercolor fill
    const headGrad = ctx.createRadialGradient(-4, -5, 2, 2, 1, 18);
    headGrad.addColorStop(0, rgba(furLight, 0.98));
    headGrad.addColorStop(0.58, rgba(furMain, 0.98));
    headGrad.addColorStop(1, rgba(furDeep, 0.98));
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.65;
    ctx.stroke();

    // Cream snout (facing slightly left/front toward the strings, just like concept!)
    ctx.fillStyle = rgba(snoutCol, 0.95);
    ctx.beginPath();
    ctx.ellipse(-6.5, 2.5, 7.2, 5.5, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,44,32,0.38)';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // Button nose
    ctx.fillStyle = '#3c2c21';
    ctx.beginPath();
    ctx.ellipse(-9.5, 0.6, 2.8, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sweet smile / surprised O mouth
    ctx.strokeStyle = '#3c2c21';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    if (mood === 'surprised') {
      ctx.beginPath();
      ctx.arc(-7.5, 4.4, 2.1, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-9.2, 2.8);
      ctx.quadraticCurveTo(-7.2, 5.8, -4.6, 4.4);
      ctx.stroke();
    }

    // Eyes (warm shiny dots or happy arcs on blink/excited)
    if (blink) {
      ctx.strokeStyle = '#36261b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-8.5, -3.5, 2.2, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-0.5, -2.8, 2.3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2d1f16';
      ctx.beginPath();
      ctx.arc(-8.5, -3.2, 1.9, 0, Math.PI * 2);
      ctx.arc(-0.5, -2.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      // Tiny eye sparkle
      ctx.fillStyle = 'rgba(255,252,240,0.9)';
      ctx.beginPath();
      ctx.arc(-9.0, -3.9, 0.7, 0, Math.PI * 2);
      ctx.arc(-1.1, -3.2, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rosy watercolor cheek blush
    ctx.fillStyle = 'rgba(218,118,104,0.34)';
    ctx.beginPath();
    ctx.ellipse(2.5, 2.8, 3.6, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore(); // end head

    // Front arm hugging the string knot! (Paw rests at roughly (-17, -9))
    ctx.save();
    ctx.translate(-3, -2);
    ctx.rotate(0.24);
    ctx.fillStyle = rgba(furLight, 0.96);
    ctx.beginPath();
    ctx.ellipse(-9, -4, 11.5, 5.5, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  };

  // =========================================================================
  // 8. WATERCOLOR BLUEBIRDS (matching the lively songbirds in concept-fuusen-v2.webp)
  // =========================================================================
  function createBirdFrames() {
    const frames = [];
    const wingAngles = [-0.75, -0.15, 0.55, -0.15];
    for (let f = 0; f < 4; f++) {
      const c = makeCanvas(76, 60);
      const ctx = c.getContext('2d');
      const wa = wingAngles[f];
      ctx.save();
      ctx.translate(38, 32);

      const blueMain = [104, 144, 178];
      const blueDeep = [62, 92, 128];
      const belly = [226, 224, 214];
      const ink = 'rgba(56,46,38,0.78)';

      // Back wing
      ctx.save();
      ctx.translate(1, -3);
      ctx.rotate(wa * 0.85 - 0.35);
      ctx.fillStyle = rgba(blueDeep, 0.82);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-14, -14, -22, -4);
      ctx.quadraticCurveTo(-10, 4, 0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Tail feathers
      ctx.fillStyle = rgba(blueDeep, 0.9);
      ctx.beginPath();
      ctx.moveTo(-10, 2);
      ctx.lineTo(-24, 9);
      ctx.lineTo(-21, 3);
      ctx.lineTo(-25, 0);
      ctx.lineTo(-10, -2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Plump watercolor bird body
      const bGrad = ctx.createRadialGradient(2, -3, 2, 0, 1, 15);
      bGrad.addColorStop(0, rgba(lightenRgb(blueMain, 0.25), 0.95));
      bGrad.addColorStop(0.6, rgba(blueMain, 0.95));
      bGrad.addColorStop(1, rgba(blueDeep, 0.95));
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(0, 1, 12, 8.2, -0.14, 0, Math.PI * 2);
      ctx.fill();

      // Cream chest
      ctx.fillStyle = rgba(belly, 0.85);
      ctx.beginPath();
      ctx.ellipse(5, 4, 6.5, 4.2, -0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.ellipse(0, 1, 12, 8.2, -0.14, 0, Math.PI * 2);
      ctx.stroke();

      // Head
      ctx.fillStyle = rgba(blueMain, 0.96);
      ctx.beginPath();
      ctx.arc(11, -4, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute beak
      ctx.fillStyle = '#c88c48';
      ctx.beginPath();
      ctx.moveTo(16.5, -5.2);
      ctx.lineTo(22.5, -3.5);
      ctx.lineTo(16.5, -1.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Tiny eye
      ctx.fillStyle = '#2a2018';
      ctx.beginPath();
      ctx.arc(13.2, -5.2, 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Front wing
      ctx.save();
      ctx.translate(-1, -1);
      ctx.rotate(wa);
      ctx.fillStyle = rgba(lightenRgb(blueMain, 0.1), 0.92);
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(-8, -18, -22, -10);
      ctx.quadraticCurveTo(-12, 4, 1, 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      frames.push(c);
    }
    return frames;
  }

  // =========================================================================
  // 9. WATERCOLOR CLOUD SHEEP (faithful to the adorable woolly sheep in concept!)
  // =========================================================================
  function createCloudSheepSprite() {
    const w = 220;
    const h = 156;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(6041);

    ctx.save();
    ctx.translate(115, 76);

    const woolLight = [248, 245, 236];
    const woolMid = [226, 224, 218];
    const woolShade = [166, 172, 184];
    const faceCol = [234, 222, 200];
    const ink = 'rgba(64,53,44,0.78)';

    // 4 cute little hooves/legs dangling softly (facing left like in concept!)
    const legs = [[-36, 30, 0.25], [-24, 34, 0.12], [28, 32, -0.18], [40, 29, -0.35]];
    for (const [lx, ly, rot] of legs) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = rgba([204, 188, 166], 0.95);
      roundedRectPath(ctx, -3.6, 0, 7.2, 22, 3.5);
      ctx.fill();
      ctx.fillStyle = rgba([98, 82, 68], 0.92);
      roundedRectPath(ctx, -3.6, 16, 7.2, 6.5, 2.5);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      roundedRectPath(ctx, -3.6, 0, 7.2, 22, 3.5);
      ctx.stroke();
      ctx.restore();
    }

    // Fluffy cloud-wool body puffs
    const puffs = [
      [-34, -4, 26, 24],
      [-14, -20, 30, 24],
      [14, -22, 30, 25],
      [38, -6, 27, 25],
      [42, 14, 24, 20],
      [18, 22, 28, 21],
      [-10, 22, 29, 21],
      [-34, 15, 25, 20],
      [4, 2, 42, 30],
    ];
    // Little fluffy tail on right
    puffs.push([64, -4, 13, 12]);

    // Shadow under-coat
    for (let i = 0; i < puffs.length; i++) {
      const [px, py, rx, ry] = puffs[i];
      paintWetBlotch(ctx, px, py + 6, rx, ry, woolShade, 0.42, 6100 + i * 19);
    }
    // Warm cream main wool
    for (let i = 0; i < puffs.length; i++) {
      const [px, py, rx, ry] = puffs[i];
      paintWetBlotch(ctx, px, py, rx * 0.96, ry * 0.96, woolMid, 0.65, 6200 + i * 19);
    }
    // Bright cloud highlights on top
    for (let i = 0; i < puffs.length; i++) {
      const [px, py, rx, ry] = puffs[i];
      paintWetBlotch(ctx, px - 3, py - 5, rx * 0.78, ry * 0.75, woolLight, 0.72, 6300 + i * 19);
    }

    // Delicate scalloped watercolor-ink wool outline
    ctx.strokeStyle = 'rgba(72,62,54,0.52)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const sx = Math.cos(a) * 52;
      const sy = Math.sin(a) * 34;
      ctx.beginPath();
      ctx.arc(sx, sy, 11 + rand() * 5, a - 0.9, a + 0.9);
      ctx.stroke();
    }

    // Adorable head on the left (matching concept-fuusen-v2.webp!)
    ctx.save();
    ctx.translate(-56, -6);
    ctx.rotate(-0.12);

    // Floppy ear
    ctx.fillStyle = rgba(faceCol, 0.95);
    ctx.beginPath();
    ctx.ellipse(12, -4, 11, 5.5, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Face oval
    const fGrad = ctx.createRadialGradient(-4, -3, 2, 0, 2, 22);
    fGrad.addColorStop(0, rgba(lightenRgb(faceCol, 0.16), 0.98));
    fGrad.addColorStop(0.7, rgba(faceCol, 0.98));
    fGrad.addColorStop(1, rgba([192, 176, 152], 0.98));
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.ellipse(-4, 4, 19, 13.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Fluffy crown wool tuft on top of head
    paintWetBlotch(ctx, 4, -10, 15, 11, woolLight, 0.92, 6400);
    ctx.strokeStyle = 'rgba(72,62,54,0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(4, -10, 11, Math.PI * 1.05, Math.PI * 2.05);
    ctx.stroke();

    // Gentle eye & sweet smile
    ctx.fillStyle = '#332820';
    ctx.beginPath();
    ctx.arc(-6, 1, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,252,245,0.85)';
    ctx.beginPath();
    ctx.arc(-6.6, 0.3, 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Nose & gentle smile
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 9);
    ctx.quadraticCurveTo(-13, 12.5, -9, 10.5);
    ctx.stroke();

    // Soft rosy cheek
    ctx.fillStyle = 'rgba(222,138,128,0.28)';
    ctx.beginPath();
    ctx.ellipse(-2, 6.5, 4.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
    return c;
  }

  // =========================================================================
  // 10. WATERCOLOR VINTAGE AIRSHIP (with waving captain & colorful flags, NO TEXT)
  // =========================================================================
  function createAirshipHull(variant) {
    const w = 340;
    const h = 210;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(8300 + variant * 97);

    const cream = [242, 228, 198];
    const stripe = variant === 0 ? [196, 94, 78] : [78, 124, 152];
    const trim = [218, 168, 76];
    const wood = [148, 104, 68];
    const ink = 'rgba(60,46,34,0.82)';

    ctx.save();
    ctx.translate(170, 88);

    // Tail fins (top, bottom, side)
    ctx.fillStyle = rgba(stripe, 0.88);
    ctx.beginPath();
    ctx.moveTo(-98, -12);
    ctx.lineTo(-142, -48);
    ctx.lineTo(-134, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-98, 12);
    ctx.lineTo(-142, 46);
    ctx.lineTo(-134, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main zeppelin envelope (clipped for watercolor stripes & shading)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, 124, 56, 0, 0, Math.PI * 2);
    ctx.clip();

    const envGrad = ctx.createRadialGradient(-20, -24, 12, 0, 10, 130);
    envGrad.addColorStop(0, rgba(lightenRgb(cream, 0.25), 0.96));
    envGrad.addColorStop(0.55, rgba(cream, 0.95));
    envGrad.addColorStop(1, rgba([188, 166, 134], 0.98));
    ctx.fillStyle = envGrad;
    ctx.fillRect(-130, -64, 260, 128);

    // Horizontal painterly bands
    ctx.fillStyle = rgba(stripe, 0.72);
    ctx.beginPath();
    ctx.moveTo(-130, -14);
    ctx.quadraticCurveTo(0, -22, 130, -14);
    ctx.lineTo(130, 14);
    ctx.quadraticCurveTo(0, 22, -130, 14);
    ctx.closePath();
    ctx.fill();

    // Gold decorative ribs
    ctx.strokeStyle = rgba(trim, 0.75);
    ctx.lineWidth = 3;
    for (let x = -80; x <= 80; x += 40) {
      ctx.beginPath();
      ctx.ellipse(x, 0, 18, 56, 0, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
    }

    // Watercolor blooms across envelope
    for (let i = 0; i < 8; i++) {
      paintWetBlotch(ctx, (rand() - 0.5) * 190, (rand() - 0.5) * 70, 36, 22, i % 2 ? cream : stripe, 0.16, 8400 + i * 23);
    }

    // Lower shading
    const shGrad = ctx.createLinearGradient(0, 10, 0, 58);
    shGrad.addColorStop(0, 'rgba(54,48,66,0)');
    shGrad.addColorStop(1, 'rgba(54,48,66,0.34)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(-130, 10, 260, 50);
    ctx.restore(); // end clip

    // Hull ink outline
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 0, 124, 56, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Nose cone cap
    ctx.fillStyle = rgba(trim, 0.9);
    ctx.beginPath();
    ctx.arc(124, 0, 6.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();
    ctx.stroke();

    // Suspension ropes down to gondola
    ctx.strokeStyle = 'rgba(72,56,42,0.72)';
    ctx.lineWidth = 1.4;
    const ropePts = [[-48, 50, -30, 82], [-18, 55, -14, 82], [18, 55, 14, 82], [48, 50, 30, 82]];
    for (const [x1, y1, x2, y2] of ropePts) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Wooden gondola basket
    ctx.fillStyle = rgba(wood, 0.96);
    ctx.beginPath();
    ctx.moveTo(-42, 80);
    ctx.lineTo(44, 80);
    ctx.quadraticCurveTo(40, 106, 26, 108);
    ctx.lineTo(-28, 108);
    ctx.quadraticCurveTo(-40, 106, -42, 80);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Warm portholes along gondola
    for (let px = -20; px <= 20; px += 20) {
      ctx.fillStyle = '#fae094';
      ctx.beginPath();
      ctx.arc(px, 94, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.restore();
    return c;
  }

  // =========================================================================
  // 11. LUMINOUS WATERCOLOR CRESCENT MOON (Climax centerpiece)
  // =========================================================================
  function createCrescentMoonSprite() {
    const size = 340;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rand = mulberry32(9911);

    ctx.save();
    ctx.translate(size / 2, size / 2);

    // Outer soft golden lunar watercolor aura
    const halo = ctx.createRadialGradient(0, 0, 48, 0, 0, 165);
    halo.addColorStop(0, 'rgba(255,244,196,0.44)');
    halo.addColorStop(0.55, 'rgba(246,226,158,0.16)');
    halo.addColorStop(1, 'rgba(246,226,158,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 165, 0, Math.PI * 2);
    ctx.fill();

    // Draw unmistakable crescent shape on temporary buffer so clip is crisp
    const buf = makeCanvas(size, size);
    const bctx = buf.getContext('2d');
    bctx.translate(size / 2, size / 2);

    const R = 104;
    bctx.beginPath();
    bctx.arc(0, 0, R, 0, Math.PI * 2);
    const mGrad = bctx.createRadialGradient(-24, -22, 10, 0, 0, R);
    mGrad.addColorStop(0, '#fff9dc');
    mGrad.addColorStop(0.58, '#f5e2a4');
    mGrad.addColorStop(1, '#dfc072');
    bctx.fillStyle = mGrad;
    bctx.fill();

    // Soft watercolor craters & warm blooms inside the moon
    bctx.save();
    bctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 35 + rand() * 58;
      paintWetBlotch(bctx, Math.cos(a) * dist, Math.sin(a) * dist, 10 + rand() * 18, 8 + rand() * 15, [212, 178, 104], 0.28, 9950 + i * 17);
    }
    // Carve out inner circle to form classic storybook crescent (opening toward upper-left so bear & bouquet sit snugly beside it!)
    bctx.globalCompositeOperation = 'destination-out';
    bctx.beginPath();
    bctx.arc(-44, -28, R * 0.84, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();

    ctx.drawImage(buf, -size / 2, -size / 2);

    // Delicate hand-inked crescent rim highlight & outline
    ctx.save();
    // Outer arc
    const dx = -44, dy = -28, r2 = R * 0.84;
    const d = Math.hypot(dx, dy);
    const baseAngle = Math.atan2(dy, dx);
    const alpha1 = Math.acos((R * R + d * d - r2 * r2) / (2 * R * d));
    const alpha2 = Math.acos((r2 * r2 + d * d - R * R) / (2 * r2 * d));
    ctx.strokeStyle = 'rgba(130,104,64,0.58)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, R, baseAngle + alpha1, baseAngle - alpha1 + Math.PI * 2);
    ctx.arc(dx, dy, r2, baseAngle + Math.PI + alpha2, baseAngle + Math.PI - alpha2, true);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return c;
  }

  // =========================================================================
  // 12. WATERCOLOR MOON RABBIT (drawn dynamically with waving/hopping)
  // =========================================================================
  WC.drawMoonRabbit = function (ctx, hop, wave, facing, scale) {
    ctx.save();
    ctx.scale((facing || 1) * (scale || 1), scale || 1);
    ctx.translate(0, -Math.abs(Math.sin(hop)) * 8);

    const fur = [252, 248, 236];
    const furShade = [226, 218, 202];
    const pink = [235, 174, 168];
    const ink = 'rgba(78,66,54,0.75)';

    // Fluffy round tail
    ctx.fillStyle = rgba(fur, 0.96);
    ctx.beginPath();
    ctx.arc(-11, 5, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Cute plump bunny body
    const bGrad = ctx.createRadialGradient(-2, -1, 2, 0, 3, 14);
    bGrad.addColorStop(0, rgba(fur, 0.98));
    bGrad.addColorStop(1, rgba(furShade, 0.96));
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.ellipse(0, 4, 10.5, 12, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Long bunny ears (swaying slightly with hop)
    const earTilt = Math.sin(hop) * 0.12;
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(i === 0 ? -2 : 4, -14);
      ctx.rotate((i === 0 ? -0.26 : 0.16) + earTilt);
      ctx.fillStyle = rgba(fur, 0.98);
      ctx.beginPath();
      ctx.ellipse(0, -9, 3.6, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(pink, 0.58);
      ctx.beginPath();
      ctx.ellipse(0, -8.5, 1.8, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, -9, 3.6, 10.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Round bunny head
    ctx.fillStyle = rgba(fur, 0.98);
    ctx.beginPath();
    ctx.ellipse(2, -10, 8.8, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Eye & pink cheek
    ctx.fillStyle = '#3b2e26';
    ctx.beginPath();
    ctx.arc(5.5, -11, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(pink, 0.55);
    ctx.beginPath();
    ctx.arc(4.2, -8.2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Little pink nose
    ctx.fillStyle = '#cf7f7a';
    ctx.beginPath();
    ctx.arc(10.2, -9.8, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Waving front paw
    ctx.save();
    ctx.translate(7, -1);
    ctx.rotate(-0.6 + Math.sin(wave) * 0.48);
    ctx.fillStyle = rgba(fur, 0.98);
    ctx.beginPath();
    ctx.ellipse(4.5, 0, 5.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  };

  // =========================================================================
  // INIT ALL SHARED ASSETS ONCE AT STARTUP
  // =========================================================================
  WC.initAssets = function () {
    const paperTile = createPaperTile();
    const skyWashes = createAllSkyWashes();
    const clouds = [];
    for (let t = 0; t < 3; t++) {
      clouds[t] = [];
      for (let v = 0; v < 3; v++) {
        clouds[t].push(createCloudSprite(t, v));
      }
    }
    const village = createVillageLayer();
    const birdFrames = createBirdFrames();
    const cloudSheep = createCloudSheepSprite();
    const airships = [createAirshipHull(0), createAirshipHull(1)];
    const crescentMoon = createCrescentMoonSprite();

    // Pre-warm a starter set of balloon sprites so frame 1 is silky smooth
    for (let i = 0; i < 10; i++) {
      WC.getBalloonSprite('round', i, 'plain', 0);
      WC.getBalloonSprite('oval', i, 'stripes', 0);
    }
    WC.getBalloonSprite('heart', 0, 'plain', 0);
    WC.getBalloonSprite('star', 9, 'glowStar', 0);

    return {
      paperTile,
      skyWashes,
      clouds,
      village,
      birdFrames,
      cloudSheep,
      airships,
      crescentMoon,
    };
  };

  global.WC = WC;
})(window);
