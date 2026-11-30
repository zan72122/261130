(function () {
  'use strict';
  const AWA = (window.AWA = window.AWA || {});

  class SentoRoom {
    constructor() {
      this.bgCanvas = document.createElement('canvas');
      this.bgCanvas.width = AWA.VW;
      this.bgCanvas.height = AWA.VH;

      this.tubBackCanvas = document.createElement('canvas');
      this.tubBackCanvas.width = AWA.VW;
      this.tubBackCanvas.height = AWA.VH;

      this.tubFrontCanvas = document.createElement('canvas');
      this.tubFrontCanvas.width = AWA.VW;
      this.tubFrontCanvas.height = AWA.VH;

      this.frameCanvas = document.createElement('canvas');
      this.frameCanvas.width = AWA.VW;
      this.frameCanvas.height = AWA.VH;

      this.bottleCanvas = this._renderMilkBottleSprite();
      this.steamRibbons = this._initSteamRibbons();
      this.stars = this._initStars();
      this.clouds = this._initClouds();

      // Dynamic interactive states
      this.saunaOpen = 0; // 0 = closed, 1 = wide open
      this.saunaTarget = 0;
      this.saunaBurst = 0;
      this.faucetBounce = 0;
      this.faucetWaterTimer = 0;
      this.lanternSway = 0;
      this.lanternKick = 0;
      this.milkCount = 0;
      this.milkBounce = [0, 0, 0, 0, 0, 0];

      // Banda-san silhouette (shadow puppet behind right frosted window)
      this.banda = {
        active: false,
        progress: 0,
        deliveringBottle: false,
        delivered: false,
      };

      // Pre-render all intricate static mosaic layers once for locked 60fps
      this._buildBackground();
      this._buildBathtub();
      this._buildOuterMosaicFrame();
    }

    _initStars() {
      const rng = AWA.createRNG(7701);
      const list = [];
      for (let i = 0; i < 36; i++) {
        list.push({
          x: 428 + rng() * 604,
          y: 36 + rng() * 108,
          r: 1.2 + rng() * 1.9,
          phase: rng() * Math.PI * 2,
          speed: 1.4 + rng() * 2.4,
        });
      }
      return list;
    }

    _initClouds() {
      return [
        { x: 470, y: 84, w: 120, h: 28, speed: 4.5 },
        { x: 740, y: 68, w: 155, h: 32, speed: 3.4 },
        { x: 960, y: 95, w: 115, h: 26, speed: 5.2 },
      ];
    }

    _initSteamRibbons() {
      // Iconic swirling mosaic-tiled steam ribbons (especially the tall column right of Mt. Fuji)
      return [
        { baseX: 1110, baseY: 465, height: 430, amp: 44, freq: 0.022, width: 42, speed: 0.9, main: true, phase: 0.2 },
        { baseX: 1138, baseY: 475, height: 390, amp: 34, freq: 0.026, width: 28, speed: 1.15, main: true, phase: 2.1 },
        { baseX: 730, baseY: 505, height: 220, amp: 26, freq: 0.028, width: 26, speed: 0.75, main: false, phase: 1.0 },
        { baseX: 880, baseY: 495, height: 250, amp: 30, freq: 0.024, width: 30, speed: 0.85, main: false, phase: 3.4 },
        { baseX: 1015, baseY: 500, height: 215, amp: 24, freq: 0.03, width: 22, speed: 0.95, main: false, phase: 4.9 },
        { baseX: 605, baseY: 515, height: 180, amp: 20, freq: 0.032, width: 20, speed: 0.7, main: false, phase: 2.7 },
        { baseX: 1255, baseY: 525, height: 195, amp: 22, freq: 0.027, width: 22, speed: 0.8, main: false, phase: 5.5 },
      ];
    }

    // Checkered Showa mosaic pattern helper (teal, cream, rust clusters like concept-awa-v2.webp)
    _sentoWallColor(c, r, cols, rows, rng, style) {
      const P = AWA.PAL;
      if (style === 'alcove') {
        // Warm cream & amber mosaic behind lantern
        const n = rng();
        if (n < 0.48) return P.cream;
        if (n < 0.72) return P.creamWarm;
        if (n < 0.86) return P.creamDark;
        if (n < 0.94) return P.ochre;
        return P.rustBright;
      }
      // Classic Showa teal band at top, cream with checkered teal/rust pixel clusters below
      if (r < 3) {
        return (c + r) % 2 === 0 ? P.tealDark : P.tealMid;
      }
      if (r === 3) {
        return c % 3 === 0 ? P.cream : P.tealLight;
      }
      // Repeating 6x6 checkered diamond/square motifs
      const mc = c % 6;
      const mr = (r - 4) % 7;
      const block = Math.floor(c / 6) + Math.floor((r - 4) / 7);
      if (mc >= 1 && mc <= 3 && mr >= 1 && mr <= 3) {
        if ((mc + mr) % 2 === 0) {
          if (block % 3 === 0) return P.tealDark;
          if (block % 3 === 1) return (mc === 2 && mr === 2) ? P.rust : P.tealMid;
          return (mc === 2 || mr === 2) ? P.rustBright : P.creamWarm;
        }
        return P.creamBright;
      }
      const n = rng();
      if (n < 0.56) return P.cream;
      if (n < 0.78) return P.creamWarm;
      if (n < 0.90) return P.tealFrost;
      if (n < 0.96) return P.tealLight;
      return P.rust;
    }

    _buildBackground() {
      const ctx = this.bgCanvas.getContext('2d');
      const rng = AWA.createRNG(261130);
      const P = AWA.PAL;

      // Base espresso grout fill
      ctx.fillStyle = P.grout;
      ctx.fillRect(0, 0, AWA.VW, AWA.VH);

      // 1. Back wall mosaic base (behind window, Fuji mural, sauna)
      AWA.drawMosaicRect(ctx, 250, 20, 1020, 670, 22, 22, (c, r, cols, rows, rFn) => {
        if (r < 8) {
          const n = rFn();
          if (n < 0.52) return P.cream;
          if (n < 0.8) return P.creamWarm;
          return n < 0.92 ? P.creamDark : P.ochre;
        }
        return this._sentoWallColor(c, r - 8, cols, rows, rFn, 'sento');
      }, rng, { gap: 1.5 });

      // 2. Left angled perspective wall (x: 36..270)
      this._drawPerspectiveWall(ctx, 36, 260, 28, 220, 26, 205, 810, 690, 11, 30, rng, 'left');

      // 3. Upper-left lantern alcove (warm cream/ochre mosaic)
      AWA.drawMosaicRect(ctx, 260, 26, 138, 178, 21, 21, (c, r, cols, rows, rFn) => {
        return this._sentoWallColor(c, r, cols, rows, rFn, 'alcove');
      }, rng, { gap: 1.5 });

      // 4. Right angled perspective wall (x: 1212..1566)
      this._drawPerspectiveWall(ctx, 1212, 1566, 26, 205, 22, 196, 684, 815, 16, 30, rng, 'right');

      // 5. Perspective mosaic tile floor (y: 656..878)
      this._drawPerspectiveFloor(ctx, rng);

      // 6. Ceiling wooden beams & trim
      this._drawWoodBeam(ctx, 28, 0, 1544, 30, true, rng);
      this._drawWoodBeam(ctx, 252, 24, 18, 668, false, rng); // Left back corner post
      this._drawWoodBeam(ctx, 392, 24, 20, 650, false, rng); // Left Fuji post
      this._drawWoodBeam(ctx, 1200, 24, 20, 666, false, rng); // Right back corner post
      this._drawWoodBeam(ctx, 392, 180, 828, 18, true, rng); // Mid beam below window
      this._drawWoodBeam(ctx, 258, 198, 138, 14, true, rng); // Left alcove rail

      // 7. Mt. Fuji Mosaic Tile Mural (x: 412..1056, y: 198..474)
      this._drawFujiMural(ctx, 412, 198, 644, 276, rng);

      // 8. Wood frame around Mt. Fuji mural
      this._drawWoodBeam(ctx, 408, 194, 652, 12, true, rng);
      this._drawWoodBeam(ctx, 408, 466, 652, 14, true, rng);
      this._drawWoodBeam(ctx, 1052, 194, 16, 286, false, rng);

      // 9. Back wall dado tiles below Fuji mural (behind tub)
      AWA.drawMosaicRect(ctx, 412, 480, 644, 180, 20, 20, (c, r, cols, rows, rFn) => {
        if (r === 0) return P.tealDeep;
        const n = rFn();
        if (n < 0.35) return P.tealMid;
        if (n < 0.62) return P.tealLight;
        if (n < 0.85) return P.cream;
        return P.creamWarm;
      }, rng, { gap: 1.4 });

      // 10. Right-side wooden shelving unit & bath crate (matching concept-awa-v2.webp)
      this._drawRightShelvingUnit(ctx, rng);

      // 11. Small wooden stools (back-right & foreground-right)
      this._drawWoodenStool(ctx, 1206, 446, 0.82, rng);
      this._drawRoundStool(ctx, 1468, 704, rng);

      // 12. 3-Pane window static wooden outer casing (glass sky drawn dynamically each frame)
      this._drawWoodBeam(ctx, 412, 22, 642, 14, true, rng);
      this._drawWoodBeam(ctx, 412, 174, 642, 12, true, rng);
      this._drawWoodBeam(ctx, 412, 22, 14, 162, false, rng);
      this._drawWoodBeam(ctx, 1040, 22, 14, 162, false, rng);
    }

    _drawPerspectiveWall(ctx, x0, x1, top0, top1, mid0, mid1, bot0, bot1, cols, rows, rng, side) {
      const P = AWA.PAL;
      for (let r = 0; r < rows; r++) {
        const v0 = r / rows;
        const v1 = (r + 1) / rows;
        for (let c = 0; c < cols; c++) {
          const u0 = c / cols;
          const u1 = (c + 1) / cols;

          const lx0 = AWA.lerp(x0, x1, u0);
          const lx1 = AWA.lerp(x0, x1, u1);

          // Perspective slant: left wall tapers inward toward x1; right wall tapers outward from x0
          const topY0 = side === 'left' ? AWA.lerp(top0 - 24, top0 + 4, u0) : AWA.lerp(top0 + 4, top0 - 24, u0);
          const topY1 = side === 'left' ? AWA.lerp(top0 - 24, top0 + 4, u1) : AWA.lerp(top0 + 4, top0 - 24, u1);
          const botY0 = side === 'left' ? AWA.lerp(bot0, bot1, u0) : AWA.lerp(bot0, bot1, u0);
          const botY1 = side === 'left' ? AWA.lerp(bot0, bot1, u1) : AWA.lerp(bot0, bot1, u1);

          const p0 = [lx0, AWA.lerp(topY0, botY0, v0)];
          const p1 = [lx1, AWA.lerp(topY1, botY1, v0)];
          const p2 = [lx1, AWA.lerp(topY1, botY1, v1)];
          const p3 = [lx0, AWA.lerp(topY0, botY0, v1)];

          let color;
          if (r < 6 && side === 'left') {
            color = this._sentoWallColor(c, r, cols, rows, rng, 'alcove');
          } else {
            color = this._sentoWallColor(c, r - 6, cols, rows, rng, 'sento');
          }
          // Subtle depth shading toward back corners
          const depthDark = side === 'left' ? u0 * 14 : (1 - u0) * 14;
          const shaded = color.startsWith('#') ? AWA.shadeHex(color, -depthDark) : color;
          AWA.drawQuadTessera(ctx, p0, p1, p2, p3, shaded, rng, 1.5);
        }
      }

      // Horizontal wood dado trim along side wall
      ctx.strokeStyle = P.woodDark;
      ctx.lineWidth = 10;
      ctx.beginPath();
      if (side === 'left') {
        ctx.moveTo(x0, 150);
        ctx.lineTo(x1, 206);
      } else {
        ctx.moveTo(x0, 204);
        ctx.lineTo(x1, 140);
      }
      ctx.stroke();
      ctx.strokeStyle = P.woodLight;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    _drawPerspectiveFloor(ctx, rng) {
      const P = AWA.PAL;
      const rows = 11;
      const cols = 42;
      const yTop = 668;
      const yBot = 876;

      for (let r = 0; r < rows; r++) {
        // Non-linear perspective depth spacing
        const t0 = Math.pow(r / rows, 1.25);
        const t1 = Math.pow((r + 1) / rows, 1.25);
        const fy0 = AWA.lerp(yTop, yBot, t0);
        const fy1 = AWA.lerp(yTop, yBot, t1);

        const xLeft0 = AWA.lerp(240, 18, t0);
        const xRight0 = AWA.lerp(1360, 1582, t0);
        const xLeft1 = AWA.lerp(240, 18, t1);
        const xRight1 = AWA.lerp(1360, 1582, t1);

        for (let c = 0; c < cols; c++) {
          const u0 = c / cols;
          const u1 = (c + 1) / cols;

          const p0 = [AWA.lerp(xLeft0, xRight0, u0), fy0];
          const p1 = [AWA.lerp(xLeft0, xRight0, u1), fy0];
          const p2 = [AWA.lerp(xLeft1, xRight1, u1), fy1];
          const p3 = [AWA.lerp(xLeft1, xRight1, u0), fy1];

          // Showa retro checkered floor tile pattern (cream base + teal & rust accents)
          const n = rng();
          let col;
          if ((c + r) % 7 === 0) {
            col = P.tealMid;
          } else if ((c * 3 + r * 2) % 11 === 0) {
            col = P.rustBright;
          } else if ((c + r) % 2 === 0) {
            col = n < 0.72 ? P.cream : P.creamWarm;
          } else {
            col = n < 0.6 ? P.creamBright : n < 0.88 ? P.tealFrost : P.ochre;
          }

          // Slightly darker in back under tub shadow
          const shade = (1 - t0) * -18;
          AWA.drawQuadTessera(ctx, p0, p1, p2, p3, AWA.shadeHex(col, shade), rng, 1.5);
        }
      }
    }

    _drawWoodBeam(ctx, x, y, w, h, horizontal, rng) {
      const P = AWA.PAL;
      const grad = horizontal
        ? ctx.createLinearGradient(x, y, x, y + h)
        : ctx.createLinearGradient(x, y, x + w, y);
      grad.addColorStop(0, P.woodLight);
      grad.addColorStop(0.45, P.woodMid);
      grad.addColorStop(1, P.woodDark);

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Subtle mosaic woodgrain tessellation strokes
      ctx.strokeStyle = 'rgba(36, 18, 10, 0.35)';
      ctx.lineWidth = 1.2;
      const lines = horizontal ? Math.max(2, Math.floor(h / 5)) : Math.max(2, Math.floor(w / 5));
      for (let i = 1; i < lines; i++) {
        ctx.beginPath();
        if (horizontal) {
          const ly = y + (i / lines) * h + (rng() - 0.5) * 1.5;
          ctx.moveTo(x, ly);
          ctx.lineTo(x + w, ly);
        } else {
          const lx = x + (i / lines) * w + (rng() - 0.5) * 1.5;
          ctx.moveTo(lx, y);
          ctx.lineTo(lx, y + h);
        }
        ctx.stroke();
      }

      // Crisp dark outline
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(x, y, w, h);
    }

    // Intricate Mt. Fuji Mosaic Tile Mural matching concept-awa-v2.webp
    _drawFujiMural(ctx, x, y, w, h, rng) {
      const P = AWA.PAL;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      // Grout base
      ctx.fillStyle = P.grout;
      ctx.fillRect(x, y, w, h);

      // 1. Sky mosaic tiles (vivid cerulean & retro teal tiles)
      const skyTile = 15;
      const cols = Math.ceil(w / skyTile);
      const rows = Math.ceil(h / skyTile);
      for (let r = 0; r < rows; r++) {
        const v = r / rows;
        for (let c = 0; c < cols; c++) {
          let col;
          if (v < 0.28) {
            col = rng() < 0.55 ? '#267596' : '#3a91ad';
          } else if (v < 0.55) {
            col = rng() < 0.5 ? '#4ca3b8' : '#73bcc6';
          } else {
            col = rng() < 0.5 ? '#94ccc9' : '#c6dfcc';
          }
          AWA.drawTessera(ctx, x + c * skyTile, y + r * skyTile, skyTile, skyTile, col, rng, { gap: 1.4 });
        }
      }

      // 2. Stylized Mosaic Clouds (left & right billowing cream/gold/pale-blue tiled arches)
      const drawMosaicCloud = (cx, cy, rx, ry) => {
        const rings = 4;
        for (let ring = 0; ring < rings; ring++) {
          const frac = 1 - ring * 0.22;
          const rrx = rx * frac;
          const rry = ry * frac;
          const steps = Math.max(8, Math.round(rrx * 0.24));
          for (let i = 0; i < steps; i++) {
            const a0 = Math.PI + (i / steps) * Math.PI;
            const a1 = Math.PI + ((i + 1) / steps) * Math.PI;
            const innerF = Math.max(0.1, frac - 0.24);
            const p0 = [cx + Math.cos(a0) * rrx, cy + Math.sin(a0) * rry];
            const p1 = [cx + Math.cos(a1) * rrx, cy + Math.sin(a1) * rry];
            const p2 = [cx + Math.cos(a1) * rx * innerF, cy + Math.sin(a1) * ry * innerF];
            const p3 = [cx + Math.cos(a0) * rx * innerF, cy + Math.sin(a0) * ry * innerF];
            const col = ring === 0 ? P.creamBright : ring === 1 ? P.cream : ring === 2 ? P.creamWarm : '#d7e2e4';
            AWA.drawQuadTessera(ctx, p0, p1, p2, p3, col, rng, 1.3);
          }
        }
      };

      drawMosaicCloud(x + 92, y + 114, 88, 52);
      drawMosaicCloud(x + 178, y + 104, 72, 48);
      drawMosaicCloud(x + w - 98, y + 116, 86, 52);
      drawMosaicCloud(x + w - 186, y + 102, 70, 46);

      // 3. Majestic Mt. Fuji built from radiating angled ceramic tesserae!
      const peakX = x + w * 0.50;
      const peakY = y + 26;
      const baseLeftX = x + 36;
      const baseRightX = x + w - 36;
      const baseY = y + h - 30;
      const slopeBands = 14;
      const radialSegs = 22;

      for (let b = 0; b < slopeBands; b++) {
        const t0 = b / slopeBands;
        const t1 = (b + 1) / slopeBands;
        // Concave Fuji silhouette curve (famous gentle exponential curve)
        const ease0 = Math.pow(t0, 0.78);
        const ease1 = Math.pow(t1, 0.78);

        const leftX0 = AWA.lerp(peakX - 24, baseLeftX, ease0);
        const rightX0 = AWA.lerp(peakX + 24, baseRightX, ease0);
        const leftX1 = AWA.lerp(peakX - 24, baseLeftX, ease1);
        const rightX1 = AWA.lerp(peakX + 24, baseRightX, ease1);

        const y0 = AWA.lerp(peakY, baseY, t0);
        const y1 = AWA.lerp(peakY, baseY, t1);

        const segs = Math.max(6, Math.round(radialSegs * (0.35 + t1 * 0.65)));
        for (let s = 0; s < segs; s++) {
          const u0 = s / segs;
          const u1 = (s + 1) / segs;
          const p0 = [AWA.lerp(leftX0, rightX0, u0), y0];
          const p1 = [AWA.lerp(leftX0, rightX0, u1), y0];
          const p2 = [AWA.lerp(leftX1, rightX1, u1), y1];
          const p3 = [AWA.lerp(leftX1, rightX1, u0), y1];

          // Jagged classic snowcap ridges (3 fingers of snow hanging down)
          const midU = (u0 + u1) * 0.5;
          const ridgeWave = Math.sin(midU * Math.PI * 5) * 0.10 + Math.cos(midU * Math.PI * 3) * 0.06;
          const snowLimit = 0.34 + ridgeWave;

          let col;
          if (t0 < snowLimit) {
            col = midU < 0.48 ? P.fujiSnow : P.fujiSnowShade;
          } else if (t0 < 0.68) {
            // Slopes with sunlit right/center & deep indigo ridges
            const stripe = (s % 3 === 0);
            col = stripe ? P.fujiDark : (midU > 0.55 ? P.fujiLight : P.fujiMid);
          } else {
            // Lower forested teal-blue foothills
            col = (s + b) % 2 === 0 ? P.tealDeep : P.fujiDark;
          }
          AWA.drawQuadTessera(ctx, p0, p1, p2, p3, col, rng, 1.35);
        }
      }

      // 4. Rolling green-teal foothills at base of Mt. Fuji
      const hillY = y + h - 54;
      for (let i = 0; i < 40; i++) {
        const hx = x + (i / 40) * w;
        const hw = w / 40 + 1;
        const wave = Math.sin(i * 0.35) * 14 + Math.cos(i * 0.18) * 10;
        const col = i % 3 === 0 ? P.pineDark : i % 3 === 1 ? P.pineMid : P.tealDeep;
        AWA.drawTessera(ctx, hx, hillY + wave, hw, 34, col, rng, { gap: 1.4 });
        AWA.drawTessera(ctx, hx, hillY + wave + 28, hw, 32, i % 2 === 0 ? P.tealMid : P.pineLight, rng, { gap: 1.4 });
      }

      // 5. Stylized Japanese Pine Trees (松) framing left, right, and foreground foothills
      const drawMosaicPine = (px, py, scale) => {
        // Trunk
        ctx.fillStyle = P.woodDark;
        ctx.fillRect(px - 4 * scale, py - 24 * scale, 8 * scale, 48 * scale);
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(px - 4 * scale, py - 24 * scale, 8 * scale, 48 * scale);

        // Tiered pine needle pads made of tiny emerald/teal tesserae
        const tiers = [
          { dx: 0, dy: -36, rx: 32, ry: 12 },
          { dx: -16, dy: -20, rx: 28, ry: 11 },
          { dx: 18, dy: -14, rx: 30, ry: 11 },
          { dx: -6, dy: -2, rx: 34, ry: 12 },
        ];
        tiers.forEach((tier) => {
          const cx = px + tier.dx * scale;
          const cy = py + tier.dy * scale;
          const rx = tier.rx * scale;
          const ry = tier.ry * scale;
          const count = 7;
          for (let i = 0; i < count; i++) {
            const tx = cx - rx + (i / count) * rx * 2;
            const tw = (rx * 2) / count;
            const arc = Math.sin(((i + 0.5) / count) * Math.PI);
            const th = ry * (0.8 + arc * 0.8);
            const col = i % 2 === 0 ? P.pineDark : (arc > 0.7 ? P.pineLight : P.pineMid);
            AWA.drawTessera(ctx, tx, cy - th * 0.5, tw, th, col, rng, { gap: 1.1 });
          }
        });
      };

      drawMosaicPine(x + 44, y + h - 78, 1.15);
      drawMosaicPine(x + 126, y + h - 42, 0.75);
      drawMosaicPine(x + 216, y + h - 34, 0.58);
      drawMosaicPine(x + w - 46, y + h - 76, 1.1);
      drawMosaicPine(x + w - 134, y + h - 40, 0.72);
      drawMosaicPine(x + w - 224, y + h - 32, 0.55);

      // Subtle glossy ceramic mural sheen
      const sheen = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
      sheen.addColorStop(0, 'rgba(255, 250, 232, 0.12)');
      sheen.addColorStop(0.5, 'rgba(255, 250, 232, 0.0)');
      sheen.addColorStop(1, 'rgba(24, 14, 10, 0.14)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x, y, w, h);

      ctx.restore();
    }

    _drawRightShelvingUnit(ctx, rng) {
      const P = AWA.PAL;
      // Vertical shelf uprights
      this._drawWoodBeam(ctx, 1286, 62, 22, 650, false, rng);
      this._drawWoodBeam(ctx, 1528, 36, 26, 694, false, rng);

      // Upper cornice shelf
      ctx.save();
      ctx.fillStyle = P.woodMid;
      ctx.beginPath();
      ctx.moveTo(1286, 120);
      ctx.lineTo(1552, 74);
      ctx.lineTo(1552, 98);
      ctx.lineTo(1286, 142);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Main milk bottle shelf plank (thick rustic cedar slab matching concept-awa-v2.webp)
      const sy = AWA.SHELF.y;
      ctx.fillStyle = P.woodLight;
      ctx.beginPath();
      ctx.moveTo(1268, sy);
      ctx.lineTo(1556, sy + 18);
      ctx.lineTo(1556, sy + 36);
      ctx.lineTo(1268, sy + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Shelf front thickness edge
      ctx.fillStyle = P.woodDark;
      ctx.beginPath();
      ctx.moveTo(1268, sy + 16);
      ctx.lineTo(1556, sy + 36);
      ctx.lineTo(1556, sy + 56);
      ctx.lineTo(1268, sy + 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lower shelf plank (y: 575)
      ctx.fillStyle = P.woodMid;
      ctx.beginPath();
      ctx.moveTo(1288, 560);
      ctx.lineTo(1554, 588);
      ctx.lineTo(1554, 610);
      ctx.lineTo(1288, 580);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wooden bath crate / towel basket on lower shelf (concept-awa-v2.webp right side)
      const cx = 1368;
      const cy = 486;
      const cw = 136;
      const ch = 82;
      // Folded cream towels peeking inside
      ctx.fillStyle = P.creamBright;
      ctx.fillRect(cx + 10, cy - 8, cw - 20, 26);
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 10, cy - 8, cw - 20, 26);

      // Slatted wooden crate body
      for (let s = 0; s < 4; s++) {
        const sy2 = cy + s * 20;
        this._drawWoodBeam(ctx, cx, sy2, cw, 17, true, rng);
      }
      // Corner braces
      this._drawWoodBeam(ctx, cx + 2, cy, 14, ch, false, rng);
      this._drawWoodBeam(ctx, cx + cw - 16, cy, 14, ch, false, rng);
      ctx.restore();
    }

    _drawWoodenStool(ctx, x, y, scale, rng) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      this._drawWoodBeam(ctx, -32, 0, 64, 14, true, rng);
      this._drawWoodBeam(ctx, -24, 14, 11, 50, false, rng);
      this._drawWoodBeam(ctx, 13, 14, 11, 50, false, rng);
      this._drawWoodBeam(ctx, -18, 36, 36, 9, true, rng);
      ctx.restore();
    }

    _drawRoundStool(ctx, x, y, rng) {
      const P = AWA.PAL;
      ctx.save();
      ctx.translate(x, y);
      // Legs
      [[-24, 12], [0, 18], [24, 12]].forEach(([lx, ly]) => {
        this._drawWoodBeam(ctx, lx - 5, ly, 10, 62, false, rng);
      });
      // Round wooden seat
      ctx.beginPath();
      ctx.ellipse(0, 12, 38, 16, 0, 0, Math.PI * 2);
      ctx.fillStyle = P.woodLight;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = P.grout;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 9, 28, 10, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(40, 20, 10, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Build curved wooden-stave & mosaic-tile bathtub (matching concept-awa-v2.webp!)
    _buildBathtub() {
      const rng = AWA.createRNG(9090);
      const P = AWA.PAL;
      const T = AWA.TUB;

      // --- Back inner rim & water basin ---
      const bctx = this.tubBackCanvas.getContext('2d');
      bctx.save();

      // Back outer curved mosaic rim (upper arc of ellipse)
      const rimSegs = 48;
      for (let i = 0; i < rimSegs; i++) {
        const a0 = Math.PI + (i / rimSegs) * Math.PI;
        const a1 = Math.PI + ((i + 1) / rimSegs) * Math.PI;
        const p0 = [T.cx + Math.cos(a0) * (T.rx + 18), T.rimY + Math.sin(a0) * (T.ry + 10)];
        const p1 = [T.cx + Math.cos(a1) * (T.rx + 18), T.rimY + Math.sin(a1) * (T.ry + 10)];
        const p2 = [T.cx + Math.cos(a1) * (T.rx - 14), T.rimY + Math.sin(a1) * (T.ry - 10)];
        const p3 = [T.cx + Math.cos(a0) * (T.rx - 14), T.rimY + Math.sin(a0) * (T.ry - 10)];
        const col = i % 3 === 0 ? P.rust : i % 3 === 1 ? P.woodLight : P.ochre;
        AWA.drawQuadTessera(bctx, p0, p1, p2, p3, col, rng, 1.5);
      }

      // Inner deep teal tiled tub interior bowl
      bctx.beginPath();
      bctx.ellipse(T.cx, T.rimY + 6, T.rx - 14, T.ry - 8, 0, 0, Math.PI * 2);
      const waterGrad = bctx.createRadialGradient(T.cx - 60, T.rimY + 20, 40, T.cx, T.rimY + 12, T.rx);
      waterGrad.addColorStop(0, '#59b2b5');
      waterGrad.addColorStop(0.55, '#2b7d88');
      waterGrad.addColorStop(1, '#194d58');
      bctx.fillStyle = waterGrad;
      bctx.fill();
      bctx.lineWidth = 3;
      bctx.strokeStyle = P.grout;
      bctx.stroke();

      // Wooden hinoki ladle / bucket (手桶・柄杓) resting on far-left rim (just like concept-awa-v2.webp!)
      this._drawWoodenLadle(bctx, 462, 514, rng);

      bctx.restore();

      // --- Front curved wooden & mosaic tub wall ---
      const fctx = this.tubFrontCanvas.getContext('2d');
      fctx.save();

      // Cast soft contact shadow on the floor below the tub
      fctx.beginPath();
      fctx.ellipse(T.cx, T.bottomY + 8, T.rx * 0.94, 46, 0, 0, Math.PI * 2);
      fctx.fillStyle = 'rgba(20, 10, 6, 0.36)';
      fctx.fill();

      // Curved front tub body: 8 horizontal bands (alternating wood hoops & mosaic tile stave panels)
      const cols = 42;
      const rows = 9;
      const tubDepth = T.bottomY - T.rimY;

      for (let r = 0; r < rows; r++) {
        const v0 = r / rows;
        const v1 = (r + 1) / rows;
        // Slight inward taper from rim to base (classic Japanese wooden/tiled tub)
        const rx0 = T.rx * (1 - v0 * 0.11);
        const rx1 = T.rx * (1 - v1 * 0.11);
        const ry0 = T.ry * (1 - v0 * 0.12);
        const ry1 = T.ry * (1 - v1 * 0.12);
        const yOff0 = T.rimY + v0 * tubDepth;
        const yOff1 = T.rimY + v1 * tubDepth;

        const isHoop = (r === 2 || r === 5 || r === 8);

        for (let c = 0; c < cols; c++) {
          const u0 = c / cols;
          const u1 = (c + 1) / cols;
          const a0 = u0 * Math.PI; // 0 (right) to PI (left) along front arc
          const a1 = u1 * Math.PI;

          const p0 = [T.cx + Math.cos(a0) * rx0, yOff0 + Math.sin(a0) * ry0];
          const p1 = [T.cx + Math.cos(a1) * rx0, yOff0 + Math.sin(a1) * ry0];
          const p2 = [T.cx + Math.cos(a1) * rx1, yOff1 + Math.sin(a1) * ry1];
          const p3 = [T.cx + Math.cos(a0) * rx1, yOff1 + Math.sin(a0) * ry1];

          // Cylindrical shading (lighter at center-left facing lantern & window, deeper on sides)
          const midA = (a0 + a1) * 0.5;
          const cylLight = Math.sin(midA) * 24 - Math.cos(midA) * 14 - v0 * 24;

          let col;
          if (r === 0) {
            // Top mosaic rim lip (rust, ochre, cream, terracotta tesserae)
            const mod = (c * 5) % 7;
            col = mod === 0 ? P.creamWarm : mod < 3 ? P.rustBright : mod < 5 ? P.ochre : P.rust;
          } else if (isHoop) {
            // Horizontal dark cedar wooden hoops binding the tub
            col = c % 2 === 0 ? P.woodMid : P.woodDark;
          } else {
            // Mosaic stave panels: warm cedar + teal & cream mosaic accent squares (exact concept look!)
            const stave = c % 4;
            if (stave === 0) {
              col = P.woodDark;
            } else if ((c + r * 2) % 6 === 0) {
              col = P.tealDark;
            } else if ((c + r * 3) % 7 === 0) {
              col = P.tealMid;
            } else if ((c * 2 + r) % 9 === 0) {
              col = P.creamWarm;
            } else {
              col = stave === 2 ? P.woodLight : P.rust;
            }
          }

          AWA.drawQuadTessera(fctx, p0, p1, p2, p3, AWA.shadeHex(col, cylLight), rng, 1.6);
        }
      }

      // Vertical stave divider ribs for structural crispness
      fctx.strokeStyle = P.grout;
      fctx.lineWidth = 2.6;
      for (let s = 1; s < 14; s++) {
        const a = (s / 14) * Math.PI;
        fctx.beginPath();
        fctx.moveTo(T.cx + Math.cos(a) * T.rx, T.rimY + Math.sin(a) * T.ry);
        fctx.lineTo(T.cx + Math.cos(a) * (T.rx * 0.89), T.bottomY + Math.sin(a) * (T.ry * 0.88));
        fctx.stroke();
      }

      // Front rounded top mosaic rim cap (double-row thick ceramic lip)
      const capSegs = 56;
      for (let i = 0; i < capSegs; i++) {
        const a0 = (i / capSegs) * Math.PI;
        const a1 = ((i + 1) / capSegs) * Math.PI;
        const p0 = [T.cx + Math.cos(a0) * (T.rx + 18), T.rimY - 6 + Math.sin(a0) * (T.ry + 12)];
        const p1 = [T.cx + Math.cos(a1) * (T.rx + 18), T.rimY - 6 + Math.sin(a1) * (T.ry + 12)];
        const p2 = [T.cx + Math.cos(a1) * (T.rx - 14), T.rimY - 6 + Math.sin(a1) * (T.ry - 8)];
        const p3 = [T.cx + Math.cos(a0) * (T.rx - 14), T.rimY - 6 + Math.sin(a0) * (T.ry - 8)];

        const midA = (a0 + a1) * 0.5;
        const light = Math.sin(midA) * 18;
        const col = i % 4 === 0 ? P.creamWarm : i % 4 === 1 ? P.ochre : i % 4 === 2 ? P.rustBright : P.woodLight;
        AWA.drawQuadTessera(fctx, p0, p1, p2, p3, AWA.shadeHex(col, light), rng, 1.5);
      }

      fctx.restore();
    }

    _drawWoodenLadle(ctx, x, y, rng) {
      const P = AWA.PAL;
      ctx.save();
      ctx.translate(x, y);

      // Long wooden handle resting leftward
      ctx.save();
      ctx.rotate(-0.18);
      this._drawWoodBeam(ctx, -118, 22, 118, 14, true, rng);
      ctx.restore();

      // Cylindrical hinoki ladle cup
      ctx.fillStyle = P.woodMid;
      ctx.beginPath();
      ctx.moveTo(-34, -8);
      ctx.lineTo(-28, 48);
      ctx.ellipse(0, 48, 28, 10, 0, Math.PI, 0, true);
      ctx.lineTo(34, -8);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = P.grout;
      ctx.stroke();

      // Wood grain vertical lines on cup
      ctx.strokeStyle = 'rgba(36, 18, 10, 0.35)';
      ctx.lineWidth = 1.4;
      [-18, -6, 6, 18].forEach((gx) => {
        ctx.beginPath();
        ctx.moveTo(gx, -4);
        ctx.lineTo(gx * 0.85, 50);
        ctx.stroke();
      });

      // Top rim ellipse
      ctx.beginPath();
      ctx.ellipse(0, -8, 34, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = P.woodLight;
      ctx.fill();
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Inner ladle shadow
      ctx.beginPath();
      ctx.ellipse(0, -8, 27, 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = P.woodDark;
      ctx.fill();

      ctx.restore();
    }

    // Thick hand-laid cutaway diorama mosaic border framing the edges (signature look of concept-awa-v2.webp!)
    _buildOuterMosaicFrame() {
      const ctx = this.frameCanvas.getContext('2d');
      const rng = AWA.createRNG(5544);
      const P = AWA.PAL;
      const colors = [P.rust, P.rustBright, P.ochre, P.creamWarm, P.cream, P.tealMid, P.tealDark, P.woodMid];

      const drawBorderStrip = (x, y, w, h, tw, th) => {
        AWA.drawMosaicRect(ctx, x, y, w, h, tw, th, (c, r, cols, rows, rFn) => {
          return colors[Math.floor(rFn() * colors.length)];
        }, rng, { gap: 1.8, jitter: 1.4 });
      };

      // Left edge cutaway mosaic thickness
      drawBorderStrip(0, 0, 38, AWA.VH, 16, 18);
      // Right edge cutaway mosaic thickness
      drawBorderStrip(AWA.VW - 38, 0, 38, AWA.VH, 16, 18);
      // Bottom foreground curved cutaway lip
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, AWA.VH);
      ctx.lineTo(0, 816);
      ctx.quadraticCurveTo(40, 868, 175, 868);
      ctx.lineTo(AWA.VW - 175, 868);
      ctx.quadraticCurveTo(AWA.VW - 40, 868, AWA.VW, 816);
      ctx.lineTo(AWA.VW, AWA.VH);
      ctx.closePath();
      ctx.clip();
      drawBorderStrip(0, 810, AWA.VW, 92, 18, 16);
      ctx.restore();

      // Inner dark grout contour rim along the cutaway edge
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(38, 28);
      ctx.lineTo(38, 822);
      ctx.quadraticCurveTo(46, 868, 175, 868);
      ctx.lineTo(AWA.VW - 175, 868);
      ctx.quadraticCurveTo(AWA.VW - 46, 868, AWA.VW - 38, 822);
      ctx.lineTo(AWA.VW - 38, 28);
      ctx.stroke();
    }

    // Pre-render a glistening ceramic-shaded retro Japanese glass milk bottle sprite
    _renderMilkBottleSprite() {
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 112;
      const ctx = c.getContext('2d');
      const P = AWA.PAL;

      ctx.save();
      ctx.translate(24, 104);

      // Bottle glass silhouette
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-16, -54);
      ctx.quadraticCurveTo(-16, -70, -8, -82);
      ctx.lineTo(-8, -94);
      ctx.lineTo(8, -94);
      ctx.lineTo(8, -82);
      ctx.quadraticCurveTo(16, -70, 16, -54);
      ctx.lineTo(16, 0);
      ctx.closePath();

      // Creamy milk gradient inside
      const g = ctx.createLinearGradient(-16, 0, 16, 0);
      g.addColorStop(0, '#c8d2d0');
      g.addColorStop(0.25, '#fbf4e2');
      g.addColorStop(0.65, '#f2e4c7');
      g.addColorStop(1, '#a9bab8');
      ctx.fillStyle = g;
      ctx.fill();

      // Subtle glass mosaic facet bands
      ctx.strokeStyle = 'rgba(42, 68, 74, 0.25)';
      ctx.lineWidth = 1;
      for (let y = -12; y >= -74; y -= 14) {
        ctx.beginPath();
        ctx.moveTo(-14, y);
        ctx.lineTo(14, y);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-4, -84);
      ctx.lineTo(-4, -2);
      ctx.moveTo(6, -76);
      ctx.lineTo(6, -2);
      ctx.stroke();

      // Glossy glass highlight stripe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.fillRect(-11, -60, 4, 52);

      // Bottle outline
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-16, -54);
      ctx.quadraticCurveTo(-16, -70, -8, -82);
      ctx.lineTo(-8, -94);
      ctx.lineTo(8, -94);
      ctx.lineTo(8, -82);
      ctx.quadraticCurveTo(16, -70, 16, -54);
      ctx.lineTo(16, 0);
      ctx.closePath();
      ctx.stroke();

      // Crimped paper & foil retro milk cap (cream & teal band, zero text)
      ctx.fillStyle = '#dce6e4';
      ctx.fillRect(-10, -101, 20, 9);
      ctx.strokeRect(-10, -101, 20, 9);
      ctx.fillStyle = P.tealMid;
      ctx.fillRect(-10, -95, 20, 3);

      ctx.restore();
      return c;
    }

    triggerFaucet() {
      this.faucetBounce = 1.0;
      this.faucetWaterTimer = 0.65;
    }

    triggerLantern(dir) {
      this.lanternKick += (dir || 1) * 0.24;
    }

    triggerSaunaOpen() {
      this.saunaTarget = 1;
      this.saunaBurst = 1.0;
    }

    deliverMilkBottle(targetCount) {
      this.milkTargetCount = Math.min(AWA.SHELF.maxBottles, targetCount);
      if (this.milkCount < this.milkTargetCount) {
        this.banda.active = true;
        this.banda.progress = 0;
        this.banda.deliveringBottle = true;
        this.banda.delivered = false;
      }
    }

    update(dt, time, lighting) {
      // Smoothly swing sauna door open
      this.saunaOpen += (this.saunaTarget - this.saunaOpen) * Math.min(1, dt * 2.6);
      this.saunaBurst = Math.max(0, this.saunaBurst - dt * 0.55);

      // Faucet bounce decay
      this.faucetBounce = Math.max(0, this.faucetBounce - dt * 3.8);
      this.faucetWaterTimer = Math.max(0, this.faucetWaterTimer - dt);

      // Lantern gentle pendulum sway
      this.lanternKick *= Math.pow(0.25, dt);
      this.lanternSway = Math.sin(time * 1.15) * 0.032 + Math.sin(time * 7.2) * this.lanternKick;

      // Drifting evening clouds outside 3-pane window
      for (const cl of this.clouds) {
        cl.x += cl.speed * dt;
        if (cl.x - cl.w > 1060) cl.x = 400 - cl.w * 0.5;
      }

      // Milk bottle bounce decay
      for (let i = 0; i < this.milkBounce.length; i++) {
        this.milkBounce[i] = Math.max(0, this.milkBounce[i] - dt * 3.5);
      }

      // Banda-san silhouette delivery animation (glides behind right frosted hatch & sets bottle!)
      if (this.banda.active) {
        this.banda.progress += dt * 0.42;
        if (!this.banda.delivered && this.banda.progress >= 0.48) {
          this.banda.delivered = true;
          if (this.milkCount < (this.milkTargetCount || 0)) {
            this.milkBounce[this.milkCount] = 1.0;
            this.milkCount++;
            if (AWA.audio) AWA.audio.playMilkClink();
          }
        }
        if (this.banda.progress >= 1.0) {
          this.banda.active = false;
          // If more bottles queued (e.g. climax fill), immediately start next delivery
          if (this.milkCount < (this.milkTargetCount || 0)) {
            this.banda.active = true;
            this.banda.progress = 0;
            this.banda.delivered = false;
          }
        }
      }
    }

    // Draw background + dynamic sky + sauna + Banda-san + milk bottles + back tub rim
    drawBackLayer(ctx, time, lighting, steamIntensity) {
      // 1. Pre-rendered mosaic walls, Mt. Fuji mural, floor, shelving
      ctx.drawImage(this.bgCanvas, 0, 0);

      // 2. Dynamic 3-Pane Window Sky (late afternoon -> golden -> sunset -> twilight stars & moon)
      this._drawWindowSky(ctx, time, lighting);

      // 3. Hanging Lantern on upper-left wall
      this._drawHangingLantern(ctx, time, lighting);

      // 4. Right-side Backlit Frosted Window & Banda-san Silhouette (影絵)
      this._drawBandaWindow(ctx, time, lighting);

      // 5. Milk Bottles lined up on right shelf
      this._drawMilkBottles(ctx, time, lighting);

      // 6. Sauna Door (between Mt. Fuji and right wall)
      this._drawSaunaDoor(ctx, time, lighting);

      // 7. Swirling Mosaic Steam Ribbons rising behind the tub & out of the sauna
      this._drawSteamRibbons(ctx, time, steamIntensity, lighting);

      // 8. Bathtub back rim & shimmering bathwater surface
      ctx.drawImage(this.tubBackCanvas, 0, 0);
      this._drawBathWaterShimmer(ctx, time, lighting);
    }

    // Drawn in front of foam layers so the faucet always remains completely visible & clickable!
    drawFaucetLayer(ctx, time, lighting) {
      this._drawFaucet(ctx, time, lighting);
    }

    drawTubFront(ctx) {
      ctx.drawImage(this.tubFrontCanvas, 0, 0);
    }

    drawOuterFrame(ctx) {
      ctx.drawImage(this.frameCanvas, 0, 0);
    }

    _drawWindowSky(ctx, time, lighting) {
      const wx = 426;
      const wy = 36;
      const ww = 614;
      const wh = 138;

      ctx.save();
      ctx.beginPath();
      ctx.rect(wx, wy, ww, wh);
      ctx.clip();

      // Sky gradient across the 3 window panes
      const skyGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      skyGrad.addColorStop(0, lighting.skyTop);
      skyGrad.addColorStop(0.55, lighting.skyMid);
      skyGrad.addColorStop(1, lighting.skyBot);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Twinkling stars in dusk & twilight stages
      if (lighting.starsAlpha > 0.02) {
        for (const st of this.stars) {
          const tw = 0.45 + 0.55 * Math.sin(time * st.speed + st.phase);
          ctx.fillStyle = 'rgba(255, 248, 220, ' + (lighting.starsAlpha * tw).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Warm crescent moon in right pane during twilight
      if (lighting.moonAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = lighting.moonAlpha;
        ctx.fillStyle = '#fff5cc';
        ctx.beginPath();
        ctx.arc(956, 76, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = lighting.skyTop;
        ctx.beginPath();
        ctx.arc(963, 72, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Drifting soft evening clouds
      for (const cl of this.clouds) {
        const cAlpha = 0.28 + (1 - lighting.starsAlpha) * 0.25;
        ctx.fillStyle = lighting.warmth > 0.45
          ? 'rgba(255, 198, 138, ' + cAlpha.toFixed(2) + ')'
          : 'rgba(255, 248, 232, ' + cAlpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y, cl.w * 0.5, cl.h * 0.45, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x - cl.w * 0.25, cl.y + 5, cl.w * 0.34, cl.h * 0.36, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x + cl.w * 0.26, cl.y + 4, cl.w * 0.36, cl.h * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant evening treeline silhouettes along bottom of window (matching concept-awa-v2.webp)
      ctx.fillStyle = '#1b2838';
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      for (let px = wx; px <= wx + ww; px += 18) {
        const treeH = 14 + Math.sin(px * 0.045) * 14 + Math.cos(px * 0.11) * 9 + (px < 610 ? 18 : 0);
        ctx.lineTo(px, wy + wh - treeH);
      }
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Subtle frosted glass crosshatch texture
      ctx.fillStyle = 'rgba(255, 252, 242, 0.08)';
      for (let gx = wx; gx < wx + ww; gx += 6) {
        ctx.fillRect(gx, wy, 2, wh);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(wx, wy, ww, 28);

      ctx.restore();

      // 3-pane aluminum/steel mullion frames
      ctx.strokeStyle = '#7c8c90';
      ctx.lineWidth = 6;
      ctx.strokeRect(wx + 2, wy + 2, ww - 4, wh - 4);
      const paneW = ww / 3;
      ctx.fillStyle = '#6f7f84';
      ctx.fillRect(wx + paneW - 5, wy, 10, wh);
      ctx.fillRect(wx + paneW * 2 - 5, wy, 10, wh);
      ctx.strokeStyle = AWA.PAL.grout;
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, paneW - 5, wh);
      ctx.strokeRect(wx + paneW + 5, wy, paneW - 10, wh);
      ctx.strokeRect(wx + paneW * 2 + 5, wy, paneW - 5, wh);

      // Slanted afternoon/sunset sunbeams streaming into the bathroom
      if (lighting.beamAlpha > 0.01) {
        const [br, bg, bb] = lighting.beamColor;
        ctx.save();
        const beamGrad = ctx.createLinearGradient(680, 170, 560, 590);
        beamGrad.addColorStop(0, `rgba(${br},${bg},${bb},${(lighting.beamAlpha * 0.85).toFixed(3)})`);
        beamGrad.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
        ctx.fillStyle = beamGrad;
        for (let p = 0; p < 3; p++) {
          const px = wx + p * paneW + 14;
          ctx.beginPath();
          ctx.moveTo(px, wy + wh);
          ctx.lineTo(px + paneW - 28, wy + wh);
          ctx.lineTo(px + paneW - 150, wy + wh + 380);
          ctx.lineTo(px - 130, wy + wh + 380);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawHangingLantern(ctx, time, lighting) {
      const L = AWA.LANTERN;
      const P = AWA.PAL;
      const flicker = 0.94 + 0.06 * Math.sin(time * 5.7) * Math.cos(time * 3.1);
      const glow = lighting.lanternPower * flicker;

      ctx.save();
      ctx.translate(L.x, 26);
      ctx.rotate(this.lanternSway);

      // Hanging cord
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, L.y - 36);
      ctx.stroke();

      const cy = L.y + 18;

      // Warm radial lantern halo behind lantern
      if (glow > 0.05) {
        const halo = ctx.createRadialGradient(0, cy, 14, 0, cy, 240 + glow * 150);
        halo.addColorStop(0, `rgba(255, 224, 130, ${(0.45 * glow).toFixed(3)})`);
        halo.addColorStop(0.4, `rgba(255, 162, 68, ${(0.22 * glow).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(255, 120, 40, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, cy, 240 + glow * 150, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top & bottom dark wooden lantern caps
      ctx.fillStyle = P.woodDeep;
      ctx.fillRect(-24, cy - 52, 48, 11);
      ctx.fillRect(-20, cy + 42, 40, 10);
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-24, cy - 52, 48, 11);
      ctx.strokeRect(-20, cy + 42, 40, 10);

      // Oval ribbed paper lantern body (matching concept-awa-v2.webp upper left!)
      ctx.beginPath();
      ctx.ellipse(0, cy, L.w * 0.52, L.h * 0.45, 0, 0, Math.PI * 2);
      const bodyGrad = ctx.createRadialGradient(0, cy, 6, 0, cy, 56);
      bodyGrad.addColorStop(0, glow > 0.25 ? '#fff8d4' : '#f2dfc2');
      bodyGrad.addColorStop(0.55, glow > 0.25 ? '#ffb957' : '#d6a874');
      bodyGrad.addColorStop(1, glow > 0.25 ? '#cc5c22' : '#9c6239');
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = P.grout;
      ctx.stroke();

      // Bamboo vertical & horizontal lantern ribs (mosaic grid texture)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, cy, L.w * 0.51, L.h * 0.44, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(60, 26, 12, 0.55)';
      ctx.lineWidth = 1.6;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, cy, Math.abs(i) * 12 + 1, L.h * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let y = cy - 36; y <= cy + 36; y += 12) {
        ctx.beginPath();
        ctx.moveTo(-46, y);
        ctx.lineTo(46, y);
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();
    }

    // Backlit frosted shoji-style hatch above right milk shelf where Banda-san silhouette appears
    _drawBandaWindow(ctx, time, lighting) {
      const P = AWA.PAL;
      const x = 1322;
      const y = 178;
      const w = 192;
      const h = 194;

      ctx.save();
      // Recessed warm frosted glass hatch
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      const glow = 0.42 + lighting.lanternPower * 0.42 + (this.banda.active ? 0.22 : 0);
      const bg = ctx.createRadialGradient(x + w * 0.5, y + h * 0.45, 10, x + w * 0.5, y + h * 0.5, 150);
      bg.addColorStop(0, `rgba(255, 228, 158, ${Math.min(0.92, glow).toFixed(2)})`);
      bg.addColorStop(1, `rgba(186, 118, 62, ${Math.min(0.88, glow * 0.85).toFixed(2)})`);
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);

      // Draw Banda-san shadow puppet silhouette when delivering a milk bottle (or faintly waving at climax!)
      if (this.banda.active || this.milkCount >= AWA.SHELF.maxBottles) {
        const p = this.banda.active ? this.banda.progress : 0.5;
        // Slide in smoothly from right, bow & place bottle at p=0.48, slide back out
        let slide;
        if (this.banda.active) {
          slide = p < 0.3 ? AWA.smoothstep(0, 0.3, p)
            : p < 0.72 ? 1.0
              : 1 - AWA.smoothstep(0.72, 1.0, p);
        } else {
          slide = 0.78; // Cozy gentle silhouette presence at climax!
        }

        const bx = x + w + 48 - slide * 136;
        const bow = this.banda.active && p > 0.36 && p < 0.65
          ? Math.sin(((p - 0.36) / 0.29) * Math.PI) * 0.16
          : Math.sin(time * 1.6) * 0.04;

        ctx.save();
        ctx.translate(bx, y + h + 6);
        ctx.rotate(-bow);
        ctx.fillStyle = 'rgba(46, 24, 15, 0.76)';

        // Shoulders & kimono/happi silhouette
        ctx.beginPath();
        ctx.moveTo(-48, 0);
        ctx.quadraticCurveTo(-44, -68, -20, -80);
        ctx.lineTo(20, -80);
        ctx.quadraticCurveTo(44, -68, 48, 0);
        ctx.closePath();
        ctx.fill();

        // Friendly round head with little retro hair bun / towel headband
        ctx.beginPath();
        ctx.arc(0, -104, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(14, -122, 9, 0, Math.PI * 2);
        ctx.fill();

        // Extended arm holding tray & bottle silhouette
        if (this.banda.active && !this.banda.delivered) {
          ctx.beginPath();
          ctx.moveTo(-18, -60);
          ctx.lineTo(-64, -48);
          ctx.lineTo(-62, -38);
          ctx.lineTo(-16, -46);
          ctx.closePath();
          ctx.fill();
          // Tray
          ctx.fillRect(-84, -52, 34, 6);
          // Bottle silhouette on tray
          ctx.fillRect(-74, -84, 12, 32);
        } else {
          // Gentle friendly wave
          const waveY = Math.sin(time * 5.2) * 7;
          ctx.beginPath();
          ctx.moveTo(-22, -62);
          ctx.quadraticCurveTo(-50, -76 + waveY, -46, -98 + waveY);
          ctx.lineTo(-34, -96 + waveY);
          ctx.quadraticCurveTo(-36, -74 + waveY, -16, -54);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Frosted wooden lattice over the pass-through window
      ctx.strokeStyle = P.woodDark;
      ctx.lineWidth = 4;
      for (let gx = x + 48; gx < x + w; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + h);
        ctx.stroke();
      }
      for (let gy = y + 48; gy < y + h; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x + w, gy);
        ctx.stroke();
      }

      ctx.restore();

      // Outer wooden frame
      ctx.strokeStyle = P.woodDeep;
      ctx.lineWidth = 6;
      ctx.strokeRect(x, y, w, h);
    }

    _drawMilkBottles(ctx, time, lighting) {
      const S = AWA.SHELF;
      const count = this.milkCount;
      if (count <= 0) return;

      for (let i = 0; i < count; i++) {
        const bx = S.x + i * 37;
        const by = S.y + 8 + i * 2.2;
        const bounce = Math.sin(this.milkBounce[i] * Math.PI) * 18;
        const squash = 1 + Math.sin(this.milkBounce[i] * Math.PI * 2) * 0.08;

        ctx.save();
        ctx.translate(bx, by - bounce);
        ctx.scale(1 / squash, squash);

        // Warm rim glow on bottles when shelf is full (climax 65!)
        if (count >= S.maxBottles) {
          const pulse = 0.35 + 0.25 * Math.sin(time * 3.2 + i * 0.7);
          const g = ctx.createRadialGradient(0, -48, 4, 0, -48, 38);
          g.addColorStop(0, `rgba(255, 232, 152, ${pulse.toFixed(2)})`);
          g.addColorStop(1, 'rgba(255, 210, 120, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, -48, 38, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.drawImage(this.bottleCanvas, -24, -104);
        ctx.restore();
      }
    }

    _drawSaunaDoor(ctx, time, lighting) {
      const S = AWA.SAUNA;
      const P = AWA.PAL;

      ctx.save();

      // Glowing warm cedar sauna interior revealed as door swings open!
      const glowStrength = 0.25 + this.saunaOpen * 0.75;
      const igrad = ctx.createLinearGradient(S.x, S.y, S.x + S.w, S.y + S.h);
      igrad.addColorStop(0, '#ffcf72');
      igrad.addColorStop(0.55, '#e87f35');
      igrad.addColorStop(1, '#8c3718');
      ctx.fillStyle = igrad;
      ctx.fillRect(S.x, S.y, S.w, S.h);

      // Sauna wooden benches & warm glowing stove rocks inside
      if (this.saunaOpen > 0.05) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(S.x, S.y, S.w, S.h);
        ctx.clip();

        // Warm cedar planks inside
        ctx.fillStyle = 'rgba(138, 62, 24, 0.45)';
        for (let py = S.y + 18; py < S.y + S.h; py += 22) {
          ctx.fillRect(S.x, py, S.w, 3);
        }
        // Bench silhouette
        ctx.fillStyle = '#9c4e24';
        ctx.fillRect(S.x + 12, S.y + 165, S.w - 24, 18);
        ctx.fillRect(S.x + 12, S.y + 204, S.w - 24, 20);

        // Glowing sauna stove rocks (warm orange-gold embers)
        const ember = 0.7 + 0.3 * Math.sin(time * 4.2);
        const sg = ctx.createRadialGradient(S.x + 42, S.y + 220, 4, S.x + 42, S.y + 220, 56);
        sg.addColorStop(0, `rgba(255, 240, 175, ${(0.95 * ember).toFixed(2)})`);
        sg.addColorStop(0.5, `rgba(255, 132, 46, ${(0.6 * ember).toFixed(2)})`);
        sg.addColorStop(1, 'rgba(255, 90, 20, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(S.x + 42, S.y + 220, 56, 0, Math.PI * 2);
        ctx.fill();

        // Warm radiant light spilling into bathroom when sauna opens!
        ctx.restore();
        const spill = ctx.createRadialGradient(S.x + S.w * 0.45, S.y + S.h * 0.6, 16, S.x + S.w * 0.45, S.y + S.h * 0.6, 260);
        spill.addColorStop(0, `rgba(255, 198, 102, ${(0.36 * this.saunaOpen).toFixed(3)})`);
        spill.addColorStop(1, 'rgba(255, 150, 60, 0)');
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.arc(S.x + S.w * 0.45, S.y + S.h * 0.6, 260, 0, Math.PI * 2);
        ctx.fill();
      }

      // Door panel pivoting open toward the right hinge!
      const openFactor = this.saunaOpen;
      const doorW = S.w * (1 - openFactor * 0.72);
      const hingeX = S.x + S.w;
      const doorX = hingeX - doorW;
      const skewY = openFactor * 16;

      ctx.beginPath();
      ctx.moveTo(hingeX, S.y);
      ctx.lineTo(doorX, S.y - skewY);
      ctx.lineTo(doorX, S.y + S.h + skewY);
      ctx.lineTo(hingeX, S.y + S.h);
      ctx.closePath();

      const dgrad = ctx.createLinearGradient(doorX, S.y, hingeX, S.y);
      dgrad.addColorStop(0, P.woodLight);
      dgrad.addColorStop(0.5, P.woodMid);
      dgrad.addColorStop(1, P.woodDark);
      ctx.fillStyle = dgrad;
      ctx.fill();

      // Vertical cedar planks on door
      ctx.strokeStyle = 'rgba(38, 18, 10, 0.5)';
      ctx.lineWidth = 1.6;
      for (let i = 1; i < 5; i++) {
        const px = AWA.lerp(doorX, hingeX, i / 5);
        const syOff = AWA.lerp(skewY, 0, i / 5);
        ctx.beginPath();
        ctx.moveTo(px, S.y - syOff);
        ctx.lineTo(px, S.y + S.h + syOff);
        ctx.stroke();
      }

      // Little arched frosted window on upper half of sauna door
      if (doorW > 32) {
        const winX = doorX + doorW * 0.22;
        const winW = doorW * 0.56;
        const winY = S.y + 28;
        const winH = 74;
        ctx.fillStyle = `rgba(255, 204, 114, ${(0.55 + 0.25 * Math.sin(time * 2.2) + glowStrength * 0.2).toFixed(2)})`;
        ctx.beginPath();
        ctx.roundRect(winX, winY, winW, winH, [winW * 0.45, winW * 0.45, 4, 4]);
        ctx.fill();
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Brass round door handle on left side of door
        ctx.fillStyle = '#e5b864';
        ctx.beginPath();
        ctx.arc(doorX + doorW * 0.16, S.y + S.h * 0.56, Math.max(4, 7 * (doorW / S.w)), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Crisp dark door outline
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(hingeX, S.y);
      ctx.lineTo(doorX, S.y - skewY);
      ctx.lineTo(doorX, S.y + S.h + skewY);
      ctx.lineTo(hingeX, S.y + S.h);
      ctx.closePath();
      ctx.stroke();

      // Door outer cedar doorframe
      ctx.strokeStyle = P.woodDeep;
      ctx.lineWidth = 8;
      ctx.strokeRect(S.x - 4, S.y - 4, S.w + 8, S.h + 8);
      ctx.strokeStyle = P.grout;
      ctx.lineWidth = 2;
      ctx.strokeRect(S.x - 8, S.y - 8, S.w + 16, S.h + 16);

      ctx.restore();
    }

    // Iconic swirling mosaic-tiled steam ribbons matching concept-awa-v2.webp!
    _drawSteamRibbons(ctx, time, steamIntensity, lighting) {
      const P = AWA.PAL;
      const intensity = AWA.clamp(steamIntensity + this.saunaOpen * 0.45 + this.saunaBurst * 0.9, 0.25, 2.2);

      ctx.save();
      for (const rb of this.steamRibbons) {
        const activeHeight = rb.height * (0.62 + Math.min(0.65, intensity * 0.35));
        const steps = rb.main ? 28 : 16;
        const stepH = activeHeight / steps;

        for (let i = 0; i < steps; i++) {
          const frac = i / steps;
          const fade = Math.sin(frac * Math.PI);
          if (fade < 0.05) continue;

          const y = rb.baseY - i * stepH;
          const sway = Math.sin(y * rb.freq + time * rb.speed + rb.phase) * rb.amp * (0.3 + frac * 0.95);
          const x = rb.baseX + sway;

          // Subtle mosaic tile chip blocks following the swirling steam ribbon!
          const w = rb.width * (0.55 + fade * 0.65) * (rb.main ? 1.0 : Math.min(1.2, intensity * 0.72));
          const alpha = fade * (rb.main ? 0.44 : 0.26) * Math.min(1.35, intensity * 0.72);

          // Cream & pale-teal alternating mosaic steam tiles
          const isTeal = ((i + Math.floor(time * 2.5)) % 3 === 0);
          const col = isTeal
            ? `rgba(176, 218, 222, ${alpha.toFixed(3)})`
            : lighting.warmth > 0.45
              ? `rgba(255, 240, 212, ${alpha.toFixed(3)})`
              : `rgba(248, 242, 228, ${alpha.toFixed(3)})`;

          ctx.save();
          ctx.translate(x, y);
          const slope = Math.cos(y * rb.freq + time * rb.speed + rb.phase) * rb.amp * rb.freq;
          ctx.rotate(Math.atan(slope) * 0.45);

          // Draw 2-3 small ceramic-style mosaic steam segments across the ribbon width
          const segs = rb.main ? 3 : 2;
          const sw = w / segs;
          for (let s = 0; s < segs; s++) {
            const sx = -w * 0.5 + s * sw;
            ctx.fillStyle = s === 1 ? `rgba(255, 250, 238, ${(alpha * 1.15).toFixed(3)})` : col;
            ctx.fillRect(sx + 1, -stepH * 0.52, sw - 2, stepH * 0.88);
            ctx.strokeStyle = `rgba(38, 28, 22, ${(alpha * 0.45).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(sx + 1, -stepH * 0.52, sw - 2, stepH * 0.88);
          }
          ctx.restore();
        }
      }

      // Dramatic sauna opening steam burst clouds (Milestone 35!)
      if (this.saunaBurst > 0.02) {
        const b = this.saunaBurst;
        for (let i = 0; i < 12; i++) {
          const ang = -0.3 + (i / 12) * Math.PI * 1.1;
          const dist = (1 - b) * 260 + i * 14;
          const px = AWA.SAUNA.x + 56 - Math.cos(ang) * dist * 0.8;
          const py = AWA.SAUNA.y + 160 - Math.sin(ang) * dist * 0.65 - (1 - b) * 90;
          const rad = (24 + (i % 4) * 14) * (0.5 + b * 0.8);
          ctx.fillStyle = `rgba(252, 244, 228, ${(b * 0.62).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(42, 28, 20, ${(b * 0.28).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawBathWaterShimmer(ctx, time, lighting) {
      const T = AWA.TUB;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(T.cx, T.rimY + 6, T.rx - 16, T.ry - 10, 0, 0, Math.PI * 2);
      ctx.clip();

      // Gentle concentric shimmering tile-water ripples
      for (let i = 0; i < 7; i++) {
        const rx = 85 + i * 52 + Math.sin(time * 1.4 + i) * 12;
        const ry = rx * 0.19;
        const alpha = 0.14 + 0.08 * Math.sin(time * 2.1 + i * 1.2);
        ctx.strokeStyle = lighting.warmth > 0.5
          ? `rgba(255, 224, 158, ${alpha.toFixed(3)})`
          : `rgba(218, 248, 246, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(T.cx + Math.sin(time * 0.6 + i) * 18, T.rimY + 12, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Tactile retro brass & red/blue ceramic Sento Faucet (Input 3: tap for giant foam lump!)
    _drawFaucet(ctx, time, lighting) {
      const F = AWA.FAUCET;
      const P = AWA.PAL;
      const bounce = Math.sin(this.faucetBounce * Math.PI) * 8;
      const idlePulse = 1 + Math.sin(time * 2.8) * 0.025;

      ctx.save();
      ctx.translate(F.x, F.y);

      // Gentle inviting halo shimmer so a 5-year-old notices the faucet naturally
      const glow = 0.18 + 0.12 * Math.sin(time * 2.6) + this.faucetBounce * 0.45;
      const hg = ctx.createRadialGradient(14, 10, 6, 14, 10, 64);
      hg.addColorStop(0, `rgba(255, 240, 185, ${glow.toFixed(3)})`);
      hg.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(14, 10, 64, 0, Math.PI * 2);
      ctx.fill();

      // Wall mounting ceramic tile plate
      ctx.fillStyle = P.creamWarm;
      ctx.beginPath();
      ctx.roundRect(-34, -22, 68, 52, 8);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = P.grout;
      ctx.stroke();

      // Brass/Chrome curved spout
      ctx.save();
      ctx.scale(idlePulse, 1 / idlePulse);
      ctx.translate(0, -bounce * 0.4);

      const brass = ctx.createLinearGradient(-12, -16, 42, 34);
      brass.addColorStop(0, '#fff2c4');
      brass.addColorStop(0.45, '#d9a44a');
      brass.addColorStop(1, '#85561c');

      ctx.beginPath();
      ctx.moveTo(-14, 8);
      ctx.lineTo(26, 8);
      ctx.quadraticCurveTo(44, 8, 44, 28);
      ctx.lineTo(44, 38);
      ctx.lineTo(26, 38);
      ctx.lineTo(26, 26);
      ctx.quadraticCurveTo(26, 22, 18, 22);
      ctx.lineTo(-14, 22);
      ctx.closePath();
      ctx.fillStyle = brass;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = P.grout;
      ctx.stroke();

      // Specular gleam on spout
      ctx.strokeStyle = 'rgba(255, 255, 240, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-4, 12);
      ctx.lineTo(26, 12);
      ctx.stroke();

      // Red (hot) & Blue (cold) retro ceramic cross-handles
      const drawKnob = (kx, ky, color, spin) => {
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(spin);
        // Handle bars
        ctx.fillStyle = '#e6c373';
        ctx.fillRect(-15, -4, 30, 8);
        ctx.strokeStyle = P.grout;
        ctx.lineWidth = 2;
        ctx.strokeRect(-15, -4, 30, 8);
        // Colored ceramic cap
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(-2.5, -2.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const spin = this.faucetBounce * Math.PI * 0.9;
      drawKnob(-16, -8 - bounce * 0.5, '#d94d34', spin);
      drawKnob(16, -8 - bounce * 0.5, '#2b86a8', -spin);

      // Cute hanging shimmering water drop when idle (invites tapping!)
      const dropCycle = (time * 0.75) % 1;
      if (this.faucetWaterTimer <= 0) {
        const dy = 40 + dropCycle * dropCycle * 44;
        const dr = 4.5 * (1 - dropCycle * 0.35);
        ctx.fillStyle = 'rgba(218, 248, 252, ' + (0.85 * (1 - dropCycle * 0.6)).toFixed(2) + ')';
        ctx.beginPath();
        ctx.moveTo(35, dy - dr * 1.5);
        ctx.quadraticCurveTo(35 + dr, dy, 35, dy + dr);
        ctx.quadraticCurveTo(35 - dr, dy, 35, dy - dr * 1.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(34, 58, 72, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        // Lush splashing water stream pouring out of faucet!
        const wAlpha = Math.min(1, this.faucetWaterTimer * 2.2);
        ctx.fillStyle = `rgba(224, 248, 252, ${(0.82 * wAlpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(28, 38);
        ctx.quadraticCurveTo(35 + Math.sin(time * 28) * 4, 72, 56, 114);
        ctx.lineTo(32, 114);
        ctx.quadraticCurveTo(26, 72, 42, 38);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(56, 128, 152, ${(0.65 * wAlpha).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
      ctx.restore();
    }
  }

  AWA.SentoRoom = SentoRoom;
})();
