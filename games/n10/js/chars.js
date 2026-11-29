/* シャボン玉ライド — characters: rider, residents, cat, birds, kite kid, cloud faces (2D overlay) */
(function () {
  'use strict';
  const G = window.G, U = G.U;
  const C = (G.chars = {});
  const TAU = Math.PI * 2;

  /* ================= expression tables ================= */
  const FACE = {
    calm: { eyes: 'dot', mouth: 'smile' },
    joy: { eyes: 'happy', mouth: 'open', blush: 1 },
    laugh: { eyes: 'happy', mouth: 'grin', blush: 1 },
    surprise: { eyes: 'wide', mouth: 'o', brows: 'raised' },
    angry: { eyes: 'dot', mouth: 'pout', brows: 'down', blush: 1.6, red: 1 },
    grumpy: { eyes: 'half', mouth: 'pout', brows: 'down', blush: 1.2, red: 0.6 },
    sad: { eyes: 'sad', mouth: 'frown', brows: 'up' },
    scared: { eyes: 'wide', mouth: 'wavy', brows: 'up' },
    nervous: { eyes: 'dot', mouth: 'wavy', brows: 'up' },
    sleepy: { eyes: 'closed', mouth: 'yawn' },
    love: { eyes: 'happy', mouth: 'smile', blush: 1.4 },
    amazed: { eyes: 'sparkle', mouth: 'o', brows: 'raised', blush: 0.8 },
    curious: { eyes: 'dot', mouth: 'small', brows: 'raised' },
    dizzy: { eyes: 'dizzy', mouth: 'wavy' },
    wave: { eyes: 'dot', mouth: 'open' },
    point: { eyes: 'dot', mouth: 'o', brows: 'raised' },
    whee: { eyes: 'happy', mouth: 'open', blush: 1 },
    relief: { eyes: 'happy', mouth: 'smile', blush: 0.7 },
    hold: { eyes: 'wide', mouth: 'flat', brows: 'up' },
    clap: { eyes: 'happy', mouth: 'open', blush: 1 },
    wet: { eyes: 'half', mouth: 'wavy', brows: 'up' },
  };
  // hand targets relative to each shoulder: [outward x, down y] in body-height units
  const POSE = {
    calm: { l: [0.06, 0.25], r: [0.06, 0.25] },
    joy: { l: [0.13, -0.3], r: [0.13, -0.3], jump: 1 },
    laugh: { l: [-0.05, 0.12], r: [-0.05, 0.12], shake: 1 },
    surprise: { l: [0.22, -0.2], r: [0.22, -0.2], jolt: 1 },
    angry: { l: [0.13, 0.12], r: [0.12, -0.28], stomp: 1, fist: 1 },
    grumpy: { l: [-0.13, 0.05], r: [-0.13, 0.03], turn: 1 },
    sad: { l: [-0.03, -0.2], r: [-0.03, -0.2], droop: 1, sob: 1 },
    scared: { l: [0.06, -0.17], r: [0.06, -0.17], shiver: 1 },
    nervous: { l: [-0.07, -0.03], r: [-0.07, -0.03], shiver: 0.4 },
    sleepy: { l: [0.05, 0.22], r: [0.05, 0.22], sit: 1 },
    love: { l: [-0.07, -0.06], r: [-0.07, -0.06], sway: 1 },
    amazed: { l: [0.06, -0.18], r: [0.06, -0.18], lean: 1 },
    curious: { l: [0.06, 0.25], r: [0.02, -0.06], lean: 0.5 },
    dizzy: { l: [0.2, 0.05], r: [0.2, 0.05], wobble: 1 },
    wave: { l: [0.06, 0.25], r: [0.16, -0.3], wave: 1 },
    point: { l: [0.06, 0.25], r: [0.34, -0.12], point: 1 },
    whee: { l: [0.32, -0.02], r: [0.32, -0.02], lean: 0.6 },
    relief: { l: [-0.06, 0.06], r: [-0.06, 0.06] },
    hold: { l: [0.26, 0.04], r: [0.26, 0.04], shiver: 0.3 },
    clap: { l: [-0.07, -0.02], r: [-0.07, -0.02], clap: 1, jump: 0.4 },
    wet: { l: [0.05, 0.2], r: [0.05, 0.2], shiver: 0.8 },
  };

  /* ================= generic person drawing ================= */
  // p: {x,y,h, pal, hair, emo, t, ho (head ratio), hands:{l:[x,y],r:[x,y]}, look:[x,y], sil, umbrella, wand, kite, flip, alpha, sc}
  C.updatePose = function (p, dt) {
    const po = POSE[p.emo] || POSE.calm;
    if (!p.hands) p.hands = { l: po.l.slice(), r: po.r.slice() };
    let tl = po.l, tr = po.r;
    const t = p.t;
    if (po.wave) tr = [0.16 + Math.sin(t * 11) * 0.07, -0.3 + Math.cos(t * 11) * 0.03];
    if (po.clap) { const k = Math.sin(t * 14) > 0 ? 0 : 0.06; tl = [-0.07 + k, -0.04]; tr = [-0.07 + k, -0.04]; }
    if (po.fist) tr = [0.12 + Math.sin(t * 16) * 0.03, -0.27 + Math.sin(t * 16) * 0.04];
    if (po.point && p.pointDir) tr = [0.34 * Math.abs(Math.cos(p.pointDir)) + 0.04, -0.12 + Math.sin(p.pointDir) * 0.15];
    if (p.umbrella > 0.5) tr = [0.02, -0.22];
    if (p.wand) tr = [-0.02, -0.16];
    if (p.kiteHand) tr = [0.18, -0.2];
    const k = Math.min(1, dt * 12);
    for (let i = 0; i < 2; i++) { p.hands.l[i] += (tl[i] - p.hands.l[i]) * k; p.hands.r[i] += (tr[i] - p.hands.r[i]) * k; }
  };

  C.drawPerson = function (c, p) {
    const po = POSE[p.emo] || POSE.calm, fa = FACE[p.emo] || FACE.calm;
    const t = p.t, H = p.h;
    let bodyY = 0, tilt = 0, sq = 1, sx = 0;
    if (po.jump) { const j = Math.abs(Math.sin(t * 7)); bodyY -= j * 0.1 * po.jump; sq = 1 + (1 - j) * 0.04; }
    if (po.shake) bodyY -= Math.abs(Math.sin(t * 18)) * 0.03;
    if (po.jolt) { const e = Math.max(0, 1 - (p.emoAge || 0) * 3); bodyY -= e * 0.12; }
    if (po.stomp) { bodyY -= Math.abs(Math.sin(t * 9)) * 0.035; }
    if (po.droop) { tilt += 0.0; bodyY += 0.02; }
    if (po.sob) bodyY -= Math.abs(Math.sin(t * 6)) * 0.015;
    if (po.shiver) sx += Math.sin(t * 55) * 0.012 * po.shiver;
    if (po.sway) tilt += Math.sin(t * 3) * 0.08;
    if (po.lean) tilt += 0.08 * po.lean * (p.lookSide || 1);
    if (po.wobble) tilt += Math.sin(t * 5) * 0.12;
    if (po.turn) tilt -= 0.06;
    if (p.extraTilt) tilt += p.extraTilt;
    if (p.emo === 'calm') tilt += Math.sin(t * 1.3 + (p.seed || 0)) * 0.025;
    const sit = !!po.sit || p.sit;
    const pal = p.pal;
    const hr = p.ho || 0.22;
    c.save();
    c.globalAlpha = p.alpha == null ? 1 : p.alpha;
    c.translate(p.x + sx * H, p.y);
    if (p.flip) c.scale(-1, 1);
    const spx = p.spinX == null ? 1 : (Math.abs(p.spinX) < 0.08 ? 0.08 * Math.sign(p.spinX || 1) : p.spinX);
    c.scale(H * (p.sc || 1) * spx, H * sq * (p.sc || 1));
    c.rotate(tilt);
    c.translate(0, bodyY + (sit ? 0.14 : 0));
    c.lineCap = 'round'; c.lineJoin = 'round';
    // legs
    c.strokeStyle = pal.legs; c.lineWidth = 0.055;
    if (sit) {
      c.beginPath(); c.moveTo(-0.05, -0.2); c.lineTo(0.12, -0.17); c.lineTo(0.13, -0.08); c.stroke();
      c.beginPath(); c.moveTo(0.04, -0.2); c.lineTo(0.2, -0.17); c.lineTo(0.21, -0.08); c.stroke();
    } else {
      const st = po.stomp ? Math.sin(t * 9) * 0.05 : 0;
      c.beginPath(); c.moveTo(-0.05, -0.2); c.lineTo(-0.055, -0.02 - Math.max(0, st)); c.stroke();
      c.beginPath(); c.moveTo(0.05, -0.2); c.lineTo(0.055, -0.02 - Math.max(0, -st)); c.stroke();
      c.fillStyle = pal.shoes;
      c.beginPath(); c.ellipse(-0.062, -0.01 - Math.max(0, st), 0.045, 0.026, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(0.062, -0.01 - Math.max(0, -st), 0.045, 0.026, 0, 0, TAU); c.fill();
    }
    // umbrella shaft behind
    // body
    const shY = -0.56;
    c.fillStyle = pal.cloth;
    c.beginPath();
    c.moveTo(-0.1, shY); c.quadraticCurveTo(0, shY - 0.04, 0.1, shY);
    c.lineTo(0.19, -0.2); c.quadraticCurveTo(0, -0.14, -0.19, -0.2); c.closePath(); c.fill();
    if (pal.cloth2) { c.fillStyle = pal.cloth2; c.beginPath(); c.moveTo(-0.17, -0.25); c.lineTo(0.17, -0.25); c.lineTo(0.19, -0.2); c.quadraticCurveTo(0, -0.14, -0.19, -0.2); c.closePath(); c.fill(); }
    if (pal.rim) { c.strokeStyle = pal.rim; c.lineWidth = 0.022; c.beginPath(); c.moveTo(-0.1, shY + 0.01); c.lineTo(-0.185, -0.21); c.stroke(); }
    // arms
    const arm = (side, hnd) => {
      const sxp = side * 0.1, syp = shY + 0.03;
      const hx = sxp + side * hnd[0], hy = syp + hnd[1];
      const mx = (sxp + hx) / 2 + side * 0.06, my = (syp + hy) / 2 + 0.03;
      c.strokeStyle = pal.cloth; c.lineWidth = 0.06;
      c.beginPath(); c.moveTo(sxp, syp); c.quadraticCurveTo(mx, my, hx, hy); c.stroke();
      c.fillStyle = pal.skin; c.beginPath(); c.arc(hx, hy, 0.042, 0, TAU); c.fill();
      return [hx, hy];
    };
    const hl = arm(-1, p.hands.l), hrp = arm(1, p.hands.r);
    // held items
    if (p.wand) {
      c.strokeStyle = '#d9a35a'; c.lineWidth = 0.02;
      c.beginPath(); c.moveTo(hrp[0], hrp[1]); c.lineTo(hrp[0] - 0.05, hrp[1] - 0.12); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 0.018;
      c.beginPath(); c.arc(hrp[0] - 0.06, hrp[1] - 0.17, 0.05, 0, TAU); c.stroke();
    }
    // head
    const hy = -0.6 - hr * 0.95;
    const headTilt = (po.droop ? 0.18 : 0) + (p.headTilt || 0);
    c.save();
    c.translate(0, hy);
    c.rotate(po.droop ? 0 : Math.sin(t * 0.9 + (p.seed || 0)) * 0.04);
    c.translate(0, headTilt * 0.1);
    // hair back
    c.fillStyle = pal.hair;
    if (p.hair === 'buns') {
      c.beginPath(); c.arc(-hr * 0.95, -hr * 0.62, hr * 0.38, 0, TAU); c.fill();
      c.beginPath(); c.arc(hr * 0.95, -hr * 0.62, hr * 0.38, 0, TAU); c.fill();
    } else if (p.hair === 'bob' || p.hair === 'long') {
      c.beginPath(); c.ellipse(0, hr * 0.15, hr * 1.12, hr * (p.hair === 'long' ? 1.35 : 1.05), 0, 0, TAU); c.fill();
    } else if (p.hair === 'pony') {
      c.beginPath(); c.ellipse(hr * 1.0, hr * 0.2, hr * 0.28, hr * 0.6, -0.4 + Math.sin(t * 3) * 0.15, 0, TAU); c.fill();
    }
    // face
    c.fillStyle = pal.skin;
    c.beginPath(); c.arc(0, 0, hr, 0, TAU); c.fill();
    if (fa.red && pal.sil !== true) { c.fillStyle = 'rgba(255,90,80,' + (0.18 * fa.red) + ')'; c.beginPath(); c.arc(0, 0, hr, 0, TAU); c.fill(); }
    c.fillStyle = pal.skinSh;
    c.beginPath(); c.arc(0, 0, hr, -1.2, 1.2); c.arc(-hr * 0.25, 0, hr * 0.98, 1.05, -1.05, true); c.fill();
    if (pal.rim) { c.strokeStyle = pal.rim; c.lineWidth = hr * 0.12; c.beginPath(); c.arc(0, 0, hr * 0.97, 2.2, 3.9); c.stroke(); }
    // hair front
    c.fillStyle = pal.hair;
    if (p.hair === 'cap') {
      c.fillStyle = pal.hat || '#e66';
      c.beginPath(); c.arc(0, -hr * 0.1, hr * 1.02, Math.PI, 0); c.fill();
      c.beginPath(); c.ellipse(hr * 0.75, -hr * 0.12, hr * 0.6, hr * 0.14, 0, 0, TAU); c.fill();
    } else if (p.hair === 'kerchief') {
      c.fillStyle = pal.hat || '#c96';
      c.beginPath(); c.arc(0, -hr * 0.05, hr * 1.04, Math.PI * 1.02, -0.02); c.quadraticCurveTo(hr * 0.5, -hr * 0.2, 0, -hr * 0.25); c.quadraticCurveTo(-hr * 0.5, -hr * 0.2, -hr * 1.04, -hr * 0.03); c.fill();
    } else if (p.hair === 'bald') {
      c.beginPath(); c.ellipse(-hr * 0.85, -hr * 0.05, hr * 0.25, hr * 0.42, 0.3, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(hr * 0.85, -hr * 0.05, hr * 0.25, hr * 0.42, -0.3, 0, TAU); c.fill();
    } else {
      c.beginPath(); c.arc(0, -hr * 0.05, hr * 1.05, Math.PI * 1.02, -0.02);
      c.quadraticCurveTo(hr * 0.6, -hr * 0.55, hr * 0.15, -hr * 0.42);
      c.quadraticCurveTo(-hr * 0.3, -hr * 0.3, -hr * 1.04, -hr * 0.05); c.fill();
      if (p.hair === 'buns' && pal.rim) { c.strokeStyle = pal.rim; c.lineWidth = hr * 0.1; c.beginPath(); c.arc(0, -hr * 0.05, hr * 1.03, 3.4, 4.3); c.stroke(); }
    }
    drawFace(c, hr, fa, p, t);
    if (p.bow) {
      const bx = hr * 0.58, by = -hr * 0.92;
      c.fillStyle = p.bow;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - hr * 0.48, by - hr * 0.3); c.lineTo(bx - hr * 0.44, by + hr * 0.24); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + hr * 0.48, by - hr * 0.3); c.lineTo(bx + hr * 0.44, by + hr * 0.24); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(bx, by, hr * 0.13, 0, TAU); c.fill();
    }
    c.restore();
    // umbrella above
    if (p.umbrella > 0.02) {
      const u = U.smooth(0, 1, p.umbrella);
      c.strokeStyle = '#6b5a5a'; c.lineWidth = 0.022;
      c.beginPath(); c.moveTo(hrp[0], hrp[1]); c.lineTo(hrp[0] - 0.02, hy - hr - 0.25 * u); c.stroke();
      c.save(); c.translate(hrp[0] - 0.02, hy - hr - 0.25 * u); c.scale(u, u);
      c.fillStyle = pal.umb || '#ff8f9e';
      c.beginPath(); c.moveTo(-0.33, 0.06); c.quadraticCurveTo(-0.3, -0.24, 0, -0.26); c.quadraticCurveTo(0.3, -0.24, 0.33, 0.06);
      for (let i = 0; i < 4; i++) c.quadraticCurveTo(0.33 - (i + 0.5) * 0.165, -0.02, 0.33 - (i + 1) * 0.165, 0.06);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(-0.2, -0.1); c.quadraticCurveTo(-0.1, -0.22, 0, -0.24); c.lineTo(-0.05, -0.05); c.fill();
      c.restore();
    }
    c.restore();
    // emotion symbols (world space)
    const headX = p.x, headY = p.y + (hy + bodyY) * H * (p.sc || 1);
    drawSymbols(c, p, fa, po, headX, headY, hr * H * (p.sc || 1), t);
  };

  function drawFace(c, hr, fa, p, t) {
    const lx = (p.look ? p.look[0] : 0) * hr * 0.12, ly = (p.look ? p.look[1] : 0) * hr * 0.1;
    const ex = hr * 0.38, ey = hr * 0.08, er = hr * 0.14;
    const dark = p.pal.eye || '#2b2238';
    const blink = p.blink && fa.eyes === 'dot';
    c.lineWidth = hr * 0.11;
    c.strokeStyle = dark; c.fillStyle = dark;
    const eye = (sx) => {
      const x = sx * ex + lx, y = ey + ly;
      switch (blink ? 'closed' : fa.eyes) {
        case 'happy': c.beginPath(); c.arc(x, y + er * 0.5, er * 1.05, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); break;
        case 'closed': c.beginPath(); c.arc(x, y - er * 0.4, er * 0.95, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); break;
        case 'half':
          c.beginPath(); c.ellipse(x, y + er * 0.25, er * 0.85, er * 0.6, 0, 0, Math.PI); c.fill();
          c.beginPath(); c.moveTo(x - er, y); c.lineTo(x + er, y); c.stroke(); break;
        case 'wide':
          c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, er * 1.35, 0, TAU); c.fill();
          c.lineWidth = hr * 0.05; c.stroke(); c.fillStyle = dark;
          c.beginPath(); c.arc(x + lx * 0.5, y + ly * 0.5, er * 0.6, 0, TAU); c.fill(); c.lineWidth = hr * 0.11; break;
        case 'sad':
          c.beginPath(); c.ellipse(x, y + er * 0.2, er * 0.8, er, 0, 0, TAU); c.fill();
          c.fillStyle = 'rgba(160,210,255,0.95)'; c.beginPath(); c.ellipse(x, y + er * 1.1, er * 0.9, er * 0.45, 0, 0, Math.PI); c.fill();
          c.fillStyle = dark; break;
        case 'sparkle':
          c.beginPath(); c.ellipse(x, y, er * 1.0, er * 1.25, 0, 0, TAU); c.fill();
          c.fillStyle = '#fff';
          drawStar4(c, x - er * 0.25, y - er * 0.3, er * 0.75); c.beginPath(); c.arc(x + er * 0.35, y + er * 0.45, er * 0.22, 0, TAU); c.fill();
          c.fillStyle = dark; break;
        case 'dizzy':
          c.lineWidth = hr * 0.07; c.beginPath();
          for (let a = 0; a < 9; a += 0.4) { const rr = er * 0.12 * a; c.lineTo(x + Math.cos(a + t * 6 * sx) * rr, y + Math.sin(a + t * 6 * sx) * rr); }
          c.stroke(); c.lineWidth = hr * 0.11; break;
        default:
          c.beginPath(); c.ellipse(x, y, er * 0.82, er * 1.05, 0, 0, TAU); c.fill();
          c.fillStyle = '#fff'; c.beginPath(); c.arc(x - er * 0.28, y - er * 0.35, er * 0.32, 0, TAU); c.fill(); c.fillStyle = dark;
      }
    };
    eye(-1); eye(1);
    // brows
    if (fa.brows) {
      c.lineWidth = hr * 0.08; c.strokeStyle = p.pal.brow || dark;
      const by = ey - er * 2.0 + ly;
      for (const sx of [-1, 1]) {
        let a0 = 0, dy = 0;
        if (fa.brows === 'down') { a0 = sx * 0.45; dy = er * 0.3; }
        if (fa.brows === 'up') a0 = -sx * 0.4;
        if (fa.brows === 'raised') dy = -er * 0.55;
        const x = sx * ex + lx;
        c.beginPath(); c.moveTo(x - Math.cos(a0) * er, by + dy - Math.sin(a0) * er); c.lineTo(x + Math.cos(a0) * er, by + dy + Math.sin(a0) * er); c.stroke();
      }
    }
    // blush
    const bl = 0.35 + (fa.blush || 0) * 0.35;
    c.fillStyle = 'rgba(255,120,140,' + Math.min(0.75, bl).toFixed(2) + ')';
    c.beginPath(); c.ellipse(-hr * 0.62, hr * 0.36, hr * 0.17 * (fa.red ? 1.25 : 1), hr * 0.1, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(hr * 0.62, hr * 0.36, hr * 0.17 * (fa.red ? 1.25 : 1), hr * 0.1, 0, 0, TAU); c.fill();
    // mouth
    const my = hr * 0.45;
    c.strokeStyle = p.pal.mouth || '#5a2a32'; c.fillStyle = p.pal.mouth || '#5a2a32'; c.lineWidth = hr * 0.08;
    switch (fa.mouth) {
      case 'open':
        c.beginPath(); c.moveTo(-hr * 0.2, my - hr * 0.04); c.quadraticCurveTo(0, my + hr * 0.36, hr * 0.2, my - hr * 0.04); c.closePath(); c.fill();
        c.fillStyle = '#ff9aa8'; c.beginPath(); c.ellipse(0, my + hr * 0.12, hr * 0.09, hr * 0.05, 0, 0, TAU); c.fill(); break;
      case 'grin':
        c.beginPath(); c.moveTo(-hr * 0.28, my - hr * 0.06); c.quadraticCurveTo(0, my + hr * 0.38, hr * 0.28, my - hr * 0.06); c.closePath(); c.fill();
        c.fillStyle = '#fff'; c.fillRect(-hr * 0.2, my - hr * 0.05, hr * 0.4, hr * 0.07); break;
      case 'o': c.beginPath(); c.ellipse(0, my + hr * 0.06, hr * 0.1, hr * 0.13 + Math.sin(t * 8) * hr * 0.015, 0, 0, TAU); c.fill(); break;
      case 'small': c.beginPath(); c.ellipse(0, my + hr * 0.04, hr * 0.06, hr * 0.07, 0, 0, TAU); c.fill(); break;
      case 'yawn': { const k = 0.6 + 0.4 * Math.sin(t * 1.2); c.beginPath(); c.ellipse(0, my + hr * 0.05, hr * 0.08 * k, hr * 0.12 * k, 0, 0, TAU); c.fill(); break; }
      case 'frown': c.beginPath(); c.arc(0, my + hr * 0.22, hr * 0.17, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); break;
      case 'pout':
        c.beginPath(); c.moveTo(-hr * 0.14, my + hr * 0.06); c.quadraticCurveTo(0, my - hr * 0.08, hr * 0.14, my + hr * 0.06); c.stroke(); break;
      case 'wavy':
        c.lineWidth = hr * 0.065; c.beginPath();
        for (let i = 0; i <= 6; i++) c.lineTo(-hr * 0.2 + i * hr * 0.067, my + (i % 2 ? hr * 0.05 : -hr * 0.02));
        c.stroke(); break;
      case 'flat': c.beginPath(); c.moveTo(-hr * 0.13, my + hr * 0.04); c.lineTo(hr * 0.13, my + hr * 0.04); c.stroke(); break;
      default: c.beginPath(); c.arc(0, my - hr * 0.08, hr * 0.17, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
    }
  }
  function drawStar4(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.3 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  }
  function heart(c, x, y, s) {
    c.beginPath(); c.moveTo(x, y + s * 0.4); c.bezierCurveTo(x - s, y - s * 0.1, x - s * 0.55, y - s * 0.9, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.55, y - s * 0.9, x + s, y - s * 0.1, x, y + s * 0.4); c.fill();
  }
  C.heart = heart;
  function drawSymbols(c, p, fa, po, hx, hy, hr, t) {
    const e = p.emo;
    c.save();
    c.globalAlpha = p.alpha == null ? 1 : p.alpha;
    const sc = Math.max(hr, 5);
    if (e === 'angry' || e === 'grumpy') {
      for (let i = 0; i < 3; i++) {
        const k = ((t * 0.9 + i / 3) % 1);
        c.fillStyle = 'rgba(255,255,255,' + (0.75 * (1 - k)).toFixed(2) + ')';
        c.beginPath(); c.arc(hx + (i - 1) * sc * 0.8 + Math.sin(t * 3 + i) * sc * 0.2, hy - sc * 1.2 - k * sc * 2.2, sc * (0.25 + k * 0.35), 0, TAU); c.fill();
      }
      if (e === 'angry') {
        c.strokeStyle = '#e8505b'; c.lineWidth = sc * 0.14; c.lineCap = 'round';
        const vx = hx + sc * 1.05, vy = hy - sc * 0.9, v = sc * 0.3;
        for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { c.beginPath(); c.moveTo(vx + a * v * 0.3, vy + b * v); c.quadraticCurveTo(vx + a * v * 0.3, vy + b * v * 0.3, vx + a * v, vy + b * v * 0.3); c.stroke(); }
      }
    }
    if (e === 'love' || e === 'relief' && false) {
      for (let i = 0; i < 3; i++) {
        const k = ((t * 0.6 + i / 3) % 1);
        c.fillStyle = 'rgba(255,130,170,' + (0.9 * (1 - k)).toFixed(2) + ')';
        heart(c, hx + Math.sin(t * 2 + i * 2) * sc * 0.9, hy - sc * 1.3 - k * sc * 2.5, sc * (0.35 + k * 0.2));
      }
    }
    if (e === 'sad') {
      c.fillStyle = 'rgba(150,200,255,0.9)';
      for (let i = 0; i < 2; i++) {
        const k = ((t * 1.4 + i * 0.5) % 1);
        for (const s of [-1, 1]) {
          const x = hx + s * sc * 0.45, y = hy + sc * 0.3 + k * sc * 2.4;
          c.globalAlpha = (p.alpha == null ? 1 : p.alpha) * (1 - k);
          c.beginPath(); c.ellipse(x, y, sc * 0.1, sc * 0.16, 0, 0, TAU); c.fill();
        }
      }
      c.globalAlpha = p.alpha == null ? 1 : p.alpha;
    }
    if (e === 'nervous' || e === 'scared' || e === 'wet') {
      c.fillStyle = 'rgba(150,205,255,0.95)';
      const k = (t * 0.7) % 1;
      const x = hx + sc * 1.05, y = hy - sc * 0.3 + k * sc * 0.6;
      c.beginPath(); c.moveTo(x, y - sc * 0.35); c.quadraticCurveTo(x + sc * 0.22, y, x, y + sc * 0.12); c.quadraticCurveTo(x - sc * 0.22, y, x, y - sc * 0.35); c.fill();
    }
    if (e === 'surprise' || e === 'point' || e === 'curious') {
      c.strokeStyle = 'rgba(255,250,235,0.95)'; c.lineWidth = sc * 0.12; c.lineCap = 'round';
      const k = Math.min(1, (p.emoAge || 0) * 4);
      for (let i = -1; i <= 1; i++) {
        const a = -Math.PI / 2 + i * 0.5;
        c.beginPath(); c.moveTo(hx + Math.cos(a) * sc * 1.35, hy + Math.sin(a) * sc * 1.35); c.lineTo(hx + Math.cos(a) * sc * (1.35 + 0.6 * k), hy + Math.sin(a) * sc * (1.35 + 0.6 * k)); c.stroke();
      }
    }
    if (e === 'amazed' || e === 'joy' || e === 'clap') {
      c.fillStyle = 'rgba(255,245,200,0.95)';
      for (let i = 0; i < 3; i++) {
        const a = t * 1.5 + i * 2.1, tw = Math.max(0, Math.sin(t * 5 + i * 2));
        drawStar4(c, hx + Math.cos(a) * sc * 1.6, hy - sc * 0.3 + Math.sin(a) * sc * 1.1, sc * 0.35 * tw);
      }
    }
    if (e === 'sleepy') {
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = sc * 0.07;
      for (let i = 0; i < 3; i++) {
        const k = ((t * 0.35 + i / 3) % 1);
        c.globalAlpha = (1 - k) * (p.alpha == null ? 1 : p.alpha);
        c.beginPath(); c.arc(hx + sc * 0.9 + k * sc * 1.2 + Math.sin(t * 2 + i) * sc * 0.2, hy - sc * 1.0 - k * sc * 2.2, sc * (0.15 + k * 0.3), 0, TAU); c.stroke();
      }
    }
    if (e === 'dizzy') {
      c.fillStyle = 'rgba(255,240,170,0.95)';
      for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.09; drawStar4(c, hx + Math.cos(a) * sc * 1.2, hy - sc * 1.0 + Math.sin(a) * sc * 0.35, sc * 0.3); }
    }
    c.restore();
  }

  /* ================= rider ================= */
  const RIDER_PAL = { skin: '#f4cfb9', skinSh: 'rgba(170,110,120,0.22)', hair: '#43325a', cloth: '#5a4878', cloth2: '#4b3c66', legs: '#3d2f52', shoes: '#2f2440', rim: 'rgba(255,214,170,0.9)', eye: '#2b2238', mouth: '#7a3040', sil: true };
  const DRESS = [['#5a4878', '#4b3c66', '#f08aa8'], ['#8a4a6e', '#743d5d', '#ffd36a'], ['#3f6a86', '#345a73', '#ff9fb6'], ['#8a6a36', '#74592c', '#8fd0ff'], ['#4f7a5e', '#42664e', '#ffb0d0'], ['#6a4fa0', '#58428a', '#ffe08a']];
  C.rider = { emo: 'calm', emoT: 0, prio: 0, t: 0, emoAge: 0, hands: null, look: [0, 0], blink: false, blinkT: 2, fall: 0, seed: 1.3 };
  C.riderEmo = function (emo, dur, prio) {
    const r = C.rider;
    prio = prio || 1;
    if (r.emoT > 0 && prio < r.prio) return;
    if (r.emo !== emo) r.emoAge = 0;
    r.emo = emo; r.emoT = dur || 2; r.prio = prio;
    if (prio >= 2 || Math.random() < 0.6) G.audio.voice(emo, 'rider');
  };
  C.riderPos = function () {
    const B = G.bub;
    const hgt = Math.max(30, B.r * 0.42);
    const size = hgt * 2.4;
    const feetY = B.y + B.r * 0.86 * BBdef(Math.PI / 2) + C.rider.fall;
    return { x: B.x, y: feetY - hgt * 0.75, size, h: hgt, feetY };
  };
  function BBdef(th) { return G.bubbles.defAt(G.bub, th); }
  C.initRider = function () {
    C.riderCanvas = G.makeCanvas(320, 320);
    C.rctx = C.riderCanvas.getContext('2d');
  };
  C.updateRider = function (dt) {
    const r = C.rider, B = G.bub;
    r.t += dt; r.emoAge += dt;
    if (r.emoT > 0) { r.emoT -= dt; if (r.emoT <= 0) r.prio = 0; }
    if (r.emoT <= 0) {
      let base = 'calm';
      if (B.state === 'ok') {
        if (B.thick < 0.12) base = 'scared';
        else if (B.thick < 0.25) base = 'nervous';
        else if (G.idleT > 24) base = 'sleepy';
        else if (B.speed > 150) base = 'whee';
      }
      if (base !== r.emo) { r.emo = base; r.emoAge = 0; if (base === 'nervous' || base === 'scared') G.audio.voice(base, 'rider'); }
    }
    // look at something interesting
    const tgt = C.interest || null;
    let lx = B.vx / 200, ly = 0.2;
    if (tgt) { const dx = tgt.x - B.x, dy = tgt.y - (B.y + B.r * 0.5); const L = Math.hypot(dx, dy) || 1; lx = dx / L; ly = dy / L; }
    r.look[0] = U.damp(r.look[0], U.clamp(lx, -1, 1), 4, dt);
    r.look[1] = U.damp(r.look[1], U.clamp(ly, -1, 1), 4, dt);
    r.pointDir = Math.atan2(r.look[1], Math.abs(r.look[0]));
    r.lookSide = r.look[0] >= 0 ? 1 : -1;
    r.blinkT -= dt; r.blink = r.blinkT < 0; if (r.blinkT < -0.12) r.blinkT = U.rand(2, 5);
    // falling a bit while the bubble pops
    if (B.state === 'pop') r.fall = Math.min(r.fall + dt * 160, 40);
    else r.fall = U.damp(r.fall, 0, 3, dt);
    r.wand = B.state === 'inflate' && B.st < 1.2;
    C.updatePose(r, dt);
    // draw into the rider canvas
    const rp = C.riderPos();
    const cv = C.riderCanvas, c = C.rctx;
    const S = cv.width;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, S, S);
    const k = S / rp.size;
    c.setTransform(k, 0, 0, k, S / 2, S / 2);
    const lean = U.clamp(-B.vx / 900, -0.18, 0.18) + U.clamp(B.wob[0] * 0.6, -0.1, 0.1);
    r.extraTilt = lean;
    const dr = DRESS[(r.dressI || 0) % DRESS.length];
    RIDER_PAL.cloth = dr[0]; RIDER_PAL.cloth2 = dr[1];
    r.bounce = Math.max(0, (r.bounce || 0) - dt * 3);
    r.spin = Math.max(0, (r.spin || 0) - dt * 1.4);
    C.drawPerson(c, Object.assign(r, { x: 0, y: rp.feetY - rp.y, h: rp.h, pal: RIDER_PAL, hair: 'buns', ho: 0.21, flip: r.look[0] < -0.25, bow: dr[2], sc: 1 + 0.2 * Math.sin(Math.min(1, r.bounce) * Math.PI), spinX: r.spin > 0 ? Math.cos((1 - r.spin) * TAU * 2) : 1 }));
  };

  /* ================= residents ================= */
  const SKINS = ['#f6d2bd', '#e9b796', '#c98f6b', '#a66e4e', '#f2c9a6'];
  const HAIRS = ['#4a3426', '#2c2320', '#8a5a3a', '#d9b26a', '#a8a2a2', '#6b3b2a'];
  const CLOTH = ['#e98b7d', '#6fb5c9', '#f0c35a', '#a98ad6', '#7fbf7a', '#f2a6c2', '#5d8fd8'];
  const STYLES = ['bob', 'short', 'pony', 'cap', 'kerchief', 'bald', 'long'];
  const TALENTS = ['bubbles', 'garden', 'lamp', 'music', 'paint', 'flags', 'balloon'];
  C.residents = [];
  C.initResidents = function () {
    C.residents = [];
    const rng = U.mulberry(77);
    G.town.fg.forEach((h, i) => {
      const style = STYLES[i % STYLES.length];
      const r = {
        house: h, x: h.door.x, y: h.door.y + 1, homeX: h.door.x, h: 46 + h.s * 14, out: 0, outT: 0, state: 'in',
        emo: 'calm', emoT: 0, emoAge: 0, t: rng() * 10, seed: rng() * 6, hands: null, look: [0, -1], blinkT: rng() * 3,
        pal: { skin: SKINS[(rng() * SKINS.length) | 0], skinSh: 'rgba(150,90,90,0.18)', hair: style === 'bald' || style === 'kerchief' ? '#b8b0ac' : HAIRS[(rng() * HAIRS.length) | 0], cloth: CLOTH[i % CLOTH.length], cloth2: null, legs: '#4a3c48', shoes: '#3a2e38', rim: 'rgba(255,220,180,0.7)', hat: U.pick(['#e66a6a', '#5d8fd8', '#f0c35a', '#7fbf7a']), umb: U.pick(['#ff8f9e', '#8fc8ff', '#ffd76a', '#b9a0f0']) },
        hair: style, ho: 0.25, mood: 0, knocks: 0, wet: 0, umbrella: 0, wand: false, wandT: 0, walkX: h.door.x, holding: null,
        voice: style === 'bald' || style === 'kerchief' ? 'old' : (i % 2 ? 'res1' : 'res2'),
        talent: TALENTS[i % TALENTS.length], tal: 0,
      };
      if (i % 2 === 0) { r.state = 'out'; r.out = 1; r.outT = 40 + rng() * 40; }
      if (style === 'kerchief') r.pal.cloth2 = '#fff3e6';
      h.resident = r;
      C.residents.push(r);
    });
    // the kite kid lives in the plaza
    const f = G.town.fountain;
    C.kid = {
      x: f.x + 70, y: f.baseY + 14, homeX: f.x + 70, h: 50, emo: 'joy', emoT: 3, emoAge: 0, t: 0, seed: 2.2, hands: null, look: [0.5, -1], blinkT: 1,
      pal: { skin: '#f6d2bd', skinSh: 'rgba(150,90,90,0.18)', hair: '#6b3b2a', cloth: '#ffd36a', cloth2: '#ff8f7a', legs: '#5a4a58', shoes: '#3a2e38', rim: 'rgba(255,220,180,0.7)' },
      hair: 'pony', ho: 0.27, state: 'out', out: 1, kiteHand: true, voice: 'kid', isKid: true,
    };
  };
  C.resReact = function (r, emo, dur, sound) {
    if (!r) return;
    if (r.state !== 'out') C.callOut(r);
    if (r.emo !== emo) r.emoAge = 0;
    r.emo = emo; r.emoT = dur || 2.5;
    r.outT = Math.max(r.outT, (dur || 2.5) + 6 + G.vivid * 20);
    if (sound !== false) G.audio.voice(emo, r.voice);
  };
  C.callOut = function (r) {
    if (r.state === 'out') return;
    r.state = 'out'; r.outT = 10 + G.vivid * 25; r.out = Math.max(r.out, 0.01);
    G.audio.play('door');
  };
  C.residentNear = function (x, y, rad) {
    let best = null, bd = rad || 1e9;
    for (const r of C.residents.concat(C.kid ? [C.kid] : [])) {
      if (r.state !== 'out' || r.out < 0.5) continue;
      const d = U.dist(x, y, r.x, r.y - r.h * 0.5);
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  };
  C.updateResidents = function (dt) {
    const B = G.bub;
    const list = C.residents.concat(C.kid ? [C.kid] : []);
    for (const r of list) {
      r.t += dt; r.emoAge += dt;
      if (r.state === 'out') {
        r.out = Math.min(1, r.out + dt * 2.5);
        if (!r.isKid) {
          r.outT -= dt;
          if (r.outT <= 0 && r.emoT <= 0 && !r.holding) { r.state = 'in'; }
          // step out in front of the door, wander a little
          const target = r.walkX;
          r.x = U.damp(r.x, target, 1.5, dt);
          if (Math.random() < dt * 0.05) r.walkX = r.homeX + U.rand(-1, 1) * r.house.w * 0.6;
        }
      } else {
        if (Math.random() < dt * 0.035) { C.callOut(r); r.outT = 25 + Math.random() * 30; }
        r.out = Math.max(0, r.out - dt * 2.5);
        if (r.out <= 0) { r.x = r.homeX; r.wand = false; }
      }
      if (r.emoT > 0) { r.emoT -= dt; if (r.emoT <= 0) { r.emo = r.wet > 0 ? 'wet' : (r.state === 'out' ? (r.isKid && C.kite && C.kite.state !== 'fly' ? 'sad' : 'calm') : 'calm'); r.emoAge = 0; } }
      if (r.wet > 0) r.wet -= dt;
      // umbrella when it rains nearby
      const raining = G.world && G.world.rainOver(r.x);
      r.umbrella = U.damp(r.umbrella || 0, raining && r.state === 'out' ? 1 : 0, 3, dt);
      if (raining && r.state !== 'out' && Math.random() < dt * 0.15) { C.callOut(r); r.outT = 12; }
      // idle behaviours: watch the bubble, wave when it's close, blow bubbles when happy
      const dx = B.x - r.x, dy = B.y - (r.y - r.h);
      const L = Math.hypot(dx, dy) || 1;
      r.look = [dx / L, dy / L];
      if (r.state === 'out' && r.emoT <= 0 && !r.isKid) {
        if (L < B.r + 160 && Math.random() < dt * 0.6) { r.emo = 'wave'; r.emoT = 1.8; r.emoAge = 0; }

      }
      if (r.wand) {
        r.wandT -= dt;
        if (Math.random() < dt * 1.6) G.bubbles.addFree(r.x + r.h * 0.05, r.y - r.h * 0.95, U.rand(-15, 15), -35, U.rand(10, 16));
        if (r.wandT <= 0) r.wand = false;
      }
      r.blinkT -= dt; r.blink = r.blinkT < 0; if (r.blinkT < -0.12) r.blinkT = U.rand(2, 5);
      C.updatePose(r, dt);
    }
  };
  C.drawResidents = function (c) {
    const list = C.residents.concat(C.kid ? [C.kid] : []);
    list.sort((a, b) => a.y - b.y);
    for (const r of list) {
      if (r.out <= 0.01) continue;
      const h = r.house;
      if (h && r.out < 1) {
        // door light spill
        c.fillStyle = 'rgba(255,214,150,' + (0.6 * r.out).toFixed(2) + ')';
        c.fillRect(h.door.x - h.door.w / 2, h.door.y - h.door.h, h.door.w, h.door.h);
      }
      const pop = r.emoAge < 0.25 && (r.emo === 'joy' || r.emo === 'surprise' || r.emo === 'angry') ? 1 + (0.25 - r.emoAge) * 1.2 : 1;
      C.drawPerson(c, Object.assign(r, { alpha: r.out, sc: pop * (0.6 + 0.4 * r.out), flip: r.look[0] < -0.3 }));
    }
  };

  /* ================= cat ================= */
  C.initCat = function () {
    const hs = G.town.fg.filter((h) => h.top);
    const h = hs[Math.min(hs.length - 1, 2)] || hs[0];
    C.cat = { house: h, x: 0, y: 0, emo: 'calm', emoT: 0, t: 0, pets: 0, state: 'sit', ph: 0, color: '#e6a067' };
    C.placeCat(h);
  };
  C.placeCat = function (h) {
    const cat = C.cat;
    cat.house = h;
    const a = h.top[1], b = h.top[2];
    cat.x = (a[0] + b[0]) / 2 + (h.ridge === 'x' ? (b[0] - a[0]) * 0.25 : 0);
    cat.y = (a[1] + b[1]) / 2 + (h.ridge === 'z' ? (b[1] - a[1]) * -0.2 : 0);
    cat.s = 0.8 + h.s * 0.35;
  };
  C.catReact = function (emo, dur) {
    const cat = C.cat; if (!cat) return;
    cat.emo = emo; cat.emoT = dur || 2.5; cat.emoAge = 0;
    G.audio.voice(emo, 'cat');
  };
  C.drawCat = function (c) {
    const cat = C.cat; if (!cat) return;
    const t = (cat.t += G.dt);
    if (cat.emoT > 0) { cat.emoT -= G.dt; if (cat.emoT <= 0) cat.emo = G.phase > 0.6 && Math.random() < 0.5 ? 'sleepy' : 'calm'; }
    if (cat.wet > 0) cat.wet -= G.dt;
    const s = cat.s * 15;
    const e = cat.emo;
    const puff = e === 'angry' || e === 'surprise' ? 1.25 : 1;
    const jump = e === 'surprise' ? Math.max(0, Math.sin(Math.min(1, (cat.emoAge = (cat.emoAge || 0) + G.dt) * 3) * Math.PI)) * s * 0.8 : 0;
    c.save();
    c.translate(cat.x, cat.y - jump);
    const B = G.bub;
    const face = B.x < cat.x ? -1 : 1;
    c.scale(face, 1);
    const col = cat.wet > 0 ? '#c98a5c' : cat.color;
    // tail
    c.strokeStyle = col; c.lineWidth = s * 0.16 * puff; c.lineCap = 'round';
    const tw = e === 'angry' ? Math.sin(t * 14) * 0.3 : Math.sin(t * 2) * 0.5;
    c.beginPath(); c.moveTo(-s * 0.4, -s * 0.15); c.quadraticCurveTo(-s * 0.95, -s * (0.3 + (e === 'angry' ? 0.6 : 0)), -s * 0.75 + tw * s * 0.3, -s * (0.75 + (e === 'angry' ? 0.3 : 0))); c.stroke();
    // body
    c.fillStyle = col;
    if (e === 'sleepy') {
      c.beginPath(); c.ellipse(0, -s * 0.22, s * 0.6, s * 0.28, 0, 0, TAU); c.fill();
    } else {
      c.beginPath(); c.ellipse(-s * 0.05, -s * 0.35 * puff, s * 0.42 * puff, s * 0.4 * puff, 0, 0, TAU); c.fill();
    }
    // head
    const hy = e === 'sleepy' ? -s * 0.35 : -s * 0.85;
    const hx = e === 'sleepy' ? s * 0.35 : s * 0.12;
    c.beginPath(); c.arc(hx, hy, s * 0.3, 0, TAU); c.fill();
    const earDown = e === 'angry' ? 0.6 : e === 'sad' || cat.wet > 0 ? 0.4 : 0;
    for (const sx of [-1, 1]) {
      c.beginPath(); c.moveTo(hx + sx * s * 0.25, hy - s * 0.1); c.lineTo(hx + sx * s * (0.25 + earDown * 0.2), hy - s * (0.42 - earDown * 0.25)); c.lineTo(hx + sx * s * 0.05, hy - s * 0.26); c.fill();
    }
    c.fillStyle = 'rgba(255,220,180,0.55)'; c.beginPath(); c.arc(hx - s * 0.08, hy - s * 0.08, s * 0.12, 0, TAU); c.fill();
    // face
    c.fillStyle = '#2b2238'; c.strokeStyle = '#2b2238'; c.lineWidth = s * 0.05;
    if (e === 'sleepy' || e === 'love' || e === 'joy') {
      for (const sx of [-1, 1]) { c.beginPath(); c.arc(hx + sx * s * 0.11, hy + (e === 'sleepy' ? 0.01 : -0.02) * s, s * 0.06, e === 'sleepy' ? 0.2 : Math.PI * 1.2, e === 'sleepy' ? Math.PI - 0.2 : Math.PI * 1.8); c.stroke(); }
    } else if (e === 'surprise' || e === 'scared') {
      for (const sx of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(hx + sx * s * 0.11, hy, s * 0.08, 0, TAU); c.fill(); c.fillStyle = '#2b2238'; c.beginPath(); c.arc(hx + sx * s * 0.11, hy, s * 0.035, 0, TAU); c.fill(); }
    } else {
      for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(hx + sx * s * 0.11, hy, s * 0.04, s * (e === 'angry' ? 0.03 : 0.06), 0, 0, TAU); c.fill(); }
      if (e === 'angry') { c.beginPath(); c.moveTo(hx - s * 0.2, hy - s * 0.14); c.lineTo(hx - s * 0.05, hy - s * 0.08); c.moveTo(hx + s * 0.2, hy - s * 0.14); c.lineTo(hx + s * 0.05, hy - s * 0.08); c.stroke(); }
    }
    if (e === 'angry') { c.fillStyle = '#7a3040'; c.beginPath(); c.ellipse(hx, hy + s * 0.12, s * 0.07, s * 0.06, 0, 0, TAU); c.fill(); }
    else { c.beginPath(); c.moveTo(hx - s * 0.06, hy + s * 0.1); c.quadraticCurveTo(hx - s * 0.03, hy + s * 0.14, hx, hy + s * 0.1); c.quadraticCurveTo(hx + s * 0.03, hy + s * 0.14, hx + s * 0.06, hy + s * 0.1); c.stroke(); }
    c.restore();
    const fake = { emo: e === 'joy' ? 'love' : e, alpha: 1, emoAge: cat.emoAge || 1 };
    drawSymbols(c, fake, FACE[fake.emo] || FACE.calm, {}, cat.x + face * s * 0.12, cat.y + hy - jump, s * 0.3, t);
  };

  /* ================= birds ================= */
  C.birds = [];
  C.roofBirds = [];
  C.spawnFlock = function () {
    const fromLeft = G.wind.x >= 0;
    const n = U.randi(5, 7);
    const y0 = U.rand(140, 300);
    for (let i = 0; i < n; i++) {
      C.birds.push({
        x: fromLeft ? -40 - i * 28 : G.W + 40 + i * 28, y: y0 + (i % 2) * 22 + U.rand(-10, 10), vx: (fromLeft ? 1 : -1) * U.rand(70, 90), vy: U.rand(-5, 5),
        ph: Math.random() * 6, state: 'fly', perch: i < 3 ? (i - 1) * 0.42 : null, t: 0, emo: 'calm', emoT: 0, s: U.rand(0.9, 1.1), col: U.pick(['#6d6478', '#7a6f84', '#8a7a8c']),
      });
    }
    G.audio.play('chirp');
    G.emit('flock');
  };
  C.scareBirds = function (strength) {
    for (const b of C.birds) {
      if (b.state === 'perch' && strength > 0.3) {
        b.state = 'flee'; b.vx = U.rand(-80, 80); b.vy = -U.rand(90, 140); b.t = 0; b.emo = 'surprise'; b.emoT = 1.2;
      }
    }
    if (strength > 0.3 && C.birds.some((b) => b.state === 'flee' && b.t === 0)) G.audio.play('chirp', { v: 1 });
  };
  C.updateBirds = function (dt) {
    const B = G.bub;
    for (const b of C.birds) {
      b.t += dt; b.ph += dt * (b.state === 'perch' ? 2 : 14);
      if (b.emoT > 0) b.emoT -= dt; else b.emo = 'calm';
      if (b.state === 'fly') {
        b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(b.t * 2 + b.ph) * 10 * dt;
        if (b.perch != null && B.state === 'ok' && Math.abs(b.x - B.x) < B.r * 1.5 && b.t > 1) b.state = 'land';
      } else if (b.state === 'land') {
        const a = -Math.PI / 2 + b.perch;
        const tx = B.x + Math.cos(a) * (B.r * BBdef(a) + 6), ty = B.y + Math.sin(a) * (B.r * BBdef(a) + 6);
        b.x = U.damp(b.x, tx, 3, dt); b.y = U.damp(b.y, ty, 3, dt);
        if (U.dist(b.x, b.y, tx, ty) < 4) { b.state = 'perch'; b.t = 0; G.emit('birdLand', b); G.audio.play('chirp', { v: 0.5 }); }
      } else if (b.state === 'perch') {
        const a = -Math.PI / 2 + b.perch;
        b.x = B.x + Math.cos(a) * (B.r * BBdef(a) + 5); b.y = B.y + Math.sin(a) * (B.r * BBdef(a) + 5);
        if (B.state !== 'ok') C.scareBirds(1);
        if (Math.random() < dt * 0.15) { b.emo = 'joy'; b.emoT = 1; G.audio.play('chirp', { v: 0.3 }); }
        if (b.t > 70) { b.state = 'flee'; b.vx = U.rand(-60, 60); b.vy = -100; b.t = 0; }
      } else if (b.state === 'flee') {
        b.vy += 30 * dt; b.vx *= 0.995;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.t > 1.6 && !b.roost) {
          // settle on a roof ridge (persists)
          const h = U.pick(G.town.fg);
          if (h && h.top && C.roofBirds.length < 14) { b.roost = h; b.state = 'toRoof'; b.t = 0; b.rx = U.lerp(h.top[1][0], h.top[2][0], Math.random()); b.ry = U.lerp(h.top[1][1], h.top[2][1], 0.5) - 3; }
          else b.state = 'gone';
        }
      } else if (b.state === 'toRoof') {
        b.x = U.damp(b.x, b.rx, 1.5, dt); b.y = U.damp(b.y, b.ry, 1.5, dt);
        if (U.dist(b.x, b.y, b.rx, b.ry) < 3) { b.state = 'roof'; C.roofBirds.push(b); }
      }
    }
    U.removeIf(C.birds, (b) => b.state === 'gone' || b.state === 'roof' || (b.state === 'fly' && (b.x < -120 || b.x > G.W + 120)) || b.y < -80);
    for (const b of C.roofBirds) { b.ph += dt * 2; if (b.emoT > 0) b.emoT -= dt; else b.emo = 'calm'; }
  };
  function drawBird(c, b, perched) {
    const s = 9 * b.s;
    c.save(); c.translate(b.x, b.y);
    const dir = perched ? (G.bub.x > b.x ? 1 : -1) : (b.vx >= 0 ? 1 : -1);
    c.scale(dir, 1);
    c.fillStyle = b.col;
    if (perched) {
      const bob = Math.sin(b.ph * 2) * s * 0.06;
      c.beginPath(); c.ellipse(0, -s * 0.5 + bob, s * 0.65, s * 0.5, -0.2, 0, TAU); c.fill();
      c.beginPath(); c.arc(s * 0.5, -s * 0.95 + bob, s * 0.36, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(-s * 0.5, -s * 0.5); c.lineTo(-s * 1.1, -s * 0.75); c.lineTo(-s * 0.9, -s * 0.35); c.fill();
      c.fillStyle = 'rgba(255,214,170,0.6)'; c.beginPath(); c.ellipse(s * 0.1, -s * 0.38 + bob, s * 0.35, s * 0.22, 0, 0, TAU); c.fill();
      c.fillStyle = '#f0a050'; c.beginPath(); c.moveTo(s * 0.82, -s * 1.0 + bob); c.lineTo(s * 1.15, -s * 0.9 + bob); c.lineTo(s * 0.82, -s * 0.82 + bob); c.fill();
      c.fillStyle = '#1f1a26';
      if (b.emo === 'joy') { c.strokeStyle = '#1f1a26'; c.lineWidth = s * 0.08; c.beginPath(); c.arc(s * 0.6, -s * 0.98 + bob, s * 0.1, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      else { c.beginPath(); c.arc(s * 0.6, -s * 1.0 + bob, s * 0.08, 0, TAU); c.fill(); }
    } else {
      const f = Math.sin(b.ph);
      c.beginPath(); c.ellipse(0, 0, s * 0.6, s * 0.3, 0, 0, TAU); c.fill();
      c.beginPath(); c.arc(s * 0.55, -s * 0.12, s * 0.26, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(-s * 0.2, 0); c.quadraticCurveTo(-s * 0.1, -s * 1.1 * f, s * 0.3, -s * 0.05); c.fill();
      c.fillStyle = '#f0a050'; c.beginPath(); c.moveTo(s * 0.78, -s * 0.15); c.lineTo(s * 1.0, -s * 0.08); c.lineTo(s * 0.78, -s * 0.02); c.fill();
      c.fillStyle = b.emo === 'surprise' ? '#fff' : '#1f1a26'; c.beginPath(); c.arc(s * 0.62, -s * 0.18, s * (b.emo === 'surprise' ? 0.11 : 0.06), 0, TAU); c.fill();
    }
    c.restore();
  }
  C.drawBirds = function (c) {
    for (const b of C.roofBirds) drawBird(c, b, true);
    for (const b of C.birds) drawBird(c, b, b.state === 'perch' || b.state === 'land' && false);
  };

  /* ================= kite ================= */
  C.initKite = function () {
    const k = C.kid;
    C.kite = { x: k.x + 120, y: 640, vx: 0, vy: 0, state: 'fly', t: 0, tail: [], stuck: null, rot: 0 };
  };
  C.kiteHand = function () { const k = C.kid; return { x: k.x + k.h * 0.3, y: k.y - k.h * 0.78 }; };
  C.updateKite = function (dt) {
    const K = C.kite; if (!K) return;
    K.t += dt;
    const hand = C.kiteHand();
    const w = G.windAt(K.x, K.y);
    if (K.state === 'fly') {
      const tx = hand.x + 60 + U.clamp(G.wind.x, -40, 40) * 2.2 + Math.sin(K.t * 0.7) * 20, ty = 610 + Math.sin(K.t * 0.9) * 16;
      K.x = U.damp(K.x, tx, 1.2, dt); K.y = U.damp(K.y, ty, 1.2, dt);
    } else if (K.state === 'loose') {
      K.vx = U.damp(K.vx, w.x * 1.1, 0.6, dt); K.vy = U.damp(K.vy, -16 + Math.sin(K.t * 1.3) * 18, 0.6, dt);
      K.x += K.vx * dt; K.y += K.vy * dt;
      K.y = Math.max(60, K.y);
      if (K.x < -60) K.x = G.W + 50; if (K.x > G.W + 60) K.x = -50;
      if (K.t > 38) {
        // gets caught in a tree (a small incident that waits for a tap)
        const trees = G.town.trees.filter((t) => t.s > 0.9 && t.y < 960);
        const tr = trees.length ? U.pick(trees) : null;
        if (tr) { K.state = 'toTree'; K.stuck = tr; K.t = 0; }
      }
    } else if (K.state === 'toTree') {
      K.x = U.damp(K.x, K.stuck.x, 1.2, dt); K.y = U.damp(K.y, K.stuck.y - K.stuck.r * 0.3, 1.2, dt);
      if (U.dist(K.x, K.y, K.stuck.x, K.stuck.y - K.stuck.r * 0.3) < 6) { K.state = 'stuck'; K.stuck.kite = true; G.emit('kiteStuck', K); }
    } else if (K.state === 'stuck') {
      K.x = K.stuck.x + Math.sin(K.t * 3) * 1.5; K.y = K.stuck.y - K.stuck.r * 0.3;
    } else if (K.state === 'return') {
      K.x = U.damp(K.x, hand.x + 60, 1.6, dt); K.y = U.damp(K.y, 610, 1.6, dt);
      if (U.dist(K.x, K.y, hand.x + 60, 610) < 30) { K.state = 'fly'; G.emit('kiteBack', K); }
    }
    K.rot = U.damp(K.rot, U.clamp(w.x / 120, -0.5, 0.5) + Math.sin(K.t * 2.3) * 0.12, 3, dt);
    // tail
    K.tail.unshift([K.x, K.y + 14]);
    if (K.tail.length > 14) K.tail.length = 14;
  };
  C.drawKite = function (c) {
    const K = C.kite; if (!K) return;
    const hand = C.kiteHand();
    if (K.state === 'fly') {
      c.strokeStyle = 'rgba(255,250,240,0.7)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(hand.x, hand.y); c.quadraticCurveTo((hand.x + K.x) / 2 + 30, (hand.y + K.y) / 2 + 60, K.x, K.y + 6); c.stroke();
    } else if (K.state === 'loose') {
      c.strokeStyle = 'rgba(255,250,240,0.6)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(K.x, K.y + 6); c.quadraticCurveTo(K.x - 10, K.y + 40, K.x + Math.sin(K.t * 2) * 12, K.y + 70); c.stroke();
    }
    // tail ribbon
    c.strokeStyle = '#ff8fa3'; c.lineWidth = 2;
    c.beginPath();
    K.tail.forEach((p, i) => { const x = p[0] + Math.sin(K.t * 6 - i * 0.7) * i * 0.8, y = p[1] + i * 3; if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); });
    c.stroke();
    c.save(); c.translate(K.x, K.y); c.rotate(K.rot);
    const s = 16;
    c.beginPath(); c.moveTo(0, -s * 1.3); c.lineTo(s * 0.85, -s * 0.15); c.lineTo(0, s); c.lineTo(-s * 0.85, -s * 0.15); c.closePath();
    c.fillStyle = '#ff7f6e'; c.fill();
    c.beginPath(); c.moveTo(0, -s * 1.3); c.lineTo(s * 0.85, -s * 0.15); c.lineTo(0, -s * 0.15); c.closePath(); c.fillStyle = '#ffd36a'; c.fill();
    c.beginPath(); c.moveTo(0, -s * 0.15); c.lineTo(-s * 0.85, -s * 0.15); c.lineTo(0, s); c.closePath(); c.fillStyle = '#7fc4ff'; c.fill();
    // a smiling kite face
    c.fillStyle = '#3a2b3a';
    c.beginPath(); c.arc(-s * 0.22, -s * 0.3, s * 0.07, 0, TAU); c.arc(s * 0.22, -s * 0.3, s * 0.07, 0, TAU); c.fill();
    c.strokeStyle = '#3a2b3a'; c.lineWidth = s * 0.07;
    c.beginPath(); if (K.state === 'stuck' || K.state === 'loose') c.arc(0, s * 0.05, s * 0.15, Math.PI * 1.2, Math.PI * 1.8); else c.arc(0, -s * 0.2, s * 0.15, 0.3, Math.PI - 0.3); c.stroke();
    c.restore();
  };
  C.kiteAt = function (x, y) { const K = C.kite; return K && U.dist(x, y, K.x, K.y) < 34; };
  C.kiteBreak = function () {
    const K = C.kite;
    if (!K || K.state !== 'fly') return false;
    K.state = 'loose'; K.t = 0; K.vx = G.wind.x; K.vy = -20;
    C.resReact(C.kid, 'surprise', 1.2);
    setTimeout(() => { if (C.kite.state === 'loose') C.resReact(C.kid, 'sad', 30); }, 1300);
    G.emit('kiteLoose', K);
    return true;
  };
  C.kiteReturn = function (by) {
    const K = C.kite;
    if (!K || (K.state !== 'loose' && K.state !== 'stuck' && K.state !== 'toTree')) return false;
    if (K.stuck) { K.stuck.kite = false; K.stuck = null; }
    K.state = 'return';
    G.audio.play('chime', { i: 5 });
    G.outcome('kite:' + by);
    return true;
  };

  /* ================= faces on clouds & companions ================= */
  C.drawCloudFace = function (c, cl) {
    const f = cl.face; if (!f) return;
    f.t = (f.t || 0) + G.dt;
    if (f.emoT > 0) { f.emoT -= G.dt; if (f.emoT <= 0) f.emo = f.base; }
    const e = f.emo, fa = FACE[e] || FACE.calm;
    const x = cl.x + cl.w * 0.02, y = cl.y + cl.top * 0.42;
    const hr = cl.h * 0.48 * cl.grow;
    const p = { pal: { eye: '#2a2240', mouth: '#5a2440' }, look: [U.clamp((G.bub.x - x) / 400, -1, 1), U.clamp((G.bub.y - y) / 400, -1, 1)], blink: Math.sin(f.t * 1.3) > 0.985, emo: e };
    c.save(); c.translate(x, y + (e === 'joy' ? -Math.abs(Math.sin(f.t * 6)) * 4 : 0));
    drawFace(c, hr, fa, p, f.t);
    c.restore();
    drawSymbols(c, { emo: e, alpha: 1, emoAge: f.emoAge || 1 }, fa, {}, x, y, hr * 0.9, f.t);
  };
  C.drawCompFaces = function (c) {
    const list = G.bubbles.comps.concat(G.bubbles.held);
    const B = G.bub;
    for (const o of list) {
      const r = o.r * 0.55;
      let e = o.emo || 'calm';
      if (B.state === 'ok' && G.idleT > 30 && e === 'calm') e = 'sleepy';
      const fa = FACE[e] || FACE.calm;
      const p = { pal: { eye: 'rgba(60,50,80,0.85)', mouth: 'rgba(110,50,70,0.85)' }, look: [U.clamp((B.x - o.x) / 200, -1, 1), U.clamp((B.y - o.y) / 200, -1, 1)], blink: o.blinkT < 0, emo: e };
      c.save(); c.translate(o.x, o.y + o.r * 0.12);
      c.globalAlpha = 0.85;
      drawFace(c, r, fa, p, G.t + o.seed);
      c.restore();
    }
  };

  /* ================= scenery props: windmill, weather vane, vines ================= */
  C.drawProps = function (c) {
    const t = G.t;
    // windmill on the left hill
    const wx = G.W * 0.105, wy = 726;
    C.millAng = (C.millAng || 0) + G.dt * (0.4 + Math.hypot(G.wind.x, G.wind.y) / 18);
    c.fillStyle = 'rgb(222,204,192)';
    c.beginPath(); c.moveTo(wx - 5, wy); c.lineTo(wx + 5, wy); c.lineTo(wx + 3, wy - 22); c.lineTo(wx - 3, wy - 22); c.closePath(); c.fill();
    c.fillStyle = 'rgba(120,100,120,0.35)'; c.beginPath(); c.moveTo(wx + 1, wy); c.lineTo(wx + 5, wy); c.lineTo(wx + 3, wy - 22); c.lineTo(wx + 1, wy - 22); c.fill();
    c.fillStyle = 'rgb(140,106,108)'; c.beginPath(); c.moveTo(wx - 4.4, wy - 22); c.lineTo(wx + 4.4, wy - 22); c.lineTo(wx, wy - 27); c.fill();
    c.fillStyle = 'rgba(240,226,214,0.92)';
    for (let i = 0; i < 4; i++) {
      const a = C.millAng + i * Math.PI / 2;
      c.save(); c.translate(wx, wy - 22); c.rotate(a);
      c.fillRect(2, -1.6, 14, 3.2);
      c.restore();
    }
    // weather vanes on church spires
    if (G.town.churches) {
      const target = Math.atan2(G.wind.y, G.wind.x);
      C.vane = C.vane == null ? target : C.vane + U.wrapAng(target - C.vane) * Math.min(1, G.dt * 2);
      for (const ch of G.town.churches) {
        const sx = ch.spire.x, sy = ch.spire.y, s = ch.s * 5;
        c.strokeStyle = '#4a3c48'; c.lineWidth = Math.max(0.8, s * 0.15);
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, sy - s * 1.6); c.stroke();
        const k = Math.cos(C.vane);
        c.save(); c.translate(sx, sy - s * 1.6); c.scale(k, 1);
        c.fillStyle = '#4a3c48';
        c.beginPath(); c.moveTo(s * 1.4, 0); c.lineTo(s * 0.6, -s * 0.5); c.lineTo(s * 0.6, s * 0.5); c.closePath(); c.fill();
        c.fillRect(-s * 1.2, -s * 0.1, s * 1.9, s * 0.2);
        c.beginPath(); c.moveTo(-s * 1.2, 0); c.lineTo(-s * 1.6, -s * 0.5); c.lineTo(-s * 1.0, 0); c.lineTo(-s * 1.6, s * 0.5); c.closePath(); c.fill();
        c.restore();
      }
    }
    // vines under clouds
    for (const cl of G.sky.clouds) {
      if (!cl.vine) continue;
      for (const b of cl.vine.berries) {
        const p = G.bubbles.berryPos(cl, b);
        c.strokeStyle = 'rgba(96,128,70,0.9)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(p.ax, p.ay); c.quadraticCurveTo(p.ax + (p.x - p.ax) * 0.2 + 6, (p.ay + p.y) / 2, p.x, p.y - p.r * 0.9 - 1); c.stroke();
        if (b.len > 50) {
          const mx = (p.ax + p.x) / 2, my = (p.ay + p.y) / 2;
          c.fillStyle = 'rgba(120,160,80,0.95)';
          c.beginPath(); c.ellipse(mx + 4, my, 5, 2.4, 0.6, 0, TAU); c.fill();
        }
      }
    }
  };



  /* ================= tapping the girl in the bubble ================= */
  C.riderHit = function (x, y) {
    const B = G.bub, rp = C.riderPos();
    if (B.state === 'pop') return false;
    const cx = B.x, cy = rp.feetY - rp.h * 0.55;
    return Math.pow((x - cx) / (rp.h * 0.62), 2) + Math.pow((y - cy) / (rp.h * 0.78), 2) < 1;
  };
  C.tapRider = function () {
    const r = C.rider, B = G.bub, A = G.audio, T = G.town;
    r.tapTimes = (r.tapTimes || []).filter((tt) => G.t - tt < 4); r.tapTimes.push(G.t);
    r.bounce = 1;
    const rp = C.riderPos();
    const hx = B.x, hy = rp.feetY - rp.h * 0.8;
    for (let i = 0; i < 5; i++) G.fx.heart(hx + U.rand(-20, 20), hy - 10);
    G.fx.add({ x: hx, y: hy + rp.h * 0.25, life: 0.6, size: rp.h * 0.4, size1: rp.h * 1.6, spr: 'thinring', col: [1, 0.8, 0.9], a: 0.8, add: 0.6 });
    if (r.tapTimes.length >= 6) { C.riderEmo('grumpy', 3, 6); G.outcome('rider:grumpy'); return 'grumpy'; }
    if (r.emo === 'sleepy') { C.riderEmo('surprise', 1.2, 6); setTimeout(() => C.riderEmo('joy', 1.6, 5), 1200); G.outcome('rider:wake'); return 'wake'; }
    // first a little start of surprise, right away...
    C.riderEmo('surprise', 0.4, 6);
    A.voice('surprise', 'rider');
    const acts = ['spin', 'wave', 'jump', 'dress', 'throw', 'clap'];
    const a = acts[(r.tapN || 0) % acts.length]; r.tapN = (r.tapN || 0) + 1;
    // ...then what she does this time
    setTimeout(() => C.riderAct(a, hx, hy, rp), 380);
    G.outcome('rider:' + a);
    return a;
  };
  C.riderAct = function (a, hx, hy, rp) {
    const r = C.rider, B = G.bub, A = G.audio, T = G.town;
    if (a === 'spin') {
      r.spin = 1; C.riderEmo('whee', 1.4, 6);
      A.play('sparkle'); A.play('boing', { v: 0.3, p: 1.8 });
      for (let i = 0; i < 10; i++) { const ang = i / 10 * TAU; G.fx.add({ x: hx + Math.cos(ang) * 26, y: hy + 30, vx: Math.cos(ang) * 90, vy: Math.sin(ang) * 30, life: 0.8, size: 12, size1: 0, spr: 'spark', col: [0.85, 0.9, 1], add: 1, drag: 2 }); }
    } else if (a === 'clap') {
      C.riderEmo('clap', 2.2, 6);
      for (let i = 0; i < 4; i++) setTimeout(() => A.play('tap', { v: 0.6, p: 1.6 }), i * 160);
      for (const q of C.residents) if (q.state === 'out') C.resReact(q, 'clap', 2, false);
    } else
if (a === 'wave') {
      C.riderEmo('wave', 2.4, 6);
      // somebody in the town waves back
      let res = C.residents.filter((q) => q.state === 'out').sort((p1, p2) => Math.abs(p1.x - B.x) - Math.abs(p2.x - B.x))[0] || U.pick(C.residents);
      setTimeout(() => { C.resReact(res, 'wave', 2.6); G.fx.add({ x: hx, y: hy, life: 1.0, size: 22, spr: 'heart', a: 1, home: { x: res.x, y: res.y - res.h } }); }, 500);
      C.interest = res;
    } else if (a === 'jump') {
      C.riderEmo('joy', 1.8, 6);
      B.vy -= 160; G.bubbles.impulse(B, Math.PI / 2, 0.4);
      A.play('boing', { v: 0.8, p: 1.3 });
    } else if (a === 'dress') {
      r.dressI = ((r.dressI || 0) + 1) % DRESS.length;
      C.riderEmo('love', 2.2, 6);
      for (let i = 0; i < 14; i++) { const ang = i / 14 * TAU; G.fx.add({ x: hx + Math.cos(ang) * 30, y: hy + 20 + Math.sin(ang) * 40, vx: Math.cos(ang) * 60, vy: Math.sin(ang) * 60, life: 0.9, size: 14, size1: 0, spr: 'spark', col: [1, 0.85, 0.95], add: 1, drag: 2 }); }
      A.play('sparkle');
    } else {
      C.riderEmo('point', 1.8, 6);
      // she throws a flower down; it lands and blooms in the town
      const landY = G.world.landYFor(hx, rp.feetY);
      const kind = U.randi(0, 5);
      G.fx.add({ x: hx, y: rp.feetY - rp.h * 0.5, vx: U.rand(-40, 40), vy: -120, life: 9, size: 18, spr: 'flower' + kind, grav: 160, drag: 0.4, vr: 4, landY, fade: 0,
        onLand: (p) => { for (let i = 0; i < 4; i++) T.addFlower(p.x + U.rand(-14, 14), landY + U.rand(-4, 4), kind); A.play('grow'); G.fx.ring(p.x, landY, 26, [1, 0.9, 0.95]); const q = C.residentNear(p.x, landY, 160); if (q) C.resReact(q, 'love', 2.5); G.outcome('rider:flowerLanded'); } });
      A.play('tap', { v: 0.8 });
    }
  };

  /* ================= every resident has a talent ================= */
  const PAINTS = [[1.0, 0.72, 0.78], [0.72, 0.9, 0.82], [0.72, 0.84, 1.0], [1.0, 0.92, 0.6], [0.88, 0.76, 1.0]];
  const BALLOON = ['#ff7f8e', '#ffd36a', '#7fc4ff', '#9fe08a', '#c9a7f2', '#ffa86a'];
  C.balloons = []; C.notes = []; C.waves = [];
  C.tapResident = function (res) {
    res.taps = (res.tapT && G.t - res.tapT < 6) ? (res.taps || 0) + 1 : 1; res.tapT = G.t;
    res.emoAge = 0;
    G.fx.ring(res.x, res.y - res.h * 0.6, 34, [1, 0.95, 0.6]);
    for (let i = 0; i < 5; i++) G.fx.spark(res.x + U.rand(-15, 15), res.y - res.h * 0.9, [1, 0.95, 0.7]);
    if (res.taps >= 5) { C.resReact(res, 'grumpy', 3); G.outcome('res:grumpy'); return 'grumpy'; }
    if (res.wet > 0) { C.resReact(res, 'wet', 2); G.outcome('res:wet'); return 'wet'; }
    if (res.isKid) return C.kidTalent(res);
    return C.doTalent(res);
  };
  C.doTalent = function (r) {
    const T = G.town, A = G.audio, h = r.house;
    r.tal = (r.tal || 0) + 1;
    const n = r.tal;
    let what = r.talent;
    switch (r.talent) {
      case 'bubbles': {
        C.resReact(r, 'joy', 2.4);
        r.wand = true; r.wandT = 2.5;
        const big = n % 3 === 0;
        for (let i = 0; i < (big ? 1 : 3 + Math.min(4, n)); i++) {
          G.bubbles.addFree(r.x + U.rand(-10, 10), r.y - r.h * 0.95, U.rand(-25, 25), -U.rand(40, 70), big ? 34 : U.rand(12, 20), big ? ['light'] : []);
        }
        A.play('chime', { i: n % 8 });
        what += big ? ':big' : ':stream';
        break;
      }
      case 'garden': {
        C.resReact(r, 'joy', 2.2);
        const gx = h.x + h.w * 0.7, gy = h.y + 4;
        if (n === 1) for (let i = 0; i < 5; i++) T.addFlower(h.x + U.rand(-h.w * 0.6, h.w * 0.6), h.y + U.rand(2, 8), null, h.s * 1.5);
        else if (n === 2) T.plants.push({ x: gx, y: gy, s: h.s * 1.1, type: 'tree', grow: 0, growT: 4 });
        else if (n === 3) T.plants.push({ x: h.x - h.w * 0.7, y: gy, s: h.s * 1.1, type: 'blossom', grow: 0, growT: 4 });
        else { T.plants.push({ x: h.x + U.rand(-1, 1) * h.w, y: gy + 6, s: h.s, type: 'fruit', grow: 0, growT: 4 }); for (let i = 0; i < 3; i++) T.addFlower(h.x + U.rand(-h.w, h.w), h.y + U.rand(4, 10)); }
        for (let i = 0; i < 6; i++) G.fx.add({ x: gx, y: gy - 6, vx: U.rand(-40, 40), vy: U.rand(-60, -20), life: 1, size: 7, spr: 'leaf', grav: 120, vr: 5 });
        A.play('grow');
        what += ':' + Math.min(n, 4);
        break;
      }
      case 'lamp': {
        C.resReact(r, 'love', 2.4);
        if (n === 1) { T.lamps.push({ x: h.x - h.w * 0.6, y: h.y + 3, s: h.s }); T.lightHouse(h); }
        else if (n === 2) h.fairy = 1;
        else G.world.addItem('light', r.x, r.y - r.h, { lantern: true, vy: -20, life: 120, r: 16 });
        A.play('light');
        what += ':' + Math.min(n, 3);
        break;
      }
      case 'music': {
        C.resReact(r, 'clap', 3);
        A.melody(n);
        for (let i = 0; i < 6; i++) setTimeout(() => C.notes.push({ x: r.x + U.rand(-8, 8), y: r.y - r.h, vx: U.rand(-25, 25), vy: -40, life: 2.4, max: 2.4, col: U.pick(['#fff4c8', '#ffd0e0', '#d8f0ff']) }), i * 180);
        // birds come to listen and stay on the roof
        if (h.top && C.roofBirds.length < 18) {
          const b = { x: r.x + (Math.random() < 0.5 ? -400 : 400), y: 200, vx: 0, vy: 0, ph: 0, state: 'toRoof', t: 0, emo: 'joy', emoT: 2, s: 1, col: U.pick(['#6d6478', '#7a6f84', '#8a7a8c']), roost: h, rx: U.lerp(h.top[1][0], h.top[2][0], Math.random()), ry: U.lerp(h.top[1][1], h.top[2][1], 0.5) - 3 };
          C.birds.push(b);
        }
        for (const q of C.residents) if (q !== r && q.state === 'out' && Math.abs(q.x - r.x) < 300) C.resReact(q, 'joy', 2, false);
        break;
      }
      case 'paint': {
        C.resReact(r, 'joy', 2.4);
        h.paint = PAINTS[(n - 1) % PAINTS.length]; h.paintA = 0;
        const col = h.paint;
        for (let i = 0; i < 16; i++) G.fx.add({ x: h.x + U.rand(-h.w * 0.5, h.w * 0.5), y: h.y - h.hw * U.rand(0.2, 0.9), vx: U.rand(-60, 60), vy: U.rand(-90, -20), life: 1.2, size: 9, spr: 'dot', col, grav: 220, a: 0.95 });
        A.play('splash');
        what += ':' + ((n - 1) % PAINTS.length);
        break;
      }
      case 'flags': {
        C.resReact(r, 'clap', 2.4);
        const others = T.fg.filter((o) => o !== h && o.top).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x));
        const o = others[(n - 1) % Math.max(1, others.length)];
        if (o) T.garlands.push({ a: { x: h.top[0][0] + (o.x > h.x ? h.w + 4 : 0), y: h.top[0][1] + 2 }, b: { x: o.top[0][0] + (o.x > h.x ? 0 : o.w + 4), y: o.top[0][1] + 2 }, grow: 0, seed: Math.random() * 6 });
        if (T.garlands.length > 10) T.garlands.shift();
        A.play('sparkle');
        G.addVivid(0.01);
        break;
      }
      case 'balloon': {
        C.resReact(r, 'joy', 2.2);
        C.balloons.push({ x: r.x + r.h * 0.2, y: r.y - r.h * 0.9, vx: 0, vy: -10, col: BALLOON[(n - 1) % BALLOON.length], t: 0, ty: U.rand(90, 320), ph: Math.random() * 6, wob: 0 });
        if (C.balloons.length > 10) C.balloons[0].free = true;
        A.play('boing', { v: 0.3, p: 1.6 });
        break;
      }
    }
    G.outcome('res:' + what);
    G.emit('talent', { r, what });
    return what;
  };
  C.kidTalent = function (k) {
    const K = C.kite;
    if (K.state === 'fly') { K.loop = 1; C.resReact(k, 'laugh', 2.2); G.audio.play('boing', { v: 0.3, p: 1.7 }); G.outcome('kid:loop'); return 'kid:loop'; }
    C.resReact(k, 'sad', 3); C.interest = K; G.outcome('kid:sad'); return 'kid:sad';
  };
  C.windowWave = function (h) {
    const w = h.windows.filter((q) => !q.attic && !q.bell).sort(() => Math.random() - 0.5)[0];
    if (w) C.waves.push({ x: w.x, y: w.y, w: w.w, h: w.h, t: 0, col: U.pick(SKINS), hair: U.pick(HAIRS) });
    if (C.waves.length > 8) C.waves.shift();
  };

  C.updateExtras = function (dt) {
    C.updateCreatures(dt);
    const B = G.bub;
    for (const b of C.balloons) {
      b.t += dt;
      const w = G.windAt(b.x, b.y);
      const ty = b.free ? -200 : b.ty;
      b.vx = U.damp(b.vx, w.x * 0.45 + Math.sin(b.t * 0.7 + b.ph) * 8, 0.8, dt);
      b.vy = U.damp(b.vy, b.y > ty ? -38 : Math.sin(b.t * 1.3 + b.ph) * 6, 0.8, dt);
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < -30) b.x = G.W + 25; if (b.x > G.W + 30) b.x = -25;
      const d = U.dist(b.x, b.y, B.x, B.y), md = B.r + 18;
      if (B.state !== 'pop' && d < md) {
        const nx = (b.x - B.x) / (d || 1), ny = (b.y - B.y) / (d || 1);
        b.x = B.x + nx * md; b.y = B.y + ny * md;
        b.vx += nx * 90; b.vy += ny * 90; b.wob = 1;
        if ((b.bumpT || 0) < G.t) { b.bumpT = G.t + 0.6; G.audio.play('boing', { v: 0.25, p: 1.9 }); G.bubbles.impulse(B, Math.atan2(ny, nx), 0.1); G.outcome('balloon:bump'); }
      }
      b.wob = Math.max(0, b.wob - dt * 2);
    }
    U.removeIf(C.balloons, (b) => b.y < -150);
    for (const n of C.notes) { n.life -= dt; n.x += n.vx * dt + Math.sin(n.life * 6) * 0.6; n.y += n.vy * dt; }
    U.removeIf(C.notes, (n) => n.life <= 0);
    for (const w of C.waves) w.t += dt;
    U.removeIf(C.waves, (w) => w.t > 3.5);
    const K = C.kite;
    if (K && K.loop > 0) { K.loop = Math.max(0, K.loop - dt * 0.6); K.rot += dt * 8 * K.loop; K.y -= dt * 60 * K.loop; }
  };
  C.drawExtras = function (c) {
    const T = G.town, t = G.t;
    // bunting between houses
    for (const g of T.garlands) {
      g.grow = Math.min(1, g.grow + G.dt * 0.8);
      const mx = (g.a.x + g.b.x) / 2, my = (g.a.y + g.b.y) / 2 + Math.abs(g.b.x - g.a.x) * 0.12 + 6;
      const pt = (k) => [(1 - k) * (1 - k) * g.a.x + 2 * (1 - k) * k * mx + k * k * g.b.x, (1 - k) * (1 - k) * g.a.y + 2 * (1 - k) * k * my + k * k * g.b.y];
      c.strokeStyle = 'rgba(80,60,70,0.7)'; c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i <= 20 * g.grow; i++) { const q = pt(i / 20); if (i === 0) c.moveTo(q[0], q[1]); else c.lineTo(q[0], q[1]); }
      c.stroke();
      const nf = Math.floor(14 * g.grow);
      for (let i = 1; i <= nf; i++) {
        const q = pt(i / 15), sw = Math.sin(t * 3 + i + g.seed) * 1.5;
        c.fillStyle = BALLOON[i % BALLOON.length];
        c.beginPath(); c.moveTo(q[0] - 4, q[1]); c.lineTo(q[0] + 4, q[1]); c.lineTo(q[0] + sw, q[1] + 9); c.closePath(); c.fill();
      }
    }
    // faces waving from windows
    for (const w of C.waves) {
      const a = Math.min(1, w.t * 4) * Math.min(1, (3.5 - w.t) * 3);
      c.save(); c.globalAlpha = a;
      c.beginPath(); c.rect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h); c.clip();
      c.fillStyle = '#ffd890'; c.fillRect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h);
      const hr = w.w * 0.26;
      c.fillStyle = w.hair; c.beginPath(); c.arc(w.x, w.y + w.h * 0.12, hr * 1.1, 0, TAU); c.fill();
      c.fillStyle = w.col; c.beginPath(); c.arc(w.x, w.y + w.h * 0.16, hr, 0, TAU); c.fill();
      c.fillStyle = '#2b2238'; c.beginPath(); c.arc(w.x - hr * 0.35, w.y + w.h * 0.14, hr * 0.14, 0, TAU); c.arc(w.x + hr * 0.35, w.y + w.h * 0.14, hr * 0.14, 0, TAU); c.fill();
      c.strokeStyle = w.col; c.lineWidth = hr * 0.4; c.lineCap = 'round';
      const wa = Math.sin(w.t * 12) * 0.5;
      c.beginPath(); c.moveTo(w.x + hr * 0.8, w.y + w.h * 0.4); c.lineTo(w.x + hr * 1.4 + Math.sin(wa) * hr, w.y - w.h * 0.15); c.stroke();
      c.restore();
    }
    // balloons
    for (const b of C.balloons) {
      const s = 11, sq = 1 + Math.sin(b.t * 18) * 0.08 * b.wob;
      c.strokeStyle = 'rgba(255,250,240,0.7)'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(b.x, b.y + s * 1.2); c.quadraticCurveTo(b.x - 6 + Math.sin(b.t * 2) * 4, b.y + s * 2.4, b.x + Math.sin(b.t * 1.5) * 5, b.y + s * 3.8); c.stroke();
      c.fillStyle = b.col;
      c.beginPath(); c.ellipse(b.x, b.y, s * sq, s * 1.2 / sq, Math.sin(b.t + b.ph) * 0.1, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(b.x - 2.5, b.y + s * 1.25); c.lineTo(b.x + 2.5, b.y + s * 1.25); c.lineTo(b.x, b.y + s * 1.1); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(b.x - s * 0.35, b.y - s * 0.45, s * 0.22, s * 0.35, -0.5, 0, TAU); c.fill();
    }
    // music notes (pictures)
    for (const n of C.notes) {
      const a = Math.min(1, n.life / 0.6);
      c.save(); c.globalAlpha = a; c.fillStyle = n.col; c.strokeStyle = n.col; c.lineWidth = 2;
      c.beginPath(); c.ellipse(n.x, n.y, 4.5, 3.4, -0.4, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(n.x + 4, n.y - 1); c.lineTo(n.x + 4, n.y - 15); c.quadraticCurveTo(n.x + 10, n.y - 12, n.x + 9, n.y - 6); c.stroke();
      c.restore();
    }
  };


  /* ================= creatures & vehicles that the bursts bring to life ================= */
  C.fish = []; C.butterflies = []; C.ships = [];
  const FISHC = [['#ff9db8', '#ffd36a'], ['#8fd0ff', '#c9a7f2'], ['#ffb36a', '#ff8fa3'], ['#9fe0b0', '#8fc8ff']];
  const puddleSpot = () => {
    const ps = G.town.marks.filter((m) => m.puddle);
    const m = ps[ps.length - 1];
    return m ? { x: m.x, y: m.y } : { x: G.town.fountain.x, y: G.town.fountain.baseY };
  };
  C.addFish = function () {
    const sp = puddleSpot(), B = G.bub;
    const f = { x: sp.x, y: sp.y, t: 0, ang: Math.atan2(sp.y - B.y, sp.x - B.x), rad: B.r + U.rand(80, 140), speed: U.rand(0.25, 0.38) * (Math.random() < 0.5 ? -1 : 1), emo: 'surprise', emoT: 1.2, flip: 0, col: FISHC[C.fish.length % FISHC.length], ph: Math.random() * 6, dir: 1, bubT: 2 };
    C.fish.push(f);
    if (C.fish.length > 4) C.fish.shift();
    G.fx.splash(sp.x, sp.y, 1.4);
    G.audio.play('splash'); G.audio.play('chime', { i: 7 });
    C.interest = f;
    setTimeout(() => { f.emo = 'joy'; f.emoT = 2; }, 1200);
    return f;
  };
  C.addButterflies = function (n) {
    const sp = puddleSpot();
    for (let i = 0; i < n; i++) {
      C.butterflies.push({ x: sp.x + U.rand(-20, 20), y: sp.y - 10, t: 0, tx: U.clamp(G.bub.x + U.rand(-300, 300), 60, G.W - 60), ty: U.rand(250, 600), hue: Math.random() * 6, flap: Math.random() * 6, s: U.rand(1.4, 1.8), emoT: 0 });
    }
    if (C.butterflies.length > 14) C.butterflies.splice(0, C.butterflies.length - 14);
    G.audio.play('sparkle');
    C.interest = sp;
  };
  C.addShip = function () {
    const fromLeft = Math.random() < 0.5;
    const pal = { skin: U.pick(SKINS), skinSh: 'rgba(150,90,90,0.18)', hair: U.pick(HAIRS), cloth: U.pick(CLOTH), legs: '#4a3c48', shoes: '#3a2e38', rim: 'rgba(255,220,180,0.7)' };
    const sh = { x: fromLeft ? -60 : G.W + 60, y: U.rand(170, 300), vx: (fromLeft ? 1 : -1) * U.rand(20, 28), boost: 3, t: 0, ph: Math.random() * 6, hue: Math.random() * 6,
      who: { x: 0, y: 0, h: 30, pal, hair: U.pick(['cap', 'pony', 'bob', 'short']), ho: 0.27, emo: 'wave', emoT: 3, emoAge: 0, t: 0, seed: Math.random() * 6, hands: null, look: [0, 0], blinkT: 2 } };
    C.ships.push(sh);
    if (C.ships.length > 3) C.ships.shift();
    G.audio.play('chime', { i: 6 });
    C.interest = sh;
    return sh;
  };
  C.creatureAt = function (x, y) {
    for (const f of C.fish) if (U.dist(x, y, f.x, f.y) < 52) return { kind: 'fish', o: f };
    for (const b of C.butterflies) if (U.dist(x, y, b.x, b.y) < 36) return { kind: 'butterfly', o: b };
    for (const sh of C.ships) if (U.dist(x, y, sh.x, sh.y) < 56 || U.dist(x, y, sh.x, sh.y + 70) < 34) return { kind: 'ship', o: sh };
    return null;
  };
  C.tapCreature = function (hit) {
    const o = hit.o, A = G.audio;
    if (hit.kind === 'fish') {
      o.flip = 1; o.emo = 'laugh'; o.emoT = 1.6;
      A.play('plip', { p: 1.3 }); A.voice('laugh', 'kid');
      for (let i = 0; i < 2; i++) G.bubbles.addFree(o.x + o.dir * 24, o.y - 6, o.dir * U.rand(20, 40), -U.rand(20, 40), U.rand(16, 22));
      G.fx.ring(o.x, o.y, 40, [0.8, 0.95, 1]);
    } else if (hit.kind === 'butterfly') {
      o.tx = U.rand(G.W * 0.05, G.W * 0.95); o.ty = U.rand(120, 650); o.emoT = 1.2;
      for (let i = 0; i < 8; i++) G.fx.spark(o.x, o.y, [1, 0.85, 1]);
      A.play('sparkle');
    } else {
      o.who.emo = 'joy'; o.who.emoT = 2.5; o.who.emoAge = 0;
      A.voice('joy', 'kid'); A.play('chime', { i: 8 });
      // confetti petals fall from the basket and a flower grows where they land
      for (let i = 0; i < 10; i++) G.fx.add({ x: o.x + U.rand(-16, 16), y: o.y + 80, vx: U.rand(-40, 40), vy: U.rand(-40, 10), life: 4, size: 9, spr: 'petal', grav: 50, drag: 0.8, vr: U.rand(-4, 4) });
      const landY = G.world.landYFor(o.x, o.y + 80);
      G.fx.add({ x: o.x, y: o.y + 80, vx: o.vx * 0.3, vy: 20, life: 9, size: 16, spr: 'flower' + U.randi(0, 5), grav: 120, vr: 3, landY, fade: 0, onLand: (p) => { for (let i = 0; i < 3; i++) G.town.addFlower(p.x + U.rand(-12, 12), landY + U.rand(-3, 3)); G.fx.ring(p.x, landY, 22, [1, 0.9, 0.95]); } });
    }
    G.outcome(hit.kind + ':tap');
    return hit.kind;
  };
  C.updateCreatures = function (dt) {
    const B = G.bub;
    for (const f of C.fish) {
      f.t += dt; f.ang += f.speed * dt;
      const tx = B.x + Math.cos(f.ang) * f.rad, ty = B.y + Math.sin(f.ang) * f.rad * 0.55 + Math.sin(f.t * 1.7 + f.ph) * 14;
      const k = f.t < 1.5 ? 1.2 : 1.6;
      const ox = f.x;
      f.x = U.damp(f.x, tx, k, dt); f.y = U.damp(f.y, Math.min(ty, 940), k, dt);
      if (Math.abs(f.x - ox) > 0.05) f.dir = f.x > ox ? 1 : -1;
      f.flip = Math.max(0, f.flip - dt * 1.6);
      if (f.emoT > 0) { f.emoT -= dt; if (f.emoT <= 0) f.emo = 'calm'; }
      f.bubT -= dt;
      if (f.bubT <= 0) { f.bubT = U.rand(2, 4); G.fx.add({ x: f.x + f.dir * 22, y: f.y - 4, vx: f.dir * 10, vy: -26, life: 1.6, size: 6, spr: 'thinring', col: [1, 1, 1], a: 0.8, add: 0.4 }); }
    }
    for (const b of C.butterflies) {
      b.t += dt; b.flap += dt * (b.emoT > 0 ? 26 : 14);
      if (b.emoT > 0) b.emoT -= dt;
      if (U.dist(b.x, b.y, b.tx, b.ty) < 30 || Math.random() < dt * 0.15) { b.tx = U.clamp(B.x + U.rand(-500, 500), 40, G.W - 40); b.ty = U.rand(140, 700); }
      b.x = U.damp(b.x, b.tx, b.emoT > 0 ? 1.6 : 0.5, dt) + Math.sin(b.t * 3 + b.hue) * 0.6;
      b.y = U.damp(b.y, b.ty, b.emoT > 0 ? 1.6 : 0.5, dt) + Math.cos(b.t * 2.3 + b.hue) * 0.5;
    }
    for (const sh of C.ships) {
      sh.t += dt;
      sh.boost = Math.max(1, (sh.boost || 1) - dt * 0.3);
      sh.x += sh.vx * dt * sh.boost;
      if (sh.x > G.W + 120) sh.x = -110; if (sh.x < -120) sh.x = G.W + 110;
      // a balloon passing the big bubble: its passenger and the girl wave to each other
      if (Math.abs(sh.x - B.x) < B.r + 80 && (sh.waveT || 0) < G.t) { sh.waveT = G.t + 12; sh.who.emo = 'wave'; sh.who.emoT = 2.5; C.riderEmo('wave', 2, 2); G.outcome('ship:greet'); }
      const w = sh.who;
      w.t += dt; w.emoAge += dt;
      if (w.emoT > 0) { w.emoT -= dt; if (w.emoT <= 0) w.emo = 'calm'; }
      w.look = [B.x > sh.x ? 0.6 : -0.6, 0.2];
      C.updatePose(w, dt);
    }
  };
  C.drawCreatures = function (c) {
    const t = G.t;
    for (const sh of C.ships) {
      const y = sh.y + Math.sin(sh.t * 1.1 + sh.ph) * 6, x = sh.x, R0 = 46;
      // ropes and basket with the passenger inside
      c.strokeStyle = 'rgba(120,90,70,0.85)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x - R0 * 0.55, y + R0 * 0.82); c.lineTo(x - 13, y + 64); c.moveTo(x + R0 * 0.55, y + R0 * 0.82); c.lineTo(x + 13, y + 64); c.stroke();
      const w = sh.who;
      C.drawPerson(c, Object.assign(w, { x, y: y + 76, h: 30, flip: G.bub.x < x }));
      c.fillStyle = '#9a6a48'; c.beginPath(); c.moveTo(x - 16, y + 62); c.lineTo(x + 16, y + 62); c.lineTo(x + 13, y + 80); c.lineTo(x - 13, y + 80); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(70,45,30,0.5)'; c.lineWidth = 1;
      for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x - 15, y + 62 + i * 4.5); c.lineTo(x + 15, y + 62 + i * 4.5); c.stroke(); }
      // the envelope is a big soap bubble
      const g = c.createRadialGradient(x - R0 * 0.3, y - R0 * 0.35, R0 * 0.1, x, y, R0);
      const h = t * 0.8 + sh.hue;
      g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(0.55, 'rgba(230,220,255,0.10)');
      g.addColorStop(0.82, 'hsla(' + ((h * 40) % 360) + ',90%,75%,0.35)'); g.addColorStop(0.95, 'hsla(' + ((h * 40 + 150) % 360) + ',90%,80%,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, R0 * 0.97, 0, TAU); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(x - R0 * 0.4, y - R0 * 0.45, R0 * 0.18, R0 * 0.09, -0.6, 0, TAU); c.fill();
    }
    for (const f of C.fish) {
      c.save();
      c.translate(f.x, f.y);
      c.scale(1.55, 1.55);
      const sp = f.flip > 0 ? Math.cos((1 - f.flip) * TAU) : 1;
      c.scale(f.dir * (Math.abs(sp) < 0.1 ? 0.1 : sp), 1);
      const sw = Math.sin(t * 7 + f.ph) * 0.35;
      // flowing tail
      c.save(); c.translate(-18, 0); c.rotate(sw);
      const tg = c.createLinearGradient(-26, -14, 0, 14); tg.addColorStop(0, f.col[1]); tg.addColorStop(1, f.col[0]);
      c.globalAlpha = 0.6; c.fillStyle = tg;
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-14, -20, -30, -18, -30, -6); c.quadraticCurveTo(-22, 0, -30, 8); c.bezierCurveTo(-30, 18, -14, 20, 0, 0); c.fill();
      c.restore();
      // translucent iridescent body
      const bg = c.createRadialGradient(-4, -5, 2, 0, 0, 24);
      bg.addColorStop(0, 'rgba(255,255,255,0.8)'); bg.addColorStop(0.5, f.col[0]); bg.addColorStop(1, f.col[1]);
      c.globalAlpha = 0.92; c.fillStyle = bg;
      c.beginPath(); c.ellipse(0, 0, 22, 14, 0, 0, TAU); c.fill();
      c.globalAlpha = 0.5; c.fillStyle = f.col[1];
      c.beginPath(); c.moveTo(-4, -12); c.quadraticCurveTo(4, -24, 10, -12); c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, 22, 14, 0, -2.6, -0.4); c.stroke();
      // face
      c.fillStyle = '#2b2238';
      if (f.emo === 'laugh' || f.emo === 'joy') { c.strokeStyle = '#2b2238'; c.lineWidth = 1.8; c.beginPath(); c.arc(11, -3, 3, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
      else if (f.emo === 'surprise') { c.fillStyle = '#fff'; c.beginPath(); c.arc(11, -3, 4, 0, TAU); c.fill(); c.fillStyle = '#2b2238'; c.beginPath(); c.arc(11.5, -3, 2, 0, TAU); c.fill(); }
      else { c.beginPath(); c.arc(11, -3, 2.4, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(10.2, -4, 0.9, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(255,120,150,0.6)'; c.beginPath(); c.ellipse(8, 4, 3.2, 2, 0, 0, TAU); c.fill();
      c.fillStyle = '#7a3040';
      if (f.emo === 'surprise' || f.emo === 'laugh') { c.beginPath(); c.ellipse(19, 3, 2.2, 2.8, 0, 0, TAU); c.fill(); }
      else { c.strokeStyle = '#7a3040'; c.lineWidth = 1.4; c.beginPath(); c.arc(17, 2, 2.5, 0.2, Math.PI - 0.2); c.stroke(); }
      c.restore();
    }
    for (const b of C.butterflies) {
      const fl = Math.abs(Math.sin(b.flap)), s = 11 * b.s, h = (t * 30 + b.hue * 60) % 360;
      c.save(); c.translate(b.x, b.y);
      for (const sx of [-1, 1]) {
        c.save(); c.scale(sx * (0.25 + 0.75 * fl), 1);
        const wg = c.createLinearGradient(0, -s, s * 1.4, s);
        wg.addColorStop(0, 'hsla(' + h + ',90%,80%,0.85)'); wg.addColorStop(1, 'hsla(' + ((h + 120) % 360) + ',90%,75%,0.75)');
        c.fillStyle = wg;
        c.beginPath(); c.ellipse(s * 0.65, -s * 0.35, s * 0.7, s * 0.55, -0.5, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(s * 0.5, s * 0.35, s * 0.45, s * 0.38, 0.4, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(s * 0.65, -s * 0.35, s * 0.7, s * 0.55, -0.5, 0, TAU); c.stroke();
        c.restore();
      }
      c.fillStyle = '#4a3c58'; c.beginPath(); c.ellipse(0, 0, s * 0.12, s * 0.5, 0, 0, TAU); c.fill();
      c.restore();
    }
  };

  /* ================= reactions to what happens in the world ================= */
  C.wire = function () {
    if (C.wired) return; C.wired = true;
    const R = C.riderEmo;
    const near = (x, y, rad) => C.residents.filter((r) => r.state === 'out' && U.dist(r.x, r.y, x, y) < rad);
    G.on('bounce', (e) => {
      if (e.v > 0.5) { R('surprise', 0.8, 2); setTimeout(() => R('laugh', 1.6, 1), 800); }
      else R(Math.random() < 0.5 ? 'joy' : 'whee', 1.4, 1);
      if (e.cloud.face) G.world.cheer(e.cloud, 1);
      C.scareBirds(e.v);
    });
    G.on('roofBounce', (e) => {
      const h = e.house, r = h.resident;
      R(e.pillow ? 'laugh' : 'hold', e.pillow ? 1.6 : 0.9, 2);
      if (!e.pillow) setTimeout(() => R('joy', 1.2, 1), 900);
      if (r) {
        h.bumps = (h.bumpT && G.t - h.bumpT < 12) ? (h.bumps || 0) + 1 : 1; h.bumpT = G.t;
        C.resReact(r, e.pillow ? 'laugh' : h.bumps >= 3 ? 'angry' : e.v > 0.5 ? 'surprise' : 'wave', 2.4);
      }
      if (C.cat && C.cat.house === h) C.catReact('surprise', 1.2);
      C.scareBirds(e.v);
    });
    G.on('mainPop', (e) => {
      R('surprise', 1.4, 4);
      for (const r of near(e.x, e.y, 520)) C.resReact(r, Math.random() < 0.5 ? 'surprise' : 'scared', 1.6, Math.random() < 0.4);
      for (const c of G.bubbles.comps) { c.emo = 'surprise'; c.emoT = 1.4; }
      if (C.cat && U.dist(C.cat.x, C.cat.y, e.x, e.y) < 500) C.catReact('surprise', 1.2);
    });
    G.on('inflate', () => { G.audio.play('inflate'); });
    G.on('inflated', () => { R('laugh', 2, 3); for (const c of G.bubbles.comps) { c.emo = 'joy'; c.emoT = 1.5; } });
    G.on('compJoin', () => R(Math.random() < 0.5 ? 'joy' : 'clap', 1.5, 1));
    G.on('drink', () => R(C.rider.emo === 'nervous' || C.rider.emo === 'scared' ? 'relief' : 'joy', 1.6, 2));
    G.on('rainbow', () => {
      R('amazed', 3, 2);
      setTimeout(() => { for (const r of C.residents) if (r.state === 'out') C.resReact(r, Math.random() < 0.5 ? 'amazed' : 'clap', 3, Math.random() < 0.3); }, 400);
    });
    G.on('kiteLoose', (k) => { C.interest = k; R('point', 2.5, 2); });
    G.on('kiteStuck', (k) => { C.interest = k; C.resReact(C.kid, 'sad', 30); });
    G.on('kiteBack', () => { C.resReact(C.kid, 'joy', 4); R('clap', 2, 2); G.addVivid(0.02); });
    G.on('birdLand', () => R('love', 2, 1));
    G.on('flock', () => { C.interest = C.birds[0]; R('point', 2, 1); });
    G.on('rainCloud', (c) => { R('sad', 1.8, 2); setTimeout(() => R('point', 1.8, 1), 1900); });
    G.on('vine', (c) => { C.interest = c; R('point', 1.8, 1); });
    G.on('shootingStar', () => R('amazed', 2, 1));
    G.on('lanterns', () => R('amazed', 2.5, 1));
    G.on('dandelions', () => R('curious', 2, 1));
    G.on('fireflies', () => R('amazed', 2, 1));
    G.on('bell', () => R('curious', 1.5, 1));
    G.on('talent', (e) => { if (Math.random() < 0.6) R(e.what.indexOf('music') === 0 ? 'clap' : 'amazed', 1.6, 1); });
    G.on('cloudVisitor', () => R('point', 2, 1));
    G.on('parade', () => R('clap', 3, 2));
    G.on('freeBurst', () => { if (Math.random() < 0.5) R('laugh', 1.2, 2); });
    G.on('burstGrow', () => { if (Math.random() < 0.5) R('joy', 1, 2); });
    G.on('effect', (e) => {
      if (e.tgt === 'house' && /light|glow/.test(e.k)) R('clap', 1.6, 1);
      else if (e.tgt === 'ground' || e.tgt === 'tree') R('joy', 1.2, 1);
    });
    G.on('compPop', (c) => { if (Math.random() < 0.4) R('surprise', 0.7, 1); });
  };

  /* ================= hint hand (no text) ================= */
  C.drawHint = function (c) {
    const h = G.hint; if (!h || h.a <= 0.01) return;
    const t = h.t;
    let x, y, press = 0;
    if (h.kind === 'drag') {
      const k = (t % 2.4) / 2.4;
      const e = U.smooth(0.1, 0.8, k);
      x = U.lerp(h.x0, h.x1, e); y = U.lerp(h.y0, h.y1, e) + Math.sin(e * Math.PI) * -30;
      press = k > 0.08 && k < 0.85 ? 1 : 0;
      // trail
      c.strokeStyle = 'rgba(255,255,255,' + (0.35 * h.a).toFixed(2) + ')'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i <= 12; i++) { const ee = U.smooth(0.1, 0.8, k) * i / 12; c.lineTo(U.lerp(h.x0, h.x1, ee), U.lerp(h.y0, h.y1, ee) + Math.sin(ee * Math.PI) * -30); }
      c.stroke();
    } else {
      const k = (t % 1.4) / 1.4;
      x = h.x0; y = h.y0;
      press = k < 0.25 ? 1 : 0;
      c.strokeStyle = 'rgba(255,255,255,' + ((1 - k) * 0.8 * h.a).toFixed(2) + ')'; c.lineWidth = 4;
      c.beginPath(); c.arc(x, y, 14 + k * 40, 0, TAU); c.stroke();
    }
    c.save();
    c.globalAlpha = h.a * 0.92;
    c.translate(x + 8, y + 10 + press * 4);
    c.rotate(-0.35);
    const s = 1.25 - press * 0.1;
    c.scale(s, s);
    c.fillStyle = '#fff7f0'; c.strokeStyle = 'rgba(120,90,110,0.7)'; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-4, 0); c.lineTo(-4, -26); c.arc(0, -26, 4, Math.PI, 0); c.lineTo(4, -6);
    c.lineTo(8, -10); c.arc(11, -10, 3.4, Math.PI, 0); c.lineTo(14.4, -4);
    c.lineTo(17, -7); c.arc(20, -7, 3.2, Math.PI, 0); c.lineTo(23, 6);
    c.quadraticCurveTo(23, 26, 8, 28); c.quadraticCurveTo(-8, 28, -12, 14); c.lineTo(-16, 4); c.quadraticCurveTo(-16, -2, -10, 2); c.closePath();
    c.fill(); c.stroke();
    c.restore();
  };
})();
