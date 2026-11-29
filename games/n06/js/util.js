'use strict';
/* ふわふわ雲の床屋さん — 共通ユーティリティ */
(function () {
  const U = (window.U = {});
  U.TAU = Math.PI * 2;
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (t) => { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  U.easeOut = (t) => 1 - Math.pow(1 - U.clamp(t, 0, 1), 3);
  U.rand = (a = 0, b = 1) => a + (b - a) * Math.random();
  U.randi = (a, b) => Math.floor(a + (b - a + 1) * Math.random());
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.chance = (p) => Math.random() < p;
  U.mkRng = (seed) => {
    let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  };
  U.angDiff = (a, b) => { let d = (b - a) % U.TAU; if (d > Math.PI) d -= U.TAU; if (d < -Math.PI) d += U.TAU; return d; };
  U.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  U.segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay; const l2 = dx * dx + dy * dy;
    let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = U.clamp(t, 0, 1);
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  };
  // 1D / 2D value noise
  const P = new Float32Array(1024); for (let i = 0; i < 1024; i++) P[i] = Math.random();
  U.noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return P[i & 1023] * (1 - u) + P[(i + 1) & 1023] * u; };
  U.noise2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const h = (a, b) => P[(a * 57 + b * 131) & 1023];
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  U.hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  U.rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  U.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  U.hsl = (h, s, l) => {
    h = ((h % 360) + 360) % 360 / 360; s /= 100; l /= 100;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  };
  U.hueMix = (h1, w1, h2, w2) => { // 色相の円環平均
    const a1 = h1 * Math.PI / 180, a2 = h2 * Math.PI / 180;
    const x = Math.cos(a1) * w1 + Math.cos(a2) * w2, y = Math.sin(a1) * w1 + Math.sin(a2) * w2;
    return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
  };
  // ばね
  U.spring = (o, k, target, stiff, damp, dt) => {
    const vk = k + 'V';
    o[vk] = (o[vk] || 0) + ((target - o[k]) * stiff - o[vk] * damp) * dt;
    o[k] += o[vk] * dt;
  };
  U.now = () => performance.now() / 1000;
})();
