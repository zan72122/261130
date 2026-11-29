'use strict';
// =====================================================================
//  メインループ・入力・描画の組み立て
// =====================================================================
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let DPR = Math.min(window.devicePixelRatio || 1, 2);
let CW = 0, CH = 0, S = 1, OX = 0, OY = 0;
let bgCanvas = null, fgCanvas = null, vigCanvas = null, compCanvas = null, compCtx = null, compT = -1, compFog = -1;
const FG = { x: 0, y: 1020, w: 1920, h: 260 };

function layoutCanvas() {
  const w = window.innerWidth, h = window.innerHeight;
  CW = Math.round(w * DPR); CH = Math.round(h * DPR);
  cv.width = CW; cv.height = CH;
  S = Math.max(CW / W, CH / H);
  OX = (CW - W * S) / 2; OY = (CH - H * S) / 2;
  BASE = { s: S, ox: OX, oy: OY };
  renderStatic();
}
function renderStatic() {
  bgCanvas = mkCanvas(W * S, H * S);
  const g = bgCanvas.getContext('2d');
  g.scale(S, S);
  paintBackground(g);
  fgCanvas = mkCanvas(FG.w * S, FG.h * S);
  const f = fgCanvas.getContext('2d');
  f.scale(S, S); f.translate(-FG.x, -FG.y);
  paintForeground(f);
  compCanvas = mkCanvas(CW, CH); compCtx = compCanvas.getContext('2d'); compT = -1;
  vigCanvas = mkCanvas(192, 128);
  const v = vigCanvas.getContext('2d');
  const rg = v.createRadialGradient(96, 60, 30, 96, 64, 125);
  rg.addColorStop(0, 'rgba(30,36,70,0)'); rg.addColorStop(0.6, 'rgba(30,36,70,0.1)'); rg.addColorStop(1, 'rgba(22,26,58,0.62)');
  v.fillStyle = rg; v.fillRect(0, 0, 192, 128);
}
function toWorld(cx, cy) { return [(cx * DPR - OX) / S, (cy * DPR - OY) / S]; }

// ---------------------------------------------------------------- 初期状態（少し未完成）
function initWorld() {
  groundInit();
  flakesInit();
  initIcicles();
  const sm = newStack(275, 1142, [165, 100]);
  G.prog.decor.window = 0.55; G.prog.decorT.window = 0.55; G.prog.decor.bench = 1; G.prog.decorT.bench = 1;
  sm.emo = 'sleep';
  G.stacks.push(sm);
  const balls = [[790, 668, 185], [905, 674, 70], [1470, 1112, 168], [1262, 1186, 104], [1716, 1166, 112], [640, 968, 38]];
  for (const b of balls) G.stacks.push(newStack(b[0], b[1], [b[2]]));
  newItem('twig', 0, 330, 870);
  newItem('coal', 0, 1010, 905);
  for (const st of G.stacks) layoutStack(st);
}

