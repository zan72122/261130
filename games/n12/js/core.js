'use strict';
// ---------- 基本ユーティリティ ----------
const TAU = Math.PI * 2;
const W = 1920, H = 1280;          // 世界座標（コンセプト画像と同じ 3:2）
const GROUND_TOP = 400;            // 足跡キャンバスがカバーする範囲の上端
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const approach = (v, t, k) => v + (t - v) * k;

function mkRng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function hash2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, y, oct) {
  oct = oct || 4;
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
function hex2rgb(h) {
  h = h.replace('#', '');
  return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
}
function rgbStr(c, a) {
  if (a === undefined) return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
  return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
}
function mixRGB(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
function mixHex(a, b, t, al) { return rgbStr(mixRGB(hex2rgb(a), hex2rgb(b), t), al); }
function shadeHex(h, k, al) { // k>0: 白へ, k<0: 黒へ
  const c = hex2rgb(h);
  const t = k > 0 ? [255, 255, 255] : [20, 18, 30];
  return rgbStr(mixRGB(c, t, Math.abs(k)), al);
}
function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
// 遠近：地面のy座標からの縮尺
function persp(y) { return clamp(0.38 + (y - 600) * 0.00092, 0.33, 1.07); }

// ---------- 3D回転（雪玉の転がり用） ----------
function matIdent() { return [1, 0, 0, 0, 1, 0, 0, 0, 1]; }
function matRotAxis(M, ax, ay, az, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
  const R = [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
    t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
    t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
  const o = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
    o[i * 3 + j] = R[i * 3] * M[j] + R[i * 3 + 1] * M[3 + j] + R[i * 3 + 2] * M[6 + j];
  return o;
}
function matOrtho(M) {
  let a = [M[0], M[1], M[2]], b = [M[3], M[4], M[5]];
  let la = Math.hypot(a[0], a[1], a[2]); a = a.map(v => v / la);
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  b = [b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]];
  const lb = Math.hypot(b[0], b[1], b[2]); b = b.map(v => v / lb);
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]];
}
function matApply(M, x, y, z) {
  return [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z];
}
function matTApply(M, x, y, z) {
  return [M[0] * x + M[3] * y + M[6] * z, M[1] * x + M[4] * y + M[7] * z, M[2] * x + M[5] * y + M[8] * z];
}
function randUnit(r) {
  r = r || Math.random;
  const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z);
  return [s * Math.cos(a), s * Math.sin(a), z];
}

// 汎用のぼかし円スプライト
const SPR = {};
function softDot(col, size, hard) {
  const key = col + '|' + size + '|' + (hard || 0);
  if (SPR[key]) return SPR[key];
  const c = mkCanvas(size, size), g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  const rgb = hex2rgb(col);
  gr.addColorStop(0, rgbStr(rgb, 1));
  gr.addColorStop(hard || 0.25, rgbStr(rgb, 0.75));
  gr.addColorStop(1, rgbStr(rgb, 0));
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  SPR[key] = c;
  return c;
}

// 地面のプレイ可能範囲の上端（x→y）
const GROUND_EDGE = [[0, 805], [260, 790], [560, 772], [660, 735], [700, 660], [1000, 655], [1060, 760], [1130, 838], [1640, 842], [1700, 952], [1920, 960]];
function groundMinY(x) {
  const e = GROUND_EDGE;
  if (x <= e[0][0]) return e[0][1];
  for (let i = 1; i < e.length; i++) {
    if (x <= e[i][0]) { const t = (x - e[i - 1][0]) / (e[i][0] - e[i - 1][0]); return lerp(e[i - 1][1], e[i][1], t); }
  }
  return e[e.length - 1][1];
}
const GROUND_MAXY = 1245, GROUND_MINX = 70, GROUND_MAXX = 1850;
function clampGround(x, y) {
  x = clamp(x, GROUND_MINX, GROUND_MAXX);
  y = clamp(y, groundMinY(x), GROUND_MAXY);
  return [x, y];
}
