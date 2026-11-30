(function (global) {
  'use strict';

  // Stained-glass world geometry, cached layers, valley village, mountains, river mosaic,
  // framing rain clouds, bunting, lanterns, and Milestone 28+ Cloud House & Rainbow Staircase.
  const NijiWorld = {
    W: 1280,
    H: 800,
    dpr: 1,

    // Cached offscreen layers for 60fps on iPad Safari
    mountainsCanvas: null,
    cloudsCanvas: null,
    foregroundCanvas: null,

    // Interactive / dynamic world objects
    cottages: [],
    lanternPoles: [],
    buntingStrings: [],
    riverTiles: [],
    leftCloudLobes: [],
    rightCloudLobes: [],
    hangingDrops: [],
    cloudHouse: null,
    stairSteps: [],

    // Dynamic lighting state
    litWindowCount: 2,
    cloudPulseLeft: 0,
    cloudPulseRight: 0,
    cloudHouseProgress: 0, // 0..1 smooth emergence at 28+ arcs
    lanternProgress: 0,    // 0..1 smooth awakening at 10+ arcs
    festivalProgress: 0    // 0..1 smooth climax at 40+ arcs
  };

  NijiWorld.resize = function (W, H, dpr) {
    this.W = W;
    this.H = H;
    this.dpr = dpr;
    this._buildGeometry();
    this._bakeStaticLayers();
  };

  // Weather light palette & sun position (Axis 4)
  // weatherPhase in [0, 1) cycles smoothly through 4 distinct post-rain moods:
  // 0.00: Crisp Morning Dawn (sun left-center, pearly gold & rose-sky)
  // 0.25: High Noon Cathedral Sunburst (sun center behind bridge, radiant cream/gold, concept image match!)
  // 0.50: Golden Amber Afternoon (sun right-center, rich honey & coral glow)
  // 0.75: Jewel Twilight Afterglow (sun low center, deep sapphire/amethyst vault so glass & lanterns blaze!)
  NijiWorld.getWeatherLighting = function (weatherPhase, rainMoisture, stage) {
    const p = ((weatherPhase % 1) + 1) % 1;
    const angle = p * Math.PI * 2;
    const sunX = this.W * (0.5 + Math.sin(angle - Math.PI * 0.5) * 0.14);
    const sunY = this.H * (0.495 - Math.cos(angle - Math.PI * 0.5) * 0.045);

    // Compute smooth blend weights for 4 moods
    // 0 = Dawn, 1 = Noon, 2 = Amber, 3 = Twilight
    const idx = p * 4;
    const moods = [
      { skyH: 208, skyS: 56, skyL: 52, rayH: 44, rayS: 92, rayL: 84, cloudH: 222, cloudL: 34, warmth: 0.55 }, // Dawn
      { skyH: 198, skyS: 60, skyL: 60, rayH: 46, rayS: 96, rayL: 88, cloudH: 220, cloudL: 36, warmth: 0.72 }, // Noon (concept match)
      { skyH: 28,  skyS: 68, skyL: 54, rayH: 36, rayS: 98, rayL: 80, cloudH: 236, cloudL: 30, warmth: 0.92 }, // Golden hour
      { skyH: 238, skyS: 62, skyL: 28, rayH: 42, rayS: 92, rayL: 74, cloudH: 242, cloudL: 22, warmth: 0.45 }  // Jewel twilight
    ];
    const i0 = Math.floor(idx) % 4;
    const i1 = (i0 + 1) % 4;
    const f = NijiMath.easeInOutSine(idx - Math.floor(idx));
    const m0 = moods[i0];
    const m1 = moods[i1];

    // Shortest hue interpolation
    let dh = m1.skyH - m0.skyH;
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;

    // Stage progression visibly enriches the light (Lesson 3: unmistakable stage shifts!)
    const stageGlow = Math.min(1, stage * 0.22);
    const rainGlow = rainMoisture * 0.45;

    return {
      sunX: sunX,
      sunY: sunY,
      rayAngleOffset: Math.sin(angle) * 0.16,
      skyH: m0.skyH + dh * f,
      skyS: NijiMath.lerp(m0.skyS, m1.skyS, f) + rainMoisture * 14,
      skyL: NijiMath.lerp(m0.skyL, m1.skyL, f) + stageGlow * 6 - rainMoisture * 6,
      rayH: NijiMath.lerp(m0.rayH, m1.rayH, f),
      rayS: NijiMath.lerp(m0.rayS, m1.rayS, f),
      rayL: Math.min(96, NijiMath.lerp(m0.rayL, m1.rayL, f) + rainGlow * 10 + stageGlow * 4),
      cloudH: NijiMath.lerp(m0.cloudH, m1.cloudH, f),
      cloudL: NijiMath.lerp(m0.cloudL, m1.cloudL, f),
      backlightBoost: 0.72 + stageGlow * 0.28 + rainMoisture * 0.42,
      twilightFactor: i0 === 3 ? (1 - f) : i1 === 3 ? f : 0
    };
  };

  // Build deterministic geometry for cottages, river mosaic, clouds, lanterns, bunting, cloud house
  NijiWorld._buildGeometry = function () {
    const W = this.W;
    const H = this.H;
    const rng = NijiMath.createRNG(20261130);

    // 1. Cottages: perched on left & right hillsides and clustered along both valley riverbanks
    // Matching concept-niji-v2.webp's cozy medieval/storybook stained-glass village density
    const cottageSpecs = [
      // Left upper bank (beside bridge approach)
      { x: 0.055, y: 0.625, w: 0.082, h: 0.108, roofH: 226, bank: 'left', layer: 'mid', chimney: 1 },
      { x: 0.145, y: 0.612, w: 0.058, h: 0.082, roofH: 242, bank: 'left', layer: 'mid', chimney: 1 },
      // Left valley village (tucked under the bridge along riverbank)
      { x: 0.255, y: 0.742, w: 0.068, h: 0.095, roofH: 215, bank: 'left', layer: 'valley', chimney: 1 },
      { x: 0.312, y: 0.728, w: 0.058, h: 0.088, roofH: 205, bank: 'left', layer: 'valley', chimney: 0 },
      { x: 0.365, y: 0.745, w: 0.062, h: 0.092, roofH: 235, bank: 'left', layer: 'valley', chimney: 1 },
      { x: 0.422, y: 0.722, w: 0.052, h: 0.078, roofH: 248, bank: 'left', layer: 'valley', chimney: 1 },
      { x: 0.464, y: 0.730, w: 0.042, h: 0.064, roofH: 218, bank: 'left', layer: 'valley', chimney: 0 },
      // Right valley village (tucked under the bridge along right riverbank)
      { x: 0.555, y: 0.728, w: 0.042, h: 0.062, roofH: 222, bank: 'right', layer: 'valley', chimney: 0 },
      { x: 0.596, y: 0.722, w: 0.050, h: 0.074, roofH: 210, bank: 'right', layer: 'valley', chimney: 1 },
      { x: 0.642, y: 0.738, w: 0.058, h: 0.086, roofH: 232, bank: 'right', layer: 'valley', chimney: 1 },
      { x: 0.702, y: 0.742, w: 0.064, h: 0.092, roofH: 245, bank: 'right', layer: 'valley', chimney: 1 },
      { x: 0.758, y: 0.752, w: 0.060, h: 0.085, roofH: 218, bank: 'right', layer: 'valley', chimney: 0 },
      // Right upper bank (beside bridge approach)
      { x: 0.858, y: 0.608, w: 0.062, h: 0.086, roofH: 238, bank: 'right', layer: 'mid', chimney: 1 },
      { x: 0.938, y: 0.635, w: 0.080, h: 0.105, roofH: 220, bank: 'right', layer: 'mid', chimney: 1 }
    ];

    this.cottages = cottageSpecs.map(function (s, idx) {
      const cx = s.x * W;
      const baseY = s.y * H;
      const cw = s.w * W;
      const ch = s.h * H;
      const windows = [];
      const cols = cw > 70 ? 2 : 1;
      const rows = ch > 72 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          windows.push({
            rx: (c + 0.5) / cols - 0.5,
            ry: -0.22 - r * 0.28,
            lit: idx < 2 && r === 0 && c === 0,
            glow: idx < 2 ? 0.65 : 0.08,
            peeking: 0, // > 0 when a villager peeks out!
            peekerHue: (idx * 67 + c * 110) % 360
          });
        }
      }
      return {
        id: idx,
        x: cx,
        y: baseY,
        w: cw,
        h: ch,
        roofH: s.roofH,
        wallH: 36 + (idx % 3) * 8,
        bank: s.bank,
        layer: s.layer,
        hasChimney: s.chimney === 1,
        chimneyX: cx + cw * (idx % 2 === 0 ? -0.28 : 0.28),
        chimneyY: baseY - ch * 0.98,
        windows: windows,
        pulse: 0
      };
    });

    // 2. Lantern poles along both riverbanks (light up at 10+ arcs, glow brighter at 40+)
    this.lanternPoles = [];
    const leftLanternCoords = [
      [0.245, 0.805], [0.288, 0.815], [0.330, 0.812], [0.375, 0.806], [0.425, 0.792], [0.468, 0.778]
    ];
    const rightLanternCoords = [
      [0.548, 0.782], [0.592, 0.794], [0.640, 0.806], [0.688, 0.812], [0.735, 0.814], [0.778, 0.804]
    ];
    const allLanterns = leftLanternCoords.concat(rightLanternCoords);
    for (let i = 0; i < allLanterns.length; i++) {
      this.lanternPoles.push({
        x: allLanterns[i][0] * W,
        y: allLanterns[i][1] * H,
        poleH: H * (0.062 + (i % 3) * 0.01),
        phase: rng() * Math.PI * 2,
        hue: 34 + (i % 4) * 6,
        sway: 0
      });
    }

    // 3. Festive bunting strings draped between valley cottages (appear at 10+, expand at 40+)
    this.buntingStrings = [
      { x0: 0.215 * W, y0: 0.720 * H, x1: 0.305 * W, y1: 0.728 * H, sag: H * 0.028, stage: 10 },
      { x0: 0.305 * W, y0: 0.728 * H, x1: 0.405 * W, y1: 0.735 * H, sag: H * 0.026, stage: 10 },
      { x0: 0.595 * W, y0: 0.730 * H, x1: 0.695 * W, y1: 0.726 * H, sag: H * 0.028, stage: 10 },
      { x0: 0.695 * W, y0: 0.726 * H, x1: 0.790 * W, y1: 0.722 * H, sag: H * 0.030, stage: 10 },
      // Extra festive high banners across river & outer cottages at 40+ festival!
      { x0: 0.08 * W, y0: 0.645 * H, x1: 0.22 * W, y1: 0.705 * H, sag: H * 0.032, stage: 40 },
      { x0: 0.78 * W, y0: 0.705 * H, x1: 0.92 * W, y1: 0.645 * H, sag: H * 0.032, stage: 40 },
      { x0: 0.41 * W, y0: 0.715 * H, x1: 0.59 * W, y1: 0.715 * H, sag: H * 0.035, stage: 40 }
    ];

    // 4. Winding Mosaic Stained-Glass River (S-curve from valley center down to bottom center)
    this.riverTiles = [];
    const rows = 15;
    for (let r = 0; r < rows; r++) {
      const t0 = r / rows;
      const t1 = (r + 1) / rows;
      const y0 = NijiMath.lerp(H * 0.745, H * 1.02, Math.pow(t0, 1.15));
      const y1 = NijiMath.lerp(H * 0.745, H * 1.02, Math.pow(t1, 1.15));
      const c0 = W * (0.515 + Math.sin(t0 * Math.PI * 1.7 - 0.3) * 0.048);
      const c1 = W * (0.515 + Math.sin(t1 * Math.PI * 1.7 - 0.3) * 0.048);
      const hw0 = W * NijiMath.lerp(0.032, 0.295, Math.pow(t0, 1.18));
      const hw1 = W * NijiMath.lerp(0.032, 0.295, Math.pow(t1, 1.18));

      const cols = Math.max(4, Math.floor(NijiMath.lerp(4, 13, t0)));
      for (let c = 0; c < cols; c++) {
        const u0 = c / cols;
        const u1 = (c + 1) / cols;
        // Organic mosaic stagger
        const j0 = (c > 0 ? (rng() - 0.5) * 0.045 : 0);
        const j1 = (c < cols - 1 ? (rng() - 0.5) * 0.045 : 0);
        const j2 = (c > 0 ? (rng() - 0.5) * 0.045 : 0);
        const j3 = (c < cols - 1 ? (rng() - 0.5) * 0.045 : 0);

        const x00 = (c0 - hw0) + (u0 + j0) * hw0 * 2;
        const x10 = (c0 - hw0) + (u1 + j1) * hw0 * 2;
        const x11 = (c1 - hw1) + (u1 + j3) * hw1 * 2;
        const x01 = (c1 - hw1) + (u0 + j2) * hw1 * 2;

        const uMid = (u0 + u1) * 0.5;
        const centerDist = Math.abs(uMid - 0.5) * 2; // 0 at center sun-path, 1 at banks
        this.riverTiles.push({
          pts: [[x00, y0], [x10, y0], [x11, y1], [x01, y1]],
          cx: (x00 + x10 + x11 + x01) * 0.25,
          cy: (y0 + y1) * 0.5,
          rowNorm: (t0 + t1) * 0.5,
          uMid: uMid,
          centerDist: centerDist,
          seed: rng() * 100,
          phase: rng() * Math.PI * 2,
          stainHue: -1, // stained temporarily by splashes or rainbow drops
          stainAlpha: 0
        });
      }
    }

    // 5. Framing Top-Left & Top-Right Stained-Glass Rain Clouds
    this.leftCloudLobes = [
      { x: 0.02 * W, y: 0.03 * H, rx: 0.095 * W, ry: 0.075 * H, hue: 224, light: 26 },
      { x: 0.11 * W, y: 0.04 * H, rx: 0.090 * W, ry: 0.070 * H, hue: 218, light: 31 },
      { x: 0.19 * W, y: 0.03 * H, rx: 0.072 * W, ry: 0.056 * H, hue: 214, light: 38 },
      { x: 0.04 * W, y: 0.13 * H, rx: 0.092 * W, ry: 0.070 * H, hue: 220, light: 32 },
      { x: 0.135 * W, y: 0.125 * H, rx: 0.082 * W, ry: 0.062 * H, hue: 216, light: 39 },
      { x: 0.025 * W, y: 0.23 * H, rx: 0.078 * W, ry: 0.062 * H, hue: 226, light: 34 },
      { x: 0.095 * W, y: 0.215 * H, rx: 0.062 * W, ry: 0.048 * H, hue: 212, light: 44 },
      { x: 0.015 * W, y: 0.32 * H, rx: 0.055 * W, ry: 0.048 * H, hue: 222, light: 37 }
    ];
    this.rightCloudLobes = this.leftCloudLobes.map(function (l) {
      return {
        x: W - l.x,
        y: l.y,
        rx: l.rx,
        ry: l.ry,
        hue: l.hue + 4,
        light: l.light
      };
    });

    // Hanging jewel raindrops dangling under both clouds (like concept-niji-v2.webp!)
    this.hangingDrops = [];
    const dropPositionsLeft = [
      [0.048, 0.34], [0.082, 0.31], [0.112, 0.29], [0.155, 0.21], [0.215, 0.11], [0.026, 0.38]
    ];
    for (let i = 0; i < dropPositionsLeft.length; i++) {
      this.hangingDrops.push({
        side: 'left',
        x: dropPositionsLeft[i][0] * W,
        baseY: dropPositionsLeft[i][1] * H,
        len: H * (0.045 + (i % 3) * 0.018),
        size: Math.max(5, W * 0.0065),
        phase: rng() * Math.PI * 2
      });
      this.hangingDrops.push({
        side: 'right',
        x: W - dropPositionsLeft[i][0] * W,
        baseY: dropPositionsLeft[i][1] * H,
        len: H * (0.045 + ((i + 1) % 3) * 0.018),
        size: Math.max(5, W * 0.0065),
        phase: rng() * Math.PI * 2
      });
    }

    // 6. Milestone 28+: Rainbow Staircase & Stained-Glass Cloud House geometry
    this.stairSteps = [];
    const stepCount = 15;
    for (let i = 0; i < stepCount; i++) {
      const t = i / (stepCount - 1);
      const pt = NijiMath.stairPoint(W, H, t);
      this.stairSteps.push({
        t: t,
        x: pt.x,
        y: pt.y,
        w: Math.max(20, W * NijiMath.lerp(0.028, 0.022, t)),
        h: Math.max(7, H * 0.012),
        hue: (i * 26 + 345) % 360
      });
    }

    this.cloudHouse = {
      x: W * 0.755,
      y: H * 0.242,
      w: W * 0.098,
      h: H * 0.108,
      familyArrived: 0 // 0..1
    };
  };

  // Bake static faceted stained-glass mountains & pine trees + bottom corner clouds into offscreen canvases
  NijiWorld._bakeStaticLayers = function () {
    const W = this.W;
    const H = this.H;
    const dpr = this.dpr;

    // --- Mountains & Valley Hills Layer ---
    const mc = document.createElement('canvas');
    mc.width = Math.round(W * dpr);
    mc.height = Math.round(H * dpr);
    const mctx = mc.getContext('2d');
    mctx.scale(dpr, dpr);
    this._drawMountainsTo(mctx, W, H);
    NijiGlass.applyCathedralGrain(mctx, W, H, 0.22);
    this.mountainsCanvas = mc;

    // --- Foreground Bottom-Left & Bottom-Right Stained-Glass Framing Clouds/Rocks ---
    const fc = document.createElement('canvas');
    fc.width = Math.round(W * dpr);
    fc.height = Math.round(H * dpr);
    const fctx = fc.getContext('2d');
    fctx.scale(dpr, dpr);
    this._drawForegroundCornersTo(fctx, W, H);
    NijiGlass.applyCathedralGrain(fctx, W, H, 0.20);
    this.foregroundCanvas = fc;
  };

  // Faceted stained-glass emerald/teal mountains & pine trees flanking the valley (like concept-niji-v2.webp)
  NijiWorld._drawMountainsTo = function (ctx, W, H) {
    const rng = NijiMath.createRNG(8812);

    // Distant sunlit central valley hills tucked behind the river under the bridge arch
    const distantBands = [
      { yBase: 0.675, peak: 0.605, hue: 145, sat: 46, light: 48, segs: 9 },
      { yBase: 0.745, peak: 0.662, hue: 152, sat: 52, light: 40, segs: 11 }
    ];
    for (let b = 0; b < distantBands.length; b++) {
      const band = distantBands[b];
      const xStart = W * 0.25;
      const xEnd = W * 0.75;
      for (let i = 0; i < band.segs; i++) {
        const u0 = i / band.segs;
        const u1 = (i + 1) / band.segs;
        const x0 = NijiMath.lerp(xStart, xEnd, u0);
        const x1 = NijiMath.lerp(xStart, xEnd, u1);
        const xm = (x0 + x1) * 0.5;
        // Dip softly in center for the river valley!
        const valleyDip0 = Math.exp(-Math.pow((u0 - 0.5) * 3.4, 2)) * 0.055;
        const valleyDip1 = Math.exp(-Math.pow((u1 - 0.5) * 3.4, 2)) * 0.055;
        const yTop0 = H * (band.peak + valleyDip0 + (rng() - 0.5) * 0.025);
        const yTop1 = H * (band.peak + valleyDip1 + (rng() - 0.5) * 0.025);
        const yMid = H * (band.yBase + (rng() - 0.5) * 0.02);
        const yBot = H * (band.yBase + 0.09);

        NijiGlass.drawGlassPoly(ctx, [[x0, yTop0], [x1, yTop1], [xm, yMid]], band.hue + (rng() - 0.5) * 14, band.sat, band.light + 6, { leadWidth: 2.0, seed: i + b * 20 });
        NijiGlass.drawGlassPoly(ctx, [[x0, yTop0], [xm, yMid], [x0, yBot]], band.hue - 6, band.sat + 4, band.light - 4, { leadWidth: 2.0, seed: i + b * 20 + 7 });
        NijiGlass.drawGlassPoly(ctx, [[x1, yTop1], [x1, yBot], [xm, yMid]], band.hue + 4, band.sat, band.light - 2, { leadWidth: 2.0, seed: i + b * 20 + 13 });
      }
    }

    // Left & Right prominent stained-glass mountains (faceted emerald, jade, pine, slate-teal)
    const drawSideMountain = function (isRight) {
      const ridges = [
        // Back tall jagged ridge
        [
          [0.0, 0.34], [0.06, 0.31], [0.13, 0.39], [0.19, 0.43], [0.27, 0.48], [0.34, 0.55], [0.36, 0.68], [0.0, 0.68]
        ],
        // Mid lush emerald ridge
        [
          [0.0, 0.44], [0.09, 0.41], [0.17, 0.46], [0.24, 0.51], [0.32, 0.58], [0.34, 0.72], [0.0, 0.72]
        ],
        // Lower mossy valley hill behind village
        [
          [0.0, 0.56], [0.12, 0.55], [0.24, 0.60], [0.37, 0.66], [0.44, 0.76], [0.0, 0.88]
        ]
      ];

      const palettes = [
        { h: 178, s: 48, l: 38 }, // Teal-blue distant peak
        { h: 152, s: 56, l: 36 }, // Jade-emerald mid slope
        { h: 132, s: 54, l: 31 }  // Deep mossy valley hill
      ];

      for (let rIdx = 0; rIdx < ridges.length; rIdx++) {
        const ridge = ridges[rIdx];
        const pal = palettes[rIdx];
        const topCount = ridge.length - 2;
        for (let i = 0; i < topCount - 1; i++) {
          const p0 = ridge[i];
          const p1 = ridge[i + 1];
          const x0 = isRight ? W * (1 - p0[0]) : W * p0[0];
          const y0 = H * p0[1];
          const x1 = isRight ? W * (1 - p1[0]) : W * p1[0];
          const y1 = H * p1[1];
          const yBot = H * ridge[ridge.length - 1][1];
          const xMid = (x0 + x1) * 0.5 + (rng() - 0.5) * W * 0.018;
          const yMid = NijiMath.lerp((y0 + y1) * 0.5, yBot, 0.46 + (rng() - 0.5) * 0.14);

          // Upper sunlit mountain facet
          NijiGlass.drawGlassPoly(
            ctx,
            [[x0, y0], [x1, y1], [xMid, yMid]],
            pal.h + (rng() - 0.5) * 16,
            pal.s + 6,
            pal.l + 10,
            { leadWidth: 2.3, seed: rIdx * 41 + i * 3 + (isRight ? 100 : 0) }
          );
          // Lower left/right faceted slopes
          NijiGlass.drawGlassPoly(
            ctx,
            [[x0, y0], [xMid, yMid], [x0, yBot]],
            pal.h - 8,
            pal.s,
            pal.l - 5,
            { leadWidth: 2.3, seed: rIdx * 41 + i * 3 + 1 + (isRight ? 100 : 0) }
          );
          NijiGlass.drawGlassPoly(
            ctx,
            [[x1, y1], [x1, yBot], [xMid, yMid]],
            pal.h + 6,
            pal.s + 4,
            pal.l - 2,
            { leadWidth: 2.3, seed: rIdx * 41 + i * 3 + 2 + (isRight ? 100 : 0) }
          );
        }
      }

      // Stylized leaded stained-glass pine trees along both slopes
      const pinePositions = [
        [0.03, 0.52, 0.055], [0.095, 0.50, 0.062], [0.185, 0.54, 0.052],
        [0.23, 0.58, 0.048], [0.115, 0.67, 0.050], [0.21, 0.69, 0.044]
      ];
      for (let p = 0; p < pinePositions.length; p++) {
        const px = isRight ? W * (1 - pinePositions[p][0]) : W * pinePositions[p][0];
        const py = H * pinePositions[p][1];
        const ph = H * pinePositions[p][2];
        const pw = ph * 0.48;
        // 3 stacked leaded triangular tiers
        for (let tier = 0; tier < 3; tier++) {
          const ty = py - ph * (0.35 + tier * 0.25);
          const tw = pw * (1 - tier * 0.22);
          const th = ph * 0.42;
          NijiGlass.drawGlassPoly(
            ctx,
            [[px, ty - th], [px - tw * 0.55, ty], [px, ty + th * 0.08]],
            142 + tier * 6,
            58,
            24 + tier * 6,
            { leadWidth: 1.9, seed: p * 11 + tier }
          );
          NijiGlass.drawGlassPoly(
            ctx,
            [[px, ty - th], [px, ty + th * 0.08], [px + tw * 0.55, ty]],
            134 + tier * 6,
            55,
            30 + tier * 6,
            { leadWidth: 1.9, seed: p * 11 + tier + 5 }
          );
        }
      }
    };

    drawSideMountain(false);
    drawSideMountain(true);

    // Lush riverbank grassy knolls framing the winding river
    const drawBankKnoll = function (isRight) {
      const pts = [
        [0.0, 0.78], [0.16, 0.79], [0.30, 0.81], [0.42, 0.84], [0.36, 0.94], [0.22, 1.0], [0.0, 1.0]
      ];
      const worldPts = pts.map(function (p) {
        return [isRight ? W * (1 - p[0]) : W * p[0], H * p[1]];
      });
      // Subdivide bank into glowing emerald stained-glass lobes
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        const bx = isRight ? W * (1 - NijiMath.lerp(0.05, 0.41, u)) : W * NijiMath.lerp(0.05, 0.41, u);
        const by = H * NijiMath.lerp(0.84, 0.86, u) + (i % 2) * H * 0.022;
        const rx = W * (0.062 - u * 0.015);
        const ry = H * 0.042;
        const poly = [];
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          poly.push([bx + Math.cos(a) * rx, by + Math.sin(a) * ry]);
        }
        NijiGlass.drawGlassPoly(ctx, poly, 138 + (i % 3) * 10, 56, 26 + (i % 2) * 8, { leadWidth: 2.3, seed: i * 19 + (isRight ? 77 : 0) });
      }
      // Subtle pebble rocks along the water edge
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        const rx = isRight ? W * (1 - NijiMath.lerp(0.24, 0.44, u)) : W * NijiMath.lerp(0.24, 0.44, u);
        const ry = H * NijiMath.lerp(0.92, 0.82, u);
        const rw = W * 0.025;
        const rh = H * 0.018;
        NijiGlass.drawGlassPoly(
          ctx,
          [[rx - rw, ry], [rx - rw * 0.3, ry - rh], [rx + rw * 0.6, ry - rh * 0.7], [rx + rw, ry + rh * 0.3], [rx, ry + rh]],
          212 + (i % 3) * 8,
          26,
          30 + (i % 2) * 7,
          { leadWidth: 2.0, seed: i * 31 + (isRight ? 5 : 0) }
        );
      }
      void worldPts;
    };
    drawBankKnoll(false);
    drawBankKnoll(true);
  };

  // Bottom-left and bottom-right deep sapphire/indigo framing stained-glass clouds (matching concept-niji-v2.webp!)
  NijiWorld._drawForegroundCornersTo = function (ctx, W, H) {
    const drawCorner = function (isRight) {
      const lobes = [
        { x: 0.01, y: 0.99, rx: 0.11, ry: 0.085, h: 222, l: 22 },
        { x: 0.10, y: 0.98, rx: 0.095, ry: 0.072, h: 215, l: 28 },
        { x: 0.19, y: 0.98, rx: 0.075, ry: 0.055, h: 210, l: 34 },
        { x: 0.02, y: 0.89, rx: 0.088, ry: 0.072, h: 218, l: 27 },
        { x: 0.09, y: 0.895, rx: 0.072, ry: 0.058, h: 212, l: 33 },
        { x: 0.015, y: 0.81, rx: 0.062, ry: 0.055, h: 220, l: 31 },
        { x: 0.155, y: 0.935, rx: 0.058, ry: 0.045, h: 205, l: 38 }
      ];
      for (let i = 0; i < lobes.length; i++) {
        const l = lobes[i];
        const cx = isRight ? W * (1 - l.x) : W * l.x;
        const cy = H * l.y;
        const rx = W * l.rx;
        const ry = H * l.ry;
        const poly = [];
        const segs = 10;
        for (let k = 0; k < segs; k++) {
          const a = (k / segs) * Math.PI * 2;
          const rMod = 0.92 + Math.sin(k * 2.3 + i) * 0.09;
          poly.push([cx + Math.cos(a) * rx * rMod, cy + Math.sin(a) * ry * rMod]);
        }
        NijiGlass.drawGlassPoly(ctx, poly, l.h, 58, l.l, {
          leadWidth: 2.8,
          seed: i * 17 + (isRight ? 40 : 0),
          lightDx: isRight ? -0.35 : 0.35,
          lightDy: -0.35
        });
      }
    };
    drawCorner(false);
    drawCorner(true);
  };

  // Render Layer 0: Stained-glass sunlit sky vault & radial sunburst rays (dynamic with Weather Axis 4!)
  NijiWorld.drawSkyAndSunburst = function (ctx, time, weatherLight, arcCount, rainMoisture) {
    const W = this.W;
    const H = this.H;
    const sx = weatherLight.sunX;
    const sy = weatherLight.sunY;

    // 1. Rich cathedral sky base gradient
    const skyGrad = ctx.createRadialGradient(sx, sy, H * 0.04, sx, sy, Math.max(W, H) * 0.85);
    skyGrad.addColorStop(0, NijiMath.hsl(weatherLight.rayH, weatherLight.rayS, Math.min(97, weatherLight.rayL + 8)));
    skyGrad.addColorStop(0.24, NijiMath.hsl(weatherLight.rayH + 4, weatherLight.rayS - 8, weatherLight.rayL - 8));
    skyGrad.addColorStop(0.58, NijiMath.hsl(weatherLight.skyH, weatherLight.skyS, weatherLight.skyL));
    skyGrad.addColorStop(1, NijiMath.hsl(weatherLight.skyH + 14, weatherLight.skyS + 10, Math.max(14, weatherLight.skyL - 22)));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Faceted stained-glass sunburst rays fanning outward from behind the bridge (matching concept-niji-v2.webp!)
    const rayCount = 22;
    const maxRayR = Math.hypot(W, H) * 0.78;
    const angleStart = Math.PI - 0.15 + weatherLight.rayAngleOffset * 0.35;
    const angleEnd = Math.PI * 2 + 0.15 + weatherLight.rayAngleOffset * 0.35;
    const shimmerSpeed = time * 0.85;

    ctx.save();
    for (let i = 0; i < rayCount; i++) {
      const a0 = NijiMath.lerp(angleStart, angleEnd, i / rayCount);
      const a1 = NijiMath.lerp(angleStart, angleEnd, (i + 1) / rayCount);
      const isWarmRay = i % 2 === 0;
      const pulse = 0.5 + 0.5 * Math.sin(shimmerSpeed + i * 0.75);

      const rg = ctx.createRadialGradient(sx, sy, H * 0.03, sx, sy, maxRayR * 0.75);
      if (isWarmRay) {
        const l0 = Math.min(98, weatherLight.rayL + 7 + pulse * 4);
        const l1 = Math.max(24, weatherLight.rayL - 18);
        rg.addColorStop(0, NijiMath.hsl(weatherLight.rayH, 96, l0, 0.92));
        rg.addColorStop(0.42, NijiMath.hsl(weatherLight.rayH - 4, 88, l1 + 10, 0.62));
        rg.addColorStop(1, NijiMath.hsl(weatherLight.skyH, weatherLight.skyS, weatherLight.skyL - 8, 0.28));
      } else {
        rg.addColorStop(0, NijiMath.hsl(weatherLight.rayH + 6, 82, weatherLight.rayL - 2, 0.75));
        rg.addColorStop(0.45, NijiMath.hsl(weatherLight.skyH, weatherLight.skyS - 4, weatherLight.skyL + 6, 0.45));
        rg.addColorStop(1, NijiMath.hsl(weatherLight.skyH + 10, weatherLight.skyS + 8, Math.max(16, weatherLight.skyL - 18), 0.25));
      }

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a0) * maxRayR, sy + Math.sin(a0) * maxRayR);
      ctx.lineTo(sx + Math.cos(a1) * maxRayR, sy + Math.sin(a1) * maxRayR);
      ctx.closePath();
      ctx.fillStyle = rg;
      ctx.fill();

      // Radial stained-glass lead rib dividing the sky rays!
      ctx.strokeStyle = 'rgba(18, 16, 26, 0.58)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a0) * maxRayR, sy + Math.sin(a0) * maxRayR);
      ctx.stroke();
    }

    // Concentric leaded sky glass rings (creates authentic stained-glass sky mosaic even in early stages!)
    ctx.strokeStyle = 'rgba(18, 16, 26, 0.34)';
    ctx.lineWidth = 1.5;
    for (let r = 1; r <= 5; r++) {
      ctx.beginPath();
      ctx.arc(sx, sy, H * (0.14 + r * 0.14), Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    // Bright glowing backlit sun core behind the bridge
    const sunSprite = NijiGlass.getGlowSprite(
      'sun',
      'rgba(255, 252, 226, 0.95)',
      'rgba(255, 224, 130, 0.45)',
      'rgba(255, 200, 90, 0)',
      256
    );
    const sunSize = Math.min(W, H) * (0.58 + Math.sin(time * 0.9) * 0.025 + rainMoisture * 0.12 + Math.min(0.18, arcCount * 0.004));
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(sunSprite, sx - sunSize * 0.5, sy - sunSize * 0.5, sunSize, sunSize);
    ctx.restore();
  };

  // Render Layer 2: Cached stained-glass mountains & hills
  NijiWorld.drawMountains = function (ctx, weatherLight) {
    if (this.mountainsCanvas) {
      ctx.drawImage(this.mountainsCanvas, 0, 0, this.W, this.H);
    }
    // Subtle twilight/golden hour lighting glaze over mountains
    if (weatherLight.twilightFactor > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = 'rgba(95, 108, 175, ' + (weatherLight.twilightFactor * 0.32).toFixed(3) + ')';
      ctx.fillRect(0, this.H * 0.3, this.W, this.H * 0.7);
      ctx.restore();
    }
  };

  // Render Layer 4: Valley Cottages (with progressively lighting warm windows & peeking villagers!),
  // festive bunting, and glowing lantern poles
  NijiWorld.drawVillage = function (ctx, time, arcCount, weatherLight, layerFilter) {
    const W = this.W;
    const H = this.H;
    const glowSprite = NijiGlass.getGlowSprite(
      'lantern',
      'rgba(255, 245, 185, 0.95)',
      'rgba(255, 185, 65, 0.42)',
      'rgba(255, 140, 20, 0)',
      128
    );

    // Smoothly ramp milestone visual progresses
    const targetLantern = arcCount >= 10 ? 1 : 0;
    this.lanternProgress += (targetLantern - this.lanternProgress) * 0.04;
    const targetFestival = arcCount >= 40 ? 1 : 0;
    this.festivalProgress += (targetFestival - this.festivalProgress) * 0.03;

    // 1. Cottages
    for (let i = 0; i < this.cottages.length; i++) {
      const c = this.cottages[i];
      if (layerFilter && c.layer !== layerFilter) continue;

      const x = c.x;
      const y = c.y;
      const w = c.w;
      const h = c.h;
      const roofPeakY = y - h;
      const eaveY = y - h * 0.56;
      if (c.pulse > 0) c.pulse = Math.max(0, c.pulse - 0.045);
      const pulseLift = c.pulse > 0 ? Math.sin(c.pulse * Math.PI) * 4.5 : 0;

      ctx.save();
      ctx.translate(0, -pulseLift);

      // Chimney (stone stained-glass rectangles)
      if (c.hasChimney) {
        const chW = Math.max(7, w * 0.15);
        const chH = h * 0.34;
        const chX = c.chimneyX - chW * 0.5;
        const chY = eaveY - chH * 0.85;
        NijiGlass.drawGlassPoly(
          ctx,
          [[chX, chY], [chX + chW, chY], [chX + chW, chY + chH], [chX, chY + chH]],
          228, 22, 34,
          { leadWidth: 1.8, seed: i * 7 + 1 }
        );
      }

      // House walls (2 vertical stained-glass wall facets)
      const wallL = 42 + this.lanternProgress * 8 - weatherLight.twilightFactor * 10;
      NijiGlass.drawGlassPoly(
        ctx,
        [[x - w * 0.45, eaveY], [x, eaveY], [x, y], [x - w * 0.45, y]],
        c.wallH, 38, wallL,
        { leadWidth: 2.0, seed: i * 11 + 2 }
      );
      NijiGlass.drawGlassPoly(
        ctx,
        [[x, eaveY], [x + w * 0.45, eaveY], [x + w * 0.45, y], [x, y]],
        c.wallH - 6, 34, wallL - 7,
        { leadWidth: 2.0, seed: i * 11 + 3 }
      );

      // Steep storybook stained-glass tiled roof (3 faceted roof panes!)
      NijiGlass.drawGlassPoly(
        ctx,
        [[x, roofPeakY], [x - w * 0.56, eaveY + 2], [x - w * 0.14, eaveY + 2]],
        c.roofH, 60, 42,
        { leadWidth: 2.1, seed: i * 13 + 4 }
      );
      NijiGlass.drawGlassPoly(
        ctx,
        [[x, roofPeakY], [x - w * 0.14, eaveY + 2], [x + w * 0.18, eaveY + 2]],
        c.roofH + 8, 56, 48,
        { leadWidth: 2.1, seed: i * 13 + 5 }
      );
      NijiGlass.drawGlassPoly(
        ctx,
        [[x, roofPeakY], [x + w * 0.18, eaveY + 2], [x + w * 0.56, eaveY + 2]],
        c.roofH - 8, 62, 35,
        { leadWidth: 2.1, seed: i * 13 + 6 }
      );

      // Timber-framed arched door
      const dw = w * 0.20;
      const dh = h * 0.25;
      NijiGlass.drawGlassPoly(
        ctx,
        [[x - dw * 0.5, y - dh], [x + dw * 0.5, y - dh], [x + dw * 0.5, y], [x - dw * 0.5, y]],
        28, 56, 28 + this.lanternProgress * 14,
        { leadWidth: 1.7, seed: i * 17 }
      );

      // Glowing stained-glass windows + peeking villagers!
      for (let wi = 0; wi < c.windows.length; wi++) {
        const win = c.windows[wi];
        const wx = x + win.rx * w * 0.58;
        const wy = y + win.ry * h;
        const ww = Math.max(8, w * 0.19);
        const wh = Math.max(10, h * 0.18);

        const targetGlow = win.lit ? 1.0 : (arcCount >= 10 ? 0.55 : 0.12);
        win.glow += (targetGlow - win.glow) * 0.06;
        if (win.peeking > 0) win.peeking = Math.max(0, win.peeking - 0.012);

        const flicker = 0.92 + 0.08 * Math.sin(time * 4.2 + i * 2.1 + wi);
        const gVal = win.glow * flicker;

        if (gVal > 0.35) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = gVal * (0.45 + weatherLight.twilightFactor * 0.35);
          const hs = ww * 3.8;
          ctx.drawImage(glowSprite, wx - hs * 0.5, wy - hs * 0.5, hs, hs);
          ctx.restore();
        }

        // Window pane glass
        ctx.fillStyle = NijiMath.hsl(42, 92, NijiMath.lerp(24, 78, gVal));
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.rect(wx - ww * 0.5, wy - wh * 0.5, ww, wh);
        ctx.fill();
        ctx.stroke();

        // Peeking villager head & waving arm inside window when a rainbow appears!
        if (win.peeking > 0.05) {
          const pop = Math.sin(Math.min(1, win.peeking * 2) * Math.PI * 0.5);
          const hr = Math.min(ww, wh) * 0.34;
          ctx.save();
          ctx.translate(wx, wy + wh * 0.18 - pop * wh * 0.18);
          // Tiny villager hood & face
          ctx.fillStyle = NijiMath.hsl(win.peekerHue, 75, 52);
          ctx.beginPath();
          ctx.arc(0, 0, hr * 1.15, Math.PI, 0);
          ctx.lineTo(hr * 1.1, hr * 0.9);
          ctx.lineTo(-hr * 1.1, hr * 0.9);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = NijiGlass.LEAD_DARK;
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.fillStyle = '#ffe2be';
          ctx.beginPath();
          ctx.arc(0, -hr * 0.05, hr * 0.68, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Window cross-mullion lead bars
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(wx, wy - wh * 0.5);
        ctx.lineTo(wx, wy + wh * 0.5);
        ctx.moveTo(wx - ww * 0.5, wy);
        ctx.lineTo(wx + ww * 0.5, wy);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 2. Festive stained-glass bunting garlands (only on valley pass, appear at 10+, expand at 40+)
    if (layerFilter === 'valley' && this.lanternProgress > 0.02) {
      for (let b = 0; b < this.buntingStrings.length; b++) {
        const s = this.buntingStrings[b];
        const vis = s.stage === 40 ? this.festivalProgress : this.lanternProgress;
        if (vis <= 0.02) continue;

        const flags = 9;
        ctx.save();
        ctx.globalAlpha = vis;
        // Catenary string
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x0, s.y0);
        const mx = (s.x0 + s.x1) * 0.5;
        const my = (s.y0 + s.y1) * 0.5 + s.sag * vis;
        ctx.quadraticCurveTo(mx, my, s.x1, s.y1);
        ctx.stroke();

        // Jewel-colored triangular pennant flags swaying gently
        for (let f = 1; f < flags; f++) {
          const t = f / flags;
          const it = 1 - t;
          const fx = it * it * s.x0 + 2 * it * t * mx + t * t * s.x1;
          const fy = it * it * s.y0 + 2 * it * t * my + t * t * s.y1;
          const sway = Math.sin(time * 2.6 + b * 1.4 + f * 0.7) * 3.2;
          const fw = Math.max(7, W * 0.0085);
          const fh = Math.max(10, H * 0.017) * vis;
          const hue = (f * 52 + b * 37) % 360;

          ctx.fillStyle = NijiMath.hsl(hue, 88, 56);
          ctx.strokeStyle = NijiGlass.LEAD_DARK;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(fx - fw * 0.5, fy);
          ctx.lineTo(fx + fw * 0.5, fy);
          ctx.lineTo(fx + sway, fy + fh);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 3. Glowing amber lantern poles along the riverbanks (appear softly early, ignite brightly at 10+!)
    if (layerFilter === 'valley') {
      const litStrength = NijiMath.lerp(0.08, 1.0, this.lanternProgress);
      for (let i = 0; i < this.lanternPoles.length; i++) {
        const lp = this.lanternPoles[i];
        const sway = Math.sin(time * 1.9 + lp.phase) * 2.2;
        const topX = lp.x + sway * 0.4;
        const topY = lp.y - lp.poleH;
        const orbR = Math.max(5.5, W * 0.0068) * (0.75 + this.lanternProgress * 0.35 + this.festivalProgress * 0.12);

        // Wrought-iron dark post
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(lp.x, lp.y);
        ctx.lineTo(topX, topY);
        ctx.stroke();

        // Warm glowing halo when lit (10+ arcs)
        if (litStrength > 0.15) {
          const pulse = 0.90 + 0.10 * Math.sin(time * 3.5 + lp.phase);
          const hs = orbR * (7.2 + this.festivalProgress * 2.4) * pulse;
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = litStrength * (0.68 + weatherLight.twilightFactor * 0.25);
          ctx.drawImage(glowSprite, topX - hs * 0.5, topY - hs * 0.5, hs, hs);
          ctx.restore();
        }

        // Stained-glass lantern globe
        const g = ctx.createRadialGradient(topX, topY - orbR * 0.2, orbR * 0.1, topX, topY, orbR);
        g.addColorStop(0, NijiMath.hsl(48, 100, NijiMath.lerp(42, 95, litStrength)));
        g.addColorStop(0.65, NijiMath.hsl(lp.hue, 95, NijiMath.lerp(28, 66, litStrength)));
        g.addColorStop(1, NijiMath.hsl(lp.hue - 12, 85, NijiMath.lerp(18, 42, litStrength)));
        ctx.fillStyle = g;
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(topX, topY, orbR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  };

  // Render Layer 5: Winding Stained-Glass Mosaic River reflecting sun, lanterns, and all rainbow arcs!
  // Axis 2 (rainMoisture) deepens river saturation & luminous reflection intensity!
  NijiWorld.drawRiver = function (ctx, time, arcs, rainMoisture, weatherLight) {
    const lanternGlow = this.lanternProgress;
    const arcCount = arcs.length;
    const depthSatBoost = rainMoisture * 26;
    const depthLightShift = -rainMoisture * 6;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = NijiGlass.LEAD_DARK;
    ctx.lineWidth = 2.0;

    for (let i = 0; i < this.riverTiles.length; i++) {
      const tile = this.riverTiles[i];
      const wave = Math.sin(time * 2.1 - tile.rowNorm * 9.0 + tile.phase);
      const shimmer = 0.5 + 0.5 * Math.sin(time * 3.1 + tile.seed);

      // Base river color: luminous cerulean/sapphire water deepened by rainMoisture
      let hue = 205 + Math.sin(tile.seed) * 12;
      let sat = 54 + depthSatBoost;
      let light = 34 + (1 - tile.centerDist) * 18 + wave * 4 + depthLightShift;

      // Central golden sunbeam reflection path down the middle of the river
      if (tile.centerDist < 0.36) {
        const sunAmt = (1 - tile.centerDist / 0.36) * (0.75 + shimmer * 0.25);
        hue = NijiMath.lerp(hue, weatherLight.rayH, sunAmt * 0.72);
        sat = NijiMath.lerp(sat, 90, sunAmt * 0.65);
        light = NijiMath.lerp(light, 74 + rainMoisture * 10, sunAmt * 0.68);
      } else if (arcCount > 2) {
        // Reflect the actual stacked rainbow arc hues across the outer river tiles!
        const arcIdx = Math.floor((tile.rowNorm * 1.4 + tile.uMid) * arcCount) % arcCount;
        const refArc = arcs[arcIdx];
        if (refArc) {
          const refAmt = Math.min(0.82, 0.24 + arcCount * 0.015 + rainMoisture * 0.28);
          hue = refArc.baseHue + (tile.uMid - 0.5) * 35;
          sat = Math.min(96, 62 + depthSatBoost + refAmt * 24);
          light = NijiMath.clamp(38 + shimmer * 16 + wave * 5 + refAmt * 14, 24, 78);
        }
      }

      // Warm golden lantern reflection pools near both riverbanks at 10+ arcs!
      if (lanternGlow > 0.05 && tile.centerDist > 0.58) {
        const lAmt = lanternGlow * ((tile.centerDist - 0.58) / 0.42) * (0.55 + 0.45 * shimmer);
        hue = NijiMath.lerp(hue, 40, lAmt * 0.78);
        sat = Math.max(sat, 85);
        light = NijiMath.lerp(light, 64, lAmt * 0.65);
      }

      // Temporary rainbow stain from water splashes / raindrops (traces that dissolve over time!)
      if (tile.stainAlpha > 0.01) {
        hue = NijiMath.lerp(hue, tile.stainHue, tile.stainAlpha * 0.85);
        sat = Math.min(100, sat + tile.stainAlpha * 28);
        light = Math.min(86, light + tile.stainAlpha * 20);
        tile.stainAlpha = Math.max(0, tile.stainAlpha - 0.004);
      }

      // Draw stained-glass mosaic water tile
      const pts = tile.pts;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[1][0], pts[1][1]);
      ctx.lineTo(pts[2][0], pts[2][1]);
      ctx.lineTo(pts[3][0], pts[3][1]);
      ctx.closePath();

      ctx.fillStyle = NijiMath.hsl(hue, sat, light, 0.95);
      ctx.fill();
      ctx.stroke();

      // Animated bright liquid glass highlight bar inside tile
      if (shimmer > 0.62) {
        ctx.fillStyle = 'rgba(255, 252, 232, ' + ((shimmer - 0.62) * 0.65).toFixed(2) + ')';
        const hx = tile.cx;
        const hy = tile.cy + wave * 1.8;
        const hw = Math.abs(pts[1][0] - pts[0][0]) * 0.34;
        ctx.fillRect(hx - hw, hy - 1.2, hw * 2, 2.4);
      }
    }
    ctx.restore();
  };

  // Stain nearby river tiles with a lingering rainbow water trace (from rain/splashes)
  NijiWorld.stainRiverAt = function (x, y, hue, radius) {
    const r2 = radius * radius;
    for (let i = 0; i < this.riverTiles.length; i++) {
      const t = this.riverTiles[i];
      const dx = t.cx - x;
      const dy = t.cy - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < r2) {
        const f = 1 - Math.sqrt(d2) / radius;
        t.stainHue = hue;
        t.stainAlpha = Math.min(1, Math.max(t.stainAlpha, f * 0.9));
      }
    }
  };

  // Render Milestone 28+: Rainbow Staircase & Stained-Glass Cloud House!
  NijiWorld.drawCloudHouseAndStairs = function (ctx, time, arcCount) {
    const target = arcCount >= 28 ? 1 : 0;
    this.cloudHouseProgress += (target - this.cloudHouseProgress) * 0.025;
    if (this.cloudHouseProgress < 0.01) return;

    const p = NijiMath.easeOutCubic(this.cloudHouseProgress);
    const W = this.W;
    const H = this.H;
    const ch = this.cloudHouse;
    const glowSprite = NijiGlass.getGlowSprite(
      'lantern',
      'rgba(255, 245, 185, 0.95)',
      'rgba(255, 185, 65, 0.42)',
      'rgba(255, 140, 20, 0)',
      128
    );

    ctx.save();
    ctx.globalAlpha = p;

    // 1. Rainbow Glass Staircase curving upward to the Cloud House
    const visibleSteps = Math.ceil(this.stairSteps.length * p);
    // Glowing handrail ribbon underneath steps
    if (visibleSteps >= 2) {
      ctx.beginPath();
      for (let i = 0; i < visibleSteps; i++) {
        const st = this.stairSteps[i];
        if (i === 0) ctx.moveTo(st.x, st.y + st.h * 0.6);
        else ctx.lineTo(st.x, st.y + st.h * 0.6);
      }
      ctx.strokeStyle = 'rgba(255, 245, 205, 0.55)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    for (let i = 0; i < visibleSteps; i++) {
      const st = this.stairSteps[i];
      const shimmer = 0.5 + 0.5 * Math.sin(time * 3.0 - i * 0.55);
      const sx = st.x - st.w * 0.5;
      const sy = st.y - st.h * 0.5;

      // Glowing stained-glass step tread
      NijiGlass.drawGlassPoly(
        ctx,
        [[sx, sy], [sx + st.w, sy], [sx + st.w * 0.94, sy + st.h], [sx + st.w * 0.06, sy + st.h]],
        st.hue,
        92,
        56 + shimmer * 14,
        { leadWidth: 2.0, seed: 500 + i }
      );
    }

    // 2. Luminous Cloud Sanctuary Cushion under the Cloud House
    const cx = ch.x;
    const cy = ch.y + (1 - p) * 24;
    const cw = ch.w;
    const chH = ch.h;
    const cloudPuffs = [
      [-0.55, 0.08, 0.42, 0.24],
      [-0.18, 0.14, 0.48, 0.26],
      [0.25, 0.12, 0.46, 0.25],
      [0.62, 0.06, 0.38, 0.22]
    ];
    for (let i = 0; i < cloudPuffs.length; i++) {
      const cp = cloudPuffs[i];
      const px = cx + cp[0] * cw;
      const py = cy + cp[1] * chH;
      const rx = cp[2] * cw;
      const ry = cp[3] * chH;
      const poly = [];
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        poly.push([px + Math.cos(a) * rx, py + Math.sin(a) * ry]);
      }
      NijiGlass.drawGlassPoly(ctx, poly, 255 + i * 12, 58, 72 + (i % 2) * 8, { leadWidth: 2.2, seed: 600 + i });
    }

    // Warm golden halo behind Cloud House
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const hs = cw * 2.2;
    ctx.globalAlpha = p * (0.55 + 0.1 * Math.sin(time * 2.4));
    ctx.drawImage(glowSprite, cx - hs * 0.5, cy - chH * 0.55 - hs * 0.5, hs, hs);
    ctx.restore();

    // 3. Stained-Glass Cloud Cottage itself!
    const baseY = cy;
    const eaveY = baseY - chH * 0.54;
    const peakY = baseY - chH * 1.05;

    // Chimney with tiny heart-colored glass cap
    NijiGlass.drawGlassPoly(
      ctx,
      [[cx + cw * 0.18, peakY + chH * 0.08], [cx + cw * 0.30, peakY + chH * 0.08], [cx + cw * 0.30, eaveY], [cx + cw * 0.18, eaveY]],
      335, 62, 54,
      { leadWidth: 1.9, seed: 610 }
    );

    // Cream & pearlescent stained-glass cottage walls
    NijiGlass.drawGlassPoly(
      ctx,
      [[cx - cw * 0.42, eaveY], [cx, eaveY], [cx, baseY], [cx - cw * 0.42, baseY]],
      45, 72, 74,
      { leadWidth: 2.1, seed: 611 }
    );
    NijiGlass.drawGlassPoly(
      ctx,
      [[cx, eaveY], [cx + cw * 0.42, eaveY], [cx + cw * 0.42, baseY], [cx, baseY]],
      38, 65, 66,
      { leadWidth: 2.1, seed: 612 }
    );

    // Rose-violet jewel tiled roof!
    NijiGlass.drawGlassPoly(
      ctx,
      [[cx, peakY], [cx - cw * 0.55, eaveY + 3], [cx, eaveY + 3]],
      308, 72, 54,
      { leadWidth: 2.2, seed: 613 }
    );
    NijiGlass.drawGlassPoly(
      ctx,
      [[cx, peakY], [cx, eaveY + 3], [cx + cw * 0.55, eaveY + 3]],
      284, 70, 46,
      { leadWidth: 2.2, seed: 614 }
    );

    // Glowing golden heart-arched doorway & warm hearth windows
    const dw = cw * 0.22;
    const dh = chH * 0.30;
    ctx.fillStyle = NijiMath.hsl(44, 98, 78);
    ctx.strokeStyle = NijiGlass.LEAD_DARK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx - cw * 0.14, baseY - dh * 0.65, dw * 0.5, Math.PI, 0);
    ctx.lineTo(cx - cw * 0.14 + dw * 0.5, baseY);
    ctx.lineTo(cx - cw * 0.14 - dw * 0.5, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Round upper stained-glass rose window in the attic + side window
    const rWinR = cw * 0.10;
    ctx.fillStyle = NijiMath.hsl(48, 100, 84);
    ctx.beginPath();
    ctx.arc(cx, eaveY - chH * 0.16, rWinR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Side window with waving cloud-house family silhouettes once arrived!
    const wx = cx + cw * 0.18;
    const wy = baseY - chH * 0.26;
    const ww = cw * 0.20;
    const wh = chH * 0.20;
    ctx.fillStyle = NijiMath.hsl(46, 98, 82);
    ctx.fillRect(wx - ww * 0.5, wy - wh * 0.5, ww, wh);
    ctx.strokeRect(wx - ww * 0.5, wy - wh * 0.5, ww, wh);

    // Little family happily waving on the cloud porch once settled
    if (ch.familyArrived > 0.1) {
      const waveAngle = Math.sin(time * 5.2) * 0.35;
      const fx = cx - cw * 0.50;
      const fy = baseY + 2;
      // Parent + child waving beside the cloud cottage!
      for (let f = 0; f < 2; f++) {
        const s = f === 0 ? 1.0 : 0.72;
        const px = fx - f * cw * 0.15;
        const py = fy - 2 * f;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(s, s);
        // Cloak
        ctx.fillStyle = f === 0 ? NijiMath.hsl(340, 82, 54) : NijiMath.hsl(195, 85, 56);
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(-8, 0);
        ctx.lineTo(8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Head
        ctx.fillStyle = '#ffe5c4';
        ctx.beginPath();
        ctx.arc(0, -21, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Waving arm with tiny glowing lantern
        ctx.save();
        ctx.translate(-5, -13);
        ctx.rotate(waveAngle + f * 0.4);
        ctx.strokeStyle = NijiGlass.LEAD_DARK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-8, -7);
        ctx.stroke();
        ctx.fillStyle = '#fff099';
        ctx.beginPath();
        ctx.arc(-9, -8, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.restore();
      }
    }

    ctx.restore();
    void W;
    void H;
  };

  // Render Layer 8a: Framing Top-Left & Top-Right Stained-Glass Rain Clouds + Hanging Jewel Drops
  NijiWorld.drawRainClouds = function (ctx, time, weatherLight, rainMoisture) {
    this.cloudPulseLeft = Math.max(0, this.cloudPulseLeft - 0.035);
    this.cloudPulseRight = Math.max(0, this.cloudPulseRight - 0.035);

    const drawSide = function (lobes, pulse, isRight) {
      const scalePulse = 1 + Math.sin(pulse * Math.PI) * 0.055;
      const idleBreathe = Math.sin(time * 1.15 + (isRight ? 1.8 : 0)) * 2.5;

      ctx.save();
      const anchorX = isRight ? NijiWorld.W : 0;
      ctx.translate(anchorX, idleBreathe);
      ctx.scale(scalePulse, scalePulse);
      ctx.translate(-anchorX, 0);

      for (let i = 0; i < lobes.length; i++) {
        const l = lobes[i];
        const poly = [];
        const segs = 12;
        for (let k = 0; k < segs; k++) {
          const a = (k / segs) * Math.PI * 2;
          const wobble = 0.93 + Math.sin(k * 2.5 + i * 1.7 + time * 0.7) * 0.06;
          poly.push([l.x + Math.cos(a) * l.rx * wobble, l.y + Math.sin(a) * l.ry * wobble]);
        }
        const litBoost = pulse * 18 + rainMoisture * 8;
        NijiGlass.drawGlassPoly(
          ctx,
          poly,
          weatherLight.cloudH + (l.hue - 220),
          62 + pulse * 18,
          NijiMath.clamp(l.light + litBoost - weatherLight.twilightFactor * 6, 16, 68),
          {
            leadWidth: 3.0,
            seed: i * 23 + (isRight ? 50 : 0),
            lightDx: isRight ? -0.45 : 0.45,
            lightDy: 0.45
          }
        );

        // Internal stained-glass lead rib slicing each cloud lobe into 2 facets (cathedral density!)
        ctx.strokeStyle = 'rgba(13, 12, 20, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(l.x - l.rx * 0.55, l.y - l.ry * 0.25);
        ctx.quadraticCurveTo(l.x, l.y + l.ry * 0.15, l.x + l.rx * 0.55, l.y - l.ry * 0.18);
        ctx.stroke();
      }

      // Subtle inviting iridescent backlit rim along inner cloud edge
      const glow = 0.18 + 0.12 * Math.sin(time * 2.2 + (isRight ? 1.5 : 0)) + pulse * 0.5;
      ctx.globalCompositeOperation = 'screen';
      const gx = isRight ? NijiWorld.W * 0.87 : NijiWorld.W * 0.13;
      const gy = NijiWorld.H * 0.14;
      const rg = ctx.createRadialGradient(gx, gy, 10, gx, gy, NijiWorld.W * 0.16);
      rg.addColorStop(0, 'rgba(170, 230, 255, ' + glow.toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(170, 230, 255, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(gx, gy, NijiWorld.W * 0.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    // Draw hanging jewel teardrop glass beads dangling under the clouds
    for (let i = 0; i < this.hangingDrops.length; i++) {
      const d = this.hangingDrops[i];
      const bob = Math.sin(time * 2.0 + d.phase) * 4.5;
      const yTop = d.baseY - d.len;
      const yTip = d.baseY + bob;
      const s = d.size;

      // Delicate leaded stem
      ctx.strokeStyle = 'rgba(18, 16, 26, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(d.x, yTop);
      ctx.lineTo(d.x, yTip - s * 1.4);
      ctx.stroke();

      // Jewel glass teardrop
      const shimmer = 0.5 + 0.5 * Math.sin(time * 3.4 + d.phase);
      const grad = ctx.createRadialGradient(d.x - s * 0.2, yTip, s * 0.1, d.x, yTip, s * 1.3);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, NijiMath.hsl(198 + shimmer * 18, 86, 74));
      grad.addColorStop(1, NijiMath.hsl(216, 78, 44));
      ctx.fillStyle = grad;
      ctx.strokeStyle = NijiGlass.LEAD_DARK;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(d.x, yTip - s * 1.7);
      ctx.bezierCurveTo(d.x + s * 1.15, yTip - s * 0.1, d.x + s * 0.95, yTip + s * 1.05, d.x, yTip + s * 1.05);
      ctx.bezierCurveTo(d.x - s * 0.95, yTip + s * 1.05, d.x - s * 1.15, yTip - s * 0.1, d.x, yTip - s * 1.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    drawSide(this.leftCloudLobes, this.cloudPulseLeft, false);
    drawSide(this.rightCloudLobes, this.cloudPulseRight, true);
  };

  // Render Layer 8b: Foreground framing corners & outer cathedral stained-glass window frame
  NijiWorld.drawForegroundFrame = function (ctx) {
    if (this.foregroundCanvas) {
      ctx.drawImage(this.foregroundCanvas, 0, 0, this.W, this.H);
    }
    // Crisp dark soldered stained-glass outer border around viewport
    const b = Math.max(5, Math.min(this.W, this.H) * 0.007);
    ctx.strokeStyle = NijiGlass.LEAD_DARK;
    ctx.lineWidth = b * 2;
    ctx.strokeRect(0, 0, this.W, this.H);
  };

  // Light up one more cottage window (when an animal finishes crossing the bridge!)
  NijiWorld.lightNextWindow = function (preferredBank) {
    // Try preferred bank first, then any unlit window
    const candidates = [];
    for (let i = 0; i < this.cottages.length; i++) {
      const c = this.cottages[i];
      for (let w = 0; w < c.windows.length; w++) {
        if (!c.windows[w].lit) {
          candidates.push({ cottage: c, win: c.windows[w], match: c.bank === preferredBank });
        }
      }
    }
    if (candidates.length === 0) {
      // All windows lit! Make a cottage pulse joyfully and a villager peek out!
      const c = this.cottages[Math.floor(Math.random() * this.cottages.length)];
      c.pulse = 1.0;
      if (c.windows[0]) c.windows[0].peeking = 1.6;
      return c;
    }
    const matching = candidates.filter(function (x) { return x.match; });
    const pick = matching.length > 0 ? matching[Math.floor(Math.random() * matching.length)] : candidates[0];
    pick.win.lit = true;
    pick.win.peeking = 1.8;
    pick.cottage.pulse = 1.0;
    this.litWindowCount++;
    return pick.cottage;
  };

  // Trigger villagers peeking out of windows whenever a new rainbow arc appears!
  NijiWorld.triggerWindowPeekers = function (count) {
    const n = count || 3;
    for (let k = 0; k < n; k++) {
      const c = this.cottages[Math.floor(Math.random() * this.cottages.length)];
      const w = c.windows[Math.floor(Math.random() * c.windows.length)];
      if (w) {
        w.peeking = 1.7 + Math.random() * 0.7;
        c.pulse = 0.65;
      }
    }
  };

  // Hit-test helpers
  NijiWorld.hitTestCloud = function (x, y) {
    const W = this.W;
    const H = this.H;
    if (x < W * 0.27 && y < H * 0.37) return 'left';
    if (x > W * 0.73 && y < H * 0.37) return 'right';
    return null;
  };

  NijiWorld.hitTestCottage = function (x, y) {
    for (let i = 0; i < this.cottages.length; i++) {
      const c = this.cottages[i];
      if (x >= c.x - c.w * 0.55 && x <= c.x + c.w * 0.55 && y >= c.y - c.h * 1.05 && y <= c.y + 8) {
        return c;
      }
    }
    return null;
  };

  NijiWorld.isInRiver = function (x, y) {
    if (y < this.H * 0.75) return false;
    const t = NijiMath.clamp((y - this.H * 0.745) / (this.H * 0.27), 0, 1);
    const center = this.W * (0.515 + Math.sin(t * Math.PI * 1.7 - 0.3) * 0.048);
    const hw = this.W * NijiMath.lerp(0.045, 0.30, Math.pow(t, 1.15));
    return Math.abs(x - center) <= hw;
  };

  global.NijiWorld = NijiWorld;
})(window);
