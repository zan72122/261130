'use strict';
/* ふわふわ雲の床屋さん：ゲームループ・入力・出来事 */
(function () {
  const TAU = U.TAU;
  const cv = document.getElementById('c'); const ctx = cv.getContext('2d');
  let view = { s: 1, ox: 0, oy: 0, dpr: 1, q: 1 };
  const G = (window.G = { ready: false, frames: 0, errors: [] });

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * view.q;
    const w = window.innerWidth, h = window.innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const s = Math.min(w / L.W, h / L.H);
    view = { s, ox: (w - L.W * s) / 2, oy: (h - L.H * s) / 2, dpr, q: view.q, w, h };
  }
  window.addEventListener('resize', resize);
  resize();
  const toWorld = (cx, cy) => [(cx - view.ox) / view.s, (cy - view.oy) / view.s];

  // ---------- 世界の物 ----------
  const tools = {}; // 机の上の道具
  const mobiles = [];
  const bgClouds = [];
  const skyWisps = [];
  let rainbowArc = 0, rainbowT = 0; let balloon = null; let shooting = null; let moonFace = 0;
  let glassesDrop = null; // 床屋さんのめがねが飛んだ事件
  let hint = { t: 0, kind: 0, show: 0 };

  function makeTool(kind, sp, x, y) { tools[kind] = { kind, sp, hx: x, hy: y, x, y, held: null, rot: 0, bump: 0, use: 0 }; }
  function addMobile(x, len, kind, ci) { mobiles.push({ x, len, kind, ci, a: U.rand(-0.1, 0.1), av: 0, glow: 0, lit: false }); }

  function initWorld() {
    makeTool('mirror', SP.mirror, L.tools.mirror.x, L.tools.mirror.y);
    makeTool('comb', SP.comb, L.tools.comb.x, L.tools.comb.y);
    makeTool('bowl', SP.bowl, L.tools.bowl.x + 4, L.tools.bowl.y);
    makeTool('brush', SP.brush, L.tools.brush.x, L.tools.brush.y);
    makeTool('spray', SP.spray, L.tools.spray.x, L.tools.spray.y);
    tools.mirror.rot = -0.18; tools.comb.rot = 0.08;
    addMobile(312, 96, 'cloud', 0); addMobile(470, 70, 'star', 0); addMobile(400, 140, 'star', 1);
    const cl = [[60, 70, 0, 0.9], [1270, 40, 1, 1], [1000, 120, 2, 0.8], [1380, 330, 3, 0.75], [120, 300, 4, 0.7], [1240, 640, 3, 0.65], [170, 660, 4, 0.6], [880, 30, 2, 0.55]];
    for (const c of cl) bgClouds.push({ x: c[0], y: c[1], v: c[2], s: c[3], sp: U.rand(2, 5) * (Math.random() < 0.5 ? -1 : 1) });
    Town.init();
    // 最初のお客さん
    const c0 = new Cloudling('fuwa', 'sideR'); c0.state = 'seated'; c0.x = L.chair.x; c0.y = L.chair.y; c0.s = 1; c0.capeOn = 1;
    Customer.cur = c0; c0.computeHair(0);
  }

  // ---------- 入力 ----------
  const ptrs = new Map();
  let tapCount = 0; G.input = 0;
  function onDown(e) {
    e.preventDefault(); A.init();
    const [x, y] = toWorld(e.clientX, e.clientY);
    const p = { id: e.pointerId, x, y, sx: x, sy: y, px: x, py: y, t0: W.t, mode: null, obj: null, moved: 0, vx: 0, vy: 0 };
    ptrs.set(e.pointerId, p); W.idle = 0; G.input++; hint.show = 0; hint.t = 0;
    if (Customer.cur) Customer.cur.sleepy = 0;
    pick(p);
    try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  }
  function onMove(e) {
    const p = ptrs.get(e.pointerId); if (!p) return; e.preventDefault();
    const [x, y] = toWorld(e.clientX, e.clientY); p.px = p.x; p.py = p.y; p.x = x; p.y = y; p.moved += Math.hypot(x - p.px, y - p.py); W.idle = 0;
  }
  function onUp(e) {
    const p = ptrs.get(e.pointerId); if (!p) return; e.preventDefault(); A.init();
    release(p); ptrs.delete(e.pointerId);
    if (e.type === 'pointerup' && ptrs.size === 0) setTimeout(tryFullscreen, 50);
  }
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  for (const ev of ['touchend', 'touchstart', 'click']) document.addEventListener(ev, () => A.init(), { passive: true });
  document.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());
  let fsTried = false;
  function tryFullscreen() { if (fsTried) return; fsTried = true; const el = document.documentElement; const f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) { try { const r = f.call(el); if (r && r.catch) r.catch(() => { }); } catch (_) { } } }

  function toolAt(x, y) {
    for (const k of ['spray', 'brush', 'comb', 'bowl', 'mirror']) { const t = tools[k]; if (t.held) continue; const h = t.sp.h * 0.92, w = t.sp.w * 0.55; if (Math.abs(x - t.x) < w * 0.5 + 10 && y < t.y + 8 && y > t.y - h) return t; }
    return null;
  }
  function pick(p) {
    const { x, y } = p; const cl = Customer.cur;
    // 泡
    const b = FX.hitBubble(x, y); if (b) { FX.pop(b, true); p.mode = 'done'; return; }
    // めがね事件
    if (glassesDrop && Math.hypot(x - glassesDrop.x, y - glassesDrop.y) < 50) { returnGlasses(); p.mode = 'done'; return; }
    // 机の道具
    const t = toolAt(x, y); if (t) { p.mode = 'tool'; p.obj = t; t.held = p; t.grabDX = t.x - x; t.grabDY = t.y - y; A.boing(); return; }
    // 糸巻き（ケープの色）
    for (let i = 0; i < 3; i++) { const s = L.spools[i]; if (Math.abs(x - s.x) < 22 && y > s.y - 50 && y < s.y + 6) { p.mode = 'tap'; p.obj = { kind: 'spool', i }; return; } }
    if (Math.abs(x - L.towel.x) < 44 && y > L.towel.y - 64 && y < L.towel.y + 6) { p.mode = 'tap'; p.obj = { kind: 'towel' }; return; }
    // 雲のかけら
    const c = FX.hitClump(x, y); if (c) { p.mode = 'clump'; p.obj = c; c.held = true; c.hx = c.x - x; c.hy = c.y - y; A.poff(0.5); return; }
    // はさみ
    if (SC.hit(x, y) && !SC.auto) { p.mode = 'scissors'; SC.held = p; SC.gx = SC.x - x; SC.gy = SC.y - y; A.snip(); return; }
    // お客さん
    if (cl && cl.state === 'seated' && cl.hitAny(x, y)) {
      const [hx, hy] = cl.headPos(); const sc = cl.s * cl.T.scale;
      const onFace = Math.abs(x - hx) < 80 * sc && y > hy - 20 * sc && y < hy + 90 * sc && !cl.hitHair(x, y, -4);
      if (onFace) { p.mode = 'face'; return; }
      p.mode = 'scissors'; SC.held = p; SC.gx = 0; SC.gy = 0; SC.x = x; SC.y = y; SC.open = 0.35; return;
    }
    // 床屋さん
    if (Barber.hit(x, y)) { p.mode = 'tap'; p.obj = { kind: 'barber' }; return; }
    // 吊り飾り
    for (const m of mobiles) { const [mx, my] = mobilePos(m); if (Math.hypot(x - mx, y - my) < 34) { p.mode = 'tap'; p.obj = { kind: 'mobile', m }; return; } }
    // 待っているお客さん
    for (const q of Customer.queue) { if (Math.hypot(x - q.x, y - (q.y - 100 * q.s)) < 110 * q.s) { p.mode = 'tap'; p.obj = { kind: 'queue', q }; return; } }
    for (const q of Customer.sky) { if (Math.hypot(x - q.x, y - q.y) < 70 * q.s + 20) { p.mode = 'tap'; p.obj = { kind: 'sky', q }; return; } }
    if (balloon && Math.hypot(x - balloon.x, y - balloon.y) < 70) { p.mode = 'tap'; p.obj = { kind: 'balloon' }; return; }
    // 頭のまわりから始めたなでる動きもはさみにする
    if (cl && cl.state === 'seated') { const [hx, hy] = cl.headPos(); if (Math.hypot(x - hx, (y - hy) * 1.1) < 250 && y < hy + 60 && x < 880) { p.mode = 'scissors'; SC.held = p; SC.gx = 0; SC.gy = 0; SC.x = x; SC.y = y; SC.open = 0.35; return; } }
    // 町か空
    p.mode = y > 700 ? 'town' : 'sky';
  }
  function release(p) {
    const dur = W.t - p.t0; const tap = p.moved < 14 && dur < 0.6; const cl = Customer.cur;
    if (p.mode === 'tool') { const t = p.obj; t.held = null; if (tap) toolTap(t); A.spray(false); A.brush(false); }
    else if (p.mode === 'scissors') { SC.held = false; if (tap && cl) snipAt(p.x, p.y, 18); }
    else if (p.mode === 'clump') { const c = p.obj; c.held = false; c.vx = U.clamp(p.vx, -300, 300); c.vy = U.clamp(p.vy, -200, 200); }
    else if (p.mode === 'face' && cl) { if (tap) boop(cl, p.x, p.y); }
    else if (p.mode === 'tap' && p.obj) tapObj(p.obj, p);
    else if (p.mode === 'town') { if (tap) { if (!Town.tap(p.x, p.y)) { if (Town.plant(p.x, p.y)) FX.sparkle(p.x, p.y - 5, 2, '220,255,200'); } } }
    else if (p.mode === 'sky') { if (tap) skyTap(p.x, p.y); }
  }
  function updatePointers(dt) {
    const cl = Customer.cur;
    for (const p of ptrs.values()) {
      // 小さな的（飾り・床屋さんなど）から始まっても、なでる動きになったら「はさみ」か「風」に切り替える
      if (p.mode === 'tap' && p.moved > 18 && !(p.obj && (p.obj.kind === 'spool' || p.obj.kind === 'towel'))) {
        const near = cl && cl.state === 'seated' && (() => { const [hx, hy] = cl.headPos(); return Math.hypot(p.x - hx, (p.y - hy) * 1.1) < 250 && p.y < hy + 60; })();
        if (near && !SC.held) { p.mode = 'scissors'; SC.held = p; SC.gx = 0; SC.gy = 0; SC.x = p.x; SC.y = p.y; } else p.mode = p.y > 700 ? 'town' : 'sky';
        p.obj = null;
      }
      const dx = p.x - (p.lx ?? p.x), dy = p.y - (p.ly ?? p.y); p.vx = U.lerp(p.vx, dx / Math.max(dt, 0.001), 0.3); p.vy = U.lerp(p.vy, dy / Math.max(dt, 0.001), 0.3);
      const ax = p.lx ?? p.x, ay = p.ly ?? p.y; p.lx = p.x; p.ly = p.y;
      if (p.mode === 'scissors') {
        SC.x = p.x + SC.gx; SC.y = p.y + SC.gy;
        const sp = Math.hypot(dx, dy); SC.ph += sp * 0.08; SC.open = 0.06 + Math.abs(Math.sin(SC.ph)) * 0.32;
        const tr = U.clamp(-2.32 + U.clamp(p.vx * 0.0006, -0.4, 0.4), -2.9, -1.7); SC.rot += (tr - SC.rot) * dt * 4;
        if (sp > 0.5) { if (cl && cl.state === 'seated') cutPath(ax + SC.gx, ay + SC.gy, SC.x, SC.y); if (Math.sin(SC.ph) * Math.sin(SC.ph - sp * 0.08) < 0) A.snip(); }
      } else if (p.mode === 'tool') useTool(p.obj, p, ax, ay, dt);
      else if (p.mode === 'clump') { const c = p.obj; if (!clumpsHas(c)) { p.mode = 'done'; continue; } c.x = p.x + c.hx * 0.6; c.y = p.y + c.hy * 0.6; c.hx *= 0.97; c.hy *= 0.97; }
      else if (p.mode === 'sky' || p.mode === 'town') {
        const sp = Math.hypot(dx, dy);
        if (p.moved > 14 && sp > 0.5) {
          if (p.mode === 'sky') { W.gust = U.clamp(W.gust + dx * 2, -260, 260); if (Math.random() < 0.4) skyWisps.push({ x: p.x, y: p.y, vx: dx * 8, vy: dy * 4, life: 1, rot: Math.atan2(dy, dx), s: U.rand(0.8, 1.4) }); for (const m of mobiles) m.av += dx * 0.002; A.whoosh();
            for (const q of Customer.sky) if (Math.hypot(q.x - p.x, q.y - p.y) < 150) { q.vx = (q.vx || 0) + dx * 3; }
            for (const c of bgClouds) if (Math.abs(c.x - p.x) < 220 && Math.abs(c.y - p.y) < 160) c.x += dx * 0.4;
          } else { p.plantAcc = (p.plantAcc || 0) + sp; if (p.plantAcc > 26) { p.plantAcc = 0; if (Town.plant(p.x + U.rand(-6, 6), p.y + U.rand(-3, 3), true)) { A.plant(); } } W.gust = U.clamp(W.gust + dx * 0.6, -120, 120); }
        }
      }
    }
  }
  function clumpsHas(c) { return FX.clumps.indexOf(c) >= 0; }

  // ---------- 髪を切る ----------
  function cutPath(ax, ay, bx, by) {
    const cl = Customer.cur; const res = cl.cutSeg(ax, ay, bx, by, 9); if (!res.length) return;
    let total = 0;
    for (const r of res) {
      total += r.removed.length; const kind = precipKind(cl, r); FX.clumpFrom(r, cl, kind.k, kind.hue);
    }
    A.poff(total * 0.2); onCut(cl, res, total);
  }
  function snipAt(x, y, rad) {
    const cl = Customer.cur; if (!cl || cl.state !== 'seated') return; SC.open = 0.02;
    const res = cl.cutSeg(x - 6, y - 6, x + 6, y + 6, rad); A.snip();
    if (res.length) { let total = 0; for (const r of res) { total += r.removed.length; const k = precipKind(cl, r); FX.clumpFrom(r, cl, k.k, k.hue); } A.poff(1); onCut(cl, res, total); }
  }
  function precipKind(cl, r) {
    let dye = 0, hx = 0, hy = 0;
    for (const p of r.removed) { dye += p.d; if (p.d > 0.05) { hx += Math.cos(p.h * Math.PI / 180) * p.d; hy += Math.sin(p.h * Math.PI / 180) * p.d; } }
    dye /= r.removed.length;
    if (dye > 0.28) return { k: 'color', hue: ((Math.atan2(hy, hx) * 180 / Math.PI) + 360) % 360 };
    if (r.tf.foam > 0.3) return { k: 'bubble' };
    if (r.tf.fluff > 0.45) return { k: 'snow' };
    if (cl.T.drop) return { k: cl.T.drop };
    if (W.night > 0.5 || W.coldBoost > 0) return { k: 'snow' };
    return { k: 'rain' };
  }
  let cutCombo = 0, comboT = 0;
  function onCut(cl, res, total) {
    cutCombo += res.length; comboT = 1.2; W.idle = 0;
    const big = res.length >= 4 || total >= 7;
    if (cl.avgLen() < 0.7 && W.t - cl.lastShy > 14) { cl.lastShy = W.t; cl.setExpr('shy', 3.2); Barber.setExpr('surprised', 1.5, 'cheeks'); setTimeout(() => Barber.setExpr('laugh', 1.6, 'clap'), 1400); return; }
    if (big) {
      if (cl.key === 'kaminari' && cl.mood < 0) cl.setExpr('surprised', 1.2); else cl.setExpr(cl.key === 'wata' || cl.key === 'baby' ? 'giggle' : 'surprised', 1.0);
      Barber.setExpr('surprised', 1.0, 'cheeks');
    } else if (Math.random() < (cl.key === 'wata' ? 0.7 : 0.3)) cl.setExpr(cl.mood < -0.25 ? (cl.key === 'ame' ? 'wipe' : 'puzzled') : 'giggle', 0.9);
    if (cutCombo > 10) { cutCombo = 0; cl.setExpr(cl.mood > 0 ? 'happy' : 'curious', 1.4); Barber.setExpr('happy', 1.4, Math.random() < 0.5 ? 'clap' : 'cheer'); }
  }
  function boop(cl, x, y) {
    W.idle = 0; cl.boops = (cl.boops || 0) + 1;
    const kinds = cl.mood < -0.25 ? ['puzzled', 'boop', 'giggle'] : ['boop', 'giggle', 'happy', 'wave'];
    cl.setExpr(cl.boops % 4 === 3 ? 'clap' : kinds[cl.boops % kinds.length], 1.2); cl.mood += 0.05; cl.styleCount += 0.5;
    FX.sparkle(x, y, 4, '255,220,230'); for (const tf of cl.tufts) tf.wobV += (Math.random() - 0.5) * 5;
    // 頭をなでると少しだけ髪から雪/雨がこぼれる
    const k = precipKind(cl, { removed: [{ d: 0, h: 0 }], tf: cl.tufts[0] }).k; for (let i = 0; i < 3; i++) FX.spawn(k === 'color' ? 'rain' : k, cl.x + U.rand(-80, 80), cl.y - 120, { hue: 200 });
  }

  // ---------- 道具 ----------
  function useTool(t, p, ax, ay, dt) {
    t.x = p.x + t.grabDX; t.y = p.y + t.grabDY; const cl = Customer.cur; const seated = cl && cl.state === 'seated';
    const dx = p.x - ax, dy = p.y - ay; const sp = Math.hypot(dx, dy);
    t.rot += ((t.kind === 'spray' ? -0.15 : U.clamp(dx * 0.02, -0.5, 0.5)) - t.rot) * dt * 6;
    if (t.kind === 'comb') {
      const tx = t.x + 14, ty = t.y - 60;
      if (seated && sp > 0.5) { const n = cl.comb(tx, ty, p.vx, p.vy, 40); if (n) { A.comb(); cl.styleCount += 0.03; if (Math.random() < dt * 1.5) cl.setExpr(cl.key === 'kaminari' && cl.mood < 0 ? 'grumpy' : 'giggle', 0.8); } }
    } else if (t.kind === 'brush') {
      const tx = t.x, ty = t.y - 92;
      if (seated && sp > 0.5) { const n = cl.brush(tx, ty, p.vx, p.vy, 44); A.brush(n > 0); if (n) { cl.styleCount += 0.03; cl.sneezeBuild += dt; if (Math.random() < dt * 4) FX.sparkle(tx, ty, 1, cl.key === 'kaminari' ? '255,240,150' : '255,255,255'); if (cl.key === 'kaminari' && Math.random() < dt * 3) { FX.spawn('spark', tx + U.rand(-30, 30), ty, {}); } if (cl.sneezeBuild > 1.6) { cl.sneezeBuild = 0; sneeze(cl); } } } else A.brush(false);
    } else if (t.kind === 'spray') {
      t.sprayT = (t.sprayT || 0) + dt; const hue = (W.t * 70) % 360; const nx = t.x + 30, ny = t.y - 104;
      const tgt = cl ? cl.headPos() : [652, 250]; let ax2 = tgt[0] - 40 - nx, ay2 = tgt[1] - 60 - ny; const l = Math.hypot(ax2, ay2) || 1;
      if (l > 400 || nx > tgt[0]) { ax2 = 1; ay2 = -0.3; } else { ax2 /= l; ay2 /= l; }
      if (Math.random() < dt * 30) { FX.mistAt(nx, ny, ax2 * U.rand(160, 260) + U.rand(-30, 30), ay2 * U.rand(160, 260) + U.rand(-30, 30), hue + U.rand(-15, 15)); }
      A.spray(true, hue % 360); t.use = 1;
    } else if (t.kind === 'mirror' || t.kind === 'bowl') {
      // 持って顔の前にかざすと反応
      if (seated && t.kind === 'mirror' && cl.hitHead(t.x, t.y - 70, 20) && !t.shown) { t.shown = true; mirrorReact(cl); }
      if (seated && t.kind === 'bowl' && cl.hitAny(t.x, t.y - 20) && !t.shown) { t.shown = true; lather(cl); }
    }
  }
  function toolTap(t) {
    const cl = Customer.cur; const seated = cl && cl.state === 'seated'; t.bump = 1; t.shown = false;
    if (t.kind === 'spray') { // 机からシュッ
      const hue = (W.t * 70) % 360; for (let i = 0; i < 14; i++) FX.mistAt(t.x + 30, t.y - 104, U.rand(120, 260), U.rand(-200, -40), hue + i * 8); A.spray(true, hue); setTimeout(() => A.spray(false), 260);
    } else if (t.kind === 'comb' && seated) { autoTool('comb'); }
    else if (t.kind === 'brush' && seated) { autoTool('brush'); }
    else if (t.kind === 'bowl' && seated) { lather(cl); }
    else if (t.kind === 'mirror' && seated) { mirrorMoment(cl, false); }
    if (t.kind === 'comb' || t.kind === 'brush' || t.kind === 'bowl') t.shown = false; if (t.kind === 'mirror') t.shown = false;
  }
  function lather(cl) {
    cl.lather(); A.foam(); cl.setExpr('giggle', 1.4); cl.styleCount += 1; Barber.setExpr('happy', 1.2, 'clap');
    const [hx, hy] = cl.headPos(); for (let i = 0; i < 8; i++) FX.spawn('bubble', hx + U.rand(-100, 100), hy - U.rand(40, 120), { s: U.rand(0.6, 1.2), gy: 2000 });
  }
  let autoT = 0, autoKind = null;
  function autoTool(kind) { autoKind = kind; autoT = 2.2; Barber.setExpr('happy', 2.2, 'tool'); }
  function sneeze(cl) {
    cl.setExpr('sneezePre', 0.7); A.voice(cl.T.pitch, 'sneezePre');
    setTimeout(() => {
      if (Customer.cur !== cl) return; cl.setExpr('sneeze', 0.8, false); A.voice(cl.T.pitch, 'sneeze');
      const [hx, hy] = cl.headPos(); const k = cl.key === 'kaminari' ? 'spark' : cl.key === 'wata' ? 'petal' : cl.key === 'baby' ? 'bubble' : 'snow';
      for (let i = 0; i < 16; i++) FX.spawn(k, hx + U.rand(-30, 30), hy + 50, { vx: U.rand(-160, 160), vy: U.rand(-120, 20), s: k === 'bubble' ? 1 : 1.1 });
      for (const tf of cl.tufts) { tf.wobV += (Math.random() - 0.5) * 12; tf.fluff = Math.min(1, tf.fluff + 0.15); }
      Barber.setExpr('laugh', 1.4, 'cheer'); W.coldBoost = Math.max(W.coldBoost, 4);
    }, 700);
  }

  // ---------- 鏡・お客さんの交代 ----------
  let mirrorState = null;
  function mirrorReact(cl) {
    const a = cl.analyze(); let e = 'happy';
    if (a.dye > 0.3) e = 'delighted'; else if (a.len < 1.0) e = 'shy'; else if (a.asym > 0.35) e = 'puzzled'; else if (a.sleek > 0.4) e = 'proud'; else if (a.fluff > 0.4) e = 'giggle'; else if (a.foam > 0.4) e = 'giggle'; else if (a.len > 4.5) e = 'bothered';
    cl.setExpr(e, 2.2); if (e === 'puzzled') setTimeout(() => Customer.cur === cl && cl.setExpr('giggle', 1.2), 1600);
    if (e === 'delighted') A.sparkle();
    return e;
  }
  function mirrorMoment(cl, leaving) {
    if (mirrorState) return; mirrorState = { cl, t: 0, leaving, reacted: false };
    Barber.setExpr('proud', 3, 'mirror'); tools.mirror.away = true;
  }
  function updateMirror(dt) {
    if (!mirrorState) return; const m = mirrorState; m.t += dt;
    if (m.t > 0.7 && !m.reacted) { m.reacted = true; m.e = mirrorReact(m.cl); }
    if (m.t > 3.0) {
      tools.mirror.away = false; mirrorState = null;
      if (m.leaving && Customer.cur === m.cl) leaveCustomer();
    }
  }
  function leaveCustomer() {
    const cl = Customer.cur; if (!cl) return; Customer.cur = null; Customer.leaving.push(cl); cl.state = 'leave'; cl.setExpr('wave', 3); cl.lt = 0; cl.sx0 = cl.x; cl.sy0 = cl.y;
    Barber.setExpr('happy', 2.2, 'wave'); A.fanfare(); A.cape();
    // 置き土産：吊り飾りが増える
    W.served++; W.rainbow = Math.min(1, W.rainbow + 0.06);
    if (mobiles.length < 10) { const xs = [250, 540, 360, 760, 640, 440, 700]; const x = xs[mobiles.length - 3] || U.rand(280, 720); addMobile(x, x > 500 && x < 800 ? U.rand(30, 50) : U.rand(60, 140), Math.random() < 0.6 ? 'star' : 'cloud', 2 + (W.served % 4)); mobiles[mobiles.length - 1].lit = true; mobiles[mobiles.length - 1].av = 2; }
    // ケープに残った髪がパラパラ
    for (let i = 0; i < 10; i++) FX.spawn(cl.T.drop || (W.night > 0.5 ? 'snow' : 'rain'), cl.x + U.rand(-100, 100), cl.y + U.rand(-50, 80), { vx: U.rand(-80, 80) });
    // 空の場所
    const slots = [[890, 62], [1050, 44], [70, 86], [1400, 56], [1210, 70], [140, 236], [30, 360], [960, 170]];
    const used = Customer.sky.map((q) => q.slot); let si = slots.findIndex((_, i) => !used.includes(i)); if (si < 0) { const old = Customer.sky.shift(); old.state = 'away'; Customer.leaving.push(old); si = old.slot; }
    cl.slot = si; cl.tx = slots[si][0]; cl.ty = slots[si][1];
    callNext(1.6);
  }
  let nextTimer = -1;
  function callNext(delay) { nextTimer = delay; }
  function seatNext() {
    if (Customer.cur) return; let q = Customer.queue.shift();
    if (!q) { q = newCustomer(); q.x = 1560; q.y = 300; q.s = 0.5; }
    q.state = 'toChair'; q.lt = 0; q.sx0 = q.x; q.sy0 = q.y; q.ss0 = q.s; Customer.cur = q; q.cape = (W.served + 1) % CAPES.length;
    Barber.setExpr('happy', 1.5, 'wave');
  }
  let typeIdx = 1;
  function newCustomer() { const key = typeIdx < TYPE_ORDER.length ? TYPE_ORDER[typeIdx++] : U.pick(TYPE_ORDER); return new Cloudling(key); }
  function arrive() {
    if (Customer.queue.length >= 2) return; const q = newCustomer(); const spot = L.wait[Customer.queue.length];
    q.x = 1560; q.y = spot.y + 40; q.s = 0.5; q.state = 'arrive'; q.tx = spot.x; q.ty = spot.y; q.spot = Customer.queue.length; Customer.queue.push(q);
    q.computeHair(W.t); A.arrive(); setTimeout(() => { q.setExpr('wave', 1.6); }, 1800); Barber.setExpr('happy', 1.2, 'wave');
  }
  function updateCustomers(dt, t) {
    const cl = Customer.cur;
    if (cl) {
      if (cl.state === 'toChair') {
        cl.lt += dt * 0.6; const k = U.smooth(cl.lt); cl.x = U.lerp(cl.sx0, L.chair.x, k); cl.y = U.lerp(cl.sy0, L.chair.y, k) - Math.sin(k * Math.PI) * 120; cl.s = U.lerp(cl.ss0, 1, k);
        if (cl.lt >= 1) { cl.state = 'seated'; cl.x = L.chair.x; cl.y = L.chair.y; cl.s = 1; A.cape(); cl.setExpr(cl.T.mood === 'sad' ? 'sad' : cl.T.mood === 'grumpy' ? 'grumpy' : 'happy', 1.5); cl.time = 0; Barber.setExpr('happy', 1.2, 'clap'); }
      }
      cl.update(dt, t);
    }
    for (const q of Customer.queue) {
      const i = Customer.queue.indexOf(q); const spot = L.wait[i]; q.tx = spot.x; q.ty = spot.y;
      q.x += (q.tx - q.x) * dt * 1.2; q.y += (q.ty + Math.sin(t * 0.9 + q.ph) * 6 - q.y) * dt * 1.2; if (Math.abs(q.x - q.tx) < 4) q.state = 'wait';
      q.update(dt, t);
      if (q.state === 'wait' && Math.random() < dt * 0.06) q.setExpr(U.pick(['wave', 'curious', 'happy', 'giggle']), 1.4, false);
    }
    for (const q of Customer.sky) {
      q.x += (q.tx - q.x) * dt * 0.6 + (q.vx || 0) * dt; q.y += (q.ty - q.y) * dt * 0.6; q.vx = (q.vx || 0) * (1 - dt * 0.8);
      q.tx += Math.sin(t * 0.05 + q.ph) * dt * 4; q.s += (0.4 - q.s) * dt; q.blinkT -= dt; if (q.blinkT < 0) { q.face.blink = 1; if (q.blinkT < -0.13) { q.blinkT = U.rand(2, 6); q.face.blink = 0; } }
      q.exprT -= dt; const e = q.exprT > 0 ? EXPR[q.expr] : W.night > 0.6 ? EXPR.sleep : EXPR.content; q.face.eye = e.eye; q.face.mouth = e.mouth; q.face.blush = e.blush; q.face.brow = e.brow;
      if (q.rain > 0) { q.rain -= dt; if (Math.random() < dt * 8) FX.spawn(q.T.drop || (W.night > 0.5 ? 'snow' : 'rain'), q.x + U.rand(-50, 50) * q.s * 2, q.y + 40, {}); }
    }
    for (let i = Customer.leaving.length - 1; i >= 0; i--) {
      const q = Customer.leaving[i];
      if (q.state === 'leave') {
        q.lt += dt * 0.35; const k = U.smooth(q.lt); q.x = U.lerp(q.sx0, q.tx, k); q.y = U.lerp(q.sy0, q.ty + 190 * 0.4, k) - Math.sin(k * Math.PI) * 80; q.s = U.lerp(1, 0.4, k); q.update(dt, t);
        if (q.lt >= 1) { q.computeHair(t); q.snapshot(); q.state = 'sky'; q.y = q.ty; q.x = q.tx; Customer.leaving.splice(i, 1); Customer.sky.push(q); q.blinkT = 2; }
      } else if (q.state === 'away') { q.y -= dt * 40; q.x += dt * 30; if (q.y < -200) Customer.leaving.splice(i, 1); }
    }
    if (nextTimer > 0) { nextTimer -= dt; if (nextTimer <= 0) seatNext(); }
  }

  // ---------- タップ ----------
  function tapObj(o, p) {
    const cl = Customer.cur;
    if (o.kind === 'spool') { if (cl && cl.state === 'seated') { cl.cape = o.i + 1; A.cape(); cl.setExpr('happy', 1.2); FX.sparkle(L.chair.x, L.chair.y, 6, '255,255,255'); } spools[o.i] = 1; }
    else if (o.kind === 'towel') { if (cl && cl.state === 'seated') { cl.towel = 5; A.towel(); cl.setExpr('relaxed', 5, false); A.voice(cl.T.pitch, 'relaxed'); Barber.setExpr('happy', 1.5, 'clap'); } towelBump = 1; }
    else if (o.kind === 'barber') {
      Barber.setExpr('laugh', 1.6, 'cheer'); W.warm = 1; A.warm(); Barber.sunV = 2.2;
      if (W.rainRecent > 0.3 && W.night < 0.5) startRainbow();
    }
    else if (o.kind === 'mobile') { const m = o.m; m.av += 3 * (Math.random() < 0.5 ? -1 : 1); m.lit = !m.lit; A.chime(mobiles.indexOf(m) + (m.lit ? 3 : 0)); if (m.lit) FX.sparkle(...mobilePos(m), 4, '255,240,190'); }
    else if (o.kind === 'queue') { const q = o.q; q.setExpr('wave', 1.4); q.bounceV -= 150; if (cl && cl.state === 'seated' && cl.cutCount > 6) { const i = Customer.queue.indexOf(q); if (i > 0) { Customer.queue.splice(i, 1); Customer.queue.unshift(q); } mirrorMoment(cl, true); } }
    else if (o.kind === 'sky') { const q = o.q; q.expr = U.pick(['giggle', 'wave', 'happy']); q.exprT = 1.6; q.rain = 2; A.voice(q.T.pitch, q.expr); }
    else if (o.kind === 'balloon') { balloon.drop = 3; A.sparkle(); }
  }
  const spools = [0, 0, 0]; let towelBump = 0;
  function skyTap(x, y) { skyWisps.push({ x, y, vx: U.rand(-10, 10), vy: -6, life: 1.6, rot: 0, s: 1.6, puff: true }); FX.sparkle(x, y, 3); A.chime(((x / 140) | 0)); W.rainbow = Math.min(1, W.rainbow + 0.004); }
  function returnGlasses() { glassesDrop = null; Barber.pose = 'hold'; Barber.glasses = 0; Barber.setExpr('happy', 2, 'clap'); A.sparkle(); }
  function mobilePos(m) { const bx = m.x, by = L.mobileY; return [bx + Math.sin(m.a) * m.len, by + Math.cos(m.a) * m.len]; }

  // ---------- 世界の出来事（次々に起きる） ----------
  let evT = 6; const evLast = {};
  const EVENTS = {
    arrive: { cd: 20, ok: () => Customer.queue.length < 2, run: arrive },
    flock: { cd: 25, ok: () => true, run: () => FX.flock(Math.random() < 0.5 ? 1 : -1, Math.random() < 0.6 ? [U.pick(Town.houses), U.pick(Town.houses)] : null) },
    breeze: { cd: 22, ok: () => true, run: () => { W.windTarget = U.rand(0.6, 1); W.gust = U.pick([-1, 1]) * 140; setTimeout(() => (W.windTarget = 0.1), 6000); A.whoosh(); } },
    balloon: { cd: 60, ok: () => !balloon && W.night < 0.6, run: () => { balloon = { x: -100, y: U.rand(250, 330), vx: 26, drop: 0, ph: 0 }; } },
    skyShower: { cd: 26, ok: () => Customer.sky.length > 0, run: () => { const q = U.pick(Customer.sky); q.rain = 4; q.expr = 'happy'; q.exprT = 3; } },
    nest: { cd: 70, ok: () => { const c = Customer.cur; return c && c.state === 'seated' && !birdNest && c.tufts.some((t) => t.L > 4.5 && Math.abs(t.ax) < 40); }, run: startNest },
    trim: { cd: 24, ok: () => { const c = Customer.cur; return c && c.state === 'seated' && W.idle > 12 && c.avgLen() > 3.2 && !SC.held; }, run: startAutoTrim },
    kite: { cd: 50, ok: () => W.night < 0.5 && Town.kiteCount < 2, run: () => { const r = U.pick(Town.residents); if (r && !r.inside) { Town.kiteCount++; kites.push({ r, x: r.x, y: r.y - 10, h: 0, ph: Math.random() * 6, hue: U.rand(0, 360) }); } } },
    glasses: { cd: 120, ok: () => !glassesDrop && Barber.glasses >= 1 && W.t > 50 && !SC.held, run: () => { glassesDrop = { x: U.rand(780, 940), y: 586, vy: -200, vx: -120, cy: 586 }; Barber.glasses = 0; Barber.pose = 'search'; Barber.setExpr('worried', 2); A.boing(); W.gust = -160; } },
    shoot: { cd: 18, ok: () => W.night > 0.7, run: () => { shooting = { x: U.rand(200, 900), y: U.rand(20, 120), t: 0 }; A.shoot(); } },
    yawn: { cd: 40, ok: () => W.night > 0.6, run: () => { Barber.setExpr('yawn', 2, 'yawn'); const c = Customer.cur; if (c && c.state === 'seated') setTimeout(() => c.setExpr('sleep', 3), 900); } },
    moon: { cd: 30, ok: () => W.night > 0.7, run: () => { moonFace = 3; } },
    sneeze: { cd: 45, ok: () => { const c = Customer.cur; return c && c.state === 'seated' && W.idle > 8; }, run: () => sneeze(Customer.cur) },
    leave: { cd: 30, ok: () => { const c = Customer.cur; return c && c.state === 'seated' && W.idle > 3 && !SC.held && (c.cutCount > 26 || (W.idle > 20 && c.time > 75)) && c.time > 35 && Customer.queue.length > 0 && !mirrorState; }, run: () => mirrorMoment(Customer.cur, true) },
    rainbow: { cd: 40, ok: () => W.rainRecent > 0.6 && W.night < 0.4 && rainbowT <= 0, run: startRainbow },
  };
  const kites = []; Town.kiteCount = 0; let birdNest = null;
  function director(dt) {
    evT -= dt; if (evT > 0) return;
    const now = W.t; const names = Object.keys(EVENTS).filter((k) => (now - (evLast[k] ?? -999)) > EVENTS[k].cd && EVENTS[k].ok());
    // お客さんが来る・帰るを優先
    let pickName = names.includes('leave') && Math.random() < 0.7 ? 'leave' : names.includes('arrive') && Customer.queue.length === 0 ? 'arrive' : U.pick(names);
    if (pickName) { evLast[pickName] = now; EVENTS[pickName].run(); }
    evT = U.rand(7, 13);
  }
  function startRainbow() { if (rainbowT > 0) return; rainbowT = 26; A.sparkle(); W.rainbow = Math.min(1, W.rainbow + 0.08); for (const x of [U.rand(-120, 60), U.rand(1320, 1500)]) for (let i = 0; i < 6; i++) { const f = Town.addFlower(U.clamp(x + U.rand(-60, 60), -150, 1590), U.rand(712, 790), 3, null); if (f) { f.hue = i % DYE_HUES.length; f.pop = 1; } } }
  function startNest() { const c = Customer.cur; const tf = c.tufts.filter((t) => t.L > 4.5).sort((a, b) => Math.abs(a.ax) - Math.abs(b.ax))[0]; if (!tf) return; birdNest = { tf, c, x: -60, y: 200, landed: false, t: 0 }; A.chirp(); }
  function updateNest(dt) {
    const n = birdNest; if (!n) return; n.t += dt; const tip = n.tf.pos[0];
    if (!tip || Customer.cur !== n.c || n.tf.L < 2.5) { // 切られた→木へ引っ越し
      const tree = U.pick(Town.trees.filter((t) => t.v < 5)); if (tree) { tree.nest = true; FX.birdTakeoff(n.x, n.y); } birdNest = null; if (Customer.cur === n.c) { n.c.setExpr('surprised', 1); } return;
    }
    if (!n.landed) { n.x += (tip.x - n.x) * dt * 1.5; n.y += (tip.y - 16 - n.y) * dt * 1.5; if (Math.hypot(tip.x - n.x, tip.y - 16 - n.y) < 6) { n.landed = true; n.c.setExpr('giggle', 1.5); A.chirp(); } }
    else { n.x = tip.x; n.y = tip.y - 16; if (Math.random() < dt * 0.4) A.chirp(); }
  }
  function startAutoTrim() { SC.auto = true; autoTrim = { t: 0, n: 0 }; Barber.setExpr('look', 1, 'trim'); }
  let autoTrim = null;
  function updateAutoTrim(dt) {
    const a = autoTrim; if (!a) return; const cl = Customer.cur; if (!cl || cl.state !== 'seated' || SC.held) { SC.auto = false; autoTrim = null; return; }
    a.t += dt;
    if (!a.target || a.t > 1.4) {
      a.t = 0; a.n++; const cands = cl.tufts.filter((t) => t.L > 3).sort(() => Math.random() - 0.5); a.target = cands[0];
      if (!a.target || a.n > 5) { SC.auto = false; autoTrim = null; Barber.setExpr('proud', 1.5, 'clap'); return; }
    }
    const q = a.target.pos[Math.max(0, a.target.p.length - 3)]; if (!q) { a.target = null; return; }
    SC.x += (q.x - SC.x) * dt * 4; SC.y += (q.y - SC.y) * dt * 4; SC.rot += (-2.32 + Math.sin(a.t * 3) * 0.2 - SC.rot) * dt * 4; SC.open = 0.05 + Math.abs(Math.sin(a.t * 9)) * 0.3;
    Barber.toolX = SC.x + 40; Barber.toolY = SC.y + 60;
    if (a.t > 0.9 && !a.cut) { a.cut = true; const res = cl.cutSeg(SC.x - 4, SC.y - 4, SC.x + 4, SC.y + 4, 8); for (const r of res) { const k = precipKind(cl, r); FX.clumpFrom(r, cl, k.k, k.hue); } if (res.length) { A.snip(); A.poff(1); cl.setExpr(cl.mood < 0 ? 'puzzled' : 'giggle', 0.8, false); } }
    if (a.t < 0.2) a.cut = false;
  }

  // ---------- 更新 ----------
  function dayCurve(d) { // 0:昼 1:夜
    const keys = [[0, 0.35], [0.06, 0.05], [0.12, 0], [0.55, 0], [0.63, 0.35], [0.7, 0.8], [0.76, 1], [0.9, 1], [0.96, 0.6], [1, 0.35]];
    for (let i = 0; i < keys.length - 1; i++) if (d >= keys[i][0] && d <= keys[i + 1][0]) { const k = (d - keys[i][0]) / (keys[i + 1][0] - keys[i][0]); return U.lerp(keys[i][1], keys[i + 1][1], U.smooth(k)); }
    return 0;
  }
  function update(dt) {
    W.t += dt; W.idle += dt; W.day = (W.day + dt / W.dayLen) % 1; W.night = dayCurve(W.day);
    W.warm = Math.max(0, W.warm - dt * 0.05); W.coldBoost = Math.max(0, W.coldBoost - dt);
    W.wind += (W.windTarget - W.wind) * dt * 0.5; W.gust *= 1 - dt * 0.9; A.wind(W.wind + Math.abs(W.gust) / 300);
    if (Math.random() < dt * 0.02) W.windTarget = U.rand(0, 0.35);
    comboT -= dt; if (comboT < 0) cutCombo = 0;
    updatePointers(dt); SC.update(dt, W.t); Barber.update(dt, W.t); updateCustomers(dt, W.t); updateMirror(dt); updateNest(dt); updateAutoTrim(dt);
    if (autoT > 0) { // 床屋さんが道具を使う
      autoT -= dt; const cl = Customer.cur; const t = tools[autoKind];
      if (cl && cl.state === 'seated' && t) { const [hx, hy] = cl.headPos(); const k = W.t * 3; t.x = hx + Math.cos(k) * 90 - (autoKind === 'brush' ? 0 : 14); t.y = hy - 20 + Math.sin(k * 1.3) * 40 + (autoKind === 'brush' ? 92 : 60); t.auto = true; Barber.toolX = t.x; Barber.toolY = t.y - 30; useTool(t, { x: t.x, y: t.y, vx: -Math.sin(k) * 270, vy: 0, }, t.x + Math.sin(k) * 4, t.y, dt); t.grabDX = 0; t.grabDY = 0; }
      if (autoT <= 0) { t.auto = false; A.brush(false); }
    }
    for (const k in tools) { const t = tools[k]; if (!t.held && !t.auto) { const hx = t.away ? Barber.hands.l.x : t.hx, hy = t.away ? Barber.hands.l.y + 60 : t.hy; t.x += (hx - t.x) * dt * 7; t.y += (hy - t.y) * dt * 7; t.rot += ((k === 'mirror' ? -0.18 : k === 'comb' ? 0.08 : 0) - t.rot) * dt * 6; if (t.use) { t.use = 0; } } t.bump = Math.max(0, t.bump - dt * 3); }
    for (const m of mobiles) { m.av += (-Math.sin(m.a) * 9 - m.av * 0.6 + W.gust * 0.004 + Math.sin(W.t * 0.7 + m.x) * W.wind * 0.6) * dt; m.a += m.av * dt; m.glow += ((m.lit || W.night > 0.6 ? 1 : 0) - m.glow) * dt * 2; }
    for (const c of bgClouds) { c.x += (c.sp + W.gust * 0.05 + W.wind * 6) * dt; if (c.x > 1700) c.x = -260; if (c.x < -300) c.x = 1680; }
    for (let i = skyWisps.length - 1; i >= 0; i--) { const w = skyWisps[i]; w.x += w.vx * dt; w.y += w.vy * dt; w.vx *= 0.97; w.vy *= 0.97; w.life -= dt * 0.12; if (w.life <= 0) skyWisps.splice(i, 1); }
    if (rainbowT > 0) { rainbowT -= dt; } rainbowArc += ((rainbowT > 0 ? 1 : 0) - rainbowArc) * dt * 0.6;
    if (balloon) { balloon.x += balloon.vx * dt; balloon.ph += dt; balloon.y += Math.sin(balloon.ph * 0.7) * 6 * dt; if (balloon.drop > 0 || Math.random() < dt * 0.5) { balloon.drop -= dt; if (Math.random() < dt * (balloon.drop > 0 ? 10 : 1.5)) FX.spawn('spark', balloon.x, balloon.y + 60, { vy: 30 }); } if (balloon.x > 1600) balloon = null; }
    for (let i = kites.length - 1; i >= 0; i--) { const k = kites[i]; k.h = Math.min(1, k.h + dt * 0.08); k.ph += dt; if (W.night > 0.6) { k.h -= dt * 0.2; if (k.h <= 0) { kites.splice(i, 1); Town.kiteCount--; } } }
    if (shooting) { shooting.t += dt; shooting.x += 520 * dt; shooting.y += 160 * dt; if (shooting.t > 1.3) { FX.spawn('spark', shooting.x, shooting.y, { vy: 40 }); shooting = null; } }
    moonFace = Math.max(0, moonFace - dt);
    if (glassesDrop) { const g = glassesDrop; g.vy += 600 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= 0.98; if (g.y > g.cy) { g.y = g.cy; g.vy *= -0.3; } g.wait = (g.wait || 0) + dt; if (g.wait > 18) returnGlasses(); }
    FX.update(dt, W.t); Town.update(dt); director(dt);
    // 放置中のヒント
    hint.t += dt; if (W.idle > 9 && !SC.auto) hint.show = Math.min(1, hint.show + dt); else hint.show = Math.max(0, hint.show - dt * 3);
    if (hint.show <= 0 && W.idle > 9) hint.kind = (Math.floor(W.t / 12)) % 4;
    towelBump = Math.max(0, towelBump - dt * 3); for (let i = 0; i < 3; i++) spools[i] = Math.max(0, spools[i] - dt * 3);
    A.music(W.t, W.night, W.idle < 4);
  }

  // ---------- 描画 ----------
  function skyColors() {
    const n = W.night; const d = W.day; const sunset = Math.max(0, 1 - Math.abs(d - 0.64) / 0.07) + Math.max(0, 1 - Math.abs(d - 0.97) / 0.05) * 0.6;
    const top = U.mix(U.mix([168, 204, 226], [64, 82, 140], n), [214, 170, 190], sunset * 0.5);
    const bot = U.mix(U.mix([226, 238, 243], [120, 130, 180], n), [250, 206, 170], sunset * 0.7);
    return { top, bot, sunset };
  }
  const PR = (window.__prof = {}); let pt = 0; function PM(n) { if (!window.__profOn) return; const t = performance.now(); PR[n] = (PR[n] || 0) * 0.95 + (t - pt) * 0.05; pt = t; }
  function draw() {
    pt = performance.now();
    const { dpr } = view; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sk = skyColors();
    ctx.fillStyle = U.rgba(sk.bot); ctx.fillRect(0, 0, view.w, view.h);
    ctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.ox, dpr * view.oy);
    const t = W.t;
    // 空
    const gr = ctx.createLinearGradient(0, -200, 0, 760); gr.addColorStop(0, U.rgba(sk.top)); gr.addColorStop(1, U.rgba(sk.bot)); ctx.fillStyle = gr; ctx.fillRect(-400, -300, 2240, 1100);
    if (sk.sunset > 0.02) { const g2 = ctx.createRadialGradient(720, 700, 50, 720, 700, 700); g2.addColorStop(0, `rgba(255,190,150,${0.45 * sk.sunset})`); g2.addColorStop(1, 'rgba(255,190,150,0)'); ctx.fillStyle = g2; ctx.fillRect(-400, 0, 2240, 800); }
    // 星と月
    if (W.night > 0.05) {
      const rr = U.mkRng(9);
      for (let i = 0; i < 46; i++) { const x = rr() * 1600 - 80, y = rr() * 560; const tw = 0.6 + 0.4 * Math.sin(t * (1 + rr() * 2) + i); T.draw(ctx, SP.skyStar, x, y, 0.5 + rr() * 0.6, rr(), W.night * tw); }
      T.draw(ctx, SP.glow, 1180, 120, 2.4, 0, W.night * 0.5); T.draw(ctx, SP.moon, 1180, 120, 0.9, -0.2, W.night);
      ctx.save(); ctx.translate(1166, 128); ctx.globalAlpha = W.night; ctx.strokeStyle = '#8a7040'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); if (moonFace > 0) { ctx.arc(-8, -10, 4, Math.PI + 0.4, TAU - 0.4); ctx.moveTo(-6, 6); ctx.arc(-10, 4, 6, 0.3, Math.PI - 0.6); } else { ctx.arc(-8, -12, 4, 0.4, Math.PI - 0.4); ctx.moveTo(-4, 6); ctx.arc(-8, 4, 4, 0.4, Math.PI - 0.4); } ctx.stroke(); ctx.globalAlpha = 1; ctx.restore();
      if (shooting) { ctx.strokeStyle = 'rgba(255,245,200,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(shooting.x, shooting.y); ctx.lineTo(shooting.x - 90, shooting.y - 28); ctx.stroke(); T.draw(ctx, SP.skyStar, shooting.x, shooting.y, 1.2, t * 4); }
    }
    PM('sky');
    // 虹の渦（色の濃さ＝これまでの蓄積）
    const rb = W.rainbow; const swR = Math.sin(t * 0.05) * 0.015;
    for (const sw of [[SP.swirlL, 150, 470], [SP.swirlR1, 1300, 156], [SP.swirlR2, 1322, 452]]) {
      ctx.save(); ctx.translate(sw[1], sw[2]); ctx.rotate(swR * (sw[1] < 700 ? 1 : -1)); ctx.translate(-sw[1], -sw[2]);
      T.draw(ctx, blended(sw[0], 1 - rb * 0.9, rb), 0, 0, 1); ctx.restore();
    }
    PM('swirls');
    if (rainbowArc > 0.01) T.draw(ctx, SP.arc, 0, 0, 1, 0, rainbowArc * 0.6);
    for (const c of bgClouds) T.draw(ctx, SP.clouds[c.v], c.x, c.y, c.s);
    for (const w of skyWisps) { if (w.puff) T.draw(ctx, SP.soft, w.x, w.y, w.s * (1.2 - w.life * 0.3), 0, Math.min(1, w.life) * 0.8); else T.draw(ctx, SP.wisp, w.x, w.y, w.s * 1.6, w.rot, Math.min(1, w.life) * 0.8); }
    for (const q of Customer.sky) q.drawSky(ctx, t);
    for (const q of Customer.leaving) if (q.state === 'away') q.drawSky(ctx, t);
    if (balloon) T.draw(ctx, SP.balloon, balloon.x, balloon.y, 0.8, Math.sin(balloon.ph) * 0.05);
    PM('skyobjs');
    // 町
    T.draw(ctx, SP.land, 0, 0);
    PM('land');
    Town.drawGround(ctx, 1 / 60);
    for (const k of kites) { const s = Town.ds(k.y); const kx = k.x + 40 + Math.sin(k.ph) * 20, ky = k.y - 60 - k.h * 160; ctx.strokeStyle = 'rgba(80,70,60,0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(k.r.x, k.r.y - 12 * s); ctx.quadraticCurveTo((kx + k.r.x) / 2 + 20, (ky + k.r.y) / 2 + 30, kx, ky); ctx.stroke(); T.draw(ctx, SP.kite, kx, ky, 0.45, Math.sin(k.ph * 1.3) * 0.25); }
    PM('ground');
    Town.drawObjects(ctx);
    PM('objects');
    FX.drawParts(ctx, t);
    PM('parts');
    T.draw(ctx, blended(SP.fogL, 1 - rb * 0.8, 0.4 + rb * 0.6), 0, 0, 1); T.draw(ctx, blended(SP.fogR, 1 - rb * 0.8, 0.4 + rb * 0.6), 0, 0, 1);
    PM('fog');
    // サロン
    T.draw(ctx, SP.platform, 0, Math.sin(t * 0.6) * 2);
    FX.drawLumps(ctx, t);
    T.draw(ctx, SP.awning, 0, 0);
    for (const m of mobiles) {
      const [mx, my] = mobilePos(m); ctx.strokeStyle = 'rgba(120,130,140,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(m.x, L.mobileY - 6); ctx.lineTo(mx, my); ctx.stroke();
      if (m.glow > 0.02) T.draw(ctx, SP.ornGlow, mx, my + 18, 0.9, 0, m.glow * 0.7);
      T.draw(ctx, m.kind === 'cloud' ? SP.ornCloud : SP.ornStar[m.ci % SP.ornStar.length], mx, my, 1, -m.a);
    }
    T.draw(ctx, SP.post, 0, 0);
    // 待っているお客さん
    for (const q of Customer.queue) { T.draw(ctx, SP.seat, q.x, q.y + 34 * q.s, q.s * 1.4); q.drawWaiting(ctx, t); }
    // 机
    drawVanity(ctx, t);
    // 椅子とお客さん
    T.draw(ctx, SP.chairBack, L.chair.x, L.chair.y - 30);
    T.draw(ctx, SP.chairFront, L.chair.x, L.chair.y);
    const cl = Customer.cur;
    for (const q of Customer.leaving) if (q.state === 'leave') q.draw(ctx, t);
    if (cl) cl.draw(ctx, t);
    if (birdNest) { T.draw(ctx, SP.nest, birdNest.x, birdNest.y + 10, 0.5); FX.drawBird(ctx, birdNest.x, birdNest.y, 0.7, birdNest.landed ? 0.3 : t * 14, 1, 200); }
    // 床屋さん
    Barber.draw(ctx, t);
    if (!SC.held) SC.draw(ctx);
    Barber.drawHands(ctx);
    if (tools.mirror.away) drawTool(ctx, tools.mirror);
    if (glassesDrop) T.draw(ctx, SP.glasses, glassesDrop.x, glassesDrop.y, 0.6, Math.sin(t * 3) * 0.2);
    FX.drawClumps(ctx, t); FX.drawTop(ctx, t);
    for (const k in tools) if (tools[k].held || tools[k].auto) drawTool(ctx, tools[k]);
    if (SC.held) SC.draw(ctx);
    PM('salon');
    // 昼夜の光
    const n = W.night; const ss = sk.sunset;
    if (n > 0.01 || ss > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      const tint = U.mix(U.mix([255, 255, 255], [255, 200, 175], ss * 0.8), [120, 132, 196], n);
      ctx.fillStyle = U.rgba(tint); ctx.fillRect(-400, -300, 2240, 1700); ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    Town.drawGlows(ctx);
    for (const m of mobiles) if (m.glow > 0.02 && n > 0.2) { const [mx, my] = mobilePos(m); if (mx > 500 && mx < 800 && my > 170) continue; T.draw(ctx, SP.ornGlow, mx, my + 18, 0.6, 0, m.glow * n * 0.5); }
    if (n > 0.3) { const lg = ctx.createRadialGradient(640, 380, 40, 640, 380, 520); lg.addColorStop(0, `rgba(255,214,150,${(n - 0.3) * 0.22})`); lg.addColorStop(1, 'rgba(255,214,150,0)'); ctx.fillStyle = lg; ctx.fillRect(100, -100, 1100, 960); }
    ctx.restore();
    PM('tint');
    FX.drawSparks(ctx);
    drawHint(ctx, t);
  }
  // くすんだ版と色つき版を混ぜた結果をキャッシュ（虹の蓄積が変わった時だけ作り直す）
  function blended(pair, aGrey, aCol) {
    const key = Math.round(aCol * 60); if (pair.cache && pair.cacheKey === key) return pair.cache;
    const src = pair[0]; if (!pair.cache) { const c = T.cv(src.c.width, src.c.height); pair.cache = { c, w: src.w, h: src.h, ox: src.ox, oy: src.oy }; }
    const g = pair.cache.c.getContext('2d'); g.clearRect(0, 0, src.c.width, src.c.height);
    g.globalAlpha = Math.max(0, Math.min(1, aGrey)); g.drawImage(pair[1].c, 0, 0); g.globalAlpha = Math.max(0, Math.min(1, aCol)); g.drawImage(src.c, 0, 0); g.globalAlpha = 1;
    pair.cacheKey = key; return pair.cache;
  }
  function drawTool(ctx, tl) { T.draw(ctx, tl.sp, tl.x, tl.y, 1 + tl.bump * 0.08, tl.rot); }
  function drawVanity(ctx, t) {
    if (!SP.vanity) {
      SP.vanity = T.mk(320, 180, -260, -440, (g) => {
        const rp = T.rpoly;
        T.felt(g, rp([[282, 476], [544, 472], [544, 598], [282, 600]], 6), [178, 196, 206], { inset: 6, stc: [240, 234, 222], blur: 8, sy: 4 });
        T.felt(g, rp([[544, 472], [562, 466], [562, 594], [544, 598]], 4), [150, 170, 182], { stitch: false, blur: 3 });
        T.felt(g, rp([[298, 492], [528, 490], [528, 584], [298, 586]], 6), [132, 154, 168], { stitch: false, shadow: false, lo: 0.35, hi: 0.02 });
        T.felt(g, rp([[268, 454], [554, 448], [560, 474], [264, 480]], 6), [204, 217, 223], { inset: 5, stc: [244, 238, 226], blur: 8, sy: 4, hi: 0.35 });
      });
    }
    T.draw(ctx, SP.vanity, 0, 0);
    L.spools.forEach((s, i) => T.draw(ctx, SP.spool[i], s.x, s.y + 8, 1 + spools[i] * 0.12));
    T.draw(ctx, SP.towels, L.towel.x, L.towel.y + 10, 1 + towelBump * 0.08);
    for (const k of ['mirror', 'comb', 'bowl', 'brush', 'spray']) { const tl = tools[k]; if (!tl.held && !tl.auto && !tl.away) drawTool(ctx, tl); }
  }
  function drawHint(ctx, t) {
    if (hint.show <= 0.01) return; const a = hint.show * (0.55 + 0.25 * Math.sin(t * 3));
    const cl = Customer.cur; if (!cl) return; const [hx, hy] = cl.headPos();
    let x, y; const k = (t % 2.4) / 2.4;
    if (hint.kind === 0 || hint.kind === 2) { x = hx - 120 + k * 240; y = hy - 110 + Math.sin(k * Math.PI) * -30; }
    else if (hint.kind === 1) { const s = tools.spray; x = U.lerp(s.hx, hx - 80, U.smooth(k)); y = U.lerp(s.hy - 60, hy - 40, U.smooth(k)); }
    else { const m = mobiles[0]; const [mx, my] = mobilePos(m); x = mx + 10; y = my + 30 + Math.abs(Math.sin(t * 5)) * 8; }
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(-0.35);
    T.draw(ctx, SP.hintHand, 0, 0, 1);
    const pr = (t * 1.6) % 1; ctx.strokeStyle = `rgba(255,255,255,${1 - pr})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -2, 8 + pr * 22, 0, TAU); ctx.stroke();
    ctx.restore();
    if (hint.kind !== 3) { ctx.save(); ctx.globalAlpha = a * 0.6; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.setLineDash([2, 10]); ctx.lineCap = 'round'; ctx.beginPath(); if (hint.kind === 1) { ctx.moveTo(tools.spray.hx, tools.spray.hy - 60); ctx.lineTo(hx - 80, hy - 40); } else { ctx.moveTo(hx - 120, hy - 110); ctx.quadraticCurveTo(hx, hy - 170, hx + 120, hy - 110); } ctx.stroke(); ctx.restore(); }
  }

  // ---------- ループ ----------
  let lastT = 0, frameAvg = 16, slowT = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const now = ts / 1000; let dt = lastT ? now - lastT : 1 / 60; lastT = now; dt = Math.min(dt, 0.05);
    if (!G.ready) return;
    const pa = performance.now();
    try { update(dt); draw(); G.frames++; } catch (e) { G.errors.push(String(e && e.stack || e)); if (G.errors.length < 4) console.error(e); }
    G.ms = (G.ms || 0) * 0.95 + (performance.now() - pa) * 0.05;
    frameAvg = frameAvg * 0.95 + dt * 1000 * 0.05;
    if (frameAvg > 26 && view.q > 0.6) { slowT += dt; if (slowT > 2) { slowT = 0; view.q = Math.max(0.6, view.q - 0.15); resize(); } } else slowT = 0;
  }
  async function boot() {
    const s = Math.min(window.innerWidth / L.W, window.innerHeight / L.H) * Math.min(window.devicePixelRatio || 1, 2);
    T.setScale(U.clamp(s, 1, 2));
    await SP.build();
    // 町の地形と虹のアーチ
    Town.buildLand();
    SP.arc = T.mk(1500, 760, 40, -120, (g) => { const pts = []; for (let i = 0; i <= 200; i++) { const a = Math.PI * 1.06 + (i / 200) * Math.PI * 0.88; pts.push([720 + Math.cos(a) * 660, 880 + Math.sin(a) * 640]); } T.roving(g, pts, { rnd: U.mkRng(3), colorFn: T.pastelRainbow(70, 78), count: 2600, lw: 3, widthFn: () => 80 }); });
    initWorld();
    G.ready = true; const ld = document.getElementById('loading'); if (ld) { ld.style.opacity = '0'; setTimeout(() => ld.remove(), 700); }
  }
  requestAnimationFrame(frame);
  boot().catch((e) => { G.errors.push(String(e && e.stack || e)); console.error(e); });

  // テスト用の観測窓（画面には何も出さない）
  window.__game = {
    state() {
      const cl = Customer.cur;
      return { ready: G.ready, frames: G.frames, errors: G.errors.slice(), t: W.t, day: W.day, night: W.night, hairTotal: cl ? cl.tufts.reduce((a, t) => a + t.L, 0) : null, cutCount: cl ? cl.cutCount : 0, custState: cl ? cl.state : null, custKey: cl ? cl.key : null,
        ms: G.ms, clumps: FX.clumps.length, parts: FX.parts.length, flowers: Town.flowers.length, blooms: Town.bloomCount || 0, snow: Town.anySnow(), wet: Town.anyWet(), served: W.served, queue: Customer.queue.length, sky: Customer.sky.length, mobiles: mobiles.length, litMobiles: mobiles.filter((m) => m.lit).length, rainbow: W.rainbow, dye: cl ? cl.analyze().dye : 0, idle: W.idle, view };
    },
    headPos() { const cl = Customer.cur; return cl ? cl.headPos() : null; },
    hairTips() { const cl = Customer.cur; if (!cl) return []; const out = []; for (const tf of cl.tufts) { const q = tf.pos[Math.min(1, tf.p.length - 1)]; if (q) out.push([q.x, q.y]); } return out.sort((a, b) => a[0] - b[0]); },
    hairPoints() { const cl = Customer.cur; if (!cl) return []; const out = []; for (const tf of cl.tufts) { const q = tf.pos[Math.max(0, tf.p.length - 2)]; if (q) out.push([q.x, q.y]); } return out; },
    toScreen(x, y) { return [x * view.s + view.ox, y * view.s + view.oy]; },
    tools() { const o = {}; for (const k in tools) o[k] = [tools[k].x, tools[k].y]; return o; },
    mobiles() { return mobiles.map((m) => mobilePos(m)); },
    mobileLit() { return mobiles.map((m) => m.lit); },
    ptrModes() { return [...ptrs.values()].map((p) => [p.mode, p.obj && p.obj.kind, Math.round(p.moved), SC.held === p]); },
    skip(sec) { for (let i = 0; i < sec * 30; i++) update(1 / 30); },
    hair() { const cl = Customer.cur; if (!cl) return null; const a = cl.analyze(); return { ...a, expr: cl.curExpr(), cape: cl.cape, towel: cl.towel, mood: cl.mood }; },
    misc() { return { bubbles: FX.parts.filter((p) => p.k === 'bubble').length, snowParts: FX.parts.filter((p) => p.k === 'snow').length, heldClump: FX.clumps.some((c) => c.held), lights: Town.houses.filter((h) => h.lightT > 0).length, sprouts: Town.flowers.filter((f) => f.stage < 3).length, barberExpr: Barber.expr, barberPose: Barber.pose, warm: W.warm, gust: W.gust, residents: Town.residents.length }; },
  };
})();
