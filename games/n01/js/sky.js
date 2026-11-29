/* まほうの洗濯機 — the garden seen through the window (weather + time of day) */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U;
  var S = (N1.Sky = {});
  var cv, g, garden, gardenNight, w = 176, h = 440, k = 1, L;
  var drops = [], stars = [], clouds = [], shoot = null, flowers = [];
  var acc = 0;

  S.init = function (canvas) {
    cv = canvas;
    g = cv.getContext('2d');
    var r = U.rng(31);
    for (var i = 0; i < 40; i++) stars.push({ x: r() * 176, y: r() * 300, s: 0.6 + r() * 1.3, p: r() * 6.28 });
    for (var c = 0; c < 4; c++) clouds.push({ x: r() * 260 - 40, y: 40 + r() * 170, s: 0.7 + r() * 0.7, v: 2 + r() * 3 });
  };

  S.resize = function (lay, cssScale, dpr) {
    L = lay;
    w = L.win.x1 - L.win.x0;
    h = L.win.bot - L.win.top;
    k = cssScale * Math.min(dpr, 2) * 0.5;
    cv.width = Math.ceil(w * k);
    cv.height = Math.ceil(h * k);
    cv.style.left = (L.win.x0 * cssScale) + 'px';
    cv.style.top = (L.win.top * cssScale) + 'px';
    cv.style.width = (w * cssScale) + 'px';
    cv.style.height = (h * cssScale) + 'px';
    buildGarden();
  };

  function buildGarden() {
    garden = U.canvas(w * k, h * k);
    var gg = garden.getContext('2d');
    gg.scale(k, k);
    var r = U.rng(99);
    // far trees (pale, hazy)
    blobs(gg, r, 30, 150, 300, 16, 36, ['rgba(214,224,190,0.55)', 'rgba(235,236,205,0.55)', 'rgba(200,215,185,0.5)']);
    // mid trees
    blobs(gg, r, 30, 200, 380, 18, 46, ['rgba(176,204,120,0.85)', 'rgba(214,226,140,0.8)', 'rgba(150,186,100,0.8)', 'rgba(240,236,170,0.7)']);
    // trunk hints
    for (var t = 0; t < 4; t++) {
      gg.fillStyle = 'rgba(150,130,90,0.35)';
      gg.fillRect(20 + t * 45 + r() * 10, 300, 4, 90);
    }
    // near bushes
    blobs(gg, r, 38, 350, 450, 16, 36, ['rgba(140,176,92,0.95)', 'rgba(178,204,116,0.95)', 'rgba(120,160,80,0.95)']);
    // flowers
    for (var f = 0; f < 46; f++) {
      U.circle(gg, r() * w, 370 + r() * 70, 2 + r() * 3);
      gg.fillStyle = U.pick(['rgba(255,250,240,0.9)', 'rgba(255,215,225,0.9)', 'rgba(255,236,170,0.9)', 'rgba(230,215,255,0.9)']);
      gg.fill();
    }
    // sun bloom on the leaves
    var gr = gg.createRadialGradient(40, 90, 5, 40, 90, 220);
    gr.addColorStop(0, 'rgba(255,250,230,0.55)');
    gr.addColorStop(0.4, 'rgba(255,240,200,0.18)');
    gr.addColorStop(1, 'rgba(255,240,200,0)');
    gg.fillStyle = gr;
    gg.fillRect(0, 0, w, h);
  }
  function blobs(gg, r, n, y0, y1, r0, r1, cols) {
    for (var i = 0; i < n; i++) {
      var x = r() * (w + 40) - 20, y = y0 + r() * (y1 - y0), rad = r0 + r() * (r1 - r0);
      var c = cols[(r() * cols.length) | 0];
      var gr = gg.createRadialGradient(x, y, rad * 0.2, x, y, rad);
      gr.addColorStop(0, c);
      gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
      gg.fillStyle = gr;
      gg.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }

  // env: {day, dusk, night, dawn, cloud, rain, rainbow, t, magic}
  S.draw = function (dt, env) {
    acc += dt;
    if (acc < 1 / 30) return; // 30 fps is plenty for a soft background
    var fdt = acc;
    acc = 0;
    g.setTransform(k, 0, 0, k, 0, 0);
    var day = env.day, dusk = env.dusk, night = env.night, dawn = env.dawn;
    // sky gradient
    var top = U.mix(U.mix(U.mix([0.58, 0.8, 0.95], [0.55, 0.48, 0.72], dusk), [0.1, 0.14, 0.3], night), [0.72, 0.62, 0.8], dawn);
    var mid = U.mix(U.mix(U.mix([0.86, 0.93, 0.96], [0.98, 0.65, 0.48], dusk), [0.16, 0.2, 0.4], night), [0.98, 0.78, 0.78], dawn);
    var bot = U.mix(U.mix(U.mix([1, 0.96, 0.86], [1, 0.82, 0.55], dusk), [0.2, 0.22, 0.38], night), [1, 0.9, 0.8], dawn);
    var grey = env.cloud * 0.6 + env.rain * 0.3;
    top = U.mix(top, [0.62, 0.66, 0.72], grey * (1 - night));
    mid = U.mix(mid, [0.74, 0.76, 0.8], grey * (1 - night));
    var gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, U.css(top));
    gr.addColorStop(0.55, U.css(mid));
    gr.addColorStop(1, U.css(bot));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // stars & moon
    if (night > 0.05) {
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var tw = 0.5 + 0.5 * Math.sin(env.t * 2 + s.p);
        U.circle(g, s.x, s.y, s.s * (0.7 + tw * 0.5));
        g.fillStyle = 'rgba(255,250,220,' + (night * (0.4 + tw * 0.6) * (1 - env.cloud * 0.8)) + ')';
        g.fill();
      }
      var mxp = 120, myp = 90;
      var mg = g.createRadialGradient(mxp, myp, 4, mxp, myp, 70);
      mg.addColorStop(0, 'rgba(255,248,215,' + night * 0.5 + ')');
      mg.addColorStop(1, 'rgba(255,248,215,0)');
      g.fillStyle = mg;
      g.fillRect(0, 0, w, h);
      U.circle(g, mxp, myp, 17);
      g.fillStyle = 'rgba(255,248,220,' + night + ')';
      g.fill();
      U.circle(g, mxp + 8, myp - 5, 15);
      g.fillStyle = U.css(U.mix(top, [0.1, 0.14, 0.3], 0.3), night);
      g.fill();
      // shooting star
      if (!shoot && Math.random() < fdt * 0.04 * night) shoot = { x: 160, y: 30 + Math.random() * 60, life: 1 };
    }
    if (shoot) {
      shoot.x -= 220 * fdt;
      shoot.y += 90 * fdt;
      shoot.life -= fdt * 1.2;
      var sg = g.createLinearGradient(shoot.x, shoot.y, shoot.x + 50, shoot.y - 20);
      sg.addColorStop(0, 'rgba(255,255,230,' + Math.max(0, shoot.life) + ')');
      sg.addColorStop(1, 'rgba(255,255,230,0)');
      g.strokeStyle = sg;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(shoot.x, shoot.y);
      g.lineTo(shoot.x + 50, shoot.y - 20);
      g.stroke();
      if (shoot.life <= 0) { shoot = null; S.shootingStars = (S.shootingStars || 0) + 1; }
    }
    // sun
    var sunA = (day + dawn * 0.7 + dusk * 0.9) * (1 - env.cloud * 0.75);
    if (sunA > 0.02) {
      var sy = 70 + dusk * 250 + dawn * 200, sx = 40 + dusk * 30;
      var sc = U.mix([1, 0.98, 0.88], [1, 0.7, 0.4], dusk);
      var sgr = g.createRadialGradient(sx, sy, 2, sx, sy, 170);
      sgr.addColorStop(0, U.css(sc, sunA));
      sgr.addColorStop(0.1, U.css(sc, sunA * 0.7));
      sgr.addColorStop(0.35, U.css(sc, sunA * 0.12));
      sgr.addColorStop(1, U.css(sc, 0));
      g.fillStyle = sgr;
      g.fillRect(0, 0, w, h);
    }
    // garden (tinted by time of day)
    g.globalAlpha = 1;
    g.drawImage(garden, 0, 0, w, h);
    var tint = U.mix(U.mix([1, 1, 1], [1, 0.7, 0.5], dusk * 0.6), [0.12, 0.16, 0.32], night * 0.85);
    tint = U.mix(tint, [0.75, 0.78, 0.82], env.rain * 0.4 * (1 - night));
    if (dusk + night + env.rain > 0.01) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = U.css(tint);
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }
    // clouds
    for (var c = 0; c < clouds.length; c++) {
      var cl = clouds[c];
      cl.x += cl.v * fdt * (1 + env.rain);
      if (cl.x > w + 80) cl.x = -90;
      var ca = 0.25 + env.cloud * 0.6;
      var ccol = U.mix(U.mix([1, 1, 1], [1, 0.8, 0.7], dusk), [0.35, 0.38, 0.5], night);
      ccol = U.mix(ccol, [0.8, 0.82, 0.86], env.rain * 0.5);
      for (var b = 0; b < 5; b++) {
        var bx = cl.x + (b - 2) * 18 * cl.s, by = cl.y - Math.abs(b - 2) * -4 * cl.s - (b % 2) * 8 * cl.s;
        var cr = (22 - Math.abs(b - 2) * 4) * cl.s;
        var cg = g.createRadialGradient(bx, by, cr * 0.2, bx, by, cr);
        cg.addColorStop(0, U.css(ccol, ca));
        cg.addColorStop(1, U.css(ccol, 0));
        g.fillStyle = cg;
        g.fillRect(bx - cr, by - cr, cr * 2, cr * 2);
      }
    }
    // rainbow
    if (env.rainbow * (1 - night * 0.85) > 0.01) {
      g.save();
      g.globalAlpha = env.rainbow * 0.55 * (1 - night * 0.85);
      var cols = ['#ff6b6b', '#ffb35c', '#ffe66b', '#7ee081', '#6bc6ff', '#a98bff'];
      g.lineWidth = 7;
      for (var rb = 0; rb < cols.length; rb++) {
        g.strokeStyle = cols[rb];
        g.beginPath();
        g.arc(w * 0.75, 340, 190 - rb * 7, Math.PI * 1.05, Math.PI * 1.75);
        g.stroke();
      }
      g.restore();
    }
    // rain streaks
    if (env.rain > 0.02) {
      g.strokeStyle = 'rgba(225,235,250,' + 0.35 * env.rain + ')';
      g.lineWidth = 1;
      g.beginPath();
      for (var rs = 0; rs < 50 * env.rain; rs++) {
        var rx = Math.random() * (w + 40), ry = Math.random() * h;
        g.moveTo(rx, ry);
        g.lineTo(rx - 5, ry + 16);
      }
      g.stroke();
      // droplets on glass
      if (Math.random() < fdt * 9 * env.rain && drops.length < 40) drops.push({ x: Math.random() * w, y: Math.random() * h * 0.8, r: 1.5 + Math.random() * 3, v: 0, trail: [] });
    }
    for (var d = drops.length - 1; d >= 0; d--) {
      var dp = drops[d];
      if (dp.r > 2.6 && Math.random() < 0.5) dp.v = U.approach(dp.v, 30 + dp.r * 8, 4, fdt);
      else dp.v *= 0.9;
      dp.y += dp.v * fdt;
      if (dp.v > 5 && Math.random() < 0.3) dp.trail.push({ x: dp.x, y: dp.y, a: 1 });
      for (var tr = dp.trail.length - 1; tr >= 0; tr--) {
        var tt = dp.trail[tr];
        tt.a -= fdt * 0.25;
        if (tt.a <= 0) { dp.trail.splice(tr, 1); continue; }
        U.circle(g, tt.x, tt.y, dp.r * 0.35);
        g.fillStyle = 'rgba(235,245,255,' + tt.a * 0.4 + ')';
        g.fill();
      }
      U.circle(g, dp.x, dp.y, dp.r);
      g.fillStyle = 'rgba(200,215,230,0.35)';
      g.fill();
      U.circle(g, dp.x - dp.r * 0.3, dp.y - dp.r * 0.35, dp.r * 0.4);
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fill();
      if (dp.y > h + 5 || (env.rain < 0.05 && Math.random() < fdt * 0.3)) drops.splice(d, 1);
    }
    // warm haze at sill
    var hz = g.createLinearGradient(0, h * 0.6, 0, h);
    hz.addColorStop(0, 'rgba(255,230,190,0)');
    hz.addColorStop(1, 'rgba(255,230,190,' + (0.35 * (day + dusk)) + ')');
    g.fillStyle = hz;
    g.fillRect(0, 0, w, h);
  };
  S.dropCount = function () { return drops.length; };
})();
