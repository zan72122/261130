(function () {
  const Hana = (window.Hana = window.Hana || {});
  const M = Hana.Math;

  // Dramatic, unmistakable lighting & sky palettes for each stage
  const STAGE_THEMES = {
    morning: {
      skyTop: [132, 178, 224],
      skyMid: [192, 220, 236],
      skyLow: [242, 232, 210],
      sunGlow: [255, 240, 200],
      sunAlpha: 0.42,
      cloudTint: [255, 250, 242],
      cloudTintAlpha: 0.08,
      ambientTint: [255, 244, 220],
      ambientAlpha: 0.05,
      nightFactor: 0,
      sunsetFactor: 0,
      flowerDepth: 0,
      hillFar: [164, 194, 152],
      hillNear: [138, 174, 118],
    },
    day: {
      skyTop: [88, 154, 220],
      skyMid: [162, 208, 238],
      skyLow: [232, 236, 228],
      sunGlow: [255, 248, 216],
      sunAlpha: 0.34,
      cloudTint: [255, 255, 252],
      cloudTintAlpha: 0.04,
      ambientTint: [255, 252, 238],
      ambientAlpha: 0.02,
      nightFactor: 0,
      sunsetFactor: 0,
      flowerDepth: 0.05,
      hillFar: [148, 188, 138],
      hillNear: [122, 168, 108],
    },
    sunset: {
      skyTop: [86, 62, 128],
      skyMid: [218, 118, 106],
      skyLow: [254, 188, 112],
      sunGlow: [255, 164, 82],
      sunAlpha: 0.58,
      cloudTint: [255, 156, 102],
      cloudTintAlpha: 0.36,
      ambientTint: [236, 98, 56],
      ambientAlpha: 0.20,
      nightFactor: 0,
      sunsetFactor: 1,
      flowerDepth: 0.42,
      hillFar: [124, 84, 98],
      hillNear: [98, 66, 68],
    },
    night: {
      skyTop: [14, 22, 54],
      skyMid: [26, 40, 86],
      skyLow: [46, 64, 112],
      sunGlow: [188, 210, 255],
      sunAlpha: 0.14,
      cloudTint: [52, 74, 132],
      cloudTintAlpha: 0.56,
      ambientTint: [18, 30, 74],
      ambientAlpha: 0.44,
      nightFactor: 1,
      sunsetFactor: 0,
      flowerDepth: 0.35,
      hillFar: [32, 46, 76],
      hillNear: [24, 38, 62],
    },
    dawn: {
      skyTop: [108, 152, 220],
      skyMid: [228, 186, 206],
      skyLow: [255, 228, 174],
      sunGlow: [255, 234, 164],
      sunAlpha: 0.55,
      cloudTint: [255, 236, 214],
      cloudTintAlpha: 0.22,
      ambientTint: [255, 224, 176],
      ambientAlpha: 0.10,
      nightFactor: 0,
      sunsetFactor: 0.25,
      flowerDepth: 0.10,
      hillFar: [162, 184, 156],
      hillNear: [134, 168, 124],
    },
  };

  class World {
    constructor(audio) {
      this.audio = audio;
      this.time = 0;
      this.rng = M.mulberry32(20261130);

      // Core persistent flower tower state
      this.flowers = [];
      this.leaves = [];
      this.cloudMeadowFlowers = [];
      this.cloudMeadowTufts = [];
      this.cloudMeadowProgress = 0; // 0..1 unfolds at 60 flowers

      // 4-Axis Branching State
      this.warmth = 0.22;        // Axis 1: soil temperature (0..1) from stroking mound
      this.moisture = 0.25;      // Axis 2: watering history (0..1) from long-press rain
      this.lastSpecies = null;
      this.stageName = 'morning';

      // Smooth blended lighting theme (transitions unmistakably over ~2.2s)
      this.theme = this._cloneTheme(STAGE_THEMES.morning);

      // Stem growth spring (world Y units, 0 = mound top, 1140 = cloud bank)
      this.stemHeight = { value: 235, vel: 0 };
      this.targetStemHeight = 235;
      this.stemSwayPhase = 0;

      // Camera spring (starts intimate close-up, pulls back smoothly as stem grows!)
      this.camZoom = { value: 1.05, vel: 0 };
      this.camCenterY = { value: 135, vel: 0 };

      // Milestones (simple count thresholds — never fragile compound gates!)
      this.milestones = {
        beehive: { unlocked: false, anim: 0, y: 245 },
        birdNest: { unlocked: false, anim: 0, y: 505 },
        sunset: { unlocked: false },
        night: { unlocked: false },
        chicks: { unlocked: false, anim: 0 },
        cloudMeadow: { unlocked: false, anim: 0 },
      };

      // Active rain state (long press)
      this.rain = {
        active: false,
        x: 0,
        targetX: 0,
        alpha: 0,
        drops: [],
        spawnAcc: 0,
      };

      // Persistent traces & living ambient world
      this.soilImprints = [];   // warm finger-stroke trails on earth mound
      this.soilSprouts = [];    // persistent clay clover/moss tufts grown by rain
      this.fallenPetals = [];   // drifting & settled fallen clay petals
      this.particles = [];      // clay sparkles, hearts, splashes, steam, confetti
      this.motes = [];          // ambient sunlit dust & night fireflies
      this.driftingClouds = []; // midground drifting clay clouds
      this.stars = [];          // night sky clay stars
      this.moundDecor = [];     // static sculpted dirt clods & thumbprint pads on mound

      this._initStaticScenery();
      this._initStarterFlowers();
    }

    _cloneTheme(t) {
      return {
        skyTop: t.skyTop.slice(),
        skyMid: t.skyMid.slice(),
        skyLow: t.skyLow.slice(),
        sunGlow: t.sunGlow.slice(),
        sunAlpha: t.sunAlpha,
        cloudTint: t.cloudTint.slice(),
        cloudTintAlpha: t.cloudTintAlpha,
        ambientTint: t.ambientTint.slice(),
        ambientAlpha: t.ambientAlpha,
        nightFactor: t.nightFactor,
        sunsetFactor: t.sunsetFactor,
        flowerDepth: t.flowerDepth,
        hillFar: t.hillFar.slice(),
        hillNear: t.hillNear.slice(),
      };
    }

    _initStaticScenery() {
      // Pre-place rich clay dirt clods & thumbprint pads across the earth mound + bumpy ridge crest!
      for (let i = 0; i < 24; i++) {
        const x = -720 + (i / 23) * 1440 + (this.rng() - 0.5) * 38;
        const moundTopY = this.getMoundY(x);
        this.moundDecor.push({
          x,
          y: moundTopY - 2 + (this.rng() - 0.5) * 8,
          scale: 0.65 + this.rng() * 0.72,
          rot: (this.rng() - 0.5) * 0.45,
          isThumb: false,
          variant: (this.rng() * 3) | 0,
        });
      }
      for (let i = 0; i < 36; i++) {
        const x = (this.rng() - 0.5) * 1400;
        const moundTopY = this.getMoundY(x);
        const depth = 16 + this.rng() * 140;
        const isThumb = i < 10 && Math.abs(x) < 460 && depth > 18 && depth < 96;
        this.moundDecor.push({
          x,
          y: moundTopY - depth,
          scale: isThumb ? 0.95 + this.rng() * 0.55 : 0.48 + this.rng() * 0.85,
          rot: (this.rng() - 0.5) * 0.55,
          isThumb,
          variant: (this.rng() * (isThumb ? 2 : 3)) | 0,
        });
      }
      // Sort mound decor back-to-front (higher y drawn first)
      this.moundDecor.sort((a, b) => b.y - a.y);

      // Sculpted clay leaves spiraling up the full potential stem height
      for (let i = 0; i < 16; i++) {
        const y = 65 + i * 70 + (this.rng() - 0.5) * 20;
        const side = i % 2 === 0 ? -1 : 1;
        this.leaves.push({
          y,
          side,
          scale: 0.72 + this.rng() * 0.42,
          angle: side * (0.28 + this.rng() * 0.34),
          variant: i % 2,
          grow: 0,
        });
      }

      // Midground floating sculpted clay clouds
      const cloudDefs = [
        { x: -580, y: 360, scale: 1.05, speed: 7, variant: 0 },
        { x: 560, y: 420, scale: 1.15, speed: 5.5, variant: 1 },
        { x: -420, y: 740, scale: 0.85, speed: 8.5, variant: 2 },
        { x: 470, y: 810, scale: 0.95, speed: 6.5, variant: 0 },
        { x: -780, y: 980, scale: 1.35, speed: 4.5, variant: 1 },
        { x: 760, y: 940, scale: 1.25, speed: 5.0, variant: 2 },
      ];
      this.driftingClouds = cloudDefs;

      // Sculpted clay stars for night sky
      for (let i = 0; i < 34; i++) {
        this.stars.push({
          nx: this.rng(),
          ny: 0.04 + this.rng() * 0.58,
          scale: 0.35 + this.rng() * 0.75,
          phase: this.rng() * Math.PI * 2,
          speed: 1.4 + this.rng() * 2.2,
        });
      }

      // Ambient sunlit pollen / night firefly motes
      for (let i = 0; i < 28; i++) {
        this.motes.push({
          x: (this.rng() - 0.5) * 1100,
          y: 40 + this.rng() * 1100,
          vx: (this.rng() - 0.5) * 18,
          vy: (this.rng() - 0.5) * 12,
          phase: this.rng() * Math.PI * 2,
          size: 3 + this.rng() * 4.5,
        });
      }

      // Pre-plan the lush cloud-top flower meadow (unfolds dramatically at 60 flowers!)
      const meadowSpecies = ['sunflower', 'sakura', 'tulip', 'star', 'purple', 'nightWhite', 'hydrangea'];
      for (let i = 0; i < 28; i++) {
        const u = (i / 27) * 2 - 1; // -1..+1 across cloud top
        const mx = u * 430 + (this.rng() - 0.5) * 26;
        const arch = Math.cos(u * Math.PI * 0.48) * 58;
        const my = 1138 + arch + (this.rng() - 0.5) * 32;
        this.cloudMeadowFlowers.push({
          x: mx,
          y: my,
          species: meadowSpecies[i % meadowSpecies.length],
          variant: (this.rng() * 2) | 0,
          scale: 0.58 + this.rng() * 0.44,
          rot: (this.rng() - 0.5) * 0.5,
          delay: Math.abs(u) * 0.65 + this.rng() * 0.25,
          seed: this.rng() * 100,
        });
      }
      // Sort meadow flowers back-to-front
      this.cloudMeadowFlowers.sort((a, b) => b.y - a.y);

      for (let i = 0; i < 22; i++) {
        const u = (i / 21) * 2 - 1;
        this.cloudMeadowTufts.push({
          x: u * 440 + (this.rng() - 0.5) * 24,
          y: 1126 + Math.cos(u * Math.PI * 0.48) * 52 + (this.rng() - 0.5) * 18,
          scale: 0.7 + this.rng() * 0.6,
          delay: Math.abs(u) * 0.5,
        });
      }
    }

    // Start with 3 realistic, charming flowers on the sprouting stem (matches prompt: "最初は現実的な量（2〜3）から始まり")
    _initStarterFlowers() {
      this._addFlowerInternal({
        y: 34,
        sideOffset: -22,
        species: 'sunflower',
        warmth: 0.35,
        moisture: 0.2,
        instant: true,
      });
      this._addFlowerInternal({
        y: 92,
        sideOffset: 24,
        species: 'tulip',
        warmth: 0.25,
        moisture: 0.25,
        instant: true,
      });
      this._addFlowerInternal({
        y: 158,
        sideOffset: -10,
        species: 'sakura',
        warmth: 0.28,
        moisture: 0.28,
        instant: true,
      });
      this._updateTargets();
      this.stemHeight.value = this.targetStemHeight;
    }

    // Curved hill height of the sculpted brown clay earth mound
    getMoundY(x) {
      const k = x / 780;
      return -k * k * 145 + Math.sin(x * 0.015) * 4 + Math.cos(x * 0.037) * 2.5;
    }

    // Single thick twisting sculptural clay stem centerline (x at world height y)
    getStemPoint(y, timeOverride) {
      const t = timeOverride !== undefined ? timeOverride : this.time;
      const h = Math.max(1, this.stemHeight.value);
      const u = M.clamp(y / 1150, 0, 1.2);
      // Graceful S-curve twisting upward just like concept-hana-v2.webp
      const baseCurve = Math.sin(y * 0.0092) * 34 + Math.sin(y * 0.021 + 0.7) * 10;
      // Gentle living stop-motion sway that increases higher up the stem
      const steppedT = M.clayStep(t, 10);
      const sway =
        (Math.sin(steppedT * 1.15) * 0.65 + Math.sin(t * 0.85) * 0.35) *
        Math.pow(M.clamp(y / Math.max(h, 240), 0, 1), 1.4) *
        14;
      const baseTaper = M.smoothstep(0, 65, y);
      return {
        x: (baseCurve + sway) * baseTaper,
        y,
      };
    }

    // Stem radius at height y (thick braided root base tapering gently upward)
    getStemRadius(y) {
      const h = Math.max(220, this.stemHeight.value);
      const u = M.clamp(y / h, 0, 1);
      const baseFlare = Math.exp(-y * 0.018) * 18;
      return M.lerp(42, 19, Math.pow(u, 0.82)) + baseFlare;
    }

    // Determine time-of-day stage cleanly from total flower count (Axis 4)
    computeStageName(count) {
      if (count < 12) return 'morning';
      if (count < 25) return 'day';
      if (count < 35) return 'sunset';
      if (count < 60) return 'night';
      // 60+ reaches the clouds into glorious radiant dawn; continues cycling gently every 18 flowers
      const beyond = count - 60;
      const cycle = Math.floor(beyond / 18) % 4;
      return ['dawn', 'day', 'sunset', 'night'][cycle];
    }

    // Choose next flower species using Axis 2 (moisture) + Axis 4 (night) + anti-repeat delight
    pickSpecies() {
      const isNight = this.stageName === 'night' || this.theme.nightFactor > 0.55;
      const moist = this.moisture;
      const weights = {
        sunflower: 1.0,
        tulip: 1.0,
        sakura: 1.0,
        star: 0.75,
        purple: 0.75,
        hydrangea: 0.25,
        nightWhite: 0.04,
      };

      if (moist < 0.38) {
        // Dry sunny spell -> bright big cheerful flowers!
        weights.sunflower = 2.4;
        weights.tulip = 2.1;
        weights.sakura = 1.6;
        weights.star = 0.65;
        weights.purple = 0.5;
        weights.hydrangea = 0.15;
      } else if (moist > 0.60) {
        // Watered moist spell -> dewy cool purple, star, hydrangea clusters & white blooms!
        weights.sunflower = 0.45;
        weights.tulip = 0.7;
        weights.sakura = 0.9;
        weights.star = 2.1;
        weights.purple = 2.4;
        weights.hydrangea = 2.5;
        weights.nightWhite = 0.75;
      }

      if (isNight) {
        // Night stage (35+): luminous night-blooming white flowers shine!
        weights.nightWhite = 4.6;
        weights.purple *= 1.5;
        weights.star *= 1.4;
        weights.sunflower *= 0.35;
      }

      if (this.stageName === 'sunset') {
        weights.tulip *= 1.5;
        weights.sunflower *= 1.35;
        weights.purple *= 1.25;
      }

      // Reduce immediate back-to-back identical species so "next bloom" always feels surprising!
      if (this.lastSpecies && weights[this.lastSpecies]) {
        weights[this.lastSpecies] *= 0.38;
      }

      let total = 0;
      const keys = Object.keys(weights);
      for (let i = 0; i < keys.length; i++) total += weights[keys[i]];
      let roll = this.rng() * total;
      for (let i = 0; i < keys.length; i++) {
        roll -= weights[keys[i]];
        if (roll <= 0) {
          this.lastSpecies = keys[i];
          return keys[i];
        }
      }
      return 'sakura';
    }

    // Core action: Tap -> bloom 1 new permanent flower near tapped world position!
    bloomAt(worldX, worldY) {
      const countNext = this.flowers.length + 1;
      // Update stage first so the 35th flower immediately can bloom as a nightWhite flower!
      this.stageName = this.computeStageName(countNext);

      // Grow stem target first so upper taps land smoothly on fresh stem height
      const nextMaxY = this._computeTargetStemHeight(countNext);
      const minY = 26;
      const maxY = Math.min(nextMaxY - 12, 1148);

      // Honor the child's tapped Y height!
      // If tapped above the current tip or near sky, place near the growing crown.
      let targetY;
      if (worldY > this.stemHeight.value - 25) {
        targetY = M.clamp(nextMaxY - 22 - this.rng() * 34, minY, maxY);
      } else if (worldY < 10) {
        // Tapped low on mound -> cluster near lower stem base
        targetY = M.clamp(28 + this.rng() * 68, minY, maxY);
      } else {
        targetY = M.clamp(worldY + (this.rng() - 0.5) * 28, minY, maxY);
      }

      const stemPt = this.getStemPoint(targetY);
      const stemR = this.getStemRadius(targetY);

      // Honor left/right tap side around the stem while keeping flower firmly attached to stem!
      let sideBias = M.clamp((worldX - stemPt.x) / 90, -1, 1);
      if (Math.abs(sideBias) < 0.18) {
        sideBias = (this.flowers.length % 2 === 0 ? 1 : -1) * (0.45 + this.rng() * 0.45);
      }
      let sideOffset = sideBias * (stemR * 0.95 + 14);

      // Gentle spacing nudge against immediate neighbors so every flower reads clearly
      for (let tries = 0; tries < 5; tries++) {
        let tooClose = false;
        for (let i = this.flowers.length - 1; i >= Math.max(0, this.flowers.length - 20); i--) {
          const f = this.flowers[i];
          const dy = f.y - targetY;
          const dx = f.sideOffset - sideOffset;
          if (dx * dx + dy * dy < 34 * 34) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) break;
        targetY = M.clamp(targetY + (this.rng() - 0.35) * 44, minY, maxY);
        sideOffset = -sideOffset * (0.75 + this.rng() * 0.4);
      }

      // If past 60 flowers and tapping up in the cloud meadow, also enrich the cloud meadow!
      const onCloudMeadow = this.milestones.cloudMeadow.unlocked && worldY > 1090;
      const species = this.pickSpecies();

      const flower = this._addFlowerInternal({
        y: onCloudMeadow ? M.clamp(worldY, 1125, 1215) : targetY,
        sideOffset: onCloudMeadow ? M.clamp(worldX, -420, 420) : sideOffset,
        onCloudMeadow,
        species,
        warmth: this.warmth,
        moisture: this.moisture,
        instant: false,
      });

      this._updateTargets();
      this._checkMilestones();

      // Joyful clay pop particles at bloom site!
      const pos = this.getFlowerWorldPos(flower);
      this._spawnBloomParticles(pos.x, pos.y, flower);

      if (this.audio) {
        this.audio.playBloom(
          this.flowers.length,
          flower.species,
          flower.warmth,
          this.stageName === 'night'
        );
      }

      return flower;
    }

    _addFlowerInternal(cfg) {
      const idx = this.flowers.length;
      const warmth = cfg.warmth || 0;
      const moisture = cfg.moisture || 0;

      // Axis 1: Soil warmth dramatically enlarges & opens flowers!
      const warmthScale = 0.84 + warmth * 0.56;
      const speciesBaseScale =
        cfg.species === 'sunflower'
          ? 1.18
          : cfg.species === 'nightWhite'
          ? 1.12
          : cfg.species === 'tulip'
          ? 1.02
          : cfg.species === 'hydrangea'
          ? 1.06
          : 0.90;

      const finalScale = speciesBaseScale * warmthScale * (0.92 + this.rng() * 0.16);
      const variants = cfg.species === 'sunflower' || cfg.species === 'tulip' ? 3 : 2;

      const flower = {
        id: idx,
        orderIndex: idx,
        y: cfg.y,
        sideOffset: cfg.sideOffset,
        onCloudMeadow: !!cfg.onCloudMeadow,
        species: cfg.species,
        variant: (this.rng() * variants) | 0,
        scale: finalScale,
        warmth,
        moisture,
        stageAtBloom: this.stageName,
        rot: cfg.species === 'tulip' ? (cfg.sideOffset >= 0 ? 0.28 : -0.28) + (this.rng() - 0.5) * 0.25 : (this.rng() - 0.5) * 0.65,
        age: cfg.instant ? 5 : 0,
        wiggle: cfg.instant ? 0 : 1,
        dew: moisture > 0.5 ? 0.65 + this.rng() * 0.35 : 0,
        seed: this.rng() * 100,
        zBias: this.rng() * 0.35 + (cfg.species === 'sunflower' || cfg.species === 'nightWhite' ? 0.2 : 0),
        petalShedTimer: 7 + this.rng() * 14,
      };
      this.flowers.push(flower);
      return flower;
    }

    getFlowerWorldPos(flower) {
      if (flower.onCloudMeadow) {
        return { x: flower.sideOffset, y: flower.y };
      }
      const sp = this.getStemPoint(flower.y);
      return {
        x: sp.x + flower.sideOffset,
        y: sp.y,
      };
    }

    _computeTargetStemHeight(count) {
      // Smooth progression: 3 flowers -> 235, 10 -> 395, 18 -> 565, 25 -> 700, 35 -> 860, 45 -> 995, 60 -> 1155 (pierces clouds!)
      const p = M.clamp((count - 3) / 57, 0, 1);
      return 235 + Math.pow(p, 0.86) * 925;
    }

    _updateTargets() {
      const count = this.flowers.length;
      this.targetStemHeight = this._computeTargetStemHeight(count);
      this.stageName = this.computeStageName(count);
    }

    _checkMilestones() {
      const n = this.flowers.length;
      const m = this.milestones;

      if (!m.beehive.unlocked && n >= 10) {
        m.beehive.unlocked = true;
        if (this.audio) this.audio.playMilestone(10);
        const sp = this.getStemPoint(m.beehive.y);
        this._spawnCelebrationBurst(sp.x - 52, m.beehive.y, [248, 204, 72], 14);
      }
      if (!m.birdNest.unlocked && n >= 18) {
        m.birdNest.unlocked = true;
        if (this.audio) this.audio.playMilestone(18);
        const sp = this.getStemPoint(m.birdNest.y);
        this._spawnCelebrationBurst(sp.x + 56, m.birdNest.y, [156, 214, 242], 16);
      }
      if (!m.sunset.unlocked && n >= 25) {
        m.sunset.unlocked = true;
        if (this.audio) this.audio.playMilestone(25);
        this._spawnCelebrationBurst(0, this.stemHeight.value * 0.75, [255, 168, 96], 18);
      }
      if (!m.night.unlocked && n >= 35) {
        m.night.unlocked = true;
        if (this.audio) this.audio.playMilestone(35);
        this._spawnCelebrationBurst(0, this.stemHeight.value * 0.82, [255, 244, 178], 20);
      }
      if (!m.chicks.unlocked && n >= 45) {
        m.chicks.unlocked = true;
        if (this.audio) this.audio.playMilestone(45);
        const sp = this.getStemPoint(m.birdNest.y);
        this._spawnCelebrationBurst(sp.x + 56, m.birdNest.y + 24, [254, 224, 98], 22);
      }
      if (!m.cloudMeadow.unlocked && n >= 60) {
        m.cloudMeadow.unlocked = true;
        if (this.audio) this.audio.playMilestone(60);
        for (let i = -2; i <= 2; i++) {
          this._spawnCelebrationBurst(i * 150, 1185, [255, 224, 152], 12);
        }
      }
    }

    // Input 1: Stroke the earth mound -> warms soil, leaves tactile finger trail!
    strokeSoil(worldX, worldY, dt) {
      this.warmth = M.clamp(this.warmth + dt * 0.42, 0, 1);
      const moundY = this.getMoundY(worldX);
      const clampedY = M.clamp(worldY, moundY - 120, moundY - 6);

      // Persistent fading finger-press warmth imprint on clay mound
      if (this.soilImprints.length === 0 || Math.hypot(
        this.soilImprints[this.soilImprints.length - 1].x - worldX,
        this.soilImprints[this.soilImprints.length - 1].y - clampedY
      ) > 22) {
        this.soilImprints.push({
          x: worldX,
          y: clampedY,
          radius: 26 + this.warmth * 16,
          life: 1.0,
          rot: (this.rng() - 0.5) * 0.7,
        });
        if (this.soilImprints.length > 26) this.soilImprints.shift();
      }

      // Rising warm terracotta-gold clay sparkles
      if (this.rng() < 0.45) {
        this.particles.push({
          kind: 'warmth',
          x: worldX + (this.rng() - 0.5) * 32,
          y: clampedY + 6,
          vx: (this.rng() - 0.5) * 18,
          vy: 28 + this.rng() * 34,
          size: 4 + this.rng() * 5,
          life: 1,
          decay: 0.75 + this.rng() * 0.4,
          color: [255, 198, 108],
        });
      }

      if (this.audio) this.audio.playSoilStroke(this.warmth);
    }

    // Input 3: Long press -> summon clay raincloud!
    setRain(active, worldX) {
      this.rain.active = active;
      if (active) {
        this.rain.targetX = M.clamp(worldX, -420, 420);
        if (this.rain.alpha < 0.05) {
          this.rain.x = this.rain.targetX;
        }
      }
    }

    _spawnBloomParticles(x, y, flower) {
      const paletteMap = {
        sunflower: [255, 214, 72],
        tulip: [244, 138, 152],
        sakura: [252, 184, 202],
        star: [164, 206, 246],
        purple: [188, 148, 232],
        hydrangea: [164, 212, 244],
        nightWhite: [255, 244, 186],
      };
      const col = paletteMap[flower.species] || [255, 224, 142];
      const count = flower.warmth > 0.45 ? 12 : 7;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + this.rng() * 0.5;
        const spd = 45 + this.rng() * 75;
        this.particles.push({
          kind: 'clayDot',
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd + 20,
          size: 4 + this.rng() * 5.5,
          life: 1,
          decay: 1.1 + this.rng() * 0.4,
          color: col,
        });
      }
    }

    _spawnCelebrationBurst(x, y, col, count) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + this.rng() * 0.4;
        const spd = 65 + this.rng() * 115;
        this.particles.push({
          kind: 'star',
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd + 35,
          size: 7 + this.rng() * 6,
          life: 1,
          decay: 0.58 + this.rng() * 0.25,
          color: col,
        });
      }
    }

    spawnCharacterReaction(x, y, color) {
      for (let i = 0; i < 5; i++) {
        this.particles.push({
          kind: 'heart',
          x: x + (this.rng() - 0.5) * 24,
          y: y + 20 + this.rng() * 16,
          vx: (this.rng() - 0.5) * 28,
          vy: 38 + this.rng() * 34,
          size: 6 + this.rng() * 4,
          life: 1,
          decay: 0.72 + this.rng() * 0.25,
          color: color || [248, 152, 168],
        });
      }
    }

    update(dt) {
      this.time += dt;

      // 1. Smoothly transition lighting theme toward current stage (unmistakable shifts!)
      const targetTheme = STAGE_THEMES[this.stageName] || STAGE_THEMES.morning;
      const blend = 1 - Math.exp(-dt * 1.45);
      this.theme.skyTop = M.lerpRGB(this.theme.skyTop, targetTheme.skyTop, blend);
      this.theme.skyMid = M.lerpRGB(this.theme.skyMid, targetTheme.skyMid, blend);
      this.theme.skyLow = M.lerpRGB(this.theme.skyLow, targetTheme.skyLow, blend);
      this.theme.sunGlow = M.lerpRGB(this.theme.sunGlow, targetTheme.sunGlow, blend);
      this.theme.cloudTint = M.lerpRGB(this.theme.cloudTint, targetTheme.cloudTint, blend);
      this.theme.ambientTint = M.lerpRGB(this.theme.ambientTint, targetTheme.ambientTint, blend);
      this.theme.hillFar = M.lerpRGB(this.theme.hillFar, targetTheme.hillFar, blend);
      this.theme.hillNear = M.lerpRGB(this.theme.hillNear, targetTheme.hillNear, blend);
      this.theme.sunAlpha = M.lerp(this.theme.sunAlpha, targetTheme.sunAlpha, blend);
      this.theme.cloudTintAlpha = M.lerp(this.theme.cloudTintAlpha, targetTheme.cloudTintAlpha, blend);
      this.theme.ambientAlpha = M.lerp(this.theme.ambientAlpha, targetTheme.ambientAlpha, blend);
      this.theme.nightFactor = M.lerp(this.theme.nightFactor, targetTheme.nightFactor, blend);
      this.theme.sunsetFactor = M.lerp(this.theme.sunsetFactor, targetTheme.sunsetFactor, blend);
      this.theme.flowerDepth = M.lerp(this.theme.flowerDepth, targetTheme.flowerDepth, blend);

      // 2. Step stem height & smooth pulling-back camera
      M.stepSpring(this.stemHeight, this.targetStemHeight, 26, 6.2, dt);

      // Camera frames the earth mound at bottom and smoothly zooms out as tower climbs to 1150+!
      const desiredTopY = this.milestones.cloudMeadow.unlocked
        ? 1355
        : Math.max(430, this.stemHeight.value + 215);
      const desiredBottomY = -175;
      const desiredSpanY = desiredTopY - desiredBottomY;
      // Reference viewport span at zoom 1.0 is 620 world units
      const targetZoom = M.clamp(620 / desiredSpanY, 0.405, 1.04);
      const targetCenterY = (desiredTopY + desiredBottomY) * 0.5;
      M.stepSpring(this.camZoom, targetZoom, 14, 5.4, dt);
      M.stepSpring(this.camCenterY, targetCenterY, 14, 5.4, dt);

      // 3. Natural gentle decay of soil warmth & moisture (living changing world!)
      this.warmth = Math.max(0.10, this.warmth - dt * 0.022);
      if (this.rain.active) {
        this.moisture = M.clamp(this.moisture + dt * 0.24, 0, 1);
      } else {
        this.moisture = Math.max(0.14, this.moisture - dt * 0.012);
      }

      // 4. Update milestones reveal animations
      if (this.milestones.beehive.unlocked) {
        this.milestones.beehive.anim = Math.min(1, this.milestones.beehive.anim + dt * 1.6);
      }
      if (this.milestones.birdNest.unlocked) {
        this.milestones.birdNest.anim = Math.min(1, this.milestones.birdNest.anim + dt * 1.5);
      }
      if (this.milestones.chicks.unlocked) {
        this.milestones.chicks.anim = Math.min(1, this.milestones.chicks.anim + dt * 1.4);
      }
      if (this.milestones.cloudMeadow.unlocked) {
        this.milestones.cloudMeadow.anim = Math.min(1, this.milestones.cloudMeadow.anim + dt * 0.65);
        this.cloudMeadowProgress = this.milestones.cloudMeadow.anim;
      }

      // 5. Update leaves growing out as stem passes their height
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        if (this.stemHeight.value > lf.y + 16) {
          lf.grow = Math.min(1, lf.grow + dt * 1.8);
        }
      }

      // 6. Update flowers: spring bloom open, dew evaporation, gentle petal shedding (living trace!)
      for (let i = 0; i < this.flowers.length; i++) {
        const f = this.flowers[i];
        f.age += dt;
        if (f.wiggle > 0) f.wiggle = Math.max(0, f.wiggle - dt * 1.7);
        if (this.rain.active) {
          f.dew = Math.min(1, f.dew + dt * 0.35);
        } else if (f.dew > 0) {
          f.dew = Math.max(0, f.dew - dt * 0.028);
        }
        // Occasional gentle falling clay petal trace so even idle worlds change & accumulate
        f.petalShedTimer -= dt;
        if (f.petalShedTimer <= 0) {
          f.petalShedTimer = 18 + this.rng() * 24;
          if (this.fallenPetals.length < 44 && this.rng() < 0.45) {
            const p = this.getFlowerWorldPos(f);
            this._spawnFallenPetal(p.x, p.y, f.species);
          }
        }
      }

      // 7. Update raincloud & falling clay raindrops
      this.rain.alpha = M.lerp(this.rain.alpha, this.rain.active ? 1 : 0, 1 - Math.exp(-dt * 6));
      this.rain.x = M.lerp(this.rain.x, this.rain.targetX, 1 - Math.exp(-dt * 7));
      const rainCloudY = Math.min(this.stemHeight.value + 165, 1190);
      if (this.rain.active && this.rain.alpha > 0.25) {
        this.rain.spawnAcc += dt * 26;
        while (this.rain.spawnAcc >= 1) {
          this.rain.spawnAcc -= 1;
          this.rain.drops.push({
            x: this.rain.x + (this.rng() - 0.5) * 210,
            y: rainCloudY - 18,
            vx: -14 + (this.rng() - 0.5) * 14,
            vy: -310 - this.rng() * 110,
            scale: 0.65 + this.rng() * 0.45,
          });
          if (this.audio) this.audio.playRainDrop();
        }
      }
      for (let i = this.rain.drops.length - 1; i >= 0; i--) {
        const d = this.rain.drops[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const groundY = this.getMoundY(d.x);
        if (d.y <= groundY) {
          // Splash clay droplets + occasionally sprout persistent tiny green clay clover/moss!
          this.particles.push({
            kind: 'splash',
            x: d.x,
            y: groundY + 4,
            vx: (this.rng() - 0.5) * 52,
            vy: 34 + this.rng() * 38,
            size: 3.5 + this.rng() * 2.5,
            life: 1,
            decay: 2.4,
            color: [176, 224, 252],
          });
          if (this.soilSprouts.length < 36 && Math.abs(d.x) < 540 && this.rng() < 0.08) {
            this.soilSprouts.push({
              x: d.x,
              y: groundY - this.rng() * 14,
              grow: 0,
              scale: 0.65 + this.rng() * 0.55,
              lean: (this.rng() - 0.5) * 0.5,
            });
          }
          this.rain.drops.splice(i, 1);
        }
      }

      // 8. Update persistent soil sprouts & fading warmth imprints
      for (let i = 0; i < this.soilSprouts.length; i++) {
        this.soilSprouts[i].grow = Math.min(1, this.soilSprouts[i].grow + dt * 1.4);
      }
      for (let i = this.soilImprints.length - 1; i >= 0; i--) {
        this.soilImprints[i].life -= dt * 0.085;
        if (this.soilImprints[i].life <= 0) this.soilImprints.splice(i, 1);
      }

      // 9. Update drifting & settled fallen clay petals
      for (let i = 0; i < this.fallenPetals.length; i++) {
        const p = this.fallenPetals[i];
        if (!p.settled) {
          p.phase += dt * 2.6;
          p.x += (Math.sin(p.phase) * 28 + p.vx) * dt;
          p.y += p.vy * dt;
          p.rot += dt * 1.5;
          const groundY = this.getMoundY(p.x) - p.settleDepth;
          if (p.y <= groundY) {
            p.y = groundY;
            p.settled = true;
          }
        }
      }

      // 10. Update drifting midground clay clouds & ambient motes
      for (let i = 0; i < this.driftingClouds.length; i++) {
        const c = this.driftingClouds[i];
        c.x += c.speed * dt;
        if (c.x > 1150) c.x = -1150;
      }

      for (let i = 0; i < this.motes.length; i++) {
        const mo = this.motes[i];
        mo.phase += dt * 1.3;
        mo.x += (mo.vx + Math.sin(mo.phase) * 10) * dt;
        mo.y += (mo.vy + Math.cos(mo.phase * 0.8) * 8) * dt;
        if (mo.x > 700) mo.x = -700;
        if (mo.x < -700) mo.x = 700;
        if (mo.y > 1280) mo.y = 40;
        if (mo.y < 30) mo.y = 1220;
      }

      // 11. Update transient particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'clayDot' || p.kind === 'splash') {
          p.vy -= 140 * dt;
        }
        p.life -= p.decay * dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
    }

    _spawnFallenPetal(x, y, species) {
      const cols = {
        sunflower: [248, 206, 62],
        tulip: [238, 132, 146],
        sakura: [250, 178, 196],
        star: [164, 198, 240],
        purple: [182, 140, 224],
        hydrangea: [168, 204, 242],
        nightWhite: [248, 246, 232],
      };
      this.fallenPetals.push({
        x,
        y,
        vx: (this.rng() - 0.5) * 14,
        vy: -32 - this.rng() * 18,
        phase: this.rng() * Math.PI * 2,
        rot: this.rng() * Math.PI * 2,
        scale: 0.7 + this.rng() * 0.5,
        color: cols[species] || [248, 184, 198],
        settled: false,
        settleDepth: 4 + this.rng() * 48,
      });
    }
  }

  Hana.World = World;
})();
