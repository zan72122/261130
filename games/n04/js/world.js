// 世界：一日の流れ・光・天気・つぎつぎ起こるできごと・花やマシュマロの道の育ち
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math;

  const W = (N4.world = {
    phase: 0, dayLen: 300, time: 0,
    sun: { x: 1450, y: 75, vis: 1, a: 0.25 }, moon: { x: 0, y: 0, vis: 0 },
    night: 0, sunset: 0, dawn: 0,
    rain: 0, rainT: 0, snow: 0, snowT: 0, heat: 0.4, heatT: 0, boost: 0, wind: 0, windT: 0, windDir: 1,
    rainbow: 0, rainbowT: 0, cover: 0, coverT: 0,
    bloom: 0, activity: 0, actHist: [], actRate: 0,
    shadow: { a: 1, dx: -0.5 },
    mul: [255, 255, 255],
    scrubbing: false,
    dirClock: 0, nextIdx: 0, nextRandom: 0, lastEvents: [],
    wasNight: false,
  });

  const SUN_KEYS = [[0, 1560, 640], [0.12, 1510, 230], [0.25, 1450, 78], [0.5, 820, 36], [0.75, 230, 100], [0.88, 120, 260], [1, 60, 660]];
  const MOON_KEYS = [[0, 1520, 620], [0.2, 1400, 140], [0.5, 820, 70], [0.8, 260, 130], [1, 90, 620]];

  function sunA(p) {
    if (p < 0.47) return 0.25 + 0.75 * (p / 0.47);
    if (p < 0.55) return 1 + (p - 0.47);
    if (p >= 0.86) return ((p - 0.86) / 0.14) * 0.25;
    return -1;
  }

  W.sunBoost = function () {
    W.boost = M.min(1.4, W.boost + 0.5);
  };
  W.scrubTo = function (px, py) {
    // 太陽（月）を動かして時間を変える
    if (W.night < 0.5) {
      const a = N4.clamp((1540 - px) / 1460, 0, 1.08);
      W.phase = a >= 0.25 ? ((a - 0.25) / 0.75) * 0.47 : 0.86 + (a / 0.25) * 0.14;
    } else {
      const a = N4.clamp((1520 - px) / 1430, 0, 1);
      W.phase = 0.52 + a * 0.3;
    }
    W.phase = ((W.phase % 1) + 1) % 1;
  };

  // ---------- マシュマロの道 ----------
  const PATH_PTS = [[784, 894], [700, 940], [590, 990], [505, 1055], [478, 1128], [528, 1198], [610, 1262]];
  W.path = [];
  N4.isOnPath = (x, y) => {
    for (let i = 0; i < 60; i++) {
      const q = pathPoint(i / 59);
      if (M.hypot(q[0] - x, (q[1] - y) * 1.2) < 80 + (q[1] - 880) * 0.2) return true;
    }
    return false;
  };
  function pathPoint(t) {
    const n = PATH_PTS.length - 1;
    const f = t * n;
    const i = M.min(n - 1, M.floor(f));
    const u = f - i;
    const p0 = PATH_PTS[M.max(0, i - 1)], p1 = PATH_PTS[i], p2 = PATH_PTS[i + 1], p3 = PATH_PTS[M.min(n, i + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
  }
  function buildPath() {
    const rnd = N4.srand(55);
    let t = 0.015;
    while (t < 1) {
      const q = pathPoint(t), q2 = pathPoint(M.min(1, t + 0.01));
      const dx = q2[0] - q[0], dy = q2[1] - q[1];
      const d = M.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;
      const k = N4.depthK(q[1]);
      const r = 28 + (q[1] - 880) * 0.045;
      const across = q[1] < 930 ? 2 : 3;
      for (let j = 0; j < across; j++) {
        const o = (j - (across - 1) / 2) * r * 1.62 * k;
        W.path.push({ x: q[0] + nx * o + (rnd() - 0.5) * 6, y: q[1] + ny * o * 0.5 + (rnd() - 0.5) * 4, r: r * (0.92 + rnd() * 0.12), rot: (rnd() - 0.5) * 0.25 + M.atan2(dy, dx) * 0.15, t, p: null });
      }
      t += (r * 1.05 * k) / 640;
    }
  }
  function placeMallow(slot, poof) {
    const p = new N4.Piece('mallow', { r: slot.r });
    p.x = slot.x;
    p.y = slot.y;
    p.rot = slot.rot;
    p.rest = true;
    p.path = true;
    slot.p = p;
    N4.pieces.add(p);
    if (poof) {
      N4.fx.powder(slot.x, slot.y - 10, 6);
      N4.audio.poof(slot.x);
      p.sqV = 12;
    }
  }

  W.init = function () {
    buildPath();
    const n0 = (W.path.length * 0.72) | 0;
    for (let i = 0; i < n0; i++) placeMallow(W.path[i]);
  };

  // ---------- できごと ----------
  const SCRIPT = [
    [5, 'birds'], [14, 'flies'], [40, 'heat'], [55, 'wind'], [64, 'bake'],
    [74, 'rain'], [122, 'balloon'], [136, 'snow'], [168, 'shootingStar'],
    [190, 'bloomWave'], [205, 'shootingStar'], [238, 'birds'], [268, 'flies'],
  ];
  // 新しい材料はおよそ40秒ごとにお客さんが届けてくれる（最初は26秒）
  W.unlockAt = 26;
  const RANDOM = [
    ['birds', 3], ['flies', 2], ['rain', 1.4], ['heat', 1.2], ['snow', 0.9], ['wind', 1.4], ['balloon', 1.2],
    ['visitor', 1.6], ['shootingStar', 2], ['shade', 1], ['bake', 1], ['bloomWave', 1], ['pupChase', 1],
  ];
  function canRun(name) {
    const day = W.night < 0.3;
    switch (name) {
      case 'birds': case 'flies': case 'balloon': case 'pupChase': return day && W.rain < 0.3;
      case 'rain': return W.rainT <= 0 && W.snowT <= 0 && W.night < 0.5;
      case 'snow': return W.snowT <= 0 && W.rainT <= 0;
      case 'heat': return day && W.rainT <= 0 && W.heatT <= 0;
      case 'shootingStar': return W.night > 0.6;
      case 'visitor': return day && W.rain < 0.5;
      case 'shade': return day && W.rainT <= 0;
      case 'bake': return N4.house.missingTiles().length > 0 || N4.house.damage() > 0.05;
      default: return true;
    }
  }
  const VISITOR_TYPES = { mallow: 'lamb', choco: 'squirrel', cane: 'hedgehog', heart: 'bunny', star: 'duck' };
  function runEvent(name) {
    let arg = null;
    if (name.indexOf(':') > 0) { arg = name.split(':')[1]; name = name.split(':')[0]; }
    if (!canRun(name)) return false;
    W.lastEvents.push(name);
    if (W.lastEvents.length > 4) W.lastEvents.shift();
    switch (name) {
      case 'birds': N4.creatures.addBirds(2 + ((M.random() * 2) | 0)); N4.audio.chirp(800); break;
      case 'flies': N4.creatures.addFlies(2); break;
      case 'rain':
        W.rainT = 24 + M.random() * 6;
        N4.bus.emit('weather', { kind: 'rain' });
        break;
      case 'snow':
        W.snowT = 22;
        N4.bus.emit('weather', { kind: 'snow' });
        break;
      case 'heat':
        W.heatT = 22;
        N4.bus.emit('weather', { kind: 'heat' });
        break;
      case 'wind':
        W.windT = 9;
        W.windDir = M.random() < 0.5 ? -1 : 1;
        N4.audio.whoosh(800);
        N4.bus.emit('weather', { kind: 'wind' });
        break;
      case 'shade': {
        const c = N4.pick(N4.scene.clouds);
        c.x = W.sun.x + 500 * (M.random() < 0.5 ? -1 : 1);
        c.y = W.sun.y + 10;
        c.vx = (W.sun.x - c.x) / 14;
        W.coverT = 16;
        break;
      }
      case 'balloon': N4.creatures.addBalloon(); break;
      case 'shootingStar': N4.creatures.addShootingStar(); N4.audio.sparkle(1200); break;
      case 'bake': N4.girl.setTask({ type: 'bake' }); break;
      case 'bloomWave':
        for (let i = 0; i < 6; i++) setTimeout(() => N4.scene.bloomNext(), i * 250);
        N4.audio.arpeggio(800);
        break;
      case 'pupChase':
        if (N4.creatures.flies.length) { N4.pup.mode = 'butterfly'; N4.pup.target = N4.pick(N4.creatures.flies); N4.pup.modeT = 0; }
        else { N4.creatures.addFlies(1); }
        break;
      case 'visitor': {
        let kind = arg;
        if (!kind) {
          const locked = N4.ui.lockedKinds().filter((k) => k !== 'star' || W.time > 200);
          kind = locked.length ? locked[0] : null;
        }
        if (kind && !N4.ui.isUnlocked(kind)) {
          if (!N4.creatures.addVisitor(VISITOR_TYPES[kind] || 'bunny', { unlock: kind })) return false;
        } else {
          // おみやげ（ボーナス）
          const kinds = N4.ui.unlockedKinds();
          const k = N4.pick(kinds);
          const p = new N4.Piece(k, {});
          if (!N4.creatures.addVisitor(N4.pick(['bunny', 'squirrel', 'hedgehog', 'duck', 'lamb']), { piece: p })) return false;
        }
        break;
      }
    }
    return true;
  }
  W.runEvent = runEvent;

  // ---------- 更新 ----------
  W.update = function (dt) {
    W.time += dt;
    if (!W.scrubbing) W.phase = (W.phase + dt / W.dayLen) % 1;
    const p = W.phase;
    // 太陽・月
    const a = sunA(p);
    if (a >= 0 && a <= 1.1) {
      const k = N4.keyInterp(SUN_KEYS, M.min(1, a));
      W.sun.x = k[0];
      W.sun.y = k[1] + M.max(0, a - 1) * 600;
      W.sun.a = a;
      W.sun.vis = 1;
    } else W.sun.vis = 0;
    if (p > 0.49 && p < 0.86) {
      const ma = N4.clamp((p - 0.5) / 0.34, 0, 1);
      const k = N4.keyInterp(MOON_KEYS, ma);
      W.moon.x = k[0];
      W.moon.y = k[1];
      W.moon.vis = N4.sstep(0.49, 0.54, p) * (1 - N4.sstep(0.8, 0.86, p));
    } else W.moon.vis = 0;
    W.night = N4.sstep(0.46, 0.55, p) * (1 - N4.sstep(0.77, 0.86, p));
    W.sunset = N4.bell(0.34, 0.47, 0.56, p);
    W.dawn = N4.bell(0.77, 0.84, 0.93, p);
    // 夜・朝のおしらせ
    const isNight = W.night > 0.6;
    if (isNight && !W.wasNight) N4.bus.emit('weather', { kind: 'night' });
    if (!isNight && W.wasNight) N4.bus.emit('weather', { kind: 'morning' });
    W.wasNight = isNight;

    // 天気
    if (W.rainT > 0) {
      W.rainT -= dt;
      if (W.rainT <= 0) { W.rainbowT = 20; N4.bus.emit('weather', { kind: 'rainbow' }); }
    }
    W.rain = N4.damp(W.rain, W.rainT > 0 ? 1 : 0, 0.6, dt);
    if (W.rainbowT > 0) W.rainbowT -= dt;
    W.rainbow = N4.damp(W.rainbow, W.rainbowT > 0 && W.night < 0.5 ? 1 : 0, 0.5, dt);
    if (W.snowT > 0) W.snowT -= dt;
    W.snow = N4.damp(W.snow, W.snowT > 0 ? 1 : 0, 0.5, dt);
    if (W.heatT > 0) W.heatT -= dt;
    if (W.windT > 0) W.windT -= dt;
    W.wind = N4.damp(W.wind, W.windT > 0 ? 0.9 + M.sin(W.time * 3) * 0.1 : 0.04 + M.sin(W.time * 0.21) * 0.03, 1.5, dt);
    if (W.coverT > 0) W.coverT -= dt;
    W.cover = N4.damp(W.cover, W.coverT > 0 || W.rainT > 0 ? 1 : 0, 0.5, dt);
    W.boost = M.max(0, W.boost - dt * 0.05);
    const sunHigh = W.sun.vis ? N4.clamp((500 - W.sun.y) / 450, 0, 1) : 0;
    const heatTarget = N4.clamp(0.3 + sunHigh * 0.34 + (W.heatT > 0 ? 0.5 : 0) + W.boost * 0.5 - W.rain * 0.4 - W.cover * 0.15 - W.night * 0.4 - W.snow * 0.3, 0, 1);
    W.heat = N4.damp(W.heat, heatTarget, 0.4, dt);

    // 光
    const mul = [255, 255, 255];
    const tint = (c, amt) => {
      if (amt <= 0.001) return;
      for (let i = 0; i < 3; i++) mul[i] *= N4.lerp(1, c[i] / 255, amt);
    };
    tint([255, 244, 228], N4.sstep(0.86, 0.9, p) * (1 - N4.sstep(0.98, 1, p)) + (p < 0.04 ? 1 - p / 0.04 : 0) * 0.6);
    tint([255, 238, 210], N4.bell(0.25, 0.38, 0.47, p) * 0.8);
    tint([255, 192, 165], W.sunset);
    tint([232, 205, 220], W.dawn);
    tint([112, 124, 188], W.night);
    tint([208, 218, 232], W.rain * 0.85);
    tint([232, 236, 242], W.cover * (1 - W.rain) * 0.8);
    tint([255, 242, 220], N4.clamp(W.heat - 0.6, 0, 0.4) * 1.5);
    W.mul = mul;
    W.shadow.a = W.sun.vis * (1 - W.night) * (1 - W.rain * 0.75) * (1 - W.cover * 0.55);
    W.shadow.dx = N4.clamp(-(W.sun.x - 820) / 700, -1, 1);

    // 活動量
    W.actHist.push(W.activity);
    if (W.actHist.length > 600) W.actHist.shift();
    W.actRate = (W.activity - W.actHist[0]) / M.max(1, W.actHist.length / 60);
    // 花・木・道が育つ
    const bloom = N4.clamp((W.time / 260) * 0.45 + (W.activity / 80) * 0.55, 0, 1);
    W.bloom = M.max(W.bloom, bloom);
    const spots = N4.scene.flowerSpots;
    const doneN = spots.filter((s) => s.done).length;
    const want = (spots.length * (0.5 + 0.5 * W.bloom)) | 0;
    W.flowerT = (W.flowerT || 0) - dt;
    if (doneN < want && W.flowerT < 0) { N4.scene.bloomNext(); W.flowerT = 0.8; }
    const pathWant = (W.path.length * (0.72 + 0.28 * N4.clamp(W.bloom * 1.6, 0, 1))) | 0;
    W.pathT = (W.pathT || 0) - dt;
    if (W.pathT < 0) {
      W.pathT = 1.2;
      let placed = 0;
      for (const s of W.path) if (s.p && N4.pieces.list.indexOf(s.p) >= 0 && s.p.path) placed++;
      if (placed < pathWant) {
        const s = W.path.find((s) => !s.p || (N4.pieces.list.indexOf(s.p) < 0 && !s.p.path && s.t < 1));
        if (s && !s.p) placeMallow(s, true);
      }
    }

    // 雨：キャンディの色が流れる／雪のあと：砂糖水がたれる
    if (W.rain > 0.5 && M.random() < dt * 0.4) N4.house.candyBleed();
    if (W.snowT <= 0 && W.heat > 0.45 && M.random() < dt * 0.15) {
      if (N4.house.tiles.some((t) => t.sugar > 0.3)) N4.house.sugarDrip();
    }

    // できごと（遊ぶほど早くすすむ）
    W.dirClock += dt * (1 + N4.clamp(W.actRate / 2, 0, 0.8));
    if (W.dirClock >= W.unlockAt && N4.ui.lockedKinds().length) {
      if (canRun('visitor') && !N4.creatures.visitors.length && runEvent('visitor')) W.unlockAt = W.dirClock + 40;
      else W.unlockAt = W.dirClock + 3;
    }
    if (W.nextIdx < SCRIPT.length) {
      if (W.dirClock >= SCRIPT[W.nextIdx][0]) {
        if (runEvent(SCRIPT[W.nextIdx][1]) || W.dirClock > SCRIPT[W.nextIdx][0] + 25) W.nextIdx++;
      }
    } else {
      W.nextRandom -= dt * (1 + N4.clamp(W.actRate / 3, 0, 0.6));
      if (W.nextRandom <= 0) {
        let tries = 0;
        while (tries++ < 8) {
          const tot = RANDOM.reduce((s, r) => s + r[1], 0);
          let r = M.random() * tot;
          let pick = RANDOM[0][0];
          for (const e of RANDOM) { r -= e[1]; if (r <= 0) { pick = e[0]; break; } }
          if (W.lastEvents.slice(-2).indexOf(pick) >= 0) continue;
          if (runEvent(pick)) break;
        }
        W.nextRandom = 13 + M.random() * 12;
      }
    }

    // 環境音
    let localRain = 0;
    for (const c of N4.scene.clouds) if (c.rain) localRain = 1;
    N4.audio.loop('rain', M.max(W.rain, localRain * 0.6) * 0.05, 'bandpass', 2500, 0.6);
    N4.audio.loop('wind', W.wind > 0.2 ? W.wind * 0.04 : 0, 'lowpass', 500, 0.7);
    if (W.night < 0.3 && W.rain < 0.3 && M.random() < dt * 0.06) N4.audio.chirp(N4.rand(200, 1400));
    if (W.night > 0.6 && M.random() < dt * 0.5) N4.audio.musicNote(N4.randi(0, 8), 0.8);
  };

  // 光の色をかぶせる
  W.applyLight = function (x) {
    const V = N4.view;
    const m = W.mul;
    if (m[0] < 254 || m[1] < 254 || m[2] < 254) {
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = `rgb(${m[0] | 0},${m[1] | 0},${m[2] | 0})`;
      x.fillRect(V.x0 - 10, V.y0 - 10, V.x1 - V.x0 + 20, V.y1 - V.y0 + 20);
      x.globalCompositeOperation = 'source-over';
    }
    if (W.sunset > 0.02) {
      const g = x.createLinearGradient(0, 250, 0, 800);
      g.addColorStop(0, 'rgba(255,170,120,0)');
      g.addColorStop(0.5, `rgba(255,170,130,${0.22 * W.sunset})`);
      g.addColorStop(1, 'rgba(255,170,130,0)');
      x.fillStyle = g;
      x.fillRect(V.x0, 250, V.x1 - V.x0, 550);
    }
    if (W.heat > 0.7) {
      const s = W.sun;
      const g = x.createRadialGradient(s.x, s.y, 20, s.x, s.y, 700);
      g.addColorStop(0, `rgba(255,240,190,${(W.heat - 0.7) * 0.8})`);
      g.addColorStop(1, 'rgba(255,240,190,0)');
      x.fillStyle = g;
      x.fillRect(V.x0, V.y0, V.x1 - V.x0, V.y1 - V.y0);
    }
  };
})();
