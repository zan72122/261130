'use strict';
/* 各パーツのスプライト生成 */
(function () {
  const TAU = U.TAU;
  const { mk, felt, wool, woolCloud, plush, stitch, smoothPath, insetPoly } = T;
  const SP = (window.SP = {});
  const hx = U.hex;

  // ---------- 髪の毛の羊毛玉 ----------
  function puffSprite(col, seed) {
    const rnd = U.mkRng(seed);
    return mk(84, 84, 40, 40, (g) => {
      // 下にやわらかい影（重なったとき立体的に見える）
      const sg = g.createRadialGradient(3, 5, 12, 3, 5, 32); sg.addColorStop(0, 'rgba(110,130,170,0.4)'); sg.addColorStop(1, 'rgba(110,130,170,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(3, 5, 32, 0, U.TAU); g.fill();
      wool(g, 0, 0, 26, col, { rnd, fib: 1.3, fuzz: 1.2, curls: 2, lightAmt: 0.55, shade: U.mix(col, [128, 146, 182], 0.42) });
    });
  }
  SP.puffColor = {};
  function buildPuffs() {
    SP.puff = {};
    for (const k in TYPES) SP.puff[k] = [0, 1, 2].map((i) => puffSprite(TYPES[k].hair, i * 31 + k.length * 7));
    SP.dye = DYE_HUES.map((h, j) => [0, 1, 2].map((i) => puffSprite(U.hsl(h, 66, 80), i * 17 + j * 101)));
    SP.foam = [0, 1].map((i) => mk(80, 80, 40, 40, (g) => {
      const rnd = U.mkRng(i * 9 + 5);
      for (let k = 0; k < 9; k++) {
        const a = rnd() * TAU, d = rnd() * 16, r = 6 + rnd() * 8, x = Math.cos(a) * d, y = Math.sin(a) * d;
        const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(240,248,255,0.75)'); gr.addColorStop(1, 'rgba(200,220,245,0.6)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        g.strokeStyle = `hsla(${(k * 50) % 360},70%,75%,0.5)`; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, r - 1, -2.5, -0.8); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.18, 0, TAU); g.fill();
      }
    }));
  }

  // ---------- 頭 ----------
  function headSprite(type) {
    const pts = T.circlesOutline(type.circles, 220); const bb = T.bbox(pts);
    const pad = 20;
    return mk(bb.w + pad * 2, bb.h + pad * 2, -bb.x + pad, -bb.y + pad, (g) => {
      plush(g, pts, type.head, { inset: 8, stc: U.mix(type.head, [90, 96, 110], 0.42), edge: 22, edgeA: 0.42 });
    });
  }

  // ---------- 床屋さん ----------
  function buildBarber() {
    const circles = [[0, 6, 84], [-80, 24, 54], [82, 22, 56], [-44, -38, 58], [36, -48, 62], [-36, 54, 48], [40, 54, 48]];
    SP.barberCircles = circles;
    SP.barberHead = headSprite({ circles, head: [251, 250, 246] });
    // 太陽の光（フェルトの三角）
    SP.sun = mk(400, 400, 200, 200, (g) => {
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU - Math.PI / 2; const long = i % 2 === 0 ? 172 : 150; const w = 0.24;
        const pts = [];
        pts.push([Math.cos(a - w) * 96, Math.sin(a - w) * 96]);
        pts.push([Math.cos(a - 0.04) * (long - 6), Math.sin(a - 0.04) * (long - 6)]);
        pts.push([Math.cos(a) * long, Math.sin(a) * long]);
        pts.push([Math.cos(a + 0.04) * (long - 6), Math.sin(a + 0.04) * (long - 6)]);
        pts.push([Math.cos(a + w) * 96, Math.sin(a + w) * 96]);
        pts.push([Math.cos(a) * 80, Math.sin(a) * 80]);
        felt(g, pts, [243, 203, 82], { inset: 5, stc: [196, 150, 52], blur: 5, sy: 2, hi: 0.3 });
      }
      felt(g, T.ellipsePts(0, 0, 112, 112, 60), [244, 208, 92], { inset: 6, stc: [196, 150, 52], shadow: false });
    });
    SP.sunGlow = mk(500, 500, 250, 250, (g) => {
      const gr = g.createRadialGradient(0, 0, 60, 0, 0, 250); gr.addColorStop(0, 'rgba(255,236,170,0.55)'); gr.addColorStop(1, 'rgba(255,236,170,0)');
      g.fillStyle = gr; g.fillRect(-250, -250, 500, 500);
    });
    // めがね
    SP.glasses = mk(240, 90, 120, 45, (g) => {
      g.save(); g.strokeStyle = 'rgba(120,128,140,0.9)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-66, -2); g.lineTo(-108, -8); g.moveTo(66, -2); g.lineTo(108, -10); g.stroke(); g.restore();
      for (const sx of [-40, 40]) {
        const gr = g.createRadialGradient(sx - 8, -8, 2, sx, 0, 26);
        gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(225,238,248,0.18)');
        g.fillStyle = gr; g.beginPath(); g.arc(sx, 0, 26, 0, TAU); g.fill();
        // 縁（ドーナツ）
        g.save(); g.shadowColor = 'rgba(40,50,70,0.35)'; g.shadowBlur = 4 * T.getScale(); g.shadowOffsetY = 2 * T.getScale();
        g.lineWidth = 9; g.strokeStyle = '#7d848f'; g.beginPath(); g.arc(sx, 0, 29, 0, TAU); g.stroke(); g.restore();
        g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(sx, 0, 31, -2.6, -1.2); g.stroke();
        stitch(g, (() => { const p = new Path2D(); p.arc(sx, 0, 29, 0, TAU); return p; })(), '#c9ced6', 1.2, [3, 3]);
        g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2.2; g.beginPath(); g.arc(sx, 0, 18, -2.4, -1.6); g.stroke();
      }
      g.lineWidth = 6; g.strokeStyle = '#7d848f'; g.beginPath(); g.moveTo(-12, -4); g.quadraticCurveTo(0, -10, 12, -4); g.stroke();
    });
    // 体とエプロン
    SP.barberBody = mk(220, 210, 110, 20, (g) => {
      wool(g, -40, 210 - 30 - 20, 18, [250, 249, 245], { fuzz: 0.6 });
      wool(g, 40, 210 - 30 - 20, 18, [250, 249, 245], { fuzz: 0.6 });
      plush(g, T.ellipsePts(0, 82, 74, 92, 50), [250, 249, 245], { stitch: false, blur: 8 });
      // エプロン
      const ap = T.rpoly([[-46, 30], [46, 30], [52, 70], [70, 150], [72, 165], [-72, 165], [-70, 150], [-52, 70]], 8);
      const path = smoothPath(ap); const bb = T.bbox(ap);
      g.save(); g.shadowColor = 'rgba(40,60,95,0.3)'; g.shadowBlur = 6 * T.getScale(); g.shadowOffsetY = 3 * T.getScale();
      g.fillStyle = '#eef3f6'; g.fill(path); g.restore();
      g.save(); g.clip(path);
      for (let x = -80; x < 80; x += 15) { g.fillStyle = 'rgba(132,168,196,0.85)'; g.fillRect(x, 20, 7, 160); }
      const gr = g.createLinearGradient(-70, 30, 70, 170); gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(20,40,80,0.18)');
      g.fillStyle = gr; g.fillRect(-80, 20, 160, 160); T.texFill(g, { x: -80, y: 20, w: 160, h: 160 }, 1);
      g.lineWidth = 8; g.strokeStyle = 'rgba(30,50,80,0.12)'; g.stroke(path); g.restore();
      stitch(g, smoothPath(insetPoly(ap, 5)), '#8fb0c8', 1.3);
      // ポケット
      felt(g, T.rrectPts(-30, 92, 60, 38, 8), [236, 242, 246], { inset: 4, stc: [130, 166, 194], blur: 3, sy: 1 });
      // 肩ひも
      g.lineWidth = 8; g.strokeStyle = '#9fbdd2'; g.beginPath(); g.moveTo(-40, 32); g.lineTo(-30, -6); g.moveTo(40, 32); g.lineTo(30, -6); g.stroke();
      // 腰のリボン
      felt(g, T.ellipsePts(70, 80, 16, 9, 20, 0.5), [176, 200, 218], { inset: 3, blur: 3 });
      felt(g, T.ellipsePts(78, 96, 7, 18, 16, -0.3), [176, 200, 218], { inset: 2, blur: 3, stitch: false });
    });
    // 床屋さんの雲
    SP.barberCloud = mk(340, 150, 170, 60, (g) => {
      const rnd = U.mkRng(77);
      const cs = [[-110, 10, 42], [-60, -12, 52], [0, -18, 58], [62, -10, 52], [112, 8, 42], [-80, 30, 40], [-20, 34, 46], [44, 32, 46], [96, 30, 38]];
      T.cotton(g, cs, [251, 251, 250], { rnd, shade: [190, 206, 226], blur: 12 });
    });
  }

  // ---------- はさみ（片刃ずつ） ----------
  function buildScissors() {
    const half = (flip) => mk(300, 160, 110, 80, (g) => {
      g.scale(1, flip ? -1 : 1);
      // 輪の首
      const neck = [[-6, -5], [-30, 5], [-54, 16], [-58, 32], [-40, 32], [-20, 18], [4, 10]];
      felt(g, neck, [46, 47, 54], { stitch: false, blur: 5 });
      // 輪
      const outer = T.ellipsePts(-74, 36, 38, 27, 40, 0.25), inner = T.ellipsePts(-74, 36, 21, 12, 30, 0.25);
      felt(g, outer, [44, 45, 52], { inset: 4.2, stc: [165, 168, 176], blur: 6 });
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(smoothPath(inner)); g.restore();
      stitch(g, smoothPath(insetPoly(inner, -4)), '#a5a8b0', 1.2, [3.5, 3]);
      // 刃
      const blade = [[-14, -13], [30, -15], [90, -12], [140, -6], [166, -1], [170, 2], [140, 7], [90, 11], [30, 13], [-14, 12]];
      felt(g, blade, [42, 43, 50], { inset: 3.6, stc: [168, 171, 180], blur: 7, sy: 3 });
      g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(150, -3); g.stroke();
    });
    SP.scA = half(false); SP.scB = half(true);
    SP.screw = mk(30, 30, 15, 15, (g) => {
      felt(g, T.ellipsePts(0, 0, 9, 9, 20), [152, 156, 166], { inset: 2.5, stc: [220, 222, 228], blur: 3, sy: 1 });
      g.strokeStyle = 'rgba(60,60,70,0.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-4, 0); g.lineTo(4, 0); g.stroke();
    });
  }

  // ---------- 道具 ----------
  function buildTools() {
    SP.comb = mk(80, 130, 30, 118, (g) => {
      const pts = T.rpoly([[-14, -108], [6, -110], [8, 0], [-14, 2]], 5);
      for (let i = 0; i < 10; i++) {
        const y = -100 + i * 10; felt(g, T.rrectPts(2, y, 26, 5.5, 2.6, 3), [74, 58, 50], { stitch: false, blur: 2, sy: 1 });
      }
      felt(g, pts, [80, 62, 52], { inset: 3.5, stc: [170, 140, 120], blur: 4 });
    });
    SP.brush = mk(90, 150, 45, 128, (g) => {
      // 柄
      felt(g, T.rpoly([[-11, -40], [11, -40], [9, 14], [12, 20], [-12, 20], [-9, 14]], 3), [62, 56, 54], { inset: 3, stc: [140, 130, 125], blur: 4 });
      felt(g, T.rrectPts(-24, -52, 48, 14, 5), [44, 40, 40], { inset: 3, stc: [130, 120, 115], blur: 3 });
      // 毛
      const rnd = U.mkRng(5);
      g.save(); const body = smoothPath([[-26, -52], [-28, -84], [-20, -104], [0, -110], [20, -104], [28, -84], [26, -52]]);
      g.shadowColor = 'rgba(40,40,60,0.3)'; g.shadowBlur = 5 * T.getScale(); g.fillStyle = '#efe6d3'; g.fill(body); g.restore();
      g.save(); g.clip(body);
      for (let i = 0; i < 260; i++) { const x = -28 + rnd() * 56; g.strokeStyle = `rgba(${rnd() < 0.5 ? '255,250,238' : '200,186,160'},${0.3 + rnd() * 0.4})`; g.lineWidth = 0.6 + rnd() * 0.6; g.beginPath(); g.moveTo(x, -52); g.quadraticCurveTo(x + (rnd() - 0.5) * 6, -80, x + (rnd() - 0.5) * 8, -112); g.stroke(); }
      g.restore();
      for (let i = 0; i < 60; i++) { const x = -22 + rnd() * 44; g.strokeStyle = `rgba(250,244,230,${0.3 + rnd() * 0.4})`; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, -104 + Math.abs(x) * 0.25); g.lineTo(x + (rnd() - 0.5) * 6, -112 - rnd() * 6 + Math.abs(x) * 0.25); g.stroke(); }
    });
    SP.spray = mk(100, 160, 46, 132, (g) => {
      felt(g, T.rrectPts(-22, -64, 44, 84, 14), [190, 214, 226], { inset: 4.5, stc: [130, 160, 180], blur: 6, sy: 3 });
      felt(g, T.rrectPts(-14, -24, 28, 30, 5), [232, 240, 244], { inset: 3, stc: [150, 176, 192], blur: 2, sy: 1 });
      felt(g, T.rrectPts(-13, -80, 26, 18, 5), [214, 180, 138], { inset: 3, stc: [160, 120, 80], blur: 3 });
      // 引き金ヘッド
      felt(g, T.rpoly([[-12, -82], [-10, -102], [6, -108], [34, -104], [36, -94], [12, -90], [10, -82]], 3), [244, 243, 238], { inset: 3, stc: [170, 170, 165], blur: 4 });
      felt(g, [[0, -90], [8, -90], [6, -70], [0, -72]], [236, 235, 230], { stitch: false, blur: 2 });
      // 中の虹色の液体のきらめき
      const gr = g.createLinearGradient(-18, -10, 18, 14); [0, 0.25, 0.5, 0.75, 1].forEach((t, i) => gr.addColorStop(t, `hsla(${i * 70},80%,80%,0.45)`));
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 6, 15, 8, 0, 0, TAU); g.fill();
    });
    SP.bowl = mk(110, 70, 55, 50, (g) => {
      const rnd = U.mkRng(12);
      // 泡
      for (const p of [[-18, -18, 13], [2, -22, 14], [20, -16, 12], [-6, -10, 12], [14, -8, 11]]) wool(g, p[0], p[1], p[2], [255, 255, 255], { rnd, lightAmt: 0.8, shade: [205, 220, 240] });
      for (let i = 0; i < 6; i++) { const x = -26 + rnd() * 52, y = -22 + rnd() * 10, r = 3 + rnd() * 4; g.strokeStyle = `hsla(${rnd() * 360},70%,78%,0.7)`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
      felt(g, T.rpoly([[-42, -10], [42, -10], [36, 10], [24, 20], [-24, 20], [-36, 10]], 6), [196, 214, 224], { inset: 4, stc: [140, 162, 178], blur: 5 });
      felt(g, T.ellipsePts(0, -10, 42, 7, 30), [212, 226, 234], { inset: 2.5, stc: [150, 170, 186], shadow: false });
    });
    SP.mirror = mk(80, 140, 40, 120, (g) => {
      felt(g, T.rrectPts(-7, -44, 14, 50, 6), [212, 172, 124], { inset: 3, stc: [150, 110, 70], blur: 4 });
      felt(g, T.ellipsePts(0, -78, 30, 38, 40), [214, 174, 126], { inset: 4, stc: [150, 110, 70], blur: 5 });
      const gr = g.createLinearGradient(-20, -110, 20, -50); gr.addColorStop(0, '#eaf4fa'); gr.addColorStop(0.5, '#c4dced'); gr.addColorStop(1, '#a9c9df');
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, -78, 21, 28, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, -92); g.lineTo(2, -104); g.moveTo(-12, -80); g.lineTo(8, -100); g.stroke();
    });
    const spoolCols = [[150, 190, 218], [238, 170, 190], [240, 206, 120]];
    SP.spool = spoolCols.map((c) => mk(60, 70, 30, 60, (g) => {
      felt(g, T.rrectPts(-14, -46, 28, 40, 4), c, { inset: 2, stitch: false, blur: 3 });
      g.save(); g.beginPath(); g.rect(-14, -46, 28, 40); g.clip(); g.strokeStyle = U.rgba(U.mix(c, [255, 255, 255], 0.4), 0.7); g.lineWidth = 1;
      for (let y = -44; y < -6; y += 3) { g.beginPath(); g.moveTo(-14, y); g.lineTo(14, y + 1.5); g.stroke(); } g.restore();
      felt(g, T.ellipsePts(0, -48, 20, 6, 24), [204, 170, 124], { inset: 2, stc: [150, 115, 75], blur: 3 });
      felt(g, T.ellipsePts(0, -4, 20, 6, 24), [196, 162, 116], { inset: 2, stc: [150, 115, 75], blur: 3 });
    }));
    SP.towels = mk(110, 80, 55, 66, (g) => {
      const roll = (y, c) => {
        felt(g, T.rrectPts(-40, y - 13, 70, 26, 12), c, { inset: 3, stc: U.mix(c, [80, 90, 110], 0.35), blur: 4 });
        felt(g, T.ellipsePts(30, y, 11, 13, 24), U.mix(c, [255, 255, 255], 0.3), { inset: 2, stitch: false, blur: 2 });
        g.strokeStyle = U.rgba(U.mix(c, [60, 70, 90], 0.4), 0.6); g.lineWidth = 1.2; g.beginPath(); g.arc(30, y, 6, 0, 5); g.stroke();
      };
      roll(-14, [178, 202, 216]); roll(-40, [236, 238, 240]);
    });
    SP.towelOn = mk(200, 90, 100, 45, (g) => {
      felt(g, [[-88, 10], [-70, -24], [-30, -40], [30, -40], [70, -24], [88, 10], [70, 26], [-70, 26]], [238, 240, 242], { inset: 6, stc: [160, 180, 196], blur: 6 });
      g.strokeStyle = 'rgba(150,180,200,0.5)'; g.lineWidth = 3; for (const x of [-50, 0, 50]) { g.beginPath(); g.moveTo(x, -36); g.quadraticCurveTo(x + 6, -6, x - 4, 22); g.stroke(); }
    });
  }

  // ---------- 椅子・ケープ ----------
  function buildChair() {
    SP.chairBack = mk(260, 240, 130, 130, (g) => {
      felt(g, T.rrectPts(-104, -112, 208, 170, 30), [178, 148, 120], { inset: 7, stc: [120, 92, 70], blur: 10 });
    });
    SP.chairFront = mk(300, 200, 150, 20, (g) => {
      felt(g, T.rrectPts(-20, 92, 40, 36, 6), [140, 115, 98], { inset: 3, stc: [100, 80, 65], blur: 5 });
      felt(g, T.ellipsePts(0, 132, 70, 15, 40), [112, 92, 78], { inset: 4, stc: [80, 64, 52], blur: 6 });
      felt(g, T.rrectPts(-98, 60, 196, 38, 12), [168, 140, 114], { inset: 5, stc: [115, 88, 66], blur: 6 });
      felt(g, T.rrectPts(-128, 18, 54, 30, 12), [200, 172, 138], { inset: 4.5, stc: [140, 110, 80], blur: 6 });
      felt(g, T.rrectPts(74, 18, 54, 30, 12), [200, 172, 138], { inset: 4.5, stc: [140, 110, 80], blur: 6 });
    });
    SP.cape = CAPES.map((c) => mk(280, 240, 140, 110, (g) => {
      const pts = [[-46, -98], [46, -98], [78, -62], [104, -4], [120, 56], [124, 92], [100, 104], [40, 110], [0, 106], [-40, 110], [-100, 104], [-124, 92], [-120, 56], [-104, -4], [-78, -62]];
      felt(g, pts, c, { inset: 6, stc: U.mix(c, [60, 80, 100], 0.4), blur: 10, sy: 4 });
      g.strokeStyle = U.rgba(U.mix(c, [40, 60, 90], 0.5), 0.22); g.lineWidth = 5;
      for (const f of [[-40, -40, -62, 96], [10, -30, 18, 100], [56, -40, 80, 96]]) { g.beginPath(); g.moveTo(f[0], f[1]); g.quadraticCurveTo((f[0] + f[2]) / 2 + 8, (f[1] + f[3]) / 2, f[2], f[3]); g.stroke(); }
      felt(g, T.rrectPts(-50, -104, 100, 22, 11), U.mix(c, [255, 255, 255], 0.18), { inset: 3.5, stc: U.mix(c, [60, 80, 100], 0.4), blur: 4 });
      felt(g, T.ellipsePts(0, -84, 13, 13, 24), U.mix(c, [255, 255, 255], 0.25), { inset: 3, stc: U.mix(c, [60, 80, 100], 0.45), blur: 4 });
      g.fillStyle = U.rgba(U.mix(c, [40, 60, 90], 0.5), 0.8); g.beginPath(); g.arc(-3.5, -84, 1.8, 0, TAU); g.arc(3.5, -84, 1.8, 0, TAU); g.fill();
    }));
    SP.foot = mk(50, 40, 25, 20, (g) => wool(g, 0, 0, 15, [250, 249, 245], { squash: 0.78, fuzz: 0.5 }));
    SP.cbody = mk(190, 170, 95, 85, (g) => plush(g, T.ellipsePts(0, 0, 72, 64, 48), [250, 249, 245], { inset: 7, edge: 14, edgeA: 0.3, blur: 10 }));
    SP.hand = mk(40, 40, 20, 20, (g) => wool(g, 0, 0, 12.5, [250, 249, 245], { fuzz: 0.5 }));
  }

  // ---------- 雲の土台・天幕 ----------
  function buildSalon() {
    const rp = T.rpoly;
    // 雲の土台（デザイン座標のまま描けるよう ox=-x0, oy=-y0）
    const x0 = 200, y0 = 470;
    SP.platform = mk(820, 260, -x0, -y0, (g) => {
      const rnd = U.mkRng(2024);
      // 下の青いフェルト層
      const base = []; for (let i = 0; i <= 40; i++) { const t = i / 40; base.push([U.lerp(262, 950, t), 640 + Math.sin(t * Math.PI) * 26 + Math.sin(t * 17) * 5]); }
      base.push([950, 600]); base.push([262, 600]);
      felt(g, rp(base, 20), [176, 204, 224], { stitch: false, blur: 14, sy: 6, hi: 0.15, lo: 0.25 });
      const cs = [];
      for (let i = 0; i < 16; i++) cs.push([272 + i * 44 + (rnd() - 0.5) * 18, 626 + (rnd() - 0.5) * 16 + Math.sin(i / 15 * Math.PI) * 12, 34 + rnd() * 18, 0, [234, 241, 248]]);
      for (let i = 0; i < 15; i++) cs.push([282 + i * 46 + (rnd() - 0.5) * 20, 596 + (rnd() - 0.5) * 16, 38 + rnd() * 20]);
      for (let i = 0; i < 11; i++) cs.push([306 + i * 60 + (rnd() - 0.5) * 26, 566 + (rnd() - 0.5) * 12, 30 + rnd() * 16]);
      T.cotton(g, cs, [252, 252, 251], { rnd, shade: [186, 204, 226], blur: 16 });
    });
    SP.lump = [0, 1].map((k) => mk(180, 160, 90, 80, (g) => {
      const rnd = U.mkRng(400 + k * 13);
      const cs = [[-40, -18, 28], [0, -30, 34], [38, -16, 28], [-26, 10, 30], [12, 8, 34], [44, 12, 24], [-8, 34, 24], [24, 32, 20]];
      T.cotton(g, cs, [253, 252, 248], { rnd, shade: [176, 194, 220], blur: 10, fib: 1.6, fuzz: 1.6 });
    }));
    // 天幕
    SP.awning = mk(680, 220, -165, 25, (g) => {
      const blue = [184, 212, 226], blue2 = [168, 199, 215], dark = [140, 173, 193], st = [238, 245, 248];
      felt(g, rp([[226, 92], [806, 88], [806, 170], [240, 178]], 8), [124, 158, 180], { stitch: false, shadow: false, hi: 0.05, lo: 0.25 });
      // 奥の飾り波
      const backSc = [[246, 140]]; for (let x = 246; x <= 806; x += 4) { const ph = ((x - 246) % 62) / 62; backSc.push([x, 150 + Math.sin(ph * Math.PI) * 24]); } backSc.push([806, 140]);
      felt(g, backSc, [148, 182, 200], { stitch: false, blur: 4, hi: 0.1 });
      // 屋根の面
      const roof = rp([[205, -34], [814, -34], [812, 100], [216, 112]], 10);
      felt(g, roof, blue, { inset: 9, stc: st, blur: 10, sy: 5, hi: 0.3, lo: 0.08 });
      // ピンクの縁
      felt(g, rp([[198, -40], [814, -40], [814, -16], [202, -12]], 8), [236, 214, 206], { inset: 4.5, stc: [252, 246, 242], blur: 4 });
      // 左の側面
      const sideSc = [[176, 2], [204, -34], [216, 108]]; for (let k = 0; k <= 16; k++) { const t = k / 16; sideSc.push([U.lerp(216, 176, t), U.lerp(108, 118, t) + Math.abs(Math.sin(t * Math.PI * 2)) * 18]); }
      felt(g, sideSc, dark, { inset: 5, stc: st, blur: 6, lo: 0.22 });
      // 手前の波型
      const n = 9, xs = 216, xe = 814, w = (xe - xs) / n, sc = [[xs, 94], [xe, 90]];
      for (let i = n - 1; i >= 0; i--) for (let k = 12; k >= 0; k--) { const t = k / 12; sc.push([xs + (i + t) * w, 128 + Math.pow(Math.sin(t * Math.PI), 0.8) * 32]); }
      felt(g, sc, blue2, { stitch: false, blur: 9, sy: 5, hi: 0.18 });
      for (let i = 0; i < n; i++) { const arc = []; for (let k = 0; k <= 12; k++) { const t = k / 12; arc.push([xs + (i + 0.09 + t * 0.82) * w, 125 + Math.pow(Math.sin(t * Math.PI), 0.8) * 24]); } stitch(g, smoothPath(arc, false), st, 1.5); }
      stitch(g, smoothPath([[xs + 4, 104], [xe - 4, 98]], false), st, 1.5);
      // アップリケ
      const cloudApp = (cx, cy, s) => { const cs = [[cx - 18 * s, cy + 4 * s, 13 * s], [cx, cy - 6 * s, 17 * s], [cx + 19 * s, cy + 3 * s, 13 * s], [cx, cy + 8 * s, 13 * s]]; felt(g, T.circlesOutline(cs, 80), [246, 243, 236], { inset: 3.5, stc: [180, 176, 168], blur: 4, sy: 2 }); };
      cloudApp(290, 44, 1.6); cloudApp(704, 34, 1.3); cloudApp(520, 62, 1.0);
      const starApp = (cx, cy, r, c) => felt(g, T.starPts(cx, cy, r, r * 0.5, 5, -Math.PI / 2, 1), c, { inset: 2.6, stc: [255, 250, 240], blur: 3, sy: 1.5 });
      starApp(372, 18, 15, [218, 200, 160]); starApp(548, 14, 13, [218, 200, 160]); starApp(612, 66, 11, [140, 168, 190]);
      starApp(442, 58, 12, [226, 210, 172]); starApp(772, 66, 12, [218, 200, 160]); starApp(192, 70, 9, [210, 196, 160]);
    });
    SP.post = mk(100, 520, -232, -110, (g) => {
      felt(g, rp([[244, 118], [292, 114], [296, 600], [248, 600]], 5), [178, 206, 220], { inset: 6, stc: [238, 245, 248], blur: 8, hi: 0.3 });
      felt(g, rp([[292, 114], [308, 122], [312, 600], [296, 600]], 4), [142, 174, 192], { stitch: false, blur: 4 });
    });
    // 吊り飾り
    SP.ornCloud = mk(110, 80, 55, 16, (g) => {
      const cs = [[-26, 26, 18], [0, 16, 23], [27, 26, 18], [0, 33, 18], [-12, 35, 16], [14, 35, 16]];
      felt(g, T.circlesOutline(cs, 90), [248, 246, 240], { inset: 4.5, stc: [176, 172, 166], blur: 6, sy: 3, hi: 0.35 });
    });
    const starCols = [[214, 196, 156], [142, 166, 186], [242, 214, 130], [238, 186, 200], [180, 216, 196], [196, 182, 226]];
    SP.ornStar = starCols.map((c) => mk(80, 80, 40, 8, (g) => felt(g, T.starPts(0, 30, 26, 13, 5, -Math.PI / 2, 1), c, { inset: 3.8, stc: U.mix(c, [255, 255, 255], 0.55), blur: 6, sy: 3 })));
    SP.ornGlow = mk(120, 120, 60, 60, (g) => { const gr = g.createRadialGradient(0, 0, 4, 0, 0, 58); gr.addColorStop(0, 'rgba(255,238,170,0.75)'); gr.addColorStop(1, 'rgba(255,238,170,0)'); g.fillStyle = gr; g.fillRect(-60, -60, 120, 120); });
    SP.seat = mk(220, 110, 110, 44, (g) => {
      const rnd = U.mkRng(8); T.cotton(g, [[-56, 10, 28], [-20, 0, 36], [24, 2, 34], [60, 12, 26], [0, 20, 30]], [251, 251, 250], { rnd, shade: [196, 210, 228], blur: 10 });
    });
  }

  // ---------- 降るもの ----------
  function dropPts(s = 1) { const p = []; for (let i = 0; i <= 30; i++) { const t = i / 30, a = -Math.PI / 2 + t * TAU; const r = 10 * s; const y = Math.sin(a) * r, x = Math.cos(a) * r; const tip = Math.max(0, -Math.sin(a)); p.push([x * (1 - tip * 0.75), y * (1 + tip * 1.25) + 4 * s]); } return p; }
  function buildPrecip() {
    const dropSprite = (c, hl) => mk(40, 50, 20, 28, (g) => {
      felt(g, dropPts(1), c, { inset: 2.6, stc: U.mix(c, [255, 255, 255], 0.55), blur: 3, sy: 1.5, stw: 1.1, dash: [3, 2.5], hi: 0.4 });
      g.fillStyle = 'rgba(255,255,255,0.65)'; g.beginPath(); g.ellipse(-3.5, 2, 2, 3.5, 0.3, 0, TAU); g.fill();
    });
    SP.drop = dropSprite([122, 160, 194]);
    SP.dropHue = DYE_HUES.map((h) => dropSprite(U.hsl(h, 62, 68)));
    SP.flake = [0, 1, 2].map((k) => mk(40, 40, 20, 20, (g) => {
      g.save(); g.shadowColor = 'rgba(70,90,130,0.45)'; g.shadowBlur = 2.5 * T.getScale(); g.shadowOffsetY = 1 * T.getScale();
      g.strokeStyle = '#fbfcff'; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU; const cx = Math.cos(a), cy = Math.sin(a);
        g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(cx * 14, cy * 14); g.stroke();
        g.lineWidth = 1.8; const b = k === 1 ? 6 : 8, bl = k === 2 ? 5.5 : 4;
        for (const sgn of [-1, 1]) { const ba = a + sgn * 0.75; g.beginPath(); g.moveTo(cx * b, cy * b); g.lineTo(cx * b + Math.cos(ba) * bl, cy * b + Math.sin(ba) * bl); g.stroke(); }
      }
      g.restore(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 3.2, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(160,180,210,0.7)'; g.lineWidth = 0.6; g.setLineDash([1.2, 1.2]); g.beginPath(); g.arc(0, 0, 2.2, 0, TAU); g.stroke();
    }));
    SP.petal = [0, 1].map((k) => mk(26, 26, 13, 13, (g) => {
      const c = k ? [248, 196, 214] : [252, 214, 226];
      felt(g, [[0, -9], [6, -4], [7, 4], [2, 9], [0, 6], [-2, 9], [-7, 4], [-6, -4]], c, { stitch: false, blur: 2, sy: 1, hi: 0.35 });
      g.strokeStyle = 'rgba(220,140,170,0.5)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 4); g.stroke();
    }));
    SP.spark = mk(40, 40, 20, 20, (g) => {
      const gr = g.createRadialGradient(0, 0, 1, 0, 0, 18); gr.addColorStop(0, 'rgba(255,250,210,0.95)'); gr.addColorStop(0.4, 'rgba(255,230,140,0.45)'); gr.addColorStop(1, 'rgba(255,220,120,0)');
      g.fillStyle = gr; g.fillRect(-20, -20, 40, 40);
      g.fillStyle = '#fff7cf'; g.beginPath(); const p = T.starPts(0, 0, 9, 2.6, 4, 0); g.moveTo(p[0][0], p[0][1]); p.forEach((q) => g.lineTo(q[0], q[1])); g.fill();
    });
    SP.bubble = mk(60, 60, 30, 30, (g) => {
      const gr = g.createRadialGradient(-6, -6, 2, 0, 0, 24); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(0.8, 'rgba(220,235,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0.5)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fill();
      for (let i = 0; i < 6; i++) { g.strokeStyle = `hsla(${i * 60 + 10},80%,72%,0.55)`; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 22.5, i * 1.05, i * 1.05 + 0.9); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(-9, -10, 5, 3, -0.7, 0, TAU); g.fill();
      g.beginPath(); g.arc(9, 9, 1.8, 0, TAU); g.fill();
    });
    SP.mist = DYE_HUES.map((h) => mk(80, 80, 40, 40, (g) => {
      const c = U.hsl(h, 80, 78); const gr = g.createRadialGradient(0, 0, 2, 0, 0, 38);
      gr.addColorStop(0, U.rgba(c, 0.6)); gr.addColorStop(0.6, U.rgba(c, 0.25)); gr.addColorStop(1, U.rgba(c, 0)); g.fillStyle = gr; g.fillRect(-40, -40, 80, 80);
    }));
    SP.soft = mk(80, 80, 40, 40, (g) => { const gr = g.createRadialGradient(0, 0, 2, 0, 0, 38); gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-40, -40, 80, 80); });
    SP.glow = mk(100, 100, 50, 50, (g) => { const gr = g.createRadialGradient(0, 0, 2, 0, 0, 48); gr.addColorStop(0, 'rgba(255,226,150,0.9)'); gr.addColorStop(0.35, 'rgba(255,214,130,0.35)'); gr.addColorStop(1, 'rgba(255,210,120,0)'); g.fillStyle = gr; g.fillRect(-50, -50, 100, 100); });
    SP.wisp = mk(60, 20, 30, 10, (g) => { g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-24, (i - 2) * 1.6); g.bezierCurveTo(-8, -6 + i * 2, 8, 6 - i * 2, 24, (i - 2) * 1.2); g.stroke(); } });
  }

  // ---------- 空の雲・虹の渦・霧 ----------
  function buildSky() {
    const cloudSprite = (seed, w, h, n) => mk(w + 80, h + 80, (w + 80) / 2, (h + 80) / 2, (g) => {
      const rnd = U.mkRng(seed); const cs = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1); const x = (t - 0.5) * w * 0.82 + (rnd() - 0.5) * 30; const top = Math.sin(t * Math.PI);
        const r = (h * 0.28 + top * h * 0.22) * (0.8 + rnd() * 0.35); cs.push([x, h * 0.18 - top * h * 0.22 + (rnd() - 0.5) * 16, r]);
      }
      for (let i = 0; i < n * 0.6; i++) cs.push([(rnd() - 0.5) * w * 0.8, h * 0.24 + rnd() * 10, h * 0.2 + rnd() * h * 0.12]);
      T.cotton(g, cs, [252, 252, 252], { rnd, shade: [200, 214, 232], fib: 0.8, fuzz: 1.2, blur: 22 });
    });
    SP.clouds = [cloudSprite(1, 420, 170, 9), cloudSprite(2, 520, 190, 11), cloudSprite(3, 300, 130, 7), cloudSprite(4, 360, 140, 8), cloudSprite(5, 260, 110, 6)];
    // 虹の渦（色つき／くすみ）
    const swirlSprite = (x0, y0, w, h, build, sat, light, count, seed) => mk(w, h, -x0, -y0, (g) => {
      const rnd = U.mkRng(seed); build(g, rnd, T.pastelRainbow(sat, light), count);
    });
    const leftSwirl = (g, rnd, colorFn, count) => {
      const sp = T.spiral(150, 470, 300, 30, -3.6, 1.6, 320, 1);
      T.roving(g, sp, { rnd, colorFn, count, lw: 5, widthFn: (t) => U.lerp(150, 60, t) });
      T.roving(g, sp, { rnd, colorFn: (u, r) => `rgba(255,255,255,${(0.05 + r() * 0.08).toFixed(2)})`, count: count * 0.3, lw: 2, widthFn: (t) => U.lerp(140, 50, t) });
    };
    const rightSwirl1 = (g, rnd, colorFn, count) => {
      const sp = T.spiral(1300, 156, 170, 26, 1.2, 1.45, 280, 0.95);
      T.roving(g, sp, { rnd, colorFn, count, lw: 4.5, widthFn: (t) => U.lerp(120, 46, t) });
      T.roving(g, sp, { rnd, colorFn: (u, r) => `rgba(255,255,255,${(0.05 + r() * 0.08).toFixed(2)})`, count: count * 0.3, lw: 2, widthFn: (t) => U.lerp(110, 40, t) });
    };
    const rightSwirl2 = (g, rnd, colorFn, count) => {
      const sp = T.spiral(1322, 452, 168, 22, 0.6, 1.55, 280, 1);
      const tail = []; for (let i = 0; i < 60; i++) { const t = i / 59; tail.push([1322 + 168 * Math.cos(0.6) + t * 60, 452 + 168 * Math.sin(0.6) + t * 260 - Math.sin(t * 3) * 20]); }
      const all = tail.reverse().concat(sp);
      T.roving(g, all, { rnd, colorFn, count, lw: 4.5, widthFn: (t) => U.lerp(130, 46, t) });
      T.roving(g, all, { rnd, colorFn: (u, r) => `rgba(255,255,255,${(0.05 + r() * 0.08).toFixed(2)})`, count: count * 0.3, lw: 2, widthFn: (t) => U.lerp(120, 40, t) });
    };
    SP.swirlL = [swirlSprite(-200, 110, 640, 620, leftSwirl, 75, 79, 5200, 11), swirlSprite(-200, 110, 640, 620, leftSwirl, 10, 91, 5200, 11)];
    SP.swirlR1 = [swirlSprite(1060, -80, 480, 460, rightSwirl1, 72, 80, 3800, 12), swirlSprite(1060, -80, 480, 460, rightSwirl1, 10, 91, 3800, 12)];
    SP.swirlR2 = [swirlSprite(1090, 230, 460, 600, rightSwirl2, 72, 80, 4200, 13), swirlSprite(1090, 230, 460, 600, rightSwirl2, 10, 91, 4200, 13)];
    // 手前の霧（左下・右下）：綿のかたまり＋虹色のロービング
    const fogL = (g, rnd, colorFn, count) => {
      const cs = []; for (let i = 0; i < 16; i++) { const t = i / 15; cs.push([-160 + t * 600, 1060 - Math.sin(t * Math.PI) * 40 + (rnd() - 0.5) * 40 - (1 - t) * 60, 50 + rnd() * 40 + (1 - t) * 40]); }
      T.cotton(g, cs, [246, 246, 248], { rnd, shade: [206, 210, 226], blur: 30, fib: 1.2, fuzz: 2 });
      const sp = T.spiral(40, 980, 150, 20, 2.8, 1.35, 240, 0.85);
      T.roving(g, sp, { rnd, colorFn, count: count * 0.5, lw: 5, widthFn: (t) => U.lerp(110, 40, t) });
      for (let k = 0; k < 2; k++) { const pts = []; for (let i = 0; i < 80; i++) { const t = i / 79; pts.push([-180 + t * 620, 1030 - k * 50 + Math.sin(t * 4 + k) * 30 - t * 30]); } T.roving(g, pts, { rnd, colorFn, count: count * 0.25, lw: 4, widthFn: (t) => 90 * (1 - t * 0.7) }); }
    };
    const fogR = (g, rnd, colorFn, count) => {
      const cs = []; for (let i = 0; i < 12; i++) { const t = i / 11; cs.push([1060 + t * 560, 1080 - t * 60 + (rnd() - 0.5) * 40, 50 + rnd() * 40 + t * 30]); }
      T.cotton(g, cs, [246, 246, 248], { rnd, shade: [206, 210, 226], blur: 30, fib: 1.2, fuzz: 2 });
      for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i < 90; i++) { const t = i / 89; pts.push([1020 + t * 600, 1080 - k * 46 - t * (160 + k * 30) + Math.sin(t * 3.4 + k * 1.3) * 46]); } T.roving(g, pts, { rnd, colorFn, count: count * 0.3, lw: 5, widthFn: (t) => 90 + t * 70 }); }
      const sp = T.spiral(1400, 900, 130, 20, 4.0, 1.2, 220, 0.9);
      T.roving(g, sp, { rnd, colorFn, count: count * 0.25, lw: 4.5, widthFn: (t) => U.lerp(100, 40, t) });
    };
    SP.fogL = [swirlSprite(-200, 760, 720, 360, fogL, 62, 82, 4400, 21), swirlSprite(-200, 760, 720, 360, fogL, 10, 92, 4400, 21)];
    SP.fogR = [swirlSprite(980, 740, 660, 380, fogR, 64, 80, 4400, 22), swirlSprite(980, 740, 660, 380, fogR, 10, 92, 4400, 22)];
    // 夜の星と月
    SP.skyStar = mk(30, 30, 15, 15, (g) => felt(g, T.starPts(0, 0, 9, 4.2, 5, -Math.PI / 2, 1), [255, 236, 170], { stitch: false, blur: 0, shadow: false, hi: 0.4 }));
    SP.moon = mk(180, 180, 90, 90, (g) => {
      const pts = []; for (let i = 0; i <= 40; i++) { const a = -Math.PI * 0.62 + (i / 40) * Math.PI * 1.24 + Math.PI; pts.push([Math.cos(a) * 60, Math.sin(a) * 60]); }
      for (let i = 40; i >= 0; i--) { const a = -Math.PI * 0.62 + (i / 40) * Math.PI * 1.24 + Math.PI; pts.push([Math.cos(a) * 46 + 26, Math.sin(a) * 52]); }
      felt(g, pts, [250, 232, 168], { inset: 5, stc: [214, 186, 110], blur: 12, shc: 'rgba(255,230,150,0.6)', sy: 0 });
    });
    SP.balloon = mk(120, 170, 60, 70, (g) => {
      const env = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; env.push([Math.cos(a) * 46, Math.sin(a) * 50 - (Math.sin(a) > 0 ? Math.sin(a) * 8 : 0)]); }
      const path = felt(g, env, [246, 214, 220], { inset: 5, stc: [255, 250, 250], blur: 8 });
      g.save(); g.clip(path); const cols = ['rgba(170,205,230,0.85)', 'rgba(245,225,150,0.85)', 'rgba(190,225,200,0.85)'];
      for (let i = -3; i <= 3; i++) { g.fillStyle = cols[(i + 3) % 3]; g.beginPath(); g.ellipse(i * 13, 0, 5, 52, 0, 0, TAU); g.fill(); }
      T.texFill(g, { x: -50, y: -55, w: 100, h: 110 }, 0.8); g.restore();
      g.strokeStyle = 'rgba(110,90,70,0.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-24, 38); g.lineTo(-11, 66); g.moveTo(24, 38); g.lineTo(11, 66); g.stroke();
      felt(g, T.rrectPts(-14, 64, 28, 20, 4), [190, 150, 110], { inset: 3, stc: [130, 95, 60], blur: 4 });
    });
    SP.kite = mk(80, 90, 40, 40, (g) => {
      const p = [[0, -34], [26, 0], [0, 40], [-26, 0]];
      const path = felt(g, p, [246, 190, 120], { inset: 4, stc: [255, 240, 220], blur: 5 });
      g.save(); g.clip(path); g.fillStyle = 'rgba(150,200,230,0.9)'; g.beginPath(); g.moveTo(0, -34); g.lineTo(26, 0); g.lineTo(0, 0); g.fill(); g.beginPath(); g.moveTo(0, 40); g.lineTo(-26, 0); g.lineTo(0, 0); g.fill(); g.restore();
    });
    SP.nest = mk(80, 50, 40, 25, (g) => {
      g.strokeStyle = 'rgba(150,110,70,0.9)'; for (let i = 0; i < 40; i++) { g.lineWidth = 1 + Math.random(); g.beginPath(); const a = Math.random() * 0.6; g.ellipse(0, 4, 26 - Math.random() * 6, 10 - Math.random() * 3, a - 0.3, 0.2, Math.PI - 0.2); g.stroke(); }
      felt(g, T.ellipsePts(0, 2, 24, 8, 30), [170, 128, 86], { stitch: false, blur: 3 });
    });
  }

  // ---------- 町の小物 ----------
  function buildTown() {
    const roofOr = [[226, 116, 64], [214, 104, 58], [232, 130, 78]];
    const rp = T.rpoly;
    const HD = [{ w: 46, h: 26, d: 16, gh: 18 }, { w: 58, h: 28, d: 18, gh: 20 }, { w: 44, h: 32, d: 15, gh: 17 }];
    SP.houseDim = HD;
    SP.house = [0, 1, 2].map((k) => mk(110, 100, 55, 82, (g) => {
      const { w, h, d, gh } = HD[k]; const L0 = -w / 2, R0 = w / 2, dy = d * 0.35;
      // 側面の壁と破風
      felt(g, rp([[R0, -h], [R0 + d, -h - dy], [R0 + d, -dy], [R0, 0]], 2), [216, 200, 176], { stitch: false, blur: 4, sy: 2, lo: 0.25 });
      felt(g, [[R0, -h], [R0 + d / 2, -h - gh - dy * 0.5], [R0 + d, -h - dy]], [222, 206, 182], { stitch: false, shadow: false, lo: 0.2 });
      // 正面の壁
      felt(g, rp([[L0, -h], [R0, -h], [R0, 0], [L0, 0]], 2.5), [242, 232, 212], { inset: 2.6, stc: [196, 176, 146], blur: 4, sy: 2, stw: 0.9, dash: [2.5, 2] });
      felt(g, rp([[-5, -15], [5, -15], [5, 0], [-5, 0]], 3), [156, 110, 80], { stitch: false, blur: 1, sy: 0.5 });
      for (const wx of [L0 + 5, R0 - 15]) felt(g, rp([[wx, -h + 6], [wx + 10, -h + 6], [wx + 10, -h + 15], [wx, -h + 15]], 2), [168, 196, 214], { stitch: false, blur: 1, sy: 0.5, hi: 0.4 });
      felt(g, rp([[R0 + d * 0.3, -h * 0.75], [R0 + d * 0.7, -h * 0.75 - 2], [R0 + d * 0.7, -h * 0.45 - 2], [R0 + d * 0.3, -h * 0.45]], 1.5), [160, 188, 206], { stitch: false, shadow: false });
      // 屋根（オレンジのフェルト）
      const ro = [[226, 118, 66], [214, 104, 58], [234, 132, 80]][k];
      felt(g, rp([[R0 + d / 2 + 1, -h - gh - dy * 0.5], [R0 + d + 4, -h - dy + 3], [R0 + d + 1, -h - dy + 5]], 1.5), U.mix(ro, [0, 0, 0], 0.18), { stitch: false, shadow: false });
      felt(g, rp([[L0 - 5, -h + 3], [R0 + 4, -h + 3], [R0 + d / 2 + 2, -h - gh - dy * 0.5], [L0 + d / 2 - 4, -h - gh - dy * 0.5]], 3), ro, { inset: 2.8, stc: [252, 210, 180], blur: 5, sy: 2, stw: 1, dash: [3, 2.5], hi: 0.3 });
      g.strokeStyle = 'rgba(150,60,30,0.22)'; g.lineWidth = 0.9; for (let i = 1; i < 4; i++) { const t = i / 4; g.beginPath(); g.moveTo(L0 - 5 + (d / 2 + 1) * t, -h + 3 - (gh + dy * 0.5 + 3) * t); g.lineTo(R0 + 4 + (d / 2 - 2) * t, -h + 3 - (gh + dy * 0.5 + 3) * t); g.stroke(); }
    }));
    SP.roofSnow = [0, 1, 2].map((k) => mk(110, 100, 55, 82, (g) => {
      const { w, h, d, gh } = HD[k]; const L0 = -w / 2, R0 = w / 2, dy = d * 0.35; const top = -h - gh - dy * 0.5;
      const pts = [[L0 + d / 2 - 5, top - 2], [R0 + d / 2 + 3, top - 2], [R0 + d + 5, -h - dy + 2]];
      for (let i = 0; i <= 8; i++) { const t = i / 8; const x = U.lerp(R0 + 3, L0 - 4, t); pts.push([x, -h - 2 - gh * 0.25 + (i % 2) * 4]); }
      felt(g, pts, [252, 253, 255], { stitch: false, blur: 3, sy: 1, hi: 0.4, lo: 0.1 });
    }));
    SP.windowGlow = mk(30, 30, 15, 15, (g) => { const gr = g.createRadialGradient(0, 0, 1, 0, 0, 14); gr.addColorStop(0, 'rgba(255,224,140,1)'); gr.addColorStop(0.45, 'rgba(255,214,120,0.6)'); gr.addColorStop(1, 'rgba(255,200,100,0)'); g.fillStyle = gr; g.fillRect(-15, -15, 30, 30); });
    const greens = [[110, 150, 78], [128, 166, 88], [96, 138, 72], [150, 176, 96], [84, 124, 74]];
    SP.tree = [];
    for (let k = 0; k < 8; k++) {
      const rnd = U.mkRng(900 + k * 7); const c = greens[k % greens.length];
      SP.tree.push(mk(90, 120, 45, 104, (g) => {
        if (k < 5) {
          g.fillStyle = '#7a5a44'; g.fillRect(-3, -16, 6, 16);
          const cs = k % 2 ? [[0, -40, 22], [-12, -28, 16], [12, -26, 16]] : [[0, -36, 24]];
          if (k === 4) cs.push([0, -62, 16]);
          woolCloud(g, cs, c, { rnd, shade: U.mix(c, [40, 60, 50], 0.45), lightAmt: 0.35, fib: 1.2, fuzz: 0.8 });
        } else {
          g.fillStyle = '#6a4e3c'; g.fillRect(-3, -10, 6, 10);
          const cc = U.mix(c, [40, 80, 60], 0.35);
          for (let i = 0; i < 3; i++) { const y = -10 - i * 18, w = 22 - i * 5; felt(g, [[-w, y], [0, y - 34 + i * 4], [w, y]], U.mix(cc, [255, 255, 255], i * 0.06), { inset: 2.5, stc: U.mix(cc, [255, 255, 255], 0.35), blur: 3, sy: 1, stw: 1 }); }
        }
      }));
    }
    SP.treeSnow = [0, 1].map((k) => mk(90, 120, 45, 104, (g) => {
      if (k === 0) { felt(g, [[-20, -50], [-8, -60], [8, -61], [20, -50], [12, -46], [0, -49], [-12, -46]], [252, 253, 255], { stitch: false, blur: 2, sy: 1 }); }
      else { felt(g, [[-10, -58], [0, -70], [10, -58], [0, -55]], [252, 253, 255], { stitch: false, blur: 2, sy: 1 }); felt(g, [[-14, -40], [-4, -50], [10, -40], [0, -37]], [252, 253, 255], { stitch: false, blur: 2 }); }
    }));
    SP.flower = DYE_HUES.concat([0, 60]).map((h, i) => mk(24, 24, 12, 12, (g) => {
      const c = i >= DYE_HUES.length ? (i === DYE_HUES.length ? [255, 255, 255] : [255, 236, 140]) : U.hsl(h, 70, 72);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2; g.fillStyle = U.rgba(c); g.beginPath(); g.ellipse(Math.cos(a) * 4.6, Math.sin(a) * 4.6, 3.9, 3.1, a, 0, TAU); g.fill(); g.strokeStyle = U.rgba(U.mix(c, [80, 60, 60], 0.3), 0.6); g.lineWidth = 0.5; g.stroke(); }
      g.fillStyle = '#f6c84c'; g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(-1.4, -1.4, 1.6, 0, TAU); g.fill();
    }));
    SP.sprout = mk(20, 24, 10, 20, (g) => {
      g.strokeStyle = '#5e8f45'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -10); g.stroke();
      g.fillStyle = '#86b95a'; g.beginPath(); g.ellipse(-4, -11, 4.5, 2.4, -0.5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(4, -12, 4.5, 2.4, 0.5, 0, TAU); g.fill();
    });
    SP.leaf = mk(20, 24, 10, 20, (g) => { g.strokeStyle = '#5e8f45'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -9); g.stroke(); g.fillStyle = '#79ad52'; g.beginPath(); g.ellipse(-3, -6, 3.6, 1.8, -0.6, 0, TAU); g.fill(); g.beginPath(); g.ellipse(3, -7, 3.6, 1.8, 0.6, 0, TAU); g.fill(); });
    SP.snowBlob = [0, 1, 2].map((k) => mk(100, 60, 50, 30, (g) => {
      const rnd = U.mkRng(70 + k); const pts = []; for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; const r = 1 + (rnd() - 0.5) * 0.3; pts.push([Math.cos(a) * 40 * r, Math.sin(a) * 20 * r]); }
      g.save(); g.shadowColor = 'rgba(120,140,180,0.35)'; g.shadowBlur = 5 * T.getScale(); g.shadowOffsetY = 2 * T.getScale();
      const gr = g.createRadialGradient(-8, -6, 2, 0, 0, 42); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#f4f7fc'); gr.addColorStop(1, '#e2e9f4');
      g.fillStyle = gr; g.fill(smoothPath(pts)); g.restore();
      g.save(); g.clip(smoothPath(pts)); T.texFill(g, { x: -50, y: -30, w: 100, h: 60 }, 0.6); g.restore();
    }));
    SP.wetBlob = mk(100, 60, 50, 30, (g) => { const gr = g.createRadialGradient(0, 0, 2, 0, 0, 44); gr.addColorStop(0, 'rgba(40,80,90,0.5)'); gr.addColorStop(0.7, 'rgba(40,80,90,0.25)'); gr.addColorStop(1, 'rgba(40,80,90,0)'); g.save(); g.scale(1, 0.5); g.fillStyle = gr; g.fillRect(-50, -60, 100, 120); g.restore(); });
    SP.puddle = mk(100, 50, 50, 25, (g) => {
      const pts = T.ellipsePts(0, 0, 40, 14, 36);
      felt(g, pts, [158, 196, 222], { stitch: false, blur: 2, sy: 1, hi: 0.45, lo: 0.1 });
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2; g.beginPath(); g.ellipse(-8, -3, 20, 5, -0.05, 3.5, 5.2); g.stroke();
      stitch(g, smoothPath(T.insetPoly(pts, 3)), 'rgba(110,150,180,0.8)', 1, [3, 2.5]);
    });
    SP.snowman = mk(60, 80, 30, 70, (g) => {
      const rnd = U.mkRng(31);
      wool(g, 0, -16, 16, [252, 253, 255], { rnd, shade: [190, 205, 230], fuzz: 0.6 }); wool(g, 0, -42, 12, [252, 253, 255], { rnd, shade: [190, 205, 230], fuzz: 0.6 });
      g.fillStyle = '#333'; g.beginPath(); g.arc(-4, -45, 1.5, 0, TAU); g.arc(4, -45, 1.5, 0, TAU); g.fill();
      g.fillStyle = '#f08a3c'; g.beginPath(); g.moveTo(0, -42); g.lineTo(8, -40); g.lineTo(0, -39); g.fill();
      felt(g, T.rrectPts(-10, -64, 20, 12, 3), [220, 90, 90], { stitch: false, blur: 2 });
      g.strokeStyle = '#7a5a44'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-14, -22); g.lineTo(-26, -30); g.moveTo(14, -22); g.lineTo(26, -32); g.stroke();
    });
  }

  function buildHint() {
    // 指さしの手（フェルト）
    SP.hintHand = mk(90, 120, 30, 12, (g) => {
      const c = [255, 250, 244];
      felt(g, T.rrectPts(-9, -6, 18, 52, 9), c, { inset: 3, stc: [200, 170, 160], blur: 6, sy: 3 });
      felt(g, T.rrectPts(-16, 30, 52, 56, 22), c, { inset: 4, stc: [200, 170, 160], blur: 8, sy: 4 });
      felt(g, T.rrectPts(-26, 44, 18, 30, 9), c, { inset: 2.5, stc: [200, 170, 160], blur: 4, sy: 2 });
      g.fillStyle = 'rgba(240,160,170,0.35)'; g.beginPath(); g.ellipse(10, 60, 10, 7, 0, 0, TAU); g.fill();
    });
  }
  SP.headOf = {};
  SP.build = async function (onStep) {
    const steps = [T.initFibers, buildHint, buildPuffs, () => { for (const k in TYPES) SP.headOf[k] = headSprite(TYPES[k]); }, buildBarber, buildScissors, buildTools, buildChair, buildSalon, buildPrecip, buildSky, buildTown];
    for (let i = 0; i < steps.length; i++) { steps[i](); if (onStep) onStep((i + 1) / steps.length); await new Promise((r) => setTimeout(r, 0)); }
  };
  SP.headSprite = headSprite;
})();
