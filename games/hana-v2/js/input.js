(function () {
  const Hana = (window.Hana = window.Hana || {});

  class InputController {
    constructor(canvas, renderer, world, cast, audio) {
      this.canvas = canvas;
      this.renderer = renderer;
      this.world = world;
      this.cast = cast;
      this.audio = audio;

      this.pointerId = null;
      this.downTime = 0;
      this.startX = 0;
      this.startY = 0;
      this.curX = 0;
      this.curY = 0;
      this.mode = 'idle'; // 'idle' | 'pending' | 'stroke' | 'rain'
      this.startedOnMound = false;
      this.lastFrameTime = performance.now();

      this._bindEvents();
    }

    _bindEvents() {
      const c = this.canvas;
      c.addEventListener('pointerdown', (e) => this._onDown(e), { passive: false });
      c.addEventListener('pointermove', (e) => this._onMove(e), { passive: false });
      c.addEventListener('pointerup', (e) => this._onUp(e), { passive: false });
      c.addEventListener('pointercancel', (e) => this._onUp(e), { passive: false });
      c.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    _isOnEarthMound(worldPos) {
      const moundY = this.world.getMoundY(worldPos.x);
      return worldPos.y <= moundY + 26;
    }

    _onDown(e) {
      e.preventDefault();
      this.audio.unlock();

      if (this.pointerId !== null) return;
      this.pointerId = e.pointerId;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        // Ignore if capture unsupported
      }

      const rect = this.canvas.getBoundingClientRect();
      this.startX = e.clientX - rect.left;
      this.startY = e.clientY - rect.top;
      this.curX = this.startX;
      this.curY = this.startY;
      this.downTime = performance.now();
      this.mode = 'pending';

      const wp = this.renderer.screenToWorld(this.startX, this.startY);
      this.startedOnMound = this._isOnEarthMound(wp);
    }

    _onMove(e) {
      if (e.pointerId !== this.pointerId) return;
      e.preventDefault();

      const rect = this.canvas.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      const moveDist = Math.hypot(nx - this.startX, ny - this.startY);
      this.curX = nx;
      this.curY = ny;

      const wp = this.renderer.screenToWorld(nx, ny);

      if (this.mode === 'pending') {
        if (moveDist > 16 && (this.startedOnMound || this._isOnEarthMound(wp))) {
          // Input 1: Dragging across the clay earth mound warms the soil!
          this.mode = 'stroke';
        }
      }

      if (this.mode === 'rain') {
        // Dragging finger gently guides the clay raincloud horizontally!
        this.world.setRain(true, wp.x);
      }
    }

    _onUp(e) {
      if (e.pointerId !== this.pointerId) return;
      e.preventDefault();

      const wp = this.renderer.screenToWorld(this.curX, this.curY);

      if (this.mode === 'pending') {
        // Input 2: Short Tap -> Bloom a new clay flower at tapped height!
        // Also trigger delighted reaction if tapping directly on bunny or mole!
        this.cast.tryTapCharacter(wp.x, wp.y);
        const flower = this.world.bloomAt(wp.x, wp.y);
        this.cast.onFlowerBloomed(flower);
      } else if (this.mode === 'rain') {
        this.world.setRain(false, wp.x);
      }

      this.pointerId = null;
      this.mode = 'idle';
    }

    update(dt) {
      if (this.pointerId === null) return;
      const wp = this.renderer.screenToWorld(this.curX, this.curY);
      const elapsed = performance.now() - this.downTime;

      if (this.mode === 'pending' && elapsed >= 360) {
        // Input 3: Long press -> Clay raincloud & gentle rain!
        this.mode = 'rain';
        this.world.setRain(true, wp.x);
      } else if (this.mode === 'stroke') {
        this.world.strokeSoil(wp.x, wp.y, dt);
        this.cast.onSoilStroked(wp.x);
      } else if (this.mode === 'rain') {
        this.world.setRain(true, wp.x);
      }
    }
  }

  Hana.Input = InputController;
})();
