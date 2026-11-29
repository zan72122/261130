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
    const free = comp ? null : G.bubbles.freeAt(p.x, p.y, 26);
    const B = G.bub;
    const onBubble = !comp && !free && B.state !== 'pop' && U.dist(p.x, p.y, B.x, B.y) < B.r * 0.92 && !G.chars.residentNear(p.x, p.y, 36);
    let cloud = null;
    if (!comp && !free && !onBubble) for (const cl of G.sky.clouds) if (cl.kind !== 'bank' && !cl.rainCloud && cl.contains(p.x, p.y, 6)) { cloud = cl; break; }
    I.pointers[e.pointerId] = { id: e.pointerId, x: p.x, y: p.y, x0: p.x, y0: p.y, lx: p.x, ly: p.y, t0: performance.now(), lt: performance.now(), vx: 0, vy: 0, moved: false, mode: null, comp, free, onBubble, cloud };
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
      G.stats.drags++;
      if (P.comp && G.bubbles.comps.indexOf(P.comp) >= 0) { P.mode = 'carry'; G.bubbles.holdComp(P.comp, P.id); G.outcome('drag:carry'); }
      else if (P.free && !P.free.dead) {
        // a small bubble sticks to the finger and its neighbours come along (no popping: that's what a tap does)
        P.mode = 'herd'; P.herd = [];
        for (const f of G.bubbles.frees) {
          if (f.dead || U.dist(f.x, f.y, P.free.x, P.free.y) > 190) continue;
          f.herdPid = P.id; f.hox = (f.x - P.free.x) * 0.55; f.hoy = (f.y - P.free.y) * 0.55; f.life = Math.max(f.life, f.age + 40);
          P.herd.push(f);
        }
        G.audio.play('chime', { i: 4, v: 0.5 }); G.chars.riderEmo('amazed', 1.5, 3);
        G.outcome('drag:herd');
      }
      else if (P.onBubble && G.bub.state !== 'pop' && !G.bub.grab) {
        P.mode = 'grab'; G.bub.grab = { x: p.x, y: p.y, pid: P.id, ox: P.x0 - G.bub.x, oy: P.y0 - G.bub.y };
        G.chars.riderEmo('hold', 1.5, 3); G.audio.play('boing', { v: 0.3, p: 0.8 }); G.outcome('drag:grab');
      } else if (P.cloud) { P.mode = 'cloud'; P.cloud.squishV += 1; G.outcome('drag:cloud'); }
      else { P.mode = 'wind'; G.outcome('drag:wind'); }
    }
    if (P.mode === 'wind') G.world.dragWind(p.x, p.y, P.vx, P.vy);
    else if (P.mode === 'herd') {
      if (Math.random() < 0.6) G.fx.micro(p.x + U.rand(-12, 12), p.y + U.rand(-12, 12), -P.vx * 0.05, -P.vy * 0.05);
    }
    else if (P.mode === 'grab' && G.bub.grab) {
      const gb = G.bub.grab; gb.x = p.x - gb.ox * 0.5; gb.y = p.y - gb.oy * 0.5;
      // a trail of tiny bubbles peels off the back of the big bubble, and small bubbles nearby are drawn along
      const B = G.bub, sp = Math.hypot(P.vx, P.vy);
      if (sp > 30 && Math.random() < 0.7) { const a = Math.atan2(-P.vy, -P.vx) + U.rand(-0.6, 0.6); G.fx.micro(B.x + Math.cos(a) * B.r * 0.97, B.y + Math.sin(a) * B.r * 0.97, Math.cos(a) * 30, Math.sin(a) * 30); }
      for (const f of G.bubbles.frees) if (!f.dead && f.herdPid == null && U.dist(f.x, f.y, B.x, B.y) < B.r + 240) f.followT = G.t + 4;
      // the film gets stirred where the finger holds it
      if (Math.random() < 0.15) G.bubbles.addVortex(U.clamp(gb.ox / G.bub.r, -0.9, 0.9), U.clamp(gb.oy / G.bub.r, -0.9, 0.9), U.clamp((P.vx * gb.oy - P.vy * gb.ox) / (G.bub.r * 300), -2, 2), 0.4);
    } else if (P.mode === 'cloud') {
      const cl = P.cloud;
      // the puffs near the finger stretch toward it
      for (const pf of cl.puffs) {
        const q = cl.puffPos(pf);
        const d = U.dist(q.x, q.y, P.x0, P.y0);
        if (d < cl.w * 0.45) { const f = 1 - d / (cl.w * 0.45); pf.dx += (p.x - P.x0) * f * 0.06; pf.dy += (p.y - P.y0) * f * 0.06; pf.vx = 0; pf.vy = 0; }
      }
      P.x0 += (p.x - P.x0) * 0.06; P.y0 += (p.y - P.y0) * 0.06;
      P.stretch = U.dist(p.x, p.y, cl.x, cl.y);
    }
  }
  function onUp(e) {
    const P = I.pointers[e.pointerId];
    if (!P) return;
    e.preventDefault();
    G.audio.init();
    if (P.mode === 'carry') G.bubbles.dropHeld(P.id);
    else if (P.mode === 'herd') {
      // let go: the little flock floats off the way the finger was moving
      for (const f of P.herd) if (!f.dead) { f.herdPid = null; f.vx = P.vx * 0.3 + U.rand(-20, 20); f.vy = P.vy * 0.3 - 20 + U.rand(-15, 15); }
      for (let i = 0; i < 6; i++) G.fx.micro(P.x + U.rand(-20, 20), P.y + U.rand(-20, 20), P.vx * 0.1, P.vy * 0.1 - 10);
      G.audio.play('fluff');
    }
    else if (P.mode === 'grab') {
      const B = G.bub; B.grab = null;
      G.bubbles.impulse(B, Math.atan2(P.vy, P.vx), 0.3); B.vx += P.vx * 0.12; B.vy += P.vy * 0.12;
      // where you put it, it stays for a while: the air calms down around it
      G.world.pref = { x: U.clamp(P.vx * 0.02, -8, 8), y: U.clamp(P.vy * 0.02, -6, 6) }; G.world.prefT = 7;
      G.gust.x = 0; G.gust.y = 0; G.stamps.length = 0; G.wind.x *= 0.3; G.wind.y *= 0.3;
      G.audio.play('boing', { v: 0.7 }); G.chars.riderEmo('whee', 1.6, 3);
    } else if (P.mode === 'cloud') {
      const cl = P.cloud;
      if ((P.stretch || 0) > cl.w * 0.55) G.world.splitCloud(cl, P.x, P.y);
      else { cl.squishV += 2; G.audio.play('cloudBounce', { v: 0.4 }); }
    }
    else if (!P.moved && performance.now() - P.t0 < 700) tap(P.x0, P.y0);
    delete I.pointers[e.pointerId];
  }
  fxc.addEventListener('pointerdown', onDown, { passive: false });
  fxc.addEventListener('pointermove', onMove, { passive: false });
  fxc.addEventListener('pointerup', onUp, { passive: false });
  fxc.addEventListener('pointercancel', (e) => { const P = I.pointers[e.pointerId]; if (P && P.mode === 'carry') G.bubbles.dropHeld(P.id); if (P && P.mode === 'grab') G.bub.grab = null; if (P && P.herd) for (const f of P.herd) f.herdPid = null; delete I.pointers[e.pointerId]; });
  ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'contextmenu', 'dblclick'].forEach((n) => document.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }));
  document.addEventListener('touchend', () => G.audio.init(), { passive: true });
  document.addEventListener('visibilitychange', () => { if (G.audio.ctx) { if (document.hidden) G.audio.ctx.suspend(); else G.audio.ctx.resume(); } });

  /* ================= taps: every target answers in its own way ================= */
  G.lastTap = null;
  // the girl turns to look at whatever was touched
  const lookAt = (x, y) => { G.chars.interest = { x, y }; };
  function tap(x, y) {
    G.stats.taps++;
    const BB = G.bubbles, C = G.chars, T = G.town, Wd = G.world, B = G.bub, A = G.audio;
    const done = (what) => { G.lastTap = { what, x, y, t: G.t }; G.outcome('tap:' + what); lookAt(x, y); return what; };
    // a friend bubble: it bursts and lets its treasure fall
    // the fountain's basin answers first (soap bubbles keep rising just above it)
    if (Wd.fountainHit(x, y) && y > T.fountain.y - 4) { Wd.tapFountain(); return done('fountain'); }
    // a floating little bubble: it always bursts right there (spray, ring, glitter, a puddle below)
    const fr = BB.freeAt(x, y, 30);
    if (fr) { BB.popFree(fr, 'tap'); return done('free'); }
    // the girl inside the bubble comes next: friends or a kite passing in front don't steal her taps
    if (C.riderHit(x, y)) { C.tapRider(); return done('rider'); }
    const comp = BB.compAt(x, y, 22);
    if (comp) { BB.releaseComp(comp, 'tap'); return done('comp'); }
    const crt = C.creatureAt(x, y);
    if (crt) { C.tapCreature(crt); return done(crt.kind); }
    const it = Wd.itemAt(x, y, 18);
    if (it) {
      if (!BB.giveToComps(it.kind, it.x, it.y)) { const c = BB.newComp(it.x, it.y, [it.kind]); BB.addComp(c); }
      it.dead = true;
      return done('item');
    }
    const be = BB.berryAt(x, y, 22);
    if (be) { BB.pickBerry(be.c, be.b, false); return done('berry'); }
    if (C.kiteAt(x, y)) {
      if (C.kiteReturn('tap')) return done('kite');
      if (C.kite.state === 'fly') { C.kite.loop = 1; A.play('boing', { v: 0.3, p: 1.6 }); C.resReact(C.kid, 'laugh', 1.6); return done('kiteTug'); }
    }
    // people in the town (drawn on top, so they win over the big bubble)
    const res = C.residentNear(x, y, 36);
    if (res) { C.tapResident(res); return done(res.isKid ? 'kid' : 'resident'); }
    if (Wd.fountainHit(x, y)) { Wd.tapFountain(); return done('fountain'); }
    if (C.cat && U.dist(x, y, C.cat.x, C.cat.y - 10) < 28) {
      const cat = C.cat;
      cat.pets = (cat.petT && G.t - cat.petT < 8) ? cat.pets + 1 : 1; cat.petT = G.t;
      G.fx.heart(cat.x, cat.y - 24);
      if (cat.pets >= 4) { C.catReact('angry', 2.5); setTimeout(() => { const hs = T.fg.filter((h) => h !== cat.house && h.top); if (hs.length) C.placeCat(U.pick(hs)); C.catReact('grumpy', 2); }, 2400); }
      else C.catReact(cat.pets >= 3 ? 'joy' : 'love', 2.5);
      return done('cat');
    }
    for (const b of C.birds) {
      if (b.state === 'perch' && U.dist(x, y, b.x, b.y - 8) < 24) { C.scareBirds(1); return done('bird'); }
    }
    // the soap film of the big bubble
    if (U.dist(x, y, B.x, B.y) < B.r && B.state !== 'pop') {
      const lx = (x - B.x) / B.r, ly = (y - B.y) / B.r;
      BB.impulse(B, Math.atan2(ly, lx), 0.34);
      BB.addDye(lx, ly);
      BB.addVortex(lx, ly, (Math.random() < 0.5 ? -1 : 1) * U.rand(2.2, 3.2), 0.36);
      B.thick = Math.max(0.3, B.thick - 0.02);   // a poke thins the film a little (more colourful) but never breaks it
      B.vx += -lx * 40; B.vy += -ly * 40;
      B.tapTimes.push(G.t);
      A.play('boing', { v: 0.6 });
      G.fx.ring(x, y, 46, [1, 0.88, 1]);
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; G.fx.add({ x, y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, life: 0.6, size: 12, size1: 0, spr: 'spark', col: [[1, 0.6, 0.9], [0.6, 0.9, 1], [1, 0.95, 0.5], [0.6, 1, 0.75]][i % 4], add: 1, drag: 2.5 }); }
      const n = B.tapTimes.length;
      if (C.rider.emo === 'sleepy') { C.riderEmo('surprise', 1.2, 3); setTimeout(() => C.riderEmo('joy', 2, 2), 1200); }
      else if (n >= 5) C.riderEmo('nervous', 2.4, 3);
      else C.riderEmo(B.thick < 0.45 ? 'nervous' : 'amazed', 1.6, 2);
      if (C.birds.some((b) => b.state === 'perch')) C.scareBirds(0.5 + n * 0.2);
      return done('bubble');
    }
    const h = T.houseAt(x, y);
    if (h) {
      h.knockTs = (h.knockTs || []).filter((tt) => G.t - tt < 7); h.knockTs.push(G.t);
      h.knocks = (h.knocks || 0) + 1;
      A.play('door'); A.play('chime', { i: 2 + (h.id % 5), v: 0.5 });
      G.fx.ring(x, y, 30, [1, 0.9, 0.7]);
      // the house wakes up step by step: lights -> flower boxes -> string lights -> roof garden
      const stage = h.knocks;
      if (stage === 1) { T.lightHouse(h); for (const w of h.windows) { w.lit = 1; G.fx.add({ x: w.x, y: w.y, life: 0.6, size: w.w * 2, size1: w.w * 7, spr: 'glow', col: [1, 0.85, 0.5], a: 0.8, add: 1 }); } }
      else if (stage === 2) { h.flowerBox = 1; A.play('grow'); }
      else if (stage === 3) { h.fairy = 1; A.play('light'); }
      else if (stage === 4) { h.roofGarden = 1; A.play('grow'); }
      for (let i = 0; i < 6; i++) G.fx.spark(h.x + U.rand(-h.w / 2, h.w / 2), h.y - h.hw * U.rand(0.2, 1.2), [1, 0.9, 0.6]);
      G.outcome('house:' + Math.min(stage, 5));
      const r = h.resident;
      if (r) {
        if (h.knockTs.length >= 4) C.resReact(r, 'angry', 3);
        else if (r.state !== 'out') C.resReact(r, h.knockTs.length > 1 ? 'curious' : 'wave', 2.2);
        else C.tapResident(r);
      } else C.windowWave(h);
      return done('house');
    }
    const tr = T.treeAt(x, y, 8);
    if (tr) {
      tr.taps = (tr.taps || 0) + 1;
      if (tr.kite) { C.kiteReturn('tree'); }
      for (let i = 0; i < 7; i++) G.fx.add({ x: tr.x + U.rand(-tr.r, tr.r), y: tr.y + U.rand(-tr.r, tr.r) * 0.5, vx: U.rand(-40, 40), vy: U.rand(-30, 10), life: 2.5, size: 7, spr: tr.blossom ? 'petal' : 'leaf', grav: 40, drag: 1, vr: U.rand(-3, 3) });
      if (tr.taps === 2) { tr.blossom = 1; A.play('sparkle'); G.outcome('tree:blossom'); }
      else if (tr.taps === 3) { tr.fruit = 1; A.play('grow'); G.outcome('tree:fruit'); }
      else if (tr.taps >= 4) { for (let i = 0; i < 3; i++) Wd.addItem('petal', tr.x + U.rand(-10, 10), tr.y - 10, { vy: -40, life: 25 }); const r = C.residentNear(tr.x, tr.base, 260); if (r) C.resReact(r, 'joy', 2); G.outcome('tree:petals'); }
      // a little bird flutters out
      if (tr.taps === 1 && C.roofBirds.length < 18) { const b = C.roofBirds.find((q) => Math.random() < 0.3); if (b) { b.emo = 'surprise'; b.emoT = 1; } }
      tr.grow = Math.min(1, tr.grow + 0.12);
      A.play('fluff');
      return done('tree');
    }
    for (const cl of G.sky.clouds) {
      if (cl.kind !== 'bank' && cl.contains(x, y, 10)) { Wd.tapCloud(cl, x, y); return done('cloud'); }
    }
    const dr = BB.dropAt(x, y, 18);
    if (dr) { dr.mode = 'home'; dr.age = 0; A.play('plip', { v: 0.5, p: 1.2 }); G.fx.ring(dr.x, dr.y, 24, [0.8, 0.9, 1]); return done('drop'); }
    for (const cl of G.sky.clouds) {
      if (cl.kind === 'bank' && cl.contains(x, y, 4)) { Wd.tapCloud(cl, x, y); return done('bank'); }
    }
    if (y > 740) {
      // the ground: a flower; tapping the same spot again makes it grow on (flower -> bush -> tree)
      let near = null;
      for (const f of T.flowers) if (U.dist(f.x, f.y, x, y) < 26 && (!near || f.s > near.s)) near = f;
      if (near && near.s < T.scaleAt(near.y) * 2.6) { near.s *= 1.35; near.grow = 0.5; G.outcome('ground:bigger'); }
      else if (near) { T.plants.push({ x: near.x, y: near.y, s: T.scaleAt(near.y) * 1.3, type: U.pick(['blossom', 'tree', 'glowflower']), grow: 0, growT: 3, kind: near.kind }); G.outcome('ground:tree'); }
      else T.addFlower(x, y, null, T.scaleAt(y) * 1.6);
      if (y > 790) Wd.townRipple(x, y);
      for (let i = 0; i < 6; i++) G.fx.spark(x, y - 6, [1, 0.95, 0.8]);
      G.fx.ring(x, y, 20, [1, 1, 0.85]);
      A.play('grow', { v: 0.5 });
      return done('ground');
    }
    // empty sky: call the ride bubble over to here (and at dusk, a star lights up where you touched)
    Wd.steerTo(x, y);
    if (G.phase > 0.55 && y < 520) { G.sky.addStar(x, y, x, y, true); A.play('twinkle'); G.outcome('sky:star'); }
    return done('sky');
  }
  G.tap = tap;

  /* ================= hints (pictures only) ================= */
  G.hint = { a: 0, t: 0, kind: 'drag', x0: 0, y0: 0, x1: 0, y1: 0 };
  // after a quiet moment the hand points at something not yet touched, so the child discovers each kind of answer
  function hintTarget() {
    const B = G.bub, C = G.chars, T = G.town;
    const tried = (w) => G.stats.outcomes['tap:' + w];
    const list = [];
    const res = C.residents.find((r) => r.state === 'out' && r.out > 0.9);
    if (res && !tried('resident')) list.push(() => ({ x: res.x, y: res.y - res.h * 0.6 }));
    if (!tried('rider') && B.state === 'ok') list.push(() => { const rp = C.riderPos(); return { x: B.x, y: rp.feetY - rp.h * 0.55 }; });
    const cl = G.sky.cushions().find((c) => !c.rainCloud && c.x > 120 && c.x < G.W - 120 && U.dist(c.x, c.y, B.x, B.y) > B.r + 60);
    if (cl && !tried('cloud')) list.push(() => ({ x: cl.x, y: cl.y + cl.top * 0.4 }));
    if (!tried('bubble') && B.state === 'ok') list.push(() => ({ x: B.x - B.r * 0.45, y: B.y - B.r * 0.45 }));
    const f = G.bubbles.frees.find((q) => !q.dead);
    if (f && !tried('free')) list.push(() => ({ x: f.x, y: f.y }));
    const h = T.fg.find((q) => !q.resident || q.resident.state !== 'out');
    if (h && !tried('house')) list.push(() => ({ x: h.x, y: h.y - h.hw * 0.5 }));
    if (G.bubbles.comps.length && !tried('comp')) list.push(() => { const c = G.bubbles.comps[G.bubbles.comps.length - 1]; return c ? { x: c.x, y: c.y } : null; });
    if (!tried('sky')) list.push(() => ({ x: B.x < G.W / 2 ? G.W * 0.78 : G.W * 0.22, y: 150 }));
    if (!list.length) {
      const pool = [() => { const r = U.pick(C.residents.filter((q) => q.state === 'out')); return r ? { x: r.x, y: r.y - r.h * 0.6 } : null; }, () => ({ x: B.x - B.r * 0.4, y: B.y - B.r * 0.4 })];
      return U.pick(pool);
    }
    return list[0];
  }
  function updateHint(dt) {
    const h = G.hint;
    h.t += dt;
    let want = null;
    const B = G.bub;
    if (G.inputCount === 0 && G.playT > 4) want = { kind: 'drag', x0: B.x - B.r * 1.3, y0: B.y + B.r * 0.2, x1: B.x - B.r * 0.2, y1: B.y + B.r * 0.1 };
    else if (G.idleT > 10 && G.inputCount > 0) {
      if (!h.get || h.a < 0.02) h.get = hintTarget();
      const p = h.get && h.get();
      if (p) want = { kind: 'tap', x0: p.x, y0: p.y };
    } else h.get = null;
    if (want) {
      if (h.kind !== want.kind || h.a < 0.02) { Object.assign(h, want); h.t = 0; }
      else { h.x0 = U.lerp(h.x0, want.x0, Math.min(1, dt * 4)); h.y0 = U.lerp(h.y0, want.y0, Math.min(1, dt * 4)); if (want.x1 != null) { h.x1 = want.x1; h.y1 = want.y1; } }
      h.a = Math.min(1, h.a + dt * 1.5);
    } else h.a = Math.max(0, h.a - dt * 3);
  }

  /* ================= loop ================= */
  let last = performance.now();
  let perfAcc = 0, perfN = 0, perfT = 0, goodT = 0;
  function update(dt) {
    G.t += dt; G.playT += dt; G.idleT += dt; G.dt = dt;
    G.addVivid(dt * 0.0005);   // most growth comes from taps now
    G.world.update(dt);
    G.sky.update(dt);
    G.bubbles.update(dt);
    G.town.update(dt);
    G.chars.updateRider(dt);
    G.chars.updateResidents(dt);
    G.chars.updateBirds(dt);
    G.chars.updateKite(dt);
    G.chars.updateExtras(dt);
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
    G.world.drawItems(); G.world.drawPayloads(); G.world.drawRemnants(); G.world.drawProg(); G.fx.draw(); R.flushSprites();
    // 2D overlay: characters
    const sx = fxc.width / G.W, sy = fxc.height / G.H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, fxc.width, fxc.height);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    const C = G.chars;
    C.drawProps(ctx);
    C.drawExtras(ctx);
    C.drawKite(ctx);
    C.drawResidents(ctx);
    C.drawCat(ctx);
    for (const cl of G.sky.clouds) if (cl.face) C.drawCloudFace(ctx, cl);
    C.drawBirds(ctx);
    C.drawCreatures(ctx);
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
