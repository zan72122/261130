// お菓子パーツのスプライト生成と、小さな記号（ハート・きらきら等）
(function () {
  'use strict';
  const N4 = window.N4;
  const M = Math, TAU = N4.TAU;

  const COL = (N4.COL = {
    cookie: '#dcab6d',
    cookieEdge: '#bf8446',
    cookieIn: '#f1cf98',
    chip: '#5a321f',
    slab: '#d7a463',
    slabEdge: '#b97c41',
    gum: ['#f2899f', '#a6d27c', '#b398dc', '#f5d46b', '#f6a86f', '#ef8a84'],
    disc: ['#f4a6b8', '#b4da95', '#c2a7e3', '#f4df8b', '#f6bb8a', '#a6d8c9'],
    mallow: '#fdfbf6',
    choco: '#7a4a2c',
    chocoL: '#9b6744',
    chocoD: '#55301b',
    star: '#ffd862',
    icingPink: '#f7a3bd',
    caneRed: '#e0464f',
  });

  const art = (N4.art = { SPR: 1.7 });

  // 共有の作業キャンバス
  let scratch = N4.canvas(64, 64), sx = scratch.getContext('2d');
  function getScratch(w, h) {
    if (scratch.width < w || scratch.height < h) {
      scratch = N4.canvas(M.max(w, scratch.width), M.max(h, scratch.height));
      sx = scratch.getContext('2d');
    }
    sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.globalCompositeOperation = 'source-over';
    sx.globalAlpha = 1;
    sx.clearRect(0, 0, w + 2, h + 2);
    return sx;
  }

  // ---------- 形 ----------
  art.heartPath = (x, s, oy) => {
    oy = oy || 0;
    x.moveTo(0, s * 0.95 + oy);
    x.bezierCurveTo(-s * 0.2, s * 0.75 + oy, -s * 1.05, s * 0.25 + oy, -s * 1.0, -s * 0.3 + oy);
    x.bezierCurveTo(-s * 0.95, -s * 0.85 + oy, -s * 0.25, -s * 1.0 + oy, 0, -s * 0.45 + oy);
    x.bezierCurveTo(s * 0.25, -s * 1.0 + oy, s * 0.95, -s * 0.85 + oy, s * 1.0, -s * 0.3 + oy);
    x.bezierCurveTo(s * 1.05, s * 0.25 + oy, s * 0.2, s * 0.75 + oy, 0, s * 0.95 + oy);
    x.closePath();
  };
  art.starPath = (x, r, ri, n, rot) => {
    n = n || 5;
    ri = ri || r * 0.5;
    rot = rot || -M.PI / 2;
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i / (n * 2)) * TAU;
      const rr = i % 2 === 0 ? r : ri;
      pts.push([M.cos(a) * rr, M.sin(a) * rr]);
    }
    // 角を少し丸める
    x.moveTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
    for (let i = 1; i <= pts.length; i++) {
      const p = pts[i % pts.length], q = pts[(i + 1) % pts.length];
      x.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    x.closePath();
  };
  art.gumPath = (x, r) => {
    x.moveTo(-r, r * 0.5);
    x.bezierCurveTo(-r * 1.02, -r * 0.3, -r * 0.62, -r * 0.98, 0, -r * 0.98);
    x.bezierCurveTo(r * 0.62, -r * 0.98, r * 1.02, -r * 0.3, r, r * 0.5);
    x.bezierCurveTo(r * 0.6, r * 0.78, -r * 0.6, r * 0.78, -r, r * 0.5);
    x.closePath();
  };

  // かじり跡：大きな円＋歯形の小円
  art.biteShape = (x, b) => {
    x.moveTo(b.x + b.r, b.y);
    x.arc(b.x, b.y, b.r, 0, TAU);
    const toC = M.atan2(-b.y, -b.x); // ピース中心の方向
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = toC + (i / (n - 1) - 0.5) * 2.0;
      const tx = b.x + M.cos(a) * b.r * 0.98, ty = b.y + M.sin(a) * b.r * 0.98;
      const tr = b.r * 0.26;
      x.moveTo(tx + tr, ty);
      x.arc(tx, ty, tr, 0, TAU);
    }
  };
  // 割れ線（ぎざぎざ）
  art.cutPolyline = (cut, R) => {
    const rnd = N4.srand(cut.seed || 3);
    const tx = -cut.ny, ty = cut.nx;
    const pts = [];
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const s = (i / n - 0.5) * 2.4 * R;
      const j = (rnd() - 0.5) * R * 0.22;
      pts.push([cut.nx * (cut.d + j) + tx * s, cut.ny * (cut.d + j) + ty * s]);
    }
    return pts;
  };

  // ---------- 各素材のベース ----------
  function cookieBase(x, p, rnd) {
    const r = p.r;
    const g = x.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.02);
    g.addColorStop(0, '#f4d29e');
    g.addColorStop(0.65, '#e6b97c');
    g.addColorStop(1, '#cd975a');
    x.fillStyle = g;
    x.beginPath();
    N4.wobbleCircle(x, 0, 0, r, 0.045, 24, rnd);
    x.fill();
    x.strokeStyle = 'rgba(160,100,45,0.25)';
    x.lineWidth = r * 0.06;
    x.beginPath();
    x.arc(0, 0, r * 0.88, 0, TAU);
    x.stroke();
    for (let i = 0; i < r * 1.4; i++) {
      const a = rnd() * TAU, d = M.sqrt(rnd()) * r * 0.85;
      x.fillStyle = rnd() < 0.5 ? 'rgba(160,95,40,0.25)' : 'rgba(255,230,180,0.35)';
      x.beginPath();
      x.arc(M.cos(a) * d, M.sin(a) * d, 0.5 + rnd() * 1.1, 0, TAU);
      x.fill();
    }
    const chips = p.chips || [];
    if (!p.chips) {
      const n = 4 + ((r / 9) | 0);
      for (let i = 0; i < n * 3 && chips.length < n; i++) {
        const a = rnd() * TAU, d = (0.15 + rnd() * 0.6) * r;
        const cx = M.cos(a) * d, cy = M.sin(a) * d, cr = r * (0.075 + rnd() * 0.05);
        if (chips.every((c) => M.hypot(c[0] - cx, c[1] - cy) > c[2] + cr + 2)) chips.push([cx, cy, cr]);
      }
      p.chips = chips;
    }
    for (const c of chips) {
      const melt = p.melt || 0;
      x.fillStyle = COL.chip;
      x.beginPath();
      x.ellipse(c[0], c[1] + melt * c[2] * 0.5, c[2] * (1 + melt * 0.2), c[2] * (0.85 + melt * 0.6), 0.3, 0, TAU);
      x.fill();
      x.fillStyle = 'rgba(160,110,80,0.6)';
      x.beginPath();
      x.arc(c[0] - c[2] * 0.3, c[1] - c[2] * 0.3, c[2] * 0.35, 0, TAU);
      x.fill();
    }
  }

  function heartBase(x, p, rnd) {
    const r = p.r;
    const g = x.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    g.addColorStop(0, '#ecc18a');
    g.addColorStop(1, '#c98f50');
    x.fillStyle = g;
    x.beginPath();
    art.heartPath(x, r, 0);
    x.fill();
    x.fillStyle = COL.icingPink;
    x.beginPath();
    art.heartPath(x, r * 0.74, r * 0.02);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.beginPath();
    x.ellipse(-r * 0.32, -r * 0.3, r * 0.2, r * 0.12, -0.6, 0, TAU);
    x.fill();
    x.fillStyle = '#fffaf2';
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * TAU;
      const hx = 16 * M.pow(M.sin(t), 3) / 16, hy = -(13 * M.cos(t) - 5 * M.cos(2 * t) - 2 * M.cos(3 * t) - M.cos(4 * t)) / 16;
      x.beginPath();
      x.arc(hx * r * 0.9, hy * r * 0.9 + r * 0.12, r * 0.045, 0, TAU);
      x.fill();
    }
  }

  function gumBase(x, p, rnd) {
    const r = p.r, col = p.color;
    const soft = p.soft || 0;
    x.save();
    x.scale(1 + soft * 0.12, 1 - soft * 0.12);
    x.beginPath();
    art.gumPath(x, r);
    const g = x.createLinearGradient(0, -r, 0, r * 0.7);
    g.addColorStop(0, N4.shade(col, 0.3));
    g.addColorStop(0.5, col);
    g.addColorStop(1, N4.shade(col, -0.18));
    x.fillStyle = g;
    x.fill();
    x.save();
    x.clip();
    const hg = x.createRadialGradient(-r * 0.35, -r * 0.5, 1, -r * 0.35, -r * 0.5, r * 0.6);
    hg.addColorStop(0, 'rgba(255,255,255,0.55)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = hg;
    x.fillRect(-r, -r, r * 2, r * 2);
    // 砂糖つぶ
    for (let i = 0; i < r * 3.2; i++) {
      const px = (rnd() - 0.5) * 2 * r, py = -r + rnd() * r * 1.6;
      x.fillStyle = rnd() < 0.8 ? `rgba(255,255,255,${0.35 + rnd() * 0.5})` : 'rgba(120,60,60,0.15)';
      x.fillRect(px, py, 0.9 + rnd() * 1.3, 0.9 + rnd() * 1.3);
    }
    x.restore();
    x.restore();
  }

  function discBase(x, p, rnd) {
    const r = p.r, ry = r * 0.66, col = p.color;
    x.fillStyle = N4.shade(col, -0.22);
    x.beginPath();
    x.ellipse(0, r * 0.15, r * 0.99, ry, 0, 0, TAU);
    x.fill();
    const g = x.createLinearGradient(-r * 0.4, -ry, r * 0.3, ry);
    g.addColorStop(0, N4.shade(col, 0.22));
    g.addColorStop(1, N4.shade(col, -0.04));
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(0, -r * 0.02, r * 0.97, ry * 0.96, 0, 0, TAU);
    x.fill();
    x.strokeStyle = N4.shade(col, -0.1, 0.5);
    x.lineWidth = r * 0.04;
    x.beginPath();
    x.ellipse(0, -r * 0.02, r * 0.86, ry * 0.84, 0, 0.2, M.PI - 0.2);
    x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.3)';
    x.lineWidth = r * 0.06;
    x.lineCap = 'round';
    x.beginPath();
    x.ellipse(0, -r * 0.02, r * 0.7, ry * 0.62, 0, M.PI * 1.15, M.PI * 1.4);
    x.stroke();
  }

  function mallowBase(x, p, rnd) {
    const r = p.r, w = r * 1.84, h = r * 1.3;
    const g = x.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#f7f4ee');
    g.addColorStop(1, '#ddd6cb');
    x.fillStyle = g;
    x.beginPath();
    N4.rr(x, -w / 2, -h / 2, w, h, r * 0.55);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.9)';
    x.beginPath();
    x.ellipse(0, -h * 0.2, w * 0.4, h * 0.24, 0, 0, TAU);
    x.fill();
    x.strokeStyle = 'rgba(190,180,165,0.35)';
    x.lineWidth = r * 0.06;
    x.beginPath();
    x.ellipse(0, -h * 0.12, w * 0.44, h * 0.32, 0, 0.15, M.PI - 0.15);
    x.stroke();
    for (let i = 0; i < 18; i++) {
      x.fillStyle = 'rgba(255,255,255,0.8)';
      x.fillRect((rnd() - 0.5) * w * 0.9, (rnd() - 0.5) * h * 0.8, 1.2, 1.2);
    }
  }

  function chocoBase(x, p, rnd) {
    const r = p.r, w = r * 1.7, h = r * 1.24;
    const melt = p.melt || 0;
    x.fillStyle = COL.chocoD;
    x.beginPath();
    N4.rr(x, -w / 2, -h / 2 + 2, w, h, r * 0.14);
    x.fill();
    x.fillStyle = COL.choco;
    x.beginPath();
    N4.rr(x, -w / 2, -h / 2, w, h, r * 0.14);
    x.fill();
    const cw = (w - 6) / 3, ch = (h - 6) / 2;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const X = -w / 2 + 3 + i * cw, Y = -h / 2 + 3 + j * ch;
        x.fillStyle = COL.chocoL;
        x.beginPath();
        N4.rr(x, X + 1, Y + 1, cw - 2, ch - 2, 3);
        x.fill();
        x.fillStyle = COL.choco;
        x.beginPath();
        N4.rr(x, X + 2.5, Y + 2.5, cw - 4, ch - 4, 2.5);
        x.fill();
        x.fillStyle = 'rgba(255,230,200,0.18)';
        x.fillRect(X + 3, Y + 3, cw - 7, 2);
      }
    // 溶け
    if (melt > 0.05) {
      x.fillStyle = COL.choco;
      x.beginPath();
      x.moveTo(-w / 2, h / 2 - 3);
      const n = 5;
      for (let i = 0; i <= n; i++) {
        const X = -w / 2 + (i / n) * w;
        const dl = (0.3 + 0.7 * M.abs(M.sin(i * 2.3 + p.seed))) * melt * r * 0.7;
        x.lineTo(X - w / n / 2 + 2, h / 2 - 2);
        x.quadraticCurveTo(X - 3, h / 2 + dl, X, h / 2 + dl);
        x.quadraticCurveTo(X + 3, h / 2 + dl, X + 2, h / 2 - 2);
      }
      x.lineTo(w / 2, h / 2 - 3);
      x.closePath();
      x.fill();
      x.fillStyle = 'rgba(255,240,220,0.25)';
      x.fillRect(-w / 2 + 4, -h / 2 + 3, w - 8, 3);
    }
    x.strokeStyle = 'rgba(255,235,210,0.3)';
    x.lineWidth = 2.2;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-w / 2 + 6, -h / 2 + 5);
    x.lineTo(w / 2 - 10, -h / 2 + 5);
    x.stroke();
  }

  function caneBase(x, p, rnd) {
    const L = p.r * 2, hr = p.r * 0.3, lw = p.r * 0.26;
    const bot = L * 0.5 - lw / 2, top = -L * 0.5 + hr + lw / 2;
    const cx = -hr * 0.5;
    const path = () => {
      x.beginPath();
      x.moveTo(cx, bot);
      x.lineTo(cx, top);
      if (!p.noHook) {
        x.arc(cx + hr, top, hr, M.PI, 0, false);
        x.lineTo(cx + hr * 2, top + hr * 0.5);
      }
    };
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.strokeStyle = '#d9cfc8';
    x.lineWidth = lw + 1.6;
    path();
    x.stroke();
    x.strokeStyle = '#fffaf6';
    x.lineWidth = lw;
    path();
    x.stroke();
    x.strokeStyle = COL.caneRed;
    x.setLineDash([lw * 0.55, lw * 0.6]);
    x.lineCap = 'butt';
    path();
    x.stroke();
    x.setLineDash([]);
    x.strokeStyle = 'rgba(255,255,255,0.55)';
    x.lineWidth = lw * 0.22;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(cx - lw * 0.22, bot - 2);
    x.lineTo(cx - lw * 0.22, top);
    x.stroke();
  }

  function starBase(x, p, rnd) {
    const r = p.r;
    x.beginPath();
    art.starPath(x, r, r * 0.52, 5);
    const g = x.createRadialGradient(-r * 0.2, -r * 0.3, 1, 0, 0, r);
    g.addColorStop(0, '#fff6c8');
    g.addColorStop(0.6, COL.star);
    g.addColorStop(1, '#f1b84a');
    x.fillStyle = g;
    x.fill();
    x.strokeStyle = 'rgba(210,140,40,0.5)';
    x.lineWidth = r * 0.05;
    x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.7)';
    x.beginPath();
    x.ellipse(-r * 0.2, -r * 0.3, r * 0.16, r * 0.08, -0.6, 0, TAU);
    x.fill();
  }

  function polyBase(x, p, rnd, fill, edge) {
    x.beginPath();
    N4.smoothClosed(x, p.poly);
    x.fillStyle = fill;
    x.fill();
    x.strokeStyle = edge;
    x.lineWidth = 2;
    x.stroke();
  }
  function slabBase(x, p, rnd) {
    x.save();
    x.beginPath();
    N4.smoothClosed(x, p.poly);
    x.clip();
    x.fillStyle = N4.pattern(x, 'cookie');
    x.fill();
    x.fillStyle = 'rgba(255,215,160,0.25)';
    x.fill();
    if (p.chips) for (const c of p.chips) {
      x.fillStyle = COL.chip;
      x.beginPath();
      x.arc(c[0], c[1], c[2], 0, TAU);
      x.fill();
    }
    x.restore();
    x.beginPath();
    N4.smoothClosed(x, p.poly);
    x.strokeStyle = 'rgba(170,105,50,0.7)';
    x.lineWidth = 2.4;
    x.stroke();
  }
  function shardBase(x, p, rnd) {
    polyBase(x, p, rnd, p.color, N4.shade(p.color, -0.2));
    x.fillStyle = 'rgba(255,255,255,0.45)';
    x.beginPath();
    x.arc(-p.r * 0.2, -p.r * 0.2, p.r * 0.18, 0, TAU);
    x.fill();
  }

  const BASES = {
    cookie: cookieBase, heart: heartBase, gum: gumBase, disc: discBase, mallow: mallowBase,
    choco: chocoBase, cane: caneBase, star: starBase, slab: slabBase, shard: shardBase,
  };
  art.boundR = (p) => {
    switch (p.kind) {
      case 'mallow': return p.r * 1.05;
      case 'choco': return p.r * (1.0 + (p.melt || 0) * 0.5);
      case 'cane': return p.r * 1.05;
      case 'heart': return p.r * 1.1;
      default: return p.r * 1.12;
    }
  };
  art.material = (kind) =>
    ({ cookie: 'cookie', heart: 'cookie', slab: 'cookie', gum: 'gummy', disc: 'candy', shard: 'candy', cane: 'candy', star: 'candy', mallow: 'soft', choco: 'choco' }[kind] || 'cookie');

  const rimColor = (p) => {
    switch (p.kind) {
      case 'cookie': case 'heart': case 'slab': return p.wet > 0.4 ? '#c89a62' : COL.cookieIn;
      case 'gum': return N4.shade(p.color, 0.35);
      case 'disc': case 'shard': return N4.shade(p.color, 0.4);
      case 'mallow': return '#ffffff';
      case 'choco': return COL.chocoL;
      case 'star': return '#fff1b0';
      default: return '#fff';
    }
  };

  // ---------- スプライト生成 ----------
  art.buildSprite = (p) => {
    const S = art.SPR;
    const br = art.boundR(p) + 6;
    const size = M.ceil(br * 2 * S);
    const x = getScratch(size, size);
    x.setTransform(S, 0, 0, S, br * S, br * S);
    const rnd = N4.srand(p.seed);
    const base = BASES[p.kind] || cookieBase;
    x.save();
    if (p.flip) x.scale(-1, 1);
    base(x, p, rnd);
    x.restore();

    x.globalCompositeOperation = 'source-atop';
    // 濡れ
    if (p.wet > 0.05) {
      const m = art.material(p.kind);
      if (m === 'cookie') {
        x.fillStyle = `rgba(120,70,30,${0.28 * p.wet})`;
        x.fillRect(-br, -br, br * 2, br * 2);
      } else if (m === 'candy' || m === 'gummy') {
        x.fillStyle = `rgba(255,255,255,${0.25 * p.wet})`;
        x.beginPath();
        x.ellipse(-p.r * 0.25, -p.r * 0.35, p.r * 0.35, p.r * 0.14, -0.5, 0, TAU);
        x.fill();
      } else if (m === 'soft') {
        x.fillStyle = `rgba(200,210,225,${0.25 * p.wet})`;
        x.fillRect(-br, -br, br * 2, br * 2);
      }
    }
    // チョココーティング
    if (p.coat > 0.05) {
      x.fillStyle = COL.choco;
      x.beginPath();
      const lvl = p.r * (0.9 - p.coat * 1.1);
      x.moveTo(-br, br);
      x.lineTo(-br, lvl);
      for (let i = 0; i <= 8; i++) {
        const X = -br + (i / 8) * br * 2;
        x.quadraticCurveTo(X - br / 8, lvl + (i % 2 ? p.r * 0.22 : -p.r * 0.05), X, lvl + (i % 2 ? p.r * 0.1 : 0));
      }
      x.lineTo(br, br);
      x.closePath();
      x.fill();
      x.fillStyle = 'rgba(255,235,210,0.3)';
      x.fillRect(-p.r * 0.6, lvl + p.r * 0.25, p.r * 0.5, p.r * 0.06);
    }
    // 粉砂糖
    if (p.sugar > 0.05) {
      const n = (p.r * 3 * p.sugar) | 0;
      for (let i = 0; i < n; i++) {
        const px = (rnd() - 0.5) * p.r * 2, py = (rnd() - 0.7) * p.r * 1.6;
        x.fillStyle = `rgba(255,255,255,${0.6 + rnd() * 0.4})`;
        x.beginPath();
        x.arc(px, py, 0.8 + rnd() * 1.6, 0, TAU);
        x.fill();
      }
    }
    // なめた艶
    if (p.gloss > 0) {
      x.strokeStyle = `rgba(255,255,255,${M.min(0.75, 0.3 + p.gloss * 0.15)})`;
      x.lineWidth = p.r * 0.09;
      x.lineCap = 'round';
      x.beginPath();
      x.arc(0, 0, p.r * 0.62, M.PI * 1.1, M.PI * (1.1 + 0.12 + p.gloss * 0.08));
      x.stroke();
    }
    // ひび
    if (p.crack > 0.02) {
      const rr = N4.srand(p.seed * 7 + 1);
      x.strokeStyle = art.material(p.kind) === 'candy' ? 'rgba(255,255,255,0.85)' : 'rgba(110,60,25,0.75)';
      x.lineWidth = 1.3;
      x.lineCap = 'round';
      const branches = 3;
      for (let b = 0; b < branches; b++) {
        let a = (p.crackA || 0) + (b - 1) * 0.9 + (rr() - 0.5) * 0.4;
        let px = M.cos(a) * p.r * 0.05, py = M.sin(a) * p.r * 0.05;
        x.beginPath();
        x.moveTo(px, py);
        const len = p.r * 1.05 * M.min(1, p.crack * (1.1 - b * 0.15));
        const steps = 6;
        for (let i = 0; i < steps; i++) {
          a += (rr() - 0.5) * 0.9;
          px += (M.cos(a) * len) / steps;
          py += (M.sin(a) * len) / steps;
          x.lineTo(px, py);
        }
        x.stroke();
      }
    }
    x.globalCompositeOperation = 'source-over';

    // かじり・割れ
    if ((p.bites && p.bites.length) || (p.cuts && p.cuts.length)) {
      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = '#000';
      if (p.bites) for (const b of p.bites) {
        x.beginPath();
        art.biteShape(x, b);
        x.fill();
      }
      if (p.cuts) for (const c of p.cuts) {
        const pts = art.cutPolyline(c, br);
        x.beginPath();
        x.moveTo(pts[0][0], pts[0][1]);
        for (const q of pts) x.lineTo(q[0], q[1]);
        const l = pts[pts.length - 1];
        x.lineTo(l[0] + c.nx * br * 3, l[1] + c.ny * br * 3);
        x.lineTo(pts[0][0] + c.nx * br * 3, pts[0][1] + c.ny * br * 3);
        x.closePath();
        x.fill();
      }
      // 断面の色
      x.globalCompositeOperation = 'source-atop';
      x.strokeStyle = rimColor(p);
      x.lineWidth = 3.2;
      if (p.bites) for (const b of p.bites) {
        x.beginPath();
        art.biteShape(x, b);
        x.stroke();
      }
      if (p.cuts) for (const c of p.cuts) {
        const pts = art.cutPolyline(c, br);
        x.beginPath();
        x.moveTo(pts[0][0], pts[0][1]);
        for (const q of pts) x.lineTo(q[0], q[1]);
        x.stroke();
      }
      x.globalCompositeOperation = 'source-over';
    }
    N4.texturize(x, art.material(p.kind) === 'cookie' ? 0.75 : 0.45, 'paper');

    // 仕上げ：紙の厚みの影
    let c = p.spr;
    if (!c || c.width !== size || c.height !== size) {
      c = p.spr = N4.canvas(size, size);
    }
    const cx = c.getContext('2d');
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, size, size);
    cx.shadowColor = 'rgba(80,45,15,0.32)';
    cx.shadowBlur = 3.5 * S;
    cx.shadowOffsetX = 1.2 * S;
    cx.shadowOffsetY = 2.4 * S;
    cx.drawImage(scratch, 0, 0, size, size, 0, 0, size, size);
    cx.shadowColor = 'transparent';
    p.sprR = br;
    p.dirty = false;
  };

  // ---------- 記号（文字のかわり） ----------
  art.emote = (x, kind, s, a) => {
    x.globalAlpha = a === undefined ? 1 : a;
    switch (kind) {
      case 'heart':
        x.fillStyle = '#f58fae';
        x.beginPath();
        art.heartPath(x, s, 0);
        x.fill();
        x.fillStyle = 'rgba(255,255,255,0.6)';
        x.beginPath();
        x.ellipse(-s * 0.4, -s * 0.35, s * 0.2, s * 0.12, -0.6, 0, TAU);
        x.fill();
        break;
      case 'spark':
        x.fillStyle = '#fff3a8';
        x.beginPath();
        x.moveTo(0, -s);
        x.quadraticCurveTo(s * 0.12, -s * 0.12, s, 0);
        x.quadraticCurveTo(s * 0.12, s * 0.12, 0, s);
        x.quadraticCurveTo(-s * 0.12, s * 0.12, -s, 0);
        x.quadraticCurveTo(-s * 0.12, -s * 0.12, 0, -s);
        x.fill();
        break;
      case 'tear':
        x.fillStyle = '#8cc8f0';
        x.beginPath();
        x.moveTo(0, -s);
        x.quadraticCurveTo(s * 0.75, s * 0.1, 0, s * 0.6);
        x.quadraticCurveTo(-s * 0.75, s * 0.1, 0, -s);
        x.fill();
        x.fillStyle = 'rgba(255,255,255,0.7)';
        x.beginPath();
        x.arc(-s * 0.15, s * 0.05, s * 0.15, 0, TAU);
        x.fill();
        break;
      case 'sweat':
        x.fillStyle = '#a9daf5';
        x.beginPath();
        x.moveTo(0, -s);
        x.quadraticCurveTo(s * 0.7, s * 0.2, 0, s * 0.6);
        x.quadraticCurveTo(-s * 0.7, s * 0.2, 0, -s);
        x.fill();
        break;
      case 'note':
        x.fillStyle = '#9b7be0';
        x.beginPath();
        x.ellipse(-s * 0.2, s * 0.5, s * 0.35, s * 0.26, -0.4, 0, TAU);
        x.fill();
        x.fillRect(s * 0.08, -s * 0.8, s * 0.14, s * 1.3);
        x.beginPath();
        x.moveTo(s * 0.2, -s * 0.8);
        x.quadraticCurveTo(s * 0.7, -s * 0.5, s * 0.55, -s * 0.05);
        x.quadraticCurveTo(s * 0.5, -s * 0.4, s * 0.2, -s * 0.45);
        x.fill();
        break;
      case 'burst':
        x.fillStyle = '#ffe48a';
        x.beginPath();
        art.starPath(x, s, s * 0.55, 8);
        x.fill();
        x.fillStyle = '#ffffff';
        x.beginPath();
        x.arc(0, 0, s * 0.3, 0, TAU);
        x.fill();
        break;
      case 'puff':
        x.fillStyle = '#ffffff';
        for (let i = 0; i < 4; i++) {
          x.beginPath();
          x.arc(M.cos(i * 1.7) * s * 0.45, M.sin(i * 1.7) * s * 0.3, s * 0.45, 0, TAU);
          x.fill();
        }
        break;
      case 'steam':
        x.fillStyle = '#ffd0d0';
        for (let i = 0; i < 3; i++) {
          x.beginPath();
          x.arc((i - 1) * s * 0.45, -M.abs(i - 1) * s * 0.2, s * 0.42, 0, TAU);
          x.fill();
        }
        break;
      case 'dstar':
        x.fillStyle = '#ffe07a';
        x.beginPath();
        art.starPath(x, s, s * 0.45, 5);
        x.fill();
        break;
      case 'bubble':
        x.strokeStyle = 'rgba(200,225,255,0.9)';
        x.lineWidth = s * 0.15;
        x.beginPath();
        x.arc(0, 0, s, 0, TAU);
        x.stroke();
        x.fillStyle = 'rgba(255,255,255,0.7)';
        x.beginPath();
        x.arc(-s * 0.35, -s * 0.35, s * 0.2, 0, TAU);
        x.fill();
        break;
      case 'swirl':
        x.strokeStyle = '#9aa0d8';
        x.lineWidth = s * 0.18;
        x.lineCap = 'round';
        x.beginPath();
        for (let i = 0; i < 30; i++) {
          const a = i * 0.45, rr = (i / 30) * s;
          const px = M.cos(a) * rr, py = M.sin(a) * rr;
          i ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        x.stroke();
        break;
      case 'drop':
        x.fillStyle = '#7a4a2c';
        x.beginPath();
        x.moveTo(0, -s);
        x.quadraticCurveTo(s * 0.75, s * 0.1, 0, s * 0.6);
        x.quadraticCurveTo(-s * 0.75, s * 0.1, 0, -s);
        x.fill();
        break;
    }
    x.globalAlpha = 1;
  };
})();
