// お菓子箱（材料）・タッチ操作・文字のないヒント
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math, TAU = N4.TAU;

  const KINDS = ['cookie', 'gum', 'disc', 'mallow', 'choco', 'cane', 'star', 'heart'];
  const UI = (N4.ui = {
    unlocked: new Set(['cookie', 'gum', 'disc']),
    slots: [],
    flying: [],
    pointers: new Map(),
    hint: { mode: 'tap', t: 0, a: 1, firstTap: false, firstDrag: false, idle: 0 },
    box: { x: 16, y: 948, w: 432, h: 244 },
  });

  UI.init = function () {
    KINDS.forEach((k, i) => {
      UI.slots.push({ kind: k, i, disp: null, pop: 1, wob: 0, wobV: 0, glow: 0 });
    });
    for (const s of UI.slots) s.disp = makeDisp(s.kind);
    const cv = N4.canvasEl;
    cv.addEventListener('pointerdown', onDown, { passive: false });
    cv.addEventListener('pointermove', onMove, { passive: false });
    cv.addEventListener('pointerup', onUp, { passive: false });
    cv.addEventListener('pointercancel', onUp, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    const un = () => N4.audio.unlock();
    window.addEventListener('touchend', un, { passive: true });
    window.addEventListener('pointerup', un, { passive: true });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  };
  function makeDisp(kind) {
    const p = new N4.Piece(kind, { r: kind === 'cane' ? 40 : kind === 'disc' ? 30 : 26, color: kind === 'gum' ? '#f2899f' : kind === 'disc' ? '#b4da95' : undefined });
    if (kind === 'cane') p.rot = 0.35;
    return p;
  }
  UI.layout = function () {
    const V = N4.view;
    UI.box.x = V.x1 - 14 - 432;
    UI.box.y = V.y1 - 254;
    const b = UI.box;
    for (const s of UI.slots) {
      const col = s.i % 4, row = (s.i / 4) | 0;
      s.x = b.x + 62 + col * 103;
      s.y = b.y + 78 + row * 104;
    }
  };
  UI.slotPos = (kind) => {
    const s = UI.slots.find((s) => s.kind === kind);
    return s ? [s.x, s.y] : [200, 1000];
  };
  UI.isUnlocked = (k) => UI.unlocked.has(k);
  UI.lockedKinds = () => KINDS.filter((k) => !UI.unlocked.has(k));
  UI.unlockedKinds = () => KINDS.filter((k) => UI.unlocked.has(k));
  // お菓子箱のまわりを避ける
  UI.inBox = (x, y, m) => { const b = UI.box; m = m || 0; return x > b.x - m && y > b.y - m && x < b.x + b.w + m; };
  UI.pushOut = (o, m) => {
    const b = UI.box;
    if (!UI.inBox(o.x, o.y, m)) return;
    const dx = o.x - (b.x - m), dy = o.y - (b.y - m);
    if (dx < dy) o.x = b.x - m; else o.y = b.y - m;
  };
  UI.overBasket = (x, y) => {
    const b = UI.box;
    return x > b.x - 10 && x < b.x + b.w + 10 && y > b.y + 6 && y < b.y + b.h + 30;
  };
  UI.unlock = function (kind, fx, fy) {
    if (UI.unlocked.has(kind)) return;
    const s = UI.slots.find((s) => s.kind === kind);
    UI.flying.push({ s, x0: fx, y0: fy, t: 0 });
  };
  UI.fingerPos = () => {
    for (const p of UI.pointers.values()) if (p.dragging) return [p.x, p.y];
    return null;
  };

  UI.update = function (dt) {
    for (const s of UI.slots) {
      s.pop = N4.damp(s.pop, 1, 5, dt);
      s.wobV += (-s.wob * 120 - s.wobV * 6) * dt;
      s.wob += s.wobV * dt;
      s.glow = M.max(0, s.glow - dt * 0.4);
    }
    for (let i = UI.flying.length - 1; i >= 0; i--) {
      const f = UI.flying[i];
      f.t += dt / 0.9;
      if (f.t >= 1) {
        UI.unlocked.add(f.s.kind);
        f.s.pop = 0;
        f.s.glow = 1;
        f.s.wobV = 12;
        N4.fx.sparkles(f.s.x, f.s.y, 14, '#fff3a8');
        N4.audio.fanfare();
        N4.bus.emit('weather', { kind: 'unlock', what: f.s.kind });
        UI.hint.newKind = f.s.kind;
        UI.hint.newT = 8;
        UI.flying.splice(i, 1);
      }
    }
    // ヒント
    const h = UI.hint;
    h.t += dt;
    h.idle += dt;
    if (h.newT > 0) h.newT -= dt;
    let want = null;
    if (!h.firstTap) want = 'tap';
    else if (!h.firstDrag && h.t > 5) want = 'drag';
    else if (h.newT > 0 && h.idle > 1.5) want = 'new';
    else if (h.idle > 18) want = h.idle % 24 < 12 ? 'drag' : 'roof';
    h.mode = want || h.mode;
    h.a = N4.damp(h.a, want ? 1 : 0, 3, dt);
  };

  // ---------- 描画 ----------
  UI.drawBasket = function (x) {
    const b = UI.box;
    const t = N4.time;
    // 影
    x.fillStyle = 'rgba(40,60,20,0.22)';
    x.beginPath();
    N4.rr(x, b.x + 8, b.y + 16, b.w, b.h, 26);
    x.fill();
    // 箱
    x.fillStyle = '#f6c4d2';
    x.beginPath();
    N4.rr(x, b.x, b.y + 8, b.w, b.h, 24);
    x.fill();
    x.save();
    x.beginPath();
    N4.rr(x, b.x, b.y + 8, b.w, b.h, 24);
    x.clip();
    x.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = -10; i < 30; i++) {
      x.beginPath();
      x.moveTo(b.x + i * 28, b.y);
      x.lineTo(b.x + i * 28 + 14, b.y);
      x.lineTo(b.x + i * 28 + 14 - 200, b.y + 300);
      x.lineTo(b.x + i * 28 - 200, b.y + 300);
      x.fill();
    }
    x.restore();
    // レースのふち
    x.fillStyle = '#fffaf4';
    x.beginPath();
    for (let i = 0; i <= 18; i++) {
      const px = b.x + 8 + (i / 18) * (b.w - 16);
      x.moveTo(px + 13, b.y + 10);
      x.arc(px, b.y + 10, 13, 0, TAU);
    }
    x.fill();
    x.fillStyle = 'rgba(246,196,210,0.9)';
    for (let i = 0; i <= 18; i++) {
      const px = b.x + 8 + (i / 18) * (b.w - 16);
      x.beginPath();
      x.arc(px, b.y + 8, 3, 0, TAU);
      x.fill();
    }
    // カップと中身
    for (const s of UI.slots) {
      const open = UI.unlocked.has(s.kind);
      drawCup(x, s.x, s.y + 30, open, s);
      if (open) {
        const k = s.pop * (1 + M.sin(t * 2 + s.i) * 0.02);
        const p = s.disp;
        const bob = M.sin(t * 2.2 + s.i * 1.3) * 2;
        if (s.glow > 0) {
          x.fillStyle = `rgba(255,245,180,${s.glow * 0.6})`;
          x.beginPath();
          x.arc(s.x, s.y + 4, 48, 0, TAU);
          x.fill();
        }
        p.draw(x, s.x, s.y + 6 + bob, (p.rot || 0) + s.wob * 0.2, k * (1 + s.wob * 0.05), k * (1 - s.wob * 0.05));
      } else {
        // まだ来ていない（ふわっと光る点線）
        x.strokeStyle = `rgba(255,255,255,${0.45 + 0.2 * M.sin(t * 2 + s.i)})`;
        x.lineWidth = 3;
        x.setLineDash([5, 7]);
        x.beginPath();
        x.arc(s.x, s.y + 8, 24, 0, TAU);
        x.stroke();
        x.setLineDash([]);
      }
    }
    // 飛んでくるおみやげ
    for (const f of UI.flying) {
      const tt = N4.sstep(0, 1, f.t);
      const px = N4.lerp(f.x0, f.s.x, tt), py = N4.lerp(f.y0, f.s.y, tt) - M.sin(tt * M.PI) * 120;
      f.s.disp.draw(x, px, py, tt * 6, 1, 1);
    }
  };
  function drawCup(x, cx, cy, open, s) {
    const w = 84, h = 40;
    x.fillStyle = open ? '#fdf1d8' : '#f3e2e8';
    x.beginPath();
    x.moveTo(cx - w / 2, cy - h / 2);
    x.lineTo(cx + w / 2, cy - h / 2);
    x.lineTo(cx + w * 0.36, cy + h / 2);
    x.lineTo(cx - w * 0.36, cy + h / 2);
    x.closePath();
    x.fill();
    x.strokeStyle = 'rgba(210,170,150,0.55)';
    x.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      x.beginPath();
      x.moveTo(cx - w / 2 + u * w, cy - h / 2);
      x.lineTo(cx - w * 0.36 + u * w * 0.72, cy + h / 2);
      x.stroke();
    }
    x.fillStyle = 'rgba(255,255,255,0.7)';
    x.beginPath();
    x.ellipse(cx, cy - h / 2, w / 2, 7, 0, 0, TAU);
    x.fill();
  }

  // 手のかたちのヒント
  function drawHand(x, px, py, press) {
    x.save();
    x.translate(px, py);
    x.rotate(-0.35);
    x.scale(1 - press * 0.08, 1 - press * 0.08);
    x.fillStyle = 'rgba(80,50,40,0.25)';
    x.beginPath();
    x.ellipse(6, 50, 24, 30, 0, 0, TAU);
    x.fill();
    x.fillStyle = '#fff7ef';
    x.strokeStyle = '#d9a98f';
    x.lineWidth = 3;
    x.beginPath();
    N4.rr(x, -9, -6, 18, 44, 9);
    x.fill();
    x.stroke();
    x.beginPath();
    N4.rr(x, -18, 22, 46, 46, 18);
    x.fill();
    x.stroke();
    x.fillStyle = '#fff7ef';
    x.fillRect(-6, 20, 12, 8);
    x.restore();
  }
  UI.drawHints = function (x) {
    const h = UI.hint;
    if (h.a < 0.02) return;
    const t = N4.time;
    x.save();
    x.globalAlpha = h.a * 0.92;
    if (h.mode === 'tap') {
      const tgt = hintCookie();
      const ph = (t % 1.4) / 1.4;
      const press = ph < 0.2 ? ph / 0.2 : ph < 0.35 ? 1 - (ph - 0.2) / 0.15 : 0;
      if (ph < 0.6) {
        x.strokeStyle = `rgba(255,255,255,${0.9 * (1 - ph / 0.6)})`;
        x.lineWidth = 4;
        x.beginPath();
        x.arc(tgt[0], tgt[1], 16 + ph * 60, 0, TAU);
        x.stroke();
      }
      drawHand(x, tgt[0] + 8, tgt[1] + 6 - press * 6, press);
    } else if (h.mode === 'drag' || h.mode === 'new') {
      const kind = h.mode === 'new' && h.newKind ? h.newKind : 'cookie';
      const s = UI.slots.find((q) => q.kind === kind);
      const from = [s.x, s.y];
      const to = h.mode === 'new' ? [1060, 640] : [1100, 680];
      const ph = (t % 2.4) / 2.4;
      const u = N4.sstep(0.15, 0.8, ph);
      const px = N4.lerp(from[0], to[0], u), py = N4.lerp(from[1], to[1], u) - M.sin(u * M.PI) * 140;
      // 点線の道
      x.strokeStyle = 'rgba(255,255,255,0.7)';
      x.lineWidth = 4;
      x.setLineDash([2, 14]);
      x.lineCap = 'round';
      x.beginPath();
      for (let i = 0; i <= 20; i++) {
        const uu = i / 20;
        const qx = N4.lerp(from[0], to[0], uu), qy = N4.lerp(from[1], to[1], uu) - M.sin(uu * M.PI) * 140;
        i ? x.lineTo(qx, qy) : x.moveTo(qx, qy);
      }
      x.stroke();
      x.setLineDash([]);
      if (ph > 0.12 && ph < 0.85) {
        x.globalAlpha = h.a * 0.75;
        s.disp.draw(x, px, py, 0, 0.9, 0.9);
        x.globalAlpha = h.a * 0.92;
      }
      drawHand(x, px + 6, py + 4, ph > 0.12 && ph < 0.85 ? 1 : 0);
    } else if (h.mode === 'roof') {
      const s = N4.house.toScreen(60, -560);
      const ph = (t % 1.2) / 1.2;
      drawHand(x, s[0] + 8, s[1] + 4 - (ph < 0.3 ? ph * 20 : 0), ph < 0.3 ? 1 : 0);
    }
    x.restore();
  };
  function hintCookie() {
    const f = N4.house.faces.R;
    const p = f.pieces.find((q) => M.abs(q.fx - 194) < 10 && M.abs(q.fy + 210) < 10) || f.pieces[0];
    if (!p) return [1100, 700];
    return N4.house.worldOfFace(f, p.fx, p.fy);
  }

  // ---------- 入力 ----------
  function toWorld(e) {
    const V = N4.view;
    return [e.clientX / V.sc - V.ox, e.clientY / V.sc - V.oy];
  }
  function basketHit(px, py) {
    for (const s of UI.slots) {
      if (!UI.unlocked.has(s.kind)) continue;
      if (M.hypot(px - s.x, py - s.y - 8) < 50) return basketHandler(s);
    }
    if (UI.overBasket(px, py)) return { kind: 'box', tap() { N4.audio.tick(px, 'soft'); } };
    return null;
  }
  function basketHandler(s) {
    return {
      kind: 'basket',
      tap(px, py) {
        // タップ：その材料が家の欠けたところへ飛んでいく
        s.wobV += 14;
        const p = new N4.Piece(s.kind, {});
        s.pop = 0.2;
        UI.autoFly(p, s.x, s.y);
        N4.audio.tick(px, 'candy');
        N4.world.activity += 2;
      },
      dragStart(px, py) {
        const p = new N4.Piece(s.kind, {});
        s.pop = 0;
        s.wobV += 10;
        N4.pieces.pick(p, px, py);
        this.held = p;
        UI.hint.firstDrag = true;
      },
      dragMove(px, py) { if (this.held) N4.pieces.moveHeld(this.held, px, py); },
      dragEnd(px, py, vx, vy) { if (this.held) N4.pieces.drop(this.held, px, py, vx, vy); this.held = null; },
      heldPiece() { return this.held; },
    };
  }
  // 自動で家に飛んでいくパーツ
  UI.autoFly = function (p, x0, y0) {
    const spot = N4.house.repairSpot();
    UI.autos = UI.autos || [];
    UI.autos.push({ p, x0, y0, x1: spot.s[0], y1: spot.s[1], t: 0 });
  };
  UI.updateAutos = function (dt) {
    if (!UI.autos) return;
    for (let i = UI.autos.length - 1; i >= 0; i--) {
      const a = UI.autos[i];
      a.t += dt / 0.8;
      if (a.t >= 1) {
        if (!N4.house.tryAttach(a.p, a.x1, a.y1)) N4.pieces.launch(a.p, a.x1, a.y1, N4.house.baselineY(a.x1) + 40, 0, 0, 0);
        UI.autos.splice(i, 1);
      }
    }
  };
  UI.drawAutos = function (x) {
    if (!UI.autos) return;
    for (const a of UI.autos) {
      const u = N4.sstep(0, 1, a.t);
      const px = N4.lerp(a.x0, a.x1, u), py = N4.lerp(a.y0, a.y1, u) - M.sin(u * M.PI) * 220;
      a.p.draw(x, px, py, u * 8, 1, 1);
    }
  };

  N4.hitTest = function (px, py) {
    return (
      basketHit(px, py) ||
      N4.creatures.hit(px, py) ||
      N4.girl.hitTest(px, py) ||
      N4.pup.hitTest(px, py) ||
      N4.pieces.hit(px, py) ||
      N4.house.hit(px, py) ||
      N4.scene.hitTree(px, py) ||
      N4.scene.hitSky(px, py) ||
      groundHandler(px, py)
    );
  };
  function groundHandler(px, py) {
    if (py > 640) {
      return {
        kind: 'ground',
        tap(x, y) {
          // 花が咲く・くずがはねる
          const n = N4.fx.scatterCrumbs(x, y, 40);
          if (n) N4.audio.crumble(x, 4);
          else {
            N4.scene.sprout(x, y);
            N4.audio.chime(x, 4 + ((M.random() * 3) | 0), 0.5);
            N4.fx.sparkles(x, y - 10, 3, '#ffffff');
          }
          N4.world.activity += 0.5;
        },
        dragStart() { this.n = 0; },
        dragMove(x, y) {
          this.n++;
          const k = N4.fx.scatterCrumbs(x, y, 34);
          if (k) N4.audio.crumble(x, 2);
          if (this.n % 14 === 0 && !N4.fx.puddleAt(x, y)) N4.scene.sprout(x + (M.random() - 0.5) * 20, y + 8);
          // 水たまりをなぞると波
          const pd = N4.fx.puddleAt(x, y);
          if (pd && this.n % 4 === 0) { N4.fx.ring(x, y, pd.type === 'choco' ? 'rgba(160,110,70,0.8)' : 'rgba(255,255,255,0.8)', 12); N4.audio.plip(x, pd.type === 'choco' ? 0.5 : 1); }
        },
        dragEnd() {},
      };
    }
    return {
      kind: 'sky',
      tap(x, y) {
        // 空：わた雲がふわっと生まれる
        N4.scene.addPuff(x, y);
        N4.audio.poof(x);
        N4.world.activity += 0.5;
      },
    };
  }

  function onDown(e) {
    e.preventDefault();
    N4.audio.unlock();
    try { N4.canvasEl.setPointerCapture(e.pointerId); } catch (er) { /* */ }
    const w = toWorld(e);
    const h = N4.hitTest(w[0], w[1]);
    UI.pointers.set(e.pointerId, { x: w[0], y: w[1], sx: w[0], sy: w[1], t0: performance.now(), h, dragging: false, hist: [[w[0], w[1], performance.now()]] });
    UI.hint.idle = 0;
  }
  function onMove(e) {
    const P = UI.pointers.get(e.pointerId);
    if (!P) return;
    e.preventDefault();
    const w = toWorld(e);
    P.x = w[0];
    P.y = w[1];
    const now = performance.now();
    P.hist.push([w[0], w[1], now]);
    while (P.hist.length > 2 && now - P.hist[0][2] > 90) P.hist.shift();
    if (!P.dragging && M.hypot(w[0] - P.sx, w[1] - P.sy) > 14) {
      if (P.h && P.h.dragStart) {
        P.dragging = true;
        P.h.dragStart(P.sx, P.sy);
        UI.hint.firstTap = true;
      }
    }
    if (P.dragging && P.h.dragMove) P.h.dragMove(w[0], w[1]);
    UI.hint.idle = 0;
  }
  function onUp(e) {
    const P = UI.pointers.get(e.pointerId);
    if (!P) return;
    e.preventDefault();
    UI.pointers.delete(e.pointerId);
    const w = toWorld(e);
    if (P.dragging) {
      const h0 = P.hist[0], h1 = P.hist[P.hist.length - 1];
      const dt = M.max(16, h1[2] - h0[2]) / 1000;
      const vx = (h1[0] - h0[0]) / dt, vy = (h1[1] - h0[1]) / dt;
      if (P.h.dragEnd) P.h.dragEnd(w[0], w[1], N4.clamp(vx, -2500, 2500), N4.clamp(vy, -2500, 2500));
    } else if (P.h && P.h.tap && e.type !== 'pointercancel') {
      P.h.tap(P.sx, P.sy);
      if (P.h.kind === 'wallpiece' || P.h.kind === 'slab' || P.h.kind === 'roofpiece' || P.h.kind === 'board') UI.hint.firstTap = true;
      if (P.h.kind !== 'sky' && P.h.kind !== 'ground' && P.h.kind !== 'box') UI.hint.firstTap = UI.hint.firstTap || P.h.kind === 'pillar' || P.h.kind === 'door';
    }
    UI.hint.idle = 0;
  }
  UI.heldPieces = function () {
    const out = [];
    for (const p of N4.pieces.list) if (p.held) out.push(p);
    return out;
  };
})();
