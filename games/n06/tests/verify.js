/*
 * ふわふわ雲の床屋さん 自動検証
 * 使い方: games/n06 で `python3 -m http.server 8765` を起動し、別の端末で
 *         node games/n06/tests/verify.js   （Playwright と Chromium が必要）
 * iPad Pro 11/12.9 の横画面相当（1366x1024・タッチ）で、本物のタッチイベントを送って確認する。
 */
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const results = [];
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + ' — ' + detail); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const cdp = await ctx.newCDPSession(page);
  const t0 = Date.now();
  await page.goto(URL);
  await page.waitForFunction(() => window.__game && window.__game.state().ready, null, { timeout: 60000 });
  ok('読み込み', errors.length === 0, `準備完了まで ${Date.now() - t0}ms, エラー ${errors.length} 件`);
  await page.waitForTimeout(1000);

  const S = () => page.evaluate(() => window.__game.state());
  const H = () => page.evaluate(() => window.__game.hair());
  const scr = (x, y) => page.evaluate(([x, y]) => window.__game.toScreen(x, y), [x, y]);
  async function touchDrag(pts, steps = 8) {
    const sp = []; for (const p of pts) sp.push(await scr(p[0], p[1]));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sp[0][0], y: sp[0][1], id: 1 }] });
    for (let i = 1; i < sp.length; i++) for (let k = 1; k <= steps; k++) {
      const x = sp[i - 1][0] + (sp[i][0] - sp[i - 1][0]) * k / steps, y = sp[i - 1][1] + (sp[i][1] - sp[i - 1][1]) * k / steps;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] }); await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  async function tap(x, y) { const p = await scr(x, y); await page.touchscreen.tap(p[0], p[1]); }
  const snapshot = () => page.evaluate(() => { // 画面を縮小して画素を取得
    const c = document.getElementById('c'); const s = document.createElement('canvas'); s.width = 192; s.height = 144;
    const g = s.getContext('2d'); g.drawImage(c, 0, 0, 192, 144); return Array.from(g.getImageData(0, 0, 192, 144).data);
  });
  const diff = (a, b) => { let d = 0, n = 0; for (let i = 0; i < a.length; i += 4) { const dd = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (dd > 24) n++; d += dd; } return { mean: d / (a.length / 4), changed: n / (a.length / 4) }; };

  // 1) ドラッグで髪を切る → 3秒後も短いまま、雲のかけら→雨が町に残る
  const hp = await page.evaluate(() => window.__game.headPos());
  const before = await S();
  // 髪の先端（いま見えている位置）をなぞるように左から右へ
  const tips = await page.evaluate(() => window.__game.hairTips());
  const path = [[tips[0][0] - 40, tips[0][1]]].concat(tips.filter((_, i) => i % 3 === 0)).concat([[tips[tips.length - 1][0] + 40, tips[tips.length - 1][1]]]);
  await touchDrag(path, 4);
  const after = await S();
  await page.waitForTimeout(3000);
  const after3 = await S();
  ok('ドラッグで髪が切れる', after.hairTotal < before.hairTotal - 8 && after.cutCount > 0, `髪の量 ${before.hairTotal.toFixed(1)} → ${after.hairTotal.toFixed(1)}（切った房 ${after.cutCount}）`);
  ok('切った髪型が3秒後も残る', after3.hairTotal < before.hairTotal - 6, `3秒後 ${after3.hairTotal.toFixed(1)}（元 ${before.hairTotal.toFixed(1)}、伸びはゆっくり）`);
  ok('切った雲が雨になって町が濡れる', after3.wet > before.wet, `町のぬれ ${before.wet.toFixed(2)} → ${after3.wet.toFixed(2)}, 降っている粒 ${after3.parts}`);

  // 2) タップで吊り飾りが光る → 3秒後も光っている
  const mb = await page.evaluate(() => window.__game.mobiles());
  const litOf = () => page.evaluate(() => window.__game.mobileLit());
  const lit0 = (await litOf())[0]; await tap(mb[0][0], mb[0][1] + 14); await page.waitForTimeout(200);
  const lit1 = (await litOf())[0]; await page.waitForTimeout(3000); const lit3 = (await litOf())[0];
  ok('タップで飾りの灯りが切り替わり3秒後も残る', lit1 !== lit0 && lit3 === lit1, `左の飾り ${lit0 ? '灯' : '消'} → ${lit1 ? '灯' : '消'} → 3秒後 ${lit3 ? '灯' : '消'}`);

  // 3) 糸巻きをタップ → ケープの色が変わり残る
  const cape0 = (await H()).cape; await tap(414, 545); await page.waitForTimeout(3000);
  const cape3 = (await H()).cape;
  ok('糸巻きタップでケープの色が変わり残る', cape3 !== cape0, `ケープ ${cape0} → ${cape3}`);

  // 4) スプレーをドラッグ → 髪が虹色に染まり残る
  const tl = await page.evaluate(() => window.__game.tools());
  const dye0 = (await H()).dye;
  await touchDrag([[tl.spray[0], tl.spray[1] - 40], [hp[0] - 200, hp[1] + 10], [hp[0] - 170, hp[1] - 60], [hp[0] - 210, hp[1] - 10], [hp[0] - 160, hp[1] - 70]], 14);
  await page.waitForTimeout(3000);
  const dye3 = (await H()).dye;
  ok('虹のスプレーで髪が染まり3秒後も残る', dye3 > dye0 + 0.03, `染まり具合 ${dye0.toFixed(3)} → ${dye3.toFixed(3)}`);

  // 5) 町をタップ → 芽が出て残る
  const f0 = (await S()).flowers; await tap(330, 1000); await page.waitForTimeout(3000);
  const f3 = (await S()).flowers;
  ok('町をタップすると芽が出て残る', f3 > f0, `花と芽 ${f0} → ${f3}`);

  // 6) 35秒間なにもしない → 画面は変わり続ける
  const shots = []; const states = [];
  for (let i = 0; i <= 7; i++) { shots.push(await snapshot()); states.push(await S()); if (i < 7) await page.waitForTimeout(5000); }
  const diffs = []; for (let i = 1; i < shots.length; i++) diffs.push(diff(shots[i - 1], shots[i]));
  const minChanged = Math.min(...diffs.map((d) => d.changed));
  const last = states[states.length - 1];
  ok('35秒無操作でも画面が変化し続ける', diffs.every((d) => d.changed > 0.002), `5秒ごとの変化画素率 ${diffs.map((d) => (d.changed * 100).toFixed(1) + '%').join(', ')}（最小 ${(minChanged * 100).toFixed(2)}%）`);
  ok('無操作中も世界が進む', last.t > states[0].t + 5 && last.idle > 30, `ゲーム内時間 ${states[0].t.toFixed(1)}→${last.t.toFixed(1)}s, 髪 ${states[0].hairTotal.toFixed(1)}→${last.hairTotal.toFixed(1)}, 昼夜 ${states[0].day.toFixed(3)}→${last.day.toFixed(3)}, 待ち客 ${states[0].queue}→${last.queue}`);

  // 7) 連打・乱暴な操作の後も操作できる
  for (let i = 0; i < 25; i++) {
    const x = 100 + Math.random() * 1240, y = 60 + Math.random() * 960;
    if (i % 3 === 0) await touchDrag([[x, y], [x + 120 * (Math.random() - 0.5), y + 120 * (Math.random() - 0.5)]], 3); else await tap(x, y);
  }
  await page.waitForTimeout(1500);
  const hp2 = await page.evaluate(() => window.__game.headPos());
  const s7a = await S();
  const tips2 = await page.evaluate(() => window.__game.hairTips());
  if (hp2 && tips2.length) await touchDrag([[tips2[0][0] - 40, tips2[0][1]]].concat(tips2.filter((_, i) => i % 3 === 0)), 4);
  await page.waitForTimeout(800);
  const s7b = await S();
  const opOK = !hp2 || s7b.cutCount > s7a.cutCount || s7b.hairTotal < s7a.hairTotal || s7b.custState !== 'seated';
  ok('乱打のあとも操作できる・動き続ける', opOK && s7b.frames > s7a.frames && s7b.errors.length === 0, `フレーム ${s7a.frames}→${s7b.frames}, 切った房 ${s7a.cutCount}→${s7b.cutCount}, 内部エラー ${s7b.errors.length}`);
  ok('全体を通してエラーなし', errors.length === 0 && s7b.errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : 'コンソール/ページエラー 0 件');

  await page.screenshot({ path: process.env.SHOT || '/tmp/n06-verify-final.png' });
  await browser.close();
  const fails = results.filter((r) => !r.pass).length;
  console.log(`\n結果: ${results.length - fails}/${results.length} 合格`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
