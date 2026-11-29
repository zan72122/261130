'use strict';
// =====================================================================
//  世界の進行：達成、飾り、天気の巡り、できごと、会話、踊り、小屋
// =====================================================================
const SOURCES = [
  { id: 'bucket', kind: 'coal', x0: 1062, y0: 728, x1: 1176, y1: 818, from: [1118, 735], wig: 0 },
  { id: 'sack', kind: 'carrot', x0: 976, y0: 630, x1: 1104, y1: 758, from: [1040, 650], wig: 0 },
  { id: 'cart', kind: 'hat', x0: 330, y0: 492, x1: 640, y1: 730, from: [480, 575], wig: 0 },
  { id: 'crate', kind: 'scarf', x0: 1695, y0: 735, x1: 1920, y1: 925, from: [1805, 780], wig: 0 },
  { id: 'logs', kind: 'twig', x0: 0, y0: 500, x1: 318, y1: 752, from: [190, 540], wig: 0 },
];
const D = { nextEv: 14, cd: {}, phaseI: 0, phaseT: 0, talkT: 7, hint: null, hintT: 9, didHint: {}, firstSunWait: 0, nightCount: 0 };
const PHASES = [
  { k: 'snowy', d: 75 }, { k: 'sunny', d: 32 }, { k: 'snowy', d: 40 }, { k: 'heavy', d: 26 }, { k: 'snowy', d: 30 },
  { k: 'night', d: 60 }, { k: 'dawn', d: 22 }, { k: 'snowy', d: 50 }, { k: 'heavy', d: 22 }, { k: 'sunny', d: 30 }, { k: 'snowy', d: 30 },
];

// ---------------------------------------------------------------- 達成と飾り
const DECOR_POS = { smoke: [1616, 70], window: [1434, 478], wreath: [1768, 492], bench: [1430, 590], lantern: [1676, 470], cat: [1434, 520] };
function milestone(name) {
  const P = G.prog;
  if (P.flags[name]) return;
  P.flags[name] = true; P.score++;
  logEv('milestone ' + name);
  const reveal = k => { if (P.decorT[k] < 1) { P.decorT[k] = 1; setTimeout(() => { burstAt(DECOR_POS[k]); Snd.unlock(); }, 700); } };
  const unlockHat = v => { if (!P.hats.includes(v)) { P.hats.push(v); P.cartFill++; SOURCES[2].wig = 1.5; burstAt([480, 560]); } };
  const unlockScarf = v => { if (!P.scarves.includes(v)) { P.scarves.push(v); P.crateFill++; SOURCES[3].wig = 1.5; burstAt([1805, 790]); } };
  switch (name) {
    case 'bigball': reveal('smoke'); break;
    case 'snowman': reveal('window'); reveal('smoke'); break;
    case 'woke': reveal('cat'); unlockHat(3); unlockHat(4); unlockScarf(3); break;
    case 'woke2': reveal('wreath'); break;
    case 'snowman3': P.decorT.bench = Math.max(P.decorT.bench, 1); burstAt(DECOR_POS.bench); Snd.unlock(); unlockHat(5); unlockScarf(4); break;
    case 'repair': P.decorT.bench = Math.max(P.decorT.bench, 2); burstAt(DECOR_POS.bench); break;
    case 'melt': unlockHat(6); for (const ic of G.icicles) ic.max *= 1.3; break;
    case 'night': unlockHat(7); unlockScarf(5); reveal('lantern'); break;
    case 'complete': P.decorT.window = 1; reveal('wreath'); reveal('cat'); break;
    case 'complete2': reveal('lantern'); P.decorT.bench = Math.max(P.decorT.bench, 2); break;
    case 'complete3': P.decorT.bench = 3; unlockHat(7); break;
    case 'woke4': P.decorT.bench = 3; reveal('lantern'); break;
    case 'snowman5': reveal('lantern'); break;
  }
}
function burstAt(p) {
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; fx('spark', p[0] + Math.cos(a) * rand(20, 60), p[1] + Math.sin(a) * rand(15, 45), { life: 0.9 + Math.random() * 0.5, size: 10 + Math.random() * 8, col: '#fff3c8' }); }
}
function updateDecor(dt) {
  const P = G.prog;
  for (const k in P.decor) {
    const t = k === 'bench' ? P.decorT.bench : P.decorT[k];
    P.decor[k] = approach(P.decor[k], t, dt * (k === 'bench' ? 2 : 0.6));
  }
}
function progressP() { return clamp(G.prog.score / 13, 0, 1); }

