// main.js — Watercolor Storybook Renderer, Pointer Input, and 60fps Loop

(function (global) {
  'use strict';

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });

  let dpr = 1;
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;

  const assets = global.WC.initAssets();
  let paperPattern = null;
  let paperFrame = null;

  const state = global.World.create();
  // Expose cleanly for optional inspection without polluting UI
  global.__FUUSEN_STATE__ = state;

  function resize() {
    // Cap DPR at 2 for silky 60fps on iPad Pro Safari
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.max(1, Math.round(viewW * dpr));
    canvas.height = Math.max(1, Math.round(viewH * dpr));
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';

    state.w = viewW;
    state.h = viewH;
    if (state.time < 0.05) {
      state.bear.x = viewW * 0.49;
      state.bear.y = viewH * 0.63;
    }

    paperPattern = ctx.createPattern(assets.paperTile, 'repeat');
    // Build ragged watercolor margin frame at logical resolution (lightweight draw)
    paperFrame = global.WC.createPaperFrame(Math.min(1440, Math.round(viewW)), Math.min(1080, Math.round(viewH)));
  }

  window.addEventListener('resize', resize, { passive: true });
  resize();

  // =========================================================================
  // POINTER EVENTS (Touch + Mouse, Multi-touch Safe)
  // =========================================================================
  let lastPointerX = 0;
  let lastPointerY = 0;

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    lastPointerX = x;
    lastPointerY = y;
    global.World.onPointerDown(state, e.pointerId, x, y);
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.pump.active || state.pump.pointerId !== e.pointerId) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dx = x - lastPointerX;
    const dy = y - lastPointerY;
    lastPointerX = x;
    lastPointerY = y;
    global.World.onPointerMove(state, e.pointerId, x, y, dx, dy);
  }, { passive: false });

  function endPointer(e) {
    if (state.pump.pointerId !== e.pointerId) return;
    e.preventDefault();
    global.World.onPointerUp(state, e.pointerId);
  }
  canvas.addEventListener('pointerup', endPointer, { passive: false });
  canvas.addEventListener('pointercancel', endPointer, { passive: false });

  // =========================================================================
  // LAYERED WATERCOLOR STORYBOOK RENDERER
  // =========================================================================
  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const w = viewW;
    const h = viewH;
    const alt = state.altitude;

    // 1. MULTI-LAYER WET WATERCOLOR SKY WASH (distinct vivid transition per altitude!)
    drawSkyWashes(ctx, w, h, alt);

    // 2. WATERCOLOR SPLATTER STARFIELD & SHOOTING STARS
    drawStarfield(ctx, w, h, alt);

    // 3. DISTANT CRESCENT MOON (early layers) OR GRAND CLIMAX CRESCENT MOON + CONSTELLATION ARC (55+)
    drawMoonAndRabbits(ctx, w, h, alt);

    // 4. BACK PARALLAX WATERCOLOR CLOUDS
    drawClouds(ctx, w, h, alt, false);

    // 5. STORYBOOK VILLAGE BELOW (shrinks & descends gracefully as bear climbs!)
    drawVillage(ctx, w, h, alt);

    // 6. WATERCOLOR TRACES (pigment blooms, wind brush ribbons, chimney smoke, cloud wisps)
    drawTraces(ctx);

    // 7. ENSEMBLE CAST: AIRSHIP (26+)
    drawAirship(ctx);

    // 8. ENSEMBLE CAST: CLOUD SHEEP (16+)
    drawCloudSheep(ctx);

    // 9. BIRDS BEHIND BOUQUET
    drawBirds(ctx, false);

    // 10. HERO: PERSISTENT BALLOON BOUQUET + STRINGS + WATERCOLOR BEAR
    drawHeroAndBouquet(ctx);

    // 11. ACTIVE PUMPING BALLOON (if long-pressing)
    drawActivePump(ctx);

    // 12. BIRDS IN FRONT OF BOUQUET
    drawBirds(ctx, true);

    // 13. FOREGROUND MISTY CLOUDS (subtle parallax depth)
    drawClouds(ctx, w, h, alt, true);

    // 14. SPARKLES, STARDUST & CELEBRATION PETALS
    drawSparkles(ctx);

    // 15. UNIFYING COLD-PRESSED WATERCOLOR PAPER GRAIN OVERLAY
    if (paperPattern) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = paperPattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 16. RAGGED WET-EDGE WATERCOLOR STORYBOOK PAPER BORDER (signature look of concept-fuusen-v2.webp!)
    if (paperFrame) {
      ctx.drawImage(paperFrame, 0, 0, w, h);
    }

    ctx.restore();
  }

  function drawSkyWashes(ctx, w, h, alt) {
    const washes = assets.skyWashes;
    const clamped = Math.max(0, Math.min(washes.length - 1, alt));
    const idx0 = Math.floor(clamped);
    const idx1 = Math.min(washes.length - 1, idx0 + 1);
    const frac = clamped - idx0;

    // Draw base wash
    ctx.globalAlpha = 1;
    ctx.drawImage(washes[idx0], 0, 0, w, h);
    if (frac > 0.005 && idx1 !== idx0) {
      ctx.save();
      ctx.globalAlpha = frac;
      ctx.drawImage(washes[idx1], 0, 0, w, h);
      ctx.restore();
    }

    // Subtle warm/cool directional watercolor tint from Axis 3 (windBias)
    if (Math.abs(state.windBias) > 0.08) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      if (state.windBias > 0) {
        grad.addColorStop(0, 'rgba(245,212,150,0)');
        grad.addColorStop(1, `rgba(245,212,150,${(state.windBias * 0.14).toFixed(3)})`);
      } else {
        grad.addColorStop(0, `rgba(176,188,224,${(-state.windBias * 0.14).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(176,188,224,0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Soft radiant milestone wash glow pulse
    if (state.milestonePulse > 0.01) {
      ctx.save();
      const g = ctx.createRadialGradient(state.bear.x, state.bear.y - 80, 20, state.bear.x, state.bear.y - 80, Math.max(w, h) * 0.55);
      g.addColorStop(0, `rgba(255,244,200,${(state.milestonePulse * 0.24).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function drawStarfield(ctx, w, h, alt) {
    // Stars gently glimmer at the top even in lower twilight, and blossom brightly at layers 3-5!
    const starVis = alt < 1.5 ? 0.22 + alt * 0.12 : Math.min(1.0, 0.4 + (alt - 1.5) * 0.24);
    const t = state.time;

    ctx.save();
    for (let i = 0; i < state.stars.length; i++) {
      const s = state.stars[i];
      // Lower altitudes only show stars in upper sky band (like concept-fuusen-v2.webp!)
      const maxBand = alt < 2.2 ? 0.36 + alt * 0.12 : 0.92;
      if (s.y > maxBand) continue;
      const bandFade = 1 - Math.max(0, (s.y - maxBand * 0.65) / (maxBand * 0.35));
      const twinkle = 0.55 + 0.45 * Math.sin(t * s.twinkleSpeed + s.twinklePhase);
      const alpha = starVis * bandFade * twinkle * (alt >= 3.8 ? 0.95 : 0.72);
      if (alpha < 0.04) continue;

      // Slight horizontal parallax with wind
      let sx = (s.x * w - state.worldX * 0.04) % w;
      if (sx < 0) sx += w;
      const sy = s.y * h;

      const col = s.warmth > 0.55
        ? `rgba(255,244,202,${alpha.toFixed(3)})`
        : `rgba(232,240,255,${alpha.toFixed(3)})`;
      ctx.fillStyle = col;

      if (s.isFourPoint && (alt >= 2.8 || s.y < 0.25)) {
        const sr = s.r * (1.7 + (alt >= 4 ? 0.6 : 0));
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr);
        ctx.quadraticCurveTo(sx, sy, sx + sr, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy + sr);
        ctx.quadraticCurveTo(sx, sy, sx - sr, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy - sr);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Shooting stars with fading watercolor gold trails
    for (const st of state.shootingStars) {
      if (st.life < 0 || st.history.length < 2) continue;
      const fade = 1 - st.life / st.maxLife;
      ctx.lineCap = 'round';
      for (let i = 1; i < st.history.length; i++) {
        const p0 = st.history[i - 1];
        const p1 = st.history[i];
        const segT = i / st.history.length;
        ctx.strokeStyle = `rgba(255,245,196,${(segT * fade * 0.85).toFixed(3)})`;
        ctx.lineWidth = segT * 3.4;
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(255,252,230,${fade.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMoonAndRabbits(ctx, w, h, alt) {
    const enter = state.moon.enter;

    // 1. Small distant storybook crescent high in sky before climax (just like concept-fuusen-v2.webp!)
    if (enter < 0.85) {
      const smallAlpha = (1 - enter / 0.85) * (0.55 + Math.min(0.45, alt * 0.14));
      const mx = w * 0.64 - state.worldX * 0.015;
      const my = h * 0.12;
      const sc = 0.24 + Math.min(0.18, alt * 0.035);
      ctx.save();
      ctx.globalAlpha = smallAlpha;
      ctx.translate(mx, my);
      ctx.scale(sc, sc);
      ctx.drawImage(assets.crescentMoon, -170, -170);
      ctx.restore();
    }

    // 2. Grand Climax Crescent Moon + Unmistakable Constellation Star-Arc + Moon Rabbits!
    if (enter > 0.02) {
      const mx = state.moon.x;
      const my = state.moon.y;
      const sc = 0.58 + enter * 0.58; // Grows into grand centerpiece!

      ctx.save();
      ctx.globalAlpha = Math.min(1, enter * 1.2);

      // Climax Silhouette Halo: luminous starry constellation ring framing Moon & Bear's Bouquet!
      if (state.milestones.moon) {
        const ringAlpha = Math.min(1, (enter - 0.35) / 0.65);
        if (ringAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = ringAlpha * 0.78;
          // Graceful sweeping star-wreath arc connecting the bouquet crown to the crescent moon
          const arcCx = (state.bear.x + mx) * 0.52;
          const arcCy = (state.bear.y - 80 + my) * 0.52;
          const arcRx = Math.max(210, Math.abs(mx - state.bear.x) * 0.78);
          const arcRy = Math.max(150, h * 0.28);

          // Soft watercolor stardust ribbon outlining the constellation halo
          ctx.strokeStyle = 'rgba(255,240,178,0.22)';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.ellipse(arcCx, arcCy, arcRx, arcRy, -0.14, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,246,204,0.38)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 11]);
          ctx.beginPath();
          ctx.ellipse(arcCx, arcCy, arcRx, arcRy, -0.14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // 24 distinct golden stars tracing the constellation contour!
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2 + state.time * 0.08;
            const lx = Math.cos(a) * arcRx;
            const ly = Math.sin(a) * arcRy;
            const cosR = Math.cos(-0.14), sinR = Math.sin(-0.14);
            const px = arcCx + lx * cosR - ly * sinR;
            const py = arcCy + lx * sinR + ly * cosR;
            const tw = 0.6 + 0.4 * Math.sin(state.time * 2.8 + i * 0.9);
            const sr = (i % 3 === 0 ? 6.5 : 3.8) * tw;
            ctx.fillStyle = `rgba(255,246,196,${(0.65 + 0.35 * tw).toFixed(3)})`;
            drawFourPointStar(ctx, px, py, sr);
          }
          ctx.restore();
        }
      }

      // Draw the radiant watercolor Crescent Moon
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(sc, sc);
      ctx.drawImage(assets.crescentMoon, -170, -170);
      ctx.restore();

      // Draw the 4 welcoming Moon Rabbits perched & hopping along the crescent!
      if (state.milestones.moon) {
        const rabAlpha = Math.min(1, (enter - 0.4) / 0.5);
        if (rabAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = rabAlpha;
          for (const r of state.moon.rabbits) {
            ctx.save();
            ctx.translate(mx + r.ox * sc, my + r.oy * sc);
            global.WC.drawMoonRabbit(ctx, r.hopPhase, r.wavePhase, r.facing, r.scale * (0.85 + sc * 0.18));
            ctx.restore();
          }
          ctx.restore();
        }
      }

      ctx.restore();
    }
  }

  function drawClouds(ctx, w, h, alt, foreground) {
    for (let i = 0; i < state.clouds.length; i++) {
      const cl = state.clouds[i];
      const isFg = cl.depth > 0.8;
      if (isFg !== foreground) continue;

      // Vertical scroll relative to altitude band
      const screenY = h * 0.56 + (alt - cl.altBand) * h * 0.44 + cl.yOffset * h;
      if (screenY < -180 || screenY > h + 180) continue;

      const screenX = cl.x * w;
      // Pick atmospheric cloud tint based on current altitude
      const tintIdx = alt < 1.4 ? 0 : alt < 3.1 ? 1 : 2;
      const sprite = assets.clouds[tintIdx][cl.variant];
      const sc = cl.scale * (foreground ? 1.1 : 0.95);
      const alpha = foreground ? 0.34 : (alt > 4.2 ? 0.38 : 0.72);

      ctx.save();
      ctx.globalAlpha = alpha * (1 - cl.parted * 0.25);
      ctx.translate(screenX, screenY);
      ctx.scale(sc * (1 + cl.parted * 0.08), sc);
      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);
      ctx.restore();
    }
  }

  function drawVillage(ctx, w, h, alt) {
    // Village stays richly visible in layer 0, gently shrinks & recedes downward through layers 1-2!
    if (alt > 2.5) return;

    const shrink = 1 / (1 + alt * 0.52);
    const dropY = alt * h * 0.36;
    const visAlpha = alt < 1.6 ? 1 : Math.max(0, 1 - (alt - 1.6) / 0.9);
    if (visAlpha <= 0.01) return;

    const vCanvas = assets.village.canvas;
    const drawW = Math.max(w * 1.15, 1180) * shrink;
    const drawH = (vCanvas.height / vCanvas.width) * drawW;
    const panX = ((-state.worldX * 0.28) % (drawW * 0.22));
    const vx = (w - drawW) * 0.5 + panX;
    const vy = h - drawH + 14 + dropY;

    ctx.save();
    ctx.globalAlpha = visAlpha;
    ctx.drawImage(vCanvas, vx, vy, drawW, drawH);

    // Warm golden glowing windows cheering up at the bear!
    const scaleX = drawW / vCanvas.width;
    const scaleY = drawH / vCanvas.height;
    const glow = state.windowGlow;
    for (let i = 0; i < assets.village.windows.length; i++) {
      const win = assets.village.windows[i];
      const wx = vx + win.x * scaleX;
      const wy = vy + win.y * scaleY;
      const flicker = 0.85 + 0.15 * Math.sin(state.time * 3.1 + i * 1.7);
      const a = glow * flicker;
      // Soft golden halo
      const g = ctx.createRadialGradient(wx, wy, 1, wx, wy, 12 * shrink);
      g.addColorStop(0, `rgba(255,228,136,${(a * 0.72).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,228,136,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wx, wy, 12 * shrink, 0, Math.PI * 2);
      ctx.fill();
      // Lit window pane
      ctx.fillStyle = `rgba(255,238,166,${(0.35 + a * 0.65).toFixed(3)})`;
      ctx.fillRect(wx - win.w * scaleX * 0.5, wy - win.h * scaleY * 0.5, win.w * scaleX, win.h * scaleY);
    }

    // Tiny waving villagers in the village lanes cheering farewell!
    if (alt < 1.35) {
      const vScale = shrink * (w / 1080);
      for (const v of state.villagers) {
        const px = vx + v.u * drawW;
        const py = vy + drawH * 0.82;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(vScale, vScale);
        // Little watercolor cloak/body
        ctx.fillStyle = v.color;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(-4.5, 2);
        ctx.lineTo(4.5, 2);
        ctx.closePath();
        ctx.fill();
        // Little head
        ctx.fillStyle = '#f0d8be';
        ctx.beginPath();
        ctx.arc(0, -12.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        // Waving arm!
        const armAng = -1.2 + Math.sin(v.wave) * 0.65;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(2, -8);
        ctx.lineTo(2 + Math.cos(armAng) * 7.5, -8 + Math.sin(armAng) * 7.5);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawTraces(ctx) {
    ctx.save();
    for (const tr of state.traces) {
      const t = tr.life / tr.maxLife;
      const env = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
      const alpha = tr.alpha * Math.max(0, env);
      if (alpha <= 0.005) continue;

      if (tr.kind === 'bloom' || tr.kind === 'smoke') {
        const r = tr.radius + (tr.maxRadius - tr.radius) * Math.pow(t, 0.7);
        const g = ctx.createRadialGradient(tr.x, tr.y, r * 0.1, tr.x, tr.y, r);
        g.addColorStop(0, global.WC.rgba(tr.rgb, alpha * 0.62));
        g.addColorStop(0.72, global.WC.rgba(tr.rgb, alpha));
        g.addColorStop(1, global.WC.rgba(tr.rgb, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (tr.kind === 'windRibbon') {
        const dir = tr.vx >= 0 ? 1 : -1;
        const len = tr.len * (0.7 + t * 0.6);
        ctx.strokeStyle = global.WC.rgba(tr.rgb, alpha);
        ctx.lineWidth = 2.6 * (1 - t * 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tr.x - dir * len * 0.5, tr.y);
        ctx.quadraticCurveTo(tr.x, tr.y + tr.curve, tr.x + dir * len * 0.5, tr.y - tr.curve * 0.35);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawAirship(ctx) {
    const a = state.airship;
    if (!a.active) return;

    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.scale(a.dir, 1);

    const hull = assets.airships[a.variant % assets.airships.length];
    ctx.drawImage(hull, -170, -88);

    // Spinning brass rear propeller
    ctx.save();
    ctx.translate(-46, 94);
    ctx.fillStyle = '#d4a64c';
    ctx.strokeStyle = 'rgba(60,46,34,0.75)';
    ctx.lineWidth = 1.2;
    const bladeH = 14 * Math.abs(Math.cos(a.propAngle)) + 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, bladeH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cheerful little Captain leaning out of gondola waving a hand & cap!
    ctx.save();
    ctx.translate(18, 78);
    // Coat
    ctx.fillStyle = '#3f5a7a';
    global.WC.roundedRectPath(ctx, -7, -8, 14, 13, 4);
    ctx.fill();
    // Head
    ctx.fillStyle = '#f2dac0';
    ctx.beginPath();
    ctx.arc(0, -13, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,46,34,0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Captain cap
    ctx.fillStyle = '#2d425c';
    ctx.beginPath();
    ctx.arc(0, -16, 6.4, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e5b856';
    ctx.fillRect(-6, -16.5, 13, 2.2);
    // Waving arm!
    const waveAng = -0.9 + Math.sin(a.wavePhase) * 0.55;
    ctx.strokeStyle = '#3f5a7a';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(5, -5);
    ctx.lineTo(5 + Math.cos(waveAng) * 14, -5 + Math.sin(waveAng) * 14);
    ctx.stroke();
    // Tiny hand
    ctx.fillStyle = '#f2dac0';
    ctx.beginPath();
    ctx.arc(5 + Math.cos(waveAng) * 15, -5 + Math.sin(waveAng) * 15, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Trailing colorful bunting flags fluttering in the wind (NO text, pure color!)
    const flagColors = ['#c95348', '#e1b14c', '#4c7399', '#5e9176', '#dc8d6c', '#8d759a'];
    ctx.save();
    ctx.strokeStyle = 'rgba(72,56,42,0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const tailStartX = -124;
    const tailStartY = 8;
    ctx.moveTo(tailStartX, tailStartY);
    const pts = [[tailStartX, tailStartY]];
    for (let i = 1; i <= 6; i++) {
      const fx = tailStartX - i * 18;
      const fy = tailStartY + i * 3 + Math.sin(a.flagPhase - i * 0.8) * (4 + i * 1.4);
      pts.push([fx, fy]);
      ctx.lineTo(fx, fy);
    }
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0[0] + p1[0]) * 0.5;
      const my = (p0[1] + p1[1]) * 0.5;
      ctx.fillStyle = flagColors[i % flagColors.length];
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(mx - 2, my + 12 + Math.sin(a.flagPhase - i) * 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,46,34,0.45)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawCloudSheep(ctx) {
    const sprite = assets.cloudSheep;
    for (let i = 0; i < state.sheep.length; i++) {
      const sh = state.sheep[i];
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(Math.sin(sh.bobPhase) * 0.05 + state.windVisual * 0.06);
      ctx.scale(sh.facing * sh.scale, sh.scale);
      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);
      ctx.restore();
    }
  }

  function drawBirds(ctx, frontLayer) {
    const frames = assets.birdFrames;
    for (let i = 0; i < state.birds.length; i++) {
      const isFront = i % 2 === 0;
      if (isFront !== frontLayer) continue;
      const b = state.birds[i];
      const fIdx = Math.floor(b.flapPhase) & 3;
      const sprite = frames[fIdx];

      ctx.save();
      ctx.translate(b.x, b.y);
      const tilt = Math.max(-0.35, Math.min(0.35, b.vy * 0.0035));
      ctx.rotate(tilt);
      ctx.scale(b.facing * b.scale, b.scale);
      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);
      ctx.restore();
    }
  }

  function drawHeroAndBouquet(ctx) {
    const bear = state.bear;
    // Responsive scale so bear + huge bouquet look balanced on iPad & desktop
    const heroScale = Math.max(0.76, Math.min(1.12, Math.min(viewW, viewH) / 760));

    // Exact paw clasp position in screen coordinates where all strings converge
    const pawLocalX = -16 * heroScale;
    const pawLocalY = -8 * heroScale;
    const cosB = Math.cos(bear.swayAngle);
    const sinB = Math.sin(bear.swayAngle);
    const pawX = bear.x + pawLocalX * cosB - pawLocalY * sinB;
    const pawY = bear.y + pawLocalX * sinB + pawLocalY * cosB;

    // 1. Subtle wordless watercolor invitation glow before first touch
    if (!state.hasInteracted) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.4);
      ctx.save();
      const g = ctx.createRadialGradient(pawX, pawY - 24, 4, pawX, pawY - 24, 38 + pulse * 18);
      g.addColorStop(0, `rgba(255,244,196,${(0.32 * pulse).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,244,196,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pawX, pawY - 24, 38 + pulse * 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Depth-sort balloons cleanly (persistent bouquet silhouette!)
    const sorted = state.balloons.slice().sort((a, b) => a.depth - b.depth);

    // 3. Draw all delicate curved ink strings fanning upward from bear's paw to each balloon knot
    ctx.save();
    ctx.lineCap = 'round';
    const stringCol = state.altitude >= 3.6 ? 'rgba(222,208,184,0.52)' : 'rgba(66,52,40,0.52)';
    ctx.strokeStyle = stringCol;
    ctx.lineWidth = Math.max(0.85, 1.15 * heroScale);

    for (let i = 0; i < sorted.length; i++) {
      const b = sorted[i];
      const bx = bear.x + b.x * heroScale;
      const by = bear.y + b.y * heroScale;
      const knotDist = b.radius * b.displayScale * heroScale * 0.96;
      const kx = bx - Math.sin(b.angle) * knotDist;
      const ky = by + Math.cos(b.angle) * knotDist;

      // Graceful curved string bending slightly with the wind
      const midX = (pawX + kx) * 0.5 + state.windVisual * 14 * heroScale + Math.sin(state.time * 1.4 + b.bobPhase) * 3;
      const midY = (pawY + ky) * 0.5 + 10 * heroScale;
      ctx.beginPath();
      ctx.moveTo(pawX, pawY);
      ctx.quadraticCurveTo(midX, midY, kx, ky);
      ctx.stroke();
    }

    // Loose fluttering string ends dangling below bear's paw (signature detail from concept-fuusen-v2.webp!)
    for (let i = 0; i < 6; i++) {
      const sway = Math.sin(state.time * 2.1 + i * 0.9) * 6 + state.windVisual * 14;
      const len = (18 + (i % 3) * 9) * heroScale;
      ctx.beginPath();
      ctx.moveTo(pawX, pawY);
      ctx.quadraticCurveTo(
        pawX + (i - 2.5) * 3.5 + sway * 0.4,
        pawY + len * 0.55,
        pawX + (i - 2.5) * 5.2 + sway,
        pawY + len
      );
      ctx.stroke();
    }
    ctx.restore();

    // 4. Draw Bear
    ctx.save();
    ctx.translate(bear.x, bear.y);
    ctx.rotate(bear.swayAngle);
    global.WC.drawBear(ctx, {
      time: state.time,
      mood: bear.mood,
      kickPhase: bear.kickPhase,
      blink: bear.blinking,
      scale: heroScale * 1.04,
    });
    ctx.restore();

    // 5. Draw Persistent Balloon Bouquet (every single balloon remains visible & vibrant!)
    for (let i = 0; i < sorted.length; i++) {
      const b = sorted[i];
      const sprite = global.WC.getBalloonSprite(b.shape, b.colorIdx, b.pattern, b.variant);
      const bx = bear.x + b.x * heroScale;
      const by = bear.y + b.y * heroScale;

      // Gentle pop-in spring scale + soft breathing
      const breath = 1 + Math.sin(state.time * 1.8 + b.bobPhase) * 0.022;
      const popScale = b.popIn < 1 ? (0.3 + 0.7 * (1 - Math.pow(1 - b.popIn, 3))) : 1;
      const drawR = b.radius * b.displayScale * heroScale * breath * popScale;
      const scaleFactor = drawR / 52; // sprite internal balloon radius = 52px

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(b.angle);

      // Soft warm starlight glow on glowing star balloons in upper layers
      if ((b.shape === 'star' || b.pattern === 'glowStar') && state.altitude >= 3.2) {
        const g = ctx.createRadialGradient(0, 0, drawR * 0.2, 0, 0, drawR * 1.45);
        g.addColorStop(0, 'rgba(255,244,182,0.34)');
        g.addColorStop(1, 'rgba(255,244,182,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, drawR * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.scale(scaleFactor, scaleFactor);
      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5 + 4);
      ctx.restore();
    }
  }

  function drawActivePump(ctx) {
    const p = state.pump;
    if (!p.active || p.convertedToWind) return;

    const heroScale = Math.max(0.76, Math.min(1.12, Math.min(viewW, viewH) / 760));
    const pawX = state.bear.x - 16 * heroScale;
    const pawY = state.bear.y - 8 * heroScale;

    const prog = p.progress;
    const radius = (18 + prog * 36) * heroScale;
    // Playful tiny jiggle when approaching maximum fullness (visually telegraphs joyful sparkle-pop!)
    const jiggle = prog > 0.76 ? Math.sin(state.time * 38) * (prog - 0.76) * 14 : 0;
    const px = p.x + jiggle;
    const py = p.y - radius * 0.45;

    ctx.save();
    // Concentric expanding watercolor pump ripple
    const pal = global.WC.PALETTE.balloons[p.colorIdx % global.WC.PALETTE.balloons.length];
    const rgb = global.WC.hexToRgb(pal.light);
    const ripR = radius * (1.25 + (state.time * 1.8 % 1) * 0.85);
    const ripA = (1 - (state.time * 1.8 % 1)) * 0.34;
    ctx.strokeStyle = global.WC.rgba(rgb, ripA);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, ripR, 0, Math.PI * 2);
    ctx.stroke();

    // Elastic ink string connecting inflating balloon to bear's paw
    ctx.strokeStyle = state.altitude >= 3.6 ? 'rgba(232,218,194,0.65)' : 'rgba(66,52,40,0.62)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pawX, pawY);
    ctx.quadraticCurveTo((pawX + px) * 0.5, (pawY + py) * 0.5 + 22, px, py + radius * 0.95);
    ctx.stroke();

    // Draw the growing watercolor balloon sprite!
    const sprite = global.WC.getBalloonSprite(p.shape, p.colorIdx, p.pattern, p.variant);
    const stretch = 1 + Math.sin(state.time * 9) * 0.03;
    const sc = radius / 52;
    ctx.translate(px, py);
    ctx.scale(sc * stretch, sc / stretch);
    ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5 + 4);
    ctx.restore();
  }

  function drawSparkles(ctx) {
    ctx.save();
    for (const sp of state.sparkles) {
      const t = sp.life / sp.maxLife;
      const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      if (alpha <= 0.01) continue;
      ctx.fillStyle = global.WC.rgba(sp.rgb, alpha * 0.92);
      if (sp.star) {
        drawFourPointStar(ctx, sp.x, sp.y, sp.r * (1.2 - t * 0.4));
      } else {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * (1 - t * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawFourPointStar(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }

  // =========================================================================
  // 60FPS ANIMATION LOOP
  // =========================================================================
  let lastTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    global.World.update(state, dt);
    render();

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})(window);
