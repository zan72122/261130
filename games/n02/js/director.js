// director.js — time of day, weather, world events, progression, hints
(function () {
  'use strict';
  const G = window.G, M = G.M, TAU = M.TAU;
  const D = (G.Director = { dusk: 0, events: [], log: [], dancing: false });
  let t0 = 0, nextEvent = 9, lastTouch = 0, hintT = 7, hintIdx = 0;
  const DAY = 330; // seconds per day cycle
  D.phase0 = 0.12;
  const weather = { cloud: 0.35, rain: 0, rainbow: 0, fog: 0, wind: 0 };
  D.weather = weather;
  const tgt = { cloud: 0.35, rain: 0, rainbow: 0 };
  D.bird = null; D.fly = null; D.hats = [];

  // keyframes of the day: [phase, keyCol, ambTop, skyTop, skyBot, bgTint, grade, night, sun, glow]
  const KF = [
    [0.0, [0.95, 0.9, 0.96], [0.62, 0.6, 0.7], [0.8, 0.82, 0.95], [1.0, 0.88, 0.86], [0.97, 0.96, 0.99], [1, 0.98, 1.02], 0.15, 0.3, 0.2],
    [0.14, [1.0, 0.98, 0.95], [0.64, 0.63, 0.68], [0.8, 0.89, 0.98], [0.98, 0.96, 0.92], [1.0, 1.0, 1.0], [1, 1, 1], 0, 0.6, 0],
    [0.5, [1.02, 0.98, 0.93], [0.66, 0.63, 0.66], [0.76, 0.87, 0.98], [0.99, 0.97, 0.9], [1.02, 1.0, 0.98], [1.02, 1.0, 0.98], 0, 0.85, 0],
    [0.64, [1.06, 0.93, 0.8], [0.68, 0.6, 0.6], [0.9, 0.86, 0.82], [1.0, 0.86, 0.66], [1.04, 0.98, 0.92], [1.06, 0.98, 0.9], 0, 1.0, 0.1],
    [0.75, [1.05, 0.83, 0.76], [0.66, 0.56, 0.64], [0.74, 0.6, 0.82], [1.0, 0.72, 0.62], [1.02, 0.93, 0.92], [1.06, 0.94, 0.96], 0.2, 0.7, 0.4],
    [0.85, [0.82, 0.78, 0.98], [0.56, 0.54, 0.7], [0.32, 0.34, 0.58], [0.72, 0.56, 0.72], [0.9, 0.87, 0.97], [0.96, 0.94, 1.04], 1.0, 0.0, 1.0],
    [0.93, [0.85, 0.82, 0.96], [0.58, 0.56, 0.7], [0.5, 0.52, 0.75], [0.9, 0.72, 0.8], [0.93, 0.91, 0.98], [0.98, 0.96, 1.02], 0.6, 0.1, 0.6],
    [1.0, [0.95, 0.9, 0.96], [0.62, 0.6, 0.7], [0.8, 0.82, 0.95], [1.0, 0.88, 0.86], [0.97, 0.96, 0.99], [1, 0.98, 1.02], 0.15, 0.3, 0.2],
  ];
  function sample(p) {
    let i = 0;
    while (i < KF.length - 2 && KF[i + 1][0] < p) i++;
    const a = KF[i], b = KF[i + 1];
    const k = M.sstep(0, 1, (p - a[0]) / (b[0] - a[0]));
    const out = [];
    for (let j = 1; j < a.length; j++) out.push(Array.isArray(a[j]) ? M.mixc(a[j], b[j], k) : M.lerp(a[j], b[j], k));
    return out;
  }

  D.init = function () {
    t0 = 0;
    lastTouch = 0;
  };
  D.touched = function () { lastTouch = G.simTime(); hintT = 9; };

  // ---------- progression ----------
  const residentsAt = [24, 62, 110, 165, 235];
  let resIdx = 0;
  function progression(t) {
    const T = G.Tools, S = G.stats;
    if (!T.unlocked.cherry && t > 35 && (S.puddings >= 1 || S.scoops >= 2 || t > 70)) T.unlock('cherry');
    if (!T.unlocked.cream && t > 80 && (S.cherries >= 2 || t > 130)) T.unlock('cream');
    if (!T.unlocked.pitcher && t > 130 && (S.creams >= 3 || t > 190)) T.unlock('pitcher');
    if (resIdx < residentsAt.length && t > residentsAt[resIdx]) { resIdx++; queue('newResident'); }
    // the mountain grows richer: more caramel from the summit, more bubbles
    const pud = G.pud;
    const rich = M.clamp(t / 200 + (S.taps + S.scoops * 2 + S.pours) / 120, 0, 1);
    D.rich = rich;
    pud.sourceRate = 0.22 + rich * 0.35 + (D.surge > 0 ? 1.5 : 0);
    pud.sourceVol = 0.07 + rich * 0.08 + (D.surge > 0 ? 0.08 : 0);
    pud.capLevel = 0.5 + rich * 0.5;
    pud.capV = 0.84 - rich * 0.1;
    G.bubbleRate = 0.2 + rich * 0.5;
  }

  // ---------- events ----------
  const pending = [];
  function queue(name) { pending.push(name); }
  D.queue = queue;
  const EV = {};
  function chars() { return G.Chars.list.filter((c) => !c.sleeping && ['pud', 'plate', 'ladder'].includes(c.loc.m)); }
  // residents that can be asked to do something (their current small task is dropped)
  function idleChars() {
    const cs = chars().filter((c) => !c.carry && (!c.act || c.act.k !== 'custom') && c.loc.m !== 'ladder');
    for (let i = cs.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [cs[i], cs[j]] = [cs[j], cs[i]]; }
    return cs.map((c) => { c.plan = c.plan || []; return c; });
  }
  function claim(c) { c.plan = []; c.act = null; return c; }

  EV.caramelSurge = () => {
    D.surge = 4;
    G.pud.capLevel = 1.2;
    for (let k = 0; k < 6; k++) G.pud.spawnAgent(M.wrap01((Math.random() - 0.5) * 0.5), G.pud.capV - 0.02, 0.16 + Math.random() * 0.12, 0.07 + Math.random() * 0.04);
    if (G.Audio) G.Audio.glug();
    for (let k = 0; k < 6; k++) setTimeout(() => G.FX.bubble(M.wrap01((Math.random() - 0.5) * 0.3), 0.8 + Math.random() * 0.1, 1.2), k * 300);
    for (const c of chars()) if (c.loc.m === 'pud' && c.loc.v > 0.45) G.Chars.feelSeq(c, [['surprised', 0.8], [c.def.sweet > 0.7 ? 'yum' : 'laugh', 1.6]]);
    return true;
  };
  EV.newResident = () => {
    const n = G.Chars.list.length;
    if (n >= 7) return false;
    const fromLeft = Math.random() < 0.5;
    const W = G.view.W, H = G.view.H, U = G.view.unit;
    const dest = { m: 'plate', a: fromLeft ? -1.15 : 1.15, r: 2.75 };
    const c = G.Chars.add(n, { m: 'enter', x: fromLeft ? -40 * U : W + 40 * U, y: H - 30 * U, tx: fromLeft ? 60 * U : W - 60 * U, dest });
    c.face = fromLeft ? 1 : -1;
    setTimeout(() => {
      for (const o of G.Chars.list) if (o !== c && !o.sleeping && Math.random() < 0.8) { o.gest = 'wave'; o.gestT = 2; G.Chars.feel(o, 'happy', 1.4, Math.random() < 0.5); }
      if (G.Audio) G.Audio.voice(c.def.pitch, 'hello', c.id);
    }, 2500);
    return true;
  };
  EV.bird = () => {
    if (D.bird) return false;
    const W = G.view.W, U = G.view.unit;
    const w = G.Kitchen.hot.window;
    D.bird = { x: (w.x0 + w.x1) / 2, y: w.y0 + 40 * U, st: 'in', t: 0, face: -1, flap: 0, perch: Math.random() < 0.5 ? 'top' : 'spoon' };
    if (G.Audio) G.Audio.bird();
    return true;
  };
  EV.butterfly = () => {
    if (D.fly) return false;
    const w = G.Kitchen.hot.window;
    D.fly = { x: w.x0, y: w.y0 + 80 * G.view.unit, t: 0, life: 22, col: M.pick(['#ffd1e8', '#d9e8ff', '#fff2a8', '#e2d4ff']), ph: Math.random() * 10 };
    const c = M.pick(idleChars());
    if (c) { G.Chars.feel(c, 'curious', 1.8); c.look = [D.fly.x, D.fly.y]; setTimeout(() => (c.look = null), 4000); }
    return true;
  };
  EV.rain = () => {
    if (tgt.rain > 0) return false;
    tgt.cloud = 1; tgt.rain = 1;
    D.rainT = 32;
    for (const c of chars()) {
      if (c.loc.m === 'plate' && Math.random() < 0.6) { c.carry = c.carry || 'umbrella'; }
      G.Chars.feel(c, c.def.brave > 0.6 ? 'curious' : 'sad', 1.6, Math.random() < 0.6);
    }
    return true;
  };
  EV.kettle = () => { D.kettle(); return true; };
  D.kettle = function () {
    D.steamT = 6;
    if (G.Audio) G.Audio.kettle();
    weather.fog = Math.min(0.7, weather.fog + 0.35);
    for (const c of chars()) if (Math.random() < 0.5) { const s = G.Kitchen.kettleSpout; c.look = [s[0], s[1]]; G.Chars.feel(c, 'curious', 1.2, true); setTimeout(() => (c.look = null), 3000); }
  };
  EV.hiccup = () => {
    const pud = G.pud;
    const doHic = () => {
      pud.poke(M.wrap01((Math.random() - 0.5) * 0.2), 0.5, 1.3, (Math.random() - 0.5) * 2);
      pud.vy -= 0.6;
      G.Chars.onJiggle(0, 0.5, 1.0);
      if (G.Audio) G.Audio.boing(1.6);
    };
    doHic();
    setTimeout(doHic, 900);
    setTimeout(() => { if (Math.random() < 0.6) doHic(); }, 1900);
    return true;
  };
  EV.bubbles = () => {
    for (let k = 0; k < 14; k++) setTimeout(() => G.FX.bubble(M.wrap01((Math.random() - 0.5) * 0.4), 0.15 + Math.random() * 0.7, 0.6 + Math.random()), k * 350);
    return true;
  };
  const LADDER_SPOTS = [[0.085, 0.06, 0.07, 0.38], [0.948, 0.5, 0.965, 0.78], [0.11, 0.45, 0.085, 0.7], [0.82, 0.08, 0.84, 0.34]];
  EV.ladderBuild = () => {
    const I = G.Items;
    const spot = LADDER_SPOTS.find((s) => !I.ladders.some((l) => Math.abs(M.adiff(l.u0, s[0])) < 0.03 && Math.abs(l.v0 - s[1]) < 0.1));
    const cs = idleChars();
    if (!spot || cs.length < 1) return false;
    const builders = cs.slice(0, Math.min(2, cs.length)).map(claim);
    const L = I.addLadder(spot[0], spot[1], spot[2], spot[3], 0);
    builders.forEach((c, i) => {
      c.carry = 'ladder';
      c.plan = G.Chars.planTo(c, { m: 'pud', u: M.wrap01(spot[0] + (i - 0.5) * 0.02), v: Math.max(0.03, spot[1]) });
      c.act = { k: 'custom', t: 3.5, fn: (cc, dt) => { cc.gest = 'hold'; cc.gestT = 0.2; L.build = Math.min(1, L.build + dt * 0.3); }, onEnd: (cc) => { cc.carry = null; L.build = 1; G.Chars.feel(cc, 'proud', 2); if (G.Audio) G.Audio.chime(3); } };
    });
    return true;
  };
  EV.spoonPlant = () => {
    if (G.Items.spoons.length > 10) return false;
    const c = idleChars()[0];
    if (!c) return false;
    claim(c);
    const u = M.wrap01((Math.random() - 0.5) * 0.45), v = 0.25 + Math.random() * 0.5;
    c.carry = 'spoon';
    c.plan = G.Chars.planTo(c, { m: 'pud', u, v });
    c.act = { k: 'custom', t: 1.2, fn: (cc) => { cc.gest = 'hold'; cc.gestT = 0.2; }, onEnd: (cc) => { cc.carry = null; G.Items.addSpoon(cc.loc.u || u, Math.min(0.9, (cc.loc.v || v) + 0.05), (Math.random() - 0.5) * 1.2, 0.5); G.Chars.feel(cc, 'proud', 1.6); if (G.Audio) G.Audio.squish(1); } };
    return true;
  };
  EV.creamTop = () => {
    const top = G.Items.creams.filter((d) => d.v > 0.8).length;
    if (top > 16) return false;
    const c = idleChars()[0];
    if (!c) return false;
    claim(c);
    const u = M.wrap01((Math.random() - 0.5) * 0.3), v = 0.84 + Math.random() * 0.1;
    c.carry = 'cream';
    c.plan = G.Chars.planTo(c, { m: 'pud', u, v: v - 0.04 });
    c.act = { k: 'custom', t: 1, fn: (cc) => { cc.gest = 'hold'; cc.gestT = 0.2; }, onEnd: (cc) => {
      cc.carry = null;
      const st = G.Items.stackAt(u, v);
      const d = G.Items.addCream(u, v, 0.2 + Math.random() * 0.06, Math.min(0.6, st.stack));
      // a second puff next to it makes the crown grow faster
      const u2 = M.wrap01(u + (Math.random() < 0.5 ? -1 : 1) * (0.04 + Math.random() * 0.03)), v2 = Math.max(0.8, v - 0.03);
      G.Items.addCream(u2, v2, 0.18 + Math.random() * 0.05, Math.min(0.5, G.Items.stackAt(u2, v2).stack));
      if (Math.random() < 0.75) { const ch = G.Items.addCherry('cream', { cream: d, ox: (Math.random() - 0.5) * 0.06, oz: 0.05 }); }
      G.Chars.feel(cc, 'proud', 1.8);
      if (G.Audio) G.Audio.cream();
    } };
    return true;
  };
  EV.cherryPlant = () => {
    // a resident decorates the slope with a cherry from the bowl
    if (!G.Tools.unlocked.cherry || G.Items.cherries.filter((c) => c.mode === 'pud').length > 12) return false;
    const c = idleChars()[0];
    if (!c) return false;
    claim(c);
    c.carry = 'cherry';
    c.giveBack = true;
    return true;
  };
  EV.cherryRoll = () => {
    const cands = G.Items.cherries.filter((c) => c.mode === 'pud' && Math.abs(M.adiff(c.u, 0)) < 0.2);
    if (!cands.length) return false;
    const c = M.pick(cands);
    const w = G.Items.cherryWorld(c, [0, 0, 0]);
    c.mode = 'fall'; c.x = w[0]; c.y = w[1]; c.z = w[2];
    c.vx = (Math.random() - 0.5) * 0.6; c.vz = 1.0; c.vy = 1.2;
    const o = M.pick(chars());
    if (o) G.Chars.feelSeq(o, [['surprised', 0.8], ['curious', 1.2]]);
    if (G.Audio) G.Audio.pon(1.5);
    return true;
  };
  EV.nap = () => {
    const c = idleChars()[0];
    if (!c) return false;
    claim(c);
    c.act = { k: 'nap', t: 14 + Math.random() * 10 };
    return true;
  };
  EV.argument = () => {
    const cs = idleChars();
    if (cs.length < 2) return false;
    const [a, b] = cs.map(claim);
    if (a.loc.m !== 'plate') a.loc = { m: 'plate', a: -0.4, r: 2.6 }, a.hopV = 200;
    if (b.loc.m !== 'plate') b.loc = { m: 'plate', a: 0.4, r: 2.6 }, b.hopV = 200;
    const meet = { m: 'plate', a: (a.loc.a + b.loc.a) / 2, r: 2.6 };
    a.plan = G.Chars.planTo(a, { m: 'plate', a: meet.a - 0.09, r: 2.6 });
    b.plan = G.Chars.planTo(b, { m: 'plate', a: meet.a + 0.09, r: 2.6 });
    D.argue = { a, b, t: 0 };
    const angry = (c, other) => ({ k: 'custom', t: 7, fn: (cc) => { cc.look = [other.sx, other.sy - 20]; if (Math.random() < 0.02) G.Chars.feel(cc, Math.random() < 0.7 ? 'angry' : 'grumpy', 1.5); }, onEnd: (cc) => { cc.look = null; } });
    a.act = angry(a, b); b.act = angry(b, a);
    setTimeout(() => { G.Chars.feel(a, 'angry', 2); G.Chars.feel(b, 'grumpy', 2); }, 1500);
    setTimeout(() => {
      // they make up
      if (D.argue) { G.Chars.feelSeq(a, [['sad', 1], ['love', 2]]); G.Chars.feelSeq(b, [['sad', 1], ['love', 2]]); a.gest = b.gest = 'hug'; a.gestT = b.gestT = 2; D.argue = null; }
    }, 8500);
    return true;
  };
  EV.hatWind = () => {
    const c = idleChars().filter((x) => !x.hatOff)[0];
    if (!c) return false;
    weather.wind = 1;
    if (G.Audio) G.Audio.whoosh();
    c.hatOff = true;
    const a = M.clamp((c.loc.m === 'plate' ? c.loc.a : (c.loc.u > 0.5 ? c.loc.u - 1 : c.loc.u) * M.TAU) + (Math.random() < 0.5 ? -0.5 : 0.5), -1.25, 1.25);
    D.hats.push({ c, a, r: 2.75, t: 0, x0: c.sx, y0: c.sy - 40, land: false });
    G.Chars.feelSeq(c, [['surprised', 0.8], ['cry', 4]]);
    for (let k = 0; k < 8; k++) setTimeout(() => D.petal(), k * 250);
    return true;
  };
  D.petal = function () {
    const w = G.Kitchen.hot.window;
    G.FX.list.push({ k: 'petalFly', sx: w.x0, sy: w.y0 + Math.random() * (w.y1 - w.y0) * 0.6, age: 0, life: 5, tu: M.wrap01((Math.random() - 0.5) * 0.5), tv: 0.2 + Math.random() * 0.7 });
  };
  EV.petals = () => { weather.wind = 1; for (let k = 0; k < 10; k++) setTimeout(() => D.petal(), k * 300); if (G.Audio) G.Audio.whoosh(); return true; };
  EV.sparkleRun = () => {
    const pts = [];
    for (let k = 0; k < 10; k++) setTimeout(() => { const p = G.surfScreen(M.wrap01(-0.15 + k * 0.03), 0.3 + Math.sin(k) * 0.1, 0.05, [0, 0, 0, 0]); G.FX.sparkle(p[0], p[1], 2, '#fff8e0'); }, k * 120);
    return true;
  };
  EV.dance = () => { if (G.Tools.small.length < 3 || D.dancing) return false; D.startDance(); return true; };
  EV.treasure = () => {
    if (G.pud.removed < 0.6) return false;
    // something hidden pops out of a scooped spot
    let best = null, bd = 0;
    const pud = G.pud;
    for (let k = 0; k < 40; k++) {
      const u = M.wrap01((Math.random() - 0.5) * 0.4), v = 0.1 + Math.random() * 0.7;
      const d = pud.geoAt(pud.D, u, v);
      if (d > bd) { bd = d; best = [u, v]; }
    }
    if (!best || bd < 0.05) return false;
    if (G.Chars.list.length < 7 && Math.random() < 0.5) {
      const c = G.Chars.add(G.Chars.list.length, { m: 'pud', u: best[0], v: best[1] });
      G.Chars.feelSeq(c, [['sleepy', 1.2], ['surprised', 0.8], ['happy', 1.6]]);
      c.hopV = 260;
    } else {
      G.Items.addCherry('pud', { u: best[0], v: best[1] + 0.02, wv: -8 });
    }
    const p = G.surfScreen(best[0], best[1], 0.05, [0, 0, 0, 0]);
    G.FX.sparkle(p[0], p[1], 10);
    if (G.Audio) G.Audio.chime(3);
    return true;
  };

  const POOL = [
    ['caramelSurge', 3], ['bird', 2], ['butterfly', 2], ['rain', 1.2], ['kettle', 1.2], ['hiccup', 1.5], ['bubbles', 1.5],
    ['ladderBuild', 2.5], ['spoonPlant', 2.6], ['creamTop', 4.2], ['cherryPlant', 2.6], ['cherryRoll', 1.2], ['nap', 1], ['argument', 1], ['hatWind', 1], ['petals', 1.2], ['sparkleRun', 1], ['dance', 1.2], ['treasure', 1.5],
  ];
  let recent = [];
  const COOL = { rain: 150, hatWind: 90, argument: 80, treasure: 40, dance: 50, kettle: 60 };
  const lastRun = {};
  function runEvent(name) {
    const f = EV[name];
    if (!f) return false;
    const now = G.simTime();
    if (COOL[name] && lastRun[name] !== undefined && now - lastRun[name] < COOL[name]) return false;
    lastRun[name] = now;
    const ok = f();
    if (ok) { D.log.push([Math.round(G.simTime()), name]); recent.push(name); if (recent.length > 5) recent.shift(); }
    return ok;
  }
  // half of the happenings are the residents building the mountain up toward its full glory
  let evCount = 0, buildIdx = 0;
  function buildNeeds() {
    const I = G.Items;
    const need = [];
    if (I.ladders.length < 4) need.push('ladderBuild');
    if (I.creams.filter((d) => d.v > 0.8).length < 14) need.push('creamTop');
    if (I.spoons.length < 10) need.push('spoonPlant');
    if (G.Tools.unlocked.cherry && I.cherries.filter((c) => c.mode === 'pud').length < 10) need.push('cherryPlant');
    return need;
  }
  function pickEvent() {
    evCount++;
    if (evCount % 2 === 0) {
      const need = buildNeeds();
      for (let k = 0; k < need.length; k++) {
        const n = need[(buildIdx + k) % need.length];
        if (runEvent(n)) { buildIdx++; return; }
      }
    }
    let tot = 0;
    const opts = POOL.filter(([n]) => !recent.includes(n));
    opts.forEach((o) => (tot += o[1]));
    for (let tries = 0; tries < 6; tries++) {
      let r = Math.random() * tot;
      for (const [n, w] of opts) {
        r -= w;
        if (r <= 0) { if (runEvent(n)) return; break; }
      }
    }
  }

  D.startDance = function () {
    D.dancing = true;
    D.danceT = 9;
    D.beat = 0;
    for (const c of G.Chars.list) if (!c.sleeping && ['plate', 'pud'].includes(c.loc.m)) { c.plan = []; c.act = { k: 'custom', t: 9, fn: (cc) => { cc.gest = 'dance'; cc.gestT = 0.2; } }; G.Chars.feel(c, 'happy', 1.2, true); }
  };
  D.party = function (sp) {
    // the oldest small pudding is shared by everyone -> a flag on the garland
    const cols = ['#ffb8cb', '#aee8d2', '#ffe48c', '#d2bdf7', '#ade0ff', '#ffcfa3'];
    G.Tools.garland.push(cols[G.Tools.garland.length % cols.length]);
    if (sp.house) {
      const c = sp.house;
      c.house = null;
      if (c.loc.m === 'house') { c.loc = { m: 'screen', x: sp.x, y: sp.y }; G.Chars.dropTo(c, { m: 'plate', a: 1.0, r: 2.7 }, 'gentle'); }
    }
    G.FX.confetti(sp.x, sp.y - 20, 30);
    if (G.Audio) G.Audio.chime(5);
    for (const c of G.Chars.list) if (!c.sleeping && c.loc.m !== 'held') G.Chars.feelSeq(c, [['yum', 1.8], ['happy', 1.4]]);
  };
  D.onPudding = function (sp) {
    // first puddings unlock things sooner
    if (G.stats.puddings === 1) setTimeout(() => G.Tools.unlock('cherry'), 1500);
  };

  // ---------- per-frame ----------
  D.update = function (dt, t, L) {
    // time of day
    const ph = (D.phase0 + t / DAY) % 1;
    D.phase = ph;
    const s = sample(ph);
    const curtain = L.curtain === undefined ? 1 : L.curtain;
    D.dusk = M.clamp(s[6], 0, 1);
    // weather smoothing
    if (D.rainT > 0) {
      D.rainT -= dt;
      if (D.rainT <= 0) {
        tgt.rain = 0; tgt.cloud = 0.3; tgt.rainbow = 1; D.rainbowT = 26;
        for (const c of G.Chars.list) { if (c.carry === 'umbrella') c.carry = null; if (!c.sleeping && Math.random() < 0.8) { const w = G.Kitchen.hot.window; c.look = [w.x0, w.y0 + 100]; G.Chars.feel(c, Math.random() < 0.5 ? 'love' : 'happy', 2); c.gest = 'point'; c.gestT = 2; setTimeout(() => (c.look = null), 4000); } }
        if (G.Audio) G.Audio.chime(4);
      }
    }
    if (D.rainbowT > 0) { D.rainbowT -= dt; if (D.rainbowT <= 0) tgt.rainbow = 0; }
    for (const k of ['cloud', 'rain', 'rainbow']) weather[k] = M.lerp(weather[k], tgt[k], Math.min(1, dt * 0.35));
    weather.fog = Math.max(0, weather.fog - dt * 0.006);
    weather.wind = Math.max(0, weather.wind - dt * 0.3);
    if (G.Audio) G.Audio.setRain(weather.rain);
    const rainDim = 1 - weather.rain * 0.08;
    L.keyCol = s[0].map((v) => v * rainDim * (0.9 + 0.1 * curtain));
    L.ambTop = s[1];
    L.ambBot = [s[1][0] * 0.98, s[1][1] * 0.9, s[1][2] * 0.8];
    L.skyTop = M.mixc(s[2], [0.7, 0.72, 0.78], weather.rain * 0.6);
    L.skyBot = M.mixc(s[3], [0.82, 0.83, 0.86], weather.rain * 0.6);
    L.bgTint = s[4].map((v) => v * rainDim);
    L.grade = s[5];
    L.night = s[6];
    L.sun = s[7] * curtain * (1 - weather.rain);
    L.glow = s[8];
    L.cloud = weather.cloud;
    L.rain = weather.rain;
    L.rainbow = weather.rainbow;
    L.fog = weather.fog;
    L.warm = 0.8 + s[7] * 0.6;
    // sun moves -> highlights travel over the caramel
    const sa = ph * TAU;
    L.keyDir = M.norm3([-0.55 + Math.sin(sa) * 0.25, 0.78 + Math.cos(sa) * 0.08, 0.6]);
    L.winDir = M.norm3([0.9, 0.35 + Math.sin(sa * 2) * 0.1, 0.15 + Math.cos(sa) * 0.1]);
    L.sunPos = [0.92 - Math.sin(sa) * 0.1, 0.22];
    L.envTint = M.mixc([1, 1, 1], s[0], 0.5);

    if (G.Audio && G.Audio.update) G.Audio.update(dt, { rich: D.rich || 0, dusk: D.dusk > 0.5 });
    progression(t);
    if (D.surge > 0) D.surge -= dt;
    // pending (progression) events first, then the random flow of happenings
    if (pending.length && t > 3) runEvent(pending.shift());
    nextEvent -= dt;
    if (nextEvent <= 0) {
      pickEvent();
      nextEvent = 11 + Math.random() * 12;
    }
    // steam from the kettle
    if (D.steamT > 0) {
      D.steamT -= dt;
      if (Math.random() < dt * 8) { const s2 = G.Kitchen.kettleSpout; G.FX.steam(s2[0] + 10, s2[1] - 10, 1.2); }
    }
    updateBird(dt, t);
    updateFly(dt, t);
    updateHats(dt);
    // dance: small puddings play a tune
    if (D.dancing) {
      D.danceT -= dt;
      D.beat -= dt;
      const sm = G.Tools.small;
      if (D.beat <= 0 && sm.length) {
        D.beat = 0.42;
        const i = Math.floor(Math.random() * sm.length);
        sm[i].jv -= 6;
        if (G.Audio) G.Audio.note(i, true);
        G.FX.icon(sm[i].x, sm[i].y - 50, 'note', 0.8);
      }
      if (D.danceT <= 0) D.dancing = false;
    }
    // petals flying in
    for (let n = G.FX.list.length - 1; n >= 0; n--) {
      const p = G.FX.list[n];
      if (p.k !== 'petalFly') continue;
      p.age += dt;
      const target = G.surfScreen(p.tu, p.tv, 0.03, [0, 0, 0, 0]);
      const k = Math.min(1, p.age / 3);
      p.x = M.lerp(p.sx, target[0], M.easeInOut(k)) + Math.sin(p.age * 4) * 20 * (1 - k);
      p.y = M.lerp(p.sy, target[1], M.easeInOut(k)) + Math.cos(p.age * 3) * 10 * (1 - k);
      if (k >= 1) { G.Items.addPetal(p.tu, p.tv); G.FX.list.splice(n, 1); }
    }
    // hints when idle
    if (t - lastTouch > hintT && !G.Tools.hint) {
      hintT = t - lastTouch + 14;
      const order = ['tap', 'spoon', 'stroke', 'cherry', 'char', 'cream', 'pitcher', 'small', 'mold'];
      const S = G.stats;
      const done = { tap: S.taps > 0, spoon: S.puddings > 0, stroke: S.strokes > 1, cherry: S.cherries > 0, char: S.carries + S.pokes > 0, cream: S.creams > 0, pitcher: S.pours > 0, small: S.notes > 0, mold: S.puddings === 0 || S.moldTaps > 0 };
      const avail = order.filter((k) => !done[k] && (!['cherry', 'cream', 'pitcher'].includes(k) || G.Tools.unlocked[k]) && (k !== 'small' || G.Tools.small.length));
      const pickK = avail.length ? avail[0] : order[hintIdx++ % 3];
      G.Tools.showHint(pickK);
    }
  };

  // ---------- bird ----------
  function updateBird(dt, t) {
    const b = D.bird;
    if (!b) return;
    b.t += dt;
    b.flap += dt * 18;
    const U = G.view.unit;
    let target;
    if (b.perch === 'top' || !G.Items.spoons.length) target = G.surfScreen(0.0, 0.96, 0.2, [0, 0, 0, 0]);
    else { const s = G.Items.spoons.find((x) => x.sx !== undefined) || G.Items.spoons[0]; target = s.sx !== undefined ? [s.sx, s.sy - 10 * U] : G.surfScreen(0, 0.95, 0.2, [0, 0, 0, 0]); }
    if (b.st === 'in') {
      b.x = M.lerp(b.x, target[0], Math.min(1, dt * 1.6));
      b.y = M.lerp(b.y, target[1] - 8 * U, Math.min(1, dt * 1.6)) + Math.sin(b.t * 6) * 2;
      b.face = target[0] < b.x ? -1 : 1;
      if (Math.hypot(b.x - target[0], b.y - target[1]) < 14 * U || b.t > 4) {
        b.st = 'perch'; b.t = 0;
        for (const c of chars()) {
          c.look = [b.x, b.y];
          if (c.def.brave > 0.55) { G.Chars.feel(c, 'happy', 1.6, Math.random() < 0.4); c.gest = 'wave'; c.gestT = 1.6; }
          else G.Chars.feel(c, 'scared', 1.6, Math.random() < 0.4);
        }
        setTimeout(() => G.Chars.list.forEach((c) => (c.look = null)), 4000);
      }
    } else if (b.st === 'perch') {
      b.x = target[0]; b.y = target[1] - 8 * U;
      if (Math.random() < dt * 0.8 && G.Audio) G.Audio.bird();
      b.peck = Math.max(0, Math.sin(b.t * 5)) > 0.95 ? 1 : 0;
      if (b.t > 9) {
        b.st = 'out'; b.t = 0;
        // leaves a little flower behind on the pudding (persistent)
        G.Items.addPetal(M.wrap01((Math.random() - 0.5) * 0.08), 0.85, '#ffe08a');
        G.Items.addPetal(M.wrap01((Math.random() - 0.5) * 0.08), 0.83, '#ffffff');
      }
    } else {
      const w = G.Kitchen.hot.window;
      b.x = M.lerp(b.x, w.x1, Math.min(1, dt * 1.2));
      b.y = M.lerp(b.y, w.y0, Math.min(1, dt * 1.2)) + Math.sin(b.t * 6) * 2;
      b.face = 1;
      if (b.t > 3) D.bird = null;
    }
  }
  function drawBird(ctx, b, t) {
    const U = G.view.unit;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(b.face * U, U);
    ctx.rotate(b.peck ? 0.4 : 0);
    const fl = b.st === 'perch' ? Math.sin(t * 2) * 0.1 : Math.sin(b.flap) * 0.9;
    ctx.fillStyle = '#7ec4ff';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(3, 4, 8, 5.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5aa8f0';
    ctx.save(); ctx.translate(-3, -2); ctx.rotate(-0.4 - fl); ctx.beginPath(); ctx.ellipse(-6, 0, 9, 4.5, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-20, -5); ctx.lineTo(-19, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(18, 0); ctx.lineTo(12, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f2a2a';
    ctx.beginPath(); ctx.arc(7, -3, 1.8, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,160,0.6)';
    ctx.beginPath(); ctx.arc(8, 1, 2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // ---------- butterfly ----------
  function updateFly(dt, t) {
    const f = D.fly;
    if (!f) return;
    f.t += dt;
    const W = G.view.W, H = G.view.H;
    const tx = W * (0.5 + 0.3 * Math.sin(f.t * 0.37 + f.ph)), ty = H * (0.3 + 0.15 * Math.sin(f.t * 0.53 + f.ph * 2));
    const leaving = f.t > f.life;
    const w = G.Kitchen.hot.window;
    f.x = M.lerp(f.x, leaving ? w.x1 + 40 : tx, Math.min(1, dt * 0.6));
    f.y = M.lerp(f.y, leaving ? w.y0 : ty, Math.min(1, dt * 0.6)) + Math.sin(f.t * 5) * 1.2;
    if (Math.random() < dt * 0.3) {
      const c = M.pick(idleChars());
      if (c) { c.look = [f.x, f.y]; G.Chars.feel(c, Math.random() < 0.5 ? 'curious' : 'laugh', 1.4, Math.random() < 0.6); c.gest = 'point'; c.gestT = 1.4; setTimeout(() => (c.look = null), 2500); }
    }
    if (leaving && f.t > f.life + 5) D.fly = null;
  }
  function drawFly(ctx, f, t) {
    const U = G.view.unit;
    ctx.save();
    ctx.translate(f.x, f.y);
    const k = Math.abs(Math.sin(t * 14));
    ctx.fillStyle = f.col;
    ctx.strokeStyle = 'rgba(150,120,160,0.6)';
    ctx.lineWidth = 1;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * 7 * U * (0.3 + k * 0.7), -4 * U, 8 * U * (0.3 + k * 0.7), 7 * U, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(s * 5 * U * (0.3 + k * 0.7), 5 * U, 5 * U * (0.3 + k * 0.7), 5 * U, -s * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#6a5a70';
    ctx.beginPath(); ctx.ellipse(0, 0, 1.6 * U, 7 * U, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // ---------- lost hats ----------
  function updateHats(dt) {
    for (let n = D.hats.length - 1; n >= 0; n--) {
      const h = D.hats[n];
      h.t += dt;
      if (h.t > 18 && !h.fetch) {
        // a friend brings it back
        h.fetch = true;
        returnHat(h);
      }
    }
  }
  function returnHat(h) {
    const i = D.hats.indexOf(h);
    if (i >= 0) D.hats.splice(i, 1);
    h.c.hatOff = false;
    G.Chars.feelSeq(h.c, [['surprised', 0.5], ['love', 2]]);
    if (G.Audio) G.Audio.chime(3);
    G.FX.sparkle(h.c.sx, h.c.sy - 40, 6);
  }
  D.hitHat = function (x, y) {
    for (const h of D.hats) if (h.sx !== undefined && Math.hypot(x - h.sx, y - h.sy) < 30 * G.view.unit) { returnHat(h); G.stats.hats = (G.stats.hats || 0) + 1; return true; }
    return false;
  };

  D.draw = function (ctx, t) {
    const U = G.view.unit;
    // curtain closing panel (soft, low contrast so it sits in the blurred backdrop)
    const L = G.light;
    const cc = 1 - (L.curtain === undefined ? 1 : L.curtain);
    if (cc > 0.01) {
      const w = G.Kitchen.hot.window;
      const cw = (w.x1 - w.x0) * 1.15 * cc;
      const g = ctx.createLinearGradient(w.x0 - 10, 0, w.x0 + cw, 0);
      g.addColorStop(0, 'rgba(240,200,180,0.0)');
      g.addColorStop(0.15, 'rgba(244,212,192,0.92)');
      g.addColorStop(0.5, 'rgba(250,224,206,0.95)');
      g.addColorStop(0.85, 'rgba(236,196,176,0.92)');
      g.addColorStop(1, 'rgba(236,196,176,0.5)');
      ctx.fillStyle = g;
      ctx.fillRect(w.x0 - 10, w.y0 - 20, cw + 10, w.y1 - w.y0 + 30);
    }
    for (const h of D.hats) {
      const k = Math.min(1, h.t / 1.2);
      const dest = G.Chars.locScreen({ m: 'plate', a: h.a, r: h.r }, [0, 0, 0, 0]);
      h.sx = M.lerp(h.x0, dest[0], k);
      h.sy = M.lerp(h.y0, dest[1], k) - Math.sin(k * Math.PI) * 60 * U;
      ctx.save();
      ctx.translate(h.sx, h.sy);
      ctx.scale(1.2 * U, 1.2 * U);
      ctx.rotate(Math.sin(h.t * 3) * 0.2);
      ctx.translate(0, 38);
      const fake = { def: h.c.def, face: 1, hatOff: false };
      // draw just the hat
      G.Chars.drawHatOnly && G.Chars.drawHatOnly(ctx, fake);
      ctx.restore();
      if (h.t > 2) { ctx.strokeStyle = `rgba(255,240,180,${0.5 + 0.5 * Math.sin(t * 6)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.sx, h.sy, 16 * U, 0, TAU); ctx.stroke(); }
    }
    for (const p of G.FX.list) if (p.k === 'petalFly' && p.x !== undefined) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.age * 3);
      ctx.fillStyle = '#ffd1df';
      ctx.beginPath(); ctx.ellipse(0, 0, 5 * U, 3 * U, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (D.fly) drawFly(ctx, D.fly, t);
    if (D.bird) drawBird(ctx, D.bird, t);
  };
})();
