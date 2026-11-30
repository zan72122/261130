(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  class FeltWorld {
    constructor() {
      this.snowflakes = [];
      this.steamPuffs = [];
      this.particles = [];
      this.pawprints = [];
      this.flyingThreads = [];
      this.flowers = [];
      this.trees = [];
      this.pinecones = [];

      // Smoothly interpolated current stage atmosphere
      this.currentStageBlend = 0;
      this.snowAccum = 0.12;
      this.fairyGlow = 0;
      this.hearthGlow = 0.15;
      this.sunbeamStrength = 0.45;
      this.snowRate = 0.35;
      this.snowSize = 1.0;

      this.ballBounce = M.YARN_COLORS.map(() => 0);

      this._initProps();
      this._initSnow();
      // Pre-bake the entire static felt snow ground, mossy hills, brook base & cabin decor basket ONCE!
      this.terrainChunks = this._bakeTerrainChunks();
    }

    _initProps() {
      const rng = M.seededRandom(20261130);

      this.trees = [
        { x: 96, y: 505, scale: 0.96, layer: 'mid', seed: 11 },
        { x: 204, y: 472, scale: 0.48, layer: 'back', seed: 12 },
        { x: 112, y: 842, scale: 1.15, layer: 'front', seed: 13 },
        { x: 760, y: 510, scale: 0.52, layer: 'back', seed: 14 },
        { x: 865, y: 492, scale: 0.56, layer: 'back', seed: 15 },
        { x: 1110, y: 518, scale: 0.72, layer: 'back', seed: 16 },
        { x: 1290, y: 506, scale: 0.92, layer: 'back', seed: 17 },
        { x: 1445, y: 486, scale: 0.84, layer: 'back', seed: 18 },
        { x: 1555, y: 518, scale: 0.78, layer: 'back', seed: 19 },
        { x: 1265, y: 822, scale: 1.04, layer: 'front', seed: 20 },
        { x: 1898, y: 505, scale: 0.88, layer: 'back', seed: 21 },
        { x: 1960, y: 432, scale: 0.74, layer: 'back', seed: 22 },
        { x: 2180, y: 406, scale: 0.82, layer: 'back', seed: 23 },
        { x: 2415, y: 438, scale: 0.88, layer: 'back', seed: 24 },
        { x: 2545, y: 565, scale: 1.06, layer: 'mid', seed: 25 },
        { x: 2515, y: 815, scale: 1.16, layer: 'front', seed: 26 },
        { x: 1905, y: 830, scale: 0.95, layer: 'front', seed: 27 },
      ];

      this.pinecones = [
        { x: 468, y: 768, scale: 1.05 },
        { x: 1095, y: 565, scale: 0.78 },
        { x: 1525, y: 742, scale: 0.92 },
        { x: 1965, y: 752, scale: 0.95 },
        { x: 2395, y: 748, scale: 0.88 },
      ];

      const petalCols = ['#e67a63', '#f4ead2', '#64a3b5', '#efc156', '#d96f86'];
      const hillClusters = [
        { cx: 885, cy: 695, rx: 125, ry: 48, count: 12, unlockWrap: 4 },
        { cx: 1365, cy: 690, rx: 110, ry: 42, count: 9, unlockWrap: 18 },
        { cx: 2180, cy: 610, rx: 145, ry: 55, count: 10, unlockWrap: 42 },
      ];
      for (const hc of hillClusters) {
        for (let i = 0; i < hc.count; i++) {
          const ang = rng() * Math.PI * 2;
          const rad = 0.25 + rng() * 0.75;
          this.flowers.push({
            x: hc.cx + Math.cos(ang) * hc.rx * rad,
            y: hc.cy + Math.sin(ang) * hc.ry * rad,
            scale: 0.75 + rng() * 0.6,
            petalColor: petalCols[Math.floor(rng() * petalCols.length)],
            centerColor: rng() > 0.5 ? '#f5d26a' : '#8d482b',
            bloom: hc.unlockWrap <= 4 ? 0.55 + rng() * 0.45 : 0,
            unlockWrap: hc.unlockWrap,
            phase: rng() * Math.PI * 2,
          });
        }
      }
    }

    _initSnow() {
      const rng = M.seededRandom(88421);
      for (let i = 0; i < 140; i++) {
        const layer = i < 36 ? 0 : i < 108 ? 1 : 2;
        this.snowflakes.push({
          x: rng() * M.WORLD.width,
          y: rng() * M.WORLD.height,
          r: layer === 0 ? 1.8 + rng() * 2.2 : layer === 1 ? 2.6 + rng() * 3.0 : 6.0 + rng() * 7.0,
          vx: -10 - rng() * 14,
          vy: (layer === 0 ? 14 : layer === 1 ? 24 : 34) + rng() * 18,
          wobbleAmp: 12 + rng() * 20,
          wobbleSpd: 0.8 + rng() * 1.4,
          phase: rng() * Math.PI * 2,
          layer,
          alpha: layer === 2 ? 0.34 + rng() * 0.24 : 0.62 + rng() * 0.32,
        });
      }
    }

    // Pre-bake static felt ground, snow mounds, mossy hills, brook base, cabin decor basket & pinecones
    // into 3 horizontal chunks -> O(1) fast blit every frame!
    _bakeTerrainChunks() {
      const T = M.Textures;
      const w = M.WORLD.width;
      const h = M.WORLD.height;
      const full = document.createElement('canvas');
      full.width = w;
      full.height = h;
      const ctx = full.getContext('2d');

      // 1. Base felted snow tabletop/meadow ground
      const groundGrad = ctx.createLinearGradient(0, 440, 0, h);
      groundGrad.addColorStop(0, '#dcd0bc');
      groundGrad.addColorStop(0.28, '#ebe2d2');
      groundGrad.addColorStop(0.75, '#e2d5c1');
      groundGrad.addColorStop(1, '#cab9a1');
      ctx.fillStyle = groundGrad;
      ctx.beginPath();
      ctx.moveTo(0, 485);
      ctx.bezierCurveTo(420, 452, 860, 460, 1280, 488);
      ctx.bezierCurveTo(1650, 505, 2120, 438, w, 465);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = T.snowFeltPattern;
      ctx.fillRect(0, 430, w, h - 430);
      ctx.restore();

      // 2. Soft fuzzy snow mounds
      const snowMounds = [
        { cx: 640, cy: 560, rx: 245, ry: 95 },
        { cx: 1185, cy: 550, rx: 255, ry: 90 },
        { cx: 2180, cy: 590, rx: 400, ry: 170 },
      ];
      for (const sm of snowMounds) {
        const mg = ctx.createRadialGradient(sm.cx - 20, sm.cy - 45, 18, sm.cx, sm.cy, sm.rx);
        mg.addColorStop(0, '#f7f1e5');
        mg.addColorStop(0.65, '#e7dcc9');
        mg.addColorStop(1, 'rgba(210, 195, 174, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(sm.cx, sm.cy, sm.rx, sm.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Embroidered Mossy Olive-Green Felt Hills with soft snowy wool-tuft edges!
      const mossHills = [
        { cx: 885, cy: 690, rx: 248, ry: 112 },
        { cx: 1370, cy: 695, rx: 205, ry: 95 },
      ];
      for (const mh of mossHills) {
        ctx.save();
        const g = ctx.createRadialGradient(mh.cx - 35, mh.cy - 55, 18, mh.cx, mh.cy, mh.rx);
        g.addColorStop(0, '#889059');
        g.addColorStop(0.55, '#6b7344');
        g.addColorStop(1, '#4b522e');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(mh.cx, mh.cy, mh.rx, mh.ry, 0, Math.PI, Math.PI * 2);
        ctx.quadraticCurveTo(mh.cx + mh.rx * 0.4, mh.cy + 48, mh.cx, mh.cy + 42);
        ctx.quadraticCurveTo(mh.cx - mh.rx * 0.4, mh.cy + 48, mh.cx - mh.rx, mh.cy);
        ctx.closePath();
        ctx.fill();

        ctx.clip();
        ctx.fillStyle = T.feltPattern;
        ctx.fillRect(mh.cx - mh.rx, mh.cy - mh.ry, mh.rx * 2, mh.ry + 55);
        ctx.restore();

        // Soft cotton-wool radial snow tufts gently feathering the lower hem of the mossy hill
        for (let k = -4; k <= 4; k++) {
          const tx = mh.cx + k * (mh.rx * 0.22);
          const ty = mh.cy + 30 + Math.cos(k * 1.4) * 9;
          const tg = ctx.createRadialGradient(tx, ty, 4, tx, ty, 44);
          tg.addColorStop(0, 'rgba(242, 234, 220, 0.78)');
          tg.addColorStop(0.6, 'rgba(235, 224, 206, 0.35)');
          tg.addColorStop(1, 'rgba(235, 224, 206, 0)');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.ellipse(tx, ty, 44, 20, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Sparkling Felt Winter Brook tapering organically from the distant snowbank!
      const bx = M.WORLD.brookX;
      const bw = M.WORLD.brookWidth;
      ctx.save();
      // Bank shadow
      ctx.fillStyle = 'rgba(42, 54, 62, 0.22)';
      ctx.beginPath();
      ctx.moveTo(bx + 128, 488);
      ctx.bezierCurveTo(bx + 75, 535, bx + 42, 665, bx - 38, h);
      ctx.lineTo(bx + bw + 52, h);
      ctx.bezierCurveTo(bx + bw + 12, 680, bx + bw - 35, 545, bx + 166, 488);
      ctx.closePath();
      ctx.fill();

      // Icy-teal felt water body
      const waterGrad = ctx.createLinearGradient(bx, 488, bx + bw, h);
      waterGrad.addColorStop(0, '#6aa3b6');
      waterGrad.addColorStop(0.45, '#427c90');
      waterGrad.addColorStop(1, '#2b5868');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.moveTo(bx + 134, 488);
      ctx.bezierCurveTo(bx + 85, 538, bx + 54, 665, bx - 22, h);
      ctx.lineTo(bx + bw + 36, h);
      ctx.bezierCurveTo(bx + bw - 2, 680, bx + bw - 44, 545, bx + 162, 488);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(bx - 30, 486, bw + 90, h - 486);
      ctx.restore();

      // Overlapping snowy ridge cap smoothly tucking the brook's vanishing point into the hillside!
      const capG = ctx.createRadialGradient(bx + 148, 492, 6, bx + 148, 492, 95);
      capG.addColorStop(0, '#e5d9c5');
      capG.addColorStop(0.65, '#dcd0bc');
      capG.addColorStop(1, 'rgba(220, 208, 188, 0)');
      ctx.fillStyle = capG;
      ctx.beginPath();
      ctx.ellipse(bx + 148, 492, 95, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Felt stepping stones along brook banks
      const stones = [
        [bx + 42, 622, 24, 12],
        [bx + 32, 650, 18, 10],
        [bx + bw - 26, 626, 26, 13],
        [bx + bw - 16, 654, 19, 10],
      ];
      for (const [sx, sy, srx, sry] of stones) {
        ctx.fillStyle = '#9e978e';
        ctx.beginPath();
        ctx.ellipse(sx, sy, srx, sry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ebe4d6';
        ctx.beginPath();
        ctx.ellipse(sx - 2, sy - 3, srx * 0.65, sry * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Decorative cozy wicker yarn basket inside the cabin mid-ground
      this._drawCabinDecorBasket(ctx, 608, 466);

      // 6. Scattered felt pinecones
      for (const pc of this.pinecones) {
        T.drawPinecone(ctx, pc.x, pc.y, pc.scale);
      }

      // Slice into 3 fast GPU-friendly chunks (960x900 each)
      const chunkW = 960;
      const chunks = [];
      for (let i = 0; i < 3; i++) {
        const cc = document.createElement('canvas');
        cc.width = chunkW;
        cc.height = h;
        const cctx = cc.getContext('2d');
        cctx.drawImage(full, i * chunkW, 0, chunkW, h, 0, 0, chunkW, h);
        chunks.push({ canvas: cc, offsetX: i * chunkW, width: chunkW });
      }
      return chunks;
    }

    bounceYarnBall(idx) {
      if (idx >= 0 && idx < this.ballBounce.length) {
        this.ballBounce[idx] = 1.0;
      }
    }

    addPawprint(x, y) {
      this.pawprints.push({ x, y, age: 0, maxAge: 11.5 });
      if (this.pawprints.length > 26) this.pawprints.shift();
    }

    spawnWoolPuff(x, y, color) {
      for (let i = 0; i < 4; i++) {
        this.particles.push({
          kind: 'puff',
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 26,
          vy: -16 - Math.random() * 22,
          r: 4 + Math.random() * 5,
          color: color || 'rgba(255, 246, 230, 0.82)',
          age: 0,
          maxAge: 1.1 + Math.random() * 0.7,
        });
      }
    }

    spawnNoteSpark(x, y, color) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 28 + Math.random() * 44;
        this.particles.push({
          kind: 'star',
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 26,
          r: 5 + Math.random() * 4,
          color: color || '#fae08a',
          age: 0,
          maxAge: 0.95 + Math.random() * 0.45,
        });
      }
    }

    spawnHeartPuff(x, y) {
      this.particles.push({
        kind: 'heart',
        x,
        y,
        vx: (Math.random() - 0.5) * 18,
        vy: -32 - Math.random() * 16,
        r: 9 + Math.random() * 4,
        color: '#e56c78',
        age: 0,
        maxAge: 1.65,
      });
    }

    spawnMilestoneBurst(x, y) {
      const cols = ['#fae08a', '#e86f66', '#7bc1d4', '#fbf4e2'];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const spd = 48 + Math.random() * 64;
        this.particles.push({
          kind: i % 3 === 0 ? 'heart' : 'star',
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          r: 6 + Math.random() * 5,
          color: cols[i % cols.length],
          age: 0,
          maxAge: 1.35 + Math.random() * 0.55,
        });
      }
    }

    spawnHeartClimaxCelebration(cx, cy) {
      for (let i = 0; i < 28; i++) {
        const u = (i / 28) * Math.PI * 2;
        const hx = cx + 195 * Math.pow(Math.sin(u), 3);
        const hy =
          cy -
          145 *
            ((13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 16);
        this.particles.push({
          kind: i % 2 === 0 ? 'heart' : 'star',
          x: hx,
          y: hy,
          vx: (hx - cx) * 0.18,
          vy: -28 - Math.random() * 25,
          r: 8 + Math.random() * 5,
          color: i % 2 === 0 ? '#f48586' : '#ffe394',
          age: 0,
          maxAge: 2.2 + Math.random() * 1.1,
        });
      }
    }

    spawnFlyingThread(sx, sy, tx, ty, colorIdx) {
      this.flyingThreads.push({
        sx,
        sy,
        tx,
        ty,
        color: M.YARN_COLORS[colorIdx % M.YARN_COLORS.length],
        t: 0,
      });
    }

    update(dt, wrapCount, time) {
      const targetStageIdx = M.getStageIndex(wrapCount);
      this.currentStageBlend = M.lerp(this.currentStageBlend, targetStageIdx, Math.min(1, dt * 1.8));

      const i0 = Math.floor(this.currentStageBlend);
      const i1 = Math.min(M.STAGES.length - 1, i0 + 1);
      const f = this.currentStageBlend - i0;
      const st0 = M.STAGES[i0];
      const st1 = M.STAGES[i1];

      this.snowRate = M.lerp(st0.snowRate, st1.snowRate, f);
      this.snowSize = M.lerp(st0.snowSize, st1.snowSize, f);
      this.snowAccum = M.lerp(this.snowAccum, M.lerp(st0.snowAccumTarget, st1.snowAccumTarget, f), dt * 0.45);
      this.fairyGlow = M.lerp(st0.fairyLights, st1.fairyLights, f);
      this.hearthGlow = M.lerp(st0.hearthGlow, st1.hearthGlow, f);
      this.sunbeamStrength = M.lerp(st0.sunbeamStrength, st1.sunbeamStrength, f);

      for (let i = 0; i < this.ballBounce.length; i++) {
        this.ballBounce[i] = Math.max(0, this.ballBounce[i] - dt * 3.4);
      }

      for (const fl of this.flowers) {
        if (wrapCount >= fl.unlockWrap && fl.bloom < 1) {
          fl.bloom = Math.min(1, fl.bloom + dt * 0.25);
        }
      }

      for (const sf of this.snowflakes) {
        const speedMult = 0.7 + this.snowRate * 0.35;
        sf.x += (sf.vx + Math.sin(time * sf.wobbleSpd + sf.phase) * sf.wobbleAmp) * dt * speedMult;
        sf.y += sf.vy * dt * speedMult;
        if (sf.y > M.WORLD.height + 24) {
          sf.y = -24;
          sf.x = Math.random() * M.WORLD.width;
        }
        if (sf.x < -30) sf.x = M.WORLD.width + 20;
        if (sf.x > M.WORLD.width + 30) sf.x = -20;
      }

      if (Math.random() < dt * 2.4) {
        this.steamPuffs.push({
          x: 1178 + (Math.random() - 0.5) * 18,
          y: 226,
          vx: 6 + (Math.random() - 0.5) * 10,
          vy: -22 - Math.random() * 14,
          r: 8 + Math.random() * 6,
          age: 0,
          maxAge: 3.4 + Math.random() * 1.4,
        });
      }
      for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
        const sp = this.steamPuffs[i];
        sp.age += dt;
        sp.x += (sp.vx + Math.sin(time * 1.6 + i) * 6) * dt;
        sp.y += sp.vy * dt;
        sp.r += dt * 4.5;
        if (sp.age >= sp.maxAge) this.steamPuffs.splice(i, 1);
      }

      if (wrapCount >= M.MILESTONES.CLIMAX_HEARTH && Math.random() < dt * 2.1) {
        const a = Math.random() * Math.PI * 2;
        const rad = 70 + Math.random() * 145;
        this.particles.push({
          kind: Math.random() > 0.45 ? 'star' : 'heart',
          x: M.WORLD.heartCenterX + Math.cos(a) * rad,
          y: M.WORLD.heartCenterY + Math.sin(a) * rad * 0.72,
          vx: (Math.random() - 0.5) * 14,
          vy: -18 - Math.random() * 18,
          r: 5 + Math.random() * 4,
          color: Math.random() > 0.4 ? '#ffe28f' : '#f28488',
          age: 0,
          maxAge: 2.2 + Math.random() * 1.2,
        });
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-dt * 1.4);
        if (p.age >= p.maxAge) this.particles.splice(i, 1);
      }

      for (let i = this.pawprints.length - 1; i >= 0; i--) {
        this.pawprints[i].age += dt;
        if (this.pawprints[i].age >= this.pawprints[i].maxAge) {
          this.pawprints.splice(i, 1);
        }
      }

      for (let i = this.flyingThreads.length - 1; i >= 0; i--) {
        this.flyingThreads[i].t += dt * 2.4;
        if (this.flyingThreads[i].t >= 1) this.flyingThreads.splice(i, 1);
      }
    }

    drawBackground(ctx, camLeft, camRight, time, wrapCount, camTop = 0, camBottom = M.WORLD.height) {
      const T = M.Textures;
      const i0 = Math.floor(this.currentStageBlend);
      const i1 = Math.min(M.STAGES.length - 1, i0 + 1);
      const f = this.currentStageBlend - i0;
      const st0 = M.STAGES[i0];
      const st1 = M.STAGES[i1];
      const topY = Math.min(0, camTop - 40);

      // 1. Live winter sky gradient (seamlessly extends upward when zoomed out)
      const skyTop = M.lerpColor(st0.skyTop, st1.skyTop, f);
      const skyBot = M.lerpColor(st0.skyBottom, st1.skyBottom, f);
      if (topY < 0) {
        ctx.fillStyle = skyTop;
        ctx.fillRect(camLeft - 60, topY, camRight - camLeft + 120, -topY + 4);
      }
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 540);
      skyGrad.addColorStop(0, skyTop);
      skyGrad.addColorStop(1, skyBot);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(camLeft - 60, 0, camRight - camLeft + 120, 560);

      // Twilight twinkling sky stars during Stage 4 & 5
      if (this.fairyGlow > 0.35) {
        const rng = M.seededRandom(31415);
        for (let s = 0; s < 36; s++) {
          const sx = 860 + rng() * 1780;
          const sy = 28 + rng() * 260;
          if (sx < camLeft - 20 || sx > camRight + 20) continue;
          const tw = 0.5 + 0.5 * Math.sin(time * 2.5 + s * 1.9);
          ctx.fillStyle = `rgba(255, 245, 206, ${(this.fairyGlow - 0.35) * 1.3 * tw})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5 + (s % 3) * 0.9, 0, Math.PI * 2);
          ctx.fill();
          if (camTop < -20 && sx > 1430) {
            const syHigh = topY + 24 + ((sy * 1.7) % Math.max(40, -topY));
            if (syHigh < 24) {
              ctx.beginPath();
              ctx.arc(sx, syHigh, 1.4 + (s % 3) * 0.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // Distant snowy ridge silhouette
      ctx.save();
      ctx.fillStyle = M.lerpColor('#93a2a8', '#425274', M.clamp((this.currentStageBlend - 1) / 4, 0, 1));
      ctx.globalAlpha = 0.52;
      ctx.beginPath();
      ctx.moveTo(820, 480);
      for (let x = 820; x <= M.WORLD.width + 60; x += 140) {
        const y = 360 + Math.sin(x * 0.0042) * 48 + Math.cos(x * 0.011) * 20;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(M.WORLD.width + 60, 580);
      ctx.lineTo(820, 580);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Distant snow layer outside window
      this._drawSnowLayer(ctx, 0, camLeft, camRight, camTop, camBottom);

      // 2. Pre-baked cozy cabin interior, shelf alcove, draped shawl, window & ceramic mug!
      if (T.cabinBackdrop && camLeft < 1480) {
        if (camTop < 2) {
          this._drawCabinUpperExtension(ctx, topY);
        }
        ctx.drawImage(T.cabinBackdrop, 0, 0);
      }

      // Live curling warm steam rising from ceramic mug
      if (camLeft < 1300 && camRight > 1060) {
        for (const sp of this.steamPuffs) {
          const alpha = Math.sin((sp.age / sp.maxAge) * Math.PI) * 0.34;
          ctx.fillStyle = `rgba(255, 248, 236, ${alpha})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Soft sunlit window diagonal beam
      if (this.sunbeamStrength > 0.1 && camLeft < 1680) {
        ctx.save();
        const beamGrad = ctx.createLinearGradient(1220, 40, 620, 680);
        beamGrad.addColorStop(0, `rgba(255, 234, 178, ${0.26 * this.sunbeamStrength})`);
        beamGrad.addColorStop(0.55, `rgba(255, 214, 148, ${0.12 * this.sunbeamStrength})`);
        beamGrad.addColorStop(1, 'rgba(255, 200, 128, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(1065, 28);
        ctx.lineTo(1380, 28);
        ctx.lineTo(860, 780);
        ctx.lineTo(420, 780);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 4. Ultra-fast pre-baked terrain chunks (felt snow ground, mossy hills, brook base, cabin basket!)
      for (const ch of this.terrainChunks) {
        if (ch.offsetX + ch.width < camLeft - 40 || ch.offsetX > camRight + 40) continue;
        ctx.drawImage(ch.canvas, ch.offsetX, 0);
      }

      // Seamless lower snow tabletop & brook extension when camera zooms out past WORLD.height
      if (camBottom > M.WORLD.height - 2) {
        const extH = camBottom - M.WORLD.height + 50;
        ctx.save();
        ctx.fillStyle = '#cab9a1';
        ctx.fillRect(camLeft - 60, M.WORLD.height - 2, camRight - camLeft + 120, extH);
        ctx.fillStyle = T.snowFeltPattern;
        ctx.fillRect(camLeft - 60, M.WORLD.height - 2, camRight - camLeft + 120, extH);

        const bxExt = M.WORLD.brookX;
        const bwExt = M.WORLD.brookWidth;
        if (bxExt + bwExt + 60 > camLeft && bxExt - 60 < camRight) {
          ctx.fillStyle = 'rgba(42, 54, 62, 0.22)';
          ctx.fillRect(bxExt - 38, M.WORLD.height - 2, bwExt + 90, extH);
          ctx.fillStyle = '#2b5868';
          ctx.fillRect(bxExt - 22, M.WORLD.height - 2, bwExt + 58, extH);
          ctx.fillStyle = T.feltPattern;
          ctx.fillRect(bxExt - 22, M.WORLD.height - 2, bwExt + 58, extH);
        }
        ctx.restore();
      }

      // 5. Live animated stitched cream-ice ripples on the winter brook
      const bx = M.WORLD.brookX;
      const bw = M.WORLD.brookWidth;
      if (bx + bw > camLeft - 40 && bx < camRight + 40) {
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 246, 252, 0.56)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.setLineDash([12, 16]);
        ctx.lineDashOffset = -time * 28;
        for (let r = 0; r < 4; r++) {
          const rxOff = bx + 112 + r * 24;
          ctx.beginPath();
          ctx.moveTo(rxOff + 24, 512);
          ctx.bezierCurveTo(rxOff - 16, 610, rxOff + 10, 725, rxOff - 44, M.WORLD.height);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 6. Blooming embroidered wildflowers on mossy hills
      for (const fl of this.flowers) {
        if (fl.x < camLeft - 30 || fl.x > camRight + 30) continue;
        const sway = Math.sin(time * 2.1 + fl.phase) * 0.08;
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.rotate(sway);
        T.drawEmbroideredFlower(ctx, 0, 0, fl.scale, fl.petalColor, fl.centerColor, fl.bloom);
        ctx.restore();
      }

      // 7. Back & mid cached miniature felt pine trees (fast blit!)
      for (const tr of this.trees) {
        if (tr.layer === 'front') continue;
        if (tr.x < camLeft - 120 || tr.x > camRight + 120) continue;
        T.drawMiniPineTree(ctx, tr.x, tr.y, tr.scale, this.snowAccum, this.fairyGlow, tr.seed, time);
      }

      // 8. Fading cat pawprints in the snow (temporal trace!)
      for (const pp of this.pawprints) {
        const a = (1 - pp.age / pp.maxAge) * 0.42;
        ctx.fillStyle = `rgba(110, 86, 68, ${a})`;
        ctx.beginPath();
        ctx.ellipse(pp.x, pp.y, 4.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let t = -1; t <= 1; t++) {
          ctx.beginPath();
          ctx.arc(pp.x + t * 3.8, pp.y - 4.2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 9. Warm golden hearth glow & cozy stitched halo under the Giant Knitted Heart meadow!
      if (wrapCount >= 44 && camRight > 1860 && T.warmGlowSprite) {
        const heartIntensity = wrapCount >= M.MILESTONES.CLIMAX_HEARTH ? 1.0 : 0.42;
        const pulse = 0.92 + 0.08 * Math.sin(time * 2.2);
        ctx.save();
        ctx.globalAlpha = 0.56 * heartIntensity * pulse;
        ctx.drawImage(
          T.warmGlowSprite,
          M.WORLD.heartCenterX - 310,
          M.WORLD.heartCenterY - 245,
          620,
          520
        );
        ctx.restore();
      }
    }

    _drawCabinUpperExtension(ctx, topY) {
      const T = M.Textures;
      const extH = -topY + 8;
      ctx.save();

      // Continue left log cabin wall upward with matching horizontal felt logs
      const wallW = 830;
      ctx.fillStyle = '#5a3925';
      ctx.fillRect(-20, topY, wallW + 20, extH);

      const logH = 74;
      const firstRow = Math.floor((topY + 8) / logH) - 1;
      for (let row = firstRow; row < 0; row++) {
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
      }
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(-10, topY, wallW + 10, extH);

      // Continue alcove wall & vertical timber pillar upward
      ctx.fillStyle = '#6a4126';
      ctx.fillRect(760, topY, 286, extH);
      const pillarGrad = ctx.createLinearGradient(744, 0, 816, 0);
      pillarGrad.addColorStop(0, '#5a3822');
      pillarGrad.addColorStop(0.45, '#8f5e3b');
      pillarGrad.addColorStop(1, '#4a2b18');
      ctx.fillStyle = pillarGrad;
      ctx.fillRect(744, topY, 68, extH);

      // Continue wooden timber header above window frame (x = 1036 .. 1426)
      ctx.fillStyle = '#7c4e2f';
      ctx.fillRect(1036, topY, 390, extH);
      ctx.fillStyle = T.feltPattern;
      ctx.fillRect(744, topY, 682, extH);
      ctx.restore();
    }

    _drawCabinDecorBasket(ctx, x, y) {
      const T = M.Textures;
      ctx.save();
      ctx.translate(x, y);

      ctx.fillStyle = 'rgba(34, 18, 10, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 32, 82, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#8b5c34';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, -18, 66, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();

      T.drawYarnBall(ctx, -32, -24, 29, M.YARN_COLORS[0], 0, 0, false);
      T.drawYarnBall(ctx, 2, -34, 28, M.YARN_COLORS[2], 0, 0, false);
      T.drawYarnBall(ctx, 35, -20, 29, M.YARN_COLORS[3], 0, 0, false);
      T.drawYarnBall(ctx, -4, -12, 26, M.YARN_COLORS[2], 0, 0, false);

      const bGrad = ctx.createLinearGradient(-78, -20, 78, 35);
      bGrad.addColorStop(0, '#7c4e2a');
      bGrad.addColorStop(0.45, '#a87242');
      bGrad.addColorStop(1, '#5e391d');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(-76, -16);
      ctx.lineTo(76, -16);
      ctx.quadraticCurveTo(68, 34, 48, 36);
      ctx.lineTo(-48, 36);
      ctx.quadraticCurveTo(-68, 34, -76, -16);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(54, 28, 12, 0.42)';
      ctx.lineWidth = 2.4;
      for (let ry = -6; ry <= 28; ry += 10) {
        ctx.beginPath();
        ctx.moveTo(-70 + (ry + 10) * 0.35, ry);
        ctx.lineTo(70 - (ry + 10) * 0.35, ry);
        ctx.stroke();
      }
      for (let rx = -52; rx <= 52; rx += 16) {
        ctx.beginPath();
        ctx.moveTo(rx, -14);
        ctx.lineTo(rx * 0.82, 34);
        ctx.stroke();
      }

      ctx.fillStyle = '#996438';
      ctx.beginPath();
      ctx.roundRect(-80, -22, 160, 13, 6);
      ctx.fill();
      ctx.restore();
    }

    drawForeground(ctx, camLeft, camRight, time, camTop = 0, camBottom = M.WORLD.height) {
      const T = M.Textures;

      // Foreground snowy tufts framing bottom diorama edges
      const frontTufts = [
        { x: 185, y: 895, rx: 220, ry: 75 },
        { x: 690, y: 905, rx: 260, ry: 72 },
        { x: 1320, y: 900, rx: 290, ry: 74 },
        { x: 2050, y: 905, rx: 310, ry: 72 },
        { x: 2540, y: 892, rx: 220, ry: 76 },
      ];
      ctx.fillStyle = 'rgba(242, 234, 220, 0.72)';
      for (const ft of frontTufts) {
        if (ft.x + ft.rx < camLeft - 40 || ft.x - ft.rx > camRight + 40) continue;
        ctx.beginPath();
        ctx.ellipse(ft.x, ft.y, ft.rx, ft.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Foreground felt pine trees
      for (const tr of this.trees) {
        if (tr.layer !== 'front') continue;
        if (tr.x < camLeft - 120 || tr.x > camRight + 120) continue;
        T.drawMiniPineTree(ctx, tr.x, tr.y, tr.scale, this.snowAccum, this.fairyGlow, tr.seed, time);
      }

      // Flying colored yarn threads from basket to scarf
      for (const ft of this.flyingThreads) {
        const t = M.smoothstep(ft.t);
        const mx = (ft.sx + ft.tx) * 0.5;
        const my = Math.min(ft.sy, ft.ty) - 120;
        const cx = (1 - t) * (1 - t) * ft.sx + 2 * (1 - t) * t * mx + t * t * ft.tx;
        const cy = (1 - t) * (1 - t) * ft.sy + 2 * (1 - t) * t * my + t * t * ft.ty;

        ctx.save();
        ctx.strokeStyle = ft.color.light;
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 1 - t * 0.55;
        ctx.beginPath();
        ctx.moveTo(ft.sx, ft.sy);
        ctx.quadraticCurveTo(mx, my, cx, cy);
        ctx.stroke();

        ctx.fillStyle = ft.color.light;
        ctx.beginPath();
        ctx.arc(cx, cy, 7 * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Live particles
      for (const p of this.particles) {
        const life = 1 - p.age / p.maxAge;
        const alpha = M.clamp(life * 1.4, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        if (p.kind === 'puff') {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.r * (0.7 + (1 - life) * 0.6), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'star') {
          ctx.fillStyle = p.color;
          ctx.rotate(p.age * 2.6);
          this._drawFourPointStar(ctx, p.r * (0.6 + life * 0.5));
        } else if (p.kind === 'heart') {
          ctx.fillStyle = p.color;
          this._drawLittleHeart(ctx, p.r * (0.75 + Math.sin((1 - life) * Math.PI) * 0.35));
        }
        ctx.restore();
      }

      this._drawSnowLayer(ctx, 1, camLeft, camRight, camTop, camBottom);
      this._drawSnowLayer(ctx, 2, camLeft, camRight, camTop, camBottom);
    }

    _drawSnowLayer(ctx, layer, camLeft, camRight, camTop = 0, camBottom = M.WORLD.height) {
      const T = M.Textures;
      const totalInLayer = this.snowflakes.length;
      const activeStride = this.snowRate < 0.5 ? 2 : 1;
      const worldH = M.WORLD.height;

      const drawFlake = (x, y, r, alpha) => {
        if (layer === 2 && T.bokehSnowSprite) {
          ctx.globalAlpha = alpha;
          ctx.drawImage(T.bokehSnowSprite, x - r, y - r, r * 2, r * 2);
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#fffcf5';
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      ctx.save();
      for (let i = 0; i < totalInLayer; i += activeStride) {
        const sf = this.snowflakes[i];
        if (sf.layer !== layer) continue;
        if (sf.x < camLeft - 24 || sf.x > camRight + 24) continue;

        const r = sf.r * this.snowSize;
        drawFlake(sf.x, sf.y, r, sf.alpha);
        if (camTop < -20 && sf.y - worldH >= camTop - 24) {
          drawFlake(sf.x, sf.y - worldH, r, sf.alpha);
        }
        if (camBottom > worldH + 20 && sf.y + worldH <= camBottom + 24) {
          drawFlake(sf.x, sf.y + worldH, r, sf.alpha);
        }
      }
      ctx.restore();
    }

    drawScreenAtmosphereAndBasket(ctx, viewW, viewH, state, time) {
      const T = M.Textures;
      const stIdx = Math.round(this.currentStageBlend);
      const st = M.STAGES[M.clamp(stIdx, 0, M.STAGES.length - 1)];

      ctx.fillStyle = st.ambientWash;
      ctx.fillRect(0, 0, viewW, viewH);

      const vig = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.48,
        Math.min(viewW, viewH) * 0.34,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.72
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, st.vignette);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);

      // Foreground Woven Wicker Yarn Basket
      const basketMetrics = this.getBasketLayout(viewW, viewH);
      ctx.save();
      const bx = basketMetrics.x;
      const by = basketMetrics.y;
      const bw = basketMetrics.w;
      const bh = basketMetrics.h;

      ctx.fillStyle = 'rgba(28, 14, 8, 0.38)';
      ctx.beginPath();
      ctx.ellipse(bx, by + bh * 0.42, bw * 0.54, bh * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5e381c';
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - bh * 0.25, bw, bh * 0.65, 26);
      ctx.fill();

      for (let i = 0; i < basketMetrics.balls.length; i++) {
        const b = basketMetrics.balls[i];
        const isSel = i === state.activeColorIdx;
        const bounce = Math.sin(this.ballBounce[i] * Math.PI) * 14;
        const lift = (isSel ? 11 : 0) + bounce;
        const wobble = isSel ? time * 4.2 : 0;
        T.drawYarnBall(ctx, b.x, b.y - lift, b.r, M.YARN_COLORS[i], state.activePattern, wobble, isSel);
      }

      const frontGrad = ctx.createLinearGradient(bx - bw * 0.5, by, bx + bw * 0.5, by + bh * 0.55);
      frontGrad.addColorStop(0, '#7a4c28');
      frontGrad.addColorStop(0.5, '#a87141');
      frontGrad.addColorStop(1, '#613a1c');
      ctx.fillStyle = frontGrad;
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.52, by + 2);
      ctx.lineTo(bx + bw * 0.52, by + 2);
      ctx.quadraticCurveTo(bx + bw * 0.48, by + bh * 0.56, bx + bw * 0.36, by + bh * 0.58);
      ctx.lineTo(bx - bw * 0.36, by + bh * 0.58);
      ctx.quadraticCurveTo(bx - bw * 0.48, by + bh * 0.56, bx - bw * 0.52, by + 2);
      ctx.closePath();
      ctx.fill();

      // Woven rattan criss-cross stitches on foreground wicker basket
      ctx.strokeStyle = 'rgba(48, 24, 10, 0.42)';
      ctx.lineWidth = 2;
      for (let ry = 14; ry <= 38; ry += 11) {
        ctx.beginPath();
        ctx.moveTo(bx - bw * 0.48 + ry * 0.35, by + ry);
        ctx.lineTo(bx + bw * 0.48 - ry * 0.35, by + ry);
        ctx.stroke();
      }
      for (let rx = -bw * 0.36; rx <= bw * 0.36; rx += 22) {
        ctx.beginPath();
        ctx.moveTo(bx + rx, by + 4);
        ctx.lineTo(bx + rx * 0.9, by + bh * 0.54);
        ctx.stroke();
      }

      ctx.fillStyle = '#976236';
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.54, by - 4, bw * 1.08, 12, 6);
      ctx.fill();
      ctx.restore();

      // Tiny wordless Felt Sound Bell icon
      const bell = this.getBellButton(viewW, viewH);
      ctx.save();
      ctx.translate(bell.x, bell.y);
      ctx.fillStyle = 'rgba(72, 44, 24, 0.58)';
      ctx.beginPath();
      ctx.arc(0, 0, bell.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(246, 232, 200, 0.52)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = state.muted ? '#8e7d6c' : '#e8be63';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.quadraticCurveTo(10, -10, 11, 5);
      ctx.lineTo(13, 8);
      ctx.lineTo(-13, 8);
      ctx.lineTo(-11, 5);
      ctx.quadraticCurveTo(-10, -10, 0, -11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = state.muted ? '#6c5d4e' : '#c98e2b';
      ctx.beginPath();
      ctx.arc(0, 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (state.muted) {
        ctx.strokeStyle = '#e0665e';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(10, 10);
        ctx.stroke();
      }
      ctx.restore();

      // Cute wordless Giraffe Peek Button when panned right
      if (state.camX > 360) {
        const peek = this.getGiraffePeekButton(viewW, viewH);
        const alpha = M.clamp((state.camX - 360) / 240, 0, 0.92);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(peek.x, peek.y);
        ctx.fillStyle = 'rgba(74, 46, 26, 0.65)';
        ctx.beginPath();
        ctx.arc(0, 0, peek.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(246, 224, 172, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#e0b362';
        ctx.beginPath();
        ctx.roundRect(-5, -2, 9, 16, 4);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(2, -4, 10, 7, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b5a2b';
        ctx.beginPath();
        ctx.arc(-4, -13, 2.4, 0, Math.PI * 2);
        ctx.arc(2, -13, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c23a34';
        ctx.beginPath();
        ctx.roundRect(-8, 6, 15, 5, 2.5);
        ctx.fill();
        ctx.restore();
      }
    }

    getBasketLayout(viewW, viewH) {
      const compact = viewW < 760;
      const r = compact ? 22 : Math.min(30, Math.max(24, viewW * 0.025));
      const spacing = r * 2.15;
      const count = M.YARN_COLORS.length;
      const w = spacing * count + r * 1.1;
      const h = r * 2.55;
      const x = viewW * 0.5;
      const y = viewH - h * 0.56 - 6;

      const balls = [];
      const startX = x - ((count - 1) * spacing) * 0.5;
      for (let i = 0; i < count; i++) {
        balls.push({
          idx: i,
          x: startX + i * spacing,
          y: y - r * 0.36 + (i % 2 === 0 ? -2 : 2),
          r,
        });
      }
      return { x, y, w, h, balls };
    }

    getBellButton(viewW, _viewH) {
      return { x: viewW - 36, y: 36, r: 22 };
    }

    getGiraffePeekButton(_viewW, viewH) {
      return { x: 38, y: viewH * 0.48, r: 26 };
    }

    _drawFourPointStar(ctx, r) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rad = i % 2 === 0 ? r : r * 0.36;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    _drawLittleHeart(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.35);
      ctx.bezierCurveTo(-r * 0.9, -r * 0.45, -r * 0.85, -r * 1.1, 0, -r * 0.45);
      ctx.bezierCurveTo(r * 0.85, -r * 1.1, r * 0.9, -r * 0.45, 0, r * 0.35);
      ctx.closePath();
      ctx.fill();
    }
  }

  M.FeltWorld = FeltWorld;
})(window);
