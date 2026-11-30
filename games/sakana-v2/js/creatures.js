(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { PI, TAU, clamp, lerp, damp, dampAngle, rand } = NS.M;
  const { Sprites, rgbStr } = NS.Palette;

  // =========================================================================
  // 1. SEA TURTLE + BABY TURTLES (60+ fish)
  // =========================================================================
  class SeaTurtle {
    constructor(isBaby, index) {
      this.isBaby = !!isBaby;
      this.index = index || 0;
      this.x = 180;
      this.y = 520;
      this.vx = 20;
      this.vy = -5;
      this.angle = -0.15;
      this.orbitAngle = isBaby ? 2.4 + index * 0.45 : 2.62; // starts lower-left matching concept image
      this.flapPhase = rand(0, TAU);
      this.scale = isBaby ? rand(0.38, 0.48) : 1.0;
      this.curiosityScale = 1.0;
      this.entered = !isBaby;
    }

    placeInitial(w, h) {
      if (!this.isBaby) {
        this.x = w * 0.145;
        this.y = h * 0.635;
      } else {
        // Baby turtles swim in from the left edge when 60+ milestone hits
        this.x = -50 - this.index * 45;
        this.y = h * (0.58 + this.index * 0.08);
      }
    }

    update(dt, time, w, h, schoolCenter, formationEngine, curiosity, parentTurtle) {
      this.flapPhase += dt * (this.isBaby ? 3.2 : 1.95);
      const minDim = Math.min(w, h);

      let tx, ty;
      if (this.isBaby && parentTurtle) {
        // Playfully orbit & follow near parent turtle
        const a = time * (0.62 + this.index * 0.12) + this.index * 2.1;
        const r = minDim * (0.07 + this.index * 0.024);
        tx = parentTurtle.x - Math.cos(parentTurtle.angle) * 44 + Math.cos(a) * r;
        ty = parentTurtle.y - Math.sin(parentTurtle.angle) * 44 + Math.sin(a) * r * 0.72;
      } else {
        // Orbit around the vortex when vortex is strong, else cruise serenely along lower-left/mid perimeter
        const vortexW = formationEngine.weights.vortex;
        const orbitSpeed = lerp(0.09, 0.17, vortexW);
        this.orbitAngle += dt * orbitSpeed;

        const rx = minDim * lerp(0.42, 0.44, vortexW);
        const ry = minDim * lerp(0.28, 0.33, vortexW);
        const orbitX = schoolCenter.x + Math.cos(this.orbitAngle) * rx;
        const orbitY = schoolCenter.y + Math.sin(this.orbitAngle) * ry;

        // When user stays still 5+ seconds (curiosity > 0), gently glide closer toward foreground center-left!
        const curiousX = w * 0.34 + Math.sin(time * 0.4) * 32;
        const curiousY = h * 0.56 + Math.cos(time * 0.5) * 20;

        tx = clamp(lerp(orbitX, curiousX, curiosity * 0.78), w * 0.08, w * 0.90);
        ty = clamp(lerp(orbitY, curiousY, curiosity * 0.78), h * 0.16, h * 0.80);
      }

      const dx = tx - this.x;
      const dy = ty - this.y;
      const d = Math.hypot(dx, dy) || 1;
      const maxSpeed = this.isBaby ? 92 : lerp(58, 76, curiosity);
      const desiredSpeed = Math.min(maxSpeed, d * 1.15);
      const dvx = (dx / d) * desiredSpeed;
      const dvy = (dy / d) * desiredSpeed;

      this.vx = damp(this.vx, dvx, this.isBaby ? 2.6 : 1.7, dt);
      this.vy = damp(this.vy, dvy, this.isBaby ? 2.6 : 1.7, dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (Math.hypot(this.vx, this.vy) > 4) {
        const targetAng = Math.atan2(this.vy, this.vx);
        this.angle = dampAngle(this.angle, targetAng, 3.2, dt);
      }

      const targetCScale = this.isBaby ? 1 + curiosity * 0.16 : 1 + curiosity * 0.34;
      this.curiosityScale = damp(this.curiosityScale, targetCScale, 1.8, dt);
    }

    draw(ctx, pal, w, h, time, depth) {
      const baseSize = clamp(Math.min(w, h) * 0.056, 30, 56);
      const s = baseSize * this.scale * this.curiosityScale;
      const sun = NS.Palette.sampleSunbeamLight(this.x, this.y, w, h, time, depth);
      const rimAlpha = clamp(0.46 + sun * 0.48, 0.42, 0.96);
      const flap = Math.sin(this.flapPhase);

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);

      // Flip vertically if swimming leftward so carapace stays on top!
      const facingLeft = Math.cos(this.angle) < 0;
      if (facingLeft) ctx.scale(1, -1);

      const bodyCol = rgbStr(pal.fishBody);
      const rimCol = rgbStr(pal.fishRimBright, rimAlpha);
      const softRim = rgbStr(pal.fishRimSoft, rimAlpha * 0.6);

      // Back far front-flipper (behind body)
      ctx.save();
      ctx.translate(s * 0.25, -s * 0.18);
      ctx.rotate(-0.45 + flap * 0.38);
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = softRim;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 0.22, -s * 0.56, -s * 0.16, -s * 0.64);
      ctx.quadraticCurveTo(-s * 0.24, -s * 0.28, -s * 0.1, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Rear steering flippers
      ctx.save();
      ctx.translate(-s * 0.66, s * 0.14);
      ctx.rotate(0.25 - flap * 0.22);
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = softRim;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-s * 0.32, s * 0.08, -s * 0.42, s * 0.26);
      ctx.quadraticCurveTo(-s * 0.16, s * 0.24, 0, s * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Neck & gentle head
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s * 0.54, -s * 0.12);
      ctx.quadraticCurveTo(s * 0.88, -s * 0.28, s * 1.04, -s * 0.08);
      ctx.quadraticCurveTo(s * 1.06, s * 0.1, s * 0.82, s * 0.14);
      ctx.quadraticCurveTo(s * 0.66, s * 0.16, s * 0.52, s * 0.14);
      ctx.closePath();
      ctx.fill();
      // Golden dorsal edge on head
      ctx.beginPath();
      ctx.moveTo(s * 0.56, -s * 0.12);
      ctx.quadraticCurveTo(s * 0.88, -s * 0.28, s * 1.04, -s * 0.08);
      ctx.stroke();

      // Gentle golden eye glint
      ctx.fillStyle = rgbStr(pal.fishRimBright, 0.92);
      ctx.beginPath();
      ctx.arc(s * 0.88, -s * 0.06, Math.max(1.2, s * 0.042), 0, TAU);
      ctx.fill();

      // Domed Carapace (Shell) silhouette with golden dorsal rim + scute pattern
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.14);
      ctx.bezierCurveTo(-s * 0.58, -s * 0.54, s * 0.38, -s * 0.56, s * 0.64, -s * 0.04);
      ctx.bezierCurveTo(s * 0.46, s * 0.26, -s * 0.44, s * 0.28, -s * 0.72, s * 0.14);
      ctx.closePath();
      ctx.fill();

      // Crisp golden carapace dorsal rim
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = Math.max(1.5, s * 0.055);
      ctx.beginPath();
      ctx.moveTo(-s * 0.66, s * 0.06);
      ctx.bezierCurveTo(-s * 0.52, -s * 0.52, s * 0.36, -s * 0.54, s * 0.62, -s * 0.05);
      ctx.stroke();

      // Subtle golden shell scute highlights (matching concept-sakana-v2.webp turtle shell!)
      ctx.strokeStyle = softRim;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, -s * 0.26);
      ctx.quadraticCurveTo(0, -s * 0.18, s * 0.32, -s * 0.2);
      ctx.moveTo(-s * 0.12, -s * 0.38);
      ctx.lineTo(-s * 0.16, s * 0.06);
      ctx.moveTo(s * 0.18, -s * 0.36);
      ctx.lineTo(s * 0.14, s * 0.08);
      ctx.stroke();

      // Near foreground front flipper (graceful sweeping arc)
      ctx.save();
      ctx.translate(s * 0.24, s * 0.12);
      ctx.rotate(0.42 - flap * 0.48);
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 0.28, s * 0.46, -s * 0.12, s * 0.78);
      ctx.quadraticCurveTo(-s * 0.32, s * 0.46, -s * 0.18, s * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }
  }

  // =========================================================================
  // 2. LUMINOUS JELLYFISH (first arrives at 10 fish; ensemble grows to 8 at 80!)
  // =========================================================================
  class Jellyfish {
    constructor(slotIndex, w, h) {
      this.slotIndex = slotIndex;
      // Right-edge signature cluster matching concept-sakana-v2.webp, expanding across sea at 80+
      const presets = [
        { nx: 0.91, ny: 0.54, size: 32 },
        { nx: 0.95, ny: 0.35, size: 25 },
        { nx: 0.87, ny: 0.70, size: 24 },
        { nx: 0.96, ny: 0.59, size: 19 },
        { nx: 0.93, ny: 0.46, size: 16 },
        { nx: 0.11, ny: 0.34, size: 23 },
        { nx: 0.81, ny: 0.28, size: 21 },
        { nx: 0.20, ny: 0.24, size: 18 }
      ];
      const p = presets[slotIndex % presets.length];
      this.homeNx = p.nx;
      this.homeNy = p.ny;
      this.size = p.size;

      // Glide in smoothly from off-screen edge on arrival
      const enterFromRight = p.nx >= 0.5;
      this.x = enterFromRight ? w + 60 + slotIndex * 18 : -60;
      this.y = p.ny * h + rand(-25, 25);
      this.vx = 0;
      this.vy = 0;
      this.pulsePhase = rand(0, TAU);
      this.pulseSpeed = rand(1.45, 2.05);
      this.glowBoost = 0;
      this.tilt = enterFromRight ? -0.18 : 0.18;
      this.tentacleCount = 5;
    }

    pingGlow() {
      this.glowBoost = Math.min(1, this.glowBoost + 0.45);
    }

    update(dt, time, w, h, flowField) {
      this.pulsePhase += dt * this.pulseSpeed;
      this.glowBoost = damp(this.glowBoost, 0, 2.2, dt);

      const pulse = Math.sin(this.pulsePhase);
      const bobX = Math.sin(time * 0.38 + this.slotIndex * 1.9) * 28;
      const bobY = Math.cos(time * 0.46 + this.slotIndex * 1.3) * 34 - pulse * 10;

      const tx = this.homeNx * w + bobX;
      const ty = this.homeNy * h + bobY;

      this.vx = damp(this.vx, (tx - this.x) * 0.85, 1.8, dt);
      this.vy = damp(this.vy, (ty - this.y) * 0.85, 1.8, dt);

      // Gentle reaction to player's drag water current
      if (flowField) {
        const flow = flowField.sampleFlow(this.x, this.y, { x: 0, y: 0 });
        this.vx += flow.x * 0.08 * dt;
        this.vy += flow.y * 0.08 * dt;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.tilt = damp(this.tilt, clamp(this.vx * 0.005, -0.35, 0.35), 2.5, dt);
    }

    draw(ctx, time, pal) {
      const r = this.size;
      const pulse = Math.sin(this.pulsePhase);
      const bellW = r * (1.0 - pulse * 0.14);
      const bellH = r * (0.64 + pulse * 0.12);
      const blink = 0.65 + 0.35 * Math.sin(this.pulsePhase * 0.7 + this.slotIndex);
      const intensity = clamp((blink * pal.bioStrength + this.glowBoost * 0.6), 0.45, 1.35);

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.tilt);

      // 1. Soft warm golden bioluminescent halo (fast pre-baked sprite!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(0.42 * intensity, 0.18, 0.78);
      const halo = r * 4.8;
      ctx.drawImage(Sprites.goldGlow, -halo * 0.5, -halo * 0.56, halo, halo);
      ctx.restore();

      // 2. Trailing lacy golden tentacles (multi-segment waves)
      ctx.lineCap = 'round';
      for (let t = 0; t < this.tentacleCount; t++) {
        const frac = (t / (this.tentacleCount - 1)) * 2 - 1; // -1..1
        const startX = frac * bellW * 0.68;
        const startY = bellH * 0.12;
        const tLen = r * (2.2 + (t % 2) * 0.95);
        const segs = 6;

        ctx.strokeStyle = `rgba(255, 224, 152, ${(0.42 * clamp(intensity, 0.5, 1.1)).toFixed(3)})`;
        ctx.lineWidth = t === 2 ? 1.8 : 1.15;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        for (let s = 1; s <= segs; s++) {
          const u = s / segs;
          const sway =
            Math.sin(time * 2.2 - u * 4.2 + t * 1.1 + this.slotIndex) * (7 + u * 13) +
            frac * u * 6;
          ctx.lineTo(startX + sway, startY + u * tLen);
        }
        ctx.stroke();
      }

      // 3. Translucent luminous bell dome
      const grad = ctx.createRadialGradient(0, -bellH * 0.38, r * 0.08, 0, 0, bellW * 1.15);
      grad.addColorStop(0, `rgba(255, 246, 214, ${(0.88 * clamp(intensity, 0.5, 1.1)).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(244, 198, 114, ${(0.52 * clamp(intensity, 0.5, 1.1)).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(28, 38, 64, 0.35)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-bellW, bellH * 0.16);
      ctx.bezierCurveTo(-bellW * 1.02, -bellH * 1.08, bellW * 1.02, -bellH * 1.08, bellW, bellH * 0.16);
      ctx.quadraticCurveTo(bellW * 0.5, bellH * 0.34, 0, bellH * 0.22);
      ctx.quadraticCurveTo(-bellW * 0.5, bellH * 0.34, -bellW, bellH * 0.16);
      ctx.closePath();
      ctx.fill();

      // Delicate golden bell rim & inner veins
      ctx.strokeStyle = `rgba(255, 236, 178, ${(0.78 * clamp(intensity, 0.5, 1.1)).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 244, 206, 0.34)';
      ctx.lineWidth = 0.9;
      for (let v = -2; v <= 2; v++) {
        ctx.beginPath();
        ctx.moveTo(0, -bellH * 0.62);
        ctx.quadraticCurveTo(v * bellW * 0.28, -bellH * 0.22, v * bellW * 0.36, bellH * 0.18);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  // =========================================================================
  // 3. BIG GUARDIAN FISH (大きな守り魚 — first arrives at 20 fish; calm & serene)
  // =========================================================================
  class GuardianFish {
    constructor() {
      this.unlocked = false;
      this.active = false;
      this.x = 0;
      this.y = 0;
      this.dir = -1; // -1: right-to-left (matches upper-right pose in concept image!)
      this.speed = 46;
      this.tailPhase = 0;
      this.cooldown = 0;
      this.length = 260;
    }

    triggerFirstCrossing(w, h) {
      this.unlocked = true;
      this._startPass(w, h, -1, 0.23);
    }

    _startPass(w, h, dir, yFrac) {
      this.active = true;
      this.dir = dir;
      this.length = clamp(Math.min(w, h) * 0.34, 190, 340);
      this.x = dir < 0 ? w + this.length * 0.72 : -this.length * 0.72;
      this.y = h * yFrac;
      this.speed = lerp(38, 52, Math.random());
    }

    update(dt, time, w, h) {
      if (!this.unlocked) return;

      if (!this.active) {
        this.cooldown -= dt;
        if (this.cooldown <= 0) {
          const dir = Math.random() < 0.7 ? -1 : 1; // mostly right-to-left like concept image
          const yFrac = rand(0.18, 0.42);
          this._startPass(w, h, dir, yFrac);
        }
        return;
      }

      this.tailPhase += dt * 1.45;
      this.x += this.dir * this.speed * dt;
      this.y += Math.sin(time * 0.42) * 8 * dt;

      const outLeft = this.dir < 0 && this.x < -this.length * 0.85;
      const outRight = this.dir > 0 && this.x > w + this.length * 0.85;
      if (outLeft || outRight) {
        this.active = false;
        this.cooldown = rand(14, 24);
      }
    }

    // Gentle corridor-parting force so the school calmly makes way & rejoins behind it
    applyPartingForce(fx, fy, out) {
      out.x = 0;
      out.y = 0;
      if (!this.active) return out;

      const dx = fx - this.x;
      const dy = fy - this.y;
      const rx = this.length * 0.72;
      const ry = this.length * 0.42;
      const normD = Math.hypot(dx / rx, dy / ry);
      if (normD < 1.0 && normD > 0.001) {
        const push = (1 - normD) * (1 - normD) * 195;
        // Prefer parting gently vertically (above/below its serene path)
        const ny = dy >= 0 ? Math.max(0.45, dy / ry) : Math.min(-0.45, dy / ry);
        const nx = (dx / rx) * 0.35;
        const mag = Math.hypot(nx, ny) || 1;
        out.x = (nx / mag) * push;
        out.y = (ny / mag) * push;
      }
      return out;
    }

    draw(ctx, pal) {
      if (!this.active) return;

      const L = this.length;
      const tailSway = Math.sin(this.tailPhase) * L * 0.055;

      ctx.save();
      ctx.translate(this.x, this.y);
      if (this.dir < 0) ctx.scale(-1, 1); // local +x is forward (nose)

      // Misty deep-indigo silhouette (atmospheric distance so it feels gentle and guardian-like)
      const bodyGrad = ctx.createLinearGradient(-L * 0.55, -L * 0.25, L * 0.48, L * 0.25);
      bodyGrad.addColorStop(0, rgbStr(pal.reefFar, 0.34));
      bodyGrad.addColorStop(0.55, rgbStr(pal.fishBodyLight, 0.58));
      bodyGrad.addColorStop(1, rgbStr(pal.fishBody, 0.68));

      ctx.fillStyle = bodyGrad;

      // Sweeping majestic dorsal fin (resembling the guardian fish silhouette in concept-sakana-v2.webp!)
      ctx.beginPath();
      ctx.moveTo(L * 0.06, -L * 0.18);
      ctx.bezierCurveTo(-L * 0.08, -L * 0.36, -L * 0.32, -L * 0.32, -L * 0.38, -L * 0.14);
      ctx.closePath();
      ctx.fill();

      // Flowing pelvic / anal fins
      ctx.beginPath();
      ctx.moveTo(L * 0.02, L * 0.17);
      ctx.quadraticCurveTo(-L * 0.16, L * 0.30, -L * 0.28, L * 0.12);
      ctx.closePath();
      ctx.fill();

      // Broad forked caudal tail fin (animated softly)
      ctx.beginPath();
      ctx.moveTo(-L * 0.42, 0);
      ctx.bezierCurveTo(-L * 0.58, -L * 0.16 + tailSway, -L * 0.68, -L * 0.24 + tailSway, -L * 0.72, -L * 0.22 + tailSway);
      ctx.quadraticCurveTo(-L * 0.58, tailSway * 0.5, -L * 0.70, L * 0.20 + tailSway);
      ctx.bezierCurveTo(-L * 0.62, L * 0.18 + tailSway, -L * 0.52, L * 0.11 + tailSway, -L * 0.42, 0);
      ctx.closePath();
      ctx.fill();

      // Main graceful guardian fish body
      ctx.beginPath();
      ctx.moveTo(L * 0.48, 0);
      ctx.bezierCurveTo(L * 0.34, -L * 0.22, -L * 0.14, -L * 0.24, -L * 0.45, -L * 0.04);
      ctx.lineTo(-L * 0.45, L * 0.05);
      ctx.bezierCurveTo(-L * 0.12, L * 0.24, L * 0.32, L * 0.22, L * 0.48, 0);
      ctx.closePath();
      ctx.fill();

      // Subtle warm golden dorsal highlight rim
      ctx.strokeStyle = rgbStr(pal.fishRimSoft, 0.36);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(L * 0.46, -L * 0.02);
      ctx.bezierCurveTo(L * 0.30, -L * 0.22, -L * 0.10, -L * 0.23, -L * 0.38, -L * 0.07);
      ctx.stroke();

      // Serene gentle eye glint
      ctx.fillStyle = rgbStr(pal.fishRimBright, 0.48);
      ctx.beginPath();
      ctx.arc(L * 0.33, -L * 0.045, Math.max(2.6, L * 0.015), 0, TAU);
      ctx.fill();

      // Gentle gill curve
      ctx.strokeStyle = rgbStr(pal.fishRimSoft, 0.2);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(L * 0.22, 0.01 * L, L * 0.1, -0.7, 0.8);
      ctx.stroke();

      ctx.restore();
    }
  }

  class CreatureEnsemble {
    constructor() {
      this.turtle = new SeaTurtle(false, 0);
      this.babyTurtles = [];
      this.jellyfish = [];
      this.guardian = new GuardianFish();
      this.w = 1280;
      this.h = 800;
    }

    init(w, h) {
      this.w = w;
      this.h = h;
      this.turtle.placeInitial(w, h);
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
    }

    ensureJellyfishCount(targetCount) {
      while (this.jellyfish.length < targetCount) {
        const jf = new Jellyfish(this.jellyfish.length, this.w, this.h);
        this.jellyfish.push(jf);
      }
    }

    spawnBabyTurtles() {
      if (this.babyTurtles.length > 0) return;
      for (let i = 0; i < 3; i++) {
        const bt = new SeaTurtle(true, i);
        bt.placeInitial(this.w, this.h);
        this.babyTurtles.push(bt);
      }
    }

    update(dt, time, schoolCenter, formationEngine, curiosity, inputMgr) {
      this.turtle.update(dt, time, this.w, this.h, schoolCenter, formationEngine, curiosity, null);
      for (let i = 0; i < this.babyTurtles.length; i++) {
        this.babyTurtles[i].update(
          dt,
          time,
          this.w,
          this.h,
          schoolCenter,
          formationEngine,
          curiosity,
          this.turtle
        );
      }
      for (let i = 0; i < this.jellyfish.length; i++) {
        this.jellyfish[i].update(dt, time, this.w, this.h, inputMgr);
      }
      this.guardian.update(dt, time, this.w, this.h);
    }

    drawBackgroundCreatures(ctx, pal) {
      this.guardian.draw(ctx, pal);
    }

    drawForegroundCreatures(ctx, time, pal, depth) {
      // Sea turtle & baby turtles
      for (let i = 0; i < this.babyTurtles.length; i++) {
        this.babyTurtles[i].draw(ctx, pal, this.w, this.h, time, depth);
      }
      this.turtle.draw(ctx, pal, this.w, this.h, time, depth);

      // Glowing jellyfish
      for (let i = 0; i < this.jellyfish.length; i++) {
        this.jellyfish[i].draw(ctx, time, pal);
      }
    }
  }

  NS.CreatureEnsemble = CreatureEnsemble;
})(window);
