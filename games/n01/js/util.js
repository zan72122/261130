/* まほうの洗濯機 — utilities */
(function () {
  'use strict';
  var N1 = (window.N1 = window.N1 || {});
  var U = (N1.U = {});

  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.sstep = function (a, b, x) {
    var t = U.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  U.rand = function (a, b) {
    if (a === undefined) return Math.random();
    return a + Math.random() * (b - a);
  };
  U.randi = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  U.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  U.dist = function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); };
  U.approach = function (cur, target, rate, dt) { return cur + (target - cur) * (1 - Math.exp(-rate * dt)); };
  U.angDiff = function (a, b) {
    var d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  U.easeOutBack = function (t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  U.easeInOut = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  U.easeOut = function (t) { return 1 - (1 - t) * (1 - t); };

  // seeded RNG
  U.rng = function (seed) {
    var s = seed >>> 0;
    return function () {
      s += 0x6d2b79f5;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // value noise
  function hash(i) {
    var x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  U.noise1 = function (x) {
    var i = Math.floor(x), f = x - i;
    var u = f * f * (3 - 2 * f);
    return U.lerp(hash(i), hash(i + 1), u) * 2 - 1;
  };
  U.noise2 = function (x, y) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = hash(ix + iy * 57), b = hash(ix + 1 + iy * 57), c = hash(ix + (iy + 1) * 57), d = hash(ix + 1 + (iy + 1) * 57);
    return U.lerp(U.lerp(a, b, ux), U.lerp(c, d, ux), uy) * 2 - 1;
  };

  // ---------- colour ----------
  // custom "paint" cube: RYB -> RGB, tuned to stay bright and kid-friendly
  var CUBE = {
    w: [1, 1, 1],
    r: [0.94, 0.24, 0.3],
    y: [1.0, 0.88, 0.28],
    b: [0.22, 0.47, 0.93],
    o: [1.0, 0.56, 0.2],
    p: [0.62, 0.3, 0.8],
    g: [0.24, 0.74, 0.42],
    k: [0.46, 0.36, 0.42]
  };
  U.ryb2rgb = function (c) {
    var r = U.clamp(c[0], 0, 1), y = U.clamp(c[1], 0, 1), b = U.clamp(c[2], 0, 1);
    var out = [0, 0, 0];
    for (var i = 0; i < 3; i++) {
      var c000 = CUBE.w[i], c100 = CUBE.r[i], c010 = CUBE.y[i], c001 = CUBE.b[i];
      var c110 = CUBE.o[i], c101 = CUBE.p[i], c011 = CUBE.g[i], c111 = CUBE.k[i];
      var x0 = U.lerp(c000, c100, r), x1 = U.lerp(c010, c110, r);
      var x2 = U.lerp(c001, c101, r), x3 = U.lerp(c011, c111, r);
      var y0 = U.lerp(x0, x1, y), y1 = U.lerp(x2, x3, y);
      out[i] = U.lerp(y0, y1, b);
    }
    return out;
  };
  // inverse by search (used at init for palettes)
  U.rgb2ryb = function (rgb) {
    var best = [0, 0, 0], bestD = 1e9;
    var N = 12;
    for (var a = 0; a <= N; a++) for (var b = 0; b <= N; b++) for (var c = 0; c <= N; c++) {
      var t = [a / N, b / N, c / N];
      var o = U.ryb2rgb(t);
      var d = (o[0] - rgb[0]) * (o[0] - rgb[0]) + (o[1] - rgb[1]) * (o[1] - rgb[1]) + (o[2] - rgb[2]) * (o[2] - rgb[2]);
      if (d < bestD) { bestD = d; best = t; }
    }
    // refine
    var step = 1 / N;
    for (var it = 0; it < 4; it++) {
      step *= 0.5;
      var improved = true;
      while (improved) {
        improved = false;
        for (var k = 0; k < 3; k++) for (var s = -1; s <= 1; s += 2) {
          var t2 = best.slice();
          t2[k] = U.clamp(t2[k] + s * step, 0, 1);
          var o2 = U.ryb2rgb(t2);
          var d2 = (o2[0] - rgb[0]) * (o2[0] - rgb[0]) + (o2[1] - rgb[1]) * (o2[1] - rgb[1]) + (o2[2] - rgb[2]) * (o2[2] - rgb[2]);
          if (d2 < bestD - 1e-9) { bestD = d2; best = t2; improved = true; }
        }
      }
    }
    return best;
  };
  U.hex = function (h) {
    h = h.replace('#', '');
    return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255];
  };
  U.css = function (c, a) {
    var r = Math.round(U.clamp(c[0], 0, 1) * 255), g = Math.round(U.clamp(c[1], 0, 1) * 255), b = Math.round(U.clamp(c[2], 0, 1) * 255);
    if (a === undefined || a >= 1) return 'rgb(' + r + ',' + g + ',' + b + ')';
    return 'rgba(' + r + ',' + g + ',' + b + ',' + (+a).toFixed(3) + ')';
  };
  U.mix = function (a, b, t) { return [U.lerp(a[0], b[0], t), U.lerp(a[1], b[1], t), U.lerp(a[2], b[2], t)]; };
  U.shade = function (c, f) {
    if (f >= 0) return U.mix(c, [1, 1, 1], f);
    return [c[0] * (1 + f), c[1] * (1 + f), c[2] * (1 + f)];
  };
  U.warm = function (c, f) { // push toward warm amber shadow
    return [c[0] * (1 - f * 0.35), c[1] * (1 - f * 0.5), c[2] * (1 - f * 0.68)];
  };
  U.hsl = function (h, s, l) {
    h = ((h % 1) + 1) % 1;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    function f(t) {
      t = ((t % 1) + 1) % 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
  };
  U.lum = function (c) { return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
  U.hueOf = function (c) {
    var r = c[0], g = c[1], b = c[2];
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 1e-5) return -1;
    var h;
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
    if (h < 0) h += 1;
    return h;
  };
  U.satOf = function (c) {
    var mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]);
    return mx < 1e-5 ? 0 : (mx - mn) / mx;
  };

  // ---------- canvas helpers ----------
  U.canvas = function (w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };
  U.rr = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };
  U.ellipse = function (ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, Math.PI * 2);
  };
  U.circle = function (ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2);
  };
  // radial soft glow sprite (white), tint at draw time with globalCompositeOperation
  U.glowSprite = function (size, col, inner) {
    var c = U.canvas(size, size), g = c.getContext('2d');
    var gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, U.css(col, 1));
    gr.addColorStop(inner || 0.25, U.css(col, 0.45));
    gr.addColorStop(1, U.css(col, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  };
})();
