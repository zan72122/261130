(function (global) {
  'use strict';

  const Hotaru = (global.Hotaru = global.Hotaru || {});
  const M = Hotaru.Math;

  class WashiBackdrop {
    constructor() {
      this.w = 1;
      this.h = 1;
      this.washiCanvas = null;
      this.fiberOverlay = null;
      this.skyStages = [null, null, null]; // 0: Crescent, 1: Half, 2: Full
      this.mistRibbons = [];
      this.stars = [];
      this.moonPos = { x: 0, y: 0, r: 24 };
      this.seed = 261130;
    }

    resize(w, h) {
      this.w = w;
      this.h = h;
      this.moonPos = {
        x: w * 0.175,
        y: h * 0.145,
        r: Math.max(18, Math.min(w, h) * 0.044),
      };
      this._buildWashiBase();
      this._buildFiberOverlay();
      this._buildSkyStage(0);
      this._buildSkyStage(1);
      this._buildSkyStage(2);
      this._initMistAndStars();
    }

    _buildWashiBase() {
      const w = this.w;
      const h = this.h;
      const c = M.createCanvas(w, h);
      const ctx = c.getContext('2d');

      // Warm unbleached handmade washi base gradient
      const bg = ctx.createRadialGradient(
        w * 0.5, h * 0.56, Math.min(w, h) * 0.06,
        w * 0.5, h * 0.5, Math.max(w, h) * 0.78
      );
      bg.addColorStop(0, '#e6dec9');
      bg.addColorStop(0.55, '#d7ceb8');
      bg.addColorStop(1, '#c3b89f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Low-res organic mottled paper pulp noise upscaled smoothly
      const nw = Math.max(64, Math.round(w * 0.22));
      const nh = Math.max(48, Math.round(h * 0.22));
      const nc = M.createCanvas(nw, nh);
      const nctx = nc.getContext('2d');
      const img = nctx.createImageData(nw, nh);
      const data = img.data;
      for (let y = 0; y < nh; y++) {
        for (let x = 0; x < nw; x++) {
          const n = M.fbm2D(x * 0.055, y * 0.055, 3, 412);
          const grain = M.valueNoise2D(x * 0.45, y * 0.45, 919);
          const v = (n * 0.72 + grain * 0.28);
          const idx = (y * nw + x) * 4;
          // Warm paper tone modulation
          data[idx] = Math.round(M.lerp(182, 238, v));
          data[idx + 1] = Math.round(M.lerp(172, 230, v));
          data[idx + 2] = Math.round(M.lerp(148, 206, v));
          data[idx + 3] = 95;
        }
      }
      nctx.putImageData(img, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(nc, 0, 0, w, h);
      ctx.restore();

      // Delicate kozo paper fibers & warm mineral flecks
      const rand = M.createRNG(this.seed + 7);
      ctx.lineCap = 'round';
      const fiberCount = Math.min(1800, Math.round((w * h) / 680));
      for (let i = 0; i < fiberCount; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 5 + rand() * 22;
        const ang = rand() * Math.PI * 2;
        const bend = (rand() - 0.5) * 8;
        ctx.strokeStyle = rand() > 0.45
          ? `rgba(246, 240, 224, ${0.06 + rand() * 0.1})`
          : `rgba(128, 118, 98, ${0.04 + rand() * 0.075})`;
        ctx.lineWidth = 0.5 + rand() * 0.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(
          x + Math.cos(ang) * len * 0.5 - Math.sin(ang) * bend,
          y + Math.sin(ang) * len * 0.5 + Math.cos(ang) * bend,
          x + Math.cos(ang) * len,
          y + Math.sin(ang) * len
        );
        ctx.stroke();
      }

      // Tiny aged bark/ink flecks in the paper
      const fleckCount = Math.min(360, Math.round((w * h) / 3600));
      for (let i = 0; i < fleckCount; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 0.6 + rand() * 2.1;
        ctx.fillStyle = rand() > 0.35
          ? `rgba(74, 64, 48, ${0.08 + rand() * 0.14})`
          : `rgba(150, 120, 72, ${0.07 + rand() * 0.11})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.7), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      this.washiCanvas = c;
    }

    _buildFiberOverlay() {
      // Subtle reusable fiber grain stamped over the whole painting so ink & light feel embedded in washi
      const tile = 256;
      const c = M.createCanvas(tile, tile);
      const ctx = c.getContext('2d');
      const rand = M.createRNG(this.seed + 313);
      for (let i = 0; i < 420; i++) {
        const x = rand() * tile;
        const y = rand() * tile;
        const len = 4 + rand() * 14;
        const ang = rand() * Math.PI * 2;
        ctx.strokeStyle = rand() > 0.5
          ? 'rgba(248, 242, 226, 0.032)'
          : 'rgba(30, 26, 20, 0.028)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
      this.fiberOverlay = c;
    }

    _buildSkyStage(stage) {
      // stage 0: Crescent (deep moody ink washes)
      // stage 1: Half Moon (noticeably brighter silver-sumi night + wider paper halo)
      // stage 2: Full Moon (radiant luminous golden-parchment night with soft translucent ink clouds)
      const w = this.w;
      const h = this.h;
      const c = M.createCanvas(w, h);
      const ctx = c.getContext('2d');
      const rand = M.createRNG(this.seed + 1000 + stage * 17);

      // Start from the washi paper base
      ctx.drawImage(this.washiCanvas, 0, 0);

      // Base vertical ink-wash veil (darkest at top, clearing toward lower horizon mist at y~0.70)
      const skyAlphaTop = stage === 0 ? 0.90 : stage === 1 ? 0.68 : 0.44;
      const skyAlphaMid = stage === 0 ? 0.72 : stage === 1 ? 0.46 : 0.24;
      const skyAlphaHor = stage === 0 ? 0.14 : stage === 1 ? 0.06 : 0.02;

      const vGrad = ctx.createLinearGradient(0, 0, 0, h * 0.76);
      vGrad.addColorStop(0, `rgba(17, 18, 20, ${skyAlphaTop})`);
      vGrad.addColorStop(0.32, `rgba(26, 27, 29, ${skyAlphaMid})`);
      vGrad.addColorStop(0.64, `rgba(48, 49, 47, ${skyAlphaMid * 0.45})`);
      vGrad.addColorStop(0.88, `rgba(92, 90, 82, ${skyAlphaHor})`);
      vGrad.addColorStop(1, 'rgba(130, 124, 110, 0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, w, h * 0.80);

      // Corner & side heavy sumi-e framing clouds (signature look of concept-hotaru-v2.webp)
      const cornerBoost = stage === 0 ? 1.0 : stage === 1 ? 0.72 : 0.44;
      const drawInkCloud = (cx, cy, rx, ry, rot, alpha, tone) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
        g.addColorStop(0, `rgba(${tone}, ${tone}, ${tone + 2}, ${alpha})`);
        g.addColorStop(0.55, `rgba(${tone + 10}, ${tone + 10}, ${tone + 9}, ${alpha * 0.62})`);
        g.addColorStop(0.84, `rgba(${tone + 26}, ${tone + 25}, ${tone + 22}, ${alpha * 0.2})`);
        g.addColorStop(1, `rgba(${tone + 32}, ${tone + 30}, ${tone + 26}, 0)`);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      // Top-left & top-right deep sumi-wash masses
      for (let i = 0; i < 28; i++) {
        const side = i % 2 === 0 ? 0 : 1;
        const cx = side === 0 ? w * (0.0 + rand() * 0.36) : w * (0.64 + rand() * 0.36);
        const cy = h * (-0.04 + rand() * 0.48);
        const rx = w * (0.12 + rand() * 0.22);
        const ry = h * (0.06 + rand() * 0.14);
        drawInkCloud(
          cx, cy, rx, ry,
          (rand() - 0.5) * 0.35,
          (0.16 + rand() * 0.24) * cornerBoost,
          16 + Math.floor(rand() * 22)
        );
      }

      // Upper arch framing the glowing crown space
      for (let i = 0; i < 16; i++) {
        const cx = w * (0.12 + rand() * 0.76);
        const cy = h * (-0.02 + rand() * 0.12);
        const rx = w * (0.14 + rand() * 0.20);
        const ry = h * (0.05 + rand() * 0.09);
        drawInkCloud(cx, cy, rx, ry, (rand() - 0.5) * 0.2, (0.18 + rand() * 0.22) * cornerBoost, 18);
      }

      // Painterly swirling horizontal sumi cloud bands (left & right sky)
      const bandCount = 24;
      for (let i = 0; i < bandCount; i++) {
        const isLeft = i < bandCount * 0.5;
        const bx = isLeft ? w * (0.02 + rand() * 0.30) : w * (0.66 + rand() * 0.32);
        const by = h * (0.16 + rand() * 0.42);
        const bw = w * (0.12 + rand() * 0.20);
        const bh = h * (0.015 + rand() * 0.04);
        const isMist = rand() > 0.56;
        if (isMist) {
          // Pale washi-mist streak sweeping across the ink clouds
          const mg = ctx.createRadialGradient(bx, by, 2, bx, by, bw);
          const mAlpha = stage === 0 ? 0.16 : stage === 1 ? 0.24 : 0.30;
          mg.addColorStop(0, `rgba(222, 214, 194, ${mAlpha * (0.6 + rand() * 0.6)})`);
          mg.addColorStop(0.5, `rgba(196, 188, 168, ${mAlpha * 0.35})`);
          mg.addColorStop(1, 'rgba(196, 188, 168, 0)');
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate((rand() - 0.5) * 0.18);
          ctx.scale(1, bh / bw);
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(0, 0, bw, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          drawInkCloud(bx, by, bw, bh * 1.4, (rand() - 0.5) * 0.22, (0.12 + rand() * 0.18) * cornerBoost, 24);
        }
      }

      // Luminous warm washi negative-space clearing behind the central tree & along horizon
      const clearRadius = Math.max(w, h) * (stage === 0 ? 0.34 : stage === 1 ? 0.44 : 0.56);
      const clearAlpha = stage === 0 ? 0.58 : stage === 1 ? 0.72 : 0.84;
      const centerGlow = ctx.createRadialGradient(
        w * 0.5, h * 0.48, Math.min(w, h) * 0.04,
        w * 0.5, h * 0.48, clearRadius
      );
      if (stage === 2) {
        centerGlow.addColorStop(0, `rgba(244, 234, 200, ${clearAlpha})`);
        centerGlow.addColorStop(0.55, `rgba(226, 214, 180, ${clearAlpha * 0.55})`);
        centerGlow.addColorStop(1, 'rgba(220, 208, 178, 0)');
      } else {
        centerGlow.addColorStop(0, `rgba(232, 223, 198, ${clearAlpha})`);
        centerGlow.addColorStop(0.52, `rgba(208, 199, 176, ${clearAlpha * 0.42})`);
        centerGlow.addColorStop(1, 'rgba(196, 188, 168, 0)');
      }
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, w, h);

      // Lunar glow wash around the moon (stage-dependent!)
      const mp = this.moonPos;
      const moonHaloR = mp.r * (stage === 0 ? 4.2 : stage === 1 ? 8.5 : 14.5);
      const moonHaloA = stage === 0 ? 0.14 : stage === 1 ? 0.32 : 0.56;
      const mg = ctx.createRadialGradient(mp.x, mp.y, mp.r * 0.5, mp.x, mp.y, moonHaloR);
      mg.addColorStop(0, `rgba(255, 236, 170, ${moonHaloA})`);
      mg.addColorStop(0.32, `rgba(238, 218, 164, ${moonHaloA * 0.48})`);
      mg.addColorStop(0.7, `rgba(218, 208, 182, ${moonHaloA * 0.16})`);
      mg.addColorStop(1, 'rgba(218, 208, 182, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, w, h);

      // Soft pale horizon mist band separating dark ink sky from foreground meadow
      const horGrad = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.79);
      const horPeak = stage === 0 ? 0.62 : stage === 1 ? 0.72 : 0.78;
      horGrad.addColorStop(0, 'rgba(220, 212, 192, 0)');
      horGrad.addColorStop(0.55, `rgba(220, 212, 192, ${horPeak})`);
      horGrad.addColorStop(0.85, `rgba(206, 198, 178, ${horPeak * 0.65})`);
      horGrad.addColorStop(1, 'rgba(170, 164, 148, 0)');
      ctx.fillStyle = horGrad;
      ctx.fillRect(0, h * 0.56, w, h * 0.25);

      // Authentic tiny sumi-ink splatters in upper sky (seen in concept-hotaru-v2.webp)
      for (let i = 0; i < 65; i++) {
        const sx = rand() * w;
        const sy = rand() * h * 0.68;
        const sr = 0.6 + rand() * 2.4;
        ctx.fillStyle = `rgba(20, 20, 22, ${(0.12 + rand() * 0.28) * cornerBoost})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      this.skyStages[stage] = c;
    }

    _initMistAndStars() {
      const rand = M.createRNG(this.seed + 555);
      this.mistRibbons = [];
      for (let i = 0; i < 8; i++) {
        this.mistRibbons.push({
          x: rand() * this.w,
          y: this.h * (0.14 + (i / 8) * 0.56),
          rx: this.w * (0.18 + rand() * 0.22),
          ry: this.h * (0.025 + rand() * 0.045),
          speed: (6 + rand() * 12) * (i % 2 === 0 ? 1 : -0.7),
          alpha: 0.05 + rand() * 0.07,
          phase: rand() * Math.PI * 2,
          isLow: i >= 5,
        });
      }

      // Upper sky stars that awaken gently at Half Moon and shine richly at Full Moon (70+)
      this.stars = [];
      for (let i = 0; i < 72; i++) {
        const sx = rand() * this.w;
        const sy = rand() * this.h * 0.56;
        // Avoid clustering directly on top of the moon disc
        const dx = sx - this.moonPos.x;
        const dy = sy - this.moonPos.y;
        if (dx * dx + dy * dy < this.moonPos.r * this.moonPos.r * 5) continue;
        this.stars.push({
          x: sx,
          y: sy,
          r: 0.8 + rand() * 2.0,
          phase: rand() * Math.PI * 2,
          speed: 0.8 + rand() * 1.9,
          isGreen: rand() < 0.28,
          brightness: 0.45 + rand() * 0.55,
        });
      }
    }

    drawSky(ctx, time, state) {
      const w = this.w;
      const h = this.h;
      const stageBlend = state.moonStageSmooth; // 0..2 continuous smooth transition

      // Cross-fade between pre-rendered ink-wash sky plates for unmistakable stage shifts
      if (stageBlend <= 1) {
        ctx.drawImage(this.skyStages[0], 0, 0);
        if (stageBlend > 0.002) {
          ctx.save();
          ctx.globalAlpha = stageBlend;
          ctx.drawImage(this.skyStages[1], 0, 0);
          ctx.restore();
        }
      } else {
        ctx.drawImage(this.skyStages[1], 0, 0);
        const t = M.clamp(stageBlend - 1, 0, 1);
        if (t > 0.002) {
          ctx.save();
          ctx.globalAlpha = t;
          ctx.drawImage(this.skyStages[2], 0, 0);
          ctx.restore();
        }
      }

      // Subtle animated upper-sky mist drifting with time and breeze
      for (let i = 0; i < this.mistRibbons.length; i++) {
        const m = this.mistRibbons[i];
        if (m.isLow) continue;
        const driftX = ((m.x + time * m.speed + state.windAccum * 26) % (w + m.rx * 2) + (w + m.rx * 2)) % (w + m.rx * 2) - m.rx;
        const bobY = m.y + Math.sin(time * 0.22 + m.phase) * 8;
        ctx.save();
        ctx.translate(driftX, bobY);
        ctx.scale(1, m.ry / m.rx);
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, m.rx);
        const a = m.alpha * (0.75 + stageBlend * 0.35);
        g.addColorStop(0, `rgba(232, 224, 204, ${a})`);
        g.addColorStop(0.55, `rgba(210, 202, 182, ${a * 0.4})`);
        g.addColorStop(1, 'rgba(210, 202, 182, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Twinkling stars (faint shimmer from Half Moon, radiant starfield at Full Moon 70+)
      const starVis = M.smoothstep(0.65, 1.85, stageBlend);
      if (starVis > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.stars.length; i++) {
          const s = this.stars[i];
          const tw = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
          const alpha = starVis * s.brightness * tw * 0.85;
          if (alpha < 0.02) continue;
          const col = s.isGreen
            ? `rgba(205, 245, 130, ${alpha})`
            : `rgba(255, 238, 178, ${alpha})`;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * (0.8 + tw * 0.35), 0, Math.PI * 2);
          ctx.fill();
          if (s.r > 1.7) {
            ctx.fillStyle = s.isGreen
              ? `rgba(180, 236, 98, ${alpha * 0.28})`
              : `rgba(246, 210, 108, ${alpha * 0.28})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r * 3.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      this._drawMoon(ctx, time, stageBlend);
    }

    _drawMoon(ctx, time, stageBlend) {
      // stageBlend: 0 = Crescent, 1 = Half Moon, 2 = Full Moon
      const { x, y, r } = this.moonPos;
      const pulse = 1 + Math.sin(time * 0.65) * 0.025;
      const radius = r * (1 + stageBlend * 0.11);

      ctx.save();
      ctx.translate(x, y);

      // Soft outer lunar aura (grows dramatically across Crescent -> Half -> Full)
      const haloR = radius * (2.6 + stageBlend * 2.4) * pulse;
      const haloA = 0.20 + stageBlend * 0.24;
      const halo = ctx.createRadialGradient(0, 0, radius * 0.3, 0, 0, haloR);
      halo.addColorStop(0, `rgba(255, 240, 182, ${haloA})`);
      halo.addColorStop(0.35, `rgba(242, 206, 112, ${haloA * 0.45})`);
      halo.addColorStop(0.7, `rgba(225, 198, 128, ${haloA * 0.14})`);
      halo.addColorStop(1, 'rgba(225, 198, 128, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Tilt the crescent/half angle gracefully like concept-hotaru-v2.webp
      ctx.rotate(-0.56);

      // Render illuminated lunar disc with gold-leaf brush texture
      // Using an offscreen small scratch or direct geometric phase clip
      // Phase parameter k: -0.62 (slender crescent) -> 0.0 (half moon) -> +1.0 (full moon)
      let k;
      if (stageBlend <= 1) {
        k = M.lerp(-0.62, 0.02, M.easeInOutSine(stageBlend));
      } else {
        k = M.lerp(0.02, 1.0, M.easeInOutSine(stageBlend - 1));
      }

      // Build moon phase path (left half always illuminated circular arc; right terminator is an ellipse of rx = |k|*radius)
      const traceMoonPhase = () => {
        ctx.beginPath();
        ctx.arc(0, 0, radius, Math.PI * 0.5, Math.PI * 1.5, false);
        const termRx = Math.abs(k) * radius;
        if (k < 0) {
          ctx.ellipse(0, 0, termRx, radius, 0, -Math.PI * 0.5, Math.PI * 0.5, true);
        } else {
          ctx.ellipse(0, 0, Math.max(0.5, termRx), radius, 0, -Math.PI * 0.5, Math.PI * 0.5, false);
        }
        ctx.closePath();
      };

      traceMoonPhase();

      // Rich gold-leaf fill gradient
      const gold = ctx.createRadialGradient(-radius * 0.25, -radius * 0.15, radius * 0.08, 0, 0, radius * 1.15);
      gold.addColorStop(0, '#fff7d4');
      gold.addColorStop(0.45, '#f2cc6e');
      gold.addColorStop(0.85, '#cfa042');
      gold.addColorStop(1, '#a97b28');
      ctx.fillStyle = gold;
      ctx.fill();

      // Soft painterly mottled gold-leaf lunar wash clipped inside moon phase (no hard circles)
      ctx.save();
      ctx.clip();
      const m1 = ctx.createRadialGradient(-radius * 0.2, radius * 0.2, 1, -radius * 0.2, radius * 0.2, radius * 0.55);
      m1.addColorStop(0, 'rgba(142, 98, 28, 0.24)');
      m1.addColorStop(1, 'rgba(142, 98, 28, 0)');
      ctx.fillStyle = m1;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      const m2 = ctx.createRadialGradient(radius * 0.24, -radius * 0.2, 1, radius * 0.24, -radius * 0.2, radius * 0.5);
      m2.addColorStop(0, 'rgba(154, 108, 34, 0.18)');
      m2.addColorStop(1, 'rgba(154, 108, 34, 0)');
      ctx.fillStyle = m2;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      const m3 = ctx.createRadialGradient(-radius * 0.35, -radius * 0.25, 1, -radius * 0.35, -radius * 0.25, radius * 0.52);
      m3.addColorStop(0, 'rgba(255, 250, 224, 0.34)');
      m3.addColorStop(1, 'rgba(255, 250, 224, 0)');
      ctx.fillStyle = m3;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();

      // Delicate bright gold edge highlight along the actual moon phase silhouette
      traceMoonPhase();
      ctx.strokeStyle = 'rgba(255, 248, 212, 0.72)';
      ctx.lineWidth = 1.0;
      ctx.stroke();

      ctx.restore();
    }

    drawTreeBacklight(ctx, time, state) {
      // Warm golden backlight blooming on the washi behind the ancient tree as fireflies accumulate
      const w = this.w;
      const h = this.h;
      const density = M.clamp(state.fireflyCount / 45, 0, 1.35);
      const pulse = 0.92 + 0.08 * Math.sin(state.syncPhase);
      const crownBoost = state.crownLightSmooth; // ramps cleanly at 35+
      const cx = w * 0.5;
      const cy = h * 0.44;
      const r = Math.min(w * 0.44, h * 0.52) * (0.72 + density * 0.28 + crownBoost * 0.15);
      const a = (0.08 + density * 0.26 + crownBoost * 0.22 + state.reuniteGlow * 0.18) * pulse;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
      g.addColorStop(0, `rgba(255, 232, 152, ${Math.min(0.68, a * 1.15)})`);
      g.addColorStop(0.38, `rgba(244, 208, 108, ${Math.min(0.45, a * 0.68)})`);
      g.addColorStop(0.72, `rgba(195, 224, 118, ${Math.min(0.22, a * 0.26)})`);
      g.addColorStop(1, 'rgba(180, 210, 110, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawLowMist(ctx, time, state) {
      const w = this.w;
      const h = this.h;
      const stageBlend = state.moonStageSmooth;
      for (let i = 0; i < this.mistRibbons.length; i++) {
        const m = this.mistRibbons[i];
        if (!m.isLow) continue;
        const yPos = h * (0.71 + (i - 5) * 0.065);
        const driftX = ((m.x + time * m.speed * 0.8 + state.windAccum * 38) % (w + m.rx * 2) + (w + m.rx * 2)) % (w + m.rx * 2) - m.rx;
        ctx.save();
        ctx.translate(driftX, yPos + Math.sin(time * 0.35 + m.phase) * 5);
        ctx.scale(1, (m.ry * 0.72) / m.rx);
        const a = (0.08 + stageBlend * 0.04) * (0.8 + 0.2 * Math.sin(time * 0.4 + m.phase));
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, m.rx);
        g.addColorStop(0, `rgba(232, 226, 208, ${a})`);
        g.addColorStop(0.6, `rgba(212, 206, 188, ${a * 0.4})`);
        g.addColorStop(1, 'rgba(212, 206, 188, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawPaperGrainOverlay(ctx) {
      if (!this.fiberOverlay) return;
      ctx.save();
      const pat = ctx.createPattern(this.fiberOverlay, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, this.w, this.h);
      }
      ctx.restore();
    }
  }

  Hotaru.WashiBackdrop = WashiBackdrop;
})(window);
