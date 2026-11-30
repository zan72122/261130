(function () {
  'use strict';
  const AWA = (window.AWA = window.AWA || {});

  class SentoCast {
    constructor() {
      // 1. Capybara (always present — lord of the bath, centered in the tub!)
      this.capy = {
        x: 924,
        y: 528,
        baseY: 528,
        bounce: 0,
        happyTimer: 0,
        blinkTimer: 2.5,
        isBlinking: false,
        earWiggle: 0,
        foamHat: 0, // Cute foam tuft sitting on top of head!
        foamLift: 0, // Smooth buoyant rise as foam piles up beneath Capybara
        bliss: 0.15, // 0..1 rises with foam & gentle tempo -> closes eyes deeply
      };

      // 2. Grandma Turtle (arrives early ~count 5, ambles onto right tub rim with tenugui!)
      this.turtle = {
        present: false,
        enterProgress: 0, // 0..1 smoothly enters from right
        x: 1380,
        y: 534,
        targetX: 1212,
        targetY: 536,
        nodPhase: 0,
        happyTimer: 0,
        towelWobble: 0,
        blinkTimer: 3.4,
        isBlinking: false,
        gazeLeft: 0, // Looks left when Penguin surfs!
      };

      // 3. Penguin Chick (arrives at count 10, slides on foam hills & surfs the wave at 50!)
      this.penguin = {
        present: false,
        enterProgress: 0,
        x: 120,
        y: 670,
        homeX: 266,
        homeY: 636,
        mode: 'enter', // 'enter' | 'tubPlay' | 'hillSlide' | 'waveSurf' | 'crossSurf' | 'gather'
        modeTimer: 0,
        flap: 0,
        bounce: 0,
        facing: 1,
        surfProgress: 0,
        happyTimer: 0,
      };

      // 4. Cat (arrives at count 35 from the steaming sauna, bats bubbles, gathers in bath at 65!)
      this.cat = {
        present: false,
        enterProgress: 0,
        x: 1126,
        y: 446,
        targetX: 702,
        targetY: 472,
        mode: 'saunaExit', // 'saunaExit' | 'perch' | 'gather'
        pawBat: 0,
        tailPhase: 0,
        happyTimer: 0,
        blinkTimer: 4.0,
        isBlinking: false,
        purr: 0,
      };

      this.climaxGathered = false;
    }

    // Trigger guest arrivals & milestones
    arriveTurtle() {
      if (this.turtle.present) return;
      this.turtle.present = true;
      this.turtle.enterProgress = 0;
      this.capy.happyTimer = 1.6;
      this.capy.earWiggle = 1.0;
      if (AWA.audio) AWA.audio.playCharacterVoice('turtle');
    }

    arrivePenguin() {
      if (this.penguin.present) return;
      this.penguin.present = true;
      this.penguin.enterProgress = 0;
      this.penguin.mode = 'enter';
      this.penguin.happyTimer = 2.0;
      // Everyone reacts to the new friend!
      this.capy.happyTimer = 1.8;
      this.capy.bounce = 1.0;
      if (this.turtle.present) {
        this.turtle.happyTimer = 1.8;
        this.turtle.gazeLeft = 1.0;
      }
      if (AWA.audio) AWA.audio.playCharacterVoice('penguin');
    }

    arriveCat() {
      if (this.cat.present) return;
      this.cat.present = true;
      this.cat.enterProgress = 0;
      this.cat.mode = 'saunaExit';
      this.cat.happyTimer = 2.2;
      this.capy.happyTimer = 2.0;
      this.capy.earWiggle = 1.0;
      if (this.turtle.present) this.turtle.happyTimer = 1.8;
      if (this.penguin.present) this.penguin.happyTimer = 2.0;
      if (AWA.audio) AWA.audio.playCharacterVoice('cat');
    }

    startCrossRoomSurf() {
      if (!this.penguin.present) this.arrivePenguin();
      this.penguin.mode = 'crossSurf';
      this.penguin.surfProgress = 0;
      this.penguin.happyTimer = 3.0;
      this.penguin.facing = 1;
    }

    triggerClimaxGather() {
      this.climaxGathered = true;
      if (!this.turtle.present) this.arriveTurtle();
      if (!this.penguin.present) this.arrivePenguin();
      if (!this.cat.present) this.arriveCat();

      this.capy.happyTimer = 4.0;
      this.capy.foamHat = 1.0;
      this.turtle.happyTimer = 4.0;
      this.turtle.towelWobble = 1.0;
      this.cat.mode = 'gather';
      this.cat.happyTimer = 4.0;
      if (this.penguin.mode !== 'crossSurf') {
        this.penguin.mode = 'waveSurf';
      }
      this.penguin.happyTimer = 4.0;
    }

    // Ensemble reactions when player interacts with faucet, shower, or characters!
    onFaucetSplash() {
      this.capy.bounce = 1.0;
      this.capy.happyTimer = 1.8;
      this.capy.earWiggle = 1.0;
      if (Math.random() < 0.55) this.capy.foamHat = Math.min(1, this.capy.foamHat + 0.45);
      if (this.turtle.present) {
        this.turtle.happyTimer = 1.5;
        this.turtle.towelWobble = 0.85;
      }
      if (this.penguin.present) {
        this.penguin.bounce = 1.0;
        this.penguin.happyTimer = 1.6;
      }
      if (this.cat.present) {
        this.cat.pawBat = 1.0;
        this.cat.happyTimer = 1.5;
      }
    }

    onShowerNear(x, y) {
      if (Math.hypot(x - this.capy.x, y - this.capy.y) < 130) {
        this.capy.earWiggle = Math.max(this.capy.earWiggle, 0.7);
        this.capy.happyTimer = Math.max(this.capy.happyTimer, 0.8);
        if (Math.random() < 0.04) this.capy.foamHat = Math.min(1, this.capy.foamHat + 0.35);
      }
      if (this.turtle.present && Math.hypot(x - this.turtle.x, y - this.turtle.y) < 120) {
        this.turtle.towelWobble = Math.max(this.turtle.towelWobble, 0.7);
        this.turtle.happyTimer = Math.max(this.turtle.happyTimer, 0.8);
      }
      if (this.penguin.present && Math.hypot(x - this.penguin.x, y - this.penguin.y) < 110) {
        this.penguin.bounce = Math.max(this.penguin.bounce, 0.8);
        this.penguin.happyTimer = Math.max(this.penguin.happyTimer, 1.0);
      }
      if (this.cat.present && Math.hypot(x - this.cat.x, y - this.cat.y) < 110) {
        this.cat.pawBat = Math.max(this.cat.pawBat, 0.85);
        this.cat.happyTimer = Math.max(this.cat.happyTimer, 0.9);
      }
    }

    // Direct tap on any character gives a joyful reaction & voice!
    tryTapCharacter(x, y, foam) {
      if (Math.hypot(x - this.capy.x, y - this.capy.y) < 96) {
        this.capy.bounce = 1.0;
        this.capy.happyTimer = 2.0;
        this.capy.earWiggle = 1.0;
        this.capy.foamHat = Math.min(1, this.capy.foamHat + 0.5);
        foam.spawnFloatingBubble(this.capy.x - 16, this.capy.y - 68, 18);
        if (AWA.audio) AWA.audio.playCharacterVoice('capybara');
        return true;
      }
      if (this.turtle.present && Math.hypot(x - this.turtle.x, y - this.turtle.y) < 95) {
        this.turtle.towelWobble = 1.0;
        this.turtle.happyTimer = 2.0;
        this.capy.happyTimer = Math.max(this.capy.happyTimer, 1.2); // Capy smiles back!
        foam.spawnFloatingBubble(this.turtle.x - 20, this.turtle.y - 54, 15);
        if (AWA.audio) AWA.audio.playCharacterVoice('turtle');
        return true;
      }
      if (this.penguin.present && Math.hypot(x - this.penguin.x, y - this.penguin.y) < 88) {
        this.penguin.bounce = 1.0;
        this.penguin.happyTimer = 2.2;
        if (foam.waveGrowth > 0.6 && this.penguin.mode !== 'crossSurf') {
          this.startCrossRoomSurf();
          foam.triggerGreatWave();
          if (AWA.audio) AWA.audio.playWaveSurf();
        } else {
          if (AWA.audio) AWA.audio.playCharacterVoice('penguin');
        }
        return true;
      }
      if (this.cat.present && Math.hypot(x - this.cat.x, y - this.cat.y) < 85) {
        this.cat.pawBat = 1.0;
        this.cat.happyTimer = 2.0;
        foam.spawnFloatingBubble(this.cat.x + 28, this.cat.y - 36, 16);
        if (AWA.audio) AWA.audio.playCharacterVoice('cat');
        return true;
      }
      return false;
    }

    update(dt, time, foam, tempo, totalCount) {
      // Axis 3: low tempo -> higher relaxation/bliss; high tempo -> livelier bounce!
      const relaxFactor = AWA.clamp(1 - tempo, 0.15, 1.0);
      const foamRatio = AWA.clamp(foam.getAverageTubHeight() / 110, 0, 1);
      const targetBliss = AWA.clamp(0.12 + foamRatio * 0.65 + relaxFactor * 0.25, 0, 1);

      // --- 1. Capybara ---
      const c = this.capy;
      c.bliss += (targetBliss - c.bliss) * Math.min(1, dt * 1.4);
      c.bounce = Math.max(0, c.bounce - dt * 2.8);
      c.happyTimer = Math.max(0, c.happyTimer - dt);
      c.earWiggle = Math.max(0, c.earWiggle - dt * 2.4);
      c.foamHat = Math.max(0, c.foamHat - dt * 0.025); // Slowly melts off head!

      // Capybara smoothly rides up on top of the growing foam mountain so head, face & ears always shine!
      const localFoamH = foam.getFoamHeightNear ? foam.getFoamHeightNear(c.x, 76) : foam.tubCols[25];
      const targetLift = Math.min(160, localFoamH * 0.78);
      c.foamLift += (targetLift - c.foamLift) * Math.min(1, dt * 4.0);
      const breatheY = Math.sin(time * (1.35 + tempo * 1.4)) * (3.5 + tempo * 2.5);
      const bounceY = -Math.sin(c.bounce * Math.PI) * 24;
      c.y = c.baseY - c.foamLift + breatheY + bounceY;

      c.blinkTimer -= dt;
      if (c.blinkTimer <= 0) {
        c.isBlinking = !c.isBlinking;
        c.blinkTimer = c.isBlinking ? 0.18 : 2.2 + Math.random() * 2.8;
      }

      // --- 2. Grandma Turtle ---
      if (this.turtle.present) {
        const tu = this.turtle;
        tu.enterProgress = Math.min(1, tu.enterProgress + dt * 0.34);
        const ease = AWA.smoothstep(0, 1, tu.enterProgress);
        tu.x = AWA.lerp(1445, tu.targetX, ease);
        tu.y = AWA.lerp(568, tu.targetY, ease) + Math.sin(time * (1.1 + tempo * 1.1)) * 2.5;
        tu.happyTimer = Math.max(0, tu.happyTimer - dt);
        tu.towelWobble = Math.max(0, tu.towelWobble - dt * 2.2);
        tu.gazeLeft = Math.max(0, tu.gazeLeft - dt * 0.6);
        tu.nodPhase += dt * (1.1 + tempo * 1.6);

        tu.blinkTimer -= dt;
        if (tu.blinkTimer <= 0) {
          tu.isBlinking = !tu.isBlinking;
          tu.blinkTimer = tu.isBlinking ? 0.22 : 2.8 + Math.random() * 3.0;
        }
      }

      // --- 3. Penguin Chick ---
      if (this.penguin.present) {
        const pg = this.penguin;
        pg.bounce = Math.max(0, pg.bounce - dt * 3.2);
        pg.happyTimer = Math.max(0, pg.happyTimer - dt);
        pg.flap = Math.sin(time * (4.5 + tempo * 6.5 + (pg.happyTimer > 0 ? 6 : 0)));

        if (pg.mode === 'enter') {
          pg.enterProgress = Math.min(1, pg.enterProgress + dt * 0.65);
          const e = AWA.smoothstep(0, 1, pg.enterProgress);
          pg.x = AWA.lerp(56, 305, e);
          pg.y = AWA.lerp(725, 650, e) - Math.abs(Math.sin(e * Math.PI * 3)) * 28;
          pg.facing = 1;
          if (pg.enterProgress >= 1) {
            pg.mode = 'tubPlay';
            pg.modeTimer = 3.5;
          }
        } else if (pg.mode === 'crossSurf') {
          // Dramatic Milestone 50 cross-room wave surf!
          pg.surfProgress = foam.waveSurgeActive ? foam.waveSurge : Math.min(1, pg.surfProgress + dt * 0.36);
          pg.x = AWA.lerp(180, 1440, pg.surfProgress);
          pg.y = 556 - Math.sin(pg.surfProgress * Math.PI) * 95 + Math.sin(time * 12) * 5;
          pg.facing = 1;

          // Ensemble interaction: splash Capybara & Turtle as Penguin zooms past!
          if (Math.abs(pg.x - this.capy.x) < 60 && this.capy.bounce < 0.3) {
            this.capy.bounce = 0.95;
            this.capy.happyTimer = 2.0;
            this.capy.foamHat = 1.0;
          }
          if (this.turtle.present && Math.abs(pg.x - this.turtle.x) < 95 && this.turtle.towelWobble < 0.3) {
            this.turtle.towelWobble = 0.95;
            this.turtle.happyTimer = 2.0;
            this.turtle.gazeLeft = 1.0;
          }
          if (this.cat.present && Math.abs(pg.x - this.cat.x) < 95) {
            this.cat.pawBat = 1.0;
            this.cat.happyTimer = 1.8;
          }

          if (!foam.waveSurgeActive && pg.surfProgress >= 1) {
            pg.mode = 'waveSurf';
            pg.modeTimer = 5.0;
          }
        } else if (pg.mode === 'waveSurf') {
          // Iconic left-wave surfing spot matching concept-awa-v2.webp!
          const targetX = 266 + Math.sin(time * 1.45) * 26;
          const targetY = 636 + Math.cos(time * 2.1) * 12 - Math.sin(pg.bounce * Math.PI) * 26;
          pg.x += (targetX - pg.x) * Math.min(1, dt * 4.5);
          pg.y += (targetY - pg.y) * Math.min(1, dt * 4.5);
          pg.facing = Math.cos(time * 1.45) >= 0 ? 1 : -1;
        } else {
          // Playful foam-hill sliding on the player's Axis-1 sculpted foam geography!
          pg.modeTimer -= dt;
          if (pg.modeTimer <= 0) {
            const slope = foam.getSteepestSlope();
            if (foam.waveGrowth > 0.5) {
              pg.mode = 'waveSurf';
              pg.modeTimer = 6.0;
            } else if (slope.magnitude > 16 && pg.mode !== 'hillSlide') {
              pg.mode = 'hillSlide';
              pg.slideStartX = AWA.clamp(slope.x, 480, 1140);
              pg.slideEndX = AWA.clamp(slope.x + slope.dir * 165, 480, 1180);
              pg.slideT = 0;
              pg.facing = slope.dir;
              pg.happyTimer = 1.6;
              if (AWA.audio && Math.random() < 0.45) AWA.audio.playCharacterVoice('penguin');
            } else {
              pg.mode = 'tubPlay';
              pg.modeTimer = 3.2 + Math.random() * 2.5;
            }
          }

          if (pg.mode === 'hillSlide') {
            pg.slideT = Math.min(1, (pg.slideT || 0) + dt * 0.72);
            const e = AWA.smoothstep(0, 1, pg.slideT);
            pg.x = AWA.lerp(pg.slideStartX, pg.slideEndX, e);
            pg.y = foam.getTubFoamTopY(pg.x) - 18;
            if (pg.slideT >= 1) {
              pg.mode = 'tubPlay';
              pg.modeTimer = 2.8;
              pg.bounce = 0.85;
            }
          } else {
            // Bob happily on the left-edge foam pocket
            const tx = 296 + Math.sin(time * 1.1) * 34;
            const ty = 656 + Math.sin(time * 2.4) * 8 - Math.sin(pg.bounce * Math.PI) * 24;
            pg.x += (tx - pg.x) * Math.min(1, dt * 3.5);
            pg.y += (ty - pg.y) * Math.min(1, dt * 3.5);
            pg.facing = 1;
          }
        }
      }

      // --- 4. Cat ---
      if (this.cat.present) {
        const ct = this.cat;
        ct.happyTimer = Math.max(0, ct.happyTimer - dt);
        ct.pawBat = Math.max(0, ct.pawBat - dt * 3.2);
        ct.tailPhase += dt * (2.2 + tempo * 2.8);

        ct.blinkTimer -= dt;
        if (ct.blinkTimer <= 0) {
          ct.isBlinking = !ct.isBlinking;
          ct.blinkTimer = ct.isBlinking ? 0.2 : 2.5 + Math.random() * 3.2;
        }

        if (ct.mode === 'saunaExit') {
          ct.enterProgress = Math.min(1, ct.enterProgress + dt * 0.48);
          const e = AWA.smoothstep(0, 1, ct.enterProgress);
          ct.x = AWA.lerp(1130, 712, e);
          ct.y = AWA.lerp(438, 488, e) - Math.abs(Math.sin(e * Math.PI * 3)) * 18;
          if (ct.enterProgress >= 1) {
            ct.mode = this.climaxGathered ? 'gather' : 'perch';
          }
        } else if (ct.mode === 'gather') {
          // Climax 65: Cat hops right into the cozy tub gathering beside Capybara!
          const gx = 724 + Math.sin(time * 0.9) * 8;
          const gy = foam.getTubFoamTopY(724) - 8 + Math.sin(time * 1.6) * 3;
          ct.x += (gx - ct.x) * Math.min(1, dt * 2.5);
          ct.y += (gy - ct.y) * Math.min(1, dt * 2.5);
        } else {
          // Perched delicately along the warm wooden tub rim, staying above tall foam & batting bubbles!
          const px = 690 + Math.sin(time * 0.65) * 38;
          const py = Math.min(486, foam.getTubFoamTopY(px) - 6) + Math.sin(time * 1.5) * 3;
          ct.x += (px - ct.x) * Math.min(1, dt * 2.2);
          ct.y += (py - ct.y) * Math.min(1, dt * 2.2);

          // Autonomous interaction: bat & pop nearby floating soap bubbles!
          if (ct.pawBat <= 0.05) {
            for (let i = foam.floatingBubbles.length - 1; i >= 0; i--) {
              const b = foam.floatingBubbles[i];
              if (Math.hypot(b.x - ct.x, b.y - (ct.y - 24)) < 78) {
                ct.pawBat = 1.0;
                ct.happyTimer = 1.2;
                foam.popFloatingBubble(i);
                this.capy.happyTimer = Math.max(this.capy.happyTimer, 0.9);
                break;
              }
            }
          }
        }
      }
    }

    // Draw characters nestled inside the bath (between tubBackFoam and tubFrontFoam)
    drawTubCharacters(ctx, time) {
      // Cat (perched on back rim or gathered in tub foam)
      if (this.cat.present) {
        this._drawCat(ctx, time);
      }

      // Capybara (hero in center of tub!)
      this._drawCapybara(ctx, time);

      // Penguin if currently sliding across tub foam hills
      if (this.penguin.present && this.penguin.mode === 'hillSlide') {
        this._drawPenguin(ctx, time, false);
      }
    }

    // Draw foreground characters (Grandma Turtle gripping front-right rim, Penguin surfing on wave/floor!)
    drawForegroundCharacters(ctx, time) {
      if (this.turtle.present) {
        this._drawGrandmaTurtle(ctx, time);
      }
      if (this.penguin.present && this.penguin.mode !== 'hillSlide') {
        const showBoard = (this.penguin.mode === 'waveSurf' || this.penguin.mode === 'crossSurf');
        this._drawPenguin(ctx, time, showBoard);
      }
    }

    // --- CAPYBARA: Warm mosaic-striated fur, blissful eyes, expressive snout (matches concept-awa-v2.webp!) ---
    _drawCapybara(ctx, time) {
      const c = this.capy;
      const P = AWA.PAL;

      ctx.save();
      ctx.translate(c.x, c.y);

      // Cozy subtle squash-stretch on happy bounce
      const sq = 1 + Math.sin(c.bounce * Math.PI) * 0.07;
      ctx.scale(1 / sq, sq);

      // Warm furry shoulders & neck dipping into foam
      ctx.beginPath();
      ctx.moveTo(-112, 62);
      ctx.quadraticCurveTo(-94, -22, -46, -54);
      ctx.quadraticCurveTo(18, -76, 68, -42);
      ctx.quadraticCurveTo(116, -2, 134, 66);
      ctx.closePath();

      const furGrad = ctx.createLinearGradient(-95, -60, 110, 62);
      furGrad.addColorStop(0, '#c88d52');
      furGrad.addColorStop(0.45, '#a86b38');
      furGrad.addColorStop(1, '#6e3f1f');
      ctx.fillStyle = furGrad;
      ctx.fill();

      // Striated mosaic ceramic fur strokes matching concept-awa-v2.webp!
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(42, 22, 12, 0.42)';
      ctx.lineWidth = 2.1;
      for (let i = -95; i <= 115; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, -68);
        ctx.quadraticCurveTo(i + 16, 4, i + 26, 70);
        ctx.stroke();
      }
      // Subtle mosaic cross-glaze dashes
      ctx.strokeStyle = 'rgba(246, 214, 165, 0.25)';
      ctx.lineWidth = 1.4;
      for (let y = -40; y <= 46; y += 16) {
        ctx.beginPath();
        ctx.moveTo(-95, y);
        ctx.lineTo(120, y + 8);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Iconic blocky gentle Capybara head & muzzle facing left-forward (exact angle of concept-awa-v2.webp!)
      ctx.beginPath();
      ctx.moveTo(-92, 6);
      ctx.quadraticCurveTo(-102, -38, -62, -56);
      ctx.quadraticCurveTo(-6, -78, 54, -56);
      ctx.quadraticCurveTo(86, -34, 72, 12);
      ctx.quadraticCurveTo(38, 42, -16, 40);
      ctx.quadraticCurveTo(-76, 36, -92, 6);
      ctx.closePath();

      const headGrad = ctx.createLinearGradient(-96, -54, 68, 36);
      headGrad.addColorStop(0, '#d69d60');
      headGrad.addColorStop(0.55, '#b47640');
      headGrad.addColorStop(1, '#7a4723');
      ctx.fillStyle = headGrad;
      ctx.fill();

      // Fine mosaic fur tessellation on cheeks
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(46, 24, 12, 0.34)';
      ctx.lineWidth = 1.6;
      for (let s = -48; s <= 56; s += 9) {
        ctx.beginPath();
        ctx.moveTo(s, -62);
        ctx.quadraticCurveTo(s + 10, -10, s + 16, 44);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Rounded dark-brown Capybara nose & snout pad (left side)
      ctx.beginPath();
      ctx.ellipse(-66, -24, 24, 21, -0.25, 0, Math.PI * 2);
      const snoutG = ctx.createRadialGradient(-72, -30, 3, -64, -22, 26);
      snoutG.addColorStop(0, '#a67b63');
      snoutG.addColorStop(0.65, '#6e4c3b');
      snoutG.addColorStop(1, '#422a1e');
      ctx.fillStyle = snoutG;
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Cute nostrils
      ctx.fillStyle = P.grout;
      ctx.beginPath();
      ctx.ellipse(-74, -26, 4.2, 6.2, 0.3, 0, Math.PI * 2);
      ctx.ellipse(-56, -20, 4.5, 6.5, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Whiskers
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 1.8;
      [[-86, -8, -108, -14], [-88, -1, -110, -2], [-84, 7, -104, 10]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });

      // Sweet warm smile & happy little pink tongue peek (exact cute detail from concept-awa-v2.webp!)
      ctx.beginPath();
      ctx.moveTo(-64, -4);
      ctx.lineTo(-68, 12);
      ctx.quadraticCurveTo(-56, 22, -40, 14);
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      if (c.bliss > 0.35 || c.happyTimer > 0) {
        ctx.fillStyle = '#e5867a';
        ctx.beginPath();
        ctx.ellipse(-58, 18, 9, 6.5, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Warm rosy bath-blush cheeks
      ctx.fillStyle = `rgba(232, 118, 92, ${(0.22 + c.bliss * 0.25).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(2, -4, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive ears that wiggle with delight!
      const earRot = Math.sin(time * 22) * c.earWiggle * 0.26;
      const drawEar = (ex, ey, flip) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(earRot * flip);
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 11, flip * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = '#6c3e22';
        ctx.fill();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 1, 7, 5, flip * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = '#3b2012';
        ctx.fill();
        ctx.restore();
      };
      drawEar(16, -66, -1);
      drawEar(54, -52, 1);

      // Blissful eyes: open -> half-closed -> deeply closed peaceful crescent as foam & bliss rise!
      const closed = c.bliss > 0.42 || c.happyTimer > 0 || c.isBlinking;
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      if (closed) {
        ctx.beginPath();
        if (c.happyTimer > 0) {
          // Joyful upward happy crescent ^
          ctx.moveTo(-12, -26);
          ctx.quadraticCurveTo(4, -36, 20, -24);
        } else {
          // Deep serene sento bliss smile-line
          ctx.moveTo(-12, -28);
          ctx.quadraticCurveTo(4, -20, 20, -28);
        }
        ctx.stroke();
      } else {
        // Gentle calm sleepy oval eye
        ctx.fillStyle = P.grout;
        ctx.beginPath();
        ctx.ellipse(4, -27, 7, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffdf5';
        ctx.beginPath();
        ctx.arc(1.5, -29, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Adorable fluffy foam tuft hat perched on top of Capybara's head when splashed!
      if (c.foamHat > 0.08) {
        const hs = AWA.smoothstep(0, 0.5, c.foamHat);
        ctx.save();
        ctx.translate(-8, -68);
        ctx.scale(hs, hs);
        [[-14, 4, 14], [12, 4, 13], [0, -6, 17]].forEach(([bx, by, br]) => {
          ctx.fillStyle = P.foamHighlight;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = P.grout;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        });
        ctx.restore();
      }

      ctx.restore();
    }

    // --- GRANDMA TURTLE: Mosaic hexagonal teal/rust carapace + folded white tenugui towel on head! ---
    _drawGrandmaTurtle(ctx, time) {
      const tu = this.turtle;
      const P = AWA.PAL;

      ctx.save();
      ctx.translate(tu.x, tu.y);

      // 1. Ceramic Mosaic Hexagonal Carapace (matching concept-awa-v2.webp right side!)
      ctx.save();
      ctx.translate(42, -6);
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 66, 0.14, Math.PI * 0.92, Math.PI * 2.08);
      ctx.quadraticCurveTo(45, 36, -92, 22);
      ctx.closePath();

      const shellG = ctx.createLinearGradient(-40, -65, 50, 45);
      shellG.addColorStop(0, P.tealMid);
      shellG.addColorStop(0.55, P.tealDeep);
      shellG.addColorStop(1, '#12333b');
      ctx.fillStyle = shellG;
      ctx.fill();

      // Mosaic tiled scute hexagons in rust-ochre & teal-green inside shell!
      ctx.save();
      ctx.clip();
      const scutes = [
        { x: -16, y: -32, rx: 28, ry: 20, col: P.tealDark },
        { x: 34, y: -24, rx: 26, ry: 19, col: P.rust },
        { x: -48, y: 2, rx: 25, ry: 18, col: P.ochre },
        { x: 4, y: 4, rx: 29, ry: 20, col: P.tealMid },
        { x: 56, y: 8, rx: 25, ry: 18, col: P.tealDark },
      ];
      for (const sc of scutes) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const sx = sc.x + Math.cos(a) * sc.rx;
          const sy = sc.y + Math.sin(a) * sc.ry;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fillStyle = sc.col;
        ctx.fill();
        ctx.strokeStyle = P.creamWarm;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Rim scute band along shell bottom edge (ochre & rust mosaic squares)
      for (let i = -4; i <= 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? P.ochre : P.rustBright;
        ctx.fillRect(i * 22 - 9, 18 + Math.abs(i) * 1.5, 19, 14);
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(i * 22 - 9, 18 + Math.abs(i) * 1.5, 19, 14);
      }
      ctx.restore();

      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();

      // 2. Sturdy scaly front flippers resting comfortably on the wooden tub rim
      const drawFlipper = (fx, fy, rot, rx, ry) => {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#97b06e';
        ctx.fill();
        // Tiled turtle scales
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = 'rgba(38, 52, 24, 0.5)';
        ctx.lineWidth = 1.5;
        for (let x = -rx; x <= rx; x += 12) {
          for (let y = -ry; y <= ry; y += 11) {
            ctx.strokeRect(x, y, 10, 9);
          }
        }
        ctx.restore();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      };

      drawFlipper(-82, 34, -0.32, 36, 22);
      drawFlipper(28, 52, 0.65, 38, 22);

      // 3. Wise gentle turtle head nodding slowly
      const nod = Math.sin(tu.nodPhase) * 0.06 + (tu.happyTimer > 0 ? Math.sin(time * 8) * 0.07 : 0);
      ctx.save();
      ctx.translate(-56, -8);
      ctx.rotate(nod);

      // Head & rounded cheeks
      ctx.beginPath();
      ctx.ellipse(-18, -4, 46, 36, -0.1, 0, Math.PI * 2);
      const skinG = ctx.createLinearGradient(-56, -34, 20, 30);
      skinG.addColorStop(0, '#c6d68e');
      skinG.addColorStop(0.55, '#9cb56d');
      skinG.addColorStop(1, '#688248');
      ctx.fillStyle = skinG;
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 3.0;
      ctx.stroke();

      // Gentle happy grandma smile
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-60, 4);
      ctx.quadraticCurveTo(-36, 16, -12, 8);
      ctx.stroke();

      // Warm rosy cheek
      ctx.fillStyle = 'rgba(232, 134, 104, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-12, 2, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Kind wrinkled eyes (blissfully curved or warmly open when watching Penguin surf!)
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.8;
      if (tu.gazeLeft > 0.2 && !tu.isBlinking) {
        // Delighted open sparkling eyes watching Penguin!
        ctx.fillStyle = P.grout;
        ctx.beginPath();
        ctx.arc(-32, -10, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-34, -12, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Serene grandma crescent eye with gentle laugh-lines
        ctx.beginPath();
        ctx.moveTo(-42, -10);
        ctx.quadraticCurveTo(-30, tu.happyTimer > 0 ? -18 : -4, -18, -10);
        ctx.stroke();
      }

      // 4. Folded White Cotton Tenugui Towel (手ぬぐい) balanced on Grandma Turtle's head!
      const tw = Math.sin(time * 16) * tu.towelWobble * 0.14;
      ctx.save();
      ctx.translate(-12, -32);
      ctx.rotate(tw);

      // Towel folded flap draping gently down right side of head
      ctx.beginPath();
      ctx.moveTo(-36, 2);
      ctx.quadraticCurveTo(-24, -18, 22, -12);
      ctx.quadraticCurveTo(46, -6, 50, 34);
      ctx.lineTo(14, 38);
      ctx.quadraticCurveTo(10, 6, -36, 8);
      ctx.closePath();

      ctx.fillStyle = P.creamBright;
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Traditional pale-teal sento stripe weave along towel hem
      ctx.strokeStyle = P.tealMid;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(16, 26);
      ctx.lineTo(48, 23);
      ctx.moveTo(15, 32);
      ctx.lineTo(49, 29);
      ctx.stroke();

      // Subtle mosaic cloth fold crease
      ctx.strokeStyle = 'rgba(72, 92, 98, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.quadraticCurveTo(6, -6, 28, 2);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
      ctx.restore();
    }

    // --- PENGUIN CHICK: Adorable mosaic-tiled belly tuxedo chick & foam surfboard! ---
    _drawPenguin(ctx, time, showBoard) {
      const pg = this.penguin;
      const P = AWA.PAL;

      ctx.save();
      ctx.translate(pg.x, pg.y);
      const tilt = pg.mode === 'crossSurf'
        ? -0.14 + Math.sin(time * 10) * 0.08
        : Math.sin(time * 3.2) * 0.06;
      ctx.rotate(tilt);

      // Cute foam surfboard cushion under feet when surfing (matching concept-awa-v2.webp!)
      if (showBoard) {
        ctx.beginPath();
        ctx.ellipse(0, 48, 56, 17, -0.06, 0, Math.PI * 2);
        const bg = ctx.createLinearGradient(-45, 34, 45, 62);
        bg.addColorStop(0, P.creamBright);
        bg.addColorStop(0.6, P.foamCream);
        bg.addColorStop(1, P.foamShadow);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      // Flip horizontally if facing left
      ctx.scale(pg.facing, 1);

      // Webbed golden-orange feet kicking joyfully
      const kick = Math.sin(time * 9) * (pg.happyTimer > 0 ? 5 : 2);
      const drawFoot = (fx, fy, ang) => {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#e89d34';
        ctx.fill();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      };
      drawFoot(-20, 42 + kick, -0.35);
      drawFoot(20, 42 - kick, 0.35);

      // Flapping dark charcoal flippers (mosaic-outlined wings)
      const wingAng = 0.45 + pg.flap * 0.45;
      const drawWing = (wx, wy, dir) => {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(dir * wingAng);
        ctx.beginPath();
        ctx.ellipse(dir * 18, 0, 24, 11, dir * -0.25, 0, Math.PI * 2);
        ctx.fillStyle = '#2c2f34';
        ctx.fill();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.restore();
      };
      drawWing(-30, 0, -1);
      drawWing(30, 0, 1);

      // Plump dark tuxedo body & round head
      ctx.beginPath();
      ctx.ellipse(0, 8, 38, 44, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#2c2e33';
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 3.0;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -32, 29, 0, Math.PI * 2);
      ctx.fillStyle = '#2c2e33';
      ctx.fill();
      ctx.stroke();

      // Cream-white Mosaic-Tiled Belly (signature detail of concept-awa-v2.webp!)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 14, 26, 32, 0, 0, Math.PI * 2);
      ctx.fillStyle = P.creamBright;
      ctx.fill();
      ctx.clip();
      // Tiny mosaic belly tile grid!
      ctx.strokeStyle = 'rgba(42, 30, 22, 0.28)';
      ctx.lineWidth = 1.2;
      for (let bx = -28; bx <= 28; bx += 9) {
        ctx.beginPath();
        ctx.moveTo(bx, -20);
        ctx.lineTo(bx, 50);
        ctx.stroke();
      }
      for (let by = -18; by <= 48; by += 9) {
        ctx.beginPath();
        ctx.moveTo(-30, by);
        ctx.lineTo(30, by);
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.ellipse(0, 14, 26, 32, 0, 0, Math.PI * 2);
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Cute heart-shaped white penguin face mask
      ctx.beginPath();
      ctx.arc(-10, -30, 13, 0, Math.PI * 2);
      ctx.arc(10, -30, 13, 0, Math.PI * 2);
      ctx.ellipse(0, -23, 18, 12, 0, 0, Math.PI * 2);
      ctx.fillStyle = P.creamBright;
      ctx.fill();

      // Bright joyful eyes
      ctx.fillStyle = P.grout;
      if (pg.happyTimer > 0.6) {
        // Joyful smiling eyes ^ ^
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16, -32);
        ctx.quadraticCurveTo(-11, -39, -6, -32);
        ctx.moveTo(6, -32);
        ctx.quadraticCurveTo(11, -39, 16, -32);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-11, -32, 4.4, 0, Math.PI * 2);
        ctx.arc(11, -32, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-12.5, -33.5, 1.7, 0, Math.PI * 2);
        ctx.arc(9.5, -33.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rosy happy cheeks
      ctx.fillStyle = 'rgba(238, 126, 102, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-18, -25, 5, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(18, -25, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden-orange happy beak
      ctx.beginPath();
      ctx.moveTo(-9, -26);
      ctx.lineTo(9, -26);
      ctx.lineTo(0, -14);
      ctx.closePath();
      ctx.fillStyle = '#f2a93b';
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.restore();
    }

    // --- CAT: Warm mosaic-patched ginger-cream sento cat emerging from the sauna! ---
    _drawCat(ctx, time) {
      const ct = this.cat;
      const P = AWA.PAL;

      ctx.save();
      ctx.translate(ct.x, ct.y);

      // Curled swishing striped tail
      const tailSway = Math.sin(ct.tailPhase) * 14;
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-26, 12);
      ctx.quadraticCurveTo(-56 + tailSway, -4, -46 + tailSway * 1.2, -34);
      ctx.stroke();
      ctx.strokeStyle = '#d9843b';
      ctx.lineWidth = 9;
      ctx.stroke();

      // Cozy seated cat body (cream with warm ginger-rust mosaic patches!)
      ctx.beginPath();
      ctx.ellipse(0, 6, 36, 30, 0, 0, Math.PI * 2);
      ctx.fillStyle = P.creamBright;
      ctx.fill();

      // Mosaic patch on back
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#cf6d34';
      ctx.beginPath();
      ctx.ellipse(-16, -2, 22, 18, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3c2a22';
      ctx.beginPath();
      ctx.ellipse(20, 12, 14, 12, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Subtle mosaic glaze lines
      ctx.strokeStyle = 'rgba(42, 24, 14, 0.24)';
      ctx.lineWidth = 1.2;
      for (let gx = -32; gx <= 32; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(gx, -28);
        ctx.lineTo(gx, 36);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Playful paw batting at soap bubbles!
      if (ct.pawBat > 0.05) {
        const reach = Math.sin(ct.pawBat * Math.PI);
        ctx.save();
        ctx.translate(22 + reach * 22, -6 - reach * 28);
        ctx.rotate(-0.6 * reach);
        ctx.fillStyle = P.creamBright;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      // Expressive round cat head
      const headBob = Math.sin(time * 2.2) * 2;
      ctx.save();
      ctx.translate(6, -28 + headBob);

      // Triangular cat ears
      const drawCatEar = (ex, flip, patchCol) => {
        ctx.beginPath();
        ctx.moveTo(ex - 11 * flip, -12);
        ctx.lineTo(ex + 2 * flip, -36);
        ctx.lineTo(ex + 14 * flip, -10);
        ctx.closePath();
        ctx.fillStyle = patchCol;
        ctx.fill();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(ex - 5 * flip, -14);
        ctx.lineTo(ex + 2 * flip, -27);
        ctx.lineTo(ex + 8 * flip, -13);
        ctx.closePath();
        ctx.fillStyle = '#e89d8a';
        ctx.fill();
      };
      drawCatEar(-16, -1, '#cf6d34');
      drawCatEar(16, 1, P.creamBright);

      // Face circle
      ctx.beginPath();
      ctx.ellipse(0, 0, 27, 23, 0, 0, Math.PI * 2);
      ctx.fillStyle = P.creamBright;
      ctx.fill();

      // Calico ginger patch over left forehead
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#cf6d34';
      ctx.beginPath();
      ctx.arc(-18, -14, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Eyes (purring closed crescents when cozy/gathered, bright curious eyes when batting bubbles!)
      const purring = ct.mode === 'gather' || ct.happyTimer > 0.2 || ct.isBlinking;
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      if (purring) {
        ctx.beginPath();
        ctx.moveTo(-14, -2);
        ctx.quadraticCurveTo(-9, -8, -4, -2);
        ctx.moveTo(4, -2);
        ctx.quadraticCurveTo(9, -8, 14, -2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#3b6c4e';
        ctx.beginPath();
        ctx.arc(-9, -3, 4.4, 0, Math.PI * 2);
        ctx.arc(9, -3, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = P.grout;
        ctx.beginPath();
        ctx.arc(-9, -3, 2.3, 0, Math.PI * 2);
        ctx.arc(9, -3, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-10.2, -4.4, 1.3, 0, Math.PI * 2);
        ctx.arc(7.8, -4.4, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cute pink nose & :3 cat smile
      ctx.fillStyle = '#e5887b';
      ctx.beginPath();
      ctx.moveTo(-3.5, 3);
      ctx.lineTo(3.5, 3);
      ctx.lineTo(0, 6.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-7, 9);
      ctx.quadraticCurveTo(-3.5, 13, 0, 8.5);
      ctx.quadraticCurveTo(3.5, 13, 7, 9);
      ctx.stroke();

      // Delicate whiskers
      ctx.lineWidth = 1.5;
      [[-20, 2, -34, 0], [-20, 7, -34, 9], [20, 2, 34, 0], [20, 7, 34, 9]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });

      ctx.restore();
      ctx.restore();
    }
  }

  AWA.SentoCast = SentoCast;
})();
