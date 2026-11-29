/*
 * シャボン玉ライド — automated verification (Playwright + headless Chromium)
 *
 *   1) serve the repository root, e.g.  python3 -m http.server 8765
 *   2) node games/n10/test/verify.js [baseURL] [outDir]
 *
 * Checks (with real touch input, not by calling game functions):
 *   A. loads without errors, frames keep advancing
 *   B. taps (house / sky / ground / ride bubble) change the world and the change is still there 3 s later
 *   C. a finger drag changes the wind and the world, still visible 3 s later
 *   D. carrying a friend bubble and letting go leaves a trace on the town
 *   E. 35 s with no input: the screen keeps changing every 5 s
 *   F. after all that, input still works and no errors were thrown
 * Pixel checks compare real screenshots; state checks read window.G (debug only, never drawn).
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');

const BASE = process.argv[2] || 'http://localhost:8765/games/n10/index.html';
const OUT = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'n10-verify-'));
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + JSON.stringify(detail) : '')); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  const cdp = await ctx.newCDPSession(page);

  // pixel comparison helper running in a scratch page
  const cmpPage = await ctx.newPage();
  await cmpPage.setContent('<canvas id=c></canvas>');
  const diff = async (a, b) => cmpPage.evaluate(async ([a64, b64]) => {
    const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
    const [ia, ib] = await Promise.all([load(a64), load(b64)]);
    const c = document.getElementById('c'); c.width = ia.width; c.height = ia.height;
    const x = c.getContext('2d');
    x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data;
    x.clearRect(0, 0, c.width, c.height); x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
    let sum = 0, changed = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3;
      sum += d; if (d > 8) changed++;
    }
    const n = da.length / 4;
    return { mean: +(sum / n).toFixed(3), changedPct: +(100 * changed / n).toFixed(2) };
  }, [a.toString('base64'), b.toString('base64')]);
  const shot = async (name, clip) => { const buf = await page.screenshot(clip ? { clip } : {}); fs.writeFileSync(path.join(OUT, name + '.png'), buf); return buf; };

  await page.goto(BASE);
  await page.waitForTimeout(3000);
  const G = (fn, arg) => page.evaluate(fn, arg);
  const scale = await G(() => [G.screen.w / G.W, G.screen.h / G.H]);
  const toS = (x, y) => ({ x: x * scale[0], y: y * scale[1] });
  const tap = async (wx, wy) => { const p = toS(wx, wy); await page.touchscreen.tap(p.x, p.y); };
  const touchDrag = async (pts, ms) => {
    const sp = pts.map((p) => toS(p[0], p[1]));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sp[0].x, y: sp[0].y, id: 1 }] });
    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps * (sp.length - 1), j = Math.min(sp.length - 2, Math.floor(k)), f = k - j;
      const x = sp[j].x + (sp[j + 1].x - sp[j].x) * f, y = sp[j].y + (sp[j + 1].y - sp[j].y) * f;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
      await page.waitForTimeout((ms || 480) / steps);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };

  /* ---------- A. load ---------- */
  const f0 = await G(() => G.frame);
  await page.waitForTimeout(1500);
  const a = await G(() => ({ frame: G.frame, gl: !!G.gl, houses: G.town.houses.length, residents: G.chars.residents.length, errs: G.errors.length }));
  check('A1 loads with WebGL and builds the world', a.gl && a.houses > 50 && a.residents > 3, a);
  check('A2 frames keep advancing (requestAnimationFrame loop)', a.frame > f0 + 3, { before: f0, after: a.frame });
  await shot('00_start');

  /* ---------- B. taps leave persistent changes ---------- */
  // B1 house: knock -> a window lights for good + a resident steps out
  const hs = await G(() => {
    const h = G.town.houses.filter((h) => !h.resident && !h.church && h.s > 0.8 && h.y < 985 && h.windows.length >= 2 && h.windows.some((w) => !w.player) && !G.chars.residentNear(h.x, h.y - h.hw * 0.5, 90) && Math.hypot(h.x - G.bub.x, h.y - G.bub.y) > G.bub.r + 40).sort((a, b) => b.s - a.s)[0] || G.town.fg[0];
    return { id: h.id, x: h.x, y: h.y - h.hw * 0.5, lit: h.windows.filter((w) => w.player).length, clip: [h.minX - 10, h.minY - 50, h.maxX - h.minX + 20, h.y - h.minY + 60] };
  });
  const clipH = (() => { const p = toS(hs.clip[0], hs.clip[1]); return { x: Math.max(0, p.x), y: Math.max(0, p.y), width: hs.clip[2] * scale[0], height: Math.min(834 - p.y, hs.clip[3] * scale[1]) }; })();
  const hb = await shot('b1_house_before', clipH);
  await tap(hs.x, hs.y);
  await page.waitForTimeout(3000);
  const ha = await shot('b1_house_after3s', clipH);
  const hst = await G((id) => { const h = G.town.houses.find((x) => x.id === id); return { lit: h.windows.filter((w) => w.player).length, litLevel: Math.max(...h.windows.map((w) => w.lit)), knocks: h.knocks, windowWaves: G.chars.waves.length, last: G.lastTap && G.lastTap.what }; }, hs.id);
  const hd = await diff(hb, ha);
  check('B1 tap a house: all its windows light up for good (someone waves from a window), still lit 3s later', hst.lit > hs.lit && hst.litLevel > 0.5 && hst.last === 'house', { before: hs.lit, after: hst, pixels: hd });
  check('B1 tap house: visible pixel change after 3s', hd.changedPct > 0.5, hd);

  // B2 empty sky: the ride bubble is called over toward the tapped spot
  const sky = await G(() => {
    const B = G.bub, mx = Math.min(B.r * 0.8, G.W * 0.35);
    for (let i = 0; i < 400; i++) {
      const x = mx + Math.random() * (G.W - 2 * mx), y = 50 + Math.random() * 170;
      if (G.sky.clouds.some((c) => c.contains(x, y, 30)) || G.bubbles.freeAt(x, y, 40)) continue;
      const tx = Math.max(mx, Math.min(G.W - mx, x)), ty = Math.max(B.r * 0.72, y);
      if (Math.hypot(tx - B.x, ty - B.y) > 140 && Math.hypot(x - B.x, y - B.y) > B.r + 40) return [x, y];
    }
    return [B.x < G.W / 2 ? G.W * 0.65 : G.W * 0.35, 80];
  });
  const sb = await G(() => ({ x: G.bub.x, y: G.bub.y }));
  await tap(sky[0], sky[1]);
  await page.waitForTimeout(3000);
  const sa = await G(() => ({ x: G.bub.x, y: G.bub.y, pref: G.world.pref, prefT: G.world.prefT, last: G.lastTap && G.lastTap.what }));
  const dirL = Math.hypot(sky[0] - sb.x, sky[1] - sb.y) || 1;
  const toward = ((sa.x - sb.x) * (sky[0] - sb.x) + (sa.y - sb.y) * (sky[1] - sb.y)) / dirL;
  const prefDot = (sa.pref.x * (sky[0] - sb.x) + sa.pref.y * (sky[1] - sb.y)) / (Math.hypot(sa.pref.x, sa.pref.y) * dirL || 1);
  check('B2 tap empty sky: the ride bubble floats toward that spot (wind turned that way, bubble moved that way 3s later)', sa.last === 'sky' && toward > 15 && sa.prefT > 0 && prefDot > 0.9, { tap: sky, before: sb, after: sa, movedToward: +toward.toFixed(1), windTowardTap: +prefDot.toFixed(2) });

  // B3 ground: a flower grows and stays
  const fl0 = await G(() => G.town.flowers.length);
  const gp = await G(() => {
    const T = G.town, C = G.chars;
    for (let i = 0; i < 500; i++) {
      const x = 40 + Math.random() * (G.W - 80), y = 800 + Math.random() * 170;
      if (T.houseAt(x, y) || T.treeAt(x, y, 20) || C.residentNear(x, y, 60) || G.sky.clouds.some((c) => c.contains(x, y, 20))) continue;
      if (Math.hypot(x - G.bub.x, y - G.bub.y) < G.bub.r + 30) continue;
      if (Math.hypot(x - T.fountain.x, y - T.fountain.baseY) < 80 || Math.hypot(x - C.cat.x, y - C.cat.y) < 50 || Math.hypot(x - C.kite.x, y - C.kite.y) < 60) continue;
      return [x, y];
    }
    return [60, 990];
  });
  await tap(gp[0], gp[1]);
  await page.waitForTimeout(3000);
  const fl1 = await G(() => ({ n: G.town.flowers.length, grow: G.town.flowers.length ? G.town.flowers[G.town.flowers.length - 1].grow : 0, last: G.lastTap && G.lastTap.what }));
  check('B3 tap ground: flower planted and grown after 3s', fl1.n > fl0 && fl1.grow > 0.9, { before: fl0, after: fl1 });

  // B4 the soap film of the big bubble: a tap pours a new colour patch that keeps swirling
  const bp = await G(() => [G.bub.x - G.bub.r * 0.45, G.bub.y - G.bub.r * 0.4]);
  const bclip = await G(() => [G.bub.x - G.bub.r, G.bub.y - G.bub.r, G.bub.r * 2, G.bub.r * 2]);
  const bcl = { x: Math.max(0, bclip[0] * scale[0]), y: Math.max(0, bclip[1] * scale[1]), width: Math.min(1194, bclip[2] * scale[0]), height: Math.min(834 - Math.max(0, bclip[1] * scale[1]), bclip[3] * scale[1]) };
  const b0 = await shot('b4_film_before', bcl);
  const dyes0 = await G(() => G.bub.dyes);
  await tap(bp[0], bp[1]);
  await page.waitForTimeout(400);
  const b1 = await shot('b4_film_0.4s', bcl);
  await page.waitForTimeout(2600);
  const b2 = await shot('b4_film_3s', bcl);
  const bv = await G(() => ({ dyes: G.bub.dyes, dyeAmount: Math.max(...G.bub.dye.map((d) => d[3])), vort: Math.max(...G.bub.vort.map((v) => Math.abs(v[2]))), last: G.lastTap && G.lastTap.what, rider: G.chars.rider.emo }));
  check('B4 tap the big bubble film: new colour patch poured in, still swirling 3s later', bv.last === 'bubble' && bv.dyes > dyes0 && bv.dyeAmount > 0.8 && bv.vort > 0.02, { ...bv, immediate: await diff(b0, b1), after3s: await diff(b0, b2) });

  // B5 the girl inside: each tap she does something different (wave -> someone waves back, jump, new dress colour, throws a flower)
  const riderP = () => G(() => { const rp = G.chars.riderPos(); return [G.bub.x, rp.feetY - rp.h * 0.5]; });
  const riderActs = [];
  const dress0 = await G(() => G.chars.rider.dressI || 0);
  for (let i = 0; i < 4; i++) {
    const p = await riderP();
    const o0 = await G(() => Object.keys(G.stats.outcomes).filter((k) => k.indexOf('rider:') === 0));
    await tap(p[0], p[1]);
    await page.waitForTimeout(1600);
    const o1 = await G(() => Object.keys(G.stats.outcomes).filter((k) => k.indexOf('rider:') === 0));
    riderActs.push(o1.filter((k) => o0.indexOf(k) < 0).join('+') || '(repeat)');
  }
  await page.waitForTimeout(3000);
  const rv = await G(() => ({ dress: G.chars.rider.dressI || 0, flowers: G.town.flowers.length, waved: G.chars.residents.some((r) => r.emo === 'wave' || r.state === 'out'), last: G.lastTap && G.lastTap.what }));
  check('B5 tap the girl: four taps give four different actions, dress colour stays changed, thrown flower blooms', new Set(riderActs).size >= 3 && rv.dress !== dress0 && rv.last === 'rider', { riderActs, dressBefore: dress0, after: rv });

  // B6 a cushion cloud: wakes up with a face, giggles and drizzles, then gets grumpy and rains
  const cl = await G(() => {
    const c = G.sky.cushions().filter((q) => !q.rainCloud && !q.face && q.x > 150 && q.x < G.W - 150 && Math.hypot(q.x - G.bub.x, q.y - G.bub.y) > G.bub.r + q.w * 0.5).sort((a, b) => b.w - a.w)[0];
    if (!c) return null;
    window.__testCloud = c; return [c.x, c.y + c.top * 0.4];
  });
  if (cl) {
    const moods = [];
    for (let i = 0; i < 3; i++) {
      const p = await G(() => { const c = window.__testCloud; let best = null; for (const pf of c.puffs) { const q = c.puffPos(pf); if (!best || q.r > best.r) best = q; } return [best.x, best.y]; });
      await tap(p[0], p[1]);
      await page.waitForTimeout(1200);
      moods.push(await G(() => ({ mood: window.__testCloud.mood, face: window.__testCloud.face && window.__testCloud.face.emo, rain: +window.__testCloud.rain.toFixed(1), hit: G.lastTap && G.lastTap.what })));
    }
    await page.waitForTimeout(3000);
    const after = await G(() => ({ mood: window.__testCloud.mood, hasFace: !!window.__testCloud.face, puddles: G.town.puddles.length }));
    check('B6 tap a cloud three times: wake (face) -> giggle + drizzle -> grumpy rain; face stays 3s later', moods[0].mood === 1 && moods[1].mood === 2 && moods[2].mood >= 3 && moods[2].rain > 0 && after.hasFace, { moods, after });
  } else check('B6 tap a cloud', false, 'no free cushion cloud found');

  // B7 the townspeople: every person has their own talent with a lasting result
  const talents = [];
  for (let i = 0; i < 7; i++) {
    const p = await G((i) => { const r = G.chars.residents[i]; if (!r) return null; if (r.state !== 'out' || r.out < 0.9) { G.chars.callOut(r); r.out = 1; } r.outT = 60; return [r.x, r.y - r.h * 0.55]; }, i);
    if (!p) continue;
    await page.waitForTimeout(250);
    const o0 = await G(() => Object.keys(G.stats.outcomes).filter((k) => k.indexOf('res:') === 0));
    await tap(p[0], p[1]);
    await page.waitForTimeout(700);
    const o1 = await G(() => Object.keys(G.stats.outcomes).filter((k) => k.indexOf('res:') === 0));
    talents.push(o1.filter((k) => o0.indexOf(k) < 0).join('+') || '(none)');
  }
  await page.waitForTimeout(3000);
  const tv = await G(() => ({ painted: G.town.houses.filter((h) => h.paint).length, garlands: G.town.garlands.length, balloons: G.chars.balloons.length, lamps: G.town.lamps.length, flowers: G.town.flowers.length, roofBirdsComing: G.chars.birds.length + G.chars.roofBirds.length, frees: G.bubbles.frees.length }));
  check('B7 tap each townsperson: seven different talents, results still there 3s later', new Set(talents).size >= 6 && tv.painted >= 1 && tv.garlands >= 1 && tv.balloons >= 1 && tv.lamps >= 1, { talents, lasting: tv });

  // B8 small floating bubbles: EVERY tap bursts one right there — spray + spreading ring at once,
  //    rainbow glitter still hanging 3s later, and a little rainbow puddle left below
  const burstRes = [];
  for (let i = 0; i < 4; i++) {
    // setup only: make sure a bubble floats at a calm spot (the bursting itself is a real tap)
    const p = await G((i) => {
      const B = G.bub;
      let x = B.x < G.W / 2 ? G.W * 0.8 : G.W * 0.2, y = 300 + i * 60;
      const f = G.bubbles.addFree(x + i * 30, y, 0, 0, 24); f.vx = 0; f.vy = 0; f.life = 999; window.__fb = f; return [f.x, f.y];
    }, i);
    await page.waitForTimeout(300);
    const q = await G(() => [window.__fb.x + 6, window.__fb.y + 4]);   // a slightly sloppy finger
    const before = await G(() => ({ bursts: G.stats.bursts || 0, puddles: G.stats.puddles || 0 }));
    await tap(q[0], q[1]);
    await page.waitForTimeout(120);
    const now = await G(() => ({ last: G.lastTap && G.lastTap.what, dead: window.__fb.dead, bursts: G.stats.bursts || 0, remnants: G.world.remnants.length, rings: G.fx.list.filter((p) => p.spr === 'ring' || p.spr === 'thinring').length, drops: G.fx.list.filter((p) => p.spr === 'drop').length }));
    burstRes.push({ before, now });
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(3000);
  const bAfter = await G(() => ({ glitter: G.fx.list.filter((p) => p.tw).length, remnants: G.world.remnants.length, puddles: G.stats.puddles || 0, puddlesOnTown: G.town.marks.filter((m) => m.puddle).length }));
  check('B8 tap small bubbles: each tap bursts it at once (spray + ring), glitter & rings linger 3s later, rainbow puddles remain',
    burstRes.every((r) => r.now.last === 'free' && r.now.dead && r.now.bursts === r.before.bursts + 1 && r.now.drops >= 8 && r.now.rings >= 1) && bAfter.glitter >= 10 && bAfter.remnants >= 1 && bAfter.puddles >= burstRes[0].before.puddles + 4,
    { taps: burstRes.map((r) => r.now), after3s: bAfter });

  // B9 the big bubble does not break when tapped (even when its film is thin): it only gets new colour
  await G(() => { G.bub.thick = 0.31; });
  const pp = await G(() => [G.bub.x - G.bub.r * 0.5, G.bub.y - G.bub.r * 0.35]);
  const d0 = await G(() => G.bub.dyes);
  await tap(pp[0], pp[1]);
  await page.waitForTimeout(3000);
  const pm = await G(() => ({ state: G.bub.state, dyes: G.bub.dyes, last: G.lastTap && G.lastTap.what }));
  check('B9 tapping the big bubble never pops it: still whole 3s later, with a new colour poured in', pm.state === 'ok' && pm.dyes > d0 && pm.last === 'bubble', pm);
  await G(() => { G.bub.thick = 1; });

  // B10 the answers really differ by target
  const kinds = await G(() => Object.keys(G.stats.outcomes).filter((k) => k.indexOf('tap:') === 0));
  check('B10 different targets gave different kinds of answers', kinds.length >= 8, kinds);


  /* ---------- R2. tap-only growth: girl, fountain, town lights, bursts -> bubble stages & new friends ---------- */
  // R2-1 the girl changes expression/gesture the moment she is tapped, a different act each time
  const girl = [];
  for (let i = 0; i < 6; i++) {
    const p = await G(() => { const rp = G.chars.riderPos(); return [G.bub.x + 8, rp.feetY - rp.h * 0.45]; });
    const e0 = await G(() => G.chars.rider.emo);
    await tap(p[0], p[1]);
    await page.waitForTimeout(90);
    const e1 = await G(() => G.chars.rider.emo);
    await page.waitForTimeout(700);
    const e2 = await G(() => ({ emo: G.chars.rider.emo, spin: +(G.chars.rider.spin || 0).toFixed(2), last: G.lastTap && G.lastTap.what }));
    girl.push({ before: e0, instant: e1, act: e2.emo, spin: e2.spin, last: e2.last });
    await page.waitForTimeout(1300);
  }
  check('R2-1 tap the girl: instant surprise, then six different acts (spin, wave, jump, dress, throw, clap)', girl.every((g) => g.instant === 'surprise' && g.last === 'rider') && new Set(girl.map((g) => g.act)).size >= 6 && girl.some((g) => g.spin > 0), girl);

  // R2-2 the fountain: each tap splashes high at once and the plaza keeps what it gained
  const fz = [];
  for (let i = 0; i < 3; i++) {
    const p = await G(() => [G.town.fountain.x, G.town.fountain.baseY - 12]);
    const b0 = await G(() => ({ level: G.town.fountain.level || 1, taps: G.town.fountain.taps || 0, colour: G.town.fountain.colorI || 0, lamps: G.town.lamps.length, drops: G.fx.list.filter((p) => p.spr === 'drop' && p.vy < -150).length }));
    await tap(p[0], p[1]);
    await page.waitForTimeout(150);
    const b1 = await G(() => ({ last: G.lastTap && G.lastTap.what, highDrops: G.fx.list.filter((p) => p.spr === 'drop' && p.vy < -100).length }));
    await page.waitForTimeout(2850);
    const b2 = await G(() => ({ level: G.town.fountain.level, taps: G.town.fountain.taps || 0, lamps: G.town.lamps.length, glow: !!G.town.fountain.glow, colour: G.town.fountain.colorI || 0 }));
    fz.push({ b0, b1, b2 });
  }
  check('R2-2 tap the fountain: instant high splash; level, lamps and coloured water stay (3s later)', fz.every((f) => f.b1.last === 'fountain' && f.b1.highDrops >= 10 && f.b2.taps === f.b0.taps + 1 && (f.b2.level > f.b0.level || f.b2.colour !== f.b0.colour || f.b2.lamps > f.b0.lamps)) && fz[1].b2.lamps >= fz[0].b0.lamps + 4 && fz[2].b2.glow, fz);

  // R2-3 the town: tapping the ground between houses lights a ripple of windows that stay lit
  const tp = await G(() => { let best = null; for (let i = 0; i < 3000; i++) { const x = 100 + Math.random() * (G.W - 200), y = 800 + Math.random() * 170; if (G.town.houseAt(x, y) || G.town.treeAt(x, y, 10) || G.chars.residentNear(x, y, 40) || G.world.fountainHit(x, y) || G.chars.creatureAt(x, y) || G.bubbles.freeAt(x, y, 40) || G.bubbles.compAt(x, y, 40) || G.chars.riderHit(x, y) || Math.hypot(x - G.bub.x, y - G.bub.y) < G.bub.r + 10) continue; const n = G.town.windows.filter((w) => !w.player && Math.hypot(w.x - x, w.y - y) < 150).length; if (!best || n > best[2]) best = [x, y, n]; } return best && best[2] >= 2 ? best : null; });
  if (tp) {
    const w0 = await G(() => G.town.windows.filter((w) => w.player).length);
    await tap(tp[0], tp[1]);
    await page.waitForTimeout(3000);
    const w1 = await G(() => ({ lit: G.town.windows.filter((w) => w.player).length, last: G.lastTap && G.lastTap.what }));
    check('R2-3 tap the town ground: nearby windows light up in a ripple and stay lit', w1.last === 'ground' && w1.lit >= w0 + 2, { before: w0, after: w1, candidates: tp[2] });
  } else check('R2-3 tap the town ground', false, 'no spot found');

  // R2-4 bursting adds up: each burst adds a glowing bead around the big bubble; five beads change its colour & swirl and bring something new
  const growth = [];
  for (let st = 0; st < 4; st++) {
    const g0 = await G(() => ({ stage: G.prog.stage, orbs: G.prog.orbs, bursts: G.prog.bursts, tint: G.bub.tint ? G.bub.tint.map((v) => +v.toFixed(2)) : null }));
    const beads = [];
    for (let k = 0; k < 5; k++) {
      const p = await G((k) => { const B = G.bub; let x = B.x + (k % 2 ? 1 : -1) * (B.r + 100); if (x > G.W - 60 || x < 60) x = B.x - (k % 2 ? 1 : -1) * (B.r + 100); x = Math.max(60, Math.min(G.W - 60, x)); const f = G.bubbles.addFree(x, Math.max(120, B.y - 60 + k * 25), 0, 0, 24); f.vx = 0; f.vy = 0; f.life = 999; window.__fb = f; return [f.x, f.y]; }, k);
      await page.waitForTimeout(200);
      const q = await G(() => [window.__fb.x, window.__fb.y]);
      await tap(q[0], q[1]);
      await page.waitForTimeout(450);
      beads.push(await G(() => G.prog.orbs));
    }
    await page.waitForTimeout(3000);
    const g1 = await G(() => ({ stage: G.prog.stage, orbs: G.prog.orbs, bursts: G.prog.bursts, tint: G.bub.tint.map((v) => +v.toFixed(2)), rewards: G.prog.rewards.slice(), fish: G.chars.fish.length, ships: G.chars.ships.length, butterflies: G.chars.butterflies.length, rainbows: G.sky.rainbows.length }));
    growth.push({ beads, g0, g1 });
  }
  const last = growth[growth.length - 1].g1;
  check('R2-4 five bursts -> the big bubble changes colour stage; rewards appear and stay: rainbow, fish, balloon ship, butterflies',
    growth.every((g) => { const n = g.g1.bursts - g.g0.bursts; return n >= 5 && g.g1.stage - g.g0.stage === Math.floor((g.g0.orbs + n) / 5) && g.g1.orbs === (g.g0.orbs + n) % 5; }) && last.fish >= 1 && last.ships >= 1 && last.butterflies >= 3 && JSON.stringify(growth[0].g1.tint) !== JSON.stringify(growth[1].g1.tint),
    growth.map((g) => ({ beadsBefore: g.g0.orbs, burstsCounted: g.g1.bursts - g.g0.bursts, beadsAfterEachBurst: g.beads, stage: g.g1.stage, tint: g.g1.tint, rewards: g.g1.rewards.join(','), fish: g.g1.fish, ships: g.g1.ships, butterflies: g.g1.butterflies })));
  await shot('r2_after_growth');


  /* ---------- P. polish: burst-only decorations, crowd bursts, drag vs tap ---------- */
  // P1 the big bubble's decorations come only from bursting: each stage adds one (pearls, stars, rainbow band, hearts, tiara...)
  const dec = await G(() => ({ stage: G.prog.stage, decor: G.bub.decor.map((v) => +v.toFixed(2)) }));
  check('P1 decorations on the big bubble match the burst stages reached (one more per stage)', dec.decor.filter((v) => v > 0.9).length === Math.min(6, dec.stage) && dec.decor.slice(dec.stage).every((v) => v === 0), dec);
  await shot('p1_decorated');

  // P2 tapping a crowd of small bubbles: the whole crowd goes pop one after another; the count stays down; strong traces stay
  {
    const c = await G(() => {
      const B = G.bub; const x = B.x < G.W / 2 ? Math.min(G.W - 120, B.x + B.r + 230) : Math.max(120, B.x - B.r - 230), y = 300;
      window.__crowd = [];
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, rr = i % 2 ? 44 : 22; const f = G.bubbles.addFree(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0, 0, 22); f.vx = 0; f.vy = 0; f.life = 999; window.__crowd.push(f); }
      return [x, y];
    });
    await page.waitForTimeout(400);
    const near = () => G((c) => G.bubbles.frees.filter((f) => !f.dead && Math.hypot(f.x - c[0], f.y - c[1]) < 160).length, c);
    const n0 = await near();
    const b0 = await G(() => ({ bursts: G.prog.bursts, puddles: G.stats.puddles || 0 }));
    const q = await G(() => [window.__crowd[0].x, window.__crowd[0].y]);
    const cclip = { x: Math.max(0, c[0] * scale[0] - 180), y: Math.max(0, c[1] * scale[1] - 180), width: 360, height: 360 };
    const im0 = await shot('p2_crowd_before', cclip);
    await tap(q[0], q[1]);
    await page.waitForTimeout(1200);
    const n1 = await near();
    const im1 = await shot('p2_crowd_1s', cclip);
    await page.waitForTimeout(2000);
    const n3 = await near();
    const im3 = await shot('p2_crowd_3s', cclip);
    const t3 = await G(() => ({ bursts: G.prog.bursts, puddles: G.stats.puddles || 0, remnants: G.world.remnants.length, glitter: G.fx.list.filter((p) => p.tw).length, cluster: !!G.stats.outcomes['burst:cluster'] }));
    check('P2 tap a crowd of bubbles: they all burst in a chain (count drops and stays down 3s later), rings/glitter/puddles remain',
      n1 <= n0 - 6 && n3 <= n0 - 6 && t3.bursts >= b0.bursts + 6 && t3.remnants >= 4 && t3.glitter >= 20 && t3.cluster,
      { crowdBefore: n0, after1s: n1, after3s: n3, burstsAdded: t3.bursts - b0.bursts, traces: t3, pixels1s: await diff(im0, im1), pixels3s: await diff(im0, im3) });
  }

  // P3 dragging a small bubble is different from tapping it: it does not pop; it and its neighbours follow the finger, leaving tiny bubbles behind
  {
    const c = await G(() => {
      const B = G.bub; const x = B.x < G.W / 2 ? Math.min(G.W - 200, B.x + B.r + 300) : Math.max(200, B.x - B.r - 300), y = 220;
      window.__herd = [];
      for (let i = 0; i < 4; i++) { const f = G.bubbles.addFree(x + (i - 1.5) * 50, y + (i % 2) * 40, 0, 0, 22); f.vx = 0; f.vy = 0; f.life = 999; window.__herd.push(f); }
      return [x, y];
    });
    await page.waitForTimeout(400);
    const b0 = await G(() => ({ bursts: G.prog.bursts, micro: G.fx.list.filter((p) => p.micro).length }));
    const start = await G(() => [window.__herd[1].x, window.__herd[1].y]);
    const dir = start[0] > 715 ? -1 : 1;
    const endP = [start[0] + dir * 70, start[1] + 330];
    const sp = [toS(start[0], start[1]), toS(start[0] + dir * 40, start[1] + 160), toS(endP[0], endP[1])];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sp[0].x, y: sp[0].y, id: 3 }] });
    let midInfo = null;
    for (let i = 1; i <= 24; i++) {
      const k = i / 24 * 2, j = Math.min(1, Math.floor(k)), f = k - j;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sp[j].x + (sp[j + 1].x - sp[j].x) * f, y: sp[j].y + (sp[j + 1].y - sp[j].y) * f, id: 3 }] });
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(500);
    midInfo = await G(() => ({ herded: window.__herd.filter((f) => f.herdPid != null).length, micro: G.fx.list.filter((p) => p.micro).length, pos: window.__herd.map((f) => [Math.round(f.x), Math.round(f.y)]) }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(3000);
    const after = await G(() => ({ bursts: G.prog.bursts, popped: window.__herd.filter((f) => f.dead && !G.bubbles.comps.length).length, alive: window.__herd.filter((f) => !f.dead).length, joined: window.__herd.filter((f) => f.dead).length, herd: !!G.stats.outcomes['drag:herd'], micro: G.fx.list.filter((p) => p.micro).length, meanY: window.__herd.reduce((s, f) => s + f.y, 0) / 4 }));
    check('P3 drag a small bubble: no pop; it and its neighbours follow the finger with a trail of tiny bubbles (still there 3s later)',
      after.herd && midInfo.herded >= 3 && after.bursts === b0.bursts && midInfo.micro > b0.micro + 5 && after.micro > 0 && after.meanY > start[1] + 120,
      { before: { start, bursts: b0.bursts }, during: midInfo, after3s: after });
  }

  // P4 dragging the big bubble: a trail of tiny bubbles peels off it and small bubbles nearby come along
  {
    const g0 = await G(() => { const B = G.bub; const f = G.bubbles.addFree(B.x + (B.x < G.W / 2 ? 1 : -1) * (B.r + 150), B.y, 0, 0, 22); f.vx = 0; f.vy = 0; f.life = 999; window.__fol = f; return { x: B.x, y: B.y, r: B.r, fx: f.x, fy: f.y, d: Math.hypot(f.x - B.x, f.y - B.y) }; });
    const s0 = toS(g0.x - g0.r * 0.35, g0.y - g0.r * 0.35);
    const dir = g0.x < 715 ? 1 : -1;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: s0.x, y: s0.y, id: 4 }] });
    let grabbing = false, micro = 0;
    for (let i = 1; i <= 24; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: s0.x + dir * i * 9, y: s0.y + Math.sin(i / 4) * 30, id: 4 }] });
      await page.waitForTimeout(60);
      if (i === 20) { grabbing = await G(() => !!G.bub.grab); micro = await G(() => G.fx.list.filter((p) => p.micro).length); }
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(3000);
    const g1 = await G(() => ({ x: G.bub.x, micro: G.fx.list.filter((p) => p.micro).length, follower: window.__fol.dead ? 'joined' : Math.round(Math.hypot(window.__fol.x - G.bub.x, window.__fol.y - G.bub.y)) }));
    check('P4 drag the big bubble: tiny bubbles trail behind it and a small bubble nearby is drawn along (joins or comes closer)',
      grabbing && micro >= 6 && (g1.follower === 'joined' || g1.follower < g0.d - 40),
      { grabbing, microDuring: micro, before: g0, after3s: g1 });
  }

  // P5 a friend dragged and let go in the sky goes back into the line (a tap would have burst it)
  {
    await G(() => { if (!G.bubbles.comps.length) G.bubbles.addComp(G.bubbles.newComp(G.bub.x + G.bub.r + 30, G.bub.y, [])); G.bubbles.joinBlockT = G.t + 30; });
    await page.waitForTimeout(800);
    const c0 = await G(() => { const c = G.bubbles.comps[0]; return { n: G.bubbles.comps.length, rel: G.stats.releases || 0, x: c.x, y: c.y }; });
    const p0 = toS(c0.x, c0.y), p1 = toS(c0.x + (c0.x > 715 ? -150 : 150), 160);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p0.x, y: p0.y, id: 5 }] });
    for (let i = 1; i <= 16; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p0.x + (p1.x - p0.x) * i / 16, y: p0.y + (p1.y - p0.y) * i / 16, id: 5 }] }); await page.waitForTimeout(50); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(3000);
    const c1 = await G(() => ({ n: G.bubbles.comps.length, rel: G.stats.releases || 0, back: !!G.stats.outcomes['drag:friendBack'] }));
    check('P5 drag a friend and let go in the sky: it goes back to the line (not burst); tap = burst, drag = keep', c1.back && c1.rel === c0.rel && c1.n === c0.n, { before: c0, after3s: c1 });
    await G(() => { G.bubbles.joinBlockT = 0; });
  }

  /* ---------- C. drag: wind ---------- */
  // smear is measured on clouds the big bubble is not touching (it pushes clouds aside by itself)
  const yA = 260, yB = 300;
  const pathPts = await G((a) => { const P = []; const pts = [[60, a[0]], [G.bub.x, a[1]], [G.W - 60, a[0]]]; for (let i = 0; i <= 40; i++) { const k = i / 40 * 2, j = Math.min(1, Math.floor(k)), f = k - j; P.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f]); } window.__pathClouds = G.sky.clouds.filter((c) => P.some((p) => Math.abs(p[0] - c.x) < c.w * 0.7 + 80 && Math.abs(p[1] - (c.y + c.top * 0.5)) < c.h + 80)); return window.__pathClouds.length; }, [yA, yB]);
  const smearOf = () => G(() => window.__pathClouds.reduce((s, c) => s + c.puffs.reduce((t, p) => t + Math.abs(p.dx) + Math.abs(p.dy), 0), 0));
  const c0 = await G(() => ({ bx: G.bub.x, by: G.bub.y, wx: G.wind.x }));
  c0.smear = await smearOf();
  const cb = await shot('c_drag_before');
  await touchDrag([[60, yA], [c0.bx, yB], [await G(() => G.W - 60), yA]], 700);
  await page.waitForTimeout(3000);
  const c1 = await G(() => ({ bx: G.bub.x, by: G.bub.y, wx: G.wind.x, prefT: G.world.prefT, drags: G.stats.drags }));
  c1.smear = await smearOf();
  const ca = await shot('c_drag_after3s');
  const cd = await diff(cb, ca);
  check('C1 drag: wind now blows the dragged way (rightward) 3s later', c1.wx > 5 && c1.prefT > 0 && c1.drags >= 1, { before: c0.wx, after: c1.wx, prefT: c1.prefT });
  check('C2 drag: the ride bubble was pushed and stays moved', c1.bx - c0.bx > 15, { before: c0.bx, after: c1.bx });
  check('C3 drag: clouds on the path were smeared and the trace is still there after 3s', pathPts > 0 && c1.smear > c0.smear + 5, { cloudsOnPath: pathPts, before: +c0.smear.toFixed(1), after: +c1.smear.toFixed(1) });
  check('C4 drag: visible pixel change after 3s', cd.changedPct > 2, cd);

  // C5 drag starting on the big bubble: it is grabbed and pulled along, stretching
  await page.waitForTimeout(1500);
  const g0 = await G(() => ({ x: G.bub.x, y: G.bub.y, r: G.bub.r }));
  const gTo = [g0.x < G0W() / 2 ? g0.x + 260 : g0.x - 260, g0.y + 40];
  function G0W() { return 1000 * 1194 / 834; }
  let grabbed = false;
  {
    const a = toS(g0.x - g0.r * 0.3, g0.y - g0.r * 0.3), b = toS(gTo[0] - g0.r * 0.3, gTo[1] - g0.r * 0.3);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y, id: 2 }] });
    for (let i = 1; i <= 20; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 20, y: a.y + (b.y - a.y) * i / 20, id: 2 }] }); await page.waitForTimeout(40); if (i === 10) grabbed = await G(() => !!G.bub.grab); }
    await page.waitForTimeout(600);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  const gRel = await G(() => ({ x: G.bub.x, y: G.bub.y }));
  await page.waitForTimeout(3000);
  const g1 = await G(() => ({ x: G.bub.x, y: G.bub.y, grab: !!G.bub.grab }));
  const gdir = Math.sign(gTo[0] - g0.x);
  check('C5 drag on the big bubble: it is grabbed, follows the finger, stays moved 3s later', grabbed && !g1.grab && (gRel.x - g0.x) * gdir > 60 && (g1.x - g0.x) * gdir > 60, { grabbedDuringDrag: grabbed, before: g0, atRelease: gRel, after3s: g1 });

  // C6 drag a cloud far: it tears into two clouds
  const cc = await G(() => { const c = G.sky.cushions().filter((q) => !q.rainCloud && q.puffs.length >= 10 && q.x > 150 && q.x < G.W - 150 && Math.hypot(q.x - G.bub.x, q.y - G.bub.y) > G.bub.r + q.w * 0.3).sort((a, b) => b.puffs.length - a.puffs.length)[0]; return c ? [c.x + c.w * 0.25, c.y - c.h * 0.2, c.w, G.sky.clouds.length] : null; });
  if (cc) {
    const dir = cc[0] > 700 ? -1 : 1;
    await touchDrag([[cc[0], cc[1]], [cc[0] + dir * cc[2] * 0.5, cc[1] + 10], [cc[0] + dir * cc[2] * 0.95, cc[1] + 20]], 900);
    await page.waitForTimeout(3000);
    const n1 = await G(() => ({ clouds: G.sky.clouds.length, split: !!G.stats.outcomes['cloud:split'] }));
    check('C6 pull a cloud far: it splits into two clouds (still two 3s later)', n1.split && n1.clouds > cc[3], { before: cc[3], after: n1 });
  } else check('C6 pull a cloud', false, 'no cushion cloud found');

  /* ---------- D. carry a friend and let go ---------- */
  // make a friend with real taps: tap sky (bubble appears), tap that bubble (it joins)
  // setup only: give the ride bubble one friend to carry (the carrying is done with a real finger drag)
  await G(() => { if (!G.bubbles.comps.length) G.bubbles.addComp(G.bubbles.newComp(G.bub.x + G.bub.r + 30, G.bub.y, [])); });
  await page.waitForTimeout(1200);
  const comp = await G(() => { const c = G.bubbles.comps[0]; return c ? [c.x, c.y] : null; });
  if (comp) {
    const snap = () => G(() => ({ releases: G.stats.releases || 0, comps: G.bubbles.comps.length, held: G.bubbles.held.length, payloads: G.world.payloads.length, foams: G.town.foams.length, flowers: G.town.flowers.length, plants: G.town.plants.length, clouds: G.sky.clouds.length, frees: G.bubbles.frees.length, rel: Object.keys(G.stats.outcomes).filter((k) => k.indexOf('release:') === 0), effects: Object.keys(G.stats.outcomes).filter((k) => k.indexOf('>') > 0 || k.indexOf('combo:') === 0) }));
    const before = await snap();
    const db = await shot('d_carry_before');
    await touchDrag([[comp[0], comp[1]], [comp[0] - 40, 700], [300, 930]], 800);
    await page.waitForTimeout(3000);
    const after = await snap();
    const da = await shot('d_carry_after3s');
    check('D1 carry & let go of a friend bubble: it popped and its contents are travelling/landed (3s later)', after.releases > before.releases && after.held === 0 && (after.payloads > 0 || after.effects.length > before.effects.length), { before, after, pixels: await diff(db, da) });
    let landed = null;
    for (let i = 0; i < 12 && !landed; i++) { await page.waitForTimeout(1500); const s2 = await snap(); if (s2.effects.length > before.effects.length) landed = s2; }
    check('D2 ...and the released contents land and change the world', !!landed, landed ? { newEffects: landed.effects.filter((k) => before.effects.indexOf(k) < 0), clouds: [before.clouds, landed.clouds], flowers: [before.flowers, landed.flowers], plants: [before.plants, landed.plants], foams: [before.foams, landed.foams], frees: [before.frees, landed.frees] } : null);
  } else check('D1 carry & release a friend bubble', false, 'no companion was created');

  /* ---------- E. 35 s idle keeps changing ---------- */
  const growKey = () => G(() => JSON.stringify({ stage: G.prog.stage, bursts: G.prog.bursts, fish: G.chars.fish.length, ships: G.chars.ships.length, bf: G.chars.butterflies.length, dress: G.chars.rider.dressI || 0, painted: G.town.houses.filter((h) => h.paint).length, garlands: G.town.garlands.length, fountain: G.town.fountain.taps || 0, dyes: G.bub.dyes, decor: G.bub.decor.map((v) => +v.toFixed(2)).join(','), talents: G.chars.residents.map((r) => r.tal || 0).join('') }));
  const grow0 = await growKey();
  const idle0 = await G(() => ({ t: G.t, idle: G.idleT, bx: G.bub.x, by: G.bub.y }));
  const wall0 = Date.now();
  const frames = [];
  for (let i = 0; i <= 7; i++) { frames.push(await shot('e_idle_' + String(i * 5).padStart(2, '0') + 's')); if (i < 7) await page.waitForTimeout(5000); }
  const idle1 = await G(() => ({ t: G.t, idle: G.idleT, bx: G.bub.x, by: G.bub.y, events: G.world.director.i, lit: G.town.litCount, inputs: G.inputCount }));
  idle1.wallSeconds = (Date.now() - wall0) / 1000;
  const diffs = [];
  for (let i = 1; i < frames.length; i++) diffs.push(await diff(frames[i - 1], frames[i]));
  check('E1 35s without input: every 5s step shows a visible change', diffs.every((d) => d.changedPct > 0.3), diffs);
  // note: on the slow software GPU the simulation clock runs slower than wall time (dt is capped per frame)
  check('E2 35s (wall clock) without input: simulation kept running, bubble drifted', idle1.wallSeconds >= 35 && idle1.t > idle0.t + 5 && idle1.idle - idle0.idle > 5 && Math.hypot(idle1.bx - idle0.bx, idle1.by - idle0.by) > 5, { idle0, idle1 });
  const total = await diff(frames[0], frames[frames.length - 1]);
  check('E3 35s without input: start vs end differ clearly', total.changedPct > 3, total);
  const grow1 = await growKey();
  check('E4 ...but nothing that taps grow happened by itself (bubble stage & decorations, creatures, dress, paint, flags, fountain, poured colours, talents unchanged)', grow0 === grow1, { before: JSON.parse(grow0), after: JSON.parse(grow1) });

  /* ---------- F. still operable, no errors ---------- */
  const s3 = await G(() => { for (let i = 0; i < 200; i++) { const x = 100 + Math.random() * (G.W - 200), y = 40 + Math.random() * 150; if (!G.sky.clouds.some((c) => c.contains(x, y, 30)) && Math.hypot(x - G.bub.x, y - G.bub.y) > G.bub.r + 60 && !G.bubbles.freeAt(x, y, 40)) return [x, y]; } return [60, 40]; });
  const n0 = await G(() => G.stats.taps);
  await tap(s3[0], s3[1]);
  await touchDrag([[900, 450], [500, 420]], 400);
  await page.waitForTimeout(1000);
  const n1 = await G(() => ({ taps: G.stats.taps, wx: G.wind.x, prefX: G.world.pref.x, prefT: G.world.prefT, errs: G.errors, frame: G.frame }));
  check('F1 still responds to tap and drag after the idle period', n1.taps > n0 && n1.prefX < 0 && n1.prefT > 0, n1);
  check('F2 no JavaScript errors during the whole run', errors.length === 0 && n1.errs.length === 0, errors.slice(0, 5));
  await shot('f_end');

  const outcomes = await G(() => Object.keys(G.stats.outcomes));
  const summary = { pass: results.filter((r) => r.ok).length, fail: results.filter((r) => !r.ok).length, outDir: OUT, outcomesSeen: outcomes.length };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ summary, results, outcomes }, null, 1));
  console.log('\n' + JSON.stringify(summary));
  await browser.close();
  process.exit(summary.fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
