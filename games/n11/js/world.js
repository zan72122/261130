/* わたあめ工場 — world state & simulation */
(function () {
  'use strict';
  const N = window.N11;
  const TAU = N.TAU;
  const A = N.Audio;
  const Ch = N.Chars;
  const L = N.L;

  const G = (N.G = {
    t: 0, tod: 0.2, served: 0, happyCount: 0, negCount: 0,
    lastInput: -99, lastSpinT: -99, lastGiveT: -99, lastJarT: -99,
    flowersTotal: 0, cloudsMade: 0, stainsTotal: 0, tiersSeen: {}, outcomes: {},
    candy: null, carry: null, fly: null, scoop: null, newStickT: 0,
    M: { omega: 0.5, spinVel: 0, gearRot: 0, spinLevel: 0, feed: 0, fastT: 0, lastTier: 0 },
    syrup: { charges: new Float32Array(8), swirl: 0, film: [240, 230, 240], filmA: 0.06, slugs: [], hopperCol: null, hopperT: 0, level: 0.2, splash: 0 },
    jars: L.jars.map((j) => ({ x: j.x, c: j.c, fill: j.c === 3 || j.c === 5 ? 0 : 1, squish: 0, lid: 0, unlocked: !(j.c === 3 || j.c === 5), filling: 0 })),
    rainbowJar: { x: L.rainbowJar.x, c: 7, fill: 0, squish: 0, lid: 0, unlocked: false, filling: 0 },
    bowls: L.bowls.map((b) => ({ x: b.x, y: b.y, kind: b.kind, unlocked: false, pop: 0, squish: 0 })),
    plume: { puffs: [], dirty: true, lastBake: -9 },
    clouds: [], balloons: [], visitor: null,
    parts: [], puddles: [], flowers: [],
    rack: { items: [], dirty: true },
    lamb: null, custs: [], birds: [], butterflies: [], ducks: [], fireflies: [],
    W: { rain: 0, rainTarget: 0, rainEnd: 0, rainbow: 0, rainbowT: 0, wind: 10, gust: 0, rainCloud: null },
    ev: { next: 14, last: {}, count: 0 }, nextCust: 1.0, custSeq: 0,
    tabDecor: [], tabJig: {}, bgFlags: 9,
    night: 0, hint: null, hintNext: 4, shoot: null,
    unlocked: { lav: false, mint: false, sprinkle: false, rainbow: false, star: false },
    stamps: [], // pending stain stamps (applied by renderer)
    rackSlots: [],
  });

  // ---------------- candy model ----------------
  G.mixNow = function () {
    const ch = G.syrup.charges;
    let tot = 0;
    for (let i = 0; i < 8; i++) tot += ch[i];
    const m = new Float32Array(8);
    if (tot < 0.03) { m[0] = 1; return m; }
    for (let i = 0; i < 8; i++) m[i] = ch[i] / tot;
    return m;
  };
  function mixDist(a, b) { let d = 0; for (let i = 0; i < 8; i++) d += Math.abs(a[i] - b[i]); return d; }
  G.newCandy = function (amt) {
    const c = { layers: [], amt: 0, phase: Math.random() * TAU, density: 0, sprinkles: [], star: false, idleT: 0, pop: 0, x: L.dome.x, y: 590 };
    const m = new Float32Array(8); m[0] = 1;
    candyAdd(c, m, amt || 0.18);
    return c;
  };
  function candyAdd(c, mix, amount) {
    const top = c.layers[c.layers.length - 1];
    if (top && mixDist(top.mix, mix) < 0.35) {
      const k = amount / (top.amt + amount);
      for (let i = 0; i < 8; i++) top.mix[i] = top.mix[i] * (1 - k) + mix[i] * k;
      top.amt += amount;
    } else {
      c.layers.push({ mix: Float32Array.from(mix), amt: amount, seed: Math.random() * 1000 });
      if (c.layers.length > 9) {
        const a = c.layers.shift(), b = c.layers[0];
        const k = a.amt / (a.amt + b.amt);
        for (let i = 0; i < 8; i++) b.mix[i] = b.mix[i] * (1 - k) + a.mix[i] * k;
        b.amt += a.amt;
      }
    }
    const old = c.amt;
    c.amt += amount;
    c.density = c.density * (old / c.amt);
  }
  G.candyAdd = candyAdd;
  function candyScale(c, f) {
    for (const l of c.layers) l.amt *= f;
    c.amt *= f;
  }
  G.candyScale = candyScale;
  G.tierOf = function (amt) { return amt < 0.45 ? 0 : amt < 1.2 ? 1 : amt < 2.4 ? 2 : amt < 4.0 ? 3 : 4; };
  G.fracs = function (c) {
    const f = new Float32Array(8);
    if (!c || c.amt <= 0) return f;
    for (const l of c.layers) for (let i = 0; i < 8; i++) f[i] += (l.mix[i] * l.amt) / c.amt;
    return f;
  };
  G.snapshot = function (c) {
    return {
      layers: c.layers.map((l) => ({ mix: Float32Array.from(l.mix), amt: l.amt, seed: l.seed })),
      amt: c.amt, phase: c.phase, density: c.density, sprinkles: c.sprinkles.slice(), star: c.star, idleT: 0, pop: 0,
    };
  };
  // color index at height fraction tt for puff i
  G.colorAt = function (c, tt, i) {
    let acc = 0;
    const tot = c.amt || 1;
    let layer = c.layers[c.layers.length - 1];
    for (const l of c.layers) {
      acc += l.amt / tot;
      if (tt <= acc + 1e-6) { layer = l; break; }
    }
    if (!layer) return 0;
    const h = N.hash(i * 7.31 + layer.seed);
    let s = 0;
    for (let k = 0; k < 8; k++) {
      s += layer.mix[k];
      if (h <= s + 1e-6) {
        if (k === 7) return 1 + (Math.floor(tt * 14 + i * 0.37) % 6);
        return k;
      }
    }
    return 0;
  };

  // ---------------- sky / plume ----------------
  function bez(P, u) {
    const [a, b, c, d] = P, v = 1 - u;
    return [v * v * v * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * c[0] + u * u * u * d[0], v * v * v * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * c[1] + u * u * u * d[1]];
  }
  function plumeAnchor(p) {
    const [x, y] = bez(L.plume, p.u);
    const [x2, y2] = bez(L.plume, Math.min(1, p.u + 0.01));
    const dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy) || 1;
    return [x + (-dy / l) * p.off, y + (dx / l) * p.off];
  }
  G.addPlumePuff = function (ci, instant) {
    const P = G.plume.puffs;
    if (P.length >= 50) {
      let best = 0;
      P.forEach((p, i) => { if (p.u > P[best].u) best = i; });
      const p = P.splice(best, 1)[0];
      G.parts.push({ type: 'drift', x: p.x, y: p.y, vx: 22 + Math.random() * 10, vy: -12, r: p.r, ci: p.ci, v: p.v, rot: p.rot, life: 30, t: 0 });
    }
    const n = P.length;
    const front = Math.min(1, 0.2 + (n / 50) * 0.85);
    const u = Math.min(1, Math.pow(Math.random(), 0.75) * front);
    const width = 26 + 140 * u;
    const p = { u, off: (Math.random() * 2 - 1) * width, r: 28 + 66 * u + Math.random() * 18, ci, v: Math.random() < 0.6 ? 1 : 0, rot: Math.random() * TAU, rs: (Math.random() - 0.5) * 0.05, ph: Math.random() * TAU, grow: instant ? 1 : 0, settled: !!instant };
    const a = plumeAnchor(p);
    p.ax = a[0]; p.ay = a[1];
    if (instant) { p.x = a[0]; p.y = a[1]; } else { p.x = 820 + Math.random() * 30; p.y = 350 + Math.random() * 20; }
    P.push(p);
    G.plume.dirty = true;
  };

  function makeCloud(x, y, puffs, o) {
    o = o || {};
    return { x, y, puffs, vx: o.vx || 0, vy: 0, base: !!o.base, kind: o.kind || 'cotton', alpha: o.alpha || 1, cache: null, dirty: true, bob: Math.random() * TAU, pop: o.pop === undefined ? 1 : o.pop, drip: Math.random() * 2, depth: o.depth || 1, sq: 0, hold: false };
  }
  G.makeCloud = makeCloud;
  G.cloudAddPuff = function (x, y, ci, r) {
    let best = null, bd = 150;
    for (const c of G.clouds) {
      if (c.base || c.kind !== 'cotton' || c.puffs.length > 9) continue;
      const d = N.dist(x, y, c.x, c.y);
      if (d < bd) { bd = d; best = c; }
    }
    r = r || 12 + Math.random() * 8;
    if (best) {
      const dx = N.clamp(x - best.x, -70, 70), dy = N.clamp(y - best.y, -30, 30);
      best.puffs.push([dx, dy, r, ci, Math.random() < 0.5 ? 1 : 0]);
      best.dirty = true;
      best.sq = 0.15;
    } else {
      if (G.clouds.length > 30) {
        // merge into the smallest non-base cloud
        let sm = null;
        for (const c of G.clouds) if (!c.base && c.kind === 'cotton' && (!sm || c.puffs.length < sm.puffs.length)) sm = c;
        if (sm) { sm.puffs.push([N.rand(-40, 40), N.rand(-15, 15), r, ci, 1]); sm.dirty = true; return; }
      }
      G.clouds.push(makeCloud(x, y, [[0, 0, r, ci, 1]], { vx: 0, pop: 0, depth: 0.8 + Math.random() * 0.4 }));
    }
    G.cloudsMade++;
  };

  // ---------------- particles ----------------
  G.part = function (o) {
    if (G.parts.length > 650) {
      const idx = G.parts.findIndex((p) => p.type === 'spark' || p.type === 'wisp');
      if (idx >= 0) G.parts.splice(idx, 1); else return;
    }
    o.t = 0;
    G.parts.push(o);
    return o;
  };
  G.sparkles = function (x, y, n, spread, col) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = (spread || 60) * (0.4 + Math.random());
      G.part({ type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.7 + Math.random() * 0.6, s: 8 + Math.random() * 10, col });
    }
  };
  G.hearts = function (x, y, n) {
    for (let i = 0; i < n; i++) G.part({ type: 'heart', x: x + N.rand(-20, 20), y, vx: N.rand(-30, 30), vy: N.rand(-90, -50), life: 1.4 + Math.random() * 0.6, s: 14 + Math.random() * 10 });
  };
  G.tuft = function (x, y, ci, r, vx, vy) {
    G.part({ type: 'tuft', x, y, vx: vx === undefined ? N.rand(10, 40) : vx, vy: vy === undefined ? N.rand(-60, -30) : vy, r: r || N.rand(5, 10), ci, rot: Math.random() * TAU, life: 9 });
  };
  G.drip = function (x, y, rgb, kind, tx, ty) {
    G.part({ type: 'drip', x, y, vx: 0, vy: 30, rgb, kind: kind || 'syrup', ty: ty !== undefined ? ty : groundTarget(x), life: 8, s: kind === 'water' ? 0.8 : 1.1 });
  };
  function groundTarget(x) {
    const C = L.counter;
    if (x > C.L && x < C.R && Math.random() < 0.45) return C.top + N.rand(-2, 14);
    if (x > C.L - 10 && x < C.R + 10) return N.rand(912, 995);
    return N.rand(700, 995);
  }
  G.groundTarget = groundTarget;

  // ---------------- puddles / stains / flowers ----------------
  G.puddle = function (x, y, rgb, size, kind) {
    const onCounter = y < 800 && x > L.counter.L && x < L.counter.R;
    const blobs = [];
    const nb = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < nb; i++) blobs.push([N.rand(-0.6, 0.6), N.rand(-0.25, 0.25), N.rand(0.5, 0.9)]);
    G.puddles.push({ x, y, r: 2, rmax: size, rgb, kind: kind || 'syrup', t: 0, life: kind === 'water' ? 7 : 14, layer: onCounter ? 'counter' : 'ground', blobs, a: 1 });
    if (G.puddles.length > 40) bakePuddle(G.puddles.shift());
  };
  function bakePuddle(p) {
    G.stamps.push({ kind: 'puddle', layer: p.layer, x: p.x, y: p.y, r: p.r, rgb: p.rgb, a: p.kind === 'water' ? 0.1 : 0.42, blobs: p.blobs });
    G.stainsTotal++;
  }
  G.stamp = function (o) { G.stamps.push(o); };

  G.validFlower = function (x, y) {
    const C = L.counter;
    x = N.clamp(x, 10, 1490);
    if (y < 650) y = 650 + Math.random() * 30;
    if (x > C.L - 12 && x < C.R + 12 && y < 914) y = 914 + Math.random() * 20;
    y = Math.min(y, 998);
    return [x, y];
  };
  G.plantFlower = function (x, y, colIdx, quiet) {
    const [fx, fy] = G.validFlower(x, y);
    let fc;
    if (colIdx === undefined || colIdx === null) fc = Math.floor(Math.random() * 6);
    else fc = [4, 0, 1, 2, 3, 1, 5, 0][colIdx] !== undefined ? [4, 0, 1, 2, 3, 1, 5, 0][colIdx] : 0;
    // map sugar color → flower palette index: 0 white→4,1 pink→0,2 blue→1,3 lav→2,4 yellow→3,5 mint→1,6 peach→5
    const map = [4, 0, 1, 2, 3, 1, 5];
    if (colIdx !== undefined && colIdx !== null && colIdx < 7) fc = map[colIdx];
    const type = Math.floor(Math.random() * 3);
    const depthS = 0.22 + ((fy - 650) / 350) * 0.22;
    G.flowers.push({ x: fx, y: fy, spr: type * 6 + fc, s: depthS * N.rand(0.85, 1.15), grow: 0, born: G.t, sway: Math.random() * TAU });
    G.flowersTotal++;
    if (!quiet && A.can('sprout', 0.12)) A.sfx.sprout(fx);
    G.sparkles(fx, fy - 20, 3, 30);
  };

  // ---------------- rack (display of served candy) ----------------
  (function buildSlots() {
    const s = G.rackSlots;
    for (let i = 0; i < 7; i++) s.push({ x: 334 + i * 31, y: 642, row: 0 });
    for (let i = 0; i < 10; i++) s.push({ x: 998 + i * 34, y: 690, row: 1 });
    for (let i = 0; i < 9; i++) s.push({ x: 990 + i * 37, y: 742, row: 2 });
  })();
  G.rackAdd = function (snap, quiet) {
    const R = G.rack;
    const used = new Set(R.items.map((it) => it.slot));
    let free = [];
    G.rackSlots.forEach((s, i) => { if (!used.has(i)) free.push(i); });
    if (!free.length) {
      const old = R.items.shift();
      const sl = G.rackSlots[old.slot];
      G.part({ type: 'drift', x: sl.x, y: sl.y - 40, vx: N.rand(-10, 10), vy: -40, r: 18, ci: G.colorAt(old.data, 0.6, 3), v: 1, rot: 0, life: 30, t: 0, up: true });
      free = [old.slot];
    }
    const slot = free[Math.floor(Math.random() * free.length)];
    const tier = G.tierOf(snap.amt);
    R.items.push({ data: snap, slot, tier, born: G.t, row: G.rackSlots[slot].row, lumps: Math.max(2, 2 + tier) });
    R.dirty = true;
    if (!quiet) {
      const sl = G.rackSlots[slot];
      G.sparkles(sl.x, sl.y - 40, 8, 50);
      A.chime(A.PENTA[6 + (R.items.length % 4)], 0.05, 0.1);
    }
  };

  // ---------------- lamb ----------------
  G.lamb = { x: L.lamb.x, y: L.lamb.y, face: 1, emo: 'idle', emoT: 0, emoDur: 0, next: null, pose: {}, specks: [], fluff: 1, tapN: 0, tapT: -9, blinkT: 2, look: [0, 0], sleep: false, lastWorry: -99 };
  G.lambEmo = function (emo, dur, sound, next) {
    const lb = G.lamb;
    if (lb.sleep && emo !== 'surprised' && emo !== 'angry') lb.sleep = false;
    lb.emo = emo; lb.emoT = 0; lb.emoDur = dur || 2; lb.next = next || null;
    if (sound !== false) {
      const map = { cheer: 'happy', amazed: 'amazed', worried: 'worried', angry: 'angry', sad: 'sad', dizzy: 'dizzy', shy: 'love', laugh: 'laugh', surprised: 'surprised', sneeze: 'sneeze', love: 'love', grumpy: 'grumpy', yawn: 'sleepy', excited: 'happy', hop: 'happy', nom: 'content' };
      if (emo === 'cheer' || emo === 'hop' || emo === 'excited') A.sfx.mee(1.15);
      else if (map[emo]) A.emo(map[emo], 1.45, lb.x);
    }
  };
  function lambAddSpecks(cols, n) {
    const lb = G.lamb;
    for (let i = 0; i < n; i++) {
      const ci = cols[Math.floor(Math.random() * cols.length)];
      const a = Math.random() * TAU, r = Math.sqrt(Math.random());
      const col = ci === 7 ? N.SUG[1 + Math.floor(Math.random() * 6)].lo : N.SUG[ci].lo;
      lb.specks.push({ x: Math.cos(a) * r * 34, y: -34 + Math.sin(a) * r * 24, r: 1.6 + Math.random() * 1.8, c: col });
    }
    if (lb.specks.length > 160) lb.specks.splice(0, lb.specks.length - 160);
  }
  G.lambAddSpecks = lambAddSpecks;

  // ---------------- customers ----------------
  const POOL0 = ['bunny', 'bear', 'cat', 'penguin', 'frog', 'chick'];
  function speciesPool() {
    const p = POOL0.slice();
    if (G.served >= 2) p.push('pig', 'mouse');
    if (G.served >= 3) p.push('elephant');
    if (G.served >= 4) p.push('fox');
    if (G.served >= 5) p.push('panda', 'panda');
    if (G.unlocked.rainbow) p.push('squirrel', 'squirrel');
    return p;
  }
  G.spawnCustomer = function (spotIdx, key) {
    const spot = L.spots[spotIdx];
    if (!key) {
      const present = new Set(G.custs.map((c) => c.key));
      const pool = speciesPool().filter((k) => !present.has(k));
      key = N.pick(pool.length ? pool : POOL0);
    }
    const sp = Ch.SPECIES[key];
    let tier = sp.want;
    if (!sp.loveBig && !sp.fearBig && Math.random() < 0.35) tier = N.clamp(tier + (Math.random() < 0.5 ? -1 : 1), 1, 4);
    const cu = {
      id: ++G.custSeq, key, sp, s: sp.s * 1.18, x: spot.from, y: spot.y, spot: spotIdx, face: spotIdx === 0 ? 1 : -1,
      state: 'enter', st: 0, emo: 'walk', emoT: 0, after: null, pose: {}, wish: { fav: sp.fav, tier }, asks: 0, hold: null,
      bubbleT: 0, waitT: 0, umbrella: null, blinkT: Math.random() * 3, look: [0, 0], petals: 0, greetN: 0, flowerT: 0, gaveFlower: 0,
    };
    G.custs.push(cu);
    return cu;
  };
  G.custCenter = function (cu) { return [cu.x, cu.y - 95 * cu.s]; };

  function evalReaction(cu, c) {
    const sp = cu.sp;
    const tier = G.tierOf(c.amt);
    const fr = G.fracs(c);
    const want = cu.wish.tier;
    let distinct = 0;
    for (let i = 1; i < 8; i++) if (fr[i] > 0.12) distinct++;
    let colorScore;
    if (sp.fav === 'mix') colorScore = distinct >= 3 ? 1 : distinct === 2 ? 0.45 : 0;
    else if (sp.fav === 'rainbow') colorScore = fr[7] > 0.2 ? 1 : distinct >= 4 ? 0.7 : 0.1;
    else if (!sp.fav.length) colorScore = 0.6;
    else if (sp.mixWant) colorScore = sp.fav.reduce((a, f) => a + (fr[f] > 0.15 ? 0.5 : 0), 0);
    else colorScore = sp.fav.reduce((a, f) => a + fr[f], 0);
    const dislike = sp.dislike ? sp.dislike.reduce((a, f) => a + fr[f], 0) : 0;
    const diff = tier - want;
    let emo, after = null;
    if (sp.fearBig && tier >= 4) { emo = 'scared'; after = 'sad'; }
    else if (tier === 0 && want > 0) emo = 'sad';
    else if (dislike > 0.45) emo = 'grumpy';
    else if (sp.loveBig && tier >= 4) emo = 'ecstatic';
    else if (colorScore >= 0.7 && Math.abs(diff) <= 1) emo = c.sprinkles.length > 0 || diff === 0 ? 'ecstatic' : 'happy';
    else if (diff <= -2) emo = 'sad';
    else if (diff >= 2) { emo = 'surprised'; after = colorScore >= 0.5 ? 'happy' : 'content'; }
    else if (colorScore >= 0.4) emo = 'happy';
    else if (colorScore < 0.15 && sp.fav.length) { emo = 'puzzled'; after = 'content'; }
    else emo = 'content';
    if (c.density > 0.65 && (emo === 'happy' || emo === 'content')) { emo = 'puzzled'; after = 'content'; }
    if (emo === 'happy' && c.sprinkles.length > 4) emo = 'love';
    if (c.star && G.night > 0.4 && emo !== 'sad' && emo !== 'grumpy' && emo !== 'scared') { emo = 'amazed'; after = 'love'; }
    if (fr[7] > 0.3 && emo === 'content') emo = 'amazed';
    return { emo, after, neg: emo === 'sad' || emo === 'grumpy' || emo === 'scared', tier, colorScore };
  }
  G.evalReaction = evalReaction;

  G.giveTo = function (cu, c) {
    const r = evalReaction(cu, c);
    cu.hold = c;
    cu.state = 'react'; cu.st = 0;
    cu.emo = r.emo; cu.emoT = 0; cu.after = r.after; cu.neg = r.neg;
    cu.bubbleT = 0;
    const p = cu.sp.pitch;
    const snd = { ecstatic: 'ecstatic', happy: 'happy', love: 'love', content: 'content', surprised: 'surprised', scared: 'scared', sad: 'sad', grumpy: 'grumpy', puzzled: 'puzzled', amazed: 'amazed' }[r.emo];
    A.emo(snd, p, cu.x);
    A.sfx.pon(cu.x, 1.1);
    const key = cu.key + ':' + r.emo + ':' + r.tier + ':' + (c.sprinkles.length ? 's' : '') + (c.star ? '*' : '');
    G.outcomes[key] = (G.outcomes[key] || 0) + 1;
    G.served++;
    G.lastGiveT = G.t;
    if (!r.neg) G.happyCount++; else G.negCount++;
    G.rackAdd(G.snapshot(c));
    // bg balloon in candy colors
    if (G.balloons.length < 9) {
      const fr = G.fracs(c);
      const cols = [];
      for (let i = 1; i < 8; i++) if (fr[i] > 0.1) cols.push(i === 7 ? 1 + Math.floor(Math.random() * 6) : i);
      while (cols.length < 2) cols.push(N.pick([1, 2, 3, 4, 5]));
      G.balloons.push({ x: -60, y: N.rand(200, 360), r: N.rand(10, 18), cols, ph: Math.random() * TAU, vx: N.rand(4, 9) });
    }
    const [hx, hy] = G.custCenter(cu);
    if (r.emo === 'ecstatic' || r.emo === 'love' || r.emo === 'amazed') {
      G.hearts(hx, hy - 60, r.emo === 'love' ? 6 : 4);
      G.sparkles(hx, hy - 40, 14, 90);
      const fr = G.fracs(c);
      for (let i = 0; i < 5; i++) {
        const ci = pickColor(fr);
        setTimeoutG(0.3 + i * 0.25, () => G.plantFlower(cu.x + N.rand(-90, 90), cu.y + N.rand(-10, 16), ci));
      }
      if (cu.key === 'elephant') cu.spray = 2.2;
      if (G.butterflies.length < 10) spawnButterfly(cu.x, cu.y - 120);
      G.lambEmo('cheer', 1.8);
    } else if (r.emo === 'happy' || r.emo === 'content') {
      G.sparkles(hx, hy - 40, 8, 60);
      const fr = G.fracs(c);
      for (let i = 0; i < 3; i++) setTimeoutG(0.4 + i * 0.3, () => G.plantFlower(cu.x + N.rand(-70, 70), cu.y + N.rand(-10, 16), pickColor(fr)));
      G.lambEmo('hop', 1.4);
    } else if (r.emo === 'surprised' || r.emo === 'scared') {
      G.part({ type: 'burst', x: hx, y: hy - 30, life: 0.6 });
      G.lambEmo('surprised', 1.2, true, 'laugh');
    } else if (r.neg) {
      G.lambEmo('worried', 2.2);
    } else {
      G.lambEmo('shy', 1.5, false);
    }
    G.newStickT = 0.9;
    G.candy = null;
    unlockCheck();
  };
  function pickColor(fr) {
    let h = Math.random(), s = 0;
    for (let i = 0; i < 8; i++) { s += fr[i]; if (h <= s) return i === 7 ? 1 + Math.floor(Math.random() * 6) : i; }
    return 0;
  }
  G.pickColor = pickColor;

  // tiny timer helper
  const timers = [];
  function setTimeoutG(dt, fn) { timers.push({ t: G.t + dt, fn }); }
  G.later = setTimeoutG;

  // ---------------- unlocks & events ----------------
  function fillJarEvent(jar) {
    if (jar.unlocked) return;
    jar.unlocked = true;
    jar.filling = 1;
    // little sugar cloud rains into the jar
    const c = makeCloud(jar.x, 560, [[-14, 0, 14, jar.c === 7 ? 1 : jar.c, 1], [12, -4, 13, jar.c === 7 ? 2 : jar.c, 0], [0, -12, 12, jar.c === 7 ? 4 : jar.c, 1]], { kind: 'helper', pop: 0 });
    c.life = 4.5; c.jar = jar;
    G.clouds.push(c);
    A.arp(3, 5, 1, 0.05, 0.1);
  }
  function unlockCheck() {
    const U = G.unlocked;
    if (!U.lav && G.served >= 1) { U.lav = true; setTimeoutG(1.5, () => fillJarEvent(G.jars[2])); }
    if (!U.sprinkle && G.served >= 2) { U.sprinkle = true; setTimeoutG(2.5, () => { G.bowls[0].unlocked = true; G.bowls[0].pop = 0; G.sparkles(G.bowls[0].x, G.bowls[0].y - 10, 14, 70); A.arp(4, 4, 1, 0.05); }); }
    if (!U.mint && G.served >= 3) { U.mint = true; setTimeoutG(1.5, () => fillJarEvent(G.jars[4])); }
    if (!U.rainbow && G.served >= 5) { U.rainbow = true; setTimeoutG(2, () => fillJarEvent(G.rainbowJar)); }
    if (!U.star && G.served >= 8) unlockStar();
    G.bgFlags = Math.min(80, 9 + G.served * 6);
  }
  G.unlockCheck = unlockCheck;
  function unlockStar() {
    if (G.unlocked.star) return;
    G.unlocked.star = true;
    G.bowls[1].unlocked = true;
    G.bowls[1].pop = 0;
    G.sparkles(G.bowls[1].x, G.bowls[1].y - 10, 18, 80, 'gold');
    A.arp(5, 5, 1, 0.06, 0.08);
  }
  G.unlockStar = unlockStar;

  function spawnButterfly(x, y) {
    G.butterflies.push({ x: x === undefined ? N.rand(0, 1500) : x, y: y === undefined ? N.rand(700, 950) : y, tx: 0, ty: 0, col: N.pick(N.FLOWERCOL.slice(0, 4).concat(['#ffd6e8'])), seed: Math.random() * 10, t: 0, retarget: 0, life: N.rand(40, 70), up: 0 });
  }
  G.spawnButterfly = spawnButterfly;

  const EVENTS = {
    gust: { w: 3, cd: 22, ok: () => true, run: () => { G.W.gust = 1; A.sfx.whoosh(200); A.bed('wind', 0.05, 500); G.later(2.5, () => A.bed('wind', 0, 300)); for (let i = 0; i < 10; i++) G.part({ type: 'petal', x: -20, y: N.rand(500, 950), vx: N.rand(160, 260), vy: N.rand(-30, 20), col: N.pick(N.FLOWERCOL), rot: 0, life: 9 }); if (!G.lamb.sleep) G.lambEmo(Math.random() < 0.5 ? 'surprised' : 'sneeze', 1.2); } },
    bird: { w: 3, cd: 28, ok: () => G.t > 18 && G.birds.length < 2, run: () => spawnBird() },
    rain: { w: 2.2, cd: 120, ok: () => G.t > 70 && G.W.rain < 0.05, run: () => startRain() },
    ducks: { w: 2, cd: 55, ok: () => G.t > 35 && !G.ducks.length, run: () => spawnDucks() },
    balloon: { w: 2, cd: 60, ok: () => G.served >= 2 && !G.visitor, run: () => spawnVisitor() },
    snow: { w: 1, cd: 90, ok: () => G.t > 100, run: () => { G.W.snow = 10; A.arp(2, 6, 1, 0.04, 0.15); } },
    butter: { w: 1.5, cd: 35, ok: () => G.night < 0.4, run: () => { for (let i = 0; i < 3; i++) spawnButterfly(N.rand(-40, 0), N.rand(650, 900)); } },
    nap: { w: 1, cd: 60, ok: () => !G.lamb.sleep && G.t - G.lastInput > 12, run: () => { G.lambEmo('yawn', 1.6, true); G.later(1.6, () => { G.lamb.sleep = true; G.lamb.emo = 'sleep'; }); } },
    shoot: { w: 5, cd: 14, ok: () => G.night > 0.55 && !G.shoot, run: () => { G.shoot = { x: N.rand(100, 600), y: N.rand(20, 80), vx: 260, vy: 90, t: 0 }; } },
  };
  G.EVENTS = EVENTS;
  G.runEvent = function (name) {
    const e = EVENTS[name];
    if (!e) return;
    G.ev.last[name] = G.t;
    G.ev.count++;
    e.run();
  };
  function scheduleEvents() {
    if (G.t < G.ev.next) return;
    const avail = [];
    let tw = 0;
    for (const k in EVENTS) {
      const e = EVENTS[k];
      const last = G.ev.last[k] === undefined ? -999 : G.ev.last[k];
      if (G.t - last < e.cd || !e.ok()) continue;
      avail.push([k, e.w]);
      tw += e.w;
    }
    if (avail.length) {
      let r = Math.random() * tw;
      for (const [k, w] of avail) { r -= w; if (r <= 0) { G.runEvent(k); break; } }
    }
    G.ev.next = G.t + N.rand(11, 19);
  }

  function spawnBird() {
    const targets = G.rack.items.length ? G.rack.items : null;
    const steal = targets && Math.random() < 0.7;
    let tx, ty, item = null;
    if (steal) {
      item = N.pick(targets);
      const sl = G.rackSlots[item.slot];
      tx = sl.x + 8; ty = sl.y - 44 - item.lumps * 14;
    } else {
      tx = N.rand(360, 960); ty = 96;
    }
    G.birds.push({ x: -40, y: N.rand(80, 200), face: 1, s: 1.2, col: N.pick(['#a9c6f1', '#f4b6cf', '#c8b4ee', '#f6d38a']), state: 'in', tx, ty, item, t: 0, seed: Math.random() * 9, flying: true, carry: null });
    A.sfx.chirp(100);
  }
  G.spawnBird = spawnBird;

  function startRain() {
    const W = G.W;
    W.rainTarget = 1;
    W.rainEnd = G.t + 20;
    const rc = makeCloud(-260, 110, [[-120, 10, 52, 'rain', 0], [-50, -14, 62, 'rain', 1], [30, -24, 64, 'rain', 0], [110, -4, 56, 'rain', 1], [180, 16, 44, 'rain', 0], [-10, 26, 54, 'rain', 0], [80, 30, 48, 'rain', 0]], { kind: 'rain', vx: 0, depth: 1 });
    rc.tx = 600;
    G.clouds.push(rc);
    W.rainCloud = rc;
    A.sfx.thunderSoft();
    G.lambEmo('surprised', 1.0, true, 'excited');
    G.custs.forEach((c) => { c.umbrella = N.pick(['#f7b2d0', '#a7c5f2', '#c5afee', '#ade5ca', '#fbe099']); });
  }
  G.startRain = startRain;

  function spawnDucks() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < 3; i++) G.ducks.push({ x: dir > 0 ? -60 - i * 46 : 1560 + i * 46, y: 948 + i * 3, dir, i, t: Math.random(), stop: 0, hop: 0, stepAcc: 0, foot: 0 });
    A.sfx.quack(dir > 0 ? 0 : 1500);
  }
  G.spawnDucks = spawnDucks;

  function spawnVisitor() {
    const keys = ['bunny', 'bear', 'cat', 'pig'];
    const key = N.pick(keys);
    const sp = Ch.SPECIES[key];
    G.visitor = { x: -120, y: 150, tx: 250, ty: 262, state: 'in', st: 0, key, sp, wish: { fav: sp.fav, tier: 3 }, emo: 'want', emoT: 0, hold: null, r: 46, cols: [N.pick([1, 3]), 0, N.pick([2, 5])], bubbleT: 4, pose: {}, face: 1 };
    A.sfx.fuwa(200, 0.7);
  }
  G.spawnVisitor = spawnVisitor;

  // ---------------- init ----------------
  G.init = function () {
    G.candy = G.newCandy(0.3);
    { const m = new Float32Array(8); m[1] = 1; G.candyAdd(G.candy, m, 0.45); }
    { const m = new Float32Array(8); m[2] = 1; G.candyAdd(G.candy, m, 0.35); }
    { const m = new Float32Array(8); m[1] = 0.5; m[2] = 0.5; G.candyAdd(G.candy, m, 0.2); }
    // initial plume (smaller than concept: grows with play)
    const pc = [1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3, 2, 1, 2];
    for (let i = 0; i < 28; i++) G.addPlumePuff(pc[i], true);
    // base clouds
    G.clouds.push(makeCloud(140, 118, [[-120, 22, 46, 'rose', 0], [-60, -12, 58, 1, 1], [10, -34, 62, 'rose', 0], [84, -6, 56, 1, 1], [150, 26, 42, 'rose', 0], [-24, 38, 50, 0, 0], [62, 44, 44, 'rose', 0], [-150, 50, 32, 1, 0]], { base: true, vx: 3, depth: 0.6 }));
    G.clouds.push(makeCloud(470, 66, [[-70, 10, 34, 0, 0], [-20, -12, 42, 3, 1], [40, -6, 40, 0, 0], [90, 14, 30, 'lilac', 0], [10, 22, 36, 0, 0]], { base: true, vx: 4, depth: 0.7 }));
    G.clouds.push(makeCloud(-40, 286, [[-30, 10, 34, 'rose', 0], [30, 0, 38, 1, 1], [90, 16, 30, 'rose', 0], [0, 30, 30, 0, 0]], { base: true, vx: 3.5, depth: 0.5 }));
    G.clouds.push(makeCloud(1330, 250, [[-60, 20, 44, 'rose', 0], [0, -10, 52, 1, 1], [70, 10, 46, 'rose', 0], [20, 40, 40, 0, 0]], { base: true, vx: 2.5, depth: 0.6 }));
    G.clouds.push(makeCloud(1050, 50, [[-40, 0, 30, 0, 0], [10, -8, 36, 2, 1], [60, 4, 30, 'lilac', 0]], { base: true, vx: 3, depth: 0.6 }));
    // balloons (concept has several in the distance)
    G.balloons.push({ x: 180, y: 262, r: 22, cols: [1, 4, 2], ph: 0, vx: 2 });
    G.balloons.push({ x: 250, y: 318, r: 14, cols: [5, 1, 3], ph: 1, vx: 2.5 });
    G.balloons.push({ x: 310, y: 362, r: 10, cols: [2, 4, 1], ph: 2, vx: 3 });
    // a couple of minis on the rack (unfinished look)
    const m1 = G.newCandy(0.9); m1.layers[0].mix.fill(0); m1.layers[0].mix[1] = 1;
    const m2 = G.newCandy(1.3); m2.layers[0].mix.fill(0); m2.layers[0].mix[2] = 1;
    G.rackAdd(G.snapshot(m1), true);
    G.rackAdd(G.snapshot(m2), true);
    // a few starting flowers
    for (let i = 0; i < 6; i++) G.plantFlower(N.pick([N.rand(20, 200), N.rand(1340, 1480)]), N.rand(700, 990), null, true);
    G.flowers.forEach((f) => { f.grow = 1; f.born = -100; });
  };

  // ---------------- per-frame update ----------------
  const KEYS = [
    [0.0, '#bdb4e4', '#f3c8dc', '#fcdacd', [255, 190, 200, 0.1], 0.1, 0.45, 0.25],
    [0.1, '#c4d2f3', '#f0d8eb', '#fdebe2', [255, 230, 215, 0.04], 0.0, 0.0, 0.0],
    [0.45, '#c6d5f5', '#f1daee', '#fdefe8', [255, 255, 255, 0], 0.0, 0.0, 0.0],
    [0.56, '#d2caee', '#f8d4d3', '#fde1c0', [255, 200, 140, 0.1], 0.02, 0.1, 0.0],
    [0.66, '#b5abe1', '#f2b4cc', '#fbc9ad', [255, 150, 170, 0.12], 0.08, 0.5, 0.1],
    [0.76, '#6e6dab', '#a68fc7', '#e4b0c7', [130, 110, 200, 0.1], 0.26, 1, 1],
    [0.88, '#7571b1', '#ad96cb', '#eabbca', [130, 110, 200, 0.08], 0.22, 1, 0.9],
    [1.0, '#bdb4e4', '#f3c8dc', '#fcdacd', [255, 190, 200, 0.1], 0.1, 0.45, 0.25],
  ].map((k) => ({ t: k[0], top: N.hex(k[1]), mid: N.hex(k[2]), bot: N.hex(k[3]), tint: k[4], dark: k[5], glow: k[6], star: k[7] }));
  function lightAt(tod) {
    let i = 0;
    while (i < KEYS.length - 2 && tod > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const u = N.smooth((tod - a.t) / (b.t - a.t));
    return {
      top: N.mixc(a.top, b.top, u), mid: N.mixc(a.mid, b.mid, u), bot: N.mixc(a.bot, b.bot, u),
      tint: [N.lerp(a.tint[0], b.tint[0], u), N.lerp(a.tint[1], b.tint[1], u), N.lerp(a.tint[2], b.tint[2], u), N.lerp(a.tint[3], b.tint[3], u)],
      dark: N.lerp(a.dark, b.dark, u), glow: N.lerp(a.glow, b.glow, u), star: N.lerp(a.star, b.star, u),
    };
  }

  G.update = function (dt) {
    G.t += dt;
    G.tod = (G.tod + dt / 200) % 1;
    G.light = lightAt(G.tod);
    const W = G.W;
    // light changes slightly darker during rain
    G.night = N.clamp(G.light.dark / 0.26, 0, 1);
    for (let i = timers.length - 1; i >= 0; i--) if (G.t >= timers[i].t) { const f = timers[i].fn; timers.splice(i, 1); f(); }
    updateWeather(dt);
    updateMachine(dt);
    updatePlume(dt);
    updateClouds(dt);
    updateBalloons(dt);
    updateParticles(dt);
    updatePuddles(dt);
    updateFlowers(dt);
    updateLamb(dt);
    updateCustomers(dt);
    updateVisitor(dt);
    updateBirds(dt);
    updateButterflies(dt);
    updateDucks(dt);
    updateJars(dt);
    updateShoot(dt);
    scheduleEvents();
    updateHints(dt);
    A.update(dt, G.night, G.M.spinLevel);
    A.bed('rain', W.rain * 0.07, 1400);
  };

  function updateWeather(dt) {
    const W = G.W;
    W.gust = Math.max(0, W.gust - dt * 0.35);
    W.wind = 9 + Math.sin(G.t * 0.07) * 4 + W.gust * 70;
    if (W.rainTarget > 0 && G.t > W.rainEnd) {
      W.rainTarget = 0;
      if (W.rainCloud) W.rainCloud.tx = 1900;
      W.rainbowT = G.t + 2;
      G.later(3, () => { G.lambEmo('amazed', 2.2); A.arp(2, 7, 1, 0.05, 0.12); });
      G.custs.forEach((c) => (c.umbrella = null));
    }
    W.rain = N.lerp(W.rain, W.rainTarget, dt * (W.rainTarget ? 0.6 : 0.4));
    if (W.rainbowT && G.t > W.rainbowT) W.rainbow = Math.min(1, W.rainbow + dt * 0.4);
    if (W.rainbowT && G.t > W.rainbowT + 40) { W.rainbow = Math.max(0, W.rainbow - dt * 0.05); if (W.rainbow <= 0) W.rainbowT = 0; }
    // rain drops
    if (W.rain > 0.05) {
      const n = W.rain * 130 * dt;
      for (let i = 0; i < n; i++) {
        G.part({ type: 'rain', x: N.rand(-100, 1550), y: N.rand(-40, 0), vx: 40 + W.wind * 2, vy: N.rand(700, 820), life: 2, ty: N.rand(650, 1000) });
      }
      // cotton clouds drip syrup
      for (const c of G.clouds) {
        if (c.kind !== 'cotton' || c.base) continue;
        c.drip -= dt * W.rain;
        if (c.drip <= 0) {
          c.drip = N.rand(0.7, 1.6);
          const p = N.pick(c.puffs);
          const ci = typeof p[3] === 'number' ? p[3] : 1;
          G.drip(c.x + p[0] + N.rand(-8, 8), c.y + p[1] + p[2] * 0.6, N.SUGRGB[ci].base, 'syrup');
          if (c.puffs.length > 1 && Math.random() < 0.25) {
            p[2] *= 0.94; c.dirty = true;
          }
        }
      }
      // the plume melts a little too
      if (Math.random() < dt * W.rain * 1.6) {
        const P = G.plume.puffs;
        if (P.length) {
          const p = N.pick(P);
          G.drip(p.x + N.rand(-p.r * 0.5, p.r * 0.5), p.y + p.r * 0.7, N.SUGRGB[p.ci].base, 'syrup');
        }
      }
    }
    if (W.snow > 0) {
      W.snow -= dt;
      if (Math.random() < dt * 30) G.part({ type: 'snow', x: N.rand(0, 1500), y: -10, vx: N.rand(-10, 10), vy: N.rand(40, 70), col: N.pick(['#ffffff', '#fde2ef', '#e6effd', '#fff6c8']), life: 20, ty: N.rand(700, 995), ph: Math.random() * TAU });
    }
  }

  function updateMachine(dt) {
    const M = G.M;
    const c = G.candy;
    M.spinVel *= Math.pow(0.02, dt);
    const target = Math.max(0.55, Math.abs(M.spinVel));
    M.omega = N.lerp(M.omega, target * Math.sign(M.spinVel || 1), Math.min(1, dt * 6));
    M.spinLevel = Math.abs(M.spinVel);
    M.gearRot += M.omega * dt;
    G.syrup.swirl += (1 + M.spinLevel) * dt;
    if (M.spinLevel > 9) M.fastT += dt; else M.fastT = Math.max(0, M.fastT - dt * 2);
    if (M.fastT > 4 && G.lamb.emo !== 'dizzy') { G.lambEmo('dizzy', 2.4, true, 'laugh'); M.fastT = -3; }
    if (G.newStickT > 0) {
      G.newStickT -= dt;
      if (G.newStickT <= 0 && !G.candy && !G.carry && !G.fly) {
        G.candy = G.newCandy(0.12);
        G.candy.pop = 1;
        A.sfx.pon(715, 1.3);
      }
    }
    if (!c) return;
    c.phase += M.omega * dt;
    c.pop = Math.max(0, c.pop - dt * 2.5);
    c.idleT += dt;
    // idle: machine keeps turning softly and produces faint floss into the plume
    if (M.spinLevel < 1) {
      M.feed += dt * 0.03;
      if (c.idleT > 6 && c.amt > 0.25) {
        const f = 1 - 0.011 * dt;
        candyScale(c, f);
        c.density = Math.min(1, c.density + dt * 0.018);
      }
    }
    // wind teases fluff off the edges
    const windy = 0.05 + G.W.gust * 2.5 + (c.amt > 2 ? 0.15 : 0);
    if (c.amt > 0.6 && Math.random() < dt * windy) {
      const ci = G.colorAt(c, N.rand(0.4, 1), Math.floor(Math.random() * 50));
      const geoR = 20 + 82 * Math.sqrt(c.amt / 6);
      G.tuft(L.dome.x + N.rand(-geoR, geoR) * 0.6, 470 - N.rand(0, 80), ci, N.rand(5, 9), N.rand(20, 60), N.rand(-110, -70));
      candyScale(c, 1 - 0.02 / c.amt);
    }
    if (M.feed > 1) { M.feed = 0; G.part({ type: 'wisp', x: 760, y: 320, vx: 40, vy: -30, ci: G.colorAt(c, 0.9, 3), life: 3.5, toPlume: true, r: 14 }); }
    const tier = G.tierOf(c.amt);
    if (tier !== M.lastTier) {
      if (tier > M.lastTier) {
        A.arp(2 + tier * 1, 3, 1, 0.055, 0.08);
        if (tier >= 2) G.lambEmo(tier >= 4 ? 'amazed' : 'cheer', 1.4);
        G.tiersSeen[tier] = true;
      }
      M.lastTier = tier;
    }
    if (c.idleT > 16 && c.amt > 1.6 && G.t - G.lamb.lastWorry > 25) { G.lamb.lastWorry = G.t; G.lambEmo('worried', 2); }
  }

  G.spinInput = function (dTheta, dt) {
    const c = G.candy;
    const M = G.M;
    const v = dTheta / Math.max(dt, 1 / 120);
    M.spinVel = N.lerp(M.spinVel, v, 0.35);
    G.lastSpinT = G.t;
    if (!c) return;
    c.idleT = 0;
    const grow = Math.abs(dTheta) * 0.075;
    const mix = G.mixNow();
    // consume charges
    const ch = G.syrup.charges;
    let tot = 0;
    for (let i = 0; i < 8; i++) tot += ch[i];
    if (tot > 0.03) for (let i = 0; i < 8; i++) ch[i] = Math.max(0, ch[i] - (grow * (ch[i] / tot)) / 1.3);
    if (c.amt < 6.2) candyAdd(c, mix, grow);
    else {
      // overflow → billow out of the dome into the plume
      M.feed += grow * 4;
      if (M.feed > 1) {
        M.feed = 0;
        const ci = G.colorAt(c, N.rand(0.6, 1), Math.floor(Math.random() * 99));
        G.part({ type: 'wisp', x: 800, y: 330, vx: 80, vy: -60, ci, life: 2.5, toPlume: true, r: 26 });
        if (A.can('overflow', 0.6)) { A.sfx.fuwa(820, 0.8); }
        if (G.lamb.emo !== 'amazed' && Math.random() < 0.1) G.lambEmo('amazed', 1.6);
      }
    }
    if (Math.random() < Math.abs(dTheta) * 0.25) {
      // stray sugar sparkles from the spinner
      G.part({ type: 'spark', x: L.dome.x + N.rand(-120, 120), y: N.rand(380, 600), vx: N.rand(-20, 20), vy: N.rand(-30, -5), life: 0.8, s: 6 + Math.random() * 6 });
    }
    if (A.can('fluff', 0.35) && Math.abs(dTheta) > 0.05) A.sfx.fuwa(715, 0.9 + Math.min(1, c.amt / 6) * 0.6);
  };

  function updatePlume(dt) {
    const P = G.plume.puffs;
    for (const p of P) {
      p.rot += p.rs * dt;
      if (!p.settled) {
        p.grow = Math.min(1, p.grow + dt * 0.8);
        p.x = N.lerp(p.x, p.ax, Math.min(1, dt * 1.6));
        p.y = N.lerp(p.y, p.ay, Math.min(1, dt * 1.6));
        if (p.grow >= 1 && N.dist(p.x, p.y, p.ax, p.ay) < 2) { p.settled = true; p.x = p.ax; p.y = p.ay; G.plume.dirty = true; }
      }
    }
    if (G.t - G.plume.lastBake > 1.4) G.plume.dirty = true;
    // flow wisps along the plume
    if (Math.random() < dt * (1.2 + G.M.spinLevel * 0.3)) {
      const u0 = Math.random() * 0.3;
      const [x, y] = bez(L.plume, u0);
      G.part({ type: 'flow', u: u0, x, y, ci: N.pick([1, 2, 3, 0]), life: 6, r: N.rand(8, 16), off: N.rand(-30, 30) });
    }
    // glitter around plume (concept sparkles)
    if (Math.random() < dt * 4) {
      const p = N.pick(P);
      if (p) G.part({ type: 'spark', x: p.x + N.rand(-p.r, p.r) * 1.3, y: p.y + N.rand(-p.r, p.r), vx: N.rand(-8, 8), vy: N.rand(-12, 4), life: 1.2 + Math.random(), s: 5 + Math.random() * 7, col: Math.random() < 0.3 ? 'pastel' : null });
    }
  }
  G.bez = bez;

  function updateClouds(dt) {
    const W = G.W;
    for (let i = G.clouds.length - 1; i >= 0; i--) {
      const c = G.clouds[i];
      c.pop = Math.min(1, c.pop + dt * 1.5);
      c.sq = Math.max(0, c.sq - dt * 0.8);
      if (c.kind === 'helper') {
        c.life -= dt;
        if (c.jar) {
          c.jar.fill = Math.min(1, c.jar.fill + dt * 0.3);
          if (Math.random() < dt * 25) G.part({ type: 'sugar', x: c.x + N.rand(-16, 16), y: c.y + 12, vx: 0, vy: 60, col: c.jar.c === 7 ? N.SUG[1 + Math.floor(Math.random() * 6)].lo : N.SUG[c.jar.c].lo, life: 1.5, ty: 668 });
          if (A.can('fillpour', 0.25)) A.sfx.pour(c.x);
        }
        if (c.life <= 0) { c.vy = -60; c.alpha -= dt; if (c.alpha <= 0) { G.clouds.splice(i, 1); if (c.jar) c.jar.filling = 0; } }
        c.y += (c.vy || 0) * dt;
        continue;
      }
      if (c.kind === 'rain') {
        c.x = N.lerp(c.x, c.tx, dt * 0.25);
        if (c.tx > 1500 && c.x > 1750) { G.clouds.splice(i, 1); if (W.rainCloud === c) W.rainCloud = null; }
        continue;
      }
      if (c.hold) continue;
      const wv = (W.wind * 0.35 + c.vx) * (c.depth || 1);
      c.x += wv * dt + (c.fx || 0) * dt;
      c.y += (c.fy || 0) * dt;
      c.fx = (c.fx || 0) * Math.pow(0.3, dt);
      c.fy = (c.fy || 0) * Math.pow(0.3, dt);
      if (!c.base) c.y = N.clamp(c.y, 20, 400);
      if (c.x > 1780) c.x = -280;
      if (c.x < -300) c.x = 1760;
    }
  }

  function updateBalloons(dt) {
    for (const b of G.balloons) {
      b.x += (b.vx * 0.5 + G.W.wind * 0.1) * dt;
      b.ph += dt;
      if (b.x > 1600) { b.x = -60; b.y = N.rand(200, 370); }
    }
  }

  function updateParticles(dt) {
    const W = G.W;
    const P = G.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.t += dt;
      let dead = p.t > p.life;
      switch (p.type) {
        case 'tuft':
          p.vx += (W.wind * 1.2 - p.vx) * dt * 0.5;
          p.vy += (-40 - p.vy) * dt * 0.6;
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt;
          if (p.y < 150 || (p.x > 1120 && p.y < 380) || p.x > 1500) { G.cloudAddPuff(p.x, Math.max(60, p.y), p.ci, p.r * 1.6); dead = true; }
          break;
        case 'wisp':
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.toPlume && p.t > p.life * 0.6) { G.addPlumePuff(p.ci); dead = true; }
          break;
        case 'flow': {
          p.u += dt * 0.12;
          const [x, y] = bez(L.plume, Math.min(1, p.u));
          p.x = x + p.off * p.u; p.y = y + p.off * 0.5;
          if (p.u > 1) dead = true;
          break;
        }
        case 'drift':
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 0.05;
          if (p.y < -120 || p.x > 1650) {
            const nc = G.makeCloud(-200, N.rand(60, 300), [[0, 0, p.r * 0.7, p.ci, p.v], [p.r * 0.6, 8, p.r * 0.5, p.ci, 0]], { vx: N.rand(2, 5), depth: 0.8, pop: 0 });
            G.clouds.push(nc);
            G.cloudsMade++;
            dead = true;
          }
          break;
        case 'spark': case 'heart': case 'note':
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= Math.pow(0.3, dt); p.vy *= Math.pow(0.4, dt);
          if (p.type === 'heart') p.vy -= 10 * dt;
          break;
        case 'steam':
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= Math.pow(0.5, dt);
          break;
        case 'sugar': case 'sprinkle':
          p.vy += 600 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.y >= p.ty) {
            if (p.stamp) G.stamp({ kind: 'dot', layer: p.ty < 800 ? 'counter' : 'ground', x: p.x, y: p.ty, rgb: p.rgb, len: p.type === 'sprinkle' ? 3.5 : 1.6 });
            dead = true;
          }
          break;
        case 'drip':
          p.vy += 500 * dt;
          p.x += (W.wind * 0.4) * dt;
          p.y += p.vy * dt;
          if (p.y >= p.ty) {
            G.puddle(p.x, p.ty, p.rgb, p.kind === 'water' ? N.rand(10, 18) : N.rand(14, 26), p.kind);
            if (A.can('plop', 0.12)) A.sfx.plop(p.x, p.kind === 'water' ? 1.4 : 0.9 + Math.random() * 0.3);
            for (let k = 0; k < 3; k++) G.part({ type: 'splash', x: p.x, y: p.ty, vx: N.rand(-60, 60), vy: N.rand(-120, -60), rgb: p.rgb, life: 0.4 });
            if (G.butterflies.length < 10 && p.kind === 'syrup' && Math.random() < 0.08) G.spawnButterfly(p.x - 300, p.ty - 100);
            dead = true;
          }
          break;
        case 'splash':
          p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          break;
        case 'rain': {
          p.x += p.vx * dt; p.y += p.vy * dt;
          // awning shelters the stall
          if (p.x > 258 && p.x < 1016 && p.y > 110 && p.y < 230) {
            dead = true;
            if (Math.random() < 0.05) G.part({ type: 'splash', x: p.x, y: p.y, vx: N.rand(-30, 30), vy: -60, rgb: [230, 240, 255], life: 0.3 });
          } else if (p.y >= p.ty) {
            dead = true;
            if (Math.random() < 0.15) G.part({ type: 'ring', x: p.x, y: p.ty, life: 0.5 });
            if (Math.random() < 0.006) G.puddle(p.x, p.ty, [215, 228, 250], N.rand(14, 24), 'water');
          }
          break;
        }
        case 'petal':
          p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(p.t * 3) * 0.5; p.rot += dt * 3;
          if (p.x > 1560) dead = true;
          break;
        case 'snow':
          p.ph += dt; p.x += (p.vx + Math.sin(p.ph * 2) * 15) * dt; p.y += p.vy * dt;
          if (p.y >= p.ty) { G.stamp({ kind: 'dot', layer: 'ground', x: p.x, y: p.ty, rgb: N.hex(p.col), len: 1.8 }); dead = true; }
          break;
        case 'fall':
          p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 2.4 * Math.sign(p.vx || 1);
          if (p.y >= p.ty) {
            // collapse: fluff bursts, the rest melts into a sweet puddle that stains the stones
            const c = p.c;
            for (let k = 0; k < 9; k++) G.tuft(p.x + N.rand(-20, 20), p.ty - 10, G.colorAt(c, Math.random(), k), N.rand(6, 11), N.rand(-90, 90), N.rand(-160, -60));
            const fr = G.fracs(c);
            for (let k = 0; k < 3; k++) {
              const ci = G.pickColor(fr);
              G.puddle(p.x + N.rand(-26, 26), p.ty + N.rand(-4, 6), N.SUGRGB[ci].base, N.rand(22, 36), 'syrup');
            }
            A.sfx.plop(p.x, 0.7);
            A.sfx.fuwa(p.x, 0.6);
            dead = true;
          }
          break;
        case 'scoopfly':
          if (p.t >= p.life) { if (G.addSugar) G.addSugar(p.c); dead = true; }
          break;
        case 'sparkfly':
          break;
        case 'water':
          p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.y >= p.ty) {
            if (Math.random() < 0.35) G.puddle(p.x, p.ty, [205, 225, 250], N.rand(10, 16), 'water');
            if (Math.random() < 0.2) G.plantFlower(p.x, p.ty, null, true);
            dead = true;
          }
          break;
        default:
          if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; }
      }
      if (dead) P.splice(i, 1);
    }
  }

  function updatePuddles(dt) {
    for (let i = G.puddles.length - 1; i >= 0; i--) {
      const p = G.puddles[i];
      p.t += dt;
      p.r += (p.rmax - p.r) * Math.min(1, dt * 1.2);
      if (p.t > p.life) {
        p.a -= dt * 0.5;
        if (p.a <= 0) { bakePuddle(p); G.puddles.splice(i, 1); }
      }
    }
  }

  function updateFlowers(dt) {
    for (const f of G.flowers) f.grow = Math.min(1, f.grow + dt * 1.2);
  }

  function updateJars(dt) {
    const all = G.jars.concat([G.rainbowJar]);
    for (const j of all) {
      j.squish = Math.max(0, j.squish - dt * 3);
      j.lid = Math.max(0, j.lid - dt * 2.5);
      if (j.unlocked && !j.filling) j.fill = Math.min(1, j.fill + dt * 0.012);
    }
    for (const b of G.bowls) { b.pop = Math.min(1, b.pop + dt * 1.5); b.squish = Math.max(0, b.squish - dt * 3); }
    const S = G.syrup;
    S.hopperT = Math.max(0, S.hopperT - dt);
    S.splash = Math.max(0, S.splash - dt * 2);
    let tot = 0;
    for (let i = 0; i < 8; i++) tot += S.charges[i];
    S.level = N.lerp(S.level, 0.18 + Math.min(1, tot / 3) * 0.7, dt * 2);
    S.filmA = Math.max(0.06, S.filmA - dt * 0.004);
    for (let i = S.slugs.length - 1; i >= 0; i--) {
      const s = S.slugs[i];
      s.u += dt * 0.75;
      if (s.u > 1.15) {
        S.slugs.splice(i, 1);
        S.charges[s.c] += s.amt;
        S.splash = 1;
        A.sfx.bloop(715);
      }
    }
  }

  function updateShoot(dt) {
    const s = G.shoot;
    if (!s) return;
    s.t += dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.t > 3.5) G.shoot = null;
  }

  // ---------------- lamb behaviour ----------------
  function updateLamb(dt) {
    const lb = G.lamb;
    lb.emoT += dt;
    lb.blinkT -= dt;
    if (lb.blinkT < 0) lb.blinkT = 2 + Math.random() * 3;
    if (lb.emo !== 'idle' && lb.emo !== 'sleep' && lb.emoT > lb.emoDur) {
      if (lb.next) { const n = lb.next; lb.next = null; G.lambEmo(n, 1.6, n === 'laugh' || n === 'excited'); }
      else { lb.emo = lb.sleep ? 'sleep' : 'idle'; lb.emoT = 0; }
    }
    if (lb.sleep && lb.emo === 'idle') lb.emo = 'sleep';
    if (lb.sleep && Math.random() < dt * 0.7) G.part({ type: 'bubble', x: lb.x + 18, y: lb.y - 100, vx: 8, vy: -18, life: 2.2, s: N.rand(3, 6) });
    if (lb.sleep && (G.W.gust > 0.8 || G.t - G.lastInput < 0.2 && G.lastInputKind === 'lamb')) { lb.sleep = false; }
    // look at the candy or carry
    let tx = L.dome.x, ty = 470;
    if (G.carry) { tx = G.carry.x; ty = G.carry.y; }
    const dx = tx - lb.x, dy = ty - (lb.y - 70);
    const d = Math.hypot(dx, dy) || 1;
    lb.look[0] = N.lerp(lb.look[0], (dx / d) * 2.2, dt * 5);
    lb.look[1] = N.lerp(lb.look[1], (dy / d) * 2.2, dt * 5);
    lb.fluff = N.lerp(lb.fluff, 1 + G.W.gust * 0.12, dt * 3);
    const p = Ch.emoPose(lb.emo, lb.emoT + (lb.emo === 'idle' || lb.emo === 'sleep' ? G.t : 0), lb.pose);
    p.look = lb.look;
    p.blink = lb.blinkT < 0.13;
    p.nightcap = G.night > 0.6;
    if (lb.emo === 'idle' && G.M.spinLevel > 2) { p.bounce = -Math.abs(Math.sin(G.t * 6)) * 5; p.eyes = 'sparkle'; p.armL = 1.0 + Math.sin(G.t * 8) * 0.3; p.armR = 1.0 - Math.sin(G.t * 8) * 0.3; }
    if (lb.emo === 'cheer' || lb.emo === 'hop') {
      p.armL = 2.2 + Math.sin(lb.emoT * 16) * 0.5; p.armR = 2.2 - Math.sin(lb.emoT * 16) * 0.5;
      if (A.can('clap', 0.28)) A.tone({ f: 900, dur: 0.01, rel: 0.05, vol: 0.02, type: 'triangle' });
    }
    if (lb.emo === 'sneeze' && lb.emoT > 0.6 && !lb.sneezed) {
      lb.sneezed = true;
      for (let i = 0; i < 3; i++) G.tuft(lb.x - 30, lb.y - 70, 0, N.rand(6, 10), N.rand(-120, -40), N.rand(-120, -60));
    }
    if (lb.emo !== 'sneeze') lb.sneezed = false;
  }

  // ---------------- customers behaviour ----------------
  function updateCustomers(dt) {
    // spawn
    G.nextCust -= dt;
    if (G.nextCust <= 0) {
      const taken = new Set(G.custs.map((c) => c.spot));
      const free = [0, 1].filter((i) => !taken.has(i));
      if (free.length) {
        const first = G.custSeq === 0;
        G.spawnCustomer(first ? 0 : N.pick(free), first ? 'bunny' : G.custSeq === 1 ? 'bear' : null);
      }
      G.nextCust = G.custSeq < 2 ? 7 : N.rand(5, 10);
    }
    for (let i = G.custs.length - 1; i >= 0; i--) {
      const cu = G.custs[i];
      cu.st += dt;
      cu.emoT += dt;
      cu.blinkT -= dt;
      if (cu.blinkT < 0) cu.blinkT = 2 + Math.random() * 3;
      const spot = L.spots[cu.spot];
      let emo = cu.emo;
      if (cu.state === 'enter') {
        const dx = spot.x - cu.x;
        cu.x += Math.sign(dx) * Math.min(Math.abs(dx), 110 * dt);
        cu.face = Math.sign(dx) || cu.face;
        emo = 'walk';
        if (Math.abs(dx) < 1) {
          cu.state = 'wait'; cu.st = 0; cu.face = cu.spot === 0 ? 1 : -1; cu.bubbleT = 3.5;
          A.emo('greet', cu.sp.pitch, cu.x);
          if (G.lamb.sleep) { G.lamb.sleep = false; G.lambEmo('surprised', 1.0, true, 'hop'); }
        }
      } else if (cu.state === 'wait') {
        cu.waitT += dt;
        // while the child is actively playing (or carrying candy), nobody gets bored and leaves
        if (G.carry || G.fly || G.t - G.lastInput < 2.5) cu.waitT = Math.min(cu.waitT, 30);
        cu.bubbleT -= dt;
        if (cu.st > 0 && Math.floor(cu.st) % 9 === 0 && cu.bubbleT < -4) cu.bubbleT = 3;
        emo = 'idle';
        const c = G.carry ? G.carry : null;
        if (c && N.dist(c.x, c.y, cu.x, cu.y - 100) < 320) emo = 'want';
        else if (G.M.spinLevel > 3) emo = 'excited';
        else if (cu.greetT > 0) emo = 'wave';
        if (cu.asks > 0 && cu.st < 2.5) emo = cu.neg2 || 'sad';
        if (cu.waitT > 40) emo = 'bored';
        if (cu.waitT > 46 && cu.waitT < 47.6) emo = 'yawn';
        if (cu.waitT > 52) { cu.state = 'leave'; cu.st = 0; A.emo('bye', cu.sp.pitch, cu.x); }
        cu.greetT = Math.max(0, (cu.greetT || 0) - dt);
      } else if (cu.state === 'react') {
        emo = cu.emo;
        if (cu.after && cu.st > 1.7 && !cu.afterDone) { cu.afterDone = true; cu.emo = cu.after; cu.emoT = 0; emo = cu.after; A.emo(cu.after === 'laugh' ? 'laugh' : cu.after === 'love' ? 'love' : 'happy', cu.sp.pitch, cu.x); }
        if (cu.emo === 'grumpy' && cu.emoT > 0.2 && Math.random() < dt * 3) G.part({ type: 'steam', x: cu.x + N.rand(-30, 30), y: cu.y - 180 * cu.s, vx: N.rand(-20, 20), vy: -50, life: 0.9, s: 1 });
        if (cu.emo === 'grumpy' && A.can('stomp' + cu.id, 0.3)) A.sfx.stomp(cu.x);
        if ((cu.emo === 'happy' || cu.emo === 'ecstatic') && Math.random() < dt * 2) G.part({ type: 'note', x: cu.x + N.rand(-30, 30), y: cu.y - 190 * cu.s, vx: N.rand(-15, 15), vy: -40, life: 1.5, col: N.pick(['#f49ac0', '#8fb6ef', '#bfa0ef']) });
        if (cu.spray > 0) {
          cu.spray -= dt;
          for (let k = 0; k < 3; k++) G.part({ type: 'water', x: cu.x + cu.face * 40 * cu.s, y: cu.y - 150 * cu.s, vx: cu.face * N.rand(60, 220), vy: N.rand(-380, -260), life: 3, ty: N.rand(900, 995) });
          if (A.can('spray', 0.3)) A.noise({ f: 3000, q: 0.5, dur: 0.25, vol: 0.03, pan: cu.x / 1500 - 0.5 });
        }
        if (cu.emo === 'scared' && cu.st > 1.1 && cu.hold && !cu.dropped) {
          // too big! it slips out of tiny paws and collapses on the path
          cu.dropped = true;
          G.part({ type: 'fall', x: cu.x + 50 * cu.face, y: cu.y - 150 * cu.s, vx: cu.face * 50, vy: -120, rot: 0, c: cu.hold, ty: cu.y + 10, life: 4 });
          cu.hold = null;
          A.sfx.whoosh(cu.x);
          G.later(0.9, () => G.lambEmo('worried', 1.8));
        }
        if (cu.st > 3.4) { cu.state = 'eat'; cu.st = 0; if (!cu.hold) cu.st = 2.5; }
      } else if (cu.state === 'eat') {
        emo = cu.neg ? 'nomsad' : 'nom';
        if (cu.hold && cu.st < 2.4) {
          candyScale(cu.hold, 1 - dt * 0.18);
          if (Math.random() < dt * 4) {
            const ci = G.colorAt(cu.hold, 0.9, Math.floor(Math.random() * 30));
            G.tuft(cu.x + cu.face * 40, cu.y - 160 * cu.s, ci, 4, N.rand(10, 40), N.rand(-80, -50));
            if (A.can('nom' + cu.id, 0.32)) A.sfx.nom(cu.x);
          }
        }
        if (cu.st > 2.6) {
          if (cu.neg && cu.asks < 1) {
            cu.asks++; cu.state = 'wait'; cu.st = 0; cu.waitT = 10; cu.bubbleT = 5; cu.hold = null; cu.neg2 = cu.emo;
            A.emo(cu.emo === 'grumpy' ? 'grumpy' : 'sad', cu.sp.pitch, cu.x);
          } else {
            cu.state = 'leave'; cu.st = 0; cu.happyLeave = !cu.neg;
            A.emo(cu.neg ? 'bye' : 'happy', cu.sp.pitch, cu.x);
          }
        }
      } else if (cu.state === 'leave') {
        if (cu.st < 0.9) { emo = cu.happyLeave === false ? 'content' : 'wave'; }
        else {
          const tx = spot.from;
          const dx = tx - cu.x;
          cu.face = Math.sign(dx) || 1;
          cu.x += Math.sign(dx) * 120 * dt;
          emo = cu.happyLeave ? 'hop' : 'walk';
          if (cu.happyLeave) {
            cu.flowerT += dt;
            if (cu.flowerT > 0.45 && cu.gaveFlower < 4 && cu.x > 0 && cu.x < 1500) { cu.flowerT = 0; cu.gaveFlower++; G.plantFlower(cu.x, cu.y + N.rand(-6, 10), cu.hold ? G.pickColor(G.fracs(cu.hold)) : null, true); }
          }
          if (Math.abs(dx) < 4) { G.custs.splice(i, 1); continue; }
        }
      }
      if (emo !== cu.lastEmo) { cu.lastEmo = emo; if (cu.state !== 'react') cu.emoT = 0; }
      const p = Ch.emoPose(emo, cu.state === 'react' ? cu.emoT : cu.emoT + cu.id, cu.pose);
      p.blink = cu.blinkT < 0.13;
      const tx = G.carry ? G.carry.x : L.dome.x, ty = G.carry ? G.carry.y : 470;
      const dx = tx - cu.x, dy = ty - (cu.y - 100 * cu.s), dd = Math.hypot(dx, dy) || 1;
      p.look = [(dx / dd) * 2 * cu.face, (dy / dd) * 2];
      if (cu.key === 'elephant' && cu.spray > 0) p.trunkUp = 1;
      if (cu.umbrella) { p.armR = 2.8; }
    }
  }

  function updateVisitor(dt) {
    const v = G.visitor;
    if (!v) return;
    v.st += dt;
    v.emoT += dt;
    if (v.state === 'in') {
      v.x = N.lerp(v.x, v.tx, dt * 0.6);
      v.y = N.lerp(v.y, v.ty, dt * 0.6) + Math.sin(G.t * 1.5) * 0.3;
      if (N.dist(v.x, v.y, v.tx, v.ty) < 4) { v.state = 'wait'; v.st = 0; v.bubbleT = 4; A.emo('greet', v.sp.pitch, v.x); }
    } else if (v.state === 'wait') {
      v.y = v.ty + Math.sin(G.t * 1.3) * 6;
      v.bubbleT -= dt;
      if (v.bubbleT < -5) v.bubbleT = 3.5;
      v.emo = G.carry ? 'want' : 'idle';
      if (v.st > 45) { v.state = 'out'; v.st = 0; A.emo('bye', v.sp.pitch, v.x); }
    } else if (v.state === 'react') {
      v.y = v.ty + Math.sin(G.t * 1.3) * 6;
      if (v.st > 3.2) { v.state = 'out'; v.st = 0; }
    } else if (v.state === 'out') {
      v.y -= dt * (40 + v.st * 30);
      v.x += dt * 20;
      v.emo = v.hold ? 'wave' : 'content';
      if (v.y < -260) {
        if (v.hold) {
          const fr = G.fracs(v.hold);
          const cols = [];
          for (let i = 1; i < 8; i++) if (fr[i] > 0.1) cols.push(i === 7 ? 1 + Math.floor(Math.random() * 6) : i);
          while (cols.length < 3) cols.push(N.pick([1, 2, 3, 4, 5]));
          G.balloons.push({ x: -60, y: N.rand(200, 330), r: 24, cols, ph: 0, vx: 5 });
        }
        G.visitor = null;
        return;
      }
    }
    const p = Ch.emoPose(v.emo, v.emoT, v.pose);
    p.look = [0, 1];
  }
  G.giveToVisitor = function (c) {
    const v = G.visitor;
    const fake = { sp: v.sp, wish: v.wish };
    const r = G.evalReaction(fake, c);
    v.hold = c; v.state = 'react'; v.st = 0; v.emo = r.neg ? r.emo : r.emo === 'content' ? 'happy' : r.emo; v.emoT = 0;
    A.emo(v.emo === 'grumpy' ? 'grumpy' : v.emo === 'sad' ? 'sad' : 'ecstatic', v.sp.pitch, v.x);
    G.hearts(v.x, v.y - 60, 4);
    G.sparkles(v.x, v.y, 14, 90);
    G.served++;
    G.lastGiveT = G.t;
    if (!r.neg) G.happyCount++;
    G.rackAdd(G.snapshot(c));
    const key = 'balloon-' + v.key + ':' + v.emo + ':' + r.tier;
    G.outcomes[key] = (G.outcomes[key] || 0) + 1;
    G.lambEmo('cheer', 1.6);
    G.newStickT = 0.9;
    G.candy = null;
    unlockCheck();
  };

  // ---------------- birds ----------------
  function updateBirds(dt) {
    for (let i = G.birds.length - 1; i >= 0; i--) {
      const b = G.birds[i];
      b.t += dt;
      if (b.state === 'in') {
        b.flying = true;
        const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy);
        const sp = 220;
        b.face = dx >= 0 ? 1 : -1;
        if (d < 4) { b.state = 'perch'; b.t = 0; b.flying = false; A.sfx.chirp(b.x); }
        else { b.x += (dx / d) * Math.min(d, sp * dt); b.y += (dy / d) * Math.min(d, sp * dt) + Math.sin(b.t * 8) * 0.8; }
      } else if (b.state === 'perch') {
        if (b.t > 1.0 && b.item && !b.carry) {
          b.state = 'peck'; b.t = 0;
        } else if (!b.item && b.t > 3.5) { b.state = 'out'; b.t = 0; A.sfx.chirp(b.x); }
        if (A.can('birdsing', 1.1) && Math.random() < 0.5) A.sfx.chirp(b.x);
      } else if (b.state === 'peck') {
        if (b.t > 1.6) {
          // steal a fluff from the mini
          const it = b.item;
          if (G.rack.items.includes(it)) {
            b.carry = G.colorAt(it.data, 0.9, 5);
            if (it.lumps > 2) { it.lumps--; G.rack.dirty = true; }
          } else b.carry = 1;
          b.state = 'out'; b.t = 0; b.flying = true;
          A.sfx.chirp(b.x);
          G.lambEmo('angry', 2.4, true, 'sad');
        }
      } else if (b.state === 'out' || b.state === 'flee') {
        b.flying = true;
        b.face = 1;
        b.x += 200 * dt; b.y -= (b.state === 'flee' ? 150 : 90) * dt;
        if (b.x > 1580 || b.y < -60) {
          if (b.carry !== null && b.carry !== undefined) G.cloudAddPuff(1450, 120, b.carry, 16);
          G.birds.splice(i, 1);
        }
      }
    }
  }
  G.tapBird = function (b) {
    A.sfx.chirp(b.x);
    if (b.carry !== null && b.carry !== undefined) {
      // drop the fluff: it floats back to the display
      G.part({ type: 'returnfluff', x: b.x, y: b.y, ci: b.carry, life: 1.6, item: b.item });
      b.carry = null;
      G.lambEmo('cheer', 1.4);
    }
    if (b.item && G.rack.items.includes(b.item) && b.state !== 'out') G.lambEmo('hop', 1.2);
    b.state = 'flee'; b.t = 0; b.flying = true; b.item = null;
    G.sparkles(b.x, b.y, 6, 50);
    G.stamp({ kind: 'feather', layer: 'ground', x: N.rand(400, 1100), y: N.rand(925, 990), rgb: N.hex(b.col) });
  };

  // ---------------- butterflies / ducks ----------------
  function updateButterflies(dt) {
    const want = G.night > 0.6 ? 0 : Math.min(8, Math.floor(G.flowersTotal / 10) + (G.stainsTotal > 3 ? 1 : 0));
    if (G.butterflies.length < want && Math.random() < dt * 0.15) spawnButterfly(N.pick([-30, 1530]), N.rand(650, 900));
    for (let i = G.butterflies.length - 1; i >= 0; i--) {
      const b = G.butterflies[i];
      b.t += dt; b.retarget -= dt; b.life -= dt;
      if (b.retarget <= 0) {
        b.retarget = N.rand(2, 4);
        if (G.flowers.length && Math.random() < 0.7) { const f = N.pick(G.flowers); b.tx = f.x; b.ty = f.y - 40; }
        else { b.tx = N.rand(50, 1450); b.ty = N.rand(620, 950); }
      }
      if (b.life < 0 || G.night > 0.7) { b.tx = b.x + 400; b.ty = -100; }
      const dx = b.tx - b.x, dy = b.ty - b.y;
      b.x += dx * dt * 0.6 + Math.sin(b.t * 3 + b.seed) * 30 * dt;
      b.y += dy * dt * 0.6 + Math.sin(b.t * 5 + b.seed) * 40 * dt - b.up * dt;
      b.up = Math.max(0, b.up - dt * 200);
      if (b.y < -80 || b.x > 1700) G.butterflies.splice(i, 1);
    }
    // fireflies at night
    const ff = G.night > 0.55 ? 22 : 0;
    while (G.fireflies.length < ff) G.fireflies.push({ x: N.rand(0, 1500), y: N.rand(560, 990), ph: Math.random() * TAU, vx: 0, vy: 0 });
    if (G.fireflies.length > ff && Math.random() < dt * 4) G.fireflies.pop();
    for (const f of G.fireflies) {
      f.ph += dt;
      f.x += Math.sin(f.ph * 0.7) * 14 * dt;
      f.y += Math.cos(f.ph * 0.9) * 10 * dt;
    }
  }

  function updateDucks(dt) {
    for (let i = G.ducks.length - 1; i >= 0; i--) {
      const d = G.ducks[i];
      d.t += dt;
      d.hop = Math.max(0, d.hop - dt * 3);
      const center = Math.abs(d.x - 760) < 30 && d.i === 0 && !d.stopped;
      if (center) { d.stopped = true; G.ducks.forEach((o) => (o.stop = 2.2)); A.sfx.quack(d.x, 1.1); }
      if (d.stop > 0) { d.stop -= dt; continue; }
      d.x += d.dir * 60 * dt;
      d.stepAcc += 60 * dt;
      if (d.stepAcc > 16) {
        d.stepAcc = 0; d.foot ^= 1;
        G.stamp({ kind: 'foot', layer: 'ground', x: d.x, y: d.y + 6 + (d.foot ? 3 : -3), dir: d.dir });
      }
      if (Math.random() < dt * 0.4 && A.can('quack', 0.8)) A.sfx.quack(d.x, 1 + d.i * 0.08);
      if ((d.dir > 0 && d.x > 1600) || (d.dir < 0 && d.x < -100)) G.ducks.splice(i, 1);
    }
  }

  // ---------------- hints (no text: a ghost hand) ----------------
  function updateHints(dt) {
    const H = G.hint;
    if (H) {
      H.t += dt;
      if (H.t > H.dur || G.t - G.lastInput < 0.3) G.hint = null;
      return;
    }
    if (G.t < G.hintNext) return;
    const quiet = G.t - G.lastInput;
    if (quiet < 4) { G.hintNext = G.t + 2; return; }
    const waiting = G.custs.find((c) => c.state === 'wait');
    if (G.candy && G.candy.amt >= 1.2 && waiting && G.t - G.lastGiveT > 10) {
      const [cx, cy] = G.custCenter(waiting);
      G.hint = { type: 'give', t: 0, dur: 3.2, x0: L.dome.x, y0: 470, x1: cx, y1: cy };
    } else if (G.candy && G.candy.amt < 1.5 && G.t - G.lastSpinT > 8) {
      G.hint = { type: 'spin', t: 0, dur: 3.4 };
    } else if (G.t - G.lastJarT > 25 && G.t > 15) {
      const j = N.pick(G.jars.filter((j) => j.unlocked));
      G.hint = { type: 'tap', t: 0, dur: 2.4, x: j.x, y: 700 };
    }
    G.hintNext = G.t + 9;
  }
})();