// ---------------------------------------------------------------- 入力
const PTR = {};
function nearestFlake(x, y) {
  for (const f of G.flakes) if (f.z >= 1 && Math.hypot(f.x - x, f.y - y) < 40) return f;
  return null;
}
function pickTarget(x, y) {
  const h = CR.hare;
  if (h && Math.hypot(h.x - x, (h.y - 30 * persp(h.y)) - y) < 70 * persp(h.y) + 20) return { type: 'hare' };
  for (const b of CR.birds) if (Math.hypot(b.x - x, b.y - y) < 34) return { type: 'bird', b };
  if (CR.owl && Math.hypot(CR.owl.x - x, CR.owl.y - y) < 50) return { type: 'owl' };
  const sorted = G.stacks.slice().sort((a, b) => b.y - a.y);
  for (const st of sorted) { if (st.held) continue; const hit = hitStack(st, x, y); if (hit) return { type: 'stack', st, hit }; }
  for (let i = G.items.length - 1; i >= 0; i--) {
    const it = G.items[i];
    if (it.state !== 'ground' && it.state !== 'fly') continue;
    const p = persp(it.y);
    if (Math.hypot(it.x - x, (it.y - it.z - 12 * p) - y) < 52 * p + 14) return { type: 'item', it };
  }
  for (const s of SOURCES) if (x >= s.x0 && x <= s.x1 && y >= s.y0 && y <= s.y1) return { type: 'source', src: s };
  const Gl = LAYOUT.frame;
  if (x > Gl.x && x < Gl.x + Gl.w && y > Gl.y && y < Gl.y + Gl.h) return { type: 'window' };
  const Dd = LAYOUT.door;
  if (x > Dd.x && x < Dd.x + Dd.w && y > Dd.y && y < Dd.y + Dd.h) return { type: 'door' };
  if (x > LAYOUT.chimney.x - 10 && x < LAYOUT.chimney.x + 62 && y > 50 && y < 215) return { type: 'chimney' };
  if (x > 1130 && y > 100 && y < 800 && y < 380 + (x - 1130) * 2) {
    if (y < 420) return { type: 'roof' };
    if (x > 1240) return { type: 'cabin' };
  }
  if (x < 1240 && y > LAYOUT.railTop(x) - 46 && y < 565) return { type: 'fence' };
  for (const t of LAYOUT.trees) if (Math.abs(x - t.x) < t.w * 0.45 && y < t.y && y > t.y - t.h) return { type: 'tree', t };
  if (y < groundMinY(x) - 60 && y < 560) return { type: 'sky' };
  return { type: 'ground' };
}
function onDown(e) {
  e.preventDefault();
  Snd.init();
  const [x, y] = toWorld(e.clientX, e.clientY);
  G.lastInput = G.t; G.inputs++;
  G.focus = { x, y, t: G.t };
  const tg = pickTarget(x, y);
  PTR[e.pointerId] = { id: e.pointerId, x0: x, y0: y, x, y, px: x, py: y, t0: G.t, tg, mode: null, obj: null, vx: 0, vy: 0, moved: 0, offX: 0, offY: 0 };
  try { cv.setPointerCapture(e.pointerId); } catch (er) { }
}
function onMove(e) {
  const P = PTR[e.pointerId]; if (!P) return;
  e.preventDefault();
  const [x, y] = toWorld(e.clientX, e.clientY);
  P.moved += Math.hypot(x - P.x, y - P.y);
  P.x = x; P.y = y;
  G.lastInput = G.t; G.focus = { x, y, t: G.t };
  if (!P.mode && Math.hypot(x - P.x0, y - P.y0) > 14) startDrag(P);
  if (P.mode === 'draw') {
    const d = Math.hypot(x - (P.lx || P.x0), y - (P.ly || P.y0));
    if (d > 7 && y > groundMinY(x) - 10) {
      const n = Math.ceil(d / 7);
      for (let i = 1; i <= n; i++) { const t = i / n; const xx = lerp(P.lx || P.x0, x, t), yy = lerp(P.ly || P.y0, y, t); stampPrint(xx, yy, persp(yy), 'line'); takeSnow(xx, yy, 10, 0.1); }
      P.lx = x; P.ly = y;
      if (Math.random() < 0.3) Snd.crunch(30, 2, x);
    }
  }
  if (P.mode === 'swirl') {
    G.swirl = { x, y, vx: (x - P.px) * 20, vy: (y - P.py) * 20 };
    if (Math.random() < 0.3) fx('spark', x + rand(-30, 30), y + rand(-30, 30), { life: 0.6, size: 8 });
    Snd.whoosh(x);
  }
}
function onUp(e) {
  const P = PTR[e.pointerId]; if (!P) return;
  e.preventDefault();
  delete PTR[e.pointerId];
  G.lastInput = G.t;
  if (!P.mode) { if (G.t - P.t0 < 0.8 || P.moved < 14) handleTap(P.tg, P.x0, P.y0); return; }
  endDrag(P);
}
cv.addEventListener('pointerdown', onDown, { passive: false });
cv.addEventListener('pointermove', onMove, { passive: false });
cv.addEventListener('pointerup', onUp, { passive: false });
cv.addEventListener('pointercancel', onUp, { passive: false });
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('touchend', () => Snd.init(), { passive: true });

