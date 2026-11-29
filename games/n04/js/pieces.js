// お菓子のパーツ：状態（かじり跡・ひび・濡れ・溶け・砂糖・チョコ）と、地面に落ちたパーツの物理
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math, TAU = N4.TAU;
  let NEXT_ID = 1;

  const SPEC = {
    cookie: { r: 34, maxBites: 4, rest: 0.22, flat: 0.55 },
    heart: { r: 32, maxBites: 4, rest: 0.22, flat: 0.55 },
    slab: { r: 28, maxBites: 3, rest: 0.2, flat: 0.55 },
    gum: { r: 28, maxBites: 3, rest: 0.55, flat: 1 },
    disc: { r: 36, maxBites: 2, rest: 0.3, flat: 0.55 },
    shard: { r: 12, maxBites: 1, rest: 0.3, flat: 0.6 },
    mallow: { r: 26, maxBites: 3, rest: 0.42, flat: 1 },
    choco: { r: 30, maxBites: 4, rest: 0.2, flat: 0.75 },
    cane: { r: 52, maxBites: 3, rest: 0.3, flat: 1 },
    star: { r: 28, maxBites: 3, rest: 0.4, flat: 0.75 },
  };
  N4.SPEC = SPEC;

  class Piece {
    constructor(kind, o) {
      o = o || {};
      const sp = SPEC[kind] || SPEC.cookie;
      this.id = NEXT_ID++;
      this.kind = kind;
      this.r = o.r || sp.r;
      this.r0 = this.r;
      this.color = o.color || (kind === 'gum' ? N4.pick(N4.COL.gum) : kind === 'disc' ? N4.pick(N4.COL.disc) : kind === 'shard' ? N4.pick(N4.COL.disc) : '#ffffff');
      this.seed = o.seed || ((M.random() * 1e6) | 0);
      this.poly = o.poly || null;
      this.chips = o.chips || null;
      this.flip = o.flip || false;
      this.bites = [];
      this.cuts = o.cuts ? o.cuts.slice() : [];
      this.crack = 0;
      this.crackA = M.random() * TAU;
      this.wet = 0; this.sugar = 0; this.coat = 0; this.gloss = 0; this.melt = 0; this.soft = 0;
      this.maxBites = sp.maxBites;
      this.dirty = true;
      this.spr = null;
      this.key = '';
      // 物理
      this.x = o.x || 0; this.y = o.y || 0; this.z = o.z || 0;
      this.vx = 0; this.vy = 0; this.vz = 0;
      this.rot = o.rot || 0; this.vrot = 0;
      this.sq = 0; this.sqV = 0; // ぷるぷる
      this.flat = sp.flat;
      this.rest = false;
      this.held = null;
      this.attach = null;
      this.taps = 0;
      this.age = 0;
      this.path = false;
      this.planted = false;
      this.remove = false;
    }
    get mat() { return N4.art.material(this.kind); }
    stateKey() {
      const q = (v) => M.round(v * 4);
      return `${this.bites.length}|${this.cuts.length}|${q(this.crack)}|${q(this.wet)}|${q(this.sugar)}|${q(this.coat)}|${this.gloss}|${q(this.melt)}|${q(this.soft)}`;
    }
    sprite() {
      const k = this.stateKey();
      if (this.dirty || k !== this.key || !this.spr) {
        if (Piece.budget <= 0 && this.spr) return this.spr;
        Piece.budget--;
        this.key = k;
        N4.art.buildSprite(this);
      }
      return this.spr;
    }
    // ピースのローカル座標での当たり
    contains(lx, ly, slack) {
      slack = slack || 0;
      const r = this.r + slack;
      let inside;
      switch (this.kind) {
        case 'mallow': inside = M.abs(lx) < r * 0.95 && M.abs(ly) < r * 0.7; break;
        case 'choco': inside = M.abs(lx) < r * 0.9 && M.abs(ly) < r * 0.7; break;
        case 'cane': inside = M.abs(lx) < r * 0.4 && M.abs(ly) < r; break;
        case 'disc': inside = (lx * lx) / (r * r) + (ly * ly) / (r * r * 0.6) < 1; break;
        default: inside = lx * lx + ly * ly < r * r;
      }
      if (!inside) return false;
      if (slack > 8) return true;
      for (const b of this.bites) if ((lx - b.x) ** 2 + (ly - b.y) ** 2 < b.r * b.r * 0.8) return false;
      for (const c of this.cuts) if (lx * c.nx + ly * c.ny > c.d + 4) return false;
      return true;
    }
    // 残っている量（0..1）
    amount() {
      let a = 1 - this.bites.length / (this.maxBites + 0.5);
      a *= M.pow(0.55, this.cuts.length);
      return M.max(0.05, a);
    }
    draw(x, px, py, rot, sx, sy) {
      const s = this.sprite();
      const R = this.sprR;
      x.save();
      x.translate(px, py);
      if (rot) x.rotate(rot);
      if (sx !== 1 || sy !== 1) x.scale(sx, sy);
      x.drawImage(s, -R, -R, R * 2, R * 2);
      x.restore();
    }
  }
  Piece.budget = 8;
  N4.Piece = Piece;

  // 断片ポリゴンを作る
  N4.randPoly = (r, n, rnd) => {
    rnd = rnd || M.random;
    const pts = [];
    n = n || 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (rnd() - 0.5) * 0.5;
      const rr = r * (0.65 + rnd() * 0.4);
      pts.push([M.cos(a) * rr, M.sin(a) * rr]);
    }
    return pts;
  };

  // ---------- 地面のパーツ ----------
  const P = (N4.pieces = { list: [] });
  N4.depthK = (y) => N4.clamp(0.74 + ((y - 640) / 560) * 0.46, 0.6, 1.3);

  P.groundYAt = (x, y) => {
    const by = N4.house.baselineY(x) + 10;
    return N4.clamp(M.max(y, by), 640, N4.view.y1 - 14);
  };

  P.add = function (p) {
    P.list.push(p);
    return p;
  };

  // 空中から落とす
  P.launch = function (p, sx, sy, groundY, vx, vy, vz) {
    p.x = sx;
    p.y = groundY;
    p.z = M.max(0, groundY - sy);
    p.vx = vx || 0;
    p.vy = vy || 0;
    p.vz = vz || 0;
    p.vrot = (M.random() - 0.5) * 6;
    p.rest = false;
    p.attach = null;
    p.held = null;
    if (P.list.indexOf(p) < 0) P.list.push(p);
  };

  P.update = function (dt) {
    const W = N4.world;
    Piece.budget = 8;
    const G = 1500;
    for (let i = P.list.length - 1; i >= 0; i--) {
      const p = P.list[i];
      p.age += dt;
      if (p.remove) { P.list.splice(i, 1); if (p.spr && !p.held) { p.spr.width = 0; p.spr.height = 0; p.spr = null; } continue; }
      // ぷるぷる
      p.sqV += (-p.sq * 180 - p.sqV * 9) * dt;
      p.sq += p.sqV * dt;
      envUpdate(p, dt, W, true);
      if (p.held) continue;
      if (!p.rest) {
        p.vz -= G * dt;
        p.z += p.vz * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        const minY = N4.house.baselineY(p.x) + 8;
        if (p.y < minY && p.z <= 2) { p.y = minY; p.vy = M.abs(p.vy) * 0.4; }
        if (p.y > N4.view.y1 - 12) { p.y = N4.view.y1 - 12; p.vy = -M.abs(p.vy) * 0.3; }
        if (N4.ui.inBox(p.x, p.y, 6) && p.z < 40) { p.y = N4.ui.box.y - 8; p.vy = -M.abs(p.vy) * 0.3; }
        if (p.x < N4.view.x0 + 10) { p.x = N4.view.x0 + 10; p.vx = M.abs(p.vx) * 0.4; }
        if (p.x > N4.view.x1 - 10) { p.x = N4.view.x1 - 10; p.vx = -M.abs(p.vx) * 0.4; }
        if (p.z <= 0) {
          const imp = -p.vz;
          p.z = 0;
          if (imp > 140) {
            land(p, imp);
            if (p.remove) continue;
            p.vz = imp * SPEC[p.kind].rest;
            p.vx *= 0.55;
            p.vy *= 0.55;
            p.vrot *= 0.5;
          } else {
            p.vz = 0;
            const f = M.exp(-7 * dt);
            p.vx *= f; p.vy *= f; p.vrot *= f;
            if (M.abs(p.vx) + M.abs(p.vy) < 4) {
              p.rest = true;
              p.vx = p.vy = p.vrot = 0;
              settle(p);
            }
          }
        }
      }
      // 風で転がる
      if (p.rest && W.wind > 0.5 && p.r < 20 && M.random() < dt * W.wind) {
        p.rest = false;
        p.vx = (W.windDir || 1) * (30 + M.random() * 60);
        p.vz = 60;
      }
    }
  };

  function land(p, imp) {
    const m = p.mat;
    N4.audio.tick(p.x, m === 'candy' ? 'candy' : m === 'soft' || m === 'gummy' ? 'soft' : 'cookie');
    p.sqV += imp * 0.004;
    if (imp > 380) N4.fx.dust(p.x, p.y, 4);
    // 強く落ちると割れる
    if (imp > 620 && (m === 'cookie') && p.r > 14 && M.random() < 0.6) {
      N4.audio.crunch(p.x, 0.8, p.wet > 0.5);
      N4.fx.crumbs(p.x, p.y, 4, 8, N4.COL.cookie, 120);
      splitPiece(p);
    } else if (imp > 700 && (p.kind === 'disc' || p.kind === 'star') && M.random() < 0.7) {
      shatter(p);
    } else if (m === 'cookie' && imp > 300) {
      N4.fx.crumbs(p.x, p.y, 2, 3, N4.COL.cookie, 60);
    }
    N4.bus.emit('land', { p, imp });
  }
  function settle(p) {
    // チョコの水たまりに落ちたらコーティング
    const pd = N4.fx.puddleAt(p.x, p.y, 'choco');
    if (pd && pd.liquid) { p.coat = M.min(1, p.coat + 0.6); N4.audio.blop(p.x); }
    const wp = N4.fx.puddleAt(p.x, p.y, 'water');
    if (wp) {
      p.wet = 1;
      N4.audio.plip(p.x, 0.7);
      if (p.mat === 'candy' || p.kind === 'gum') wp.tint = N4.hex(p.color);
    }
  }

  // 天気・時間による素材の変化
  function envUpdate(p, dt, W, onGround) {
    const exposed = !p.attach || p.attach === 'roof' || p.attach === 'stack';
    const rainHere = W.rain > 0 ? W.rain : 0;
    let localRain = 0;
    for (const c of N4.scene.clouds) if (c.rain && M.abs(c.x - (p.wx || p.x)) < (c.ew || c.w) * 0.5) localRain = 1;
    const r = M.max(rainHere * (exposed ? 1 : 0.6), localRain);
    if (r > 0.05) p.wet = M.min(1, p.wet + r * dt * 0.12);
    else p.wet = M.max(0, p.wet - dt * (0.008 + W.heat * 0.03));
    if (W.snow > 0.05 && exposed) p.sugar = M.min(1, p.sugar + W.snow * dt * 0.08);
    else if (p.sugar > 0) p.sugar = M.max(0, p.sugar - dt * (0.004 + W.heat * 0.02 + p.wet * 0.02));
    if (p.kind === 'choco') {
      if (W.heat > 0.55) p.melt = M.min(1, p.melt + (W.heat - 0.5) * dt * 0.1);
      else p.melt = M.max(0, p.melt - dt * 0.004);
    }
    if (p.kind === 'gum') p.soft = N4.damp(p.soft, W.heat > 0.55 ? (W.heat - 0.55) * 2 : 0, 0.3, dt);
  }
  P.envUpdate = envUpdate;

  // ---------- かじる ----------
  // lx, ly はピースのローカル座標。戻り値：たべきった？
  P.bite = function (p, lx, ly, wx, wy, info) {
    info = info || {};
    p.taps++;
    const m = p.mat;
    const nb = p.bites.length;
    p.sqV += 6;
    let a = M.atan2(ly, lx);
    const d = M.hypot(lx, ly);
    if (d < p.r * 0.3 && nb) a = M.atan2(p.bites[nb - 1].y, p.bites[nb - 1].x) + (M.random() - 0.5) * 0.8;
    else if (d < p.r * 0.3) a = M.random() * TAU;
    const addBite = (scale) => {
      const k = nb;
      const br = p.r * (0.5 + k * 0.05) * (scale || 1);
      const dd = p.r * (1.05 - k * 0.24);
      p.bites.push({ x: M.cos(a) * dd, y: M.sin(a) * dd, r: br });
    };
    let consumed = false;
    const sx = wx, sy = wy;
    switch (p.kind) {
      case 'disc':
      case 'star':
        if (p.crack < 0.5) {
          p.crack = 0.55;
          p.crackA = a;
          N4.audio.chime(sx, p.kind === 'star' ? 6 : (N4.COL.disc.indexOf(p.color) + 1) % 8, 1);
          N4.audio.crackTick(sx, 2);
          N4.fx.sparkles(sx, sy, 3, '#ffffff');
        } else {
          consumed = true;
          N4.audio.shatter(sx);
          shatterFrom(p, sx, sy, info);
        }
        break;
      case 'shard':
        consumed = true;
        N4.audio.crunch(sx, 0.5);
        N4.fx.sparkles(sx, sy, 3, p.color);
        N4.fx.crumbs(sx, sy, info.z || 0, 4, p.color, 80, true);
        break;
      case 'gum':
        N4.audio.boing(sx, 0.85 + (N4.COL.gum.indexOf(p.color) % 4) * 0.12);
        p.sqV += 14;
        if (p.taps % 2 === 0 || p.soft > 0.5) {
          addBite(0.9);
          N4.audio.squish(sx);
          if (p.sugar > 0.3) N4.fx.sparkles(sx, sy, 4, '#ffffff');
        }
        break;
      case 'mallow':
        N4.audio.poof(sx);
        p.sqV += 16;
        N4.fx.powder(sx, sy, 6);
        if (p.taps % 2 === 0) addBite(1);
        break;
      case 'choco':
        if (p.melt > 0.4) {
          N4.audio.squish(sx);
          addBite(1.1);
          N4.fx.chocoDrop(sx, sy + 6, info.z || 0);
        } else {
          N4.audio.snap(sx);
          addBite(1);
          N4.fx.crumbs(sx, sy, info.z || 0, 5, N4.COL.choco, 90);
        }
        break;
      case 'cane':
        if (p.gloss < 2) {
          p.gloss++;
          N4.audio.lick(sx);
          N4.fx.sparkles(sx, sy, 2, '#ffffff');
        } else {
          consumed = true;
          N4.audio.snap(sx);
          N4.audio.chime(sx, 5, 0.6);
          // 2つに折れる
          if (p.r > 26) {
            for (let i = 0; i < 2; i++) {
              const q = new Piece('cane', { r: p.r * 0.55, noHook: i === 1 });
              q.noHook = i === 1;
              q.gloss = p.gloss;
              const k = N4.depthK(p.y);
              P.launch(q, sx + (i - 0.5) * 20, sy, info.groundY || p.y, (i - 0.5) * 80, 20, 220);
              q.rot = M.PI / 2;
            }
          } else {
            N4.fx.crumbs(sx, sy, info.z || 0, 6, '#f6f0ea', 80, true);
          }
        }
        break;
      default: // cookie, heart, slab
        addBite(1);
        N4.audio.crunch(sx, 0.7 + p.r / 60, p.wet > 0.5);
        if (p.wet > 0.5) {
          N4.fx.crumbs(sx, sy, info.z || 0, 2, '#b88a55', 20);
        } else {
          N4.fx.crumbs(sx, sy, info.z || 0, 5 + ((p.r / 8) | 0), p.kind === 'heart' ? N4.COL.icingPink : N4.COL.cookie, 110);
          if (p.sugar > 0.3) N4.fx.sparkles(sx, sy, 4, '#ffffff');
          if (p.coat > 0.3) N4.fx.crumbs(sx, sy, info.z || 0, 3, N4.COL.choco, 90);
        }
    }
    if (p.bites.length >= p.maxBites) consumed = true;
    if (consumed) {
      N4.fx.crumbs(sx, sy, info.z || 0, 4, p.kind === 'mallow' ? '#ffffff' : p.kind === 'choco' ? N4.COL.choco : p.mat === 'candy' ? p.color : N4.COL.cookie, 90, p.mat === 'candy');
      N4.audio.pop(sx);
      N4.fx.sparkles(sx, sy, 5, '#fff4c0');
    }
    N4.bus.emit('bite', { p, x: sx, y: sy, consumed, house: !!info.house, where: info.where });
    return consumed;
  };

  function shatterFrom(p, sx, sy, info) {
    const n = 3 + ((M.random() * 2) | 0);
    for (let i = 0; i < n; i++) {
      const q = new Piece('shard', { r: p.r * (0.3 + M.random() * 0.12), color: p.kind === 'star' ? N4.COL.star : p.color });
      q.poly = N4.randPoly(q.r, 5);
      q.sugar = p.sugar;
      const gy = info.groundY !== undefined ? info.groundY : p.y;
      P.launch(q, sx + (M.random() - 0.5) * 30, sy, gy + (M.random() - 0.2) * 30, (M.random() - 0.5) * 220, (M.random() - 0.3) * 60, 150 + M.random() * 200);
    }
    N4.fx.sparkles(sx, sy, 8, '#ffffff');
  }
  function shatter(p) {
    N4.audio.shatter(p.x);
    shatterFrom(p, p.x, p.y, { groundY: p.y });
    p.remove = true;
  }
  P.shatter = shatter;

  // 半分に割る（地面で）
  function splitPiece(p) {
    const a = M.random() * TAU;
    const nx = M.cos(a), ny = M.sin(a);
    const q = clonePiece(p);
    p.cuts.push({ nx, ny, d: (M.random() - 0.5) * p.r * 0.2, seed: (M.random() * 1e5) | 0 });
    q.cuts.push({ nx: -nx, ny: -ny, d: -p.cuts[p.cuts.length - 1].d, seed: p.cuts[p.cuts.length - 1].seed });
    p.vx += nx * 60; p.vy += ny * 20;
    q.x = p.x; q.y = p.y; q.z = 0;
    q.vx = -nx * 60; q.vy = -ny * 20; q.vz = 120;
    q.rest = false;
    P.list.push(q);
  }
  function clonePiece(p) {
    const q = new Piece(p.kind, { r: p.r, color: p.color, seed: p.seed, poly: p.poly, chips: p.chips, cuts: p.cuts, flip: p.flip });
    q.bites = p.bites.map((b) => Object.assign({}, b));
    q.wet = p.wet; q.sugar = p.sugar; q.coat = p.coat; q.gloss = p.gloss; q.melt = p.melt; q.crack = 0;
    q.noHook = p.noHook;
    return q;
  }
  P.clonePiece = clonePiece;
  P.splitPiece = splitPiece;

  // ---------- 描画 ----------
  P.drawShadow = function (x, p) {
    const k = N4.depthK(p.y);
    const sh = N4.world.shadow;
    const a = 0.22 * sh.a * N4.clamp(1 - p.z / 400, 0.2, 1);
    if (a < 0.01) return;
    x.fillStyle = `rgba(60,70,30,${a})`;
    x.beginPath();
    x.ellipse(p.x + sh.dx * 6, p.y + 2, M.max(1, p.r * k * (0.9 - p.z / 1200)), p.r * k * 0.28, 0, 0, TAU);
    x.fill();
  };
  P.drawPiece = function (x, p) {
    const k = N4.depthK(p.y) * (p.held ? 1.08 : 1);
    if (!p.held) P.drawShadow(x, p);
    let flat = p.flat;
    let rot = p.rot;
    if (p.kind === 'cane' && !p.planted) { rot = p.rest ? M.PI / 2 + 0.15 : rot; flat = 1; }
    if (p.planted) { rot = p.plantTilt || 0; flat = 1; }
    if (!p.rest || p.held) flat = N4.lerp(1, flat, p.held ? 0 : 0.5);
    const sq = p.sq * 0.12;
    const sx = k * (1 + sq), sy = k * flat * (1 - sq);
    let py = p.y - p.z;
    if (flat >= 0.99 || p.planted) py -= p.r * sy * (p.kind === 'cane' && !p.planted ? 0.25 : p.planted ? 0.95 : 0.55);
    else py -= p.r * sy * 0.35;
    p.sx = p.x; p.sy = py; p.sk = k; p.sflat = flat; p.srot = rot;
    p.draw(x, p.x, py, rot, sx, sy);
  };

  // 地面パーツの当たり判定
  P.hit = function (px, py) {
    for (let i = P.list.length - 1; i >= 0; i--) {
      const p = P.list[i];
      if (p.held || p.remove || p.sk === undefined) continue;
      const lx0 = (px - p.sx) / p.sk, ly0 = (py - p.sy) / (p.sk * p.sflat);
      const c = M.cos(-p.srot), s = M.sin(-p.srot);
      const lx = lx0 * c - ly0 * s, ly = lx0 * s + ly0 * c;
      if (p.contains(lx, ly, M.max(10, 22 - p.r * 0.3))) return handlerFor(p, lx, ly);
    }
    return null;
  };

  function handlerFor(p, lx, ly) {
    return {
      kind: 'piece',
      piece: p,
      tap(px, py) {
        p.rest = false;
        p.vz = 120;
        const consumed = P.bite(p, lx, ly, px, py, { groundY: p.y, z: 0 });
        if (consumed) p.remove = true;
        N4.world.activity += 1;
      },
      dragStart(px, py) {
        P.pick(p, px, py);
      },
      dragMove(px, py) { P.moveHeld(p, px, py); },
      dragEnd(px, py, vx, vy) { P.drop(p, px, py, vx, vy); },
    };
  }

  P.pick = function (p, px, py) {
    p.held = true;
    p.rest = false;
    p.attach = null;
    p.z = 0;
    p.x = px;
    p.y = py;
    p.sqV += 10;
    if (P.list.indexOf(p) < 0) P.list.push(p);
    if (p.path) p.path = false;
    N4.audio.tick(px, p.mat === 'candy' ? 'candy' : 'soft');
    N4.bus.emit('pick', { p });
  };
  P.moveHeld = function (p, px, py) {
    p.x = px;
    p.y = py;
    p.rot = N4.damp(p.rot, 0, 6, 1 / 60);
  };

  // 手を離したとき
  P.drop = function (p, px, py, vx, vy) {
    p.held = null;
    vx = vx || 0;
    vy = vy || 0;
    N4.world.activity += 2;
    // お菓子箱に戻す
    if (N4.ui.overBasket(px, py)) {
      p.remove = true;
      N4.audio.poof(px);
      N4.fx.sparkles(px, py, 4, '#ffffff');
      return;
    }
    // キャラにあげる
    if (N4.creatures.feedAt(p, px, py)) return;
    // 家にくっつける
    if (M.hypot(vx, vy) < 1700 && N4.house.tryAttach(p, px, py)) return;
    // チョコの水たまりにひたす
    // それ以外は落ちる
    let gy;
    if (py >= 660) gy = M.max(py + 24, N4.house.baselineY(px) + 12);
    else {
      const base = N4.house.baselineY(px);
      gy = base + 20 + M.random() * 90;
      if (px < 480 || px > 1340) gy = 700 + M.random() * 140;
    }
    gy = N4.clamp(gy, 650, N4.view.y1 - 16);
    if (N4.ui.inBox(px, gy, 10)) gy = M.min(gy, N4.ui.box.y - 10);
    P.launch(p, px, py, gy, vx * 0.5, vy * 0.08, -vy * 0.35 + 60);
    // 杖は地面に立てる
    if (p.kind === 'cane' && py >= 660 && M.abs(vx) + M.abs(vy) < 500) {
      p.planted = true;
      p.plantTilt = (M.random() - 0.5) * 0.25;
      p.z = 0; p.vz = 0; p.rest = true;
      N4.audio.thud(px, 0.8);
      N4.fx.dust(px, p.y, 5);
    }
  };

  P.drawList = function () {
    return P.list;
  };
})();
