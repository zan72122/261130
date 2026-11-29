/* まほうの洗濯機 — washing machine art (cached sprites) */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U, R = N1.Room;
  var MA = (N1.MachineArt = {});

  function sprite(x0, y0, x1, y1, k, fn) {
    var w = x1 - x0, h = y1 - y0;
    var cv = U.canvas(w * k, h * k), g = cv.getContext('2d');
    g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    fn(g);
    return { cv: cv, x: x0, y: y0, w: w, h: h };
  }
  MA.sprite = sprite;

  function bodyPath(g, x0, y0, x1, y1, rt, rb) {
    g.beginPath();
    g.moveTo(x0 + rt, y0);
    g.lineTo(x1 - rt, y0);
    g.arcTo(x1, y0, x1, y0 + rt, rt);
    g.lineTo(x1, y1 - rb);
    g.arcTo(x1, y1, x1 - rb, y1, rb);
    g.lineTo(x0 + rb, y1);
    g.arcTo(x0, y1, x0, y1 - rb, rb);
    g.lineTo(x0, y0 + rt);
    g.arcTo(x0, y0, x0 + rt, y0, rt);
    g.closePath();
  }

  MA.build = function (L, k) {
    var b = L.body, mx = L.mx, my = L.my, RG = L.RG, RO = L.RO;
    var out = {};
    // ---------------- body
    out.body = sprite(b.x0 - 30, b.y0 - 40, b.x1 + b.side + 30, b.y1 + 24, k, function (g) {
      // side/back volume (gives depth on the right and a lit top lip)
      bodyPath(g, b.x0 + b.side, b.y0 - 12, b.x1 + b.side, b.y1 - 6, b.rt, b.rb);
      g.fillStyle = R.lgrad(g, b.x0, 0, b.x1 + b.side, 0, [[0, '#f7efe4'], [0.7, '#e6d8c6'], [0.9, '#cdb9a2'], [1, '#b49d86']]);
      g.fill();
      // front face
      bodyPath(g, b.x0, b.y0, b.x1, b.y1, b.rt, b.rb);
      var gr = g.createRadialGradient(b.x0 + 170, b.y0 + 140, 20, b.x0 + 300, b.y0 + 300, 900);
      gr.addColorStop(0, '#fffbf5');
      gr.addColorStop(0.35, '#f7efe5');
      gr.addColorStop(0.7, '#e7dbcb');
      gr.addColorStop(1, '#cdbba5');
      g.fillStyle = gr;
      g.fill();
      g.save();
      bodyPath(g, b.x0, b.y0, b.x1, b.y1, b.rt, b.rb);
      g.clip();
      // window-light rim on the left
      g.fillStyle = R.lgrad(g, b.x0, 0, b.x0 + 120, 0, [[0, 'rgba(255,230,190,0.55)'], [1, 'rgba(255,230,190,0)']]);
      g.fillRect(b.x0, b.y0, 120, b.y1 - b.y0);
      // warm bottom occlusion
      g.fillStyle = R.lgrad(g, 0, b.y1 - 160, 0, b.y1, [[0, 'rgba(140,90,55,0)'], [1, 'rgba(140,90,55,0.35)']]);
      g.fillRect(b.x0, b.y1 - 160, b.x1 - b.x0, 160);
      // right shade
      g.fillStyle = R.lgrad(g, b.x1 - 160, 0, b.x1, 0, [[0, 'rgba(120,80,50,0)'], [1, 'rgba(120,80,50,0.18)']]);
      g.fillRect(b.x1 - 160, b.y0, 160, b.y1 - b.y0);
      // glossy ceramic highlight along the dome (upper-left)
      g.save();
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 16;
      g.lineCap = 'round';
      g.shadowColor = 'rgba(255,255,255,0.8)';
      g.shadowBlur = 18;
      g.beginPath();
      g.arc(b.x0 + b.rt, b.y0 + b.rt, b.rt - 26, Math.PI * 1.08, Math.PI * 1.38);
      g.stroke();
      g.lineWidth = 6;
      g.beginPath();
      g.arc(b.x0 + b.rt, b.y0 + b.rt, b.rt - 22, Math.PI * 1.45, Math.PI * 1.52);
      g.stroke();
      g.restore();
      // top gloss band
      g.fillStyle = R.lgrad(g, 0, b.y0, 0, b.y0 + 60, [[0, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
      g.fillRect(b.x0, b.y0, b.x1 - b.x0, 60);
      // recess shadow around porthole
      var rg = g.createRadialGradient(mx + 8, my + 10, RO - 12, mx + 8, my + 10, RO + 34);
      rg.addColorStop(0, 'rgba(90,60,40,0.42)');
      rg.addColorStop(1, 'rgba(90,60,40,0)');
      g.fillStyle = rg;
      g.fillRect(mx - RO - 40, my - RO - 40, RO * 2 + 80, RO * 2 + 80);
      g.restore();
      // seat ring
      U.circle(g, mx, my, RO + 4);
      g.strokeStyle = 'rgba(150,120,95,0.35)';
      g.lineWidth = 2;
      g.stroke();
      // gasket (visible when the door is open)
      U.circle(g, mx, my, RG + 14);
      var gg = g.createRadialGradient(mx - 30, my - 40, RG - 10, mx, my, RG + 16);
      gg.addColorStop(0, '#8d8a90');
      gg.addColorStop(0.7, '#5c585e');
      gg.addColorStop(1, '#3f3b40');
      g.fillStyle = gg;
      g.fill();
      U.circle(g, mx, my, RG + 6);
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.lineWidth = 2;
      g.stroke();
      // cut the hole
      g.globalCompositeOperation = 'destination-out';
      U.circle(g, mx, my, RG);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      // dial socket (static part)
      var d = L.dial;
      U.circle(g, d.x, d.y, d.r + 22);
      g.fillStyle = R.rgrad(g, d.x, d.y, d.r, d.r + 24, [[0, 'rgba(120,90,60,0.25)'], [1, 'rgba(120,90,60,0)']]);
      g.fill();
      // led socket
      U.circle(g, L.led.x, L.led.y, 11);
      g.fillStyle = '#d9ccbd';
      g.fill();
      U.circle(g, L.led.x, L.led.y, 7);
      g.fillStyle = '#a99a8a';
      g.fill();
      // feet
      for (var f = 0; f < 2; f++) {
        var fx = f ? b.x1 - 60 : b.x0 + 70;
        U.rr(g, fx - 26, b.y1 - 4, 52, 16, 6);
        g.fillStyle = '#9b8670';
        g.fill();
      }
      // left hinge blocks
      for (var h = -1; h <= 1; h += 2) {
        U.rr(g, mx - RO - 22, my + h * 120 - 18, 26, 36, 8);
        g.fillStyle = R.lgrad(g, mx - RO - 22, 0, mx - RO + 4, 0, [[0, '#cfc7c2'], [0.5, '#f4f1ee'], [1, '#a9a2a0']]);
        g.fill();
      }
    });
    // ---------------- door ring
    out.ring = sprite(mx - RO - 6, my - RO - 6, mx + RO + 20, my + RO + 6, k, function (g) {
      var rIn = RG - 12, rOut = RO;
      g.save();
      g.beginPath();
      g.arc(mx, my, rOut, 0, Math.PI * 2);
      g.arc(mx, my, rIn, 0, Math.PI * 2, true);
      g.closePath();
      g.shadowColor = 'rgba(80,50,30,0.45)';
      g.shadowBlur = 16;
      g.shadowOffsetX = 5;
      g.shadowOffsetY = 8;
      var rg = g.createRadialGradient(mx, my, rIn, mx, my, rOut);
      rg.addColorStop(0, '#b8b9bf');
      rg.addColorStop(0.12, '#eceae6');
      rg.addColorStop(0.45, '#fffdf9');
      rg.addColorStop(0.8, '#efe6da');
      rg.addColorStop(1, '#cbbba7');
      g.fillStyle = rg;
      g.fill();
      g.restore();
      g.save();
      g.beginPath();
      g.arc(mx, my, rOut, 0, Math.PI * 2);
      g.arc(mx, my, rIn, 0, Math.PI * 2, true);
      g.clip();
      // directional light
      g.fillStyle = R.lgrad(g, mx - RO, my - RO, mx + RO, my + RO, [[0, 'rgba(255,248,235,0.55)'], [0.5, 'rgba(255,248,235,0)'], [1, 'rgba(110,75,50,0.28)']]);
      g.fillRect(mx - RO, my - RO, RO * 2, RO * 2);
      // specular arc
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.shadowColor = 'rgba(255,255,255,0.9)';
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(mx, my, (rIn + rOut) / 2 + 6, Math.PI * 1.08, Math.PI * 1.42);
      g.stroke();
      g.lineWidth = 4;
      g.beginPath();
      g.arc(mx, my, (rIn + rOut) / 2 + 4, Math.PI * 0.12, Math.PI * 0.26);
      g.stroke();
      g.restore();
      // inner chrome lip
      g.beginPath();
      g.arc(mx, my, RG + 2, 0, Math.PI * 2);
      g.arc(mx, my, RG - 12, 0, Math.PI * 2, true);
      g.fillStyle = R.lgrad(g, mx - RG, my - RG, mx + RG, my + RG, [[0, '#ffffff'], [0.35, '#c9ccd4'], [0.6, '#f4f5f8'], [1, '#868b96']]);
      g.fill();
      U.circle(g, mx, my, RG - 12);
      g.strokeStyle = 'rgba(50,55,70,0.55)';
      g.lineWidth = 2;
      g.stroke();
      // handle on the right
      U.rr(g, mx + RO - 26, my - 46, 40, 92, 18);
      g.fillStyle = R.lgrad(g, mx + RO - 26, 0, mx + RO + 14, 0, [[0, '#f8f4ef'], [0.6, '#e4dbd0'], [1, '#bcae9e']]);
      g.fill();
      U.rr(g, mx + RO - 16, my - 30, 14, 60, 7);
      g.fillStyle = 'rgba(150,130,115,0.35)';
      g.fill();
    });
    // ---------------- glass reflections
    out.glass = sprite(mx - RG, my - RG, mx + RG, my + RG, k, function (g) {
      g.save();
      U.circle(g, mx, my, RG - 10);
      g.clip();
      // edge darkening (glass thickness)
      var eg = g.createRadialGradient(mx, my, RG * 0.75, mx, my, RG - 10);
      eg.addColorStop(0, 'rgba(30,40,60,0)');
      eg.addColorStop(1, 'rgba(30,40,60,0.32)');
      g.fillStyle = eg;
      g.fillRect(mx - RG, my - RG, RG * 2, RG * 2);
      // window reflection crescent
      g.beginPath();
      g.arc(mx, my, RG * 0.86, Math.PI * 1.02, Math.PI * 1.45);
      g.arc(mx + 26, my + 26, RG * 0.8, Math.PI * 1.45, Math.PI * 1.02, true);
      g.closePath();
      g.fillStyle = R.lgrad(g, mx - RG, my - RG, mx, my, [[0, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0.05)']]);
      g.fill();
      // little window panes reflection
      g.fillStyle = 'rgba(255,250,235,0.22)';
      g.beginPath();
      g.ellipse(mx - RG * 0.45, my - RG * 0.5, 34, 58, 0.6, 0, Math.PI * 2);
      g.fill();
      // lower right faint reflection
      g.strokeStyle = 'rgba(255,255,255,0.2)';
      g.lineWidth = 14;
      g.beginPath();
      g.arc(mx, my, RG * 0.88, Math.PI * 0.08, Math.PI * 0.38);
      g.stroke();
      // specular spot
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      g.ellipse(mx - RG * 0.56, my - RG * 0.62, 16, 7, -0.75, 0, Math.PI * 2);
      g.fill();
      // condensation droplets
      var r = U.rng(21);
      for (var i = 0; i < 46; i++) {
        var a = r() * Math.PI * 2, d = RG * (0.55 + r() * 0.4);
        var x = mx + Math.cos(a) * d, y = my + Math.sin(a) * d, s = 1.5 + r() * 3.2;
        U.circle(g, x, y, s);
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fill();
        U.circle(g, x - s * 0.3, y - s * 0.3, s * 0.4);
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.fill();
      }
      g.restore();
    });
    return out;
  };

  // dynamic dial: the knob shows the current mode as a little picture (no text)
  MA.drawDial = function (g, L, ang, mode, cols, pulse) {
    var d = L.dial;
    // four tick dots
    for (var i = 0; i < 4; i++) {
      var a = [-2.3, -0.8, 0.8, 2.3][i] - Math.PI / 2;
      U.circle(g, d.x + Math.cos(a) * (d.r + 7), d.y + Math.sin(a) * (d.r + 7), i === mode ? 3.4 : 2.2);
      g.fillStyle = i === mode ? U.css(cols[i]) : 'rgba(170,150,130,0.7)';
      g.fill();
    }
    g.save();
    g.translate(d.x, d.y);
    U.circle(g, 0, 0, d.r + 2);
    g.fillStyle = 'rgba(120,90,60,0.25)';
    g.fill();
    U.circle(g, 0, 0, d.r);
    g.fillStyle = R.rgrad(g, -6, -8, 2, d.r, [[0, '#ffffff'], [0.6, '#ece6df'], [1, '#bdb0a2']]);
    g.fill();
    g.save();
    g.rotate(ang);
    U.rr(g, -2.5, -d.r + 2, 5, 7, 2.5);
    g.fillStyle = U.css(cols[mode]);
    g.fill();
    g.restore();
    U.circle(g, 0, 0, d.r - 7);
    g.fillStyle = U.css(U.mix(cols[mode], [1, 1, 1], 0.35));
    g.fill();
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    if (mode === 0) {
      g.beginPath(); g.moveTo(-5, 5); g.quadraticCurveTo(0, -7, 6, -6); g.quadraticCurveTo(4, 3, -5, 5); g.stroke();
    } else if (mode === 1) {
      g.beginPath(); g.moveTo(-6, 1); g.quadraticCurveTo(-3, -4, 0, 1); g.quadraticCurveTo(3, 6, 6, 1); g.stroke();
    } else if (mode === 2) {
      U.circle(g, -2.5, 1.5, 3.2); g.stroke(); U.circle(g, 3.5, -3, 2.2); g.stroke();
    } else {
      N1.Items.star4(g, 0, 0, 6.5, '#fff');
    }
    g.restore();
    if (pulse > 0) {
      U.circle(g, d.x, d.y, d.r + 4 + pulse * 12);
      g.strokeStyle = 'rgba(255,255,255,' + pulse * 0.7 + ')';
      g.lineWidth = 2;
      g.stroke();
    }
  };
})();
