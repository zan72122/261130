(function (global) {
  'use strict';

  const Hotaru = (global.Hotaru = global.Hotaru || {});
  const M = Hotaru.Math;

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });

  const audio = new Hotaru.Soundscape();
  const backdrop = new Hotaru.WashiBackdrop();
  const tree = new Hotaru.AncientTree();
  const pond = new Hotaru.PondAndMeadow();
  const fireflies = new Hotaru.FireflySystem();
  const creatures = new Hotaru.EnsembleCast();

  // Cross-creature hook: fish leaps delight frogs, owl, and deer
  pond.onFishLeap = (fx, fy) => {
    creatures.onFishLeaped(fx, fy);
  };

  // Core state & 4-axis branching engine
  const state = {
    // Axis 3: Total firefly count -> Moon phases (Crescent <20, Half 20..69, Full 70+)
    fireflyCount: 3,
    moonStageTarget: 0,
    moonStageSmooth: 0,

    // Axis 1: Stillness duration history -> foreground proximity & frog chorus thickness
    idleSeconds: 0,
    stillnessHistory: 0.12,
    stillnessForeground: 0,

    // Axis 2: Tap cadence -> orbital speed & synchronized blinking/frog rhythm
    tapCadence: 0.32,      // 0 = slow dreamy, 1 = lively brisk
    orbitSpeedMul: 0.95,
    syncPhase: 0,

    // Axis 4: Tap height distribution (low / mid / high counts)
    layerCounts: [1, 2, 0],

    // Milestone smooth states
    crownLightTarget: 0,
    crownLightSmooth: 0,
    pondMirrorTarget: 1.0,
    pondMirrorBoost: 1.0,
    milestonesReached: { 10: false, 20: false, 35: false, 50: false, 70: false },

    // Interactive transients
    reuniteGlow: 0,
    windX: 0,
    windAccum: 0,
  };

  let viewW = 1024;
  let viewH = 768;
  let dpr = 1;

  function handleResize() {
    // Cap DPR at 2 for crisp iPad Pro Safari rendering at 60fps
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    viewW = Math.max(320, global.innerWidth);
    viewH = Math.max(240, global.innerHeight);

    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    backdrop.resize(viewW, viewH);
    tree.resize(viewW, viewH);
    pond.resize(viewW, viewH);
    fireflies.resize(viewW, viewH);
    creatures.resize(viewW, viewH, tree.owlPerch);
  }

  // Milestone progression (loose guaranteed conditions on fireflyCount)
  function checkMilestones() {
    const n = state.fireflyCount;

    if (n >= 10 && !state.milestonesReached[10]) {
      state.milestonesReached[10] = true;
      creatures.unlockFrog(1, pond, audio);
      audio.playMilestoneChime(10);
      pond.addRipple(viewW * 0.44, viewH * 0.86, 85, 0.9);
    }

    if (n >= 20 && !state.milestonesReached[20]) {
      state.milestonesReached[20] = true;
      state.moonStageTarget = 1; // Crescent -> Half Moon
      creatures.summonOwl(audio);
      audio.playMilestoneChime(20);
    }

    if (n >= 35 && !state.milestonesReached[35]) {
      state.milestonesReached[35] = true;
      state.crownLightTarget = 1; // Tree of Light Crown
      state.reuniteGlow = Math.max(state.reuniteGlow, 0.9);
      creatures.unlockFrog(3, pond, audio);
      audio.playMilestoneChime(35);
      pond.triggerFishLeap(viewW * 0.48, viewH * 0.89, audio);
    }

    if (n >= 50 && !state.milestonesReached[50]) {
      state.milestonesReached[50] = true;
      state.pondMirrorTarget = 2.25; // Pond reflection doubles in radiance!
      creatures.summonDeer(audio);
      creatures.unlockFrog(4, pond, audio);
    }

    if (n >= 70 && !state.milestonesReached[70]) {
      state.milestonesReached[70] = true;
      state.moonStageTarget = 2; // Half Moon -> Full Moon + Starlight Ascent
      state.reuniteGlow = Math.max(state.reuniteGlow, 1.0);
      audio.playMilestoneChime(70);
      pond.triggerFishLeap(viewW * 0.52, viewH * 0.89, audio);
    }
  }

  // Pointer Input Grammar: Slow Tap, Rapid Multi-Tap, Drag Breeze, Stillness
  const pointers = new Map();
  const recentTapTimes = [];
  let lastScatterTime = -10;
  let lastTapTimestamp = 0;
  let dragBreezeSpeed = 0;

  function registerTap(x, y, nowSec) {
    state.idleSeconds = 0;

    // Axis 2: Update tap cadence from inter-tap interval
    if (lastTapTimestamp > 0) {
      const interval = nowSec - lastTapTimestamp;
      if (interval < 5.0) {
        const instantCadence = M.clamp(1 - (interval - 0.18) / 2.2, 0.05, 1.0);
        state.tapCadence = M.lerp(state.tapCadence, instantCadence, 0.36);
      } else {
        state.tapCadence = M.lerp(state.tapCadence, 0.18, 0.35);
      }
    }
    lastTapTimestamp = nowSec;

    // Track rapid taps within a 0.95s window
    recentTapTimes.push(nowSec);
    while (recentTapTimes.length > 0 && nowSec - recentTapTimes[0] > 0.95) {
      recentTapTimes.shift();
    }

    // Add +1 firefly at tapped height layer (Axis 4)
    state.fireflyCount += 1;
    const spawned = fireflies.spawnAtTap(x, y, state.fireflyCount);
    state.layerCounts[spawned.layer] += 1;
    audio.playFireflyBirth(state.fireflyCount, spawned.variantIdx, spawned.layer);

    // If tapping on or near the pond, ripple water & occasionally invite a fish leap!
    if (pond.isPointInPond(x, y) || y > viewH * 0.78) {
      pond.addRipple(x, y, 76, 0.92);
      if (Math.random() < 0.42) {
        pond.triggerFishLeap(x, y, audio);
      }
    }

    // Rapid multi-tap (3+ taps within 0.95s): playful flutter-scatter & brighter regrouping!
    let isScatter = false;
    if (recentTapTimes.length >= 3 && nowSec - lastScatterTime > 1.75) {
      isScatter = true;
      lastScatterTime = nowSec;
      recentTapTimes.length = 0;
      fireflies.triggerScatter(x, y);
      state.reuniteGlow = 1.0;
      audio.playScatterChime();
      pond.addRipple(viewW * 0.48, viewH * 0.89, 105, 0.95);
      pond.triggerFishLeap(viewW * 0.48, viewH * 0.90, audio);
    }

    creatures.onPointerActivity(x / viewW, y / viewH, isScatter);
    checkMilestones();
  }

  function onPointerDown(e) {
    e.preventDefault();
    audio.unlock();
    state.idleSeconds = 0;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    pointers.set(e.pointerId, {
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      lastTime: performance.now(),
      movedDist: 0,
      isDragging: false,
      lastRippleDist: 0,
    });

    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    state.idleSeconds = 0;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();
    const dtMs = Math.max(8, now - p.lastTime);

    const dx = x - p.lastX;
    const dy = y - p.lastY;
    const step = Math.hypot(dx, dy);
    p.movedDist += step;

    if (p.movedDist > 14) {
      p.isDragging = true;
      const vx = (dx / dtMs) * 1000;
      const vy = (dy / dtMs) * 1000;
      fireflies.applyBreeze(x, y, vx, vy);

      // Push reeds & mist smoothly in breeze direction
      state.windX = M.clamp(state.windX + M.clamp(vx / 1400, -0.5, 0.5), -1.4, 1.4);
      dragBreezeSpeed = Math.min(1, Math.hypot(vx, vy) / 850);
      audio.updateBreeze(dragBreezeSpeed, y > viewH * 0.72);

      // Dragging spreads shimmering ripples across the pond and invites fish to leap!
      p.lastRippleDist += step;
      if (p.lastRippleDist > 42) {
        p.lastRippleDist = 0;
        const rippleX = M.lerp(x, viewW * 0.48, y > viewH * 0.72 ? 0.12 : 0.45);
        const rippleY = y > viewH * 0.80 ? y : viewH * (0.855 + Math.random() * 0.08);
        pond.addRipple(rippleX, rippleY, 55 + dragBreezeSpeed * 55, 0.72 + dragBreezeSpeed * 0.28);
        if (Math.random() < (y > viewH * 0.74 ? 0.36 : 0.16)) {
          pond.triggerFishLeap(rippleX, rippleY, audio);
        }
      }

      creatures.onPointerActivity(x / viewW, y / viewH, false);
    }

    p.lastX = x;
    p.lastY = y;
    p.lastTime = now;
  }

  function onPointerUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // If pointer didn't drag far, treat as a tap (+1 firefly!)
    if (!p.isDragging) {
      registerTap(x, y, performance.now() * 0.001);
    }
    pointers.delete(e.pointerId);
  }

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  canvas.addEventListener('pointermove', onPointerMove, { passive: false });
  canvas.addEventListener('pointerup', onPointerUp, { passive: false });
  canvas.addEventListener('pointercancel', onPointerUp, { passive: false });
  global.addEventListener('resize', handleResize);

  // Initialize scene & seed initial 3 calm fireflies
  handleResize();
  fireflies.seedInitial(state.fireflyCount);

  // Optional debug hook on window.Hotaru (no UI text) for automated verification if needed
  Hotaru._state = state;
  Hotaru._addFlies = function (count) {
    const nowSec = performance.now() * 0.001;
    for (let i = 0; i < count; i++) {
      const rx = viewW * (0.22 + Math.random() * 0.56);
      const ry = viewH * (0.16 + Math.random() * 0.56);
      state.fireflyCount += 1;
      const spawned = fireflies.spawnAtTap(rx, ry, state.fireflyCount);
      state.layerCounts[spawned.layer] += 1;
      checkMilestones();
    }
    state.idleSeconds = 0;
    lastTapTimestamp = nowSec;
  };
  Hotaru._setIdle = function (sec) {
    state.idleSeconds = sec;
    state.stillnessHistory = M.clamp(sec / 25, 0, 1);
    state.stillnessForeground = M.clamp((sec - 2.5) / 14, 0, 1);
  };

  // Main 60fps animation loop
  let lastFrameTime = performance.now();
  let elapsed = 0;

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) * 0.001));
    lastFrameTime = now;
    elapsed += dt;

    // Axis 1: Stillness grows quietly whenever no fingers are touching
    if (pointers.size === 0) {
      state.idleSeconds += dt;
      if (state.idleSeconds > 2.2) {
        const fgTarget = M.clamp((state.idleSeconds - 2.2) / 15.0, 0, 1);
        state.stillnessForeground = M.damp(state.stillnessForeground, fgTarget, 0.55, dt);
        // History accumulates and lingers warmly!
        state.stillnessHistory = Math.min(1.0, state.stillnessHistory + dt * 0.038);
      } else {
        state.stillnessForeground = M.damp(state.stillnessForeground, 0, 1.2, dt);
      }
    } else {
      state.stillnessForeground = M.damp(state.stillnessForeground, 0, 1.8, dt);
      // Stillness history decays very gently so quiet moments remain remembered
      state.stillnessHistory = Math.max(0.10, state.stillnessHistory - dt * 0.012);
    }

    // Axis 2: Tap cadence gently relaxes toward serene breathing over time
    state.tapCadence = M.damp(state.tapCadence, 0.24, 0.06, dt);
    state.orbitSpeedMul = M.lerp(0.68, 1.85, state.tapCadence);
    // Synchronized pulse phase shared by firefly glow & frog chorus!
    const pulseRate = M.lerp(1.15, 2.55, state.tapCadence);
    state.syncPhase += dt * pulseRate;

    // Axis 3 & Milestones smooth transitions (unmistakable dramatic shifts)
    state.moonStageSmooth = M.damp(state.moonStageSmooth, state.moonStageTarget, 0.72, dt);
    state.crownLightSmooth = M.damp(state.crownLightSmooth, state.crownLightTarget, 0.85, dt);
    state.pondMirrorBoost = M.damp(state.pondMirrorBoost, state.pondMirrorTarget, 0.65, dt);

    // Relax transients (scatter glow, breeze sway)
    state.reuniteGlow = Math.max(0, state.reuniteGlow - dt * 0.28);
    state.windX = M.damp(state.windX, Math.sin(elapsed * 0.35) * 0.08, 1.4, dt);
    state.windAccum += state.windX * dt;
    dragBreezeSpeed = M.damp(dragBreezeSpeed, 0, 2.6, dt);
    audio.updateBreeze(dragBreezeSpeed, false);

    // Update subsystems
    fireflies.update(dt, elapsed, state);
    pond.update(dt, elapsed, state, audio);
    creatures.update(dt, elapsed, state, pond, fireflies, audio);

    // Composite all layers in authentic sumi-e depth order
    backdrop.drawSky(ctx, elapsed, state);
    backdrop.drawTreeBacklight(ctx, elapsed, state);
    fireflies.drawBackPass(ctx, elapsed, state);
    tree.drawMain(ctx, state);
    creatures.drawOwl(ctx, elapsed, state);
    pond.drawMeadowAndPond(ctx, elapsed, state, fireflies, backdrop.moonPos);
    creatures.drawDeer(ctx, elapsed, state);
    creatures.drawFrogsAndWaves(ctx, elapsed);
    fireflies.drawFrontPass(ctx, elapsed, state);
    tree.drawFrontTwigs(ctx);
    backdrop.drawLowMist(ctx, elapsed, state);
    pond.drawForegroundReeds(ctx, elapsed, state);
    fireflies.drawForegroundStillnessPass(ctx);
    backdrop.drawPaperGrainOverlay(ctx);

    global.requestAnimationFrame(frame);
  }

  global.requestAnimationFrame(frame);
})(window);
