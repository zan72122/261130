'use strict';
// =====================================================================
//  事前に描いておく小物スプライト
// =====================================================================
const SP = {};

const HATS = [
  { name: 'brown', col: '#86705f', col2: null, pom: '#a08876', kind: 'beanie' },
  { name: 'blue', col: '#46698f', col2: null, pom: '#5f84ab', kind: 'beanie' },
  { name: 'charcoal', col: '#3d4149', col2: null, pom: '#555a63', kind: 'beanie' },
  { name: 'gray', col: '#77716d', col2: null, pom: null, kind: 'beanie' },
  { name: 'red', col: '#ad4433', col2: null, pom: '#c95d48', kind: 'beanie' },
  { name: 'stripe', col: '#3f6c4d', col2: '#e8e0cf', pom: '#efe8da', kind: 'beanie' },
  { name: 'bucket', col: '#8d949c', kind: 'bucket' },
  { name: 'tophat', col: '#24222a', kind: 'tophat' },
];
const SCARVES = [
  { name: 'green', col: '#3f6045', col2: null },
  { name: 'red', col: '#b13a2d', col2: null },
  { name: 'yellow', col: '#d7a02b', col2: null },
  { name: 'blue', col: '#6b97bd', col2: null },
  { name: 'nordic', col: '#7d2c2b', col2: '#eadfcc', nordic: true },
  { name: 'purple', col: '#7a5b9c', col2: '#ebdff0' },
];

function knitV(g, x, y, s, dark, light) {
  g.strokeStyle = dark; g.lineWidth = s * 0.28;
  g.beginPath(); g.moveTo(x - s * 0.45, y - s * 0.5); g.lineTo(x, y + s * 0.35); g.lineTo(x + s * 0.45, y - s * 0.5); g.stroke();
  g.strokeStyle = light; g.lineWidth = s * 0.16;
  g.beginPath(); g.moveTo(x - s * 0.38, y - s * 0.55); g.lineTo(x - s * 0.05, y + s * 0.1); g.stroke();
}

