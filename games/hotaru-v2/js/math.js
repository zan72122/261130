(function (global) {
  'use strict';

  const Hotaru = (global.Hotaru = global.Hotaru || {});

  // Mulberry32 deterministic PRNG for consistent handcrafted art
  function createRNG(seed) {
    let a = seed >>> 0;
    return function rand() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutCubic(t) {
    const k = clamp(t, 0, 1);
    return 1 - Math.pow(1 - k, 3);
  }

  function easeInOutSine(t) {
    const k = clamp(t, 0, 1);
    return -(Math.cos(Math.PI * k) - 1) * 0.5;
  }

  function damp(current, target, lambda, dt) {
    return lerp(current, target, 1 - Math.exp(-lambda * dt));
  }

  // Fast 2D hash value noise for organic sumi washes and washi fibers
  function hash2(ix, iy, seed) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise2D(x, y, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, seed);
    const b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed);
    const d = hash2(ix + 1, iy + 1, seed);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  }

  function fbm2D(x, y, octaves, seed) {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += valueNoise2D(x * freq, y * freq, seed + i * 97) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return val / norm;
  }

  function createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Palette strictly adhering to Art Bible: Washi, Sumi Black, Gold, Firefly Green
  const PALETTE = {
    washiLight: '#e4dcc7',
    washiMid: '#d5cbb4',
    washiDeep: '#bdb299',
    sumiInk: '#111214',
    sumiCharcoal: '#202224',
    sumiWashDark: '#343534',
    sumiWashMid: '#5a5953',
    sumiWashLight: '#8a867b',
    goldBright: '#fff4c2',
    goldCore: '#f6d26c',
    goldDeep: '#c89232',
    goldWarm: '#e6b84c',
    greenBright: '#e8ffbe',
    greenCore: '#b4ec62',
    greenDeep: '#6aa834',
  };

  Hotaru.Math = {
    createRNG,
    clamp,
    lerp,
    smoothstep,
    easeOutCubic,
    easeInOutSine,
    damp,
    valueNoise2D,
    fbm2D,
    createCanvas,
    PALETTE,
  };
})(window);
