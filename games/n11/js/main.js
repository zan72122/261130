/* わたあめ工場 — boot, input, loop */
(function () {
  'use strict';
  const N = window.N11;
  const TAU = N.TAU;
  const G = N.G;
  const L = N.L;
  const A = N.Audio;
  const Sc = N.Scene;

  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d', { alpha: false });
  let V = { cw: 1, ch: 1, dpr: 1, scale: 1, offX: 0, offY: 0, S: 1 };
  let quality = 1;

  function resize() {
    const cw = window.innerWidth, ch = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * quality;
    cv.width = Math.max(1, Math.round(cw * dpr));
    cv.height = Math.max(1, Math.round(ch * dpr));
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    // landscape: cover the screen; portrait/narrow: keep the whole play area visible
    const narrow = cw / ch < 1.25;
    N.narrow = narrow;
    const scale = narrow ? cw / 1420 : Math.max(cw / N.W, ch / N.H);
    V = { cw, ch, dpr, scale, narrow, offX: (cw - N.W * scale) / 2, offY: narrow ? (ch - N.H * scale) * 0.5 : (ch - N.H * scale) * 0.6, S: scale * dpr };
    N.Render.setup(ctx, V.S);
  }
  let rzT = null;
  window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(resize, 220); });
  window.addEventListener('orientationchange', () => { clearTimeout(rzT); rzT = setTimeout(resize, 300); });

  function toWorld(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left - V.offX) / V.scale, (e.clientY - r.top - V.offY) / V.scale];
  }

  // ---------------- actions ----------------
  G.addSugar = function (c) {
    const S = G.syrup;
    const rgb = c === 7 ? N.hex('#f7c6e0') : N.SUGRGB[c].base;
    S.hopperCol = rgb;
    S.hopperT = 1.6;
    S.slugs.push({ u: 0, c, rgb, amt: 1 });
    S.film = N.mixc(S.film, rgb, 0.5);
    S.filmA = Math.min(0.38, S.filmA + 0.06);
    for (let i = 0; i < 6; i++) G.part({ type: 'sugar', x: L.hopper.x + N.rand(-14, 14), y: L.hopper.y - 30, vx: N.rand(-40, 40), vy: N.rand(-160, -60), col: N.rgba(rgb), life: 1, ty: L.hopper.y - 16 });
    A.sfx.plop(L.hopper.x, 1.2);
    if (c === 7) G.later(1.4, () => { if (G.candy) G.sparkles(L.dome.x, 450, 10, 90); A.arp(4, 5, 1, 0.04, 0.07); });
    if (Math.random() < 0.18 && !G.lamb.sleep) G.later(0.4, () => G.lambEmo('sneeze', 1.2));
    else if (!G.lamb.sleep && G.lamb.emo === 'idle') G.lambEmo('excited', 1.0, false);
  };

  function tapJar(j) {
    j.squish = 1;
    if (!j.unlocked || j.fill < 0.12) {
      A.sfx.pon(j.x, 0.6);
      G.sparkles(j.x, 700, 3, 30);
      return;
    }
    j.fill -= 0.16;
    j.lid = 1;
    G.lastJarT = G.t;
    G.part({ type: 'scoopfly', x0: j.x, y0: 650, x1: L.hopper.x, y1: L.hopper.y - 30, c: j.c, life: 0.7 });
    A.sfx.pour(j.x);
  }

  function addSprinkles(c, n, x0, y0) {
    for (let i = 0; i < n; i++) {
      c.sprinkles.push({ tt: N.rand(0.15, 0.95), a: Math.random() * TAU, col: N.pick(['#f27fb0', '#6f9fe8', '#a986ea', '#f5c84a', '#6fcf9c', '#f79a72', '#ffffff']), rot: Math.random() * Math.PI });
    }
    if (c.sprinkles.length > 48) c.sprinkles.splice(0, c.sprinkles.length - 48);
    for (let i = 0; i < 10; i++) G.part({ type: 'sparkfly', x0: x0, y0: y0, x1: L.dome.x + N.rand(-60, 60), y1: N.rand(400, 540), life: 0.5 + Math.random() * 0.3, col: N.pick(['#f27fb0', '#6f9fe8', '#a986ea', '#f5c84a', '#6fcf9c']) });
    A.sfx.tinkle(x0);
  }

  function tapBowl(b) {
    b.squish = 1;
    const target = G.carry ? G.carry.c : G.candy;
    if (b.kind === 'star') {
      if (target) {
        target.star = true;
        G.sparkles(L.dome.x, 430, 18, 110, 'gold');
        A.arp(5, 5, 1, 0.05, 0.07);
        G.lambEmo('amazed', 1.4);
      } else spill('star', b.x, b.y - 20);
      return;
    }
    if (target) addSprinkles(target, 7, b.x, b.y - 20);
    else spill('sprinkle', b.x, b.y - 20);
  }

  function spill(kind, x, y, c) {
    const n = kind === 'sugar' ? 26 : 16;
    for (let i = 0; i < n; i++) {
      const col = kind === 'sugar' ? (c === 7 ? N.SUG[1 + Math.floor(Math.random() * 6)].lo : N.SUG[c].lo) : N.pick(['#f27fb0', '#6f9fe8', '#a986ea', '#f5c84a', '#6fcf9c']);
      const tx = x + N.rand(-30, 30);
      let ty = G.groundTarget(tx);
      if (y > 700 && y < 790 && tx > L.counter.L && tx < L.counter.R) ty = L.counter.top + N.rand(0, 16);
      if (y > ty) ty = Math.min(998, y + N.rand(4, 20));
      G.part({ type: kind === 'sugar' ? 'sugar' : 'sprinkle', x: tx, y, vx: N.rand(-40, 40), vy: N.rand(-120, -20), col, rgb: N.hex(col), life: 3, ty, stamp: true });
    }
    A.sfx.pour(x);
  }

  function feedLamb(c) {
    const fr = G.fracs(c);
    const cols = [];
    for (let i = 0; i < 8; i++) if (fr[i] > 0.08) cols.push(i);
    G.lambAddSpecks(cols.length ? cols : [0], 8 + Math.floor(c.amt * 4));
    G.lambEmo('nom', 1.8, true, c.amt > 3 ? 'amazed' : 'love');
    A.sfx.nom(G.lamb.x);
    G.later(0.5, () => A.sfx.nom(G.lamb.x));
    G.hearts(G.lamb.x, G.lamb.y - 110, 5);
    G.newStickT = 0.9;
    G.outcomes['lamb:' + G.tierOf(c.amt)] = (G.outcomes['lamb:' + G.tierOf(c.amt)] || 0) + 1;
  }

  function releaseToSky(c, x, y) {
    const geo = N.candyGeom(c.amt);
    const puffs = [];
    const n = 3 + Math.min(6, Math.floor(c.amt * 1.3));
    for (let i = 0; i < n; i++) {
      const tt = (i + 0.5) / n;
      puffs.push([N.rand(-1, 1) * geo.R * 0.6, (0.5 - tt) * geo.H * 0.35, 18 + geo.R * 0.25, G.colorAt(c, tt, i), i % 2]);
    }
    const cl = G.makeCloud(x, y - 60, puffs, { pop: 0.4, depth: 1, vx: 3 });
    cl.fy = -40;
    G.clouds.push(cl);
    G.cloudsMade++;
    G.lambEmo('amazed', 1.6);
    A.sfx.fuwa(x, 0.8);
    A.arp(4, 4, 1, 0.05, 0.1);
    G.newStickT = 0.9;
    G.outcomes['sky:' + G.tierOf(c.amt)] = (G.outcomes['sky:' + G.tierOf(c.amt)] || 0) + 1;
  }

  function custAt(x, y, rad) {
    let best = null, bd = 1e9;
    for (const cu of G.custs) {
      if (cu.state === 'leave') continue;
      const [cx, cy] = G.custCenter(cu);
      const d = N.dist(x, y, cx, cy);
      if (d < (rad || 80) * cu.s + 20 && d < bd) { bd = d; best = cu; }
    }
    return best;
  }

  function dropCarry(x, y) {
    const cr = G.carry;
    if (!cr) return;
    const c = cr.c;
    G.carry = null;
    const cx = cr.x, cy = cr.y - 60;
    const cu = custAt(cx, cy, 150) || custAt(x, y, 150);
    if (cu && cu.state === 'wait') { G.giveTo(cu, c); return; }
    const v = G.visitor;
    if (v && v.state === 'wait' && (N.dist(cx, cy, v.x, v.y + 40) < 130 || N.dist(x, y, v.x, v.y + 60) < 130)) { G.giveToVisitor(c); return; }
    if (N.dist(x, y, G.lamb.x, G.lamb.y - 50) < 85 || N.dist(cx, cy, G.lamb.x, G.lamb.y - 50) < 70) { feedLamb(c); return; }
    if (y < 230 && (x < 250 || x > 1020 || y < 100)) { releaseToSky(c, x, y); return; }
    if (cu) {
      // customer busy: candy hops back home
    }
    G.fly = { c, x0: cr.x, y0: cr.y, x1: L.dome.x, y1: 590, t: 0, dur: 0.55, arc: 70, target: 'dome' };
    A.sfx.whoosh(cr.x);
  }

  function dropScoop(x, y) {
    const s = G.scoop;
    G.scoop = null;
    if (!s) return;
    const onMachine = N.dist(x, y, L.hopper.x, L.hopper.y) < 80 || N.dist(x, y, L.dome.x, L.dome.y) < L.dome.r + 30;
    if (s.kind === 'sugar') {
      if (onMachine) { G.addSugar(s.c); G.lastJarT = G.t; return; }
      if (N.dist(x, y, G.lamb.x, G.lamb.y - 50) < 80) {
        G.lambAddSpecks([s.c], 22);
        G.lambEmo('surprised', 0.8, true, 'laugh');
        spill('sugar', x, y, s.c);
        return;
      }
      const cu = custAt(x, y, 110);
      if (cu) {
        spill('sugar', x, y - 40, s.c);
        cu.greetT = 1.5;
        A.emo(cu.sp.fav !== 'mix' && cu.sp.fav.indexOf && cu.sp.fav.indexOf(s.c) >= 0 ? 'laugh' : 'sneeze', cu.sp.pitch, cu.x);
        for (let i = 0; i < 3; i++) G.plantFlower(cu.x + N.rand(-60, 60), cu.y + N.rand(-4, 12), s.c);
        return;
      }
      const cl = cloudAt(x, y);
      if (cl) {
        for (let i = 0; i < 2; i++) cl.puffs.push([N.rand(-50, 50), N.rand(-20, 20), N.rand(14, 22), s.c === 7 ? 1 + i * 2 : s.c, 1]);
        cl.dirty = true; cl.sq = 0.3;
        A.sfx.fuwa(x);
        return;
      }
      spill('sugar', x, y, s.c);
    } else {
      const target = onMachine ? G.candy : null;
      if (target) {
        if (s.kind === 'star') { target.star = true; G.sparkles(L.dome.x, 430, 16, 100, 'gold'); A.arp(5, 5, 1, 0.05, 0.07); }
        else addSprinkles(target, 9, x, y);
        return;
      }
      if (N.dist(x, y, G.lamb.x, G.lamb.y - 50) < 80) {
        G.lambAddSpecks([1, 2, 3, 4, 5], 14);
        G.lambEmo('amazed', 1.4);
        A.sfx.tinkle(x);
        return;
      }
      const cu = custAt(x, y, 110);
      if (cu) { G.sparkles(cu.x, cu.y - 150 * cu.s, 14, 70); A.emo('amazed', cu.sp.pitch, cu.x); cu.greetT = 1.5; G.plantFlower(cu.x + N.rand(-50, 50), cu.y + 6); return; }
      spill('sprinkle', x, y);
    }
  }

  function tapCustomer(cu) {
    if (cu.state === 'wait' && G.candy && G.candy.amt >= 0.45 && !G.fly && !G.carry) {
      const c = G.candy;
      G.candy = null;
      const [cx, cy] = G.custCenter(cu);
      G.fly = { c, x0: L.dome.x, y0: 560, x1: cx + cu.face * 30, y1: cy + 30, t: 0, dur: 0.75, arc: 150, target: cu };
      A.sfx.whoosh(cu.x);
      return;
    }
    cu.greetT = 1.6;
    cu.bubbleT = 3.2;
    A.emo(cu.state === 'wait' ? 'greet' : 'laugh', cu.sp.pitch, cu.x);
    G.hearts(cu.x, cu.y - 200 * cu.s, 1);
    G.plantFlower(cu.x + N.rand(-50, 50), cu.y + N.rand(-4, 10));
  }

  function tapVisitor() {
    const v = G.visitor;
    if (!v) return;
    if (v.state === 'wait' && G.candy && G.candy.amt >= 0.45 && !G.fly && !G.carry) {
      const c = G.candy;
      G.candy = null;
      G.fly = { c, x0: L.dome.x, y0: 560, x1: v.x, y1: v.y + 70, t: 0, dur: 0.8, arc: 120, target: 'visitor' };
      A.sfx.whoosh(v.x);
      return;
    }
    v.bubbleT = 3;
    A.emo('greet', v.sp.pitch, v.x);
    G.part({ type: 'heart', x: v.x, y: v.y, vx: 0, vy: -60, life: 1.4, s: 18 });
    G.cloudAddPuff(v.x + N.rand(-60, 60), v.y - 40, N.pick([1, 2, 3]), 12);
  }

  function petLamb(rub) {
    const lb = G.lamb;
    if (lb.sleep) {
      lb.sleep = false;
      G.lambEmo('surprised', 0.8, true, 'grumpy');
      lb.next = 'grumpy';
      G.later(2.6, () => G.lambEmo('hop', 1.2));
      return;
    }
    if (G.t - lb.tapT > 2) lb.tapN = 0;
    lb.tapN++;
    lb.tapT = G.t;
    if (lb.tapN >= 6) {
      lb.tapN = 0;
      G.lambEmo('grumpy', 2.2, true, 'shy');
      return;
    }
    G.lambEmo(rub ? 'laugh' : lb.tapN % 2 ? 'shy' : 'laugh', 1.2);
    G.hearts(lb.x, lb.y - 110, 1);
    if (lb.tapN % 2 === 0 || rub) G.tuft(lb.x + N.rand(-20, 20), lb.y - 60, 0, N.rand(7, 11), N.rand(-20, 40), N.rand(-120, -80));
  }

  function cloudAt(x, y) {
    if (y > 500) return null;
    let best = null, bd = 1e9;
    for (const c of G.clouds) {
      if (c.kind === 'helper') continue;
      let r = 0;
      for (const p of c.puffs) r = Math.max(r, Math.hypot(p[0], p[1]) + p[2]);
      const d = N.dist(x, y, c.x, c.y);
      if (d < r * 0.9 && d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function cloudColors(c) {
    return c.puffs.map((p) => (typeof p[3] === 'number' ? p[3] : p[3] === 'lilac' ? 3 : p[3] === 'rain' ? -1 : p[3] === 'cream' ? 0 : 1));
  }
  function tapCloud(c, x, y) {
    c.sq = 0.35;
    const cols = cloudColors(c);
    const n = c.kind === 'rain' ? 6 : 7;
    for (let i = 0; i < n; i++) {
      const ci = N.pick(cols);
      const px = c.x + N.rand(-60, 60), py = c.y + 30;
      if (ci < 0) G.drip(px, py, [205, 225, 250], 'water');
      else G.drip(px, py, N.SUGRGB[ci].base, 'syrup');
    }
    if (!c.base && c.kind === 'cotton') {
      for (const p of c.puffs) p[2] = Math.max(10, p[2] * 0.95);
      c.dirty = true;
    }
    A.sfx.fuwa(x, 1.1);
  }

  function tapAwning(x, y) {
    let best = null, bd = 1e9;
    for (const t of Sc.tabs) { const d = Math.abs(t.x - x); if (d < bd) { bd = d; best = t; } }
    if (!best) return;
    const idx = best.i;
    A.chime(A.PENTA[idx % A.PENTA.length], 0.07, 0, (best.x / 1500 - 0.5));
    G.sparkles(best.x, best.y - 10, 5, 40);
    const have = G.tabDecor.filter((d) => d.i === idx).length;
    if (have < 3) G.tabDecor.push({ i: idx, x: best.x + N.rand(-14, 14), y: best.y - 26 - have * 16 + N.rand(-4, 4), c: N.pick(['#fff3b0', '#ffd0e4', '#d8ecff', '#e8dcff']) });
    else G.part({ type: 'spark', x: best.x, y: best.y + 20, vx: 0, vy: 80, life: 1, s: 12 });
  }

  function tapRack(x, y) {
    let best = null, bd = 34;
    for (const it of G.rack.items) {
      const sl = G.rackSlots[it.slot];
      const d = N.dist(x, y, sl.x, sl.y - 40 - it.lumps * 6);
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) return false;
    best.data.sprinkles = best.data.sprinkles || [];
    best.data.sprinkles.push({ tt: Math.random(), a: 0, col: N.pick(['#f27fb0', '#6f9fe8', '#a986ea', '#f5c84a', '#6fcf9c']), rot: 0 });
    if (best.data.sprinkles.length > 6 && !best.data.star) best.data.star = true;
    G.rack.dirty = true;
    const sl = G.rackSlots[best.slot];
    G.sparkles(sl.x, sl.y - 50, 6, 40);
    A.chime(A.PENTA[5 + (best.slot % 5)], 0.05);
    return true;
  }

  // ---------------- hit test ----------------
  function hit(x, y) {
    const sh = G.shoot;
    if (sh && N.dist(x, y, sh.x, sh.y) < 70) return { kind: 'shoot' };
    const custs = G.custs.slice().sort((a, b) => b.y - a.y);
    for (const cu of custs) {
      if (cu.state === 'leave') continue;
      const [cx, cy] = G.custCenter(cu);
      if (N.dist(x, y, cx, cy) < 78 * cu.s + 8) return { kind: 'cust', obj: cu };
    }
    const v = G.visitor;
    if (v && N.dist(x, y, v.x, v.y + v.r * 0.6) < v.r * 1.7) return { kind: 'visitor' };
    for (const b of G.birds) if (N.dist(x, y, b.x, b.y) < 36) return { kind: 'bird', obj: b };
    for (const b of G.butterflies) if (N.dist(x, y, b.x, b.y) < 32) return { kind: 'butterfly', obj: b };
    for (const d of G.ducks) if (N.dist(x, y, d.x, d.y - 16) < 28) return { kind: 'duck', obj: d };
    if (N.dist(x, y, G.lamb.x, G.lamb.y - 48) < 60) return { kind: 'lamb' };
    const jars = G.jars.concat(G.rainbowJar.unlocked ? [G.rainbowJar] : []);
    for (const j of jars) if (Math.abs(x - j.x) < 33 && y > 640 && y < 768) return { kind: 'jar', obj: j };
    for (const b of G.bowls) if (b.unlocked && N.dist(x, y, b.x, b.y - 14) < 38) return { kind: 'bowl', obj: b };
    if (N.dist(x, y, L.dome.x, L.dome.y) < L.dome.r + 22 || N.dist(x, y, L.hopper.x, L.hopper.y) < 40) return { kind: 'dome' };
    if ((x > 300 && x < 545 && y > 520 && y < 650) || (x > 975 && x < 1320 && y > 560 && y < 748)) {
      for (const it of G.rack.items) {
        const sl = G.rackSlots[it.slot];
        if (N.dist(x, y, sl.x, sl.y - 40 - it.lumps * 6) < 34) return { kind: 'rack' };
      }
    }
    if (y < 500) { const c = cloudAt(x, y); if (c) return { kind: 'cloud', obj: c }; }
    if (y > 88 && y < 300 && x > 248 && x < 1020) return { kind: 'awning' };
    if (x > L.counter.L && x < L.counter.R && y > 696 && y < L.counter.bot) return { kind: 'counter' };
    if (y > 640) return { kind: 'ground' };
    return { kind: 'sky' };
  }

  // ---------------- pointer handling ----------------
  const ptrs = new Map();
  function down(e) {
    e.preventDefault();
    A.init();
    const [x, y] = toWorld(e);
    G.lastInput = G.t;
    const h = hit(x, y);
    G.lastInputKind = h.kind;
    const gs = { id: e.pointerId, kind: h.kind, obj: h.obj, x0: x, y0: y, x, y, t0: G.t, moved: false, path: 0, lastAng: Math.atan2(y - L.dome.y, x - L.dome.x), lastT: performance.now(), acc: 0, n: 0 };
    if (h.kind === 'jar') { h.obj.squish = 0.6; }
    if (h.kind === 'bowl') { h.obj.squish = 0.6; }
    if (h.kind === 'cloud') { h.obj.hold = true; h.obj.sq = 0.15; }
    ptrs.set(e.pointerId, gs);
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
  function move(e) {
    const gs = ptrs.get(e.pointerId);
    if (!gs) return;
    e.preventDefault();
    const [x, y] = toWorld(e);
    const now = performance.now();
    const dt = Math.max(0.001, (now - gs.lastT) / 1000);
    const dx = x - gs.x, dy = y - gs.y;
    gs.path += Math.hypot(dx, dy);
    gs.x = x; gs.y = y; gs.lastT = now;
    if (!gs.moved && N.dist(x, y, gs.x0, gs.y0) > 14) gs.moved = true;
    G.lastInput = G.t;
    switch (gs.kind) {
      case 'dome': {
        const ang = Math.atan2(y - L.dome.y, x - L.dome.x);
        const r = N.dist(x, y, L.dome.x, L.dome.y);
        const d = N.angWrap(ang - gs.lastAng);
        gs.lastAng = ang;
        if (r > 26) G.spinInput(d, dt);
        if (r > L.dome.r + 60 && G.candy && G.candy.amt >= 0.35 && !G.carry && !G.fly) {
          G.carry = { c: G.candy, x, y, tx: x, ty: y, vx: 0, pid: e.pointerId };
          G.candy = null;
          gs.kind = 'carry';
          A.sfx.pon(x, 1.2);
          A.sfx.whoosh(x);
        }
        break;
      }
      case 'carry':
        if (G.carry) { G.carry.tx = x; G.carry.ty = y; }
        break;
      case 'jar': {
        const j = gs.obj;
        if (gs.moved) {
          if (j.unlocked && j.fill >= 0.12) {
            j.fill -= 0.16; j.lid = 1;
            G.scoop = { kind: 'sugar', c: j.c, x, y };
            gs.kind = 'scoop';
            A.sfx.pour(x);
          } else { j.squish = 1; gs.kind = 'none'; A.sfx.pon(j.x, 0.6); }
        }
        break;
      }
      case 'scoop':
        if (G.scoop) { G.scoop.x = x; G.scoop.y = y; if (Math.random() < 0.15) G.part({ type: 'sugar', x: x + N.rand(-10, 10), y: y + 10, vx: 0, vy: 30, col: G.scoop.c === 7 ? '#f7c6e0' : N.SUG[G.scoop.c].lo, life: 2, ty: G.groundTarget(x), stamp: true, rgb: N.hex(G.scoop.c === 7 ? '#f7c6e0' : N.SUG[G.scoop.c].lo) }); }
        break;
      case 'bowl':
        if (gs.moved) { G.scoop = { kind: gs.obj.kind === 'star' ? 'star' : 'sprinkle', x, y }; gs.kind = 'pinch'; A.sfx.tinkle(x); }
        break;
      case 'pinch':
        if (G.scoop) { G.scoop.x = x; G.scoop.y = y; }
        break;
      case 'cloud': {
        const c = gs.obj;
        c.x += dx; c.y = N.clamp(c.y + dy, 10, 470);
        c.fx = N.clamp(dx / dt, -600, 600) * 0.4; c.fy = N.clamp(dy / dt, -400, 400) * 0.3;
        gs.acc += Math.hypot(dx, dy);
        if (gs.acc > 90) { gs.acc = 0; if (A.can('cloudmove', 0.3)) A.sfx.fuwa(x, 0.8); }
        break;
      }
      case 'lamb':
        gs.acc += Math.hypot(dx, dy);
        if (gs.acc > 110) { gs.acc = 0; petLamb(true); }
        break;
      case 'ground':
        gs.acc += Math.hypot(dx, dy);
        if (gs.acc > 55 && gs.n < 14) { gs.acc = 0; gs.n++; G.plantFlower(x, y); }
        break;
      case 'counter':
        gs.acc += Math.hypot(dx, dy);
        if (gs.acc > 30 && gs.n < 30) {
          gs.acc = 0; gs.n++;
          G.stamp({ kind: 'dot', layer: 'counter', x, y: N.clamp(y, L.counter.top - 2, L.counter.front), rgb: N.hex(N.pick(['#f27fb0', '#6f9fe8', '#a986ea', '#f5c84a', '#6fcf9c', '#ffffff'])), len: 3 });
          G.part({ type: 'spark', x, y, vx: 0, vy: -20, life: 0.6, s: 8 });
          if (A.can('ctr', 0.15)) A.sfx.tinkle(x);
        }
        break;
      case 'awning': {
        let best = null, bd = 30;
        for (const t of Sc.tabs) { const d = Math.abs(t.x - x); if (d < bd) { bd = d; best = t; } }
        if (best && best.i !== gs.lastTab) { gs.lastTab = best.i; tapAwning(best.x, y); }
        break;
      }
      case 'sky': {
        for (const c of G.clouds) {
          if (c.kind === 'helper' || c.kind === 'rain') continue;
          const d = N.dist(x, y, c.x, c.y);
          if (d < 220) { const k = (1 - d / 220) * 0.8; c.fx = (c.fx || 0) + (dx / dt) * k * 0.05; c.fy = (c.fy || 0) + (dy / dt) * k * 0.03; }
        }
        gs.acc += Math.hypot(dx, dy);
        if (gs.acc > 150 && gs.n < 6) {
          gs.acc = 0; gs.n++;
          const mix = G.mixNow();
          let ci = 0, best = 0;
          for (let i = 0; i < 8; i++) if (mix[i] > best) { best = mix[i]; ci = i; }
          G.cloudAddPuff(x, y, ci === 0 ? N.pick([0, 1, 2, 3]) : ci === 7 ? 1 : ci, N.rand(10, 16));
          if (A.can('skywind', 0.3)) A.sfx.whoosh(x);
        }
        break;
      }
      default:
        break;
    }
  }
  function up(e) {
    A.init();
    const gs = ptrs.get(e.pointerId);
    if (!gs) return;
    ptrs.delete(e.pointerId);
    const [x, y] = toWorld(e);
    G.lastInput = G.t;
    const tap = !gs.moved && G.t - gs.t0 < 0.7;
    switch (gs.kind) {
      case 'dome':
        if (tap) {
          G.spinInput(0.9, 0.06);
          A.sfx.glass(x);
          G.sparkles(L.dome.x, 470, 4, 60);
        }
        break;
      case 'carry': dropCarry(x, y); break;
      case 'jar': if (tap) tapJar(gs.obj); break;
      case 'scoop': dropScoop(x, y); break;
      case 'bowl': if (tap) tapBowl(gs.obj); break;
      case 'pinch': dropScoop(x, y); break;
      case 'cust': tapCustomer(gs.obj); break;
      case 'visitor': tapVisitor(); break;
      case 'lamb': if (tap) petLamb(false); break;
      case 'bird': G.tapBird(gs.obj); break;
      case 'butterfly': {
        const b = gs.obj;
        b.up = 280;
        G.sparkles(b.x, b.y, 8, 50);
        A.sfx.tinkle(b.x);
        G.plantFlower(b.x, b.y + 120);
        break;
      }
      case 'duck': {
        const d = gs.obj;
        d.hop = 1;
        A.sfx.quack(d.x, 1.2);
        G.hearts(d.x, d.y - 40, 1);
        G.stamp({ kind: 'foot', layer: 'ground', x: d.x, y: d.y + 8, dir: d.dir });
        break;
      }
      case 'shoot':
        if (G.shoot) {
          for (let i = 0; i < 12; i++) G.part({ type: 'spark', x: G.shoot.x, y: G.shoot.y, vx: N.rand(-60, 60), vy: N.rand(60, 200), life: 2.4, s: 14, col: 'gold' });
          G.shoot = null;
          G.unlockStar();
          G.lambEmo('amazed', 1.8);
        }
        break;
      case 'cloud': {
        const c = gs.obj;
        c.hold = false;
        if (tap) tapCloud(c, x, y);
        break;
      }
      case 'awning': if (tap) tapAwning(x, y); break;
      case 'counter':
        if (tap) {
          for (let i = 0; i < 5; i++) G.stamp({ kind: 'dot', layer: 'counter', x: x + N.rand(-14, 14), y: N.clamp(y + N.rand(-5, 5), L.counter.top - 2, L.counter.front), rgb: N.hex(N.pick(['#f27fb0', '#6f9fe8', '#a986ea', '#f5c84a', '#6fcf9c', '#ffffff'])), len: 3 });
          G.sparkles(x, y, 5, 40);
          A.sfx.tinkle(x);
        }
        break;
      case 'rack': if (tap) tapRack(x, y); break;
      case 'ground': if (tap) G.plantFlower(x, y); break;
      case 'sky':
        if (tap) {
          const mix = G.mixNow();
          let ci = 0, best = 0;
          for (let i = 0; i < 8; i++) if (mix[i] > best) { best = mix[i]; ci = i; }
          if (ci === 0 || ci === 7) ci = N.pick([1, 2, 3, 0, 5]);
          const cl = G.makeCloud(x, y, [[0, 0, N.rand(18, 24), ci, 1], [N.rand(14, 22), 6, N.rand(12, 16), ci, 0], [N.rand(-22, -14), 6, N.rand(12, 16), ci === 1 ? 'rose' : ci, 0]], { pop: 0, depth: 1, vx: 2 });
          G.clouds.push(cl);
          G.cloudsMade++;
          A.sfx.fuwa(x, 1.2);
          G.sparkles(x, y, 4, 40);
        }
        break;
      default:
        break;
    }
  }
  cv.addEventListener('pointerdown', down, { passive: false });
  cv.addEventListener('pointermove', move, { passive: false });
  cv.addEventListener('pointerup', up, { passive: false });
  cv.addEventListener('pointercancel', up, { passive: false });
  ['touchstart', 'touchmove', 'touchend'].forEach((n) => document.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); if (n === 'touchend') A.init(); }, { passive: false }));
  ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); });

  // ---------------- loop ----------------
  let last = performance.now();
  let perfAcc = 0, perfN = 0, perfT = 0, frames = 0;
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt <= 0) dt = 0.001;
    const sub = dt > 0.05 ? 2 : 1;
    for (let i = 0; i < sub; i++) {
      G.update(dt / sub);
      updateInteractive(dt / sub);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (V.narrow) {
      // fill the margins above/below the world with sky and sand
      const h = cv.height, top = V.offY * V.dpr, bot = (V.offY + N.H * V.scale) * V.dpr;
      ctx.fillStyle = N.rgba(G.light ? G.light.top : [199, 214, 245]);
      ctx.fillRect(0, 0, cv.width, top + 2);
      ctx.fillStyle = '#ecd3bd';
      ctx.fillRect(0, bot - 2, cv.width, h - bot + 2);
    }
    ctx.setTransform(V.S, 0, 0, V.S, V.offX * V.dpr, V.offY * V.dpr);
    const t0 = performance.now();
    N.Render.draw(G.t);
    const cost = performance.now() - t0;
    frames++;
    // adaptive quality: keep iPad smooth
    perfAcc += dt; perfN++; perfT += cost;
    if (perfAcc > 3) {
      const avgDt = perfAcc / perfN;
      if (avgDt > 0.026 && quality > 0.62) { quality = Math.max(0.6, quality - 0.14); resize(); }
      perfAcc = 0; perfN = 0; perfT = 0;
    }
    window.__n11.frames = frames;
    requestAnimationFrame(frame);
  }

  function updateInteractive(dt) {
    const c = G.carry;
    if (c) {
      const nx = N.lerp(c.x, c.tx, Math.min(1, dt * 18));
      c.vx = (nx - c.x) / dt;
      c.x = nx;
      c.y = N.lerp(c.y, c.ty, Math.min(1, dt * 18));
      c.c.phase += dt * 1.6;
      // anticipation: a waiting customer reaches out
    }
    const f = G.fly;
    if (f) {
      f.t += dt;
      f.c.phase += dt * 3;
      if (f.t >= f.dur) {
        G.fly = null;
        if (f.target === 'dome') { if (!G.candy) G.candy = f.c; }
        else if (f.target === 'visitor') { if (G.visitor && G.visitor.state === 'wait') G.giveToVisitor(f.c); else if (!G.candy) G.candy = f.c; }
        else if (f.target) {
          const cu = f.target;
          if (G.custs.includes(cu) && cu.state === 'wait') G.giveTo(cu, f.c);
          else if (!G.candy) G.candy = f.c;
        }
      }
    }
  }

  // ---------------- boot ----------------
  N.buildSprites();
  G.init();
  resize();
  window.__n11 = {
    G, N, frames: 0,
    view: () => V,
    toClient: (x, y) => [x * V.scale + V.offX, y * V.scale + V.offY],
    summary: () => ({
      t: +G.t.toFixed(2), tod: +G.tod.toFixed(3), candy: G.candy ? +G.candy.amt.toFixed(3) : null, carry: !!G.carry,
      layers: G.candy ? G.candy.layers.length : 0, served: G.served, rack: G.rack.items.length, flowers: G.flowersTotal,
      clouds: G.clouds.length, cloudsMade: G.cloudsMade, plume: G.plume.puffs.length, custs: G.custs.map((c) => c.key + ':' + c.state),
      stains: G.stainsTotal, puddles: G.puddles.length, charges: Array.from(G.syrup.charges).map((v) => +v.toFixed(2)),
      jars: G.jars.map((j) => +j.fill.toFixed(2)), events: G.ev.count, lamb: G.lamb.emo, specks: G.lamb.specks.length,
      outcomes: Object.keys(G.outcomes).length, parts: G.parts.length, quality, rain: +G.W.rain.toFixed(2),
    }),
  };
  requestAnimationFrame(frame);
})();
