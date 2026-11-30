(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  const Textures = {
    feltCanvas: null,
    feltPattern: null,
    snowFeltCanvas: null,
    snowFeltPattern: null,
    cabinBackdrop: null,
    pineSpriteBase: null,
    pineSpriteSnow: null,
    bokehSnowSprite: null,
    warmGlowSprite: null,
    initialized: false,

    init() {
      if (this.initialized) return;
      this.feltCanvas = this._createFeltTile(220, false);
      this.snowFeltCanvas = this._createFeltTile(220, true);
      const tmp = document.createElement('canvas').getContext('2d');
      this.feltPattern = tmp.createPattern(this.feltCanvas, 'repeat');
      this.snowFeltPattern = tmp.createPattern(this.snowFeltCanvas, 'repeat');

      // Pre-bake expensive procedural sprites ONCE for rock-solid 60fps on iPad Safari!
      this.bokehSnowSprite = this._createRadialSprite(48, 'rgba(255, 252, 246, 0.92)', 'rgba(255, 248, 238, 0)');
      this.warmGlowSprite = this._createRadialSprite(64, 'rgba(255, 240, 175, 0.95)', 'rgba(255, 196, 98, 0)');
      this.pineSpriteBase = this._createPineSprite(false);
      this.pineSpriteSnow = this._createPineSprite(true);
      this.cabinBackdrop = this._createCabinBackdrop();

      this.initialized = true;
    },

    _createRadialSprite(size, innerColor, outerColor) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const half = size * 0.5;
      const g = ctx.createRadialGradient(half, half, 1, half, half, half);
      g.addColorStop(0, innerColor);
      g.addColorStop(0.55, innerColor.replace(/[\d.]+\)$/, '0.35)'));
      g.addColorStop(1, outerColor);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      return c;
    },

    // Seamless wool-felt fiber texture tile (micro-strands + mottled grain)
    _createFeltTile(size, snowy) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const rng = M.seededRandom(snowy ? 99173 : 42197);

      for (let i = 0; i < 1500; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const r = 0.6 + rng() * 1.8;
        const bright = rng() > 0.48;
        ctx.fillStyle = snowy
          ? bright
            ? 'rgba(255, 252, 245, 0.14)'
            : 'rgba(182, 165, 146, 0.08)'
          : bright
          ? 'rgba(255, 245, 224, 0.085)'
          : 'rgba(54, 30, 16, 0.075)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.lineCap = 'round';
      for (let i = 0; i < 380; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const len = 5 + rng() * 11;
        const ang = rng() * Math.PI * 2;
        const curve = (rng() - 0.5) * 6;
        const bright = rng() > 0.5;
        ctx.strokeStyle = snowy
          ? bright
            ? 'rgba(255, 255, 255, 0.22)'
            : 'rgba(168, 152, 134, 0.11)'
          : bright
          ? 'rgba(255, 244, 222, 0.12)'
          : 'rgba(62, 34, 18, 0.10)';
        ctx.lineWidth = 0.6 + rng() * 0.7;

        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const sx = x + ox * size;
            const sy = y + oy * size;
            if (sx < -20 || sx > size + 20 || sy < -20 || sy > size + 20) continue;
            const ex = sx + Math.cos(ang) * len;
            const ey = sy + Math.sin(ang) * len;
            const mx = (sx + ex) * 0.5 - Math.sin(ang) * curve;
            const my = (sy + ey) * 0.5 + Math.cos(ang) * curve;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.quadraticCurveTo(mx, my, ex, ey);
            ctx.stroke();
          }
        }
      }

      return c;
    },

    // Pre-bake handcrafted felt pine tree sprite (zero per-frame clip/pattern cost!)
    _createPineSprite(withSnow) {
      const w = 128;
      const h = 172;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      const cx = w * 0.5;
      const baseY = h - 18;

      ctx.save();
      ctx.translate(cx, baseY);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(38, 24, 14, 0.26)';
      ctx.beginPath();
      ctx.ellipse(2, 4, 34, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Felt wood trunk
      ctx.fillStyle = '#654026';
      ctx.beginPath();
      ctx.roundRect(-8, -24, 16, 28, 4);
      ctx.fill();

      const tiers = [
        { yTop: -76, yBot: -18, halfW: 41 },
        { yTop: -108, yBot: -50, halfW: 32 },
        { yTop: -138, yBot: -84, halfW: 22 },
      ];

      for (let t = 0; t < tiers.length; t++) {
        const tier = tiers[t];
        const g = ctx.createLinearGradient(-tier.halfW, tier.yTop, tier.halfW, tier.yBot);
        g.addColorStop(0, '#6f8d5b');
        g.addColorStop(0.5, '#526e47');
        g.addColorStop(1, '#364d31');

        const pts = [
          { x: 0, y: tier.yTop },
          { x: tier.halfW * 0.56, y: (tier.yTop + tier.yBot) * 0.52 },
          { x: tier.halfW, y: tier.yBot - 2 },
          { x: tier.halfW * 0.42, y: tier.yBot + 5 },
          { x: 0, y: tier.yBot + 2 },
          { x: -tier.halfW * 0.42, y: tier.yBot + 5 },
          { x: -tier.halfW, y: tier.yBot - 2 },
          { x: -tier.halfW * 0.56, y: (tier.yTop + tier.yBot) * 0.52 },
        ];

        ctx.save();
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1];
          const cur = pts[i];
          ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
        }
        ctx.closePath();
        ctx.fill();

        ctx.clip();
        ctx.fillStyle = this.feltPattern;
        ctx.fillRect(-tier.halfW - 5, tier.yTop - 5, tier.halfW * 2 + 10, tier.yBot - tier.yTop + 16);

        if (withSnow) {
          ctx.fillStyle = 'rgba(248, 243, 234, 0.86)';
          ctx.beginPath();
          ctx.moveTo(0, tier.yTop - 2);
          ctx.lineTo(tier.halfW * 0.78, tier.yTop + (tier.yBot - tier.yTop) * 0.52);
          ctx.quadraticCurveTo(
            0,
            tier.yTop + (tier.yBot - tier.yTop) * 0.34,
            -tier.halfW * 0.78,
            tier.yTop + (tier.yBot - tier.yTop) * 0.52
          );
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        this.drawRunningStitch(ctx, [...pts, pts[0]], 9, 4.5, 'rgba(34, 52, 28, 0.58)', 1.5);
      }

      // Embroidered miniature beads on tree
      const beadCols = ['#e8c67a', '#d6554b', '#f4ead6', '#6ca9ba'];
      const ornaments = [
        [-14, -36],
        [15, -34],
        [0, -48],
        [-12, -72],
        [11, -68],
        [-4, -102],
        [8, -96],
      ];
      for (let i = 0; i < ornaments.length; i++) {
        const [ox, oy] = ornaments[i];
        ctx.fillStyle = beadCols[i % beadCols.length];
        ctx.beginPath();
        ctx.arc(ox, oy, 2.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return c;
    },

    // Pre-rendered cozy log cabin wall, wooden shelf alcove, draped knitted shawl, frosted window & mug!
    _createCabinBackdrop() {
      const w = 1480;
      const h = 580;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      const rng = M.seededRandom(7731);

      // 1. Left log cabin wall (x = 0 .. 830)
      const wallW = 830;
      const wallGrad = ctx.createLinearGradient(0, 0, wallW, 560);
      wallGrad.addColorStop(0, '#5a3925');
      wallGrad.addColorStop(0.55, '#764d32');
      wallGrad.addColorStop(1, '#4c2f1e');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, wallW, 560);

      const logH = 74;
      for (let row = 0; row < 8; row++) {
        const y0 = row * logH - 8;
        const logGrad = ctx.createLinearGradient(0, y0, 0, y0 + logH);
        logGrad.addColorStop(0, '#6a432a');
        logGrad.addColorStop(0.26, '#9d6c47');
        logGrad.addColorStop(0.58, '#855737');
        logGrad.addColorStop(0.88, '#4e2f1d');
        logGrad.addColorStop(1, '#321c10');

        ctx.fillStyle = logGrad;
        ctx.beginPath();
        ctx.roundRect(-10, y0 + 2, wallW + 10, logH - 4, 24);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-10, y0 + 2, wallW + 10, logH - 4, 24);
        ctx.clip();
        ctx.fillStyle = this.feltPattern;
        ctx.fillRect(0, y0, wallW, logH);

        ctx.strokeStyle = 'rgba(48, 25, 12, 0.18)';
        ctx.lineWidth = 1.5;
        for (let g = 0; g < 3; g++) {
          const gy = y0 + 18 + g * 18 + (rng() - 0.5) * 6;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(260, gy + (rng() - 0.5) * 14, 560, gy + (rng() - 0.5) * 14, wallW, gy);
          ctx.stroke();
        }

        const seamX = row % 2 === 0 ? [125, 445, 710] : [265, 585];
        for (const sx of seamX) {
          ctx.strokeStyle = 'rgba(42, 22, 11, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, y0 + 6);
          ctx.lineTo(sx, y0 + logH - 6);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(54, 29, 15, 0.65)';
          ctx.lineWidth = 2.2;
          for (let sy = y0 + 12; sy < y0 + logH - 10; sy += 11) {
            ctx.beginPath();
            ctx.moveTo(sx - 6, sy);
            ctx.lineTo(sx + 6, sy + 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 2. Warm cozy amber-lit shelf alcove between log wall and window (x = 760 .. 1045)
      const alcoveGrad = ctx.createLinearGradient(760, 0, 1050, 320);
      alcoveGrad.addColorStop(0, '#6a4126');
      alcoveGrad.addColorStop(0.5, '#9d6a3e');
      alcoveGrad.addColorStop(1, '#784c2c');
      ctx.fillStyle = alcoveGrad;
      ctx.fillRect(760, 0, 290, 480);
      ctx.fillStyle = this.feltPattern;
      ctx.fillRect(760, 0, 290, 480);

      // Warm cozy golden lamp glow inside the cabin shelf alcove (from concept-muffler-v2.webp!)
      const lampGlow = ctx.createRadialGradient(910, 125, 16, 910, 145, 185);
      lampGlow.addColorStop(0, 'rgba(255, 224, 152, 0.62)');
      lampGlow.addColorStop(0.55, 'rgba(232, 162, 86, 0.25)');
      lampGlow.addColorStop(1, 'rgba(232, 162, 86, 0)');
      ctx.fillStyle = lampGlow;
      ctx.fillRect(760, 0, 290, 360);

      // Wooden shelf plank inside the alcove holding handmade jars & orange yarn spool!
      ctx.fillStyle = '#5e381f';
      ctx.beginPath();
      ctx.roundRect(790, 212, 240, 18, 6);
      ctx.fill();
      // Ceramic jar on shelf
      ctx.fillStyle = '#c89b74';
      ctx.beginPath();
      ctx.roundRect(822, 132, 62, 82, 16);
      ctx.fill();
      ctx.fillStyle = '#8b5734';
      ctx.beginPath();
      ctx.roundRect(818, 124, 70, 17, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 42, 22, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(826, 164);
      ctx.lineTo(880, 164);
      ctx.moveTo(826, 182);
      ctx.lineTo(880, 182);
      ctx.stroke();
      // Cozy warm orange felt yarn ball sitting on shelf
      ctx.fillStyle = '#c95e2c';
      ctx.beginPath();
      ctx.arc(932, 190, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 232, 186, 0.28)';
      ctx.beginPath();
      ctx.arc(926, 183, 8, 0, Math.PI * 2);
      ctx.fill();

      // Cabin vertical timber pillar (left edge of alcove)
      const pillarGrad = ctx.createLinearGradient(744, 0, 816, 0);
      pillarGrad.addColorStop(0, '#5a3822');
      pillarGrad.addColorStop(0.45, '#8f5e3b');
      pillarGrad.addColorStop(1, '#4a2b18');
      ctx.fillStyle = pillarGrad;
      ctx.fillRect(744, 0, 68, 495);
      ctx.fillStyle = this.feltPattern;
      ctx.fillRect(744, 0, 68, 495);

      // 3. Winter Window Frame on x = 1045 .. 1420 (live snowy sky shines through the glass!)
      ctx.fillStyle = '#7c4e2f';
      ctx.fillRect(1038, 0, 388, 30); // Top frame
      ctx.fillRect(1036, 0, 32, 310); // Left window post
      ctx.fillRect(1380, 0, 44, 425); // Right window post
      // Soft window mullion bar
      ctx.fillStyle = 'rgba(130, 86, 54, 0.72)';
      ctx.fillRect(1214, 24, 16, 276);
      ctx.fillRect(1062, 152, 320, 12);

      // Soft frosted snowy sill snowdrift on outside edge of window
      ctx.fillStyle = 'rgba(244, 240, 234, 0.78)';
      ctx.beginPath();
      ctx.moveTo(1068, 294);
      ctx.quadraticCurveTo(1160, 272, 1245, 286);
      ctx.quadraticCurveTo(1320, 270, 1380, 294);
      ctx.closePath();
      ctx.fill();

      // 4. Warm Wooden Cabin Bench / Window Sill extending from x = 755 .. 1430
      const sillGrad = ctx.createLinearGradient(0, 292, 0, 470);
      sillGrad.addColorStop(0, '#ab784e');
      sillGrad.addColorStop(0.28, '#875836');
      sillGrad.addColorStop(1, '#4b2d1a');
      ctx.fillStyle = sillGrad;
      ctx.beginPath();
      ctx.roundRect(755, 292, 675, 178, 12);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(755, 292, 675, 178, 12);
      ctx.clip();
      ctx.fillStyle = this.feltPattern;
      ctx.fillRect(755, 292, 675, 178);
      ctx.restore();

      // 5. Cozy Draped Knitted Beige Shawl/Blanket flowing organically over the bench!
      ctx.save();
      const bx = 852;
      const by = 248;
      const blanketGrad = ctx.createLinearGradient(bx, by, bx, by + 235);
      blanketGrad.addColorStop(0, '#dcb994');
      blanketGrad.addColorStop(0.45, '#be956e');
      blanketGrad.addColorStop(1, '#7c583c');
      ctx.fillStyle = blanketGrad;
      ctx.beginPath();
      ctx.moveTo(bx + 16, by + 22);
      ctx.bezierCurveTo(bx + 62, by - 14, bx + 148, by - 8, bx + 194, by + 24);
      ctx.bezierCurveTo(bx + 216, by + 100, bx + 200, by + 185, bx + 184, by + 230);
      ctx.lineTo(bx + 6, by + 226);
      ctx.bezierCurveTo(bx - 16, by + 150, bx - 2, by + 76, bx + 16, by + 22);
      ctx.closePath();
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = this.feltPattern;
      ctx.fillRect(bx - 20, by - 20, 250, 260);
      // Soft knitted vertical cable folds
      ctx.strokeStyle = 'rgba(72, 44, 24, 0.26)';
      ctx.lineWidth = 4.5;
      for (let f = 0; f < 5; f++) {
        const fx = bx + 28 + f * 35;
        ctx.beginPath();
        ctx.moveTo(fx, by + 4);
        ctx.quadraticCurveTo(fx - 12, by + 112, fx + 4, by + 228);
        ctx.stroke();
      }
      ctx.restore();

      // 6. Cream handmade ceramic mug sitting on the sunlit windowsill (steam animated live!)
      this._drawCeramicMug(ctx, 1178, 255);

      return c;
    },

    _drawCeramicMug(ctx, x, y) {
      ctx.save();
      ctx.fillStyle = 'rgba(42, 22, 12, 0.34)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 48, 42, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#dfd0b8';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(x + 34, y + 10, 17, -Math.PI * 0.45, Math.PI * 0.48);
      ctx.stroke();
      ctx.strokeStyle = '#b49e80';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + 34, y + 10, 17, Math.PI * 0.05, Math.PI * 0.48);
      ctx.stroke();

      const mugGrad = ctx.createLinearGradient(x - 35, y, x + 35, y);
      mugGrad.addColorStop(0, '#c9b79c');
      mugGrad.addColorStop(0.35, '#efe4d1');
      mugGrad.addColorStop(0.78, '#dfd0b8');
      mugGrad.addColorStop(1, '#aa967a');
      ctx.fillStyle = mugGrad;
      ctx.beginPath();
      ctx.roundRect(x - 34, y - 28, 68, 74, [10, 10, 18, 18]);
      ctx.fill();

      ctx.fillStyle = '#f6eedf';
      ctx.beginPath();
      ctx.ellipse(x, y - 26, 33, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6c422a';
      ctx.beginPath();
      ctx.ellipse(x, y - 25, 26, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(110, 78, 52, 0.32)';
      const dots = [
        [-14, -4],
        [8, 6],
        [-20, 20],
        [15, 24],
        [-2, 14],
        [19, -8],
      ];
      for (const [dx, dy] of dots) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawRunningStitch(ctx, pts, step, dashLen, color, lineWidth) {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = color || '#4b2d18';
      ctx.lineWidth = lineWidth || 1.9;
      ctx.lineCap = 'round';

      let carry = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const seg = Math.hypot(dx, dy);
        if (seg < 0.001) continue;
        const ux = dx / seg;
        const uy = dy / seg;
        let d = carry;
        while (d < seg) {
          const d2 = Math.min(seg, d + dashLen);
          ctx.beginPath();
          ctx.moveTo(a.x + ux * d, a.y + uy * d);
          ctx.lineTo(a.x + ux * d2, a.y + uy * d2);
          ctx.stroke();
          d += step;
        }
        carry = d - seg;
      }
      ctx.restore();
    },

    drawBlanketStitch(ctx, pts, step, tickLen, color, lineWidth, closed) {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = color || '#452815';
      ctx.lineWidth = lineWidth || 1.75;
      ctx.lineCap = 'round';

      const count = closed ? pts.length : pts.length - 1;
      let carry = step * 0.4;
      for (let i = 0; i < count; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const seg = Math.hypot(dx, dy);
        if (seg < 0.001) continue;
        const ux = dx / seg;
        const uy = dy / seg;
        const nx = -uy;
        const ny = ux;
        let d = carry;
        while (d < seg) {
          const px = a.x + ux * d;
          const py = a.y + uy * d;
          ctx.beginPath();
          ctx.moveTo(px - nx * tickLen * 0.45, py - ny * tickLen * 0.45);
          ctx.lineTo(px + nx * tickLen * 0.55, py + ny * tickLen * 0.55);
          ctx.stroke();
          d += step;
        }
        carry = d - seg;
      }
      ctx.restore();
    },

    drawYarnBall(ctx, x, y, r, colorObj, patternType, wobble, isSelected) {
      ctx.save();
      ctx.translate(x, y);
      if (wobble) {
        const sx = 1 + Math.sin(wobble) * 0.045;
        const sy = 1 - Math.sin(wobble) * 0.045;
        ctx.scale(sx, sy);
      }

      if (isSelected && this.warmGlowSprite) {
        const gs = r * 3.1;
        ctx.globalAlpha = 0.65;
        ctx.drawImage(this.warmGlowSprite, -gs * 0.5, -gs * 0.5, gs, gs);
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = 'rgba(34, 18, 10, 0.34)';
      ctx.beginPath();
      ctx.ellipse(2, r * 0.88, r * 0.92, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.12, 0, 0, r * 1.08);
      grad.addColorStop(0, colorObj.light);
      grad.addColorStop(0.55, colorObj.base);
      grad.addColorStop(1, colorObj.dark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();

      const bundles = [
        { ang: -0.55, spread: 0.72, count: 5, col: colorObj.dark, alpha: 0.42 },
        { ang: 0.48, spread: 0.78, count: 6, col: colorObj.light, alpha: 0.54 },
        { ang: -0.05, spread: 0.65, count: 4, col: colorObj.stitch, alpha: 0.36 },
      ];
      ctx.lineCap = 'round';
      for (const b of bundles) {
        ctx.save();
        ctx.rotate(b.ang);
        for (let i = 0; i < b.count; i++) {
          const t = (i / (b.count - 1)) * 2 - 1;
          const offset = t * r * b.spread;
          ctx.strokeStyle = 'rgba(30, 14, 8, 0.20)';
          ctx.lineWidth = Math.max(1.5, r * 0.13);
          ctx.beginPath();
          ctx.moveTo(-r * 1.15, offset + 1.4);
          ctx.quadraticCurveTo(0, offset + r * 0.28 * t + 1.4, r * 1.15, offset + 1.4);
          ctx.stroke();

          ctx.strokeStyle = b.col;
          ctx.globalAlpha = b.alpha;
          ctx.lineWidth = Math.max(1.3, r * 0.11);
          ctx.beginPath();
          ctx.moveTo(-r * 1.15, offset);
          ctx.quadraticCurveTo(0, offset + r * 0.28 * t, r * 1.15, offset);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      if (patternType === M.PATTERNS.DOTS) {
        const dotCoords = [
          [-0.38, -0.25],
          [0.12, -0.42],
          [0.44, -0.02],
          [-0.08, 0.12],
          [-0.42, 0.34],
          [0.24, 0.42],
        ];
        for (const [dx, dy] of dotCoords) {
          ctx.fillStyle = 'rgba(40, 20, 12, 0.25)';
          ctx.beginPath();
          ctx.arc(dx * r + 1, dy * r + 1.5, r * 0.135, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = colorObj.contrast;
          ctx.beginPath();
          ctx.arc(dx * r, dy * r, r * 0.13, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (patternType === M.PATTERNS.ZIGZAG) {
        ctx.strokeStyle = colorObj.contrast;
        ctx.lineWidth = Math.max(2, r * 0.14);
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) {
          const px = i * r * 0.34;
          const py = (i % 2 === 0 ? -1 : 1) * r * 0.16;
          if (i === -3) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      const hl = ctx.createRadialGradient(-r * 0.36, -r * 0.38, 1, -r * 0.36, -r * 0.38, r * 0.72);
      hl.addColorStop(0, 'rgba(255, 248, 232, 0.30)');
      hl.addColorStop(1, 'rgba(255, 248, 232, 0)');
      ctx.fillStyle = hl;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();

      if (isSelected) {
        ctx.strokeStyle = colorObj.light;
        ctx.lineWidth = Math.max(2.6, r * 0.15);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(r * 0.55, r * 0.55);
        ctx.bezierCurveTo(r * 1.15, r * 0.8, r * 0.9, r * 1.35, r * 1.45, r * 1.15);
        ctx.stroke();
      }

      ctx.restore();
    },

    // Ultra-fast cached miniature felt pine tree (blits pre-baked felt sprite + live twinkling fairy lights!)
    drawMiniPineTree(ctx, x, y, scale, snowAmount, fairyGlow, seed, time) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      const sway = Math.sin((time || 0) * 1.1 + seed) * 0.018;
      ctx.rotate(sway);

      const sprite = snowAmount > 0.45 ? this.pineSpriteSnow : this.pineSpriteBase;
      if (sprite) {
        ctx.drawImage(sprite, -sprite.width * 0.5, -(sprite.height - 18));
      }

      if (fairyGlow > 0.05 && this.warmGlowSprite) {
        const ornaments = [
          [-14, -36],
          [15, -34],
          [0, -48],
          [-12, -72],
          [11, -68],
          [-4, -102],
          [8, -96],
        ];
        for (let i = 0; i < ornaments.length; i++) {
          const [ox, oy] = ornaments[i];
          const twinkle = 0.58 + 0.42 * Math.sin((time || 0) * 3.4 + seed + i * 1.7);
          const sz = (14 + fairyGlow * 14) * twinkle;
          ctx.globalAlpha = fairyGlow * twinkle;
          ctx.drawImage(this.warmGlowSprite, ox - sz * 0.5, oy - sz * 0.5, sz, sz);
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    },

    drawPinecone(ctx, x, y, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(38, 22, 12, 0.28)';
      ctx.beginPath();
      ctx.ellipse(1, 3, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const rows = [
        { y: -4, count: 3, w: 8 },
        { y: -11, count: 4, w: 7.5 },
        { y: -18, count: 3, w: 7 },
        { y: -25, count: 2, w: 6.5 },
        { y: -31, count: 1, w: 6 },
      ];
      for (const row of rows) {
        for (let i = 0; i < row.count; i++) {
          const ox = (i - (row.count - 1) * 0.5) * (row.w * 1.25);
          ctx.fillStyle = '#8b7152';
          ctx.beginPath();
          ctx.ellipse(ox, row.y, row.w * 0.68, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ddd0b7';
          ctx.beginPath();
          ctx.ellipse(ox, row.y - 2.2, row.w * 0.5, 2.6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    },

    drawEmbroideredFlower(ctx, x, y, scale, petalColor, centerColor, bloom) {
      if (bloom <= 0.02) return;
      ctx.save();
      ctx.translate(x, y);
      const s = scale * M.smoothstep(bloom);
      ctx.scale(s, s);

      ctx.strokeStyle = '#3f5a34';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(-7, -3);
      ctx.moveTo(0, 2);
      ctx.lineTo(7, -2);
      ctx.stroke();

      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI * 0.5;
        ctx.fillStyle = petalColor;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 4.5, Math.sin(a) * 4.5 - 3, 3.2, 2.1, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = centerColor || '#f2d06b';
      ctx.beginPath();
      ctx.arc(0, -3, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    },
  };

  M.Textures = Textures;
})(window);
