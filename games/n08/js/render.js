/* WebGL compositor: painted land + drifting sky + simulated puddles + paper */
(function () {
  'use strict';
  const N8 = window.N8;

  const VS = 'attribute vec2 aP; void main(){ gl_Position = vec4(aP, 0.0, 1.0); }';
  const FS = `
precision highp float;
uniform vec2 uRes;
uniform vec3 uView;
uniform float uTime, uSkyOff, uRainbow, uSun, uRain, uWarm, uViv, uFlash;
uniform sampler2D tLand, tSky, tRefl, tPaper, tWave, tWater, tPaint, tDyn, tTint;
const vec2 WS = vec2(1440.0, 1080.0);
const float HOR = 286.0, GY0 = 318.0, GY1 = 1066.0, GPI = 0.7407407;

vec3 hsv(float h){ return clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }

vec3 skyAt(vec2 w){
  float y = clamp(w.y, 0.0, 338.0);
  vec3 c = texture2D(tSky, vec2(fract((w.x + uSkyOff) / 2880.0), y / 340.0)).rgb;
  vec2 sd = (w - vec2(1130.0, 74.0)) * vec2(1.0, 1.25);
  float d = length(sd);
  c += uSun * (vec3(1.0, 0.92, 0.74) * 0.32 * exp(-d / 150.0) + vec3(1.0, 0.98, 0.9) * 0.45 * exp(-d / 26.0));
  if (uRainbow > 0.002) {
    float rd = length(w - vec2(1210.0, 720.0));
    float b = (rd - 500.0) / 64.0;
    if (b > 0.0 && b < 1.0) {
      vec3 rb = hsv(0.78 * (1.0 - b));
      float a = sin(b * 3.14159) * uRainbow * 0.42 * smoothstep(320.0, 150.0, w.y) * smoothstep(560.0, 760.0, w.x);
      c = mix(c, c * 0.55 + rb * 0.6, a);
    }
  }
  return c;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 w = (px - uView.yz) / uView.x;
  vec2 uv = w / WS;
  vec4 pap = texture2D(tPaper, w / 420.0);
  vec3 paper = vec3(0.958, 0.936, 0.89) * (0.955 + 0.06 * pap.r);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { gl_FragColor = vec4(paper, 1.0); return; }

  // ragged painted border
  float bx = min(w.x - 34.0, 1408.0 - w.x);
  float by = min(w.y - 26.0, 1056.0 - w.y);
  float nb = (texture2D(tPaper, w / 900.0).g - 0.5) * 30.0 + (texture2D(tPaper, w / 160.0).b - 0.5) * 10.0;
  float sL = texture2D(tPaper, vec2(w.x / 2600.0, w.y / 260.0)).g;
  float sT = texture2D(tPaper, vec2(w.y / 2600.0 + 0.5, w.x / 260.0)).g;
  float ex = bx + nb + (sL - 0.5) * 30.0;
  float ey = by + nb * 0.7 + (sT - 0.5) * 16.0;
  float border = smoothstep(-1.0, 2.5, min(ex, ey));
  if (border <= 0.0) { gl_FragColor = vec4(paper, 1.0); return; }

  vec4 land = texture2D(tLand, uv);
  vec3 col = skyAt(w) * (1.0 - land.a) + land.rgb;

  if (w.y > GY0) {
    float t = pow(clamp((w.y - GY0) / (GY1 - GY0), 0.0, 1.0), GPI);
    vec2 g = vec2(uv.x, t);
    vec4 wt = texture2D(tWater, g);
    float n1 = texture2D(tPaper, w / vec2(420.0, 150.0)).g;
    float n2 = texture2D(tPaper, w / vec2(120.0, 40.0)).b;
    float d = wt.r + (n1 - 0.5) * 0.15 + (n2 - 0.5) * 0.07;
    float wa = smoothstep(0.122, 0.134, d) * wt.a;
    float wet = wt.g * (1.0 - wa) * wt.a;
    float halo = smoothstep(0.02, 0.115, d) * (1.0 - wa) * wt.a;
    col = mix(col, col * vec3(0.66, 0.67, 0.7), halo * 0.55);
    vec4 tn = texture2D(tTint, uv);
    col = mix(col, col * vec3(0.74, 0.76, 0.8), wet * 0.42);
    if (wa > 0.0) {
      vec4 wv = texture2D(tWave, g);
      vec2 sl = (wv.rg - 0.5) * 2.0;
      float persp = 0.35 + 0.65 * t;
      vec2 off = vec2(sl.x * 15.0, sl.y * 26.0) * persp;
      float st = texture2D(tPaper, vec2(w.x / 1500.0, w.y / 240.0)).g;
      float st2 = texture2D(tPaper, vec2(w.x / 700.0 + uTime * 0.004, w.y / 110.0)).g;
      vec2 rw = vec2(w.x + off.x + (st2 - 0.5) * 8.0, HOR - (w.y - HOR) * 0.36 + off.y * 0.7);
      vec3 refl = skyAt(rw);
      vec4 rl = texture2D(tRefl, (w + off * 1.3 + vec2((st2 - 0.5) * 5.0, 0.0)) / WS);
      refl = refl * (1.0 - rl.a * 0.6) + rl.rgb * 0.6;
      vec4 rd = texture2D(tDyn, (w + off * 1.5 + vec2((st2 - 0.5) * 6.0, (st - 0.5) * 3.0)) / WS);
      refl = refl * (1.0 - rd.a) + rd.rgb;
      float st3 = texture2D(tPaper, vec2(w.x / 1100.0 + 0.3, w.y / 200.0)).g;
      refl = mix(refl, refl * refl * (3.0 - 2.0 * refl), 0.6);
      refl *= (0.88 + 0.22 * st3) * mix(vec3(0.99, 0.99, 1.0), vec3(0.84, 0.89, 0.97), t);
      vec3 under = vec3(0.36, 0.45, 0.56);
      float fres = mix(0.9, 0.6, t);
      vec3 wc = mix(under, refl, fres);
      wc = mix(wc, vec3(0.5, 0.58, 0.68), 0.06 + 0.1 * t);
      float L = dot(sl, normalize(vec2(0.3, 1.0)));
      float hi = smoothstep(0.07 + 0.06 * uRain, 0.27 + 0.08 * uRain, L);
      float lo = smoothstep(0.05, 0.30, -L);
      wc = mix(wc, vec3(0.97, 0.98, 1.0), hi * 0.62);
      wc = mix(wc, wc * vec3(0.60, 0.65, 0.73), lo * 0.5);
      wc = mix(wc, vec3(1.0), clamp(wv.b * 1.3, 0.0, 0.85));
      wc = mix(wc, vec3(0.50, 0.44, 0.34) * (0.85 + 0.3 * n2), wt.b * 0.78);
      // pigment you have played into this puddle, spreading like watercolour in water
      if (tn.a > 0.003) {
        float ta = tn.a * (0.8 + 0.4 * n2);
        wc = mix(wc, wc * mix(vec3(1.0), tn.rgb * 1.3, 0.75), clamp(ta * 0.8, 0.0, 0.58));
        wc = mix(wc, tn.rgb, clamp(ta * 0.2, 0.0, 0.2));
        float e2 = 1.0 / 120.0;
        float tg = abs(texture2D(tTint, uv + vec2(e2, 0.0)).a - texture2D(tTint, uv - vec2(e2, 0.0)).a) + abs(texture2D(tTint, uv + vec2(0.0, e2 * 1.33)).a - texture2D(tTint, uv - vec2(0.0, e2 * 1.33)).a);
        wc = mix(wc, wc * tn.rgb * 0.9, clamp(tg * 2.2, 0.0, 0.35));
      }
      float edge = smoothstep(0.122, 0.13, d) * (1.0 - smoothstep(0.135, 0.2, d));
      wc *= 1.0 - edge * 0.38;
      col = mix(col, wc, wa);
    }
    // dried pigment left on the asphalt where water used to be (tide-line stain)
    if (tn.a > 0.003) col = mix(col, col * mix(vec3(1.0), tn.rgb * 1.25, 0.75), clamp(tn.a * 0.55, 0.0, 0.42) * (1.0 - wa) * wt.a);
  }

  // vividness (pigment that spreads as you play)
  vec4 pt = texture2D(tPaint, uv);
  float viv = clamp(uViv + pt.r, 0.0, 1.0);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum) * vec3(1.03, 1.0, 0.95), col, mix(0.5, 1.12, viv));
  col = mix(col, col * 0.86 + 0.14, (1.0 - viv) * 0.22);
  if (pt.g > 0.02) {
    float e = 1.6 / 96.0;
    float gx = texture2D(tPaint, uv + vec2(e, 0.0)).r - texture2D(tPaint, uv - vec2(e, 0.0)).r;
    float gy = texture2D(tPaint, uv + vec2(0.0, e * 1.33)).r - texture2D(tPaint, uv - vec2(0.0, e * 1.33)).r;
    col *= 1.0 - clamp(length(vec2(gx, gy)) * 1.2, 0.0, 0.12) * pt.g;
  }

  // gentle watercolour contrast
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.28);
  // weather / light grading
  col *= mix(vec3(1.0), vec3(0.84, 0.87, 0.93), uRain);
  col *= mix(vec3(1.0), vec3(1.08, 1.02, 0.9), uWarm);
  if (uSun > 0.01) {
    vec2 sd = w - vec2(1130.0, 74.0);
    float ang = atan(sd.y, sd.x);
    float shaft = texture2D(tPaper, vec2(ang * 0.35 + uTime * 0.002, 0.37)).g;
    col += uSun * vec3(1.0, 0.94, 0.78) * 0.12 * smoothstep(0.45, 0.75, shaft) * smoothstep(1300.0, 150.0, length(sd));
    col *= 1.0 + uSun * 0.05;
  }
  col += uFlash * vec3(1.0, 0.97, 0.9) * 0.08;
  // pigment granulation + paper tooth
  col *= 1.0 + (pap.b - 0.5) * 0.12 * (1.0 - lum);
  col *= 0.925 + 0.085 * pap.r;
  col = mix(paper, col, border);
  gl_FragColor = vec4(col, 1.0);
}`;

  function Renderer(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl');
    this.gl = gl; this.canvas = canvas;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr); this.pr = pr;
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'aP'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['uRes', 'uView', 'uTime', 'uSkyOff', 'uRainbow', 'uSun', 'uRain', 'uWarm', 'uViv', 'uFlash']) this.u[n] = gl.getUniformLocation(pr, n);
    this.tex = {};
    this.units = ['tLand', 'tSky', 'tRefl', 'tPaper', 'tWave', 'tWater', 'tPaint', 'tDyn', 'tTint'];
    this.units.forEach((n, i) => gl.uniform1i(gl.getUniformLocation(pr, n), i));
  }
  Renderer.prototype.texCanvas = function (name, cv, repeat) {
    const gl = this.gl; let t = this.tex[name];
    const unit = this.units.indexOf(name);
    gl.activeTexture(gl.TEXTURE0 + unit);
    if (!t) {
      t = this.tex[name] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    } else gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (repeat) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  };
  Renderer.prototype.texData = function (name, w, h, data) {
    const gl = this.gl; let t = this.tex[name];
    const unit = this.units.indexOf(name);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (!t) {
      t = this.tex[name] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
  };
  Renderer.prototype.draw = function (U) {
    const gl = this.gl, u = this.u;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform3f(u.uView, U.scale, U.ox, U.oy);
    gl.uniform1f(u.uTime, U.time); gl.uniform1f(u.uSkyOff, U.skyOff);
    gl.uniform1f(u.uRainbow, U.rainbow); gl.uniform1f(u.uSun, U.sun); gl.uniform1f(u.uRain, U.rain);
    gl.uniform1f(u.uWarm, U.warm); gl.uniform1f(u.uViv, U.viv); gl.uniform1f(u.uFlash, U.flash || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  N8.Renderer = Renderer;
})();
