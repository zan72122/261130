// わたあめ工場 — automated self-verification (Playwright + real touch events via CDP)
// usage: serve the repo root (e.g. `python3 -m http.server 8765`) then `node games/n11/tests/verify.js [outdir]`
const { chromium } = require('playwright');
const URL = process.env.N11_URL || 'http://127.0.0.1:8765/games/n11/index.html';
const OUT = process.argv[2] || '.';

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  const results = [];
  const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  — ' + detail : '')); };

  await page.goto(URL);
  const cdp = await ctx.newCDPSession(page);
  const toClient = (x, y) => page.evaluate(([x, y]) => window.__n11.toClient(x, y), [x, y]);
  const S = () => page.evaluate(() => window.__n11.summary());
  const ev = (f, a) => page.evaluate(f, a);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  const tap = async (wx, wy) => { const p = await toClient(wx, wy); await touch('touchStart', [p]); await page.waitForTimeout(50); await touch('touchEnd', []); await page.waitForTimeout(60); };
  const drag = async (path, ms = 12) => {
    const pts = [];
    for (const [wx, wy] of path) pts.push(await toClient(wx, wy));
    await touch('touchStart', [pts[0]]);
    for (let i = 1; i < pts.length; i++) { await touch('touchMove', [pts[i]]); if (ms) await page.waitForTimeout(ms); }
    await touch('touchEnd', []);
  };
  const thumb = () => page.evaluate(() => {
    const src = document.getElementById('c');
    const c = document.createElement('canvas'); c.width = 120; c.height = 84;
    const g = c.getContext('2d'); g.drawImage(src, 0, 0, 120, 84);
    return Array.from(g.getImageData(0, 0, 120, 84).data);
  });
  const region = (wx, wy, r) => page.evaluate(([wx, wy, r]) => {
    const V = window.__n11.view();
    const src = document.getElementById('c');
    const x = (wx * V.scale + V.offX) * V.dpr, y = (wy * V.scale + V.offY) * V.dpr, R = r * V.scale * V.dpr;
    const c = document.createElement('canvas'); c.width = 40; c.height = 40;
    c.getContext('2d').drawImage(src, x - R, y - R, R * 2, R * 2, 0, 0, 40, 40);
    return Array.from(c.getContext('2d').getImageData(0, 0, 40, 40).data);
  }, [wx, wy, r]);
  const diff = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n += 3; } return s / n; };

  // ---------- 1. load ----------
  await page.waitForTimeout(2500);
  const f0 = await ev(() => window.__n11.frames);
  await page.waitForTimeout(1000);
  const f1 = await ev(() => window.__n11.frames);
  check('loads and the rAF loop runs', f1 > f0 + 5 && errors.length === 0, `frames +${f1 - f0} in 1s, errors=${errors.length}`);
  await page.screenshot({ path: OUT + '/v_00_start.png' });

  // ---------- 2. drag: spin the stick around the dome ----------
  const s0 = await S();
  const circle = []; for (let i = 0; i <= 150; i++) { const a = (i / 150) * Math.PI * 2 * 5; circle.push([715 + Math.cos(a) * 115, 480 + Math.sin(a) * 90]); }
  await drag(circle, 8);
  const s1 = await S();
  await page.waitForTimeout(3000);
  const s1b = await S();
  check('DRAG spin grows the cotton candy', s1.candy > s0.candy + 0.8, `amount ${s0.candy} → ${s1.candy}`);
  check('  …and the growth persists 3s later', s1b.candy > s0.candy + 0.8 && s1b.candy >= s1.candy * 0.9, `3s later ${s1b.candy}`);

  // ---------- 3. tap: sugar jar → melts into the machine, colours next layer ----------
  const j0 = await ev(() => ({ fill: window.__n11.G.jars[0].fill, film: window.__n11.G.syrup.filmA }));
  await tap(292, 712);
  const j1 = await ev(() => ({ fill: window.__n11.G.jars[0].fill, film: window.__n11.G.syrup.filmA }));
  await page.waitForTimeout(3000);
  const j2 = await ev(() => ({ fill: window.__n11.G.jars[0].fill, film: window.__n11.G.syrup.filmA, pink: window.__n11.G.syrup.charges[1] }));
  check('TAP jar scoops sugar', j1.fill < j0.fill - 0.1, `jar fill ${j0.fill.toFixed(2)} → ${j1.fill.toFixed(2)}`);
  check('  …syrup reached the machine and tube trace persists 3s later', j2.pink > 0.5 && j2.film > j0.film && j2.fill < j0.fill, `pink syrup=${j2.pink.toFixed(2)} tubeFilm ${j0.film.toFixed(3)}→${j2.film.toFixed(3)} jar=${j2.fill.toFixed(2)}`);
  // spin again: the new layer must be pink
  const lay0 = (await S()).layers;
  const circle2 = []; for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2 * 2; circle2.push([715 + Math.cos(a) * 115, 480 + Math.sin(a) * 90]); }
  await drag(circle2, 8);
  const pinkFrac = await ev(() => window.__n11.G.fracs(window.__n11.G.candy)[1]);
  check('  …spinning after the tap adds a coloured layer', pinkFrac > 0.05, `layers ${lay0}→${(await S()).layers}, pink fraction ${pinkFrac.toFixed(2)}`);

  // ---------- 4. tap ground → a flower grows and stays ----------
  const g0 = await S();
  const before = await region(700, 965, 40);
  await tap(700, 965);
  await page.waitForTimeout(3000);
  const g1 = await S();
  const after = await region(700, 965, 40);
  check('TAP ground plants a flower that persists 3s later', g1.flowers === g0.flowers + 1, `flowers ${g0.flowers}→${g1.flowers}, pixel change ${diff(before, after).toFixed(1)}`);

  // ---------- 5. drag the candy to a waiting customer ----------
  let custPos = null;
  for (let k = 0; k < 20 && !custPos; k++) {
    custPos = await ev(() => { const G = window.__n11.G; const w = G.custs.filter((c) => c.state === 'wait').sort((a, b) => a.waitT - b.waitT); return w.length ? G.custCenter(w[0]) : null; });
    if (!custPos) await page.waitForTimeout(500);
  }
  const d0 = await S();
  if (custPos) {
    const path = []; for (let i = 0; i <= 40; i++) { const t = i / 40; path.push([715 + (custPos[0] - 715) * t, 470 + (custPos[1] + 60 - 470) * t]); }
    await drag(path, 15);
    await page.waitForTimeout(800);
    const d1 = await S();
    await page.screenshot({ path: OUT + '/v_01_give.png' });
    await page.waitForTimeout(3000);
    const d2 = await S();
    check('DRAG candy to a customer serves it (reaction + display)', d1.served === d0.served + 1 && d1.rack >= Math.min(26, d0.rack + 1), `served ${d0.served}→${d1.served}, display ${d0.rack}→${d1.rack}`);
    check('  …the displayed candy is still there 3s later', d2.rack === d1.rack && d2.served === d1.served, `display ${d2.rack}`);
  } else check('DRAG candy to a customer', false, 'no waiting customer appeared');

  // ---------- 6. tap sky → a little cloud is born and stays ----------
  const c0 = await S();
  await tap(150, 420);
  await page.waitForTimeout(3000);
  const c1 = await S();
  check('TAP sky makes a cloud that persists 3s later', c1.cloudsMade >= c0.cloudsMade + 1, `cloudsMade ${c0.cloudsMade}→${c1.cloudsMade}`);

  // ---------- 7. idle 35 s: the world must keep changing ----------
  const idle = [];
  let prev = await thumb();
  const st0 = await S();
  let minDiff = 1e9;
  for (let k = 1; k <= 7; k++) {
    await page.waitForTimeout(5000);
    const cur = await thumb();
    const d = diff(prev, cur);
    minDiff = Math.min(minDiff, d);
    idle.push(d.toFixed(2));
    prev = cur;
    if (k === 4) await page.screenshot({ path: OUT + '/v_02_idle20.png' });
  }
  const st1 = await S();
  await page.screenshot({ path: OUT + '/v_03_idle35.png' });
  check('IDLE 35s: every 5s the screen differs', minDiff > 0.3, `mean |Δ| per 5s window: [${idle.join(', ')}]`);
  check('IDLE 35s: world state advanced on its own', st1.t > st0.t + 30 && (st1.events > st0.events || JSON.stringify(st1.custs) !== JSON.stringify(st0.custs)),
    `tod ${st0.tod}→${st1.tod}, events ${st0.events}→${st1.events}, customers ${JSON.stringify(st0.custs)}→${JSON.stringify(st1.custs)}, clouds ${st0.clouds}→${st1.clouds}, plume ${st0.plume}→${st1.plume}`);

  // ---------- 8. still operable after idling ----------
  const o0 = await S();
  await tap(560, 975);
  await drag(circle2, 8);
  const o1 = await S();
  check('still operable after idle (tap + drag respond)', o1.flowers === o0.flowers + 1 && (o1.candy || 0) > (o0.candy || 0), `flowers ${o0.flowers}→${o1.flowers}, candy ${o0.candy}→${o1.candy}`);

  check('no runtime errors during the whole run', errors.length === 0, errors.slice(0, 5).join(' | ') || 'none');
  const fails = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - fails}/${results.length} checks passed`);
  console.log('final state', JSON.stringify(await S()));
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
