// plate.js — caramel pool on the plate (polar grid around the pudding base)
(function () {
  'use strict';
  const G = window.G, M = G.M, TAU = M.TAU;
  const PU = 192, PR = 48;
  const R0 = 1.75, R1 = 2.92;
  class Pool {
    constructor() {
      this.PU = PU; this.PR = PR; this.R0 = R0; this.R1 = R1;
      this.P = new Float32Array(PU * PR);
      this.K = new Float32Array(PU * PR); // milky (cream/custard) tint
      this.fl = new Float32Array(PU * PR);
      this.bytes = new Uint8Array(PU * PR * 4);
      this.inner = new Float32Array(PU); // index of first free ring per angle
      this.dr = (R1 - R0) / PR;
      this.ripple = []; // {x,z,t}
    }
    ringR(k) { return R0 + (k + 0.5) * this.dr; }
    setInner(pud) {
      for (let i = 0; i < PU; i++) this.inner[i] = (pud.baseRadius((i + 0.5) / PU) - R0) / this.dr;
    }
    addAt(u, r, vol, milk) {
      const fi = M.wrap01(u) * PU - 0.5;
      const k = M.clamp(Math.round((r - R0) / this.dr - 0.5), 0, PR - 1);
      const i0 = Math.round(fi);
      // spread over 3 angular cells
      for (let d = -1; d <= 1; d++) {
        const i = ((i0 + d) % PU + PU) % PU;
        const w = d === 0 ? 0.5 : 0.25;
        const area = (TAU * this.ringR(k) / PU) * this.dr;
        const L = k * PU + i;
        this.P[L] += (vol * w) / area;
        if (milk) this.K[L] = Math.min(1, this.K[L] + milk * w);
      }
    }
    addDisk(x, z, rad, thick, milk) {
      const r = Math.hypot(x, z);
      const th = Math.atan2(x, z);
      const u = M.wrap01(th / TAU);
      const ku = (rad / (TAU * r)) * PU, kr = rad / this.dr;
      const ci = u * PU - 0.5, ck = (r - R0) / this.dr - 0.5;
      for (let dk = -Math.ceil(kr); dk <= Math.ceil(kr); dk++)
        for (let di = -Math.ceil(ku); di <= Math.ceil(ku); di++) {
          const k = Math.round(ck) + dk;
          if (k < 0 || k >= PR) continue;
          const ii = Math.round(ci) + di;
          const xx = (ii - ci) / ku, yy = (k - ck) / kr;
          const d2 = xx * xx + yy * yy;
          if (d2 > 1) continue;
          const i = ((ii % PU) + PU) % PU, L = k * PU + i;
          const t = thick * (1 - d2 * d2);
          if (this.P[L] < t) this.P[L] = t;
          if (milk) this.K[L] = Math.max(this.K[L], milk * (1 - d2));
        }
    }
    thickAt(x, z) {
      const r = Math.hypot(x, z);
      if (r < R0 || r > R1) return 0;
      const u = M.wrap01(Math.atan2(x, z) / TAU);
      const i = Math.floor(u * PU) % PU, k = M.clamp(Math.floor((r - R0) / this.dr), 0, PR - 1);
      return this.P[k * PU + i];
    }
    smear(x, z, dx, dz) {
      const r = Math.hypot(x, z);
      if (r < R0 || r > R1) return;
      const u = M.wrap01(Math.atan2(x, z) / TAU);
      const ci = Math.round(u * PU - 0.5), ck = Math.round((r - R0) / this.dr - 0.5);
      const r2 = Math.hypot(x + dx, z + dz);
      const u2 = M.wrap01(Math.atan2(x + dx, z + dz) / TAU);
      const si = Math.round(M.adiff(u2, u) * PU), sk = Math.round((r2 - r) / this.dr);
      if (!si && !sk) return;
      for (let dk = -2; dk <= 2; dk++)
        for (let di = -3; di <= 3; di++) {
          const k = ck + dk;
          if (k < 0 || k >= PR) continue;
          const i = ((ci + di) % PU + PU) % PU;
          const w = Math.max(0, 1 - Math.hypot(di / 3.5, dk / 2.5)) * 0.4;
          const tk = M.clamp(k + sk, 0, PR - 1), ti = ((i + si) % PU + PU) % PU;
          const L = k * PU + i, T = tk * PU + ti;
          const s = this.P[L] * w;
          this.P[L] -= s; this.P[T] += s;
          const m = this.K[L] * w;
          this.K[L] -= m * 0.5; this.K[T] = Math.min(1, this.K[T] + m * 0.5);
        }
    }
    step(dt) {
      const P = this.P, F = this.fl, dr = this.dr;
      // gravity current: flux ~ h^3 * grad(h)
      const kk = 0.9;
      for (let k = 0; k < PR; k++) {
        const r = this.ringR(k);
        const ds = (TAU * r) / PU;
        for (let i = 0; i < PU; i++) {
          const L = k * PU + i;
          if (k < this.inner[i] - 0.5) { P[L] = 0; continue; }
          F[L] = 0;
        }
      }
      // radial
      for (let k = 0; k < PR - 1; k++)
        for (let i = 0; i < PU; i++) {
          const a = k * PU + i, b = a + PU;
          const ha = P[a], hb = P[b];
          const hm = (ha + hb) * 0.5;
          let q = kk * hm * hm * hm * (ha - hb) / (dr * dr) * dt * 0.0016;
          if (k < this.inner[i]) q = Math.max(q, ha * 0.3); // push out from under the pudding
          q = M.clamp(q, -hb * 0.24, ha * 0.24);
          F[a] -= q; F[b] += q * (this.ringR(k) / this.ringR(k + 1));
        }
      // angular
      for (let k = 0; k < PR; k++) {
        const ds = (TAU * this.ringR(k)) / PU;
        for (let i = 0; i < PU; i++) {
          const a = k * PU + i, b = k * PU + ((i + 1) % PU);
          const ha = P[a], hb = P[b], hm = (ha + hb) * 0.5;
          let q = kk * hm * hm * hm * (ha - hb) / (ds * ds) * dt * 0.0016;
          q = M.clamp(q, -hb * 0.2, ha * 0.2);
          F[a] -= q; F[b] += q;
        }
      }
      const n = PU * PR;
      this.tot = this.tot || 0;
      const dry = 0.0012 + Math.max(0, this.tot - 900) * 0.000004;
      let tot = 0;
      for (let L = 0; L < n; L++) {
        let v = P[L] + F[L];
        // the rim stops it, very slow drying (faster if the plate gets too full)
        v -= v * dt * dry;
        tot += v;
        P[L] = v < 0 ? 0 : v;
        if (this.K[L] > 0) this.K[L] -= this.K[L] * dt * 0.004;
      }
      this.tot = tot;
      // outer rim wall
      for (let i = 0; i < PU; i++) {
        const L = (PR - 1) * PU + i;
        P[L - PU] += P[L] * 0.5;
        P[L] *= 0.5;
      }
      for (let n2 = this.ripple.length - 1; n2 >= 0; n2--) {
        this.ripple[n2].t += dt;
        if (this.ripple[n2].t > 2.5) this.ripple.splice(n2, 1);
      }
    }
    pack() {
      const b = this.bytes, P = this.P, K = this.K, n = PU * PR;
      for (let L = 0; L < n; L++) {
        let v = P[L] * 150;
        b[L * 4] = v > 255 ? 255 : v;
        b[L * 4 + 1] = K[L] * 255;
        b[L * 4 + 2] = 0;
        b[L * 4 + 3] = 255;
      }
      return b;
    }
    total() { return this.tot || 0; }
  }
  G.Pool = Pool;
})();
