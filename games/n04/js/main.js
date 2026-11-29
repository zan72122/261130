// メインループ：いつも世界が動いている
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math;

  // 負の半径で描画が止まらないようにする安全網
  (function () {
    const P = CanvasRenderingContext2D.prototype;
    const arc = P.arc, ell = P.ellipse;
    P.arc = function (x, y, r, a0, a1, ccw) { return arc.call(this, x, y, r > 0 ? r : 0, a0, a1, ccw); };
    if (ell) P.ellipse = function (x, y, rx, ry, rot, a0, a1, ccw) { return ell.call(this, x, y, rx > 0 ? rx : 0, ry > 0 ? ry : 0, rot, a0, a1, ccw); };
  })();
  const cv = (N4.canvasEl = document.getElementById('game'));
  const ctx = cv.getContext('2d', { alpha: false });
  N4.time = 0;
  N4.perf = { u: 0, r: 0 };
  N4.view = {};
  let quality = 1;
  let slowFrames = 0, fastFrames = 0;

  function computeView() {
    const cssW = window.innerWidth, cssH = window.innerHeight;
    const dpr = M.min(window.devicePixelRatio || 1, 2);
    const sc = M.min(cssW / 1600, cssH / 1200);
    const vw = cssW / sc, vh = cssH / sc;
    const ox = (vw - 1600) / 2, oy = (vh - 1200) / 2;
    const S = sc * dpr * quality;
    const V = N4.view;
    V.cssW = cssW; V.cssH = cssH; V.dpr = dpr; V.sc = sc; V.S = S;
    V.ox = ox; V.oy = oy;
    V.x0 = -ox; V.x1 = vw - ox; V.y0 = -oy; V.y1 = vh - oy;
    V.W = M.round(cssW * dpr * quality);
    V.H = M.round(cssH * dpr * quality);
    cv.width = V.W;
    cv.height = V.H;
    cv.style.width = cssW + 'px';
    cv.style.height = cssH + 'px';
    N4.art.SPR = M.max(1.2, M.min(2.2, S));
  }

  function rebuild() {
    computeView();
    N4.scene.bake();
    N4.ui.layout();
  }

  function init() {
    N4.initTextures();
    computeView();
    N4.house.init();
    N4.scene.init();
    N4.world.init();
    N4.girl.init();
    N4.creatures.init();
    N4.ui.init();
    N4.scene.bake();
    N4.ui.layout();
    let rt = null;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { needRebuild = true; }, 200);
    });
    last = performance.now();
    requestAnimationFrame(frame);
  }

  let last = 0;
  let needRebuild = false;
  N4.frames = 0;
  function frame(ts) {
    if (needRebuild) { needRebuild = false; rebuild(); }
    let dt = (ts - last) / 1000;
    last = ts;
    if (!(dt > 0)) dt = 1 / 60;
    dt = M.min(dt, 0.05);
    N4.time += dt;
    N4.frames++;
    try {
      const t0 = performance.now();
      update(dt);
      const t1 = performance.now();
      render();
      const t2 = performance.now();
      N4.perf.u = N4.perf.u * 0.95 + (t1 - t0) * 0.05;
      N4.perf.r = N4.perf.r * 0.95 + (t2 - t1) * 0.05;
    } catch (e) {
      // 一つのエラーで止まらないように
      N4.lastError = e;
      if (!N4.errCount) console.error(e);
      N4.errCount = (N4.errCount || 0) + 1;
    }
    // 重いときは解像度を少し下げる
    const ft = performance.now() - ts;
    if (dt > 0.026) slowFrames++;
    else slowFrames = M.max(0, slowFrames - 0.5);
    if (slowFrames > 90 && quality > 0.62) {
      quality = M.max(0.62, quality - 0.12);
      slowFrames = 0;
      needRebuild = true;
    }
    requestAnimationFrame(frame);
  }

  function update(dt) {
    N4.world.update(dt);
    N4.scene.update(dt);
    N4.house.update(dt);
    N4.pieces.update(dt);
    N4.fx.update(dt);
    N4.girl.update(dt);
    N4.creatures.update(dt);
    N4.ui.update(dt);
    N4.ui.updateAutos(dt);
  }

  const sortList = [];
  function render() {
    const V = N4.view;
    const W = N4.world;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(N4.scene.skyC, 0, 0);
    ctx.setTransform(V.S, 0, 0, V.S, V.ox * V.S, V.oy * V.S);
    N4.scene.drawSkyDyn(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(N4.scene.hillsC, 0, 0);
    ctx.setTransform(V.S, 0, 0, V.S, V.ox * V.S, V.oy * V.S);
    N4.scene.drawTrees(ctx);
    N4.scene.drawDecal(ctx);
    N4.fx.drawPuddles(ctx);
    N4.scene.drawSprouts(ctx);
    N4.house.drawShadow(ctx);

    // 奥行きでならべる
    sortList.length = 0;
    const H = N4.house;
    for (const p of N4.pieces.list) {
      if (p.held) continue;
      sortList.push({ y: p.y, p, draw: null });
    }
    if (!N4.girl.inside && !N4.girl.onRoof && !N4.girl.held) sortList.push({ y: N4.girl.y, draw: (x) => N4.girl.draw(x) });
    N4.creatures.collect(sortList);
    const back = [], front = [];
    for (const o of sortList) {
      const by = H.baselineY(o.p ? o.p.x : o.d ? o.d.x : 0);
      if (!o.perch && o.y < (o.p ? by - 2 : by - 2) && (o.p ? H.footprintNear(o.p.x, o.y, 0) : false)) back.push(o);
      else front.push(o);
    }
    back.sort((a, b) => a.y - b.y);
    front.sort((a, b) => a.y - b.y);
    for (const o of back) o.p ? N4.pieces.drawPiece(ctx, o.p) : o.draw(ctx);
    H.draw(ctx);
    if (N4.girl.onRoof) N4.girl.draw(ctx);
    N4.fx.drawCrumbs(ctx);
    for (const o of front) o.p ? N4.pieces.drawPiece(ctx, o.p) : o.draw(ctx);
    N4.creatures.drawAir(ctx);
    N4.fx.drawParts(ctx);
    N4.scene.drawNearClouds(ctx);
    N4.fx.drawWeather(ctx);
    N4.scene.drawForeground(ctx);
    N4.ui.drawBasket(ctx);
    N4.ui.drawAutos(ctx);
    for (const p of N4.pieces.list) if (p.held) N4.pieces.drawPiece(ctx, p);
    if (N4.girl.held) N4.girl.draw(ctx);
    if (N4.pup.held) N4.pup.draw(ctx);
    // 光
    W.applyLight(ctx);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(N4.scene.vig, 0, 0, V.W, V.H);
    ctx.restore();
    N4.scene.drawNightSky(ctx, W.night);
    H.drawGlow(ctx, W.night);
    N4.creatures.drawGlow(ctx, W.night);
    N4.ui.drawHints(ctx);
  }

  // テスト用のぞき窓
  window.__n4 = N4;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
