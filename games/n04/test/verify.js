// 自動検証：node games/n04/test/verify.js [URL]
// 1) タップ / ドラッグで対象の状態が変わり、3 秒後も残っているか
// 2) 35 秒さわらなくても画面が変わり続けるか
// 3) エラーなく読み込め、最後まで操作できるか
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/games/n04/index.html';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  const results = [];
  const ok = (name, pass, detail) => { results.push({ name, pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); };

  await page.goto(URL);
  await page.waitForFunction(() => window.__n4 && __n4.frames > 20, null, { timeout: 15000 });
  // 自動のできごとを止めて、テストの手順だけを見る（放置テストでは再開する）
  await page.evaluate(() => { __n4.world.nextIdx = 999; __n4.world.nextRandom = 1e9; });

  const cdp = await ctx.newCDPSession(page);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const tap = async (c) => { await touch('touchStart', c[0], c[1]); await page.waitForTimeout(50); await touch('touchEnd'); await page.waitForTimeout(150); };
  const drag = async (a, b, steps = 16) => {
    await touch('touchStart', a[0], a[1]);
    for (let i = 1; i <= steps; i++) { await touch('touchMove', a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps); await page.waitForTimeout(30); }
    await page.waitForTimeout(200);
    await touch('touchEnd');
    await page.waitForTimeout(200);
  };
  const css = (p) => page.evaluate(([x, y]) => { const V = __n4.view; return [(x + V.ox) * V.sc, (y + V.oy) * V.sc]; }, p);
  const faceCss = (id, fx, fy) => page.evaluate(([id, fx, fy]) => { const H = __n4.house; const s = H.worldOfFace(H.faces[id], fx, fy); const V = __n4.view; return [(s[0] + V.ox) * V.sc, (s[1] + V.oy) * V.sc]; }, [id, fx, fy]);
  // 画面の縮小ハッシュ（16x12 の平均色）
  const snap = () => page.evaluate(() => {
    const c = __n4.canvasEl, t = document.createElement('canvas');
    t.width = 64; t.height = 48;
    const x = t.getContext('2d');
    x.drawImage(c, 0, 0, 64, 48);
    return Array.from(x.getImageData(0, 0, 64, 48).data);
  });
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (a.length / 4); };
  // 指定した場所（CSS px）を 24x24 に縮めて取り出す（解像度が変わっても比べられる）
  const region = (cx, cy, r) => page.evaluate(([cx, cy, r]) => {
    const c = __n4.canvasEl, k = c.width / window.innerWidth;
    const t = document.createElement('canvas');
    t.width = 24; t.height = 24;
    const x = t.getContext('2d');
    x.drawImage(c, (cx - r) * k, (cy - r) * k, r * 2 * k, r * 2 * k, 0, 0, 24, 24);
    return Array.from(x.getImageData(0, 0, 24, 24).data);
  }, [cx, cy, r]);

  // ---------- 1. タップ：壁のクッキーをかじる ----------
  {
    const target = await page.evaluate(() => { const f = __n4.house.faces.R; const p = f.pieces.find((q) => Math.abs(q.fx - 194) < 5 && Math.abs(q.fy + 210) < 5); p.__test = 1; return { fx: p.fx, fy: p.fy, bites: p.bites.length }; });
    const c = await faceCss('R', target.fx, target.fy);
    const before = await region(c[0], c[1], 30);
    await tap(c);
    const after0 = await page.evaluate(() => { const p = __n4.house.faces.R.pieces.find((q) => q.__test); return p ? p.bites.length : -1; });
    await page.waitForTimeout(3000);
    const after3 = await page.evaluate(() => { const p = __n4.house.faces.R.pieces.find((q) => q.__test); return { bites: p ? p.bites.length : -1, attached: !!p }; });
    const px3 = await region(c[0], c[1], 30);
    ok('タップでクッキーにかじり跡がつく', after0 === target.bites + 1, `bites ${target.bites} -> ${after0}`);
    ok('かじり跡が3秒後も残る', after3.bites === target.bites + 1 && after3.attached, `3秒後 bites=${after3.bites}`);
    ok('かじった場所の見た目が変わったまま', diff(before, px3) > 6, `平均色差 ${diff(before, px3).toFixed(1)}`);
  }
  // ---------- 2. タップ：壁の板に穴があく ----------
  {
    const c = await faceCss('R', 236, -90);
    const h0 = await page.evaluate(() => __n4.house.faces.R.holes.length);
    await tap(c);
    await page.waitForTimeout(3000);
    const h3 = await page.evaluate(() => ({ holes: __n4.house.faces.R.holes.length, solid: __n4.house.faces.R.solid(236, -90) }));
    ok('壁の板をタップすると穴があき3秒後も残る', h3.holes === h0 + 1 && !h3.solid, `holes ${h0} -> ${h3.holes}`);
  }
  // ---------- 3. ドラッグ：クッキーをひっぱって割る ----------
  {
    const before = await page.evaluate(() => { const f = __n4.house.faces.R; const p = f.pieces.find((q) => Math.abs(q.fx - 116) < 5 && Math.abs(q.fy + 290) < 5); p.__drag = 1; return { n: f.pieces.length, loose: __n4.pieces.list.length, cuts: p.cuts.length }; });
    const c = await faceCss('R', 116, -290);
    await drag(c, [c[0] + 150, c[1] + 260]);
    await page.waitForTimeout(3000);
    const after = await page.evaluate(() => { const f = __n4.house.faces.R; const p = f.pieces.find((q) => q.__drag); return { stillOnWall: !!p, cuts: p ? p.cuts.length : -1, loose: __n4.pieces.list.length, held: __n4.pieces.list.some((q) => q.held) }; });
    ok('ドラッグでクッキーが割れて欠ける（壁に割れ跡が残る）', after.stillOnWall && after.cuts === before.cuts + 1, `cuts ${before.cuts} -> ${after.cuts}`);
    ok('割れたかけらが地面に残る（3秒後）', after.loose >= before.loose + 1 && !after.held, `loose ${before.loose} -> ${after.loose}`);
  }
  // ---------- 4. タップ：屋根をたたくとタイルが落ちて地面に残る ----------
  {
    // 見えている（いちばん手前の）タイルを、ゲーム自身の当たり判定で選ぶ
    const t = await page.evaluate(() => {
      const H = __n4.house, V = __n4.view;
      for (const q of H.tiles.slice().reverse()) {
        if (q.missing || q.kind !== 'disc' || q.row > 3) continue;
        const s = H.toScreen(q.lx, q.ly + q.r * 0.35);
        const h = H.hit(s[0], s[1]);
        if (h && h.piece === q) { q.__roof = 1; return { c: [(s[0] + V.ox) * V.sc, (s[1] + V.oy) * V.sc], n: H.tiles.length }; }
      }
      return null;
    });
    const crumbs0 = await page.evaluate(() => __n4.fx.crumbCount());
    const shards0 = await page.evaluate(() => __n4.pieces.list.filter((q) => q.kind === 'shard').length);
    await tap(t.c); await tap(t.c);
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => {
      const H = __n4.house;
      const onRoof = H.tiles.some((q) => q.__roof);
      const loose = __n4.pieces.list.find((q) => q.__roof);
      const carried = __n4.girl.carry && __n4.girl.carry.__roof;
      return { onRoof, where: loose ? (loose.rest ? 'ground' : 'moving') : carried ? 'girl' : 'gone', n: H.tiles.length, crumbs: __n4.fx.crumbCount(), shards: __n4.pieces.list.filter((q) => q.kind === 'shard').length };
    });
    ok('屋根をたたくとタイルが落ちる', !r.onRoof && r.n === t.n - 1, `tiles ${t.n} -> ${r.n}`);
    const kept = r.where === 'ground' || r.where === 'girl' || r.shards > shards0;
    ok('落ちたタイル（または割れたかけら）とくずが残る（3秒後）', kept && r.crumbs > crumbs0, `tile=${r.where} shards ${shards0}->${r.shards} crumbs ${crumbs0} -> ${r.crumbs}`);
  }
  // ---------- 5. ドラッグ：お菓子箱から材料を家に貼る ----------
  {
    const s = await page.evaluate(() => { const s = __n4.ui.slots[0]; const V = __n4.view; return [(s.x + V.ox) * V.sc, (s.y + V.oy) * V.sc]; });
    const n0 = await page.evaluate(() => __n4.house.faces.F.pieces.length);
    const c = await faceCss('F', 60, -250);
    await drag(s, c, 24);
    await page.waitForTimeout(3000);
    const n3 = await page.evaluate(() => ({ n: __n4.house.faces.F.pieces.length, last: __n4.house.faces.F.pieces[__n4.house.faces.F.pieces.length - 1].kind }));
    ok('材料をドラッグして家に貼れる（3秒後も貼ったまま）', n3.n === n0 + 1 && n3.last === 'cookie', `front pieces ${n0} -> ${n3.n}`);
  }
  // ---------- 6. タップ：地面に花が咲いて残る ----------
  {
    const c = await css([300, 1080]);
    const s0 = await page.evaluate(() => __n4.scene.sprouts.length);
    const before = await region(c[0], c[1] - 10, 24);
    await tap(c);
    await page.waitForTimeout(3000);
    const after = await region(c[0], c[1] - 10, 24);
    ok('地面をタップすると花が咲き、3秒後も残る', diff(before, after) > 4, `平均色差 ${diff(before, after).toFixed(1)} (sprouts ${s0})`);
  }
  // ---------- 7. 放置 35 秒：画面が変わり続ける ----------
  {
    await page.evaluate(() => { __n4.world.nextIdx = 0; __n4.world.dirClock = 0; __n4.world.nextRandom = 0; });
    const shots = [];
    const t0 = await page.evaluate(() => __n4.time);
    for (let i = 0; i <= 7; i++) {
      shots.push(await snap());
      if (i < 7) await page.waitForTimeout(5000);
    }
    const t1 = await page.evaluate(() => __n4.time);
    const diffs = [];
    for (let i = 1; i < shots.length; i++) diffs.push(diff(shots[i - 1], shots[i]));
    const allMoving = diffs.every((d) => d > 0.3);
    ok('35秒さわらなくても画面が変わり続ける', allMoving && t1 - t0 >= 34, `5秒ごとの差: ${diffs.map((d) => d.toFixed(2)).join(', ')} / 経過 ${(t1 - t0).toFixed(1)}s`);
    const ev = await page.evaluate(() => __n4.world.lastEvents.join(','));
    ok('放置中も世界側のできごとが起きる', ev.length > 0, `events: ${ev}`);
  }
  // ---------- 8. エラーなし・最後まで操作できる ----------
  {
    const c = await faceCss('R', 350, -50);
    const b0 = await page.evaluate(() => { const p = __n4.house.faces.R.pieces.find((q) => Math.abs(q.fx - 350) < 5 && Math.abs(q.fy + 50) < 5); return p ? p.bites.length : -1; });
    await tap(c);
    const b1 = await page.evaluate(() => { const p = __n4.house.faces.R.pieces.find((q) => Math.abs(q.fx - 350) < 5 && Math.abs(q.fy + 50) < 5); return p ? p.bites.length : -1; });
    const f0 = await page.evaluate(() => __n4.frames);
    await page.waitForTimeout(1000);
    const f1 = await page.evaluate(() => __n4.frames);
    ok('最後まで操作できる（テスト終盤のタップも効く）', b1 === b0 + 1, `bites ${b0} -> ${b1}`);
    ok('アニメーションが止まらない', f1 > f0 + 10, `1秒で ${f1 - f0} フレーム`);
    const inner = await page.evaluate(() => __n4.errCount || 0);
    ok('エラーが出ない', errors.length === 0 && inner === 0, errors.slice(0, 3).join(' | ') || 'なし');
    const text = await page.evaluate(() => document.body.innerText.trim().length);
    ok('画面に文字がない（DOM のテキストなし）', text === 0, `textLength=${text}`);
  }
  await page.screenshot({ path: process.env.SHOT || 'verify_end.png' });
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})();
