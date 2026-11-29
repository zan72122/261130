/* まほうの洗濯機 — boot, rendering, input */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U, R = N1.Room, I = N1.Items, F = N1.FX, C = N1.Chars, A = N1.Audio, S = N1.Sky, Wt = N1.Water, W = N1.World, MA = N1.MachineArt;

  var stage, cvSky, cvBg, cvStain, cvWater, cvFg, cvFx, tintDiv;
  var gBg, gFg, gFx;
  var V = { cw: 0, ch: 0, dpr: 1, s: 1, Wl: 1500, ox: 0, oy: 0, kFg: 1, kFx: 1, q: 1 };
  var L, MS, OCC = {}, BUN = {};
  var drumBubbles = [], motes = [];
  var pointers = {};
  var last = 0, perfAcc = 0, perfN = 0, perfT = 0;
  var hint = { kind: null, t: 0, cool: 0 };
  var dialPulse = 0;
  var started = false;

  // ------------------------------------------------------------------ boot
  function boot() {
    stage = document.getElementById('stage');
    cvSky = document.getElementById('sky');
    cvBg = document.getElementById('bg');
    cvStain = document.getElementById('stain');
    cvWater = document.getElementById('water');
    cvFg = document.getElementById('fg');
    cvFx = document.getElementById('fx');
    tintDiv = document.getElementById('tint');
    gBg = cvBg.getContext('2d');
    gFg = cvFg.getContext('2d');
    gFx = cvFx.getContext('2d');
    F.buildSprites();
    S.init(cvSky);
    if (!Wt.init(cvWater)) cvWater.style.display = 'none';
    resize(true);
    for (var i = 0; i < 46; i++) motes.push({ x: Math.random() * 900, y: Math.random() * 900, p: Math.random() * 6, v: 4 + Math.random() * 8 });
    window.addEventListener('resize', function () { clearTimeout(resize.t); resize.t = setTimeout(function () { resize(false); }, 150); });
    cvFg.addEventListener('pointerdown', onDown, { passive: false });
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp, { passive: false });
    window.addEventListener('pointercancel', onUp, { passive: false });
    ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick'].forEach(function (ev) {
      document.addEventListener(ev, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { last = 0; A.resume(); } else A.suspend(); });
    started = true;
    document.body.classList.add('ready');
    requestAnimationFrame(loop);
  }

  function resize(first) {
    var cw = window.innerWidth || 1194, ch = window.innerHeight || 834;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var Wl = U.clamp(Math.round((cw / ch) * 1000), 1333, 2100);
    var s = Math.min(cw / Wl, ch / 1000);
    V.cw = cw; V.ch = ch; V.dpr = dpr; V.s = s; V.Wl = Wl;
    V.ox = Math.round((cw - Wl * s) / 2);
    V.oy = Math.round((ch - 1000 * s) / 2);
    stage.style.left = V.ox + 'px';
    stage.style.top = V.oy + 'px';
    stage.style.width = Wl * s + 'px';
    stage.style.height = 1000 * s + 'px';
    L = R.layout(Wl);
    if (first) W.init(L);
    else W.relayout(L);
    // background
    var kb = s * dpr;
    cvBg.width = Math.ceil(Wl * kb);
    cvBg.height = Math.ceil(1000 * kb);
    cvBg.style.width = Wl * s + 'px';
    cvBg.style.height = 1000 * s + 'px';
    gBg.setTransform(kb, 0, 0, kb, 0, 0);
    R.renderBG(gBg, L, kb);
    // stains (keep what was there)
    var old = null;
    if (!first && cvStain.width) { old = U.canvas(cvStain.width, cvStain.height); old.getContext('2d').drawImage(cvStain, 0, 0); }
    F.initStain(cvStain, L, s, dpr);
    if (old) { var sg = cvStain.getContext('2d'); sg.save(); sg.setTransform(1, 0, 0, 1, 0, 0); sg.drawImage(old, 0, 0, cvStain.width, cvStain.height); sg.restore(); }
    sizeDynamic();
    S.resize(L, s, dpr);
  }
  function sizeDynamic() {
    var s = V.s, dpr = V.dpr, Wl = V.Wl;
    V.kFg = s * dpr * V.q;
    cvFg.width = Math.ceil(Wl * V.kFg);
    cvFg.height = Math.ceil(1000 * V.kFg);
    cvFg.style.width = Wl * s + 'px';
    cvFg.style.height = 1000 * s + 'px';
    V.kFx = s * Math.min(dpr, 1.25) * Math.min(1, V.q + 0.1);
    cvFx.width = Math.ceil(Wl * V.kFx);
    cvFx.height = Math.ceil(1000 * V.kFx);
    cvFx.style.width = Wl * s + 'px';
    cvFx.style.height = 1000 * s + 'px';
    tintDiv.style.width = Wl * s + 'px';
    tintDiv.style.height = 1000 * s + 'px';
    Wt.resize(L, s, dpr, 0.72 * V.q + 0.08);
    I.setScale(V.kFg);
    MS = MA.build(L, V.kFg);
    buildOccluders();
    buildBundles();
  }

  function buildOccluders() {
    var k = V.kFg, r = U.rng(3);
    ['basket1', 'basket2'].forEach(function (key) {
      var b = L[key];
      OCC[key] = MA.sprite(b.x - b.w / 2 - 12, b.y - b.h - 12, b.x + b.w / 2 + 12, b.y + 4, k, function (g) { R.basketFront(g, b, r); });
    });
    var lb = L.lbasket;
    OCC.lb = MA.sprite(lb.x - lb.w / 2 - 30, lb.y - lb.h - 30, lb.x + lb.w / 2 + 30, lb.y + 4, k, function (g) { R.laundryFront(g, lb, r); });
  }
  function buildBundles() {
    var k = V.kFg;
    ['lav', 'dry', 'wheat'].forEach(function (kind) {
      var len = 270;
      BUN[kind] = MA.sprite(-60, -10, 60, len + 20, k, function (g) {
        var r = U.rng(kind.length * 31);
        if (kind === 'lav') {
          for (var i = 0; i < 18; i++) R.lavenderStalk(g, (r() - 0.5) * 8, 6, (i - 9) * 4.2 + (r() - 0.5) * 8, len * (0.75 + r() * 0.25), r, i % 3 === 0);
        } else if (kind === 'dry') {
          for (var j = 0; j < 14; j++) {
            var ex = (j - 7) * 5 + (r() - 0.5) * 10, ey = len * (0.6 + r() * 0.35);
            g.strokeStyle = '#8f8763';
            g.lineWidth = 1.2;
            g.beginPath();
            g.moveTo(0, 6);
            g.quadraticCurveTo(ex * 0.3, ey * 0.5, ex, ey);
            g.stroke();
            for (var f = 0; f < 5; f++) {
              U.circle(g, ex + (r() - 0.5) * 10, ey - f * 8 + (r() - 0.5) * 4, 3 + r() * 2);
              g.fillStyle = U.pick(['#e8cdbf', '#d9b8a8', '#f1e1d2', '#c9a7b8']);
              g.fill();
            }
            R.leaf(g, ex * 0.6, ey * 0.55, Math.PI / 2 + (r() - 0.5), 14, 4, '#a7a57a', '#7f7c56', false);
          }
        } else {
          for (var w = 0; w < 14; w++) {
            var wx = (w - 7) * 4.5 + (r() - 0.5) * 8, wy = len * (0.62 + r() * 0.3);
            g.strokeStyle = '#b8955a';
            g.lineWidth = 1.3;
            g.beginPath();
            g.moveTo(0, 6);
            g.quadraticCurveTo(wx * 0.3, wy * 0.5, wx, wy);
            g.stroke();
            for (var e = 0; e < 8; e++) {
              U.ellipse(g, wx + (e % 2 ? 2.5 : -2.5), wy - 26 + e * 4, 2.6, 4.2, e % 2 ? 0.4 : -0.4);
              g.fillStyle = e % 3 ? '#d8b26a' : '#c39a50';
              g.fill();
            }
          }
        }
        // twine tie
        U.rr(g, -9, 2, 18, 12, 4);
        g.fillStyle = '#c8a370';
        g.fill();
        g.strokeStyle = '#9c7646';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(-9, 6);
        g.lineTo(9, 6);
        g.moveTo(-9, 10);
        g.lineTo(9, 10);
        g.stroke();
      });
    });
  }

  // ------------------------------------------------------------------ loop
  function loop(ts) {
    requestAnimationFrame(loop);
    var now = ts / 1000;
    var dt = last ? Math.min(0.05, Math.max(0.001, now - last)) : 0.016;
    last = now;
    if (document.hidden) return;
    var t0 = performance.now();
    try {
      step(dt);
      render(dt);
    } catch (err) {
      // never let one bad frame freeze the world
      W.errors = (W.errors || 0) + 1;
      if (W.errors < 4) console.error(err);
    }
    adaptQuality(performance.now() - t0, dt);
  }
  function step(dt) {
    updateDrags(dt);
    W.update(dt);
    W.updateRides(dt);
    updateDrumBubbles(dt);
    updateMotes(dt);
    ambientBubbles(dt);
    updateHint(dt);
    dialPulse = Math.max(0, dialPulse - dt * 2);
    var M = W.machine;
    A.setLoop('slosh', U.clamp((Math.abs(M.omega) - 0.25) / 4, 0, 1) * 0.9 + (M.stirring ? 0.3 : 0));
    A.setLoop('hum', M.state === 'spin' ? U.clamp(M.omega / 5, 0, 1) : 0);
    A.music(dt, W.night > 0.5 ? 'night' : W.duskAmt > 0.5 ? 'dusk' : 'day', M.state === 'spin' ? 0.6 : 1);
  }
  function render(dt) {
    var M = W.machine;
    var P = waterParams();
    if (Wt.ok) Wt.update(dt, P);
    M.splats.length = 0;
    S.draw(dt, { day: W.dayAmt, dusk: W.duskAmt, night: W.night, dawn: W.dawnAmt, cloud: W.dir.cloud, rain: W.dir.rain, rainbow: W.dir.rainbow, t: W.t, magic: W.magic });
    drawFg(P);
    drawFx();
    updateTint();
  }
  var cpuAcc = 0;
  function adaptQuality(ms, dt) {
    cpuAcc += ms;
    perfAcc += dt * 1000;
    perfN++;
    perfT += dt;
    if (perfT > 3) {
      var avg = perfAcc / perfN;
      W.perf = { frameMs: +avg.toFixed(1), cpuMs: +(cpuAcc / perfN).toFixed(2), q: V.q };
      if (avg > 30 && V.q > 0.62) { V.q = Math.max(0.6, V.q - 0.14); sizeDynamic(); }
      perfAcc = 0; perfN = 0; perfT = 0; cpuAcc = 0;
    }
  }

  function waterParams() {
    var M = W.machine;
    var spin = M.state === 'spin' || M.state === 'slow';
    return {
      omega: M.omega, angle: M.angle, time: W.t, magic: W.magic, foam: Math.min(1.1, M.foam), spin: U.clamp(Math.abs(M.omega) / 3, 0, 1.5),
      glow: M.glow * 0.6 + (M.state === 'done' ? 0.2 + 0.15 * Math.sin(W.t * 3) : 0),
      amb: [1, 1, 1], tint: W.vividDye(), tintA: Math.min(0.9, M.dye.amt * 0.8),
      rainbow: (M.famCount >= 4 && spin ? 1 : 0) + W.dir.rainbow * 0.4, sparkle: Math.min(1, W.magic * 0.6 + (M.add.crystal ? 0.5 : 0)),
      splats: M.splats, stirs: M.stirs, decayP: 0.1, mul: 1, shakeX: W.shake.x, shakeY: W.shake.y
    };
  }

  // ------------------------------------------------------------------ ambient
  function updateDrumBubbles(dt) {
    var M = W.machine;
    var want = 14 + Math.round(W.magic * 22) + Math.round(M.foam * 8);
    if (drumBubbles.length < want && Math.random() < dt * 12) {
      var a = Math.random() * Math.PI * 2, r = Math.random() * L.RG * 0.9;
      drumBubbles.push({ a: a, r: r, s: 3 + Math.random() * (Math.random() < 0.15 ? 18 : 8), life: 0, max: 3 + Math.random() * 5, rise: 6 + Math.random() * 14 });
    }
    for (var i = drumBubbles.length - 1; i >= 0; i--) {
      var b = drumBubbles[i];
      b.life += dt;
      b.a += M.omega * dt * (0.6 + 0.6 * (1 - b.r / L.RG));
      b.r = U.clamp(b.r + Math.sin(b.life * 2 + b.s) * dt * 8, 10, L.RG - 12);
      if (b.life > b.max) drumBubbles.splice(i, 1);
    }
  }
  function updateMotes(dt) {
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i];
      m.p += dt * 0.6;
      m.x += (Math.sin(m.p) * 6 + W.wind * 20 + 3) * dt;
      m.y += (Math.cos(m.p * 0.7) * 4 + 2) * dt;
      if (m.x > 1100 || m.y > 950) { m.x = 80 + Math.random() * 200; m.y = 60 + Math.random() * 300; }
    }
  }
  var ambT = 0;
  function ambientBubbles(dt) {
    ambT -= dt;
    if (ambT > 0) return;
    ambT = 1.2 + Math.random() * 2.4 - W.magic * 0.8;
    // a bubble rises from a foam pile or from the drum seal (world never stops)
    var piles = F.foam.filter(function (f) { return f.state === 'pile'; });
    if (piles.length && Math.random() < 0.6) {
      var p = U.pick(piles);
      F.bubble(p.x, p.y - p.r, 5 + Math.random() * 12, (Math.random() - 0.5) * 20, -25, { max: 6 + Math.random() * 6 });
    } else {
      var a = -Math.PI * (0.15 + Math.random() * 0.7);
      F.bubble(L.mx + Math.cos(a) * L.RO, L.my + Math.sin(a) * L.RO, 4 + Math.random() * 10, Math.cos(a) * 15, -25, { max: 6 + Math.random() * 6 });
    }
  }

  // ------------------------------------------------------------------ tint
  var lastTint = '';
  function updateTint() {
    var c = [1, 0.965, 0.9];
    c = U.mix(c, [1, 0.82, 0.68], W.duskAmt);
    c = U.mix(c, [0.56, 0.54, 0.74], W.night);
    c = U.mix(c, [1, 0.9, 0.9], W.dawnAmt);
    c = U.mix(c, U.mix(c, [0.82, 0.85, 0.92], 0.6), W.dir.rain * (1 - W.night));
    var key = U.css(c);
    if (key !== lastTint) {
      lastTint = key;
      tintDiv.style.backgroundColor = key;
      tintDiv.style.display = c[0] + c[1] + c[2] > 2.98 ? 'none' : 'block';
    }
  }

  // ------------------------------------------------------------------ geometry for items
  function itemInfo(it) {
    var o = { x: it.x, y: it.y, sc: 1, rot: it.rot || 0, form: 'open', bend: 0, sx: 1, sy: 1 };
    var d;
    switch (it.place) {
      case 'rope':
        var hp = W.hangPos(it);
        o.x = hp.x; o.y = hp.y; o.sc = hp.sc; o.rot = it.hangAng; o.bend = it.bend;
        var sq = it.squash || 0;
        o.sx = 1 + sq * 0.12; o.sy = 1 + sq * 0.08 + it.wet * 0.05;
        break;
      case 'home':
        var z = W.zoneById(it.home.zone), s = z.slots[it.home.slot];
        o.form = it.home.form;
        o.sc = it.home.sc;
        d = I.dims(it, o.form);
        o.x = s.x;
        o.y = s.y - (it.hop || 0);
        if (z.id === 'rug' || z.id === 'counter') o.y = s.y - d.h * o.sc * 0.45 - (it.hop || 0);
        o.rot = s.rot + (it.hop ? Math.sin(W.t * 20) * 0.05 : 0);
        if (it.hop) { o.sy = 1.06; o.sx = 0.96; }
        break;
      case 'drum':
        o.sc = 1.0;
        break;
      case 'floor':
        o.sc = 0.9;
        d = I.dims(it, 'open');
        o.y = it.y - d.h * o.sc * 0.32 - (it.hop || 0);
        var sq2 = it.squash || 0;
        o.sx = 1 + sq2 * 0.15; o.sy = 1 - sq2 * 0.18;
        break;
      case 'fly':
        o.sc = it.dsc || 1;
        break;
      case 'drag':
        o.sc = 1.02;
        o.sy = 1 + it.wet * 0.07;
        break;
      case 'carried':
        o.sc = 0.7;
        break;
      case 'bubble':
        o.sc = 0.6;
        o.rot = Math.sin(W.t * 2) * 0.3;
        break;
      case 'fall':
        o.sc = 0.9;
        break;
    }
    return o;
  }
  function drawItem(g, it) {
    var o = itemInfo(it);
    I.draw(g, it, o.x, o.y, { rot: o.rot, sc: o.sc, form: o.form, bend: o.bend, sx: o.sx, sy: o.sy });
  }
  function hitItem(it, x, y, pad) {
    var o = itemInfo(it);
    var d = I.dims(it, o.form);
    var dx = x - o.x, dy = y - o.y;
    var c = Math.cos(-o.rot), s = Math.sin(-o.rot);
    var lx = dx * c - dy * s, ly = dx * s + dy * c;
    var sc = o.sc * (1 + it.fluff * 0.1);
    return Math.abs(lx) < d.w * sc * 0.5 + (pad || 6) && Math.abs(ly) < d.h * sc * 0.5 + (pad || 6);
  }

  // ------------------------------------------------------------------ draw FG
  function drawFg(P) {
    var g = gFg, k = V.kFg, M = W.machine;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cvFg.width, cvFg.height);
    g.setTransform(k, 0, 0, k, 0, 0);
    drawIvy(g);
    drawBundles(g);
    drawShelfLights(g);
    drawGiftsBack(g);
    // shelves & cabinet (behind the machine)
    drawZone(g, 'stack');
    drawZone(g, 'counter');
    drawZone(g, 'roll');
    drawZone(g, 'b1');
    drawZone(g, 'b2');
    F.drawPuddles(g, 'shelf');
    drawAdds(g, function (a) { return a.place === 'home' && a.y < 860; });
    if (!W.broomTaken) drawBroom(g);
    // machine
    drawMachine(g, P);
    // floor layer (depth sorted)
    F.drawPuddles(g, 'floor');
    var objs = [];
    W.items.forEach(function (it) {
      if (it.place === 'floor') objs.push({ y: it.y, f: drawFloorItem, a: it });
    });
    F.foam.forEach(function (f) { if (f.state === 'pile') objs.push({ y: f.y + f.r * 0.3, f: drawFoamBlob, a: f }); });
    if (W.mouse.perch === 'floor' && (W.mouse.act !== 'fall' && W.mouse.act !== 'dragged' && W.mouse.act !== 'hang')) objs.push({ y: W.mouse.y, f: function (g2, m) { C.drawMouse(g2, m); }, a: W.mouse });
    W.visitors.forEach(function (v) {
      if (v.kind === 'cat') objs.push({ y: v.y, f: C.drawCat, a: v });
      if (v.kind === 'frog') objs.push({ y: v.y, f: C.drawFrog, a: v });
    });
    objs.push({ y: L.lbasket.y, f: function (g2) { drawZone(g2, 'lb'); }, a: null });
    W.items.forEach(function (it) { if (it.place === 'home' && it.home.zone === 'rug') objs.push({ y: W.slotPos(it).y, f: drawItem, a: it }); });
    W.adds.forEach(function (a) { if ((a.place === 'home' || a.place === 'floor') && a.y >= 860) objs.push({ y: a.y, f: drawAdd, a: a }); });
    W.gifts.yarn.forEach(function (y) { objs.push({ y: y.y, f: drawYarn, a: y }); });
    objs.sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < objs.length; i++) objs[i].f(g, objs[i].a);
    // mouse above floor (on machine / falling / hanging)
    var m = W.mouse;
    if (m.perch !== 'floor' || m.act === 'fall' || m.act === 'hang') if (m.act !== 'dragged') C.drawMouse(g, m);
    // rope with laundry
    drawRope(g);
    W.visitors.forEach(function (v) { if (v.kind === 'bird') C.drawBird(g, v); });
    W.flies.forEach(function (b) { C.drawButterfly(g, b); });
    F.drawDrops(g);
    F.drawBubbles(g);
    F.drawParts(g, false);
    // carried / flying / dragged
    W.items.forEach(function (it) { if (it.place === 'fly' || it.place === 'carried' || it.place === 'bubble' || it.place === 'fall') drawItem(g, it); });
    drawAdds(g, function (a) { return a.place === 'fly' || a.place === 'fall'; });
    W.items.forEach(function (it) { if (it.place === 'drag') drawItem(g, it); });
    drawAdds(g, function (a) { return a.place === 'drag'; });
    if (m.act === 'dragged') C.drawMouse(g, m);
    drawHint(g);
  }

  function drawZone(g, id) {
    var items = W.items.filter(function (it) { return it.place === 'home' && it.home.zone === id; });
    if (id === 'stack') items.sort(function (a, b) { return a.home.slot - b.home.slot; });
    for (var i = 0; i < items.length; i++) drawItem(g, items[i]);
    var key = id === 'b1' ? 'basket1' : id === 'b2' ? 'basket2' : id === 'lb' ? 'lb' : null;
    if (key && OCC[key]) { var o = OCC[key]; g.drawImage(o.cv, o.x, o.y, o.w, o.h); }
  }

  function drawFloorItem(g, it) {
    var o = itemInfo(it);
    var d = I.dims(it, 'open');
    U.ellipse(g, it.x, it.y + 2, d.w * o.sc * 0.42, 7, 0);
    g.fillStyle = 'rgba(60,30,10,' + (0.22 - (it.hop || 0) * 0.002) + ')';
    g.fill();
    I.draw(g, it, o.x, o.y, { rot: o.rot, sc: o.sc, sx: o.sx, sy: o.sy });
  }
  function drawFoamBlob(g, f) {
    var spr = F.spr.foam;
    var wob = 1 + Math.sin(f.ph + W.t * 1.6) * 0.03;
    var r = f.r * wob;
    g.drawImage(spr, f.x - r, f.y - r * 0.95, r * 2, r * 1.9);
  }
  function drawYarn(g, y) {
    U.ellipse(g, y.x, y.y + 2, 16, 4, 0);
    g.fillStyle = 'rgba(60,30,10,0.2)';
    g.fill();
    U.circle(g, y.x, y.y - 12, 14);
    g.fillStyle = U.css(y.col);
    g.fill();
    g.strokeStyle = U.css(U.shade(y.col, -0.25));
    g.lineWidth = 1.2;
    for (var i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(y.x, y.y - 12, 14, i * 0.6, i * 0.6 + 2.2);
      g.stroke();
    }
  }

  function drawAdds(g, filter) { for (var i = 0; i < W.adds.length; i++) if (filter(W.adds[i])) drawAdd(g, W.adds[i]); }
  function drawAdd(g, a) {
    if (a.place === 'gone') return;
    var sc = a.size * (a.place === 'drag' ? 1.15 : 1);
    var wob = a.wob ? Math.sin(W.t * 30) * a.wob * 0.15 : 0;
    g.save();
    g.translate(a.x, a.y);
    g.rotate(wob);
    if (a.kind === 'soap') {
      g.scale(sc, sc);
      U.rr(g, -36, -26, 72, 28, 13);
      g.fillStyle = R.lgrad(g, 0, -26, 0, 2, [[0, '#fffaf2'], [0.5, '#f4e8da'], [1, '#d8c4ae']]);
      g.fill();
      U.rr(g, -26, -22, 40, 8, 4);
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fill();
      N1.Items.heart(g, 8, -11, 5, 'rgba(240,170,185,0.7)');
    } else if (a.kind === 'crystal') {
      g.scale(sc, sc);
      R.crystalShape(g, 0, 0, 34, a.hue, U.rng(a.id.length * 7 + 3), 0);
    } else if (a.kind === 'lav') {
      g.rotate(-0.9);
      R.lavenderStalk(g, 0, 0, 0, -70, U.rng(9), false);
      g.strokeStyle = '#c8a370';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-3, -8);
      g.lineTo(3, -8);
      g.stroke();
    }
    g.restore();
  }

  function drawBroom(g) {
    var x0 = L.W - 34, y0 = 492, x1 = L.W - 96, y1 = 808;
    g.save();
    g.strokeStyle = '#a86f3d';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.strokeStyle = 'rgba(255,220,170,0.4)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x0 - 2, y0);
    g.lineTo(x1 - 2, y1);
    g.stroke();
    g.translate(x1, y1);
    g.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
    g.beginPath();
    g.moveTo(-12, -6);
    g.lineTo(12, -6);
    g.lineTo(30, 66);
    g.lineTo(-30, 66);
    g.closePath();
    g.fillStyle = R.lgrad(g, -30, 0, 30, 0, [[0, '#e5c27a'], [0.5, '#d4ab5e'], [1, '#a9813f']]);
    g.fill();
    g.strokeStyle = 'rgba(120,85,40,0.45)';
    g.lineWidth = 1;
    for (var i = -26; i <= 26; i += 4) {
      g.beginPath();
      g.moveTo(i * 0.4, -4);
      g.lineTo(i, 64);
      g.stroke();
    }
    g.fillStyle = '#8a5a2c';
    g.fillRect(-12, 4, 24, 6);
    g.restore();
  }

  function drawIvy(g) {
    var n = L.niche;
    var strands = [[n.cx + 52, n.shelfY + 10, 1], [n.cx - 66, n.shelfY + 12, -1]];
    var len = 60 + W.ivy * 260;
    for (var s = 0; s < strands.length; s++) {
      var bx = strands[s][0], by = strands[s][1], dir = strands[s][2];
      var L2 = len * (s ? 0.7 : 1);
      g.strokeStyle = '#4d6f36';
      g.lineWidth = 1.6;
      g.beginPath();
      for (var t = 0; t <= L2; t += 6) {
        var x = bx + Math.sin(t * 0.035 + s) * 14 * dir + Math.sin(W.t * 0.8 + t * 0.02) * W.wind * 6;
        if (t === 0) g.moveTo(x, by + t);
        else g.lineTo(x, by + t);
      }
      g.stroke();
      for (var t2 = 8; t2 <= L2; t2 += 15) {
        var x2 = bx + Math.sin(t2 * 0.035 + s) * 14 * dir + Math.sin(W.t * 0.8 + t2 * 0.02) * W.wind * 6;
        var side = (t2 / 15) % 2 < 1 ? 1 : -1;
        var size = 10 + Math.min(1, (L2 - t2) / 40) * 4;
        R.leaf(g, x2, by + t2, Math.PI / 2 + side * 0.9 + Math.sin(W.t + t2) * 0.05, size, size * 0.45, '#8fc36d', '#41733a');
      }
    }
  }
  function drawBundles(g) {
    for (var i = 0; i < W.bundles.length; i++) {
      var b = W.bundles[i], bb = b.b, spr = BUN[bb.kind];
      if (!spr) continue;
      // string from the ceiling
      g.strokeStyle = 'rgba(120,90,60,0.7)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(bb.x, -5);
      g.lineTo(bb.x + Math.sin(b.ang) * bb.y, bb.y);
      g.stroke();
      g.save();
      g.translate(bb.x, bb.y);
      g.rotate(b.ang);
      var sc = bb.len / 270;
      g.scale(sc, sc);
      g.drawImage(spr.cv, spr.x, spr.y, spr.w, spr.h);
      g.restore();
    }
  }
  function lightPos(l) {
    if (l.str === 'rope') { var p = W.rope.pointAt(l.u); return { x: p.x, y: p.y + 9 }; }
    var s = L.lightsStr;
    return { x: U.lerp(s.ax, s.bx, l.u), y: U.lerp(s.ay, s.by, l.u) + s.sag * 4 * l.u * (1 - l.u) + 9 };
  }
  var BULB = [[1, 0.84, 0.55], [1, 0.62, 0.75], [0.62, 0.82, 1], [0.62, 1, 0.76], [0.82, 0.68, 1]];
  W.BULB = BULB;
  function drawShelfLights(g) {
    var s = L.lightsStr;
    g.strokeStyle = 'rgba(70,50,35,0.75)';
    g.lineWidth = 1.2;
    g.beginPath();
    for (var u = 0; u <= 1.001; u += 0.05) {
      var x = U.lerp(s.ax, s.bx, u), y = U.lerp(s.ay, s.by, u) + s.sag * 4 * u * (1 - u);
      if (u === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    for (var i = 0; i < W.lights.length; i++) if (W.lights[i].str === 'shelf') drawBulb(g, W.lights[i]);
  }
  function drawBulb(g, l) {
    var p = lightPos(l);
    var c = BULB[l.col];
    var pop = 1 + (l.pop || 0) * 0.4;
    U.rr(g, p.x - 3, p.y - 9, 6, 5, 1.5);
    g.fillStyle = '#6b5a48';
    g.fill();
    U.ellipse(g, p.x, p.y + 1, 5.2 * pop, 7 * pop, 0);
    if (l.lit) {
      var tw = 0.85 + Math.sin(W.t * 3 + l.ph) * 0.15;
      g.fillStyle = U.css(U.shade(c, 0.5 * tw));
    } else g.fillStyle = 'rgba(235,225,210,0.55)';
    g.fill();
    U.ellipse(g, p.x - 1.6, p.y - 1.5, 1.5, 2.4, 0);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fill();
  }
  function drawGiftsBack(g) {
    // flower pot on the window sill (bird gifts)
    var n = W.gifts.flowers;
    if (n > 0) {
      var px = L.win.x0 + 118, py = L.win.bot + 2;
      for (var i = 0; i < n; i++) {
        var a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.32;
        var ex = px + Math.cos(a) * 46, ey = py - 18 + Math.sin(a) * 46;
        g.strokeStyle = '#6d9a4c';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(px, py - 18);
        g.quadraticCurveTo(px + Math.cos(a) * 20, py - 30, ex, ey);
        g.stroke();
        var col = U.hsl([0.95, 0.12, 0.6, 0.8, 0.0, 0.16][i % 6], 0.75, 0.75);
        for (var p = 0; p < 5; p++) {
          U.circle(g, ex + Math.cos(p * 1.256 + W.t * 0.2) * 5, ey + Math.sin(p * 1.256 + W.t * 0.2) * 5, 4);
          g.fillStyle = U.css(col);
          g.fill();
        }
        U.circle(g, ex, ey, 3);
        g.fillStyle = '#ffd86b';
        g.fill();
      }
      g.beginPath();
      g.moveTo(px - 18, py - 22);
      g.lineTo(px + 18, py - 22);
      g.lineTo(px + 13, py);
      g.lineTo(px - 13, py);
      g.closePath();
      g.fillStyle = R.lgrad(g, px - 18, 0, px + 18, 0, [[0, '#e9a57b'], [1, '#9a5634']]);
      g.fill();
    }
    // feathers tucked in the niche
    for (var f = 0; f < Math.min(3, W.gifts.feathers); f++) {
      var fx = L.niche.cx - 80 + f * 14, fy = L.niche.shelfY - 4;
      g.save();
      g.translate(fx, fy);
      g.rotate(-0.4 + f * 0.25);
      U.ellipse(g, 0, -22, 5, 22, 0);
      g.fillStyle = U.css(U.hsl(0.55 + f * 0.12, 0.6, 0.75));
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -42);
      g.stroke();
      g.restore();
    }
  }

  function drawMachine(g, P) {
    var M = W.machine, mx = L.mx, my = L.my;
    g.save();
    g.translate(W.shake.x, W.shake.y);
    g.drawImage(MS.body.cv, MS.body.x, MS.body.y, MS.body.w, MS.body.h);
    if (!Wt.ok) Wt.drawFallback(g, L, P);
    F.drawStreaks(g);
    // drum contents
    g.save();
    U.circle(g, mx, my, L.RG);
    g.clip();
    for (var i = 0; i < M.contents.length; i++) drawItem(g, M.contents[i]);
    var spr = F.spr.bubble;
    for (var b = 0; b < drumBubbles.length; b++) {
      var db = drumBubbles[b];
      var fa = Math.min(1, db.life * 3, (db.max - db.life) * 2);
      g.globalAlpha = fa * 0.9;
      var bx = mx + Math.cos(db.a) * db.r, by = my + Math.sin(db.a) * db.r - db.life * db.rise;
      g.drawImage(spr, bx - db.s, by - db.s, db.s * 2, db.s * 2);
    }
    g.globalAlpha = 1;
    g.restore();
    // door: hinge on the left
    var ang = M.door * 1.3, cs = Math.cos(ang);
    var hingeX = mx - L.RO + 4;
    g.save();
    g.translate(hingeX + (L.RO - 4) * cs, my);
    g.scale(Math.max(0.05, cs), 1);
    g.translate(-mx, -my);
    g.drawImage(MS.glass.cv, MS.glass.x, MS.glass.y, MS.glass.w, MS.glass.h);
    g.drawImage(MS.ring.cv, MS.ring.x, MS.ring.y, MS.ring.w, MS.ring.h);
    g.restore();
    // dial & led
    MA.drawDial(g, L, M.dialAng, M.mode, W.MODES.map(function (m) { return m.col; }), dialPulse);
    M.dialAng = U.approach(M.dialAng, [-2.3, -0.8, 0.8, 2.3][M.mode], 10, 1 / 60);
    U.circle(g, L.led.x, L.led.y, 6);
    var lc = W.MODES[M.mode].col;
    g.fillStyle = M.state === 'spin' || M.state === 'done' ? U.css(lc) : U.css(U.shade(lc, -0.35));
    g.fill();
    // foam on the machine front
    F.drawFoam(g, function (f) { return f.state !== 'pile'; });
    g.restore();
  }

  function drawRope(g) {
    var rp = W.rope;
    // hooks
    for (var h = 0; h < 2; h++) {
      var hx = h ? rp.bx : rp.ax, hy = h ? rp.by : rp.ay;
      U.circle(g, hx, hy, 6);
      g.fillStyle = '#8a6a4a';
      g.fill();
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#b89b74';
    g.lineWidth = 3.4;
    g.beginPath();
    for (var i = 0; i < rp.n; i++) { var p = rp.p[i]; if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }
    g.stroke();
    g.strokeStyle = 'rgba(255,240,210,0.5)';
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    g.stroke();
    g.setLineDash([]);
    // fairy bulbs on the rope
    for (var b = 0; b < W.lights.length; b++) if (W.lights[b].str === 'rope') drawBulb(g, W.lights[b]);
    // laundry
    var its = rp.items.slice().sort(function (a, b2) { return a.ropeU - b2.ropeU; });
    for (var k = 0; k < its.length; k++) {
      var it = its[k];
      drawItem(g, it);
      // clothespins
      var hp = W.hangPos(it);
      var hw = it.T.w * hp.sc * 0.32;
      for (var s = -1; s <= 1; s += 2) {
        var pu = it.ropeU + (s * hw) / (rp.bx - rp.ax);
        var pp = rp.pointAt(pu);
        g.save();
        g.translate(pp.x, pp.y);
        g.rotate(pp.ang * 0.5 + it.hangAng * 0.5);
        U.rr(g, -3.5, -9, 7, 20, 2.5);
        g.fillStyle = R.lgrad(g, -3.5, 0, 3.5, 0, [[0, '#f0d3a8'], [1, '#b98a52']]);
        g.fill();
        g.fillStyle = '#8f8f94';
        g.fillRect(-4, -1, 8, 2.5);
        g.restore();
      }
    }
  }

  // ------------------------------------------------------------------ draw FX (emissive, above tint)
  function drawFx() {
    var g = gFx, k = V.kFx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cvFx.width, cvFx.height);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalCompositeOperation = 'lighter';
    var D = W.dir;
    // sun shafts from the window
    var sunI = (W.dayAmt * (1 - D.cloud * 0.8) + W.duskAmt * 0.8 + W.dawnAmt * 0.5) * 0.16;
    var sc = U.mix([1, 0.9, 0.7], [1, 0.62, 0.35], W.duskAmt);
    if (sunI > 0.005) {
      var beams = [[L.win.x0 + 20, 120, 520, 1000, 70], [L.win.x0 + 80, 220, 760, 1000, 110], [L.win.x0 + 130, 330, 980, 1000, 80]];
      for (var i = 0; i < beams.length; i++) {
        var bm = beams[i];
        var gr = g.createLinearGradient(bm[0], bm[1], bm[2], bm[3]);
        gr.addColorStop(0, U.css(sc, sunI * (1 + Math.sin(W.t * 0.4 + i) * 0.2)));
        gr.addColorStop(1, U.css(sc, 0));
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(bm[0] - 30, bm[1] - 30);
        g.lineTo(bm[0] + 30, bm[1] + 20);
        g.lineTo(bm[2] + bm[4], bm[3]);
        g.lineTo(bm[2] - bm[4], bm[3]);
        g.closePath();
        g.fill();
      }
      // dust motes
      for (var m = 0; m < motes.length; m++) {
        var mo = motes[m];
        var a = (0.5 + 0.5 * Math.sin(W.t * 2 + mo.p * 3)) * sunI * 4;
        g.globalAlpha = Math.min(1, a);
        g.drawImage(F.spr.glow, mo.x - 3, mo.y - 3, 6, 6);
      }
      g.globalAlpha = 1;
      // bloom: the warm haze of sunlight
      g.globalAlpha = Math.min(1, sunI * 2.2);
      tintedGlow(g, [1, 0.84, 0.6], L.win.x1 + 60, 300, 520);
      g.globalAlpha = Math.min(1, sunI * 1.5);
      tintedGlow(g, [1, 0.8, 0.55], L.mx - 80, 170, 760);
      g.globalAlpha = Math.min(1, sunI * 1.4);
      tintedGlow(g, [1, 0.78, 0.5], L.mx - 120, 930, 640);
      g.globalAlpha = 1;
    }
    // rainbow beam
    var rbI = D.rainbow * (1 - W.night * 0.9);
    if (rbI > 0.05) {
      var hues = [0, 0.08, 0.16, 0.33, 0.55, 0.75];
      for (var h = 0; h < 6; h++) {
        var gr2 = g.createLinearGradient(L.win.x1, 200, 900, 1000);
        var cc = U.hsl(hues[h], 0.9, 0.6);
        gr2.addColorStop(0, U.css(cc, 0.12 * rbI));
        gr2.addColorStop(1, U.css(cc, 0));
        g.fillStyle = gr2;
        g.beginPath();
        g.moveTo(L.win.x1 - 40 + h * 8, 200 + h * 10);
        g.lineTo(L.win.x1 - 30 + h * 8, 210 + h * 10);
        g.lineTo(860 + h * 26, 1000);
        g.lineTo(840 + h * 26, 1000);
        g.closePath();
        g.fill();
      }
    }
    // fairy light glows
    var nightB = 0.6 + W.night * 0.45 + W.duskAmt * 0.3;
    for (var l = 0; l < W.lights.length; l++) {
      var lt = W.lights[l];
      if (!lt.lit) continue;
      var p = lightPos(lt);
      var tw = 0.75 + Math.sin(W.t * 3 + lt.ph) * 0.25;
      var size = (30 + nightB * 44) * (1 + (lt.pop || 0));
      g.globalAlpha = Math.min(1, nightB * tw * 0.9);
      tintedGlow(g, BULB[lt.col], p.x, p.y + 1, size);
    }
    g.globalAlpha = 1;
    // crystals glow
    for (var c = 0; c < W.adds.length; c++) {
      var ad = W.adds[c];
      if (ad.kind !== 'crystal' || ad.place === 'gone') continue;
      var gl = (ad.glow || 0) + W.night * 0.5 + W.magic * 0.2;
      if (gl < 0.05) continue;
      g.globalAlpha = Math.min(1, gl * 0.8) * (0.8 + Math.sin(W.t * 2 + c) * 0.2);
      tintedGlow(g, U.hsl(ad.hue, 0.7, 0.75), ad.x, ad.y - 16 * ad.size, 70 * ad.size);
    }
    g.globalAlpha = 1;
    // machine: led + done glow
    var M = W.machine;
    var lc = W.MODES[M.mode].col;
    if (M.state === 'spin' || M.state === 'done') tintedGlow(g, lc, L.led.x + W.shake.x, L.led.y + W.shake.y, 40);
    if (M.state === 'done') {
      var pulse = 0.5 + 0.5 * Math.sin(W.t * 3.2);
      g.strokeStyle = 'rgba(255,236,190,' + (0.25 + pulse * 0.35) + ')';
      g.lineWidth = 10 + pulse * 8;
      U.circle(g, L.mx, L.my, L.RO + 4);
      g.stroke();
    }
    if (M.glow > 0.05) {
      g.globalAlpha = M.glow * 0.5;
      tintedGlow(g, [1, 0.95, 0.8], L.mx, L.my, L.RO * 2.2);
      g.globalAlpha = 1;
    }
    // fireflies
    for (var f = 0; f < W.fireflies.length; f++) {
      var ff = W.fireflies[f];
      var fa = 0.4 + 0.6 * Math.max(0, Math.sin(ff.t * 2.4));
      g.globalAlpha = fa;
      g.drawImage(F.spr.glowB, ff.x - 14, ff.y - 14, 28, 28);
      g.drawImage(F.spr.glowW, ff.x - 3, ff.y - 3, 6, 6);
    }
    g.globalAlpha = 1;
    F.drawParts(g, true);
    if (W.flash > 0) {
      g.fillStyle = 'rgba(255,240,220,' + W.flash * 0.18 + ')';
      g.fillRect(0, 0, L.W, L.H);
    }
    g.globalCompositeOperation = 'source-over';
  }
  var glowCache = {};
  function tintedGlow(g, col, x, y, size) {
    var key = Math.round(col[0] * 10) + ',' + Math.round(col[1] * 10) + ',' + Math.round(col[2] * 10);
    var spr = glowCache[key];
    if (!spr) spr = glowCache[key] = U.glowSprite(64, col, 0.18);
    g.drawImage(spr, x - size / 2, y - size / 2, size, size);
  }

  // ------------------------------------------------------------------ hints
  function updateHint(dt) {
    hint.cool -= dt;
    var idle = W.t - W.lastInput;
    if (idle < 6) { hint.kind = null; return; }
    if (hint.kind) { hint.t += dt; if (hint.t > 2.8) { hint.kind = null; hint.cool = 4; } return; }
    if (hint.cool > 0) return;
    var M = W.machine;
    hint.t = 0;
    if (M.state === 'done') { hint.kind = 'tap'; hint.x = L.mx; hint.y = L.my; return; }
    var wet = W.items.filter(function (it) { return it.place === 'floor' && it.wet > 0.3; });
    if (wet.length) {
      var it = wet[0], u = W.rope.freeU(it.x, it);
      if (u !== null) { var p = W.rope.pointAt(u); hint.kind = 'drag'; hint.x0 = it.x; hint.y0 = it.y - 30; hint.x1 = p.x; hint.y1 = p.y + 40; return; }
    }
    var home = W.items.filter(function (it2) { return it2.place === 'home'; });
    if (home.length && M.contents.length < 8) {
      var h = U.pick(home), o = itemInfo(h);
      h.hopV = 260; h.hop = 0.1;
      hint.kind = 'drag'; hint.x0 = o.x; hint.y0 = o.y; hint.x1 = L.mx; hint.y1 = L.my;
    }
  }
  function drawHint(g) {
    if (!hint.kind) return;
    var t = hint.t, x, y, a = Math.min(1, t * 3, (2.8 - t) * 3);
    if (hint.kind === 'tap') {
      x = hint.x + 20; y = hint.y + 30;
      var press = Math.abs(Math.sin(t * 5));
      for (var r = 0; r < 2; r++) {
        var rk = (t * 1.4 + r * 0.5) % 1;
        g.strokeStyle = 'rgba(255,255,255,' + (1 - rk) * 0.6 * a + ')';
        g.lineWidth = 3;
        U.circle(g, hint.x, hint.y, 20 + rk * 60);
        g.stroke();
      }
      drawHand(g, x, y + press * 8, a, 1 - press * 0.08);
    } else {
      var k = U.clamp((t - 0.3) / 1.8, 0, 1), e = U.easeInOut(k);
      x = U.lerp(hint.x0, hint.x1, e);
      y = U.lerp(hint.y0, hint.y1, e) - Math.sin(e * Math.PI) * 120;
      for (var d = 0; d < 10; d++) {
        var kk = d / 9 * e;
        var dx = U.lerp(hint.x0, hint.x1, kk), dy = U.lerp(hint.y0, hint.y1, kk) - Math.sin(kk * Math.PI) * 120;
        U.circle(g, dx, dy, 3.5);
        g.fillStyle = 'rgba(255,255,240,' + 0.6 * a + ')';
        g.fill();
      }
      drawHand(g, x + 14, y + 22, a, 1);
    }
  }
  function drawHand(g, x, y, a, s) {
    g.save();
    g.globalAlpha = a * 0.92;
    g.translate(x, y);
    g.scale(s * 1.2, s * 1.2);
    g.rotate(-0.35);
    g.fillStyle = 'rgba(60,30,10,0.25)';
    U.ellipse(g, 4, 6, 18, 20, 0);
    g.fill();
    g.fillStyle = '#fffaf2';
    g.strokeStyle = 'rgba(150,120,100,0.8)';
    g.lineWidth = 1.6;
    U.rr(g, -6, -34, 12, 30, 6);
    g.fill();
    g.stroke();
    U.ellipse(g, 0, 4, 16, 18, 0);
    g.fill();
    g.stroke();
    U.ellipse(g, -15, 2, 6, 10, -0.6);
    g.fill();
    g.stroke();
    g.restore();
  }

  // ------------------------------------------------------------------ input
  function toLogical(e) {
    var r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / V.s, y: (e.clientY - r.top) / V.s };
  }
  function hitTest(x, y) {
    var i;
    // dragged-able laundry on the rope
    var its = W.rope.items.slice().sort(function (a, c) { return c.ropeU - a.ropeU; });
    for (i = 0; i < its.length; i++) if (hitItem(its[i], x, y, 8)) return { type: 'item', it: its[i] };
    // bubble-carried items
    for (i = 0; i < W.items.length; i++) if (W.items[i].place === 'bubble' && hitItem(W.items[i], x, y, 10)) return { type: 'item', it: W.items[i] };
    // bird
    for (i = 0; i < W.visitors.length; i++) { var v = W.visitors[i]; if (v.kind === 'bird' && U.dist(x, y, v.x, v.y - 14) < 42) return { type: 'visitor', v: v }; }
    // mouse
    var m = W.mouse;
    if (Math.abs(x - m.x) < 52 && y > m.y - 180 - m.P.lift * 1.24 && y < m.y + 6) return { type: 'mouse' };
    // cat/frog
    for (i = 0; i < W.visitors.length; i++) {
      var v2 = W.visitors[i];
      if (v2.kind === 'cat' && Math.abs(x - v2.x) < 70 && y > v2.y - 100 && y < v2.y + 10) return { type: 'visitor', v: v2 };
      if (v2.kind === 'frog' && U.dist(x, y, v2.x, v2.y - 22) < 40) return { type: 'visitor', v: v2 };
    }
    // floor & low things (front-most first)
    var low = W.items.filter(function (it) { return it.place === 'floor' || it.place === 'fall' || (it.place === 'home' && (it.home.zone === 'rug' || it.home.zone === 'lb')); });
    low.sort(function (a, c) { return c.y - a.y; });
    for (i = 0; i < low.length; i++) if (hitItem(low[i], x, y, 10)) return { type: 'item', it: low[i] };
    for (i = W.adds.length - 1; i >= 0; i--) {
      var a = W.adds[i];
      if (a.place === 'gone' || a.place === 'fly') continue;
      var ay = a.kind === 'lav' ? a.y - 26 : a.kind === 'crystal' ? a.y - 16 * a.size : a.y - 12;
      if (U.dist(x, y, a.x, ay) < (a.kind === 'soap' ? 44 : 32)) return { type: 'add', a: a };
    }
    // other homes
    var homes = W.items.filter(function (it) { return it.place === 'home'; });
    for (i = homes.length - 1; i >= 0; i--) if (hitItem(homes[i], x, y, 6)) return { type: 'item', it: homes[i] };
    // dial (small, deliberate target: before bubbles)
    if (U.dist(x, y, L.dial.x, L.dial.y) < L.dial.r + 20) return { type: 'dial' };
    // soap bubbles floating in the air
    for (i = F.bubbles.length - 1; i >= 0; i--) {
      var b = F.bubbles[i];
      if (b.rider) continue;
      if (U.dist(x, y, b.x, b.y) < Math.max(22, b.r + 8)) return { type: 'bubble', b: b };
    }
    // dial
    if (U.dist(x, y, L.dial.x, L.dial.y) < L.dial.r + 20) return { type: 'dial' };
    // machine
    if (U.dist(x, y, L.mx, L.my) < L.RG) return { type: 'drum' };
    if (U.dist(x, y, L.mx, L.my) < L.RO + 6) return { type: 'ring' };
    // foam piles
    for (i = F.foam.length - 1; i >= 0; i--) { var f = F.foam[i]; if (U.dist(x, y, f.x, f.y - f.r * 0.4) < f.r + 6) return { type: 'foam', f: f }; }
    // fairy bulbs
    for (i = 0; i < W.lights.length; i++) { var p = lightPos(W.lights[i]); if (U.dist(x, y, p.x, p.y) < 18) return { type: 'bulb', l: W.lights[i] }; }
    if (W.inMachine(x, y)) return { type: 'body' };
    // hanging bundles
    for (i = 0; i < W.bundles.length; i++) { var bb = W.bundles[i].b; if (Math.abs(x - bb.x) < 34 && y > bb.y && y < bb.y + bb.len) return { type: 'bundle', b: W.bundles[i] }; }
    // window
    if (x > L.win.x0 && x < L.win.x1 && y > L.win.top && y < L.win.bot) return { type: 'window' };
    return { type: 'empty' };
  }

  function onDown(e) {
    if (e.cancelable) e.preventDefault();
    A.resume();
    var p = toLogical(e);
    W.lastInput = W.t;
    hint.kind = null;
    var hit = hitTest(p.x, p.y);
    var ptr = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y, t0: performance.now(), hit: hit, moved: false, lx: p.x, ly: p.y, lt: performance.now(), dist: 0 };
    pointers[e.pointerId] = ptr;
    try { cvFg.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (hit.type === 'item') {
      var it = hit.it;
      var o = itemInfo(it);
      if (it.place === 'bubble') {
        // grab it out of the bubble
        for (var i = 0; i < F.bubbles.length; i++) if (F.bubbles[i].carry === it) { F.bubbles[i].carry = null; F.popBubble(F.bubbles[i]); break; }
      }
      W.pickItem(it, 'drag');
      it.x = o.x; it.y = o.y;
      it.offX = o.x - p.x;
      it.offY = o.y - p.y;
      it.tx = it.x; it.ty = it.y;
      it.vx = 0;
      if (it.T.plush) A.rubber(W.pan(p.x)); else A.swish(W.pan(p.x));
      ptr.item = it;
      W.mouse.lookX = p.x; W.mouse.lookY = p.y;
    } else if (hit.type === 'add') {
      var a = hit.a;
      a.prev = { place: a.place, x: a.x, y: a.y };
      a.place = 'drag';
      a.offX = a.x - p.x; a.offY = a.y - p.y;
      ptr.add = a;
      A.swish(W.pan(p.x));
    } else if (hit.type === 'bubble') {
      F.popBubble(hit.b);
      W.stats.taps++;
      W.logEv('popBubble');
      ptr.done = true;
    }
  }
  function onMove(e) {
    var ptr = pointers[e.pointerId];
    if (!ptr) return;
    if (e.cancelable) e.preventDefault();
    var p = toLogical(e);
    var now = performance.now();
    var dtm = Math.max(1, now - ptr.lt) / 1000;
    ptr.dist += U.dist(p.x, p.y, ptr.x, ptr.y);
    ptr.x = p.x; ptr.y = p.y;
    if (!ptr.moved && U.dist(p.x, p.y, ptr.x0, ptr.y0) > 12) ptr.moved = true;
    W.lastInput = W.t;
    var M = W.machine;
    if (ptr.item) { ptr.item.tx = p.x + ptr.item.offX; ptr.item.ty = p.y + ptr.item.offY; W.mouse.lookX = p.x; W.mouse.lookY = p.y; }
    else if (ptr.add) { ptr.add.x = p.x + ptr.add.offX; ptr.add.y = p.y + ptr.add.offY; }
    else if (ptr.hit.type === 'mouse' && ptr.moved) {
      var m = W.mouse;
      if (m.act !== 'dragged' || m.riding) {
        if (m.riding) { var rb = m.riding; m.riding = null; rb.rider = null; F.popBubble(rb); }
        if (m.carry) { var c = m.carry; m.carry = null; c.reserved = false; W.toFloor(c, c.x, c.y, 0); }
        if (m.broom) { m.broom = false; W.broomTaken = false; }
        m.act = 'dragged'; m.tx = null; m.onArrive = null; m.perch = 'held';
        C.feel(m, 'surprise', 1, p.x, p.y);
      }
      m.x = p.x; m.y = p.y + 75;
    } else if ((ptr.hit.type === 'drum' || ptr.hit.type === 'ring') && ptr.moved && M.door < 0.3) {
      // stir the water
      var a0 = Math.atan2(ptr.ly - L.my, ptr.lx - L.mx), a1 = Math.atan2(p.y - L.my, p.x - L.mx);
      var da = U.angDiff(a0, a1);
      M.omega = U.clamp(M.omega + da * 1.5, -6, 8);
      M.stirring = true;
      var vx = (p.x - ptr.lx) / L.RG / dtm, vy = -(p.y - ptr.ly) / L.RG / dtm;
      M.stirs.push({ x: (p.x - L.mx) / L.RG, y: -(p.y - L.my) / L.RG, vx: U.clamp(vx * 0.45, -3, 3), vy: U.clamp(vy * 0.45, -3, 3), life: 0.2 });
      if (M.stirs.length > 4) M.stirs.shift();
      ptr.paint = (ptr.paint || 0) + U.dist(p.x, p.y, ptr.lx, ptr.ly);
      if (ptr.paint > 26) {
        ptr.paint = 0;
        W.paintHue = ((W.paintHue || 0) + 0.06) % 1;
        if (M.splats.length < 8) M.splats.push({ x: (p.x - L.mx) / L.RG, y: -(p.y - L.my) / L.RG, r: 0.07, s: 0.4, c: U.hsl(W.paintHue, 0.85, 0.68) });
        if (Math.random() < 0.35) drumBubbles.push({ a: Math.atan2(p.y - L.my, p.x - L.mx), r: U.dist(p.x, p.y, L.mx, L.my), s: 3 + Math.random() * 6, life: 0, max: 2 + Math.random() * 2, rise: 10 });
        W.stirDist = (W.stirDist || 0) + 26;
        if (W.stirDist > 1500) { W.stirDist = 0; M.foam = Math.min(1.45, M.foam + 0.08); W.magic = Math.min(1, W.magic + 0.006); W.logEv('stirLot'); }
        if (Math.random() < 0.25) A.bloop(0.8 + Math.random() * 0.6, W.pan(p.x));
      }
      if (!ptr.stirLogged) { ptr.stirLogged = true; W.logEv('stir'); }
    } else if (ptr.hit.type === 'foam' && ptr.moved) {
      var dx = p.x - ptr.lx, dy = p.y - ptr.ly;
      for (var i = 0; i < F.foam.length; i++) {
        var f = F.foam[i];
        if (f.state !== 'pile') continue;
        var d = U.dist(p.x, p.y, f.x, f.y - f.r * 0.4);
        if (d < f.r + 40) {
          var k = 1 - d / (f.r + 40);
          f.x += dx * k;
          f.y = U.clamp(f.y + dy * k * 0.6, L.floorY + 8, 990);
          f.vx = dx / dtm * 0.1 * k;
        }
      }
      if (Math.random() < 0.15) A.squish(W.pan(p.x));
      if (!ptr.foamLogged) { ptr.foamLogged = true; W.logEv('pushFoam'); }
    }
    ptr.lx = p.x; ptr.ly = p.y; ptr.lt = now;
  }
  function onUp(e) {
    var ptr = pointers[e.pointerId];
    if (!ptr) return;
    delete pointers[e.pointerId];
    var p = { x: ptr.x, y: ptr.y };
    var quick = !ptr.moved && performance.now() - ptr.t0 < 450;
    W.lastInput = W.t;
    W.machine.stirring = false;
    if (ptr.done) return;
    if (ptr.item) {
      var it = ptr.item;
      if (quick) { W.restoreItem(it); tapItem(it); }
      else dropItem(it, it.tx, it.ty);
      return;
    }
    if (ptr.add) {
      var a = ptr.add;
      if (quick) { a.place = a.prev.place; a.x = a.prev.x; a.y = a.prev.y; tapAdd(a); }
      else dropAdd(a, a.x, a.y);
      return;
    }
    var h = ptr.hit;
    if (h.type === 'mouse') {
      if (W.mouse.act === 'dragged') dropMouse(p.x, p.y);
      else if (quick) tapMouse();
      return;
    }
    if (!quick) { if (h.type === 'drum' || h.type === 'ring' || h.type === 'foam') W.stats.drags++; return; }
    tap(h, p.x, p.y);
  }

  function updateDrags(dt) {
    for (var id in pointers) {
      var ptr = pointers[id];
      if (!ptr.item) continue;
      var it = ptr.item;
      var rate = 26 - it.wet * 10 - it.T.weight * 3;
      var nx = U.approach(it.x, it.tx, rate, dt), ny = U.approach(it.y, it.ty, rate, dt);
      it.vx = (nx - it.x) / Math.max(dt, 0.001);
      it.x = nx; it.y = ny;
      var targetRot = U.clamp(-it.vx * 0.0011 * (1 + it.wet), -0.7, 0.7);
      it.rot = U.approach(it.rot || 0, targetRot, 7 - it.wet * 3, dt);
    }
  }

  // ---- taps
  function tap(h, x, y) {
    W.stats.taps++;
    var M = W.machine;
    switch (h.type) {
      case 'visitor': W.tapVisitor(h.v); break;
      case 'dial':
        M.mode = (M.mode + 1) % 4;
        dialPulse = 1;
        A.click(W.pan(x));
        A.bell([659.25, 783.99, 880, 1046.5][M.mode], 0.04, W.pan(x));
        F.burst('spark', L.dial.x, L.dial.y, 6, 60, { max: 0.7, size: 7 });
        W.logEv('dial' + M.mode);
        if (M.mode === 2) for (var b = 0; b < 6; b++) F.bubble(L.dial.x, L.dial.y, 5 + Math.random() * 10, (Math.random() - 0.5) * 60, -40, { max: 5 });
        C.feel(W.mouse, 'surprise', 0.8, L.dial.x, L.dial.y, true);
        break;
      case 'drum':
      case 'ring':
        W.tapDoor(x, y);
        break;
      case 'body':
        M.wobble = 1;
        A.thud(W.pan(x));
        F.bubble(L.body.x0 + 140 + Math.random() * 300, L.body.y0 + 20, 10, 0, -30, { grow: 24 + Math.random() * 30, max: 8 });
        W.logEv('knockBody');
        break;
      case 'foam':
        var f = h.f;
        f.tr *= 0.55;
        for (var i = 0; i < 4; i++) F.bubble(f.x + (Math.random() - 0.5) * f.r, f.y - f.r * 0.6, 4 + Math.random() * 9, (Math.random() - 0.5) * 50, -50, { max: 3 + Math.random() * 3 });
        F.puddleAt(f.x, f.y + 4, [0.92, 0.94, 1], 0.6, 'floor');
        A.squish(W.pan(x));
        A.pop(W.pan(x));
        W.logEv('tapFoam');
        if (U.dist(W.mouse.x, W.mouse.y, x, y) < 200) C.feel(W.mouse, 'joy', 1, x, y, true);
        break;
      case 'bulb':
        var l = h.l;
        if (!l.lit) l.lit = true;
        else l.col = (l.col + 1) % BULB.length;
        l.pop = 1;
        A.bell([1046.5, 1174.66, 1318.5, 1567.98, 1760][l.col], 0.035, W.pan(x));
        W.logEv('bulb');
        break;
      case 'bundle': W.tapBundle(h.b); break;
      case 'window':
        W.dir.wxT = 0; // advance the weather
        A.thud(W.pan(x), true);
        A.click(W.pan(x));
        W.logEv('window');
        C.feel(W.mouse, 'surprise', 1, x, y, true);
        break;
      default:
        // empty space: blow a bubble that floats away
        F.bubble(x, y, 8 + Math.random() * 14, (Math.random() - 0.5) * 30, -30, { max: 8 + Math.random() * 6 });
        F.burst('spark', x, y, 3, 40, { max: 0.6, size: 6 });
        A.bloop(1.4, W.pan(x));
        W.logEv('tapEmpty');
    }
  }
  function tapItem(it) {
    W.stats.taps++;
    var o = itemInfo(it);
    for (var bi = F.bubbles.length - 1; bi >= 0; bi--) { var bb = F.bubbles[bi]; if (!bb.rider && !bb.carry && U.dist(o.x, o.y, bb.x, bb.y) < bb.r + 30) F.popBubble(bb); }
    if (it.wet > 0.3) {
      // squeeze: water comes out
      it.wet = Math.max(0, it.wet - 0.22);
      it.squash = 1;
      for (var i = 0; i < 9; i++) F.drop(o.x + (Math.random() - 0.5) * it.T.w * 0.6 * o.sc, o.y + it.T.h * 0.3 * o.sc, (Math.random() - 0.5) * 80, -40 - Math.random() * 80, U.ryb2rgb(it.c1), 1);
      A.squish(W.pan(o.x));
      if (it.alive) { it.face.emo = 'surprised'; it.emoT = 1; }
      W.logEv('squeeze');
    } else {
      it.squash = 1;
      it.hopV = 260; it.hop = 0.1;
      if (it.dirty > 0.05) {
        it.dirty = Math.max(0, it.dirty - 0.2);
        F.burst('dot', o.x, o.y, 10, 70, { max: 0.8, size: 3, col: [0.8, 0.74, 0.66], drag: 2 });
        A.flap(W.pan(o.x));
        W.logEv('dust');
      } else {
        it.fluff = Math.min(1, it.fluff + 0.12);
        it.fluffMax = Math.max(it.fluffMax || 0.4, it.fluff);
        F.burst('spark', o.x, o.y, 3, 50, { max: 0.6, size: 6 });
        W.logEv('fluff');
      }
      if (it.T.plush) A.rubber(W.pan(o.x));
      if (it.place === 'rope') { it.hangVel += (Math.random() < 0.5 ? -1 : 1) * 3.5; }
      if (it.alive) {
        it.love = (it.love || 0) + 1;
        it.face.emo = it.love > 5 && it.love % 3 === 0 ? 'dizzy' : U.pick(['happy', 'wink', 'love']);
        it.emoT = 1.6;
        F.burst('heart', o.x, o.y - 30, 2, 40, { max: 1.2, size: 6, col: [1, 0.55, 0.65], g: -30 });
        A.voice('plush', 'joy', W.pan(o.x));
      } else if (it.place === 'home') {
        W.mouse.lookX = o.x; W.mouse.lookY = o.y;
      }
    }
  }
  function tapAdd(a) {
    W.stats.taps++;
    a.wob = 1;
    if (a.kind === 'soap') {
      for (var i = 0; i < 5; i++) F.bubble(a.x + (Math.random() - 0.5) * 40, a.y - 20, 5 + Math.random() * 14, (Math.random() - 0.5) * 50, -50, { max: 7 + Math.random() * 5 });
      a.size = Math.max(0.4, a.size - 0.03);
      A.bloop(1.1, W.pan(a.x));
      W.logEv('tapSoap');
    } else if (a.kind === 'crystal') {
      a.glow = Math.min(1.5, (a.glow || 0) + 0.8);
      A.crystal(W.pan(a.x));
      F.burst('spark', a.x, a.y - 20, 5, 60, { max: 0.8, size: 8 });
      W.logEv('tapCrystal');
    } else {
      F.burst('petal', a.x, a.y - 20, 6, 50, { max: 4, size: 3, col: [0.72, 0.6, 0.92], g: 40, drag: 1.4, land: Math.max(a.y + 4, 890 + Math.random() * 80) });
      A.swish(W.pan(a.x));
      W.logEv('tapSprig');
    }
  }
  function tapMouse() {
    var m = W.mouse;
    W.stats.taps++;
    m.taps++;
    m.tapT = 3;
    if (m.act === 'walk') { m.act = 'idle'; m.tx = null; m.onArrive = null; m.idleT = -2; }
    if (m.act === 'sleep') { m.act = 'idle'; C.feel(m, 'surprise', 0.9); W.later(0.9, function () { C.feel(m, 'angry', 1.4); }); W.logEv('wakeMouse'); return; }
    if (m.act === 'hang') { m.hangT += 2; C.feel(m, 'joy', 1.5); return; }
    if (m.taps >= 4) { C.feel(m, 'angry', 2); m.taps = 0; W.logEv('mouseAngry'); return; }
    var emo = m.taps === 1 ? 'shy' : m.taps === 2 ? 'joy' : 'love';
    C.feel(m, emo, 1.6, m.x, m.y - 300);
    if (emo === 'love' && W.gifts.kerFlowers < 5) { W.gifts.kerFlowers++; m.flowers = W.gifts.kerFlowers; F.burst('spark', m.x, m.y - 140, 5, 50, { max: 0.8, size: 7 }); }
    W.logEv('tapMouse');
  }

  // ---- drops
  function visitorAt(x, y) {
    for (var i = 0; i < W.visitors.length; i++) {
      var v = W.visitors[i];
      if (v.gone || v.state === 'flyout' || v.state === 'walkout') continue;
      if (v.kind === 'bird' && U.dist(x, y, v.x, v.y) < 60) return v;
      if (v.kind === 'cat' && Math.abs(x - v.x) < 80 && y > v.y - 120 && y < v.y + 20) return v;
      if (v.kind === 'frog' && U.dist(x, y, v.x, v.y - 20) < 60) return v;
    }
    return null;
  }
  function dropItem(it, x, y) {
    W.stats.drags++;
    var v = visitorAt(x, y);
    if (v) {
      var r = W.giveToVisitor(v, it);
      if (r === 'take') return;
      // a bird on the line just reacts; the laundry still goes on the line
      if (v.kind !== 'bird') { W.toFloor(it, x, y, -120); return; }
    }
    if (W.inMachine(x, y) && y > L.body.y0 + 10) { W.insert(it); return; }
    var rp = W.rope.pointAt(W.rope.uAtX(x));
    if (y < rp.y + 200 && y > rp.y - 120 && x > W.rope.ax + 50 && x < W.rope.bx - 50) {
      var u = W.rope.freeU(x, it);
      if (u !== null) {
        W.hang(it, u);
        it.hangAng = U.clamp(it.rot || 0, -0.6, 0.6);
        it.hangVel = (it.vx || 0) * 0.004;
        F.burst('spark', rp.x, rp.y, 4, 50, { max: 0.6, size: 6 });
        if (it.wet > 0.3 && Math.random() < 0.7) C.feel(W.mouse, 'joy', 1.4, rp.x, rp.y, true);
        W.logEv('hang');
        return;
      }
      C.feel(W.mouse, 'surprise', 1, x, y);
    }
    if (W.store(it, x, y)) { W.logEv('store'); return; }
    it.dropAngry = true;
    W.toFloor(it, x, y, 0);
    it.vr = (Math.random() - 0.5) * 2;
  }
  function dropAdd(a, x, y) {
    W.stats.drags++;
    if (W.inMachine(x, y) && y > L.body.y0 + 10) { W.insertAdd(a); return; }
    if (a.prev && a.prev.place === 'home' && U.dist(x, y, a.prev.x, a.prev.y) < 60) { a.place = 'home'; a.x = a.prev.x; a.y = a.prev.y; return; }
    a.place = 'fall';
    a.vy = 0;
    a.landY = y > 885 ? Math.min(985, y) : 890 + Math.random() * 70;
    var sh = W.shelfAt(x, y - 1, y + 400);
    if (sh !== null && sh > y) a.landY = sh;
  }
  function dropMouse(x, y) {
    var m = W.mouse;
    W.stats.drags++;
    var rp = W.rope.pointAt(W.rope.uAtX(x));
    m.taps = 0;
    if (Math.abs(y - 75 - rp.y) < 110 && x > W.rope.ax + 60 && x < W.rope.bx - 60) {
      m.act = 'hang'; m.perch = 'rope'; m.hangU = W.rope.uAtX(x); m.hangT = 5 + Math.random() * 3;
      W.rope.p[Math.round(m.hangU * (W.rope.n - 1))][1] += 20;
      C.feel(m, 'joy', 2.4);
      A.voice('mouse', 'joy', W.pan(x));
      W.logEv('mouseHang');
      return;
    }
    var top = W.machineTopAt(x);
    if (W.inGlass(x, y - 60) || W.inGlass(x, y)) {
      // she does not want to go into the machine!
      m.act = 'fall'; m.vy = -260; m.vx = (x < L.mx ? -1 : 1) * 120;
      m.landY = L.walkY + Math.random() * 20; m.landPerch = 'floor';
      W.later(0.8, function () { C.feel(m, 'angry', 2.2, L.mx, L.my); });
      W.logEv('mouseRefuse');
      return;
    }
    if (top !== null && y < top + 70) { m.act = 'fall'; m.vy = 0; m.vx = 0; m.landY = top; m.landPerch = 'top'; m.y = Math.min(m.y, top - 10); W.logEv('mouseTop'); return; }
    m.act = 'fall'; m.vy = 0; m.vx = 0;
    m.landY = U.clamp(Math.max(y, L.walkY - 10), L.walkY - 10, 985);
    m.landPerch = 'floor';
  }

  // ------------------------------------------------------------------ debug / test API
  window.__n1 = {
    W: W, V: V,
    L: function () { return L; },
    summary: function () { return W.summary(); },
    hit: function (x, y) { var h = hitTest(x, y); return h.type + (h.it ? ':' + h.it.id : ''); },
    toClient: function (x, y) { var r = stage.getBoundingClientRect(); return { x: r.left + x * V.s, y: r.top + y * V.s }; },
    itemCenter: function (id) { for (var i = 0; i < W.items.length; i++) if (W.items[i].id === id) { var o = itemInfo(W.items[i]); return this.toClient(o.x, o.y); } return null; },
    event: function (name) { W.runEvent(name, W.items.filter(function (it) { return it.place === 'floor'; }), W.items.filter(function (it) { return it.place === 'home' && it.alive; })); },
    setTod: function (t) { W.dir.tod = t; },
    glOk: function () { return Wt.ok; },
    audioCount: function () { return A.count; },
    started: function () { return started; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
