/* world: umbrella, weather, notes & memory, event director, discoveries, input, drawing */
(function () {
  'use strict';
  const N8 = window.N8, A = N8.AUDIO, SPR = N8.SPR, GEO = N8.GEO;
  const { clamp, lerp, rand, pick, pscale } = N8;
  const actors = N8.actors, floaters = N8.floaters, decals = N8.decals;
  const panOf = N8.panOf;
  const stats = (N8.stats = { notes: 0, taps: 0, drags: 0, events: [], lastInput: 0, merges: 0, chorus: 0 });

  // ======================= umbrella =======================
  const umb = (N8.umb = Object.assign({}, GEO.umb, { spin: 0.35, spinV: 0, rock: 0, rockV: 0, fill: new Array(16).fill(0.6), front: new Array(16).fill(0), wet: 1, bloomed: false, sparkT: 0 }));
  umb.fillNext = function () {
    let best = -1, bv = 2;
    for (let i = 0; i < 16; i++) if (umb.front[i] === 0 && umb.fill[i] < bv) { bv = umb.fill[i]; best = i; }
    if (best >= 0 && bv < 1) umb.front[best] = 0.001;
  };
  umb.update = function (dt) {
    umb.spin += umb.spinV * dt; umb.spinV *= Math.pow(0.45, dt);
    umb.rockV += (-umb.rock * 60 - umb.rockV * 4) * dt; umb.rock += umb.rockV * dt;
    if (N8.weather.wind > 0.3) umb.rock += Math.sin(N8.time * 3) * 0.004 * N8.weather.wind;
    umb.wet = Math.max(N8.weather.rain > 0.1 ? 1 : 0, umb.wet - dt * 0.01);
    let all = true;
    for (let i = 0; i < 16; i++) {
      if (umb.front[i] > 0) { umb.front[i] += dt / 1.8; if (umb.front[i] >= 1) { umb.front[i] = 0; umb.fill[i] = 1; } }
      if (umb.fill[i] < 1) all = false;
    }
    if (all && !umb.bloomed) { umb.bloomed = true; N8.discover('umbrella:bloom'); A.chime([60, 64, 67, 72, 76, 79, 84], 0.09, 1, true); N8.addPaint(umb.cx, umb.cy + 100, 260, 0.6); for (let i = 0; i < 14; i++) N8.icon('sparkle', umb.cx + rand(-170, 170), umb.cy + rand(-120, 120), { s: 1.4, life: 2 }); cheerAll('joy'); }
    if (umb.bloomed) { umb.sparkT -= dt; if (umb.sparkT < 0) { umb.sparkT = rand(0.6, 1.6); const th = rand(0, 6.28), p = SPR.umbRim(umb, th); N8.icon('sparkle', lerp(umb.tip[0], p[0], rand(0.2, 0.9)), lerp(umb.tip[1], p[1], rand(0.2, 0.9)), { s: 0.8, life: 0.9, vy: -4 }); } }
  };
  umb.shake = function (power) {
    for (let i = 0; i < 10 + power * 14; i++) {
      const th = rand(0, Math.PI * 2), p = SPR.umbRim(umb, th);
      const dx = p[0] - umb.cx, dy = p[1] - umb.cy, d = Math.hypot(dx, dy) || 1;
      const sp = rand(60, 200) * power;
      N8.spawnDrop(p[0], Math.max(p[1], umb.baseY - 10) + rand(0, 30), dx / d * sp, Math.abs(dy / d) * sp * 0.4 + rand(20, 80), rand(80, 220), rand(1.8, 2.8), { z: Math.max(0, umb.baseY - p[1]) * 0.6 + 10, quiet: Math.random() < 0.6 });
    }
  };
  umb.tap = function (x) {
    umb.spinV += (x < umb.cx ? -1 : 1) * 3.2; umb.rockV += rand(-1, 1) * 1.2; umb.shake(1);
    A.swish(0.9, panOf(umb.cx));
    const ks = []; for (let i = 0; i < 3; i++) ks.push(N8.SCALE[8 + ((Math.floor((-umb.spin / (Math.PI * 2)) * 16) + i * 3) % 8 + 8) % 8]);
    A.chime(ks.map((m) => m + 12), 0.09, 0.8);
    N8.addPaint(umb.cx, umb.cy + 120, 120, 0.12);
    // sheltering frogs get splashed
    for (const a of actors) if (a.type === 'frog' && a.state === 'shelter') { a.setEmo(Math.random() < 0.5 ? 'surprised' : 'joy', 1.5); a.squash = -0.5; }
    return N8.weather.rain > 0.3 ? 'umbRain' : umb.bloomed ? 'umbBloom' : 'umbSpin';
  };

  // ======================= weather =======================
  const W = (N8.weather = { rain: 0, sun: 0.1, wind: 0, warm: 0.05, rainbow: 0, T: { rain: 0, sun: 0.1, wind: 0, warm: 0.05, rainbow: 0 }, mode: 'calm', modeT: 0, skyOff: 0, idleDropT: 1, lastShower: -60, timeline: [] });
  function setMode(mode, dur) {
    W.mode = mode; W.modeT = dur || 0;
    const T = W.T;
    if (mode === 'calm') Object.assign(T, { rain: 0, sun: 0.12, wind: 0.05, warm: 0.08, rainbow: Math.max(0, T.rainbow - 1) });
    if (mode === 'drizzle') Object.assign(T, { rain: 0.32, sun: 0, wind: 0.1, warm: 0 });
    if (mode === 'shower') { Object.assign(T, { rain: 0.95, sun: 0, wind: 0.35, warm: 0, rainbow: 0 }); W.lastShower = N8.time; }
    if (mode === 'clearing') Object.assign(T, { rain: 0, sun: 0.85, wind: 0.05, warm: 0.3, rainbow: 1 });
    if (mode === 'sunny') Object.assign(T, { rain: 0, sun: 0.85, wind: 0.05, warm: 0.25 });
    if (mode === 'golden') Object.assign(T, { rain: 0, sun: 0.55, wind: 0.02, warm: 0.9 });
    W.timeline.push([Math.round(N8.time), mode]);
  }
  N8.setMode = setMode;
  function updateWeather(dt) {
    const T = W.T;
    if (W.modeT > 0) {
      W.modeT -= dt;
      if (W.modeT <= 0) {
        if (W.mode === 'shower') { setMode('clearing', 34); cheerAll('joy'); A.chime([67, 72, 76, 79, 84], 0.12, 0.9, true); N8.discover('weather:rainbow'); }
        else if (W.mode === 'drizzle' || W.mode === 'sunny' || W.mode === 'golden' || W.mode === 'clearing') setMode('calm', 0);
      }
    }
    if (W.gustT > 0) { W.gustT -= dt; T.wind = 1; if (W.gustT <= 0) T.wind = W.mode === 'shower' ? 0.35 : 0.05; }
    const k = 1 - Math.pow(0.3, dt);
    for (const n of ['rain', 'sun', 'wind', 'warm', 'rainbow']) W[n] = lerp(W[n], T[n], n === 'rainbow' ? k * 0.35 : k * 0.6);
    N8.DEPTH.rain = W.rain * W.rain * 0.0042;
    N8.DEPTH.evap = 1 + W.sun * 2.2 + W.warm * 0.8;
    W.skyOff += (2.5 + W.wind * 16) * dt;
    const U = N8.U;
    if (U) {
      U.skyOff = W.skyOff; U.rain = W.rain * 0.85; U.sun = W.sun; U.warm = W.warm; U.rainbow = W.rainbow;
      U.flash = Math.max(0, (U.flash || 0) - dt * 1.5);
      U.viv = clamp(0.7 + Math.min(0.3, stats.notes / 150 + N8.discoveries.size / 240), 0, 1);
    }
    N8.setGrade(lerp(1, 0.86, W.rain) * lerp(1, 1.07, W.warm), lerp(1, 0.89, W.rain) * lerp(1, 1.02, W.warm), lerp(1, 0.93, W.rain) * lerp(1, 0.9, W.warm));
    A.setBeds(W.rain, W.wind);
    // a breeze sweeping across the puddles: a moving band of tiny ruffles
    if (W.breeze) {
      const B = W.breeze; B.x += 380 * dt;
      for (let i = 0; i < 6; i++) { const x = B.x + rand(-30, 30), y = rand(380, 1040); if (N8.isWater(x, y)) N8.drop(x, y, 4 * pscale(y), 0.09, 0.02); }
      if (B.x > 1500) W.breeze = null;
    }
    // rain streaks
    W.rainAcc = (W.rainAcc || 0) + dt * W.rain * 110;
    while (W.rainAcc > 1) { W.rainAcc -= 1; const gx = rand(30, 1410), gy = rand(330, 1050); N8.rainDrop(gx, gy); }
    // idle drips: the world keeps playing softly even when nobody touches it
    W.idleDropT -= dt;
    if (W.idleDropT < 0) {
      W.idleDropT = rand(0.25, 1.1);
      const ps = N8.DEPTH.puddles.filter((p) => p.area > 1500);
      if (Math.random() < 0.3 && ps.length) { const p2 = pick(ps), s2 = N8.waterSpot(p2); if (s2) N8.drop(s2[0], s2[1], rand(3, 5) * pscale(s2[1]), rand(0.2, 0.4), 0.1); }
      if (ps.length) {
        const p = pick(ps), sp = N8.waterSpot(p);
        if (sp) { N8.drop(sp[0], sp[1], rand(4, 8) * pscale(sp[1]), rand(0.35, 0.7), 0.15); if (Math.random() < 0.35) N8.playAt(sp[0], sp[1], 0.14, 'drip'); }
      }
    }
    if (W.sun > 0.4 && Math.random() < dt * 6 * W.sun) { const p = pick(N8.DEPTH.puddles); if (p) { const sp = N8.waterSpot(p); if (sp) N8.icon('sparkle', sp[0], sp[1], { s: 0.6 * pscale(sp[1]) + 0.3, life: 0.7, vy: -2, vx: 0, col: '#fffbe8' }); } }
  }

  // ======================= notes & memory =======================
  N8.melody = [];
  const lastPud = {};
  const RAINBOW = ['#d8392f', '#ec8a2c', '#f1c93a', '#3f9a52', '#2f7fc0', '#26448f', '#7b3f98'];
  N8.timbreAt = function (x, y, p) {
    const k = N8.cellOf(x, y), mud = k >= 0 ? N8.DEPTH.mud[k] : 0;
    if (mud > 0.28) return 'mud';
    if (p.size > 0.74) return 'deep';
    if (x > umb.cx - 190 && x < umb.cx + 175 && y > umb.baseY && y < umb.baseY + 300) return 'glass';
    if (N8.floaterAt(x, y, 70)) return 'wood';
    if (W.rainbow > 0.5 || W.sun > 0.6) return 'sky';
    return 'clear';
  };
  const sizeClass = (s) => (s < 0.2 ? 'tiny' : s < 0.4 ? 'small' : s < 0.58 ? 'mid' : s < 0.74 ? 'big' : 'huge');
  const wxKey = () => (W.rain > 0.3 ? 'rain' : W.rainbow > 0.4 ? 'rainbow' : W.sun > 0.5 ? 'sun' : W.warm > 0.5 ? 'golden' : 'calm');
  N8.playAt = function (x, y, vel, src) {
    const p = N8.puddleAt(x, y); if (!p) return null;
    const now = N8.time;
    const player = src === 'tap' || src === 'drag';
    const rt = performance.now() / 1000; // real time, so player notes never get swallowed on slow frames
    const key = p.id + ':' + (player ? 'p' : 'w');
    if (lastPud[key] && rt - lastPud[key] < (player ? 0.07 : 0.15)) return null;
    lastPud[key] = rt;
    const Z = N8.zoneAt(x, y);
    const m = N8.zoneNote(Z, x, p);
    const k = N8.cellOf(x, y), mud = k >= 0 ? N8.DEPTH.mud[k] : 0;
    let tb = Z.inst, mod = 'plain';
    if (mud > 0.28) { tb = 'mud'; mod = 'mud'; }
    else if (N8.floaterAt(x, y, 70)) mod = 'leaf';
    else if (p.size > 0.78) mod = 'lake';
    A.water(m, vel, { timbre: tb, pan: panOf(x), prio: player, harm: Z.harm || 0 });
    if (mod === 'leaf') A.water(m + 12, vel * 0.4, { timbre: 'wood', pan: panOf(x) });
    if (player && (W.rainbow > 0.5 || W.sun > 0.6)) A.water(Math.min(96, m + 12), vel * 0.25, { timbre: 'glass', pan: panOf(x), delay: 0.05 });
    if (player) {
      p.played = (p.played || 0) + 1;
      stats.notes++; N8.lastNoteT = now;
      N8.melody.push({ m, t: now, z: Z.id, x, y }); if (N8.melody.length > 16) N8.melody.shift();
      if (src === 'tap') umb.fillNext();
      N8.addPaint(x, y, 60 + p.size * 80, 0.16);
      N8.icon('note', x + rand(-10, 10), y - 18, { s: 0.7 + pscale(y) * 0.6, col: Z.col, kind: m % 2 === 0, life: 1.4 });
      N8.discover('play:' + Z.id + ':' + sizeClass(p.size) + ':' + mod + ':' + wxKey(), true);
    }
    return { p, m, tb, Z, mod };
  };

  // ======================= discoveries & accumulation =======================
  N8.discoveries = new Set();
  N8.discover = function (key, quiet) {
    if (N8.discoveries.has(key)) return false;
    N8.discoveries.add(key);
    if (!quiet) {
      const at = N8.attention;
      A.chime([N8.SCALE[10 + (N8.discoveries.size % 6)] + 12, N8.SCALE[12 + (N8.discoveries.size % 5)] + 12], 0.12, 0.6);
      N8.icon('sparkle', at.x, at.y - 60, { s: 1.6, life: 1.6, col: '#fff1a8' });
      bloomFlowerNear(at.x, at.y);
      N8.addPaint(at.x, at.y, 120, 0.15);
    }
    return true;
  };
  const flowers = (N8.flowers = []);
  const FCOLS = [['#f4f0f6', '#f3cf4a'], ['#f2a3b8', '#f6e27a'], ['#f6d45a', '#e7902f'], ['#9fb7ec', '#f6e27a'], ['#e78f8f', '#f6e27a'], ['#c9a4e6', '#f6e27a']];
  function flowerSpots() {
    const out = [];
    for (let i = 0; i < 18; i++) {
      const r = Math.random();
      if (r < 0.4) { const x = rand(40, 940); if (N8.inUmbrella(x, GEO.leftCurbY(x) - 8)) continue; out.push([x, GEO.leftCurbY(x) - rand(3, 14)]); }
      else if (r < 0.6) { const x = rand(990, 1400); out.push([x, GEO.wallBaseY(x) + rand(1, 5)]); }
      else if (r < 0.8) { const a = rand(-1.2, 1.2); out.push([20 + Math.cos(a) * rand(80, 190), 960 + Math.sin(a) * rand(60, 260)]); }
      else { const a = rand(Math.PI * 0.6, Math.PI * 1.4); out.push([1440 + Math.cos(a) * rand(100, 290), 900 + Math.sin(a) * rand(60, 270)]); }
    }
    return out.filter((p) => p[1] > 300 && p[1] < 1045 && p[0] > 40 && p[0] < 1400 && !N8.isWater(p[0], p[1]));
  }
  N8.bloomNear = (x, y) => bloomFlowerNear(x, y);
  function bloomFlowerNear(x, y, forced) {
    if (flowers.length > 90) return;
    const sp = flowerSpots(); if (!sp.length) return;
    sp.sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y));
    addFlower(sp[0][0], sp[0][1]);
  }
  function addFlower(x, y) {
    const c = pick(FCOLS);
    flowers.push({ x, y, s: pscale(y) * rand(1.0, 1.5), grow: 0, col: c[0], center: c[1], ph: rand(0, 6) });
    flowers.sort((a, b) => a.y - b.y);
  }
  N8.addFlower = addFlower;
  function cheerAll(e) { for (const a of actors) if (a.type === 'frog' && a.state !== 'sleep' && a.state !== 'held') { a.setEmo(e || 'joy', 2.2); a.gest('up', 1.4); a.squash = -0.5; } }
  N8.cheerAll = cheerAll;
  N8.onMerge = function (p, n) {
    stats.merges++;
    if (N8.time < 3) return;
    A.water(N8.SCALE[Math.max(0, p.note - 2)], 0.8, { timbre: 'deep', pan: panOf(p.cx), prio: true });
    if (p.area < 9000) return;
    N8.addPaint(p.cx, p.cy, 120, 0.12);
    N8.drop(p.cx, p.cy, 18 * pscale(p.cy), 0.9, 0.2);
    N8.attention = { x: p.cx, y: p.cy, t: N8.time };
    for (const a of actors) if (a.type === 'frog' && Math.hypot(a.x - p.cx, a.y - p.cy) < 500) { a.setEmo('surprised', 1); a.after = { t: 1, f: () => { a.setEmo('joy', 2); a.gest('up', 1.2); } }; }
    N8.discover('merge:' + Math.min(4, stats.merges));
  };

  // ======================= event director =======================
  const frogs = () => actors.filter((a) => a.type === 'frog');
  const has = (t) => actors.some((a) => a.type === t && a.alive !== false);
  function addActor(a) { actors.push(a); return a; }
  function spawnFrogFromEdge(hue) {
    const fromLeft = Math.random() < 0.5;
    const sx = fromLeft ? rand(60, 300) : rand(1150, 1350), sy = fromLeft ? GEO.leftCurbY(sx) - 30 : rand(700, 900);
    const f = addActor(new N8.Frog(sx, sy, { hue }));
    f.setEmo('happy', 3); f.gest('wave', 2.5);
    A.croak(f.voice + 4, 'happy', panOf(sx));
    f.after = { t: 1.6, f: () => f.hopToWater() };
    N8.attention = { x: sx, y: sy, t: N8.time };
    return f;
  }
  const EV = {
    frogArrive: { w: 3, cd: 25, ok: () => frogs().length < 5, run: () => spawnFrogFromEdge(frogs().length % 5) },
    drizzle: { w: 2, cd: 50, ok: () => W.mode === 'calm', run: () => setMode('drizzle', rand(14, 20)) },
    shower: { w: 2.5, cd: 90, ok: () => W.mode === 'calm' && N8.time - W.lastShower > 85, run: () => { setMode('shower', rand(17, 22)); for (const f of frogs()) if (f.state === 'sleep') { f.state = 'sit'; f.idleT = 0; f.setEmo('joy', 2); } } },
    sunny: { w: 1.5, cd: 60, ok: () => W.mode === 'calm', run: () => setMode('sunny', rand(18, 26)) },
    golden: { w: 1, cd: 90, ok: () => W.mode === 'calm' && N8.time > 120, run: () => setMode('golden', rand(22, 30)) },
    wind: { w: 2, cd: 35, ok: () => true, run: () => { W.gustT = 6; A.whoosh(); for (let i = 0; i < 7; i++) N8.later((i * 400) / 1000, () => dropLeafFromTree(pick(GEO.trees))); umb.rockV += 2; } },
    ducks: { w: 3, cd: 60, ok: () => !has('ducks') && N8.bigPuddles(9000).length > 0, run: () => { const fam = addActor(new N8.DuckFamily()); A.quack(0.7, 'happy', 0.7); N8.attention = { x: 1350, y: 440, t: N8.time }; } },
    robin: { w: 2, cd: 45, ok: () => !has('robin'), run: () => addActor(new N8.Robin()) },
    snail: { w: 1.5, cd: 80, ok: () => !has('snail') && (W.rain > 0.1 || N8.time - W.lastShower < 60), run: () => addActor(new N8.Snail()) },
    cat: { w: 1.5, cd: 90, ok: () => !has('cat') && N8.time > 100, run: () => addActor(new N8.Cat()) },
    dragonfly: { w: 1.5, cd: 50, ok: () => !has('dragonfly') && W.rain < 0.2, run: () => addActor(new N8.Dragonfly()) },
    boat: { w: 1.5, cd: 70, ok: () => !floaters.some((f) => f.type === 'boat' && f.alive) && N8.bigPuddles(14000).length > 0, run: () => { const p = N8.bigPuddles(14000).sort((a, b) => b.area - a.area)[0]; const sp = N8.waterSpot(p); const b = new N8.Boat(sp[0], sp[1]); floaters.push(b); N8.attention = { x: sp[0], y: sp[1], t: N8.time }; A.chime([72, 76], 0.15, 0.5); } },
    chorus: { w: 3, cd: 55, ok: () => frogs().filter((f) => f.state !== 'held').length >= 2 && N8.melody.length >= 4 && !N8.chorusOn, run: () => startChorus() },
    treeDrip: { w: 1.5, cd: 20, ok: () => true, run: () => { const t = pick(GEO.trees); for (let i = 0; i < 6; i++) N8.later((i * 250) / 1000, () => N8.spawnDrop(t.x + rand(-t.r, t.r) * 0.6, t.base + rand(10, 60), rand(-10, 10), rand(20, 60), 0, 2.2, { z: t.base - t.y })); dropLeafFromTree(t); } },
    leapfrog: { w: 2, cd: 45, ok: () => frogs().filter((f) => f.state === 'sit' || f.state === 'swim').length >= 2, run: () => leapfrog() },
    quarrel: { w: 1.5, cd: 70, ok: () => frogs().filter((f) => f.state === 'sit').length >= 2, run: () => quarrel() },
    butterfly: { w: 2, cd: 28, ok: () => actors.filter((a) => a.type === 'butterfly').length < 3, run: () => { addActor(new N8.Butterfly()); } },
    strider: { w: 2, cd: 40, ok: () => !has('strider') && N8.bigPuddles(6000).length > 0, run: () => { const s = addActor(new N8.Strider()); N8.attention = { x: s.x, y: s.y, t: N8.time }; } },
    sprinkle: { w: 2, cd: 35, ok: () => W.mode === 'calm' && actors.filter((a) => a.type === 'cloud').length < 3, run: () => { const c = addActor(new N8.Cloud(-70, rand(90, 160))); c.vx = 48; c.life = 34; c.passing = true; } },
    sunbeam: { w: 1.5, cd: 40, ok: () => W.mode === 'calm', run: () => { setMode('sunny', 11); A.chime([76, 79, 84], 0.14, 0.4); } },
    breeze: { w: 1.5, cd: 25, ok: () => true, run: () => { W.breeze = { x: -40, dir: 1 }; W.gustT = 2.5; A.whoosh(); } },
    flock: { w: 1.5, cd: 40, ok: () => !has('flock'), run: () => addActor(new N8.Flock()) },
    reprise: { w: 2, cd: 30, ok: () => N8.melody.length >= 3, run: () => N8.reprise() },
    lostDuckling: { w: 1.5, cd: 80, ok: () => has('ducks') && N8.bigPuddles(4000).length >= 2, run: () => lostDuckling() },
  };
  const OPENING = [[2.5, 'frogLeap'], [8, 'hint'], [13, 'butterfly'], [19, 'frogArrive'], [26, 'sprinkle'], [33, 'strider'], [40, 'wind'], [47, 'ducks'], [55, 'flock'], [63, 'drizzle'], [72, 'robin'], [84, 'sunbeam'], [96, 'shower'], [106, 'butterfly'], [115, 'flock'], [124, 'chorus'], [134, 'snail'], [144, 'dragonfly'], [154, 'cat'], [164, 'reprise'], [174, 'breeze'], [184, 'frogArrive'], [194, 'boat']];
  const director = (N8.director = { next: 0, last: {}, openIdx: 0, lastName: '', lastEventT: 0 });
  const MICRO = ['butterfly', 'flock', 'breeze', 'strider', 'sprinkle', 'treeDrip', 'sunbeam', 'dragonfly', 'frogArrive', 'reprise', 'robin'];
  function runMicro() {
    const opts = MICRO.filter((n) => n !== director.lastName && EV[n] && EV[n].ok() && (N8.time - (director.last[n] || -999)) > Math.min(EV[n].cd, 20));
    for (let i = opts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp; }
    for (const n of opts) if (runEvent(n)) return true;
    return false;
  }
  function runEvent(name) {
    const e = EV[name];
    if (name === 'hint') { hint(); return true; }
    if (name === 'frogLeap') {
      const f = frogs()[0]; if (!f || f.state === 'held') return false;
      const p = N8.bigPuddles(20000).sort((a, b) => b.area - a.area)[0]; if (!p) return false;
      const sp = N8.waterSpot(p);
      f.state = 'sit'; f.setEmo('joy', 2); A.croak(f.voice + 5, 'cheer', panOf(f.x));
      f.jumpTo(Math.min(sp[0], f.x - 90), Math.max(sp[1], f.y + 40), 150, 1.0);
      return true;
    }
    if (!e || !e.ok()) return false;
    e.run(); director.last[name] = N8.time; director.lastName = name; director.lastEventT = N8.time;
    stats.events.push([Math.round(N8.time), name]);
    return true;
  }
  N8.runEvent = runEvent;
  function updateDirector(dt) {
    const t = N8.time, idle = t - stats.lastInput > 5;
    if (director.openIdx < OPENING.length && t >= OPENING[director.openIdx][0]) {
      const name = OPENING[director.openIdx][1]; director.openIdx++;
      if (!runEvent(name) && name !== 'hint') runMicro();
      director.next = Math.max(director.next, t + 9);
      return;
    }
    if (director.openIdx >= OPENING.length && t >= director.next) {
      const cands = Object.keys(EV).filter((n) => n !== director.lastName && (t - (director.last[n] || -999)) > EV[n].cd && EV[n].ok());
      if (!cands.length) { director.next = t + 4; return; }
      let tot = 0; for (const n of cands) tot += EV[n].w;
      let r = Math.random() * tot, chosen = cands[0];
      for (const n of cands) { r -= EV[n].w; if (r <= 0) { chosen = n; break; } }
      runEvent(chosen);
      // when nobody is playing, the world brings something new sooner
      director.next = t + (idle ? rand(6, 9) : rand(11, 16));
      return;
    }
    // never let the world go quiet: something small and new at least every ~9 s when idle
    if (t - director.lastEventT > (idle ? 8 : 14)) { if (!runMicro()) director.lastEventT = t - 5; }
  }
  function dropLeafFromTree(t) {
    if (floaters.filter((f) => f.alive).length > 45) return;
    const x = t.x + rand(-t.r, t.r) * 0.8, gy = rand(Math.max(470, t.base + 120), 1000);
    const lf = new N8.Leaf(x, gy, { z: gy - t.y + rand(-20, 20) });
    floaters.push(lf);
  }
  N8.dropLeafFromTree = dropLeafFromTree;
  // invitation: the first frog points at a puddle and a soft ring glows there
  const hints = (N8.hints = []);
  function hint() {
    const f = frogs()[0]; const p = N8.bigPuddles(6000).sort((a, b) => b.area - a.area)[0];
    if (!p) return;
    const sp = N8.waterSpot(p);
    hints.push({ x: sp[0], y: sp[1], t: 0, life: 6 });
    if (f && f.state !== 'held') { f.gest('point', 3); f.pointA = Math.atan2(sp[1] - f.y, (sp[0] - f.x) * f.dir); f.setEmo('happy', 3); A.croak(f.voice + 2, 'happy', panOf(f.x)); if (f.state === 'sleep') f.state = 'sit'; }
    N8.drop(sp[0], sp[1], 6, 0.5, 0.1);
  }
  N8.hint = hint;
  function leapfrog() {
    const fs = frogs().filter((f) => f.state === 'sit' || f.state === 'swim');
    const pud = N8.bigPuddles(4000);
    let k = 0;
    fs.slice(0, 3).forEach((f, i) => {
      for (let j = 0; j < 3; j++) N8.later(((i * 0.45 + j * 1.6) * 1000 + k) / 1000, () => { if (f.state === 'sit' || f.state === 'swim') { f.setEmo('joy', 1.5); const p = pick(pud); const sp = N8.waterSpot(p); if (sp) f.jumpTo(sp[0], sp[1], 100, 0.8); } });
    });
    N8.discover('event:leapfrog', true);
  }
  function quarrel() {
    const fs = frogs().filter((f) => f.state === 'sit'); if (fs.length < 2) return;
    const a = fs[0], b = fs[1];
    // a bumps into b: b gets cross, a is sorry, then they make up
    b.setEmo('angry', 3.5); b.gest('cross', 3.5); A.croak(b.voice - 5, 'grumpy', panOf(b.x)); N8.icon('anger', b.x + 18 * b.s, b.y - 75 * b.s);
    a.setEmo('sad', 3.5); a.gest('droop', 3.5); A.croak(a.voice - 3, 'sad', panOf(a.x));
    a.dir = b.x > a.x ? 1 : -1; b.dir = -a.dir;
    N8.later((3200) / 1000, () => { if (a.state !== 'held') { a.setEmo('shy', 2); a.gest('wave', 2); } });
    N8.later((4400) / 1000, () => { if (b.state !== 'held') { b.setEmo('happy', 2.5); b.gest('up', 1.5); A.croak(b.voice + 4, 'happy', panOf(b.x)); } if (a.state !== 'held') { a.setEmo('joy', 2.5); a.gest('up', 1.5); } N8.icon('heart', (a.x + b.x) / 2, Math.min(a.y, b.y) - 80); });
    N8.attention = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: N8.time };
  }
  function lostDuckling() {
    const fam = actors.find((a) => a.type === 'ducks'); if (!fam) return;
    const k = fam.kids[fam.kids.length - 1];
    const ps = N8.bigPuddles(4000).filter((p) => p.id !== (fam.pud && fam.pud.id));
    if (!ps.length) return;
    const sp = N8.waterSpot(pick(ps));
    k.x = sp[0]; k.y = sp[1]; k.z = 40; k.vz = 0; k.lost = true; k.setEmo('sad', 6); A.peep(0.9, 0.8, panOf(k.x));
    fam.mom.setEmo('surprised', 2); A.quack(0.9, 'alarm', panOf(fam.mom.x));
    N8.later((14000) / 1000, () => { if (k.lost) fam.seek = k; });
    N8.attention = { x: k.x, y: k.y, t: N8.time };
  }

  // ======================= frog chorus (plays back your melody) =======================
  function startChorus() {
    const fs = frogs().filter((f) => f.state !== 'held');
    if (fs.length < 2 || N8.melody.length < 3) return;
    N8.chorusOn = true; stats.chorus++;
    const leader = fs[0];
    leader.gest('conduct', 3.2 + N8.melody.length * 0.42); leader.setEmo('happy', 4);
    for (const f of fs) { if (f.state === 'sleep') { f.state = 'sit'; f.idleT = 0; } f.dir = f.x < leader.x ? 1 : -1; }
    const mel = N8.melody.slice(-10);
    const t0 = mel[0].t;
    let tt = 1.2;
    mel.forEach((n, i) => {
      const dt = i === 0 ? 0 : clamp(n.t - mel[i - 1].t, 0.22, 0.6);
      tt += dt;
      const singer = fs[1 + (i % (fs.length - 1))] || fs[0];
      N8.later((tt * 1000) / 1000, () => {
        if (!singer || singer.state === 'held') return;
        singer.singT = 0.45; singer.setEmo('sing', 0.8); singer.headBob = 1;
        A.croak(n.m - 12, 'sing', panOf(singer.x), true);
        A.water(n.m, 0.45, { timbre: 'glass', pan: panOf(singer.x), prio: true });
        N8.icon('note', singer.x + rand(-8, 8), singer.y - 80 * singer.s, { s: 1 + singer.s * 0.5, col: RAINBOW[i % 7], kind: i % 2 === 0, life: 2 });
        const wx = singer.state === 'swim' ? singer.x : singer.x, wy = singer.state === 'swim' ? singer.y : singer.y + 20;
        if (N8.isWater(wx, wy)) N8.drop(wx, wy, 8 * singer.s, 0.5, 0.1);
        N8.addPaint(singer.x, singer.y, 50, 0.08);
      });
    });
    N8.later(((tt + 0.8) * 1000) / 1000, () => {
      N8.chorusOn = false; cheerAll('joy');
      const root = mel[mel.length - 1].m;
      A.hum([root - 12, root - 5, root], 3.2);
      if (N8.U) N8.U.flash = 1;
      for (const w of GEO.windows) if (Math.random() < 0.3) N8.lights.add(w);
      N8.discover('chorus:' + Math.min(3, stats.chorus));
      bloomFlowerNear(leader.x, leader.y); bloomFlowerNear(rand(100, 1300), 500);
    });
    N8.attention = { x: leader.x, y: leader.y, t: N8.time };
  }
  N8.startChorus = startChorus;
  N8.lights = new Set();

  // ======================= input =======================
  const pointers = new Map();
  function hitActor(x, y) {
    let best = null, bp = -1;
    const all = actors.flatMap((a) => (a.type === 'ducks' ? a.members() : [a])).concat(floaters.filter((f) => f.alive));
    for (const a of all) {
      if (a.alive === false || !a.hit || !a.hit(x, y)) continue;
      const pr = a.type === 'leaf' ? 1 : a.type === 'cloud' ? 2 : 3;
      const d = Math.hypot(a.x - x, (a.y - y));
      const score = pr * 1000 - d;
      if (score > bp) { bp = score; best = a; }
    }
    return best;
  }
  function onDown(e) {
    A.init();
    const [x, y] = N8.toWorld(e.clientX, e.clientY);
    stats.lastInput = N8.time;
    const P = { id: e.pointerId, x0: x, y0: y, x, y, t0: N8.time, moved: 0, target: null, mode: '', lastNoteX: x, lastNoteY: y, carry: 0, steps: 0, lastPud: null, foot: 0 };
    const a = hitActor(x, y);
    if (a) { P.mode = 'actor'; P.target = a; }
    else if (N8.inUmbrella(x, y)) { P.mode = 'umb'; P.ang = Math.atan2(y - umb.cy, x - umb.cx); }
    else if (y < 250 && !treeAt(x, y)) P.mode = 'sky';
    else if (treeAt(x, y)) { P.mode = 'tree'; P.tree = treeAt(x, y); }
    else if (N8.isWater(x, y)) P.mode = 'water';
    else if (y < 312) P.mode = 'house';
    else if (x < 968 && y < GEO.leftCurbY(x) - 4) P.mode = 'field';
    else P.mode = 'ground';
    if (P.mode === 'water') P.carry = 0;
    pointers.set(e.pointerId, P);
    N8.attention = { x, y, t: N8.time };
  }
  function treeAt(x, y) { for (const t of GEO.trees) if (Math.hypot((x - t.x) / t.r, (y - t.y) / (t.r * 0.9)) < 1) return t; return null; }
  function onMove(e) {
    const P = pointers.get(e.pointerId); if (!P) return;
    const [x, y] = N8.toWorld(e.clientX, e.clientY);
    const dx = x - P.x, dy = y - P.y, seg = Math.hypot(dx, dy);
    P.moved += seg;
    const px = P.x, py = P.y; P.x = x; P.y = y;
    N8.attention = { x, y, t: N8.time };
    stats.lastInput = N8.time;
    if (P.moved < 10 && N8.time - P.t0 < 0.25) return;
    if (!P.dragging) { P.dragging = true; stats.drags++; startDrag(P); }
    if (P.mode === 'held') { const a = P.target; a.x = x; a.y = y + (a.type === 'frog' ? 40 * a.s : a.type === 'duckling' ? 14 * a.s : 0); if (a.type === 'cloud') a.y = clamp(y, 60, 200); return; }
    if (P.mode === 'umb') {
      const ang = Math.atan2(y - umb.cy, x - umb.cx); let d = ang - P.ang; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      umb.spin += d; umb.spinV = d / Math.max(0.016, 1 / 60) * 0.5; P.ang = ang;
      P.spinAcc = (P.spinAcc || 0) + Math.abs(d);
      if (P.spinAcc > 0.9) { P.spinAcc = 0; umb.shake(0.5); A.swish(0.5, panOf(umb.cx)); const k = ((Math.floor(umb.spin * 2.5) % 8) + 8) % 8; A.water(N8.SCALE[8 + k] + 12, 0.35, { timbre: 'glass', pan: panOf(umb.cx) }); N8.discover('umbrella:drag'); }
      return;
    }
    if (P.mode === 'sky' && P.cloud) { P.cloud.x = x; P.cloud.y = clamp(y, 60, 200); return; }
    // stroke through water / ground
    const steps = Math.max(1, Math.ceil(seg / 9));
    for (let i = 1; i <= steps; i++) {
      const sx = px + dx * i / steps, sy = py + dy * i / steps;
      const inW = N8.isWater(sx, sy);
      if (inW) {
        N8.drop(sx, sy, 6 * pscale(sy), 0.16 + Math.min(0.25, seg * 0.004), 0.05);
        P.carry = Math.min(0.05, P.carry + N8.moveWater(sx - dx / steps, sy - dy / steps, sx, sy, 0.004) * 0.2 + 0.0015);
        const pud = N8.puddleAt(sx, sy);
        const far = Math.hypot(sx - P.lastNoteX, sy - P.lastNoteY);
        if (pud && (pud !== P.lastPud || far > 85)) { const rr = N8.playAt(sx, sy, 0.38, 'drag'); if (rr) N8.ensTap(rr.Z, sx, sy, rr.m); P.lastNoteX = sx; P.lastNoteY = sy; P.lastPud = pud; A.bubble(0.5); }
        if (i === steps) { const Zd = N8.zoneAt(sx, sy); N8.addTint(sx, sy, 16, Zd.rgb, 0.05); if (Math.random() < 0.08) N8.addFlot('bubble', sx, sy, { s: 0.7 }); }
        // push floaters
        const fl = N8.floaterAt(sx, sy, 50); if (fl && fl.state === 'float') { fl.vx += dx * 3; fl.vy += dy * 3; }
      } else {
        P.lastPud = null;
        if (P.carry > 0.002 && GEO.isRoad(sx, sy)) { N8.addWater(sx, sy, 10, P.carry * 0.35); P.carry *= 0.85; N8.addWet(sx, sy, 8, 0.6); if (!P.channel) { P.channel = true; N8.discover('water:channel'); } }
        P.foot += Math.hypot(dx / steps, dy / steps);
        if ((P.foot > 26 || P.steps === 0) && sy > 320 && !(P.mode === 'field')) {
          P.foot = 0; P.steps++;
          const side = P.steps % 2 ? 1 : -1, ang = Math.atan2(dy, dx);
          decals.push({ k: 'foot', x: sx - Math.sin(ang) * 6 * side, y: sy + Math.cos(ang) * 3 * side, rot: ang + Math.PI / 2, s: pscale(sy) * 1.1, life: 50, max: 50 });
          N8.addWet(sx, sy, 6, 0.4);
          if (P.steps % 2 === 0) A.pat(0.35, panOf(sx));
          if (P.steps === 6) N8.discover('ground:walk');
        }
      }
    }
    N8.addPaint(x, y, 34, 0.012 * Math.min(10, seg));
  }
  function startDrag(P) {
    if (P.mode === 'actor') {
      const a = P.target;
      if (a.pick && a.pick()) { P.mode = 'held'; N8.discover('pick:' + a.type, true); }
      else P.mode = N8.isWater(P.x0, P.y0) ? 'water' : 'ground';
    } else if (P.mode === 'sky') {
      let c = hitActor(P.x0, P.y0); if (c && c.type === 'cloud') P.cloud = c;
      else { P.cloud = newCloud(P.x0, P.y0); }
    } else if (P.mode === 'water') {
      A.splash(0.25, panOf(P.x0));
    }
  }
  function newCloud(x, y) {
    const cl = actors.filter((a) => a.type === 'cloud' && a.alive);
    if (cl.length >= 3) { cl[0].tap(); return cl[0]; }
    const c = addActor(new N8.Cloud(x, y)); A.swish(0.5, panOf(x)); N8.discover('cloud:new'); return c;
  }
  function onUp(e) {
    const P = pointers.get(e.pointerId); if (!P) return;
    pointers.delete(e.pointerId);
    if (P.mode === 'held') { const a = P.target; a.drop(P.x, P.y + (a.type === 'frog' ? 40 * a.s : 0)); N8.discover('drop:' + a.type + ':' + (N8.isWater(P.x, P.y + 20) ? 'water' : N8.inUmbrella(P.x, P.y) ? 'umbrella' : 'ground')); return; }
    if (P.dragging) { if (P.mode === 'water' || P.mode === 'ground') N8.discover('drag:' + P.mode, true); return; }
    tap(P, P.x0, P.y0);
  }
  function tap(P, x, y) {
    stats.taps++;
    let res = '';
    switch (P.mode) {
      case 'actor': { const a = P.target; res = a.type + ':' + (a.tap ? a.tap(x, y) : 'none'); N8.select(a); break; }
      case 'umb': res = 'umbrella:' + umb.tap(x); break;
      case 'sky': {
        const W2 = N8.weather;
        if (W2.rainbow > 0.4 && Math.abs(Math.hypot(x - 1210, y - 720) - 532) < 50) { A.chime([60, 62, 64, 67, 69, 72, 74, 76], 0.07, 1); for (let i = 0; i < 8; i++) N8.icon('sparkle', x + rand(-40, 40), y + rand(-20, 20), { s: 1.2 }); res = 'rainbow:tap'; N8.U.flash = 0.6; break; }
        newCloud(x, y); res = 'sky:cloud'; break;
      }
      case 'tree': { const t = P.tree; A.rustle(1, panOf(t.x)); for (let i = 0; i < 3; i++) dropLeafFromTree(t); for (let i = 0; i < 8; i++) N8.spawnDrop(t.x + rand(-t.r, t.r) * 0.7, t.base + rand(20, 160), rand(-20, 20), rand(10, 50), 0, 2, { z: t.base - t.y + rand(0, 40) + 60 }); res = 'tree:shake'; const rb = actors.find((a) => a.type === 'robin' && a.state === 'perch'); if (rb) { rb.perchT = 0; res = 'tree:robin'; } break; }
      case 'house': {
        let best = null, bd = 60;
        for (const w of GEO.windows) { const d = Math.hypot(w.x - x, w.y - y); if (d < bd) { bd = d; best = w; } }
        if (best) { if (N8.lights.has(best)) N8.lights.delete(best); else N8.lights.add(best); A.chime([pick([72, 74, 76, 79, 81])], 0, 0.6); res = 'house:window'; }
        else { A.pat(0.3); res = 'house:wall'; }
        break;
      }
      case 'water': {
        const r = N8.playAt(x, y, 0.85, 'tap');
        const p = r ? r.p : N8.puddleAt(x, y);
        const big = p ? p.size : 0.3;
        N8.drop(x, y, (7 + big * 7) * pscale(y), 0.75 + big * 0.5, 0.65);
        N8.splash(x, y, 0.7 + big * 0.3);
        A.splash(0.5, panOf(x));
        N8.lastSplash = { x, y, t: N8.time, power: 0.7 + big * 0.5 };
        // splashes land on the dry rim as dark wet spots that dry slowly
        for (let i = 0; i < 3; i++) { const a = rand(0, 6.28), d = rand(40, 90) * pscale(y); const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d * 0.4; if (!N8.isWater(sx, sy)) { decals.push({ k: 'spot', x: sx, y: sy, r: rand(2.5, 4.5) * pscale(y), life: 50, max: 50 }); N8.addWet(sx, sy, 6, 0.5); } }
        // stomping in one spot makes it muddy
        N8.tapHist = (N8.tapHist || []).filter((h) => N8.time - h.t < 2.2); N8.tapHist.push({ x, y, t: N8.time });
        const near = N8.tapHist.filter((h) => Math.hypot(h.x - x, h.y - y) < 40).length;
        if (near >= 3) { N8.addMud(x, y, 40, 0.35); N8.discover('water:mud'); }
        for (const a of actors) {
          if (a.type === 'robin' && Math.hypot(a.x - x, a.y - y) < 140) a.startle();
          if (a.type === 'snail' && Math.hypot(a.x - x, (a.y - y) * 1.5) < 140) a.hide();
        }
        let react = 'none';
        if (r) react = N8.puddleTap(x, y, r);
        res = 'water:' + (r ? r.Z.id + ':' + react : 'none');
        break;
      }
      case 'field': {
        A.rustle(0.7, panOf(x));
        if (flowers.length < 90) { addFlower(x, y); A.chime([pick([76, 79, 81, 84])], 0, 0.5); }
        N8.addPaint(x, y, 70, 0.2);
        res = 'field:flower'; break;
      }
      default: {
        const s = pscale(y), side = (stats.taps % 2) ? 1 : -1;
        decals.push({ k: 'foot', x: x + side * 7 * s, y, rot: Math.PI / 2 * 0 + rand(-0.2, 0.2), s: s * 1.1, life: 50, max: 50 });
        N8.addWet(x, y, 7, 0.5); A.pat(0.8, panOf(x));
        for (let i = 0; i < 4; i++) N8.spawnDrop(x, y, rand(-40, 40), rand(-10, 10), rand(60, 120), 1.4, { quiet: true });
        res = 'ground:step';
      }
    }
    if (res) N8.discover(res);
    return res;
  }
  N8.tapWorld = function (x, y) { const P = { x0: x, y0: y, x, y, mode: '' }; const a = hitActor(x, y); if (a) { P.mode = 'actor'; P.target = a; } else if (N8.inUmbrella(x, y)) P.mode = 'umb'; else if (y < 250 && !treeAt(x, y)) P.mode = 'sky'; else if (treeAt(x, y)) { P.mode = 'tree'; P.tree = treeAt(x, y); } else if (N8.isWater(x, y)) P.mode = 'water'; else if (y < 312) P.mode = 'house'; else if (x < 968 && y < GEO.leftCurbY(x) - 4) P.mode = 'field'; else P.mode = 'ground'; return tap(P, x, y); };
  function bindInput() {
    const el = document.getElementById('fx');
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) { } onDown(e); }, { passive: false });
    el.addEventListener('pointermove', (e) => { e.preventDefault(); onMove(e); }, { passive: false });
    el.addEventListener('pointerup', (e) => { e.preventDefault(); A.init(); onUp(e); }, { passive: false });
    el.addEventListener('pointercancel', (e) => { onUp(e); }, { passive: false });
    el.addEventListener('touchend', () => A.init(), { passive: true });
    document.addEventListener('visibilitychange', () => { if (A.ctx) { if (document.hidden) A.ctx.suspend(); else A.ctx.resume(); } });
  }

  // ======================= init / update / draw =======================
  N8.worldInit = function () {
    bindInput();
    // first resident: a frog sitting by the big puddle, dozing a little
    const f = new N8.Frog(1004, 690, { hue: 0, leader: true });
    f.dir = -1; f.setEmo('sleepy', 6); actors.push(f);
    // a few leaves already resting on the water / ground
    for (let i = 0; i < 9; i++) { const x = rand(150, 1250), y = rand(520, 1000); floaters.push(new N8.Leaf(x, y)); }
    setMode('calm', 0);
  };
  const timers = [];
  N8.later = function (sec, fn) { timers.push({ t: N8.time + sec, fn }); };
  N8.worldUpdate = function (dt) {
    for (let i = timers.length - 1; i >= 0; i--) if (N8.time >= timers[i].t) { const f = timers[i].fn; timers.splice(i, 1); try { f(); } catch (e) { (N8.errors = N8.errors || []).push(String(e)); } }
    updateWeather(dt);
    updateDirector(dt);
    umb.update(dt);
    for (let i = actors.length - 1; i >= 0; i--) { const a = actors[i]; a.update(dt); if (a.alive === false) actors.splice(i, 1); }
    for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; if (f.state !== 'held') f.update(dt); if (!f.alive) floaters.splice(i, 1); }
    N8.updateParts(dt);
    N8.ensUpdate(dt);
    for (const fl of flowers) fl.grow = Math.min(1, fl.grow + dt * 0.7);
    for (let i = hints.length - 1; i >= 0; i--) { const h = hints[i]; h.t += dt; if (h.t > h.life) hints.splice(i, 1); else if ((h.t % 1.5) < dt) N8.drop(h.x, h.y, 6 * pscale(h.y), 0.35, 0.05); }
    // gentle re-invitation if nobody plays for a while
    if (N8.time - stats.lastInput > 26 && N8.time > 30 && (N8.time - (N8.lastHint || 0)) > 26) { N8.lastHint = N8.time; hint(); }
    // accumulated audience: windows light up as more music is made
    const want = Math.min(GEO.windows.length, Math.floor(stats.notes / 5 + N8.discoveries.size / 6));
    if (N8.lights.size < want && Math.random() < dt * 0.6) { const off = GEO.windows.filter((w) => !N8.lights.has(w)); if (off.length) N8.lights.add(pick(off)); }
    // flowers grow where lots of music was painted
    if (Math.random() < dt * 0.15 && N8.PAINTMAP.total > 3) { const sp = flowerSpots(); for (const s of sp) if (N8.paintAt(s[0], s[1]) > 0.55 && flowers.length < 90) { addFlower(s[0], s[1]); break; } }
  };
  function drawLights(ctx) {
    const t = N8.time;
    for (const w of N8.lights) {
      const fl = 0.85 + Math.sin(t * 3 + w.x) * 0.08;
      const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.w * 1.8);
      g.addColorStop(0, 'rgba(255,214,140,' + (0.55 * fl).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g; ctx.fillRect(w.x - w.w * 2, w.y - w.w * 2, w.w * 4, w.w * 4);
      ctx.fillStyle = 'rgba(255,222,150,' + (0.85 * fl).toFixed(3) + ')'; ctx.fillRect(w.x - w.w * 0.42, w.y - w.h * 0.45, w.w * 0.84, w.h * 0.9);
    }
  }
  N8.drawWorld = function (ctx) {
    N8.drawDecals(ctx);
    N8.drawFlot(ctx);
    drawLights(ctx);
    for (const h of hints) {
      const a = Math.sin(Math.min(1, h.t / 0.5) * Math.PI / 2) * Math.max(0, 1 - h.t / h.life);
      for (let k = 0; k < 3; k++) { const r = ((h.t * 0.7 + k / 3) % 1); ctx.strokeStyle = 'rgba(255,250,220,' + (a * (1 - r) * 0.9).toFixed(3) + ')'; ctx.lineWidth = 3; SPR.ellipse(ctx, h.x, h.y, 20 + r * 70 * pscale(h.y), (20 + r * 70 * pscale(h.y)) * 0.32); ctx.stroke(); }
    }
    // sky things first
    for (const a of actors) if (a.type === 'cloud') a.draw(ctx);
    // ground things sorted by depth
    const list = [];
    for (const a of actors) { if (a.type === 'cloud') continue; if (a.type === 'ducks') { for (const m of a.members()) list.push(m); } else list.push(a); }
    for (const f of floaters) list.push(f);
    for (const fl of flowers) list.push({ y: fl.y, fl });
    for (const pd of N8.pads) list.push(pd);
    list.push({ y: umb.baseY - 40, umb: true });
    list.sort((a, b) => (a.type === 'pad' ? a.y - 30 : a.y) - (b.type === 'pad' ? b.y - 30 : b.y));
    N8.drawSelection(ctx);
    const held = [];
    for (const it of list) {
      if (it.umb) { SPR.umbrella(ctx, umb); continue; }
      if (it.fl) { SPR.flower(ctx, it.fl); continue; }
      if (it.state === 'held' || it.held) { held.push(it); continue; }
      it.draw(ctx);
    }
    N8.drawParts(ctx);
    for (const it of held) it.draw(ctx);
  };
  N8.drawReflections = function (ctx) {
    ctx.save(); ctx.translate(0, umb.baseY); ctx.scale(1, -1.22); ctx.translate(0, -umb.baseY);
    SPR.umbrella(ctx, umb, true); ctx.restore();
    for (const a of actors) { if (a.type === 'ducks') a.members().forEach((m) => m.drawRefl(ctx)); else if (a.drawRefl) a.drawRefl(ctx); }
    for (const f of floaters) f.drawRefl && f.drawRefl(ctx);
    for (const p of N8.pads) p.drawRefl(ctx);
  };

  // ======================= debug / test hooks =======================
  N8.debug = {
    state() {
      return {
        t: +N8.time.toFixed(1), notes: stats.notes, taps: stats.taps, drags: stats.drags, disc: N8.discoveries.size, frogs: frogs().length,
        actors: actors.map((a) => a.type), floaters: floaters.length, flowers: flowers.length, decals: decals.length, lights: N8.lights.size,
        puddles: N8.DEPTH.puddles.length, water: +N8.totalWater().toFixed(1), paint: +N8.PAINTMAP.total.toFixed(2), umbFill: umb.fill.reduce((s, v) => s + v, 0).toFixed(2),
        weather: W.mode, events: stats.events.slice(), timeline: W.timeline.slice(), melody: N8.melody.length, audioLog: A.log.length,
      };
    },
    pointers() { return pointers.size; },
    plays() { return N8.lastPlays.slice(); },
    band() { return { level: N8.ens.level, unlocked: [...N8.ens.unlocked], joins: N8.ens.joins.slice() }; },
    traces() { return { flotsam: N8.flotsam.length, pads: N8.pads.length, tintCells: N8.tintCells(0.05), spots: decals.filter((d) => d.k === 'spot').length, zones: N8.ZONES.map((z) => [z.id, z.plays, z.level]) }; },
    modeAt(x, y) { const a = hitActor(x, y); if (a) return 'actor:' + a.type; if (N8.inUmbrella(x, y)) return 'umb'; if (y < 250 && !treeAt(x, y)) return 'sky'; if (treeAt(x, y)) return 'tree'; if (N8.isWater(x, y)) return 'water'; if (y < 312) return 'house'; if (x < 968 && y < GEO.leftCurbY(x) - 4) return 'field'; return 'ground'; },
    puddleScreen() { const p = N8.DEPTH.puddles.slice().sort((a, b) => b.area - a.area); return p.slice(0, 6).map((q) => ({ x: q.cx, y: q.cy, area: q.area, note: q.note })); },
  };
})();
