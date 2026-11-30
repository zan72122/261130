(function () {
  'use strict';
  const AWA = (window.AWA = window.AWA || {});

  const TUB_COLS = 48;
  const FLOOR_COLS = 56;

  // 6 gentle ceramic-tinted bubble palettes so every new puff feels subtly fresh & magical
  const FOAM_TINTS = [
    { hi: '#fffdf7', mid: '#f6ebd8', shade: '#b5cdd9', rim: '#302018' }, // Classic warm cream
    { hi: '#ffffff', mid: '#f3f1e8', shade: '#9ebccf', rim: '#291c15' }, // Crisp pearl ivory
    { hi: '#fffaf0', mid: '#f5e1c8', shade: '#c4b8c9', rim: '#322018' }, // Warm lantern peach-cream
    { hi: '#f7fdff', mid: '#e5f2f4', shade: '#8ab3c7', rim: '#251b16' }, // Cool sento sky-foam
    { hi: '#fffef5', mid: '#f2edd7', shade: '#a7c6c2', rim: '#2b1e16' }, // Soft mint-ceramic pearl
    { hi: '#fffbf0', mid: '#fae6c6', shade: '#cfa992', rim: '#342016' }, // Sunset apricot-cream
  ];

  class FoamSystem {
    constructor() {
      this.tubCols = new Float32Array(TUB_COLS);
      this.tubGrain = new Float32Array(TUB_COLS);
      this.floorCols = new Float32Array(FLOOR_COLS);

      // Persistent sculpted foam lumps (seated on tub terrain, rim cascade, and floor)
      this.tubLumps = [];
      this.rimLumps = [];
      this.floorLumps = [];

      // Floating iridescent soap bubbles, popping sparkles, shower droplets, wet water traces
      this.floatingBubbles = [];
      this.popSparks = [];
      this.waterDroplets = [];
      this.waterTraces = []; // Dripping streaks on tub staves & glossy wet puddles on floor

      // Iconic Hokusai-style curling mosaic wave on the left (Milestone 50!)
      this.waveGrowth = 0;
      this.waveTarget = 0;
      this.waveSurge = 0; // Active cross-room surge progress (0..1)
      this.waveSurgeActive = false;

      // Overflow unlocked flag (Milestone 20)
      this.overflowEnabled = false;
      this.climaxGlow = 0;

      // Shower pointer state
      this.shower = {
        active: false,
        x: 800,
        y: 420,
        vx: 0,
        vy: 0,
        headX: 800,
        headY: 280,
      };

      // Pre-render high-craft mosaic-textured foam sprites for 60fps
      this.domeSprites = FOAM_TINTS.map((t, i) => this._createDomeSprite(t, 1300 + i * 97));
      this.fineSprites = FOAM_TINTS.map((t, i) => this._createFineClusterSprite(t, 2400 + i * 83));
      this.waveTesserae = this._buildWaveGeometry();

      // Seed 3 cute realistic starter foam tufts floating peacefully around Capybara
      this._seedStarterFoam();
    }

    // Pre-render a sculptural mosaic-shaded foam dome (matches concept-awa-v2.webp foam domes!)
    _createDomeSprite(tint, seed) {
      const size = 128;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const rng = AWA.createRNG(seed);
      const r = 54;
      const cx = size * 0.5;
      const cy = size * 0.5;

      // Main spherical gradient (warm top-left highlight -> creamy mid -> cool slate-blue lower shadow)
      const grad = ctx.createRadialGradient(cx - 18, cy - 20, 6, cx + 6, cy + 12, r * 1.15);
      grad.addColorStop(0, tint.hi);
      grad.addColorStop(0.52, tint.mid);
      grad.addColorStop(0.84, tint.shade);
      grad.addColorStop(1, '#6f95ab');

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle ceramic mosaic tile micro-facets curved across the bubble dome!
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = 'rgba(72, 92, 108, 0.16)';
      ctx.lineWidth = 1.1;
      for (let ring = 14; ring <= 44; ring += 15) {
        ctx.beginPath();
        ctx.arc(cx - 8, cy - 8, ring, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let a = 0; a < 10; a++) {
        const ang = (a / 10) * Math.PI * 2 + rng() * 0.2;
        ctx.beginPath();
        ctx.moveTo(cx - 8 + Math.cos(ang) * 14, cy - 8 + Math.sin(ang) * 14);
        ctx.lineTo(cx - 8 + Math.cos(ang) * 58, cy - 8 + Math.sin(ang) * 58);
        ctx.stroke();
      }

      // Little tactile micro-bubbles clustered on lower-right rim (woodblock/mosaic foam detail)
      for (let i = 0; i < 8; i++) {
        const a = 0.2 + rng() * 2.6;
        const d = r * (0.55 + rng() * 0.34);
        const bx = cx + Math.cos(a) * d;
        const by = cy + Math.sin(a) * d;
        const br = 4 + rng() * 6;
        ctx.fillStyle = 'rgba(255, 253, 246, 0.55)';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(42, 30, 24, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Glossy specular highlights on upper-left
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx - 18, cy - 22, 13, 7, -0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - 30, cy - 10, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Crisp dark umber ink contour outline (signature style of concept-awa-v2.webp!)
      ctx.strokeStyle = tint.rim;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      return c;
    }

    // Pre-render a densely whipped fine-grain micro-bubble puff (Axis 2: fast scrubbing!)
    _createFineClusterSprite(tint, seed) {
      const size = 128;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const rng = AWA.createRNG(seed);
      const cx = size * 0.5;
      const cy = size * 0.5;

      // Arrange 15 tightly packed overlapping micro-bubbles into a fluffy cauliflower cloud
      const puffs = [];
      for (let i = 0; i < 15; i++) {
        const ang = (i / 15) * Math.PI * 2 + (rng() - 0.5) * 0.35;
        const ring = i < 5 ? 10 + rng() * 10 : 22 + rng() * 18;
        puffs.push({
          x: cx + Math.cos(ang) * ring,
          y: cy + Math.sin(ang) * ring * 0.86,
          r: 12 + rng() * 10,
        });
      }
      // Sort top-to-bottom so lower puffs overlap naturally
      puffs.sort((a, b) => a.y - b.y);

      for (const p of puffs) {
        const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, 1, p.x, p.y, p.r * 1.15);
        g.addColorStop(0, tint.hi);
        g.addColorStop(0.6, tint.mid);
        g.addColorStop(1, tint.shade);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = tint.rim;
        ctx.lineWidth = 1.9;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(p.x - p.r * 0.32, p.y - p.r * 0.34, p.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      return c;
    }

    // Precompute the curved mosaic tiles for the iconic left-side Hokusai Curling Wave!
    _buildWaveGeometry() {
      const rng = AWA.createRNG(5050);
      const P = AWA.PAL;
      const tiles = [];
      // Arching wave curl sweeping up on the left (x: 45..450, y: 315..780)
      const rings = 7;
      const segs = 22;
      for (let r = 0; r < rings; r++) {
        const t0 = r / rings;
        const t1 = (r + 1) / rings;
        for (let s = 0; s < segs; s++) {
          const u0 = s / segs;
          const u1 = (s + 1) / segs;
          // Angle sweeps from bottom-left (1.15*PI) up over crest (1.92*PI) curling inward!
          const a0 = Math.PI * 0.78 + u0 * Math.PI * 1.38;
          const a1 = Math.PI * 0.78 + u1 * Math.PI * 1.38;

          const baseRad0 = 105 + t0 * 118 * (1 - u0 * 0.25);
          const baseRad1 = 105 + t1 * 118 * (1 - u0 * 0.25);
          const baseRad0b = 105 + t0 * 118 * (1 - u1 * 0.25);
          const baseRad1b = 105 + t1 * 118 * (1 - u1 * 0.25);

          const col = r < 2
            ? (s % 2 === 0 ? P.waveDeep : '#143c54')
            : r < 4
              ? (s % 3 === 0 ? P.waveMid : P.tealDark)
              : (s % 2 === 0 ? P.waveLight : P.tealPale);

          tiles.push({
            a0, a1,
            r0: baseRad0, r1: baseRad1,
            r0b: baseRad0b, r1b: baseRad1b,
            color: AWA.shadeHex(col, (rng() - 0.5) * 18),
            isCrest: r >= rings - 2,
          });
        }
      }
      return tiles;
    }

    _seedStarterFoam() {
      // Realistic starting bath: 3 cozy floating tufts around the center tub
      const starters = [
        { col: 14, h: 24, r: 28, grain: 0.25, tint: 0 },
        { col: 23, h: 28, r: 32, grain: 0.2, tint: 1 },
        { col: 32, h: 22, r: 26, grain: 0.3, tint: 3 },
      ];
      for (const s of starters) {
        this.tubCols[s.col] = s.h;
        this.tubCols[s.col - 1] = s.h * 0.65;
        this.tubCols[s.col + 1] = s.h * 0.65;
        this._addTubLump(this._colToTubX(s.col), AWA.TUB.waterY - s.h * 0.4, s.r, s.grain, s.tint, false);
      }
    }

    _colToTubX(colIdx) {
      const T = AWA.TUB;
      const pad = 26;
      return AWA.lerp(T.leftX + pad, T.rightX - pad, colIdx / (TUB_COLS - 1));
    }

    _tubXToCol(x) {
      const T = AWA.TUB;
      const pad = 26;
      const u = AWA.clamp((x - (T.leftX + pad)) / (T.rightX - T.leftX - pad * 2), 0, 1);
      return Math.round(u * (TUB_COLS - 1));
    }

    _colToFloorX(colIdx) {
      return AWA.lerp(56, AWA.VW - 56, colIdx / (FLOOR_COLS - 1));
    }

    _floorXToCol(x) {
      const u = AWA.clamp((x - 56) / (AWA.VW - 112), 0, 1);
      return Math.round(u * (FLOOR_COLS - 1));
    }

    // Query foam surface Y inside tub at a given X (used by characters to sit & slide on foam!)
    getTubFoamTopY(x) {
      const c = this._tubXToCol(x);
      const h = this.tubCols[c] || 0;
      const T = AWA.TUB;
      const nx = AWA.clamp((x - T.cx) / T.rx, -1, 1);
      const curveY = T.waterY + Math.sqrt(Math.max(0, 1 - nx * nx)) * 24;
      return curveY - h;
    }

    // Query steepest slope in tub foam geography (so Penguin can slide down the player's sculpted hill!)
    getSteepestSlope() {
      let bestSlope = 0;
      let bestX = AWA.TUB.cx - 120;
      let bestDir = 1;
      for (let i = 3; i < TUB_COLS - 4; i++) {
        const diff = this.tubCols[i] - this.tubCols[i + 3];
        if (Math.abs(diff) > bestSlope) {
          bestSlope = Math.abs(diff);
          bestX = this._colToTubX(i);
          bestDir = diff > 0 ? 1 : -1;
        }
      }
      return { x: bestX, dir: bestDir, magnitude: bestSlope };
    }

    getAverageTubHeight() {
      let sum = 0;
      for (let i = 0; i < TUB_COLS; i++) sum += this.tubCols[i];
      return sum / TUB_COLS;
    }

    // Local tub foam height under a character (blends average & peak so Capybara rides up smoothly on foam hills)
    getFoamHeightNear(x, halfWidth) {
      const hw = halfWidth || 72;
      const c0 = this._tubXToCol(x - hw);
      const c1 = this._tubXToCol(x + hw);
      let sum = 0;
      let maxH = 0;
      let count = 0;
      for (let i = c0; i <= c1; i++) {
        const h = this.tubCols[i] || 0;
        sum += h;
        if (h > maxH) maxH = h;
        count++;
      }
      const avgH = count > 0 ? sum / count : 0;
      return avgH * 0.65 + maxH * 0.35;
    }

    // Minimum Y center for a front tub foam lump so its top edge never overlaps above Capybara's chin
    _getFrontLumpMinYForCapy(l, capy) {
      if (!capy) return -Infinity;
      const drawR = l.r * (l.grain > 0.55 ? 1.24 : 1.15) * Math.max(l.scale, 1) * 1.06;
      const headCx = capy.x - 8;
      const headHalfW = 104;
      const dx = Math.abs(l.x - headCx);
      const reach = headHalfW + drawR;
      if (dx >= reach) return -Infinity;
      let neededOffset;
      if (dx <= headHalfW) {
        neededOffset = drawR;
      } else {
        const out = dx - headHalfW;
        neededOffset = Math.sqrt(Math.max(0, drawR * drawR - out * out));
      }
      return capy.y + 38 + neededOffset;
    }

    // Minimum Y center for tub foam lumps near the faucet so foam parts cleanly beneath the spout
    _getLumpMinYForFaucet(l) {
      const F = AWA.FAUCET;
      const drawR = l.r * (l.grain > 0.55 ? 1.24 : 1.15) * Math.max(l.scale, 1);
      const faucetCx = F.x + 6;
      const faucetHalfW = 48;
      const dx = Math.abs(l.x - faucetCx);
      const reach = faucetHalfW + drawR * 0.85;
      if (dx >= reach) return -Infinity;
      let neededOffset;
      if (dx <= faucetHalfW) {
        neededOffset = drawR * 0.85;
      } else {
        const out = dx - faucetHalfW;
        const rEff = drawR * 0.85;
        neededOffset = Math.sqrt(Math.max(0, rEff * rEff - out * out));
      }
      return F.y + 44 + neededOffset;
    }

    // Add persistent sculpted foam where the user drags/scrubs/taps!
    addFoamAt(x, y, amount, grain, opts) {
      const T = AWA.TUB;
      const isFaucet = opts && opts.isFaucet;
      const tintIdx = (opts && opts.tint !== undefined)
        ? opts.tint
        : Math.floor(Math.random() * FOAM_TINTS.length);

      // Map x into the tub if near or above tub, or onto the floor if lower & overflow active
      const inFloorZone = (y > 670 || x < T.leftX - 35 || x > T.rightX + 35);

      if (!inFloorZone || !this.overflowEnabled) {
        // Clamp generously into tub X so showering anywhere builds rewarding tub mountains!
        const tx = AWA.clamp(x, T.leftX + 32, T.rightX - 32);
        const col = this._tubXToCol(tx);
        const spread = grain > 0.55 ? 4 : 6;

        for (let d = -spread; d <= spread; d++) {
          const ci = col + d;
          if (ci < 0 || ci >= TUB_COLS) continue;
          const falloff = Math.cos((d / (spread + 1)) * Math.PI * 0.5);
          const gain = amount * falloff * (grain > 0.55 ? 1.15 : 0.95);
          this.tubCols[ci] = Math.min(205, this.tubCols[ci] + gain);
          this.tubGrain[ci] = AWA.lerp(this.tubGrain[ci], grain, 0.35);
        }

        const topY = this.getTubFoamTopY(tx);
        const baseR = isFaucet
          ? 44 + Math.random() * 14
          : grain > 0.55
            ? 20 + Math.random() * 14
            : 28 + Math.random() * 20;

        this._addTubLump(
          tx + (Math.random() - 0.5) * 34,
          topY + (Math.random() - 0.5) * 18,
          baseR,
          grain,
          tintIdx,
          isFaucet
        );

        // If fine scrub, spawn an extra companion puff so scrubbing visibly balloons dense foam!
        if (grain > 0.6) {
          this._addTubLump(
            tx + (Math.random() - 0.5) * 48,
            topY - 6 + (Math.random() - 0.5) * 20,
            18 + Math.random() * 14,
            grain,
            (tintIdx + 1) % FOAM_TINTS.length,
            false
          );
        }

        // If overflow enabled and column is high, cascade foam over the rim onto the floor!
        if (this.overflowEnabled && this.tubCols[col] > 74) {
          this._spillOverRim(tx, grain, tintIdx);
        }
      } else {
        // Direct floor foaming once overflow is unlocked!
        this._addFloorFoam(x, amount * 0.9, grain, tintIdx);
      }

      // Occasionally launch a buoyant floating iridescent soap bubble upward
      if (isFaucet || Math.random() < (grain < 0.4 ? 0.38 : 0.18)) {
        this.spawnFloatingBubble(
          x + (Math.random() - 0.5) * 40,
          Math.min(y, this.getTubFoamTopY(AWA.clamp(x, T.leftX + 30, T.rightX - 30)) - 12),
          isFaucet ? 20 + Math.random() * 12 : 9 + Math.random() * 12
        );
      }
    }

    _addTubLump(x, y, r, grain, tint, isHero) {
      const T = AWA.TUB;
      const cx = AWA.clamp(x, T.leftX + 20, T.rightX - 20);
      const col = this._tubXToCol(cx);
      // Keep lumps nicely layered inside the tub depth
      const depth = Math.random(); // 0 = back behind Capybara, 1 = front near rim
      const lump = {
        x: cx,
        y: y,
        col: col,
        offsetY: (Math.random() - 0.3) * 30,
        r: r,
        targetR: r,
        scale: 0.15,
        grain: grain,
        tint: tint,
        depth: depth,
        phase: Math.random() * Math.PI * 2,
        wobble: isHero ? 1.0 : 0.55,
        isHero: !!isHero,
      };
      if (depth >= 0.48 && this._capyRef) {
        lump.y = Math.max(lump.y, this._getFrontLumpMinYForCapy(lump, this._capyRef));
      }
      lump.y = Math.max(lump.y, this._getLumpMinYForFaucet(lump));
      this.tubLumps.push(lump);

      // Cap total persistent lumps cleanly for locked 60fps on iPad (keep oldest small ones merged)
      if (this.tubLumps.length > 210) {
        const idx = this.tubLumps.findIndex((l) => !l.isHero);
        if (idx >= 0) this.tubLumps.splice(idx, 1);
      }
    }

    _spillOverRim(tubX, grain, tint) {
      const T = AWA.TUB;
      const nx = AWA.clamp((tubX - T.cx) / T.rx, -0.94, 0.94);
      const rimY = T.rimY + Math.sqrt(Math.max(0.05, 1 - nx * nx)) * T.ry;

      // Drape a thick frothy foam cascade down the front wooden rim
      const drapeLen = 35 + Math.random() * 95;
      const rimLump = {
        x: tubX + (Math.random() - 0.5) * 28,
        y: rimY - 4,
        targetY: rimY + drapeLen,
        r: 18 + Math.random() * 18,
        scale: 0.2,
        grain: grain,
        tint: tint,
        phase: Math.random() * Math.PI * 2,
      };
      this.rimLumps.push(rimLump);
      if (this.rimLumps.length > 72) this.rimLumps.shift();

      // Leave a wet glistening drip trail sliding down the wooden tub stave!
      this.spawnWaterTrace(rimLump.x, rimY + 14, true);

      // Pool onto the floor below
      const floorX = AWA.clamp(tubX + (Math.random() - 0.5) * 140, 88, AWA.VW - 88);
      this._addFloorFoam(floorX, 14, grain, tint);
    }

    _addFloorFoam(x, amount, grain, tint) {
      const fx = AWA.clamp(x, 76, AWA.VW - 76);
      const col = this._floorXToCol(fx);
      for (let d = -3; d <= 3; d++) {
        const ci = col + d;
        if (ci < 0 || ci >= FLOOR_COLS) continue;
        const fall = Math.cos((d / 4) * Math.PI * 0.5);
        this.floorCols[ci] = Math.min(115, this.floorCols[ci] + amount * fall);
      }

      // Floor Y sits naturally along the tiled foreground curve (higher on left/right edges, lower center-front)
      const edgeLift = Math.abs((fx - AWA.VW * 0.5) / (AWA.VW * 0.5));
      const baseFloorY = 826 - edgeLift * 44 - Math.random() * 44;

      const lump = {
        x: fx + (Math.random() - 0.5) * 32,
        y: baseFloorY - this.floorCols[col] * 0.45,
        col: col,
        baseFloorY: baseFloorY,
        r: 20 + Math.random() * 20,
        scale: 0.2,
        grain: grain,
        tint: tint,
        phase: Math.random() * Math.PI * 2,
      };
      this.floorLumps.push(lump);
      if (this.floorLumps.length > 125) this.floorLumps.shift();

      // Floor wet puddle sheen around new overflow foam
      if (Math.random() < 0.45) {
        this.spawnWaterTrace(fx, baseFloorY + 12, false);
      }
    }

    // Trigger Milestone 20 dramatic initial overflow spill!
    enableOverflow() {
      if (this.overflowEnabled) return;
      this.overflowEnabled = true;
      const T = AWA.TUB;
      // Seed lush initial rim cascades & floor mounds across left, center-front, and right
      const spillSpots = [T.cx - 320, T.cx - 190, T.cx - 40, T.cx + 120, T.cx + 260];
      spillSpots.forEach((sx, i) => {
        this._spillOverRim(sx, 0.35 + (i % 2) * 0.35, i % FOAM_TINTS.length);
        this._addFloorFoam(sx - 40 + i * 25, 24, 0.3, (i + 1) % FOAM_TINTS.length);
      });
    }

    // Trigger Milestone 50 Iconic Great Curling Wave & cross-room surf surge!
    triggerGreatWave() {
      this.waveTarget = 1.0;
      this.waveSurgeActive = true;
      this.waveSurge = 0.0;
      // Enrich left floor foam base so the curling wave feels organically anchored
      for (let i = 0; i < 6; i++) {
        this._addFloorFoam(110 + i * 52, 26, 0.4, i % FOAM_TINTS.length);
      }
    }

    // Trigger Milestone 65 lush climax foam crown framing the whole bath!
    triggerClimaxCrown() {
      this.enableOverflow();
      this.waveTarget = 1.0;
      const T = AWA.TUB;
      // Sculpt a rich celebratory ring of big pearl-cream domes framing the tub & floor
      for (let i = 0; i < 10; i++) {
        const u = i / 9;
        const tx = AWA.lerp(T.leftX + 55, T.rightX - 55, u);
        // Slightly lower directly in front of Capybara's face so the whole cast shines clearly
        const isCenter = Math.abs(tx - 924) < 90;
        this.addFoamAt(tx, T.waterY - 25, isCenter ? 14 : 26, i % 2 === 0 ? 0.2 : 0.72, {
          tint: i % FOAM_TINTS.length,
        });
      }
      for (let i = 0; i < 8; i++) {
        this._addFloorFoam(140 + i * 185, 28, i % 2 === 0 ? 0.25 : 0.7, i % FOAM_TINTS.length);
      }
    }

    spawnFloatingBubble(x, y, r) {
      if (this.floatingBubbles.length > 42) this.floatingBubbles.shift();
      this.floatingBubbles.push({
        x,
        y,
        r: r || 12 + Math.random() * 10,
        vx: (Math.random() - 0.5) * 26,
        vy: -26 - Math.random() * 34,
        phase: Math.random() * Math.PI * 2,
        life: 6 + Math.random() * 6,
        hue: Math.floor(Math.random() * 360),
      });
    }

    popFloatingBubble(idx) {
      const b = this.floatingBubbles[idx];
      if (!b) return;
      this.spawnPopSpark(b.x, b.y, b.r);
      this.floatingBubbles.splice(idx, 1);
      if (AWA.audio) AWA.audio.playSoftPop(0.06);
    }

    spawnPopSpark(x, y, r) {
      this.popSparks.push({
        x,
        y,
        r: r || 14,
        t: 0,
        dur: 0.38,
      });
    }

    spawnShowerDroplets(x, y, vx, vy, count) {
      for (let i = 0; i < count; i++) {
        if (this.waterDroplets.length > 85) this.waterDroplets.shift();
        this.waterDroplets.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y - 55 + (Math.random() - 0.5) * 16,
          vx: vx * 0.14 + (Math.random() - 0.5) * 65,
          vy: 165 + Math.random() * 150 + vy * 0.1,
          r: 2.2 + Math.random() * 2.8,
          life: 0.35 + Math.random() * 0.25,
        });
      }
    }

    // Wet water streaks sliding down tub staves & wet glossy puddles on mosaic floor (melt traces!)
    spawnWaterTrace(x, y, isDrip) {
      if (this.waterTraces.length > 52) this.waterTraces.shift();
      this.waterTraces.push({
        x,
        y,
        isDrip: !!isDrip,
        len: isDrip ? 8 : 26 + Math.random() * 36,
        maxLen: isDrip ? 52 + Math.random() * 88 : 42 + Math.random() * 48,
        alpha: 0.55,
        age: 0,
        maxAge: isDrip ? 9 + Math.random() * 7 : 12 + Math.random() * 9,
      });
    }

    update(dt, time, totalCount, capy) {
      if (capy) this._capyRef = capy;
      // Smoothly update shower head position
      if (this.shower.active) {
        this.shower.headX += (this.shower.x - 42 - this.shower.headX) * Math.min(1, dt * 14);
        this.shower.headY += (Math.min(this.shower.y - 95, 520) - this.shower.headY) * Math.min(1, dt * 14);
      }

      // 1. Slow organic viscous relaxation of foam terrain (never flattens away, preserves geography!)
      // Plus tiny melt trace generation so world visibly changes & leaves traces even during 30s idle!
      const nextCols = new Float32Array(TUB_COLS);
      for (let i = 0; i < TUB_COLS; i++) {
        const cur = this.tubCols[i];
        const left = i > 0 ? this.tubCols[i - 1] : cur;
        const right = i < TUB_COLS - 1 ? this.tubCols[i + 1] : cur;
        // Very gentle viscous settling (preserves tall left peaks vs right valleys!)
        let v = cur + ((left + right) * 0.5 - cur) * Math.min(0.06, dt * 0.12);
        // Subtle outer melt only above a generous persistent floor so accumulated foam stays permanent!
        const minPersistent = Math.min(140, 18 + totalCount * 1.45);
        if (v > minPersistent) {
          v -= (v - minPersistent) * dt * 0.015;
        }
        nextCols[i] = v;
      }
      this.tubCols = nextCols;

      // 2. Living idle micro-pops & melt water traces (always alive!)
      if (Math.random() < dt * (1.2 + Math.min(2.5, totalCount * 0.04))) {
        if (this.tubLumps.length > 0) {
          const l = this.tubLumps[Math.floor(Math.random() * this.tubLumps.length)];
          this.spawnPopSpark(l.x + (Math.random() - 0.5) * l.r, l.y - l.r * 0.5, 8 + Math.random() * 8);
          if (Math.random() < 0.35 && AWA.audio) AWA.audio.playSoftPop(0.022);
          if (this.overflowEnabled && Math.random() < 0.45) {
            this.spawnWaterTrace(l.x, AWA.TUB.rimY + 42, true);
          }
        }
      }
      // Ambient buoyant soap bubbles rising gently from warm bath during idle
      const ambientRate = 0.32 + Math.min(1.8, totalCount * 0.025) + this.climaxGlow * 1.2;
      if (Math.random() < dt * ambientRate) {
        const rx = AWA.TUB.leftX + 80 + Math.random() * (AWA.TUB.rightX - AWA.TUB.leftX - 160);
        this.spawnFloatingBubble(rx, this.getTubFoamTopY(rx) - 10, 8 + Math.random() * 14);
      }

      // 3. Animate tub lumps (spring pop-in + follow heightfield + gentle breathing)
      const activeCapy = capy || this._capyRef;
      for (const l of this.tubLumps) {
        l.scale += (1 - l.scale) * Math.min(1, dt * 8.5);
        l.wobble = Math.max(0, l.wobble - dt * 1.6);
        const surfY = this.getTubFoamTopY(l.x);
        let desiredY = surfY + l.offsetY + l.depth * 32;
        if (l.depth >= 0.48 && activeCapy) {
          desiredY = Math.max(desiredY, this._getFrontLumpMinYForCapy(l, activeCapy));
        }
        desiredY = Math.max(desiredY, this._getLumpMinYForFaucet(l));
        l.y += (desiredY - l.y) * Math.min(1, dt * 3.5);
      }

      // 4. Animate rim cascade drapes slowly oozing down the wooden staves
      for (const rl of this.rimLumps) {
        rl.scale += (1 - rl.scale) * Math.min(1, dt * 6.5);
        rl.y += (rl.targetY - rl.y) * Math.min(1, dt * 0.55);
      }

      // 5. Animate floor overflow mounds
      for (const fl of this.floorLumps) {
        fl.scale += (1 - fl.scale) * Math.min(1, dt * 6.5);
        const desiredY = fl.baseFloorY - (this.floorCols[fl.col] || 0) * 0.42;
        fl.y += (desiredY - fl.y) * Math.min(1, dt * 2.2);
      }

      // 6. Iconic left curling wave & cross-room surf surge
      this.waveGrowth += (this.waveTarget - this.waveGrowth) * Math.min(1, dt * 1.8);
      if (this.waveSurgeActive) {
        this.waveSurge += dt * 0.36;
        // Leave sparkling foam trail as the wave sweeps across the room
        if (Math.random() < dt * 24) {
          const sx = AWA.lerp(180, 1420, this.waveSurge);
          this.spawnFloatingBubble(sx, 500 + Math.random() * 140, 10 + Math.random() * 14);
        }
        if (this.waveSurge >= 1.0) {
          this.waveSurgeActive = false;
          this.waveSurge = 0;
        }
      }

      // 7. Floating soap bubbles
      for (let i = this.floatingBubbles.length - 1; i >= 0; i--) {
        const b = this.floatingBubbles[i];
        b.life -= dt;
        b.x += (b.vx + Math.sin(time * 2.1 + b.phase) * 22) * dt;
        b.y += b.vy * dt;
        if (b.life <= 0 || b.y < 36) {
          this.spawnPopSpark(b.x, b.y, b.r * 0.85);
          this.floatingBubbles.splice(i, 1);
        }
      }

      // 8. Pop sparkles
      for (let i = this.popSparks.length - 1; i >= 0; i--) {
        const p = this.popSparks[i];
        p.t += dt;
        if (p.t >= p.dur) this.popSparks.splice(i, 1);
      }

      // 9. Shower water droplets
      for (let i = this.waterDroplets.length - 1; i >= 0; i--) {
        const d = this.waterDroplets[i];
        d.life -= dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 420 * dt;
        if (d.life <= 0 || d.y > 850) this.waterDroplets.splice(i, 1);
      }

      // 10. Wet water streaks & floor puddles (grow slowly, shimmer, then gradually evaporate)
      for (let i = this.waterTraces.length - 1; i >= 0; i--) {
        const tr = this.waterTraces[i];
        tr.age += dt;
        if (tr.isDrip) {
          tr.len = Math.min(tr.maxLen, tr.len + dt * 22);
        } else {
          tr.len = Math.min(tr.maxLen, tr.len + dt * 6);
        }
        if (tr.age > tr.maxAge) {
          this.waterTraces.splice(i, 1);
        }
      }
    }

    _drawLump(ctx, l, time, overrideY) {
      const breathe = 1 + Math.sin(time * 1.9 + l.phase) * 0.032 + Math.sin(time * 11 + l.phase) * l.wobble * 0.08;
      const sx = l.scale * breathe;
      const sy = l.scale * (2 - breathe);
      const drawR = l.r * (l.grain > 0.55 ? 1.24 : 1.15);
      const sprite = l.grain > 0.55 ? this.fineSprites[l.tint] : this.domeSprites[l.tint];
      const y = overrideY !== undefined ? overrideY : l.y;

      ctx.save();
      ctx.translate(l.x, y);
      ctx.scale(sx, sy);
      ctx.drawImage(sprite, -drawR, -drawR, drawR * 2, drawR * 2);
      ctx.restore();
    }

    // Layer 1: Back foam inside the tub (behind Capybara & Turtle)
    drawTubBackFoam(ctx, time) {
      // Base persistent creamy foam bed following tubCols heightfield so geography is ALWAYS unmistakably readable!
      this._drawTubTerrainBed(ctx, time, true, null);

      for (const l of this.tubLumps) {
        if (l.depth < 0.48) {
          const drawY = Math.max(l.y, this._getLumpMinYForFaucet(l));
          this._drawLump(ctx, l, time, drawY);
        }
      }
    }

    // Layer 2: Front foam inside the tub (in front of Capybara's chin, tucked inside the front wooden rim!)
    drawTubFrontFoam(ctx, time, capy) {
      const activeCapy = capy || this._capyRef;
      this._drawTubTerrainBed(ctx, time, false, activeCapy);

      for (const l of this.tubLumps) {
        if (l.depth >= 0.48) {
          let drawY = Math.max(l.y, this._getLumpMinYForFaucet(l));
          if (activeCapy) {
            drawY = Math.max(drawY, this._getFrontLumpMinYForCapy(l, activeCapy));
          }
          this._drawLump(ctx, l, time, drawY);
        }
      }
    }

    // Draws the smooth sculptural scalloped foam mountain silhouette directly from tubCols[] (Axis 1 geography!)
    _drawTubTerrainBed(ctx, time, isBack, capy) {
      const T = AWA.TUB;
      const avg = this.getAverageTubHeight();
      if (avg < 4) return;

      ctx.save();
      ctx.beginPath();
      const pad = 26;
      const baseDepth = isBack ? 6 : 38;
      const leftX = T.leftX + pad;
      const rightX = T.rightX - pad;

      ctx.moveTo(leftX, T.waterY + baseDepth);
      for (let i = 0; i < TUB_COLS; i++) {
        const x = this._colToTubX(i);
        const h = this.tubCols[i] * (isBack ? 0.94 : 0.85);
        const nx = AWA.clamp((x - T.cx) / T.rx, -1, 1);
        const curveY = T.waterY + Math.sqrt(Math.max(0, 1 - nx * nx)) * (isBack ? 8 : 34);
        const puff = Math.sin(i * 1.15 + time * 1.5) * 4;
        let yPos = curveY - h + puff;

        // Keep front foam strictly at or below Capybara's chin so head, face & ears never hide!
        if (!isBack && capy) {
          const dx = Math.abs(x - (capy.x - 8));
          if (dx < 168) {
            const blend = 1 - AWA.smoothstep(98, 168, dx);
            const minY = capy.y + 38;
            if (yPos < minY) {
              yPos = AWA.lerp(yPos, minY, blend);
            }
          }
        }

        // Gently dip foam right below the faucet spout so the faucet stays clear & inviting
        const F = AWA.FAUCET;
        const fdx = Math.abs(x - (F.x + 6));
        if (fdx < 104) {
          const fBlend = 1 - AWA.smoothstep(52, 104, fdx);
          const fMinY = F.y + 46;
          if (yPos < fMinY) {
            yPos = AWA.lerp(yPos, fMinY, fBlend);
          }
        }

        ctx.lineTo(x, yPos);
      }
      ctx.lineTo(rightX, T.waterY + baseDepth);
      ctx.closePath();

      const grad = ctx.createLinearGradient(T.cx, T.waterY - 170, T.cx, T.waterY + 50);
      grad.addColorStop(0, isBack ? '#fffcf4' : '#f7ecda');
      grad.addColorStop(0.55, isBack ? '#f2e5ce' : '#e6d8c3');
      grad.addColorStop(1, '#a9c4d4');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(46, 30, 22, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // Layer 3: Wet traces on tub staves & floor + Rim cascade drapes + Floor overflow mounds + Great Wave!
    drawForegroundFoamAndWave(ctx, time, lighting) {
      // 1. Wet glistening water drips on tub staves & floor puddles
      this._drawWaterTraces(ctx, lighting);

      // 2. Thick frothy foam cascades draping down over the front wooden/mosaic tub rim
      for (const rl of this.rimLumps) {
        this._drawLump(ctx, rl, time);
      }

      // 3. Floor overflow foam mounds
      for (const fl of this.floorLumps) {
        this._drawLump(ctx, fl, time);
      }

      // 4. Iconic Hokusai-style Curling Mosaic Foam Wave on the left (Milestone 50!)
      if (this.waveGrowth > 0.01) {
        this._drawCurlingMosaicWave(ctx, time);
      }

      // 5. Active sweeping cross-room surf wave crest when triggered at 50+
      if (this.waveSurgeActive) {
        this._drawCrossRoomWaveCrest(ctx, time);
      }
    }

    _drawWaterTraces(ctx, lighting) {
      ctx.save();
      for (const tr of this.waterTraces) {
        const lifeFrac = tr.age / tr.maxAge;
        const alpha = tr.alpha * (1 - lifeFrac * lifeFrac);
        if (alpha < 0.02) continue;

        if (tr.isDrip) {
          // Glossy wet water streak sliding down the wooden tub staves
          ctx.strokeStyle = `rgba(182, 226, 236, ${(alpha * 0.8).toFixed(3)})`;
          ctx.lineWidth = 4.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tr.x, tr.y);
          ctx.lineTo(tr.x, tr.y + tr.len);
          ctx.stroke();

          ctx.fillStyle = `rgba(248, 254, 255, ${(alpha * 0.95).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y + tr.len, 3.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Shimmering wet tile puddle sheen on the mosaic floor
          ctx.fillStyle = lighting.warmth > 0.45
            ? `rgba(255, 222, 162, ${(alpha * 0.34).toFixed(3)})`
            : `rgba(148, 214, 224, ${(alpha * 0.36).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(tr.x, tr.y, tr.len, tr.len * 0.24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 252, 240, ${(alpha * 0.45).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Iconic Curling Hokusai Mosaic Foam Wave on the left (matching concept-awa-v2.webp!)
    _drawCurlingMosaicWave(ctx, time) {
      const g = AWA.smoothstep(0, 1, this.waveGrowth);
      const cx = 266;
      const cy = 588 + (1 - g) * 230;
      const pulse = 1 + Math.sin(time * 2.1) * 0.028;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(g * pulse, g * (2 - pulse));

      // 1. Curved mosaic-tiled cerulean & deep-teal curling water body
      for (const tile of this.waveTesserae) {
        const wobble = Math.sin(time * 2.4 + tile.a0 * 3) * 3.5;
        const p0 = [Math.cos(tile.a0) * (tile.r0 + wobble), Math.sin(tile.a0) * (tile.r0 + wobble) * 0.92];
        const p1 = [Math.cos(tile.a1) * (tile.r0b + wobble), Math.sin(tile.a1) * (tile.r0b + wobble) * 0.92];
        const p2 = [Math.cos(tile.a1) * (tile.r1b + wobble), Math.sin(tile.a1) * (tile.r1b + wobble) * 0.92];
        const p3 = [Math.cos(tile.a0) * (tile.r1 + wobble), Math.sin(tile.a0) * (tile.r1 + wobble) * 0.92];

        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.closePath();
        ctx.fillStyle = tile.color;
        ctx.fill();
        ctx.strokeStyle = AWA.PAL.grout;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // 2. Frothy white-cream curling bubble crest framing the entire outer wave curl!
      const crestCount = 24;
      for (let i = 0; i < crestCount; i++) {
        const u = i / (crestCount - 1);
        const ang = Math.PI * 0.72 + u * Math.PI * 1.44;
        const rad = 216 * (1 - u * 0.24) + Math.sin(time * 3.2 + i) * 4;
        const bx = Math.cos(ang) * rad;
        const by = Math.sin(ang) * rad * 0.92;
        const br = 20 + Math.sin(u * Math.PI) * 18 + (i % 3) * 4;
        const sprite = i % 2 === 0 ? this.domeSprites[i % 4] : this.fineSprites[i % 4];
        ctx.drawImage(sprite, bx - br, by - br, br * 2, br * 2);
      }

      // 3. Swirling foam base pocket where Penguin chick loves to surf (matching concept-awa-v2.webp!)
      for (let i = 0; i < 9; i++) {
        const bx = -155 + i * 36;
        const by = 148 + Math.sin(i * 0.9 + time * 2.5) * 12;
        const br = 24 + (i % 3) * 7;
        ctx.drawImage(this.domeSprites[i % 3], bx - br, by - br, br * 2, br * 2);
      }

      ctx.restore();
    }

    // Sweeping frothy wave crest that carries Penguin across the whole room at Milestone 50!
    _drawCrossRoomWaveCrest(ctx, time) {
      const p = this.waveSurge;
      const waveX = AWA.lerp(180, 1440, p);
      const waveY = 595 - Math.sin(p * Math.PI) * 95;
      const alpha = Math.sin(p * Math.PI);

      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.35);
      ctx.translate(waveX, waveY);

      // Sweeping teal water curl under the surfboard
      ctx.beginPath();
      ctx.moveTo(-140, 85);
      ctx.quadraticCurveTo(-40, -35, 78, 12);
      ctx.quadraticCurveTo(25, 36, 12, 85);
      ctx.closePath();
      const wg = ctx.createLinearGradient(-100, -20, 60, 85);
      wg.addColorStop(0, AWA.PAL.waveLight);
      wg.addColorStop(0.5, AWA.PAL.waveMid);
      wg.addColorStop(1, AWA.PAL.waveDeep);
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = AWA.PAL.grout;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Frothy bubble spray crest
      for (let i = 0; i < 9; i++) {
        const fx = -105 + i * 24;
        const fy = 42 - Math.sin((i / 8) * Math.PI) * 58 + Math.sin(time * 9 + i) * 5;
        const fr = 18 + (i % 3) * 6;
        ctx.drawImage(this.domeSprites[i % 4], fx - fr, fy - fr, fr * 2, fr * 2);
      }
      ctx.restore();
    }

    // Layer 4: Floating iridescent bubbles, pop sparkles, and live retro shower head & water spray!
    drawAirEffects(ctx, time) {
      // 1. Floating iridescent soap bubbles
      for (const b of this.floatingBubbles) {
        ctx.save();
        ctx.translate(b.x, b.y);
        const g = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, 1, 0, 0, b.r);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        g.addColorStop(0.55, `hsla(${(b.hue + time * 40) % 360}, 68%, 84%, 0.25)`);
        g.addColorStop(0.88, `hsla(${(b.hue + 140 + time * 40) % 360}, 75%, 78%, 0.52)`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0.78)');

        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 252, 245, 0.82)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Crisp shine dot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(-b.r * 0.34, -b.r * 0.34, b.r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Popping bubble sparkle rings
      for (const p of this.popSparks) {
        const u = p.t / p.dur;
        const alpha = 1 - u;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.strokeStyle = `rgba(255, 252, 240, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = 2 * (1 - u * 0.5);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const r0 = p.r * (0.4 + u * 0.7);
          const r1 = p.r * (0.7 + u * 1.15);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Shower spray droplets
      if (this.waterDroplets.length > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(224, 248, 254, 0.78)';
        ctx.lineCap = 'round';
        for (const d of this.waterDroplets) {
          ctx.lineWidth = d.r;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.vx * 0.032, d.y - d.vy * 0.032);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Tactile retro chrome shower head while dragging!
      if (this.shower.active) {
        this._drawShowerHead(ctx, time);
      }
    }

    _drawShowerHead(ctx, time) {
      const hx = this.shower.headX;
      const hy = this.shower.headY;
      const P = AWA.PAL;

      ctx.save();
      ctx.translate(hx, hy);
      const tilt = AWA.clamp(this.shower.vx * 0.0005, -0.35, 0.35);
      ctx.rotate(0.45 + tilt);

      // Gentle sparkling spray fan directly out of shower faceplate
      const fanGrad = ctx.createLinearGradient(0, 12, 0, 130);
      fanGrad.addColorStop(0, 'rgba(232, 252, 255, 0.56)');
      fanGrad.addColorStop(1, 'rgba(202, 242, 252, 0.0)');
      ctx.fillStyle = fanGrad;
      ctx.beginPath();
      ctx.moveTo(-22, 12);
      ctx.lineTo(22, 12);
      ctx.lineTo(66, 138);
      ctx.lineTo(-66, 138);
      ctx.closePath();
      ctx.fill();

      // Shimmering spray streams
      ctx.strokeStyle = 'rgba(240, 253, 255, 0.72)';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        const wobble = Math.sin(time * 28 + i * 1.7) * 3;
        ctx.beginPath();
        ctx.moveTo(i * 8, 12);
        ctx.lineTo(i * 22 + wobble, 118);
        ctx.stroke();
      }

      // Retro chrome & cream shower handle + round head
      ctx.fillStyle = '#d8e0e2';
      ctx.beginPath();
      ctx.roundRect(-8, -68, 16, 56, 7);
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Bell head
      const headG = ctx.createLinearGradient(-28, -16, 28, 12);
      headG.addColorStop(0, '#ffffff');
      headG.addColorStop(0.5, '#cbd6d8');
      headG.addColorStop(1, '#7c8d94');
      ctx.fillStyle = headG;
      ctx.beginPath();
      ctx.moveTo(-12, -16);
      ctx.lineTo(12, -16);
      ctx.lineTo(28, 10);
      ctx.lineTo(-28, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Nozzle plate
      ctx.fillStyle = '#5f737a';
      ctx.beginPath();
      ctx.ellipse(0, 11, 28, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  AWA.FoamSystem = FoamSystem;
})();
