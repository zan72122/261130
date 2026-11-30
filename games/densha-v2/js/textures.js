import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function createTextures() {
  const textures = {};

  // 1. Rich flocked miniature diorama grass turf texture
  {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#53772e';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 480; i++) {
      const x = hash2(i, 1.3) * 512;
      const y = hash2(i, 4.7) * 512;
      const r = 10 + hash2(i, 9.1) * 42;
      const pick = hash2(i, 2.8);
      if (pick < 0.36) ctx.fillStyle = 'rgba(118, 152, 52, 0.30)';
      else if (pick < 0.72) ctx.fillStyle = 'rgba(48, 78, 24, 0.32)';
      else if (pick < 0.90) ctx.fillStyle = 'rgba(142, 166, 62, 0.24)';
      else ctx.fillStyle = 'rgba(104, 86, 52, 0.18)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 18000; i++) {
      const x = hash2(i, 11.2) * 512;
      const y = hash2(i, 17.8) * 512;
      const v = hash2(i, 23.4);
      ctx.fillStyle =
        v < 0.33
          ? 'rgba(168, 194, 78, 0.48)'
          : v < 0.66
            ? 'rgba(34, 58, 18, 0.48)'
            : 'rgba(122, 148, 52, 0.44)';
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.5, 3.0);
    textures.grass = tex;
  }

  // 2. Warm sunlit pale-oak craft workbench grain (matching concept-densha-v2.webp!)
  {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#dfc29e');
    grad.addColorStop(0.5, '#d2b086');
    grad.addColorStop(1, '#be986c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 2) {
      const n = hash2(y, 5.1);
      ctx.fillStyle =
        n > 0.5
          ? `rgba(110, 76, 42, ${0.04 + (n - 0.5) * 0.11})`
          : `rgba(255, 240, 215, ${0.04 + n * 0.08})`;
      ctx.fillRect(0, y, 512, 1.5);
    }
    for (let p = 1; p < 4; p++) {
      ctx.fillStyle = 'rgba(92, 62, 34, 0.22)';
      ctx.fillRect(0, p * 128, 512, 2);
      ctx.fillStyle = 'rgba(255, 244, 224, 0.18)';
      ctx.fillRect(0, p * 128 + 2, 512, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    textures.workbench = tex;
  }

  // 3. Crushed stone gravel railway ballast
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#807a72';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const x = hash2(i, 3.1) * 256;
      const y = hash2(i, 7.9) * 256;
      const v = hash2(i, 13.7);
      const shade = Math.floor(82 + v * 98);
      ctx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade - 8})`;
      const s = 1.5 + v * 2.4;
      ctx.fillRect(x, y, s, s);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 24);
    textures.ballast = tex;
  }

  // 4. Stone masonry texture (bridges & walls)
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b8378';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 24;
      for (let col = -1; col < 6; col++) {
        const x = col * 48 + offset;
        const y = r * rh;
        const v = hash2(col + r * 7, 19.3);
        const base = 140 + Math.floor(v * 44);
        ctx.fillStyle = `rgb(${base + 6}, ${base}, ${base - 9})`;
        ctx.fillRect(x + 2, y + 2, 44, rh - 4);
        ctx.fillStyle = 'rgba(255,248,236,0.22)';
        ctx.fillRect(x + 2, y + 2, 44, 3);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    textures.stone = tex;
  }

  // 5. Roof tile shingle texture
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 16; r++) {
      const y = r * 16;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y + 13, 256, 3);
      for (let col = 0; col < 16; col++) {
        const x = col * 16 + (r % 2) * 8;
        const v = hash2(col, r);
        ctx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)';
        ctx.fillRect(x, y, 15, 13);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    textures.roof = tex;
  }

  // 6. Soft radial glow sprite (streetlamps, headlights, fireflies, lanterns)
  {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255, 252, 232, 1.0)');
    g.addColorStop(0.25, 'rgba(255, 224, 148, 0.65)');
    g.addColorStop(0.6, 'rgba(255, 180, 82, 0.18)');
    g.addColorStop(1, 'rgba(255, 160, 60, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.glow = tex;
  }

  // 7. Wispy fluffy steam cloud sprite (for soft curling locomotive & chimney steam!)
  {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    const puffs = [
      [64, 64, 42, 0.52],
      [48, 56, 30, 0.42],
      [80, 58, 28, 0.42],
      [58, 76, 30, 0.38],
      [74, 72, 26, 0.35],
    ];
    for (const [px, py, pr, a] of puffs) {
      const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
      g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
      g.addColorStop(0.55, `rgba(244, 246, 250, ${a * 0.55})`);
      g.addColorStop(1, 'rgba(240, 244, 250, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.steam = tex;
  }

  // 8. Soft fading volumetric headlight beam gradient texture (zero hard edge!)
  {
    const c = makeCanvas(64, 256);
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, 'rgba(255, 244, 196, 0.92)');
    g.addColorStop(0.35, 'rgba(255, 226, 148, 0.45)');
    g.addColorStop(0.75, 'rgba(255, 208, 118, 0.12)');
    g.addColorStop(1.0, 'rgba(255, 200, 100, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.beam = tex;
  }

  // 9. Flocked tree foliage stippled texture (tactile model-railway flocking!)
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c8d6a8';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const x = hash2(i, 2.7) * 256;
      const y = hash2(i, 8.9) * 256;
      const v = hash2(i, 15.1);
      const r = 1.5 + v * 3.0;
      ctx.fillStyle =
        v < 0.35
          ? 'rgba(55, 82, 26, 0.42)'
          : v < 0.7
            ? 'rgba(225, 240, 155, 0.36)'
            : 'rgba(130, 165, 65, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    textures.foliage = tex;
  }

  // 10. Sparkling diorama resin river/pond water ripples texture
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d7db8';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      const x = hash2(i, 4.1) * 256;
      const y = hash2(i, 9.7) * 256;
      const w = 12 + hash2(i, 14.3) * 34;
      const bright = hash2(i, 21.1) > 0.45;
      ctx.fillStyle = bright ? 'rgba(186, 232, 255, 0.28)' : 'rgba(20, 62, 108, 0.26)';
      ctx.beginPath();
      ctx.ellipse(x, y, w, 2.8, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    textures.water = tex;
  }

  // 11. Striped awning texture (bakery/shop - zero text!)
  {
    const c = makeCanvas(256, 128);
    const ctx = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e3483b' : '#fff6e4';
      ctx.fillRect(i * 32, 0, 32, 128);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 114, 256, 14);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    textures.awning = tex;
  }

  // 12. Asphalt crossing road with painted white stripes (zero text)
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5a5f66';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2000; i++) {
      const x = hash2(i, 6.2) * 256;
      const y = hash2(i, 8.4) * 256;
      const s = 70 + Math.floor(hash2(i, 2.2) * 45);
      ctx.fillStyle = `rgb(${s},${s + 2},${s + 5})`;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = '#ece9df';
    ctx.fillRect(14, 0, 8, 256);
    ctx.fillRect(234, 0, 8, 256);
    ctx.fillStyle = '#f2c952';
    for (let y = 12; y < 256; y += 44) {
      ctx.fillRect(124, y, 8, 22);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    textures.road = tex;
  }

  // 13. Red-and-white crossing boom bar stripe texture
  {
    const c = makeCanvas(256, 32);
    const ctx = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e3322b' : '#ffffff';
      ctx.fillRect(i * 32, 0, 32, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    textures.crossingBar = tex;
  }

  return textures;
}
