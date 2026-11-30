(function () {
  'use strict';

  // Main Game Loop, 4-Axis Branching Engine, Milestone Controller, and Multi-Touch Pointer Grammar
  // Zero text, zero numbers, zero letters anywhere on screen! Pure stained-glass art, music, and wonder.
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });

  const state = {
    W: window.innerWidth,
    H: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    time: 0,
    lastFrameMs: 0,

    // --- 4 Independent Branching Axes ---
    // Axis 1: Tap rhythm history -> warm-first (fast) vs cool-first (slow) arc color order
    lastTapMs: 0,
    rhythmWarmth: 0.55,
    rhythmShift: 0,

    // Axis 2: Rain amount -> stained-glass backlit glow & river color depth + next-arc super brightness
    rainMoisture: 0.22,  // persistent wet glow (0..1, decays slowly over ~45s)
    rainCharge: 0,       // queued luminance boost for next spawned arc(s) (0..1.5)

    // Axis 3: Arc count (NijiRainbows.arcs.length) -> village liveliness, animals & milestones
    milestonesHit: { 3: false, 10: false, 18: false, 28: false, 40: false },
    milestoneFlash: 0,   // gentle golden backlight bloom on milestone celebration
    milestoneFlashHue: 45,

    // Axis 4: Weather light cycle -> sun position & light angle through the cathedral glass
    weatherPhase: 0.22,  // starts near luminous Cathedral Sunburst (matches concept-niji-v2.webp!)

    // Idle gentle life timer
    idleTimer: 0,
    breezeChimeTimer: 16
  };

  // Multi-touch pointer tracking (supports true iPad 2-finger tap & downward drag!)
  const pointers = new Map();
  let twoFingerHandled = false;

  function resize() {
    state.W = window.innerWidth;
    state.H = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(state.W * state.dpr);
    canvas.height = Math.round(state.H * state.dpr);
    canvas.style.width = state.W + 'px';
    canvas.style.height = state.H + 'px';

    NijiGlass.init();
    NijiWorld.resize(state.W, state.H, state.dpr);
    if (NijiRainbows.arcs.length === 0) {
      NijiRainbows.init(state.W, state.H, state.dpr);
    } else {
      NijiRainbows.resize(state.W, state.H, state.dpr);
    }
    if (NijiEntities.villagers.length === 0) {
      NijiEntities.init(state.W, state.H);
    } else {
      NijiEntities.resize(state.W, state.H);
    }
  }

  function getStage() {
    const n = NijiRainbows.arcs.length;
    if (n >= 40) return 5;
    if (n >= 28) return 4;
    if (n >= 18) return 3;
    if (n >= 10) return 2;
    if (n >= 3)  return 1;
    return 0;
  }

  // Spawn a brand-new persistent rainbow arc (+1) with full 4-axis responsiveness!
  function spawnRainbowArc(fromSide, isThick) {
    const now = performance.now();
    // Axis 1: Tap Rhythm History
    if (state.lastTapMs > 0) {
      const dtMs = now - state.lastTapMs;
      // Fast taps (< 520ms) -> warm (1.0); slow taps (> 1250ms) -> cool (0.0)
      const instantWarmth = NijiMath.clamp(1 - (dtMs - 360) / 900, 0, 1);
      state.rhythmWarmth = NijiMath.lerp(state.rhythmWarmth, instantWarmth, 0.58);
      state.rhythmShift = (state.rhythmShift + (instantWarmth >= 0.5 ? 0.35 : 0.72)) % 7;
    }
    state.lastTapMs = now;

    // Axis 2: Consume rain charge to make this arc shine brilliantly!
    const rainBoost = Math.min(1.0, state.rainCharge);
    state.rainCharge = Math.max(0, state.rainCharge - 0.55);

    const side = fromSide || (NijiRainbows.arcs.length % 2 === 0 ? 'left' : 'right');
    if (side === 'left') NijiWorld.cloudPulseLeft = 1.0;
    else NijiWorld.cloudPulseRight = 1.0;

    const arc = NijiRainbows.addArc({
      warmth: state.rhythmWarmth,
      rhythmShift: state.rhythmShift,
      isThick: !!isThick,
      rainBoost: rainBoost,
      fromSide: side,
      instant: false
    });

    const total = NijiRainbows.arcs.length;

    // Audio: Glass bell chime growing richer in harmony with arcCount!
    NijiAudio.playArcChime(total, state.rhythmWarmth, !!isThick, rainBoost > 0.25);

    // Living world reactions!
    NijiWorld.triggerWindowPeekers(total >= 10 ? 4 : 2);
    NijiEntities.onNewArc(side, total, arc.baseHue);

    // Burst prism sparkles from the tapped cloud
    const cloudX = side === 'left' ? state.W * 0.14 : state.W * 0.86;
    const cloudY = state.H * 0.18;
    const sparkCount = isThick ? 18 : (rainBoost > 0.25 ? 16 : 9);
    for (let i = 0; i < sparkCount; i++) {
      NijiEntities.spawnSparkle(
        cloudX + (Math.random() - 0.5) * 90,
        cloudY + (Math.random() - 0.5) * 60,
        (arc.baseHue + (Math.random() - 0.5) * 40 + 360) % 360,
        isThick ? 1.45 : 1.1
      );
    }

    // Gently nudge Weather Axis 4 light angle slightly with each rainbow
    state.weatherPhase = (state.weatherPhase + 0.012) % 1;

    // Check guaranteed loose milestones (3, 10, 18, 28, 40)
    checkMilestones(total);
  }

  function checkMilestones(total) {
    const thresholds = [3, 10, 18, 28, 40];
    for (let i = 0; i < thresholds.length; i++) {
      const m = thresholds[i];
      if (total >= m && !state.milestonesHit[m]) {
        state.milestonesHit[m] = true;
        triggerMilestoneCelebration(m);
      }
    }
  }

  function triggerMilestoneCelebration(m) {
    NijiAudio.playMilestone(m);
    state.milestoneFlash = 1.0;

    if (m === 3) {
      // Bridge Completed! Bright warm morning sunburst + Fox steps onto bridge!
      state.milestoneFlashHue = 46;
      for (let i = 0; i < 24; i++) {
        const pt = NijiMath.bridgePoint(state.W, state.H, i / 23, 0);
        NijiEntities.spawnSparkle(pt.x, pt.y - 6, (i * 22) % 360, 1.35);
      }
    } else if (m === 10) {
      // Village Lanterns & Bunting Awaken!
      state.milestoneFlashHue = 38;
      NijiWorld.triggerWindowPeekers(8);
      for (let i = 0; i < NijiWorld.lanternPoles.length; i++) {
        const lp = NijiWorld.lanternPoles[i];
        NijiEntities.spawnSparkle(lp.x, lp.y - lp.poleH, 42, 1.4);
      }
    } else if (m === 18) {
      // Rainbow Glass River Slide Emerges!
      state.milestoneFlashHue = 192;
      const endPt = NijiMath.slidePoint(state.W, state.H, 1.0);
      NijiEntities.spawnSplash(endPt.x, endPt.y + 4, 196, 22);
    } else if (m === 28) {
      // Rainbow Staircase & Cloud House Appear + Family Begins Moving In!
      state.milestoneFlashHue = 310;
      NijiEntities.spawnCloudFamily();
      const ch = NijiWorld.cloudHouse;
      for (let i = 0; i < 24; i++) {
        NijiEntities.spawnSparkle(
          ch.x + (Math.random() - 0.5) * ch.w * 1.4,
          ch.y - Math.random() * ch.h * 1.1,
          (300 + Math.random() * 80) % 360,
          1.4
        );
      }
    } else if (m === 40) {
      // Full Cathedral Glass Dome & Grand Village Lantern Festival!
      state.milestoneFlashHue = 48;
      for (let i = 0; i < 6; i++) {
        NijiEntities.spawnStarBlossom(
          state.W * (0.20 + i * 0.12),
          state.H * (0.16 + (i % 2) * 0.10),
          (i * 60) % 360
        );
      }
      for (let i = 0; i < 8; i++) {
        NijiEntities.spawnSkyLantern(
          state.W * (0.22 + i * 0.08),
          state.H * 0.78
        );
      }
    }
  }

  // Handle single tap at (x, y) — every tap anywhere gives a joyful, unmistakable response!
  function handleTap(x, y, forceThick) {
    const arcCount = NijiRainbows.arcs.length;

    // 1. Direct tap on a Rain Cloud -> ALWAYS spawns a rainbow arc from that cloud!
    const cloudSide = NijiWorld.hitTestCloud(x, y);
    if (cloudSide) {
      spawnRainbowArc(cloudSide, forceThick);
      return;
    }

    // 2. Tap on a Rain Spirit -> twirls, scatters dewdrops, boosts rain charge, AND spawns a luminous arc!
    const spirit = NijiEntities.hitTestRainSpirit(x, y);
    if (spirit) {
      spirit.excited = 2.4;
      state.rainCharge = Math.min(1.5, state.rainCharge + 0.65);
      state.rainMoisture = Math.min(1.0, state.rainMoisture + 0.18);
      NijiEntities.spawnRainShower(spirit.x, spirit.y, 7);
      spawnRainbowArc(spirit.side, forceThick);
      return;
    }

    // 3. Tap on an Animal on the bridge -> joyful hop, sparkles & cute chirp!
    const animal = NijiEntities.hitTestAnimal(x, y, arcCount);
    if (animal && !forceThick) {
      animal.hopTimer = 1.0;
      NijiAudio.playAnimalChirp(animal.kind);
      for (let i = 0; i < 8; i++) {
        NijiEntities.spawnSparkle(animal.x, animal.y - 16, 42 + i * 32, 1.25);
      }
      // If slide is unlocked, tapping an animal near the bridge nudges it eagerly toward sliding!
      if (arcCount >= 18 && animal.state === 'walking' && Math.abs(animal.u - 0.30) < 0.15) {
        animal.state = 'sliding';
        animal.slideT = 0;
      }
      return;
    }

    // 4. Tap on a Valley Cottage -> lights windows, villager peeks & waves, chimney smoke!
    const cottage = NijiWorld.hitTestCottage(x, y);
    if (cottage && !forceThick) {
      cottage.pulse = 1.0;
      for (let w = 0; w < cottage.windows.length; w++) {
        cottage.windows[w].lit = true;
        cottage.windows[w].peeking = 2.0;
      }
      NijiAudio.playWindowLight();
      for (let i = 0; i < 6; i++) {
        NijiEntities.spawnSparkle(cottage.x, cottage.y - cottage.h * 0.5, 44, 1.15);
      }
      return;
    }

    // 5. Tap on the Winding River -> stained-glass water splash, rainbow stain & chimes!
    if (NijiWorld.isInRiver(x, y) && !forceThick) {
      const hue = (NijiRainbows.arcs.length * 42 + 185) % 360;
      NijiEntities.spawnSplash(x, y, hue, 16);
      NijiAudio.playSplash();
      return;
    }

    // 6. Tap on a Valley Villager -> nearby villagers cheer & raise lanterns!
    const villager = NijiEntities.hitTestVillager(x, y, arcCount);
    if (villager && !forceThick) {
      NijiEntities._cheerBank(villager.bank, 1.8);
      NijiAudio.playWindowLight();
      NijiEntities.spawnSparkle(villager.x, villager.y - 24, 46, 1.3);
      if (arcCount >= 40) {
        NijiEntities.spawnSkyLantern(villager.x, villager.y - 22);
      }
      return;
    }

    // 7. Tap anywhere in the sky, sun, rainbow dome, or open area -> spawns a new rainbow arc from nearest cloud!
    const side = x < state.W * 0.5 ? 'left' : 'right';
    spawnRainbowArc(side, forceThick);
  }

  // --- Pointer Events (Touch + Mouse + 2-Finger Tap + Downward Rain Drag) ---
  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    NijiAudio.unlock();
    state.idleTimer = 0;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    pointers.set(e.pointerId, {
      id: e.pointerId,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      downTime: performance.now(),
      draggedDown: false,
      rainAccum: 0
    });

    // True 2-finger tap detection on iPad / touch screens!
    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const dt = Math.abs(pts[0].downTime - pts[1].downTime);
      if (dt < 320 && !twoFingerHandled) {
        twoFingerHandled = true;
        const avgX = (pts[0].startX + pts[1].startX) * 0.5;
        const side = avgX < state.W * 0.5 ? 'left' : 'right';
        spawnRainbowArc(side, true);
      }
    }
  }, { passive: false });

  canvas.addEventListener('pointermove', function (e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    state.idleTimer = 0;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dy = y - p.lastY;
    const totalDy = y - p.startY;

    // Input Grammar #4: Drag downward -> rains from clouds & charges next arc to shine brightly!
    if (totalDy > 26 && dy > 1.2) {
      p.draggedDown = true;
      p.rainAccum += dy;
      if (p.rainAccum >= 10) {
        p.rainAccum = 0;
        NijiEntities.spawnRainShower(x, Math.min(y, state.H * 0.42), 5);
        // Also pour sparkling rain from the top corner clouds simultaneously!
        NijiEntities.spawnRainShower(state.W * 0.12, state.H * 0.22, 2);
        NijiEntities.spawnRainShower(state.W * 0.88, state.H * 0.22, 2);
        NijiWorld.cloudPulseLeft = Math.max(NijiWorld.cloudPulseLeft, 0.55);
        NijiWorld.cloudPulseRight = Math.max(NijiWorld.cloudPulseRight, 0.55);

        state.rainMoisture = Math.min(1.0, state.rainMoisture + 0.048);
        state.rainCharge = Math.min(1.5, state.rainCharge + 0.14);
        state.weatherPhase = (state.weatherPhase + 0.004) % 1;
        NijiAudio.playRaindrop(x / Math.max(1, state.W));
      }
    }

    p.lastX = x;
    p.lastY = y;
  }, { passive: false });

  function onPointerEnd(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);

    if (twoFingerHandled) {
      if (pointers.size === 0) twoFingerHandled = false;
      return;
    }

    if (!p.draggedDown) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      // Support Shift+Click as desktop shortcut for 2-finger thick arc!
      handleTap(x, y, !!e.shiftKey);
    }
  }

  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    NijiAudio.unlock();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const side = x < state.W * 0.5 ? 'left' : 'right';
    spawnRainbowArc(side, true);
  });

  // --- Main 60fps Update & Render Loop ---
  function tick(nowMs) {
    if (!state.lastFrameMs) state.lastFrameMs = nowMs;
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - state.lastFrameMs) / 1000));
    state.lastFrameMs = nowMs;
    state.time += dt;
    state.idleTimer += dt;

    // Axis 4: Weather sun & light cycle moves gently on its own (world alive even after 30+s idle!)
    state.weatherPhase = (state.weatherPhase + dt * 0.0095) % 1;

    // Axis 2: Rain moisture lingers as wet luminous sheen and slowly dries over ~45s
    state.rainMoisture = Math.max(0.14, state.rainMoisture - dt * 0.014);

    if (state.milestoneFlash > 0) {
      state.milestoneFlash = Math.max(0, state.milestoneFlash - dt * 0.75);
    }

    // Gentle idle crystal breeze chime every ~14-20s once audio is unlocked
    if (NijiAudio.unlocked && state.idleTimer > 8) {
      state.breezeChimeTimer -= dt;
      if (state.breezeChimeTimer <= 0) {
        state.breezeChimeTimer = 11 + Math.random() * 9;
        NijiAudio.playGentleBreeze();
      }
    }

    const arcCount = NijiRainbows.arcs.length;
    const stage = getStage();
    const weatherLight = NijiWorld.getWeatherLighting(state.weatherPhase, state.rainMoisture, stage);

    // Update systems
    NijiRainbows.update(dt, NijiEntities);
    NijiEntities.update(dt, state.time, arcCount, state.rainMoisture);

    // --- Composite Full Stained-Glass Scene in Painter's Order ---
    ctx.save();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    // Layer 0: Backlit Stained-Glass Sky & Sunburst Rays
    NijiWorld.drawSkyAndSunburst(ctx, state.time, weatherLight, arcCount, state.rainMoisture);

    // Layer 1: Stacked Upper Sky Rainbow Dome Arcs + Backlit Shimmer + 40+ Cathedral Rose Ribs
    NijiRainbows.drawUpperDome(ctx, state.time, weatherLight, state.rainMoisture);

    // Layer 2: Stained-Glass Emerald/Teal Mountains & Pine Forests
    NijiWorld.drawMountains(ctx, weatherLight);

    // Layer 4a: Upper hillside cottages beside the bridge approaches
    NijiWorld.drawVillage(ctx, state.time, arcCount, weatherLight, 'mid');

    // Layer 5: Winding Mosaic Stained-Glass River (reflects sun, lanterns & all rainbow arcs!)
    NijiWorld.drawRiver(ctx, state.time, NijiRainbows.arcs, state.rainMoisture, weatherLight);
    NijiEntities.drawRiverLife(ctx, state.time, arcCount);

    // Layer 4b: Valley cottages tucked beneath the bridge, festive bunting, lantern poles & riverbank villagers
    NijiWorld.drawVillage(ctx, state.time, arcCount, weatherLight, 'valley');
    NijiEntities.drawVillagers(ctx, state.time, arcCount);

    // Layer 6a: Birds swooping underneath the rainbow arches
    NijiEntities.drawBirds(ctx, arcCount);

    // Layer 6b: Primary Lower Rainbow Bridge (Arcs 1..3) + Milestone 18+ Rainbow Glass River Slide
    NijiRainbows.drawBridgeAndSlide(ctx, state.time, state.rainMoisture);

    // Layer 7: Storybook Stained-Glass Animals walking the bridge & sliding down the slide
    NijiEntities.drawAnimals(ctx, state.time, arcCount);

    // Layer 8: Framing Top Rain Clouds, Dancing Rain Spirits, Smoke, Rain, Sparkles, Sky Lanterns & Star Blossoms
    NijiEntities.drawAtmosphereAndFX(ctx, state.time);
    NijiWorld.drawRainClouds(ctx, state.time, weatherLight, state.rainMoisture);
    // Milestone 28+ Rainbow Staircase, Cloud House & Climbing Family perched visibly on the upper cloud sanctuary!
    NijiWorld.drawCloudHouseAndStairs(ctx, state.time, arcCount);
    NijiEntities.drawCloudClimbers(ctx, state.time, arcCount);
    NijiEntities.drawRainSpirits(ctx, state.time);

    // Layer 9: Framing Bottom Stained-Glass Corners & Outer Cathedral Lead Border
    NijiWorld.drawForegroundFrame(ctx);

    // Subtle rain-charge luminous prism shimmer on screen edges when super-charged!
    if (state.rainCharge > 0.12) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const cg = ctx.createRadialGradient(
        weatherLight.sunX, weatherLight.sunY, state.H * 0.1,
        weatherLight.sunX, weatherLight.sunY, state.W * 0.65
      );
      cg.addColorStop(0, 'rgba(220, 248, 255, ' + (Math.min(0.28, state.rainCharge * 0.18)).toFixed(3) + ')');
      cg.addColorStop(1, 'rgba(140, 220, 255, 0)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, state.W, state.H);
      ctx.restore();
    }

    // Gentle celebratory cathedral sunbeam bloom on milestones!
    if (state.milestoneFlash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const mg = ctx.createRadialGradient(
        weatherLight.sunX, weatherLight.sunY, 10,
        weatherLight.sunX, weatherLight.sunY, Math.max(state.W, state.H) * 0.72
      );
      mg.addColorStop(0, NijiMath.hsl(state.milestoneFlashHue, 100, 90, state.milestoneFlash * 0.52));
      mg.addColorStop(0.6, NijiMath.hsl(state.milestoneFlashHue, 96, 72, state.milestoneFlash * 0.22));
      mg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, state.W, state.H);
      ctx.restore();
    }

    ctx.restore();
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(tick);
})();
