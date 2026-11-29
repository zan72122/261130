// items.js — things that live on the pudding/plate: cherries, cream dollops, custard chunks, stuck spoons, ladders, sprinkles, petals
(function () {
  'use strict';
  const G = window.G, M = G.M, TAU = M.TAU;
  const I = (G.Items = {
    cherries: [], creams: [], chunks: [], spoons: [], ladders: [], sprinkles: [], petals: [],
  });
  const tmp = new Array(6), tmp2 = new Array(6), pr = [0, 0, 0, 0], pr2 = [0, 0, 0, 0];
  let uid = 1;
  I.uid = () => uid++;

  I.init = function () {
    // a slightly unfinished start: a couple of cherries, one ladder, one spoon
    I.addCherry('pud', { u: 0.97, v: 0.42 });
    I.addCherry('pud', { u: 0.07, v: 0.62 });
    I.addLadder(0.88, 0.06, 0.905, 0.4, 1);
    I.addSpoon(0.135, 0.36, -0.4);
    // a small, unfinished crown of cream on the summit
    [[0.0, 0.97, 0.3], [0.0, 0.86, 0.29], [0.075, 0.86, 0.26], [0.925, 0.86, 0.26], [0.16, 0.87, 0.22], [0.84, 0.87, 0.22], [0.5, 0.9, 0.28]].forEach(([u, v, s]) => { const d = I.addCream(u, v, s, 0); d.grow = 1; });
    I.addCherry('cream', { cream: I.creams[0], ox: 0.03, oz: 0.05 });
    I.addCherry('cream', { cream: I.creams[2], ox: -0.02, oz: 0.06 });
  };

  // ---------- cherries ----------
  I.addCherry = function (mode, o) {
    if (I.cherries.length > 44) {
      const i = I.cherries.findIndex((c) => c.mode === 'plate' || c.mode === 'pud');
      if (i >= 0) I.cherries.splice(i, 1);
    }
    const c = Object.assign({ id: I.uid(), mode, u: 0, v: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.088, sink: 0, wob: 0, wv: 0, age: 0, stem: Math.random() < 0.7, cream: null, ox: 0, oz: 0, sa: Math.random() * TAU }, o);
    I.cherries.push(c);
    return c;
  };
  I.cherryWorld = function (c, out) {
    out = out || [0, 0, 0];
    if (c.mode === 'pud') {
      const s = G.pud.surf(c.u, c.v, tmp);
      const l = c.r * (0.62 - c.sink * 0.35);
      out[0] = s[0] + s[3] * l; out[1] = s[1] + s[4] * l + c.wob * 0.02; out[2] = s[2] + s[5] * l;
    } else if (c.mode === 'cream' && c.cream) {
      const t = I.creamTop(c.cream);
      out[0] = t[0] + c.ox; out[1] = t[1] + c.r * 0.55 + c.wob * 0.02; out[2] = t[2] + c.oz;
    } else {
      out[0] = c.x; out[1] = c.y; out[2] = c.z;
    }
    return out;
  };

  // ---------- cream ----------
  I.addCream = function (u, v, size, stack) {
    if (I.creams.length > 70) { const d = I.creams.find((x) => x.v < 0.8) || I.creams[0]; d.melt = Math.max(d.melt, 0.85); }
    const d = { id: I.uid(), u, v, size: size || 0.2, stack: stack || 0, age: 0, melt: 0, seed: Math.random(), grow: 0, wob: 0, wv: 0, tint: 0 };
    I.creams.push(d);
    return d;
  };
  I.creamBase = function (d, out) {
    out = out || [0, 0, 0];
    const s = G.pud.surf(d.u, d.v, tmp);
    const up = d.stack;
    out[0] = s[0] + s[3] * d.size * 0.35;
    out[1] = s[1] + s[4] * d.size * 0.35 + up;
    out[2] = s[2] + s[5] * d.size * 0.35;
    return out;
  };
  I.creamTop = function (d, out) {
    const b = I.creamBase(d, out);
    const g = Math.min(1, d.grow);
    b[1] += d.size * (1.05 - d.melt * 0.6) * g;
    return b;
  };
  // where would a new dollop sit if dropped near (u,v)? stacks on existing cream
  I.stackAt = function (u, v) {
    let best = 0, near = null;
    for (const d of I.creams) {
      const du = M.adiff(u, d.u) * TAU * G.pud.rowR(v), dv = (v - d.v) * G.pud.arc;
      const dist = Math.hypot(du, dv);
      if (dist < d.size * 1.1) {
        const h = d.stack + d.size * (0.85 - d.melt * 0.5);
        if (h > best) { best = h; near = d; }
      }
    }
    return { stack: best, near };
  };

  // ---------- chunks (soft custard pieces on the plate) ----------
  I.addChunk = function (x, y, z, r, car, vx, vy, vz) {
    if (I.chunks.length > 26) I.chunks.shift();
    const c = { id: I.uid(), x, y, z, vx: vx || 0, vy: vy || 0, vz: vz || 0, r: r || 0.08, sy: 1, sv: 0, car: car || 0, age: 0, rest: false, flat: 0 };
    I.chunks.push(c);
    return c;
  };

  // ---------- spoons stuck in the pudding ----------
  I.addSpoon = function (u, v, ang, load) {
    if (I.spoons.length >= 14) I.spoons.shift();
    const s = { id: I.uid(), u, v, ang: ang || 0, len: 0.72 + Math.random() * 0.14, drip: Math.random(), load: load || 0.6, wob: 0, wv: 0, age: 0 };
    I.spoons.push(s);
    return s;
  };
  I.spoonEnds = function (s, outA, outB) {
    const p = G.pud.surf(s.u, s.v, tmp);
    const th = s.u * TAU;
    const tx = Math.cos(th), tz = -Math.sin(th);
    const side = Math.sign(Math.sin(th)) || 1;
    const lat = side * 0.55 + Math.sin(s.ang) * 0.25;
    let dx = p[3] * 0.42 + tx * lat, dy = p[4] * 0.42 + 0.62, dz = p[5] * 0.42 + tz * lat;
    const l = Math.hypot(dx, dy, dz);
    dx /= l; dy /= l; dz /= l;
    const w = s.wob * 0.08;
    const L = s.len;
    G.project(p[0] - dx * 0.05, p[1] - dy * 0.05, p[2] - dz * 0.05, outA);
    G.project(p[0] + dx * L + w, p[1] + dy * L, p[2] + dz * L, outB);
    const vx = G.cam.eye[0] - p[0], vy = G.cam.eye[1] - p[1], vz = G.cam.eye[2] - p[2];
    outA[3] = (p[3] * vx + p[4] * vy + p[5] * vz) / Math.hypot(vx, vy, vz);
    return [p[0] + dx * L, p[1] + dy * L, p[2] + dz * L];
  };

  // ---------- ladders ----------
  I.addLadder = function (u0, v0, u1, v1, build) {
    const L = { id: I.uid(), u0, v0, u1, v1, build: build === undefined ? 0 : build };
    I.ladders.push(L);
    return L;
  };
  I.ladderPoint = function (L, s, out) {
    const u = L.u0 + M.adiff(L.u1, L.u0) * s, v = M.lerp(L.v0, L.v1, s);
    return G.pud.surf(u, v, out);
  };

  I.addSprinkles = function (u, v, n) {
    const cols = ['#ff9fb8', '#9fd8ff', '#fff07a', '#b6f0a8', '#d6b4ff', '#ffffff', '#ffb37a'];
    for (let k = 0; k < n; k++) {
      if (I.sprinkles.length > 260) I.sprinkles.shift();
      I.sprinkles.push({ u: M.wrap01(u + (Math.random() - 0.5) * 0.06), v: M.clamp(v + (Math.random() - 0.5) * 0.08, 0.04, 0.95), c: M.pick(cols), a: Math.random() * Math.PI, age: 0 });
    }
  };
  I.addPetal = function (u, v, col) {
    if (I.petals.length > 60) I.petals.shift();
    I.petals.push({ u, v, c: col || M.pick(['#ffc6d6', '#ffd9e3', '#fbe0ff', '#fff3c4']), a: Math.random() * TAU, s: 0.8 + Math.random() * 0.5, age: 0 });
  };

  // ---------- update ----------
  I.update = function (dt, t) {
    const pud = G.pud;
    const jig = Math.min(1.5, Math.abs(pud.vx) * 0.8 + Math.abs(pud.vy) * 0.6);
    for (let n = I.cherries.length - 1; n >= 0; n--) {
      const c = I.cherries[n];
      c.age += dt;
      c.wv += (-120 * c.wob - 6 * c.wv) * dt + (pud.vy * 0.0) ;
      c.wob = M.clamp(c.wob + c.wv * dt, -1.5, 1.5);
      if (c.mode === 'pud') {
        // strong jiggles make cherries slide a little downhill (persistent)
        if (jig > 0.45 && Math.random() < dt * 3) { c.v = Math.max(0.03, c.v - 0.004 * jig); c.u = M.wrap01(c.u + (Math.random() - 0.5) * 0.003); }
        // sink slowly into soft spots
        c.sink = Math.min(1, c.sink + dt * 0.004);
        // dents under it -> roll in
        const dent = pud.geoAt(pud.D, c.u, c.v - 0.02);
        if (dent > pud.geoAt(pud.D, c.u, c.v) + 0.02) c.v -= dt * 0.03;
      } else if (c.mode === 'cream') {
        if (!c.cream || I.creams.indexOf(c.cream) < 0) {
          const b = I.cherryWorld(Object.assign({}, c, { mode: 'x' }));
          c.mode = 'pud';
          if (c.cream) { c.u = c.cream.u; c.v = c.cream.v; }
          c.cream = null;
        }
      } else if (c.mode === 'fall') {
        c.vy -= 9.8 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        landWorld(c, () => {});
      } else if (c.mode === 'plate') {
        c.y = c.r * 0.8 + Math.min(0.03, G.pool.thickAt(c.x, c.z) * 0.02);
      }
    }
    // cream: grow in, melt slowly, drip glaze
    const warm = G.light ? G.light.warm || 1 : 1;
    for (let n = I.creams.length - 1; n >= 0; n--) {
      const d = I.creams[n];
      d.age += dt;
      d.grow = Math.min(1, d.grow + dt * 3);
      d.wv += (-90 * d.wob - 5 * d.wv) * dt;
      d.wob = M.clamp(d.wob + d.wv * dt, -1.5, 1.5);
      if (jig > 0.2) d.wob += (Math.random() - 0.5) * jig * 0.05;
      d.melt = Math.min(1, d.melt + dt * (d.v > 0.8 ? 0.0018 : 0.0045) * warm);
      if (d.melt > 0.15 && Math.random() < dt * 0.5) pud.addCream(d.u, Math.max(0.02, d.v - 0.02), 0.01);
      if (d.melt > 0.5 && Math.random() < dt * 0.06) {
        // a creamy drip runs down
        pud.paint(pud.Kc, d.u, Math.max(0.02, d.v - 0.05), 0.05, 0.7, 0);
      }
      if (d.melt >= 1) I.creams.splice(n, 1);
    }
    for (let n = I.chunks.length - 1; n >= 0; n--) {
      const c = I.chunks[n];
      c.age += dt;
      if (!c.rest) {
        c.vy -= 9.8 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        const r = Math.hypot(c.x, c.z);
        const br = pud.baseRadius(M.wrap01(Math.atan2(c.x, c.z) / TAU));
        if (r < br + c.r * 0.6 && c.y < 0.5) {
          const k = (br + c.r * 0.6) / Math.max(0.01, r);
          c.x *= k; c.z *= k;
          c.vx += c.x * 0.6 * dt * 10; c.vz += c.z * 0.6 * dt * 10;
        }
        if (c.y <= c.r * 0.7) {
          c.y = c.r * 0.7;
          c.rest = true;
          c.sv = -2.5;
          if (G.Audio) G.Audio.plop(0.4 + c.r);
          G.pool.addDisk(c.x, c.z, c.r * 1.2, 0.0, 0.3);
        }
      } else {
        c.sv += (-140 * (c.sy - (1 - c.flat * 0.6)) - 5 * c.sv) * dt;
        c.sy += c.sv * dt;
        c.flat = Math.min(1, c.flat + dt * 0.012);
        c.y = c.r * 0.7 * c.sy;
        if (c.age > 40) c.r -= dt * 0.0012;
        if (Math.random() < dt * 0.2) G.pool.addDisk(c.x, c.z, c.r * 1.3, 0.0, 0.35);
        if (c.r < 0.03) I.chunks.splice(n, 1);
      }
    }
    for (const s of I.spoons) {
      s.age += dt;
      s.wv += (-80 * s.wob - 4 * s.wv) * dt - pud.vx * dt * 2;
      s.wob = M.clamp(s.wob + s.wv * dt, -1.5, 1.5);
      s.drip += dt * (0.12 + s.load * 0.1);
      if (s.drip > 1) {
        s.drip = 0;
        if (s.load > 0.05 && G.FX) {
          const A = [0, 0, 0, 0], B = [0, 0, 0, 0];
          const tip = I.spoonEnds(s, A, B);
          if (A[3] > 0.05) G.FX.drop(tip[0], tip[1] - 0.04, tip[2], 0.03);
          s.load = Math.max(0, s.load - 0.02);
        }
      }
      s.load = Math.min(1, s.load + dt * 0.004);
    }
    for (const L of I.ladders) if (L.build < 1 && L.auto) L.build = Math.min(1, L.build + dt * 0.25);
  };

  // land a falling world object on pudding or plate
  function landWorld(c, cb) {
    const pud = G.pud;
    const r = Math.hypot(c.x, c.z);
    const u = M.wrap01(Math.atan2(c.x, c.z) / TAU);
    // pudding surface at that height?
    if (c.y > 0 && c.y < pud.H * pud.hScale) {
      const v = M.clamp(c.y / (pud.H * pud.hScale) * 0.92, 0.02, 0.95);
      const rr = pud.radiusAt(u, v);
      if (r < rr + c.r) {
        c.mode = 'pud'; c.u = u; c.v = v; c.wv = -3;
        cb('pud');
        return;
      }
    }
    if (c.y <= c.r * 0.8) {
      c.y = c.r * 0.8;
      if (r > 2.95) { const k = 2.9 / r; c.x *= k; c.z *= k; }
      c.mode = 'plate';
      c.wv = -3;
      cb('plate');
    }
  }
  I.landWorld = landWorld;

  // ---------- GPU impostors ----------
  const w3 = [0, 0, 0];
  I.impostors = function (A) {
    let n = 0;
    const push = (x, y, z, r, type, sy, seed, ex) => {
      if (n >= 600) return;
      const o = n * 8;
      A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = r; A[o + 4] = type; A[o + 5] = sy; A[o + 6] = seed; A[o + 7] = ex;
      n++;
    };
    for (const d of I.creams) {
      const b = I.creamBase(d, w3);
      const g = M.easeOutBack(Math.min(1, d.grow));
      const m = d.melt, s = d.size * g;
      const wob = d.wob;
      // three swirled tiers, slumping as they melt
      push(b[0], b[1] + s * 0.1, b[2], s * (1 + m * 0.35), 1, 0.72 - m * 0.3, d.seed, d.tint);
      push(b[0] + wob * 0.05, b[1] + s * (0.55 - m * 0.3), b[2], s * (0.74 + m * 0.2), 1, 0.78 - m * 0.3, d.seed + 0.3, d.tint);
      if (m < 0.8) push(b[0] + wob * 0.1, b[1] + s * (0.92 - m * 0.55), b[2], s * (0.46 + m * 0.1) * (1 - m), 1, 0.9 - m * 0.3, d.seed + 0.6, d.tint);
    }
    for (const c of I.cherries) {
      if (c.mode === 'held' || c.mode === 'char' || c.mode === 'gone') continue;
      I.cherryWorld(c, w3);
      push(w3[0], w3[1], w3[2], c.r * (1 + c.wob * 0.08), 0, 0.95 - c.wob * 0.05, 0, 0);
    }
    for (const c of I.chunks) push(c.x, c.y, c.z, c.r * (1 + (1 - c.sy) * 0.6), 2, Math.max(0.3, c.sy * 0.8), c.id * 0.1, c.car);
    return n;
  };

  // ---------- 2D overlay drawing ----------
  function wood(ctx, pts, w, base, dark) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(110,60,25,0.22)';
    ctx.lineWidth = w + 3;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0] + 2, p[1] + 3) : ctx.moveTo(p[0] + 2, p[1] + 3)));
    ctx.stroke();
    ctx.strokeStyle = dark;
    ctx.lineWidth = w + 1.5;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    ctx.strokeStyle = base;
    ctx.lineWidth = w;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,235,0.55)';
    ctx.lineWidth = Math.max(1, w * 0.3);
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0] - w * 0.18, p[1] - w * 0.18) : ctx.moveTo(p[0] - w * 0.18, p[1] - w * 0.18)));
    ctx.stroke();
  }
  I.drawLadder = function (ctx, L) {
    const pud = G.pud;
    const len = L.build;
    if (len <= 0.01) return;
    const n = 12, A = [], B = [], F = [];
    const half = 0.12;
    for (let k = 0; k <= n; k++) {
      const s = (k / n) * len;
      const p = I.ladderPoint(L, s, tmp);
      const q = I.ladderPoint(L, Math.min(1, s + 0.05), tmp2);
      let dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2];
      if (k === n || s > 0.97) { const q0 = I.ladderPoint(L, s - 0.05, tmp2); dx = p[0] - q0[0]; dy = p[1] - q0[1]; dz = p[2] - q0[2]; }
      // side = dir x normal
      let sx = dy * p[5] - dz * p[4], sy = dz * p[3] - dx * p[5], sz = dx * p[4] - dy * p[3];
      const l = Math.hypot(sx, sy, sz) || 1;
      sx /= l; sy /= l; sz /= l;
      const lift = 0.06;
      const bx = p[0] + p[3] * lift, by = p[1] + p[4] * lift, bz = p[2] + p[5] * lift;
      A.push(G.project(bx - sx * half, by - sy * half, bz - sz * half, [0, 0, 0]));
      B.push(G.project(bx + sx * half, by + sy * half, bz + sz * half, [0, 0, 0]));
      const vx = G.cam.eye[0] - p[0], vy = G.cam.eye[1] - p[1], vz = G.cam.eye[2] - p[2];
      F.push((p[3] * vx + p[4] * vy + p[5] * vz) / Math.hypot(vx, vy, vz));
    }
    const fmid = F[(n / 2) | 0];
    if (fmid < 0.05) return;
    const u = G.view.unit;
    ctx.save();
    ctx.globalAlpha = M.clamp(fmid * 4, 0, 1);
    const rail = 5.6 * u, rung = 4.6 * u;
    // rungs first
    const steps = Math.max(2, Math.round(8 * len));
    for (let k = 1; k <= steps; k++) {
      const s = (k / (steps + 0.5)) * n;
      const i = Math.min(n - 1, Math.floor(s)), f = s - i;
      const a = [M.lerp(A[i][0], A[i + 1][0], f), M.lerp(A[i][1], A[i + 1][1], f)];
      const b = [M.lerp(B[i][0], B[i + 1][0], f), M.lerp(B[i][1], B[i + 1][1], f)];
      wood(ctx, [a, b], rung, '#efd4b4', '#b98f6c');
    }
    wood(ctx, A, rail, '#f1d7b6', '#b48a66');
    wood(ctx, B, rail, '#f1d7b6', '#b48a66');
    ctx.restore();
  };
  I.drawSpoon = function (ctx, s, A, B, alpha) {
    const u = G.view.unit;
    const dx = B[0] - A[0], dy = B[1] - A[1];
    const L = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(A[0], A[1]);
    ctx.rotate(ang);
    // shadow
    ctx.fillStyle = 'rgba(110,55,20,0.18)';
    ctx.beginPath();
    ctx.ellipse(L * 0.5 + 3, 5, L * 0.5, 4 * u, 0, 0, TAU);
    ctx.fill();
    // handle
    const hw0 = 4.6 * u, hw1 = 3.4 * u;
    const g = ctx.createLinearGradient(0, -hw0, 0, hw0);
    g.addColorStop(0, '#fffaf2');
    g.addColorStop(0.5, '#f3e7da');
    g.addColorStop(1, '#cdb9a6');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(150,120,100,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -hw0);
    ctx.lineTo(L - 15 * u, -hw1);
    ctx.lineTo(L - 15 * u, hw1);
    ctx.lineTo(0, hw0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // bowl at the outer end
    const bx = L - 2 * u;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, 0, 15 * u, 11.5 * u, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,180,165,0.6)';
    ctx.beginPath();
    ctx.ellipse(bx + 1.5 * u, 1.5 * u, 11 * u, 8 * u, 0, 0, TAU);
    ctx.fill();
    if (s && s.load > 0.05) {
      // caramel in the bowl + a hanging drip
      const cg = ctx.createRadialGradient(bx - 2 * u, -2 * u, 1, bx, 0, 9 * u);
      cg.addColorStop(0, '#f6b35f');
      cg.addColorStop(1, '#b8601c');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(bx + 1.5 * u, 1.5 * u, 10 * u * Math.min(1, s.load + 0.4), 7 * u * Math.min(1, s.load + 0.4), 0, 0, TAU);
      ctx.fill();
      ctx.rotate(-ang);
      const ex = Math.cos(ang) * bx, ey = Math.sin(ang) * bx;
      const dl = (4 + s.drip * 16) * u;
      ctx.fillStyle = '#c46d26';
      ctx.beginPath();
      ctx.moveTo(ex - 3 * u, ey + 4 * u);
      ctx.quadraticCurveTo(ex - 2.5 * u, ey + dl * 0.7, ex, ey + dl);
      ctx.quadraticCurveTo(ex + 2.5 * u, ey + dl * 0.7, ex + 3 * u, ey + 4 * u);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex, ey + dl, (2.4 + s.drip * 2) * u, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,240,220,0.8)';
      ctx.beginPath();
      ctx.arc(ex - 0.8 * u, ey + dl - 1 * u, 0.9 * u, 0, TAU);
      ctx.fill();
      ctx.rotate(ang);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(bx - 4 * u, -3 * u, 3 * u, 1.6 * u, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  // generic cherry sprite (2D), used for held/carried cherries & small puddings
  I.drawCherry2D = function (ctx, x, y, r, stem) {
    if (stem) {
      ctx.strokeStyle = '#7d5a2a';
      ctx.lineWidth = Math.max(1.2, r * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.8);
      ctx.quadraticCurveTo(x + r * 0.2, y - r * 1.8, x + r * 0.9, y - r * 2.1);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#ff6b6b');
    g.addColorStop(0.5, '#d9121c');
    g.addColorStop(1, '#8c0610');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.14, -0.6, 0, TAU);
    ctx.fill();
  };
  I.drawCream2D = function (ctx, x, y, r) {
    ctx.save();
    for (let k = 0; k < 3; k++) {
      const rr = r * [1, 0.74, 0.46][k];
      const yy = y - r * [0, 0.55, 0.95][k];
      const g = ctx.createRadialGradient(x - rr * 0.3, yy - rr * 0.4, rr * 0.1, x, yy, rr);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.7, '#fbf3e8');
      g.addColorStop(1, '#e2d2c0');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, yy, rr, rr * 0.72, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(205,185,165,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, yy + rr * 0.1, rr * 0.7, rr * 0.4, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();
  };

  I.draw = function (ctx, t) {
    const u = G.view.unit;
    for (const L of I.ladders) I.drawLadder(ctx, L);
    // sprinkles & petals
    for (const s of I.sprinkles) {
      const p = G.surfScreen(s.u, s.v, 0.03, pr);
      if (p[3] < 0.08) continue;
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(s.a);
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2 * u, 1.3 * u, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    for (const s of I.petals) {
      const p = G.surfScreen(s.u, s.v, 0.03, pr);
      if (p[3] < 0.08) continue;
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(s.a);
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.moveTo(0, -6 * u * s.s);
      ctx.quadraticCurveTo(6 * u * s.s, -2 * u * s.s, 0, 6 * u * s.s);
      ctx.quadraticCurveTo(-6 * u * s.s, -2 * u * s.s, 0, -6 * u * s.s);
      ctx.fill();
      ctx.restore();
    }
    const A = [0, 0, 0, 0], B = [0, 0, 0, 0];
    for (const s of I.spoons) {
      I.spoonEnds(s, A, B);
      if (A[3] < 0.02) { s.sx = undefined; continue; }
      s.sx = B[0]; s.sy = B[1]; s.ax = A[0]; s.ay = A[1];
      I.drawSpoon(ctx, s, A, B, M.clamp(A[3] * 5, 0, 1));
    }
    // cherry stems
    ctx.strokeStyle = '#6f5326';
    ctx.lineCap = 'round';
    for (const c of I.cherries) {
      if (!c.stem || c.mode === 'held' || c.mode === 'char' || c.mode === 'gone') continue;
      I.cherryWorld(c, w3);
      const p = G.project(w3[0], w3[1] + c.r * 0.85, w3[2], pr);
      const q = G.project(w3[0] + Math.cos(c.sa) * c.r * 0.6, w3[1] + c.r * 2.0, w3[2] + Math.sin(c.sa) * c.r * 0.3, pr2);
      ctx.lineWidth = 2.2 * u;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.quadraticCurveTo(p[0] + (q[0] - p[0]) * 0.1, q[1], q[0], q[1]);
      ctx.stroke();
    }
  };
})();
