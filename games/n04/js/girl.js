// 住人：ジンジャーちゃん（クッキーの女の子）。表情と身ぶりで気持ちを伝える
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math, TAU = N4.TAU, PI = M.PI;

  const C = { cookie: '#cf884a', cookieL: '#e0a466', edge: '#9c5b28', icing: '#fffaf2', dress: '#f6a6bd', dressD: '#e285a3', cheek: '#f48c9a', eye: '#3e2213', bow: '#f27fa0' };

  // 反応の定義：表情・身ぶり・長さ・優先度・声
  const R = {
    joy: ['joy', 'jump', 1.8, 3, 'joy'],
    love: ['love', 'cheeks', 2.0, 4, 'love'],
    yum: ['yum', 'cheeks', 2.0, 4, 'yum'],
    yuck: ['yuck', 'shake', 1.6, 4, 'worried'],
    surprise: ['surprise', 'startle', 1.1, 3, 'surprise'],
    angry: ['angry', 'stomp', 2.0, 4, 'angry'],
    sad: ['sad', 'droop', 2.6, 4, 'sad'],
    scared: ['scared', 'cover', 1.8, 5, 'scared'],
    proud: ['proud', 'hips', 1.8, 3, 'proud'],
    giggle: ['giggle', 'squirm', 1.4, 3, 'giggle'],
    dizzy: ['dizzy', 'wobble', 2.2, 5, 'dizzy'],
    wave: ['smile', 'wave', 1.5, 2, 'wave'],
    worried: ['worried', 'hands', 1.8, 2, 'worried'],
    hot: ['hot', 'fan', 2.2, 2, 'worried'],
    cold: ['cold', 'shiver', 2.0, 2, 'cold'],
    point: ['joy', 'point', 2.2, 3, 'joy'],
    catch: ['joy', 'reach', 2.0, 2, 'joy'],
    sleepy: ['sleepy', 'yawn', 2.0, 2, 'sleepy'],
    grumpy: ['grumpy', 'stomp', 2.0, 5, 'angry'],
    clap: ['joy', 'clap', 1.6, 3, 'joy'],
    shoo: ['angry', 'shoo', 1.6, 3, 'angry'],
    hum: ['smile', 'sway', 2.0, 1, 'hum'],
    stretch: ['happy', 'reach', 1.8, 2, 'joy'],
  };

  const G = (N4.girl = {
    x: 700, y: 1000, z: 0, vz: 0, k: 1,
    face: 1, walkT: 0, moving: false, speed: 115,
    task: null, taskT: 0, idleT: 2,
    react: null, reactT: 0, reactPri: 0, reactAge: 0,
    expr: 'smile', gesture: 'idle',
    look: [0, 0], lookT: [0, 0], blinkT: 2, blink: 0,
    inside: false, ix: -120, iy: -30, peek: null,
    held: false, onRoof: null, carry: null, umbrella: 0, umbrellaT: 0,
    mood: 0.3, recentBites: [], tickles: 0, tickleT: 0,
    lastRepair: 0, sleeping: false, cooldown: {}, chew: 0, squash: 0, squashV: 0,
    repaired: new Set(),
  });

  G.init = function () {
    G.x = 720;
    G.y = 1000;
    N4.bus.on('bite', onBite);
    N4.bus.on('break', (e) => {
      if (!e.house) return;
      if (e.where === 'roof') G.doReact('scared', e);
      else if (e.where === 'door') G.doReact('angry', e);
      else G.doReact(N4.house.damage() > 0.4 ? 'sad' : 'surprise', e);
      G.mood -= 0.08;
    });
    N4.bus.on('knock', (e) => {
      if (e.roof) {
        if (!G.inside && M.abs(G.x - N4.house.C.x) < 520) G.doReact('scared', e);
        else G.doReact('surprise', e);
        G.mood -= 0.03;
        return;
      }
      // 扉をノック
      if (G.inside) {
        if (G.sleeping) { G.sleeping = false; G.doReact('grumpy', e); }
        G.setTask({ type: 'comeOut', greet: true });
      } else {
        G.setTask({ type: 'toDoor', then: 'inside', look: true });
        G.doReact('surprise', e);
      }
    });
    N4.bus.on('peek', (e) => {
      if (G.inside) {
        G.peek = { hx: e.hx[0], hy: e.hx[1], t: 3 };
        G.doReact('giggle', e);
      }
    });
    N4.bus.on('tilefall', (e) => {
      if (!G.inside && M.abs(e.x - G.x) < 180) {
        G.vz = 380;
        G.doReact('surprise', e);
      }
    });
    N4.bus.on('attach', (e) => {
      if (e.byChar) return;
      G.lookAt(e.x, e.y);
      if (e.where === 'patch') G.doReact('love', e);
      else if (e.where === 'stack') G.doReact(N4.house.stack.length > 4 ? 'surprise' : 'clap', e);
      else if (e.where === 'roof') G.doReact('proud', e);
      else G.doReact(N4.house.matRatio > 1.05 ? 'proud' : 'clap', e);
      G.mood += 0.12;
      if (G.react === 'surprise') setTimeout(() => G.doReact('joy'), 900);
    });
    N4.bus.on('topple', (e) => { G.doReact('surprise', e); setTimeout(() => G.doReact('giggle'), 1000); });
    N4.bus.on('pillarbreak', (e) => { G.doReact('sad', e); G.mood -= 0.1; });
    N4.bus.on('lick', (e) => { if (M.random() < 0.6) G.doReact('giggle', e); });
    N4.bus.on('sun', (e) => { G.doReact(N4.world.heat > 0.6 ? 'hot' : 'joy', e); });
    N4.bus.on('cloudcall', (e) => { G.doReact('surprise', e); G.umbrellaT = 8; });
    N4.bus.on('tree', (e) => { if (M.abs(e.x - G.x) < 400 && M.random() < 0.5) G.doReact('hum', e); });
    N4.bus.on('weather', (e) => {
      if (e.kind === 'rain') { G.doReact('surprise'); G.umbrellaT = 30; setTimeout(() => G.doReact('joy'), 1300); }
      if (e.kind === 'rainbow') { G.umbrellaT = 0; G.lookAt(820, 300); G.doReact('point'); }
      if (e.kind === 'snow') { G.doReact('catch'); setTimeout(() => G.doReact('cold'), 5000); }
      if (e.kind === 'heat') G.doReact('hot');
      if (e.kind === 'wind') G.doReact('surprise');
      if (e.kind === 'night') { G.doReact('sleepy'); setTimeout(() => G.setTask({ type: 'toDoor', then: 'sleep' }), 2000); }
      if (e.kind === 'morning') { G.sleeping = false; G.setTask({ type: 'comeOut', stretch: true }); }
      if (e.kind === 'visitor') { G.lookAt(e.x, e.y); G.doReact('wave'); }
      if (e.kind === 'unlock') { setTimeout(() => G.doReact('joy'), 600); }
      if (e.kind === 'balloon') { G.lookAt(e.x, e.y); G.doReact('point'); }
    });
    N4.bus.on('birdpeck', (e) => {
      if (G.inside || G.held || G.onRoof) return;
      if (G.cooldown.shoo > N4.time) return;
      G.cooldown.shoo = N4.time + 8;
      G.setTask({ type: 'shoo', x: e.x, y: e.y });
    });
    N4.bus.on('pupplay', (e) => { if (M.random() < 0.5) G.doReact('giggle', e); });
  };

  function onBite(e) {
    const t = N4.time;
    if (!e.house) {
      // 地面のおかしを食べた
      if (!G.inside && M.abs(e.x - G.x) < 260 && M.abs(e.y - G.y) < 200 && e.consumed) G.doReact(M.random() < 0.5 ? 'clap' : 'giggle', e);
      return;
    }
    G.recentBites = G.recentBites.filter((v) => t - v < 6);
    G.recentBites.push(t);
    G.lookAt(e.x, e.y);
    if (G.inside) {
      if (G.sleeping) {
        G.sleeping = false;
        G.doReact('grumpy', e);
      }
      if (e.hole && e.hx) {
        G.peek = { hx: e.hx[0], hy: e.hx[1], t: 3.5 };
        if (!G.sleeping) G.doReact('surprise', e);
        setTimeout(() => G.doReact('giggle'), 1100);
      }
      return;
    }
    const n = G.recentBites.length;
    const fixedByMe = e.p && e.p.byGirl && t - e.p.byGirl < 40;
    G.mood -= 0.04;
    if (fixedByMe) G.doReact('angry', e);
    else if (n >= 4) G.doReact('angry', e);
    else if (N4.house.damage() > 0.42) G.doReact('sad', e);
    else if (n === 1) G.doReact('surprise', e);
    else G.doReact('worried', e);
  }

  G.lookAt = function (x, y) {
    G.lookT = [N4.clamp((x - G.x) / 300, -1, 1), N4.clamp((y - (G.y - 110)) / 300, -1, 1)];
    G.lookHold = 2;
  };

  G.doReact = function (kind, e) {
    const d = R[kind];
    if (!d) return false;
    if (G.reactT > 0 && d[3] < G.reactPri && G.reactAge < 0.6) return false;
    if (G.cooldown['r_' + kind] > N4.time && G.react === kind) return false;
    G.react = kind;
    G.reactT = d[2];
    G.reactPri = d[3];
    G.reactAge = 0;
    G.expr = d[0];
    G.gesture = d[1];
    G.cooldown['r_' + kind] = N4.time + 0.8;
    if (e && e.x !== undefined) G.lookAt(e.x, e.y);
    const vx = G.inside ? 0 : 1;
    N4.audio.voice(d[4], G.x);
    // 記号
    let hx = G.x, hy = G.y - G.z - 150 * G.k;
    if (G.inside && G.peek) { const s = N4.house.toScreen(G.peek.hx, G.peek.hy - 40); hx = s[0]; hy = s[1]; }
    const ex = (kind2, n, o) => { if (!G.inside || G.peek) for (let i = 0; i < n; i++) N4.fx.emote(kind2, hx + (M.random() - 0.5) * 50, hy + M.random() * 10, Object.assign({ follow: G.inside ? null : G, fx: (M.random() - 0.5) * 50 * G.k, fy: -150 * G.k }, o)); };
    switch (kind) {
      case 'joy': case 'clap': case 'point': ex('spark', 3, { s: 9 }); break;
      case 'love': ex('heart', 3, { s: 10, life: 1.8 }); break;
      case 'yum': ex('heart', 1, { s: 9 }); ex('spark', 2, { s: 7 }); break;
      case 'surprise': ex('burst', 1, { s: 14, vy: -10, life: 0.9 }); break;
      case 'angry': case 'grumpy': ex('steam', 2, { s: 10, vy: -30 }); break;
      case 'sad': break;
      case 'scared': ex('sweat', 2, { s: 8, vy: 10, g: 80 }); break;
      case 'giggle': case 'hum': ex('note', 2, { s: 10 }); break;
      case 'proud': ex('spark', 4, { s: 10 }); break;
      case 'dizzy': break;
      case 'hot': ex('sweat', 2, { s: 8, vy: 20, g: 80 }); break;
      case 'worried': ex('sweat', 1, { s: 7, vy: 10, g: 60 }); break;
      case 'yuck': ex('swirl', 1, { s: 10 }); break;
    }
    if (kind === 'joy' || kind === 'clap' || kind === 'proud' || kind === 'love' || kind === 'yum') G.mood = M.min(1, G.mood + 0.08);
    if (kind === 'sad' || kind === 'angry') G.mood = M.max(-1, G.mood - 0.05);
    return true;
  };

  // ---------- 行動 ----------
  G.setTask = function (t) {
    if (G.held) return;
    G.task = t;
    G.taskT = 0;
  };
  function walkTo(tx, ty, dt, sp) {
    const dx = tx - G.x, dy = ty - G.y;
    const d = M.hypot(dx, dy * 1.4);
    if (d < 6) { G.moving = false; return true; }
    const s = (sp || G.speed) * G.k * dt;
    G.x += (dx / d) * M.min(s, d);
    G.y += ((dy / d) * M.min(s, d)) / 1.4;
    G.face = dx > 0 ? 1 : -1;
    G.moving = true;
    return false;
  }
  function clampPos() {
    const V = N4.view;
    G.x = N4.clamp(G.x, V.x0 + 60, V.x1 - 60);
    G.y = N4.clamp(G.y, N4.house.baselineY(G.x) + 22, V.y1 - 50);
    if (!G.held) N4.ui.pushOut(G, 30);
  }
  function randomSpot() {
    const V = N4.view;
    for (let i = 0; i < 20; i++) {
      const x = N4.lerp(M.max(V.x0 + 120, 380), M.min(V.x1 - 120, 1480), M.random());
      const y = N4.house.baselineY(x) + 40 + M.random() * 240;
      if (N4.ui.inBox(x, y, 40)) continue;
      return [x, M.min(y, V.y1 - 60)];
    }
    return [800, 1020];
  }

  G.update = function (dt) {
    const W = N4.world;
    G.k = N4.depthK(G.y) * 1.12;
    // 表情の戻り
    if (G.reactT > 0) {
      G.reactT -= dt;
      G.reactAge += dt;
      if (G.reactT <= 0) { G.react = null; G.reactPri = 0; }
    }
    if (!G.react) {
      const base = G.sleeping ? 'sleep' : W.night > 0.6 ? 'sleepy' : G.mood > 0.25 ? 'happy' : G.mood < -0.3 ? 'sadIdle' : 'smile';
      G.expr = base;
      G.gesture = G.moving ? 'walk' : G.umbrella > 0.5 ? 'umbrella' : G.sleeping ? 'sleep' : 'idle';
    }
    // 気分は家の状態へもどっていく
    const target = N4.clamp((N4.house.matRatio - 0.75) * 1.5, -0.6, 0.7);
    G.mood = N4.damp(G.mood, target, 0.05, dt);
    // まばたき
    G.blinkT -= dt;
    if (G.blinkT < 0) { G.blink = 0.15; G.blinkT = 2 + M.random() * 3; }
    G.blink = M.max(0, G.blink - dt);
    if (G.lookHold > 0) G.lookHold -= dt;
    else G.lookT = [M.sin(N4.time * 0.3) * 0.3, 0.1];
    G.look[0] = N4.damp(G.look[0], G.lookT[0], 6, dt);
    G.look[1] = N4.damp(G.look[1], G.lookT[1], 6, dt);
    G.squashV += (-G.squash * 160 - G.squashV * 10) * dt;
    G.squash += G.squashV * dt;
    G.chew += dt;
    // かさ
    if (G.umbrellaT > 0) G.umbrellaT -= dt;
    const wantUmb = (W.rain > 0.2 || G.umbrellaT > 0) && !G.inside && !G.held;
    G.umbrella = N4.damp(G.umbrella, wantUmb ? 1 : 0, 4, dt);
    G.tickleT -= dt;
    if (G.tickleT < 0) G.tickles = 0;

    if (G.held) return;
    // 屋根の上
    if (G.onRoof) {
      G.onRoof.t -= dt;
      const s = N4.house.toScreen(G.onRoof.hx, G.onRoof.hy);
      G.x = s[0];
      G.y = s[1];
      G.z = 0;
      if (G.onRoof.t < 0) {
        // すべり台みたいにすべりおりる
        const gy = N4.house.baselineY(G.x) + 50;
        G.z = gy - G.y;
        G.y = gy;
        G.vz = 100;
        G.onRoof = null;
        G.doReact('joy');
        N4.audio.whoosh(G.x);
      }
      return;
    }
    // ジャンプ・落下
    if (G.z > 0 || G.vz) {
      G.vz -= 1600 * dt;
      G.z += G.vz * dt;
      if (G.z <= 0) {
        const imp = -G.vz;
        G.z = 0;
        G.vz = 0;
        G.squashV -= M.min(8, imp * 0.01);
        if (imp > 900) { G.doReact('dizzy'); N4.audio.thud(G.x, 1); N4.fx.dust(G.x, G.y, 6); }
        else if (imp > 450) { N4.audio.thud(G.x, 0.6); N4.fx.dust(G.x, G.y, 3); }
      }
    }
    // 身ぶりのジャンプ
    if (G.react && (G.gesture === 'jump' || G.gesture === 'clap') && G.z === 0 && G.reactAge > 0.1 && G.reactAge < G.reactT + G.reactAge - 0.4 && !G.inside) {
      if (M.random() < dt * 6) G.vz = 300;
    }
    if (G.react && G.gesture === 'startle' && G.reactAge < 0.05 && G.z === 0 && !G.inside) G.vz = 260;
    if (G.inside) { insideUpdate(dt); return; }

    // 行動
    G.taskT += dt;
    const t = G.task;
    const reacting = G.react && G.reactPri >= 3 && G.gesture !== 'walk';
    if (reacting && !(t && t.type === 'shoo')) { G.moving = false; clampPos(); return; }
    if (!t) {
      G.moving = false;
      G.idleT -= dt;
      if (G.idleT < 0) chooseTask();
    } else {
      runTask(t, dt);
    }
    clampPos();
  };

  function chooseTask() {
    const W = N4.world;
    G.idleT = 2 + M.random() * 4;
    if (W.night > 0.7) { G.setTask({ type: 'toDoor', then: 'sleep' }); return; }
    // チョコだまりをなめに行く
    const ch = N4.fx.liquidChoco();
    if (ch.length && M.random() < 0.4) { G.setTask({ type: 'lick', pd: N4.pick(ch) }); return; }
    // 落ちたパーツを拾って直す（ときどき）
    if (N4.time - G.lastRepair > 16 && N4.house.damage() > 0.05) {
      const cand = N4.pieces.list.filter((p) => !p.held && p.rest && !p.path && !p.remove && p.r > 14 && p.kind !== 'cane' && !p.planted && !p.claimed);
      if (cand.length) {
        cand.sort((a, b) => M.hypot(a.x - G.x, a.y - G.y) - M.hypot(b.x - G.x, b.y - G.y));
        const p = cand[0];
        p.claimed = true;
        G.setTask({ type: 'repair', p });
        return;
      }
      if (N4.house.missingTiles().length && N4.time - G.lastRepair > 22) { G.setTask({ type: 'bake' }); return; }
    }
    const r = M.random();
    if (r < 0.14) { G.setTask({ type: 'toDoor', then: 'inside' }); return; }
    if (r < 0.3 && N4.fx.crumbCount() > 10) {
      const c = N4.fx.nearestCrumb(G.x, G.y, 500);
      if (c) { c.taken = true; G.setTask({ type: 'crumb', c }); return; }
    }
    if (r < 0.42) { G.setTask({ type: 'hum' }); return; }
    const s = randomSpot();
    G.setTask({ type: 'walk', x: s[0], y: s[1] });
  }

  function runTask(t, dt) {
    switch (t.type) {
      case 'walk':
        if (walkTo(t.x, t.y, dt) || G.taskT > 8) G.task = null;
        break;
      case 'hum':
        G.moving = false;
        if (G.taskT < 0.1) G.doReact('hum');
        if (G.taskT > 2.2) G.task = null;
        break;
      case 'crumb':
        if (!t.c || N4.fx.crumbList.indexOf(t.c) < 0) { G.task = null; break; }
        if (walkTo(t.c.x + 12, t.c.y + 6, dt) || G.taskT > 8) {
          N4.fx.eatCrumb(t.c);
          G.doReact('yum');
          N4.audio.crunch(G.x, 0.4);
          G.task = null;
        }
        break;
      case 'lick':
        if (N4.fx.puddles.indexOf(t.pd) < 0) { G.task = null; break; }
        if (walkTo(t.pd.x + t.pd.r + 14, t.pd.y + 4, dt) || G.taskT > 8) {
          G.doReact('yum');
          t.pd.rT *= 0.6;
          N4.audio.lick(G.x);
          G.task = null;
        }
        break;
      case 'repair': {
        const p = t.p;
        if (!t.got) {
          if (p.remove || p.held || N4.pieces.list.indexOf(p) < 0) { G.task = null; p.claimed = false; break; }
          if (walkTo(p.x + 16, p.y + 8, dt) || G.taskT > 10) {
            if (M.hypot(p.x - G.x, p.y - G.y) > 60) { G.task = null; p.claimed = false; break; }
            t.got = true;
            G.carry = p;
            N4.house.removeFrom(N4.pieces.list, p);
            p.claimed = false;
            G.taskT = 0;
            t.spot = N4.house.repairSpot();
            N4.audio.tick(G.x, 'soft');
          }
        } else {
          const sp = t.spot.s;
          const tx = sp[0], ty = N4.house.baselineY(sp[0]) + 26;
          if (walkTo(tx, ty, dt) || G.taskT > 10) {
            // 手をのばしてぺたっ
            const pc = G.carry;
            G.carry = null;
            pc.held = null;
            let ok;
            if (t.spot.type === 'roof') ok = N4.house.tryAttach(pc, sp[0], sp[1], true);
            else ok = N4.house.tryAttach(pc, sp[0] + (M.random() - 0.5) * 20, sp[1], true);
            if (!ok) N4.pieces.launch(pc, G.x, G.y - 60, G.y + 10, 0, 0, 0);
            else pc.byGirl = N4.time;
            G.lastRepair = N4.time;
            G.doReact('proud');
            G.task = null;
          }
        }
        break;
      }
      case 'bake': {
        // 家に入って新しいおかしを持ってくる
        if (!t.stage) {
          const d = N4.house.doorScreen();
          if (walkTo(d[0], d[1] + 22, dt) || G.taskT > 10) {
            t.stage = 1;
            G.taskT = 0;
            G.goInside(2.5);
            G.task = t;
          }
        }
        break;
      }
      case 'toDoor': {
        const d = N4.house.doorScreen();
        if (walkTo(d[0], d[1] + 22, dt) || G.taskT > 10) {
          if (t.then === 'sleep') {
            G.goInside(999);
            G.sleeping = true;
          } else if (t.then === 'inside') G.goInside(5 + M.random() * 6);
          G.task = null;
        }
        break;
      }
      case 'shoo': {
        const tx = N4.clamp(t.x, 420, 1450), ty = N4.house.baselineY(tx) + 40;
        if (G.taskT < 0.1) G.doReact('shoo');
        if (walkTo(tx, ty, dt, 190) || G.taskT > 4) {
          G.doReact('shoo');
          N4.bus.emit('shoo', { x: G.x, y: G.y });
          G.task = null;
        }
        break;
      }
      case 'comeOut':
        G.task = null;
        break;
      default:
        G.task = null;
    }
  }

  G.goInside = function (dur) {
    G.inside = true;
    G.insideT = dur;
    G.peek = null;
    N4.house.door.openT = 1;
    G.ix = -128;
    G.iy = -28;
    setTimeout(() => { N4.house.door.openT = 0.86; }, 700);
  };
  G.comeOut = function () {
    G.inside = false;
    G.sleeping = false;
    G.peek = null;
    const d = N4.house.doorScreen();
    G.x = d[0];
    G.y = d[1] + 24;
    N4.house.door.openT = 1;
    setTimeout(() => { N4.house.door.openT = 0.86; }, 700);
    // おかしを焼いてきた
    if (G.task && G.task.type === 'bake') {
      const kind = N4.pick(['gum', 'disc', 'gum']);
      const p = new N4.Piece(kind, {});
      G.carry = p;
      G.task = { type: 'repair', p, got: true, spot: N4.house.repairSpot() };
      G.taskT = 0;
      G.doReact('joy');
    }
  };
  function insideUpdate(dt) {
    G.moving = false;
    if (G.task && G.task.type === 'comeOut') {
      G.comeOut();
      if (G.task && G.task.greet) G.doReact('wave');
      if (G.task && G.task.stretch) G.doReact('stretch');
      G.task = null;
      return;
    }
    if (G.peek) {
      G.peek.t -= dt;
      if (G.peek.t < 0) G.peek = null;
    }
    if (!G.sleeping) G.insideT -= dt;
    if (G.insideT < 0 && !G.peek) {
      G.comeOut();
      return;
    }
    // 中でうろうろ（穴からときどき見える）
    if (!G.peek && M.random() < dt * 0.3) {
      const H = N4.house;
      const f = N4.pick(H.faceList);
      if (f.holes.length && M.random() < 0.6) {
        const h = N4.pick(f.holes);
        const l = f.toLocal(h.x, h.y);
        G.peek = { hx: l[0], hy: l[1], t: 2 + M.random() * 2 };
      }
    }
  }

  // つかまれた
  G.hitTest = function (px, py) {
    if (G.inside) {
      if (G.peek) {
        const s = N4.house.toScreen(G.peek.hx, G.peek.hy);
        if (N4.dist(px, py, s[0], s[1]) < 45) return handler(true);
      }
      return null;
    }
    const k = G.k;
    const cx = G.x, cy = G.y - G.z - 70 * k;
    if (M.abs(px - cx) < 42 * k && M.abs(py - cy) < 80 * k) return handler(false);
    return null;
  };
  function handler(peeking) {
    return {
      kind: 'girl',
      tap(px, py) {
        G.tickles++;
        G.tickleT = 2.5;
        G.squashV += 6;
        if (G.tickles >= 4) { G.doReact('dizzy'); G.tickles = 0; }
        else G.doReact('giggle');
        N4.world.activity += 1;
      },
      dragStart(px, py) {
        if (peeking) { G.comeOut(); }
        G.held = true;
        G.task = null;
        if (G.carry) { N4.pieces.launch(G.carry, G.x, G.y - 80, G.y + 10, 0, 0, 0); G.carry = null; }
        G.onRoof = null;
        G.doReact('surprise');
        N4.audio.voice('surprise', px);
      },
      dragMove(px, py) {
        G.x = px;
        G.y = py + 70;
        G.z = 0;
        G.heldT = (G.heldT || 0) + 1 / 60;
        if (G.heldT > 1.2 && !G.react) G.doReact(py < 500 ? 'scared' : 'joy');
      },
      dragEnd(px, py, vx, vy) {
        G.held = false;
        G.heldT = 0;
        // 屋根に置いた
        const l = N4.house.toLocal(px, py + 60);
        if (N4.house.inRoofPoly(l[0], l[1])) {
          G.onRoof = { hx: l[0], hy: l[1], t: 7 + M.random() * 5 };
          G.doReact('joy');
          N4.audio.petta(px);
          N4.world.activity += 2;
          return;
        }
        const gy = py + 70 >= 700 ? M.max(py + 70, N4.house.baselineY(px) + 24) : N4.house.baselineY(px) + 60 + M.random() * 100;
        G.z = M.max(0, gy - (py + 70));
        G.y = gy;
        G.vz = -vy * 0.2;
        if (G.z < 40) G.doReact('joy');
      },
    };
  }

  // 何かをもらう
  G.feed = function (p, px, py) {
    if (G.inside || G.held) return false;
    const k = G.k;
    if (M.abs(px - G.x) > 60 * k || py < G.y - G.z - 170 * k || py > G.y + 20) return false;
    p.remove = true;
    N4.house.removeFrom(N4.pieces.list, p);
    N4.world.activity += 3;
    if (p.kind === 'heart') { G.doReact('love'); N4.fx.sparkles(G.x, G.y - 120, 8, '#ffc0d0'); }
    else if (p.wet > 0.6 && (p.mat === 'cookie')) G.doReact('yuck');
    else if (p.coat > 0.3 || p.kind === 'choco') { G.doReact('yum'); setTimeout(() => G.doReact('love'), 1700); }
    else if (p.kind === 'star') { G.doReact('joy'); N4.fx.sparkles(G.x, G.y - 120, 10, '#fff2a0'); }
    else if (p.mat === 'candy' && p.kind !== 'cane') { G.doReact('yum'); N4.audio.crunch(G.x, 0.5); }
    else G.doReact('yum');
    G.mood = M.min(1, G.mood + 0.2);
    G.recentBites = [];
    N4.audio.crunch(G.x, 0.5, p.mat === 'soft');
    N4.bus.emit('fed', { who: 'girl', p });
    return true;
  };

  // ---------- 描画 ----------
  function pose() {
    const t = N4.time;
    const P = { armL: 0.35, armR: 0.35, legL: 0, legR: 0, bob: 0, lean: 0, tilt: 0, sq: 0, shake: 0 };
    const g = G.gesture;
    const a = G.reactAge;
    if (G.moving) {
      const w = t * 9;
      P.legL = M.sin(w) * 0.45;
      P.legR = -M.sin(w) * 0.45;
      P.armL = 0.4 - M.sin(w) * 0.35;
      P.armR = 0.4 + M.sin(w) * 0.35;
      P.bob = -M.abs(M.sin(w)) * 4;
    } else {
      P.bob = M.sin(t * 2) * 1.2;
      P.armL = 0.32 + M.sin(t * 1.6) * 0.04;
      P.armR = 0.32 - M.sin(t * 1.6) * 0.04;
      P.tilt = M.sin(t * 0.7) * 0.04;
    }
    switch (g) {
      case 'jump': P.armL = 2.5 + M.sin(t * 14) * 0.3; P.armR = 2.5 - M.sin(t * 14) * 0.3; P.legL = -0.3; P.legR = 0.3; break;
      case 'clap': {
        const c = M.abs(M.sin(t * 12));
        P.armL = 3.6 - c * 0.5; P.armR = 3.6 - c * 0.5; P.tilt = M.sin(t * 6) * 0.08; break;
      }
      case 'cheeks': P.armL = 3.35; P.armR = 3.35; P.tilt = M.sin(t * 5) * 0.12; P.bob += M.sin(t * 10) * 1.5; break;
      case 'shake': P.armL = 0.6; P.armR = 0.6; P.tilt = M.sin(t * 18) * 0.15; break;
      case 'startle': P.armL = 2.4; P.armR = 2.4; P.legL = -0.25; P.legR = 0.25; P.lean = -0.08 * G.face; break;
      case 'stomp': {
        const s = M.sin(t * 14);
        P.legL = s > 0 ? -0.5 * s : 0; P.legR = s < 0 ? 0.5 * s : 0;
        P.armL = 0.15 + M.abs(s) * 0.1; P.armR = 0.15 + M.abs(s) * 0.1;
        P.bob = -M.abs(s) * 5; P.shake = 1.5; P.sq = M.abs(s) * 0.04; break;
      }
      case 'droop': P.armL = 0.05; P.armR = 0.05; P.tilt = 0.25 + M.sin(t * 1.5) * 0.05; P.bob = 3; P.sq = 0.05; break;
      case 'cover': P.armL = 3.75; P.armR = 3.75; P.sq = 0.16; P.shake = 1.6; P.legL = -0.25; P.legR = 0.25; break;
      case 'hips': P.armL = 0.95; P.armR = 0.95; P.handsIn = true; P.tilt = -0.12; P.bob = -2; break;
      case 'squirm': P.armL = 1.2 + M.sin(t * 16) * 0.5; P.armR = 1.2 - M.sin(t * 16) * 0.5; P.lean = M.sin(t * 12) * 0.1; P.bob = -M.abs(M.sin(t * 12)) * 4; break;
      case 'wobble': P.lean = M.sin(t * 5) * 0.2; P.armL = 1.3 + M.sin(t * 5) * 0.3; P.armR = 1.3 - M.sin(t * 5) * 0.3; P.tilt = M.sin(t * 5 + 1) * 0.15; break;
      case 'wave': P.armR = 2.8 + M.sin(t * 12) * 0.35; P.armL = 0.3; P.tilt = 0.08; break;
      case 'hands': P.armL = 3.7; P.armR = 3.7; P.tilt = M.sin(t * 3) * 0.06; break;
      case 'fan': P.armR = 3.0 + M.sin(t * 20) * 0.3; P.armL = 0.3; P.tilt = -0.05; break;
      case 'shiver': P.armL = 3.9; P.armR = 3.9; P.shake = 1.2; P.sq = 0.05; break;
      case 'point': P.armR = 2.4; P.armL = 0.3; P.tilt = -0.1; P.lean = -0.04; break;
      case 'reach': P.armL = 2.8 + M.sin(t * 6) * 0.15; P.armR = 2.8 - M.sin(t * 6) * 0.15; P.tilt = -0.12; P.bob = -3; break;
      case 'yawn': P.armL = 2.7; P.armR = 2.7; P.tilt = -0.1; break;
      case 'shoo': P.armL = 2.0 + M.sin(t * 18) * 0.7; P.armR = 2.0 - M.sin(t * 18) * 0.7; break;
      case 'sway': P.lean = M.sin(t * 4) * 0.08; P.armL = 0.6 + M.sin(t * 4) * 0.3; P.armR = 0.6 - M.sin(t * 4) * 0.3; P.bob = -M.abs(M.sin(t * 4)) * 3; break;
      case 'sleep': P.tilt = 0.18; P.armL = 0.15; P.armR = 0.15; P.bob = M.sin(t * 1.2) * 1.5; break;
      case 'umbrella': P.armR = 2.75; break;
    }
    if (G.umbrella > 0.5 && g !== 'wave' && g !== 'point' && g !== 'fan') P.armR = N4.lerp(P.armR, 2.75, G.umbrella);
    if (G.carry) { P.armL = 2.9; P.armR = 2.9; }
    if (G.held) {
      P.legL = M.sin(t * 14) * 0.6; P.legR = -M.sin(t * 14) * 0.6;
      P.armL = 2.6 + M.sin(t * 10) * 0.3; P.armR = 2.6 - M.sin(t * 10) * 0.3;
    }
    if (G.onRoof) { P.legL = -0.9; P.legR = 0.9; P.armR = 2.8 + M.sin(t * 10) * 0.3; P.sq = 0.1; }
    P.sq += G.squash * 0.15;
    return P;
  }

  function limb(x, x1, y1, ang, len, w, side, isLeg) {
    const dx = M.sin(ang) * side, dy = M.cos(ang);
    const x2 = x1 + dx * len, y2 = y1 + dy * len;
    x.lineCap = 'round';
    x.strokeStyle = C.edge;
    x.lineWidth = w + 3;
    x.beginPath();
    x.moveTo(x1, y1);
    x.lineTo(x2, y2);
    x.stroke();
    x.strokeStyle = C.cookie;
    x.lineWidth = w;
    x.beginPath();
    x.moveTo(x1, y1);
    x.lineTo(x2, y2);
    x.stroke();
    // アイシングの線
    const ix = x1 + dx * len * 0.72, iy = y1 + dy * len * 0.72;
    const px = -dy * w * 0.42, py = dx * w * 0.42;
    x.strokeStyle = C.icing;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(ix - px, iy - py);
    x.lineTo(ix - px * 0.3 + dx * 2, iy - py * 0.3 + dy * 2);
    x.lineTo(ix + px * 0.3, iy + py * 0.3);
    x.lineTo(ix + px + dx * 2, iy + py + dy * 2);
    x.stroke();
    return [x2, y2];
  }

  function drawFace(x, expr, P) {
    const t = N4.time;
    const lx = G.look[0] * 3, ly = G.look[1] * 2;
    const ey = -110 + ly, exL = -10 + lx, exR = 10 + lx;
    const blink = G.blink > 0;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    // ほっぺ
    const puff = expr === 'angry' || expr === 'grumpy';
    x.fillStyle = puff ? 'rgba(240,100,110,0.75)' : `rgba(244,140,154,${expr === 'love' || expr === 'joy' || expr === 'giggle' ? 0.75 : 0.5})`;
    const cr = puff ? 7.5 + M.sin(t * 10) * 0.5 : 5.5;
    x.beginPath();
    x.arc(-17 + lx * 0.5, -99, cr, 0, TAU);
    x.arc(17 + lx * 0.5, -99, cr, 0, TAU);
    x.fill();
    // 目
    x.fillStyle = C.eye;
    x.strokeStyle = C.eye;
    x.lineWidth = 2.6;
    const dot = (cx, cy, r) => {
      x.fillStyle = C.eye;
      x.beginPath();
      x.ellipse(cx, cy, r * 0.85, r, 0, 0, TAU);
      x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(cx - r * 0.3, cy - r * 0.35, r * 0.35, 0, TAU);
      x.fill();
    };
    const arcUp = (cx, cy) => { x.beginPath(); x.arc(cx, cy + 2, 4.5, PI + 0.4, -0.4); x.stroke(); };
    const arcDown = (cx, cy) => { x.beginPath(); x.arc(cx, cy - 2, 4.5, 0.4, PI - 0.4); x.stroke(); };
    switch (blink && expr !== 'surprise' && expr !== 'dizzy' ? 'closed' : expr) {
      case 'joy': case 'happy': case 'giggle': case 'proud': case 'love':
        arcUp(exL, ey); arcUp(exR, ey);
        if (expr === 'love') {
          x.fillStyle = '#f36f98';
          for (const ex of [exL, exR]) { x.save(); x.translate(ex, ey - 6); x.beginPath(); N4.art.heartPath(x, 3.2, 0); x.fill(); x.restore(); }
        }
        break;
      case 'yum': arcUp(exL, ey); arcUp(exR, ey); break;
      case 'closed': case 'sleep': arcDown(exL, ey); arcDown(exR, ey); break;
      case 'sleepy':
        x.beginPath(); x.moveTo(exL - 4, ey); x.lineTo(exL + 4, ey); x.moveTo(exR - 4, ey); x.lineTo(exR + 4, ey); x.stroke();
        break;
      case 'surprise': dot(exL, ey - 1, 5.5); dot(exR, ey - 1, 5.5); break;
      case 'scared': case 'yuck':
        x.beginPath();
        x.moveTo(exL - 4, ey - 3); x.lineTo(exL + 2, ey); x.lineTo(exL - 4, ey + 3);
        x.moveTo(exR + 4, ey - 3); x.lineTo(exR - 2, ey); x.lineTo(exR + 4, ey + 3);
        x.stroke();
        break;
      case 'dizzy':
        for (const ex of [exL, exR]) {
          x.beginPath();
          for (let i = 0; i < 16; i++) {
            const a = i * 0.7 + t * 8, r = i * 0.32;
            const px = ex + M.cos(a) * r, py = ey + M.sin(a) * r;
            i ? x.lineTo(px, py) : x.moveTo(px, py);
          }
          x.stroke();
        }
        break;
      case 'sad': case 'sadIdle':
        dot(exL, ey + 1, 3.8); dot(exR, ey + 1, 3.8);
        break;
      default:
        dot(exL, ey, 3.9); dot(exR, ey, 3.9);
    }
    // まゆ（アイシング）
    x.strokeStyle = C.icing;
    x.lineWidth = 2.4;
    x.beginPath();
    if (expr === 'angry' || expr === 'grumpy') {
      x.moveTo(exL - 6, ey - 11); x.lineTo(exL + 4, ey - 7);
      x.moveTo(exR + 6, ey - 11); x.lineTo(exR - 4, ey - 7);
    } else if (expr === 'sad' || expr === 'sadIdle' || expr === 'worried' || expr === 'scared' || expr === 'cold') {
      x.moveTo(exL - 6, ey - 7); x.lineTo(exL + 4, ey - 11);
      x.moveTo(exR + 6, ey - 7); x.lineTo(exR - 4, ey - 11);
    } else if (expr === 'surprise') {
      x.moveTo(exL - 5, ey - 12); x.quadraticCurveTo(exL, ey - 15, exL + 5, ey - 12);
      x.moveTo(exR - 5, ey - 12); x.quadraticCurveTo(exR, ey - 15, exR + 5, ey - 12);
    }
    x.stroke();
    // 口
    const my = -94 + ly * 0.5, mx = lx * 0.6;
    x.strokeStyle = '#7a2e22';
    x.fillStyle = '#7a2e22';
    x.lineWidth = 2.4;
    switch (expr) {
      case 'joy': case 'giggle':
        x.beginPath();
        x.moveTo(mx - 7, my - 1);
        x.quadraticCurveTo(mx, my + 11, mx + 7, my - 1);
        x.closePath();
        x.fill();
        x.fillStyle = '#f58aa0';
        x.beginPath();
        x.arc(mx, my + 4, 3, 0, PI);
        x.fill();
        break;
      case 'love': case 'happy': case 'proud': case 'smile':
        x.beginPath(); x.arc(mx, my - 3, 6, 0.35, PI - 0.35); x.stroke();
        break;
      case 'yum': {
        const o = M.abs(M.sin(G.chew * 10));
        x.beginPath(); x.ellipse(mx, my, 5, 1.5 + o * 3, 0, 0, TAU); x.fill();
        if (o < 0.3) { x.fillStyle = '#f58aa0'; x.beginPath(); x.arc(mx + 4, my + 2, 2.5, 0, TAU); x.fill(); }
        break;
      }
      case 'surprise': case 'sleepy':
        x.beginPath(); x.ellipse(mx, my + 1, expr === 'sleepy' && G.gesture === 'yawn' ? 5 : 3.5, expr === 'sleepy' && G.gesture === 'yawn' ? 6 : 4.5, 0, 0, TAU); x.fill();
        break;
      case 'angry': case 'grumpy':
        x.beginPath(); x.moveTo(mx - 6, my + 2); x.quadraticCurveTo(mx, my - 3, mx + 6, my + 2); x.stroke();
        break;
      case 'sad': case 'sadIdle':
        x.beginPath(); x.arc(mx, my + 6, 6, PI + 0.5, -0.5); x.stroke();
        break;
      case 'scared': case 'worried': case 'cold': case 'yuck':
        x.beginPath();
        x.moveTo(mx - 7, my + 1);
        for (let i = 1; i <= 4; i++) x.lineTo(mx - 7 + i * 3.5, my + (i % 2 ? -2 : 1.5));
        x.stroke();
        if (expr === 'yuck') { x.fillStyle = '#f58aa0'; x.beginPath(); x.ellipse(mx + 2, my + 5, 3, 4, 0.2, 0, TAU); x.fill(); }
        break;
      case 'hot':
        x.beginPath(); x.arc(mx, my, 4, 0, PI); x.fill();
        x.fillStyle = '#f58aa0'; x.beginPath(); x.ellipse(mx, my + 4, 2.5, 3.5, 0, 0, TAU); x.fill();
        break;
      case 'dizzy':
        x.beginPath(); x.moveTo(mx - 6, my); x.quadraticCurveTo(mx - 3, my - 4, mx, my); x.quadraticCurveTo(mx + 3, my + 4, mx + 6, my); x.stroke();
        break;
      case 'sleep':
        x.beginPath(); x.ellipse(mx, my + 1, 2.5, 2, 0, 0, TAU); x.fill();
        break;
      default:
        x.beginPath(); x.arc(mx, my - 3, 6, 0.35, PI - 0.35); x.stroke();
    }
    // なみだ
    if ((expr === 'sad' && G.reactAge > 0.2) && M.random() < 0.08) {
      N4.fx.emote('tear', G.x + (M.random() < 0.5 ? -12 : 12) * G.k, G.y - G.z - 100 * G.k, { vy: 30, g: 200, s: 5, life: 0.8 });
    }
  }

  function drawUmbrella(x, hx, hy, a) {
    x.save();
    x.globalAlpha = a;
    x.translate(hx, hy);
    x.strokeStyle = '#8a6a52';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(0, -64);
    x.stroke();
    x.translate(0, -64);
    // ぺろぺろキャンディのかさ
    x.fillStyle = '#fdf6f2';
    x.beginPath();
    x.arc(0, 0, 50, PI, 0);
    x.quadraticCurveTo(38, 8, 25, 2);
    x.quadraticCurveTo(12, 9, 0, 2);
    x.quadraticCurveTo(-12, 9, -25, 2);
    x.quadraticCurveTo(-38, 8, -50, 0);
    x.fill();
    x.save();
    x.clip();
    x.strokeStyle = '#f39ab5';
    x.lineWidth = 9;
    x.beginPath();
    for (let i = 0; i <= 60; i++) {
      const tt = i / 60, aa = tt * TAU * 2, rr = tt * 52;
      const px = M.cos(aa) * rr, py = M.sin(aa) * rr;
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke();
    x.restore();
    x.strokeStyle = 'rgba(200,120,150,0.6)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(0, 0, 50, PI, 0);
    x.stroke();
    x.restore();
  }

  function drawBody(x, P, expr) {
    const t = N4.time;
    const sh = P.shake ? M.sin(t * 50) * P.shake : 0;
    x.translate(sh, P.bob);
    x.rotate(P.lean);
    x.scale(1 + P.sq, 1 - P.sq);
    // 脚
    limb(x, -10, -36, P.legL, 30, 15, -1, true);
    limb(x, 10, -36, P.legR, 30, 15, 1, true);
    // 腕（後ろ側）
    const handsIn = P.handsIn;
    // 体（ドレス）
    x.fillStyle = C.cookie;
    x.beginPath();
    N4.rr(x, -16, -86, 32, 50, 12);
    x.fill();
    x.fillStyle = C.dress;
    x.strokeStyle = C.dressD;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(-14, -84);
    x.quadraticCurveTo(0, -90, 14, -84);
    x.lineTo(27, -36);
    for (let i = 0; i <= 6; i++) {
      const px = 27 - (54 * i) / 6;
      x.quadraticCurveTo(px + 4.5, -28, px, -34);
    }
    x.lineTo(-14, -84);
    x.closePath();
    x.fill();
    x.stroke();
    x.fillStyle = C.icing;
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      x.arc(-20 + i * 8, -40, 1.7, 0, TAU);
      x.fill();
    }
    // ボタン（グミ）
    const bc = ['#a6d27c', '#f5d46b'];
    for (let i = 0; i < 2; i++) {
      x.fillStyle = bc[i];
      x.beginPath();
      x.arc(0, -72 + i * 13, 3.6, 0, TAU);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,0.6)';
      x.beginPath();
      x.arc(-1, -73 + i * 13, 1.2, 0, TAU);
      x.fill();
    }
    // 腕
    let hl, hr;
    if (handsIn) {
      hl = limb(x, -16, -76, 0.95, 22, 13, -1);
      hr = limb(x, 16, -76, 0.95, 22, 13, 1);
      x.strokeStyle = C.cookie;
      x.lineWidth = 13;
      x.beginPath();
      x.moveTo(hl[0], hl[1]); x.lineTo(-17, -50);
      x.moveTo(hr[0], hr[1]); x.lineTo(17, -50);
      x.stroke();
    } else {
      hl = limb(x, -16, -76, P.armL, 29, 13, -1);
      hr = limb(x, 16, -76, P.armR, 29, 13, 1);
    }
    // 頭
    x.save();
    x.translate(0, -86);
    x.rotate(P.tilt);
    x.translate(0, 86);
    x.fillStyle = C.edge;
    x.beginPath();
    x.arc(0, -108, 29.5, 0, TAU);
    x.fill();
    const hg = x.createRadialGradient(-8, -118, 4, 0, -108, 30);
    hg.addColorStop(0, C.cookieL);
    hg.addColorStop(1, C.cookie);
    x.fillStyle = hg;
    x.beginPath();
    x.arc(0, -108, 28, 0, TAU);
    x.fill();
    // アイシングのふち
    x.strokeStyle = C.icing;
    x.lineWidth = 2;
    x.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      const r = 23.5 + M.sin(i * 1.0 * PI) * 1.2;
      const px = M.cos(a) * r, py = -108 + M.sin(a) * r;
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke();
    // 髪（アイシングのくるくる）
    x.strokeStyle = C.icing;
    x.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      x.beginPath();
      x.arc(s * 13, -128, 5, s > 0 ? PI : 0, s > 0 ? PI * 2.6 : -PI * 1.6, s < 0);
      x.stroke();
    }
    drawFace(x, expr, P);
    // リボン
    x.save();
    x.translate(15, -134);
    x.rotate(0.3);
    x.fillStyle = C.bow;
    x.beginPath();
    x.moveTo(0, 0); x.quadraticCurveTo(-14, -12, -16, 2); x.quadraticCurveTo(-10, 8, 0, 0);
    x.moveTo(0, 0); x.quadraticCurveTo(14, -12, 16, 2); x.quadraticCurveTo(10, 8, 0, 0);
    x.fill();
    x.fillStyle = '#e45f86';
    x.beginPath();
    x.arc(0, 0, 4, 0, TAU);
    x.fill();
    x.restore();
    if (G.sleeping || expr === 'sleep') {
      // ナイトキャップ
      x.fillStyle = '#a9c8f0';
      x.beginPath();
      x.moveTo(-24, -122); x.quadraticCurveTo(0, -150, 24, -122); x.quadraticCurveTo(30, -150, 38, -140);
      x.closePath();
      x.fill();
    }
    x.restore();
    return { hl, hr };
  }

  G.drawAt = function (x, px, py, k, alpha) {
    const P = pose();
    x.save();
    x.translate(px, py);
    x.scale(k, k);
    if (alpha !== undefined) x.globalAlpha = alpha;
    const hands = drawBody(x, P, G.expr);
    if (G.umbrella > 0.05) drawUmbrella(x, hands.hr[0], hands.hr[1], G.umbrella);
    if (G.carry) {
      const p = G.carry;
      p.draw(x, 0, -158, 0, 0.8, 0.8);
    }
    x.restore();
  };

  G.draw = function (x) {
    if (G.inside) return;
    const k = G.k;
    // 影
    const sh = N4.world.shadow;
    if (!G.onRoof) {
      x.fillStyle = `rgba(60,70,30,${0.25 * sh.a + 0.05})`;
      x.beginPath();
      x.ellipse(G.x + sh.dx * 8, G.y + 2, 28 * k * N4.clamp(1 - G.z / 500, 0.4, 1), 8 * k, 0, 0, TAU);
      x.fill();
    }
    G.drawAt(x, G.x, G.y - G.z, k);
    if (G.sleeping) { /* 外では寝ない */ }
  };
  // 家の中（house の座標系）
  G.drawInside = function (x) {
    let hx = G.ix, hy = G.iy;
    if (G.peek) {
      hx = G.peek.hx;
      hy = G.peek.hy + 108;
    }
    G.drawAt(x, hx, hy, 1);
    if (G.sleeping && M.random() < 0.02) {
      const s = N4.house.doorScreen();
      N4.fx.emote('bubble', s[0] + (M.random() - 0.5) * 30, s[1] - 120, { vy: -25, s: 7, life: 2.2 });
    }
  };
  G.isFront = () => !G.inside;
})();
