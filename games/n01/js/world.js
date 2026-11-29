/* まほうの洗濯機 — world simulation: machine, rope, items, colour transfer, visitors, director */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U, I = N1.Items, F = N1.FX, C = N1.Chars, A = N1.Audio;
  var W = (N1.World = {});
  W.t = 0;
  W.frame = 0;
  W.magic = 0.14;
  W.wind = 0;
  W.night = 0;
  W.items = [];
  W.adds = [];
  W.visitors = [];
  W.flies = [];
  W.fireflies = [];
  W.gifts = { flowers: 0, yarn: [], kerFlowers: 0, feathers: 0 };
  W.shake = { x: 0, y: 0 };
  W.stats = { washes: 0, dried: 0, rainbowWashes: 0, visitorsHappy: 0, taps: 0, drags: 0, events: {}, combos: {} };
  W.lastInput = 0;
  W.log = [];

  function logEv(name) {
    W.stats.events[name] = (W.stats.events[name] || 0) + 1;
    W.log.push({ t: +W.t.toFixed(1), e: name });
    if (W.log.length > 80) W.log.shift();
  }
  W.logEv = logEv;
  W.pan = function (x) { return U.clamp((x / W.L.W) * 1.6 - 0.8, -0.8, 0.8); };

  // ======================================================== homes
  function buildZones(L) {
    var b1 = L.basket1, b2 = L.basket2, lb = L.lbasket, s1 = L.shelf1;
    var Z = [];
    var st = { id: 'stack', form: 'folded', sc: 1, rect: [176, 600, 374, 806], slots: [] };
    for (var i = 0; i < 5; i++) st.slots.push({ x: 282 + (i % 2 ? 3 : -2), y: 790 - 17 - i * 30, rot: 0 });
    Z.push(st);
    Z.push({ id: 'roll', form: 'rolled', sc: 0.95, rect: [s1.x0, s1.y - 120, s1.x0 + 225, s1.y + 12], slots: [{ x: s1.x0 + 72, y: s1.y - 22, rot: 0 }, { x: s1.x0 + 168, y: s1.y - 22, rot: 0 }, { x: s1.x0 + 120, y: s1.y - 64, rot: 0 }] });
    Z.push({ id: 'b1', form: 'open', sc: 0.66, occl: 'b1', rect: [b1.x - b1.w / 2 - 14, b1.y - b1.h - 90, b1.x + b1.w / 2 + 14, b1.y + 6], slots: [{ x: b1.x - 42, y: b1.y - b1.h - 6, rot: -0.35 }, { x: b1.x + 2, y: b1.y - b1.h - 14, rot: 0.06 }, { x: b1.x + 44, y: b1.y - b1.h - 4, rot: 0.4 }] });
    Z.push({ id: 'b2', form: 'open', sc: 0.66, occl: 'b2', rect: [b2.x - b2.w / 2 - 14, b2.y - b2.h - 90, b2.x + b2.w / 2 + 14, b2.y + 6], slots: [{ x: b2.x - 42, y: b2.y - b2.h - 6, rot: -0.3 }, { x: b2.x + 2, y: b2.y - b2.h - 14, rot: 0.08 }, { x: b2.x + 44, y: b2.y - b2.h - 4, rot: 0.38 }] });
    Z.push({ id: 'lb', form: 'open', sc: 0.74, occl: 'lb', rect: [lb.x - lb.w / 2 - 14, lb.y - lb.h - 110, lb.x + lb.w / 2 + 14, lb.y + 8], slots: [{ x: lb.x - 78, y: lb.y - lb.h - 2, rot: -0.25 }, { x: lb.x - 24, y: lb.y - lb.h - 14, rot: 0.05 }, { x: lb.x + 32, y: lb.y - lb.h - 10, rot: -0.08 }, { x: lb.x + 82, y: lb.y - lb.h - 2, rot: 0.3 }, { x: lb.x - 52, y: lb.y - lb.h - 30, rot: -0.15 }, { x: lb.x + 56, y: lb.y - lb.h - 30, rot: 0.18 }] });
    Z.push({ id: 'rug', form: 'open', sc: 0.82, rect: [L.W - 400, 905, L.W - 20, 1000], slots: [{ x: L.W - 300, y: 952, rot: -0.05 }, { x: L.W - 175, y: 962, rot: 0.06 }, { x: L.W - 380, y: 975, rot: 0.1 }] });
    Z.push({ id: 'counter', form: 'open', sc: 0.66, rect: [300, 380, 412, 538], slots: [{ x: 382, y: 498, rot: 0 }] });
    return Z;
  }
  W.zoneById = function (id) { for (var i = 0; i < W.zones.length; i++) if (W.zones[i].id === id) return W.zones[i]; return null; };
  function slotPos(it) {
    var z = W.zoneById(it.home.zone), s = z.slots[it.home.slot];
    return s;
  }
  W.slotPos = slotPos;
  function slotFree(z, idx) {
    for (var i = 0; i < W.items.length; i++) {
      var it = W.items[i];
      if (it.place === 'home' && it.home && it.home.zone === z.id && it.home.slot === idx) return false;
      if (it.pending && it.pending.zone === z.id && it.pending.slot === idx) return false;
    }
    return true;
  }
  function freeSlot(z, x, y) {
    var best = -1, bd = 1e9;
    for (var i = 0; i < z.slots.length; i++) {
      if (!slotFree(z, i)) continue;
      if (z.id === 'stack') { if (i < bd) { bd = i; best = i; } continue; } // stack fills from the bottom
      var d = Math.abs(z.slots[i].x - x) + Math.abs(z.slots[i].y - y) * 0.5;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function formFor(it, z) {
    if (it.T.plush) return 'open';
    if (z.form === 'rolled') return it.type === 'towel' || it.type === 'blanket' ? 'rolled' : 'open';
    if (z.form === 'folded') return it.type === 'towel' || it.type === 'blanket' || it.type === 'shirt' ? 'folded' : 'open';
    return 'open';
  }
  W.zoneAt = function (x, y) {
    for (var i = 0; i < W.zones.length; i++) {
      var r = W.zones[i].rect;
      if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return W.zones[i];
    }
    return null;
  };
  // put an item away (folded / sitting) in a shelf, basket or on the rug
  W.store = function (it, x, y) {
    var z = W.zoneAt(x, y);
    if (!z) return false;
    var idx = freeSlot(z, x, y);
    if (idx < 0) return false;
    var s = z.slots[idx];
    var form = formFor(it, z);
    var d = I.dims(it, form);
    var sc = z.sc * (z.form === 'folded' && form === 'open' ? 0.6 : 1);
    var cy = z.id === 'rug' || z.id === 'counter' ? s.y - d.h * sc * 0.45 : s.y;
    it.pending = { zone: z.id, slot: idx };
    W.flyItem(it, s.x, cy, 0.35, -30, function () {
      it.pending = null;
      setHome(it, z, idx);
      A.click(W.pan(s.x));
      if (form === 'folded' || form === 'rolled') { F.burst('spark', s.x, s.y, 5, 60, { max: 0.7, size: 7 }); A.soft(880, W.pan(s.x)); }
      it.hopV = 200; it.hop = 0.1;
    }, sc);
    return true;
  };
  function setHome(it, z, idx) {
    it.place = 'home';
    it.home = { zone: z.id, slot: idx, form: formFor(it, z), sc: z.sc * (z.form === 'folded' && formFor(it, z) === 'open' ? 0.6 : 1) };
    var s = z.slots[idx];
    it.x = s.x;
    it.y = s.y;
    it.rot = s.rot;
  }

  // ======================================================== rope (verlet)
  var rope = (W.rope = { n: 26, p: [], q: [], load: [], items: [] });
  rope.init = function (L) {
    var R = L.rope;
    this.ax = R.ax; this.ay = R.ay; this.bx = R.bx; this.by = R.by;
    this.p = []; this.q = []; this.load = [];
    for (var i = 0; i < this.n; i++) {
      var t = i / (this.n - 1);
      var x = U.lerp(R.ax, R.bx, t), y = U.lerp(R.ay, R.by, t) + Math.sin(t * Math.PI) * 40;
      this.p.push([x, y]);
      this.q.push([x, y]);
      this.load.push(0);
    }
    this.len = U.dist(R.ax, R.ay, R.bx, R.by);
    this.rest = (this.len * 1.018) / (this.n - 1);
  };
  rope.step = function (dt) {
    var n = this.n, i;
    for (i = 0; i < n; i++) this.load[i] = 0;
    for (var k = 0; k < this.items.length; k++) {
      var it = this.items[k];
      var j = Math.round(it.ropeU * (n - 1));
      var w = it.T.weight * (0.5 + it.wet * 1.2);
      this.load[j] += w * 0.6;
      if (j > 0) this.load[j - 1] += w * 0.2;
      if (j < n - 1) this.load[j + 1] += w * 0.2;
    }
    var g = 520, wind = W.wind;
    for (i = 1; i < n - 1; i++) {
      var p = this.p[i], q = this.q[i];
      var vx = (p[0] - q[0]) * 0.985, vy = (p[1] - q[1]) * 0.985;
      q[0] = p[0];
      q[1] = p[1];
      var ax = wind * 60 * Math.sin(i * 0.5 + W.t * 2.3), ay = g * (1 + this.load[i] * 0.9);
      p[0] += vx + ax * dt * dt;
      p[1] += vy + ay * dt * dt;
    }
    for (var it2 = 0; it2 < 10; it2++) {
      for (i = 0; i < n - 1; i++) {
        var a = this.p[i], b = this.p[i + 1];
        var dx = b[0] - a[0], dy = b[1] - a[1];
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        var diff = (d - this.rest) / d;
        var fa = i === 0 ? 0 : 0.5, fb = i + 1 === n - 1 ? 0 : 0.5;
        if (fa + fb === 0) continue;
        var s = fa + fb;
        a[0] += dx * diff * (fa / s);
        a[1] += dy * diff * (fa / s);
        b[0] -= dx * diff * (fb / s);
        b[1] -= dy * diff * (fb / s);
      }
      this.p[0][0] = this.ax; this.p[0][1] = this.ay;
      this.p[n - 1][0] = this.bx; this.p[n - 1][1] = this.by;
    }
  };
  rope.pointAt = function (u) {
    var f = U.clamp(u, 0, 1) * (this.n - 1);
    var i = Math.min(this.n - 2, Math.floor(f)), t = f - i;
    var a = this.p[i], b = this.p[i + 1];
    return { x: U.lerp(a[0], b[0], t), y: U.lerp(a[1], b[1], t), ang: Math.atan2(b[1] - a[1], b[0] - a[0]), vx: (a[0] - this.q[i][0]) };
  };
  rope.uAtX = function (x) { return U.clamp((x - this.ax) / (this.bx - this.ax), 0.06, 0.94); };
  rope.halfU = function (it) { return (it.T.w * 0.5 * 0.98) / (this.bx - this.ax); };
  rope.fits = function (u, it, ignore) {
    var h = this.halfU(it);
    if (u - h < 0.04 || u + h > 0.96) return false;
    for (var i = 0; i < this.items.length; i++) {
      var o = this.items[i];
      if (o === ignore) continue;
      if (Math.abs(o.ropeU - u) < h + this.halfU(o) + 0.004) return false;
    }
    return true;
  };
  rope.freeU = function (x, it) {
    it = it || { T: I.TYPES.towel };
    var u0 = this.uAtX(x);
    for (var s = 0; s < 120; s++) {
      var off = (s % 2 ? 1 : -1) * Math.ceil(s / 2) * 0.008;
      var u = u0 + off;
      if (u < 0.05 || u > 0.95) continue;
      if (this.fits(u, it)) return u;
    }
    return null;
  };
  rope.distTo = function (x, y) {
    var u = this.uAtX(x), p = this.pointAt(u);
    return { d: y - p.y, u: u, p: p };
  };

  // ======================================================== machine
  var M = (W.machine = {
    state: 'spin', omega: 2.6, angle: 0, spinT: 6, slowT: 0, door: 0, doorT: 0, doorHold: 0,
    contents: [], add: { soap: 0, lav: 0, crystal: 0 }, foam: 0.3, dye: { ryb: [0, 0, 0], amt: 0 },
    fam: {}, mode: 1, dialAng: 0, dialTarget: 0, glow: 0, knock: 0, released: [], doneT: 0, stirs: [], splats: [], wobble: 0, burpT: 0
  });
  var MODES = [
    { omega: 2.2, foam: 0.06, col: [0.98, 0.86, 0.6] }, // feather (gentle)
    { omega: 3.4, foam: 0.1, col: [0.55, 0.8, 1] }, // wave
    { omega: 3.0, foam: 0.2, col: [0.85, 0.95, 1] }, // bubbles
    { omega: 4.0, foam: 0.1, col: [1, 0.8, 0.95] } // star
  ];
  W.MODES = MODES;

  W.machineTopAt = function (x) {
    var b = W.L.body, x0 = b.x0, x1 = b.x1 + b.side, rc = b.rt;
    if (x < x0 + 2 || x > x1 - 2) return null;
    var y;
    if (x < x0 + rc) { var dx = x0 + rc - x; y = b.y0 + rc - Math.sqrt(Math.max(0, rc * rc - dx * dx)); }
    else if (x > x1 - rc) { var dx2 = x - (x1 - rc); y = b.y0 + rc - Math.sqrt(Math.max(0, rc * rc - dx2 * dx2)); }
    else y = b.y0;
    if (y > b.y0 + rc * 0.62) return null;
    return y;
  };
  W.machineSideX = function (y, dir) {
    var b = W.L.body, rc = b.rt;
    var cy = b.y0 + rc;
    if (y >= cy) return dir < 0 ? b.x0 + 1 : b.x1 + b.side - 1;
    var dy = cy - y;
    var dx = Math.sqrt(Math.max(0, rc * rc - dy * dy));
    return dir < 0 ? b.x0 + rc - dx : b.x1 + b.side - rc + dx;
  };
  W.shelfAt = function (x, y0, y1) {
    var L = W.L;
    var s = [[L.counter.x0, L.counter.x1, L.counter.top - 8], [L.shelf1.x0, L.shelf1.x1, L.shelf1.y], [L.shelf2.x0, L.shelf2.x1, L.shelf2.y]];
    for (var i = 0; i < s.length; i++) if (x > s[i][0] && x < s[i][1] && y0 < s[i][2] && y1 >= s[i][2]) return s[i][2];
    return null;
  };
  W.inMachine = function (x, y) {
    var L = W.L;
    if (U.dist(x, y, L.mx, L.my) < L.RO + 30) return true;
    var b = L.body;
    if (!(x > b.x0 + 14 && x < b.x1 + b.side - 8 && y < b.y1 - 6)) return false;
    var top = W.machineTopAt(x);
    if (top === null) return y > b.y0 + b.rt && y < b.y1 - 6;
    return y > top + 14;
  };
  W.inGlass = function (x, y) { return U.dist(x, y, W.L.mx, W.L.my) < W.L.RG; };

  // ======================================================== items
  function mk(type, c1, c2, pat, extra) { var it = I.create(type, c1, c2, pat, extra); W.items.push(it); return it; }

  W.init = function (L) {
    W.L = L;
    W.zones = buildZones(L);
    rope.init(L);
    // ---- items in the drum (like the concept)
    var d1 = mk('sock', '#a77ce0', '#ffd75e', 'stars'), d2 = mk('bear', '#c4925f', '#e9c29a'), d3 = mk('sock', '#ef5350', '#ffd54f', 'stripe');
    [d1, d2, d3].forEach(function (it, i) { it.place = 'drum'; it.wet = 1; M.contents.push(it); it.dr = 120 + i * 40; it.da = i * 2.1; it.dph = i * 1.7; it.x = L.mx; it.y = L.my; });
    // ---- homes
    var put = function (it, zid, slot) { setHome(it, W.zoneById(zid), slot); };
    put(mk('towel', '#cdb6e6', '#a58bd4', 'plain'), 'stack', 0);
    put(mk('towel', '#bcd3a9', '#8fb27e', 'plain'), 'stack', 1);
    put(mk('towel', '#f3c3cf', '#e297aa', 'dots'), 'stack', 2);
    put(mk('towel', '#c4b4ec', '#ffffff', 'plain'), 'stack', 3);
    put(mk('towel', '#f3e4cc', '#e0c39c', 'plain'), 'roll', 0);
    put(mk('towel', '#f6c9a6', '#e7a27a', 'plain'), 'roll', 1);
    put(mk('sock', '#7fcf91', '#5d9fe0', 'stripe'), 'b1', 0);
    put(mk('sock', '#ff7a7a', '#ffe082', 'stripe'), 'b1', 1);
    put(mk('sock', '#eac8f2', '#ffffff', 'rainbowstripe'), 'b1', 2);
    put(mk('sock', '#f6a8c8', '#a98ce2', 'stripe'), 'b2', 0);
    put(mk('sock', '#ffffff', '#f4f4f4', 'plain'), 'b2', 1);
    put(mk('sock', '#7fb3f2', '#ffe17a', 'stripe'), 'b2', 2);
    var bl = mk('blanket', '#f4dccb', '#9cc6e2', 'plaid', { dirty: 0.5 }); put(bl, 'lb', 0);
    var sh = mk('shirt', '#ffffff', '#ff8fa6', 'heart', { dirty: 0.6 }); put(sh, 'lb', 1);
    var bn = mk('bunny', '#f7ecdc', '#f4b4c2', 'plain', { dirty: 0.3 }); put(bn, 'lb', 2);
    var sy = mk('shirt', '#ffe48c', '#f2a65a', 'star', { dirty: 0.5 }); put(sy, 'lb', 3);
    put(mk('cloud', '#c4e6f4', '#ffffff', 'plain'), 'rug', 0);
    put(mk('star', '#ece3fa', '#c8b4ee', 'plain'), 'counter', 0);
    // floor
    var f1 = mk('sock', '#ff9e4a', '#ffd27a', 'dots', { dirty: 0.4 });
    f1.place = 'floor'; f1.x = L.mx + 250; f1.y = 948; f1.rot = 0.4;
    var f2 = mk('sock', '#86d48f', '#fff07a', 'dots', { dirty: 0.3 });
    f2.place = 'floor'; f2.x = L.mx - 290; f2.y = 968; f2.rot = -0.3;
    // rope (dry)
    var r1 = mk('towel', '#bfe8d8', '#7fc9b0', 'plain', { fluff: 0.5 });
    var r2 = mk('sock', '#ffc2d6', '#ff8fb3', 'stripe', { fluff: 0.5 });
    W.hang(r1, 0.2, true);
    W.hang(r2, 0.78, true);
    // a little foam already spilled (it grows as you play)
    [[-230, 900], [250, 912]].forEach(function (c, ci) {
      for (var fi = 0; fi < 7; fi++) {
        var fb0 = F.foamBlob(L.mx + c[0] + (Math.random() - 0.5) * 90, c[1] + (Math.random() - 0.5) * 22, (fi < 2 ? 26 : 14) + Math.random() * 12, 'pile');
        if (fb0) { fb0.r = fb0.tr; fb0.melt = 0.04; }
      }
    });
    // ---- mouse
    W.mouse = C.makeMouse(L);
    // ---- additives
    W.adds.push({ kind: 'soap', x: 66, y: 508, hx: 66, hy: 508, place: 'home', size: 1, id: 'soap' });
    W.adds.push({ kind: 'crystal', x: 168, y: 976, hx: 168, hy: 976, place: 'home', size: 1, hue: 0.78, glow: 0, id: 'c1' });
    W.adds.push({ kind: 'crystal', x: 258, y: 940, hx: 258, hy: 940, place: 'home', size: 0.8, hue: 0.55, glow: 0, id: 'c2' });
    W.adds.push({ kind: 'crystal', x: L.W - 60, y: 240, hx: L.W - 60, hy: 240, place: 'home', size: 0.9, hue: 0.85, glow: 0, id: 'c3', shelf: 1 });
    W.adds.push({ kind: 'crystal', x: L.W - 52, y: 536, hx: L.W - 52, hy: 536, place: 'home', size: 0.85, hue: 0.62, glow: 0, id: 'c4', shelf: 2 });
    // ---- hanging bundles
    W.bundles = L.bundles.map(function (b, i) { return { b: b, ang: 0, vel: 0, ph: i * 1.7, sprigs: 0 }; });
    // ---- fairy lights
    W.lights = [];
    for (var li = 0; li < 13; li++) W.lights.push({ str: 'rope', u: 0.04 + li * 0.075, lit: li % 4 === 1, col: 0, ph: Math.random() * 6 });
    for (var lj = 0; lj < 9; lj++) W.lights.push({ str: 'shelf', u: 0.05 + lj * 0.112, lit: lj % 3 === 0, col: 0, ph: Math.random() * 6 });
    // ivy growth
    W.ivy = 0.35;
    W.dir = { next: 9, tod: 0.06, wx: 'sun', wxT: 38, cloud: 0, rain: 0, rainbow: 0, last: {}, hopT: 4 };
  };

  W.relayout = function (L) {
    var oldL = W.L;
    W.L = L;
    W.zones = buildZones(L);
    var keep = rope.items.slice();
    rope.init(L);
    rope.items = keep;
    W.items.forEach(function (it) { if (it.place === 'home') { var s = slotPos(it); it.x = s.x; it.y = s.y; } });
    W.adds.forEach(function (a) {
      if (a.id === 'c3') { a.hx = L.W - 60; a.hy = 240; }
      if (a.id === 'c4') { a.hx = L.W - 52; a.hy = 536; }
      if (a.place === 'home') { a.x = a.hx; a.y = a.hy; }
    });
    W.bundles.forEach(function (bb, i) { bb.b = L.bundles[i]; });
    if (W.mouse) W.mouse.y = Math.min(W.mouse.y, 990);
  };

  W.hang = function (it, u, instant) {
    it.place = 'rope';
    it.ropeU = u;
    it.ropeTU = u;
    it.hangAng = instant ? 0 : (Math.random() - 0.5) * 0.4;
    it.hangVel = 0;
    it.bend = 0;
    it.home = null;
    if (rope.items.indexOf(it) < 0) rope.items.push(it);
    var p = rope.pointAt(u);
    // tug the rope
    var j = Math.round(u * (rope.n - 1));
    if (!instant) { rope.p[j][1] += 14; A.click(W.pan(p.x)); }
  };
  function unhang(it) {
    var i = rope.items.indexOf(it);
    if (i >= 0) rope.items.splice(i, 1);
  }
  W.hangPos = function (it) {
    var p = rope.pointAt(it.ropeU);
    var sc = W.hangScale(it);
    var dy = -it.T.hy * sc;
    return { ax: p.x, ay: p.y, x: p.x - Math.sin(it.hangAng) * dy, y: p.y + Math.cos(it.hangAng) * dy, sc: sc, p: p };
  };
  W.hangScale = function (it) { return 0.9; };

  // take an item out of wherever it is (for dragging / carrying)
  W.pickItem = function (it, by) {
    it.prev = { place: it.place, home: it.home, ropeU: it.ropeU, x: it.x, y: it.y, rot: it.rot };
    if (it.place === 'rope') unhang(it);
    it.place = by === 'mouse' ? 'carried' : 'drag';
    it.home = it.place === 'carried' ? null : it.home;
  };
  W.restoreItem = function (it) {
    var p = it.prev;
    if (!p) return;
    if (p.place === 'rope') { W.hang(it, p.ropeU, true); }
    else if (p.place === 'home') { it.place = 'home'; it.home = p.home; it.x = p.x; it.y = p.y; it.rot = p.rot; }
    else { it.place = p.place; it.x = p.x; it.y = p.y; it.rot = p.rot; }
  };

  // fly animation
  W.flyItem = function (it, x1, y1, dur, arc, onDone, sc1) {
    it.place = 'fly';
    it.fly = { x0: it.x, y0: it.y, x1: x1, y1: y1, t: 0, dur: dur, arc: arc, done: onDone, sc0: it.dsc || 1, sc1: sc1 || 1, r0: it.rot || 0 };
  };
  W.flyToRope = function (it, u) {
    var hs = W.hangScale(it);
    var p = rope.pointAt(u);
    it.reserved = true;
    W.flyItem(it, p.x, p.y - it.T.hy * hs, 0.9, -60, function () { it.reserved = false; W.hang(it, u); }, hs);
  };
  W.toFloor = function (it, x, y, vy) {
    it.place = 'fall';
    it.x = x;
    it.y = y;
    it.vy = vy || 0;
    it.vx = it.vx || 0;
    it.landY = U.clamp(y > 885 ? y : 890 + Math.random() * 70, 885, 985);
    it.home = null;
  };

  // ---------------------------------------------- insert into the machine
  W.insert = function (it) {
    var L = W.L;
    if (M.contents.length >= 8) {
      // full: bounce back out
      W.toFloor(it, it.x, it.y, -200);
      it.vx = (it.x < L.mx ? -1 : 1) * 120;
      C.feel(W.mouse, 'angry', 1.6, L.mx, L.my);
      M.wobble = 1;
      A.thud(W.pan(L.mx));
      logEv('full');
      return false;
    }
    M.doorT = 1;
    M.doorHold = 0.6;
    A.door(true);
    it.reserved = false;
    W.flyItem(it, L.mx + (Math.random() - 0.5) * 60, L.my + (Math.random() - 0.5) * 40, 0.42, -40, function () {
      it.place = 'drum';
      it.dr = L.RG * (0.3 + Math.random() * 0.4);
      it.da = Math.atan2(it.y - L.my, it.x - L.mx);
      it.dph = Math.random() * 6;
      it.inWash = 0;
      M.contents.push(it);
      it.wetBefore = it.wet;
      A.splash(1 + it.T.weight * 0.3, W.pan(L.mx));
      // big dye splash in the water
      M.splats.push({ x: 0, y: -0.1, r: 0.28, s: 0.65, c: U.ryb2rgb(it.c1) });
      for (var b = 0; b < 8; b++) F.bubble(L.mx + (Math.random() - 0.5) * 200, L.my + L.RG * 0.5, 8 + Math.random() * 14, (Math.random() - 0.5) * 60, -60 - Math.random() * 60, { inner: true, max: 1.2 + Math.random() });
      startSpin(4);
      C.feel(W.mouse, it.T.plush ? 'surprise' : 'joy', 1.3, L.mx, L.my, Math.random() < 0.4);
      logEv('insert_' + it.type);
    }, 0.8);
    return true;
  };
  W.insertAdd = function (a) {
    var L = W.L;
    M.doorT = 1;
    M.doorHold = 0.5;
    A.door(true);
    a.place = 'fly';
    a.fly = { x0: a.x, y0: a.y, x1: L.mx, y1: L.my, t: 0, dur: 0.4, arc: -40 };
    a.onFly = function () {
      a.place = 'gone';
      a.goneT = W.t;
      M.add[a.kind] += 1;
      if (a.kind === 'soap') {
        M.foam = Math.min(1.4, M.foam + 0.45);
        for (var b = 0; b < 14; b++) F.bubble(L.mx + (Math.random() - 0.5) * 260, L.my - L.RG * 0.2 + Math.random() * 200, 10 + Math.random() * 22, (Math.random() - 0.5) * 80, -40 - Math.random() * 60, { max: 6 + Math.random() * 6 });
        a.size = Math.max(0.35, a.size - 0.25);
        A.bloop(0.8, 0);
      } else if (a.kind === 'lav') {
        for (var p = 0; p < 4; p++) M.splats.push({ x: (Math.random() - 0.5) * 0.8, y: (Math.random() - 0.5) * 0.8, r: 0.2, s: 0.5, c: [0.7, 0.55, 0.95] });
        F.burst('petal', L.mx, L.my - L.RG, 12, 120, { max: 3, size: 4, col: [0.72, 0.6, 0.92], g: 60, drag: 1.5, land: 900 + Math.random() * 80 });
      } else if (a.kind === 'crystal') {
        M.glow = 1;
        for (var s = 0; s < 6; s++) M.splats.push({ x: (Math.random() - 0.5) * 1.2, y: (Math.random() - 0.5) * 1.2, r: 0.1, s: 0.7, c: [1, 0.97, 0.85] });
        F.burst('spark', L.mx, L.my, 16, 220, { max: 1.2, size: 12 });
        A.crystal(0);
      }
      A.splash(0.7, 0);
      startSpin(3);
      logEv('add_' + a.kind);
    };
  };
  function startSpin(extra) {
    if (M.state !== 'spin') {
      A.spinUp();
      M.fam = {};
      M.released = [];
      if (W.cat && !W.cat.gone && !W.cat.sleep) catFeel(W.cat, 'surprise', 1.2);
    }
    M.state = 'spin';
    M.spinT = U.clamp(Math.max(M.spinT, 6) + extra, 6, 13);
  }
  W.startSpin = startSpin;

  W.tapDoor = function (x, y) {
    var L = W.L;
    W.stats.taps++;
    if (M.state === 'done' || (M.state === 'idle' && M.contents.length)) {
      openDoor();
      return 'open';
    }
    if (M.state === 'spin' || M.state === 'slow') {
      // knock: spin faster, more foam
      M.knock = 1;
      M.omega = Math.min(7.5, M.omega + 1.1);
      M.foam = Math.min(1.5, M.foam + 0.07);
      M.spinT = Math.min(13, M.spinT + 1.2);
      if (M.state === 'slow') M.state = 'spin';
      A.bloop(1.2, W.pan(x));
      A.thud(W.pan(x), true);
      for (var b = 0; b < 3; b++) F.bubble(x + (Math.random() - 0.5) * 40, y, 6 + Math.random() * 10, (Math.random() - 0.5) * 60, -50, { max: 3 + Math.random() * 3 });
      M.splats.push({ x: (x - L.mx) / L.RG, y: -(y - L.my) / L.RG, r: 0.14, s: 0.45, c: U.hsl(W.t * 0.1 % 1, 0.8, 0.75) });
      if (M.omega > 6) C.feel(W.mouse, 'dizzy', 1.6, L.mx, L.my);
      else if (Math.random() < 0.5) C.feel(W.mouse, 'surprise', 0.9, L.mx, L.my, true);
      logEv('knock');
      return 'knock';
    }
    // idle & empty: knock gently, water ripples
    M.knock = 1;
    M.omega += 1.4;
    M.splats.push({ x: (x - L.mx) / L.RG, y: -(y - L.my) / L.RG, r: 0.18, s: 0.5, c: U.hsl(W.t * 0.07 % 1, 0.75, 0.75) });
    A.bloop(1, W.pan(x));
    for (var k = 0; k < 4; k++) F.bubble(x + (Math.random() - 0.5) * 60, y, 6 + Math.random() * 12, (Math.random() - 0.5) * 40, -40, { max: 4 + Math.random() * 4 });
    logEv('knockIdle');
    return 'knockIdle';
  };
  function openDoor() {
    var L = W.L;
    M.state = 'open';
    M.doorT = 1;
    M.doorHold = 1.2 + M.contents.length * 0.3;
    A.door(true);
    A.splash(1.2, 0);
    // water spill
    for (var i = 0; i < 18; i++) F.drop(L.mx - L.RO * 0.6 + Math.random() * L.RO * 1.2, L.my + L.RG * 0.7, (Math.random() - 0.5) * 140, -100 - Math.random() * 200, U.ryb2rgb(M.dye.ryb), 1, 892 + Math.random() * 60);
    M.dye.amt *= 0.55;
    var list = M.contents.slice();
    M.contents.length = 0;
    list.forEach(function (it, k) {
      setTimeoutW(0.15 + k * 0.22, function () {
        var tx = L.mx + (k - (list.length - 1) / 2) * Math.min(105, 560 / Math.max(1, list.length)) + (Math.random() - 0.5) * 20;
        var ty = 925 + (k % 2) * 30 + Math.random() * 10;
        it.place = 'fly';
        it.fly = { x0: L.mx + (Math.random() - 0.5) * 80, y0: L.my + 40, x1: tx, y1: ty, t: 0, dur: 0.65, arc: -170, done: function () {
          it.place = 'floor';
          it.x = tx;
          it.y = ty;
          it.rot = (Math.random() - 0.5) * 0.8;
          it.landT = W.t;
          it.squash = 1;
          F.puddleAt(tx, ty + 8, U.ryb2rgb(it.c1), 2.5 * it.T.weight, 'floor');
          A.splash(0.6, W.pan(tx));
          F.burst('dot', tx, ty, 8, 90, { max: 0.5, size: 2.5, col: [0.85, 0.92, 1] });
          if (it.alive) { it.face.emo = 'dizzy'; it.face.t = 0; it.emoT = 2.5; }
        }, sc0: 0.85, sc1: 0.9, r0: it.rot };
        A.whoosh(W.pan(tx));
      });
    });
    C.feel(W.mouse, 'joy', 1.8, L.mx, L.my);
    logEv('open');
  }
  W.openDoor = openDoor;

  // timers in world time
  var timers = [];
  function setTimeoutW(dt, fn) { timers.push({ t: W.t + dt, fn: fn }); }
  W.later = setTimeoutW;

  // ---------------------------------------------- colour transfer
  function famOf(rgb) {
    var s = U.satOf(rgb), v = Math.max(rgb[0], rgb[1], rgb[2]);
    if (s < 0.3 || s * v < 0.42) return null;
    var h = U.hueOf(rgb);
    if (h < 0) return null;
    var fams = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink'];
    var idx = h < 0.04 ? 0 : h < 0.11 ? 1 : h < 0.19 ? 2 : h < 0.45 ? 3 : h < 0.53 ? 4 : h < 0.7 ? 5 : h < 0.85 ? 6 : h < 0.96 ? 7 : 0;
    return fams[idx];
  }
  W.famOf = famOf;
  // bright version of the water colour (for tinting)
  W.vividDye = function () {
    var wr = M.dye.ryb.slice(), mn = Math.min(wr[0], wr[1], wr[2]);
    for (var q = 0; q < 3; q++) wr[q] = Math.max(0, wr[q] - mn * 0.95);
    var mx = Math.max(wr[0], wr[1], wr[2]);
    if (mx > 0.04) for (var q2 = 0; q2 < 3; q2++) wr[q2] = (wr[q2] / mx) * Math.min(1, 0.5 + mx * 0.6);
    return U.ryb2rgb(wr);
  };
  function washTick(dt) {
    var spinF = U.clamp((M.omega - 0.6) / 2.4, 0, 1);
    var n = M.contents.length;
    for (var i = 0; i < n; i++) {
      var it = M.contents[i];
      it.wet = Math.min(1, it.wet + dt * 1.5);
      it.inWash += dt * spinF;
      if (it.dirty > 0) {
        var dd = Math.min(it.dirty, dt * 0.22 * spinF * (1 + M.add.soap * 0.5));
        it.dirty -= dd;
        if (dd > 0 && Math.random() < dt * 2) M.splats.push({ x: (it.x - W.L.mx) / W.L.RG, y: -(it.y - W.L.my) / W.L.RG, r: 0.08, s: 0.25, c: [0.75, 0.7, 0.65] });
      }
      it.fluff = U.approach(it.fluff, 0.05, 1.5, dt);
      // release dye
      if (it.dyeLeft > 0.01 && spinF > 0.2) {
        var rel = Math.min(it.dyeLeft, dt * 0.16 * spinF);
        it.dyeLeft -= rel;
        var tot = M.dye.amt + rel;
        for (var k = 0; k < 3; k++) M.dye.ryb[k] = (M.dye.ryb[k] * M.dye.amt + it.c1[k] * rel) / tot;
        M.dye.amt = tot;
        var fam = famOf(U.ryb2rgb(it.c1));
        if (fam) M.fam[fam] = (M.fam[fam] || 0) + rel;
        var fam2 = it.pat !== 'plain' ? famOf(U.ryb2rgb(it.c2)) : null;
        if (fam2) M.fam[fam2] = (M.fam[fam2] || 0) + rel * 0.4;
      }
    }
    // absorb: pale items take on the water colour
    var famCount = 0;
    for (var f in M.fam) if (M.fam[f] > 0.12) famCount++;
    M.famCount = famCount;
    var waterStrength = Math.min(1, M.dye.amt * 1.3);
    // the colour that soaks in is a clear, bright version of the water colour (never muddy)
    var wr = M.dye.ryb.slice();
    var wmn = Math.min(wr[0], wr[1], wr[2]);
    for (var q = 0; q < 3; q++) wr[q] = Math.max(0, wr[q] - wmn * 0.95);
    var wmx = Math.max(wr[0], wr[1], wr[2]);
    if (wmx > 0.04) for (var q2 = 0; q2 < 3; q2++) wr[q2] = (wr[q2] / wmx) * Math.min(1, 0.5 + wmx * 0.6);
    for (var j = 0; j < n; j++) {
      var it2 = M.contents[j];
      if (spinF < 0.2 || wmx <= 0.04) continue;
      if (famCount >= 4) continue; // rainbow wash: no muddy mixing, handled at the end
      var ab = I.absorb(it2.c1) * waterStrength;
      var rate = dt * 0.18 * ab * spinF;
      for (var c = 0; c < 3; c++) {
        var before = it2.c1[c];
        it2.c1[c] = U.lerp(it2.c1[c], wr[c], rate);
        it2.dyeLeft = Math.min(0.9, it2.dyeLeft + Math.abs(it2.c1[c] - before) * 0.3);
        it2.c2[c] = U.lerp(it2.c2[c], wr[c], rate * 0.6);
      }
      // keep blends clear: slowly remove the grey/brown part
      var cm = Math.min(it2.c1[0], it2.c1[1], it2.c1[2]);
      var cut = cm * Math.min(1, rate * 6) * 0.6;
      for (var c2 = 0; c2 < 3; c2++) it2.c1[c2] -= cut;
    }
    // dye splats into the water (visual bleeding)
    if (spinF > 0.15) {
      for (var s = 0; s < n && M.splats.length < 8; s++) {
        var it3 = M.contents[(s + W.frame) % n];
        if (Math.random() > 0.45) continue;
        var str = 0.06 + Math.min(0.25, it3.dyeLeft * 0.25);
        M.splats.push({ x: (it3.x - W.L.mx) / W.L.RG, y: -(it3.y - W.L.my) / W.L.RG, r: 0.09 + it3.T.weight * 0.04, s: str * spinF, c: U.ryb2rgb(Math.random() < 0.7 ? it3.c1 : it3.c2) });
      }
    }
  }

  function finishWash() {
    var L = W.L;
    M.state = 'done';
    M.doneT = 0;
    W.stats.washes++;
    var rainbow = M.famCount >= 4 && M.contents.length >= 2;
    var add = M.add, mode = M.mode;
    var gain = 0.045 + M.contents.length * 0.006 + (rainbow ? 0.05 : 0) + add.crystal * 0.03;
    W.magic = Math.min(1, W.magic + gain);
    var combo = M.contents.map(function (i) { return i.type; }).sort().join('+') + '|' + (add.soap ? 'S' : '') + (add.lav ? 'L' : '') + (add.crystal ? 'C' : '') + '|m' + mode + (rainbow ? '|R' : '');
    W.stats.combos[combo] = (W.stats.combos[combo] || 0) + 1;
    M.contents.forEach(function (it) {
      it.washes++;
      it.wet = 1;
      it.dirty = 0;
      if (rainbow) it.rainbow = Math.min(1, it.rainbow + 0.35 + I.absorb(it.c1) * 0.5);
      if (add.lav) it.scent = 1;
      if (add.crystal || mode === 3) it.sparkle = Math.min(1, it.sparkle + (add.crystal ? 1 : 0.5));
      it.fluffMax = Math.min(1, 0.55 + (add.soap ? 0.2 : 0) + (mode === 0 ? 0.25 : 0) + it.washes * 0.03);
      var becomeAlive = it.T.plush || add.crystal || W.magic > 0.32 || it.washes >= 2 || rainbow;
      if (becomeAlive && !it.alive) { it.alive = true; it.justAlive = true; }
      if (it.alive) { it.face.emo = 'dizzy'; it.emoT = 3; }
    });
    if (rainbow) {
      W.stats.rainbowWashes++;
      W.flash = 1;
      W.lights.forEach(function (l) { if (Math.random() < 0.5) l.lit = true; });
      for (var i = 0; i < 6; i++) M.splats.push({ x: Math.cos(i) * 0.5, y: Math.sin(i) * 0.5, r: 0.25, s: 0.5, c: U.hsl(i / 6, 0.9, 0.65) });
      A.chime([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.1, 0.06);
      C.feel(W.mouse, 'surprise', 1.2, L.mx, L.my);
      W.later(1.3, function () { C.feel(W.mouse, 'love', 2.2, L.mx, L.my); });
      logEv('rainbowWash');
    } else {
      A.done();
      C.feel(W.mouse, 'joy', 2, L.mx, L.my);
    }
    // light more fairy lights as magic grows
    var want = Math.round(3 + W.magic * 19);
    var lit = W.lights.filter(function (l) { return l.lit; }).length;
    for (var k = 0; k < W.lights.length && lit < want; k++) { var l = W.lights[(k * 7) % W.lights.length]; if (!l.lit) { l.lit = true; l.pop = 1; lit++; } }
    W.ivy = Math.min(1, W.ivy + 0.06);
    M.add = { soap: 0, lav: 0, crystal: 0 };
    M.glow = 1;
    logEv('washDone');
  }

  // ======================================================== update
  W.update = function (dt) {
    W.t += dt;
    W.frame++;
    var L = W.L;
    for (var ti = timers.length - 1; ti >= 0; ti--) if (W.t >= timers[ti].t) { var fn = timers[ti].fn; timers.splice(ti, 1); fn(); }
    director(dt);
    updateMachine(dt);
    rope.step(dt);
    updateItems(dt);
    updateAdds(dt);
    updateBundles(dt);
    C.updateMouse(W.mouse, dt, W);
    updateVisitors(dt);
    W.dryMul = (0.55 + W.dayAmt * 0.6 + W.dir.rainbow * 0.3) * (1 - W.dir.rain * 0.45) * (1 + Math.abs(W.wind) * 0.8);
    W.foamMelt = 1 + W.dayAmt * 0.3;
    F.time = W.t;
    F.update(dt, W);
    // lights twinkle state
    for (var i = 0; i < W.lights.length; i++) { var l = W.lights[i]; if (l.pop) l.pop = Math.max(0, l.pop - dt * 1.5); }
    if (W.flash) W.flash = Math.max(0, W.flash - dt * 0.6);
  };

  function updateMachine(dt) {
    var L = W.L;
    var mode = MODES[M.mode];
    if (M.state === 'spin') {
      M.spinT -= dt;
      M.omega = U.approach(M.omega, mode.omega + M.knock * 1.5, 1.2, dt);
      M.foam = Math.min(1.45, M.foam + dt * (mode.foam * 0.5 + M.add.soap * 0.08 + M.contents.length * 0.01) * (M.omega / 3));
      washTick(dt);
      if (M.spinT <= 0) { M.state = 'slow'; M.slowT = 2.2; }
    } else if (M.state === 'slow') {
      M.slowT -= dt;
      M.omega = U.approach(M.omega, 0.35, 1.4, dt);
      washTick(dt * 0.5);
      if (M.slowT <= 0) {
        if (M.contents.length) finishWash();
        else { M.state = 'idle'; M.add = { soap: 0, lav: 0, crystal: 0 }; W.magic = Math.min(1, W.magic + 0.01); }
      }
    } else {
      M.omega = U.approach(M.omega, 0.32 + Math.sin(W.t * 0.13) * 0.08, 0.8, dt);
      M.foam = Math.max(0.22, M.foam - dt * 0.006);
      if (M.state === 'done') M.doneT += dt;
    }
    M.knock = Math.max(0, M.knock - dt * 0.5);
    M.angle += M.omega * dt;
    M.glow = Math.max(0, M.glow - dt * 0.4);
    // door
    if (M.doorHold > 0) { M.doorHold -= dt; if (M.doorHold <= 0 && !(M.state === 'open' && M.contents.length)) { M.doorT = 0; A.door(false); if (M.state === 'open') M.state = 'idle'; } }
    var target = M.doorT;
    M.door = U.approach(M.door, target, target > M.door ? 9 : 6, dt);
    // shake
    var sh = U.clamp((M.omega - 1.5) / 5, 0, 1) * (M.state === 'spin' ? 1 : 0.4);
    M.wobble = Math.max(0, M.wobble - dt * 2);
    W.shake.x = Math.sin(W.t * 31) * 1.6 * sh + Math.sin(W.t * 20) * 3 * M.wobble;
    W.shake.y = Math.sin(W.t * 23) * 1.1 * sh;
    // overflow foam
    if (M.foam > 0.82 && (M.state === 'spin' || M.state === 'slow')) {
      var rate = (M.foam - 0.82) * 20 * (M.omega / 3);
      if (Math.random() < rate * dt) {
        var side = Math.random() < 0.5 ? -1 : 1;
        var a = Math.PI / 2 + side * (0.35 + Math.random() * 0.55);
        var fx = L.mx + Math.cos(a) * (L.RO - 10), fy = L.my + Math.sin(a) * (L.RO - 14);
        var fb = F.foamBlob(fx, fy, 16 + Math.random() * Math.random() * 40, 'flow', side * (10 + Math.random() * 30), 10);
        if (fb) fb.floorY = 875 + Math.random() * 85;
        M.foam -= 0.004;
        W.overflow = (W.overflow || 0) + 1;
        if (Math.random() < 0.15) A.squish(W.pan(fx));
      }
    }
    // bubbles escaping from the door seal while spinning
    if (M.state === 'spin' && Math.random() < dt * (1 + M.foam * 2.5)) {
      var ba = -Math.PI * Math.random();
      F.bubble(L.mx + Math.cos(ba) * L.RO, L.my + Math.sin(ba) * L.RO * 0.9, 5 + Math.random() * 12 + (M.mode === 2 ? 10 : 0), Math.cos(ba) * 30, -30 - Math.random() * 30, { max: 5 + Math.random() * 6 });
    }
    // stir decay
    for (var s = M.stirs.length - 1; s >= 0; s--) { M.stirs[s].life -= dt; if (M.stirs[s].life <= 0) M.stirs.splice(s, 1); }
    // items in drum: orbit & settle
    var spinF = U.clamp((M.omega - 0.7) / 2.2, 0, 1);
    var n = M.contents.length;
    for (var i = 0; i < n; i++) {
      var it = M.contents[i];
      var rr = L.RG * (0.28 + 0.36 * (0.5 + 0.5 * Math.sin(W.t * 0.8 + it.dph)));
      it.dr = U.approach(it.dr || rr, rr, 1.5, dt);
      it.da += M.omega * (0.7 + 0.55 * (1 - it.dr / L.RG)) * dt;
      var ox = L.mx + Math.cos(it.da) * it.dr, oy = L.my + Math.sin(it.da) * it.dr;
      var sa = Math.PI / 2 + (i - (n - 1) / 2) * Math.min(0.62, 2.6 / Math.max(1, n)) + Math.sin(it.dph * 3) * 0.12;
      var srr = L.RG * (0.5 + 0.1 * Math.sin(it.dph * 5));
      var sx = L.mx + Math.cos(sa) * srr * 1.05, sy = L.my + Math.sin(sa) * srr * 0.8 + Math.sin(W.t * 1.4 + it.dph) * 6;
      var tx = U.lerp(sx, ox, spinF), ty = U.lerp(sy, oy, spinF);
      it.x = U.approach(it.x, tx, 4, dt);
      it.y = U.approach(it.y, ty, 4, dt);
      it.rot = (it.rot || 0) + (M.omega * 0.8 * spinF + Math.sin(W.t + it.dph) * 0.1 * (1 - spinF)) * dt;
      if (spinF < 0.3) it.rot = U.approach(it.rot, Math.round(it.rot / (Math.PI * 2)) * Math.PI * 2 + Math.sin(it.dph * 7) * 0.5 + Math.sin(W.t + it.dph) * 0.12, 1, dt);
    }
    // gentle ambient colour in idle water (so it never stops changing)
    if (M.splats.length < 2 && Math.random() < dt * 0.8) {
      var aa = Math.random() * 6.28, rr2 = 0.3 + Math.random() * 0.55;
      M.splats.push({ x: Math.cos(aa) * rr2, y: Math.sin(aa) * rr2, r: 0.12, s: 0.12 + W.magic * 0.15, c: U.hsl(Math.random(), 0.75, 0.72) });
    }
  }

  // ---------------------------------------------- items
  function updateItems(dt) {
    var L = W.L;
    for (var i = 0; i < W.items.length; i++) {
      var it = W.items[i];
      // face
      it.face.t += dt;
      it.face.blinkT -= dt;
      if (it.face.blinkT < 0) { it.face.blink = 1; it.face.blinkT = 2 + Math.random() * 4; }
      if (it.face.blink > 0) it.face.blink = Math.max(0, it.face.blink - dt * 7);
      if (it.emoT > 0) { it.emoT -= dt; if (it.emoT <= 0) it.face.emo = 'calm'; }
      if (it.alive && it.face.emo === 'calm' && W.night > 0.7 && it.place === 'home') it.face.emo = 'sleepy';
      if (it.face.emo === 'sleepy' && W.night < 0.4 && !(it.emoT > 0)) it.face.emo = 'calm';
      if (it.hopV || it.hop) {
        it.hopV -= 900 * dt;
        it.hop += it.hopV * dt;
        if (it.hop <= 0) { it.hop = 0; it.hopV = 0; }
      }
      if (it.squash) it.squash = Math.max(0, it.squash - dt * 3);
      switch (it.place) {
        case 'rope': updateHung(it, dt); break;
        case 'floor': updateFloorItem(it, dt); break;
        case 'fly':
          var f = it.fly;
          f.t += dt;
          var k = U.clamp(f.t / f.dur, 0, 1), e = U.easeInOut(k);
          it.x = U.lerp(f.x0, f.x1, e);
          it.y = U.lerp(f.y0, f.y1, e) + Math.sin(k * Math.PI) * f.arc;
          it.dsc = U.lerp(f.sc0, f.sc1, e);
          it.rot = U.lerp(f.r0, 0, e) + Math.sin(k * Math.PI) * 0.6;
          if (k >= 1) { it.place = 'flydone'; var cb = f.done; it.fly = null; if (cb) cb(); if (it.place === 'flydone') it.place = 'floor'; }
          break;
        case 'fall':
          it.vy += 1100 * dt;
          it.y += it.vy * dt;
          it.x += (it.vx || 0) * dt;
          it.rot += (it.vr || 0) * dt;
          if (it.y >= it.landY) {
            it.y = it.landY;
            it.place = 'floor';
            it.vx = 0;
            it.squash = 1;
            it.landT = W.t;
            if (it.wet > 0.25) {
              F.puddleAt(it.x, it.y + 8, U.ryb2rgb(it.c1), 1.6 * it.wet * it.T.weight, 'floor');
              A.splash(0.5, W.pan(it.x));
              F.burst('dot', it.x, it.y, 8, 80, { max: 0.5, size: 2, col: [0.85, 0.92, 1] });
            } else {
              A.thud(W.pan(it.x), true);
              F.burst('dot', it.x, it.y + 6, 5, 50, { max: 0.5, size: 1.6, col: [1, 0.95, 0.85] });
            }
            if (it.dropAngry && it.wet > 0.25) { C.feel(W.mouse, 'angry', 1.8, it.x, it.y); logEv('wetDrop'); }
            else if (it.dropAngry && U.dist(it.x, it.y, W.mouse.x, W.mouse.y) < 160) C.feel(W.mouse, 'surprise', 0.9, it.x, it.y, true);
            it.dropAngry = false;
            if (it.alive) { it.face.emo = it.wet > 0.25 ? 'sad' : 'surprised'; it.emoT = 1.5; }
          }
          break;
        case 'home':
          if (it.wet > 0) {
            it.wet = Math.max(0, it.wet - dt * it.T.dry * 0.4 * W.dryMul);
            if (it.wet > 0.4 && Math.random() < dt * it.wet * 0.8) F.drop(it.x, it.y + 10, 0, 0, U.ryb2rgb(it.c1), 0.6, it.y > 850 ? it.y + 8 : undefined);
          }
          if (it.wet < 0.2) it.fluff = U.approach(it.fluff, it.fluffMax || 0.35, 0.3, dt);
          break;
        case 'drag':
          if (it.wet > 0.3 && Math.random() < dt * it.wet * 4) F.drop(it.x + (Math.random() - 0.5) * 20, it.y + it.T.h * 0.35, it.vx * 0.3, 0, U.ryb2rgb(it.c1), 0.8, 890 + Math.random() * 80);
          break;
      }
    }
  }
  function updateHung(it, dt) {
    var wet = it.wet;
    // pendulum
    var windF = W.wind * (1.3 - it.T.weight * 0.35) * (1 - wet * 0.65);
    var damp = 1.6 + wet * 2.6;
    var drive = Math.sin(W.t * 1.7 + it.id) * 0.25 + Math.sin(W.t * 0.6 + it.id * 2) * 0.2;
    if (it.alive && wet < 0.2) drive += Math.sin(W.t * 3.2 + it.id) * 0.9; // happy sway
    it.hangVel += (-10 * Math.sin(it.hangAng) - damp * it.hangVel + windF * 6 + drive * (1 - wet * 0.7)) * dt;
    it.hangAng += it.hangVel * dt;
    it.hangAng = U.clamp(it.hangAng, -1.1, 1.1);
    it.bend = U.approach(it.bend || 0, it.hangVel * 0.35 + W.wind * 0.35 * (1 - wet), 6, dt);
    it.ropeU = U.approach(it.ropeU, it.ropeTU, 4, dt);
    // drying
    if (wet > 0) {
      it.wet = Math.max(0, wet - dt * it.T.dry * W.dryMul);
      var hp = W.hangPos(it);
      if (Math.random() < dt * Math.pow(wet, 1.4) * (2 + it.T.weight * 2.5)) {
        F.drop(hp.x + (Math.random() - 0.5) * it.T.w * 0.5 * hp.sc, hp.y + it.T.h * 0.42 * hp.sc, (Math.random() - 0.5) * 10, 20, U.ryb2rgb(it.c1), 0.7 + wet * 0.5);
      }
      if (it.wet === 0) {
        // dried! puff up
        it.squash = 1;
        it.driedAt = W.t;
        W.stats.dried++;
        W.magic = Math.min(1, W.magic + 0.012);
        F.burst('spark', hp.x, hp.y, 7, 90, { max: 0.9, size: 9 });
        A.soft(U.pick([1046.5, 1174.66, 1318.5, 1567.98]), W.pan(hp.x));
        if (it.alive) {
          it.face.emo = 'happy';
          it.emoT = 3;
          if (it.justAlive) { it.justAlive = false; F.burst('heart', hp.x, hp.y - 30, 3, 50, { max: 1.4, size: 7, col: [1, 0.55, 0.65], g: -30 }); A.voice('plush', 'joy', W.pan(hp.x)); }
        }
        if (it.owner) ownerNotice(it);
        if (U.dist(W.mouse.x, W.mouse.y, hp.x, hp.y) < 700 && Math.random() < 0.5) C.feel(W.mouse, 'joy', 1.2, hp.x, hp.y, true);
        logEv('dried');
      }
    } else {
      it.fluff = U.approach(it.fluff, it.fluffMax || 0.55, 0.5, dt);
      if (it.scent > 0.3 && Math.random() < dt * 0.6) {
        var hp2 = W.hangPos(it);
        F.part('petal', hp2.x + (Math.random() - 0.5) * 40, hp2.y + 20, { vx: (Math.random() - 0.5) * 20, vy: 10, g: 25, drag: 1.2, max: 20, size: 3, col: [0.74, 0.62, 0.94], vr: 2, land: 890 + Math.random() * 90 });
      }
      if (it.sparkle > 0.3 && Math.random() < dt * 1.2) {
        var hp3 = W.hangPos(it);
        F.part('spark', hp3.x + (Math.random() - 0.5) * it.T.w * 0.8, hp3.y + (Math.random() - 0.5) * it.T.h * 0.8, { max: 0.8, size: 7 });
      }
    }
  }
  function updateFloorItem(it, dt) {
    if (it.wet > 0) {
      it.wet = Math.max(0, it.wet - dt * it.T.dry * 0.35 * W.dryMul);
      if (it.wet > 0.3 && Math.random() < dt * it.wet * 0.9) F.puddleAt(it.x + (Math.random() - 0.5) * 30, it.y + 8, U.ryb2rgb(it.c1), 0.5 * it.wet, 'floor');
      if (it.wet === 0) { it.squash = 1; it.fluff = Math.max(it.fluff, 0.3); }
    } else it.fluff = U.approach(it.fluff, (it.fluffMax || 0.4) * 0.7, 0.3, dt);
    // alive things on the floor hop around a bit
    if (it.alive && it.wet < 0.3 && !it.reserved) {
      it.wander = (it.wander || 2 + Math.random() * 4) - dt;
      if (it.wander <= 0 && it.hop === 0) {
        it.wander = 3 + Math.random() * 5;
        it.hopV = 260;
        it.hop = 0.1;
        it.hopDX = (Math.random() - 0.5) * 120;
        if (it.type === 'sock') A.rubber(W.pan(it.x));
      }
      if (it.hop > 0 && it.hopDX) {
        it.x = U.clamp(it.x + it.hopDX * dt * 1.6, 60, W.L.W - 60);
        it.y = U.clamp(it.y + Math.sin(W.t + it.id) * dt * 10, 890, 980);
      }
    }
  }
  // the mouse takes long-dry laundry down from a crowded line and puts it away (folded)
  W.foldCandidate = function () {
    if (rope.items.length < 4) return null;
    var best = null;
    for (var i = 0; i < rope.items.length; i++) {
      var it = rope.items[i];
      if (it.wet > 0 || it.owner || it.reserved) continue;
      if (W.t - (it.driedAt || -100) < 22) continue;
      if (!best || (it.driedAt || 0) < (best.driedAt || 0)) best = it;
    }
    return best;
  };
  W.putAway = function (it) {
    var order = it.T.plush ? ['rug', 'counter', 'lb'] : it.type === 'sock' || it.type === 'mitten' || it.type === 'ribbon' ? ['b1', 'b2', 'lb'] : it.type === 'hat' ? ['lb', 'rug'] : ['stack', 'roll', 'lb'];
    for (var k = 0; k < order.length; k++) {
      var z = W.zoneById(order[k]);
      var idx = freeSlot(z, z.slots[0].x, z.slots[0].y);
      if (idx < 0) continue;
      var hp = W.hangPos(it);
      unhang(it);
      it.x = hp.x; it.y = hp.y;
      var s = z.slots[idx], form = formFor(it, z), d = I.dims(it, form);
      var sc = z.sc * (z.form === 'folded' && form === 'open' ? 0.6 : 1);
      var cy = z.id === 'rug' || z.id === 'counter' ? s.y - d.h * sc * 0.45 : s.y;
      it.pending = { zone: z.id, slot: idx };
      W.flyItem(it, s.x, cy, 1.3, -120, function () {
        it.pending = null;
        setHome(it, z, idx);
        F.burst('spark', s.x, s.y, 7, 70, { max: 0.8, size: 8 });
        A.soft(987.77, W.pan(s.x));
        it.hopV = 200; it.hop = 0.1;
      }, sc);
      logEv('putAway');
      return { x: hp.x, y: hp.y };
    }
    return null;
  };
  W.helpCandidate = function () {
    for (var i = 0; i < W.items.length; i++) {
      var it = W.items[i];
      if (it.place === 'floor' && it.wet > 0.4 && !it.reserved && W.t - (it.landT || 0) > 16 && W.t - W.lastInput > 6) {
        if (rope.freeU(it.x, it) !== null) return it;
      }
    }
    return null;
  };

  // ---------------------------------------------- additives
  function updateAdds(dt) {
    for (var i = 0; i < W.adds.length; i++) {
      var a = W.adds[i];
      if (a.place === 'fly') {
        var f = a.fly;
        f.t += dt;
        var k = U.clamp(f.t / f.dur, 0, 1), e = U.easeInOut(k);
        a.x = U.lerp(f.x0, f.x1, e);
        a.y = U.lerp(f.y0, f.y1, e) + Math.sin(k * Math.PI) * f.arc;
        if (k >= 1) { a.fly = null; if (a.onFly) { var cb = a.onFly; a.onFly = null; cb(); } }
      } else if (a.place === 'fall') {
        a.vy += 1000 * dt;
        a.y += a.vy * dt;
        if (a.y >= a.landY) { a.y = a.landY; a.place = 'floor'; A.thud(W.pan(a.x), true); }
      } else if (a.place === 'gone') {
        // regrow
        if (a.kind === 'soap' && W.t - a.goneT > 14) { a.place = 'home'; a.x = a.hx; a.y = a.hy; a.size = Math.max(a.size, 0.6); a.regrow = 1; F.burst('spark', a.x, a.y - 10, 8, 60, { max: 0.8, size: 8 }); logEv('soapBack'); }
        if (a.kind === 'crystal' && a.hx !== undefined && W.t - a.goneT > 30) { a.place = 'home'; a.x = a.hx; a.y = a.hy; a.size = 0.2; a.grow = 1; logEv('crystalGrow'); }
      }
      if (a.grow) { a.size = Math.min(a.max || 1, a.size + dt * 0.15); if (a.size >= (a.max || 1)) a.grow = 0; if (Math.random() < dt * 4) F.part('spark', a.x + (Math.random() - 0.5) * 20, a.y - 20 * a.size, { max: 0.7, size: 6 }); }
      if (a.regrow) a.regrow = Math.max(0, a.regrow - dt);
      if (a.glow !== undefined) a.glow = Math.max(0, a.glow - dt * 0.15);
      if (a.wob) a.wob = Math.max(0, a.wob - dt * 2);
    }
  }
  W.spawnSprig = function (x, y) {
    var live = W.adds.filter(function (a) { return a.kind === 'lav' && a.place !== 'gone'; }).length;
    if (live >= 4) return null;
    var s = { kind: 'lav', x: x, y: y, place: 'fall', vy: -60, landY: 900 + Math.random() * 70, size: 1, id: 'lav' + W.t.toFixed(2) };
    if (x < W.L.counter.x1 && y < W.L.counter.top) s.landY = W.L.counter.top - 6;
    W.adds.push(s);
    return s;
  };

  // ---------------------------------------------- bundles (hanging dried flowers)
  function updateBundles(dt) {
    for (var i = 0; i < W.bundles.length; i++) {
      var b = W.bundles[i];
      var target = Math.sin(W.t * 0.7 + b.ph) * 0.02 + W.wind * 0.09;
      b.vel += ((target - b.ang) * 14 - b.vel * 2.2) * dt;
      b.ang += b.vel * dt;
    }
  }
  W.tapBundle = function (b) {
    b.vel += (Math.random() < 0.5 ? -1 : 1) * 1.8;
    A.swish(W.pan(b.b.x));
    var col = b.b.kind === 'lav' ? [0.7, 0.58, 0.92] : b.b.kind === 'wheat' ? [0.9, 0.78, 0.5] : [0.95, 0.85, 0.8];
    for (var p = 0; p < 6; p++) F.part('petal', b.b.x + (Math.random() - 0.5) * 30, b.b.y + b.b.len * (0.5 + Math.random() * 0.4), { vx: (Math.random() - 0.5) * 40, vy: 20, g: 40, drag: 1.4, max: 20, size: 3 + Math.random() * 2, col: col, vr: 3, land: 885 + Math.random() * 100 });
    if (b.b.kind === 'lav' && Math.random() < 0.7) {
      var s = W.spawnSprig(b.b.x, b.b.y + b.b.len * 0.8);
      if (s) logEv('sprig');
    }
    logEv('bundle');
  };

  // ---------------------------------------------- mess & sweeping
  W.messAmount = function () {
    var pud = 0;
    for (var i = 0; i < F.puddles.length; i++) if (F.puddles[i].surf === 'floor') pud += F.puddles[i].r / 40;
    var foam = 0;
    for (var j = 0; j < F.foam.length; j++) if (F.foam[j].state === 'pile') foam += F.foam[j].r / 30;
    return pud * 0.15 + foam * 0.05 - 0.5;
  };
  W.messSpot = function () {
    var best = null, bv = 0;
    for (var i = 0; i < F.puddles.length; i++) { var p = F.puddles[i]; if (p.surf === 'floor' && p.r > bv) { bv = p.r; best = p; } }
    for (var j = 0; j < F.foam.length; j++) { var f = F.foam[j]; if (f.state === 'pile' && f.r * 1.2 > bv) { bv = f.r * 1.2; best = f; } }
    return best || { x: W.L.mx, y: 930 };
  };
  W.sweepAt = function (x, y, dt) {
    for (var i = 0; i < F.puddles.length; i++) {
      var p = F.puddles[i];
      if (Math.abs(p.x - x) < p.r + 30 && Math.abs(p.y - y) < 50) { p.wet -= dt * 0.5; p.x += (x > p.x ? -1 : 1) * dt * 10; }
    }
    for (var j = 0; j < F.foam.length; j++) {
      var f = F.foam[j];
      if (f.state === 'pile' && Math.abs(f.x - x) < f.r + 30 && Math.abs(f.y - y) < 60) { f.tr -= dt * 8; f.vx += (f.x > x ? 1 : -1) * 30 * dt; }
    }
  };
  W.interesting = function () {
    if (M.state === 'spin') return { x: W.L.mx, y: W.L.my };
    var v = W.visitors.filter(function (q) { return !q.gone; });
    if (v.length) return v[0];
    if (rope.items.length) { var it = rope.items[(Math.random() * rope.items.length) | 0]; var hp = W.hangPos(it); return { x: hp.x, y: hp.y }; }
    return null;
  };

  // ======================================================== visitors
  function ownerNotice(it) {
    var v = it.ownerRef;
    if (v && !v.gone && v.state !== 'flyout' && v.state !== 'walkout' && v.state !== 'hopout') { v.wantItem = it; }
  }
  function catFeel(c, emo, d) { c.emo = emo; c.emoT = d; A.voice('cat', emo, W.pan(c.x)); if (emo === 'surprise') c.puff = 1; if (emo === 'joy') F.burst('heart', c.x, c.y - 70, 2, 40, { max: 1.2, size: 6, col: [1, 0.55, 0.65], g: -30 }); }
  W.catFeel = catFeel;

  function spawnBird() {
    var L = W.L;
    if (W.bird) return;
    var it = mk('ribbon', U.pick(['#ff9db8', '#9ed6ff', '#ffd27a']), '#ffffff', 'dots', { dirty: 0.6 });
    it.place = 'visitor';
    var b = C.makeBird(L, it);
    it.owner = 'bird';
    it.ownerRef = b;
    b.u = b.perchU;
    W.visitors.push(b);
    W.bird = b;
    A.voice('bird', 'joy', -0.7);
    logEv('bird');
  }
  function spawnCat() {
    var L = W.L;
    if (W.cat) return;
    var it = mk('mitten', U.pick(['#ff8a80', '#8fd4ff', '#c3a6ff']), '#fff2d6', 'plain', { dirty: 0.6 });
    it.place = 'visitor';
    var c = C.makeCat(L, it);
    it.owner = 'cat';
    it.ownerRef = c;
    W.visitors.push(c);
    W.cat = c;
    catFeel(c, 'calm', 1);
    logEv('cat');
  }
  function spawnFrog() {
    var L = W.L;
    if (W.frog) return;
    var it = mk('hat', '#ffe066', '#7cc6ff', 'plain', { dirty: 0.5 });
    it.place = 'visitor';
    var f = C.makeFrog(L, it);
    it.owner = 'frog';
    it.ownerRef = f;
    W.visitors.push(f);
    W.frog = f;
    A.voice('frog', 'call', -0.7);
    logEv('frog');
  }

  function releaseVisitorItem(v) {
    var it = v.item;
    if (!it || it.place !== 'visitor') return;
    it.x = v.x + (v.facing || 1) * 30;
    it.y = v.y - 30;
    W.toFloor(it, it.x, it.y, -80);
    it.landY = U.clamp(v.kind === 'bird' ? 905 + Math.random() * 50 : v.y + 10, 890, 980);
    it.vx = (Math.random() - 0.5) * 60;
  }
  function visitorTake(v, it) {
    // the owner takes back its clean item -> gift
    if (it.place === 'rope') unhang(it);
    it.place = 'visitor';
    v.item = it;
    v.emo = 'joy';
    v.emoT = 3;
    W.stats.visitorsHappy++;
    W.magic = Math.min(1, W.magic + 0.04);
    A.voice(v.kind === 'bird' ? 'bird' : v.kind === 'cat' ? 'cat' : 'frog', 'joy', W.pan(v.x));
    F.burst('heart', v.x, v.y - 50, 4, 70, { max: 1.5, size: 7, col: [1, 0.55, 0.65], g: -40 });
    C.feel(W.mouse, 'love', 2, v.x, v.y);
    // gifts
    if (v.kind === 'bird') { W.gifts.flowers = Math.min(6, W.gifts.flowers + 1); W.gifts.feathers++; }
    if (v.kind === 'cat') W.gifts.yarn.push({ x: W.L.W - 330 + W.gifts.yarn.length * 34 + Math.random() * 10, y: 930 + Math.random() * 30, col: U.hsl(Math.random(), 0.6, 0.72) });
    if (v.kind === 'frog') {
      var c = { kind: 'crystal', x: v.x, y: Math.max(900, v.y), hx: undefined, place: 'floor', size: 0.2, max: 0.9, grow: 1, hue: Math.random(), glow: 1, id: 'gift' + W.t };
      W.adds.push(c);
    }
    logEv('gift_' + v.kind);
    W.later(1.8, function () { v.state = v.kind === 'bird' ? 'flyout' : v.kind === 'cat' ? 'walkout' : 'hopout'; });
  }

  // something dropped on a visitor
  W.giveToVisitor = function (v, it) {
    var L = W.L;
    var dry = it.wet < 0.15;
    if (it.ownerRef === v && dry) { visitorTake(v, it); return 'take'; }
    var react;
    if (v.kind === 'cat') {
      if (it.wet > 0.3) react = 'angry';
      else if (it.T.plush || it.fluff > 0.5) react = 'joy';
      else if (it.dirty > 0.3) react = 'sad';
      else react = 'surprise';
      catFeel(v, react, 2);
      if (react === 'angry') { v.tx = U.clamp(v.x + (v.x > L.mx ? 120 : -120), 80, L.W - 60); v.state = 'walk'; }
      if (react === 'joy') { v.state = 'nap'; v.sleep = false; v.cuddle = it; }
    } else if (v.kind === 'bird') {
      react = it.wet > 0.3 ? 'surprise' : it.rainbow > 0.3 || it.sparkle > 0.3 ? 'joy' : it.dirty > 0.3 ? 'sad' : 'joy';
      v.emo = react;
      v.emoT = 2;
      A.voice('bird', react, W.pan(v.x));
      if (react === 'surprise') { v.perchU = U.clamp(v.perchU + (Math.random() < 0.5 ? -0.2 : 0.2), 0.1, 0.9); v.state = 'hop'; }
      if (react === 'joy') v.sing = 2;
    } else {
      react = it.wet > 0.3 ? 'joy' : it.dirty > 0.3 ? 'sad' : 'calm';
      v.emo = react === 'calm' ? 'surprise' : react;
      v.emoT = 2;
      A.voice('frog', react, W.pan(v.x));
      if (react === 'joy') { v.hopT = 0; F.burst('dot', v.x, v.y, 10, 100, { max: 0.6, size: 2.4, col: [0.8, 0.9, 1] }); }
    }
    logEv('give_' + v.kind + '_' + react);
    return react;
  };

  W.tapVisitor = function (v) {
    var L = W.L;
    W.stats.taps++;
    v.taps = (v.taps || 0) + 1;
    v.tapT = 2.5;
    if (v.kind === 'bird') {
      v.sing = 2.5;
      v.emo = 'joy';
      v.emoT = 2;
      A.voice('bird', 'joy', W.pan(v.x));
      for (var n = 0; n < 3; n++) F.part('note', v.x + 10, v.y - 30, { vx: 20 + n * 10, vy: -40 - n * 10, max: 1.6, size: 7, col: U.hsl(Math.random(), 0.6, 0.65), drag: 0.8 });
      F.part('petal', v.x, v.y, { vx: 10, vy: 0, g: 30, drag: 1.3, max: 20, size: 3, col: [1, 0.75, 0.85], vr: 3, land: 890 + Math.random() * 90 });
      if (v.state === 'perch') { v.perchU = U.clamp(v.perchU + (Math.random() - 0.5) * 0.25, 0.08, 0.92); v.state = 'hop'; }
      logEv('tapBird');
    } else if (v.kind === 'cat') {
      if (v.taps > 4) { catFeel(v, 'angry', 1.6); v.tx = U.clamp(v.x + (Math.random() < 0.5 ? -150 : 150), 100, L.W - 80); v.state = 'walk'; v.taps = 0; }
      else if (v.sleep) { v.sleep = false; catFeel(v, 'surprise', 1); W.later(1.1, function () { catFeel(v, 'joy', 1.5); }); }
      else { catFeel(v, 'joy', 1.8); v.purr = 2.5; }
      logEv('tapCat');
    } else if (v.kind === 'frog') {
      v.emo = 'joy';
      v.emoT = 1.5;
      v.hopT = 0;
      A.voice('frog', 'call', W.pan(v.x));
      logEv('tapFrog');
    }
  };

  function updateVisitors(dt) {
    var L = W.L;
    for (var i = W.visitors.length - 1; i >= 0; i--) {
      var v = W.visitors[i];
      v.t += dt;
      if (v.emoT > 0) { v.emoT -= dt; if (v.emoT <= 0) v.emo = 'calm'; }
      if (v.tapT > 0) { v.tapT -= dt; if (v.tapT <= 0) v.taps = 0; }
      if (v.kind === 'bird') updateBird(v, dt);
      else if (v.kind === 'cat') updateCat(v, dt);
      else if (v.kind === 'frog') updateFrog(v, dt);
      if (v.gone) {
        W.visitors.splice(i, 1);
        if (v.item && v.item.place === 'visitor') { var k = W.items.indexOf(v.item); if (k >= 0 && v.item.owner) W.items.splice(k, 1); }
        if (W.bird === v) W.bird = null;
        if (W.cat === v) W.cat = null;
        if (W.frog === v) W.frog = null;
      }
    }
    // butterflies around scented laundry
    var scented = rope.items.filter(function (it) { return it.scent > 0.3 && it.wet < 0.4; });
    var want = W.dir.rain > 0.3 || W.night > 0.6 ? 0 : Math.min(4, scented.length * 2);
    if (W.flies.length < want && Math.random() < dt * 0.5) { W.flies.push(C.makeButterfly(L.win.x0 + 80, L.win.top + 220, scented[0])); logEv('butterfly'); }
    for (var b = W.flies.length - 1; b >= 0; b--) {
      var fl = W.flies[b];
      fl.t += dt;
      fl.life += dt;
      var tgt = fl.target && fl.target.place === 'rope' ? W.hangPos(fl.target) : { x: L.win.x0 + 80, y: 150 };
      var tx = tgt.x + Math.sin(fl.t * 1.3) * 70, ty = tgt.y + Math.cos(fl.t * 1.7) * 50;
      if (fl.life > fl.max || want === 0) { tx = L.win.x0 + 80; ty = 120; }
      fl.vx += ((tx - fl.x) * 1.4 - fl.vx * 1.2) * dt + Math.sin(fl.t * 7) * 40 * dt;
      fl.vy += ((ty - fl.y) * 1.4 - fl.vy * 1.2) * dt + Math.cos(fl.t * 6) * 40 * dt;
      fl.x += fl.vx * dt;
      fl.y += fl.vy * dt;
      if ((fl.life > fl.max || want === 0) && U.dist(fl.x, fl.y, L.win.x0 + 80, 120) < 40) W.flies.splice(b, 1);
    }
    // fireflies at night
    var ffWant = Math.round(W.night * 9);
    if (W.fireflies.length < ffWant && Math.random() < dt) W.fireflies.push({ x: L.win.x0 + 90, y: 380 + Math.random() * 60, t: Math.random() * 9, vx: 0, vy: 0, hx: 80 + Math.random() * (L.W - 160), hy: 250 + Math.random() * 600 });
    for (var f = W.fireflies.length - 1; f >= 0; f--) {
      var ff = W.fireflies[f];
      ff.t += dt;
      ff.vx += ((ff.hx - ff.x) * 0.3 + Math.sin(ff.t * 1.3) * 30) * dt - ff.vx * 0.8 * dt;
      ff.vy += ((ff.hy - ff.y) * 0.3 + Math.cos(ff.t * 1.1) * 30) * dt - ff.vy * 0.8 * dt;
      ff.x += ff.vx * dt;
      ff.y += ff.vy * dt;
      if (Math.random() < dt * 0.1) { ff.hx = 80 + Math.random() * (L.W - 160); ff.hy = 200 + Math.random() * 650; }
      if (W.fireflies.length > ffWant && Math.random() < dt * 0.3) W.fireflies.splice(f, 1);
    }
  }

  function updateBird(b, dt) {
    var L = W.L;
    b.flap += dt * 26;
    if (b.sing > 0) { b.sing -= dt; if (Math.random() < dt * 3) F.part('note', b.x + 12 * b.facing, b.y - 30, { vx: 20 * b.facing, vy: -40, max: 1.4, size: 6, col: U.hsl(Math.random(), 0.6, 0.65), drag: 0.8 }); if (Math.random() < dt * 2) A.voice('bird', 'joy', W.pan(b.x)); }
    var tgt;
    if (b.state === 'flyin' || b.state === 'hop' || b.state === 'perch') {
      var p = rope.pointAt(b.perchU);
      tgt = { x: p.x, y: p.y - 2 };
    }
    if (b.state === 'flyin' || b.state === 'hop') {
      var dx = tgt.x - b.x, dy = tgt.y - b.y, d = Math.sqrt(dx * dx + dy * dy);
      var sp = b.state === 'hop' ? 160 : 230;
      b.x += (dx / (d || 1)) * Math.min(d, sp * dt);
      b.y += (dy / (d || 1)) * Math.min(d, sp * dt) + Math.sin(b.t * 5) * 0.6;
      b.facing = dx > 0 ? 1 : -1;
      if (d < 4) {
        if (b.state === 'flyin' && b.item && b.item.place === 'visitor') {
          // drop the laundry it brought
          releaseVisitorItem(b);
          b.item = null;
          A.voice('bird', 'joy', W.pan(b.x));
        }
        b.state = 'perch';
        var j = Math.round(b.perchU * (rope.n - 1));
        rope.p[j][1] += 10;
      }
    } else if (b.state === 'perch') {
      b.x = tgt.x;
      b.y = tgt.y;
      b.stay -= dt;
      b.hopT -= dt;
      if (b.hopT < 0) {
        b.hopT = 3 + Math.random() * 4;
        if (Math.random() < 0.5) { b.perchU = U.clamp(b.perchU + (Math.random() - 0.5) * 0.12, 0.06, 0.94); b.state = 'hop'; }
        else if (Math.random() < 0.5) { b.sing = 1.5; }
        b.facing = Math.random() < 0.5 ? 1 : -1;
      }
      if (b.wantItem && b.wantItem.place === 'rope' && b.wantItem.wet < 0.05) { b.state = 'fetch'; }
      else if (b.stay < 0) { b.state = 'flyout'; b.emo = 'sad'; b.emoT = 1.5; }
    } else if (b.state === 'fetch') {
      var it = b.wantItem;
      if (!it || it.place !== 'rope') { b.state = 'perch'; b.wantItem = null; return; }
      var hp = W.hangPos(it);
      var dx2 = hp.x - b.x, dy2 = hp.ay - 4 - b.y, d2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
      b.x += (dx2 / (d2 || 1)) * Math.min(d2, 200 * dt);
      b.y += (dy2 / (d2 || 1)) * Math.min(d2, 200 * dt);
      b.facing = dx2 > 0 ? 1 : -1;
      if (d2 < 6) { visitorTake(b, it); b.state = 'pause'; }
    } else if (b.state === 'flyout') {
      var ox = L.win.x0 + 60, oy = 140;
      var dx3 = ox - b.x, dy3 = oy - b.y, d3 = Math.sqrt(dx3 * dx3 + dy3 * dy3);
      b.x += (dx3 / (d3 || 1)) * Math.min(d3, 240 * dt);
      b.y += (dy3 / (d3 || 1)) * Math.min(d3, 240 * dt);
      b.facing = dx3 > 0 ? 1 : -1;
      if (d3 < 8) b.gone = true;
    }
  }

  function updateCat(c, dt) {
    var L = W.L;
    c.puff = Math.max(0, c.puff - dt * 0.8);
    if (c.purr > 0) { c.purr -= dt; A.setLoop('purr', 1); } else A.setLoop('purr', 0);
    var walk = function (sp) {
      var dx = c.tx - c.x;
      if (Math.abs(dx) < 3) return true;
      c.facing = dx > 0 ? 1 : -1;
      c.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt);
      return false;
    };
    if (c.state === 'walkin') {
      if (walk(70)) {
        releaseVisitorItem(c);
        c.item = null;
        c.state = 'sit';
        c.sitT = 3;
        catFeel(c, 'calm', 1);
      }
    } else if (c.state === 'walk') {
      if (walk(90)) { c.state = 'sit'; c.sitT = 2; }
    } else if (c.state === 'sit' || c.state === 'nap') {
      c.stay -= dt;
      c.sitT = (c.sitT || 2) - dt;
      if (c.wantItem && c.wantItem.place === 'rope' && c.wantItem.wet < 0.05) {
        // call for it: the mitten floats down to the cat
        var it = c.wantItem;
        c.wantItem = null;
        catFeel(c, 'joy', 1.5);
        var hp = W.hangPos(it);
        it.x = hp.x; it.y = hp.y;
        W.pickItem(it, 'mouse');
        W.flyItem(it, c.x + 40 * c.facing, c.y - 40, 1.2, -40, function () { visitorTake(c, it); }, 0.5);
        c.state = 'pause';
        return;
      }
      // foam nearby annoys the cat
      if (c.state === 'sit' && Math.random() < dt * 0.5) {
        for (var f = 0; f < F.foam.length; f++) {
          var fo = F.foam[f];
          if (fo.state === 'pile' && Math.abs(fo.x - c.x) < fo.r + 30 && Math.abs(fo.y - c.y) < 40) { catFeel(c, 'angry', 1.5); c.tx = U.clamp(c.x + (fo.x > c.x ? -110 : 110), 80, L.W - 60); c.state = 'walk'; break; }
        }
      }
      if (c.state === 'sit' && c.sitT < 0) {
        c.sitT = 4 + Math.random() * 4;
        var r = Math.random();
        // chase a low bubble
        var target = null;
        for (var b = 0; b < F.bubbles.length; b++) { var bb = F.bubbles[b]; if (bb.y > 650 && Math.abs(bb.x - c.x) < 300) { target = bb; break; } }
        if (target && r < 0.7) { c.state = 'pounce'; c.pt = target; c.pounce = 0; }
        else if (W.night > 0.5 || r < 0.25) { c.state = 'nap'; c.sleep = true; c.tx = L.rug.x - 40; }
        else { c.tx = U.clamp(c.x + (Math.random() - 0.5) * 300, L.mx + 120, L.W - 120); c.state = 'walk'; }
      }
      if (c.state === 'nap' && c.sleep && Math.abs(c.x - c.tx) > 4) { c.sleepWalk = true; walk(60); }
      if (c.state === 'nap' && Math.random() < dt * 0.5 && c.sleep) F.part('zz', c.x + 40 * c.facing, c.y - 50, { vx: 6, vy: -16, max: 2, size: 4 });
      if (c.state === 'nap' && W.night < 0.3 && c.sitT < -6) { c.sleep = false; c.state = 'sit'; }
      if (c.stay < 0 && !c.cuddle) { c.state = 'walkout'; c.sleep = false; }
    } else if (c.state === 'pounce') {
      var pt = c.pt;
      if (!pt || F.bubbles.indexOf(pt) < 0) { c.state = 'sit'; c.sitT = 2; c.y = L.walkY + 40; return; }
      c.pounce += dt;
      c.facing = pt.x > c.x ? 1 : -1;
      c.x += (pt.x - c.x) * dt * 2;
      var jump = Math.sin(Math.min(1, c.pounce / 0.7) * Math.PI) * 60;
      c.y = L.walkY + 40 - jump;
      if (c.pounce > 0.5 && U.dist(c.x + 30 * c.facing, c.y - 60, pt.x, pt.y) < pt.r + 40) { F.popBubble(pt); catFeel(c, 'joy', 1.2); W.logEv('catPop'); }
      if (c.pounce > 0.75) { c.state = 'sit'; c.sitT = 2 + Math.random() * 2; c.y = L.walkY + 40; }
    } else if (c.state === 'walkout') {
      c.tx = L.W + 120;
      c.sleep = false;
      if (walk(80)) c.gone = true;
    }
  }

  function updateFrog(f, dt) {
    var L = W.L;
    var hopTo = function (x, y) {
      f.air = true;
      f.hx0 = f.x; f.hy0 = f.y; f.hx1 = x; f.hy1 = y; f.ht = 0;
      f.facing = x > f.x ? 1 : -1;
    };
    if (f.air) {
      f.ht += dt / 0.55;
      var k = Math.min(1, f.ht);
      f.x = U.lerp(f.hx0, f.hx1, k);
      f.y = U.lerp(f.hy0, f.hy1, k) - Math.sin(k * Math.PI) * 70;
      if (k >= 1) {
        f.air = false;
        // splash if landing in a puddle
        for (var p = 0; p < F.puddles.length; p++) {
          var pd = F.puddles[p];
          if (pd.surf === 'floor' && Math.abs(pd.x - f.x) < pd.r && Math.abs(pd.y - f.y) < pd.r * 0.4 + 10) {
            pd.area += 60; pd.tr = Math.min(130, Math.sqrt(pd.area)); pd.wet = 1;
            F.burst('dot', f.x, f.y, 12, 120, { max: 0.6, size: 2.6, col: [0.8, 0.9, 1] });
            A.splash(0.5, W.pan(f.x));
            f.emo = 'joy'; f.emoT = 1.4;
            W.logEv('frogSplash');
            break;
          }
        }
        if (f.state === 'hopin' && f.y > 880 && f.item && f.item.place === 'visitor') { releaseVisitorItem(f); f.item = null; f.state = 'sit'; }
        if (f.state === 'hopout' && f.y < L.win.bot + 20) f.gone = true;
      }
      return;
    }
    f.hopT -= dt;
    if (f.state === 'hopin') {
      if (f.hopT < 0) { f.hopT = 0.25; hopTo(f.x + 70, Math.min(f.baseY, f.y + 170)); }
    } else if (f.state === 'sit') {
      f.stay -= dt;
      if (f.wantItem && f.wantItem.place === 'rope' && f.wantItem.wet < 0.05) {
        var it = f.wantItem;
        f.wantItem = null;
        var hp = W.hangPos(it);
        it.x = hp.x; it.y = hp.y;
        W.pickItem(it, 'mouse');
        W.flyItem(it, f.x, f.y - 50, 1.2, -40, function () { visitorTake(f, it); }, 0.42);
        f.state = 'pause';
        return;
      }
      if (f.hopT < 0) {
        f.hopT = 2 + Math.random() * 3;
        // hop toward the biggest puddle
        var best = null, bv = 0;
        for (var q = 0; q < F.puddles.length; q++) { var pq = F.puddles[q]; if (pq.surf === 'floor' && pq.r > bv && pq.y > 880) { bv = pq.r; best = pq; } }
        if (best && Math.random() < 0.7) hopTo(U.clamp(f.x + U.clamp(best.x - f.x, -160, 160), 60, L.W - 60), U.clamp(best.y, 885, 985));
        else hopTo(U.clamp(f.x + (Math.random() - 0.5) * 240, 60, L.W - 60), 900 + Math.random() * 70);
        if (Math.random() < 0.4) A.voice('frog', 'call', W.pan(f.x));
      }
      if (f.stay < 0 || (W.dir.rain < 0.05 && W.dir.wx === 'sun' && f.stay < 20)) f.state = 'hopout';
    } else if (f.state === 'hopout') {
      if (f.hopT < 0) {
        f.hopT = 0.3;
        var tx = L.win.x0 + 100, ty = L.win.bot + 4;
        if (U.dist(f.x, f.y, tx, ty) < 200) hopTo(tx, ty);
        else hopTo(f.x + U.clamp(tx - f.x, -150, 150), Math.max(ty, f.y - 150));
      }
    }
  }

  // ======================================================== director
  function director(dt) {
    var D = W.dir, L = W.L;
    // time of day (4 min cycle)
    D.tod = (D.tod + dt / 240) % 1;
    var t = D.tod;
    var day = U.sstep(0.9, 0.98, t) + (1 - U.sstep(0.44, 0.52, t)) * (t < 0.9 ? 1 : 0);
    day = U.clamp(t < 0.9 ? 1 - U.sstep(0.44, 0.52, t) : U.sstep(0.94, 1.0, t), 0, 1);
    var dusk = U.sstep(0.44, 0.52, t) * (1 - U.sstep(0.6, 0.66, t));
    var night = U.sstep(0.6, 0.67, t) * (1 - U.sstep(0.84, 0.9, t));
    var dawn = U.sstep(0.84, 0.9, t) * (1 - U.sstep(0.95, 1.0, t));
    W.dayAmt = day; W.duskAmt = dusk; W.night = night; W.dawnAmt = dawn;
    // weather
    D.wxT -= dt;
    if (D.wxT <= 0) {
      var nx = { sun: 'cloud', cloud: 'rain', rain: 'rainbow', rainbow: 'sun' }[D.wx];
      D.wx = nx;
      D.wxT = nx === 'sun' ? 40 + Math.random() * 20 : nx === 'cloud' ? 12 : nx === 'rain' ? 26 + Math.random() * 10 : 22;
      logEv('wx_' + nx);
      if (nx === 'rainbow') { W.magic = Math.min(1, W.magic + 0.03); C.feel(W.mouse, 'surprise', 1.2, L.win.x1, 200); W.later(1.2, function () { C.feel(W.mouse, 'joy', 1.5, L.win.x1, 200); }); }
      if (nx === 'rain') C.feel(W.mouse, 'sad', 2, L.win.x0 + 80, 250);
    }
    D.cloud = U.approach(D.cloud, D.wx === 'cloud' || D.wx === 'rain' ? 1 : 0, 0.5, dt);
    D.rain = U.approach(D.rain, D.wx === 'rain' ? 1 : 0, 0.6, dt);
    D.rainbow = U.approach(D.rainbow, D.wx === 'rainbow' ? 1 : 0, 0.5, dt);
    A.setLoop('rain', D.rain);
    // wind gusts decay
    W.gust = Math.max(0, (W.gust || 0) - dt);
    var gustF = W.gust > 0 ? Math.sin(Math.min(1, W.gust / 3) * Math.PI) : 0;
    W.wind = Math.sin(W.t * 0.23) * 0.15 + Math.sin(W.t * 0.71) * 0.08 + gustF * 1.2;
    A.setLoop('wind', gustF * 0.9);
    // basket hops ("put me in!")
    D.hopT -= dt;
    if (D.hopT <= 0) {
      D.hopT = 4 + Math.random() * 4;
      var homeItems = W.items.filter(function (it) { return it.place === 'home'; });
      if (homeItems.length) {
        var h = U.pick(homeItems);
        h.hopV = 220 + Math.random() * 80;
        h.hop = 0.1;
        if (h.alive) { h.face.emo = 'happy'; h.emoT = 1.5; }
        if (Math.random() < 0.5) A.rubber(W.pan(h.x));
      }
    }
    // events
    D.next -= dt;
    if (D.next <= 0) {
      D.next = 9 + Math.random() * 8;
      fireEvent();
    }
  }
  function cooled(name, cd) { var last = W.dir.last[name]; return last === undefined || W.t - last > cd; }
  function fireEvent() {
    var L = W.L, D = W.dir;
    var cands = [];
    var raining = D.rain > 0.4;
    if (!W.bird && W.night < 0.5 && !raining && cooled('bird', 65) && W.t > 18) cands.push(['bird', 4]);
    if (!W.cat && cooled('cat', 90) && W.t > 50) cands.push(['cat', 3]);
    if (!W.frog && raining && cooled('frog', 50)) cands.push(['frog', 6]);
    if (cooled('gust', 28)) cands.push(['gust', 3]);
    if (M.state !== 'spin' && cooled('burp', 22)) cands.push(['burp', 3]);
    var floorIt = W.items.filter(function (it) { return it.place === 'floor' && it.T.weight < 1 && !it.reserved; });
    if (floorIt.length && cooled('lift', 40)) cands.push(['lift', 2]);
    var aliveHome = W.items.filter(function (it) { return it.place === 'home' && it.alive && it.type === 'sock'; });
    if (aliveHome.length && cooled('escape', 35)) cands.push(['escape', 2]);
    if (W.magic > 0.4 && cooled('stardust', 45)) cands.push(['stardust', 2]);
    if (cooled('sprig', 40)) cands.push(['sprig', 1]);
    if (W.mouse.perch === 'floor' && W.mouse.act === 'idle' && cooled('ride', 55) && W.t > 40) cands.push(['ride', 2]);
    if (W.night > 0.5 && cooled('glowCrystal', 30)) cands.push(['glowCrystal', 2]);
    if (!cands.length) return;
    var tot = 0;
    cands.forEach(function (c) { tot += c[1]; });
    var r = Math.random() * tot, pick = cands[0][0];
    for (var i = 0; i < cands.length; i++) { r -= cands[i][1]; if (r <= 0) { pick = cands[i][0]; break; } }
    D.last[pick] = W.t;
    runEvent(pick, floorIt, aliveHome);
  }
  W.runEvent = runEvent;
  function runEvent(name, floorIt, aliveHome) {
    var L = W.L;
    logEv('ev_' + name);
    switch (name) {
      case 'bird': spawnBird(); break;
      case 'cat': spawnCat(); break;
      case 'frog': spawnFrog(); break;
      case 'gust':
        W.gust = 3;
        A.whoosh(-0.6, true);
        for (var l = 0; l < 6; l++) F.part('leaf', L.win.x1, 150 + Math.random() * 250, { vx: 160 + Math.random() * 120, vy: -20, g: 40, drag: 0.6, max: 6, size: 12, vr: 4 });
        // a light, dry item might blow off the rope
        var light = rope.items.filter(function (it) { return it.wet < 0.05 && it.T.weight <= 0.6; });
        if (light.length && Math.random() < 0.5) {
          var it = U.pick(light);
          W.later(1.2, function () {
            if (it.place !== 'rope') return;
            var hp = W.hangPos(it);
            unhang(it);
            it.x = hp.x; it.y = hp.y;
            W.toFloor(it, hp.x, hp.y, -120);
            it.vx = 90;
            it.vr = 3;
            C.feel(W.mouse, 'sad', 2, hp.x, hp.y);
            if (it.alive) { it.face.emo = 'surprised'; it.emoT = 1.5; }
            logEv('blownOff');
          });
        } else C.feel(W.mouse, 'surprise', 1, L.win.x1, 250, true);
        break;
      case 'burp':
        M.wobble = 1;
        var bb = F.bubble(L.body.x0 + 150, L.body.y0 + 30, 16, 0, -30, { grow: 46 + Math.random() * 20, max: 9 });
        A.bloop(0.6, W.pan(bb.x));
        C.feel(W.mouse, 'surprise', 1, bb.x, bb.y, true);
        break;
      case 'lift':
        if (!floorIt || !floorIt.length) break;
        var t = U.pick(floorIt);
        var big = F.bubble(t.x, t.y - 20, 30, 0, -20, { grow: 60, max: 10 + Math.random() * 5 });
        big.carry = t;
        t.place = 'bubble';
        A.bloop(0.7, W.pan(t.x));
        C.feel(W.mouse, 'surprise', 1.4, t.x, t.y);
        break;
      case 'escape':
        if (!aliveHome || !aliveHome.length) break;
        var e = U.pick(aliveHome);
        e.place = 'floor';
        e.home = null;
        W.toFloor(e, e.x, e.y, -250);
        e.vx = (e.x > L.mx ? -1 : 1) * 80;
        e.face.emo = 'happy';
        e.emoT = 2;
        A.rubber(W.pan(e.x));
        C.feel(W.mouse, 'surprise', 1.4, e.x, e.y);
        break;
      case 'stardust':
        for (var s = 0; s < 30; s++) F.part('glit', Math.random() * L.W, -10 - Math.random() * 200, { vx: (Math.random() - 0.5) * 20, vy: 30 + Math.random() * 30, g: 10, drag: 0.4, max: 40, land: 880 + Math.random() * 110, col: U.hsl(Math.random(), 0.7, 0.85) });
        for (var s2 = 0; s2 < 12; s2++) F.part('spark', Math.random() * L.W, Math.random() * 600, { max: 1.5, size: 8 });
        A.sparkle(0);
        C.feel(W.mouse, 'love', 2, L.mx, 100);
        break;
      case 'sprig':
        var lb = W.bundles.filter(function (b) { return b.b.kind === 'lav'; });
        if (lb.length) W.tapBundle(U.pick(lb));
        break;
      case 'ride':
        // the mouse rides a bubble up to the machine top
        var m = W.mouse;
        var rb = F.bubble(m.x, m.y - 60, 30, 0, -10, { grow: 70, max: 20 });
        rb.rider = m;
        m.act = 'dragged';
        m.riding = rb;
        A.bloop(0.5, W.pan(m.x));
        C.feel(m, 'joy', 3, m.x, m.y - 300, true);
        break;
      case 'glowCrystal':
        W.adds.forEach(function (a) { if (a.kind === 'crystal' && a.place !== 'gone') a.glow = 1; });
        A.crystal(0.3);
        break;
    }
  }

  // bubble rider (mouse) & carried items
  W.updateRides = function (dt) {
    var m = W.mouse, L = W.L;
    if (m.riding) {
      var b = m.riding;
      if (F.bubbles.indexOf(b) < 0) { m.riding = null; m.act = 'fall'; m.vy = 0; m.vx = 0; var top = W.machineTopAt(m.x); m.landY = top !== null && m.y < top ? top : L.walkY; m.landPerch = top !== null && m.y < top ? 'top' : 'floor'; return; }
      // steer bubble toward machine top centre
      b.vx += ((L.mx - 120 - b.x) * 0.4) * dt;
      b.vy = Math.max(b.vy, -45);
      m.x = b.x;
      m.y = b.y + b.r * 0.6 + 40;
      var ty = W.machineTopAt(m.x);
      if (ty !== null && m.y < ty - 10 && Math.abs(b.x - (L.mx - 120)) < 80) { F.popBubble(b); }
    }
  };

  // summary for tests / debugging
  W.summary = function () {
    return {
      t: +W.t.toFixed(2), magic: +W.magic.toFixed(3), machine: M.state, omega: +M.omega.toFixed(2), foam: +M.foam.toFixed(2), contents: M.contents.length,
      tod: +W.dir.tod.toFixed(3), wx: W.dir.wx, mouse: { act: W.mouse.act, emo: W.mouse.emo, x: Math.round(W.mouse.x), y: Math.round(W.mouse.y) },
      items: W.items.map(function (it) { return { id: it.id, type: it.type, place: it.place, x: Math.round(it.x), y: Math.round(it.y), wet: +it.wet.toFixed(2), dirty: +it.dirty.toFixed(2), alive: it.alive, rainbow: +it.rainbow.toFixed(2), c1: U.ryb2rgb(it.c1).map(function (v) { return +v.toFixed(3); }), fluff: +it.fluff.toFixed(2) }; }),
      rope: rope.items.map(function (it) { return it.id; }),
      visitors: W.visitors.map(function (v) { return v.kind + ':' + v.state; }),
      foam: F.foam.length, puddles: F.puddles.length, bubbles: F.bubbles.length, stains: F.stainCount, glitter: F.glitter,
      lightsLit: W.lights.filter(function (l) { return l.lit; }).length, stats: W.stats, gifts: { flowers: W.gifts.flowers, yarn: W.gifts.yarn.length }
    };
  };
})();
