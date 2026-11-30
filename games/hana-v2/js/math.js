(function () {
  const Hana = (window.Hana = window.Hana || {});

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const x = clamp(t, 0, 1);
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function easeOutCubic(t) {
    const x = clamp(t, 0, 1);
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInOutSine(t) {
    const x = clamp(t, 0, 1);
    return -(Math.cos(Math.PI * x) - 1) / 2;
  }

  // Deterministic PRNG (Mulberry32)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Fast 2D hash noise for procedural clay micro-texture & organic wobble
  function hash2(ix, iy) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise2D(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  }

  function fbm2D(x, y, octaves) {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < (octaves || 3); i++) {
      val += valueNoise2D(x * freq, y * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return val / norm;
  }

  // Color helpers [r, g, b] in 0..255
  function lerpRGB(c1, c2, t) {
    const k = clamp(t, 0, 1);
    return [
      Math.round(c1[0] + (c2[0] - c1[0]) * k),
      Math.round(c1[1] + (c2[1] - c1[1]) * k),
      Math.round(c1[2] + (c2[2] - c1[2]) * k),
    ];
  }

  function rgbStr(c, alpha) {
    if (alpha === undefined) {
      return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    }
    return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha.toFixed(3)})`;
  }

  function mixHex(c1, c2, t) {
    return rgbStr(lerpRGB(c1, c2, t));
  }

  // Stop-motion clay clock: quantized 10fps step + subtle continuous organic sway
  function clayStep(time, fps) {
    const rate = fps || 10;
    return Math.floor(time * rate) / rate;
  }

  // Stepped clay boil index (0, 1, 2) changing at ~8fps
  function clayBoilFrame(time, seedOffset, fps) {
    const rate = fps || 8;
    const step = Math.floor(time * rate + (seedOffset || 0) * 13.7);
    return ((step % 3) + 3) % 3;
  }

  // Spring stepper toward target
  function stepSpring(state, target, stiffness, damping, dt) {
    const force = (target - state.value) * stiffness;
    state.vel = (state.vel + force * dt) * Math.exp(-damping * dt);
    state.value += state.vel * dt;
    return state.value;
  }

  Hana.Math = {
    clamp,
    lerp,
    smoothstep,
    easeOutBack,
    easeOutCubic,
    easeInOutSine,
    mulberry32,
    hash2,
    valueNoise2D,
    fbm2D,
    lerpRGB,
    rgbStr,
    mixHex,
    clayStep,
    clayBoilFrame,
    stepSpring,
  };
})();
