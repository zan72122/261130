'use strict';
/* フェルト・羊毛の質感をプロシージャルに描く道具とスプライト生成 */
(function () {
  const T = (window.T = {});
  const TAU = U.TAU;
  let S = 2; // スプライトの解像度（デザイン座標1あたりのピクセル数）
  T.setScale = (s) => { S = s; };
  T.getScale = () => S;

  function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  T.cv = cv;
  // デザイン座標で描くスプライト。(ox,oy) は描画基準点のスプライト内位置
  function mk(w, h, ox, oy, fn, scale) {
    const s = scale || S;
    const c = cv(w * s, h * s); const g = c.getContext('2d');
    g.scale(s, s); g.translate(ox, oy); g.lineJoin = 'round'; g.lineCap = 'round';
    fn(g);
    return { c, w, h, ox, oy };
  }
  T.mk = mk;
  T.draw = function (ctx, sp, x, y, sc = 1, rot = 0, alpha = 1) {
    if (!sp || alpha <= 0.004) return;
    const pa = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = pa * alpha;
    if (rot) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.drawImage(sp.c, -sp.ox * sc, -sp.oy * sc, sp.w * sc, sp.h * sc); ctx.restore();
    } else ctx.drawImage(sp.c, x - sp.ox * sc, y - sp.oy * sc, sp.w * sc, sp.h * sc);
    if (alpha !== 1) ctx.globalAlpha = pa;
  };
  T.draw2 = function (ctx, sp, x, y, sx, sy, rot = 0, alpha = 1) {
    if (!sp || alpha <= 0.004) return;
    const pa = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = pa * alpha;
    if (Math.abs(rot) < 0.03 && sx > 0 && sy > 0) { ctx.drawImage(sp.c, x - sp.ox * sx, y - sp.oy * sy, sp.w * sx, sp.h * sy); if (alpha !== 1) ctx.globalAlpha = pa; return; }
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx, sy);
    ctx.drawImage(sp.c, -sp.ox, -sp.oy, sp.w, sp.h); ctx.restore();
    if (alpha !== 1) ctx.globalAlpha = pa;
  };

  // ---------- 形のための基本関数 ----------
  function smoothPath(pts, closed = true, p) {
    p = p || new Path2D(); const n = pts.length;
    if (n < 3) { p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n; i++) p.lineTo(pts[i][0], pts[i][1]); return p; }
    if (closed) {
      p.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      p.closePath();
    } else {
      p.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < n - 1; i++) { const a = pts[i], b = pts[i + 1]; p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      p.lineTo(pts[n - 1][0], pts[n - 1][1]);
    }
    return p;
  }
  T.smoothPath = smoothPath;
  function polyArea(pts) { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  function insetPoly(pts, d) {
    const n = pts.length, sgn = polyArea(pts) > 0 ? 1 : -1, out = [];
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      out.push([pts[i][0] - ty * d * sgn, pts[i][1] + tx * d * sgn]);
    }
    return out;
  }
  T.insetPoly = insetPoly;
  function bbox(pts) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1]; } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
  T.bbox = bbox;
  // 円の和集合の輪郭（中心から見て星形の場合）
  function circlesOutline(circles, n = 200) {
    let cx = 0, cy = 0, wsum = 0;
    for (const c of circles) { const w = c[2] * c[2]; cx += c[0] * w; cy += c[1] * w; wsum += w; }
    cx /= wsum; cy /= wsum; const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, dx = Math.cos(a), dy = Math.sin(a); let tm = 0;
      for (const c of circles) {
        const ox = c[0] - cx, oy = c[1] - cy, b = dx * ox + dy * oy, disc = b * b - (ox * ox + oy * oy - c[2] * c[2]);
        if (disc >= 0) { const t = b + Math.sqrt(disc); if (t > tm) tm = t; }
      }
      pts.push([cx + dx * tm, cy + dy * tm]);
    }
    return pts;
  }
  T.circlesOutline = circlesOutline;
  T.ellipsePts = (x, y, rx, ry, n = 48, rot = 0) => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry; p.push([x + ex * Math.cos(rot) - ey * Math.sin(rot), y + ex * Math.sin(rot) + ey * Math.cos(rot)]); } return p; };
  T.rrectPts = (x, y, w, h, r, n = 6) => {
    const p = []; const cs = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
    for (const c of cs) for (let i = 0; i <= n; i++) { const a = c[2] + (i / n) * Math.PI / 2; p.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); }
    return p;
  };
  // 角だけ丸めた多角形（smoothPathで楕円化しないよう角の前後に点を足す）
  T.rpoly = (pts, r = 6) => {
    const out = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const v = pts[i], p = pts[(i - 1 + n) % n], q = pts[(i + 1) % n];
      const lp = Math.hypot(p[0] - v[0], p[1] - v[1]) || 1, lq = Math.hypot(q[0] - v[0], q[1] - v[1]) || 1;
      const kp = Math.min(r / lp, 0.45), kq = Math.min(r / lq, 0.45);
      out.push([v[0] + (p[0] - v[0]) * kp, v[1] + (p[1] - v[1]) * kp]); out.push(v); out.push([v[0] + (q[0] - v[0]) * kq, v[1] + (q[1] - v[1]) * kq]);
    }
    return out;
  };
  T.starPts = (x, y, ro, ri, k = 5, rot = -Math.PI / 2, round = 0) => {
    const p = [];
    for (let i = 0; i < k * 2; i++) { const a = rot + (i / (k * 2)) * TAU; const r = i % 2 ? ri : ro; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    if (!round) return p;
    // 角を少し丸めるため点を補間
    const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; q.push(a); q.push([U.lerp(a[0], b[0], 0.5), U.lerp(a[1], b[1], 0.5)]); }
    return q;
  };

  // ---------- 繊維テクスチャ ----------
  function fiberTile(size, n, light) {
    return mk(size, size, 0, 0, (g) => {
      const buckets = [new Path2D(), new Path2D(), new Path2D()];
      for (let i = 0; i < n; i++) {
        const x = Math.random() * size, y = Math.random() * size, a = Math.random() * TAU, l = 1 + Math.random() * 3.4;
        const bend = (Math.random() - 0.5) * 2.2;
        const p = buckets[(Math.random() * 3) | 0];
        for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
          const sx = x + ox, sy = y + oy; const ex = sx + Math.cos(a) * l, ey = sy + Math.sin(a) * l;
          if (Math.max(sx, ex) < -2 || Math.min(sx, ex) > size + 2 || Math.max(sy, ey) < -2 || Math.min(sy, ey) > size + 2) continue;
          p.moveTo(sx, sy); p.quadraticCurveTo((sx + ex) / 2 + Math.cos(a + 1.57) * bend, (sy + ey) / 2 + Math.sin(a + 1.57) * bend, ex, ey);
        }
      }
      const al = light ? [0.07, 0.11, 0.17] : [0.04, 0.065, 0.1];
      buckets.forEach((p, i) => { g.lineWidth = 0.35 + i * 0.18; g.strokeStyle = light ? `rgba(255,255,255,${al[i]})` : `rgba(40,40,70,${al[i]})`; g.stroke(p); });
    });
  }
  T.initFibers = function () {
    T.fibL = fiberTile(90, 1500, true);
    T.fibD = fiberTile(90, 1200, false);
  };
  function texFill(g, bb, alpha = 1) {
    const ts = 90; const pa = g.globalAlpha;
    for (const tile of [T.fibL, T.fibD]) {
      g.globalAlpha = pa * alpha;
      for (let x = Math.floor(bb.x / ts) * ts; x < bb.x + bb.w; x += ts)
        for (let y = Math.floor(bb.y / ts) * ts; y < bb.y + bb.h; y += ts) g.drawImage(tile.c, x, y, ts, ts);
    }
    g.globalAlpha = pa;
  }
  T.texFill = texFill;

  // ---------- 縫い目 ----------
  function stitch(g, path, col, w = 1.5, dash = [5, 4]) {
    g.save(); g.setLineDash(dash); g.lineCap = 'round';
    g.lineWidth = w + 0.9; g.strokeStyle = 'rgba(0,10,30,0.16)';
    g.translate(0.5, 0.7); g.stroke(path); g.translate(-0.5, -0.7);
    g.lineWidth = w; g.strokeStyle = typeof col === 'string' ? col : U.rgba(col); g.stroke(path);
    g.restore();
  }
  T.stitch = stitch;

  // ---------- フェルトの平面パーツ ----------
  function felt(g, pts, col, o = {}) {
    const path = o.path || smoothPath(pts, true); const bb = bbox(pts);
    g.save();
    if (o.shadow !== false) {
      g.shadowColor = o.shc || 'rgba(40,60,95,0.30)'; g.shadowBlur = (o.blur ?? 8) * S;
      g.shadowOffsetX = (o.sx ?? 0) * S; g.shadowOffsetY = (o.sy ?? 3) * S;
    }
    g.fillStyle = U.rgba(col); g.fill(path); g.restore();
    g.save(); g.clip(path);
    const gr = g.createLinearGradient(bb.x, bb.y, bb.x + bb.w * 0.3, bb.y + bb.h);
    gr.addColorStop(0, `rgba(255,255,255,${o.hi ?? 0.22})`); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, `rgba(20,35,70,${o.lo ?? 0.16})`);
    g.fillStyle = gr; g.fillRect(bb.x - 2, bb.y - 2, bb.w + 4, bb.h + 4);
    texFill(g, { x: bb.x - 2, y: bb.y - 2, w: bb.w + 4, h: bb.h + 4 }, o.tex ?? 1);
    g.lineWidth = o.edge ?? Math.min(9, Math.max(3, Math.min(bb.w, bb.h) * 0.12)); g.strokeStyle = `rgba(20,35,70,${o.edgeA ?? 0.13})`; g.stroke(path);
    g.restore();
    if (o.stitch !== false && bb.w > 10 && bb.h > 10) {
      const ip = insetPoly(pts, o.inset ?? Math.min(6, Math.min(bb.w, bb.h) * 0.12));
      stitch(g, smoothPath(ip, true), o.stc || U.mix(col, [60, 60, 80], 0.35), o.stw ?? 1.4, o.dash || [4.5, 3.5]);
    }
    return path;
  }
  T.felt = felt;

  // ---------- 羊毛のかたまり ----------
  function wool(g, x, y, r, base, o = {}) {
    const rnd = o.rnd || Math.random;
    const light = U.mix(base, [255, 255, 255], o.lightAmt ?? 0.5);
    const shade = o.shade || U.mix(base, [138, 152, 184], 0.36);
    const sq = o.squash ?? 1;
    const n = 30, pts = [], ph = rnd() * 10, ph2 = rnd() * 10, lump = o.lump ?? 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const rr = r * 1.07 * (1 + lump * (0.055 * Math.sin(a * 3 + ph) + 0.04 * Math.sin(a * 5 + ph2) + (rnd() - 0.5) * 0.045));
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * sq]);
    }
    const path = smoothPath(pts);
    g.save(); g.translate(x, y); g.scale(1, sq); g.translate(-x, -y);
    const gr = g.createRadialGradient(x - r * 0.28, y - r * 0.38, r * 0.04, x + r * 0.04, y + r * 0.04, r * 1.1);
    gr.addColorStop(0, U.rgba(light)); gr.addColorStop(0.45, U.rgba(U.mix(light, base, 0.6))); gr.addColorStop(0.8, U.rgba(base));
    gr.addColorStop(0.93, U.rgba(U.mix(base, shade, 0.35), 0.8)); gr.addColorStop(1, U.rgba(U.mix(base, shade, 0.5), 0));
    g.restore();
    g.fillStyle = gr; g.fill(path);
    // 下側の影（方向のある陰影）
    g.save(); g.clip(path);
    const lg = g.createLinearGradient(x - r * 0.3, y - r, x + r * 0.3, y + r * 1.05);
    lg.addColorStop(0, U.rgba(shade, 0)); lg.addColorStop(0.5, U.rgba(shade, 0.05)); lg.addColorStop(1, U.rgba(shade, o.under ?? 0.5));
    g.fillStyle = lg; g.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4); g.restore();
    // 内側の繊維
    const fl = new Path2D(), fd = new Path2D();
    const nf = (r * r * 0.045 * (o.fib ?? 1)) | 0;
    for (let i = 0; i < nf; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.88, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * sq;
      const fa = rnd() * TAU, l = r * (0.05 + rnd() * 0.13); const p = rnd() < 0.6 ? fl : fd;
      p.moveTo(px, py); p.quadraticCurveTo(px + Math.cos(fa + 0.9) * l * 0.6, py + Math.sin(fa + 0.9) * l * 0.6, px + Math.cos(fa) * l, py + Math.sin(fa) * l);
    }
    g.lineWidth = Math.max(0.3, r * 0.012); g.strokeStyle = U.rgba(light, 0.32); g.stroke(fl);
    g.strokeStyle = U.rgba(shade, 0.2); g.stroke(fd);
    // くるくる（巻き毛）
    if (o.curls) {
      const cp = new Path2D();
      for (let i = 0; i < o.curls; i++) {
        const a = rnd() * TAU, d = rnd() * r * 0.55, cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d * sq, cr = r * (0.18 + rnd() * 0.16), a0 = rnd() * TAU;
        cp.moveTo(cx + Math.cos(a0) * cr, cy + Math.sin(a0) * cr); for (let k = 1; k <= 14; k++) { const aa = a0 + k * 0.42, rr = cr * (1 - k / 22); cp.lineTo(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr); }
      }
      g.lineWidth = Math.max(0.5, r * 0.03); g.strokeStyle = U.rgba(shade, 0.17); g.stroke(cp);
      g.lineWidth = Math.max(0.4, r * 0.02); g.strokeStyle = U.rgba(light, 0.4); g.save(); g.translate(-r * 0.03, -r * 0.04); g.stroke(cp); g.restore();
    }
    // 縁のけば（控えめ）
    const e1 = new Path2D(), e2 = new Path2D(); const ne = (r * 2.0 * (o.fuzz ?? 1)) | 0;
    for (let i = 0; i < ne; i++) {
      const a = rnd() * TAU, rr = r * (0.86 + rnd() * 0.14);
      const sx = x + Math.cos(a) * rr, sy = y + Math.sin(a) * rr * sq;
      const da = a + (rnd() - 0.5) * 2.2, l = r * (0.06 + rnd() * 0.14);
      const ex = sx + Math.cos(da) * l, ey = sy + Math.sin(da) * l, bend = (rnd() - 0.5) * l * 0.8;
      const p = Math.sin(a) > 0.1 ? e2 : e1;
      p.moveTo(sx, sy); p.quadraticCurveTo((sx + ex) / 2 + Math.cos(da + 1.57) * bend, (sy + ey) / 2 + Math.sin(da + 1.57) * bend, ex, ey);
    }
    g.lineWidth = Math.max(0.3, r * 0.012); g.strokeStyle = U.rgba(light, 0.28); g.stroke(e1);
    g.strokeStyle = U.rgba(shade, 0.26); g.stroke(e2);
    return path;
  }
  // 綿雲：輪郭がやわらかく、玉の境目が目立たない
  function cotton(g, circles, base, o = {}) {
    const rnd = o.rnd || Math.random; const shade = o.shade || [196, 210, 228];
    const arr = circles.slice().sort((a, b) => a[1] - b[1]);
    // ぼかした影の土台
    const sc = U.mix(shade, base, 0.3), bl = o.blur ?? 18;
    for (const c of arr) { const gr = g.createRadialGradient(c[0], c[1] + 6, c[2] * 0.6, c[0], c[1] + 6, c[2] + bl); gr.addColorStop(0, U.rgba(sc, 0.55)); gr.addColorStop(1, U.rgba(sc, 0)); g.fillStyle = gr; g.beginPath(); g.arc(c[0], c[1] + 6, c[2] + bl, 0, TAU); g.fill(); }
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    for (const c of arr) {
      const [x, y, r] = c; const col = c[4] || base; bx0 = Math.min(bx0, x - r); by0 = Math.min(by0, y - r); bx1 = Math.max(bx1, x + r); by1 = Math.max(by1, y + r);
      const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r * 1.05);
      gr.addColorStop(0, U.rgba(col)); gr.addColorStop(0.8, U.rgba(col, 0.98)); gr.addColorStop(0.92, U.rgba(col, 0.6)); gr.addColorStop(1, U.rgba(col, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 1.05, 0, TAU); g.fill();
    }
    g.save(); g.globalCompositeOperation = 'source-atop';
    // 全体の陰影（上が明るく下が青い影）
    const lg = g.createLinearGradient(0, by0, 0, by1); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.45, U.rgba(shade, 0.12)); lg.addColorStop(1, U.rgba(shade, 0.7));
    g.fillStyle = lg; g.fillRect(bx0 - 10, by0 - 10, bx1 - bx0 + 20, by1 - by0 + 20);
    // ひとつひとつのふくらみ
    for (const c of arr) {
      const [x, y, r] = c;
      const sh = g.createRadialGradient(x + r * 0.1, y + r * 0.75, r * 0.1, x + r * 0.1, y + r * 0.75, r * 0.7);
      sh.addColorStop(0, U.rgba(shade, 0.22)); sh.addColorStop(1, U.rgba(shade, 0)); g.fillStyle = sh; g.fillRect(x - r, y, r * 2, r * 1.5);
      const hl = g.createRadialGradient(x - r * 0.2, y - r * 0.35, r * 0.05, x - r * 0.2, y - r * 0.35, r * 0.8);
      hl.addColorStop(0, 'rgba(255,255,255,0.75)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fillRect(x - r, y - r * 1.2, r * 2, r * 1.8);
    }
    g.restore();
    // 綿の繊維（内側はランダム、けばは外周だけ）
    const fl = new Path2D(), fd = new Path2D(), fe = new Path2D();
    const inside = (x, y, self, m) => { for (const c of arr) { if (c === self) continue; if (Math.hypot(x - c[0], y - c[1]) < c[2] * m) return true; } return false; };
    for (const c of arr) {
      const [x, y, r] = c; const nf = (r * r * 0.03 * (o.fib ?? 1)) | 0;
      for (let i = 0; i < nf; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.85, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
        const fa = rnd() * TAU, l = 3 + rnd() * r * 0.16; const p = rnd() < 0.7 ? fl : fd;
        p.moveTo(px, py); p.quadraticCurveTo(px + Math.cos(fa + 1) * l * 0.5, py + Math.sin(fa + 1) * l * 0.5, px + Math.cos(fa) * l, py + Math.sin(fa) * l);
      }
      const ne = (r * 1.4 * (o.fuzz ?? 1)) | 0;
      for (let i = 0; i < ne; i++) {
        const a = rnd() * TAU, rr = r * (0.9 + rnd() * 0.1), sx = x + Math.cos(a) * rr, sy = y + Math.sin(a) * rr;
        if (inside(sx, sy, c, 0.97)) continue;
        const da = a + (rnd() - 0.5) * 2, l = 3 + rnd() * r * 0.13; fe.moveTo(sx, sy); fe.quadraticCurveTo(sx + Math.cos(da + 0.8) * l * 0.5, sy + Math.sin(da + 0.8) * l * 0.5, sx + Math.cos(da) * l, sy + Math.sin(da) * l);
      }
    }
    g.lineWidth = 0.6; g.strokeStyle = 'rgba(255,255,255,0.3)'; g.stroke(fl); g.strokeStyle = U.rgba(shade, 0.16); g.stroke(fd);
    g.lineWidth = 0.55; g.strokeStyle = 'rgba(255,255,255,0.45)'; g.stroke(fe);
  }
  T.cotton = cotton;
  T.wool = wool;
  // 複数の羊毛玉をまとめて雲にする
  function woolCloud(g, circles, base, o = {}) {
    const arr = circles.slice().sort((a, b) => (a[3] ?? a[1]) - (b[3] ?? b[1]));
    for (const c of arr) wool(g, c[0], c[1], c[2], c[4] || base, o);
  }
  T.woolCloud = woolCloud;

  // フェルト＋羊毛の中間（キャラクターの頭など）：縫い目つきのふっくら形
  function plush(g, pts, base, o = {}) {
    const path = smoothPath(pts); const bb = bbox(pts);
    const cx = bb.x + bb.w * 0.5, cy = bb.y + bb.h * 0.5, R = Math.max(bb.w, bb.h) * 0.62;
    g.save();
    g.shadowColor = o.shc || 'rgba(50,70,110,0.32)'; g.shadowBlur = (o.blur ?? 14) * S; g.shadowOffsetY = (o.sy ?? 5) * S;
    g.fillStyle = U.rgba(base); g.fill(path); g.restore();
    g.save(); g.clip(path);
    const gr = g.createRadialGradient(cx - bb.w * 0.2, cy - bb.h * 0.32, R * 0.05, cx, cy, R);
    const light = U.mix(base, [255, 255, 255], 0.7), shade = o.shade || U.mix(base, [150, 160, 185], 0.45);
    gr.addColorStop(0, U.rgba(light)); gr.addColorStop(0.55, U.rgba(base)); gr.addColorStop(1, U.rgba(shade));
    g.fillStyle = gr; g.fillRect(bb.x - 4, bb.y - 4, bb.w + 8, bb.h + 8);
    // ふわふわ繊維
    const fl = new Path2D(), fd = new Path2D(); const nf = (bb.w * bb.h * 0.03) | 0;
    for (let i = 0; i < nf; i++) {
      const px = bb.x + Math.random() * bb.w, py = bb.y + Math.random() * bb.h, a = Math.random() * TAU, l = 2 + Math.random() * 7;
      const p = Math.random() < 0.6 ? fl : fd; p.moveTo(px, py);
      p.quadraticCurveTo(px + Math.cos(a + 1) * l * 0.6, py + Math.sin(a + 1) * l * 0.6, px + Math.cos(a) * l, py + Math.sin(a) * l);
    }
    g.lineWidth = 0.55; g.strokeStyle = U.rgba(light, 0.45); g.stroke(fl); g.strokeStyle = U.rgba(shade, 0.22); g.stroke(fd);
    g.lineWidth = o.edge ?? 16; g.strokeStyle = U.rgba(shade, o.edgeA ?? 0.35); g.stroke(path);
    g.restore();
    // 縁のけば
    const e = new Path2D(); const N = pts.length;
    for (let i = 0; i < N * 0.9; i++) {
      const k = (Math.random() * N) | 0; const p0 = pts[k]; const nx = p0[0] - cx, ny = p0[1] - cy, nl = Math.hypot(nx, ny) || 1;
      const a = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.6, l = 1.5 + Math.random() * 3;
      const sx = p0[0] - nx / nl * 1.5, sy = p0[1] - ny / nl * 1.5;
      e.moveTo(sx, sy); e.quadraticCurveTo(sx + Math.cos(a + 0.7) * l * 0.6, sy + Math.sin(a + 0.7) * l * 0.6, sx + Math.cos(a) * l, sy + Math.sin(a) * l);
    }
    g.lineWidth = 0.5; g.strokeStyle = U.rgba(light, 0.45); g.stroke(e);
    if (o.stitch !== false) stitch(g, smoothPath(insetPoly(pts, o.inset ?? 7)), o.stc || U.mix(base, [70, 80, 100], 0.4), o.stw ?? 1.6, o.dash || [5, 4]);
    return path;
  }
  T.plush = plush;

  // ---------- 羊毛ロービング（虹の渦など） ----------
  // path: 中心線の点列、widthFn(t): 帯の幅、hueFn(u): 帯の横位置→色
  function roving(g, path, o) {
    const rnd = o.rnd || Math.random; const n = path.length; const cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const total = cum[n - 1]; const normals = [];
    for (let i = 0; i < n; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; normals.push([-ty / l, tx / l]);
    }
    const strokes = o.count || 2000; const buckets = new Map();
    for (let s = 0; s < strokes; s++) {
      const u = rnd(); const segLen = total * (0.05 + rnd() * 0.18);
      const start = rnd() * Math.max(1, total - segLen * 0.4);
      let i0 = 0; while (i0 < n - 1 && cum[i0] < start) i0++;
      const jit = (rnd() - 0.5) * (o.jit ?? 0.32), wob = rnd() * 10;
      const col = o.colorFn(u + jit * 0.5, rnd);
      const key = col; let p = buckets.get(key); if (!p) { p = new Path2D(); buckets.set(key, p); }
      let first = true;
      for (let i = i0; i < n && cum[i] - cum[i0] < segLen; i++) {
        const t = cum[i] / total; const w = o.widthFn(t);
        const off = (u - 0.5 + jit) * w + Math.sin(cum[i] * 0.03 + wob) * w * 0.06;
        const x = path[i][0] + normals[i][0] * off, y = path[i][1] + normals[i][1] * off;
        if (first) { p.moveTo(x, y); first = false; } else p.lineTo(x, y);
      }
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    // やわらかい下地（帯全体を薄く塗る）
    if (o.soft !== false) {
      g.save(); g.globalAlpha = 0.05;
      for (let k = 0; k < 7; k++) { const u = (k + 0.5) / 7; g.beginPath(); for (let i = 0; i < n; i += 2) { const t = cum[i] / total; const w = o.widthFn(t); const off = (u - 0.5) * w; const x = path[i][0] + normals[i][0] * off, y = path[i][1] + normals[i][1] * off; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.lineWidth = o.widthFn(0.5) / 5; g.strokeStyle = o.colorFn(u, () => 0.5).replace(/[\d.]+\)$/, '1)'); g.stroke(); }
      g.restore();
    }
    for (const [col, p] of buckets) { g.lineWidth = o.lw || 2.2; g.strokeStyle = col; g.stroke(p); }
  }
  T.roving = roving;
  T.spiral = (cx, cy, r0, r1, a0, turns, n = 260, squash = 1) => {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; const a = a0 + t * turns * TAU; const r = U.lerp(r0, r1, Math.pow(t, 0.85)); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash]); }
    return pts;
  };

  // パステル虹色
  T.rainbowHue = (u) => U.clamp(u, 0, 1) * 290 - 5;
  T.pastelRainbow = (sat, light) => (u, rnd) => {
    const h = T.rainbowHue(u) + (rnd() - 0.5) * 24; const s = sat * (0.7 + rnd() * 0.3); const l = light + (rnd() - 0.5) * 10;
    const q = (v, k) => Math.round(v / k) * k;
    return `hsla(${q(h, 6)},${q(s, 5)}%,${q(l, 3)}%,${(0.06 + rnd() * 0.12).toFixed(2)})`;
  };
})();