// ---------------------------------------------------------------- 小屋の動く部分
function initIcicles() {
  G.icicles = [];
  for (let x = 1702; x < 1915; x += 18 + Math.random() * 12) G.icicles.push({ x, y: lerp(LAYOUT.eaveR[1], LAYOUT.eaveFar[1], (x - 1690) / 230) + 12, len: rand(6, 22), max: rand(30, 85), drip: rand(0, 3), w: rand(3, 6) });
  for (const x of [1150, 1162, 1174]) G.icicles.push({ x, y: LAYOUT.eaveL[1] + 18 + (x - 1150) * -0.6, len: rand(10, 24), max: rand(40, 80), drip: rand(0, 3), w: rand(3, 5) });
}
function updateCabin(dt) {
  const W_ = G.W;
  for (const ic of G.icicles) {
    if (W_.sun > 0.2) {
      ic.len = Math.min(ic.max, ic.len + dt * 0.6 * W_.sun);
      ic.drip -= dt * W_.sun;
      if (ic.drip < 0) { ic.drip = rand(1.5, 4); fx('drop', ic.x, 850, { z: Math.max(30, 850 - ic.y - ic.len), vz: 0, life: 4, w: 0.05, px: Math.round(ic.x / 110) * 110 + 20, py: ic.x < 1300 ? 850 : 862 }); }
    }
  }
  G.cornice = clamp(G.cornice + dt * (0.0035 * W_.snow + 0.012 * W_.heavy), 0, 1.15);
  if (G.cornice >= 1.1) roofSlide();
  // 煙
  const sm = G.prog.decor.smoke;
  if (sm > 0.05) {
    D.smokeT = (D.smokeT || 0) - dt;
    if (D.smokeT < 0) { D.smokeT = 0.32 / (0.4 + sm); fx('smoke', LAYOUT.chimney.x + 26 + rand(-4, 4), LAYOUT.chimney.top - 4, { vx: rand(-4, 8), vy: -rand(28, 42), life: 6 + Math.random() * 3, size: 12 + Math.random() * 8, a: sm }); }
  }
  for (const s of SOURCES) s.wig = Math.max(0, s.wig - dt * 2.5);
  D.wreathSwing = (D.wreathSwing || 0) * Math.exp(-dt * 2);
}
function roofSlide() {
  if (G.cornice < 0.25) return false;
  const amt = G.cornice;
  G.cornice = 0;
  Snd.rumble(1800);
  for (let i = 0; i < Math.round(8 + amt * 10); i++) {
    const x = rand(1705, 1900);
    fx('chunk', x, rand(850, 930), { z: rand(380, 470), vx: rand(-60, 30), vy: rand(-5, 20), vz: rand(-20, 60), life: 4, size: rand(10, 24) });
  }
  puff(1800, 380, 10, 70);
  setTimeout(() => { addSnow(1790, 890, 120, 0.8); puff(1790, 880, 12, 80); for (let i = 0; i < 5; i++) stampMound(rand(1720, 1880), rand(860, 920), rand(40, 70)); }, 900);
  for (const st of G.stacks) if (st.awake) { setTimeout(() => { emote(st, 'surprise', 1.4); st.lookAt = { x: 1800, y: 600 }; st.lookT = 2.5; }, 300 + Math.random() * 400); }
  if (CR.cat.on > 0.5) { CR.cat.state = 'paw'; CR.cat.t = 0; CR.cat.pawT = 1; }
  logEv('roofslide');
  return true;
}
function knockIcicle(x) {
  let best = null, bd = 1e9;
  for (const ic of G.icicles) { const d = Math.abs(ic.x - x); if (d < bd && ic.len > 22) { bd = d; best = ic; } }
  if (!best || bd > 140) return false;
  const l = best.len;
  best.len = rand(4, 8);
  Snd.tinkle(best.x);
  const it = newItem('icicle', 0, best.x, clamp(rand(850, 930), groundMinY(best.x) + 6, 1200));
  it.len = clamp(l / 70, 0.5, 1.2);
  it.z = it.y - best.y; tossItem(it, rand(-40, 40), rand(10, 50), 20);
  logEv('icicle');
  return true;
}
function drawCabinDyn(ctx) {
  const P = G.prog, Wn = G.W.night;
  const Gl = LAYOUT.glass;
  const wl = Math.max(P.decor.window, G.W.night * 0.85, G.W.dawn * 0.4);
  // 窓の明かり
  if (wl > 0.01) {
    const fl = 0.92 + 0.08 * Math.sin(G.t * 7.3) * Math.sin(G.t * 3.1);
    const a = wl * fl;
    const g = ctx.createRadialGradient(Gl.x + Gl.w * 0.5, Gl.y + Gl.h * 0.6, 5, Gl.x + Gl.w * 0.5, Gl.y + Gl.h * 0.5, Gl.h * 0.75);
    g.addColorStop(0, rgbStr([255, 226, 150], a)); g.addColorStop(0.55, rgbStr([244, 172, 86], a)); g.addColorStop(1, rgbStr([186, 104, 48], a));
    ctx.fillStyle = g; ctx.fillRect(Gl.x, Gl.y, Gl.w, Gl.h);
  }
  drawCat(ctx);
  // 窓枠の十字
  ctx.fillStyle = '#3d2a1d';
  ctx.fillRect(Gl.x + Gl.w / 2 - 5, Gl.y, 10, Gl.h);
  ctx.fillRect(Gl.x, Gl.y + Gl.h * 0.45 - 5, Gl.w, 10);
  ctx.strokeStyle = '#3d2a1d'; ctx.lineWidth = 6; ctx.strokeRect(Gl.x + 2, Gl.y + 2, Gl.w - 4, Gl.h - 4);
  // 扉が開く（ノックすると猫がのぞく）
  if (D.door) {
    D.door.t += G.dt;
    const t = D.door.t, o = t < 0.5 ? smooth(t / 0.5) : (t < 2.6 ? 1 : 1 - smooth((t - 2.6) / 0.6));
    if (t > 3.3) D.door = null;
    else if (o > 0.01) {
      const Dd = LAYOUT.door;
      const gw = ctx.createLinearGradient(Dd.x, Dd.y, Dd.x, Dd.y + Dd.h);
      gw.addColorStop(0, 'rgba(255,196,110,' + o + ')'); gw.addColorStop(1, 'rgba(214,120,56,' + o + ')');
      ctx.fillStyle = gw; ctx.fillRect(Dd.x, Dd.y, Dd.w, Dd.h);
      // 猫が顔を出す
      const cy = Dd.y + Dd.h - 30 - o * 20, cx = Dd.x + Dd.w * 0.62;
      ctx.globalAlpha = o; ctx.fillStyle = '#3e2618';
      ctx.beginPath(); ctx.ellipse(cx, cy, 24, 20, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - 21, cy - 6); ctx.lineTo(cx - 16, cy - 32); ctx.lineTo(cx - 4, cy - 17); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 21, cy - 6); ctx.lineTo(cx + 16, cy - 32); ctx.lineTo(cx + 4, cy - 17); ctx.fill();
      ctx.fillStyle = '#ffe08a'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + k * 9, cy - 2, 4, 5, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#1a120c'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + k * 9, cy - 2, 1.5, 4, 0, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      // 扉の板（蝶番側へ回る）
      const dw = Dd.w * (1 - o * 0.82);
      const g2 = ctx.createLinearGradient(Dd.x, 0, Dd.x + dw, 0);
      g2.addColorStop(0, '#6b4c39'); g2.addColorStop(1, '#3a281e');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.moveTo(Dd.x, Dd.y); ctx.lineTo(Dd.x + dw, Dd.y - o * 14); ctx.lineTo(Dd.x + dw, Dd.y + Dd.h + o * 10); ctx.lineTo(Dd.x, Dd.y + Dd.h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(30,20,14,0.6)'; ctx.lineWidth = 2;
      for (let k = 1; k < 5; k++) { const xx = Dd.x + dw * k / 5; ctx.beginPath(); ctx.moveTo(xx, Dd.y - o * 14 * k / 5); ctx.lineTo(xx, Dd.y + Dd.h + o * 10 * k / 5); ctx.stroke(); }
      D.doorLight = o;
    }
  } else D.doorLight = 0;
  // リース
  if (P.decor.wreath > 0.01) {
    const sp = wreathSprite(), L = LAYOUT.wreath;
    ctx.globalAlpha = P.decor.wreath;
    const k = (L.r * 2 / 120) / sp.s * (0.7 + 0.3 * P.decor.wreath);
    setLocal(ctx, L.x, L.y - 30, Math.sin(G.t * 2) * D.wreathSwing * 0.3, k, k);
    ctx.drawImage(sp.c, -sp.ax, -sp.ay + 30 / k);
    resetT(ctx); ctx.globalAlpha = 1;
  }
  // ランタン
  if (P.decor.lantern > 0.01) {
    const x = 1676, y = 455 + Math.sin(G.t * 1.5) * 1.5;
    ctx.globalAlpha = P.decor.lantern;
    ctx.strokeStyle = '#2b2a2e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 420); ctx.lineTo(x, y - 22); ctx.stroke();
    ctx.fillStyle = 'rgba(255,214,140,' + (0.7 + Wn * 0.3) + ')'; ctx.fillRect(x - 11, y - 18, 22, 30);
    ctx.strokeStyle = '#2b2a2e'; ctx.lineWidth = 3; ctx.strokeRect(x - 12, y - 19, 24, 32);
    ctx.fillStyle = '#2b2a2e'; ctx.beginPath(); ctx.moveTo(x - 15, y - 19); ctx.lineTo(x, y - 30); ctx.lineTo(x + 15, y - 19); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 作業台の道具
  const bl = Math.round(P.decor.bench);
  if (P.decor.bench > 0.05) {
    const sp = benchToolsSprite(Math.max(1, Math.ceil(P.decor.bench)));
    ctx.globalAlpha = clamp(P.decor.bench, 0, 1);
    ctx.drawImage(sp.c, LAYOUT.bench.x + 30, 540, 360, 80);
    ctx.globalAlpha = 1;
  }
  // 軒先に張り出した雪（雪庇）
  if (G.cornice > 0.05) {
    const c = G.cornice;
    ctx.fillStyle = '#e6ecf5';
    ctx.beginPath(); ctx.moveTo(1692, 352);
    for (let i = 0; i <= 10; i++) { const x = lerp(1692, 1920, i / 10); ctx.lineTo(x, lerp(352, 360, i / 10) + c * (16 + 12 * Math.sin(i * 1.7))); }
    ctx.lineTo(1920, 345); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(160,176,210,0.6)';
    ctx.beginPath(); for (let i = 0; i <= 10; i++) { const x = lerp(1692, 1920, i / 10); ctx.lineTo(x, lerp(352, 360, i / 10) + c * (16 + 12 * Math.sin(i * 1.7)) - 3); } ctx.lineTo(1920, 370); ctx.lineTo(1692, 362); ctx.fill();
  }
  // つらら
  for (const ic of G.icicles) {
    const g = ctx.createLinearGradient(ic.x - ic.w, 0, ic.x + ic.w, 0);
    g.addColorStop(0, 'rgba(170,196,230,0.75)'); g.addColorStop(0.4, 'rgba(245,250,255,0.95)'); g.addColorStop(1, 'rgba(150,176,214,0.7)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(ic.x - ic.w, ic.y); ctx.quadraticCurveTo(ic.x - ic.w * 0.3, ic.y + ic.len * 0.6, ic.x, ic.y + ic.len); ctx.quadraticCurveTo(ic.x + ic.w * 0.3, ic.y + ic.len * 0.6, ic.x + ic.w, ic.y); ctx.closePath(); ctx.fill();
    if (G.W.sun > 0.2 && ic.drip < 0.5) { ctx.fillStyle = 'rgba(220,235,255,0.9)'; ctx.beginPath(); ctx.arc(ic.x, ic.y + ic.len + 2 + (0.5 - ic.drip) * 6, 2, 0, TAU); ctx.fill(); }
  }
}
// 光（夜の窓明かり等）を加算で
function drawLights(ctx) {
  const P = G.prog, Wn = G.W.night;
  const wl = Math.max(P.decor.window, Wn * 0.85, G.W.dawn * 0.4);
  ctx.globalCompositeOperation = 'lighter';
  if (wl > 0.01) {
    const a = wl * (0.48 + Wn * 0.32 + G.W.dawn * 0.1);
    const Gl = LAYOUT.glass, cx = Gl.x + Gl.w / 2, cy = Gl.y + Gl.h / 2;
    ctx.drawImage(softDot('#ff9e48', 128, 0.15), cx - 300, cy - 260, 600, 520);
    ctx.globalAlpha = a;
    ctx.drawImage(softDot('#ffb060', 128, 0.1), cx - 200, cy - 180, 400, 360);
    ctx.globalAlpha = a * 0.9;
    ctx.drawImage(softDot('#ff9a40', 128, 0.1), 1430 - 380, 830 - 90, 760, 180);
    ctx.globalAlpha = a * 0.45;
    ctx.drawImage(softDot('#ffb066', 128, 0.1), 1330 - 260, 640 - 120, 520, 240);
    ctx.globalAlpha = 1;
  }
  if (D.doorLight > 0.01) {
    ctx.globalAlpha = D.doorLight * 0.8;
    ctx.drawImage(softDot('#ffa850', 128, 0.1), 1768 - 260, 840 - 60, 520, 140);
    ctx.drawImage(softDot('#ffb860', 128, 0.1), 1768 - 150, 600 - 220, 300, 440);
    ctx.globalAlpha = 1;
  }
  if (P.decor.lantern > 0.01) {
    ctx.globalAlpha = P.decor.lantern * (0.25 + Wn * 0.6);
    ctx.drawImage(softDot('#ffb860', 128, 0.1), 1676 - 110, 450 - 110, 220, 220);
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
// 動かないときは描いた絵を使い回す
const RC = {};
function cachedRegion(ctx, name, key, x0, y0, w, h, fn) {
  let c = RC[name];
  if (!c || c.key !== key || c.s !== BASE.s) {
    const cv = (c && c.cv) || mkCanvas(1, 1);
    cv.width = Math.ceil(w * BASE.s); cv.height = Math.ceil(h * BASE.s);
    const g = cv.getContext('2d');
    const save = BASE;
    BASE = { s: save.s, ox: -x0 * save.s, oy: -y0 * save.s };
    g.setTransform(BASE.s, 0, 0, BASE.s, BASE.ox, BASE.oy);
    fn(g);
    BASE = save;
    c = RC[name] = { cv, key, s: BASE.s };
  }
  ctx.drawImage(c.cv, x0, y0, w, h);
}
function drawCartPile(ctx, P, cz) {
  // 荷車：毛糸の山（くしゃっとしたマフラーの上に帽子が積もる）
  const nH = Math.min(8, 5 + Math.floor(P.cartFill / 2));
  const heap = [[470, 588, -0.25], [545, 582, 0.15], [610, 590, 0.4], [505, 600, 0.05]];
  heap.forEach((h, i) => { const v = P.scarves[i % P.scarves.length], sp = scarfGroundSprite(v), k = 0.62 / sp.s; setLocal(ctx, h[0], h[1] + cz * 0.5, h[2], k, k); ctx.drawImage(sp.c, -sp.ax, -sp.ay); resetT(ctx); });
  const cartSc = P.scarves.slice(0, 4);
  cartSc.forEach((v, i) => {
    const x0 = 440 + i * 50, y0 = 602 - i * 1.5, sw = Math.sin(G.t * 1.3 + i) * 2 + cz * 0.4;
    const rope = []; for (let k = 0; k < 5; k++) rope.push({ x: x0 + k * 2 + sw * k * 0.3, y: y0 + k * 17 });
    scarfTail(ctx, SCARVES[v], rope, 28);
  });
  const spots = [[575, 578, 0.18], [478, 582, -0.2], [626, 566, 0.32], [528, 560, 0.04], [432, 572, -0.34], [588, 538, 0.22], [488, 542, -0.12], [540, 522, 0.28]];
  for (let i = 0; i < nH; i++) { const s = spots[i]; const hv = P.hats[(i + Math.floor(i / P.hats.length)) % P.hats.length]; drawHatAt(ctx, hv, s[0], s[1] + 8 + cz * (i % 2 ? 1 : -1), 90, s[2]); }
  snowCapDraw(ctx, 600, 520 + cz, 44, 0.85);
  snowCapDraw(ctx, 470, 538 + cz, 30, 0.6);
}
function drawCratePile(ctx, P, xz) {
  // 木箱：あふれるマフラー
  const scs = P.scarves.slice(0, Math.min(P.scarves.length, 6));
  scs.forEach((v, i) => {
    const sp = scarfGroundSprite(v), k = 0.78 / sp.s;
    setLocal(ctx, 1752 + (i % 3) * 66, 770 + Math.floor(i / 3) * -18 + xz * (i % 2 ? 1 : -1), (i % 2 ? 0.25 : -0.2), k, k);
    ctx.drawImage(sp.c, -sp.ax, -sp.ay); resetT(ctx);
  });
  for (let i = 0; i < 2; i++) {
    const v = P.scarves[(i * 2 + 1) % P.scarves.length];
    const x0 = 1760 + i * 90, y0 = 778, sw = Math.sin(G.t * 1.1 + i * 2) * 2 + xz * 0.4;
    const rope = []; for (let k = 0; k < 6; k++) rope.push({ x: x0 + k * 3 + sw * k * 0.3, y: y0 + k * 18 });
    scarfTail(ctx, SCARVES[v], rope, 34);
  }
}
// 荷車・木箱の中身（減らない山）
function drawSourceContents(ctx) {
  const P = G.prog;
  const cw = SOURCES[2].wig, cz = Math.sin(G.t * 30) * cw * 6;
  const keyC = P.hats.join(',') + '|' + P.scarves.join(',') + '|' + P.cartFill;
  if (cw > 0) drawCartPile(ctx, P, cz); else cachedRegion(ctx, 'cart', keyC, 370, 420, 350, 300, g => drawCartPile(g, P, 0));
  const xw = SOURCES[3].wig, xz = Math.sin(G.t * 30) * xw * 5;
  const keyX = P.scarves.join(',');
  if (xw > 0) drawCratePile(ctx, P, xz); else cachedRegion(ctx, 'crate', keyX, 1630, 690, 290, 230, g => drawCratePile(g, P, 0));
  // 紙のロール
  ctx.fillStyle = '#ddd2bf'; ctx.beginPath(); ctx.ellipse(1712, 768, 34, 14, -0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c4b49b'; ctx.beginPath(); ctx.ellipse(1682, 778, 8, 13, -0.3, 0, TAU); ctx.fill();
  // 小枝の束
  const lw = SOURCES[4].wig, lz = Math.sin(G.t * 30) * lw * 5;
  for (let i = 0; i < 3; i++) drawTwig(ctx, 150 + i * 34, 520 + lz - i * 4, -0.5 - i * 0.25, 70, 11 + i * 3, 0, false);
  // バケツと袋のゆれ
  if (SOURCES[0].wig > 0) puff(1118, 722, 1, 14, { col: '#555' });
}

// ---------------------------------------------------------------- 小物を出す
function pickVariant(kind) {
  const pool = kind === 'hat' ? G.prog.hats : G.prog.scarves;
  const present = G.items.filter(i => i.kind === kind && i.state !== 'dead').map(i => i.v);
  const fresh = pool.filter(v => !present.includes(v));
  return pick(fresh.length ? fresh : pool);
}
function popFromSource(src, held) {
  const loose = G.items.filter(i => i.state === 'ground' || i.state === 'fly');
  if (loose.length > 16) { const o = loose[0]; o.state = 'dead'; stampMound(o.x, o.y, 30 * persp(o.y)); }
  const v = (src.kind === 'hat' || src.kind === 'scarf') ? pickVariant(src.kind) : 0;
  const it = newItem(src.kind, v, src.from[0], src.from[1]);
  src.wig = 1;
  const snd = { hat: 'fluff', scarf: 'fluff', twig: 'tok', coal: 'clink', carrot: 'pop' }[src.kind];
  Snd[snd](src.from[0]);
  if (held) return it;
  // まず雪だるまへ直接とんでいく（付く様子が見える）
  it.z = 0;
  if (sendToReceiver(it, src.from[0], src.from[1])) { puff(src.from[0], src.from[1], 3, 26); logEv('pop ' + src.kind + v + ' -> snowman'); return it; }
  // 受け取る子がいなければ広場へ放る
  const tx = clamp(src.from[0] + (src.from[0] < 960 ? 1 : -1) * rand(60, 220), 120, 1780);
  const ty = clamp(groundMinY(tx) + rand(30, 150), 0, 1180);
  const T = 0.75;
  it.y = ty; it.z = Math.max(10, ty - src.from[1]);
  it.state = 'fly'; it.vx = (tx - it.x) / T; it.vy = 0; it.vz = 0.5 * 900 * T - it.z / T; it.vr = rand(-5, 5);
  puff(src.from[0], src.from[1], 3, 26);
  logEv('pop ' + src.kind + v);
  return it;
}

// ---------------------------------------------------------------- 天気の巡り
function setPhase(k) {
  const w = G.W;
  D.phaseK = k;
  w.heavyT = 0; w.auroraT = 0;
  switch (k) {
    case 'snowy': w.snowT = rand(0.45, 0.75); w.sunT = 0; w.nightT = 0; w.dawnT = 0; w.windT = rand(0.05, 0.18); break;
    case 'heavy': w.snowT = 1; w.heavyT = 1; w.sunT = 0; w.windT = 0.25; logEv('heavy'); for (const st of G.stacks) if (st.awake) setTimeout(() => emote(st, 'catch', 3), Math.random() * 2500); break;
    case 'sunny':
      w.snowT = 0; w.sunT = 1; w.nightT = 0; w.windT = 0.04; logEv('sun');
      for (const st of G.stacks) if (st.awake) setTimeout(() => { emote(st, 'surprise', 1.2); st.lookAt = { x: 900, y: 0 }; st.lookT = 2; }, 1500 + Math.random() * 2000);
      break;
    case 'night':
      w.nightT = 1; w.snowT = 0.22; w.sunT = 0; w.windT = 0.05; D.nightCount++; logEv('night');
      milestone('night');
      setTimeout(spawnOwl, 9000);
      D.auroraAt = G.t + rand(14, 26);
      D.danceAt = G.t + rand(20, 30);
      break;
    case 'dawn': w.nightT = 0; w.dawnT = 1; w.snowT = 0.3; logEv('dawn'); for (const st of G.stacks) if (st.awake) setTimeout(() => emote(st, 'yawn', 1.6), Math.random() * 3000); break;
  }
  if (k !== 'dawn') w.dawnT = 0;
}
function updatePhases(dt) {
  D.phaseT += dt;
  const ph = PHASES[D.phaseI % PHASES.length];
  if (D.phaseK === undefined) setPhase(ph.k);
  let dur = ph.d;
  // 最初の晴れは雪だるまができるまで少し待つ
  if (PHASES[(D.phaseI + 1) % PHASES.length].k === 'sunny' && D.phaseI < 2 && !G.stacks.some(s => s.parts.length >= 2 && s.awake)) dur += 40;
  if (D.phaseT > dur) {
    D.phaseT = 0; D.phaseI++;
    setPhase(PHASES[D.phaseI % PHASES.length].k);
  }
  if (D.phaseK === 'night') {
    if (D.auroraAt && G.t > D.auroraAt) { D.auroraAt = 0; G.W.auroraT = 1; logEv('aurora'); for (const st of G.stacks) if (st.awake) setTimeout(() => { emote(st, 'ooh', 3); }, Math.random() * 1500); }
    if (D.danceAt && G.t > D.danceAt) { D.danceAt = 0; startDance(); }
    if (Math.random() < dt * 0.05) { fx('shoot', rand(300, 1500), rand(20, 120), { vx: rand(500, 800), vy: rand(120, 220), life: 0.9 }); Snd.sparkle(900); }
  }
}

// ---------------------------------------------------------------- できごと
function cool(k, s) { if (D.cd[k] && G.t < D.cd[k]) return false; D.cd[k] = G.t + s; return true; }
function eventTick(dt) {
  D.nextEv -= dt;
  if (D.nextEv > 0) return;
  D.nextEv = rand(13, 22);
  const awake = G.stacks.filter(s => s.awake && !s.held);
  const armed = awake.filter(hasArms);
  const opts = [];
  if (CR.birds.length < 3) opts.push(['birds', 3]);
  else opts.push(['birdsMove', 2]);
  if (!CR.hare && G.t > 35) opts.push(['hare', 3]);
  opts.push(['wind', G.t > 25 ? 2 : 0]);
  if (G.t > 50 && !CR.squirrel) opts.push(['squirrel', 2]);
  if (G.cornice > 0.6) opts.push(['roof', 2]);
  if (G.W.sun > 0.5) opts.push(['icicle', 2]);
  if (armed.length >= 2 && G.W.night < 0.5) opts.push(['fight', 2]);
  if (armed.length >= 1 && G.stacks.filter(isBall).length < 6) opts.push(['selfbuild', 2]);
  if (G.prog.decor.window > 0.5) opts.push(['cat', 1]);
  if (findFetch(awake)) opts.push(['fetch', 4]);
  let tot = 0; for (const o of opts) tot += o[1];
  let r = Math.random() * tot;
  for (const o of opts) {
    r -= o[1];
    if (r <= 0) { runEvent(o[0], awake, armed); break; }
  }
}
function runEvent(k, awake, armed) {
  switch (k) {
    case 'birds': if (!cool('birds', 20)) return; spawnBird(); setTimeout(spawnBird, 1200); if (Math.random() < 0.5) setTimeout(spawnBird, 2600); break;
    case 'birdsMove': for (const b of CR.birds) if (b.state === 'perch' && Math.random() < 0.6) birdTakeOff(b, false); break;
    case 'hare': if (!cool('hare', 50)) return; spawnHare(); break;
    case 'wind': if (!cool('wind', 28)) return; gust(); break;
    case 'squirrel': if (!cool('squirrel', 55)) return; spawnSquirrel(); break;
    case 'roof': roofSlide(); break;
    case 'icicle': knockIcicle(rand(1700, 1900)); break;
    case 'fight': if (!cool('fight', 35)) return; startFight(armed); break;
    case 'selfbuild': selfBuild(armed); break;
    case 'cat': CR.cat.state = 'paw'; CR.cat.t = 0; CR.cat.pawT = 1.4; Snd.meow(1434); break;
    case 'fetch': {
      const f = findFetch(awake); if (!f) return;
      const { st, it, side } = f;
      const p = persp(it.y);
      const c = clampGround(it.x - side * (st.parts[0].s * p * 0.4), it.y);
      st.walk = { x: c[0], y: c[1], fetch: it, side };
      st.bubble = { icon: { t: it.kind === 'twig' ? 'twig' : (it.kind === 'carrot' ? 'carrot' : it.kind), v: it.v }, t: 0, dur: 2 };
      emote(st, 'ooh', 1.2);
      logEv('fetch go ' + st.id);
      break;
    }
  }
}
// 落とした物を自分で拾いに行く
function findFetch(awake) {
  for (const st of awake) {
    if (st.walk || st.talk) continue;
    const I = st.items;
    for (const it of G.items) {
      if (it.state !== 'ground') continue;
      const dd = Math.hypot(it.x - st.x, (it.y - st.y) * 1.5);
      if (dd > 520) continue;
      if (it.kind === 'hat' && !I.hat) return { st, it, side: it.x > st.x ? 1 : -1 };
      if (it.kind === 'scarf' && !I.scarf) return { st, it, side: it.x > st.x ? 1 : -1 };
      if (it.kind === 'twig' && hasArms(st) && (!I.armL || !I.armR)) return { st, it, side: I.armL ? 1 : -1 };
    }
  }
  return null;
}
function gust() {
  G.W.gust = 1.2; Snd.wind(1);
  logEv('gust');
  // 帽子は飛ばされない：みんなあわてて帽子を押さえる
  for (const st of G.stacks) {
    if (!st.awake || st.held || !st.items.hat) continue;
    const it = st.items.hat;
    setTimeout(() => {
      if (st.items.hat !== it) return;
      it.tilt = 0.35; st.A.hatHop = 1; st.A.hatV = 120;
      st.reachDir = -1;
      emote(st, hasArms(st) ? 'reach' : 'surprise', 1.4, { force: true });
      setTimeout(() => { it.tilt = 0; if (G.stacks.includes(st)) emote(st, 'laugh', 1.4, { force: true }); }, 1500);
    }, 400 + Math.random() * 900);
  }
  for (const st of G.stacks) if (isBall(st) && st.parts[0].s < 70 && Math.random() < 0.7) { st.vx += rand(120, 200); st.vy += rand(-20, 20); }
  for (const st of G.stacks) if (st.awake && Math.random() < 0.5) setTimeout(() => emote(st, Math.random() < 0.5 ? 'surprise' : 'giggle', 1.2), Math.random() * 1500);
}
function startFight(armed) {
  if (armed.length < 2) return;
  const a = pick(armed);
  const others = armed.filter(s => s !== a && Math.abs(s.x - a.x) > 150);
  if (!others.length) return;
  const b = pick(others);
  logEv('fight ' + a.id + ' ' + b.id);
  let n = 0;
  const volley = (p, q) => {
    if (!G.stacks.includes(p) || !G.stacks.includes(q) || n > 4) {
      if (G.stacks.includes(a) && G.stacks.includes(b)) { emote(a, 'laugh', 2, { force: true }); setTimeout(() => emote(b, Math.random() < 0.8 ? 'laugh' : 'grumble', 2, { force: true }), 400); friendUp(a, b, 1); }
      return;
    }
    n++;
    emote(p, 'throw', 0.7, { force: true });
    p.lookAt = q; p.lookT = 2; q.lookAt = p; q.lookT = 2;
    setTimeout(() => throwAt(p, q), 280);
    setTimeout(() => volley(q, p), 1700 + Math.random() * 600);
  };
  volley(a, b);
}
function selfBuild(armed) {
  const st = pick(armed);
  if (!st) return;
  const small = G.stacks.filter(s => isBall(s) && s.parts[0].s < 55 && !s.held);
  // 小さい玉が2つ近くにあれば積んでミニ雪だるまに
  for (let i = 0; i < small.length; i++) for (let j = 0; j < small.length; j++) {
    if (i === j) continue;
    const A_ = small[i], B = small[j];
    if (Math.hypot(A_.x - B.x, A_.y - B.y) < 260 && A_.parts[0].s >= B.parts[0].s) {
      emote(st, 'hello', 1.2); st.lookAt = A_; st.lookT = 2;
      B.z = 60; stackOnto(B, A_); logEv('selfstack');
      return;
    }
  }
  const p = persp(st.y);
  const side = st.x < 900 ? 1 : -1;
  const c = clampGround(st.x + side * (st.parts[0].s * p + 70), st.y + rand(10, 40));
  const nb = newStack(c[0], c[1], [rand(26, 38)]);
  G.stacks.push(nb);
  emote(st, 'joy', 1.4); Snd.scoop(c[0]); stampPrint(c[0], c[1], persp(c[1]), 'scoop');
  puff(c[0], c[1] - 10, 4, 24);
  logEv('selfbuild');
}
function friendUp(a, b, k) { a.friend[b.id] = (a.friend[b.id] || 0) + k; b.friend[a.id] = (b.friend[a.id] || 0) + k; }

// ---------------------------------------------------------------- 会話
function talkTick(dt) {
  D.talkT -= dt;
  for (const st of G.stacks) if (st.talk) {
    const T = st.talk;
    if (T.a !== st) continue;
    T.t += dt;
    if (T.t > 1.6) { T.t = 0; T.step++; talkStep(T); }
  }
  if (D.talkT > 0) return;
  D.talkT = rand(4, 8);
  const free = G.stacks.filter(s => s.awake && !s.talk && !s.held && s.emo !== 'sad' && s.emo !== 'angry');
  if (free.length < 2) return;
  const a = pick(free);
  const near = free.filter(s => s !== a && Math.abs(s.x - a.x) < 700 && Math.abs(s.y - a.y) < 300);
  if (!near.length) return;
  const b = pick(near);
  const T = { a, b, step: 0, t: 0, topic: chooseTopic(a, b) };
  a.talk = T; b.talk = T;
  talkStep(T);
}
function chooseTopic(a, b) {
  const o = ['greet', 'joke', 'weather'];
  if (b.items.hat || b.items.scarf) o.push('fashion', 'fashion');
  if (a.fav && !hasFav(a)) o.push('wish');
  if (CR.birds.length || CR.hare) o.push('visitor');
  if (a.items.scarf || b.items.scarf) o.push('song');
  if (Math.random() < 0.18) o.push('argue');
  if ((a.friend[b.id] || 0) >= 2) o.push('hug', 'hug');
  return pick(o);
}
function talkStep(T) {
  const { a, b } = T;
  if (!G.stacks.includes(a) || !G.stacks.includes(b) || a.held || b.held) { endTalk(T); return; }
  a.lookAt = b; a.lookT = 2; b.lookAt = a; b.lookT = 2;
  const icon = t => ({ t, v: 0 });
  const wIcon = G.W.sun > 0.5 ? 'sun' : (G.W.night > 0.5 ? 'moon' : 'flake');
  const S = T.step;
  switch (T.topic) {
    case 'greet':
      if (S === 0) emote(a, 'hello', 1.5); else if (S === 1) emote(b, 'hello', 1.5); else if (S === 2) emote(a, 'giggle', 1.2); else endTalk(T, 1);
      break;
    case 'joke':
      if (S === 0) { a.bubble = { icon: icon('ball'), t: 0, dur: 1.6 }; emote(a, 'giggle', 1.4); } else if (S === 1) emote(b, 'laugh', 1.6); else if (S === 2) emote(a, 'laugh', 1.4); else endTalk(T, 1);
      break;
    case 'weather':
      if (S === 0) { a.bubble = { icon: icon(wIcon), t: 0, dur: 1.8 }; emote(a, wIcon === 'sun' ? 'worried' : 'hello', 1.4); }
      else if (S === 1) emote(b, wIcon === 'sun' ? 'fear' : (wIcon === 'moon' ? 'yawn' : 'catch'), 1.6);
      else endTalk(T, 1);
      break;
    case 'fashion': {
      const it = b.items.hat || b.items.scarf;
      if (S === 0) { if (it) a.bubble = { icon: { t: it.slot === 'hat' ? 'hat' : 'scarf', v: it.v }, t: 0, dur: 1.8 }; emote(a, 'ooh', 1.4); }
      else if (S === 1) emote(b, 'proud', 1.6); else if (S === 2) emote(a, 'delight', 1.4); else endTalk(T, 1);
      break;
    }
    case 'wish':
      if (S === 0) { a.bubble = { icon: { t: a.fav.kind, v: a.fav.v }, t: 0, dur: 2 }; emote(a, 'worried', 1.6); }
      else if (S === 1) { emote(b, 'ooh', 1.4); b.lookAt = { x: a.fav.kind === 'hat' ? 480 : 1800, y: 600 }; b.lookT = 2; }
      else if (S === 2) emote(a, 'sad', 1.4); else endTalk(T, 0.5);
      break;
    case 'visitor': {
      const v = CR.hare || CR.birds[0];
      if (S === 0) { a.bubble = { icon: icon('bird'), t: 0, dur: 1.6 }; emote(a, 'ooh', 1.4); }
      else if (S === 1) { emote(b, 'surprise', 1.2); if (v) { b.lookAt = v; b.lookT = 2.5; a.lookAt = v; a.lookT = 2.5; } }
      else endTalk(T, 1);
      break;
    }
    case 'song':
      if (S === 0) emote(a, 'hum', 2.2); else if (S === 1) emote(b, 'hum', 2.2); else if (S === 2) { emote(a, 'joy', 1.4); emote(b, 'joy', 1.4, { quiet: true }); } else endTalk(T, 1);
      break;
    case 'argue':
      if (S === 0) { a.bubble = { icon: icon('ball'), t: 0, dur: 1.6 }; emote(a, 'grumble', 1.5); }
      else if (S === 1) emote(b, 'angry', 1.6);
      else if (S === 2) emote(a, 'angry', 1.6);
      else if (S === 3) { emote(b, 'sad', 1.6); a.lookAt = { x: a.x + (a.x - b.x), y: a.y - 200 }; a.lookT = 1.5; }
      else if (S === 4) { emote(a, 'love', 1.8); a.bubble = { icon: icon('heart'), t: 0, dur: 1.6 }; }
      else if (S === 5) emote(b, 'love', 1.6);
      else endTalk(T, 1);
      break;
    case 'hug': {
      if (S === 0) { emote(a, 'love', 2.4); emote(b, 'love', 2.4, { quiet: true }); const d = Math.sign(b.x - a.x); a.hugLean = d * 0.1; b.hugLean = -d * 0.1; }
      else if (S === 1) { a.A.hv = 160; b.A.hv = 160; } else { a.hugLean = 0; b.hugLean = 0; endTalk(T, 1); }
      break;
    }
  }
}
function endTalk(T, f) {
  T.a.talk = null; T.b.talk = null; T.a.hugLean = 0; T.b.hugLean = 0;
  if (f) friendUp(T.a, T.b, f);
  // 仲良しは少しずつ寄っていく
  const fr = T.a.friend[T.b.id] || 0;
  const d = Math.hypot(T.a.x - T.b.x, T.a.y - T.b.y);
  if (fr >= 2 && d > 260 && !T.b.held) {
    const k = (d - 230) / d;
    const c = clampGround(T.b.x + (T.a.x - T.b.x) * k * 0.6, T.b.y + (T.a.y - T.b.y) * k * 0.6);
    T.b.walk = { x: c[0], y: c[1] };
  }
}

// ---------------------------------------------------------------- 夜の踊り
function startDance() {
  const m = G.stacks.filter(s => s.awake && !s.held);
  if (m.length < 2) return;
  G.dance = { members: m, t: 0, beat: 0, next: 0, seq: [0, 2, 4, 2, 5, 4, 2, 0, 1, 3, 5, 3, 4, 2, 1, 0], i: 0 };
  for (const s of m) { s.emo = 'dance'; s.emoT = 0; s.emoDur = 14; }
  logEv('dance');
}
function updateDance(dt) {
  const d = G.dance; if (!d) return;
  d.t += dt; d.beat += dt * 2.2;
  if (d.beat >= d.next) {
    d.next += 1;
    Snd.note(d.seq[d.i % d.seq.length] + 2, 900);
    d.i++;
    for (const s of d.members) if (G.stacks.includes(s) && !s.held && s.A.hop === 0 && d.i % 2 === 0) s.A.hv = 140;
    if (d.i % 4 === 0) { const s = pick(d.members); if (s.L) fx('note', s.L.head.cx, s.L.head.cy - s.L.head.ry, { vy: -40, life: 1.5, size: 18, col: '#7d6bb0' }); }
  }
  if (d.t > 14 || G.W.night < 0.4) { for (const s of d.members) if (s.emo === 'dance') { s.emoT = 99; } G.dance = null; }
}

// ---------------------------------------------------------------- ヒント（文字を使わない手の動き）
function hintTick(dt) {
  if (D.hint) { D.hint.t += dt; if (D.hint.t > D.hint.dur || G.t - G.lastInput < 0.3) D.hint = null; return; }
  if (G.t - G.lastInput < 9) return;
  D.hintT -= dt;
  if (D.hintT > 0) return;
  D.hintT = 14;
  const sleeper = G.stacks.find(s => s.parts.length >= 2 && !s.awake);
  if (sleeper && !G.prog.flags.woke) {
    const L = sleeper.L || layoutStack(sleeper);
    D.hint = { t: 0, dur: 3.2, x0: 480, y0: 560, x1: L.head.cx, y1: L.head.cy - L.head.ry * 0.5, icon: { t: 'hat', v: 0 } };
    sleeper.bubble = { icon: { t: 'hat', v: 0 }, t: 0, dur: 3 };
    SOURCES[2].wig = 1;
    return;
  }
  const ball = G.stacks.find(s => isBall(s) && s.parts[0].s < 120);
  if (!G.prog.flags.bigball && ball) {
    D.hint = { t: 0, dur: 3, x0: ball.x, y0: ball.y - 40, x1: ball.x + (ball.x < 900 ? 300 : -300), y1: ball.y + 60, icon: null };
    return;
  }
  if (!G.prog.flags.snowman) {
    const balls = G.stacks.filter(isBall).sort((a, b) => a.parts[0].s - b.parts[0].s);
    if (balls.length >= 2) {
      const a = balls[0], b = balls[balls.length - 1];
      D.hint = { t: 0, dur: 3, x0: a.x, y0: a.y - 30, x1: b.x, y1: b.y - b.parts[0].s * persp(b.y) * 1.8, icon: null };
    }
  }
}
function drawHint(ctx) {
  const h = D.hint; if (!h) return;
  const k = clamp(h.t / h.dur, 0, 1);
  const m = smooth(clamp((k - 0.15) / 0.65, 0, 1));
  const x = lerp(h.x0, h.x1, m), y = lerp(h.y0, h.y1, m) - Math.sin(m * Math.PI) * 60;
  const a = Math.min(1, k * 6, (1 - k) * 6) * 0.75;
  ctx.globalAlpha = a;
  if (h.icon && m > 0.02) drawIcon(ctx, h.icon, x + 10, y - 26, 70);
  // てぶくろの手
  const press = k < 0.15 ? 1 - k / 0.15 * 0.25 : 0.75;
  ctx.save(); ctx.translate(x + 6, y + 8); ctx.rotate(-0.35); ctx.scale((press + 0.25) * 1.5, (press + 0.25) * 1.5);
  ctx.fillStyle = 'rgba(60,70,110,0.25)'; ctx.beginPath(); ctx.ellipse(6, 50, 26, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f6f4f0'; ctx.strokeStyle = 'rgba(110,128,180,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-16, 36); ctx.lineTo(-18, 6); ctx.quadraticCurveTo(-18, -24, 2, -26); ctx.quadraticCurveTo(22, -24, 20, 4); ctx.lineTo(18, 36); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-22, 8, 7, 13, -0.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c85a4c'; ctx.fillRect(-19, 34, 40, 12); ctx.strokeRect(-19, 34, 40, 12);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y - 22, 10 + (1 - press) * 40, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 1;
}

function directorUpdate(dt) {
  updatePhases(dt);
  eventTick(dt);
  talkTick(dt);
  updateDance(dt);
  updateDecor(dt);
  updateCabin(dt);
  hintTick(dt);
  // 初回の訪問を早めに
  if (!D.firstBird && G.t > 12) { D.firstBird = true; spawnBird(); setTimeout(spawnBird, 1500); }
  if (!D.firstHare && G.t > 42) { D.firstHare = true; spawnHare(); }
}
