(function (global) {
  'use strict';

  const Hotaru = (global.Hotaru = global.Hotaru || {});
  const M = Hotaru.Math;

  class AncientTree {
    constructor() {
      this.w = 1;
      this.h = 1;
      this.mainCanvas = null;
      this.goldCanvas = null;
      this.frontTwigsCanvas = null;
      this.trunkBase = { x: 0, y: 0 };
      this.canopyCenter = { x: 0, y: 0, rx: 100, ry: 100 };
      this.owlPerch = { x: 0, y: 0 };
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
      this._buildTree();
    }

    _buildTree() {
      const w = this.w;
      const h = this.h;
      // Scale cleanly so the entire ancient canopy & grand outer ring fit inside the scroll with sky margin above!
      const unit = Math.min(w * 0.58, h * 0.90);

      this.mainCanvas = M.createCanvas(w, h);
      this.goldCanvas = M.createCanvas(w, h);
      this.frontTwigsCanvas = M.createCanvas(w, h);

      const mCtx = this.mainCanvas.getContext('2d');
      const gCtx = this.goldCanvas.getContext('2d');
      const fCtx = this.frontTwigsCanvas.getContext('2d');

      const rand = M.createRNG(88427);

      const bx = w * 0.50;
      const by = h * 0.742;
      this.trunkBase = { x: bx, y: by };
      this.canopyCenter = {
        x: bx,
        y: h * 0.41,
        rx: Math.min(w * 0.35, unit * 0.54),
        ry: unit * 0.30,
      };

      // Reserve clear scenic pocket for the Owl on the right bough (just like concept-hotaru-v2.webp!)
      const owlTargetX = bx + Math.min(w * 0.235, unit * 0.42);
      const owlTargetY = h * 0.405;
      const owlClearR = unit * 0.088;

      const isNearOwlPocket = (x, y) => {
        const dx = x - owlTargetX;
        const dy = y - (owlTargetY - unit * 0.03);
        return dx * dx + dy * dy < owlClearR * owlClearR;
      };

      // Smooth sinuous sumi-e brush stroke along finely sampled curve
      const drawBrushLimb = (ctx, goldCtx, pts, wStart, wEnd, depth) => {
        if (pts.length < 2) return;
        const steps = pts.length - 1;

        // Pass 1: subtle wet-ink bleed (nijimi)
        if (depth <= 2) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 0; i < steps; i++) {
            const t = i / steps;
            const lw = M.lerp(wStart, wEnd, t) * 1.18;
            ctx.strokeStyle = 'rgba(28, 29, 30, 0.18)';
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Pass 2: rich organic sumi core
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < steps; i++) {
          const t = i / steps;
          const lw = Math.max(0.65, M.lerp(wStart, wEnd, t));
          const shade = depth >= 4 ? 24 : 14 + depth * 3;
          const alpha = depth >= 4 ? 0.84 : 0.96;
          ctx.strokeStyle = `rgba(${shade}, ${shade + 1}, ${shade + 2}, ${alpha})`;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
          ctx.stroke();
        }
        ctx.restore();

        // Pass 3: dry-brush bark texture (kasure) along trunk & primary boughs
        if (depth <= 1 && wStart > 6) {
          ctx.save();
          ctx.lineCap = 'round';
          const streaks = Math.max(3, Math.floor(wStart * 0.22));
          for (let s = 0; s < streaks; s++) {
            const side = ((s / Math.max(1, streaks - 1)) - 0.5) * 0.68;
            ctx.strokeStyle = s % 2 === 0
              ? 'rgba(182, 174, 152, 0.24)'
              : 'rgba(116, 110, 96, 0.20)';
            ctx.lineWidth = Math.max(0.7, wStart * 0.052);
            ctx.beginPath();
            let penDown = false;
            for (let i = 0; i <= steps; i++) {
              const t = i / steps;
              const p = pts[i];
              const next = pts[Math.min(steps, i + 1)];
              const prev = pts[Math.max(0, i - 1)];
              const ang = Math.atan2(next.y - prev.y, next.x - prev.x);
              const nx = -Math.sin(ang);
              const ny = Math.cos(ang);
              const off = M.lerp(wStart, wEnd, t) * 0.42 * side;
              const px = p.x + nx * off;
              const py = p.y + ny * off;
              if (rand() < 0.72) {
                if (!penDown) {
                  ctx.moveTo(px, py);
                  penDown = true;
                } else {
                  ctx.lineTo(px, py);
                }
              } else {
                penDown = false;
              }
            }
            ctx.stroke();
          }
          ctx.restore();
        }

        // Pass 4: soft atmospheric golden rim highlights on bark & inner branches
        if (goldCtx && depth <= 2 && wStart > 3.5) {
          goldCtx.save();
          goldCtx.lineCap = 'round';
          for (let i = 0; i < steps; i++) {
            const t = i / steps;
            const p0 = pts[i];
            const p1 = pts[i + 1];
            const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            const nx = -Math.sin(ang);
            const ny = Math.cos(ang);
            const halfW = M.lerp(wStart, wEnd, t) * 0.46;
            const sign = p0.x < bx ? 0.85 : -0.85;
            goldCtx.strokeStyle = depth === 0
              ? 'rgba(255, 224, 132, 0.22)'
              : 'rgba(246, 212, 114, 0.20)';
            goldCtx.lineWidth = Math.max(0.7, halfW * 0.22);
            goldCtx.beginPath();
            goldCtx.moveTo(p0.x + nx * halfW * sign, p0.y + ny * halfW * sign);
            goldCtx.lineTo(p1.x + nx * halfW * sign, p1.y + ny * halfW * sign);
            goldCtx.stroke();
          }
          goldCtx.restore();
        }
      };

      // Lacy calligraphic sumi-e leaf clusters (airy ink-brush dabs like concept-hotaru-v2.webp)
      const drawLeafCluster = (ctx, x, y, scale, spreadAng) => {
        if (isNearOwlPocket(x, y)) return;
        const count = 5 + Math.floor(rand() * 8);
        for (let i = 0; i < count; i++) {
          const a = spreadAng + (rand() - 0.5) * 2.4;
          const dist = rand() * scale * 1.45;
          const lx = x + Math.cos(a) * dist;
          const ly = y + Math.sin(a) * dist;
          if (ly < h * 0.05 || isNearOwlPocket(lx, ly)) continue;
          const len = (2.1 + rand() * 3.8) * (unit / 650);
          const wid = len * (0.28 + rand() * 0.22);
          const shade = 15 + Math.floor(rand() * 36);
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(a + (rand() - 0.5) * 0.6);
          ctx.fillStyle = `rgba(${shade}, ${shade + 1}, ${shade}, ${0.48 + rand() * 0.42})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      };

      // Smooth sinuous curve sampler (canopy guard only applies to branches, never trunk or roots!)
      const sampleBranchCurve = (x0, y0, angle, length, curve, segs, jitterAmt, isCanopyBranch) => {
        const pts = [{ x: x0, y: y0 }];
        let x = x0;
        let y = y0;
        let a = angle;
        const stepLen = length / segs;
        for (let i = 1; i <= segs; i++) {
          a += curve / segs + (rand() - 0.5) * jitterAmt;
          if (isCanopyBranch) {
            const nextY = y + Math.sin(a) * stepLen;
            if (nextY < h * 0.105) {
              a = M.lerp(a, x < bx ? -Math.PI * 0.85 : -Math.PI * 0.15, 0.35);
            } else if (nextY > by - unit * 0.19 && i > 1) {
              a = M.lerp(a, x < bx ? -Math.PI * 0.92 : -Math.PI * 0.08, 0.45);
            }
          }
          x += Math.cos(a) * stepLen;
          y += Math.sin(a) * stepLen;
          pts.push({ x, y });
        }
        return { pts, endAngle: a, end: pts[pts.length - 1] };
      };

      // Recursive gnarled ancient canopy builder (5 levels -> fine lacy silhouette!)
      const growBranch = (x, y, angle, length, width, depth, maxDepth, isFrontLayer) => {
        if (depth >= 2 && isNearOwlPocket(x, y)) return;

        const segs = Math.max(6, 12 - depth);
        const curve = (rand() - 0.5) * (0.44 + depth * 0.10);
        const jitter = 0.07 + depth * 0.028;
        const res = sampleBranchCurve(x, y, angle, length, curve, segs, jitter, true);

        const targetCtx = isFrontLayer && depth >= 3 ? fCtx : mCtx;
        drawBrushLimb(targetCtx, gCtx, res.pts, width, width * 0.52, depth);

        if (depth >= maxDepth || width < 0.95) {
          if (rand() < 0.84) {
            drawLeafCluster(targetCtx, res.end.x, res.end.y, 11 * (unit / 650), res.endAngle);
          }
          return;
        }

        const childCount = depth <= 1 ? 3 : (rand() < 0.62 ? 3 : 2);
        for (let c = 0; c < childCount; c++) {
          const attachIdx = c === 0
            ? res.pts.length - 1
            : Math.max(2, Math.floor(res.pts.length * (0.42 + rand() * 0.48)));
          const p = res.pts[attachIdx];
          if (depth >= 1 && isNearOwlPocket(p.x, p.y)) continue;

          const sideSign = c === 0 ? (rand() < 0.5 ? -1 : 1) : (c % 2 === 1 ? -1 : 1);
          const spread = (0.30 + rand() * 0.42) * sideSign;
          let nextAng = res.endAngle + spread;

          // Normalize angle to [-PI, PI] and keep branches reaching upward/outward (never downward!)
          while (nextAng > Math.PI) nextAng -= Math.PI * 2;
          while (nextAng < -Math.PI) nextAng += Math.PI * 2;
          if (nextAng > 0.08 && nextAng <= Math.PI * 0.5) {
            nextAng = -0.10 - rand() * 0.35;
          } else if (nextAng > Math.PI * 0.5) {
            nextAng = -Math.PI + 0.10 + rand() * 0.35;
          }

          const lenScale = 0.63 + rand() * 0.17;
          const wScale = 0.55 + rand() * 0.14;
          const childFront = isFrontLayer || (depth === 2 && rand() < 0.18);
          growBranch(p.x, p.y, nextAng, length * lenScale, width * wScale, depth + 1, maxDepth, childFront);
        }

        if (depth >= 2 && rand() < 0.55) {
          const midP = res.pts[Math.floor(res.pts.length * 0.62)];
          drawLeafCluster(targetCtx, midP.x, midP.y, 9 * (unit / 650), res.endAngle);
        }
      };

      // 1) Wide gnarled trunk & buttress roots gripping the mossy knoll
      const trunkH = unit * 0.255;
      const trunkWBase = unit * 0.098;
      const trunkWTop = unit * 0.064;

      const rootConfigs = [
        { ang: Math.PI * 0.91, len: unit * 0.155, w: unit * 0.032, curve: -0.18 },
        { ang: Math.PI * 0.82, len: unit * 0.118, w: unit * 0.028, curve: -0.12 },
        { ang: Math.PI * 0.69, len: unit * 0.088, w: unit * 0.022, curve: -0.06 },
        { ang: Math.PI * 0.33, len: unit * 0.090, w: unit * 0.023, curve: 0.08 },
        { ang: Math.PI * 0.19, len: unit * 0.125, w: unit * 0.029, curve: 0.14 },
        { ang: Math.PI * 0.10, len: unit * 0.160, w: unit * 0.032, curve: 0.18 },
      ];
      for (const rc of rootConfigs) {
        const rx0 = bx + Math.cos(rc.ang) * unit * 0.018;
        const ry0 = by - unit * 0.040;
        const rootCurve = sampleBranchCurve(rx0, ry0, rc.ang, rc.len, rc.curve, 8, 0.04, false);
        drawBrushLimb(mCtx, gCtx, rootCurve.pts, rc.w, rc.w * 0.14, 1);
      }

      // Interlocking twisted upright gnarled trunk ribs
      const trunkPts = sampleBranchCurve(bx, by, -Math.PI * 0.5 + 0.015, trunkH, -0.04, 12, 0.025, false).pts;
      drawBrushLimb(mCtx, gCtx, trunkPts, trunkWBase, trunkWTop, 0);

      const leftRib = sampleBranchCurve(bx - trunkWBase * 0.27, by + 2, -Math.PI * 0.525, trunkH * 0.94, 0.11, 10, 0.03, false).pts;
      drawBrushLimb(mCtx, gCtx, leftRib, trunkWBase * 0.44, trunkWTop * 0.38, 0);
      const rightRib = sampleBranchCurve(bx + trunkWBase * 0.25, by + 2, -Math.PI * 0.475, trunkH * 0.94, -0.11, 10, 0.03, false).pts;
      drawBrushLimb(mCtx, gCtx, rightRib, trunkWBase * 0.44, trunkWTop * 0.36, 0);

      const forkPt = trunkPts[trunkPts.length - 1];
      const midTrunkPt = trunkPts[Math.floor(trunkPts.length * 0.72)];

      // 2) Graceful wide umbrella primary boughs (forming a lush dome fitting cleanly under top margin!)
      const primaryBoughs = [
        // Wide horizontal-sweeping lower-left bough (never droops below y = 0.52)
        { sx: midTrunkPt.x - unit * 0.015, sy: midTrunkPt.y + unit * 0.008, ang: -Math.PI + 0.14, len: unit * 0.235, w: unit * 0.030, max: 4 },
        // Broad mid-left bough
        { sx: forkPt.x - unit * 0.014, sy: forkPt.y + unit * 0.012, ang: -Math.PI * 0.80, len: unit * 0.220, w: unit * 0.034, max: 4 },
        // Upper-left crown bough
        { sx: forkPt.x - unit * 0.008, sy: forkPt.y, ang: -Math.PI * 0.64, len: unit * 0.205, w: unit * 0.032, max: 4 },
        // Central dome crown bough
        { sx: forkPt.x, sy: forkPt.y - unit * 0.004, ang: -Math.PI * 0.50, len: unit * 0.202, w: unit * 0.033, max: 4 },
        // Upper-right crown bough
        { sx: forkPt.x + unit * 0.010, sy: forkPt.y, ang: -Math.PI * 0.36, len: unit * 0.205, w: unit * 0.031, max: 4 },
        // Lower-right graceful bough below owl perch
        { sx: midTrunkPt.x + unit * 0.016, sy: midTrunkPt.y + unit * 0.012, ang: -0.06, len: unit * 0.220, w: unit * 0.028, max: 4 },
      ];

      for (const b of primaryBoughs) {
        growBranch(b.sx, b.sy, b.ang, b.len, b.w, 1, b.max, false);
      }

      // 3) Dedicated right-side Owl Perch Branch — clean, elegant, clearly silhouetted!
      const perchStartX = forkPt.x + unit * 0.015;
      const perchStartY = forkPt.y + unit * 0.018;
      const perchEndX = owlTargetX + unit * 0.095;
      const perchEndY = owlTargetY - unit * 0.018;
      const perchPts = [];
      const pSegs = 14;
      for (let i = 0; i <= pSegs; i++) {
        const t = i / pSegs;
        const px = M.lerp(perchStartX, perchEndX, t);
        const arch = Math.sin(t * Math.PI) * unit * 0.024 - Math.pow(t, 2.2) * unit * 0.018;
        const py = M.lerp(perchStartY, perchEndY, M.easeOutCubic(t)) + arch;
        perchPts.push({ x: px, y: py });
      }
      drawBrushLimb(mCtx, gCtx, perchPts, unit * 0.031, unit * 0.004, 1);

      const perchIdx = Math.floor(pSegs * 0.72);
      this.owlPerch = {
        x: perchPts[perchIdx].x,
        y: perchPts[perchIdx].y - unit * 0.004,
      };

      // Delicate twigs off the perch branch BEFORE and AFTER the owl, keeping the owl pocket wide open!
      growBranch(perchPts[3].x, perchPts[3].y, -0.92, unit * 0.125, unit * 0.016, 2, 4, false);
      growBranch(perchPts[5].x, perchPts[5].y, 0.20, unit * 0.105, unit * 0.013, 2, 4, false);
      growBranch(perchPts[12].x, perchPts[12].y, -0.38, unit * 0.068, unit * 0.006, 3, 4, false);
      growBranch(perchPts[13].x, perchPts[13].y, 0.16, unit * 0.052, unit * 0.004, 3, 4, false);
      drawLeafCluster(mCtx, perchPts[14].x, perchPts[14].y, 9 * (unit / 650), -0.15);

      // 4) Fine grass tufts blending roots seamlessly into the grassy knoll
      for (let i = 0; i < 65; i++) {
        const gx = bx + (rand() - 0.5) * unit * 0.40;
        const gy = by + (rand() - 0.3) * unit * 0.038 + Math.abs(gx - bx) * 0.10;
        const bh = (7 + rand() * 18) * (unit / 650);
        const lean = (gx - bx) * 0.08 + (rand() - 0.5) * 14;
        mCtx.strokeStyle = `rgba(18, 20, 20, ${0.58 + rand() * 0.34})`;
        mCtx.lineWidth = 0.9 + rand() * 1.0;
        mCtx.beginPath();
        mCtx.moveTo(gx, gy);
        mCtx.quadraticCurveTo(gx + lean * 0.5, gy - bh * 0.6, gx + lean, gy - bh);
        mCtx.stroke();
      }
    }

    drawMain(ctx, state) {
      if (!this.mainCanvas) return;
      ctx.drawImage(this.mainCanvas, 0, 0);

      // Subtle warm golden rim light along bark folds & boughs as fireflies accumulate
      const goldStrength = M.clamp(
        0.10 + (state.fireflyCount / 65) * 0.45 + state.crownLightSmooth * 0.35 + state.reuniteGlow * 0.22,
        0,
        0.92
      );
      if (goldStrength > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = goldStrength * (0.90 + 0.10 * Math.sin(state.syncPhase));
        ctx.drawImage(this.goldCanvas, 0, 0);
        ctx.restore();
      }
    }

    drawFrontTwigs(ctx) {
      if (!this.frontTwigsCanvas) return;
      ctx.drawImage(this.frontTwigsCanvas, 0, 0);
    }
  }

  Hotaru.AncientTree = AncientTree;
})(window);
