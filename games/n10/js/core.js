/* シャボン玉ライド — core: namespace, math, noise, GL helpers */
(function () {
  'use strict';

  const G = (window.G = {
    W: 1024, H: 768, k: 1, rs: 1,
    t: 0, dt: 1 / 60, frame: 0,
    vivid: 0.12,          // 精彩度: grows with play, drives look toward the concept
    phase: 0,             // 0 = golden hour, 1 = twilight
    idleT: 0, playT: 0, inputCount: 0,
    wind: { x: 12, y: -1 },
    gust: { x: 0, y: 0 },
    stamps: [],
    handlers: {},
    stats: { taps: 0, drags: 0, comps: 0, lit: 0, trees: 0, flowers: 0, stars: 0, outcomes: {} },
  });

  const U = (G.U = {});
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (a, b, x) => { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  U.rand = (a, b) => a + (b - a) * Math.random();
  U.randi = (a, b) => Math.floor(a + (b - a + 1) * Math.random());
  U.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  U.chance = (p) => Math.random() < p;
  U.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  U.damp = (cur, target, rate, dt) => target + (cur - target) * Math.exp(-rate * dt);
  U.wrapAng = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  U.hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  U.noise1 = (x) => { const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f); return U.lerp(U.hash(i), U.hash(i + 1), u); };
  U.mulberry = (seed) => () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  U.mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  U.rgb = (c, a) => a === undefined
    ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'
    : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(3) + ')';
  U.removeIf = (arr, fn) => { let j = 0; for (let i = 0; i < arr.length; i++) { const v = arr[i]; if (!fn(v)) arr[j++] = v; } arr.length = j; };

  G.on = (n, f) => (G.handlers[n] = G.handlers[n] || []).push(f);
  G.emit = (n, d) => {
    const hs = G.handlers[n];
    if (!hs) return;
    for (let i = 0; i < hs.length; i++) { try { hs[i](d); } catch (e) { console.error(e); } }
  };
  G.outcome = (key) => { G.stats.outcomes[key] = (G.stats.outcomes[key] || 0) + 1; };
  G.addVivid = (v) => { G.vivid = Math.min(1, G.vivid + v); };

  G.makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

  /* ---------- tileable value-noise texture data ---------- */
  G.makeNoiseData = function (size) {
    const rng = U.mulberry(9137);
    function periodic(period, octaves) {
      const out = new Float32Array(size * size);
      let amp = 1, p = period;
      for (let o = 0; o < octaves; o++) {
        const lat = new Float32Array(p * p);
        for (let i = 0; i < lat.length; i++) lat[i] = rng();
        for (let y = 0; y < size; y++) {
          const fy = (y / size) * p, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % p;
          for (let x = 0; x < size; x++) {
            const fx = (x / size) * p, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % p;
            const a = lat[y0 * p + x0], b = lat[y0 * p + x1], c = lat[y1 * p + x0], d = lat[y1 * p + x1];
            out[y * size + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy);
          }
        }
        amp *= 0.5; p *= 2;
        if (p > size) break;
      }
      let mn = 1e9, mx = -1e9;
      for (let i = 0; i < out.length; i++) { const v = out[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
      const inv = 1 / (mx - mn);
      for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) * inv;
      return out;
    }
    const r = periodic(4, 5), g = periodic(4, 5), b = periodic(16, 3);
    const data = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      data[i * 4] = (r[i] * 255) | 0;
      data[i * 4 + 1] = (g[i] * 255) | 0;
      data[i * 4 + 2] = (b[i] * 255) | 0;
      data[i * 4 + 3] = (rng() * 255) | 0;
    }
    G.noiseCPU = { size, r, g, b };
    return data;
  };
  // CPU sampling of the same noise (for generation tasks)
  G.nz = function (u, v, ch) {
    const N = G.noiseCPU; if (!N) return 0.5;
    const s = N.size, arr = ch === 1 ? N.g : ch === 2 ? N.b : N.r;
    let x = u * s, y = v * s;
    x = ((x % s) + s) % s; y = ((y % s) + s) % s;
    const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
    const x1 = (x0 + 1) % s, y1 = (y0 + 1) % s;
    const a = arr[y0 * s + x0], b = arr[y0 * s + x1], c = arr[y1 * s + x0], d = arr[y1 * s + x1];
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  };

  /* ---------- GL helpers ---------- */
  G.initGL = function (canvas) {
    const opts = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    let gl = null;
    try { gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); } catch (e) { gl = null; }
    G.gl = gl;
    return gl;
  };
  G.program = function (vs, fs) {
    const gl = G.gl;
    const mk = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error('shader', gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.bindAttribLocation(p, 1, 'aUV');
    gl.bindAttribLocation(p, 2, 'aCol');
    gl.bindAttribLocation(p, 3, 'aExt');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.error('link', gl.getProgramInfoLog(p));
    const locs = {};
    return {
      p,
      u(name) { if (!(name in locs)) locs[name] = gl.getUniformLocation(p, name); return locs[name]; },
    };
  };
  G.texFromSource = function (src, opts) {
    const gl = G.gl;
    opts = opts || {};
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, opts.premult !== false);
    if (opts.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, opts.w, opts.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, opts.data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const wrap = opts.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (opts.mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    return t;
  };
})();
