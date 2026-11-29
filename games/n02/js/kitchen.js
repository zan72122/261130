// kitchen.js — paints the pastel kitchen backdrop once into a canvas (blurred later in GL)
// Coordinates are authored in a 1920x1280 "stage" and mapped to the screen (cover fit).
(function () {
  'use strict';
  const G = window.G, M = G.M;
  const K = (G.Kitchen = {});

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function vgrad(ctx, y0, y1, stops) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach((s) => g.addColorStop(s[0], s[1]));
    return g;
  }
  function hgrad(ctx, x0, x1, stops) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    stops.forEach((s) => g.addColorStop(s[0], s[1]));
    return g;
  }
  function softShadow(ctx, blur, oy, col) {
    ctx.shadowColor = col || 'rgba(120,80,70,0.25)';
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = oy || 0;
  }
  function noShadow(ctx) {
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }
  function knob(ctx, x, y, r, col, hi) {
    softShadow(ctx, r * 0.8, r * 0.35, 'rgba(110,70,60,0.35)');
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, hi);
    g.addColorStop(0.55, col);
    g.addColorStop(1, shade(col, -0.18));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, M.TAU);
    ctx.fill();
    noShadow(ctx);
  }
  function shade(hex, amt) {
    const c = M.hex(hex);
    const f = amt < 0 ? (v) => v * (1 + amt) : (v) => v + (1 - v) * amt;
    return M.rgb([f(c[0]), f(c[1]), f(c[2])]);
  }

  // stage->screen mapping
  K.map = function (W, H) {
    const sc = Math.max(W / 1920, H / 1280);
    return { sc, ox: (W - 1920 * sc) / 2, oy: Math.min(0, (H - 1280 * sc) * 0.35) };
  };
  K.toScreen = function (W, H, x, y) {
    const m = K.map(W, H);
    return [m.ox + x * m.sc, m.oy + y * m.sc];
  };

  // paint. plate: {cx, cy, rx, ry} in screen px for the table shadow
  K.paint = function (cv, W, H, res, plate) {
    cv.width = Math.round(W * res);
    cv.height = Math.round(H * res);
    const ctx = cv.getContext('2d');
    const m = K.map(W, H);
    ctx.setTransform(m.sc * res, 0, 0, m.sc * res, m.ox * res, m.oy * res);
    const rnd = M.mulberry(42);

    // ---------- wall ----------
    ctx.fillStyle = '#e6dfdc';
    ctx.fillRect(-200, -200, 2400, 1000);
    const brickCols = ['#b8d3dc', '#aecdd8', '#c4dbe1', '#f1c6cb', '#eebdc3', '#f5ede8', '#e2ebe8', '#c9dfe4', '#f6d3d3'];
    const bh = 54, bw = 120, gap = 7;
    for (let row = -1; row < 15; row++) {
      const y = row * bh;
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -2; col < 18; col++) {
        const x = col * bw + off;
        const c = brickCols[(rnd() * brickCols.length) | 0];
        ctx.fillStyle = vgrad(ctx, y, y + bh, [[0, shade(c, 0.12)], [0.5, c], [1, shade(c, -0.06)]]);
        rr(ctx, x + gap / 2, y + gap / 2, bw - gap, bh - gap, 7);
        ctx.fill();
        // tiny gloss
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        rr(ctx, x + gap / 2 + 6, y + gap / 2 + 4, bw - gap - 12, 6, 3);
        ctx.fill();
      }
    }
    // plain pink wall area near window
    ctx.fillStyle = hgrad(ctx, 1640, 1800, [[0, '#ecd4cf'], [1, '#f2dcd6']]);
    ctx.fillRect(1640, -50, 300, 760);

    // ---------- left mint cabinet ----------
    softShadow(ctx, 40, 18, 'rgba(110,90,90,0.3)');
    ctx.fillStyle = '#c3d6c8';
    rr(ctx, -60, -60, 365, 452, 14);
    ctx.fill();
    noShadow(ctx);
    ctx.fillStyle = hgrad(ctx, -60, 305, [[0, '#b3cdb9'], [0.6, '#c4dbc9'], [1, '#afc8b5']]);
    rr(ctx, -60, -60, 365, 452, 14);
    ctx.fill();
    // doors
    function cabinetDoor(x, y, w, h) {
      ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#c9dfcf'], [1, '#b6cfbc']]);
      rr(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 4;
      rr(ctx, x + 2, y + 2, w - 4, h - 4, 9);
      ctx.stroke();
      // inset panel
      ctx.fillStyle = vgrad(ctx, y + 26, y + h - 26, [[0, '#b6cbbb'], [0.15, '#c8dccc'], [1, '#cfe1d3']]);
      rr(ctx, x + 26, y + 26, w - 52, h - 52, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140,165,150,0.5)';
      ctx.lineWidth = 3;
      rr(ctx, x + 26, y + 26, w - 52, h - 52, 8);
      ctx.stroke();
    }
    cabinetDoor(-40, -40, 80, 400);
    cabinetDoor(50, -40, 225, 400);
    ctx.fillStyle = vgrad(ctx, 355, 392, [[0, '#cfe0d2'], [1, '#aabfae']]);
    rr(ctx, -60, 355, 365, 37, 8);
    ctx.fill();
    knob(ctx, 18, 290, 20, '#efc4bf', '#fde8e4');
    knob(ctx, 86, 292, 20, '#efc4bf', '#fde8e4');

    // ---------- shelves ----------
    function shelfBoard(x, y, w, h) {
      softShadow(ctx, 26, 16, 'rgba(110,80,70,0.35)');
      ctx.fillStyle = '#c99c7a';
      rr(ctx, x, y, w, h, 6);
      ctx.fill();
      noShadow(ctx);
      ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#e2bc9b'], [0.35, '#d2a582'], [1, '#b98b6a']]);
      rr(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,100,75,0.25)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(x + 10, y + h * (0.35 + k * 0.2));
        ctx.bezierCurveTo(x + w * 0.3, y + h * (0.3 + k * 0.22), x + w * 0.6, y + h * (0.45 + k * 0.18), x + w - 10, y + h * (0.38 + k * 0.2));
        ctx.stroke();
      }
    }
    function bracket(x, y, h) {
      ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#a87c5e'], [1, '#c39575']]);
      rr(ctx, x, y, 34, h, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 34, y);
      ctx.lineTo(x + 34 + h * 0.55, y);
      ctx.quadraticCurveTo(x + 40, y + 8, x + 34, y + h * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    bracket(330, 150, 80);
    bracket(735, 150, 80);
    bracket(330, 362, 75);
    // objects on top shelf (drawn before board front so they sit on it)
    function canister(x, y, w, h, stripes, lid) {
      softShadow(ctx, 18, 8, 'rgba(120,80,70,0.25)');
      ctx.fillStyle = stripes[0];
      rr(ctx, x, y, w, h, 16);
      ctx.fill();
      noShadow(ctx);
      ctx.save();
      rr(ctx, x, y, w, h, 16);
      ctx.clip();
      const n = stripes.length;
      for (let k = 0; k < n; k++) {
        ctx.fillStyle = stripes[k];
        ctx.fillRect(x, y + (h * k) / n, w, h / n + 1);
      }
      ctx.fillStyle = hgrad(ctx, x, x + w, [[0, 'rgba(255,255,255,0.0)'], [0.25, 'rgba(255,255,255,0.35)'], [0.5, 'rgba(255,255,255,0.05)'], [1, 'rgba(120,80,80,0.18)']]);
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      // lid
      ctx.fillStyle = vgrad(ctx, y - 14, y + 6, [[0, shade(lid, 0.2)], [1, lid]]);
      rr(ctx, x - 3, y - 12, w + 6, 20, 10);
      ctx.fill();
      knob(ctx, x + w / 2, y - 16, 9, lid, '#ffffff');
    }
    canister(325, 30, 88, 92, ['#f3e6da', '#efc9c4', '#f3e6da', '#efc9c4', '#f3e6da'], '#f0cdc8');
    canister(424, 42, 80, 80, ['#f6eedf', '#f3dcae', '#f6eedf', '#f0cfc9'], '#f3d4cc');
    // plates stack
    function ell(x, y, rx, ry, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, M.TAU);
      ctx.fill();
    }
    softShadow(ctx, 14, 6, 'rgba(120,80,70,0.25)');
    ell(610, 122, 82, 15, '#ead7b8');
    noShadow(ctx);
    ell(610, 112, 80, 14, '#f4e2c3');
    ell(610, 98, 74, 13, '#e9d0b7');
    ell(610, 86, 70, 12, '#f1dccb');
    ell(606, 76, 64, 12, '#f0d0c2');
    ctx.fillStyle = vgrad(ctx, 64, 84, [[0, '#f8eadc'], [1, '#e8cdb6']]);
    rr(ctx, 545, 66, 124, 20, 10);
    ctx.fill();
    // cactus pot
    function cactus(x, y, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = '#86a56e';
      const blobs = [[0, -60, 18, 40], [-26, -50, 12, 22], [26, -66, 12, 24], [-10, -92, 10, 16], [14, -96, 9, 15]];
      blobs.forEach((b) => {
        ctx.fillStyle = vgrad(ctx, b[1] - b[3], b[1] + b[3], [[0, '#a6c58a'], [1, '#6f8f5a']]);
        ctx.beginPath();
        ctx.ellipse(b[0], b[1], b[2], b[3], 0, 0, M.TAU);
        ctx.fill();
      });
      softShadow(ctx, 14, 6, 'rgba(120,80,70,0.25)');
      ctx.fillStyle = hgrad(ctx, -50, 50, [[0, '#e6b8b2'], [0.4, '#f6d3cd'], [1, '#d8a8a2']]);
      ctx.beginPath();
      ctx.moveTo(-46, -36);
      ctx.lineTo(46, -36);
      ctx.lineTo(36, 30);
      ctx.quadraticCurveTo(0, 38, -36, 30);
      ctx.closePath();
      ctx.fill();
      noShadow(ctx);
      ctx.fillStyle = '#f7dcd6';
      rr(ctx, -52, -44, 104, 16, 8);
      ctx.fill();
      ctx.restore();
    }
    cactus(745, 110, 0.95);
    shelfBoard(300, 108, 535, 44);
    // lower shelf objects
    canister(320, 228, 88, 92, ['#f6efe0', '#e9c7c8', '#f3e1b0', '#cfe0d6', '#f6efe0'], '#efcac6');
    // standing plate
    softShadow(ctx, 16, 6, 'rgba(120,80,70,0.25)');
    ell(600, 262, 70, 58, '#f3e0bd');
    noShadow(ctx);
    ell(600, 262, 52, 42, '#f8ead0');
    // pink bowl
    ctx.fillStyle = vgrad(ctx, 262, 322, [[0, '#f6d6d2'], [1, '#e1b2ad']]);
    ctx.beginPath();
    ctx.moveTo(418, 268);
    ctx.lineTo(530, 268);
    ctx.quadraticCurveTo(522, 322, 474, 322);
    ctx.quadraticCurveTo(426, 322, 418, 268);
    ctx.fill();
    ell(474, 268, 56, 10, '#f8e1dc');
    // plate stack lower
    ell(660, 312, 74, 13, '#eed3cd');
    ell(660, 300, 72, 12, '#f2e3d8');
    ell(660, 290, 68, 11, '#f0d2cc');
    shelfBoard(300, 320, 430, 42);
    // towel draped
    ctx.save();
    softShadow(ctx, 20, 10, 'rgba(140,110,60,0.25)');
    ctx.fillStyle = vgrad(ctx, 300, 470, [[0, '#fbefcf'], [0.6, '#f5e2b1'], [1, '#eed49d']]);
    ctx.beginPath();
    ctx.moveTo(415, 318);
    ctx.bezierCurveTo(470, 300, 560, 300, 600, 316);
    ctx.bezierCurveTo(605, 360, 585, 400, 578, 420);
    ctx.bezierCurveTo(560, 440, 540, 450, 510, 470);
    ctx.bezierCurveTo(492, 440, 470, 400, 448, 380);
    ctx.bezierCurveTo(430, 360, 418, 340, 415, 318);
    ctx.fill();
    noShadow(ctx);
    ctx.strokeStyle = 'rgba(205,170,100,0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(470, 330);
    ctx.bezierCurveTo(490, 370, 505, 410, 512, 455);
    ctx.moveTo(530, 325);
    ctx.bezierCurveTo(545, 360, 560, 395, 565, 425);
    ctx.stroke();
    ctx.restore();

    // ---------- range hood ----------
    softShadow(ctx, 40, 20, 'rgba(140,100,100,0.25)');
    ctx.fillStyle = '#f2d3d2';
    ctx.fillRect(1290, -40, 132, 210);
    noShadow(ctx);
    ctx.fillStyle = hgrad(ctx, 1290, 1422, [[0, '#ecc0c0'], [0.45, '#f7d6d6'], [1, '#e6b9b9']]);
    ctx.fillRect(1290, -40, 132, 210);
    softShadow(ctx, 50, 24, 'rgba(140,100,100,0.28)');
    ctx.fillStyle = '#f2d2d1';
    ctx.beginPath();
    ctx.moveTo(1290, 160);
    ctx.lineTo(1422, 160);
    ctx.lineTo(1540, 282);
    ctx.lineTo(1186, 282);
    ctx.closePath();
    ctx.fill();
    noShadow(ctx);
    ctx.fillStyle = vgrad(ctx, 160, 282, [[0, '#f5d2d2'], [1, '#eec4c4']]);
    ctx.beginPath();
    ctx.moveTo(1290, 160);
    ctx.lineTo(1422, 160);
    ctx.lineTo(1540, 282);
    ctx.lineTo(1186, 282);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hgrad(ctx, 1186, 1290, [[0, 'rgba(200,150,150,0.25)'], [1, 'rgba(200,150,150,0)']]);
    ctx.beginPath();
    ctx.moveTo(1290, 160);
    ctx.lineTo(1300, 160);
    ctx.lineTo(1215, 282);
    ctx.lineTo(1186, 282);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, 280, 322, [[0, '#f7dddc'], [0.5, '#f0cecd'], [1, '#d9b0af']]);
    rr(ctx, 1180, 278, 366, 44, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    rr(ctx, 1188, 282, 350, 6, 3);
    ctx.fill();

    // ---------- right mint cabinet ----------
    softShadow(ctx, 36, 16, 'rgba(110,90,90,0.28)');
    ctx.fillStyle = '#c4d6c8';
    rr(ctx, 1430, 44, 222, 392, 12);
    ctx.fill();
    noShadow(ctx);
    ctx.fillStyle = hgrad(ctx, 1430, 1652, [[0, '#b3ccb9'], [0.5, '#c6dccb'], [1, '#adc6b3']]);
    rr(ctx, 1430, 44, 222, 392, 12);
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, 80, 400, [[0, '#b4c9b8'], [0.1, '#c9dccc'], [1, '#d0e2d4']]);
    rr(ctx, 1462, 82, 160, 320, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 4;
    rr(ctx, 1462, 82, 160, 320, 10);
    ctx.stroke();
    knob(ctx, 1562, 356, 15, '#f1cf8e', '#fff3d6');

    // ---------- window + curtain ----------
    // frame (glass is punched out -> transparent so the sky shader shows)
    ctx.fillStyle = vgrad(ctx, 40, 660, [[0, '#f7ebe3'], [1, '#efdcd2']]);
    rr(ctx, 1786, 38, 200, 640, 10);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    rr(ctx, 1814, 70, 160, 262, 6);
    ctx.fill();
    rr(ctx, 1814, 356, 160, 278, 6);
    ctx.fill();
    ctx.restore();
    // sill
    ctx.fillStyle = vgrad(ctx, 640, 690, [[0, '#fbf1ea'], [1, '#e3cfc5']]);
    rr(ctx, 1770, 640, 220, 46, 8);
    ctx.fill();
    // curtain rod
    ctx.fillStyle = vgrad(ctx, 10, 34, [[0, '#f1d3c0'], [1, '#d6ad96']]);
    rr(ctx, 1620, 10, 380, 22, 11);
    ctx.fill();
    knob(ctx, 1626, 21, 16, '#e9c3ad', '#fff0e6');
    // curtain body (drawn in a helper so the game can re-sway it)
    K.drawCurtain(ctx, 0, 0);

    // ---------- counters ----------
    // back counter base band behind plate
    ctx.fillStyle = vgrad(ctx, 690, 1000, [[0, '#ead3c6'], [1, '#e3c6b6']]);
    ctx.fillRect(380, 690, 1120, 320);
    // left stove
    softShadow(ctx, 30, 12, 'rgba(110,80,70,0.3)');
    ctx.fillStyle = '#f2e5b7';
    rr(ctx, -40, 690, 452, 340, 14);
    ctx.fill();
    noShadow(ctx);
    ctx.fillStyle = vgrad(ctx, 690, 1030, [[0, '#f6ebc2'], [0.3, '#f2e3b2'], [1, '#e6d29d']]);
    rr(ctx, -40, 690, 452, 340, 14);
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, 672, 708, [[0, '#f5efe6'], [1, '#e5dbcf']]);
    rr(ctx, -50, 672, 470, 36, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(90,85,90,0.55)';
    ell(130, 690, 70, 9, 'rgba(110,100,105,0.5)');
    ell(300, 690, 60, 8, 'rgba(110,100,105,0.45)');
    // control strip
    ctx.fillStyle = vgrad(ctx, 735, 805, [[0, '#f7efcc'], [1, '#ecdcaa']]);
    rr(ctx, -20, 735, 420, 70, 10);
    ctx.fill();
    knob(ctx, 150, 772, 21, '#efc1bd', '#fde6e2');
    knob(ctx, 242, 772, 21, '#f1dd9b', '#fff6dc');
    knob(ctx, 332, 772, 21, '#efc1bd', '#fde6e2');
    // oven door
    ctx.fillStyle = vgrad(ctx, 815, 1010, [[0, '#f5e8b8'], [1, '#e8d49f']]);
    rr(ctx, 50, 815, 350, 200, 12);
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, 838, 862, [[0, '#f8d5cf'], [1, '#dca9a3']]);
    rr(ctx, 105, 838, 270, 22, 11);
    ctx.fill();
    ctx.fillStyle = vgrad(ctx, 875, 990, [[0, '#8a7a70'], [1, '#6c5c54']]);
    rr(ctx, 120, 875, 240, 112, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(140, 885);
    ctx.lineTo(220, 885);
    ctx.lineTo(160, 975);
    ctx.lineTo(132, 975);
    ctx.closePath();
    ctx.fill();
    // far-left drawers
    ctx.fillStyle = vgrad(ctx, 740, 1010, [[0, '#e8cdbf'], [1, '#d8b9a9']]);
    rr(ctx, -80, 740, 110, 280, 10);
    ctx.fill();
    // kettle (lavender) on stove
    K.drawKettle(ctx, 215, 690, 1);

    // right counter + cabinets
    softShadow(ctx, 30, 12, 'rgba(110,80,70,0.3)');
    ctx.fillStyle = '#e4c4b4';
    ctx.fillRect(1480, 700, 520, 330);
    noShadow(ctx);
    ctx.fillStyle = vgrad(ctx, 700, 1030, [[0, '#e9cdbf'], [1, '#d8b4a3']]);
    ctx.fillRect(1480, 700, 520, 330);
    function lowDoor(x, y, w, h) {
      ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#edd3c6'], [1, '#dfbdac']]);
      rr(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,235,0.5)';
      ctx.lineWidth = 3;
      rr(ctx, x + 14, y + 14, w - 28, h - 28, 8);
      ctx.stroke();
    }
    lowDoor(1500, 730, 190, 280);
    lowDoor(1700, 730, 190, 280);
    lowDoor(1900, 730, 120, 280);
    knob(ctx, 1662, 800, 14, '#efc1bd', '#fde6e2');
    knob(ctx, 1726, 800, 14, '#efc1bd', '#fde6e2');
    knob(ctx, 1920, 800, 14, '#efc1bd', '#fde6e2');
    ctx.fillStyle = vgrad(ctx, 640, 708, [[0, '#f8ebe3'], [0.7, '#efdbcf'], [1, '#dcc0b2']]);
    rr(ctx, 1470, 640, 540, 66, 10);
    ctx.fill();
    cactus(1556, 650, 0.85);
    // small pink cup
    ctx.fillStyle = vgrad(ctx, 600, 650, [[0, '#f6d6d2'], [1, '#deaaa6']]);
    rr(ctx, 1410, 600, 60, 46, 10);
    ctx.fill();
    ell(1440, 602, 30, 6, '#fbe3df');
    ctx.fillStyle = vgrad(ctx, 610, 652, [[0, '#f5f1ea'], [1, '#dcd3ca']]);
    rr(ctx, 1895, 606, 80, 44, 10);
    ctx.fill();

    // ---------- table (foreground) ----------
    ctx.fillStyle = vgrad(ctx, 940, 1300, [[0, '#ead6ca'], [0.25, '#f1e2d8'], [1, '#e6d2c6']]);
    ctx.fillRect(-200, 950, 2400, 400);
    ctx.strokeStyle = 'rgba(200,170,150,0.18)';
    ctx.lineWidth = 3;
    for (let k = 0; k < 9; k++) {
      ctx.beginPath();
      const y = 980 + k * 36 + rnd() * 10;
      ctx.moveTo(-50, y);
      ctx.bezierCurveTo(500, y + 10 * (rnd() - 0.5), 1300, y + 14 * (rnd() - 0.5), 2000, y + 6 * (rnd() - 0.5));
      ctx.stroke();
    }
    // light falloff on wall from the window and a soft vignette
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    let g = ctx.createRadialGradient(1750, 300, 50, 1750, 300, 1300);
    g.addColorStop(0, 'rgba(255,250,240,0.3)');
    g.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-200, -200, 2400, 1700);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    g = ctx.createRadialGradient(960, 520, 400, 960, 640, 1350);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(222,200,200,1)');
    ctx.fillStyle = g;
    ctx.fillRect(-200, -200, 2400, 1700);
    ctx.restore();

    // ---------- plate shadow on table (screen space) ----------
    if (plate) {
      ctx.setTransform(res, 0, 0, res, 0, 0);
      ctx.save();
      ctx.translate(plate.cx, plate.cy);
      ctx.scale(1, plate.ry / plate.rx);
      g = ctx.createRadialGradient(0, 0, plate.rx * 0.7, 0, 0, plate.rx * 1.12);
      g.addColorStop(0, 'rgba(150,110,105,0.45)');
      g.addColorStop(1, 'rgba(150,110,105,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, plate.rx * 1.12, 0, M.TAU);
      ctx.fill();
      ctx.restore();
    }
    // hotspots in screen px
    const ts = (x, y) => [m.ox + x * m.sc, m.oy + y * m.sc];
    const w0 = ts(1814, 70), w1 = ts(1974, 634);
    K.hot = {
      window: { x0: w0[0], y0: w0[1], x1: w1[0], y1: w1[1] },
      kettle: (() => { const a = ts(120, 540), b = ts(320, 700); return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] }; })(),
      shelf: (() => { const a = ts(310, 0), b = ts(830, 150); return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] }; })(),
      curtain: (() => { const a = ts(1640, 20), b = ts(1800, 670); return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] }; })(),
    };
    K.winUV = [w0[0] / W, w0[1] / H, w1[0] / W, w1[1] / H];
    K.kettleSpout = ts(300, 600);
    K.shelfJar = ts(370, 40);
  };

  K.drawKettle = function (ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    softShadow(ctx, 16, 6, 'rgba(110,80,90,0.3)');
    ctx.fillStyle = '#dccbe2';
    ctx.beginPath();
    ctx.ellipse(0, -55, 85, 62, 0, 0, M.TAU);
    ctx.fill();
    noShadow(ctx);
    const g = ctx.createRadialGradient(-30, -85, 10, 0, -55, 95);
    g.addColorStop(0, '#f6eef8');
    g.addColorStop(0.5, '#dccbe3');
    g.addColorStop(1, '#bba6c4');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -55, 85, 62, 0, 0, M.TAU);
    ctx.fill();
    // spout
    ctx.fillStyle = '#cdb9d6';
    ctx.beginPath();
    ctx.moveTo(70, -60);
    ctx.quadraticCurveTo(105, -70, 118, -100);
    ctx.lineTo(128, -96);
    ctx.quadraticCurveTo(118, -50, 78, -32);
    ctx.closePath();
    ctx.fill();
    // lid
    ctx.fillStyle = '#e8dbee';
    ctx.beginPath();
    ctx.ellipse(0, -112, 46, 12, 0, 0, M.TAU);
    ctx.fill();
    ctx.fillStyle = '#d7c4df';
    ctx.beginPath();
    ctx.arc(0, -124, 10, 0, M.TAU);
    ctx.fill();
    // handle (wood)
    ctx.strokeStyle = '#efcf9f';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-58, -100);
    ctx.bezierCurveTo(-60, -170, 60, -170, 58, -100);
    ctx.stroke();
    ctx.restore();
  };

  K.drawCurtain = function (ctx, sway, open) {
    // folds of a peach curtain tied in the middle
    const top = 26, tieY = 430, bot = 668;
    const L0 = 1645, R0 = 1808;
    const tieL = 1690 + open * 10, tieR = 1765;
    const folds = 7;
    for (let f = 0; f < folds; f++) {
      const a = f / folds, b = (f + 1) / folds;
      const xt0 = M.lerp(L0, R0, a), xt1 = M.lerp(L0, R0, b);
      const xm0 = M.lerp(tieL, tieR, a), xm1 = M.lerp(tieL, tieR, b);
      const xb0 = M.lerp(L0 + 10, R0 + 6, a) + sway * 20 * a, xb1 = M.lerp(L0 + 10, R0 + 6, b) + sway * 20 * b;
      const g = ctx.createLinearGradient(xt0, 0, xt1, 0);
      g.addColorStop(0, '#e9bfa6');
      g.addColorStop(0.45, '#fbe3d2');
      g.addColorStop(1, '#ebc3aa');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(xt0, top);
      ctx.lineTo(xt1, top);
      ctx.bezierCurveTo(xt1, top + 200, xm1 + 4, tieY - 120, xm1, tieY);
      ctx.bezierCurveTo(xm1, tieY + 80, xb1, bot - 120, xb1, bot);
      ctx.lineTo(xb0, bot);
      ctx.bezierCurveTo(xb0, bot - 120, xm0, tieY + 80, xm0, tieY);
      ctx.bezierCurveTo(xm0 - 4, tieY - 120, xt0, top + 200, xt0, top);
      ctx.fill();
    }
    // tie
    ctx.fillStyle = '#f7d9c6';
    ctx.beginPath();
    ctx.ellipse((tieL + tieR) / 2, tieY + 4, (tieR - tieL) / 2 + 8, 12, 0, 0, M.TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,140,110,0.3)';
    ctx.beginPath();
    ctx.ellipse((tieL + tieR) / 2, tieY + 10, (tieR - tieL) / 2 + 6, 5, 0, 0, M.TAU);
    ctx.fill();
  };
})();
