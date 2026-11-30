(function () {
  const Hana = (window.Hana = window.Hana || {});
  const M = Hana.Math;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Warm sunlit studio key light from upper-left-front (matching concept-hana-v2.webp)
  const LX = -0.52;
  const LY = -0.62;
  const LZ = 0.587;
  const HX = LX;
  const HY = LY;
  const HZ = LZ + 1;
  const HLEN = Math.hypot(HX, HY, HZ);
  const HNX = HX / HLEN;
  const HNY = HY / HLEN;
  const HNZ = HZ / HLEN;

  // Subtle authentic polymer-clay thumbprint ridges
  function fingerprintRidge(x, y, fx, fy, angle, freq, amp) {
    const dx = x - fx;
    const dy = y - fy;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const rx = dx * ca - dy * sa;
    const ry = (dx * sa + dy * ca) * 1.4;
    const dist = Math.hypot(rx, ry);
    const falloff = Math.exp(-dist * dist * 3.4);
    const twist = Math.atan2(ry, rx) * 0.14;
    return Math.sin(dist * freq + twist) * amp * falloff;
  }

  // Fast organic clay micro-undulation (replaces slow multi-octave fbm in pixel loops)
  function clayUndulate(x, y, seed) {
    return (
      Math.sin(x * 7.3 + seed) * Math.cos(y * 6.9 - seed * 0.7) * 0.5 +
      Math.sin((x + y) * 11.2 + seed * 1.3) * 0.35 +
      Math.cos((x - y) * 14.5 - seed) * 0.15
    );
  }

  // Fast 3D polymer-clay normal-mapped sprite baker
  function bakeClaySprite(w, h, evalPixel, opts) {
    const options = opts || {};
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;

    const total = w * h;
    const heights = new Float32Array(total);
    const colorsR = new Uint8Array(total);
    const colorsG = new Uint8Array(total);
    const colorsB = new Uint8Array(total);
    const glossArr = new Float32Array(total);
    const aoArr = new Float32Array(total);
    const specPow = options.specPow || 16;
    const normalScale = options.normalScale !== undefined ? options.normalScale : 1.95;
    const wrap = options.wrap !== undefined ? options.wrap : 0.48;

    const out = { h: 0, r: 200, g: 200, b: 200, gloss: 0.13, ao: 1 };

    for (let y = 0; y < h; y++) {
      const ny = (y / (h - 1)) * 2 - 1;
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const nx = (x / (w - 1)) * 2 - 1;
        out.h = 0;
        out.gloss = 0.13;
        out.ao = 1;
        evalPixel(nx, ny, out);
        const idx = row + x;
        heights[idx] = out.h;
        if (out.h > 0) {
          colorsR[idx] = M.clamp(out.r, 0, 255);
          colorsG[idx] = M.clamp(out.g, 0, 255);
          colorsB[idx] = M.clamp(out.b, 0, 255);
          glossArr[idx] = out.gloss;
          aoArr[idx] = out.ao;
        }
      }
    }

    const invStep = w * 0.25;
    for (let y = 0; y < h; y++) {
      const y0 = y > 0 ? y - 1 : 0;
      const y1 = y < h - 1 ? y + 1 : h - 1;
      const row = y * w;
      const row0 = y0 * w;
      const row1 = y1 * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        const hc = heights[idx];
        if (hc <= 0) continue;

        const x0 = x > 0 ? x - 1 : 0;
        const x1 = x < w - 1 ? x + 1 : w - 1;
        const hx = (heights[row + x1] - heights[row + x0]) * invStep;
        const hy = (heights[row1 + x] - heights[row0 + x]) * invStep;

        let nx = -hx * normalScale;
        let ny = -hy * normalScale;
        let nz = 1;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        // Soft waxy subsurface wrap-diffuse lighting
        const ndl = nx * LX + ny * LY + nz * LZ;
        const diff = M.clamp((ndl + wrap) / (1 + wrap), 0, 1);

        // Bright studio hemisphere fill (warm bounce + cool sky fill)
        const skyFill = M.clamp(-ny * 0.32 + nx * 0.38 + 0.62, 0, 1);
        const earthBounce = M.clamp(ny * 0.45 + 0.45, 0, 1);

        // Warm polymer-clay subsurface rim translucency
        const rim = Math.pow(1 - M.clamp(nz, 0, 1), 2.1) * M.clamp(ndl + 0.65, 0, 1);

        // Soft clay satin specular
        const ndh = M.clamp(nx * HNX + ny * HNY + nz * HNZ, 0, 1);
        const spec = Math.pow(ndh, specPow) * glossArr[idx];

        const ao = aoArr[idx];
        const baseR = colorsR[idx];
        const baseG = colorsG[idx];
        const baseB = colorsB[idx];

        const keyR = 0.94 * diff;
        const keyG = 0.91 * diff;
        const keyB = 0.85 * diff;

        const ambR = (0.31 * skyFill + 0.25 * earthBounce) * ao;
        const ambG = (0.33 * skyFill + 0.22 * earthBounce) * ao;
        const ambB = (0.38 * skyFill + 0.19 * earthBounce) * ao;

        const shadeR = (keyR * ao + ambR) * baseR + rim * 26 + spec * 255;
        const shadeG = (keyG * ao + ambG) * baseG + rim * 20 + spec * 248;
        const shadeB = (keyB * ao + ambB) * baseB + rim * 14 + spec * 235;

        const alpha = M.clamp(hc * 16, 0, 1);
        const p = idx * 4;
        data[p] = M.clamp(shadeR, 0, 255);
        data[p + 1] = M.clamp(shadeG, 0, 255);
        data[p + 2] = M.clamp(shadeB, 0, 255);
        data[p + 3] = (alpha * 255) | 0;
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function petalDome(px, py, len, halfW, pinchBase, tipSharpness) {
    if (px < -0.02 || px > len || Math.abs(py) > halfW * 1.15) return 0;
    const u = px / len;
    if (u <= 0 || u >= 1) return 0;
    const widthProfile =
      Math.pow(Math.sin(Math.pow(u, pinchBase || 0.72) * Math.PI), tipSharpness || 0.75) * halfW;
    if (widthProfile <= 0.001) return 0;
    const v = py / widthProfile;
    const d2 = v * v;
    if (d2 >= 1) return 0;
    const baseDome = Math.sqrt(1 - d2) * Math.sin(u * Math.PI * 0.96 + 0.04);
    const centerCrease = Math.exp(-d2 * 14) * 0.036 * Math.sin(u * Math.PI);
    return Math.max(0, baseDome * 0.40 - centerCrease);
  }

  // ========================
  // FLOWER BAKERS (7 SPECIES)
  // ========================

  function bakeSunflower(palette, seed) {
    const rng = M.mulberry32(seed);
    const petalCount = 12;
    const cosA = [];
    const sinA = [];
    const lens = [];
    const widths = [];
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * Math.PI * 2 + (rng() - 0.5) * 0.09;
      cosA.push(Math.cos(a));
      sinA.push(Math.sin(a));
      lens.push(0.54 + (rng() - 0.5) * 0.05);
      widths.push(0.195 + (rng() - 0.5) * 0.02);
    }
    const fpX = (rng() - 0.5) * 0.22;
    const fpY = (rng() - 0.5) * 0.22;

    return bakeClaySprite(96, 96, (x, y, out) => {
      const r = Math.hypot(x, y);
      if (r > 0.94) return;
      let bestH = 0;
      let bestAO = 1;
      let isCenter = false;
      let petalIdx = 0;

      for (let i = 0; i < petalCount; i++) {
        const px = x * cosA[i] + y * sinA[i] - 0.25;
        if (px <= 0 || px >= lens[i]) continue;
        const py = -x * sinA[i] + y * cosA[i];
        const h = petalDome(px, py, lens[i], widths[i], 0.68, 0.72);
        if (h > 0) {
          const totalH = h + (i & 1) * 0.04;
          if (totalH > bestH) {
            bestAO = M.clamp(0.80 + px * 0.5, 0.78, 1.0);
            bestH = totalH;
            petalIdx = i;
          }
        }
      }

      const centerR = 0.35;
      if (r < centerR) {
        const cr = r / centerR;
        const dome = Math.sqrt(1 - cr * cr) * 0.48 + 0.14;
        const gx = Math.sin((x * 16 + y * 10) * Math.PI * 0.85);
        const gy = Math.sin((x * 10 - y * 16) * Math.PI * 0.85);
        const seedBump = gx * gy * 0.022 * (1 - cr * 0.4);
        const ch = dome + seedBump;
        if (ch > bestH) {
          bestH = ch;
          isCenter = true;
          bestAO = M.clamp(0.82 + (1 - cr) * 0.18 - (gx * gy < 0 ? 0.06 : 0), 0.72, 1);
        }
      }

      if (bestH <= 0) return;
      out.h = bestH + fingerprintRidge(x, y, fpX, fpY, 0.6, 38, 0.008);
      out.ao = bestAO;

      if (isCenter) {
        out.r = palette.center[0];
        out.g = palette.center[1];
        out.b = palette.center[2];
        out.gloss = 0.10;
      } else {
        const shadeVar = ((petalIdx % 3) - 1) * 6;
        const tipMix = M.clamp((r - 0.34) * 1.4, 0, 1);
        out.r = M.lerp(palette.inner[0], palette.outer[0], tipMix) + shadeVar;
        out.g = M.lerp(palette.inner[1], palette.outer[1], tipMix) + shadeVar * 0.8;
        out.b = M.lerp(palette.inner[2], palette.outer[2], tipMix);
        out.gloss = 0.14;
      }
    });
  }

  function bakeTulip(palette, seed) {
    const rng = M.mulberry32(seed);
    const skew = (rng() - 0.5) * 0.10;
    const fpX = (rng() - 0.5) * 0.2;
    const fpY = 0.08 + (rng() - 0.5) * 0.16;

    return bakeClaySprite(88, 88, (x, y, out) => {
      const tx = x + y * skew;
      const ty = y - 0.05;
      if (Math.abs(tx) > 0.78 || Math.abs(ty) > 0.86) return;

      let h = 0;
      let ao = 1;
      let col = palette.main;

      // Back center petal
      {
        const dx = tx / 0.42;
        const dy = (ty + 0.14) / 0.64;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1 && ty < 0.42) {
          const bh = Math.sqrt(1 - d2) * 0.34;
          if (bh > h) { h = bh; ao = 0.86; col = palette.inner; }
        }
      }
      // Left cupped petal
      {
        const lx = (tx + 0.23 - Math.max(0, -ty) * 0.15) / 0.37;
        const ly = (ty - 0.02) / 0.62;
        const d2 = lx * lx + ly * ly;
        if (d2 < 1) {
          const lh = Math.sqrt(1 - d2) * 0.42 + 0.06;
          if (lh > h) { h = lh; ao = 0.92; col = palette.main; }
        }
      }
      // Right cupped petal
      {
        const rx = (tx - 0.23 + Math.max(0, -ty) * 0.15) / 0.37;
        const ry = (ty - 0.02) / 0.62;
        const d2 = rx * rx + ry * ry;
        if (d2 < 1) {
          const rh = Math.sqrt(1 - d2) * 0.40 + 0.05;
          if (rh > h) { h = rh; ao = 0.88; col = palette.shade; }
        }
      }
      // Front plump belly
      {
        const cx = tx / 0.35;
        const cy = (ty - 0.11) / 0.52;
        const d2 = cx * cx + cy * cy;
        if (d2 < 1) {
          const ch = Math.sqrt(1 - d2) * 0.47 + 0.08;
          const seam = Math.exp(-Math.pow(Math.abs(tx) - 0.23, 2) * 75) * 0.036;
          if (ch - seam > h) { h = ch - seam; ao = 0.97 - seam * 1.8; col = palette.main; }
        }
      }
      // Green calyx
      let isCalyx = false;
      {
        const sx = tx / 0.21;
        const sy = (ty - 0.64) / 0.17;
        const d2 = sx * sx + sy * sy;
        if (d2 < 1) {
          const sh = Math.sqrt(1 - d2) * 0.30 + 0.08;
          if (sh > h * 0.85) { h = sh; isCalyx = true; ao = 0.9; }
        }
      }

      if (h <= 0) return;
      out.h = h + fingerprintRidge(tx, ty, fpX, fpY, -0.4, 38, 0.009);
      out.ao = ao;
      if (isCalyx) {
        out.r = 76; out.g = 144; out.b = 78; out.gloss = 0.12;
      } else {
        const topLight = M.clamp((-ty + 0.4) * 0.5, 0, 1);
        out.r = M.lerp(col[0], palette.tip[0], topLight * 0.35);
        out.g = M.lerp(col[1], palette.tip[1], topLight * 0.35);
        out.b = M.lerp(col[2], palette.tip[2], topLight * 0.35);
        out.gloss = 0.15;
      }
    });
  }

  function bakeFivePetal(palette, seed, notched) {
    const rng = M.mulberry32(seed);
    const count = 5;
    const baseRot = rng() * Math.PI * 2;
    const fpX = (rng() - 0.5) * 0.25;
    const fpY = (rng() - 0.5) * 0.25;
    const cxArr = [];
    const cyArr = [];
    const cosA = [];
    const sinA = [];
    const radii = [];
    for (let i = 0; i < count; i++) {
      const a = baseRot + (i / count) * Math.PI * 2;
      cosA.push(Math.cos(a));
      sinA.push(Math.sin(a));
      cxArr.push(Math.cos(a) * 0.40);
      cyArr.push(Math.sin(a) * 0.40);
      radii.push(0.41 + (rng() - 0.5) * 0.035);
    }

    return bakeClaySprite(84, 84, (x, y, out) => {
      const r = Math.hypot(x, y);
      if (r > 0.92) return;
      let h = 0;
      let ao = 1;
      let isCenter = false;
      let isPinhole = false;

      for (let i = 0; i < count; i++) {
        const dx = x - cxArr[i];
        const dy = y - cyArr[i];
        const px = dx * cosA[i] + dy * sinA[i];
        const py = -dx * sinA[i] + dy * cosA[i];
        const pr = radii[i];
        let d2 = (px / (pr * 1.05)) ** 2 + (py / (pr * 0.91)) ** 2;
        if (notched && px > 0.12) {
          d2 += Math.exp(-(py * py) * 38) * 0.22 * M.clamp((px - 0.12) * 3, 0, 1);
        }
        if (d2 < 1) {
          let ph = Math.sqrt(1 - d2) * 0.40;
          const groove = Math.exp(-(py * py) * 44) * 0.028 * M.clamp(0.42 - Math.abs(px), 0, 1);
          ph = Math.max(0, ph - groove);
          if (ph > h) {
            h = ph;
            ao = M.clamp(0.82 + r * 0.28 - groove * 2, 0.78, 1);
          }
        }
      }

      if (r < 0.20) {
        const cr = r / 0.20;
        const ch = Math.sqrt(1 - cr * cr) * 0.34 + 0.16;
        if (ch > h) {
          h = ch;
          isCenter = true;
          ao = 0.95;
          const ang = Math.atan2(y, x);
          if (Math.abs(r - 0.115) < 0.028 && Math.sin(ang * 5) > 0.55) {
            h -= 0.03;
            isPinhole = true;
          }
        }
      }

      if (h <= 0) return;
      out.h = h + fingerprintRidge(x, y, fpX, fpY, 1.1, 40, 0.008);
      out.ao = ao;
      if (isCenter) {
        const c = isPinhole ? palette.pin : palette.center;
        out.r = c[0]; out.g = c[1]; out.b = c[2]; out.gloss = 0.22;
      } else {
        const grad = M.clamp(r * 1.1, 0, 1);
        out.r = M.lerp(palette.inner[0], palette.outer[0], grad);
        out.g = M.lerp(palette.inner[1], palette.outer[1], grad);
        out.b = M.lerp(palette.inner[2], palette.outer[2], grad);
        out.gloss = 0.14;
      }
    });
  }

  function bakeStarFlower(palette, seed) {
    const rng = M.mulberry32(seed);
    const count = 5;
    const baseRot = rng() * Math.PI * 2;
    const cosA = [];
    const sinA = [];
    for (let i = 0; i < count; i++) {
      const a = baseRot + (i / count) * Math.PI * 2;
      cosA.push(Math.cos(a));
      sinA.push(Math.sin(a));
    }

    return bakeClaySprite(84, 84, (x, y, out) => {
      const r = Math.hypot(x, y);
      if (r > 0.92) return;
      let h = 0;
      let ao = 1;
      let isCenter = false;

      for (let i = 0; i < count; i++) {
        const px = x * cosA[i] + y * sinA[i] - 0.08;
        if (px <= 0 || px >= 0.76) continue;
        const py = -x * sinA[i] + y * cosA[i];
        const ph = petalDome(px, py, 0.76, 0.25, 0.56, 1.12);
        if (ph > h) {
          h = ph;
          ao = M.clamp(0.82 + px * 0.34, 0.78, 1);
        }
      }

      if (r < 0.19) {
        const cr = r / 0.19;
        const ch = Math.sqrt(1 - cr * cr) * 0.32 + 0.14;
        if (ch > h) { h = ch; isCenter = true; ao = 0.95; }
      }

      if (h <= 0) return;
      out.h = h + fingerprintRidge(x, y, 0.1, -0.1, 0.3, 38, 0.008);
      out.ao = ao;
      if (isCenter) {
        out.r = palette.center[0]; out.g = palette.center[1]; out.b = palette.center[2]; out.gloss = 0.26;
      } else {
        const grad = M.clamp(r * 1.15, 0, 1);
        out.r = M.lerp(palette.inner[0], palette.outer[0], grad);
        out.g = M.lerp(palette.inner[1], palette.outer[1], grad);
        out.b = M.lerp(palette.inner[2], palette.outer[2], grad);
        out.gloss = 0.15;
      }
    });
  }

  function bakeHydrangea(palette, seed) {
    const rng = M.mulberry32(seed);
    const florets = [
      { cx: 0, cy: -0.02, s: 0.44, rot: rng() * 6, c: palette.c1 },
      { cx: -0.34, cy: -0.20, s: 0.37, rot: rng() * 6, c: palette.c2 },
      { cx: 0.34, cy: -0.18, s: 0.37, rot: rng() * 6, c: palette.c3 },
      { cx: -0.26, cy: 0.28, s: 0.38, rot: rng() * 6, c: palette.c3 },
      { cx: 0.28, cy: 0.26, s: 0.37, rot: rng() * 6, c: palette.c2 },
    ];

    return bakeClaySprite(88, 88, (x, y, out) => {
      let h = 0;
      let ao = 1;
      let col = palette.c1;
      let isCenter = false;

      for (let f = 0; f < florets.length; f++) {
        const fl = florets[f];
        const fx = (x - fl.cx) / fl.s;
        const fy = (y - fl.cy) / fl.s;
        const fr = Math.hypot(fx, fy);
        if (fr > 1.15) continue;
        let fh = 0;
        for (let p = 0; p < 4; p++) {
          const a = fl.rot + (p * Math.PI) / 2;
          const px = fx - Math.cos(a) * 0.44;
          const py = fy - Math.sin(a) * 0.44;
          const d2 = (px / 0.56) ** 2 + (py / 0.56) ** 2;
          if (d2 < 1) fh = Math.max(fh, Math.sqrt(1 - d2) * 0.34);
        }
        const zBoost = f === 0 ? 0.10 : 0.03 * (f & 1);
        if (fh > 0 && fh + zBoost > h) {
          h = fh + zBoost;
          col = fl.c;
          isCenter = fr < 0.25;
          ao = M.clamp(0.82 + (f === 0 ? 0.14 : 0.08), 0.78, 1);
        }
      }

      if (h <= 0) return;
      out.h = h + fingerprintRidge(x, y, 0.06, -0.06, 0.8, 36, 0.007);
      out.ao = ao;
      if (isCenter) {
        out.r = palette.center[0]; out.g = palette.center[1]; out.b = palette.center[2]; out.gloss = 0.24;
      } else {
        out.r = col[0]; out.g = col[1]; out.b = col[2]; out.gloss = 0.18;
      }
    });
  }

  function bakeNightWhite(seed) {
    const rng = M.mulberry32(seed);
    const baseRot = rng() * Math.PI * 2;
    const cosO = [], sinO = [], cosI = [], sinI = [];
    for (let i = 0; i < 6; i++) {
      const ao = baseRot + (i / 6) * Math.PI * 2;
      const ai = baseRot + ((i + 0.5) / 6) * Math.PI * 2;
      cosO.push(Math.cos(ao)); sinO.push(Math.sin(ao));
      cosI.push(Math.cos(ai)); sinI.push(Math.sin(ai));
    }

    return bakeClaySprite(94, 94, (x, y, out) => {
      const r = Math.hypot(x, y);
      if (r > 0.94) return;
      let h = 0;
      let ao = 1;
      let isCenter = false;
      let layer = 0;

      for (let i = 0; i < 6; i++) {
        const px = x * cosO[i] + y * sinO[i] - 0.07;
        if (px > 0 && px < 0.80) {
          const py = -x * sinO[i] + y * cosO[i];
          const ph = petalDome(px, py, 0.80, 0.27, 0.65, 0.86);
          if (ph > h) { h = ph; ao = M.clamp(0.88 + px * 0.18, 0.85, 1); layer = 0; }
        }
        const px2 = x * cosI[i] + y * sinI[i] - 0.04;
        if (px2 > 0 && px2 < 0.54) {
          const py2 = -x * sinI[i] + y * cosI[i];
          const ph2 = petalDome(px2, py2, 0.54, 0.21, 0.68, 0.84) + 0.06;
          if (ph2 > 0.06 && ph2 > h) { h = ph2; ao = 0.96; layer = 1; }
        }
      }

      if (r < 0.21) {
        const cr = r / 0.21;
        const ch = Math.sqrt(1 - cr * cr) * 0.36 + 0.17;
        if (ch > h) { h = ch; isCenter = true; ao = 1.0; }
      }

      if (h <= 0) return;
      out.h = h + fingerprintRidge(x, y, -0.1, 0.08, 0.5, 36, 0.007);
      out.ao = ao;
      if (isCenter) {
        out.r = 255; out.g = 228; out.b = 118; out.gloss = 0.30;
      } else if (layer === 1) {
        out.r = 255; out.g = 253; out.b = 244; out.gloss = 0.18;
      } else {
        const warmInner = M.clamp(1 - r * 1.1, 0, 1);
        out.r = M.lerp(244, 255, warmInner);
        out.g = M.lerp(246, 250, warmInner);
        out.b = M.lerp(252, 228, warmInner);
        out.gloss = 0.17;
      }
    });
  }

  // ========================
  // NATURE & PROP BAKERS
  // ========================

  function bakeClayLeaf(seed) {
    const rng = M.mulberry32(seed);
    const curl = 0.24 + rng() * 0.12;
    return bakeClaySprite(92, 52, (x, y, out) => {
      const u = (x + 0.84) / 1.68;
      if (u <= 0 || u >= 1) return;
      const spineY = Math.sin(u * Math.PI * 1.1) * curl - 0.05;
      const dy = y - spineY;
      const halfW = Math.sin(Math.pow(u, 0.65) * Math.PI) * 0.54;
      if (halfW <= 0.01 || Math.abs(dy) >= halfW) return;
      const v = dy / halfW;
      const h = Math.sqrt(1 - v * v) * 0.36 * Math.sin(u * Math.PI * 0.92 + 0.08);
      const rib = Math.exp(-v * v * 26) * 0.05 * (1 - u * 0.6);
      const fp = fingerprintRidge(x, y, -0.1, 0.05, 0.4, 34, 0.008);
      out.h = Math.max(0, h + rib + fp);
      out.ao = M.clamp(0.84 + (1 - Math.abs(v)) * 0.16, 0.78, 1);
      const tipMix = M.clamp(u * 0.9, 0, 1);
      out.r = M.lerp(56, 98, tipMix);
      out.g = M.lerp(130, 174, tipMix);
      out.b = M.lerp(62, 82, tipMix);
      out.gloss = 0.13;
    });
  }

  // Soft, pillowy, hand-pinched cotton-clay clouds (matching concept-hana-v2.webp — plump & creamy, NOT wrinkled!)
  function bakeClayCloud(seed, big) {
    const rng = M.mulberry32(seed);
    const w = big ? 156 : 112;
    const h = big ? 96 : 72;
    const aspect = h / w;
    // Arrange plump clay balls in an organic fluffy cloud cluster padded safely inside bounds!
    const puffs = big
      ? [
          { x: -0.50, y: 0.18, r: 0.26 },
          { x: -0.32, y: -0.06, r: 0.30 },
          { x: -0.12, y: -0.22, r: 0.33 },
          { x: 0.12, y: -0.20, r: 0.32 },
          { x: 0.34, y: -0.02, r: 0.29 },
          { x: 0.52, y: 0.18, r: 0.25 },
          { x: -0.22, y: 0.22, r: 0.28 },
          { x: 0.02, y: 0.20, r: 0.30 },
          { x: 0.26, y: 0.22, r: 0.27 },
        ]
      : [
          { x: -0.44, y: 0.16, r: 0.26 },
          { x: -0.20, y: -0.10, r: 0.31 },
          { x: 0.06, y: -0.18, r: 0.33 },
          { x: 0.30, y: -0.04, r: 0.28 },
          { x: 0.46, y: 0.16, r: 0.24 },
          { x: -0.08, y: 0.20, r: 0.29 },
          { x: 0.20, y: 0.20, r: 0.26 },
        ];

    for (let i = 0; i < puffs.length; i++) {
      puffs[i].x += (rng() - 0.5) * 0.08;
      puffs[i].y += (rng() - 0.5) * 0.08;
      puffs[i].r += (rng() - 0.5) * 0.04;
    }

    return bakeClaySprite(w, h, (x, y, out) => {
      if (Math.abs(x) > 0.90 || Math.abs(y) > 0.88) return;
      const sy = y * aspect;
      let maxH = 0;
      let secondH = 0;
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const dx = x - p.x;
        const dy = sy - p.y * aspect;
        const d2 = (dx * dx + dy * dy) / (p.r * p.r);
        if (d2 < 1) {
          const ph = Math.sqrt(1 - d2) * p.r * 1.25;
          if (ph > maxH) {
            secondH = maxH;
            maxH = ph;
          } else if (ph > secondH) {
            secondH = ph;
          }
        }
      }
      if (maxH <= 0) return;
      const softSeam = secondH > 0 ? Math.exp(-Math.pow((maxH - secondH) * 12, 2)) * 0.012 : 0;
      const micro = clayUndulate(x * 0.8, y * 0.8, seed) * 0.008;
      out.h = Math.max(0.001, maxH - softSeam + micro);
      out.ao = M.clamp(0.90 - softSeam * 2.2 - y * 0.08, 0.80, 1);
      // Creamy sunlit top, soft powder-blue-grey clay shadows underneath!
      const coolUnder = M.clamp((y + 0.12) * 0.85, 0, 1);
      out.r = M.lerp(252, 206, coolUnder);
      out.g = M.lerp(250, 222, coolUnder);
      out.b = M.lerp(245, 238, coolUnder);
      out.gloss = 0.06;
    }, { wrap: 0.62, normalScale: 1.28 });
  }

  // Sculpted brown clay dirt clod / subtle thumbprint pad for foreground mound
  function bakeSoilClod(seed, hasThumbprint) {
    const rng = M.mulberry32(seed);
    const rx = 0.72 + (rng() - 0.5) * 0.14;
    const ry = 0.46 + (rng() - 0.5) * 0.12;
    const shade = (rng() - 0.5) * 20;
    const fpAngle = rng() * Math.PI;

    return bakeClaySprite(64, 48, (x, y, out) => {
      const wobble = clayUndulate(x * 0.6, y * 0.6, seed) * 0.14;
      const d2 = (x / rx) ** 2 + (y / ry) ** 2 + wobble;
      if (d2 >= 1) return;
      let h = Math.sqrt(1 - d2) * (hasThumbprint ? 0.26 : 0.42);
      if (hasThumbprint) {
        h = Math.min(h, 0.21) + fingerprintRidge(x, y, 0, 0.02, fpAngle, 38, 0.018);
      } else {
        h += clayUndulate(x * 1.4, y * 1.4, seed) * 0.022;
      }
      out.h = Math.max(0.001, h);
      out.ao = M.clamp(0.82 + (1 - d2) * 0.18, 0.76, 1);
      out.r = 148 + shade;
      out.g = 98 + shade * 0.72;
      out.b = 68 + shade * 0.52;
      out.gloss = 0.09;
    }, { normalScale: 1.95, wrap: 0.52 });
  }

  // Seamless periodic tactile hand-kneaded clay earth texture for the mound surface!
  function bakeEarthTexture() {
    const TAU = Math.PI * 2;
    return bakeClaySprite(160, 120, (x, y, out) => {
      // Map [-1, 1] -> [0, 1] with exact integer harmonics for 100% invisible seamless tiling!
      const u = (x + 1) * 0.5;
      const v = (y + 1) * 0.5;
      const n1 =
        Math.sin(u * TAU * 2) * Math.cos(v * TAU * 2) * 0.45 +
        Math.sin((u + v) * TAU * 3) * 0.30 +
        Math.cos((u - v * 2) * TAU * 2) * 0.25;
      const n2 = Math.sin(u * TAU * 5 + v * TAU * 4) * 0.5;
      out.h = 0.5 + n1 * 0.032 + n2 * 0.012;
      out.ao = M.clamp(0.93 + n1 * 0.06, 0.85, 1);
      out.r = 144;
      out.g = 95;
      out.b = 64;
      out.gloss = 0.08;
    }, { normalScale: 1.45, wrap: 0.60 });
  }

  // Sculpted Clay Beehive (10-flower milestone!)
  function bakeBeehive() {
    return bakeClaySprite(86, 96, (x, y, out) => {
      const width = (1 - Math.pow((y - 0.05) * 0.96, 2)) * (0.68 + y * 0.14);
      if (width <= 0 || Math.abs(x) >= width) return;
      const u = x / width;
      const ribWave = Math.sin(y * 19.0) * 0.055;
      let h = Math.sqrt(1 - u * u) * (0.46 + ribWave);
      const ex = x / 0.22;
      const ey = (y - 0.24) / 0.25;
      const inHole = ex * ex + ey * ey < 1 && y < 0.42;
      out.h = Math.max(0.001, h + fingerprintRidge(x, y, -0.15, -0.25, 0.4, 34, 0.008));
      if (inHole) {
        out.h *= 0.32;
        out.ao = 0.42;
        out.r = 68; out.g = 40; out.b = 20; out.gloss = 0.04;
      } else {
        out.ao = M.clamp(0.84 + ribWave * 1.8, 0.76, 1);
        const drip = y > 0.44 && Math.sin(x * 14) > 0.3;
        out.r = drip ? 248 : 234;
        out.g = drip ? 192 : 172;
        out.b = drip ? 58 : 62;
        out.gloss = drip ? 0.45 : 0.16;
      }
    });
  }

  // Sculpted Woven Clay Bird Nest (18-flower milestone!)
  function bakeBirdNest() {
    return bakeClaySprite(104, 64, (x, y, out) => {
      const dx = x / 0.86;
      const dy = (y - 0.06) / 0.66;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 1 || y < -0.35) return;
      let h = Math.sqrt(1 - d2) * 0.44;
      const bx = x / 0.62;
      const by = (y + 0.22) / 0.34;
      const bowl = bx * bx + by * by;
      let inBowl = false;
      if (bowl < 1) {
        h -= (1 - bowl) * 0.20;
        inBowl = true;
      }
      const twig1 = Math.sin(x * 20 + y * 13) * 0.024;
      const twig2 = Math.sin(x * 15 - y * 22) * 0.022;
      out.h = Math.max(0.01, h + twig1 + twig2);
      out.ao = inBowl ? 0.68 : M.clamp(0.82 + (twig1 + twig2) * 2.4, 0.74, 1);
      const tCol = twig1 > 0 ? 1 : 0;
      out.r = inBowl ? 104 : tCol ? 162 : 138;
      out.g = inBowl ? 70 : tCol ? 110 : 90;
      out.b = inBowl ? 46 : tCol ? 68 : 54;
      out.gloss = 0.09;
    });
  }

  function bakeClayEgg() {
    return bakeClaySprite(34, 40, (x, y, out) => {
      const rx = 0.66 * (1 + y * 0.14);
      const d2 = (x / rx) ** 2 + (y / 0.82) ** 2;
      if (d2 >= 1) return;
      out.h = Math.sqrt(1 - d2) * 0.52;
      out.ao = 0.96;
      const speck = Math.sin(x * 21 + y * 17) * Math.cos(x * 13 - y * 23) > 0.62;
      out.r = speck ? 156 : 210;
      out.g = speck ? 148 : 236;
      out.b = speck ? 136 : 244;
      out.gloss = 0.26;
    });
  }

  // ========================
  // ENSEMBLE CAST BAKERS
  // ========================

  function bakeBee(wingUp) {
    const c = bakeClaySprite(72, 62, (x, y, out) => {
      let h = 0;
      let ao = 1;
      let r = 248, g = 204, b = 52, gloss = 0.18;

      const wy = wingUp ? -0.42 : -0.16;
      const wx = -0.06;
      const wAng = wingUp ? -0.44 : 0.26;
      const ca = Math.cos(wAng), sa = Math.sin(wAng);
      const lx = (x - wx) * ca - (y - wy) * sa;
      const ly = (x - wx) * sa + (y - wy) * ca;
      const wd2 = (lx / 0.35) ** 2 + (ly / 0.22) ** 2;
      if (wd2 < 1) {
        const wh = Math.sqrt(1 - wd2) * 0.24;
        if (wh > h) { h = wh; r = 248; g = 242; b = 230; gloss = 0.26; ao = 0.96; }
      }

      const bx = (x + 0.08) / 0.48;
      const by = (y - 0.10) / 0.34;
      const bd2 = bx * bx + by * by;
      if (bd2 < 1) {
        const bh = Math.sqrt(1 - bd2) * 0.46 + 0.12;
        if (bh > h) {
          h = bh;
          const stripe = Math.sin((x + 0.1) * 17.0) > 0.12;
          if (stripe) { r = 46; g = 36; b = 30; gloss = 0.15; }
          else { r = 248; g = 206; b = 54; gloss = 0.18; }
          ao = 0.92;
        }
      }

      const hx = (x - 0.42) / 0.24;
      const hy = (y - 0.04) / 0.24;
      const hd2 = hx * hx + hy * hy;
      if (hd2 < 1) {
        const hh = Math.sqrt(1 - hd2) * 0.42 + 0.16;
        if (hh > h) { h = hh; r = 52; g = 42; b = 36; gloss = 0.20; ao = 0.94; }
      }

      const ex = (x - 0.50) / 0.08;
      const ey = (y + 0.01) / 0.08;
      if (ex * ex + ey * ey < 1) { h = 0.65; r = 18; g = 16; b = 18; gloss = 0.9; }

      if (h <= 0) return;
      out.h = h;
      out.ao = ao;
      out.r = r; out.g = g; out.b = b;
      out.gloss = gloss;
    });

    // Add cute clay antennae & crisp white eye catchlight!
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#332822';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(52, 22); ctx.quadraticCurveTo(58, 12, 63, 14);
    ctx.moveTo(55, 24); ctx.quadraticCurveTo(62, 16, 66, 19);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(53, 28, 1.5, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  function bakeLadybug(wingOpen) {
    const c = bakeClaySprite(64, 60, (x, y, out) => {
      let h = 0;
      let ao = 1;
      let r = 222, g = 60, b = 48, gloss = 0.34;

      if (wingOpen) {
        const wx = (x + 0.05) / 0.36;
        const wy = (y + 0.40) / 0.22;
        if (wx * wx + wy * wy < 1) {
          h = Math.sqrt(1 - wx * wx - wy * wy) * 0.2;
          r = 246; g = 236; b = 222; gloss = 0.24;
        }
      }

      const bx = (x + 0.08) / 0.48;
      const by = (y - 0.06) / 0.38;
      const bd2 = bx * bx + by * by;
      if (bd2 < 1) {
        const bh = Math.sqrt(1 - bd2) * 0.48 + 0.10;
        if (bh > h) {
          h = bh;
          const isSpot =
            Math.hypot(x + 0.24, y + 0.08) < 0.11 ||
            Math.hypot(x - 0.02, y + 0.18) < 0.10 ||
            Math.hypot(x - 0.06, y - 0.12) < 0.11 ||
            Math.hypot(x + 0.22, y - 0.18) < 0.09;
          if (isSpot) { r = 34; g = 30; b = 32; gloss = 0.26; }
          else { r = 222; g = 62; b = 50; gloss = 0.38; }
          ao = 0.96;
        }
      }

      const hx = (x - 0.42) / 0.22;
      const hy = (y - 0.04) / 0.22;
      if (hx * hx + hy * hy < 1) {
        const hh = Math.sqrt(1 - hx * hx - hy * hy) * 0.38 + 0.16;
        if (hh > h) { h = hh; r = 36; g = 32; b = 34; gloss = 0.32; }
      }

      if (h <= 0) return;
      out.h = h;
      out.ao = ao;
      out.r = r; out.g = g; out.b = b;
      out.gloss = gloss;
    });
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#242022';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 22); ctx.quadraticCurveTo(53, 14, 57, 16);
    ctx.moveTo(48, 26); ctx.quadraticCurveTo(55, 20, 59, 23);
    ctx.stroke();
    return c;
  }

  // Adorable White Clay Bunny (matching concept-hana-v2.webp!)
  function bakeBunnyStanding() {
    const c = bakeClaySprite(136, 152, (x, y, out) => {
      let h = 0;
      let ao = 1;
      let part = 'none';

      // Fluffy round tail on left
      {
        const dx = (x + 0.56) / 0.21;
        const dy = (y - 0.48) / 0.21;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1) {
          const th = Math.sqrt(1 - d2) * 0.35 + clayUndulate(x * 2, y * 2, 1) * 0.02;
          if (th > h) { h = th; part = 'tail'; }
        }
      }
      // Back ear
      {
        const ca = Math.cos(-0.65), sa = Math.sin(-0.65);
        const ex = (x + 0.25) * ca - (y + 0.50) * sa;
        const ey = (x + 0.25) * sa + (y + 0.50) * ca;
        const d2 = (ex / 0.15) ** 2 + (ey / 0.35) ** 2;
        if (d2 < 1) {
          const eh = Math.sqrt(1 - d2) * 0.29;
          if (eh > h) { h = eh; part = 'earBack'; ao = 0.90; }
        }
      }
      // Plump pear body with gentle authentic thumbprint on haunch
      {
        const bx = (x + 0.08) / 0.44;
        const by = (y - 0.35) / 0.43;
        const d2 = bx * bx + by * by;
        if (d2 < 1) {
          let bh = Math.sqrt(1 - d2) * 0.52 + 0.05;
          bh += fingerprintRidge(x, y, -0.22, 0.46, 0.5, 38, 0.013);
          if (bh > h) { h = bh; part = 'body'; ao = 0.96; }
        }
      }
      // Foot
      {
        const fx = (x - 0.18) / 0.24;
        const fy = (y - 0.71) / 0.13;
        const d2 = fx * fx + fy * fy;
        if (d2 < 1) {
          const fh = Math.sqrt(1 - d2) * 0.32 + 0.12;
          if (fh > h) { h = fh; part = 'foot'; ao = 0.92; }
        }
      }
      // Tucked paws on chest
      {
        const px = (x - 0.16) / 0.16;
        const py = (y - 0.24) / 0.18;
        const d2 = px * px + py * py;
        if (d2 < 1) {
          const ph = Math.sqrt(1 - d2) * 0.32 + 0.18;
          if (ph > h) { h = ph; part = 'paw'; ao = 0.97; }
        }
      }
      // Expressive round clay head looking joyfully up-right
      {
        const hx = (x - 0.06) / 0.36;
        const hy = (y + 0.23) / 0.31;
        const d2 = hx * hx + hy * hy;
        if (d2 < 1) {
          let hh = Math.sqrt(1 - d2) * 0.50 + 0.14;
          const cx = (x - 0.19) / 0.18;
          const cy = (y + 0.12) / 0.15;
          if (cx * cx + cy * cy < 1) hh += Math.sqrt(1 - cx * cx - cy * cy) * 0.10;
          if (hh > h) { h = hh; part = 'head'; ao = 0.98; }
        }
      }
      // Front ear with soft pink clay inner hollow
      {
        const ca = Math.cos(-1.02), sa = Math.sin(-1.02);
        const ex = (x + 0.33) * ca - (y + 0.33) * sa;
        const ey = (x + 0.33) * sa + (y + 0.33) * ca;
        const d2 = (ex / 0.15) ** 2 + (ey / 0.38) ** 2;
        if (d2 < 1) {
          const innerD2 = (ex / 0.085) ** 2 + ((ey + 0.02) / 0.26) ** 2;
          let eh = Math.sqrt(1 - d2) * 0.32 + 0.18;
          if (innerD2 < 1) {
            eh -= (1 - innerD2) * 0.05;
            if (eh > h) { h = eh; part = 'earInner'; ao = 0.92; }
          } else if (eh > h) { h = eh; part = 'earFront'; ao = 0.98; }
        }
      }
      // Pink nose tip
      {
        const nx = (x - 0.37) / 0.075;
        const ny = (y + 0.22) / 0.06;
        if (nx * nx + ny * ny < 1) { h = 0.72; part = 'nose'; }
      }
      // Glossy dark bead eye
      {
        const ex = (x - 0.14) / 0.072;
        const ey = (y + 0.30) / 0.082;
        if (ex * ex + ey * ey < 1) { h = 0.76; part = 'eye'; }
      }

      if (h <= 0) return;
      out.h = h;
      out.ao = ao;
      if (part === 'earInner') { out.r = 240; out.g = 176; out.b = 182; out.gloss = 0.10; }
      else if (part === 'nose') { out.r = 236; out.g = 156; out.b = 162; out.gloss = 0.24; }
      else if (part === 'eye') { out.r = 24; out.g = 20; out.b = 24; out.gloss = 0.88; }
      else { out.r = 248; out.g = 242; out.b = 232; out.gloss = 0.12; }
    }, { wrap: 0.56, normalScale: 1.75 });

    // Add bright glossy eye catchlight, happy smile & tiny clay whiskers!
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(76, 50, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(116, 98, 86, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    // Happy smile curve
    ctx.beginPath();
    ctx.arc(87, 63, 5, 0.25, 2.1);
    ctx.stroke();
    // Whiskers
    ctx.strokeStyle = 'rgba(130, 114, 102, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(94, 59); ctx.lineTo(106, 56);
    ctx.moveTo(94, 62); ctx.lineTo(106, 63);
    ctx.stroke();
    return c;
  }

  function bakeBunnySleeping() {
    return bakeClaySprite(136, 96, (x, y, out) => {
      let h = 0;
      let ao = 1;
      let part = 'none';

      {
        const bx = (x + 0.08) / 0.60;
        const by = (y - 0.14) / 0.44;
        const d2 = bx * bx + by * by;
        if (d2 < 1) {
          h = Math.sqrt(1 - d2) * 0.48 + fingerprintRidge(x, y, -0.18, 0.18, 0.4, 34, 0.011);
          part = 'body'; ao = 0.96;
        }
      }
      {
        const tx = (x + 0.64) / 0.19;
        const ty = (y - 0.16) / 0.19;
        if (tx * tx + ty * ty < 1) {
          const th = Math.sqrt(1 - tx * tx - ty * ty) * 0.34;
          if (th > h) { h = th; part = 'body'; }
        }
      }
      {
        const hx = (x - 0.35) / 0.31;
        const hy = (y - 0.20) / 0.28;
        const d2 = hx * hx + hy * hy;
        if (d2 < 1) {
          const hh = Math.sqrt(1 - d2) * 0.45 + 0.12;
          if (hh > h) { h = hh; part = 'head'; ao = 0.98; }
        }
      }
      {
        const ex = (x - 0.04) / 0.33;
        const ey = (y + 0.15) / 0.13;
        const d2 = ex * ex + ey * ey;
        if (d2 < 1) {
          const eh = Math.sqrt(1 - d2) * 0.28 + 0.24;
          if (eh > h) { h = eh; part = Math.abs(ey) < 0.45 ? 'earInner' : 'body'; ao = 0.94; }
        }
      }
      {
        const nx = (x - 0.62) / 0.06;
        const ny = (y - 0.23) / 0.05;
        if (nx * nx + ny * ny < 1) { h = 0.66; part = 'nose'; }
      }
      const eyeArc = Math.abs(Math.hypot(x - 0.43, y - 0.14) - 0.08) < 0.020 && y > 0.16;
      if (eyeArc && part === 'head') { h -= 0.03; part = 'closedEye'; }

      if (h <= 0) return;
      out.h = h;
      out.ao = ao;
      if (part === 'earInner') { out.r = 240; out.g = 176; out.b = 182; out.gloss = 0.10; }
      else if (part === 'nose') { out.r = 236; out.g = 156; out.b = 162; out.gloss = 0.22; }
      else if (part === 'closedEye') { out.r = 82; out.g = 72; out.b = 68; out.gloss = 0.08; }
      else { out.r = 246; out.g = 240; out.b = 230; out.gloss = 0.12; }
    }, { wrap: 0.56, normalScale: 1.75 });
  }

  function bakeMole(happy) {
    const c = bakeClaySprite(108, 108, (x, y, out) => {
      let h = 0;
      let ao = 1;
      let part = 'none';

      {
        const bx = x / 0.46;
        const by = (y - 0.24) / 0.56;
        const d2 = bx * bx + by * by;
        if (d2 < 1 && y < 0.72) {
          const fur = Math.sin(x * 52 + y * 12) * 0.008;
          h = Math.sqrt(1 - d2) * 0.48 + fur;
          part = 'body'; ao = 0.94;
        }
      }
      {
        const hx = (x + 0.08) / 0.40;
        const hy = (y + 0.20) / 0.34;
        const d2 = hx * hx + hy * hy;
        if (d2 < 1) {
          const fur = Math.sin(x * 48 - y * 16) * 0.007;
          const hh = Math.sqrt(1 - d2) * 0.48 + 0.10 + fur;
          if (hh > h) { h = hh; part = 'head'; ao = 0.97; }
        }
      }
      for (let side = -1; side <= 1; side += 2) {
        const px = (x - side * 0.42) / 0.20;
        const py = (y - 0.46) / 0.16;
        const d2 = px * px + py * py;
        if (d2 < 1) {
          const ph = Math.sqrt(1 - d2) * 0.32 + 0.20;
          if (ph > h) { h = ph; part = 'paw'; ao = 0.94; }
        }
      }
      {
        const nx = (x + 0.29) / 0.13;
        const ny = (y + 0.15) / 0.11;
        if (nx * nx + ny * ny < 1) { h = 0.72; part = 'nose'; }
      }
      if (happy) {
        const cx = (x + 0.03) / 0.13;
        const cy = (y + 0.05) / 0.09;
        if (cx * cx + cy * cy < 1 && part === 'head') part = 'blush';
      }
      if (happy) {
        const arc = Math.abs(Math.hypot(x + 0.04, y + 0.21) - 0.075) < 0.022 && y < -0.22;
        if (arc) { h = 0.76; part = 'eye'; }
      } else {
        const ex = (x + 0.04) / 0.075;
        const ey = (y + 0.26) / 0.075;
        if (ex * ex + ey * ey < 1) { h = 0.76; part = 'eye'; }
      }

      if (h <= 0) return;
      out.h = h;
      out.ao = ao;
      if (part === 'nose') { out.r = 238; out.g = 158; out.b = 160; out.gloss = 0.30; }
      else if (part === 'blush') { out.r = 204; out.g = 122; out.b = 112; out.gloss = 0.14; }
      else if (part === 'paw') { out.r = 208; out.g = 158; out.b = 136; out.gloss = 0.15; }
      else if (part === 'eye') { out.r = 24; out.g = 20; out.b = 22; out.gloss = 0.88; }
      else { out.r = 152; out.g = 104; out.b = 74; out.gloss = 0.12; }
    }, { wrap: 0.54, normalScale: 1.8 });

    if (!happy) {
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(51, 38, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  function bakeBird(flying) {
    const c = bakeClaySprite(88, 76, (x, y, out) => {
      let h = 0;
      let ao = 1;
      let part = 'none';

      {
        const tx = (x + 0.62) / 0.28;
        const ty = (y - 0.14) / 0.14;
        if (tx * tx + ty * ty < 1) { h = Math.sqrt(1 - tx * tx - ty * ty) * 0.24; part = 'wing'; }
      }
      {
        const bx = (x + 0.06) / 0.48;
        const by = (y - 0.08) / 0.38;
        const d2 = bx * bx + by * by;
        if (d2 < 1) {
          const bh = Math.sqrt(1 - d2) * 0.46 + 0.08;
          if (bh > h) { h = bh; part = y > 0.06 && x > -0.15 ? 'breast' : 'body'; ao = 0.96; }
        }
      }
      {
        const wy = flying ? -0.42 : 0.06;
        const wx = flying ? -0.05 : -0.14;
        const wrx = flying ? 0.40 : 0.34;
        const wry = flying ? 0.26 : 0.22;
        const wd2 = ((x - wx) / wrx) ** 2 + ((y - wy) / wry) ** 2;
        if (wd2 < 1) {
          const wh = Math.sqrt(1 - wd2) * 0.32 + (flying ? 0.14 : 0.24);
          if (wh > h) { h = wh; part = 'wing'; ao = 0.94; }
        }
      }
      {
        const hx = (x - 0.34) / 0.28;
        const hy = (y + 0.26) / 0.26;
        const d2 = hx * hx + hy * hy;
        if (d2 < 1) {
          const hh = Math.sqrt(1 - d2) * 0.42 + 0.16;
          if (hh > h) { h = hh; part = 'body'; ao = 0.97; }
        }
      }
      {
        const bx = (x - 0.64) / 0.18;
        const by = (y + 0.22) / (0.11 * M.clamp(1.2 - bx * 0.9, 0.15, 1.2));
        if (bx > -0.3 && bx < 1 && Math.abs(by) < 1) {
          const bh = (1 - Math.abs(by)) * 0.30 + 0.22;
          if (bh > h) { h = bh; part = 'beak'; }
        }
      }
      {
        const ex = (x - 0.42) / 0.07;
        const ey = (y + 0.30) / 0.07;
        if (ex * ex + ey * ey < 1) { h = 0.72; part = 'eye'; }
      }

      if (h <= 0) return;
      out.h = h;
      out.ao = ao;
      if (part === 'breast') { out.r = 250; out.g = 202; out.b = 158; out.gloss = 0.14; }
      else if (part === 'wing') { out.r = 88; out.g = 154; out.b = 204; out.gloss = 0.15; }
      else if (part === 'beak') { out.r = 250; out.g = 182; out.b = 60; out.gloss = 0.26; }
      else if (part === 'eye') { out.r = 22; out.g = 20; out.b = 24; out.gloss = 0.90; }
      else { out.r = 114; out.g = 180; out.b = 224; out.gloss = 0.15; }
    });
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(62, 25, 1.4, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  function bakeChick(beakOpen) {
    return bakeClaySprite(48, 48, (x, y, out) => {
      let h = 0;
      let part = 'none';

      const d2 = (x / 0.56) ** 2 + ((y - 0.06) / 0.58) ** 2;
      if (d2 < 1) {
        h = Math.sqrt(1 - d2) * 0.46 + clayUndulate(x * 1.5, y * 1.5, 3) * 0.02;
        part = 'body';
      }

      const by = beakOpen ? -0.12 : -0.05;
      const bhMax = beakOpen ? 0.22 : 0.11;
      const bd2 = (x / 0.20) ** 2 + ((y - by) / bhMax) ** 2;
      if (bd2 < 1) {
        h = Math.max(h, Math.sqrt(1 - bd2) * 0.34 + 0.26);
        part = beakOpen && Math.hypot(x / 0.12, (y - by) / 0.13) < 1 ? 'mouth' : 'beak';
      }

      for (let side = -1; side <= 1; side += 2) {
        const ex = (x - side * 0.24) / 0.08;
        const ey = (y + 0.18) / 0.08;
        if (ex * ex + ey * ey < 1) { h = 0.72; part = 'eye'; }
      }

      if (h <= 0) return;
      out.h = h;
      out.ao = 0.96;
      if (part === 'beak') { out.r = 250; out.g = 176; out.b = 58; out.gloss = 0.24; }
      else if (part === 'mouth') { out.r = 232; out.g = 96; out.b = 102; out.gloss = 0.20; }
      else if (part === 'eye') { out.r = 24; out.g = 20; out.b = 24; out.gloss = 0.88; }
      else { out.r = 254; out.g = 230; out.b = 112; out.gloss = 0.13; }
    });
  }

  function bakeClayMoon() {
    return bakeClaySprite(96, 96, (x, y, out) => {
      const d1 = Math.hypot(x, y);
      const d2 = Math.hypot(x - 0.34, y + 0.14);
      if (d1 > 0.78 || d2 < 0.60) return;
      const edge1 = M.clamp((0.78 - d1) * 3.5, 0, 1);
      const edge2 = M.clamp((d2 - 0.60) * 3.5, 0, 1);
      out.h = Math.sqrt(edge1 * edge2) * 0.44 + fingerprintRidge(x, y, -0.25, 0.12, 0.5, 34, 0.011);
      out.ao = 0.98;
      out.r = 255; out.g = 242; out.b = 178; out.gloss = 0.15;
    });
  }

  function bakeClayStar() {
    return bakeClaySprite(36, 36, (x, y, out) => {
      const a = Math.atan2(y, x);
      const r = Math.hypot(x, y);
      const starR = 0.52 + 0.28 * Math.cos(a * 5);
      if (r >= starR) return;
      out.h = Math.sqrt(1 - (r / starR) ** 2) * 0.44;
      out.ao = 0.98;
      out.r = 255; out.g = 242; out.b = 182; out.gloss = 0.24;
    });
  }

  function bakeRaindrop() {
    return bakeClaySprite(26, 36, (x, y, out) => {
      const w = 0.58 * Math.pow(M.clamp((y + 0.85) / 1.65, 0, 1), 0.72) * Math.sqrt(M.clamp(1 - Math.max(0, y - 0.2) * 1.4, 0, 1));
      if (w <= 0.01 || Math.abs(x) >= w) return;
      const u = x / w;
      out.h = Math.sqrt(1 - u * u) * 0.50;
      out.ao = 0.96;
      out.r = 166; out.g = 218; out.b = 252; out.gloss = 0.68;
    });
  }

  function bakeAll() {
    const bunnyStand = bakeBunnyStanding();
    return {
      flowers: {
        sunflower: [
          bakeSunflower({ inner: [250, 202, 46], outer: [255, 228, 102], center: [116, 76, 44] }, 101),
          bakeSunflower({ inner: [248, 174, 48], outer: [255, 214, 84], center: [104, 66, 38] }, 102),
        ],
        tulip: [
          bakeTulip({ main: [240, 140, 154], inner: [218, 104, 122], shade: [228, 124, 138], tip: [254, 192, 200] }, 201),
          bakeTulip({ main: [246, 128, 118], inner: [220, 94, 88], shade: [234, 114, 108], tip: [255, 188, 172] }, 202),
        ],
        sakura: [
          bakeFivePetal({ inner: [248, 142, 168], outer: [252, 194, 208], center: [250, 214, 102], pin: [176, 98, 104] }, 301, true),
          bakeFivePetal({ inner: [250, 160, 154], outer: [255, 208, 200], center: [252, 222, 114], pin: [184, 108, 96] }, 302, true),
        ],
        star: [
          bakeStarFlower({ inner: [156, 192, 238], outer: [202, 224, 252], center: [82, 104, 146] }, 401),
          bakeStarFlower({ inner: [140, 202, 230], outer: [192, 236, 250], center: [248, 212, 102] }, 402),
        ],
        purple: [
          bakeFivePetal({ inner: [160, 114, 204], outer: [200, 164, 234], center: [250, 218, 110], pin: [106, 70, 144] }, 501, false),
          bakeFivePetal({ inner: [184, 124, 206], outer: [222, 178, 240], center: [252, 228, 136], pin: [124, 74, 148] }, 502, false),
        ],
        hydrangea: [
          bakeHydrangea({ c1: [174, 194, 242], c2: [154, 210, 240], c3: [198, 170, 238], center: [250, 242, 192] }, 601),
          bakeHydrangea({ c1: [192, 170, 238], c2: [164, 194, 242], c3: [222, 184, 238], center: [252, 238, 182] }, 602),
        ],
        nightWhite: [
          bakeNightWhite(701),
          bakeNightWhite(702),
        ],
      },
      leaves: [bakeClayLeaf(801), bakeClayLeaf(802)],
      cloudsSmall: [bakeClayCloud(901, false), bakeClayCloud(902, false), bakeClayCloud(903, false)],
      cloudsBig: [bakeClayCloud(911, true), bakeClayCloud(912, true)],
      soilClods: [bakeSoilClod(1001, false), bakeSoilClod(1002, false), bakeSoilClod(1003, false)],
      thumbPads: [bakeSoilClod(1011, true), bakeSoilClod(1012, true)],
      earthTex: bakeEarthTexture(),
      beehive: bakeBeehive(),
      birdNest: bakeBirdNest(),
      egg: bakeClayEgg(),
      bees: [bakeBee(true), bakeBee(false)],
      ladybug: [bakeLadybug(false), bakeLadybug(true)],
      bunnyStanding: [bunnyStand, bunnyStand],
      bunnySleeping: bakeBunnySleeping(),
      moleNormal: bakeMole(false),
      moleHappy: bakeMole(true),
      birdPerched: bakeBird(false),
      birdFlying: bakeBird(true),
      chickClosed: bakeChick(false),
      chickOpen: bakeChick(true),
      moon: bakeClayMoon(),
      star: bakeClayStar(),
      raindrop: bakeRaindrop(),
    };
  }

  Hana.ClayBakery = {
    bakeAll,
  };
})();
