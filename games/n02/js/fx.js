// fx.js — particles: caramel drops, bubbles, crumbs, ripples, sparkles, steam, emotion icons, confetti
(function () {
  'use strict';
  const G = window.G, M = G.M, TAU = M.TAU;
  const F = (G.FX = { list: [], bubbles: [] });
  const pr = [0, 0, 0, 0];

  // world-space caramel drop (lands on pudding or plate and leaves a mark)
  F.drop = function (x, y, z, r, opts) {
    F.list.push(Object.assign({ k: 'drop', x, y, z, vx: 0, vy: -0.2, vz: 0, r: r || 0.03, age: 0, milk: 0 }, opts || {}));
  };
  F.crumb = function (x, y, z, vx, vy, vz, r, car) {
    F.list.push({ k: 'crumb', x, y, z, vx, vy, vz, r: r || 0.05, age: 0, car: car || 0, spin: Math.random() * TAU });
  };
  F.ripple = function (sx, sy, size, col) {
    F.list.push({ k: 'ripple', sx, sy, age: 0, size: size || 30, col: col || 'rgba(255,240,220,' });
  };
  F.sparkle = function (sx, sy, n, col) {
    for (let i = 0; i < (n || 6); i++)
      F.list.push({ k: 'spark', sx, sy, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.8) * 160, age: 0, life: 0.6 + Math.random() * 0.5, s: 4 + Math.random() * 5, col: col || '#fff6d0' });
  };
  F.icon = function (sx, sy, type, s, opt) {
    F.list.push(Object.assign({ k: 'icon', type, sx, sy, vx: (Math.random() - 0.5) * 20, vy: -40, age: 0, life: 1.6, s: s || 1 }, opt || {}));
  };
  F.steam = function (sx, sy, s) {
    F.list.push({ k: 'steam', sx, sy, vx: (Math.random() - 0.5) * 10, vy: -30 - Math.random() * 20, age: 0, life: 2.6, s: s || 1 });
  };
  F.confetti = function (sx, sy, n) {
    const cols = ['#ff9fb8', '#9fd8ff', '#fff07a', '#b6f0a8', '#d6b4ff', '#ffb37a'];
    for (let i = 0; i < (n || 24); i++)
      F.list.push({ k: 'conf', sx, sy, vx: (Math.random() - 0.5) * 420, vy: -200 - Math.random() * 260, age: 0, life: 2.4, a: Math.random() * TAU, va: (Math.random() - 0.5) * 12, col: M.pick(cols) });
  };
  F.puff = function (sx, sy, col) {
    for (let i = 0; i < 6; i++) F.list.push({ k: 'puff', sx, sy, vx: Math.cos(i) * 60, vy: Math.sin(i) * 40 - 20, age: 0, life: 0.6, col: col || 'rgba(255,255,255,' });
  };
  // bubble on the pudding surface: grows and pops
  F.bubble = function (u, v, size) {
    if (F.bubbles.length > 20) return;
    F.bubbles.push({ u, v, age: 0, life: 1.5 + Math.random() * 2.5, size: size || (0.6 + Math.random() * 0.8) });
  };

  F.update = function (dt, t) {
    const pud = G.pud, L = F.list;
    for (let n = L.length - 1; n >= 0; n--) {
      const p = L[n];
      p.age += dt;
      if (p.k === 'drop' || p.k === 'crumb') {
        p.vy -= 9.8 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const r = Math.hypot(p.x, p.z);
        const u = M.wrap01(Math.atan2(p.x, p.z) / TAU);
        let landed = false;
        if (p.y > 0.02 && p.y < pud.H * pud.hScale * 1.02) {
          // approximate v from height
          const v = M.clamp(p.y / (pud.H * pud.hScale), 0.02, 0.97);
          if (r < pud.radiusAt(u, v) + 0.02) {
            landed = true;
            if (p.k === 'drop') {
              if (p.milk) pud.addCream(u, v, 0.02);
              else { pud.paint(pud.C, u, v, 0.05 + p.r, 0.9, 0); if (p.r > 0.025 && Math.random() < 0.5) pud.spawnAgent(u, v, 0.02 + p.r, 0.05); }
            } else {
              // crumbs bounce off the slope and roll down to the plate
              const nx = p.x / (r || 1), nz = p.z / (r || 1);
              p.x = nx * (pud.radiusAt(u, v) + 0.03); p.z = nz * (pud.radiusAt(u, v) + 0.03);
              p.vx = nx * 0.9 + p.vx * 0.3; p.vz = nz * 0.9 + p.vz * 0.3; p.vy = Math.abs(p.vy) * 0.25;
              landed = false;
            }
          }
        }
        if (!landed && p.y <= 0.01) {
          landed = true;
          if (p.k === 'drop') {
            G.pool.addDisk(p.x, p.z, 0.05 + p.r * 1.2, 0.5 + p.r * 4, p.milk ? 0.8 : 0);
            if (G.Audio && Math.random() < 0.5) G.Audio.drip(0.4);
          } else if (G.Items) G.Items.addChunk(p.x, p.r, p.z, p.r, p.car, p.vx * 0.2, 0, p.vz * 0.2);
        }
        if (landed || p.age > 6) L.splice(n, 1);
      } else if (p.k === 'spark' || p.k === 'icon' || p.k === 'steam' || p.k === 'conf' || p.k === 'puff') {
        p.sx += p.vx * dt; p.sy += p.vy * dt;
        if (p.k === 'spark') { p.vy += 300 * dt; p.vx *= 0.96; }
        if (p.k === 'icon') { p.vy *= 0.97; p.vx *= 0.95; if (p.follow) { p.sx = p.follow.sx + (p.ox || 0); } }
        if (p.k === 'conf') { p.vy += 500 * dt; p.vx *= 0.97; p.a += p.va * dt; }
        if (p.k === 'puff') { p.vx *= 0.9; p.vy *= 0.9; }
        if (p.age > p.life) L.splice(n, 1);
      } else if (p.k === 'ripple') {
        if (p.age > 1.0) L.splice(n, 1);
      }
    }
    // surface bubbles
    for (let n = F.bubbles.length - 1; n >= 0; n--) {
      const b = F.bubbles[n];
      b.age += dt;
      if (b.age > b.life) {
        F.bubbles.splice(n, 1);
        const p = G.surfScreen(b.u, b.v, 0.02, pr);
        if (p[3] > 0.05) {
          F.ripple(p[0], p[1], 14 * b.size * G.view.unit, 'rgba(255,225,180,');
          if (G.Audio) G.Audio.pop(b.size);
          // tiny splash of caramel
          pud.paint(pud.C, b.u, b.v, 0.05 * b.size, 0.6, 0);
        }
      }
    }
    // spontaneous bubbles on thick caramel
    if (Math.random() < dt * (G.bubbleRate || 0.25)) {
      const u = M.wrap01((Math.random() - 0.5) * 0.45), v = 0.1 + Math.random() * 0.8;
      if (pud.liqAt(pud.C, u, v) > 0.3) F.bubble(u, v);
    }
  };

  function star(ctx, x, y, r, a) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 ? r * 0.38 : r;
      const an = a + (i * Math.PI) / 4;
      ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    ctx.closePath();
  }
  function heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s * 1.1, y - s * 0.3, x - s * 0.5, y - s * 1.05, x, y - s * 0.45);
    ctx.bezierCurveTo(x + s * 0.5, y - s * 1.05, x + s * 1.1, y - s * 0.3, x, y + s * 0.35);
    ctx.closePath();
  }
  F.heart = heart;
  F.star = star;
  // pictographic icons (no letters): heart, note, star, drop(sweat/tear), anger, cloud, moon, bulb, swirl, spark-lines
  F.drawIcon = function (ctx, type, x, y, s, a) {
    ctx.save();
    ctx.globalAlpha = a;
    const u = G.view.unit * s;
    if (type === 'heart') {
      ctx.fillStyle = '#ff7aa2';
      heart(ctx, x, y, 9 * u);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(x - 4 * u, y - 4 * u, 2 * u, 0, TAU);
      ctx.fill();
    } else if (type === 'note') {
      ctx.fillStyle = '#8a7cf0';
      ctx.strokeStyle = '#8a7cf0';
      ctx.lineWidth = 2.2 * u;
      ctx.beginPath();
      ctx.ellipse(x - 3 * u, y + 5 * u, 4.2 * u, 3.2 * u, -0.4, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 1 * u, y + 4 * u);
      ctx.lineTo(x + 1 * u, y - 9 * u);
      ctx.quadraticCurveTo(x + 6 * u, y - 6 * u, x + 7 * u, y - 2 * u);
      ctx.stroke();
    } else if (type === 'star') {
      ctx.fillStyle = '#ffd84a';
      star(ctx, x, y, 9 * u, -Math.PI / 2);
      ctx.fill();
    } else if (type === 'sweat' || type === 'tear') {
      ctx.fillStyle = type === 'sweat' ? '#9fd6ff' : '#7cc4ff';
      ctx.beginPath();
      ctx.moveTo(x, y - 6 * u);
      ctx.quadraticCurveTo(x + 5 * u, y + 1 * u, x, y + 5 * u);
      ctx.quadraticCurveTo(x - 5 * u, y + 1 * u, x, y - 6 * u);
      ctx.fill();
    } else if (type === 'anger') {
      ctx.strokeStyle = '#ff4a5a';
      ctx.lineWidth = 2.6 * u;
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        const an = k * Math.PI / 2 + Math.PI / 4;
        const cx = x + Math.cos(an) * 5 * u, cy = y + Math.sin(an) * 5 * u;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(an) * 3 * u, cy + Math.sin(an) * 3 * u, 3.5 * u, an + Math.PI * 0.75, an + Math.PI * 1.25);
        ctx.stroke();
      }
    } else if (type === 'cloud') {
      ctx.fillStyle = '#8f8fa8';
      ctx.beginPath();
      ctx.arc(x - 5 * u, y, 5 * u, 0, TAU);
      ctx.arc(x + 1 * u, y - 3 * u, 6 * u, 0, TAU);
      ctx.arc(x + 6 * u, y + 1 * u, 4.5 * u, 0, TAU);
      ctx.fill();
    } else if (type === 'moon') {
      ctx.fillStyle = '#ffe58a';
      ctx.beginPath();
      ctx.arc(x, y, 7 * u, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x + 4 * u, y - 3 * u, 6 * u, 0, TAU);
      ctx.fill();
    } else if (type === 'bulb') {
      ctx.fillStyle = '#fff07a';
      ctx.beginPath();
      ctx.arc(x, y - 2 * u, 6 * u, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#d8c070';
      ctx.fillRect(x - 3 * u, y + 3 * u, 6 * u, 3 * u);
      ctx.strokeStyle = '#ffe14a';
      ctx.lineWidth = 1.5 * u;
      for (let k = 0; k < 5; k++) {
        const an = -Math.PI / 2 + (k - 2) * 0.6;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(an) * 9 * u, y - 2 * u + Math.sin(an) * 9 * u);
        ctx.lineTo(x + Math.cos(an) * 12 * u, y - 2 * u + Math.sin(an) * 12 * u);
        ctx.stroke();
      }
    } else if (type === 'swirl') {
      ctx.strokeStyle = '#a08cff';
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      for (let k = 0; k < 30; k++) {
        const an = k * 0.45, rr = k * 0.28 * u;
        ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
      }
      ctx.stroke();
    } else if (type === 'spark') {
      ctx.strokeStyle = '#ffb84a';
      ctx.lineWidth = 2.4 * u;
      ctx.lineCap = 'round';
      for (let k = 0; k < 5; k++) {
        const an = -Math.PI / 2 + (k - 2) * 0.5;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(an) * 6 * u, y + Math.sin(an) * 6 * u);
        ctx.lineTo(x + Math.cos(an) * 12 * u, y + Math.sin(an) * 12 * u);
        ctx.stroke();
      }
    } else if (type === 'dots') {
      ctx.fillStyle = '#8a7a70';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(x + (k - 1) * 6 * u, y, 2 * u, 0, TAU);
        ctx.fill();
      }
    } else if (type === 'cherry') {
      G.Items.drawCherry2D(ctx, x, y, 7 * u, true);
    }
    ctx.restore();
  };

  F.draw = function (ctx, t) {
    const u = G.view.unit;
    for (const b of F.bubbles) {
      const p = G.surfScreen(b.u, b.v, 0.02, pr);
      if (p[3] < 0.05) continue;
      const k = Math.min(1, b.age / b.life);
      const r = (2 + 7 * Math.sqrt(k)) * b.size * u;
      const g = ctx.createRadialGradient(p[0] - r * 0.3, p[1] - r * 0.4, r * 0.1, p[0], p[1], r);
      g.addColorStop(0, 'rgba(255,245,225,0.9)');
      g.addColorStop(0.4, 'rgba(236,160,80,0.55)');
      g.addColorStop(1, 'rgba(190,100,30,0.65)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p[0], p[1] - r * 0.6, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(p[0] - r * 0.35, p[1] - r * 1.0, r * 0.25, r * 0.16, -0.5, 0, TAU);
      ctx.fill();
    }
    for (const p of F.list) {
      if (p.k === 'drop' || p.k === 'crumb') {
        const s = G.project(p.x, p.y, p.z, pr);
        const r = (p.r / s[2]) * G.view.H * 1.25;
        if (p.k === 'drop') {
          const g = ctx.createRadialGradient(s[0] - r * 0.3, s[1] - r * 0.3, r * 0.1, s[0], s[1], r);
          g.addColorStop(0, p.milk ? '#ffffff' : '#ffd29a');
          g.addColorStop(0.5, p.milk ? '#f6eee4' : '#d47a2c');
          g.addColorStop(1, p.milk ? '#dccfc0' : '#9a4c10');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(s[0], s[1] - r * 2.2);
          ctx.quadraticCurveTo(s[0] + r, s[1] - r * 0.4, s[0] + r, s[1]);
          ctx.arc(s[0], s[1], r, 0, Math.PI);
          ctx.quadraticCurveTo(s[0] - r, s[1] - r * 0.4, s[0], s[1] - r * 2.2);
          ctx.fill();
        } else {
          const g = ctx.createRadialGradient(s[0] - r * 0.3, s[1] - r * 0.3, r * 0.1, s[0], s[1], r);
          g.addColorStop(0, '#fff0c8');
          g.addColorStop(0.6, p.car > 0.4 ? '#d98d45' : '#eebc72');
          g.addColorStop(1, '#b97a3a');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(s[0], s[1], r, r * 0.85, p.spin + p.age * 4, 0, TAU);
          ctx.fill();
        }
      } else if (p.k === 'ripple') {
        const k = p.age;
        ctx.strokeStyle = p.col + (1 - k) * 0.8 + ')';
        ctx.lineWidth = 2.5 * (1 - k) + 0.5;
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, p.size * (0.3 + k), p.size * (0.3 + k) * 0.45, 0, 0, TAU);
        ctx.stroke();
      } else if (p.k === 'spark') {
        const a = 1 - p.age / p.life;
        ctx.fillStyle = p.col;
        ctx.globalAlpha = a;
        star(ctx, p.sx, p.sy, p.s * u * (0.5 + a * 0.5), p.age * 5);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.k === 'icon') {
        const a = Math.min(1, (p.life - p.age) * 2.5, p.age * 6);
        const pop = p.age < 0.2 ? M.easeOutBack(p.age / 0.2) : 1;
        F.drawIcon(ctx, p.type, p.sx, p.sy, p.s * pop * 1.35, a);
      } else if (p.k === 'steam') {
        const a = (1 - p.age / p.life) * 0.45;
        const r = (8 + p.age * 16) * u * p.s;
        const g = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, r);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.sx + Math.sin(p.age * 2 + p.vx) * 6 * u, p.sy, r, 0, TAU);
        ctx.fill();
      } else if (p.k === 'conf') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (p.life - p.age) * 2);
        ctx.translate(p.sx, p.sy);
        ctx.rotate(p.a);
        ctx.fillStyle = p.col;
        ctx.fillRect(-4 * u, -2 * u, 8 * u, 4 * u * Math.abs(Math.cos(p.a * 2)));
        ctx.restore();
      } else if (p.k === 'puff') {
        const a = 1 - p.age / p.life;
        ctx.fillStyle = p.col + a * 0.7 + ')';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, (4 + p.age * 20) * u, 0, TAU);
        ctx.fill();
      }
    }
  };
})();
