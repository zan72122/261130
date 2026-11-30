(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});

  const PI = Math.PI;
  const TAU = Math.PI * 2;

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

  function damp(a, b, lambda, dt) {
    return lerp(a, b, 1 - Math.exp(-lambda * dt));
  }

  function angleDiff(from, to) {
    let d = ((to - from + PI) % TAU + TAU) % TAU - PI;
    return d;
  }

  function dampAngle(from, to, lambda, dt) {
    return from + angleDiff(from, to) * (1 - Math.exp(-lambda * dt));
  }

  function distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function randInt(min, max) {
    return Math.floor(rand(min, max + 1));
  }

  // Deterministic seeded PRNG (mulberry32) for consistent rich reef silhouettes
  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Smooth multi-octave harmonic value for organic underwater drift
  function wave2D(x, y, t) {
    return (
      Math.sin(x * 0.0042 + t * 0.45) * 0.5 +
      Math.cos(y * 0.0051 - t * 0.37) * 0.35 +
      Math.sin((x + y) * 0.0028 + t * 0.23) * 0.15
    );
  }

  function lerpRgb(c1, c2, t) {
    return [
      Math.round(c1[0] + (c2[0] - c1[0]) * t),
      Math.round(c1[1] + (c2[1] - c1[1]) * t),
      Math.round(c1[2] + (c2[2] - c1[2]) * t)
    ];
  }

  function rgbStr(c, a) {
    if (a === undefined) {
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    }
    return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
  }

  NS.M = {
    PI,
    TAU,
    clamp,
    lerp,
    smoothstep,
    damp,
    angleDiff,
    dampAngle,
    distSq,
    dist,
    rand,
    randInt,
    createRng,
    wave2D,
    lerpRgb,
    rgbStr
  };
})(window);
