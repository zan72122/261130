(function () {
  const Hana = (window.Hana = window.Hana || {});
  const M = Hana.Math;

  class Renderer {
    constructor(canvas, assets, world, cast) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.assets = assets;
      this.world = world;
      this.cast = cast;
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;
      this.tintCanvas = document.createElement('canvas');
      this.tintCanvas.width = 200;
      this.tintCanvas.height = 140;
      this.tintCtx = this.tintCanvas.getContext('2d');
      this.earthPattern = this.ctx.createPattern(this.assets.earthTex, 'repeat');
    }

    resize(cssWidth, cssHeight, dpr) {
      this.width = cssWidth;
      this.height = cssHeight;
      this.dpr = dpr;
      this.canvas.width = Math.round(cssWidth * dpr);
      this.canvas.height = Math.round(cssHeight * dpr);
    }

    getScale() {
      return (this.height / 620) * this.world.camZoom.value;
    }

    worldToScreen(wx, wy) {
      const s = this.getScale();
      const sx = this.width * 0.5 + wx * s;
      const sy = this.height * 0.5 - (wy - this.world.camCenterY.value) * s;
      return { x: sx, y: sy };
    }

    screenToWorld(sx, sy) {
      const s = this.getScale();
      const wx = (sx - this.width * 0.5) / s;
      const wy = this.world.camCenterY.value - (sy - this.height * 0.5) / s;
      return { x: wx, y: wy };
    }

    // Soft radial contact shadow helper (no hard dark discs!)
    _drawSoftShadow(ctx, x, y, rx, ry, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / Math.max(1, rx));
      const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
      g.addColorStop(0, `rgba(34, 22, 12, ${alpha.toFixed(3)})`);
      g.addColorStop(0.58, `rgba(34, 22, 12, ${(alpha * 0.48).toFixed(3)})`);
      g.addColorStop(1, 'rgba(34, 22, 12, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      const w = this.world;
      const t = w.time;
      const stepT = M.clayStep(t, 10);

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Sky, Soft Feathered Sunbeams, Stars & Clay Crescent Moon
      this._drawSky(ctx, stepT);

      // 2. Soft Out-of-Focus Distant Bokeh Clouds & Hills
      this._drawDistantBackdrop(ctx);

      // Enter world camera space (canvas Y downward -> world Y mapped as -wy)
      ctx.save();
      const scale = this.getScale();
      ctx.translate(this.width * 0.5, this.height * 0.5 + w.camCenterY.value * scale);
      ctx.scale(scale, scale);

      // 3. Midground Drifting Sculpted Clay Clouds & Grand Upper Cloud Bank (back layer)
      this._drawMidgroundClouds(ctx, stepT);
      this._drawGrandCloudBank(ctx, stepT, 'back');

      // 4. Sculpted Twisting Braided Clay Stem + Leaves
      this._drawStemLeaves(ctx, stepT, 'back');
      this._drawTwistingStem(ctx, stepT);
      this._drawStemLeaves(ctx, stepT, 'front');

      // 5. Cloud-Top Flower Meadow (60-flower climax!) + Front Cloud Rim Puffs
      this._drawCloudMeadow(ctx, stepT);
      this._drawGrandCloudBank(ctx, stepT, 'front');

      // 6. Sculpted Brown Clay Earth Mound + Warmth/Moisture + Clods + Thumbprints + Mole Burrow
      this._drawEarthMound(ctx, stepT);

      // 7. Bunny on Left Earth Mound
      this._drawBunny(ctx, stepT);

      // 8. Persistent Stem Flowers (sorted cleanly with soft radial shadows & night lantern halos)
      this._drawStemFlowers(ctx, stepT);

      // 9. Milestones on Dedicated Side Branches (always 100% readable!)
      this._drawBeehive(ctx, stepT);
      this._drawBirdNestAndChicks(ctx, stepT);

      // 10. Ladybug, Bees & Parent Bird
      this._drawLadybug(ctx, stepT);
      this._drawBees(ctx, stepT);
      this._drawParentBird(ctx, stepT);

      // 11. Drifting Fallen Petals & Ambient Motes
      this._drawDriftingPetals(ctx);
      this._drawMotes(ctx, t);

      // 12. Long-Press Clay Raincloud & Falling Glossy Raindrops
      this._drawRain(ctx, stepT);

      // 13. Transient Clay Sparkles, Hearts & Splashes
      this._drawParticles(ctx);

      ctx.restore(); // exit world camera

      // 14. Subtle Studio Lighting Glaze & Warm Macro Vignette
      this._drawAtmosphericFinish(ctx);

      ctx.restore();
    }

    _drawSky(ctx, stepT) {
      const th = this.world.theme;
      const W = this.width;
      const H = this.height;

      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, M.rgbStr(th.skyTop));
      skyGrad.addColorStop(0.55, M.rgbStr(th.skyMid));
      skyGrad.addColorStop(1, M.rgbStr(th.skyLow));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      // Soft warm sunlight & feathered diagonal shafts from top-left (no sharp rect edges!)
      if (th.sunAlpha > 0.02) {
        const sunX = W * 0.08;
        const sunY = H * (0.08 + th.sunsetFactor * 0.20);
        const rad = Math.max(W, H) * 0.78;
        const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, rad);
        glow.addColorStop(0, M.rgbStr(th.sunGlow, th.sunAlpha * 0.92));
        glow.addColorStop(0.42, M.rgbStr(th.sunGlow, th.sunAlpha * 0.34));
        glow.addColorStop(1, M.rgbStr(th.sunGlow, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);

        // Soft feathery sunbeam cones (elliptical radial washes angled diagonally)
        ctx.save();
        ctx.translate(sunX, sunY);
        ctx.rotate(0.55);
        for (let i = 0; i < 3; i++) {
          const cx = (i - 1) * W * 0.14;
          const cy = H * (0.45 + i * 0.08);
          const rx = W * 0.12;
          const ry = H * 0.58;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, ry / rx);
          const bg = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
          bg.addColorStop(0, M.rgbStr(th.sunGlow, th.sunAlpha * 0.22));
          bg.addColorStop(0.55, M.rgbStr(th.sunGlow, th.sunAlpha * 0.08));
          bg.addColorStop(1, M.rgbStr(th.sunGlow, 0));
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // Night sky: twinkling sculpted clay stars & glowing clay crescent moon
      if (th.nightFactor > 0.04) {
        const nf = th.nightFactor;
        const starImg = this.assets.star;
        ctx.save();
        for (let i = 0; i < this.world.stars.length; i++) {
          const st = this.world.stars[i];
          const twinkle = 0.55 + 0.45 * Math.sin(stepT * st.speed + st.phase);
          ctx.globalAlpha = nf * twinkle;
          const sz = 24 * st.scale;
          ctx.drawImage(starImg, st.nx * W - sz * 0.5, st.ny * H - sz * 0.5, sz, sz);
        }

        const mx = W * 0.15;
        const my = H * 0.17;
        const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 145);
        moonGlow.addColorStop(0, `rgba(255, 244, 194, ${(0.38 * nf).toFixed(3)})`);
        moonGlow.addColorStop(1, 'rgba(255, 244, 194, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(mx, my, 145, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = nf;
        const mSz = Math.min(W, H) * 0.135;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.sin(stepT * 0.6) * 0.04);
        ctx.drawImage(this.assets.moon, -mSz * 0.5, -mSz * 0.5, mSz, mSz);
        ctx.restore();
        ctx.restore();
      }
    }

    _drawDistantBackdrop(ctx) {
      const th = this.world.theme;
      const W = this.width;
      const H = this.height;
      const nf = th.nightFactor;

      ctx.save();
      // Soft painterly out-of-focus background cloud washes
      const cloudCol = M.lerpRGB(
        M.lerpRGB([252, 246, 238], th.cloudTint, th.cloudTintAlpha),
        [62, 82, 136],
        nf * 0.7
      );
      const puffs = [
        [0.06, 0.54, 0.25],
        [0.24, 0.64, 0.22],
        [0.82, 0.52, 0.26],
        [0.96, 0.66, 0.24],
        [0.70, 0.70, 0.19],
      ];
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const cx = p[0] * W;
        const cy = p[1] * H;
        const r = p[2] * Math.max(W, H);
        const g = ctx.createRadialGradient(cx, cy - r * 0.15, r * 0.05, cx, cy, r);
        g.addColorStop(0, M.rgbStr(cloudCol, 0.45));
        g.addColorStop(0.6, M.rgbStr(cloudCol, 0.18));
        g.addColorStop(1, M.rgbStr(cloudCol, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft dreamy out-of-focus foliage bokeh hills on left & right (low alpha feathering)
      const blobs = [
        [0.03, 0.88, 0.18, th.hillFar, 0.46],
        [0.12, 0.91, 0.14, th.hillNear, 0.36],
        [0.95, 0.86, 0.20, th.hillFar, 0.46],
        [0.85, 0.92, 0.15, th.hillNear, 0.34],
      ];
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const cx = b[0] * W;
        const cy = b[1] * H;
        const r = b[2] * Math.max(W, H);
        const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
        g.addColorStop(0, M.rgbStr(b[3], b[4]));
        g.addColorStop(0.55, M.rgbStr(b[3], b[4] * 0.45));
        g.addColorStop(1, M.rgbStr(b[3], 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawTintedCloud(ctx, img, wx, wy, drawW, drawH, alpha) {
      const th = this.world.theme;
      ctx.save();
      if (alpha !== undefined) ctx.globalAlpha = alpha;
      if (th.cloudTintAlpha > 0.04) {
        const tc = this.tintCanvas;
        const tctx = this.tintCtx;
        if (tc.width < img.width || tc.height < img.height) {
          tc.width = Math.max(tc.width, img.width);
          tc.height = Math.max(tc.height, img.height);
        }
        // Clear full scratch canvas to prevent any stray edge artifacts!
        tctx.globalCompositeOperation = 'source-over';
        tctx.clearRect(0, 0, tc.width, tc.height);
        tctx.drawImage(img, 0, 0);
        tctx.globalCompositeOperation = 'source-atop';
        tctx.fillStyle = M.rgbStr(th.cloudTint, th.cloudTintAlpha);
        tctx.fillRect(0, 0, img.width, img.height);
        tctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(tc, 0, 0, img.width, img.height, wx - drawW * 0.5, -wy - drawH * 0.5, drawW, drawH);
      } else {
        ctx.drawImage(img, wx - drawW * 0.5, -wy - drawH * 0.5, drawW, drawH);
      }
      ctx.restore();
    }

    _drawMidgroundClouds(ctx, stepT) {
      const clouds = this.world.driftingClouds;
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const img = this.assets.cloudsSmall[c.variant];
        const bob = Math.sin(stepT * 0.9 + i * 1.7) * 5;
        const w = img.width * c.scale * 1.75;
        const h = img.height * c.scale * 1.75;
        this._drawTintedCloud(ctx, img, c.x, c.y + bob, w, h, 0.97);
      }
    }

    _drawGrandCloudBank(ctx, stepT, layer) {
      const big = this.assets.cloudsBig;
      const small = this.assets.cloudsSmall;
      const wobble = Math.sin(stepT * 0.7) * 4;

      if (layer === 'back') {
        const backClusters = [
          { img: big[0], x: -490, y: 1130, s: 3.1 },
          { img: big[1], x: 500, y: 1126, s: 3.15 },
          { img: big[0], x: -230, y: 1168, s: 3.35 },
          { img: big[1], x: 240, y: 1165, s: 3.35 },
          { img: big[0], x: 0, y: 1192, s: 3.65 },
        ];
        for (let i = 0; i < backClusters.length; i++) {
          const cl = backClusters[i];
          this._drawTintedCloud(
            ctx,
            cl.img,
            cl.x,
            cl.y + wobble * (i % 2 === 0 ? 1 : -0.7),
            cl.img.width * cl.s,
            cl.img.height * cl.s,
            0.99
          );
        }
      } else {
        const frontClusters = [
          { img: small[0], x: -375, y: 1082, s: 2.85 },
          { img: small[1], x: 385, y: 1084, s: 2.88 },
          { img: small[2], x: -165, y: 1096, s: 2.65 },
          { img: small[0], x: 175, y: 1094, s: 2.68 },
          { img: small[1], x: 0, y: 1090, s: 2.55 },
        ];
        for (let i = 0; i < frontClusters.length; i++) {
          const cl = frontClusters[i];
          this._drawTintedCloud(
            ctx,
            cl.img,
            cl.x,
            cl.y - wobble * 0.6,
            cl.img.width * cl.s,
            cl.img.height * cl.s,
            0.97
          );
        }
      }
    }

    _drawCloudMeadow(ctx, stepT) {
      const prog = this.world.cloudMeadowProgress;
      if (prog <= 0.01) return;

      const easeP = M.easeOutCubic(prog);

      ctx.save();
      // Radiant pastel dawn halo crowning the cloud flower meadow
      const glow = ctx.createRadialGradient(0, -1185, 30, 0, -1185, 560);
      glow.addColorStop(0, `rgba(255, 242, 180, ${(0.44 * easeP).toFixed(3)})`);
      glow.addColorStop(0.55, `rgba(255, 224, 194, ${(0.18 * easeP).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255, 224, 194, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -1185, 560, 0, Math.PI * 2);
      ctx.fill();

      // Organic billowing domed pastel-green clay hillocks nestled right across the cloud crown!
      const domes = [
        { x: -290, y: -1124, rx: 195, ry: 54 },
        { x: 290, y: -1122, rx: 195, ry: 54 },
        { x: -110, y: -1145, rx: 210, ry: 68 },
        { x: 110, y: -1145, rx: 210, ry: 68 },
        { x: 0, y: -1158, rx: 225, ry: 74 },
      ];
      for (let i = 0; i < domes.length; i++) {
        const d = domes[i];
        const rx = d.rx * easeP;
        const ry = d.ry * easeP;
        const mg = ctx.createRadialGradient(d.x - rx * 0.25, d.y - ry * 0.35, 10, d.x, d.y, rx);
        mg.addColorStop(0, '#96D474');
        mg.addColorStop(0.55, '#64AD54');
        mg.addColorStop(1, '#44823E');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sculpted clay grass tufts across the cloud meadow
      const tufts = this.world.cloudMeadowTufts;
      for (let i = 0; i < tufts.length; i++) {
        const tf = tufts[i];
        const lp = M.clamp((prog - tf.delay * 0.5) * 2.2, 0, 1);
        if (lp <= 0) continue;
        const sc = M.easeOutBack(lp) * tf.scale;
        const sway = Math.sin(stepT * 2.5 + i) * 3;
        ctx.save();
        ctx.translate(tf.x, -tf.y);
        ctx.scale(sc, sc);
        ctx.strokeStyle = '#6FB95A';
        ctx.lineCap = 'round';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-6, 4); ctx.quadraticCurveTo(-12 + sway, -12, -16 + sway, -21);
        ctx.moveTo(0, 4); ctx.quadraticCurveTo(sway, -16, 2 + sway, -27);
        ctx.moveTo(6, 4); ctx.quadraticCurveTo(12 + sway, -12, 16 + sway, -20);
        ctx.stroke();
        ctx.restore();
      }

      // Lush miniature clay flower meadow across the cloud crown!
      const mfList = this.world.cloudMeadowFlowers;
      for (let i = 0; i < mfList.length; i++) {
        const mf = mfList[i];
        const lp = M.clamp((prog - mf.delay * 0.55) * 2.1, 0, 1);
        if (lp <= 0) continue;
        const sc = M.easeOutBack(lp) * mf.scale;
        const arr = this.assets.flowers[mf.species];
        const img = arr[mf.variant % arr.length];
        const sz = img.width * sc * 1.08;
        const sway = Math.sin(stepT * 2.2 + mf.seed) * 0.08;
        ctx.save();
        ctx.translate(mf.x, -mf.y);
        this._drawSoftShadow(ctx, 4, 10, sz * 0.34, sz * 0.16, 0.28);
        ctx.rotate(mf.rot + sway);
        ctx.drawImage(img, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      ctx.restore();
    }

    // Thick hand-sculpted braided green polymer-clay stem rising from the mound
    _drawTwistingStem(ctx, stepT) {
      const w = this.world;
      const h = w.stemHeight.value;
      const steps = Math.max(24, Math.ceil(h / 16));
      const pts = [];

      for (let i = 0; i <= steps; i++) {
        const y = -16 + (i / steps) * (h + 16);
        const sp = w.getStemPoint(Math.max(0, y));
        const r = w.getStemRadius(Math.max(0, y));
        pts.push({ x: sp.x, y: -y, wy: y, r });
      }

      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const p = pts[i];
        const wobble = Math.sin(p.wy * 0.085 + 0.5) * 3.4;
        const lx = p.x - p.r + wobble;
        if (i === 0) ctx.moveTo(lx, p.y);
        else ctx.lineTo(lx, p.y);
      }
      for (let i = steps; i >= 0; i--) {
        const p = pts[i];
        const wobble = Math.cos(p.wy * 0.075) * 3.4;
        ctx.lineTo(p.x + p.r + wobble, p.y);
      }
      ctx.closePath();

      const nf = w.theme.nightFactor;
      const sf = w.theme.sunsetFactor;
      const cLit = M.lerpRGB(M.lerpRGB([112, 180, 90], [140, 156, 72], sf * 0.5), [62, 110, 86], nf * 0.65);
      const cMid = M.lerpRGB(M.lerpRGB([58, 134, 66], [72, 112, 54], sf * 0.5), [32, 72, 60], nf * 0.65);
      const cDark = M.lerpRGB(M.lerpRGB([30, 76, 38], [42, 60, 32], sf * 0.5), [16, 38, 38], nf * 0.68);

      const grad = ctx.createLinearGradient(-56, 0, 56, 0);
      grad.addColorStop(0, M.rgbStr(cLit));
      grad.addColorStop(0.45, M.rgbStr(cMid));
      grad.addColorStop(1, M.rgbStr(cDark));
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.clip();

      // Two spiraling hand-rolled clay vine strands twisting around the main stem
      for (let strand = 0; strand < 2; strand++) {
        const phaseOff = strand * Math.PI;
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const p = pts[i];
          const twist = Math.sin(p.wy * 0.036 + phaseOff) * p.r * 0.66;
          const sx = p.x + twist + 5;
          if (i === 0) ctx.moveTo(sx, p.y + 4);
          else ctx.lineTo(sx, p.y + 4);
        }
        ctx.strokeStyle = M.rgbStr(cDark, 0.52);
        ctx.lineWidth = 17;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const p = pts[i];
          const twist = Math.sin(p.wy * 0.036 + phaseOff) * p.r * 0.66;
          const sx = p.x + twist;
          if (i === 0) ctx.moveTo(sx, p.y);
          else ctx.lineTo(sx, p.y);
        }
        ctx.strokeStyle = M.rgbStr(strand === 0 ? cLit : cMid, 0.74);
        ctx.lineWidth = 13;
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const p = pts[i];
          const twist = Math.sin(p.wy * 0.036 + phaseOff) * p.r * 0.66 - 3;
          if (i === 0) ctx.moveTo(p.x + twist, p.y);
          else ctx.lineTo(p.x + twist, p.y);
        }
        ctx.strokeStyle = `rgba(202, 236, 154, ${(0.30 * (1 - nf * 0.6)).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // Subtle diagonal clay spatula grooves
      ctx.strokeStyle = M.rgbStr(cDark, 0.26);
      ctx.lineWidth = 2.2;
      for (let y = 18; y < h; y += 22) {
        const sp = w.getStemPoint(y);
        const r = w.getStemRadius(y);
        ctx.beginPath();
        ctx.moveTo(sp.x - r * 0.65, -y + 6);
        ctx.quadraticCurveTo(sp.x, -y - 4, sp.x + r * 0.6, -y - 10);
        ctx.stroke();
      }

      ctx.restore();

      // Sculpted 3D shaded clay shoot bud tip crowning the growing stem (never a flat circle!)
      const tip = pts[pts.length - 1];
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(Math.sin(stepT * 2.1) * 0.08);
      const budR = tip.r * 0.96;
      const budGrad = ctx.createRadialGradient(-budR * 0.35, -budR * 0.55, 2, 0, -4, budR * 1.2);
      budGrad.addColorStop(0, M.rgbStr(cLit));
      budGrad.addColorStop(0.6, M.rgbStr(cMid));
      budGrad.addColorStop(1, M.rgbStr(cDark));
      ctx.fillStyle = budGrad;
      ctx.beginPath();
      ctx.ellipse(0, -5, budR * 0.92, budR * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawStemLeaves(ctx, stepT, layer) {
      const w = this.world;
      for (let i = 0; i < w.leaves.length; i++) {
        const lf = w.leaves[i];
        if (lf.grow <= 0.02) continue;
        const isBack = i % 3 === 0;
        if ((layer === 'back') !== isBack) continue;

        const sp = w.getStemPoint(lf.y);
        const r = w.getStemRadius(lf.y);
        const sc = M.easeOutBack(lf.grow) * lf.scale;
        const img = this.assets.leaves[lf.variant];
        const sway = Math.sin(stepT * 1.9 + i * 1.3) * 0.07;

        ctx.save();
        ctx.translate(sp.x + lf.side * (r * 0.52), -lf.y);
        ctx.scale(lf.side * sc, sc);
        ctx.rotate(-0.26 + sway);
        ctx.drawImage(img, -12, -img.height * 0.62, img.width * 1.28, img.height * 1.28);
        ctx.restore();
      }
    }

    _drawBeehive(ctx, stepT) {
      const m = this.world.milestones.beehive;
      if (!m.unlocked || m.anim <= 0.01) return;
      const sp = this.world.getStemPoint(m.y);
      const sc = M.easeOutBack(m.anim);
      const sway = Math.sin(stepT * 2.4) * 0.06;
      const img = this.assets.beehive;
      const hx = sp.x - 98;
      const hy = -m.y + 8;

      ctx.save();
      // Sculpted clay branch extending cleanly left from stem edge
      ctx.strokeStyle = '#3C8142';
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sp.x - 36, hy - 14);
      ctx.quadraticCurveTo(sp.x - 68, hy - 34, hx - 4, hy - 26);
      ctx.stroke();

      ctx.translate(hx, hy);
      ctx.rotate(sway);
      ctx.scale(sc, sc);
      this._drawSoftShadow(ctx, 5, 14, 38, 40, 0.24);
      ctx.drawImage(img, -45, -36, 90, 100);
      ctx.restore();
    }

    _drawBirdNestAndChicks(ctx, stepT) {
      const m = this.world.milestones.birdNest;
      if (!m.unlocked || m.anim <= 0.01) return;
      const sp = this.world.getStemPoint(m.y);
      const sc = M.easeOutBack(m.anim);
      const nestImg = this.assets.birdNest;
      const chicksUnlocked = this.world.milestones.chicks.unlocked;
      const chicksAnim = M.easeOutBack(this.world.milestones.chicks.anim);
      const nx = sp.x + 104;
      const ny = -m.y;

      ctx.save();
      // Sturdy sculpted green clay branch fork extending cleanly right from stem edge!
      ctx.strokeStyle = '#3B8042';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sp.x + 36, ny + 22);
      ctx.quadraticCurveTo(sp.x + 68, ny + 14, nx + 24, ny + 10);
      ctx.stroke();

      ctx.translate(nx, ny);
      ctx.scale(sc, sc);
      this._drawSoftShadow(ctx, 2, 18, 52, 20, 0.24);

      if (!chicksUnlocked) {
        const eggImg = this.assets.egg;
        const eggPos = [
          [-20, -14, -0.18],
          [18, -13, 0.16],
          [0, -17, 0.04],
        ];
        for (let i = 0; i < eggPos.length; i++) {
          ctx.save();
          ctx.translate(eggPos[i][0], eggPos[i][1]);
          ctx.rotate(eggPos[i][2]);
          ctx.drawImage(eggImg, -14, -17, 28, 34);
          ctx.restore();
        }
      } else {
        const chicks = this.cast.bird.chicks;
        const cx = [-24, 0, 24];
        for (let i = 0; i < 3; i++) {
          const ch = chicks[i];
          const bob = Math.sin(M.clayStep(ch.bobPhase, 10)) * 3.5 - ch.jump * 12;
          const img = ch.openTimer > 0.1 ? this.assets.chickOpen : this.assets.chickClosed;
          ctx.save();
          ctx.translate(cx[i], -19 + bob);
          ctx.scale(chicksAnim, chicksAnim);
          ctx.drawImage(img, -20, -22, 40, 40);
          ctx.restore();
        }
      }

      ctx.drawImage(nestImg, -58, -24, 116, 68);
      ctx.restore();
    }

    _drawEarthMound(ctx, stepT) {
      const w = this.world;
      const th = w.theme;
      const nf = th.nightFactor;
      const sf = th.sunsetFactor;
      const warmth = w.warmth;
      const moist = w.moisture;

      let topCol = [164, 112, 76];
      let midCol = [126, 80, 52];
      let deepCol = [74, 44, 28];

      topCol = M.lerpRGB(topCol, [104, 68, 46], moist * 0.42);
      midCol = M.lerpRGB(midCol, [78, 48, 32], moist * 0.44);
      topCol = M.lerpRGB(topCol, [206, 124, 78], warmth * 0.42);
      topCol = M.lerpRGB(topCol, [176, 94, 62], sf * 0.35);
      topCol = M.lerpRGB(topCol, [64, 58, 76], nf * 0.64);
      midCol = M.lerpRGB(midCol, [44, 40, 56], nf * 0.68);
      deepCol = M.lerpRGB(deepCol, [24, 22, 36], nf * 0.72);

      // 1. Sculpted hill silhouette filled with directional clay gradient + tactile clay earth pattern!
      ctx.save();
      ctx.beginPath();
      const leftX = -1250;
      const rightX = 1250;
      ctx.moveTo(leftX, 460);
      for (let x = leftX; x <= rightX; x += 26) {
        const wy = w.getMoundY(x);
        ctx.lineTo(x, -wy);
      }
      ctx.lineTo(rightX, 460);
      ctx.closePath();

      const mGrad = ctx.createRadialGradient(-240, -50, 40, 0, 150, 940);
      mGrad.addColorStop(0, M.rgbStr(topCol));
      mGrad.addColorStop(0.45, M.rgbStr(midCol));
      mGrad.addColorStop(1, M.rgbStr(deepCol));
      ctx.fillStyle = mGrad;
      ctx.fill();

      // Overlay tactile kneaded clay surface pattern softly inside mound!
      ctx.save();
      ctx.clip();
      if (this.earthPattern) {
        ctx.globalAlpha = 0.24 * (1 - nf * 0.5);
        ctx.fillStyle = this.earthPattern;
        ctx.fillRect(leftX, -40, rightX - leftX, 500);
        ctx.globalAlpha = 1;
      }

      // Warmth hearth glow when stroked
      if (warmth > 0.2) {
        const wGlow = ctx.createRadialGradient(0, 10, 20, 0, 20, 480);
        wGlow.addColorStop(0, `rgba(255, 168, 86, ${((warmth - 0.15) * 0.36).toFixed(3)})`);
        wGlow.addColorStop(1, 'rgba(255, 168, 86, 0)');
        ctx.fillStyle = wGlow;
        ctx.fillRect(leftX, -40, rightX - leftX, 500);
      }
      ctx.restore();

      // 2. Baked 3D clay dirt clods & thumbprint clay pads (lining the bumpy crest & slope!)
      const decor = w.moundDecor;
      for (let i = 0; i < decor.length; i++) {
        const d = decor[i];
        const img = d.isThumb ? this.assets.thumbPads[d.variant] : this.assets.soilClods[d.variant];
        const dw = img.width * d.scale * 1.15;
        const dh = img.height * d.scale * 1.15;
        ctx.save();
        ctx.translate(d.x, -d.y);
        ctx.rotate(d.rot);
        ctx.globalAlpha = d.isThumb ? 0.90 : 0.92;
        ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }

      // 3. Persistent fading finger-stroke warmth imprints
      for (let i = 0; i < w.soilImprints.length; i++) {
        const imp = w.soilImprints[i];
        ctx.save();
        ctx.translate(imp.x, -imp.y);
        ctx.rotate(imp.rot);
        const ig = ctx.createRadialGradient(0, 0, 2, 0, 0, imp.radius);
        ig.addColorStop(0, `rgba(255, 198, 120, ${(imp.life * 0.44).toFixed(3)})`);
        ig.addColorStop(0.65, `rgba(182, 102, 58, ${(imp.life * 0.22).toFixed(3)})`);
        ig.addColorStop(1, 'rgba(182, 102, 58, 0)');
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.ellipse(0, 0, imp.radius * 1.25, imp.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Rain moisture sheen & persistent tiny clay sprouts/clover
      if (moist > 0.35) {
        const sheenA = (moist - 0.35) * 0.14;
        ctx.fillStyle = `rgba(170, 218, 250, ${sheenA.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(-70, 28, 118, 24, -0.06, 0, Math.PI * 2);
        ctx.ellipse(115, 42, 92, 20, 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < w.soilSprouts.length; i++) {
        const sp = w.soilSprouts[i];
        const sc = M.easeOutBack(sp.grow) * sp.scale;
        ctx.save();
        ctx.translate(sp.x, -sp.y);
        ctx.scale(sc, sc);
        ctx.rotate(sp.lean + Math.sin(stepT * 2 + i) * 0.06);
        ctx.fillStyle = '#62B256';
        ctx.beginPath();
        ctx.ellipse(-6, -10, 7, 4, -0.5, 0, Math.PI * 2);
        ctx.ellipse(6, -10, 7, 4, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3F863E';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -10);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Settled fallen colorful clay petals resting on the soil
      for (let i = 0; i < w.fallenPetals.length; i++) {
        const p = w.fallenPetals[i];
        if (!p.settled) continue;
        ctx.save();
        ctx.translate(p.x, -p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(40, 22, 12, 0.22)';
        ctx.beginPath();
        ctx.ellipse(2, 3, 9 * p.scale, 5 * p.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = M.rgbStr(p.color);
        ctx.beginPath();
        ctx.ellipse(0, 0, 9 * p.scale, 5.5 * p.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Mole's sculpted burrow & Brown Clay Mole
      this._drawMoleInBurrow(ctx, stepT, midCol, deepCol);

      // Soft root shadow under center stem base
      this._drawSoftShadow(ctx, 4, 14, 78, 22, 0.34);

      ctx.restore();
    }

    _drawMoleInBurrow(ctx, stepT, midCol, deepCol) {
      const m = this.cast.mole;
      const mp = this.cast.getMoleWorldPos();
      const bx = mp.x;
      const by = -mp.y + 18;

      ctx.save();
      // Back dark hollow burrow cave opening
      const caveGrad = ctx.createRadialGradient(bx, by + 6, 8, bx, by + 6, 62);
      caveGrad.addColorStop(0, '#1D0E06');
      caveGrad.addColorStop(0.72, '#351C0E');
      caveGrad.addColorStop(1, 'rgba(53, 28, 14, 0)');
      ctx.fillStyle = caveGrad;
      ctx.beginPath();
      ctx.ellipse(bx, by + 6, 64, 28, 0.06, 0, Math.PI * 2);
      ctx.fill();

      // Clip mole smoothly emerging from inside burrow
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx - 90, by - 140, 180, 152);
      ctx.clip();

      const popOffset = (1 - m.peek) * 58;
      const wiggle = Math.sin(M.clayStep(m.wigglePhase, 10)) * (m.happyTimer > 0 ? 0.14 : 0.04);
      const img = m.happyTimer > 0.2 ? this.assets.moleHappy : this.assets.moleNormal;
      ctx.translate(bx, by - 34 + popOffset);
      ctx.rotate(wiggle);
      ctx.drawImage(img, -62, -62, 124, 124);
      ctx.restore();

      // Sculpted clay clods forming an organic hand-molded front burrow rim (no flat ellipse!)
      const rimClods = [
        { ox: -54, oy: 12, w: 54, h: 38, v: 0 },
        { ox: -18, oy: 20, w: 62, h: 40, v: 1 },
        { ox: 22, oy: 20, w: 60, h: 40, v: 2 },
        { ox: 56, oy: 14, w: 52, h: 36, v: 0 },
      ];
      for (let i = 0; i < rimClods.length; i++) {
        const rc = rimClods[i];
        ctx.drawImage(this.assets.soilClods[rc.v], bx + rc.ox - rc.w * 0.5, by + rc.oy - rc.h * 0.5, rc.w, rc.h);
      }
      ctx.restore();
    }

    _drawBunny(ctx, stepT) {
      const b = this.cast.bunny;
      const bp = this.cast.getBunnyWorldPos();
      const x = bp.x;
      const groundY = -this.world.getMoundY(b.x);
      const y = -bp.y;

      ctx.save();
      const hopRatio = M.clamp(1 - b.hopY / 140, 0.45, 1);
      this._drawSoftShadow(ctx, x + 4, groundY + 10, 64 * hopRatio, 20 * hopRatio, 0.34);

      if (b.sleepBlend > 0.55) {
        const breathe = Math.sin(stepT * 1.8) * 0.032;
        const img = this.assets.bunnySleeping;
        ctx.translate(x + 12, groundY - 34);
        ctx.scale(1 + breathe, 1 - breathe);
        ctx.drawImage(img, -74, -52, 148, 104);
      } else {
        const img = this.assets.bunnyStanding[0];
        const squash = b.hopY > 2 ? 0.08 : Math.sin(stepT * 2.4) * 0.022;
        const tilt =
          (b.joyTimer > 0 ? Math.sin(stepT * 12) * 0.09 : 0) +
          (b.earWiggle > 0 ? Math.sin(stepT * 14) * 0.05 * b.earWiggle : 0) +
          (b.lookAtBee > 0 ? -0.07 : 0);

        ctx.translate(x, y - 62);
        ctx.rotate(tilt);
        ctx.scale(1 - squash, 1 + squash);
        ctx.drawImage(img, -70, -78, 140, 156);
      }
      ctx.restore();
    }

    _drawStemFlowers(ctx, stepT) {
      const w = this.world;
      const th = w.theme;
      const nf = th.nightFactor;

      const ordered = w.flowers.slice().sort((a, b) => {
        if (a.onCloudMeadow !== b.onCloudMeadow) return a.onCloudMeadow ? 1 : -1;
        return (a.zBias + a.id * 0.002) - (b.zBias + b.id * 0.002);
      });

      for (let i = 0; i < ordered.length; i++) {
        const f = ordered[i];
        const pos = w.getFlowerWorldPos(f);
        const arr = this.assets.flowers[f.species] || this.assets.flowers.sakura;
        const img = arr[f.variant % arr.length];

        const openT = M.clamp(f.age / 0.55, 0, 1);
        const openScale = openT < 1 ? M.easeOutBack(openT) : 1;
        const wiggleRot = f.wiggle > 0 ? Math.sin(stepT * 24 + f.seed) * 0.14 * f.wiggle : 0;
        const idleSway = Math.sin(stepT * 1.7 + f.seed) * 0.045;
        const sz = img.width * f.scale * openScale * 1.12;

        ctx.save();
        ctx.translate(pos.x, -pos.y);

        // Luminous warm lantern aura behind Night-Blooming White Flowers!
        if (f.species === 'nightWhite') {
          const glowStrength = 0.24 + nf * 0.56;
          const haloR = sz * (0.88 + nf * 0.46);
          const hg = ctx.createRadialGradient(0, 0, sz * 0.08, 0, 0, haloR);
          hg.addColorStop(0, `rgba(255, 244, 180, ${glowStrength.toFixed(3)})`);
          hg.addColorStop(0.55, `rgba(255, 232, 154, ${(glowStrength * 0.34).toFixed(3)})`);
          hg.addColorStop(1, 'rgba(255, 232, 154, 0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(0, 0, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Soft feathered radial clay contact shadow (zero hard grey circles!)
        this._drawSoftShadow(ctx, 5, 7, sz * 0.44, sz * 0.40, 0.30 + nf * 0.14);

        ctx.rotate(f.rot + idleSway + wiggleRot);
        ctx.drawImage(img, -sz * 0.5, -sz * 0.5, sz, sz);

        // Glistening clay dew beads clinging to petals after rain
        if (f.dew > 0.15) {
          ctx.fillStyle = `rgba(222, 245, 255, ${(f.dew * 0.85).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(-sz * 0.16, -sz * 0.14, 3.6 * f.scale, 0, Math.PI * 2);
          ctx.arc(sz * 0.18, sz * 0.12, 2.8 * f.scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 255, 255, ${(f.dew * 0.95).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(-sz * 0.18, -sz * 0.16, 1.5 * f.scale, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    _drawLadybug(ctx, stepT) {
      const lb = this.cast.ladybug;
      const frame = lb.wingOpen ? (Math.floor(this.world.time * 16) % 2) : 0;
      const img = this.assets.ladybug[frame];
      ctx.save();
      ctx.translate(lb.x, -lb.y);
      ctx.rotate(lb.angle);
      this._drawSoftShadow(ctx, 3, 5, 22, 16, 0.24);
      ctx.drawImage(img, -28, -26, 56, 52);
      ctx.restore();
    }

    _drawBees(ctx, stepT) {
      const bees = this.cast.bees;
      for (let i = 0; i < bees.length; i++) {
        const b = bees[i];
        const wingFrame = Math.floor(this.world.time * 12 + i * 3) % 2;
        const img = this.assets.bees[wingFrame];
        const bob = Math.sin(stepT * 9 + b.phase) * 3;
        const sz = 66 * b.scale;

        ctx.save();
        ctx.translate(b.x, -b.y + bob);
        ctx.scale(b.facing, 1);
        ctx.rotate(M.clamp(-b.vy * 0.0018, -0.25, 0.25));
        ctx.drawImage(img, -sz * 0.5, -sz * 0.45, sz, sz * 0.86);
        ctx.restore();
      }
    }

    _drawParentBird(ctx, stepT) {
      const b = this.cast.bird;
      if (!b.active) return;
      const isFlying = b.state === 'forage_out' || b.state === 'forage_return' || b.wingSpread;
      const wingToggle = isFlying && Math.floor(this.world.time * 10) % 2 === 0;
      const img = wingToggle || b.wingSpread ? this.assets.birdFlying : this.assets.birdPerched;

      ctx.save();
      ctx.translate(b.x, -b.y - b.hopOffset);
      ctx.scale(b.facing, 1);
      ctx.rotate(b.state === 'feed' ? 0.22 : Math.sin(stepT * 4) * 0.04);
      ctx.drawImage(img, -46, -40, 92, 80);

      if (b.carryingBerry) {
        ctx.fillStyle = '#E84D5A';
        ctx.beginPath();
        ctx.arc(39, -6, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.arc(37, -8, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawDriftingPetals(ctx) {
      const list = this.world.fallenPetals;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.settled) continue;
        ctx.save();
        ctx.translate(p.x, -p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = M.rgbStr(p.color, 0.92);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8 * p.scale, 5 * p.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawMotes(ctx, t) {
      const motes = this.world.motes;
      const nf = this.world.theme.nightFactor;
      const sf = this.world.theme.sunsetFactor;

      ctx.save();
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const pulse = 0.45 + 0.55 * Math.sin(t * 2.6 + m.phase);
        if (nf > 0.35) {
          const r = m.size * 3.5;
          const fg = ctx.createRadialGradient(m.x, -m.y, 1, m.x, -m.y, r);
          fg.addColorStop(0, `rgba(255, 248, 174, ${(0.92 * pulse * nf).toFixed(3)})`);
          fg.addColorStop(1, 'rgba(255, 248, 174, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(m.x, -m.y, r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const alpha = (0.28 + sf * 0.32) * pulse;
          ctx.fillStyle = sf > 0.4 ? `rgba(255, 212, 128, ${alpha.toFixed(3)})` : `rgba(255, 250, 224, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, -m.y, m.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawRain(ctx, stepT) {
      const r = this.world.rain;
      if (r.alpha <= 0.02 && r.drops.length === 0) return;

      const dropImg = this.assets.raindrop;
      for (let i = 0; i < r.drops.length; i++) {
        const d = r.drops[i];
        const dw = 18 * d.scale;
        const dh = 25 * d.scale;
        ctx.drawImage(dropImg, d.x - dw * 0.5, -d.y - dh * 0.5, dw, dh);
      }

      if (r.alpha > 0.02) {
        const cloudY = Math.min(this.world.stemHeight.value + 165, 1190);
        const bob = Math.sin(stepT * 4.5) * 4;
        const img = this.assets.cloudsBig[0];
        const w = 278 * (0.75 + r.alpha * 0.25);
        const h = 172 * (0.75 + r.alpha * 0.25);

        const tc = this.tintCanvas;
        const tctx = this.tintCtx;
        if (tc.width < img.width || tc.height < img.height) {
          tc.width = Math.max(tc.width, img.width);
          tc.height = Math.max(tc.height, img.height);
        }
        tctx.globalCompositeOperation = 'source-over';
        tctx.clearRect(0, 0, tc.width, tc.height);
        tctx.drawImage(img, 0, 0);
        tctx.globalCompositeOperation = 'source-atop';
        tctx.fillStyle = 'rgba(116, 152, 198, 0.44)';
        tctx.fillRect(0, 0, img.width, img.height);
        tctx.globalCompositeOperation = 'source-over';

        ctx.save();
        ctx.globalAlpha = r.alpha;
        ctx.drawImage(tc, 0, 0, img.width, img.height, r.x - w * 0.5, -(cloudY + bob) - h * 0.5, w, h);
        ctx.restore();
      }
    }

    _drawParticles(ctx) {
      const list = this.world.particles;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        ctx.save();
        ctx.globalAlpha = M.clamp(p.life, 0, 1);
        ctx.translate(p.x, -p.y);
        if (p.kind === 'heart') {
          const s = p.size * (0.7 + (1 - p.life) * 0.4);
          ctx.fillStyle = M.rgbStr(p.color);
          ctx.beginPath();
          ctx.arc(-s * 0.45, -s * 0.2, s * 0.52, 0, Math.PI * 2);
          ctx.arc(s * 0.45, -s * 0.2, s * 0.52, 0, Math.PI * 2);
          ctx.moveTo(-s * 0.92, -s * 0.05);
          ctx.lineTo(0, s * 0.92);
          ctx.lineTo(s * 0.92, -s * 0.05);
          ctx.fill();
        } else if (p.kind === 'star' || p.kind === 'dreamStar') {
          const sz = p.size * 2.2;
          ctx.drawImage(this.assets.star, -sz * 0.5, -sz * 0.5, sz, sz);
        } else {
          ctx.fillStyle = M.rgbStr(p.color);
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (0.4 + p.life * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawAtmosphericFinish(ctx) {
      const th = this.world.theme;
      const W = this.width;
      const H = this.height;

      if (th.ambientAlpha > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = th.nightFactor > 0.4 ? 'multiply' : 'soft-light';
        ctx.fillStyle = M.rgbStr(th.ambientTint, th.ambientAlpha);
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      const vig = ctx.createRadialGradient(
        W * 0.5,
        H * 0.48,
        Math.min(W, H) * 0.36,
        W * 0.5,
        H * 0.5,
        Math.max(W, H) * 0.78
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(28, 20, 16, ${(0.16 + th.nightFactor * 0.16).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }
  }

  Hana.Renderer = Renderer;
})();
