/* まほうの洗濯機 — bubbles, foam, drops, puddles, particles, persistent stains */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U;
  var F = (N1.FX = {});
  F.bubbles = [];
  F.foam = [];
  F.drops = [];
  F.puddles = [];
  F.parts = [];
  F.streaks = [];
  F.stainCount = 0;
  F.glitter = 0;
  var SP = (F.spr = {});
  var stainCv, stainG, stainScale = 1, L;

  // ------------------------------------------------------------ sprites
  F.buildSprites = function () {
    // soap bubble (iridescent rim)
    var n = 128, c = U.canvas(n, n), g = c.getContext('2d');
    var gr = g.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n / 2);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.72, 'rgba(230,240,255,0.06)');
    gr.addColorStop(0.9, 'rgba(255,255,255,0.28)');
    gr.addColorStop(0.97, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, n, n);
    var hues = [0.0, 0.12, 0.3, 0.5, 0.62, 0.8];
    g.lineWidth = n * 0.035;
    for (var i = 0; i < 12; i++) {
      g.strokeStyle = U.css(U.hsl(hues[i % 6], 0.9, 0.7), 0.32);
      g.beginPath();
      g.arc(n / 2, n / 2, n * 0.455, i * 0.52, i * 0.52 + 0.6);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.ellipse(n * 0.33, n * 0.3, n * 0.1, n * 0.055, -0.7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    U.circle(g, n * 0.68, n * 0.72, n * 0.035);
    g.fill();
    SP.bubble = c;

    // foam puff: soft white, no hard rim so overlapping puffs merge into one mass
    var m = 128, fc = U.canvas(m, m), fg = fc.getContext('2d');
    var fgr = fg.createRadialGradient(m * 0.42, m * 0.36, m * 0.02, m * 0.5, m * 0.5, m * 0.5);
    fgr.addColorStop(0, '#ffffff');
    fgr.addColorStop(0.5, '#fdfcfb');
    fgr.addColorStop(0.78, '#f1ecea');
    fgr.addColorStop(0.9, 'rgba(232,224,222,0.92)');
    fgr.addColorStop(0.97, 'rgba(226,216,212,0.45)');
    fgr.addColorStop(1, 'rgba(226,216,212,0)');
    fg.fillStyle = fgr;
    fg.fillRect(0, 0, m, m);
    var bl = fg.createRadialGradient(m * 0.52, m * 0.86, 1, m * 0.5, m * 0.86, m * 0.42);
    bl.addColorStop(0, 'rgba(232,200,170,0.32)');
    bl.addColorStop(1, 'rgba(232,200,170,0)');
    fg.fillStyle = bl;
    fg.fillRect(0, 0, m, m);
    var r = U.rng(4);
    for (var h = 0; h < 6; h++) {
      var a = r() * 6.28, d = r() * m * 0.3, hx = m / 2 + Math.cos(a) * d, hy = m / 2 + Math.sin(a) * d, hr = 2 + r() * 4;
      fg.strokeStyle = 'rgba(190,180,190,0.28)';
      fg.lineWidth = 1;
      U.circle(fg, hx, hy, hr);
      fg.stroke();
      U.circle(fg, hx - hr * 0.3, hy - hr * 0.3, hr * 0.3);
      fg.fillStyle = 'rgba(255,255,255,0.95)';
      fg.fill();
    }
    SP.foam = fc;

    SP.glow = U.glowSprite(64, [1, 0.85, 0.55], 0.2);
    SP.glowW = U.glowSprite(64, [1, 1, 1], 0.2);
    SP.glowB = U.glowSprite(64, [0.75, 0.95, 0.6], 0.15);
    // sparkle
    var s = U.canvas(64, 64), sg = s.getContext('2d');
    var sgr = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
    sgr.addColorStop(0, 'rgba(255,255,240,0.9)');
    sgr.addColorStop(0.2, 'rgba(255,245,200,0.35)');
    sgr.addColorStop(1, 'rgba(255,245,200,0)');
    sg.fillStyle = sgr;
    sg.fillRect(0, 0, 64, 64);
    sg.translate(32, 32);
    N1.Items.star4(sg, 0, 0, 28, 'rgba(255,255,245,1)');
    SP.spark = s;
  };

  // ------------------------------------------------------------ stain layer
  F.initStain = function (cv, lay, cssScale, dpr) {
    L = lay;
    stainCv = cv;
    stainScale = cssScale * Math.min(dpr, 1.5);
    cv.width = Math.ceil(L.W * stainScale);
    cv.height = Math.ceil(L.H * stainScale);
    cv.style.width = (L.W * cssScale) + 'px';
    cv.style.height = (L.H * cssScale) + 'px';
    stainG = cv.getContext('2d');
    stainG.setTransform(stainScale, 0, 0, stainScale, 0, 0);
  };
  F.bakePuddle = function (p) {
    if (!stainG) return;
    var g = stainG;
    var ry = p.r * (p.surf === 'floor' ? 0.34 : 0.3);
    var c = p.c;
    g.save();
    g.globalAlpha = 0.09 + Math.min(0.08, p.sat * 0.1);
    U.ellipse(g, p.x, p.y, p.r * 0.95, ry * 0.95, 0);
    g.fillStyle = U.css(U.mix([0.55, 0.38, 0.25], c, 0.55));
    g.fill();
    g.globalAlpha = 0.16 + Math.min(0.1, p.sat * 0.12);
    g.lineWidth = 1.6;
    g.strokeStyle = U.css(U.mix([0.5, 0.33, 0.2], c, 0.65));
    U.ellipse(g, p.x, p.y, p.r, ry, 0);
    g.stroke();
    g.restore();
    F.stainCount++;
  };
  F.bakeGlitter = function (x, y, col) {
    if (!stainG) return;
    stainG.fillStyle = U.css(col || [1, 0.95, 0.75], 0.8);
    stainG.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
    F.glitter++;
    F.stainCount++;
  };
  F.bakePetal = function (x, y, col, rot) {
    if (!stainG) return;
    stainG.save();
    stainG.translate(x, y);
    stainG.rotate(rot || 0);
    U.ellipse(stainG, 0, 0, 3.2, 1.6, 0);
    stainG.fillStyle = U.css(col, 0.85);
    stainG.fill();
    stainG.restore();
    F.stainCount++;
  };
  F.bakeFoamMark = function (x, y, r) {
    if (!stainG) return;
    stainG.save();
    stainG.globalAlpha = 0.07;
    U.ellipse(stainG, x, y, r, r * 0.3, 0);
    stainG.fillStyle = '#fff8ec';
    stainG.fill();
    stainG.restore();
    F.stainCount++;
  };

  // ------------------------------------------------------------ spawners
  F.bubble = function (x, y, r, vx, vy, opts) {
    if (F.bubbles.length > 70) F.bubbles.shift();
    var b = { x: x, y: y, r: r, vx: vx || 0, vy: vy || -20, life: 0, max: (opts && opts.max) || 9 + Math.random() * 10, ph: Math.random() * 6.28, carry: null, grow: 0 };
    if (opts) for (var k in opts) b[k] = opts[k];
    F.bubbles.push(b);
    return b;
  };
  F.foamBlob = function (x, y, r, state, vx, vy) {
    if (F.foam.length > 130) {
      // merge into nearest pile instead
      var best = null, bd = 1e9;
      for (var i = 0; i < F.foam.length; i++) {
        var f = F.foam[i];
        if (f.state !== 'pile') continue;
        var d = Math.abs(f.x - x) + Math.abs(f.y - y);
        if (d < bd) { bd = d; best = f; }
      }
      if (best) best.tr = Math.min(78, Math.sqrt(best.tr * best.tr + r * r * 0.35));
      return best;
    }
    var b = { x: x, y: y, r: r * 0.3, tr: r, state: state || 'pile', vx: vx || 0, vy: vy || 0, ph: Math.random() * 6.28, melt: 0.2 + Math.random() * 0.3, floorY: 0, born: 0 };
    F.foam.push(b);
    return b;
  };
  F.drop = function (x, y, vx, vy, col, size, landY) {
    if (F.drops.length > 160) return;
    F.drops.push({ x: x, y: y, vx: vx, vy: vy, c: col || [0.75, 0.85, 1], s: size || 1, landY: landY || (888 + Math.random() * 84), mode: 'fall', trail: null });
  };
  F.part = function (type, x, y, o) {
    if (F.parts.length > 260) F.parts.shift();
    var p = { type: type, x: x, y: y, vx: 0, vy: 0, life: 0, max: 1.2, size: 8, col: [1, 1, 1], rot: 0, vr: 0, g: 0, drag: 0.5 };
    if (o) for (var k in o) p[k] = o[k];
    F.parts.push(p);
    return p;
  };
  F.burst = function (type, x, y, n, spd, o) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.28, s = spd * (0.4 + Math.random() * 0.6);
      var p = { vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6 };
      if (o) for (var k in o) p[k] = o[k];
      F.part(type, x, y, p);
    }
  };
  F.puddleAt = function (x, y, col, amt, surf) {
    var best = null;
    for (var i = 0; i < F.puddles.length; i++) {
      var p = F.puddles[i];
      if (p.surf !== (surf || 'floor')) continue;
      var dx = (p.x - x) / Math.max(10, p.r), dy = (p.y - y) / Math.max(4, p.r * 0.34);
      if (dx * dx + dy * dy < 1.4) { best = p; break; }
    }
    var sat = U.satOf(col || [0.8, 0.85, 1]);
    if (best) {
      best.area += amt * 40;
      best.tr = Math.min(120, Math.sqrt(best.area));
      best.c = U.mix(best.c, col, amt / (amt + best.area / 40));
      best.sat = Math.max(best.sat, sat);
      best.wet = Math.min(1, best.wet + 0.2 * amt);
      return best;
    }
    if (F.puddles.length > 46) {
      var old = F.puddles.shift();
      F.bakePuddle(old);
    }
    var np = { x: x, y: y, r: 2, area: amt * 40, tr: Math.sqrt(amt * 40), c: col || [0.8, 0.85, 1], wet: 1, surf: surf || 'floor', sat: sat, ph: Math.random() * 6 };
    F.puddles.push(np);
    return np;
  };

  // ------------------------------------------------------------ update
  F.update = function (dt, W) {
    var i, b;
    var t = W.t;
    // bubbles
    for (i = F.bubbles.length - 1; i >= 0; i--) {
      b = F.bubbles[i];
      b.life += dt;
      b.ph += dt * 2;
      var wind = W.wind || 0;
      b.vx += (Math.sin(b.ph * 0.9 + b.r) * 14 + wind * 30) * dt;
      b.vy += (-6 - b.r * 0.1) * dt;
      b.vx *= 1 - 0.6 * dt;
      b.vy *= 1 - 0.4 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.grow) b.r = Math.min(b.grow, b.r + dt * 10);
      if (b.carry) { b.carry.x = b.x; b.carry.y = b.y + b.r * 0.15; }
      if (b.life > b.max || b.y < -40 || b.x < -60 || b.x > W.L.W + 60) {
        F.popBubble(b, true);
      }
    }
    // foam
    var fy = W.L.floorY;
    for (i = F.foam.length - 1; i >= 0; i--) {
      var f = F.foam[i];
      f.born += dt;
      f.r = U.approach(f.r, f.tr, 3, dt);
      if (f.state === 'flow') {
        f.vy = Math.min(f.vy + 60 * dt, 70);
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= 1 - 1.2 * dt;
        if (f.y >= f.floorY) {
          f.y = f.floorY;
          f.state = 'pile';
          f.vx = (Math.random() - 0.5) * 30;
          f.tr *= 1.1;
        }
      } else if (f.state === 'pile') {
        f.x += f.vx * dt;
        f.vx *= 1 - 2.5 * dt;
        // melt
        f.tr -= f.melt * dt * (W.foamMelt || 1);
        if (f.tr < 5) {
          F.bakeFoamMark(f.x, f.y + f.r * 0.3, f.r * 2.2);
          if (Math.random() < 0.4) F.puddleAt(f.x, Math.max(fy + 12, f.y + 6), [0.9, 0.92, 1], 0.4, 'floor');
          F.foam.splice(i, 1);
          continue;
        }
      } else if (f.state === 'held') {
        // stuck on machine front (slowly slides)
        f.y += 4 * dt;
        f.tr -= f.melt * 0.6 * dt;
        if (f.tr < 5) { F.foam.splice(i, 1); continue; }
      }
    }
    // relax pile spacing (cheap, alternate frames)
    if ((W.frame & 1) === 0) {
      for (i = 0; i < F.foam.length; i++) {
        var a = F.foam[i];
        if (a.state !== 'pile') continue;
        for (var j = i + 1; j < F.foam.length; j++) {
          var c = F.foam[j];
          if (c.state !== 'pile') continue;
          var dx = c.x - a.x, dy = (c.y - a.y) * 2;
          var rr = (a.r + c.r) * 0.62;
          var d2 = dx * dx + dy * dy;
          if (d2 < rr * rr && d2 > 0.01) {
            var d = Math.sqrt(d2), push = (rr - d) * 0.5 / d;
            a.x -= dx * push * 0.5;
            c.x += dx * push * 0.5;
            a.y -= dy * push * 0.05;
            c.y += dy * push * 0.05;
          }
        }
        if (a.y < fy + 6) a.y = fy + 6;
        if (a.y > 990) a.y = 990;
      }
    }
    // drops
    for (i = F.drops.length - 1; i >= 0; i--) {
      var dp = F.drops[i];
      if (dp.mode === 'fall') {
        dp.vy += 900 * dt;
        var ny = dp.y + dp.vy * dt;
        dp.x += dp.vx * dt;
        // machine top?
        var top = W.machineTopAt(dp.x);
        if (top !== null && dp.y < top && ny >= top && dp.landY > top + 20) {
          dp.y = top;
          dp.mode = 'run';
          dp.dir = dp.x < W.L.mx ? -1 : 1;
          dp.v = 10;
          dp.trail = [];
          F.streaks.push(dp.trail);
          N1.Audio.drip(W.pan(dp.x));
          continue;
        }
        var shelf = W.shelfAt ? W.shelfAt(dp.x, dp.y, ny) : null;
        if (shelf !== null) {
          F.puddleAt(dp.x, shelf, dp.c, dp.s * 0.6, 'shelf');
          F.drops.splice(i, 1);
          continue;
        }
        dp.y = ny;
        if (dp.y >= dp.landY) {
          F.puddleAt(dp.x, dp.landY, dp.c, dp.s, 'floor');
          if (Math.random() < 0.5) N1.Audio.drip(W.pan(dp.x));
          if (Math.random() < 0.4) F.part('splash', dp.x, dp.landY, { max: 0.35, size: 3 + dp.s * 2 });
          F.drops.splice(i, 1);
        }
      } else if (dp.mode === 'run') {
        // run along the machine top then down the side
        dp.v = Math.min(dp.v + 50 * dt, 140);
        var b0 = W.L.body;
        dp.x += dp.dir * dp.v * dt;
        var ty = W.machineTopAt(dp.x);
        if (ty === null || (dp.dir < 0 && dp.x <= b0.x0 + 2) || (dp.dir > 0 && dp.x >= b0.x1 + b0.side - 2)) {
          dp.mode = 'side';
          dp.x = dp.dir < 0 ? b0.x0 + 1 : b0.x1 + b0.side - 2;
        } else dp.y = ty;
        if (dp.trail) dp.trail.push({ x: dp.x, y: dp.y, a: 1 });
      } else if (dp.mode === 'side') {
        dp.v = Math.min(dp.v + 80 * dt, 160);
        dp.y += dp.v * dt;
        var sx = W.machineSideX ? W.machineSideX(dp.y, dp.dir) : dp.x;
        if (sx !== null) dp.x = sx;
        if (dp.trail && Math.random() < 0.6) dp.trail.push({ x: dp.x, y: dp.y, a: 1 });
        if (dp.y >= W.L.body.y1 - 4) {
          F.puddleAt(dp.x + dp.dir * 8, W.L.body.y1 + 10, dp.c, dp.s * 1.2, 'floor');
          N1.Audio.drip(W.pan(dp.x));
          F.drops.splice(i, 1);
        }
      }
    }
    // streak trails fade
    for (i = F.streaks.length - 1; i >= 0; i--) {
      var tr = F.streaks[i];
      for (var k = tr.length - 1; k >= 0; k--) {
        tr[k].a -= dt * 0.12;
        if (tr[k].a <= 0) tr.splice(k, 1);
      }
      if (!tr.length) F.streaks.splice(i, 1);
    }
    // puddles
    var dryMul = W.dryMul || 1;
    for (i = F.puddles.length - 1; i >= 0; i--) {
      var p = F.puddles[i];
      p.r = U.approach(p.r, p.tr, 1.6, dt);
      p.tr += dt * 0.6; // keep slowly spreading (soaking in)
      p.wet -= dt * 0.018 * dryMul;
      if (p.wet <= 0) {
        F.bakePuddle(p);
        F.puddles.splice(i, 1);
      }
    }
    // particles
    for (i = F.parts.length - 1; i >= 0; i--) {
      var q = F.parts[i];
      q.life += dt;
      q.vy += q.g * dt;
      q.vx *= 1 - q.drag * dt;
      q.vy *= 1 - q.drag * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.rot += q.vr * dt;
      if (q.type === 'petal' && q.y >= q.land) {
        F.bakePetal(q.x, q.land, q.col, q.rot);
        F.parts.splice(i, 1);
        continue;
      }
      if (q.type === 'glit' && q.y >= q.land) {
        F.bakeGlitter(q.x, q.land, q.col);
        F.parts.splice(i, 1);
        continue;
      }
      if (q.life >= q.max) F.parts.splice(i, 1);
    }
  };

  F.popBubble = function (b, natural) {
    var i = F.bubbles.indexOf(b);
    if (i < 0) return;
    F.bubbles.splice(i, 1);
    if (b.carry) {
      b.carry.place = 'fall';
      b.carry.vy = 0;
      b.carry.vx = b.vx;
      b.carry.vr = (Math.random() - 0.5) * 2;
      b.carry.landY = 888 + Math.random() * 90;
      b.carry.home = null;
      b.carry = null;
    }
    F.burst('dot', b.x, b.y, 6 + (b.r / 4) | 0, 60 + b.r * 2, { max: 0.4, size: 2, col: [1, 1, 1], drag: 3 });
    // glitter settles on the floor (persistent)
    var n = 1 + ((b.r / 10) | 0);
    for (var k = 0; k < n; k++) F.part('glit', b.x + (Math.random() - 0.5) * b.r, b.y, { vx: (Math.random() - 0.5) * 30, vy: 10, g: 60, drag: 1.2, max: 30, size: 1.6, land: 890 + Math.random() * 90, col: U.hsl(Math.random(), 0.8, 0.85) });
    if (!natural || b.y > 0) N1.Audio.pop((b.x / (L ? L.W : 1500)) * 1.6 - 0.8);
    F.popped = (F.popped || 0) + 1;
  };

  // ------------------------------------------------------------ draw
  F.drawPuddles = function (g, surf) {
    for (var i = 0; i < F.puddles.length; i++) {
      var p = F.puddles[i];
      if (p.surf !== surf) continue;
      var a = Math.min(1, p.wet * 1.4);
      var ry = p.r * 0.34;
      var base = U.mix([0.62, 0.7, 0.82], p.c, 0.55 + p.sat * 0.3);
      U.ellipse(g, p.x, p.y, p.r, ry, 0);
      g.fillStyle = U.css(base, 0.32 * a);
      g.fill();
      U.ellipse(g, p.x, p.y, p.r, ry, 0);
      g.strokeStyle = U.css(U.shade(base, -0.3), 0.3 * a);
      g.lineWidth = 1.2;
      g.stroke();
      U.ellipse(g, p.x - p.r * 0.25, p.y - ry * 0.3, p.r * 0.45, ry * 0.32, 0);
      g.fillStyle = 'rgba(255,250,240,' + 0.32 * a + ')';
      g.fill();
    }
  };
  F.drawStreaks = function (g) {
    g.lineCap = 'round';
    for (var i = 0; i < F.streaks.length; i++) {
      var tr = F.streaks[i];
      for (var k = 1; k < tr.length; k++) {
        g.strokeStyle = 'rgba(190,210,235,' + tr[k].a * 0.45 + ')';
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(tr[k - 1].x, tr[k - 1].y);
        g.lineTo(tr[k].x, tr[k].y);
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,' + tr[k].a * 0.5 + ')';
        g.lineWidth = 0.9;
        g.stroke();
      }
    }
  };
  F.drawFoam = function (g, filter) {
    var spr = SP.foam;
    for (var i = 0; i < F.foam.length; i++) {
      var f = F.foam[i];
      if (filter && !filter(f)) continue;
      var wob = 1 + Math.sin(f.ph + F.time * 1.6) * 0.03 * (f.state === 'pile' ? 1 : 2);
      var r = f.r * wob;
      g.drawImage(spr, f.x - r, f.y - r * 0.92, r * 2, r * 1.84);
    }
  };
  F.drawDrops = function (g) {
    for (var i = 0; i < F.drops.length; i++) {
      var d = F.drops[i];
      var s = 2.2 + d.s * 1.2;
      g.fillStyle = U.css(U.mix([0.8, 0.88, 1], d.c, 0.5), 0.85);
      g.beginPath();
      if (d.mode === 'fall') {
        g.moveTo(d.x, d.y - s * 2.2);
        g.quadraticCurveTo(d.x + s, d.y, d.x, d.y + s);
        g.quadraticCurveTo(d.x - s, d.y, d.x, d.y - s * 2.2);
      } else {
        g.arc(d.x, d.y, s * 0.9, 0, Math.PI * 2);
      }
      g.fill();
      U.circle(g, d.x - s * 0.3, d.y - s * 0.3, s * 0.35);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fill();
    }
  };
  F.drawBubbles = function (g) {
    var spr = SP.bubble;
    for (var i = 0; i < F.bubbles.length; i++) {
      var b = F.bubbles[i];
      var wob = Math.sin(b.ph * 1.7) * 0.05;
      var fade = Math.min(1, b.life * 4);
      g.globalAlpha = fade;
      g.drawImage(spr, b.x - b.r * (1 + wob), b.y - b.r * (1 - wob), b.r * 2 * (1 + wob), b.r * 2 * (1 - wob));
    }
    g.globalAlpha = 1;
  };
  F.drawParts = function (g, emissive) {
    for (var i = 0; i < F.parts.length; i++) {
      var p = F.parts[i];
      var k = p.life / p.max, a = 1 - k;
      var isEm = p.type === 'spark' || p.type === 'glit' || p.type === 'firefly';
      if (!!emissive !== isEm) continue;
      switch (p.type) {
        case 'spark':
          var s = p.size * (0.6 + Math.sin(k * Math.PI) * 0.8);
          g.globalAlpha = Math.min(1, a * 1.5);
          g.drawImage(SP.spark, p.x - s, p.y - s, s * 2, s * 2);
          g.globalAlpha = 1;
          break;
        case 'glit':
          g.fillStyle = U.css(p.col, 0.9);
          g.fillRect(p.x - 1, p.y - 1, 2, 2);
          break;
        case 'dot':
          U.circle(g, p.x, p.y, p.size * a + 0.3);
          g.fillStyle = U.css(p.col, a * 0.8);
          g.fill();
          break;
        case 'splash':
          g.strokeStyle = 'rgba(220,235,255,' + a * 0.7 + ')';
          g.lineWidth = 1.2;
          U.ellipse(g, p.x, p.y, p.size * (1 + k * 3), p.size * 0.35 * (1 + k * 3), 0);
          g.stroke();
          break;
        case 'heart':
          g.globalAlpha = a;
          N1.Items.heart(g, p.x, p.y, p.size * (0.7 + Math.sin(k * 3) * 0.1), U.css(p.col));
          g.globalAlpha = 1;
          break;
        case 'note':
          g.save();
          g.globalAlpha = a;
          g.translate(p.x, p.y);
          g.rotate(Math.sin(p.life * 4) * 0.3);
          g.fillStyle = U.css(p.col);
          U.ellipse(g, 0, 0, p.size * 0.55, p.size * 0.42, -0.4);
          g.fill();
          g.fillRect(p.size * 0.4, -p.size * 1.6, p.size * 0.16, p.size * 1.6);
          g.beginPath();
          g.moveTo(p.size * 0.56, -p.size * 1.6);
          g.quadraticCurveTo(p.size * 1.2, -p.size * 1.2, p.size * 0.9, -p.size * 0.7);
          g.lineWidth = p.size * 0.16;
          g.strokeStyle = U.css(p.col);
          g.stroke();
          g.restore();
          break;
        case 'petal':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          U.ellipse(g, 0, 0, p.size, p.size * 0.5, 0);
          g.fillStyle = U.css(p.col, Math.min(1, a * 3));
          g.fill();
          g.restore();
          break;
        case 'leaf':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          N1.Room.leaf(g, -p.size / 2, 0, 0, p.size, p.size * 0.32, '#a6cf7e', '#5d8f45', false);
          g.restore();
          break;
        case 'steam':
          U.circle(g, p.x, p.y, p.size * (0.5 + k));
          g.fillStyle = 'rgba(255,255,255,' + a * 0.6 + ')';
          g.fill();
          break;
        case 'star':
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.globalAlpha = a;
          N1.Items.star4(g, 0, 0, p.size, U.css(p.col));
          g.restore();
          break;
        case 'tear':
          g.fillStyle = 'rgba(150,200,255,' + a + ')';
          g.beginPath();
          g.moveTo(p.x, p.y - 4);
          g.quadraticCurveTo(p.x + 3, p.y + 1, p.x, p.y + 3);
          g.quadraticCurveTo(p.x - 3, p.y + 1, p.x, p.y - 4);
          g.fill();
          break;
        case 'ring':
          g.strokeStyle = U.css(p.col, a * 0.6);
          g.lineWidth = 2 * a + 0.5;
          U.circle(g, p.x, p.y, p.size * (0.3 + k * 1.2));
          g.stroke();
          break;
        case 'zz':
          U.circle(g, p.x, p.y, p.size * (0.6 + k * 0.6));
          g.strokeStyle = 'rgba(220,230,255,' + a * 0.8 + ')';
          g.lineWidth = 1.2;
          g.stroke();
          break;
      }
    }
  };
})();
