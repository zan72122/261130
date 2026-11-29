/*
 * Self-verification for games/n08 (run: node games/n08/tests/verify.js [outDir])
 * Requires the `playwright` package and a Chromium build. Starts its own static server.
 * Checks:
 *   1. loads without errors, WebGL scene renders (non-flat image)
 *   2. taps change world state and the change is still there 3 s later
 *   3. drags change world state and the change is still there 3 s later
 *   4. with no input for 35 s the picture keeps changing
 *   5. still responsive afterwards (no stuck pointers, loop running, no errors)
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(require('os').tmpdir(), 'n08-verify'));
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
const results = []; let failed = 0;
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail }); if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); }

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port + '/index.html';
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ipad = devices['iPad Pro 11 landscape'];
  const ctx = await browser.newContext({ ...ipad, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(base);
  await page.waitForFunction(() => window.N8 && (N8.ready || (N8.errors && N8.errors.length)), null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const view = await page.evaluate(() => N8.view);
  const S = (x, y) => [x * view.cssScale + view.cssOx, y * view.cssScale + view.cssOy];
  const shot = async (name, clip) => page.screenshot({ path: path.join(OUT, name + '.png'), clip });
  const pixels = async (clip) => { const b = await page.screenshot({ clip }); return b; };
  async function imgDiff(a, b) { // mean abs difference of decoded screenshots, via the page
    return page.evaluate(async ([a, b]) => {
      const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height; const x = c.getContext('2d');
      x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data; x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
      let s = 0; for (let i = 0; i < da.length; i += 4) s += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      return s / (da.length / 4) / 3;
    }, [a.toString('base64'), b.toString('base64')]);
  }
  async function imgStd(buf) {
    return page.evaluate(async (s) => {
      const i = await new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/png;base64,' + s; });
      const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data; let m = 0, n = d.length / 4; for (let k = 0; k < d.length; k += 4) m += d[k]; m /= n; let v = 0; for (let k = 0; k < d.length; k += 4) v += (d[k] - m) ** 2; return Math.sqrt(v / n);
    }, buf.toString('base64'));
  }

  // ---------- 1. load ----------
  const st0 = await page.evaluate(() => ({ ready: N8.ready, gl: !!N8.renderer, errs: N8.errors || [], puddles: N8.DEPTH.puddles.length, paintMs: Math.round(N8.paintMs) }));
  const full0 = await page.screenshot({ path: path.join(OUT, '01_loaded.png') });
  const std0 = await imgStd(full0);
  check('loads: ready + WebGL renderer + no errors', st0.ready && st0.gl && st0.errs.length === 0 && errors.length === 0, { ...st0, pageErrors: errors.slice(0, 3) });
  check('scene is rendered (image not flat)', std0 > 20, { stddev: +std0.toFixed(1) });

  // ---------- 2. taps ----------
  const pud = await page.evaluate(() => N8.debug.puddleScreen());
  const P = pud[0];
  const umbClip = (() => { const a = S(205, 250), b = S(600, 545); return { x: a[0], y: a[1], width: b[0] - a[0], height: b[1] - a[1] }; })();
  const before = await page.evaluate(([x, y]) => ({ fill: N8.umb.fill.reduce((s, v) => s + v, 0), paint: N8.paintAt(x, y), melody: N8.melody.length, notes: N8.stats.notes, disc: N8.discoveries.size, flowers: N8.flowers.length }), [P.x, P.y]);
  const umbBefore = await pixels(umbClip);
  const tapPts = await page.evaluate(([cx, cy]) => { const out = []; for (let k = 0; k < 400 && out.length < 4; k++) { const x = cx + (Math.random() - 0.5) * 240, y = cy + (Math.random() - 0.5) * 70; if (N8.debug.modeAt(x, y) === 'water') out.push([x, y]); } return out; }, [P.x, P.y]);
  for (const tp of tapPts) { const [sx, sy] = S(tp[0], tp[1]); await page.touchscreen.tap(sx, sy); await page.waitForTimeout(250); }
  const rippleNow = await page.evaluate(([x, y]) => N8.waveEnergy(x, y, 80), [P.x, P.y]);
  check('tap on puddle: ripple appears immediately', rippleNow > 0.002, { waveEnergy: +rippleNow.toFixed(4) });
  await page.waitForTimeout(3000);
  const after = await page.evaluate(([x, y]) => ({ fill: N8.umb.fill.reduce((s, v) => s + v, 0), paint: N8.paintAt(x, y), melody: N8.melody.length, notes: N8.stats.notes, disc: N8.discoveries.size, flowers: N8.flowers.length }), [P.x, P.y]);
  const umbAfter = await pixels(umbClip);
  const umbDiff = await imgDiff(umbBefore, umbAfter);
  await shot('02_after_taps_3s');
  check('tap: every tap played a note and was remembered (3 s later)', after.melody >= before.melody + tapPts.length && tapPts.length === 4, { taps: tapPts.length, melodyBefore: before.melody, melodyAfter: after.melody });
  check('tap: umbrella panels soaked with colour, persists 3 s later', after.fill > before.fill + 0.3 && umbDiff > 1.0, { fillBefore: +before.fill.toFixed(2), fillAfter: +after.fill.toFixed(2), umbrellaPixelDiff: +umbDiff.toFixed(2) });
  check('tap: pigment spread at the tapped puddle, persists 3 s later', after.paint > before.paint + 0.05, { before: +before.paint.toFixed(3), after: +after.paint.toFixed(3) });

  // tap a frog
  const grounded = () => page.waitForFunction(() => N8.actors.some((a) => a.type === 'frog' && a.state !== 'air' && a.state !== 'held'), null, { timeout: 30000, polling: 100 });
  await grounded();
  const fr0 = await page.evaluate(() => { const f = N8.actors.find((a) => a.type === 'frog' && a.state !== 'air'); if (f.state === 'swim' || f.state === 'sleep') { f.state = 'sit'; } return { x: f.x, y: f.y, hy: f.y - f.z - 30 * f.s, id: f.id, state: f.state }; });
  { const [sx, sy] = S(fr0.x, fr0.hy); await page.touchscreen.tap(sx, sy); }
  await page.waitForTimeout(3000);
  const fr1 = await page.evaluate((id) => { const f = N8.actors.find((a) => a.id === id); return { x: f.x, y: f.y, state: f.state, emo: f.emo }; }, fr0.id);
  check('tap on frog: it reacts (leaps) and its new place/state persists 3 s later', Math.hypot(fr1.x - fr0.x, fr1.y - fr0.y) > 15 || fr1.state !== fr0.state, { before: fr0, after: fr1 });

  // ---------- 3. drags ----------
  const drag = async (pts) => { let [x, y] = S(pts[0][0], pts[0][1]); await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i < pts.length; i++) { [x, y] = S(pts[i][0], pts[i][1]); await page.mouse.move(x, y, { steps: 12 }); } await page.mouse.up(); };
  // 3a drag a frog to a different puddle
  await grounded();
  const fd = await page.evaluate(() => { const f = N8.actors.find((a) => a.type === 'frog' && a.state !== 'air' && a.state !== 'held'); f.state = 'sit'; f.z = 0; f.taps = []; f.actT = 99; f.reactT = 99; f.idleT = 0; const ps = N8.debug.puddleScreen(); const tgt = ps.find((p) => Math.hypot(p.x - f.x, p.y - f.y) > 250) || ps[1]; return { id: f.id, x: f.x, y: f.y - 30 * f.s, tx: tgt.x, ty: tgt.y }; });
  await drag([[fd.x, fd.y], [(fd.x + fd.tx) / 2, (fd.y + fd.ty) / 2 - 60], [fd.tx, fd.ty - 40]]);
  await page.waitForTimeout(3000);
  const fd2 = await page.evaluate((id) => { const f = N8.actors.find((a) => a.id === id); return { x: f.x, y: f.y, state: f.state }; }, fd.id);
  check('drag frog to another puddle: it stays there 3 s later', Math.hypot(fd2.x - fd.tx, fd2.y - fd.ty) < 160 && Math.hypot(fd2.x - fd.x, fd2.y - fd.y) > 120, { from: [Math.round(fd.x), Math.round(fd.y)], to: [Math.round(fd.tx), Math.round(fd.ty)], now: fd2 });
  // 3b drag on dry ground -> wet footprints
  const dry = await page.evaluate(() => { const clear = (x, y) => N8.debug.modeAt(x, y) === 'ground' && N8.GEO.isRoad(x, y); for (let y = 990; y > 600; y -= 7) for (let x = 300; x < 1200; x += 11) if (clear(x, y) && clear(x + 80, y - 4) && clear(x + 160, y) && clear(x + 40, y) && clear(x + 120, y)) return [x, y]; return [600, 1000]; });
  const fp0 = await page.evaluate(() => N8.decals.filter((d) => d.k === 'foot').length);
  await drag([[dry[0], dry[1]], [dry[0] + 80, dry[1] - 4], [dry[0] + 160, dry[1]]]);
  await page.waitForTimeout(3000);
  const fp1 = await page.evaluate(() => N8.decals.filter((d) => d.k === 'foot').length);
  check('drag on dry road: footprints remain 3 s later', fp1 >= fp0 + 3, { before: fp0, after: fp1 });
  // 3c drag water out of a puddle onto dry road -> carried water / wet trail persists
  const ch = await page.evaluate(() => {
    for (const p of N8.debug.puddleScreen()) for (let k = 0; k < 60; k++) {
      const x0 = p.x + (Math.random() - 0.5) * 200, y0 = p.y + (Math.random() - 0.5) * 60;
      if (N8.debug.modeAt(x0, y0) !== 'water') continue;
      let y = y0; for (let i = 0; i < 400 && N8.isWater(x0, y); i++) y += 2; y += 30;
      const k = N8.cellOf(x0, y);
      if (y < 1030 && N8.GEO.isRoad(x0, y) && !N8.isWater(x0, y) && k >= 0 && N8.DEPTH.wet[k] < 0.6) return { x0, y0, x1: x0, y1: y };
    }
    return null; });
  if (!ch) check('drag water onto dry road: wet channel persists 3 s later', false, 'no clear start point found');
  else {
  const wet0 = await page.evaluate(([x, y]) => { const k = N8.cellOf(x, y); return k < 0 ? 0 : N8.DEPTH.wet[k] + N8.DEPTH.w[k] * 40; }, [ch.x1, ch.y1]);
    await drag([[ch.x0, ch.y0], [ch.x1, ch.y1 - 20], [ch.x1, ch.y1]]);
    await page.waitForTimeout(3000);
    const wet1 = await page.evaluate(([x, y]) => { const k = N8.cellOf(x, y); return k < 0 ? 0 : N8.DEPTH.wet[k] + N8.DEPTH.w[k] * 40; }, [ch.x1, ch.y1]);
    check('drag water onto dry road: wet channel persists 3 s later', wet1 > wet0 + 0.2, { before: +wet0.toFixed(3), after: +wet1.toFixed(3) });
  }
  // 3d drag the umbrella -> it turns and stays turned
  const sp0 = await page.evaluate(() => N8.umb.spin);
  await drag([[300, 360], [400, 300], [520, 380]]);
  await page.waitForTimeout(3000);
  const sp1 = await page.evaluate(() => N8.umb.spin);
  check('drag umbrella: it turns and keeps its new angle 3 s later', Math.abs(sp1 - sp0) > 0.3, { before: +sp0.toFixed(2), after: +sp1.toFixed(2) });
  // 3e drag a leaf onto a frog -> leaf hat
  await grounded();
  const lf = await page.evaluate(() => { const l = N8.floaters.find((a) => a.type === 'leaf' && a.state !== 'fall' && a.alive); const f = N8.actors.find((a) => a.type === 'frog' && a.state !== 'air' && a.state !== 'held'); f.state = 'sit'; f.z = 0; f.hat = 0; f.actT = 99; f.reactT = 99; f.idleT = 0; return l ? { lx: l.x, ly: l.y, fx: f.x, fy: f.y - 50 * f.s, id: f.id } : null; });
  if (lf) {
    await drag([[lf.lx, lf.ly], [lf.fx, lf.fy]]);
    await page.waitForTimeout(3000);
    const hat = await page.evaluate((id) => N8.actors.find((a) => a.id === id).hat, lf.id);
    check('drag leaf onto a frog: frog keeps wearing it 3 s later', hat > 0, { hat });
  }
  await shot('03_after_drags_3s');

  // ---------- 4. idle 35 s ----------
  const idleShots = []; const t0 = await page.evaluate(() => N8.time); const ev0 = await page.evaluate(() => N8.stats.events.length);
  for (let i = 0; i <= 7; i++) { idleShots.push(await page.screenshot({ path: path.join(OUT, '04_idle_' + (i * 5) + 's.png') })); if (i < 7) await page.waitForTimeout(5000); }
  const t1 = await page.evaluate(() => N8.time); const ev1 = await page.evaluate((ev0) => N8.stats.events.slice(ev0), ev0);
  const diffs = []; for (let i = 1; i < idleShots.length; i++) diffs.push(+(await imgDiff(idleShots[i - 1], idleShots[i])).toFixed(2));
  check('35 s without input: every 5 s window shows visible change', diffs.every((d) => d > 0.3), { meanAbsDiffPer5s: diffs, simSeconds: +(t1 - t0).toFixed(1), worldEvents: ev1.map((e) => e[1]) });
  // accelerated idle (simulates a long unattended period on a slow machine)
  const page2 = await ctx.newPage();
  await page2.goto(base + '?speed=4');
  await page2.waitForFunction(() => window.N8 && N8.ready, null, { timeout: 90000 });
  const a0 = await page2.screenshot(); await page2.waitForFunction(() => N8.time > 36, null, { timeout: 240000, polling: 250 });
  const a1 = await page2.screenshot({ path: path.join(OUT, '05_idle_36s_simulated.png') });
  const accInfo = await page2.evaluate(() => ({ t: +N8.time.toFixed(1), events: N8.stats.events.map((e) => e[1]), frogs: N8.actors.filter((a) => a.type === 'frog').length }));
  const aDiff = await (async () => { const d = await page.evaluate(async ([a, b]) => { const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; }); const [ia, ib] = await Promise.all([load(a), load(b)]); const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height; const x = c.getContext('2d'); x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data; x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < da.length; i += 4) s += Math.abs(da[i] - db[i]); return s / (da.length / 4); }, [a0.toString('base64'), a1.toString('base64')]); return d; })();
  check('36 s of simulated idle time: world changed and events happened', aDiff > 1 && accInfo.events.length >= 2, { meanAbsDiff: +aDiff.toFixed(2), ...accInfo });
  await page2.close();

  // ---------- 5. still responsive ----------
  const r0 = await page.evaluate(() => ({ taps: N8.stats.taps, t: N8.time, ptr: N8.debug.pointers() }));
  { const [sx, sy] = S(700, 960); await page.touchscreen.tap(sx, sy); }
  await page.mouse.move(10, 10); await page.mouse.down(); await page.mouse.move(60, 60, { steps: 4 }); await page.mouse.up();
  await page.waitForTimeout(800);
  const r1 = await page.evaluate(() => ({ taps: N8.stats.taps, t: N8.time, ptr: N8.debug.pointers(), errs: N8.errors || [], disc: N8.discoveries.size }));
  check('still responsive: taps register, loop running, no stuck pointers, no errors', r1.taps > r0.taps && r1.t > r0.t && r1.ptr === 0 && r1.errs.length === 0 && errors.length === 0, { r0, r1: { taps: r1.taps, t: +r1.t.toFixed(1), ptr: r1.ptr }, errors: errors.concat(r1.errs).slice(0, 5) });

  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  console.log('\n' + (failed ? failed + ' check(s) FAILED' : 'ALL ' + results.length + ' CHECKS PASSED') + '  (screenshots in ' + OUT + ')');
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); server.close(); process.exit(2); });
