(function (global) {
  'use strict';

  const M = (global.MufflerApp = global.MufflerApp || {});

  // Forgiving, child-friendly Pointer Events input grammar:
  // 1) Circular drag anywhere -> +1 wrap per ~310 deg loop (speed & size -> Axis 1 knit pattern!)
  // 2) Tap yarn ball in basket -> change next wrap color (color sequence -> Axis 2 scarf stripes!)
  // 3) Long-press (~0.62s) -> bird delivers patterned yarn ball (Stripes -> Dots -> Zigzag!)
  // 4) Tap giraffe or any animal -> joyful immediate sound & animation!
  class InputController {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.cb = callbacks;

      this.activePointerId = null;
      this.downX = 0;
      this.downY = 0;
      this.downTime = 0;
      this.movedDist = 0;
      this.isDragging = false;

      // Long-press state
      this.holdProgress = 0;
      this.holdTriggered = false;
      this.lastHoldTick = 0;

      // Rolling circular drag gesture state (Gauss-Bonnet tangent winding angle — 100% center-independent!)
      this.trail = []; // [{x, y, t}] screen coords for visual glowing wool ribbon
      this.turnPts = []; // decimated vertices (>= 12px apart) for rock-solid winding angle
      this.cumTurn = 0;
      this.dragArcDist = 0;
      this.dragStartTime = 0;
      this.wrapVisualProgress = 0;

      // Idle time tracker (for gentle wordless circular hint!)
      this.idleSeconds = 0;
      this.hasWrappedOnce = false;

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

    _getPos(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }

    _onDown(e) {
      e.preventDefault();
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;

      this.activePointerId = e.pointerId;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch (_e) {}

      const pos = this._getPos(e);
      this.downX = pos.x;
      this.downY = pos.y;
      this.downTime = performance.now() * 0.001;
      this.movedDist = 0;
      this.isDragging = true;
      this.holdProgress = 0;
      this.holdTriggered = false;
      this.lastHoldTick = 0;
      this.idleSeconds = 0;

      this.trail = [{ x: pos.x, y: pos.y, t: this.downTime }];
      this.turnPts = [{ x: pos.x, y: pos.y }];
      this.cumTurn = 0;
      this.dragArcDist = 0;
      this.dragStartTime = this.downTime;
      this.wrapVisualProgress = 0;

      // Always unlock WebAudio cleanly on very first pointerdown!
      if (this.cb.onFirstGesture) this.cb.onFirstGesture();

      // Immediate hit check for UI icons (bell / giraffe peek) and yarn balls
      if (this.cb.onImmediateTapCheck && this.cb.onImmediateTapCheck(pos.x, pos.y)) {
        // Consume tap cleanly without starting a drag loop
        this.isDragging = false;
        this.holdTriggered = true;
      }
    }

    _onMove(e) {
      if (e.pointerId !== this.activePointerId || !this.isDragging) return;
      e.preventDefault();

      const pos = this._getPos(e);
      const now = performance.now() * 0.001;
      const prev = this.trail[this.trail.length - 1];
      const stepDist = Math.hypot(pos.x - prev.x, pos.y - prev.y);
      if (stepDist < 2.2) return;

      this.movedDist += stepDist;
      this.dragArcDist += stepDist;
      this.idleSeconds = 0;

      // Once user drags past 18px, cancel long-press charge
      if (this.movedDist > 18) {
        this.holdProgress = 0;
      }

      this.trail.push({ x: pos.x, y: pos.y, t: now });
      if (this.trail.length > 36) this.trail.shift();

      // Gauss-Bonnet tangent turning angle: sums signed turns between decimated segments (>= 12px).
      // Any closed loop (circle, oval, toddler swirl, CW or CCW, anywhere on screen) totals exactly +/- 2*PI!
      const lastTurnPt = this.turnPts[this.turnPts.length - 1];
      if (Math.hypot(pos.x - lastTurnPt.x, pos.y - lastTurnPt.y) >= 12) {
        this.turnPts.push({ x: pos.x, y: pos.y });
        if (this.turnPts.length >= 3) {
          const n = this.turnPts.length;
          const a = this.turnPts[n - 3];
          const b = this.turnPts[n - 2];
          const c = this.turnPts[n - 1];
          const v1x = b.x - a.x;
          const v1y = b.y - a.y;
          const v2x = c.x - b.x;
          const v2y = c.y - b.y;
          const cross = v1x * v2y - v1y * v2x;
          const dot = v1x * v2x + v1y * v2y;
          const dTurn = Math.atan2(cross, dot);
          // Ignore sharp 180-degree back-and-forth scribbles; accumulate genuine curved turning!
          if (Math.abs(dTurn) < Math.PI * 0.72) {
            this.cumTurn += dTurn;
          }
        }
        if (this.turnPts.length > 48) this.turnPts.shift();

        const dtElapsed = Math.max(0.05, now - this.dragStartTime);
        const curSpeed = this.dragArcDist / dtElapsed;
        const speedNorm = M.clamp((curSpeed - 180) / 720, 0, 1);

        if (Math.abs(this.cumTurn) > 0.45 && this.cb.onDragProgress) {
          this.cb.onDragProgress(pos.x, pos.y, speedNorm);
        }

        // Forgiving full-loop threshold (~285 degrees = 4.97 rad) + minimum loop circumference 130px
        const WRAP_THRESHOLD = Math.PI * 1.58;
        this.wrapVisualProgress = M.clamp(Math.abs(this.cumTurn) / WRAP_THRESHOLD, 0, 1);

        if (Math.abs(this.cumTurn) >= WRAP_THRESHOLD && this.dragArcDist >= 130) {
          const estRadius = this.dragArcDist / (Math.PI * 2);
          const radiusNorm = M.clamp((estRadius - 30) / 130, 0, 1);
          this.cumTurn = 0;
          this.dragArcDist = 0;
          this.dragStartTime = now;
          this.wrapVisualProgress = 0;
          this.hasWrappedOnce = true;

          if (this.cb.onCircleWrap) {
            this.cb.onCircleWrap(speedNorm, radiusNorm, pos.x, pos.y);
          }
        }
      }
    }

    _onUp(e) {
      if (e.pointerId !== this.activePointerId) return;
      const pos = this._getPos(e);
      const wasShortTap = !this.holdTriggered && this.movedDist < 18 && this.isDragging;

      this.activePointerId = null;
      this.isDragging = false;
      this.holdProgress = 0;
      this.wrapVisualProgress = 0;
      this.trail = [];

      if (wasShortTap && this.cb.onWorldTap) {
        this.cb.onWorldTap(pos.x, pos.y);
      }
    }

    update(dt) {
      if (this.isDragging) {
        this.idleSeconds = 0;
        // Long-press detection (if pointer stayed still < 18px)
        if (!this.holdTriggered && this.movedDist < 18) {
          const heldSec = performance.now() * 0.001 - this.downTime;
          const HOLD_START = 0.14;
          const HOLD_COMPLETE = 0.62;
          if (heldSec > HOLD_START) {
            this.holdProgress = M.clamp((heldSec - HOLD_START) / (HOLD_COMPLETE - HOLD_START), 0, 1);
            if (this.holdProgress - this.lastHoldTick >= 0.22) {
              this.lastHoldTick = this.holdProgress;
              if (this.cb.onHoldTick) this.cb.onHoldTick(this.holdProgress);
            }
            if (this.holdProgress >= 1) {
              this.holdTriggered = true;
              this.isDragging = false;
              this.holdProgress = 0;
              this.trail = [];
              if (this.cb.onLongPress) {
                this.cb.onLongPress(this.downX, this.downY);
              }
            }
          }
        }
      } else {
        this.idleSeconds += dt;
      }
    }

    // Draw tactile glowing wool drag ribbon, long-press stitch ring, and gentle wordless idle circle hint!
    drawOverlays(ctx, viewW, viewH, activeColorIdx, hintScreenPos, time) {
      const col = M.YARN_COLORS[activeColorIdx % M.YARN_COLORS.length];

      // 1. Live glowing braided wool trail behind finger while drawing circles!
      if (this.isDragging && this.trail.length > 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Soft warm outer glow
        ctx.strokeStyle = 'rgba(255, 240, 192, 0.36)';
        ctx.lineWidth = 15;
        ctx.beginPath();
        this.trail.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        // Main colored wool yarn strand
        ctx.strokeStyle = col.light;
        ctx.lineWidth = 7.5;
        ctx.stroke();

        // Twisted yarn stitch dash highlight
        ctx.strokeStyle = col.contrast;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 7]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing yarn puff tip at finger position
        const last = this.trail[this.trail.length - 1];
        ctx.fillStyle = col.light;
        ctx.beginPath();
        ctx.arc(last.x, last.y, 8 + this.wrapVisualProgress * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Long-press radial stitched bloom ring (wordless cue for summoning the pattern bird!)
      if (this.holdProgress > 0.02) {
        const r = 34 + this.holdProgress * 18;
        ctx.save();
        ctx.translate(this.downX, this.downY);
        ctx.strokeStyle = 'rgba(255, 236, 174, 0.35)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffe599';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, r, -Math.PI * 0.5, -Math.PI * 0.5 + this.holdProgress * Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 3. Subtle wordless circular stitch-wisp affordance on startup or after 12s idle!
      const showHint = (!this.hasWrappedOnce && this.idleSeconds > 1.2) || this.idleSeconds > 12;
      if (showHint && !this.isDragging && hintScreenPos) {
        const fade = M.clamp((this.idleSeconds - (this.hasWrappedOnce ? 12 : 1.2)) / 1.4, 0, 1);
        const hx = M.clamp(hintScreenPos.x, 120, viewW - 120);
        const hy = M.clamp(hintScreenPos.y, 120, viewH - 180);
        const orbitR = 64;
        const ang = time * 1.9;

        ctx.save();
        ctx.globalAlpha = fade * 0.72;
        ctx.translate(hx, hy);

        // Soft dashed stitch circle
        ctx.strokeStyle = 'rgba(255, 244, 210, 0.72)';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, orbitR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Trailing glowing wool arc & orbiting wool-wisp showing circular motion!
        ctx.strokeStyle = col.light;
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, orbitR, ang - 1.25, ang);
        ctx.stroke();

        const wx = Math.cos(ang) * orbitR;
        const wy = Math.sin(ang) * orbitR;
        const glow = ctx.createRadialGradient(wx, wy, 2, wx, wy, 18);
        glow.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
        glow.addColorStop(0.55, 'rgba(255, 220, 138, 0.45)');
        glow.addColorStop(1, 'rgba(255, 220, 138, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(wx, wy, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff9ea';
        ctx.beginPath();
        ctx.arc(wx, wy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  M.InputController = InputController;
})(window);
