// world.js — Living Storybook Simulation, 4-Axis Branching Engine, Persistent Bouquet & Ensemble Cast

(function (global) {
  'use strict';

  const World = {};

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  World.create = function () {
    const state = {
      time: 0,
      idleTime: 0,
      hasInteracted: false,

      // Viewport metrics (updated by main.js)
      w: 1024,
      h: 768,

      // ------------------------------------------------------------------
      // 4 INDEPENDENT BRANCHING AXES
      // ------------------------------------------------------------------
      // Axis 1: Inflation size history (0 = many tiny balloons, 1 = many big balloons)
      axisSize: 0.5,
      sizeSum: 1.5,
      sizeSamples: 3,

      // Axis 2: Total count -> smooth altitude (0.0 village -> 5.0+ moon climax)
      altitude: 0.0,
      targetAltitude: 0.0,
      altitudeLayer: 0,

      // Axis 3: Wind (horizontal drag) history -> drift direction & encounter bias
      windForce: 0,          // current active wind (-1..+1+)
      windVisual: 0,         // smoothed visual sway
      windBias: 0,           // cumulative directional preference (-1 left .. +1 right)
      worldX: 0,             // horizontal world pan offset

      // Axis 4: Tempo -> recent action cadence (0..1) drives bird flock size & liveliness
      actionTimestamps: [],
      axisTempo: 0.2,

      // ------------------------------------------------------------------
      // HERO: BEAR + PERSISTENT BALLOON BOUQUET
      // ------------------------------------------------------------------
      bear: {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        dipOffset: 0,     // tiny playful dip if a pump balloon pops (recovers swiftly!)
        dipVel: 0,
        swayAngle: 0,
        kickPhase: 0,
        mood: 'happy',
        moodTimer: 0,
        blinkTimer: 2.5,
        blinking: false,
      },
      balloons: [],
      nextBalloonId: 1,
      recentColorIdx: -1,

      // Active pumping balloon (long-press input)
      pump: {
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        x: 0,
        y: 0,
        startTime: 0,
        progress: 0, // 0..1 (pops joyfully past 1.0)
        shape: 'round',
        colorIdx: 0,
        pattern: 'plain',
        variant: 0,
        convertedToWind: false,
      },

      // Milestones (loose, guaranteed thresholds: 8, 16, 26, 40, 55)
      milestones: {
        birds: false,      // 8
        sheep: false,      // 16
        airship: false,    // 26
        stars: false,      // 40
        moon: false,       // 55
      },
      milestonePulse: 0,
      celebrationTimer: 0,

      // ------------------------------------------------------------------
      // ENSEMBLE CAST (with mutual inter-character interactions!)
      // ------------------------------------------------------------------
      villagers: [],
      windowGlow: 0.18,
      birds: [],
      sheep: [],
      airship: {
        active: false,
        x: -350,
        y: 220,
        dir: 1,
        variant: 0,
        wavePhase: 0,
        propAngle: 0,
        flagPhase: 0,
        greeted: false,
        cooldown: 0,
      },
      moon: {
        enter: 0,          // 0..1 entrance progress
        x: 0,
        y: 0,
        rabbits: [],
        giftTimer: 4.0,
      },

      // ------------------------------------------------------------------
      // BACKGROUND CLOUDS, STARS & EVOLVING WATERCOLOR TRACES
      // ------------------------------------------------------------------
      clouds: [],
      stars: [],
      shootingStars: [],
      traces: [],          // persistent fading watercolor blooms, wind ribbons, chimney smoke, cloud wisps
      sparkles: [],        // pop confetti, stardust, celebration petals
      ambientBreezeTimer: 9.0,
    };

    initInitialScenery(state);
    return state;
  };

  // Compute altitude (0.0 -> 5.2) smoothly from balloon count so every milestone lands squarely on its layer
  function countToAltitude(count) {
    // 3 -> 0.05 (Village), 8 -> 1.0 (Birds), 16 -> 2.0 (Cloud Sheep),
    // 26 -> 3.0 (Airship), 40 -> 4.0 (Starry Sky), 55 -> 5.0 (Moon Climax)
    if (count <= 3) return 0.05;
    if (count <= 8) return lerp(0.05, 1.0, (count - 3) / 5);
    if (count <= 16) return lerp(1.0, 2.0, (count - 8) / 8);
    if (count <= 26) return lerp(2.0, 3.0, (count - 16) / 10);
    if (count <= 40) return lerp(3.0, 4.0, (count - 26) / 14);
    if (count <= 55) return lerp(4.0, 5.0, (count - 40) / 15);
    return 5.0 + Math.min(0.45, (count - 55) * 0.015);
  }

  function initInitialScenery(state) {
    // Ground villagers cheering from the village lanes
    const vColors = ['#c95348', '#4c7399', '#e1b14c', '#5e9176', '#8d759a', '#dc8d6c'];
    for (let i = 0; i < 12; i++) {
      state.villagers.push({
        u: 0.22 + (i / 11) * 0.56 + (Math.random() - 0.5) * 0.02,
        color: vColors[i % vColors.length],
        wave: Math.random() * Math.PI * 2,
        cheerTimer: 0,
      });
    }

    // Parallax watercolor clouds distributed across altitude bands
    for (let i = 0; i < 18; i++) {
      state.clouds.push({
        x: Math.random() * 1.4 - 0.2,    // normalized screen x
        altBand: 0.2 + (i / 18) * 3.8,   // altitude band where cloud lives
        yOffset: (Math.random() - 0.5) * 0.35,
        scale: 0.55 + Math.random() * 0.85,
        speed: 0.008 + Math.random() * 0.014,
        tint: i % 3,
        variant: i % 3,
        depth: 0.35 + (i % 4) * 0.2,
        parted: 0,                       // subtle split trace when bear passes near
      });
    }

    // Watercolor splatter starfield (varied sizes & warm/cool tints like concept-fuusen-v2.webp)
    for (let i = 0; i < 165; i++) {
      state.stars.push({
        x: Math.random(),
        y: Math.random() * 0.78,
        r: 0.7 + Math.pow(Math.random(), 2.2) * 2.8,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.0 + Math.random() * 2.4,
        warmth: Math.random(),
        isFourPoint: Math.random() < 0.14,
      });
    }

    // Moon rabbits (4 lively bunnies seated along the inner crescent curve)
    const rabbitDefs = [
      { ox: 18, oy: 66, facing: -1, scale: 0.96, phase: 0.0 },
      { ox: 48, oy: 36, facing: -1, scale: 0.86, phase: 1.5 },
      { ox: 64, oy: -12, facing: -1, scale: 0.82, phase: 2.9 },
      { ox: -16, oy: 74, facing: -1, scale: 0.78, phase: 4.2 },
    ];
    for (const def of rabbitDefs) {
      state.moon.rabbits.push({
        ox: def.ox,
        oy: def.oy,
        facing: def.facing,
        scale: def.scale,
        hopPhase: def.phase,
        wavePhase: def.phase * 1.3,
        excited: 0,
      });
    }

    // Start with 3 charming realistic balloons (matching "最初は現実的な量（2〜3）から始まり")
    const starters = [
      { shape: 'round', colorIdx: 0, pattern: 'plain', sizeNorm: 0.52 },
      { shape: 'oval', colorIdx: 1, pattern: 'stars', sizeNorm: 0.58 },
      { shape: 'round', colorIdx: 2, pattern: 'stripes', sizeNorm: 0.48 },
    ];
    for (let i = 0; i < starters.length; i++) {
      const s = starters[i];
      addBalloonInternal(state, {
        shape: s.shape,
        colorIdx: s.colorIdx,
        pattern: s.pattern,
        sizeNorm: s.sizeNorm,
        spawnX: 0,
        spawnY: -100 - i * 16,
        fromStart: true,
      });
    }
    state.altitude = countToAltitude(state.balloons.length);
    state.targetAltitude = state.altitude;
  }

  // Pick next varied balloon attributes so "次は何が出るか" is always delightful
  World.pickBalloonStyle = function (state, forceStar) {
    const count = state.balloons.length;
    // Choose shape with rich variety (hearts & stars emerge delightfully, extra stars at 40+)
    let shape = 'round';
    const r = Math.random();
    if (forceStar) {
      shape = 'star';
    } else if (count >= 40 && r < 0.30) {
      shape = 'star';
    } else if (r < 0.14) {
      shape = 'heart';
    } else if (r < 0.25) {
      shape = 'star';
    } else if (r < 0.62) {
      shape = 'oval';
    } else {
      shape = 'round';
    }

    // Color distinct from previous balloon
    let colorIdx;
    if (forceStar) {
      colorIdx = Math.random() < 0.65 ? 9 : 1; // golden star tones
    } else {
      const maxCol = count >= 40 ? 10 : 9;
      do {
        colorIdx = Math.floor(Math.random() * maxCol);
      } while (colorIdx === state.recentColorIdx);
    }
    state.recentColorIdx = colorIdx;

    // Pattern — star patterns blossom prominently once in Starry Sky (40+)
    let pattern = 'plain';
    const pr = Math.random();
    if (forceStar) {
      pattern = 'glowStar';
    } else if (count >= 40) {
      if (pr < 0.42) pattern = 'glowStar';
      else if (pr < 0.62) pattern = 'stars';
      else if (pr < 0.78) pattern = 'stripes';
      else if (pr < 0.90) pattern = 'marbled';
      else pattern = 'dots';
    } else {
      if (shape === 'heart') pattern = pr < 0.7 ? 'plain' : 'marbled';
      else if (shape === 'star') pattern = pr < 0.65 ? 'glowStar' : 'stars';
      else if (pr < 0.30) pattern = 'stripes';
      else if (pr < 0.48) pattern = 'stars';
      else if (pr < 0.64) pattern = 'dots';
      else if (pr < 0.80) pattern = 'marbled';
      else pattern = 'plain';
    }

    const variant = Math.floor(Math.random() * 3);
    return { shape, colorIdx, pattern, variant };
  };

  // Recompute organic bouquet target slots so the silhouette ALWAYS reads clearly as a lush bouquet
  // Axis 1 (axisSize) visibly shapes the silhouette: bigger balloons -> airy towering dome; smaller -> dense fizzy cluster
  function recomputeBouquetSlots(state) {
    const list = state.balloons;
    const n = list.length;
    if (n === 0) return;

    // Scale gently as bouquet grows huge so even 70+ balloons frame gracefully on screen
    const crownScale = n <= 12 ? 1.0 : n <= 35 ? lerp(1.0, 0.84, (n - 12) / 23) : lerp(0.84, 0.70, clamp((n - 35) / 45, 0, 1));
    const goldenAngle = 2.399963229728653;

    // Axis 1 shapes bouquet aspect ratio (tall billowing dome vs wide fizzy cloud)
    const domeHeightMult = lerp(0.92, 1.18, state.axisSize);
    const domeWidthMult = lerp(1.14, 0.96, state.axisSize);

    // Base bouquet center sits gracefully above bear's lifted paws (offset slightly left like concept!)
    const baseHeight = (92 + Math.min(95, Math.sqrt(n) * 14)) * crownScale;

    for (let i = 0; i < n; i++) {
      const b = list[i];
      if (n <= 3) {
        // Neat charming 2-3 balloon starter spread
        const spread = (i - (n - 1) * 0.5) * 34;
        b.slotX = -16 + spread;
        b.slotY = -102 - (i === 1 ? 14 : 0);
        b.depth = i === 1 ? 0.5 : 0.7;
      } else {
        // Phyllotaxis golden-angle teardrop packing for an organic storybook bouquet
        const t = (i + 0.5) / n;
        const rad = Math.sqrt(t) * (34 + Math.sqrt(n) * 13.8) * crownScale;
        const theta = i * goldenAngle + 0.45;
        // Larger balloons naturally rise slightly higher in the bouquet
        const sizeLift = (b.sizeNorm - 0.5) * 28;
        const rawX = Math.cos(theta) * rad * 1.06 * domeWidthMult;
        const rawY = Math.sin(theta) * rad * 0.88 * domeHeightMult;
        // Slight teardrop taper at bottom so strings fan gracefully toward bear's paws
        const bottomPull = rawY > 0 ? rawY * 0.14 : 0;
        b.slotX = -18 + rawX * (1 - bottomPull * 0.004);
        b.slotY = -baseHeight + rawY - sizeLift;
        // Deterministic depth so front/back layering stays calm and never flickers
        b.depth = ((i * 73) % 100) / 100;
      }
      b.displayScale = crownScale;
    }
  }

  function addBalloonInternal(state, opts) {
    const sizeNorm = clamp(opts.sizeNorm, 0.12, 1.0);
    const baseRadius = lerp(19, 44, sizeNorm);
    const b = {
      id: state.nextBalloonId++,
      shape: opts.shape,
      colorIdx: opts.colorIdx,
      pattern: opts.pattern,
      variant: opts.variant || 0,
      sizeNorm,
      radius: baseRadius,
      displayScale: 1,
      // Local position relative to bear anchor
      x: opts.spawnX !== undefined ? opts.spawnX : -18,
      y: opts.spawnY !== undefined ? opts.spawnY : -20,
      vx: (Math.random() - 0.5) * 45,
      vy: -60 - Math.random() * 40,
      slotX: -18,
      slotY: -110,
      depth: Math.random(),
      angle: (Math.random() - 0.5) * 0.2,
      angVel: 0,
      bobPhase: Math.random() * Math.PI * 2,
      age: opts.fromStart ? 10 : 0,
      popIn: opts.fromStart ? 1 : 0.25,
      isMoonGift: !!opts.isMoonGift,
    };
    state.balloons.push(b);

    // Update Axis 1 (Size history)
    if (!opts.fromStart) {
      state.sizeSum += sizeNorm;
      state.sizeSamples += 1;
      // Blend overall + recent bias so child can shift the bouquet's feel smoothly
      const avg = state.sizeSum / state.sizeSamples;
      state.axisSize = lerp(state.axisSize, lerp(avg, sizeNorm, 0.25), 0.24);
    }

    recomputeBouquetSlots(state);

    // Update Axis 2 (Target Altitude)
    state.targetAltitude = countToAltitude(state.balloons.length);

    if (!opts.fromStart) {
      // Update Axis 4 (Tempo)
      state.actionTimestamps.push(state.time);

      // Gentle upward cheer & bear expression
      state.bear.vy -= 14 + sizeNorm * 16;
      state.bear.mood = opts.isMoonGift ? 'awe' : 'excited';
      state.bear.moodTimer = 1.25;

      // Villagers cheer when low enough to see
      if (state.altitude < 1.6) {
        for (const v of state.villagers) {
          v.cheerTimer = 1.4 + Math.random() * 0.8;
        }
      }

      // Watercolor pigment bloom trace at spawn point
      const pal = global.WC.PALETTE.balloons[b.colorIdx % global.WC.PALETTE.balloons.length];
      spawnTrace(state, {
        kind: 'bloom',
        x: state.bear.x + b.x,
        y: state.bear.y + b.y,
        vx: state.windVisual * 12,
        vy: -14,
        radius: baseRadius * 0.9,
        maxRadius: baseRadius * 2.5,
        rgb: global.WC.hexToRgb(pal.base),
        alpha: 0.34,
        life: 0,
        maxLife: 2.6,
      });

      // Soft sparkle motes
      const sparkleCount = opts.isMoonGift ? 14 : 5;
      for (let i = 0; i < sparkleCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 75;
        state.sparkles.push({
          x: state.bear.x + b.x,
          y: state.bear.y + b.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 20,
          r: 2 + Math.random() * 3.8,
          rgb: opts.isMoonGift ? [255, 240, 165] : global.WC.hexToRgb(pal.light),
          life: 0,
          maxLife: 1.1 + Math.random() * 0.9,
          star: opts.isMoonGift || Math.random() < 0.45,
        });
      }

      // Check guaranteed loose milestones!
      checkMilestones(state);
    }

    return b;
  }

  World.addBalloon = function (state, opts) {
    const b = addBalloonInternal(state, opts);
    if (global.AudioEngine) {
      global.AudioEngine.playBalloonAdd(state.balloons.length, b.sizeNorm, b.shape === 'star' || b.pattern === 'glowStar');
    }
    return b;
  };

  // =========================================================================
  // GUARANTEED MILESTONE EVENTS (8 / 16 / 26 / 40 / 55)
  // =========================================================================
  function checkMilestones(state) {
    const n = state.balloons.length;

    // 8 balloons: Bird flock joins!
    if (n >= 8 && !state.milestones.birds) {
      state.milestones.birds = true;
      triggerMilestoneCelebration(state, 8, [120, 172, 214]);
      const side = state.windBias >= 0 ? 1 : -1;
      for (let i = 0; i < 6; i++) {
        spawnBird(state, side, i);
      }
    }

    // 16 balloons: Cloud sheep float alongside!
    if (n >= 16 && !state.milestones.sheep) {
      state.milestones.sheep = true;
      triggerMilestoneCelebration(state, 16, [242, 232, 214]);
      const side = state.windBias >= 0 ? 1 : -1;
      spawnCloudSheep(state, side, 0);
      spawnCloudSheep(state, -side, 1);
      spawnCloudSheep(state, side, 2);
    }

    // 26 balloons: Airship glides past & greets with colorful flags!
    if (n >= 26 && !state.milestones.airship) {
      state.milestones.airship = true;
      triggerMilestoneCelebration(state, 26, [224, 154, 108]);
      launchAirship(state);
    }

    // 40 balloons: Enter Starry Sky layer & star-patterned balloons blossom!
    if (n >= 40 && !state.milestones.stars) {
      state.milestones.stars = true;
      triggerMilestoneCelebration(state, 40, [246, 224, 132]);
      // Launch 3 graceful shooting stars across the watercolor indigo sky
      for (let i = 0; i < 3; i++) {
        spawnShootingStar(state, i * 0.45);
      }
    }

    // 55 balloons: Reach the Moon & Moon Rabbits welcome with star balloons!
    if (n >= 55 && !state.milestones.moon) {
      state.milestones.moon = true;
      triggerMilestoneCelebration(state, 55, [255, 240, 170]);
      state.celebrationTimer = 6.0;
      state.moon.giftTimer = 2.2;
      for (let i = 0; i < 4; i++) {
        spawnShootingStar(state, i * 0.35);
      }
    }
  }

  function triggerMilestoneCelebration(state, milestone, rgb) {
    state.milestonePulse = 1.0;
    state.bear.mood = 'awe';
    state.bear.moodTimer = 2.6;
    if (global.AudioEngine) {
      global.AudioEngine.playMilestone(milestone);
    }
    // Radiant watercolor wash bloom halo behind the bouquet
    spawnTrace(state, {
      kind: 'bloom',
      x: state.bear.x - 10,
      y: state.bear.y - 100,
      vx: 0,
      vy: -8,
      radius: 40,
      maxRadius: 230,
      rgb,
      alpha: 0.36,
      life: 0,
      maxLife: 3.4,
    });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const spd = 45 + Math.random() * 85;
      state.sparkles.push({
        x: state.bear.x - 10,
        y: state.bear.y - 90,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        r: 2.5 + Math.random() * 4,
        rgb,
        life: 0,
        maxLife: 1.5 + Math.random() * 1.1,
        star: true,
      });
    }
  }

  // =========================================================================
  // ENSEMBLE CAST SPAWNERS
  // =========================================================================
  function spawnBird(state, sideDir, idx) {
    const startX = sideDir > 0 ? state.w + 60 + idx * 32 : -60 - idx * 32;
    const startY = state.bear.y + (Math.random() - 0.5) * 200;
    state.birds.push({
      x: startX,
      y: startY,
      vx: -sideDir * (70 + Math.random() * 40),
      vy: (Math.random() - 0.5) * 20,
      orbitAngle: (idx * 1.15) + Math.random() * 0.6,
      orbitRx: 115 + (idx % 4) * 38 + Math.random() * 25,
      orbitRy: 62 + (idx % 3) * 26 + Math.random() * 18,
      orbitSpeed: (0.42 + Math.random() * 0.34) * (idx % 2 === 0 ? 1 : -1),
      flapPhase: Math.random() * Math.PI * 2,
      scale: 0.62 + Math.random() * 0.36,
      facing: -sideDir,
      behavior: 'orbit', // 'orbit', 'visitSheep', 'chaseSparkle', 'escortAirship'
      targetSheepIdx: -1,
      behaviorTimer: 4 + Math.random() * 6,
      chirpTimer: 3 + Math.random() * 7,
    });
  }

  function spawnCloudSheep(state, sideDir, idx) {
    const startX = sideDir > 0 ? state.w + 130 + idx * 90 : -130 - idx * 90;
    const homeOffsetX = sideDir > 0 ? (175 + idx * 55) : -(185 + idx * 50);
    const homeOffsetY = -10 + (idx % 2 === 0 ? 22 : -45) + (Math.random() - 0.5) * 35;
    state.sheep.push({
      x: startX,
      y: state.bear.y + homeOffsetY,
      vx: 0,
      vy: 0,
      homeOffsetX,
      homeOffsetY,
      scale: idx === 0 ? 0.92 : 0.72 + Math.random() * 0.16,
      facing: homeOffsetX > 0 ? 1 : -1, // 1 means sprite faces left toward bear!
      bobPhase: Math.random() * Math.PI * 2,
      happyBounce: 0,
      woolPuffTimer: 0,
      companion: idx === 0, // Primary sheep accompanies bear all the way up to the moon!
    });
  }

  function launchAirship(state) {
    const a = state.airship;
    // Axis 3 (windBias) decides which side the airship enters from & its color palette!
    const fromLeft = state.windBias >= 0;
    a.active = true;
    a.dir = fromLeft ? 1 : -1;
    a.x = fromLeft ? -260 : state.w + 260;
    a.y = Math.max(120, state.h * 0.28 + (Math.random() - 0.5) * 60);
    a.variant = fromLeft ? 0 : 1;
    a.greeted = false;
    a.cooldown = 28;
  }

  function spawnShootingStar(state, delay) {
    const fromRight = state.windBias < 0;
    state.shootingStars.push({
      x: fromRight ? state.w * (0.65 + Math.random() * 0.3) : state.w * (0.1 + Math.random() * 0.3),
      y: state.h * (0.06 + Math.random() * 0.22),
      vx: (fromRight ? -1 : 1) * (240 + Math.random() * 140),
      vy: 85 + Math.random() * 70,
      life: -(delay || 0),
      maxLife: 1.15,
      history: [],
    });
  }

  function spawnTrace(state, trace) {
    if (state.traces.length > 90) {
      state.traces.shift();
    }
    state.traces.push(trace);
  }
  World.spawnTrace = spawnTrace;

  // =========================================================================
  // INPUT HANDLERS: PUMP (LONG PRESS) / QUICK TAP / HORIZONTAL DRAG (WIND)
  // =========================================================================
  World.onPointerDown = function (state, pointerId, x, y) {
    state.hasInteracted = true;
    state.idleTime = 0;
    if (global.AudioEngine) global.AudioEngine.unlock();

    // Multi-touch friendly: if another finger is already pumping, joyfully release a quick balloon for this tap!
    if (state.pump.active && state.pump.pointerId !== pointerId) {
      const style2 = World.pickBalloonStyle(state, false);
      World.addBalloon(state, {
        shape: style2.shape,
        colorIdx: style2.colorIdx,
        pattern: style2.pattern,
        variant: style2.variant,
        sizeNorm: 0.24 + Math.random() * 0.16,
        spawnX: clamp(x - state.bear.x, -state.w * 0.35, state.w * 0.35),
        spawnY: clamp(y - state.bear.y, -state.h * 0.42, 60),
      });
      return;
    }

    // Start a pump gesture (may convert seamlessly to wind drag if dragged horizontally)
    const style = World.pickBalloonStyle(state, false);
    state.pump.active = true;
    state.pump.pointerId = pointerId;
    state.pump.startX = x;
    state.pump.startY = y;
    state.pump.x = x;
    state.pump.y = y;
    state.pump.startTime = state.time;
    state.pump.progress = 0;
    state.pump.shape = style.shape;
    state.pump.colorIdx = style.colorIdx;
    state.pump.pattern = style.pattern;
    state.pump.variant = style.variant;
    state.pump.convertedToWind = false;

    if (global.AudioEngine) {
      global.AudioEngine.startPump(state.balloons.length);
    }
  };

  World.onPointerMove = function (state, pointerId, x, y, dx, dy) {
    if (!state.pump.active || state.pump.pointerId !== pointerId) return;
    state.idleTime = 0;

    const totalDx = x - state.pump.startX;
    const totalDy = y - state.pump.startY;
    const dist = Math.hypot(totalDx, totalDy);

    // Horizontal drag threshold -> Wind mode!
    if (!state.pump.convertedToWind && Math.abs(totalDx) > 26 && Math.abs(totalDx) > Math.abs(totalDy) * 1.05) {
      state.pump.convertedToWind = true;
      if (global.AudioEngine) global.AudioEngine.stopPump();
    }

    if (state.pump.convertedToWind) {
      // Apply smooth directional wind & record into Axis 3 (windBias)
      const gust = clamp(dx * 0.045, -1.6, 1.6);
      state.windForce = clamp(state.windForce + gust * 0.55, -2.4, 2.4);
      state.windBias = clamp(state.windBias + dx * 0.0018, -1, 1);

      if (Math.abs(dx) > 1.8) {
        // Paint flowing watercolor breeze ribbons that linger & dissolve!
        const col = state.altitude >= 3.5
          ? [242, 232, 186]
          : state.windBias >= 0 ? [246, 224, 178] : [188, 212, 232];
        spawnTrace(state, {
          kind: 'windRibbon',
          x,
          y: y + (Math.random() - 0.5) * 28,
          vx: dx * 5.5 + Math.sign(dx) * 90,
          vy: dy * 1.4 + (Math.random() - 0.5) * 18,
          len: 46 + Math.min(80, Math.abs(dx) * 2.5),
          rgb: col,
          alpha: 0.42,
          life: 0,
          maxLife: 1.45,
          curve: (Math.random() - 0.5) * 26,
        });
      }

      if (global.AudioEngine) {
        global.AudioEngine.updateWind(Math.abs(dx), state.altitude / 5);
      }

      // Wind drift can invite a fresh Airship pass once unlocked!
      if (state.milestones.airship && !state.airship.active && state.airship.cooldown <= 0 && Math.abs(dx) > 6) {
        launchAirship(state);
      }
    } else if (dist < 42) {
      // Gentle finger wiggle stays pumping smoothly
      state.pump.x = lerp(state.pump.x, x, 0.25);
      state.pump.y = lerp(state.pump.y, y, 0.25);
    }
  };

  World.onPointerUp = function (state, pointerId) {
    if (!state.pump.active || state.pump.pointerId !== pointerId) return;
    state.idleTime = 0;

    if (global.AudioEngine) {
      global.AudioEngine.stopPump();
      global.AudioEngine.updateWind(0, state.altitude / 5);
    }

    if (!state.pump.convertedToWind) {
      const held = state.time - state.pump.startTime;
      // Quick tap (< 0.24s) -> nimble small balloon!
      // Long press -> plump size proportional to hold duration!
      let sizeNorm;
      if (held < 0.24) {
        sizeNorm = 0.20 + Math.random() * 0.14;
      } else {
        sizeNorm = clamp(0.32 + state.pump.progress * 0.68, 0.32, 0.98);
      }

      World.addBalloon(state, {
        shape: state.pump.shape,
        colorIdx: state.pump.colorIdx,
        pattern: state.pump.pattern,
        variant: state.pump.variant,
        sizeNorm,
        spawnX: clamp(state.pump.x - state.bear.x, -state.w * 0.35, state.w * 0.35),
        spawnY: clamp(state.pump.y - state.bear.y, -state.h * 0.42, 60),
      });
    }

    state.pump.active = false;
    state.pump.pointerId = null;
  };

  // Joyful over-inflate pop (no failure, turns into colorful watercolor sparkles + tiny cushioned bear dip!)
  function popPumpBalloonJoyfully(state) {
    const px = state.pump.x;
    const py = state.pump.y;
    const pal = global.WC.PALETTE.balloons[state.pump.colorIdx % global.WC.PALETTE.balloons.length];
    const baseRgb = global.WC.hexToRgb(pal.base);
    const lightRgb = global.WC.hexToRgb(pal.light);

    state.pump.active = false;
    state.pump.pointerId = null;

    if (global.AudioEngine) {
      global.AudioEngine.playSparklePop();
    }

    // Bear gives a cute surprised wiggle & dips just a little bit, immediately springing right back up
    state.bear.dipVel += 125;
    state.bear.mood = 'surprised';
    state.bear.moodTimer = 1.1;

    // Big translucent watercolor splatter bloom that slowly dissolves
    spawnTrace(state, {
      kind: 'bloom',
      x: px,
      y: py,
      vx: state.windVisual * 10,
      vy: -6,
      radius: 26,
      maxRadius: 125,
      rgb: baseRgb,
      alpha: 0.44,
      life: 0,
      maxLife: 2.8,
    });

    // Shower of joyful sparkles & watercolor confetti droplets!
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 45 + Math.random() * 145;
      state.sparkles.push({
        x: px,
        y: py,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        r: 2.5 + Math.random() * 5.2,
        rgb: i % 3 === 0 ? [255, 244, 185] : i % 2 === 0 ? lightRgb : baseRgb,
        life: 0,
        maxLife: 1.5 + Math.random() * 1.2,
        star: i % 2 === 0,
      });
    }

    // Nearby birds joyfully dart to chase the pop-sparkles!
    for (let i = 0; i < Math.min(3, state.birds.length); i++) {
      state.birds[i].behavior = 'chaseSparkle';
      state.birds[i].behaviorTimer = 2.6;
      state.birds[i].sparkleX = px;
      state.birds[i].sparkleY = py;
    }
  }

  // =========================================================================
  // MAIN SIMULATION TICK (60fps, O(N) light physics)
  // =========================================================================
  World.update = function (state, dt) {
    state.time += dt;
    state.idleTime += dt;

    // 1. Update Axis 4 (Tempo) from rolling 10-second action window
    const cutoff = state.time - 10.0;
    while (state.actionTimestamps.length && state.actionTimestamps[0] < cutoff) {
      state.actionTimestamps.shift();
    }
    const targetTempo = clamp(state.actionTimestamps.length / 10, 0, 1);
    state.axisTempo = lerp(state.axisTempo, targetTempo, dt * 1.4);

    // 2. Active Pump Update
    if (state.pump.active && !state.pump.convertedToWind) {
      const held = state.time - state.pump.startTime;
      const maxHold = 2.45;
      state.pump.progress = clamp(held / maxHold, 0, 1.05);
      if (global.AudioEngine) {
        global.AudioEngine.updatePump(state.pump.progress);
      }
      if (held >= maxHold) {
        popPumpBalloonJoyfully(state);
      }
    }

    // 3. Natural autonomous gentle breezes so 30s+ idle always feels richly alive!
    state.ambientBreezeTimer -= dt;
    if (state.ambientBreezeTimer <= 0) {
      state.ambientBreezeTimer = 8 + Math.random() * 7;
      const breezeDir = Math.sin(state.time * 0.23) >= 0 ? 1 : -1;
      state.windForce += breezeDir * (0.45 + Math.random() * 0.35);
      // Soft ambient breeze stroke
      spawnTrace(state, {
        kind: 'windRibbon',
        x: breezeDir > 0 ? state.w * 0.1 : state.w * 0.9,
        y: state.h * (0.25 + Math.random() * 0.45),
        vx: breezeDir * (95 + Math.random() * 55),
        vy: (Math.random() - 0.5) * 14,
        len: 75 + Math.random() * 55,
        rgb: state.altitude >= 3.5 ? [242, 234, 195] : [245, 232, 206],
        alpha: 0.26,
        life: 0,
        maxLife: 2.0,
        curve: (Math.random() - 0.5) * 24,
      });
    }

    // Decay wind smoothly
    const naturalSway = Math.sin(state.time * 0.55) * 0.12 + Math.sin(state.time * 1.15) * 0.05;
    state.windForce *= Math.pow(0.24, dt);
    state.windVisual = lerp(state.windVisual, state.windForce + naturalSway, Math.min(1, dt * 4.5));
    state.worldX += state.windVisual * 44 * dt;

    // Axis 3 (Wind History) directional atmospheric encounters!
    // Rightward drift -> warm golden lantern/dandelion pollen motes; Leftward drift -> pastel rainbow/aurora watercolor mist!
    if (state.windBias > 0.25 && Math.random() < dt * (0.8 + state.windBias)) {
      state.sparkles.push({
        x: state.w + 15,
        y: state.h * (0.14 + Math.random() * 0.65),
        vx: -48 - Math.random() * 42,
        vy: -12 + Math.random() * 18,
        r: 2.2 + Math.random() * 3.0,
        rgb: [255, 234, 162],
        life: 0,
        maxLife: 3.4,
        star: Math.random() < 0.4,
      });
    } else if (state.windBias < -0.25 && Math.random() < dt * (0.7 + Math.abs(state.windBias))) {
      const rainbowCols = [[235, 164, 166], [244, 212, 152], [164, 212, 186], [162, 192, 232], [202, 176, 224]];
      const col = rainbowCols[Math.floor(Math.random() * rainbowCols.length)];
      spawnTrace(state, {
        kind: 'windRibbon',
        x: -20,
        y: state.h * (0.15 + Math.random() * 0.58),
        vx: 75 + Math.random() * 55,
        vy: (Math.random() - 0.5) * 16,
        len: 95 + Math.random() * 75,
        rgb: col,
        alpha: 0.34,
        life: 0,
        maxLife: 2.4,
        curve: (Math.random() - 0.5) * 32,
      });
    }

    // 4. Smooth Vertical Ascent (Axis 2)
    state.altitude = lerp(state.altitude, state.targetAltitude, Math.min(1, dt * 1.15));
    state.altitudeLayer = Math.min(5, Math.floor(state.altitude + 0.15));
    state.milestonePulse = Math.max(0, state.milestonePulse - dt * 0.55);
    state.celebrationTimer = Math.max(0, state.celebrationTimer - dt);

    // Village windows gradually glow warmer as the bear ascends
    const targetGlow = clamp(0.22 + state.altitude * 0.52, 0.22, 1.0);
    state.windowGlow = lerp(state.windowGlow, targetGlow, dt * 0.8);

    // 5. Hero Bear Physics (shaped by Axis 1: big balloons -> slow dreamy bob, small -> nimble bouncy bob!)
    const bear = state.bear;
    const bobFreq = lerp(2.25, 1.15, state.axisSize);
    const bobAmp = lerp(7.5, 15.5, state.axisSize);

    // Bear stays comfortably centered-lower so the growing bouquet dominates like concept-fuusen-v2.webp!
    const anchorX = state.w * 0.49 + state.windVisual * 48 + Math.sin(state.time * 0.42) * 14;
    // As bouquet grows very lush, bear shifts slightly lower to keep the full bouquet crown visible
    const bouquetLiftShift = clamp((state.balloons.length - 6) * 1.1, 0, 42);
    const anchorY = state.h * 0.63 + bouquetLiftShift + Math.sin(state.time * bobFreq) * bobAmp;

    // Soft spring recovery for joyful pop dip
    bear.dipVel += (-bear.dipOffset * 18 - bear.dipVel * 5.2) * dt;
    bear.dipOffset += bear.dipVel * dt;

    // Smooth spring follow toward anchor
    bear.vx += ((anchorX - bear.x) * 14 - bear.vx * 5.5) * dt;
    bear.vy += ((anchorY + bear.dipOffset - bear.y) * 14 - bear.vy * 5.5) * dt;
    bear.x += bear.vx * dt;
    bear.y += bear.vy * dt;

    bear.swayAngle = clamp(state.windVisual * 0.16 + bear.vx * 0.0012, -0.32, 0.32);
    bear.kickPhase += dt * (lerp(4.6, 2.8, state.axisSize) + (bear.mood === 'excited' ? 3.2 : 0));

    if (bear.moodTimer > 0) {
      bear.moodTimer -= dt;
      if (bear.moodTimer <= 0) bear.mood = 'happy';
    }
    bear.blinkTimer -= dt;
    if (bear.blinkTimer <= 0) {
      bear.blinking = !bear.blinking;
      bear.blinkTimer = bear.blinking ? 0.14 : (2.4 + Math.random() * 3.2);
    }

    // 6. Persistent Balloon Bouquet Spring Physics (O(N), zero heavy pair checks!)
    const springK = lerp(22, 13, state.axisSize);
    const damping = lerp(5.4, 4.2, state.axisSize);
    for (let i = 0; i < state.balloons.length; i++) {
      const b = state.balloons[i];
      b.age += dt;
      b.popIn = Math.min(1, b.popIn + dt * 4.2);

      // Gentle individual bob & wind-leaning offset proportional to slot height
      const heightRatio = clamp(-b.slotY / 180, 0.2, 1.5);
      const tx = b.slotX + state.windVisual * 34 * heightRatio + Math.sin(state.time * 1.4 + b.bobPhase) * 3.8;
      const ty = b.slotY + Math.cos(state.time * 1.15 + b.bobPhase) * 3.4;

      b.vx += ((tx - b.x) * springK - b.vx * damping) * dt;
      b.vy += ((ty - b.y) * springK - b.vy * damping) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const targetAng = clamp(state.windVisual * 0.22 + b.vx * 0.0025 + Math.sin(state.time * 1.2 + b.bobPhase) * 0.06, -0.45, 0.45);
      b.angle = lerp(b.angle, targetAng, Math.min(1, dt * 6));

      // Starry/Moon balloons occasionally shed tiny twinkling stardust motes
      if ((b.shape === 'star' || b.pattern === 'glowStar' || state.altitude >= 3.8) && Math.random() < dt * 0.35) {
        state.sparkles.push({
          x: state.bear.x + b.x + (Math.random() - 0.5) * b.radius,
          y: state.bear.y + b.y + (Math.random() - 0.5) * b.radius,
          vx: state.windVisual * 22 + (Math.random() - 0.5) * 14,
          vy: 10 + Math.random() * 18,
          r: 1.5 + Math.random() * 2.2,
          rgb: [255, 244, 186],
          life: 0,
          maxLife: 1.2 + Math.random() * 0.8,
          star: true,
        });
      }
    }

    // 7. Ensemble Cast Updates & Mutual Reactions
    updateVillagersAndSmoke(state, dt);
    updateClouds(state, dt);
    updateBirds(state, dt);
    updateSheep(state, dt);
    updateAirship(state, dt);
    updateMoonAndRabbits(state, dt);
    updateTracesAndSparkles(state, dt);

    // 8. Gentle Ambient Audio Bed
    if (global.AudioEngine) {
      global.AudioEngine.tickAmbient(state.time, state.altitude);
    }
  };

  function updateVillagersAndSmoke(state, dt) {
    for (const v of state.villagers) {
      v.wave += dt * (v.cheerTimer > 0 ? 11.0 : 2.6);
      if (v.cheerTimer > 0) v.cheerTimer -= dt;
    }
    // Village chimney smoke curls upward & diffuses (visible in village/bird layers)
    if (state.altitude < 1.8 && Math.random() < dt * 2.4) {
      const sx = state.w * (0.2 + Math.random() * 0.6);
      const sy = state.h - 42 + state.altitude * 120;
      if (sy < state.h + 40) {
        spawnTrace(state, {
          kind: 'smoke',
          x: sx,
          y: sy,
          vx: state.windVisual * 18 + (Math.random() - 0.5) * 8,
          vy: -16 - Math.random() * 10,
          radius: 5 + Math.random() * 5,
          maxRadius: 24 + Math.random() * 14,
          rgb: [238, 232, 220],
          alpha: 0.28,
          life: 0,
          maxLife: 3.4,
        });
      }
    }
  }

  function updateClouds(state, dt) {
    for (const cl of state.clouds) {
      cl.x += (cl.speed * cl.depth + state.windVisual * 0.045 * cl.depth) * dt;
      if (cl.x > 1.32) cl.x = -0.32;
      if (cl.x < -0.32) cl.x = 1.32;

      // Subtle cloud parting trace when bouquet drifts through a cloud!
      const screenX = cl.x * state.w;
      const screenY = state.h * 0.52 + (state.altitude - cl.altBand) * state.h * 0.42 + cl.yOffset * state.h;
      const distToBouquet = Math.hypot(screenX - state.bear.x, screenY - (state.bear.y - 80));
      if (distToBouquet < 120) {
        cl.parted = lerp(cl.parted, 1, dt * 2.5);
        if (Math.random() < dt * 2.8) {
          spawnTrace(state, {
            kind: 'smoke',
            x: state.bear.x + (Math.random() - 0.5) * 90,
            y: state.bear.y - 80 + (Math.random() - 0.5) * 70,
            vx: state.windVisual * 25 + (Math.random() - 0.5) * 20,
            vy: 8 + Math.random() * 16,
            radius: 10 + Math.random() * 12,
            maxRadius: 38 + Math.random() * 18,
            rgb: [244, 236, 222],
            alpha: 0.22,
            life: 0,
            maxLife: 2.2,
          });
        }
      } else {
        cl.parted = lerp(cl.parted, 0, dt * 0.9);
      }
    }
  }

  function updateBirds(state, dt) {
    // Axis 4 (Tempo) dynamically scales bird flock size once birds have joined at 8+!
    if (state.milestones.birds) {
      const desiredBirds = Math.min(14, 6 + Math.floor(state.axisTempo * 6) + (state.balloons.length >= 26 ? 2 : 0));
      if (state.birds.length < desiredBirds && Math.random() < dt * 0.9) {
        spawnBird(state, state.windBias >= 0 ? 1 : -1, state.birds.length);
      }
    }

    for (let i = 0; i < state.birds.length; i++) {
      const b = state.birds[i];
      b.flapPhase += dt * (11.5 + state.axisTempo * 5.0);
      b.behaviorTimer -= dt;
      b.chirpTimer -= dt;

      // Occasional sweet birdsong chirp
      if (b.chirpTimer <= 0) {
        b.chirpTimer = 7 + Math.random() * 11;
        if (global.AudioEngine && Math.random() < 0.45) {
          global.AudioEngine.playBirdChirp();
        }
      }

      // Switch inter-character behaviors!
      if (b.behaviorTimer <= 0) {
        b.behaviorTimer = 4.5 + Math.random() * 5.5;
        if (state.airship.active && i % 3 === 0) {
          b.behavior = 'escortAirship';
        } else if (state.sheep.length > 0 && i % 2 === 0) {
          b.behavior = 'visitSheep';
          b.targetSheepIdx = i % state.sheep.length;
        } else {
          b.behavior = 'orbit';
        }
      }

      // Compute steering target based on active social behavior
      let tx, ty;
      if (b.behavior === 'chaseSparkle' && b.sparkleX !== undefined) {
        tx = b.sparkleX + Math.cos(state.time * 4 + i) * 35;
        ty = b.sparkleY + Math.sin(state.time * 4 + i) * 28;
      } else if (b.behavior === 'escortAirship' && state.airship.active) {
        tx = state.airship.x - state.airship.dir * (110 + (i % 4) * 24);
        ty = state.airship.y + Math.sin(state.time * 2.5 + i) * 34;
      } else if (b.behavior === 'visitSheep' && state.sheep[b.targetSheepIdx]) {
        const sh = state.sheep[b.targetSheepIdx];
        tx = sh.x + Math.sin(state.time * 2.2 + i) * 22;
        ty = sh.y - 46 * sh.scale + Math.cos(state.time * 3 + i) * 8;
        // Mutual reaction! Bird visiting sheep makes the sheep wiggle happily & puff cloud wool!
        if (Math.hypot(b.x - tx, b.y - ty) < 30 && sh.happyBounce <= 0.1) {
          sh.happyBounce = 1.0;
          spawnTrace(state, {
            kind: 'smoke',
            x: sh.x,
            y: sh.y - 16,
            vx: (Math.random() - 0.5) * 14,
            vy: -14,
            radius: 8,
            maxRadius: 24,
            rgb: [248, 244, 236],
            alpha: 0.35,
            life: 0,
            maxLife: 1.5,
          });
        }
      } else {
        // Orbit around the bear & bouquet (or near moon at climax!)
        b.orbitAngle += b.orbitSpeed * (1 + state.axisTempo * 0.45) * dt;
        const centerX = state.milestones.moon && i % 3 === 0
          ? lerp(state.bear.x, state.moon.x, 0.55)
          : state.bear.x - 10;
        const centerY = state.milestones.moon && i % 3 === 0
          ? lerp(state.bear.y - 50, state.moon.y, 0.55)
          : state.bear.y - 30;
        tx = centerX + Math.cos(b.orbitAngle) * b.orbitRx;
        ty = centerY + Math.sin(b.orbitAngle) * b.orbitRy;
      }

      // Smooth steering
      const ax = (tx - b.x) * 2.8 + state.windVisual * 26;
      const ay = (ty - b.y) * 2.8;
      b.vx += (ax - b.vx * 2.6) * dt;
      b.vy += (ay - b.vy * 2.6) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.abs(b.vx) > 6) {
        b.facing = b.vx > 0 ? 1 : -1;
      }
    }
  }

  function updateSheep(state, dt) {
    for (let i = 0; i < state.sheep.length; i++) {
      const sh = state.sheep[i];
      sh.bobPhase += dt * (1.25 + i * 0.15);
      sh.happyBounce = Math.max(0, sh.happyBounce - dt * 1.4);

      // Companion sheep stays beside the bear all the way; extra sheep gently drift slightly lower in moon layer
      const layerOffset = (!sh.companion && state.altitude > 3.6) ? (state.altitude - 3.6) * 95 : 0;
      const tx = state.bear.x + sh.homeOffsetX + state.windVisual * 42 + Math.sin(sh.bobPhase * 0.6) * 22;
      const ty = state.bear.y + sh.homeOffsetY + layerOffset + Math.sin(sh.bobPhase) * 14 - Math.sin(sh.happyBounce * Math.PI) * 18;

      sh.vx += ((tx - sh.x) * 2.2 - sh.vx * 2.8) * dt;
      sh.vy += ((ty - sh.y) * 2.2 - sh.vy * 2.8) * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;

      // Face toward bear (or look toward airship when airship passes!)
      if (state.airship.active) {
        sh.facing = state.airship.x < sh.x ? 1 : -1;
        if (Math.abs(state.airship.x - sh.x) < 220 && sh.happyBounce <= 0.05) {
          sh.happyBounce = 0.75;
        }
      } else {
        sh.facing = state.bear.x < sh.x ? 1 : -1;
      }
    }
  }

  function updateAirship(state, dt) {
    const a = state.airship;
    if (a.cooldown > 0) a.cooldown -= dt;

    // Periodic friendly revisit if player stays in airship/star layers
    if (state.milestones.airship && !a.active && a.cooldown <= 0 && state.altitude >= 2.5 && state.altitude < 4.7) {
      if (Math.random() < dt * 0.08) {
        launchAirship(state);
      }
    }

    if (!a.active) return;

    a.propAngle += dt * 14;
    a.wavePhase += dt * 7.5;
    a.flagPhase += dt * 5.2;

    const speed = 64 + Math.abs(state.windVisual) * 28;
    a.x += a.dir * speed * dt;
    a.y += Math.sin(state.time * 1.1) * 10 * dt;

    // Greet with colorful celebration watercolor petals when near the bear!
    if (!a.greeted && Math.abs(a.x - state.bear.x) < 160) {
      a.greeted = true;
      state.bear.mood = 'excited';
      state.bear.moodTimer = 2.0;
      const flagColors = [[201, 83, 72], [225, 177, 76], [76, 115, 153], [94, 145, 118], [220, 141, 108]];
      for (let i = 0; i < 18; i++) {
        state.sparkles.push({
          x: a.x + (Math.random() - 0.5) * 90,
          y: a.y + 40 + (Math.random() - 0.5) * 25,
          vx: a.dir * 25 + (Math.random() - 0.5) * 55,
          vy: 15 + Math.random() * 45,
          r: 3 + Math.random() * 4,
          rgb: flagColors[i % flagColors.length],
          life: 0,
          maxLife: 2.2 + Math.random() * 1.1,
          star: false,
        });
      }
    }

    if ((a.dir > 0 && a.x > state.w + 340) || (a.dir < 0 && a.x < -340)) {
      a.active = false;
      a.cooldown = 24;
    }
  }

  function updateMoonAndRabbits(state, dt) {
    // Moon appears subtly as small crescent in upper sky early on, then enters grand close-up at 55+!
    const targetEnter = state.milestones.moon
      ? 1.0
      : smoothstep(3.6, 5.0, state.altitude) * 0.42;
    state.moon.enter = lerp(state.moon.enter, targetEnter, dt * 1.1);

    // Position grand crescent gracefully to the upper-right of the bouquet
    state.moon.x = state.w * 0.77 + Math.sin(state.time * 0.35) * 8;
    state.moon.y = lerp(-150, state.h * 0.29, state.moon.enter) + Math.cos(state.time * 0.48) * 7;

    // Occasional gentle shooting stars in Starry & Moon layers
    if (state.altitude >= 3.6 && Math.random() < dt * 0.22) {
      spawnShootingStar(state, 0);
    }

    for (let i = state.shootingStars.length - 1; i >= 0; i--) {
      const st = state.shootingStars[i];
      st.life += dt;
      if (st.life < 0) continue;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.history.push([st.x, st.y]);
      if (st.history.length > 16) st.history.shift();
      if (st.life >= st.maxLife) {
        state.shootingStars.splice(i, 1);
      }
    }

    // Moon Rabbits welcome & gift glowing golden star balloons!
    if (state.milestones.moon) {
      for (const r of state.moon.rabbits) {
        r.hopPhase += dt * (3.6 + r.excited * 4.0);
        r.wavePhase += dt * (6.2 + r.excited * 4.5);
        r.excited = Math.max(0, r.excited - dt * 0.8);
      }

      state.moon.giftTimer -= dt;
      if (state.moon.giftTimer <= 0 && state.balloons.length < 95) {
        state.moon.giftTimer = 6.5 + Math.random() * 4.0;
        const giver = state.moon.rabbits[Math.floor(Math.random() * state.moon.rabbits.length)];
        giver.excited = 1.0;
        const style = World.pickBalloonStyle(state, true);
        World.addBalloon(state, {
          shape: 'star',
          colorIdx: style.colorIdx,
          pattern: 'glowStar',
          variant: style.variant,
          sizeNorm: 0.48 + Math.random() * 0.3,
          spawnX: (state.moon.x + giver.ox) - state.bear.x,
          spawnY: (state.moon.y + giver.oy - 24) - state.bear.y,
          isMoonGift: true,
        });
      }
    }
  }

  function updateTracesAndSparkles(state, dt) {
    for (let i = state.traces.length - 1; i >= 0; i--) {
      const tr = state.traces[i];
      tr.life += dt;
      if (tr.life >= tr.maxLife) {
        state.traces.splice(i, 1);
        continue;
      }
      tr.x += tr.vx * dt;
      tr.y += tr.vy * dt;
      if (tr.kind === 'windRibbon') {
        tr.vx *= Math.pow(0.45, dt);
      } else {
        tr.vx *= Math.pow(0.6, dt);
        tr.vy *= Math.pow(0.7, dt);
      }
    }

    for (let i = state.sparkles.length - 1; i >= 0; i--) {
      const sp = state.sparkles[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        state.sparkles.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 18 * dt; // soft floating gravity
      sp.vx *= Math.pow(0.35, dt);
    }
  }

  global.World = World;
})(window);
