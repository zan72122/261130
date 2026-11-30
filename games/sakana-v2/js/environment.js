(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { PI, TAU, clamp, lerp, damp, rand, createRng } = NS.M;
  const { Sprites, rgbStr } = NS.Palette;

  class OceanEnvironment {
    constructor() {
      this.w = 1280;
      this.h = 800;
      this.kelps = [];
      this.corals = [];
      this.shells = [];
      this.crabs = [];
      this.bubbles = [];
      this.dust = [];
      this.plankton = [];
      this.chestCoins = [];
      this.coinSparks = [];

      // Treasure chest state (opens at 30+ fish when school swirls overhead)
      this.chest = {
        x: 0.44, // matches concept-sakana-v2.webp bottom center-left placement
        y: 0.915,
        openProgress: 0,
        isOpen: false,
        swirlCharge: 0,
        glintPhase: 0
      };

      this._buildStaticParticles();
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
      this._buildReefLayout();
      if (this.plankton.length === 0) {
        this._buildPlankton(36);
      } else {
        for (let i = 0; i < this.plankton.length; i++) {
          this.plankton[i].x = clamp(this.plankton[i].nx * w, 10, w - 10);
          this.plankton[i].y = clamp(this.plankton[i].ny * h, h * 0.08, h * 0.96);
        }
      }
    }

    _buildStaticParticles() {
      for (let i = 0; i < 34; i++) {
        this.bubbles.push({
          nx: rand(0.03, 0.97),
          ny: rand(0.05, 0.98),
          r: rand(1.4, 4.6),
          speed: rand(0.02, 0.055),
          wobble: rand(0, TAU),
          alpha: rand(0.18, 0.48)
        });
      }
      for (let i = 0; i < 64; i++) {
        this.dust.push({
          nx: rand(0, 1),
          ny: rand(0.04, 0.95),
          r: rand(0.8, 2.2),
          vx: rand(-0.004, 0.006),
          vy: rand(-0.004, 0.003),
          phase: rand(0, TAU)
        });
      }
    }

    _buildPlankton(count) {
      this.plankton = [];
      for (let i = 0; i < count; i++) {
        this.plankton.push(this._makePlankton(false));
      }
    }

    _makePlankton(fullColumn) {
      const nx = rand(0.04, 0.96);
      const ny = fullColumn ? rand(0.08, 0.94) : rand(0.64, 0.94);
      return {
        nx,
        ny,
        x: nx * this.w,
        y: ny * this.h,
        r: rand(1.6, 4.1),
        phase: rand(0, TAU),
        twinkleSpeed: rand(1.6, 3.8),
        driftX: rand(-6, 6),
        driftY: rand(-5, 2.5),
        eatenCooldown: 0,
        festivalStar: !!fullColumn
      };
    }

    // Generate dense, rich silhouette seabed matching concept-sakana-v2.webp
    _buildReefLayout() {
      const rng = createRng(261130);
      this.kelps = [];
      this.corals = [];
      this.shells = [];

      // Lush swaying kelp/seaweed clustered on left, right, and mid-bottom margins
      const kelpSpecs = [
        // Left dense reef garden
        0.02, 0.05, 0.08, 0.11, 0.14, 0.18, 0.22, 0.27, 0.33,
        // Mid accents
        0.54, 0.61, 0.68,
        // Right dense reef garden
        0.73, 0.78, 0.82, 0.86, 0.90, 0.94, 0.98
      ];
      for (let i = 0; i < kelpSpecs.length; i++) {
        const nx = kelpSpecs[i] + (rng() - 0.5) * 0.02;
        const edgeBoost = Math.pow(Math.abs(nx - 0.5) * 2, 1.35);
        this.kelps.push({
          nx,
          heightFrac: lerp(0.08, 0.24, edgeBoost * 0.7 + rng() * 0.45),
          segments: 6,
          width: lerp(5, 11, rng()),
          phase: rng() * TAU,
          speed: lerp(0.85, 1.55, rng()),
          layer: rng() < 0.42 ? 0 : 1, // 0 = mid, 1 = near
          blades: rng() < 0.55 ? 2 : 1
        });
      }

      // Branching staghorn corals & delicate fan corals (dense on bottom corners like concept art!)
      const coralZones = [
        { nx: 0.03, kind: 'stag', s: 1.25, layer: 1 },
        { nx: 0.09, kind: 'fan', s: 1.05, layer: 0 },
        { nx: 0.13, kind: 'stag', s: 1.12, layer: 1 },
        { nx: 0.20, kind: 'fan', s: 0.92, layer: 0 },
        { nx: 0.26, kind: 'stag', s: 0.88, layer: 1 },
        { nx: 0.34, kind: 'stag', s: 0.72, layer: 0 },
        { nx: 0.65, kind: 'stag', s: 0.78, layer: 0 },
        { nx: 0.73, kind: 'fan', s: 0.98, layer: 0 },
        { nx: 0.80, kind: 'stag', s: 1.05, layer: 1 },
        { nx: 0.86, kind: 'stag', s: 1.22, layer: 1 },
        { nx: 0.92, kind: 'fan', s: 1.15, layer: 0 },
        { nx: 0.96, kind: 'stag', s: 1.32, layer: 1 }
      ];
      for (let i = 0; i < coralZones.length; i++) {
        const z = coralZones[i];
        const branches = [];
        const bCount = z.kind === 'fan' ? 7 : 5;
        for (let b = 0; b < bCount; b++) {
          const spread = lerp(-0.78, 0.78, b / Math.max(1, bCount - 1)) + (rng() - 0.5) * 0.18;
          branches.push({
            ang: -PI * 0.5 + spread,
            len: lerp(0.58, 1.05, rng()),
            forkAng: (rng() < 0.5 ? -1 : 1) * lerp(0.28, 0.55, rng()),
            forkLen: lerp(0.35, 0.62, rng()),
            fork2Ang: (rng() < 0.5 ? 1 : -1) * lerp(0.25, 0.5, rng())
          });
        }
        this.corals.push({
          nx: z.nx,
          kind: z.kind,
          scale: z.s,
          layer: z.layer,
          goldTip: z.nx > 0.78 || z.nx < 0.24 || rng() < 0.45,
          branches
        });
      }

      // Interactive seafloor seashells (spaced clear of the treasure chest at nx=0.44)
      const shellXs = [0.14, 0.27, 0.59, 0.70, 0.85];
      for (let i = 0; i < shellXs.length; i++) {
        this.shells.push({
          nx: shellXs[i],
          ny: 0.944 + (rng() - 0.5) * 0.022,
          size: lerp(15, 23, rng()),
          open: 0,
          targetOpen: 0,
          flip: rng() < 0.5 ? -1 : 1
        });
      }

      // Two independent seafloor crabs living near the outer reefs (present from start, well away from chest)
      if (this.crabs.length === 0) {
        this.crabs = [
          {
            nx: 0.75,
            homeNx: 0.75,
            ny: 0.946,
            dir: -1,
            walkPhase: 0,
            wave: 0,
            size: 15.5
          },
          {
            nx: 0.20,
            homeNx: 0.20,
            ny: 0.942,
            dir: 1,
            walkPhase: 2.1,
            wave: 0,
            size: 13
          }
        ];
      }

      // Scattered gold coins around the treasure chest (visible ONLY once chest opens at 30-fish vortex!)
      this.chestCoins = [];
      for (let i = 0; i < 24; i++) {
        this.chestCoins.push({
          dx: lerp(-46, 84, rng()),
          dy: lerp(10, 28, rng()),
          rx: lerp(3.4, 6.2, rng()),
          ry: lerp(1.5, 2.7, rng()),
          shimmer: rng() * TAU
        });
      }
    }

    openTreasureChest(onOpenCallback) {
      if (this.chest.isOpen) return;
      this.chest.isOpen = true;

      // Spawn celebratory floating gold coin sparkles
      const cx = this.chest.x * this.w;
      const cy = this.chest.y * this.h - 14;
      for (let i = 0; i < 28; i++) {
        this.coinSparks.push({
          x: cx + rand(-24, 24),
          y: cy + rand(-10, 6),
          vx: rand(-48, 52),
          vy: rand(-98, -30),
          r: rand(2.6, 5.4),
          life: 1.0,
          decay: rand(0.32, 0.55)
        });
      }

      if (onOpenCallback) onOpenCallback();
    }

    spawnTapBubbles(x, y, count) {
      const n = count || 4;
      for (let i = 0; i < n; i++) {
        this.bubbles.push({
          nx: clamp((x + rand(-18, 18)) / Math.max(1, this.w), 0.01, 0.99),
          ny: clamp((y + rand(-10, 10)) / Math.max(1, this.h), 0.02, 0.98),
          r: rand(1.8, 5.4),
          speed: rand(0.035, 0.085),
          wobble: rand(0, TAU),
          alpha: rand(0.35, 0.7),
          ephemeral: true
        });
      }
      if (this.bubbles.length > 78) {
        this.bubbles.splice(34, this.bubbles.length - 78);
      }
    }

    spawnPlanktonSpark(x, y) {
      this.coinSparks.push({
        x,
        y,
        vx: rand(-20, 20),
        vy: rand(-30, -8),
        r: rand(2.2, 4.0),
        life: 0.85,
        decay: 1.1
      });
    }

    update(dt, time, state, schoolCenter, formationEngine, onChestOpen) {
      const w = this.w;
      const h = this.h;

      // 1. Bubbles rising softly
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        b.ny -= b.speed * dt;
        b.wobble += dt * 2.2;
        b.nx += Math.sin(b.wobble) * 0.004 * dt;
        if (b.ny < -0.04) {
          if (b.ephemeral) {
            this.bubbles.splice(i, 1);
          } else {
            b.ny = 1.02;
            b.nx = rand(0.04, 0.96);
          }
        }
      }

      // 2. Underwater dust motes
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        d.nx = (d.nx + (d.vx + Math.sin(time * 0.3 + d.phase) * 0.002) * dt + 1) % 1;
        d.ny = (d.ny + d.vy * dt + 1) % 1;
      }

      // 3. Bioluminescent plankton scales dramatically with Depth (Midnight hero!) & Calm mood & 80-fish Festival
      const depthPlankton =
        state.depth < 0.5
          ? lerp(34, 78, state.depth * 2)
          : lerp(78, 155, (state.depth - 0.5) * 2);
      const calmBonus = clamp(-state.mood, 0, 1) * 24;
      const festivalBonus = state.festivalActive ? 72 : 0;
      const targetPlankton = Math.round(depthPlankton + calmBonus + festivalBonus);
      const deepOcean = state.depth > 0.62 || state.festivalActive;
      while (this.plankton.length < targetPlankton) {
        this.plankton.push(this._makePlankton(deepOcean && Math.random() < 0.8));
      }
      if (this.plankton.length > targetPlankton + 15) {
        this.plankton.length = targetPlankton + 15;
      }

      for (let i = 0; i < this.plankton.length; i++) {
        const p = this.plankton[i];
        p.phase += dt * p.twinkleSpeed;
        if (p.eatenCooldown > 0) {
          p.eatenCooldown -= dt;
        }
        const upwardDrift = deepOcean && !p.festivalStar ? -9 : 0;
        p.x += (p.driftX + Math.sin(time * 0.45 + p.phase) * 5.5) * dt;
        p.y += (p.driftY + upwardDrift + Math.cos(time * 0.35 + p.phase) * 3.5) * dt;

        // Soft bounds
        if (p.x < 12) p.x = w - 16;
        if (p.x > w - 12) p.x = 16;
        const minY = (p.festivalStar || deepOcean) ? h * 0.08 : h * 0.60;
        if (p.y < minY) p.y = h * 0.92;
        if (p.y > h * 0.95) p.y = minY + 12;
        p.nx = p.x / Math.max(1, w);
        p.ny = p.y / Math.max(1, h);
      }

      // 4. Treasure chest opens reliably:
      //    - 30+ fish in vortex: opens after school center stays in center 50% overhead zone for 2 consecutive seconds
      //    - 40+ fish insurance: opens immediately on passing through the center 50% overhead zone even once
      this.chest.glintPhase += dt * 2.4;
      if (!this.chest.isOpen && state.fishCount >= 30) {
        const chestY = this.chest.y * h;
        const inOverheadZone =
          Math.abs(schoolCenter.x - w * 0.5) <= w * 0.25 &&
          schoolCenter.y < chestY;

        if (state.fishCount >= 40 && inOverheadZone) {
          this.openTreasureChest(onChestOpen);
        } else if (formationEngine.active === 'vortex' && inOverheadZone) {
          this.chest.swirlCharge += dt;
          if (this.chest.swirlCharge >= 2.0) {
            this.openTreasureChest(onChestOpen);
          }
        } else {
          this.chest.swirlCharge = 0;
        }
      }
      if (this.chest.isOpen) {
        this.chest.openProgress = damp(this.chest.openProgress, 1, 2.8, dt);
        // Occasional gentle golden sparkle rising from open treasure chest
        if (Math.random() < dt * 2.2) {
          this.coinSparks.push({
            x: this.chest.x * w + rand(-18, 22),
            y: this.chest.y * h - 10,
            vx: rand(-8, 8),
            vy: rand(-26, -12),
            r: rand(1.6, 3.2),
            life: 0.9,
            decay: 0.48
          });
        }
      }

      // 5. Coin / plankton sparks
      for (let i = this.coinSparks.length - 1; i >= 0; i--) {
        const s = this.coinSparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 12 * dt; // gentle underwater float
        s.life -= s.decay * dt;
        if (s.life <= 0) this.coinSparks.splice(i, 1);
      }

      // 6. Interactive shells react when school passes overhead
      for (let i = 0; i < this.shells.length; i++) {
        const sh = this.shells[i];
        const sx = sh.nx * w;
        const nearX = Math.abs(schoolCenter.x - sx) < w * 0.19;
        const lowEnough = schoolCenter.y > h * 0.36;
        sh.targetOpen = nearX && lowEnough ? 1 : 0;
        const prevOpen = sh.open;
        sh.open = damp(sh.open, sh.targetOpen, 2.6, dt);
        if (prevOpen < 0.4 && sh.open >= 0.4 && Math.random() < 0.5) {
          this.spawnTapBubbles(sx, sh.ny * h - 8, 1);
        }
      }

      // 7. Seafloor crabs scuttle gently and wave claws when school passes above!
      for (let i = 0; i < this.crabs.length; i++) {
        const c = this.crabs[i];
        const cx = c.nx * w;
        const schoolAbove = Math.abs(schoolCenter.x - cx) < w * 0.24;
        if (schoolAbove) {
          c.wave = damp(c.wave, 1, 5.0, dt);
        } else {
          c.wave = damp(c.wave, 0, 2.5, dt);
          c.walkPhase += dt * 1.4;
          c.nx = c.homeNx + Math.sin(c.walkPhase * 0.45) * 0.045;
          c.dir = Math.cos(c.walkPhase * 0.45) >= 0 ? 1 : -1;
        }
      }
    }

    // Draw background ocean gradient, water surface caustics, and diagonal golden sunbeams
    drawBackdropAndRays(ctx, time, pal, depth) {
      const w = this.w;
      const h = this.h;

      // 1. Deep indigo vertical water gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, rgbStr(pal.bgTop));
      bg.addColorStop(0.52, rgbStr(pal.bgMid));
      bg.addColorStop(1, rgbStr(pal.bgBot));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Soft volumetric atmospheric haze behind the central vortex (dims significantly in midnight)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const hazeX = w * 0.48;
      const hazeY = h * 0.46;
      const hazeR = Math.max(w, h) * 0.52;
      const hazeA = pal.hazeAlpha !== undefined ? pal.hazeAlpha : 0.34;
      const hg = ctx.createRadialGradient(hazeX, hazeY, 0, hazeX, hazeY, hazeR);
      hg.addColorStop(0, rgbStr(pal.haze, hazeA));
      hg.addColorStop(0.55, rgbStr(pal.haze, hazeA * 0.35));
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, w, h);

      // 3. Rippling liquid-gold water surface at the top (recedes & vanishes as we dive deeper!)
      const surfaceOffsetY = -depth * h * 0.065;
      if (pal.surfaceVisibility > 0.05) {
        const surfH = h * 0.105;
        const sg = ctx.createLinearGradient(0, surfaceOffsetY, 0, surfaceOffsetY + surfH);
        sg.addColorStop(0, rgbStr(pal.rayCore, 0.48 * pal.surfaceVisibility));
        sg.addColorStop(0.42, rgbStr(pal.rayEdge, 0.22 * pal.surfaceVisibility));
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, w, surfH);

        // Shimmering horizontal caustic wave ribbons near top-left & center
        for (let i = 0; i < 14; i++) {
          const rx = ((i * 0.083 + Math.sin(time * 0.32 + i * 1.7) * 0.025) % 1) * w;
          const ry = surfaceOffsetY + (0.008 + (i % 4) * 0.012) * h + Math.sin(time * 1.1 + i) * 3;
          const rw = (36 + (i % 3) * 28) * (1 - (rx / w) * 0.35);
          const alpha = (0.16 + 0.1 * Math.sin(time * 1.4 + i * 2.1)) * pal.surfaceVisibility;
          ctx.fillStyle = rgbStr(pal.rayCore, alpha);
          ctx.beginPath();
          ctx.ellipse(rx, ry, rw, 2.2 + (i % 2), 0, 0, TAU);
          ctx.fill();
        }
      }

      // 4. Diagonal golden sunbeams (thick & luminous at surface -> thin & dim at twilight -> nearly gone at midnight!)
      if (pal.rayStrength > 0.02) {
        const rayAngleOffset = Math.sin(time * 0.14) * w * 0.055;
        const widthScale = pal.rayWidthScale !== undefined ? pal.rayWidthScale : 1.0;
        const shafts = [
          { x0: 0.04, wTop: 0.048, wBot: 0.14, len: 0.88, phase: 0.2, power: 0.18 },
          { x0: 0.14, wTop: 0.068, wBot: 0.19, len: 0.96, phase: 1.4, power: 0.25 },
          { x0: 0.25, wTop: 0.078, wBot: 0.22, len: 0.99, phase: 2.6, power: 0.28 },
          { x0: 0.36, wTop: 0.058, wBot: 0.17, len: 0.90, phase: 3.8, power: 0.20 },
          { x0: 0.48, wTop: 0.046, wBot: 0.14, len: 0.78, phase: 5.0, power: 0.14 }
        ];

        for (let i = 0; i < shafts.length; i++) {
          const s = shafts[i];
          const sway = Math.sin(time * 0.22 + s.phase) * w * 0.024;
          const pulse = 0.78 + 0.22 * Math.sin(time * 0.36 + s.phase * 1.5);
          const topX = s.x0 * w + sway;
          const botY = s.len * h * lerp(1.0, 0.72, depth);
          const slant = botY * 0.62 + rayAngleOffset;
          const botX = topX + slant;
          const topHalf = s.wTop * w * 0.5 * widthScale;
          const botHalf = s.wBot * w * 0.5 * widthScale;

          const grad = ctx.createLinearGradient(topX, 0, botX, botY);
          const a0 = clamp(s.power * pulse * pal.rayStrength, 0, 0.55);
          grad.addColorStop(0, rgbStr(pal.rayCore, a0 * 1.15));
          grad.addColorStop(0.45, rgbStr(pal.rayEdge, a0 * 0.62));
          grad.addColorStop(1, 'rgba(0,0,0,0)');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(topX - topHalf, -10);
          ctx.lineTo(topX + topHalf, -10);
          ctx.lineTo(botX + botHalf, botY);
          ctx.lineTo(botX - botHalf, botY);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Draw far rocky ridges & distant soft underwater depth silhouettes
    drawFarReef(ctx, pal, depth) {
      const w = this.w;
      const h = this.h;
      // Camera subtly dives: far reef rises slightly as depth increases
      const diveShift = depth * h * 0.025;

      ctx.fillStyle = rgbStr(pal.reefFar, 0.92);
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.76 - diveShift);
      ctx.bezierCurveTo(w * 0.14, h * 0.68 - diveShift, w * 0.24, h * 0.85 - diveShift, w * 0.42, h * 0.88 - diveShift);
      ctx.bezierCurveTo(w * 0.58, h * 0.90 - diveShift, w * 0.74, h * 0.74 - diveShift, w * 0.88, h * 0.66 - diveShift);
      ctx.bezierCurveTo(w * 0.94, h * 0.63 - diveShift, w * 0.98, h * 0.65 - diveShift, w, h * 0.68 - diveShift);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }

    // Draw ambient dust motes, rising bubbles, and starry bioluminescent plankton
    drawParticlesAndPlankton(ctx, time, pal, state) {
      const w = this.w;
      const h = this.h;

      // 1. Floating underwater dust catching sunbeams (bright in surface, nearly invisible in midnight)
      ctx.save();
      const dustVis = lerp(0.50, 0.07, state.depth);
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        const x = d.nx * w;
        const y = d.ny * h;
        const twinkle = 0.25 + 0.35 * Math.sin(time * 0.9 + d.phase);
        ctx.fillStyle = rgbStr(pal.rayCore, twinkle * dustVis);
        ctx.beginPath();
        ctx.arc(x, y, d.r, 0, TAU);
        ctx.fill();
      }

      // 2. Delicate gold-rimmed bubbles
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        const x = b.nx * w;
        const y = b.ny * h;
        ctx.strokeStyle = rgbStr(pal.rayCore, b.alpha * 0.65);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(x, y, b.r, 0, TAU);
        ctx.stroke();

        // Tiny crescent highlight
        ctx.fillStyle = rgbStr(pal.rayCore, b.alpha * 0.8);
        ctx.beginPath();
        ctx.arc(x - b.r * 0.32, y - b.r * 0.32, Math.max(0.7, b.r * 0.25), 0, TAU);
        ctx.fill();
      }

      // 3. Bioluminescent Plankton (subtle at surface, twinkling starry sea in Midnight!)
      ctx.globalCompositeOperation = 'lighter';
      const star = Sprites.warmStar;
      const bio = pal.bioStrength * (state.festivalActive ? 1.28 : 1.0);
      const chestX = this.chest.x * w;
      const chestY = this.chest.y * h;
      for (let i = 0; i < this.plankton.length; i++) {
        const p = this.plankton[i];
        if (p.eatenCooldown > 0) continue;
        // Keep closed treasure chest completely dark (prevent stray plankton from looking like chest glow)
        if (!this.chest.isOpen && Math.abs(p.x - chestX) < 54 && p.y > chestY - 46) continue;
        const tw = Math.pow(0.5 + 0.5 * Math.sin(p.phase), 1.45);
        const alpha = clamp((0.12 + tw * 0.85) * 0.68 * bio, 0.03, 0.98);
        const sz = p.r * (3.6 + tw * (2.6 + state.depth * 1.4));
        ctx.globalAlpha = alpha;
        ctx.drawImage(star, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      }

      // 4. Golden sparkles from treasure chest / eaten plankton
      for (let i = 0; i < this.coinSparks.length; i++) {
        const s = this.coinSparks[i];
        const sz = s.r * 5.2 * s.life;
        ctx.globalAlpha = clamp(s.life, 0, 1);
        ctx.drawImage(star, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
      }
      ctx.restore();
    }

    // Draw detailed seafloor: rocks, swaying kelp, dense coral silhouettes, seashells, treasure chest, crabs
    drawSeafloor(ctx, time, pal) {
      const w = this.w;
      const h = this.h;

      // Mid-layer seabed terrain
      ctx.fillStyle = rgbStr(pal.reefMid);
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.87);
      ctx.bezierCurveTo(w * 0.16, h * 0.83, w * 0.28, h * 0.93, w * 0.45, h * 0.935);
      ctx.bezierCurveTo(w * 0.62, h * 0.94, w * 0.78, h * 0.86, w, h * 0.83);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Subtle golden rim along sandy floor ridge
      ctx.strokeStyle = rgbStr(pal.reefRim, 0.26);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.26, h * 0.92);
      ctx.bezierCurveTo(w * 0.38, h * 0.94, w * 0.56, h * 0.945, w * 0.72, h * 0.90);
      ctx.stroke();

      // Layer 0 (mid) kelp & corals
      this._drawKelpLayer(ctx, time, pal, 0);
      this._drawCoralLayer(ctx, time, pal, 0);

      // Center Treasure Chest + gleaming gold coins
      this._drawTreasureChest(ctx, time, pal);

      // Interactive Seashells
      this._drawSeashells(ctx, pal);

      // Seafloor Crabs (present once treasure chest opens)
      this._drawCrabs(ctx, time, pal);

      // Near foreground seabed strip + Layer 1 kelp & corals framing corners
      ctx.fillStyle = rgbStr(pal.reefNear);
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.92);
      ctx.quadraticCurveTo(w * 0.12, h * 0.955, w * 0.28, h * 0.975);
      ctx.quadraticCurveTo(w * 0.50, h * 0.992, w * 0.76, h * 0.972);
      ctx.quadraticCurveTo(w * 0.90, h * 0.955, w, h * 0.91);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      this._drawKelpLayer(ctx, time, pal, 1);
      this._drawCoralLayer(ctx, time, pal, 1);
    }

    _drawKelpLayer(ctx, time, pal, layer) {
      const w = this.w;
      const h = this.h;
      const fillCol = layer === 0 ? rgbStr(pal.reefMid) : rgbStr(pal.reefNear);
      const rimCol = rgbStr(pal.reefRim, layer === 0 ? 0.16 : 0.24);

      for (let i = 0; i < this.kelps.length; i++) {
        const k = this.kelps[i];
        if (k.layer !== layer) continue;

        const baseX = k.nx * w;
        const baseY = h * (layer === 0 ? 0.95 : 0.985);
        const totalH = k.heightFrac * h;

        for (let b = 0; b < k.blades; b++) {
          const offset = b * 8;
          const bH = totalH * (b === 0 ? 1 : 0.72);
          const ph = k.phase + b * 1.1;

          ctx.beginPath();
          let prevX = baseX + offset;
          let prevY = baseY;
          const leftPts = [];
          const rightPts = [];

          for (let s = 0; s <= k.segments; s++) {
            const t = s / k.segments;
            const sway = Math.sin(time * k.speed + ph + t * 2.4) * (14 * t * t);
            const px = baseX + offset + sway;
            const py = baseY - t * bH;
            const halfW = k.width * (1 - t * 0.82) * (0.7 + 0.3 * Math.sin(t * PI * 3));
            leftPts.push([px - halfW, py]);
            rightPts.push([px + halfW, py]);
            prevX = px;
            prevY = py;
          }

          ctx.moveTo(leftPts[0][0], leftPts[0][1]);
          for (let s = 1; s < leftPts.length; s++) {
            ctx.lineTo(leftPts[s][0], leftPts[s][1]);
          }
          ctx.lineTo(prevX, prevY - 4);
          for (let s = rightPts.length - 1; s >= 0; s--) {
            ctx.lineTo(rightPts[s][0], rightPts[s][1]);
          }
          ctx.closePath();
          ctx.fillStyle = fillCol;
          ctx.fill();

          // Delicate golden rim on upper-left edge of kelp frond
          ctx.strokeStyle = rimCol;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(leftPts[2][0], leftPts[2][1]);
          for (let s = 3; s < leftPts.length; s++) {
            ctx.lineTo(leftPts[s][0], leftPts[s][1]);
          }
          ctx.stroke();
        }
      }
    }

    _drawCoralLayer(ctx, time, pal, layer) {
      const w = this.w;
      const h = this.h;
      const baseScale = Math.min(w, h) * 0.095;
      const bodyCol = layer === 0 ? rgbStr(pal.reefMid) : rgbStr(pal.reefNear);
      const rimCol = rgbStr(pal.reefRim, layer === 0 ? 0.25 : 0.42);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 0; i < this.corals.length; i++) {
        const c = this.corals[i];
        if (c.layer !== layer) continue;

        const bx = c.nx * w;
        const by = h * (layer === 0 ? 0.945 : 0.975);
        const unit = baseScale * c.scale;
        const gentleSway = c.kind === 'fan' ? Math.sin(time * 0.9 + i) * 0.035 : 0;

        for (let b = 0; b < c.branches.length; b++) {
          const br = c.branches[b];
          const ang = br.ang + gentleSway;
          const len = br.len * unit;
          const mx = bx + Math.cos(ang) * len * 0.56;
          const my = by + Math.sin(ang) * len * 0.56;
          const ex = bx + Math.cos(ang) * len;
          const ey = by + Math.sin(ang) * len;

          const f1x = mx + Math.cos(ang + br.forkAng) * len * br.forkLen;
          const f1y = my + Math.sin(ang + br.forkAng) * len * br.forkLen;
          const f2x = mx * 0.35 + ex * 0.65 + Math.cos(ang + br.fork2Ang) * len * br.forkLen * 0.72;
          const f2y = my * 0.35 + ey * 0.65 + Math.sin(ang + br.fork2Ang) * len * br.forkLen * 0.72;

          const lw = c.kind === 'fan' ? 2.4 * c.scale : 5.4 * c.scale;

          // Subtle golden backlight rim on upper tips (matches golden coral tips on bottom-right of concept art!)
          if (c.goldTip) {
            ctx.strokeStyle = rimCol;
            ctx.lineWidth = lw + 1.8;
            ctx.beginPath();
            ctx.moveTo(mx, my - 1);
            ctx.lineTo(ex, ey - 1);
            ctx.moveTo(mx, my - 1);
            ctx.lineTo(f1x, f1y - 1);
            ctx.stroke();
          }

          // Deep indigo coral silhouette
          ctx.strokeStyle = bodyCol;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(ex, ey);
          ctx.moveTo(mx, my);
          ctx.lineTo(f1x, f1y);
          ctx.moveTo(mx * 0.35 + ex * 0.65, my * 0.35 + ey * 0.65);
          ctx.lineTo(f2x, f2y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawTreasureChest(ctx, time, pal) {
      const cx = this.chest.x * this.w;
      const cy = this.chest.y * this.h;
      const s = clamp(Math.min(this.w, this.h) / 760, 0.72, 1.3);
      const open = this.chest.openProgress;
      const rim = pal.fishRimBright;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);

      // Soft warm treasure aura when open
      if (open > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = open * (0.48 + 0.14 * Math.sin(time * 2.5));
        const gSize = 150;
        ctx.drawImage(Sprites.goldGlow, -gSize * 0.5, -gSize * 0.62, gSize, gSize);
        ctx.restore();
      }

      // Scattered seafloor gold coins around the chest (emerge as chest opens)
      if (open > 0.05) {
        ctx.save();
        ctx.globalAlpha = clamp(open * 1.2, 0, 1);
        for (let i = 0; i < this.chestCoins.length; i++) {
          const coin = this.chestCoins[i];
          const gl = 0.65 + 0.35 * Math.sin(time * 2.6 + coin.shimmer);
          ctx.fillStyle = `rgba(${rim[0]},${Math.round(rim[1] * 0.88)},${Math.round(rim[2] * 0.45)},${gl.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(coin.dx, coin.dy, coin.rx, coin.ry, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      // Chest back lid (stays shut & dark until 30-fish vortex milestone; hinges wide open when unlocked)
      ctx.save();
      ctx.translate(-32, -16);
      const lidTilt = -open * 1.12;
      ctx.rotate(lidTilt);

      const strokeAlpha = lerp(0.24, 0.64, open);
      const bandAlpha = lerp(0.18, 0.50, open);

      // Curved wooden chest lid silhouette
      ctx.fillStyle = open > 0.05 ? '#0c1526' : '#060e1c';
      ctx.strokeStyle = rgbStr(pal.reefRim, strokeAlpha);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -14);
      ctx.quadraticCurveTo(32, -26, 64, -14);
      ctx.lineTo(64, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brass lid bands
      ctx.strokeStyle = rgbStr(pal.reefRim, bandAlpha);
      ctx.beginPath();
      ctx.moveTo(14, -18);
      ctx.lineTo(14, 0);
      ctx.moveTo(50, -18);
      ctx.lineTo(50, 0);
      ctx.stroke();
      ctx.restore();

      // Pile of gleaming gold coins inside chest (ONLY visible when open!)
      if (open > 0.08) {
        ctx.save();
        ctx.globalAlpha = open;
        for (let i = 0; i < 16; i++) {
          const px = -22 + (i % 8) * 6.4 + (i > 7 ? 3 : 0);
          const py = -14 - Math.sin((i % 8) / 7 * PI) * 8 - (i > 7 ? 3 : 0);
          const shimmer = 0.72 + 0.28 * Math.sin(time * 3.8 + i * 1.3);
          ctx.fillStyle = `rgba(255, ${Math.round(212 + shimmer * 32)}, 112, ${shimmer.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(px, py, 4.6, 2.8, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      // Chest lower body (angled perspective silhouette like concept image)
      ctx.fillStyle = open > 0.05 ? '#091120' : '#050b18';
      ctx.strokeStyle = rgbStr(pal.reefRim, strokeAlpha);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-32, -16);
      ctx.lineTo(32, -16);
      ctx.lineTo(29, 16);
      ctx.lineTo(-29, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chest brass trim & keyhole clasp (unlit muted metal when closed; bright gold only when opened!)
      ctx.strokeStyle = rgbStr(pal.reefRim, bandAlpha);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-18, -16);
      ctx.lineTo(-17, 16);
      ctx.moveTo(18, -16);
      ctx.lineTo(17, 16);
      ctx.stroke();

      if (open > 0.08) {
        ctx.fillStyle = `rgba(${rim[0]},${rim[1]},${rim[2]},${clamp(open * 0.95, 0.2, 0.95).toFixed(2)})`;
      } else {
        ctx.fillStyle = rgbStr(pal.reefRim, 0.22);
      }
      ctx.fillRect(-4.5, -18, 9, 8);

      ctx.restore();
    }

    _drawSeashells(ctx, pal) {
      const w = this.w;
      const h = this.h;
      const rim = pal.fishRimBright;

      for (let i = 0; i < this.shells.length; i++) {
        const sh = this.shells[i];
        const x = sh.nx * w;
        const y = sh.ny * h;
        const r = sh.size;

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sh.flip, 1);

        // Pearly golden glow inside when opening
        if (sh.open > 0.08) {
          ctx.fillStyle = `rgba(${rim[0]},${rim[1]},${rim[2]},${(sh.open * 0.65).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, -r * 0.24, r * 0.24 * sh.open, 0, TAU);
          ctx.fill();
        }

        // Bottom valve
        ctx.fillStyle = rgbStr(pal.reefNear);
        ctx.strokeStyle = rgbStr(pal.reefRim, 0.44);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.72, r * 0.26, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();

        // Top hinged scalloped valve (tilts up when school passes overhead)
        ctx.save();
        ctx.translate(-r * 0.55, -r * 0.05);
        ctx.rotate(-0.12 - sh.open * 0.52);
        ctx.fillStyle = '#07101f';
        ctx.strokeStyle = rgbStr(pal.reefRim, 0.56);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 0.58, -r * 0.68, r * 1.15, -r * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.restore();
      }
    }

    _drawCrabs(ctx, time, pal) {
      const w = this.w;
      const h = this.h;

      for (let i = 0; i < this.crabs.length; i++) {
        const c = this.crabs[i];
        const x = c.nx * w;
        const y = c.ny * h;
        const s = c.size;
        const waveOsc = c.wave * Math.sin(time * 7.5 + i * 2) * 0.35;

        ctx.save();
        ctx.translate(x, y);

        // Tiny walking legs
        ctx.strokeStyle = rgbStr(pal.reefRim, 0.55);
        ctx.lineWidth = 1.5;
        for (let side = -1; side <= 1; side += 2) {
          for (let leg = 0; leg < 3; leg++) {
            const swing = Math.sin(c.walkPhase * 4 + leg * 1.5 + side) * 2.2 * (1 - c.wave * 0.7);
            ctx.beginPath();
            ctx.moveTo(side * s * 0.45, s * 0.05);
            ctx.lineTo(side * s * (0.85 + leg * 0.14), s * 0.36 + swing);
            ctx.stroke();
          }
        }

        // Raised waving claws!
        for (let side = -1; side <= 1; side += 2) {
          ctx.save();
          ctx.translate(side * s * 0.5, -s * 0.12);
          ctx.rotate(side * (0.28 + c.wave * 0.48 + waveOsc));
          ctx.strokeStyle = rgbStr(pal.reefRim, 0.72);
          ctx.fillStyle = '#081222';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(side * s * 0.35, -s * 0.55);
          ctx.stroke();
          // Pincer claw
          ctx.beginPath();
          ctx.arc(side * s * 0.38, -s * 0.68, s * 0.24, 0.3, TAU - 0.5);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Crab shell silhouette + subtle dorsal rim (independent reef creature, not treasure glow)
        ctx.fillStyle = '#071122';
        ctx.strokeStyle = rgbStr(pal.reefRim, 0.48);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.65, s * 0.42, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();

        // Subtle eye glints
        ctx.fillStyle = rgbStr(pal.reefRim, 0.68);
        ctx.beginPath();
        ctx.arc(-s * 0.22, -s * 0.38, 1.5, 0, TAU);
        ctx.arc(s * 0.22, -s * 0.38, 1.5, 0, TAU);
        ctx.fill();

        ctx.restore();
      }
    }

    drawVignette(ctx) {
      ctx.drawImage(Sprites.vignette, 0, 0, this.w, this.h);
    }
  }

  NS.OceanEnvironment = OceanEnvironment;
})(window);
