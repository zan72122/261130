(function (global) {
  'use strict';

  // Living Ensemble Cast (群像) & Persistent Traces:
  // - Bridge & Slide Animals: Fox, Cream Rabbit, Grey Rabbit, Bear Cub, Fawn, Squirrel, Ducklings
  // - Moving Family climbing the Rainbow Staircase to the Cloud House (28+ arcs)
  // - Valley Villagers carrying lanterns, waving, cheering & dancing (festival at 40+)
  // - Rain Spirits dancing around both rain clouds
  // - Birds gliding underneath the rainbow arches
  // - Particles & Traces: raindrops, ripples, splashes, smoke puffs, footstep motes, sparkles, sky lanterns, star blossoms
  const NijiEntities = {
    W: 1280,
    H: 800,
    animals: [],
    ducklings: [],
    villagers: [],
    rainSpirits: [],
    birds: [],
    climbers: [],     // Family climbing stairs to Cloud House at 28+
    raindrops: [],
    ripples: [],
    particles: [],
    smokePuffs: [],
    skyLanterns: [],
    starBlossoms: [],
    smokeTimer: 0,
    ambientDropTimer: 0,
    festivalLanternTimer: 0,
    festivalBlossomTimer: 0,
    familySpawned: false
  };

  NijiEntities.init = function (W, H) {
    this.W = W;
    this.H = H;
    this._setupCast();
  };

  NijiEntities.resize = function (W, H) {
    const oldW = this.W || W;
    const oldH = this.H || H;
    this.W = W;
    this.H = H;
    const sx = W / oldW;
    const sy = H / oldH;
    for (let i = 0; i < this.villagers.length; i++) {
      this.villagers[i].homeX *= sx;
      this.villagers[i].x *= sx;
      this.villagers[i].y *= sy;
    }
    for (let i = 0; i < this.birds.length; i++) {
      this.birds[i].x *= sx;
      this.birds[i].y *= sy;
    }
  };

  NijiEntities._setupCast = function () {
    const W = this.W;
    const H = this.H;
    const rng = NijiMath.createRNG(9031);

    // 1. Bridge Animals (unlock progressively with Axis 3 arc count!)
    // Matches concept-niji-v2.webp: Fox, Cream Rabbit, Grey Rabbit, Bear Cub + bonus friends!
    this.animals = [
      this._makeAnimal('fox',         3,  0.14,  1, 0.052),
      this._makeAnimal('rabbitCream', 4,  0.86, -1, 0.058),
      this._makeAnimal('rabbitGrey',  6,  0.10,  1, 0.062),
      this._makeAnimal('bear',        8,  0.90, -1, 0.044),
      this._makeAnimal('fawn',        14, 0.08,  1, 0.055),
      this._makeAnimal('squirrel',    20, 0.92, -1, 0.068)
    ];

    // Cute stained-glass ducklings swimming in the river (join at 18+ when river slide opens!)
    this.ducklings = [];
    for (let i = 0; i < 3; i++) {
      this.ducklings.push({
        t: 0.25 + i * 0.14,
        dir: i % 2 === 0 ? 1 : -1,
        phase: rng() * Math.PI * 2,
        hue: 46 + i * 8,
        hop: 0
      });
    }

    // 2. Valley Villagers along both left & right riverbanks (26 richly robed stained-glass villagers!)
    this.villagers = [];
    const cloakHues = [8, 208, 146, 276, 38, 336, 186, 26];
    for (let i = 0; i < 26; i++) {
      const isRight = i >= 13;
      const idx = isRight ? i - 13 : i;
      const u = idx / 12;
      const baseX = isRight
        ? W * NijiMath.lerp(0.545, 0.785, u)
        : W * NijiMath.lerp(0.215, 0.455, u);
      const baseY = H * (0.785 + (idx % 3) * 0.018 + (isRight ? (1 - u) : u) * -0.012);
      this.villagers.push({
        bank: isRight ? 'right' : 'left',
        homeX: baseX,
        x: baseX,
        y: baseY,
        walkOffset: 0,
        walkPhase: rng() * Math.PI * 2,
        cloakHue: cloakHues[i % cloakHues.length],
        scale: 0.78 + (idx % 3) * 0.12,
        unlockArc: idx < 3 ? 2 : (idx < 7 ? 6 : (idx < 10 ? 10 : 18)),
        cheerTimer: 0,
        hasLantern: idx % 2 === 0 || idx < 6
      });
    }

    // 3. Rain Spirits (雨の精) dancing around both top rain clouds (4 left, 4 right)
    this.rainSpirits = [];
    for (let i = 0; i < 8; i++) {
      const isRight = i >= 4;
      const localIdx = i % 4;
      this.rainSpirits.push({
        side: isRight ? 'right' : 'left',
        orbitAngle: (localIdx / 4) * Math.PI * 2,
        orbitSpeed: (0.7 + localIdx * 0.18) * (localIdx % 2 === 0 ? 1 : -1),
        orbitRx: W * (0.045 + localIdx * 0.016),
        orbitRy: H * (0.040 + localIdx * 0.014),
        hue: 185 + localIdx * 16,
        size: Math.max(7, W * 0.0075),
        excited: 0,
        x: 0,
        y: 0
      });
    }

    // 4. Stained-Glass Birds gliding underneath the rainbow arches
    this.birds = [];
    const birdHues = [196, 348, 42, 160, 280, 22, 210, 325];
    for (let i = 0; i < 8; i++) {
      this.birds.push({
        u: rng(),
        dir: i % 2 === 0 ? 1 : -1,
        speed: 0.075 + rng() * 0.045,
        band: i < 4 ? 'underBridge' : 'underDome',
        altOffset: (rng() - 0.5) * 0.06,
        wingPhase: rng() * Math.PI * 2,
        hue: birdHues[i % birdHues.length],
        unlockArc: i < 2 ? 2 : (i < 4 ? 5 : (i < 6 ? 12 : 22)),
        loopTimer: 0,
        x: W * 0.5,
        y: H * 0.5
      });
    }
  };

  NijiEntities._makeAnimal = function (kind, unlockArc, startU, dir, speed) {
    return {
      kind: kind,
      unlockArc: unlockArc,
      u: startU,
      dir: dir,
      speed: speed,
      state: 'waiting', // waiting | walking | greeting | sliding | swimmingOut
      stateTimer: 0,
      slideT: 0,
      walkCycle: Math.random() * Math.PI * 2,
      hopTimer: 0,
      greetCooldown: 0,
      stepDustTimer: 0,
      x: 0,
      y: 0,
      angle: 0
    };
  };

  // Spawn the moving family at Milestone 28+ to climb the rainbow stairs to the Cloud House!
  NijiEntities.spawnCloudFamily = function () {
    if (this.familySpawned) return;
    this.familySpawned = true;
    const members = [
      { role: 'parentA', t: -0.02, hue: 342, scale: 1.0,  hasBundle: true },
      { role: 'parentB', t: -0.11, hue: 205, scale: 0.96, hasLantern: true },
      { role: 'childA',  t: -0.19, hue: 44,  scale: 0.72, hasLantern: true },
      { role: 'childB',  t: -0.26, hue: 150, scale: 0.65, hasBundle: false }
    ];
    this.climbers = members;
  };

  // Trigger joyful village & cast reactions when a new rainbow arc is added!
  NijiEntities.onNewArc = function (fromSide, arcCount, baseHue) {
    // Villagers cheer & raise lanterns
    for (let i = 0; i < this.villagers.length; i++) {
      if (Math.random() < 0.72) {
        this.villagers[i].cheerTimer = 1.4 + Math.random() * 0.9;
      }
    }
    // Rain spirits on the tapped cloud side twirl excitedly!
    for (let i = 0; i < this.rainSpirits.length; i++) {
      const sp = this.rainSpirits[i];
      if (!fromSide || sp.side === fromSide) {
        sp.excited = 1.8;
      }
    }
    // Birds do happy loops!
    for (let i = 0; i < this.birds.length; i++) {
      if (arcCount >= this.birds[i].unlockArc && Math.random() < 0.65) {
        this.birds[i].loopTimer = 1.2;
      }
    }
    // Animals on bridge do a little joyous hop!
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (a.state === 'walking' && Math.random() < 0.5) {
        a.hopTimer = 0.65;
      }
    }
    // At 40+ festival, burst a gentle stained-glass star blossom in the dome!
    if (arcCount >= 40) {
      this.spawnStarBlossom(
        this.W * (0.26 + Math.random() * 0.48),
        this.H * (0.14 + Math.random() * 0.24),
        baseHue
      );
    }
  };

  // Spawn rain shower droplets from clouds & drag pointer
  NijiEntities.spawnRainShower = function (x, y, count) {
    const n = count || 4;
    for (let i = 0; i < n; i++) {
      const rx = x + (Math.random() - 0.5) * this.W * 0.22;
      const ry = Math.min(y, this.H * 0.34) + (Math.random() - 0.5) * 40;
      this.raindrops.push({
        x: NijiMath.clamp(rx, 20, this.W - 20),
        y: Math.max(10, ry),
        vx: (Math.random() - 0.5) * 28,
        vy: 290 + Math.random() * 190,
        len: 14 + Math.random() * 14,
        hue: 192 + Math.random() * 44,
        heavy: true
      });
    }
    // Excite all rain spirits when rain falls!
    for (let i = 0; i < this.rainSpirits.length; i++) {
      this.rainSpirits[i].excited = Math.max(this.rainSpirits[i].excited, 1.3);
    }
  };

  NijiEntities.spawnSparkle = function (x, y, hue, scale) {
    if (this.particles.length > 260) return;
    const s = scale || 1;
    this.particles.push({
      kind: 'sparkle',
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 36,
      vy: -18 - Math.random() * 32,
      life: 0.75 + Math.random() * 0.65,
      maxLife: 1.4,
      size: (3.2 + Math.random() * 3.5) * s,
      hue: hue !== undefined ? hue : Math.random() * 360
    });
  };

  NijiEntities.spawnSplash = function (x, y, hue, count) {
    const n = count || 12;
    const h = hue !== undefined ? hue : 196;
    for (let i = 0; i < n; i++) {
      if (this.particles.length > 280) break;
      const ang = -Math.PI * (0.15 + Math.random() * 0.7);
      const spd = 75 + Math.random() * 135;
      this.particles.push({
        kind: 'splash',
        x: x + (Math.random() - 0.5) * 12,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.55 + Math.random() * 0.4,
        maxLife: 0.95,
        size: 3.5 + Math.random() * 4.5,
        hue: (h + (Math.random() - 0.5) * 50 + 360) % 360
      });
    }
    this.spawnRipple(x, y, h, 52);
    NijiWorld.stainRiverAt(x, y, h, 82);
  };

  NijiEntities.spawnRipple = function (x, y, hue, maxR) {
    if (this.ripples.length > 36) this.ripples.shift();
    this.ripples.push({
      x: x,
      y: y,
      r: 5,
      maxR: maxR || 38,
      hue: hue !== undefined ? hue : 196,
      life: 1.0
    });
  };

  NijiEntities.spawnStarBlossom = function (x, y, hue) {
    if (this.starBlossoms.length > 8) this.starBlossoms.shift();
    this.starBlossoms.push({
      x: x,
      y: y,
      hue: hue !== undefined ? hue : Math.random() * 360,
      age: 0,
      maxAge: 2.2,
      petals: 8 + Math.floor(Math.random() * 5),
      maxR: Math.min(this.W, this.H) * (0.06 + Math.random() * 0.045)
    });
  };

  NijiEntities.spawnSkyLantern = function (x, y) {
    if (this.skyLanterns.length > 26) return;
    this.skyLanterns.push({
      x: x,
      y: y,
      vx: (Math.random() - 0.5) * 16,
      vy: -(24 + Math.random() * 22),
      swayPhase: Math.random() * Math.PI * 2,
      size: 6 + Math.random() * 4.5,
      hue: 32 + Math.random() * 22,
      life: 1.0
    });
  };

  // Master update loop (runs smoothly even during 30+ seconds of idle observation!)
  NijiEntities.update = function (dt, time, arcCount, rainMoisture) {
    const W = this.W;
    const H = this.H;

    // 1. Ambient falling droplets from framing rain clouds (world stays alive & leaves river traces!)
    this.ambientDropTimer -= dt;
    if (this.ambientDropTimer <= 0) {
      this.ambientDropTimer = NijiMath.lerp(0.62, 0.16, rainMoisture);
      const isRight = Math.random() > 0.5;
      const dx = isRight ? W * (0.76 + Math.random() * 0.21) : W * (0.03 + Math.random() * 0.21);
      const dy = H * (0.14 + Math.random() * 0.16);
      this.raindrops.push({
        x: dx,
        y: dy,
        vx: (isRight ? -1 : 1) * (10 + Math.random() * 14),
        vy: 200 + Math.random() * 110,
        len: 10 + Math.random() * 8,
        hue: 202 + Math.random() * 24,
        heavy: false
      });
    }

    // 2. Chimney smoke glass puffs drifting from lit cottages + Cloud House
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.42;
      const litCottages = NijiWorld.cottages.filter(function (c) {
        return c.hasChimney && (c.windows.some(function (w) { return w.lit; }) || arcCount >= 10);
      });
      if (litCottages.length > 0 && this.smokePuffs.length < 40) {
        const c = litCottages[Math.floor(Math.random() * litCottages.length)];
        this.smokePuffs.push({
          x: c.chimneyX,
          y: c.chimneyY,
          vx: 8 + Math.random() * 10,
          vy: -(16 + Math.random() * 12),
          r: 4.5 + Math.random() * 3.5,
          life: 1.0,
          hue: 215
        });
      }
      if (arcCount >= 28 && NijiWorld.cloudHouseProgress > 0.7 && this.smokePuffs.length < 44) {
        const ch = NijiWorld.cloudHouse;
        this.smokePuffs.push({
          x: ch.x + ch.w * 0.24,
          y: ch.y - ch.h * 0.96,
          vx: 6 + Math.random() * 8,
          vy: -(15 + Math.random() * 10),
          r: 4 + Math.random() * 3,
          life: 1.0,
          hue: 330 // Rosy pearlescent cloud-house smoke!
        });
      }
    }

    // 3. Festival floating sky lanterns & gentle glass star blossoms at 40+ arcs!
    if (arcCount >= 40) {
      this.festivalLanternTimer -= dt;
      if (this.festivalLanternTimer <= 0) {
        this.festivalLanternTimer = 0.85;
        const isRight = Math.random() > 0.5;
        const lx = isRight ? W * (0.58 + Math.random() * 0.22) : W * (0.20 + Math.random() * 0.22);
        this.spawnSkyLantern(lx, H * 0.77);
      }
      this.festivalBlossomTimer -= dt;
      if (this.festivalBlossomTimer <= 0) {
        this.festivalBlossomTimer = 2.6 + Math.random() * 2.0;
        this.spawnStarBlossom(
          W * (0.24 + Math.random() * 0.52),
          H * (0.12 + Math.random() * 0.25),
          (time * 40 + Math.random() * 180) % 360
        );
      }
    }

    // 4. Update Raindrops -> leave expanding glass ripples & rainbow stains in the river!
    for (let i = this.raindrops.length - 1; i >= 0; i--) {
      const d = this.raindrops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y >= H * 0.80 && NijiWorld.isInRiver(d.x, d.y)) {
        this.spawnRipple(d.x, d.y, d.hue, d.heavy ? 36 : 22);
        if (d.heavy) {
          NijiWorld.stainRiverAt(d.x, d.y, d.hue, 45);
        }
        this.raindrops.splice(i, 1);
      } else if (d.y > H + 20) {
        this.raindrops.splice(i, 1);
      }
    }

    // 5. Update Ripples, Particles, Smoke, Sky Lanterns, Star Blossoms
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.r += (r.maxR - r.r) * Math.min(1, dt * 3.4);
      r.life -= dt * 0.75;
      if (r.life <= 0) this.ripples.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'splash') {
        p.vy += 320 * dt;
      } else {
        p.vx *= 0.97;
        p.vy *= 0.97;
      }
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.x += (s.vx + Math.sin(time * 2 + i) * 6) * dt;
      s.y += s.vy * dt;
      s.r += dt * 4.2;
      s.life -= dt * 0.28;
      if (s.life <= 0) this.smokePuffs.splice(i, 1);
    }

    for (let i = this.skyLanterns.length - 1; i >= 0; i--) {
      const l = this.skyLanterns[i];
      l.x += (l.vx + Math.sin(time * 1.4 + l.swayPhase) * 14) * dt;
      l.y += l.vy * dt;
      l.life -= dt * 0.045;
      if (l.y < -30 || l.life <= 0) this.skyLanterns.splice(i, 1);
    }

    for (let i = this.starBlossoms.length - 1; i >= 0; i--) {
      const b = this.starBlossoms[i];
      b.age += dt;
      if (b.age >= b.maxAge) this.starBlossoms.splice(i, 1);
    }

    // 6. Update Animals on the Bridge & Milestone 18+ Rainbow Slide!
    this._updateAnimals(dt, time, arcCount);

    // 7. Update Cloud House Moving Family (Milestone 28+)
    if (arcCount >= 28) {
      this.spawnCloudFamily();
      let allArrived = true;
      for (let i = 0; i < this.climbers.length; i++) {
        const m = this.climbers[i];
        if (m.t < 1.0) {
          m.t = Math.min(1.0, m.t + dt * 0.14);
          allArrived = false;
        }
      }
      if (allArrived) {
        NijiWorld.cloudHouse.familyArrived = Math.min(1, NijiWorld.cloudHouse.familyArrived + dt * 1.2);
      }
    }

    // 8. Update River Ducklings (18+ arcs)
    if (arcCount >= 18) {
      for (let i = 0; i < this.ducklings.length; i++) {
        const dk = this.ducklings[i];
        dk.t += dk.dir * dt * 0.06;
        if (dk.t > 0.78) { dk.t = 0.78; dk.dir = -1; }
        if (dk.t < 0.16) { dk.t = 0.16; dk.dir = 1; }
        if (dk.hop > 0) dk.hop = Math.max(0, dk.hop - dt * 2.5);
      }
    }

    // 9. Update Villagers
    for (let i = 0; i < this.villagers.length; i++) {
      const v = this.villagers[i];
      if (v.cheerTimer > 0) v.cheerTimer = Math.max(0, v.cheerTimer - dt);
      const patrolRange = arcCount >= 40 ? 18 : 10;
      const spd = arcCount >= 40 ? 2.4 : 0.9;
      v.walkOffset = Math.sin(time * spd + v.walkPhase) * patrolRange;
      v.x = v.homeX + v.walkOffset;
    }

    // 10. Update Rain Spirits orbiting both clouds
    for (let i = 0; i < this.rainSpirits.length; i++) {
      const sp = this.rainSpirits[i];
      if (sp.excited > 0) sp.excited = Math.max(0, sp.excited - dt * 0.85);
      const speedMul = 1 + sp.excited * 2.4 + rainMoisture * 1.4;
      sp.orbitAngle += sp.orbitSpeed * speedMul * dt;
      const cx = sp.side === 'right' ? W * 0.875 : W * 0.125;
      const cy = H * 0.175;
      sp.x = cx + Math.cos(sp.orbitAngle) * sp.orbitRx;
      sp.y = cy + Math.sin(sp.orbitAngle * 1.3) * sp.orbitRy;

      if ((sp.excited > 0.3 || rainMoisture > 0.4) && Math.random() < 0.18) {
        this.spawnSparkle(sp.x, sp.y, sp.hue, 0.75);
      }
    }

    // 11. Update Birds gliding underneath the rainbow arches
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      if (arcCount < b.unlockArc) continue;
      if (b.loopTimer > 0) b.loopTimer = Math.max(0, b.loopTimer - dt);

      b.u += b.dir * b.speed * dt;
      if (b.u > 1.08) { b.u = 1.08; b.dir = -1; }
      if (b.u < -0.08) { b.u = -0.08; b.dir = 1; }
      b.wingPhase += dt * (9.5 + (b.loopTimer > 0 ? 5 : 0));

      const clampedU = NijiMath.clamp(b.u, 0, 1);
      const bp = NijiMath.bridgePoint(W, H, clampedU, 0);
      if (b.band === 'underBridge') {
        // Swoops gracefully UNDER the rainbow bridge arch!
        const loopY = b.loopTimer > 0 ? Math.sin(b.loopTimer * Math.PI * 2) * 18 : 0;
        b.x = bp.x;
        b.y = bp.y + H * (0.095 + b.altOffset) + Math.sin(time * 2.4 + i) * 9 + loopY;
      } else {
        // Swoops under the stacked upper rainbow dome arches!
        const dome = NijiMath.getDomeCenter(W, H);
        const r = dome.baseR * (0.78 + (i % 3) * 0.14);
        const ang = NijiMath.lerp(Math.PI + 0.25, Math.PI * 2 - 0.25, clampedU);
        const loopR = b.loopTimer > 0 ? Math.sin(b.loopTimer * Math.PI * 2) * 16 : 0;
        b.x = dome.cx + Math.cos(ang) * (r + loopR) * 1.15;
        b.y = dome.cy + Math.sin(ang) * (r + loopR) - H * 0.02;
      }
    }
  };

  NijiEntities._updateAnimals = function (dt, time, arcCount) {
    const W = this.W;
    const H = this.H;

    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (a.hopTimer > 0) a.hopTimer = Math.max(0, a.hopTimer - dt * 1.8);
      if (a.greetCooldown > 0) a.greetCooldown = Math.max(0, a.greetCooldown - dt);

      // Before bridge completes (2 arcs): Fox peeks eagerly at the left bridge edge resting right on Arc #2!
      if (arcCount < 3) {
        if (a.kind === 'fox') {
          a.state = 'waiting';
          a.u = 0.11 + Math.sin(time * 1.6) * 0.008;
          const pt = NijiMath.bridgePoint(W, H, a.u, -Math.max(12, H * 0.023));
          a.x = pt.x;
          a.y = pt.y;
          a.angle = pt.angle;
        }
        continue;
      }

      if (arcCount < a.unlockArc) continue;

      if (a.state === 'waiting') {
        a.state = 'walking';
        a.hopTimer = 0.8;
      }

      if (a.state === 'walking') {
        a.walkCycle += dt * 7.8;
        a.u += a.dir * a.speed * dt;

        // Leave tiny golden luminous footstep motes on the bridge (persistent fading trace!)
        a.stepDustTimer -= dt;
        if (a.stepDustTimer <= 0) {
          a.stepDustTimer = 0.28 + Math.random() * 0.18;
          this.spawnSparkle(a.x, a.y - 2, 46, 0.55);
        }

        // Milestone 18+: Opportunity to hop onto the Rainbow Glass River Slide near u ≈ 0.30!
        if (arcCount >= 18 && NijiRainbows.slideProgress > 0.9 && Math.abs(a.u - 0.30) < 0.014 && Math.random() < 0.045) {
          a.state = 'sliding';
          a.slideT = 0;
          a.hopTimer = 0.5;
          NijiAudio.playAnimalChirp(a.kind);
          continue;
        }

        // Reached opposite bank -> light up a cottage window & villagers cheer!
        if (a.u >= 0.91) {
          a.u = 0.91;
          a.dir = -1;
          const litC = NijiWorld.lightNextWindow('right');
          if (litC) this.spawnSparkle(litC.x, litC.y - litC.h * 0.5, 44, 1.3);
          this._cheerBank('right', 1.3);
        } else if (a.u <= 0.09) {
          a.u = 0.09;
          a.dir = 1;
          const litC = NijiWorld.lightNextWindow('left');
          if (litC) this.spawnSparkle(litC.x, litC.y - litC.h * 0.5, 44, 1.3);
          this._cheerBank('left', 1.3);
        }

        // Peer reaction: greet another animal passing closely on the bridge!
        if (a.greetCooldown <= 0) {
          for (let j = i + 1; j < this.animals.length; j++) {
            const b = this.animals[j];
            if (b.state === 'walking' && b.greetCooldown <= 0 && Math.abs(a.u - b.u) < 0.055) {
              a.state = 'greeting';
              b.state = 'greeting';
              a.stateTimer = 0.72;
              b.stateTimer = 0.72;
              a.hopTimer = 0.85;
              b.hopTimer = 0.85;
              a.greetCooldown = 5.0;
              b.greetCooldown = 5.0;
              // Floating prism heart/star sparkle between the greeting friends!
              this.spawnSparkle((a.x + b.x) * 0.5, Math.min(a.y, b.y) - 26, 340, 1.45);
              this.spawnSparkle((a.x + b.x) * 0.5 + 8, Math.min(a.y, b.y) - 32, 48, 1.1);
              break;
            }
          }
        }

        const pt = NijiMath.bridgePoint(W, H, a.u, 2);
        a.x = pt.x;
        a.y = pt.y;
        a.angle = pt.angle;
      } else if (a.state === 'greeting') {
        a.stateTimer -= dt;
        const pt = NijiMath.bridgePoint(W, H, a.u, 2);
        a.x = pt.x;
        a.y = pt.y;
        a.angle = pt.angle;
        if (a.stateTimer <= 0) {
          a.state = 'walking';
        }
      } else if (a.state === 'sliding') {
        // Joyfully zipping down the glowing Rainbow Glass Slide into the river!
        a.slideT += dt * 0.82;
        const sp = NijiMath.slidePoint(W, H, Math.min(1, a.slideT));
        a.x = sp.x;
        a.y = sp.y - 4;
        a.angle = sp.angle;
        a.dir = 1;
        if (Math.random() < 0.65) {
          this.spawnSparkle(a.x, a.y, (190 + a.slideT * 140) % 360, 0.9);
        }
        if (a.slideT >= 1.0) {
          // SPLASH into the river! Water spray, stained river ripples, ducklings hop, villagers cheer!
          this.spawnSplash(sp.x, sp.y + 6, 196, 18);
          NijiAudio.playSplash();
          this._cheerBank('left', 1.6);
          this._cheerBank('right', 1.6);
          for (let d = 0; d < this.ducklings.length; d++) this.ducklings[d].hop = 1.0;
          a.state = 'swimmingOut';
          a.stateTimer = 0.85;
        }
      } else if (a.state === 'swimmingOut') {
        // Bob happily in the sparkling river water, then hop back onto the left end of the bridge!
        a.stateTimer -= dt;
        a.x += dt * 24;
        a.y += Math.sin(time * 12) * 0.7;
        a.angle = 0;
        if (a.stateTimer <= 0) {
          a.u = 0.11;
          a.dir = 1;
          a.state = 'walking';
          a.hopTimer = 0.7;
        }
      }
    }
  };

  NijiEntities._cheerBank = function (bank, dur) {
    for (let i = 0; i < this.villagers.length; i++) {
      if (this.villagers[i].bank === bank) {
        this.villagers[i].cheerTimer = Math.max(this.villagers[i].cheerTimer, dur * (0.7 + Math.random() * 0.4));
      }
    }
  };

  // --- DRAWING: Rich Storybook Stained-Glass Illustrations (matching concept-niji-v2.webp!) ---

  // Draw river ripples & swimming stained-glass ducklings (drawn right over river)
  NijiEntities.drawRiverLife = function (ctx, time, arcCount) {
    // 1. Expanding stained-glass water ripples
    ctx.save();
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      ctx.strokeStyle = NijiMath.hsl(r.hue, 92, 82, r.life * 0.72);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Playful stained-glass ducklings at 18+ arcs
    if (arcCount >= 18) {
      for (let i = 0; i < this.ducklings.length; i++) {
        const dk = this.ducklings[i];
        const y = NijiMath.lerp(this.H * 0.83, this.H * 0.94, dk.t);
        const center = this.W * (0.515 + Math.sin(dk.t * Math.PI * 1.7 - 0.3) * 0.048);
        const x = center + Math.sin(time * 0.9 + dk.phase) * this.W * 0.06;
        const bob = Math.sin(time * 4.5 + dk.phase) * 2.2 - Math.sin(dk.hop * Math.PI) * 10;

        ctx.save();
        ctx.translate(x, y + bob);
        ctx.scale(dk.dir, 1);
        // Body
        ctx.fillStyle = NijiMath.hsl(dk.hue, 94, 62);
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Head
        ctx.beginPath();
        ctx.arc(6.5, -5.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Orange beak
        ctx.fillStyle = '#ff7b29';
        ctx.beginPath();
        ctx.moveTo(10.5, -6.2);
        ctx.lineTo(14.5, -4.8);
        ctx.lineTo(10.2, -3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  // Draw valley villagers carrying glowing lanterns along both riverbanks
  NijiEntities.drawVillagers = function (ctx, time, arcCount) {
    const glowSprite = NijiGlass.getGlowSprite(
      'lantern',
      'rgba(255, 245, 185, 0.95)',
      'rgba(255, 185, 65, 0.42)',
      'rgba(255, 140, 20, 0)',
      128
    );

    const festivalDance = arcCount >= 40;
    const baseH = Math.max(18, this.H * 0.032);

    for (let i = 0; i < this.villagers.length; i++) {
      const v = this.villagers[i];
      if (arcCount < v.unlockArc) continue;

      const cheering = v.cheerTimer > 0 || festivalDance;
      const bounce = cheering
        ? Math.abs(Math.sin(time * (festivalDance ? 7.0 : 9.5) + v.walkPhase)) * (festivalDance ? 6.5 : 5.5)
        : Math.abs(Math.sin(time * 2.2 + v.walkPhase)) * 1.4;

      const x = v.x;
      const y = v.y - bounce;
      const h = baseH * v.scale;
      const w = h * 0.48;

      ctx.save();
      ctx.translate(x, y);

      // Stained-glass jewel cloak (2 faceted halves!)
      NijiGlass.drawGlassPoly(
        ctx,
        [[0, -h * 0.78], [-w * 0.55, 0], [0, 0]],
        v.cloakHue, 74, 46,
        { leadWidth: 1.5, seed: i * 13 }
      );
      NijiGlass.drawGlassPoly(
        ctx,
        [[0, -h * 0.78], [0, 0], [w * 0.55, 0]],
        v.cloakHue - 10, 72, 36,
        { leadWidth: 1.5, seed: i * 13 + 1 }
      );

      // Head
      ctx.fillStyle = '#ffdfb8';
      ctx.strokeStyle = NijiGlass.LEAD_DARK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -h * 0.90, h * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Handheld glowing lantern (raised high when cheering or at 10+ arcs!)
      if (v.hasLantern || arcCount >= 10) {
        const armRaise = cheering ? -h * 0.88 : -h * 0.46;
        const armSide = v.bank === 'left' ? w * 0.68 : -w * 0.68;
        const lx = armSide;
        const ly = armRaise;

        // Warm halo
        if (arcCount >= 10 || cheering) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = arcCount >= 10 ? 0.62 : 0.35;
          const hs = h * 1.65;
          ctx.drawImage(glowSprite, lx - hs * 0.5, ly - hs * 0.5, hs, hs);
          ctx.restore();
        }
        ctx.fillStyle = '#fff098';
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(lx, ly, h * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  };

  // Draw the Cloud House Moving Family climbing step-by-step up the Rainbow Staircase (28+ arcs!)
  NijiEntities.drawCloudClimbers = function (ctx, time, arcCount) {
    if (arcCount < 28 || this.climbers.length === 0) return;

    for (let i = 0; i < this.climbers.length; i++) {
      const m = this.climbers[i];
      if (m.t < 0 || m.t >= 0.995) continue;
      const pt = NijiMath.stairPoint(this.W, this.H, m.t);
      const stepBob = Math.abs(Math.sin(m.t * Math.PI * 15)) * 5.5;
      const h = Math.max(18, this.H * 0.032) * m.scale;
      const w = h * 0.48;

      ctx.save();
      ctx.translate(pt.x, pt.y - 3 - stepBob);

      // Jewel stained-glass cloak
      NijiGlass.drawGlassPoly(
        ctx,
        [[0, -h * 0.78], [-w * 0.55, 0], [w * 0.55, 0]],
        m.hue, 82, 50,
        { leadWidth: 1.6, seed: 700 + i }
      );
      // Head
      ctx.fillStyle = '#ffe3be';
      ctx.strokeStyle = NijiGlass.LEAD_DARK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -h * 0.92, h * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little golden lantern or moving bundle!
      if (m.hasLantern) {
        ctx.fillStyle = '#fff29c';
        ctx.beginPath();
        ctx.arc(w * 0.65, -h * 0.58, h * 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (m.hasBundle) {
        ctx.fillStyle = NijiMath.hsl(42, 85, 58);
        ctx.beginPath();
        ctx.arc(-w * 0.55, -h * 0.55, h * 0.20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    void time;
  };

  // Draw detailed storybook stained-glass Animals walking on the bridge or sliding down the slide!
  NijiEntities.drawAnimals = function (ctx, time, arcCount) {
    const baseScale = Math.max(0.75, Math.min(1.22, this.W / 1200));

    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (arcCount < 3 && a.kind !== 'fox') continue;
      if (arcCount >= 3 && arcCount < a.unlockArc) continue;

      const hopY = a.hopTimer > 0 ? Math.sin(a.hopTimer * Math.PI) * 18 : 0;
      const stepBob = a.state === 'walking' ? Math.abs(Math.sin(a.walkCycle)) * 3.5 : 0;
      const legSwing = a.state === 'walking' ? Math.sin(a.walkCycle) * 0.42 : 0;

      ctx.save();
      ctx.translate(a.x, a.y - hopY - stepBob);
      ctx.rotate(a.angle);
      ctx.scale(a.dir * baseScale, baseScale);

      if (a.kind === 'fox') {
        this._drawFox(ctx, legSwing, time);
      } else if (a.kind === 'rabbitCream') {
        this._drawRabbit(ctx, legSwing, 34, 48, 76);
      } else if (a.kind === 'rabbitGrey') {
        this._drawRabbit(ctx, legSwing, 220, 14, 62);
      } else if (a.kind === 'bear') {
        this._drawBear(ctx, legSwing);
      } else if (a.kind === 'fawn') {
        this._drawFawn(ctx, legSwing);
      } else if (a.kind === 'squirrel') {
        this._drawSquirrel(ctx, legSwing, time);
      }

      ctx.restore();
    }
  };

  // Illustrated Stained-Glass Fox (ginger-amber body, bushy white-tipped tail, pointed ears, dark lead outlines!)
  NijiEntities._drawFox = function (ctx, swing, time) {
    const L = NijiGlass.LEAD_DARK;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Fluffy sweeping stained-glass tail with bright white tip
    const tailWag = Math.sin(time * 4.2) * 0.14;
    ctx.save();
    ctx.translate(-22, -16);
    ctx.rotate(tailWag);
    NijiGlass.drawGlassPoly(
      ctx,
      [[0, 0], [-14, -7], [-26, -3], [-20, 8], [-6, 6]],
      22, 90, 52,
      { leadWidth: 2.0, seed: 11 }
    );
    // White tail tip
    NijiGlass.drawGlassPoly(
      ctx,
      [[-20, -4], [-31, 0], [-22, 7]],
      42, 30, 92,
      { leadWidth: 1.9, seed: 12 }
    );
    ctx.restore();

    // Articulated dark-brown legs
    const drawLeg = function (lx, ang) {
      ctx.save();
      ctx.translate(lx, -10);
      ctx.rotate(ang);
      ctx.fillStyle = '#3b2416';
      ctx.strokeStyle = L;
      ctx.lineWidth = 2.0;
      NijiGlass.roundRectPath(ctx, -2.8, 0, 5.6, 12, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawLeg(-14, -swing);
    drawLeg(11, swing);

    // Faceted amber-orange torso (2 stained-glass panes!)
    NijiGlass.drawGlassPoly(
      ctx,
      [[-22, -17], [-2, -23], [16, -19], [14, -8], [-19, -9]],
      24, 92, 52,
      { leadWidth: 2.1, seed: 13 }
    );
    // Warm cream belly pane
    NijiGlass.drawGlassPoly(
      ctx,
      [[-10, -10], [11, -10], [15, -16], [4, -15]],
      40, 62, 86,
      { leadWidth: 1.8, seed: 14 }
    );

    drawLeg(-9, swing);
    drawLeg(15, -swing);

    // Pointed Fox Head & Ears
    NijiGlass.drawGlassPoly(
      ctx,
      [[12, -22], [22, -31], [35, -21], [23, -15]],
      22, 92, 54,
      { leadWidth: 2.1, seed: 15 }
    );
    // Cream cheek
    NijiGlass.drawGlassPoly(
      ctx,
      [[17, -18], [33, -20], [24, -14]],
      42, 48, 90,
      { leadWidth: 1.6, seed: 16 }
    );
    // Pointed ears
    NijiGlass.drawGlassPoly(ctx, [[15, -28], [18, -39], [23, -29]], 18, 88, 48, { leadWidth: 1.8, seed: 17 });
    NijiGlass.drawGlassPoly(ctx, [[21, -29], [26, -39], [28, -28]], 24, 90, 56, { leadWidth: 1.8, seed: 18 });
    // Nose & bright eye
    ctx.fillStyle = L;
    ctx.beginPath();
    ctx.arc(34.5, -21, 2.3, 0, Math.PI * 2);
    ctx.arc(24.5, -24, 1.9, 0, Math.PI * 2);
    ctx.fill();
  };

  // Illustrated Stained-Glass Rabbit (cream or soft dove-grey, fluffy round tail, tall ears!)
  NijiEntities._drawRabbit = function (ctx, swing, h, s, l) {
    const L = NijiGlass.LEAD_DARK;

    // Fluffy cotton tail
    ctx.fillStyle = NijiMath.hsl(h, Math.max(10, s - 15), Math.min(95, l + 16));
    ctx.strokeStyle = L;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(-16, -12, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rounded faceted bunny body
    NijiGlass.drawGlassPoly(
      ctx,
      [[-15, -14], [-6, -24], [8, -22], [13, -10], [5, -3], [-12, -3]],
      h, s, l,
      { leadWidth: 2.1, seed: h + 1 }
    );
    // Paws
    ctx.fillStyle = NijiMath.hsl(h, s, l - 10);
    ctx.beginPath();
    ctx.ellipse(-7 - swing * 4, -2, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(9 + swing * 4, -2, 5.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tall stained-glass rabbit ears
    NijiGlass.drawGlassPoly(ctx, [[5, -29], [2, -45], [9, -44], [11, -29]], h, s, l - 4, { leadWidth: 1.9, seed: h + 2 });
    NijiGlass.drawGlassPoly(ctx, [[10, -29], [11, -46], [17, -43], [15, -28]], h + 330, 52, 76, { leadWidth: 1.9, seed: h + 3 });

    // Round bunny head
    ctx.fillStyle = NijiMath.hsl(h, s, Math.min(92, l + 6));
    ctx.beginPath();
    ctx.ellipse(12, -23, 9.5, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute pink nose & dark eye
    ctx.fillStyle = '#e87d8a';
    ctx.beginPath();
    ctx.arc(21, -22.5, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = L;
    ctx.beginPath();
    ctx.arc(15, -25, 1.9, 0, Math.PI * 2);
    ctx.fill();
  };

  // Illustrated Stained-Glass Bear Cub (warm honey-chestnut faceted panes, round ears, sturdy paws!)
  NijiEntities._drawBear = function (ctx, swing) {
    const L = NijiGlass.LEAD_DARK;
    ctx.strokeStyle = L;
    ctx.lineWidth = 2.2;

    // Back legs
    const drawPaw = function (px, ang, light) {
      ctx.save();
      ctx.translate(px, -12);
      ctx.rotate(ang);
      ctx.fillStyle = NijiMath.hsl(26, 56, light);
      NijiGlass.roundRectPath(ctx, -4.5, 0, 9, 13.5, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawPaw(-15, -swing * 0.8, 28);
    drawPaw(12, swing * 0.8, 28);

    // Round honey-brown stained-glass cub torso (2 faceted panes!)
    NijiGlass.drawGlassPoly(
      ctx,
      [[-22, -16], [-12, -31], [8, -32], [20, -22], [17, -9], [-18, -9]],
      28, 58, 38,
      { leadWidth: 2.3, seed: 301 }
    );
    NijiGlass.drawGlassPoly(
      ctx,
      [[-10, -24], [8, -25], [12, -12], [-8, -12]],
      32, 62, 46,
      { leadWidth: 1.8, seed: 302 }
    );

    drawPaw(-9, swing * 0.8, 34);
    drawPaw(16, -swing * 0.8, 34);

    // Round bear ears
    ctx.fillStyle = NijiMath.hsl(26, 58, 34);
    ctx.beginPath();
    ctx.arc(14, -36, 4.8, 0, Math.PI * 2);
    ctx.arc(24, -36, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bear cub head & warm tan muzzle
    ctx.fillStyle = NijiMath.hsl(28, 56, 42);
    ctx.beginPath();
    ctx.ellipse(21, -27, 11.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = NijiMath.hsl(36, 55, 68);
    ctx.beginPath();
    ctx.ellipse(29, -24.5, 5.8, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nose & friendly eyes
    ctx.fillStyle = L;
    ctx.beginPath();
    ctx.arc(33.5, -25.5, 2.3, 0, Math.PI * 2);
    ctx.arc(24.5, -29, 2.0, 0, Math.PI * 2);
    ctx.fill();
  };

  // Bonus Animal (14+ arcs): Stained-Glass Little Fawn with golden spots
  NijiEntities._drawFawn = function (ctx, swing) {
    const L = NijiGlass.LEAD_DARK;
    ctx.strokeStyle = L;
    ctx.lineWidth = 1.9;
    const drawLeg = function (lx, ang) {
      ctx.save();
      ctx.translate(lx, -13);
      ctx.rotate(ang);
      ctx.fillStyle = '#8b5a2b';
      NijiGlass.roundRectPath(ctx, -2.2, 0, 4.4, 15, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawLeg(-12, -swing);
    drawLeg(11, swing);
    NijiGlass.drawGlassPoly(ctx, [[-17, -22], [14, -22], [12, -11], [-15, -11]], 32, 68, 54, { leadWidth: 2.0, seed: 410 });
    // Graceful neck & head
    NijiGlass.drawGlassPoly(ctx, [[7, -21], [15, -36], [23, -34], [15, -18]], 32, 68, 58, { leadWidth: 1.9, seed: 411 });
    NijiGlass.drawGlassPoly(ctx, [[13, -37], [28, -34], [24, -28], [14, -30]], 34, 72, 62, { leadWidth: 1.9, seed: 412 });
    // Ears
    NijiGlass.drawGlassPoly(ctx, [[13, -37], [10, -46], [17, -40]], 30, 65, 50, { leadWidth: 1.7, seed: 413 });
    // Golden fawn spots
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(-6, -18, 2.2, 0, Math.PI * 2);
    ctx.arc(1, -17, 2.0, 0, Math.PI * 2);
    ctx.arc(-11, -16, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Eye & nose
    ctx.fillStyle = L;
    ctx.beginPath();
    ctx.arc(21, -34, 1.8, 0, Math.PI * 2);
    ctx.arc(27.5, -33, 2.0, 0, Math.PI * 2);
    ctx.fill();
    drawLeg(-8, swing);
    drawLeg(14, -swing);
  };

  // Bonus Animal (20+ arcs): Stained-Glass Squirrel with curled jewel tail
  NijiEntities._drawSquirrel = function (ctx, swing, time) {
    const L = NijiGlass.LEAD_DARK;
    const wag = Math.sin(time * 5.2) * 0.16;
    ctx.save();
    ctx.translate(-8, -10);
    ctx.rotate(wag);
    NijiGlass.drawGlassPoly(
      ctx,
      [[0, 0], [-14, -4], [-18, -19], [-8, -28], [2, -20], [-6, -12]],
      18, 86, 48,
      { leadWidth: 2.0, seed: 430 }
    );
    ctx.restore();
    NijiGlass.drawGlassPoly(ctx, [[-10, -14], [4, -18], [9, -6], [-8, -4]], 24, 84, 52, { leadWidth: 2.0, seed: 431 });
    ctx.fillStyle = NijiMath.hsl(24, 84, 56);
    ctx.strokeStyle = L;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(9, -18, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = L;
    ctx.beginPath();
    ctx.arc(12, -19.5, 1.8, 0, Math.PI * 2);
    ctx.arc(16, -17.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
    void swing;
  };

  // Draw Rain Spirits dancing playfully around the clouds
  NijiEntities.drawRainSpirits = function (ctx, time) {
    const glow = NijiGlass.getGlowSprite(
      'spirit',
      'rgba(210, 250, 255, 0.95)',
      'rgba(120, 215, 255, 0.40)',
      'rgba(90, 175, 255, 0)',
      96
    );

    for (let i = 0; i < this.rainSpirits.length; i++) {
      const sp = this.rainSpirits[i];
      const s = sp.size * (1 + sp.excited * 0.25);
      const wingFlap = Math.sin(time * (11 + sp.excited * 8) + i * 1.4) * 0.45;

      ctx.save();
      ctx.translate(sp.x, sp.y);

      // Luminous aqua fairy glow
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const hs = s * 5.2;
      ctx.globalAlpha = 0.55 + sp.excited * 0.35;
      ctx.drawImage(glow, -hs * 0.5, -hs * 0.5, hs, hs);
      ctx.restore();

      // Translucent iridescent glass wings
      ctx.fillStyle = NijiMath.hsl(sp.hue + 24, 95, 82, 0.8);
      ctx.strokeStyle = NijiGlass.LEAD_DARK;
      ctx.lineWidth = 1.3;
      for (let side = -1; side <= 1; side += 2) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.rotate(wingFlap);
        ctx.beginPath();
        ctx.ellipse(s * 0.95, -s * 0.15, s * 0.95, s * 0.48, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Teardrop stained-glass spirit body
      ctx.fillStyle = NijiMath.hsl(sp.hue, 92, 74);
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.25);
      ctx.bezierCurveTo(s * 0.85, -s * 0.1, s * 0.78, s * 0.95, 0, s * 0.95);
      ctx.bezierCurveTo(-s * 0.78, s * 0.95, -s * 0.85, -s * 0.1, 0, -s * 1.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cute sparkling eyes
      ctx.fillStyle = NijiGlass.LEAD_DARK;
      ctx.beginPath();
      ctx.arc(-s * 0.22, s * 0.12, s * 0.12, 0, Math.PI * 2);
      ctx.arc(s * 0.22, s * 0.12, s * 0.12, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  };

  // Draw jewel stained-glass Birds flying underneath the arches
  NijiEntities.drawBirds = function (ctx, arcCount) {
    const s = Math.max(7.5, this.W * 0.0082);
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      if (arcCount < b.unlockArc) continue;
      const flap = Math.sin(b.wingPhase);

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(b.dir, 1);

      ctx.strokeStyle = NijiGlass.LEAD_DARK;
      ctx.lineWidth = 1.6;
      // Upper wing
      ctx.fillStyle = NijiMath.hsl(b.hue + 14, 92, 64);
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, 0);
      ctx.quadraticCurveTo(-s * 0.4, -s * (0.4 + flap * 1.15), -s * 1.45, -s * (0.1 + flap * 0.95));
      ctx.lineTo(s * 0.35, -s * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bird body
      ctx.fillStyle = NijiMath.hsl(b.hue, 90, 56);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.95, s * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Swallow forked tail
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, 0);
      ctx.lineTo(-s * 1.6, -s * 0.4);
      ctx.lineTo(-s * 1.25, 0);
      ctx.lineTo(-s * 1.55, s * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden beak
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(s * 0.85, -s * 0.12);
      ctx.lineTo(s * 1.35, 0);
      ctx.lineTo(s * 0.85, s * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  };

  // Draw atmospheric smoke puffs, falling glass rain streaks, sparkles, sky lanterns, and festival star blossoms
  NijiEntities.drawAtmosphereAndFX = function (ctx, time) {
    // 1. Curling stained-glass chimney smoke puffs
    for (let i = 0; i < this.smokePuffs.length; i++) {
      const s = this.smokePuffs[i];
      ctx.fillStyle = NijiMath.hsl(s.hue, 32, 86, s.life * 0.46);
      ctx.strokeStyle = 'rgba(20, 18, 30, ' + (s.life * 0.32).toFixed(2) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 2. Festival Floating Sky Lanterns (40+ arcs!)
    if (this.skyLanterns.length > 0) {
      const glow = NijiGlass.getGlowSprite(
        'lantern',
        'rgba(255, 245, 185, 0.95)',
        'rgba(255, 185, 65, 0.42)',
        'rgba(255, 140, 20, 0)',
        128
      );
      for (let i = 0; i < this.skyLanterns.length; i++) {
        const l = this.skyLanterns[i];
        const a = Math.min(1, l.life * 2);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const hs = l.size * 6.5;
        ctx.drawImage(glow, l.x - hs * 0.5, l.y - hs * 0.5, hs, hs);
        ctx.restore();

        ctx.fillStyle = NijiMath.hsl(l.hue, 98, 72);
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.4;
        NijiGlass.roundRectPath(ctx, l.x - l.size * 0.65, l.y - l.size * 0.9, l.size * 1.3, l.size * 1.6, l.size * 0.45);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Festival Stained-Glass Star Blossoms (gentle kaleidoscopic flower fireworks at 40+!)
    for (let i = 0; i < this.starBlossoms.length; i++) {
      const b = this.starBlossoms[i];
      const p = b.age / b.maxAge;
      const r = NijiMath.easeOutCubic(Math.min(1, p * 1.4)) * b.maxR;
      const alpha = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(p * 0.45);
      ctx.globalAlpha = NijiMath.clamp(alpha, 0, 1);
      for (let k = 0; k < b.petals; k++) {
        const ang = (k / b.petals) * Math.PI * 2;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        const pHue = (b.hue + k * 28) % 360;
        ctx.fillStyle = NijiMath.hsl(pHue, 96, 74, 0.85);
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang - 0.22) * r * 0.55, Math.sin(ang - 0.22) * r * 0.55);
        ctx.lineTo(px, py);
        ctx.lineTo(Math.cos(ang + 0.22) * r * 0.55, Math.sin(ang + 0.22) * r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Falling Stained-Glass Raindrops (teardrop crystal streaks!)
    for (let i = 0; i < this.raindrops.length; i++) {
      const d = this.raindrops[i];
      ctx.strokeStyle = NijiMath.hsl(d.hue, 92, 82, d.heavy ? 0.85 : 0.65);
      ctx.lineWidth = d.heavy ? 2.6 : 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.vx * 0.04, d.y - d.len);
      ctx.stroke();

      // Jewel glass droplet tip
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.heavy ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Prism Sparkles & Water Splash Glass Beads
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const a = NijiMath.clamp(p.life / p.maxLife, 0, 1);
      if (p.kind === 'splash') {
        ctx.fillStyle = NijiMath.hsl(p.hue, 92, 74, a);
        ctx.strokeStyle = 'rgba(15, 14, 24, ' + (a * 0.8).toFixed(2) + ')';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // 4-point cathedral diamond sparkle!
        const sz = p.size * (0.5 + 0.5 * a);
        ctx.fillStyle = NijiMath.hsl(p.hue, 100, 84, a);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - sz * 1.4);
        ctx.lineTo(p.x + sz * 0.45, p.y);
        ctx.lineTo(p.x, p.y + sz * 1.4);
        ctx.lineTo(p.x - sz * 0.45, p.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    void time;
  };

  // Interactive hit-tests for joyful taps on any character!
  NijiEntities.hitTestAnimal = function (x, y, arcCount) {
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (arcCount < 3 && a.kind !== 'fox') continue;
      if (arcCount >= 3 && arcCount < a.unlockArc) continue;
      if (Math.hypot(x - a.x, y - (a.y - 16)) < 36) return a;
    }
    return null;
  };

  NijiEntities.hitTestRainSpirit = function (x, y) {
    for (let i = 0; i < this.rainSpirits.length; i++) {
      const sp = this.rainSpirits[i];
      if (Math.hypot(x - sp.x, y - sp.y) < 34) return sp;
    }
    return null;
  };

  NijiEntities.hitTestVillager = function (x, y, arcCount) {
    for (let i = 0; i < this.villagers.length; i++) {
      const v = this.villagers[i];
      if (arcCount < v.unlockArc) continue;
      if (Math.hypot(x - v.x, y - (v.y - 14)) < 26) return v;
    }
    return null;
  };

  global.NijiEntities = NijiEntities;
})(window);
