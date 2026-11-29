// tools.js — everything the child touches: finger, spoon, mold, small puddings, cherry bowl, cream bag, caramel jug, background props
(function () {
  'use strict';
  const G = window.G, M = G.M, TAU = M.TAU;
  const T = (G.Tools = {});
  G.stats = { taps: 0, strokes: 0, scoops: 0, puddings: 0, cherries: 0, creams: 0, pours: 0, pokes: 0, carries: 0, wishes: 0, feeds: 0, spoonsStuck: 0, smears: 0, curtain: 0, kettle: 0, sprinkles: 0, notes: 0 };
  T.unlocked = { spoon: true, mold: true, cherry: false, cream: false, pitcher: false };
  T.props = {};
  T.small = []; // small puddings
  T.shelf = []; // overflow small puddings in the back
  T.garland = []; // flags from pudding parties
  T.mold = { shape: 0, fill: 0, car: 0, stain: 0, cream: 0, cherry: 0, chars: [], setT: 0, jig: 0, jv: 0, wob: 0, flash: 0 };
  T.SHAPES = ['classic', 'heart', 'star', 'flower', 'bear'];
  T.hint = null;
  T.curtainOpen = 1;
  let U = 1, W = 0, H = 0;
  const pr = [0, 0, 0, 0];

  T.layout = function (w, h) {
    W = w; H = h; U = G.view.unit;
    const P = T.props;
    const place = (k, x, y, r) => {
      const old = P[k] || {};
      P[k] = Object.assign(old, { x, y, r, k });
      if (old.appear === undefined) old.appear = T.unlocked[k] ? 1 : 0;
    };
    place('cherry', 78 * U, h - 62 * U, 46 * U);
    place('cream', 178 * U, h - 54 * U, 42 * U);
    place('spoon', w - 70 * U, h - 76 * U, 48 * U);
    place('pitcher', w - 172 * U, h - 58 * U, 44 * U);
    place('mold', w - 300 * U, h - 36 * U, 58 * U);
    // small pudding slots along the bottom edge
    T.slots = [];
    const x0 = 272 * U, x1 = w - 390 * U;
    const n = Math.max(5, Math.floor((x1 - x0) / (76 * U)) + 1);
    for (let i = 0; i < n; i++) T.slots.push({ x: M.lerp(x0, x1, n === 1 ? 0.5 : i / (n - 1)), y: h - 18 * U });
    // back slots: right counter top and window sill (stage coords -> screen)
    T.backSlots = [];
    const K = G.Kitchen;
    [[1640, 642], [1700, 642], [1760, 642], [1830, 640], [1880, 640], [1940, 640], [700, 106], [560, 318]].forEach((p) => {
      const s = K.toScreen(w, h, p[0], p[1]);
      T.backSlots.push({ x: s[0], y: s[1] });
    });
    T.small.forEach((sp, i) => { const s = T.slots[Math.min(i, T.slots.length - 1)]; sp.tx = s.x; sp.ty = s.y; });
    T.shelf.forEach((sp, i) => { const s = T.backSlots[Math.min(i, T.backSlots.length - 1)]; sp.tx = s.x; sp.ty = s.y; });
  };
  T.init = function (w, h) {
    T.layout(w, h);
    for (const k in T.props) T.props[k].appear = T.unlocked[k] ? 1 : 0;
  };
  T.unlock = function (k) {
    if (T.unlocked[k]) return;
    T.unlocked[k] = true;
    const p = T.props[k];
    p.appear = 0.001;
    p.arriveT = 0;
    if (G.Audio) G.Audio.chime(4);
    if (G.FX) { G.FX.sparkle(p.x, p.y - 30 * U, 12); }
    // a resident points at the new thing
    for (const c of G.Chars.list) if (Math.random() < 0.7 && !c.sleeping) { G.Chars.feel(c, 'curious', 1.6, true); c.look = [p.x, p.y]; setTimeout(() => (c.look = null), 3000); }
    T.flashHint(k);
  };

  // ---------- hit tests ----------
  function hitProp(x, y) {
    for (const k of ['spoon', 'pitcher', 'cherry', 'cream', 'mold']) {
      const p = T.props[k];
      if (!T.unlocked[k] || p.appear < 0.6) continue;
      if (Math.hypot(x - p.x, y - (p.y - p.r * 0.35)) < p.r) return k;
    }
    return null;
  }
  function hitSmall(x, y) {
    for (const sp of T.small) if (Math.hypot(x - sp.x, y - (sp.y - 26 * U * sp.size)) < 38 * U * sp.size) return sp;
    for (const sp of T.shelf) if (Math.hypot(x - sp.x, y - (sp.y - 10 * U)) < 18 * U) return sp;
    return null;
  }
  function hitMold(x, y) {
    const p = T.props.mold;
    return Math.hypot(x - p.x, y - (p.y - 20 * U)) < 60 * U;
  }
  function hitStuckSpoon(x, y) {
    for (const s of G.Items.spoons) if (s.sx !== undefined && Math.hypot(x - s.sx, y - s.sy) < 22 * U) return s;
    return null;
  }
  function hitCherry(x, y) {
    const w = [0, 0, 0];
    for (const c of G.Items.cherries) {
      if (c.mode !== 'pud' && c.mode !== 'cream' && c.mode !== 'plate') continue;
      if (c.mode === 'pud' && G.surfScreen(c.u, c.v, 0, [0, 0, 0, 0])[3] < 0.1) continue;
      G.Items.cherryWorld(c, w);
      const p = G.project(w[0], w[1], w[2], pr);
      if (Math.hypot(x - p[0], y - p[1]) < 16 * U) return c;
    }
    return null;
  }
  function inBox(b, x, y) { return b && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1; }

  // what is under a point (for drops)
  function targetAt(x, y, exclude) {
    if (hitMold(x, y)) return { k: 'mold' };
    const sp = hitSmall(x, y);
    if (sp) return { k: 'small', sp };
    const c = G.Chars.hit(x, y, 30);
    if (c && c !== exclude) return { k: 'char', c };
    const pk = G.pickPudding(x, y, 6);
    if (pk) return { k: 'pud', u: pk.u, v: pk.v };
    const pp = G.platePoint(x, y);
    if (pp) return { k: 'plate', x: pp[0], z: pp[2] };
    return { k: 'none' };
  }
  T.targetAt = targetAt;

  // ---------- input ----------
  T.down = function (p) {
    const x = p.x, y = p.y;
    G.Director && G.Director.touched();
    T.hint = null;
    if (G.Director && G.Director.hitHat(x, y)) { p.drag = { k: 'none' }; return; }
    const prop = hitProp(x, y);
    if (prop && prop !== 'mold') {
      p.drag = { k: prop, x, y, t: 0, acc: 0, load: 0, car: 0, stain: 0, cream: 0, cherry: 0, chars: [], fed: new Set() };
      if (prop === 'spoon') { if (G.Audio) G.Audio.pon(1.4); }
      if (prop === 'cherry') { p.drag.cherryObj = null; if (G.Audio) G.Audio.pon(1.6); }
      if (prop === 'cream') { if (G.Audio) G.Audio.cream(); }
      T.props[prop].lift = 1;
      return;
    }
    if (prop === 'mold' || hitMold(x, y)) { p.drag = { k: 'moldTap', x, y }; return; }
    const sp = hitSmall(x, y);
    if (sp) { p.drag = { k: 'smallTap', sp, x, y }; return; }
    const ss = hitStuckSpoon(x, y);
    if (ss) {
      p.drag = { k: 'spoon', x, y, t: 0, acc: 0, load: 0, car: 0, stain: 0, cream: 0, cherry: 0, chars: [], fed: new Set(), fromStuck: ss };
      G.Items.spoons.splice(G.Items.spoons.indexOf(ss), 1);
      G.pud.poke(ss.u, ss.v, 0.4, 0);
      if (G.Audio) G.Audio.squish(1);
      return;
    }
    const ch = hitCherry(x, y);
    if (ch) {
      G.Items.cherries.splice(G.Items.cherries.indexOf(ch), 1);
      p.drag = { k: 'cherry', x, y, t: 0, cherryObj: ch, moved: true };
      if (G.Audio) G.Audio.pon(1.5);
      return;
    }
    const c = G.Chars.hit(x, y);
    if (c) { p.drag = { k: 'charPend', c, x, y }; return; }
    const pk = G.pickPudding(x, y, 4);
    if (pk) { p.drag = { k: 'finger', u: pk.u, v: pk.v, x, y, acc: 0, onPud: true }; return; }
    const pp = G.platePoint(x, y);
    if (pp) { p.drag = { k: 'plateFinger', px: pp[0], pz: pp[2], x, y }; return; }
    p.drag = { k: 'bg', x, y };
  };

  T.move = function (p) {
    const d = p.drag;
    if (!d) return;
    if (G.Director) G.Director.touched();
    T.hint = null;
    const x = p.x, y = p.y;
    if (d.k === 'cherry' || d.k === 'cream' || d.k === 'pitcher') { d.x = x; d.y = y; if (d.k === 'cherry') d.moved = d.moved || p.moved > 10 * U; }
    if (d.k === 'charPend' && p.moved > 10 * U) {
      G.Chars.onPickup(d.c);
      d.k = 'char';
      G.stats.carries++;
    }
    if (d.k === 'char') { d.c.loc.x = x; d.c.loc.y = y + 30 * U; return; }
    if (d.k === 'finger') {
      const pk = G.pickPudding(x, y, 4);
      if (pk && p.moved > 8 * U) {
        const du = M.adiff(pk.u, d.u), dv = pk.v - d.v;
        const sp = Math.hypot(x - p.lx, y - p.ly) / U;
        G.pud.press(pk.u, pk.v, Math.min(1.5, 0.3 + sp * 0.06));
        G.pud.smear(pk.u, pk.v, du, dv);
        d.u = pk.u; d.v = pk.v;
        d.acc += sp;
        if (d.acc > 30) { d.acc = 0; if (G.Audio) G.Audio.squish(0.8); G.stats.strokes++; }
        const c = G.Chars.hit(x, y, 34);
        if (c) G.Chars.onStroke(c);
        if (Math.random() < 0.08) G.FX.bubble(pk.u, pk.v, 0.5);
      }
      return;
    }
    if (d.k === 'plateFinger') {
      const pp = G.platePoint(x, y);
      if (pp) {
        G.pool.smear(pp[0], pp[2], pp[0] - d.px, pp[2] - d.pz);
        d.px = pp[0]; d.pz = pp[2];
        G.stats.smears++;
        if (Math.random() < 0.05 && G.Audio) G.Audio.squish(0.5);
        const c = G.Chars.hit(x, y, 34);
        if (c) G.Chars.onStroke(c);
      }
      return;
    }
    if (d.k === 'spoon') { spoonMove(d, x, y); return; }
    if (d.k === 'cream') { creamMove(d, x, y); return; }
  };

  T.up = function (p) {
    const d = p.drag;
    if (!d) return;
    const x = p.x, y = p.y;
    const tap = p.moved < 12 * U && performance.now() - p.t0 < 600;
    for (const k in T.props) T.props[k].lift = 0;
    switch (d.k) {
      case 'finger':
        if (tap) tapPudding(d.u, d.v, x, y);
        break;
      case 'plateFinger':
        if (tap) tapPlate(d.px, d.pz, x, y);
        break;
      case 'charPend':
        G.Chars.onPoke(d.c);
        G.stats.pokes++;
        break;
      case 'char':
        dropChar(d.c, x, y + 30 * U);
        break;
      case 'smallTap':
        tapSmall(d.sp);
        break;
      case 'moldTap':
        tapMold();
        break;
      case 'spoon':
        spoonUp(d, x, y, tap);
        break;
      case 'cherry':
        cherryUp(d, x, y, tap && !d.moved);
        break;
      case 'cream':
        if (tap) { creamTap(); } else creamMove(d, x, y, true);
        break;
      case 'pitcher':
        if (G.Audio) G.Audio.setPour(0);
        if (tap) pitcherTap();
        break;
      case 'bg':
        if (tap) tapBackground(x, y);
        break;
    }
    p.drag = null;
  };

  // ---------- finger ----------
  let tapCombo = 0, lastTapT = -10;
  function tapPudding(u, v, x, y) {
    const now = G.simTime();
    tapCombo = now - lastTapT < 0.7 ? tapCombo + 1 : 0;
    lastTapT = now;
    const s = 0.7 + Math.min(1.2, tapCombo * 0.22);
    const side = (x - W / 2) / (W * 0.3);
    G.pud.poke(u, v, s, -M.clamp(side, -1, 1));
    G.Chars.onJiggle(u, v, s);
    if (G.Audio) G.Audio.boing(1.2 - v * 0.5 + tapCombo * 0.05);
    G.FX.ripple(x, y, 28 * U, 'rgba(255,240,220,');
    G.stats.taps++;
    // shaking loosens caramel: fresh drips start right where it was touched (a lasting mark)
    const pud = G.pud;
    pud.spawnAgent(M.wrap01(u + (Math.random() - 0.5) * 0.02), Math.min(0.92, v + 0.015), 0.06 + 0.03 * s, 0.06 + Math.random() * 0.03);
    let n = 0;
    for (let k = 0; k < 8 && n < 1 + tapCombo * 0.5; k++) {
      const uu = M.wrap01(u + (Math.random() - 0.5) * 0.12), vv = Math.min(0.9, v + Math.random() * 0.25);
      if (pud.liqAt(pud.C, uu, vv) > 0.14) { pud.spawnAgent(uu, vv, 0.05 + 0.03 * s, 0.05 + Math.random() * 0.03); n++; }
    }
    // a soft fingertip dimple stays in the jelly
    pud.press(u, v, 2.5);
    // shaken hard: little soft pieces break off and tumble down to the plate
    if (tapCombo >= 2) {
      const sp = pud.surf(u, v, new Array(6));
      for (let k = 0; k < 1 + (tapCombo > 3 ? 1 : 0); k++)
        G.FX.crumb(sp[0] + sp[3] * 0.08, sp[1] + sp[4] * 0.08, sp[2] + sp[5] * 0.08, sp[3] * 0.9 + (Math.random() - 0.5) * 0.6, 0.8, sp[5] * 0.9, 0.05 + Math.random() * 0.03, pud.liqAt(pud.S, u, v));
      pud.scoop(u, v, 0.08);
    }
    if (Math.random() < 0.5) G.FX.bubble(M.wrap01(u + (Math.random() - 0.5) * 0.05), v + 0.03, 0.8);
    // cherries hop
    for (const c of G.Items.cherries) if (c.mode === 'pud' || c.mode === 'cream') c.wv -= s * 4 * Math.random();
    for (const dd of G.Items.creams) dd.wv += s * 3 * (Math.random() - 0.5);
  }
  function tapPlate(px, pz, x, y) {
    G.FX.ripple(x, y, 40 * U, 'rgba(255,230,200,');
    const t = G.pool.thickAt(px, pz);
    if (t > 0.2) {
      // splash: a ring of little droplets that stay
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * TAU, r = 0.12 + Math.random() * 0.18;
        G.pool.addDisk(px + Math.cos(a) * r, pz + Math.sin(a) * r, 0.03 + Math.random() * 0.03, 0.6, 0);
      }
      if (G.Audio) G.Audio.splash();
    } else if (G.Audio) G.Audio.pon(0.8);
    G.pud.vx += (px > 0 ? -1 : 1) * 0.15;
    G.pud.vy -= 0.1;
    G.Chars.onJiggle(M.wrap01(Math.atan2(px, pz) / TAU), 0.05, 0.35);
    G.stats.taps++;
  }
  function tapBackground(x, y) {
    const K = G.Kitchen.hot;
    if (inBox(K.curtain, x, y) || inBox(K.window, x, y)) {
      T.curtainOpen = T.curtainOpen > 0.5 ? 0 : 1;
      G.stats.curtain++;
      if (G.Audio) G.Audio.whoosh();
      G.FX.sparkle(x, y, 5);
      return;
    }
    if (inBox(K.kettle, x, y)) {
      G.Director && G.Director.kettle();
      G.stats.kettle++;
      return;
    }
    if (inBox(K.shelf, x, y)) {
      // a jar wobbles and sprinkles rain onto the pudding
      G.stats.sprinkles++;
      if (G.Audio) G.Audio.pon(2);
      T.sprinkleRain = 1.2;
      G.FX.sparkle(x, y, 6, '#ffd6ea');
      return;
    }
    G.FX.sparkle(x, y, 3, '#ffffff');
  }

  // ---------- small puddings ----------
  function tapSmall(sp) {
    sp.jv -= 7;
    sp.taps = (sp.taps || 0) + 1;
    // every tap leaves a little shiny star sticker (up to five)
    if (!sp.stars) sp.stars = [];
    if (sp.stars.length < 5) sp.stars.push({ a: Math.random() * TAU, x: (Math.random() - 0.5) * 1.2, y: Math.random() * 0.6, c: M.pick(['#ffd84a', '#ff9fb8', '#9fd8ff', '#b6f0a8', '#d6b4ff']) });
    const idx = T.small.indexOf(sp);
    if (G.Audio) G.Audio.note(idx >= 0 ? idx : 3 + T.shelf.indexOf(sp));
    G.FX.icon(sp.x, sp.y - 50 * U * sp.size, 'note', 0.9);
    G.stats.notes++;
    // residents nearby dance to it; a house opens its door
    if (sp.house) {
      const c = sp.house;
      if (c.loc.m === 'house') {
        c.loc = { m: 'screen', x: sp.x, y: sp.y };
        G.Chars.feel(c, 'happy', 1.5);
        c.plan = [];
        c.act = null;
        G.Chars.dropTo(c, { m: 'plate', a: (sp.x / W - 0.5) * 2.2, r: 2.7 }, 'gentle');
      }
    }
    T.musicT = 3;
    if (!G.Director.dancing && T.recentNotes() >= 4) G.Director.startDance();
  }
  T.noteLog = [];
  T.recentNotes = function () {
    const now = G.simTime();
    T.noteLog.push(now);
    T.noteLog = T.noteLog.filter((t) => now - t < 4);
    return T.noteLog.length;
  };

  // ---------- mold ----------
  function tapMold() {
    const m = T.mold;
    if (m.fill < 0.02 && !m.car && !m.cherry && !m.cream) {
      m.shape = (m.shape + 1) % T.SHAPES.length;
      G.stats.moldTaps = (G.stats.moldTaps || 0) + 1;
      if (G.Audio) G.Audio.pon(0.9 + m.shape * 0.1);
      G.FX.sparkle(T.props.mold.x, T.props.mold.y - 30 * U, 5);
    } else {
      m.jv -= 5;
      if (G.Audio) G.Audio.boing(0.5);
    }
  }
  function moldAdd(load) {
    const m = T.mold;
    const amt = Math.min(1 - m.fill, load.load * 0.55);
    const w = amt / Math.max(0.001, m.fill + amt);
    m.stain = M.lerp(m.stain, load.stain || 0, w);
    m.car = Math.min(1.5, m.car + (load.car || 0) * amt);
    m.cream += load.cream || 0;
    m.cherry += load.cherry || 0;
    m.fill = Math.min(1, m.fill + amt);
    m.jv -= 4;
    if (load.chars && load.chars.length) for (const c of load.chars) { m.chars.push(c); c.loc = { m: 'mold', x: T.props.mold.x, y: T.props.mold.y }; }
    if (G.Audio) G.Audio.plop(1);
    if (m.fill >= 0.999 && m.setT <= 0) { m.setT = 2.2; }
  }
  function popMold() {
    const m = T.mold;
    const sp = {
      shape: T.SHAPES[m.shape], stain: m.stain, glaze: Math.min(1, m.car * 1.2 + 0.25), cream: m.cream > 0, cherry: m.cherry > 0, cherries: m.cherry,
      size: 0.92 + Math.random() * 0.16, jig: 0, jv: -9, x: T.props.mold.x, y: T.props.mold.y, house: null, born: G.simTime(), hue: Math.random(),
    };
    if (m.chars.length) {
      const c = m.chars.shift();
      sp.house = c;
      c.loc = { m: 'house', x: sp.x, y: sp.y };
      c.house = sp;
      G.Chars.feel(c, 'proud', 2, true);
      // others stay in? they hop out
      for (const o of m.chars) G.Chars.dropTo(o, { m: 'plate', a: 0.8, r: 2.7 });
    }
    T.small.unshift(sp);
    // overflow -> back slots -> party
    if (T.small.length > T.slots.length) {
      const old = T.small.pop();
      old.back = true;
      T.shelf.push(old);
      if (T.shelf.length > T.backSlots.length) {
        const eaten = T.shelf.shift();
        if (G.Director) G.Director.party(eaten);
      }
    }
    T.small.forEach((s, i) => { const sl = T.slots[i]; s.tx = sl.x; s.ty = sl.y; });
    T.shelf.forEach((s, i) => { const sl = T.backSlots[i]; s.tx = sl.x; s.ty = sl.y; });
    Object.assign(m, { fill: 0, car: 0, stain: 0, cream: 0, cherry: 0, chars: [], setT: 0, flash: 1 });
    G.stats.puddings++;
    if (G.Audio) { G.Audio.plop(1.5); setTimeout(() => G.Audio.chime(5), 150); }
    G.FX.confetti(T.props.mold.x, T.props.mold.y - 40 * U, 30);
    for (const c of G.Chars.list) if (!c.sleeping && c.loc.m !== 'held' && c.loc.m !== 'house' && Math.random() < 0.8) { G.Chars.feel(c, Math.random() < 0.5 ? 'happy' : 'laugh', 1.6, Math.random() < 0.5); c.gest = Math.random() < 0.5 ? 'clap' : 'cheer'; c.gestT = 1.6; }
    if (G.Director) G.Director.onPudding(sp);
  }

  // ---------- spoon ----------
  function spoonTip(x, y) { return [x - 4 * U, y - 26 * U]; }
  function spoonMove(d, x, y) {
    const [bx, by] = spoonTip(x, y);
    d.x = x; d.y = y;
    if (d.load >= 1) return;
    const pk = G.pickPudding(bx, by, 3);
    if (!pk) return;
    const mv = Math.hypot(x - (d.px || x), y - (d.py || y));
    d.px = x; d.py = y;
    if (mv < 0.5) return;
    const want = Math.min(0.5, mv / U * 0.03);
    const r = G.pud.scoop(pk.u, pk.v, want);
    const gotN = Math.min(1 - d.load, r.amt * 0.25);
    if (gotN > 0.0005) {
      const w = gotN / Math.max(0.001, d.load + gotN);
      d.stain = M.lerp(d.stain, r.stain, w);
      d.car = M.lerp(d.car, Math.min(1, r.car), w);
      d.cream += r.cream > 0.3 ? 0.05 : 0;
      d.load += gotN;
      if (!d.scooped) { d.scooped = true; G.stats.scoops++; }
      if (G.Audio && Math.random() < 0.35) G.Audio.scoop();
      // crumbs fall off
      if (Math.random() < 0.25) {
        const s = G.pud.surf(pk.u, pk.v, new Array(6));
        G.FX.crumb(s[0] + s[3] * 0.1, s[1] + s[4] * 0.1, s[2] + s[5] * 0.1, s[3] * 0.8 + (Math.random() - 0.5) * 0.5, 0.6, s[5] * 0.8, 0.04 + Math.random() * 0.04, r.stain);
      }
      // grab things in the way
      const w3 = [0, 0, 0];
      for (let n = G.Items.cherries.length - 1; n >= 0; n--) {
        const c = G.Items.cherries[n];
        if (c.mode !== 'pud') continue;
        if (Math.abs(M.adiff(c.u, pk.u)) < 0.02 && Math.abs(c.v - pk.v) < 0.05) { G.Items.cherries.splice(n, 1); d.cherry++; if (G.Audio) G.Audio.pon(1.3); }
      }
      for (let n = G.Items.creams.length - 1; n >= 0; n--) {
        const c = G.Items.creams[n];
        if (Math.abs(M.adiff(c.u, pk.u)) < 0.025 && Math.abs(c.v - pk.v) < 0.06) {
          G.Items.creams.splice(n, 1); d.cream += 1;
          for (const ch of G.Items.cherries) if (ch.cream === c) { ch.mode = 'gone'; d.cherry++; }
        }
      }
      G.Items.cherries = G.Items.cherries.filter((c) => c.mode !== 'gone');
      const near = G.Chars.onScoopNear(pk.u, pk.v);
      if (near && d.chars.length < 2 && near.loc.m === 'pud') {
        d.chars.push(near);
        near.loc = { m: 'spoon', x: bx, y: by };
        near.plan = []; near.act = null;
        G.Chars.feelSeq(near, [['surprised', 0.6], ['wee', 2.5]]);
      }
      if (d.load >= 1 && G.Audio) G.Audio.pon(1.1);
    }
  }
  function spoonUp(d, x, y, tap) {
    const [bx, by] = spoonTip(x, y);
    const tg = targetAt(bx, by);
    const load = { load: d.load, car: d.car, stain: d.stain, cream: d.cream, cherry: d.cherry, chars: d.chars };
    const hop = (c) => G.Chars.dropTo(c, { m: 'plate', a: (bx / W - 0.5) * 2.4, r: 2.65 }, 'gentle');
    if (tg.k === 'mold' && d.load > 0.03) {
      moldAdd(load);
      G.FX.sparkle(T.props.mold.x, T.props.mold.y - 30 * U, 4);
    } else if (tg.k === 'char' && d.load > 0.03) {
      G.Chars.onFed(tg.c, load);
      G.stats.feeds++;
      d.chars.forEach(hop);
    } else if (tg.k === 'small' && d.load > 0.03) {
      tg.sp.size = Math.min(1.35, tg.sp.size + 0.08 * d.load);
      tg.sp.jv -= 6;
      if (d.cherry) tg.sp.cherry = true;
      if (d.cream) tg.sp.cream = true;
      if (G.Audio) G.Audio.plop(0.8);
      d.chars.forEach(hop);
    } else if (tg.k === 'pud') {
      // the spoon gets stuck in the mountain (like little flags); the scoop is pressed back in
      if (d.load > 0.03) G.pud.fill(tg.u, tg.v, 0.05 * d.load);
      G.Items.addSpoon(tg.u, tg.v, (Math.random() - 0.5) * 1.2, 0.2 + d.car);
      G.pud.poke(tg.u, tg.v, 0.35, 0);
      G.stats.spoonsStuck++;
      if (G.Audio) G.Audio.squish(1);
      d.chars.forEach((c) => { c.loc = { m: 'pud', u: tg.u, v: Math.min(0.9, tg.v + 0.04) }; G.Chars.feel(c, 'happy', 1.2); });
    } else if (d.load > 0.03) {
      // drop the scoop on the plate as a soft chunk
      const pp = tg.k === 'plate' ? [tg.x, 0, tg.z] : G.platePoint(bx, Math.min(by, H * 0.84)) || [M.clamp((bx / W - 0.5) * 6, -2.6, 2.6), 0, 2.4];
      G.Items.addChunk(pp[0], 0.5, pp[2], 0.07 + 0.06 * d.load, d.stain);
      d.chars.forEach(hop);
    } else {
      d.chars.forEach(hop);
    }
  }

  // ---------- cherries ----------
  function cherryUp(d, x, y, tap) {
    if (tap && !d.cherryObj) { cherryToss(); return; }
    const tg = targetAt(x, y);
    const I = G.Items;
    const reuse = d.cherryObj;
    G.stats.cherries++;
    if (G.Audio) G.Audio.pon(1.2);
    if (tg.k === 'char') {
      G.Chars.onCherry(tg.c);
      return;
    }
    if (tg.k === 'mold') { T.mold.cherry++; T.mold.jv -= 3; return; }
    if (tg.k === 'small') { tg.sp.cherry = true; tg.sp.cherries = (tg.sp.cherries || 0) + 1; tg.sp.jv -= 5; return; }
    if (tg.k === 'pud') {
      // on cream? sit on the top of the dollop
      const st = I.stackAt(tg.u, tg.v);
      const c = I.addCherry('pud', { u: tg.u, v: tg.v, wv: -5 });
      if (st.near) { c.mode = 'cream'; c.cream = st.near; c.ox = (Math.random() - 0.5) * 0.06; c.oz = 0.05; }
      G.pud.poke(tg.u, tg.v, 0.2, 0);
      return;
    }
    if (tg.k === 'plate') { I.addCherry('plate', { x: tg.x, y: 0.07, z: tg.z, wv: -5 }); return; }
    // otherwise back to the bowl
  }
  function cherryToss() {
    // tap on the bowl: a cherry hops onto the top of the pudding
    const I = G.Items;
    const u = M.wrap01((Math.random() - 0.5) * 0.3), v = 0.72 + Math.random() * 0.2;
    const s = G.pud.surf(u, v, new Array(6));
    const c = I.addCherry('fall', { x: s[0] + s[3] * 0.1, y: s[1] + 1.2, z: s[2] + s[5] * 0.1, vy: 0.5 });
    G.stats.cherries++;
    if (G.Audio) G.Audio.pon(1.4);
  }

  // ---------- cream ----------
  function nozzle(x, y) { return [x - 10 * U, y - 30 * U]; }
  function creamMove(d, x, y, final) {
    const [nx, ny] = nozzle(x, y);
    d.acc += Math.hypot(x - (d.lx || x), y - (d.ly || y));
    d.lx = x; d.ly = y;
    if (d.acc < 36 * U && !final) return;
    if (final && d.acc < 10 * U) return;
    d.acc = 0;
    const tg = targetAt(nx, ny);
    if (tg.k === 'char') {
      if (!d.fed.has(tg.c.id)) { d.fed.add(tg.c.id); G.Chars.onCream(tg.c); if (G.Audio) G.Audio.cream(); }
      return;
    }
    if (tg.k === 'small') { tg.sp.cream = true; tg.sp.jv -= 3; if (G.Audio) G.Audio.cream(); return; }
    if (tg.k === 'mold') { T.mold.cream++; if (G.Audio) G.Audio.cream(); return; }
    if (tg.k === 'pud') {
      const st = G.Items.stackAt(tg.u, tg.v);
      const size = 0.13 + Math.random() * 0.05 + (tg.v > 0.8 ? 0.08 : 0);
      if (st.stack > 0.9) return;
      G.Items.addCream(tg.u, tg.v, size, st.stack);
      G.stats.creams++;
      if (G.Audio) G.Audio.cream();
      G.pud.press(tg.u, tg.v, 0.4);
      return;
    }
    if (tg.k === 'plate') { G.pool.addDisk(tg.x, tg.z, 0.12, 0.25, 1); if (G.Audio) G.Audio.cream(); }
  }
  function creamTap() {
    // a dollop puffs onto the summit
    const u = M.wrap01((Math.random() - 0.5) * 0.25), v = 0.86 + Math.random() * 0.1;
    const st = G.Items.stackAt(u, v);
    if (st.stack < 0.8) G.Items.addCream(u, v, 0.2 + Math.random() * 0.06, st.stack);
    G.stats.creams++;
    if (G.Audio) G.Audio.cream();
  }

  // ---------- caramel jug ----------
  T.pour = null;
  function pitcherTap() {
    // a glug onto the top
    const u = M.wrap01((Math.random() - 0.5) * 0.3);
    G.pud.addCaramel(u, 0.85, 0.12);
    G.pud.spawnAgent(u, 0.84, 0.18, 0.08);
    if (G.Audio) G.Audio.glug();
    G.stats.pours++;
  }
  // the jug floats above the finger; caramel lands where the finger points
  function jugSpout(x, y) { return [x + 2 * U, y - 100 * U]; }
  function pitcherPour(d, dt) {
    const [sx, sy] = jugSpout(d.x, d.y);
    const lx = d.x, ly = d.y - 6 * U;
    let hit = null;
    const c = G.Chars.hit(lx, ly, 34);
    if (c) hit = { k: 'char', c };
    else {
      const tg = targetAt(lx, ly);
      if (tg.k !== 'none') hit = tg;
    }
    if (!hit) { T.pour = { x0: sx, y0: sy, x1: lx, y1: ly, miss: true }; if (G.Audio) G.Audio.setPour(0.3); return; }
    T.pour = { x0: sx, y0: sy, x1: lx, y1: ly, t: (T.pour ? T.pour.t : 0) + dt };
    if (G.Audio) G.Audio.setPour(1);
    const amt = dt * 0.35;
    d.poured = (d.poured || 0) + amt;
    if (d.poured > 0.3) { d.poured = 0; G.stats.pours++; }
    if (hit.k === 'pud') {
      G.pud.addCaramel(hit.u, hit.v, amt, false);
      d.agentAcc = (d.agentAcc || 0) + amt;
      if (d.agentAcc > 0.05) { d.agentAcc = 0; G.pud.spawnAgent(hit.u, hit.v, 0.08, 0.07 + Math.random() * 0.03); }
      if (Math.random() < dt * 2) G.FX.bubble(hit.u, hit.v, 0.7);
    } else if (hit.k === 'plate') {
      G.pool.addDisk(hit.x, hit.z, 0.12, 0.9, 0);
      G.pool.addAt(M.wrap01(Math.atan2(hit.x, hit.z) / TAU), Math.hypot(hit.x, hit.z), amt * 0.4);
    } else if (hit.k === 'char') {
      hit.c.pourAcc = (hit.c.pourAcc || 0) + dt;
      if (hit.c.pourAcc > 0.35) { hit.c.pourAcc = -1.5; G.Chars.onCaramel(hit.c); }
    } else if (hit.k === 'mold') {
      T.mold.car = Math.min(1.5, T.mold.car + amt);
    } else if (hit.k === 'small') {
      hit.sp.glaze = Math.min(1.6, hit.sp.glaze + amt * 0.8);
    }
  }

  // ---------- characters dropped ----------
  function dropChar(c, x, y) {
    const tg = targetAt(x, y - 20 * U, c);
    c.gest = 'idle'; c.gestT = 0;
    if (tg.k === 'mold') {
      T.mold.chars.push(c);
      c.loc = { m: 'mold', x: T.props.mold.x, y: T.props.mold.y };
      G.Chars.feel(c, 'laugh', 1.2);
      T.mold.jv -= 4;
      return;
    }
    if (tg.k === 'small') {
      const sp = tg.sp;
      if (!sp.house && !sp.back) {
        sp.house = c; c.house = sp;
        c.loc = { m: 'house', x: sp.x, y: sp.y };
        G.Chars.feel(c, 'love', 1.6);
        sp.jv -= 6;
        if (G.Audio) G.Audio.chime(3);
        return;
      }
    }
    if (tg.k === 'pud') {
      const st = G.Items.stackAt(tg.u, tg.v);
      G.Chars.dropTo(c, { m: 'pud', u: tg.u, v: tg.v }, st.near ? 'cream' : 'gentle');
      G.pud.poke(tg.u, tg.v, 0.25, 0);
      return;
    }
    if (tg.k === 'plate') { G.Chars.dropTo(c, { m: 'plate', a: Math.atan2(tg.x, tg.z), r: Math.max(Math.hypot(tg.x, tg.z), G.pud.baseRadius(0) + 0.16) }, 'gentle'); return; }
    // dropped from high up somewhere else: tumbles to the plate
    const a = M.clamp((x / W - 0.5) * 2.6, -1.3, 1.3);
    c.loc = { m: 'air', x0: x, y0: y, dest: { m: 'plate', a, r: 2.6 }, t: 0, T: 0.7, h: 30, how: '' };
  }

  // ---------- update ----------
  T.update = function (dt, t) {
    U = G.view.unit;
    for (const k in T.props) {
      const p = T.props[k];
      if (T.unlocked[k] && p.appear < 1) p.appear = Math.min(1, p.appear + dt * 1.4);
      p.liftS = M.lerp(p.liftS || 0, p.lift || 0, Math.min(1, dt * 12));
    }
    // pouring
    const ps = G.pointersDrag ? G.pointersDrag() : [];
    let pouring = false;
    for (const d of ps) if (d.k === 'pitcher') { pitcherPour(d, dt); pouring = true; }
    if (!pouring) { T.pour = null; }
    for (const d of ps) if (d.k === 'spoon') for (const c of d.chars) { const [bx, by] = spoonTip(d.x || 0, d.y || 0); c.loc.x = bx; c.loc.y = by + 4 * U; c.loc.k = 0.8; }
    // mold setting
    const m = T.mold;
    m.jv += (-160 * m.jig - 7 * m.jv) * dt;
    m.jig += m.jv * dt;
    m.flash = Math.max(0, m.flash - dt * 1.5);
    if (m.setT > 0) {
      m.setT -= dt;
      m.jv += Math.sin(t * 30) * 0.4;
      if (Math.random() < dt * 6) G.FX.sparkle(T.props.mold.x + (Math.random() - 0.5) * 40 * U, T.props.mold.y - 30 * U, 1);
      if (m.setT <= 0) popMold();
    }
    for (let n = m.chars.length - 1; n >= 0; n--) {
      const c = m.chars[n];
      c.loc.x = T.props.mold.x; c.loc.y = T.props.mold.y;
      c.moldT = (c.moldT || 0) + dt;
      if (c.moldT > 30 && m.setT <= 0) {
        // got bored of waiting inside the mold: hops out giggling
        m.chars.splice(n, 1);
        c.moldT = 0;
        c.loc = { m: 'screen', x: T.props.mold.x, y: T.props.mold.y - 20 * U };
        G.Chars.dropTo(c, { m: 'plate', a: 0.9, r: 2.7 }, 'gentle');
        G.Chars.feel(c, 'laugh', 1.2);
        m.jv -= 4;
      }
    }
    // small puddings slide to their slots, wobble
    for (const sp of T.small.concat(T.shelf)) {
      if (sp.tx !== undefined) { sp.x = M.lerp(sp.x, sp.tx, Math.min(1, dt * 3)); sp.y = M.lerp(sp.y, sp.ty, Math.min(1, dt * 3)); }
      sp.jv += (-180 * sp.jig - 5 * sp.jv) * dt;
      sp.jig += sp.jv * dt;
      if (sp.house && sp.house.loc.m === 'house') {
        const c = sp.house;
        c.loc.x = sp.x; c.loc.y = sp.y;
        c.houseT = (c.houseT || 0) + dt;
        const stay = (G.Director && G.Director.dusk > 0.6) ? 60 : 22 + (c.id % 5) * 4;
        if (c.houseT > stay) {
          // comes out of the door to play
          c.houseT = 0;
          c.loc = { m: 'screen', x: sp.x, y: sp.y - 10 * U };
          G.Chars.dropTo(c, { m: 'plate', a: M.clamp((sp.x / W - 0.5) * 2.4, -1.2, 1.2), r: 2.7 }, 'gentle');
          G.Chars.feel(c, 'happy', 1.2);
          sp.jv -= 4;
        }
      }
    }
    if (T.sprinkleRain > 0) {
      T.sprinkleRain -= dt;
      if (Math.random() < dt * 14) {
        G.Items.addSprinkles(M.wrap01(-0.1 + (Math.random() - 0.5) * 0.3), 0.4 + Math.random() * 0.5, 3);
        if (G.Audio && Math.random() < 0.3) G.Audio.drip(0.3);
      }
    }
    // curtain affects light
    if (G.light) G.light.curtain = M.lerp(G.light.curtain === undefined ? 1 : G.light.curtain, T.curtainOpen, Math.min(1, dt * 2));
  };

  // ---------- drawing ----------
  function drawCup(ctx, x, y, s) {
    // mint cup with spoons
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.translate(-10 + k * 10, -40);
      ctx.rotate(-0.25 + k * 0.25);
      ctx.fillStyle = '#f7efe6'; ctx.strokeStyle = '#c8b5a2'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.rect(-2.2, -34, 4.4, 40); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -40, 8, 10, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(210,190,170,0.6)'; ctx.beginPath(); ctx.ellipse(1, -39, 5, 7, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(100,60,40,0.22)';
    ctx.beginPath(); ctx.ellipse(4, 2, 34, 8, 0, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(-30, 0, 30, 0);
    g.addColorStop(0, '#a9d3c0'); g.addColorStop(0.4, '#d8f0e4'); g.addColorStop(1, '#8fbfa9');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-28, -46); ctx.lineTo(28, -46); ctx.lineTo(24, -4); ctx.quadraticCurveTo(0, 6, -24, -4); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8f7ef'; ctx.beginPath(); ctx.ellipse(0, -46, 28, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7fae98'; ctx.beginPath(); ctx.ellipse(0, -46, 23, 5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd0dc'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-26, -24); ctx.quadraticCurveTo(0, -18, 26, -24); ctx.stroke();
    ctx.restore();
  }
  function drawBowl(ctx, x, y, s, n) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(100,60,40,0.22)';
    ctx.beginPath(); ctx.ellipse(4, 2, 46, 9, 0, 0, TAU); ctx.fill();
    // cherries heap
    const pts = [[-18, -34], [0, -38], [18, -34], [-9, -44], [9, -45], [0, -52], [-26, -30], [26, -30]];
    const cnt = Math.min(pts.length, n);
    for (let k = 0; k < cnt; k++) G.Items.drawCherry2D(ctx, pts[k][0], pts[k][1], 9, k > 4);
    const g = ctx.createLinearGradient(-40, 0, 40, 0);
    g.addColorStop(0, '#f2b6c2'); g.addColorStop(0.45, '#ffe0e7'); g.addColorStop(1, '#e19aa8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-42, -30); ctx.quadraticCurveTo(-40, 2, 0, 2); ctx.quadraticCurveTo(40, 2, 42, -30); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff0f3'; ctx.beginPath(); ctx.ellipse(0, -30, 42, 7, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(-24 + k * 12, -16, 2.5, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawBag(ctx, x, y, s, rot, squeeze) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    // cone pointing down-left (tip at 0,0)
    const g = ctx.createLinearGradient(-20, -60, 20, -40);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f4ece6'); g.addColorStop(1, '#d8c8bc');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(170,140,130,0.7)'; ctx.lineWidth = 1.2;
    const sq = squeeze || 0;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.quadraticCurveTo(-26 - sq * 4, -40, -20, -70);
    ctx.quadraticCurveTo(0, -80, 20, -70);
    ctx.quadraticCurveTo(26 + sq * 4, -40, 4, -8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffc2d1'; ctx.fillRect(-20, -72, 40, 8);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, -76, 18, 6, 0, 0, TAU); ctx.fill();
    // star tip
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(6, -10); ctx.lineTo(3, 2); ctx.lineTo(-3, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fffaf4'; ctx.beginPath(); ctx.arc(0, 4, 4 + sq * 3, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawJug(ctx, x, y, s, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(100,60,40,0.2)';
    if (!tilt) { ctx.beginPath(); ctx.ellipse(3, 2, 30, 7, 0, 0, TAU); ctx.fill(); }
    // handle
    ctx.strokeStyle = '#f0e2d0'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(22, -46); ctx.bezierCurveTo(44, -46, 44, -16, 20, -14); ctx.stroke();
    const g = ctx.createLinearGradient(-26, 0, 26, 0);
    g.addColorStop(0, '#efe0cc'); g.addColorStop(0.4, '#fffaf1'); g.addColorStop(1, '#dcc6ae');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-22, -52); ctx.lineTo(-34, -60); ctx.lineTo(-20, -60); ctx.lineTo(22, -56);
    ctx.quadraticCurveTo(30, -20, 22, -2); ctx.quadraticCurveTo(0, 6, -22, -2); ctx.quadraticCurveTo(-30, -20, -22, -52);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(170,140,120,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    // caramel inside the rim
    ctx.fillStyle = '#c66f28'; ctx.beginPath(); ctx.ellipse(0, -56, 19, 4.5, 0.05, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d98a3e'; ctx.beginPath(); ctx.moveTo(-30, -59); ctx.quadraticCurveTo(-28, -50, -24, -54); ctx.fill();
    ctx.strokeStyle = '#ffd0dc'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-24, -30); ctx.quadraticCurveTo(0, -24, 25, -30); ctx.stroke();
    ctx.restore();
  }
  function shapePath(ctx, shape, cx, cy, r, sy) {
    ctx.beginPath();
    if (shape === 'classic') {
      for (let k = 0; k <= 48; k++) {
        const a = (k / 48) * TAU;
        const rr = r * (1 + 0.06 * Math.cos(a * 12));
        ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sy);
      }
    } else if (shape === 'heart') {
      for (let k = 0; k <= 48; k++) {
        const tt = (k / 48) * TAU;
        const hx = 16 * Math.pow(Math.sin(tt), 3), hy = -(13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt));
        ctx.lineTo(cx + hx / 16 * r, cy + (hy / 16) * r * sy + r * 0.1 * sy);
      }
    } else if (shape === 'star') {
      for (let k = 0; k <= 10; k++) {
        const a = -Math.PI / 2 + (k / 10) * TAU;
        const rr = k % 2 ? r * 0.55 : r * 1.05;
        ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sy);
      }
    } else if (shape === 'flower') {
      for (let k = 0; k <= 60; k++) {
        const a = (k / 60) * TAU;
        const rr = r * (0.78 + 0.22 * Math.abs(Math.cos(a * 3)));
        ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sy);
      }
    } else if (shape === 'bear') {
      ctx.ellipse(cx, cy, r * 0.9, r * 0.9 * sy, 0, 0, TAU);
      ctx.moveTo(cx - r * 0.55 + r * 0.32, cy - r * 0.75 * sy);
      ctx.ellipse(cx - r * 0.55, cy - r * 0.75 * sy, r * 0.32, r * 0.32 * sy, 0, 0, TAU);
      ctx.moveTo(cx + r * 0.55 + r * 0.32, cy - r * 0.75 * sy);
      ctx.ellipse(cx + r * 0.55, cy - r * 0.75 * sy, r * 0.32, r * 0.32 * sy, 0, 0, TAU);
    }
    ctx.closePath();
  }
  T.shapePath = shapePath;
  function bodyCol(stain, k) {
    const a = M.mixc([0.97, 0.82, 0.52], [0.86, 0.56, 0.27], M.clamp(stain, 0, 1));
    return M.rgb([a[0] * k, a[1] * k, a[2] * k]);
  }
  // a small pudding (side-on 2.5D)
  T.drawSmall = function (ctx, sp, x, y, scale, t, dusk) {
    const s = scale * sp.size * 1.35;
    const r = 20 * s, h = 22 * s;
    const jig = sp.jig;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(100,50,30,0.25)';
    ctx.beginPath(); ctx.ellipse(2 * s, 0, r * 1.25, r * 0.32, 0, 0, TAU); ctx.fill();
    ctx.transform(1, 0, jig * 0.06, 1, 0, 0);
    ctx.scale(1 - jig * 0.03, 1 + jig * 0.04);
    const sy = 0.42;
    // extrude body
    const steps = 9;
    for (let k = steps; k >= 0; k--) {
      const yy = -k / steps * h;
      const shrink = 1 - (k / steps) * (sp.shape === 'classic' ? 0.22 : 0.06);
      shapePath(ctx, sp.shape, 0, yy, r * shrink, sy);
      ctx.fillStyle = bodyCol(sp.stain, 0.8 + 0.2 * (k / steps));
      ctx.fill();
    }
    // side highlight
    ctx.save();
    shapePath(ctx, sp.shape, 0, -h * 0.4, r * 0.95, sy * 2.2);
    ctx.clip();
    const hl = ctx.createLinearGradient(-r, 0, r, 0);
    hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(0.25, 'rgba(255,250,235,0.35)'); hl.addColorStop(0.45, 'rgba(255,255,255,0)'); hl.addColorStop(1, 'rgba(120,50,10,0.15)');
    ctx.fillStyle = hl; ctx.fillRect(-r * 1.2, -h * 1.4, r * 2.4, h * 1.6);
    ctx.restore();
    // top face
    const topR = r * (sp.shape === 'classic' ? 0.78 : 0.94);
    shapePath(ctx, sp.shape, 0, -h, topR, sy);
    ctx.fillStyle = bodyCol(sp.stain, 1.04);
    ctx.fill();
    // caramel glaze with drips
    if (sp.glaze > 0.05) {
      const gk = Math.min(1, sp.glaze);
      shapePath(ctx, sp.shape, 0, -h, topR * (0.75 + 0.2 * gk), sy);
      const cg = ctx.createRadialGradient(-topR * 0.3, -h - 4 * s, 1, 0, -h, topR);
      cg.addColorStop(0, '#f2a352'); cg.addColorStop(0.7, '#c4621c'); cg.addColorStop(1, '#a84f12');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.fillStyle = '#b85a18';
      const nd = Math.round(2 + gk * 4);
      for (let k = 0; k < nd; k++) {
        const dx = (-0.6 + (k / Math.max(1, nd - 1)) * 1.2) * topR * 0.9;
        const dl = (4 + ((k * 37) % 7) * 1.5) * s * gk * (1 + Math.min(0.6, sp.glaze - 1 > 0 ? sp.glaze - 1 : 0));
        ctx.beginPath();
        ctx.moveTo(dx - 3 * s, -h + topR * sy * 0.7);
        ctx.lineTo(dx - 2.4 * s, -h + topR * sy * 0.7 + dl);
        ctx.arc(dx, -h + topR * sy * 0.7 + dl, 2.6 * s, Math.PI, 0, true);
        ctx.lineTo(dx + 3 * s, -h + topR * sy * 0.7);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,240,215,0.75)';
      ctx.beginPath(); ctx.ellipse(-topR * 0.35, -h - topR * sy * 0.25, topR * 0.25, topR * sy * 0.18, -0.2, 0, TAU); ctx.fill();
    }
    // door & window if someone lives here
    if (sp.house) {
      const glow = dusk || 0;
      ctx.fillStyle = '#a5643a';
      ctx.beginPath(); ctx.moveTo(-5 * s, 0); ctx.lineTo(-5 * s, -10 * s); ctx.arc(0, -10 * s, 5 * s, Math.PI, 0); ctx.lineTo(5 * s, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(3 * s, -6 * s, 0.9 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = glow > 0.3 ? `rgba(255,220,120,${0.6 + glow * 0.4})` : '#bfe3ff';
      ctx.beginPath(); ctx.arc(10 * s, -14 * s, 3.4 * s, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#a5643a'; ctx.lineWidth = 1; ctx.stroke();
      if (sp.house.loc.m === 'house' && Math.sin(t * 0.7 + sp.born) > 0.2) {
        // the resident peeks out of the window
        ctx.fillStyle = sp.house.def.col;
        ctx.beginPath(); ctx.arc(10 * s, -14 * s, 2.6 * s, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4a2e2a';
        ctx.beginPath(); ctx.arc(9 * s, -14.5 * s, 0.6 * s, 0, TAU); ctx.arc(11 * s, -14.5 * s, 0.6 * s, 0, TAU); ctx.fill();
      }
    }
    if (sp.stars) for (const st of sp.stars) {
      ctx.fillStyle = st.c;
      G.FX.star(ctx, st.x * r, -h * (0.25 + st.y * 0.55), 3.6 * s, st.a + t * 0.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(st.x * r - 1 * s, -h * (0.25 + st.y * 0.55) - 1 * s, 0.8 * s, 0, TAU); ctx.fill();
    }
    if (sp.cream) G.Items.drawCream2D(ctx, 0, -h - 2 * s, 9 * s);
    if (sp.cherry) G.Items.drawCherry2D(ctx, 1 * s, -h - (sp.cream ? 16 : 6) * s, 5 * s, true);
    ctx.restore();
  };
  function drawMold(ctx, t) {
    const p = T.props.mold, m = T.mold;
    const s = U * 1.3;
    const sh = T.SHAPES[m.shape];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(100,50,30,0.25)';
    ctx.beginPath(); ctx.ellipse(3 * s, 2 * s, 44 * s, 10 * s, 0, 0, TAU); ctx.fill();
    ctx.transform(1, 0, m.jig * 0.03, 1, 0, 0);
    const r = 34 * s, h = 26 * s, sy = 0.36;
    // tin body (wider at top)
    for (let k = 0; k <= 8; k++) {
      const yy = -(k / 8) * h;
      shapePath(ctx, sh, 0, yy, r * (0.82 + 0.18 * (k / 8)), sy);
      const c = 0.78 + 0.22 * (k / 8);
      ctx.fillStyle = M.rgb([0.93 * c, 0.8 * c, 0.84 * c]);
      ctx.fill();
    }
    // rim
    shapePath(ctx, sh, 0, -h, r * 1.04, sy);
    ctx.fillStyle = '#fbe9ee';
    ctx.fill();
    shapePath(ctx, sh, 0, -h, r * 0.9, sy);
    ctx.fillStyle = '#c9a6b0';
    ctx.fill();
    // contents level
    const lvl = m.fill;
    if (lvl > 0.01 || m.car > 0.01) {
      const ry = -h + 2 * s + (1 - lvl) * 4 * s;
      shapePath(ctx, sh, 0, ry, r * 0.86 * Math.max(0.5, lvl * 0.4 + 0.6), sy);
      const cc = m.car > 0.2 && lvl < 0.3 ? [0.8, 0.42, 0.12] : M.mixc([0.97, 0.82, 0.52], [0.86, 0.56, 0.27], m.stain);
      ctx.fillStyle = M.rgb(cc);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,235,0.45)';
      ctx.beginPath(); ctx.ellipse(-r * 0.3, ry - 2 * s, r * 0.25, r * 0.07, 0, 0, TAU); ctx.fill();
    }
    if (m.cherry) G.Items.drawCherry2D(ctx, 8 * s, -h - 2 * s, 5 * s, true);
    if (m.cream) G.Items.drawCream2D(ctx, -8 * s, -h, 7 * s);
    // fill meter as little pudding pips (no numbers): two pips
    for (let k = 0; k < 2; k++) {
      const on = lvl > (k + 0.5) / 2 - 0.01;
      ctx.fillStyle = on ? '#f0a24e' : 'rgba(255,255,255,0.55)';
      ctx.strokeStyle = 'rgba(180,120,90,0.6)';
      ctx.beginPath(); ctx.arc((k - 0.5) * 16 * s, 12 * s, 5 * s, 0, TAU); ctx.fill(); ctx.stroke();
    }
    if (m.chars.length) {
      // little hands waving from inside
      ctx.fillStyle = m.chars[0].def.col;
      ctx.beginPath(); ctx.arc(-6 * s + Math.sin(t * 9) * 3 * s, -h - 6 * s, 3.5 * s, 0, TAU); ctx.fill();
    }
    if (m.setT > 0 || m.flash > 0) {
      ctx.globalAlpha = Math.max(m.flash, 0.5 + 0.5 * Math.sin(t * 20));
      ctx.fillStyle = 'rgba(255,255,220,0.5)';
      shapePath(ctx, sh, 0, -h, r * 1.1, sy);
      ctx.fill();
    }
    ctx.restore();
  }

  T.drawBack = function (ctx, t) {
    U = G.view.unit;
    const dusk = G.Director ? G.Director.dusk : 0;
    // garland across the top (from parties)
    if (T.garland.length) {
      const n = T.garland.length;
      ctx.strokeStyle = 'rgba(200,160,140,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const x0 = W * 0.06, x1 = W * 0.94;
      ctx.moveTo(x0, 14 * U);
      ctx.quadraticCurveTo(W / 2, 46 * U, x1, 14 * U);
      ctx.stroke();
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / Math.max(n, 12);
        const x = M.lerp(x0, x1, k);
        const y = 14 * U + 4 * k * (1 - k) * 32 * U;
        ctx.fillStyle = T.garland[i];
        ctx.beginPath(); ctx.moveTo(x - 9 * U, y); ctx.lineTo(x + 9 * U, y); ctx.lineTo(x, y + 18 * U + Math.sin(t * 2 + i) * 2 * U); ctx.closePath(); ctx.fill();
      }
    }
    for (const sp of T.shelf) T.drawSmall(ctx, sp, sp.x, sp.y, U * 0.55, t, dusk);
    // props
    const P = T.props;
    const ap = (k) => (T.unlocked[k] ? M.easeOutBack(Math.min(1, P[k].appear)) : 0);
    if (ap('cherry') > 0.01) drawBowl(ctx, P.cherry.x, P.cherry.y + (1 - ap('cherry')) * 80 * U, U * ap('cherry'), 8);
    if (ap('cream') > 0.01 && !dragging('cream')) drawBag(ctx, P.cream.x, P.cream.y + (1 - ap('cream')) * 80 * U, U * ap('cream') * 0.9, -0.9, 0);
    if (ap('pitcher') > 0.01 && !dragging('pitcher')) drawJug(ctx, P.pitcher.x, P.pitcher.y + (1 - ap('pitcher')) * 80 * U, U * ap('pitcher'), 0);
    drawCup(ctx, P.spoon.x, P.spoon.y, U);
    drawMold(ctx, t);
    for (const sp of T.small) T.drawSmall(ctx, sp, sp.x, sp.y, U, t, dusk);
    // sparkle hint on newly unlocked props
    for (const k in P) if (P[k].glow > 0) { P[k].glow -= 1 / 60; const a = 0.5 + 0.5 * Math.sin(t * 6); ctx.strokeStyle = `rgba(255,240,180,${a * P[k].glow})`; ctx.lineWidth = 4 * U; ctx.beginPath(); ctx.arc(P[k].x, P[k].y - P[k].r * 0.4, P[k].r * 1.05, 0, TAU); ctx.stroke(); }
  };
  function dragging(k) { return (G.pointersDrag ? G.pointersDrag() : []).some((d) => d.k === k); }

  T.draw = function (ctx, t) {
    U = G.view.unit;
    // caramel stream
    if (T.pour) {
      const p = T.pour;
      const wv = Math.sin(t * 20) * 1.5 * U;
      const g = ctx.createLinearGradient(p.x0 - 6 * U, 0, p.x0 + 6 * U, 0);
      g.addColorStop(0, '#a9520f'); g.addColorStop(0.35, '#f0a050'); g.addColorStop(0.6, '#d0741f'); g.addColorStop(1, '#9a4a0c');
      ctx.fillStyle = g;
      const mx = (p.x0 + p.x1) / 2 + wv, my = (p.y0 + p.y1) / 2;
      ctx.beginPath();
      ctx.moveTo(p.x0 - 5 * U, p.y0);
      ctx.quadraticCurveTo(mx - 3 * U, my, p.x1 - 3 * U, p.y1);
      ctx.lineTo(p.x1 + 3 * U, p.y1);
      ctx.quadraticCurveTo(mx + 3 * U, my, p.x0 + 5 * U, p.y0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,235,200,0.7)';
      ctx.fillRect(p.x0 - 1.2 * U + wv * 0.3, p.y0 + 4 * U, 1.6 * U, (p.y1 - p.y0) * 0.5);
      if (!p.miss) { ctx.fillStyle = '#c96a20'; ctx.beginPath(); ctx.ellipse(p.x1, p.y1, 10 * U, 4 * U, 0, 0, TAU); ctx.fill(); }
    }
    // gentle glow on good places to drop what is being carried (no words, just light)
    for (const d of G.pointersDrag ? G.pointersDrag() : []) {
      const a = 0.45 + 0.35 * Math.sin(t * 7);
      const ring = (x, y, r) => { ctx.strokeStyle = `rgba(255,244,190,${a})`; ctx.lineWidth = 4 * U; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); };
      if (d.k === 'spoon' && d.load > 0.3) ring(T.props.mold.x, T.props.mold.y - 22 * U, 64 * U);
      if (d.k === 'cherry' || d.k === 'cream' || d.k === 'pitcher' || (d.k === 'spoon' && d.load > 0.3)) {
        const want = d.k === 'pitcher' ? 'caramel' : d.k === 'spoon' ? 'scoop' : d.k;
        for (const c of G.Chars.list) if (c.wish && c.wish.type === want && c.vis > 0.5) ring(c.sx, c.sy - 22 * U * c.k, 30 * U * c.k);
      }
    }
    // dragged tools
    for (const d of G.pointersDrag ? G.pointersDrag() : []) {
      if (d.k === 'spoon' && d.x !== undefined) drawActiveSpoon(ctx, d, t);
      else if (d.k === 'cherry' && d.x !== undefined) G.Items.drawCherry2D(ctx, d.x, d.y - 26 * U, 11 * U, true);
      else if (d.k === 'cream' && d.x !== undefined) drawBag(ctx, d.x + 4 * U, d.y - 24 * U, U * 1.05, -0.55, 0.5 + 0.5 * Math.sin(t * 10));
      else if (d.k === 'pitcher' && d.x !== undefined) drawJug(ctx, d.x + 52 * U, d.y - 46 * U, U * 1.45, -0.8);
    }
    G.Chars.drawHeld(ctx, t);
    // ghost hand hint
    if (T.hint) drawHint(ctx, t);
  };
  function drawActiveSpoon(ctx, d, t) {
    const [bx, by] = spoonTip(d.x, d.y);
    const A = [d.x + 70 * U, d.y + 46 * U], B = [bx, by];
    ctx.save();
    const s = 1.55;
    // reuse the stuck-spoon painter, scaled up around the bowl
    ctx.translate(bx, by);
    ctx.scale(s, s);
    ctx.translate(-bx, -by);
    G.Items.drawSpoon(ctx, null, A, B, 1);
    ctx.restore();
    if (d.load > 0.02) {
      const r = (6 + 11 * Math.min(1, d.load)) * U;
      const g = ctx.createRadialGradient(bx - r * 0.3, by - r * 0.6, 1, bx, by - r * 0.3, r * 1.2);
      g.addColorStop(0, '#fff2c8');
      g.addColorStop(0.5, bodyCol(d.stain, 1));
      g.addColorStop(1, bodyCol(d.stain, 0.8));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(bx, by - r * 0.25, r * 1.15, r * 0.85, 0, Math.PI, 0);
      ctx.ellipse(bx, by - r * 0.25, r * 1.15, r * 0.35, 0, 0, Math.PI);
      ctx.fill();
      if (d.car > 0.2) {
        ctx.fillStyle = 'rgba(196,98,28,0.9)';
        ctx.beginPath(); ctx.ellipse(bx, by - r * 0.85, r * 0.8 * Math.min(1, d.car + 0.3), r * 0.3, 0, 0, TAU); ctx.fill();
      }
      if (d.cherry) G.Items.drawCherry2D(ctx, bx + r * 0.2, by - r * 1.05, 6 * U, true);
      if (d.cream) G.Items.drawCream2D(ctx, bx - r * 0.4, by - r * 0.8, 6 * U);
    }
  }
  // a friendly cartoon hand: index finger pointing up-left, tip at (x,y)
  T.drawHand = function (ctx, x, y, s, press) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.rotate(-0.4);
    if (press) ctx.scale(0.94, 0.94);
    ctx.fillStyle = 'rgba(90,50,40,0.18)';
    ctx.beginPath(); ctx.ellipse(6, 40, 22, 20, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffaf6';
    ctx.strokeStyle = '#c99a8a';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    // index finger
    ctx.moveTo(-6, 18);
    ctx.lineTo(-6, 2);
    ctx.arc(0, 2, 6, Math.PI, 0);
    ctx.lineTo(6, 16);
    // folded fingers bumps
    ctx.arc(11, 19, 5.5, -Math.PI * 0.9, 0.1);
    ctx.arc(20, 23, 5, -Math.PI * 0.85, 0.2);
    ctx.arc(27, 29, 4.5, -Math.PI * 0.8, 0.4);
    // palm
    ctx.quadraticCurveTo(32, 50, 14, 56);
    ctx.quadraticCurveTo(-4, 58, -10, 44);
    // thumb
    ctx.quadraticCurveTo(-22, 34, -18, 26);
    ctx.quadraticCurveTo(-12, 22, -6, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,200,0.6)';
    ctx.beginPath(); ctx.ellipse(0, -1, 3.5, 2.5, 0, 0, TAU); ctx.fill();
    ctx.restore();
  };
  // ---------- hints (a ghost hand, no words) ----------
  T.flashHint = function (k) { const p = T.props[k]; if (p) p.glow = 4; };
  T.showHint = function (kind) {
    const P = T.props;
    const pudTop = G.surfScreen(0.02, 0.45, 0, [0, 0, 0, 0]);
    const pudMid = G.surfScreen(0.06, 0.3, 0, [0, 0, 0, 0]);
    let h = null;
    if (kind === 'tap') h = { a: [pudTop[0], pudTop[1]], b: null };
    else if (kind === 'stroke') h = { a: [pudMid[0] - 60 * U, pudMid[1]], b: [pudMid[0] + 60 * U, pudMid[1] + 10 * U] };
    else if (kind === 'spoon') h = { a: [P.spoon.x, P.spoon.y - 40 * U], b: [pudMid[0] + 40 * U, pudMid[1]], c: [P.mold.x, P.mold.y - 30 * U] };
    else if (kind === 'mold') h = { a: [P.mold.x, P.mold.y - 30 * U], b: null };
    else if (kind === 'char' && G.Chars.list.length) { const c = G.Chars.list.find((x) => x.vis > 0.5 && x.loc.m === 'plate') || G.Chars.list[0]; h = { a: [c.sx, c.sy - 20 * U], b: [c.sx + 80 * U, c.sy - 140 * U] }; }
    else if (P[kind]) h = { a: [P[kind].x, P[kind].y - 30 * U], b: [pudTop[0], pudTop[1]] };
    else if (kind === 'small' && T.small.length) h = { a: [T.small[0].x, T.small[0].y - 20 * U], b: null };
    else if (kind === 'char' && G.Chars.list.length) { const c = G.Chars.list[0]; h = { a: [c.sx, c.sy - 20 * U], b: null }; }
    if (h) { h.t = 0; T.hint = h; }
  };
  function drawHint(ctx, t) {
    const h = T.hint;
    h.t += 1 / 60;
    const cyc = h.c ? 3.6 : h.b ? 2.4 : 1.6;
    const k = (h.t % cyc) / cyc;
    if (h.t > cyc * 3) { T.hint = null; return; }
    let x, y, press = 0;
    if (!h.b) {
      x = h.a[0]; y = h.a[1];
      press = k > 0.3 && k < 0.55 ? 1 : 0;
      y += press ? 4 * U : 0;
    } else if (!h.c) {
      const m = M.clamp((k - 0.2) / 0.6, 0, 1);
      const e = M.easeInOut(m);
      x = M.lerp(h.a[0], h.b[0], e); y = M.lerp(h.a[1], h.b[1], e);
      press = k > 0.15 && k < 0.85 ? 1 : 0;
    } else {
      const m = M.clamp((k - 0.1) / 0.8, 0, 1);
      const e = M.easeInOut(m);
      if (e < 0.5) { x = M.lerp(h.a[0], h.b[0], e * 2); y = M.lerp(h.a[1], h.b[1], e * 2); }
      else { x = M.lerp(h.b[0], h.c[0], e * 2 - 1); y = M.lerp(h.b[1], h.c[1], e * 2 - 1); }
      press = k > 0.08 && k < 0.92 ? 1 : 0;
    }
    ctx.save();
    ctx.globalAlpha = 0.75 * Math.min(1, h.t * 2);
    if (press) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3 * U;
      ctx.beginPath(); ctx.arc(x, y, (14 + 6 * Math.sin(t * 10)) * U, 0, TAU); ctx.stroke();
    }
    T.drawHand(ctx, x, y, U * 1.15, press);
    ctx.restore();
  }
})();
