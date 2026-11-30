(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { clamp, lerp, lerpRgb, rgbStr } = NS.M;

  // Strictly Indigo + Gold Art Bible palette across 3 depth layers:
  // 0.0 = Sunlit deep-indigo surface (matches concept-sakana-v2.webp)
  // 0.5 = Twilight layer (deep indigo infused with velvety twilight violet)
  // 1.0 = Midnight layer (abyssal midnight indigo with luminous golden bioluminescence)
  const LAYERS = {
    surface: {
      bgTop: [14, 38, 66],
      bgMid: [7, 22, 42],
      bgBot: [3, 10, 22],
      haze: [24, 52, 82],
      rayCore: [255, 228, 165],
      rayEdge: [214, 158, 72],
      fishBody: [6, 15, 29],
      fishBodyLight: [14, 30, 52],
      fishRimBright: [255, 224, 148],
      fishRimSoft: [204, 149, 68],
      reefFar: [8, 22, 40],
      reefMid: [5, 14, 28],
      reefNear: [3, 9, 19],
      reefRim: [212, 160, 82],
      plankton: [255, 232, 168],
      glowAccent: [255, 214, 128]
    },
    twilight: {
      bgTop: [19, 22, 56],
      bgMid: [11, 14, 39],
      bgBot: [4, 7, 21],
      haze: [36, 28, 68],
      rayCore: [246, 206, 148],
      rayEdge: [186, 124, 74],
      fishBody: [7, 11, 27],
      fishBodyLight: [19, 20, 48],
      fishRimBright: [255, 214, 142],
      fishRimSoft: [192, 134, 78],
      reefFar: [12, 14, 36],
      reefMid: [7, 10, 26],
      reefNear: [4, 6, 16],
      reefRim: [196, 142, 86],
      plankton: [255, 228, 162],
      glowAccent: [255, 204, 126]
    },
    midnight: {
      bgTop: [6, 12, 30],
      bgMid: [4, 8, 22],
      bgBot: [2, 4, 12],
      haze: [16, 22, 48],
      rayCore: [232, 206, 154],
      rayEdge: [142, 114, 72],
      fishBody: [4, 7, 18],
      fishBodyLight: [11, 17, 36],
      fishRimBright: [255, 234, 168],
      fishRimSoft: [188, 144, 74],
      reefFar: [6, 10, 24],
      reefMid: [4, 7, 17],
      reefNear: [2, 4, 11],
      reefRim: [176, 136, 74],
      plankton: [255, 240, 186],
      glowAccent: [255, 224, 144]
    }
  };

  function samplePalette(depth) {
    const d = clamp(depth, 0, 1);
    const a = d < 0.5 ? LAYERS.surface : LAYERS.twilight;
    const b = d < 0.5 ? LAYERS.twilight : LAYERS.midnight;
    const t = d < 0.5 ? d * 2 : (d - 0.5) * 2;
    const out = {};
    for (const k in a) {
      out[k] = lerpRgb(a[k], b[k], t);
    }
    out.depth = d;
    out.rayStrength = lerp(1.0, 0.42, d);
    out.surfaceVisibility = clamp(1 - d * 1.15, 0.12, 1);
    out.bioStrength = lerp(0.55, 1.35, d);
    return out;
  }

  // Pre-rendered soft glow sprites for ultra-fast 60fps drawing (no shadowBlur!)
  function createGlowSprite(size, innerRgba, midRgba, outerRgba) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const r = size * 0.5;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, innerRgba);
    g.addColorStop(0.32, midRgba);
    g.addColorStop(0.7, outerRgba);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  function createVignetteSprite() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(256, 250, 118, 256, 256, 345);
    g.addColorStop(0, 'rgba(2, 6, 14, 0)');
    g.addColorStop(0.58, 'rgba(2, 6, 14, 0.16)');
    g.addColorStop(0.84, 'rgba(2, 5, 12, 0.58)');
    g.addColorStop(1, 'rgba(1, 3, 9, 0.88)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    return c;
  }

  const Sprites = {
    goldGlow: null,
    warmStar: null,
    softMist: null,
    vignette: null,
    init() {
      if (this.goldGlow) return;
      this.goldGlow = createGlowSprite(
        96,
        'rgba(255, 244, 206, 0.95)',
        'rgba(255, 208, 116, 0.45)',
        'rgba(218, 152, 54, 0.09)'
      );
      this.warmStar = createGlowSprite(
        64,
        'rgba(255, 250, 228, 1.0)',
        'rgba(255, 224, 150, 0.42)',
        'rgba(220, 172, 86, 0.06)'
      );
      this.softMist = createGlowSprite(
        160,
        'rgba(255, 226, 164, 0.24)',
        'rgba(214, 166, 88, 0.10)',
        'rgba(26, 48, 82, 0.02)'
      );
      this.vignette = createVignetteSprite();
    }
  };

  // Compute how strongly a point (x, y) is illuminated by the top-left diagonal sunbeams
  function sampleSunbeamLight(x, y, w, h, time, depth) {
    // Diagonal coordinate perpendicular to sunrays coming from top-left (~56 deg)
    const nx = x / Math.max(1, w);
    const ny = y / Math.max(1, h);
    const rayAngle = 0.62 + Math.sin(time * 0.14) * 0.055;
    const u = nx - ny * rayAngle;

    // Combine 4 gentle swaying shafts matching the rendered sunbeams
    let light = 0;
    const beams = [
      { center: 0.06, width: 0.09, phase: 0.2 },
      { center: 0.19, width: 0.12, phase: 1.5 },
      { center: 0.34, width: 0.11, phase: 2.8 },
      { center: 0.50, width: 0.09, phase: 4.1 }
    ];
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i];
      const c = b.center + Math.sin(time * 0.22 + b.phase) * 0.028;
      const d = (u - c) / b.width;
      const pulse = 0.78 + 0.22 * Math.sin(time * 0.35 + b.phase * 1.7);
      light += Math.exp(-d * d * 2.2) * pulse;
    }

    // Attenuate slightly toward bottom, retain rim glow near center vortex
    const verticalFade = clamp(1.18 - ny * 0.78, 0.18, 1.0);
    const depthScale = lerp(1.0, 0.55, depth);
    return clamp(light * verticalFade * depthScale, 0, 1.15);
  }

  NS.Palette = {
    samplePalette,
    sampleSunbeamLight,
    Sprites,
    rgbStr
  };
})(window);
