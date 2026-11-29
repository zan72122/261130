/* boot, view fitting, main loop */
(function () {
  'use strict';
  const N8 = window.N8;
  const { W, H } = N8;
  const glc = document.getElementById('gl'), fxc = document.getElementById('fx');
  const view = (N8.view = { scale: 1, ox: 0, oy: 0, dpr: 1, fxScale: 1, fxOx: 0, fxOy: 0, cssScale: 1, cssOx: 0, cssOy: 0 });
  N8.QUALITY = Math.min(window.devicePixelRatio || 1, 1.5);
  { const sp = /[?&]speed=(\d+)/.exec(location.search); N8.SPEED = sp ? Math.min(8, +sp[1]) : 1; }
  let renderer = null, fx = null;

  function layout() {
    const cw = window.innerWidth, ch = window.innerHeight;
    const dpr = N8.QUALITY;
    glc.width = Math.round(cw * dpr); glc.height = Math.round(ch * dpr);
    const fdpr = Math.min(window.devicePixelRatio || 1, 2);
    fxc.width = Math.round(cw * fdpr); fxc.height = Math.round(ch * fdpr);
    const s = Math.min(cw / W, ch / H);
    view.cssScale = s; view.cssOx = (cw - W * s) / 2; view.cssOy = (ch - H * s) / 2;
    view.dpr = dpr; view.scale = s * dpr; view.ox = view.cssOx * dpr; view.oy = view.cssOy * dpr;
    view.fxScale = s * fdpr; view.fxOx = view.cssOx * fdpr; view.fxOy = view.cssOy * fdpr;
  }
  N8.toWorld = (cx, cy) => [(cx - view.cssOx) / view.cssScale, (cy - view.cssOy) / view.cssScale];

  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

  async function boot() {
    layout();
    await nextFrame();
    const texScale = Math.max(0.75, Math.min(1.42, view.scale * 1.0));
    const t0 = performance.now();
    const art = N8.paintAll(texScale);
    N8.paintMs = performance.now() - t0;
    N8.art = art;
    renderer = N8.renderer = new N8.Renderer(glc);
    renderer.texCanvas('tLand', art.land);
    renderer.texCanvas('tSky', art.sky);
    renderer.texCanvas('tRefl', art.refl);
    renderer.texCanvas('tPaper', art.paper, true);
    N8.initWater(0.46);
    N8.dyn = N8.mkCanvas(W / 3, H / 3);
    N8.dynCtx = N8.dyn.getContext('2d');
    fx = fxc.getContext('2d');
    N8.fx = fx;
    if (N8.worldInit) N8.worldInit();
    document.getElementById('load').style.opacity = 0;
    setTimeout(() => { const l = document.getElementById('load'); if (l) l.remove(); }, 900);
    N8.ready = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }

  let last = 0, frameAvg = 16, slowFor = 0;
  N8.time = 0;
  const prof = (N8.prof = { upd: 0, enc: 0, gl: 0, fx: 0, frames: 0 });
  function loop(now) {
    requestAnimationFrame(loop);
    const p0 = performance.now();
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) dt = 1 / 60; if (dt > 0.05) dt = 0.05;
    N8.time += dt; N8.now = N8.time;
    frameAvg = frameAvg * 0.95 + dt * 1000 * 0.05;
    if (frameAvg > 22 && N8.QUALITY > 0.8) { slowFor += dt; if (slowFor > 3) { N8.QUALITY = Math.max(0.75, N8.QUALITY - 0.25); layout(); slowFor = 0; frameAvg = 16; } } else slowFor = 0;
    const steps = N8.SPEED > 1 ? N8.SPEED : 1;
    for (let i = 0; i < steps; i++) {
      if (i > 0) { N8.time += dt; N8.now = N8.time; }
      if (N8.worldUpdate) N8.worldUpdate(dt);
      N8.waterUpdate(dt);
    }
    const p1 = performance.now();
    N8.waterEncode();
    const WV = N8.WAVE, D = N8.DEPTH, PM = N8.PAINTMAP;
    renderer.texData('tWave', WV.NX, WV.NY, WV.tex);
    if (D.dirty) { renderer.texData('tWater', D.DX, D.DY, D.tex); D.dirty = false; }
    if (PM.dirty || !renderer.tex.tPaint) { renderer.texData('tPaint', PM.PX, PM.PY, PM.tex); PM.dirty = false; }
    const TM = N8.TINT; if (TM.dirty || !renderer.tex.tTint) { renderer.texData('tTint', TM.TX, TM.TY, TM.tex); TM.dirty = false; }
    // dynamic reflections
    const dc = N8.dynCtx;
    dc.setTransform(1, 0, 0, 1, 0, 0); dc.clearRect(0, 0, N8.dyn.width, N8.dyn.height);
    dc.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0);
    if (N8.drawReflections) N8.drawReflections(dc);
    renderer.texCanvas('tDyn', N8.dyn);
    const U = N8.U || (N8.U = { skyOff: 0, rainbow: 0, sun: 0, rain: 0, warm: 0, viv: 0.7, flash: 0 });
    U.scale = view.scale; U.ox = view.ox; U.oy = view.oy; U.time = N8.time;
    const p2 = performance.now();
    renderer.draw(U);
    const p3 = performance.now();
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, fxc.width, fxc.height);
    fx.setTransform(view.fxScale, 0, 0, view.fxScale, view.fxOx, view.fxOy);
    if (N8.drawWorld) N8.drawWorld(fx);
    const p4 = performance.now();
    prof.frames++; const k = 0.05; prof.upd += (p1 - p0 - prof.upd) * k; prof.enc += (p2 - p1 - prof.enc) * k; prof.gl += (p3 - p2 - prof.gl) * k; prof.fx += (p4 - p3 - prof.fx) * k;
  }

  window.addEventListener('resize', () => { if (N8.ready) layout(); });
  window.addEventListener('orientationchange', () => setTimeout(() => N8.ready && layout(), 300));
  // block browser gestures
  ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach((e) => document.addEventListener(e, (ev) => ev.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('error', (e) => { (N8.errors = N8.errors || []).push(String(e.message)); });
  boot().catch((e) => { (N8.errors = N8.errors || []).push(String(e && e.stack || e)); console.error(e); });
})();
