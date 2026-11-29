/* procedural watercolour painter for the static scenery */
(function () {
  'use strict';
  const N8 = window.N8, GEO = N8.GEO;
  const { W, H, hex, rgba, cmix, shade, fbm, clamp } = N8;

  // ---------- primitives ----------
  function path(ctx, pts, close) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) ctx.closePath();
  }
  function resample(pts, step, closed) {
    const out = [], n = pts.length, segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / step));
      for (let j = 0; j < k; j++) { const t = j / k; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    if (!closed) out.push(pts[n - 1].slice());
    return out;
  }
  function roughen(pts, amp, freq, seed, closed, step) {
    closed = closed !== false; step = step || 4;
    const r = resample(pts, step, closed), n = r.length, out = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = r[i], a = r[(i - 1 + n) % n], b = r[(i + 1) % n];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const d = (fbm(p[0] * freq + seed * 17.31, p[1] * freq + seed * 5.13, 3) - 0.5) * 2.2 * amp;
      out[i] = [p[0] + nx * d, p[1] + ny * d];
    }
    return out;
  }
  function ell(cx, cy, rx, ry, n, rot) {
    n = n || 28; rot = rot || 0; const c = Math.cos(rot), s = Math.sin(rot), out = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([cx + x * c - y * s, cy + x * s + y * c]); }
    return out;
  }
  let SEED = 1;
  function wash(ctx, pts, col, alpha, o) {
    o = o || {};
    const layers = o.layers || 3, amp = o.amp === undefined ? 3 : o.amp, freq = o.freq || 0.045, seed = o.seed || (SEED += 1.37);
    let last = pts;
    for (let L = 0; L < layers; L++) {
      const p = amp > 0 ? roughen(pts, amp * (0.55 + L * 0.45), freq, seed + L * 3.1, true, o.step) : pts;
      ctx.fillStyle = rgba(col, alpha * (L === 0 ? 0.62 : 0.3));
      path(ctx, p); ctx.fill(); last = p;
    }
    if (o.edge !== 0) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = o.edgeW || 1.4;
      ctx.strokeStyle = rgba(shade(col, o.edgeK || 0.72), alpha * (o.edge || 0.3));
      path(ctx, last); ctx.stroke();
    }
    return last;
  }
  function blob(ctx, x, y, r, col, a, sy, hard) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(hard || 0.55, rgba(col, a * 0.75)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    if (sy && sy !== 1) { ctx.save(); ctx.translate(x, y); ctx.scale(1, sy); ctx.translate(-x, -y); ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore(); }
    else ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function dab(ctx, x, y, rx, ry, col, a, rot, rough) {
    const p = roughen(ell(x, y, rx, ry, 10, rot || 0), Math.max(rx, ry) * (rough || 0.35), 0.18, x * 0.13 + y * 0.07, true, Math.max(1.5, rx / 3));
    ctx.fillStyle = rgba(col, a); path(ctx, p); ctx.fill();
    return p;
  }
  function line(ctx, pts, w, col, a, cap) {
    ctx.lineCap = cap || 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w; ctx.strokeStyle = rgba(col, a);
    path(ctx, pts, false); ctx.stroke();
  }
  function blade(ctx, x, y, h, lean, w, col, a) {
    const tx = x + lean, ty = y - h;
    const cx = x + lean * 0.3, cy = y - h * 0.6;
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(cx - w * 0.5, cy, tx, ty); ctx.quadraticCurveTo(cx + w * 0.5, cy, x + w, y); ctx.closePath(); ctx.fill();
  }
  function clipPoly(ctx, pts) { path(ctx, pts); ctx.clip(); }
  N8.PAINT = { path, roughen, ell, wash, blob, dab, line, blade, resample };

  const C = (h) => hex(h);
  const RND = N8.rng(8);
  const r = (a, b) => a + (b - a) * RND();

  // ---------- sky (wrapping, 2W wide): noise-based watercolour clouds ----------
  // periodic value noise (x wraps with period px lattice units)
  function hash2(a, b) { let h = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b + 0x9e3779b9, 0x165667b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  N8.hash2 = hash2;
  function pnoise(x, y, px) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(x0, yi), b = hash2(x1, yi), c = hash2(x0, yi + 1), d = hash2(x1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function pfbm(x, y, px, oct) { let s = 0, a = 0.5, n = 0, f = 1; for (let i = 0; i < oct; i++) { s += a * pnoise(x * f, y * f, px * f); n += a; a *= 0.5; f *= 2; } return s / n; }
  N8.PAINT.pfbm = pfbm;
  function paintSky(cv) {
    const SW = W * 2, SH = 340;
    const w = cv.width, h = cv.height;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(w, h), d = img.data;
    // cloud bodies [x, y, rx, ry, amount, greyness]
    const B = [
      [190, 55, 330, 80, 1.0, 0.65], [560, 35, 230, 55, 0.9, 0.5], [610, 150, 200, 70, 1.1, 0.05], [810, 160, 190, 85, 1.2, 0.0],
      [1010, 195, 150, 55, 0.95, 0.08], [1240, 40, 160, 45, 0.7, 0.45], [1290, 165, 170, 60, 1.0, 0.08], [140, 195, 170, 45, 0.85, 0.15],
      [720, 255, 950, 26, 0.6, 0.0], [380, 125, 140, 50, 0.85, 0.3], [1400, 95, 110, 45, 0.8, 0.1], [930, 45, 150, 38, 0.75, 0.35], [1110, 85, 120, 40, 0.7, 0.2],
      [1650, 70, 300, 70, 1.0, 0.55], [1780, 180, 200, 70, 1.05, 0.05], [2050, 140, 220, 80, 1.05, 0.1], [2300, 50, 260, 60, 0.95, 0.55],
      [2450, 190, 200, 60, 1.0, 0.05], [2700, 90, 220, 70, 0.95, 0.3], [2160, 255, 950, 26, 0.6, 0.0], [1500, 200, 160, 50, 0.9, 0.1],
    ];
    const PX0 = 22; // lattice period across 2W
    const sky0 = C('#7fa4d2'), sky1 = C('#a3bed9'), sky2 = C('#e9e5da'), sky3 = C('#f1eadb');
    const lit = C('#fffdf7'), shad = C('#bcc0cb'), dark = C('#98a0b2'), warm = C('#f7eedb');
    function body(x, y) {
      let s = 0, gr = 0, tot = 0;
      for (const b of B) {
        let dx = x - b[0]; dx = ((dx % SW) + SW * 1.5) % SW - SW / 2;
        const nx = dx / b[2], ny = (y - b[1]) / b[3];
        const q = Math.exp(-(nx * nx + ny * ny) * 1.3) * b[4];
        s += q; gr += q * b[5]; tot += q;
      }
      return [s, tot > 0 ? gr / tot : 0];
    }
    const dens = (x, y) => {
      const bb = body(x, y);
      const n = pfbm(x / SW * PX0, y / SW * PX0 * 1.9, PX0, 4);
      return [bb[0] * (0.25 + 1.3 * n) - 0.42, bb[1], n];
    };
    for (let j = 0; j < h; j++) {
      const y = (j + 0.5) / h * SH;
      const ty = y / SH;
      const base = ty < 0.4 ? N8.cmix(sky0, sky1, ty / 0.4) : ty < 0.78 ? N8.cmix(sky1, sky2, (ty - 0.4) / 0.38) : N8.cmix(sky2, sky3, (ty - 0.78) / 0.22);
      for (let i = 0; i < w; i++) {
        const x = (i + 0.5) / w * SW;
        const D0 = dens(x, y), D1 = dens(x + 3, y - 9);
        const dv = D0[0];
        let a = N8.smooth(0.0, 0.16, dv);
        const l = clamp(0.74 + (dv - D1[0]) * 3.0, 0, 1);
        const grey = D0[1];
        let cc = N8.cmix(N8.cmix(shad, dark, grey), N8.cmix(lit, N8.cmix(lit, shad, 0.35), grey), l);
        cc = N8.cmix(cc, warm, clamp((y - 200) / 120, 0, 1) * 0.5);
        // pigment edge (watercolour hard edge)
        const edge = Math.exp(-Math.pow((dv - 0.02) / 0.025, 2)) * 0.025;
        let col = N8.cmix(base, cc, a);
        col = N8.shade(col, 1 - edge);
        // dry granular blooms in blue
        const gN = D0[2];
        col = N8.cmix(col, N8.shade(col, 0.93), (1 - a) * clamp((gN - 0.55) * 2, 0, 1) * 0.5);
        const o = (j * w + i) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // a few loose brush wisps on top
    ctx.setTransform(w / SW, 0, 0, h / SH, 0, 0);
    const rr = N8.rng(77); const q = (a, b) => a + (b - a) * rr();
    for (let i = 0; i < 90; i++) {
      const x = q(0, SW), y = q(10, 230), L = q(30, 110);
      const c = y < 120 ? C('#8c94a6') : C('#f7f3ea');
      for (const xx of [x, x - SW]) line(ctx, [[xx, y], [xx + L * 0.5, y + q(-3, 3)], [xx + L, y + q(-4, 4)]], q(2, 5), c, q(0.05, 0.1));
    }
  }

  // ---------- land ----------
  function paintHills(ctx) {
    // far blue hills
    wash(ctx, [[-20, 205], [120, 200], [300, 206], [520, 216], [700, 222], [880, 212], [1040, 199], [1200, 189], [1330, 186], [1460, 194], [1460, 320], [-20, 320]], C('#a8b1ad'), 0.85, { amp: 2, layers: 3, edge: 0.15 });
    // left big hill
    const leftHill = [[-20, 166], [60, 170], [150, 182], [250, 176], [370, 184], [460, 202], [560, 217], [660, 228], [780, 234], [880, 246], [880, 320], [-20, 320]];
    wash(ctx, leftHill, C('#b2b06f'), 0.92, { amp: 2.5, edge: 0.2 });
    // right hills
    const rightHill = [[640, 248], [760, 238], [880, 226], [990, 214], [1100, 204], [1220, 196], [1330, 193], [1460, 199], [1460, 320], [640, 320]];
    wash(ctx, rightHill, C('#a5aa6e'), 0.9, { amp: 2.5, edge: 0.2 });
    // patchwork fields
    const rr = N8.rng(31); const q = (a, b) => a + (b - a) * rr();
    ctx.save(); path(ctx, leftHill); ctx.clip();
    for (let i = 0; i < 26; i++) {
      const x = q(-20, 860), y = q(185, 290), w = q(40, 120), h = q(8, 22), sk = q(-0.3, 0.1);
      const col = N8.pick([C('#c6c385'), C('#9ea35f'), C('#b9b977'), C('#8d9a57'), C('#c9bf7c')]);
      wash(ctx, [[x, y], [x + w, y + w * sk], [x + w + 8, y + w * sk + h], [x + 6, y + h]], col, 0.55, { amp: 2, layers: 2, edge: 0.25 });
    }
    // hedgerows
    for (let i = 0; i < 18; i++) {
      const x = q(-20, 840), y = q(190, 292), L = q(60, 200), s = q(-0.15, 0.12);
      for (let k = 0; k < L / 7; k++) { const t = q(0, 1); dab(ctx, x + L * t, y + L * s * t + q(-1.5, 1.5), q(2.5, 6), q(1.6, 3.5), N8.pick([C('#5b6c3c'), C('#6d7d45'), C('#4f6035')]), q(0.25, 0.5)); }
    }
    ctx.restore();
    ctx.save(); path(ctx, rightHill); ctx.clip();
    for (let i = 0; i < 28; i++) {
      const x = q(640, 1460), y = q(205, 300), w = q(40, 130), h = q(7, 18), sk = q(-0.12, 0.08);
      const col = N8.pick([C('#c3c788'), C('#9aa564'), C('#b5bb7a'), C('#88975a'), C('#cdc88c')]);
      wash(ctx, [[x, y], [x + w, y + w * sk], [x + w + 6, y + w * sk + h], [x + 4, y + h]], col, 0.55, { amp: 2, layers: 2, edge: 0.25 });
    }
    for (let i = 0; i < 16; i++) {
      const x = q(640, 1440), y = q(208, 296), L = q(60, 200), s = q(-0.1, 0.06);
      for (let k = 0; k < L / 7; k++) { const t = q(0, 1); dab(ctx, x + L * t, y + L * s * t + q(-1.2, 1.2), q(2.5, 5.5), q(1.4, 3), N8.pick([C('#5d6e3f'), C('#728248'), C('#526338')]), q(0.25, 0.45)); }
    }
    ctx.restore();
    // hill top light / valley shade
    for (let i = 0; i < 40; i++) blob(ctx, q(-20, 1460), q(255, 300), q(30, 70), C('#7f8c52'), 0.18, 0.4);
  }

  function tree(ctx, x, base, h, w, o) {
    o = o || {};
    const rr = N8.rng((x * 13 + base * 7 + h) | 0); const q = (a, b) => a + (b - a) * rr();
    const trunkC = C(o.trunk || '#584a3b');
    const pal = (o.pal || ['#c9c46e', '#aab35c', '#8a9a4b', '#6c7e3e', '#4e5f31']).map(C);
    const cy = base - h * 0.6, crx = w * 0.5, cry = h * 0.4;
    // trunk (tapered) & main limbs
    const tw = Math.max(2, w * 0.055);
    wash(ctx, [[x - tw, base + 1], [x + tw, base + 1], [x + tw * 0.4, cy], [x - tw * 0.4, cy]], trunkC, 0.9, { amp: 0.6, layers: 2, edge: 0.4 });
    for (let i = 0; i < 7; i++) {
      const sy = base - h * q(0.25, 0.6), dir = i % 2 ? 1 : -1, L = q(0.25, 0.5);
      line(ctx, [[x, sy], [x + dir * crx * L * 0.5, sy - cry * L * 0.6], [x + dir * crx * L, sy - cry * L * 1.3]], Math.max(0.8, tw * 0.45), trunkC, 0.75);
    }
    // foliage clusters
    const n = o.clusters || 9, cl = [];
    for (let c = 0; c < n; c++) {
      const a = q(0, Math.PI * 2), dd = Math.sqrt(q(0, 1)) * 0.78;
      cl.push([x + Math.cos(a) * crx * dd, cy + Math.sin(a) * cry * dd - cry * 0.1, Math.min(crx, cry) * q(0.38, 0.6)]);
    }
    cl.sort((p, q2) => p[1] - q2[1]);
    for (const c of cl) wash(ctx, ell(c[0], c[1], c[2] * 1.1, c[2] * 0.85, 14), pal[2], 0.8, { amp: c[2] * 0.22, freq: 0.12, layers: 2, edge: 0.32, edgeK: 0.55 });
    for (const c of cl) {
      for (let k = 0; k < 9; k++) dab(ctx, c[0] + c[2] * q(0, 0.7), c[1] + c[2] * q(0.05, 0.6), c[2] * q(0.18, 0.4), c[2] * q(0.14, 0.3), pal[q(0, 1) < 0.5 ? 3 : 4], q(0.45, 0.75), q(0, 3), 0.45);
      for (let k = 0; k < 6; k++) dab(ctx, c[0] - c[2] * q(0, 0.7), c[1] - c[2] * q(0.05, 0.6), c[2] * q(0.15, 0.35), c[2] * q(0.12, 0.28), pal[q(0, 1) < 0.5 ? 0 : 1], q(0.3, 0.6), q(0, 3), 0.45);
    }
    // limb hints through gaps
    for (let i = 0; i < 4; i++) { const sy = cy + cry * q(-0.2, 0.5); const dir = i % 2 ? 1 : -1; line(ctx, [[x, sy + cry * 0.3], [x + dir * crx * q(0.2, 0.5), sy]], Math.max(0.7, tw * 0.3), trunkC, 0.45); }
  }
  function bush(ctx, x, y, rx, ry, pal) {
    pal = pal.map(C);
    wash(ctx, ell(x, y, rx, ry, 14), pal[1], 0.6, { amp: rx * 0.2, freq: 0.12, layers: 2, edge: 0.25 });
    for (let k = 0; k < 8; k++) dab(ctx, x + rx * (RND() * 0.9 - 0.2), y + ry * RND() * 0.6, rx * 0.25, ry * 0.25, pal[2], 0.45);
    for (let k = 0; k < 6; k++) dab(ctx, x - rx * RND() * 0.6, y - ry * RND() * 0.6, rx * 0.22, ry * 0.22, pal[0], 0.5);
  }

  // simple cottage facing viewer
  function cottage(ctx, x, base, s, o) {
    o = o || {};
    const w = 72 * s, wh = 22 * s, rh = 20 * s;
    const wall = C(o.wall || '#d6cdb6'), roof = C(o.roof || '#757a85');
    const L = x - w / 2, Rt = x + w / 2, top = base - wh;
    // side gable (left)
    if (o.side !== false) wash(ctx, [[L - 10 * s, base - 1], [L, base], [L, top], [L - 5 * s, top - rh * 0.7], [L - 10 * s, top + 2 * s]], shade(wall, 0.82), 0.95, { amp: 0.6, layers: 2, edge: 0.4 });
    wash(ctx, [[L, base], [Rt, base], [Rt, top], [L, top]], wall, 0.95, { amp: 0.6, layers: 2, edge: 0.45, edgeK: 0.6 });
    // stone mottling
    for (let i = 0; i < 12 * s * s + 3; i++) dab(ctx, L + (Rt - L) * RND(), top + wh * RND(), 2.2 * s, 1.4 * s, shade(wall, 0.85), 0.25);
    // roof
    wash(ctx, [[L - 4 * s, top + 1], [Rt + 4 * s, top + 1], [Rt - 6 * s, top - rh], [L - 2 * s, top - rh]], roof, 0.95, { amp: 0.6, layers: 2, edge: 0.5, edgeK: 0.6 });
    for (let i = 0; i < 5; i++) line(ctx, [[L + (Rt - L) * RND(), top - rh * 0.9], [L + (Rt - L) * RND(), top - 2]], 0.8 * s + 0.3, shade(roof, 1.25), 0.25);
    // chimneys
    const chim = (cxp) => { wash(ctx, [[cxp - 3.5 * s, top - rh + 1], [cxp + 3.5 * s, top - rh + 1], [cxp + 3.5 * s, top - rh - 9 * s], [cxp - 3.5 * s, top - rh - 9 * s]], C('#8f8069'), 0.95, { amp: 0.3, layers: 1, edge: 0.5 }); };
    chim(L + 6 * s); if (o.chim2 !== false) chim(Rt - 9 * s);
    // windows & door
    const winC = C('#4b4c52');
    const wins = o.windows || [0.2, 0.42, 0.8];
    for (const f of wins) {
      const wx = L + w * f;
      wash(ctx, [[wx - 3.2 * s, top + 6 * s], [wx + 3.2 * s, top + 6 * s], [wx + 3.2 * s, top + 13 * s], [wx - 3.2 * s, top + 13 * s]], winC, 0.85, { amp: 0.2, layers: 1, edge: 0 });
      GEO.windows.push({ x: wx, y: top + 9.5 * s, w: 6.4 * s, h: 7 * s });
    }
    const dx = L + w * (o.door || 0.6);
    wash(ctx, [[dx - 3.5 * s, base], [dx + 3.5 * s, base], [dx + 3.5 * s, base - 13 * s], [dx - 3.5 * s, base - 13 * s]], C('#5b4b3e'), 0.9, { amp: 0.2, layers: 1, edge: 0 });
    GEO.cottages.push({ x, base, s, top: top - rh });
  }

  // house on the right side of the road: gable end facing viewer, long facade receding toward VP
  function roadHouse(ctx, x, base, s, o) {
    o = o || {};
    const VP = GEO.VP;
    const gw = 70 * s, wh = 36 * s, rh = 24 * s;
    const wall = C(o.wall || '#b7a78a'), roof = C(o.roof || '#6a6e78');
    // facade towards VP (left side)
    const depth = o.depth || 0.28; // fraction toward VP
    const fx0 = x - gw / 2; // front-left corner
    const toVP = (px, py, t) => [px + (VP[0] - px) * t, py + (VP[1] - py) * t];
    const bl = [fx0, base], tl = [fx0, base - wh];
    const bl2 = toVP(bl[0], bl[1], depth), tl2 = toVP(tl[0], tl[1], depth);
    const facade = [bl, bl2, tl2, tl];
    wash(ctx, facade, shade(wall, 0.9), 0.97, { amp: 0.8, layers: 2, edge: 0.5, edgeK: 0.55 });
    // gable end (front)
    const fr = [x + gw / 2, base], ftr = [x + gw / 2, base - wh], apex = [x, base - wh - rh];
    wash(ctx, [bl, fr, ftr, apex, tl], wall, 0.97, { amp: 0.8, layers: 2, edge: 0.5, edgeK: 0.55 });
    // stone texture
    const rr = N8.rng((x * 7) | 0); const q = (a, b) => a + (b - a) * rr();
    ctx.save(); path(ctx, [bl, fr, ftr, apex, tl, tl2, bl2]); ctx.clip();
    for (let i = 0; i < 70 * s * s + 10; i++) {
      const px = q(bl2[0], fr[0]), py = q(base - wh - rh, base);
      dab(ctx, px, py, q(2, 4.5) * s, q(1.3, 2.6) * s, N8.pick([shade(wall, 0.8), shade(wall, 1.1), C('#9c8f78'), C('#c9bda3')]), q(0.25, 0.5));
    }
    ctx.restore();
    // roof plane over facade
    const apex2 = toVP(apex[0], apex[1], depth);
    const eaveL = [tl[0] - 4 * s, tl[1] + 2 * s], eaveL2 = toVP(eaveL[0], eaveL[1], depth);
    wash(ctx, [eaveL, eaveL2, apex2, apex], roof, 0.97, { amp: 0.8, layers: 2, edge: 0.55, edgeK: 0.55 });
    for (let i = 0; i < 8; i++) { const t = q(0, 1); const a = [eaveL[0] + (eaveL2[0] - eaveL[0]) * t, eaveL[1] + (eaveL2[1] - eaveL[1]) * t]; const b = [apex[0] + (apex2[0] - apex[0]) * t, apex[1] + (apex2[1] - apex[1]) * t]; line(ctx, [a, b], 0.9 * s + 0.3, shade(roof, 1.3), 0.28); }
    // gable edge
    line(ctx, [[tl[0] - 3 * s, tl[1] + 2 * s], apex, [ftr[0] + 3 * s, ftr[1] + 2 * s]], 2.2 * s, shade(roof, 0.8), 0.8);
    // chimneys on ridge
    for (const t of o.chims || [0.02, depth * 0.9]) {
      const c = toVP(apex[0], apex[1], t);
      const cw = 9 * s * (1 - t), chh = 18 * s * (1 - t);
      wash(ctx, [[c[0] - cw / 2, c[1] + 2], [c[0] + cw / 2, c[1] + 2], [c[0] + cw / 2, c[1] - chh], [c[0] - cw / 2, c[1] - chh]], C('#8b7a66'), 0.97, { amp: 0.3, layers: 1, edge: 0.6 });
      wash(ctx, [[c[0] - cw / 4, c[1] - chh], [c[0] + cw / 4, c[1] - chh], [c[0] + cw / 4, c[1] - chh - 4 * s], [c[0] - cw / 4, c[1] - chh - 4 * s]], C('#7a5f4c'), 0.9, { amp: 0.2, layers: 1, edge: 0 });
    }
    // windows on gable & facade
    const winC = C('#45464d');
    const gwin = [[x - gw * 0.22, base - wh * 0.68], [x + gw * 0.22, base - wh * 0.68], [x - gw * 0.22, base - wh * 0.3]];
    for (const p of gwin) {
      wash(ctx, [[p[0] - 5 * s, p[1] - 6 * s], [p[0] + 5 * s, p[1] - 6 * s], [p[0] + 5 * s, p[1] + 6 * s], [p[0] - 5 * s, p[1] + 6 * s]], winC, 0.85, { amp: 0.2, layers: 1, edge: 0 });
      line(ctx, [[p[0] - 6 * s, p[1] + 6.5 * s], [p[0] + 6 * s, p[1] + 6.5 * s]], 1.6 * s, C('#ddd4c0'), 0.8);
      GEO.windows.push({ x: p[0], y: p[1], w: 10 * s, h: 12 * s });
    }
    for (const t of [0.25, 0.55, 0.85]) {
      const tt = t * depth;
      const pb = toVP(fx0, base - wh * 0.62, tt);
      const k = 1 - tt * 1.6;
      wash(ctx, [[pb[0] - 3 * s * k, pb[1] - 5 * s * k], [pb[0] + 3 * s * k, pb[1] - 5 * s * k], [pb[0] + 3 * s * k, pb[1] + 5 * s * k], [pb[0] - 3 * s * k, pb[1] + 5 * s * k]], winC, 0.75, { amp: 0.2, layers: 1, edge: 0 });
    }
    // door with porch
    const dp = [x + gw * 0.18, base];
    wash(ctx, [[dp[0] - 5 * s, base], [dp[0] + 5 * s, base], [dp[0] + 5 * s, base - 17 * s], [dp[0] - 5 * s, base - 17 * s]], C('#4f4339'), 0.9, { amp: 0.2, layers: 1, edge: 0 });
  }

  function tinyHouse(ctx, x, base, s, roofC) {
    const w = 18 * s, wh = 9 * s, rh = 7 * s;
    wash(ctx, [[x - w / 2, base], [x + w / 2, base], [x + w / 2, base - wh], [x - w / 2, base - wh]], C(N8.pick(['#d9d1c0', '#cfc4ae', '#e2dbcc', '#c4b8a1'])), 0.95, { amp: 0.3, layers: 1, edge: 0.4, edgeK: 0.6 });
    wash(ctx, [[x - w / 2 - 1, base - wh], [x + w / 2 + 1, base - wh], [x + w / 2 - 2 * s, base - wh - rh], [x - w / 2 + 2 * s, base - wh - rh]], C(roofC), 0.95, { amp: 0.3, layers: 1, edge: 0.5, edgeK: 0.6 });
    for (let i = 0; i < 2; i++) { const wx = x - w * 0.25 + i * w * 0.5; ctx.fillStyle = rgba(C('#55555c'), 0.8); ctx.fillRect(wx - 1.3 * s, base - wh * 0.7, 2.6 * s, 3 * s); }
  }

  function stoneWall(ctx, topPts, botPts, seed) {
    const poly = topPts.concat(botPts.slice().reverse());
    wash(ctx, poly, C('#a89e8c'), 0.95, { amp: 0.8, layers: 2, edge: 0.5, edgeK: 0.55, seed });
    const rr = N8.rng(seed | 0); const q = (a, b) => a + (b - a) * rr();
    ctx.save(); path(ctx, poly); ctx.clip();
    const x0 = Math.min(topPts[0][0], botPts[0][0]), x1 = Math.max(topPts[topPts.length - 1][0], botPts[botPts.length - 1][0]);
    for (let x = x0; x < x1; x += 3) {
      const yt = GEO.interp(topPts, x), yb = GEO.interp(botPts, x), hh = yb - yt;
      const n = Math.max(1, hh / 5);
      for (let k = 0; k < n; k++) {
        if (rr() < 0.55) dab(ctx, x + q(-2, 2), yt + hh * q(0, 1), q(2.5, 5) * Math.max(0.5, hh / 30), q(1.6, 3) * Math.max(0.5, hh / 30), N8.pick([C('#8f8676'), C('#bdb4a2'), C('#9a9283'), C('#cfc6b3'), C('#77705f')]), q(0.3, 0.6));
      }
    }
    ctx.restore();
    // capstones
    line(ctx, topPts, 2, C('#6f6a60'), 0.45);
  }

  function grassField(ctx) {
    const lc = GEO.leftCurb;
    const field = [[-20, 300]].concat(GEO.fieldWall.slice(1)).concat([[968, 304]]).concat(lc.slice().reverse());
    wash(ctx, field, C('#b7b26e'), 0.95, { amp: 2, layers: 3, edge: 0.15 });
    const rr = N8.rng(91); const q = (a, b) => a + (b - a) * rr();
    ctx.save(); path(ctx, field); ctx.clip();
    // tonal patches
    for (let i = 0; i < 60; i++) blob(ctx, q(-20, 960), q(300, 470), q(30, 80), N8.pick([C('#a3a45f'), C('#c8c07e'), C('#97a159'), C('#bdb071')]), 0.28, 0.45);
    // horizontal field strokes
    for (let i = 0; i < 260; i++) {
      const x = q(-20, 960), y = q(304, 470); const L = q(10, 40);
      line(ctx, [[x, y], [x + L, y + q(-1, 1)]], q(0.8, 2.2), N8.pick([C('#8d9a52'), C('#cfc98d'), C('#a19a58'), C('#7f8b49')]), q(0.15, 0.35));
    }
    // grass blades
    for (let i = 0; i < 1500; i++) {
      const x = q(-20, 960), y = q(306, 472);
      if (y > GEO.leftCurbY(x) + 2) continue;
      const k = (y - 300) / 170;
      blade(ctx, x, y, q(3, 10) * (0.5 + k), q(-2, 2), 0.6 + k * 0.6, N8.pick([C('#7d8c44'), C('#9fa257'), C('#c7c181'), C('#6b7a3c'), C('#b39f63')]), q(0.25, 0.55));
    }
    ctx.restore();
    // tall grass tufts with seed heads along the kerb
    const tufts = [[40, 455, 1.1], [100, 452, 1.0], [170, 450, 1.2], [230, 447, 0.9], [600, 404, 0.8], [660, 395, 0.9], [700, 388, 0.7], [760, 378, 0.7], [820, 362, 0.6], [880, 340, 0.5], [510, 420, 0.7],
      [70, 440, 0.9], [140, 437, 1.0], [205, 436, 0.8], [560, 400, 0.7], [630, 385, 0.7], [730, 372, 0.6], [790, 360, 0.55], [850, 345, 0.5], [920, 322, 0.4]];
    for (const t of tufts) {
      for (let i = 0; i < 44; i++) {
        const x = t[0] + q(-24, 24) * t[2], y = t[1] - q(0, 8);
        blade(ctx, x, y, q(16, 52) * t[2], q(-12, 12) * t[2], q(0.7, 1.4), N8.pick([C('#6e7d3a'), C('#8f9a4b'), C('#a8a35f'), C('#5f6c34'), C('#a68f5b')]), q(0.45, 0.8));
      }
      for (let i = 0; i < 2; i++) {
        const x = t[0] + q(-20, 20) * t[2], y = t[1] - 2, h = q(40, 75) * t[2], lean = q(-8, 8);
        line(ctx, [[x, y], [x + lean * 0.5, y - h * 0.6], [x + lean, y - h]], 0.9, C('#7b6a45'), 0.7);
        dab(ctx, x + lean, y - h - 3, 1.6, 4, C('#8d7448'), 0.75, 0.2);
      }
    }
  }

  function road(ctx) {
    const VP = GEO.VP;
    const roadPoly = [[VP[0], VP[1] + 4]].concat(GEO.rightCurb.slice(1)).concat([[1460, 1100], [-20, 1100]]).concat(GEO.leftCurb.slice(0, -1));
    const rr = N8.rng(57); const q = (a, b) => a + (b - a) * rr();
    // base
    ctx.save(); path(ctx, roadPoly); ctx.clip();
    const g = ctx.createLinearGradient(0, 300, 0, 1080);
    g.addColorStop(0, rgba(C('#dedcd7'))); g.addColorStop(0.12, rgba(C('#c6c1b9'))); g.addColorStop(0.3, rgba(C('#a39c93'))); g.addColorStop(0.6, rgba(C('#8e877e'))); g.addColorStop(1, rgba(C('#7f7870')));
    ctx.fillStyle = g; ctx.fillRect(-20, 290, 1500, 820);
    // mottled washes
    for (let i = 0; i < 240; i++) {
      const y = 300 + Math.pow(q(0, 1), 1.2) * 780, s = N8.pscale(y);
      blob(ctx, q(-20, 1460), y, q(20, 70) * s, N8.pick([C('#7a7670'), C('#a39e96'), C('#6c6862'), C('#b0aa9f'), C('#8b8276'), C('#77736e'), C('#5f5c58')]), 0.32, 0.4);
      if (i % 3 === 0) dab(ctx, q(-20, 1460), y, q(8, 26) * s, q(3, 8) * s, N8.pick([C('#6a6660'), C('#b5afa4'), C('#857d72')]), q(0.15, 0.3));
    }
    // receding wet streaks near VP (house reflections)
    for (let i = 0; i < 90; i++) {
      const t = Math.pow(q(0, 1), 1.6);
      const y = 312 + t * 140;
      const xl = GEO.leftCurbY(0) ? 0 : 0;
      const x = VP[0] + (q(-1, 1)) * (30 + t * 420);
      const L = 3 + t * 30;
      line(ctx, [[x, y], [x + q(-2, 2), y + L * 0.25]], q(1, 3) * (0.4 + t), N8.pick([C('#e3e4e2'), C('#5f6266'), C('#d2d4d6'), C('#7a7059')]), q(0.25, 0.5));
    }
    for (let i = 0; i < 70; i++) {
      const t = Math.pow(q(0, 1), 2);
      const y = 312 + t * 120, x = VP[0] + q(-1, 1) * (30 + t * 300);
      const L = (6 + t * 40);
      line(ctx, [[x - L / 2, y], [x + L / 2, y + q(-1, 1)]], q(1, 2.4) * (0.4 + t), N8.pick([C('#e4e6e7'), C('#c9ccce'), C('#7b7e82')]), q(0.08, 0.18));
    }
    for (let i = 0; i < 120; i++) {
      const t = Math.pow(q(0, 1), 1.4), y = 314 + t * 170, x = VP[0] + q(-1, 1) * (20 + t * 520) * 0.9;
      if (y < GEO.roadTop(x) + 2) continue;
      const L = 10 + t * 80;
      blob(ctx, x, y, L * 0.5, N8.pick([C('#eceeee'), C('#dfe3e6'), C('#f3f1ea')]), q(0.18, 0.35), 0.12);
    }
    // light sheen patches on the wet asphalt
    for (let i = 0; i < 70; i++) { const y = q(330, 1040), s = N8.pscale(y); blob(ctx, q(0, 1440), y, q(30, 90) * s, C('#bdb8b0'), 0.18, 0.35); }
    // gravel speckles
    for (let i = 0; i < 9000; i++) {
      const y = 320 + Math.pow(q(0, 1), 0.7) * 760, s = N8.pscale(y);
      const x = q(-20, 1460);
      ctx.fillStyle = rgba(N8.pick([C('#5c5852'), C('#c2bdb3'), C('#46433f'), C('#9b938a'), C('#d6d2c8'), C('#6e665c')]), q(0.3, 0.7));
      const rad = q(0.8, 2.6) * s;
      ctx.beginPath(); ctx.ellipse(x, y, rad * q(0.8, 1.6), rad * q(0.5, 0.9), q(0, 3), 0, 6.283); ctx.fill();
    }
    for (let i = 0; i < 220; i++) { const y = 400 + Math.pow(q(0, 1), 0.7) * 660, s = N8.pscale(y); dab(ctx, q(-20, 1460), y, q(6, 22) * s, q(2, 7) * s, N8.pick([C('#5d5852'), C('#6b645b'), C('#b9b3a8')]), q(0.12, 0.28)); }
    // cracks
    for (let i = 0; i < 14; i++) {
      let x = q(100, 1340), y = q(520, 1040); const pts = [[x, y]];
      for (let k = 0; k < 8; k++) { x += q(-14, 14); y += q(-4, 6); pts.push([x, y]); }
      line(ctx, pts, q(0.6, 1.4), C('#55565a'), 0.35);
    }
    // gutter wet shadow along kerbs
    for (let x = -20; x < 968; x += 8) blob(ctx, x, GEO.leftCurbY(x) + 6 * N8.pscale(GEO.leftCurbY(x)), 14 * N8.pscale(GEO.leftCurbY(x)) + 4, C('#5e6064'), 0.25, 0.4);
    for (let x = 968; x < 1460; x += 8) blob(ctx, x, GEO.rightCurbY(x) + 5, 10 * N8.pscale(GEO.rightCurbY(x)) + 3, C('#5e6064'), 0.25, 0.4);
    ctx.restore();
  }

  function kerbs(ctx) {
    // left kerb stones
    const lc = GEO.leftCurb;
    const top = [], bot = [];
    for (let x = -20; x <= 968; x += 6) { const y = GEO.leftCurbY(x), s = N8.pscale(y); top.push([x, y - 3 * s]); bot.push([x, y + 9 * s]); }
    wash(ctx, top.concat(bot.slice().reverse()), C('#b0aea8'), 0.95, { amp: 0.8, layers: 2, edge: 0.6, edgeK: 0.55 });
    for (let x = -20; x <= 968; x += 6) { const y = GEO.leftCurbY(x), s = N8.pscale(y); blob(ctx, x, y + 6 * s, 5 * s + 1, C('#86847f'), 0.3, 0.5); }
    for (let x = -20; x < 968;) { const y = GEO.leftCurbY(x), s = N8.pscale(y); line(ctx, [[x, y - 3 * s], [x - 1, y + 9 * s]], 1, C('#6f6d68'), 0.5); x += 44 * s + 6; }
    // right kerb + sidewalk
    const sw = [], sk = [];
    for (let x = 968; x <= 1460; x += 6) { sw.push([x, GEO.wallBaseY(x)]); sk.push([x, GEO.rightCurbY(x)]); }
    wash(ctx, sw.concat(sk.slice().reverse()), C('#b6b5b0'), 0.96, { amp: 0.6, layers: 2, edge: 0.3 });
    const rr = N8.rng(12); const q = (a, b) => a + (b - a) * rr();
    ctx.save(); path(ctx, sw.concat(sk.slice().reverse())); ctx.clip();
    for (let i = 0; i < 90; i++) blob(ctx, q(968, 1460), q(300, 450), q(8, 26), N8.pick([C('#9c9b96'), C('#cfcdc6'), C('#8e8a80')]), 0.25, 0.5);
    for (let x = 990; x < 1460;) { const s = N8.pscale(GEO.rightCurbY(x)); line(ctx, [[x, GEO.wallBaseY(x)], [x + 8 * s, GEO.rightCurbY(x)]], 0.8, C('#8d8b85'), 0.18); x += 46 * s + 4; }
    // moss strip near wall
    for (let x = 980; x < 1460; x += 5) dab(ctx, x, GEO.wallBaseY(x) + q(0, 4), q(2, 6), q(1.5, 3), N8.pick([C('#8b9a4c'), C('#a7ab5d'), C('#6f7d3c')]), 0.5);
    ctx.restore();
    const kt = [], kb = [];
    for (let x = 968; x <= 1460; x += 6) { const y = GEO.rightCurbY(x), s = N8.pscale(y); kt.push([x, y - 2 * s]); kb.push([x, y + 6 * s]); }
    wash(ctx, kt.concat(kb.slice().reverse()), C('#a9a7a1'), 0.95, { amp: 0.5, layers: 2, edge: 0.6, edgeK: 0.55 });
  }

  function foreground(ctx) {
    const rr = N8.rng(404); const q = (a, b) => a + (b - a) * rr();
    // muddy soil & moss in corners
    for (let i = 0; i < 160; i++) { const a = q(-1.5, 1.5), r = Math.pow(q(0, 1), 0.7); dab(ctx, 10 + Math.cos(a) * r * 200, 965 + Math.sin(a) * r * 290, q(10, 26) * (1.2 - r), q(6, 14) * (1.2 - r), N8.pick([C('#5d5a45'), C('#6e6a50'), C('#4f5534'), C('#7a6f55')]), q(0.25, 0.5)); }
    for (let i = 0; i < 200; i++) { const a = q(Math.PI * 0.5, Math.PI * 1.5), r = Math.pow(q(0, 1), 0.7); dab(ctx, 1450 + Math.cos(a) * r * 290, 905 + Math.sin(a) * r * 290, q(10, 26) * (1.2 - r), q(6, 14) * (1.2 - r), N8.pick([C('#5f6040'), C('#6e6a50'), C('#55603a'), C('#7a6f55')]), q(0.25, 0.5)); }
    for (let i = 0; i < 50; i++) { const a = q(-1.4, 1.4); blob(ctx, 10 + Math.cos(a) * q(20, 190), 965 + Math.sin(a) * q(20, 280), q(20, 50), N8.pick([C('#5f6b34'), C('#7c7a52'), C('#56503f')]), 0.3, 0.6); }
    for (let i = 0; i < 70; i++) { const a = q(Math.PI * 0.55, Math.PI * 1.45); blob(ctx, 1450 + Math.cos(a) * q(20, 280), 905 + Math.sin(a) * q(20, 280), q(20, 50), N8.pick([C('#66733a'), C('#7c7a52'), C('#56503f'), C('#8c8a4c')]), 0.3, 0.6); }
    for (let i = 0; i < 70; i++) { const a = q(-1.4, 1.4); dab(ctx, 10 + Math.cos(a) * q(60, 200), 965 + Math.sin(a) * q(40, 290), q(6, 18), q(4, 9), N8.pick([C('#7e8c3b'), C('#97a04c'), C('#6c6a4f'), C('#5c6a32')]), q(0.3, 0.6)); }
    for (let i = 0; i < 90; i++) { const a = q(Math.PI * 0.55, Math.PI * 1.45); dab(ctx, 1450 + Math.cos(a) * q(60, 300), 905 + Math.sin(a) * q(40, 300), q(6, 18), q(4, 9), N8.pick([C('#7e8c3b'), C('#a3a653'), C('#6c6a4f'), C('#5c6a32'), C('#b79c58')]), q(0.3, 0.6)); }
    // grass tufts
    const tufts = [[70, 800, 1.2], [140, 870, 1.0], [40, 960, 1.3], [180, 1000, 1.4], [110, 1040, 1.0], [260, 1050, 0.9],
      [1330, 700, 1.0], [1260, 760, 1.1], [1390, 780, 1.3], [1200, 880, 1.2], [1330, 900, 1.4], [1150, 1000, 1.1], [1280, 1020, 1.3], [1050, 1050, 0.8], [1380, 1000, 1.0]];
    for (const t of tufts) {
      for (let i = 0; i < 34; i++) {
        const x = t[0] + q(-30, 30) * t[2], y = t[1] + q(-6, 6);
        blade(ctx, x, y, q(20, 80) * t[2], q(-22, 22) * t[2], q(0.9, 2.2) * t[2], N8.pick([C('#6b7c35'), C('#8d9945'), C('#a8a557'), C('#55642c'), C('#b59a57'), C('#9c8650')]), q(0.5, 0.85));
      }
      for (let i = 0; i < 6; i++) dab(ctx, t[0] + q(-30, 30), t[1] + q(0, 8), q(8, 18), q(3, 6), C('#5d6a2e'), 0.45);
    }
    // leaves stuck to the ground
    for (let i = 0; i < 110; i++) {
      const y = q(450, 1050), x = q(30, 1410);
      if (GEO.isRoad(x, y) && rr() < 0.35) continue;
      const s = N8.pscale(y) * q(0.8, 1.3);
      leafShape(ctx, x, y, 17 * s, q(0, 6.28), N8.pick(['#b98a3d', '#9b6a33', '#c99f45', '#8a5f2e']), 0.85);
    }
    // gravel at bottom edge
    for (let i = 0; i < 600; i++) { const x = q(20, 1420), y = q(1030, 1070); ctx.fillStyle = rgba(N8.pick([C('#5b5a58'), C('#8c8880'), C('#3f3e3c')]), q(0.3, 0.7)); ctx.fillRect(x, y, q(1, 3), q(1, 2.5)); }
  }

  function leafShape(ctx, x, y, s, rot, col, a) {
    const c = C(col);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); ctx.rotate(rot);
    ctx.fillStyle = rgba(c, a);
    ctx.beginPath(); ctx.moveTo(-s, 0);
    for (let i = 0; i <= 8; i++) { const t = i / 8; const px = -s + 2 * s * t; const w = Math.sin(t * Math.PI) * s * 0.5 * (1 + (i % 2) * 0.25); ctx.lineTo(px, -w); }
    for (let i = 8; i >= 0; i--) { const t = i / 8; const px = -s + 2 * s * t; const w = Math.sin(t * Math.PI) * s * 0.5 * (1 + ((i + 1) % 2) * 0.25); ctx.lineTo(px, w); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(shade(c, 0.6), a * 0.7); ctx.lineWidth = Math.max(0.6, s * 0.08);
    ctx.beginPath(); ctx.moveTo(-s * 1.15, 0); ctx.lineTo(s * 0.9, 0); ctx.stroke();
    ctx.restore();
  }
  N8.PAINT.leafShape = leafShape;

  function paintLand(cv, sc) {
    const ctx = cv.getContext('2d');
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, W, H);
    GEO.windows.length = 0; GEO.cottages.length = 0;
    paintHills(ctx);
    // distant tree line & hedges at the valley floor
    const rr = N8.rng(5); const q = (a, b) => a + (b - a) * rr();
    for (let i = 0; i < 160; i++) { const x = q(-20, 1460), y = q(262, 300); dab(ctx, x, y, q(4, 11), q(3, 8), N8.pick([C('#5d6d3c'), C('#738449'), C('#4d5c33'), C('#8a9553')]), q(0.4, 0.75)); }
    // far village near the vanishing point
    const roofs = ['#7c7f88', '#8a6a5c', '#6f737d', '#9b7564', '#80848d'];
    for (let i = 0; i < 34; i++) { const t = i / 34; const x = 660 + t * 300 + q(-6, 6); const s = 0.55 + (1 - t) * 0.35 + q(-0.1, 0.1); tinyHouse(ctx, x, 298 - q(0, 8) * (1 - t), s * 0.8, N8.pick(roofs)); }
    tree(ctx, 765, 300, 46, 46, { clusters: 6 });
    tree(ctx, 900, 300, 40, 36, { clusters: 5, pal: ['#c4a95a', '#a79446', '#8a8040', '#68663a', '#d1b86a'] });
    // left cottages and trees
    tree(ctx, 72, 300, 108, 104, { clusters: 9 });
    cottage(ctx, 146, 296, 1.0, { roof: '#737985' });
    cottage(ctx, 244, 297, 0.92, { roof: '#7e828c', wall: '#d2c8b2' });
    tree(ctx, 330, 300, 60, 56, { clusters: 6, pal: ['#a7b05a', '#87974a', '#6c7f3d', '#4f6131', '#b9bd6c'] });
    tree(ctx, 405, 302, 168, 140, { clusters: 12 });
    cottage(ctx, 518, 299, 0.95, { roof: '#6f747f', wall: '#d8cfba' });
    tree(ctx, 628, 302, 96, 92, { clusters: 8 });
    cottage(ctx, 702, 300, 0.55, { roof: '#7a7e88' });
    // field wall
    stoneWall(ctx, [[-20, 292], [250, 293], [520, 294], [800, 295], [962, 299]], [[-20, 310], [250, 309], [520, 307], [800, 305], [962, 303]], 33);
    // right side: receding row of houses, trees, big stone house
    for (let i = 0; i < 12; i++) { const t = i / 12; const x = 974 + t * 100; const s = 0.22 + t * 0.36; roadHouse(ctx, x, 301 + t * 3, s, { depth: 0.55, wall: N8.pick(['#cbbfa8', '#b9ab90', '#d8cfbd', '#c4b59a']), roof: N8.pick(['#6d717b', '#7d7f86', '#81675a', '#73767e']), chims: [0.05] }); }
    tree(ctx, 1100, 304, 82, 70, { clusters: 7, pal: ['#d4bf6f', '#c0aa58', '#a39446', '#857f3e', '#5f6233'] });
    tree(ctx, 1388, 300, 230, 160, { clusters: 14, pal: ['#d2c56c', '#bdb35b', '#9ea04c', '#7a843d', '#556033'] });
    tree(ctx, 1222, 300, 150, 120, { clusters: 12, pal: ['#d9c56f', '#c6b55d', '#a79a47', '#857f3e', '#5f6534'] });
    roadHouse(ctx, 1150, 304, 0.82, { depth: 0.36, wall: '#c2b497' });
    roadHouse(ctx, 1315, 305, 1.85, { depth: 0.24, wall: '#b3a385', roof: '#62666f' });
    // bushes along the right wall
    for (let i = 0; i < 26; i++) { const x = q(990, 1440), yb = GEO.wallBaseY(x), s = N8.pscale(yb); bush(ctx, x, 296 + (x - 985) * 0.035 - q(0, 10) * s, q(10, 22) * s + 4, q(7, 14) * s + 3, N8.pick([['#d0c46a', '#a9a94f', '#7a8a40'], ['#b9bd5f', '#8f9d49', '#5f6e35'], ['#c9b45e', '#a2913f', '#6f6a35']])); }
    // right stone walls (taller toward the viewer)
    const wt = [], wb = [];
    for (let x = 985; x <= 1460; x += 8) { const yb = GEO.wallBaseY(x); wb.push([x, yb]); wt.push([x, 296 + (x - 985) * 0.035 + Math.sin(x * 0.07) * 1.2]); }
    stoneWall(ctx, wt, wb, 71);
    // gate gap & pillars
    for (const px of [1180, 1232, 1360]) { const yb = GEO.wallBaseY(px), s = N8.pscale(yb), yt = 296 + (px - 985) * 0.035; wash(ctx, [[px - 7 * s, yb], [px + 7 * s, yb], [px + 7 * s, yt - 8 * s], [px - 7 * s, yt - 8 * s]], C('#9f9583'), 0.95, { amp: 0.4, layers: 1, edge: 0.6 }); }
    grassField(ctx);
    road(ctx);
    kerbs(ctx);
    foreground(ctx);
    // opaque underlayer so the sky never bleeds through the land washes
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    const under = [[-20, 210], [120, 205], [300, 211], [520, 221], [700, 227], [880, 217], [1040, 204], [1200, 194], [1330, 191], [1460, 199], [1460, 1100], [-20, 1100]];
    const ug = ctx.createLinearGradient(0, 190, 0, 320);
    ug.addColorStop(0, rgba(C('#a3ab9c'))); ug.addColorStop(0.5, rgba(C('#9ea56f'))); ug.addColorStop(1, rgba(C('#a7a56a')));
    ctx.fillStyle = ug; path(ctx, roughen(under, 2, 0.05, 9)); ctx.fill();
    ctx.restore();
  }

  // ---------- reflection of land objects about their base line ----------
  function paintRefl(cv, land) {
    const ctx = cv.getContext('2d');
    const sc = cv.width / W;
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const ls = land.width / W;
    const step = 4;
    for (let x = 0; x < W; x += step) {
      const m = x > 968 ? GEO.wallBaseY(x) + 2 : 304;
      const L = 260;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, m, step + 0.5, L); ctx.clip();
      ctx.translate(0, 2 * m); ctx.scale(1, -1);
      ctx.drawImage(land, x * ls, (m - L) * ls, (step + 0.5) * ls, L * ls, x, m - L, step + 0.5, L);
      ctx.restore();
    }
  }

  // ---------- paper grain (tileable) ----------
  function paintPaper(cv) {
    const n = cv.width; const ctx = cv.getContext('2d');
    const img = ctx.createImageData(n, n); const d = img.data;
    function pn(x, y, p) { // periodic value noise
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const h = (a, b) => { a = ((a % p) + p) % p; b = ((b % p) + p) % p; return hash2(a + p * 7, b + p * 13); };
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), e = h(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x / n, fy = y / n;
      const fine = pn(fx * 128, fy * 128, 128) * 0.5 + pn(fx * 64, fy * 64, 64) * 0.3 + pn(fx * 256, fy * 256, 256) * 0.2;
      const low = pn(fx * 4, fy * 4, 4) * 0.5 + pn(fx * 8, fy * 8, 8) * 0.3 + pn(fx * 16, fy * 16, 16) * 0.2;
      const mid = pn(fx * 24, fy * 24, 24) * 0.6 + pn(fx * 48, fy * 48, 48) * 0.4;
      const streak = pn(fx * 6, fy * 96, 6) * 0.6 + pn(fx * 12, fy * 160, 12) * 0.4;
      const i = (y * n + x) * 4;
      d[i] = fine * 255; d[i + 1] = low * 255; d[i + 2] = mid * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  N8.paintAll = function (texScale) {
    const sc = texScale;
    const land = N8.mkCanvas(W * sc, H * sc);
    paintLand(land, sc);
    const ssc = Math.min(0.8, sc * 0.6);
    const sky = N8.mkCanvas(W * 2 * ssc, 340 * ssc);
    paintSky(sky);
    const refl = N8.mkCanvas(W * sc * 0.5, H * sc * 0.5);
    paintRefl(refl, land);
    const paper = N8.mkCanvas(512, 512);
    paintPaper(paper);
    return { land, sky, refl, paper };
  };
})();
