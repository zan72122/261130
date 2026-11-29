/* わたあめ工場 — characters: animal customers, resident lamb, birds, butterflies, faces */
(function () {
  'use strict';
  const N = window.N11;
  const TAU = N.TAU;
  const Ch = (N.Chars = {});

  // fav: list of sugar indices / 'mix' (3+ colors) / 'rainbow'; want: size tier 0..4
  Ch.SPECIES = {
    bunny: { body: '#fbeff3', belly: '#ffffff', inner: '#f7bfd3', ear: 'bunny', fav: [1], want: 2, pitch: 1.25, s: 0.95, muzzle: 'bunny', tail: 'puff' },
    bear: { body: '#cda383', belly: '#f2dfc8', inner: '#e9c3a4', ear: 'round', fav: [4], want: 3, pitch: 0.7, s: 1.06, muzzle: 'bear' },
    cat: { body: '#dcd4ea', belly: '#f8f5fc', inner: '#f5c4d6', ear: 'cat', fav: [3], dislike: [4], want: 2, pitch: 1.12, s: 0.94, muzzle: 'cat', tail: 'cat' },
    penguin: { body: '#7f90b8', belly: '#fbfbff', ear: 'none', fav: [2], want: 2, pitch: 1.0, s: 0.94, muzzle: 'beak', feet: '#f6b26b', face: 'penguin' },
    frog: { body: '#a9dca1', belly: '#ecf9de', ear: 'frog', fav: [5], want: 1, pitch: 0.95, s: 0.9, muzzle: 'frog' },
    chick: { body: '#fde68a', belly: '#fff5c9', ear: 'tuft', fav: [4], want: 1, pitch: 1.55, s: 0.72, muzzle: 'beak', feet: '#f6b26b', fearBig: true, wings: true },
    elephant: { body: '#bfc8e0', belly: '#e2e7f4', inner: '#f3c9d9', ear: 'elephant', fav: [], want: 4, pitch: 0.58, s: 1.22, muzzle: 'trunk', loveBig: true },
    pig: { body: '#f9c8d1', belly: '#fde4ea', inner: '#f1a8b9', ear: 'pig', fav: [1], want: 3, pitch: 0.86, s: 1.0, muzzle: 'snout', tail: 'curl' },
    fox: { body: '#f7b68a', belly: '#fff6ee', inner: '#fde2d0', ear: 'fox', fav: [1, 4], mixWant: true, want: 2, pitch: 1.05, s: 0.95, muzzle: 'fox', tail: 'fox' },
    panda: { body: '#fbfbfb', belly: '#ffffff', ear: 'panda', fav: 'mix', want: 3, pitch: 0.8, s: 1.04, muzzle: 'panda', limbs: '#53535f' },
    squirrel: { body: '#dcae88', belly: '#f8e6d4', inner: '#f3cbb2', ear: 'squirrel', fav: 'rainbow', want: 2, pitch: 1.3, s: 0.84, muzzle: 'bunny', tail: 'squirrel' },
    mouse: { body: '#dcd6e0', belly: '#f6f2f7', inner: '#f6c3d2', ear: 'mouse', fav: [0], want: 0, pitch: 1.7, s: 0.68, fearBig: true, muzzle: 'mouse', tail: 'mouse' },
  };

  // emotion → pose template (function of local time tau)
  Ch.emoPose = function (emo, tau, p) {
    p.eyes = 'normal'; p.mouth = 'smile'; p.blush = 0.5; p.brows = null; p.bounce = 0; p.armL = 0.25; p.armR = 0.25;
    p.sx = 1; p.sy = 1; p.lean = 0; p.earDroop = 0; p.shake = 0; p.tilt = 0; p.cheek = 0;
    const w = Math.sin(tau * 3);
    switch (emo) {
      case 'idle':
        p.bounce = Math.sin(tau * 2.2) * 1.5; p.sy = 1 + Math.sin(tau * 2.2) * 0.012; p.sx = 2 - p.sy;
        break;
      case 'walk':
        p.bounce = -Math.abs(Math.sin(tau * 7)) * 7; p.armL = 0.3 + Math.sin(tau * 7) * 0.5; p.armR = 0.3 - Math.sin(tau * 7) * 0.5;
        p.lean = Math.sin(tau * 7) * 0.04;
        break;
      case 'hop':
        p.bounce = -Math.abs(Math.sin(tau * 6)) * 22; p.armL = 2.2; p.armR = 2.2; p.eyes = 'happy'; p.mouth = 'open'; p.blush = 1;
        break;
      case 'excited':
        p.bounce = -Math.abs(Math.sin(tau * 8)) * 8; p.eyes = 'sparkle'; p.mouth = 'open'; p.armL = 1.6 + Math.sin(tau * 12) * 0.4; p.armR = 1.6 - Math.sin(tau * 12) * 0.4; p.blush = 0.9;
        break;
      case 'ecstatic': {
        const j = Math.abs(Math.sin(tau * 6.5));
        p.bounce = -j * 42; p.sy = 1 + (1 - j) * 0.08 - 0.04; p.sx = 2 - p.sy;
        p.eyes = 'happy'; p.mouth = 'open'; p.blush = 1; p.armL = 2.6 + Math.sin(tau * 13) * 0.35; p.armR = 2.6 - Math.sin(tau * 13) * 0.35;
        p.spin = tau > 0.9 && tau < 1.6 ? (tau - 0.9) / 0.7 : 0;
        break;
      }
      case 'happy':
        p.bounce = -Math.abs(Math.sin(tau * 5)) * 14; p.eyes = 'happy'; p.mouth = 'open'; p.blush = 0.9; p.armL = 2.0 + w * 0.3; p.armR = 1.2 - w * 0.3;
        break;
      case 'love':
        p.eyes = 'heart'; p.mouth = 'smile'; p.blush = 1; p.lean = Math.sin(tau * 2.4) * 0.12; p.armL = -0.9; p.armR = -0.9; p.bounce = Math.sin(tau * 4.8) * 2;
        break;
      case 'content':
        p.eyes = tau % 2 < 1 ? 'happy' : 'normal'; p.mouth = 'smile'; p.blush = 0.7; p.tilt = Math.sin(tau * 2) * 0.1; p.bounce = -Math.abs(Math.sin(tau * 3)) * 4; p.armL = 0.6; p.armR = 1.3;
        break;
      case 'surprised': {
        const k = Math.min(1, tau * 5);
        p.eyes = 'wide'; p.mouth = 'o'; p.blush = 0.4; p.lean = -0.16 * k; p.armL = 2.2 * k; p.armR = 2.2 * k; p.bounce = -Math.sin(Math.min(1, tau * 3) * Math.PI) * 18; p.brows = 'up';
        break;
      }
      case 'scared':
        p.eyes = tau % 0.9 < 0.6 ? 'wide' : 'squint'; p.mouth = 'wavy'; p.blush = 0.2; p.shake = 2.5; p.armL = -1.9; p.armR = -1.9; p.sy = 0.94; p.sx = 1.04; p.brows = 'worried'; p.sweat = true;
        break;
      case 'laugh':
        p.eyes = 'squint'; p.mouth = 'open'; p.blush = 1; p.shake = 0; p.bounce = -Math.abs(Math.sin(tau * 10)) * 6; p.lean = Math.sin(tau * 5) * 0.08; p.armL = 0.9; p.armR = -0.7;
        break;
      case 'sad':
        p.eyes = 'sad'; p.mouth = 'frown'; p.blush = 0.25; p.brows = 'sad'; p.earDroop = 1; p.sy = 0.95; p.sx = 1.03; p.tilt = 0.12; p.armL = 0.05; p.armR = 0.05; p.bounce = Math.sin(tau * 1.5) * 1.5; p.tear = true;
        break;
      case 'grumpy':
        p.eyes = 'angry'; p.mouth = 'pout'; p.cheek = 1; p.blush = 0.9; p.brows = 'angry'; p.armL = -1.25; p.armR = -1.25; p.stomp = Math.max(0, Math.sin(tau * 7)) ; p.bounce = -p.stomp * 4; p.steam = true;
        p.turn = tau > 0.6 && tau < 2.2;
        break;
      case 'puzzled':
        p.eyes = 'normal'; p.mouth = 'flat'; p.tilt = 0.28 * Math.min(1, tau * 3); p.brows = 'puzzle'; p.armL = 0.2; p.armR = 1.4; p.blush = 0.3;
        break;
      case 'amazed':
        p.eyes = 'sparkle'; p.mouth = 'o'; p.blush = 1; p.armL = 1.4 + Math.min(1, tau) * 0.8; p.armR = p.armL; p.bounce = -Math.abs(Math.sin(tau * 3)) * 8;
        break;
      case 'wave':
        p.eyes = 'happy'; p.mouth = 'smile'; p.armR = 2.7 + Math.sin(tau * 10) * 0.35; p.armL = 0.3; p.blush = 0.8;
        break;
      case 'want':
        p.eyes = 'sparkle'; p.mouth = 'open'; p.armL = 1.5; p.armR = 1.5; p.bounce = -Math.abs(Math.sin(tau * 6)) * 6; p.blush = 0.8;
        break;
      case 'bored':
        p.eyes = 'half'; p.mouth = 'flat'; p.armL = 0.1; p.armR = 0.1; p.sy = 0.9; p.sx = 1.06; p.tilt = Math.sin(tau * 0.8) * 0.1; p.blush = 0.3;
        break;
      case 'yawn':
        p.eyes = 'closed'; p.mouth = 'yawn'; p.armL = 2.5; p.armR = 2.5; p.sy = 1.04; p.sx = 0.97; p.blush = 0.4;
        break;
      case 'nom':
        p.eyes = 'happy'; p.mouth = Math.sin(tau * 14) > 0 ? 'open' : 'nom'; p.armR = 1.1; p.armL = 1.0; p.blush = 0.8; p.bounce = Math.sin(tau * 14) * 1.5;
        break;
      case 'nomsad':
        p.eyes = 'sad'; p.mouth = Math.sin(tau * 10) > 0 ? 'o' : 'frown'; p.armR = 1.0; p.armL = 0.9; p.brows = 'sad'; p.earDroop = 0.7; p.blush = 0.3;
        break;
      case 'dizzy':
        p.eyes = 'spiral'; p.mouth = 'wavy'; p.lean = Math.sin(tau * 4) * 0.18; p.armL = 1.2; p.armR = 1.2; p.blush = 0.4;
        break;
      case 'sleep':
        p.eyes = 'closed'; p.mouth = 'smile'; p.sy = 0.97 + Math.sin(tau * 1.4) * 0.02; p.sx = 2 - p.sy; p.tilt = 0.15; p.blush = 0.5; p.armL = 0; p.armR = 0;
        break;
      case 'cheer':
        p.eyes = 'happy'; p.mouth = 'open'; p.armL = 2.8 + Math.sin(tau * 14) * 0.3; p.armR = 2.8 - Math.sin(tau * 14) * 0.3; p.bounce = -Math.abs(Math.sin(tau * 7)) * 12; p.blush = 1;
        break;
      case 'worried':
        p.eyes = 'normal'; p.mouth = 'wavy'; p.brows = 'worried'; p.armL = -1.0; p.armR = -1.0; p.sweat = true; p.blush = 0.3; p.tilt = Math.sin(tau * 3) * 0.06;
        break;
      case 'angry':
        p.eyes = 'angry'; p.mouth = 'frown'; p.cheek = 0.8; p.blush = 1; p.brows = 'angry'; p.armR = 2.2 + Math.sin(tau * 16) * 0.4; p.armL = -1.0; p.stomp = Math.max(0, Math.sin(tau * 8)); p.bounce = -p.stomp * 5; p.steam = true;
        break;
      case 'sneeze':
        if (tau < 0.6) { p.eyes = 'squint'; p.mouth = 'o'; p.lean = -0.1 * tau; p.sy = 1.05; } else { p.eyes = 'closed'; p.mouth = 'open'; p.lean = 0.18; p.sy = 0.92; p.sx = 1.06; }
        break;
      case 'shy':
        p.eyes = 'happy'; p.mouth = 'smile'; p.blush = 1.3; p.armL = -1.6; p.armR = -1.6; p.tilt = 0.18; p.lean = Math.sin(tau * 2) * 0.05;
        break;
      default:
        break;
    }
    return p;
  };

  // ---------------- face ----------------
  function eye(g, x, y, s, type, side, look, blink, t) {
    g.lineCap = 'round';
    const dark = '#3b2a3a';
    if (blink && (type === 'normal' || type === 'sparkle' || type === 'sad' || type === 'wide')) type = 'blink';
    switch (type) {
      case 'happy':
        g.strokeStyle = dark; g.lineWidth = 2.6 * s;
        g.beginPath(); g.arc(x, y + 2.5 * s, 5 * s, Math.PI + 0.35, TAU - 0.35); g.stroke();
        break;
      case 'closed': case 'blink':
        g.strokeStyle = dark; g.lineWidth = 2.4 * s;
        g.beginPath(); g.arc(x, y - 2 * s, 5 * s, 0.4, Math.PI - 0.4); g.stroke();
        break;
      case 'half':
        g.fillStyle = dark; g.beginPath(); g.ellipse(x, y + 1.5 * s, 4.6 * s, 3 * s, 0, 0, Math.PI); g.fill();
        g.strokeStyle = dark; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(x - 5 * s, y + 1 * s); g.lineTo(x + 5 * s, y + 1 * s); g.stroke();
        break;
      case 'squint':
        g.strokeStyle = dark; g.lineWidth = 2.6 * s;
        g.beginPath(); g.moveTo(x - 5 * s * side, y - 4 * s); g.lineTo(x + 3 * s * side, y); g.lineTo(x - 5 * s * side, y + 4 * s); g.stroke();
        break;
      case 'wide':
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 7 * s, 7.6 * s, 0, 0, TAU); g.fill();
        g.strokeStyle = dark; g.lineWidth = 1.6 * s; g.stroke();
        g.fillStyle = dark; g.beginPath(); g.arc(x + look[0] * s, y + look[1] * s, 3 * s, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x + look[0] * s - 1 * s, y + look[1] * s - 1.2 * s, 1.1 * s, 0, TAU); g.fill();
        break;
      case 'spiral':
        g.strokeStyle = dark; g.lineWidth = 1.8 * s; g.beginPath();
        for (let k = 0; k < 30; k++) { const a = k * 0.5 + t * 8 * side; const r = k * 0.22 * s; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        g.stroke();
        break;
      case 'heart':
        g.drawImage(N.heartSpr, x - 8 * s, y - 8 * s, 16 * s, 16 * s);
        break;
      case 'angry':
        g.fillStyle = dark; g.beginPath(); g.ellipse(x, y + 1 * s, 4.4 * s, 4.6 * s, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(0,0,0,0)';
        break;
      default: {
        // normal / sparkle / sad
        const rx = (type === 'sparkle' ? 5.4 : 4.6) * s, ry = (type === 'sparkle' ? 6.4 : 5.6) * s;
        const ex = x + look[0] * s * 0.6, ey = y + look[1] * s * 0.6;
        g.fillStyle = dark; g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, TAU); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(ex - rx * 0.32, ey - ry * 0.36, rx * 0.4, 0, TAU); g.fill();
        g.beginPath(); g.arc(ex + rx * 0.3, ey + ry * 0.35, rx * 0.17, 0, TAU); g.fill();
        if (type === 'sparkle') {
          g.drawImage(N.sparkSpr, ex - rx * 0.9, ey - ry * 1.0, rx * 1.4, rx * 1.4);
        }
        if (type === 'sad') {
          g.fillStyle = 'rgba(160,200,250,0.7)';
          g.beginPath(); g.ellipse(ex, ey + ry * 0.75, rx * 0.85, ry * 0.3, 0, 0, TAU); g.fill();
        }
      }
    }
  }

  Ch.face = function (g, cx, cy, s, p, t, opt) {
    opt = opt || {};
    const ex = (opt.eyeSep || 16) * s, ey = cy + (opt.eyeY || 0) * s;
    const look = p.look || [0, 0];
    // blush
    if (p.blush > 0) {
      g.fillStyle = 'rgba(247,140,170,' + (0.32 * Math.min(1.3, p.blush)) + ')';
      g.beginPath(); g.ellipse(cx - ex - 6 * s, ey + 10 * s, 7.5 * s, 4.6 * s, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(cx + ex + 6 * s, ey + 10 * s, 7.5 * s, 4.6 * s, 0, 0, TAU); g.fill();
    }
    if (p.cheek > 0) {
      g.fillStyle = 'rgba(255,170,190,' + 0.45 * p.cheek + ')';
      g.beginPath(); g.arc(cx - ex - 4 * s, ey + 12 * s, 9 * s * p.cheek, 0, TAU); g.fill();
      g.beginPath(); g.arc(cx + ex + 4 * s, ey + 12 * s, 9 * s * p.cheek, 0, TAU); g.fill();
    }
    eye(g, cx - ex, ey, s, p.eyes, -1, look, p.blink, t);
    eye(g, cx + ex, ey, s, p.eyes, 1, look, p.blink, t);
    // brows
    if (p.brows) {
      g.strokeStyle = '#5a4050'; g.lineWidth = 2.2 * s; g.lineCap = 'round';
      const by = ey - 10 * s;
      const br = (x, side) => {
        g.beginPath();
        if (p.brows === 'angry') { g.moveTo(x + 6 * s * side, by - 3 * s); g.lineTo(x - 5 * s * side, by + 2 * s); }
        else if (p.brows === 'sad' || p.brows === 'worried') { g.moveTo(x + 6 * s * side, by + 2 * s); g.lineTo(x - 5 * s * side, by - 3 * s); }
        else if (p.brows === 'up') { g.arc(x, by + 2 * s, 6 * s, Math.PI + 0.5, TAU - 0.5); }
        else if (p.brows === 'puzzle') { if (side > 0) { g.arc(x, by + 1 * s, 6 * s, Math.PI + 0.5, TAU - 0.5); } else { g.moveTo(x - 5 * s, by + 1 * s); g.lineTo(x + 5 * s, by + 1 * s); } }
        g.stroke();
      };
      br(cx - ex, -1); br(cx + ex, 1);
    }
    // mouth
    const mx = cx + (opt.mouthX || 0) * s, my = ey + (opt.mouthY || 15) * s;
    g.strokeStyle = '#5a3a48'; g.lineWidth = 2.2 * s; g.lineCap = 'round';
    switch (p.mouth) {
      case 'open': case 'yawn': {
        const h = p.mouth === 'yawn' ? 9 : 6;
        g.fillStyle = '#c4587a';
        g.beginPath();
        if (p.mouth === 'yawn') g.ellipse(mx, my + 2 * s, 5 * s, h * s, 0, 0, TAU);
        else { g.moveTo(mx - 7 * s, my - 1 * s); g.quadraticCurveTo(mx, my - 3 * s, mx + 7 * s, my - 1 * s); g.quadraticCurveTo(mx + 6 * s, my + h * 1.5 * s, mx, my + h * 1.5 * s); g.quadraticCurveTo(mx - 6 * s, my + h * 1.5 * s, mx - 7 * s, my - 1 * s); }
        g.fill();
        g.fillStyle = '#f59ab3';
        g.beginPath(); g.ellipse(mx, my + h * 1.05 * s, 4 * s, 2.6 * s, 0, 0, TAU); g.fill();
        break;
      }
      case 'o':
        g.fillStyle = '#c4587a'; g.beginPath(); g.ellipse(mx, my + 2 * s, 3.6 * s, 4.6 * s, 0, 0, TAU); g.fill();
        break;
      case 'frown':
        g.beginPath(); g.arc(mx, my + 7 * s, 6 * s, Math.PI + 0.6, TAU - 0.6); g.stroke();
        break;
      case 'pout':
        g.beginPath(); g.moveTo(mx - 5 * s, my + 2 * s); g.quadraticCurveTo(mx, my - 2 * s, mx + 5 * s, my + 2 * s); g.stroke();
        break;
      case 'wavy':
        g.beginPath(); g.moveTo(mx - 7 * s, my + 1 * s);
        for (let k = 1; k <= 4; k++) g.lineTo(mx - 7 * s + k * 3.5 * s, my + (k % 2 ? -1.5 : 1.5) * s);
        g.stroke();
        break;
      case 'flat':
        g.beginPath(); g.moveTo(mx - 5 * s, my + 1 * s); g.lineTo(mx + 5 * s, my + 1 * s); g.stroke();
        break;
      case 'nom':
        g.beginPath(); g.moveTo(mx - 5 * s, my); g.quadraticCurveTo(mx, my + 4 * s, mx + 5 * s, my); g.stroke();
        g.fillStyle = 'rgba(255,190,210,0.9)'; g.beginPath(); g.arc(mx + 7 * s, my - 2 * s, 2.5 * s, 0, TAU); g.fill();
        break;
      default:
        if (opt.wMouth) {
          g.beginPath(); g.arc(mx - 3.2 * s, my, 3.2 * s, 0.1, Math.PI - 0.1); g.arc(mx + 3.2 * s, my, 3.2 * s, 0.1, Math.PI - 0.1); g.stroke();
        } else {
          g.beginPath(); g.arc(mx, my - 2 * s, 6 * s, 0.5, Math.PI - 0.5); g.stroke();
        }
    }
    if (p.tear) {
      const ty = ey + 6 * s + ((t * 30) % 14) * s;
      g.fillStyle = 'rgba(140,190,250,0.85)';
      g.beginPath(); g.moveTo(cx + ex + 3 * s, ty - 4 * s); g.quadraticCurveTo(cx + ex + 7 * s, ty + 2 * s, cx + ex + 3 * s, ty + 3 * s); g.quadraticCurveTo(cx + ex - 1 * s, ty + 2 * s, cx + ex + 3 * s, ty - 4 * s); g.fill();
    }
  };

  // ---------------- shared primitives ----------------
  function shadedEllipse(g, x, y, rx, ry, col, rot) {
    const c = N.hex(col);
    const gr = g.createRadialGradient(x - rx * 0.35, y - ry * 0.45, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.05);
    gr.addColorStop(0, N.rgba(N.mixc(c, [255, 255, 255], 0.55)));
    gr.addColorStop(0.55, N.rgba(c));
    gr.addColorStop(1, N.rgba(N.mixc(c, [120, 90, 120], 0.28)));
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    g.fill();
  }
  Ch.shadedEllipse = shadedEllipse;

  function limb(g, x, y, ang, len, w, col, side, paw) {
    // ang: 0 = down; + raises outward
    const ex = x + Math.sin(ang) * len * side, ey = y + Math.cos(ang) * len;
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(ex, ey);
    g.stroke();
    if (paw !== false) shadedEllipse(g, ex, ey, w * 0.58, w * 0.55, col);
    return [ex, ey];
  }

  // ---------------- animal ----------------
  Ch.drawAnimal = function (g, c, t) {
    const sp = c.sp;
    const p = c.pose;
    const s = c.s;
    g.save();
    // ground shadow
    g.fillStyle = 'rgba(120,80,90,0.2)';
    g.beginPath();
    g.ellipse(c.x, c.y + 2, 36 * s * (1 + Math.min(0, p.bounce || 0) / 120), 8 * s, 0, 0, TAU);
    g.fill();
    let fx = c.face * (p.turn ? -1 : 1);
    if (p.spin) fx *= Math.cos(p.spin * TAU);
    const shakeX = p.shake ? Math.sin(t * 60) * p.shake : 0;
    g.translate(c.x + shakeX, c.y + (p.bounce || 0) * s);
    g.rotate(p.lean || 0);
    g.scale(s * (p.sx || 1) * (Math.abs(fx) < 0.15 ? 0.15 * Math.sign(fx || 1) : fx), s * (p.sy || 1));
    const body = sp.body, belly = sp.belly, limbs = sp.limbs || body;
    // tail
    if (sp.tail === 'puff') N.puff(g, 'cream', 0, -30, -26, 10);
    if (sp.tail === 'cat') { g.strokeStyle = body; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(-26, -24); g.quadraticCurveTo(-58, -30 + Math.sin(t * 3) * 6, -50, -64 + Math.sin(t * 3) * 8); g.stroke(); }
    if (sp.tail === 'curl') { g.strokeStyle = '#f1a8b9'; g.lineWidth = 4; g.beginPath(); g.arc(-34, -30, 6, 0, TAU * 0.8); g.stroke(); }
    if (sp.tail === 'mouse') { g.strokeStyle = '#e6b8c6'; g.lineWidth = 3; g.beginPath(); g.moveTo(-24, -16); g.bezierCurveTo(-50, -10, -50, -40, -66, -36 + Math.sin(t * 4) * 4); g.stroke(); }
    if (sp.tail === 'fox' || sp.tail === 'squirrel') {
      g.save();
      g.translate(-24, -26);
      g.rotate(-0.5 + Math.sin(t * 2.5) * 0.12);
      const big = sp.tail === 'squirrel';
      shadedEllipse(g, -18, big ? -40 : -14, big ? 22 : 16, big ? 44 : 28, body, -0.3);
      if (!big) shadedEllipse(g, -24, -34, 8, 10, '#fff8f0', -0.3);
      else shadedEllipse(g, -10, -78, 14, 12, body, 0.6);
      g.restore();
    }
    // held candy (behind head)
    if (c.hold && N.drawHeldCandy) {
      const raise = (p.armR || 0);
      const hx = 50 + Math.sin(raise) * 6, hy = -60 - Math.min(2.4, Math.max(0, raise)) * 12;
      g.save();
      g.translate(hx, hy);
      g.rotate(0.12 * Math.sin(t * 2));
      N.drawHeldCandy(g, c.hold, 0, 0, 0.48, t);
      g.restore();
    }
    // legs
    const footCol = sp.feet || limbs;
    const st = p.stomp || 0;
    shadedEllipse(g, -15, -7 - st * 6, 12, 9, footCol);
    shadedEllipse(g, 15, -7, 12, 9, footCol);
    // body
    if (sp.face === 'penguin') {
      shadedEllipse(g, 0, -42, 34, 36, body);
      shadedEllipse(g, 0, -38, 24, 28, belly);
    } else {
      shadedEllipse(g, 0, -42, 32, 33, body);
      shadedEllipse(g, 0, -36, 21, 21, belly);
    }
    // head group
    g.save();
    g.translate(0, -72);
    g.rotate(p.tilt || 0);
    g.translate(0, 72);
    const hy = -104;
    drawEarsBack(g, sp, hy, p, t);
    shadedEllipse(g, 0, hy, 46, 42, body);
    if (sp.face === 'penguin') {
      shadedEllipse(g, -14, hy + 6, 20, 22, '#ffffff');
      shadedEllipse(g, 14, hy + 6, 20, 22, '#ffffff');
    }
    if (sp.ear === 'panda') {
      g.fillStyle = '#53535f';
      g.beginPath(); g.ellipse(-17, hy + 1, 10, 13, 0.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(17, hy + 1, 10, 13, -0.5, 0, TAU); g.fill();
    }
    if (sp.muzzle === 'fox') { shadedEllipse(g, -16, hy + 14, 18, 14, '#fff8f2'); shadedEllipse(g, 16, hy + 14, 18, 14, '#fff8f2'); }
    drawEarsFront(g, sp, hy, p, t);
    // face
    const fo = { eyeSep: 16, eyeY: hy + 104 - 104, mouthY: 16 };
    let eyeY = hy + 2;
    if (sp.ear === 'frog') eyeY = hy - 30;
    const isMuzzle = sp.muzzle === 'bear' || sp.muzzle === 'panda';
    if (isMuzzle) shadedEllipse(g, 0, hy + 16, 17, 12, sp.muzzle === 'panda' ? '#ffffff' : belly);
    Ch.face(g, 0, eyeY, 1, p, t, { eyeSep: sp.ear === 'frog' ? 22 : 16, mouthY: sp.ear === 'frog' ? 46 : (isMuzzle ? 21 : 17), wMouth: sp.muzzle === 'cat' || sp.muzzle === 'bunny' || sp.muzzle === 'mouse' });
    drawMuzzle(g, sp, hy, p, t);
    g.restore();
    // arms (front)
    if (sp.wings) {
      g.save();
      g.fillStyle = body;
      [[-1, p.armL], [1, p.armR]].forEach(([sd, a]) => {
        g.save(); g.translate(28 * sd, -52); g.rotate(-sd * (a * 0.8) + sd * 0.3); shadedEllipse(g, 0, 10, 9, 17, body); g.restore();
      });
      g.restore();
    } else {
      limb(g, -26, -56, p.armL || 0, 24, 13, limbs, -1);
      limb(g, 26, -56, p.armR || 0, 24, 13, limbs, 1);
    }
    // umbrella
    if (c.umbrella) {
      g.strokeStyle = '#9c7a62'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(30, -60); g.lineTo(30, -190); g.stroke();
      const uc = N.hex(c.umbrella);
      const ug = g.createLinearGradient(0, -230, 0, -180);
      ug.addColorStop(0, N.rgba(N.mixc(uc, [255, 255, 255], 0.5)));
      ug.addColorStop(1, N.rgba(uc));
      g.fillStyle = ug;
      g.beginPath(); g.moveTo(-40, -186);
      g.quadraticCurveTo(30, -260, 100, -186);
      for (let k = 0; k < 4; k++) g.quadraticCurveTo(100 - k * 35 - 17, -176, 100 - (k + 1) * 35, -186);
      g.fill();
    }
    g.restore();
  };

  function drawEarsBack(g, sp, hy, p, t) {
    const d = p.earDroop || 0;
    if (sp.ear === 'bunny' || sp.ear === 'squirrel_') {
      [[-1, -0.18], [1, 0.18]].forEach(([sd, r0]) => {
        g.save();
        g.translate(14 * sd, hy - 34);
        g.rotate(r0 + sd * d * 2.0 + Math.sin(t * 2 + sd) * 0.04);
        shadedEllipse(g, 0, -30, 11, 32, sp.body);
        g.fillStyle = sp.inner;
        g.beginPath(); g.ellipse(0, -28, 5.5, 24, 0, 0, TAU); g.fill();
        g.restore();
      });
    } else if (sp.ear === 'elephant') {
      const flap = Math.sin(t * 3) * 0.08;
      [[-1], [1]].forEach(([sd]) => {
        g.save(); g.translate(40 * sd, hy - 4); g.rotate(sd * (0.15 + flap + d * 0.4));
        shadedEllipse(g, 12 * sd, 6, 30, 36, sp.body);
        g.fillStyle = sp.inner; g.beginPath(); g.ellipse(12 * sd, 8, 18, 24, 0, 0, TAU); g.fill();
        g.restore();
      });
    } else if (sp.ear === 'round' || sp.ear === 'panda' || sp.ear === 'mouse') {
      const r = sp.ear === 'mouse' ? 20 : 14;
      const col = sp.ear === 'panda' ? '#53535f' : sp.body;
      [[-1], [1]].forEach(([sd]) => {
        const ex = (sp.ear === 'mouse' ? 34 : 33) * sd, ey = hy - (sp.ear === 'mouse' ? 32 : 34) + d * 10;
        shadedEllipse(g, ex, ey, r, r, col);
        if (sp.inner) { g.fillStyle = sp.inner; g.beginPath(); g.arc(ex, ey + 1, r * 0.55, 0, TAU); g.fill(); }
      });
    } else if (sp.ear === 'frog') {
      shadedEllipse(g, -22, hy - 30, 17, 16, sp.body);
      shadedEllipse(g, 22, hy - 30, 17, 16, sp.body);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(-22, hy - 30, 10, 0, TAU); g.fill();
      g.beginPath(); g.arc(22, hy - 30, 10, 0, TAU); g.fill();
    }
  }

  function tri(g, x, y, w, h, rot, col) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = col;
    g.beginPath(); g.moveTo(-w / 2, 0); g.quadraticCurveTo(-w * 0.15, -h * 0.6, 0, -h); g.quadraticCurveTo(w * 0.15, -h * 0.6, w / 2, 0); g.closePath(); g.fill();
    g.restore();
  }

  function drawEarsFront(g, sp, hy, p, t) {
    const d = p.earDroop || 0;
    if (sp.ear === 'cat' || sp.ear === 'fox' || sp.ear === 'squirrel') {
      const h = sp.ear === 'fox' ? 30 : sp.ear === 'squirrel' ? 22 : 26;
      [[-1], [1]].forEach(([sd]) => {
        const rot = sd * (0.45 + d * 0.6);
        tri(g, 27 * sd, hy - 26, 30, h, rot, sp.body);
        tri(g, 27 * sd, hy - 28, 16, h * 0.68, rot, sp.inner || '#f5c4d6');
        if (sp.ear === 'squirrel') tri(g, 31 * sd, hy - 46, 6, 10, rot, sp.body);
      });
    } else if (sp.ear === 'pig') {
      [[-1], [1]].forEach(([sd]) => {
        tri(g, 28 * sd, hy - 28, 26, 20, sd * (0.9 + d * 0.5), sp.inner);
      });
    } else if (sp.ear === 'tuft') {
      g.fillStyle = sp.body;
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.ellipse(k * 5, hy - 44, 4, 11, k * 0.4, 0, TAU); g.fill(); }
    }
  }

  function drawMuzzle(g, sp, hy, p, t) {
    const m = sp.muzzle;
    if (m === 'bear' || m === 'panda') {
      g.fillStyle = '#4b3640'; g.beginPath(); g.ellipse(0, hy + 11, 5, 3.6, 0, 0, TAU); g.fill();
    } else if (m === 'cat' || m === 'bunny' || m === 'mouse') {
      g.fillStyle = '#f08aa8'; g.beginPath(); g.ellipse(0, hy + 10, 3.6, 2.6, 0, 0, TAU); g.fill();
      if (m !== 'bunny') {
        g.strokeStyle = 'rgba(110,90,110,0.5)'; g.lineWidth = 1.2;
        [-1, 1].forEach((sd) => { for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(sd * 22, hy + 12 + k * 3); g.lineTo(sd * 38, hy + 10 + k * 6); g.stroke(); } });
      }
    } else if (m === 'fox') {
      g.fillStyle = '#4b3640'; g.beginPath(); g.ellipse(0, hy + 10, 4, 3, 0, 0, TAU); g.fill();
    } else if (m === 'beak') {
      g.fillStyle = '#f6a85c';
      g.beginPath(); g.moveTo(-7, hy + 10); g.quadraticCurveTo(0, hy + 4, 7, hy + 10); g.quadraticCurveTo(0, hy + 18, -7, hy + 10); g.fill();
    } else if (m === 'snout') {
      shadedEllipse(g, 0, hy + 12, 13, 9, '#f6b0c0');
      g.fillStyle = '#c86f88';
      g.beginPath(); g.ellipse(-4, hy + 12, 2, 3, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(4, hy + 12, 2, 3, 0, 0, TAU); g.fill();
    } else if (m === 'trunk') {
      const lift = p.trunkUp || 0;
      g.strokeStyle = sp.body; g.lineCap = 'round'; g.lineWidth = 15;
      g.beginPath(); g.moveTo(0, hy + 6);
      g.bezierCurveTo(0, hy + 30, 8 + lift * 10, hy + 38 - lift * 40, 18 + lift * 14, hy + 34 - lift * 70);
      g.stroke();
      g.strokeStyle = 'rgba(120,110,150,0.3)'; g.lineWidth = 1.5;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(2 + k * 2, hy + 12 + k * 7 - lift * k * 4, 7, 0.3, 2.6); g.stroke(); }
    }
  }

  // ---------------- resident lamb ----------------
  Ch.drawLamb = function (g, L, t) {
    const p = L.pose;
    g.save();
    g.fillStyle = 'rgba(110,70,50,0.22)';
    g.beginPath(); g.ellipse(L.x, L.y + 1, 48, 8, 0, 0, TAU); g.fill();
    const shakeX = p.shake ? Math.sin(t * 60) * p.shake : 0;
    g.translate(L.x + shakeX, L.y + (p.bounce || 0));
    g.rotate(p.lean || 0);
    g.scale((p.sx || 1) * (L.face || 1) * (p.turn ? -1 : 1), p.sy || 1);
    // feet
    shadedEllipse(g, -20, -6, 12, 8, '#e9c7b2');
    shadedEllipse(g, 20, -6, 12, 8, '#e9c7b2');
    // wool body
    const wf = L.fluff || 1;
    const wool = [[0, -36, 34], [-28, -30, 24], [28, -30, 24], [-16, -54, 22], [16, -54, 22], [0, -14, 26], [-32, -12, 18], [32, -12, 18]];
    for (let i = 0; i < wool.length; i++) {
      const [x, y, r] = wool[i];
      N.puff(g, 'cream', i === 0 ? 1 : 0, x, y + Math.sin(t * 2 + i) * 0.8, r * wf, i * 0.7);
    }
    // accumulated sugar specks on wool
    for (const sp of L.specks) {
      g.fillStyle = sp.c;
      g.beginPath(); g.arc(sp.x * wf, sp.y, sp.r, 0, TAU); g.fill();
    }
    // arms
    limb(g, -30, -40, p.armL || 0, 18, 12, '#f0d2bf', -1);
    limb(g, 30, -40, p.armR || 0, 18, 12, '#f0d2bf', 1);
    // head
    g.save();
    g.translate(0, -66);
    g.rotate(p.tilt || 0);
    const d = p.earDroop || 0;
    [[-1], [1]].forEach(([sd]) => {
      g.save(); g.translate(24 * sd, -6); g.rotate(sd * (0.5 + d * 0.7 + Math.sin(t * 1.7) * 0.05));
      shadedEllipse(g, 12 * sd, 0, 16, 8, '#f3d3c2');
      g.fillStyle = '#f6b8c8'; g.beginPath(); g.ellipse(12 * sd, 1, 9, 4, 0, 0, TAU); g.fill();
      g.restore();
    });
    shadedEllipse(g, 0, -4, 30, 26, '#f9e4d5');
    // wool tuft
    N.puff(g, 'cream', 0, -10, -28, 11, 0.3);
    N.puff(g, 'cream', 1, 6, -31, 12, 1.1);
    N.puff(g, 'cream', 0, 18, -24, 8, 2);
    Ch.face(g, 0, -4, 0.9, p, t, { eyeSep: 13, mouthY: 14, wMouth: true });
    if (p.nightcap) {
      g.fillStyle = '#c9b6ee';
      g.beginPath(); g.moveTo(-22, -26); g.quadraticCurveTo(4, -64, 34, -36); g.quadraticCurveTo(6, -30, -22, -26); g.fill();
      N.puff(g, 'cream', 0, 36, -36, 5);
    }
    g.restore();
    g.restore();
  };

  // ---------------- bird ----------------
  Ch.drawBird = function (g, b, t) {
    g.save();
    g.translate(b.x, b.y);
    g.scale(b.face * b.s, b.s);
    const flap = b.flying ? Math.sin(t * 28 + b.seed) : Math.sin(t * 2) * 0.1;
    // tail
    g.fillStyle = N.rgba(N.mixc(N.hex(b.col), [80, 80, 120], 0.2));
    g.beginPath(); g.moveTo(-10, -2); g.lineTo(-22, -8); g.lineTo(-20, 2); g.closePath(); g.fill();
    shadedEllipse(g, 0, 0, 13, 11, b.col);
    shadedEllipse(g, 2, 3, 8, 6, '#fff6f0');
    // wing
    g.save(); g.translate(-2, -2); g.rotate(-0.3 - flap * 0.9);
    shadedEllipse(g, -4, -6, 9, 5, b.col, -0.3);
    g.restore();
    // head features
    g.fillStyle = '#3b2a3a'; g.beginPath(); g.arc(6, -4, 1.8, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(5.4, -4.6, 0.6, 0, TAU); g.fill();
    g.fillStyle = '#f6a85c'; g.beginPath(); g.moveTo(11, -3); g.lineTo(17, -1); g.lineTo(11, 1); g.fill();
    g.fillStyle = 'rgba(247,140,170,0.5)'; g.beginPath(); g.arc(7, 1, 2.2, 0, TAU); g.fill();
    if (b.carry !== null && b.carry !== undefined) N.puff(g, b.carry, 0, 20, 2, 7);
    if (!b.flying) {
      g.strokeStyle = '#e0a070'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(-2, 10); g.lineTo(-3, 14); g.moveTo(3, 10); g.lineTo(3, 14); g.stroke();
    }
    g.restore();
  };

  Ch.drawButterfly = function (g, b, t) {
    g.save();
    g.translate(b.x, b.y);
    const f = Math.abs(Math.sin(t * 14 + b.seed));
    g.rotate(Math.sin(t * 2 + b.seed) * 0.2);
    const c = N.hex(b.col);
    [[-1], [1]].forEach(([sd]) => {
      g.save(); g.scale(sd * (0.25 + 0.75 * f), 1);
      const gr = g.createRadialGradient(6, -6, 1, 6, -4, 11);
      gr.addColorStop(0, N.rgba(N.mixc(c, [255, 255, 255], 0.6)));
      gr.addColorStop(1, N.rgba(c, 0.95));
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(7, -5, 8, 7, 0.4, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(5, 5, 5, 5, -0.3, 0, TAU); g.fill();
      g.restore();
    });
    g.fillStyle = '#6a5070'; g.beginPath(); g.ellipse(0, 0, 1.6, 6, 0, 0, TAU); g.fill();
    g.restore();
  };

  // thought bubble with a picture of the wish
  Ch.drawBubble = function (g, x, y, s, wish, t, pulse) {
    const k = s * (1 + (pulse || 0) * 0.08 * Math.sin(t * 8));
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.strokeStyle = 'rgba(200,170,200,0.6)';
    g.lineWidth = 2;
    const blobs = [[0, 0, 34], [-26, 8, 22], [26, 8, 22], [-16, -20, 22], [16, -22, 24], [0, 20, 22]];
    g.beginPath();
    blobs.forEach(([bx, by, br]) => { g.moveTo(bx + br, by); g.arc(bx, by, br, 0, TAU); });
    g.stroke();
    g.fill();
    g.beginPath(); g.arc(-18, 46, 8, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(-28, 62, 5, 0, TAU); g.fill(); g.stroke();
    if (N.drawWish) N.drawWish(g, wish, 0, 4, t);
    g.restore();
  };

  // ---------------- small fx shapes ----------------
  Ch.note = function (g, x, y, s, col) {
    g.fillStyle = col;
    g.strokeStyle = col;
    g.lineWidth = 2 * s;
    g.beginPath(); g.ellipse(x, y, 5 * s, 3.8 * s, -0.4, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x + 4.5 * s, y - 1 * s); g.lineTo(x + 4.5 * s, y - 18 * s); g.quadraticCurveTo(x + 10 * s, y - 14 * s, x + 11 * s, y - 9 * s); g.stroke();
  };
  Ch.drop = function (g, x, y, s, col) {
    g.fillStyle = col;
    g.beginPath(); g.moveTo(x, y - 7 * s); g.quadraticCurveTo(x + 6 * s, y + 1 * s, x, y + 5 * s); g.quadraticCurveTo(x - 6 * s, y + 1 * s, x, y - 7 * s); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath(); g.arc(x - 1.5 * s, y, 1.4 * s, 0, TAU); g.fill();
  };
})();
