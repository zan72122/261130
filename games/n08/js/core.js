/* 雨上がり水たまりオーケストラ — core: constants, math, rng, noise, colors */
(function () {
  'use strict';
  const N8 = (window.N8 = window.N8 || {});
  const W = (N8.W = 1440), H = (N8.H = 1080);
  N8.HOR = 286;               // sky reflection mirror line
  N8.GY0 = 318; N8.GY1 = 1066; N8.GP = 1.35; // ground parameterisation for water grids
  const GY0 = N8.GY0, GY1 = N8.GY1, GP = N8.GP;

  const clamp = (N8.clamp = (v, a, b) => (v < a ? a : v > b ? b : v));
  N8.lerp = (a, b, t) => a + (b - a) * t;
  N8.smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  N8.yToT = (y) => Math.pow(clamp((y - GY0) / (GY1 - GY0), 0, 1), 1 / GP);
  N8.tToY = (t) => GY0 + (GY1 - GY0) * Math.pow(clamp(t, 0, 1), GP);
  // sprite perspective scale by ground y
  N8.pscale = (y) => clamp(0.34 + 0.66 * (y - 300) / 720, 0.3, 1.08);
  N8.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  N8.angLerp = (a, b, t) => { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * t; };

  // mulberry32
  N8.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const R = N8.rng(20261129);
  N8.rand = (a = 0, b = 1) => a + (b - a) * Math.random();
  N8.pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // value noise
  const P = new Uint8Array(512), G = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; G[i] = R(); }
  for (let i = 255; i > 0; i--) { const j = (R() * (i + 1)) | 0; const t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  function noise2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = G[P[P[X] + Y]], b = G[P[P[X + 1] + Y]], c = G[P[P[X] + Y + 1]], d = G[P[P[X + 1] + Y + 1]];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  N8.noise2 = noise2;
  N8.fbm = function (x, y, oct = 4) {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  };

  // colors
  N8.hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  N8.cmix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  N8.rgba = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : +a.toFixed(3)) + ')';
  N8.shade = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)];
  N8.mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

  // pentatonic scale (C major pentatonic) midi numbers, low -> high
  N8.SCALE = [43, 45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
  N8.mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
})();
