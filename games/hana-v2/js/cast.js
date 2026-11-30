(function () {
  const Hana = (window.Hana = window.Hana || {});
  const M = Hana.Math;

  class Cast {
    constructor(world, audio) {
      this.world = world;
      this.audio = audio;
      this.rng = M.mulberry32(99123);

      // 1. White Clay Bunny (Hero companion on left earth mound)
      this.bunny = {
        x: -215,
        baseX: -215,
        hopY: 0,
        hopVel: 0,
        joyTimer: 0,
        earWiggle: 0,
        sleepBlend: 0,
        lookAtBee: 0,
        greetTimer: 0,
        dreamTimer: 0,
        idleHopTimer: 5.5,
      };

      // 2. Brown Clay Mole (Right earth mound burrow)
      this.mole = {
        x: 228,
        peek: 0.52,          // 0.15 tucked in burrow .. 1.0 popped out joyfully!
        targetPeek: 0.52,
        happyTimer: 0,
        wigglePhase: 0,
        idleTimer: 4.0,
      };

      // 3. Clay Honeybees (start with 2, grow to 11 as flowers & beehive develop!)
      this.bees = [];
      for (let i = 0; i < 2; i++) {
        this._spawnBee();
      }

      // 4. Clay Ladybug (slowly climbs the stem & rests on flowers!)
      this.ladybug = {
        y: 62,
        side: 1,
        x: 34,
        targetY: 110,
        state: 'climb', // 'climb' | 'rest' | 'flutter'
        stateTimer: 3.5,
        restFlowerId: -1,
        flutterX: 34,
        flutterY: 62,
        flutterT: 0,
        wingOpen: false,
        angle: 0,
        wiggle: 0,
      };

      // 5. Clay Parent Bird & 3 Baby Chicks (18 flowers -> nest+eggs, 45 flowers -> chicks hatch!)
      this.bird = {
        active: false,
        state: 'perch', // 'perch' | 'forage_out' | 'forage_return' | 'feed'
        stateTimer: 4,
        x: 68,
        y: 535,
        facing: -1,
        carryingBerry: false,
        hopOffset: 0,
        wingSpread: false,
        chicks: [
          { bobPhase: 0, openTimer: 0, jump: 0 },
          { bobPhase: 2.1, openTimer: 0, jump: 0 },
          { bobPhase: 4.2, openTimer: 0, jump: 0 },
        ],
      };
    }

    _spawnBee() {
      const i = this.bees.length;
      const startX = (i % 2 === 0 ? -1 : 1) * (150 + this.rng() * 140);
      const startY = 120 + this.rng() * 200;
      this.bees.push({
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        targetX: startX,
        targetY: startY,
        targetFlowerId: -1,
        mode: 'forage', // 'forage' | 'hive' | 'play_bunny' | 'play_ladybug'
        timer: 1 + this.rng() * 2.5,
        phase: this.rng() * Math.PI * 2,
        facing: 1,
        scale: 0.78 + this.rng() * 0.28,
      });
    }

    // Called whenever a new flower blooms!
    onFlowerBloomed(flower) {
      const isNight = this.world.stageName === 'night';
      // Bunny celebrates joyfully when awake!
      if (!isNight) {
        this.bunny.hopVel = 240;
        this.bunny.joyTimer = 1.6;
        this.bunny.earWiggle = 1.0;
        const pos = this.getBunnyWorldPos();
        this.world.spawnCharacterReaction(pos.x, pos.y + 42, [252, 186, 198]);
      } else {
        // Sleeping bunny gently twitches its ear with a happy dream sparkle
        this.bunny.earWiggle = 0.6;
      }

      // Mole peeks up happily to admire the new bloom
      if (!isNight) {
        this.mole.targetPeek = 0.78;
        this.mole.happyTimer = Math.max(this.mole.happyTimer, 1.1);
      }

      // Scale bee population smoothly with flower count (2 -> 11 bees!)
      const desiredBees = Math.min(11, 2 + Math.floor(this.world.flowers.length / 5));
      while (this.bees.length < desiredBees) {
        this._spawnBee();
      }
      // Send one bee immediately to visit the newly bloomed flower!
      if (this.bees.length > 0) {
        const bee = this.bees[this.world.flowers.length % this.bees.length];
        bee.mode = 'forage';
        bee.targetFlowerId = flower.id;
        bee.timer = 2.6;
      }
    }

    // Called continuously while player strokes the brown clay earth mound
    onSoilStroked(worldX) {
      this.mole.targetPeek = 1.0;
      this.mole.happyTimer = 1.8;
      // Bunny notices happy mole & greets! (Cross-character interaction!)
      if (this.world.stageName !== 'night' && this.bunny.greetTimer <= 0) {
        this.bunny.greetTimer = 2.0;
        this.bunny.earWiggle = 0.9;
      }
      if (Math.abs(worldX - this.mole.x) < 160 && this.rng() < 0.08) {
        const mp = this.getMoleWorldPos();
        this.world.spawnCharacterReaction(mp.x, mp.y + 28, [252, 168, 174]);
        if (this.audio) this.audio.playMoleGiggle();
      }
    }

    // Direct tap reaction on bunny or mole (always delightful!)
    tryTapCharacter(worldX, worldY) {
      const bp = this.getBunnyWorldPos();
      if (Math.hypot(worldX - bp.x, worldY - (bp.y + 42)) < 75) {
        if (this.world.stageName === 'night') {
          this.bunny.earWiggle = 1.0;
          this.world.spawnCharacterReaction(bp.x, bp.y + 48, [255, 240, 172]);
        } else {
          this.bunny.hopVel = 290;
          this.bunny.joyTimer = 2.0;
          this.bunny.earWiggle = 1.0;
          this.world.spawnCharacterReaction(bp.x, bp.y + 58, [252, 176, 194]);
          if (this.audio) this.audio.playBunnyHop();
        }
        return true;
      }
      const mp = this.getMoleWorldPos();
      if (Math.hypot(worldX - mp.x, worldY - (mp.y + 24)) < 72) {
        this.mole.targetPeek = 1.0;
        this.mole.happyTimer = 2.2;
        this.world.spawnCharacterReaction(mp.x, mp.y + 38, [252, 168, 174]);
        if (this.audio) this.audio.playMoleGiggle();
        return true;
      }
      return false;
    }

    getBunnyWorldPos() {
      const moundY = this.world.getMoundY(this.bunny.x);
      return { x: this.bunny.x, y: moundY + this.bunny.hopY };
    }

    getMoleWorldPos() {
      const moundY = this.world.getMoundY(this.mole.x);
      return { x: this.mole.x, y: moundY - 12 };
    }

    getNestWorldPos() {
      const ny = this.world.milestones.birdNest.y;
      const sp = this.world.getStemPoint(ny);
      return { x: sp.x + 104, y: ny };
    }

    update(dt) {
      const w = this.world;
      const isNight = w.stageName === 'night' || w.theme.nightFactor > 0.6;

      this._updateBunny(dt, isNight);
      this._updateMole(dt, isNight);
      this._updateBees(dt, isNight);
      this._updateLadybug(dt);
      this._updateBirdAndChicks(dt, isNight);
    }

    _updateBunny(dt, isNight) {
      const b = this.bunny;
      const targetSleep = isNight ? 1 : 0;
      b.sleepBlend = M.lerp(b.sleepBlend, targetSleep, 1 - Math.exp(-dt * 2.2));

      if (b.joyTimer > 0) b.joyTimer = Math.max(0, b.joyTimer - dt);
      if (b.earWiggle > 0) b.earWiggle = Math.max(0, b.earWiggle - dt * 0.9);
      if (b.lookAtBee > 0) b.lookAtBee = Math.max(0, b.lookAtBee - dt);
      if (b.greetTimer > 0) b.greetTimer = Math.max(0, b.greetTimer - dt);

      // Hop physics
      if (b.hopY > 0 || b.hopVel > 0) {
        b.hopY += b.hopVel * dt;
        b.hopVel -= 820 * dt;
        if (b.hopY <= 0) {
          b.hopY = 0;
          b.hopVel = 0;
        }
      }

      if (isNight) {
        // Peaceful sleeping dream sparkles (no letters/Zzz!)
        b.dreamTimer -= dt;
        if (b.dreamTimer <= 0) {
          b.dreamTimer = 2.6 + this.rng() * 1.8;
          const pos = this.getBunnyWorldPos();
          this.world.particles.push({
            kind: 'dreamStar',
            x: pos.x + 18,
            y: pos.y + 42,
            vx: 8 + this.rng() * 10,
            vy: 24 + this.rng() * 14,
            size: 6 + this.rng() * 4,
            life: 1,
            decay: 0.42,
            color: [255, 240, 178],
          });
        }
      } else {
        // Spontaneous cheerful hops even when idle (living world!)
        b.idleHopTimer -= dt;
        if (b.idleHopTimer <= 0) {
          b.idleHopTimer = 5.5 + this.rng() * 6.5;
          b.hopVel = 180;
          b.earWiggle = 0.85;
          // Cross-character greeting: bunny hops and mole pops up to wave!
          this.mole.targetPeek = 0.86;
          this.mole.happyTimer = 1.6;
        }
        // Happy wiggle in gentle rain
        if (this.world.rain.active && b.hopY === 0 && this.rng() < dt * 0.9) {
          b.hopVel = 150;
          b.earWiggle = 1.0;
        }
      }
    }

    _updateMole(dt, isNight) {
      const m = this.mole;
      m.wigglePhase += dt * (m.happyTimer > 0 ? 11 : 3.2);
      if (m.happyTimer > 0) {
        m.happyTimer = Math.max(0, m.happyTimer - dt);
      } else {
        m.idleTimer -= dt;
        if (m.idleTimer <= 0) {
          m.idleTimer = 3.8 + this.rng() * 4.5;
          if (isNight) {
            m.targetPeek = 0.28 + this.rng() * 0.14;
          } else {
            m.targetPeek = this.rng() < 0.65 ? 0.78 : 0.44;
            // When mole pops out on its own, bunny notices & wiggles ears!
            if (m.targetPeek > 0.7 && this.bunny.sleepBlend < 0.3) {
              this.bunny.greetTimer = 1.5;
              this.bunny.earWiggle = 0.8;
            }
          }
        }
      }
      m.peek = M.lerp(m.peek, m.targetPeek, 1 - Math.exp(-dt * 4.8));
    }

    _updateBees(dt, isNight) {
      const w = this.world;
      const flowers = w.flowers;
      const hiveUnlocked = w.milestones.beehive.unlocked;
      const hiveSp = w.getStemPoint(w.milestones.beehive.y);
      const hiveX = hiveSp.x - 98;
      const hiveY = w.milestones.beehive.y;
      const bunnyPos = this.getBunnyWorldPos();

      for (let i = 0; i < this.bees.length; i++) {
        const bee = this.bees[i];
        bee.phase += dt * 6.5;
        bee.timer -= dt;

        if (bee.timer <= 0) {
          // Pick next lively target (flower, beehive, bunny greeting, ladybug greeting, or cloud meadow!)
          const roll = this.rng();
          if (w.rain.active && hiveUnlocked) {
            bee.mode = 'hive';
            bee.timer = 1.8;
          } else if (hiveUnlocked && roll < 0.24) {
            bee.mode = 'hive';
            bee.timer = 2.0 + this.rng() * 2.0;
          } else if (!isNight && roll < 0.34) {
            // Playfully circle near bunny's nose! (Cross-character interaction!)
            bee.mode = 'play_bunny';
            bee.timer = 2.4 + this.rng() * 1.6;
          } else if (roll < 0.43) {
            // Playfully buzz around the ladybug!
            bee.mode = 'play_ladybug';
            bee.timer = 2.2 + this.rng() * 1.4;
          } else if (w.milestones.cloudMeadow.unlocked && roll < 0.62) {
            bee.mode = 'cloud_meadow';
            const mf = w.cloudMeadowFlowers[(this.rng() * w.cloudMeadowFlowers.length) | 0];
            bee.targetX = mf.x + (this.rng() - 0.5) * 40;
            bee.targetY = mf.y + 24 + this.rng() * 32;
            bee.timer = 2.8 + this.rng() * 2.2;
          } else if (flowers.length > 0) {
            bee.mode = 'forage';
            const f = flowers[(this.rng() * flowers.length) | 0];
            bee.targetFlowerId = f.id;
            bee.timer = 2.2 + this.rng() * 2.6;
          }
        }

        if (bee.mode === 'hive') {
          bee.targetX = hiveX + Math.cos(bee.phase * 0.5) * 34;
          bee.targetY = hiveY + Math.sin(bee.phase * 0.7) * 24;
        } else if (bee.mode === 'play_bunny') {
          bee.targetX = bunnyPos.x + 58 + Math.cos(bee.phase * 0.6) * 28;
          bee.targetY = bunnyPos.y + 82 + Math.sin(bee.phase * 0.9) * 20;
          if (Math.hypot(bee.x - bunnyPos.x, bee.y - (bunnyPos.y + 60)) < 115) {
            this.bunny.lookAtBee = 0.8;
            this.bunny.earWiggle = Math.max(this.bunny.earWiggle, 0.45);
          }
        } else if (bee.mode === 'play_ladybug') {
          bee.targetX = this.ladybug.x + Math.cos(bee.phase * 0.8) * 44;
          bee.targetY = this.ladybug.y + 22 + Math.sin(bee.phase) * 24;
          if (Math.hypot(bee.x - this.ladybug.x, bee.y - this.ladybug.y) < 70) {
            this.ladybug.wiggle = 1.0;
          }
        } else if (bee.mode === 'forage' && flowers[bee.targetFlowerId]) {
          const f = flowers[bee.targetFlowerId];
          const fp = w.getFlowerWorldPos(f);
          bee.targetX = fp.x + Math.cos(bee.phase * 0.55) * 38;
          bee.targetY = fp.y + 16 + Math.sin(bee.phase * 0.8) * 24;
          // Visiting bee gently wiggles the flower!
          if (Math.hypot(bee.x - fp.x, bee.y - fp.y) < 42 && f.wiggle < 0.25) {
            f.wiggle = 0.45;
          }
        }

        // Smooth springy flight with stop-motion lively arc
        const speed = isNight ? 1.8 : 3.2;
        const ax = (bee.targetX - bee.x) * speed;
        const ay = (bee.targetY - bee.y) * speed;
        bee.vx = M.lerp(bee.vx, ax, 1 - Math.exp(-dt * 4.2));
        bee.vy = M.lerp(bee.vy, ay, 1 - Math.exp(-dt * 4.2));
        bee.x += bee.vx * dt;
        bee.y += (bee.vy + Math.sin(bee.phase * 1.4) * 18) * dt;
        if (Math.abs(bee.vx) > 6) {
          bee.facing = bee.vx > 0 ? 1 : -1;
        }
      }
    }

    _updateLadybug(dt) {
      const lb = this.ladybug;
      const w = this.world;
      const maxH = Math.max(120, w.stemHeight.value - 30);
      if (lb.wiggle > 0) lb.wiggle = Math.max(0, lb.wiggle - dt * 1.6);

      lb.stateTimer -= dt;

      if (lb.state === 'climb') {
        lb.wingOpen = false;
        const dir = lb.targetY > lb.y ? 1 : -1;
        lb.y += dir * 24 * dt;
        const sp = w.getStemPoint(lb.y);
        const r = w.getStemRadius(lb.y);
        lb.x = sp.x + lb.side * (r * 0.72);
        lb.angle = dir > 0 ? -Math.PI * 0.45 : Math.PI * 0.45;

        if (Math.abs(lb.y - lb.targetY) < 10 || lb.stateTimer <= 0) {
          // Look for a nearby flower to rest on!
          let nearest = null;
          let bestD = 95;
          for (let i = 0; i < w.flowers.length; i++) {
            const f = w.flowers[i];
            if (f.onCloudMeadow) continue;
            const d = Math.abs(f.y - lb.y);
            if (d < bestD) {
              bestD = d;
              nearest = f;
            }
          }
          if (nearest) {
            lb.state = 'rest';
            lb.restFlowerId = nearest.id;
            lb.stateTimer = 4.0 + this.rng() * 4.0;
            nearest.wiggle = 0.55;
          } else {
            lb.targetY = 38 + this.rng() * (maxH - 45);
            lb.side = this.rng() < 0.5 ? -1 : 1;
            lb.stateTimer = 5.0;
          }
        }
      } else if (lb.state === 'rest') {
        const f = w.flowers[lb.restFlowerId];
        if (f) {
          const fp = w.getFlowerWorldPos(f);
          lb.x = M.lerp(lb.x, fp.x + 12, 1 - Math.exp(-dt * 4));
          lb.y = M.lerp(lb.y, fp.y + 12, 1 - Math.exp(-dt * 4));
          lb.angle = Math.sin(w.time * 1.4) * 0.12 + (lb.wiggle > 0 ? Math.sin(w.time * 18) * 0.25 : 0);
        }
        if (lb.stateTimer <= 0) {
          if (this.rng() < 0.35) {
            // Cute brief fluttering wing hop!
            lb.state = 'flutter';
            lb.wingOpen = true;
            lb.targetY = 48 + this.rng() * (maxH - 60);
            lb.side = -lb.side;
            lb.stateTimer = 2.2;
          } else {
            lb.state = 'climb';
            lb.targetY = 42 + this.rng() * (maxH - 55);
            lb.stateTimer = 6.0;
          }
        }
      } else if (lb.state === 'flutter') {
        lb.wingOpen = true;
        const sp = w.getStemPoint(lb.targetY);
        const tx = sp.x + lb.side * (w.getStemRadius(lb.targetY) + 18);
        lb.x = M.lerp(lb.x, tx, 1 - Math.exp(-dt * 2.4));
        lb.y = M.lerp(lb.y, lb.targetY, 1 - Math.exp(-dt * 2.4)) + Math.sin(w.time * 14) * 0.8;
        lb.angle = (tx > lb.x ? -0.25 : 0.25);
        if (Math.hypot(lb.x - tx, lb.y - lb.targetY) < 18 || lb.stateTimer <= 0) {
          lb.state = 'climb';
          lb.wingOpen = false;
          lb.stateTimer = 4.0;
        }
      }
    }

    _updateBirdAndChicks(dt, isNight) {
      const w = this.world;
      const b = this.bird;
      if (!w.milestones.birdNest.unlocked) return;

      const nest = this.getNestWorldPos();
      if (!b.active) {
        b.active = true;
        b.x = nest.x + 280;
        b.y = nest.y + 180;
        b.state = 'forage_return';
        b.stateTimer = 3.0;
      }

      const chicksHatched = w.milestones.chicks.unlocked;
      b.wingSpread = w.rain.active && b.state === 'perch';

      // Animate baby chicks bobbing & opening beaks eagerly!
      if (chicksHatched) {
        for (let i = 0; i < b.chicks.length; i++) {
          const c = b.chicks[i];
          c.bobPhase += dt * (b.state === 'feed' ? 11 : 4.2);
          if (c.openTimer > 0) c.openTimer = Math.max(0, c.openTimer - dt);
          if (b.state === 'feed' || (b.state === 'forage_return' && Math.hypot(b.x - nest.x, b.y - nest.y) < 180)) {
            c.openTimer = 0.6;
          }
          if (c.jump > 0) c.jump = Math.max(0, c.jump - dt * 3.5);
        }
      }

      b.stateTimer -= dt;
      if (b.state === 'perch') {
        b.x = M.lerp(b.x, nest.x + (b.wingSpread ? 0 : 28), 1 - Math.exp(-dt * 5));
        b.y = M.lerp(b.y, nest.y + (b.wingSpread ? 16 : 24), 1 - Math.exp(-dt * 5));
        b.hopOffset = isNight ? 0 : Math.abs(Math.sin(w.time * 3.2)) * 4;
        b.facing = -1;

        if (b.stateTimer <= 0 && !w.rain.active) {
          if (chicksHatched && !isNight) {
            // Fly out to fetch a clay berry for the hungry chicks!
            b.state = 'forage_out';
            b.stateTimer = 2.8;
            b.carryingBerry = false;
          } else if (!isNight && this.rng() < 0.45) {
            b.state = 'forage_out';
            b.stateTimer = 2.5;
          } else {
            b.stateTimer = 3.5;
            if (!isNight && this.audio && this.rng() < 0.35) this.audio.playBirdChirp(false);
          }
        }
      } else if (b.state === 'forage_out') {
        const tx = nest.x + 360;
        const ty = nest.y + 170 + Math.sin(w.time * 4) * 28;
        b.x = M.lerp(b.x, tx, 1 - Math.exp(-dt * 1.8));
        b.y = M.lerp(b.y, ty, 1 - Math.exp(-dt * 1.8));
        b.facing = 1;
        if (b.stateTimer <= 0) {
          b.state = 'forage_return';
          b.carryingBerry = chicksHatched;
          b.stateTimer = 3.2;
        }
      } else if (b.state === 'forage_return') {
        const tx = nest.x + 26;
        const ty = nest.y + 30;
        b.x = M.lerp(b.x, tx, 1 - Math.exp(-dt * 2.4));
        b.y = M.lerp(b.y, ty, 1 - Math.exp(-dt * 2.4));
        b.facing = -1;
        if (Math.hypot(b.x - tx, b.y - ty) < 22 || b.stateTimer <= 0) {
          if (chicksHatched) {
            b.state = 'feed';
            b.stateTimer = 2.4;
            for (let i = 0; i < b.chicks.length; i++) b.chicks[i].jump = 1;
            w.spawnCharacterReaction(nest.x, nest.y + 24, [255, 224, 112]);
            if (this.audio) this.audio.playBirdChirp(true);
          } else {
            b.state = 'perch';
            b.stateTimer = 4.2;
          }
        }
      } else if (b.state === 'feed') {
        b.x = M.lerp(b.x, nest.x + 24, 1 - Math.exp(-dt * 6));
        b.y = M.lerp(b.y, nest.y + 24, 1 - Math.exp(-dt * 6));
        b.facing = -1;
        if (b.stateTimer < 1.0) b.carryingBerry = false;
        if (b.stateTimer <= 0) {
          b.state = 'perch';
          b.stateTimer = 3.2 + this.rng() * 2.0;
        }
      }
    }
  }

  Hana.Cast = Cast;
})();
