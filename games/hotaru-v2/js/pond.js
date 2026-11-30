(function (global) {
  'use strict';

  const Hotaru = (global.Hotaru = global.Hotaru || {});
  const M = Hotaru.Math;

  class PondAndMeadow {
    constructor() {
      this.w = 1;
      this.h = 1;
      this.meadowBackCanvas = null;
      this.shoreGrassCanvas = null;
      this.reeds = [];
      this.ripples = [];
      this.fish = [];
      this.splashes = [];
      this.pondBounds = { cx: 0, cy: 0, rx: 100, ry: 50, topY: 0 };
      this.onFishLeap = null;
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
      this.pondBounds = {
        cx: w * 0.49,
        cy: h * 0.925,
        rx: w * 0.28,
        ry: h * 0.11,
        topY: h * 0.83,
      };
      this._buildMeadowBack();
      this._buildShoreGrass();
      this._buildReeds();
      if (this.fish.length === 0) {
        this._initFish();
      } else {
        for (const f of this.fish) {
          f.cx = this.pondBounds.cx + (f.relX || 0) * this.pondBounds.rx;
          f.cy = this.pondBounds.cy + (f.relY || 0) * this.pondBounds.ry;
        }
      }
    }

    _tracePondPath(ctx) {
      const w = this.w;
      const h = this.h;
      ctx.beginPath();
      // Natural winding sumi-e pond with soft left & right mossy promontories (matching concept-hotaru-v2.webp)
      ctx.moveTo(w * 0.16, h * 1.03);
      ctx.bezierCurveTo(w * 0.21, h * 0.93, w * 0.28, h * 0.862, w * 0.37, h * 0.855);
      ctx.bezierCurveTo(w * 0.44, h * 0.848, w * 0.49, h * 0.845, w * 0.56, h * 0.862);
      ctx.bezierCurveTo(w * 0.59, h * 0.870, w * 0.54, h * 0.888, w * 0.485, h * 0.900);
      ctx.bezierCurveTo(w * 0.55, h * 0.908, w * 0.66, h * 0.922, w * 0.74, h * 0.972);
      ctx.bezierCurveTo(w * 0.78, h * 0.992, w * 0.79, h * 1.02, w * 0.79, h * 1.04);
      ctx.closePath();
    }

    isPointInPond(x, y) {
      const b = this.pondBounds;
      if (y < this.h * 0.83) return false;
      const dx = (x - b.cx) / (b.rx * 1.05);
      const dy = (y - b.cy) / (b.ry * 1.05);
      return dx * dx + dy * dy < 1.15;
    }

    _buildMeadowBack() {
      const w = this.w;
      const h = this.h;
      const c = M.createCanvas(w, h);
      const ctx = c.getContext('2d');
      const rand = M.createRNG(41217);
      const unit = Math.min(w * 0.60, h);

      // Soft, feathered misty ink-wash meadow (NO hard geometric ridge lines!)
      const meadowGrad = ctx.createLinearGradient(0, h * 0.71, 0, h);
      meadowGrad.addColorStop(0.00, 'rgba(64, 62, 56, 0.00)');
      meadowGrad.addColorStop(0.18, 'rgba(56, 55, 50, 0.34)');
      meadowGrad.addColorStop(0.42, 'rgba(34, 35, 34, 0.70)');
      meadowGrad.addColorStop(0.74, 'rgba(20, 21, 22, 0.90)');
      meadowGrad.addColorStop(1.00, 'rgba(13, 14, 15, 0.97)');
      ctx.fillStyle = meadowGrad;
      ctx.fillRect(0, h * 0.71, w, h * 0.29);

      // Painterly feathered ink-wash earth hummocks (tree knoll + left/right grassy banks)
      const drawWashBlob = (cx, cy, rx, ry, alpha) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
        g.addColorStop(0, `rgba(18, 19, 20, ${alpha})`);
        g.addColorStop(0.55, `rgba(26, 27, 27, ${alpha * 0.55})`);
        g.addColorStop(1, 'rgba(26, 27, 27, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      // Organic tree root mound
      drawWashBlob(w * 0.50, h * 0.765, w * 0.21, h * 0.055, 0.72);
      // Left & right soft bank shadows
      drawWashBlob(w * 0.14, h * 0.88, w * 0.24, h * 0.14, 0.85);
      drawWashBlob(w * 0.84, h * 0.87, w * 0.26, h * 0.16, 0.85);

      // Soft pale parchment mist ribbons along the frog banks so all 5 frog silhouettes read crisply!
      const drawBankMist = (cx, cy, rx, ry, alpha) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
        g.addColorStop(0, `rgba(222, 215, 196, ${alpha})`);
        g.addColorStop(0.6, `rgba(204, 198, 178, ${alpha * 0.42})`);
        g.addColorStop(1, 'rgba(204, 198, 178, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawBankMist(w * 0.25, h * 0.79, w * 0.18, h * 0.048, 0.38); // behind deer & left frogs
      drawBankMist(w * 0.40, h * 0.82, w * 0.14, h * 0.036, 0.36); // left bank frogs
      drawBankMist(w * 0.65, h * 0.83, w * 0.18, h * 0.045, 0.42); // right bank frogs

      // Lush hundreds of delicate sumi-e meadow grass blades (soft misty horizon -> crisp foreground!)
      ctx.lineCap = 'round';
      for (let i = 0; i < 950; i++) {
        const gx = rand() * w;
        const gy = h * (0.715 + rand() * 0.285);
        // Leave pond water clear
        if (gx > w * 0.24 && gx < w * 0.72 && gy > h * 0.86) continue;
        const depthT = M.clamp((gy - h * 0.715) / (h * 0.285), 0, 1);
        const bh = (6 + rand() * 26) * (0.42 + depthT * 0.95) * (unit / 680);
        const lean = (rand() - 0.5) * bh * 1.15 + (gx > w * 0.52 ? -bh * 0.15 : bh * 0.15);
        const shade = Math.round(M.lerp(66, 14, depthT));
        ctx.strokeStyle = `rgba(${shade}, ${shade + 1}, ${shade}, ${0.28 + depthT * 0.60})`;
        ctx.lineWidth = (0.55 + rand() * 1.05) * (0.65 + depthT * 0.6);
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + lean * 0.48, gy - bh * 0.60, gx + lean, gy - bh);
        ctx.stroke();
      }

      this.meadowBackCanvas = c;
    }

    _buildShoreGrass() {
      // Painterly overhanging ink grass tufts & mossy bank strokes drawn OVER the pond edge to feather it organically!
      const w = this.w;
      const h = this.h;
      const c = M.createCanvas(w, h);
      const ctx = c.getContext('2d');
      const rand = M.createRNG(59123);
      const unit = Math.min(w * 0.60, h);

      const bankSpots = [
        // Left shore curving down
        { x: 0.24, y: 0.94, spreadX: 0.07, spreadY: 0.05, count: 42 },
        { x: 0.34, y: 0.86, spreadX: 0.08, spreadY: 0.025, count: 46 },
        // Right promontory where frogs sit!
        { x: 0.56, y: 0.875, spreadX: 0.08, spreadY: 0.028, count: 50 },
        { x: 0.66, y: 0.92, spreadX: 0.09, spreadY: 0.038, count: 55 },
      ];

      ctx.lineCap = 'round';
      for (const bs of bankSpots) {
        for (let i = 0; i < bs.count; i++) {
          const gx = w * (bs.x + (rand() - 0.5) * bs.spreadX);
          const gy = h * (bs.y + (rand() - 0.5) * bs.spreadY);
          const bh = (8 + rand() * 22) * (unit / 680);
          const lean = (rand() - 0.5) * bh * 0.95;
          ctx.strokeStyle = `rgba(18, 19, 20, ${0.52 + rand() * 0.40})`;
          ctx.lineWidth = 0.8 + rand() * 1.1;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.quadraticCurveTo(gx + lean * 0.5, gy - bh * 0.6, gx + lean, gy - bh);
          ctx.stroke();
        }
      }

      this.shoreGrassCanvas = c;
    }

    _buildReeds() {
      const w = this.w;
      const h = this.h;
      const rand = M.createRNG(77419);
      const unit = Math.min(w * 0.60, h);
      this.reeds = [];

      // Sweeping dark ink foreground reeds & arching susuki framing the scroll (concept-hotaru-v2.webp)
      const clusters = [
        { xMin: -0.02, xMax: 0.17, yMin: 0.87, yMax: 1.04, count: 46, dir: 1.0, hScale: 1.05 },
        { xMin: 0.78, xMax: 1.02, yMin: 0.83, yMax: 1.04, count: 54, dir: -1.0, hScale: 1.32 },
        { xMin: 0.25, xMax: 0.37, yMin: 0.96, yMax: 1.04, count: 14, dir: 0.5, hScale: 0.58 },
        { xMin: 0.56, xMax: 0.72, yMin: 0.89, yMax: 0.97, count: 16, dir: -0.4, hScale: 0.45 },
      ];

      for (const cl of clusters) {
        for (let i = 0; i < cl.count; i++) {
          const x = w * (cl.xMin + rand() * (cl.xMax - cl.xMin));
          const y = h * (cl.yMin + rand() * (cl.yMax - cl.yMin));
          const height = (42 + rand() * 104) * cl.hScale * (unit / 700);
          const lean = cl.dir * (18 + rand() * 48) * (unit / 700) + (rand() - 0.5) * 26;
          this.reeds.push({
            x,
            y,
            height,
            lean,
            width: (0.95 + rand() * 1.9) * (unit / 720),
            phase: rand() * Math.PI * 2,
            freq: 0.65 + rand() * 0.85,
            hasPlume: rand() < 0.20 && height > 68 * (unit / 700),
            shade: 12 + Math.floor(rand() * 24),
            alpha: 0.65 + rand() * 0.32,
          });
        }
      }
    }

    _initFish() {
      const rand = M.createRNG(9051);
      this.fish = [];
      for (let i = 0; i < 5; i++) {
        const relX = (rand() - 0.5) * 0.85;
        const relY = (rand() - 0.3) * 0.75;
        this.fish.push({
          relX,
          relY,
          cx: this.pondBounds.cx + relX * this.pondBounds.rx,
          cy: this.pondBounds.cy + relY * this.pondBounds.ry,
          angle: rand() * Math.PI * 2,
          speed: 14 + rand() * 13,
          size: 10 + rand() * 6,
          tailPhase: rand() * Math.PI * 2,
          turnRate: (rand() - 0.5) * 0.45,
          state: 'swim',
          leapT: 0,
          leapDur: 0.88,
          leapStartX: 0,
          leapStartY: 0,
          leapEndX: 0,
          leapEndY: 0,
          leapHeight: 40,
          cooldown: 3 + rand() * 8,
        });
      }
    }

    addRipple(x, y, maxRadius, strength) {
      const ry = M.clamp(y, this.h * 0.855, this.h * 0.985);
      const rx = M.clamp(x, this.w * 0.24, this.w * 0.72);
      if (this.ripples.length > 28) this.ripples.shift();
      this.ripples.push({
        x: rx,
        y: ry,
        r: 4,
        maxR: maxRadius || (42 + Math.random() * 54),
        strength: strength || 0.75,
        age: 0,
        life: 2.4 + Math.random() * 1.4,
      });
    }

    triggerFishLeap(nearX, nearY, audio) {
      let best = null;
      let bestDist = Infinity;
      for (const f of this.fish) {
        if (f.state !== 'swim') continue;
        const d = nearX !== undefined
          ? Math.hypot(f.cx - nearX, f.cy - (nearY || this.pondBounds.cy))
          : Math.random() * 100;
        if (f.cooldown <= 0 && d < bestDist) {
          bestDist = d;
          best = f;
        }
      }
      if (!best) return false;

      best.state = 'leap';
      best.leapT = 0;
      best.leapDur = 0.82 + Math.random() * 0.25;
      best.leapStartX = M.clamp(best.cx, this.w * 0.30, this.w * 0.62);
      best.leapStartY = M.clamp(best.cy, this.h * 0.87, this.h * 0.96);
      const dir = Math.cos(best.angle) >= 0 ? 1 : -1;
      const jumpDist = (44 + Math.random() * 42) * (Math.min(this.w, this.h) / 760);
      best.leapEndX = M.clamp(best.leapStartX + dir * jumpDist, this.w * 0.28, this.w * 0.65);
      best.leapEndY = M.clamp(best.leapStartY + (Math.random() - 0.5) * 14, this.h * 0.87, this.h * 0.965);
      best.leapHeight = (36 + Math.random() * 26) * (Math.min(this.w, this.h) / 760);
      best.cooldown = 4.5 + Math.random() * 5.0;

      this.addRipple(best.leapStartX, best.leapStartY, 64, 0.88);
      this._spawnSplash(best.leapStartX, best.leapStartY, 6, 0.7);
      if (audio) audio.playFishSplash(0.65);
      if (this.onFishLeap) this.onFishLeap(best.leapStartX, best.leapStartY);
      return true;
    }

    _spawnSplash(x, y, count, power) {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * (0.2 + Math.random() * 0.6);
        const spd = (32 + Math.random() * 68) * power;
        this.splashes.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.2 + Math.random() * 1.8,
          life: 0.45 + Math.random() * 0.35,
          age: 0,
          isGreen: Math.random() < 0.35,
        });
      }
    }

    update(dt, time, state, audio) {
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.age += dt;
        const p = rp.age / rp.life;
        rp.r = M.lerp(4, rp.maxR, M.easeOutCubic(p));
        if (rp.age >= rp.life) this.ripples.splice(i, 1);
      }

      for (let i = this.splashes.length - 1; i >= 0; i--) {
        const sp = this.splashes[i];
        sp.age += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 175 * dt;
        if (sp.age >= sp.life) this.splashes.splice(i, 1);
      }

      const b = this.pondBounds;
      for (const f of this.fish) {
        f.tailPhase += dt * (f.state === 'leap' ? 18 : 6.5);
        if (f.cooldown > 0) f.cooldown -= dt;

        if (f.state === 'swim') {
          f.turnRate += (Math.sin(time * 0.5 + f.size) * 0.35 - f.turnRate) * dt;
          f.angle += f.turnRate * dt;
          f.cx += Math.cos(f.angle) * f.speed * dt;
          f.cy += Math.sin(f.angle) * f.speed * 0.38 * dt;

          const dx = (f.cx - b.cx) / (b.rx * 0.58);
          const dy = (f.cy - b.cy) / (b.ry * 0.54);
          if (dx * dx + dy * dy > 1) {
            const toCenter = Math.atan2(b.cy - f.cy, b.cx - f.cx);
            let diff = toCenter - f.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            f.angle += diff * dt * 2.2;
          }
          f.relX = (f.cx - b.cx) / b.rx;
          f.relY = (f.cy - b.cy) / b.ry;
        } else {
          f.leapT += dt / f.leapDur;
          if (f.leapT >= 1) {
            f.state = 'swim';
            f.cx = f.leapEndX;
            f.cy = f.leapEndY;
            this.addRipple(f.leapEndX, f.leapEndY, 82, 1.0);
            this._spawnSplash(f.leapEndX, f.leapEndY, 9, 1.0);
            if (audio) audio.playFishSplash(1.0);
          }
        }
      }

      if (!this._nextAutoLeap) this._nextAutoLeap = 7.5;
      this._nextAutoLeap -= dt;
      if (this._nextAutoLeap <= 0) {
        this._nextAutoLeap = 8.5 + Math.random() * 7.5;
        this.triggerFishLeap(undefined, undefined, audio);
      }
    }

    drawMeadowAndPond(ctx, time, state, fireflies, moonPos) {
      const w = this.w;
      const h = this.h;

      if (this.meadowBackCanvas) {
        ctx.drawImage(this.meadowBackCanvas, 0, 0);
      }

      // Clipped serene sumi-e pond (soft feathered reflections, NO hard cartoon border!)
      ctx.save();
      this._tracePondPath(ctx);
      ctx.clip();

      const stageBlend = state.moonStageSmooth;
      const mirrorBoost = state.pondMirrorBoost;

      const waterGrad = ctx.createLinearGradient(0, h * 0.84, 0, h);
      const topLum = Math.round(M.lerp(132, 192, stageBlend * 0.5));
      const midLum = Math.round(M.lerp(86, 146, stageBlend * 0.5));
      const botLum = Math.round(M.lerp(42, 90, stageBlend * 0.5));
      waterGrad.addColorStop(0, `rgb(${topLum}, ${topLum - 4}, ${topLum - 15})`);
      waterGrad.addColorStop(0.42, `rgb(${midLum}, ${midLum - 3}, ${midLum - 12})`);
      waterGrad.addColorStop(1, `rgb(${botLum}, ${botLum - 2}, ${botLum - 9})`);
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, h * 0.83, w, h * 0.19);

      // Subtle sumi-ink horizontal water shimmer bars & reflected bank shadows (concept-hotaru-v2.webp look)
      ctx.fillStyle = 'rgba(20, 22, 24, 0.24)';
      for (let i = 0; i < 14; i++) {
        const wy = h * (0.858 + i * 0.011);
        const shift = Math.sin(time * 0.7 + i * 1.1) * 12;
        const barW = w * (0.05 + (i % 4) * 0.025);
        const bx = w * (0.28 + ((i * 37) % 100) * 0.0038) + shift;
        ctx.fillRect(bx, wy, barW, 1.3);
      }

      // Reflected dark sumi tree mass in water
      const treeRef = ctx.createRadialGradient(w * 0.48, h * 0.91, w * 0.02, w * 0.48, h * 0.93, w * 0.22);
      treeRef.addColorStop(0, 'rgba(16, 18, 20, 0.44)');
      treeRef.addColorStop(0.55, 'rgba(22, 24, 24, 0.22)');
      treeRef.addColorStop(1, 'rgba(22, 24, 24, 0)');
      ctx.fillStyle = treeRef;
      ctx.fillRect(0, h * 0.83, w, h * 0.19);

      // Delicate moon reflection shimmer bars
      if (moonPos) {
        const mx = M.lerp(moonPos.x, w * 0.37, 0.55);
        const moonAlpha = 0.16 + stageBlend * 0.14;
        ctx.fillStyle = `rgba(255, 240, 182, ${moonAlpha})`;
        for (let i = 0; i < 9; i++) {
          const wy = h * (0.865 + i * 0.015);
          const ww = (24 - i * 1.2) * (1 + stageBlend * 0.35) + Math.sin(time * 1.7 + i * 1.3) * 7;
          const ox = Math.sin(time * 1.2 + i * 0.9) * 5;
          ctx.beginPath();
          ctx.ellipse(mx + ox, wy, Math.max(4, ww), 1.1 + i * 0.1, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Underwater swimming fish silhouettes
      for (const f of this.fish) {
        if (f.state !== 'swim') continue;
        this._drawUnderwaterFish(ctx, f);
      }

      // Shimmering firefly reflections (thin horizontal ripples; doubles at 50+!)
      this._drawFireflyReflections(ctx, time, state, fireflies, mirrorBoost);

      // Concentric water ripples
      for (const rp of this.ripples) {
        const p = rp.age / rp.life;
        const fade = (1 - p) * (1 - p) * rp.strength;
        const rx = rp.r;
        const ry = rp.r * 0.22;
        ctx.strokeStyle = `rgba(24, 26, 26, ${fade * 0.34})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 236, 168, ${fade * (0.40 * mirrorBoost)})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y + 0.7, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Soft feathered shore shadow inside pond (replaces hard dark outline!)
      ctx.strokeStyle = 'rgba(20, 21, 22, 0.26)';
      ctx.lineWidth = 10;
      this._tracePondPath(ctx);
      ctx.stroke();

      ctx.restore();

      // Overhanging shore grass feathers the pond edges naturally into the banks
      if (this.shoreGrassCanvas) {
        ctx.drawImage(this.shoreGrassCanvas, 0, 0);
      }

      // Leaping fish & glowing droplets ABOVE the water
      for (const f of this.fish) {
        if (f.state === 'leap') {
          this._drawLeapingFish(ctx, f);
        }
      }
      if (this.splashes.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sp of this.splashes) {
          const a = Math.max(0, 1 - sp.age / sp.life);
          ctx.fillStyle = sp.isGreen
            ? `rgba(196, 242, 118, ${a * 0.85})`
            : `rgba(255, 234, 162, ${a * 0.9})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r * a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawFireflyReflections(ctx, time, state, fireflies, mirrorBoost) {
      if (!fireflies) return;
      const w = this.w;
      const h = this.h;
      const waterLine = h * 0.845;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Reflected golden tree-of-light sheen on water (grows dramatically at 50+ Deer milestone!)
      const glowStrength = M.clamp((state.fireflyCount / 46) * 0.30 * mirrorBoost, 0.03, 0.68);
      const pg = ctx.createRadialGradient(w * 0.47, h * 0.91, w * 0.01, w * 0.47, h * 0.92, w * 0.24);
      pg.addColorStop(0, `rgba(255, 234, 150, ${glowStrength})`);
      pg.addColorStop(0.45, `rgba(224, 226, 122, ${glowStrength * 0.44})`);
      pg.addColorStop(1, 'rgba(180, 210, 100, 0)');
      ctx.fillStyle = pg;
      ctx.fillRect(0, h * 0.83, w, h * 0.19);

      // Thin horizontal rippled reflections of individual fireflies
      const list = fireflies.flies;
      const count = list.length;
      const stride = count > 90 ? 2 : 1;
      for (let i = 0; i < count; i += stride) {
        const f = list[i];
        if (!f.screenVisible) continue;
        const dy = Math.max(0, waterLine - f.sxY);
        const refY = waterLine + dy * 0.24 + 6;
        if (refY > h + 6) continue;

        const wave = Math.sin(time * 2.5 + refY * 0.16 + f.phase) * (3.5 + dy * 0.015);
        const refX = M.lerp(f.sxX, w * 0.46, 0.16) + wave;
        const alpha = M.clamp(f.glowAlpha * 0.34 * mirrorBoost, 0, 0.88);
        if (alpha < 0.03) continue;

        const rx = (5.0 + f.size * 1.9) * (0.85 + mirrorBoost * 0.22);
        const ry = 0.85 + f.size * 0.16;
        ctx.fillStyle = f.isGreen
          ? `rgba(194, 242, 112, ${alpha})`
          : `rgba(255, 228, 134, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(refX, refY, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Double reflection shimmer at 50+ (Deer milestone!)
        if (mirrorBoost > 1.25) {
          const extraA = (mirrorBoost - 1.0) * alpha * 0.52;
          ctx.fillStyle = f.isGreen
            ? `rgba(222, 255, 160, ${extraA})`
            : `rgba(255, 245, 196, ${extraA})`;
          ctx.beginPath();
          ctx.ellipse(refX - wave * 0.7, refY + 3.6, rx * 1.3, ry * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    _drawUnderwaterFish(ctx, f) {
      ctx.save();
      ctx.translate(f.cx, f.cy);
      ctx.rotate(f.angle);
      const s = f.size;
      const wag = Math.sin(f.tailPhase) * 0.26;
      ctx.fillStyle = 'rgba(18, 20, 22, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.72, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, 0);
      ctx.lineTo(-s * 1.15, -s * 0.26 + wag * s);
      ctx.lineTo(-s * 1.15, s * 0.26 + wag * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawLeapingFish(ctx, f) {
      const t = M.clamp(f.leapT, 0, 1);
      const x = M.lerp(f.leapStartX, f.leapEndX, t);
      const arc = 4 * t * (1 - t);
      const y = M.lerp(f.leapStartY, f.leapEndY, t) - arc * f.leapHeight;

      const dx = f.leapEndX - f.leapStartX;
      const dy = (f.leapEndY - f.leapStartY) - (4 - 8 * t) * f.leapHeight;
      const ang = Math.atan2(dy, dx);
      const s = f.size * 1.18;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);

      ctx.fillStyle = 'rgba(18, 20, 22, 0.92)';
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.78, s * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();

      const wag = Math.sin(f.tailPhase) * 0.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, 0);
      ctx.lineTo(-s * 1.25, -s * 0.34 + wag * s);
      ctx.lineTo(-s * 0.95, wag * s * 0.5);
      ctx.lineTo(-s * 1.25, s * 0.34 + wag * s);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 232, 148, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(s * 0.08, -s * 0.06, s * 0.42, -Math.PI * 0.75, -Math.PI * 0.15);
      ctx.stroke();
      ctx.restore();
    }

    drawForegroundReeds(ctx, time, state) {
      const windForce = state.windX * 34;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.reeds.length; i++) {
        const r = this.reeds[i];
        const sway = Math.sin(time * r.freq + r.phase) * 7 + windForce * (0.45 + (r.height / 140) * 0.75);
        const tipX = r.x + r.lean + sway;
        const tipY = r.y - r.height + Math.abs(sway) * 0.16;
        const ctrlX = r.x + (r.lean + sway) * 0.45;
        const ctrlY = r.y - r.height * 0.62;

        ctx.strokeStyle = `rgba(${r.shade}, ${r.shade + 1}, ${r.shade}, ${r.alpha})`;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        ctx.stroke();

        if (r.hasPlume) {
          const ang = Math.atan2(tipY - ctrlY, tipX - ctrlX);
          ctx.save();
          ctx.translate(tipX, tipY);
          ctx.rotate(ang);
          ctx.strokeStyle = `rgba(${r.shade + 12}, ${r.shade + 12}, ${r.shade + 10}, ${r.alpha * 0.72})`;
          ctx.lineWidth = 0.85;
          for (let p = -3; p <= 3; p++) {
            const px = -p * 3.2;
            ctx.beginPath();
            ctx.moveTo(px, 0);
            ctx.lineTo(px - 6, p * 2.2 - 3.5);
            ctx.moveTo(px, 0);
            ctx.lineTo(px - 6, p * 2.2 + 3.5);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  Hotaru.PondAndMeadow = PondAndMeadow;
})(window);
