// 雪だるま工房 自動検証スクリプト
// 使い方: node games/n12/test/verify.js   （playwright が必要）
// iPad Pro 11"(2020) 横画面相当（1194x834, DPR2, タッチ）で実際のタッチイベントを送り、
//  1) 読み込みエラーなし  2) タップ/ドラッグの変化が3秒後も残る  3) 35秒放置でも画面が変わり続ける
//  4) 放置後も操作できる  を確かめる。
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'n12-verify');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(0, () => res(srv));
  });
}

(async () => {
  const srv = await serve();
  const url = 'http://localhost:' + srv.address().port + '/index.html';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const cdp = await ctx.newCDPSession(page);
  const results = [];
  const ok = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + ' :: ' + JSON.stringify(detail)); };

  const toScreen = (x, y) => page.evaluate(([x, y]) => window.__snow.toScreen(x, y), [x, y]);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 6, radiusY: 6, force: 1 }] });
  async function tap(wx, wy) { const [x, y] = await toScreen(wx, wy); await touch('touchStart', x, y); await page.waitForTimeout(60); await touch('touchEnd'); await page.waitForTimeout(50); }
  async function drag(pts, perSeg = 10, hold = 0) {
    let [x, y] = await toScreen(...pts[0]);
    await touch('touchStart', x, y);
    for (let i = 1; i < pts.length; i++) {
      const [nx, ny] = await toScreen(...pts[i]);
      for (let k = 1; k <= perSeg; k++) { await touch('touchMove', x + (nx - x) * k / perSeg, y + (ny - y) * k / perSeg); await page.waitForTimeout(16); }
      x = nx; y = ny;
    }
    if (hold) await page.waitForTimeout(hold);
    await touch('touchEnd');
    await page.waitForTimeout(60);
  }
  // 画面の縮小サンプル（96x64）
  const sample = () => page.evaluate(() => {
    const c = document.getElementById('c'), t = document.createElement('canvas'); t.width = 96; t.height = 64;
    const g = t.getContext('2d'); g.drawImage(c, 0, 0, 96, 64);
    return Array.from(g.getImageData(0, 0, 96, 64).data);
  });
  const diff = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n += 3; } return s / n; };
  const summary = () => page.evaluate(() => window.__snow.summary());

  // ---- 1. 読み込み
  await page.goto(url);
  await page.waitForFunction(() => window.__snow && window.__snow.G.frame > 20, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const px0 = await sample();
  let mean = 0; for (let i = 0; i < px0.length; i += 4) mean += px0[i]; mean /= px0.length / 4;
  let vr = 0; for (let i = 0; i < px0.length; i += 4) vr += (px0[i] - mean) ** 2; vr = Math.sqrt(vr / (px0.length / 4));
  const s0 = await summary();
  ok('load: no errors, scene drawn', errors.length === 0 && vr > 15 && !s0.err, { errors: errors.slice(), pixelStd: +vr.toFixed(1), stacks: s0.stacks.length });
  await page.screenshot({ path: path.join(OUT, '01_start.png') });

  // ---- 2. タップ：地面 → 新しい雪玉、3秒後も残る
  const nBefore = s0.stacks.length;
  const before = await sample();
  await tap(1010, 1060);
  await page.waitForTimeout(400);
  const s1 = await summary();
  const newBall = s1.stacks.find(s => !s0.stacks.some(o => o.id === s.id));
  await page.waitForTimeout(3000);
  const s1b = await summary();
  const still = newBall && s1b.stacks.find(s => s.id === newBall.id);
  const after3 = await sample();
  ok('tap ground: new snowball persists 3s', newBall && still && Math.abs(still.x - newBall.x) < 30, { before: nBefore, after: s1.stacks.length, ball: newBall, after3s: still, screenDiff: +diff(before, after3).toFixed(2) });

  // ---- 3. タップ：荷車 → 帽子が雪だるまへ飛んでいき、頭に乗る（途中が見える）
  await tap(480, 640);
  await page.waitForTimeout(300);
  const flying = await page.evaluate(() => window.__snow.G.items.filter(i => i.state === 'homing').map(i => ({ kind: i.kind, x: Math.round(i.hx), y: Math.round(i.hy) })));
  await page.waitForTimeout(1800);
  const s2a = await summary();
  const sl1 = s2a.stacks.find(s => s.id === 1);
  await page.waitForTimeout(3000);
  const s2 = await summary();
  const sl1b = s2.stacks.find(s => s.id === 1);
  ok('tap cart: hat visibly flies onto the snowman head and stays 3s', flying.length === 1 && flying[0].kind === 'hat' && sl1.items.includes('hat') && sl1.awake && sl1b.items.includes('hat'),
    { inFlight: flying, snowman: sl1, after3s: sl1b });
  await page.screenshot({ path: path.join(OUT, '01b_hat_on.png') });

  // ---- 4. ドラッグ：地面から雪玉を作って転がす → 大きくなり、跡が残る
  const depth0 = await page.evaluate(() => window.__snow.depthSum());
  const ids2 = s2.stacks.map(s => s.id);
  await drag([[760, 1020], [960, 1080], [1160, 1020], [1240, 1140], [1000, 1200], [760, 1140], [620, 1060], [560, 1180], [800, 1220]], 12);
  await page.waitForTimeout(300);
  const s3 = await summary();
  const rolled = s3.stacks.find(s => !ids2.includes(s.id));
  const depth1 = await page.evaluate(() => window.__snow.depthSum());
  await page.waitForTimeout(3000);
  const s3b = await summary();
  const rolledLater = rolled && s3b.stacks.find(s => s.id === rolled.id);
  ok('drag: rolled snowball grows and stays 3s; track remains', rolled && rolled.parts[0] > 45 && rolledLater && rolledLater.parts[0] >= rolled.parts[0] - 3 && depth1 < depth0 - 5,
    { size: rolled && rolled.parts[0], sizeAfter3s: rolledLater && rolledLater.parts[0], depthBefore: +depth0.toFixed(1), depthAfter: +depth1.toFixed(1) });
  await page.screenshot({ path: path.join(OUT, '02_rolled.png') });

  // ---- 5. ドラッグ：転がした玉を別の玉の上へ → 雪だるまになる
  const big = s3b.stacks.filter(s => s.parts.length === 1 && s.id !== rolledLater.id && s.items.length === 0).sort((a, b) => b.parts[0] - a.parts[0]).find(s => s.y > 1000);
  const lay = await page.evaluate(id => { const st = window.__snow.G.stacks.find(s => s.id === id); const L = st.L; return { cx: L.head.cx, cy: L.head.cy, ry: L.head.ry }; }, big.id);
  const rl = await page.evaluate(id => { const st = window.__snow.G.stacks.find(s => s.id === id); return { cx: st.L.head.cx, cy: st.L.head.cy }; }, rolledLater.id);
  await drag([[rl.cx, rl.cy], [(rl.cx + lay.cx) / 2, lay.cy - 200], [lay.cx, lay.cy - lay.ry * 1.5]], 14, 250);
  await page.waitForTimeout(800);
  const s4 = await summary();
  const built = s4.stacks.find(s => s.id === big.id);
  await page.waitForTimeout(3000);
  const s4b = await summary();
  const built2 = s4b.stacks.find(s => s.id === big.id);
  ok('drag: stack ball onto ball -> snowman persists 3s', built && built.parts.length === 2 && built2 && built2.parts.length === 2, { snowman: built2 });

  // ---- 6. ドラッグ：木箱からマフラーを雪だるまへ → 首に巻きつき、残る
  const sl = await page.evaluate(() => { const st = window.__snow.G.stacks.find(s => s.id === 1); return { cx: st.L.head.cx, cy: st.L.head.cy, ry: st.L.head.ry }; });
  await drag([[1800, 840], [1200, 900], [sl.cx + 40, sl.cy + sl.ry * 0.8 + 46]], 12, 250);
  await page.waitForTimeout(1200);
  const s5 = await summary();
  const woke = s5.stacks.find(s => s.id === 1);
  await page.waitForTimeout(3000);
  const s5b = await summary();
  const woke2 = s5b.stacks.find(s => s.id === 1);
  ok('drag scarf from crate onto snowman: wraps on, stays 3s', woke.items.includes('scarf') && woke2.items.includes('scarf'), { after: woke2 });

  // ---- 6b. 段階：丸太×2・袋・バケツをタップ → 腕・鼻・ボタンが付き、6つの結晶がそろって完成
  const dc = () => page.evaluate(() => { const st = window.__snow.G.stacks.find(s => s.id === 1); return { count: dressCount(st), complete: !!st.complete, items: Object.keys(st.items).filter(k => k === 'buttons' ? st.items.buttons.length : st.items[k]) }; });
  const stages = [await dc()];
  for (const [x, y] of [[150, 640], [150, 640], [1040, 690], [1118, 770]]) { await tap(x, y); await page.waitForTimeout(1500); stages.push(await dc()); }
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, '03_complete.png') });
  await page.waitForTimeout(3000);
  const stEnd = await dc();
  ok('staged dressing: count rises step by step to 6 (complete) and stays', stages.every((s, i) => i === 0 || s.count > stages[i - 1].count) && stEnd.count === 6 && stEnd.complete,
    { stages: stages.map(s => s.count), final: stEnd });

  // ---- 6c. タップ対象ごとの即時反応（0.3秒以内）
  const react = {};
  const hat = await page.evaluate(() => { const st = window.__snow.G.stacks.find(s => s.id === 1); const L = st.L; return [L.head.cx - L.head.rx * 0.55, L.head.cy - L.head.ry * 0.6]; });
  await tap(hat[0], hat[1]); await page.waitForTimeout(150);
  react.hat = await page.evaluate(() => { const A = window.__snow.G.stacks.find(s => s.id === 1).A; return { hatHop: +A.hatHop.toFixed(1), spin: +(A.hatSpin || 0).toFixed(2) }; });
  await page.waitForTimeout(1200);
  await tap(1434, 470); await page.waitForTimeout(150);
  react.window = await page.evaluate(() => ({ cat: CR.cat.state, paws: CR.cat.paws.length, light: +G.prog.decor.window.toFixed(2) }));
  await page.waitForTimeout(800);
  await tap(1768, 640); await page.waitForTimeout(300);
  react.door = await page.evaluate(() => ({ open: !!D.door, t: D.door ? +D.door.t.toFixed(2) : null }));
  await page.waitForTimeout(900);
  const fx0 = await page.evaluate(() => G.fx.filter(f => f.type === 'crystal').length);
  await tap(900, 60); await page.waitForTimeout(150);
  react.sky = await page.evaluate(n => ({ crystals: G.fx.filter(f => f.type === 'crystal').length - n }), fx0);
  await tap(1616, 120); await page.waitForTimeout(250);
  react.chimney = await page.evaluate(() => ({ smoke: G.fx.filter(f => f.type === 'smoke' && f.a > 2).length }));
  ok('each tap target reacts immediately and differently', react.hat.hatHop > 0 && (react.window.cat === 'paw' || react.window.paws > 0) && react.door.open && react.sky.crystals > 0 && react.chimney.smoke > 0, react);

  // ---- 7. タップ：雪だるまをなでる → なでた跡が残る
  const marks0 = await page.evaluate(() => window.__snow.G.stacks.find(s => s.id === 1).parts[0].marks.length);
  const body = await page.evaluate(() => { const st = window.__snow.G.stacks.find(s => s.id === 1); const q = st.L.parts[0]; return [q.cx - q.rx * 0.3, q.cy + q.ry * 0.3]; });
  await tap(body[0], body[1]);
  await page.waitForTimeout(3000);
  const marks1 = await page.evaluate(() => window.__snow.G.stacks.find(s => s.id === 1).parts[0].marks.length);
  ok('tap snowman body: pat mark persists 3s', marks1 > marks0, { marksBefore: marks0, marksAfter3s: marks1 });

  // ---- 8. 35秒放置：画面と世界が変わり続ける
  const idleShots = [];
  const log0 = await page.evaluate(() => window.__snow.G.log.length);
  const d0 = await page.evaluate(() => window.__snow.depthSum());
  const t0 = (await summary()).t;
  idleShots.push(await sample());
  const diffs = [];
  for (let i = 1; i <= 7; i++) {
    await page.waitForTimeout(5000);
    idleShots.push(await sample());
    diffs.push(+diff(idleShots[i - 1], idleShots[i]).toFixed(2));
    if (i === 7) await page.screenshot({ path: path.join(OUT, '04_idle35s.png') });
  }
  const t1 = (await summary()).t;
  const log1 = await page.evaluate(() => window.__snow.G.log.length);
  const d1 = await page.evaluate(() => window.__snow.depthSum());
  const firstLast = +diff(idleShots[0], idleShots[7]).toFixed(2);
  const keep = await dc();
  ok('idle 35s: decorations stay attached', keep.count === 6 && keep.complete, keep);
  ok('idle 35s: screen keeps changing', diffs.every(d => d > 0.3) && t1 - t0 > 30, { simSeconds: +(t1 - t0).toFixed(1), diffsEvery5s: diffs, firstVsLast: firstLast, worldEvents: log1 - log0, groundSnowChange: +(d1 - d0).toFixed(2) });

  // ---- 9. 放置後も操作できる
  const s6 = await summary();
  await tap(1300, 1200);
  await page.waitForTimeout(500);
  const s7 = await summary();
  await drag([[600, 1150], [900, 1150], [1100, 1100]], 10);
  await page.waitForTimeout(500);
  const s8 = await summary();
  ok('still operable after idle', s7.stacks.length > s6.stacks.length || s8.stacks.length > s7.stacks.length, { before: s6.stacks.length, afterTap: s7.stacks.length, afterDrag: s8.stacks.length });

  const fin = await summary();
  ok('no runtime errors overall', errors.length === 0 && !fin.err, { errors, lastErr: fin.err });
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  console.log('\n' + results.filter(r => r.pass).length + '/' + results.length + ' passed; screenshots in ' + OUT);
  await browser.close();
  srv.close();
  process.exit(results.every(r => r.pass) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
