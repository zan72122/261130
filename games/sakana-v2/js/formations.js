(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { PI, TAU, clamp, lerp, damp } = NS.M;

  const NAMES = ['vortex', 'whale', 'ribbon', 'heart'];

  class FormationEngine {
    constructor() {
      this.active = 'vortex';
      this.weights = { vortex: 1, whale: 0, ribbon: 0, heart: 0 };
      this.cruisePhase = 0;
      this.whaleCruiseActive = false;
      this.centerX = 0.5;
      this.centerY = 0.47;
      this.lastChangeAt = -10;
    }

    setFormation(name, time, onChanged) {
      if (!NAMES.includes(name)) return;
      if (this.active !== name && time - this.lastChangeAt > 1.2) {
        this.active = name;
        this.lastChangeAt = time;
        if (onChanged) onChanged(name);
      } else {
        this.active = name;
      }
    }

    update(dt, time, state) {
      // Smoothly blend formation weights for organic continuous morphing
      const speed = 1.45;
      let sum = 0;
      for (let i = 0; i < NAMES.length; i++) {
        const k = NAMES[i];
        const target = k === this.active ? 1 : 0;
        this.weights[k] = damp(this.weights[k], target, speed, dt);
        sum += this.weights[k];
      }
      if (sum > 0.0001) {
        for (let i = 0; i < NAMES.length; i++) {
          this.weights[NAMES[i]] /= sum;
        }
      }

      // Advance cruising phase (especially majestic when whale cruises at 60+ fish)
      const moodSpeed = lerp(0.7, 1.45, (state.mood + 1) * 0.5);
      this.cruisePhase += dt * (this.whaleCruiseActive ? 0.34 : 0.22) * moodSpeed;

      // Compute school center influenced by Axis 4 (tap spatial distribution) and cruising
      let tx = 0.5 + state.biasX * 0.17;
      let ty = 0.47 + state.biasY * 0.14;

      if (this.whaleCruiseActive && this.weights.whale > 0.25) {
        // Grand graceful panoramic whale cruise across the ocean
        const wFactor = this.weights.whale;
        tx += Math.sin(this.cruisePhase) * 0.21 * wFactor;
        ty += Math.sin(this.cruisePhase * 2) * 0.08 * wFactor - 0.03 * wFactor;
      } else {
        // Gentle breathing figure-8 drift so the school never feels frozen
        tx += Math.sin(time * 0.17) * 0.025;
        ty += Math.cos(time * 0.21) * 0.02;
      }

      // Gently pull toward center-top-of-chest around 30 fish if chest is still closed
      // so the vortex naturally swirls above the chest when exploring near center
      this.centerX = damp(this.centerX, clamp(tx, 0.24, 0.76), 1.6, dt);
      this.centerY = damp(this.centerY, clamp(ty, 0.28, 0.64), 1.6, dt);
    }

    // Compute formation target point & tangent flow vector for fish slot `idx` of `total`
    sampleSlot(idx, total, time, w, h, state, out) {
      const minDim = Math.min(w, h);
      const countScale = clamp(0.46 + Math.sqrt(Math.max(3, total) / 90) * 0.62, 0.45, 1.12);
      // Calm mood spreads wider, excited mood pulls denser
      const moodSpread = lerp(1.18, 0.84, (state.mood + 1) * 0.5);
      const baseR = minDim * 0.33 * countScale * moodSpread;

      const cx = this.centerX * w;
      const cy = this.centerY * h;

      // Stable per-fish normalized parameter u in [0, 1] with golden-ratio stratification
      const u = (idx + 0.5) / Math.max(1, total);
      const golden = ((idx * 0.61803398875) % 1);
      const spinRate = lerp(0.32, 0.85, (state.mood + 1) * 0.5);

      let x = 0;
      let y = 0;
      let tx = 0;
      let ty = 0;

      // 1. VORTEX (modeled on concept-sakana-v2.webp: tight golden spiral core + outer rings + lower sweeping S-tail!)
      if (this.weights.vortex > 0.002) {
        const wt = this.weights.vortex;
        let vx, vy, vtx, vty;

        // ~14% of fish (when school >= 14) form the iconic sweeping lower tail curve from concept image
        if (total >= 14 && idx % 7 === 0) {
          const s = ((idx / 7) / Math.max(1, Math.floor(total / 7)) + (time * 0.09 * spinRate)) % 1;
          // Sweeps from upper-right swirl down around bottom-right to the graceful bottom-center curl
          const ang = lerp(-0.35, PI * 0.78, s);
          const rad = baseR * lerp(0.62, 1.06, Math.sin(s * PI * 0.85));
          const flare = Math.sin(s * PI) * baseR * 0.16 * (idx % 2 === 0 ? 1 : -0.6);
          vx = cx + Math.cos(ang) * (rad + flare * 0.4) * 1.12;
          vy = cy + Math.sin(ang) * (rad * 0.96) + baseR * 0.14 * s;
          // Slight whale-tail fork near the tip (s > 0.72)
          if (s > 0.72) {
            const tip = (s - 0.72) / 0.28;
            const branch = (idx % 14 === 0 ? 1 : -1) * tip * baseR * 0.18;
            vx -= tip * baseR * 0.15;
            vy += branch;
          }
          vtx = -Math.sin(ang);
          vty = Math.cos(ang);
        } else {
          // Layered logarithmic spiral arms rotating smoothly
          const arm = idx % 3;
          const armOffset = (arm * TAU) / 3;
          const radialT = Math.pow(u, 0.66);
          // Axis 4 asymmetry: push orbital thickness gently toward tapped bias direction
          const baseAng = radialT * PI * 3.1 + armOffset - time * spinRate * (1.28 - radialT * 0.45);
          const asymBoost = 1 + 0.24 * (Math.cos(baseAng) * state.biasX + Math.sin(baseAng) * state.biasY);
          const r = baseR * (0.14 + radialT * 0.86) * asymBoost;
          // Slight oval perspective matching concept image
          const bandOffset = (golden - 0.5) * baseR * 0.12;
          vx = cx + Math.cos(baseAng) * (r + bandOffset) * 1.06;
          vy = cy + Math.sin(baseAng) * (r + bandOffset) * 0.94;
          // Tangential flow direction (clockwise swirl matching concept image)
          vtx = Math.sin(baseAng);
          vty = -Math.cos(baseAng);
        }

        x += vx * wt;
        y += vy * wt;
        tx += vtx * wt;
        ty += vty * wt;
      }

      // 2. WHALE (graceful swimming silhouette with undulating tail flukes & pectoral fin)
      if (this.weights.whale > 0.002) {
        const wt = this.weights.whale;
        const dir = this.whaleCruiseActive ? (Math.cos(this.cruisePhase) >= 0 ? 1 : -1) : (state.biasX >= -0.05 ? 1 : -1);
        const wLen = baseR * 2.15;
        const wH = baseR * 0.86;
        // s in [-0.5, 0.5]: +0.5 is rounded whale nose, -0.5 is tail fluke
        const s = (u - 0.5);
        // Whale body profile width along length
        let halfHeight;
        if (s > 0.12) {
          // Rounded forehead / head
          const ht = clamp((0.5 - s) / 0.38, 0, 1);
          halfHeight = Math.pow(ht, 0.52) * wH * 0.52;
        } else if (s > -0.34) {
          // Sleek tapering torso
          const tt = (s + 0.34) / 0.46;
          halfHeight = lerp(0.11, 0.52, Math.pow(tt, 0.72)) * wH;
        } else {
          // Sweeping tail flukes fanning vertically
          const ft = (-0.34 - s) / 0.16;
          halfHeight = lerp(0.11, 0.56, ft) * wH;
        }

        // Fill outline + interior streamlines
        const lane = ((idx % 5) / 4) * 2 - 1; // -1..1
        const shellBias = (idx % 3 === 0) ? (lane >= 0 ? 0.92 : -0.92) : lane * 0.65;
        const tailWave = Math.sin(time * 2.1 - s * 5.2) * wH * 0.18 * clamp(0.5 - s, 0, 1);
        const lx = s * wLen * dir;
        let ly = shellBias * halfHeight + tailWave;

        // Add subtle sweeping pectoral fin on ~10% of fish near s ~ 0.1
        if (idx % 10 === 3) {
          const finT = golden;
          ly += halfHeight * 0.65 + finT * wH * 0.48;
        }

        // Gentle swimming pitch
        const pitch = Math.sin(this.cruisePhase) * 0.1 * dir;
        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const wx = cx + lx * cosP - ly * sinP;
        const wy = cy + lx * sinP + ly * cosP;

        x += wx * wt;
        y += wy * wt;
        tx += dir * wt;
        ty += Math.cos(time * 2.1 - s * 5.2) * 0.25 * wt;
      }

      // 3. WAVE RIBBON (flowing multi-strand silky ocean streams)
      if (this.weights.ribbon > 0.002) {
        const wt = this.weights.ribbon;
        const strand = idx % 3;
        const flowT = (u + time * 0.11 * spinRate + strand * 0.17) % 1;
        const span = w * 0.74;
        const rx = cx + (flowT - 0.5) * span;
        const amp = baseR * (0.48 + strand * 0.12);
        const phase = flowT * TAU * 1.45 - time * 1.35 + strand * 0.9;
        const ry =
          cy +
          Math.sin(phase) * amp +
          (strand - 1) * baseR * 0.16 +
          Math.cos(phase * 0.5) * state.biasY * baseR * 0.35;

        const slope = Math.cos(phase) * amp * (TAU * 1.45 / Math.max(1, span));
        const mag = Math.hypot(1, slope);

        x += rx * wt;
        y += ry * wt;
        tx += (1 / mag) * wt;
        ty += (slope / mag) * wt;
      }

      // 4. HEART (luminous breathing heart contour + inner flow)
      if (this.weights.heart > 0.002) {
        const wt = this.weights.heart;
        const tParam = (u * TAU + time * 0.36 * spinRate) % TAU;
        const ring = idx % 3 === 0 ? 1.0 : idx % 3 === 1 ? 0.78 : 0.54;
        const pulse = 1 + Math.sin(time * 1.6) * 0.045;
        const scale = (baseR / 15.5) * ring * pulse;

        const sinT = Math.sin(tParam);
        const cosT = Math.cos(tParam);
        const hxLocal = 16 * sinT * sinT * sinT;
        const hyLocal = -(13 * cosT - 5 * Math.cos(2 * tParam) - 2 * Math.cos(3 * tParam) - Math.cos(4 * tParam));

        // Derivative for smooth tangential swim along the heart curve
        const dhx = 48 * sinT * sinT * cosT;
        const dhy = 13 * sinT - 10 * Math.sin(2 * tParam) - 6 * Math.sin(3 * tParam) - 4 * Math.sin(4 * tParam);
        const mag = Math.hypot(dhx, dhy) || 1;

        const hx = cx + hxLocal * scale * (1 + state.biasX * 0.14);
        const hy = cy + hyLocal * scale * (1 + state.biasY * 0.12);

        x += hx * wt;
        y += hy * wt;
        tx += (dhx / mag) * wt;
        ty += (dhy / mag) * wt;
      }

      out.x = x;
      out.y = y;
      out.tx = tx;
      out.ty = ty;
      return out;
    }
  }

  NS.FormationEngine = FormationEngine;
})(window);
