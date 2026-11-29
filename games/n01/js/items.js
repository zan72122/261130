/* まほうの洗濯機 — laundry items: model, colour state, procedural sprites, faces */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U, R = N1.Room;
  var I = (N1.Items = {});

  // canonical sizes (logical units). hy = hang point offset (from centre), face = face anchor
  I.TYPES = {
    sock: { w: 76, h: 104, hy: -50, face: [-8, -8, 0.8], weight: 0.6, dry: 0.09, cloth: true },
    towel: { w: 112, h: 138, hy: -66, face: [0, -10, 1.0], weight: 1.2, dry: 0.05, cloth: true },
    blanket: { w: 132, h: 146, hy: -70, face: [0, -12, 1.05], weight: 1.4, dry: 0.045, cloth: true },
    shirt: { w: 124, h: 112, hy: -48, face: [0, 2, 1.0], weight: 0.9, dry: 0.07, cloth: true },
    bear: { w: 104, h: 116, hy: -58, face: [0, -30, 1.0], weight: 1.3, dry: 0.04, plush: true },
    bunny: { w: 96, h: 138, hy: -66, face: [0, -14, 0.95], weight: 1.1, dry: 0.045, plush: true },
    cloud: { w: 124, h: 84, hy: -36, face: [0, 6, 1.0], weight: 0.9, dry: 0.06, plush: true },
    star: { w: 104, h: 100, hy: -46, face: [0, 4, 0.95], weight: 0.8, dry: 0.06, plush: true },
    ribbon: { w: 100, h: 74, hy: -24, face: [0, -6, 0.7], weight: 0.3, dry: 0.12, cloth: true },
    mitten: { w: 66, h: 88, hy: -42, face: [4, 4, 0.75], weight: 0.5, dry: 0.09, cloth: true },
    hat: { w: 96, h: 66, hy: -30, face: [0, -4, 0.8], weight: 0.5, dry: 0.1, cloth: true }
  };

  var rybCache = {};
  I.ryb = function (hex) {
    if (!rybCache[hex]) rybCache[hex] = U.rgb2ryb(U.hex(hex));
    return rybCache[hex].slice();
  };

  var nextId = 1;
  I.create = function (type, c1, c2, pat, extra) {
    var it = {
      id: nextId++,
      type: type,
      T: I.TYPES[type],
      c1: I.ryb(c1),
      c2: I.ryb(c2 || c1),
      pat: pat || 'plain',
      wet: 0,
      dirty: 0,
      fluff: 0.2,
      alive: false,
      rainbow: 0,
      scent: 0,
      sparkle: 0,
      washes: 0,
      place: 'home',
      x: 0, y: 0, rot: 0, sc: 1,
      vx: 0, vy: 0, vr: 0,
      face: { emo: 'calm', t: 0, blink: 0, blinkT: 2 + Math.random() * 3 },
      hop: 0, hopV: 0,
      sprite: null, spriteKey: '', spriteForm: '',
      owner: null,
      dyeLeft: 0,
      love: 0,
      madeAt: 0
    };
    if (extra) for (var k in extra) it[k] = extra[k];
    var rgb = U.ryb2rgb(it.c1);
    var vivid = U.satOf(rgb) * Math.max(rgb[0], rgb[1], rgb[2]);
    it.dyeLeft = (0.08 + vivid * 0.95) * (I.TYPES[type].plush ? 0.35 : 1);
    if (I.TYPES[type].plush) it.alive = false;
    return it;
  };

  I.rgb1 = function (it) { return U.ryb2rgb(it.c1); };
  I.rgb2 = function (it) { return U.ryb2rgb(it.c2); };
  I.absorb = function (c) { var m = Math.max(c[0], c[1], c[2]); return 0.03 + 0.92 * Math.pow(1 - m, 1.6); };

  // ------------------------------------------------------------------ sprites
  var K = 2; // sprite pixels per unit, set from main
  I.setScale = function (k) {
    if (Math.abs(k - K) > 0.01) { K = k; I.flush = (I.flush || 0) + 1; }
  };
  function q(v, n) { return Math.round(v * n); }
  function keyOf(it, form) {
    return [form, q(it.c1[0], 24), q(it.c1[1], 24), q(it.c1[2], 24), q(it.c2[0], 24), q(it.c2[1], 24), q(it.c2[2], 24),
      q(it.wet, 4), q(it.dirty, 3), q(it.fluff, 4), q(it.rainbow, 4), q(it.sparkle, 3), q(it.scent, 3), it.alive ? 1 : 0, I.flush || 0].join(',');
  }
  I.formOf = function (it) {
    if (it.place === 'home' && it.home) return it.home.form || 'open';
    return 'open';
  };
  I.dims = function (it, form) {
    var T = it.T;
    if (form === 'folded') return { w: T.w * 1.12, h: 34 };
    if (form === 'rolled') return { w: 104, h: 46 };
    return { w: T.w, h: T.h };
  };
  I.getSprite = function (it, form) {
    var key = keyOf(it, form);
    if (it.spriteKey === key && it.sprite) return it.sprite;
    var d = I.dims(it, form);
    var pad = 16;
    var cw = (d.w + pad * 2), ch = (d.h + pad * 2);
    var cv = it.sprite && it.sprite.cv && it.sprite.cv.width === Math.ceil(cw * K) && it.sprite.cv.height === Math.ceil(ch * K) ? it.sprite.cv : U.canvas(cw * K, ch * K);
    var g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(K, 0, 0, K, cw * K / 2, ch * K / 2);
    paint(g, it, form, d);
    it.sprite = { cv: cv, w: cw, h: ch };
    it.spriteKey = key;
    I.renders = (I.renders || 0) + 1;
    return it.sprite;
  };

  // ---- painting
  function cols(it) {
    var a = U.ryb2rgb(it.c1), b = U.ryb2rgb(it.c2);
    var wetF = it.wet * 0.12;
    if (wetF > 0) { a = U.shade(a, -wetF); b = U.shade(b, -wetF); }
    if (it.dirty > 0) { a = U.mix(a, [0.62, 0.56, 0.5], it.dirty * 0.45); b = U.mix(b, [0.62, 0.56, 0.5], it.dirty * 0.45); }
    return { a: a, b: b };
  }
  function fabricFill(g, x0, y0, x1, y1, c) {
    var gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, U.css(U.shade(c, 0.32)));
    gr.addColorStop(0.45, U.css(c));
    gr.addColorStop(1, U.css(U.warm(U.shade(c, -0.12), 0.25)));
    return gr;
  }
  function knit(g, x0, y0, w, h, alpha) {
    g.strokeStyle = 'rgba(80,50,40,' + alpha + ')';
    g.lineWidth = 0.6;
    g.beginPath();
    for (var y = y0; y < y0 + h; y += 5) {
      for (var x = x0 + ((y / 5) % 2) * 2.5; x < x0 + w; x += 5) {
        g.moveTo(x, y);
        g.lineTo(x + 1.6, y + 2.2);
        g.lineTo(x + 3.2, y);
      }
    }
    g.stroke();
  }
  function terry(g, x0, y0, w, h, alpha) {
    var r = U.rng(5);
    g.fillStyle = 'rgba(255,255,255,' + alpha + ')';
    for (var i = 0; i < (w * h) / 26; i++) g.fillRect(x0 + r() * w, y0 + r() * h, 1.2, 1.2);
    g.fillStyle = 'rgba(60,40,30,' + alpha * 0.6 + ')';
    for (var j = 0; j < (w * h) / 40; j++) g.fillRect(x0 + r() * w, y0 + r() * h, 1, 1);
  }
  function fur(g, path, c, n, len) {
    // soft fur tufts on the silhouette
    var r = U.rng(11);
    g.strokeStyle = U.css(U.shade(c, 0.25), 0.55);
    g.lineWidth = 1;
    for (var i = 0; i < n; i++) {
      var p = path[(r() * path.length) | 0];
      var a = r() * 6.28;
      g.beginPath();
      g.moveTo(p[0], p[1]);
      g.lineTo(p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len);
      g.stroke();
    }
  }
  function afterFx(g, it, d, shapeFn) {
    // rainbow overlay, sparkle, scent, wet gloss, dirt — clipped to shape
    g.save();
    shapeFn();
    g.clip();
    if (it.rainbow > 0.02) {
      g.globalAlpha = Math.min(0.75, it.rainbow * 0.75);
      var hues = [0, 0.08, 0.15, 0.33, 0.55, 0.75];
      var bw = 11;
      for (var i = -12; i < 12; i++) {
        g.fillStyle = U.css(U.hsl(hues[((i % 6) + 6) % 6], 0.85, 0.72));
        g.beginPath();
        g.moveTo(i * bw - d.h, -d.h);
        g.lineTo(i * bw + bw - d.h, -d.h);
        g.lineTo(i * bw + bw + d.h, d.h);
        g.lineTo(i * bw + d.h, d.h);
        g.closePath();
        g.fill();
      }
      g.globalAlpha = 1;
    }
    if (it.dirty > 0.05) {
      var r = U.rng(it.id * 7 + 3);
      for (var j = 0; j < 7; j++) {
        var x = (r() - 0.5) * d.w * 0.8, y = (r() - 0.5) * d.h * 0.8, rr = 6 + r() * 12;
        var gr = g.createRadialGradient(x, y, 0, x, y, rr);
        gr.addColorStop(0, 'rgba(120,100,80,' + 0.35 * it.dirty + ')');
        gr.addColorStop(1, 'rgba(120,100,80,0)');
        g.fillStyle = gr;
        g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      g.strokeStyle = 'rgba(90,70,50,' + 0.35 * it.dirty + ')';
      g.lineWidth = 1;
      for (var c = 0; c < 4; c++) {
        var cx = (r() - 0.5) * d.w * 0.6, cy = (r() - 0.5) * d.h * 0.6;
        g.beginPath();
        g.moveTo(cx - 8, cy);
        g.lineTo(cx - 2, cy - 4);
        g.lineTo(cx + 4, cy + 2);
        g.lineTo(cx + 9, cy - 3);
        g.stroke();
      }
    }
    if (it.scent > 0.05) {
      var r2 = U.rng(it.id * 13 + 1);
      for (var s = 0; s < 9; s++) {
        var sx = (r2() - 0.5) * d.w * 0.8, sy = (r2() - 0.5) * d.h * 0.8;
        for (var p = 0; p < 4; p++) {
          U.circle(g, sx + Math.cos(p * 1.57) * 2.2, sy + Math.sin(p * 1.57) * 2.2, 1.7);
          g.fillStyle = 'rgba(176,140,230,' + 0.85 * it.scent + ')';
          g.fill();
        }
        U.circle(g, sx, sy, 1);
        g.fillStyle = 'rgba(255,240,190,' + it.scent + ')';
        g.fill();
      }
    }
    if (it.sparkle > 0.05) {
      var r3 = U.rng(it.id * 17 + 5);
      for (var t = 0; t < 7; t++) {
        star4(g, (r3() - 0.5) * d.w * 0.85, (r3() - 0.5) * d.h * 0.85, 3 + r3() * 3, 'rgba(255,252,220,' + (0.9 * it.sparkle) + ')');
      }
    }
    // wet gloss
    if (it.wet > 0.1) {
      g.strokeStyle = 'rgba(255,255,255,' + 0.5 * it.wet + ')';
      g.lineWidth = 2;
      g.lineCap = 'round';
      var r4 = U.rng(it.id * 3 + 9);
      for (var wg = 0; wg < 5; wg++) {
        var gx = (r4() - 0.6) * d.w * 0.7, gy = (r4() - 0.5) * d.h * 0.7;
        g.beginPath();
        g.arc(gx, gy, 6 + r4() * 6, -2.4, -1.4);
        g.stroke();
      }
      g.fillStyle = 'rgba(40,60,90,' + 0.05 * it.wet + ')';
      g.fillRect(-d.w, -d.h, d.w * 2, d.h * 2);
    }
    // soft top-left light / bottom shade
    var lg = g.createLinearGradient(-d.w / 2, -d.h / 2, d.w / 2, d.h / 2);
    lg.addColorStop(0, 'rgba(255,240,210,0.22)');
    lg.addColorStop(0.5, 'rgba(255,240,210,0)');
    lg.addColorStop(1, 'rgba(90,50,30,0.16)');
    g.fillStyle = lg;
    g.fillRect(-d.w, -d.h, d.w * 2, d.h * 2);
    g.restore();
    // fluffy halo when dry & fluffy
    if (it.fluff > 0.35 && it.wet < 0.3) {
      g.save();
      shapeFn();
      g.strokeStyle = 'rgba(255,250,240,' + (it.fluff - 0.3) * 0.5 + ')';
      g.lineWidth = 2 + it.fluff * 3;
      g.setLineDash([2, 3]);
      g.stroke();
      g.restore();
    }
  }
  function star4(g, x, y, s, col) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x, y - s);
    g.quadraticCurveTo(x, y, x + s, y);
    g.quadraticCurveTo(x, y, x, y + s);
    g.quadraticCurveTo(x, y, x - s, y);
    g.quadraticCurveTo(x, y, x, y - s);
    g.fill();
  }
  I.star4 = star4;

  function outline(g, c) {
    g.strokeStyle = U.css(U.warm(U.shade(c, -0.35), 0.3), 0.55);
    g.lineWidth = 1.4;
    g.stroke();
  }

  function paint(g, it, form, d) {
    var C = cols(it);
    var t = it.type;
    if (form === 'folded') return paintFolded(g, it, d, C);
    if (form === 'rolled') return paintRolled(g, it, d, C);
    switch (t) {
      case 'sock': return paintSock(g, it, d, C);
      case 'towel': return paintTowel(g, it, d, C, false);
      case 'blanket': return paintTowel(g, it, d, C, true);
      case 'shirt': return paintShirt(g, it, d, C);
      case 'bear': return paintBear(g, it, d, C);
      case 'bunny': return paintBunny(g, it, d, C);
      case 'cloud': return paintCloud(g, it, d, C);
      case 'star': return paintStar(g, it, d, C);
      case 'ribbon': return paintRibbon(g, it, d, C);
      case 'mitten': return paintMitten(g, it, d, C);
      case 'hat': return paintHat(g, it, d, C);
    }
  }

  function sockPath(g) {
    g.beginPath();
    g.moveTo(-26, -52);
    g.lineTo(10, -52);
    g.lineTo(11, 4);
    g.quadraticCurveTo(12, 14, 24, 17);
    g.quadraticCurveTo(42, 22, 40, 36);
    g.quadraticCurveTo(38, 50, 20, 50);
    g.lineTo(-10, 50);
    g.quadraticCurveTo(-32, 50, -31, 30);
    g.lineTo(-27, -48);
    g.closePath();
  }
  function paintSock(g, it, d, C) {
    sockPath(g);
    g.fillStyle = fabricFill(g, -30, -52, 40, 50, C.a);
    g.fill();
    g.save();
    sockPath(g);
    g.clip();
    var acc = C.b;
    if (it.pat === 'stripe') {
      for (var y = -36; y < 52; y += 16) {
        g.fillStyle = fabricFill(g, -30, y, 40, y + 8, acc);
        g.fillRect(-40, y, 90, 8);
      }
    } else if (it.pat === 'dots') {
      for (var yy = -30; yy < 52; yy += 11) for (var xx = -28 + ((yy / 11) % 2) * 5; xx < 44; xx += 11) {
        U.circle(g, xx, yy, 2.6);
        g.fillStyle = U.css(acc);
        g.fill();
      }
    } else if (it.pat === 'stars') {
      for (var sy = -28; sy < 50; sy += 18) for (var sx = -22 + ((sy / 18) % 2) * 9; sx < 40; sx += 18) starShape(g, sx, sy, 4.5, U.css(acc));
    } else if (it.pat === 'rainbowstripe') {
      var hs = [0.0, 0.1, 0.16, 0.33, 0.55, 0.75];
      for (var ry = -36, ri = 0; ry < 52; ry += 9, ri++) {
        g.fillStyle = U.css(U.mix(U.hsl(hs[ri % 6], 0.6, 0.75), C.a, 0.35));
        g.fillRect(-40, ry, 90, 9);
      }
    }
    // heel & toe
    g.fillStyle = fabricFill(g, -32, 30, -10, 52, acc);
    U.ellipse(g, -26, 42, 14, 14, 0);
    g.fill();
    U.ellipse(g, 38, 38, 15, 16, 0);
    g.fill();
    knit(g, -32, -40, 76, 92, 0.12);
    g.restore();
    // cuff
    U.rr(g, -28, -56, 40, 18, 5);
    g.fillStyle = fabricFill(g, -28, -56, 12, -38, it.pat === 'plain' ? U.shade(C.a, 0.08) : acc);
    g.fill();
    g.strokeStyle = 'rgba(60,40,40,0.18)';
    g.lineWidth = 1;
    for (var rx = -24; rx < 12; rx += 4) {
      g.beginPath();
      g.moveTo(rx, -54);
      g.lineTo(rx, -40);
      g.stroke();
    }
    afterFx(g, it, d, sockPath.bind(null, g));
    sockPath(g);
    outline(g, C.a);
  }
  function starShape(g, x, y, r, col) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rr = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = col;
    g.fill();
  }

  function towelPath(g, d) {
    var w = d.w, h = d.h;
    g.beginPath();
    g.moveTo(-w / 2 + 4, -h / 2);
    g.lineTo(w / 2 - 4, -h / 2);
    g.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + 6);
    g.lineTo(w / 2 - 2, h / 2 - 12);
    g.quadraticCurveTo(w / 4, h / 2 - 6, 0, h / 2 - 10);
    g.quadraticCurveTo(-w / 4, h / 2 - 14, -w / 2 + 2, h / 2 - 10);
    g.lineTo(-w / 2, -h / 2 + 6);
    g.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + 4, -h / 2);
    g.closePath();
  }
  function paintTowel(g, it, d, C, plaid) {
    var w = d.w, h = d.h;
    towelPath(g, d);
    g.fillStyle = fabricFill(g, -w / 2, -h / 2, w / 2, h / 2, C.a);
    g.fill();
    g.save();
    towelPath(g, d);
    g.clip();
    if (plaid) {
      g.globalAlpha = 0.5;
      for (var x = -w / 2 + 10; x < w / 2; x += 26) {
        g.fillStyle = U.css(C.b);
        g.fillRect(x, -h / 2, 9, h);
      }
      for (var y = -h / 2 + 10; y < h / 2; y += 26) {
        g.fillStyle = U.css(U.shade(C.b, -0.1));
        g.fillRect(-w / 2, y, w, 9);
      }
      g.globalAlpha = 0.35;
      for (var x2 = -w / 2 + 3; x2 < w / 2; x2 += 26) {
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(x2, -h / 2, 2, h);
      }
      g.globalAlpha = 1;
    } else {
      // bands
      g.fillStyle = U.css(C.b);
      g.fillRect(-w / 2, h / 2 - 34, w, 7);
      g.fillRect(-w / 2, h / 2 - 24, w, 3);
      g.fillRect(-w / 2, -h / 2 + 14, w, 4);
      if (it.pat === 'dots') for (var yy = -h / 2 + 30; yy < h / 2 - 40; yy += 18) for (var xx = -w / 2 + 12 + ((yy / 18) % 2) * 9; xx < w / 2; xx += 18) {
        U.circle(g, xx, yy, 3);
        g.fillStyle = U.css(C.b, 0.8);
        g.fill();
      }
    }
    terry(g, -w / 2, -h / 2, w, h, 0.25);
    // folds (soft vertical shading)
    for (var f = -1; f <= 1; f += 2) {
      var fx = f * w * 0.22;
      var gr = g.createLinearGradient(fx - 10, 0, fx + 10, 0);
      gr.addColorStop(0, 'rgba(80,50,40,0)');
      gr.addColorStop(0.5, 'rgba(80,50,40,0.12)');
      gr.addColorStop(1, 'rgba(255,255,255,0.08)');
      g.fillStyle = gr;
      g.fillRect(fx - 10, -h / 2, 20, h);
    }
    g.restore();
    // fringe
    g.strokeStyle = U.css(U.shade(C.a, 0.15));
    g.lineWidth = 1.5;
    g.beginPath();
    for (var fr = -w / 2 + 4; fr < w / 2 - 2; fr += 4) {
      var by = h / 2 - 10 + Math.sin(fr * 0.08) * 3;
      g.moveTo(fr, by - 2);
      g.lineTo(fr + 0.5, by + 7);
    }
    g.stroke();
    afterFx(g, it, d, towelPath.bind(null, g, d));
    towelPath(g, d);
    outline(g, C.a);
  }

  function shirtPath(g) {
    g.beginPath();
    g.moveTo(-16, -52);
    g.quadraticCurveTo(0, -40, 16, -52);
    g.lineTo(40, -46);
    g.lineTo(62, -22);
    g.lineTo(46, -8);
    g.lineTo(36, -18);
    g.lineTo(37, 50);
    g.quadraticCurveTo(0, 56, -37, 50);
    g.lineTo(-36, -18);
    g.lineTo(-46, -8);
    g.lineTo(-62, -22);
    g.lineTo(-40, -46);
    g.closePath();
  }
  function paintShirt(g, it, d, C) {
    shirtPath(g);
    g.fillStyle = fabricFill(g, -60, -50, 60, 50, C.a);
    g.fill();
    g.save();
    shirtPath(g);
    g.clip();
    if (it.pat === 'stripe') {
      for (var y = -40; y < 56; y += 16) {
        g.fillStyle = U.css(C.b, 0.85);
        g.fillRect(-70, y, 140, 6);
      }
    }
    // motif
    if (it.pat === 'heart' || it.pat === 'plain') heart(g, 0, 6, 15, U.css(C.b));
    if (it.pat === 'star') starShape(g, 0, 6, 16, U.css(C.b));
    // sleeve hems
    g.strokeStyle = U.css(U.shade(C.a, -0.12));
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(62, -22);
    g.lineTo(46, -8);
    g.moveTo(-62, -22);
    g.lineTo(-46, -8);
    g.stroke();
    knit(g, -60, -50, 120, 110, 0.06);
    g.restore();
    // collar
    g.beginPath();
    g.moveTo(-17, -52);
    g.quadraticCurveTo(0, -38, 17, -52);
    g.strokeStyle = U.css(it.pat === 'plain' || it.pat === 'heart' ? U.shade(C.b, 0.1) : C.b);
    g.lineWidth = 4;
    g.stroke();
    afterFx(g, it, d, shirtPath.bind(null, g));
    shirtPath(g);
    outline(g, C.a);
  }
  function heart(g, x, y, s, col) {
    g.beginPath();
    g.moveTo(x, y + s * 0.8);
    g.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35);
    g.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.8);
    g.fillStyle = col;
    g.fill();
  }
  I.heart = heart;

  function plushFill(g, x, y, rx, ry, c) {
    var gr = g.createRadialGradient(x - rx * 0.35, y - ry * 0.4, 1, x, y, Math.max(rx, ry) * 1.1);
    gr.addColorStop(0, U.css(U.shade(c, 0.35)));
    gr.addColorStop(0.55, U.css(c));
    gr.addColorStop(1, U.css(U.warm(U.shade(c, -0.18), 0.3)));
    return gr;
  }
  function blob(g, x, y, rx, ry, c, rot) {
    U.ellipse(g, x, y, rx, ry, rot || 0);
    g.fillStyle = plushFill(g, x, y, rx, ry, c);
    g.fill();
  }
  function bearShape(g) {
    g.beginPath();
    g.ellipse(0, -30, 33, 30, 0, 0, Math.PI * 2);
    g.moveTo(32, 26);
    g.ellipse(0, 26, 32, 31, 0, 0, Math.PI * 2);
  }
  function paintBear(g, it, d, C) {
    var c = C.a, pad = U.shade(C.b, 0.2);
    // legs
    blob(g, -20, 46, 15, 13, c);
    blob(g, 20, 46, 15, 13, c);
    U.ellipse(g, -22, 49, 8, 7, 0);
    g.fillStyle = U.css(pad);
    g.fill();
    U.ellipse(g, 22, 49, 8, 7, 0);
    g.fill();
    // body
    blob(g, 0, 24, 31, 30, c);
    U.ellipse(g, 0, 28, 17, 18, 0);
    g.fillStyle = U.css(U.shade(c, 0.32));
    g.fill();
    // arms
    blob(g, -32, 16, 11, 17, c, 0.5);
    blob(g, 32, 16, 11, 17, c, -0.5);
    // ears
    blob(g, -25, -54, 12, 12, c);
    blob(g, 25, -54, 12, 12, c);
    U.circle(g, -25, -54, 6);
    g.fillStyle = U.css(pad);
    g.fill();
    U.circle(g, 25, -54, 6);
    g.fill();
    // head
    blob(g, 0, -30, 33, 29, c);
    U.ellipse(g, 0, -20, 14, 10, 0);
    g.fillStyle = U.css(U.shade(c, 0.42));
    g.fill();
    U.ellipse(g, 0, -24, 5, 3.6, 0);
    g.fillStyle = '#4a2c22';
    g.fill();
    // stitch
    g.strokeStyle = 'rgba(80,50,30,0.35)';
    g.lineWidth = 1;
    g.setLineDash([2, 2]);
    g.beginPath();
    g.moveTo(0, -2);
    g.lineTo(0, 50);
    g.stroke();
    g.setLineDash([]);
    fur(g, [[-33, -30], [33, -30], [0, -59], [-30, 24], [30, 24], [0, 54], [-25, -66], [25, -66]], c, 60, 3);
    afterFx(g, it, d, bearShape.bind(null, g));
  }
  function bunnyShape(g) {
    g.beginPath();
    g.ellipse(0, -12, 31, 27, 0, 0, Math.PI * 2);
    g.moveTo(28, 36);
    g.ellipse(0, 36, 28, 28, 0, 0, Math.PI * 2);
  }
  function paintBunny(g, it, d, C) {
    var c = C.a, inner = U.mix(C.b, [1, 0.75, 0.8], 0.4);
    // ears
    for (var s = -1; s <= 1; s += 2) {
      g.save();
      g.translate(s * 13, -34);
      g.rotate(s * 0.14);
      blob(g, 0, -24, 10, 28, c);
      U.ellipse(g, 0, -22, 5, 21, 0);
      g.fillStyle = U.css(inner);
      g.fill();
      g.restore();
    }
    blob(g, -16, 60, 13, 9, c);
    blob(g, 16, 60, 13, 9, c);
    blob(g, 0, 36, 27, 27, c);
    U.ellipse(g, 0, 40, 15, 16, 0);
    g.fillStyle = U.css(U.shade(c, 0.4));
    g.fill();
    blob(g, -26, 30, 9, 15, c, 0.5);
    blob(g, 26, 30, 9, 15, c, -0.5);
    blob(g, 0, -12, 31, 27, c);
    U.ellipse(g, 0, -2, 4, 3, 0);
    g.fillStyle = U.css(U.mix(inner, [0.8, 0.45, 0.5], 0.4));
    g.fill();
    fur(g, [[-31, -12], [31, -12], [0, -39], [-27, 36], [27, 36], [0, 63]], c, 50, 3);
    afterFx(g, it, d, bunnyShape.bind(null, g));
  }
  function cloudShape(g) {
    g.beginPath();
    g.arc(-34, 10, 24, 0, Math.PI * 2);
    g.moveTo(14 + 30, -8);
    g.arc(14, -8, 30, 0, Math.PI * 2);
    g.moveTo(-14 + 26, -14);
    g.arc(-14, -14, 26, 0, Math.PI * 2);
    g.moveTo(40 + 22, 12);
    g.arc(40, 12, 22, 0, Math.PI * 2);
    g.moveTo(52, 22);
    g.rect(-38, 6, 82, 30);
  }
  function paintCloud(g, it, d, C) {
    var c = C.a;
    cloudShape(g);
    g.fillStyle = plushFill(g, 0, 0, 60, 40, c);
    g.fill();
    // bottom seam
    U.rr(g, -50, 24, 100, 14, 7);
    g.fillStyle = U.css(U.shade(c, -0.08));
    g.fill();
    fur(g, [[-58, 10], [44, -8], [-14, -40], [62, 12], [0, 36]], c, 30, 3);
    afterFx(g, it, d, cloudShape.bind(null, g));
  }
  function starPath(g) {
    g.beginPath();
    var R0 = 48, R1 = 26;
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var r = i % 2 ? R1 : R0;
      var x = Math.cos(a) * r, y = Math.sin(a) * r + 4;
      if (i === 0) g.moveTo(x, y);
      else {
        var pa = -Math.PI / 2 + (i - 0.5) * Math.PI / 5;
        var pr = (i % 2 ? R0 : R1) * 0.78 + (i % 2 ? R1 : R0) * 0.22;
        g.quadraticCurveTo(Math.cos(pa) * pr * 1.02, Math.sin(pa) * pr * 1.02 + 4, x, y);
      }
    }
    g.quadraticCurveTo(Math.cos(-Math.PI / 2 - Math.PI / 10) * 40, Math.sin(-Math.PI / 2 - Math.PI / 10) * 40 + 4, 0, -44);
    g.closePath();
  }
  function paintStar(g, it, d, C) {
    starPath(g);
    g.fillStyle = plushFill(g, 0, 4, 48, 48, C.a);
    g.fill();
    g.save();
    g.lineJoin = 'round';
    g.lineWidth = 8;
    g.strokeStyle = U.css(C.a);
    starPath(g);
    g.stroke();
    g.restore();
    starPath(g);
    g.fillStyle = plushFill(g, 0, 4, 48, 48, C.a);
    g.fill();
    fur(g, [[0, -44], [45, -10], [-45, -10], [28, 44], [-28, 44]], C.a, 30, 3);
    afterFx(g, it, d, starPath.bind(null, g));
  }
  function ribbonPath(g) {
    g.beginPath();
    g.moveTo(0, -6);
    g.bezierCurveTo(-30, -36, -50, -20, -44, 0);
    g.bezierCurveTo(-40, 14, -16, 6, 0, -2);
    g.bezierCurveTo(16, 6, 40, 14, 44, 0);
    g.bezierCurveTo(50, -20, 30, -36, 0, -6);
    g.closePath();
    g.moveTo(-4, 0);
    g.lineTo(-22, 34);
    g.lineTo(-12, 30);
    g.lineTo(-6, 38);
    g.lineTo(2, 2);
    g.lineTo(8, 38);
    g.lineTo(14, 30);
    g.lineTo(24, 34);
    g.lineTo(4, 0);
  }
  function paintRibbon(g, it, d, C) {
    ribbonPath(g);
    g.fillStyle = fabricFill(g, -44, -30, 44, 36, C.a);
    g.fill();
    g.save();
    ribbonPath(g);
    g.clip();
    for (var x = -50; x < 50; x += 12) {
      U.circle(g, x, -10, 2.4);
      g.fillStyle = U.css(C.b, 0.9);
      g.fill();
      U.circle(g, x + 6, 6, 2.4);
      g.fill();
    }
    g.restore();
    U.rr(g, -7, -10, 14, 16, 5);
    g.fillStyle = fabricFill(g, -7, -10, 7, 6, U.shade(C.a, -0.08));
    g.fill();
    afterFx(g, it, d, ribbonPath.bind(null, g));
    ribbonPath(g);
    outline(g, C.a);
  }
  function mittenPath(g) {
    g.beginPath();
    g.moveTo(-22, -40);
    g.lineTo(18, -40);
    g.lineTo(20, -8);
    g.quadraticCurveTo(36, -14, 34, 4);
    g.quadraticCurveTo(32, 16, 22, 18);
    g.quadraticCurveTo(26, 44, 0, 44);
    g.quadraticCurveTo(-26, 44, -24, 14);
    g.closePath();
  }
  function paintMitten(g, it, d, C) {
    mittenPath(g);
    g.fillStyle = fabricFill(g, -26, -40, 34, 44, C.a);
    g.fill();
    g.save();
    mittenPath(g);
    g.clip();
    heart(g, -2, 14, 10, U.css(C.b));
    knit(g, -30, -40, 70, 90, 0.12);
    g.restore();
    U.rr(g, -25, -46, 46, 16, 5);
    g.fillStyle = fabricFill(g, -25, -46, 21, -30, C.b);
    g.fill();
    afterFx(g, it, d, mittenPath.bind(null, g));
    mittenPath(g);
    outline(g, C.a);
  }
  function hatPath(g) {
    g.beginPath();
    g.moveTo(-30, 6);
    g.quadraticCurveTo(-30, -28, 0, -28);
    g.quadraticCurveTo(30, -28, 30, 6);
    g.lineTo(46, 18);
    g.quadraticCurveTo(0, 32, -46, 18);
    g.closePath();
  }
  function paintHat(g, it, d, C) {
    hatPath(g);
    g.fillStyle = fabricFill(g, -46, -28, 46, 30, C.a);
    g.fill();
    g.save();
    hatPath(g);
    g.clip();
    g.fillStyle = U.css(C.b);
    g.fillRect(-40, -2, 80, 8);
    for (var x = -40; x < 40; x += 14) {
      U.circle(g, x, -14, 2.6);
      g.fillStyle = U.css(C.b, 0.7);
      g.fill();
    }
    g.restore();
    afterFx(g, it, d, hatPath.bind(null, g));
    hatPath(g);
    outline(g, C.a);
  }
  function foldPath(g, d) { U.rr(g, -d.w / 2, -d.h / 2, d.w, d.h, 10); }
  function paintFolded(g, it, d, C) {
    var w = d.w, h = d.h;
    foldPath(g, d);
    g.fillStyle = fabricFill(g, -w / 2, -h / 2, w / 2, h / 2, C.a);
    g.fill();
    g.save();
    foldPath(g, d);
    g.clip();
    if (it.type === 'blanket') {
      g.globalAlpha = 0.45;
      for (var x = -w / 2 + 8; x < w / 2; x += 22) {
        g.fillStyle = U.css(C.b);
        g.fillRect(x, -h / 2, 7, h);
      }
      g.globalAlpha = 1;
    } else if (it.type === 'shirt') {
      heart(g, 0, 0, 7, U.css(C.b));
    } else {
      g.fillStyle = U.css(C.b, 0.9);
      g.fillRect(w / 2 - 22, -h / 2, 5, h);
      g.fillRect(w / 2 - 14, -h / 2, 2, h);
    }
    terry(g, -w / 2, -h / 2, w, h, 0.22);
    // fold line & rounded front edge shading
    g.fillStyle = 'rgba(80,45,30,0.18)';
    g.fillRect(-w / 2, h * 0.08, w, 2);
    var gr = g.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, 'rgba(255,245,225,0.3)');
    gr.addColorStop(0.5, 'rgba(255,245,225,0)');
    gr.addColorStop(1, 'rgba(80,40,20,0.22)');
    g.fillStyle = gr;
    g.fillRect(-w / 2, -h / 2, w, h);
    g.restore();
    afterFx(g, it, d, foldPath.bind(null, g, d));
    foldPath(g, d);
    outline(g, C.a);
  }
  function paintRolled(g, it, d, C) {
    var w = d.w, h = d.h;
    var rollPath = function () { U.rr(g, -w / 2, -h / 2, w, h, h / 2); };
    rollPath();
    g.fillStyle = fabricFill(g, 0, -h / 2, 0, h / 2, C.a);
    g.fill();
    g.save();
    rollPath();
    g.clip();
    terry(g, -w / 2, -h / 2, w, h, 0.25);
    g.fillStyle = U.css(C.b, 0.8);
    g.fillRect(w / 2 - 26, -h / 2, 5, h);
    g.restore();
    // spiral end
    var ex = -w / 2 + h / 2;
    U.circle(g, ex, 0, h / 2);
    g.fillStyle = plushFill(g, ex, 0, h / 2, h / 2, U.shade(C.a, 0.08));
    g.fill();
    g.strokeStyle = U.css(U.warm(U.shade(C.a, -0.3), 0.3), 0.7);
    g.lineWidth = 2.2;
    g.beginPath();
    for (var a = 0; a < Math.PI * 6; a += 0.2) {
      var rr = 2 + a * 1.05;
      if (rr > h / 2 - 2) break;
      g.lineTo(ex + Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.stroke();
    afterFx(g, it, d, rollPath);
    rollPath();
    outline(g, C.a);
  }

  // ------------------------------------------------------------------ face
  // emo: calm | happy | dizzy | sleepy | surprised | sad | shy | love | wink
  I.drawFace = function (g, x, y, s, emo, blink, t, eyeCol) {
    var ec = eyeCol || '#3b2622';
    var ex = 9 * s, ey = 0;
    g.save();
    g.translate(x, y);
    // cheeks
    for (var c = -1; c <= 1; c += 2) {
      U.ellipse(g, c * 15 * s, 7 * s, 5.5 * s, 3.4 * s, 0);
      g.fillStyle = emo === 'shy' || emo === 'love' ? 'rgba(255,120,140,0.6)' : 'rgba(255,140,150,0.38)';
      g.fill();
    }
    g.fillStyle = ec;
    g.strokeStyle = ec;
    g.lineCap = 'round';
    g.lineWidth = 2 * s;
    var closed = blink > 0.5;
    for (var e = -1; e <= 1; e += 2) {
      var px = e * ex;
      if (emo === 'happy' || emo === 'love') {
        g.beginPath();
        g.arc(px, ey + 2 * s, 4 * s, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      } else if (emo === 'dizzy') {
        g.beginPath();
        for (var a = 0; a < 9; a += 0.4) g.lineTo(px + Math.cos(a + t * 8 * e) * a * 0.55 * s, ey + Math.sin(a + t * 8 * e) * a * 0.55 * s);
        g.lineWidth = 1.3 * s;
        g.stroke();
        g.lineWidth = 2 * s;
      } else if (emo === 'sleepy' || closed) {
        g.beginPath();
        g.arc(px, ey - 1 * s, 4 * s, Math.PI * 0.15, Math.PI * 0.85);
        g.stroke();
      } else if (emo === 'surprised') {
        U.ellipse(g, px, ey, 4.4 * s, 5.4 * s, 0);
        g.fill();
        U.circle(g, px - 1.2 * s, ey - 1.8 * s, 1.6 * s);
        g.fillStyle = '#fff';
        g.fill();
        g.fillStyle = ec;
      } else if (emo === 'sad') {
        U.ellipse(g, px, ey + 1 * s, 3.2 * s, 3.8 * s, 0);
        g.fill();
        g.beginPath();
        g.moveTo(px - 4 * s, ey - 5 * s - e * 1.5 * s);
        g.lineTo(px + 4 * s, ey - 5 * s + e * 1.5 * s);
        g.lineWidth = 1.4 * s;
        g.stroke();
        g.lineWidth = 2 * s;
        U.circle(g, px - 1 * s, ey - 0.5 * s, 1.1 * s);
        g.fillStyle = '#fff';
        g.fill();
        g.fillStyle = ec;
      } else if (emo === 'wink' && e > 0) {
        g.beginPath();
        g.arc(px, ey + 2 * s, 4 * s, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      } else {
        U.ellipse(g, px, ey, 3.4 * s, 4.2 * s, 0);
        g.fill();
        U.circle(g, px - 1 * s, ey - 1.5 * s, 1.3 * s);
        g.fillStyle = '#fff';
        g.fill();
        g.fillStyle = ec;
      }
    }
    // mouth
    g.lineWidth = 1.8 * s;
    g.beginPath();
    if (emo === 'happy' || emo === 'love') {
      g.moveTo(-5 * s, 6 * s);
      g.quadraticCurveTo(0, 13 * s, 5 * s, 6 * s);
      g.closePath();
      g.fillStyle = '#c4525e';
      g.fill();
      g.stroke();
    } else if (emo === 'surprised') {
      U.ellipse(g, 0, 9 * s, 2.8 * s, 3.4 * s, 0);
      g.fillStyle = '#9b3c48';
      g.fill();
    } else if (emo === 'sad') {
      g.moveTo(-4 * s, 10 * s);
      g.quadraticCurveTo(0, 6 * s, 4 * s, 10 * s);
      g.stroke();
    } else if (emo === 'dizzy') {
      g.moveTo(-5 * s, 8 * s);
      g.quadraticCurveTo(-2.5 * s, 5 * s, 0, 8 * s);
      g.quadraticCurveTo(2.5 * s, 11 * s, 5 * s, 8 * s);
      g.stroke();
    } else if (emo === 'sleepy') {
      U.ellipse(g, 0, 8 * s, 1.8 * s, 2.2 * s, 0);
      g.fillStyle = '#9b3c48';
      g.fill();
    } else {
      g.moveTo(-3.5 * s, 6 * s);
      g.quadraticCurveTo(0, 9.5 * s, 3.5 * s, 6 * s);
      g.stroke();
    }
    g.restore();
  };

  // draw item: (x,y) is the centre; opts {rot, sc, sx, sy, bend, alpha, form}
  I.draw = function (ctx, it, x, y, o) {
    o = o || {};
    var form = o.form || 'open';
    var spr = I.getSprite(it, form);
    var sc = (o.sc || 1) * (1 + (form === 'open' ? it.fluff * 0.1 : 0));
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(sc * (o.sx || 1), sc * (o.sy || 1));
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    var bend = o.bend || 0;
    if (Math.abs(bend) < 0.02) {
      ctx.drawImage(spr.cv, -spr.w / 2, -spr.h / 2, spr.w, spr.h);
    } else {
      // strip-slice cloth bending (anchor at top)
      var N = 7, cw = spr.cv.width, ch = spr.cv.height;
      for (var i = 0; i < N; i++) {
        var t0 = i / N, t1 = (i + 1) / N;
        var off = bend * Math.pow((t0 + t1) / 2, 1.6) * spr.h * 0.22;
        ctx.drawImage(spr.cv, 0, Math.floor(t0 * ch), cw, Math.ceil((t1 - t0) * ch) + 1,
          -spr.w / 2 + off, -spr.h / 2 + t0 * spr.h, spr.w, (t1 - t0) * spr.h + 0.6);
      }
    }
    // face
    if (form === 'open' && (it.T.plush || it.alive)) {
      var f = it.T.face;
      var emo = it.face.emo;
      if (it.T.plush && !it.alive && emo === 'calm') emo = 'still';
      var fx = f[0], fy = f[1];
      if (bend) fx += bend * Math.pow((fy + spr.h / 2) / spr.h, 1.6) * spr.h * 0.22;
      I.drawFace(ctx, fx, fy, f[2], emo === 'still' ? 'calm' : emo, emo === 'still' ? 0 : it.face.blink, it.face.t, it.type === 'cloud' || it.type === 'star' ? '#4a3a5a' : undefined);
    }
    ctx.restore();
  };
})();
