(function () {
  const Hana = (window.Hana = window.Hana || {});

  function boot() {
    const canvas = document.getElementById('stage');
    if (!canvas) return;

    // Pre-bake tactile 3D normal-mapped polymer-clay sprites once at startup
    const assets = Hana.ClayBakery.bakeAll();
    const audio = new Hana.Audio();
    const world = new Hana.World(audio);
    const cast = new Hana.Cast(world, audio);
    const renderer = new Hana.Renderer(canvas, assets, world, cast);
    const input = new Hana.Input(canvas, renderer, world, cast, audio);

    // Expose handle cleanly for automated diagnostics if ever inspected (no on-screen UI!)
    window.__hanaDebug = { world, cast, renderer };

    function handleResize() {
      const w = window.innerWidth || 1024;
      const h = window.innerHeight || 768;
      // Cap DPR to 2 for locked 60fps on iPad Pro 2020 Safari
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.resize(w, h, dpr);
    }

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    handleResize();

    let lastTime = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      input.update(dt);
      world.update(dt);
      cast.update(dt);
      renderer.render();

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
