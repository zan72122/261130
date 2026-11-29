// Automated self-check for games/n02 (run with Node + Playwright; needs a static server at the repo root).
//   python3 -m http.server 8765 &   then   node games/n02/tests/verify.js [outDir]
// Checks: (1) loads without errors and keeps animating, (2) every tap/drag changes the world and the change
// is still there 3 s later, (3) after 35 s with no input the screen keeps changing, (4) still responsive afterwards.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || 'verify-out';
const URL = process.env.URL || 'http://127.0.0.1:8765/games/n02/index.html';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const results = [];
  const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + '  ' + JSON.stringify(detail)); };
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
  const E = (f, a) => page.evaluate(f, a);
  const m = page.mouse;
  async function drag(pts, steps = 8, hold = 25) {
    await m.move(pts[0][0], pts[0][1]); await m.down();
    for (let i = 1; i < pts.length; i++) { await m.move(pts[i][0], pts[i][1], { steps }); await wait(hold); }
    await m.up();
  }

  await page.goto(URL);
  await wait(2500);
  const boot = await E(() => ({ frame: G.frame, gl: !!G.Gfx.gl, fail: getComputedStyle(document.getElementById('fail')).display }));
  await wait(1000);
  const boot2 = await E(() => G.frame);
  rec('loads with WebGL2 and animates', boot.gl && boot.fail === 'none' && boot2 > boot.frame, { frames: [boot.frame, boot2] });
  await shot('00_start');
  // freeze the random world flow during targeted checks so results are attributable to the action
  await E(() => { G.Tools.unlock('cherry'); G.Tools.unlock('cream'); G.Tools.unlock('pitcher'); });
  await wait(1500);

  // helper: caramel+dent mass in a uv window
  const fieldSum = (u0, v0, du, dv, field) => E(([u0, v0, du, dv, field]) => {
    const p = G.pud; let s = 0;
    const F = field === 'D' ? p.D : field === 'S' ? p.S : p.C;
    const GU = field === 'D' ? p.GU : p.LU, GV = field === 'D' ? p.GV : p.LV;
    for (let j = 0; j < GV; j++) {
      const v = field === 'D' ? j / (GV - 1) : (j + 0.5) / GV;
      if (v < v0 - dv || v > v0 + dv) continue;
      for (let i = 0; i < GU; i++) { const u = (i + 0.5) / GU; if (Math.abs(((u - u0 + 1.5) % 1) - 0.5) < du) s += Math.max(0, F[j * GU + i]); }
    }
    return s;
  }, [u0, v0, du, dv, field]);

  // ---- T1 tap the pudding: jiggle now, loosened caramel drips remain ----
  {
    const pt = [560, 330];
    const pk = await E(([x, y]) => G.pickPudding(x, y), pt);
    const d0 = await fieldSum(pk.u, pk.v, 0.04, 0.05, 'D');
    const st0 = await E(() => ({ agents: G.pud.agents.length, chunks: G.Items.chunks.length + G.FX.list.filter((p) => p.k === 'crumb').length }));
    for (let i = 0; i < 3; i++) { await m.click(pt[0], pt[1]); await wait(120); }
    const energy = await E(() => G.pud.energy);
    const agents1 = await E(() => G.pud.agents.length);
    await shot('01_tap_immediate');
    await wait(3000);
    const d1 = await fieldSum(pk.u, pk.v, 0.04, 0.05, 'D');
    const chunks1 = await E(() => G.Items.chunks.length);
    await shot('01_tap_after3s');
    rec('tap pudding -> jiggle now; dimple, fresh drips and fallen pieces remain 3s later', energy > 1 && agents1 > st0.agents && d1 > d0 + 0.01 && chunks1 > st0.chunks, { energy: +energy.toFixed(2), dripsStarted: agents1 - st0.agents, dimple: [+d0.toFixed(3), +d1.toFixed(3)], piecesOnPlate: [st0.chunks, chunks1] });
  }
  // ---- T2 stroke the surface: it sinks a little and a groove stays ----
  {
    const a = await E(() => G.surfScreen(0.0, 0.22, 0, [0, 0, 0, 0]));
    const pk = await E(([x, y]) => G.pickPudding(x, y), [a[0], a[1]]);
    const d0 = await fieldSum(pk.u, pk.v, 0.06, 0.06, 'D');
    await drag([[a[0] - 60, a[1]], [a[0] + 60, a[1]], [a[0] - 60, a[1] + 6], [a[0] + 60, a[1] + 6], [a[0] - 60, a[1]]], 10, 20);
    await wait(3000);
    const d1 = await fieldSum(pk.u, pk.v, 0.06, 0.06, 'D');
    await shot('02_stroke_after3s');
    rec('stroke pudding -> groove persists 3s', d1 > d0 + 0.01, { dent: [+d0.toFixed(3), +d1.toFixed(3)] });
  }
  // ---- T3 spoon: scoop a hollow, stick the spoon in the mountain ----
  {
    const P = await E(() => G.Tools.props.spoon);
    const r0 = await E(() => ({ removed: G.pud.removed, spoons: G.Items.spoons.length }));
    const s = await E(() => G.surfScreen(0.05, 0.45, 0, [0, 0, 0, 0]));
    const rel = await E(() => G.surfScreen(0.94, 0.5, 0, [0, 0, 0, 0]));
    const zig = [];
    for (let k = 0; k < 10; k++) zig.push([s[0] + (k % 2) * 30, s[1] + 26 + k * 2]);
    await drag([[P.x, P.y - 30]].concat(zig).concat([[rel[0], rel[1] + 26]]), 6, 25);
    await wait(3000);
    const r1 = await E(() => ({ removed: G.pud.removed, spoons: G.Items.spoons.length, maxD: Math.max(...G.pud.D) }));
    await shot('03_scoop_after3s');
    rec('spoon drag -> hollow scooped + spoon stuck, persists 3s', r1.removed > r0.removed + 0.3 && r1.maxD > 0.05 && r1.spoons === r0.spoons + 1, { removed: [+r0.removed.toFixed(2), +r1.removed.toFixed(2)], maxDent: +r1.maxD.toFixed(3), spoons: [r0.spoons, r1.spoons] });
  }
  // ---- T4 two scoops into the mould -> a small pudding appears at the edge ----
  {
    const P = await E(() => ({ s: G.Tools.props.spoon, m: G.Tools.props.mold }));
    const n0 = await E(() => G.Tools.small.length);
    for (let k = 0; k < 3; k++) {
      const s = await E((k) => G.surfScreen(0.95 - k * 0.04, 0.3 + k * 0.08, 0, [0, 0, 0, 0]), k);
      const zig = [];
      for (let q = 0; q < 12; q++) zig.push([s[0] + (q % 2) * 34, s[1] + 26 + q * 2]);
      await drag([[P.s.x, P.s.y - 30]].concat(zig).concat([[P.m.x, P.m.y - 10]]), 6, 25);
      await wait(300);
      if (await E(() => G.Tools.small.length) > n0 || await E(() => G.Tools.mold.setT > 0)) break;
    }
    // the mould sets for ~2 s of game time before it pops (headless rendering runs the clock slower)
    for (let i = 0; i < 20 && (await E(() => G.Tools.mold.setT > 0)); i++) await wait(250);
    await wait(3000);
    const r = await E(() => ({ n: G.Tools.small.length, sp: G.Tools.small[0] && { shape: G.Tools.small[0].shape, x: Math.round(G.Tools.small[0].x) } }));
    await shot('04_mold_after3s');
    rec('spoon -> mould -> small pudding lined up at the edge, persists', r.n === n0 + 1, { small: [n0, r.n], first: r.sp });
  }
  // ---- T5 cherry from the bowl onto the pudding ----
  {
    const P = await E(() => G.Tools.props.cherry);
    const c0 = await E(() => G.Items.cherries.filter((c) => c.mode === 'pud' || c.mode === 'cream').length);
    const t = await E(() => G.surfScreen(0.97, 0.55, 0, [0, 0, 0, 0]));
    await drag([[P.x, P.y - 30], [t[0], t[1]]], 12, 30);
    await wait(3000);
    const c1 = await E(() => G.Items.cherries.filter((c) => c.mode === 'pud' || c.mode === 'cream').length);
    rec('cherry dropped on pudding stays 3s', c1 >= c0 + 1, { cherriesOnPudding: [c0, c1] });
  }
  // ---- T6 piping cream ----
  {
    const P = await E(() => G.Tools.props.cream);
    const n0 = await E(() => G.Items.creams.length);
    const a = await E(() => G.surfScreen(0.93, 0.7, 0, [0, 0, 0, 0])), b = await E(() => G.surfScreen(0.07, 0.72, 0, [0, 0, 0, 0]));
    await drag([[P.x, P.y - 20], [a[0] + 10, a[1] + 30], [(a[0] + b[0]) / 2 + 10, a[1] + 26], [b[0] + 10, b[1] + 30]], 12, 40);
    await wait(3000);
    const n1 = await E(() => G.Items.creams.length);
    await shot('06_cream_after3s');
    rec('cream piped onto pudding stays 3s', n1 > n0, { creams: [n0, n1] });
  }
  // ---- T7 caramel jug: pour on a slope, it runs, pools and stains ----
  {
    const P = await E(() => G.Tools.props.pitcher);
    const pt = await E(() => G.surfScreen(0.9, 0.5, 0, [0, 0, 0, 0]));
    const pk = await E(([x, y]) => G.pickPudding(x, y - 6), [pt[0], pt[1]]);
    const c0 = await fieldSum(pk.u, pk.v - 0.2, 0.06, 0.25, 'C');
    const s0 = await fieldSum(pk.u, pk.v - 0.2, 0.06, 0.25, 'S');
    await m.move(P.x, P.y - 20); await m.down();
    await m.move(pt[0], pt[1], { steps: 8 });
    for (let i = 0; i < 14; i++) { await m.move(pt[0] + (i % 2) * 3, pt[1], { steps: 1 }); await wait(70); }
    await shot('07_pour');
    await m.up();
    await wait(3000);
    const c1 = await fieldSum(pk.u, pk.v - 0.2, 0.06, 0.25, 'C');
    const s1 = await fieldSum(pk.u, pk.v - 0.2, 0.06, 0.25, 'S');
    rec('caramel poured -> flows, stays and soaks in (3s later)', c1 > c0 * 1.05 && s1 > s0, { caramel: [+c0.toFixed(1), +c1.toFixed(1)], stain: [+s0.toFixed(2), +s1.toFixed(2)] });
  }
  // ---- T8 carry a resident somewhere else ----
  {
    const c = await E(() => { const c = G.Chars.list.find((c) => c.loc.m === 'plate' || c.loc.m === 'pud'); c.plan = []; c.act = null; return { id: c.id, x: c.sx, y: c.sy, m: c.loc.m }; });
    const dest = await E((x) => G.surfScreen(x > G.view.W / 2 ? 0.9 : 0.1, 0.55, 0, [0, 0, 0, 0]), c.x);
    await drag([[c.x, c.y - 22], [c.x + 30, c.y - 80], [dest[0], dest[1] - 30]], 10, 40);
    await wait(3000);
    const c2 = await E((id) => { const c = G.Chars.list.find((x) => x.id === id); return { x: c.sx, y: c.sy, m: c.loc.m, emo: c.emo }; }, c.id);
    await shot('08_carry_after3s');
    rec('resident carried to a new place, still there 3s later', Math.hypot(c2.x - c.x, c2.y - c.y) > 60, { from: [Math.round(c.x), Math.round(c.y), c.m], to: [Math.round(c2.x), Math.round(c2.y), c2.m] });
  }
  // ---- T9 poke a resident repeatedly: feelings change and are remembered ----
  {
    const c = await E(() => { const c = G.Chars.list.find((c) => c.vis > 0.5 && (c.loc.m === 'plate' || c.loc.m === 'pud')); c.plan = []; c.act = { k: 'custom', t: 8 }; return { id: c.id, x: c.sx, y: c.sy - 22 * G.view.unit * c.k, aff: c.aff, annoy: c.annoy }; });
    const emos = [];
    for (let i = 0; i < 5; i++) { await m.click(c.x, c.y); await wait(160); emos.push(await E((id) => G.Chars.list.find((x) => x.id === id).emo, c.id)); }
    await shot('09_poke');
    await wait(3000);
    const c2 = await E((id) => { const c = G.Chars.list.find((x) => x.id === id); return { annoy: c.annoy, lastPoke: c.lastPoke > 0 }; }, c.id);
    rec('poking a resident -> visible feelings (joy -> anger), mood remembered', new Set(emos).size >= 2 && c2.annoy > 0, { emotions: emos, annoyAfter3s: c2.annoy });
  }
  // ---- T10 tap the mould: shape changes and stays ----
  {
    const P = await E(() => G.Tools.props.mold);
    const s0 = await E(() => G.Tools.mold.shape);
    await m.click(P.x, P.y - 20);
    await wait(3000);
    const s1 = await E(() => G.Tools.mold.shape);
    rec('tap mould -> new shape persists', s1 !== s0, { shape: [s0, s1] });
  }
  // ---- T11 tap a small pudding: note + a star sticker that stays ----
  {
    const sp = await E(() => { const s = G.Tools.small[0]; return s ? { x: s.x, y: s.y - 26 * G.view.unit, n: (s.stars || []).length } : null; });
    if (sp) {
      await m.click(sp.x, sp.y);
      await wait(3000);
      const n1 = await E(() => (G.Tools.small[0].stars || []).length);
      rec('tap small pudding -> star sticker persists', n1 > sp.n, { stars: [sp.n, n1] });
    } else rec('tap small pudding -> star sticker persists', false, 'no small pudding');
  }
  // ---- T12 background: curtain / shelf sprinkles ----
  {
    const H = await E(() => G.Kitchen.hot);
    const c0 = await E(() => G.Tools.curtainOpen), sp0 = await E(() => G.Items.sprinkles.length);
    await m.click((H.curtain.x0 + H.curtain.x1) / 2, (H.curtain.y0 + H.curtain.y1) / 2);
    await m.click((H.shelf.x0 + H.shelf.x1) / 2, (H.shelf.y0 + H.shelf.y1) / 2);
    await wait(3000);
    const c1 = await E(() => G.Tools.curtainOpen), sp1 = await E(() => G.Items.sprinkles.length);
    await shot('12_background_after3s');
    rec('tap curtain/shelf -> curtain stays changed, sprinkles stay on pudding', c1 !== c0 && sp1 > sp0, { curtain: [c0, c1], sprinkles: [sp0, sp1] });
  }
  // ---- idle 35 s: the world keeps changing by itself ----
  {
    await E(() => { G.Tools.curtainOpen = 1; });
    const t0 = await E(() => ({ t: G.simTime(), ev: G.Director.log.length, frame: G.frame }));
    const w0 = Date.now();
    const bufs = [];
    let i = 0;
    // no input until BOTH 35 s of wall clock and 35 s of game time have passed
    while (true) {
      const b = await page.screenshot({ path: path.join(OUT, `idle_${String(i).padStart(2, '0')}.png`) });
      bufs.push(b.toString('base64'));
      i++;
      const st = await E(() => G.simTime());
      if (Date.now() - w0 >= 35000 && st - t0.t >= 35) break;
      await wait(5000);
    }
    const t1 = await E(() => ({ t: G.simTime(), ev: G.Director.log.length, frame: G.frame, log: G.Director.log.slice(-6) }));
    // pixel difference between consecutive idle screenshots (computed in the page)
    const diffs = [];
    for (let k = 1; k < bufs.length; k++) {
      diffs.push(await E(async ([a, b]) => {
        const load = async (s) => { const r = await fetch('data:image/png;base64,' + s); return createImageBitmap(await r.blob()); };
        const A = await load(a), B = await load(b);
        const c = document.createElement('canvas'); c.width = A.width; c.height = A.height;
        const x = c.getContext('2d');
        x.drawImage(A, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data;
        x.drawImage(B, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
        let s = 0, changed = 0;
        for (let p = 0; p < da.length; p += 4) { const d = Math.abs(da[p] - db[p]) + Math.abs(da[p + 1] - db[p + 1]) + Math.abs(da[p + 2] - db[p + 2]); s += d; if (d > 24) changed++; }
        return { meanAbs: +(s / (da.length / 4) / 3).toFixed(2), changedPct: +(100 * changed / (da.length / 4)).toFixed(2) };
      }, [bufs[k - 1], bufs[k]]));
    }
    const allMoving = diffs.every((d) => d.changedPct > 0.2);
    rec('35s without input: screen keeps changing (every 5 s interval differs)', allMoving && t1.frame > t0.frame, { wallSeconds: Math.round((Date.now() - w0) / 1000), gameSeconds: +(t1.t - t0.t).toFixed(1), eventsDuringIdle: t1.ev - t0.ev, diffs, recentEvents: t1.log });
  }
  // ---- still responsive after idling ----
  {
    const s0 = await E(() => G.stats.taps);
    await m.click(600, 380);
    await wait(300);
    const s1 = await E(() => ({ taps: G.stats.taps, energy: G.pud.energy }));
    rec('responsive after idle (tap registers and jiggles)', s1.taps > s0 && s1.energy > 0.3, s1);
  }
  rec('no JavaScript errors', errors.length === 0, errors.slice(0, 5));
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
