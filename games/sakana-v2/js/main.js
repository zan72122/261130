(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { clamp, damp, smoothstep } = NS.M;
  const { samplePalette, Sprites } = NS.Palette;

  function boot() {
    const canvas = document.getElementById('ocean');
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });

    Sprites.init();

    const audio = NS.Audio;
    const formations = new NS.FormationEngine();
    const env = new NS.OceanEnvironment();
    const creatures = new NS.CreatureEnsemble();
    const school = new NS.FishSchool();

    // Global continuous state across the 4+ branching axes and milestone unlocks
    const state = {
      fishCount: 3,
      depth: 0,       // Axis 3: 0 (surface) -> 0.5 (twilight at 20+) -> 1.0 (midnight at 45+)
      mood: 0,        // Axis 2: -1 (calm) .. 0 (normal) .. +1 (excited)
      biasX: 0,       // Axis 4: horizontal tap distribution bias (-1..+1)
      biasY: 0,       // Axis 4: vertical tap distribution bias (-1..+1)
      curiosity: 0,   // Long stillness (5+s) curiosity approach (0..1)
      festivalActive: false,
      milestones: {
        m10: false,
        m20: false,
        m30: false,
        m45: false,
        m60: false,
        m80: false
      }
    };

    let width = 1280;
    let height = 800;
    let dpr = 1;
    let simTime = 0;
    let lastFrameAt = 0;
    let ambientShiftTimer = 18;

    function resize() {
      width = Math.max(1, global.innerWidth || canvas.clientWidth || 1280);
      height = Math.max(1, global.innerHeight || canvas.clientHeight || 800);
      // Cap DPR + total pixel budget to lock crisp retina quality at 60fps on iPad Pro 2020 Safari
      const rawDpr = global.devicePixelRatio || 1;
      const maxPixels = 3200000;
      dpr = Math.min(rawDpr, 2, Math.sqrt(maxPixels / Math.max(1, width * height)));
      dpr = Math.max(1, dpr);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      env.resize(width, height);
      creatures.resize(width, height);
    }

    resize();
    creatures.init(width, height);
    school.init(width, height);
    global.addEventListener('resize', resize);

    function checkMilestones() {
      const n = state.fishCount;

      // 10 fish: First glowing Jellyfish arrives from the right!
      if (!state.milestones.m10 && n >= 10) {
        state.milestones.m10 = true;
        creatures.ensureJellyfishCount(1);
        audio.playMilestone('jellyfish');
      }

      // 20 fish: Twilight layer begins, 2nd jellyfish joins, Big Guardian Fish crosses for the first time!
      if (!state.milestones.m20 && n >= 20) {
        state.milestones.m20 = true;
        creatures.ensureJellyfishCount(2);
        creatures.guardian.triggerFirstCrossing(width, height);
        audio.playMilestone('guardian');
      }

      // 30 fish: 3rd jellyfish; Treasure Chest becomes ready to open when school swirls above it
      if (!state.milestones.m30 && n >= 30) {
        state.milestones.m30 = true;
        creatures.ensureJellyfishCount(3);
      }

      // 45 fish: Midnight layer begins & Bioluminescent Lantern Fish awaken and join!
      if (!state.milestones.m45 && n >= 45) {
        state.milestones.m45 = true;
        creatures.ensureJellyfishCount(4);
        school.awakenMidnightGlow();
        audio.playMilestone('midnight');
      }

      // 60 fish: Grand cruising Whale formation activates + Baby Sea Turtles join!
      if (!state.milestones.m60 && n >= 60) {
        state.milestones.m60 = true;
        creatures.ensureJellyfishCount(5);
        creatures.spawnBabyTurtles();
        formations.whaleCruiseActive = true;
        formations.setFormation(
          'whale',
          simTime,
          (name) => audio.playFormationArpeggio(name),
          { force: true, holdDuration: 12.0 }
        );
        ambientShiftTimer = 14;
        audio.playMilestone('whale');
      }

      // 80 fish: "Night Festival" — starry bioluminescent plankton cosmos + full luminous Jellyfish ensemble!
      if (!state.milestones.m80 && n >= 80) {
        state.milestones.m80 = true;
        state.festivalActive = true;
        creatures.ensureJellyfishCount(8);
        audio.playMilestone('festival');
      }
    }

    const inputMgr = new NS.InputManager(canvas, {
      onFirstGesture() {
        audio.unlock();
      },
      onTap(x, y, mood) {
        const res = school.addFishAt(x, y, state.depth, mood);
        state.fishCount = res.count;
        env.spawnTapBubbles(x, y, mood > 0.25 ? 6 : 3);
        audio.playTap(state.fishCount, clamp(x / Math.max(1, width), 0, 1), mood);
        checkMilestones();
      },
      onDrag(x, y, vx, vy, speed) {
        if (speed > 180 && Math.random() < 0.25) {
          env.spawnTapBubbles(x, y, 1);
        }
      },
      onFormationGesture(pattern) {
        formations.setFormation(
          pattern,
          simTime,
          (name) => {
            audio.playFormationArpeggio(name);
          },
          { force: true, holdDuration: 8.5 }
        );
        ambientShiftTimer = 14;
      }
    });

    function step(dt) {
      simTime += dt;

      // Update input manager (mood cadence, bias, flow field, 5s+ stillness curiosity)
      inputMgr.update(dt);
      state.mood = inputMgr.mood;
      state.biasX = inputMgr.biasX;
      state.biasY = inputMgr.biasY;
      state.curiosity = inputMgr.curiosity;

      // Axis 3: Distinct 3-stage Water Depth transition (smooth ~3-4s dive at each threshold!)
      // ~19 fish -> Surface (0.0), 20-44 fish -> Twilight (0.5), 45+ fish -> Midnight (1.0)
      const targetDepth = state.fishCount < 20 ? 0.0 : state.fishCount < 45 ? 0.5 : 1.0;
      state.depth = damp(state.depth, targetDepth, 0.65, dt);

      // Keep world gently evolving during extended idle, strictly honoring >= 6s formation holds!
      if (inputMgr.idleSeconds > 12 && !formations.isHolding(simTime)) {
        ambientShiftTimer -= dt;
        if (ambientShiftTimer <= 0) {
          ambientShiftTimer = 11;
          const pool = formations.whaleCruiseActive
            ? ['vortex', 'whale', 'ribbon', 'heart']
            : ['vortex', 'ribbon', 'heart', 'whale'];
          const next = pool[(pool.indexOf(formations.active) + 1) % pool.length];
          formations.setFormation(next, simTime, null, { isAuto: true, holdDuration: 10.0 });
        }
      } else if (inputMgr.idleSeconds <= 12) {
        ambientShiftTimer = 11;
      }

      // Update formation engine
      formations.update(dt, simTime, state);

      // Update environment (bubbles, dust, plankton, chest opening, shells, crabs)
      env.update(dt, simTime, state, school.center, formations, () => {
        audio.playMilestone('chest');
      });

      // Update supporting creatures (sea turtle, baby turtles, jellyfish, guardian fish)
      creatures.update(dt, simTime, school.center, formations, state.curiosity, inputMgr);

      // Update main fish school & baby fish mini-school
      school.update(dt, simTime, width, height, state, formations, inputMgr, creatures, env, audio);

      // Update WebAudio continuous depth warmth & drag current flow sound
      audio.updateEnvironment(state.depth, state.mood, inputMgr.dragSpeed);
    }

    function render() {
      const pal = samplePalette(state.depth);

      // Layer 0 & 1: Deep indigo ocean, rippling water surface caustics, swaying diagonal gold sunbeams
      env.drawBackdropAndRays(ctx, simTime, pal, state.depth);

      // Layer 2: Far rocky reef ridge & Big Guardian Fish gliding serenely in the distance
      env.drawFarReef(ctx, pal, state.depth);
      creatures.drawBackgroundCreatures(ctx, pal);

      // Layer 3: Underwater dust motes, rising bubbles, starry bioluminescent plankton
      env.drawParticlesAndPlankton(ctx, simTime, pal, state);

      // Layer 4: Detailed seafloor (rocks, swaying kelp, dense coral silhouettes, treasure chest, shells, crabs)
      env.drawSeafloor(ctx, simTime, pal);

      // Layer 5: Interactive drag water-current ribbons & tap ripples
      inputMgr.drawFeedback(ctx, pal);

      // Layer 6: Main Fish School (up to 120, 7 distinct species) + Baby Fish Mini-School
      school.draw(ctx, simTime, pal, width, height, state.depth);

      // Layer 7: Sea Turtle, Baby Turtles, and Luminous Jellyfish
      creatures.drawForegroundCreatures(ctx, simTime, pal, state.depth);

      // Layer 8: Soft cinematic dark vignette framing the whole diorama
      env.drawVignette(ctx);
    }

    function loop(now) {
      if (!lastFrameAt) lastFrameAt = now;
      const dt = clamp((now - lastFrameAt) * 0.001, 0.001, 0.05);
      lastFrameAt = now;

      step(dt);
      render();
      global.requestAnimationFrame(loop);
    }

    // Expose read-only debug handle on window.SakanaV2 (no visible UI)
    NS._instance = { state, formations, env, creatures, school, inputMgr, step, render };

    global.requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
