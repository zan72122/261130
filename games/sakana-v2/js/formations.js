(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { PI, TAU, clamp, lerp, damp } = NS.M;

  const NAMES = ['vortex', 'whale', 'ribbon', 'heart'];
  const WHALE_CRUISE_DURATION = 18.0; // 15-20s majestic panoramic crossing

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
      // Persistent base formation — starts as golden vortex and never decays to cloud
      this.active = 'vortex';
      this.weights = { vortex: 1, whale: 0, ribbon: 0, heart: 0 };

      // 60+ fish milestone panoramic whale cruise state (18s full crossing -> returns to vortex)
      this.whaleCruiseActive = false;
      this.whaleCruiseElapsed = 0;
      this.whaleCruiseDuration = WHALE_CRUISE_DURATION;
      this.whaleDir = 1; // Locked direction (+1 right, -1 left) so whale never mirror-flips mid-flight

      this.centerX = 0.5;
      this.centerY = 0.44;
      this.lastChangeAt = -10;
    }

    startWhaleCruise(time, onChanged) {
      this.whaleCruiseActive = true;
      this.whaleCruiseElapsed = 0;
      this.whaleCruiseDuration = WHALE_CRUISE_DURATION;
      this.whaleDir = 1;
      const changed = this.active !== 'whale';
      this.active = 'whale';
      this.lastChangeAt = time;
      if (changed && onChanged) onChanged('whale');
      return true;
    }

    setFormation(name, time, onChanged, options) {
      if (!NAMES.includes(name)) return false;
      const opts = options || {};
      const isAuto = !!opts.isAuto;

      // Explicit user drag cancels any active automated whale cruise and locks the new base state
      if (!isAuto) {
        this.whaleCruiseActive = false;
        if (name === 'whale' && (opts.dir === 1 || opts.dir === -1)) {
          this.whaleDir = opts.dir;
        }
      }

      if (this.active === name) {
        return false;
      }

      // Brief micro-debounce against accidental double-triggers
      if (!isAuto && !opts.force && time - this.lastChangeAt < 0.25) {
        return false;
      }

      this.active = name;
      this.lastChangeAt = time;
      if (onChanged) onChanged(name);
      return true;
    }

    update(dt, time, state, onAutoChanged) {
      // Crisp, decisive morphing into the active base formation (~0.75s to lock in)
      const speed = 4.2;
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

      // Compute school center (kept cleanly framed so shapes never clip or wander off-screen)
      let tx = 0.5 + state.biasX * 0.09;
      let ty = 0.44 + state.biasY * 0.06;

      if (this.whaleCruiseActive) {
        this.whaleCruiseElapsed += dt;
        const progress = clamp(this.whaleCruiseElapsed / this.whaleCruiseDuration, 0, 1);

        // Smooth panoramic left-to-right cruise across screen (entire silhouette stays readable!)
        const cruiseX = lerp(0.28, 0.72, progress);
        const cruiseY = 0.435 + Math.sin(progress * TAU) * 0.032;
        tx = cruiseX;
        ty = cruiseY;

        // Finish cruise cleanly after 18s and return to the signature golden vortex
        if (this.whaleCruiseElapsed >= this.whaleCruiseDuration) {
          this.whaleCruiseActive = false;
          this.setFormation('vortex', time, onAutoChanged, { isAuto: true, force: true });
        }
      } else {
        // Very subtle breathing motion while keeping center solidly above the treasure chest zone
        tx += Math.sin(time * 0.16) * 0.010;
        ty += Math.cos(time * 0.20) * 0.008;
      }

      const centerDamp = this.whaleCruiseActive ? 2.6 : 2.2;
      this.centerX = damp(this.centerX, clamp(tx, 0.26, 0.74), centerDamp, dt);
      this.centerY = damp(this.centerY, clamp(ty, 0.35, 0.53), centerDamp, dt);
    }

    // Compute formation target point & tangent flow vector for fish slot `idx` of `total`
    sampleSlot(idx, total, time, w, h, state, out) {
      const minDim = Math.min(w, h);
      const countScale = clamp(0.56 + Math.sqrt(Math.max(3, total) / 75) * 0.46, 0.56, 1.05);
      // Keep mood spread minimal so formation silhouettes stay razor-clear at all moods
      const moodSpread = lerp(1.03, 0.97, (state.mood + 1) * 0.5);
      const baseR = minDim * 0.32 * countScale * moodSpread;

      const cx = this.centerX * w;
      const cy = this.centerY * h;
      const moodNorm = (state.mood + 1) * 0.5;
      const spinRate = lerp(0.54, 0.86, moodNorm);

      let x = 0;
      let y = 0;
      let tx = 0;
      let ty = 0;
      let eyeGlow = 0;

      // =========================================================================
      // 1. VORTEX (concept-sakana-v2.webp: constant-arc-length golden spiral + sweeping lower tail!)
      // =========================================================================
      if (this.weights.vortex > 0.002) {
        const wt = this.weights.vortex;
        let vx, vy, vtx, vty;

        // Compact outer radius at 15-30 fish so consecutive fish form a tight nose-to-tail spiral,
        // expanding gracefully to a grand vortex as the school grows to 60-120 fish.
        const rInner = minDim * 0.022;
        const rOuter =
          total < 44
            ? minDim * clamp(0.142 + Math.max(0, total - 15) * 0.0033, 0.142, 0.235) * moodSpread
            : minDim * clamp(0.230 + Math.max(0, total - 44) * 0.0012, 0.230, 0.295) * moodSpread;

        // From 15+ fish, ~24-27% of fish form the iconic sweeping lower S-tail + forked fluke
        const hasTail = total >= 15;
        const tailFrac = total < 24 ? 0.25 : 0.27;
        const tailCount = hasTail ? Math.max(4, Math.round(total * tailFrac)) : 0;
        const spiralTotal = Math.max(1, total - tailCount);
        const isTailSlot = hasTail && idx >= spiralTotal;

        if (isTailSlot) {
          const tIdx = idx - spiralTotal;
          const s = (tIdx + 0.5) / tailCount; // 0 = exits right spiral, 1 = forked fluke tip at bottom-left
          const omt = 1 - s;

          // Cubic Bezier sweeping from right spiral rim -> down-right -> under spiral -> lower-left fluke curl
          const tailScale = rOuter;
          const p0x = 0.94 * tailScale,  p0y = 0.08 * tailScale;
          const p1x = 1.22 * tailScale,  p1y = 0.84 * tailScale;
          const p2x = 0.42 * tailScale,  p2y = 1.40 * tailScale;
          const p3x = -0.44 * tailScale, p3y = 1.06 * tailScale;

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

          // Subtle living ribbon wave + gentle thickening at large counts
          const nx = -vty;
          const ny = vtx;
          const sway = Math.sin(time * 1.45 - s * 3.0) * tailScale * 0.022 * s;
          const band = total > 48 ? ((tIdx % 3) - 1) * tailScale * 0.024 * (1 - s * 0.45) : 0;
          bx += nx * (sway + band);
          by += ny * (sway + band);

          // Graceful curved whale-fluke fork at the lower-left tip (s > 0.68)
          if (s > 0.68 && tailCount >= 6) {
            const tip = (s - 0.68) / 0.32;
            const upperFluke = (tIdx % 2 === 0);
            if (upperFluke) {
              bx -= tip * tailScale * 0.08;
              by -= tip * tailScale * 0.20;
            } else {
              bx += tip * tailScale * 0.06;
              by += tip * tailScale * 0.14;
            }
          }

          vx = cx + bx;
          vy = Math.min(cy + by, h * 0.845);
          eyeGlow += 0.25 * (1 - s * 0.6) * wt;
        } else {
          // Equal arc-length golden spiral: r(u) = sqrt(rInner^2 + u * (rOuter^2 - rInner^2))
          // Guarantees UNIFORM tight nose-to-tail spacing from inner eye to outer rim at EVERY count!
          const armCount = total < 44 ? 1 : 2;
          const arm = idx % armCount;
          const armIdx = Math.floor(idx / armCount);
          const armTotal = Math.max(1, Math.ceil(spiralTotal / armCount));
          const au = (armIdx + 0.5) / armTotal;

          const r = Math.sqrt(rInner * rInner + au * (rOuter * rOuter - rInner * rInner));
          const radialT = (r - rInner) / Math.max(1, rOuter - rInner);
          const turns =
            armCount === 1
              ? lerp(1.55, 2.05, clamp((total - 15) / 28, 0, 1))
              : lerp(1.60, 1.95, clamp((total - 44) / 56, 0, 1));
          const armOffset = (arm * TAU) / armCount;

          // Unwinds counter-clockwise outward while rotating clockwise (matching concept-sakana-v2.webp!)
          const theta = -radialT * TAU * turns + armOffset + time * spinRate;
          const breathe = 1 + Math.sin(time * 0.9 - radialT * 2.2) * 0.015;
          const bandOffset = total > 64 ? ((armIdx % 3) - 1) * rOuter * 0.022 : 0;
          const rFinal = r * breathe + bandOffset;

          const ex = 1.04;
          const ey = 0.93;
          const cosA = Math.cos(theta);
          const sinA = Math.sin(theta);

          vx = cx + cosA * rFinal * ex;
          vy = cy + sinA * rFinal * ey;

          // Exact clockwise-inward spiral tangent so every fish points nose-to-tail along the golden arm!
          const dr = rOuter - rInner;
          const kAng = TAU * turns;
          const dtx = (-dr * cosA - rFinal * kAng * sinA) * ex;
          const dty = (-dr * sinA + rFinal * kAng * cosA) * ey;
          const tMag = Math.hypot(dtx, dty) || 1;
          vtx = dtx / tMag;
          vty = dty / tMag;

          // Warm golden inner-eye glow boost matching concept art's radiant spiral core
          eyeGlow += clamp(1 - radialT * 1.15, 0, 1) * wt;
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
        const dir = this.whaleDir;
        const whaleScale = clamp(0.68 + Math.sqrt(Math.max(10, total) / 60) * 0.34, 0.68, 1.04);
        const wLen = Math.min(w * 0.54, minDim * 0.88) * whaleScale;
        const wH = wLen * 0.40;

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
          // 1. Crisp dorsal back + blunt rounded whale forehead + upper fluke
          const t = (idx + 0.5) / topCount;
          const eased = 1 - Math.cos(t * PI * 0.5);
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
          const v = t * 2 - 1;
          s = lerp(-0.415, -0.505, Math.abs(v));
          lyNorm = v * 0.43;
        } else if (idx < fillStart) {
          // 4. Sweeping long pectoral flipper extending below the chest
          const t = (idx - topCount - botCount - flukeCount + 0.5) / Math.max(1, finCount);
          if (t < 0.62) {
            const ft = t / 0.62;
            s = lerp(0.19, -0.05, ft);
            lyNorm = lerp(0.22, 0.57, Math.pow(ft, 0.85));
          } else {
            const ft = (t - 0.62) / 0.38;
            s = lerp(-0.05, 0.05, ft);
            lyNorm = lerp(0.57, 0.21, ft);
          }
        } else {
          // 5. Clean horizontal interior streamlines giving rich volume (without blurring edges!)
          const fIdx = idx - fillStart;
          const lane = fIdx % 3;
          const rowIdx = Math.floor(fIdx / 3);
          const rowTotal = Math.max(1, Math.ceil(fillCount / 3));
          const rt = (rowIdx + 0.5) / rowTotal;
          s = lerp(-0.30, 0.42, rt);
          const top = whaleTopY(s);
          const bot = whaleBotY(s);
          const frac = (lane + 1) / 4;
          lyNorm = lerp(top, bot, frac);
        }

        // Gentle, majestic swimming undulation anchored at head, flexing toward tail flukes
        const tailFlex = clamp((0.25 - s) / 0.75, 0, 1);
        const tailWave = Math.sin(time * 2.1 - s * 4.4) * wH * 0.08 * tailFlex * tailFlex;
        const lx = s * wLen * dir;
        const ly = lyNorm * wH + tailWave;

        // Subtle graceful pitch while cruising
        const cruiseProg = this.whaleCruiseActive
          ? clamp(this.whaleCruiseElapsed / this.whaleCruiseDuration, 0, 1)
          : (time * 0.08) % 1;
        const pitch = Math.cos(cruiseProg * TAU) * 0.04 * dir;
        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const wx = cx + lx * cosP - ly * sinP;
        const wy = cy + lx * sinP + ly * cosP;

        x += wx * wt;
        y += wy * wt;
        tx += dir * wt;
        ty += Math.cos(time * 2.1 - s * 4.4) * 0.12 * tailFlex * wt;
      }

      // =========================================================================
      // 3. WAVE RIBBON (bold, silky 3D-twisting sinusoidal ribbon — zero wrap-around jump!)
      // =========================================================================
      if (this.weights.ribbon > 0.002) {
        const wt = this.weights.ribbon;
        const strandCount = total < 28 ? 1 : total < 55 ? 2 : 3;
        const strand = idx % strandCount;
        const strandPos = strandCount === 1 ? 0 : (strand / (strandCount - 1)) * 2 - 1;
        const sIdx = Math.floor(idx / strandCount);
        const sTotal = Math.max(1, Math.ceil(total / strandCount));
        const s = (sIdx + 0.5) / sTotal;

        const span = w * clamp(0.56 + Math.max(0, total - 15) * 0.0038, 0.56, 0.74);
        const amp = Math.min(h * 0.19, baseR * 0.68);
        const waveFreq = TAU * 1.65;
        const phase = s * waveFreq - time * 1.65;

        const twist = Math.cos(s * PI * 2.0 - time * 0.85);
        const halfThick = minDim * 0.044 * (0.28 + 0.72 * Math.abs(twist));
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
        const hasInner = total >= 34;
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
        const pulse = 1 + Math.sin(time * 1.55) * 0.028;
        const heartR = minDim * clamp(0.20 + Math.sqrt(Math.max(4, total) / 60) * 0.14, 0.20, 0.34);
        const scale = (heartR / 15.0) * ring * pulse;

        const sinT = Math.sin(tParam);
        const cosT = Math.cos(tParam);
        const hxLocal = 16 * sinT * sinT * sinT;
        const hyLocal = -(13 * cosT - 5 * Math.cos(2 * tParam) - 2 * Math.cos(3 * tParam) - Math.cos(4 * tParam)) - 2.2;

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
      out.eyeGlow = eyeGlow;
      return out;
    }
  }

  NS.FormationEngine = FormationEngine;
})(window);