function looseBallCount() { return G.stacks.filter(isBall).length; }
function startDrag(P) {
  const tg = P.tg, x = P.x, y = P.y;
  G.stat.drags++;
  switch (tg.type) {
    case 'stack': {
      const st = tg.st;
      if (isBall(st)) { holdStack(P, st, 'roll'); return; }
      if (!st.awake && st.parts.length >= 2 && tg.hit.zone === 'head' && !hasItems(st)) {
        // 上の玉を持ち上げて外す
        const L = st.L;
        const pt = st.parts.pop();
        st.topHeavy = false;
        const nb = newStack(st.x, st.y + 4, []);
        nb.parts = [pt];
        nb.z = Math.max(0, (st.y + 4) - (L.head.cy + L.head.ry * 0.9));
        G.stacks.push(nb);
        layoutStack(st); layoutStack(nb);
        Snd.pat(st.x);
        holdStack(P, nb, 'roll');
        return;
      }
      // 付いた飾りはそのまま。雪だるまごと運ぶ
      holdStack(P, st, 'move');
      G.lastTouched = st; G.lastTouchedT = G.t;
      if (st.awake) emote(st, st.topHeavy ? 'fear' : pick(['joy', 'giggle', 'surprise']), 1.2);
      return;
    }
    case 'item': holdItem(P, tg.it); return;
    case 'source': { const it = popFromSource(tg.src, true); holdItem(P, it); return; }
    case 'ground': {
      if (looseBallCount() < 8 && G.stacks.length < 26) {
        const c = clampGround(P.x0, P.y0 + 10);
        const nb = newStack(c[0], c[1], [22]);
        G.stacks.push(nb); layoutStack(nb);
        Snd.scoop(c[0]); stampPrint(c[0], c[1], persp(c[1]), 'scoop'); takeSnow(c[0], c[1], 30, 0.3);
        G.stat.balls++;
        holdStack(P, nb, 'roll');
        P.offX = 0; P.offY = 10;
      } else { P.mode = 'draw'; P.lx = P.x0; P.ly = P.y0; }
      return;
    }
    case 'sky': case 'tree': P.mode = 'swirl'; return;
    default: P.mode = 'none';
  }
}
function holdStack(P, st, mode) {
  P.mode = mode; P.obj = st;
  st.held = P.id; st.walk = null;
  P.offX = st.x - P.x; P.offY = st.y - P.y;
  if (mode === 'roll') { const L = st.L || layoutStack(st); P.offY = st.y - P.y; }
  P.lastHop = 0;
}
function holdItem(P, it) {
  P.mode = 'item'; P.obj = it;
  it.state = 'held'; it.vx = it.vy = it.vz = 0;
}
function hoverTargetForBall(st) {
  const L = st.L || layoutStack(st);
  const b = L.parts[0];
  let best = null;
  for (const o of G.stacks) {
    if (o === st || o.held) continue;
    const L2 = o.L || layoutStack(o);
    const h = L2.head;
    const d = Math.hypot(b.cx - h.cx, b.cy - h.cy);
    if (d < h.rx + b.rx * 1.0 && b.cy < h.cy + h.ry * 0.2) { if (!best || o.y > best.y) best = o; }
  }
  return best;
}
function hoverTargetForItem(x, y) {
  const sorted = G.stacks.slice().sort((a, b) => b.y - a.y);
  for (const st of sorted) {
    if (st.held) continue;
    const L = st.L || layoutStack(st);
    for (let i = L.n - 1; i >= 0; i--) {
      const q = L.parts[i];
      const dx = (x - q.cx) / (q.rx + 55), dy = (y - q.cy) / (q.ry + 65);
      if (dx * dx + dy * dy <= 1) return { st, zone: i === L.n - 1 ? 'head' : 'body' };
    }
    if (st.items.hat) { const h = L.head; if (Math.abs(x - h.cx) < h.rx && y < h.cy && y > h.cy - h.ry * 2) return { st, zone: 'head' }; }
  }
  return null;
}
function dragUpdate(dt) {
  for (const st of G.stacks) st.hoverGlow = false;
  for (const id in PTR) {
    const P = PTR[id];
    if (!P.mode) continue;
    const ivx = (P.x - P.px) / Math.max(dt, 0.001), ivy = (P.y - P.py) / Math.max(dt, 0.001);
    P.vx = lerp(P.vx, ivx, 0.35); P.vy = lerp(P.vy, ivy, 0.35);
    P.px = P.x; P.py = P.y;
    if (P.mode === 'roll' || P.mode === 'move') {
      const st = P.obj;
      if (!G.stacks.includes(st)) { delete PTR[id]; continue; }
      const tx = P.x + P.offX, ty = P.y + P.offY;
      const c = clampGround(tx, ty);
      const s0 = st.parts[0].s;
      const k = 1 - Math.exp(-dt * (P.mode === 'roll' ? 16 / (1 + Math.pow(s0 / 130, 2)) : 12));
      const ox = st.x, oy = st.y;
      st.x = lerp(st.x, c[0], k); st.y = lerp(st.y, c[1], k);
      const lift = Math.max(0, c[1] - ty);
      st.z = lerp(st.z, lift, k);
      if (P.mode === 'roll') {
        rollBall(st, st.x - ox, st.y - oy);
        const tgt = hoverTargetForBall(st);
        if (tgt) { tgt.hoverGlow = true; st.dispScale = approach(st.dispScale, persp(tgt.y) / persp(st.y), dt * 6); }
        else st.dispScale = approach(st.dispScale, 1, dt * 6);
        P.hover = tgt;
      } else {
        const d = Math.hypot(st.x - ox, st.y - oy);
        if (st.awake) {
          st.A.walkPh += d * 0.06;
          st.A.hop = Math.abs(Math.sin(st.A.walkPh)) * Math.min(14, d * 3);
          if (d > 0.5 && G.t - st.lastHopPrint > 0.25) { stampPrint(st.x, st.y, persp(st.y), 'hop'); st.lastHopPrint = G.t; }
        } else if (d > 0.5) { stampRoll(st.x, st.y + 2, st.parts[0].s * persp(st.y) * 0.8, Math.atan2(st.y - oy, st.x - ox)); if (Math.random() < 0.3) Snd.crunch(st.parts[0].s, 2, st.x); }
        const pd = puddleAt(st.x, st.y);
        if (pd && pd.frozen < 0.5 && d > 1 && Math.random() < 0.2) { pd.rip.push({ x: st.x - pd.x, y: st.y - pd.y, t: 0 }); Snd.splash(st.x); for (const pt of st.parts) pt.wet = Math.max(pt.wet, 0.6); }
      }
    } else if (P.mode === 'item') {
      const it = P.obj;
      const gy = clamp(P.y + 40, groundMinY(P.x), GROUND_MAXY);
      it.x = P.x; it.y = gy; it.z = Math.max(0, gy - (P.y - 46));
      const tg = hoverTargetForItem(P.x, P.y - 46);
      P.hover = tg;
      if (tg) { tg.st.hoverGlow = true; it.dispP = persp(tg.st.y); if (tg.st.awake) { tg.st.lookAt = { x: P.x, y: P.y - 46 }; tg.st.lookT = 0.5; } }
      else it.dispP = null;
    }
  }
}
function endDrag(P) {
  if (P.mode === 'roll' || P.mode === 'move') {
    const st = P.obj;
    if (!G.stacks.includes(st)) return;
    st.held = null;
    if (P.mode === 'roll') {
      const tgt = hoverTargetForBall(st);
      if (tgt) { stackOnto(st, tgt); return; }
      st.vx = clamp(P.vx * 0.6, -1400, 1400); st.vy = clamp(P.vy * 0.4, -700, 700);
      st.dispScale = 1;
    } else {
      const pd = puddleAt(st.x, st.y);
      if (pd && pd.frozen > 0.5) { st.vx = clamp(P.vx * 0.7, -900, 900); st.vy = clamp(P.vy * 0.3, -300, 300); if (st.awake) emote(st, 'slide', 2, { force: true }); }
      else if (pd && st.awake) { emote(st, 'laugh', 1.5, { force: true }); Snd.splash(st.x); addWater(st.x, st.y, 0.2); }
      // 誰かの隣に置いたらハグ
      if (st.awake) {
        for (const o of G.stacks) {
          if (o === st || !o.awake) continue;
          const d = Math.hypot(o.x - st.x, (o.y - st.y) * 2);
          const md = (o.parts[0].s * persp(o.y) + st.parts[0].s * persp(st.y));
          if (d < md * 1.05) {
            emote(st, 'love', 2.2, { force: true }); emote(o, 'love', 2.2, { force: true, quiet: true });
            friendUp(st, o, 1.5);
            const dx = st.x - o.x || 1;
            st.x = clamp(o.x + Math.sign(dx) * md * 0.95, GROUND_MINX, GROUND_MAXX);
            st.hugLean = -Math.sign(dx) * 0.08; o.hugLean = Math.sign(dx) * 0.08;
            setTimeout(() => { st.hugLean = 0; o.hugLean = 0; }, 2200);
            milestone('hug');
            break;
          }
        }
      }
    }
  } else if (P.mode === 'item') {
    const it = P.obj;
    it.dispP = null;
    const tg = hoverTargetForItem(P.x, P.y - 46);
    if (tg) {
      const slot = slotFor(it, tg.st, tg.zone, P.x);
      if (slot) { G.lastTouched = tg.st; G.lastTouchedT = G.t; sendItemTo(it, tg.st, slot, 0.3); return; }
    }
    // 少し外れても、近くの足りない雪だるまへ飛んでいく
    const r = pickReceiver(it.kind, P.x, P.y);
    if (r && Math.hypot(r.st.x - P.x, (r.st.y - P.y) * 0.8) < 420) { sendItemTo(it, r.st, r.slot, 0.45); return; }
    it.state = 'fly'; it.vx = P.vx * 0.3; it.vy = P.vy * 0.1; it.vz = 40;
  } else if (P.mode === 'swirl') {
    G.swirl = null;
    const n = 10;
    for (let i = 0; i < n; i++) { const gx = clamp(P.x + rand(-160, 160), 60, 1860); const gy = rand(Math.max(groundMinY(gx) + 20, 700), 1220); fx('flakeLand', gx, gy, { z: gy - P.y + rand(-60, 60), vx: rand(-20, 20), life: 20, size: rand(8, 14), vr: rand(-2, 2) }); }
    Snd.sparkle(P.x);
  }
}

