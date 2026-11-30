(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  class FeltGiraffe {
    constructor() {
      this.x = M.WORLD.giraffeX;
      this.y = M.WORLD.giraffeY;
      this.breathPhase = 0;
      this.blinkTimer = 2.6;
      this.blinkDur = 0;
      this.earWiggle = 0;
      this.happyBounce = 0;
      this.happyBounceVel = 0;
      this.headNod = 0;
      this.tailPhase = 0;
      this.coilPop = 0; // Spring pop whenever a new wrap lands on the neck
      this.lookAngle = 0;
    }

    // Visual neck center for input hint & yarn animation
    getNeckCenter() {
      return { x: this.x + 26, y: this.y - 260 };
    }

    triggerWrapReaction() {
      this.happyBounceVel = -4.2;
      this.earWiggle = 1.0;
      this.coilPop = 1.0;
      this.headNod = 0.22;
    }

    triggerTapReaction() {
      this.happyBounceVel = -5.5;
      this.earWiggle = 1.3;
      this.blinkDur = 0.16;
      this.headNod = 0.28;
    }

    hitTest(wx, wy) {
      return wx > this.x - 125 && wx < this.x + 125 && wy > this.y - 455 && wy < this.y + 15;
    }

    update(dt, time) {
      this.breathPhase += dt * 1.65;
      this.tailPhase += dt * 2.1;

      // Occasional gentle blink
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkDur = 0.15;
        this.blinkTimer = 3.2 + Math.random() * 3.8;
      }
      if (this.blinkDur > 0) this.blinkDur = Math.max(0, this.blinkDur - dt);

      if (this.earWiggle > 0) this.earWiggle = Math.max(0, this.earWiggle - dt * 1.9);
      if (this.coilPop > 0) this.coilPop = Math.max(0, this.coilPop - dt * 2.6);
      this.headNod *= Math.exp(-dt * 4.5);

      // Spring bounce
      const acc = -45 * this.happyBounce - 8.5 * this.happyBounceVel;
      this.happyBounceVel += acc * dt;
      this.happyBounce += this.happyBounceVel * dt;

      // Subtle warm curiosity look
      this.lookAngle = Math.sin(time * 0.45) * 0.035 + this.headNod;
    }

    draw(ctx, wraps, time, dragProgress, activeColorIdx) {
      const T = M.Textures;
      const breath = Math.sin(this.breathPhase);
      const bounceY = this.happyBounce * 10;

      ctx.save();
      ctx.translate(this.x, this.y + bounceY);

      // Soft warm ground contact shadow under giraffe hooves
      ctx.fillStyle = 'rgba(38, 22, 12, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-18, 6, 108, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // --- 1. Swishing Stitched Tail (left side) ---
      const tailSway = Math.sin(this.tailPhase) * 0.18 + this.earWiggle * 0.12;
      ctx.save();
      ctx.translate(-92, -142);
      ctx.rotate(tailSway);
      ctx.strokeStyle = '#b9883e';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-28, 38, -42, 86);
      ctx.stroke();
      ctx.strokeStyle = '#5c381b';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-28, 38, -42, 86);
      ctx.stroke();
      ctx.setLineDash([]);
      // Dark brown felt tail tuft
      ctx.fillStyle = '#6f431f';
      ctx.beginPath();
      ctx.ellipse(-45, 96, 10, 17, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // --- 2. Back Legs (slightly shaded for 3D felt depth) ---
      this._drawLeg(ctx, -62, -96, 26, 98, true);
      this._drawLeg(ctx, 22, -94, 25, 96, true);

      // --- 3. Plump Stitched Felt Body ---
      ctx.save();
      const bodyGrad = ctx.createRadialGradient(-20, -155, 16, -24, -125, 118);
      bodyGrad.addColorStop(0, '#e8c279');
      bodyGrad.addColorStop(0.55, '#d2a152');
      bodyGrad.addColorStop(1, '#9d6f2c');

      const bodyOutline = [
        { x: -94, y: -135 },
        { x: -84, y: -186 },
        { x: -34, y: -206 },
        { x: 26, y: -200 },
        { x: 64, y: -156 },
        { x: 56, y: -96 },
        { x: 14, y: -76 },
        { x: -58, y: -80 },
        { x: -92, y: -102 },
      ];

      ctx.fillStyle = bodyGrad;
      this._traceSmoothClosed(ctx, bodyOutline);
      ctx.fill();

      ctx.save();
      this._traceSmoothClosed(ctx, bodyOutline);
      ctx.clip();
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(-120, -230, 210, 180);

      // Signature Giraffe Felt Patches with Whip-Stitches (from concept-muffler-v2.webp!)
      this._drawGiraffeSpot(ctx, -56, -156, 22, 18, -0.2);
      this._drawGiraffeSpot(ctx, -10, -172, 23, 19, 0.18);
      this._drawGiraffeSpot(ctx, -20, -122, 24, 21, -0.1);
      this._drawGiraffeSpot(ctx, 26, -128, 21, 19, 0.25);
      this._drawGiraffeSpot(ctx, -68, -112, 16, 15, 0.12);
      ctx.restore();

      // Blanket stitches around body contour
      T.drawBlanketStitch(ctx, bodyOutline, 13, 5.5, 'rgba(72, 41, 18, 0.62)', 1.7, true);
      ctx.restore();

      // --- 4. Front Legs (with vertical running seam like concept-muffler-v2.webp) ---
      this._drawLeg(ctx, -80, -98, 28, 102, false);
      this._drawLeg(ctx, 4, -95, 29, 101, false);

      // --- 5. Long Felt Neck & Scalloped Felt Mane ---
      ctx.save();
      ctx.translate(16, -184);
      ctx.rotate(breath * 0.012);

      // Scalloped brown felt mane down back of neck
      ctx.fillStyle = '#9a6830';
      for (let m = 0; m < 8; m++) {
        const my = -18 - m * 22;
        const mx = -26 + m * 1.1;
        ctx.beginPath();
        ctx.arc(mx, my, 9.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Neck shape
      const neckGrad = ctx.createLinearGradient(-28, -195, 42, -20);
      neckGrad.addColorStop(0, '#e5bc73');
      neckGrad.addColorStop(0.52, '#ce9d4d');
      neckGrad.addColorStop(1, '#a2742f');

      const neckPts = [
        { x: -24, y: 12 },
        { x: -20, y: -190 },
        { x: 24, y: -194 },
        { x: 40, y: 14 },
      ];
      ctx.fillStyle = neckGrad;
      ctx.beginPath();
      ctx.moveTo(neckPts[0].x, neckPts[0].y);
      ctx.quadraticCurveTo(-24, -90, neckPts[1].x, neckPts[1].y);
      ctx.lineTo(neckPts[2].x, neckPts[2].y);
      ctx.quadraticCurveTo(36, -90, neckPts[3].x, neckPts[3].y);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(-35, -205, 90, 230);
      // Neck spots (visible above scarf coils!)
      this._drawGiraffeSpot(ctx, -6, -148, 13, 12, 0.2);
      this._drawGiraffeSpot(ctx, 10, -172, 11, 10, -0.15);
      this._drawGiraffeSpot(ctx, 6, -118, 13, 11, 0.1);
      ctx.restore();

      T.drawRunningStitch(
        ctx,
        [
          { x: -21, y: -2 },
          { x: -19, y: -186 },
        ],
        10,
        5,
        'rgba(74, 42, 18, 0.6)',
        1.6
      );

      // --- 6. Giraffe Head (expressive, warm, stitched muzzle & lashes) ---
      ctx.save();
      ctx.translate(6, -196);
      ctx.rotate(this.lookAngle);
      this._drawHead(ctx, time);
      ctx.restore();

      // --- 7. Chunky Stacked Knitted Scarf Coils around the Neck! ---
      this._drawNeckScarfCoils(ctx, wraps, time, dragProgress, activeColorIdx);

      ctx.restore(); // end neck/head
      ctx.restore(); // end giraffe
    }

    _drawLeg(ctx, x, y, w, h, isBack) {
      const T = M.Textures;
      ctx.save();
      const grad = ctx.createLinearGradient(x - w * 0.5, y, x + w * 0.5, y);
      if (isBack) {
        grad.addColorStop(0, '#966b2d');
        grad.addColorStop(0.5, '#b6863f');
        grad.addColorStop(1, '#7c5520');
      } else {
        grad.addColorStop(0, '#c69546');
        grad.addColorStop(0.45, '#e3bc75');
        grad.addColorStop(1, '#a67630');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y, w, h, [8, 8, 6, 6]);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y, w, h, [8, 8, 6, 6]);
      ctx.clip();
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(x - w, y, w * 2, h);

      // Dark brown felt hoof at bottom
      ctx.fillStyle = isBack ? '#4c2f18' : '#653f21';
      ctx.fillRect(x - w * 0.55, y + h - 18, w * 1.1, 20);
      ctx.restore();

      // Vertical front stitched seam
      if (!isBack) {
        T.drawRunningStitch(
          ctx,
          [
            { x: x, y: y + 10 },
            { x: x, y: y + h - 16 },
          ],
          9,
          4.5,
          'rgba(74, 42, 18, 0.55)',
          1.5
        );
      }
      ctx.restore();
    }

    _drawGiraffeSpot(ctx, cx, cy, rx, ry, rot) {
      const T = M.Textures;
      const pts = [];
      const sides = 7;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 + rot;
        const jitter = 0.86 + ((i * 37) % 10) * 0.028;
        pts.push({
          x: cx + Math.cos(a) * rx * jitter,
          y: cy + Math.sin(a) * ry * jitter,
        });
      }
      ctx.save();
      ctx.fillStyle = '#8b5c2d';
      this._traceSmoothClosed(ctx, pts);
      ctx.fill();
      ctx.fillStyle = 'rgba(54, 30, 12, 0.16)';
      ctx.strokeStyle = 'rgba(60, 34, 15, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      T.drawBlanketStitch(ctx, pts, 7.5, 4.6, '#432510', 1.45, true);
      ctx.restore();
    }

    _drawHead(ctx, time) {
      const T = M.Textures;
      const earWave = Math.sin(time * 8) * this.earWiggle * 0.22;

      // Back ear (right/upper)
      ctx.save();
      ctx.translate(18, -36);
      ctx.rotate(-0.48 - earWave * 0.7);
      ctx.fillStyle = '#cfa052';
      ctx.beginPath();
      ctx.ellipse(18, 0, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8c996';
      ctx.beginPath();
      ctx.ellipse(17, 1, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Two cute felt ossicones (horns)
      const horns = [
        { x: -10, y: -40, ang: -0.22 },
        { x: 10, y: -42, ang: 0.14 },
      ];
      for (const h of horns) {
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.ang);
        ctx.fillStyle = '#c59244';
        ctx.beginPath();
        ctx.roundRect(-6, -24, 12, 26, 5);
        ctx.fill();
        ctx.fillStyle = '#794d24';
        ctx.beginPath();
        ctx.arc(0, -25, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Main felt head + gentle tapered muzzle
      const headGrad = ctx.createRadialGradient(8, -14, 10, 14, -4, 72);
      headGrad.addColorStop(0, '#f0ce8b');
      headGrad.addColorStop(0.55, '#d8aa5b');
      headGrad.addColorStop(1, '#a97932');

      const headPts = [
        { x: -34, y: -24 },
        { x: -14, y: -44 },
        { x: 22, y: -38 },
        { x: 54, y: -12 },
        { x: 74, y: 14 },
        { x: 72, y: 34 },
        { x: 46, y: 40 },
        { x: 6, y: 26 },
        { x: -28, y: 12 },
      ];

      ctx.fillStyle = headGrad;
      this._traceSmoothClosed(ctx, headPts);
      ctx.fill();

      ctx.save();
      this._traceSmoothClosed(ctx, headPts);
      ctx.clip();
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(-45, -55, 135, 110);

      // Warm cream-tan muzzle tip shading
      ctx.fillStyle = 'rgba(247, 224, 178, 0.38)';
      ctx.beginPath();
      ctx.ellipse(58, 22, 24, 18, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Soft rosy felt cheek blush
      ctx.fillStyle = 'rgba(222, 122, 108, 0.28)';
      ctx.beginPath();
      ctx.ellipse(18, 12, 13, 8, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Signature center muzzle running stitch (prominent in concept-muffler-v2.webp!)
      T.drawRunningStitch(
        ctx,
        [
          { x: 22, y: -24 },
          { x: 44, y: -4 },
          { x: 64, y: 18 },
        ],
        8.5,
        4.5,
        '#533015',
        1.85
      );
      // Outer head edge stitching
      T.drawBlanketStitch(ctx, headPts, 11, 4.2, 'rgba(72, 40, 17, 0.55)', 1.5, true);

      // Cute stitched nostril & warm gentle smile
      ctx.fillStyle = '#5d371a';
      ctx.beginPath();
      ctx.ellipse(57, 17, 3.2, 2.1, -0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#5a3418';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(46, 31);
      ctx.quadraticCurveTo(59, 36, 68, 28);
      ctx.stroke();

      // Expressive glossy button eye + hand-stitched eyelashes (concept-muffler-v2.webp!)
      const ex = 14;
      const ey = -11;
      if (this.blinkDur > 0) {
        ctx.strokeStyle = '#2d1a0d';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ex, ey + 2, 7.5, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      } else {
        // Stitched eyelashes radiating softly around eye
        ctx.strokeStyle = '#2b180c';
        ctx.lineWidth = 1.65;
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI * 0.92 + (i / 6) * Math.PI * 0.95;
          ctx.beginPath();
          ctx.moveTo(ex + Math.cos(a) * 6.5, ey + Math.sin(a) * 6.5);
          ctx.lineTo(ex + Math.cos(a) * 12.2, ey + Math.sin(a) * 12.2);
          ctx.stroke();
        }
        // Dark glossy button eye
        ctx.fillStyle = '#1e130c';
        ctx.beginPath();
        ctx.arc(ex, ey, 7.4, 0, Math.PI * 2);
        ctx.fill();
        // Specular catchlight
        ctx.fillStyle = '#fff8ec';
        ctx.beginPath();
        ctx.arc(ex - 2.3, ey - 2.4, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 2.4, ey + 1.8, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Front floppy felt ear (left side of head, with blanket stitches)
      ctx.save();
      ctx.translate(-22, -26);
      ctx.rotate(-0.35 + earWave);
      const earPts = [
        { x: 0, y: 0 },
        { x: -16, y: -14 },
        { x: -34, y: -8 },
        { x: -24, y: 12 },
        { x: -6, y: 11 },
      ];
      ctx.fillStyle = '#deb56a';
      this._traceSmoothClosed(ctx, earPts);
      ctx.fill();
      ctx.fillStyle = '#eacda0';
      ctx.beginPath();
      ctx.ellipse(-16, -1, 11, 5.5, 0.12, 0, Math.PI * 2);
      ctx.fill();
      T.drawBlanketStitch(ctx, earPts, 7, 3.6, '#533015', 1.35, true);
      ctx.restore();
    }

    // Thick, lush, 3D knitted wool coils wrapped around the giraffe's neck!
    _drawNeckScarfCoils(ctx, wraps, time, dragProgress, activeColorIdx) {
      if (!wraps || wraps.length === 0) return;

      // Show between 3 and 11 visibly stacked chunky coils growing taller with wrap count!
      const visibleCount = Math.min(11, Math.max(3, Math.floor(3 + (wraps.length - 3) * 0.22)));
      const startIdx = Math.max(0, wraps.length - visibleCount);

      ctx.save();
      // Slight elastic bounce on the coils when a wrap completes
      const popScale = 1 + Math.sin(this.coilPop * Math.PI) * 0.08;
      ctx.translate(8, -14);
      ctx.scale(popScale, 1 / Math.sqrt(popScale));

      for (let i = 0; i < visibleCount; i++) {
        const w = wraps[Math.min(wraps.length - 1, startIdx + i)];
        const col = M.YARN_COLORS[w.colorIdx];
        const accent = M.YARN_COLORS[w.accentIdx];

        // Stack coils organically from base of neck upward, slightly tilted like handmade wrapping
        const yPos = -i * 15.5;
        const tilt = (i % 2 === 0 ? 1 : -1) * 0.14 + Math.sin(i * 1.3) * 0.05;
        const rx = 54 + (visibleCount - i) * 1.8 + (w.isBold ? 4 : 0);
        const ry = 19 + (w.isBold ? 2.5 : 0);

        ctx.save();
        ctx.translate(0, yPos);
        ctx.rotate(tilt);

        // Deep ambient occlusion crease beneath each knitted coil
        ctx.fillStyle = 'rgba(34, 16, 8, 0.36)';
        ctx.beginPath();
        ctx.ellipse(0, 8, rx + 2, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Main chunky knit cylinder coil
        const grad = ctx.createLinearGradient(-rx, -ry, rx, ry);
        grad.addColorStop(0, col.dark);
        grad.addColorStop(0.28, col.light);
        grad.addColorStop(0.58, col.base);
        grad.addColorStop(1, col.dark);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(-rx, -ry * 0.86, rx * 2, ry * 1.72, ry * 0.86);
        ctx.fill();

        // Clip to coil to paint authentic chunky ribbed knit stitches & stripe bands!
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-rx, -ry * 0.86, rx * 2, ry * 1.72, ry * 0.86);
        ctx.clip();

        // Secondary stripe color segments around the coil (just like concept-muffler-v2.webp!)
        const stripeColors = [col, M.YARN_COLORS[1], accent, col];
        const segW = (rx * 2) / 4;
        for (let s = 0; s < 4; s++) {
          const sx = -rx + s * segW;
          const sc = stripeColors[(s + i) % stripeColors.length];
          const sg = ctx.createLinearGradient(sx, -ry, sx, ry);
          sg.addColorStop(0, sc.light);
          sg.addColorStop(0.55, sc.base);
          sg.addColorStop(1, sc.dark);
          ctx.fillStyle = sg;
          ctx.fillRect(sx, -ry, segW + 1, ry * 2);

          // Chunky knitted V-ribs inside each band
          const ribCount = w.isFine ? 6 : 4;
          const rStep = segW / ribCount;
          for (let r = 0; r < ribCount; r++) {
            const rxp = sx + (r + 0.5) * rStep;
            ctx.strokeStyle = 'rgba(30, 14, 6, 0.32)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(rxp - 2, -ry * 0.72);
            ctx.lineTo(rxp + 3, 0);
            ctx.lineTo(rxp - 2, ry * 0.72);
            ctx.stroke();

            ctx.strokeStyle = sc.stitch;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(rxp - 3, -ry * 0.72);
            ctx.lineTo(rxp + 2, 0);
            ctx.lineTo(rxp - 3, ry * 0.72);
            ctx.stroke();
          }

          // Polka dots on coil if wrap is DOTS
          if (w.patternType === M.PATTERNS.DOTS) {
            ctx.fillStyle = sc.contrast;
            ctx.beginPath();
            ctx.arc(sx + segW * 0.5, (s % 2 === 0 ? -1 : 1) * 3.5, 4.2, 0, Math.PI * 2);
            ctx.fill();
          } else if (w.patternType === M.PATTERNS.ZIGZAG) {
            ctx.strokeStyle = sc.contrast;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(sx + 2, -5);
            ctx.lineTo(sx + segW * 0.5, 5);
            ctx.lineTo(sx + segW - 2, -5);
            ctx.stroke();
          }
        }

        // Top rim highlight for 3D cylindrical volume
        const topRim = ctx.createLinearGradient(0, -ry, 0, ry);
        topRim.addColorStop(0, 'rgba(255, 246, 224, 0.34)');
        topRim.addColorStop(0.35, 'rgba(255, 246, 224, 0)');
        topRim.addColorStop(0.72, 'rgba(30, 14, 6, 0)');
        topRim.addColorStop(1, 'rgba(30, 14, 6, 0.38)');
        ctx.fillStyle = topRim;
        ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
        ctx.restore();

        ctx.restore();
      }

      // Live glowing wrapping yarn strand looping around the neck while player circles!
      if (dragProgress > 0.02) {
        const activeCol = M.YARN_COLORS[activeColorIdx % M.YARN_COLORS.length];
        const topY = -(visibleCount - 0.5) * 15.5;
        ctx.save();
        ctx.translate(0, topY);
        ctx.strokeStyle = activeCol.light;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const sweep = M.clamp(dragProgress, 0, 1) * Math.PI * 2;
        ctx.ellipse(0, 0, 62, 20, 0.06, -Math.PI * 0.5, -Math.PI * 0.5 + sweep);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    _traceSmoothClosed(ctx, pts) {
      if (pts.length < 3) return;
      ctx.beginPath();
      const firstMidX = (pts[pts.length - 1].x + pts[0].x) * 0.5;
      const firstMidY = (pts[pts.length - 1].y + pts[0].y) * 0.5;
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < pts.length; i++) {
        const next = pts[(i + 1) % pts.length];
        const mx = (pts[i].x + next.x) * 0.5;
        const my = (pts[i].y + next.y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.closePath();
    }
  }

  M.FeltGiraffe = FeltGiraffe;
})(window);
