// お菓子の家 解体屋さん — 共通ユーティリティ
(function () {
  'use strict';
  const N4 = (window.N4 = window.N4 || {});
  const M = Math;

  N4.TAU = M.PI * 2;
  N4.rand = (a, b) => (b === undefined ? M.random() * a : a + M.random() * (b - a));
  N4.randi = (a, b) => M.floor(a + M.random() * (b - a + 1));
  N4.pick = (arr) => arr[M.floor(M.random() * arr.length)];
  N4.chance = (p) => M.random() < p;
  N4.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  N4.lerp = (a, b, t) => a + (b - a) * t;
  N4.sstep = (a, b, v) => {
    const t = N4.clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  N4.bell = (a, m, b, v) => (v < m ? N4.sstep(a, m, v) : 1 - N4.sstep(m, b, v));
  N4.dist = (ax, ay, bx, by) => M.hypot(bx - ax, by - ay);
  N4.damp = (v, target, rate, dt) => v + (target - v) * (1 - M.exp(-rate * dt));
  N4.wrapA = (a) => {
    while (a > M.PI) a -= N4.TAU;
    while (a < -M.PI) a += N4.TAU;
    return a;
  };

  N4.canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = M.max(1, M.ceil(w));
    c.height = M.max(1, M.ceil(h));
    return c;
  };

  // ---- 色 ----
  const hexCache = {};
  N4.hex = (h) => {
    if (Array.isArray(h)) return h;
    let r = hexCache[h];
    if (r) return r;
    let s = h.replace('#', '');
    if (s.length === 3) s = s.split('').map((c) => c + c).join('');
    const n = parseInt(s, 16);
    r = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    hexCache[h] = r;
    return r;
  };
  N4.css = (c, a) => {
    c = N4.hex(c);
    return a === undefined
      ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
      : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  };
  N4.mixA = (a, b, t) => {
    a = N4.hex(a); b = N4.hex(b);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  N4.mix = (a, b, t, alpha) => N4.css(N4.mixA(a, b, t), alpha);
  N4.shade = (h, amt, alpha) => (amt >= 0 ? N4.mix(h, '#ffffff', amt, alpha) : N4.mix(h, '#2a1406', -amt, alpha));

  // ---- 乱数 ----
  N4.srand = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = M.imul(s ^ (s >>> 15), 1 | s);
      t = (t + M.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const hash1 = (n) => {
    const s = M.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - M.floor(s);
  };
  N4.noise1 = (x) => {
    const i = M.floor(x), f = x - i;
    const u = f * f * (3 - 2 * f);
    return hash1(i) * (1 - u) + hash1(i + 1) * u;
  };

  // ---- イベントバス ----
  N4.bus = {
    h: {},
    on(n, f) { (this.h[n] = this.h[n] || []).push(f); },
    emit(n, d) {
      const l = this.h[n];
      if (l) for (let i = 0; i < l.length; i++) l[i](d || {});
    },
  };

  // ---- パス ----
  N4.rr = (x, X, Y, W, H, R) => {
    R = M.min(R, W / 2, H / 2);
    x.moveTo(X + R, Y);
    x.arcTo(X + W, Y, X + W, Y + H, R);
    x.arcTo(X + W, Y + H, X, Y + H, R);
    x.arcTo(X, Y + H, X, Y, R);
    x.arcTo(X, Y, X + W, Y, R);
    x.closePath();
  };
  // ぎざぎざ（紙の切り口っぽい）円
  N4.wobbleCircle = (x, cx, cy, r, amp, n, rnd) => {
    n = n || 18;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * N4.TAU;
      const rr = r * (1 + (rnd() - 0.5) * amp);
      pts.push([cx + M.cos(a) * rr, cy + M.sin(a) * rr]);
    }
    N4.smoothClosed(x, pts);
  };
  N4.smoothClosed = (x, pts) => {
    const n = pts.length;
    const m0 = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
    x.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    x.closePath();
  };
  N4.smoothOpen = (x, pts, moveFirst) => {
    if (moveFirst !== false) x.moveTo(pts[0][0], pts[0][1]);
    else x.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    const l = pts[pts.length - 1];
    x.lineTo(l[0], l[1]);
  };

  // 2次ベジェ
  N4.qb = (a, c, b, t) => {
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  };
  N4.qbd = (a, c, b, t) => {
    const u = 1 - t;
    return [2 * u * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), 2 * u * (c[1] - a[1]) + 2 * t * (b[1] - c[1])];
  };
  // 3点を通る2次ベジェの制御点（中間点のパラメータ sm）
  N4.qThrough = (a, m, b) => {
    const la = M.hypot(m[0] - a[0], m[1] - a[1]), lb = M.hypot(b[0] - m[0], b[1] - m[1]);
    const s = la / (la + lb);
    const u = 1 - s;
    const k = 2 * s * u;
    return { c: [(m[0] - u * u * a[0] - s * s * b[0]) / k, (m[1] - u * u * a[1] - s * s * b[1]) / k], s };
  };
  // Catmull-Rom キーフレーム補間
  N4.keyInterp = (keys, t) => {
    if (t <= keys[0][0]) return keys[0].slice(1);
    const n = keys.length;
    if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
    let i = 0;
    while (i < n - 2 && t > keys[i + 1][0]) i++;
    const k0 = keys[M.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[M.min(n - 1, i + 2)];
    const f = (t - k1[0]) / (k2[0] - k1[0]);
    const out = [];
    for (let j = 1; j < k1.length; j++) {
      const p0 = k0[j], p1 = k1[j], p2 = k2[j], p3 = k3[j];
      out.push(0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f));
    }
    return out;
  };

  // ---- 紙のテクスチャ（タイル可能） ----
  N4.makePaper = function (size, seed, strength) {
    size = size || 256;
    strength = strength || 1;
    const rnd = N4.srand(seed || 11);
    const c = N4.canvas(size, size);
    const x = c.getContext('2d');
    const id = x.createImageData(size, size);
    const d = id.data;
    const octs = [[6, 0.5], [12, 0.28], [24, 0.14], [48, 0.08]];
    const grids = octs.map((o) => {
      const p = o[0], g = new Float32Array(p * p);
      for (let i = 0; i < g.length; i++) g[i] = rnd();
      return { p, g, w: o[1] };
    });
    for (let y = 0; y < size; y++) {
      for (let X = 0; X < size; X++) {
        let v = 0;
        for (const o of grids) {
          const fx = (X / size) * o.p, fy = (y / size) * o.p;
          const ix = M.floor(fx), iy = M.floor(fy);
          let ux = fx - ix, uy = fy - iy;
          ux = ux * ux * (3 - 2 * ux);
          uy = uy * uy * (3 - 2 * uy);
          const p = o.p, g = o.g;
          const a = g[(iy % p) * p + (ix % p)], b = g[(iy % p) * p + ((ix + 1) % p)];
          const cc = g[((iy + 1) % p) * p + (ix % p)], dd = g[((iy + 1) % p) * p + ((ix + 1) % p)];
          v += (a + (b - a) * ux + (cc - a) * uy + (a - b - cc + dd) * ux * uy) * o.w;
        }
        v = v / 1.0 + (rnd() - 0.5) * 0.12;
        const i = (y * size + X) * 4;
        if (v > 0.5) {
          d[i] = 70; d[i + 1] = 48; d[i + 2] = 28;
          d[i + 3] = M.min(255, (v - 0.5) * 90 * strength);
        } else {
          d[i] = 255; d[i + 1] = 255; d[i + 2] = 250;
          d[i + 3] = M.min(255, (0.5 - v) * 70 * strength);
        }
      }
    }
    x.putImageData(id, 0, 0);
    // 繊維
    const fib = (light) => {
      x.strokeStyle = light ? `rgba(255,255,255,${0.22 * strength})` : `rgba(80,55,30,${0.09 * strength})`;
      x.lineWidth = 0.4 + rnd() * 0.9;
      let px = rnd() * size, py = rnd() * size, a = rnd() * N4.TAU;
      const pts = [[px, py]];
      for (let k = 0; k < 5; k++) {
        a += (rnd() - 0.5) * 0.9;
        px += M.cos(a) * 5;
        py += M.sin(a) * 5;
        pts.push([px, py]);
      }
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++) {
          x.beginPath();
          x.moveTo(pts[0][0] + ox * size, pts[0][1] + oy * size);
          for (let k = 1; k < pts.length; k++) x.lineTo(pts[k][0] + ox * size, pts[k][1] + oy * size);
          x.stroke();
        }
    };
    for (let i = 0; i < 220; i++) fib(rnd() < 0.62);
    return c;
  };

  // パターンをコンテキストごとにキャッシュ
  N4.pattern = (ctx, key) => {
    ctx.__pats = ctx.__pats || {};
    if (!ctx.__pats[key]) ctx.__pats[key] = ctx.createPattern(N4.tex[key], 'repeat');
    return ctx.__pats[key];
  };
  // 既存の描画の上にだけテクスチャを乗せる
  N4.texturize = (ctx, alpha, key, scale) => {
    ctx.save();
    ctx.setTransform(scale || 1, 0, 0, scale || 1, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = N4.pattern(ctx, key || 'paper');
    ctx.fillRect(0, 0, ctx.canvas.width / (scale || 1), ctx.canvas.height / (scale || 1));
    ctx.restore();
  };
  N4.tex = {};
  N4.initTextures = () => {
    N4.tex.paper = N4.makePaper(256, 11, 1);
    N4.tex.paperSoft = N4.makePaper(256, 23, 0.55);
    // クッキー生地
    const s = 160, c = N4.canvas(s, s), x = c.getContext('2d');
    const rnd = N4.srand(5);
    x.fillStyle = '#e3ae6e';
    x.fillRect(0, 0, s, s);
    for (let i = 0; i < 520; i++) {
      const r = 0.4 + rnd() * 1.6;
      x.fillStyle = rnd() < 0.5 ? `rgba(165,100,45,${0.12 + rnd() * 0.22})` : `rgba(255,232,185,${0.18 + rnd() * 0.3})`;
      const px = rnd() * s, py = rnd() * s;
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++) {
          x.beginPath();
          x.arc(px + ox * s, py + oy * s, r, 0, N4.TAU);
          x.fill();
        }
    }
    N4.tex.cookie = c;
  };
})();
