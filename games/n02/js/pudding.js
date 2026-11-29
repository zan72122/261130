// pudding.js — the giant pudding: deformable jelly mesh + caramel / cream / stain fields
(function () {
  'use strict';
  const G = window.G, M = G.M;
  const TAU = M.TAU;
  const GU = 128, GV = 56; // geometry grid
  const LU = 192, LV = 96; // liquid grid (2x)
  const CSCALE = 2.4; // texture encode scale for caramel thickness

  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
  }

  class Pudding {
    constructor() {
      this.GU = GU; this.GV = GV; this.LU = LU; this.LV = LV;
      this.H = 2.5;
      this.buildProfile();
      const rng = M.mulberry(11);
      this.lumps = [];
      for (let k = 0; k < 26; k++) {
        this.lumps.push({
          u: rng(), v: 0.06 + rng() * 0.74,
          a: (0.045 + rng() * 0.085) * (rng() < 0.25 ? -0.7 : 1),
          su: 0.03 + rng() * 0.045, sv: 0.045 + rng() * 0.08,
          ph: rng() * TAU, fr: 0.05 + rng() * 0.12, du: (rng() - 0.5) * 0.0015,
        });
      }
      this.lumps.push({ u: 0.1, v: 0.33, a: 0.085, su: 0.07, sv: 0.16, ph: 0, fr: 0.04, du: 0 });
      this.lumps.push({ u: 0.93, v: 0.45, a: 0.06, su: 0.06, sv: 0.12, ph: 1, fr: 0.05, du: 0 });
      this.lumps.push({ u: 0.0, v: 0.15, a: 0.05, su: 0.09, sv: 0.1, ph: 2, fr: 0.03, du: 0 });
      const NG = GU * GV;
      this.D = new Float32Array(NG);
      this.W = new Float32Array(NG);
      this.Wv = new Float32Array(NG);
      this.P0 = new Float32Array(NG * 3);
      this.N0 = new Float32Array(NG * 3);
      this.P = new Float32Array(NG * 3);
      this.N = new Float32Array(NG * 3);
      this.R = new Float32Array(NG); // effective radius factor (for steering)
      const NL = LU * LV;
      this.C = new Float32Array(NL);
      this.S = new Float32Array(NL);
      this.Kc = new Float32Array(NL);
      this.CUT = new Float32Array(NL);
      this.out = new Float32Array(NL);
      this.liqBytes = new Uint8Array(NL * 4);
      this.geoBytes = new Uint8Array(NG * 4);
      this.agents = [];
      this.sx = 0; this.vx = 0; this.sz = 0; this.vz = 0; this.sy = 0; this.vy = 0;
      this.hScale = 1; this.removed = 0; this.time = 0;
      this.capLevel = 0.55; // caramel cap at summit
      this.capV = 0.84; // lower edge of the caramel cap (scalloped per column)
      this.capEdge = new Float32Array(LU);
      for (let i = 0; i < LU; i++) {
        const u = i / LU;
        this.capEdge[i] = 0.035 * (0.5 + 0.5 * Math.sin(u * TAU * 9 + 1.3)) * (0.6 + 0.4 * Math.sin(u * TAU * 4 + 0.4)) + 0.012 * Math.sin(u * TAU * 23);
      }
      this.sourceRate = 0.25; // rivulets per second from the summit
      this.sourceVol = 0.08;
      this.srcAcc = 0;
      this.eu = new Float32Array(this.lumps.length * GU);
      this.ev = new Float32Array(this.lumps.length * GV);
      this.vbo = new Float32Array((GU + 1) * GV * 8);
      const idx = [];
      for (let j = 0; j < GV - 1; j++)
        for (let i = 0; i < GU; i++) {
          const a = j * (GU + 1) + i, b = a + 1, c = a + (GU + 1), d = c + 1;
          idx.push(a, b, d, a, d, c);
        }
      this.indices = new Uint16Array(idx);
      this.liqStep = 0;
      this.energy = 0; // recent jiggle energy (for reactions)
      this.updateBase(0);
      this.updateMesh();
      // initial caramel cap at summit
      for (let j = 0; j < LV; j++) {
        const v = (j + 0.5) / LV;
        if (v > 0.84) for (let i = 0; i < LU; i++) this.C[j * LU + i] = 0.6 * M.sstep(0.84, 0.9, v);
      }
    }

    buildProfile() {
      const cp = [[2.2, 0], [2.14, 0.05], [2.03, 0.15], [1.9, 0.33], [1.78, 0.6], [1.64, 0.92], [1.5, 1.26], [1.36, 1.6], [1.2, 1.92], [1.04, 2.18], [0.84, 2.37], [0.56, 2.5], [0.25, 2.56], [0, 2.575]];
      const dense = [];
      for (let k = 0; k < cp.length - 1; k++) {
        const p0 = cp[Math.max(0, k - 1)], p1 = cp[k], p2 = cp[k + 1], p3 = cp[Math.min(cp.length - 1, k + 2)];
        for (let s = 0; s < 24; s++) dense.push(catmull(p0, p1, p2, p3, s / 24));
      }
      dense.push(cp[cp.length - 1]);
      const cum = [0];
      for (let k = 1; k < dense.length; k++) cum.push(cum[k - 1] + Math.hypot(dense[k][0] - dense[k - 1][0], dense[k][1] - dense[k - 1][1]));
      this.arc = cum[cum.length - 1];
      this._dense = dense; this._cum = cum;
      this.prR = new Float32Array(GV); this.prY = new Float32Array(GV);
      for (let j = 0; j < GV; j++) {
        const p = this.profAt(j / (GV - 1));
        this.prR[j] = p[0]; this.prY[j] = p[1];
      }
      this.lR = new Float32Array(LV); this.lSlope = new Float32Array(LV);
      for (let j = 0; j < LV; j++) {
        const v = (j + 0.5) / LV;
        const p = this.profAt(v), q = this.profAt(Math.min(1, v + 0.01)), q0 = this.profAt(Math.max(0, v - 0.01));
        this.lR[j] = Math.max(0.05, p[0]);
        const dy = q[1] - q0[1], dr = q[0] - q0[0];
        this.lSlope[j] = M.clamp(dy / (Math.hypot(dy, dr) || 1), 0.05, 1);
      }
    }
    profAt(v) {
      const target = M.clamp(v, 0, 1) * this.arc, cum = this._cum, d = this._dense;
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] < target) lo = mid; else hi = mid;
      }
      const t = (target - cum[lo]) / (cum[hi] - cum[lo] || 1);
      return [M.lerp(d[lo][0], d[hi][0], t), M.lerp(d[lo][1], d[hi][1], t)];
    }

    // base shape: profile + slowly breathing lumps
    updateBase(t) {
      const L = this.lumps, nL = L.length;
      for (let k = 0; k < nL; k++) {
        const lp = L[k];
        lp.u = M.wrap01(lp.u + lp.du * 0.016);
        for (let i = 0; i < GU; i++) {
          const du = M.adiff(i / GU, lp.u);
          this.eu[k * GU + i] = Math.exp(-(du * du) / (lp.su * lp.su));
        }
        const amp = lp.a * (1 + 0.18 * Math.sin(t * lp.fr * 2 + lp.ph));
        for (let j = 0; j < GV; j++) {
          const dv = j / (GV - 1) - lp.v;
          this.ev[k * GV + j] = amp * Math.exp(-(dv * dv) / (lp.sv * lp.sv));
        }
      }
      const P0 = this.P0;
      for (let j = 0; j < GV; j++) {
        const v = j / (GV - 1);
        const r0 = this.prR[j], y0 = this.prY[j];
        const fade = M.sstep(0.0, 0.07, v) * (1 - M.sstep(0.8, 0.98, v));
        for (let i = 0; i < GU; i++) {
          const th = (i / GU) * TAU;
          let Ls = 0;
          for (let k = 0; k < nL; k++) Ls += this.eu[k * GU + i] * this.ev[k * GV + j];
          Ls += 0.03 * Math.sin(v * 22 + 1.8 * Math.sin(th * 2 + 0.5) + Math.sin(th) * 1.2 + t * 0.05) * (1 - v * 0.8) * fade;
          // draped lobes running down the slopes
          Ls += 0.03 * Math.sin(th * 6 + 0.9 * Math.sin(v * 7 + th * 2) + 0.7) * Math.sqrt(Math.max(0, 1 - v)) * fade;
          const r = r0 * (1 + Ls * fade + 0.012 * Math.sin(th * 3 + 1.0) * (1 - v));
          const id = (j * GU + i) * 3;
          P0[id] = r * Math.sin(th);
          P0[id + 1] = y0 + 0.05 * Ls * fade;
          P0[id + 2] = r * Math.cos(th);
          this.R[j * GU + i] = r;
        }
      }
      this.computeNormals(P0, this.N0);
    }

    computeNormals(P, N) {
      for (let j = 0; j < GV; j++) {
        const jd = Math.max(0, j - 1), ju = Math.min(GV - 1, j + 1);
        for (let i = 0; i < GU; i++) {
          const il = (i + GU - 1) % GU, ir = (i + 1) % GU;
          const a = (j * GU + il) * 3, b = (j * GU + ir) * 3, c = (jd * GU + i) * 3, d = (ju * GU + i) * 3;
          const tux = P[b] - P[a], tuy = P[b + 1] - P[a + 1], tuz = P[b + 2] - P[a + 2];
          const tvx = P[d] - P[c], tvy = P[d + 1] - P[c + 1], tvz = P[d + 2] - P[c + 2];
          let nx = tuy * tvz - tuz * tvy, ny = tuz * tvx - tux * tvz, nz = tux * tvy - tuy * tvx;
          let l = Math.hypot(nx, ny, nz);
          const o = (j * GU + i) * 3;
          if (l < 1e-7 || j === GV - 1) { nx = 0; ny = 1; nz = 0; l = 1; }
          N[o] = nx / l; N[o + 1] = ny / l; N[o + 2] = nz / l;
        }
      }
    }

    updateMesh() {
      const P0 = this.P0, N0 = this.N0, P = this.P, W = this.W, D = this.D;
      const H = this.H, hs = this.hScale, sy = this.sy, sx = this.sx, sz = this.sz;
      for (let j = 0; j < GV; j++) {
        for (let i = 0; i < GU; i++) {
          const g = j * GU + i, o = g * 3;
          const disp = W[g] - D[g];
          let px = P0[o] + N0[o] * disp, py = P0[o + 1] + N0[o + 1] * disp, pz = P0[o + 2] + N0[o + 2] * disp;
          py *= hs;
          const spread = 1 + (1 - hs) * 0.7 * Math.max(0, 1 - py / H);
          px *= spread; pz *= spread;
          const hy = Math.max(0, py / H);
          py *= 1 + sy;
          const sq = 1 - 0.5 * sy * hy;
          px *= sq; pz *= sq;
          const f = Math.pow(hy, 1.5);
          px += sx * f; pz += sz * f;
          P[o] = px; P[o + 1] = py; P[o + 2] = pz;
        }
      }
      this.computeNormals(P, this.N);
      const vb = this.vbo, N = this.N;
      for (let j = 0; j < GV; j++)
        for (let i = 0; i <= GU; i++) {
          const g = (j * GU + (i % GU)) * 3, o = (j * (GU + 1) + i) * 8;
          vb[o] = P[g]; vb[o + 1] = P[g + 1]; vb[o + 2] = P[g + 2];
          vb[o + 3] = N[g]; vb[o + 4] = N[g + 1]; vb[o + 5] = N[g + 2];
          vb[o + 6] = i / GU; vb[o + 7] = j / (GV - 1);
        }
    }

    // ---- sampling helpers ----
    // surface point at continuous (u,v) on the deformed mesh, out=[x,y,z,nx,ny,nz]
    surf(u, v, out) {
      out = out || new Array(6);
      u = M.wrap01(u);
      const fu = u * GU, fv = M.clamp(v, 0, 1) * (GV - 1);
      const i0 = Math.floor(fu) % GU, i1 = (i0 + 1) % GU, j0 = Math.min(GV - 2, Math.floor(fv)), j1 = j0 + 1;
      const tu = fu - Math.floor(fu), tv = fv - j0;
      const P = this.P, N = this.N;
      const a = (j0 * GU + i0) * 3, b = (j0 * GU + i1) * 3, c = (j1 * GU + i0) * 3, d = (j1 * GU + i1) * 3;
      for (let k = 0; k < 3; k++) {
        out[k] = (P[a + k] * (1 - tu) + P[b + k] * tu) * (1 - tv) + (P[c + k] * (1 - tu) + P[d + k] * tu) * tv;
        out[k + 3] = (N[a + k] * (1 - tu) + N[b + k] * tu) * (1 - tv) + (N[c + k] * (1 - tu) + N[d + k] * tu) * tv;
      }
      const l = Math.hypot(out[3], out[4], out[5]) || 1;
      out[3] /= l; out[4] /= l; out[5] /= l;
      // lift by caramel thickness
      const ct = this.liqAt(this.C, u, v) * 0.045 + this.liqAt(this.Kc, u, v) * 0.04;
      out[0] += out[3] * ct; out[1] += out[4] * ct; out[2] += out[5] * ct;
      return out;
    }
    geoAt(F, u, v) {
      u = M.wrap01(u);
      const fu = u * GU, fv = M.clamp(v, 0, 1) * (GV - 1);
      const i0 = Math.floor(fu) % GU, i1 = (i0 + 1) % GU, j0 = Math.min(GV - 2, Math.floor(fv)), j1 = j0 + 1;
      const tu = fu - Math.floor(fu), tv = fv - j0;
      return (F[j0 * GU + i0] * (1 - tu) + F[j0 * GU + i1] * tu) * (1 - tv) + (F[j1 * GU + i0] * (1 - tu) + F[j1 * GU + i1] * tu) * tv;
    }
    liqAt(F, u, v) {
      u = M.wrap01(u);
      const fu = u * LU - 0.5, fv = M.clamp(v * LV - 0.5, 0, LV - 1.001);
      const iu = Math.floor(fu), j0 = Math.floor(fv), j1 = Math.min(LV - 1, j0 + 1);
      const i0 = ((iu % LU) + LU) % LU, i1 = (i0 + 1) % LU;
      const tu = fu - iu, tv = fv - j0;
      return (F[j0 * LU + i0] * (1 - tu) + F[j0 * LU + i1] * tu) * (1 - tv) + (F[j1 * LU + i0] * (1 - tu) + F[j1 * LU + i1] * tu) * tv;
    }
    radiusAt(u, v) {
      return this.geoAt(this.R, u, v) - this.geoAt(this.D, u, v);
    }
    rowR(v) { return Math.max(0.06, this.profAt(v)[0]); }
    // base radius per angle (for the plate pool)
    baseRadius(u) { return this.geoAt(this.R, u, 0) * (1 + (1 - this.hScale) * 0.7); }

    // ---- interactions ----
    // impulse at (u,v): strength ~ 0..1.5, dirX: screen side (-1..1)
    poke(u, v, strength, dirX) {
      const fu = M.wrap01(u) * GU, fv = v * (GV - 1);
      const rad = 4.2;
      for (let j = Math.max(1, Math.floor(fv - rad)); j <= Math.min(GV - 2, Math.ceil(fv + rad)); j++)
        for (let di = -Math.ceil(rad); di <= Math.ceil(rad); di++) {
          const i = ((Math.round(fu) + di) % GU + GU) % GU;
          const dd = (di + Math.round(fu) - fu) ** 2 + (j - fv) ** 2;
          const w = Math.exp(-dd / (rad * rad * 0.5));
          this.Wv[j * GU + i] -= strength * 2.4 * w;
        }
      let dx = dirX || 0;
      if (Math.abs(dx) < 0.5) dx = (dx >= 0 ? 1 : -1) * 0.5 + (Math.random() - 0.5) * 0.2;
      this.vx += strength * 1.7 * dx;
      this.vz += -strength * 0.35;
      this.vy -= strength * 0.75 * (0.4 + v);
      this.energy += strength;
    }
    // gentle press (stroking), leaves a tiny permanent groove
    press(u, v, amt) {
      const fu = M.wrap01(u) * GU, fv = v * (GV - 1);
      const rad = 2.9;
      for (let j = Math.max(1, Math.floor(fv - rad)); j <= Math.min(GV - 2, Math.ceil(fv + rad)); j++)
        for (let di = -4; di <= 4; di++) {
          const i = ((Math.round(fu) + di) % GU + GU) % GU;
          const dd = (di + Math.round(fu) - fu) ** 2 + (j - fv) ** 2;
          const w = Math.exp(-dd / (rad * rad * 0.5));
          const g = j * GU + i;
          this.W[g] -= amt * 0.02 * w;
          this.Wv[g] -= amt * 0.4 * w;
          if (this.D[g] < 0.035) this.D[g] += amt * 0.0016 * w;
        }
      this.energy += amt * 0.05;
    }
    // smear liquid along a drag (du,dv in uv units)
    smear(u, v, du, dv) {
      const ci = Math.round(M.wrap01(u) * LU - 0.5), cj = Math.round(v * LV - 0.5);
      const shI = Math.round(du * LU), shJ = Math.round(dv * LV);
      if (shI === 0 && shJ === 0) return;
      const rad = 3;
      for (const F of [this.C, this.Kc]) {
        for (let dj = -rad; dj <= rad; dj++)
          for (let di = -rad; di <= rad; di++) {
            const j = cj + dj;
            if (j < 0 || j >= LV) continue;
            const i = ((ci + di) % LU + LU) % LU;
            const w = Math.max(0, 1 - Math.hypot(di, dj) / (rad + 0.5)) * 0.35;
            const tj = M.clamp(j + shJ, 0, LV - 1), ti = ((i + shI) % LU + LU) % LU;
            const s = F[j * LU + i] * w;
            F[j * LU + i] -= s;
            F[tj * LU + ti] += s;
          }
      }
    }
    // scoop: removes material; returns {amt, car, stain, cream}
    scoop(u, v, want) {
      const fu = M.wrap01(u) * GU, fv = M.clamp(v, 0.03, 0.97) * (GV - 1);
      const rad = 3.0;
      let got = 0;
      const maxD = 0.42;
      for (let j = Math.max(1, Math.floor(fv - rad - 2)); j <= Math.min(GV - 2, Math.ceil(fv + rad + 2)); j++)
        for (let di = -8; di <= 8; di++) {
          const i = ((Math.round(fu) + di) % GU + GU) % GU;
          const dd = (di + Math.round(fu) - fu) ** 2 + (j - fv) ** 2;
          const w = Math.exp(-dd / (rad * rad * 0.45));
          const g = j * GU + i;
          const lim = maxD * Math.min(1, this.prR[j] / 1.2);
          const add = Math.min(want * 0.2 * w, Math.max(0, lim - this.D[g]));
          this.D[g] += add;
          got += add;
          // material pushed aside forms a soft lip around the hollow
          const ring = Math.exp(-((Math.sqrt(dd) - rad * 1.25) ** 2) / 1.2);
          if (this.D[g] > -0.05) this.D[g] -= want * 0.012 * ring;
          this.Wv[g] -= 0.25 * w;
        }
      // what was there?
      const car = this.liqAt(this.C, u, v), st = this.liqAt(this.S, u, v), cr = this.liqAt(this.Kc, u, v);
      // mark cut + remove liquid in the scoop area
      const ci = Math.round(M.wrap01(u) * LU - 0.5), cj = Math.round(v * LV - 0.5);
      for (let dj = -5; dj <= 5; dj++)
        for (let di = -6; di <= 6; di++) {
          const j = cj + dj;
          if (j < 0 || j >= LV) continue;
          const i = ((ci + di) % LU + LU) % LU;
          const w = Math.max(0, 1 - Math.hypot(di / 6, dj / 5));
          const L = j * LU + i;
          this.CUT[L] = Math.min(1, this.CUT[L] + w * 0.9);
          this.C[L] *= 1 - w * 0.7;
          this.Kc[L] *= 1 - w * 0.7;
          this.S[L] *= 1 - w * 0.5;
        }
      this.removed += got;
      this.vy -= 0.08;
      this.vx += (Math.random() - 0.5) * 0.25;
      return { amt: got, car, stain: st, cream: cr };
    }
    // fill dents (e.g. when a scoop is put back)
    fill(u, v, amt) {
      const fu = M.wrap01(u) * GU, fv = v * (GV - 1);
      for (let j = Math.max(1, Math.floor(fv - 3)); j <= Math.min(GV - 2, Math.ceil(fv + 3)); j++)
        for (let di = -4; di <= 4; di++) {
          const i = ((Math.round(fu) + di) % GU + GU) % GU;
          const g = j * GU + i;
          const w = Math.exp(-((di) ** 2 + (j - fv) ** 2) / 4);
          this.D[g] = Math.max(0, this.D[g] - amt * w);
        }
    }
    // add caramel (from pouring) at (u,v)
    addCaramel(u, v, vol, spawn) {
      this.paint(this.C, u, v, 0.09, Math.min(1.4, 0.7 + vol * 2), vol * 0.6);
      if (spawn !== false && vol > 0.01) this.spawnAgent(u, v, vol * 0.8, 0.06 + Math.random() * 0.04);
    }
    addCream(u, v, vol) {
      this.paint(this.Kc, u, v, 0.08, 0.8, vol);
    }
    // paint a disc of thickness T into a field; radius in world units
    paint(F, u, v, rad, T, budget) {
      const j0 = M.clamp(Math.round(v * LV - 0.5), 0, LV - 1);
      const r = this.lR[j0];
      const ru = (rad * LU) / (TAU * r), rv = (rad * LV) / this.arc;
      const ci = u * LU - 0.5, cj = v * LV - 0.5;
      const cellA = ((TAU * r) / LU) * (this.arc / LV);
      let used = 0;
      const iu = Math.ceil(Math.min(LU / 2, ru)), iv = Math.ceil(rv);
      for (let dj = -iv; dj <= iv; dj++) {
        const j = Math.round(cj) + dj;
        if (j < 0 || j >= LV) continue;
        for (let di = -iu; di <= iu; di++) {
          const ii = Math.round(ci) + di;
          const x = (ii - ci) / ru, y = (j - cj) / rv;
          const d2 = x * x + y * y;
          if (d2 > 1) continue;
          const i = ((ii % LU) + LU) % LU, L = j * LU + i;
          const tgt = T * Math.sqrt(1 - d2) * (d2 > 0.7 ? 1 - (d2 - 0.7) / 0.3 * 0.6 : 1);
          if (F[L] < tgt) {
            const add = tgt - F[L];
            F[L] = tgt;
            used += add * cellA;
          }
        }
      }
      return used;
    }
    spawnAgent(u, v, vol, w) {
      if (this.agents.length > 70) return;
      this.agents.push({ u: M.wrap01(u), v, vol, w: w || 0.065, du: (Math.random() - 0.5) * 0.02, age: 0, th: 0.75 + Math.random() * 0.35, stall: 0 });
    }

    // ---- simulation ----
    step(dt, t) {
      this.time = t;
      this.updateBase(t);
      // global springs
      const sub = Math.max(2, Math.ceil(dt * 120)), h = dt / sub;
      for (let s = 0; s < sub; s++) {
        // breathing target
        const by = 0.007 * Math.sin(t * 1.5) + 0.003 * Math.sin(t * 0.37);
        this.vx += (-90 * this.sx - 1.6 * this.vx) * h;
        this.sx += this.vx * h;
        this.vz += (-90 * this.sz - 1.6 * this.vz) * h;
        this.sz += this.vz * h;
        this.vy += (-240 * (this.sy - by) - 4.5 * this.vy) * h;
        this.sy += this.vy * h;
        this.stepWave(h);
      }
      this.sx = M.clamp(this.sx, -0.35, 0.35);
      this.sy = M.clamp(this.sy, -0.18, 0.18);
      this.energy *= Math.exp(-dt * 1.5);
      // idle micro-wobbles
      if (Math.random() < dt * 0.25) {
        const u = Math.random(), v = 0.2 + Math.random() * 0.6;
        this.poke(u, v, 0.05, 0);
      }
      // dents slowly heal (the jelly creeps) and the mountain settles
      const D = this.D;
      for (let g = GU; g < GU * GV; g++) D[g] *= 1 - dt * 0.004;
      if ((this.liqStep & 7) === 0) this.relaxDents();
      const targetH = 1 - 0.13 * (1 - Math.exp(-this.removed / 25));
      this.hScale += (targetH - this.hScale) * dt * 0.05;
      this.updateMesh();
      this.stepAgents(dt);
      this.liqAcc = (this.liqAcc || 0) + dt;
      while (this.liqAcc > 1 / 30) {
        this.liqAcc -= 1 / 30;
        this.stepLiquid(1 / 30);
      }
    }
    stepWave(h) {
      const W = this.W, V = this.Wv;
      const c2 = 58, k = 9, damp = 2.6;
      for (let j = 1; j < GV - 1; j++) {
        const row = j * GU;
        for (let i = 0; i < GU; i++) {
          const g = row + i;
          const l = row + ((i + GU - 1) % GU), r = row + ((i + 1) % GU);
          const lap = W[l] + W[r] + W[g - GU] + W[g + GU] - 4 * W[g];
          V[g] += (c2 * lap - k * W[g] - damp * V[g]) * h;
        }
      }
      for (let g = GU; g < GU * (GV - 1); g++) W[g] += V[g] * h;
      // pole = ring average
      let s = 0;
      const top = (GV - 2) * GU;
      for (let i = 0; i < GU; i++) s += W[top + i];
      s /= GU;
      for (let i = 0; i < GU; i++) W[(GV - 1) * GU + i] = s;
      for (let g = 0; g < GU * GV; g++) {
        if (W[g] > 0.3) W[g] = 0.3; else if (W[g] < -0.3) W[g] = -0.3;
      }
    }
    relaxDents() {
      // landslide: steep vertical dent gradients slump (material from above sinks)
      const D = this.D;
      for (let j = 1; j < GV - 2; j++)
        for (let i = 0; i < GU; i++) {
          const g = j * GU + i, up = g + GU;
          const diff = D[g] - D[up];
          if (diff > 0.07) {
            const m = (diff - 0.07) * 0.25;
            D[up] += m; D[g] -= m * 0.6;
          }
          // horizontal smoothing
          const l = j * GU + ((i + GU - 1) % GU), r = j * GU + ((i + 1) % GU);
          D[g] += (D[l] + D[r] - 2 * D[g]) * 0.03;
        }
    }
    stepAgents(dt) {
      const A = this.agents;
      for (let n = A.length - 1; n >= 0; n--) {
        const a = A[n];
        a.age += dt;
        const r = this.rowR(a.v);
        const j = M.clamp(Math.floor(a.v * LV), 0, LV - 1);
        const slope = this.lSlope[j];
        // steer toward valleys
        const e = 0.012;
        const Rl = this.radiusAt(a.u - e, a.v), Rr = this.radiusAt(a.u + e, a.v);
        a.du += (-(Rr - Rl) * 9 * slope - a.du * 3 + (Math.random() - 0.5) * 0.02) * dt;
        a.du = M.clamp(a.du, -0.25, 0.25);
        // dent pooling
        const dent = this.geoAt(this.D, a.u, a.v);
        const cap = (dent / 0.045) * 0.5;
        const here = this.liqAt(this.C, a.u, a.v);
        if (dent > 0.03 && here < cap * 0.95 && a.vol > 0.001) {
          // caramel collects in the scooped hollow (only the bottom half fills)
          const used = this.paint(this.C, a.u, a.v, a.w * 1.8, Math.min(cap, here + 3 * dt), 0);
          a.vol -= used * 0.6 + dt * 0.01;
          a.stall += dt;
          if (a.stall < 5) continue;
        }
        const speed = (0.05 + 0.24 * Math.min(1, a.vol / 0.12)) * (0.25 + slope) * (a.age < 0.6 ? a.age / 0.6 : 1);
        const ds = speed * dt;
        a.v -= ds / this.arc;
        a.u = M.wrap01(a.u + (a.du * ds * 6) / (TAU * r));
        if (a.v <= 0.006) {
          // pour into the pool
          a.v = 0.006;
          const pour = Math.min(a.vol, dt * 0.06 + a.vol * dt * 0.8);
          a.vol -= pour;
          if (G.pool) G.pool.addAt(a.u, this.baseRadius(a.u) + 0.04, pour * 1.6);
          this.paint(this.C, a.u, 0.012, a.w, a.th, 0);
          if (a.vol < 0.002) A.splice(n, 1);
          continue;
        }
        const used = this.paint(this.C, a.u, a.v, a.w, a.th * 1.15, 0);
        a.vol -= used * 0.55 + ds * 0.004;
        if (a.vol <= 0 || a.age > 60) {
          this.paint(this.C, a.u, a.v - 0.008, a.w * 1.6, a.th * 1.5, 0);
          A.splice(n, 1);
        }
      }
    }
    stepLiquid(dt) {
      this.liqStep++;
      const C = this.C, S = this.S, Kc = this.Kc, CUT = this.CUT, out = this.out;
      // summit source: keep a caramel cap and spawn rivulets
      for (let j = 0; j < LV; j++) {
        const v = (j + 0.5) / LV;
        if (v < this.capV - 0.08) continue;
        for (let i = 0; i < LU; i++) {
          const e = this.capV - this.capEdge[i];
          if (v < e) continue;
          const lvl = this.capLevel * (0.75 + 0.25 * M.sstep(e, e + 0.03, v)) * (v < e + 0.012 ? 1.2 : 1);
          const L = j * LU + i;
          if (C[L] < lvl) C[L] += (lvl - C[L]) * dt * 0.5;
        }
      }
      this.srcAcc += dt * this.sourceRate;
      while (this.srcAcc > 1) {
        this.srcAcc -= 1;
        const front = Math.random() < 0.8;
        const u = front ? M.wrap01((Math.random() - 0.5) * 0.5) : Math.random();
        const e = this.capV - this.capEdge[Math.floor(u * LU) % LU];
        this.spawnAgent(u, e + 0.01, this.sourceVol * (0.5 + Math.random()), 0.065 + Math.random() * 0.055);
      }
      // slow viscous creep downward + soak
      for (let j = 0; j < LV; j++) {
        const slope = this.lSlope[j], v = (j + 0.5) / LV;
        for (let i = 0; i < LU; i++) {
          const L = j * LU + i;
          const dent = this.geoAt(this.D, (i + 0.5) / LU, v);
          const hold = 0.14 + (dent / 0.045) * 0.5;
          const ex = C[L] - hold;
          let f = 0;
          if (ex > 0) {
            f = 0.3 * slope * ex * (ex + 0.12) * dt;
            if (f > ex * 0.4) f = ex * 0.4;
          }
          out[L] = f;
        }
      }
      for (let j = 0; j < LV; j++) {
        const ratio = j > 0 ? this.lR[j] / this.lR[j - 1] : 1;
        for (let i = 0; i < LU; i++) {
          const L = j * LU + i, f = out[L];
          if (f <= 0) continue;
          C[L] -= f;
          if (j > 0) C[L - LU] += f * ratio;
          else if (G.pool) G.pool.addAt((i + 0.5) / LU, this.baseRadius((i + 0.5) / LU) + 0.04, f * 0.006);
        }
      }
      // surface tension: smooth the inside of thick sheets (keeps rivulet edges, removes crumple)
      if ((this.liqStep & 1) === 0) {
        for (let j = 1; j < LV - 1; j++)
          for (let i = 0; i < LU; i++) {
            const L = j * LU + i;
            const c = C[L];
            if (c < 0.35) continue;
            const l = j * LU + ((i + LU - 1) % LU), r = j * LU + ((i + 1) % LU);
            const mn = Math.min(C[l], C[r], C[L - LU], C[L + LU]);
            if (mn < 0.3) continue;
            C[L] = c + ((C[l] + C[r] + C[L - LU] + C[L + LU]) * 0.25 - c) * 0.35;
          }
      }
      // cream glaze creep (slower)
      for (let j = 1; j < LV; j++) {
        const slope = this.lSlope[j];
        for (let i = 0; i < LU; i++) {
          const L = j * LU + i;
          const ex = Kc[L] - 0.22;
          if (ex > 0) {
            const f = Math.min(ex * 0.3, slope * ex * dt * 0.6);
            Kc[L] -= f;
            Kc[L - LU] += f;
          }
        }
      }
      // soak / decay
      const n = LU * LV;
      for (let L = 0; L < n; L++) {
        const c = C[L];
        if (c > 0.02) {
          const s = dt * 0.012 * Math.min(1, c) * (1 + 3 * CUT[L]);
          S[L] = Math.min(0.85, S[L] + s);
          // soaks in and thins: old caramel turns into stain, fresh drips stay glossy
          C[L] = c - c * dt * (c > 0.5 ? 0.006 : 0.016) - s * 0.05;
        }
        if (Kc[L] > 0) Kc[L] = Math.max(0, Kc[L] - dt * 0.004);
        if (CUT[L] > 0) CUT[L] = Math.max(0, CUT[L] - dt * 0.006);
      }
    }
    // pack liquid fields into RGBA8 for the GPU
    pack() {
      const b = this.liqBytes, C = this.C, S = this.S, Kc = this.Kc, CUT = this.CUT;
      const n = LU * LV;
      for (let L = 0; L < n; L++) {
        const o = L * 4;
        let c = (C[L] / CSCALE) * 255;
        b[o] = c > 255 ? 255 : c;
        b[o + 1] = S[L] * 255;
        let k = Kc[L] * 200;
        b[o + 2] = k > 255 ? 255 : k;
        b[o + 3] = CUT[L] * 255;
      }
      return b;
    }
    packGeo() {
      const b = this.geoBytes, D = this.D, n = GU * GV;
      for (let g = 0; g < n; g++) {
        const dv = D[g];
        let d = dv * 600;
        b[g * 4] = d > 255 ? 255 : d < 0 ? 0 : d;
        let l = -dv * 2550;
        b[g * 4 + 1] = l > 255 ? 255 : l < 0 ? 0 : l;
      }
      return b;
    }
    // total caramel coverage on the visible front (0..1), used for progression
    coverage() {
      let s = 0, n = 0;
      for (let j = 4; j < LV - 6; j += 2)
        for (let i = -40; i < 40; i += 2) {
          const L = j * LU + ((i + LU) % LU);
          s += this.C[L] > 0.2 ? 1 : 0;
          n++;
        }
      return s / n;
    }
    stainLevel() {
      let s = 0, n = 0;
      for (let L = 0; L < LU * LV; L += 7) { s += this.S[L]; n++; }
      return s / n;
    }
  }
  Pudding.CSCALE = CSCALE;
  G.Pudding = Pudding;
})();
