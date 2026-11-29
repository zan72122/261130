// chars.js — tiny residents of the pudding mountain: faces, gestures, wishes, feelings
(function () {
  'use strict';
  const G = window.G, M = G.M, TAU = M.TAU;
  const C = (G.Chars = { list: [] });
  const pr = [0, 0, 0, 0];

  const DEFS = [
    { col: '#ffb8cb', dark: '#de7f9b', hat: 'ribbon', pitch: 1.18, brave: 0.5, tickle: 0.9, sweet: 0.9, grumpy: 0.2 },
    { col: '#aee8d2', dark: '#62b896', hat: 'sprout', pitch: 1.0, brave: 0.8, tickle: 0.4, sweet: 0.6, grumpy: 0.6 },
    { col: '#ffe48c', dark: '#d9b242', hat: 'chef', pitch: 1.3, brave: 0.95, tickle: 0.6, sweet: 0.7, grumpy: 0.3 },
    { col: '#d2bdf7', dark: '#9a80d4', hat: 'beret', pitch: 0.92, brave: 0.25, tickle: 0.7, sweet: 0.8, grumpy: 0.4 },
    { col: '#ade0ff', dark: '#5fa9e0', hat: 'cap', pitch: 1.08, brave: 0.7, tickle: 0.3, sweet: 0.5, grumpy: 0.7 },
    { col: '#ffcfa3', dark: '#e0965c', hat: 'flower', pitch: 1.22, brave: 0.4, tickle: 0.8, sweet: 1.0, grumpy: 0.1 },
    { col: '#e7c7b2', dark: '#b08a73', hat: 'cherry', pitch: 0.85, brave: 0.6, tickle: 0.5, sweet: 0.9, grumpy: 0.5 },
  ];
  C.DEFS = DEFS;

  // ---------- emotions -> face/gesture ----------
  const EMO = {
    neutral: { eyes: 'open', mouth: 'smile', brows: 0, blush: 0.35 },
    happy: { eyes: 'happy', mouth: 'grin', brows: 0, blush: 0.6, icon: 'note', gest: 'cheer', voice: 'happy' },
    love: { eyes: 'happy', mouth: 'smile', brows: 0, blush: 1, icon: 'heart', gest: 'hug', voice: 'love' },
    laugh: { eyes: 'squint', mouth: 'grin', brows: 0, blush: 0.8, icon: 'note', gest: 'clap', voice: 'laugh' },
    surprised: { eyes: 'wide', mouth: 'O', brows: 1, blush: 0.2, icon: 'spark', gest: 'flinch', voice: 'surprised' },
    scared: { eyes: 'wide', mouth: 'wavy', brows: -1, blush: 0, icon: 'sweat', gest: 'cover', voice: 'scared' },
    sad: { eyes: 'sad', mouth: 'frown', brows: -1, blush: 0.15, icon: 'tear', gest: 'droop', voice: 'sad' },
    cry: { eyes: 'cry', mouth: 'cry', brows: -1, blush: 0.4, icon: 'tear', gest: 'rub', voice: 'cry' },
    angry: { eyes: 'angry', mouth: 'pout', brows: 2, blush: 1, red: 1, icon: 'anger', gest: 'stomp', voice: 'angry' },
    grumpy: { eyes: 'half', mouth: 'flat', brows: 2, blush: 0.3, icon: 'cloud', gest: 'hips', voice: 'grumpy' },
    sleepy: { eyes: 'half', mouth: 'o', brows: 0, blush: 0.3, gest: 'idle', voice: 'sleepy' },
    sleep: { eyes: 'closed', mouth: 'o', brows: 0, blush: 0.45, icon: 'moon', gest: 'sleep' },
    yum: { eyes: 'happy', mouth: 'chew', brows: 0, blush: 0.8, icon: 'star', gest: 'eat', voice: 'yum' },
    dizzy: { eyes: 'spiral', mouth: 'wavy', brows: 0, blush: 0.2, icon: 'swirl', gest: 'wobble', voice: 'dizzy' },
    curious: { eyes: 'open', mouth: 'o', brows: 1, blush: 0.3, icon: 'bulb', gest: 'point', voice: 'curious' },
    proud: { eyes: 'closed', mouth: 'grin', brows: 0, blush: 0.6, icon: 'star', gest: 'hips', voice: 'proud' },
    wee: { eyes: 'happy', mouth: 'O', brows: 1, blush: 0.7, icon: 'note', gest: 'cheer', voice: 'wee' },
    sticky: { eyes: 'sad', mouth: 'wavy', brows: -1, blush: 0.3, icon: 'sweat', gest: 'shake', voice: 'grumpy' },
  };
  C.EMO = EMO;

  let uid = 1;
  class Char {
    constructor(def, loc) {
      this.id = uid++;
      this.def = def;
      this.loc = loc;
      this.sx = -100; this.sy = -100; this.k = 1; this.vis = 1; this.face = 1;
      this.plan = []; this.act = null;
      this.emo = 'neutral'; this.emoT = 0;
      this.gest = 'idle'; this.gestT = 0;
      this.t = Math.random() * 10;
      this.walkPh = 0; this.moving = false;
      this.aff = 0; this.annoy = 0; this.full = 0; this.energy = 1;
      this.sticky = 0; this.creamHat = 0; this.hatOff = false; this.wish = null; this.wishCool = 12 + Math.random() * 15;
      this.carry = null; // 'cherry' | 'spoon' | 'ladder' | 'cream' | 'bowl'
      this.hop = 0; this.hopV = 0; this.tilt = 0; this.sq = 1; this.sqV = 0;
      this.lookX = 0; this.lookY = 0; this.idleT = 1 + Math.random() * 3;
      this.house = null; this.pokeT = 0; this.lastPoke = -10;
    }
  }
  C.Char = Char;

  C.add = function (defIdx, loc) {
    const c = new Char(DEFS[defIdx % DEFS.length], loc);
    C.list.push(c);
    return c;
  };
  C.init = function () {
    // two residents at the start: one on the pudding, one on the plate
    const a = C.add(0, { m: 'pud', u: 0.04, v: 0.3 });
    const b = C.add(1, { m: 'plate', a: -0.55, r: 2.55 });
    a.emo = 'happy'; a.emoT = 2;
  };

  // ---------- positions ----------
  function plateWorld(a, r, out) {
    out = out || [0, 0, 0];
    out[0] = Math.sin(a) * r; out[2] = Math.cos(a) * r;
    out[1] = Math.min(0.035, G.pool.thickAt(out[0], out[2]) * 0.025);
    return out;
  }
  const w3 = [0, 0, 0];
  C.locScreen = function (loc, out) {
    out = out || [0, 0, 0, 1];
    if (loc.m === 'pud') {
      G.surfScreen(loc.u, loc.v, 0.015, out);
    } else if (loc.m === 'plate') {
      plateWorld(loc.a, loc.r, w3);
      G.project(w3[0], w3[1], w3[2], out);
      out[3] = 1;
    } else if (loc.m === 'ladder') {
      const L = loc.L;
      const p = G.Items.ladderPoint(L, loc.s, new Array(6));
      G.project(p[0] + p[3] * 0.1, p[1] + p[4] * 0.1, p[2] + p[5] * 0.1, out);
      out[3] = 1;
    } else if (loc.m === 'screen' || loc.m === 'counter' || loc.m === 'house') {
      out[0] = loc.x; out[1] = loc.y; out[2] = 11.5; out[3] = 1;
    } else {
      out[3] = 1;
    }
    return out;
  };

  // ---------- planning ----------
  function baseR(u) { return G.pud.baseRadius(u) + 0.16; }
  C.planTo = function (c, dest) {
    const plan = [];
    const L = c.loc;
    if (L.m === 'plate' && dest.m === 'pud') {
      // maybe use a ladder
      const lad = G.Items.ladders.filter((l) => l.build >= 1 && Math.abs(M.adiff(l.u0, dest.u)) < 0.12 && dest.v > l.v1 - 0.1);
      if (lad.length && Math.random() < 0.8) {
        const l = lad[0];
        plan.push({ go: { m: 'plate', a: l.u0 * TAU, r: baseR(l.u0) } });
        plan.push({ sw: { m: 'pud', u: l.u0, v: Math.max(0.03, l.v0 - 0.02) } });
        plan.push({ climb: l });
      } else {
        plan.push({ go: { m: 'plate', a: dest.u * TAU, r: baseR(dest.u) } });
        plan.push({ sw: { m: 'pud', u: dest.u, v: 0.03 } });
      }
      plan.push({ go: dest });
    } else if (L.m === 'pud' && dest.m === 'plate') {
      plan.push({ go: { m: 'pud', u: L.u, v: 0.03 } });
      plan.push({ sw: { m: 'plate', a: L.u * TAU, r: baseR(L.u) } });
      plan.push({ go: dest });
    } else if (L.m === dest.m) {
      plan.push({ go: dest });
    } else {
      // from anywhere else: hop to plate front then go
      plan.push({ sw: { m: 'plate', a: (Math.random() - 0.5) * 1.6, r: 2.6 } });
      return plan.concat(C.planTo(Object.assign({}, c, { loc: { m: 'plate', a: 0, r: 2.6 } }), dest));
    }
    return plan;
  };

  // ---------- reactions ----------
  C.feel = function (c, emo, dur, quiet) {
    const E = EMO[emo];
    if (!E) return;
    c.emo = emo;
    c.emoT = dur || 2.2;
    if (E.gest) { c.gest = E.gest; c.gestT = c.emoT; }
    if (!quiet) {
      if (E.icon && G.FX) G.FX.icon(c.sx + (Math.random() - 0.5) * 10, c.sy - 62 * c.k, E.icon, 1, { follow: c, ox: (Math.random() - 0.5) * 16 * c.k });
      if (E.voice && G.Audio) G.Audio.voice(c.def.pitch, E.voice, c.id);
    }
    if (emo === 'surprised' || emo === 'happy' || emo === 'wee') { c.hopV = Math.max(c.hopV, 120); }
    if (emo === 'angry') c.hopV = 60;
  };
  // chained feelings
  C.feelSeq = function (c, seq) {
    c.seq = seq.slice();
    const f = c.seq.shift();
    C.feel(c, f[0], f[1]);
  };

  function launch(c, strength) {
    // flung off the pudding: fly to a spot on the plate
    const from = [c.sx, c.sy];
    const side = c.loc.m === 'pud' ? Math.sign(M.adiff(c.loc.u, 0)) || (Math.random() < 0.5 ? -1 : 1) : 1;
    const a = M.clamp((c.loc.m === 'pud' ? c.loc.u > 0.5 ? (c.loc.u - 1) * TAU : c.loc.u * TAU : 0) * 1.4 + side * 0.3, -1.3, 1.3);
    const dest = { m: 'plate', a, r: 2.45 + Math.random() * 0.35 };
    const to = C.locScreen(dest, [0, 0, 0, 0]);
    c.loc = { m: 'air', x0: from[0], y0: from[1], dest, t: 0, T: 0.75 + strength * 0.15, h: 70 + strength * 60 };
    c.plan = []; c.act = null; c.sleeping = false; c.seq = null;
    C.feel(c, c.def.brave > 0.6 ? 'wee' : 'surprised', 1.2);
    c.gest = 'flail'; c.gestT = 2;
  }
  C.launch = launch;

  // the pudding was jiggled (u,v of the poke, strength)
  C.onJiggle = function (u, v, s) {
    for (const c of C.list) {
      if (c.loc.m !== 'pud' && c.loc.m !== 'ladder') {
        if (c.loc.m === 'plate' && s > 0.6 && Math.random() < 0.3) { C.feel(c, 'surprised', 0.8); c.look = [G.view.W / 2, G.view.H * 0.4]; }
        continue;
      }
      const cu = c.loc.m === 'pud' ? c.loc.u : c.loc.L.u0, cv = c.loc.m === 'pud' ? c.loc.v : c.loc.L.v0;
      const d = Math.hypot(M.adiff(cu, u) * 4, cv - v);
      const k = s * Math.exp(-d * 2) + G.pud.energy * 0.12;
      c.shake = Math.max(c.shake || 0, k);
      if (k > 1.25 || G.pud.energy > 3.2) {
        if (c.loc.m === 'ladder') c.loc = { m: 'pud', u: cu, v: cv };
        launch(c, k);
      } else if (k > 0.25) {
        if (c.sleeping) { wake(c); continue; }
        const fun = c.def.brave + (Math.random() - 0.5) * 0.4;
        if (!c.emoT || c.emo === 'neutral' || Math.random() < 0.5) C.feel(c, fun > 0.55 ? (Math.random() < 0.5 ? 'laugh' : 'wee') : 'scared', 1.4);
        c.gest = 'balance'; c.gestT = 1.2;
      }
    }
  };
  function wake(c) {
    c.sleeping = false;
    c.act = null;
    c.seq = null;
    C.feel(c, c.def.grumpy > 0.45 ? 'grumpy' : 'sleepy', 2);
  }
  // tapped directly
  C.onPoke = function (c) {
    const now = G.simTime();
    if (c.sleeping) { wake(c); c.annoy += 1; return; }
    if (now - c.lastPoke < 2.5) c.annoy += 1; else c.annoy = Math.max(0, c.annoy - 1);
    c.lastPoke = now;
    c.hopV = 160;
    if (c.wish && c.wish.type === 'tickle') { grant(c); return; }
    if (c.annoy >= 4) {
      C.feelSeq(c, [['angry', 2.2], ['grumpy', 2]]);
      c.annoy = 2;
      // runs away a bit
      c.plan = []; c.act = null;
      if (c.loc.m === 'plate') c.plan = [{ go: { m: 'plate', a: M.clamp(c.loc.a + (Math.random() < 0.5 ? -0.6 : 0.6), -1.3, 1.3), r: 2.6 } }];
    } else if (c.annoy >= 2) {
      C.feel(c, c.def.tickle > 0.6 ? 'laugh' : 'grumpy', 1.6);
    } else {
      C.feelSeq(c, [['surprised', 0.6], [Math.random() < 0.5 ? 'happy' : 'laugh', 1.6]]);
      c.gest = 'wave'; c.gestT = 1.5;
    }
  };
  // stroked (drag over them)
  C.onStroke = function (c) {
    if (c.sleeping) { c.aff += 0.02; return; }
    c.strokeAcc = (c.strokeAcc || 0) + 1;
    if (c.strokeAcc > 6) {
      c.strokeAcc = 0;
      c.aff += 1;
      if (c.wish && c.wish.type === 'tickle') { grant(c); return; }
      C.feel(c, c.def.tickle > 0.7 && Math.random() < 0.5 ? 'laugh' : 'love', 1.8);
      c.annoy = Math.max(0, c.annoy - 1);
    }
  };
  C.onCaramel = function (c) {
    c.sticky = Math.min(1, c.sticky + 0.5);
    if (c.wish && c.wish.type === 'caramel') { grant(c); return; }
    if (c.sticky > 0.9 && c.def.sweet < 0.75) C.feelSeq(c, [['surprised', 0.7], ['sticky', 2.2], ['grumpy', 1.4]]);
    else C.feelSeq(c, [['surprised', 0.7], ['yum', 2.2]]);
  };
  C.onCream = function (c) {
    c.creamHat = 1;
    if (c.wish && c.wish.type === 'cream') { grant(c); return; }
    c.creamCount = (c.creamCount || 0) + 1;
    if (c.creamCount > 2 && c.def.grumpy > 0.4) C.feelSeq(c, [['surprised', 0.6], ['angry', 1.8]]);
    else C.feelSeq(c, [['surprised', 0.6], ['laugh', 1.8]]);
  };
  C.onCherry = function (c) {
    if (c.wish && c.wish.type === 'cherry') { grant(c); c.carry = 'cherry'; c.giveBack = true; return true; }
    c.carry = 'cherry';
    c.giveBack = true;
    C.feelSeq(c, [['surprised', 0.5], ['love', 2.2]]);
    c.aff += 1;
    return true;
  };
  C.onFed = function (c, load) {
    c.full += 1;
    if (c.wish && c.wish.type === 'scoop') { grant(c); return; }
    if (load && load.cherry) C.feelSeq(c, [['yum', 2.0], ['love', 1.6]]);
    else if (load && load.car > 0.6 && c.def.sweet < 0.6) C.feelSeq(c, [['yum', 1.2], ['surprised', 0.6], ['dizzy', 1.4]]);
    else if (c.full > 3) { C.feelSeq(c, [['yum', 1.6], ['sleepy', 2]]); c.energy = 0.1; }
    else C.feel(c, 'yum', 2.4);
    c.gest = 'eat';
  };
  C.onScoopNear = function (u, v) {
    for (const c of C.list) {
      if (c.loc.m !== 'pud') continue;
      const d = Math.hypot(M.adiff(c.loc.u, u) * 5, c.loc.v - v);
      if (d < 0.12) return c; // close enough to be scooped up
      if (d < 0.35 && Math.random() < 0.5) {
        C.feel(c, c.homeU !== undefined && Math.abs(M.adiff(c.homeU, u)) < 0.05 ? 'sad' : 'surprised', 1.2);
        c.look = null;
      }
    }
    return null;
  };
  C.onPickup = function (c) {
    c.prevLoc = c.loc;
    c.loc = { m: 'held', x: c.sx, y: c.sy };
    c.plan = []; c.act = null; c.sleeping = false;
    c.held = (c.held || 0) + 1;
    if (c.def.brave > 0.6) C.feel(c, 'wee', 3);
    else C.feel(c, c.held > 2 ? 'dizzy' : 'scared', 3);
    c.gest = 'dangle'; c.gestT = 99;
  };
  // where does it land when released at screen (x,y)? decided by tools.js
  C.dropTo = function (c, dest, how) {
    const from = [c.sx, c.sy];
    c.sleeping = false; c.act = null; c.plan = [];
    c.loc = { m: 'air', x0: from[0], y0: from[1], dest, t: 0, T: 0.35, h: 20, how: how || '' };
    c.gest = 'flail'; c.gestT = 0.4;
  };
  function land(c) {
    const how = c.loc.how;
    const dest = c.loc.dest;
    c.loc = dest;
    c.sq = 0.6; c.sqV = 0;
    if (G.Audio) G.Audio.plop(0.6);
    const poolT = dest.m === 'plate' ? G.pool.thickAt(Math.sin(dest.a) * dest.r, Math.cos(dest.a) * dest.r) : 0;
    if (how === 'cream') C.feelSeq(c, [['laugh', 1.6], ['love', 1.2]]);
    else if (poolT > 0.4) { c.sticky = Math.max(c.sticky, 0.6); C.feelSeq(c, [['surprised', 0.6], [c.def.sweet > 0.7 ? 'yum' : 'sticky', 1.8]]); }
    else if (how === 'gentle') C.feel(c, 'happy', 1.2);
    else if (how === 'house') { /* handled by tools */ }
    else {
      C.feelSeq(c, [['dizzy', 1.6], [c.def.grumpy > 0.5 ? 'grumpy' : 'laugh', 1.6]]);
      c.gest = 'sit'; c.gestT = 1.4;
    }
  }

  // ---------- wishes (thought bubbles with pictures) ----------
  const WISHES = ['cherry', 'cream', 'caramel', 'scoop', 'tickle'];
  function makeWish(c) {
    const unlocked = G.Tools ? G.Tools.unlocked : {};
    const opts = WISHES.filter((w) => (w === 'cherry' ? unlocked.cherry : w === 'cream' ? unlocked.cream : w === 'caramel' ? unlocked.pitcher : true));
    c.wish = { type: M.pick(opts), t: 0, life: 26 };
    if (G.Audio) G.Audio.voice(c.def.pitch, 'curious', c.id);
  }
  function grant(c) {
    c.wish = null;
    c.wishCool = 25 + Math.random() * 25;
    c.aff += 2;
    C.feelSeq(c, [['surprised', 0.5], ['love', 2.2], ['happy', 1.6]]);
    if (G.FX) { G.FX.confetti(c.sx, c.sy - 30 * c.k, 22); G.FX.sparkle(c.sx, c.sy - 30 * c.k, 8); }
    if (G.Audio) G.Audio.chime(3);
    G.stats.wishes = (G.stats.wishes || 0) + 1;
    // friends clap
    for (const o of C.list) if (o !== c && Math.random() < 0.6 && !o.sleeping) { C.feel(o, 'laugh', 1.2, true); o.gest = 'clap'; o.gestT = 1.2; }
  }
  C.grant = grant;

  // ---------- AI ----------
  function pickTask(c) {
    const I = G.Items, pud = G.pud;
    const r = Math.random();
    const late = G.Director ? G.Director.dusk : 0;
    if ((c.energy < 0.25 || (late > 0.6 && Math.random() < 0.3)) && Math.random() < 0.6) {
      c.act = { k: 'nap', t: 10 + Math.random() * 12 };
      return;
    }
    // residents with a pudding house go home now and then (always at dusk)
    if (c.house && G.Tools.small.indexOf(c.house) >= 0 && (late > 0.6 ? Math.random() < 0.5 : Math.random() < 0.08)) {
      const sp = c.house;
      c.loc = { m: 'air', x0: c.sx, y0: c.sy, dest: { m: 'house', x: sp.x, y: sp.y, sp }, t: 0, T: 0.8, h: 60, how: 'house' };
      c.houseT = 0;
      C.feel(c, late > 0.6 ? 'sleepy' : 'happy', 1, true);
      return;
    }
    // carry a cherry back up to the top
    if (c.carry === 'cherry') {
      const top = I.creams.length ? M.pick(I.creams) : null;
      const dest = top ? { m: 'pud', u: top.u, v: Math.max(0.05, top.v - 0.03) } : { m: 'pud', u: M.wrap01((Math.random() - 0.5) * 0.3), v: 0.7 };
      c.plan = C.planTo(c, dest);
      c.act = { k: 'placeCherry', t: 1.2, cream: top };
      return;
    }
    // fallen cherry on the plate -> fetch
    const fallen = I.cherries.find((ch) => ch.mode === 'plate' && !ch.claimed);
    if (fallen && r < 0.35) {
      fallen.claimed = c.id;
      c.plan = C.planTo(c, { m: 'plate', a: Math.atan2(fallen.x, fallen.z), r: Math.hypot(fallen.x, fallen.z) + 0.05 });
      c.act = { k: 'fetch', t: 0.6, cherry: fallen };
      return;
    }
    // eat a soft chunk on the plate
    const ch = I.chunks.find((k) => k.rest && !k.claimed);
    if (ch && r < 0.55) {
      ch.claimed = c.id;
      c.plan = C.planTo(c, { m: 'plate', a: Math.atan2(ch.x, ch.z) + 0.04, r: Math.hypot(ch.x, ch.z) + 0.12 });
      c.act = { k: 'eatChunk', t: 3.5, chunk: ch };
      return;
    }
    if (r < 0.62 && G.pool.total() > 50 && c.def.sweet > 0.5) {
      // lick the caramel pool
      for (let tries = 0; tries < 8; tries++) {
        const a = (Math.random() - 0.5) * 2.2, rr = 2.3 + Math.random() * 0.5;
        if (G.pool.thickAt(Math.sin(a) * rr, Math.cos(a) * rr) > 0.3) {
          c.plan = C.planTo(c, { m: 'plate', a, r: rr });
          c.act = { k: 'lick', t: 3 };
          return;
        }
      }
    }
    if (r < 0.75 && I.creams.length && Math.random() < 0.6) {
      const d = M.pick(I.creams);
      c.plan = C.planTo(c, { m: 'pud', u: d.u + (Math.random() - 0.5) * 0.03, v: Math.max(0.04, d.v - 0.04) });
      c.act = { k: 'play', t: 2.5 };
      return;
    }
    if (r < 0.84) {
      // climb high and look around / slide down
      const u = M.wrap01((Math.random() - 0.5) * 0.36);
      c.plan = C.planTo(c, { m: 'pud', u, v: 0.55 + Math.random() * 0.25 });
      c.act = Math.random() < 0.5 ? { k: 'slide', t: 0 } : { k: 'look', t: 3 };
      return;
    }
    if (r < 0.9) {
      c.act = { k: 'wave', t: 2 };
      return;
    }
    // wander
    if (c.loc.m === 'pud') c.plan = [{ go: { m: 'pud', u: M.wrap01(c.loc.u + (Math.random() - 0.5) * 0.12), v: M.clamp(c.loc.v + (Math.random() - 0.5) * 0.25, 0.04, 0.85) } }];
    else if (c.loc.m === 'plate') c.plan = [{ go: { m: 'plate', a: M.clamp(c.loc.a + (Math.random() - 0.5) * 0.8, -1.35, 1.35), r: M.clamp(c.loc.r + (Math.random() - 0.5) * 0.3, baseR(c.loc.a / TAU), 2.8) } }];
    c.act = { k: 'idle', t: 1 + Math.random() * 2 };
  }

  function stepToward(c, dest, dt) {
    const L = c.loc;
    let sp = 0.42 * dt;
    if (L.m === 'pud' && dest.m === 'pud') {
      const r = G.pud.rowR(L.v);
      const dx = M.adiff(dest.u, L.u) * TAU * r, dy = (dest.v - L.v) * G.pud.arc;
      const d = Math.hypot(dx, dy);
      sp *= dy > 0 ? 0.65 : 1.1;
      if (c.sticky > 0.3) sp *= 0.6;
      if (d <= sp) { L.u = M.wrap01(dest.u); L.v = dest.v; return true; }
      L.u = M.wrap01(L.u + (dx / d) * sp / (TAU * r));
      L.v = M.clamp(L.v + (dy / d) * sp / G.pud.arc, 0.02, 0.97);
      c.climbing = dy / d > 0.6;
      return false;
    }
    if (L.m === 'plate' && dest.m === 'plate') {
      const x0 = Math.sin(L.a) * L.r, z0 = Math.cos(L.a) * L.r, x1 = Math.sin(dest.a) * dest.r, z1 = Math.cos(dest.a) * dest.r;
      // go around the pudding (keep outside the base)
      const d = Math.hypot(x1 - x0, z1 - z0);
      if (d <= sp) { L.a = dest.a; L.r = dest.r; return true; }
      let nx = x0 + ((x1 - x0) / d) * sp, nz = z0 + ((z1 - z0) / d) * sp;
      let na = Math.atan2(nx, nz), nr = Math.hypot(nx, nz);
      const br = baseR(na / TAU);
      if (nr < br) nr = br;
      L.a = na; L.r = Math.min(2.85, nr);
      return false;
    }
    return true;
  }

  C.update = function (dt, t) {
    const pud = G.pud;
    for (const c of C.list) {
      c.t += dt;
      // emotion timer & chained feelings
      if (c.emoT > 0) {
        c.emoT -= dt;
        if (c.emoT <= 0) {
          if (c.seq && c.seq.length) { const f = c.seq.shift(); C.feel(c, f[0], f[1]); }
          else { c.emo = c.sleeping ? 'sleep' : 'neutral'; c.emoT = 0; }
        }
      }
      if (c.gestT > 0) { c.gestT -= dt; if (c.gestT <= 0) c.gest = 'idle'; }
      c.sticky = Math.max(0, c.sticky - dt * 0.02);
      c.creamHat = Math.max(0, c.creamHat - dt * 0.012);
      c.energy = Math.min(1, c.energy + dt * (c.sleeping ? 0.08 : -0.004));
      c.shake = Math.max(0, (c.shake || 0) - dt * 2);
      // physics of the little body
      c.hopV -= 900 * dt;
      c.hop += c.hopV * dt;
      if (c.hop < 0) { c.hop = 0; c.hopV = 0; }
      c.sqV += (-260 * (c.sq - 1) - 10 * c.sqV) * dt;
      c.sq += c.sqV * dt;
      // wishes
      if (c.wish) {
        c.wish.t += dt;
        if (c.wish.t > c.wish.life) { c.wish = null; c.wishCool = 20 + Math.random() * 20; C.feel(c, 'sad', 1.8); }
      } else if (!c.sleeping && c.loc.m !== 'held' && c.loc.m !== 'air' && C.list.length) {
        c.wishCool -= dt;
        if (c.wishCool < 0 && !C.list.some((o) => o.wish)) makeWish(c);
      }
      const L = c.loc;
      c.moving = false;
      if (L.m === 'air') {
        L.t += dt / L.T;
        if (L.t >= 1) land(c);
      } else if (L.m === 'held' || L.m === 'house' || L.m === 'spoon' || L.m === 'mold' || L.m === 'gone') {
        // controlled elsewhere
      } else if (L.m === 'enter') {
        // walking in along the table from a screen edge
        const tx = L.tx;
        const dx = tx - L.x;
        const sp = 70 * G.view.unit * dt;
        if (Math.abs(dx) < sp) {
          c.loc = { m: 'air', x0: L.x, y0: L.y, dest: L.dest, t: 0, T: 0.55, h: 60, how: 'gentle' };
          C.feel(c, 'happy', 1);
        } else { L.x += Math.sign(dx) * sp; c.moving = true; c.face = Math.sign(dx); }
      } else if (L.m === 'ladder') {
        L.s += dt * 0.28 / Math.max(0.3, Math.hypot(M.adiff(L.L.u1, L.L.u0) * 10, (L.L.v1 - L.L.v0) * 3.3));
        c.moving = true;
        c.climbing = true;
        if (L.s >= 1) { c.loc = { m: 'pud', u: L.L.u1, v: Math.min(0.95, L.L.v1 + 0.02) }; c.climbing = false; }
      } else if (c.sleeping) {
        if (!c.act) c.act = { k: 'nap', t: 6 };
        c.act.t -= dt;
        if (c.act.t <= 0) { c.sleeping = false; c.act = null; c.seq = null; C.feel(c, 'happy', 1.2, true); c.gest = 'stretch'; c.gestT = 1.2; }
      } else if (c.plan.length) {
        const st = c.plan[0];
        if (st.go) {
          const before = C.locScreen(c.loc, [0, 0, 0, 0])[0];
          if (stepToward(c, st.go, dt)) c.plan.shift();
          const after = C.locScreen(c.loc, [0, 0, 0, 0])[0];
          if (Math.abs(after - before) > 0.05) c.face = Math.sign(after - before);
          c.moving = true;
        } else if (st.sw) {
          c.loc = Object.assign({}, st.sw);
          c.hopV = 140;
          c.plan.shift();
        } else if (st.climb) {
          c.loc = { m: 'ladder', L: st.climb, s: 0 };
          c.plan.shift();
        } else c.plan.shift();
      } else if (c.act) {
        const a = c.act;
        a.t -= dt;
        doAct(c, a, dt);
        if (a.t <= 0) endAct(c, a);
      } else {
        c.idleT -= dt;
        if (c.idleT <= 0) { c.idleT = 0.5 + Math.random() * 1.5; pickTask(c); }
      }
      if (c.moving) c.walkPh += dt * (c.climbing ? 8 : 11);
      // screen position
      if (L.m === 'air') {
        const to = C.locScreen(L.dest, [0, 0, 0, 0]);
        const k = L.t;
        c.sx = M.lerp(L.x0, to[0], k);
        c.sy = M.lerp(L.y0, to[1], k) - 4 * L.h * G.view.unit * k * (1 - k);
        c.k = 1;
        c.vis = 1;
      } else if (L.m === 'held' || L.m === 'screen' || L.m === 'enter' || L.m === 'counter' || L.m === 'spoon' || L.m === 'mold' || L.m === 'house') {
        c.sx = L.x; c.sy = L.y; c.k = L.k || 1; c.vis = L.m === 'house' || L.m === 'mold' ? 0 : 1;
      } else {
        C.locScreen(L, pr);
        c.sx = pr[0]; c.sy = pr[1];
        c.k = M.clamp(11.6 / pr[2], 0.7, 1.4);
        c.vis = L.m === 'pud' ? M.clamp((pr[3] - 0.02) * 6, 0, 1) : 1;
      }
    }
  };

  function doAct(c, a, dt) {
    switch (a.k) {
      case 'nap':
        if (!c.sleeping) { c.sleeping = true; C.feel(c, 'sleepy', 1.5); c.seq = [['sleep', 999]]; }
        break;
      case 'eatChunk':
        c.gest = 'eat'; c.gestT = 0.3;
        if (a.chunk && I().chunks.indexOf(a.chunk) >= 0) { a.chunk.r -= dt * 0.012; if (a.chunk.r < 0.035) { I().chunks.splice(I().chunks.indexOf(a.chunk), 1); a.chunk = null; } }
        if (!a.fed) { a.fed = true; C.feel(c, 'yum', 3); }
        break;
      case 'lick':
        c.gest = 'lick'; c.gestT = 0.3;
        if (!a.fed) { a.fed = true; C.feel(c, 'yum', 2.5); }
        if (c.loc.m === 'plate') {
          const x = Math.sin(c.loc.a) * c.loc.r, z = Math.cos(c.loc.a) * c.loc.r;
          const pl = G.pool;
          const r = Math.hypot(x, z);
          const k = M.clamp(Math.floor((r - pl.R0) / pl.dr), 0, pl.PR - 1), i = Math.floor(M.wrap01(Math.atan2(x, z) / TAU) * pl.PU) % pl.PU;
          pl.P[k * pl.PU + i] *= 1 - dt * 0.15;
        }
        break;
      case 'play':
        if (!a.did) { a.did = true; C.feel(c, Math.random() < 0.5 ? 'laugh' : 'love', 2.2); }
        c.hopV = c.hop <= 0 && Math.random() < dt * 3 ? 150 : c.hopV;
        break;
      case 'look':
        if (!a.did) { a.did = true; c.gest = 'point'; c.gestT = 1.5; if (Math.random() < 0.5) C.feel(c, 'proud', 1.5); }
        break;
      case 'wave':
        if (!a.did) { a.did = true; c.gest = 'wave'; c.gestT = 1.8; c.face = 1; C.feel(c, 'happy', 1.2, true); if (G.Audio) G.Audio.voice(c.def.pitch, 'hello', c.id); }
        break;
      case 'slide':
        // slide down along the slope
        if (!a.did) { a.did = true; a.t = 4; C.feel(c, 'wee', 2.5); c.gest = 'cheer'; c.gestT = 3; }
        if (c.loc.m === 'pud') {
          c.loc.v -= dt * 0.22;
          if (c.loc.v < 0.03) { c.loc.v = 0.03; a.t = 0; C.feel(c, 'laugh', 1.4); }
        }
        break;
      case 'placeCherry':
        c.gest = 'hold'; c.gestT = 0.3;
        break;
      case 'fetch':
        break;
      case 'idle':
        break;
      case 'custom':
        if (a.fn) a.fn(c, dt);
        break;
    }
  }
  function I() { return G.Items; }
  function endAct(c, a) {
    c.act = null;
    if (a.k === 'placeCherry' && c.carry === 'cherry' && c.loc.m === 'pud') {
      c.carry = null;
      const ch = G.Items.addCherry('pud', { u: c.loc.u, v: Math.min(0.95, c.loc.v + 0.04) });
      if (a.cream && G.Items.creams.indexOf(a.cream) >= 0) { ch.mode = 'cream'; ch.cream = a.cream; ch.ox = (Math.random() - 0.5) * 0.08; ch.oz = 0.06; }
      ch.wv = -4;
      C.feel(c, 'proud', 1.8);
      if (G.Audio) G.Audio.pon(1.2);
    } else if (a.k === 'fetch' && a.cherry) {
      const i = G.Items.cherries.indexOf(a.cherry);
      if (i >= 0) { G.Items.cherries.splice(i, 1); c.carry = 'cherry'; C.feel(c, 'happy', 1.2); }
    } else if (a.k === 'endCustom' && a.end) a.end(c);
    if (a.onEnd) a.onEnd(c);
  }

  // ---------- drawing ----------
  function ik(sx, sy, tx, ty, l1, l2, side) {
    let dx = tx - sx, dy = ty - sy;
    let d = Math.hypot(dx, dy);
    const dm = l1 + l2 - 0.01;
    if (d > dm) { tx = sx + (dx / d) * dm; ty = sy + (dy / d) * dm; dx = tx - sx; dy = ty - sy; d = dm; }
    d = Math.max(d, Math.abs(l1 - l2) + 0.01);
    const a = Math.atan2(dy, dx);
    const ca = M.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const A = Math.acos(ca);
    const ang = a - side * A;
    return [sx + Math.cos(ang) * l1, sy + Math.sin(ang) * l1, tx, ty];
  }
  function handTargets(c, t) {
    const g = c.gest;
    const s = Math.sin(t * 12), s2 = Math.sin(t * 6);
    const walk = c.moving ? Math.sin(c.walkPh) : 0;
    switch (g) {
      case 'cheer': case 'wee': return [[-19 + 2 * s, -50 + 2 * s], [19 - 2 * s, -50 - 2 * s]];
      case 'clap': { const k = Math.abs(Math.sin(t * 14)); return [[-2 - 6 * k, -19], [2 + 6 * k, -19]]; }
      case 'wave': return [[-16, -9], [20 + 5 * Math.sin(t * 13), -46]];
      case 'hips': case 'stomp': return [[-16, -14], [16, -14]];
      case 'cover': return [[-6, -27], [6, -27]];
      case 'rub': return [[-7 + Math.sin(t * 10) * 2, -25], [7 - Math.sin(t * 10) * 2, -25]];
      case 'droop': return [[-12, -6], [12, -6]];
      case 'balance': return [[-27, -26 + 6 * s2], [27, -26 - 6 * s2]];
      case 'flail': return [[-24 + 6 * Math.sin(t * 22), -38], [24 + 6 * Math.cos(t * 22), -38]];
      case 'dangle': return [[-11, -50], [11, -50]];
      case 'hold': return [[-8, -50], [8, -50]];
      case 'hug': return [[-5, -17], [5, -17]];
      case 'eat': return [[-12, -15], [3, -18 + (Math.sin(t * 9) > 0 ? -1 : 4)]];
      case 'lick': return [[-14, -9], [14, -9]];
      case 'point': return [[-15, -10], [c.face * 27, -30]];
      case 'flinch': return [[-15, -30], [15, -30]];
      case 'shake': return [[-18 + 4 * s, -20], [18 - 4 * s, -20]];
      case 'sit': return [[-15, -6], [15, -6]];
      case 'sleep': return [[-9, -12], [9, -12]];
      case 'stretch': return [[-14, -54], [14, -54]];
      case 'wobble': return [[-22, -20 + 5 * s2], [22, -20 - 5 * s2]];
      case 'dance': return [[-18, -30 + 16 * Math.sin(t * 7)], [18, -30 - 16 * Math.sin(t * 7)]];
      case 'climb': return [[-10, -44 + 6 * Math.sin(c.walkPh)], [10, -44 - 6 * Math.sin(c.walkPh)]];
      default:
        if (c.carry) return [[-8, -50], [8, -50]];
        return [[-17 + walk * 3, -9 + Math.sin(t * 2) * 0.8], [17 + walk * 3, -9 - Math.sin(t * 2) * 0.8]];
    }
  }

  function bodyPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-17.5, -9);
    ctx.bezierCurveTo(-20, -27, -12, -41, 0, -41);
    ctx.bezierCurveTo(12, -41, 20, -27, 17.5, -9);
    ctx.bezierCurveTo(16.5, 1, -16.5, 1, -17.5, -9);
    ctx.closePath();
  }

  function drawHat(ctx, c) {
    const h = c.def.hat;
    ctx.save();
    if (c.hatOff) { ctx.restore(); return; }
    if (h === 'ribbon') {
      ctx.translate(9, -38); ctx.rotate(0.3);
      ctx.fillStyle = '#ff6f96';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-9, -9, -10, 2); ctx.quadraticCurveTo(-6, 5, 0, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(9, -9, 10, 2); ctx.quadraticCurveTo(6, 5, 0, 0); ctx.fill();
      ctx.fillStyle = '#ff9bb6'; ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, TAU); ctx.fill();
    } else if (h === 'sprout') {
      ctx.translate(0, -40);
      ctx.strokeStyle = '#4f9a5a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -6); ctx.stroke();
      ctx.fillStyle = '#7fcf73';
      ctx.beginPath(); ctx.ellipse(-5, -8, 6, 3.2, -0.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5, -9, 6, 3.2, 0.5, 0, TAU); ctx.fill();
    } else if (h === 'chef') {
      ctx.translate(0, -38);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#d8d0c8'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.rect(-9, -6, 18, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-6, -10, 6, 0, TAU); ctx.arc(0, -13, 7, 0, TAU); ctx.arc(6, -10, 6, 0, TAU); ctx.fill();
    } else if (h === 'beret') {
      ctx.translate(-2, -39); ctx.rotate(-0.25);
      ctx.fillStyle = '#7a63c9';
      ctx.beginPath(); ctx.ellipse(0, 0, 13, 5.5, 0, 0, TAU); ctx.fill();
      ctx.fillRect(-1, -8, 2, 4);
    } else if (h === 'cap') {
      ctx.translate(0, -37);
      ctx.fillStyle = '#ff8a7a';
      ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.ellipse(c.face * 10, 0, 9, 2.6, 0, 0, TAU); ctx.fill();
    } else if (h === 'flower') {
      ctx.translate(-9, -36);
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(Math.cos(k * 1.256) * 4, Math.sin(k * 1.256) * 4, 3.4, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#ffd44a'; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill();
    } else if (h === 'cherry') {
      ctx.translate(2, -40);
      ctx.strokeStyle = '#6f5326'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(2, -8, 7, -10); ctx.stroke();
      G.Items.drawCherry2D(ctx, 7, -8, 4, false);
    }
    ctx.restore();
  }

  function drawEye(ctx, x, y, type, c, side) {
    ctx.save();
    ctx.translate(x, y);
    const lx = c.lookX, ly = c.lookY;
    ctx.fillStyle = '#4a2e2a';
    ctx.strokeStyle = '#4a2e2a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.9;
    switch (type) {
      case 'happy':
        ctx.beginPath(); ctx.arc(0, 1.5, 3.3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); break;
      case 'closed':
        ctx.beginPath(); ctx.arc(0, -1, 3.2, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); break;
      case 'squint':
        ctx.beginPath(); ctx.moveTo(-3 * side, -2.5); ctx.lineTo(2.5 * side, 0); ctx.lineTo(-3 * side, 2.5); ctx.stroke(); break;
      case 'wide':
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 5, 0, 0, TAU); ctx.fill();
        ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#4a2e2a'; ctx.beginPath(); ctx.arc(lx * 0.8, ly * 0.8, 1.9, 0, TAU); ctx.fill(); break;
      case 'half':
        ctx.beginPath(); ctx.ellipse(lx * 0.5, 0.8, 3, 2.2, 0, 0, Math.PI); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-3.6, 0.6); ctx.lineTo(3.6, 0.6); ctx.stroke(); break;
      case 'cry':
        ctx.beginPath(); ctx.moveTo(-3, -1); ctx.lineTo(0, 1.2); ctx.lineTo(3, -1); ctx.stroke();
        ctx.fillStyle = 'rgba(120,190,255,0.85)';
        const tl = 4 + ((c.t * 3) % 1) * 8;
        ctx.beginPath(); ctx.ellipse(side * 1.5, 3 + tl * 0.5, 1.6, tl * 0.5, 0, 0, TAU); ctx.fill(); break;
      case 'spiral':
        ctx.lineWidth = 1.3; ctx.beginPath();
        for (let k = 0; k < 16; k++) { const a = k * 0.8 + c.t * 8 * side, r = k * 0.24; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.stroke(); break;
      case 'sad':
      case 'angry':
      default: {
        ctx.beginPath(); ctx.ellipse(lx, ly, 3.1, 3.9, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(lx - 1, ly - 1.4, 1.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(lx + 1.1, ly + 1.2, 0.6, 0, TAU); ctx.fill();
        if (type === 'sad') {
          ctx.fillStyle = c.def.col; ctx.beginPath(); ctx.moveTo(-4.5, -5); ctx.lineTo(4.5 * 1, -5); ctx.lineTo(side * 4.5, -1.5); ctx.closePath(); ctx.fill();
        } else if (type === 'angry') {
          ctx.fillStyle = c.def.col; ctx.beginPath(); ctx.moveTo(-4.5, -5.5); ctx.lineTo(4.5, -5.5); ctx.lineTo(-side * 4.5, -1.2); ctx.closePath(); ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  function drawMouth(ctx, type, c) {
    ctx.save();
    ctx.translate(0, -16.5);
    ctx.strokeStyle = '#4a2e2a';
    ctx.fillStyle = '#7a3a3a';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    switch (type) {
      case 'grin':
        ctx.beginPath(); ctx.moveTo(-4.5, -1); ctx.quadraticCurveTo(0, 7, 4.5, -1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff8f9c'; ctx.beginPath(); ctx.ellipse(0, 2.6, 2.4, 1.4, 0, 0, TAU); ctx.fill(); break;
      case 'O':
        ctx.beginPath(); ctx.ellipse(0, 1, 2.8, 3.6, 0, 0, TAU); ctx.fill(); break;
      case 'o':
        ctx.beginPath(); ctx.ellipse(0, 0.5, 1.7, 1.9, 0, 0, TAU); ctx.fill(); break;
      case 'frown':
        ctx.beginPath(); ctx.arc(0, 3.5, 3.4, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); break;
      case 'wavy':
        ctx.beginPath(); ctx.moveTo(-4.5, 0.5);
        for (let k = 0; k <= 6; k++) ctx.lineTo(-4.5 + k * 1.5, 0.5 + (k % 2 ? -1.2 : 1.2));
        ctx.stroke(); break;
      case 'flat':
        ctx.beginPath(); ctx.moveTo(-3, 0.5); ctx.lineTo(3, 0.5); ctx.stroke(); break;
      case 'pout':
        ctx.beginPath(); ctx.moveTo(-2.4, 1.6); ctx.quadraticCurveTo(0, -1.6, 2.4, 1.6); ctx.stroke(); break;
      case 'cry':
        ctx.beginPath(); ctx.moveTo(-4, 3); ctx.quadraticCurveTo(0, -3.5, 4, 3); ctx.closePath(); ctx.fill(); break;
      case 'chew': {
        const o = Math.sin(c.t * 14) > 0;
        if (o) { ctx.beginPath(); ctx.ellipse(0, 0.8, 2.4, 1.6, 0, 0, TAU); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(0, -1, 3, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); }
        break;
      }
      case 'smile':
      default:
        ctx.beginPath(); ctx.arc(0, -1.5, 3.4, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    }
    ctx.restore();
  }

  function drawWish(ctx, c, s) {
    const w = c.wish;
    const k = Math.min(1, w.t * 3) * Math.min(1, (w.life - w.t) * 0.8);
    const bob = Math.sin(c.t * 3) * 3;
    const x = c.sx + 30 * s * c.face, y = c.sy - 80 * s + bob;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = 'rgba(200,170,160,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(c.sx + 10 * s * c.face, c.sy - 52 * s, 3 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(c.sx + 18 * s * c.face, c.sy - 62 * s, 4.5 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    const R = 17 * s * M.easeOutBack(Math.min(1, w.t * 2.5));
    for (let a = 0; a < 7; a++) { const an = (a / 7) * TAU; ctx.arc(x + Math.cos(an) * R * 0.75, y + Math.sin(an) * R * 0.6, R * 0.5, 0, TAU); }
    ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y, R * 1.05, R * 0.85, 0, 0, TAU); ctx.fill();
    // picture of the wish
    const ps = s * 1.1;
    if (w.type === 'cherry') G.Items.drawCherry2D(ctx, x, y + 3 * ps, 7 * ps, true);
    else if (w.type === 'cream') G.Items.drawCream2D(ctx, x, y + 6 * ps, 9 * ps);
    else if (w.type === 'caramel') {
      ctx.fillStyle = '#d27a2c';
      ctx.beginPath(); ctx.moveTo(x, y - 10 * ps); ctx.quadraticCurveTo(x + 8 * ps, y + 2 * ps, x, y + 8 * ps); ctx.quadraticCurveTo(x - 8 * ps, y + 2 * ps, x, y - 10 * ps); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - 2.5 * ps, y, 2 * ps, 0, TAU); ctx.fill();
    } else if (w.type === 'scoop') {
      ctx.fillStyle = '#f0e6da'; ctx.strokeStyle = '#c8b5a2';
      ctx.beginPath(); ctx.ellipse(x, y + 4 * ps, 10 * ps, 6 * ps, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eab36c'; ctx.beginPath(); ctx.arc(x, y + 1 * ps, 7 * ps, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#c4692a'; ctx.beginPath(); ctx.ellipse(x, y - 4 * ps, 5 * ps, 2 * ps, 0, 0, TAU); ctx.fill();
    } else if (w.type === 'tickle') {
      // a little hand with motion lines
      ctx.fillStyle = '#ffe0cc'; ctx.strokeStyle = '#d9a88c';
      ctx.beginPath(); ctx.arc(x, y + 2 * ps, 6 * ps, 0, TAU); ctx.fill(); ctx.stroke();
      for (let f = 0; f < 4; f++) { ctx.beginPath(); ctx.ellipse(x - 4.5 * ps + f * 3 * ps, y - 5 * ps, 1.4 * ps, 3.4 * ps, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = '#ff9fb8'; ctx.lineWidth = 1.5;
      const wv = Math.sin(c.t * 10) * 2;
      ctx.beginPath(); ctx.moveTo(x + 9 * ps, y - 4 * ps + wv); ctx.lineTo(x + 13 * ps, y - 6 * ps + wv); ctx.moveTo(x - 9 * ps, y - 4 * ps - wv); ctx.lineTo(x - 13 * ps, y - 6 * ps - wv); ctx.stroke();
    }
    ctx.restore();
  }

  C.drawOne = function (ctx, c, t) {
    if (c.vis <= 0.01) return;
    const E = EMO[c.emo] || EMO.neutral;
    const u = G.view.unit;
    const s = 1.22 * u * c.k;
    ctx.save();
    ctx.globalAlpha = c.vis;
    ctx.translate(c.sx, c.sy);
    // ground shadow
    if (c.loc.m !== 'air' && c.loc.m !== 'held') {
      ctx.fillStyle = 'rgba(90,40,20,0.22)';
      ctx.beginPath(); ctx.ellipse(0, 0, 15 * s, 4 * s, 0, 0, TAU); ctx.fill();
    }
    ctx.scale(s, s);
    // whole-body motion
    let tilt = 0, hop = c.hop / (s * 1.0) * 0.5, sqx = 1, sqy = 1;
    const g = c.gest;
    if (g === 'balance' || g === 'wobble') tilt = Math.sin(t * 9) * 0.25;
    if (c.shake > 0.1) tilt += Math.sin(t * 30) * 0.12 * c.shake;
    if (g === 'stomp') { hop += Math.abs(Math.sin(t * 10)) * 4; tilt = Math.sin(t * 10) * 0.06; }
    if (g === 'cheer' || g === 'wee') hop += Math.abs(Math.sin(t * 9)) * 6;
    if (g === 'dance') { hop += Math.abs(Math.sin(t * 7)) * 5; tilt = Math.sin(t * 3.5) * 0.15; }
    if (g === 'dangle') { tilt = Math.sin(t * 4) * 0.35; }
    if (g === 'flail') tilt = Math.sin(t * 15) * 0.3;
    if (g === 'shake' || c.emo === 'scared') tilt += Math.sin(t * 40) * 0.04;
    if (g === 'lick') tilt = 0.35 * c.face;
    if (g === 'sleep' || c.sleeping) tilt = -0.25;
    if (c.moving && !c.climbing) hop += Math.abs(Math.sin(c.walkPh)) * 2.5;
    const breath = 1 + Math.sin(t * 2.2 + c.id) * 0.02;
    sqy = c.sq * breath; sqx = 1 / Math.sqrt(Math.max(0.3, sqy));
    ctx.translate(0, -hop);
    ctx.rotate(tilt);
    ctx.scale(sqx, sqy);
    if (g === 'sit' || c.sleeping) ctx.translate(0, 4);
    // legs
    ctx.strokeStyle = c.def.dark;
    ctx.lineCap = 'round';
    ctx.lineWidth = 5.5;
    const lp = c.moving ? Math.sin(c.walkPh) : 0;
    ctx.beginPath();
    if (g === 'sit' || c.sleeping) {
      ctx.moveTo(-7, -4); ctx.lineTo(-11, 1); ctx.moveTo(7, -4); ctx.lineTo(11, 1);
    } else if (g === 'dangle' || g === 'flail') {
      const k = Math.sin(t * 16) * 3;
      ctx.moveTo(-6, -4); ctx.lineTo(-7 + k, 4); ctx.moveTo(6, -4); ctx.lineTo(7 - k, 4);
    } else {
      ctx.moveTo(-6.5, -4); ctx.lineTo(-7 - lp * 2, 0 - Math.max(0, lp) * 3);
      ctx.moveTo(6.5, -4); ctx.lineTo(7 - lp * 2, 0 - Math.max(0, -lp) * 3);
    }
    ctx.stroke();
    // carried things behind/above
    const hands = handTargets(c, t);
    // body
    const red = E.red || 0;
    const bg = ctx.createRadialGradient(-6, -30, 2, 0, -20, 26);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.35, c.def.col);
    bg.addColorStop(1, c.def.dark);
    bodyPath(ctx);
    ctx.fillStyle = bg;
    ctx.fill();
    if (red > 0) {
      // flushed with anger: warm pink glow, little steam puffs
      const rg = ctx.createRadialGradient(0, -24, 4, 0, -24, 26);
      rg.addColorStop(0, `rgba(255,120,130,${0.28 * red})`);
      rg.addColorStop(1, 'rgba(255,120,130,0)');
      ctx.fillStyle = rg; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      const pf = (t * 2) % 1;
      ctx.beginPath(); ctx.arc(-20 - pf * 6, -38 - pf * 8, 2.5 + pf * 3, 0, TAU); ctx.arc(20 + pf * 6, -38 - pf * 8, 2.5 + pf * 3, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90,50,50,0.35)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // caramel coat
    if (c.sticky > 0.05) {
      ctx.save();
      bodyPath(ctx);
      ctx.clip();
      ctx.fillStyle = `rgba(200,110,40,${0.75 * c.sticky})`;
      ctx.beginPath();
      ctx.moveTo(-22, -45);
      ctx.lineTo(22, -45);
      ctx.lineTo(22, -30);
      for (let k = 0; k <= 6; k++) {
        const x = 22 - k * 7.3;
        const dl = (k % 2 ? 10 : 4) * c.sticky + Math.sin(t * 2 + k) * 1.5;
        ctx.quadraticCurveTo(x - 1, -30 + dl + 3, x - 3.6, -30 + dl);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,240,220,0.6)';
      ctx.beginPath(); ctx.ellipse(-7, -37, 4, 1.6, -0.3, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // face
    ctx.save();
    const look = c.look;
    c.lookX = look ? M.clamp((look[0] - c.sx) / 60, -1, 1) : Math.sin(t * 0.7 + c.id) * 0.5;
    c.lookY = look ? M.clamp((look[1] - c.sy) / 120, -1, 1) : 0;
    let eyes = E.eyes;
    if (eyes === 'open' && (t + c.id * 1.7) % 3.7 < 0.12) eyes = 'closed';
    drawEye(ctx, -6.5, -24.5, eyes, c, -1);
    drawEye(ctx, 6.5, -24.5, eyes, c, 1);
    // brows
    if (E.brows) {
      ctx.strokeStyle = '#4a2e2a'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath();
      if (E.brows === 1) { ctx.moveTo(-9, -32); ctx.quadraticCurveTo(-6.5, -34, -4, -32); ctx.moveTo(4, -32); ctx.quadraticCurveTo(6.5, -34, 9, -32); }
      else if (E.brows === -1) { ctx.moveTo(-9, -30); ctx.lineTo(-4, -32); ctx.moveTo(4, -32); ctx.lineTo(9, -30); }
      else { ctx.moveTo(-9, -32.5); ctx.lineTo(-4, -30); ctx.moveTo(4, -30); ctx.lineTo(9, -32.5); }
      ctx.stroke();
    }
    // cheeks
    const bl = E.blush * (c.emo === 'angry' ? 1.2 : 1);
    if (bl > 0) {
      ctx.fillStyle = c.emo === 'angry' ? `rgba(255,70,80,${0.55 * bl})` : `rgba(255,120,140,${0.45 * bl})`;
      ctx.beginPath(); ctx.ellipse(-11.5, -18.5, 3.4, 2.2, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(11.5, -18.5, 3.4, 2.2, 0, 0, TAU); ctx.fill();
      if (c.emo === 'angry') { // puffed cheeks
        ctx.strokeStyle = 'rgba(160,60,60,0.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(-11, -17, 4.5, 0.4, 2.2); ctx.stroke(); ctx.beginPath(); ctx.arc(11, -17, 4.5, 0.9, 2.7); ctx.stroke();
      }
    }
    drawMouth(ctx, E.mouth, c);
    if (c.emo === 'sad' || c.emo === 'cry') {
      ctx.fillStyle = 'rgba(120,190,255,0.8)';
      const ty = (c.t * 1.3) % 1;
      ctx.beginPath(); ctx.ellipse(-8, -19 + ty * 10, 1.5, 2.2, 0, 0, TAU); ctx.fill();
    }
    if (c.emo === 'scared' || c.emo === 'sticky') {
      ctx.fillStyle = 'rgba(150,210,255,0.85)';
      ctx.beginPath(); ctx.moveTo(15, -36); ctx.quadraticCurveTo(19, -30, 15, -27); ctx.quadraticCurveTo(11, -30, 15, -36); ctx.fill();
    }
    ctx.restore();
    drawHat(ctx, c);
    if (c.creamHat > 0.05) G.Items.drawCream2D(ctx, -1, -40, 9 * Math.min(1, c.creamHat + 0.4));
    // arms
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let side = -1; side <= 1; side += 2) {
      const h = hands[side < 0 ? 0 : 1];
      const sx = side * 14, sy = -21;
      const e = ik(sx, sy, h[0], h[1], 8.5, 8.5, side);
      ctx.strokeStyle = c.def.dark;
      ctx.lineWidth = 5.2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(e[0], e[1]); ctx.lineTo(e[2], e[3]); ctx.stroke();
      ctx.strokeStyle = c.def.col;
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(e[0], e[1]); ctx.lineTo(e[2], e[3]); ctx.stroke();
      ctx.fillStyle = c.def.col;
      ctx.beginPath(); ctx.arc(e[2], e[3], 3, 0, TAU); ctx.fill();
    }
    // carried items
    if (c.carry) {
      const top = g === 'hug' ? [0, -16] : [0, -56];
      if (c.carry === 'cherry') G.Items.drawCherry2D(ctx, top[0], top[1], 7, true);
      else if (c.carry === 'cream') G.Items.drawCream2D(ctx, top[0], top[1] + 4, 9);
      else if (c.carry === 'ladder') {
        ctx.strokeStyle = '#c99a72'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-26, -58); ctx.lineTo(26, -52); ctx.moveTo(-26, -50); ctx.lineTo(26, -44); ctx.stroke();
        for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(-22 + k * 9, -57.5 + k * 1.1); ctx.lineTo(-22 + k * 9, -49.5 + k * 1.1); ctx.stroke(); }
      } else if (c.carry === 'spoon') {
        ctx.save(); ctx.translate(0, -54); ctx.rotate(-0.3);
        ctx.fillStyle = '#f6efe6'; ctx.strokeStyle = '#c8b5a2'; ctx.lineWidth = 1;
        ctx.fillRect(-20, -1.6, 30, 3.2); ctx.beginPath(); ctx.ellipse(14, 0, 8, 6, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (c.carry === 'umbrella') {
        ctx.save(); ctx.translate(0, -50);
        ctx.strokeStyle = '#b89a80'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -14); ctx.stroke();
        ctx.fillStyle = '#ffd1dc'; ctx.beginPath(); ctx.arc(0, -14, 20, Math.PI, 0); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    if (c.wish && c.vis > 0.5) drawWish(ctx, c, s / 1.22 * 1.1);
  };

  C.drawHatOnly = function (ctx, c) { drawHat(ctx, c); };
  C.draw = function (ctx, t) {
    const arr = C.list.slice().sort((a, b) => a.sy - b.sy);
    for (const c of arr) if (c.loc.m !== 'held') C.drawOne(ctx, c, t);
  };
  C.drawHeld = function (ctx, t) {
    for (const c of C.list) if (c.loc.m === 'held') C.drawOne(ctx, c, t);
  };
  C.hit = function (x, y, rad) {
    let best = null, bd = 1e9;
    for (const c of C.list) {
      if (c.vis < 0.5 || c.loc.m === 'held' || c.loc.m === 'house' || c.loc.m === 'mold') continue;
      const s = 1.22 * G.view.unit * c.k;
      const d = Math.hypot(x - c.sx, y - (c.sy - 20 * s));
      if (d < (rad || 26) * s && d < bd) { bd = d; best = c; }
    }
    return best;
  };
})();
