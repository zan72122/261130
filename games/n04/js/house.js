// お菓子の家：クッキーの壁・キャンディの柱・グミの屋根・チョコの扉
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math, TAU = N4.TAU;
  const Piece = () => N4.Piece;

  const H = (N4.house = {
    C: { x: 905, y: 905 },
    hs: 1,
    hsT: 1,
    faces: {},
    faceList: [],
    tiles: [],
    extra: [],
    stack: [],
    stackAng: 0,
    stackV: 0,
    pillars: [],
    door: null,
    drizzle: [],
    mat0: 1,
    matRatio: 1,
    matDirty: true,
    shake: 0,
    lastRepair: {},
  });

  const TEX = 2;
  const ROOF = {
    EL: [-425, -458], EC: [8, -424], ER: [478, -460],
    TL: [-245, -650], TM: [28, -728], TR: [292, -672],
    CL: [-462, -580], CR: [512, -600], CM: [14, -588],
    band: 30,
  };
  H.ROOF = ROOF;

  // ---------- 座標変換 ----------
  H.toLocal = (sx, sy) => [(sx - H.C.x) / H.hs, (sy - H.C.y) / H.hs];
  H.toScreen = (hx, hy) => [H.C.x + hx * H.hs, H.C.y + hy * H.hs];
  H.apply = (x) => {
    x.translate(H.C.x, H.C.y);
    x.scale(H.hs, H.hs);
  };
  function makeFace(id, O, U, W, Ht) {
    const f = {
      id, O, UX: [U[0] / W, U[1] / W], W, H: Ht,
      slab: N4.canvas(W * TEX, Ht * TEX),
      hole: N4.canvas(W * TEX, Ht * TEX),
      drip: N4.canvas(W * TEX, Ht * TEX),
      interior: N4.canvas(W * TEX, Ht * TEX),
      gw: M.ceil(W / 10), gh: M.ceil(Ht / 10),
      pieces: [], heads: [], wet: 0, shade: 0, holes: [],
    };
    f.grid = new Uint8Array(f.gw * f.gh).fill(1);
    f.toFace = (hx, hy) => {
      const fx = (hx - f.O[0]) / f.UX[0];
      return [fx, hy - f.O[1] - fx * f.UX[1]];
    };
    f.toLocal = (fx, fy) => [f.O[0] + fx * f.UX[0], f.O[1] + fx * f.UX[1] + fy];
    f.apply = (x) => x.transform(f.UX[0], f.UX[1], 0, 1, f.O[0], f.O[1]);
    f.ctx = (cv) => {
      const x = cv.getContext('2d');
      x.setTransform(TEX, 0, 0, TEX, 0, Ht * TEX);
      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = 1;
      return x;
    };
    f.inside = (fx, fy, m) => fx >= -(m || 0) && fx <= W + (m || 0) && fy <= (m || 0) && fy >= -Ht - (m || 0);
    f.solid = (fx, fy) => {
      const gx = (fx / 10) | 0, gy = ((fy + Ht) / 10) | 0;
      if (gx < 0 || gy < 0 || gx >= f.gw || gy >= f.gh) return false;
      return f.grid[gy * f.gw + gx] === 1;
    };
    return f;
  }

  H.baselineY = (sx) => {
    const P = H.toScreen(-350, -77), R = H.toScreen(375, -60);
    if (sx <= P[0]) return P[1];
    if (sx >= R[0]) return R[1];
    if (sx <= H.C.x) return N4.lerp(P[1], H.C.y, (sx - P[0]) / (H.C.x - P[0]));
    return N4.lerp(H.C.y, R[1], (sx - H.C.x) / (R[0] - H.C.x));
  };
  // 家の足もと（平面）付近か
  H.footprintNear = (sx, sy, m) => {
    const P = H.toScreen(-350, -77), R = H.toScreen(375, -60), B = H.toScreen(25, -137);
    const C = [H.C.x, H.C.y];
    if (sx < P[0] - m || sx > R[0] + m) return false;
    if (sy > H.baselineY(sx) + m) return false;
    const backY = sx < B[0] ? N4.lerp(P[1], B[1], (sx - P[0]) / (B[0] - P[0])) : N4.lerp(B[1], R[1], (sx - B[0]) / (R[0] - B[0]));
    return sy > backY - m - 40;
  };

  // ---------- 屋根の形 ----------
  function rowPts(t) {
    const L = N4.qb(ROOF.EL, ROOF.CL, ROOF.TL, t);
    const R = N4.qb(ROOF.ER, ROOF.CR, ROOF.TR, t);
    const Mi = N4.qb(ROOF.EC, ROOF.CM, ROOF.TM, t);
    const q = N4.qThrough(L, Mi, R);
    return { L, R, Mi, c: q.c, sm: q.s };
  }
  const TOPT = 0.86;
  function subQ(a, c, b, t) { return { c: [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], e: N4.qb(a, c, b, t) }; }
  function roofPath(x, grow) {
    const g = grow || 0;
    const L = subQ(ROOF.EL, ROOF.CL, ROOF.TL, TOPT), R = subQ(ROOF.ER, ROOF.CR, ROOF.TR, TOPT);
    const top = rowPts(TOPT);
    x.moveTo(ROOF.EL[0] - g, ROOF.EL[1] + g);
    x.quadraticCurveTo(L.c[0] - g, L.c[1], L.e[0] - g * 0.5, L.e[1] - g);
    x.quadraticCurveTo(top.c[0], top.c[1] - g, R.e[0] + g * 0.5, R.e[1] - g);
    x.quadraticCurveTo(R.c[0] + g, R.c[1], ROOF.ER[0] + g, ROOF.ER[1] + g);
    const eave = N4.qThrough(ROOF.EL, ROOF.EC, ROOF.ER);
    x.lineTo(ROOF.ER[0] + g, ROOF.ER[1] + ROOF.band + g);
    x.quadraticCurveTo(eave.c[0], eave.c[1] + ROOF.band + g, ROOF.EL[0] - g, ROOF.EL[1] + ROOF.band + g);
    x.closePath();
  }
  H.roofPath = roofPath;
  const BOARD = { x0: -500, y0: -780, w: 1020, h: 410 };
  function inRoofPoly(hx, hy) {
    const c = H.bctx || (H.bctx = N4.canvas(4, 4).getContext('2d'));
    c.beginPath();
    roofPath(c, 0);
    return c.isPointInPath(hx, hy);
  }
  H.inRoofPoly = inRoofPoly;

  // ---------- 初期化 ----------
  H.init = function () {
    const F = makeFace('F', [-350, -77], [350, 77], 420, 440);
    const R = makeFace('R', [0, 0], [375, -60], 400, 440);
    H.faces = { F, R };
    H.faceList = [F, R];
    paintSlab(F);
    paintSlab(R);
    paintInterior(F);
    paintInterior(R);
    // 扉の穴
    const door = (H.door = { u0: 192, u1: 352, h: 226, open: 0.86, openT: 0.86, bites: [], dirty: true, melt: 0, wob: 0 });
    cutShape(F, (x) => doorPath(x, 0), { rim: false, keepGrid: false, noGlow: true });
    // 壁のクッキー
    const rnd = N4.srand(31);
    const rows = [-50, -130, -210, -290, -370];
    for (const fy of rows) {
      for (const fx of [32, 116, 194, 272, 350]) addWall(R, 'cookie', fx, fy + (rnd() - 0.5) * 3, fx === 32 ? 33 : 35);
      for (const fx of [48, 128]) addWall(F, 'cookie', fx, fy, 34);
      addWall(F, 'cookie', 392, fy, 28);
    }
    for (const fx of [222, 300]) addWall(F, 'cookie', fx, -376, 33);
    for (const f of H.faceList) for (const p of f.pieces) p.rot = rnd() * TAU;
    // 柱（キャンディケイン）
    H.pillars = [makePillar(F, 100, 372, 0), makePillar(F, 392, 436, 1)];
    // 屋根
    buildRoof(rnd);
    // チョコのたれ（軒）
    for (let i = 0; i < 26; i++) H.drizzle.push({ s: (i + 0.5) / 26, len: 3 + rnd() * 6, base: 3 + rnd() * 6, ph: rnd() * TAU });
    H.mat0 = computeMaterial();
    H.matDirty = false;
  };

  function addWall(face, kind, fx, fy, r) {
    const p = new (Piece())(kind, { r });
    p.attach = face.id;
    p.fx = fx;
    p.fy = fy;
    face.pieces.push(p);
    return p;
  }

  function doorPath(x, inset) {
    const d = H.door;
    const u0 = d.u0 + inset, u1 = d.u1 - inset;
    const r = (u1 - u0) / 2;
    x.moveTo(u0, 0);
    x.lineTo(u0, -d.h);
    x.arc(u0 + r, -d.h, r, M.PI, 0);
    x.lineTo(u1, 0);
    x.closePath();
  }

  function buildRoof(rnd) {
    const rowsT = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95];
    let ci = 0;
    for (let k = 0; k < rowsT.length; k++) {
      const rp = rowPts(rowsT[k]);
      // 長さ
      const N = 40;
      const pts = [];
      let len = 0;
      let prev = rp.L;
      for (let i = 0; i <= N; i++) {
        const q = N4.qb(rp.L, rp.c, rp.R, i / N);
        if (i) len += M.hypot(q[0] - prev[0], q[1] - prev[1]);
        pts.push([q[0], q[1], len, i / N]);
        prev = q;
      }
      const top = k === rowsT.length - 1;
      const sp = top ? 60 : 64;
      const n = M.max(4, M.round(len / sp) + 1);
      const odd = k % 2 === 1;
      const targets = [];
      const jit = () => (rnd() - 0.5) * 0.35;
      if (!odd) for (let i = 0; i < n; i++) targets.push(N4.clamp((i + (i > 0 && i < n - 1 ? jit() : 0)) / (n - 1), 0, 1) * len);
      else {
        targets.push(0);
        for (let i = 0; i < n - 1; i++) targets.push(N4.clamp((i + 0.5 + jit()) / (n - 1), 0, 1) * len);
        targets.push(len);
      }
      const rowTiles = [];
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        let j = 1;
        while (j < pts.length - 1 && pts[j][2] < target) j++;
        const a = pts[j - 1], b = pts[j];
        const f = (target - a[2]) / M.max(1e-6, b[2] - a[2]);
        const s = N4.lerp(a[3], b[3], f);
        const pos = N4.qb(rp.L, rp.c, rp.R, s);
        const d = N4.qbd(rp.L, rp.c, rp.R, s);
        const gum = top || rnd() < 0.24;
        const p = new (Piece())(gum ? 'gum' : 'disc', {
          r: gum ? (top ? 32 : 30) : 41 + rnd() * 4,
          color: gum ? N4.COL.gum[(ci + k) % N4.COL.gum.length] : N4.COL.disc[(ci * 7 + k * 3) % N4.COL.disc.length],
        });
        ci++;
        p.attach = 'roof';
        p.lx = pos[0];
        p.ly = pos[1] + (gum ? -8 : 4);
        p.rot = M.atan2(d[1], d[0]) * 0.8 + (rnd() - 0.5) * 0.3;
        p.row = k;
        p.sdist = M.abs(s - rp.sm);
        p.loose = 0;
        p.wob = 0;
        p.wobV = 0;
        p.home = true;
        // はじめは少し欠けている（未完成）
        if (k > 0 && i > 0 && i < targets.length - 1 && rnd() < (top ? 0.25 : 0.09)) p.missing = true;
        rowTiles.push(p);
      }
      rowTiles.sort((a, b) => b.sdist - a.sdist);
      for (const p of rowTiles) H.tiles.push(p);
    }
    // 屋根板
    H.board = N4.canvas(BOARD.w * TEX, BOARD.h * TEX);
    const x = boardCtx();
    x.save();
    x.beginPath();
    roofPath(x, -16);
    x.clip();
    x.fillStyle = N4.pattern(x, 'cookie');
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillRect(0, 0, H.board.width, H.board.height);
    x.restore();
    const g = x.createLinearGradient(0, -760, 0, -420);
    g.addColorStop(0, 'rgba(110,60,25,0.42)');
    g.addColorStop(1, 'rgba(110,60,25,0.3)');
    x.fillStyle = g;
    x.fillRect(BOARD.x0, BOARD.y0, BOARD.w, BOARD.h);
    x.restore();
    x.save();
    // 軒の厚み
    const eave = N4.qThrough(ROOF.EL, ROOF.EC, ROOF.ER);
    x.beginPath();
    x.moveTo(ROOF.EL[0], ROOF.EL[1]);
    x.quadraticCurveTo(eave.c[0], eave.c[1], ROOF.ER[0], ROOF.ER[1]);
    x.lineTo(ROOF.ER[0], ROOF.ER[1] + ROOF.band);
    x.quadraticCurveTo(eave.c[0], eave.c[1] + ROOF.band, ROOF.EL[0], ROOF.EL[1] + ROOF.band);
    x.closePath();
    x.fillStyle = N4.pattern(x, 'cookie');
    x.fill();
    x.fillStyle = 'rgba(255,225,170,0.22)';
    x.fill();
    x.strokeStyle = 'rgba(255,225,170,0.6)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(ROOF.EL[0], ROOF.EL[1] + 1);
    x.quadraticCurveTo(eave.c[0], eave.c[1] + 1, ROOF.ER[0], ROOF.ER[1] + 1);
    x.stroke();
    x.restore();
    // ぼろっとした縁
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = '#000';
    const rr = N4.srand(8);
    for (let i = 0; i < 60; i++) {
      const t = i / 59;
      const q = N4.qb(ROOF.EL, eave.c, ROOF.ER, t);
      x.beginPath();
      x.arc(q[0], q[1] + ROOF.band + 2, 2 + rr() * 4, 0, TAU);
      x.fill();
    }
    x.globalCompositeOperation = 'source-over';
    N4.texturize(x, 0.6, 'paper');
    H.boardGrid = new Uint8Array(M.ceil(BOARD.w / 10) * M.ceil(BOARD.h / 10)).fill(1);
    H.boardHoles = [];
  }
  function boardCtx() {
    const x = H.board.getContext('2d');
    x.setTransform(TEX, 0, 0, TEX, -BOARD.x0 * TEX, -BOARD.y0 * TEX);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    return x;
  }
  function boardSolid(hx, hy) {
    const gw = M.ceil(BOARD.w / 10);
    const gx = ((hx - BOARD.x0) / 10) | 0, gy = ((hy - BOARD.y0) / 10) | 0;
    if (gx < 0 || gy < 0 || gx >= gw || gy >= M.ceil(BOARD.h / 10)) return false;
    return H.boardGrid[gy * gw + gx] === 1 && inRoofPoly(hx, hy);
  }

  // ---------- 壁の絵 ----------
  function paintSlab(f) {
    const x = f.ctx(f.slab);
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = N4.pattern(x, 'cookie');
    x.fillRect(0, 0, f.slab.width, f.slab.height);
    x.restore();
    const g = x.createLinearGradient(0, -f.H, 0, 0);
    g.addColorStop(0, 'rgba(255,225,180,0.22)');
    g.addColorStop(1, 'rgba(140,80,30,0.18)');
    x.fillStyle = g;
    x.fillRect(0, -f.H, f.W, f.H);
    // 端の細長いクッキー
    const strip = (u0, w) => {
      for (let k = 0; k < 7; k++) {
        const y0 = -f.H + k * 64 + 2;
        x.fillStyle = 'rgba(120,70,30,0.35)';
        x.beginPath();
        N4.rr(x, u0 + 1.5, y0 + 2.5, w, 60, w / 2);
        x.fill();
        x.fillStyle = '#d39a5a';
        x.beginPath();
        N4.rr(x, u0, y0, w, 60, w / 2);
        x.fill();
        x.fillStyle = 'rgba(255,230,190,0.35)';
        x.beginPath();
        N4.rr(x, u0 + 2, y0 + 3, w * 0.35, 54, w * 0.2);
        x.fill();
      }
    };
    if (f.id === 'R') strip(f.W - 22, 22);
    else strip(0, 20);
    // 下のふち
    x.fillStyle = 'rgba(110,60,25,0.25)';
    x.fillRect(0, -6, f.W, 6);
    N4.texturize(x, 0.5, 'paper');
  }
  function paintInterior(f) {
    const x = f.ctx(f.interior);
    const g = x.createLinearGradient(0, -f.H, 0, 0);
    g.addColorStop(0, '#2e1a10');
    g.addColorStop(0.7, '#4a2c1a');
    g.addColorStop(1, '#6a4428');
    x.fillStyle = g;
    x.fillRect(0, -f.H, f.W, f.H);
    // 壁紙のしま
    x.fillStyle = 'rgba(255,200,160,0.05)';
    for (let u = 0; u < f.W; u += 26) x.fillRect(u, -f.H, 10, f.H);
    // 床
    x.fillStyle = '#7a5134';
    x.fillRect(0, -26, f.W, 26);
    x.fillStyle = 'rgba(255,220,180,0.1)';
    for (let u = 0; u < f.W; u += 40) x.fillRect(u, -26, 2, 26);
    if (f.id === 'R') {
      // テーブルとキャンディランプ
      x.fillStyle = '#8e5f3d';
      x.fillRect(150, -112, 120, 12);
      x.fillRect(160, -100, 10, 74);
      x.fillRect(250, -100, 10, 74);
      x.fillStyle = '#f5d36b';
      x.beginPath();
      x.arc(210, -140, 22, 0, TAU);
      x.fill();
      x.fillStyle = 'rgba(255,240,180,0.25)';
      x.beginPath();
      x.arc(210, -140, 50, 0, TAU);
      x.fill();
      // ハートの額
      x.fillStyle = '#a57449';
      x.fillRect(290, -300, 70, 60);
      x.fillStyle = '#f49ab3';
      x.save();
      x.translate(325, -270);
      x.beginPath();
      N4.art.heartPath(x, 18, 0);
      x.fill();
      x.restore();
      // 棚とびん
      x.fillStyle = '#8e5f3d';
      x.fillRect(30, -240, 120, 8);
      const jc = ['#f4a6b8', '#a6d27c', '#f5d46b'];
      for (let i = 0; i < 3; i++) {
        x.fillStyle = 'rgba(220,240,255,0.35)';
        x.fillRect(40 + i * 36, -282, 26, 42);
        x.fillStyle = jc[i];
        x.fillRect(43 + i * 36, -265, 20, 24);
      }
      // まるい窓（外の光）
      x.fillStyle = '#9cc8e0';
      x.beginPath();
      x.arc(110, -340, 30, 0, TAU);
      x.fill();
      x.strokeStyle = '#8e5f3d';
      x.lineWidth = 6;
      x.stroke();
    } else {
      // ベッドとマシュマロ枕
      x.fillStyle = '#8e5f3d';
      x.fillRect(20, -90, 150, 64);
      x.fillStyle = '#f6b4c6';
      x.fillRect(24, -106, 142, 30);
      x.fillStyle = '#fffaf3';
      x.beginPath();
      N4.rr(x, 30, -126, 46, 26, 12);
      x.fill();
      // カーテン（扉の内側）
      const flaps = [[196, 32, '#5e3820'], [226, 26, '#704529'], [300, 26, '#684026'], [326, 28, '#583420']];
      for (const fl of flaps) {
        x.fillStyle = fl[2];
        x.beginPath();
        x.moveTo(fl[0], -300);
        x.quadraticCurveTo(fl[0] + fl[1] * 0.6, -150, fl[0] + 2, -18);
        x.lineTo(fl[0] + fl[1], -18);
        x.quadraticCurveTo(fl[0] + fl[1] * 1.3, -160, fl[0] + fl[1], -300);
        x.closePath();
        x.fill();
      }
      x.fillStyle = '#5a3a26';
      x.fillRect(192, -26, 160, 26);
    }
    // ふちの暗さ
    const v = x.createLinearGradient(0, 0, f.W, 0);
    v.addColorStop(0, 'rgba(20,10,5,0.35)');
    v.addColorStop(0.2, 'rgba(20,10,5,0)');
    v.addColorStop(0.8, 'rgba(20,10,5,0)');
    v.addColorStop(1, 'rgba(20,10,5,0.35)');
    x.fillStyle = v;
    x.fillRect(0, -f.H, f.W, f.H);
    N4.texturize(x, 0.4, 'paper');
  }

  // 壁に穴をあける（shapeFn は面ローカル座標でパスを作る）
  function cutShape(f, shapeFn, opt) {
    opt = opt || {};
    let x = f.ctx(f.slab);
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = '#000';
    x.beginPath();
    shapeFn(x);
    x.fill();
    if (opt.rim !== false) {
      x.globalCompositeOperation = 'source-atop';
      x.strokeStyle = '#f2d39e';
      x.lineWidth = 5;
      x.beginPath();
      shapeFn(x);
      x.stroke();
      x.strokeStyle = 'rgba(150,90,40,0.5)';
      x.lineWidth = 9;
      x.globalAlpha = 0.4;
      x.beginPath();
      shapeFn(x);
      x.stroke();
    }
    if (!opt.noGlow) {
      x = f.ctx(f.hole);
      x.fillStyle = '#ffcf7c';
      x.beginPath();
      shapeFn(x);
      x.fill();
    }
    x = f.ctx(f.drip);
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = '#000';
    x.beginPath();
    shapeFn(x);
    x.fill();
  }
  function clearGrid(f, cx, cy, r) {
    for (let gy = 0; gy < f.gh; gy++)
      for (let gx = 0; gx < f.gw; gx++) {
        const px = gx * 10 + 5, py = gy * 10 + 5 - f.H;
        if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) f.grid[gy * f.gw + gx] = 0;
      }
  }

  // ---------- 柱 ----------
  function makePillar(F, u, L, idx) {
    const pos = F.toLocal(u, 0);
    return { face: F, u, hx: pos[0] - 4, hy: pos[1] + 12, L, L0: L, hook: true, gloss: [], licks: 0, bend: 0, bendV: 0, dirty: true, spr: null, idx, bites: 0, held: false, sq: 0 };
  }
  const PW = 23, HR = 46;
  function buildPillar(pl) {
    const S = N4.art.SPR;
    const pad = 14;
    const w = HR * 2 + PW * 2 + pad * 2, h = pl.L0 + PW + pad * 2 + 10;
    const cw = M.ceil(w * S), ch = M.ceil(h * S);
    const c = pl.spr && pl.spr.width === cw ? pl.spr : N4.canvas(cw, ch);
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, cw, ch);
    // 原点：柱の根元
    const ox = HR + PW + pad, oy = h - pad;
    x.setTransform(S, 0, 0, S, ox * S, oy * S);
    pl.ox = ox; pl.oy = oy; pl.w = w; pl.h = h;
    const L = pl.L;
    const stickTop = pl.hook ? -(L - HR) : -L;
    x.shadowColor = 'rgba(90,30,30,0.35)';
    x.shadowBlur = 6 * S;
    x.shadowOffsetX = 3 * S;
    x.shadowOffsetY = 3 * S;
    // まっすぐな部分
    x.fillStyle = '#fbf3ee';
    x.beginPath();
    N4.rr(x, -PW, stickTop, PW * 2, -stickTop, 6);
    x.fill();
    if (pl.hook) {
      x.strokeStyle = '#fbf3ee';
      x.lineWidth = PW * 2;
      x.lineCap = 'butt';
      x.beginPath();
      x.arc(-HR, stickTop, HR, 0, M.PI, true);
      x.stroke();
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(-HR * 2, stickTop);
      x.lineTo(-HR * 2, stickTop + 26);
      x.stroke();
    }
    x.shadowColor = 'transparent';
    // ななめのしま
    x.save();
    x.beginPath();
    N4.rr(x, -PW, stickTop, PW * 2, -stickTop, 6);
    x.clip();
    x.fillStyle = N4.COL.caneRed;
    for (let y = 10; y > stickTop - 60; y -= 46) {
      x.beginPath();
      x.moveTo(-PW - 2, y);
      x.lineTo(PW + 2, y - 30);
      x.lineTo(PW + 2, y - 30 - 22);
      x.lineTo(-PW - 2, y - 22);
      x.closePath();
      x.fill();
    }
    const cg = x.createLinearGradient(-PW, 0, PW, 0);
    cg.addColorStop(0, 'rgba(255,255,255,0.0)');
    cg.addColorStop(0.3, 'rgba(255,255,255,0.35)');
    cg.addColorStop(0.55, 'rgba(255,255,255,0)');
    cg.addColorStop(1, 'rgba(120,30,40,0.25)');
    x.fillStyle = cg;
    x.fillRect(-PW, stickTop, PW * 2, -stickTop);
    x.restore();
    if (pl.hook) {
      x.strokeStyle = N4.COL.caneRed;
      x.lineWidth = PW * 2;
      x.lineCap = 'butt';
      x.setLineDash([20, 26]);
      x.lineDashOffset = 8;
      x.beginPath();
      x.arc(-HR, stickTop, HR, 0, M.PI, true);
      x.lineTo(-HR * 2, stickTop + 26);
      x.stroke();
      x.setLineDash([]);
      x.strokeStyle = 'rgba(255,255,255,0.35)';
      x.lineWidth = 6;
      x.lineCap = 'round';
      x.beginPath();
      x.arc(-HR, stickTop, HR + PW * 0.45, -0.3, -M.PI + 0.4, true);
      x.stroke();
    }
    // なめた艶
    for (const gy of pl.gloss) {
      if (gy < stickTop) continue;
      x.strokeStyle = 'rgba(255,255,255,0.75)';
      x.lineWidth = 5;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(-PW * 0.4, gy - 14);
      x.quadraticCurveTo(-PW * 0.55, gy, -PW * 0.35, gy + 16);
      x.stroke();
    }
    // 折れた先（かじり跡）
    if (!pl.hook) {
      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = '#000';
      const b = { x: PW * 0.4, y: stickTop - 6, r: PW * 0.9 };
      x.beginPath();
      N4.art.biteShape(x, b);
      x.fill();
      x.globalCompositeOperation = 'source-atop';
      x.strokeStyle = '#ffe3e6';
      x.lineWidth = 3;
      x.beginPath();
      N4.art.biteShape(x, b);
      x.stroke();
      x.globalCompositeOperation = 'source-over';
    }
    N4.texturize(x, 0.4, 'paper');
    pl.spr = c;
    pl.dirty = false;
  }

  // ---------- 量の計算（家の大きさ） ----------
  function computeMaterial() {
    let m = 0;
    for (const f of H.faceList) {
      let solid = 0;
      for (let i = 0; i < f.grid.length; i++) solid += f.grid[i];
      m += (solid / f.grid.length) * 40;
      for (const p of f.pieces) m += p.amount() * (p.r * p.r) / 900;
    }
    for (const p of H.tiles) if (!p.missing && !p.gone) m += p.amount() * 1.2;
    for (const p of H.extra) m += p.amount() * (p.r * p.r) / 900;
    for (const p of H.stack) m += 1.2;
    for (const pl of H.pillars) m += (pl.L / pl.L0) * 6;
    let bs = 0;
    for (let i = 0; i < H.boardGrid.length; i++) bs += H.boardGrid[i];
    m += (bs / H.boardGrid.length) * 20;
    return m;
  }
  H.markChanged = () => { H.matDirty = true; };

  // ---------- 更新 ----------
  H.update = function (dt) {
    const W = N4.world;
    if (H.matDirty) {
      H.matDirty = false;
      H.matRatio = computeMaterial() / H.mat0;
      H.hsT = N4.clamp(0.66 + 0.34 * H.matRatio, 0.74, 1.16);
    }
    H.hs = N4.damp(H.hs, H.hsT, 0.35, dt);
    H.shake = N4.damp(H.shake, 0, 6, dt);
    // 屋根タイルのゆれ
    for (const p of H.tiles) {
      if (p.gone || p.missing) continue;
      p.wobV += (-p.wob * 120 - p.wobV * 7) * dt;
      p.wobV += M.sin(N4.time * 3 + p.lx * 0.05) * W.wind * 4 * dt * (0.4 + p.loose);
      p.wob += p.wobV * dt;
      p.sqV += (-p.sq * 180 - p.sqV * 9) * dt;
      p.sq += p.sqV * dt;
      p.wx = H.C.x + p.lx * H.hs;
      N4.pieces.envUpdate(p, dt, W, false);
      // 風でゆるんだタイルが落ちる
      if (W.wind > 0.6 && p.loose > 0.6 && M.random() < dt * 0.3) dropTile(p, true);
    }
    for (const p of H.extra) {
      p.sqV += (-p.sq * 180 - p.sqV * 9) * dt;
      p.sq += p.sqV * dt;
      p.wx = H.C.x + p.lx * H.hs;
      N4.pieces.envUpdate(p, dt, W, false);
      meltDrip(p, dt, null);
    }
    for (const f of H.faceList) {
      for (const p of f.pieces) {
        p.sqV += (-p.sq * 180 - p.sqV * 9) * dt;
        p.sq += p.sqV * dt;
        if (p.pull) continue;
        p.wx = H.C.x + f.toLocal(p.fx, p.fy)[0] * H.hs;
        N4.pieces.envUpdate(p, dt, W, false);
        meltDrip(p, dt, f);
      }
      f.wet = N4.damp(f.wet, W.rain > 0.2 ? 0.7 : 0, W.rain > 0.2 ? 0.15 : 0.03, dt);
      // 日の向きで面の明るさ
      const sunR = N4.clamp((W.sun.x - 700) / 600, -1, 1);
      f.shade = f.id === 'F' ? 0.1 + 0.12 * M.max(0, sunR) : 0.02 + 0.14 * M.max(0, -sunR);
      updateHeads(f, dt);
    }
    // 積み上げ
    H.stackV += (-H.stackAng * (30 - M.min(20, H.stack.length * 2)) - H.stackV * 3) * dt;
    H.stackV += M.sin(N4.time * 2.1) * W.wind * 1.2 * dt;
    H.stackAng += H.stackV * dt;
    for (const p of H.stack) {
      p.sqV += (-p.sq * 180 - p.sqV * 9) * dt;
      p.sq += p.sqV * dt;
      N4.pieces.envUpdate(p, dt, W, false);
    }
    if (M.abs(H.stackAng) > 0.32 && H.stack.length > 3) toppleStack();
    // 柱
    for (const pl of H.pillars) {
      if (!pl.held) {
        pl.bendV += (-pl.bend * 90 - pl.bendV * 6) * dt;
        pl.bend += pl.bendV * dt;
      }
    }
    // 扉
    const d = H.door;
    d.open = N4.damp(d.open, d.openT, 4, dt);
    d.wob = N4.damp(d.wob, 0, 3, dt);
    if (W.heat > 0.55) d.melt = M.min(1, d.melt + (W.heat - 0.5) * dt * 0.05);
    if (d.melt > 0.15 && M.random() < dt * d.melt * 0.8 * W.heat) {
      const u = d.u0 + 10 + M.random() * (d.u1 - d.u0 - 20) * M.cos(d.open * 1.4);
      addHead(H.faces.F, u, -4 - M.random() * 30, 0.8, 'choco', null, true);
    }
    // 軒のチョコ
    const heat = W.heat;
    for (const dr of H.drizzle) {
      dr.len = N4.damp(dr.len, dr.base + M.max(0, heat - 0.45) * 30, 0.2, dt);
      if (heat > 0.58 && dr.len > 6 && M.random() < dt * (heat - 0.55) * 0.08) {
        dr.len = dr.base;
        drizzleDrip(dr);
      }
    }
  };

  function meltDrip(p, dt, f) {
    if (p.kind !== 'choco' || p.melt < 0.3) return;
    if (M.random() < dt * p.melt * 0.6) {
      if (f) addHead(f, p.fx + (M.random() - 0.5) * p.r, p.fy + p.r * 0.6, 0.7 + p.melt * 0.4, 'choco', null, true);
      else {
        const loc = [p.lx, p.ly];
        dripFromRoofPoint(loc[0], 'choco', 0.8);
      }
      p.r = M.max(10, p.r - 0.4);
      p.dirty = true;
      H.markChanged();
    }
  }
  function drizzleDrip(dr) {
    const eave = N4.qThrough(ROOF.EL, ROOF.EC, ROOF.ER);
    const q = N4.qb(ROOF.EL, eave.c, ROOF.ER, dr.s);
    dripFromRoofPoint(q[0], 'choco', 0.9, q[1] + ROOF.band);
  }
  // 屋根のある位置から下の壁へしずくを流す
  function dripFromRoofPoint(hx, kind, vol, hyStart) {
    const eave = N4.qThrough(ROOF.EL, ROOF.EC, ROOF.ER);
    // hx に対応する軒の y を探す
    let best = 0, bd = 1e9;
    for (let i = 0; i <= 40; i++) {
      const q = N4.qb(ROOF.EL, eave.c, ROOF.ER, i / 40);
      const d = M.abs(q[0] - hx);
      if (d < bd) { bd = d; best = q; }
    }
    const hy = (hyStart || best[1] + ROOF.band) - 2;
    const f = hx < H.faces.F.toLocal(H.faces.F.W, 0)[0] ? H.faces.F : H.faces.R;
    const fp = f.toFace(hx, hy);
    if (fp[0] < 2 || fp[0] > f.W - 2) return;
    addHead(f, fp[0], M.max(-f.H + 4, fp[1]), vol, kind);
  }
  H.dripFromRoofPoint = dripFromRoofPoint;

  const DRIP_COL = { choco: ['#6b3d21', '#93603c', 0.92], sugar: ['#ffffff', '#ffffff', 0.25] };
  function addHead(f, fx, fy, vol, kind, color, heavy) {
    if (f.heads.length > 40) return;
    f.heads.push({ fx, fy, vol, kind, color: color || null, sp: 0, wob: M.random() * TAU, heavy: !!heavy || (vol > 1.05) });
  }
  H.addHead = addHead;
  function updateHeads(f, dt) {
    if (!f.heads.length) return;
    const x = f.ctx(f.drip);
    for (let i = f.heads.length - 1; i >= 0; i--) {
      const h = f.heads[i];
      const fl = h.kind === 'choco' ? 0.4 + N4.world.heat * 0.9 : 1.2;
      h.sp = N4.damp(h.sp, (14 + h.vol * 40) * fl, 2, dt);
      const ny = h.fy + h.sp * dt;
      h.wob += dt * 2;
      const nx = h.fx + M.sin(h.wob) * 0.15;
      const rad = 1.4 + h.vol * 3.2;
      let col, hl, alpha;
      if (h.color) { col = h.color; hl = h.color; alpha = 0.28; }
      else { const d = DRIP_COL[h.kind] || DRIP_COL.choco; col = d[0]; hl = d[1]; alpha = d[2]; }
      x.globalAlpha = alpha;
      x.fillStyle = col;
      const steps = M.max(1, M.ceil((ny - h.fy) / 1.2));
      for (let s = 1; s <= steps; s++) {
        const yy = h.fy + ((ny - h.fy) * s) / steps;
        if (!f.solid(nx, yy) && !onPiece(f, nx, yy)) continue;
        x.beginPath();
        x.arc(nx, yy, rad, 0, TAU);
        x.fill();
      }
      if (h.kind === 'choco') {
        x.fillStyle = hl;
        x.globalAlpha = 0.5;
        x.beginPath();
        x.arc(nx - rad * 0.35, ny, rad * 0.35, 0, TAU);
        x.fill();
      }
      x.globalAlpha = 1;
      h.fx = nx;
      h.fy = ny;
      h.vol -= dt * (h.kind === 'choco' ? 0.22 + (1 - N4.world.heat) * 0.25 : 0.24) / (h.heavy ? 4 : 1);
      if (h.fy >= -3) {
        // 地面へ
        const loc = f.toLocal(h.fx, 0);
        const s = H.toScreen(loc[0], loc[1]);
        N4.fx.addPuddle(s[0] + (f.id === 'F' ? -6 : 6), s[1] + 10 + M.random() * 10, h.kind === 'choco' ? 'choco' : 'water', 6 + h.vol * 14, h.color);
        if (h.kind === 'choco') N4.audio.blop(s[0]);
        f.heads.splice(i, 1);
      } else if (h.vol <= 0.05) {
        x.fillStyle = h.color || (DRIP_COL[h.kind] || DRIP_COL.choco)[0];
        x.globalAlpha = h.color ? 0.3 : 1;
        x.beginPath();
        x.ellipse(h.fx, h.fy + 2, rad * 1.5, rad * 1.9, 0, 0, TAU);
        x.fill();
        x.globalAlpha = 1;
        f.heads.splice(i, 1);
      }
    }
  }
  function onPiece(f, fx, fy) {
    for (const p of f.pieces) if ((p.fx - fx) ** 2 + (p.fy - fy) ** 2 < p.r * p.r) return true;
    return false;
  }
  // 雨で屋根のキャンディの色が流れる
  H.candyBleed = function () {
    const cand = H.tiles.filter((p) => !p.gone && !p.missing && p.kind === 'disc' && p.row <= 1);
    if (!cand.length) return;
    const p = N4.pick(cand);
    const fx = p.lx + (M.random() - 0.5) * 30;
    const f = fx < H.faces.F.toLocal(H.faces.F.W, 0)[0] ? H.faces.F : H.faces.R;
    const fp = f.toFace(fx, p.ly + 30);
    if (fp[0] < 4 || fp[0] > f.W - 4) return;
    addHead(f, fp[0], M.max(-f.H + 4, fp[1]), 0.9, 'candy', p.color);
  };
  H.sugarDrip = function () {
    const f = N4.pick(H.faceList);
    addHead(f, 20 + M.random() * (f.W - 40), -f.H + 30 + M.random() * 40, 0.6, 'sugar');
  };

  // ---------- 描画 ----------
  H.drawShadow = function (x) {
    const sh = N4.world.shadow;
    if (sh.a < 0.02) return;
    const P = H.toScreen(-350, -77), R = H.toScreen(375, -60), B = H.toScreen(25, -137);
    const dx = sh.dx * 160 * H.hs, dy = 18;
    x.fillStyle = `rgba(60,70,25,${0.13 * sh.a})`;
    for (let i = 0; i < 3; i++) {
      const g = i * 8;
      x.beginPath();
      x.moveTo(P[0] - g, P[1] + 4);
      x.lineTo(H.C.x, H.C.y + 6 + g * 0.3);
      x.lineTo(R[0] + g, R[1] + 4);
      x.lineTo(R[0] + dx + g, R[1] + dy);
      x.lineTo(H.C.x + dx, H.C.y + dy + g);
      x.lineTo(P[0] + dx - g, P[1] + dy);
      x.closePath();
      x.fill();
    }
  };

  H.draw = function (x) {
    x.save();
    const sk = H.shake ? M.sin(N4.time * 60) * H.shake * 3 : 0;
    x.translate(sk, 0);
    H.apply(x);
    const W = N4.world;
    // 中（穴から見える）
    for (const f of H.faceList) {
      x.save();
      f.apply(x);
      x.drawImage(f.interior, 0, -f.H, f.W, f.H);
      if (W.night > 0.05) {
        x.globalAlpha = W.night * 0.55;
        x.globalCompositeOperation = 'lighter';
        const g = x.createRadialGradient(f.W * 0.5, -120, 10, f.W * 0.5, -120, f.W * 0.7);
        g.addColorStop(0, 'rgba(255,190,110,0.9)');
        g.addColorStop(1, 'rgba(255,150,80,0.2)');
        x.fillStyle = g;
        x.fillRect(0, -f.H, f.W, f.H);
      }
      x.restore();
    }
    // 中にいる住人
    if (N4.girl && N4.girl.inside) N4.girl.drawInside(x);
    // 壁
    for (const f of H.faceList) {
      x.save();
      f.apply(x);
      x.drawImage(f.slab, 0, -f.H, f.W, f.H);
      if (f.id === 'F') drawDoor(x);
      // 壁のクッキー
      for (const p of f.pieces) {
        const k = 1 + p.sq * 0.1;
        const ox = p.pull ? p.pull[0] : 0, oy = p.pull ? p.pull[1] : 0;
        p.draw(x, p.fx + ox, p.fy + oy, p.rot, k, 2 - k);
      }
      x.drawImage(f.drip, 0, -f.H, f.W, f.H);
      // 濡れ・日かげ
      const sh = f.shade + f.wet * 0.2;
      if (sh > 0.01) {
        x.fillStyle = `rgba(70,35,10,${sh})`;
        x.fillRect(-2, -f.H, f.W + 4, f.H);
      }
      x.restore();
    }
    // 屋根
    x.fillStyle = '#3a2214';
    x.beginPath();
    roofPath(x, -18);
    x.fill();
    x.drawImage(H.board, BOARD.x0, BOARD.y0, BOARD.w, BOARD.h);
    // 軒のチョコ
    drawDrizzle(x);
    for (const p of H.tiles) {
      if (p.gone || p.missing) continue;
      const k = 1 + p.sq * 0.1;
      p.draw(x, p.lx, p.ly + p.loose * 4, p.rot + p.wob * 0.25, k, 2 - k);
    }
    const ex = H.extra.slice().sort((a, b) => a.ly - b.ly);
    for (const p of ex) {
      const k = 1 + p.sq * 0.1;
      p.draw(x, p.lx, p.ly, p.rot, k, (2 - k) * (p.flatOnRoof || 1));
    }
    // 屋根の上の積み上げ
    if (H.stack.length) {
      x.save();
      x.translate(ROOF.TM[0], ROOF.TM[1] + 14);
      let y = 0;
      for (let i = 0; i < H.stack.length; i++) {
        const p = H.stack[i];
        const hgt = stackH(p);
        x.rotate(H.stackAng * 0.25);
        y = -hgt / 2;
        const k = 1 + p.sq * 0.1;
        p.draw(x, p.stackDX || 0, y, p.stackRot || 0, k, 2 - k);
        x.translate(0, -hgt * 0.88);
      }
      x.restore();
    }
    // 柱
    for (const pl of H.pillars) {
      if (pl.dirty || !pl.spr) buildPillar(pl);
      x.save();
      x.translate(pl.hx, pl.hy);
      x.rotate(pl.bend * 0.25);
      x.scale(1 + pl.sq * 0.04, 1 - pl.sq * 0.04);
      x.drawImage(pl.spr, -pl.ox, -pl.oy, pl.w, pl.h);
      x.restore();
    }
    x.restore();
  };
  function stackH(p) {
    return p.kind === 'mallow' ? p.r * 1.3 : p.kind === 'gum' ? p.r * 1.5 : p.kind === 'cane' ? p.r * 1.6 : p.kind === 'choco' ? p.r * 1.25 : p.r * 1.7;
  }

  function drawDoor(x) {
    const d = H.door;
    if (d.dirty || !d.spr) buildDoor();
    const ang = d.open * 1.35 + M.sin(N4.time * 8) * d.wob * 0.1;
    const w = M.cos(ang);
    x.save();
    x.translate(d.u0, 0);
    // 扉の厚み
    x.scale(M.max(0.08, w), 1);
    x.drawImage(d.spr, -d.pad, -d.sh + d.pad, d.sw, d.sh);
    x.restore();
  }
  function buildDoor() {
    const d = H.door;
    const S = N4.art.SPR;
    const pad = 8;
    const W = d.u1 - d.u0, Hh = d.h + W / 2;
    d.sw = W + pad * 2;
    d.sh = Hh + pad * 2;
    d.pad = pad;
    const c = d.spr || N4.canvas(d.sw * S, d.sh * S);
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, c.width, c.height);
    x.setTransform(S, 0, 0, S, pad * S, (Hh + pad) * S);
    const shape = (ins) => {
      const r = W / 2 - ins;
      x.moveTo(ins, -ins * 0.2);
      x.lineTo(ins, -d.h);
      x.arc(W / 2, -d.h, r, M.PI, 0);
      x.lineTo(W - ins, -ins * 0.2);
      x.closePath();
    };
    x.shadowColor = 'rgba(30,10,0,0.4)';
    x.shadowBlur = 5 * S;
    x.shadowOffsetX = 2 * S;
    x.fillStyle = N4.COL.chocoD;
    x.beginPath();
    shape(0);
    x.fill();
    x.shadowColor = 'transparent';
    x.fillStyle = N4.COL.choco;
    x.beginPath();
    shape(5);
    x.fill();
    // 板チョコのます目
    const cols = 2, rows = 4;
    const cw = (W - 24) / cols, chh = (d.h - 20) / rows;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const X = 12 + i * cw, Y = -14 - (j + 1) * chh;
        x.fillStyle = N4.COL.chocoL;
        x.beginPath();
        N4.rr(x, X + 2, Y + 2, cw - 4, chh - 4, 4);
        x.fill();
        x.fillStyle = N4.COL.choco;
        x.beginPath();
        N4.rr(x, X + 4.5, Y + 4.5, cw - 8, chh - 8, 3);
        x.fill();
      }
    // ハートの飾り
    x.fillStyle = N4.COL.icingPink;
    x.save();
    x.translate(W / 2, -d.h - 18);
    x.beginPath();
    N4.art.heartPath(x, 14, 0);
    x.fill();
    x.restore();
    // ノブ
    x.fillStyle = '#f5d46b';
    x.beginPath();
    x.arc(W - 22, -d.h * 0.45, 7, 0, TAU);
    x.fill();
    if (d.bites.length) {
      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = '#000';
      for (const b of d.bites) {
        x.beginPath();
        N4.art.biteShape(x, b);
        x.fill();
      }
      x.globalCompositeOperation = 'source-atop';
      x.strokeStyle = N4.COL.chocoL;
      x.lineWidth = 3;
      for (const b of d.bites) {
        x.beginPath();
        N4.art.biteShape(x, b);
        x.stroke();
      }
      x.globalCompositeOperation = 'source-over';
    }
    N4.texturize(x, 0.4, 'paper');
    d.spr = c;
    d.dirty = false;
  }

  function drawDrizzle(x) {
    const eave = N4.qThrough(ROOF.EL, ROOF.EC, ROOF.ER);
    x.fillStyle = N4.COL.choco;
    x.strokeStyle = N4.COL.choco;
    x.lineWidth = 5;
    x.lineCap = 'round';
    x.beginPath();
    for (let i = 0; i <= 30; i++) {
      const q = N4.qb(ROOF.EL, eave.c, ROOF.ER, i / 30);
      const yy = q[1] + ROOF.band - 3 + M.sin(i * 1.7) * 2;
      i ? x.lineTo(q[0], yy) : x.moveTo(q[0], yy);
    }
    x.stroke();
    for (const dr of H.drizzle) {
      const q = N4.qb(ROOF.EL, eave.c, ROOF.ER, dr.s);
      const yy = q[1] + ROOF.band - 3;
      const L = dr.len;
      x.beginPath();
      x.moveTo(q[0] - 4, yy);
      x.quadraticCurveTo(q[0] - 3, yy + L * 0.7, q[0], yy + L);
      x.quadraticCurveTo(q[0] + 3, yy + L * 0.7, q[0] + 4, yy);
      x.fill();
      x.beginPath();
      x.arc(q[0], yy + L, 2.2 + L * 0.06, 0, TAU);
      x.fill();
    }
    x.strokeStyle = 'rgba(255,230,200,0.35)';
    x.lineWidth = 1.5;
    x.beginPath();
    for (let i = 0; i <= 30; i++) {
      const q = N4.qb(ROOF.EL, eave.c, ROOF.ER, i / 30);
      const yy = q[1] + ROOF.band - 5 + M.sin(i * 1.7) * 2;
      i ? x.lineTo(q[0], yy) : x.moveTo(q[0], yy);
    }
    x.stroke();
  }

  // 夜：穴から明かりがもれる
  H.drawGlow = function (x, night) {
    if (night < 0.03) return;
    x.save();
    H.apply(x);
    x.globalCompositeOperation = 'lighter';
    for (const f of H.faceList) {
      x.save();
      f.apply(x);
      x.globalAlpha = night * 0.45;
      x.drawImage(f.hole, 0, -f.H, f.W, f.H);
      if (f.id === 'F') {
        // 開いた扉のすきまからもれる明かり
        const d = H.door;
        const pw = (d.u1 - d.u0) * M.max(0.08, M.cos(d.open * 1.35));
        x.beginPath();
        doorPath(x, 0);
        x.clip();
        const g = x.createLinearGradient(0, -d.h - 80, 0, 0);
        g.addColorStop(0, 'rgba(255,190,110,0.5)');
        g.addColorStop(1, 'rgba(255,215,140,0.95)');
        x.fillStyle = g;
        x.globalAlpha = night * 0.6;
        x.fillRect(d.u0 + pw, -d.h - 90, d.u1 - d.u0 - pw + 2, d.h + 92);
      }
      x.restore();
    }
    x.restore();
  };

  // ---------- 当たり判定 ----------
  H.hit = function (sx, sy) {
    const l = H.toLocal(sx, sy);
    const hx = l[0], hy = l[1];
    // 柱
    for (let i = H.pillars.length - 1; i >= 0; i--) {
      const pl = H.pillars[i];
      const dx = hx - pl.hx, dy = hy - pl.hy;
      const top = -pl.L;
      if (dy < 6 && dy > top - 10) {
        const inStick = M.abs(dx) < PW + 8 && dy > -(pl.L - (pl.hook ? HR : 0));
        const inHook = pl.hook && M.hypot(dx + HR, dy + (pl.L - HR)) < HR + PW + 6 && dy < -(pl.L - HR) + 30;
        if (inStick || inHook) return pillarHandler(pl, hx, hy);
      }
    }
    // 積み上げ
    if (H.stack.length) {
      let y = ROOF.TM[1] + 14;
      for (let i = 0; i < H.stack.length; i++) {
        const p = H.stack[i];
        const hgt = stackH(p);
        const cy = y - hgt / 2;
        if (M.abs(hx - ROOF.TM[0] - M.sin(H.stackAng * 0.25 * (i + 1)) * (ROOF.TM[1] + 14 - cy)) < p.r + 10 && M.abs(hy - cy) < hgt / 2 + 4) return stackHandler(p, i);
        y -= hgt * 0.88;
      }
    }
    // 屋根に足したパーツ
    const ex = H.extra.slice().sort((a, b) => b.ly - a.ly);
    for (const p of ex) {
      const c = M.cos(-p.rot), s = M.sin(-p.rot);
      const dx = hx - p.lx, dy = hy - p.ly;
      if (p.contains(dx * c - dy * s, dx * s + dy * c, 8)) return roofPieceHandler(p, true, dx * c - dy * s, dx * s + dy * c);
    }
    // 屋根タイル（手前から）
    for (let i = H.tiles.length - 1; i >= 0; i--) {
      const p = H.tiles[i];
      if (p.gone || p.missing) continue;
      const rot = p.rot + p.wob * 0.25;
      const c = M.cos(-rot), s = M.sin(-rot);
      const dx = hx - p.lx, dy = hy - p.ly;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (p.contains(lx, ly, 2)) return roofPieceHandler(p, false, lx, ly);
    }
    // 屋根板
    if (inRoofPoly(hx, hy)) {
      if (boardSolid(hx, hy)) return boardHandler(hx, hy);
      return null;
    }
    // 壁
    for (const f of [H.faces.R, H.faces.F]) {
      const fp = f.toFace(hx, hy);
      if (!f.inside(fp[0], fp[1], 0)) continue;
      // 扉
      if (f.id === 'F') {
        const d = H.door;
        const w = M.cos(d.open * 1.35);
        if (fp[0] >= d.u0 - 4 && fp[0] <= d.u1 + 4 && fp[1] > -(d.h + (d.u1 - d.u0) / 2)) {
          for (let i = f.pieces.length - 1; i >= 0; i--) {
            const p = f.pieces[i];
            if (p.contains(fp[0] - p.fx, fp[1] - p.fy, 0)) return wallPieceHandler(f, p, fp[0] - p.fx, fp[1] - p.fy);
          }
          return doorHandler(fp[0], fp[1]);
        }
      }
      for (let i = f.pieces.length - 1; i >= 0; i--) {
        const p = f.pieces[i];
        const lx = fp[0] - p.fx, ly = fp[1] - p.fy;
        const c = M.cos(-p.rot), s = M.sin(-p.rot);
        if (p.contains(lx * c - ly * s, lx * s + ly * c, 3)) return wallPieceHandler(f, p, lx * c - ly * s, lx * s + ly * c);
      }
      if (f.solid(fp[0], fp[1])) return slabHandler(f, fp[0], fp[1]);
      // 穴：中をのぞく
      return holeHandler(f, fp[0], fp[1]);
    }
    return null;
  };

  // ---------- 操作ハンドラ ----------
  function worldOfFace(f, fx, fy) {
    const l = f.toLocal(fx, fy);
    return H.toScreen(l[0], l[1]);
  }
  H.worldOfFace = worldOfFace;

  function wallPieceHandler(f, p, lx, ly) {
    let pullStart = null;
    return {
      kind: 'wallpiece',
      piece: p,
      tap(sx, sy) {
        const base = worldOfFace(f, p.fx, 0);
        const consumed = N4.pieces.bite(p, lx, ly, sx, sy, { house: true, groundY: base[1] + 18 + M.random() * 30, z: base[1] - sy, where: 'wall' });
        if (consumed) {
          removeFrom(f.pieces, p);
          glueMark(f, p);
        }
        H.markChanged();
        N4.world.activity += 1;
      },
      dragStart(sx, sy) {
        const l = H.toLocal(sx, sy);
        pullStart = f.toFace(l[0], l[1]);
        p.pull = [0, 0];
      },
      dragMove(sx, sy) {
        if (!p.pull) return;
        const l = H.toLocal(sx, sy);
        const fp = f.toFace(l[0], l[1]);
        const dx = fp[0] - pullStart[0], dy = fp[1] - pullStart[1];
        const d = M.hypot(dx, dy);
        const soft = p.kind === 'gum' || p.kind === 'mallow' ? 1.6 : 1;
        const lim = 70 * soft;
        const k = M.min(1, d / lim);
        p.pull = [dx * 0.28 * soft, dy * 0.28 * soft];
        const nc = k * 0.95;
        if (p.mat === 'cookie' && nc > p.crack + 0.18) {
          N4.audio.crackTick(sx, (nc * 4) | 0);
          N4.fx.crumbs(sx, sy, 0, 1, N4.COL.cookie, 40);
        }
        if (p.mat === 'cookie' || p.mat === 'candy') {
          p.crack = M.max(p.crack, nc);
          p.crackA = M.atan2(dy, dx) + M.PI;
        }
        if (d > lim) {
          // はがれる・割れる
          p.pull = null;
          const dir = [dx / d, dy / d];
          let taken = p;
          if ((p.kind === 'cookie' || p.kind === 'heart' || p.kind === 'slab') && p.cuts.length === 0 && p.r > 20 && p.bites.length < 2) {
            const seed = (M.random() * 1e5) | 0;
            const dd = p.r * 0.08;
            const c = M.cos(-p.rot), s = M.sin(-p.rot);
            const nx = dir[0] * c - dir[1] * s, ny = dir[0] * s + dir[1] * c;
            taken = N4.pieces.clonePiece(p);
            taken.cuts.push({ nx: -nx, ny: -ny, d: -dd, seed });
            p.cuts.push({ nx, ny, d: dd, seed });
            p.crack = 0.3;
            taken.crack = 0;
            taken.rot = p.rot;
            N4.audio.snap(sx);
          } else {
            removeFrom(f.pieces, p);
            glueMark(f, p);
            p.crack = M.min(p.crack, 0.3);
            if (p.kind === 'gum') N4.audio.boing(sx, 1.2);
            else if (p.kind === 'mallow') N4.audio.poof(sx);
            else N4.audio.snap(sx);
          }
          p.dirty = true;
          N4.fx.crumbs(sx, sy, M.max(0, worldOfFace(f, p.fx, 0)[1] - sy), 7, p.kind === 'mallow' ? '#ffffff' : N4.COL.cookie, 140);
          taken.attach = null;
          N4.pieces.pick(taken, sx, sy);
          this.held = taken;
          H.markChanged();
          N4.world.activity += 2;
          N4.bus.emit('break', { p: taken, x: sx, y: sy, house: true });
        }
      },
      dragEnd(sx, sy, vx, vy) {
        if (this.held) {
          N4.pieces.drop(this.held, sx, sy, vx, vy);
          this.held = null;
        } else {
          p.pull = null;
          p.sqV += 8;
          N4.audio.tick(sx, 'soft');
        }
      },
      heldPiece() { return this.held; },
    };
  }
  function glueMark(f, p) {
    const x = f.ctx(f.slab);
    x.globalCompositeOperation = 'source-atop';
    x.strokeStyle = 'rgba(255,250,240,0.55)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(p.fx, p.fy, p.r * 0.75, 0, TAU);
    x.stroke();
    x.fillStyle = 'rgba(255,240,220,0.18)';
    x.beginPath();
    x.arc(p.fx, p.fy, p.r * 0.7, 0, TAU);
    x.fill();
    x.globalCompositeOperation = 'source-over';
  }

  function slabHandler(f, fx, fy) {
    return {
      kind: 'slab',
      tap(sx, sy) {
        const prev = f.holes.find((h) => M.hypot(h.x - fx, h.y - fy) < h.r + 12);
        let b;
        if (prev) {
          const a = M.atan2(fy - prev.y, fx - prev.x);
          b = { x: prev.x + M.cos(a) * prev.r * 0.9, y: prev.y + M.sin(a) * prev.r * 0.9, r: 22 + M.random() * 6 };
        } else b = { x: fx, y: fy, r: 20 + M.random() * 5 };
        biteHole(f, b, sx, sy);
        N4.world.activity += 1;
      },
      dragStart(sx, sy) {
        // かたまりをはがす
        const r = 26 + M.random() * 8;
        const rnd = N4.srand((M.random() * 1e5) | 0);
        const poly = N4.randPoly(r, 8, rnd);
        const shape = (x) => {
          x.save();
          x.translate(fx, fy);
          N4.smoothClosed(x, poly);
          x.restore();
        };
        cutShape(f, shape);
        clearGrid(f, fx, fy, r * 0.9);
        f.holes.push({ x: fx, y: fy, r: r * 0.85 });
        const p = new (N4.Piece)('slab', { r, poly });
        p.wet = f.wet;
        N4.audio.snap(sx);
        const base = worldOfFace(f, fx, 0);
        N4.fx.crumbs(sx, sy, M.max(0, base[1] - sy), 8, N4.COL.slab, 140);
        N4.pieces.pick(p, sx, sy);
        this.held = p;
        H.markChanged();
        N4.world.activity += 2;
        N4.bus.emit('break', { p, x: sx, y: sy, house: true, where: 'slab' });
      },
      dragMove(sx, sy) { if (this.held) N4.pieces.moveHeld(this.held, sx, sy); },
      dragEnd(sx, sy, vx, vy) { if (this.held) N4.pieces.drop(this.held, sx, sy, vx, vy); this.held = null; },
      heldPiece() { return this.held; },
    };
  }
  function holeHandler(f, fx, fy) {
    return {
      kind: 'hole',
      tap(sx, sy) {
        // 穴のふちをかじって大きくする
        const h = f.holes.find((q) => M.hypot(q.x - fx, q.y - fy) < q.r + 6);
        const l = f.toLocal(fx, fy);
        if (h && h.r < 70) {
          const a = M.atan2(fy - h.y, fx - h.x);
          const b = { x: h.x + M.cos(a) * h.r * 0.45, y: h.y + M.sin(a) * h.r * 0.45, r: h.r * 0.85 + 6 };
          biteHole(f, b, sx, sy);
        } else N4.audio.knock(sx);
        N4.bus.emit('peek', { x: sx, y: sy, face: f, hx: l });
        N4.world.activity += 1;
      },
    };
  }
  function biteHole(f, b, sx, sy) {
    const shape = (x) => {
      x.moveTo(b.x + b.r, b.y);
      x.arc(b.x, b.y, b.r, 0, TAU);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        const tr = b.r * 0.3;
        x.moveTo(b.x + M.cos(a) * b.r + tr, b.y + M.sin(a) * b.r);
        x.arc(b.x + M.cos(a) * b.r, b.y + M.sin(a) * b.r, tr, 0, TAU);
      }
    };
    cutShape(f, shape);
    clearGrid(f, b.x, b.y, b.r * 1.15);
    f.holes.push(b);
    const base = worldOfFace(f, b.x, 0);
    N4.audio.crunch(sx, 1.1, f.wet > 0.4);
    N4.fx.crumbs(sx, sy, M.max(0, base[1] - sy), f.wet > 0.4 ? 3 : 10, N4.COL.slab, 120);
    H.markChanged();
    N4.bus.emit('bite', { x: sx, y: sy, house: true, where: 'slab', hole: true, face: f, hx: f.toLocal(b.x, b.y) });
  }
  function doorHandler(fx, fy) {
    return {
      kind: 'door',
      tap(sx, sy) {
        const d = H.door;
        N4.audio.doorKnock(sx);
        d.wob = 1;
        N4.world.activity += 1;
        N4.bus.emit('knock', { x: sx, y: sy });
      },
      dragStart(sx, sy) {
        const d = H.door;
        if (d.melt > 0.4) {
          N4.audio.squish(sx);
          N4.fx.chocoDrop(sx, sy, 0);
        }
        // 板チョコをひとかけ
        const lx = M.random() * (d.u1 - d.u0), ly = -d.h * M.random();
        d.bites.push({ x: lx, y: ly, r: 18 + M.random() * 6 });
        d.dirty = true;
        const p = new (N4.Piece)('choco', { r: 18 });
        p.melt = d.melt;
        N4.audio.snap(sx);
        N4.pieces.pick(p, sx, sy);
        this.held = p;
        N4.world.activity += 2;
        N4.bus.emit('break', { p, x: sx, y: sy, house: true, where: 'door' });
      },
      dragMove(sx, sy) { if (this.held) N4.pieces.moveHeld(this.held, sx, sy); },
      dragEnd(sx, sy, vx, vy) { if (this.held) N4.pieces.drop(this.held, sx, sy, vx, vy); this.held = null; },
      heldPiece() { return this.held; },
    };
  }

  function dropTile(p, quiet) {
    p.gone = true;
    removeFrom(H.tiles, p);
    const s = H.toScreen(p.lx, p.ly);
    const gy = H.baselineY(s[0]) + 25 + M.random() * 70;
    p.attach = null;
    p.wob = 0;
    p.rot = 0;
    N4.pieces.launch(p, s[0], s[1], gy, (s[0] - H.C.x) * 0.4 + (M.random() - 0.5) * 80, 30, 120);
    p.gone = false;
    if (!quiet) N4.audio.whoosh(s[0]);
    H.markChanged();
    N4.bus.emit('tilefall', { p, x: s[0], y: s[1] });
  }
  H.dropTile = dropTile;

  function roofPieceHandler(p, isExtra, lx, ly) {
    return {
      kind: 'roofpiece',
      piece: p,
      tap(sx, sy) {
        H.shake = 0.6;
        N4.world.activity += 1;
        // 近くのタイルもゆれる
        for (const q of H.tiles) {
          const d = M.hypot(q.lx - p.lx, q.ly - p.ly);
          if (d < 120) q.wobV += (1 - d / 120) * 6 * (M.random() < 0.5 ? -1 : 1);
        }
        N4.fx.crumbs(sx, sy, H.baselineY(sx) - sy, 3, N4.COL.slab, 70);
        p.wobV = (p.wobV || 0) + 10;
        if (p.kind === 'gum' || p.kind === 'disc') {
          p.loose = (p.loose || 0) + (p.kind === 'gum' ? 0.34 : 0.5) + (p.wet > 0.5 ? 0.2 : 0);
          if (p.kind === 'gum') {
            p.sqV += 14;
            N4.audio.boing(sx, 0.9 + (p.row || 0) * 0.08);
            if (p.sugar > 0.3) N4.fx.sparkles(sx, sy, 5, '#ffffff');
          } else {
            p.crack = M.min(1, (p.crack || 0) + 0.5);
            p.crackA = M.atan2(ly, lx);
            N4.audio.chime(sx, (N4.COL.disc.indexOf(p.color) + (p.row || 0)) % 8, 1);
            N4.audio.crackTick(sx, 3);
          }
          if (p.loose >= 1) {
            if (isExtra) {
              removeFrom(H.extra, p);
              const s = H.toScreen(p.lx, p.ly);
              N4.pieces.launch(p, s[0], s[1], H.baselineY(s[0]) + 30 + M.random() * 60, (M.random() - 0.5) * 120, 30, 100);
              H.markChanged();
            } else dropTile(p);
            if (p.kind === 'disc' && p.crack >= 1 && M.random() < 0.5) setTimeout(() => { if (!p.remove && P().list.indexOf(p) >= 0) { p.vz = 0; } }, 10);
          }
          N4.bus.emit('knock', { x: sx, y: sy, roof: true, p });
        } else {
          const consumed = N4.pieces.bite(p, lx, ly, sx, sy, { house: true, groundY: H.baselineY(sx) + 30, z: H.baselineY(sx) - sy, where: 'roof' });
          if (consumed) {
            removeFrom(isExtra ? H.extra : H.tiles, p);
            H.markChanged();
          }
        }
      },
      dragStart(sx, sy) {
        removeFrom(isExtra ? H.extra : H.tiles, p);
        p.gone = false;
        p.attach = null;
        p.wob = 0;
        p.rot = 0;
        if (p.kind === 'gum') N4.audio.boing(sx, 1.3);
        else N4.audio.tick(sx, 'candy');
        N4.pieces.pick(p, sx, sy);
        H.markChanged();
        N4.world.activity += 2;
        N4.bus.emit('break', { p, x: sx, y: sy, house: true, where: 'roof' });
      },
      dragMove(sx, sy) { N4.pieces.moveHeld(p, sx, sy); },
      dragEnd(sx, sy, vx, vy) { N4.pieces.drop(p, sx, sy, vx, vy); },
      heldPiece() { return p; },
    };
  }
  const P = () => N4.pieces;

  function boardHandler(hx, hy) {
    return {
      kind: 'board',
      tap(sx, sy) {
        H.shake = 1;
        N4.audio.knock(sx);
        N4.audio.crumble(sx, 8);
        const b = { x: hx, y: hy, r: 18 + M.random() * 8 };
        const x = boardCtx();
        x.globalCompositeOperation = 'destination-out';
        x.fillStyle = '#000';
        x.beginPath();
        x.save();
        x.translate(b.x, b.y);
        N4.smoothClosed(x, N4.randPoly(b.r, 9));
        x.restore();
        x.fill();
        x.globalCompositeOperation = 'source-atop';
        x.strokeStyle = '#f0cf98';
        x.lineWidth = 4;
        x.beginPath();
        x.arc(b.x, b.y, b.r + 1, 0, TAU);
        x.stroke();
        x.globalCompositeOperation = 'source-over';
        const gw = M.ceil(BOARD.w / 10);
        for (let gy = 0; gy < M.ceil(BOARD.h / 10); gy++)
          for (let gx = 0; gx < gw; gx++) {
            const px = BOARD.x0 + gx * 10 + 5, py = BOARD.y0 + gy * 10 + 5;
            if ((px - b.x) ** 2 + (py - b.y) ** 2 < b.r * b.r) H.boardGrid[gy * gw + gx] = 0;
          }
        H.boardHoles.push(b);
        // くずがぱらぱら落ちて積もる
        N4.fx.crumbs(sx, sy, H.baselineY(sx) + 30 - sy, 14, N4.COL.slab, 160);
        // ゆれたタイルが落ちることも
        for (const q of H.tiles) {
          const d = M.hypot(q.lx - hx, q.ly - hy);
          if (d < 90) { q.loose = (q.loose || 0) + 0.25; q.wobV += 8; }
        }
        H.markChanged();
        N4.world.activity += 1;
        N4.bus.emit('knock', { x: sx, y: sy, roof: true, board: true });
      },
      dragStart(sx, sy) {
        this.tap(sx, sy);
        const p = new (N4.Piece)('slab', { r: 22, poly: N4.randPoly(22, 7) });
        N4.pieces.pick(p, sx, sy);
        this.held = p;
      },
      dragMove(sx, sy) { if (this.held) N4.pieces.moveHeld(this.held, sx, sy); },
      dragEnd(sx, sy, vx, vy) { if (this.held) N4.pieces.drop(this.held, sx, sy, vx, vy); this.held = null; },
      heldPiece() { return this.held; },
    };
  }

  function stackHandler(p, idx) {
    return {
      kind: 'stack',
      piece: p,
      tap(sx, sy) {
        H.stackV += (M.random() < 0.5 ? -1 : 1) * 1.5;
        const consumed = N4.pieces.bite(p, 0, -p.r * 0.5, sx, sy, { house: true, groundY: H.baselineY(sx) + 40, z: H.baselineY(sx) - sy, where: 'stack' });
        if (consumed) { removeFrom(H.stack, p); H.markChanged(); }
        N4.world.activity += 1;
      },
      dragStart(sx, sy) {
        // 上に乗っているものは落ちる
        const above = H.stack.splice(idx);
        above.shift();
        for (const q of above) fallFromStack(q);
        N4.pieces.pick(p, sx, sy);
        H.markChanged();
      },
      dragMove(sx, sy) { N4.pieces.moveHeld(p, sx, sy); },
      dragEnd(sx, sy, vx, vy) { N4.pieces.drop(p, sx, sy, vx, vy); },
      heldPiece() { return p; },
    };
  }
  function fallFromStack(q) {
    const s = H.toScreen(ROOF.TM[0], ROOF.TM[1] - 40);
    q.attach = null;
    N4.pieces.launch(q, s[0] + (M.random() - 0.5) * 40, s[1], H.baselineY(s[0]) + 40 + M.random() * 80, (M.random() - 0.5) * 300, 60, 200);
  }
  function toppleStack() {
    const n = M.max(1, (H.stack.length / 2) | 0);
    const fall = H.stack.splice(H.stack.length - n);
    for (const q of fall) fallFromStack(q);
    H.stackAng *= 0.3;
    N4.audio.whoosh(H.C.x);
    H.markChanged();
    N4.bus.emit('topple', {});
  }

  function pillarHandler(pl, hx, hy) {
    return {
      kind: 'pillar',
      tap(sx, sy) {
        pl.sq = 0.6;
        pl.bendV += (M.random() - 0.5) * 3;
        const gy = hy - pl.hy;
        N4.world.activity += 1;
        if (pl.licks % 3 < 2) {
          pl.licks++;
          pl.gloss.push(gy);
          if (pl.gloss.length > 8) pl.gloss.shift();
          pl.dirty = true;
          N4.audio.lick(sx);
          N4.audio.chime(sx, 3 + pl.idx * 2, 0.5);
          N4.fx.sparkles(sx, sy, 3, '#ffffff');
          N4.bus.emit('lick', { x: sx, y: sy, pillar: pl });
        } else {
          pl.licks++;
          breakPillarTop(pl, sx, sy);
        }
      },
      dragStart() { pl.held = true; this.sx0 = null; },
      dragMove(sx, sy) {
        if (this.sx0 === null) this.sx0 = sx;
        pl.bend = N4.clamp((sx - this.sx0) / 120, -1.2, 1.2);
        if (M.abs(pl.bend) > 1.1 && !this.snapped) {
          this.snapped = true;
          pl.held = false;
          breakPillarTop(pl, sx, sy, true);
        }
      },
      dragEnd(sx) {
        pl.held = false;
        pl.bendV = -pl.bend * 6;
        if (!this.snapped) {
          N4.audio.boing(sx, 0.7);
          N4.audio.chime(sx, 2 + pl.idx, 0.6);
        }
      },
    };
  }
  function breakPillarTop(pl, sx, sy, fling) {
    if (pl.L < 120) {
      N4.audio.chime(sx, 1, 0.4);
      pl.sq = 1;
      return;
    }
    const top = H.toScreen(pl.hx, pl.hy - pl.L + 30);
    N4.audio.snap(sx);
    N4.audio.chime(sx, 6, 0.7);
    let q;
    if (pl.hook) {
      pl.hook = false;
      pl.L -= 40;
      q = new (N4.Piece)('cane', { r: 46 });
    } else {
      pl.L -= 60;
      q = new (N4.Piece)('cane', { r: 34 });
      q.noHook = true;
    }
    q.gloss = M.min(2, pl.gloss.length);
    pl.dirty = true;
    N4.fx.crumbs(top[0], top[1], H.baselineY(top[0]) - top[1], 5, '#ffffff', 100, true);
    N4.fx.sparkles(top[0], top[1], 6, '#ffd0d8');
    N4.pieces.launch(q, top[0], top[1], H.baselineY(top[0]) + 30 + M.random() * 50, fling ? pl.bend * 200 : (M.random() - 0.5) * 120, 40, 150);
    H.markChanged();
    N4.bus.emit('pillarbreak', { x: sx, y: sy });
  }

  function removeFrom(arr, p) {
    const i = arr.indexOf(p);
    if (i >= 0) arr.splice(i, 1);
  }
  H.removeFrom = removeFrom;

  // ---------- くっつける（建て直し・増築） ----------
  H.tryAttach = function (p, sx, sy, byChar) {
    const l = H.toLocal(sx, sy);
    const hx = l[0], hy = l[1];
    // 屋根のてっぺんより上：積み上げ
    if (hy < ROOF.TM[1] + 30 && hy > ROOF.TM[1] - 160 - H.stack.length * 50 && M.abs(hx - ROOF.TM[0]) < 160) {
      if (H.stack.length >= 9) {
        toppleStack();
        return false;
      }
      p.attach = 'stack';
      p.stackDX = (M.random() - 0.5) * 8;
      p.stackRot = p.kind === 'cane' ? 0 : (M.random() - 0.5) * 0.2;
      H.stack.push(p);
      H.stackV += (M.random() - 0.5) * 0.6;
      p.sqV += 10;
      finishAttach(p, sx, sy, 'stack', byChar);
      return true;
    }
    if (inRoofPoly(hx, hy)) {
      // 欠けているタイルの場所なら元に戻す
      const slot = H.tiles.find((q) => q.missing && M.hypot(q.lx - hx, q.ly - hy) < 40) || findMissingNear(hx, hy);
      if (slot && (p.kind === 'gum' || p.kind === 'disc') && !slot.inList) {
        // 欠けた場所を埋める
        slot.missing = false;
        slot.kind = p.kind;
        slot.color = p.color;
        slot.r = p.kind === 'gum' ? 30 : slot.r;
        slot.bites = p.bites;
        slot.cuts = p.cuts;
        slot.wet = p.wet; slot.sugar = p.sugar; slot.coat = p.coat;
        slot.dirty = true;
        slot.loose = 0;
        slot.sqV = 12;
        p.remove = true;
        removeFrom(N4.pieces.list, p);
        finishAttach(slot, sx, sy, 'roof', byChar);
        return true;
      }
      p.attach = 'roof';
      p.lx = hx;
      p.ly = hy;
      p.rot = p.kind === 'cane' ? -0.3 + M.random() * 0.6 : (M.random() - 0.5) * 0.4;
      p.loose = 0;
      p.wob = 0; p.wobV = 0;
      p.flatOnRoof = 1;
      H.extra.push(p);
      finishAttach(p, sx, sy, 'roof', byChar);
      return true;
    }
    for (const f of [H.faces.R, H.faces.F]) {
      const fp = f.toFace(hx, hy);
      if (!f.inside(fp[0], fp[1], -4)) continue;
      p.attach = f.id;
      p.fx = fp[0];
      p.fy = fp[1];
      p.rot = p.kind === 'cookie' || p.kind === 'slab' ? M.random() * TAU : (M.random() - 0.5) * 0.3;
      f.pieces.push(p);
      // 穴をふさいだ？
      const hole = f.holes.find((h) => M.hypot(h.x - fp[0], h.y - fp[1]) < h.r + p.r * 0.5);
      if (hole) {
        // 穴の光をふさぐ
        const x = f.ctx(f.hole);
        x.globalCompositeOperation = 'destination-out';
        x.fillStyle = '#000';
        x.beginPath();
        x.arc(fp[0], fp[1], p.r * 0.95, 0, TAU);
        x.fill();
      }
      finishAttach(p, sx, sy, hole ? 'patch' : 'wall', byChar);
      return true;
    }
    return false;
  };
  function findMissingNear(hx, hy) {
    let best = null, bd = 50;
    for (const q of H.tiles) {
      if (!q.missing) continue;
      const d = M.hypot(q.lx - hx, q.ly - hy);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }
  H.missingTiles = () => H.tiles.filter((q) => q.missing);
  function finishAttach(p, sx, sy, where, byChar) {
    p.held = null;
    p.rest = true;
    p.sqV = (p.sqV || 0) + 10;
    removeFrom(N4.pieces.list, p);
    N4.audio.petta(sx);
    N4.fx.sparkles(sx, sy, 7, '#fff3b0');
    H.markChanged();
    N4.world.activity += 3;
    N4.bus.emit('attach', { p, x: sx, y: sy, where, byChar: !!byChar });
  }

  // 家のダメージ具合（0 = 新品 〜 1 = ぼろぼろ）
  H.damage = () => N4.clamp(1 - H.matRatio, 0, 1);
  // 修理できそうな場所
  H.repairSpot = function () {
    const m = H.missingTiles();
    if (m.length && M.random() < 0.5) {
      const q = N4.pick(m);
      return { type: 'roof', tile: q, s: H.toScreen(q.lx, q.ly) };
    }
    const f = N4.pick(H.faceList);
    if (f.holes.length) {
      const h = N4.pick(f.holes);
      const l = f.toLocal(h.x, h.y);
      return { type: 'wall', s: H.toScreen(l[0], l[1]) };
    }
    if (m.length) {
      const q = N4.pick(m);
      return { type: 'roof', tile: q, s: H.toScreen(q.lx, q.ly) };
    }
    // どこでも：壁の空いた場所
    const fx = 40 + M.random() * (f.W - 80), fy = -40 - M.random() * 120;
    const l = f.toLocal(fx, fy);
    return { type: 'wall', s: H.toScreen(l[0], l[1]) };
  };
  H.doorScreen = function () {
    const F = H.faces.F;
    const l = F.toLocal((H.door.u0 + H.door.u1) / 2, 0);
    return H.toScreen(l[0], l[1]);
  };
})();
