/* まほうの洗濯機 — room layout & static background art */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U;
  var R = (N1.Room = {});

  // ---------------------------------------------------------------- layout
  R.layout = function (Wl) {
    var L = { W: Wl, H: 1000 };
    L.cx = Wl / 2;
    L.mx = Math.round(L.cx + 4);
    L.my = 506;
    L.RG = 278; // glass radius
    L.RO = 336; // ring outer radius
    L.body = { x0: L.mx - 396, x1: L.mx + 396, y0: L.my - 382, y1: 872, side: 30, rt: 396, rb: 90 };
    L.floorY = 858;
    L.win = { x0: 72, x1: 248, top: 16, bot: 452 };
    L.counter = { x0: -12, x1: 404, top: 530, bot: 868 };
    L.niche = { cx: L.mx - 205, w: 196, top: -14, shelfY: 160 };
    L.shelfTop = { x0: Wl - 410, x1: Wl - 18, y: 30 };
    L.shelf1 = { x0: Wl - 404, x1: Wl - 14, y: 240 };
    L.shelf2 = { x0: Wl - 370, x1: Wl - 18, y: 536 };
    L.basket1 = { x: Wl - 132, y: 240, w: 148, h: 82 }; // on upper shelf (bottom center)
    L.basket2 = { x: Wl - 228, y: 536, w: 150, h: 84 }; // on lower shelf
    L.lbasket = { x: Wl - 196, y: 852, w: 250, h: 170 }; // laundry basket (bottom center)
    L.rug = { x: Wl - 120, y: 968, rx: 300, ry: 66 };
    L.rope = { ax: 30, ay: 42, bx: Wl - 30, by: 36 };
    L.lightsStr = { ax: Wl - 380, ay: 292, bx: Wl - 40, by: 300, sag: 46 }; // under upper shelf
    L.dial = { x: L.mx + 241, y: L.my - 266, r: 21 };
    L.led = { x: L.mx - 244, y: L.my - 262 };
    L.bundles = [
      { x: 40, y: 12, kind: 'lav', len: 270 },
      { x: 402, y: 0, kind: 'dry', len: 270 },
      { x: L.mx + 212, y: 4, kind: 'lav', len: 170 },
      { x: L.mx + 300, y: 18, kind: 'wheat', len: 180 }
    ];
    // where things rest
    L.walkY = 912;
    return L;
  };

  // ---------------------------------------------------------------- helpers
  function rgrad(g, x, y, r0, r1, stops) {
    var gr = g.createRadialGradient(x, y, r0, x, y, r1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  function lgrad(g, x0, y0, x1, y1, stops) {
    var gr = g.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  R.rgrad = rgrad;
  R.lgrad = lgrad;

  var WOOD = [0.66, 0.42, 0.24], WOOD_L = [0.86, 0.6, 0.36], WOOD_D = [0.38, 0.22, 0.12];

  function woodBoard(g, x, y, w, h, rnd, front) {
    // top surface + front face
    g.save();
    U.rr(g, x, y, w, h, Math.min(6, h / 3));
    g.fillStyle = lgrad(g, x, y, x, y + h, [[0, U.css(U.shade(WOOD_L, 0.15))], [0.3, U.css(WOOD_L)], [0.62, U.css(WOOD)], [1, U.css(WOOD_D)]]);
    g.fill();
    g.clip();
    // grain
    g.globalAlpha = 0.22;
    for (var i = 0; i < Math.max(4, w / 18); i++) {
      var yy = y + h * (0.2 + rnd() * 0.75);
      g.strokeStyle = rnd() < 0.5 ? 'rgba(80,40,15,0.9)' : 'rgba(255,220,170,0.7)';
      g.lineWidth = 0.6 + rnd() * 1.2;
      g.beginPath();
      var x0 = x + rnd() * w * 0.6;
      g.moveTo(x0, yy);
      g.bezierCurveTo(x0 + w * 0.15, yy + (rnd() - 0.5) * 4, x0 + w * 0.3, yy + (rnd() - 0.5) * 4, x0 + w * (0.25 + rnd() * 0.4), yy + (rnd() - 0.5) * 3);
      g.stroke();
    }
    g.globalAlpha = 1;
    // knots
    for (var k = 0; k < w / 160; k++) {
      var kx = x + rnd() * w, ky = y + h * (0.4 + rnd() * 0.4);
      U.ellipse(g, kx, ky, 4 + rnd() * 4, 1.6 + rnd(), 0);
      g.fillStyle = 'rgba(70,35,15,0.35)';
      g.fill();
    }
    // top highlight
    g.fillStyle = 'rgba(255,236,200,0.45)';
    g.fillRect(x, y, w, Math.max(1.5, h * 0.12));
    g.restore();
  }

  function stone(g, x, y, w, h, r, base, rnd, lit) {
    lit = lit === undefined ? 0.2 : lit;
    g.save();
    g.beginPath();
    // slightly irregular rounded block
    var j = function () { return (rnd() - 0.5) * Math.min(w, h) * 0.08; };
    var p = [[x + r, y + j()], [x + w - r, y + j()], [x + w + j(), y + r], [x + w + j(), y + h - r], [x + w - r, y + h + j()], [x + r, y + h + j()], [x + j(), y + h - r], [x + j(), y + r]];
    g.moveTo(p[0][0], p[0][1]);
    g.lineTo(p[1][0], p[1][1]);
    g.quadraticCurveTo(x + w, y, p[2][0], p[2][1]);
    g.lineTo(p[3][0], p[3][1]);
    g.quadraticCurveTo(x + w, y + h, p[4][0], p[4][1]);
    g.lineTo(p[5][0], p[5][1]);
    g.quadraticCurveTo(x, y + h, p[6][0], p[6][1]);
    g.lineTo(p[7][0], p[7][1]);
    g.quadraticCurveTo(x, y, p[0][0], p[0][1]);
    g.closePath();
    g.fillStyle = lgrad(g, x, y, x + w * 0.5, y + h, [[0, U.css(U.shade(base, lit + 0.1))], [0.55, U.css(base)], [1, U.css(U.warm(base, 0.22))]]);
    g.shadowColor = 'rgba(90,55,30,0.35)';
    g.shadowBlur = 6;
    g.shadowOffsetX = 2;
    g.shadowOffsetY = 3;
    g.fill();
    g.shadowColor = 'transparent';
    g.clip();
    // inner bevel
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(255,246,225,0.35)';
    g.beginPath();
    g.moveTo(x + 2, y + h - r);
    g.lineTo(x + 2, y + r);
    g.quadraticCurveTo(x + 2, y + 2, x + r, y + 2);
    g.lineTo(x + w - r, y + 2);
    g.stroke();
    g.strokeStyle = 'rgba(110,70,40,0.22)';
    g.beginPath();
    g.moveTo(x + w - 2, y + r);
    g.lineTo(x + w - 2, y + h - r);
    g.quadraticCurveTo(x + w - 2, y + h - 2, x + w - r, y + h - 2);
    g.lineTo(x + r, y + h - 2);
    g.stroke();
    // pits
    for (var i = 0; i < (w * h) / 300; i++) {
      U.circle(g, x + rnd() * w, y + rnd() * h, 0.6 + rnd() * 1.6);
      g.fillStyle = rnd() < 0.5 ? 'rgba(120,80,50,0.18)' : 'rgba(255,240,210,0.25)';
      g.fill();
    }
    g.restore();
  }

  function leaf(g, x, y, ang, len, wid, c1, c2, vein) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = lgrad(g, 0, -wid, 0, wid, [[0, c1], [1, c2]]);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.42, -wid * 1.1, len, 0);
    g.quadraticCurveTo(len * 0.42, wid * 1.1, 0, 0);
    g.fill();
    if (vein !== false) {
      g.strokeStyle = 'rgba(255,250,210,0.28)';
      g.lineWidth = Math.max(0.5, wid * 0.12);
      g.beginPath();
      g.moveTo(len * 0.05, 0);
      g.lineTo(len * 0.85, 0);
      g.stroke();
    }
    g.restore();
  }
  R.leaf = leaf;

  function lavenderStalk(g, x0, y0, x1, y1, rnd, dark) {
    // stem
    var mx = (x0 + x1) / 2 + (rnd() - 0.5) * 10, my = (y0 + y1) / 2;
    g.strokeStyle = dark ? '#5d6a45' : '#7d8c5a';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(mx, my, x1, y1);
    g.stroke();
    // buds along last 45%
    var n = 11 + ((rnd() * 6) | 0);
    for (var i = 0; i < n; i++) {
      var t = 0.55 + (i / n) * 0.47;
      var bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
      var by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1;
      var s = 2.6 * (1 - (t - 0.55) * 0.9);
      for (var sd = -1; sd <= 1; sd += 2) {
        U.ellipse(g, bx + sd * s * 0.7, by, s * 0.75, s * 1.2, sd * 0.5);
        var c = dark ? [0.42 + rnd() * 0.08, 0.36, 0.62] : [0.55 + rnd() * 0.1, 0.48 + rnd() * 0.06, 0.8];
        g.fillStyle = U.css(c);
        g.fill();
      }
      U.circle(g, bx - 0.8, by - 0.8, s * 0.35);
      g.fillStyle = 'rgba(230,220,255,0.55)';
      g.fill();
    }
  }
  R.lavenderStalk = lavenderStalk;

  function eucalyptus(g, x0, y0, x1, y1, rnd) {
    g.strokeStyle = '#6d7a5c';
    g.lineWidth = 1.4;
    var mx = (x0 + x1) / 2 + (rnd() - 0.5) * 16, my = (y0 + y1) / 2;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(mx, my, x1, y1);
    g.stroke();
    for (var t = 0.25; t <= 1.0; t += 0.13) {
      var bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
      var by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1;
      var s = 7 + rnd() * 3;
      for (var sd = -1; sd <= 1; sd += 2) {
        U.ellipse(g, bx + sd * s * 0.9, by, s, s * 0.82, 0);
        g.fillStyle = lgrad(g, bx, by - s, bx, by + s, [[0, '#b7c6a6'], [1, '#7f957a']]);
        g.fill();
      }
    }
  }

  function terracotta(g, cx, by, w, h, rnd) {
    var x = cx - w / 2;
    g.save();
    g.beginPath();
    g.moveTo(x + w * 0.06, by - h * 0.82);
    g.lineTo(x + w * 0.94, by - h * 0.82);
    g.lineTo(x + w * 0.84, by);
    g.lineTo(x + w * 0.16, by);
    g.closePath();
    g.fillStyle = lgrad(g, x, 0, x + w, 0, [[0, '#e7a379'], [0.35, '#d07f55'], [1, '#8b4a2c']]);
    g.fill();
    // rim
    U.rr(g, x, by - h, w, h * 0.2, 3);
    g.fillStyle = lgrad(g, x, 0, x + w, 0, [[0, '#f0b48a'], [0.4, '#d98a5f'], [1, '#93512f']]);
    g.fill();
    g.fillStyle = 'rgba(80,35,15,0.25)';
    g.fillRect(x + w * 0.06, by - h * 0.8, w * 0.88, 2);
    g.restore();
  }

  function wickerBody(g, cx, by, w, h, rnd, opts) {
    opts = opts || {};
    var x = cx - w / 2, top = by - h;
    var taper = opts.taper === undefined ? 0.08 : opts.taper;
    g.save();
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x + w, top);
    g.lineTo(x + w * (1 - taper), by - 4);
    g.quadraticCurveTo(x + w * (1 - taper), by, x + w * (1 - taper) - 6, by);
    g.lineTo(x + w * taper + 6, by);
    g.quadraticCurveTo(x + w * taper, by, x + w * taper, by - 4);
    g.closePath();
    g.fillStyle = lgrad(g, x, 0, x + w, 0, [[0, '#d9a868'], [0.45, '#c08a4c'], [1, '#7d5228']]);
    g.fill();
    g.clip();
    // weave rows
    var rowH = opts.rowH || 7;
    for (var yy = top + 2, row = 0; yy < by; yy += rowH, row++) {
      var off = (row % 2) * 7;
      for (var xx = x - 14 + off; xx < x + w + 14; xx += 14) {
        U.ellipse(g, xx, yy + rowH / 2, 6.4, rowH * 0.42, 0);
        g.fillStyle = 'rgba(255,225,170,' + (0.22 + rnd() * 0.12) + ')';
        g.fill();
        g.strokeStyle = 'rgba(90,55,25,0.35)';
        g.lineWidth = 0.8;
        g.stroke();
      }
    }
    // vertical stakes shadow
    g.globalAlpha = 0.12;
    for (var sx = x + 7; sx < x + w; sx += 14) {
      g.fillStyle = '#4b2e14';
      g.fillRect(sx, top, 1.2, h);
    }
    g.globalAlpha = 1;
    // shading
    g.fillStyle = lgrad(g, 0, top, 0, by, [[0, 'rgba(255,230,180,0.18)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(60,30,10,0.3)']]);
    g.fillRect(x, top, w, h);
    g.restore();
    // rim
    U.rr(g, x - 4, top - 6, w + 8, 12, 6);
    g.fillStyle = lgrad(g, x, top - 6, x, top + 6, [[0, '#ecc187'], [0.5, '#c89356'], [1, '#8a5a2c']]);
    g.fill();
    g.strokeStyle = 'rgba(90,55,25,0.4)';
    g.lineWidth = 0.8;
    for (var rx = x - 2; rx < x + w + 4; rx += 6) {
      g.beginPath();
      g.moveTo(rx, top - 5);
      g.lineTo(rx + 4, top + 5);
      g.stroke();
    }
  }
  R.wickerBody = wickerBody;

  function wickerBack(g, cx, by, w, h) {
    // interior back rim + dark inside
    var x = cx - w / 2, top = by - h;
    U.ellipse(g, cx, top + 2, w / 2 + 2, 10, 0);
    g.fillStyle = '#6b4321';
    g.fill();
    U.ellipse(g, cx, top + 4, w / 2 - 4, 8, 0);
    g.fillStyle = '#3e2512';
    g.fill();
    // back rim highlight
    g.strokeStyle = '#d8a96a';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(cx, top + 2, w / 2 + 2, 10, 0, Math.PI, Math.PI * 2);
    g.stroke();
  }
  R.wickerBack = wickerBack;

  function crystalShape(g, x, y, s, hue, rnd, tilt) {
    // cluster of 1-3 prisms
    var n = 1 + ((rnd() * 3) | 0);
    for (var i = 0; i < n; i++) {
      var a = (tilt || 0) + (i - (n - 1) / 2) * 0.45 + (rnd() - 0.5) * 0.2;
      var hh = s * (1 - i * 0.18) * (0.8 + rnd() * 0.3), ww = s * 0.32;
      g.save();
      g.translate(x + (i - (n - 1) / 2) * s * 0.25, y);
      g.rotate(a);
      g.beginPath();
      g.moveTo(-ww, 0);
      g.lineTo(-ww, -hh * 0.72);
      g.lineTo(0, -hh);
      g.lineTo(ww, -hh * 0.72);
      g.lineTo(ww, 0);
      g.closePath();
      var c = U.hsl(hue, 0.5, 0.82);
      g.fillStyle = lgrad(g, -ww, 0, ww, 0, [[0, U.css(U.shade(c, 0.5), 0.95)], [0.5, U.css(c, 0.85)], [1, U.css(U.shade(c, -0.25), 0.9)]]);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(0, -hh);
      g.lineTo(0, -2);
      g.moveTo(-ww, -hh * 0.72);
      g.lineTo(0, -hh * 0.55);
      g.lineTo(ww, -hh * 0.72);
      g.stroke();
      g.restore();
    }
  }
  R.crystalShape = crystalShape;

  // ------------------------------------------------------------ background
  R.renderBG = function (g, L, k) {
    var rnd = U.rng(7);
    var W = L.W, H = L.H;

    // ---- wall base
    g.fillStyle = rgrad(g, 300, 300, 10, Math.max(W, 1500) * 1.05, [[0, '#fde9c6'], [0.3, '#f2d4a6'], [0.62, '#ddb384'], [1, '#a87e57']]);
    g.fillRect(0, 0, W, H);
    // warm glow behind machine top
    g.fillStyle = rgrad(g, L.mx - 60, 220, 20, 620, [[0, 'rgba(255,230,180,0.35)'], [1, 'rgba(255,230,180,0)']]);
    g.fillRect(0, 0, W, H);
    // plaster blotches
    for (var i = 0; i < 70; i++) {
      var bx = rnd() * W, by = rnd() * L.floorY, br = 30 + rnd() * 120;
      g.fillStyle = rgrad(g, bx, by, 0, br, [[0, rnd() < 0.5 ? 'rgba(255,245,225,0.10)' : 'rgba(150,100,60,0.07)'], [1, 'rgba(0,0,0,0)']]);
      g.fillRect(bx - br, by - br, br * 2, br * 2);
    }
    // speckle texture
    var tile = U.canvas(128, 128), tg = tile.getContext('2d');
    for (var s = 0; s < 900; s++) {
      tg.fillStyle = rnd() < 0.5 ? 'rgba(120,80,45,' + (0.05 + rnd() * 0.08) + ')' : 'rgba(255,250,235,' + (0.06 + rnd() * 0.1) + ')';
      tg.fillRect(rnd() * 128, rnd() * 128, 0.6 + rnd() * 1.2, 0.6 + rnd() * 1.2);
    }
    g.save();
    g.fillStyle = g.createPattern(tile, 'repeat');
    g.fillRect(0, 0, W, L.floorY);
    g.restore();
    // ceiling shade + right side shade
    g.fillStyle = lgrad(g, 0, 0, 0, 160, [[0, 'rgba(90,50,25,0.28)'], [1, 'rgba(90,50,25,0)']]);
    g.fillRect(0, 0, W, 160);
    g.fillStyle = lgrad(g, W - 560, 0, W, 0, [[0, 'rgba(80,45,20,0)'], [1, 'rgba(80,45,20,0.26)']]);
    g.fillRect(W - 560, 0, 560, H);

    // ---- stones
    var SB = [0.92, 0.8, 0.64];
    // right pillar
    var py = -10;
    while (py < L.floorY) {
      var hh = 70 + rnd() * 60;
      stone(g, W - 34 + rnd() * 4, py, 60, hh - 4, 12, U.shade(SB, -0.05), rnd, 0.1);
      py += hh;
    }
    // window reveal stones (right side)
    py = 20;
    while (py < 470) {
      var h2 = 48 + rnd() * 30;
      stone(g, L.win.x1 + 8 + rnd() * 6, py, 42 + rnd() * 16, h2 - 4, 10, U.shade(SB, 0.08), rnd, 0.35);
      py += h2;
    }
    // scattered stones
    stone(g, L.mx + 60, -8, 120, 74, 16, SB, rnd, 0.15);
    stone(g, W - 470, 168, 82, 92, 16, U.shade(SB, -0.03), rnd, 0.12);
    stone(g, W - 520, 300, 58, 66, 14, U.shade(SB, -0.06), rnd, 0.1);
    stone(g, 300, 560, 70, 56, 14, U.shade(SB, 0.02), rnd, 0.2);
    stone(g, L.mx - 440, 300, 54, 70, 14, SB, rnd, 0.2);
    stone(g, 6, 600, 46, 60, 12, SB, rnd, 0.2);

    // ---- window (opening is cut out; sky layer shows through)
    var w = L.win, wcx = (w.x0 + w.x1) / 2, wr = (w.x1 - w.x0) / 2, archY = w.top + wr;
    // deep reveal: lit warm on right & arch
    g.save();
    g.beginPath();
    g.moveTo(w.x0 - 16, w.bot + 18);
    g.lineTo(w.x0 - 16, archY);
    g.arc(wcx + 10, archY + 4, wr + 28, Math.PI, 0);
    g.lineTo(w.x1 + 36, w.bot + 18);
    g.closePath();
    g.fillStyle = lgrad(g, w.x0, 0, w.x1 + 40, 0, [[0, '#d9b07e'], [0.6, '#f9e2bb'], [1, '#ffefd0']]);
    g.fill();
    g.restore();
    // frame (wood)
    g.save();
    g.beginPath();
    g.moveTo(w.x0 - 7, w.bot + 4);
    g.lineTo(w.x0 - 7, archY);
    g.arc(wcx, archY, wr + 7, Math.PI, 0);
    g.lineTo(w.x1 + 7, w.bot + 4);
    g.closePath();
    g.fillStyle = lgrad(g, w.x0, 0, w.x1, 0, [[0, '#8a5732'], [0.5, '#b47a48'], [1, '#e2ad74']]);
    g.fill();
    g.restore();
    cutWindow(g, L);
    // sill
    U.rr(g, w.x0 - 24, w.bot - 2, w.x1 - w.x0 + 64, 20, 5);
    g.fillStyle = lgrad(g, 0, w.bot - 2, 0, w.bot + 18, [[0, '#fff0d4'], [0.4, '#e9c99c'], [1, '#a9805a']]);
    g.fill();
    // wall under window above counter
    // ---- niche (top centre-left)
    drawNiche(g, L, rnd);
    // ---- right shelves
    drawRightShelves(g, L, rnd);
    // ---- left counter
    drawCounter(g, L, rnd);
    // ---- floor
    drawFloor(g, L, rnd);
    // ---- laundry basket back
    var lb = L.lbasket;
    g.fillStyle = rgrad(g, lb.x, lb.y + 4, 10, lb.w * 0.75, [[0, 'rgba(60,30,10,0.4)'], [1, 'rgba(60,30,10,0)']]);
    g.beginPath();
    g.ellipse(lb.x, lb.y + 4, lb.w * 0.7, 26, 0, 0, Math.PI * 2);
    g.fill();
    // handles behind
    g.strokeStyle = '#a0703c';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(lb.x - lb.w / 2 + 18, lb.y - lb.h - 2, 22, Math.PI, Math.PI * 1.95);
    g.stroke();
    g.beginPath();
    g.arc(lb.x + lb.w / 2 - 18, lb.y - lb.h - 2, 22, Math.PI * 1.05, Math.PI * 2);
    g.stroke();
    wickerBack(g, lb.x, lb.y, lb.w, lb.h);
    // ---- rug
    drawRug(g, L, rnd);
    // ---- bottom left decor
    drawBottomLeft(g, L, rnd);

    // ---- full-screen grading passes (never paint into the window opening)
    g.save();
    clipOutWindow(g, L);
    // ---- sun haze from window
    g.save();
    g.globalCompositeOperation = 'screen';
    g.fillStyle = rgrad(g, 190, 260, 10, 560, [[0, 'rgba(255,214,150,0.45)'], [0.5, 'rgba(255,200,130,0.16)'], [1, 'rgba(255,200,130,0)']]);
    g.fillRect(0, 0, 800, 900);
    g.restore();
    // ---- warm amber grade (golden-hour look)
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = rgrad(g, 240, 230, 40, Math.max(W, 1500) * 1.02, [[0, '#fff8ec'], [0.35, '#fbe3bf'], [0.7, '#e9b985'], [1, '#b97a4a']]);
    g.fillRect(0, 0, W, H);
    g.restore();
    // ---- vignette
    g.fillStyle = rgrad(g, W * 0.46, H * 0.48, H * 0.3, Math.max(W, H) * 0.8, [[0, 'rgba(70,35,15,0)'], [0.65, 'rgba(70,35,15,0.14)'], [1, 'rgba(45,20,6,0.58)']]);
    g.fillRect(0, 0, W, H);
    g.restore();
  };


  function clipOutWindow(g, L) {
    var w = L.win, wcx = (w.x0 + w.x1) / 2, wr = (w.x1 - w.x0) / 2, archY = w.top + wr;
    g.beginPath();
    g.rect(-10, -10, L.W + 20, L.H + 20);
    g.moveTo(w.x0, w.bot);
    g.lineTo(w.x0, archY);
    g.arc(wcx, archY, wr, Math.PI, 0);
    g.lineTo(w.x1, w.bot);
    g.closePath();
    g.clip('evenodd');
  }
  function cutWindow(g, L) {
    var w = L.win, wcx = (w.x0 + w.x1) / 2, wr = (w.x1 - w.x0) / 2, archY = w.top + wr;
    g.save();
    // cut opening (clip + clearRect is robust everywhere)
    g.beginPath();
    g.moveTo(w.x0, w.bot);
    g.lineTo(w.x0, archY);
    g.arc(wcx, archY, wr, Math.PI, 0);
    g.lineTo(w.x1, w.bot);
    g.closePath();
    g.clip();
    g.clearRect(w.x0 - 2, w.top - 2, w.x1 - w.x0 + 4, w.bot - w.top + 4);
    // faint glass glare (semi transparent over sky)
    g.fillStyle = 'rgba(255,250,235,0.08)';
    g.beginPath();
    g.moveTo(w.x0, 260);
    g.lineTo(w.x0 + 70, 120);
    g.lineTo(w.x0 + 110, 120);
    g.lineTo(w.x0 + 20, 300);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,250,235,0.05)';
    g.beginPath();
    g.moveTo(w.x0 + 60, 420);
    g.lineTo(w.x1, 250);
    g.lineTo(w.x1, 290);
    g.lineTo(w.x0 + 90, 440);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawNiche(g, L, rnd) {
    var n = L.niche, cx = n.cx, hw = n.w / 2, top = n.top, sy = n.shelfY;
    var archR = hw;
    var archCY = top + archR + 10;
    // shadow
    g.save();
    g.shadowColor = 'rgba(80,45,20,0.45)';
    g.shadowBlur = 18;
    g.shadowOffsetX = 6;
    g.shadowOffsetY = 8;
    g.beginPath();
    g.moveTo(cx - hw - 14, sy + 6);
    g.lineTo(cx - hw - 14, archCY);
    g.arc(cx, archCY, archR + 14, Math.PI, 0);
    g.lineTo(cx + hw + 14, sy + 6);
    g.closePath();
    g.fillStyle = lgrad(g, cx - hw, 0, cx + hw, 0, [[0, '#e0a56c'], [0.5, '#c27f4a'], [1, '#8d5430']]);
    g.fill();
    g.restore();
    // inner back
    g.save();
    g.beginPath();
    g.moveTo(cx - hw + 4, sy);
    g.lineTo(cx - hw + 4, archCY);
    g.arc(cx, archCY, archR - 4, Math.PI, 0);
    g.lineTo(cx + hw - 4, sy);
    g.closePath();
    g.clip();
    g.fillStyle = lgrad(g, 0, top, 0, sy, [[0, '#5c3520'], [1, '#86532f']]);
    g.fillRect(cx - hw, top, n.w, sy - top);
    for (var px = cx - hw; px < cx + hw; px += 22) {
      g.fillStyle = 'rgba(30,15,5,0.35)';
      g.fillRect(px, top, 1.5, sy - top);
      g.fillStyle = 'rgba(255,200,140,0.08)';
      g.fillRect(px + 2, top, 6, sy - top);
    }
    // inner light
    g.fillStyle = rgrad(g, cx - 30, sy - 30, 5, 130, [[0, 'rgba(255,200,130,0.35)'], [1, 'rgba(255,200,130,0)']]);
    g.fillRect(cx - hw, top, n.w, sy - top);
    g.restore();
    // arch frame ring highlight
    g.strokeStyle = 'rgba(255,220,170,0.6)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, archCY, archR + 11, Math.PI * 1.05, Math.PI * 1.6);
    g.stroke();
    // plants on niche shelf
    terracotta(g, cx - 40, sy, 46, 40, rnd);
    for (var i = 0; i < 9; i++) {
      var a = -Math.PI / 2 + (i - 4) * 0.32;
      leaf(g, cx - 40, sy - 38, a, 26 + rnd() * 10, 8, '#8fbf6e', '#4f7f3c');
    }
    terracotta(g, cx + 44, sy, 40, 32, rnd);
    for (var j = 0; j < 7; j++) {
      leaf(g, cx + 44 + (j - 3) * 5, sy - 30, -Math.PI / 2 + (j - 3) * 0.45, 18 + rnd() * 6, 7, '#9cc77c', '#557f40');
    }
    // shelf board
    woodBoard(g, cx - hw - 22, sy, n.w + 44, 18, rnd);
    // corbels
    for (var s = -1; s <= 1; s += 2) {
      g.beginPath();
      var bx = cx + s * (hw - 6);
      g.moveTo(bx - 10, sy + 18);
      g.lineTo(bx + 10, sy + 18);
      g.quadraticCurveTo(bx + 8, sy + 40, bx, sy + 48);
      g.quadraticCurveTo(bx - 8, sy + 40, bx - 10, sy + 18);
      g.fillStyle = '#8d5430';
      g.fill();
    }
  }

  function drawRightShelves(g, L, rnd) {
    var W = L.W;
    // top shelf (fairy-light anchor)
    var st = L.shelfTop;
    g.fillStyle = 'rgba(70,40,20,0.25)';
    g.fillRect(st.x0 + 6, st.y + 10, st.x1 - st.x0, 18);
    woodBoard(g, st.x0, st.y - 30, st.x1 - st.x0, 34, rnd);
    // ivy from top shelf (static part)
    for (var i = 0; i < 14; i++) {
      leaf(g, st.x1 - 60 + rnd() * 50, st.y + rnd() * 40, Math.PI * (0.3 + rnd() * 0.5), 14 + rnd() * 6, 6, '#7fae5c', '#3f6e30');
    }
    // upper shelf
    var s1 = L.shelf1;
    // shadow on wall
    g.fillStyle = lgrad(g, 0, s1.y + 22, 0, s1.y + 70, [[0, 'rgba(70,40,20,0.35)'], [1, 'rgba(70,40,20,0)']]);
    g.fillRect(s1.x0 + 10, s1.y + 22, s1.x1 - s1.x0, 48);
    // corbels
    corbel(g, s1.x0 + 70, s1.y + 26, 34, 56);
    corbel(g, s1.x1 - 50, s1.y + 26, 34, 56);
    // back items on upper shelf (static): small vase + crystal stones behind
    // basket1 back
    var b1 = L.basket1;
    wickerBack(g, b1.x, b1.y, b1.w, b1.h);
    // dried flowers in a little vase behind basket
    for (var f = 0; f < 10; f++) {
      var fx = b1.x + 50 + (rnd() - 0.5) * 30;
      g.strokeStyle = '#8a7a55';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(b1.x + 56, b1.y - 70);
      g.lineTo(fx, b1.y - 120 - rnd() * 30);
      g.stroke();
      U.circle(g, fx, b1.y - 120 - rnd() * 30, 3 + rnd() * 2);
      g.fillStyle = 'rgba(240,215,200,0.9)';
      g.fill();
    }
    woodBoard(g, s1.x0 - 10, s1.y, s1.x1 - s1.x0 + 20, 28, rnd);
    // trailing ivy from upper shelf
    var iv = s1.x0 + 40;
    g.strokeStyle = '#4d7136';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(iv, s1.y + 20);
    g.bezierCurveTo(iv - 10, s1.y + 60, iv + 8, s1.y + 100, iv - 4, s1.y + 140);
    g.stroke();
    for (var t = 0; t < 1; t += 0.12) {
      var lx = iv + Math.sin(t * 8) * 6, ly = s1.y + 24 + t * 116;
      leaf(g, lx, ly, Math.PI * (t * 3 % 1 < 0.5 ? 0.2 : 0.8), 13, 6, '#86b765', '#40703a');
    }

    // lower shelf
    var s2 = L.shelf2;
    g.fillStyle = lgrad(g, 0, s2.y + 22, 0, s2.y + 70, [[0, 'rgba(70,40,20,0.35)'], [1, 'rgba(70,40,20,0)']]);
    g.fillRect(s2.x0 + 10, s2.y + 22, s2.x1 - s2.x0, 48);
    corbel(g, s2.x0 + 60, s2.y + 26, 30, 50);
    corbel(g, s2.x1 - 46, s2.y + 26, 30, 50);
    // ceramic vase (left on lower shelf)
    vase(g, s2.x0 + 30, s2.y, 40, 88, [0.95, 0.9, 0.82]);
    // dried baby's breath in vase
    for (var q = 0; q < 16; q++) {
      var qx = s2.x0 + 30 + (rnd() - 0.5) * 60, qy = s2.y - 120 - rnd() * 50;
      g.strokeStyle = '#8b7d60';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(s2.x0 + 30, s2.y - 84);
      g.quadraticCurveTo((qx + s2.x0 + 30) / 2, qy + 30, qx, qy);
      g.stroke();
      for (var d = 0; d < 4; d++) {
        U.circle(g, qx + (rnd() - 0.5) * 10, qy + (rnd() - 0.5) * 10, 2.2);
        g.fillStyle = 'rgba(245,222,215,0.95)';
        g.fill();
      }
    }
    var b2 = L.basket2;
    wickerBack(g, b2.x, b2.y, b2.w, b2.h);
    // fern in pot (right on lower shelf)
    var fx2 = s2.x1 - 66;
    vase(g, fx2, s2.y, 54, 52, [0.86, 0.8, 0.7]);
    for (var fr = 0; fr < 9; fr++) {
      fern(g, fx2, s2.y - 48, -Math.PI / 2 + (fr - 4) * 0.32, 70 + rnd() * 30, rnd);
    }
    woodBoard(g, s2.x0 - 8, s2.y, s2.x1 - s2.x0 + 16, 26, rnd);
    // small stones on shelf
    pebble(g, s2.x1 - 130, s2.y - 6, 18, 9);
    pebble(g, s2.x1 - 112, s2.y - 5, 12, 7);
    pebble(g, s1.x0 + 180, s1.y - 6, 16, 8);
  }

  function corbel(g, x, y, w, h) {
    g.beginPath();
    g.moveTo(x - w / 2, y - 4);
    g.lineTo(x + w / 2, y - 4);
    g.quadraticCurveTo(x + w / 2, y + h * 0.7, x - w / 2 + 4, y + h);
    g.quadraticCurveTo(x - w / 2 - 2, y + h * 0.5, x - w / 2, y - 4);
    g.fillStyle = lgrad(g, x - w / 2, 0, x + w / 2, 0, [[0, '#7d4826'], [0.5, '#a76a3c'], [1, '#6a3b1e']]);
    g.fill();
  }

  function vase(g, cx, by, w, h, col) {
    g.beginPath();
    g.moveTo(cx - w * 0.22, by - h);
    g.lineTo(cx + w * 0.22, by - h);
    g.quadraticCurveTo(cx + w * 0.2, by - h * 0.82, cx + w * 0.5, by - h * 0.55);
    g.quadraticCurveTo(cx + w * 0.62, by - h * 0.1, cx + w * 0.38, by);
    g.lineTo(cx - w * 0.38, by);
    g.quadraticCurveTo(cx - w * 0.62, by - h * 0.1, cx - w * 0.5, by - h * 0.55);
    g.quadraticCurveTo(cx - w * 0.2, by - h * 0.82, cx - w * 0.22, by - h);
    g.closePath();
    g.fillStyle = lgrad(g, cx - w / 2, 0, cx + w / 2, 0, [[0, U.css(U.shade(col, 0.4))], [0.4, U.css(col)], [1, U.css(U.warm(col, 0.45))]]);
    g.fill();
    U.ellipse(g, cx, by - h, w * 0.22, 3, 0);
    g.fillStyle = 'rgba(80,50,30,0.6)';
    g.fill();
  }

  function fern(g, x, y, ang, len, rnd) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.strokeStyle = '#5c7d3e';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.5, len * 0.1, len, len * 0.25);
    g.stroke();
    for (var t = 0.1; t < 1; t += 0.07) {
      var px = t * len, py = t * t * len * 0.25;
      var s = (1 - t) * 13 + 3;
      leaf(g, px, py, -1.1 + t * 0.4, s, 2.6, '#9cc46f', '#4f7d35', false);
      leaf(g, px, py, 1.1 + t * 0.6, s, 2.6, '#8cb862', '#47732f', false);
    }
    g.restore();
  }

  function pebble(g, x, y, rx, ry) {
    U.ellipse(g, x, y, rx, ry, 0);
    g.fillStyle = lgrad(g, x, y - ry, x, y + ry, [[0, '#c9bfb4'], [1, '#7d7064']]);
    g.fill();
    U.ellipse(g, x - rx * 0.3, y - ry * 0.4, rx * 0.4, ry * 0.25, 0);
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.fill();
  }

  function drawCounter(g, L, rnd) {
    var c = L.counter;
    // cabinet interior (dark)
    g.fillStyle = lgrad(g, 0, c.top, 0, c.bot, [[0, '#4b2d18'], [1, '#6e4426']]);
    g.fillRect(c.x0, c.top + 20, c.x1 - c.x0, c.bot - c.top - 20);
    // back planks
    for (var px = c.x0; px < c.x1; px += 34) {
      g.fillStyle = 'rgba(20,10,3,0.35)';
      g.fillRect(px, c.top + 20, 1.6, c.bot - c.top);
    }
    // inner warm light
    g.fillStyle = rgrad(g, 260, 700, 10, 260, [[0, 'rgba(255,190,120,0.3)'], [1, 'rgba(255,190,120,0)']]);
    g.fillRect(c.x0, c.top + 20, c.x1 - c.x0, c.bot - c.top);
    // mid shelf
    woodBoard(g, c.x0, 790, c.x1 - c.x0 - 30, 20, rnd);
    // shadow under top
    g.fillStyle = lgrad(g, 0, c.top + 24, 0, c.top + 80, [[0, 'rgba(20,8,2,0.5)'], [1, 'rgba(20,8,2,0)']]);
    g.fillRect(c.x0, c.top + 24, c.x1 - c.x0, 56);
    // eucalyptus basket on mid shelf (left)
    wickerBody(g, 118, 790, 120, 84, rnd, { taper: 0.1 });
    for (var e = 0; e < 7; e++) eucalyptus(g, 118 + (e - 3) * 8, 708, 70 + e * 18 + rnd() * 10, 600 + rnd() * 30, rnd);
    for (var lv = 0; lv < 6; lv++) lavenderStalk(g, 120 + (lv - 2) * 6, 710, 120 + (lv - 2.5) * 22, 610 + rnd() * 20, rnd, true);
    // clothespin jar on mid shelf
    jar(g, 330, 790, 52, 92, function (gg, x, y, w, h) {
      for (var i = 0; i < 9; i++) {
        var px = x - w / 2 + 8 + i * (w - 16) / 8, ang = (rnd() - 0.5) * 0.3;
        gg.save();
        gg.translate(px, y - h * 0.15);
        gg.rotate(ang);
        U.rr(gg, -3, -h * 0.72, 6, h * 0.72, 2);
        gg.fillStyle = lgrad(gg, -3, 0, 3, 0, [[0, '#e9c79a'], [1, '#a77a48']]);
        gg.fill();
        gg.fillStyle = '#8a8a8a';
        gg.fillRect(-3.5, -h * 0.45, 7, 3);
        gg.restore();
      }
    });
    // bottom board & base
    woodBoard(g, c.x0, c.bot - 8, c.x1 - c.x0, 22, rnd);
    // right post
    U.rr(g, c.x1 - 38, c.top + 10, 38, c.bot - c.top + 4, 4);
    g.fillStyle = lgrad(g, c.x1 - 38, 0, c.x1, 0, [[0, '#9a6036'], [0.35, '#c88a55'], [1, '#7a4524']]);
    g.fill();
    // left post
    U.rr(g, c.x0, c.top + 10, 26, c.bot - c.top + 4, 4);
    g.fillStyle = lgrad(g, c.x0, 0, c.x0 + 26, 0, [[0, '#7d4a28'], [1, '#b77c4a']]);
    g.fill();
    // top board (thick)
    g.fillStyle = 'rgba(80,45,20,0.25)';
    g.fillRect(c.x0, c.top - 6, c.x1 - c.x0 + 6, 8);
    woodBoard(g, c.x0, c.top - 10, c.x1 - c.x0 + 12, 34, rnd);

    // --- items on top (back to front)
    // lavender basket
    var lbx = 104;
    for (var l = 0; l < 16; l++) lavenderStalk(g, lbx + (l - 7) * 3, c.top - 50, lbx + (l - 7.5) * 9 + (rnd() - 0.5) * 10, 360 + rnd() * 60 + Math.abs(l - 7.5) * 7, rnd, false);
    for (var e2 = 0; e2 < 5; e2++) eucalyptus(g, lbx + (e2 - 2) * 8, c.top - 50, lbx - 30 + e2 * 22, 400 + rnd() * 40, rnd);
    wickerBody(g, lbx, c.top - 6, 104, 62, rnd, { taper: 0.12 });
    // small pot with plant
    var ppx = 252;
    for (var pl = 0; pl < 10; pl++) {
      var a = -Math.PI / 2 + (pl - 4.5) * 0.25;
      var ln = 50 + rnd() * 40;
      g.strokeStyle = '#6d8a4c';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(ppx, c.top - 36);
      var ex = ppx + Math.cos(a) * ln, ey = c.top - 36 + Math.sin(a) * ln;
      g.quadraticCurveTo(ppx + Math.cos(a) * ln * 0.3, c.top - 36 + Math.sin(a) * ln * 0.6, ex, ey);
      g.stroke();
      leaf(g, ex, ey, a - 0.4, 12, 5, '#a7cf84', '#5a8a42');
      leaf(g, ex, ey, a + 0.4, 12, 5, '#a7cf84', '#5a8a42');
    }
    terracotta(g, ppx, c.top - 4, 52, 42, rnd);
    U.ellipse(g, ppx, c.top - 44, 22, 7, 0);
    g.fillStyle = '#7da452';
    g.fill();
    // clothespin jar small on top
    jar(g, 186, c.top - 4, 44, 68, function (gg, x, y, w, h) {
      for (var i = 0; i < 6; i++) {
        var px = x - w / 2 + 8 + i * (w - 16) / 5;
        gg.save();
        gg.translate(px, y - h * 0.12);
        gg.rotate((rnd() - 0.5) * 0.4);
        U.rr(gg, -2.6, -h * 0.75, 5.2, h * 0.75, 2);
        gg.fillStyle = lgrad(gg, -3, 0, 3, 0, [[0, '#edcfa5'], [1, '#a77a48']]);
        gg.fill();
        gg.restore();
      }
    });
    // moss terrarium
    var tx = 330;
    jar(g, tx, c.top - 4, 70, 88, function (gg, x, y, w, h) {
      U.ellipse(gg, x, y - h * 0.32, w * 0.42, h * 0.2, 0);
      gg.fillStyle = '#7f9f42';
      gg.fill();
      for (var m = 0; m < 30; m++) {
        U.circle(gg, x + (rnd() - 0.5) * w * 0.7, y - h * 0.38 - rnd() * h * 0.1, 3 + rnd() * 3);
        gg.fillStyle = rnd() < 0.5 ? '#a9c45a' : '#6f8d34';
        gg.fill();
      }
    }, true);
    // soap dish (soap itself is interactive)
    U.ellipse(g, 66, c.top - 6, 56, 13, 0);
    g.fillStyle = lgrad(g, 0, c.top - 18, 0, c.top + 6, [[0, '#d8c4a6'], [1, '#8e7356']]);
    g.fill();
    U.ellipse(g, 66, c.top - 12, 48, 8, 0);
    g.fillStyle = '#b9a184';
    g.fill();
  }

  function jar(g, cx, by, w, h, content, lid) {
    var x = cx - w / 2, y = by - h;
    g.save();
    U.rr(g, x, y + 8, w, h - 8, 10);
    g.fillStyle = 'rgba(210,230,230,0.22)';
    g.fill();
    g.clip();
    if (content) content(g, cx, by, w, h);
    g.restore();
    // glass highlights
    U.rr(g, x, y + 8, w, h - 8, 10);
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 1.4;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    U.rr(g, x + 5, y + 14, 4, h - 30, 2);
    g.fill();
    // rim / lid
    U.rr(g, x + 2, y + 2, w - 4, 10, 3);
    g.fillStyle = lid ? '#cfc6bb' : 'rgba(230,240,240,0.5)';
    g.fill();
    if (lid) {
      U.ellipse(g, cx, y - 2, w * 0.3, 8, 0);
      g.fillStyle = '#ddd3c6';
      g.fill();
      U.circle(g, cx, y - 10, 6);
      g.fillStyle = '#c9a77d';
      g.fill();
    }
  }

  function drawFloor(g, L, rnd) {
    var W = L.W, fy = L.floorY, H = L.H;
    g.fillStyle = lgrad(g, 0, fy, 0, H, [[0, '#c48f5d'], [0.25, '#d9a46c'], [1, '#b47a4c']]);
    g.fillRect(0, fy, W, H - fy);
    // light pool
    g.fillStyle = rgrad(g, L.mx - 40, 930, 10, 620, [[0, 'rgba(255,215,160,0.55)'], [0.5, 'rgba(255,200,140,0.2)'], [1, 'rgba(255,200,140,0)']]);
    g.fillRect(0, fy, W, H - fy);
    // tiles in perspective
    var vx = L.mx, vy = -900;
    var rows = [fy, fy + 14, fy + 34, fy + 62, fy + 98, fy + 150, H + 10];
    for (var r = 0; r < rows.length - 1; r++) {
      var y0 = rows[r], y1 = rows[r + 1];
      var x = -60 - rnd() * 80;
      var tw = 110 + r * 34;
      while (x < W + 60) {
        var w = tw * (0.7 + rnd() * 0.6);
        var f0 = (y0 - vy) / (fy - vy), f1 = (y1 - vy) / (fy - vy);
        var xa = vx + (x - vx) * f0, xb = vx + (x + w - vx) * f0;
        var xc = vx + (x + w - vx) * f1, xd = vx + (x - vx) * f1;
        g.beginPath();
        g.moveTo(xa + 1.5, y0 + 1);
        g.lineTo(xb - 1.5, y0 + 1);
        g.lineTo(xc - 1.5, y1 - 1);
        g.lineTo(xd + 1.5, y1 - 1);
        g.closePath();
        var shade = rnd() * 0.14 - 0.07;
        g.fillStyle = shade > 0 ? 'rgba(255,235,200,' + shade * 1.6 + ')' : 'rgba(110,60,30,' + -shade * 1.4 + ')';
        g.fill();
        g.strokeStyle = 'rgba(110,62,32,0.45)';
        g.lineWidth = 1.6;
        g.stroke();
        // edge highlight
        g.strokeStyle = 'rgba(255,230,190,0.25)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(xa + 2, y0 + 2.5);
        g.lineTo(xb - 2, y0 + 2.5);
        g.stroke();
        x += w;
      }
    }
    // wall-floor contact shadow
    g.fillStyle = lgrad(g, 0, fy - 14, 0, fy + 16, [[0, 'rgba(70,35,15,0)'], [0.5, 'rgba(70,35,15,0.35)'], [1, 'rgba(70,35,15,0)']]);
    g.fillRect(0, fy - 14, W, 30);
    // machine contact shadow
    var b = L.body;
    g.fillStyle = rgrad(g, (b.x0 + b.x1) / 2, b.y1 + 6, 10, (b.x1 - b.x0) * 0.62, [[0, 'rgba(60,28,10,0.55)'], [0.6, 'rgba(60,28,10,0.22)'], [1, 'rgba(60,28,10,0)']]);
    g.save();
    g.translate(0, b.y1 + 6);
    g.scale(1, 0.12);
    g.beginPath();
    g.arc((b.x0 + b.x1) / 2, 0, (b.x1 - b.x0) * 0.62, 0, Math.PI * 2);
    g.restore();
    g.fill();
  }

  function drawRug(g, L, rnd) {
    var r = L.rug;
    g.save();
    for (var i = 0; i < 9; i++) {
      var f = 1 - i * 0.1;
      U.ellipse(g, r.x, r.y, r.rx * f, r.ry * f, 0);
      g.strokeStyle = i % 2 ? '#e8d6b8' : '#d7c09a';
      g.lineWidth = 13 * (1 - i * 0.05);
      g.stroke();
      // braid texture
      g.strokeStyle = 'rgba(140,105,70,0.35)';
      g.lineWidth = 1;
      g.setLineDash([4, 5]);
      U.ellipse(g, r.x, r.y, r.rx * f, r.ry * f, 0);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
    // knitted blanket in corner
    var bx = L.W - 90, by = 940;
    g.save();
    g.beginPath();
    g.moveTo(bx - 120, 1010);
    g.quadraticCurveTo(bx - 100, by - 30, bx, by - 50);
    g.quadraticCurveTo(bx + 80, by - 60, bx + 120, by - 20);
    g.lineTo(bx + 140, 1010);
    g.closePath();
    g.fillStyle = lgrad(g, bx - 120, by - 50, bx + 120, 1000, [[0, '#f6e7cf'], [1, '#c9ad88']]);
    g.fill();
    g.clip();
    for (var yy = by - 60; yy < 1010; yy += 12) {
      for (var xx = bx - 130; xx < bx + 150; xx += 12) {
        g.strokeStyle = 'rgba(150,115,80,0.35)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(xx, yy);
        g.lineTo(xx + 6, yy + 8);
        g.lineTo(xx + 12, yy);
        g.stroke();
      }
    }
    g.restore();
  }

  function drawBottomLeft(g, L, rnd) {
    // fern pot bottom-left
    for (var f = 0; f < 11; f++) fern(g, 30, 880, -Math.PI / 2 + (f - 5) * 0.28, 90 + rnd() * 50, rnd);
    terracotta(g, 34, 1004, 120, 120, rnd);
    // mushroom
    var mx = 160, my = 945;
    U.rr(g, mx - 9, my - 46, 18, 48, 8);
    g.fillStyle = lgrad(g, mx - 9, 0, mx + 9, 0, [[0, '#fbf0dc'], [1, '#c9b08c']]);
    g.fill();
    g.beginPath();
    g.ellipse(mx, my - 46, 38, 26, 0, Math.PI, 0);
    g.quadraticCurveTo(mx + 30, my - 40, mx, my - 42);
    g.quadraticCurveTo(mx - 30, my - 40, mx - 38, my - 46);
    g.fillStyle = lgrad(g, mx - 38, my - 70, mx + 38, my - 40, [[0, '#e8b48a'], [0.5, '#c27a52'], [1, '#8e4f33']]);
    g.fill();
    var spots = [[-18, -58], [4, -64], [18, -54], [-4, -52], [-26, -50]];
    for (var s = 0; s < spots.length; s++) {
      U.ellipse(g, mx + spots[s][0], my + spots[s][1], 4.5, 3, 0);
      g.fillStyle = 'rgba(255,245,225,0.9)';
      g.fill();
    }
    // pebbles
    pebble(g, 220, 965, 26, 14);
    pebble(g, 262, 975, 18, 10);
    pebble(g, 200, 990, 16, 8);
    pebble(g, 300, 960, 14, 8);
  }

  // ---------------------------------------------------- occluder sprites
  // basket fronts drawn over items
  R.basketFront = function (g, b, rnd) {
    wickerBody(g, b.x, b.y, b.w, b.h, rnd, { taper: 0.1 });
  };
  R.laundryFront = function (g, b, rnd) {
    wickerBody(g, b.x, b.y, b.w, b.h, rnd, { taper: 0.07, rowH: 8 });
    // front handles
    g.strokeStyle = '#c08a4c';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(b.x - b.w / 2 + 6, b.y - b.h + 4, 16, Math.PI * 0.5, Math.PI * 1.4);
    g.stroke();
    g.beginPath();
    g.arc(b.x + b.w / 2 - 6, b.y - b.h + 4, 16, Math.PI * 1.6, Math.PI * 2.5);
    g.stroke();
  };
})();