// 帽子：ローカル座標でつば(カフ)幅200、カフ下端が(0,0)
function paintHat(g, h) {
  if (h.kind === 'bucket') {
    const gr = g.createLinearGradient(-90, 0, 90, 0);
    gr.addColorStop(0, '#5e656d'); gr.addColorStop(0.28, '#c5ccd3'); gr.addColorStop(0.5, '#929aa3'); gr.addColorStop(1, '#4a5057');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(-100, -6); g.lineTo(-74, -150); g.quadraticCurveTo(0, -160, 74, -150); g.lineTo(100, -6); g.quadraticCurveTo(0, 8, -100, -6); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(45,50,56,0.7)'; g.lineWidth = 5;
    for (const y of [-40, -110]) { const w = lerp(100, 74, -y / 150); g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + 7, w, y); g.stroke(); }
    g.fillStyle = '#6c737b'; g.beginPath(); g.ellipse(0, -150, 76, 12, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-52, -140, 10, 120);
    g.strokeStyle = '#3d4248'; g.lineWidth = 5; g.beginPath(); g.arc(-60, -60, 46, 1.9, 3.9); g.stroke();
    return;
  }
  if (h.kind === 'tophat') {
    const gr = g.createLinearGradient(-75, 0, 75, 0);
    gr.addColorStop(0, '#16151b'); gr.addColorStop(0.3, '#4a4652'); gr.addColorStop(0.5, '#2a2830'); gr.addColorStop(1, '#0f0e13');
    g.fillStyle = '#1a191f'; g.beginPath(); g.ellipse(0, -14, 128, 24, 0, 0, TAU); g.fill();
    g.fillStyle = gr; g.fillRect(-74, -200, 148, 190);
    g.fillStyle = '#3a3742'; g.beginPath(); g.ellipse(0, -200, 74, 14, 0, 0, TAU); g.fill();
    g.fillStyle = '#b4372f'; g.fillRect(-74, -62, 148, 30);
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(-74, -58, 148, 4);
    g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(-46, -196, 14, 130);
    return;
  }
  // ニット帽
  const base = hex2rgb(h.col);
  const light = rgbStr(mixRGB(base, [255, 255, 255], 0.25));
  const dark = rgbStr(mixRGB(base, [10, 10, 20], 0.35), 0.55);
  const lightS = rgbStr(mixRGB(base, [255, 255, 255], 0.35), 0.45);
  g.save();
  g.beginPath(); g.moveTo(-97, -40); g.bezierCurveTo(-100, -100, -52, -124, 0, -125); g.bezierCurveTo(52, -124, 100, -100, 97, -40); g.closePath();
  const gr = g.createRadialGradient(-40, -105, 10, 0, -80, 130);
  gr.addColorStop(0, light); gr.addColorStop(0.6, h.col); gr.addColorStop(1, rgbStr(mixRGB(base, [10, 10, 20], 0.35)));
  g.fillStyle = gr; g.fill();
  g.clip();
  if (h.col2) {
    g.fillStyle = h.col2;
    for (let y = -122; y < -40; y += 30) g.fillRect(-110, y, 220, 14);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(-110, -200, 220, 160);
  }
  for (let y = -122; y < -30; y += 11) for (let x = -104; x < 104; x += 11) knitV(g, x + ((Math.round(y / 11)) % 2 ? 5 : 0), y, 10, dark, lightS);
  // 立体感
  const sh = g.createLinearGradient(-100, 0, 100, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0.08)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,10,30,0.35)');
  g.fillStyle = sh; g.fillRect(-110, -210, 220, 170);
  g.restore();
  // カフ（折り返し）
  g.save();
  g.beginPath(); g.moveTo(-104, -54); g.quadraticCurveTo(0, -64, 104, -54); g.lineTo(102, -4); g.quadraticCurveTo(0, 8, -102, -4); g.closePath();
  const cg = g.createLinearGradient(0, -70, 0, 4);
  cg.addColorStop(0, light); cg.addColorStop(0.5, h.col); cg.addColorStop(1, rgbStr(mixRGB(base, [10, 10, 20], 0.4)));
  g.fillStyle = cg; g.fill(); g.clip();
  for (let x = -104; x < 106; x += 8) {
    g.fillStyle = dark; g.fillRect(x, -80, 3, 90);
    g.fillStyle = lightS; g.fillRect(x + 4, -80, 2, 90);
  }
  const sh2 = g.createLinearGradient(-104, 0, 104, 0);
  sh2.addColorStop(0, 'rgba(255,255,255,0.08)'); sh2.addColorStop(0.65, 'rgba(0,0,0,0)'); sh2.addColorStop(1, 'rgba(10,10,30,0.35)');
  g.fillStyle = sh2; g.fillRect(-110, -80, 220, 90);
  g.restore();
  // ポンポン
  if (h.pom) {
    const pc = hex2rgb(h.pom);
    const pg = g.createRadialGradient(-10, -152, 4, 0, -144, 36);
    pg.addColorStop(0, rgbStr(mixRGB(pc, [255, 255, 255], 0.35))); pg.addColorStop(0.7, h.pom); pg.addColorStop(1, rgbStr(mixRGB(pc, [10, 10, 20], 0.4)));
    g.fillStyle = pg; g.beginPath(); g.arc(0, -145, 31, 0, TAU); g.fill();
    const r = mkRng(h.name.length * 13);
    g.lineCap = 'round';
    for (let i = 0; i < 160; i++) {
      const a = r() * TAU, d = r() * 28;
      const x = Math.cos(a) * d, y = -145 + Math.sin(a) * d;
      g.strokeStyle = r() < 0.5 ? rgbStr(mixRGB(pc, [255, 255, 255], 0.3 + r() * 0.3), 0.7) : rgbStr(mixRGB(pc, [10, 10, 20], 0.3), 0.6);
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); g.stroke();
    }
  }
}
// 帽子のスプライト（2倍解像度）
function hatSprite(i) {
  const key = 'hat' + i;
  if (SP[key]) return SP[key];
  const s = 1.6;
  const c = mkCanvas(300 * s, 300 * s), g = c.getContext('2d');
  g.scale(s, s); g.translate(150, 280);
  paintHat(g, HATS[i]);
  SP[key] = { c, ax: 150 * s, ay: 280 * s, s };
  return SP[key];
}

