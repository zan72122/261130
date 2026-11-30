(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  class MufflerGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d', { alpha: false });

      this.viewW = window.innerWidth;
      this.viewH = window.innerHeight;
      this.dpr = 1;

      // Core subsystems
      M.Textures.init();
      this.sound = new M.SoundEngine();
      this.scarf = new M.ScarfRiver();
      this.giraffe = new M.FeltGiraffe();
      this.animals = new M.AnimalEnsemble();
      this.world = new M.FeltWorld();

      // Player craft state
      this.activeColorIdx = 3; // Mustard ready next after initial Red-Cream-Teal starter wraps!
      this.activePattern = M.PATTERNS.STRIPES;

      // Camera state (starts close & cozy on giraffe neck, pans right along scarf river!)
      this.camX = 0;
      this.camY = 0;
      this.camZoom = 1.18;
      this.targetCamX = 0;
      this.targetCamY = 0;
      this.targetCamZoom = 1.18;
      this.peekGiraffeTimer = 0;

      // Timing
      this.time = 0;
      this.lastFrameTs = performance.now();

      // Seed 3 realistic starter wraps (Red -> Cream -> Teal, matching concept-muffler-v2.webp!)
      this._initStarterScarf();

      // Input controller
      this.input = new M.InputController(this.canvas, {
        onFirstGesture: () => this.sound.unlock(),
        onImmediateTapCheck: (sx, sy) => this._handleHudOrBasketTap(sx, sy),
        onDragProgress: (sx, sy, speedNorm) => this._handleDragProgress(sx, sy, speedNorm),
        onCircleWrap: (speedNorm, radiusNorm, sx, sy) =>
          this._handleCircleWrap(speedNorm, radiusNorm, sx, sy),
        onWorldTap: (sx, sy) => this._handleWorldTap(sx, sy),
        onHoldTick: (prog) => this.sound.playHoldTick(prog),
        onLongPress: (sx, sy) => this._handleLongPress(sx, sy),
      });

      this._resize();
      window.addEventListener('resize', () => this._resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this._resize(), 120));

      // Expose non-visual inspection/testing hook for verification
      global.__mufflerDebug = {
        getState: () => ({
          wraps: this.scarf.wraps.length,
          stage: M.getStageIndex(this.scarf.wraps.length),
          activeColorIdx: this.activeColorIdx,
          activePattern: this.activePattern,
          birds: this.animals.birds.length,
          mouseActive: this.animals.mouse.active,
          catActive: this.animals.cat.active,
          rabbitActive: this.animals.rabbit.active,
          foxActive: this.animals.fox.active,
          bridgeBuilt: this.animals.ducks.bridgeBuilt,
          climax: this.animals.climaxTriggered,
          camX: Math.round(this.camX),
          camZoom: Number(this.camZoom.toFixed(2)),
        }),
        addWraps: (n, speedNorm, radiusNorm) => {
          for (let i = 0; i < n; i++) {
            this.activeColorIdx = (this.activeColorIdx + 1) % M.YARN_COLORS.length;
            this._addWrapInternal(speedNorm ?? 0.5, radiusNorm ?? 0.5, true);
          }
          this._updateCameraTarget();
          this.camX = this.targetCamX;
          this.camY = this.targetCamY;
          this.camZoom = this.targetCamZoom;
        },
        setPattern: (p) => {
          this.activePattern = p % 3;
        },
      };

      requestAnimationFrame((ts) => this._loop(ts));
    }

    _initStarterScarf() {
      this.scarf.addWrap(0, M.PATTERNS.STRIPES, 0.5, 0.5, true); // Crimson
      this.scarf.addWrap(1, M.PATTERNS.STRIPES, 0.5, 0.5, true); // Cream
      this.scarf.addWrap(2, M.PATTERNS.STRIPES, 0.5, 0.5, true); // Teal
      this._updateCameraTarget();
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
      this.camZoom = this.targetCamZoom;
    }

    _resize() {
      this.viewW = Math.max(320, window.innerWidth);
      this.viewH = Math.max(240, window.innerHeight);
      // Cap DPR at 2 for crisp iPad Pro 2020 Retina visuals while keeping solid 60fps
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.round(this.viewW * this.dpr);
      this.canvas.height = Math.round(this.viewH * this.dpr);
      this.canvas.style.width = `${this.viewW}px`;
      this.canvas.style.height = `${this.viewH}px`;
      this._updateCameraTarget();
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
      this.camZoom = this.targetCamZoom;
    }

    // World-to-screen and screen-to-world transforms
    _getScale() {
      const baseScale = this.viewH / M.WORLD.height;
      return baseScale * this.camZoom;
    }

    screenToWorld(sx, sy) {
      const s = this._getScale();
      return {
        x: sx / s + this.camX,
        y: sy / s + this.camY,
      };
    }

    worldToScreen(wx, wy) {
      const s = this._getScale();
      return {
        x: (wx - this.camX) * s,
        y: (wy - this.camY) * s,
      };
    }

    // Camera choreography: ALWAYS keeps Giraffe (neck area) inside the viewport!
    // As the scarf grows, gently zooms out to frame "Giraffe + extended scarf" together;
    // once the zoom-out limit is reached, holds Giraffe comfortably on the left side.
    _updateCameraTarget() {
      const wraps = this.scarf.wraps.length;
      const neck = this.giraffe.getNeckCenter();
      const maxScarfX = this.scarf.getTargetMaxX();

      const baseVisibleW = (this.viewW / this.viewH) * M.WORLD.height;
      const worldFitZoom = baseVisibleW / M.WORLD.width;
      const maxZoom = 1.16;
      const minZoom = Math.max(0.58, Math.min(maxZoom, worldFitZoom));

      const leftBound = 105;
      let rightBound = Math.max(1015, maxScarfX + 200);
      if (wraps >= 48) {
        const climaxT = M.clamp((wraps - 48) / 7, 0, 1);
        rightBound = Math.max(
          rightBound,
          M.lerp(maxScarfX + 200, M.WORLD.heartCenterX + 400, climaxT)
        );
      }
      rightBound = Math.min(M.WORLD.width, rightBound);

      let desiredZoom;
      if (this.peekGiraffeTimer > 0) {
        desiredZoom = maxZoom;
      } else {
        const fitZoom = baseVisibleW / Math.max(1, rightBound - leftBound);
        desiredZoom = M.clamp(fitZoom, minZoom, maxZoom);
      }

      const scale = (this.viewH / M.WORLD.height) * desiredZoom;
      const visibleWorldW = this.viewW / scale;
      const visibleWorldH = this.viewH / scale;

      const focusX = this.peekGiraffeTimer > 0 ? 520 : (leftBound + rightBound) * 0.5;
      const neckLeftMargin = Math.max(150, visibleWorldW * 0.11);
      const maxCamXForGiraffe = Math.max(0, Math.min(140, neck.x - neckLeftMargin));
      const worldMaxCamX = Math.max(0, M.WORLD.width - visibleWorldW);

      this.targetCamZoom = desiredZoom;
      this.targetCamX = M.clamp(
        focusX - visibleWorldW * 0.5,
        0,
        Math.min(worldMaxCamX, maxCamXForGiraffe)
      );

      if (visibleWorldH <= M.WORLD.height) {
        const focusY = wraps < 8 ? 472 : 478;
        this.targetCamY = M.clamp(focusY - visibleWorldH * 0.5, 0, M.WORLD.height - visibleWorldH);
      } else {
        // Smooth vertical framing when zoomed out: keeps Giraffe neck & scarf centered above bottom yarn basket
        this.targetCamY = -(visibleWorldH - M.WORLD.height) * 0.56;
      }
    }

    _handleHudOrBasketTap(sx, sy) {
      // 1. Sound bell toggle (top-right)
      const bell = this.world.getBellButton(this.viewW, this.viewH);
      if (M.dist(sx, sy, bell.x, bell.y) <= bell.r + 8) {
        this.sound.toggleMute();
        if (!this.sound.muted) this.sound.playYarnTap(2);
        return true;
      }

      // 2. Giraffe peek medallion (left edge when panned right)
      if (this.camX > 360) {
        const peek = this.world.getGiraffePeekButton(this.viewW, this.viewH);
        if (M.dist(sx, sy, peek.x, peek.y) <= peek.r + 10) {
          this.peekGiraffeTimer = this.peekGiraffeTimer > 0 ? 0 : 4.2;
          this.sound.playGiraffeNuzzle();
          this._updateCameraTarget();
          return true;
        }
      }

      // 3. Foreground Yarn Basket balls (Input 2: changes next wrap color!)
      const basket = this.world.getBasketLayout(this.viewW, this.viewH);
      for (const b of basket.balls) {
        if (M.dist(sx, sy, b.x, b.y) <= b.r + 10) {
          this.activeColorIdx = b.idx;
          this.world.bounceYarnBall(b.idx);
          this.sound.playYarnTap(b.idx);

          // Launch a joyful colored yarn arc from the tapped ball into the scarf tip!
          const startWorld = this.screenToWorld(b.x, b.y - 10);
          const tip = this.scarf.getTipPoint();
          this.world.spawnFlyingThread(startWorld.x, startWorld.y, tip.x, tip.y, b.idx);
          this.world.spawnNoteSpark(tip.x, tip.y - 10, M.YARN_COLORS[b.idx].light);
          return true;
        }
      }

      return false;
    }

    _handleDragProgress(sx, sy, speedNorm) {
      this.sound.playKnitRustle(speedNorm);
      // Disturb snow flecks gently where the finger brushes across the scarf!
      const wp = this.screenToWorld(sx, sy);
      this.scarf.disturbSnowNear(wp.x, wp.y, 68, (px, py) => {
        this.world.spawnWoolPuff(px, py - 6, 'rgba(255, 252, 245, 0.85)');
      });
    }

    _handleCircleWrap(speedNorm, radiusNorm, sx, sy) {
      this.peekGiraffeTimer = 0;
      this._addWrapInternal(speedNorm, radiusNorm, false);

      const wp = this.screenToWorld(sx, sy);
      const col = M.YARN_COLORS[this.activeColorIdx % M.YARN_COLORS.length];
      this.world.spawnNoteSpark(wp.x, wp.y, col.light);
    }

    _addWrapInternal(speedNorm, radiusNorm, instant) {
      const wrap = this.scarf.addWrap(
        this.activeColorIdx,
        this.activePattern,
        speedNorm,
        radiusNorm,
        instant
      );
      const wrapCount = this.scarf.wraps.length;

      // Giraffe bounces & wiggles ears happily!
      this.giraffe.triggerWrapReaction();
      this.scarf.kickTassel(3.4);

      if (!instant) {
        this.sound.playWrapComplete(wrapCount, wrap.colorIdx, wrap.patternType);
        const tip = this.scarf.getTipPoint();
        const col = M.YARN_COLORS[wrap.colorIdx];
        this.world.spawnWoolPuff(tip.x, tip.y - 6, col.light);
      }

      // Check milestones & ensemble reactions!
      this.animals.onWrapAdded(wrapCount, this.scarf, this.sound, this.world);
      this._updateCameraTarget();
    }

    // Input 3: Long-press summons a felt bird carrying a new patterned yarn ball (Stripes -> Dots -> Zigzag!)
    _handleLongPress(sx, sy) {
      const nextPattern = (this.activePattern + 1) % 3;
      const nextColor = (this.activeColorIdx + 1) % M.YARN_COLORS.length;
      const wp = this.screenToWorld(sx, sy);

      this.sound.playBirdChirp(1.12);
      this.world.spawnNoteSpark(wp.x, wp.y, '#ffe496');

      this.animals.summonDeliveryBird(wp.x, Math.min(wp.y, 620), nextColor, nextPattern, (bird) => {
        this.activePattern = nextPattern;
        this.activeColorIdx = nextColor;
        this.sound.playBirdChirp(1.26);
        this.sound.playYarnTap(nextColor);
        // Bounce every ball in the basket to show off the freshly delivered pattern!
        for (let i = 0; i < M.YARN_COLORS.length; i++) {
          this.world.bounceYarnBall(i);
        }
        this.world.spawnMilestoneBurst(bird.x, bird.y - 16);
      });
    }

    _handleWorldTap(sx, sy) {
      const wp = this.screenToWorld(sx, sy);

      // Background decorative cabin yarn basket tap (without blocking circle drags!)
      if (M.dist(wp.x, wp.y, 608, 450) < 74) {
        this.activeColorIdx = (this.activeColorIdx + 1) % M.YARN_COLORS.length;
        this.world.bounceYarnBall(this.activeColorIdx);
        this.sound.playYarnTap(this.activeColorIdx);
        const tip = this.scarf.getTipPoint();
        this.world.spawnFlyingThread(608, 440, tip.x, tip.y, this.activeColorIdx);
        return;
      }

      // Tap giraffe -> happy bounce, blink, soft nuzzle chime!
      if (this.giraffe.hitTest(wp.x, wp.y)) {
        this.giraffe.triggerTapReaction();
        this.sound.playGiraffeNuzzle();
        this.world.spawnHeartPuff(this.giraffe.x + 38, this.giraffe.y - 410);
        return;
      }

      // Tap any animal in the ensemble!
      if (this.animals.handleTap(wp.x, wp.y, this.sound, this.world)) {
        return;
      }

      // Tap snow or scarf -> gentle wool puff & snow shake!
      this.scarf.disturbSnowNear(wp.x, wp.y, 85, (px, py) => {
        this.world.spawnWoolPuff(px, py - 8, 'rgba(255, 250, 240, 0.85)');
      });
      this.world.spawnWoolPuff(wp.x, wp.y, M.YARN_COLORS[this.activeColorIdx].light);
      this.sound.playYarnTap(this.activeColorIdx);
    }

    _loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastFrameTs) * 0.001));
      this.lastFrameTs = ts;
      this.time += dt;

      this._update(dt);
      this._render();

      requestAnimationFrame((nextTs) => this._loop(nextTs));
    }

    _update(dt) {
      const wrapCount = this.scarf.wraps.length;
      const stageIdx = M.getStageIndex(wrapCount);

      if (this.peekGiraffeTimer > 0) {
        this.peekGiraffeTimer = Math.max(0, this.peekGiraffeTimer - dt);
        if (this.peekGiraffeTimer === 0) this._updateCameraTarget();
      }

      // Smooth gentle camera zoom & pan
      const camEase = 1 - Math.exp(-dt * 1.9);
      this.camX = M.lerp(this.camX, this.targetCamX, camEase);
      this.camY = M.lerp(this.camY, this.targetCamY, camEase);
      this.camZoom = M.lerp(this.camZoom, this.targetCamZoom, camEase);

      this.input.update(dt);
      this.world.update(dt, wrapCount, this.time);
      this.scarf.update(dt, this.world.snowRate, this.world.snowAccum);
      this.giraffe.update(dt, this.time);
      this.animals.update(dt, this.scarf, this.world, this.time);
      this.sound.updateAmbient(dt, stageIdx);
    }

    _render() {
      const ctx = this.ctx;
      const scale = this._getScale();
      const camLeft = this.camX;
      const camRight = this.camX + this.viewW / scale;
      const camTop = this.camY;
      const camBottom = this.camY + this.viewH / scale;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // --- World-space camera transform ---
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(-this.camX, -this.camY);

      // 1. Living sky, cabin interior, window, mug steam, mossy hills, brook & background pine trees
      this.world.drawBackground(
        ctx,
        camLeft,
        camRight,
        this.time,
        this.scarf.wraps.length,
        camTop,
        camBottom
      );

      // 2. Permanent meandering knitted scarf river (O(1) cached chunks + live tip + tassels!)
      this.scarf.draw(ctx, camLeft, camRight, this.time);

      // 3. Handcrafted Felt Giraffe Hero + stacked live knitted neck coils
      if (camLeft < this.giraffe.x + 240) {
        this.giraffe.draw(
          ctx,
          this.scarf.wraps,
          this.time,
          this.input.wrapVisualProgress,
          this.activeColorIdx
        );
      }

      // 4. Interacting Felt Animal Ensemble (Birds, Mouse, Cat, Rabbit, Fox, Duck family)
      this.animals.draw(ctx, this.time);

      // 5. Foreground snowy tufts, front felt pines, flying yarn threads, sparkles & falling snow
      this.world.drawForeground(ctx, camLeft, camRight, this.time, camTop, camBottom);

      ctx.restore();

      // --- Screen-space warm atmosphere, foreground wicker Yarn Basket & wordless icons ---
      this.world.drawScreenAtmosphereAndBasket(
        ctx,
        this.viewW,
        this.viewH,
        {
          activeColorIdx: this.activeColorIdx,
          activePattern: this.activePattern,
          muted: this.sound.muted,
          camX: this.camX,
        },
        this.time
      );

      // --- Screen-space tactile drag trail, long-press stitch ring & gentle idle circle hint ---
      const hintWorld = this.giraffe.getNeckCenter();
      const hintScreen = this.worldToScreen(hintWorld.x, hintWorld.y);
      this.input.drawOverlays(
        ctx,
        this.viewW,
        this.viewH,
        this.activeColorIdx,
        hintScreen,
        this.time
      );

      ctx.restore();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.mufflerGame = new MufflerGame();
  });
})(window);
