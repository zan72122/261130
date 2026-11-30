(function () {
  'use strict';
  const AWA = (window.AWA = window.AWA || {});

  class SentoGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d', { alpha: false });

      this.audio = new AWA.SentoAudio();
      AWA.audio = this.audio;

      this.room = new AWA.SentoRoom();
      this.foam = new AWA.FoamSystem();
      this.cast = new AWA.SentoCast();

      // Viewport transform (fits 1600x900 diorama with seamless mosaic bleed on 4:3 iPad or wide screens)
      this.view = { dpr: 1, w: 1600, h: 900, scale: 1, ox: 0, oy: 0 };
      this.marginTileCanvas = this._buildMarginMosaicTile();

      // 4-Axis Branching Engine state
      this.totalCount = 0; // Axis 4: total bubble/action count
      this.stageFloat = 0; // Smoothly lerped visual stage (0..5)
      this.tempo = 0.25; // Axis 3: smoothed play tempo (0 = slow/dreamy, 1 = lively/fast)
      this.actionRate = 0; // Instantaneous action rate accumulator
      this.idleSeconds = 0;
      this.time = 0;

      // Milestones fired tracker (loose, guaranteed count thresholds)
      this.milestones = {
        turtle5: false,
        penguin10: false,
        overflow20: false,
        sauna35: false,
        wave50: false,
        milk58: false,
        climax65: false,
      };
      this.nextEncoreSurf = 80;

      // Pointer & gesture recognition state (drag shower, back-and-forth scrub, tap faucet)
      this.pointer = {
        down: false,
        id: null,
        startX: 0,
        startY: 0,
        x: 800,
        y: 450,
        lastX: 800,
        lastY: 450,
        lastVx: 0,
        lastVy: 0,
        dragDist: 0,
        sprayAccum: 0,
        scrubScore: 0,
        scrubCooldown: 0,
        moved: false,
      };

      // Celebration golden dust sparkles for milestones & climax
      this.sparkles = [];

      this._bindEvents();
      this._resize();
      this._lastFrame = performance.now();
      requestAnimationFrame((ts) => this._loop(ts));
    }

    // Seamless dark ceramic mosaic tile swatch used outside 16:9 edges (e.g., top/bottom on 4:3 iPad)
    _buildMarginMosaicTile() {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const ctx = c.getContext('2d');
      const rng = AWA.createRNG(8812);
      const cols = ['#5a2916', '#7a371d', '#472114', '#2c4c52', '#8c552b', '#3a1d11'];
      AWA.drawMosaicRect(ctx, 0, 0, 96, 96, 16, 16, (cx, cy, nc, nr, rFn) => {
        return cols[Math.floor(rFn() * cols.length)];
      }, rng, { gap: 1.8 });
      return c;
    }

    _resize() {
      // Cap DPR at 2 for locked 60fps on iPad Pro Retina Safari
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = window.innerWidth || 1024;
      const cssH = window.innerHeight || 768;

      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);

      const scale = Math.min(cssW / AWA.VW, cssH / AWA.VH);
      const ox = (cssW - AWA.VW * scale) * 0.5;
      const oy = (cssH - AWA.VH * scale) * 0.5;

      this.view = { dpr, w: cssW, h: cssH, scale, ox, oy };
    }

    _toVirtual(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: AWA.clamp((sx - this.view.ox) / this.view.scale, 0, AWA.VW),
        y: AWA.clamp((sy - this.view.oy) / this.view.scale, 0, AWA.VH),
      };
    }

    _bindEvents() {
      window.addEventListener('resize', () => this._resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this._resize(), 120));

      const prevent = (e) => e.preventDefault();
      this.canvas.addEventListener('touchstart', prevent, { passive: false });
      this.canvas.addEventListener('touchmove', prevent, { passive: false });
      this.canvas.addEventListener('contextmenu', prevent);

      this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
      window.addEventListener('pointermove', (e) => this._onPointerMove(e));
      window.addEventListener('pointerup', (e) => this._onPointerUp(e));
      window.addEventListener('pointercancel', (e) => this._onPointerUp(e));
    }

    _onPointerDown(e) {
      this.audio.unlock();
      this.idleSeconds = 0;

      const pt = this._toVirtual(e.clientX, e.clientY);
      const p = this.pointer;
      p.down = true;
      p.id = e.pointerId;
      p.startX = pt.x;
      p.startY = pt.y;
      p.x = pt.x;
      p.y = pt.y;
      p.lastX = pt.x;
      p.lastY = pt.y;
      p.lastVx = 0;
      p.lastVy = 0;
      p.dragDist = 0;
      p.sprayAccum = 0;
      p.scrubScore = 0;
      p.moved = false;

      // 1. Check floating soap bubble tap (delightful immediate pop!)
      for (let i = this.foam.floatingBubbles.length - 1; i >= 0; i--) {
        const b = this.foam.floatingBubbles[i];
        if (Math.hypot(pt.x - b.x, pt.y - b.y) < b.r + 24) {
          this.foam.popFloatingBubble(i);
          this._spawnSparkles(b.x, b.y, 5);
          break;
        }
      }

      // 2. Check Faucet tap immediately (Input 3: juicy big foam lump + happy bathers!)
      const F = AWA.FAUCET;
      if (Math.hypot(pt.x - F.x, pt.y - F.y) <= F.hitR) {
        this._triggerFaucetTap();
        return;
      }

      // 3. Check Hanging Lantern tap (sways & glows warmer!)
      const L = AWA.LANTERN;
      if (Math.hypot(pt.x - L.x, pt.y - (L.y + 18)) < 68) {
        this.room.triggerLantern(pt.x < L.x ? 1 : -1);
        this.audio.playMilestone(false);
        this._spawnSparkles(L.x, L.y + 18, 7);
        return;
      }

      // 4. Check Milk Bottle shelf tap (bottles bounce & clink!)
      const S = AWA.SHELF;
      if (this.room.milkCount > 0 && pt.x > S.x - 28 && pt.x < S.x + 225 && pt.y > S.y - 115 && pt.y < S.y + 25) {
        for (let i = 0; i < this.room.milkCount; i++) {
          this.room.milkBounce[i] = 1.0;
        }
        this.audio.playMilkClink();
        this._spawnSparkles(pt.x, pt.y, 6);
        return;
      }

      // 5. Check direct Character tap (joyful voice & animation!)
      if (this.cast.tryTapCharacter(pt.x, pt.y, this.foam)) {
        this._spawnSparkles(pt.x, pt.y - 24, 6);
        this._registerProgress(1, pt.x, pt.y, 0.25);
        return;
      }

      // 6. Start showering immediately at touch point!
      this.foam.shower.active = true;
      this.foam.shower.x = pt.x;
      this.foam.shower.y = pt.y;
      this.foam.shower.headX = pt.x - 42;
      this.foam.shower.headY = Math.min(pt.y - 95, 520);
      this.audio.setShower(true, 0.2);

      // Even a gentle single tap in the bath spawns a lovely plump bubble dome!
      this.foam.addFoamAt(pt.x, pt.y, 16, 0.2, {});
      this.foam.spawnShowerDroplets(pt.x, pt.y, 0, 0, 8);
      this.audio.playBubbleGrow(this.totalCount, 0.2);
      this._registerProgress(1, pt.x, pt.y, 0.2);
    }

    _onPointerMove(e) {
      const p = this.pointer;
      if (!p.down || (p.id !== null && e.pointerId !== p.id)) return;
      this.idleSeconds = 0;

      const pt = this._toVirtual(e.clientX, e.clientY);
      const dx = pt.x - p.lastX;
      const dy = pt.y - p.lastY;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.5) return;

      p.moved = true;
      p.x = pt.x;
      p.y = pt.y;
      p.dragDist += dist;
      p.sprayAccum += dist;

      // Compute velocity & detect back-and-forth scrubbing (Input 2!)
      const dot = dx * p.lastVx + dy * p.lastVy;
      const speed = AWA.clamp(dist / 36, 0, 1);

      if (dot < -18 && dist > 6) {
        // Direction reversal detected -> Scrubbing boost!
        p.scrubScore = Math.min(1.0, p.scrubScore + 0.42);
      } else {
        p.scrubScore = Math.max(0, p.scrubScore - 0.03);
      }

      p.lastVx = AWA.lerp(p.lastVx, dx, 0.65);
      p.lastVy = AWA.lerp(p.lastVy, dy, 0.65);
      p.lastX = pt.x;
      p.lastY = pt.y;

      // Update active shower head & water spray
      this.foam.shower.active = true;
      this.foam.shower.x = pt.x;
      this.foam.shower.y = pt.y;
      this.foam.shower.vx = dx * 28;
      this.foam.shower.vy = dy * 28;
      this.audio.setShower(true, speed);

      this.foam.spawnShowerDroplets(pt.x, pt.y, dx * 24, dy * 24, 3);
      this.cast.onShowerNear(pt.x, pt.y);

      // Axis 2: fast / scrubbing motion -> high grain (fine dense whipped foam); slow drag -> big glossy domes!
      const grain = AWA.clamp(speed * 0.65 + p.scrubScore * 0.7, 0.08, 0.98);

      // Every ~88 virtual px of dragging grows a new visible foam puff & increments progress!
      const threshold = p.scrubScore > 0.35 ? 58 : 88;
      if (p.sprayAccum >= threshold) {
        p.sprayAccum = 0;
        const amount = p.scrubScore > 0.35 ? 21 : 15;
        this.foam.addFoamAt(pt.x, pt.y, amount, grain, {});

        if (p.scrubScore > 0.38) {
          this.audio.playScrub(this.totalCount);
          this._spawnSparkles(pt.x, pt.y - 12, 3);
        } else {
          this.audio.playBubbleGrow(this.totalCount, grain);
        }
        this._registerProgress(1, pt.x, pt.y, grain);
      }
    }

    _onPointerUp(e) {
      const p = this.pointer;
      if (!p.down || (p.id !== null && e.pointerId !== p.id)) return;
      p.down = false;
      p.id = null;
      this.foam.shower.active = false;
      this.audio.setShower(false, 0);
    }

    // Input 3: Faucet Tap -> Huge bouncy foam lump + joyful ensemble reaction!
    _triggerFaucetTap() {
      const F = AWA.FAUCET;
      this.room.triggerFaucet();
      this.audio.playFaucetTap(this.totalCount);

      // Spawn a giant buoyant hero foam lump landing in the tub with splash droplets!
      const landX = F.spoutX + 42 + (Math.random() - 0.5) * 90;
      const landY = AWA.TUB.waterY - 24;
      this.foam.addFoamAt(landX, landY, 26, 0.12, { isFaucet: true });
      this.foam.spawnShowerDroplets(F.spoutX, F.spoutY + 20, 45, 90, 14);
      this.foam.spawnFloatingBubble(landX, landY - 38, 22 + Math.random() * 10);
      this._spawnSparkles(F.spoutX + 18, F.spoutY + 26, 8);

      // All bathers visibly delight!
      this.cast.onFaucetSplash();
      this._registerProgress(1, landX, landY, 0.12);
    }

    _registerProgress(delta, x, y, grain) {
      this.totalCount += delta;
      this.actionRate = Math.min(3.5, this.actionRate + 0.55);
      this._checkMilestones();
    }

    // Guaranteed loose milestone triggers (Lesson 2: never gated on brittle combos!)
    _checkMilestones() {
      const n = this.totalCount;

      if (!this.milestones.turtle5 && n >= 5) {
        this.milestones.turtle5 = true;
        this.cast.arriveTurtle();
        this._spawnSparkles(1260, 520, 10);
      }

      if (!this.milestones.penguin10 && n >= 10) {
        this.milestones.penguin10 = true;
        this.cast.arrivePenguin();
        this.room.deliverMilkBottle(1);
        this.audio.playMilestone(false);
        this._spawnSparkles(290, 620, 14);
      }

      if (!this.milestones.overflow20 && n >= 20) {
        this.milestones.overflow20 = true;
        this.foam.enableOverflow();
        this.room.deliverMilkBottle(2);
        this.audio.playMilestone(false);
        this._spawnSparkles(880, 680, 16);
      }

      if (!this.milestones.sauna35 && n >= 35) {
        this.milestones.sauna35 = true;
        this.room.triggerSaunaOpen();
        this.cast.arriveCat();
        this.room.deliverMilkBottle(3);
        this.audio.playSaunaOpen();
        this._spawnSparkles(1130, 380, 18);
      }

      if (!this.milestones.wave50 && n >= 50) {
        this.milestones.wave50 = true;
        this.foam.triggerGreatWave();
        this.cast.startCrossRoomSurf();
        this.room.deliverMilkBottle(4);
        this.audio.playWaveSurf();
        this._spawnSparkles(310, 540, 22);
      }

      if (!this.milestones.milk58 && n >= 58) {
        this.milestones.milk58 = true;
        this.room.deliverMilkBottle(5);
      }

      if (!this.milestones.climax65 && n >= 65) {
        this.milestones.climax65 = true;
        this.room.deliverMilkBottle(AWA.SHELF.maxBottles);
        this.foam.triggerClimaxCrown();
        this.cast.triggerClimaxGather();
        this.audio.playMilestone(true);
        // Festive burst of iridescent bubbles & warm golden sparkles!
        for (let i = 0; i < 12; i++) {
          this.foam.spawnFloatingBubble(340 + i * 86, 520 - (i % 3) * 45, 14 + Math.random() * 14);
        }
        this._spawnSparkles(880, 440, 32);
      }

      // Endless fun after 65: periodic encore Penguin wave surfs!
      if (n >= this.nextEncoreSurf) {
        this.nextEncoreSurf += 16;
        this.foam.triggerGreatWave();
        this.cast.startCrossRoomSurf();
        this.audio.playWaveSurf();
      }
    }

    _getTargetStage() {
      const n = this.totalCount;
      if (n < 10) return (n / 10) * 0.45;
      if (n < 20) return 1.0 + ((n - 10) / 10) * 0.45;
      if (n < 35) return 2.0 + ((n - 20) / 15) * 0.45;
      if (n < 50) return 3.0 + ((n - 35) / 15) * 0.45;
      if (n < 65) return 4.0 + ((n - 50) / 15) * 0.45;
      return 5.0;
    }

    _spawnSparkles(x, y, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 35 + Math.random() * 115;
        this.sparkles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          r: 3 + Math.random() * 4.5,
          life: 0.7 + Math.random() * 0.6,
          maxLife: 1.3,
        });
      }
    }

    _update(dt) {
      this.time += dt;
      this.idleSeconds += dt;

      // Axis 3: Smooth play tempo EMA (slowly relaxes when child plays gently or watches calmly!)
      this.actionRate = Math.max(0, this.actionRate - dt * 0.85);
      const targetTempo = AWA.clamp(this.actionRate / 2.2, 0.05, 1.0);
      this.tempo += (targetTempo - this.tempo) * Math.min(1, dt * 1.4);

      // Axis 4: Smoothly transition between unmistakable world stages (0..5)
      const targetStage = this._getTargetStage();
      this.stageFloat += (targetStage - this.stageFloat) * Math.min(1, dt * 1.6);

      // Climax warm glow ramp
      if (this.milestones.climax65) {
        this.foam.climaxGlow = Math.min(1, this.foam.climaxGlow + dt * 0.6);
      }

      const lighting = AWA.getStageLighting(this.stageFloat);
      // Axis 3: Slow relaxed tempo -> lush billowing steam! Fast tempo -> brisk lighter steam!
      const steamIntensity = 0.55 + (1 - this.tempo) * 0.75 + (this.stageFloat / 5) * 0.45;

      // Update subsystems
      this.room.update(dt, this.time, lighting);
      this.foam.update(dt, this.time, this.totalCount, this.cast.capy);
      this.cast.update(dt, this.time, this.foam, this.tempo, this.totalCount);

      // Update sparkles
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const s = this.sparkles[i];
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 60 * dt;
        if (s.life <= 0) this.sparkles.splice(i, 1);
      }

      // Gentle ambient golden motes floating in climax stage
      if (this.milestones.climax65 && Math.random() < dt * 3.5) {
        this.sparkles.push({
          x: 120 + Math.random() * 1360,
          y: 120 + Math.random() * 620,
          vx: (Math.random() - 0.5) * 14,
          vy: -14 - Math.random() * 18,
          r: 2.2 + Math.random() * 3,
          life: 1.2 + Math.random() * 1.0,
          maxLife: 2.2,
        });
      }

      this._lighting = lighting;
      this._steamIntensity = steamIntensity;
    }

    _draw() {
      const ctx = this.ctx;
      const V = this.view;
      const lighting = this._lighting || AWA.getStageLighting(this.stageFloat);

      ctx.save();
      ctx.scale(V.dpr, V.dpr);

      // Fill any letterbox edges on non-16:9 screens (e.g., 4:3 iPad) with seamless mosaic tilework!
      if (V.ox > 0.5 || V.oy > 0.5) {
        const pat = ctx.createPattern(this.marginTileCanvas, 'repeat');
        ctx.fillStyle = pat || '#241610';
        ctx.fillRect(0, 0, V.w, V.h);
      } else {
        ctx.fillStyle = '#241610';
        ctx.fillRect(0, 0, V.w, V.h);
      }

      // Enter 1600x900 virtual diorama coordinate space
      ctx.translate(V.ox, V.oy);
      ctx.scale(V.scale, V.scale);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, AWA.VW, AWA.VH);
      ctx.clip();

      // 1. Background room, Mt. Fuji mosaic mural, window sky, lantern, sauna, Banda-san, milk shelf, back tub
      this.room.drawBackLayer(ctx, this.time, lighting, this._steamIntensity);

      // 2. Back foam mounds inside the tub (Axis 1 geography behind Capybara!)
      this.foam.drawTubBackFoam(ctx, this.time);

      // 3. Characters nestled inside the tub (Capybara, Cat, sliding Penguin)
      this.cast.drawTubCharacters(ctx, this.time);

      // 4. Front foam inside the tub (in front of Capybara's chin, nestled inside wooden rim!)
      this.foam.drawTubFrontFoam(ctx, this.time, this.cast.capy);

      // 5. Curved wooden & mosaic front bathtub wall
      this.room.drawTubFront(ctx);

      // 6. Wet drip traces, rim cascade foam, floor overflow mounds, & Iconic Hokusai Curling Wave!
      this.foam.drawForegroundFoamAndWave(ctx, this.time, lighting);

      // 6.5. Retro Sento Faucet kept in front of foam so it stays 100% visible & clickable
      this.room.drawFaucetLayer(ctx, this.time, lighting);

      // 7. Foreground characters (Grandma Turtle gripping right rim, Penguin surfing on left wave / room!)
      this.cast.drawForegroundCharacters(ctx, this.time);

      // 8. Floating iridescent bubbles, pop sparks, shower head & sparkling spray
      this.foam.drawAirEffects(ctx, this.time);

      // 9. Cutaway mosaic outer border framing the entire diorama
      this.room.drawOuterFrame(ctx);

      // 10. Dramatic Stage Lighting & Warm Lantern Atmosphere Pass (Lesson 3: unmistakable stage shifts!)
      this._drawAtmosphereLighting(ctx, lighting);

      // 11. Celebration sparkles
      this._drawSparkles(ctx);

      ctx.restore();
      ctx.restore();
    }

    _drawAtmosphereLighting(ctx, lighting) {
      const L = AWA.LANTERN;

      // Subtle cool-to-warm room ambient color grading shift across stages 0 -> 5
      ctx.save();
      if (lighting.warmth < 0.25) {
        // Crisp late afternoon cool ceramic sheen
        ctx.fillStyle = `rgba(188, 228, 236, ${((0.25 - lighting.warmth) * 0.26).toFixed(3)})`;
        ctx.fillRect(0, 0, AWA.VW, AWA.VH);
      } else {
        // Deep cozy golden-amber evening sento bulb warmth!
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = `rgba(255, 168, 72, ${(lighting.warmth * 0.42).toFixed(3)})`;
        ctx.fillRect(0, 0, AWA.VW, AWA.VH);
        ctx.globalCompositeOperation = 'source-over';
      }

      // Volumetric warm glow cast across the bathroom from the upper-left hanging lantern!
      if (lighting.lanternPower > 0.15) {
        const flicker = 0.95 + 0.05 * Math.sin(this.time * 5.2);
        const lp = lighting.lanternPower * flicker;
        const grad = ctx.createRadialGradient(L.x + 20, L.y + 40, 20, L.x + 120, L.y + 160, 1180);
        grad.addColorStop(0, `rgba(255, 214, 118, ${(0.24 * lp).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(255, 166, 74, ${(0.11 * lp).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(20, 14, 24, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, AWA.VW, AWA.VH);
      }

      // Cozy cinematic diorama edge vignette (deepens gently toward starry evening)
      const vig = ctx.createRadialGradient(AWA.VW * 0.5, AWA.VH * 0.52, 420, AWA.VW * 0.5, AWA.VH * 0.5, 980);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, `rgba(24, 12, 8, ${lighting.vignetteAlpha.toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, AWA.VW, AWA.VH);

      ctx.restore();
    }

    _drawSparkles(ctx) {
      if (this.sparkles.length === 0) return;
      ctx.save();
      for (const s of this.sparkles) {
        const a = AWA.clamp(s.life / 0.6, 0, 1);
        ctx.fillStyle = `rgba(255, 246, 198, ${a.toFixed(3)})`;
        ctx.save();
        ctx.translate(s.x, s.y);
        // Cute 4-point star sparkle
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          ctx.lineTo(Math.cos(ang) * s.r * 1.6, Math.sin(ang) * s.r * 1.6);
          const ang2 = ang + Math.PI / 4;
          ctx.lineTo(Math.cos(ang2) * s.r * 0.45, Math.sin(ang2) * s.r * 0.45);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrame) / 1000));
      this._lastFrame = now;

      this._update(dt);
      this._draw();

      requestAnimationFrame((ts) => this._loop(ts));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.AWA.game = new SentoGame();
  });
})();
