(function () {
  'use strict';
  const AWA = (window.AWA = window.AWA || {});

  // Virtual scene coordinates matching 16:9 concept-awa-v2.webp diorama
  AWA.VW = 1600;
  AWA.VH = 900;

  // Bathtub geometry (shared across room, foam, characters, input)
  AWA.TUB = {
    cx: 878,
    rimY: 545,
    rx: 438,
    ry: 82,
    bottomY: 795,
    waterY: 562,
    leftX: 440,
    rightX: 1316,
  };

  // Safe CanvasRenderingContext2D.roundRect polyfill for older iPadOS Safari versions
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
      let r = 0;
      if (typeof radii === 'number') r = radii;
      else if (Array.isArray(radii) && radii.length > 0) r = radii[0];
      r = Math.min(r, w * 0.5, h * 0.5);
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
      return this;
    };
  }

  // Faucet hitbox & position on the left-back wall above the tub
  AWA.FAUCET = {
    x: 568,
    y: 440,
    spoutX: 602,
    spoutY: 472,
    hitR: 74,
  };

  // Sauna door location (between Mt. Fuji mural and right milk shelf)
  AWA.SAUNA = {
    x: 1068,
    y: 230,
    w: 132,
    h: 256,
  };

  // Milk bottle shelf on the right wall
  AWA.SHELF = {
    x: 1316,
    y: 386,
    w: 220,
    maxBottles: 6,
  };

  // Hanging lantern on upper-left wall
  AWA.LANTERN = {
    x: 192,
    y: 86,
    w: 84,
    h: 108,
  };

  // Retro Showa mosaic color palette derived directly from concept-awa-v2.webp
  AWA.PAL = {
    grout: '#241610',
    groutMid: '#3a251b',
    groutLight: '#5a3f30',
    ink: '#1f130d',

    tealDeep: '#194d58',
    tealDark: '#1f6871',
    tealMid: '#2f8a8d',
    tealLight: '#58aba9',
    tealPale: '#8ec7c2',
    tealFrost: '#b9ddd7',

    creamBright: '#fbf2df',
    cream: '#f0dfc0',
    creamWarm: '#e3c89d',
    creamDark: '#cba878',
    ochre: '#c78c48',

    rustBright: '#c95c2d',
    rust: '#a64523',
    rustDark: '#7a2f17',
    rustDeep: '#521e10',

    woodLight: '#b97843',
    woodMid: '#8e5128',
    woodDark: '#633418',
    woodDeep: '#3d1e0e',

    fujiDark: '#1c3e68',
    fujiMid: '#2d6194',
    fujiLight: '#588db8',
    fujiSnow: '#f5efe2',
    fujiSnowShade: '#cddae4',
    pineDark: '#1b4a3d',
    pineMid: '#2b6b54',
    pineLight: '#4d8d6b',

    foamHighlight: '#fffdf7',
    foamCream: '#f6ebd7',
    foamWarm: '#ead8bc',
    foamShadow: '#b8ceda',
    foamDeep: '#799eb3',
    waveDeep: '#184b66',
    waveMid: '#2b7091',
    waveLight: '#5b9db8',

    lanternCore: '#fff2b2',
    lanternMid: '#ffbc57',
    lanternEdge: '#e06d24',
  };

  // 6 unmistakable visual stages (0..5) for Lesson 3 (clear stage transitions)
  AWA.STAGES = [
    {
      // Stage 0 (0-9): Crisp late afternoon sunlit sento
      name: 'afternoon',
      skyTop: '#568bb8',
      skyMid: '#94bfd6',
      skyBot: '#f0d6a8',
      sunGlow: 'rgba(255, 240, 195, 0.28)',
      beamAlpha: 0.16,
      beamColor: [255, 242, 200],
      lanternPower: 0.12,
      ambientTint: 'rgba(210, 238, 242, 0.06)',
      vignetteAlpha: 0.16,
      starsAlpha: 0.0,
      moonAlpha: 0.0,
    },
    {
      // Stage 1 (10-19): Warm golden hour, penguin arrives
      name: 'golden',
      skyTop: '#4c72a4',
      skyMid: '#d69964',
      skyBot: '#ffd182',
      sunGlow: 'rgba(255, 204, 118, 0.42)',
      beamAlpha: 0.28,
      beamColor: [255, 212, 130],
      lanternPower: 0.36,
      ambientTint: 'rgba(255, 196, 108, 0.08)',
      vignetteAlpha: 0.20,
      starsAlpha: 0.0,
      moonAlpha: 0.0,
    },
    {
      // Stage 2 (20-34): Vivid tangerine-coral sunset, lantern wakes up, foam overflows
      name: 'sunset',
      skyTop: '#3e477b',
      skyMid: '#c45b4e',
      skyBot: '#ff9e4f',
      sunGlow: 'rgba(255, 148, 74, 0.50)',
      beamAlpha: 0.24,
      beamColor: [255, 162, 92],
      lanternPower: 0.65,
      ambientTint: 'rgba(255, 138, 72, 0.11)',
      vignetteAlpha: 0.26,
      starsAlpha: 0.08,
      moonAlpha: 0.15,
    },
    {
      // Stage 3 (35-49): Dusk indigo, sauna bursts open with amber glow & cat arrives
      name: 'dusk',
      skyTop: '#242b57',
      skyMid: '#6e3d6b',
      skyBot: '#d9764a',
      sunGlow: 'rgba(235, 118, 72, 0.35)',
      beamAlpha: 0.10,
      beamColor: [255, 150, 90],
      lanternPower: 0.88,
      ambientTint: 'rgba(245, 148, 62, 0.12)',
      vignetteAlpha: 0.32,
      starsAlpha: 0.45,
      moonAlpha: 0.55,
    },
    {
      // Stage 4 (50-64): Starry twilight, dramatic warm lantern vs cool night sky, Great Wave
      name: 'twilight',
      skyTop: '#131b3a',
      skyMid: '#243666',
      skyBot: '#6a4b69',
      sunGlow: 'rgba(255, 180, 95, 0.22)',
      beamAlpha: 0.04,
      beamColor: [255, 190, 110],
      lanternPower: 1.0,
      ambientTint: 'rgba(255, 162, 68, 0.15)',
      vignetteAlpha: 0.36,
      starsAlpha: 0.88,
      moonAlpha: 0.92,
    },
    {
      // Stage 5 (65+): Cozy golden festival climax, full milk shelf, everyone gathered
      name: 'climax',
      skyTop: '#0e1633',
      skyMid: '#1f3363',
      skyBot: '#4e4873',
      sunGlow: 'rgba(255, 206, 120, 0.30)',
      beamAlpha: 0.06,
      beamColor: [255, 214, 135],
      lanternPower: 1.18,
      ambientTint: 'rgba(255, 182, 84, 0.19)',
      vignetteAlpha: 0.30,
      starsAlpha: 1.0,
      moonAlpha: 1.0,
    },
  ];

  // Deterministic PRNG (Mulberry32) so static mosaic tiles never flicker
  AWA.createRNG = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  AWA.clamp = function (v, min, max) {
    return v < min ? min : v > max ? max : v;
  };

  AWA.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  AWA.smoothstep = function (a, b, x) {
    const t = AWA.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Hex color parser & interpolator
  AWA.hexToRgb = function (hex) {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  };

  AWA.lerpColor = function (hexA, hexB, t) {
    const a = AWA.hexToRgb(hexA);
    const b = AWA.hexToRgb(hexB);
    const r = Math.round(a[0] + (b[0] - a[0]) * t);
    const g = Math.round(a[1] + (b[1] - a[1]) * t);
    const bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  };

  AWA.shadeHex = function (hex, delta) {
    const rgb = AWA.hexToRgb(hex);
    const r = AWA.clamp(Math.round(rgb[0] + delta), 0, 255);
    const g = AWA.clamp(Math.round(rgb[1] + delta), 0, 255);
    const b = AWA.clamp(Math.round(rgb[2] + delta), 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  };

  // Draw a single tactile ceramic mosaic tessera (slight bevel, ceramic glaze highlight, dark grout edge)
  AWA.drawTessera = function (ctx, x, y, w, h, color, rng, opts) {
    const gap = (opts && opts.gap) !== undefined ? opts.gap : 1.3;
    const jitter = (opts && opts.jitter) || 0;
    const jx = jitter ? (rng() - 0.5) * jitter : 0;
    const jy = jitter ? (rng() - 0.5) * jitter : 0;
    const tx = x + gap * 0.5 + jx;
    const ty = y + gap * 0.5 + jy;
    const tw = Math.max(1.5, w - gap);
    const th = Math.max(1.5, h - gap);

    // Subtle per-tile tonal variation so mosaic looks hand-glazed
    const toneShift = rng ? (rng() - 0.5) * 26 : 0;
    const baseFill = color.startsWith('#') ? AWA.shadeHex(color, toneShift) : color;

    ctx.fillStyle = baseFill;
    ctx.fillRect(tx, ty, tw, th);

    // Top-left ceramic glaze specular edge
    ctx.fillStyle = 'rgba(255, 248, 232, 0.24)';
    ctx.fillRect(tx, ty, tw, Math.min(2, th * 0.25));
    ctx.fillRect(tx, ty, Math.min(1.6, tw * 0.2), th);

    // Bottom-right glaze shadow
    ctx.fillStyle = 'rgba(28, 14, 8, 0.25)';
    ctx.fillRect(tx, ty + th - Math.min(2, th * 0.26), tw, Math.min(2, th * 0.26));
    ctx.fillRect(tx + tw - Math.min(1.6, tw * 0.2), ty, Math.min(1.6, tw * 0.2), th);
  };

  // Draw a quad tessera (for perspective walls, floor, curved tub staves, angled Mt. Fuji slopes)
  AWA.drawQuadTessera = function (ctx, p0, p1, p2, p3, color, rng, groutWidth) {
    const toneShift = rng ? (rng() - 0.5) * 24 : 0;
    const fill = color.startsWith('#') ? AWA.shadeHex(color, toneShift) : color;

    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.lineTo(p3[0], p3[1]);
    ctx.closePath();

    ctx.fillStyle = fill;
    ctx.fill();

    // Glaze glint on upper edge
    ctx.strokeStyle = 'rgba(255, 250, 235, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.stroke();

    // Grout line
    ctx.strokeStyle = AWA.PAL.grout;
    ctx.lineWidth = groutWidth || 1.4;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.lineTo(p3[0], p3[1]);
    ctx.closePath();
    ctx.stroke();
  };

  // Draw a rectangular grid of mosaic tiles with a color selector callback
  AWA.drawMosaicRect = function (ctx, x, y, w, h, tileW, tileH, colorFn, rng, opts) {
    ctx.fillStyle = (opts && opts.grout) || AWA.PAL.grout;
    ctx.fillRect(x, y, w, h);

    const cols = Math.max(1, Math.round(w / tileW));
    const rows = Math.max(1, Math.round(h / tileH));
    const cw = w / cols;
    const ch = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const col = colorFn(c, r, cols, rows, rng);
        if (!col) continue;
        AWA.drawTessera(ctx, x + c * cw, y + r * ch, cw, ch, col, rng, opts);
      }
    }
  };

  // Interpolate stage lighting parameters cleanly
  AWA.getStageLighting = function (stageFloat) {
    const clamped = AWA.clamp(stageFloat, 0, AWA.STAGES.length - 1);
    const idx = Math.floor(clamped);
    const next = Math.min(AWA.STAGES.length - 1, idx + 1);
    const t = clamped - idx;
    const a = AWA.STAGES[idx];
    const b = AWA.STAGES[next];
    return {
      skyTop: AWA.lerpColor(a.skyTop, b.skyTop, t),
      skyMid: AWA.lerpColor(a.skyMid, b.skyMid, t),
      skyBot: AWA.lerpColor(a.skyBot, b.skyBot, t),
      beamAlpha: AWA.lerp(a.beamAlpha, b.beamAlpha, t),
      beamColor: [
        Math.round(AWA.lerp(a.beamColor[0], b.beamColor[0], t)),
        Math.round(AWA.lerp(a.beamColor[1], b.beamColor[1], t)),
        Math.round(AWA.lerp(a.beamColor[2], b.beamColor[2], t)),
      ],
      lanternPower: AWA.lerp(a.lanternPower, b.lanternPower, t),
      vignetteAlpha: AWA.lerp(a.vignetteAlpha, b.vignetteAlpha, t),
      starsAlpha: AWA.lerp(a.starsAlpha, b.starsAlpha, t),
      moonAlpha: AWA.lerp(a.moonAlpha, b.moonAlpha, t),
      warmth: AWA.clamp(clamped / 5, 0, 1),
    };
  };
})();
