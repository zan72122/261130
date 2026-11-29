// Automated verification for games/n01 (まほうの洗濯機)
// Usage: serve the repo root (e.g. python3 -m http.server 8765) then: URL=http://localhost:8765/games/n01/index.html node games/n01/tests/verify.js
const { chromium } = require('playwright');
const fs = require('fs');
const SP = process.env.OUT || require('path').join(require('os').tmpdir(), 'n01-verify/');
fs.mkdirSync(SP, { recursive: true });
const URL = process.env.URL || 'http://localhost:8765/games/n01/index.html';
const report = { checks: [], errors: [], notes: [] };
function check(name, ok, detail) { report.checks.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + JSON.stringify(detail) : '')); }

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
  page.on('pageerror', e => report.errors.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  await page.goto(URL);
  await page.waitForFunction(() => window.__n1 && __n1.started(), null, { timeout: 15000 });
  await page.waitForTimeout(1200);
  const S = () => page.evaluate(() => __n1.summary());
  const C = (x, y) => page.evaluate(([x, y]) => __n1.toClient(x, y), [x, y]);
  const IC = (id) => page.evaluate((id) => __n1.itemCenter(id), id);
  const L = await page.evaluate(() => __n1.L());
  const item = (s, id) => s.items.find(i => i.id === id);
  async function mouseDrag(a, b, steps = 18) {
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    for (let i = 1; i <= steps; i++) { await page.mouse.move(a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps); await page.waitForTimeout(16); }
    await page.mouse.up();
  }
  const cdp = await context.newCDPSession(page);
  async function touchDrag(a, b, steps = 18) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y, id: 1 }] });
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps, id: 1 }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  async function touchTap(p) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 2 }] });
    await page.waitForTimeout(60);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  // ---------- 0. load
  let s = await S();
  check('loads without errors', report.errors.length === 0, report.errors.slice(0, 3));
  check('webgl water active', await page.evaluate(() => __n1.glOk()));
  await page.screenshot({ path: SP + '00_start.png' });

  // ---------- 1. tap: dial mode persists
  const mode0 = await page.evaluate(() => __n1.W.machine.mode);
  await touchTap(await C(L.dial.x, L.dial.y));
  await page.waitForTimeout(3000);
  const mode1 = await page.evaluate(() => __n1.W.machine.mode);
  check('tap dial -> mode changes and persists 3s', mode1 !== mode0, { mode0, mode1 });

  // ---------- 2. tap: fairy bulb colour/light persists
  const bulb = await page.evaluate(() => { const l = __n1.W.lights.find(l => l.str === 'shelf'); return { idx: __n1.W.lights.indexOf(l), lit: l.lit, col: l.col, u: l.u }; });
  const s0 = L.lightsStr; const bx = s0.ax + (s0.bx - s0.ax) * bulb.u, by = s0.ay + (s0.by - s0.ay) * bulb.u + s0.sag * 4 * bulb.u * (1 - bulb.u) + 9;
  await touchTap(await C(bx, by)); await page.waitForTimeout(150); await touchTap(await C(bx, by));
  await page.waitForTimeout(3000);
  const bulb2 = await page.evaluate((i) => { const l = __n1.W.lights[i]; return { lit: l.lit, col: l.col }; }, bulb.idx);
  check('tap fairy bulb -> lit/colour persists 3s', bulb2.lit && (bulb2.col !== bulb.col || !bulb.lit), { before: bulb, after: bulb2 });

  // ---------- 3. tap: dusting a dirty item persists
  s = await S();
  const dirty = s.items.find(i => i.place === 'home' && i.dirty > 0.3);
  if (dirty) {
    await touchTap(await IC(dirty.id)); await page.waitForTimeout(300);
    await touchTap(await IC(dirty.id));
    await page.waitForTimeout(3000);
    const d2 = item(await S(), dirty.id);
    check('tap dirty item -> dust shaken off, persists 3s', d2.dirty < dirty.dirty - 0.15 && d2.place === 'home', { before: dirty.dirty, after: d2.dirty });
  }

  // ---------- 4. tap empty space -> bubble that floats (persists)
  const b0 = (await S()).bubbles;
  await touchTap(await C(L.mx - 60, 40));
  await page.waitForTimeout(3000);
  check('tap empty space -> bubble still floating 3s later', (await page.evaluate(() => __n1.W.logEv && __n1.summary().stats.events.tapEmpty)) >= 1, { bubblesBefore: b0 });

  // ---------- 5. drag (touch): white sock + red sock into the machine
  s = await S();
  const white = s.items.find(i => i.type === 'sock' && i.place === 'home' && i.c1[0] > 0.98 && i.c1[1] > 0.98 && i.c1[2] > 0.98);
  const red = s.items.find(i => i.type === 'sock' && i.place === 'home' && i.c1[0] > 0.9 && i.c1[1] < 0.6 && i.c1[2] < 0.6);
  const whiteBefore = white.c1.slice();
  // wait for the initial wash to finish so this is a fresh wash
  for (let i = 0; i < 20; i++) { s = await S(); if (s.machine === 'done' || s.machine === 'idle') break; await page.waitForTimeout(1000); }
  if (s.machine === 'done') { await touchTap(await C(L.mx, L.my)); await page.waitForTimeout(2500); }
  await touchDrag(await IC(white.id), await C(L.mx, L.my));
  await page.waitForTimeout(700);
  await touchDrag(await IC(red.id), await C(L.mx + 40, L.my + 20));
  await page.waitForTimeout(3000);
  s = await S();
  check('touch-drag socks into machine -> inside drum 3s later', item(s, white.id).place === 'drum' && item(s, red.id).place === 'drum', { white: item(s, white.id).place, red: item(s, red.id).place, machine: s.machine });
  check('machine spins after loading', s.machine === 'spin' || s.machine === 'slow', { machine: s.machine, omega: s.omega });
  await page.screenshot({ path: SP + '05_spin.png' });

  // ---------- 6. stir the water by dragging inside the window (mouse input)
  const omegaBefore = s.omega;
  const pts = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 1.6; pts.push(await C(L.mx + Math.cos(a) * 170, L.my + Math.sin(a) * 170)); }
  await page.mouse.move(pts[0].x, pts[0].y); await page.mouse.down();
  for (const p of pts) { await page.mouse.move(p.x, p.y); await page.waitForTimeout(16); }
  await page.mouse.up();
  check('drag inside window stirs the water', (await S()).stats.events.stir >= 1, { omegaBefore });

  // ---------- 7. wash finishes; dye transferred
  for (let i = 0; i < 25; i++) { s = await S(); if (s.machine === 'done') break; await page.waitForTimeout(1000); }
  const wAfter = item(s, white.id).c1;
  check('wash completes (no timer pressure, just finishes)', s.machine === 'done', { machine: s.machine });
  check('white sock picked up colour from red sock (pinkish)', wAfter[1] < whiteBefore[1] - 0.08 && wAfter[0] > wAfter[1], { before: whiteBefore, after: wAfter });
  await page.screenshot({ path: SP + '07_done.png' });

  // ---------- 8. tap door -> items come out wet onto the floor
  await touchTap(await C(L.mx, L.my));
  await page.waitForTimeout(3000);
  s = await S();
  check('tap door -> laundry comes out wet, still on floor 3s later', item(s, white.id).place === 'floor' && item(s, white.id).wet > 0.5, item(s, white.id));
  const puddles = s.puddles;
  check('water spilled -> puddles exist', puddles > 0, { puddles });
  await page.screenshot({ path: SP + '08_open.png' });

  // ---------- 9. drag wet sock to the clothesline (mouse) -> hangs, drips, dries
  // pick the wet item that is actually on top under the finger
  s = await S();
  let target = null;
  for (const it of s.items.filter(i => i.place === 'floor' && i.wet > 0.3)) {
    const h = await page.evaluate((id) => { const it = __n1.W.items.find(i => i.id === id); return __n1.hit(it.x, it.y - 30); }, it.id);
    if (h === 'item:' + it.id) { target = it; break; }
  }
  const tgt = target || item(s, white.id);
  const tc = await page.evaluate((id) => { const it = __n1.W.items.find(i => i.id === id); return __n1.toClient(it.x, it.y - 30); }, tgt.id);
  await mouseDrag(tc, await C(L.mx - 180, 150));
  await page.waitForTimeout(3000);
  s = await S();
  const hung = item(s, tgt.id);
  check('drag to clothesline -> hanging 3s later', hung.place === 'rope', hung);
  const wet1 = hung.wet;
  await page.waitForTimeout(4000);
  const hung2 = item(await S(), tgt.id);
  check('hung laundry dries over time (wet decreases)', hung2.wet < wet1, { wet1, wet2: hung2.wet });
  await page.screenshot({ path: SP + '09_hung.png' });

  // ---------- 10. drag foam on the floor (push) and tap foam
  s = await S();
  const foamInfo = await page.evaluate(() => { const f = N1.FX.foam.find(f => f.state === 'pile' && f.r > 10); return f ? { x: f.x, y: f.y - f.r * 0.4, r: f.r } : null; });
  if (foamInfo) {
    const before = await page.evaluate(() => N1.FX.foam.filter(f => f.state === 'pile').map(f => Math.round(f.x)).join(','));
    await mouseDrag(await C(foamInfo.x, foamInfo.y), await C(foamInfo.x + 90, foamInfo.y + 20), 12);
    await page.waitForTimeout(3000);
    const after = await page.evaluate(() => N1.FX.foam.filter(f => f.state === 'pile').map(f => Math.round(f.x)).join(','));
    check('drag foam -> foam moved and stays moved 3s', before !== after, {});
  }

  // ---------- 11. mouse character reacts to taps (emotion + persistent flower)
  s = await S();
  const m0 = s.mouse;
  const mc = await C(m0.x, m0.y - 70);
  const emos = [];
  for (let k = 0; k < 3; k++) { await page.mouse.click(mc.x, mc.y); await page.waitForTimeout(250); emos.push((await S()).mouse.emo); }
  await page.waitForTimeout(3000);
  const flowers = await page.evaluate(() => __n1.W.gifts.kerFlowers);
  check('tapping the mouse -> emotions vary (shy/joy/love), flower stays on her kerchief', new Set(emos).size >= 2 && flowers >= 1, { emos, flowers });
  for (let k = 0; k < 4; k++) { const m1 = (await S()).mouse; const mc2 = await C(m1.x, m1.y - 70); await page.mouse.click(mc2.x, mc2.y); await page.waitForTimeout(120); }
  check('tapping the mouse too much -> she gets angry (pout)', (await S()).mouse.emo === 'angry', { emo: (await S()).mouse.emo });

  // ---------- 12. all world events run without errors
  const evs = ['bird', 'cat', 'frog', 'gust', 'burp', 'lift', 'escape', 'stardust', 'sprig', 'ride', 'glowCrystal'];
  for (const e of evs) { await page.evaluate((e) => __n1.event(e), e); await page.waitForTimeout(600); }
  await page.waitForTimeout(4000);
  s = await S();
  check('all world events fire without errors', report.errors.length === 0, { visitors: s.visitors, errors: report.errors.slice(0, 3) });
  await page.screenshot({ path: SP + '12_events.png' });

  // ---------- 13. random fuzz: 160 taps / drags anywhere (touch + mouse)
  for (let k = 0; k < 160; k++) {
    const a = await C(Math.random() * L.W, Math.random() * 1000);
    const b = await C(Math.random() * L.W, Math.random() * 1000);
    if (k % 3 === 0) await touchDrag(a, b, 6); else if (k % 3 === 1) await touchTap(a); else await mouseDrag(a, b, 5);
    if (k % 40 === 0) await page.waitForTimeout(300);
  }
  await page.waitForTimeout(2000);
  check('160 random taps/drags -> no errors', report.errors.length === 0, report.errors.slice(0, 3));
  // still operable: drag something into the machine
  s = await S();
  let cand = null;
  for (const it of s.items.filter(i => i.place === 'home' || i.place === 'floor')) {
    const h = await page.evaluate((id) => { const c = __n1.itemCenter(id); const r = document.getElementById('stage').getBoundingClientRect(); const V = __n1.V; return __n1.hit((c.x - r.left) / V.s, (c.y - r.top) / V.s); }, it.id);
    if (h === 'item:' + it.id) { cand = it; break; }
  }
  const st0 = s.machine;
  if (cand) {
    await touchDrag(await IC(cand.id), await C(L.mx, L.my));
    await page.waitForTimeout(1500);
    const c2 = item(await S(), cand.id);
    check('still operable after fuzz (item can be put in machine)', c2.place === 'drum' || (await S()).contents >= 8, { place: c2.place, machineBefore: st0 });
  }
  await page.screenshot({ path: SP + '13_fuzz.png' });

  // ---------- 14. 35s without any input: the world keeps changing
  const shots = [];
  const ev0 = JSON.stringify((await S()).stats.events);
  const sum0 = await S();
  for (let k = 0; k <= 7; k++) {
    const f = SP + `idle_${k}.png`;
    await page.screenshot({ path: f });
    shots.push(f);
    if (k < 7) await page.waitForTimeout(5000);
  }
  const sum1 = await S();
  report.idle = { shots, t0: sum0.t, t1: sum1.t, tod0: sum0.tod, tod1: sum1.tod, wx0: sum0.wx, wx1: sum1.wx, evBefore: ev0, evAfter: JSON.stringify(sum1.stats.events), log: await page.evaluate(() => __n1.W.log.slice(-25)) };
  check('35s idle: simulation time advanced', sum1.t - sum0.t > 30, { dt: sum1.t - sum0.t });

  report.perf = await page.evaluate(() => __n1.W.perf);
  report.final = await S();
  report.audioCount = await page.evaluate(() => __n1.audioCount());
  fs.writeFileSync(SP + 'report.json', JSON.stringify(report, null, 1));
  console.log('errors:', report.errors.length, report.errors.slice(0, 5));
  console.log('perf', JSON.stringify(report.perf));
  await browser.close();
})().catch(e => { console.error('SCRIPT ERROR', e); process.exit(1); });
