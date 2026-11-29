/*
 * Branching / accumulation probe (run: node games/n08/tests/branches.js)
 * Plays a randomised session of taps and drags over every kind of target while the
 * world runs at 3x speed, then reports how many distinct reaction branches were reached
 * (target x state x weather x puddle size/timbre ...) and what accumulated in the world.
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); fs.createReadStream(p).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html?speed=3');
  await page.waitForFunction(() => window.N8 && N8.ready, null, { timeout: 90000 });
  const rounds = +(process.argv[2] || 260);
  const out = await page.evaluate(async (rounds) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const rnd = (a, b) => a + Math.random() * (b - a);
    const results = {};
    for (let i = 0; i < rounds; i++) {
      // occasionally force weather/events so that reactions are tried in every condition
      if (i % 40 === 0) N8.runEvent(['shower', 'sunny', 'golden', 'drizzle', 'wind', 'ducks', 'robin', 'cat', 'boat', 'snail', 'dragonfly', 'frogArrive'][(i / 40) % 12 | 0]);
      if (i % 25 === 0) N8.runEvent(['ducks', 'robin', 'boat', 'frogArrive', 'cat', 'dragonfly', 'snail'][(i / 25) % 7 | 0]);
      const r = Math.random();
      let x, y;
      const acts = N8.actors.flatMap((a) => (a.type === 'ducks' ? a.members() : [a])).concat(N8.floaters);
      if (r < 0.35 && acts.length) { const a = acts[(Math.random() * acts.length) | 0]; x = a.x; y = a.y - (a.z || 0) - 20 * (a.s || 1); }
      else if (r < 0.7) { const p = N8.DEPTH.puddles[(Math.random() * N8.DEPTH.puddles.length) | 0]; const s = p && N8.waterSpot(p); x = s ? s[0] : 700; y = s ? s[1] : 800; }
      else { x = rnd(60, 1380); y = rnd(80, 1040); }
      const res = N8.tapWorld(x, y);
      results[res] = (results[res] || 0) + 1;
      await wait(rnd(60, 260));
    }
    const s = N8.debug.state();
    return { tapResults: Object.keys(results).length, discoveries: N8.discoveries.size, keys: [...N8.discoveries].sort(), flowers: s.flowers, lights: s.lights, umbFill: s.umbFill, events: s.events.length, t: s.t, frogs: s.frogs, melody: s.melody };
  }, rounds);
  console.log('simulated seconds:', out.t, ' world events:', out.events, ' frogs:', out.frogs);
  console.log('distinct reaction branches reached:', out.discoveries, '(distinct tap outcomes:', out.tapResults + ')');
  console.log('accumulated: flowers', out.flowers, ' lit windows', out.lights, ' umbrella colour', out.umbFill + '/16', ' remembered notes', out.melody);
  console.log(out.keys.join('  '));
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no page errors');
  await browser.close(); server.close();
})();
