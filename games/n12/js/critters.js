'use strict';
// =====================================================================
//  住人と訪問者：ウソ（小鳥）、ユキウサギ、フクロウ、リス、窓の猫
// =====================================================================
const CR = { birds: [], hare: null, owl: null, squirrel: null, cat: { on: 0, state: 'sit', t: 0, look: 0, paws: [], blink: 0, tail: 0 } };

// ---------------------------------------------------------------- 小鳥
function fencePerch() {
  const x = rand(90, 1180);
  return { x, y: LAYOUT.railTop(x) - 13, kind: 'fence' };
}
function spawnBird() {
  if (CR.birds.length >= 4) return null;
  const fromL = Math.random() < 0.5;
  const b = { x: fromL ? -40 : W + 40, y: rand(80, 260), vx: 0, vy: 0, state: 'fly', perch: fencePerch(), t: 0, flap: 0, dir: fromL ? 1 : -1, peck: 0, hopT: rand(2, 5), stayT: rand(25, 50), mood: 'calm', sc: 1, col: Math.random() < 0.6 ? 'm' : 'f' };
  CR.birds.push(b);
  Snd.chirp(b.x);
  logEv('bird');
  return b;
}
function perchPos(b) {
  const P = b.perch;
  if (P.kind === 'fence') return [P.x, P.y, 1];
  const st = P.st;
  if (!G.stacks.includes(st) || !st.L) { b.perch = fencePerch(); return [b.perch.x, b.perch.y, 1]; }
  const L = st.L;
  if (P.kind === 'hat' && st.items.hat) { const h = L.head, k = HATS[st.items.hat.v]; const top = k.kind === 'tophat' ? h.cy - h.ry * 0.72 - h.rx * 1.25 * 1.25 : h.cy - h.ry * 0.3 - h.rx * 2.02 * (k.pom ? 0.84 : 0.62); return [h.cx + 4 * L.p, top, L.p * 1.6]; }
  if (P.kind === 'arm' && st.items[P.side] && st.items[P.side].tip) { const t = st.items[P.side].tip; return [t[0], t[1] - 6 * L.p, L.p * 1.6]; }
  if (P.kind === 'head') return [L.head.cx, L.head.cy - L.head.ry - 4, L.p * 1.6];
  b.perch = fencePerch(); return [b.perch.x, b.perch.y, 1];
}
function tapBird(b) {
  b.loop = 1.2; Snd.chirp(b.x);
  for (let i = 0; i < 3; i++) setTimeout(() => fx('note', b.x, b.y - 10, { vy: -50, vx: rand(-20, 20), life: 1.2, size: 14, col: '#c0504a' }), i * 150);
  setTimeout(() => Snd.chirp(b.x), 300);
  birdTakeOff(b, false);
}
function birdTakeOff(b, leave) {
  b.state = leave ? 'leave' : 'fly';
  b.t = 0;
  if (b.perch && b.perch.st) b.perch.st.perched = Math.max(0, b.perch.st.perched - 1);
  if (!leave) {
    const chars = G.stacks.filter(s => s.awake && !s.held && s.perched < 1);
    if (chars.length && Math.random() < 0.65) {
      const st = pick(chars);
      const opts = [];
      if (st.items.hat) opts.push({ kind: 'hat', st });
      if (st.items.armL) opts.push({ kind: 'arm', side: 'armL', st });
      if (st.items.armR) opts.push({ kind: 'arm', side: 'armR', st });
      opts.push({ kind: 'head', st });
      b.perch = pick(opts);
      st.perched++;
    } else b.perch = fencePerch();
  }
  Snd.flap(b.x);
}
function updateBirds(dt) {
  for (const b of CR.birds) {
    b.t += dt; b.flap += dt * 22;
    if (b.loop > 0) {
      // くるっと宙返り
      b.loop -= dt;
      const a = (1.2 - b.loop) / 1.2 * TAU;
      b.x += Math.cos(a) * 260 * dt * b.dir; b.y += -Math.sin(a) * 260 * dt;
      b.vx = 0; b.vy = 0;
      continue;
    }
    if (b.state === 'fly' || b.state === 'leave') {
      let tx, ty;
      if (b.state === 'leave') { tx = b.dir > 0 ? W + 80 : -80; ty = 60; }
      else { const p = perchPos(b); tx = p[0]; ty = p[1]; b.sc = approach(b.sc, p[2], dt * 2); }
      const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
      const sp = Math.min(420, 120 + d * 1.4);
      b.vx = approach(b.vx, dx / (d || 1) * sp, dt * 4); b.vy = approach(b.vy, dy / (d || 1) * sp - Math.sin(b.t * 6) * 40, dt * 4);
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (Math.abs(b.vx) > 10) b.dir = b.vx > 0 ? 1 : -1;
      if (b.state === 'fly' && d < 8) {
        b.state = 'perch'; b.t = 0; b.stayT = rand(12, 30);
        Snd.chirp(b.x);
        if (b.perch.st) { const st = b.perch.st; if (st.awake) { emote(st, Math.random() < 0.7 ? 'giggle' : 'love', 1.8); st.lookAt = b; st.lookT = 3; } milestone('birdOn'); }
      }
      if (b.state === 'leave' && (b.x < -60 || b.x > W + 60)) b.dead = true;
    } else {
      const p = perchPos(b); b.x = p[0]; b.y = p[1]; b.sc = approach(b.sc, p[2], dt * 3);
      b.hopT -= dt;
      if (b.hopT < 0) {
        b.hopT = rand(1.5, 4);
        const r = Math.random();
        if (r < 0.35) b.peck = 0.6;
        else if (r < 0.55) { b.dir *= -1; }
        else if (r < 0.7 && b.perch.kind === 'fence') { b.perch.x = clamp(b.perch.x + rand(-50, 50), 80, 1180); b.perch.y = LAYOUT.railTop(b.perch.x) - 13; }
        if (Math.random() < 0.3) Snd.chirp(b.x);
      }
      b.peck = Math.max(0, b.peck - dt);
      b.stayT -= dt;
      if (G.W.gust > 0.6 && Math.random() < dt) birdTakeOff(b, false);
      if (b.stayT < 0) birdTakeOff(b, Math.random() < 0.3 || G.W.night > 0.7);
    }
  }
  CR.birds = CR.birds.filter(b => !b.dead);
}
function drawBird(ctx, b) {
  const s = 15 * b.sc;
  const x = b.x, y = b.y;
  ctx.save(); ctx.translate(x, y); ctx.scale(b.dir, 1);
  const flying = b.state !== 'perch';
  // 尾
  ctx.fillStyle = '#2b2b33';
  ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.1); ctx.lineTo(-s * 1.5, s * 0.1); ctx.lineTo(-s * 1.4, s * 0.35); ctx.lineTo(-s * 0.6, s * 0.25); ctx.fill();
  // 体
  const peck = b.peck > 0 ? Math.sin(b.peck * 18) * 0.25 : 0;
  ctx.rotate(peck);
  ctx.fillStyle = '#7a8094';
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.95, s * 0.78, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = b.col === 'm' ? '#d9614e' : '#b6948a';
  ctx.beginPath(); ctx.ellipse(s * 0.15, s * 0.22, s * 0.75, s * 0.55, 0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.ellipse(s * 0.2, s * 0.05, s * 0.35, s * 0.18, 0.3, 0, TAU); ctx.fill();
  // 頭
  ctx.fillStyle = '#1d1c22';
  ctx.beginPath(); ctx.ellipse(s * 0.62, -s * 0.42, s * 0.5, s * 0.44, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#26252b';
  ctx.beginPath(); ctx.moveTo(s * 1.05, -s * 0.42); ctx.lineTo(s * 1.35, -s * 0.3); ctx.lineTo(s * 1.03, -s * 0.22); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(s * 0.78, -s * 0.5, s * 0.08, 0, TAU); ctx.fill();
  // 翼
  ctx.fillStyle = '#4d5263';
  if (flying) {
    const f = Math.sin(b.flap) * 0.9;
    ctx.save(); ctx.translate(-s * 0.1, -s * 0.2); ctx.rotate(-0.4 - f);
    ctx.beginPath(); ctx.ellipse(-s * 0.2, -s * 0.5, s * 0.35, s * 0.9, 0.2, 0, TAU); ctx.fill();
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.ellipse(-s * 0.25, -s * 0.05, s * 0.6, s * 0.38, -0.25, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8e8ee'; ctx.fillRect(-s * 0.55, -s * 0.05, s * 0.6, s * 0.1);
    ctx.strokeStyle = '#3a2f2a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, s * 0.7); ctx.lineTo(0, s * 0.95); ctx.moveTo(s * 0.25, s * 0.7); ctx.lineTo(s * 0.25, s * 0.95); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- ユキウサギ
function spawnHare() {
  if (CR.hare) return;
  const fromL = Math.random() < 0.5;
  CR.hare = { x: fromL ? 40 : W - 40, y: rand(930, 1180), dir: fromL ? 1 : -1, state: 'enter', t: 0, ph: 0, hopping: false, tx: 0, ty: 0, target: null, ear: 0, mood: 'curious', tick: 0, z: 0, visits: 0 };
  logEv('hare');
}
function hareChooseTarget(h) {
  const carrots = G.items.filter(i => i.state === 'ground' && i.kind === 'carrot');
  if (carrots.length) { const c = carrots[0]; h.target = { kind: 'carrot', it: c }; h.tx = c.x - 50 * h.dir; h.ty = c.y; return; }
  const noses = G.stacks.filter(s => s.awake && s.items.nose && s.items.nose.kind === 'carrot' && !s.held);
  if (noses.length && Math.random() < 0.75 && h.visits < 2) { const s = pick(noses); h.target = { kind: 'nose', st: s }; h.tx = s.x + (s.x > h.x ? -1 : 1) * (s.parts[0].s * persp(s.y) + 40); h.ty = s.y + 4; return; }
  const balls = G.stacks.filter(s => !s.held);
  if (balls.length && h.visits < 3) { const s = pick(balls); h.target = { kind: 'sniff', st: s }; h.tx = s.x + (s.x > h.x ? -1 : 1) * (s.parts[0].s * persp(s.y) + 34); h.ty = s.y + 4; return; }
  h.target = { kind: 'leave' }; h.tx = h.dir > 0 ? W + 80 : -80; h.ty = h.y;
}
function updateHare(dt) {
  const h = CR.hare; if (!h) return;
  h.t += dt; h.tick += dt;
  h.ear = Math.max(0, h.ear - dt * 2);
  if (h.state === 'enter') { hareChooseTarget(h); h.state = 'go'; }
  if (h.state === 'go' || h.state === 'flee') {
    const dx = h.tx - h.x, dy = h.ty - h.y, d = Math.hypot(dx, dy);
    if (Math.abs(dx) > 4) h.dir = dx > 0 ? 1 : -1;
    const sp = h.state === 'flee' ? 520 : 230;
    h.ph += dt * (h.state === 'flee' ? 11 : 7);
    const hop = Math.sin(h.ph);
    h.z = Math.max(0, hop) * (h.state === 'flee' ? 30 : 20);
    if (hop > 0) { const st = Math.min(d, sp * dt); h.x += dx / (d || 1) * st; h.y += dy / (d || 1) * st * 0.8; }
    if (Math.sin(h.ph) * Math.sin(h.ph - dt * 7) < 0 && hop < 0.1) { stampPrint(h.x, h.y, persp(h.y), 'hare', h.dir); Snd.hop(h.x); }
    if (d < 10 || h.x < -70 || h.x > W + 70) {
      if (h.target.kind === 'leave' || h.state === 'flee') { if (h.x < -60 || h.x > W + 60) CR.hare = null; else { h.tx = h.dir > 0 ? W + 90 : -90; } return; }
      h.state = 'act'; h.t = 0; h.z = 0;
    }
  } else if (h.state === 'act') {
    const T = h.target;
    if (T.kind === 'carrot') {
      if (h.t < 0.2) h.ear = 1;
      if (T.it.state === 'ground') { if (h.t > 0.5) { Snd.munch(h.x); T.it.len -= dt * 0.25; if (T.it.len < 0.2) { T.it.state = 'dead'; h.mood = 'happy'; } } }
      if (h.t > 3.5 || T.it.state !== 'ground') { h.mood = 'happy'; h.binky = 1; h.visits++; h.state = 'go'; hareChooseTarget(h); }
    } else if (T.kind === 'nose') {
      const st = T.st;
      if (!G.stacks.includes(st) || !st.items.nose) { h.state = 'go'; hareChooseTarget(h); return; }
      if (h.t < 0.1) { emote(st, 'fear', 1.4); st.lookAt = h; st.lookT = 4; }
      if (h.t > 1.2 && h.t - dt <= 1.2) {
        // くんくん匂いをかいで、鼻をつつく（にんじんは取らない）
        h.z = 26; h.ear = 1; Snd.munch(h.x);
        st.A.sqv = -1.5;
        emote(st, 'surprise', 0.7, { force: true });
        setTimeout(() => { if (G.stacks.includes(st)) emote(st, Math.random() < 0.5 ? 'laugh' : 'giggle', 1.6, { force: true }); }, 700);
        h.mood = 'happy'; h.binky = 1;
        for (let i = 0; i < 2; i++) fx('heart', h.x, h.y - 60 * persp(h.y), { vy: -40, life: 1.2, size: 9 });
        logEv('sniff ' + st.id);
        milestone('nibble');
      }
      if (h.t > 2.2) { h.state = 'flee'; h.visits++; h.tx = h.x + h.dir * -600; h.ty = h.y + rand(-60, 60); h.dir *= -1; h.target = { kind: 'leave' }; }
    } else if (T.kind === 'sniff') {
      if (h.t < 0.3) h.ear = 1;
      const st = T.st;
      if (h.t > 1.2 && h.t - dt <= 1.2 && G.stacks.includes(st)) {
        if (isBall(st) && st.parts[0].s < 90) { st.vx = h.dir * 120; st.vy = rand(-20, 20); Snd.pop(st.x); logEv('hare push'); }
        else if (st.awake) { emote(st, pick(['giggle', 'surprise', 'hello']), 1.5); st.lookAt = h; st.lookT = 2; }
      }
      if (h.t > 2.3) { h.visits++; h.state = 'go'; hareChooseTarget(h); }
    }
  }
  if (h.binky) { h.binky = Math.max(0, h.binky - dt * 1.5); }
  if (h.jump) { h.jump = Math.max(0, h.jump - dt * 1.8); if (h.state !== 'go' && h.state !== 'flee') h.z = Math.sin((1 - h.jump) * Math.PI) * 70; }
}
function tapHare() {
  const h = CR.hare; if (!h) return false;
  const again = G.t - (h.tapT || -9) < 3;
  h.tapT = G.t;
  h.binky = 1; h.jump = 1; h.ear = 1; Snd.hop(h.x); Snd.emote('giggle', 25, h.x);
  for (let i = 0; i < 4; i++) fx('heart', h.x + rand(-20, 20), h.y - 70 * persp(h.y), { vy: -60, vx: rand(-20, 20), life: 1.3, size: 10 });
  stampPrint(h.x, h.y, persp(h.y), 'hare', h.dir);
  if (again) { h.state = 'flee'; h.dir = h.x < 960 ? -1 : 1; h.tx = h.dir > 0 ? W + 90 : -90; h.ty = h.y + rand(-40, 40); h.target = { kind: 'leave' }; }
  return true;
}
function drawHare(ctx) {
  const h = CR.hare; if (!h) return;
  const p = persp(h.y) * 1.25;
  const x = h.x, y = h.y - h.z * p;
  ctx.globalAlpha = 0.4; ctx.drawImage(softDot('#3e4c7c', 64, 0.45), x - 40 * p, h.y - 7 * p, 80 * p, 14 * p); ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(h.dir, 1);
  if (h.binky > 0) ctx.rotate(Math.sin(h.binky * 12) * 0.35 * h.binky);
  const stretch = h.z > 4 ? 1.15 : 1;
  // 後ろ足
  ctx.fillStyle = '#e3e7f0';
  ctx.beginPath(); ctx.ellipse(-18 * p, -6 * p, 20 * p * stretch, 9 * p, 0.1, 0, TAU); ctx.fill();
  // 体
  const g = ctx.createRadialGradient(-6 * p, -30 * p, 2, 0, -22 * p, 40 * p);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e6ebf4'); g.addColorStop(1, '#b8c3d8');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(-4 * p, -24 * p, 32 * p * stretch, 22 * p / stretch, -0.15, 0, TAU); ctx.fill();
  // しっぽ
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-34 * p, -28 * p, 8 * p, 0, TAU); ctx.fill();
  // 前足
  ctx.fillStyle = '#dfe5ef'; ctx.beginPath(); ctx.ellipse(18 * p, -5 * p, 6 * p, 8 * p, 0, 0, TAU); ctx.fill();
  // 頭
  const hy = -40 * p;
  ctx.fillStyle = '#f4f6fb'; ctx.beginPath(); ctx.ellipse(22 * p, hy, 16 * p, 14 * p, 0.2, 0, TAU); ctx.fill();
  // 耳
  const ea = -0.35 - h.ear * 0.25 + Math.sin(G.t * 3) * 0.04;
  for (const k of [0, 1]) {
    ctx.save(); ctx.translate((14 + k * 6) * p, hy - 8 * p); ctx.rotate(ea + k * 0.25);
    ctx.fillStyle = '#eef1f7'; ctx.beginPath(); ctx.ellipse(0, -18 * p, 5.5 * p, 19 * p, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f1c7cf'; ctx.beginPath(); ctx.ellipse(0, -16 * p, 2.5 * p, 13 * p, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b2a30'; ctx.beginPath(); ctx.ellipse(0, -34 * p, 4 * p, 4 * p, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // 目と鼻
  ctx.fillStyle = '#25232a'; ctx.beginPath(); ctx.ellipse(27 * p, hy - 3 * p, 3.4 * p, 3.8 * p, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(26 * p, hy - 4.5 * p, 1.2 * p, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e597a4'; ctx.beginPath(); ctx.arc(37 * p, hy + 2 * p, 2.6 * p, 0, TAU); ctx.fill();
  if (h.mood === 'happy') { ctx.fillStyle = 'rgba(240,140,160,0.5)'; ctx.beginPath(); ctx.arc(24 * p, hy + 5 * p, 4 * p, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- フクロウ（夜）
function spawnOwl() {
  if (CR.owl) return;
  CR.owl = { x: W + 60, y: 120, tx: 902, ty: LAYOUT.railTop(902) - 60, state: 'fly', t: 0, blink: 0, head: 0, flap: 0 };
  logEv('owl');
}
function updateOwl(dt) {
  const o = CR.owl; if (!o) return;
  o.t += dt; o.flap += dt * 14;
  if (o.state === 'fly' || o.state === 'leave') {
    const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy);
    const sp = Math.min(300, 80 + d);
    o.x += dx / (d || 1) * sp * dt; o.y += dy / (d || 1) * sp * dt;
    if (o.state === 'fly' && d < 5) { o.state = 'sit'; o.t = 0; Snd.hoot(); }
    if (o.state === 'leave' && d < 10) CR.owl = null;
  } else {
    o.blink = Math.max(0, o.blink - dt * 4);
    if (Math.random() < dt * 0.3) o.blink = 1;
    o.head = Math.sin(o.t * 0.5) * 0.5;
    if (Math.random() < dt * 0.06) Snd.hoot();
    if (G.W.night < 0.3) { o.state = 'leave'; o.tx = -80; o.ty = 60; }
  }
}
function drawOwl(ctx) {
  const o = CR.owl; if (!o) return;
  ctx.save(); ctx.translate(o.x, o.y);
  const s = 1.15;
  if (o.state !== 'sit') {
    const f = Math.sin(o.flap) * 0.8;
    ctx.fillStyle = '#9a8670';
    ctx.save(); ctx.rotate(-f); ctx.beginPath(); ctx.ellipse(-26 * s, 0, 30 * s, 10 * s, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.save(); ctx.rotate(f); ctx.beginPath(); ctx.ellipse(26 * s, 0, 30 * s, 10 * s, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  const g = ctx.createRadialGradient(-6, -10, 2, 0, 0, 34 * s);
  g.addColorStop(0, '#d9ccb8'); g.addColorStop(1, '#8a7560');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 6 * s, 22 * s, 30 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(90,70,55,0.5)';
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(-8 * s + (i % 3) * 8 * s, 8 * s + Math.floor(i / 3) * 8 * s, 2 * s, 0, Math.PI); ctx.fill(); }
  ctx.rotate(o.head * 0.3);
  ctx.fillStyle = '#b39c82'; ctx.beginPath(); ctx.ellipse(0, -22 * s, 20 * s, 17 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-18 * s, -32 * s); ctx.lineTo(-12 * s, -44 * s); ctx.lineTo(-6 * s, -34 * s); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18 * s, -32 * s); ctx.lineTo(12 * s, -44 * s); ctx.lineTo(6 * s, -34 * s); ctx.fill();
  for (const k of [-1, 1]) {
    ctx.fillStyle = '#efe6d6'; ctx.beginPath(); ctx.arc(k * 8 * s, -23 * s, 7.5 * s, 0, TAU); ctx.fill();
    if (o.blink > 0.5) { ctx.strokeStyle = '#3b2e24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(k * 8 * s - 5, -23 * s); ctx.lineTo(k * 8 * s + 5, -23 * s); ctx.stroke(); }
    else {
      ctx.fillStyle = '#f1b43a'; ctx.beginPath(); ctx.arc(k * 8 * s, -23 * s, 5 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1b1712'; ctx.beginPath(); ctx.arc(k * 8 * s, -23 * s, 3 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(k * 8 * s - 1, -24.5 * s, 1 * s, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = '#5b4632'; ctx.beginPath(); ctx.moveTo(-3 * s, -18 * s); ctx.lineTo(3 * s, -18 * s); ctx.lineTo(0, -12 * s); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- リス（松ぼっくりを運ぶ）
function spawnSquirrel() {
  if (CR.squirrel) return;
  CR.squirrel = { x: -30, dir: 1, t: 0, state: 'run', dropX: rand(400, 1000), carry: true, ph: 0, pause: 0 };
  Snd.chirp(0);
  logEv('squirrel');
}
function updateSquirrel(dt) {
  const s = CR.squirrel; if (!s) return;
  s.t += dt;
  if (s.pause > 0) { s.pause -= dt; return; }
  s.ph += dt * 16;
  s.x += s.dir * 260 * dt;
  if (s.carry && s.x > s.dropX) {
    s.carry = false; s.pause = 1.2;
    const it = newItem('cone', 0, s.x, groundMinY(s.x) + 20);
    it.y = clamp(rand(700, 900), groundMinY(s.x) + 10, 1100); it.z = 300; tossItem(it, rand(-40, 40), rand(40, 120), 120);
    it.y = groundMinY(s.x) + 30;
    Snd.chirp(s.x); Snd.pop(s.x);
    logEv('cone drop');
  }
  if (s.x > 1236) CR.squirrel = null;
}
function drawSquirrel(ctx) {
  const s = CR.squirrel; if (!s) return;
  const y = LAYOUT.railTop(s.x) - 12 - (s.pause > 0 ? 0 : Math.abs(Math.sin(s.ph)) * 8);
  ctx.save(); ctx.translate(s.x, y); ctx.scale(s.dir, 1);
  ctx.fillStyle = '#a5532d';
  ctx.beginPath(); ctx.moveTo(-10, 0); ctx.bezierCurveTo(-34, -6, -40, -34, -22, -40); ctx.bezierCurveTo(-12, -42, -16, -24, -6, -10); ctx.fill();
  ctx.fillStyle = '#b8653a'; ctx.beginPath(); ctx.ellipse(0, -6, 13, 9, -0.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(12, -14, 8, 7, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(9, -20); ctx.lineTo(11, -28); ctx.lineTo(14, -20); ctx.fill();
  ctx.fillStyle = '#f2e6d4'; ctx.beginPath(); ctx.ellipse(4, -3, 6, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1c1714'; ctx.beginPath(); ctx.arc(15, -15, 1.8, 0, TAU); ctx.fill();
  if (s.carry) pinecone(ctx, 21, -10, 0.55, 1.4);
  ctx.restore();
}

// ---------------------------------------------------------------- 窓の猫（小屋の住人）
function updateCat(dt) {
  const c = CR.cat;
  c.t += dt;
  const want = G.prog.decor.cat > 0.5 && G.prog.decor.window > 0.4 ? 1 : 0;
  c.on = approach(c.on, want, dt * 0.8);
  c.blink = Math.max(0, c.blink - dt * 5);
  if (Math.random() < dt * 0.35) c.blink = 1;
  c.tail += dt;
  c.look = approach(c.look, G.focus && G.t - G.focus.t < 3 ? clamp((G.focus.x - 1434) / 600, -1, 1) : Math.sin(c.t * 0.3) * 0.6, dt * 3);
  c.state = G.W.night > 0.8 ? 'sleep' : (c.state === 'paw' && c.t < c.pawT ? 'paw' : 'sit');
  for (const pw of c.paws) pw.a = Math.max(0, pw.a - dt * 0.012);
  c.paws = c.paws.filter(p => p.a > 0.02);
}
function drawCat(ctx) {
  const c = CR.cat;
  if (c.on < 0.02) return;
  const G_ = LAYOUT.glass;
  ctx.save();
  ctx.beginPath(); ctx.rect(G_.x, G_.y, G_.w, G_.h); ctx.clip();
  ctx.globalAlpha = c.on;
  const x = G_.x + G_.w * 0.55, y = G_.y + G_.h - 6;
  const col = 'rgba(70,40,26,0.92)';
  ctx.fillStyle = col;
  if (c.state === 'sleep') {
    ctx.beginPath(); ctx.ellipse(x, y - 14, 36, 18, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 26, y - 22, 14, 12, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 18, y - 30); ctx.lineTo(x + 20, y - 42); ctx.lineTo(x + 27, y - 32); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 30, y - 32); ctx.lineTo(x + 36, y - 42); ctx.lineTo(x + 38, y - 28); ctx.fill();
  } else {
    // しっぽ
    ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 20, y - 6); ctx.quadraticCurveTo(x - 44, y - 10 + Math.sin(c.tail * 2) * 8, x - 40 + Math.sin(c.tail * 1.5) * 10, y - 40); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - 26, 24, 30, 0, 0, TAU); ctx.fill();
    const hx = x + c.look * 6, hy = y - 66;
    ctx.beginPath(); ctx.ellipse(hx, hy, 20, 17, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx - 18, hy - 6); ctx.lineTo(hx - 14, hy - 28); ctx.lineTo(hx - 3, hy - 14); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + 18, hy - 6); ctx.lineTo(hx + 14, hy - 28); ctx.lineTo(hx + 3, hy - 14); ctx.fill();
    // 目
    if (c.blink < 0.5) {
      ctx.fillStyle = 'rgba(255,230,140,0.95)';
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + k * 8 + c.look * 3, hy - 1, 3.6, 4.2, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#1a120c';
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + k * 8 + c.look * 4, hy - 1, 1.3, 3.4, 0, 0, TAU); ctx.fill(); }
    }
    if (c.state === 'paw') {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(x + 26, y - 50 - Math.sin(c.t * 10) * 6, 7, 12, 0.3, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
  // 窓の肉球（くもり）
  for (const pw of c.paws) {
    ctx.fillStyle = 'rgba(255,240,220,' + pw.a * 0.6 + ')';
    ctx.beginPath(); ctx.ellipse(pw.x, pw.y, 6, 5, 0, 0, TAU); ctx.fill();
    for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.arc(pw.x + k * 5, pw.y - 7 - Math.abs(k) * -1, 2.2, 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function tapWindow(x, y) {
  const c = CR.cat;
  if (c.on > 0.5) {
    c.state = 'paw'; c.t = 0; c.pawT = 1.2;
    c.paws.push({ x: x, y: y, a: 1 });
    if (c.paws.length > 10) c.paws.shift();
    if (Math.random() < 0.5) Snd.meow(x); else Snd.purr(x);
    for (const st of G.stacks) if (st.awake && Math.random() < 0.6) { st.lookAt = { x: 1434, y: 480 }; st.lookT = 2; if (Math.random() < 0.5) emote(st, 'hello', 1.4); }
  } else {
    G.prog.decor.window = Math.min(1, G.prog.decor.window + 0.5);
    G.prog.decor.cat = 1;
    Snd.chime(2, x);
  }
  return true;
}

function updateCritters(dt) { updateBirds(dt); updateHare(dt); updateOwl(dt); updateSquirrel(dt); updateCat(dt); }
