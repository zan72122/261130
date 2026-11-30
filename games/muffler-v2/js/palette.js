(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  // World logical dimensions (landscape panoramic felt diorama)
  M.WORLD = {
    width: 2680,
    height: 900,
    groundY: 745,
    giraffeX: 355,
    giraffeY: 738,
    neckX: 370,
    neckBaseY: 445,
    brookX: 1615,
    brookWidth: 255,
    heartCenterX: 2180,
    heartCenterY: 575,
  };

  // Milestones (lenient, purely wrap-count based so they always trigger naturally)
  M.MILESTONES = {
    FIRST_BIRD: 8,
    CAT_APPEAR: 12,
    MOUSE_HILL: 16,
    RABBIT_SCARF: 26,
    FOX_SCARF: 32,
    BROOK_BRIDGE: 40,
    CLIMAX_HEARTH: 55,
  };

  // Pattern families cycled by long-press bird yarn delivery
  // 0: Stripes (編み縞), 1: Polka Dots (水玉), 2: Zigzag (ジグザグ)
  M.PATTERNS = {
    STRIPES: 0,
    DOTS: 1,
    ZIGZAG: 2,
  };

  // Authentic cozy wool yarn colors sampled from concept-muffler-v2.webp + warm companions
  M.YARN_COLORS = [
    {
      id: 'crimson',
      base: '#b7322e',
      light: '#d8554f',
      dark: '#791b19',
      stitch: '#e9847c',
      contrast: '#f2e8d4',
      noteOffset: 0,
    },
    {
      id: 'cream',
      base: '#ebe1cd',
      light: '#fbf6ea',
      dark: '#bfb195',
      stitch: '#d4c6ab',
      contrast: '#b7322e',
      noteOffset: 2,
    },
    {
      id: 'teal',
      base: '#337586',
      light: '#5298aa',
      dark: '#1d4b58',
      stitch: '#7bbad0',
      contrast: '#f2e8d4',
      noteOffset: 4,
    },
    {
      id: 'mustard',
      base: '#d89c2e',
      light: '#f1be58',
      dark: '#9b6a15',
      stitch: '#f9d888',
      contrast: '#791b19',
      noteOffset: 7,
    },
    {
      id: 'berry',
      base: '#c25772',
      light: '#e07a94',
      dark: '#853048',
      stitch: '#f3a4b8',
      contrast: '#fbf6ea',
      noteOffset: 9,
    },
    {
      id: 'sage',
      base: '#547e54',
      light: '#75a173',
      dark: '#335235',
      stitch: '#9ec49a',
      contrast: '#f7e6c4',
      noteOffset: 12,
    },
  ];

  // 6 unmistakable world atmosphere stages (Lesson 3: clear step-changes in light, color, snow, warmth)
  M.STAGES = [
    {
      // Stage 0: 0..7 wraps — Cozy Quiet Morning Cabin
      minWraps: 0,
      skyTop: '#d3dce2',
      skyBottom: '#efe5d6',
      ambientWash: 'rgba(255, 224, 178, 0.08)',
      sunbeamColor: 'rgba(255, 232, 186, 0.14)',
      sunbeamStrength: 0.45,
      snowRate: 0.35,
      snowSize: 1.0,
      snowAccumTarget: 0.12,
      hillTint: 'rgba(109, 116, 70, 0.0)',
      fairyLights: 0,
      hearthGlow: 0.15,
      vignette: 'rgba(42, 24, 14, 0.24)',
    },
    {
      // Stage 1: 8..15 wraps — Sunny Golden Knit Morning (Birds Arrive)
      minWraps: 8,
      skyTop: '#c2d6e3',
      skyBottom: '#f8e7c7',
      ambientWash: 'rgba(255, 214, 145, 0.14)',
      sunbeamColor: 'rgba(255, 228, 162, 0.26)',
      sunbeamStrength: 0.85,
      snowRate: 0.6,
      snowSize: 1.12,
      snowAccumTarget: 0.28,
      hillTint: 'rgba(255, 232, 175, 0.07)',
      fairyLights: 0,
      hearthGlow: 0.28,
      vignette: 'rgba(48, 28, 14, 0.20)',
    },
    {
      // Stage 2: 16..25 wraps — Rosy Apricot Midday Snow (Mouse Hill)
      minWraps: 16,
      skyTop: '#b7c7db',
      skyBottom: '#f7d6be',
      ambientWash: 'rgba(255, 198, 152, 0.16)',
      sunbeamColor: 'rgba(255, 212, 156, 0.30)',
      sunbeamStrength: 0.95,
      snowRate: 0.9,
      snowSize: 1.22,
      snowAccumTarget: 0.48,
      hillTint: 'rgba(248, 225, 200, 0.14)',
      fairyLights: 0.15,
      hearthGlow: 0.42,
      vignette: 'rgba(54, 28, 18, 0.22)',
    },
    {
      // Stage 3: 26..39 wraps — Honey-Gold Woodland Afternoon (Rabbit & Fox)
      minWraps: 26,
      skyTop: '#96a9c8',
      skyBottom: '#f2be8f',
      ambientWash: 'rgba(255, 182, 112, 0.20)',
      sunbeamColor: 'rgba(255, 196, 118, 0.34)',
      sunbeamStrength: 1.0,
      snowRate: 1.25,
      snowSize: 1.32,
      snowAccumTarget: 0.68,
      hillTint: 'rgba(255, 215, 175, 0.20)',
      fairyLights: 0.45,
      hearthGlow: 0.62,
      vignette: 'rgba(58, 26, 16, 0.26)',
    },
    {
      // Stage 4: 40..54 wraps — Sunset Rose & Lantern Brook (Ducks Cross Bridge)
      minWraps: 40,
      skyTop: '#6c7ca8',
      skyBottom: '#e59d82',
      ambientWash: 'rgba(248, 154, 112, 0.22)',
      sunbeamColor: 'rgba(255, 184, 116, 0.30)',
      sunbeamStrength: 0.8,
      snowRate: 1.65,
      snowSize: 1.44,
      snowAccumTarget: 0.85,
      hillTint: 'rgba(245, 200, 185, 0.24)',
      fairyLights: 0.78,
      hearthGlow: 0.84,
      vignette: 'rgba(42, 20, 22, 0.30)',
    },
    {
      // Stage 5: 55+ wraps — Deep Winter Hearth Twilight Climax (All Together!)
      minWraps: 55,
      skyTop: '#314068',
      skyBottom: '#b87266',
      ambientWash: 'rgba(255, 164, 78, 0.24)',
      sunbeamColor: 'rgba(255, 196, 108, 0.38)',
      sunbeamStrength: 1.15,
      snowRate: 2.25,
      snowSize: 1.56,
      snowAccumTarget: 1.0,
      hillTint: 'rgba(255, 214, 168, 0.28)',
      fairyLights: 1.0,
      hearthGlow: 1.15,
      vignette: 'rgba(28, 14, 16, 0.34)',
    },
  ];

  // Utility math helpers
  M.clamp = function (v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  };

  M.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  M.smoothstep = function (t) {
    t = M.clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

  M.dist = function (x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  };

  M.hexToRgb = function (hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  };

  M.lerpColor = function (hexA, hexB, t) {
    const a = M.hexToRgb(hexA);
    const b = M.hexToRgb(hexB);
    const r = Math.round(M.lerp(a.r, b.r, t));
    const g = Math.round(M.lerp(a.g, b.g, t));
    const bl = Math.round(M.lerp(a.b, b.b, t));
    return `rgb(${r}, ${g}, ${bl})`;
  };

  // Deterministic pseudo-random generator for reproducible felt craft details
  M.seededRandom = function (seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  };

  M.getStageIndex = function (wrapsCount) {
    let idx = 0;
    for (let i = M.STAGES.length - 1; i >= 0; i--) {
      if (wrapsCount >= M.STAGES[i].minWraps) {
        idx = i;
        break;
      }
    }
    return idx;
  };
})(window);
