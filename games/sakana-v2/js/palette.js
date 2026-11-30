(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { clamp, lerp, lerpRgb, rgbStr } = NS.M;

  // Strictly Indigo + Gold Art Bible palette across 3 unmistakably distinct depth stages:
  // 0.0 = Surface (~19 fish): Luminous sunlit cerulean-indigo + thick, bright golden sunbeams
  // 0.5 = Twilight (20-44 fish): Velvety twilight purple-indigo, a clear step darker + thinner, dimmer rays
  // 1.0 = Midnight (45+ fish): Deep abyssal midnight indigo, rays nearly gone, bioluminescence dominates!
  const LAYERS = {
    surface: {
      bgTop: [28, 78, 126],
      bgMid: [15, 48, 86],
      bgBot: [7, 22, 46],
      haze: [54, 114, 166],
      rayCore: [255, 238, 182],
      rayEdge: [232, 174, 84],
      fishBody: [7, 19, 36],
      fishBodyLight: [16, 38, 66],
      fishRimBright: [255, 228, 152],
      fishRimSoft: [212, 158, 74],
      reefFar: [14, 38, 66],
      reefMid: [9, 24, 46],
      reefNear: [5, 14, 28],
      reefRim: [218, 168, 88],
      plankton: [255, 232, 168],
      glowAccent: [255, 218, 134]
    },
    twilight: {
      bgTop: [40, 24, 82],
      bgMid: [22, 14, 54],
      bgBot: [8, 6, 26],
      haze: [62, 32, 98],
      rayCore: [238, 198, 150],
      rayEdge: [168, 108, 92],
      fishBody: [8, 10, 28],
      fishBodyLight: [22, 18, 52],
      fishRimBright: [255, 212, 144],
      fishRimSoft: [188, 128, 84],
      reefFar: [18, 14, 42],
      reefMid: [10, 9, 28],
      reefNear: [5, 5, 16],
      reefRim: [192, 138, 92],
      plankton: [255, 228, 164],
      glowAccent: [255, 206, 128]
    },
    midnight: {
      bgTop: [3, 6, 18],
      bgMid: [2, 4, 13],
      bgBot: [1, 2, 6],
      haze: [8, 12, 28],
      rayCore: [204, 184, 138],
      rayEdge: [104, 86, 56],
      fishBody: [8, 15, 34],
      fishBodyLight: [15, 24, 48],
      fishRimBright: [255, 238, 176],
      fishRimSoft: [198, 156, 86],
      reefFar: [4, 7, 18],
      reefMid: [2, 4, 12],
      reefNear: [1, 2, 7],
      reefRim: [148, 114, 62],
      plankton: [255, 244, 196],
      glowAccent: [255, 230, 152]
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
    if (d < 0.5) {
      out.rayStrength = lerp(1.38, 0.46, t);
      out.rayWidthScale = lerp(1.32, 0.62, t);
      out.surfaceVisibility = lerp(1.0, 0.34, t);
      out.bioStrength = lerp(0.25, 0.85, t);
      out.hazeAlpha = lerp(0.36, 0.26, t);
    } else {
      out.rayStrength = lerp(0.46, 0.04, t);
      out.rayWidthScale = lerp(0.62, 0.30, t);
      out.surfaceVisibility = lerp(0.34, 0.02, t);
      out.bioStrength = lerp(0.85, 1.75, t);
      out.hazeAlpha = lerp(0.26, 0.11, t);
    }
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
    const nx = x / Math.max(1, w);
    const ny = y / Math.max(1, h);
    const rayAngle = 0.62 + Math.sin(time * 0.14) * 0.055;
    const u = nx - ny * rayAngle;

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

    const verticalFade = clamp(1.18 - ny * 0.78, 0.18, 1.0);
    // Sunbeams fade sharply as the ocean dives from surface -> twilight -> midnight
    const depthScale = depth < 0.5 ? lerp(1.08, 0.46, depth * 2) : lerp(0.46, 0.08, (depth - 0.5) * 2);
    return clamp(light * verticalFade * depthScale, 0, 1.2);
  }

  NS.Palette = {
    samplePalette,
    sampleSunbeamLight,
    Sprites,
    rgbStr
  };
})(window);
