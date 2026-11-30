(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  // Bird craft palettes matching concept-muffler-v2.webp (bluebird, mustard bird, crimson bird, sage bird)
  const BIRD_STYLES = [
    { body: '#4c869f', light: '#73acc4', dark: '#2c586b', wing: '#386a80', yarn: 1 },
    { body: '#d99e2e', light: '#f3c35e', dark: '#9c6b14', wing: '#b87f1e', yarn: 2 },
    { body: '#c4463e', light: '#e26a61', dark: '#85241f', wing: '#9d312a', yarn: 1 },
    { body: '#5f8c60', light: '#85b084', dark: '#3b5d3d', wing: '#4a734b', yarn: 3 },
  ];

  class FeltBird {
    constructor(styleIdx, startX, startY, targetArc, carriesYarn) {
      this.style = BIRD_STYLES[styleIdx % BIRD_STYLES.length];
      this.x = startX;
      this.y = startY;
      this.startX = startX;
      this.startY = startY;
      this.targetX = startX;
      this.targetY = startY;
      this.targetArc = targetArc;
      this.flyT = 0;
      this.flying = true;
      this.facing = 1;
      this.carriesYarn = carriesYarn !== false;
      this.yarnColorIdx = this.style.yarn;
      this.yarnPattern = 0;
      this.hopY = 0;
      this.hopVel = 0;
      this.chirpTimer = 2 + Math.random() * 4;
      this.wingFlap = 0;
      this.peckTimer = 0;
      this.isDelivery = false;
      this.deliveryDone = false;
      this.onDeliver = null;
      this.climaxSlot = null;
    }

    flyTo(tx, ty) {
      this.startX = this.x;
      this.startY = this.y;
      this.targetX = tx;
      this.targetY = ty;
      this.flyT = 0;
      this.flying = true;
      this.facing = tx >= this.x ? 1 : -1;
    }

    hop(strength) {
      this.hopVel = -(strength || 130);
      this.wingFlap = 0.55;
    }

    helpKnit() {
      this.peckTimer = 0.45;
      this.hop(95);
    }

    hitTest(wx, wy) {
      return M.dist(this.x, this.y - 16, wx, wy) < 34;
    }

    update(dt, scarf, world, time) {
      if (this.flying) {
        this.flyT = Math.min(1, this.flyT + dt * (this.isDelivery ? 1.55 : 0.78));
        const t = M.smoothstep(this.flyT);
        const arcLift = Math.sin(t * Math.PI) * (this.isDelivery ? 145 : 95);
        this.x = M.lerp(this.startX, this.targetX, t);
        this.y = M.lerp(this.startY, this.targetY, t) - arcLift;
        this.wingFlap = 1;

        if (this.flyT >= 1) {
          this.flying = false;
          this.wingFlap = 0.35;
          if (this.isDelivery && !this.deliveryDone) {
            this.deliveryDone = true;
            if (this.onDeliver) this.onDeliver(this);
          }
        }
      } else {
        // Gentle idle hopping & scarf tracking
        if (this.climaxSlot) {
          this.x = M.lerp(this.x, this.climaxSlot.x, dt * 3);
          this.y = M.lerp(this.y, this.climaxSlot.y, dt * 3);
        } else if (this.targetArc != null && scarf.getCurrentArcLength() > 20) {
          const clampedArc = Math.min(this.targetArc, scarf.getCurrentArcLength() - 18);
          const pt = scarf.sampleAtArc(Math.max(12, clampedArc));
          this.x = M.lerp(this.x, pt.x, dt * 3);
          this.y = M.lerp(this.y, pt.y - 18, dt * 3);
        }

        if (this.hopY < 0 || this.hopVel < 0) {
          this.hopVel += 520 * dt;
          this.hopY += this.hopVel * dt;
          if (this.hopY > 0) {
            this.hopY = 0;
            this.hopVel = 0;
          }
        }

        this.wingFlap = Math.max(0, this.wingFlap - dt * 2.2);
        this.peckTimer = Math.max(0, this.peckTimer - dt);

        this.chirpTimer -= dt;
        if (this.chirpTimer <= 0) {
          this.chirpTimer = 4.5 + Math.random() * 6.5;
          this.hop(85);
          if (world && world.spawnNoteSpark) {
            world.spawnNoteSpark(this.x, this.y - 34, this.style.light);
          }
          // Occasionally hop to another perch along the scarf!
          if (!this.climaxSlot && Math.random() < 0.36 && scarf.getCurrentArcLength() > 140) {
            const newArc = 70 + Math.random() * Math.max(60, scarf.getCurrentArcLength() - 120);
            this.targetArc = newArc;
            const pt = scarf.sampleAtArc(newArc);
            this.flyTo(pt.x, pt.y - 18);
          }
        }
      }
    }

    draw(ctx, time) {
      const T = M.Textures;
      const bob = this.flying ? 0 : Math.sin(time * 3.8 + this.startX) * 1.6;
      const peckTilt = this.peckTimer > 0 ? Math.sin(this.peckTimer * 18) * 0.25 : 0;

      ctx.save();
      ctx.translate(this.x, this.y + this.hopY + bob);

      // Soft shadow on scarf when perched
      if (!this.flying) {
        ctx.fillStyle = 'rgba(34, 18, 10, 0.26)';
        ctx.beginPath();
        ctx.ellipse(0, 4 - this.hopY * 0.4, 17, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.scale(this.facing, 1);
      ctx.rotate(peckTilt);

      // Little wire/stitched legs
      ctx.strokeStyle = '#4e311d';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(-5, 5);
      ctx.lineTo(-1, 6);
      ctx.moveTo(4, -4);
      ctx.lineTo(5, 5);
      ctx.lineTo(10, 6);
      ctx.stroke();

      // Tail feathers (stitched felt fan)
      ctx.fillStyle = this.style.dark;
      ctx.beginPath();
      ctx.moveTo(-14, -14);
      ctx.lineTo(-29, -22);
      ctx.lineTo(-26, -12);
      ctx.lineTo(-30, -7);
      ctx.lineTo(-13, -8);
      ctx.closePath();
      ctx.fill();

      // Plump felt bird body
      const grad = ctx.createRadialGradient(4, -22, 3, 0, -16, 22);
      grad.addColorStop(0, this.style.light);
      grad.addColorStop(0.6, this.style.body);
      grad.addColorStop(1, this.style.dark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(-1, -15, 19, 14.5, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Plump felt head
      ctx.beginPath();
      ctx.arc(10, -24, 11.5, 0, Math.PI * 2);
      ctx.fill();

      // Felt fiber overlay
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(-1, -15, 19, 14.5, -0.15, 0, Math.PI * 2);
      ctx.arc(10, -24, 11.5, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(-30, -40, 60, 50);
      ctx.restore();

      // Stitched wing (flaps when flying or hopping!)
      ctx.save();
      ctx.translate(-3, -16);
      const flapAngle = this.flying
        ? Math.sin(time * 24 + this.startX) * 0.72 - 0.35
        : -this.wingFlap * 0.55;
      ctx.rotate(flapAngle);
      ctx.fillStyle = this.style.wing;
      ctx.beginPath();
      ctx.ellipse(-3, 2, 13, 8, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 18, 10, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Orange felt beak
      ctx.fillStyle = '#e48d34';
      ctx.beginPath();
      ctx.moveTo(19, -27);
      ctx.lineTo(28, -23);
      ctx.lineTo(19, -19);
      ctx.closePath();
      ctx.fill();

      // Tiny glossy button eye
      ctx.fillStyle = '#1b110a';
      ctx.beginPath();
      ctx.arc(13.5, -26, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9ee';
      ctx.beginPath();
      ctx.arc(12.7, -26.8, 0.95, 0, Math.PI * 2);
      ctx.fill();

      // Soft warm blush dot
      ctx.fillStyle = 'rgba(236, 132, 118, 0.38)';
      ctx.beginPath();
      ctx.arc(11, -21, 3, 0, Math.PI * 2);
      ctx.fill();

      // Miniature wound wool yarn ball held in beak/thread (iconic detail from concept-muffler-v2.webp!)
      if (this.carriesYarn) {
        const yCol = M.YARN_COLORS[this.yarnColorIdx % M.YARN_COLORS.length];
        const yx = 26;
        const yy = this.flying ? -8 : -6;
        ctx.strokeStyle = yCol.light;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(24, -22);
        ctx.quadraticCurveTo(29, -15, yx, yy - 6);
        ctx.stroke();
        T.drawYarnBall(ctx, yx, yy, 11.5, yCol, this.yarnPattern, 0, false);
      }

      ctx.restore();
    }
  }

  // Sleeping Felt Mouse (moves onto the mossy hill crest at wrap 16, moves as scarf grows!)
  class FeltMouse {
    constructor() {
      this.active = false;
      this.x = 760;
      this.y = 615;
      this.targetX = 944;
      this.targetY = 594;
      this.scurrying = false;
      this.facing = 1;
      this.sleeping = true;
      this.earTwitch = 0;
      this.dreamTimer = 1.8;
      this.happyPop = 0;
    }

    spawnAt(x, y, tx, ty) {
      this.active = true;
      this.x = x;
      this.y = y;
      this.targetX = tx;
      this.targetY = ty;
      this.scurrying = true;
      this.sleeping = false;
    }

    moveTo(tx, ty) {
      if (!this.active) return;
      if (M.dist(this.targetX, this.targetY, tx, ty) < 35) return;
      this.targetX = tx;
      this.targetY = ty;
      this.scurrying = true;
      this.sleeping = false;
      this.facing = tx >= this.x ? 1 : -1;
    }

    twitch() {
      this.earTwitch = 1.0;
      this.happyPop = 0.8;
    }

    hitTest(wx, wy) {
      return this.active && M.dist(this.x, this.y - 14, wx, wy) < 38;
    }

    update(dt, world) {
      if (!this.active) return;

      if (this.scurrying) {
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const d = Math.hypot(dx, dy);
        if (d < 4) {
          this.x = this.targetX;
          this.y = this.targetY;
          this.scurrying = false;
          this.sleeping = true;
          this.facing = 1;
        } else {
          const speed = this.targetX > 1800 ? 290 : 145;
          this.x += (dx / d) * Math.min(d, speed * dt);
          this.y += (dy / d) * Math.min(d, speed * dt);
          this.facing = dx >= 0 ? 1 : -1;
        }
      } else {
        // Cozy warm sleep dream wool-puffs
        this.dreamTimer -= dt;
        if (this.dreamTimer <= 0) {
          this.dreamTimer = 2.6 + Math.random() * 2.2;
          if (world && world.spawnWoolPuff) {
            world.spawnWoolPuff(this.x + 14, this.y - 26, 'rgba(255, 246, 232, 0.72)');
          }
        }
      }

      this.earTwitch = Math.max(0, this.earTwitch - dt * 2.4);
      this.happyPop = Math.max(0, this.happyPop - dt * 2.8);
    }

    draw(ctx, time) {
      if (!this.active) return;
      const T = M.Textures;
      const breath = this.sleeping ? Math.sin(time * 2.1) * 1.8 : 0;
      const scurryBob = this.scurrying ? Math.abs(Math.sin(time * 16)) * 5 : 0;
      const pop = Math.sin(this.happyPop * Math.PI) * 7;

      ctx.save();
      ctx.translate(this.x, this.y - scurryBob - pop);
      ctx.scale(this.facing, 1);

      // Soft warm shadow on the knitted scarf
      ctx.fillStyle = 'rgba(34, 18, 10, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 4 + scurryBob * 0.3, 33, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curled rosy pink stitched mouse tail (just like concept-muffler-v2.webp!)
      ctx.strokeStyle = '#dfa3a3';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, -4);
      ctx.bezierCurveTo(-38, 6, -12, 12, 6, 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(130, 72, 72, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Curled plush grey felt body
      const bodyGrad = ctx.createRadialGradient(-8, -22, 4, -4, -14, 30);
      bodyGrad.addColorStop(0, '#cfc8c0');
      bodyGrad.addColorStop(0.58, '#b5ada5');
      bodyGrad.addColorStop(1, '#847c75');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(-6, -14 - breath * 0.4, 24, 17 + breath * 0.5, -0.08, 0, Math.PI * 2);
      ctx.fill();

      // Head tucked cozily forward
      ctx.beginPath();
      ctx.ellipse(16, -12, 16, 13.5, 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Felt fiber texture over mouse
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(-6, -14 - breath * 0.4, 24, 17 + breath * 0.5, -0.08, 0, Math.PI * 2);
      ctx.ellipse(16, -12, 16, 13.5, 0.14, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(-36, -38, 76, 48);
      ctx.restore();

      // Big round felt ears with rosy pink inner centers (signature concept-muffler-v2.webp look!)
      const twitchAng = Math.sin(time * 20) * this.earTwitch * 0.25;
      const ears = [
        { x: 6, y: -27, r: 10.5, ang: -0.25 + twitchAng },
        { x: 24, y: -24, r: 9.5, ang: 0.25 - twitchAng },
      ];
      for (const e of ears) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.ang);
        ctx.fillStyle = '#bfb7af';
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0aeac';
        ctx.beginPath();
        ctx.arc(0.5, 0.5, e.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Cozy tucked pink paw
      ctx.fillStyle = '#dcb0ae';
      ctx.beginPath();
      ctx.ellipse(8, -1, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes (closed happy curved stitch when napping, bright button eye when scurrying!)
      if (this.sleeping) {
        ctx.strokeStyle = '#2d231d';
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(13, -11, 3.8, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(23, -9, 3.4, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1b1410';
        ctx.beginPath();
        ctx.arc(20, -14, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(19.2, -14.8, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Little pink button nose + delicate thread whiskers
      ctx.fillStyle = '#dd989a';
      ctx.beginPath();
      ctx.arc(30, -8, 3.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(54, 42, 36, 0.65)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(27, -6);
      ctx.lineTo(39, -8);
      ctx.moveTo(27, -4);
      ctx.lineTo(38, -2);
      ctx.restore();
    }
  }

  // Playful Felt Cat that bats gently at the dangling scarf tassels without ever breaking them!
  class FeltCat {
    constructor() {
      this.active = false;
      this.x = 640;
      this.y = 740;
      this.facing = -1;
      this.batTimer = 2.2;
      this.batAnim = 0;
      this.pawTimer = 0;
      this.purrGlow = 0;
      this.climaxMode = false;
      this.climaxX = 2015;
      this.climaxY = 588;
    }

    spawnNear(x, y) {
      this.active = true;
      this.x = x;
      this.y = y;
    }

    pet() {
      this.purrGlow = 1.0;
      this.batAnim = 0.8;
    }

    hitTest(wx, wy) {
      return this.active && M.dist(this.x, this.y - 24, wx, wy) < 42;
    }

    update(dt, scarf, world) {
      if (!this.active) return;

      let targetX;
      let targetY;
      if (this.climaxMode) {
        targetX = this.climaxX;
        targetY = this.climaxY;
      } else {
        const tip = scarf.getTipPoint();
        // Position playfully right beside the scarf's dangling tassels!
        targetX = tip.x + tip.tx * 48;
        targetY = Math.min(770, tip.y + 34);
      }

      const dx = targetX - this.x;
      const dy = targetY - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        const spd = this.climaxMode ? 310 : 130;
        const step = Math.min(d, spd * dt);
        this.x += (dx / d) * step;
        this.y += (dy / d) * step;
        this.facing = dx >= 0 ? 1 : -1;

        // Leave cute fading pawprints in the snow as the cat trots!
        this.pawTimer -= dt;
        if (this.pawTimer <= 0 && world && world.addPawprint) {
          this.pawTimer = 0.36;
          world.addPawprint(this.x, this.y + 2);
        }
      } else if (!this.climaxMode) {
        const tip = scarf.getTipPoint();
        this.facing = tip.x >= this.x ? 1 : -1;
      }

      // Periodically bat playfully at the scarf tassels!
      this.batTimer -= dt;
      if (this.batTimer <= 0) {
        this.batTimer = 3.2 + Math.random() * 3.2;
        if (!this.climaxMode && d < 55) {
          this.batAnim = 1.0;
          scarf.kickTassel((Math.random() > 0.5 ? 1 : -1) * 5.2);
          if (world && world.spawnWoolPuff) {
            const tip = scarf.getTipPoint();
            world.spawnWoolPuff(tip.x + tip.tx * 18, tip.y, 'rgba(255, 238, 200, 0.72)');
          }
        } else if (this.climaxMode) {
          this.purrGlow = 0.8;
        }
      }

      this.batAnim = Math.max(0, this.batAnim - dt * 2.5);
      this.purrGlow = Math.max(0, this.purrGlow - dt * 1.4);
    }

    draw(ctx, time) {
      if (!this.active) return;
      const T = M.Textures;
      const breath = Math.sin(time * 2.5) * 1.4;
      const batSwipe = Math.sin(this.batAnim * Math.PI);

      ctx.save();
      ctx.translate(this.x, this.y);

      ctx.fillStyle = 'rgba(34, 18, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 32, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(this.facing, 1);

      // Curled swishing tabby tail
      const tailWag = Math.sin(time * 3.4) * 0.22;
      ctx.save();
      ctx.translate(-22, -16);
      ctx.rotate(tailWag);
      ctx.strokeStyle = '#c9763b';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-18, -12, -22, -34, -8, -42);
      ctx.stroke();
      ctx.restore();

      // Plump ginger-felt sitting cat body
      const bodyGrad = ctx.createRadialGradient(-4, -26, 4, -2, -18, 30);
      bodyGrad.addColorStop(0, '#eb9f5e');
      bodyGrad.addColorStop(0.6, '#d48242');
      bodyGrad.addColorStop(1, '#9d5522');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(-4, -18 - breath * 0.4, 24, 18, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Cream stitched chest patch
      ctx.fillStyle = '#f3e7d4';
      ctx.beginPath();
      ctx.ellipse(10, -14, 10, 12, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Felt cat head
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(12, -34 - breath * 0.5, 16, 0, Math.PI * 2);
      ctx.fill();

      // Felt texture overlay
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(-4, -18, 24, 18, -0.1, 0, Math.PI * 2);
      ctx.arc(12, -34, 16, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(-35, -55, 70, 60);
      // Warm tabby stripes
      ctx.strokeStyle = 'rgba(128, 60, 18, 0.48)';
      ctx.lineWidth = 3;
      for (let s = 0; s < 3; s++) {
        ctx.beginPath();
        ctx.moveTo(-14 + s * 8, -32);
        ctx.lineTo(-10 + s * 8, -20);
        ctx.stroke();
      }
      ctx.restore();

      // Pointy stitched felt ears
      const ears = [
        [2, -45, -4, -60, 11, -48],
        [14, -48, 22, -61, 25, -44],
      ];
      for (const [x1, y1, x2, y2, x3, y3] of ears) {
        ctx.fillStyle = '#d48242';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ebb2a8';
        ctx.beginPath();
        ctx.moveTo(x1 + 2, y1 - 1);
        ctx.lineTo(x2, y2 + 5);
        ctx.lineTo(x3 - 2, y3 - 1);
        ctx.closePath();
        ctx.fill();
      }

      // Playful paw reaching out to bat the scarf tassel!
      ctx.save();
      ctx.translate(16, -10);
      ctx.rotate(-batSwipe * 0.85);
      ctx.fillStyle = '#f3e7d4';
      ctx.beginPath();
      ctx.ellipse(8 + batSwipe * 8, 2 - batSwipe * 4, 9, 5.5, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Expressive emerald-amber button eyes (or happy curved eyes when purring!)
      if (this.purrGlow > 0.25 || this.climaxMode) {
        ctx.strokeStyle = '#2d1a0f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(8, -35, 3.6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(19, -35, 3.6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else {
        for (const ex of [8, 19]) {
          ctx.fillStyle = '#223d2a';
          ctx.beginPath();
          ctx.arc(ex, -35, 3.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff9ee';
          ctx.beginPath();
          ctx.arc(ex - 1, -36, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Little pink triangle nose & stitched whiskers
      ctx.fillStyle = '#e08d8d';
      ctx.beginPath();
      ctx.moveTo(12, -30);
      ctx.lineTo(16, -30);
      ctx.lineTo(14, -27.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(66, 36, 18, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(22, -29);
      ctx.lineTo(34, -31);
      ctx.moveTo(22, -27);
      ctx.lineTo(34, -26);
      ctx.moveTo(4, -29);
      ctx.lineTo(-7, -31);
      ctx.stroke();

      ctx.restore();
    }
  }

  // Felt Rabbit & Baby Fox who receive their own mini knitted scarves at milestones 26 & 32!
  class FeltWoodlandFriend {
    constructor(kind, homeX, homeY) {
      this.kind = kind; // 'rabbit' or 'fox'
      this.active = false;
      this.x = homeX;
      this.y = homeY;
      this.homeX = homeX;
      this.homeY = homeY;
      this.targetX = homeX;
      this.targetY = homeY;
      this.facing = -1;
      this.hasMiniScarf = false;
      this.scarfColors = [0, 1, 2];
      this.scarfGrow = 0;
      this.hopY = 0;
      this.hopVel = 0;
      this.playTimer = 2.0 + Math.random() * 2.5;
      this.climaxMode = false;
    }

    arrive(startX, startY, recentColorIndices) {
      this.active = true;
      this.x = startX;
      this.y = startY;
      this.targetX = this.homeX;
      this.targetY = this.homeY;
      this.scarfColors =
        recentColorIndices && recentColorIndices.length >= 2
          ? recentColorIndices.slice(-3)
          : [0, 1, 2];
      this.hasMiniScarf = true;
      this.scarfGrow = 0.01;
      this.hop(175);
    }

    hop(power) {
      this.hopVel = -(power || 155);
    }

    hitTest(wx, wy) {
      return this.active && M.dist(this.x, this.y - 26, wx, wy) < 42;
    }

    update(dt, otherFriend, world) {
      if (!this.active) return;

      if (this.hasMiniScarf && this.scarfGrow < 1) {
        this.scarfGrow = Math.min(1, this.scarfGrow + dt * 1.8);
      }

      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const spd = this.climaxMode ? 320 : 135;
        this.x += (dx / d) * Math.min(d, spd * dt);
        this.y += (dy / d) * Math.min(d, spd * dt);
        this.facing = dx >= 0 ? 1 : -1;
        if (this.hopY === 0 && this.hopVel === 0) {
          this.hop(115);
        }
      }

      if (this.hopY < 0 || this.hopVel < 0) {
        this.hopVel += 560 * dt;
        this.hopY += this.hopVel * dt;
        if (this.hopY > 0) {
          this.hopY = 0;
          this.hopVel = 0;
        }
      }

      // Playful interaction with partner friend!
      this.playTimer -= dt;
      if (this.playTimer <= 0) {
        this.playTimer = 3.2 + Math.random() * 3.5;
        this.hop(135);
        if (otherFriend && otherFriend.active && !this.climaxMode) {
          this.facing = otherFriend.x >= this.x ? 1 : -1;
          if (world && world.spawnHeartPuff) {
            world.spawnHeartPuff((this.x + otherFriend.x) * 0.5, Math.min(this.y, otherFriend.y) - 46);
          }
        }
      }
    }

    draw(ctx, time) {
      if (!this.active) return;
      const T = M.Textures;
      const breath = Math.sin(time * 2.4 + (this.kind === 'fox' ? 1.5 : 0)) * 1.4;

      ctx.save();
      ctx.translate(this.x, this.y + this.hopY);

      ctx.fillStyle = 'rgba(34, 18, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 4 - this.hopY * 0.4, 28, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(this.facing, 1);

      if (this.kind === 'rabbit') {
        // Fluffy cotton pom-pom tail
        ctx.fillStyle = '#fbf5ea';
        ctx.beginPath();
        ctx.arc(-21, -13, 9, 0, Math.PI * 2);
        ctx.fill();

        // Cream felt rabbit body
        const rg = ctx.createRadialGradient(-2, -24, 4, 0, -18, 28);
        rg.addColorStop(0, '#fbf5ea');
        rg.addColorStop(0.6, '#ece2d0');
        rg.addColorStop(1, '#c5b79f');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.ellipse(-2, -19 - breath * 0.4, 21, 18.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Head
        ctx.beginPath();
        ctx.arc(8, -38 - breath * 0.5, 14.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(-2, -19, 21, 18.5, 0, 0, Math.PI * 2);
        ctx.arc(8, -38, 14.5, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = T.feltPattern;
        ctx.fillRect(-30, -60, 62, 65);
        ctx.restore();

        // Long stitched felt rabbit ears!
        const earSway = Math.sin(time * 3.1) * 0.08 + (this.hopY < -4 ? -0.18 : 0);
        const ears = [
          { x: 2, y: -50, ang: -0.22 + earSway },
          { x: 11, y: -50, ang: 0.12 - earSway * 0.7 },
        ];
        for (const e of ears) {
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(e.ang);
          ctx.fillStyle = '#efe5d4';
          ctx.beginPath();
          ctx.ellipse(0, -15, 6.2, 18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e6b4b2';
          ctx.beginPath();
          ctx.ellipse(0.5, -14, 3.2, 12.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(110, 86, 64, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.ellipse(0, -15, 6.2, 18, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Button eye + rosy cheek + pink nose
        ctx.fillStyle = '#1e140e';
        ctx.beginPath();
        ctx.arc(14, -40, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(13.2, -40.8, 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(232, 134, 128, 0.36)';
        ctx.beginPath();
        ctx.arc(11, -34, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#df9498';
        ctx.beginPath();
        ctx.arc(21, -36, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Baby Fox! Big fluffy stitched tail with cream tip
        const tailSway = Math.sin(time * 2.8) * 0.14;
        ctx.save();
        ctx.translate(-16, -12);
        ctx.rotate(tailSway);
        ctx.fillStyle = '#cb6332';
        ctx.beginPath();
        ctx.ellipse(-14, -6, 19, 10, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5ebda';
        ctx.beginPath();
        ctx.ellipse(-27, -12, 8.5, 7, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Warm rust-orange felt fox body
        const fg = ctx.createRadialGradient(-2, -24, 4, 0, -18, 28);
        fg.addColorStop(0, '#e3804c');
        fg.addColorStop(0.6, '#c86030');
        fg.addColorStop(1, '#8c3b18');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(-2, -18 - breath * 0.4, 21, 16.5, -0.05, 0, Math.PI * 2);
        ctx.fill();

        // Cream chest bib
        ctx.fillStyle = '#f4ead8';
        ctx.beginPath();
        ctx.ellipse(9, -15, 10, 11, 0.1, 0, Math.PI * 2);
        ctx.fill();

        // Fox head with cute pointed snout
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-4, -44);
        ctx.quadraticCurveTo(10, -54, 22, -40);
        ctx.lineTo(30, -32);
        ctx.quadraticCurveTo(18, -22, 2, -26);
        ctx.quadraticCurveTo(-8, -34, -4, -44);
        ctx.closePath();
        ctx.fill();

        // Cream fox cheek tuft
        ctx.fillStyle = '#f4ead8';
        ctx.beginPath();
        ctx.ellipse(16, -30, 11, 6.5, -0.1, 0, Math.PI * 2);
        ctx.fill();

        // Felt pattern overlay
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(-2, -18, 21, 16.5, 0, 0, Math.PI * 2);
        ctx.arc(10, -37, 15, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = T.feltPattern;
        ctx.fillRect(-30, -55, 65, 60);
        ctx.restore();

        // Large triangular stitched fox ears with dark tips
        const foxEars = [
          [0, -45, -7, -64, 9, -49],
          [10, -48, 18, -65, 22, -44],
        ];
        for (const [x1, y1, x2, y2, x3, y3] of foxEars) {
          ctx.fillStyle = '#c86030';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#4a291a';
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo((x1 + x2) * 0.5, (y1 + y2) * 0.5);
          ctx.lineTo((x3 + x2) * 0.5, (y3 + y2) * 0.5);
          ctx.closePath();
          ctx.fill();
        }

        // Button eye + dark tiny fox nose
        ctx.fillStyle = '#1e140e';
        ctx.beginPath();
        ctx.arc(15, -39, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(14.2, -39.8, 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2d1a10';
        ctx.beginPath();
        ctx.arc(29, -32.5, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cozy Miniature Knitted Scarf matching player's recent yarn colors!
      if (this.hasMiniScarf) {
        const s = M.smoothstep(this.scarfGrow);
        const c0 = M.YARN_COLORS[this.scarfColors[0] % M.YARN_COLORS.length];
        const c1 = M.YARN_COLORS[(this.scarfColors[1] ?? 1) % M.YARN_COLORS.length];
        const c2 = M.YARN_COLORS[(this.scarfColors[2] ?? 2) % M.YARN_COLORS.length];

        ctx.save();
        ctx.translate(6, -26);
        ctx.scale(s, s);

        // Trailing mini scarf end fluttering softly
        const flutter = Math.sin(time * 4.2) * 3;
        ctx.strokeStyle = c0.base;
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-6, 1);
        ctx.quadraticCurveTo(-18, 6 + flutter, -26, 14 + flutter);
        ctx.stroke();
        ctx.strokeStyle = c1.light;
        ctx.lineWidth = 4;
        ctx.setLineDash([4, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Cozy neck collar coil
        ctx.fillStyle = c0.base;
        ctx.beginPath();
        ctx.roundRect(-15, -4, 30, 9.5, 4.8);
        ctx.fill();
        ctx.fillStyle = c1.light;
        ctx.fillRect(-5, -4, 9, 9.5);
        ctx.fillStyle = c2.base;
        ctx.fillRect(6, -4, 7, 9.5);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  // Felt Duck Family (swims in brook, then crosses the knitted scarf bridge at 40 wraps!)
  class FeltDuckFamily {
    constructor() {
      this.bridgeBuilt = false;
      this.climaxMode = false;
      this.phase = 0;
      this.ducks = [
        { scale: 1.0, offset: 0, x: 1710, y: 695, bob: 0, facing: 1 },
        { scale: 0.56, offset: 0.1, x: 1665, y: 706, bob: 1.4, facing: 1 },
        { scale: 0.54, offset: 0.19, x: 1632, y: 710, bob: 2.8, facing: 1 },
        { scale: 0.52, offset: 0.28, x: 1600, y: 714, bob: 4.1, facing: 1 },
      ];
      this.quackBounce = 0;
    }

    onBridgeReady() {
      if (this.bridgeBuilt) return;
      this.bridgeBuilt = true;
      this.phase = 0;
      this.quackBounce = 1.0;
    }

    triggerQuack() {
      this.quackBounce = 1.0;
    }

    hitTest(wx, wy) {
      for (const d of this.ducks) {
        if (M.dist(d.x, d.y - 14 * d.scale, wx, wy) < 34 * d.scale + 10) return true;
      }
      return false;
    }

    update(dt, scarf, world) {
      this.quackBounce = Math.max(0, this.quackBounce - dt * 2.2);

      if (this.climaxMode) {
        // Waddle warmly over to the lower-right heart arc for the grand gathering!
        const targets = [
          { x: 2305, y: 668 },
          { x: 2348, y: 644 },
          { x: 2374, y: 618 },
          { x: 2394, y: 590 },
        ];
        for (let i = 0; i < this.ducks.length; i++) {
          const d = this.ducks[i];
          const tg = targets[i];
          const dx = tg.x - d.x;
          const dy = tg.y - d.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 3) {
            const spd = 290 - i * 12;
            d.x += (dx / dist) * Math.min(dist, spd * dt);
            d.y += (dy / dist) * Math.min(dist, spd * dt);
            d.facing = dx >= 0 ? 1 : -1;
          } else {
            d.facing = -1;
          }
        }
        return;
      }

      if (!this.bridgeBuilt) {
        // Swim peacefully back and forth in the sparkling icy brook!
        this.phase += dt * 0.24;
        for (let i = 0; i < this.ducks.length; i++) {
          const d = this.ducks[i];
          const t = this.phase - d.offset * 1.4;
          const nx = M.WORLD.brookX + 125 + Math.sin(t) * 62;
          const ny = 708 + Math.cos(t * 2) * 18 + i * 5;
          d.facing = nx >= d.x ? 1 : -1;
          d.x = nx;
          d.y = ny;
        }
      } else {
        // Joyfully waddle back and forth across the knitted scarf bridge!
        this.phase += dt * 0.22;
        const bStart = scarf.milestoneArc.bridgeStart;
        const bEnd = scarf.milestoneArc.bridgeEnd;
        for (let i = 0; i < this.ducks.length; i++) {
          const d = this.ducks[i];
          const wave = (Math.sin(this.phase - d.offset * 1.6) + 1) * 0.5;
          const arc = M.lerp(bStart - 15, bEnd + 15, wave);
          const pt = scarf.sampleAtArc(M.clamp(arc, 0, scarf.getCurrentArcLength()));
          const tx = pt.x;
          const ty = pt.y - 14 * d.scale;
          d.facing = tx >= d.x ? 1 : -1;
          d.x = M.lerp(d.x, tx, dt * 4.5);
          d.y = M.lerp(d.y, ty, dt * 4.5);
        }
      }
    }

    draw(ctx, time) {
      const T = M.Textures;
      for (let i = this.ducks.length - 1; i >= 0; i--) {
        const d = this.ducks[i];
        const isMama = i === 0;
        const waddle = Math.sin(time * (this.bridgeBuilt ? 9.5 : 3.2) + d.bob) * (this.bridgeBuilt ? 2.8 : 1.5);
        const hop = Math.sin(this.quackBounce * Math.PI) * 10 * d.scale;

        ctx.save();
        ctx.translate(d.x, d.y + waddle * 0.5 - hop);
        ctx.scale(d.facing * d.scale, d.scale);

        // Water ripple or shadow on bridge
        if (!this.bridgeBuilt && !this.climaxMode) {
          ctx.strokeStyle = 'rgba(230, 245, 255, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 4, 24 + Math.sin(time * 4 + i) * 3, 6, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(34, 18, 10, 0.25)';
          ctx.beginPath();
          ctx.ellipse(0, 4, 20, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Cute webbed orange felt feet on the knitted bridge
          ctx.fillStyle = '#e07a2c';
          ctx.beginPath();
          ctx.ellipse(-5, 3 + waddle * 0.4, 6, 2.8, 0, 0, Math.PI * 2);
          ctx.ellipse(6, 3 - waddle * 0.4, 6, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Plump felt duck body
        const grad = ctx.createRadialGradient(2, -16, 3, 0, -12, 24);
        if (isMama) {
          grad.addColorStop(0, '#f8eed8');
          grad.addColorStop(0.6, '#e5d1a6');
          grad.addColorStop(1, '#b89c6a');
        } else {
          grad.addColorStop(0, '#fae082');
          grad.addColorStop(0.6, '#e5b843');
          grad.addColorStop(1, '#b3811b');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(-2, -12, 21, 13, -0.08, 0, Math.PI * 2);
        ctx.fill();
        // Little upturned tail
        ctx.beginPath();
        ctx.moveTo(-18, -14);
        ctx.lineTo(-28, -22);
        ctx.lineTo(-20, -6);
        ctx.closePath();
        ctx.fill();
        // Neck & head
        ctx.beginPath();
        ctx.arc(14, -26, 11.5, 0, Math.PI * 2);
        ctx.fill();

        // Felt pattern overlay
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(-2, -12, 21, 13, -0.08, 0, Math.PI * 2);
        ctx.arc(14, -26, 11.5, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = T.feltPattern;
        ctx.fillRect(-30, -40, 60, 46);
        ctx.restore();

        // Stitched wing
        ctx.fillStyle = isMama ? '#d5bd8c' : '#d6a432';
        ctx.beginPath();
        ctx.ellipse(-3, -12, 12, 7.5, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(72, 46, 20, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Orange felt duck bill
        ctx.fillStyle = '#e47d2a';
        ctx.beginPath();
        ctx.ellipse(27, -24, 7.5, 3.8, 0.08, 0, Math.PI * 2);
        ctx.fill();

        // Button eye
        ctx.fillStyle = '#1b110a';
        ctx.beginPath();
        ctx.arc(17, -28, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(16.2, -28.8, 0.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }
  }

  // Master Ensemble Manager — orchestrates milestones & inter-animal reactions!
  class AnimalEnsemble {
    constructor() {
      this.birds = [];
      this.mouse = new FeltMouse();
      this.cat = new FeltCat();
      this.rabbit = new FeltWoodlandFriend('rabbit', 1345, 650);
      this.fox = new FeltWoodlandFriend('fox', 1485, 605);
      this.ducks = new FeltDuckFamily();
      this.climaxTriggered = false;
      this.triggered = {
        bird1: false,
        bird2: false,
        cat: false,
        mouse: false,
        bird3: false,
        rabbit: false,
        fox: false,
        bird4: false,
        bridge: false,
        climax: false,
      };
    }

    // Spawn a special delivery bird on long-press (carries new pattern yarn ball!)
    summonDeliveryBird(targetX, targetY, colorIdx, nextPattern, onArrive) {
      const bird = new FeltBird(this.birds.length, targetX - 380, Math.max(90, targetY - 240), null, true);
      bird.isDelivery = true;
      bird.yarnColorIdx = colorIdx;
      bird.yarnPattern = nextPattern;
      bird.flyTo(targetX, targetY);
      bird.onDeliver = (b) => {
        if (onArrive) onArrive(b);
        // After delivering, perch cheerfully on the scarf!
        b.isDelivery = false;
        b.targetArc = 90 + Math.random() * 260;
      };
      // Cap total perched birds softly so screen stays richly composed without clutter
      if (this.birds.length >= 9) {
        this.birds.shift();
      }
      this.birds.push(bird);
      return bird;
    }

    onWrapAdded(wrapCount, scarf, sound, world) {
      const recentColors = scarf.wraps.slice(-3).map((w) => w.colorIdx);

      // Existing birds help knit happily whenever a wrap is added!
      for (const b of this.birds) {
        if (!b.flying) b.helpKnit();
      }

      // Milestone: 8 wraps — First little blue felt bird flies in carrying cream yarn!
      if (wrapCount >= M.MILESTONES.FIRST_BIRD && !this.triggered.bird1) {
        this.triggered.bird1 = true;
        const pt = scarf.sampleAtArc(scarf.milestoneArc.birdPerch);
        const b = new FeltBird(0, pt.x + 360, 120, scarf.milestoneArc.birdPerch, true);
        b.flyTo(pt.x, pt.y - 18);
        this.birds.push(b);
        sound.playBirdChirp(1.0);
        sound.playMilestoneFanfare(1);
        world.spawnMilestoneBurst(pt.x, pt.y - 24);
      }

      // Companion yellow bird arrives at wrap 11 (mirroring concept-muffler-v2.webp's blue + yellow pair!)
      if (wrapCount >= 11 && !this.triggered.bird2) {
        this.triggered.bird2 = true;
        const arc = scarf.milestoneArc.birdPerch + 125;
        const pt = scarf.sampleAtArc(Math.min(arc, scarf.getCurrentArcLength() - 25));
        const b = new FeltBird(1, pt.x + 380, 145, arc, true);
        b.flyTo(pt.x, pt.y - 18);
        this.birds.push(b);
        sound.playBirdChirp(1.16);
      }

      // Playful felt cat appears at wrap 12 near the scarf's dangling tassels!
      if (wrapCount >= M.MILESTONES.CAT_APPEAR && !this.triggered.cat) {
        this.triggered.cat = true;
        const tip = scarf.getTipPoint();
        this.cat.spawnNear(tip.x + 170, 765);
        sound.playCatPurr();
      }

      // Milestone: 16 wraps — Scarf reaches the mossy hill & Sleeping Felt Mouse moves in!
      if (wrapCount >= M.MILESTONES.MOUSE_HILL && !this.triggered.mouse) {
        this.triggered.mouse = true;
        const pt = scarf.sampleAtArc(scarf.milestoneArc.mouseHill);
        this.mouse.spawnAt(pt.x + 180, pt.y + 70, pt.x, pt.y - 14);
        sound.playMouseSqueak();
        sound.playMilestoneFanfare(2);
        world.spawnMilestoneBurst(pt.x, pt.y - 20);
      }

      // Crimson bird arrives at wrap 20 (completing the iconic trio from concept-muffler-v2.webp!)
      if (wrapCount >= 20 && !this.triggered.bird3) {
        this.triggered.bird3 = true;
        const arc = scarf.milestoneArc.mouseHill + 165;
        const pt = scarf.sampleAtArc(Math.min(arc, scarf.getCurrentArcLength() - 25));
        const b = new FeltBird(2, pt.x + 350, 130, arc, true);
        b.flyTo(pt.x, pt.y - 18);
        this.birds.push(b);
        sound.playBirdChirp(0.92);
      }

      // Mouse moves along with the growing scarf at intermediate checkpoints!
      if (this.mouse.active && wrapCount === 28) {
        const pt = scarf.sampleAtArc(scarf.milestoneArc.rabbitGrove - 55);
        this.mouse.moveTo(pt.x, pt.y - 14);
        sound.playMouseSqueak();
      } else if (this.mouse.active && wrapCount === 43) {
        const pt = scarf.sampleAtArc(scarf.milestoneArc.bridgeEnd + 55);
        this.mouse.moveTo(pt.x, pt.y - 14);
        sound.playMouseSqueak();
      }

      // Milestone: 26 wraps — Felt Rabbit hops out & receives its own mini knitted scarf!
      if (wrapCount >= M.MILESTONES.RABBIT_SCARF && !this.triggered.rabbit) {
        this.triggered.rabbit = true;
        const pt = scarf.sampleAtArc(scarf.milestoneArc.rabbitGrove);
        this.rabbit.homeX = pt.x - 10;
        this.rabbit.homeY = pt.y + 38;
        this.rabbit.arrive(pt.x + 180, pt.y + 95, recentColors);
        sound.playHopChime(false);
        sound.playMilestoneFanfare(3);
        world.spawnMilestoneBurst(this.rabbit.homeX, this.rabbit.homeY - 30);
      }

      // Baby Fox arrives at wrap 32 & receives its own matching mini scarf too!
      if (wrapCount >= M.MILESTONES.FOX_SCARF && !this.triggered.fox) {
        this.triggered.fox = true;
        const pt = scarf.sampleAtArc(scarf.milestoneArc.foxBank);
        this.fox.homeX = pt.x - 18;
        this.fox.homeY = pt.y + 36;
        this.fox.arrive(pt.x + 160, pt.y - 75, recentColors);
        sound.playHopChime(true);
        world.spawnMilestoneBurst(this.fox.homeX, this.fox.homeY - 30);
      }

      // Sage bird joins at wrap 36
      if (wrapCount >= 36 && !this.triggered.bird4) {
        this.triggered.bird4 = true;
        const pt = scarf.sampleAtArc(scarf.milestoneArc.bridgeStart);
        const b = new FeltBird(3, pt.x + 320, 120, scarf.milestoneArc.bridgeStart, true);
        b.flyTo(pt.x, pt.y - 18);
        this.birds.push(b);
        sound.playBirdChirp(1.24);
      }

      // Milestone: 40 wraps — Scarf completes the Brook Bridge & Duck family crosses!
      if (wrapCount >= M.MILESTONES.BROOK_BRIDGE && !this.triggered.bridge) {
        this.triggered.bridge = true;
        this.ducks.onBridgeReady();
        sound.playDuckQuack(false);
        setTimeout(() => sound.playDuckQuack(true), 240);
        sound.playMilestoneFanfare(4);
        const pt = scarf.sampleAtArc(scarf.milestoneArc.bridgeMid);
        world.spawnMilestoneBurst(pt.x, pt.y - 28);
      }

      // Milestone: 55 wraps — GRAND CLIMAX! Deep winter hearth glow & EVERYONE gathers on the Giant Knitted Heart!
      if (wrapCount >= M.MILESTONES.CLIMAX_HEARTH && !this.triggered.climax) {
        this.triggered.climax = true;
        this.climaxTriggered = true;

        // Place Mouse snugly right in the heart's warm center!
        this.mouse.moveTo(M.WORLD.heartCenterX, M.WORLD.heartCenterY + 12);

        // Place Rabbit & Baby Fox cozily side-by-side on the heart's upper-left & upper-right crests!
        this.rabbit.climaxMode = true;
        this.rabbit.targetX = M.WORLD.heartCenterX - 110;
        this.rabbit.targetY = M.WORLD.heartCenterY - 82;

        this.fox.climaxMode = true;
        this.fox.targetX = M.WORLD.heartCenterX + 108;
        this.fox.targetY = M.WORLD.heartCenterY - 80;

        // Cat curls up warmly on the heart's left lobe!
        this.cat.climaxMode = true;
        this.cat.climaxX = M.WORLD.heartCenterX - 178;
        this.cat.climaxY = M.WORLD.heartCenterY + 38;

        // Ducks nestle along the lower-right heart arc!
        this.ducks.climaxMode = true;

        // Birds perch like a joyous winter choir around the top cleft & rim of the Giant Heart!
        const heartSlots = [
          { x: M.WORLD.heartCenterX, y: M.WORLD.heartCenterY - 78 },
          { x: M.WORLD.heartCenterX - 165, y: M.WORLD.heartCenterY - 52 },
          { x: M.WORLD.heartCenterX + 168, y: M.WORLD.heartCenterY - 50 },
          { x: M.WORLD.heartCenterX - 95, y: M.WORLD.heartCenterY + 115 },
          { x: M.WORLD.heartCenterX + 95, y: M.WORLD.heartCenterY + 115 },
        ];
        this.birds.forEach((b, i) => {
          const slot = heartSlots[i % heartSlots.length];
          b.climaxSlot = {
            x: slot.x + (i >= heartSlots.length ? (i % 2 === 0 ? 22 : -22) : 0),
            y: slot.y,
          };
          b.flyTo(b.climaxSlot.x, b.climaxSlot.y);
        });

        sound.playMilestoneFanfare(5);
        setTimeout(() => sound.playBirdChirp(1.08), 320);
        setTimeout(() => sound.playDuckQuack(false), 620);
        world.spawnHeartClimaxCelebration(M.WORLD.heartCenterX, M.WORLD.heartCenterY);
      }
    }

    handleTap(wx, wy, sound, world) {
      for (const b of this.birds) {
        if (b.hitTest(wx, wy)) {
          b.hop(150);
          sound.playBirdChirp(0.92 + Math.random() * 0.25);
          world.spawnNoteSpark(b.x, b.y - 32, b.style.light);
          // Nearby mouse twitches its ear in response!
          if (this.mouse.active && M.dist(b.x, b.y, this.mouse.x, this.mouse.y) < 260) {
            this.mouse.twitch();
          }
          return true;
        }
      }
      if (this.mouse.hitTest(wx, wy)) {
        this.mouse.twitch();
        sound.playMouseSqueak();
        world.spawnWoolPuff(this.mouse.x, this.mouse.y - 26, 'rgba(255, 240, 224, 0.85)');
        return true;
      }
      if (this.cat.hitTest(wx, wy)) {
        this.cat.pet();
        sound.playCatPurr();
        world.spawnHeartPuff(this.cat.x, this.cat.y - 48);
        return true;
      }
      if (this.rabbit.hitTest(wx, wy)) {
        this.rabbit.hop(185);
        sound.playHopChime(false);
        world.spawnHeartPuff(this.rabbit.x, this.rabbit.y - 52);
        if (this.fox.active) this.fox.hop(145);
        return true;
      }
      if (this.fox.hitTest(wx, wy)) {
        this.fox.hop(185);
        sound.playHopChime(true);
        world.spawnHeartPuff(this.fox.x, this.fox.y - 52);
        if (this.rabbit.active) this.rabbit.hop(145);
        return true;
      }
      if (this.ducks.hitTest(wx, wy)) {
        this.ducks.triggerQuack();
        sound.playDuckQuack(false);
        world.spawnNoteSpark(this.ducks.ducks[0].x, this.ducks.ducks[0].y - 36, '#fae082');
        return true;
      }
      return false;
    }

    update(dt, scarf, world, time) {
      for (const b of this.birds) b.update(dt, scarf, world, time);
      this.mouse.update(dt, world);
      this.cat.update(dt, scarf, world);
      this.rabbit.update(dt, this.fox, world);
      this.fox.update(dt, this.rabbit, world);
      this.ducks.update(dt, scarf, world);
    }

    draw(ctx, time) {
      // Draw in gentle back-to-front visual depth
      this.ducks.draw(ctx, time);
      this.rabbit.draw(ctx, time);
      this.fox.draw(ctx, time);
      this.mouse.draw(ctx, time);
      this.cat.draw(ctx, time);
      for (const b of this.birds) b.draw(ctx, time);
    }
  }

  M.AnimalEnsemble = AnimalEnsemble;
})(window);
