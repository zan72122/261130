(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { PI, TAU, clamp, lerp, damp, dampAngle, rand, wave2D } = NS.M;
  const { Sprites, sampleSunbeamLight, rgbStr } = NS.Palette;

  // 7 distinct species distinguished by silhouette shape, size, fins, tail motion, and luminescence
  // (No bright cartoon colors — strictly deep indigo silhouette + golden rim light!)
  const SPECIES = {
    slender: { sizeMin: 13, sizeMax: 19, tailFreq: 9.5, aspect: 0.30, agility: 1.12 },
    round:   { sizeMin: 12, sizeMax: 17, tailFreq: 6.8, aspect: 0.56, agility: 0.94 },
    longtail:{ sizeMin: 14, sizeMax: 20, tailFreq: 6.2, aspect: 0.34, agility: 0.98 },
    bigfin:  { sizeMin: 14, sizeMax: 20, tailFreq: 7.4, aspect: 0.42, agility: 1.02 },
    crescent:{ sizeMin: 13, sizeMax: 18, tailFreq: 8.2, aspect: 0.36, agility: 1.08 },
    glow:    { sizeMin: 13, sizeMax: 18, tailFreq: 7.2, aspect: 0.38, agility: 1.05, glows: true },
    leader:  { sizeMin: 21, sizeMax: 26, tailFreq: 6.6, aspect: 0.38, agility: 1.0, isLeader: true }
  };

  const NORMAL_POOL = ['slender', 'round', 'longtail', 'bigfin', 'crescent'];
  const MAX_MAIN_FISH = 120;

  class FishSchool {
    constructor() {
      this.fish = [];
      this.babies = [];
      this.sparkles = [];
      this.center = { x: 640, y: 380 };
      this.history = []; // Delayed formation center/state echo for baby fish mini-school
      this.tmpTarget = { x: 0, y: 0, tx: 0, ty: 0 };
      this.tmpFlow = { x: 0, y: 0 };
      this.tmpGuard = { x: 0, y: 0 };
    }

    init(w, h) {
      this.fish = [];
      this.babies = [];
      this.center.x = w * 0.5;
      this.center.y = h * 0.47;

      // Start with a realistic small school of 3 fish (1 graceful golden leader + 2 companions)
      this._createFish(w * 0.49, h * 0.47, 'leader');
      this._createFish(w * 0.44, h * 0.50, 'slender');
      this._createFish(w * 0.54, h * 0.45, 'longtail');
    }

    _syncBabyCount(w, h) {
      // Baby fish mini-school joins gracefully as the main school grows (starting at 6 fish -> up to 14 fry)
      const mainCount = this.fish.length;
      const targetBabies = mainCount < 6 ? 0 : clamp(Math.floor((mainCount - 2) / 4), 3, 14);
      while (this.babies.length < targetBabies) {
        this.babies.push({
          x: -24 - Math.random() * 40,
          y: h * (0.45 + Math.random() * 0.25),
          vx: 35,
          vy: rand(-10, 10),
          angle: 0,
          size: rand(5.2, 7.6),
          phase: rand(0, TAU)
        });
      }
    }

    _pickSpecies(count, depth) {
      // Every 25th fish (and milestone flourishes) can bring another golden leader fish
      if (count > 0 && count % 28 === 0) return 'leader';
      // Starting at 45 fish (midnight layer), bioluminescent glowing fish join frequently!
      if (count >= 45 && Math.random() < lerp(0.32, 0.52, clamp((count - 45) / 50, 0, 1))) {
        return 'glow';
      }
      return NORMAL_POOL[count % NORMAL_POOL.length];
    }

    _createFish(x, y, speciesName) {
      const spec = SPECIES[speciesName] || SPECIES.slender;
      const idx = this.fish.length;
      const ang = rand(0, TAU);
      const fish = {
        id: idx,
        species: speciesName,
        x,
        y,
        vx: Math.cos(ang) * 45,
        vy: Math.sin(ang) * 45,
        angle: ang,
        size: rand(spec.sizeMin, spec.sizeMax),
        tailPhase: rand(0, TAU),
        tailFreq: spec.tailFreq * rand(0.9, 1.12),
        aspect: spec.aspect,
        agility: spec.agility,
        glows: !!spec.glows,
        isLeader: !!spec.isLeader,
        spawnFlash: 1.0,
        curiousFactor: 0,
        curiousSlot: idx % 7 === 1, // ~14% of fish are extra curious and swim forward when still
        curiousSpotX: rand(0.24, 0.76),
        curiousSpotY: rand(0.26, 0.66),
        feedTarget: null,
        feedTimer: 0
      };
      this.fish.push(fish);
      return fish;
    }

    // Add 1 new fish near the tap location (capped at 120 for rock-solid 60fps; still sparkles beyond 120!)
    addFishAt(x, y, depth, mood) {
      // Always give a joyful golden shimmer burst near the tap
      const burstCount = mood > 0.25 ? 8 : 5;
      for (let i = 0; i < burstCount; i++) {
        this.sparkles.push({
          x: x + rand(-14, 14),
          y: y + rand(-14, 14),
          vx: rand(-42, 42),
          vy: rand(-42, 42),
          r: rand(1.8, 3.8),
          life: 1.0,
          decay: rand(0.85, 1.45)
        });
      }

      if (this.fish.length < MAX_MAIN_FISH) {
        const species = this._pickSpecies(this.fish.length, depth);
        const f = this._createFish(x + rand(-14, 14), y + rand(-14, 14), species);
        // Aim gently toward school center on arrival
        const dx = this.center.x - f.x;
        const dy = this.center.y - f.y;
        const a = Math.atan2(dy, dx);
        f.vx = Math.cos(a) * 95;
        f.vy = Math.sin(a) * 95;
        f.angle = a;
        return { added: true, count: this.fish.length, fish: f };
      }

      // Past 120 fish: send a joyful golden ripple pulse through nearest fish so taps remain magical
      let closest = null;
      let bestD2 = Infinity;
      for (let i = 0; i < this.fish.length; i++) {
        const f = this.fish[i];
        const d2 = (f.x - x) * (f.x - x) + (f.y - y) * (f.y - y);
        if (d2 < bestD2) {
          bestD2 = d2;
          closest = f;
        }
      }
      if (closest) {
        closest.spawnFlash = 1.0;
      }
      return { added: false, count: this.fish.length, fish: closest };
    }

    update(dt, time, w, h, state, formations, inputMgr, creatures, env, audio) {
      const total = this.fish.length;
      const moodNorm = (state.mood + 1) * 0.5; // 0 (calm) .. 1 (excited)
      const speedMult = lerp(0.68, 1.52, moodNorm);
      const maxSpeed = 215 * speedMult;
      const minSpeed = 32 * speedMult;

      let sumX = 0;
      let sumY = 0;
      const calmFeeding = state.mood < -0.15;

      for (let i = 0; i < total; i++) {
        const f = this.fish[i];
        if (f.spawnFlash > 0) {
          f.spawnFlash = Math.max(0, f.spawnFlash - dt * 1.15);
        }

        // 1. Sample formation target slot & streamline tangent
        formations.sampleSlot(i, total, time, w, h, state, this.tmpTarget);
        let tx = this.tmpTarget.x;
        let ty = this.tmpTarget.y;

        // 2. Calm-mood plankton feeding: some fish gracefully dip to nibble glowing plankton!
        if (calmFeeding && !f.isLeader && f.feedTimer <= 0 && Math.random() < dt * 0.22) {
          const pl = env.plankton;
          if (pl.length > 0) {
            const pick = pl[Math.floor(Math.random() * pl.length)];
            if (pick && pick.eatenCooldown <= 0 && Math.hypot(pick.x - f.x, pick.y - f.y) < 260) {
              f.feedTarget = pick;
              f.feedTimer = 2.6;
            }
          }
        }
        if (f.feedTimer > 0 && f.feedTarget) {
          f.feedTimer -= dt;
          if (f.feedTarget.eatenCooldown > 0) {
            f.feedTarget = null;
            f.feedTimer = 0;
          } else {
            tx = f.feedTarget.x;
            ty = f.feedTarget.y;
            const dFeed = Math.hypot(tx - f.x, ty - f.y);
            if (dFeed < 18) {
              f.feedTarget.eatenCooldown = 6.0;
              f.spawnFlash = 0.7;
              env.spawnPlanktonSpark(tx, ty);
              if (Math.random() < 0.35) audio.playPlanktonNibble();
              f.feedTarget = null;
              f.feedTimer = 0;
            }
          }
        }

        // 3. Long stillness (5+ seconds): curious fish gently swim forward to peek at the player!
        const wantsCuriosity = f.curiousSlot && state.curiosity > 0.05;
        f.curiousFactor = damp(f.curiousFactor, wantsCuriosity ? state.curiosity : 0, 1.4, dt);
        if (f.curiousFactor > 0.02) {
          const cx = f.curiousSpotX * w + Math.sin(time * 0.75 + f.id) * 42;
          const cy = f.curiousSpotY * h + Math.cos(time * 0.62 + f.id * 1.3) * 28;
          tx = lerp(tx, cx, f.curiousFactor * 0.85);
          ty = lerp(ty, cy, f.curiousFactor * 0.85);
        }

        // Steering force toward formation slot + streamline tangent flow
        const dx = tx - f.x;
        const dy = ty - f.y;
        const distToSlot = Math.hypot(dx, dy);
        const pull = clamp(distToSlot * 2.2, 0, 290) * f.agility * lerp(0.75, 1.32, moodNorm);
        let ax = distToSlot > 1 ? (dx / distToSlot) * pull : 0;
        let ay = distToSlot > 1 ? (dy / distToSlot) * pull : 0;

        // Add streamline tangent momentum so the vortex/ribbon/heart flows seamlessly
        const flowBoost = lerp(42, 118, moodNorm) * (1 - f.curiousFactor * 0.6);
        ax += this.tmpTarget.tx * flowBoost;
        ay += this.tmpTarget.ty * flowBoost;

        // Subtle organic underwater wave drift
        const wv = wave2D(f.x, f.y, time + f.id * 0.17);
        ax += Math.cos(wv * PI) * 24;
        ay += Math.sin(wv * PI) * 24;

        // 4. Ride the player's drag water current (flow field!)
        inputMgr.sampleFlow(f.x, f.y, this.tmpFlow);
        ax += this.tmpFlow.x * 1.15;
        ay += this.tmpFlow.y * 1.15;

        // 5. Playfully curve around glowing Jellyfish (soft tangential swirl!)
        const jellies = creatures.jellyfish;
        for (let j = 0; j < jellies.length; j++) {
          const jf = jellies[j];
          const jdx = f.x - jf.x;
          const jdy = f.y - jf.y;
          const avoidR = jf.size * 2.75;
          const d2 = jdx * jdx + jdy * jdy;
          if (d2 < avoidR * avoidR && d2 > 1) {
            const d = Math.sqrt(d2);
            const push = (1 - d / avoidR) * 260;
            // Radial push + playful swirl tangent
            const nx = jdx / d;
            const ny = jdy / d;
            ax += (nx - ny * 0.65) * push;
            ay += (ny + nx * 0.65) * push;
            if (d < avoidR * 0.72) jf.pingGlow();
          }
        }

        // 6. Calmly part to open a corridor for the Big Guardian Fish, then rejoin behind it
        creatures.guardian.applyPartingForce(f.x, f.y, this.tmpGuard);
        ax += this.tmpGuard.x * 1.8;
        ay += this.tmpGuard.y * 1.8;

        // Soft screen boundary cushion (keep fish gracefully inside water, above seabed)
        const padX = 28;
        const padTop = 32;
        const padBot = h * 0.89;
        if (f.x < padX) ax += (padX - f.x) * 8;
        if (f.x > w - padX) ax -= (f.x - (w - padX)) * 8;
        if (f.y < padTop) ay += (padTop - f.y) * 8;
        if (f.y > padBot) ay -= (f.y - padBot) * 8;

        // Integrate velocity with smooth drag
        f.vx += ax * dt;
        f.vy += ay * dt;
        const damping = Math.exp(-2.15 * dt);
        f.vx *= damping;
        f.vy *= damping;

        const spd = Math.hypot(f.vx, f.vy);
        if (spd > maxSpeed) {
          f.vx = (f.vx / spd) * maxSpeed;
          f.vy = (f.vy / spd) * maxSpeed;
        } else if (spd < minSpeed && spd > 0.01) {
          f.vx = (f.vx / spd) * minSpeed;
          f.vy = (f.vy / spd) * minSpeed;
        }

        f.x += f.vx * dt;
        f.y += f.vy * dt;

        // Smooth heading alignment
        if (spd > 5) {
          const targetAngle = Math.atan2(f.vy, f.vx);
          f.angle = dampAngle(f.angle, targetAngle, 9.5, dt);
        }

        // Tail beat speed scales with swimming velocity
        f.tailPhase += dt * f.tailFreq * (0.65 + (spd / 150) * 0.95);

        // Excited mood or golden leader sheds delicate golden sparkles
        if ((state.mood > 0.28 && Math.random() < dt * 0.45 * state.mood) || (f.isLeader && Math.random() < dt * 1.4)) {
          if (this.sparkles.length < 75) {
            this.sparkles.push({
              x: f.x - Math.cos(f.angle) * f.size * 0.6,
              y: f.y - Math.sin(f.angle) * f.size * 0.6,
              vx: rand(-14, 14),
              vy: rand(-16, 10),
              r: rand(1.3, 2.7),
              life: 0.9,
              decay: rand(0.95, 1.55)
            });
          }
        }

        sumX += f.x;
        sumY += f.y;
      }

      if (total > 0) {
        this.center.x = damp(this.center.x, sumX / total, 4, dt);
        this.center.y = damp(this.center.y, sumY / total, 4, dt);
      }

      // Record delayed formation snapshot for the Baby Fish Mini-School
      this.history.push({
        time,
        cx: this.center.x,
        cy: this.center.y,
        active: formations.active
      });
      while (this.history.length > 90 && time - this.history[0].time > 1.3) {
        this.history.shift();
      }
      const delayed = this.history[0] || { cx: this.center.x, cy: this.center.y, active: formations.active };

      // Update Baby Fish Mini-School (echoes main formation slightly behind & offset!)
      this._syncBabyCount(w, h);
      this._updateBabies(dt, time, w, h, delayed, state, formations);

      // Update golden sparkles
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const sp = this.sparkles[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= sp.decay * dt;
        if (sp.life <= 0) this.sparkles.splice(i, 1);
      }
    }

    _updateBabies(dt, time, w, h, delayed, state, formations) {
      const n = this.babies.length;
      const offsetX = -Math.min(w, h) * 0.25 + Math.sin(time * 0.35) * 42;
      const offsetY = Math.min(w, h) * 0.14 + Math.cos(time * 0.42) * 28;
      const bcx = clamp(delayed.cx + offsetX, w * 0.12, w * 0.88);
      const bcy = clamp(delayed.cy + offsetY, h * 0.22, h * 0.80);
      const rBase = Math.min(w, h) * 0.085;

      for (let i = 0; i < n; i++) {
        const b = this.babies[i];
        const u = i / n;
        let tx, ty;

        // Echo the current formation shape in miniature (~1.2s delayed!)
        if (delayed.active === 'heart') {
          const tp = u * TAU + time * 0.7;
          const s = Math.sin(tp);
          tx = bcx + (16 * s * s * s) * (rBase / 16);
          ty = bcy - (13 * Math.cos(tp) - 5 * Math.cos(2 * tp) - 2 * Math.cos(3 * tp)) * (rBase / 16);
        } else if (delayed.active === 'ribbon') {
          const ft = (u + time * 0.22) % 1;
          tx = bcx + (ft - 0.5) * rBase * 3.0;
          ty = bcy + Math.sin(ft * TAU * 1.4 - time * 1.8) * rBase * 0.65;
        } else if (delayed.active === 'whale') {
          tx = bcx + (u - 0.5) * rBase * 2.2;
          ty = bcy + Math.sin(u * PI) * Math.sin(i * 2.1) * rBase * 0.52 + Math.sin(time * 2.6 - u * 4) * 9;
        } else {
          // Mini vortex swirl
          const ang = u * TAU * 1.5 - time * 1.15;
          const r = rBase * (0.28 + u * 0.85);
          tx = bcx + Math.cos(ang) * r;
          ty = bcy + Math.sin(ang) * r * 0.88;
        }

        const dx = tx - b.x;
        const dy = ty - b.y;
        b.vx = damp(b.vx, dx * 2.4, 3.2, dt);
        b.vy = damp(b.vy, dy * 2.4, 3.2, dt);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.phase += dt * 11;
        if (Math.hypot(b.vx, b.vy) > 3) {
          b.angle = dampAngle(b.angle, Math.atan2(b.vy, b.vx), 8, dt);
        }
      }
    }

    draw(ctx, time, pal, w, h, depth) {
      const star = Sprites.warmStar;
      const glow = Sprites.goldGlow;

      // 1. Draw delicate golden shimmer sparkles behind/within the school
      if (this.sparkles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.sparkles.length; i++) {
          const sp = this.sparkles[i];
          const sz = sp.r * 5.2 * sp.life;
          ctx.globalAlpha = clamp(sp.life * 0.85, 0, 1);
          ctx.drawImage(star, sp.x - sz * 0.5, sp.y - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // 2. Draw Baby Fish Mini-School
      this._drawBabies(ctx, pal, w, h, time, depth);

      // 3. Draw Main Fish School (non-curious background first, curious foreground fish on top!)
      const bodyStr = rgbStr(pal.fishBody);
      const rimBright = pal.fishRimBright;
      const rimSoft = pal.fishRimSoft;

      // Pass A: regular school fish; Pass B: curious foreground & leader fish on top
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < this.fish.length; i++) {
          const f = this.fish[i];
          const isForeground = f.curiousFactor > 0.25 || f.isLeader;
          if ((pass === 0 && isForeground) || (pass === 1 && !isForeground)) continue;

          const sun = sampleSunbeamLight(f.x, f.y, w, h, time, depth);
          this._drawSingleFish(ctx, f, sun, bodyStr, rimBright, rimSoft, glow, pal.bioStrength);
        }
      }
    }

    _drawBabies(ctx, pal, w, h, time, depth) {
      const bodyCol = rgbStr(pal.fishBody);
      const rim = pal.fishRimBright;
      for (let i = 0; i < this.babies.length; i++) {
        const b = this.babies[i];
        const sun = sampleSunbeamLight(b.x, b.y, w, h, time, depth);
        const s = b.size;
        const wag = Math.sin(b.phase) * s * 0.28;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);

        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(s * 0.8, 0);
        ctx.quadraticCurveTo(0, -s * 0.42, -s * 0.72, 0);
        ctx.lineTo(-s * 1.15, -s * 0.36 + wag);
        ctx.lineTo(-s * 0.92, wag * 0.4);
        ctx.lineTo(-s * 1.15, s * 0.36 + wag);
        ctx.lineTo(-s * 0.72, 0);
        ctx.quadraticCurveTo(0, s * 0.42, s * 0.8, 0);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = `rgba(${rim[0]},${rim[1]},${rim[2]},${clamp(0.45 + sun * 0.45, 0.4, 0.95).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(s * 0.76, -s * 0.04);
        ctx.quadraticCurveTo(0, -s * 0.42, -s * 0.68, -s * 0.04);
        ctx.stroke();

        ctx.restore();
      }
    }

    _drawSingleFish(ctx, f, sun, bodyStr, rimBright, rimSoft, glowSprite, bioStrength) {
      const scale = 1 + f.curiousFactor * 0.48 + f.spawnFlash * 0.16;
      const s = f.size * scale;
      const h = s * f.aspect;
      const wag = Math.sin(f.tailPhase) * s * 0.24;
      const wag2 = Math.sin(f.tailPhase - 1.2) * s * 0.32;

      // Golden rim light flares brightly inside sunbeams, on leaders, glowing fish, and new arrivals!
      const lightLevel = clamp(sun * 0.95 + (f.isLeader ? 0.55 : 0) + (f.glows ? 0.45 : 0) + f.spawnFlash * 0.65 + f.curiousFactor * 0.25, 0.22, 1.2);
      const rimCol =
        lightLevel > 0.58
          ? `rgba(${rimBright[0]},${rimBright[1]},${rimBright[2]},${clamp(lightLevel * 0.92, 0.4, 1).toFixed(2)})`
          : `rgba(${rimSoft[0]},${rimSoft[1]},${rimSoft[2]},${clamp(0.38 + lightLevel * 0.6, 0.36, 0.85).toFixed(2)})`;

      // Soft bioluminescent / golden aura behind glowing fish & golden leaders (pre-baked sprite!)
      if (f.glows || f.isLeader || f.spawnFlash > 0.15) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const auraAlpha =
          (f.glows ? 0.38 * bioStrength : 0) +
          (f.isLeader ? 0.32 : 0) +
          f.spawnFlash * 0.55;
        ctx.globalAlpha = clamp(auraAlpha, 0, 0.85);
        const auraR = s * (f.isLeader ? 3.8 : 3.2);
        ctx.drawImage(glowSprite, f.x - auraR * 0.5, f.y - auraR * 0.5, auraR, auraR);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);

      // Keep dorsal edge consistently facing upward relative to world light
      const facingLeft = Math.cos(f.angle) < 0;
      if (facingLeft) ctx.scale(1, -1);

      ctx.fillStyle = bodyStr;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // --- Distinct Species Silhouettes + Fins + Tail Motion ---
      if (f.species === 'round') {
        // Deep rounded angelfish/disc silhouette with sweeping dorsal & ventral fins
        ctx.beginPath();
        ctx.moveTo(s * 0.72, 0);
        ctx.bezierCurveTo(s * 0.32, -h * 1.45, -s * 0.42, -h * 1.45, -s * 0.72, -h * 0.14);
        ctx.lineTo(-s * 1.12, -h * 0.62 + wag);
        ctx.quadraticCurveTo(-s * 0.94, wag * 0.4, -s * 1.12, h * 0.62 + wag);
        ctx.lineTo(-s * 0.72, h * 0.14);
        ctx.bezierCurveTo(-s * 0.42, h * 1.45, s * 0.32, h * 1.45, s * 0.72, 0);
        ctx.closePath();
        ctx.fill();
      } else if (f.species === 'longtail') {
        // Elegant body + long sinuous double-ribbon veil tail
        ctx.beginPath();
        ctx.moveTo(s * 0.78, 0);
        ctx.quadraticCurveTo(s * 0.12, -h * 1.15, -s * 0.66, -h * 0.12);
        // Flowing upper veil ribbon
        ctx.bezierCurveTo(-s * 1.05, -h * 0.65 + wag * 0.6, -s * 1.48, -h * 0.9 + wag2, -s * 1.85, -h * 0.42 + wag2);
        ctx.quadraticCurveTo(-s * 1.25, wag * 0.4, -s * 1.78, h * 0.56 + wag2);
        ctx.bezierCurveTo(-s * 1.38, h * 0.85 + wag2, -s * 0.98, h * 0.55 + wag * 0.6, -s * 0.66, h * 0.12);
        ctx.quadraticCurveTo(s * 0.12, h * 1.15, s * 0.78, 0);
        ctx.closePath();
        ctx.fill();
      } else if (f.species === 'bigfin') {
        // Prominent high sail dorsal fin + sweeping wing-like pectoral fin
        ctx.beginPath();
        ctx.moveTo(s * 0.82, 0);
        ctx.quadraticCurveTo(s * 0.36, -h * 0.88, s * 0.16, -h * 0.82);
        // High sail dorsal fin
        ctx.quadraticCurveTo(-s * 0.14, -h * 1.95, -s * 0.54, -h * 0.52);
        ctx.lineTo(-s * 0.76, -h * 0.12);
        ctx.lineTo(-s * 1.22, -h * 0.72 + wag);
        ctx.quadraticCurveTo(-s * 0.96, wag * 0.35, -s * 1.22, h * 0.72 + wag);
        ctx.lineTo(-s * 0.76, h * 0.12);
        // Sweeping ventral/pectoral fin
        ctx.quadraticCurveTo(-s * 0.12, h * 1.65, s * 0.24, h * 0.78);
        ctx.quadraticCurveTo(s * 0.52, h * 0.68, s * 0.82, 0);
        ctx.closePath();
        ctx.fill();
      } else if (f.species === 'crescent') {
        // Sleek body + dramatic curved crescent swallowtail
        ctx.beginPath();
        ctx.moveTo(s * 0.88, 0);
        ctx.quadraticCurveTo(s * 0.18, -h * 1.05, -s * 0.66, -h * 0.1);
        ctx.bezierCurveTo(-s * 0.95, -h * 0.45 + wag * 0.5, -s * 1.18, -h * 1.15 + wag, -s * 1.38, -h * 1.18 + wag);
        ctx.quadraticCurveTo(-s * 0.96, wag * 0.35, -s * 1.38, h * 1.18 + wag);
        ctx.bezierCurveTo(-s * 1.18, h * 1.15 + wag, -s * 0.95, h * 0.45 + wag * 0.5, -s * 0.66, h * 0.1);
        ctx.quadraticCurveTo(s * 0.18, h * 1.05, s * 0.88, 0);
        ctx.closePath();
        ctx.fill();
      } else if (f.species === 'leader') {
        // Regal golden-rimmed leader fish with ornate dorsal crest and graceful flowing tail
        ctx.beginPath();
        ctx.moveTo(s * 0.92, 0);
        ctx.bezierCurveTo(s * 0.48, -h * 1.18, -s * 0.08, -h * 1.48, -s * 0.68, -h * 0.16);
        ctx.bezierCurveTo(-s * 1.08, -h * 0.75 + wag * 0.6, -s * 1.35, -h * 1.02 + wag, -s * 1.56, -h * 0.82 + wag);
        ctx.quadraticCurveTo(-s * 1.12, wag * 0.4, -s * 1.56, h * 0.82 + wag);
        ctx.bezierCurveTo(-s * 1.35, h * 1.02 + wag, -s * 1.08, h * 0.75 + wag * 0.6, -s * 0.68, h * 0.16);
        ctx.bezierCurveTo(-s * 0.08, h * 1.26, s * 0.48, h * 1.12, s * 0.92, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        // Slender dart fish & bioluminescent lantern fish: crisp classic torpedo + forked tail
        ctx.beginPath();
        ctx.moveTo(s * 0.94, 0);
        ctx.quadraticCurveTo(s * 0.24, -h * 1.08, -s * 0.68, -h * 0.1);
        ctx.lineTo(-s * 1.24, -h * 0.78 + wag);
        ctx.quadraticCurveTo(-s * 0.96, wag * 0.35, -s * 1.24, h * 0.78 + wag);
        ctx.lineTo(-s * 0.68, h * 0.1);
        ctx.quadraticCurveTo(s * 0.24, h * 1.08, s * 0.94, 0);
        ctx.closePath();
        ctx.fill();
      }

      // --- Crisp Golden Rim Edge Highlight (signature look of concept-sakana-v2.webp!) ---
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = f.isLeader ? 2.1 : clamp(1.15 + lightLevel * 0.65, 1.1, 2.0);
      ctx.beginPath();
      ctx.moveTo(s * 0.82, -h * 0.05);
      ctx.quadraticCurveTo(s * 0.12, -h * (f.species === 'round' ? 1.34 : f.species === 'bigfin' ? 1.25 : 1.02), -s * 0.66, -h * 0.12);
      ctx.stroke();

      // Golden leader gets full luminous gold rim along both edges + tiny regal eye glint
      if (f.isLeader) {
        ctx.strokeStyle = `rgba(${rimBright[0]},${rimBright[1]},${rimBright[2]},0.85)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s * 0.84, h * 0.06);
        ctx.quadraticCurveTo(s * 0.12, h * 1.02, -s * 0.66, h * 0.14);
        ctx.stroke();

        ctx.fillStyle = `rgba(${rimBright[0]},${rimBright[1]},${rimBright[2]},0.95)`;
        ctx.beginPath();
        ctx.arc(s * 0.56, -h * 0.22, Math.max(1.3, s * 0.065), 0, TAU);
        ctx.fill();
      } else if (f.curiousFactor > 0.35) {
        // Curious fish approaching viewer shows a friendly golden eye glint!
        ctx.fillStyle = `rgba(${rimBright[0]},${rimBright[1]},${rimBright[2]},${(f.curiousFactor * 0.85).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s * 0.52, -h * 0.2, Math.max(1.1, s * 0.055), 0, TAU);
        ctx.fill();
      }

      // Bioluminescent Lantern Fish: glowing golden photophore dots along its body!
      if (f.glows) {
        const pulse = 0.65 + 0.35 * Math.sin(f.tailPhase * 0.5 + f.id);
        ctx.fillStyle = `rgba(255, 242, 194, ${(pulse * 0.95).toFixed(2)})`;
        for (let d = 0; d < 4; d++) {
          const px = lerp(s * 0.42, -s * 0.36, d / 3);
          const py = Math.sin(d * 0.9) * h * 0.18;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.1, s * 0.07), 0, TAU);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  NS.FishSchool = FishSchool;
})(window);