// 地面に落ちたマフラー（くしゃっと置かれた形）
function scarfGroundSprite(i) {
  const key = 'scg' + i;
  if (SP[key]) return SP[key];
  const s = 1.6, sc = SCARVES[i];
  const c = mkCanvas(240 * s, 120 * s), g = c.getContext('2d');
  g.scale(s, s); g.translate(120, 60);
  const path = [[-95, 10], [-60, -18], [-20, -4], [20, -22], [60, 0], [90, -10]];
  const base = hex2rgb(sc.col);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = rgbStr(mixRGB(base, [10, 10, 20], 0.35)); g.lineWidth = 32;
  g.beginPath(); g.moveTo(path[0][0], path[0][1] + 3);
  for (let k = 1; k < path.length; k++) g.lineTo(path[k][0], path[k][1] + 3);
  g.stroke();
  g.strokeStyle = sc.col; g.lineWidth = 28;
  g.beginPath(); g.moveTo(path[0][0], path[0][1]);
  for (let k = 1; k < path.length; k++) g.lineTo(path[k][0], path[k][1]);
  g.stroke();
  // しま・模様
  for (let k = 0; k < path.length - 1; k++) {
    for (let t = 0; t < 1; t += 0.2) {
      const x = lerp(path[k][0], path[k + 1][0], t), y = lerp(path[k][1], path[k + 1][1], t);
      if (sc.col2) { g.fillStyle = sc.col2; if (sc.nordic) { g.fillRect(x - 3, y - 3, 6, 6); } else if (Math.floor((k * 5 + t * 5)) % 2) g.fillRect(x - 3.5, y - 13, 7, 26); }
      knitV(g, x, y - 5, 6, rgbStr(mixRGB(base, [10, 10, 20], 0.4), 0.5), rgbStr(mixRGB(base, [255, 255, 255], 0.3), 0.4));
      knitV(g, x, y + 6, 6, rgbStr(mixRGB(base, [10, 10, 20], 0.4), 0.5), rgbStr(mixRGB(base, [255, 255, 255], 0.3), 0.4));
    }
  }
  // ふさ
  g.strokeStyle = sc.col; g.lineWidth = 2.5;
  for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(-98 + k * 0.5, -2 + k * 4); g.lineTo(-114, 2 + k * 5); g.stroke(); g.beginPath(); g.moveTo(94, -22 + k * 4); g.lineTo(110, -22 + k * 5); g.stroke(); }
  SP[key] = { c, ax: 120 * s, ay: 60 * s, s };
  return SP[key];
}

