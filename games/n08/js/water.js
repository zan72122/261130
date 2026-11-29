/* water: ripple wave field (fine), puddle depth/flow (coarse), puddle detection, pigment (vividness) map */
(function () {
  'use strict';
  const N8 = window.N8, GEO = N8.GEO;
  const { W, H, clamp, yToT, tToY } = N8;

  // ================= ripple wave field =================
  const NX = 220, NY = 440, NN = NX * NY;
  const WV = (N8.WAVE = {
    NX, NY, h: new Float32Array(NN), p: new Float32Array(NN), mask: new Float32Array(NN),
    foam: new Float32Array(NN), c2: new Float32Array(NY), rowMin: new Int16Array(NY), rowMax: new Int16Array(NY),
    tex: new Uint8Array(NN * 4), acc: 0,
  });
  for (let j = 0; j < NY; j++) { const t = (j + 0.5) / NY; WV.c2[j] = 0.44 * Math.pow(0.36 + 0.64 * t, 2); WV.rowMin[j] = 1; WV.rowMax[j] = 0; }
  const DAMP = 0.9968;
  const CELLW = W / NX;

  function waveStep() {
    let h = WV.h, p = WV.p; const m = WV.mask, c2 = WV.c2, foam = WV.foam;
    for (let j = 1; j < NY - 1; j++) {
      const i0 = Math.max(1, WV.rowMin[j]), i1 = Math.min(NX - 2, WV.rowMax[j]);
      if (i1 < i0) continue;
      const c = c2[j], base = j * NX;
      for (let i = i0; i <= i1; i++) {
        const k = base + i, mk = m[k];
        if (mk <= 0) { p[k] = 0; continue; }
        const hk = h[k], lap = h[k - 1] + h[k + 1] + h[k - NX] + h[k + NX] - 4 * hk;
        p[k] = (2 * hk - p[k] + c * lap) * DAMP * mk;
      }
    }
    WV.h = p; WV.p = h;
    for (let k = 0; k < NN; k++) if (foam[k] > 0.003) foam[k] *= 0.955; else foam[k] = 0;
  }

  // world -> grid
  function gridOf(x, y) { return [x / CELLW, yToT(y) * NY]; }
  N8.waveGrid = gridOf;

  // drop: depression of radius (world px, horizontal) and amplitude
  N8.drop = function (x, y, radius, amp, foamAmt) {
    const g = gridOf(x, y), gx = g[0], gy = g[1];
    const r = Math.max(1.55, radius / CELLW), R = Math.ceil(r * 2.2);
    const i0 = Math.max(1, Math.floor(gx - R)), i1 = Math.min(NX - 2, Math.ceil(gx + R));
    const j0 = Math.max(1, Math.floor(gy - R)), j1 = Math.min(NY - 2, Math.ceil(gy + R));
    const h = WV.h, p = WV.p, m = WV.mask, f = WV.foam, ir2 = 1 / (r * r);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - gx, dy = j + 0.5 - gy, d2 = (dx * dx + dy * dy) * ir2;
      if (d2 > 4.5) continue;
      const k = j * NX + i, mk = m[k]; if (mk <= 0) continue;
      const v = amp * Math.exp(-d2) * mk;
      h[k] -= v; p[k] -= v * 0.6;
      if (foamAmt) f[k] = Math.min(1, f[k] + foamAmt * Math.exp(-d2 * 1.5));
    }
  };
  // sample wave height & slope at a world point
  N8.waveAt = function (x, y) {
    const g = gridOf(x, y); const i = clamp(g[0] | 0, 1, NX - 2), j = clamp(g[1] | 0, 1, NY - 2), k = j * NX + i, h = WV.h;
    return { h: h[k], sx: (h[k + 1] - h[k - 1]) * 0.5, sy: (h[k + NX] - h[k - NX]) * 0.5, m: WV.mask[k] };
  };
  // energy in a radius (for creature reactions)
  N8.waveEnergy = function (x, y, rad) {
    const g = gridOf(x, y); const r = Math.max(1, rad / CELLW) | 0; let e = 0, n = 0; const h = WV.h;
    for (let j = Math.max(1, (g[1] - r) | 0); j <= Math.min(NY - 2, (g[1] + r) | 0); j += 2)
      for (let i = Math.max(1, (g[0] - r) | 0); i <= Math.min(NX - 2, (g[0] + r) | 0); i += 2) { const k = j * NX + i; const s = h[k + 1] - h[k - 1]; e += s * s; n++; }
    return n ? Math.sqrt(e / n) : 0;
  };

  function encodeWave() {
    const h = WV.h, f = WV.foam, t = WV.tex, KS = 900;
    for (let j = 0; j < NY; j++) {
      const base = j * NX;
      for (let i = 0; i < NX; i++) {
        const k = base + i, o = k * 4;
        if (j === 0 || j === NY - 1 || i === 0 || i === NX - 1) { t[o] = 128; t[o + 1] = 128; t[o + 2] = 0; t[o + 3] = 255; continue; }
        let sx = (h[k + 1] - h[k - 1]) * KS, sy = (h[k + NX] - h[k - NX]) * KS;
        sx = sx > 127 ? 127 : sx < -127 ? -127 : sx; sy = sy > 127 ? 127 : sy < -127 ? -127 : sy;
        t[o] = 128 + sx; t[o + 1] = 128 + sy; t[o + 2] = f[k] * 255; t[o + 3] = 255;
      }
    }
  }

  // ================= puddle depth / flow =================
  const DX = 144, DY = 112, DN = DX * DY;
  const D = (N8.DEPTH = {
    DX, DY, g: new Float32Array(DN), w: new Float32Array(DN), wet: new Float32Array(DN), mud: new Float32Array(DN),
    road: new Uint8Array(DN), area: new Float32Array(DY), cy: new Float32Array(DY), tex: new Uint8Array(DN * 4),
    comp: new Int32Array(DN), puddles: [], rain: 0, evap: 1, acc: 0, compAcc: 0, version: 0,
  });
  for (let j = 0; j < DY; j++) { const y0 = tToY(j / DY), y1 = tToY((j + 1) / DY); D.area[j] = (W / DX) * (y1 - y0); D.cy[j] = tToY((j + 0.5) / DY); }
  const DCW = W / DX;
  // basins: [cx, cy, rx, ry, depth]
  const BASINS = [
    [392, 690, 200, 160, 0.48], [130, 566, 125, 48, 0.36], [800, 770, 300, 160, 0.5], [1085, 818, 190, 125, 0.45], [640, 940, 300, 76, 0.42],
    [490, 770, 170, 95, 0.42], [610, 690, 130, 62, 0.36], [935, 905, 230, 92, 0.42], [390, 880, 160, 72, 0.4], [1010, 700, 140, 58, 0.36], [250, 560, 90, 40, 0.32],
    [722, 510, 150, 34, 0.34], [1105, 535, 172, 28, 0.34], [978, 472, 150, 14, 0.3], [772, 437, 130, 13, 0.28], [1160, 462, 140, 12, 0.27],
    [860, 368, 70, 9, 0.25], [925, 346, 55, 6, 0.22], [1185, 962, 120, 48, 0.3], [330, 1002, 150, 40, 0.3], [560, 588, 90, 34, 0.3],
  ];
  { const rr = N8.rng(77); for (let i = 0; i < 16; i++) { const t = rr(), y = 330 + t * t * 150, x = 968 + (rr() * 2 - 1) * (40 + t * 520) * 0.85; BASINS.push([x, y, (30 + rr() * 60) * N8.pscale(y), (3 + rr() * 6) * N8.pscale(y) + 2, 0.22 + rr() * 0.1]); } }
  { const rr = N8.rng(4242); for (let i = 0; i < 22; i++) { const y = 380 + Math.pow(rr(), 0.8) * 640, s = N8.pscale(y); BASINS.push([60 + rr() * 1300, y, (24 + rr() * 40) * s, (8 + rr() * 12) * s, 0.22 + rr() * 0.12]); } }
  N8.BASINS = BASINS;
  function initGround() {
    for (let j = 0; j < DY; j++) for (let i = 0; i < DX; i++) {
      const k = j * DX + i, x = (i + 0.5) * DCW, y = D.cy[j];
      const road = GEO.isRoad(x, y);
      D.road[k] = road ? 1 : 0;
      if (!road) { D.g[k] = 5; continue; }
      let g = 0.55 + (N8.fbm(x * 0.012, y * 0.02, 3) - 0.5) * 0.13;
      for (const b of BASINS) {
        const nx = (x - b[0]) / b[2], ny = (y - b[1]) / b[3];
        const wob = (N8.fbm(x * 0.02 + b[0], y * 0.03, 2) - 0.5) * 0.5;
        const d2 = nx * nx + ny * ny + wob;
        if (d2 < 1) g -= b[4] * (1 - d2) * (1 - d2);
      }
      D.g[k] = g;
    }
  }
  N8.initWater = function (level) {
    initGround();
    D.g0 = D.g.slice();
    for (let k = 0; k < DN; k++) { D.w[k] = D.road[k] ? Math.max(0, level - D.g[k]) : 0; D.wet[k] = D.w[k] > 0.004 ? 1 : (D.road[k] ? 0.25 + 0.2 * Math.random() : 0); }
    updateMask(); labelPuddles(true);
  };

  const DW = new Float32Array(DN);
  function flowStep(dt) {
    const g = D.g, w = D.w, road = D.road; DW.fill(0);
    const K = 0.22;
    for (let j = 0; j < DY; j++) for (let i = 0; i < DX; i++) {
      const k = j * DX + i; if (!road[k]) continue;
      const s = g[k] + w[k];
      if (i < DX - 1 && road[k + 1]) { const r = k + 1; let f = K * (s - g[r] - w[r]); f = f > 0 ? Math.min(f, w[k] * 0.24) : Math.max(f, -w[r] * 0.24); DW[k] -= f; DW[r] += f; }
      if (j < DY - 1 && road[k + DX]) { const r = k + DX; let f = K * (s - g[r] - w[r]); f = f > 0 ? Math.min(f, w[k] * 0.24) : Math.max(f, -w[r] * 0.24); DW[k] -= f; DW[r] += f; }
    }
    const tw = D.total || 60000, evs = tw < 52000 ? 0.12 : tw < 72000 ? 0.45 : 1 + (tw - 72000) / 14000 * 2.5;
    const rain = D.rain * dt, ev0 = 0.0004 * D.evap * dt * evs;
    const wet = D.wet, mud = D.mud;
    const wetDecay = Math.pow(0.985, dt), mudDecay = Math.pow(0.93, dt);
    let tot = 0;
    for (let k = 0; k < DN; k++) {
      if (!road[k]) continue;
      const j = (k / DX) | 0, ev = ev0 * (j < DY * 0.3 ? 2.5 : 1);
      let v = w[k] + DW[k] + rain;
      v = v > ev ? v - ev : 0;
      tot += v * D.area[j];
      w[k] = v;
      if (v > 0.012) wet[k] = 1; else wet[k] = Math.max(wet[k] * wetDecay, Math.min(1, v * 60));
      mud[k] *= mudDecay;
    }
    if (dt > 0) D.total = tot;
  }

  // carry water along a drag
  N8.moveWater = function (x0, y0, x1, y1, amt) {
    const a = cellOf(x0, y0), b = cellOf(x1, y1); if (a < 0 || b < 0 || a === b) return 0;
    const take = Math.min(D.w[a] * 0.5, amt);
    if (take <= 0) return 0;
    D.w[a] -= take; if (D.road[b]) { D.w[b] += take; D.wet[b] = 1; return take; } else { D.w[a] += take; return 0; }
  };
  N8.addWater = function (x, y, r, amt) {
    const c = [x / DCW, yToT(y) * DY]; const rr = Math.max(1, r / DCW);
    for (let j = Math.max(0, (c[1] - rr) | 0); j <= Math.min(DY - 1, (c[1] + rr) | 0); j++) for (let i = Math.max(0, (c[0] - rr) | 0); i <= Math.min(DX - 1, (c[0] + rr) | 0); i++) {
      const k = j * DX + i; if (!D.road[k]) continue; const d = Math.hypot(i - c[0], j - c[1]) / rr; if (d > 1) continue;
      D.w[k] += amt * (1 - d); D.wet[k] = 1;
    }
  };
  // stomping wears the rim of a puddle down: the dry ground touching the water nearest the tap sinks a little,
  // water flows in and the puddle stays a bit wider (and so a bit deeper-sounding) from then on
  N8.digRim = function (x, y, rad, amt) {
    const cx = x / DCW, cy = yToT(y) * DY, rr = rad / DCW;
    let n = 0;
    for (let j = Math.max(1, (cy - rr * 0.6) | 0); j <= Math.min(DY - 2, (cy + rr * 0.6) | 0); j++) for (let i = Math.max(1, (cx - rr) | 0); i <= Math.min(DX - 2, (cx + rr) | 0); i++) {
      const k = j * DX + i; if (!D.road[k] || D.w[k] > WTH) continue;
      if (!(D.w[k - 1] > WTH || D.w[k + 1] > WTH || D.w[k - DX] > WTH || D.w[k + DX] > WTH)) continue;
      const d = Math.hypot((i - cx) / rr, (j - cy) / (rr * 0.6)); if (d > 1) continue;
      const f = 1 - d * 0.7;
      // sink to just below the neighbouring water surface so the rim floods
      let s = 1e9; for (const nb of [k - 1, k + 1, k - DX, k + DX]) if (D.w[nb] > WTH) s = Math.min(s, D.g[nb] + D.w[nb]);
      const target = s - (WTH * 2.2);
      if (D.g[k] > target && D.g[k] > D.g0[k] - 0.22) { D.g[k] = Math.max(target, D.g0[k] - 0.22, D.g[k] - amt * f * 3); D.w[k] += WTH * 1.5 * f; D.wet[k] = 1; n++; }
    }
    return n;
  };
  N8.addWet = function (x, y, r, amt) {
    const c = [x / DCW, yToT(y) * DY]; const rr = Math.max(0.6, r / DCW);
    for (let j = Math.max(0, (c[1] - rr) | 0); j <= Math.min(DY - 1, (c[1] + rr + 1) | 0); j++) for (let i = Math.max(0, (c[0] - rr) | 0); i <= Math.min(DX - 1, (c[0] + rr + 1) | 0); i++) {
      const k = j * DX + i; if (!D.road[k]) continue; const d = Math.hypot(i + 0.5 - c[0], j + 0.5 - c[1]) / rr; if (d > 1) continue;
      D.wet[k] = Math.min(1, D.wet[k] + amt * (1 - d));
    }
  };
  N8.addMud = function (x, y, r, amt) {
    const c = [x / DCW, yToT(y) * DY]; const rr = Math.max(1, r / DCW);
    for (let j = Math.max(0, (c[1] - rr) | 0); j <= Math.min(DY - 1, (c[1] + rr) | 0); j++) for (let i = Math.max(0, (c[0] - rr) | 0); i <= Math.min(DX - 1, (c[0] + rr) | 0); i++) {
      const k = j * DX + i; if (D.w[k] < 0.01) continue; const d = Math.hypot(i - c[0], j - c[1]) / rr; if (d > 1) continue;
      D.mud[k] = Math.min(1, D.mud[k] + amt * (1 - d));
    }
  };
  function cellOf(x, y) { if (y < N8.GY0) return -1; const i = (x / DCW) | 0, j = (yToT(y) * DY) | 0; if (i < 0 || i >= DX || j < 0 || j >= DY) return -1; return j * DX + i; }
  N8.cellOf = cellOf;
  N8.depthAt = function (x, y) {
    if (y < N8.GY0 || x < 0 || x >= W) return 0;
    const fx = x / DCW - 0.5, fy = yToT(y) * DY - 0.5;
    const i = clamp(Math.floor(fx), 0, DX - 2), j = clamp(Math.floor(fy), 0, DY - 2), u = clamp(fx - i, 0, 1), v = clamp(fy - j, 0, 1);
    const k = j * DX + i, w = D.w;
    return (w[k] * (1 - u) + w[k + 1] * u) * (1 - v) + (w[k + DX] * (1 - u) + w[k + DX + 1] * u) * v;
  };
  const WTH = 0.022;
  N8.WTH = WTH;
  N8.isWater = (x, y) => N8.depthAt(x, y) > WTH + 0.004;

  function updateMask() {
    const m = WV.mask, h = WV.h, p = WV.p;
    for (let j = 0; j < NY; j++) {
      const y = tToY((j + 0.5) / NY); let mn = NX, mx = -1;
      for (let i = 0; i < NX; i++) {
        const k = j * NX + i;
        const d = N8.depthAt((i + 0.5) * CELLW, y);
        let v = clamp((d - WTH * 0.6) / (WTH * 1.2), 0, 1);
        if (i === 0 || i === NX - 1 || j === 0 || j === NY - 1) v = 0;
        m[k] = v;
        if (v > 0) { if (i < mn) mn = i; if (i > mx) mx = i; } else { h[k] = 0; p[k] = 0; }
      }
      WV.rowMin[j] = mn; WV.rowMax[j] = mx;
    }
  }

  // ---- connected puddles ----
  let nextId = 1;
  function labelPuddles(first) {
    const comp = D.comp, w = D.w; comp.fill(0);
    const list = []; const stack = new Int32Array(DN);
    let lab = 0;
    for (let k0 = 0; k0 < DN; k0++) {
      if (comp[k0] || w[k0] <= WTH) continue;
      lab++; let sp = 0; stack[sp++] = k0; comp[k0] = lab;
      let area = 0, sx = 0, sy = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, vol = 0, mud = 0, n = 0;
      while (sp) {
        const k = stack[--sp]; const i = k % DX, j = (k / DX) | 0;
        const a = D.area[j], x = (i + 0.5) * DCW, y = D.cy[j];
        area += a; sx += x * a; sy += y * a; vol += w[k] * a; mud += D.mud[k]; n++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (i > 0 && !comp[k - 1] && w[k - 1] > WTH) { comp[k - 1] = lab; stack[sp++] = k - 1; }
        if (i < DX - 1 && !comp[k + 1] && w[k + 1] > WTH) { comp[k + 1] = lab; stack[sp++] = k + 1; }
        if (j > 0 && !comp[k - DX] && w[k - DX] > WTH) { comp[k - DX] = lab; stack[sp++] = k - DX; }
        if (j < DY - 1 && !comp[k + DX] && w[k + DX] > WTH) { comp[k + DX] = lab; stack[sp++] = k + DX; }
      }
      list.push({ lab, area, cx: sx / area, cy: sy / area, x0, x1, y0, y1, vol, mud: mud / n, cells: n });
    }
    // identity tracking: inherit id from largest previous puddle overlapping centroid region
    const prev = D.puddles; const merges = [];
    for (const p of list) {
      const olds = prev.filter((o) => o.cx > p.x0 - 10 && o.cx < p.x1 + 10 && o.cy > p.y0 - 6 && o.cy < p.y1 + 6 && comp[cellOf(o.cx, o.cy)] === p.lab);
      if (olds.length) {
        olds.sort((a, b) => b.area - a.area); p.id = olds[0].id; p.played = olds.reduce((s, o) => s + (o.played || 0), 0); p.born = olds[0].born;
        if (olds.length > 1 && !first) merges.push({ p, n: olds.length });
      } else { p.id = nextId++; p.played = 0; p.born = N8.now || 0; }
      // note from area: big -> low
      const la = Math.log(Math.max(300, p.area));
      const t = clamp((la - Math.log(900)) / (Math.log(260000) - Math.log(900)), 0, 1);
      p.size = t;
      p.note = Math.round((1 - t) * (N8.SCALE.length - 1));
    }
    D.puddles = list; D.version++;
    if (merges.length && N8.onMerge) for (const m of merges) N8.onMerge(m.p, m.n);
  }
  N8.puddleAt = function (x, y) {
    const k = cellOf(x, y); if (k < 0) return null;
    let lab = D.comp[k];
    if (!lab) { // search a little around (edge tolerance)
      const i = k % DX, j = (k / DX) | 0;
      for (let r = 1; r <= 2 && !lab; r++) for (let dj = -r; dj <= r && !lab; dj++) for (let di = -r; di <= r && !lab; di++) {
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= DX || jj >= DY) continue; lab = D.comp[jj * DX + ii];
      }
    }
    if (!lab) return null;
    return D.puddles.find((p) => p.lab === lab) || null;
  };

  function encodeWater() {
    const t = D.tex;
    for (let k = 0; k < DN; k++) {
      const o = k * 4;
      t[o] = clamp(D.w[k] * 5.5, 0, 1) * 255;
      t[o + 1] = clamp(D.wet[k], 0, 1) * 255;
      t[o + 2] = clamp(D.mud[k], 0, 1) * 255;
      t[o + 3] = D.road[k] ? 255 : 0;
    }
  }

  // ================= pigment / vividness map =================
  const PX = 96, PY = 72, PN = PX * PY;
  const PM = (N8.PAINTMAP = { PX, PY, v: new Float32Array(PN), fresh: new Float32Array(PN), tex: new Uint8Array(PN * 4), acc: 0, total: 0 });
  const TMP = new Float32Array(PN);
  N8.addPaint = function (x, y, r, amt) {
    const cx = x / W * PX, cy = y / H * PY, rr = Math.max(1, r / W * PX);
    for (let j = Math.max(0, (cy - rr) | 0); j <= Math.min(PY - 1, (cy + rr) | 0); j++) for (let i = Math.max(0, (cx - rr) | 0); i <= Math.min(PX - 1, (cx + rr) | 0); i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / rr; if (d > 1) continue;
      const k = j * PX + i, add = amt * (1 - d * d);
      PM.v[k] = Math.min(1, PM.v[k] + add); PM.fresh[k] = Math.min(1, PM.fresh[k] + add * 2.5); PM.total += add;
    }
  };
  N8.paintAt = (x, y) => PM.v[clamp((y / H * PY) | 0, 0, PY - 1) * PX + clamp((x / W * PX) | 0, 0, PX - 1)];
  function paintStep() {
    const v = PM.v, f = PM.fresh;
    for (let j = 0; j < PY; j++) for (let i = 0; i < PX; i++) {
      const k = j * PX + i;
      const l = i > 0 ? v[k - 1] : v[k], r = i < PX - 1 ? v[k + 1] : v[k], u = j > 0 ? v[k - PX] : v[k], d = j < PY - 1 ? v[k + PX] : v[k];
      // spreading pigment: flows mostly from wetter (higher) cells outward, never decays
      TMP[k] = v[k] + 0.08 * (l + r + u + d - 4 * v[k]);
    }
    for (let k = 0; k < PN; k++) {
      v[k] = Math.min(1, TMP[k]); f[k] *= 0.985;
      const o = k * 4; PM.tex[o] = v[k] * 255; PM.tex[o + 1] = f[k] * 255; PM.tex[o + 2] = 0; PM.tex[o + 3] = 255;
    }
  }


  // ================= pigment carried by the water (world-space) =================
  // each puddle you play gets its own colour; the colour spreads through the water,
  // and when the water recedes it stays behind as a stain ("tide line") on the asphalt.
  const TX = 120, TY = 90, TN = TX * TY;
  const TM = (N8.TINT = { TX, TY, r: new Float32Array(TN), g: new Float32Array(TN), b: new Float32Array(TN), a: new Float32Array(TN), wet: new Uint8Array(TN), tex: new Uint8Array(TN * 4), acc: 0, dirty: true });
  const TR = new Float32Array(TN), TG = new Float32Array(TN), TB = new Float32Array(TN), TA = new Float32Array(TN);
  N8.addTint = function (x, y, rad, col, amt) {
    const cx = x / W * TX, cy = y / H * TY, rr = Math.max(0.8, rad / W * TX);
    for (let j = Math.max(0, (cy - rr) | 0); j <= Math.min(TY - 1, (cy + rr) | 0); j++) for (let i = Math.max(0, (cx - rr) | 0); i <= Math.min(TX - 1, (cx + rr) | 0); i++) {
      const dx = (i + 0.5 - cx) / rr, dy = (j + 0.5 - cy) / rr, d2 = dx * dx + dy * dy; if (d2 > 1) continue;
      const k = j * TX + i, w = amt * (1 - d2);
      TM.r[k] += col[0] / 255 * w; TM.g[k] += col[1] / 255 * w; TM.b[k] += col[2] / 255 * w; TM.a[k] += w;
      if (TM.a[k] > 1.1) { const s = 1.1 / TM.a[k]; TM.r[k] *= s; TM.g[k] *= s; TM.b[k] *= s; TM.a[k] = 1.1; }
    }
    TM.dirty = true;
  };
  N8.tintAt = (x, y) => TM.a[clamp((y / H * TY) | 0, 0, TY - 1) * TX + clamp((x / W * TX) | 0, 0, TX - 1)];
  N8.tintCells = (th) => { let n = 0; for (let k = 0; k < TN; k++) if (TM.a[k] > th) n++; return n; };
  function tintStep() {
    const r = TM.r, g = TM.g, b = TM.b, a = TM.a, wet = TM.wet;
    for (let j = 0; j < TY; j++) for (let i = 0; i < TX; i++) { const k = j * TX + i; wet[k] = N8.depthAt((i + 0.5) * W / TX, (j + 0.5) * H / TY) > WTH * 0.8 ? 1 : 0; }
    TR.set(r); TG.set(g); TB.set(b); TA.set(a);
    const K = 0.05;
    for (let j = 0; j < TY; j++) for (let i = 0; i < TX; i++) {
      const k = j * TX + i; if (!wet[k]) continue;
      if (i < TX - 1 && wet[k + 1]) { const n = k + 1; const fa = K * (a[k] - a[n]), fr = K * (r[k] - r[n]), fg = K * (g[k] - g[n]), fb = K * (b[k] - b[n]); TA[k] -= fa; TA[n] += fa; TR[k] -= fr; TR[n] += fr; TG[k] -= fg; TG[n] += fg; TB[k] -= fb; TB[n] += fb; }
      if (j < TY - 1 && wet[k + TX]) { const n = k + TX; const fa = K * (a[k] - a[n]), fr = K * (r[k] - r[n]), fg = K * (g[k] - g[n]), fb = K * (b[k] - b[n]); TA[k] -= fa; TA[n] += fa; TR[k] -= fr; TR[n] += fr; TG[k] -= fg; TG[n] += fg; TB[k] -= fb; TB[n] += fb; }
    }
    const t = TM.tex;
    for (let k = 0; k < TN; k++) {
      const dk = wet[k] ? 0.9994 : 0.99978; // pigment in water fades slowly; stains on the road last for minutes
      a[k] = TA[k] * dk; r[k] = TR[k] * dk; g[k] = TG[k] * dk; b[k] = TB[k] * dk;
      const o = k * 4, aa = a[k];
      if (aa > 0.004) { t[o] = clamp(r[k] / aa, 0, 1) * 255; t[o + 1] = clamp(g[k] / aa, 0, 1) * 255; t[o + 2] = clamp(b[k] / aa, 0, 1) * 255; t[o + 3] = clamp(aa, 0, 1) * 255; }
      else { t[o] = t[o + 1] = t[o + 2] = 200; t[o + 3] = 0; }
    }
    TM.dirty = true;
  }

  // ================= main update =================
  N8.waterUpdate = function (dt) {
    WV.acc += dt;
    let steps = 0;
    while (WV.acc >= 1 / 60 && steps < 3) { waveStep(); WV.acc -= 1 / 60; steps++; }
    if (WV.acc > 0.1) WV.acc = 0;
    D.acc += dt;
    if (D.acc >= 1 / 30) { flowStep(D.acc); flowStep(0); D.acc = 0; D.dirty = true; }
    D.compAcc += dt;
    if (D.compAcc > 0.35) { D.compAcc = 0; updateMask(); labelPuddles(false); }
    PM.acc += dt;
    if (PM.acc > 0.1) { PM.acc = 0; paintStep(); PM.dirty = true; }
    TM.acc += dt;
    if (TM.acc > 0.1) { TM.acc = 0; tintStep(); }
  };
  N8.waterEncode = function () { encodeWave(); if (D.dirty) { encodeWater(); } };
  N8.totalWater = function () { let s = 0; for (let k = 0; k < DN; k++) s += D.w[k] * D.area[(k / DX) | 0]; return s; };
})();
