/* まほうの洗濯機 — drum water: WebGL dye advection + rainbow vortex shading */
(function () {
  'use strict';
  var N1 = window.N1, U = N1.U;
  var Wt = (N1.Water = {});
  var gl = null, cv, progA, progD, buf, tex = [], fbo = [], cur = 0, SIM = 256;
  var locA = {}, locD = {};
  var pxW = 1, frame = 0;
  Wt.ok = false;

  var VS = 'attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }';
  var HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  var NOISE = [
    'float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }',
    'float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x), mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x), f.y); }',
    'float fbm(vec2 p){ float s=0.0; float a=0.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }'
  ].join('\n');

  var FS_ADVECT = HEAD + NOISE + [
    'varying vec2 vUv;',
    'uniform sampler2D uDye;',
    'uniform float uDt; uniform float uOmega; uniform float uTime; uniform float uDecayP; uniform float uMul;',
    'uniform vec4 uSplat[8]; uniform vec3 uSplatC[8];',
    'uniform vec4 uStir[4];',
    'vec2 vel(vec2 p){',
    '  float r = length(p);',
    '  float w = uOmega*(0.55 + 1.15*exp(-r*r*2.6));',
    '  vec2 v = vec2(-p.y, p.x)*w;',
    '  v -= p*(0.03 + 0.03*abs(uOmega));',
    '  float t = uTime*0.35;',
    '  v += 0.07*vec2(sin(p.y*5.0+t*1.3)+sin(p.y*9.0-t), cos(p.x*6.0-t*1.1)+cos(p.x*8.0+t*0.7))*(0.35+abs(uOmega)*0.25);',
    '  for(int i=0;i<4;i++){ vec2 d=p-uStir[i].xy; v += uStir[i].zw*exp(-dot(d,d)/0.035); }',
    '  return v;',
    '}',
    'void main(){',
    '  vec2 p = vUv*2.0-1.0;',
    '  vec2 v = vel(p);',
    '  vec2 mid = p - 0.5*uDt*v;',
    '  vec2 back = p - uDt*vel(mid);',
    '  vec4 c = texture2D(uDye, back*0.5+0.5)*uMul;',
    '  float rn = hash(vUv*512.0 + vec2(uTime*13.1, uTime*7.7));',
    '  c = max(c - vec4(step(rn, uDecayP)/255.0), vec4(0.0));',
    '  for(int i=0;i<8;i++){',
    '    vec4 s = uSplat[i];',
    '    if (s.w > 0.0) { vec2 d = p - s.xy; float a = s.w*exp(-dot(d,d)/(s.z*s.z)); c = c*(1.0-a) + vec4(uSplatC[i]*a, a); }',
    '  }',
    '  if (length(p) > 1.02) c = vec4(0.0);',
    '  gl_FragColor = c;',
    '}'
  ].join('\n');

  var FS_DISPLAY = HEAD + NOISE + [
    'varying vec2 vUv;',
    'uniform sampler2D uDye;',
    'uniform float uTime; uniform float uAngle; uniform float uMagic; uniform float uFoam; uniform float uSpin; uniform float uGlow; uniform float uPx;',
    'uniform vec3 uAmb; uniform vec3 uTint; uniform float uTintA; uniform float uRainbow; uniform float uSparkle;',
    'vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1.0,2.0/3.0,1.0/3.0))*6.0-3.0); return c.z*mix(vec3(1.0), clamp(p-1.0,0.0,1.0), c.y); }',
    'void main(){',
    '  vec2 p = vUv*2.0-1.0;',
    '  float r = length(p);',
    '  if (r > 1.0) { gl_FragColor = vec4(0.0); return; }',
    '  float edge = 1.0 - smoothstep(1.0-uPx*1.5, 1.0, r);',
    '  float a = atan(p.y, p.x);',
    '  float lr = log(r + 0.04);',
    '  float n1 = fbm(p*1.05 + vec2(uTime*0.02, -uTime*0.015));',
    '  float n2 = noise(p*2.2 - vec2(uTime*0.03, uTime*0.02));',
    '  float s = (a - uAngle)/6.28318 + lr*0.5 + (n1-0.5)*0.24 + (n2-0.5)*0.05;',
    '  float mg = clamp(uMagic + uRainbow*0.5, 0.0, 1.0);',
    '  float hue = fract(-s*2.0 + uTime*0.004);',
    '  vec3 rb = hsv2rgb(vec3(hue, mix(0.34, 0.76, mg), 1.0));',
    '  vec3 base = mix(vec3(0.8,0.89,0.98), vec3(0.9,0.85,0.98), n1);',
    '  vec3 col = mix(base, rb, mix(0.6, 1.0, mg));',
    '  float sb = s*6.0;',
    '  float ridge = 0.5+0.5*sin(sb*6.28318);',
    '  col *= 0.83 + 0.17*ridge;',
    '  float streak = pow(0.5+0.5*sin((sb+0.2)*6.28318), 16.0);',
    '  float sheen = 0.55 + 0.45*cos(a - 2.3);',
    '  col = mix(col, vec3(1.0), streak*(0.3+0.35*sheen)*smoothstep(0.1, 0.4, r));',
    '  float fine = 0.5+0.5*sin((s*22.0 + n1*0.8)*6.28318);',
    '  col *= 0.965 + 0.035*fine;',
    '  vec4 d = texture2D(uDye, vUv);',
    '  vec3 dc = d.rgb/max(d.a, 0.004);',
    '  float dl = dot(dc, vec3(0.299,0.587,0.114));',
    '  dc = clamp(mix(vec3(dl), dc, 1.35), 0.0, 1.0);',
    '  dc = mix(dc, vec3(1.0), 0.12);',
    '  float da = clamp(d.a*1.05, 0.0, 0.62);',
    '  col = mix(col, dc*(0.9+0.12*ridge) + vec3(streak*0.3), da);',
    '  col = mix(col, col*uTint*1.25, uTintA*0.35);',
    '  float eye = exp(-r*r*14.0);',
    '  float eyeSw = 0.5+0.5*sin(a*2.0 + lr*9.0 - uAngle*2.0);',
    '  vec3 eyeCol = mix(vec3(0.56,0.58,0.66), vec3(0.96,0.95,0.98), eyeSw);',
    '  col = mix(col, eyeCol, eye*0.85);',
    '  col *= 1.0 - 0.3*smoothstep(0.62, 1.0, r);',
    '  col *= 0.9 + 0.12*p.y;',
    // foam at the bottom
    '  float fy = -p.y;',
    '  float fl = 1.0 - uFoam*0.62;',
    '  float fn = fbm(vec2(p.x*4.0 + uTime*0.18*uSpin, p.y*2.5 - uTime*0.08));',
    '  float fm = smoothstep(fl-0.1, fl+0.05, fy + (fn-0.5)*0.42 + 0.07*sin(p.x*7.0+uTime*1.3));',
    '  vec2 cp = p*9.0 + vec2(uTime*0.3*uSpin, uTime*0.05);',
    '  vec2 ci = floor(cp); vec2 cf = fract(cp);',
    '  float md = 1.0;',
    '  for(int j=-1;j<=1;j++){ for(int i=-1;i<=1;i++){',
    '    vec2 o = vec2(float(i),float(j));',
    '    vec2 h2 = vec2(hash(ci+o), hash(ci+o+17.3));',
    '    vec2 dd = o + h2 - cf; md = min(md, dot(dd,dd)); } }',
    '  float cell = smoothstep(0.0, 0.45, md);',
    '  vec3 foamCol = vec3(1.0,0.99,0.99)*(0.9 + 0.1*fn) - vec3(0.06,0.05,0.03)*cell*0.55;',
    '  foamCol += vec3(0.05)*(1.0-cell)*smoothstep(0.05,0.0,md);',
    '  col = mix(col, foamCol, fm);',
    // sparkles (magic)
    '  vec2 sp = p*22.0 + vec2(uAngle*2.0, 0.0);',
    '  vec2 si = floor(sp); vec2 sf = fract(sp)-0.5;',
    '  float sh = hash(si);',
    '  float tw = 0.5+0.5*sin(uTime*4.0 + sh*30.0);',
    '  float spark = step(0.965 - uSparkle*0.04, sh) * smoothstep(0.18, 0.0, length(sf)) * tw;',
    '  col += spark*vec3(1.0,0.97,0.85)*(0.5+uSparkle);',
    '  col += uGlow*vec3(0.28,0.22,0.12)*(1.0-r*0.6);',
    '  col *= uAmb;',
    '  col *= 0.72 + 0.28*smoothstep(1.0, 0.92, r);',
    '  gl_FragColor = vec4(col*edge, edge);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('shader', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  function program(fs) {
    var v = compile(gl.VERTEX_SHADER, VS), f = compile(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    var p = gl.createProgram();
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('link', gl.getProgramInfoLog(p)); return null; }
    return p;
  }
  function locs(p, names) {
    var o = {};
    for (var i = 0; i < names.length; i++) o[names[i]] = gl.getUniformLocation(p, names[i]);
    return o;
  }

  Wt.init = function (canvas) {
    cv = canvas;
    var opts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false };
    try { gl = cv.getContext('webgl', opts) || cv.getContext('experimental-webgl', opts); } catch (e) { gl = null; }
    if (!gl) return false;
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); Wt.ok = false; cv.style.display = 'none'; }, false);
    progA = program(FS_ADVECT);
    progD = program(FS_DISPLAY);
    if (!progA || !progD) { gl = null; return false; }
    locA = locs(progA, ['uDye', 'uDt', 'uOmega', 'uTime', 'uDecayP', 'uMul', 'uSplat', 'uSplatC', 'uStir']);
    locD = locs(progD, ['uDye', 'uTime', 'uAngle', 'uMagic', 'uFoam', 'uSpin', 'uGlow', 'uPx', 'uAmb', 'uTint', 'uTintA', 'uRainbow', 'uSparkle']);
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (var i = 0; i < 2; i++) {
      tex[i] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIM, SIM, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      fbo[i] = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[i]);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[i], 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl = null; return false; }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    Wt.ok = true;
    return true;
  };

  Wt.resize = function (L, cssScale, dpr, quality) {
    if (!cv) return;
    var d = L.RG * 2;
    var q = quality || 0.8;
    pxW = Math.max(64, Math.round(d * cssScale * Math.min(dpr, 2) * q));
    cv.width = pxW;
    cv.height = pxW;
    cv.style.width = (d * cssScale) + 'px';
    cv.style.height = (d * cssScale) + 'px';
    cv.style.left = ((L.mx - L.RG) * cssScale) + 'px';
    cv.style.top = ((L.my - L.RG) * cssScale) + 'px';
    Wt.cssScale = cssScale;
  };

  var splatArr = new Float32Array(32), splatCArr = new Float32Array(24), stirArr = new Float32Array(16);
  Wt.update = function (dt, P) {
    if (!Wt.ok || !gl) return;
    frame++;
    dt = Math.min(dt, 1 / 20);
    // ---- advect
    splatArr.fill(0);
    splatCArr.fill(0);
    stirArr.fill(0);
    var n = Math.min(8, P.splats.length);
    for (var i = 0; i < n; i++) {
      var s = P.splats[i];
      splatArr[i * 4] = s.x;
      splatArr[i * 4 + 1] = s.y;
      splatArr[i * 4 + 2] = s.r;
      splatArr[i * 4 + 3] = s.s;
      splatCArr[i * 3] = s.c[0];
      splatCArr[i * 3 + 1] = s.c[1];
      splatCArr[i * 3 + 2] = s.c[2];
    }
    var m = Math.min(4, P.stirs.length);
    for (var j = 0; j < m; j++) {
      var st = P.stirs[j];
      stirArr[j * 4] = st.x;
      stirArr[j * 4 + 1] = st.y;
      stirArr[j * 4 + 2] = st.vx;
      stirArr[j * 4 + 3] = st.vy;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(progA);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1 - cur]);
    gl.viewport(0, 0, SIM, SIM);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex[cur]);
    gl.uniform1i(locA.uDye, 0);
    gl.uniform1f(locA.uDt, dt);
    gl.uniform1f(locA.uOmega, P.omega);
    gl.uniform1f(locA.uTime, P.time % 1000);
    gl.uniform1f(locA.uDecayP, P.decayP);
    gl.uniform1f(locA.uMul, P.mul);
    gl.uniform4fv(locA.uSplat, splatArr);
    gl.uniform3fv(locA.uSplatC, splatCArr);
    gl.uniform4fv(locA.uStir, stirArr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    cur = 1 - cur;
    // ---- display
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pxW, pxW);
    gl.useProgram(progD);
    gl.bindTexture(gl.TEXTURE_2D, tex[cur]);
    gl.uniform1i(locD.uDye, 0);
    gl.uniform1f(locD.uTime, P.time % 1000);
    gl.uniform1f(locD.uAngle, P.angle % (Math.PI * 200));
    gl.uniform1f(locD.uMagic, P.magic);
    gl.uniform1f(locD.uFoam, P.foam);
    gl.uniform1f(locD.uSpin, P.spin);
    gl.uniform1f(locD.uGlow, P.glow);
    gl.uniform1f(locD.uPx, 2 / pxW);
    gl.uniform3f(locD.uAmb, P.amb[0], P.amb[1], P.amb[2]);
    gl.uniform3f(locD.uTint, P.tint[0], P.tint[1], P.tint[2]);
    gl.uniform1f(locD.uTintA, P.tintA);
    gl.uniform1f(locD.uRainbow, P.rainbow);
    gl.uniform1f(locD.uSparkle, P.sparkle);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    cv.style.transform = 'translate(' + (P.shakeX * Wt.cssScale).toFixed(2) + 'px,' + (P.shakeY * Wt.cssScale).toFixed(2) + 'px)';
  };

  // -------- 2D fallback (no WebGL): rotating pre-rendered spiral
  var fbSprite = null;
  Wt.drawFallback = function (ctx, L, P) {
    if (!fbSprite) {
      var N = 200;
      fbSprite = U.canvas(N, N);
      var g = fbSprite.getContext('2d');
      var img = g.createImageData(N, N);
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var px = (x / N) * 2 - 1, py = (y / N) * 2 - 1, r = Math.sqrt(px * px + py * py);
        var a = Math.atan2(py, px);
        var s = a / 6.28318 + Math.log(r + 0.04) * 0.55;
        var hue = ((-s % 1) + 1) % 1;
        var c = U.hsl(hue, 0.8, 0.68);
        var o = (y * N + x) * 4;
        var ridge = 0.88 + 0.12 * Math.sin(s * 7 * 6.28318);
        img.data[o] = c[0] * 255 * ridge;
        img.data[o + 1] = c[1] * 255 * ridge;
        img.data[o + 2] = c[2] * 255 * ridge;
        img.data[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }
    ctx.save();
    ctx.translate(L.mx + P.shakeX, L.my + P.shakeY);
    U.circle(ctx, 0, 0, L.RG);
    ctx.clip();
    ctx.fillStyle = 'rgb(200,220,245)';
    ctx.fillRect(-L.RG, -L.RG, L.RG * 2, L.RG * 2);
    ctx.globalAlpha = 0.35 + P.magic * 0.65;
    ctx.rotate(P.angle);
    ctx.drawImage(fbSprite, -L.RG, -L.RG, L.RG * 2, L.RG * 2);
    ctx.globalAlpha = 1;
    ctx.rotate(-P.angle);
    ctx.fillStyle = U.css(P.tint, P.tintA * 0.3);
    ctx.fillRect(-L.RG, -L.RG, L.RG * 2, L.RG * 2);
    var fh = P.foam * L.RG * 0.6;
    ctx.fillStyle = 'rgba(250,250,255,0.95)';
    ctx.fillRect(-L.RG, L.RG - fh, L.RG * 2, fh);
    ctx.restore();
  };
})();
