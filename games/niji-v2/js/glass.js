(function (global) {
  'use strict';

  // Procedural stained-glass textures, cathedral glass fills, leaded cames, and luminous glow sprites
  const NijiGlass = {
    textureCanvas: null,
    texturePattern: null,
    glowSprites: {},
    LEAD_DARK: '#0d0c14',
    LEAD_MID: '#1d1b28',
    LEAD_HIGHLIGHT: 'rgba(180, 195, 230, 0.18)'
  };

  // Build seamless mottled cathedral-glass texture once at startup
  NijiGlass.init = function () {
    if (this.textureCanvas) return;
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const rng = NijiMath.createRNG(4219);

    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, size, size);

    // Soft opalescent mottled clouds (cathedral glass variation)
    for (let i = 0; i < 160; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 10 + rng() * 34;
      const bright = rng() > 0.48 ? 225 : 42;
      const alpha = 0.06 + rng() * 0.11;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const cx = x + ox * size;
          const cy = y + oy * size;
          if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
          g.addColorStop(0, 'rgba(' + bright + ',' + bright + ',' + bright + ',' + alpha + ')');
          g.addColorStop(1, 'rgba(' + bright + ',' + bright + ',' + bright + ',0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle glass swirl ripples & seed bubbles
    ctx.strokeStyle = 'rgba(255,255,255,0.065)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 42; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.beginPath();
      ctx.arc(x, y, 8 + rng() * 24, rng() * Math.PI, rng() * Math.PI + 1.8);
      ctx.stroke();
    }

    for (let i = 0; i < 120; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 0.7 + rng() * 1.4;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(10,10,20,0.12)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    this.textureCanvas = c;
  };

  NijiGlass.getPattern = function (ctx) {
    if (!this.textureCanvas) this.init();
    return ctx.createPattern(this.textureCanvas, 'repeat');
  };

  // Pre-rendered radial glow sprite for ultra-fast 60fps halos (lanterns, sun, sparkles)
  NijiGlass.getGlowSprite = function (key, innerColor, midColor, outerColor, size) {
    if (this.glowSprites[key]) return this.glowSprites[key];
    const s = size || 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const half = s * 0.5;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, innerColor);
    g.addColorStop(0.35, midColor);
    g.addColorStop(1, outerColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    this.glowSprites[key] = c;
    return c;
  };

  // Draw a faceted stained-glass polygon with jewel gradient, internal marbling glint, and thick lead came
  NijiGlass.drawGlassPoly = function (ctx, pts, hue, sat, light, opts) {
    if (!pts || pts.length < 3) return;
    const o = opts || {};
    const leadW = o.leadWidth !== undefined ? o.leadWidth : 2.6;
    const alpha = o.alpha !== undefined ? o.alpha : 1;
    const seed = o.seed !== undefined ? o.seed : 0;

    // Bounding box & centroid
    let minX = pts[0][0], maxX = pts[0][0], minY = pts[0][1], maxY = pts[0][1];
    let cx = 0, cy = 0;
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i][0];
      const py = pts[i][1];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
      cx += px;
      cy += py;
    }
    cx /= pts.length;
    cy /= pts.length;
    const rad = Math.max(8, Math.hypot(maxX - minX, maxY - minY) * 0.65);

    // Subtle per-pane jitter for authentic hand-cut stained glass
    const hJit = (NijiMath.hash1(seed * 13.7 + 1.1) - 0.5) * (o.hueJitter || 10);
    const lJit = (NijiMath.hash1(seed * 29.3 + 4.7) - 0.5) * (o.lightJitter || 10);
    const h = hue + hJit;
    const l = NijiMath.clamp(light + lJit, 10, 88);
    const s = NijiMath.clamp(sat, 10, 100);

    // Offset bright core slightly toward sun or upper-center
    const gx = cx + (o.lightDx || 0) * rad * 0.3;
    const gy = cy + (o.lightDy || -0.2) * rad * 0.3;
    const grad = ctx.createRadialGradient(gx, gy, rad * 0.05, cx, cy, rad);
    grad.addColorStop(0, NijiMath.hsl(h + 4, Math.min(100, s + 6), Math.min(92, l + 16), alpha));
    grad.addColorStop(0.55, NijiMath.hsl(h, s, l, alpha));
    grad.addColorStop(1, NijiMath.hsl(h - 6, Math.min(100, s + 8), Math.max(8, l - 16), alpha));

    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle glass specular rim on upper inner edge
    if (o.specular !== false) {
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 250, 230, 0.24)';
      ctx.lineWidth = Math.max(1, leadW * 0.6);
      ctx.beginPath();
      ctx.moveTo(pts[0][0] + 1, pts[0][1] + 1.5);
      for (let i = 1; i < Math.min(pts.length, 3); i++) {
        ctx.lineTo(pts[i][0] + 1, pts[i][1] + 1.5);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Thick dark lead came
    if (leadW > 0) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = o.leadColor || this.LEAD_DARK;
      ctx.lineWidth = leadW;
      ctx.stroke();
    }
  };

  // Draw a single curved stained-glass arc tile (annular wedge) with rich jewel glow and leaded borders
  NijiGlass.drawArcTile = function (ctx, cx, cy, rInner, rOuter, a0, a1, rxScale, ryScale, hue, sat, light, opts) {
    const o = opts || {};
    const leadW = o.leadWidth !== undefined ? o.leadWidth : 2.2;
    const alpha = o.alpha !== undefined ? o.alpha : 0.96;
    const boost = o.boost || 0;
    const seed = o.seed || 0;

    const hJit = (NijiMath.hash1(seed * 19.1) - 0.5) * 9;
    const lJit = (NijiMath.hash1(seed * 37.3) - 0.5) * 11;
    const h = hue + hJit;
    const l = NijiMath.clamp(light + lJit + boost * 14, 18, 92);
    const s = NijiMath.clamp(sat + boost * 8, 35, 100);

    const aMid = (a0 + a1) * 0.5;
    const rMid = (rInner + rOuter) * 0.5;
    const sx = rxScale || 1;
    const sy = ryScale || 1;
    const midX = cx + Math.cos(aMid) * rMid * sx;
    const midY = cy + Math.sin(aMid) * rMid * sy;
    const tileSpan = Math.max(12, (rOuter - rInner) * 1.45);

    const grad = ctx.createRadialGradient(midX, midY, tileSpan * 0.05, midX, midY, tileSpan * 1.15);
    grad.addColorStop(0, NijiMath.hsl(h + 5, Math.min(100, s + 6), Math.min(96, l + 17), alpha));
    grad.addColorStop(0.55, NijiMath.hsl(h, s, l, alpha));
    grad.addColorStop(1, NijiMath.hsl(h - 5, Math.min(100, s + 8), Math.max(12, l - 16), alpha));

    // Build curved tile path using 4 subdivisions along each arc for crisp elliptical curves
    const steps = 4;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps);
      const px = cx + Math.cos(a) * rOuter * sx;
      const py = cy + Math.sin(a) * rOuter * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const a = a0 + (a1 - a0) * (i / steps);
      const px = cx + Math.cos(a) * rInner * sx;
      const py = cy + Math.sin(a) * rInner * sy;
      ctx.lineTo(px, py);
    }
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle internal glass highlight ribbon along top of tile
    const hlR = rInner + (rOuter - rInner) * 0.76;
    ctx.strokeStyle = 'rgba(255, 252, 235, ' + (0.24 + boost * 0.22).toFixed(2) + ')';
    ctx.lineWidth = Math.max(1, (rOuter - rInner) * 0.14);
    ctx.beginPath();
    const ha0 = a0 + (a1 - a0) * 0.15;
    const ha1 = a1 - (a1 - a0) * 0.15;
    ctx.moveTo(cx + Math.cos(ha0) * hlR * sx, cy + Math.sin(ha0) * hlR * sy);
    ctx.lineTo(cx + Math.cos(aMid) * hlR * sx, cy + Math.sin(aMid) * hlR * sy);
    ctx.lineTo(cx + Math.cos(ha1) * hlR * sx, cy + Math.sin(ha1) * hlR * sy);
    ctx.stroke();

    // Dark soldered lead cames
    if (leadW > 0) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = this.LEAD_DARK;
      ctx.lineWidth = leadW;
      ctx.stroke();
    }
  };

  // Safari-safe rounded rect path helper (works on all iPadOS Safari versions)
  NijiGlass.roundRectPath = function (ctx, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  // Overlay subtle cathedral glass texture over an entire canvas or region
  NijiGlass.applyCathedralGrain = function (ctx, W, H, alpha) {
    const pat = this.getPattern(ctx);
    if (!pat) return;
    ctx.save();
    ctx.globalAlpha = alpha !== undefined ? alpha : 0.22;
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  global.NijiGlass = NijiGlass;
})(window);
