(function (global) {
  'use strict';

  const NS = (global.SakanaV2 = global.SakanaV2 || {});
  const { clamp, damp, angleDiff } = NS.M;

  class InputManager {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.cb = callbacks || {};

      this.activePointerId = null;
      this.isDown = false;
      this.isDragging = false;
      this.startX = 0;
      this.startY = 0;
      this.lastX = 0;
      this.lastY = 0;
      this.lastMoveTime = 0;
      this.dragSpeed = 0;
      this.strokePoints = [];

      // Timing & Mood history (Axis 2)
      this.tapTimes = [];
      this.mood = 0; // -1 (calm) .. 0 (normal) .. +1 (excited)
      this.lastInteractionTime = 0;
      this.idleSeconds = 0;
      this.curiosity = 0; // 0..1 ramps up after 5s of stillness

      // Spatial distribution history (Axis 4)
      this.biasX = 0; // -1..+1
      this.biasY = 0; // -1..+1

      // Active water-current flow nodes created by dragging
      this.flowNodes = [];
      // Visible tap ripples
      this.ripples = [];

      this._bind();
    }

    _getCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    _bind() {
      const el = this.canvas;
      el.addEventListener('pointerdown', (e) => this._onDown(e), { passive: false });
      el.addEventListener('pointermove', (e) => this._onMove(e), { passive: false });
      el.addEventListener('pointerup', (e) => this._onUp(e), { passive: false });
      el.addEventListener('pointercancel', (e) => this._onUp(e), { passive: false });

      // Prevent Safari bounce / gesture zoom
      el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
      el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    _onDown(e) {
      e.preventDefault();
      if (this.cb.onFirstGesture) this.cb.onFirstGesture();

      const now = performance.now() * 0.001;
      const p = this._getCoords(e);

      // Multi-touch friendly: if another finger taps quickly while one is held, still count as a fun tap!
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) {
        this._registerTap(p.x, p.y, now);
        return;
      }

      this.activePointerId = e.pointerId;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch (_) {}

      this.isDown = true;
      this.isDragging = false;
      this.startX = p.x;
      this.startY = p.y;
      this.lastX = p.x;
      this.lastY = p.y;
      this.lastMoveTime = now;
      this.strokePoints = [{ x: p.x, y: p.y, t: now }];
      this.lastInteractionTime = now;
      this.idleSeconds = 0;
    }

    _onMove(e) {
      if (!this.isDown || e.pointerId !== this.activePointerId) return;
      e.preventDefault();

      const now = performance.now() * 0.001;
      const p = this._getCoords(e);
      const dx = p.x - this.lastX;
      const dy = p.y - this.lastY;
      const stepDist = Math.hypot(dx, dy);
      if (stepDist < 2) return;

      const dt = Math.max(0.008, now - this.lastMoveTime);
      const speed = stepDist / dt;
      this.dragSpeed = damp(this.dragSpeed, speed, 14, dt);

      const totalFromStart = Math.hypot(p.x - this.startX, p.y - this.startY);
      if (!this.isDragging && totalFromStart > 18) {
        this.isDragging = true;
      }

      if (this.isDragging) {
        this.lastInteractionTime = now;
        this.idleSeconds = 0;

        // Add flow-field current node
        const vx = clamp(dx / dt, -1400, 1400);
        const vy = clamp(dy / dt, -1400, 1400);
        this.flowNodes.push({
          x: p.x,
          y: p.y,
          vx,
          vy,
          age: 0,
          maxAge: 1.35,
          strength: clamp(speed / 440, 0.45, 2.0)
        });
        if (this.flowNodes.length > 42) {
          this.flowNodes.shift();
        }

        // Update spatial bias gently along drag too
        const w = Math.max(1, this.canvas.clientWidth);
        const h = Math.max(1, this.canvas.clientHeight);
        this.biasX = clamp(this.biasX * 0.985 + ((p.x / w) * 2 - 1) * 0.015, -1, 1);
        this.biasY = clamp(this.biasY * 0.985 + ((p.y / h) * 2 - 1) * 0.015, -1, 1);

        if (this.strokePoints.length === 0 || stepDist > 10) {
          this.strokePoints.push({ x: p.x, y: p.y, t: now });
          if (this.strokePoints.length > 80) this.strokePoints.shift();
        }

        if (this.cb.onDrag) {
          this.cb.onDrag(p.x, p.y, vx, vy, speed);
        }
      }

      this.lastX = p.x;
      this.lastY = p.y;
      this.lastMoveTime = now;
    }

    _onUp(e) {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();

      const now = performance.now() * 0.001;
      const p = this._getCoords(e);

      if (!this.isDragging) {
        this._registerTap(p.x, p.y, now);
      } else {
        const pattern = this._classifyStroke(this.strokePoints);
        if (pattern && this.cb.onFormationGesture) {
          const first = this.strokePoints[0];
          const last = this.strokePoints[this.strokePoints.length - 1];
          const dir = last && first && last.x - first.x < -12 ? -1 : 1;
          this.cb.onFormationGesture(pattern, p.x, p.y, { dir });
        }
        // Let residual drag currents dissipate swiftly so the newly formed shape locks in cleanly
        for (let i = 0; i < this.flowNodes.length; i++) {
          const n = this.flowNodes[i];
          n.maxAge = Math.min(n.maxAge, n.age + 0.42);
        }
      }

      this.isDown = false;
      this.isDragging = false;
      this.activePointerId = null;
      this.strokePoints = [];
    }

    _registerTap(x, y, now) {
      this.lastInteractionTime = now;
      this.idleSeconds = 0;

      // Record tap time for Mood cadence analysis (Axis 2)
      this.tapTimes.push(now);
      if (this.tapTimes.length > 8) this.tapTimes.shift();

      if (this.tapTimes.length >= 2) {
        const lastGap = now - this.tapTimes[this.tapTimes.length - 2];
        if (lastGap < 0.42) {
          // Fast repeated tapping -> excited!
          this.mood = clamp(this.mood + 0.28, -1, 1);
        } else if (lastGap > 1.05) {
          // Slow gentle tapping -> calm & plankton feeding!
          this.mood = clamp(this.mood - 0.34, -1, 1);
        } else {
          // Moderate tapping -> drift softly toward lively normal
          this.mood = damp(this.mood, 0.12, 0.35, 1);
        }
      }

      // Record spatial tap distribution (Axis 4)
      const w = Math.max(1, this.canvas.clientWidth);
      const h = Math.max(1, this.canvas.clientHeight);
      const nx = clamp((x / w) * 2 - 1, -1, 1);
      const ny = clamp((y / h) * 2 - 1, -1, 1);
      this.biasX = clamp(this.biasX * 0.78 + nx * 0.22, -1, 1);
      this.biasY = clamp(this.biasY * 0.78 + ny * 0.22, -1, 1);

      // Visual golden ripple ring at tap location
      this.ripples.push({
        x,
        y,
        r: 8,
        maxR: 74 + Math.max(0, this.mood) * 26,
        alpha: 0.75
      });

      if (this.cb.onTap) {
        this.cb.onTap(x, y, this.mood);
      }
    }

    // Classify drag trajectory into one of the 4 formations:
    // circle -> vortex, horizontal -> whale, zigzag -> ribbon, vertical/arch -> heart
    _classifyStroke(pts) {
      if (!pts || pts.length < 4) return null;

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      let pathLen = 0;
      let signedTurn = 0;
      let absTurn = 0;
      let signFlips = 0;
      let lastSign = 0;
      let prevAngle = null;

      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;

        if (i > 0) {
          const dx = pt.x - pts[i - 1].x;
          const dy = pt.y - pts[i - 1].y;
          const seg = Math.hypot(dx, dy);
          if (seg > 5) {
            pathLen += seg;
            const ang = Math.atan2(dy, dx);
            if (prevAngle !== null) {
              const d = angleDiff(prevAngle, ang);
              signedTurn += d;
              absTurn += Math.abs(d);
              const sgn = d > 0.22 ? 1 : d < -0.22 ? -1 : 0;
              if (sgn !== 0) {
                if (lastSign !== 0 && sgn !== lastSign) signFlips++;
                lastSign = sgn;
              }
            }
            prevAngle = ang;
          }
        }
      }

      if (pathLen < 52) return null;

      const bboxW = Math.max(1, maxX - minX);
      const bboxH = Math.max(1, maxY - minY);
      const startEndDist = Math.hypot(
        pts[pts.length - 1].x - pts[0].x,
        pts[pts.length - 1].y - pts[0].y
      );

      // 1. Circle / spiral loop -> VORTEX
      if (Math.abs(signedTurn) > 2.25 && Math.abs(signedTurn) / Math.max(0.01, absTurn) > 0.60) {
        return 'vortex';
      }
      if (startEndDist < pathLen * 0.38 && bboxW > 45 && bboxH > 45 && signFlips <= 1) {
        return 'vortex';
      }

      // 2. Zigzag / wavy reversal -> WAVE RIBBON
      if (signFlips >= 2 || (absTurn > 1.9 && Math.abs(signedTurn) < absTurn * 0.55)) {
        return 'ribbon';
      }

      // 3. Predominantly horizontal stroke -> WHALE
      if (bboxW > bboxH * 1.35) {
        return 'whale';
      }

      // 4. Vertical / sweeping arch -> HEART
      return 'heart';
    }

    update(dt) {
      // Decay drag speed cleanly when finger stops moving
      const decayRate = this.isDragging ? 5.5 : 8.5;
      this.dragSpeed = damp(this.dragSpeed, 0, decayRate, dt);

      // Track stillness duration -> curiosity ramps up after 5s!
      if (!this.isDown) {
        this.idleSeconds += dt;
      } else {
        this.idleSeconds = 0;
      }
      const targetCuriosity = this.idleSeconds > 5.0 ? clamp((this.idleSeconds - 5.0) / 4.0, 0, 1) : 0;
      this.curiosity = damp(this.curiosity, targetCuriosity, 1.4, dt);

      // Gentle mood relaxation during pauses (slowly drifts slightly calm if untouched)
      if (this.idleSeconds > 2.5) {
        const restTarget = this.idleSeconds > 6 ? -0.35 : 0;
        this.mood = damp(this.mood, restTarget, 0.22, dt);
      }

      // Gently relax spatial bias when untouched so the formation naturally frames center screen
      if (this.idleSeconds > 6) {
        this.biasX = damp(this.biasX, 0, 0.14, dt);
        this.biasY = damp(this.biasY, 0, 0.14, dt);
      }

      // Age flow nodes
      for (let i = this.flowNodes.length - 1; i >= 0; i--) {
        const n = this.flowNodes[i];
        n.age += dt;
        n.x += n.vx * dt * 0.08;
        n.y += n.vy * dt * 0.08;
        if (n.age >= n.maxAge) {
          this.flowNodes.splice(i, 1);
        }
      }

      // Expand ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.r += (r.maxR - r.r) * Math.min(1, dt * 5.2) + 18 * dt;
        r.alpha -= dt * 0.72;
        if (r.alpha <= 0.01) {
          this.ripples.splice(i, 1);
        }
      }
    }

    // Sample drag water-current velocity at position (x, y)
    sampleFlow(x, y, out) {
      let fx = 0;
      let fy = 0;
      const radiusSq = 210 * 210;
      for (let i = 0; i < this.flowNodes.length; i++) {
        const n = this.flowNodes[i];
        const dx = x - n.x;
        const dy = y - n.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < radiusSq) {
          const life = 1 - n.age / n.maxAge;
          const falloff = 1 - Math.sqrt(d2) / 210;
          const w = falloff * falloff * life * n.strength;
          fx += n.vx * w;
          fy += n.vy * w;
        }
      }
      out.x = fx;
      out.y = fy;
      return out;
    }

    // Render silky golden drag-current streams and tap water ripples
    drawFeedback(ctx, pal) {
      const rim = pal.fishRimBright;

      // Tap ripples
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        ctx.save();
        ctx.strokeStyle = `rgba(${rim[0]},${rim[1]},${rim[2]},${(r.alpha * 0.52).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${rim[0]},${rim[1]},${rim[2]},${(r.alpha * 0.22).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r * 0.68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Silky drag current ribbons
      if (this.flowNodes.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < this.flowNodes.length; i++) {
          const a = this.flowNodes[i - 1];
          const b = this.flowNodes[i];
          if (Math.hypot(b.x - a.x, b.y - a.y) > 120) continue;
          const life = clamp(1 - b.age / b.maxAge, 0, 1);
          const alpha = life * life * 0.28;
          ctx.strokeStyle = `rgba(${rim[0]},${rim[1]},${rim[2]},${alpha.toFixed(3)})`;
          ctx.lineWidth = 2 + life * 5;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  NS.InputManager = InputManager;
})(window);