function handleTap(tg, x, y) {
  G.stat.taps++;
  fx('tapring', x, y, { life: 0.45, size: 34 });
  switch (tg.type) {
    case 'hare': tapHare(); return;
    case 'bird': tapBird(tg.b); return;
    case 'owl': {
      Snd.hoot(); const o = CR.owl; o.blink = 1;
      const posts = LAYOUT.fencePosts.filter(px => Math.abs(px - o.x) > 60 && px < 1200);
      if (o.state === 'sit' && posts.length) { const px = pick(posts); o.tx = px; o.ty = LAYOUT.railTop(px) - 60; o.state = 'fly'; }
      for (const st of G.stacks) if (st.awake && Math.random() < 0.6) { st.lookAt = o; st.lookT = 2.5; emote(st, 'ooh', 1.5); }
      return;
    }
    case 'stack': tapStack(tg.st, tg.hit, x, y); return;
    case 'item': {
      const it = tg.it;
      it.z = Math.max(it.z, 6);
      if (!sendToReceiver(it, it.x, it.y)) { tossItem(it, rand(-60, 60), rand(-10, 30), 200); Snd.pop(x); }
      return;
    }
    case 'source': popFromSource(tg.src); return;
    case 'window': tapWindow(x, y); return;
    case 'door':
      // コンコン → 扉が開いて猫がのぞく
      Snd.tok(x); setTimeout(() => Snd.tok(x), 160);
      D.wreathSwing = 1;
      D.door = { t: 0 };
      setTimeout(() => { Snd.meow(1768); }, 650);
      chunks(rand(1720, 1860), rand(840, 880), 380, 3, 11, 50);
      G.prog.decor.window = Math.max(G.prog.decor.window, 0.8); G.prog.decorT.window = Math.max(G.prog.decorT.window, 0.8);
      for (const st of G.stacks) if (st.awake && Math.random() < 0.7) setTimeout(() => { st.lookAt = { x: 1768, y: 600 }; st.lookT = 2.5; emote(st, 'hello', 1.6); }, 500 + Math.random() * 500);
      return;
    case 'fence': {
      // 柵の雪がぱらぱら落ちる
      const ry = LAYOUT.railTop(x);
      for (let i = 0; i < 16; i++) fx('puff', x + rand(-70, 70), ry - 6 + rand(-6, 6), { vx: rand(-25, 25), vy: rand(40, 120), life: 1.3, size: rand(16, 30) });
      for (let i = 0; i < 5; i++) fx('spark', x + rand(-60, 60), ry - rand(0, 20), { life: 0.6, size: 9 });
      for (let i = 0; i < 3; i++) fx('chunk', x + rand(-40, 40), rand(545, 570), { z: rand(70, 130), vx: rand(-10, 10), vy: 0, vz: 0, life: 3, size: rand(6, 10) });
      Snd.tok(x); Snd.pat(x);
      for (const b of CR.birds) if (b.state === 'perch' && b.perch.kind === 'fence' && Math.abs(b.x - x) < 220) { b.perch.x = clamp(b.x + (b.x < x ? -70 : 70), 80, 1180); b.perch.y = LAYOUT.railTop(b.perch.x) - 13; b.state = 'fly'; Snd.chirp(b.x); }
      return;
    }
    case 'chimney':
      // ぽっぽっと煙の輪と火の粉
      for (let i = 0; i < 5; i++) setTimeout(() => { fx('smoke', LAYOUT.chimney.x + 26, LAYOUT.chimney.top - 6, { vx: rand(-15, 15), vy: -rand(70, 110), life: 3.5, size: 26 + i * 6, a: 2.6 }); Snd.pop(1616); }, i * 160);
      for (let i = 0; i < 8; i++) fx('spark', LAYOUT.chimney.x + 26 + rand(-20, 20), LAYOUT.chimney.top - rand(10, 60), { life: 0.9, size: 9, col: '#ffcf7a' });
      G.prog.decor.smoke = Math.max(G.prog.decor.smoke, 0.6); G.prog.decorT.smoke = Math.max(G.prog.decorT.smoke, 0.6);
      Snd.whoosh(x);
      chunks(1620, 860, 420, 3, 12, 80);
      return;
    case 'roof': case 'cabin':
      if (!knockIcicle(x)) { if (!(G.cornice > 0.3 && roofSlide())) chunks(clamp(x, 1180, 1880), rand(830, 880), 360, 4, 12, 60); }
      Snd.tok(x);
      return;
    case 'tree': shakeTree(tg.t); return;
    case 'sky': {
      const fl = nearestFlake(x, y);
      if (fl) { fl.y = -40; fx('crystal', x, Math.min(1200, groundMinY(x) + rand(60, 300)), { z: 0, life: 30, size: 20, vr: 1 }); const c = G.fx[G.fx.length - 1]; c.z = c.y - y; Snd.sparkle(x); return; }
      for (let i = 0; i < 12; i++) { const gx = clamp(x + rand(-140, 140), 60, 1860); const gy = rand(Math.max(groundMinY(gx) + 20, 680), 1220); fx('flakeLand', gx, gy, { z: gy - y + rand(-40, 40), vx: rand(-15, 15), life: 25, size: rand(10, 18), vr: rand(-2, 2) }); }
      for (let i = 0; i < 3; i++) { const gx = clamp(x + rand(-80, 80), 60, 1860), gy = rand(Math.max(groundMinY(gx) + 30, 720), 1200); fx('crystal', gx, gy, { z: gy - y + rand(-20, 20), life: 40, size: rand(22, 32), vr: rand(-1, 1) }); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; fx('spark', x + Math.cos(a) * rand(30, 70), y + Math.sin(a) * rand(20, 50), { life: 0.8, size: 12, col: i % 2 ? '#ffffff' : '#dfeaff' }); }
      Snd.sparkle(x);
      return;
    }
    case 'ground': default: tapGround(x, y);
  }
}
function shakeTree(t) {
  Snd.whoosh(t.x); Snd.rumble(t.x);
  for (let i = 0; i < 26; i++) fx('puff', t.x + rand(-t.w * 0.4, t.w * 0.4), t.y - t.h * rand(0.1, 0.8), { vx: rand(-20, 20), vy: rand(20, 90), life: 1.4, size: rand(14, 30) });
  for (let i = 0; i < 5; i++) { const gx = clamp(t.x + rand(-t.w * 0.4, t.w * 0.4), 0, W); fx('chunk', gx, rand(545, 575), { z: rand(80, 220), vx: rand(-20, 20), vy: 0, vz: 0, life: 3, size: rand(8, 16) }); }
  for (const b of CR.birds) if (b.state === 'perch' && Math.abs(b.x - t.x) < 300) birdTakeOff(b, false);
  if (Math.random() < 0.5 && CR.birds.length < 4) spawnBird();
  for (const st of G.stacks) if (st.awake && Math.random() < 0.5) { st.lookAt = { x: t.x, y: t.y - t.h * 0.5 }; st.lookT = 2; }
}
function tapGround(x, y) {
  const pd = puddleAt(x, y);
  if (pd) {
    if (pd.frozen > 0.5) { pd.seed += 1.3; Snd.tinkle(x); fx('spark', x, y, { life: 0.6, size: 12 }); }
    else { pd.rip.push({ x: x - pd.x, y: y - pd.y, t: 0 }); pd.rip.push({ x: x - pd.x + 4, y: y - pd.y, t: -0.2 }); Snd.splash(x); stampDamp(x, y, 50 * persp(y)); }
    return;
  }
  const p = persp(y);
  const c = clampGround(x, y);
  if (y > groundMinY(x) - 40 && looseBallCount() < 8 && G.stacks.length < 26) {
    const nb = newStack(c[0], c[1], [rand(22, 30)]);
    nb.z = 30;
    G.stacks.push(nb); layoutStack(nb);
    Snd.scoop(x); stampPrint(c[0], c[1] + 4, p, 'scoop'); takeSnow(c[0], c[1], 30, 0.35);
    puff(c[0], c[1] - 10 * p, 4, 30 * p);
    G.stat.balls++;
    logEv('scoop');
  } else {
    stampPrint(c[0], c[1], p, 'mitten', rand(-0.4, 0.4));
    Snd.pat(x); puff(c[0], c[1] - 6, 3, 24 * p);
  }
}
function nextNeed(st) {
  const I = st.items;
  if (!I.hat) return { t: 'hat', v: pick(G.prog.hats) };
  if (!I.scarf) return { t: 'scarf', v: pick(G.prog.scarves) };
  if (!I.nose) return { t: 'carrot', v: 0 };
  if (!I.armL || !I.armR) return { t: 'twig', v: 0 };
  if (!I.buttons.length) return { t: 'coal', v: 0 };
  return { t: 'heart', v: 0 };
}
function tapStack(st, hit, x, y) {
  const L = st.L || layoutStack(st);
  if (isChar(st)) { G.lastTouched = st; G.lastTouchedT = G.t; }
  // なでた跡（ずっと残る）
  const q = L.parts[hit.part !== undefined ? hit.part : L.n - 1];
  const pi = hit.part !== undefined ? hit.part : L.n - 1;
  const pt = st.parts[pi];
  const lx = clamp((x - q.cx) / q.rx, -0.9, 0.9), ly = clamp(-(y - q.cy) / q.ry, -0.9, 0.9);
  const lz = Math.sqrt(Math.max(0.05, 1 - lx * lx - ly * ly));
  if (pt && (hit.zone === 'body' || hit.zone === 'head')) {
    const v = matTApply(pt.M, lx, ly * CT + lz * STL, -ly * STL + lz * CT);
    pt.marks.push({ v, k: 'pat', sz: 0.12 });
    if (pt.marks.length > 14) pt.marks.shift();
    pt.ver++;
  }
  Snd.pat(x);
  if (isBall(st)) {
    st.A.sqv = -2.2;
    st.vx += (st.x - x) * 2; st.vy += rand(-10, 10);
    puff(x, y, 3, 20 * L.p);
    return;
  }
  if (!st.awake) {
    emote(st, 'peek', 1.4, { force: true });
    Snd.emote('yawn', topPart(st).s, st.x);
    st.bubble = { icon: nextNeed(st), t: 0, dur: 2.6 };
    st.A.sqv = -1.5;
    setTimeout(() => { if (!st.awake) { st.emo = 'sleep'; st.emoT = 0; } }, 1500);
    return;
  }
  st.affection += 0.3;
  if (G.t - st.tapT > 2.5) st.tapN = 0;
  st.tapN++; st.tapT = G.t;
  st.lookAt = { x, y: y - 300 }; st.lookT = 0.1;
  switch (hit.zone) {
    case 'hat': st.A.hatV = 340; st.A.hatHop = 1; st.A.hatSpin = (Math.random() < 0.5 ? -1 : 1) * 0.9; emote(st, 'surprise', 1.1, { force: true }); Snd.fluff(x); fx('burst', x, y - 20, { life: 0.4, size: 30 }); return;
    case 'nose': emote(st, 'sneeze', 1.2, { force: true }); return;
    case 'armL': case 'armR': emote(st, 'hello', 1.8, { force: true }); fx('note', x, y - 30, { vy: -40, life: 1.2, size: 18, col: '#5b6fa8' }); return;
    case 'scarf': emote(st, 'love', 1.8, { force: true }); if (st.items.scarf && st.items.scarf.rope) for (const n of st.items.scarf.rope) n.px -= 9; return;
    case 'body': emote(st, 'laugh', 1.5, { force: true }); st.A.tapShake = 0.8; puff(x, y, 4, 26 * L.p); return;
  }
  if (st.bubble === null && Math.random() < 0.5 && dressCount(st) < 6) st.bubble = { icon: nextNeed(st), t: 0, dur: 2.2 };
  if (st.tapN >= 7) emote(st, 'angry', 1.8, { force: true });
  else if (st.tapN >= 4) emote(st, 'dizzy', 1.6, { force: true });
  else emote(st, st.tapN % 2 ? 'giggle' : 'joy', 1.3, { force: true });
}

