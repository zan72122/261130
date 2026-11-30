(function (global) {
  'use strict';

  // Stacked Stained-Glass Rainbow Arcs System (Persistent Core Accumulated State!)
  // - Arcs 1..3 build the grand lower Rainbow Bridge (2 initial arcs + 1st tap completes Bridge!)
  // - Arcs 4..40+ stack concentrically up into the sky vault, NEVER disappearing
  // - Axis 1 (Tap Rhythm) governs warm-first vs cool-first color band order
  // - 2-finger tap spawns grand thick double-row stained-glass arcs
  // - Downward drag Rain Charge makes the next arc shine with extra crystal brilliance
  // - Milestone 18+: Bottom arc unfurls a glowing Rainbow Glass River Slide
  // - Milestone 40+: Cathedral Rose-Window Glass Dome locks across the full sky
  const NijiRainbows = {
    W: 1280,
    H: 800,
    dpr: 1,

    arcs: [],
    // Offscreen cache for settled upper dome arcs (index >= 3) for locked 60fps even at 60+ arcs!
    domeCacheCanvas: null,
    domeCacheCtx: null,
    domeCacheDirty: true,

    // Offscreen cache for bridge arcs (index 0..2)
    bridgeCacheCanvas: null,
    bridgeCacheCtx: null,
    bridgeCacheDirty: true,

    slideProgress: 0, // 0..1 smooth emergence at 18+ arcs
    domeProgress: 0,  // 0..1 smooth emergence at 40+ arcs

    // Curated jewel stained-glass hue sequences (Warm-first for fast rhythm, Cool-first for slow rhythm)
    WARM_SEQ: [4, 24, 46, 138, 204, 268, 332],   // Ruby, Tangerine, Gold, Emerald, Sapphire, Amethyst, Rose
    COOL_SEQ: [212, 184, 264, 146, 48, 22, 344]  // Sapphire, Aqua, Amethyst, Jade, Gold, Amber, Ruby
  };

  NijiRainbows.init = function (W, H, dpr) {
    this.W = W;
    this.H = H;
    this.dpr = dpr;
    this._createCaches();

    // Start with 2 foundational bridge arcs (realistic start -> 1st tap creates arc #3 & completes bridge!)
    this.arcs = [];
    this.addArc({ warmth: 0.25, isThick: false, rainBoost: 0, fromSide: 'left', instant: true });
    this.addArc({ warmth: 0.65, isThick: false, rainBoost: 0, fromSide: 'right', instant: true });
    this._rebuildAllCaches();
  };

  NijiRainbows.resize = function (W, H, dpr) {
    this.W = W;
    this.H = H;
    this.dpr = dpr;
    this._createCaches();
    this._recomputeArcRadii();
    this._rebuildAllCaches();
  };

  NijiRainbows._createCaches = function () {
    const pw = Math.round(this.W * this.dpr);
    const ph = Math.round(this.H * this.dpr);

    this.domeCacheCanvas = document.createElement('canvas');
    this.domeCacheCanvas.width = pw;
    this.domeCacheCanvas.height = ph;
    this.domeCacheCtx = this.domeCacheCanvas.getContext('2d');
    this.domeCacheCtx.scale(this.dpr, this.dpr);

    this.bridgeCacheCanvas = document.createElement('canvas');
    this.bridgeCacheCanvas.width = pw;
    this.bridgeCacheCanvas.height = ph;
    this.bridgeCacheCtx = this.bridgeCacheCanvas.getContext('2d');
    this.bridgeCacheCtx.scale(this.dpr, this.dpr);
  };

  // Pick a distinct stained-glass jewel hue based on arc index & Axis 1 tap rhythm warmth!
  NijiRainbows._pickArcPalette = function (index, warmth, rhythmShift) {
    if (index === 0) return { baseHue: 266, sat: 84, light: 48, subHue: 215 }; // Lower bridge: Amethyst-Sapphire
    if (index === 1) return { baseHue: 138, sat: 82, light: 48, subHue: 52 };  // Mid bridge: Emerald-Gold
    if (index === 2) return { baseHue: 12,  sat: 92, light: 54, subHue: 42 };  // Top bridge crown: Ruby-Tangerine-Gold!

    const skyIdx = index - 3;
    const seq = warmth >= 0.5 ? this.WARM_SEQ : this.COOL_SEQ;
    // Also shift gently with accumulated rhythm history so every play session paints its own order!
    const offset = Math.floor(rhythmShift * 3) % seq.length;
    const hueA = seq[(skyIdx + offset) % seq.length];
    const hueB = seq[(skyIdx + offset + 1) % seq.length];

    // Subtle warm/cool tinting bias
    const bias = (warmth - 0.5) * 14;
    return {
      baseHue: (hueA + bias + 360) % 360,
      subHue: (hueB + bias + 360) % 360,
      sat: 86 + (skyIdx % 3) * 4,
      light: 50 + (skyIdx % 2) * 5
    };
  };

  // Compute radial layout for all arcs so:
  // - Arcs 0..2 form the thick, walkable Rainbow Bridge matching concept-niji-v2.webp
  // - Arcs 3..39 stack concentrically upward and smoothly fill the ENTIRE sky cathedral dome by arc 40!
  // - Arcs 40+ weave luminous inner/outer crown filigree rings so every extra tap keeps enriching the sky!
  NijiRainbows._recomputeArcRadii = function () {
    const W = this.W;
    const H = this.H;
    const dome = NijiMath.getDomeCenter(W, H);
    const bridge = NijiMath.getBridgeMetrics(W, H);
    const baseBridgeBand = Math.max(12, H * 0.023);

    // Bridge bands (indices 0, 1, 2) sit neatly from bottom of bridge deck up to bridge top surface!
    for (let i = 0; i < Math.min(3, this.arcs.length); i++) {
      const a = this.arcs[i];
      const thickMul = a.isThick ? 1.35 : 1.0;
      const rOuter = bridge.ry - (2 - i) * baseBridgeBand * 1.02;
      const rInner = rOuter - baseBridgeBand * thickMul;
      a.isBridge = true;
      a.rInner = rInner;
      a.rOuter = rOuter;
      a.rxRatio = bridge.rx / bridge.ry;
    }

    // Upper sky dome arcs (index >= 3)
    const skyCount = Math.max(0, this.arcs.length - 3);
    if (skyCount === 0) return;

    // Monotonic additive stacking from inner sunburst semicircle (baseR) right up to the cathedral top vault (maxR)!
    // Zero retroactive shifting of existing arcs -> smooth O(1) incremental cache baking & zero visual snapping!
    const minSkyR = dome.baseR;
    const maxSkyR = dome.maxR;
    const totalSpan = maxSkyR - minSkyR;
    const baseBand = totalSpan / 36.5; // 37 sky arcs (total 40 arcs!) cleanly fill the entire sky vault!
    const rxRatio = NijiMath.clamp((W * 0.50) / (H * 0.535), 1.12, 1.54);

    let cursor = minSkyR;
    for (let i = 3; i < this.arcs.length; i++) {
      const a = this.arcs[i];
      const skyIdx = i - 3;
      a.isBridge = false;
      a.rxRatio = rxRatio;

      if (cursor < maxSkyR - 2 && skyIdx < 37) {
        const taper = NijiMath.lerp(1.16, 0.88, skyIdx / 37);
        const thickMul = a.isThick ? 1.85 : 1.0;
        const bandH = Math.max(7.5, Math.min(26, baseBand * taper * thickMul));
        a.rInner = cursor;
        a.rOuter = cursor + bandH;
        a.isCrownOverlay = false;
        cursor += bandH * 0.96;
      } else {
        // Past full dome (40+ arcs): weave luminous stained-glass crown ribbons across the cathedral vault!
        const wrapIdx = skyIdx % 18;
        const bandH = a.isThick ? 17 : 10.5;
        const r = NijiMath.lerp(minSkyR + 14, maxSkyR - 18, wrapIdx / 17);
        a.rInner = r;
        a.rOuter = r + bandH;
        a.isCrownOverlay = true;
      }
    }
  };

  // Add a brand new persistent rainbow arc!
  NijiRainbows.addArc = function (opts) {
    const o = opts || {};
    const index = this.arcs.length;
    const warmth = o.warmth !== undefined ? o.warmth : 0.5;
    const rhythmShift = o.rhythmShift || 0;
    const pal = this._pickArcPalette(index, warmth, rhythmShift);

    const arc = {
      id: index,
      baseHue: pal.baseHue,
      subHue: pal.subHue,
      sat: pal.sat,
      light: pal.light,
      warmth: warmth,
      isThick: !!o.isThick,
      rainBoost: o.rainBoost || 0, // 0..1 extra brightness from downward rain drag!
      fromSide: o.fromSide || (index % 2 === 0 ? 'left' : 'right'),
      progress: o.instant ? 1 : 0, // 0..1 sweep-in animation
      baked: !!o.instant,
      isBridge: index < 3,
      isCrownOverlay: false,
      rInner: 100,
      rOuter: 120,
      rxRatio: 1.15,
      tileCount: index < 3 ? 28 : (22 + Math.min(18, Math.floor(index * 0.45))),
      seed: index * 73.1 + Math.random() * 10,
      shimmerPhase: Math.random() * Math.PI * 2
    };

    this.arcs.push(arc);
    this._recomputeArcRadii();
    if (o.instant) {
      this.domeCacheDirty = true;
      this.bridgeCacheDirty = true;
    }
    return arc;
  };

  // Draw a single stained-glass rainbow arc (partial progress p in (0, 1] for smooth sweep animation!)
  NijiRainbows._drawSingleArc = function (ctx, arc, progress) {
    const W = this.W;
    const H = this.H;
    const p = NijiMath.clamp(progress, 0, 1);
    if (p <= 0.005) return;

    let cx, cy, aStart, aEnd, rxScale, ryScale;
    if (arc.isBridge) {
      const bm = NijiMath.getBridgeMetrics(W, H);
      cx = bm.cx;
      cy = bm.cy;
      aStart = Math.PI + 0.28;
      aEnd = Math.PI * 2 - 0.28;
      rxScale = arc.rxRatio;
      ryScale = 1.0;
    } else {
      const dome = NijiMath.getDomeCenter(W, H);
      cx = dome.cx;
      cy = dome.cy;
      aStart = Math.PI - 0.14;
      aEnd = Math.PI * 2 + 0.14;
      rxScale = arc.rxRatio;
      ryScale = 1.0;
    }

    const totalTiles = arc.tileCount;
    const activeTiles = Math.max(1, Math.ceil(totalTiles * p));
    const rows = arc.isThick ? 2 : 1; // 2-finger thick arcs have a double row of faceted jewel panes!
    const leadW = arc.isBridge ? 2.5 : (arc.isThick ? 2.3 : 1.9);

    for (let row = 0; row < rows; row++) {
      const rIn = NijiMath.lerp(arc.rInner, arc.rOuter, row / rows);
      const rOut = NijiMath.lerp(arc.rInner, arc.rOuter, (row + 1) / rows);

      for (let k = 0; k < activeTiles; k++) {
        // Sweep from left cloud or right cloud!
        const tileIdx = arc.fromSide === 'right' ? (totalTiles - 1 - k) : k;
        const stagger = (row === 1 ? 0.35 / totalTiles : 0);
        const u0 = NijiMath.clamp(tileIdx / totalTiles + stagger, 0, 1);
        const u1 = NijiMath.clamp((tileIdx + 1) / totalTiles + stagger, 0, 1);
        if (u1 <= u0) continue;

        const a0 = NijiMath.lerp(aStart, aEnd, u0);
        const a1 = NijiMath.lerp(aStart, aEnd, u1);

        // Smooth hue shift along the arc & between double rows for cathedral jewel richness
        const arcPos = (u0 + u1) * 0.5;
        const sunNear = 1 - Math.abs(arcPos - 0.5) * 2; // brightest directly over the sun!
        let hue = arc.baseHue;
        if (row === 1) {
          hue = arc.subHue;
        } else if (arc.isBridge) {
          // Subtle rich shift across bridge span
          hue = arc.baseHue + (arcPos - 0.5) * 14;
        } else {
          hue = arc.baseHue + Math.sin(arcPos * Math.PI) * 10;
        }

        const light = arc.light + sunNear * 12 + (row === 1 ? 5 : 0);
        const alpha = arc.isCrownOverlay ? 0.84 : 0.96;

        // Leading edge tile pops smoothly in scale/alpha during sweep
        let tileAlpha = alpha;
        if (p < 1 && k === activeTiles - 1) {
          const frac = (totalTiles * p) - Math.floor(totalTiles * p);
          tileAlpha = alpha * NijiMath.clamp(frac * 1.4, 0.2, 1);
        }

        NijiGlass.drawArcTile(
          ctx, cx, cy, rIn, rOut, a0, a1, rxScale, ryScale,
          hue, arc.sat, light,
          {
            leadWidth: leadW,
            alpha: tileAlpha,
            boost: arc.rainBoost,
            seed: arc.seed + tileIdx * 1.7 + row * 100
          }
        );
      }
    }

    // Extra luminous glowing halo along rain-boosted arcs!
    if (arc.rainBoost > 0.25 && p > 0.15) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const rMid = (arc.rInner + arc.rOuter) * 0.5;
      ctx.strokeStyle = NijiMath.hsl(arc.baseHue + 10, 100, 82, 0.34 * arc.rainBoost);
      ctx.lineWidth = (arc.rOuter - arc.rInner) * 1.25;
      ctx.beginPath();
      const steps = 28;
      const curEnd = arc.fromSide === 'right' ? aEnd : NijiMath.lerp(aStart, aEnd, p);
      const curStart = arc.fromSide === 'right' ? NijiMath.lerp(aEnd, aStart, p) : aStart;
      for (let s = 0; s <= steps; s++) {
        const a = NijiMath.lerp(curStart, curEnd, s / steps);
        const px = cx + Math.cos(a) * rMid * rxScale;
        const py = cy + Math.sin(a) * rMid * ryScale;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  NijiRainbows._rebuildAllCaches = function () {
    if (!this.domeCacheCtx || !this.bridgeCacheCtx) return;

    // Clear and bake all settled dome arcs (index >= 3)
    this.domeCacheCtx.clearRect(0, 0, this.W, this.H);
    for (let i = 3; i < this.arcs.length; i++) {
      if (this.arcs[i].baked) {
        this._drawSingleArc(this.domeCacheCtx, this.arcs[i], 1);
        this.arcs[i]._drawnToCache = true;
      }
    }
    NijiGlass.applyCathedralGrain(this.domeCacheCtx, this.W, this.H, 0.18);
    this.domeCacheDirty = false;

    // Clear and bake all settled bridge arcs (index 0..2)
    this.bridgeCacheCtx.clearRect(0, 0, this.W, this.H);
    for (let i = 0; i < Math.min(3, this.arcs.length); i++) {
      if (this.arcs[i].baked) {
        this._drawSingleArc(this.bridgeCacheCtx, this.arcs[i], 1);
        this.arcs[i]._drawnToCache = true;
      }
    }
    NijiGlass.applyCathedralGrain(this.bridgeCacheCtx, this.W, this.H, 0.16);
    this.bridgeCacheDirty = false;
  };

  // Update animating arcs and bake completed arcs into cache
  NijiRainbows.update = function (dt, entities) {
    let anyNewlyBakedDome = false;
    let anyNewlyBakedBridge = false;

    for (let i = 0; i < this.arcs.length; i++) {
      const a = this.arcs[i];
      if (!a.baked) {
        a.progress = Math.min(1, a.progress + dt * 1.55);

        // Emit sparkling prism glass dust along the sweeping tip of the new arc!
        if (entities && Math.random() < 0.85) {
          const tip = this.getArcTipPosition(a);
          if (tip) {
            entities.spawnSparkle(tip.x, tip.y, a.baseHue, a.rainBoost > 0.2 ? 1.5 : 1.0);
          }
        }

        if (a.progress >= 1) {
          a.baked = true;
          if (a.isBridge) anyNewlyBakedBridge = true;
          else anyNewlyBakedDome = true;
        }
      }
    }

    if (this.domeCacheDirty || this.bridgeCacheDirty) {
      this._rebuildAllCaches();
    } else {
      // O(1) incremental bake: since existing arc radii never shift, just paint newly settled arc onto cache!
      if (anyNewlyBakedDome) {
        for (let i = 3; i < this.arcs.length; i++) {
          if (this.arcs[i].baked && !this.arcs[i]._drawnToCache) {
            this._drawSingleArc(this.domeCacheCtx, this.arcs[i], 1);
            this.arcs[i]._drawnToCache = true;
          }
        }
      }
      if (anyNewlyBakedBridge) {
        this._rebuildAllCaches();
      }
    }

    // Smooth milestone transitions
    const targetSlide = this.arcs.length >= 18 ? 1 : 0;
    this.slideProgress += (targetSlide - this.slideProgress) * Math.min(1, dt * 2.2);

    const targetDome = this.arcs.length >= 40 ? 1 : 0;
    this.domeProgress += (targetDome - this.domeProgress) * Math.min(1, dt * 1.6);
  };

  NijiRainbows.getArcTipPosition = function (arc) {
    const W = this.W;
    const H = this.H;
    const u = arc.fromSide === 'right' ? (1 - arc.progress) : arc.progress;
    const rMid = (arc.rInner + arc.rOuter) * 0.5;
    if (arc.isBridge) {
      const bm = NijiMath.getBridgeMetrics(W, H);
      const a = NijiMath.lerp(Math.PI + 0.28, Math.PI * 2 - 0.28, u);
      return { x: bm.cx + Math.cos(a) * rMid * arc.rxRatio, y: bm.cy + Math.sin(a) * rMid };
    } else {
      const dome = NijiMath.getDomeCenter(W, H);
      const a = NijiMath.lerp(Math.PI - 0.14, Math.PI * 2 + 0.14, u);
      return { x: dome.cx + Math.cos(a) * rMid * arc.rxRatio, y: dome.cy + Math.sin(a) * rMid };
    }
  };

  // Render Layer 1: Stacked Upper Sky Rainbow Dome (cached + live animated arcs + backlit shimmer + 40+ Cathedral Dome!)
  NijiRainbows.drawUpperDome = function (ctx, time, weatherLight, rainMoisture) {
    // 1. Draw cached settled arcs
    if (this.domeCacheCanvas) {
      ctx.drawImage(this.domeCacheCanvas, 0, 0, this.W, this.H);
    }

    // 2. Draw any currently sweeping-in sky arcs
    for (let i = 3; i < this.arcs.length; i++) {
      if (!this.arcs[i].baked) {
        this._drawSingleArc(ctx, this.arcs[i], NijiMath.easeOutCubic(this.arcs[i].progress));
      }
    }

    // 3. Real-time backlit cathedral shimmer & translucent sun-through-glass breathing!
    // (Moves continuously even during 30+s of no input!)
    if (this.arcs.length > 3) {
      const dome = NijiMath.getDomeCenter(this.W, this.H);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Traveling backlit sun-glint arcs across selected rainbow bands
      const maxArcs = Math.min(this.arcs.length, 40);
      const step = Math.max(1, Math.floor(maxArcs / 7));
      for (let i = 3; i < maxArcs; i += step) {
        const a = this.arcs[i];
        const pulse = 0.5 + 0.5 * Math.sin(time * 1.4 + a.shimmerPhase);
        const alpha = (0.08 + pulse * 0.14 + rainMoisture * 0.16 + a.rainBoost * 0.16) * weatherLight.backlightBoost;
        const rMid = (a.rInner + a.rOuter) * 0.5;
        const glintAngle = Math.PI * 1.5 + Math.sin(time * 0.55 + i * 0.9) * 0.72 + weatherLight.rayAngleOffset;

        ctx.strokeStyle = NijiMath.hsl(a.baseHue + 12, 100, 82, NijiMath.clamp(alpha, 0, 0.55));
        ctx.lineWidth = Math.max(4, (a.rOuter - a.rInner) * 0.85);
        ctx.lineCap = 'round';
        ctx.beginPath();
        const span = 0.34;
        for (let s = 0; s <= 10; s++) {
          const ang = glintAngle - span + (span * 2) * (s / 10);
          const px = dome.cx + Math.cos(ang) * rMid * a.rxRatio;
          const py = dome.cy + Math.sin(ang) * rMid;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Volumetric golden sunbeams streaming THROUGH the stained-glass rainbow dome!
      const rayGrad = ctx.createRadialGradient(
        weatherLight.sunX, weatherLight.sunY, this.H * 0.05,
        weatherLight.sunX, weatherLight.sunY, Math.max(this.W, this.H) * 0.65
      );
      const rayAlpha = 0.16 + rainMoisture * 0.22 + this.domeProgress * 0.14;
      rayGrad.addColorStop(0, 'rgba(255, 248, 210, ' + (rayAlpha * 1.4).toFixed(3) + ')');
      rayGrad.addColorStop(0.5, 'rgba(255, 220, 145, ' + (rayAlpha * 0.55).toFixed(3) + ')');
      rayGrad.addColorStop(1, 'rgba(255, 210, 140, 0)');
      ctx.fillStyle = rayGrad;
      ctx.fillRect(0, 0, this.W, this.H * 0.72);
      ctx.restore();
    }

    // 4. Milestone 40+: Grand Cathedral Glass Dome radial leaded rose-ribs & luminous crown!
    if (this.domeProgress > 0.02) {
      const dome = NijiMath.getDomeCenter(this.W, this.H);
      const dp = NijiMath.easeOutCubic(this.domeProgress);
      const maxR = dome.maxR;
      const rxRatio = NijiMath.clamp((this.W * 0.50) / (this.H * 0.535), 1.12, 1.54);
      const ribs = 16;

      ctx.save();
      ctx.globalAlpha = dp;
      // Golden cathedral rose-window ribs fanning over the full rainbow dome
      for (let r = 0; r <= ribs; r++) {
        const ang = NijiMath.lerp(Math.PI - 0.1, Math.PI * 2 + 0.1, r / ribs);
        const rx = dome.cx + Math.cos(ang) * maxR * rxRatio;
        const ry = dome.cy + Math.sin(ang) * maxR;
        const sx = dome.cx + Math.cos(ang) * dome.baseR * rxRatio;
        const sy = dome.cy + Math.sin(ang) * dome.baseR;

        // Dark lead structural rib
        ctx.strokeStyle = 'rgba(13, 12, 20, 0.72)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(rx, ry);
        ctx.stroke();

        // Shimmering gold filigree highlight beside each rib
        const shimmer = 0.45 + 0.55 * Math.sin(time * 2.2 + r * 0.8);
        ctx.strokeStyle = 'rgba(255, 238, 165, ' + (0.42 * shimmer).toFixed(3) + ')';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(rx, ry);
        ctx.stroke();

        // Jewel star rosettes perched along the cathedral arch ribs!
        const starR = dome.baseR + (maxR - dome.baseR) * 0.62;
        const jx = dome.cx + Math.cos(ang) * starR * rxRatio;
        const jy = dome.cy + Math.sin(ang) * starR;
        if (jy > 16 && jy < this.H * 0.52 && jx > 16 && jx < this.W - 16) {
          const jr = 4.5 + shimmer * 3.0;
          ctx.fillStyle = NijiMath.hsl((r * 38 + time * 24) % 360, 100, 78);
          ctx.strokeStyle = NijiGlass.LEAD_DARK;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(jx, jy - jr);
          ctx.lineTo(jx + jr * 0.6, jy);
          ctx.lineTo(jx, jy + jr);
          ctx.lineTo(jx - jr * 0.6, jy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  };

  // Render Layer 6: Primary Lower Rainbow Bridge (Arcs 1..3) + Milestone 18+ Rainbow Glass River Slide!
  NijiRainbows.drawBridgeAndSlide = function (ctx, time, rainMoisture) {
    // 1. Milestone 18+: Luminous Curved Stained-Glass Rainbow Slide dipping from the bridge into the river!
    if (this.slideProgress > 0.02) {
      const sp = NijiMath.easeOutCubic(this.slideProgress);
      const segs = 14;
      const activeSegs = Math.max(2, Math.floor(segs * sp));
      const slideW = Math.max(16, this.W * 0.020);

      ctx.save();
      ctx.globalAlpha = sp;

      // Soft aquatic sparkle halo where slide enters river
      const endPt = NijiMath.slidePoint(this.W, this.H, Math.min(1, sp));
      if (sp > 0.85) {
        const splashPulse = 0.5 + 0.5 * Math.sin(time * 4.5);
        ctx.strokeStyle = 'rgba(220, 252, 255, ' + (0.45 + splashPulse * 0.35).toFixed(2) + ')';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(endPt.x, endPt.y + 4, 22 + splashPulse * 10, 7 + splashPulse * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw segmented translucent stained-glass slide tiles!
      for (let i = 0; i < activeSegs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const p0 = NijiMath.slidePoint(this.W, this.H, t0);
        const p1 = NijiMath.slidePoint(this.W, this.H, t1);
        const n0x = -Math.sin(p0.angle) * slideW * 0.5;
        const n0y = Math.cos(p0.angle) * slideW * 0.5;
        const n1x = -Math.sin(p1.angle) * slideW * 0.5;
        const n1y = Math.cos(p1.angle) * slideW * 0.5;

        const hue = (195 + i * 24 + time * 16) % 360;
        const shimmer = 0.5 + 0.5 * Math.sin(time * 4.2 - i * 0.6);
        NijiGlass.drawGlassPoly(
          ctx,
          [
            [p0.x - n0x, p0.y - n0y],
            [p1.x - n1x, p1.y - n1y],
            [p1.x + n1x, p1.y + n1y],
            [p0.x + n0x, p0.y + n0y]
          ],
          hue,
          92,
          56 + shimmer * 14,
          { leadWidth: 2.0, alpha: 0.90, seed: 800 + i }
        );
      }

      // Shiny white-gold glassy slide rail edges
      for (let side = -1; side <= 1; side += 2) {
        ctx.beginPath();
        for (let i = 0; i <= activeSegs; i++) {
          const t = i / segs;
          const pt = NijiMath.slidePoint(this.W, this.H, t);
          const nx = -Math.sin(pt.angle) * slideW * 0.52 * side;
          const ny = Math.cos(pt.angle) * slideW * 0.52 * side;
          if (i === 0) ctx.moveTo(pt.x + nx, pt.y + ny);
          else ctx.lineTo(pt.x + nx, pt.y + ny);
        }
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 250, 225, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.restore();
    }

    // 2. Cached settled Bridge Arcs (Arcs 1..3)
    if (this.bridgeCacheCanvas) {
      ctx.drawImage(this.bridgeCacheCanvas, 0, 0, this.W, this.H);
    }

    // 3. Any sweeping-in bridge arc (e.g., arc #3 completing the bridge on 1st tap!)
    for (let i = 0; i < Math.min(3, this.arcs.length); i++) {
      if (!this.arcs[i].baked) {
        this._drawSingleArc(ctx, this.arcs[i], NijiMath.easeOutCubic(this.arcs[i].progress));
      }
    }

    // 4. Subtle sunlit golden edge along top of completed bridge deck (3+ arcs),
    // or shimmering translucent invitation arch waiting for 1st tap when 2 arcs!
    if (this.arcs.length >= 3) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const glow = 0.26 + 0.12 * Math.sin(time * 2.1) + rainMoisture * 0.22;
      ctx.strokeStyle = 'rgba(255, 248, 200, ' + glow.toFixed(3) + ')';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      for (let s = 0; s <= 32; s++) {
        const pt = NijiMath.bridgePoint(this.W, this.H, s / 32, 0);
        if (s === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      const pulse = 0.20 + 0.14 * Math.sin(time * 2.8);
      ctx.strokeStyle = 'rgba(255, 236, 175, ' + pulse.toFixed(3) + ')';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      for (let s = 0; s <= 32; s++) {
        const pt = NijiMath.bridgePoint(this.W, this.H, s / 32, -4);
        if (s === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  global.NijiRainbows = NijiRainbows;
})(window);