// 雪玉の陰影（回転しない部分）
function sphereSprite(wet) {
  const key = 'sph' + (wet ? 1 : 0);
  if (SP[key]) return SP[key];
  const S = 360, c = mkCanvas(S, S), g = c.getContext('2d');
  const R = S / 2 - 2, cx = S / 2, cy = S / 2;
  g.beginPath();
  const r = mkRng(wet ? 9 : 4);
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = i / N * TAU;
    const rr2 = R * (0.985 + 0.015 * Math.sin(a * 5 + 1) + 0.008 * (r() - 0.5));
    const x = cx + Math.cos(a) * rr2, y = cy + Math.sin(a) * rr2;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  const gr = g.createRadialGradient(cx - R * 0.36, cy - R * 0.42, R * 0.02, cx - R * 0.06, cy - R * 0.06, R * 1.1);
  if (wet) {
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.22, '#eef2f9'); gr.addColorStop(0.5, '#cbd6ea'); gr.addColorStop(0.8, '#9aacce'); gr.addColorStop(1, '#788db6');
  } else {
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.2, '#f8fafd'); gr.addColorStop(0.42, '#e6ecf5'); gr.addColorStop(0.66, '#c3cee3'); gr.addColorStop(0.86, '#9eaecd'); gr.addColorStop(1, '#8a9cc2');
  }
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  // 下からの照り返し
  const bg = g.createRadialGradient(cx + R * 0.1, cy + R * 1.08, R * 0.1, cx, cy + R * 0.9, R * 0.8);
  bg.addColorStop(0, 'rgba(222,220,240,0.3)'); bg.addColorStop(1, 'rgba(222,220,240,0)');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // 縁の青み
  const rim = g.createRadialGradient(cx - R * 0.1, cy - R * 0.1, R * 0.8, cx, cy, R * 1.02);
  rim.addColorStop(0, 'rgba(110,130,186,0)'); rim.addColorStop(1, 'rgba(110,130,186,0.4)');
  g.fillStyle = rim; g.fillRect(0, 0, S, S);
  // 押し固めた雪のこぶ
  for (let i = 0; i < 260; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R * 0.98;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    const lit = clamp(0.6 - (x - cx) / R * 0.5 - (y - cy) / R * 0.6, 0, 1);
    const s = 4 + r() * 12;
    const dk = r() < 0.5;
    const gg = g.createRadialGradient(x, y, 0, x, y, s);
    if (dk) { gg.addColorStop(0, 'rgba(110,128,176,' + (0.05 + (1 - lit) * 0.12) + ')'); gg.addColorStop(1, 'rgba(110,128,176,0)'); }
    else { gg.addColorStop(0, 'rgba(255,255,255,' + (0.1 + lit * 0.3) + ')'); gg.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = gg; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  // 粒
  for (let i = 0; i < 500; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    g.fillStyle = r() < 0.55 ? 'rgba(255,255,255,0.45)' : 'rgba(100,118,170,0.13)';
    g.fillRect(x, y, 1.8, 1.8);
  }
  // 左上の縁の光
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = R * 0.03;
  g.beginPath(); g.arc(cx, cy, R * 0.985, Math.PI * 0.95, Math.PI * 1.55); g.stroke();
  if (wet) {
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.beginPath(); g.ellipse(cx - R * 0.42, cy - R * 0.45, R * 0.16, R * 0.07, -0.7, 0, TAU); g.fill();
  }
  g.restore();
  SP[key] = c;
  return c;
}

// 雪玉表面のこぶ（回転する）
function lumpSprite(light) {
  const key = 'lump' + (light ? 1 : 0);
  if (SP[key]) return SP[key];
  const S = 64, c = mkCanvas(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  if (light) { gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { gr.addColorStop(0, 'rgba(96,114,160,0.7)'); gr.addColorStop(0.55, 'rgba(96,114,160,0.3)'); gr.addColorStop(1, 'rgba(96,114,160,0)'); }
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  SP[key] = c;
  return c;
}

// リース
function wreathSprite() {
  if (SP.wreath) return SP.wreath;
  const s = 2, c = mkCanvas(120 * s, 120 * s), g = c.getContext('2d');
  g.scale(s, s); g.translate(60, 60);
  const r = mkRng(5);
  for (let i = 0; i < 260; i++) {
    const a = r() * TAU, d = 30 + (r() - 0.5) * 16;
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    g.strokeStyle = r() < 0.5 ? '#2f5038' : '#41684a'; g.lineWidth = 2;
    const b = a + Math.PI / 2 + (r() - 0.5);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * 9, y + Math.sin(b) * 9); g.stroke();
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; pinecone(g, Math.cos(a) * 30, Math.sin(a) * 30, 0.45, a); }
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU, d = 30 + (r() - 0.5) * 10;
    g.fillStyle = '#b8302a'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 3, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,220,220,0.6)'; g.beginPath(); g.arc(Math.cos(a) * d - 1, Math.sin(a) * d - 1, 1, 0, TAU); g.fill();
  }
  g.fillStyle = '#9d2a25';
  g.beginPath(); g.moveTo(0, 30); g.lineTo(-12, 46); g.lineTo(-4, 44); g.lineTo(0, 34); g.lineTo(4, 44); g.lineTo(12, 46); g.closePath(); g.fill();
  g.beginPath(); g.ellipse(-8, 30, 9, 5, 0.3, 0, TAU); g.ellipse(8, 30, 9, 5, -0.3, 0, TAU); g.fill();
  SP.wreath = { c, ax: 60 * s, ay: 60 * s, s };
  return SP.wreath;
}

