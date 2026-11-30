(function (global) {
  'use strict';

  const Hotaru = (global.Hotaru = global.Hotaru || {});
  const M = Hotaru.Math;

  class EnsembleCast {
    constructor() {
      this.w = 1;
      this.h = 1;
      this.unit = 700;

      // 5 Sumi-e Frogs matching concept-hotaru-v2.webp banks
      this.frogs = [
        { id: 0, rx: 0.538, ry: 0.875, dir: -1, scale: 0.92, unlocked: true, hopProgress: 1, croak: 0, lookBob: 0, slot: 0 },
        { id: 1, rx: 0.432, ry: 0.818, dir: 1, scale: 0.96, unlocked: false, hopProgress: 0, croak: 0, lookBob: 0, slot: 2 },
        { id: 2, rx: 0.618, ry: 0.854, dir: -1, scale: 1.00, unlocked: false, hopProgress: 0, croak: 0, lookBob: 0, slot: 1 },
        { id: 3, rx: 0.382, ry: 0.822, dir: 1, scale: 0.94, unlocked: false, hopProgress: 0, croak: 0, lookBob: 0, slot: 3 },
        { id: 4, rx: 0.668, ry: 0.846, dir: -1, scale: 0.98, unlocked: false, hopProgress: 0, croak: 0, lookBob: 0, slot: 4 },
      ];
      this.soundWaves = [];
      this.lastBeatIndex = -1;

      // Sumi-e Owl arriving at 20 fireflies
      this.owl = {
        active: false,
        state: 'absent', // 'absent' | 'arriving' | 'perched'
        arriveT: 0,
        x: 0,
        y: 0,
        targetX: 0,
        targetY: 0,
        blink: 0,
        blinkTimer: 3.2,
        headTilt: 0,
        targetTilt: 0,
        hootTimer: 5.5,
        hootPulse: 0,
        wingFlap: 0,
        curiosityX: 0.5,
        curiosityY: 0.45,
      };

      // Sumi-e Deer arriving at 50 fireflies
      this.deer = {
        active: false,
        state: 'absent', // 'absent' | 'walking' | 'drinking' | 'amazed' | 'serene'
        stateTimer: 0,
        x: -80,
        y: 0,
        homeX: 0,
        homeY: 0,
        walkPhase: 0,
        neckDip: 0,     // 0 = upright, 1 = lowered drinking at pond
        joyBounce: 0,   // joyful surprise hop when seeing firefly reflection
        earPerk: 0,
        lookUp: 0,
        sparkles: [],
      };
    }

    resize(w, h, owlPerch) {
      this.w = w;
      this.h = h;
      this.unit = Math.min(w * 0.62, h);

      if (owlPerch) {
        this.owl.targetX = owlPerch.x;
        this.owl.targetY = owlPerch.y;
        if (this.owl.state === 'perched') {
          this.owl.x = owlPerch.x;
          this.owl.y = owlPerch.y;
        }
      }

      this.deer.homeX = w * 0.235;
      this.deer.homeY = h * 0.768;
      if (this.deer.state === 'absent') {
        this.deer.x = -w * 0.08;
        this.deer.y = this.deer.homeY;
      } else if (this.deer.state !== 'walking') {
        this.deer.x = this.deer.homeX;
        this.deer.y = this.deer.homeY;
      }
    }

    unlockFrog(index, pond, audio) {
      const f = this.frogs[index];
      if (!f || f.unlocked) return;
      f.unlocked = true;
      f.hopProgress = 0;
      f.croak = 1.0;
      if (pond) pond.addRipple(f.rx * this.w, f.ry * this.h + 10, 48, 0.7);
      if (audio) audio.playFrogCroak(index, 0.7);
    }

    summonOwl(audio) {
      if (this.owl.active) return;
      this.owl.active = true;
      this.owl.state = 'arriving';
      this.owl.arriveT = 0;
      this.owl.x = this.w * 1.08;
      this.owl.y = this.h * 0.22;
      if (audio) {
        setTimeout(() => audio.playOwlHoot(), 900);
      }
    }

    summonDeer(audio) {
      if (this.deer.active) return;
      this.deer.active = true;
      this.deer.state = 'walking';
      this.deer.stateTimer = 0;
      this.deer.x = -this.w * 0.07;
      this.deer.y = this.deer.homeY;
      if (audio) audio.playMilestoneChime(50);
    }

    onPointerActivity(nx, ny, isScatter) {
      // Owl curiously follows the player's finger / taps
      if (this.owl.state === 'perched') {
        this.owl.curiosityX = nx;
        this.owl.curiosityY = ny;
        const dx = nx - (this.owl.x / this.w);
        this.owl.targetTilt = M.clamp(dx * 0.85, -0.38, 0.38);
        if (isScatter) {
          this.owl.blink = 0.7;
          this.owl.targetTilt = (Math.random() > 0.5 ? 1 : -1) * 0.36;
        }
      }
      // Deer nods happily if tapped nearby or during scatter
      if (this.deer.state === 'serene') {
        const dist = Math.hypot(nx * this.w - this.deer.x, ny * this.h - this.deer.y);
        if (dist < this.w * 0.22 || isScatter) {
          this.deer.earPerk = 1.0;
          this.deer.joyBounce = Math.max(this.deer.joyBounce, 0.65);
        }
      }
      // Frogs notice close taps with happy bobs
      if (ny > 0.72) {
        for (const f of this.frogs) {
          if (f.unlocked) f.lookBob = Math.max(f.lookBob, 0.75);
        }
      }
    }

    onFishLeaped(fx, fy) {
      // Cross-creature interaction: frogs bob happily & owl tilts head to look down at leaping fish!
      for (const f of this.frogs) {
        if (f.unlocked) f.lookBob = 1.0;
      }
      if (this.owl.state === 'perched') {
        this.owl.targetTilt = -0.30;
      }
      if (this.deer.state === 'serene' || this.deer.state === 'amazed') {
        this.deer.earPerk = 1.0;
      }
    }

    update(dt, time, state, pond, fireflies, audio) {
      // Unlock frogs progressively via milestones AND Axis 1 stillness richness
      if (state.fireflyCount >= 10) this.unlockFrog(1, pond, audio);
      if (state.fireflyCount >= 22 || (state.fireflyCount >= 12 && state.stillnessHistory > 0.45)) {
        this.unlockFrog(2, pond, audio);
      }
      if (state.fireflyCount >= 35 || (state.fireflyCount >= 18 && state.stillnessHistory > 0.78)) {
        this.unlockFrog(3, pond, audio);
      }
      if (state.fireflyCount >= 50) this.unlockFrog(4, pond, audio);

      // Update frog entrance hops & singing synced to Axis 2 (firefly syncPhase) and Axis 1 (stillnessHistory)
      const unlockedFrogs = this.frogs.filter(f => f.unlocked);
      for (const f of this.frogs) {
        if (!f.unlocked) continue;
        if (f.hopProgress < 1) {
          f.hopProgress = Math.min(1, f.hopProgress + dt * 0.78);
        }
        f.croak = Math.max(0, f.croak - dt * 1.9);
        f.lookBob = Math.max(0, f.lookBob - dt * 2.2);
      }

      // Synchronized rhythmic frog chorus (beat index tied directly to state.syncPhase!)
      const beatIndex = Math.floor(state.syncPhase / (Math.PI * 1.0));
      if (beatIndex !== this.lastBeatIndex && unlockedFrogs.length > 0) {
        this.lastBeatIndex = beatIndex;
        // How many frogs sing on this beat grows with stillnessHistory (Axis 1) & frog count!
        const chorusChance = 0.32 + state.stillnessHistory * 0.56 + (unlockedFrogs.length / 5) * 0.16;
        const primaryIdx = beatIndex % unlockedFrogs.length;
        if (Math.random() < chorusChance) {
          this._triggerFrogSing(unlockedFrogs[primaryIdx], state.stillnessHistory, pond, audio, false);
          // Rich harmony: during deeper stillness, a partner frog answers in harmony!
          if (unlockedFrogs.length >= 2 && (state.stillnessHistory > 0.35 || unlockedFrogs.length >= 4)) {
            const partner = unlockedFrogs[(primaryIdx + 2) % unlockedFrogs.length];
            if (partner !== unlockedFrogs[primaryIdx] && Math.random() < 0.4 + state.stillnessHistory * 0.45) {
              setTimeout(() => {
                this._triggerFrogSing(partner, state.stillnessHistory, pond, audio, true);
              }, 210);
            }
          }
        }
      }

      // Update floating acoustic rings from singing frogs & hooting owl
      for (let i = this.soundWaves.length - 1; i >= 0; i--) {
        const sw = this.soundWaves[i];
        sw.age += dt;
        if (sw.age >= sw.life) this.soundWaves.splice(i, 1);
      }

      // Update Owl
      if (this.owl.active) {
        if (this.owl.state === 'arriving') {
          this.owl.arriveT += dt * 0.42;
          const t = M.easeOutCubic(Math.min(1, this.owl.arriveT));
          const startX = this.w * 1.08;
          const startY = this.h * 0.21;
          this.owl.x = M.lerp(startX, this.owl.targetX, t);
          this.owl.y = M.lerp(startY, this.owl.targetY, t) - Math.sin(t * Math.PI) * this.h * 0.06;
          this.owl.wingFlap += dt * 9.5;
          if (this.owl.arriveT >= 1) {
            this.owl.state = 'perched';
            this.owl.x = this.owl.targetX;
            this.owl.y = this.owl.targetY;
            this.owl.targetTilt = -0.22;
          }
        } else if (this.owl.state === 'perched') {
          // Natural blinking
          this.owl.blinkTimer -= dt;
          if (this.owl.blinkTimer <= 0) {
            this.owl.blink = 1.0;
            this.owl.blinkTimer = 2.8 + Math.random() * 4.2;
          }
          if (this.owl.blink > 0) {
            this.owl.blink = Math.max(0, this.owl.blink - dt * 5.2);
          }

          // Curious head tilt following nearby fireflies or idle contemplation
          if (Math.random() < dt * 0.35) {
            this.owl.targetTilt = (Math.random() - 0.5) * 0.58;
          }
          this.owl.headTilt = M.damp(this.owl.headTilt, this.owl.targetTilt, 3.8, dt);

          // Occasional gentle owl hoot -> brightens nearby fireflies & frogs answer!
          this.owl.hootPulse = Math.max(0, this.owl.hootPulse - dt * 1.3);
          this.owl.hootTimer -= dt;
          if (this.owl.hootTimer <= 0) {
            this.owl.hootTimer = 11 + Math.random() * 10;
            this.owl.hootPulse = 1.0;
            this.soundWaves.push({
              x: this.owl.x - this.unit * 0.015,
              y: this.owl.y - this.unit * 0.055,
              age: 0,
              life: 1.5,
              maxR: this.unit * 0.085,
              isOwl: true,
            });
            if (audio) audio.playOwlHoot();
            if (fireflies) fireflies.pulseNear(this.owl.x, this.owl.y, this.unit * 0.25);
            // Cross-creature interaction: a frog softly answers the owl!
            if (unlockedFrogs.length > 0) {
              const responder = unlockedFrogs[Math.floor(Math.random() * unlockedFrogs.length)];
              setTimeout(() => {
                this._triggerFrogSing(responder, state.stillnessHistory, pond, audio, true);
              }, 780);
            }
          }
        }
      }

      // Update Deer (Milestone 50)
      if (this.deer.active) {
        const d = this.deer;
        d.stateTimer += dt;
        d.earPerk = Math.max(0, d.earPerk - dt * 1.1);
        d.joyBounce = Math.max(0, d.joyBounce - dt * 2.1);

        if (d.state === 'walking') {
          d.walkPhase += dt * 4.4;
          const speed = this.w * 0.068;
          d.x += speed * dt;
          d.neckDip = M.damp(d.neckDip, 0.05, 3, dt);
          if (d.x >= d.homeX) {
            d.x = d.homeX;
            d.state = 'drinking';
            d.stateTimer = 0;
          }
        } else if (d.state === 'drinking') {
          d.neckDip = M.damp(d.neckDip, 1.0, 2.4, dt);
          // When muzzle touches pond edge, create golden ripples!
          if (d.neckDip > 0.72 && Math.random() < dt * 2.6) {
            const muzzleX = d.x + this.unit * 0.095;
            const muzzleY = this.h * 0.858;
            if (pond) pond.addRipple(muzzleX, muzzleY, 72, 0.95);
          }
          if (d.stateTimer > 2.8) {
            // Sees the dazzling firefly reflection -> delighted amazement!
            d.state = 'amazed';
            d.stateTimer = 0;
            d.joyBounce = 1.0;
            d.earPerk = 1.0;
            // Delightful cross-creature cascade: fish leap, frogs bob, sparkles rise!
            if (pond) {
              pond.addRipple(d.x + this.unit * 0.11, this.h * 0.865, 110, 1.0);
              pond.triggerFishLeap(d.x + this.unit * 0.14, this.h * 0.88, audio);
            }
            for (const fr of unlockedFrogs) fr.lookBob = 1.0;
            if (this.owl.state === 'perched') this.owl.targetTilt = -0.35;
            if (fireflies) fireflies.gatherMomentarilyNear(d.x + this.unit * 0.07, d.y - this.unit * 0.05);
            for (let s = 0; s < 14; s++) {
              d.sparkles.push({
                x: d.x + this.unit * (0.04 + Math.random() * 0.11),
                y: this.h * 0.845,
                vx: (Math.random() - 0.5) * 26,
                vy: -(22 + Math.random() * 38),
                age: 0,
                life: 1.4 + Math.random() * 1.0,
                isGreen: Math.random() < 0.35,
              });
            }
          }
        } else if (d.state === 'amazed') {
          d.neckDip = M.damp(d.neckDip, -0.15, 5.2, dt);
          if (d.stateTimer > 1.1 && d.stateTimer < 1.25 && d.joyBounce < 0.2) {
            d.joyBounce = 0.75; // happy second little bounce
          }
          if (d.stateTimer > 3.2) {
            d.state = 'serene';
            d.stateTimer = 0;
          }
        } else if (d.state === 'serene') {
          // Periodically bows gently to sip from the glowing pond again
          const cycle = d.stateTimer % 18;
          const wantSip = cycle > 11 && cycle < 15.5;
          d.neckDip = M.damp(d.neckDip, wantSip ? 0.92 : 0.0, 2.0, dt);
          if (wantSip && d.neckDip > 0.75 && Math.random() < dt * 1.4) {
            if (pond) pond.addRipple(d.x + this.unit * 0.095, this.h * 0.858, 58, 0.75);
          }
        }

        // Update deer golden joy sparkles
        for (let i = d.sparkles.length - 1; i >= 0; i--) {
          const sp = d.sparkles[i];
          sp.age += dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy *= 0.97;
          if (sp.age >= sp.life) d.sparkles.splice(i, 1);
        }
      }
    }

    _triggerFrogSing(frog, stillness, pond, audio, isHarmony) {
      if (!frog || !frog.unlocked || frog.hopProgress < 0.95) return;
      frog.croak = 1.0;
      const fx = frog.rx * this.w;
      const fy = frog.ry * this.h;
      this.soundWaves.push({
        x: fx + frog.dir * this.unit * 0.012,
        y: fy - this.unit * 0.022,
        age: 0,
        life: 1.15,
        maxR: this.unit * (0.042 + stillness * 0.022),
        isOwl: false,
      });
      if (pond && !isHarmony) {
        pond.addRipple(fx + frog.dir * 26, fy + 16, 44 + stillness * 24, 0.55);
      }
      if (audio) {
        audio.playFrogCroak(frog.id, stillness, isHarmony);
      }
    }

    drawOwl(ctx, time, state) {
      if (!this.owl.active) return;
      const o = this.owl;
      const s = this.unit * 0.062; // Crisp unmistakable proportion matching concept-hotaru-v2.webp

      ctx.save();
      ctx.translate(o.x, o.y);

      if (o.state === 'arriving') {
        // Gliding sumi-e owl with soft sweeping wings
        const flap = Math.sin(o.wingFlap) * s * 0.52;
        ctx.fillStyle = 'rgba(20, 21, 22, 0.92)';
        // Left & right sweeping ink wings
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.2);
        ctx.quadraticCurveTo(-s * 1.1, -s * 0.7 + flap, -s * 1.9, -s * 0.1 + flap);
        ctx.quadraticCurveTo(-s * 0.9, s * 0.15, 0, s * 0.15);
        ctx.quadraticCurveTo(s * 0.9, s * 0.15, s * 1.9, -s * 0.1 + flap);
        ctx.quadraticCurveTo(s * 1.1, -s * 0.7 + flap, 0, -s * 0.2);
        ctx.fill();
        // Body
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.36, s * 0.48, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      // Perched Sumi-e Owl (faithful to the perched owl on right branch of concept-hotaru-v2.webp!)
      const breathe = Math.sin(time * 2.1) * s * 0.02;
      const hootPuff = o.hootPulse * s * 0.06;

      // Tail feathers hanging slightly below branch
      ctx.fillStyle = 'rgba(22, 23, 24, 0.92)';
      ctx.beginPath();
      ctx.moveTo(s * 0.02, -s * 0.08);
      ctx.lineTo(s * 0.26, s * 0.36);
      ctx.lineTo(s * 0.12, s * 0.42);
      ctx.lineTo(-s * 0.06, s * 0.12);
      ctx.closePath();
      ctx.fill();

      // Main ovoid feathered torso (warm washi-gray belly with dark ink back & mottled strokes)
      ctx.save();
      ctx.translate(0, -s * 0.52 - breathe * 0.5);

      const bodyGrad = ctx.createRadialGradient(-s * 0.12, -s * 0.04, s * 0.05, 0, 0, s * 0.62);
      bodyGrad.addColorStop(0, '#c8c0ac');
      bodyGrad.addColorStop(0.55, '#6e6a5f');
      bodyGrad.addColorStop(1, '#1d1e20');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.38 + hootPuff, s * 0.56, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Folded right wing in rich dark sumi with dry-brush feather lines
      ctx.fillStyle = 'rgba(20, 21, 22, 0.92)';
      ctx.beginPath();
      ctx.ellipse(s * 0.15, s * 0.08, s * 0.25, s * 0.46, -0.18, 0, Math.PI * 2);
      ctx.fill();

      // Delicate sumi mottled breast feather strokes
      ctx.strokeStyle = 'rgba(22, 23, 24, 0.55)';
      ctx.lineWidth = Math.max(0.7, s * 0.032);
      for (let row = -2; row <= 3; row++) {
        for (let col = -2; col <= 0; col++) {
          const fx = col * s * 0.11 + (row % 2) * s * 0.04 - s * 0.03;
          const fy = row * s * 0.11 + s * 0.02;
          ctx.beginPath();
          ctx.moveTo(fx - s * 0.025, fy - s * 0.02);
          ctx.quadraticCurveTo(fx, fy + s * 0.03, fx + s * 0.025, fy - s * 0.02);
          ctx.stroke();
        }
      }

      // Subtle warm golden firefly rim highlight on left breast facing the glowing tree
      ctx.strokeStyle = `rgba(255, 228, 138, ${0.35 + state.crownLightSmooth * 0.35})`;
      ctx.lineWidth = Math.max(0.8, s * 0.038);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.39, Math.PI * 0.65, Math.PI * 1.32);
      ctx.stroke();

      // Articulated Head with curious tilt!
      ctx.save();
      ctx.translate(-s * 0.03, -s * 0.52);
      ctx.rotate(o.headTilt);

      // Head silhouette + little plumed ear tufts
      const headGrad = ctx.createRadialGradient(-s * 0.04, 0, s * 0.04, 0, 0, s * 0.34);
      headGrad.addColorStop(0, '#cfc7b2');
      headGrad.addColorStop(0.68, '#55534c');
      headGrad.addColorStop(1, '#1a1b1d');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.31, s * 0.27, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ear tufts
      ctx.fillStyle = '#1d1e20';
      ctx.beginPath();
      ctx.moveTo(-s * 0.22, -s * 0.16);
      ctx.lineTo(-s * 0.29, -s * 0.36);
      ctx.lineTo(-s * 0.10, -s * 0.22);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(s * 0.22, -s * 0.16);
      ctx.lineTo(s * 0.29, -s * 0.36);
      ctx.lineTo(s * 0.10, -s * 0.22);
      ctx.closePath();
      ctx.fill();

      // Pale facial discs
      ctx.fillStyle = 'rgba(222, 214, 194, 0.72)';
      ctx.beginPath();
      ctx.arc(-s * 0.11, -s * 0.01, s * 0.11, 0, Math.PI * 2);
      ctx.arc(s * 0.10, -s * 0.01, s * 0.11, 0, Math.PI * 2);
      ctx.fill();

      // Expressive warm golden eyes (with smooth blink)
      const eyeOpen = 1 - Math.sin(o.blink * Math.PI);
      const eyes = [-s * 0.11, s * 0.10];
      for (const ex of eyes) {
        if (eyeOpen > 0.18) {
          ctx.fillStyle = '#f6d26c';
          ctx.beginPath();
          ctx.ellipse(ex, -s * 0.01, s * 0.068, s * 0.068 * eyeOpen, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#121315';
          ctx.beginPath();
          ctx.ellipse(ex - s * 0.008, -s * 0.01, s * 0.036, s * 0.038 * eyeOpen, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff8dc';
          ctx.beginPath();
          ctx.arc(ex - s * 0.022, -s * 0.032, s * 0.015, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Gentle curved sleeping/blinking eyelid
          ctx.strokeStyle = '#18191b';
          ctx.lineWidth = Math.max(1, s * 0.035);
          ctx.beginPath();
          ctx.arc(ex, -s * 0.01, s * 0.065, 0.15, Math.PI - 0.15);
          ctx.stroke();
        }
      }

      // Tiny dark beak
      ctx.fillStyle = '#1a1b1d';
      ctx.beginPath();
      ctx.moveTo(-s * 0.035, s * 0.035);
      ctx.lineTo(s * 0.035, s * 0.035);
      ctx.lineTo(0, s * 0.11);
      ctx.closePath();
      ctx.fill();

      ctx.restore(); // head
      ctx.restore(); // torso

      // Tiny gripping talons on branch
      ctx.strokeStyle = '#161718';
      ctx.lineWidth = Math.max(1, s * 0.042);
      ctx.beginPath();
      ctx.moveTo(-s * 0.10, -s * 0.02);
      ctx.lineTo(-s * 0.14, s * 0.06);
      ctx.moveTo(s * 0.06, -s * 0.02);
      ctx.lineTo(s * 0.08, s * 0.06);
      ctx.stroke();

      ctx.restore();
    }

    drawDeer(ctx, time, state) {
      if (!this.deer.active) return;
      const d = this.deer;
      const s = this.unit * 0.095; // Graceful mid-ground scale beside the pond bank

      const bounceY = Math.sin(d.joyBounce * Math.PI) * s * 0.24;
      const breathe = Math.sin(time * 2.2) * s * 0.014;
      const walkBob = d.state === 'walking' ? Math.abs(Math.sin(d.walkPhase)) * s * 0.05 : 0;

      ctx.save();
      ctx.translate(d.x, d.y - bounceY - walkBob);

      // Soft ground shadow wash on the misty bank
      ctx.fillStyle = 'rgba(14, 15, 16, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.56 + bounceY, s * 0.62, s * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Articulated slender legs (back pair slightly lighter sumi wash, front pair crisp dark sumi)
      const stride = d.state === 'walking' ? Math.sin(d.walkPhase) * 0.38 : 0;
      const strideOpp = d.state === 'walking' ? Math.sin(d.walkPhase + Math.PI) * 0.38 : 0;
      const drawLeg = (lx, ly, angUpper, angLower, shade) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.strokeStyle = shade;
        ctx.lineCap = 'round';
        const kneeX = Math.sin(angUpper) * s * 0.30;
        const kneeY = Math.cos(angUpper) * s * 0.30;
        const hoofX = kneeX + Math.sin(angLower) * s * 0.32;
        const hoofY = kneeY + Math.cos(angLower) * s * 0.32;
        ctx.lineWidth = s * 0.082;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(kneeX, kneeY);
        ctx.stroke();
        ctx.lineWidth = s * 0.056;
        ctx.beginPath();
        ctx.moveTo(kneeX, kneeY);
        ctx.lineTo(hoofX, hoofY);
        ctx.stroke();
        ctx.restore();
      };

      // Far legs
      drawLeg(-s * 0.30, s * 0.04, strideOpp - 0.16, strideOpp * 0.55 + 0.08, 'rgba(34, 35, 35, 0.85)');
      drawLeg(s * 0.24, s * 0.03, stride + 0.12, stride * 0.5 - 0.02, 'rgba(34, 35, 35, 0.85)');

      // Graceful Sumi-e Body
      const bodyGrad = ctx.createLinearGradient(-s * 0.45, -s * 0.25, s * 0.45, s * 0.22);
      bodyGrad.addColorStop(0, '#18191b');
      bodyGrad.addColorStop(0.55, '#2b2c2c');
      bodyGrad.addColorStop(1, '#525048');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(-s * 0.02, -s * 0.02 + breathe, s * 0.46, s * 0.20, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Soft warm washi belly wash & delicate deer spots
      ctx.fillStyle = 'rgba(218, 208, 184, 0.26)';
      ctx.beginPath();
      ctx.ellipse(s * 0.02, s * 0.06 + breathe, s * 0.32, s * 0.10, -0.04, 0, Math.PI * 2);
      ctx.fill();

      // Small fluffy tail
      ctx.fillStyle = '#252627';
      ctx.beginPath();
      ctx.ellipse(-s * 0.48, -s * 0.06 + breathe, s * 0.08, s * 0.05, -0.45, 0, Math.PI * 2);
      ctx.fill();

      // Near legs
      drawLeg(-s * 0.25, s * 0.05, stride - 0.12, stride * 0.55 + 0.06, 'rgba(18, 19, 21, 0.96)');
      drawLeg(s * 0.29, s * 0.04, strideOpp + 0.08, strideOpp * 0.5 - 0.04, 'rgba(18, 19, 21, 0.96)');

      // Golden firefly rim highlight hugging the deer's exact elliptical back contour
      ctx.strokeStyle = 'rgba(255, 228, 138, 0.52)';
      ctx.lineWidth = Math.max(1, s * 0.026);
      ctx.beginPath();
      ctx.ellipse(-s * 0.02, -s * 0.02 + breathe, s * 0.45, s * 0.20, -0.05, -Math.PI * 0.82, -Math.PI * 0.16);
      ctx.stroke();

      // Articulated Slender Neck & Head (smoothly bows to drink from the pond!)
      ctx.save();
      ctx.translate(s * 0.32, -s * 0.06 + breathe);
      // neckDip: 0 = elegant upright (-0.52 rad), 1 = bowed gracefully to water (+0.78 rad)
      const neckAng = M.lerp(-0.56, 0.86, M.clamp(d.neckDip, -0.25, 1.05));
      ctx.rotate(neckAng);

      // Neck stroke
      ctx.fillStyle = '#1b1c1e';
      ctx.beginPath();
      ctx.moveTo(-s * 0.07, -s * 0.11);
      ctx.quadraticCurveTo(s * 0.22, -s * 0.12, s * 0.48, -s * 0.06);
      ctx.lineTo(s * 0.48, s * 0.06);
      ctx.quadraticCurveTo(s * 0.20, s * 0.11, -s * 0.04, s * 0.13);
      ctx.closePath();
      ctx.fill();

      // Head at tip of neck
      ctx.save();
      ctx.translate(s * 0.49, -s * 0.01);
      // Counter-rotate head slightly so muzzle meets water naturally or gazes up gently at tree
      const headCounter = M.lerp(0.45, -0.32, M.clamp(d.neckDip, -0.2, 1.0));
      ctx.rotate(headCounter);

      // Graceful head & muzzle
      ctx.fillStyle = '#18191b';
      ctx.beginPath();
      ctx.ellipse(s * 0.10, 0, s * 0.18, s * 0.095, 0.18, 0, Math.PI * 2);
      ctx.fill();

      // Soft warm muzzle highlight & gentle eye glint
      ctx.fillStyle = 'rgba(255, 236, 174, 0.78)';
      ctx.beginPath();
      ctx.arc(s * 0.09, -s * 0.02, s * 0.022, 0, Math.PI * 2);
      ctx.fill();

      // Alert leaf-shaped ears (perk up in joyful amazement!)
      const earLift = d.earPerk * 0.28 + Math.sin(time * 1.4) * 0.04;
      ctx.save();
      ctx.translate(-s * 0.02, -s * 0.07);
      ctx.rotate(-0.65 - earLift);
      ctx.fillStyle = '#1c1d1f';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.10, s * 0.042, s * 0.115, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(-s * 0.06, -s * 0.05);
      ctx.rotate(-0.98 - earLift * 0.7);
      ctx.fillStyle = '#2c2d2e';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.09, s * 0.036, s * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Delicate slender sumi-gold antlers (gentle young stag / forest spirit feel)
      ctx.strokeStyle = 'rgba(42, 40, 36, 0.92)';
      ctx.lineWidth = Math.max(1.1, s * 0.028);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.02, -s * 0.07);
      ctx.quadraticCurveTo(s * 0.04, -s * 0.24, s * 0.14, -s * 0.34);
      ctx.moveTo(s * 0.05, -s * 0.19);
      ctx.lineTo(s * 0.15, -s * 0.22);
      ctx.moveTo(-s * 0.01, -s * 0.07);
      ctx.quadraticCurveTo(-s * 0.04, -s * 0.23, s * 0.03, -s * 0.32);
      ctx.stroke();

      // Subtle gold rim gleam on the antlers
      ctx.strokeStyle = 'rgba(255, 232, 146, 0.55)';
      ctx.lineWidth = Math.max(0.7, s * 0.015);
      ctx.beginPath();
      ctx.moveTo(s * 0.03, -s * 0.08);
      ctx.quadraticCurveTo(s * 0.05, -s * 0.24, s * 0.15, -s * 0.34);
      ctx.stroke();

      ctx.restore(); // head
      ctx.restore(); // neck
      ctx.restore(); // deer

      // Draw rising golden pond-reflection sparkles around the delighted deer
      if (d.sparkles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sp of d.sparkles) {
          const a = Math.sin((sp.age / sp.life) * Math.PI);
          ctx.fillStyle = sp.isGreen
            ? `rgba(198, 246, 120, ${a * 0.85})`
            : `rgba(255, 236, 162, ${a * 0.9})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 2.2 * a + 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawFrogsAndWaves(ctx, time) {
      const sBase = this.unit * 0.024;

      // Draw sumi-e frogs along left & right pond banks
      for (const f of this.frogs) {
        if (!f.unlocked) continue;
        const targetX = f.rx * this.w;
        const targetY = f.ry * this.h;
        // Hop entrance arc from outer grass onto the bank
        const startX = targetX - f.dir * this.w * 0.075;
        const p = f.hopProgress;
        const x = M.lerp(startX, targetX, M.easeOutCubic(p));
        const hopBounce = p < 1 ? Math.abs(Math.sin(p * Math.PI * 2.0)) * this.unit * 0.032 : 0;
        const lookBounce = Math.sin(f.lookBob * Math.PI) * sBase * 0.35;
        const y = targetY - hopBounce - lookBounce;
        const s = sBase * f.scale;

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(f.dir, 1);

        const croakLift = Math.sin(f.croak * Math.PI) * s * 0.14;
        const breathe = Math.sin(time * 3.1 + f.id * 1.7) * s * 0.04;

        // Soft sumi ground shadow
        ctx.fillStyle = 'rgba(12, 13, 14, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, s * 0.24 + hopBounce, s * 0.88, s * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();

        // Folded hind haunch (distinctive frog silhouette matching concept-hotaru-v2.webp!)
        ctx.fillStyle = '#151618';
        ctx.beginPath();
        ctx.ellipse(-s * 0.34, s * 0.04, s * 0.44, s * 0.34, -0.25, 0, Math.PI * 2);
        ctx.fill();

        // Sloped frog torso
        ctx.beginPath();
        ctx.ellipse(s * 0.02, -s * 0.14 - croakLift * 0.5, s * 0.56, s * 0.38 + breathe * 0.4, -0.34, 0, Math.PI * 2);
        ctx.fill();

        // Front supporting foreleg
        ctx.strokeStyle = '#151618';
        ctx.lineWidth = Math.max(1.5, s * 0.16);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s * 0.30, -s * 0.06 - croakLift * 0.4);
        ctx.lineTo(s * 0.42, s * 0.24);
        ctx.lineTo(s * 0.56, s * 0.24);
        ctx.stroke();

        // Head & little raised eyes
        ctx.fillStyle = '#141517';
        ctx.beginPath();
        ctx.ellipse(s * 0.42, -s * 0.34 - croakLift, s * 0.30, s * 0.22, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(s * 0.36, -s * 0.52 - croakLift, s * 0.10, 0, Math.PI * 2);
        ctx.fill();

        // Tiny warm eye glint
        ctx.fillStyle = 'rgba(246, 214, 118, 0.82)';
        ctx.beginPath();
        ctx.arc(s * 0.40, -s * 0.53 - croakLift, s * 0.036, 0, Math.PI * 2);
        ctx.fill();

        // Subtle golden-green rim highlight on the frog's back
        ctx.strokeStyle = 'rgba(220, 232, 134, 0.32)';
        ctx.lineWidth = Math.max(0.7, s * 0.055);
        ctx.beginPath();
        ctx.arc(0, -s * 0.14 - croakLift * 0.5, s * 0.52, -Math.PI * 0.88, -Math.PI * 0.32);
        ctx.stroke();

        // Puffing translucent golden-cream vocal sac when singing!
        if (f.croak > 0.06) {
          const sac = Math.sin(f.croak * Math.PI);
          ctx.fillStyle = `rgba(246, 224, 146, ${0.42 + sac * 0.36})`;
          ctx.beginPath();
          ctx.arc(s * 0.58, -s * 0.18 - croakLift * 0.5, s * (0.14 + sac * 0.19), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      // Draw delicate golden-sumi acoustic ripples floating from singing frogs & hooting owl
      if (this.soundWaves.length > 0) {
        ctx.save();
        for (const sw of this.soundWaves) {
          const p = sw.age / sw.life;
          const r = M.lerp(4, sw.maxR, M.easeOutCubic(p));
          const a = (1 - p) * (1 - p) * (sw.isOwl ? 0.52 : 0.45);
          ctx.strokeStyle = sw.isOwl
            ? `rgba(255, 236, 168, ${a})`
            : `rgba(218, 240, 140, ${a})`;
          ctx.lineWidth = sw.isOwl ? 1.4 : 1.1;
          ctx.beginPath();
          ctx.arc(sw.x, sw.y - p * 12, r, -Math.PI * 0.82, -Math.PI * 0.18);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  Hotaru.EnsembleCast = EnsembleCast;
})(window);
