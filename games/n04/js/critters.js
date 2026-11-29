// 生き物：マシュマロ犬・小鳥・蝶々・お客さん・ほたる・ふうせん
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math, TAU = N4.TAU, PI = M.PI;

  const CR = (N4.creatures = { birds: [], flies: [], visitors: [], fireflies: [], balloons: [], stars: [] });

  // =========================================================
  // マシュマロ犬
  // =========================================================
  const D = (N4.pup = {
    x: 600, y: 1060, z: 0, vz: 0, face: 1, moving: false, walkT: 0,
    mode: 'follow', modeT: 0, target: null, wag: 2, ear: 0, eyes: 'open', tongue: 0,
    react: null, reactT: 0, held: false, sleeping: false, taps: 0, tapT: 0, chomp: 0, spin: 0, wet: 0, k: 1,
  });

  D.doReact = function (kind) {
    D.react = kind;
    D.reactT = { happy: 1.6, excited: 1.8, scared: 1.8, sad: 2, yum: 1.6, roll: 2.2, yuck: 1.4, bark: 1.2, shake: 1.2 }[kind] || 1.5;
    switch (kind) {
      case 'happy': N4.audio.woof(D.x, 'happy'); N4.fx.emote('heart', D.x, D.y - 70, { s: 8 }); break;
      case 'excited': N4.audio.woof(D.x); D.vz = 300; break;
      case 'scared': N4.audio.woof(D.x, 'whine'); N4.fx.emote('sweat', D.x + 10, D.y - 70, { s: 7, g: 80, vy: 10 }); break;
      case 'sad': N4.audio.woof(D.x, 'whine'); break;
      case 'yum': N4.fx.emote('spark', D.x, D.y - 70, { s: 7 }); break;
      case 'roll': N4.audio.woof(D.x, 'happy'); N4.fx.emote('note', D.x, D.y - 60, { s: 9 }); break;
      case 'yuck': N4.fx.emote('swirl', D.x, D.y - 70, { s: 8 }); break;
      case 'bark': N4.audio.woof(D.x); break;
      case 'shake': N4.audio.poof(D.x); break;
    }
  };

  D.update = function (dt) {
    const W = N4.world, G = N4.girl;
    D.k = N4.depthK(D.y) * 1.12;
    if (D.reactT > 0) { D.reactT -= dt; if (D.reactT <= 0) D.react = null; }
    D.tapT -= dt;
    if (D.tapT < 0) D.taps = 0;
    D.chomp = M.max(0, D.chomp - dt);
    D.spin = N4.damp(D.spin, 0, 3, dt);
    // 気分 → しっぽ・耳
    const happy = D.react === 'happy' || D.react === 'excited' || D.react === 'roll' || D.react === 'yum' || D.mode === 'chase';
    const sad = D.react === 'scared' || D.react === 'sad';
    D.wag = N4.damp(D.wag, happy ? 18 : sad ? 0.5 : D.sleeping ? 0.3 : 4, 4, dt);
    D.ear = N4.damp(D.ear, sad ? 1 : happy ? -0.4 : 0, 6, dt);
    D.tongue = N4.damp(D.tongue, happy || W.heat > 0.6 ? 1 : 0, 4, dt);
    if (D.held) return;
    if (D.z > 0 || D.vz) {
      D.vz -= 1500 * dt;
      D.z += D.vz * dt;
      if (D.z <= 0) { D.z = 0; D.vz = 0; }
    }
    // ぬれたらぶるぶる
    if (W.rain < 0.1 && D.wet > 0.5 && M.random() < dt * 0.5) {
      D.wet = 0;
      D.doReact('shake');
      for (let i = 0; i < 10; i++) N4.fx.parts.push({ t: 'powder', x: D.x, y: D.y - 30, vx: (M.random() - 0.5) * 200, vy: -60 - M.random() * 80, life: 0, max: 0.6, s: 2 });
    }
    if (W.rain > 0.3) D.wet = 1;
    D.modeT += dt;
    // 夜は扉の前で眠る
    if (W.night > 0.75 && !D.react) {
      const d = N4.house.doorScreen();
      if (walk(d[0] + 70, d[1] + 40, dt, 90)) { D.sleeping = true; D.face = -1; }
      return;
    }
    D.sleeping = false;
    if (D.react === 'roll' || D.react === 'shake') { D.moving = false; return; }
    switch (D.mode) {
      case 'follow': {
        const tx = G.inside ? N4.house.doorScreen()[0] + 90 : G.x + (G.face > 0 ? -80 : 80), ty = G.inside ? N4.house.doorScreen()[1] + 50 : G.y + 12;
        if (M.hypot(tx - D.x, ty - D.y) > 60) walk(tx, ty, dt, 130);
        else D.moving = false;
        if (D.modeT > 3) pickMode();
        break;
      }
      case 'crumb': {
        const c = D.target;
        if (!c || N4.fx.crumbList.indexOf(c) < 0) { D.mode = 'follow'; break; }
        if (walk(c.x - 24 * D.face, c.y + 2, dt, 140)) {
          N4.fx.eatCrumb(c);
          D.chomp = 0.5;
          N4.audio.crunch(D.x, 0.3);
          if (M.random() < 0.4) D.doReact('yum');
          const n = N4.fx.nearestCrumb(D.x, D.y, 160);
          if (n && M.random() < 0.7) { n.taken = true; D.target = n; }
          else D.mode = 'follow';
          D.modeT = 0;
        }
        if (D.modeT > 8) D.mode = 'follow';
        break;
      }
      case 'chase': {
        const b = D.target;
        if (!b || b.mode !== 'ground') { D.mode = 'follow'; D.doReact('excited'); break; }
        if (walk(b.x, b.y, dt, 230)) D.mode = 'follow';
        if (M.random() < dt * 2) N4.audio.woof(D.x);
        if (M.hypot(b.x - D.x, b.y - D.y) < 110) { b.startle(); D.mode = 'follow'; D.doReact('excited'); }
        break;
      }
      case 'butterfly': {
        const f = D.target;
        if (!f || CR.flies.indexOf(f) < 0) { D.mode = 'follow'; break; }
        walk(f.x, N4.clamp(f.y + 80, 700, 1150), dt, 160);
        if (M.random() < dt * 1.5) D.vz = 260;
        if (D.modeT > 5) { D.mode = 'follow'; D.doReact('happy'); }
        break;
      }
      case 'sniff': {
        const pd = D.target;
        if (!pd || N4.fx.puddles.indexOf(pd) < 0) { D.mode = 'follow'; break; }
        if (walk(pd.x - pd.r - 26, pd.y, dt, 120)) { D.doReact('yuck'); D.mode = 'follow'; D.modeT = 0; }
        break;
      }
      case 'wander':
        if (walk(D.target[0], D.target[1], dt, 110) || D.modeT > 6) D.mode = 'follow';
        break;
      case 'comfort': {
        if (walk(G.x + 40, G.y + 10, dt, 160)) { D.doReact('sad'); D.mode = 'follow'; D.modeT = 0; N4.bus.emit('pupplay', { x: D.x, y: D.y }); }
        break;
      }
    }
    clamp();
  };
  function pickMode() {
    D.modeT = 0;
    const G = N4.girl;
    const b = CR.birds.find((b) => b.mode === 'ground' && M.hypot(b.x - D.x, b.y - D.y) < 420);
    if (b && M.random() < 0.6) { D.mode = 'chase'; D.target = b; D.doReact('bark'); return; }
    if (G.react === 'sad' && M.random() < 0.7) { D.mode = 'comfort'; return; }
    const c = N4.fx.nearestCrumb(D.x, D.y, 420);
    if (c && M.random() < 0.6) { c.taken = true; D.mode = 'crumb'; D.target = c; return; }
    const ch = N4.fx.liquidChoco();
    if (ch.length && M.random() < 0.3) { D.mode = 'sniff'; D.target = N4.pick(ch); return; }
    if (CR.flies.length && M.random() < 0.25) { D.mode = 'butterfly'; D.target = N4.pick(CR.flies); return; }
    if (M.random() < 0.4) { D.mode = 'wander'; D.target = [500 + M.random() * 900, 960 + M.random() * 180]; return; }
    D.mode = 'follow';
  }
  function walk(tx, ty, dt, sp) {
    const dx = tx - D.x, dy = ty - D.y;
    const d = M.hypot(dx, dy * 1.4);
    if (d < 8) { D.moving = false; return true; }
    const s = sp * D.k * dt;
    D.x += (dx / d) * M.min(s, d);
    D.y += ((dy / d) * M.min(s, d)) / 1.4;
    if (M.abs(dx) > 4) D.face = dx > 0 ? 1 : -1;
    D.moving = true;
    D.walkT += dt * sp * 0.08;
    return false;
  }
  function clamp() {
    const V = N4.view;
    D.x = N4.clamp(D.x, V.x0 + 50, V.x1 - 50);
    D.y = N4.clamp(D.y, N4.house.baselineY(D.x) + 24, V.y1 - 40);
    N4.ui.pushOut(D, 30);
  }

  D.hitTest = function (px, py) {
    const k = D.k;
    if (M.abs(px - D.x) < 46 * k && py > D.y - D.z - 80 * k && py < D.y + 10) return {
      kind: 'pup',
      tap() {
        D.taps++;
        D.tapT = 2;
        D.sleeping = false;
        if (D.taps >= 3) { D.doReact('roll'); D.spin = 1; D.taps = 0; }
        else D.doReact('happy');
        D.vz = 200;
        N4.bus.emit('pupplay', { x: D.x, y: D.y });
        N4.world.activity += 1;
      },
      dragStart() { D.held = true; D.doReact('excited'); },
      dragMove(x, y) { D.x = x; D.y = y + 40; D.z = 0; },
      dragEnd(x, y) {
        D.held = false;
        const gy = y + 40 >= 700 ? M.max(y + 40, N4.house.baselineY(x) + 24) : N4.house.baselineY(x) + 60 + M.random() * 100;
        D.z = M.max(0, gy - (y + 40));
        D.y = gy;
        setTimeout(() => D.doReact(D.z > 200 ? 'scared' : 'shake'), 300);
      },
    };
    return null;
  };
  D.feed = function (p, px, py) {
    if (M.abs(px - D.x) > 60 * D.k || py < D.y - 100 * D.k || py > D.y + 30) return false;
    if (p.kind === 'choco' || p.coat > 0.3) { D.doReact('yuck'); return false; }
    p.remove = true;
    N4.house.removeFrom(N4.pieces.list, p);
    D.chomp = 1;
    D.doReact('yum');
    setTimeout(() => D.doReact('happy'), 900);
    N4.audio.crunch(D.x, 0.6);
    N4.world.activity += 2;
    N4.bus.emit('fed', { who: 'pup', p });
    return true;
  };

  D.draw = function (x) {
    const k = D.k, t = N4.time;
    const sh = N4.world.shadow;
    x.fillStyle = `rgba(60,70,30,${0.25 * sh.a + 0.05})`;
    x.beginPath();
    x.ellipse(D.x, D.y + 2, 34 * k, 8 * k, 0, 0, TAU);
    x.fill();
    x.save();
    x.translate(D.x, D.y - D.z);
    x.scale(k * D.face, k);
    if (D.react === 'roll') x.rotate(M.sin(t * 8) * 0.4);
    if (D.spin > 0.05) x.rotate(D.spin * TAU * 2);
    if (D.react === 'shake') x.translate(M.sin(t * 50) * 3, 0);
    const walkA = D.moving ? M.sin(D.walkT * 3) : 0;
    const bob = D.moving ? -M.abs(walkA) * 3 : M.sin(t * 2) * 1;
    const sleep = D.sleeping;
    x.translate(0, bob);
    // あし
    x.fillStyle = '#efe9e0';
    const legs = [[-20, 1], [-10, -1], [12, -1], [22, 1]];
    for (const l of legs) {
      const a = sleep ? 0 : walkA * l[1] * 5;
      x.beginPath();
      N4.rr(x, l[0] - 5 + a, -16, 10, 16, 5);
      x.fill();
    }
    // しっぽ
    x.save();
    x.translate(-30, -30);
    x.rotate(M.sin(t * D.wag) * 0.6 - 0.4);
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(-8, -6, 9, 0, TAU);
    x.fill();
    x.fillStyle = 'rgba(220,210,200,0.6)';
    x.beginPath();
    x.arc(-6, -3, 5, 0, TAU);
    x.fill();
    x.restore();
    // からだ（マシュマロ）
    const g = x.createLinearGradient(0, -50, 0, -12);
    g.addColorStop(0, '#fffdf8');
    g.addColorStop(1, '#e8dccb');
    x.fillStyle = g;
    x.beginPath();
    N4.rr(x, -34, sleep ? -40 : -50, 66, sleep ? 30 : 38, 16);
    x.fill();
    x.strokeStyle = 'rgba(190,180,165,0.5)';
    x.lineWidth = 1.5;
    x.stroke();
    // くびわ
    x.fillStyle = '#f37fa3';
    x.beginPath();
    N4.rr(x, 14, sleep ? -40 : -48, 9, sleep ? 16 : 22, 4);
    x.fill();
    x.fillStyle = '#f7d46b';
    x.beginPath();
    x.arc(21, sleep ? -26 : -28, 4, 0, TAU);
    x.fill();
    // あたま
    const hx = sleep ? 26 : 30, hy = sleep ? -34 : -58;
    x.save();
    x.translate(hx, hy);
    x.rotate(D.react === 'happy' ? M.sin(t * 8) * 0.15 : 0);
    x.fillStyle = '#ffffff';
    x.beginPath();
    N4.rr(x, -20, -18, 40, 36, 15);
    x.fill();
    x.stroke();
    // みみ
    for (const s of [-1, 1]) {
      x.save();
      x.translate(s * 14, -14);
      x.rotate(s * (0.4 + D.ear * 0.9) + M.sin(t * 6) * 0.05);
      x.fillStyle = '#ffffff';
      x.beginPath();
      x.ellipse(s * 4, 6, 7, 13, 0, 0, TAU);
      x.fill();
      x.fillStyle = '#f7b5c6';
      x.beginPath();
      x.ellipse(s * 4, 7, 4, 9, 0, 0, TAU);
      x.fill();
      x.restore();
    }
    // かお
    x.fillStyle = '#3a2418';
    x.strokeStyle = '#3a2418';
    x.lineWidth = 2.2;
    x.lineCap = 'round';
    const happy = D.react === 'happy' || D.react === 'roll' || D.react === 'yum';
    if (sleep || D.react === 'shake') {
      x.beginPath(); x.arc(-6, -2, 3.5, 0.3, PI - 0.3); x.moveTo(10, -2); x.arc(7, -2, 3.5, 0.3, PI - 0.3); x.stroke();
    } else if (happy) {
      x.beginPath(); x.arc(-6, 0, 3.5, PI + 0.3, -0.3); x.moveTo(10, 0); x.arc(7, 0, 3.5, PI + 0.3, -0.3); x.stroke();
    } else if (D.react === 'scared' || D.react === 'yuck') {
      x.beginPath(); x.moveTo(-9, -4); x.lineTo(-4, -1); x.lineTo(-9, 2); x.moveTo(10, -4); x.lineTo(5, -1); x.lineTo(10, 2); x.stroke();
    } else {
      x.beginPath(); x.arc(-6, -2, 3.2, 0, TAU); x.arc(7, -2, 3.2, 0, TAU); x.fill();
      x.fillStyle = '#fff';
      x.beginPath(); x.arc(-7, -3, 1.1, 0, TAU); x.arc(6, -3, 1.1, 0, TAU); x.fill();
    }
    x.fillStyle = '#4a2a1c';
    x.beginPath();
    x.ellipse(1, 6, 4, 3, 0, 0, TAU);
    x.fill();
    if (D.chomp > 0) {
      const o = M.abs(M.sin(t * 20));
      x.fillStyle = '#7a2e22';
      x.beginPath(); x.ellipse(1, 12, 4, 1 + o * 3, 0, 0, TAU); x.fill();
    } else if (D.tongue > 0.3 && !sleep) {
      x.fillStyle = '#f58aa0';
      x.beginPath(); x.ellipse(2, 13, 3.5, 4 * D.tongue, 0, 0, TAU); x.fill();
    }
    x.fillStyle = 'rgba(244,140,154,0.5)';
    x.beginPath(); x.arc(-13, 6, 4, 0, TAU); x.arc(15, 6, 4, 0, TAU); x.fill();
    x.restore();
    x.restore();
    if (sleep && M.random() < 0.015) N4.fx.emote('bubble', D.x + 30, D.y - 60, { vy: -20, s: 6, life: 2 });
  };

  // =========================================================
  // 小鳥
  // =========================================================
  const BIRD_COLS = [['#9ccbe8', '#7fb3d8', '#f6c88a'], ['#f4b5c5', '#e494aa', '#f6c88a'], ['#f6dc7e', '#e7c25a', '#f39a6a'], ['#a8dcc0', '#86c4a4', '#f6c88a'], ['#c9b5ec', '#a994d8', '#f6c88a']];
  class Bird {
    constructor(col) {
      this.col = col || N4.pick(BIRD_COLS);
      const V = N4.view;
      const fromLeft = M.random() < 0.5;
      this.x = fromLeft ? V.x0 - 40 : V.x1 + 40;
      this.y = 700 + M.random() * 200;
      this.z = 400 + M.random() * 250;
      this.mode = 'fly';
      this.face = fromLeft ? 1 : -1;
      this.flap = M.random() * TAU;
      this.t = 0;
      this.eaten = 0;
      this.hopT = 0;
      this.peckT = 0;
      this.react = null; this.reactT = 0;
      this.k = 1;
      this.chooseTarget();
    }
    chooseTarget() {
      const c = N4.fx.nearestCrumb(N4.lerp(this.x, 900, 0.5), 950, 1400, (c) => !c.bird);
      if (c && M.random() < 0.85) {
        c.bird = this;
        this.target = { type: 'ground', x: c.x + (M.random() - 0.5) * 50, y: c.y + 10, z: 0 };
        return;
      }
      this.choosePerch();
    }
    choosePerch() {
      const H = N4.house;
      const r = M.random();
      if (r < 0.45) {
        const tiles = H.tiles.filter((p) => !p.gone && !p.missing && p.row >= 2);
        if (tiles.length) {
          const p = N4.pick(tiles);
          this.target = { type: 'roof', tile: p };
          return;
        }
      }
      if (r < 0.75) {
        const t = N4.pick(N4.scene.trees.filter((t) => t.x > N4.view.x0 && t.x < N4.view.x1));
        if (t) { this.target = { type: 'tree', tree: t }; return; }
      }
      const pl = N4.pick(H.pillars);
      this.target = { type: 'pillar', pl };
    }
    targetPos() {
      const T = this.target;
      if (!T) return [this.x, this.y, this.z];
      if (T.type === 'ground') return [T.x, T.y, 0];
      if (T.type === 'roof') {
        const s = N4.house.toScreen(T.tile.lx, T.tile.ly - T.tile.r * 0.5);
        return [s[0], s[1] + 400, 400];
      }
      if (T.type === 'tree') {
        const tr = T.tree;
        const hy = tr.base + (tr.y - tr.base) * (0.85 + tr.grow * 0.15) - tr.r * tr.grow;
        return [tr.x, hy + 300, 300];
      }
      if (T.type === 'pillar') {
        const s = N4.house.toScreen(T.pl.hx - 20, T.pl.hy - T.pl.L - 10);
        return [s[0], s[1] + 300, 300];
      }
      if (T.type === 'leave') return [T.x, T.y, T.z];
      return [this.x, this.y, this.z];
    }
    startle() {
      if (this.mode === 'leave') return;
      this.react = 'surprise';
      this.reactT = 0.8;
      N4.audio.flutter(this.x);
      N4.audio.chirp(this.x, 'one');
      this.mode = 'fly';
      if (M.random() < 0.5) this.leave();
      else this.choosePerch();
    }
    leave() {
      this.mode = 'leave';
      const V = N4.view;
      this.target = { type: 'leave', x: M.random() < 0.5 ? V.x0 - 100 : V.x1 + 100, y: 700, z: 600 };
    }
    update(dt) {
      this.t += dt;
      this.k = N4.depthK(this.y) * 0.9;
      if (this.reactT > 0) { this.reactT -= dt; if (this.reactT <= 0) this.react = null; }
      const W = N4.world;
      if ((W.rain > 0.4 || W.night > 0.6) && this.mode !== 'leave') this.leave();
      if (this.mode === 'fly' || this.mode === 'leave') {
        this.flap += dt * 22;
        const tp = this.targetPos();
        const dx = tp[0] - this.x, dy = tp[1] - this.y, dz = tp[2] - this.z;
        const d = M.hypot(dx, dy, dz);
        const sp = 320;
        if (d < 10) {
          if (this.mode === 'leave') { this.dead = true; return; }
          this.x = tp[0]; this.y = tp[1]; this.z = tp[2];
          this.mode = this.target.type === 'ground' ? 'ground' : 'perch';
          this.t = 0;
          N4.audio.chirp(this.x);
          return;
        }
        this.x += (dx / d) * M.min(d, sp * dt);
        this.y += (dy / d) * M.min(d, sp * dt);
        this.z += (dz / d) * M.min(d, sp * dt) + M.sin(this.t * 8) * 0.6;
        if (M.abs(dx) > 3) this.face = dx > 0 ? 1 : -1;
        return;
      }
      this.flap = N4.damp(this.flap, 0, 5, dt);
      if (this.mode === 'ground') {
        // ぴょんぴょん・ついばむ
        this.hopT -= dt;
        if (this.z > 0 || this.vz) {
          this.vz -= 900 * dt;
          this.z = M.max(0, this.z + this.vz * dt);
          if (this.z === 0) this.vz = 0;
        }
        const c = N4.fx.nearestCrumb(this.x, this.y, 140);
        if (c) {
          const dx = c.x - this.x - this.face * 14, dy = c.y - this.y;
          if (M.hypot(dx, dy) > 12) {
            if (this.hopT < 0) {
              this.hopT = 0.25;
              this.vz = 140;
              this.x += N4.clamp(dx, -22, 22);
              this.y += N4.clamp(dy, -12, 12);
              this.face = dx > 0 ? 1 : -1;
            }
          } else {
            this.peckT += dt;
            if (this.peckT > 0.5) {
              this.peckT = 0;
              N4.fx.eatCrumb(c);
              this.eaten++;
              if (M.random() < 0.4) N4.audio.chirp(this.x, 'one');
              if (M.random() < 0.3) { this.react = 'happy'; this.reactT = 0.8; N4.fx.emote('note', this.x, this.y - 40, { s: 7 }); }
              // たねをおとす → 花がさく
              if (M.random() < 0.12) N4.scene.sprout(this.x + (M.random() - 0.5) * 60, this.y + 20 + M.random() * 30);
            }
          }
        } else if (this.t > 2) {
          if (M.random() < 0.5) { this.mode = 'fly'; this.choosePerch(); }
          else this.leave();
        }
        if (this.t > 25) this.leave();
        // 犬や人が近い
        const G = N4.girl;
        if ((M.hypot(G.x - this.x, G.y - this.y) < 70 && !G.inside) || M.hypot(D.x - this.x, D.y - this.y) < 60) this.startle();
        this.x = N4.clamp(this.x, N4.view.x0 + 20, N4.view.x1 - 20);
        this.y = N4.clamp(this.y, N4.house.baselineY(this.x) + 6, N4.view.y1 - 20);
      }
      if (this.mode === 'perch') {
        const tp = this.targetPos();
        this.x = tp[0]; this.y = tp[1]; this.z = tp[2];
        this.peckT += dt;
        if (this.target.type === 'roof') {
          const tile = this.target.tile;
          if (tile.gone || tile.missing || N4.house.tiles.indexOf(tile) < 0) { this.mode = 'fly'; this.chooseTarget(); return; }
          // 屋根をついばんで少しずつ欠ける
          if (this.peckT > 2.2) {
            this.peckT = 0;
            this.pecking = 0.4;
            tile.bites.push({ x: (M.random() - 0.5) * tile.r, y: -tile.r * 0.75, r: tile.r * 0.2 });
            tile.dirty = true;
            tile.wobV += 3;
            N4.audio.crackTick(this.x, 1);
            N4.fx.crumbs(this.x, this.y - this.z, this.z + 40, 2, tile.kind === 'gum' || tile.kind === 'disc' ? tile.color : N4.COL.cookie, 60, true);
            N4.bus.emit('birdpeck', { x: this.x, y: this.y - this.z, bird: this });
            if (tile.bites.length > 3) {
              N4.house.dropTile(tile);
              this.mode = 'fly';
              this.chooseTarget();
            }
          }
        }
        if (this.pecking > 0) this.pecking -= dt;
        if (this.t > 10 + M.random() * 10) {
          if (N4.fx.crumbCount() > 3 && M.random() < 0.6) { this.mode = 'fly'; this.chooseTarget(); }
          else this.leave();
        }
      }
    }
    draw(x) {
      const k = this.k, t = N4.time;
      const onGround = this.mode === 'ground';
      if (this.z < 300 && (onGround)) {
        x.fillStyle = 'rgba(60,70,30,0.18)';
        x.beginPath();
        x.ellipse(this.x, this.y + 1, 14 * k, 4 * k, 0, 0, TAU);
        x.fill();
      }
      x.save();
      x.translate(this.x, this.y - this.z);
      x.scale(k * this.face, k);
      const peck = (onGround && this.peckT > 0.25) || this.pecking > 0 ? 0.6 : 0;
      x.rotate(peck * 0.5);
      const c = this.col;
      // あし
      if (onGround || this.mode === 'perch') {
        x.strokeStyle = '#e39a5a';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(-3, -2); x.lineTo(-4, 4); x.moveTo(3, -2); x.lineTo(3, 4);
        x.stroke();
      }
      // しっぽ
      x.fillStyle = c[1];
      x.beginPath();
      x.moveTo(-12, -12); x.lineTo(-24, -18); x.lineTo(-22, -8); x.closePath();
      x.fill();
      // からだ
      x.fillStyle = c[0];
      x.beginPath();
      x.ellipse(0, -13, 14, 12, 0, 0, TAU);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,0.55)';
      x.beginPath();
      x.ellipse(3, -8, 9, 6, 0, 0, TAU);
      x.fill();
      // あたま
      x.fillStyle = c[0];
      x.beginPath();
      x.arc(10, -24, 9, 0, TAU);
      x.fill();
      // くちばし
      x.fillStyle = c[2];
      x.beginPath();
      x.moveTo(18, -26); x.lineTo(25, -23); x.lineTo(18, -20); x.closePath();
      x.fill();
      // め
      x.fillStyle = '#3a2418';
      if (this.react === 'happy') {
        x.strokeStyle = '#3a2418';
        x.lineWidth = 1.6;
        x.beginPath(); x.arc(12, -24, 2.4, PI + 0.3, -0.3); x.stroke();
      } else if (this.react === 'surprise') {
        x.beginPath(); x.arc(12, -25, 3, 0, TAU); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(11, -26, 1.1, 0, TAU); x.fill();
      } else {
        x.beginPath(); x.arc(12, -25, 2, 0, TAU); x.fill();
      }
      x.fillStyle = 'rgba(245,140,160,0.6)';
      x.beginPath(); x.arc(8, -20, 2.6, 0, TAU); x.fill();
      // つばさ
      const fl = M.sin(this.flap);
      x.fillStyle = c[1];
      x.save();
      x.translate(-2, -16);
      x.rotate(this.mode === 'fly' || this.mode === 'leave' ? -fl * 0.9 - 0.3 : 0.15);
      x.beginPath();
      x.ellipse(-4, 2, 10, 6, -0.3, 0, TAU);
      x.fill();
      x.restore();
      x.restore();
    }
    hit(px, py) {
      return M.hypot(px - this.x, py - (this.y - this.z - 15 * this.k)) < 30 * this.k;
    }
  }
  CR.Bird = Bird;
  CR.addBirds = function (n) {
    for (let i = 0; i < n; i++) if (CR.birds.length < 9) CR.birds.push(new Bird());
  };

  // =========================================================
  // 蝶々
  // =========================================================
  const FLY_COLS = [['#f7b7cf', '#fbe0ea'], ['#b7d8f5', '#e5f1fb'], ['#f8e08e', '#fdf3c8'], ['#cdb8f0', '#ede4fb'], ['#b9e3c4', '#e4f5e8']];
  class Fly {
    constructor() {
      const V = N4.view;
      this.col = N4.pick(FLY_COLS);
      this.x = M.random() < 0.5 ? V.x0 - 30 : V.x1 + 30;
      this.y = 500 + M.random() * 500;
      this.vx = 0; this.vy = 0;
      this.ph = M.random() * TAU;
      this.mode = 'fly';
      this.t = 0;
      this.restT = 0;
      this.tgt = null;
      this.s = 0.9 + M.random() * 0.4;
      this.pickTarget();
    }
    pickTarget() {
      const r = M.random();
      const H = N4.house;
      if (r < 0.35) {
        const tiles = H.tiles.filter((p) => !p.gone && !p.missing);
        if (tiles.length) { const p = N4.pick(tiles); const s = H.toScreen(p.lx, p.ly - 10); this.tgt = [s[0], s[1], 'land']; return; }
      }
      if (r < 0.7) {
        const sx = 300 + M.random() * 1100, sy = N4.house.baselineY(sx) + 40 + M.random() * 250;
        this.tgt = [sx, sy, 'land'];
        return;
      }
      this.tgt = [N4.view.x0 + M.random() * (N4.view.x1 - N4.view.x0), 350 + M.random() * 600, 'fly'];
    }
    update(dt) {
      this.t += dt;
      const W = N4.world;
      if ((W.rain > 0.3 || W.night > 0.5) && !this.leaving) {
        this.leaving = true;
        this.tgt = [M.random() < 0.5 ? N4.view.x0 - 80 : N4.view.x1 + 80, 300, 'leave'];
        this.mode = 'fly';
      }
      if (this.mode === 'rest') {
        this.ph += dt * 3;
        this.restT -= dt;
        if (this.restT < 0) {
          this.mode = 'fly';
          // 花粉をはこぶ → 花がふえる
          if (this.tgt && this.tgt[1] > 640 && M.random() < 0.35) N4.scene.sprout(this.x + (M.random() - 0.5) * 80, this.y + 10 + M.random() * 30);
          this.pickTarget();
        }
        return;
      }
      this.ph += dt * 16;
      let tx = this.tgt[0], ty = this.tgt[1];
      const fp = N4.ui.fingerPos();
      if (fp && !this.leaving && M.hypot(fp[0] - this.x, fp[1] - this.y) < 350) { tx = fp[0] + M.sin(this.t * 2) * 50; ty = fp[1] - 40 + M.cos(this.t * 2.5) * 30; }
      const dx = tx - this.x, dy = ty - this.y;
      const d = M.hypot(dx, dy);
      const sp = 110;
      this.vx = N4.damp(this.vx, (dx / (d + 1)) * sp + M.sin(this.t * 3.1) * 50 + W.wind * 120 * (W.windDir || 1), 2, dt);
      this.vy = N4.damp(this.vy, (dy / (d + 1)) * sp + M.cos(this.t * 4.3) * 60, 2, dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (d < 14) {
        if (this.tgt[2] === 'leave') { this.dead = true; return; }
        if (this.tgt[2] === 'land') { this.mode = 'rest'; this.restT = 2 + M.random() * 4; }
        else this.pickTarget();
      }
      if (this.t > 60 && !this.leaving && M.random() < dt * 0.02) { this.leaving = true; this.tgt = [N4.view.x1 + 80, 300, 'leave']; }
    }
    draw(x) {
      const s = this.s * N4.depthK(M.max(700, this.y));
      x.save();
      x.translate(this.x, this.y);
      x.scale(s, s);
      x.rotate(N4.clamp(this.vx * 0.002, -0.3, 0.3));
      const w = this.mode === 'rest' ? 0.35 + 0.65 * M.abs(M.sin(this.ph * 0.5)) : M.abs(M.sin(this.ph));
      for (const side of [-1, 1]) {
        x.save();
        x.scale(side * (0.2 + w * 0.8), 1);
        x.fillStyle = this.col[0];
        x.beginPath();
        x.ellipse(9, -7, 10, 8, -0.5, 0, TAU);
        x.fill();
        x.fillStyle = this.col[1];
        x.beginPath();
        x.ellipse(8, 6, 7, 6, 0.4, 0, TAU);
        x.fill();
        x.fillStyle = 'rgba(255,255,255,0.75)';
        x.beginPath();
        x.arc(10, -8, 2.5, 0, TAU);
        x.fill();
        x.restore();
      }
      x.strokeStyle = '#5a4a5a';
      x.lineWidth = 2.4;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(0, -8); x.lineTo(0, 9);
      x.stroke();
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(0, -8); x.quadraticCurveTo(-3, -16, -6, -17);
      x.moveTo(0, -8); x.quadraticCurveTo(3, -16, 6, -17);
      x.stroke();
      x.restore();
    }
    hit(px, py) { return M.hypot(px - this.x, py - this.y) < 34; }
  }
  CR.addFlies = function (n) {
    for (let i = 0; i < n; i++) if (CR.flies.length < 8) CR.flies.push(new Fly());
  };

  // =========================================================
  // お客さん（おみやげを持ってくる）
  // =========================================================
  const VIS = {
    bunny: { body: '#fbf8f4', dark: '#ece4da', ear: '#f7b5c6' },
    squirrel: { body: '#d79b62', dark: '#b97d48', ear: '#e8b788' },
    hedgehog: { body: '#efd6b3', dark: '#9a6b47', ear: '#e9c39a' },
    duck: { body: '#fbe58a', dark: '#f0c95a', ear: '#f39a5a' },
    lamb: { body: '#ffffff', dark: '#ece8e2', ear: '#e8d5c8' },
  };
  class Visitor {
    constructor(type, gift) {
      this.type = type;
      this.gift = gift; // { unlock: 'kind' } or { piece: Piece }
      const V = N4.view;
      this.x = V.x1 + 60;
      this.y = 905;
      this.face = -1;
      this.stage = 'in';
      this.t = 0;
      this.walkT = 0;
      this.react = null;
      this.reactT = 0;
      this.carry = gift.piece || new N4.Piece(gift.unlock || 'cookie', {});
      this.z = 0; this.vz = 0;
      this.k = 1;
      N4.audio.critter(this.x + 100);
      N4.bus.emit('weather', { kind: 'visitor', x: 300, y: 900 });
    }
    walk(tx, ty, dt, sp) {
      const dx = tx - this.x, dy = ty - this.y;
      const d = M.hypot(dx, dy);
      if (d < 6) { this.moving = false; return true; }
      this.x += (dx / d) * M.min(d, sp * dt);
      this.y += (dy / d) * M.min(d, sp * dt);
      this.face = dx > 0 ? 1 : -1;
      this.moving = true;
      this.walkT += dt;
      return false;
    }
    update(dt) {
      this.t += dt;
      this.k = N4.depthK(this.y) * 1.2;
      if (this.reactT > 0) { this.reactT -= dt; if (this.reactT <= 0) this.react = null; }
      if (this.z > 0 || this.vz) { this.vz -= 1400 * dt; this.z = M.max(0, this.z + this.vz * dt); if (!this.z) this.vz = 0; }
      switch (this.stage) {
        case 'in': {
          const tgt = this.gift.unlock ? N4.ui.slotPos(this.gift.unlock) : [N4.house.C.x - 200 + M.random() * 10, 1010];
          const tx = this.gift.unlock ? tgt[0] - 10 : tgt[0], ty = this.gift.unlock ? N4.ui.box.y - 26 : tgt[1];
          if (this.walk(tx, ty, dt, 110) || this.t > 14) { this.stage = 'give'; this.t = 0; this.vz = 260; }
          break;
        }
        case 'give':
          if (this.t > 0.4 && this.carry) {
            if (this.gift.unlock) {
              N4.ui.unlock(this.gift.unlock, this.x, this.y - 90);
            } else {
              const p = this.carry;
              // ときどき家にくっつけてくれる
              if (M.random() < 0.5 && N4.house.tryAttach(p, N4.house.C.x - 120 + M.random() * 300, 700 + M.random() * 120, true)) {
                /* つけた */
              } else N4.pieces.launch(p, this.x + 40, this.y - 60, this.y + 30, 60, 10, 120);
            }
            this.carry = null;
            this.react = 'happy';
            this.reactT = 1.5;
            N4.fx.emote('heart', this.x, this.y - 100 * this.k, { s: 9 });
            N4.audio.critter(this.x);
          }
          if (this.t > 1.8) { this.stage = 'visit'; this.t = 0; this.tx = 520 + M.random() * 560; this.ty = M.min(N4.house.baselineY(this.tx) + 60 + M.random() * 100, N4.ui.box.y - 40); }
          break;
        case 'visit':
          if (this.t > 14) { this.stage = 'out'; this.t = 0; break; }
          if (this.walk(this.tx, this.ty, dt, 90)) {
            this.moving = false;
            // くずをひとつ食べる
            if (!this.ate) {
              const c = N4.fx.nearestCrumb(this.x, this.y, 200);
              if (c) { N4.fx.eatCrumb(c); this.react = 'yum'; this.reactT = 1.2; N4.audio.crunch(this.x, 0.3); }
              this.ate = true;
            }
            if (this.t > 6) { this.stage = 'out'; this.t = 0; }
          }
          break;
        case 'out':
          if (!this.outT) this.outT = [N4.view.x0 - 90, N4.clamp(this.y + 60, 900, N4.view.y1 - 40)];
          if (this.walk(this.outT[0], this.outT[1], dt, 110) || this.t > 20) this.dead = true;
          break;
      }
      if (this.moving && this.type !== 'duck' && this.type !== 'hedgehog') { if (this.z === 0 && M.random() < dt * 3) this.vz = 160; }
      this.y = N4.clamp(this.y, N4.house.baselineY(this.x) + 20, N4.view.y1 - 30);
      if (this.stage !== 'in' && this.stage !== 'give') N4.ui.pushOut(this, 20);
    }
    draw(x) {
      const k = this.k, t = N4.time, c = VIS[this.type];
      x.fillStyle = 'rgba(60,70,30,0.2)';
      x.beginPath();
      x.ellipse(this.x, this.y + 2, 26 * k, 7 * k, 0, 0, TAU);
      x.fill();
      x.save();
      x.translate(this.x, this.y - this.z);
      x.scale(k * this.face, k);
      const step = this.moving ? M.sin(this.walkT * 10) : 0;
      // あし
      x.fillStyle = c.dark;
      x.beginPath();
      x.ellipse(-8 + step * 4, -4, 8, 5, 0, 0, TAU);
      x.ellipse(8 - step * 4, -4, 8, 5, 0, 0, TAU);
      x.fill();
      if (this.type === 'squirrel') {
        x.fillStyle = c.body;
        x.beginPath();
        x.moveTo(-14, -20);
        x.quadraticCurveTo(-50, -30, -38, -70);
        x.quadraticCurveTo(-22, -84, -18, -60);
        x.quadraticCurveTo(-22, -40, -10, -30);
        x.fill();
        x.fillStyle = c.ear;
        x.beginPath(); x.ellipse(-34, -62, 7, 12, -0.4, 0, TAU); x.fill();
      }
      if (this.type === 'hedgehog') {
        x.fillStyle = c.dark;
        x.beginPath();
        for (let i = 0; i < 9; i++) {
          const a = PI * 0.95 + (i / 8) * PI * 0.9;
          x.moveTo(M.cos(a) * 18, -26 + M.sin(a) * 16);
          x.lineTo(M.cos(a) * 34, -26 + M.sin(a) * 30);
          x.lineTo(M.cos(a + 0.18) * 18, -26 + M.sin(a + 0.18) * 16);
        }
        x.fill();
      }
      // からだ
      x.fillStyle = c.body;
      x.beginPath();
      x.ellipse(0, -26, 20, 22, 0, 0, TAU);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,0.4)';
      x.beginPath(); x.ellipse(3, -20, 11, 12, 0, 0, TAU); x.fill();
      // あたま
      const hy = this.type === 'duck' ? -54 : -58;
      x.fillStyle = c.body;
      if (this.type === 'bunny') {
        for (const s of [-1, 1]) {
          x.save();
          x.translate(s * 7, hy - 14);
          x.rotate(s * 0.15 + M.sin(t * 3 + s) * 0.08);
          x.fillStyle = c.body;
          x.beginPath(); x.ellipse(0, -18, 7, 20, 0, 0, TAU); x.fill();
          x.fillStyle = c.ear;
          x.beginPath(); x.ellipse(0, -17, 3.5, 14, 0, 0, TAU); x.fill();
          x.restore();
        }
      } else if (this.type !== 'duck' && this.type !== 'hedgehog') {
        x.fillStyle = c.ear;
        x.beginPath(); x.arc(-10, hy - 15, 7, 0, TAU); x.arc(10, hy - 15, 7, 0, TAU); x.fill();
      }
      x.fillStyle = this.type === 'hedgehog' ? c.body : c.body;
      x.beginPath();
      x.arc(0, hy, 18, 0, TAU);
      x.fill();
      if (this.type === 'lamb') {
        x.fillStyle = '#fff';
        for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(-12 + i * 5, hy - 16 + M.sin(i) * 2, 6, 0, TAU); x.fill(); }
      }
      if (this.type === 'duck') {
        x.fillStyle = c.ear;
        x.beginPath(); x.ellipse(15, hy + 3, 9, 5, 0, 0, TAU); x.fill();
      }
      // かお
      x.fillStyle = '#3a2418';
      x.strokeStyle = '#3a2418';
      x.lineWidth = 2;
      x.lineCap = 'round';
      if (this.react === 'happy' || this.react === 'yum') {
        x.beginPath(); x.arc(-5, hy - 1, 3, PI + 0.3, -0.3); x.moveTo(11, hy - 1); x.arc(8, hy - 1, 3, PI + 0.3, -0.3); x.stroke();
      } else if (this.react === 'surprise') {
        x.beginPath(); x.arc(-5, hy - 2, 3.4, 0, TAU); x.arc(8, hy - 2, 3.4, 0, TAU); x.fill();
      } else {
        x.beginPath(); x.arc(-5, hy - 2, 2.6, 0, TAU); x.arc(8, hy - 2, 2.6, 0, TAU); x.fill();
        x.fillStyle = '#fff'; x.beginPath(); x.arc(-6, hy - 3, 0.9, 0, TAU); x.arc(7, hy - 3, 0.9, 0, TAU); x.fill();
      }
      if (this.type !== 'duck') {
        x.fillStyle = '#c86a6a';
        x.beginPath(); x.ellipse(2, hy + 5, 2.5, 2, 0, 0, TAU); x.fill();
      }
      x.fillStyle = 'rgba(245,140,160,0.55)';
      x.beginPath(); x.arc(-11, hy + 5, 3.5, 0, TAU); x.arc(14, hy + 5, 3.5, 0, TAU); x.fill();
      // おみやげを頭の上に
      if (this.carry) {
        x.save();
        x.scale(this.face, 1);
        this.carry.draw(x, 0, hy - 42 + M.sin(t * 6) * 2, 0, 0.75, 0.75);
        x.restore();
        x.fillStyle = c.body;
        x.beginPath(); x.arc(-12, hy - 22, 6, 0, TAU); x.arc(12, hy - 22, 6, 0, TAU); x.fill();
      }
      x.restore();
    }
    hit(px, py) { return M.abs(px - this.x) < 30 * this.k && py < this.y + 5 && py > this.y - this.z - 90 * this.k; }
  }
  CR.Visitor = Visitor;
  CR.addVisitor = function (type, gift) {
    if (CR.visitors.length > 2) return null;
    const v = new Visitor(type, gift);
    CR.visitors.push(v);
    return v;
  };

  // =========================================================
  // ふうせん・ながれ星・ほたる
  // =========================================================
  CR.addBalloon = function () {
    const cols = ['#f6a5b5', '#a8d3ec', '#f6e7a0', '#c2b2e6', '#b9e0a8'];
    const fromL = M.random() < 0.5;
    CR.balloons.push({ x: fromL ? N4.view.x0 - 60 : N4.view.x1 + 60, y: 260 + M.random() * 140, vx: (fromL ? 1 : -1) * (40 + M.random() * 20), col: N4.pick(cols), ph: M.random() * TAU, n: 3 });
    N4.bus.emit('weather', { kind: 'balloon', x: 800, y: 300 });
  };
  CR.addShootingStar = function () {
    CR.stars.push({ x: 1300 + M.random() * 300, y: 40 + M.random() * 60, vx: -520, vy: 150, t: 0 });
  };

  // =========================================================
  // まとめ
  // =========================================================
  CR.init = function () {
    for (let i = 0; i < 14; i++) CR.fireflies.push({ x: 300 + M.random() * 1200, y: 750 + M.random() * 400, ph: M.random() * TAU, sp: 0.5 + M.random() });
    CR.addFlies(2);
    N4.bus.on('shoo', (e) => { for (const b of CR.birds) if (M.hypot(b.x - e.x, b.y - e.y) < 320) b.startle(); });
    N4.bus.on('knock', (e) => { if (e.roof) for (const b of CR.birds) if (b.mode === 'perch' && b.target.type === 'roof') b.startle(); });
    N4.bus.on('tilefall', (e) => { if (M.hypot(D.x - e.x, D.y - e.y - 300) < 300) D.doReact('scared'); });
    N4.bus.on('attach', (e) => { if (M.random() < 0.4 && !D.sleeping) D.doReact('happy'); });
  };

  CR.update = function (dt) {
    D.update(dt);
    for (const b of CR.birds) b.update(dt);
    CR.birds = CR.birds.filter((b) => !b.dead);
    for (const f of CR.flies) f.update(dt);
    CR.flies = CR.flies.filter((f) => !f.dead);
    for (const v of CR.visitors) v.update(dt);
    CR.visitors = CR.visitors.filter((v) => !v.dead);
    for (const f of CR.fireflies) {
      f.ph += dt * f.sp;
      f.x += M.cos(f.ph * 0.7) * 20 * dt;
      f.y += M.sin(f.ph * 1.1) * 12 * dt;
    }
    for (const b of CR.balloons) {
      b.x += b.vx * dt;
      b.ph += dt;
      b.y += M.sin(b.ph * 1.3) * 10 * dt - 4 * dt;
      if (b.x < N4.view.x0 - 120 || b.x > N4.view.x1 + 120) b.dead = true;
    }
    CR.balloons = CR.balloons.filter((b) => !b.dead);
    for (const s of CR.stars) {
      s.t += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.t > 1.4) {
        s.dead = true;
        // 星のかけらが落ちてくる
        const p = new N4.Piece('star', {});
        N4.pieces.launch(p, s.x, s.y, N4.house.baselineY(s.x) + 60 + M.random() * 120, -80, 20, 0);
        N4.audio.sparkle(s.x);
        if (!N4.ui.isUnlocked('star')) N4.ui.unlock('star', s.x, s.y);
      }
    }
    CR.stars = CR.stars.filter((s) => !s.dead);
  };

  // y でならべる地上のもの
  CR.collect = function (out) {
    if (!D.held) out.push({ y: D.y, d: D, draw: (x) => D.draw(x) });
    for (const b of CR.birds) {
      if (b.mode === 'ground') out.push({ y: b.y, draw: (x) => b.draw(x) });
      else if (b.mode === 'perch') out.push({ y: N4.house.baselineY(b.x) + 2, draw: (x) => b.draw(x), perch: true });
    }
    for (const v of CR.visitors) out.push({ y: v.y, draw: (x) => v.draw(x) });
  };
  CR.drawAir = function (x) {
    for (const b of CR.birds) if (b.mode === 'fly' || b.mode === 'leave') b.draw(x);
    for (const f of CR.flies) f.draw(x);
    for (const b of CR.balloons) {
      x.save();
      x.translate(b.x, b.y);
      x.strokeStyle = 'rgba(120,100,90,0.6)';
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(0, 30);
      x.quadraticCurveTo(8, 60, 0, 90);
      x.stroke();
      x.fillStyle = b.col;
      x.beginPath();
      x.ellipse(0, 0, 26, 32, M.sin(b.ph) * 0.1, 0, TAU);
      x.fill();
      x.beginPath();
      x.moveTo(-4, 31); x.lineTo(4, 31); x.lineTo(0, 37); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.55)';
      x.beginPath();
      x.ellipse(-9, -11, 6, 10, -0.4, 0, TAU);
      x.fill();
      x.restore();
    }
  };
  CR.drawGlow = function (x, night) {
    if (night < 0.05 && !CR.stars.length) return;
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (const f of CR.fireflies) {
      const a = night * (0.4 + 0.6 * M.max(0, M.sin(f.ph * 3)));
      if (a < 0.02) continue;
      const g = x.createRadialGradient(f.x, f.y, 0, f.x, f.y, 16);
      g.addColorStop(0, `rgba(240,255,160,${a})`);
      g.addColorStop(1, 'rgba(240,255,160,0)');
      x.fillStyle = g;
      x.fillRect(f.x - 16, f.y - 16, 32, 32);
    }
    for (const s of CR.stars) {
      x.strokeStyle = 'rgba(255,250,210,0.8)';
      x.lineWidth = 3;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(s.x, s.y);
      x.lineTo(s.x - s.vx * 0.25, s.y - s.vy * 0.25);
      x.stroke();
      x.fillStyle = '#fff8d0';
      x.beginPath();
      x.save();
      x.translate(s.x, s.y);
      N4.art.starPath(x, 9, 4, 5);
      x.restore();
      x.fill();
    }
    // 光る星のキャンディ
    for (const p of N4.pieces.list) {
      if (p.kind !== 'star' || night < 0.05) continue;
      const g = x.createRadialGradient(p.x, p.y - p.z - 10, 0, p.x, p.y - p.z - 10, 46);
      g.addColorStop(0, `rgba(255,230,140,${0.5 * night})`);
      g.addColorStop(1, 'rgba(255,230,140,0)');
      x.fillStyle = g;
      x.fillRect(p.x - 46, p.y - p.z - 56, 92, 92);
    }
    const H = N4.house;
    for (const list of [H.extra, H.stack, H.faces.F.pieces, H.faces.R.pieces]) {
      for (const p of list) {
        if (p.kind !== 'star' || night < 0.05) continue;
        let s;
        if (p.attach === 'roof') s = H.toScreen(p.lx, p.ly);
        else if (p.attach === 'F' || p.attach === 'R') s = H.worldOfFace(H.faces[p.attach], p.fx, p.fy);
        else s = H.toScreen(H.ROOF.TM[0], H.ROOF.TM[1] - 40 - H.stack.indexOf(p) * 50);
        const g = x.createRadialGradient(s[0], s[1], 0, s[0], s[1], 60);
        g.addColorStop(0, `rgba(255,230,140,${0.55 * night})`);
        g.addColorStop(1, 'rgba(255,230,140,0)');
        x.fillStyle = g;
        x.fillRect(s[0] - 60, s[1] - 60, 120, 120);
      }
    }
    x.restore();
  };

  CR.hit = function (px, py) {
    for (const b of CR.balloons) {
      if (M.hypot(px - b.x, py - b.y) < 40) return {
        kind: 'balloon',
        tap() {
          b.dead = true;
          N4.audio.pop(b.x);
          N4.audio.sparkle(b.x);
          N4.fx.confetti(b.x, b.y, 40);
          N4.world.activity += 2;
          N4.bus.emit('weather', { kind: 'pop', x: b.x, y: b.y });
          setTimeout(() => N4.girl.doReact('joy'), 300);
        },
      };
    }
    for (const v of CR.visitors) {
      if (v.hit(px, py)) return {
        kind: 'visitor',
        tap() { v.react = 'happy'; v.reactT = 1.2; v.vz = 260; N4.audio.critter(v.x); N4.fx.emote('note', v.x, v.y - 100, { s: 9 }); N4.world.activity += 1; },
      };
    }
    for (const b of CR.birds) {
      if (b.hit(px, py)) return {
        kind: 'bird',
        tap() { b.startle(); N4.world.activity += 1; N4.scene.sprout(b.x + (M.random() - 0.5) * 40, N4.house.baselineY(b.x) + 40 + M.random() * 100); },
      };
    }
    for (const f of CR.flies) {
      if (f.hit(px, py)) return {
        kind: 'fly',
        tap() { f.mode = 'fly'; f.vy -= 200; f.pickTarget(); N4.audio.sparkle(f.x); N4.fx.sparkles(f.x, f.y, 4, f.col[1]); N4.world.activity += 1; },
      };
    }
    return null;
  };

  CR.feedAt = function (p, px, py) {
    if (N4.girl.feed(p, px, py)) return true;
    if (D.feed(p, px, py)) return true;
    for (const b of CR.birds) {
      if (b.mode === 'ground' && M.hypot(px - b.x, py - b.y) < 50) {
        // 小鳥にくずをあげる
        N4.fx.crumbs(b.x + b.face * 16, b.y, 0, 6, p.mat === 'candy' ? p.color : N4.COL.cookie, 30, p.mat === 'candy');
        p.remove = true;
        N4.house.removeFrom(N4.pieces.list, p);
        b.react = 'happy'; b.reactT = 1.5;
        N4.fx.emote('heart', b.x, b.y - 40, { s: 7 });
        N4.audio.chirp(b.x);
        return true;
      }
    }
    return false;
  };
})();
