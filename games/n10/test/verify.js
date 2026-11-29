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
    const h = G.town.fg.find((h) => h.windows.some((w) => !w.player)) || G.town.fg[0];
    return { id: h.id, x: h.x, y: h.y - h.hw * 0.45, lit: h.windows.filter((w) => w.player).length, clip: [h.minX - 10, h.minY - 50, h.maxX - h.minX + 20, h.y - h.minY + 60] };
  });
  const clipH = (() => { const p = toS(hs.clip[0], hs.clip[1]); return { x: Math.max(0, p.x), y: Math.max(0, p.y), width: hs.clip[2] * scale[0], height: Math.min(834 - p.y, hs.clip[3] * scale[1]) }; })();
  const hb = await shot('b1_house_before', clipH);
  await tap(hs.x, hs.y);
  await page.waitForTimeout(3000);
  const ha = await shot('b1_house_after3s', clipH);
  const hst = await G((id) => { const h = G.town.houses.find((x) => x.id === id); return { lit: h.windows.filter((w) => w.player).length, litLevel: Math.max(...h.windows.map((w) => w.lit)), resident: h.resident ? h.resident.state : null, last: G.lastTap && G.lastTap.what }; }, hs.id);
  const hd = await diff(hb, ha);
  check('B1 tap house: window lit permanently + resident out, still true after 3s', hst.lit > hs.lit && hst.litLevel > 0.5 && hst.last === 'house', { before: hs.lit, after: hst, pixels: hd });
  check('B1 tap house: visible pixel change after 3s', hd.changedPct > 0.5, hd);

  // B2 empty sky: a new floating bubble appears and stays
  const sky = await G(() => {
    for (let i = 0; i < 200; i++) {
      const x = 120 + Math.random() * (G.W - 240), y = 40 + Math.random() * 120;
      if (!G.sky.clouds.some((c) => c.contains(x, y, 30)) && Math.hypot(x - G.bub.x, y - G.bub.y) > G.bub.r + 60) return [x, y];
    }
    return [G.W * 0.5, 30];
  });
  const fb = await G(() => G.bubbles.frees.length + G.bubbles.comps.length);
  await tap(sky[0], sky[1]);
  await page.waitForTimeout(3000);
  const fa = await G(() => ({ frees: G.bubbles.frees.length, comps: G.bubbles.comps.length, last: G.lastTap && G.lastTap.what }));
  check('B2 tap sky: a new bubble exists 3s later', fa.frees + fa.comps > fb && fa.last === 'sky', { before: fb, after: fa });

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

  // B4 ride bubble: film swirl (vortex) persists, rider reacts
  const bp = await G(() => [G.bub.x, G.bub.y + G.bub.r * 0.2]);
  await tap(bp[0], bp[1]);
  await page.waitForTimeout(3000);
  const bv = await G(() => ({ vort: Math.max(...G.bub.vort.map((v) => Math.abs(v[2]))), last: G.lastTap && G.lastTap.what, rider: G.chars.rider.emo }));
  check('B4 tap bubble: swirl in the film persists after 3s', bv.vort > 0.02 && bv.last === 'bubble', bv);

  /* ---------- C. drag: wind ---------- */
  const c0 = await G(() => ({ bx: G.bub.x, by: G.bub.y, wx: G.wind.x, smear: G.sky.clouds.reduce((s, c) => s + c.puffs.reduce((t, p) => t + Math.abs(p.dx) + Math.abs(p.dy), 0), 0) }));
  const cb = await shot('c_drag_before');
  const yA = 260, yB = 300;
  await touchDrag([[60, yA], [c0.bx, yB], [await G(() => G.W - 60), yA]], 700);
  await page.waitForTimeout(3000);
  const c1 = await G(() => ({ bx: G.bub.x, by: G.bub.y, wx: G.wind.x, prefT: G.world.prefT, smear: G.sky.clouds.reduce((s, c) => s + c.puffs.reduce((t, p) => t + Math.abs(p.dx) + Math.abs(p.dy), 0), 0), drags: G.stats.drags }));
  const ca = await shot('c_drag_after3s');
  const cd = await diff(cb, ca);
  check('C1 drag: wind now blows the dragged way (rightward) 3s later', c1.wx > 5 && c1.prefT > 0 && c1.drags >= 1, { before: c0.wx, after: c1.wx, prefT: c1.prefT });
  check('C2 drag: the ride bubble was pushed and stays moved', c1.bx - c0.bx > 15, { before: c0.bx, after: c1.bx });
  check('C3 drag: clouds were smeared and the trace is still there after 3s', c1.smear > c0.smear + 5, { before: +c0.smear.toFixed(1), after: +c1.smear.toFixed(1) });
  check('C4 drag: visible pixel change after 3s', cd.changedPct > 2, cd);

  /* ---------- D. carry a friend and let go ---------- */
  // make a friend with real taps: tap sky (bubble appears), tap that bubble (it joins)
  const sk2 = await G(() => { const f = G.bubbles.frees[G.bubbles.frees.length - 1]; return f ? [f.x, f.y] : null; });
  if (sk2) await tap(sk2[0], sk2[1]);
  await page.waitForTimeout(1200);
  const comp = await G(() => { const c = G.bubbles.comps[0]; return c ? [c.x, c.y] : null; });
  if (comp) {
    const snap = () => G(() => ({ comps: G.bubbles.comps.length, held: G.bubbles.held.length, payloads: G.world.payloads.length, foams: G.town.foams.length, flowers: G.town.flowers.length, plants: G.town.plants.length, clouds: G.sky.clouds.length, frees: G.bubbles.frees.length, rel: Object.keys(G.stats.outcomes).filter((k) => k.indexOf('release:') === 0), effects: Object.keys(G.stats.outcomes).filter((k) => k.indexOf('>') > 0 || k.indexOf('combo:') === 0) }));
    const before = await snap();
    const db = await shot('d_carry_before');
    await touchDrag([[comp[0], comp[1]], [comp[0] - 40, 700], [300, 930]], 800);
    await page.waitForTimeout(3000);
    const after = await snap();
    const da = await shot('d_carry_after3s');
    check('D1 carry & let go of a friend bubble: it popped and its contents are travelling/landed (3s later)', after.rel.length > before.rel.length && after.comps + after.held < before.comps + before.held && (after.payloads > 0 || after.effects.length > before.effects.length), { before, after, pixels: await diff(db, da) });
    let landed = null;
    for (let i = 0; i < 12 && !landed; i++) { await page.waitForTimeout(1500); const s2 = await snap(); if (s2.effects.length > before.effects.length) landed = s2; }
    check('D2 ...and the released contents land and change the world', !!landed, landed ? { newEffects: landed.effects.filter((k) => before.effects.indexOf(k) < 0), clouds: [before.clouds, landed.clouds], flowers: [before.flowers, landed.flowers], plants: [before.plants, landed.plants], foams: [before.foams, landed.foams], frees: [before.frees, landed.frees] } : null);
  } else check('D1 carry & release a friend bubble', false, 'no companion was created');

  /* ---------- E. 35 s idle keeps changing ---------- */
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
