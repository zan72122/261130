(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { PI, TAU, clamp, lerp, damp } = NS.M;

  const NAMES = ['vortex', 'whale', 'ribbon', 'heart'];
  const MIN_HOLD_SECONDS = 6.5;

  // Whale profile helper: s in [-0.5 (tail tip), +0.5 (nose)], returns negative Y (up) / positive Y (down) in units of wH
  function whaleTopY(s) {
    if (s > 0.20) {
      const ht = clamp((0.5 - s) / 0.30, 0, 1);
      return -0.37 * Math.pow(ht, 0.42);
    }
    if (s > -0.08) {
      const bt = (s + 0.08) / 0.28;
      const base = -lerp(0.28, 0.37, bt);
      const dorsalFin = -0.085 * Math.exp(-Math.pow((s + 0.09) / 0.045, 2));
      return base + dorsalFin;
    }
    if (s > -0.35) {
      const pt = (s + 0.35) / 0.27;
      const base = -lerp(0.055, 0.28, Math.pow(pt, 0.85));
      const dorsalFin = -0.085 * Math.exp(-Math.pow((s + 0.09) / 0.045, 2));
      return base + dorsalFin;
    }
    const ft = clamp((-0.35 - s) / 0.15, 0, 1);
    return -lerp(0.055, 0.45, Math.pow(ft, 0.72));
  }

  function whaleBotY(s) {
    if (s > 0.18) {
      const jt = clamp((0.5 - s) / 0.32, 0, 1);
      return 0.25 * Math.pow(jt, 0.58);
    }
    if (s > -0.05) {
      const bt = (s + 0.05) / 0.23;
      return lerp(0.18, 0.25, bt);
    }
    if (s > -0.35) {
      const pt = (s + 0.35) / 0.30;
      return lerp(0.055, 0.18, Math.pow(pt, 0.82));
    }
    const ft = clamp((-0.35 - s) / 0.15, 0, 1);
    return lerp(0.055, 0.43, Math.pow(ft, 0.72));
  }

  class FormationEngine {
    constructor() {
      this.active = 'vortex';
      this.weights = { vortex: 1, whale: 0, ribbon: 0, heart: 0 };
      this.cruisePhase = 0;
      this.whaleCruiseActive = false;
      this.whaleDir = 1;
      this.centerX = 0.5;
      this.centerY = 0.45;
      this.lastChangeAt = -10;
      this.holdUntil = 0;
    }

    setFormation(name, time, onChanged, options) {
      if (!NAMES.includes(name)) return false;
      const opts = options || {};
      const isAuto = !!opts.isAuto;
      const holdDuration = Math.max(MIN_HOLD_SECONDS, opts.holdDuration || 7.5);

      // Never allow automatic transitions to break an active hold window (>= 6s)
      if (isAuto && time < this.holdUntil) {
        return false;
      }

      if (this.active === name) {
        // Re-triggering the same formation via user drag refreshes its hold cleanly
        if (!isAuto) {
          this.holdUntil = Math.max(this.holdUntil, time + holdDuration);
        }
        return false;
      }

      // Prevent accidental micro-jitter double-switches, while keeping explicit gestures responsive
      if (!isAuto && !opts.force && time - this.lastChangeAt < 0.45) {
        return false;
      }

      this.active = name;
      this.lastChangeAt = time;
      this.holdUntil = Math.max(this.holdUntil, time + holdDuration);
      if (onChanged) onChanged(name);
      return true;
    }

    isHolding(time) {
      return time < this.holdUntil;
    }

    update(dt, time, state) {
      // Crisp, fluid morphing into the target formation (~1.1s to lock in)
      const speed = 3.2;
      let sum = 0;
      for (let i = 0; i < NAMES.length; i++) {
        const k = NAMES[i];
        const target = k === this.active ? 1 : 0;
        this.weights[k] = damp(this.weights[k], target, speed, dt);
        if (this.weights[k] < 0.0005 && target === 0) this.weights[k] = 0;
        sum += this.weights[k];
      }
      if (sum > 0.0001) {
        for (let i = 0; i < NAMES.length; i++) {
          this.weights[NAMES[i]] /= sum;
        }
      }

      // Advance cruising phase (majestic steady panoramic whale cruise at 60+ fish)
      const moodSpeed = lerp(0.78, 1.32, (state.mood + 1) * 0.5);
      this.cruisePhase += dt * (this.whaleCruiseActive ? 0.24 : 0.18) * moodSpeed;
      if (this.whaleCruiseActive) {
        this.whaleDir = Math.cos(this.cruisePhase) >= 0 ? 1 : -1;
      }

      // Compute school center (subtle spatial bias + graceful framing so shapes never clip)
      let tx = 0.5 + state.biasX * 0.11;
      let ty = 0.445 + state.biasY * 0.075;

      if (this.whaleCruiseActive && this.weights.whale > 0.25) {
        const wFactor = this.weights.whale;
        tx = lerp(tx, 0.5 + Math.sin(this.cruisePhase) * 0.15, wFactor);
        ty = lerp(ty, 0.44 + Math.sin(this.cruisePhase * 2) * 0.045, wFactor);
      } else {
        // Gentle breathing drift so the school feels alive without losing symmetry
        tx += Math.sin(time * 0.16) * 0.014;
        ty += Math.cos(time * 0.20) * 0.011;
      }

      this.centerX = damp(this.centerX, clamp(tx, 0.30, 0.70), 2.0, dt);
      this.centerY = damp(this.centerY, clamp(ty, 0.35, 0.54), 2.0, dt);
    }

    // Compute formation target point & tangent flow vector for fish slot `idx` of `total`
    sampleSlot(idx, total, time, w, h, state, out) {
      const minDim = Math.min(w, h);
      const countScale = clamp(0.56 + Math.sqrt(Math.max(3, total) / 75) * 0.46, 0.56, 1.05);
      // Keep mood spread subtle so formation silhouettes stay razor-clear at all moods
      const moodSpread = lerp(1.06, 0.94, (state.mood + 1) * 0.5);
      const baseR = minDim * 0.335 * countScale * moodSpread;

      const cx = this.centerX * w;
      const cy = this.centerY * h;

      const u = (idx + 0.5) / Math.max(1, total);
      const spinRate = lerp(0.36, 0.68, (state.mood + 1) * 0.5);

      let x = 0;
      let y = 0;
      let tx = 0;
      let ty = 0;

      // =========================================================================
      // 1. VORTEX (concept-sakana-v2.webp: tight golden spiral + sweeping lower tail!)
      // =========================================================================
      if (this.weights.vortex > 0.002) {
        const wt = this.weights.vortex;
        let vx, vy, vtx, vty;

        // Compact spiral radius so even 15-30 fish form tight, unmistakably readable nose-to-tail streams
        const vortexR = baseR * clamp(0.76 + Math.min(total, 65) / 65 * 0.28, 0.76, 1.04);

        // From 14+ fish (clearly readable at 15+), ~28% of fish form the iconic sweeping lower S-tail + fluke!
        const hasTail = total >= 14;
        const tailCount = hasTail ? Math.max(5, Math.round(total * 0.28)) : 0;
        const spiralTotal = Math.max(1, total - tailCount);
        const isTailSlot = hasTail && idx >= spiralTotal;

        if (isTailSlot) {
          const tIdx = idx - spiralTotal;
          const s = (tIdx + 0.5) / tailCount; // 0 = exits right spiral, 1 = forked fluke tip at bottom-left
          const omt = 1 - s;

          // Cubic Bezier sweeping from right spiral rim -> down-right -> under spiral -> lower-left fluke curl
          const p0x = 0.68 * vortexR,  p0y = 0.02 * vortexR;
          const p1x = 1.06 * vortexR,  p1y = 0.62 * vortexR;
          const p2x = 0.36 * vortexR,  p2y = 1.18 * vortexR;
          const p3x = -0.34 * vortexR, p3y = 0.88 * vortexR;

          let bx =
            omt * omt * omt * p0x +
            3 * omt * omt * s * p1x +
            3 * omt * s * s * p2x +
            s * s * s * p3x;
          let by =
            omt * omt * omt * p0y +
            3 * omt * omt * s * p1y +
            3 * omt * s * s * p2y +
            s * s * s * p3y;

          // Exact Bezier derivative for smooth tangential fish orientation
          const dbx =
            3 * omt * omt * (p1x - p0x) +
            6 * omt * s * (p2x - p1x) +
            3 * s * s * (p3x - p2x);
          const dby =
            3 * omt * omt * (p1y - p0y) +
            6 * omt * s * (p2y - p1y) +
            3 * s * s * (p3y - p2y);
          const dMag = Math.hypot(dbx, dby) || 1;
          vtx = dbx / dMag;
          vty = dby / dMag;

          // Narrow ribbon thickness + subtle living wave sway
          const nx = -vty;
          const ny = vtx;
          const sway = Math.sin(time * 1.4 - s * 3.0) * vortexR * 0.024 * s;
          const band = total > 45 ? ((tIdx % 3) - 1) * vortexR * 0.020 * (1 - s * 0.4) : 0;
          bx += nx * (sway + band);
          by += ny * (sway + band);

          // Graceful curved whale-fluke fork at the lower-left tip (s > 0.72)
          if (s > 0.72 && tailCount >= 7) {
            const tip = (s - 0.72) / 0.28;
            const upperFluke = (tIdx % 2 === 0);
            if (upperFluke) {
              bx -= tip * vortexR * 0.06;
              by -= tip * vortexR * 0.16;
            } else {
              bx += tip * vortexR * 0.05;
              by += tip * vortexR * 0.11;
            }
          }

          vx = cx + bx;
          vy = cy + by;
        } else {
          // Crisp rigid-rotating logarithmic golden spiral (ZERO differential shear so arms stay sharp forever!)
          // Single continuous tight golden spiral below 44 fish -> unmistakably spiral even at 15-35 fish!
          // 2 dense interlocking golden spiral arms from 44+ fish -> lush concept-art vortex!
          const armCount = total < 44 ? 1 : 2;
          const arm = idx % armCount;
          const armIdx = Math.floor(idx / armCount);
          const armTotal = Math.max(1, Math.ceil(spiralTotal / armCount));
          const au = (armIdx + 0.5) / armTotal;

          // Distribute slightly denser near inner golden eye, smoothly unwinding outward
          const radialT = Math.pow(au, 0.82);
          const turns = armCount === 1 ? 1.85 : 1.65;
          const armOffset = (arm * TAU) / armCount;
          const baseAng = -radialT * TAU * turns + armOffset + time * spinRate;

          const breathe = 1 + Math.sin(time * 0.9 - radialT * 2.2) * 0.02;
          const r = vortexR * (0.08 + radialT * 0.74) * breathe;
          const bandOffset = total > 60 ? ((armIdx % 3) - 1) * vortexR * 0.018 : 0;
          const rFinal = r + bandOffset;

          vx = cx + Math.cos(baseAng) * rFinal * 1.05;
          vy = cy + Math.sin(baseAng) * rFinal * 0.92;

          // Clockwise tangential swimming direction (flows seamlessly into the lower sweeping tail!)
          vtx = -Math.sin(baseAng);
          vty = Math.cos(baseAng);
        }

        x += vx * wt;
        y += vy * wt;
        tx += vtx * wt;
        ty += vty * wt;
      }

      // =========================================================================
      // 2. WHALE (unmistakable silhouette: blunt brow, dorsal ridge, pectoral fin, V-fluke tail!)
      // =========================================================================
      if (this.weights.whale > 0.002) {
        const wt = this.weights.whale;
        const dir = this.whaleCruiseActive ? this.whaleDir : (state.biasX >= -0.05 ? 1 : -1);
        const whaleScale = clamp(0.62 + Math.sqrt(Math.max(5, total) / 60) * 0.40, 0.62, 1.08);
        const wLen = Math.min(w * 0.66, minDim * 0.94) * whaleScale;
        const wH = wLen * 0.38;

        // Partition slots cleanly into 5 unmistakable anatomical groups (high-density outline!)
        const topCount = Math.max(2, Math.round(total * 0.30));
        const botCount = Math.max(2, Math.round(total * 0.28));
        const flukeCount = total >= 12 ? Math.max(2, Math.round(total * 0.10)) : 0;
        const finCount = total >= 14 ? Math.max(2, Math.round(total * 0.10)) : 0;
        const fillStart = topCount + botCount + flukeCount + finCount;
        const fillCount = Math.max(1, total - fillStart);

        let s = 0;
        let lyNorm = 0;

        if (idx < topCount) {
          // 1. Crisp dorsal back + blunt rounded whale forehead (cosine-clustered near nose!) + upper fluke
          const t = (idx + 0.5) / topCount;
          const eased = 1 - Math.cos(t * PI * 0.5); // denser near rounded snout at s=+0.5!
          s = lerp(-0.50, 0.50, lerp(t, eased, 0.35));
          lyNorm = whaleTopY(s);
        } else if (idx < topCount + botCount) {
          // 2. Crisp lower jaw + curved belly + narrow peduncle + lower tail fluke
          const t = (idx - topCount + 0.5) / botCount;
          const eased = 1 - Math.cos(t * PI * 0.5);
          s = lerp(-0.49, 0.49, lerp(t, eased, 0.35));
          lyNorm = whaleBotY(s);
        } else if (idx < topCount + botCount + flukeCount) {
          // 3. Dramatic trailing V-notch edge of the whale's tail flukes
          const t = (idx - topCount - botCount + 0.5) / Math.max(1, flukeCount);
          const v = t * 2 - 1; // -1 (upper tip) .. 0 (center notch) .. +1 (lower tip)
          s = lerp(-0.415, -0.505, Math.abs(v));
          lyNorm = v * 0.43;
        } else if (idx < fillStart) {
          // 4. Sweeping long pectoral flipper extending below the chest
          const t = (idx - topCount - botCount - flukeCount + 0.5) / Math.max(1, finCount);
          if (t < 0.62) {
            // Leading outer edge of pectoral fin
            const ft = t / 0.62;
            s = lerp(0.19, -0.05, ft);
            lyNorm = lerp(0.22, 0.57, Math.pow(ft, 0.85));
          } else {
            // Trailing inner edge returning to belly
            const ft = (t - 0.62) / 0.38;
            s = lerp(-0.05, 0.05, ft);
            lyNorm = lerp(0.57, 0.21, ft);
          }
        } else {
          // 5. Clean horizontal interior streamlines giving rich volume (without blurring edges!)
          const fIdx = idx - fillStart;
          const lane = fIdx % 3; // 3 clean interior rows
          const rowIdx = Math.floor(fIdx / 3);
          const rowTotal = Math.max(1, Math.ceil(fillCount / 3));
          const rt = (rowIdx + 0.5) / rowTotal;
          s = lerp(-0.30, 0.42, rt);
          const top = whaleTopY(s);
          const bot = whaleBotY(s);
          const frac = (lane + 1) / 4; // 0.25, 0.50, 0.75
          lyNorm = lerp(top, bot, frac);
        }

        // Gentle, realistic swimming undulation (anchored at head, flexing smoothly toward tail flukes)
        const tailFlex = clamp((0.25 - s) / 0.75, 0, 1);
        const tailWave = Math.sin(time * 2.0 - s * 4.4) * wH * 0.09 * tailFlex * tailFlex;
        const lx = s * wLen * dir;
        const ly = lyNorm * wH + tailWave;

        // Subtle graceful pitch while cruising
        const pitch = Math.sin(this.cruisePhase * 2) * 0.05 * dir;
        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const wx = cx + lx * cosP - ly * sinP;
        const wy = cy + lx * sinP + ly * cosP;

        x += wx * wt;
        y += wy * wt;
        tx += dir * wt;
        ty += Math.cos(time * 2.0 - s * 4.4) * 0.14 * tailFlex * wt;
      }

      // =========================================================================
      // 3. WAVE RIBBON (bold, silky 3D-twisting sinusoidal ribbon — zero wrap-around jump!)
      // =========================================================================
      if (this.weights.ribbon > 0.002) {
        const wt = this.weights.ribbon;
        const strandCount = total < 16 ? 1 : total < 32 ? 2 : 3;
        const strand = idx % strandCount;
        const strandPos = strandCount === 1 ? 0 : (strand / (strandCount - 1)) * 2 - 1; // -1, 0, +1
        const sIdx = Math.floor(idx / strandCount);
        const sTotal = Math.max(1, Math.ceil(total / strandCount));
        const s = (sIdx + 0.5) / sTotal;

        const span = w * 0.78;
        const amp = Math.min(h * 0.21, baseR * 0.72);
        const waveFreq = TAU * 1.65;
        const phase = s * waveFreq - time * 1.65;

        // Silky 3D ribbon twist so the ribbon gently narrows & flares as it flows
        const twist = Math.cos(s * PI * 2.0 - time * 0.85);
        const halfThick = minDim * 0.048 * (0.28 + 0.72 * Math.abs(twist));
        const signedThick = strandPos * halfThick * (twist >= 0 ? 1 : -1);

        const rx = cx + (s - 0.5) * span;
        const ry = cy + Math.sin(phase) * amp + signedThick;

        const slope = Math.cos(phase) * amp * (waveFreq / Math.max(1, span));
        const mag = Math.hypot(1, slope) || 1;

        x += rx * wt;
        y += ry * wt;
        tx += (1 / mag) * wt;
        ty += (slope / mag) * wt;
      }

      // =========================================================================
      // 4. HEART (crisp, radiant heart contour with unmistakable top cleft & pointed tip!)
      // =========================================================================
      if (this.weights.heart > 0.002) {
        const wt = this.weights.heart;
        const hasInner = total >= 28;
        const isInner = hasInner && (idx % 5 === 0);

        let ring, rIdx, rTotal;
        if (isInner) {
          ring = 0.72;
          rIdx = Math.floor(idx / 5);
          rTotal = Math.max(1, Math.ceil(total / 5));
        } else {
          ring = 1.0;
          rIdx = hasInner ? idx - Math.floor(idx / 5) - 1 : idx;
          if (rIdx < 0) rIdx = 0;
          rTotal = hasInner ? Math.max(1, total - Math.ceil(total / 5)) : total;
        }

        const ru = (rIdx + 0.5) / rTotal;
        const tParam = (ru * TAU + time * 0.24 * spinRate) % TAU;
        const pulse = 1 + Math.sin(time * 1.55) * 0.032;
        const heartR = minDim * clamp(0.24 + Math.sqrt(Math.max(4, total) / 60) * 0.135, 0.24, 0.365);
        const scale = (heartR / 15.0) * ring * pulse;

        const sinT = Math.sin(tParam);
        const cosT = Math.cos(tParam);
        const hxLocal = 16 * sinT * sinT * sinT;
        const hyLocal = -(13 * cosT - 5 * Math.cos(2 * tParam) - 2 * Math.cos(3 * tParam) - Math.cos(4 * tParam)) - 2.2;

        // Exact derivative along the heart perimeter for silky-smooth tangential orientation
        const dhx = 48 * sinT * sinT * cosT;
        const dhy = 13 * sinT - 10 * Math.sin(2 * tParam) - 6 * Math.sin(3 * tParam) - 4 * Math.sin(4 * tParam);
        const mag = Math.hypot(dhx, dhy) || 1;

        const hx = cx + hxLocal * scale;
        const hy = cy + hyLocal * scale;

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
