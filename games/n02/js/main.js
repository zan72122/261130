// main.js — bootstrap, camera, frame loop, input routing
(function () {
  'use strict';
  const G = window.G, M = G.M;
  const glc = document.getElementById('gl');
  const ov = document.getElementById('ov');
  const octx = ov.getContext('2d');
  G.octx = octx;
  const params = new URLSearchParams(location.search);
  G.fast = params.has('fast') ? parseFloat(params.get('fast')) || 4 : 1;
  G.errors = [];
  window.addEventListener('error', (e) => G.errors.push(String(e.message || e)));

  G.pud = new G.Pudding();
  G.pool = new G.Pool();
  G.pool.setInner(G.pud);

  const cam = (G.cam = {});
  let W = 0, H = 0, DPR = 1, renderScale = 1;
  G.view = { W: 0, H: 0, unit: 1 };

  function setupCamera() {
    const asp = W / H;
    cam.eye = [0, 2.3, 11.4];
    cam.target = [0, 1.28, 0];
    const dist = Math.hypot(cam.eye[0] - cam.target[0], cam.eye[1] - cam.target[1], cam.eye[2] - cam.target[2]);
    const halfW = 3.28;
    const tanH = halfW / dist;
    let tanV = tanH / asp;
    // keep the pudding top in view on tall screens
    tanV = Math.max(tanV, 0.205);
    cam.fovy = 2 * Math.atan(tanV);
    cam.view = M.lookAt(cam.eye, cam.target, [0, 1, 0]);
    cam.proj = M.persp(cam.fovy, asp, 0.5, 60);
    cam.vp = M.mul(cam.proj, cam.view);
    // inverse view (rigid transform)
    const v = cam.view, iv = new Float32Array(16);
    iv[0] = v[0]; iv[1] = v[4]; iv[2] = v[8];
    iv[4] = v[1]; iv[5] = v[5]; iv[6] = v[9];
    iv[8] = v[2]; iv[9] = v[6]; iv[10] = v[10];
    iv[12] = cam.eye[0]; iv[13] = cam.eye[1]; iv[14] = cam.eye[2]; iv[15] = 1;
    cam.invView = iv;
  }
  // world -> css px. returns [x, y, w]
  G.project = function (x, y, z, out) {
    const m = cam.vp;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    out = out || [0, 0, 0];
    out[0] = (cx / cw * 0.5 + 0.5) * W;
    out[1] = (0.5 - cy / cw * 0.5) * H;
    out[2] = cw;
    return out;
  };
  // css px -> world ray -> hit plane y=h
  G.unprojectToPlane = function (sx, sy, h) {
    const nx = (sx / W) * 2 - 1, ny = 1 - (sy / H) * 2;
    const tv = Math.tan(cam.fovy / 2), asp = W / H;
    // camera basis from view matrix rows
    const v = cam.view;
    const rx = [v[0], v[4], v[8]], uy = [v[1], v[5], v[9]], fz = [-v[2], -v[6], -v[10]];
    const dx = fz[0] + rx[0] * nx * tv * asp + uy[0] * ny * tv;
    const dy = fz[1] + rx[1] * nx * tv * asp + uy[1] * ny * tv;
    const dz = fz[2] + rx[2] * nx * tv * asp + uy[2] * ny * tv;
    const t = (h - cam.eye[1]) / dy;
    if (t < 0) return null;
    return [cam.eye[0] + dx * t, h, cam.eye[2] + dz * t];
  };

  // pick a point on the pudding surface under screen (sx,sy). returns {u,v,d} or null
  const pj = [];
  G.pickPudding = function (sx, sy, slack) {
    const pud = G.pud, P = pud.P, N = pud.N, GU = pud.GU, GV = pud.GV;
    const ex = cam.eye;
    if (pj.length !== GU * GV * 3) { pj.length = GU * GV * 3; }
    let best = -1, bd = 1e9;
    const tmp = [0, 0, 0];
    for (let g = 0; g < GU * GV; g++) {
      const o = g * 3;
      const vx = ex[0] - P[o], vy = ex[1] - P[o + 1], vz = ex[2] - P[o + 2];
      const facing = N[o] * vx + N[o + 1] * vy + N[o + 2] * vz;
      G.project(P[o], P[o + 1], P[o + 2], tmp);
      pj[o] = tmp[0]; pj[o + 1] = tmp[1]; pj[o + 2] = facing;
      if (facing <= 0) continue;
      const d = (tmp[0] - sx) ** 2 + (tmp[1] - sy) ** 2;
      if (d < bd) { bd = d; best = g; }
    }
    if (best < 0) return null;
    const bi = best % GU, bj = (best / GU) | 0;
    // refine inside neighbouring quads
    for (let dj = -1; dj <= 0; dj++)
      for (let di = -1; di <= 0; di++) {
        const j0 = bj + dj;
        if (j0 < 0 || j0 >= GV - 1) continue;
        const i0 = (bi + di + GU) % GU, i1 = (i0 + 1) % GU;
        const q = [[i0, j0], [i1, j0], [i1, j0 + 1], [i0, j0 + 1]];
        const pts = q.map(([i, j]) => [pj[(j * GU + i) * 3], pj[(j * GU + i) * 3 + 1]]);
        const uvs = q.map(([i, j], k) => [(bi + di + (k === 1 || k === 2 ? 1 : 0)) / GU, j / (GV - 1)]);
        for (const tri of [[0, 1, 2], [0, 2, 3]]) {
          const a = pts[tri[0]], b = pts[tri[1]], c = pts[tri[2]];
          const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
          if (Math.abs(d) < 1e-6) continue;
          const l1 = ((b[1] - c[1]) * (sx - c[0]) + (c[0] - b[0]) * (sy - c[1])) / d;
          const l2 = ((c[1] - a[1]) * (sx - c[0]) + (a[0] - c[0]) * (sy - c[1])) / d;
          const l3 = 1 - l1 - l2;
          if (l1 >= -0.01 && l2 >= -0.01 && l3 >= -0.01) {
            const ua = uvs[tri[0]], ub = uvs[tri[1]], uc = uvs[tri[2]];
            return { u: M.wrap01(l1 * ua[0] + l2 * ub[0] + l3 * uc[0]), v: l1 * ua[1] + l2 * ub[1] + l3 * uc[1], d: 0 };
          }
        }
      }
    const lim = (slack || 14) * G.view.unit;
    if (bd < lim * lim) return { u: bi / GU, v: bj / (GV - 1), d: Math.sqrt(bd) };
    return null;
  };
  // pudding surface point -> screen
  const sp = new Array(6);
  G.surfScreen = function (u, v, lift, out) {
    const s = G.pud.surf(u, v, sp);
    const l = lift || 0;
    const r = G.project(s[0] + s[3] * l, s[1] + s[4] * l, s[2] + s[5] * l, out);
    // facing amount
    const vx = cam.eye[0] - s[0], vy = cam.eye[1] - s[1], vz = cam.eye[2] - s[2];
    const vl = Math.hypot(vx, vy, vz);
    r[3] = (s[3] * vx + s[4] * vy + s[5] * vz) / vl;
    return r;
  };
  G.platePoint = function (sx, sy) {
    const p = G.unprojectToPlane(sx, sy, 0.0);
    if (!p) return null;
    const r = Math.hypot(p[0], p[2]);
    if (r > 3.02) return null;
    return p;
  };

  // ---------- lighting ----------
  const L = (G.light = {
    eye: null, keyDir: M.norm3([-0.55, 0.78, 0.6]), keyCol: [1.0, 0.97, 0.92],
    fillDir: M.norm3([0.9, 0.25, 0.15]), fillCol: [0.55, 0.5, 0.52],
    ambTop: [0.62, 0.6, 0.66], ambBot: [0.62, 0.56, 0.52], envTint: [1, 1, 1],
    winDir: M.norm3([0.9, 0.35, 0.15]), time: 0,
    skyTop: [0.84, 0.9, 0.96], skyBot: [0.97, 0.95, 0.9], bgTint: [1, 1, 1], grade: [1, 1, 1],
    rain: 0, rainbow: 0, cloud: 0.5, fog: 0, night: 0, sun: 0.6, sunPos: [0.92, 0.25], winUV: [0.9, 0.05, 1, 0.5], baseR: 2.15, glow: 0,
  });

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    G.view.W = W; G.view.H = H; G.view.unit = Math.min(W / 1194, H / 834);
    glc.width = Math.round(W * DPR * renderScale);
    glc.height = Math.round(H * DPR * renderScale);
    ov.width = Math.round(W * DPR);
    ov.height = Math.round(H * DPR);
    setupCamera();
    L.eye = cam.eye;
    // plate silhouette for the table shadow
    const c = G.project(0, -0.1, 0), r = G.project(3.25, -0.1, 0), f = G.project(0, -0.1, 3.25);
    const kc = document.createElement('canvas');
    G.Kitchen.paint(kc, W, H, Math.min(1.25, DPR * 0.75), { cx: c[0], cy: c[1] + (f[1] - c[1]) * 0.08, rx: r[0] - c[0], ry: (f[1] - c[1]) * 1.05 });
    L.winUV = G.Kitchen.winUV;
    if (G.Gfx.gl) G.Gfx.setKitchen(kc, 4.6 * Math.min(1.25, DPR * 0.75));
    G.kitchenCanvas = kc;
    if (G.Tools && G.Tools.layout) G.Tools.layout(W, H);
  }

  // ---------- init ----------
  if (!G.Gfx.init(glc)) {
    document.getElementById('fail').style.display = 'block';
    return;
  }
  resize();
  window.addEventListener('resize', () => setTimeout(resize, 60));
  if (G.Items && G.Items.init) G.Items.init();
  // warm-up: let a little caramel run before the first frame (an unfinished but living start)
  (function warm() {
    const pud = G.pud;
    [[0.02, 0.3], [0.93, 0.26], [0.12, 0.22], [0.96, 0.18], [0.07, 0.15], [0.9, 0.1], [0.045, 0.08], [0.15, 0.12]].forEach(([u, vol]) => pud.spawnAgent(u, 0.82, vol, 0.075));
    // some caramel already pooled on the plate (lobed puddles + droplets)
    for (let k = 0; k < 26; k++) {
      const a = (Math.random() - 0.5) * 2.6 + (Math.random() < 0.3 ? Math.PI : 0);
      const u = M.wrap01(a / M.TAU);
      G.pool.addAt(u, pud.baseRadius(u) + 0.05, 0.05 + Math.random() * 0.12);
    }
    for (let k = 0; k < 8; k++) {
      const a = (Math.random() - 0.5) * 2.8, r = 2.55 + Math.random() * 0.25;
      G.pool.addDisk(Math.sin(a) * r, Math.cos(a) * r, 0.03 + Math.random() * 0.04, 0.6, 0);
    }
    for (let k = 0; k < 540; k++) {
      pud.stepAgents(1 / 30);
      pud.stepLiquid(1 / 30);
      if (k % 3 === 0) G.pool.step(0.1);
    }
  })();
  if (G.Chars && G.Chars.init) G.Chars.init();
  if (G.Tools && G.Tools.init) G.Tools.init(W, H);
  if (G.Director && G.Director.init) G.Director.init();

  // ---------- loop ----------
  let last = performance.now(), simT = 0, frame = 0, slowAcc = 0;
  G.simTime = () => simT;
  const imps = new Float32Array(600 * 8);
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const total = dt * G.fast;
    const nsub = Math.max(1, Math.ceil(total / 0.05));
    const fdt = total / nsub;
    frame++;
    G.frame = frame;
    const pud = G.pud;
    for (let s = 0; s < nsub; s++) {
      simT += fdt;
      if (G.Director && G.Director.update) G.Director.update(fdt, simT, L);
      L.time = simT;
      pud.step(fdt, simT);
      G.pool.setInner(pud);
      G.pool.step(fdt);
      if (G.Items && G.Items.update) G.Items.update(fdt, simT);
      if (G.Chars && G.Chars.update) G.Chars.update(fdt, simT);
      if (G.Tools && G.Tools.update) G.Tools.update(fdt, simT);
      if (G.FX && G.FX.update) G.FX.update(fdt, simT);
    }
    L.baseR = pud.baseRadius(0);
    let nImp = 0;
    if (G.Items && G.Items.impostors) nImp = G.Items.impostors(imps);
    G.Gfx.render(glc.width, glc.height, cam, L, imps, nImp);
    // overlay
    octx.setTransform(DPR, 0, 0, DPR, 0, 0);
    octx.clearRect(0, 0, W, H);
    if (G.Items && G.Items.draw) G.Items.draw(octx, simT);
    if (G.Tools && G.Tools.drawBack) G.Tools.drawBack(octx, simT);
    if (G.Chars && G.Chars.draw) G.Chars.draw(octx, simT);
    if (G.FX && G.FX.draw) G.FX.draw(octx, simT);
    if (G.Tools && G.Tools.draw) G.Tools.draw(octx, simT);
    if (G.Director && G.Director.draw) G.Director.draw(octx, simT);
    // adaptive resolution if the device struggles
    slowAcc = slowAcc * 0.97 + (dt > 0.026 ? 1 : 0) * 0.03;
    if (slowAcc > 0.6 && renderScale > 0.7) {
      renderScale -= 0.15;
      slowAcc = 0;
      resize();
    }
  }
  requestAnimationFrame(loop);

  // ---------- input ----------
  const pointers = new Map();
  G.pointersDrag = () => { const a = []; for (const p of pointers.values()) if (p.drag) a.push(p.drag); return a; };
  function pos(e) { return [e.clientX, e.clientY]; }
  ov.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (G.Audio && G.Audio.unlock) G.Audio.unlock();
    try { ov.setPointerCapture(e.pointerId); } catch (_) {}
    const [x, y] = pos(e);
    const p = { id: e.pointerId, x, y, sx: x, sy: y, t0: performance.now(), moved: 0, lx: x, ly: y };
    pointers.set(e.pointerId, p);
    if (G.Tools && G.Tools.down) G.Tools.down(p);
    G.lastInput = simT;
  });
  ov.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const [x, y] = pos(e);
    p.moved += Math.hypot(x - p.x, y - p.y);
    p.lx = p.x; p.ly = p.y;
    p.x = x; p.y = y;
    if (G.Tools && G.Tools.move) G.Tools.move(p);
    G.lastInput = simT;
  });
  function up(e) {
    if (G.Audio && G.Audio.unlock) G.Audio.unlock();
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    pointers.delete(e.pointerId);
    if (G.Tools && G.Tools.up) G.Tools.up(p);
    G.lastInput = simT;
  }
  ov.addEventListener('pointerup', up);
  ov.addEventListener('pointercancel', up);
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('touchend', () => { if (G.Audio && G.Audio.unlock) G.Audio.unlock(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) last = performance.now(); });
  G.lastInput = 0;
})();
