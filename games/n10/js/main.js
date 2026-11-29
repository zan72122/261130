/* シャボン玉ライド — boot, loop, input */
(function () {
  'use strict';
  const G = window.G, U = G.U;
  const glc = document.getElementById('gl');
  const fxc = document.getElementById('fx');
  const ctx = fxc.getContext('2d');
  G.quality = 1;
  G.lockQ = /[?&]hq/.test(location.search);
  G.H = 1000;
  G.horizon = 695;
  G.sun = { x: 0, y: 700 };
  G.errors = [];
  window.addEventListener('error', (e) => { G.errors.push(String(e.message || e)); });

  const gl = G.initGL(glc);
  if (!gl) {
    // no WebGL: show a calm painted sky so the screen is never blank (no text)
    fxc.style.background = 'linear-gradient(#55648c,#c9a1a8 60%,#f6d6aa 72%,#7b8a58 74%,#4d5a3a)';
    return;
  }

  /* ================= sizing ================= */
  let built = false;
  function resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const aspect = w / h;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const q = G.quality;
    G.rs = (h * dpr * q) / 1000;
    glc.width = Math.round(w * dpr * q); glc.height = Math.round(h * dpr * q);
    glc.style.width = w + 'px'; glc.style.height = h + 'px';
    const odpr = Math.min(dpr, 2) * Math.max(0.75, q);
    fxc.width = Math.round(w * odpr); fxc.height = Math.round(h * odpr);
    fxc.style.width = w + 'px'; fxc.style.height = h + 'px';
    G.fxScale = [fxc.width / (1000 * aspect), fxc.height / 1000];
    G.screen = { w, h };
    const newW = 1000 * aspect;
    if (!built || Math.abs(newW - G.W) / G.W > 0.08) {
      G.W = newW;
      buildWorld();
    } else {
      G.fxScale = [fxc.width / G.W, fxc.height / G.H];
    }
    G.R.initCloudFBO();
  }
  function buildWorld() {
    G.sun = { x: G.W * 0.17, y: 712 };
    if (!built) { G.R.init(); G.chars.initRider(); G.chars.wire(); }
    G.town.build(20261130);
    G.sky.build();
    G.bubbles.init();
    G.chars.initResidents();
    G.chars.initCat();
    G.chars.initKite();
    G.world.items = []; G.world.payloads = []; G.fx.list.length = 0;
    built = true;
  }

  /* ================= input ================= */
  const I = (G.input = { pointers: {} });
  const toWorld = (e) => ({ x: (e.clientX / G.screen.w) * G.W, y: (e.clientY / G.screen.h) * G.H });
  function onDown(e) {
    e.preventDefault();
    G.audio.init();
    const p = toWorld(e);
    G.idleT = 0; G.inputCount++;
    if (G.hint) G.hint.a = 0;
    const comp = G.bubbles.compAt(p.x, p.y, 14);
    I.pointers[e.pointerId] = { id: e.pointerId, x: p.x, y: p.y, x0: p.x, y0: p.y, lx: p.x, ly: p.y, t0: performance.now(), lt: performance.now(), vx: 0, vy: 0, moved: false, mode: null, comp };
    try { fxc.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
  function onMove(e) {
    const P = I.pointers[e.pointerId];
    if (!P) return;
    e.preventDefault();
    const p = toWorld(e);
    const now = performance.now();
    const dtm = Math.max(4, now - P.lt) / 1000;
    const vx = (p.x - P.lx) / dtm, vy = (p.y - P.ly) / dtm;
    P.vx = U.lerp(P.vx, vx, 0.5); P.vy = U.lerp(P.vy, vy, 0.5);
    P.x = p.x; P.y = p.y; P.lx = p.x; P.ly = p.y; P.lt = now;
    G.idleT = 0;
    if (!P.moved && U.dist(p.x, p.y, P.x0, P.y0) > 14) {
      P.moved = true;
      if (P.comp && G.bubbles.comps.indexOf(P.comp) >= 0) { P.mode = 'carry'; G.bubbles.holdComp(P.comp, P.id); }
      else { P.mode = 'wind'; G.stats.drags++; }
    }
    if (P.mode === 'wind') G.world.dragWind(p.x, p.y, P.vx, P.vy);
  }
  function onUp(e) {
    const P = I.pointers[e.pointerId];
    if (!P) return;
    e.preventDefault();
    G.audio.init();
    if (P.mode === 'carry') G.bubbles.dropHeld(P.id);
    else if (!P.moved && performance.now() - P.t0 < 700) tap(P.x0, P.y0);
    delete I.pointers[e.pointerId];
  }
  fxc.addEventListener('pointerdown', onDown, { passive: false });
  fxc.addEventListener('pointermove', onMove, { passive: false });
  fxc.addEventListener('pointerup', onUp, { passive: false });
  fxc.addEventListener('pointercancel', (e) => { const P = I.pointers[e.pointerId]; if (P && P.mode === 'carry') G.bubbles.dropHeld(P.id); delete I.pointers[e.pointerId]; });
  ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'contextmenu', 'dblclick'].forEach((n) => document.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }));
  document.addEventListener('touchend', () => G.audio.init(), { passive: true });
  document.addEventListener('visibilitychange', () => { if (G.audio.ctx) { if (document.hidden) G.audio.ctx.suspend(); else G.audio.ctx.resume(); } });

  /* ================= taps: every touch leaves something behind ================= */
  G.lastTap = null;
  function tap(x, y) {
    G.stats.taps++;
    const BB = G.bubbles, C = G.chars, T = G.town, Wd = G.world, B = G.bub, A = G.audio;
    const done = (what) => { G.lastTap = { what, x, y, t: G.t }; G.outcome('tap:' + what); };
    // companion: let it go
    const comp = BB.compAt(x, y, 12);
    if (comp) { BB.releaseComp(comp, 'tap'); return done('comp'); }
    const fr = BB.freeAt(x, y, 16);
    if (fr) {
      if (BB.comps.length < 14) { BB.joinFree(fr); G.fx.trail(x, y, BB.comps[BB.comps.length - 1] || B, 'star'); }
      else BB.popFree(fr);
      return done('free');
    }
    const it = Wd.itemAt(x, y, 18);
    if (it) {
      if (!BB.giveToComps(it.kind, it.x, it.y)) { const c = BB.newComp(it.x, it.y, [it.kind]); BB.addComp(c); }
      it.dead = true;
      return done('item');
    }
    const dr = BB.dropAt(x, y, 18);
    if (dr) { dr.mode = 'home'; dr.age = 0; A.play('plip', { v: 0.5, p: 1.2 }); G.fx.ring(dr.x, dr.y, 24, [0.8, 0.9, 1]); return done('drop'); }
    const be = BB.berryAt(x, y, 14);
    if (be) { BB.pickBerry(be.c, be.b, false); return done('berry'); }
    if (C.kiteAt(x, y)) {
      if (C.kiteReturn('tap')) return done('kite');
      if (C.kite.state === 'fly') { C.kite.vy = -60; A.play('boing', { v: 0.3, p: 1.6 }); C.resReact(C.kid, 'laugh', 1.6); return done('kiteTug'); }
    }
    for (const cl of G.sky.clouds) {
      if (cl.face && cl.contains(x, y, 10)) {
        cl.poke(x, y, 0, 60, 50); cl.squishV += 2;
        Wd.cheer(cl, 1); A.play('cloudBounce', { v: 0.5 });
        return done('raincloud');
      }
    }
    // perched birds
    for (const b of C.birds) {
      if (b.state === 'perch' && U.dist(x, y, b.x, b.y - 8) < 24) { C.scareBirds(1); return done('bird'); }
    }
    // the ride bubble
    if (U.dist(x, y, B.x, B.y) < B.r && B.state !== 'pop') {
      const lx = (x - B.x) / B.r, ly = (y - B.y) / B.r;
      if (B.thick < 0.12) { BB.popMain(lx, ly); return done('bubblePop'); }
      BB.impulse(B, Math.atan2(ly, lx), 0.32);
      BB.addVortex(lx, ly, U.rand(-2.5, 2.5), 0.4);
      B.vx += -lx * 50; B.vy += -ly * 50;
      B.tapTimes.push(G.t);
      A.play('boing', { v: 0.6 });
      G.fx.ring(x, y, 40, [1, 0.9, 1]);
      const n = B.tapTimes.length;
      const r = C.rider;
      if (r.emo === 'sleepy') { C.riderEmo('surprise', 1.2, 2); setTimeout(() => C.riderEmo('joy', 2, 1), 1200); }
      else if (n >= 5) C.riderEmo('grumpy', 3.2, 3);
      else if (n === 3) C.riderEmo('laugh', 2, 2);
      else C.riderEmo(U.pick(['wave', 'joy', 'whee']), 1.8, 2);
      if (C.birds.some((b) => b.state === 'perch')) C.scareBirds(0.5 + n * 0.2);
      return done('bubble');
    }
    if (C.cat && U.dist(x, y, C.cat.x, C.cat.y - 10) < 26) {
      const cat = C.cat;
      cat.pets = (cat.petT && G.t - cat.petT < 8) ? cat.pets + 1 : 1; cat.petT = G.t;
      if (cat.pets >= 4) { C.catReact('angry', 2.5); setTimeout(() => { const hs = T.fg.filter((h) => h !== cat.house && h.top); if (hs.length) C.placeCat(U.pick(hs)); C.catReact('grumpy', 2); }, 2400); }
      else C.catReact(cat.pets >= 3 ? 'joy' : 'love', 2.5);
      return done('cat');
    }
    const res = C.residentNear(x, y, 30);
    if (res) {
      res.taps = (res.tapT && G.t - res.tapT < 6) ? (res.taps || 0) + 1 : 1; res.tapT = G.t;
      if (res.isKid && C.kite.state !== 'fly') C.resReact(res, 'sad', 3);
      else if (res.taps >= 5) C.resReact(res, 'grumpy', 3);
      else if (res.wet > 0) C.resReact(res, 'wet', 2);
      else { const seq = ['wave', 'joy', 'laugh', 'clap']; C.resReact(res, seq[(res.taps - 1) % 4], 2.2); if (res.taps >= 2) { res.wand = true; res.wandT = 4; } }
      return done('resident');
    }
    const h = T.houseAt(x, y);
    if (h) {
      h.knockTs = (h.knockTs || []).filter((tt) => G.t - tt < 7); h.knockTs.push(G.t);
      const lit = T.lightHouse(h, 1);
      A.play('door'); A.play('chime', { i: 2 + (h.id % 5), v: 0.5 });
      G.fx.ring(x, y, 20, [1, 0.9, 0.7]);
      const r = h.resident;
      if (r) {
        if (h.knockTs.length >= 4) C.resReact(r, 'angry', 3);
        else if (r.state !== 'out') C.resReact(r, h.knockTs.length > 1 ? 'curious' : 'wave', 2.2);
        else C.resReact(r, U.pick(['joy', 'wave', 'clap']), 2);
      } else if (!lit) {
        for (const w of h.windows) { w.lit = 0.2; }
      }
      return done('house');
    }
    const tr = T.treeAt(x, y, 8);
    if (tr) {
      if (tr.kite) { C.kiteReturn('tree'); }
      for (let i = 0; i < 5; i++) G.fx.add({ x: tr.x + U.rand(-tr.r, tr.r), y: tr.y + U.rand(-tr.r, tr.r) * 0.5, vx: U.rand(-30, 30), vy: U.rand(-20, 10), life: 2.5, size: 7, spr: tr.blossom ? 'petal' : 'leaf', grav: 40, drag: 1, vr: U.rand(-3, 3) });
      if (tr.blossom) for (let i = 0; i < 3; i++) Wd.addItem('petal', tr.x + U.rand(-10, 10), tr.y - 10, { vy: -40, life: 25 });
      if (tr.fruit) { const r = C.residentNear(tr.x, tr.base, 220); if (r) C.resReact(r, 'joy', 2); }
      tr.grow = Math.min(1, tr.grow + 0.12);
      A.play('fluff');
      return done('tree');
    }
    for (const cl of G.sky.clouds) {
      if (cl.contains(x, y, 6)) {
        cl.poke(x, y, 0, cl.kind === 'bank' ? 40 : 90, 55); cl.squishV += cl.kind === 'bank' ? 0.6 : 2.4;
        A.play('cloudBounce', { v: 0.45 });
        if ((cl.tapDropT || 0) < G.t) { cl.tapDropT = G.t + 1.2; const d = BB.addDrop(x, cl.y + 6, 0, 10, 'fall', 13); d.landY = 0; }
        if (cl.rain > 0 && !cl.face) cl.rain += 2;
        return done(cl.kind === 'bank' ? 'bank' : 'cloud');
      }
    }
    if (y > 740) {
      T.addFlower(x, y);
      for (let i = 0; i < 4; i++) G.fx.spark(x, y - 6, [1, 0.95, 0.8]);
      A.play('grow', { v: 0.4 });
      return done('ground');
    }
    BB.addFree(x, y, U.rand(-10, 10), -12, U.rand(17, 25));
    A.play('tap', { v: 0.8, p: 0.9 + Math.random() * 0.3 });
    return done('sky');
  }
  G.tap = tap;

  /* ================= hints (pictures only) ================= */
  G.hint = { a: 0, t: 0, kind: 'drag', x0: 0, y0: 0, x1: 0, y1: 0 };
  function updateHint(dt) {
    const h = G.hint;
    h.t += dt;
    let want = null;
    const B = G.bub;
    if (G.inputCount === 0 && G.playT > 4) want = { kind: 'drag', x0: B.x - B.r * 1.3, y0: B.y + B.r * 0.2, x1: B.x - B.r * 0.2, y1: B.y + B.r * 0.1 };
    else if (G.idleT > 14) {
      const it = G.chars.interest;
      if (G.bubbles.comps.length && G.idleT > 20) { const c = G.bubbles.comps[G.bubbles.comps.length - 1]; want = { kind: 'tap', x0: c.x, y0: c.y }; }
      else if (it && it.x != null && it.y != null && it.y < 1000) want = { kind: 'tap', x0: it.x, y0: it.y + (it.face ? 0 : 0) };
      else want = { kind: 'drag', x0: G.W * 0.25, y0: 520, x1: G.W * 0.55, y1: 480 };
    }
    if (want) {
      if (h.kind !== want.kind || h.a < 0.02) { Object.assign(h, want); h.t = 0; }
      else { h.x0 = U.lerp(h.x0, want.x0, dt * 2); h.y0 = U.lerp(h.y0, want.y0, dt * 2); if (want.x1 != null) { h.x1 = want.x1; h.y1 = want.y1; } }
      h.a = Math.min(1, h.a + dt * 1.5);
    } else h.a = Math.max(0, h.a - dt * 3);
  }

  /* ================= loop ================= */
  let last = performance.now();
  let perfAcc = 0, perfN = 0, perfT = 0, goodT = 0;
  function update(dt) {
    G.t += dt; G.playT += dt; G.idleT += dt; G.dt = dt;
    G.addVivid(dt * 0.0016);
    G.world.update(dt);
    G.sky.update(dt);
    G.bubbles.update(dt);
    G.town.update(dt);
    G.chars.updateRider(dt);
    G.chars.updateResidents(dt);
    G.chars.updateBirds(dt);
    G.chars.updateKite(dt);
    G.audio.update(dt);
    updateHint(dt);
  }
  function render() {
    const R = G.R;
    gl.viewport(0, 0, glc.width, glc.height);
    R.drawSky();
    G.sky.drawStars(); R.flushSprites();
    R.cloudLight();
    G.sky.drawBanks();
    G.town.drawBase();
    G.town.drawDynamic(); R.flushSprites();
    G.sky.drawCushions(); R.flushSprites();
    G.bubbles.drawContents();
    G.bubbles.drawFilms();
    G.bubbles.drawMain();
    G.world.drawItems(); G.world.drawPayloads(); G.fx.draw(); R.flushSprites();
    // 2D overlay: characters
    const sx = fxc.width / G.W, sy = fxc.height / G.H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fxc.width, fxc.height);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    const C = G.chars;
    C.drawProps(ctx);
    C.drawKite(ctx);
    C.drawResidents(ctx);
    C.drawCat(ctx);
    for (const cl of G.sky.clouds) if (cl.face) C.drawCloudFace(ctx, cl);
    C.drawBirds(ctx);
    C.drawCompFaces(ctx);
    C.drawHint(ctx);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 1 / 60;
    const rawDt = dt;
    dt = Math.min(dt, 1 / 20);
    try {
      update(dt);
      if (!gl.isContextLost()) render();
    } catch (e) {
      console.error(e);
      G.errors.push(String(e && e.stack || e));
    }
    G.frame++;
    // adaptive resolution keeps the iPad smooth
    perfAcc += rawDt; perfN++; perfT += rawDt;
    if (perfT > 2.5) {
      const avg = perfAcc / perfN;
      if (G.lockQ) { /* fixed quality for captures */ }
      else if (avg > 0.024 && G.quality > 0.6) { G.quality = Math.max(0.6, G.quality - 0.12); resize(); goodT = 0; }
      else if (avg < 0.0175) { goodT += perfT; if (goodT > 12 && G.quality < 1) { G.quality = Math.min(1, G.quality + 0.1); resize(); goodT = 0; } }
      perfAcc = 0; perfN = 0; perfT = 0;
      G.fps = 1 / avg;
    }
  }
  glc.addEventListener('webglcontextlost', (e) => e.preventDefault());
  glc.addEventListener('webglcontextrestored', () => { location.reload(); });
  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150); });
  resize();
  G.audio.play('inflate');
  requestAnimationFrame((t) => { last = t; frame(t); });

  // headless/test helper: advance the simulation without waiting
  G.step = function (sec, dt) { dt = dt || 1 / 30; for (let s = 0; s < sec; s += dt) update(dt); };
})();