// ---------------------------------------------------------------- 更新
let last = 0, perfAcc = 0, perfN = 0, lowered = 0;
function update(dt) {
  updateWeather(dt);
  groundUpdate(dt);
  updateFlakes(dt);
  dragUpdate(dt);
  directorUpdate(dt);
  updateCritters(dt);
  for (const st of G.stacks) updateStack(st, dt);
  for (const it of G.items) updateItem(it, dt);
  G.items = G.items.filter(i => i.state !== 'dead');
  updatePuddles(dt);
  updateFx(dt);
  updateProj(dt);
  if (G.focus && G.t - G.focus.t > 4) G.focus = null;
  Snd.ambient(G.W.wind + G.W.gust * 0.6 + G.W.heavy * 0.3, G.W.night);
}

// ---------------------------------------------------------------- 描画
function drawSkyDyn() {
  const w = G.W;
  // 晴れ間の光
  if (w.sun > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = w.sun * 0.55;
    ctx.drawImage(softDot('#ffe0a8', 128, 0.1), 700, -260, 700, 520);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
function drawNightSky() {
  const w = G.W;
  // 星
  if (w.night > 0.05) {
    const r = mkRng(7);
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = r() * 90;
      if (y > ridgeY(x, { base: 70, amp: 80, f: 0.0014, seed: 3 }) - 4) continue;
      const tw = 0.5 + 0.5 * Math.sin(G.t * (1 + r() * 2) + i);
      ctx.globalAlpha = w.night * (0.4 + 0.6 * tw);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // オーロラ
  if (w.aurora > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      const cols = ['rgba(90,240,190,', 'rgba(120,200,255,', 'rgba(220,140,230,'];
      for (let x = 0; x <= W; x += 30) {
        const y = 40 + b * 22 + Math.sin(x * 0.004 + G.t * 0.3 + b) * 30 + Math.sin(x * 0.011 - G.t * 0.5) * 12;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W; x >= 0; x -= 30) { const y = 40 + b * 22 + Math.sin(x * 0.004 + G.t * 0.3 + b) * 30 + 70 + Math.sin(x * 0.02 + G.t) * 10; ctx.lineTo(x, y); }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, 20, 0, 200);
      g.addColorStop(0, cols[b] + '0)'); g.addColorStop(0.5, cols[b] + (0.22 * w.aurora) + ')'); g.addColorStop(1, cols[b] + '0)');
      ctx.fillStyle = g; ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
function drawGrade() {
  const w = G.W, Pp = progressP();
  // 青い夕暮れの基調
  const night = w.night;
  if (night > 0.01 || w.dawn > 0.02) {
    ctx.globalCompositeOperation = 'multiply';
    const base = mixRGB([255, 255, 255], [72, 84, 146], night * 0.85);
    const col = mixRGB(base, [250, 222, 230], w.dawn * 0.6);
    ctx.fillStyle = rgbStr(col);
    ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.globalCompositeOperation = 'source-over';
  }
  // 晴れ：暖かい光
  if (w.sun > 0.02) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(255,200,140,' + (w.sun * 0.35) + ')';
    ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.translate(900 + i * 170, -100); ctx.rotate(0.38 + i * 0.05);
      const g = ctx.createLinearGradient(-60, 0, 60, 0);
      g.addColorStop(0, 'rgba(255,230,180,0)'); g.addColorStop(0.5, 'rgba(255,230,180,' + (0.06 * w.sun) + ')'); g.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = g; ctx.fillRect(-60, 0, 120, 1500);
      ctx.restore();
    }
    // 雪面のきらめき
    const r = mkRng(Math.floor(G.t * 3));
    ctx.fillStyle = 'rgba(255,255,255,' + w.sun + ')';
    for (let i = 0; i < 40; i++) { const x = r() * W, y = 620 + r() * 650; ctx.fillRect(x, y, 2.5, 2.5); }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (w.dawn > 0.02) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(255,170,190,' + (w.dawn * 0.3) + ')';
    ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.globalCompositeOperation = 'source-over';
  }
  // 吹雪の霧
  const fogA = 0.14 * w.heavy;
  if (fogA > 0.005) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(214,222,238,' + fogA * 1.4 + ')'); g.addColorStop(0.5, 'rgba(214,222,238,' + fogA + ')'); g.addColorStop(1, 'rgba(214,222,238,' + fogA * 0.5 + ')');
    ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
  }
}
// 背景＋地面の跡を低頻度で合成（毎フレームの全画面描画を減らす）
function composeBg(force) {
  const fog = Math.round((0.13 * (1 - progressP())) * 200) / 200;
  if (!force && compT >= 0 && G.t - compT < 0.12) return;
  if (!force && !GR.trackDirty && !GR.dirty && fog === compFog && compT >= 0) return;
  compT = G.t; compFog = fog; GR.trackDirty = false;
  const c = compCtx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(bgCanvas, OX, OY);
  c.setTransform(S, 0, 0, S, OX, OY);
  drawGroundLayers(c);
  // 青い夕暮れの色調（背景だけに。雪だるまは明るく浮かぶ）
  c.globalCompositeOperation = 'multiply';
  const tg = c.createLinearGradient(0, 0, 0, H);
  tg.addColorStop(0, 'rgb(222,226,246)'); tg.addColorStop(0.45, 'rgb(230,233,248)'); tg.addColorStop(1, 'rgb(224,224,242)');
  c.fillStyle = tg; c.fillRect(-10, -10, W + 20, H + 20);
  c.globalCompositeOperation = 'source-over';
  if (fog > 0.004) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(214,222,238,' + fog * 1.5 + ')'); g.addColorStop(0.5, 'rgba(214,222,238,' + fog + ')'); g.addColorStop(1, 'rgba(214,222,238,' + fog * 0.4 + ')');
    c.fillStyle = g; c.fillRect(-10, -10, W + 20, H + 20);
  }
}
function render() {
  composeBg(false);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(compCanvas, 0, 0);
  resetT(ctx);
  drawSkyDyn();
  drawFx(ctx, 'sky');
  drawCabinDyn(ctx);
  drawSourceContents(ctx);
  for (const b of CR.birds) if (b.perch.kind === 'fence' || b.state !== 'perch') if (b.y < 600) drawBird(ctx, b);
  drawSquirrel(ctx);
  drawOwl(ctx);
  for (const p of G.puddles) drawPuddle(ctx, p);
  drawFlakes(ctx, 'back0');
  // 奥行き順に
  const list = [];
  for (const st of G.stacks) if (!st.held) list.push([st.y, 0, st]);
  for (const it of G.items) if (it.state === 'ground' || it.state === 'fly') list.push([it.y, 1, it]);
  if (CR.hare) list.push([CR.hare.y, 2, CR.hare]);
  list.sort((a, b) => a[0] - b[0]);
  for (const e of list) {
    if (e[1] === 0) { drawStack(ctx, e[2]); for (const b of CR.birds) if (b.perch.st === e[2] && b.state === 'perch') drawBird(ctx, b); }
    else if (e[1] === 1) drawItem(ctx, e[2]);
    else drawHare(ctx);
  }
  for (const b of CR.birds) if (b.state !== 'perch' && b.y >= 600) drawBird(ctx, b);
  drawFx(ctx, 'ground');
  // 持っているものは一番手前
  for (const st of G.stacks) if (st.held) drawStack(ctx, st);
  for (const it of G.items) if (it.state === 'held') drawItem(ctx, it);
  for (const it of G.items) if (it.state === 'homing') drawHoming(ctx, it);
  drawProj(ctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(fgCanvas, OX + FG.x * S, OY + FG.y * S);
  resetT(ctx);
  drawFx(ctx, 'air');
  drawFlakes(ctx, 'back');
  drawGrade();
  drawNightSky();
  drawLights(ctx);
  drawFlakes(ctx, 'front');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(vigCanvas, 0, 0, CW, CH);
  resetT(ctx);
  drawScreenSplats(ctx);
  drawHint(ctx);
}

function frame(ts) {
  const now = ts / 1000;
  let dt = last ? now - last : 0.016;
  last = now;
  perfAcc += dt; perfN++;
  if (perfN >= 60) {
    const avg = perfAcc / perfN; perfAcc = 0; perfN = 0;
    if (avg > 0.024 && DPR > 1.05 && lowered < 3) { DPR = Math.max(1, DPR * 0.8); lowered++; layoutCanvas(); }
  }
  dt = clamp(dt, 0, 0.05);
  G.dt = dt; G.t += dt; G.frame++;
  try { update(dt); render(); } catch (err) { console.error(err); G.lastErr = String(err && err.stack || err); }
  requestAnimationFrame(frame);
}

let rT = null;
window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(layoutCanvas, 200); });
layoutCanvas();
initWorld();
requestAnimationFrame(frame);

