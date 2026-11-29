/* わたあめ工場 — renderer */
(function () {
  'use strict';
  const N = window.N11;
  const TAU = N.TAU;
  const G = N.G;
  const L = N.L;
  const Ch = N.Chars;
  const Sc = N.Scene;
  const R = (N.Render = {});
  let g = null;

  const BUNT = ['#bdd3f4', '#f6c1d7', '#fae6a4', '#c5ead6', '#d8c8f3'];
  const STARS = [];
  (function () {
    const r = N.rng(321);
    for (let i = 0; i < 90; i++) STARS.push([r() * 1500, r() * 380, 0.6 + r() * 1.6, r() * TAU]);
  })();

  function dyn(x0, y0, x1, y1, s, old) {
    const c = N.canvas((x1 - x0) * s, (y1 - y0) * s);
    const cx = c.getContext('2d');
    if (old) cx.drawImage(old.c, 0, 0, c.width, c.height);
    cx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    return { c, g: cx, x: x0, y: y0, w: x1 - x0, h: y1 - y0, s };
  }

  R.setup = function (ctx, S) {
    g = ctx;
    R.S = S;
    N.devScale = S;
    const old = { sg: R.stainG, sc: R.stainC, gr: R.growth };
    const free = (c) => { if (c) { c.width = 0; c.height = 0; } };
    if (R.layers) for (const k in R.layers) free(R.layers[k].c || R.layers[k]);
    free(R.rackC && R.rackC.c);
    free(R.plumeC && R.plumeC.c);
    for (const c of G.clouds) { if (c.cache) free(c.cache.c); c.cache = null; }
    R.layers = Sc.build(S);
    R.stainG = dyn(0, 640, 1500, 1000, S * 0.5, old.sg);
    R.stainC = dyn(196, 690, 1340, 790, S * 0.5, old.sc);
    R.growth = dyn(0, 600, 1500, 1000, S * 0.8, old.gr);
    R.rackC = dyn(296, 500, 1334, 762, S, null);
    R.plumeC = dyn(600, -80, 1540, 560, S * 0.6, null);
    free(old.sg && old.sg.c); free(old.sc && old.sc.c); free(old.gr && old.gr.c);
    G.rack.dirty = true;
    G.plume.dirty = true;
    for (const c of G.clouds) c.dirty = true;
  };

  function blit(l) { g.drawImage(l.c, l.x, l.y, l.w, l.h); }

  // ---------------- candy drawing ----------------
  function prof(t) { return 0.2 + 0.8 * Math.sin(Math.PI * (0.3 + 0.7 * t)); }
  function geom(amt) { const k = N.clamp(Math.sqrt(amt / 6), 0.1, 1.04); return { k, H: 40 + 228 * k, R: 20 + 84 * k }; }
  N.candyGeom = geom;
  const _items = [];
  N.drawCandy = function (cx, c, x, y, sc, t, lod) {
    const geo = geom(c.amt);
    const H = geo.H * sc, Rr = geo.R * sc;
    const n = Math.max(8, Math.round((18 + 44 * geo.k) * (lod || 1)));
    const turns = 1.8 + 2.4 * geo.k;
    const dens = c.density || 0;
    const fl = 1 - dens * 0.28;
    const pop = c.pop ? 1 - N.ease.outBack(1 - c.pop) * 0 - c.pop * 0.6 : 1;
    // core
    for (let j = 0; j < 4; j++) {
      const tt = 0.1 + j * 0.24;
      const ci = G.colorAt(c, tt, j * 11 + 2);
      N.puff(cx, ci, dens > 0.5 ? 2 : 0, x, y - tt * H, Rr * prof(tt) * 0.82 * fl * pop + 4);
    }
    _items.length = 0;
    for (let i = 0; i < n; i++) {
      const tt = i / (n - 1);
      const th = c.phase + tt * turns * TAU;
      const r = Rr * prof(tt);
      const depth = Math.sin(th);
      _items.push({
        x: x + Math.cos(th) * r * 0.9,
        y: y - tt * H + depth * r * 0.24,
        r: (r * 0.42 + 6 * sc) * fl * (0.88 + 0.24 * N.hash(i * 3.7)) * pop,
        d: depth, ci: G.colorAt(c, tt, i), i, th,
      });
    }
    _items.sort((a, b) => a.d - b.d);
    for (const it of _items) {
      const v = dens > 0.55 ? 2 : it.d > 0.1 && N.hash(it.i * 1.9) < 0.55 ? 1 : 0;
      N.puff(cx, it.ci, v, it.x, it.y, it.r, it.th * 0.5, 1, it.i % 2 === 0);
    }
    // top curl
    const topCi = G.colorAt(c, 0.99, 7);
    N.puff(cx, topCi, 1, x + Math.cos(c.phase * 0.5) * Rr * 0.05, y - H - Rr * 0.05, Rr * 0.3 * fl * pop + 3, c.phase * 0.6);
    // fresh fuzz halo
    if (dens < 0.4 && lod !== 0.5) {
      cx.globalAlpha = 0.28 * (1 - dens * 2);
      for (let j = 0; j < 5; j++) {
        const tt = 0.15 + j * 0.18;
        const side = j % 2 ? 1 : -1;
        N.puff(cx, G.colorAt(c, tt, j), 0, x + side * Rr * prof(tt) * 1.05, y - tt * H, Rr * 0.3 + 3);
      }
      cx.globalAlpha = 1;
    }
    // sprinkles on the front surface
    if (c.sprinkles.length) {
      cx.lineCap = 'round';
      cx.lineWidth = 2.6 * sc;
      for (let k = 0; k < c.sprinkles.length; k++) {
        const s = c.sprinkles[k];
        const th = c.phase + s.a;
        const dp = Math.sin(th);
        if (dp < -0.1) continue;
        const r = Rr * prof(s.tt) * 1.05;
        const px = x + Math.cos(th) * r * 0.9, py = y - s.tt * H + dp * r * 0.24;
        cx.strokeStyle = s.col;
        cx.beginPath();
        cx.moveTo(px - Math.cos(s.rot) * 3 * sc, py - Math.sin(s.rot) * 3 * sc);
        cx.lineTo(px + Math.cos(s.rot) * 3 * sc, py + Math.sin(s.rot) * 3 * sc);
        cx.stroke();
      }
    }
    if (c.star) {
      for (let k = 0; k < 7; k++) {
        const tt = N.hash(k * 2.3);
        const th = c.phase * 0.7 + k * 1.7;
        const r = Rr * prof(tt) * 0.8;
        const tw = 0.5 + 0.5 * Math.sin(t * 5 + k * 2);
        const s = (10 + 8 * tw) * sc;
        cx.globalAlpha = 0.5 + tw * 0.5;
        cx.drawImage(N.sparkSpr, x + Math.cos(th) * r - s / 2, y - tt * H + Math.sin(th) * r * 0.25 - s / 2, s, s);
      }
      cx.globalAlpha = 1;
    }
  };

  function stick(cx, x, y0, y1, w) {
    cx.strokeStyle = '#e9d9bf';
    cx.lineWidth = w;
    cx.lineCap = 'round';
    cx.beginPath();
    cx.moveTo(x, y0);
    cx.lineTo(x, y1);
    cx.stroke();
    cx.strokeStyle = 'rgba(255,255,255,0.7)';
    cx.lineWidth = w * 0.35;
    cx.beginPath();
    cx.moveTo(x - w * 0.2, y0 - 2);
    cx.lineTo(x - w * 0.2, y1 + 2);
    cx.stroke();
  }

  N.drawHeldCandy = function (cx, c, x, y, sc, t) {
    stick(cx, x, y + 6, y - 46 * sc, 6 * sc + 1);
    N.drawCandy(cx, c, x, y - 40 * sc, sc, t, 0.5);
  };

  function drawMini(cx, data, x, y, s, lumps, seed) {
    stick(cx, x, y, y - 30 * s, 3.4 * s);
    const n = lumps;
    const r0 = (12.5 + Math.min(3, n - 2) * 1.0) * s;
    for (let j = 0; j < n; j++) {
      const tt = (j + 0.5) / n;
      const ci = G.colorAt(data, tt, j * 3 + 1);
      const yy = y - 30 * s - r0 * 0.55 - j * r0 * 1.12;
      const xx = x + Math.sin(j * 1.7 + seed) * 1.6 * s;
      const rr = r0 * (1.05 - Math.abs(tt - 0.4) * 0.3);
      N.puff(cx, ci, (j + Math.floor(seed)) % 2, xx, yy, rr, j * 0.8 + seed);
    }
    if (data.sprinkles && data.sprinkles.length) {
      for (let k = 0; k < Math.min(8, data.sprinkles.length); k++) {
        const sp = data.sprinkles[k];
        const yy = y - 34 * s - N.hash(k + seed) * n * r0 * 1.2;
        cx.strokeStyle = sp.col;
        cx.lineWidth = 2 * s;
        cx.beginPath();
        cx.moveTo(x - 4 * s + N.hash(k * 3 + seed) * 8 * s, yy);
        cx.lineTo(x - 2 * s + N.hash(k * 3 + seed) * 8 * s, yy + 2 * s);
        cx.stroke();
      }
    }
    if (data.star) cx.drawImage(N.sparkSpr, x - 7 * s, y - 30 * s - n * r0 - 7 * s, 14 * s, 14 * s);
  }
  N.drawMini = drawMini;

  // wish picture in a bubble
  N.drawWish = function (cx, wish, x, y, t) {
    let cols;
    if (wish.fav === 'mix') cols = [1, 2, 4];
    else if (wish.fav === 'rainbow') cols = [7];
    else if (!wish.fav.length) cols = [1, 2, 3];
    else cols = wish.fav;
    const fake = { layers: cols.map((ci, i) => { const m = new Float32Array(8); m[ci] = 1; return { mix: m, amt: 1, seed: i * 13 }; }), amt: cols.length };
    const tier = wish.tier;
    const s = [0.5, 0.7, 0.85, 1.0, 1.25][tier];
    const lumps = [1, 2, 3, 4, 5][tier] + 1;
    drawMini(cx, fake, x, y + 24, s, lumps, 1.3);
    if (wish.fav === 'rainbow') cx.drawImage(N.sparkSpr, x - 18, y - 40, 20, 20);
    if (tier >= 4) {
      cx.strokeStyle = 'rgba(240,150,190,0.8)';
      cx.lineWidth = 2;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + t;
        cx.beginPath();
        cx.moveTo(x + Math.cos(a) * 30, y - 20 + Math.sin(a) * 30);
        cx.lineTo(x + Math.cos(a) * 38, y - 20 + Math.sin(a) * 38);
        cx.stroke();
      }
    }
  };

  // ---------------- clouds ----------------
  function buildCloudCache(c) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of c.puffs) {
      const r = p[2] * 1.32;
      x0 = Math.min(x0, p[0] - r); y0 = Math.min(y0, p[1] - r);
      x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r);
    }
    const cs = R.S * 0.7;
    const need = [Math.ceil((x1 - x0) * cs), Math.ceil((y1 - y0) * cs)];
    let cv = c.cache && c.cache.c;
    if (cv && cv.width >= need[0] && cv.height >= need[1] && cv.width < need[0] * 1.6 && cv.height < need[1] * 1.6 && c.cache.cs === cs) {
      const k = cv.getContext('2d');
      k.setTransform(1, 0, 0, 1, 0, 0);
      k.clearRect(0, 0, cv.width, cv.height);
      x1 = x0 + cv.width / cs; y1 = y0 + cv.height / cs;
    } else {
      if (cv) { cv.width = 0; cv.height = 0; }
      cv = N.canvas(need[0] * 1.15, need[1] * 1.15);
      x1 = x0 + cv.width / cs; y1 = y0 + cv.height / cs;
    }
    const cx = cv.getContext('2d');
    cx.setTransform(cs, 0, 0, cs, -x0 * cs, -y0 * cs);
    const list = c.puffs.slice().sort((a, b) => a[1] - b[1]);
    for (const p of list) N.puff(cx, p[3], p[4] || 0, p[0], p[1], p[2], p[0] * 0.01);
    c.cache = { c: cv, ox: x0, oy: y0, w: x1 - x0, h: y1 - y0, cs };
    c.dirty = false;
  }
  function drawCloud(c, t) {
    if (c.dirty || !c.cache) buildCloudCache(c);
    const k = c.cache;
    const pop = N.ease.outBack(Math.min(1, c.pop));
    const bob = Math.sin(t * 0.5 + c.bob) * 3;
    g.save();
    g.translate(c.x, c.y + bob);
    g.scale(pop * (1 + c.sq), pop * (1 - c.sq * 0.6));
    if (c.alpha < 1) g.globalAlpha = Math.max(0, c.alpha);
    g.drawImage(k.c, k.ox, k.oy, k.w, k.h);
    g.restore();
  }

  function drawBalloon(x, y, r, cols, t) {
    g.save();
    const path = () => {
      g.beginPath();
      g.moveTo(x, y + r * 1.28);
      g.bezierCurveTo(x - r * 1.32, y + r * 0.62, x - r * 1.16, y - r * 1.06, x, y - r * 1.06);
      g.bezierCurveTo(x + r * 1.16, y - r * 1.06, x + r * 1.32, y + r * 0.62, x, y + r * 1.28);
      g.closePath();
    };
    path();
    g.fillStyle = N.SUG[cols[0]].base;
    g.fill();
    g.clip();
    const n = 6;
    for (let k = 0; k < n; k++) {
      g.fillStyle = N.SUG[cols[k % cols.length]].base;
      g.beginPath();
      g.ellipse(x, y, r * 1.25 * (1 - k / n), r * 1.4, 0, 0, TAU);
      g.fill();
    }
    const hg = g.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.1, x, y, r * 1.5);
    hg.addColorStop(0, 'rgba(255,255,255,0.55)');
    hg.addColorStop(0.5, 'rgba(255,255,255,0)');
    hg.addColorStop(1, 'rgba(110,80,130,0.3)');
    g.fillStyle = hg;
    g.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
    g.restore();
    g.strokeStyle = 'rgba(140,110,100,0.7)';
    g.lineWidth = Math.max(0.8, r * 0.04);
    g.beginPath();
    g.moveTo(x - r * 0.32, y + r * 1.12); g.lineTo(x - r * 0.24, y + r * 1.66);
    g.moveTo(x + r * 0.32, y + r * 1.12); g.lineTo(x + r * 0.24, y + r * 1.66);
    g.stroke();
    g.fillStyle = '#c08a5c';
    Sc.rrect(g, x - r * 0.28, y + r * 1.62, r * 0.56, r * 0.4, r * 0.08);
    g.fill();
    g.fillStyle = 'rgba(255,230,200,0.5)';
    g.fillRect(x - r * 0.28, y + r * 1.66, r * 0.56, r * 0.06);
  }
  R.drawBalloon = drawBalloon;

  // ---------------- stains / stamps ----------------
  function applyStamps() {
    if (!G.stamps.length) return;
    for (const s of G.stamps) {
      const L2 = s.layer === 'counter' ? R.stainC : R.stainG;
      const cx = L2.g;
      if (s.kind === 'puddle') {
        cx.fillStyle = N.rgba(s.rgb, s.a * 0.55);
        cx.beginPath();
        cx.ellipse(s.x, s.y, s.r, s.r * 0.36, 0, 0, TAU);
        for (const b of s.blobs) { cx.moveTo(s.x + b[0] * s.r + s.r * b[2], s.y + b[1] * s.r * 0.36); cx.ellipse(s.x + b[0] * s.r, s.y + b[1] * s.r * 0.36, s.r * b[2], s.r * b[2] * 0.36, 0, 0, TAU); }
        cx.fill();
        cx.strokeStyle = N.rgba(N.mixc(s.rgb, [150, 100, 130], 0.25), s.a * 0.7);
        cx.lineWidth = 1.6;
        cx.beginPath();
        cx.ellipse(s.x, s.y, s.r * 0.98, s.r * 0.35, 0, 0, TAU);
        cx.stroke();
      } else if (s.kind === 'dot') {
        cx.strokeStyle = N.rgba(s.rgb, 0.9);
        cx.lineWidth = 2;
        cx.lineCap = 'round';
        const a = Math.random() * Math.PI;
        cx.beginPath();
        cx.moveTo(s.x, s.y);
        cx.lineTo(s.x + Math.cos(a) * s.len, s.y + Math.sin(a) * s.len * 0.5);
        cx.stroke();
      } else if (s.kind === 'foot') {
        cx.fillStyle = 'rgba(200,150,110,0.35)';
        cx.save();
        cx.translate(s.x, s.y);
        cx.scale(s.dir, 1);
        for (let k = -1; k <= 1; k++) { cx.beginPath(); cx.ellipse(3, k * 2, 3.2, 1.1, k * 0.4, 0, TAU); cx.fill(); }
        cx.restore();
      } else if (s.kind === 'feather') {
        cx.fillStyle = N.rgba(s.rgb, 0.85);
        cx.beginPath(); cx.ellipse(s.x, s.y, 7, 2.4, -0.4, 0, TAU); cx.fill();
      } else if (s.kind === 'flower') {
        const f = s.f;
        const spr = N.flowerSpr[f.spr];
        R.growth.g.drawImage(spr, f.x - 40 * f.s, f.y - 150 * f.s, 80 * f.s, 150 * f.s);
      }
    }
    G.stamps.length = 0;
  }

  function drawPuddle(p) {
    const a = p.a * (p.kind === 'water' ? 0.5 : 0.85);
    g.fillStyle = N.rgba(p.rgb, a * 0.8);
    g.beginPath();
    g.ellipse(p.x, p.y, p.r, p.r * 0.36, 0, 0, TAU);
    for (const b of p.blobs) { g.moveTo(p.x + b[0] * p.r + p.r * b[2], p.y + b[1] * p.r * 0.36); g.ellipse(p.x + b[0] * p.r, p.y + b[1] * p.r * 0.36, p.r * b[2], p.r * b[2] * 0.36, 0, 0, TAU); }
    g.fill();
    g.fillStyle = 'rgba(255,255,255,' + 0.55 * a + ')';
    g.beginPath();
    g.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.1, p.r * 0.32, p.r * 0.07, 0, 0, TAU);
    g.fill();
  }

  // ---------------- sky ----------------
  function drawSky(t) {
    const Lt = G.light;
    const gr = g.createLinearGradient(0, -100, 0, 600);
    gr.addColorStop(0, N.rgba(Lt.top));
    gr.addColorStop(0.5, N.rgba(Lt.mid));
    gr.addColorStop(1, N.rgba(Lt.bot));
    g.fillStyle = gr;
    g.fillRect(-300, -1000, 2100, 1700);
    const sun = Math.max(0, 1 - Lt.dark * 3.2);
    if (sun > 0) {
      const sg = g.createRadialGradient(620, 30, 10, 620, 30, 700);
      sg.addColorStop(0, 'rgba(255,253,250,' + 0.7 * sun + ')');
      sg.addColorStop(0.4, 'rgba(255,248,250,' + 0.25 * sun + ')');
      sg.addColorStop(1, 'rgba(255,250,250,0)');
      g.fillStyle = sg;
      g.fillRect(-300, -1000, 2100, 1700);
    }
    if (Lt.glow > 0.05 && Lt.dark < 0.2) {
      const hg = g.createRadialGradient(760, 470, 20, 760, 470, 760);
      hg.addColorStop(0, 'rgba(255,200,170,' + 0.35 * Lt.glow + ')');
      hg.addColorStop(1, 'rgba(255,200,170,0)');
      g.fillStyle = hg;
      g.fillRect(-300, 0, 2100, 700);
    }
    if (Lt.star > 0.02) {
      for (let i = 0; i < STARS.length; i++) {
        const [x, y, s, ph] = STARS[i];
        const a = Lt.star * (0.45 + 0.55 * Math.sin(t * 1.8 + ph));
        if (a <= 0.02) continue;
        g.globalAlpha = a;
        g.drawImage(N.sparkSpr, x - s * 4, y - s * 4, s * 8, s * 8);
      }
      g.globalAlpha = 1;
      // moon
      const ma = Lt.star;
      g.globalAlpha = ma;
      g.drawImage(N.glowWhite, 520, 10, 110, 110);
      g.fillStyle = '#fff8e8';
      g.beginPath();
      g.arc(575, 65, 20, 0, TAU);
      g.fill();
      g.fillStyle = N.rgba(Lt.top);
      g.beginPath();
      g.arc(585, 58, 17, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    }
    // rainbow
    const rb = G.W.rainbow;
    if (rb > 0.01) {
      const cols = ['#f7a8c4', '#fbc7a0', '#fbe39a', '#b4e6c8', '#a9c7f2', '#c7b1ee'];
      g.save();
      g.globalAlpha = rb * 0.38;
      g.lineWidth = 15;
      cols.forEach((c, i) => {
        g.strokeStyle = c;
        g.beginPath();
        g.arc(760, 1000, 760 - i * 14, Math.PI * 1.05, Math.PI * 1.95);
        g.stroke();
      });
      g.restore();
    }
    // shooting star
    const s = G.shoot;
    if (s) {
      const a = Math.min(1, s.t * 3) * Math.max(0, 1 - s.t / 3.5);
      g.strokeStyle = 'rgba(255,250,220,' + a * 0.7 + ')';
      g.lineWidth = 3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(s.x, s.y);
      g.lineTo(s.x - s.vx * 0.35, s.y - s.vy * 0.35);
      g.stroke();
      g.globalAlpha = a;
      g.drawImage(N.sparkSpr, s.x - 16, s.y - 16, 32, 32);
      g.globalAlpha = 1;
    }
  }

  // ---------------- stall dynamic parts ----------------
  function buntPoint(u) {
    return [N.lerp(272, 1004, u), 226 + Math.sin(Math.PI * u) * 22];
  }
  function drawBunting(t) {
    const W = G.W;
    g.strokeStyle = 'rgba(150,120,130,0.7)';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let k = 0; k <= 20; k++) { const [x, y] = buntPoint(k / 20); if (k) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    const nF = 15;
    for (let i = 0; i < nF; i++) {
      const u = (i + 0.5) / nF;
      const [x, y] = buntPoint(u);
      const ang = Math.sin(t * 2.6 + i * 1.3) * (0.05 + W.gust * 0.35) + W.gust * 0.25;
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      const col = N.hex(BUNT[i % BUNT.length]);
      const fg = g.createLinearGradient(0, 0, 0, 46);
      fg.addColorStop(0, N.rgba(N.mixc(col, [255, 255, 255], 0.35)));
      fg.addColorStop(1, N.rgba(N.mixc(col, [150, 120, 160], 0.12)));
      g.fillStyle = fg;
      g.beginPath();
      g.moveTo(-18, 0);
      g.lineTo(18, 0);
      g.lineTo(0, 44);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.moveTo(-14, 2); g.lineTo(-6, 2); g.lineTo(-2, 30); g.closePath();
      g.fill();
      g.restore();
    }
    // tiny bulbs on the string
    g.fillStyle = '#fff6dc';
    for (let i = 0; i <= nF; i++) {
      const [x, y] = buntPoint(i / nF);
      g.beginPath();
      g.arc(x, y + 3, 2.4, 0, TAU);
      g.fill();
    }
  }
  function drawBgBunting(t) {
    let budget = G.bgFlags;
    g.lineWidth = 1;
    for (const b of Sc.bgBunting) {
      const len = N.dist(b.a[0], b.a[1], b.b[0], b.b[1]);
      const n = Math.floor(len / 17);
      g.strokeStyle = 'rgba(150,120,130,0.55)';
      g.beginPath();
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        const x = N.lerp(b.a[0], b.b[0], u), y = N.lerp(b.a[1], b.b[1], u) + Math.sin(Math.PI * u) * b.sag;
        if (k) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
      for (let k = 0; k < n; k++) {
        if (budget-- <= 0) return;
        const u = (k + 0.5) / n;
        const x = N.lerp(b.a[0], b.b[0], u), y = N.lerp(b.a[1], b.b[1], u) + Math.sin(Math.PI * u) * b.sag;
        const sw = Math.sin(t * 2.4 + k) * (0.06 + G.W.gust * 0.3);
        g.save();
        g.translate(x, y);
        g.rotate(sw);
        g.fillStyle = BUNT[(k + Math.floor(b.a[0])) % BUNT.length];
        g.beginPath();
        g.moveTo(-5.5, 0); g.lineTo(5.5, 0); g.lineTo(0, 13);
        g.fill();
        g.restore();
      }
    }
  }

  function gear(gr) {
    const spr = N.gearSpr[gr.t];
    const rot = G.M.gearRot * gr.dir * (40 / gr.r) * 0.5;
    g.save();
    g.translate(gr.x, gr.y);
    g.rotate(rot);
    g.drawImage(spr, -gr.r, -gr.r, gr.r * 2, gr.r * 2);
    g.restore();
  }

  function drawDome(t) {
    const D = L.dome, Rm = L.rim, S = G.syrup, M = G.M;
    const mix = G.mixNow();
    const mixRGB = mixColor(mix);
    // back rim & bowl interior
    g.beginPath();
    g.ellipse(Rm.x, Rm.y, Rm.rx + 9, Rm.ry + 7, 0, Math.PI, TAU);
    g.ellipse(Rm.x, Rm.y, Rm.rx - 7, Rm.ry - 5, 0, TAU, Math.PI, true);
    g.closePath();
    g.fillStyle = '#9b6038';
    g.fill();
    const bi = g.createRadialGradient(Rm.x, Rm.y - 6, 10, Rm.x, Rm.y, Rm.rx);
    bi.addColorStop(0, '#c98c55');
    bi.addColorStop(1, '#6f3f22');
    g.fillStyle = bi;
    g.beginPath();
    g.ellipse(Rm.x, Rm.y, Rm.rx - 7, Rm.ry - 5, 0, 0, TAU);
    g.fill();
    // back glass
    const bg = g.createRadialGradient(D.x - 30, D.y - 40, 20, D.x, D.y, D.r);
    bg.addColorStop(0, 'rgba(255,250,255,0.10)');
    bg.addColorStop(0.75, 'rgba(235,240,255,0.16)');
    bg.addColorStop(1, 'rgba(225,232,255,0.42)');
    g.fillStyle = bg;
    g.beginPath();
    g.arc(D.x, D.y, D.r, 0, TAU);
    g.fill();
    g.save();
    g.beginPath();
    g.arc(D.x, D.y, D.r - 3, 0, TAU);
    g.clip();
    // ambient floss swirling against the glass (dome looks full like the concept)
    const spin = M.spinLevel;
    for (let k = 0; k < 10; k++) {
      const a = t * 0.22 * (k % 2 ? 1 : -0.7) + k * 0.63 + M.gearRot * 0.12;
      const rr = k < 6 ? 120 : 70;
      const px = D.x + Math.cos(a) * rr, py = D.y + (k < 6 ? 40 : -40) + Math.sin(a) * (k < 6 ? 50 : 40);
      g.globalAlpha = 0.26 + Math.min(0.2, spin * 0.02);
      const ci = G.candy && k % 3 === 0 ? G.colorAt(G.candy, 0.5, k) : [1, 2, 3, 1, 0, 2, 3, 1, 2, 3][k];
      N.puff(g, ci, 1, px, py, k < 6 ? 56 : 44, a);
    }
    g.globalAlpha = 1;
    // spinner head
    const hx = L.head.x, hy = L.head.y;
    g.fillStyle = N.rgba(N.mixc([150, 90, 50], [220, 160, 100], 0.4));
    g.fillRect(hx - 34, hy, 68, 26);
    g.fillStyle = Sc && g.createLinearGradient ? (function () { const l = g.createLinearGradient(hx - 34, 0, hx + 34, 0); Sc.COPPER.forEach((s) => l.addColorStop(s[0], s[1])); return l; })() : '#c08050';
    g.fillRect(hx - 34, hy, 68, 26);
    g.fillStyle = N.rgba(mixRGB);
    g.beginPath();
    g.ellipse(hx, hy, 34, 8, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(hx, hy, 22, 5, S.swirl * 3, 0, Math.PI);
    g.stroke();
    // floss ring around head
    const ringR = 70 + Math.min(60, spin * 6);
    for (let k = 0; k < 12; k++) {
      const a = M.gearRot * 1.4 + (k / 12) * TAU;
      const d = Math.sin(a);
      const ci = mixPick(mix, k);
      g.globalAlpha = 0.45 + 0.4 * (d * 0.5 + 0.5);
      N.puff(g, ci, k % 2, hx + Math.cos(a) * ringR, hy - 6 + d * 14, 14 + Math.min(10, spin), a);
    }
    g.globalAlpha = 1;
    // floss strands spiralling up
    if (spin > 0.8) {
      const sa = Math.min(0.55, spin * 0.06);
      g.lineCap = 'round';
      const geo = G.candy ? geom(G.candy.amt) : { H: 60, R: 30 };
      for (let k = 0; k < 10; k++) {
        const a = M.gearRot * 1.6 + (k / 10) * TAU;
        const ci = mixPick(mix, k + 3);
        g.strokeStyle = N.rgba(N.SUGRGB[ci].hi, sa);
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(hx + Math.cos(a) * 28, hy - 4);
        g.quadraticCurveTo(hx + Math.cos(a + 0.8) * 150, hy - 40 + Math.sin(a) * 20, hx + Math.cos(a + 1.6) * geo.R * 0.9, 590 - geo.H * (0.2 + 0.5 * ((k * 0.37) % 1)));
        g.stroke();
      }
    }
    // candy on stick
    const c = G.candy;
    if (c) {
      const pop = c.pop || 0;
      const geo = geom(c.amt);
      stick(g, D.x, hy + 4, 590 - geo.H * 0.3 + pop * 60, 8);
      g.save();
      if (pop > 0) { g.translate(D.x, 590); g.scale(1 - pop * 0.6, 1 - pop * 0.6); g.translate(-D.x, -590); }
      N.drawCandy(g, c, D.x, 590 + pop * 40, 1, t, 1);
      g.restore();
    } else {
      stick(g, D.x, hy + 4, hy - 30, 8);
    }
    g.restore();
    // glass front
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(D.x, D.y, D.r, 0, TAU);
    g.stroke();
    g.strokeStyle = 'rgba(190,205,235,0.35)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(D.x, D.y, D.r - 4, 0, TAU);
    g.stroke();
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 18;
    g.beginPath();
    g.arc(D.x, D.y, D.r - 22, Math.PI * 1.08, Math.PI * 1.38);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(D.x, D.y, D.r - 20, Math.PI * 1.12, Math.PI * 1.34);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(D.x, D.y, D.r - 9, -0.55, 0.25);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.ellipse(D.x - 92, D.y - 112, 11, 6, -0.7, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath();
    g.ellipse(D.x + 118, D.y - 70, 5, 12, 0.6, 0, TAU);
    g.fill();
    // cap
    const cy = 303;
    g.fillStyle = (function () { const l = g.createLinearGradient(D.x - 96, 0, D.x + 96, 0); Sc.COPPER.forEach((s) => l.addColorStop(s[0], s[1])); return l; })();
    g.beginPath();
    g.ellipse(D.x, cy + 16, 96, 16, 0, 0, Math.PI);
    g.lineTo(D.x - 96, cy);
    g.ellipse(D.x, cy, 96, 16, 0, Math.PI, 0, true);
    g.closePath();
    g.fill();
    g.fillStyle = '#a7683a';
    g.beginPath();
    g.ellipse(D.x, cy, 96, 16, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#5c3220';
    g.beginPath();
    g.ellipse(D.x, cy, 74, 10, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,225,180,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(D.x, cy + 1, 94, 15, 0, 0.2, Math.PI - 0.2);
    g.stroke();
    for (let a = 0.25; a < Math.PI; a += 0.3) {
      g.fillStyle = '#7f4a28';
      g.beginPath();
      g.arc(D.x + Math.cos(a) * 92, cy + 10 + Math.sin(a) * 15, 2.4, 0, TAU);
      g.fill();
    }
    // hopper + glass tube with syrup
    drawHopper(t);
  }

  function mixColor(mix) {
    let c = [0, 0, 0], tot = 0;
    for (let i = 0; i < 8; i++) {
      if (mix[i] <= 0) continue;
      const col = i === 7 ? N.hex('#f7c6e0') : N.SUGRGB[i].base;
      c[0] += col[0] * mix[i]; c[1] += col[1] * mix[i]; c[2] += col[2] * mix[i];
      tot += mix[i];
    }
    if (tot <= 0) return [250, 240, 245];
    return [c[0] / tot, c[1] / tot, c[2] / tot];
  }
  R.mixColor = mixColor;
  function mixPick(mix, k) {
    const h = N.hash(k * 5.3 + 0.7);
    let s = 0;
    for (let i = 0; i < 8; i++) { s += mix[i]; if (h <= s) return i === 7 ? 1 + (k % 6) : i; }
    return 0;
  }

  function drawHopper(t) {
    const H = L.hopper, S = G.syrup;
    // tube
    const tx = H.x, ty0 = H.y + 22, ty1 = 600;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(235,245,255,0.45)';
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(tx, ty0);
    g.lineTo(tx, ty1 - 20);
    g.quadraticCurveTo(tx, ty1, tx + 26, ty1 + 4);
    g.stroke();
    // residue film (persistent trace of poured syrup)
    g.strokeStyle = N.rgba(S.film, S.filmA);
    g.lineWidth = 8;
    g.stroke();
    // slugs of melted sugar flowing down
    for (const s of S.slugs) {
      const u0 = N.clamp(s.u - 0.18, 0, 1), u1 = N.clamp(s.u, 0, 1);
      if (u1 <= 0) continue;
      g.strokeStyle = N.rgba(s.rgb, 0.92);
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(tx, N.lerp(ty0, ty1, u0));
      g.lineTo(tx, N.lerp(ty0, ty1, u1));
      g.stroke();
      g.fillStyle = N.rgba(s.rgb, 0.95);
      g.beginPath();
      g.arc(tx, N.lerp(ty0, ty1, u1), 4.5, 0, TAU);
      g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(tx - 3.5, ty0 + 4);
    g.lineTo(tx - 3.5, ty1 - 24);
    g.stroke();
    // bands
    [ty0 + 2, 500, 576].forEach((yy) => Sc.joint(g, tx, yy, 9));
    // hopper funnel
    const top = H.y - 22, bot = H.y + 18;
    const fg = g.createLinearGradient(tx - 34, 0, tx + 34, 0);
    Sc.COPPER.forEach((s) => fg.addColorStop(s[0], s[1]));
    g.fillStyle = fg;
    g.beginPath();
    g.moveTo(tx - 34, top);
    g.lineTo(tx + 34, top);
    g.lineTo(tx + 10, bot);
    g.lineTo(tx - 10, bot);
    g.closePath();
    g.fill();
    g.fillStyle = '#6a3a22';
    g.beginPath();
    g.ellipse(tx, top, 34, 8, 0, 0, TAU);
    g.fill();
    if (S.hopperT > 0 && S.hopperCol) {
      g.fillStyle = N.rgba(S.hopperCol, Math.min(1, S.hopperT * 2));
      g.beginPath();
      g.ellipse(tx, top + 1, 26 * Math.min(1, S.hopperT * 1.5), 5.5, 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = 'rgba(255,230,190,0.8)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(tx, top, 34, 8, 0, 0.1, Math.PI - 0.1);
    g.stroke();
  }

  function drawPorthole(t) {
    const P = L.porthole, S = G.syrup;
    const mix = G.mixNow();
    const col = mixColor(mix);
    g.save();
    g.beginPath();
    g.arc(P.x, P.y, P.r, 0, TAU);
    g.clip();
    const lvl = P.y + P.r - S.level * P.r * 2;
    g.fillStyle = N.rgba(N.mixc(col, [255, 255, 255], 0.1));
    g.beginPath();
    g.moveTo(P.x - P.r, P.y + P.r);
    for (let x = -P.r; x <= P.r; x += 3) g.lineTo(P.x + x, lvl + Math.sin(x * 0.3 + t * 4) * (1.5 + S.splash * 4));
    g.lineTo(P.x + P.r, P.y + P.r);
    g.fill();
    // swirl strands
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1.6;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.arc(P.x, P.y + 6, 6 + k * 5, S.swirl * (1 + k * 0.3), S.swirl * (1 + k * 0.3) + 1.8);
      g.stroke();
    }
    // colored blobs from recent pours
    for (let i = 1; i < 8; i++) {
      if (S.charges[i] < 0.05) continue;
      const a = S.swirl * 1.4 + i * 1.3;
      g.fillStyle = N.rgba(i === 7 ? [250, 200, 230] : N.SUGRGB[i].base, Math.min(0.9, S.charges[i]));
      g.beginPath();
      g.arc(P.x + Math.cos(a) * 9, P.y + 7 + Math.sin(a) * 5, 4.5, 0, TAU);
      g.fill();
    }
    // bubbles
    for (let k = 0; k < 4; k++) {
      const ph = (t * (0.5 + k * 0.17) + k * 0.31) % 1;
      const by = P.y + P.r - ph * (P.y + P.r - lvl);
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(P.x - 10 + k * 7, by, 1.5 + k * 0.4, 0, TAU);
      g.stroke();
    }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath();
    g.ellipse(P.x - 7, P.y - 9, 6, 3, -0.6, 0, TAU);
    g.fill();
  }

  // ---------------- plume ----------------
  function bakePlume() {
    const pc = R.plumeC;
    const cx = pc.g;
    cx.save();
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, pc.c.width, pc.c.height);
    cx.restore();
    const list = G.plume.puffs.filter((p) => p.settled).sort((a, b) => b.u - a.u);
    for (const p of list) N.puff(cx, p.ci, p.v, p.x, p.y, p.r, p.rot);
    G.plume.dirty = false;
    G.plume.lastBake = G.t;
  }
  function drawPlume(t) {
    if (G.plume.dirty) bakePlume();
    const pc = R.plumeC;
    const b = 1 + Math.sin(t * 0.6) * 0.008;
    const sway = Math.sin(t * 0.35) * 4 + G.W.gust * 14;
    g.save();
    g.translate(842 + sway * 0.3, 372);
    g.scale(b, b);
    g.translate(-842, -372);
    g.translate(sway, -Math.abs(sway) * 0.2);
    g.drawImage(pc.c, pc.x, pc.y, pc.w, pc.h);
    g.restore();
    for (const p of G.plume.puffs) {
      if (p.settled) continue;
      N.puff(g, p.ci, p.v, p.x, p.y, p.r * N.ease.outBack(Math.min(1, p.grow + 0.05)), p.rot);
    }
  }

  // ---------------- rack ----------------
  function bakeRack() {
    const rc = R.rackC;
    const cx = rc.g;
    cx.save();
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, rc.c.width, rc.c.height);
    cx.restore();
    const items = G.rack.items.filter((it) => G.t - it.born > 0.8 || it.born < 0).sort((a, b) => a.row - b.row || G.rackSlots[a.slot].x - G.rackSlots[b.slot].x);
    for (const it of items) {
      const sl = G.rackSlots[it.slot];
      drawMini(cx, it.data, sl.x, sl.y, 1, it.lumps, it.slot * 0.7);
    }
    G.rack.dirty = false;
    G.rack.bakedN = items.length;
  }
  function drawRack(t) {
    const live = G.rack.items.filter((it) => !(G.t - it.born > 0.8 || it.born < 0));
    if (G.rack.dirty || (G.rack.bakedN !== G.rack.items.length && !live.length)) bakeRack();
    const rc = R.rackC;
    g.drawImage(rc.c, rc.x, rc.y, rc.w, rc.h);
    for (const it of live) {
      const sl = G.rackSlots[it.slot];
      const k = N.ease.outBack(N.clamp((G.t - it.born) / 0.8, 0, 1));
      g.save();
      g.translate(sl.x, sl.y);
      g.scale(k, k);
      drawMini(g, it.data, 0, 0, 1, it.lumps, it.slot * 0.7);
      g.restore();
    }
  }

  function drawJar(j, t) {
    if (!j.unlocked && j.fill <= 0 && j.c === 7) return;
    const w = j.c === 7 ? 46 : 58, h = j.c === 7 ? 66 : 82;
    const x = j.x, base = L.counter.top;
    const sq = Math.sin(j.squish * 12) * j.squish * 0.08;
    g.save();
    g.translate(x, base);
    g.scale(1 + sq, 1 - sq);
    g.fillStyle = 'rgba(120,70,50,0.25)';
    g.beginPath();
    g.ellipse(0, 0, w * 0.55, 5, 0, 0, TAU);
    g.fill();
    // sugar fill
    const fh = (h - 8) * j.fill;
    if (fh > 0.5) {
      const spr = j.c === 7 ? N.rainbowFill : N.sugarFill[j.c];
      g.save();
      Sc.rrect(g, -w / 2 + 3, -h + 4, w - 6, h - 6, 9);
      g.clip();
      g.drawImage(spr, 0, spr.height * (1 - j.fill), spr.width, spr.height * j.fill, -w / 2 + 3, -fh - 3, w - 6, fh);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.ellipse(0, -fh - 3, w / 2 - 4, 3.5, 0, 0, TAU);
      g.fill();
      g.restore();
    }
    // glass
    Sc.rrect(g, -w / 2, -h, w, h, 11);
    g.fillStyle = 'rgba(240,246,255,0.18)';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    Sc.rrect(g, -w / 2 + 6, -h + 12, 6, h - 22, 3);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)';
    Sc.rrect(g, w / 2 - 11, -h + 16, 4, h - 34, 2);
    g.fill();
    // neck & lid
    const lid = j.lid;
    g.fillStyle = 'rgba(245,250,255,0.5)';
    g.fillRect(-w / 2 + 6, -h - 4, w - 12, 6);
    g.save();
    g.translate(0, -h - 4 - lid * 14);
    g.rotate(-lid * 0.25);
    const lg = g.createLinearGradient(0, -14, 0, 2);
    lg.addColorStop(0, '#d9a070');
    lg.addColorStop(1, '#9a6038');
    g.fillStyle = lg;
    Sc.rrect(g, -w / 2 + 2, -12, w - 4, 14, 6);
    g.fill();
    g.fillStyle = 'rgba(255,230,200,0.5)';
    g.fillRect(-w / 2 + 6, -10, w - 12, 2.5);
    const kg = g.createRadialGradient(-2, -19, 1, 0, -16, 7);
    kg.addColorStop(0, '#f0c090');
    kg.addColorStop(1, '#8e5634');
    g.fillStyle = kg;
    g.beginPath();
    g.arc(0, -16, 6.5, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
  }

  function drawBowl(b, t) {
    if (!b.unlocked) return;
    const k = N.ease.outBack(b.pop);
    const sq = Math.sin(b.squish * 12) * b.squish * 0.1;
    g.save();
    g.translate(b.x, b.y);
    g.scale(k * (1 + sq), k * (1 - sq));
    g.fillStyle = 'rgba(120,70,50,0.25)';
    g.beginPath(); g.ellipse(0, 2, 30, 6, 0, 0, TAU); g.fill();
    const isStar = b.kind === 'star';
    const bc = isStar ? ['#efe5fb', '#c9b5ee'] : ['#fde7f0', '#f2b5cc'];
    // mound
    const mr = N.rng(isStar ? 5 : 9);
    if (isStar) {
      N.puff(g, 'lilac', 2, 0, -20, 18);
      for (let i = 0; i < 9; i++) {
        const tw = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7);
        const s = 6 + tw * 6;
        g.globalAlpha = 0.6 + tw * 0.4;
        g.drawImage(N.sparkSpr, -20 + mr() * 40 - s / 2, -32 + mr() * 18 - s / 2, s, s);
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = '#fff6f8';
      g.beginPath(); g.ellipse(0, -16, 25, 13, 0, Math.PI, 0); g.fill();
      g.lineCap = 'round'; g.lineWidth = 2.6;
      for (let i = 0; i < 34; i++) {
        const a = mr() * Math.PI, rr = mr();
        const px = Math.cos(a) * 23 * rr, py = -16 - Math.sin(a) * 12 * rr;
        g.strokeStyle = ['#f49ac0', '#8fb6ef', '#bfa0ef', '#f8d56a', '#94d9b4', '#f9b08c'][i % 6];
        const ra = mr() * Math.PI;
        g.beginPath(); g.moveTo(px - Math.cos(ra) * 2.5, py - Math.sin(ra) * 2.5); g.lineTo(px + Math.cos(ra) * 2.5, py + Math.sin(ra) * 2.5); g.stroke();
      }
    }
    // bowl body
    const bg2 = g.createLinearGradient(0, -18, 0, 2);
    bg2.addColorStop(0, bc[0]);
    bg2.addColorStop(1, bc[1]);
    g.fillStyle = bg2;
    g.beginPath();
    g.moveTo(-30, -16);
    g.quadraticCurveTo(-28, 2, 0, 2);
    g.quadraticCurveTo(28, 2, 30, -16);
    g.ellipse(0, -16, 30, 6, 0, 0, Math.PI);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(0, -16, 30, 6, 0, 0.1, Math.PI - 0.1);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath(); g.ellipse(-16, -8, 5, 3, -0.4, 0, TAU); g.fill();
    g.restore();
  }

  // ---------------- particles ----------------
  function drawParticles(t) {
    // rain streaks in one batched path
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1.4;
    g.beginPath();
    let nr = 0;
    for (const p of G.parts) {
      if (p.type !== 'rain') continue;
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022);
      nr++;
    }
    if (nr) g.stroke();
    for (const p of G.parts) {
      const f = 1 - p.t / p.life;
      switch (p.type) {
        case 'tuft':
          N.puff(g, p.ci, 0, p.x, p.y, p.r, p.rot, Math.min(1, f * 3));
          break;
        case 'wisp':
          N.puff(g, p.ci, 1, p.x, p.y, p.r * (0.5 + p.t / p.life), p.t, 0.85);
          break;
        case 'flow':
          N.puff(g, p.ci, 1, p.x, p.y, p.r, p.u * 4, 0.3 * Math.sin(Math.PI * Math.min(1, p.u)));
          break;
        case 'drift':
          N.puff(g, p.ci, p.v, p.x, p.y, p.r, p.rot);
          break;
        case 'spark': {
          const s = p.s * (0.6 + 0.4 * Math.sin(p.t * 12));
          g.globalAlpha = Math.max(0, f);
          if (p.col === 'gold') g.drawImage(N.glowSpr, p.x - s, p.y - s, s * 2, s * 2);
          g.drawImage(N.sparkSpr, p.x - s / 2, p.y - s / 2, s, s);
          g.globalAlpha = 1;
          break;
        }
        case 'heart': {
          const s = p.s * (0.7 + 0.3 * Math.min(1, p.t * 4));
          g.globalAlpha = Math.min(1, f * 2);
          g.drawImage(N.heartSpr, p.x - s / 2, p.y - s / 2, s, s);
          g.globalAlpha = 1;
          break;
        }
        case 'note':
          g.globalAlpha = Math.min(1, f * 2);
          Ch.note(g, p.x, p.y, 1, p.col);
          g.globalAlpha = 1;
          break;
        case 'steam':
          N.puff(g, 'cream', 0, p.x, p.y, 6 + p.t * 12, 0, f * 0.9);
          break;
        case 'sugar':
          g.fillStyle = p.col;
          g.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
          break;
        case 'sprinkle':
          g.strokeStyle = p.col;
          g.lineWidth = 2.4;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(p.x - 2, p.y - 2);
          g.lineTo(p.x + 2, p.y + 2);
          g.stroke();
          break;
        case 'drip':
          Ch.drop(g, p.x, p.y, p.s, N.rgba(p.kind === 'water' ? [200, 222, 252] : N.mixc(p.rgb, [200, 90, 150], 0.12), 0.92));
          break;
        case 'water':
          Ch.drop(g, p.x, p.y, 0.7, 'rgba(200,225,255,0.85)');
          break;
        case 'splash':
          g.fillStyle = N.rgba(p.rgb, f);
          g.beginPath();
          g.arc(p.x, p.y, 2, 0, TAU);
          g.fill();
          break;
        case 'rain':
          break;
        case 'ring':
          g.strokeStyle = 'rgba(255,255,255,' + f * 0.6 + ')';
          g.lineWidth = 1;
          g.beginPath();
          g.ellipse(p.x, p.y, 3 + p.t * 18, 1 + p.t * 5, 0, 0, TAU);
          g.stroke();
          break;
        case 'petal':
          g.fillStyle = p.col;
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.beginPath();
          g.ellipse(0, 0, 5, 2.6, 0, 0, TAU);
          g.fill();
          g.restore();
          break;
        case 'snow':
          g.globalAlpha = 0.9;
          g.drawImage(N.sparkSpr, p.x - 5, p.y - 5, 10, 10);
          g.fillStyle = p.col;
          g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
          g.globalAlpha = 1;
          break;
        case 'bubble':
          g.strokeStyle = 'rgba(200,190,240,' + f + ')';
          g.lineWidth = 1.6;
          g.beginPath();
          g.arc(p.x + Math.sin(p.t * 3) * 4, p.y, p.s * (0.6 + p.t * 0.4), 0, TAU);
          g.stroke();
          break;
        case 'burst':
          g.strokeStyle = 'rgba(255,190,90,' + f + ')';
          g.lineWidth = 3;
          g.lineCap = 'round';
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TAU;
            const r0 = 40 + p.t * 60, r1 = r0 + 14;
            g.beginPath();
            g.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0);
            g.lineTo(p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1);
            g.stroke();
          }
          break;
        case 'scoopfly': {
          const k = N.ease.inOut(Math.min(1, p.t / p.life));
          drawSpoon(N.lerp(p.x0, p.x1, k), N.lerp(p.y0, p.y1, k) - Math.sin(k * Math.PI) * 110, 'sugar', p.c);
          break;
        }
        case 'sparkfly': {
          const k = Math.min(1, p.t / p.life);
          const x = N.lerp(p.x0, p.x1, k), y = N.lerp(p.y0, p.y1, k) - Math.sin(k * Math.PI) * 70;
          g.strokeStyle = p.col;
          g.lineWidth = 2.6;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(x - 2.5, y - 1.5);
          g.lineTo(x + 2.5, y + 1.5);
          g.stroke();
          break;
        }
        case 'fall':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          stick(g, 0, 30, -10, 5);
          N.drawCandy(g, p.c, 0, -6, 0.5, t, 0.5);
          g.restore();
          break;
        case 'returnfluff': {
          const it = p.item;
          let tx = 1100, ty = 640;
          if (it && G.rack.items.includes(it)) { const sl = G.rackSlots[it.slot]; tx = sl.x; ty = sl.y - 60; }
          const k = N.ease.inOut(Math.min(1, p.t / p.life));
          N.puff(g, p.ci, 0, N.lerp(p.x, tx, k), N.lerp(p.y, ty, k) - Math.sin(k * Math.PI) * 40, 8);
          if (p.t + 0.02 >= p.life && it && G.rack.items.includes(it) && !p.done) { p.done = true; it.lumps = Math.min(7, it.lumps + 1); G.rack.dirty = true; }
          break;
        }
        default:
          break;
      }
    }
  }

  // ---------------- characters on the ground ----------------
  function drawDuck(d, t) {
    const hop = -Math.abs(Math.sin(d.t * 9)) * (d.stop > 0 ? 0 : 3) - d.hop * 20;
    g.save();
    g.translate(d.x, d.y + hop);
    g.scale(d.dir * 0.9, 0.9);
    g.fillStyle = 'rgba(120,80,90,0.2)';
    g.beginPath(); g.ellipse(0, -hop / 0.9 + 2, 14, 4, 0, 0, TAU); g.fill();
    Ch.shadedEllipse(g, 0, -12, 15, 12, '#fde68a');
    Ch.shadedEllipse(g, 9, -28, 10, 10, '#fde68a');
    g.fillStyle = '#f6a85c';
    g.beginPath(); g.ellipse(19, -26, 6, 3, 0, 0, TAU); g.fill();
    g.fillStyle = '#3b2a3a';
    g.beginPath(); g.arc(12, -30, 1.8, 0, TAU); g.fill();
    g.fillStyle = 'rgba(247,140,170,0.45)';
    g.beginPath(); g.arc(13, -24, 2.5, 0, TAU); g.fill();
    g.fillStyle = '#f6b26b';
    g.fillRect(-5, -2, 4, 3); g.fillRect(3, -2, 4, 3);
    g.restore();
  }

  function drawVisitor(t) {
    const v = G.visitor;
    if (!v) return;
    const r = v.r;
    // animal in basket (head + paws peek out)
    const bx = v.x, by = v.y + r * 1.62;
    g.save();
    g.beginPath();
    g.rect(bx - 120, by - 200, 240, 200);
    g.clip();
    const fake = { sp: v.sp, s: 0.62, x: bx, y: by + 58, face: 1, pose: v.pose, hold: v.hold };
    Ch.drawAnimal(g, fake, t);
    g.restore();
    drawBalloon(v.x, v.y, r, v.cols, t);
    if (v.state === 'wait' && v.bubbleT > 0) Ch.drawBubble(g, v.x + 90, v.y - 30, 0.75, v.wish, t, 1);
  }

  function drawCustomers(t) {
    const list = G.custs.slice();
    for (const d of G.ducks) list.push({ duck: d, y: d.y });
    list.sort((a, b) => a.y - b.y);
    for (const cu of list) {
      if (cu.duck) { drawDuck(cu.duck, t); continue; }
      Ch.drawAnimal(g, cu, t);
    }
    for (const cu of G.custs) {
      if (cu.state === 'wait' && cu.bubbleT > 0) {
        const bx = cu.x + (cu.spot === 0 ? 70 : -70), by = cu.y - 250 * cu.s;
        Ch.drawBubble(g, bx, by, 0.85, cu.wish, t, cu.asks > 0 ? 1 : 0);
      }
    }
  }

  // ---------------- lighting ----------------
  function drawLighting(t) {
    const Lt = G.light;
    if (Lt.tint[3] > 0.005) {
      g.fillStyle = 'rgba(' + (Lt.tint[0] | 0) + ',' + (Lt.tint[1] | 0) + ',' + (Lt.tint[2] | 0) + ',' + Lt.tint[3] + ')';
      g.fillRect(-300, -1000, 2100, 2300);
    }
    const dark = Lt.dark + G.W.rain * 0.08;
    if (dark > 0.01) {
      g.globalCompositeOperation = 'multiply';
      const dg = g.createLinearGradient(0, 0, 0, 1000);
      dg.addColorStop(0, 'rgba(150,135,215,' + dark * 0.5 + ')');
      dg.addColorStop(0.5, 'rgba(150,135,215,' + dark * 1.4 + ')');
      dg.addColorStop(1, 'rgba(140,125,205,' + dark * 1.7 + ')');
      g.fillStyle = dg;
      g.fillRect(-300, -1000, 2100, 2300);
      g.globalCompositeOperation = 'source-over';
    }
    const gl = Lt.glow;
    if (gl > 0.05) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = gl * 0.25;
      g.drawImage(N.glowSpr, 715 - 420, 470 - 380, 840, 760);
      g.globalAlpha = gl * 0.7;
      for (const [x, y] of Sc.lights) g.drawImage(N.glowSpr, x - 12, y - 12, 24, 24);
      for (let i = 0; i <= 15; i++) { const [x, y] = buntPoint(i / 15); g.drawImage(N.glowSpr, x - 18, y - 15, 36, 36); }
      g.globalAlpha = gl * 0.8;
      g.drawImage(N.glowPink, L.porthole.x - 40, L.porthole.y - 40, 80, 80);
      if (G.candy && G.candy.star) g.drawImage(N.glowWhite, L.dome.x - 150, 300, 300, 300);
      for (const f of G.fireflies) {
        const a = 0.5 + 0.5 * Math.sin(f.ph * 3);
        g.globalAlpha = a * gl;
        g.drawImage(N.glowSpr, f.x - 10, f.y - 10, 20, 20);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }

  // ghost hand hint (no text)
  function drawHand(x, y, a, press) {
    g.save();
    g.globalAlpha = a;
    g.translate(x, y);
    g.scale(1 - press * 0.12, 1 - press * 0.12);
    g.fillStyle = 'rgba(110,80,130,0.25)';
    g.beginPath(); g.ellipse(6, 8, 22, 24, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffffff';
    g.strokeStyle = 'rgba(190,160,210,0.9)';
    g.lineWidth = 2.5;
    g.beginPath();
    Sc.rrect(g, -7, -40, 14, 40, 7);
    g.fill(); g.stroke();
    g.beginPath(); g.ellipse(2, 12, 21, 22, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(-20, 8, 7, 11, -0.6, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#ffffff';
    g.fillRect(-5.5, -6, 11, 12);
    g.restore();
  }
  function drawHint(t) {
    const H = G.hint;
    if (!H) return;
    const a = Math.min(1, H.t * 3, (H.dur - H.t) * 3) * 0.85;
    if (H.type === 'spin') {
      const ang = H.t * 3.2;
      const x = L.dome.x + Math.cos(ang) * 120, y = L.dome.y + 40 + Math.sin(ang) * 70;
      g.strokeStyle = 'rgba(255,255,255,' + a * 0.5 + ')';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.setLineDash([2, 14]);
      g.beginPath();
      g.ellipse(L.dome.x, L.dome.y + 40, 120, 70, 0, ang - 2, ang);
      g.stroke();
      g.setLineDash([]);
      drawHand(x, y + 30, a, 0.5);
    } else if (H.type === 'give') {
      const k = N.ease.inOut((H.t % 1.6) / 1.6);
      const x = N.lerp(H.x0, H.x1, k), y = N.lerp(H.y0, H.y1, k) - Math.sin(k * Math.PI) * 80;
      drawHand(x, y + 30, a, 0.6);
    } else if (H.type === 'tap') {
      const k = (H.t % 0.8) / 0.8;
      const press = k < 0.3 ? k / 0.3 : Math.max(0, 1 - (k - 0.3) / 0.3);
      g.strokeStyle = 'rgba(255,255,255,' + a * (1 - k) + ')';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(H.x, H.y, 10 + k * 34, 0, TAU);
      g.stroke();
      drawHand(H.x + 6, H.y + 36, a, press);
    }
  }

  // ---------------- carried things ----------------
  function drawCarry(t) {
    const c = G.carry;
    if (c) {
      g.save();
      g.translate(c.x, c.y);
      g.rotate(N.clamp(c.vx * 0.0006, -0.35, 0.35));
      stick(g, 0, 0, -80, 8);
      N.drawCandy(g, c.c, 0, -70, 0.8, t, 0.8);
      g.restore();
    }
    const f = G.fly;
    if (f) {
      const k = N.ease.inOut(Math.min(1, f.t / f.dur));
      const x = N.lerp(f.x0, f.x1, k), y = N.lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * f.arc;
      stick(g, x, y, y - 70, 7);
      N.drawCandy(g, f.c, x, y - 60, 0.7, t, 0.7);
    }
    const s = G.scoop;
    if (s) drawSpoon(s.x, s.y, s.kind, s.c);
  }
  function drawSpoon(x, y, kind, cidx) {
    const s = { kind, c: cidx };
    {
      g.save();
      g.translate(x, y);
      g.strokeStyle = '#d9b48c';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(10, 24); g.lineTo(34, 54); g.stroke();
      g.fillStyle = '#e8c49c';
      g.beginPath(); g.ellipse(0, 10, 22, 12, 0, 0, Math.PI); g.fill();
      if (s.kind === 'sugar') {
        const col = s.c === 7 ? N.hex('#f7c6e0') : N.SUGRGB[s.c].base;
        g.fillStyle = N.rgba(col);
        g.beginPath(); g.ellipse(0, 8, 20, 10, 0, Math.PI, 0); g.fill();
        if (s.c === 7) for (let i = 0; i < 6; i++) { g.fillStyle = N.SUG[1 + i].base; g.fillRect(-14 + i * 5, 0, 4, 4); }
      } else {
        for (let i = 0; i < 12; i++) {
          g.strokeStyle = ['#f49ac0', '#8fb6ef', '#bfa0ef', '#f8d56a', '#94d9b4'][i % 5];
          g.lineWidth = 2.4;
          const px = -14 + (i % 6) * 5.5, py = 4 - Math.floor(i / 6) * 4;
          g.beginPath(); g.moveTo(px, py); g.lineTo(px + 3, py - 2); g.stroke();
        }
        if (s.kind === 'star') g.drawImage(N.sparkSpr, -12, -12, 24, 24);
      }
      g.restore();
    }
  }

  function drawFlowers(t) {
    const W = G.W;
    for (let i = G.flowers.length - 1; i >= 0; i--) {
      const f = G.flowers[i];
      if (f.grow >= 1 && G.t - f.born > 22) {
        G.stamps.push({ kind: 'flower', f });
        G.flowers.splice(i, 1);
      }
    }
    applyStamps();
    blitDyn(R.growth);
    for (const f of G.flowers) {
      const k = N.ease.outBack(f.grow);
      const sw = Math.sin(t * 1.8 + f.sway) * 0.06 + W.gust * 0.25 * Math.sin(t * 6 + f.sway);
      g.save();
      g.translate(f.x, f.y);
      g.rotate(sw);
      g.scale(k * f.s, k * f.s);
      g.drawImage(N.flowerSpr[f.spr], -40, -150, 80, 150);
      g.restore();
    }
  }
  function blitDyn(d) { g.drawImage(d.c, d.x, d.y, d.w, d.h); }

  // ---------------- main draw ----------------
  R.draw = function (t) {
    const Ls = R.layers;
    drawSky(t);
    const clouds = G.clouds.filter((c) => c.kind !== 'helper').sort((a, b) => (a.depth || 1) - (b.depth || 1));
    for (const c of clouds) drawCloud(c, t);
    for (const b of G.balloons) drawBalloon(b.x, b.y + Math.sin(b.ph * 0.8) * 5, b.r, b.cols, t);
    blit(Ls.bg);
    drawBgBunting(t);
    blit(Ls.ground);
    applyStamps();
    blitDyn(R.stainG);
    for (const p of G.puddles) if (p.layer === 'ground') drawPuddle(p);
    drawFlowers(t);
    blit(Ls.stall);
    // tab stickers
    for (const d of G.tabDecor) {
      const s = 12 + Math.sin(t * 3 + d.x) * 2;
      g.drawImage(N.sparkSpr, d.x - s / 2, d.y - s / 2, s, s);
      g.fillStyle = d.c;
      g.beginPath();
      g.arc(d.x, d.y, 3.5, 0, TAU);
      g.fill();
    }
    drawBunting(t);
    drawDome(t);
    blit(Ls.machine);
    drawPorthole(t);
    for (const gr of L.gears) gear(gr);
    drawPlume(t);
    blit(Ls.counter);
    blitDyn(R.stainC);
    for (const p of G.puddles) if (p.layer === 'counter') drawPuddle(p);
    drawRack(t);
    for (const j of G.jars) drawJar(j, t);
    if (G.rainbowJar.unlocked || G.rainbowJar.fill > 0) drawJar(G.rainbowJar, t);
    for (const b of G.bowls) drawBowl(b, t);
    for (const c of G.clouds) if (c.kind === 'helper') drawCloud(c, t);
    Ch.drawLamb(g, G.lamb, t);
    drawCustomers(t);
    blit(Ls.fg);
    drawVisitor(t);
    for (const b of G.birds) Ch.drawBird(g, b, t);
    for (const b of G.butterflies) Ch.drawButterfly(g, b, t);
    drawParticles(t);
    drawCarry(t);
    drawLighting(t);
    if (!N.narrow) g.drawImage(Ls.vignette, -40, -30, 1580, 1060);
    drawHint(t);
  };
})();
