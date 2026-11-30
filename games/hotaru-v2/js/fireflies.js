(function (global) {
  'use strict';

  const Hotaru = (global.Hotaru = global.Hotaru || {});
  const M = Hotaru.Math;

  // 5 subtle firefly varieties (Gold & Firefly Green only, per Art Bible)
  const VARIANTS = [
    { name: 'warmGold',    core: '#fff8d8', mid: 'rgba(248, 208, 96, 0.82)', outer: 'rgba(208, 146, 38, 0)', isGreen: false, sizeBias: 1.05 },
    { name: 'fireflyGreen',core: '#f4ffd6', mid: 'rgba(182, 238, 94, 0.80)', outer: 'rgba(104, 174, 42, 0)', isGreen: true,  sizeBias: 0.98 },
    { name: 'honeyGold',   core: '#fffce8', mid: 'rgba(250, 224, 134, 0.78)',outer: 'rgba(214, 168, 62, 0)', isGreen: false, sizeBias: 0.92 },
    { name: 'willowGreen', core: '#eeffe2', mid: 'rgba(154, 226, 98, 0.78)', outer: 'rgba(78, 152, 44, 0)',  isGreen: true,  sizeBias: 1.08 },
    { name: 'starCream',   core: '#ffffff', mid: 'rgba(252, 234, 162, 0.86)',outer: 'rgba(218, 176, 78, 0)', isGreen: false, sizeBias: 1.14 },
  ];

  class FireflySystem {
    constructor() {
      this.w = 1;
      this.h = 1;
      this.unit = 700;
      this.sprites = [];
      this.rings = [];
      this.flies = [];
      this.blooms = [];      // Soft ink/gold tap soak traces on washi paper
      this.windRibbons = []; // Translucent breeze trails when dragging
      this.ascenders = [];   // 70+ Full Moon fireflies drifting up to mingle with stars
      this.maxFlies = 220;
      this.ringDust = [];    // Pre-seeded stardust motes along each ring for concept-art density

      // Dynamic interactive physics states
      this.breezeTiltX = 0;
      this.breezeTiltY = 0;
      this.breezeSwirl = 0;
      this.deerFocus = { active: false, x: 0, y: 0, timer: 0 };

      this._buildGlowSprites();
      this._defineRings();
    }

    _buildGlowSprites() {
      this.sprites = VARIANTS.map((v) => {
        const size = 64;
        const c = M.createCanvas(size, size);
        const ctx = c.getContext('2d');
        const half = size * 0.5;
        const g = ctx.createRadialGradient(half, half, 0.5, half, half, half);
        g.addColorStop(0.0, v.core);
        g.addColorStop(0.18, v.core);
        g.addColorStop(0.38, v.mid);
        g.addColorStop(0.72, v.isGreen ? 'rgba(146, 212, 68, 0.16)' : 'rgba(232, 182, 68, 0.16)');
        g.addColorStop(1.0, v.outer);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        return c;
      });
    }

    _defineRings() {
      // 11 tilted 3D orbital rings matching the nested luminous ellipses of concept-hotaru-v2.webp
      // layer: 0 = low (roots/trunk), 1 = mid (broad canopy), 2 = high (crown dome)
      const defs = [
        // Low layer (0)
        { layer: 0, cy: 0.725, rx: 0.255, ry: 0.044, tiltZ:  0.015, speed:  0.42, dir:  1, phase: 0.2 },
        { layer: 0, cy: 0.595, rx: 0.165, ry: 0.068, tiltZ: -0.095, speed:  0.54, dir: -1, phase: 1.4 },
        { layer: 0, cy: 0.540, rx: 0.285, ry: 0.102, tiltZ:  0.115, speed:  0.44, dir:  1, phase: 2.6 },
        // Mid layer (1)
        { layer: 1, cy: 0.455, rx: 0.365, ry: 0.152, tiltZ:  0.185, speed:  0.34, dir:  1, phase: 0.8 },
        { layer: 1, cy: 0.435, rx: 0.355, ry: 0.162, tiltZ: -0.175, speed:  0.36, dir: -1, phase: 2.1 },
        { layer: 1, cy: 0.415, rx: 0.225, ry: 0.112, tiltZ: -0.055, speed:  0.48, dir:  1, phase: 3.7 },
        { layer: 1, cy: 0.468, rx: 0.405, ry: 0.145, tiltZ:  0.045, speed:  0.31, dir: -1, phase: 4.5 },
        // High layer (2)
        { layer: 2, cy: 0.340, rx: 0.335, ry: 0.195, tiltZ: -0.115, speed:  0.33, dir:  1, phase: 1.1 },
        { layer: 2, cy: 0.285, rx: 0.268, ry: 0.182, tiltZ:  0.135, speed:  0.37, dir: -1, phase: 2.9 },
        { layer: 2, cy: 0.388, rx: 0.415, ry: 0.312, tiltZ: -0.025, speed:  0.26, dir:  1, phase: 0.0 },
        { layer: 2, cy: 0.305, rx: 0.185, ry: 0.112, tiltZ:  0.080, speed:  0.45, dir: -1, phase: 5.2 },
      ];

      const rand = M.createRNG(35701);
      this.rings = defs.map((d, idx) => ({
        id: idx,
        layer: d.layer,
        cyNorm: d.cy,
        rxNorm: d.rx,
        ryNorm: d.ry,
        tiltZ: d.tiltZ,
        speed: d.speed,
        dir: d.dir,
        angleOffset: d.phase,
        count: 0,
        energy: 0,
      }));

      // Pre-seeded luminous stippled stardust along each ring (reproduces concept-hotaru-v2.webp's woven dotted gold & green streams!)
      this.ringDust = [];
      for (let r = 0; r < this.rings.length; r++) {
        const dotsPerRing = r === 9 ? 160 : (r >= 3 && r <= 8 ? 115 : 85);
        for (let i = 0; i < dotsPerRing; i++) {
          const baseAngle = (i / dotsPerRing) * Math.PI * 2 + (rand() - 0.5) * 0.08;
          // Rich interplay of gold (~66%) and firefly green (~34%) like concept-hotaru-v2.webp
          const roll = rand();
          const variantIdx = roll < 0.34 ? (rand() < 0.55 ? 1 : 3) : (roll < 0.72 ? 0 : (roll < 0.90 ? 2 : 4));
          // Double-strand subtle radial spread creates woven ribbon bands!
          const strand = (i % 3 - 1) * 0.022;
          this.ringDust.push({
            ringId: r,
            angle: baseAngle,
            radialJitter: strand + (rand() - 0.5) * 0.055,
            vertJitter: (rand() - 0.5) * 16,
            size: 0.75 + rand() * 1.45,
            phase: rand() * Math.PI * 2,
            blinkSpeed: 1.2 + rand() * 2.3,
            variantIdx,
            threshold: rand(),
          });
        }
      }
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
      this.unit = Math.min(w * 0.62, h);
    }

    seedInitial(count) {
      // Start with 3 calm, distinct fireflies already orbiting the ancient tree
      const startRings = [3, 4, 1];
      for (let i = 0; i < count; i++) {
        const ringId = startRings[i % startRings.length];
        const ring = this.rings[ringId];
        ring.count++;
        const angle = (i / count) * Math.PI * 2 + 0.6;
        const pos = this._projectRingPoint(ring, angle, 0, 0);
        this.flies.push(this._makeFly(ringId, angle, pos.x, pos.y, i === 1 ? 1 : (i === 2 ? 2 : 0)));
      }
    }

    _makeFly(ringId, angle, startX, startY, variantIdx) {
      const v = VARIANTS[variantIdx % VARIANTS.length];
      return {
        ringId,
        angle,
        x: startX,
        y: startY,
        z: 0,
        vx: 0,
        vy: 0,
        variantIdx: variantIdx % VARIANTS.length,
        isGreen: v.isGreen,
        size: (2.4 + Math.random() * 1.7) * v.sizeBias,
        phase: Math.random() * Math.PI * 2,
        wobbleFreq: 1.3 + Math.random() * 1.6,
        wobbleAmp: 5 + Math.random() * 11,
        radialOff: (Math.random() - 0.5) * 0.08,
        speedMul: 0.85 + Math.random() * 0.34,
        birthAge: 0,
        scatterVx: 0,
        scatterVy: 0,
        flare: 1.0,
        // For stillness foreground approach (Axis 1)
        curiosityBias: Math.random(),
        foregroundLerp: 0,
        fgTargetX: 0.14 + Math.random() * 0.72,
        fgTargetY: 0.24 + Math.random() * 0.56,
        // Fading calligraphic light wake (last 6 positions)
        trail: [],
        // Cached screen projection for pond reflection
        sxX: startX,
        sxY: startY,
        glowAlpha: 0.8,
        screenVisible: true,
      };
    }

    spawnAtTap(x, y, totalCount) {
      // Axis 4: Tap height determines which vertical ring layer receives the new firefly!
      const ny = M.clamp(y / Math.max(1, this.h), 0, 1);
      let targetLayer;
      if (ny > 0.60) {
        targetLayer = 0; // Low rings around roots & lower trunk
      } else if (ny > 0.34) {
        targetLayer = 1; // Mid rings sweeping the broad canopy
      } else {
        targetLayer = 2; // High rings crowning the treetop
      }

      // Pick a ring within that layer (favoring slight variety so all rings in the layer come alive)
      const candidates = this.rings.filter(r => r.layer === targetLayer);
      candidates.sort((a, b) => a.count - b.count);
      const chosen = candidates[Math.random() < 0.72 ? 0 : Math.floor(Math.random() * candidates.length)];
      chosen.count++;

      // Varied firefly type so every tap brings a tiny delightful surprise
      const roll = Math.random();
      let variantIdx;
      if (roll < 0.32) variantIdx = 0;      // warmGold
      else if (roll < 0.58) variantIdx = 1; // fireflyGreen
      else if (roll < 0.76) variantIdx = 2; // honeyGold
      else if (roll < 0.90) variantIdx = 3; // willowGreen
      else variantIdx = 4;                  // starCream

      // Compute nearest orbital angle to the tap point so it joins gracefully without snapping
      const cx = this.w * 0.5;
      const cy = this.h * chosen.cyNorm;
      const angle = Math.atan2((y - cy) * 2.2, x - cx);

      // Soft washi-bleed bloom trace left behind at tap location
      this.blooms.push({
        x,
        y,
        age: 0,
        life: 1.45,
        maxR: 34 + Math.random() * 24,
        isGreen: VARIANTS[variantIdx].isGreen,
      });

      if (this.flies.length < this.maxFlies) {
        const fly = this._makeFly(chosen.id, angle, x, y, variantIdx);
        // Gentle upward flutter impulse at birth
        fly.vx = (Math.random() - 0.5) * 45;
        fly.vy = -38 - Math.random() * 28;
        this.flies.push(fly);
      } else {
        // Above cap, refresh an existing fly with bright flare so count keeps rewarding visually at 60fps
        const recycle = this.flies[totalCount % this.flies.length];
        recycle.x = x;
        recycle.y = y;
        recycle.ringId = chosen.id;
        recycle.variantIdx = variantIdx;
        recycle.isGreen = VARIANTS[variantIdx].isGreen;
        recycle.flare = 1.6;
        recycle.birthAge = 0;
      }

      return { variantIdx, layer: targetLayer, isGreen: VARIANTS[variantIdx].isGreen };
    }

    triggerScatter(originX, originY) {
      // Rapid multi-tap: fireflies flutter joyfully outward, then swoop back brighter!
      const cx = this.w * 0.5;
      const cy = this.h * 0.44;
      for (let i = 0; i < this.flies.length; i++) {
        const f = this.flies[i];
        const dx = f.x - cx;
        const dy = f.y - cy;
        const dist = Math.max(24, Math.hypot(dx, dy));
        const push = 160 + Math.random() * 190;
        const swirl = (Math.random() - 0.5) * 90;
        f.scatterVx = (dx / dist) * push - (dy / dist) * swirl * 0.4;
        f.scatterVy = (dy / dist) * push + (dx / dist) * swirl * 0.4 - 28;
        f.flare = 1.5;
      }
      this.blooms.push({
        x: originX || cx,
        y: originY || cy,
        age: 0,
        life: 1.6,
        maxR: Math.min(this.w, this.h) * 0.24,
        isGreen: false,
      });
    }

    applyBreeze(x, y, vx, vy) {
      // Drag gesture: tilts the 3D orbital rings into a vortex & leaves soft breeze ribbons!
      const nx = M.clamp(vx / 480, -1.6, 1.6);
      const ny = M.clamp(vy / 480, -1.2, 1.2);
      this.breezeTiltX = M.clamp(this.breezeTiltX + nx * 0.34, -0.58, 0.58);
      this.breezeTiltY = M.clamp(this.breezeTiltY + ny * 0.26, -0.38, 0.38);
      this.breezeSwirl = M.clamp(this.breezeSwirl + (nx * 1.15 - ny * 0.35), -2.8, 2.8);

      // Push nearby fireflies along the finger breeze
      const rad = Math.min(this.w, this.h) * 0.26;
      const radSq = rad * rad;
      for (let i = 0; i < this.flies.length; i++) {
        const f = this.flies[i];
        const dx = f.x - x;
        const dy = f.y - y;
        const dSq = dx * dx + dy * dy;
        if (dSq < radSq) {
          const w = 1 - Math.sqrt(dSq) / rad;
          f.vx += vx * w * 0.28;
          f.vy += vy * w * 0.28;
          f.flare = Math.max(f.flare, 0.75 * w);
        }
      }

      // Soft calligraphic breeze streak across the washi
      if (this.windRibbons.length < 36) {
        this.windRibbons.push({
          x,
          y,
          vx: vx * 0.32 + (Math.random() - 0.5) * 18,
          vy: vy * 0.26 + (Math.random() - 0.5) * 12,
          pts: [{ x, y }],
          age: 0,
          life: 0.75 + Math.random() * 0.45,
          isGold: Math.random() < 0.45,
        });
      }
    }

    pulseNear(x, y, radius) {
      const rSq = radius * radius;
      for (const f of this.flies) {
        const dx = f.x - x;
        const dy = f.y - y;
        if (dx * dx + dy * dy < rSq) {
          f.flare = Math.max(f.flare, 1.1);
        }
      }
    }

    gatherMomentarilyNear(x, y) {
      this.deerFocus = { active: true, x, y, timer: 4.5 };
    }

    _projectRingPoint(ring, angle, radialJitter, vertJitter) {
      const w = this.w;
      const h = this.h;
      const scaleX = Math.min(w * 0.96, this.unit * 1.56);
      const cx = w * 0.5 + this.breezeTiltX * this.unit * 0.08;
      const cy = h * ring.cyNorm + this.breezeTiltY * this.unit * 0.05;
      const rx = scaleX * ring.rxNorm * (1 + radialJitter);
      const ry = this.unit * ring.ryNorm * (1 + radialJitter);

      // 3D circular point projected to tilted ellipse with z-depth for front/back tree occlusion
      const lx = Math.cos(angle) * rx;
      const lz = Math.sin(angle); // -1 (behind tree) to +1 (in front of tree)
      const ly = lz * ry + vertJitter;

      const tilt = ring.tiltZ + this.breezeTiltX * 0.42;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      return {
        x: cx + lx * cosT - ly * sinT,
        y: cy + lx * sinT + ly * cosT,
        z: lz,
      };
    }

    update(dt, time, state) {
      // Spring-damp breeze vortex tilt smoothly back to serene balance
      this.breezeTiltX = M.damp(this.breezeTiltX, 0, 1.35, dt);
      this.breezeTiltY = M.damp(this.breezeTiltY, 0, 1.35, dt);
      this.breezeSwirl = M.damp(this.breezeSwirl, 0, 1.55, dt);

      if (this.deerFocus.active) {
        this.deerFocus.timer -= dt;
        if (this.deerFocus.timer <= 0) this.deerFocus.active = false;
      }

      // Axis 2 (tap cadence) + breeze swirl drive orbital speed
      const speedMul = state.orbitSpeedMul + Math.abs(this.breezeSwirl) * 0.55;
      const swirlBias = this.breezeSwirl * 0.42;

      for (let i = 0; i < this.rings.length; i++) {
        const ring = this.rings[i];
        ring.angleOffset += (ring.speed * ring.dir * speedMul + swirlBias) * dt;
        // Ring energy blends local occupancy (Axis 4 tap height!) + global Crown of Light (35+)
        const localFill = M.clamp(ring.count / 5.5, 0, 1.25);
        const crownFill = state.crownLightSmooth * 0.85;
        ring.energy = M.damp(ring.energy, Math.max(localFill, crownFill), 2.5, dt);
      }

      // Axis 1 (stillness): fraction of fireflies that drift gently closer to the viewer
      const stillnessPull = state.stillnessForeground; // 0..1

      // Update individual fireflies with spring-to-orbit physics (O(N), silky 60fps)
      const syncWave = Math.sin(state.syncPhase);
      for (let i = 0; i < this.flies.length; i++) {
        const f = this.flies[i];
        const ring = this.rings[f.ringId];
        f.birthAge += dt;
        f.flare = Math.max(0, f.flare - dt * 1.15);

        // Advance along orbital track
        f.angle += (ring.speed * ring.dir * f.speedMul * speedMul + swirlBias) * dt;
        const wob = Math.sin(time * f.wobbleFreq + f.phase) * f.wobbleAmp;
        const target = this._projectRingPoint(ring, f.angle, f.radialOff, wob);

        // Curious foreground drift during stillness (top ~25% of flies gently approach the viewer)
        const wantsForeground = stillnessPull > 0.08 && f.curiosityBias < (0.14 + stillnessPull * 0.24);
        f.foregroundLerp = M.damp(f.foregroundLerp, wantsForeground ? stillnessPull : 0, 0.85, dt);

        let tx = target.x;
        let ty = target.y;
        let tz = target.z;

        if (f.foregroundLerp > 0.01) {
          const fx = this.w * f.fgTargetX + Math.sin(time * 0.55 + f.phase) * 34;
          const fy = this.h * f.fgTargetY + Math.cos(time * 0.48 + f.phase) * 24;
          tx = M.lerp(tx, fx, f.foregroundLerp * 0.78);
          ty = M.lerp(ty, fy, f.foregroundLerp * 0.78);
          tz = M.lerp(tz, 1.45, f.foregroundLerp);
        }

        // Momentary swirl toward the amazed deer at milestone 50
        if (this.deerFocus.active && i % 5 === 0) {
          const orbitA = time * 1.8 + f.phase;
          tx = M.lerp(tx, this.deerFocus.x + Math.cos(orbitA) * 58, 0.55);
          ty = M.lerp(ty, this.deerFocus.y + Math.sin(orbitA) * 32, 0.55);
          tz = 0.8;
        }

        // Apply scatter velocity decay + smooth spring back to target orbit
        f.scatterVx *= Math.exp(-2.1 * dt);
        f.scatterVy *= Math.exp(-2.1 * dt);

        const springK = f.birthAge < 1.2 ? 3.4 : 4.8;
        f.vx += ((tx - f.x) * springK + f.scatterVx * 3.2 - f.vx * 3.6) * dt;
        f.vy += ((ty - f.y) * springK + f.scatterVy * 3.2 - f.vy * 3.6) * dt;

        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z = M.damp(f.z, tz, 6.0, dt);

        // Save short fading wake for calligraphic sparkle trails
        if (!f._trailAccum) f._trailAccum = 0;
        f._trailAccum += dt;
        if (f._trailAccum >= 0.045) {
          f._trailAccum = 0;
          f.trail.push({ x: f.x, y: f.y });
          if (f.trail.length > 6) f.trail.shift();
        }

        // Pulsing rhythm synchronizes gently with Axis 2 + frog chorus!
        const ownBlink = Math.sin(time * 2.2 + f.phase);
        const syncedBlink = M.lerp(ownBlink, syncWave, 0.42 + state.stillnessHistory * 0.35);
        const baseGlow = 0.58 + 0.42 * syncedBlink;
        f.glowAlpha = M.clamp(baseGlow + f.flare * 0.55 + state.reuniteGlow * 0.45, 0.22, 1.35);
        f.sxX = f.x;
        f.sxY = f.y;
        f.screenVisible = f.x > -30 && f.x < this.w + 30 && f.y > -30 && f.y < this.h + 30;
      }

      // Milestone 70+ (Full Moon): gentle ascending fireflies spiral up from crown & mingle with stars!
      if (state.fireflyCount >= 70) {
        if (!this._ascendTimer) this._ascendTimer = 0.4;
        this._ascendTimer -= dt;
        if (this._ascendTimer <= 0 && this.ascenders.length < 48) {
          this._ascendTimer = 0.55 + Math.random() * 0.85;
          const startX = this.w * (0.34 + Math.random() * 0.32);
          const startY = this.h * (0.20 + Math.random() * 0.14);
          this.ascenders.push({
            x: startX,
            y: startY,
            targetY: this.h * (0.03 + Math.random() * 0.26),
            driftX: (Math.random() - 0.5) * 34,
            swirlAmp: 12 + Math.random() * 24,
            phase: Math.random() * Math.PI * 2,
            age: 0,
            life: 11 + Math.random() * 10,
            size: 1.8 + Math.random() * 1.9,
            variantIdx: Math.random() < 0.34 ? 1 : (Math.random() < 0.5 ? 4 : 0),
          });
        }
      }
      for (let i = this.ascenders.length - 1; i >= 0; i--) {
        const a = this.ascenders[i];
        a.age += dt;
        const p = a.age / a.life;
        // Rise smoothly into sky and linger softly as a twinkling star
        const riseRate = Math.max(4, (a.y - a.targetY) * 0.42);
        a.y -= riseRate * dt;
        a.x += (a.driftX * (1 - p * 0.6) + Math.sin(time * 1.4 + a.phase) * a.swirlAmp * 0.35) * dt;
        if (a.age >= a.life || a.y < -16) {
          this.ascenders.splice(i, 1);
        }
      }

      // Update tap ink-bleed blooms
      for (let i = this.blooms.length - 1; i >= 0; i--) {
        const b = this.blooms[i];
        b.age += dt;
        if (b.age >= b.life) this.blooms.splice(i, 1);
      }

      // Update breeze ribbons
      for (let i = this.windRibbons.length - 1; i >= 0; i--) {
        const wr = this.windRibbons[i];
        wr.age += dt;
        wr.x += wr.vx * dt;
        wr.y += wr.vy * dt;
        wr.vx *= 0.96;
        wr.vy *= 0.96;
        wr.pts.push({ x: wr.x, y: wr.y });
        if (wr.pts.length > 14) wr.pts.shift();
        if (wr.age >= wr.life) this.windRibbons.splice(i, 1);
      }
    }

    _drawRingLayerPass(ctx, time, state, isFront) {
      // Draw soft atmospheric mist-ribbons & dense stippled gold/green stardust along populated rings
      // NO sharp wireframe strokes — matches the organic glowing dotted streams of concept-hotaru-v2.webp!
      const totalFactor = M.smoothstep(5, 40, state.fireflyCount);
      if (totalFactor <= 0.01) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 1) Very soft hazy golden mist-glow ribbon beneath dense populated rings (wide, soft, zero sharp wire!)
      const crownStrength = M.smoothstep(18, 42, state.fireflyCount);
      if (crownStrength > 0.01) {
        const segs = 72;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let r = 0; r < this.rings.length; r++) {
          const ring = this.rings[r];
          const ringAlpha = ring.energy * crownStrength * (isFront ? 0.095 : 0.055) * (1 + state.reuniteGlow * 0.45);
          if (ringAlpha < 0.01) continue;

          ctx.strokeStyle = `rgba(248, 218, 124, ${Math.min(0.16, ringAlpha)})`;
          ctx.lineWidth = (isFront ? 6.5 : 4.8) + state.crownLightSmooth * 3.5;
          ctx.beginPath();
          let started = false;
          for (let s = 0; s <= segs; s++) {
            const ang = (s / segs) * Math.PI * 2;
            const pt = this._projectRingPoint(ring, ang, 0, 0);
            const belongs = isFront ? pt.z >= -0.04 : pt.z <= 0.04;
            if (belongs) {
              if (!started) {
                ctx.moveTo(pt.x, pt.y);
                started = true;
              } else {
                ctx.lineTo(pt.x, pt.y);
              }
            } else {
              started = false;
            }
          }
          ctx.stroke();
        }
      }

      // 2) Dense sparkling dotted gold & firefly-green streams orbiting along populated rings!
      for (let i = 0; i < this.ringDust.length; i++) {
        const d = this.ringDust[i];
        const ring = this.rings[d.ringId];
        const reveal = M.clamp(ring.energy * 0.90 + state.crownLightSmooth * 0.52, 0, 1.25) - d.threshold * 0.88;
        if (reveal <= 0) continue;

        const ang = d.angle + ring.angleOffset;
        const pt = this._projectRingPoint(ring, ang, d.radialJitter, d.vertJitter);
        if (isFront ? pt.z < 0 : pt.z >= 0) continue;

        const twinkle = 0.42 + 0.58 * Math.sin(time * d.blinkSpeed + d.phase);
        const alpha = M.clamp(reveal * 1.25 * twinkle * (isFront ? 0.92 : 0.62) * (1 + state.reuniteGlow * 0.35), 0, 0.96);
        if (alpha < 0.04) continue;

        const drawSize = d.size * (isFront ? 4.4 : 3.4);
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.sprites[d.variantIdx], pt.x - drawSize * 0.5, pt.y - drawSize * 0.5, drawSize, drawSize);
      }

      ctx.restore();
    }

    _drawFliesPass(ctx, isFront, isForegroundOnly) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < this.flies.length; i++) {
        const f = this.flies[i];
        if (!f.screenVisible) continue;
        const inForeground = f.foregroundLerp > 0.35;
        if (isForegroundOnly) {
          if (!inForeground) continue;
        } else {
          if (inForeground) continue;
          if (isFront ? f.z < 0 : f.z >= 0) continue;
        }

        // Depth scale: back fireflies subtly smaller, foreground stillness fireflies larger & warmer!
        const depthScale = isForegroundOnly
          ? (1.28 + f.foregroundLerp * 0.95)
          : (0.82 + (f.z + 1) * 0.16);
        const sprite = this.sprites[f.variantIdx];

        // Soft fading calligraphic light wake behind each moving firefly
        const tLen = f.trail.length;
        if (tLen > 1) {
          for (let t = 0; t < tLen - 1; t++) {
            const frac = (t + 1) / tLen;
            const tp = f.trail[t];
            const ts = f.size * 3.4 * depthScale * frac;
            ctx.globalAlpha = M.clamp(f.glowAlpha * 0.24 * frac, 0, 0.4);
            ctx.drawImage(sprite, tp.x - ts * 0.5, tp.y - ts * 0.5, ts, ts);
          }
        }

        // Main firefly luminous halo + crisp jewel-like core (delicate, not bloated blobs)
        const haloSize = f.size * 5.6 * depthScale * (1 + f.flare * 0.28);
        ctx.globalAlpha = M.clamp(f.glowAlpha * (isFront || isForegroundOnly ? 0.96 : 0.68), 0, 1);
        ctx.drawImage(sprite, f.x - haloSize * 0.5, f.y - haloSize * 0.5, haloSize, haloSize);
      }

      ctx.restore();
    }

    drawBackPass(ctx, time, state) {
      this._drawRingLayerPass(ctx, time, state, false);
      this._drawFliesPass(ctx, false, false);
    }

    drawFrontPass(ctx, time, state) {
      // Soft washi-bleed tap blooms (expanding golden/green ink-light traces)
      if (this.blooms.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const b of this.blooms) {
          const p = b.age / b.life;
          const r = M.lerp(5, b.maxR, M.easeOutCubic(p));
          const a = (1 - p) * (1 - p) * 0.55;
          ctx.strokeStyle = b.isGreen
            ? `rgba(186, 240, 104, ${a})`
            : `rgba(255, 226, 134, ${a})`;
          ctx.lineWidth = 2.2 * (1 - p) + 0.6;
          ctx.beginPath();
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
          ctx.stroke();

          // Soft soaking center wash
          const g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, r * 0.85);
          g.addColorStop(0, b.isGreen ? `rgba(186, 240, 104, ${a * 0.45})` : `rgba(255, 232, 154, ${a * 0.45})`);
          g.addColorStop(1, 'rgba(255, 232, 154, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Translucent breeze ribbons when dragging
      if (this.windRibbons.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const wr of this.windRibbons) {
          if (wr.pts.length < 2) continue;
          const a = (1 - wr.age / wr.life) * 0.34;
          ctx.strokeStyle = wr.isGold
            ? `rgba(248, 226, 154, ${a})`
            : `rgba(218, 214, 198, ${a * 0.78})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(wr.pts[0].x, wr.pts[0].y);
          for (let j = 1; j < wr.pts.length; j++) {
            ctx.lineTo(wr.pts[j].x, wr.pts[j].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Front orbital rings & fireflies weaving in front of trunk and boughs
      this._drawRingLayerPass(ctx, time, state, true);
      this._drawFliesPass(ctx, true, false);

      // 70+ Full Moon ascending star-fireflies drifting into the night sky
      if (this.ascenders.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const a of this.ascenders) {
          const p = a.age / a.life;
          const fade = Math.sin(M.clamp(p, 0, 1) * Math.PI);
          const tw = 0.65 + 0.35 * Math.sin(time * 2.8 + a.phase);
          const sz = a.size * 7.2 * (1 - p * 0.25);
          ctx.globalAlpha = M.clamp(fade * tw * 0.92, 0, 1);
          ctx.drawImage(this.sprites[a.variantIdx], a.x - sz * 0.5, a.y - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }
    }

    drawForegroundStillnessPass(ctx) {
      // Drawn ABOVE reeds & mist so stillness fireflies feel intimately close to the child!
      this._drawFliesPass(ctx, true, true);
    }
  }

  Hotaru.FireflySystem = FireflySystem;
})(window);