// 自動テスト用の窓口（画面には何も出ない）
window.__snow = {
  G, CR, D, GR,
  toScreen(x, y) { return [(x * S + OX) / DPR, (y * S + OY) / DPR]; },
  summary() {
    return {
      t: Math.round(G.t * 10) / 10,
      stacks: G.stacks.map(s => ({ id: s.id, x: Math.round(s.x), y: Math.round(s.y), parts: s.parts.map(p => Math.round(p.s)), awake: s.awake, emo: s.emo, items: Object.keys(s.items).filter(k => k === 'buttons' ? s.items.buttons.length : s.items[k]) })),
      items: G.items.map(i => ({ kind: i.kind, state: i.state, x: Math.round(i.x), y: Math.round(i.y) })),
      puddles: G.puddles.length, fx: G.fx.length, score: G.prog.score, flags: Object.keys(G.prog.flags),
      weather: Object.fromEntries(Object.entries(G.W).map(([k, v]) => [k, Math.round(v * 100) / 100])),
      phase: D.phaseK, birds: CR.birds.length, hare: !!CR.hare, err: G.lastErr || null,
    };
  },
  depthSum() { let s = 0; for (const d of GR.d) s += d; return s; },
  advance(sec) { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) { G.dt = 1 / 30; G.t += G.dt; update(G.dt); } },
};
