/* procedural sprite artwork: umbrella, frogs, ducks, robin, snail, cat, leaves, effects */
(function () {
  'use strict';
  const N8 = window.N8;
  const { hex, clamp, lerp } = N8;
  const S = (N8.SPR = {});

  // ---- graded colour cache (weather tint applied to sprites) ----
  const grade = (N8.grade = { r: 1, g: 1, b: 1, key: '' });
  let cache = {};
  N8.setGrade = function (r, g, b) {
    const k = (r * 100 | 0) + ',' + (g * 100 | 0) + ',' + (b * 100 | 0);
    if (k !== grade.key) { grade.r = r; grade.g = g; grade.b = b; grade.key = k; cache = {}; }
  };
  const HX = {};
  function K(h, a) {
    a = a === undefined ? 1 : a;
    const key = h + (a * 100 | 0);
    let v = cache[key];
    if (!v) {
      const c = HX[h] || (HX[h] = hex(h));
      v = cache[key] = 'rgba(' + (Math.min(255, c[0] * grade.r) | 0) + ',' + (Math.min(255, c[1] * grade.g) | 0) + ',' + (Math.min(255, c[2] * grade.b) | 0) + ',' + (Math.round(a * 100) / 100) + ')';
    }
    return v;
  }
  function Kmix(h1, h2, t, a) {
    const c1 = HX[h1] || (HX[h1] = hex(h1)), c2 = HX[h2] || (HX[h2] = hex(h2));
    return 'rgba(' + (Math.min(255, (c1[0] + (c2[0] - c1[0]) * t) * grade.r) | 0) + ',' + (Math.min(255, (c1[1] + (c2[1] - c1[1]) * t) * grade.g) | 0) + ',' + (Math.min(255, (c1[2] + (c2[2] - c1[2]) * t) * grade.b) | 0) + ',' + (a === undefined ? 1 : a) + ')';
  }
  N8.K = K; N8.Kmix = Kmix;
  function ellipse(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); }
  S.ellipse = ellipse;

  // ===================== UMBRELLA =====================
  const UMB_COLS = ['#d8392f', '#ec8a2c', '#f1c93a', '#3f9a52', '#2f7fc0', '#26448f', '#4da0d8', '#4f9b3f', '#f0c53a', '#ec7f2a', '#d23a34', '#7b3f98', '#3a5fb0', '#3f9a8f', '#e79a86', '#c9374a'];
  S.UMB_COLS = UMB_COLS;
  S.umbRim = function (U, th) {
    const c = Math.cos(U.rot), s = Math.sin(U.rot), x = Math.cos(th) * U.rx, y = Math.sin(th) * U.ry;
    return [U.cx + x * c - y * s, U.cy + x * s + y * c];
  };
  // U: {cx,cy,rx,ry,rot,tip,handle,spin,fill[],front[],rock,wet}
  S.umbrella = function (ctx, U, simple) {
    const n = 16, T = U.tip;
    ctx.save();
    if (U.rock) { ctx.translate(U.handle[0] + 60, U.baseY); ctx.rotate(U.rock); ctx.translate(-U.handle[0] - 60, -U.baseY); }
    // handle + shaft
    const H = U.handle;
    ctx.lineCap = 'round';
    ctx.strokeStyle = K('#4a2c18', 0.95); ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(U.cx - 60, U.cy + 48); ctx.lineTo(H[0] + 14, H[1] - 6); ctx.stroke();
    ctx.strokeStyle = K('#6e4226'); ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(H[0] + 14, H[1] - 6); ctx.quadraticCurveTo(H[0] - 2, H[1] + 4, H[0] - 6, H[1] - 6); ctx.quadraticCurveTo(H[0] - 10, H[1] - 18, H[0] + 2, H[1] - 20); ctx.stroke();
    ctx.strokeStyle = K('#b07a4c', 0.7); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(H[0] + 10, H[1] - 9); ctx.quadraticCurveTo(H[0], H[1] - 2, H[0] - 4, H[1] - 9); ctx.stroke();
    // panels
    const pts = [];
    for (let k = 0; k <= n; k++) pts.push(S.umbRim(U, U.spin + (k / n) * Math.PI * 2));
    const L = [0.55, -0.83];
    for (let k = 0; k < n; k++) {
      const a = pts[k], b = pts[k + 1];
      const thm = U.spin + ((k + 0.5) / n) * Math.PI * 2;
      const m = S.umbRim(U, thm);
      const mi = [U.cx + (m[0] - U.cx) * 0.9, U.cy + (m[1] - U.cy) * 0.9];
      const ci = (k + (U.colShift || 0)) % n;
      const base = UMB_COLS[ci];
      const fill = U.fill ? U.fill[ci] : 1;
      const pale = '#efe6d6';
      // shading by facing
      const dx = m[0] - T[0], dy = m[1] - T[1], dl = Math.hypot(dx, dy) || 1;
      const lam = clamp(0.5 + 0.5 * ((dx * L[0] + dy * L[1]) / dl), 0, 1);
      const bA = bulge(T, a, U), bB = bulge(T, b, U);
      ctx.beginPath(); ctx.moveTo(T[0], T[1]);
      ctx.quadraticCurveTo(bA[0], bA[1], a[0], a[1]);
      ctx.quadraticCurveTo(mi[0], mi[1], b[0], b[1]);
      ctx.quadraticCurveTo(bB[0], bB[1], T[0], T[1]);
      ctx.closePath();
      const g = ctx.createLinearGradient(T[0], T[1], m[0], m[1]);
      const f0 = clamp(fill, 0, 1);
      g.addColorStop(0, Kmix(Kh(base, '#fffaf0', 0.18 + 0.3 * lam), pale, (1 - f0) * 0.72, 0.97));
      g.addColorStop(0.4, Kmix(Kh(base, '#fffaf0', 0.12 * lam), pale, (1 - f0) * 0.7, 0.97));
      g.addColorStop(0.8, Kmix(Kh(base, '#1d1830', 0.22 - 0.2 * lam), pale, (1 - f0) * 0.62, 0.97));
      g.addColorStop(1, Kmix(Kh(base, '#1d1830', 0.42 - 0.3 * lam), pale, (1 - f0) * 0.55, 0.98));
      ctx.fillStyle = g; ctx.fill();
      // colour soaking front (watercolour bloom) while filling
      if (U.front && U.front[ci] > 0 && U.front[ci] < 1 && !simple) {
        ctx.save(); ctx.clip();
        const fr = U.front[ci], R = dl * 1.2 * fr;
        const rg = ctx.createRadialGradient(T[0], T[1], 0, T[0], T[1], Math.max(1, R));
        rg.addColorStop(0, K(base, 0.85)); rg.addColorStop(0.85, K(base, 0.8)); rg.addColorStop(0.95, Kmix(base, '#201830', 0.35, 0.9)); rg.addColorStop(1, K(base, 0));
        ctx.fillStyle = rg; ctx.fillRect(T[0] - R, T[1] - R, R * 2, R * 2);
        ctx.restore();
      }
      if (!simple) {
        // light streaks
        ctx.save(); ctx.clip();
        ctx.strokeStyle = K('#ffffff', 0.08 + 0.2 * lam); ctx.lineWidth = 5 + 6 * lam;
        { const t0 = 0.3 + (k % 3) * 0.12, ax = lerp(T[0], a[0], t0), ay = lerp(T[1], a[1], t0), bx = lerp(T[0], b[0], t0 + 0.2), by = lerp(T[1], b[1], t0 + 0.2);
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
        // watercolour pigment pooling along the lower edge of the panel
        ctx.strokeStyle = K(Kh(base, '#1d1830', 0.35), 0.25); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mi[0], mi[1], b[0], b[1]); ctx.stroke();
        ctx.restore();
      }
    }
    // ribs
    ctx.lineWidth = 1.3; ctx.strokeStyle = K('#2c2232', 0.45);
    for (let k = 0; k < n; k++) { const a = pts[k], bA = bulge(T, a, U); ctx.beginPath(); ctx.moveTo(T[0], T[1]); ctx.quadraticCurveTo(bA[0], bA[1], a[0], a[1]); ctx.stroke(); }
    // rim edge + tips
    ctx.lineWidth = 1.6; ctx.strokeStyle = K('#2c2232', 0.5);
    for (let k = 0; k < n; k++) {
      const a = pts[k], b = pts[k + 1], m = S.umbRim(U, U.spin + ((k + 0.5) / n) * Math.PI * 2), mi = [U.cx + (m[0] - U.cx) * 0.9, U.cy + (m[1] - U.cy) * 0.9];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mi[0], mi[1], b[0], b[1]); ctx.stroke();
      ctx.fillStyle = K('#2a2125', 0.75); ellipse(ctx, a[0], a[1], 2, 2); ctx.fill();
    }
    // ferrule
    const dx = T[0] - U.cx, dy = T[1] - U.cy, dl = Math.hypot(dx, dy);
    ctx.strokeStyle = K('#3a3030'); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(T[0], T[1]); ctx.lineTo(T[0] + dx / dl * 14, T[1] + dy / dl * 14); ctx.stroke();
    ctx.fillStyle = K('#5a4a40'); ellipse(ctx, T[0], T[1], 4, 4); ctx.fill();
    // rain beads
    if (U.wet > 0.02 && !simple) {
      for (let i = 0; i < 26; i++) {
        const th = U.spin + i * 2.399, r = 0.2 + ((i * 0.618) % 0.75);
        const p = S.umbRim(U, th); const x = lerp(T[0], p[0], r), y = lerp(T[1], p[1], r);
        ctx.fillStyle = K('#ffffff', 0.55 * U.wet); ellipse(ctx, x, y, 1.8, 2.3); ctx.fill();
      }
    }
    ctx.restore();
  };
  function Kh(h1, h2, t) { const a = HX[h1] || (HX[h1] = hex(h1)), b = HX[h2] || (HX[h2] = hex(h2)); const c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; return '#' + ((1 << 24) | ((c[0] | 0) << 16) | ((c[1] | 0) << 8) | (c[2] | 0)).toString(16).slice(1); }
  S.mixHex = Kh;
  function bulge(T, R, U) {
    const mx = (T[0] + R[0]) / 2, my = (T[1] + R[1]) / 2;
    let ox = R[0] - U.cx, oy = R[1] - U.cy; const l = Math.hypot(ox, oy) || 1; ox /= l; oy /= l;
    const d = Math.hypot(R[0] - T[0], R[1] - T[1]) * 0.16;
    return [mx + ox * d, my + oy * d];
  }

  // ===================== FROG =====================
  // F: {x,y,s,dir,pose,squash,leg,arms:{lx,ly,rx,ry}, eye, eyeType, lookX, lookY, smile, open, blush, puff, sac, tear, sweat, hue, hat, baton, wave}
  const FROG_PAL = [
    { body: '#8fb552', dark: '#5d7f30', spot: '#4a6a28', belly: '#ece5b4', line: '#34451c' },
    { body: '#9cbd5a', dark: '#6b8a33', spot: '#55762b', belly: '#f0e8bc', line: '#3a4a1e' },
    { body: '#7fae62', dark: '#4f7c3c', spot: '#3e6a30', belly: '#e9e7bd', line: '#2f4320' },
    { body: '#a7b64e', dark: '#738431', spot: '#5d6d27', belly: '#efe4b0', line: '#3f4419' },
    { body: '#86b37a', dark: '#567f4d', spot: '#3f6a3c', belly: '#eae6c4', line: '#2c4228' },
  ];
  S.frog = function (ctx, F) {
    const P = FROG_PAL[F.hue || 0];
    ctx.save();
    ctx.translate(F.x, F.y);
    const sc = F.s;
    ctx.scale(sc * (F.dir < 0 ? -1 : 1), sc);
    const sq = F.squash || 0; // + = squashed (wide)
    ctx.scale(1 + sq * 0.25, 1 - sq * 0.25);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const lw = 1.8;
    if (F.pose === 'jump' || F.pose === 'held') {
      const e = F.leg === undefined ? 1 : F.leg;
      // legs extended down/back
      for (const sd of [-1, 1]) {
        ctx.strokeStyle = K(P.body); ctx.lineWidth = 10;
        const kx = sd * (16 + 6 * e), ky = -6 + 14 * e, fx = sd * (12 + 14 * e), fy = 6 + 26 * e;
        ctx.beginPath(); ctx.moveTo(sd * 12, -16); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
        ctx.strokeStyle = K(P.line, 0.6); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(sd * 18, -14); ctx.lineTo(kx + sd * 5, ky); ctx.lineTo(fx + sd * 4, fy); ctx.stroke();
        // webbed foot
        ctx.fillStyle = K(P.dark); ellipse(ctx, fx + sd * 3, fy + 3, 8, 3.5, sd * 0.4); ctx.fill();
        for (let t = -1; t <= 1; t++) { ctx.fillStyle = K(P.dark); ellipse(ctx, fx + sd * (8 + t * 2), fy + 4 + t * 3, 2.2, 2.2); ctx.fill(); }
      }
    } else if (F.pose !== 'swim') {
      // folded back legs
      for (const sd of [-1, 1]) {
        ctx.fillStyle = K(P.body); ctx.strokeStyle = K(P.line, 0.7); ctx.lineWidth = lw;
        ellipse(ctx, sd * 21, -10, 15, 11, sd * 0.35); ctx.fill(); ctx.stroke();
        ctx.fillStyle = K(P.spot, 0.6); ellipse(ctx, sd * 24, -13, 3.5, 2.5); ctx.fill();
        ctx.fillStyle = K(P.dark); ellipse(ctx, sd * 27, -1, 11, 3.6); ctx.fill();
        for (let t = 0; t < 3; t++) { ellipse(ctx, sd * (32 + t * 3), -0.5 + t * 0.5, 2.2, 2.2); ctx.fill(); }
      }
    }
    // body
    const by = F.pose === 'jump' ? -26 : -22;
    ctx.fillStyle = K(P.body); ctx.strokeStyle = K(P.line, 0.55); ctx.lineWidth = lw;
    ellipse(ctx, 0, by, 22, F.pose === 'jump' ? 26 : 21); ctx.fill();
    shadeBall(ctx, 0, by, 22, F.pose === 'jump' ? 26 : 21, P);
    ellipse(ctx, 0, by, 22, F.pose === 'jump' ? 26 : 21); ctx.stroke();
    ctx.fillStyle = K(P.belly, 0.92); ellipse(ctx, 0, by + 6, 14, 13); ctx.fill();
    ctx.fillStyle = K(P.spot, 0.5);
    ellipse(ctx, -17, by - 8, 2.6, 2); ctx.fill(); ellipse(ctx, 18, by + 6, 2.2, 1.8); ctx.fill(); ellipse(ctx, -12, by - 15, 1.8, 1.4); ctx.fill();
    // throat sac
    if (F.sac > 0.02) {
      ctx.fillStyle = K('#f4efc8', 0.95); ctx.strokeStyle = K(P.line, 0.4); ctx.lineWidth = 1.2;
      ellipse(ctx, 0, -29 + F.sac * 2, 9 + F.sac * 9, 6 + F.sac * 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = K('#ffffff', 0.5); ellipse(ctx, -3 - F.sac * 3, -31, 2 + F.sac * 2, 1.5 + F.sac); ctx.fill();
    }
    // head
    const hy = -40 + (F.headBob || 0);
    ctx.fillStyle = K(P.body); ctx.strokeStyle = K(P.line, 0.55);
    ellipse(ctx, 0, hy, 25 + (F.puff || 0) * 4, 16 + (F.puff || 0) * 2); ctx.fill();
    shadeBall(ctx, 0, hy, 25 + (F.puff || 0) * 4, 16 + (F.puff || 0) * 2, P);
    ellipse(ctx, 0, hy, 25 + (F.puff || 0) * 4, 16 + (F.puff || 0) * 2); ctx.stroke();
    // spots
    ctx.fillStyle = K(P.spot, 0.55);
    ellipse(ctx, -9, hy - 4, 3.2, 2.4); ctx.fill(); ellipse(ctx, 8, hy - 7, 2.6, 2); ctx.fill(); ellipse(ctx, 13, by - 4, 3, 2.2); ctx.fill(); ellipse(ctx, -14, by + 2, 2.6, 2); ctx.fill();
    // eye bumps
    for (const sd of [-1, 1]) {
      ctx.fillStyle = K(P.body); ctx.strokeStyle = K(P.line, 0.55);
      ellipse(ctx, sd * 12, hy - 12, 10, 10); ctx.fill();
      ctx.fillStyle = K('#fffbe6', 0.22); ellipse(ctx, sd * 12 - 3, hy - 16, 5, 3.5); ctx.fill();
      ellipse(ctx, sd * 12, hy - 12, 10, 10); ctx.stroke();
    }
    drawEyes(ctx, F, hy, P);
    // cheeks
    if (F.blush > 0.02) { ctx.fillStyle = K('#f08a8a', 0.5 * F.blush); ellipse(ctx, -16, hy + 4, 5, 3); ctx.fill(); ellipse(ctx, 16, hy + 4, 5, 3); ctx.fill(); }
    if (F.puff > 0.02) { ctx.fillStyle = K('#e8604f', 0.45 * F.puff); ellipse(ctx, -17, hy + 3, 7, 5); ctx.fill(); ellipse(ctx, 17, hy + 3, 7, 5); ctx.fill(); }
    // nostrils
    ctx.fillStyle = K(P.line, 0.7); ellipse(ctx, -3, hy - 3, 0.9, 0.9); ctx.fill(); ellipse(ctx, 3, hy - 3, 0.9, 0.9); ctx.fill();
    // mouth
    drawMouth(ctx, F, hy, P);
    // arms
    drawArms(ctx, F, by, P);
    // accessories
    if (F.hat) leafHat(ctx, hy - 18, F.hat);
    if (F.tear > 0.02) { ctx.fillStyle = K('#8cc4ec', 0.85 * F.tear); const ty = hy - 4 + ((N8.time * 18) % 10); ctx.beginPath(); ctx.moveTo(-18, ty - 4); ctx.quadraticCurveTo(-21, ty + 2, -18, ty + 3); ctx.quadraticCurveTo(-15, ty + 2, -18, ty - 4); ctx.fill(); }
    if (F.sweat > 0.02) { ctx.fillStyle = K('#a6d4f2', 0.85 * F.sweat); ctx.beginPath(); ctx.moveTo(22, hy - 22); ctx.quadraticCurveTo(17, hy - 13, 21, hy - 11); ctx.quadraticCurveTo(26, hy - 13, 22, hy - 22); ctx.fill(); }
    ctx.restore();
  };
  function shadeBall(ctx, x, y, rx, ry, P) {
    const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.4, 1, x, y, Math.max(rx, ry) * 1.05);
    g.addColorStop(0, K('#fffbe6', 0.28)); g.addColorStop(0.45, K('#fffbe6', 0)); g.addColorStop(0.8, K(P.dark, 0.12)); g.addColorStop(1, K(P.dark, 0.45));
    ctx.fillStyle = g; ellipse(ctx, x, y, rx, ry); ctx.fill();
  }
  function drawEyes(ctx, F, hy, P) {
    const t = F.eyeType || 'normal', open = F.eye === undefined ? 1 : F.eye;
    for (const sd of [-1, 1]) {
      const ex = sd * 12, ey = hy - 12;
      if (t === 'happy') {
        ctx.strokeStyle = K('#1e2414', 0.9); ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(ex, ey + 2, 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        continue;
      }
      if (t === 'closed' || open < 0.12) {
        ctx.strokeStyle = K('#1e2414', 0.85); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ex, ey - 1, 5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
        continue;
      }
      const big = t === 'wide' ? 1.18 : 1;
      ctx.fillStyle = K('#fbfaf0'); ctx.strokeStyle = K(P.line, 0.6); ctx.lineWidth = 1.1;
      ellipse(ctx, ex, ey, 7.2 * big, 7.4 * big * open); ctx.fill(); ctx.stroke();
      const pr = t === 'wide' ? 2.6 : 4.4;
      const px = ex + clamp(F.lookX || 0, -1, 1) * 2.4, py = ey + clamp(F.lookY || 0, -1, 1) * 2.2 * open;
      ctx.fillStyle = K('#1d1a16'); ellipse(ctx, px, py, pr, pr * Math.min(1, open * 1.1)); ctx.fill();
      ctx.fillStyle = K('#ffffff', 0.95); ellipse(ctx, px - 1.4, py - 1.6, 1.4, 1.4); ctx.fill();
      // lids for moods
      if (t === 'angry' || t === 'sad' || open < 0.95) {
        ctx.fillStyle = K(P.body);
        ctx.beginPath();
        if (t === 'angry') { ctx.moveTo(ex - 9, ey - 9); ctx.lineTo(ex + 9, ey - 9); ctx.lineTo(ex - sd * 8, ey - 9); ctx.lineTo(ex + sd * 9, ey - 1); ctx.lineTo(ex - sd * 9, ey - 6); }
        else if (t === 'sad') { ctx.moveTo(ex - 9, ey - 9); ctx.lineTo(ex + 9, ey - 9); ctx.lineTo(ex + sd * 9, ey - 6); ctx.lineTo(ex - sd * 9, ey - 1); }
        else { ctx.rect(ex - 9, ey - 10, 18, 10 * (1 - open) + 2.5); }
        ctx.closePath(); ctx.fill();
        if (t === 'angry' || t === 'sad') {
          ctx.strokeStyle = K('#2a2a18', 0.85); ctx.lineWidth = 2;
          ctx.beginPath();
          if (t === 'angry') { ctx.moveTo(ex - sd * 8, ey - 9); ctx.lineTo(ex + sd * 7, ey - 3); } else { ctx.moveTo(ex - sd * 8, ey - 3); ctx.lineTo(ex + sd * 7, ey - 8); }
          ctx.stroke();
        }
      }
    }
  }
  function drawMouth(ctx, F, hy, P) {
    const sm = F.smile === undefined ? 0.5 : F.smile, op = F.open || 0;
    ctx.strokeStyle = K(P.line, 0.9); ctx.lineWidth = 1.8;
    if (op > 0.08) {
      ctx.fillStyle = K('#8a3d34', 0.95);
      ellipse(ctx, 0, hy + 5 + op * 1.5, 5 + op * 4 + Math.max(0, sm) * 3, 1.5 + op * 5); ctx.fill(); ctx.stroke();
      if (op > 0.4) { ctx.fillStyle = K('#e8817a', 0.9); ellipse(ctx, 0, hy + 7 + op * 3, 3 + op * 2, 1.2 + op * 1.5); ctx.fill(); }
    } else if (F.wavy) {
      ctx.beginPath(); ctx.moveTo(-10, hy + 5);
      for (let i = 1; i <= 8; i++) ctx.lineTo(-10 + i * 2.5, hy + 5 + (i % 2 ? -1.5 : 1.5));
      ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-14, hy + 3 - sm * 2); ctx.quadraticCurveTo(0, hy + 3 + sm * 9, 14, hy + 3 - sm * 2); ctx.stroke();
    }
  }
  // arms: hand positions in local coords (relative to body), animated by actor
  function drawArms(ctx, F, by, P) {
    const A = F.arms || { lx: -15, ly: -6, rx: 15, ry: -6 };
    for (const sd of [-1, 1]) {
      const hx = sd < 0 ? A.lx : A.rx, hy2 = sd < 0 ? A.ly : A.ry;
      const sx = sd * 14, sy = by - 4;
      const ex = (sx + hx) / 2 + sd * 6, ey = (sy + hy2) / 2 + 3;
      ctx.strokeStyle = K(P.body); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(ex, ey, hx, hy2); ctx.stroke();
      ctx.strokeStyle = K(P.line, 0.55); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(sx + sd * 3, sy + 1); ctx.quadraticCurveTo(ex + sd * 3, ey, hx + sd * 2, hy2); ctx.stroke();
      ctx.fillStyle = K(P.dark);
      for (let t = -1; t <= 1; t++) { ellipse(ctx, hx + t * 2.6, hy2 + 2 - Math.abs(t) * 0.6, 2.1, 2.1); ctx.fill(); }
      if (F.baton && sd > 0) {
        ctx.strokeStyle = K('#7b5a35'); ctx.lineWidth = 2;
        const ang = F.baton;
        ctx.beginPath(); ctx.moveTo(hx, hy2); ctx.lineTo(hx + Math.cos(ang) * 22, hy2 + Math.sin(ang) * 22); ctx.stroke();
        ctx.fillStyle = K('#fff7d6', 0.9); ellipse(ctx, hx + Math.cos(ang) * 23, hy2 + Math.sin(ang) * 23, 2.2, 2.2); ctx.fill();
      }
    }
  }
  function leafHat(ctx, y, kind) {
    ctx.save(); ctx.translate(0, y); ctx.rotate(-0.15);
    ctx.fillStyle = K(kind === 2 ? '#c99f45' : '#b98a3d'); ctx.strokeStyle = K('#6b4a20', 0.8); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-24, 4); ctx.quadraticCurveTo(-10, -16, 0, -12); ctx.quadraticCurveTo(14, -16, 26, 4); ctx.quadraticCurveTo(0, -2, -24, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-18, 2); ctx.lineTo(20, 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(2, -20); ctx.stroke();
    ctx.restore();
  }

  // ===================== DUCKS =====================
  S.duckling = function (ctx, D) {
    ctx.save(); ctx.translate(D.x, D.y); ctx.scale(D.s * (D.dir < 0 ? -1 : 1), D.s);
    if (D.rot) ctx.rotate(D.rot);
    const swim = D.swim;
    if (!swim) { // legs
      ctx.strokeStyle = K('#e0902f'); ctx.lineWidth = 2.2;
      const w = Math.sin(D.walk || 0) * 3;
      ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(-3 + w, 0); ctx.moveTo(3, -4); ctx.lineTo(3 - w, 0); ctx.stroke();
    }
    const yb = swim ? 0 : -4;
    ctx.fillStyle = K('#f3d65c'); ctx.strokeStyle = K('#9c7a1e', 0.7); ctx.lineWidth = 1.4;
    ellipse(ctx, 0, yb - 9, 13, 9.5); ctx.fill(); ctx.stroke();
    // tail tuft
    ctx.beginPath(); ctx.moveTo(-12, yb - 12); ctx.lineTo(-17, yb - 17); ctx.lineTo(-11, yb - 9); ctx.fill();
    // wing
    ctx.save(); ctx.translate(-2, yb - 10); ctx.rotate(-(D.flap || 0) * 1.2);
    ctx.fillStyle = K('#e9c246'); ellipse(ctx, -2, 0, 7, 4.5, -0.2); ctx.fill(); ctx.stroke(); ctx.restore();
    // head
    const hb = D.headBob || 0;
    ctx.fillStyle = K('#f6dd6a'); ellipse(ctx, 9, yb - 21 + hb, 8.5, 8); ctx.fill(); ctx.stroke();
    // beak
    const bo = D.beak || 0;
    ctx.fillStyle = K('#ec9a35');
    ctx.beginPath(); ctx.moveTo(15, yb - 22 + hb); ctx.quadraticCurveTo(23, yb - 22 + hb - bo * 2, 23, yb - 20 + hb); ctx.quadraticCurveTo(19, yb - 19 + hb, 15, yb - 19 + hb); ctx.fill();
    if (bo > 0.1) { ctx.beginPath(); ctx.moveTo(15, yb - 19 + hb); ctx.quadraticCurveTo(21, yb - 17 + hb + bo * 3, 22, yb - 18 + hb + bo * 3); ctx.lineTo(15, yb - 18 + hb); ctx.fill(); }
    // eye
    const et = D.eyeType || 'normal';
    if (et === 'happy') { ctx.strokeStyle = K('#2a2010'); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(10, yb - 22 + hb, 2.6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else if (et === 'closed') { ctx.strokeStyle = K('#2a2010'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(10, yb - 23 + hb, 2.4, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
    else {
      const r = et === 'wide' ? 3.2 : 2.3;
      if (et === 'wide') { ctx.fillStyle = K('#ffffff'); ellipse(ctx, 10.5, yb - 22.5 + hb, r + 1.3, r + 1.3); ctx.fill(); }
      ctx.fillStyle = K('#1f1a12'); ellipse(ctx, 10.5, yb - 22.5 + hb, et === 'wide' ? 1.6 : r, et === 'wide' ? 1.6 : r); ctx.fill();
      ctx.fillStyle = K('#ffffff'); ellipse(ctx, 9.8, yb - 23.4 + hb, 0.8, 0.8); ctx.fill();
      if (et === 'sad') { ctx.strokeStyle = K('#7a5a14'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(7, yb - 26 + hb); ctx.lineTo(13, yb - 27.5 + hb); ctx.stroke(); }
    }
    if (D.blush) { ctx.fillStyle = K('#f19a7a', 0.5 * D.blush); ellipse(ctx, 12, yb - 18 + hb, 2.6, 1.6); ctx.fill(); }
    ctx.restore();
  };
  S.duck = function (ctx, D) {
    ctx.save(); ctx.translate(D.x, D.y); ctx.scale(D.s * (D.dir < 0 ? -1 : 1), D.s);
    const swim = D.swim;
    if (!swim) { ctx.strokeStyle = K('#d8862e'); ctx.lineWidth = 3; const w = Math.sin(D.walk || 0) * 4; ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(-5 + w, 0); ctx.moveTo(5, -8); ctx.lineTo(5 - w, 0); ctx.stroke(); }
    const yb = swim ? 0 : -6;
    ctx.fillStyle = K('#a17b55'); ctx.strokeStyle = K('#4e3720', 0.7); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-30, yb - 18); ctx.quadraticCurveTo(-34, yb - 30, -24, yb - 26); ctx.quadraticCurveTo(-4, yb - 34, 14, yb - 24); ctx.quadraticCurveTo(28, yb - 14, 18, yb - 4); ctx.quadraticCurveTo(-10, yb + 2, -30, yb - 18); ctx.fill(); ctx.stroke();
    // feather scallops
    ctx.strokeStyle = K('#6b4c2e', 0.55); ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const x = -22 + (i % 5) * 9, y = yb - 22 + ((i / 5) | 0) * 7; ctx.beginPath(); ctx.arc(x, y, 3.5, 0.2, Math.PI - 0.2); ctx.stroke(); }
    // wing
    ctx.save(); ctx.translate(-6, yb - 22); ctx.rotate(-(D.flap || 0) * 1.1);
    ctx.fillStyle = K('#8c6643'); ctx.beginPath(); ctx.moveTo(14, 2); ctx.quadraticCurveTo(-4, -8, -20, 2); ctx.quadraticCurveTo(-4, 8, 14, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = K('#3f62a8', 0.9); ctx.fillRect(-12, -1, 10, 3.5); ctx.restore();
    // neck & head
    const hb = D.headBob || 0;
    ctx.fillStyle = K('#a88360'); ctx.strokeStyle = K('#4e3720', 0.7);
    ellipse(ctx, 17, yb - 34 + hb, 10, 9.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = K('#a88360'); ctx.fillRect(10, yb - 30 + hb, 10, 10 - hb);
    ctx.strokeStyle = K('#5a4127', 0.6); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(10, yb - 36 + hb); ctx.lineTo(26, yb - 34 + hb); ctx.stroke();
    const bo = D.beak || 0;
    ctx.fillStyle = K('#d2873a'); ctx.beginPath(); ctx.moveTo(24, yb - 35 + hb); ctx.quadraticCurveTo(36, yb - 36 + hb - bo * 3, 37, yb - 32 + hb); ctx.quadraticCurveTo(30, yb - 30 + hb, 24, yb - 31 + hb); ctx.fill();
    if (bo > 0.1) { ctx.beginPath(); ctx.moveTo(24, yb - 31 + hb); ctx.lineTo(35, yb - 29 + hb + bo * 4); ctx.lineTo(24, yb - 29 + hb); ctx.fill(); }
    const et = D.eyeType || 'normal';
    if (et === 'happy') { ctx.strokeStyle = K('#1d150c'); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(19, yb - 36 + hb, 3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else { const r = et === 'wide' ? 3.2 : 2.4; if (et === 'wide') { ctx.fillStyle = K('#ffffff'); ellipse(ctx, 19, yb - 37 + hb, 4.2, 4.2); ctx.fill(); } ctx.fillStyle = K('#1d150c'); ellipse(ctx, 19, yb - 37 + hb, et === 'wide' ? 1.8 : r, et === 'wide' ? 1.8 : r); ctx.fill(); ctx.fillStyle = K('#fff'); ellipse(ctx, 18.3, yb - 38 + hb, 0.9, 0.9); ctx.fill(); }
    ctx.restore();
  };

  // ===================== ROBIN =====================
  S.robin = function (ctx, B) {
    ctx.save(); ctx.translate(B.x, B.y); ctx.scale(B.s * (B.dir < 0 ? -1 : 1), B.s);
    if (B.rot) ctx.rotate(B.rot);
    const fly = B.fly;
    if (!fly) { ctx.strokeStyle = K('#6b4a2e'); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(-3, 0); ctx.moveTo(2, -6); ctx.lineTo(2, 0); ctx.stroke(); }
    const fl = B.fluff || 0;
    ctx.fillStyle = K('#8b6d4c'); ctx.strokeStyle = K('#3f2d1b', 0.7); ctx.lineWidth = 1.2;
    ellipse(ctx, 0, -14, 12 + fl * 3, 10 + fl * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(-20, -20 + (B.tail || 0) * 4); ctx.lineTo(-18, -13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = K('#e3773a'); ellipse(ctx, 5, -13, 7 + fl * 2, 7 + fl * 1.5); ctx.fill();
    ctx.fillStyle = K('#f2eadb'); ellipse(ctx, 1, -7, 6, 3.5); ctx.fill();
    // head
    const hd = B.head || 0;
    ctx.save(); ctx.translate(7, -22); ctx.rotate(hd);
    ctx.fillStyle = K('#8b6d4c'); ellipse(ctx, 0, 0, 7.5, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = K('#e3773a'); ellipse(ctx, 3, 3, 4.5, 4); ctx.fill();
    ctx.fillStyle = K('#3a2a1a'); ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(12 + (B.beak || 0) * 0, 0); ctx.lineTo(6, 1.5); ctx.fill();
    if (B.beak > 0.1) { ctx.beginPath(); ctx.moveTo(6, 1); ctx.lineTo(11, 3); ctx.lineTo(6, 2.5); ctx.fill(); }
    const et = B.eyeType || 'normal';
    if (et === 'happy') { ctx.strokeStyle = K('#1a120a'); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(2, -1.5, 2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else { ctx.fillStyle = K('#1a120a'); ellipse(ctx, 2, -1.5, et === 'wide' ? 2.3 : 1.7, et === 'wide' ? 2.3 : 1.7); ctx.fill(); ctx.fillStyle = K('#fff'); ellipse(ctx, 1.5, -2.2, 0.6, 0.6); ctx.fill(); }
    ctx.restore();
    // wing
    const wa = fly ? Math.sin(B.wing || 0) * 1.1 : (B.flap || 0) * 0.9;
    ctx.save(); ctx.translate(-2, -17); ctx.rotate(-wa);
    ctx.fillStyle = K('#6f5539'); ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(-8, -6 - (fly ? 6 : 0), -15, 2); ctx.quadraticCurveTo(-4, 5, 4, 0); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  };

  // ===================== SNAIL =====================
  S.snail = function (ctx, N) {
    ctx.save(); ctx.translate(N.x, N.y); ctx.scale(N.s * (N.dir < 0 ? -1 : 1), N.s);
    const out = N.out === undefined ? 1 : N.out; // 0 = hidden in shell
    if (out > 0.02) {
      ctx.fillStyle = K('#cdbf9f'); ctx.strokeStyle = K('#6a5a3e', 0.6); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.quadraticCurveTo(-18, -5, -6, -6); ctx.lineTo(6 + 12 * out, -7 - 4 * out); ctx.quadraticCurveTo(14 + 12 * out, -9 - 4 * out, 14 + 12 * out, -2); ctx.quadraticCurveTo(10 + 12 * out, 1, -16, 0); ctx.fill(); ctx.stroke();
      // stalks
      const hx = 10 + 12 * out, hy = -8 - 4 * out;
      ctx.strokeStyle = K('#bfae8b'); ctx.lineWidth = 2;
      const st = 10 * out * (N.stalk === undefined ? 1 : N.stalk);
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - 2, hy - st); ctx.moveTo(hx + 3, hy); ctx.lineTo(hx + 4, hy - st); ctx.stroke();
      const et = N.eyeType || 'normal';
      for (const ex of [hx - 2, hx + 4]) {
        if (et === 'happy') { ctx.strokeStyle = K('#2a2418'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(ex, hy - st, 1.8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
        else { ctx.fillStyle = K('#fbf7ec'); ellipse(ctx, ex, hy - st, 2.4, 2.4); ctx.fill(); ctx.fillStyle = K('#2a2418'); ellipse(ctx, ex + 0.5, hy - st, 1.2, 1.2); ctx.fill(); }
      }
      // smile
      ctx.strokeStyle = K('#6a5a3e', 0.8); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(hx + 2, hy + 3, 2.2, 0.2, Math.PI - 0.2); ctx.stroke();
      if (N.blush) { ctx.fillStyle = K('#f0a08a', 0.5); ellipse(ctx, hx + 5, hy + 3, 1.8, 1.2); ctx.fill(); }
    }
    // shell
    ctx.fillStyle = K('#b9813f'); ctx.strokeStyle = K('#5c3a17', 0.75); ctx.lineWidth = 1.4;
    ellipse(ctx, -4, -13, 12, 11); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = K('#7a4f22', 0.8); ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4.2; a += 0.3) { const r = 10 - a * 0.7; const x = -4 + Math.cos(a) * r, y = -13 + Math.sin(a) * r * 0.92; if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.fillStyle = K('#f6dfa8', 0.45); ellipse(ctx, -8, -19, 4, 2.5, -0.5); ctx.fill();
    ctx.restore();
  };

  // ===================== CAT =====================
  S.cat = function (ctx, C) {
    ctx.save(); ctx.translate(C.x, C.y); ctx.scale(C.s * (C.dir < 0 ? -1 : 1), C.s);
    const arch = C.arch || 0;
    // tail
    ctx.strokeStyle = K('#d4924c'); ctx.lineWidth = 6 + arch * 3; ctx.lineCap = 'round';
    const tw = C.tail || 0;
    ctx.beginPath(); ctx.moveTo(-14, -6); ctx.quadraticCurveTo(-34, -6 + tw * 4, -30 - tw * 4, -26 - arch * 10); ctx.stroke();
    ctx.strokeStyle = K('#a8682e', 0.6); ctx.lineWidth = 1.3;
    // body
    ctx.fillStyle = K('#d99b55'); ctx.strokeStyle = K('#6e4220', 0.7); ctx.lineWidth = 1.5;
    ellipse(ctx, 0, -18 - arch * 6, 17 + arch * 3, 18 + arch * 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = K('#f6ecdc'); ellipse(ctx, 4, -14 - arch * 4, 8, 11); ctx.fill();
    // stripes
    ctx.strokeStyle = K('#a8622a', 0.55); ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-6, -22 + i * 6 - arch * 6, 10, Math.PI * 0.85, Math.PI * 1.25); ctx.stroke(); }
    // paws
    ctx.fillStyle = K('#f6ecdc'); ellipse(ctx, -3, -1, 5, 3); ctx.fill(); ellipse(ctx, 8, -1, 5, 3); ctx.fill();
    // head
    const hy = -40 - arch * 10, hb = C.headTilt || 0;
    ctx.save(); ctx.translate(4, hy); ctx.rotate(hb);
    ctx.fillStyle = K('#dc9f5a'); ctx.strokeStyle = K('#6e4220', 0.7);
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 5, -9); ctx.lineTo(sd * 11, -19 - (C.ears || 0) * 3); ctx.lineTo(sd * 13, -5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = K('#f0b7a0'); ctx.beginPath(); ctx.moveTo(sd * 7, -9); ctx.lineTo(sd * 10.5, -16); ctx.lineTo(sd * 11.5, -7); ctx.fill(); ctx.fillStyle = K('#dc9f5a'); }
    ellipse(ctx, 0, 0, 14 + arch * 1.5, 12 + arch); ctx.fill(); ctx.stroke();
    ctx.fillStyle = K('#f6ecdc'); ellipse(ctx, 0, 5, 7, 5); ctx.fill();
    const et = C.eyeType || 'normal';
    for (const sd of [-1, 1]) {
      const ex = sd * 5.5, ey = -1;
      if (et === 'happy' || et === 'closed') { ctx.strokeStyle = K('#2a1a0c'); ctx.lineWidth = 1.6; ctx.beginPath(); if (et === 'happy') ctx.arc(ex, ey + 1.5, 3, Math.PI * 1.1, Math.PI * 1.9); else ctx.arc(ex, ey - 1, 3, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
      else { const r = et === 'wide' ? 4 : 3.2; ctx.fillStyle = K('#c9d36a'); ellipse(ctx, ex, ey, r, r); ctx.fill(); ctx.fillStyle = K('#1a120a'); ellipse(ctx, ex + (C.lookX || 0) * 1.2, ey, et === 'wide' ? 2.4 : 1.1, r * 0.85); ctx.fill(); ctx.fillStyle = K('#fff'); ellipse(ctx, ex - 1, ey - 1.4, 0.8, 0.8); ctx.fill(); }
    }
    ctx.fillStyle = K('#d27a7a'); ctx.beginPath(); ctx.moveTo(-1.6, 3); ctx.lineTo(1.6, 3); ctx.lineTo(0, 4.8); ctx.fill();
    ctx.strokeStyle = K('#4a2c14', 0.8); ctx.lineWidth = 1.1;
    if (C.mouth > 0.1) { ctx.fillStyle = K('#8a3a34'); ellipse(ctx, 0, 7.5, 2.2, 1.4 + C.mouth * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(0, 4.8); ctx.quadraticCurveTo(-2, 7.5, -4, 6); ctx.moveTo(0, 4.8); ctx.quadraticCurveTo(2, 7.5, 4, 6); ctx.stroke(); }
    ctx.strokeStyle = K('#f8f1e4', 0.85); ctx.lineWidth = 0.8;
    for (const sd of [-1, 1]) for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(sd * 6, 5 + i); ctx.lineTo(sd * 17, 3 + i * 3); ctx.stroke(); }
    if (C.blush) { ctx.fillStyle = K('#f0a08a', 0.45 * C.blush); ellipse(ctx, -9, 5, 2.6, 1.6); ctx.fill(); ellipse(ctx, 9, 5, 2.6, 1.6); ctx.fill(); }
    ctx.restore();
    ctx.restore();
  };

  // ===================== LEAF / BOAT / CLOUD =====================
  S.leaf = function (ctx, L) {
    const s = L.s * (L.size || 12) * 1.5, col = L.col || '#b98a3d';
    ctx.save(); ctx.translate(L.x, L.y); ctx.scale(1, L.flat === undefined ? 0.5 : L.flat); ctx.rotate(L.rot || 0);
    const soak = L.soak || 0;
    ctx.fillStyle = Kmix(col, '#4a3a22', soak * 0.6, (L.alpha === undefined ? 0.95 : L.alpha));
    ctx.beginPath(); ctx.moveTo(-s, 0);
    for (let i = 0; i <= 8; i++) { const t = i / 8; ctx.lineTo(-s + 2 * s * t, -Math.sin(t * Math.PI) * s * 0.5 * (1 + (i % 2) * 0.22)); }
    for (let i = 8; i >= 0; i--) { const t = i / 8; ctx.lineTo(-s + 2 * s * t, Math.sin(t * Math.PI) * s * 0.5 * (1 + ((i + 1) % 2) * 0.22)); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = Kmix(col, '#2a1a08', 0.5, 0.7 * (L.alpha === undefined ? 1 : L.alpha)); ctx.lineWidth = Math.max(0.7, s * 0.09);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 1.25, 0); ctx.lineTo(s * 0.9, 0); ctx.stroke();
    for (let i = 1; i < 4; i++) { const x = -s + i * s * 0.45; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + s * 0.25, -s * 0.28); ctx.moveTo(x, 0); ctx.lineTo(x + s * 0.25, s * 0.28); ctx.stroke(); }
    ctx.restore();
  };
  S.boat = function (ctx, B) {
    ctx.save(); ctx.translate(B.x, B.y); ctx.scale(B.s, B.s); ctx.rotate(B.rot || 0);
    const sag = B.sag || 0;
    ctx.fillStyle = K('#f3efe4', 0.97 - sag * 0.3); ctx.strokeStyle = K('#8f8a7e', 0.8); ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-26, -8 + sag * 6); ctx.lineTo(26, -8 + sag * 6); ctx.lineTo(18, 2); ctx.lineTo(-18, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = K('#e6e0d0', 0.97 - sag * 0.3);
    ctx.beginPath(); ctx.moveTo(-14, -8 + sag * 6); ctx.lineTo(0 + sag * 6, -30 + sag * 22); ctx.lineTo(14, -8 + sag * 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = K('#c9c0ad', 0.8); ctx.beginPath(); ctx.moveTo(sag * 6, -30 + sag * 22); ctx.lineTo(0, -8 + sag * 6); ctx.stroke();
    if (sag > 0.2) { ctx.fillStyle = K('#9aa3ad', sag * 0.35); ctx.fillRect(-20, -6 + sag * 6, 40, 8); }
    ctx.restore();
  };
  S.cloud = function (ctx, Cl) {
    const s = Cl.s, d = Cl.dark || 0, a = Cl.alpha === undefined ? 1 : Cl.alpha;
    const puffs = Cl.puffs;
    for (const p of puffs) {
      const x = Cl.x + p[0] * s, y = Cl.y + p[1] * s, r = p[2] * s * (1 + Math.sin(N8.time * 0.8 + p[3]) * 0.03);
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, Kmix('#ffffff', '#c3c8d2', d * 0.8, 0.95 * a)); g.addColorStop(0.6, Kmix('#eef0f2', '#a3aab8', d, 0.85 * a)); g.addColorStop(1, Kmix('#d6dbe2', '#8a92a3', d, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };

  // ===================== little effects =====================
  S.note = function (ctx, x, y, s, col, a, kind) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = K(col, a); ctx.strokeStyle = K(col, a); ctx.lineWidth = 2;
    ellipse(ctx, 0, 0, 4.5, 3.4, -0.4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -1); ctx.lineTo(4, -16); ctx.stroke();
    if (kind) { ctx.beginPath(); ctx.moveTo(4, -16); ctx.quadraticCurveTo(10, -12, 9, -6); ctx.stroke(); }
    ctx.restore();
  };
  S.heart = function (ctx, x, y, s, col, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = K(col, a);
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-8, -2, -5, -9, 0, -5); ctx.bezierCurveTo(5, -9, 8, -2, 0, 4); ctx.fill(); ctx.restore();
  };
  S.sparkle = function (ctx, x, y, s, col, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = K(col, a);
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(1, -1, 6, 0); ctx.quadraticCurveTo(1, 1, 0, 6); ctx.quadraticCurveTo(-1, 1, -6, 0); ctx.quadraticCurveTo(-1, -1, 0, -6); ctx.fill(); ctx.restore();
  };
  S.anger = function (ctx, x, y, s, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = K('#d8473a', a); ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(1.5, -5); ctx.quadraticCurveTo(1.5, -1.5, 5, -1.5); ctx.stroke(); }
    ctx.restore();
  };
  S.bubble = function (ctx, x, y, r, a) { ctx.strokeStyle = K('#7fa6c8', a); ctx.lineWidth = 1.3; ellipse(ctx, x, y, r, r); ctx.stroke(); ctx.fillStyle = K('#ffffff', a * 0.6); ellipse(ctx, x - r * 0.35, y - r * 0.35, r * 0.25, r * 0.25); ctx.fill(); };
  S.flower = function (ctx, F) {
    const s = F.s * F.grow;
    if (s < 0.02) return;
    const sw = Math.sin(N8.time * 1.3 + F.ph) * 2 * F.s;
    ctx.strokeStyle = K('#6d8a3c', 0.9); ctx.lineWidth = 1.4 * F.s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(F.x, F.y); ctx.quadraticCurveTo(F.x + sw * 0.3, F.y - 7 * s, F.x + sw, F.y - 14 * s); ctx.stroke();
    ctx.fillStyle = K('#7d9a45', 0.9); ellipse(ctx, F.x - 3 * s, F.y - 5 * s, 3 * s, 1.4 * s, -0.5); ctx.fill();
    const cx = F.x + sw, cy = F.y - 14 * s;
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + F.ph; ctx.fillStyle = K(F.col, 0.92); ellipse(ctx, cx + Math.cos(a) * 3.2 * s, cy + Math.sin(a) * 3.2 * s, 2.8 * s, 2.8 * s); ctx.fill(); }
    ctx.fillStyle = K(F.center || '#f3cf4a'); ellipse(ctx, cx, cy, 1.8 * s, 1.8 * s); ctx.fill();
  };
  S.footprint = function (ctx, P, a) {
    ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(P.rot); ctx.scale(P.s, P.s * 0.42);
    ctx.fillStyle = 'rgba(70,64,58,' + (a * 0.42).toFixed(3) + ')';
    ellipse(ctx, 0, -6, 6.5, 9); ctx.fill(); ellipse(ctx, 0, 10, 5.5, 5.5); ctx.fill();
    ctx.restore();
  };
  S.dragonfly = function (ctx, D) {
    ctx.save(); ctx.translate(D.x, D.y); ctx.scale(D.s * (D.dir < 0 ? -1 : 1), D.s);
    ctx.strokeStyle = K('#2f6f8f'); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(6, 0); ctx.stroke();
    ctx.fillStyle = K('#2f7f9f'); ellipse(ctx, 8, 0, 3.4, 3); ctx.fill();
    ctx.fillStyle = K('#1d2a30'); ellipse(ctx, 10, -1, 1.4, 1.4); ctx.fill();
    const f = Math.sin(D.wing || 0) * 0.5;
    ctx.fillStyle = K('#dcecf5', 0.55); ctx.strokeStyle = K('#9fc0d0', 0.6); ctx.lineWidth = 0.8;
    for (const sd of [-1, 1]) { ellipse(ctx, 0, sd * (6 + f * 3), 10, 2.6, sd * (0.2 + f)); ctx.fill(); ctx.stroke(); ellipse(ctx, -5, sd * (6 - f * 3), 9, 2.3, sd * (-0.3 - f)); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  };
})();