// 作業台の上の道具（段階的に増える）
function benchToolsSprite(level) {
  const key = 'bt' + level;
  if (SP[key]) return SP[key];
  const s = 2, c = mkCanvas(360 * s, 80 * s), g = c.getContext('2d');
  g.scale(s, s);
  const r = mkRng(level + 3);
  if (level >= 1) {
    // 麻ひものボビン
    const gx = 300, gy = 50;
    const sg = g.createLinearGradient(gx - 22, 0, gx + 22, 0);
    sg.addColorStop(0, '#a99068'); sg.addColorStop(0.4, '#e0cda5'); sg.addColorStop(1, '#8c7450');
    g.fillStyle = sg; g.fillRect(gx - 22, gy - 44, 44, 46);
    g.strokeStyle = 'rgba(110,85,55,0.5)'; g.lineWidth = 1;
    for (let y = gy - 42; y < gy; y += 3) { g.beginPath(); g.moveTo(gx - 22, y); g.lineTo(gx + 22, y + 1.5); g.stroke(); }
    g.fillStyle = '#c8b28a'; g.beginPath(); g.ellipse(gx, gy - 44, 22, 6, 0, 0, TAU); g.fill();
    g.fillStyle = '#6d5638'; g.beginPath(); g.ellipse(gx, gy - 44, 6, 2, 0, 0, TAU); g.fill();
  }
  if (level >= 2) {
    // かなづち
    g.strokeStyle = '#8a6544'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(150, 62); g.lineTo(210, 54); g.stroke();
    g.fillStyle = '#55595f'; g.fillRect(130, 46, 26, 22);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(132, 48, 22, 4);
    // 松ぼっくり
    pinecone(g, 245, 50, 0.9, 1.3);
  }
  if (level >= 3) {
    // のみ と 木片
    g.strokeStyle = '#6b4c35'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(40, 58); g.lineTo(80, 50); g.stroke();
    g.strokeStyle = '#8d939a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(80, 50); g.lineTo(104, 46); g.stroke();
    g.fillStyle = '#b48a5c'; g.fillRect(250, 40, 26, 20);
    g.fillStyle = '#c89c6a'; g.beginPath(); g.ellipse(263, 40, 13, 4, 0, 0, TAU); g.fill();
  }
  SP[key] = { c, s };
  return SP[key];
}

// 雪片スプライト
function flakeSprite(kind) {
  const key = 'fl' + kind;
  if (SP[key]) return SP[key];
  const S = kind === 2 ? 64 : 16, c = mkCanvas(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  if (kind === 2) { gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  SP[key] = c;
  return c;
}
// 結晶の形
function crystalSprite(dim) {
  const key = dim ? 'crystalD' : 'crystal';
  if (SP[key]) return SP[key];
  const S = 64, c = mkCanvas(S, S), g = c.getContext('2d');
  g.translate(S / 2, S / 2); g.strokeStyle = dim ? 'rgba(96,112,166,0.95)' : 'rgba(255,255,255,0.98)'; g.lineCap = 'round';
  if (!dim) { const gl = g.createRadialGradient(0, 0, 0, 0, 0, 30); gl.addColorStop(0, 'rgba(255,250,230,0.9)'); gl.addColorStop(0.35, 'rgba(255,245,215,0.35)'); gl.addColorStop(1, 'rgba(255,245,215,0)'); g.fillStyle = gl; g.fillRect(-32, -32, 64, 64); }
  for (let i = 0; i < 6; i++) {
    g.save(); g.rotate(i / 6 * TAU);
    g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -26); g.stroke();
    g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(0, -12); g.lineTo(-7, -19); g.moveTo(0, -12); g.lineTo(7, -19); g.stroke();
    g.beginPath(); g.moveTo(0, -19); g.lineTo(-4, -24); g.moveTo(0, -19); g.lineTo(4, -24); g.stroke();
    g.restore();
  }
  SP[key] = c;
  return c;
}
