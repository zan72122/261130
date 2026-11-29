/* ensemble: instrument zones, floating traces, lily pads, the growing band, creature→puddle combos, new visitors */
(function () {
  'use strict';
  const N8 = window.N8, A = N8.AUDIO, SPR = N8.SPR;
  const { clamp, lerp, rand, pick, pscale, hex } = N8;
  const panOf = (x) => (x / N8.W - 0.5) * 1.4;

  // ======================= instrument zones =======================
  // every area of water is its own instrument: scale, timbre, colour, floating trace and the creature that answers
  const ZONES = (N8.ZONES = [
    { id: 'bell', cx: 392, cy: 690, rx: 215, ry: 160, inst: 'glass', notes: [72, 74, 76, 79, 81], col: '#9a7fd8', trace: 'glint', who: 'umbrella' },
    { id: 'marimba', cx: 800, cy: 772, rx: 290, ry: 150, inst: 'wood', notes: [60, 62, 64, 67, 69], col: '#5fa85a', trace: 'duckweed', who: 'frog' },
    { id: 'bass', cx: 640, cy: 948, rx: 330, ry: 80, inst: 'deep', notes: [36, 43, 45, 48, 52], col: '#4566b8', trace: 'bubble', who: 'bubbles' },
    { id: 'kalimba', cx: 1085, cy: 820, rx: 190, ry: 125, inst: 'pluck', notes: [55, 57, 60, 62, 64], col: '#e5923a', trace: 'feather', who: 'duck' },
    { id: 'harp', cx: 175, cy: 565, rx: 175, ry: 58, inst: 'harp', notes: [67, 72, 74, 76, 79], col: '#e57aa4', trace: 'petal', who: 'robin' },
    { id: 'flute', cx: 920, cy: 507, rx: 430, ry: 62, inst: 'flute', notes: [64, 67, 69, 72, 74], col: '#35a8a0', trace: 'seed', who: 'dragonfly' },
    { id: 'chime', cx: 900, cy: 388, rx: 320, ry: 52, inst: 'chime', notes: [79, 81, 84, 86, 88], col: '#e6bf35', trace: 'glint', who: 'bird' },
  ]);
  const DROPZ = { id: 'drop', inst: 'clear', notes: [69, 72, 74, 76, 79], col: '#78b0de', trace: 'bubble', who: 'none' };
  for (const Z of ZONES.concat([DROPZ])) { Z.rgb = hex(Z.col); Z.plays = 0; Z.level = 0; Z.pads = []; Z.harm = 0; }
  N8.DROPZ = DROPZ;
  N8.zoneAt = function (x, y) {
    let best = null, bd = 1e9;
    for (const Z of ZONES) { const dx = (x - Z.cx) / Z.rx, dy = (y - Z.cy) / Z.ry, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = Z; } }
    return bd < 1.8 ? best : DROPZ;
  };
  N8.zoneById = (id) => ZONES.find((z) => z.id === id) || DROPZ;
  N8.zoneNote = function (Z, x, p) {
    if (Z === DROPZ) return N8.SCALE[p.note];
    const t = clamp((x - (Z.cx - Z.rx)) / (2 * Z.rx), 0, 0.999);
    let m = Z.notes[Math.floor(t * Z.notes.length)];
    // the size of the puddle still sets the register: a big merged lake an octave lower, a tiny one higher
    if (p.size > 0.78 && m - 12 >= 33) m -= 12; else if (p.size < 0.16 && m + 12 <= 93) m += 12;
    return m;
  };

  // ======================= floating traces =======================
  const flot = (N8.flotsam = []);
  const LIFE = { bubble: [22, 40], duckweed: [90, 150], petal: [80, 130], feather: [70, 110], seed: [50, 80], glint: [25, 45] };
  const RAIN7 = ['#d8392f', '#ec8a2c', '#f1c93a', '#3f9a52', '#2f7fc0', '#26448f', '#7b3f98'];
  N8.addFlot = function (kind, x, y, o) {
    o = o || {};
    if (flot.length > 190) flot.shift();
    const L = LIFE[kind] || [30, 50], life = rand(L[0], L[1]);
    flot.push({ kind, x, y, vx: rand(-8, 8), vy: rand(-3, 3), rot: rand(0, 6.28), spin: rand(-0.6, 0.6), life, max: life, s: pscale(y) * (o.s || rand(0.8, 1.25)), col: o.col || (kind === 'glint' ? pick(RAIN7) : null), ph: rand(0, 6.28), stuck: false });
  };
  function updateFlot(dt) {
    for (let i = flot.length - 1; i >= 0; i--) {
      const f = flot[i];
      f.life -= dt * (f.stuck ? 2.5 : 1);
      if (f.life <= 0) {
        if (f.kind === 'bubble' && !f.stuck && N8.isWater(f.x, f.y)) { N8.drop(f.x, f.y, 3.5 * f.s, 0.12); if (Math.random() < 0.25) A.bubble(0.35, rand(500, 900)); }
        flot.splice(i, 1); continue;
      }
      if (f.stuck) continue;
      const w = N8.waveAt(f.x, f.y);
      f.vx += -w.sx * 4200 * dt + (N8.weather ? N8.weather.wind * 16 : 0) * dt; f.vy += -w.sy * 2100 * dt;
      f.vx *= Math.pow(0.35, dt); f.vy *= Math.pow(0.35, dt);
      const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt * 0.5;
      if (N8.isWater(nx, ny)) { f.x = nx; f.y = ny; } else { f.vx *= -0.4; f.vy *= -0.4; if (!N8.isWater(f.x, f.y)) f.stuck = true; }
      f.rot += (f.spin + f.vx * 0.01) * dt;
    }
  }
  function drawFlot(ctx) {
    const K = N8.K, t = N8.time;
    for (const f of flot) {
      const a = clamp(f.life / f.max * 4, 0, 1) * (f.stuck ? 0.6 : 1), s = f.s;
      switch (f.kind) {
        case 'bubble': {
          const r = (3 + (f.ph % 1) * 3) * s * (1 + Math.sin(t * 2 + f.ph) * 0.05);
          ctx.fillStyle = K('#ffffff', 0.16 * a); SPR.ellipse(ctx, f.x, f.y - r * 0.6, r, r * 0.8); ctx.fill();
          ctx.strokeStyle = K('#f6fbff', 0.75 * a); ctx.lineWidth = 1; SPR.ellipse(ctx, f.x, f.y - r * 0.6, r, r * 0.8); ctx.stroke();
          ctx.fillStyle = K('#ffffff', 0.9 * a); SPR.ellipse(ctx, f.x - r * 0.35, f.y - r, r * 0.25, r * 0.2); ctx.fill();
          break;
        }
        case 'duckweed': {
          for (let k = 0; k < 4; k++) { const ang = f.rot + k * 1.7, d = (k ? 3.2 : 0) * s; ctx.fillStyle = K(k % 2 ? '#8fb04c' : '#6f9a3e', 0.9 * a); SPR.ellipse(ctx, f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d * 0.45, 2.6 * s, 1.5 * s, ang); ctx.fill(); }
          break;
        }
        case 'petal': {
          ctx.save(); ctx.translate(f.x, f.y); ctx.scale(1, 0.5); ctx.rotate(f.rot);
          ctx.fillStyle = K('#f2a7c2', 0.9 * a); SPR.ellipse(ctx, 0, 0, 5.5 * s, 3.2 * s); ctx.fill();
          ctx.fillStyle = K('#fbe1ea', 0.8 * a); SPR.ellipse(ctx, -1.2 * s, -0.6 * s, 2.4 * s, 1.2 * s); ctx.fill();
          ctx.restore(); break;
        }
        case 'feather': {
          ctx.save(); ctx.translate(f.x, f.y); ctx.scale(1, 0.55); ctx.rotate(f.rot);
          ctx.strokeStyle = K('#cfc8bd', 0.9 * a); ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.moveTo(-8 * s, 0); ctx.quadraticCurveTo(0, -2 * s, 8 * s, 0); ctx.stroke();
          ctx.fillStyle = K('#fbf8f2', 0.85 * a); ctx.beginPath(); ctx.moveTo(-6 * s, 0); ctx.quadraticCurveTo(0, -6 * s, 7 * s, -0.5 * s); ctx.quadraticCurveTo(0, 3.5 * s, -6 * s, 0); ctx.fill();
          ctx.restore(); break;
        }
        case 'seed': {
          ctx.strokeStyle = K('#ffffff', 0.75 * a); ctx.lineWidth = 0.7;
          for (let k = 0; k < 8; k++) { const ang = f.rot + k * 0.785; ctx.beginPath(); ctx.moveTo(f.x, f.y - 2 * s); ctx.lineTo(f.x + Math.cos(ang) * 4 * s, f.y - 2 * s + Math.sin(ang) * 2.4 * s); ctx.stroke(); }
          ctx.fillStyle = K('#8c7a5a', 0.8 * a); SPR.ellipse(ctx, f.x, f.y - 2 * s, 0.9 * s, 0.9 * s); ctx.fill();
          break;
        }
        case 'glint': {
          const tw = 0.6 + 0.4 * Math.sin(t * 3 + f.ph);
          ctx.fillStyle = K(f.col || '#f3d36a', 0.55 * a * tw); SPR.ellipse(ctx, f.x, f.y, 3.4 * s, 1.5 * s); ctx.fill();
          SPR.sparkle(ctx, f.x, f.y - 1, 0.45 * s * tw, '#fffbe8', 0.8 * a * tw);
          break;
        }
      }
    }
  }
  N8.drawFlot = drawFlot;

  // ======================= lily pads (grow where you keep playing) =======================
  const pads = (N8.pads = []);
  class Pad {
    constructor(x, y, Z) { this.type = 'pad'; this.x = x; this.y = y; this.zone = Z.id; this.s = pscale(y) * rand(1.0, 1.25); this.grow = 0; this.flower = 0; this.wantFlower = false; this.rot = rand(-0.4, 0.4); this.notch = rand(0, 6.28); this.ph = rand(0, 6); this.col = pick(['#f3b4c8', '#f7f1f4', '#f0a0bb']); this.alive = true; }
    update(dt) {
      this.grow = Math.min(1, this.grow + dt / 2.5);
      if (this.wantFlower) this.flower = Math.min(1, this.flower + dt / 3);
      const w = N8.waveAt(this.x, this.y); this.bob = w.h * 30;
    }
    draw(ctx) {
      const s = this.s * (0.2 + 0.8 * this.grow), K = N8.K, y = this.y + (this.bob || 0) * 0.5;
      if (s < 0.05) return;
      ctx.save(); ctx.translate(this.x, y); ctx.scale(1, 0.42); ctx.rotate(this.rot);
      const R = 34 * s;
      ctx.fillStyle = K('#6e9a45', 0.95);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, this.notch + 0.35, this.notch + Math.PI * 2 - 0.05); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = K('#45662c', 0.7); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = K('#93bd5f', 0.55); SPR.ellipse(ctx, -R * 0.25, -R * 0.25, R * 0.55, R * 0.45); ctx.fill();
      ctx.strokeStyle = K('#567a36', 0.55); ctx.lineWidth = 1.2;
      for (let k = 0; k < 7; k++) { const a = this.notch + 0.6 + k * 0.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92); ctx.stroke(); }
      ctx.restore();
      if (this.flower > 0.02) {
        const f = this.flower, fs = this.s * f * 1.35, cx = this.x + 8 * this.s, cy = y - 6 * fs;
        for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 7; k++) {
          const a = k / 7 * Math.PI * 2 + ring * 0.45, r = (ring ? 4 : 7) * fs;
          ctx.fillStyle = K(ring ? '#fbeef3' : this.col, 0.95);
          ctx.save(); ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.45 - (ring ? 3 : 1) * fs); ctx.rotate(a + Math.PI / 2); SPR.ellipse(ctx, 0, 0, 2.6 * fs, (ring ? 5 : 6.5) * fs); ctx.fill(); ctx.restore();
        }
        ctx.fillStyle = K('#f3cd48'); SPR.ellipse(ctx, cx, cy - 3 * fs, 2.8 * fs, 2 * fs); ctx.fill();
      }
    }
    drawRefl(ctx) { if (this.flower > 0.3) { ctx.save(); ctx.translate(0, 2 * this.y); ctx.scale(1, -1); ctx.globalAlpha = 0.7; this.draw(ctx); ctx.restore(); } }
  }
  N8.padNear = function (x, y, r) { let best = null, bd = r || 30; for (const p of pads) { const d = Math.hypot(p.x - x, (p.y - y) * 1.6); if (d < bd && !p.frog) { bd = d; best = p; } } return best; };
  function growPad(Z, x, y) {
    let sp = null;
    for (let i = 0; i < 40 && !sp; i++) {
      const px = x + rand(-90, 90), py = y + rand(-30, 30);
      if (N8.depthAt(px, py) > N8.WTH * 2.2 && !pads.some((p) => Math.hypot(p.x - px, (p.y - py) * 1.6) < 55)) sp = [px, py];
    }
    if (!sp) { const p = N8.puddleAt(x, y); sp = p ? N8.waterSpot(p) : null; }
    if (!sp) return null;
    const pad = new Pad(sp[0], sp[1], Z); pads.push(pad); Z.pads.push(pad);
    N8.drop(sp[0], sp[1], 10 * pscale(sp[1]), 0.4, 0.05);
    return pad;
  }
  N8.growPad = growPad;

  // ======================= per-zone growth (accumulates for the whole session) =======================
  const TH = [5, 12, 22, 36];
  function zoneProgress(Z, x, y) {
    Z.plays++;
    while (Z.level < TH.length && Z.plays >= TH[Z.level]) { Z.level++; levelUp(Z, x, y); }
  }
  function levelUp(Z, x, y) {
    const L = Z.level;
    A.chime(Z.notes.slice(0, 4).map((m) => Math.min(96, m + (m < 60 ? 24 : 12))), 0.11, 0.8, true);
    for (let i = 0; i < 8; i++) N8.icon('sparkle', x + Math.cos(i / 8 * 6.28) * 50, y + Math.sin(i / 8 * 6.28) * 18, { s: 1.1, life: 1.4, col: Z.col, vy: -12 });
    N8.addTint(x, y, 90, Z.rgb, 0.4);
    if (L === 1) growPad(Z, x, y);
    if (L === 2) { const p = Z.pads[0] || growPad(Z, x, y); if (p) p.wantFlower = true; callResident(Z, x, y); }
    if (L === 3) { growPad(Z, x, y); Z.harm = Z.inst === 'deep' ? 7 : 4; }
    if (L === 4) { const p = growPad(Z, x, y); if (p) p.wantFlower = true; for (let i = 0; i < 3; i++) N8.later(i * 0.4, () => N8.bloomNear && N8.bloomNear(x + rand(-120, 120), y)); }
    N8.discover('zone:' + Z.id + ':' + L);
  }
  // the creature that "belongs" to a zone comes to live there
  function callResident(Z, x, y) {
    const has = (t) => N8.actors.some((a) => a.type === t && a.alive !== false);
    switch (Z.who) {
      case 'frog': case 'none': { const f = N8.actors.find((a) => a.type === 'frog' && a.state !== 'held'); if (f) sendTo(f, x, y, Z, true); else N8.runEvent('frogArrive'); break; }
      case 'duck': if (!has('ducks')) N8.runEvent('ducks'); else { const fam = N8.actors.find((a) => a.type === 'ducks'); fam.seekPoint = { x, y, t: 12 }; } break;
      case 'robin': if (!has('robin')) N8.actors.push(new N8.Robin()); break;
      case 'dragonfly': if (!has('dragonfly')) N8.actors.push(new N8.Dragonfly()); break;
      case 'umbrella': for (let i = 0; i < 2; i++) N8.actors.push(new Butterfly()); break;
      case 'bubbles': if (!has('strider')) N8.actors.push(new Strider(x, y)); break;
      case 'bird': N8.actors.push(new Flock()); break;
    }
  }

  // the signature answer of each zone when you tap it
  function zoneReact(Z, x, y, m) {
    const near = (t, r) => { let best = null, bd = r; for (const a of N8.actors) { if (a.type === 'ducks') { for (const k of a.members()) { const d = Math.hypot(k.x - x, k.y - y); if (t === 'duckling' && k.baby && d < bd) { bd = d; best = k; } } continue; } if (a.type !== t || a.alive === false) continue; const d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = a; } } return best; };
    let react = 'none';
    switch (Z.who) {
      case 'umbrella': {
        const U = N8.umb; U.spinV += 0.35;
        for (let i = 0; i < 5; i++) { const p = SPR.umbRim(U, rand(0, 6.28)); N8.spawnDrop(p[0], Math.max(p[1], U.baseY - 6), rand(-20, 20), rand(20, 70), rand(40, 110), 2.2, { z: Math.max(0, U.baseY - p[1]) * 0.5 + 8, quiet: true }); }
        N8.icon('sparkle', U.tip[0], U.tip[1], { s: 1, col: '#fff3c0', life: 1 }); react = 'umbrellaDrops'; break;
      }
      case 'frog': {
        const f = near('frog', 420);
        if (f && f.state !== 'held' && f.state !== 'air') { f.singT = 0.45; f.setEmo('sing', 1); f.headBob = 1; N8.later(0.16, () => A.croak(m - 12, 'sing', panOf(f.x))); if (f.state === 'swim' && Math.random() < 0.5) f.jumpTo(f.x + f.dir * 25, f.y + rand(-5, 5), 80, 0.7); react = 'frogEcho'; }
        else react = 'frogAway';
        break;
      }
      case 'bubbles': {
        for (let i = 0; i < 4; i++) N8.later(0.15 + i * 0.22, () => { N8.addFlot('bubble', x + rand(-40, 40), y + rand(-10, 10), { s: rand(1.2, 1.8) }); A.bubble(0.5, 200 + i * 60); });
        const s = near('strider', 400); if (s) { s.tx = x; s.ty = y; s.strokeT = 0; react = 'striderComes'; } else react = 'deepBubbles';
        break;
      }
      case 'duck': {
        const k = near('duckling', 460);
        if (k) { k.setEmo('happy', 1.2); k.flap = 1; N8.later(0.25, () => A.peep(0.7, clamp(N8.mtof(m + 12) / 1250, 0.7, 1.6), panOf(k.x))); react = 'ducklingAnswer'; }
        else { N8.later(0.3, () => N8.addFlot('feather', x + rand(-30, 30), y + rand(-8, 8))); react = 'featherFalls'; }
        break;
      }
      case 'robin': {
        const r = near('robin', 900);
        if (r && !r.fly) { r.sing(); react = 'robinSings'; } else { N8.later(0.25, () => A.chirp([m, m + 2, m + 5].map((v) => v - 12), panOf(x))); react = 'hiddenBird'; }
        for (let i = 0; i < 2; i++) N8.addFlot('petal', x + rand(-40, 40), y + rand(-10, 10));
        break;
      }
      case 'dragonfly': {
        const d = near('dragonfly', 900); if (d) { d.tx = x; d.ty = y; d.focus = 5; react = 'dragonflyComes'; } else react = 'seeds';
        break;
      }
      case 'bird': { N8.later(0.2, () => A.chirp([m - 12, m - 10, m - 7], panOf(x))); react = 'farBirds'; break; }
      default: react = 'plink';
    }
    return react;
  }

  // ======================= the growing band =======================
  const ens = (N8.ens = { level: 0, zones: new Set(), notes: 0, lastT: -99, phrase: [], unlocked: new Set(), members: new Set(), joins: [] });
  const SECTION = ['', 'frogs', 'ducks', 'birds', 'umbrella', 'tutti'];
  function join(L, x, y) {
    ens.unlocked.add(L); ens.joins.push([Math.round(N8.time), SECTION[L]]);
    const has = (t) => N8.actors.some((a) => a.type === t && a.alive !== false);
    if (L === 1) { const fs = N8.actors.filter((a) => a.type === 'frog' && a.state !== 'held'); if (!fs.length) N8.runEvent('frogArrive'); for (const f of fs.slice(0, 2)) { f.setEmo('joy', 2); f.gest('up', 1.2); if (f.state === 'sleep') f.state = 'sit'; } }
    if (L === 2) { if (!has('ducks')) N8.runEvent('ducks'); else { const fam = N8.actors.find((a) => a.type === 'ducks'); fam.seekPoint = { x, y, t: 10 }; fam.kids.forEach((k, i) => N8.later(0.2 + i * 0.15, () => { k.flap = 1; A.peep(0.7, 1 + i * 0.1, panOf(k.x)); })); } }
    if (L === 3) { if (!has('robin')) N8.actors.push(new N8.Robin()); N8.actors.push(new Flock()); }
    if (L === 4) { N8.umb.spinV += 1.2; for (let i = 0; i < 2; i++) N8.actors.push(new Butterfly()); A.chime([79, 84, 88], 0.12, 0.7, true); }
    if (L === 5) { const f = N8.actors.find((a) => a.type === 'frog' && a.state !== 'held'); if (f) { f.gest('conduct', 5); f.setEmo('happy', 5); } N8.cheerAll('joy'); if (N8.U) N8.U.flash = 1; A.hum([48, 55, 60, 64], 3.5); for (const w of N8.GEO.windows) if (Math.random() < 0.25) N8.lights.add(w); }
    N8.discover('band:' + SECTION[L]);
  }
  function accompany(m, x, y) {
    const L = ens.level;
    if (L >= 1) {
      const f = N8.actors.filter((a) => a.type === 'frog' && a.state !== 'held').sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      if (f) N8.later(0.14, () => { f.singT = 0.4; f.setEmo('sing', 0.8); A.croak(m - 12 - 5, 'sing', panOf(f.x), true); N8.icon('note', f.x, f.y - 70 * f.s, { s: 0.9, col: '#5fa85a', life: 1.2 }); });
    }
    if (L >= 2) {
      const fam = N8.actors.find((a) => a.type === 'ducks');
      if (fam) N8.later(0.3, () => { const k = pick(fam.kids); k.flap = 1; k.beak = 1; A.peep(0.6, clamp(N8.mtof(m + 12) / 1250, 0.7, 1.7), panOf(k.x)); });
    }
    if (L >= 3) { const r = N8.actors.find((a) => a.type === 'robin' && !a.fly); N8.later(0.45, () => { A.chirp([m, m + 2].map((v) => Math.min(v, 84) - 12), panOf(r ? r.x : x)); if (r) r.beak = 1; }); }
    if (L >= 4) N8.later(0.6, () => { A.water(Math.min(96, m + 12), 0.22, { timbre: 'glass', pan: panOf(N8.umb.cx) }); N8.umb.spinV += 0.2; N8.icon('sparkle', N8.umb.cx + rand(-120, 120), N8.umb.cy + rand(-80, 80), { s: 0.8, life: 0.9 }); });
    if (L >= 5 && ens.notes % 4 === 0) A.hum([m - 24, m - 17, m - 12].map((v) => Math.max(36, v)), 2.4);
  }
  N8.ensTap = function (Z, x, y, m) {
    const now = N8.time;
    if (now - ens.lastT > 4.5) { ens.zones = new Set(); ens.notes = 0; ens.phrase = []; ens.level = 0; }
    ens.lastT = now; ens.zones.add(Z.id); ens.notes++; ens.phrase.push({ m, z: Z.id, x, y });
    // the band grows step by step: more notes AND more different puddles in one phrase
    const NEED_N = [0, 2, 4, 7, 10, 14], NEED_Z = [1, 2, 2, 3, 3, 4];
    let lv = 0; for (let L = 1; L <= 5; L++) if (ens.notes >= NEED_N[L] && ens.zones.size >= NEED_Z[L]) lv = L;
    if (lv > ens.level && now - (ens.lastJoin || -9) > 1.2) { ens.level++; ens.lastJoin = now; join(ens.level, x, y); }
    accompany(m, x, y);
  };
  // when you pause, the band answers your phrase back on the puddles
  function answerPhrase() {
    const ph = ens.phrase.slice(-5); ens.phrase = [];
    if (ph.length < 3 || ens.level < 1) { ens.level = 0; return; }
    const lvl = ens.level; ens.level = 0;
    ph.forEach((n, i) => N8.later(0.5 + i * 0.36, () => {
      A.water(n.m, 0.4, { timbre: N8.zoneById(n.z).inst, pan: panOf(n.x), prio: true });
      if (N8.isWater(n.x, n.y)) N8.drop(n.x, n.y, 7 * pscale(n.y), 0.45, 0.1);
      N8.icon('note', n.x, n.y - 24, { s: 0.9, col: N8.zoneById(n.z).col, life: 1.4 });
      if (lvl >= 1) { const f = pick(N8.actors.filter((a) => a.type === 'frog' && a.state !== 'held')); if (f) { f.singT = 0.35; A.croak(n.m - 12, 'sing', panOf(f.x), true); } }
      if (lvl >= 2 && i % 2 === 1) { const fam = N8.actors.find((a) => a.type === 'ducks'); if (fam) A.peep(0.5, 1.2, panOf(fam.mom.x)); }
    }));
    N8.discover('band:answer');
  }
  N8.reprise = function () {
    const mel = N8.melody.slice(-6); if (mel.length < 3) return false;
    mel.forEach((n, i) => N8.later(0.3 + i * 0.42, () => {
      const Z = N8.zoneById(n.z); const x = n.x || Z.cx, y = n.y || Z.cy;
      A.water(n.m, 0.32, { timbre: Z.inst, pan: panOf(x), prio: true });
      if (N8.isWater(x, y)) N8.drop(x, y, 7 * pscale(y), 0.4, 0.1);
      N8.icon('note', x, y - 24, { s: 0.85, col: Z.col, life: 1.4 });
      if (ens.unlocked.has(1)) { const f = pick(N8.actors.filter((a) => a.type === 'frog' && a.state !== 'held' && a.state !== 'air')); if (f) { f.singT = 0.35; f.setEmo('sing', 0.6); A.croak(n.m - 12, 'sing', panOf(f.x), true); } }
      if (ens.unlocked.has(2) && i % 2) { const fam = N8.actors.find((a) => a.type === 'ducks'); if (fam) { const k = pick(fam.kids); k.flap = 1; A.peep(0.5, 1.1, panOf(k.x)); } }
      if (ens.unlocked.has(4) && i === mel.length - 1) A.chime([84, 88], 0.12, 0.5);
    }));
    return true;
  };

  // ======================= creature → puddle combos =======================
  const SENDABLE = ['frog', 'duckling', 'duck', 'robin', 'cat', 'snail', 'leaf', 'boat', 'cloud', 'dragonfly', 'strider', 'butterfly'];
  N8.selected = null;
  N8.select = function (a) { if (a && SENDABLE.includes(a.type)) N8.selected = { a, t: N8.time }; };
  function sendTo(a, x, y, Z, quiet) {
    const t = a.type;
    switch (t) {
      case 'frog': if (a.state === 'held') return null; a.state = 'sit'; a.setEmo('joy', 2); A.croak(a.voice + 4, 'cheer', panOf(a.x)); a.jumpTo(x, y, 120 + Math.hypot(x - a.x, y - a.y) * 0.15, 0.7 + Math.hypot(x - a.x, y - a.y) / 900); break;
      case 'duckling': case 'duck': { const fam = a.fam; a.lost = false; fam.seekPoint = { x, y, t: 12, z: Z.id }; a.setEmo('happy', 2); Z.notes.slice(0, 4).forEach((m, i) => N8.later(0.3 + i * 0.3, () => A.peep(0.6, clamp(N8.mtof(m + 12) / 1250, 0.7, 1.7), panOf(a.x)))); break; }
      case 'robin': { const sp = N8.isWater(x, y) ? [x, y] : [x, y]; a.tx = sp[0]; a.ty = sp[1]; a.state = 'flyIn'; a.fly = true; a.z = Math.max(a.z, 40); a.bathNext = true; a.stay = Math.max(a.stay, 20); break; }
      case 'cat': { const p = N8.puddleAt(x, y); const sp = (p && N8.edgeSpot(p, -Math.PI / 2)) || [x, y - 30]; a.visit = { x: sp[0], y: sp[1], phase: 'go', t: 0, home: [a.x, a.y] }; a.setEmo('curious', 3); break; }
      case 'snail': a.goal = [x, y]; a.emo = 'happy'; break;
      case 'leaf': a.hop = { x0: a.x, y0: a.y, x1: x, y1: y, t: 0, d: 0.9 }; a.state = 'hop'; break;
      case 'boat': a.target = { x, y, t: 9 }; break;
      case 'cloud': a.target = { x, y, t: 9 }; a.life = Math.max(a.life, 14); break;
      case 'dragonfly': a.tx = x; a.ty = y; a.focus = 6; a.life = Math.max(a.life, 10); break;
      case 'strider': a.tx = x; a.ty = y; a.strokeT = 0; break;
      case 'butterfly': a.tx = x; a.ty = y; a.dip = true; a.state = 'fly'; break;
      default: return null;
    }
    N8.attention = { x, y, t: N8.time };
    if (!quiet) N8.discover('send:' + t + ':' + Z.id);
    return 'send:' + t;
  }
  N8.sendTo = sendTo;

  // ======================= what a tap on water does now =======================
  N8.puddleTap = function (x, y, r) {
    const Z = r.Z, s = pscale(y);
    // the stamp pushes water outward: the puddle grows a little and creeps over the dry rim
    N8.addWater(x, y, 30 * s + 14, 0.012);
    const dug = N8.digRim(x, y, 150 * s + 40, 0.03);
    if (dug) N8.discover('water:widen', true);
    // its colour soaks into the water and spreads
    N8.addTint(x, y, 26 * s + 12, Z.rgb, 0.32 + Z.level * 0.04);
    // floating things stay behind and drift
    const n = Z.trace === 'bubble' ? 3 : 2;
    for (let i = 0; i < n; i++) N8.addFlot(Z.trace, x + rand(-24, 24) * s, y + rand(-8, 8) * s);
    if (Math.random() < 0.6) N8.addFlot('bubble', x + rand(-14, 14), y + rand(-4, 4), { s: 0.8 });
    zoneProgress(Z, x, y);
    let react = zoneReact(Z, x, y, r.m);
    // a creature you tapped just before goes to this puddle
    const sel = N8.selected;
    if (sel && N8.time - sel.t < 7 && sel.a.alive !== false) { const k = sendTo(sel.a, x, y, Z); if (k) react = k; N8.selected = null; }
    N8.ensTap(Z, x, y, r.m);
    N8.lastPlays.push({ z: Z.id, inst: r.tb, m: r.m, react, t: +N8.time.toFixed(2) }); if (N8.lastPlays.length > 30) N8.lastPlays.shift();
    return react;
  };
  N8.lastPlays = [];

  // ======================= new visitors =======================
  class Butterfly {
    constructor() { this.type = 'butterfly'; this.alive = true; this.x = rand(0, 1) < 0.5 ? -20 : 1460; this.y = rand(420, 700); this.z = rand(60, 120); this.t = rand(0, 6); this.col = pick(['#f6f0d8', '#f4d860', '#a9c8ef', '#f2b9cf']); this.life = rand(40, 60); this.state = 'fly'; this.restT = 0; this.pick(); }
    get s() { return pscale(this.y) * 1.4; }
    pick() {
      const fl = N8.flowers.length && Math.random() < 0.5 ? pick(N8.flowers) : null;
      const pd = N8.pads.filter((p) => p.flower > 0.5);
      if (pd.length && Math.random() < 0.5) { const p = pick(pd); this.tx = p.x + 6; this.ty = p.y; }
      else if (fl) { this.tx = fl.x; this.ty = fl.y; } else { this.tx = rand(150, 1300); this.ty = rand(450, 950); }
    }
    update(dt) {
      this.t += dt; this.life -= dt;
      if (this.life < 0) { this.tx = this.x < 720 ? -60 : 1500; this.ty = this.y; this.state = 'fly'; if (this.x < -40 || this.x > 1480) this.alive = false; }
      if (this.state === 'rest') { this.restT -= dt; this.z = lerp(this.z, 4, dt * 4); if (this.restT < 0) { this.state = 'fly'; this.pick(); } return; }
      const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
      const sp = (this.flee ? 260 : 90) * dt;
      if (d > 6) { this.x += dx / d * Math.min(d, sp) + Math.sin(this.t * 3) * 0.6; this.y += dy / d * Math.min(d, sp); this.dir = dx >= 0 ? 1 : -1; }
      this.z = lerp(this.z, (d < 40 ? 12 : 60) + Math.sin(this.t * 2.2) * 18, dt * 2);
      if (this.flee > 0) this.flee -= dt;
      if (d <= 6 && this.life > 0) {
        if (this.dip && N8.isWater(this.x, this.y)) { N8.drop(this.x, this.y, 3 * this.s, 0.25, 0.1); N8.playAt(this.x, this.y, 0.25, 'butterfly'); this.dip = false; }
        this.state = 'rest'; this.restT = rand(2.5, 5);
      }
    }
    tap() { this.flee = 1.2; this.state = 'fly'; this.tx = this.x + rand(-250, 250); this.ty = clamp(this.y + rand(-150, 100), 420, 1000); N8.icon('sparkle', this.x, this.y - this.z, { s: 0.9 }); A.chime([88], 0, 0.4); return 'butterflyFlutter'; }
    wings() { return this.state === 'rest' ? 0.35 + Math.abs(Math.sin(this.t * 1.5)) * 0.5 : Math.abs(Math.sin(this.t * 16)); }
    drawAt(ctx, x, y, flip) {
      const s = this.s, w = this.wings(), K = N8.K;
      ctx.save(); ctx.translate(x, y); ctx.scale(s * (this.dir < 0 ? -1 : 1), s * (flip ? -1 : 1));
      for (const sd of [-1, 1]) {
        ctx.save(); ctx.scale(1, 0.4 + 0.6 * w);
        ctx.fillStyle = K(this.col, 0.92); SPR.ellipse(ctx, sd * 5, -6, 6, 7, sd * 0.4); ctx.fill();
        ctx.fillStyle = K(this.col, 0.85); SPR.ellipse(ctx, sd * 4, 3, 4, 4.5, -sd * 0.3); ctx.fill();
        ctx.strokeStyle = K('#7a6a52', 0.5); ctx.lineWidth = 0.7; SPR.ellipse(ctx, sd * 5, -6, 6, 7, sd * 0.4); ctx.stroke();
        ctx.fillStyle = K('#5a4a3a', 0.35); SPR.ellipse(ctx, sd * 7, -8, 1.4, 1.4); ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = K('#4a3a2a'); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 5); ctx.stroke();
      ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(-2, -12, -4, -13); ctx.moveTo(0, -7); ctx.quadraticCurveTo(2, -12, 4, -13); ctx.stroke();
      ctx.restore();
    }
    draw(ctx) { ctx.fillStyle = 'rgba(40,40,45,0.08)'; SPR.ellipse(ctx, this.x, this.y, 6 * this.s, 1.6 * this.s); ctx.fill(); this.drawAt(ctx, this.x, this.y - this.z); }
    drawRefl(ctx) { if (N8.isWater(this.x, this.y)) this.drawAt(ctx, this.x, this.y + this.z, true); }
    hit(x, y) { return Math.abs(x - this.x) < 26 && Math.abs(y - (this.y - this.z)) < 26; }
  }
  N8.Butterfly = Butterfly;

  // water strider: skates in strokes, every stroke dimples the surface with tiny rings
  class Strider {
    constructor(x, y) {
      this.type = 'strider'; this.alive = true; this.t = 0; this.life = rand(45, 70);
      const p = x !== undefined ? N8.puddleAt(x, y) : pick(N8.bigPuddles(6000));
      const sp = p ? N8.waterSpot(p) : [700, 800]; this.x = sp[0]; this.y = sp[1]; this.vx = 0; this.vy = 0; this.dir = 1; this.strokeT = 1; this.z = 0; this.hopZ = 0; this.tx = null;
      this.ang = rand(0, 6.28); this.legs = 0;
    }
    get s() { return pscale(this.y) * 1.5; }
    update(dt) {
      this.t += dt; this.life -= dt; this.strokeT -= dt; this.legs *= Math.pow(0.02, dt);
      if (this.hopV !== undefined) { this.hopZ += this.hopV * dt; this.hopV -= 600 * dt; if (this.hopZ <= 0) { this.hopZ = 0; this.hopV = undefined; N8.drop(this.x, this.y, 3 * this.s, 0.2); } }
      if (this.strokeT < 0) {
        this.strokeT = rand(0.5, 1.2);
        if (this.tx !== null && this.tx !== undefined) { this.ang = Math.atan2((this.ty - this.y) * 2, this.tx - this.x); if (Math.hypot(this.tx - this.x, this.ty - this.y) < 20) this.tx = null; }
        else this.ang += rand(-1.2, 1.2);
        const sp = 70 * this.s; this.vx += Math.cos(this.ang) * sp; this.vy += Math.sin(this.ang) * sp * 0.5; this.legs = 1;
        for (const k of [-1, 1]) for (const f of [-1, 1]) N8.drop(this.x + f * 9 * this.s, this.y + k * 4 * this.s, 2.4 * this.s, 0.07);
      }
      this.vx *= Math.pow(0.25, dt); this.vy *= Math.pow(0.25, dt);
      const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
      if (N8.isWater(nx, ny)) { this.x = nx; this.y = ny; } else { this.vx *= -0.5; this.vy *= -0.5; this.ang += Math.PI; }
      if (Math.abs(this.vx) > 3) this.dir = this.vx > 0 ? 1 : -1;
      if (!N8.isWater(this.x, this.y)) this.life -= dt * 4;
      if (this.life < 0) { this.fade = (this.fade || 1) - dt; if (this.fade <= 0) this.alive = false; }
    }
    tap() { this.hopV = 200; this.hopZ = 0.1; this.ang += Math.PI * rand(0.5, 1.5); this.strokeT = 0; this.tx = null; A.bubble(0.6, 900); return 'striderHop'; }
    drawAt(ctx, y, flip, alpha) {
      const s = this.s, K = N8.K, a = (this.fade === undefined ? 1 : clamp(this.fade, 0, 1)) * (alpha || 1);
      ctx.save(); ctx.translate(this.x, y); ctx.scale(s * this.dir, s * (flip ? -0.6 : 1));
      ctx.strokeStyle = K('#3d3428', 0.85 * a); ctx.lineWidth = 0.9; ctx.lineCap = 'round';
      const L = this.legs;
      for (const sd of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(-1, 0); ctx.quadraticCurveTo(-6, sd * 3 - 3, -13 - L * 3, sd * 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(1, 0); ctx.quadraticCurveTo(5, sd * 3 - 3, 10 + L * 2, sd * 4.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(7, sd * 1.6 - 1); ctx.stroke();
      }
      ctx.fillStyle = K('#4e4234', 0.95 * a); SPR.ellipse(ctx, -1, -1, 6.5, 1.8); ctx.fill();
      ctx.fillStyle = K('#5b4e3e', a); SPR.ellipse(ctx, 6, -1.4, 2, 1.7); ctx.fill();
      ctx.fillStyle = K('#fbf7ea', a); SPR.ellipse(ctx, 7, -2.4, 1.1, 1.1); ctx.fill();
      ctx.fillStyle = K('#1d1810', a); SPR.ellipse(ctx, 7.3, -2.3, 0.55, 0.55); ctx.fill();
      ctx.restore();
    }
    draw(ctx) {
      const s = this.s;
      ctx.strokeStyle = N8.K('#f4f8fb', 0.45); ctx.lineWidth = 0.8;
      for (const k of [-1, 1]) for (const f of [-1, 1]) { SPR.ellipse(ctx, this.x + f * 11 * s * this.dir, this.y + k * 4 * s, 2.2 * s, 0.9 * s); ctx.stroke(); }
      this.drawAt(ctx, this.y - this.hopZ - 1);
    }
    drawRefl(ctx) { this.drawAt(ctx, this.y + 1, true, 0.6); }
    hit(x, y) { return Math.abs(x - this.x) < 22 + 10 * this.s && Math.abs(y - this.y) < 16 + 6 * this.s; }
  }
  N8.Strider = Strider;

  // a little flock crossing the sky
  class Flock {
    constructor() { this.type = 'flock'; this.alive = true; this.t = 0; this.dir = Math.random() < 0.5 ? 1 : -1; this.x = this.dir > 0 ? -60 : 1500; this.y = rand(60, 150); this.birds = []; for (let i = 0; i < 6; i++) this.birds.push([-i * rand(14, 22), rand(-14, 14) + (i % 2 ? 8 : -6) * Math.min(i, 3), rand(0, 6)]); this.chirpT = 1; this.scatter = 0; }
    update(dt) {
      this.t += dt; this.x += this.dir * (70 + this.scatter * 120) * dt; this.y += Math.sin(this.t * 0.7) * 6 * dt - this.scatter * 30 * dt;
      this.chirpT -= dt; if (this.chirpT < 0) { this.chirpT = rand(1.5, 3.5); A.chirp([pick([79, 81, 84]), pick([84, 86])].map((m) => m - 12), panOf(this.x)); }
      if (this.scatter > 0) this.scatter = Math.max(0, this.scatter - dt * 0.5);
      if (this.x < -120 || this.x > 1560) this.alive = false;
    }
    tap() { this.scatter = 1.5; A.chirp([79, 84, 81, 86], panOf(this.x)); return 'flockScatter'; }
    draw(ctx) {
      const K = N8.K;
      ctx.strokeStyle = K('#4a4440', 0.75); ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      for (const b of this.birds) {
        const x = this.x + b[0] * this.dir * (1 + this.scatter * 0.6), y = this.y + b[1] * (1 + this.scatter), f = Math.sin(this.t * 9 + b[2]) * 3;
        ctx.beginPath(); ctx.moveTo(x - 6, y - 2 - f); ctx.quadraticCurveTo(x - 3, y - 3, x, y); ctx.quadraticCurveTo(x + 3, y - 3, x + 6, y - 2 - f); ctx.stroke();
      }
    }
    drawRefl(ctx) {
      const H = N8.HOR, ry = H + (H - this.y) / 0.36;
      ctx.save(); ctx.translate(0, ry); ctx.scale(1, -1); ctx.translate(0, -this.y); ctx.globalAlpha = 0.6; this.draw(ctx); ctx.restore();
    }
    hit(x, y) { return Math.abs(x - (this.x - 40 * this.dir)) < 80 && Math.abs(y - this.y) < 40; }
  }
  N8.Flock = Flock;

  N8.ensUpdate = function (dt) {
    updateFlot(dt);
    for (const p of pads) p.update(dt);
    if (ens.phrase.length && N8.time - ens.lastT > 4.5) answerPhrase();
    if (N8.selected && (N8.time - N8.selected.t > 7 || N8.selected.a.alive === false)) N8.selected = null;
  };
  N8.drawSelection = function (ctx) {
    const sel = N8.selected; if (!sel) return;
    const a = sel.a, k = clamp(1 - (N8.time - sel.t) / 7, 0, 1), pulse = 0.6 + 0.4 * Math.sin(N8.time * 6);
    const s = a.s || 1, y = a.y;
    ctx.strokeStyle = 'rgba(255,244,190,' + (0.85 * k * pulse).toFixed(3) + ')'; ctx.lineWidth = 3;
    SPR.ellipse(ctx, a.x, y, 34 * s + 8, (34 * s + 8) * 0.34); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * k).toFixed(3) + ')'; ctx.lineWidth = 1.2;
    SPR.ellipse(ctx, a.x, y, 42 * s + 10, (42 * s + 10) * 0.34); ctx.stroke();
  };
})();
