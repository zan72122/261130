(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  // Build the iconic scarf river centerline from Giraffe Neck -> Snow -> Mossy Hill ->
  // Pine Grove -> Winter Brook Bridge -> Giant Knitted Heart-Wreath -> Infinite Cozy Loops!
  function buildMasterControlPoints() {
    const pts = [
      // 0..8 wraps: swooping down from giraffe's neck onto the cozy cabin snow floor
      { x: 378, y: 492 },
      { x: 406, y: 562 },
      { x: 452, y: 632 },
      { x: 525, y: 682 },
      { x: 612, y: 702 },
      { x: 696, y: 686 },

      // 8..16 wraps: sweeping gracefully up onto the embroidered mossy hill (Mouse crest!)
      { x: 774, y: 646 },
      { x: 855, y: 612 },
      { x: 944, y: 604 }, // Wrap ~16 crest (Mouse naps here!)
      { x: 1028, y: 626 },

      // 16..26 wraps: meandering down into the snowy hollow and toward Rabbit's pine grove
      { x: 1106, y: 672 },
      { x: 1192, y: 700 },
      { x: 1284, y: 680 },
      { x: 1358, y: 622 }, // Wrap ~26 (Rabbit's grove!)

      // 26..36 wraps: playful woodland S-bend past Baby Fox's hollow toward the brook bank
      { x: 1418, y: 564 },
      { x: 1492, y: 556 },
      { x: 1554, y: 598 }, // Wrap ~32 (Fox's bank!)
      { x: 1598, y: 622 },

      // 36..43 wraps: sturdy arched knitted BRIDGE over the sparkling winter brook!
      { x: 1662, y: 604 },
      { x: 1735, y: 592 }, // Wrap ~40 center of Brook Bridge (Ducks cross here!)
      { x: 1812, y: 606 },
      { x: 1882, y: 638 },

      // 43..55 wraps: Grand, unmistakable GIANT KNITTED HEART-WREATH in the snowy meadow!
      // Smoothly enters bottom-left of heart, goes down to crisp heart tip, up right lobe,
      // dips into the iconic upper cleft, over left lobe, and completes the heart!
      { x: 1966, y: 672 },
      { x: 2068, y: 708 },
      { x: 2180, y: 742 }, // Crisp bottom tip of the Heart!
      { x: 2296, y: 696 },
      { x: 2388, y: 614 }, // Right lobe outer curve
      { x: 2404, y: 516 }, // Right lobe upper arc
      { x: 2334, y: 454 }, // Top-right crest of Heart
      { x: 2248, y: 468 },
      { x: 2180, y: 516 }, // Iconic Heart top cleft!
      { x: 2112, y: 468 },
      { x: 2026, y: 454 }, // Top-left crest of Heart
      { x: 1956, y: 516 }, // Left lobe upper arc
      { x: 1974, y: 614 }, // Left lobe outer curve
      { x: 2070, y: 692 },
      { x: 2180, y: 732 }, // Closes the full Giant Heart at Wrap 55!

      // 55+ wraps: inner cozy warm nest swirl inside the heart so wrapping continues forever!
      { x: 2266, y: 672 },
      { x: 2328, y: 596 },
      { x: 2318, y: 522 },
      { x: 2250, y: 504 },
      { x: 2180, y: 554 },
      { x: 2110, y: 504 },
      { x: 2042, y: 522 },
      { x: 2036, y: 598 },
      { x: 2106, y: 658 },
      { x: 2180, y: 674 },
      { x: 2248, y: 632 },
      { x: 2256, y: 572 },
      { x: 2180, y: 586 },
      { x: 2112, y: 572 },
      { x: 2124, y: 626 },
      { x: 2180, y: 632 },
    ];
    return pts;
  }

  // Evaluate uniform Catmull-Rom spline segment
  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x:
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y:
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    };
  }

  // Arc-length parameterized scarf river + incremental high-res offscreen knit chunk cache!
  class ScarfRiver {
    constructor() {
      this.samples = [];
      this.totalArcLength = 0;
      this.wraps = []; // Permanent wrap history!

      // Key milestone arc-length positions (resolved after sampling)
      this.milestoneArc = {};

      // Offscreen chunk cache (3 chunks covering 2880 x 900) for O(1) 60fps knitted wool detail!
      this.chunkWidth = 960;
      this.chunkHeight = 900;
      this.chunkScale = 1.25; // Crisp knit stitches while keeping Safari GPU memory modest
      this.chunks = [];

      // Dynamic tassel spring physics at the trailing scarf tip (Cat bats at these!)
      this.tasselAngle = 0;
      this.tasselVel = 0;

      // Snow dusting accumulation per wrap (time-based living trace!)
      this._buildSpline();
      this._initChunks();
    }

    _buildSpline() {
      const ctrl = buildMasterControlPoints();
      const raw = [];
      const stepsPerSeg = 18;

      for (let i = 0; i < ctrl.length - 1; i++) {
        const p0 = ctrl[Math.max(0, i - 1)];
        const p1 = ctrl[i];
        const p2 = ctrl[i + 1];
        const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
        for (let s = 0; s < stepsPerSeg; s++) {
          const pt = catmullRom(p0, p1, p2, p3, s / stepsPerSeg);
          raw.push({ x: pt.x, y: pt.y, ctrlIdx: i + s / stepsPerSeg });
        }
      }
      raw.push({ x: ctrl[ctrl.length - 1].x, y: ctrl[ctrl.length - 1].y, ctrlIdx: ctrl.length - 1 });

      // Compute cumulative arc length, running max X, and smooth tangents/normals
      let arc = 0;
      let runningMaxX = M.WORLD.giraffeX;
      this.samples = raw.map((pt, idx) => {
        if (idx > 0) {
          arc += Math.hypot(pt.x - raw[idx - 1].x, pt.y - raw[idx - 1].y);
        }
        if (pt.x > runningMaxX) runningMaxX = pt.x;
        return {
          x: pt.x,
          y: pt.y,
          arc,
          runningMaxX,
          tx: 1,
          ty: 0,
          nx: 0,
          ny: 1,
          ctrlIdx: pt.ctrlIdx,
        };
      });
      this.totalArcLength = arc;

      for (let i = 0; i < this.samples.length; i++) {
        const prev = this.samples[Math.max(0, i - 1)];
        const next = this.samples[Math.min(this.samples.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        this.samples[i].tx = dx / len;
        this.samples[i].ty = dy / len;
        this.samples[i].nx = -dy / len;
        this.samples[i].ny = dx / len;
      }

      // Map milestone control indices to exact arc lengths so wrap milestones land dead-on!
      const arcAtCtrl = (ci) => {
        for (let i = 0; i < this.samples.length; i++) {
          if (this.samples[i].ctrlIdx >= ci) return this.samples[i].arc;
        }
        return this.totalArcLength;
      };

      this.anchorMap = [
        { wrap: 0, arc: 0 },
        { wrap: 3, arc: arcAtCtrl(2.4) }, // Initial realistic starter scarf tail
        { wrap: 8, arc: arcAtCtrl(5.5) }, // First bird arrives
        { wrap: 16, arc: arcAtCtrl(8.6) }, // Mouse hill crest
        { wrap: 26, arc: arcAtCtrl(13.2) }, // Rabbit's pine grove
        { wrap: 32, arc: arcAtCtrl(16.2) }, // Baby fox's bank
        { wrap: 40, arc: arcAtCtrl(20.6) }, // Completed Brook Bridge!
        { wrap: 55, arc: arcAtCtrl(36.0) }, // Completed Giant Knitted Heart!
        { wrap: 85, arc: this.totalArcLength }, // Inner cozy swirl for extended play
      ];

      this.milestoneArc = {
        birdPerch: arcAtCtrl(4.4),
        mouseHill: arcAtCtrl(8.2),
        rabbitGrove: arcAtCtrl(13.0),
        foxBank: arcAtCtrl(16.0),
        bridgeStart: arcAtCtrl(17.8),
        bridgeMid: arcAtCtrl(19.2),
        bridgeEnd: arcAtCtrl(20.8),
        heartStart: arcAtCtrl(22.5),
        heartEnd: arcAtCtrl(36.0),
      };
    }

    _initChunks() {
      this.chunks = [];
      for (let i = 0; i < 3; i++) {
        const c = document.createElement('canvas');
        c.width = Math.round(this.chunkWidth * this.chunkScale);
        c.height = Math.round(this.chunkHeight * this.chunkScale);
        const ctx = c.getContext('2d');
        ctx.scale(this.chunkScale, this.chunkScale);
        this.chunks.push({ canvas: c, ctx, offsetX: i * this.chunkWidth });
      }
    }

    // Convert wrap number (float) into world arc length along the spline
    wrapToArc(wrapNum) {
      const anchors = this.anchorMap;
      if (wrapNum <= 0) return 0;
      for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[i];
        const b = anchors[i + 1];
        if (wrapNum <= b.wrap) {
          const t = (wrapNum - a.wrap) / (b.wrap - a.wrap);
          return M.lerp(a.arc, b.arc, t);
        }
      }
      // Beyond wrap 85: stay cleanly at end of spiral while neck coils & ornaments keep growing!
      return this.totalArcLength;
    }

    // Binary search sample point at exact arc length
    sampleAtArc(arc) {
      const arr = this.samples;
      if (arc <= 0) return arr[0];
      if (arc >= this.totalArcLength) return arr[arr.length - 1];

      let lo = 0;
      let hi = arr.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid].arc <= arc) lo = mid;
        else hi = mid;
      }
      const a = arr[lo];
      const b = arr[hi];
      const span = b.arc - a.arc || 1;
      const t = (arc - a.arc) / span;
      const tx = M.lerp(a.tx, b.tx, t);
      const ty = M.lerp(a.ty, b.ty, t);
      const tLen = Math.hypot(tx, ty) || 1;
      const utx = tx / tLen;
      const uty = ty / tLen;
      return {
        x: M.lerp(a.x, b.x, t),
        y: M.lerp(a.y, b.y, t),
        arc,
        tx: utx,
        ty: uty,
        nx: -uty,
        ny: utx,
      };
    }

    getTipPoint() {
      const arc = this.getCurrentArcLength();
      return this.sampleAtArc(arc);
    }

    getTargetMaxX() {
      if (this.wraps.length === 0) return M.WORLD.giraffeX;
      const targetArc = this.wraps[this.wraps.length - 1].endArc;
      const arr = this.samples;
      if (targetArc <= 0) return M.WORLD.giraffeX;
      if (targetArc >= this.totalArcLength) return arr[arr.length - 1].runningMaxX;

      let lo = 0;
      let hi = arr.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid].arc <= targetArc) lo = mid;
        else hi = mid;
      }
      const a = arr[lo];
      const b = arr[hi];
      const span = b.arc - a.arc || 1;
      const t = (targetArc - a.arc) / span;
      return Math.max(M.WORLD.giraffeX, M.lerp(a.runningMaxX, b.runningMaxX, t));
    }

    getCurrentArcLength() {
      if (this.wraps.length === 0) return 0;
      const last = this.wraps[this.wraps.length - 1];
      return M.lerp(last.startArc, last.endArc, M.smoothstep(last.growProgress));
    }

    // Add a permanent new wrap segment!
    // speedNorm (0=slow, 1=fast), radiusNorm (0=small, 1=large) -> Axis 1 knit texture!
    addWrap(colorIdx, patternType, speedNorm, radiusNorm, instant) {
      const idx = this.wraps.length;
      const startArc = this.wrapToArc(idx);
      const endArc = this.wrapToArc(idx + 1);

      // Axis 1: Speed & circle radius shape the knit stitch style!
      // Fast/small -> fine dense ribs (subStripes = 3, tighter knit)
      // Slow/large -> bold wide chunky cable knit (widthScale = 1.16, cable = true)
      const isFine = speedNorm > 0.62 || radiusNorm < 0.34;
      const isBold = speedNorm < 0.38 && radiusNorm > 0.56;
      const subStripes = isFine ? 3 : isBold ? 1 : 2;
      const widthHalf = isBold ? 25.5 : isFine ? 20.5 : 23;

      const wrap = {
        index: idx,
        colorIdx: colorIdx % M.YARN_COLORS.length,
        accentIdx: (colorIdx + 1) % M.YARN_COLORS.length,
        patternType: patternType || 0,
        speedNorm: speedNorm == null ? 0.5 : speedNorm,
        radiusNorm: radiusNorm == null ? 0.5 : radiusNorm,
        isFine,
        isBold,
        subStripes,
        widthHalf,
        startArc,
        endArc,
        growProgress: instant ? 1 : 0.02,
        baked: false,
        snowDust: 0,
        warmPulse: instant ? 0 : 1.0,
      };

      this.wraps.push(wrap);
      if (instant) {
        this._bakeWrapToChunks(wrap);
      }
      return wrap;
    }

    kickTassel(impulse) {
      this.tasselVel += impulse;
    }

    // Shake snow off wraps near a world point (x, y) — living interactive snow traces!
    disturbSnowNear(wx, wy, radius, onPuff) {
      for (let i = 0; i < this.wraps.length; i++) {
        const w = this.wraps[i];
        if (w.snowDust < 0.14) continue;
        const mid = this.sampleAtArc((w.startArc + w.endArc) * 0.5);
        if (M.dist(mid.x, mid.y, wx, wy) < radius) {
          w.snowDust = Math.max(0, w.snowDust - 0.55);
          if (onPuff) onPuff(mid.x, mid.y);
        }
      }
    }

    update(dt, stageSnowRate, stageSnowTarget) {
      // Animate actively growing wraps and bake them once settled
      for (let i = 0; i < this.wraps.length; i++) {
        const w = this.wraps[i];
        if (w.growProgress < 1) {
          w.growProgress = Math.min(1, w.growProgress + dt * 2.75);
          if (w.growProgress >= 1 && !w.baked) {
            this._bakeWrapToChunks(w);
          }
        }
        if (w.warmPulse > 0) {
          w.warmPulse = Math.max(0, w.warmPulse - dt * 1.4);
        }
        // Gradual snow dusting accumulation over time (organic temporal change!)
        if (w.growProgress >= 1 && w.snowDust < stageSnowTarget) {
          w.snowDust = Math.min(stageSnowTarget, w.snowDust + dt * 0.016 * stageSnowRate);
        }
      }

      // Spring physics for dangling scarf tassels
      const springK = 28;
      const damp = 4.2;
      const acc = -springK * this.tasselAngle - damp * this.tasselVel;
      this.tasselVel += acc * dt;
      this.tasselAngle += this.tasselVel * dt;
    }

    _bakeWrapToChunks(wrap) {
      wrap.baked = true;
      if (wrap.endArc <= wrap.startArc + 0.5) return;

      // Find horizontal bounds of this wrap to only touch overlapping chunks
      const pA = this.sampleAtArc(wrap.startArc);
      const pM = this.sampleAtArc((wrap.startArc + wrap.endArc) * 0.5);
      const pB = this.sampleAtArc(wrap.endArc);
      const minX = Math.min(pA.x, pM.x, pB.x) - 55;
      const maxX = Math.max(pA.x, pM.x, pB.x) + 55;

      for (const ch of this.chunks) {
        if (maxX < ch.offsetX || minX > ch.offsetX + this.chunkWidth) continue;
        ch.ctx.save();
        ch.ctx.translate(-ch.offsetX, 0);
        this._renderWrapSegment(ch.ctx, wrap, 1.0);
        ch.ctx.restore();
      }
    }

    // Hyper-detailed procedural hand-knitted wool renderer for one wrap segment!
    _renderWrapSegment(ctx, wrap, progress) {
      const startArc = wrap.startArc;
      const endArc = M.lerp(wrap.startArc, wrap.endArc, M.smoothstep(progress));
      const arcSpan = endArc - startArc;
      if (arcSpan < 1.5) return;

      const colorObj = M.YARN_COLORS[wrap.colorIdx];
      const accentObj = M.YARN_COLORS[wrap.accentIdx];
      const halfW = wrap.widthHalf;

      // 1. Soft warm ground shadow underneath the thick knitted scarf
      const stepShadow = 6;
      const shadowPtsL = [];
      const shadowPtsR = [];
      for (let a = startArc - 3; a <= endArc + 3; a += stepShadow) {
        const pt = this.sampleAtArc(M.clamp(a, 0, this.totalArcLength));
        shadowPtsL.push({ x: pt.x + pt.nx * (halfW + 3) + 3, y: pt.y + pt.ny * (halfW + 3) + 10 });
        shadowPtsR.push({ x: pt.x - pt.nx * (halfW + 3) + 3, y: pt.y - pt.ny * (halfW + 3) + 10 });
      }
      ctx.save();
      ctx.fillStyle = 'rgba(38, 20, 12, 0.28)';
      ctx.beginPath();
      shadowPtsL.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      for (let i = shadowPtsR.length - 1; i >= 0; i--) ctx.lineTo(shadowPtsR[i].x, shadowPtsR[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. Chunky knit rows stamped densely along the spline!
      const rowStep = wrap.isFine ? 4.4 : wrap.isBold ? 6.2 : 5.2;
      const numRows = Math.max(2, Math.ceil(arcSpan / rowStep));
      const knitCols = wrap.isFine ? 7 : 6;

      for (let r = 0; r <= numRows; r++) {
        const frac = r / numRows;
        const arc = startArc + frac * arcSpan;
        const pt = this.sampleAtArc(arc);

        // Determine row yarn color (sub-stripes from drag speed/radius!)
        let rowColor = colorObj;
        if (wrap.patternType === M.PATTERNS.STRIPES && wrap.subStripes >= 3) {
          // Fine drag creates crisp alternating mini-stripes with cream/accent
          const stripeBand = Math.floor(frac * 3);
          if (stripeBand === 1) rowColor = M.YARN_COLORS[1]; // cozy cream rib
        } else if (wrap.patternType === M.PATTERNS.STRIPES && wrap.subStripes === 2 && frac > 0.78) {
          // Classic thin cream piping edge between color bands like concept-muffler-v2.webp
          rowColor = M.YARN_COLORS[1];
        }

        // Slight organic edge wave (hand-knitted handmade feel, never sterile ruler lines)
        const edgeWobble = Math.sin(arc * 0.17 + wrap.index) * 1.4;
        const wNow = halfW + edgeWobble;

        // 2a. Base plump wool backing for this cross-section rib
        ctx.save();
        ctx.translate(pt.x, pt.y);
        const angle = Math.atan2(pt.ty, pt.tx);
        ctx.rotate(angle);

        // 3D cylindrical cross-section gradient across the scarf width
        const ribGrad = ctx.createLinearGradient(0, -wNow, 0, wNow);
        ribGrad.addColorStop(0, rowColor.dark);
        ribGrad.addColorStop(0.22, rowColor.light);
        ribGrad.addColorStop(0.55, rowColor.base);
        ribGrad.addColorStop(0.88, rowColor.dark);
        ribGrad.addColorStop(1, 'rgba(32, 16, 10, 0.75)');

        ctx.fillStyle = ribGrad;
        ctx.beginPath();
        ctx.roundRect(-rowStep * 0.78, -wNow, rowStep * 1.62, wNow * 2, 3);
        ctx.fill();

        // 2b. Individual knitted V-stitches across the scarf width!
        const colSpacing = (wNow * 1.82) / knitCols;
        for (let c = 0; c < knitCols; c++) {
          const cy = -wNow * 0.91 + (c + 0.5) * colSpacing;

          // Zigzag Fair Isle color substitution!
          let stitchColor = rowColor;
          if (wrap.patternType === M.PATTERNS.ZIGZAG) {
            const zigPhase = Math.abs(((r + c) % 4) - 2);
            if (zigPhase === 0) stitchColor = accentObj;
            else if (zigPhase === 1 && c % 2 === 0) stitchColor = M.YARN_COLORS[1];
          }

          // Dark stitch pocket shadow
          ctx.strokeStyle = 'rgba(28, 12, 6, 0.34)';
          ctx.lineWidth = wrap.isBold ? 2.5 : 2.0;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-rowStep * 0.44, cy - colSpacing * 0.34 + 0.9);
          ctx.lineTo(rowStep * 0.38, cy + 0.9);
          ctx.lineTo(-rowStep * 0.44, cy + colSpacing * 0.34 + 0.9);
          ctx.stroke();

          // Plump wool V-stitch upper & lower yarn legs
          ctx.strokeStyle = c < knitCols * 0.5 ? stitchColor.light : stitchColor.base;
          ctx.lineWidth = wrap.isBold ? 2.4 : 1.9;
          ctx.beginPath();
          ctx.moveTo(-rowStep * 0.42, cy - colSpacing * 0.32);
          ctx.lineTo(rowStep * 0.36, cy);
          ctx.stroke();

          ctx.strokeStyle = stitchColor.stitch;
          ctx.lineWidth = wrap.isBold ? 1.8 : 1.4;
          ctx.beginPath();
          ctx.moveTo(-rowStep * 0.42, cy + colSpacing * 0.32);
          ctx.lineTo(rowStep * 0.36, cy);
          ctx.stroke();
        }

        // Bold slow-wide drag gets a chunky braided cable-knit ridge down the center!
        if (wrap.isBold && r % 2 === 0) {
          ctx.strokeStyle = rowColor.light;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-rowStep * 0.5, -5);
          ctx.quadraticCurveTo(0, 0, rowStep * 0.65, 5);
          ctx.stroke();
        }

        // Fuzzy stray wool edge hairs along both sides of the scarf
        if (r % 2 === 0) {
          ctx.strokeStyle = rowColor.light;
          ctx.globalAlpha = 0.52;
          ctx.lineWidth = 1.1;
          const jitter = Math.sin(arc * 0.91 + r) * 2.2;
          ctx.beginPath();
          ctx.moveTo(0, -wNow + 1);
          ctx.lineTo(jitter, -wNow - 3.2);
          ctx.moveTo(0, wNow - 1);
          ctx.lineTo(-jitter, wNow + 3.0);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.restore();
      }

      // 3. Polka Dot Pattern: plump embroidered wool bobbles (French knots) across this wrap!
      if (wrap.patternType === M.PATTERNS.DOTS && arcSpan > 12) {
        const dotCount = Math.max(2, Math.floor(arcSpan / 18));
        for (let d = 0; d < dotCount; d++) {
          const frac = (d + 0.5) / dotCount;
          const pt = this.sampleAtArc(startArc + frac * arcSpan);
          const side = d % 2 === 0 ? -0.42 : 0.42;
          const dx = pt.x + pt.nx * halfW * side;
          const dy = pt.y + pt.ny * halfW * side;
          const dotR = wrap.isBold ? 5.6 : 4.6;

          ctx.fillStyle = 'rgba(35, 16, 8, 0.32)';
          ctx.beginPath();
          ctx.arc(dx + 1, dy + 1.6, dotR, 0, Math.PI * 2);
          ctx.fill();

          const dg = ctx.createRadialGradient(dx - 1.5, dy - 1.5, 0.5, dx, dy, dotR);
          dg.addColorStop(0, '#fffbf0');
          dg.addColorStop(0.55, colorObj.contrast);
          dg.addColorStop(1, 'rgba(130, 96, 72, 0.9)');
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.arc(dx, dy, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Draw the complete scarf river (O(1) cached chunks + live animating tip + tassels + live snow dust!)
    draw(ctx, camLeft, camRight, time) {
      // 1. Blit visible baked scarf chunks
      for (const ch of this.chunks) {
        if (ch.offsetX + this.chunkWidth < camLeft - 40 || ch.offsetX > camRight + 40) continue;
        ctx.drawImage(
          ch.canvas,
          0,
          0,
          ch.canvas.width,
          ch.canvas.height,
          ch.offsetX,
          0,
          this.chunkWidth,
          this.chunkHeight
        );
      }

      // 2. Render any wraps still mid-animation (elastic growing tip!)
      for (let i = Math.max(0, this.wraps.length - 4); i < this.wraps.length; i++) {
        const w = this.wraps[i];
        if (!w.baked) {
          this._renderWrapSegment(ctx, w, w.growProgress);
        }
      }

      // 3. Subtle living snow-dusting & warm glow pulses along settled scarf wraps
      for (let i = 0; i < this.wraps.length; i++) {
        const w = this.wraps[i];
        if (w.snowDust < 0.08 && w.warmPulse <= 0.01) continue;
        const midArc = (w.startArc + w.endArc) * 0.5;
        if (midArc <= 0) continue;
        const pt = this.sampleAtArc(midArc);
        if (pt.x < camLeft - 60 || pt.x > camRight + 60) continue;

        if (w.snowDust >= 0.08) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.fillStyle = `rgba(250, 246, 238, ${M.clamp(w.snowDust * 0.58, 0, 0.55)})`;
          for (let s = 0; s < 3; s++) {
            const ox = Math.sin(w.index * 7.3 + s * 2.9) * 14;
            const oy = Math.cos(w.index * 5.1 + s * 3.7) * 10 - 4;
            const sr = 1.6 + w.snowDust * 2.4 * ((s % 2) + 0.6);
            ctx.beginPath();
            ctx.arc(ox, oy, sr, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (w.warmPulse > 0.01) {
          const rad = 34 + (1 - w.warmPulse) * 26;
          const wg = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, rad);
          wg.addColorStop(0, `rgba(255, 242, 186, ${w.warmPulse * 0.52})`);
          wg.addColorStop(1, 'rgba(255, 224, 140, 0)');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Dangling cozy wool tassels at the growing tip of the scarf (Cat bats at these!)
      if (this.wraps.length > 0) {
        const last = this.wraps[this.wraps.length - 1];
        const tip = this.getTipPoint();
        const col = M.YARN_COLORS[last.colorIdx];
        const ang = Math.atan2(tip.ty, tip.tx);

        ctx.save();
        ctx.translate(tip.x, tip.y);
        ctx.rotate(ang);

        const fringeCount = 6;
        const halfW = last.widthHalf * 0.85;
        ctx.lineCap = 'round';
        for (let f = 0; f < fringeCount; f++) {
          const fy = -halfW + (f / (fringeCount - 1)) * halfW * 2;
          const swing =
            this.tasselAngle * (0.8 + (f % 3) * 0.15) + Math.sin(time * 2.6 + f * 1.1) * 0.12;
          const len = 24 + (f % 2) * 5;
          const ex = Math.cos(swing) * len;
          const ey = fy + Math.sin(swing) * len;

          // Fringe shadow
          ctx.strokeStyle = 'rgba(34, 18, 10, 0.25)';
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(0, fy + 3);
          ctx.quadraticCurveTo(ex * 0.55, fy + (ey - fy) * 0.35 + 4, ex, ey + 4);
          ctx.stroke();

          // Plump twisted wool fringe strand
          ctx.strokeStyle = f % 2 === 0 ? col.light : M.YARN_COLORS[1].base;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(0, fy);
          ctx.quadraticCurveTo(ex * 0.55, fy + (ey - fy) * 0.35, ex, ey);
          ctx.stroke();

          // Tiny knotted wool bead at tassel end
          ctx.fillStyle = f % 2 === 0 ? col.base : M.YARN_COLORS[1].light;
          ctx.beginPath();
          ctx.arc(ex, ey, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  M.ScarfRiver = ScarfRiver;
})(window);
