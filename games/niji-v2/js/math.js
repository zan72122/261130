(function (global) {
  'use strict';

  const NijiMath = {};

  NijiMath.clamp = function (v, min, max) {
    return v < min ? min : v > max ? max : v;
  };

  NijiMath.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  NijiMath.smoothstep = function (a, b, x) {
    const t = NijiMath.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  NijiMath.easeOutCubic = function (t) {
    return 1 - Math.pow(1 - t, 3);
  };

  NijiMath.easeOutBack = function (t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  NijiMath.easeInOutSine = function (t) {
    return -(Math.cos(Math.PI * t) - 1) / 2;
  };

  // Mulberry32 deterministic PRNG
  NijiMath.createRNG = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  NijiMath.hash1 = function (n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  NijiMath.hash2 = function (x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  NijiMath.hsl = function (h, s, l, a) {
    const hh = ((h % 360) + 360) % 360;
    const ss = NijiMath.clamp(s, 0, 100);
    const ll = NijiMath.clamp(l, 0, 100);
    if (a === undefined || a >= 1) {
      return 'hsl(' + hh.toFixed(1) + ',' + ss.toFixed(1) + '%,' + ll.toFixed(1) + '%)';
    }
    return 'hsla(' + hh.toFixed(1) + ',' + ss.toFixed(1) + '%,' + ll.toFixed(1) + '%,' + a.toFixed(3) + ')';
  };

  // Bridge geometry: grand lower stained-glass arch matching concept-niji-v2.webp
  // Returns ellipse center (cx, cy), radii (rx, ry), start/end angles for walking & drawing
  NijiMath.getBridgeMetrics = function (W, H) {
    // Center below screen so arch spans smoothly from left-lower to right-lower
    // Apex around y = 0.515 * H, touching sides near y = 0.86 * H
    const cx = W * 0.5;
    const apexY = H * 0.515;
    const rx = W * 0.56;
    const ry = H * 0.48;
    const cy = apexY + ry;
    return {
      cx: cx,
      cy: cy,
      rx: rx,
      ry: ry,
      apexY: apexY
    };
  };

  // Evaluate point and tangent angle on the bridge top surface for u in [0, 1] (left to right)
  NijiMath.bridgePoint = function (W, H, u, offsetY) {
    const m = NijiMath.getBridgeMetrics(W, H);
    const off = offsetY || 0;
    // Angle from left-bottom to right-bottom around top of ellipse
    // Left side angle ~ PI + 0.34, top = 1.5*PI, right side ~ 2*PI - 0.34
    const thetaStart = Math.PI + 0.42;
    const thetaEnd = Math.PI * 2 - 0.42;
    const theta = NijiMath.lerp(thetaStart, thetaEnd, u);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const rx = m.rx + off;
    const ry = m.ry + off;
    const x = m.cx + cosT * rx;
    const y = m.cy + sinT * ry;
    // Tangent dx/dtheta = -sinT * rx, dy/dtheta = cosT * ry
    const dx = -sinT * rx;
    const dy = cosT * ry;
    const angle = Math.atan2(dy, dx);
    return { x: x, y: y, angle: angle, theta: theta };
  };

  // Evaluate point on any concentric upper rainbow dome arc (center near valley sun)
  NijiMath.getDomeCenter = function (W, H) {
    return {
      cx: W * 0.5,
      cy: H * 0.535,
      // Inner sunburst semicircle radius right behind the bridge animals (matches concept-niji-v2.webp)
      baseR: H * 0.195,
      maxR: H * 0.565
    };
  };

  // Evaluate point along the Milestone 18+ Rainbow River Slide (curves from lower bridge arch into river)
  NijiMath.slidePoint = function (W, H, t) {
    // Starts on left-center underside of bridge, sweeps down-right into central river pool
    const p0x = W * 0.345;
    const p0y = H * 0.565;
    const p1x = W * 0.39;
    const p1y = H * 0.72;
    const p2x = W * 0.47;
    const p2y = H * 0.765;
    const p3x = W * 0.515;
    const p3y = H * 0.815;
    const it = 1 - t;
    const x = it * it * it * p0x + 3 * it * it * t * p1x + 3 * it * t * t * p2x + t * t * t * p3x;
    const y = it * it * it * p0y + 3 * it * it * t * p1y + 3 * it * t * t * p2y + t * t * t * p3y;
    const dx = 3 * it * it * (p1x - p0x) + 6 * it * t * (p2x - p1x) + 3 * t * t * (p3x - p2x);
    const dy = 3 * it * it * (p1y - p0y) + 6 * it * t * (p2y - p1y) + 3 * t * t * (p3y - p2y);
    return { x: x, y: y, angle: Math.atan2(dy, dx) };
  };

  // Evaluate point along the Milestone 28+ Rainbow Staircase climbing to the Cloud House
  NijiMath.stairPoint = function (W, H, t) {
    // Starts near right-center of bridge, arcs gracefully up-right onto the upper cloud sanctuary
    const p0x = W * 0.59;
    const p0y = H * 0.520;
    const p1x = W * 0.655;
    const p1y = H * 0.40;
    const p2x = W * 0.685;
    const p2y = H * 0.285;
    const p3x = W * 0.735;
    const p3y = H * 0.242;
    const it = 1 - t;
    const x = it * it * it * p0x + 3 * it * it * t * p1x + 3 * it * t * t * p2x + t * t * t * p3x;
    const y = it * it * it * p0y + 3 * it * it * t * p1y + 3 * it * t * t * p2y + t * t * t * p3y;
    return { x: x, y: y };
  };

  global.NijiMath = NijiMath;
})(window);
