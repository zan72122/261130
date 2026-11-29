/* まほうの洗濯機 — characters: the resident mouse "chuchu" and visiting animals */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U, F = N1.FX, A = N1.Audio;
  var C = (N1.Chars = {});

  // ============================================================ MOUSE
  var FUR = [0.78, 0.68, 0.6], FUR_D = [0.58, 0.47, 0.4], BELLY = [0.97, 0.92, 0.86], PINK = [0.96, 0.72, 0.7];
  var APRON = [0.74, 0.66, 0.9], KER = [0.97, 0.66, 0.74];

  C.makeMouse = function (L) {
    return {
      kind: 'mouse',
      x: L.mx - 300, y: L.walkY, facing: 1,
      perch: 'floor', act: 'idle', actT: 0, emo: 'calm', emoT: 0, emoQ: 0,
      lookX: L.mx, lookY: L.my,
      tx: null, ty: null, speed: 95,
      carry: null, broom: false, task: null,
      blink: 0, blinkT: 2, t: 0, idleT: 0, taps: 0, tapT: 0, sleepy: 0,
      vy: 0, vx: 0, air: false, hangU: 0, hangT: 0,
      P: { lift: 0, tilt: 0, sy: 1, sx: 1, headTilt: 0, earDroop: 0, a1L: 0.3, a2L: 0.3, a1R: 0.3, a2R: 0.3, footL: 0, footR: 0, tail: 0, blush: 0.3, lean: 0 },
      mood: 0 // long-term happiness (accumulates)
    };
  };

  // set an emotion (with gesture) for a while
  C.feel = function (m, emo, dur, lx, ly, quiet) {
    if (m.act === 'sleep' && emo !== 'surprise' && emo !== 'sleepy') { m.act = 'idle'; }
    m.emo = emo;
    m.emoT = dur || 2;
    m.emoQ = 0;
    if (lx !== undefined) { m.lookX = lx; m.lookY = ly; }
    if (!quiet) A.voice('mouse', emo === 'love' || emo === 'proud' ? 'joy' : emo, (m.x / 1500) * 1.6 - 0.8);
    var hx = m.x, hy = m.y - 120 - m.P.lift;
    if (emo === 'joy' || emo === 'love') F.burst('heart', hx, hy, emo === 'love' ? 4 : 2, 60, { max: 1.2, size: 7, col: [1, 0.5, 0.62], g: -30, drag: 1 });
    if (emo === 'surprise') for (var i = -1; i <= 1; i++) F.part('ring', hx + i * 18, hy - 10, { max: 0.5, size: 14, col: [1, 0.95, 0.8] });
    if (emo === 'angry') for (var s = -1; s <= 1; s += 2) F.part('steam', hx + s * 26, hy + 8, { vx: s * 20, vy: -40, max: 0.9, size: 6, drag: 1 });
    if (emo === 'sad') F.part('tear', m.x + 10 * m.facing, m.y - 88 - m.P.lift, { vy: 10, g: 120, max: 0.9 });
    if (emo === 'dizzy') for (var d = 0; d < 3; d++) F.part('star', hx + (d - 1) * 16, hy, { vx: (d - 1) * 20, vy: -20, max: 1.4, size: 6, col: [1, 0.9, 0.4], vr: 4 });
  };

  function walkTo(m, x, y) { m.tx = x; m.ty = y; m.act = 'walk'; }

  C.updateMouse = function (m, dt, W) {
    m.t += dt;
    var L = W.L;
    // blinking
    m.blinkT -= dt;
    if (m.blinkT < 0) { m.blink = 0.14; m.blinkT = 2 + Math.random() * 3.5; }
    if (m.blink > 0) m.blink -= dt;
    if (m.tapT > 0) { m.tapT -= dt; if (m.tapT <= 0) m.taps = 0; }
    if (m.emoT > 0) {
      m.emoT -= dt;
      m.emoQ += dt;
      if (m.emoT <= 0) m.emo = W.night > 0.6 && m.act !== 'carry' ? 'sleepy' : 'calm';
    }
    var busy = m.act === 'carry' || m.act === 'sweep' || m.act === 'dragged' || m.act === 'hang' || m.act === 'fall';
    // ---- physics for falling / dragged
    if (m.act === 'dragged') {
      m.idleT = 0;
    } else if (m.act === 'fall') {
      m.vy += 700 * dt;
      m.y += m.vy * dt;
      m.x += m.vx * dt;
      var landY = m.landY || L.walkY;
      if (m.y >= landY) {
        m.y = landY;
        m.act = 'idle';
        m.perch = m.landPerch || 'floor';
        m.vy = 0;
        A.thud(W.pan(m.x), true);
        F.burst('dot', m.x, m.y, 6, 60, { max: 0.5, size: 2, col: [1, 1, 1] });
        C.feel(m, Math.random() < 0.5 ? 'dizzy' : 'joy', 1.6);
      }
    } else if (m.act === 'hang') {
      var rp = W.rope.pointAt(m.hangU);
      m.x = rp.x;
      m.y = rp.y + 128;
      m.hangT -= dt;
      if (m.hangT < 0) {
        m.act = 'fall';
        m.vy = -60;
        m.vx = 0;
        m.landY = L.walkY + Math.random() * 20;
        m.landPerch = 'floor';
        var top = W.machineTopAt(m.x);
        if (top !== null) { m.landY = top; m.landPerch = 'top'; }
        F.bubble(m.x, m.y - 60, 40, 0, -10, { max: 1.6 });
      }
    }
    // ---- walking
    if (m.act === 'walk' || ((m.act === 'carry' || m.act === 'sweep') && m.tx !== null)) {
      var dx = m.tx - m.x, dy = (m.ty || m.y) - m.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var sp = m.speed * (m.carry && m.carry.wet > 0.3 ? 0.6 : 1) * (m.act === 'sweep' ? 0.7 : 1);
      if (d < 4) {
        m.x = m.tx;
        if (m.ty) m.y = m.ty;
        m.tx = null;
        if (m.act === 'walk') m.act = 'idle';
        if (m.onArrive) { var fn = m.onArrive; m.onArrive = null; fn(); }
      } else {
        m.x += (dx / d) * sp * dt;
        m.y += (dy / d) * sp * dt;
        if (Math.abs(dx) > 2) m.facing = dx > 0 ? 1 : -1;
      }
    }
    // perch on machine top follows top curve
    if (m.perch === 'top' && m.act !== 'fall' && m.act !== 'dragged' && m.act !== 'hang') {
      var ty = W.machineTopAt(m.x);
      if (ty === null) { m.perch = 'floor'; m.act = 'fall'; m.vy = 0; m.vx = 0; m.landY = L.walkY; m.landPerch = 'floor'; }
      else m.y = ty + W.shake.y;
    }
    // ---- carrying item
    if (m.carry) {
      m.carry.x = m.x;
      m.carry.y = m.y - 150 - m.P.lift + Math.sin(m.t * 9) * 2;
      m.carry.rot = Math.sin(m.t * 5) * 0.1;
      if (m.carry.wet > 0.25 && Math.random() < dt * 3) F.drop(m.carry.x + (Math.random() - 0.5) * 30, m.carry.y + 30, 0, 0, U.ryb2rgb(m.carry.c1), 0.7, m.y + 4);
    }
    // ---- AI (only when free)
    if (!busy && m.act !== 'sleep') {
      m.idleT += dt;
      if (m.act === 'idle' && m.emoT <= 0) {
        if (m.idleT > 2.5) {
          m.idleT = 0;
          C.thinkMouse(m, W);
        }
      }
    }
    if (m.act === 'sleep') {
      if (Math.random() < dt * 0.8) F.part('zz', m.x + 30 * m.facing, m.y - 120, { vx: 6, vy: -18, max: 2.2, size: 5 });
      if (W.night < 0.3) { m.act = 'idle'; C.feel(m, 'joy', 1.5); }
    }
    // sweeping effect
    if (m.act === 'sweep' && m.broom) {
      if (Math.random() < dt * 6) F.part('dot', m.x + 36 * m.facing, m.y - 4, { vx: m.facing * 40, vy: -20, g: 100, max: 0.5, size: 1.6, col: [1, 0.95, 0.85] });
      W.sweepAt(m.x + 40 * m.facing, m.y, dt);
      if (Math.random() < dt * 2) A.swish(W.pan(m.x));
    }
    poseMouse(m, dt, W);
  };

  C.thinkMouse = function (m, W) {
    var L = W.L;
    if (m.perch !== 'floor') {
      // hop down from the machine top using a bubble
      if (m.perch === 'top' && Math.random() < 0.5) {
        m.act = 'fall';
        m.vy = -200;
        m.vx = (m.x < L.mx ? -1 : 1) * 160;
        m.x += m.vx * 0.05;
        m.landY = L.walkY + Math.random() * 20;
        m.landPerch = 'floor';
        A.whoosh(W.pan(m.x));
        F.bubble(m.x, m.y - 40, 30, 0, -30, { max: 2 });
        return;
      }
    }
    // night: sleepy
    if (W.night > 0.6 && Math.random() < 0.35 && m.perch === 'floor') {
      m.act = 'sleep';
      m.emo = 'sleepy';
      m.emoT = 0;
      A.voice('mouse', 'sleepy', W.pan(m.x));
      return;
    }
    // help: carry a wet item lying on the floor to the rope
    var wetOld = W.helpCandidate();
    if (wetOld && m.perch === 'floor') {
      var it = wetOld;
      it.reserved = true;
      walkTo(m, it.x, Math.max(L.walkY - 6, it.y));
      m.onArrive = function () {
        if (it.place !== 'floor') { it.reserved = false; return; }
        W.pickItem(it, 'mouse');
        m.carry = it;
        m.act = 'carry';
        C.feel(m, 'strain', 1.2, it.x, it.y - 80);
        var u = W.rope.freeU(m.x);
        var dest = W.rope.pointAt(u);
        m.tx = U.clamp(dest.x, 120, L.W - 120);
        m.ty = L.walkY;
        m.onArrive = function () {
          // magic: send it up to the rope
          var c = m.carry;
          m.carry = null;
          m.act = 'idle';
          c.reserved = false;
          W.flyToRope(c, u);
          C.feel(m, 'proud', 1.6, dest.x, dest.y);
          F.burst('spark', m.x, m.y - 150, 8, 80, { max: 0.9, size: 10 });
          A.sparkle(W.pan(m.x));
        };
      };
      return;
    }
    // tidy up: fold long-dry laundry from a crowded line into the shelves
    var dry = W.foldCandidate();
    if (dry && m.perch === 'floor' && Math.random() < 0.6) {
      var hp = W.hangPos(dry);
      dry.reserved = true;
      walkTo(m, U.clamp(hp.x, 90, L.W - 120), L.walkY);
      m.onArrive = function () {
        dry.reserved = false;
        if (dry.place !== 'rope') return;
        m.emo = 'wave'; m.emoT = 1.2; m.lookX = hp.x; m.lookY = hp.y;
        var p = W.putAway(dry);
        if (p) { F.burst('spark', m.x, m.y - 150, 6, 70, { max: 0.8, size: 9 }); A.sparkle(W.pan(m.x)); W.later(1.4, function () { C.feel(m, 'proud', 1.4); }); }
      };
      return;
    }
    // sweep if messy
    var mess = W.messAmount();
    if (mess > 1 && Math.random() < 0.55 && m.perch === 'floor') {
      var spot = W.messSpot();
      var bx = L.W - 70;
      walkTo(m, bx, L.walkY);
      m.onArrive = function () {
        m.broom = true;
        W.broomTaken = true;
        A.click(W.pan(m.x));
        m.act = 'sweep';
        m.tx = U.clamp(spot.x - 60, 80, L.W - 80);
        m.ty = L.walkY;
        var sweeps = 0;
        var back = function () {
          sweeps++;
          if (sweeps < 4) {
            m.tx = U.clamp(spot.x + (sweeps % 2 ? 70 : -70), 80, L.W - 80);
            m.ty = L.walkY;
            m.onArrive = back;
          } else {
            m.act = 'walk';
            walkTo(m, bx, L.walkY);
            m.onArrive = function () { m.broom = false; W.broomTaken = false; m.act = 'idle'; C.feel(m, 'proud', 1.4); };
          }
        };
        m.onArrive = back;
      };
      return;
    }
    // react to spinning machine
    if (W.machine.state === 'spin' && Math.random() < 0.6) {
      C.feel(m, Math.random() < 0.7 ? 'joy' : 'surprise', 1.4, L.mx, L.my, Math.random() < 0.5);
      return;
    }
    if (W.machine.state === 'done' && Math.random() < 0.8) {
      // point at the door to hint
      if (Math.abs(m.x - (L.mx - 200)) > 40) { walkTo(m, L.mx - 200 + Math.random() * 40, L.walkY); return; }
      m.emo = 'point';
      m.emoT = 2.4;
      m.lookX = L.mx;
      m.lookY = L.my;
      A.voice('mouse', 'call', W.pan(m.x));
      return;
    }
    // wander a little
    var r = Math.random();
    if (r < 0.45) {
      var nx = U.clamp(m.x + (Math.random() - 0.5) * 360, 90, L.W - 120);
      // stay mostly on the left / centre stage
      if (nx > L.mx + 330 && Math.random() < 0.6) nx = L.mx - 250 + Math.random() * 200;
      walkTo(m, nx, L.walkY + (Math.random() - 0.5) * 20);
    } else if (r < 0.6) {
      m.emo = 'wave';
      m.emoT = 1.6;
      m.lookX = m.x;
      m.lookY = m.y - 300;
      A.voice('mouse', 'call', W.pan(m.x));
    } else if (r < 0.7) {
      C.feel(m, 'shy', 1.4, m.x, m.y - 200, true);
    } else {
      // look at something interesting
      var tgt = W.interesting();
      if (tgt) { m.lookX = tgt.x; m.lookY = tgt.y; }
    }
  };

  function poseMouse(m, dt, W) {
    var P = m.P, t = m.t;
    var T = { lift: 0, tilt: 0, sy: 1, sx: 1, headTilt: 0, earDroop: 0, a1L: 0.28, a2L: 0.35, a1R: 0.28, a2R: 0.35, footL: 0, footR: 0, blush: 0.35, lean: 0 };
    var walking = m.tx !== null && (m.act === 'walk' || m.act === 'carry' || m.act === 'sweep');
    // breathing
    T.sy = 1 + Math.sin(t * 2.2) * 0.015;
    if (walking) {
      var ph = t * 11;
      T.footL = Math.max(0, Math.sin(ph)) * 7;
      T.footR = Math.max(0, -Math.sin(ph)) * 7;
      T.lift = Math.abs(Math.sin(ph)) * 4;
      T.tilt = Math.sin(ph) * 0.04;
      T.a1L = 0.35 + Math.sin(ph) * 0.4;
      T.a1R = 0.35 - Math.sin(ph) * 0.4;
    }
    var emo = m.emo, q = m.emoQ;
    if (m.act === 'carry') {
      T.a1L = 2.85; T.a2L = 0.15; T.a1R = 2.85; T.a2R = 0.15;
      T.sy *= 0.96;
      if (!walking) T.lift = 0;
      T.tilt += Math.sin(t * 7) * 0.05;
    } else if (m.act === 'sweep') {
      T.a1L = 1.0 + Math.sin(t * 8) * 0.3; T.a2L = 0.6;
      T.a1R = 1.1 + Math.sin(t * 8) * 0.3; T.a2R = 0.5;
      T.lean = 0.12 * m.facing;
    } else if (m.act === 'sleep') {
      T.sy = 0.9 + Math.sin(t * 1.4) * 0.02;
      T.headTilt = 0.35 * m.facing + Math.sin(t * 0.8) * 0.05;
      T.earDroop = 0.5;
      T.a1L = 0.6; T.a2L = 1.9; T.a1R = 0.6; T.a2R = 1.9;
      T.lift = -6;
    } else if (m.act === 'dragged') {
      T.a1L = 2.1 + Math.sin(t * 15) * 0.5; T.a2L = 0.4;
      T.a1R = 2.1 - Math.sin(t * 15) * 0.5; T.a2R = 0.4;
      T.footL = 8 + Math.sin(t * 13) * 8; T.footR = 8 - Math.sin(t * 13) * 8;
      T.sy = 1.06;
    } else if (m.act === 'hang') {
      T.a1L = 3.0; T.a2L = 0; T.a1R = 3.0; T.a2R = 0;
      T.footL = 6 + Math.sin(t * 5) * 6; T.footR = 6 - Math.sin(t * 5) * 6;
      T.tilt = Math.sin(t * 2.4) * 0.12;
      T.sy = 1.08;
    } else if (m.act === 'fall') {
      T.a1L = 2.4; T.a2L = 0.3; T.a1R = 2.4; T.a2R = 0.3;
      T.footL = 10; T.footR = 10;
    }
    if (m.act !== 'carry' && m.act !== 'sweep' && m.act !== 'dragged' && m.act !== 'hang') {
      switch (emo) {
        case 'joy':
          T.lift += Math.abs(Math.sin(q * 9)) * 26;
          T.a1L = 2.7 + Math.sin(q * 16) * 0.25; T.a2L = 0.2;
          T.a1R = 2.7 - Math.sin(q * 16) * 0.25; T.a2R = 0.2;
          T.sy = 1 + Math.sin(q * 18) * 0.05;
          T.blush = 0.8;
          break;
        case 'love':
          T.a1L = 2.3; T.a2L = 2.1; T.a1R = 2.3; T.a2R = 2.1;
          T.headTilt = Math.sin(q * 3) * 0.15;
          T.blush = 1;
          T.lift = Math.abs(Math.sin(q * 4)) * 8;
          break;
        case 'proud':
          T.a1L = 0.8; T.a2L = -2.2; T.a1R = 0.8; T.a2R = -2.2;
          T.headTilt = -0.12;
          T.sy = 1.04;
          T.blush = 0.6;
          break;
        case 'surprise':
          T.a1L = 1.9; T.a2L = 0.7; T.a1R = 1.9; T.a2R = 0.7;
          T.sy = 1.12;
          T.lift = q < 0.35 ? Math.sin(q / 0.35 * Math.PI) * 30 : 0;
          T.earDroop = -0.25;
          break;
        case 'angry':
          T.a1L = 0.75; T.a2L = -2.3; T.a1R = 0.75; T.a2R = -2.3;
          T.tilt = Math.sin(q * 30) * 0.03;
          T.footR = Math.max(0, Math.sin(q * 10)) * 8;
          T.sy = 0.97;
          T.blush = 1;
          T.earDroop = 0.15;
          break;
        case 'sad':
          T.a1L = 0.05; T.a2L = 0.05; T.a1R = 0.05; T.a2R = 0.05;
          T.sy = 0.9;
          T.headTilt = 0.18 * m.facing;
          T.earDroop = 0.85;
          T.blush = 0.15;
          break;
        case 'sleepy':
          T.headTilt = Math.sin(m.t * 0.9) * 0.2;
          T.earDroop = 0.4;
          T.a1L = 0.15; T.a1R = 0.15;
          T.sy = 0.96;
          break;
        case 'dizzy':
          T.tilt = Math.sin(q * 5) * 0.16;
          T.headTilt = Math.sin(q * 5 + 1) * 0.2;
          T.a1L = 1.4 + Math.sin(q * 6) * 0.3; T.a1R = 1.4 - Math.sin(q * 6) * 0.3;
          break;
        case 'shy':
          T.a1L = 2.35; T.a2L = 2.0; T.a1R = 2.35; T.a2R = 2.0;
          T.tilt = Math.sin(q * 4) * 0.06;
          T.headTilt = 0.15;
          T.blush = 1;
          break;
        case 'wave':
          T.a1R = 2.6 + Math.sin(q * 12) * 0.4; T.a2R = 0.35;
          T.headTilt = 0.1;
          break;
        case 'point':
          var dirR = m.lookX > m.x ? 1 : -1;
          if (dirR > 0) { T.a1R = 2.0; T.a2R = 0.1; } else { T.a1L = 2.0; T.a2L = 0.1; }
          T.lift = Math.abs(Math.sin(q * 6)) * 6;
          break;
        case 'strain':
          T.tilt = Math.sin(q * 14) * 0.04;
          break;
      }
    }
    var rate = 12;
    for (var k in T) P[k] = U.approach(P[k], T[k], rate, dt);
    P.tail = Math.sin(t * 3) * 0.3 + (emo === 'joy' ? Math.sin(t * 14) * 0.4 : 0);
  }

  // ---- draw mouse
  C.drawMouse = function (g, m) {
    var P = m.P, S = 1.24;
    g.save();
    g.translate(m.x, m.y);
    // shadow
    if (m.act !== 'dragged' && m.act !== 'hang' && m.act !== 'fall') {
      U.ellipse(g, 0, 2, 32 - P.lift * 0.2, 7, 0);
      g.fillStyle = 'rgba(60,30,10,0.25)';
      g.fill();
    }
    g.scale(S, S);
    g.translate(0, -P.lift);
    g.rotate(P.tilt + P.lean);
    var f = m.facing;
    // tail
    g.strokeStyle = U.css(PINK);
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-18 * f, -18);
    g.bezierCurveTo(-50 * f, -10 + P.tail * 10, -58 * f, -44 + P.tail * 20, -40 * f, -60 + P.tail * 14);
    g.stroke();
    // feet
    for (var s = -1; s <= 1; s += 2) {
      var fl = s < 0 ? P.footL : P.footR;
      U.ellipse(g, s * 12 + f * 3, -4 - fl, 12, 6.5, 0);
      g.fillStyle = U.css(PINK);
      g.fill();
    }
    // body
    var by = -36, brx = 27 * P.sx, bry = 31 * P.sy;
    U.ellipse(g, 0, by - (P.sy - 1) * 20, brx, bry, 0);
    var bg = g.createRadialGradient(-10, by - 14, 2, 0, by, 36);
    bg.addColorStop(0, U.css(U.shade(FUR, 0.3)));
    bg.addColorStop(0.6, U.css(FUR));
    bg.addColorStop(1, U.css(FUR_D));
    g.fillStyle = bg;
    g.fill();
    // apron
    g.save();
    U.ellipse(g, 0, by - (P.sy - 1) * 20, brx, bry, 0);
    g.clip();
    g.beginPath();
    g.moveTo(-19, by - 22);
    g.lineTo(19, by - 22);
    g.quadraticCurveTo(26, by + 18, 0, by + 30);
    g.quadraticCurveTo(-26, by + 18, -19, by - 22);
    g.fillStyle = g.createLinearGradient(-20, 0, 20, 0);
    g.fillStyle = U.css(APRON);
    g.fill();
    // lace edge
    for (var lx = -20; lx <= 20; lx += 6) {
      var ly = by + 20 + Math.cos(lx / 20 * 1.4) * 9 - 2;
      U.circle(g, lx, ly, 3.2);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fill();
    }
    // pocket with heart
    U.rr(g, -9, by - 2, 18, 13, 4);
    g.fillStyle = U.css(U.shade(APRON, 0.25));
    g.fill();
    N1.Items.heart(g, 0, by + 4, 4, '#f08aa4');
    g.restore();
    // arms
    drawArm(g, -1, P.a1L, P.a2L, by, m);
    drawArm(g, 1, P.a1R, P.a2R, by, m);
    // broom in hands
    if (m.broom) {
      g.save();
      g.translate(16 * f, by + 6);
      g.rotate(-0.5 * f + Math.sin(m.t * 8) * 0.25 * f);
      g.fillStyle = '#b07a45';
      g.fillRect(-2, -60, 4, 92);
      g.beginPath();
      g.moveTo(-12, 30);
      g.lineTo(12, 30);
      g.lineTo(18, 58);
      g.lineTo(-18, 58);
      g.closePath();
      g.fillStyle = '#d9b46a';
      g.fill();
      g.restore();
    }
    // head
    var hy = -86 + (1 - P.sy) * 16;
    g.save();
    g.translate(0, hy);
    g.rotate(P.headTilt);
    // ears
    for (var e = -1; e <= 1; e += 2) {
      g.save();
      g.translate(e * 23, -20);
      g.rotate(e * (0.25 + P.earDroop * 0.9));
      U.circle(g, 0, -6, 18);
      g.fillStyle = U.css(FUR);
      g.fill();
      U.circle(g, 0, -6, 11.5);
      g.fillStyle = U.css(PINK);
      g.fill();
      g.restore();
    }
    U.ellipse(g, 0, 0, 32, 27.5, 0);
    var hg = g.createRadialGradient(-10, -10, 3, 0, 0, 36);
    hg.addColorStop(0, U.css(U.shade(FUR, 0.32)));
    hg.addColorStop(0.65, U.css(FUR));
    hg.addColorStop(1, U.css(FUR_D));
    g.fillStyle = hg;
    g.fill();
    // muzzle
    U.ellipse(g, 0, 9, 15, 10, 0);
    g.fillStyle = U.css(BELLY);
    g.fill();
    // kerchief
    g.beginPath();
    g.moveTo(-27, -12);
    g.quadraticCurveTo(0, -36, 27, -12);
    g.quadraticCurveTo(0, -22, -27, -12);
    g.fillStyle = U.css(KER);
    g.fill();
    for (var kd = -16; kd <= 16; kd += 8) {
      U.circle(g, kd, -22 + Math.abs(kd) * 0.3, 1.6);
      g.fillStyle = '#fff';
      g.fill();
    }
    U.circle(g, 26 * -f, -12, 4);
    g.fillStyle = U.css(U.shade(KER, -0.1));
    g.fill();
    // little flowers she earned (persistent)
    for (var fl = 0; fl < (m.flowers || 0); fl++) {
      var fx = -18 + fl * 9, fy = -24 + Math.abs(fx) * 0.25;
      for (var pt = 0; pt < 5; pt++) {
        U.circle(g, fx + Math.cos(pt * 1.256) * 2.6, fy + Math.sin(pt * 1.256) * 2.6, 2);
        g.fillStyle = ['#fff6a8', '#bfe3ff', '#ffd1e8', '#d6c4ff', '#c8f0c0'][fl % 5];
        g.fill();
      }
      U.circle(g, fx, fy, 1.4);
      g.fillStyle = '#ffb347';
      g.fill();
    }
    drawMouseFace(g, m, P);
    g.restore();
    g.restore();
  };

  function drawArm(g, side, a1, a2, by, m) {
    var sx = side * 21, sy = by - 16;
    var l1 = 15, l2 = 14;
    var ex = sx + Math.sin(a1) * side * l1, ey = sy + Math.cos(a1) * l1;
    var a = a1 + a2;
    var hx = ex + Math.sin(a) * side * l2, hy = ey + Math.cos(a) * l2;
    g.strokeStyle = U.css(FUR);
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(ex, ey);
    g.lineTo(hx, hy);
    g.stroke();
    U.circle(g, hx, hy, 6);
    g.fillStyle = U.css(PINK);
    g.fill();
  }

  function drawMouseFace(g, m, P) {
    var emo = m.emo, q = m.emoQ;
    if (m.act === 'sleep') emo = 'sleepy';
    if (m.act === 'carry') emo = 'strain';
    // look direction
    var ldx = U.clamp((m.lookX - m.x) / 400, -1, 1) * 2.4, ldy = U.clamp((m.lookY - (m.y - 90)) / 400, -1, 1) * 2;
    var blink = m.blink > 0;
    var ec = '#2e1f1c';
    // cheeks
    for (var c = -1; c <= 1; c += 2) {
      U.ellipse(g, c * 18, 9, emo === 'angry' ? 8 : 6, emo === 'angry' ? 6 : 4, 0);
      g.fillStyle = 'rgba(255,110,130,' + (0.25 + P.blush * 0.4) + ')';
      g.fill();
    }
    g.fillStyle = ec;
    g.strokeStyle = ec;
    g.lineCap = 'round';
    for (var e = -1; e <= 1; e += 2) {
      var x = e * 11, y = -3;
      g.lineWidth = 2.6;
      if (emo === 'joy' || emo === 'love' || emo === 'proud' || emo === 'shy') {
        g.beginPath();
        g.arc(x, y + 2, 5, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      } else if (emo === 'sleepy' || (blink && emo !== 'surprise' && emo !== 'dizzy')) {
        g.beginPath();
        g.arc(x, y - 1, 5, Math.PI * 0.15, Math.PI * 0.85);
        g.stroke();
      } else if (emo === 'surprise') {
        U.ellipse(g, x, y - 1, 6.5, 8, 0);
        g.fillStyle = '#fff';
        g.fill();
        g.lineWidth = 1.4;
        g.stroke();
        U.circle(g, x + ldx * 0.6, y - 1 + ldy * 0.6, 3.2);
        g.fillStyle = ec;
        g.fill();
        // raised brows
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y - 12, 5, Math.PI * 1.2, Math.PI * 1.8);
        g.stroke();
      } else if (emo === 'dizzy') {
        g.lineWidth = 1.6;
        g.beginPath();
        for (var a = 0; a < 10; a += 0.35) g.lineTo(x + Math.cos(a + q * 10 * e) * a * 0.6, y + Math.sin(a + q * 10 * e) * a * 0.6);
        g.stroke();
      } else if (emo === 'strain') {
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(x - 4 * e, y - 4);
        g.lineTo(x + 3 * e, y);
        g.lineTo(x - 4 * e, y + 4);
        g.stroke();
      } else {
        // normal / angry / sad eyes
        U.ellipse(g, x + ldx, y + ldy, 4.6, 6, 0);
        g.fillStyle = ec;
        g.fill();
        U.circle(g, x + ldx - 1.4, y + ldy - 2.2, 1.8);
        g.fillStyle = '#fff';
        g.fill();
        U.circle(g, x + ldx + 1.5, y + ldy + 2, 0.9);
        g.fill();
        g.fillStyle = ec;
        if (emo === 'angry') {
          // lids + brows angled down to centre
          g.fillStyle = U.css(FUR);
          g.beginPath();
          g.moveTo(x - 7, y - 8 - e * 0);
          g.lineTo(x + 7, y - 8);
          g.lineTo(x + 7, y - 1 + e * 2.5);
          g.lineTo(x - 7, y - 1 - e * 2.5);
          g.closePath();
          g.fill();
          g.strokeStyle = '#5a3a30';
          g.lineWidth = 2.6;
          g.beginPath();
          g.moveTo(x - 7, y - 4 - e * 3);
          g.lineTo(x + 7, y - 4 + e * 3);
          g.stroke();
          g.strokeStyle = ec;
        } else if (emo === 'sad') {
          g.strokeStyle = '#5a3a30';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x - 6, y - 9 + e * 3);
          g.lineTo(x + 6, y - 9 - e * 3);
          g.stroke();
          g.strokeStyle = ec;
          // glistening tear
          U.ellipse(g, x + 2 * e, y + 8, 2.2, 3.2, 0);
          g.fillStyle = 'rgba(160,210,255,0.85)';
          g.fill();
          g.fillStyle = ec;
        }
      }
    }
    // nose
    U.ellipse(g, 0, 5, 4.5, 3.4, 0);
    g.fillStyle = '#e57b8e';
    g.fill();
    U.circle(g, -1.2, 4, 1.2);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fill();
    // whiskers
    g.strokeStyle = 'rgba(90,70,60,0.45)';
    g.lineWidth = 0.9;
    g.beginPath();
    for (var w = -1; w <= 1; w += 2) {
      g.moveTo(w * 9, 8);
      g.lineTo(w * 30, 3);
      g.moveTo(w * 9, 10);
      g.lineTo(w * 31, 11);
    }
    g.stroke();
    // mouth
    g.strokeStyle = '#6a3a3a';
    g.lineWidth = 1.8;
    g.beginPath();
    if (emo === 'joy' || emo === 'love') {
      g.moveTo(-7, 11);
      g.quadraticCurveTo(0, 23, 7, 11);
      g.closePath();
      g.fillStyle = '#b8435a';
      g.fill();
      U.ellipse(g, 0, 17, 3.5, 2.2, 0);
      g.fillStyle = '#f08a9a';
      g.fill();
    } else if (emo === 'surprise') {
      U.ellipse(g, 0, 15, 4, 5.4, 0);
      g.fillStyle = '#8a2f43';
      g.fill();
    } else if (emo === 'angry') {
      g.moveTo(-5, 15);
      g.quadraticCurveTo(-2.5, 12, 0, 15);
      g.quadraticCurveTo(2.5, 12, 5, 15);
      g.stroke();
    } else if (emo === 'sad') {
      g.moveTo(-6, 16);
      g.quadraticCurveTo(0, 10, 6, 16);
      g.stroke();
    } else if (emo === 'sleepy') {
      U.ellipse(g, 0, 14, 2.4, 3, 0);
      g.fillStyle = '#8a2f43';
      g.fill();
    } else if (emo === 'strain') {
      g.moveTo(-5, 14);
      g.lineTo(5, 14);
      g.stroke();
      // sweat drop
      g.fillStyle = 'rgba(170,215,255,0.9)';
      g.beginPath();
      g.moveTo(27, -18);
      g.quadraticCurveTo(32, -10, 27, -7);
      g.quadraticCurveTo(22, -10, 27, -18);
      g.fill();
    } else if (emo === 'dizzy') {
      g.moveTo(-6, 14);
      g.quadraticCurveTo(-3, 10, 0, 14);
      g.quadraticCurveTo(3, 18, 6, 14);
      g.stroke();
    } else {
      // little "w" smile
      g.moveTo(-6, 11);
      g.quadraticCurveTo(-3, 15, 0, 11);
      g.quadraticCurveTo(3, 15, 6, 11);
      g.stroke();
    }
  }

  // ============================================================ VISITORS
  // bird -------------------------------------------------------
  C.makeBird = function (L, item) {
    var b = {
      kind: 'bird', x: L.win.x0 + 60, y: 200, vx: 0, vy: 0, facing: 1,
      state: 'flyin', t: 0, flap: 0, item: item, emo: 'calm', emoT: 0, perchU: 0.3 + Math.random() * 0.4,
      col: U.pick([[0.45, 0.7, 0.95], [0.98, 0.7, 0.45], [0.65, 0.85, 0.55]]), blink: 0, stay: 40 + Math.random() * 20, gone: false, hopT: 2
    };
    return b;
  };
  C.drawBird = function (g, b) {
    g.save();
    g.translate(b.x, b.y);
    g.scale(b.facing * 1.6, 1.6);
    var flap = b.state === 'perch' ? Math.sin(b.t * 2) * 0.1 : Math.sin(b.flap) * 0.9;
    // tail
    g.beginPath();
    g.moveTo(-14, -6);
    g.lineTo(-30, -2);
    g.lineTo(-28, 6);
    g.closePath();
    g.fillStyle = U.css(U.shade(b.col, -0.25));
    g.fill();
    // body
    U.ellipse(g, 0, -10, 18, 15, 0);
    var gr = g.createRadialGradient(-4, -16, 2, 0, -10, 20);
    gr.addColorStop(0, U.css(U.shade(b.col, 0.35)));
    gr.addColorStop(1, U.css(U.shade(b.col, -0.15)));
    g.fillStyle = gr;
    g.fill();
    U.ellipse(g, 4, -4, 11, 9, 0);
    g.fillStyle = 'rgba(255,248,235,0.95)';
    g.fill();
    // wing
    g.save();
    g.translate(-2, -14);
    g.rotate(-flap);
    U.ellipse(g, -6, 0, 13, 7, -0.3);
    g.fillStyle = U.css(U.shade(b.col, -0.2));
    g.fill();
    g.restore();
    // head
    U.circle(g, 12, -24, 11);
    g.fillStyle = U.css(U.shade(b.col, 0.15));
    g.fill();
    // beak
    g.beginPath();
    var open = b.emo === 'joy' || b.sing > 0 ? 3 : 0;
    g.moveTo(21, -26);
    g.lineTo(29, -24 - open * 0.3);
    g.lineTo(21, -22);
    g.closePath();
    g.fillStyle = '#f2a33c';
    g.fill();
    if (open) {
      g.beginPath();
      g.moveTo(21, -22);
      g.lineTo(27, -19);
      g.lineTo(21, -20);
      g.fill();
    }
    // eye
    if (b.emo === 'joy') {
      g.strokeStyle = '#2a1a1a';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(14, -25, 3, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
    } else if (b.emo === 'surprise') {
      U.circle(g, 14, -26, 4);
      g.fillStyle = '#fff';
      g.fill();
      U.circle(g, 14.5, -26, 2.2);
      g.fillStyle = '#2a1a1a';
      g.fill();
    } else if (b.emo === 'sad') {
      U.circle(g, 14, -24, 2.3);
      g.fillStyle = '#2a1a1a';
      g.fill();
      g.strokeStyle = '#2a1a1a';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(10, -30);
      g.lineTo(17, -28);
      g.stroke();
    } else {
      U.circle(g, 14, -25, 2.6);
      g.fillStyle = '#2a1a1a';
      g.fill();
      U.circle(g, 13.2, -26, 0.9);
      g.fillStyle = '#fff';
      g.fill();
    }
    U.ellipse(g, 10, -19, 3.5, 2, 0);
    g.fillStyle = 'rgba(255,140,150,0.6)';
    g.fill();
    // feet
    g.strokeStyle = '#c98a4a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-2, 4);
    g.lineTo(-3, 9);
    g.moveTo(5, 4);
    g.lineTo(6, 9);
    g.stroke();
    g.restore();
    // item in beak
    if (b.item && b.item.place === 'visitor') N1.Items.draw(g, b.item, b.x + 34 * b.facing, b.y + 6, { sc: 0.55, rot: 0.3 * b.facing });
  };

  // cat -------------------------------------------------------
  C.makeCat = function (L, item) {
    return {
      kind: 'cat', x: L.W + 80, y: L.walkY + 40, facing: -1, state: 'walkin', t: 0, item: item,
      emo: 'calm', emoT: 0, stay: 55 + Math.random() * 20, tx: L.mx + 260 + Math.random() * 60, puff: 0, gone: false,
      col: U.pick([[0.98, 0.78, 0.5], [0.85, 0.85, 0.88], [0.96, 0.93, 0.88]]), blink: 0, pounce: 0, purr: 0, sleep: false
    };
  };
  C.drawCat = function (g, c) {
    g.save();
    g.translate(c.x, c.y);
    var s = 1.5 * (1 + c.puff * 0.12);
    U.ellipse(g, 0, 2, 44, 8, 0);
    g.fillStyle = 'rgba(60,30,10,0.22)';
    g.fill();
    g.scale(c.facing * s, s);
    var walking = c.state === 'walkin' || c.state === 'walkout' || c.state === 'walk';
    var ph = c.t * 10;
    var col = c.col, dark = U.shade(col, -0.25);
    var lie = c.sleep ? 1 : 0;
    // tail
    g.strokeStyle = U.css(col);
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-30, -24 + lie * 14);
    var tw = Math.sin(c.t * (c.emo === 'angry' ? 9 : 2.5)) * 12;
    g.bezierCurveTo(-56, -30 + lie * 20, -58 + tw, -66 + lie * 40, -44 + tw, -76 + lie * 50);
    g.stroke();
    // legs
    var legs = [[-22, 0], [-12, 0.5], [16, 0.25], [26, 0.75]];
    for (var i = 0; i < legs.length; i++) {
      var lift = walking ? Math.max(0, Math.sin(ph + legs[i][1] * 6.28)) * 6 : 0;
      if (lie) continue;
      U.rr(g, legs[i][0] - 4.5, -22 - lift, 9, 22, 4.5);
      g.fillStyle = U.css(i % 2 ? col : U.shade(col, -0.06));
      g.fill();
      U.ellipse(g, legs[i][0], -1 - lift, 6, 3.5, 0);
      g.fillStyle = U.css(U.shade(col, 0.3));
      g.fill();
    }
    // body
    U.ellipse(g, 0, -30 + lie * 14, 36, 20 - lie * 4 + c.puff * 4, 0);
    var gr = g.createRadialGradient(-8, -38, 3, 0, -28, 40);
    gr.addColorStop(0, U.css(U.shade(col, 0.3)));
    gr.addColorStop(1, U.css(dark));
    g.fillStyle = gr;
    g.fill();
    // stripes
    g.strokeStyle = U.css(U.shade(col, -0.3), 0.5);
    g.lineWidth = 3;
    for (var st = -16; st <= 16; st += 10) {
      g.beginPath();
      g.moveTo(st, -48 + lie * 14);
      g.quadraticCurveTo(st + 3, -40 + lie * 14, st, -34 + lie * 14);
      g.stroke();
    }
    if (c.puff > 0.1) {
      g.strokeStyle = U.css(U.shade(col, 0.2), c.puff);
      g.lineWidth = 1.5;
      for (var pf = 0; pf < 14; pf++) {
        var a = Math.PI + pf / 13 * Math.PI;
        g.beginPath();
        g.moveTo(Math.cos(a) * 34, -30 + Math.sin(a) * 19);
        g.lineTo(Math.cos(a) * 42, -30 + Math.sin(a) * 26);
        g.stroke();
      }
    }
    // head
    var hx = 34, hy = -50 + lie * 26;
    g.save();
    g.translate(hx, hy);
    g.rotate(c.sleep ? 0.3 : Math.sin(c.t * 1.3) * 0.06);
    for (var e = -1; e <= 1; e += 2) {
      g.save();
      var flat = c.emo === 'angry' ? 0.7 : 0;
      g.translate(e * 12, -14);
      g.rotate(e * (0.2 + flat));
      g.beginPath();
      g.moveTo(-8, 4);
      g.lineTo(0, -14);
      g.lineTo(8, 4);
      g.closePath();
      g.fillStyle = U.css(col);
      g.fill();
      g.beginPath();
      g.moveTo(-4, 2);
      g.lineTo(0, -8);
      g.lineTo(4, 2);
      g.closePath();
      g.fillStyle = 'rgba(255,170,175,0.9)';
      g.fill();
      g.restore();
    }
    U.ellipse(g, 0, 0, 21, 18, 0);
    var hg = g.createRadialGradient(-5, -6, 2, 0, 0, 22);
    hg.addColorStop(0, U.css(U.shade(col, 0.32)));
    hg.addColorStop(1, U.css(U.shade(col, -0.12)));
    g.fillStyle = hg;
    g.fill();
    // face
    var ec = '#2b2020';
    for (var ey = -1; ey <= 1; ey += 2) {
      var x = ey * 8;
      g.strokeStyle = ec;
      g.fillStyle = ec;
      g.lineWidth = 2;
      if (c.sleep || c.emo === 'sleepy') {
        g.beginPath();
        g.arc(x, -2, 4, Math.PI * 0.15, Math.PI * 0.85);
        g.stroke();
      } else if (c.emo === 'joy') {
        g.beginPath();
        g.arc(x, 0, 4, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      } else if (c.emo === 'surprise') {
        U.circle(g, x, -2, 5.5);
        g.fillStyle = '#fff';
        g.fill();
        U.circle(g, x, -2, 2.4);
        g.fillStyle = ec;
        g.fill();
      } else if (c.emo === 'angry') {
        U.ellipse(g, x, -1, 4, 2.5, 0);
        g.fill();
        g.beginPath();
        g.moveTo(x - 5, -7 - ey * 2);
        g.lineTo(x + 5, -7 + ey * 2);
        g.stroke();
      } else {
        U.ellipse(g, x, -2, 3.6, 4.6, 0);
        g.fill();
        U.circle(g, x - 1, -3.6, 1.3);
        g.fillStyle = '#fff';
        g.fill();
      }
    }
    U.ellipse(g, 0, 5, 2.8, 2, 0);
    g.fillStyle = '#e8828f';
    g.fill();
    g.strokeStyle = '#5a3030';
    g.lineWidth = 1.3;
    g.beginPath();
    if (c.emo === 'angry') {
      g.moveTo(-4, 11);
      g.lineTo(0, 9);
      g.lineTo(4, 11);
    } else {
      g.moveTo(-5, 8);
      g.quadraticCurveTo(-2.5, 11, 0, 8);
      g.quadraticCurveTo(2.5, 11, 5, 8);
    }
    g.stroke();
    g.strokeStyle = 'rgba(80,60,60,0.4)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(8, 6);
    g.lineTo(24, 3);
    g.moveTo(8, 8);
    g.lineTo(24, 10);
    g.moveTo(-8, 6);
    g.lineTo(-24, 3);
    g.moveTo(-8, 8);
    g.lineTo(-24, 10);
    g.stroke();
    for (var ch = -1; ch <= 1; ch += 2) {
      U.ellipse(g, ch * 13, 6, 4, 2.5, 0);
      g.fillStyle = 'rgba(255,140,150,0.45)';
      g.fill();
    }
    g.restore();
    g.restore();
    if (c.item && c.item.place === 'visitor') N1.Items.draw(g, c.item, c.x + 62 * c.facing * 1.15, c.y - 52, { sc: 0.6, rot: 0.2 * c.facing });
  };

  // frog -------------------------------------------------------
  C.makeFrog = function (L, item) {
    return {
      kind: 'frog', x: L.win.x0 + 100, y: L.win.bot + 4, vx: 0, vy: 0, state: 'hopin', t: 0, item: item,
      emo: 'calm', emoT: 0, stay: 45 + Math.random() * 20, gone: false, hopT: 0.6, air: false, facing: 1,
      baseY: L.walkY + 30, blink: 0, puddleHops: 0
    };
  };
  C.drawFrog = function (g, f) {
    g.save();
    g.translate(f.x, f.y);
    if (!f.air) {
      U.ellipse(g, 0, 2, 26, 6, 0);
      g.fillStyle = 'rgba(60,30,10,0.2)';
      g.fill();
    }
    var s = 1.55, st = f.air ? 1.15 : 1;
    g.scale(f.facing * s, s * st);
    var col = [0.5, 0.78, 0.42];
    // legs
    U.ellipse(g, -16, -4, 12, 7, 0.3);
    g.fillStyle = U.css(U.shade(col, -0.1));
    g.fill();
    U.ellipse(g, 16, -4, 12, 7, -0.3);
    g.fill();
    // body
    U.ellipse(g, 0, -16, 22, 17, 0);
    var gr = g.createRadialGradient(-6, -24, 2, 0, -16, 24);
    gr.addColorStop(0, U.css(U.shade(col, 0.35)));
    gr.addColorStop(1, U.css(U.shade(col, -0.15)));
    g.fillStyle = gr;
    g.fill();
    U.ellipse(g, 0, -10, 13, 9, 0);
    g.fillStyle = 'rgba(250,250,215,0.9)';
    g.fill();
    // eyes
    for (var e = -1; e <= 1; e += 2) {
      U.circle(g, e * 10, -31, 8);
      g.fillStyle = U.css(U.shade(col, 0.1));
      g.fill();
      U.circle(g, e * 10, -32, 5.6);
      g.fillStyle = '#fff';
      g.fill();
      if (f.emo === 'joy') {
        g.strokeStyle = '#222';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(e * 10, -30, 3, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      } else {
        U.circle(g, e * 10 + 1, -32 + (f.emo === 'sad' ? 1.5 : 0), f.emo === 'surprise' ? 2 : 3);
        g.fillStyle = '#222';
        g.fill();
      }
    }
    // mouth
    g.strokeStyle = '#3a5a2a';
    g.lineWidth = 1.6;
    g.beginPath();
    if (f.emo === 'sad') g.arc(0, -11, 7, Math.PI * 1.2, Math.PI * 1.8);
    else g.arc(0, -22, 9, Math.PI * 0.2, Math.PI * 0.8);
    g.stroke();
    for (var c2 = -1; c2 <= 1; c2 += 2) {
      U.ellipse(g, c2 * 15, -18, 4, 2.5, 0);
      g.fillStyle = 'rgba(255,140,150,0.55)';
      g.fill();
    }
    g.restore();
    if (f.item && f.item.place === 'visitor') N1.Items.draw(g, f.item, f.x, f.y - 72, { sc: 0.52 });
  };

  // butterflies & fireflies are tiny ambient life
  C.makeButterfly = function (x, y, target) {
    return { kind: 'fly', x: x, y: y, t: Math.random() * 6, target: target, col: U.pick([[0.85, 0.7, 1], [1, 0.8, 0.5], [0.7, 0.85, 1], [1, 0.75, 0.85]]), life: 0, max: 30 + Math.random() * 20, vx: 0, vy: 0 };
  };
  C.drawButterfly = function (g, b) {
    g.save();
    g.translate(b.x, b.y);
    var fl = Math.abs(Math.sin(b.t * 14));
    g.scale(1, 1);
    for (var s = -1; s <= 1; s += 2) {
      g.save();
      g.scale(s * (0.25 + fl * 0.75), 1);
      U.ellipse(g, 7, -4, 8, 6, -0.4);
      g.fillStyle = U.css(b.col, 0.9);
      g.fill();
      U.ellipse(g, 6, 5, 5.5, 4.5, 0.4);
      g.fillStyle = U.css(U.shade(b.col, -0.15), 0.9);
      g.fill();
      U.circle(g, 8, -5, 1.8);
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fill();
      g.restore();
    }
    U.ellipse(g, 0, 0, 1.6, 6, 0);
    g.fillStyle = '#5a4a5a';
    g.fill();
    g.restore();
  };
})();
