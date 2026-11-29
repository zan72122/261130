/* シャボン玉ライド — renderer: shaders, batches, atlas, sky, bubbles */
(function () {
  'use strict';
  const G = window.G, U = G.U;
  const R = (G.R = {});

  /* ================= shaders ================= */
  const BATCH_VS = `
attribute vec2 aPos; attribute vec2 aUV; attribute vec4 aCol; attribute vec4 aExt;
uniform vec2 uRes;
varying vec2 vUV; varying vec4 vCol; varying vec4 vExt;
void main(){ vUV=aUV; vCol=aCol; vExt=aExt; vec2 c=aPos/uRes*2.0-1.0; gl_Position=vec4(c.x,-c.y,0.0,1.0); }`;

  const SPRITE_FS = `
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUV; varying vec4 vCol; varying vec4 vExt;
void main(){ vec4 t=texture2D(uTex,vUV); gl_FragColor=vec4(t.rgb*vCol.rgb*vCol.a, t.a*vCol.a*(1.0-vExt.x)); }`;

  const PUFF_FS = `
precision mediump float;
uniform sampler2D uTex;
uniform vec3 uShadow, uSun, uSky, uRim;
uniform vec3 uL;
varying vec2 vUV; varying vec4 vCol; varying vec4 vExt;
void main(){
  vec4 tx = texture2D(uTex, vUV);
  float dens = tx.r;
  float a = dens * vCol.a;
  if (a < 0.004) discard;
  float flip = vExt.z < 0.0 ? -1.0 : 1.0;
  float warm = abs(vExt.z);
  vec2 nxy = tx.gb*2.0-1.0; nxy.x *= flip;
  vec3 np = vec3(nxy.x, -nxy.y, sqrt(max(0.0, 1.0 - dot(nxy,nxy))));
  float hn = vExt.x, hx = vExt.y;
  vec3 nc = normalize(vec3(hx*0.9, (hn - 0.35)*1.3, 0.75));
  vec3 n = normalize(mix(np, nc, 0.62));
  float sunD = max(dot(n, uL), 0.0);
  float wrap = max(dot(n, uL)*0.5 + 0.5, 0.0);
  float skyD = 0.5 + 0.5*n.y;
  float ao = mix(0.74, 1.0, hn);
  vec3 col = uShadow*ao + uSky*skyD*0.30*ao;
  col += uSun * (sunD*0.9 + wrap*wrap*0.35) * (0.45 + 0.55*warm) * mix(0.85, 1.0, hn);
  float under = (1.0 - hn) * smoothstep(0.1, -0.6, n.y);
  col += uRim * under * 0.45 * warm;
  float edge = smoothstep(0.55, 0.0, dens);
  col += uRim * edge * (0.15 + 0.85*warm) * 0.16;
  col *= vCol.rgb;
  col += vec3(1.0,0.80,0.50) * vExt.w * (0.45 + 0.55*dens);
  gl_FragColor = vec4(col*a, a);
}`;

  const QUAD_VS = `
attribute vec2 aPos; uniform vec2 uRes; uniform vec4 uRect; varying vec2 vP;
void main(){ vec2 p = uRect.xy + aPos*uRect.zw; vP=p; vec2 c=p/uRes*2.0-1.0; gl_Position=vec4(c.x,-c.y,0.0,1.0); }`;

  const SKY_FS = `
precision highp float;
varying vec2 vP;
uniform vec2 uRes;
uniform float uTime, uPhase, uVivid, uHor;
uniform vec2 uSun;
uniform sampler2D uNoise;
uniform vec4 uRb0, uRb1;
uniform vec4 uMoon;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec3 rainbow(vec2 p, vec4 rb){
  if (rb.w <= 0.0) return vec3(0.0);
  float d = length(p - rb.xy)/rb.z;
  float b = (d - 0.90)/0.10;
  if (b < 0.0 || b > 1.0) return vec3(0.0);
  vec3 c = 0.5 + 0.5*cos(6.2831*(vec3(0.0,0.33,0.67) + b*0.82 + 0.02));
  c = mix(c, vec3(1.0), 0.15);
  float e = sin(b*3.14159);
  float fadeH = smoothstep(uHor + 10.0, uHor - uRes.y*0.25, p.y);
  return c*e*rb.w*0.30*fadeH;
}
void main(){
  float y = vP.y / uHor;
  float ph = uPhase;
  vec3 c0 = mix(vec3(0.23,0.30,0.52), vec3(0.10,0.12,0.28), ph);
  vec3 c1 = mix(vec3(0.44,0.45,0.64), vec3(0.24,0.22,0.44), ph);
  vec3 c2 = mix(vec3(0.80,0.60,0.60), vec3(0.60,0.38,0.52), ph);
  vec3 c3 = mix(vec3(1.00,0.76,0.54), vec3(0.95,0.55,0.45), ph);
  vec3 c4 = mix(vec3(1.00,0.87,0.63), vec3(1.00,0.72,0.50), ph);
  vec3 col = c0;
  col = mix(col, c1, smoothstep(0.0, 0.42, y));
  col = mix(col, c2, smoothstep(0.32, 0.74, y));
  col = mix(col, c3, smoothstep(0.64, 0.93, y));
  col = mix(col, c4, smoothstep(0.90, 1.0, y));
  float xs = vP.x / uRes.x;
  float sx = (vP.x - uSun.x) / uRes.x;
  float sunGlow = exp(-sx*sx*5.0) * smoothstep(0.30, 1.0, y);
  col += vec3(0.20,0.11,0.0)*sunGlow*(1.0-0.3*ph);
  col *= mix(vec3(1.0), vec3(0.93,0.92,1.04), smoothstep(0.2, 1.0, xs)*0.5*smoothstep(0.4,0.95,y));
  vec2 sd = (vP - uSun)/uRes.y;
  sd *= vec2(0.45, 1.5);
  float sb = exp(-dot(sd,sd)*28.0);
  col += vec3(1.0,0.84,0.55)*sb*0.30;
  // stratus streaks near horizon
  float band = smoothstep(0.58, 0.78, y) * (1.0 - smoothstep(0.93, 1.0, y));
  vec2 np = vec2(xs*1.6 + uTime*0.0015, y*7.0);
  float n = texture2D(uNoise, np*vec2(0.45,0.22)).r*0.65 + texture2D(uNoise, np*vec2(1.4,0.55)+0.3).g*0.35;
  float cl = smoothstep(0.50, 0.74, n) * band;
  vec3 under = mix(vec3(1.0,0.80,0.58), vec3(1.0,0.62,0.52), ph);
  vec3 top = mix(vec3(0.74,0.62,0.72), vec3(0.45,0.34,0.50), ph);
  vec3 scol = mix(top, under, smoothstep(0.70, 0.95, y) * 0.8 + sunGlow*0.3);
  col = mix(col, scol, cl*0.55);
  // stars (twilight)
  float sv = smoothstep(0.25, 0.9, ph) * (1.0 - smoothstep(0.15, 0.65, y));
  if (sv > 0.0) {
    vec2 cell = floor(vP / 9.0);
    float h = hash(cell);
    if (h > 0.985) {
      vec2 cp = (cell + 0.5 + (vec2(hash(cell+1.7), hash(cell+3.1)) - 0.5)*0.7)*9.0;
      float dd = length(vP - cp);
      float tw = 0.55 + 0.45*sin(uTime*(1.5 + h*3.0) + h*90.0);
      col += vec3(1.0,0.95,0.88) * smoothstep(1.5, 0.0, dd) * tw * sv * (h - 0.985)*60.0;
    }
  }
  // moon
  if (uMoon.w > 0.0) {
    float md = length(vP - uMoon.xy);
    float disc = smoothstep(uMoon.z + 1.0, uMoon.z - 1.0, md);
    float mt = texture2D(uNoise, (vP - uMoon.xy)/uMoon.z*0.12 + 0.5).b;
    vec3 mc = mix(vec3(1.0,0.96,0.86), vec3(0.92,0.88,0.82), smoothstep(0.4,0.7,mt));
    col = mix(col, mc, disc*uMoon.w);
    col += vec3(1.0,0.92,0.8) * exp(-pow(max(md - uMoon.z, 0.0)/(uMoon.z*1.6), 2.0)) * 0.18 * uMoon.w;
  }
  col += rainbow(vP, uRb0) + rainbow(vP, uRb1);
  float L = dot(col, vec3(0.3,0.59,0.11));
  col = mix(vec3(L), col, 0.72 + 0.4*uVivid);
  col += (texture2D(uNoise, vP/256.0).a - 0.5)/160.0;
  gl_FragColor = vec4(col, 1.0);
}`;

  const BUBBLE_FS = `
precision highp float;
varying vec2 vP;
uniform vec2 uC; uniform float uR; uniform float uAA;
uniform vec4 uW; uniform vec2 uW4;
uniform float uTime, uThick, uIrid, uAlpha, uSeed, uPhase;
uniform vec4 uV0, uV1, uV2;
uniform vec4 uD0, uD1, uD2;
uniform vec4 uTint;
uniform float uStage;
uniform float uBand;
uniform vec3 uPop;
uniform vec4 uWater;
uniform vec4 uGlow;
uniform sampler2D uNoise;
float wrapA(float a){ return a - 6.2831853*floor((a+3.14159265)/6.2831853); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
vec2 swirl(vec2 p, vec4 v){ if (v.z == 0.0) return p; vec2 d=p-v.xy; float a=v.z*exp(-dot(d,d)/(v.w*v.w)); return v.xy + rot(a)*d; }
float sq(float x){ return x*x; }
vec3 thinFilm(float d){
  float k = 6.2831853*1.33*d;
  vec3 c = sq(sin(k/680.0))*vec3(0.55,0.0,0.0);
  c += sq(sin(k/620.0))*vec3(0.95,0.25,0.0);
  c += sq(sin(k/575.0))*vec3(0.55,0.85,0.0);
  c += sq(sin(k/530.0))*vec3(0.10,1.0,0.15);
  c += sq(sin(k/490.0))*vec3(0.0,0.55,0.75);
  c += sq(sin(k/455.0))*vec3(0.15,0.05,1.0);
  c += sq(sin(k/420.0))*vec3(0.40,0.0,0.70);
  return c / vec3(2.70,2.70,2.60) * 2.0;
}
vec3 envCol(vec3 r){
  float e = r.y;
  vec3 zen = mix(vec3(0.44,0.48,0.68), vec3(0.17,0.19,0.38), uPhase);
  vec3 mid = mix(vec3(0.82,0.68,0.74), vec3(0.56,0.42,0.60), uPhase);
  vec3 hor = mix(vec3(1.0,0.87,0.68), vec3(1.0,0.68,0.56), uPhase);
  vec3 gnd = mix(vec3(0.34,0.35,0.26), vec3(0.17,0.15,0.20), uPhase);
  vec3 sky = mix(hor, mid, smoothstep(0.0, 0.22, e));
  sky = mix(sky, zen, smoothstep(0.22, 0.85, e));
  vec3 g = mix(hor*0.85, gnd, smoothstep(0.0, -0.16, e));
  vec3 c = mix(g, sky, smoothstep(-0.02, 0.02, e));
  c *= mix(vec3(1.05,1.0,0.94), vec3(0.90,0.93,1.07), smoothstep(-0.5, 0.8, r.z));
  vec3 sd = normalize(vec3(-0.55, 0.05, -0.83));
  float s = max(dot(r, sd), 0.0);
  c += vec3(1.0,0.82,0.55) * (pow(s, 60.0)*1.6 + pow(s, 6.0)*0.22);
  return c;
}
void main(){
  vec2 d = (vP - uC) / uR;
  float rr = length(d);
  float th = atan(d.y, d.x);
  float def = 1.0 + uW.x*cos(2.0*th) + uW.y*sin(2.0*th) + uW.z*cos(3.0*th) + uW.w*sin(3.0*th) + uW4.x*cos(4.0*th) + uW4.y*sin(4.0*th);
  float rho = rr / max(def, 0.05);
  if (rho > 1.07 + uAA*2.0) discard;
  vec2 q = d / max(def, 0.05);
  float r2 = min(dot(q,q), 1.0);
  float z = sqrt(1.0 - r2);
  float edgeA = 1.0 - smoothstep(1.0 - uAA, 1.0 + uAA, rho);
  float halo = (1.0 - smoothstep(1.0, 1.07 + uAA, rho)) * (1.0 - edgeA);
  float t = uTime;
  vec2 s = q * (1.0 + 0.28*(1.0 - z));
  vec2 p = s;
  p = swirl(p, uV0); p = swirl(p, uV1); p = swirl(p, uV2);
  vec2 vc = vec2(0.16, -0.04);
  vec2 dv = p - vc;
  p = vc + rot((1.7 + 0.6*sin(t*0.045 + uSeed*3.0) + min(uStage, 6.0)*0.12)*exp(-dot(dv,dv)*1.5))*dv;
  if (uStage > 0.0) { vec2 dv2 = p + vec2(0.25, 0.2); p = -vec2(0.25, 0.2) + rot(-min(uStage, 6.0)*0.14*exp(-dot(dv2,dv2)*2.5))*dv2; }
  vec2 e0 = p - uD0.xy, e1 = p - uD1.xy, e2 = p - uD2.xy;
  float dye = uD0.w*exp(-dot(e0,e0)/(uD0.z*uD0.z + 0.001)) + uD1.w*exp(-dot(e1,e1)/(uD1.z*uD1.z + 0.001)) + uD2.w*exp(-dot(e2,e2)/(uD2.z*uD2.z + 0.001));
  vec2 o1 = vec2(t*0.011, -t*0.008) + uSeed;
  vec2 w1 = vec2(texture2D(uNoise, p*0.16 + o1).r, texture2D(uNoise, p*0.16 + o1 + 0.43).g) - 0.5;
  vec2 pw = p + w1*1.6;
  vec2 o2 = vec2(-t*0.007, t*0.010);
  vec2 w2 = vec2(texture2D(uNoise, pw*0.22 + o2 + 0.21).g, texture2D(uNoise, pw*0.22 + o2 + 0.71).r) - 0.5;
  pw += w2*1.15;
  float f = texture2D(uNoise, pw*(0.19 + min(uStage, 6.0)*0.005) + vec2(0.31,0.17)*uSeed).r;
  float f2 = texture2D(uNoise, pw*0.62 + 0.5).b;
  float m = smoothstep(0.28, 0.72, texture2D(uNoise, pw*0.11 + vec2(0.7,0.1) + uSeed*0.1).g);
  float drain = mix(0.50, 1.45, clamp(q.y*0.5 + 0.5, 0.0, 1.0));
  m = max(m, min(1.0, dye*1.2));
  float dn = max(0.06, uThick * drain * (0.40 + 1.10*f + 0.12*f2) * (1.0 - min(dye, 1.0)*0.55) + dye*0.10*sin(f*12.0));
  float dnm = 170.0 + 720.0*dn;
  float cosT = sqrt(1.0 - r2/(1.33*1.33));
  vec3 film = thinFilm(dnm*cosT);
  film = clamp(mix(vec3(dot(film, vec3(0.333))), film, 1.6), 0.0, 1.7);
  film = mix(film, film*uTint.rgb*1.4, uTint.a*0.3);
  float F = 0.03 + 0.97*pow(1.0 - z, 3.0);
  vec3 n = vec3(q.x, -q.y, z);
  vec3 rd = vec3(2.0*z*n.x, 2.0*z*n.y, 2.0*z*z - 1.0);
  vec3 env = envCol(rd);
  float irid = uIrid * mix(0.35, 1.0, m) * (1.0 + min(dye, 1.2)*0.55);
  float fil = 0.5 + 0.5*sin(f*19.0 + f2*4.0 + t*0.05);
  fil = fil*fil*fil;
  float veil = clamp(0.035 + F*0.78, 0.0, 1.0);
  vec3 col = env * veil * mix(vec3(1.0), film*1.15, clamp(irid*0.8, 0.0, 1.0));
  col += film * irid * (0.05 + 0.34*fil*m + 0.2*F) * (0.6 + 0.4*dot(env, vec3(0.333)));
  col += vec3(0.80,0.78,0.95) * 0.035;
  float alpha = veil*0.7 + irid*0.02 + 0.02;
  float ang = atan(-q.y, q.x);
  float cres = smoothstep(0.60, 0.90, rho) * (1.0 - smoothstep(0.93, 1.0, rho)) * exp(-sq(wrapA(ang - 2.2)*1.3));
  col += vec3(1.0,0.97,0.93)*cres*0.50; alpha += cres*0.25;
  vec2 hp = rot(0.6)*(q - vec2(-0.40,-0.52)); hp *= vec2(1.0, 2.2);
  float spec = exp(-dot(hp,hp)*30.0);
  col += vec3(1.0)*spec*0.45; alpha += spec*0.3;
  vec2 hp2 = rot(-0.5)*(q - vec2(0.10, -0.12)) * vec2(9.0, 1.8);
  float spec2 = exp(-dot(hp2,hp2)*14.0) * 0.28;
  col += vec3(1.0,0.97,0.9)*spec2; alpha += spec2*0.2;
  float glint = smoothstep(0.84, 0.99, rho) * exp(-sq(wrapA(ang - 3.25)*2.2));
  col += vec3(1.0,0.80,0.55)*glint*0.55;
  if (uBand > 0.0) {
    float bandM = smoothstep(0.865, 0.89, rho) * (1.0 - smoothstep(0.915, 0.94, rho));
    vec3 rbc = 0.5 + 0.5*cos(6.2831*(vec3(0.0,0.33,0.67) + ang/6.2831 + t*0.035));
    col += rbc * bandM * 0.34 * uBand; alpha += bandM * 0.04 * uBand;
  }
  float rim = smoothstep(0.95, 0.995, rho);
  col += (vec3(0.85,0.85,0.9) + film*0.35)*rim*0.30; alpha += rim*0.22;
  if (uWater.z > 0.0) {
    float lvl = uWater.x + uWater.y*q.x + 0.05*sin(q.x*6.0 + t*3.0 + uSeed*9.0)*uWater.w;
    float wm = smoothstep(lvl - 0.03, lvl + 0.03, q.y) * uWater.z;
    vec3 wc = mix(vec3(0.40,0.64,0.92), vec3(0.78,0.90,1.0), z*0.4 + 0.1);
    col = mix(col, wc*0.75 + col*0.25, wm*0.65);
    alpha = mix(alpha, 0.5, wm*0.6);
    float men = exp(-sq((q.y - lvl)/0.03)) * uWater.z;
    col += vec3(1.0)*men*0.30; alpha += men*0.15;
  }
  col += film * min(dye, 1.2) * 0.16 * uAlpha;
  col += uTint.rgb * uTint.a * (0.025 + 0.05*F) * (0.5 + 0.5*m);
  if (uGlow.a > 0.0) col += uGlow.rgb * uGlow.a * (1.0 - r2*0.85) * 0.9;
  if (uPop.z > 0.0) {
    float hd = length(q - uPop.xy);
    if (hd < uPop.z) discard;
    float e = 1.0 - smoothstep(uPop.z, uPop.z + 0.10, hd);
    col += vec3(1.0)*e*0.55; alpha += e*0.35;
  }
  col *= edgeA; alpha *= edgeA;
  col += vec3(1.0,0.95,0.88)*halo*0.05;
  gl_FragColor = vec4(col*uAlpha, clamp(alpha, 0.0, 1.0)*uAlpha);
}`;


  const PUFFACC_FS = `
precision mediump float;
uniform sampler2D uTex; uniform float uPass;
varying vec2 vUV; varying vec4 vCol; varying vec4 vExt;
void main(){
  float h = texture2D(uTex, vUV).r * vCol.a * 0.42;
  if (uPass < 0.5) gl_FragColor = vec4(h, h*vExt.x, h*vExt.y, h*vExt.z);
  else gl_FragColor = vec4(h*vCol.r, h*vCol.g, h*vCol.b, h*vExt.w);
}`;

  const CLOUD_FS = `
precision highp float;
varying vec2 vP;
uniform vec2 uRes;
uniform sampler2D uA, uB, uNoise;
uniform vec2 uTx;
uniform float uGK, uTime;
uniform vec3 uShadow, uSun, uSky, uRim, uL;
void main(){
  vec2 uv = vec2(vP.x/uRes.x, 1.0 - vP.y/uRes.y);
  vec4 a = texture2D(uA, uv);
  float d = a.r;
  if (d < 0.012) discard;
  float dL = texture2D(uA, uv - vec2(uTx.x, 0.0)).r;
  float dR = texture2D(uA, uv + vec2(uTx.x, 0.0)).r;
  float dD = texture2D(uA, uv - vec2(0.0, uTx.y)).r;
  float dU = texture2D(uA, uv + vec2(0.0, uTx.y)).r;
  vec2 np = vP / 90.0;
  float n1 = texture2D(uNoise, np*0.23 + vec2(uTime*0.002, 0.0)).r;
  float n2 = texture2D(uNoise, np*0.9 + vec2(0.0, uTime*0.003)).b;
  float nz = n1*0.6 + n2*0.4;
  float edgeZone = 1.0 - smoothstep(0.05, 0.45, d);
  float dd = d + (nz - 0.5)*0.22*(0.15 + edgeZone);
  vec3 n = normalize(vec3(-(dR - dL)*uGK, -(dU - dD)*uGK, 1.0));
  float nxb = texture2D(uNoise, np*0.23 + vec2(uTime*0.002 + 0.012, 0.0)).r;
  float nyb = texture2D(uNoise, np*0.23 + vec2(uTime*0.002, 0.012)).r;
  n = normalize(n + vec3(-(nxb - n1)*3.0, (nyb - n1)*3.0, 0.0));
  float hn = clamp(a.g/d, 0.0, 1.0), warm = clamp(a.b/d, 0.0, 1.0), hx = clamp(a.a/d, 0.0, 1.0)*2.0 - 1.0;
  vec3 nc = normalize(vec3(hx*0.7, (hn - 0.42)*1.1, 0.85));
  n = normalize(n + nc*0.6);
  float sunD = max(dot(n, uL), 0.0);
  float wrap = dot(n, uL)*0.5 + 0.5;
  float skyD = 0.5 + 0.5*n.y;
  float thick = smoothstep(0.1, 1.1, d);
  float ao = mix(0.66, 1.0, hn) * mix(1.0, 0.82, thick*(1.0 - hn));
  float sw = pow(sunD, 1.2) * (0.45 + 0.55*warm);
  vec3 col = (uShadow*ao + uSky*skyD*0.30*ao) * (1.0 - 0.42*sw);
  col += uSun * (sw*0.88 + wrap*wrap*0.14*(0.45 + 0.55*warm));
  float under = (1.0 - hn) * smoothstep(0.25, -0.7, n.y);
  col += uRim * under * 0.35 * warm;
  float thin = 1.0 - smoothstep(0.03, 0.32, dd);
  col += uRim * thin * (0.2 + 0.8*warm) * 0.3;
  vec4 b = texture2D(uB, uv);
  float grey = clamp(b.r/d, 0.0, 1.0), pink = clamp(b.g/d, 0.0, 1.0), glow = b.b/d, flatn = clamp(b.a/d, 0.0, 1.0);
  col = mix(col, mix(uShadow*1.3 + uSun*0.3 + uSky*0.15, uShadow*0.65 + uSun*0.8 + uRim*0.35, smoothstep(0.65, 0.0, hn)), flatn*0.75);
  col = mix(col, dot(col, vec3(0.33))*vec3(0.84,0.86,0.98), grey*0.6);
  col *= mix(vec3(1.0), vec3(1.10,0.84,0.97), pink);
  col += vec3(1.0,0.78,0.48)*glow*(0.35 + 0.65*thick);
  float alpha = smoothstep(0.02, 0.3, dd);
  gl_FragColor = vec4(col*alpha, alpha);
}`;

  /* ================= batch ================= */
  const FL = 12;
  function Batch(maxQuads) {
    const gl = G.gl;
    this.max = maxQuads;
    this.data = new Float32Array(maxQuads * 4 * FL);
    this.n = 0;
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
  }
  Batch.prototype.quad = function (cx, cy, w, h, rot, uv, r, g, b, a, e0, e1, e2, e3) {
    if (this.n >= this.max) return;
    const d = this.data;
    let o = this.n * 4 * FL;
    const hw = w * 0.5, hh = h * 0.5;
    let cs = 1, sn = 0;
    if (rot) { cs = Math.cos(rot); sn = Math.sin(rot); }
    const u0 = uv[0], v0 = uv[1], u1 = uv[2], v1 = uv[3];
    for (let i = 0; i < 4; i++) {
      const sx = (i & 1) ? hw : -hw, sy = (i & 2) ? hh : -hh;
      d[o] = cx + sx * cs - sy * sn;
      d[o + 1] = cy + sx * sn + sy * cs;
      d[o + 2] = (i & 1) ? u1 : u0;
      d[o + 3] = (i & 2) ? v1 : v0;
      d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = a;
      d[o + 8] = e0 || 0; d[o + 9] = e1 || 0; d[o + 10] = e2 || 0; d[o + 11] = e3 || 0;
      o += FL;
    }
    this.n++;
  };
  // arbitrary quad (4 points), used for stretched lines
  Batch.prototype.line = function (x0, y0, x1, y1, wd, uv, r, g, b, a, add) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
    this.quad((x0 + x1) / 2, (y0 + y1) / 2, L, wd, Math.atan2(dy, dx), uv, r, g, b, a, add || 0);
  };
  Batch.prototype.flush = function (prog, tex, keep) {
    if (!this.n) return;
    const gl = G.gl;
    gl.useProgram(prog.p);
    gl.uniform2f(prog.u('uRes'), G.W, G.H);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(prog.u('uTex'), 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * 4 * FL));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, FL * 4, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, FL * 4, 8);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, FL * 4, 16);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, FL * 4, 32);
    gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_SHORT, 0);
    if (!keep) this.n = 0;
  };

  /* ================= init ================= */
  R.init = function () {
    const gl = G.gl;
    R.spriteP = G.program(BATCH_VS, SPRITE_FS);
    R.puffP = G.program(BATCH_VS, PUFF_FS);
    R.accP = G.program(BATCH_VS, PUFFACC_FS);
    R.cloudP = G.program(QUAD_VS, CLOUD_FS);
    R.hf = gl.getExtension('OES_texture_half_float');
    R.hfl = gl.getExtension('OES_texture_half_float_linear');
    gl.getExtension('EXT_color_buffer_half_float');
    R.skyP = G.program(QUAD_VS, SKY_FS);
    R.bubP = G.program(QUAD_VS, BUBBLE_FS);
    const MAXQ = 6000;
    const idx = new Uint16Array(MAXQ * 6);
    for (let i = 0; i < MAXQ; i++) {
      idx[i * 6] = i * 4; idx[i * 6 + 1] = i * 4 + 1; idx[i * 6 + 2] = i * 4 + 2;
      idx[i * 6 + 3] = i * 4 + 1; idx[i * 6 + 4] = i * 4 + 3; idx[i * 6 + 5] = i * 4 + 2;
    }
    R.ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    R.quadVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    R.sb = new Batch(MAXQ);   // sprites
    R.pb = new Batch(2500);   // cloud puffs
    const ns = 256;
    R.noiseTex = G.texFromSource(null, { data: G.makeNoiseData(ns), w: ns, h: ns, repeat: true, premult: false });
    R.buildAtlas();
    R.buildPuffs();
    // rider canvas texture
    R.riderTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, R.riderTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };

  R.useQuad = function (prog) {
    const gl = G.gl;
    gl.useProgram(prog.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.quadVbo);
    gl.enableVertexAttribArray(0);
    for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.uniform2f(prog.u('uRes'), G.W, G.H);
  };

  /* ================= atlas ================= */
  const CELL = 128;
  R.atlas = {};
  R.buildAtlas = function () {
    const S = 1024;
    const cv = G.makeCanvas(S, S);
    const c = cv.getContext('2d');
    let slot = 0;
    const add = (name, fn) => {
      const gx = (slot % 8) * CELL, gy = Math.floor(slot / 8) * CELL;
      slot++;
      c.save();
      c.beginPath(); c.rect(gx, gy, CELL, CELL); c.clip();
      c.translate(gx + CELL / 2, gy + CELL / 2);
      fn(c);
      c.restore();
      const pad = 1.5;
      R.atlas[name] = [(gx + pad) / S, (gy + pad) / S, (gx + CELL - pad) / S, (gy + CELL - pad) / S];
    };
    const radial = (r, stops) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const s of stops) g.addColorStop(s[0], s[1]);
      return g;
    };
    const circle = (x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };

    add('glow', () => {
      c.fillStyle = radial(62, [[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,0.78)'], [0.42, 'rgba(255,255,255,0.32)'], [0.7, 'rgba(255,255,255,0.08)'], [1, 'rgba(255,255,255,0)']]);
      c.fillRect(-64, -64, 128, 128);
    });
    add('dot', () => {
      c.fillStyle = radial(60, [[0, 'rgba(255,255,255,1)'], [0.8, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
      c.fillRect(-64, -64, 128, 128);
    });
    add('ring', () => {
      c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,0.9)';
      c.beginPath(); c.arc(0, 0, 54, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 16; c.strokeStyle = 'rgba(255,255,255,0.25)';
      c.beginPath(); c.arc(0, 0, 52, 0, Math.PI * 2); c.stroke();
    });
    add('spark', () => {
      c.fillStyle = radial(30, [[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
      c.fillRect(-64, -64, 128, 128);
      c.fillStyle = '#fff';
      for (let i = 0; i < 2; i++) {
        c.save(); c.rotate(i * Math.PI / 2);
        c.beginPath(); c.moveTo(-60, 0); c.quadraticCurveTo(0, -5, 60, 0); c.quadraticCurveTo(0, 5, -60, 0); c.fill();
        c.restore();
      }
    });
    add('star5', () => {
      c.fillStyle = radial(60, [[0, 'rgba(255,250,220,0.55)'], [1, 'rgba(255,240,200,0)']]);
      c.fillRect(-64, -64, 128, 128);
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 17 : 38;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = '#fff2b0'; c.stroke();
      c.fillStyle = '#fff6c8'; c.fill();
      circle(-8, -8, 6, 'rgba(255,255,255,0.9)');
    });
    add('drop', () => {
      c.beginPath();
      c.moveTo(0, -52);
      c.bezierCurveTo(10, -30, 34, -6, 34, 16);
      c.bezierCurveTo(34, 38, 18, 50, 0, 50);
      c.bezierCurveTo(-18, 50, -34, 38, -34, 16);
      c.bezierCurveTo(-34, -6, -10, -30, 0, -52);
      const g = c.createLinearGradient(-30, -40, 30, 50);
      g.addColorStop(0, 'rgba(225,240,255,0.55)');
      g.addColorStop(0.5, 'rgba(160,200,245,0.45)');
      g.addColorStop(1, 'rgba(255,205,170,0.75)');
      c.fillStyle = g; c.fill();
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
      c.fillStyle = radial(20, [[0, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]);
      c.save(); c.translate(-12, 2); c.scale(0.7, 1.2); c.fillRect(-20, -20, 40, 40); c.restore();
      circle(14, 30, 5, 'rgba(255,255,255,0.7)');
    });
    add('puddle', () => {
      c.save(); c.scale(1, 0.42);
      const g = c.createLinearGradient(0, -60, 0, 60);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.5, 'rgba(235,235,250,0.9)');
      g.addColorStop(1, 'rgba(210,215,240,0.85)');
      c.beginPath(); c.arc(0, 0, 58, 0, Math.PI * 2); c.fillStyle = g; c.fill();
      c.lineWidth = 5; c.strokeStyle = 'rgba(90,90,110,0.35)'; c.stroke();
      c.restore();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath(); c.ellipse(-12, -6, 26, 4, -0.1, 0, Math.PI * 2); c.fill();
    });
    const FLC = [['#f6a6c1', '#fff2a8'], ['#ffd76a', '#ff9f43'], ['#ffffff', '#ffd76a'], ['#c9a7f2', '#fff2a8'], ['#ff8f7a', '#fff2a8'], ['#8fc8ff', '#ffffff']];
    FLC.forEach((fc, i) => add('flower' + i, () => {
      const rng = U.mulberry(100 + i);
      for (let k = 0; k < 9; k++) {
        const x = (rng() - 0.5) * 70, y = 18 + (rng() - 0.3) * 26;
        c.fillStyle = k % 2 ? '#5d7a43' : '#47643a';
        c.beginPath(); c.ellipse(x, y, 16, 9, rng() - 0.5, 0, Math.PI * 2); c.fill();
      }
      for (let k = 0; k < 6; k++) {
        const x = (rng() - 0.5) * 72, y = (rng() - 0.6) * 50, r = 9 + rng() * 5;
        c.fillStyle = fc[0];
        for (let p = 0; p < 5; p++) {
          const a = p * Math.PI * 2 / 5 + rng();
          c.beginPath(); c.arc(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.62, 0, Math.PI * 2); c.fill();
        }
        circle(x, y, r * 0.42, fc[1]);
        circle(x - r * 0.4, y - r * 0.5, r * 0.25, 'rgba(255,255,255,0.6)');
      }
    }));
    add('sprout', () => {
      c.strokeStyle = '#5c7d3c'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 50); c.quadraticCurveTo(-4, 10, 0, -6); c.stroke();
      c.fillStyle = '#7fae4e';
      c.beginPath(); c.ellipse(-18, -12, 22, 11, -0.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#93c25a';
      c.beginPath(); c.ellipse(18, -16, 22, 11, 0.5, 0, Math.PI * 2); c.fill();
    });
    const tree = (cols, tall) => () => {
      c.fillStyle = 'rgba(40,40,40,0.28)';
      c.beginPath(); c.ellipse(4, 54, 34, 8, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#5e4a3c'; c.fillRect(-5, 20, 10, 34);
      const rng = U.mulberry(tall ? 7 : 3);
      const blobs = tall
        ? [[0, -20, 26], [0, 4, 30], [-6, -40, 18], [4, 24, 26]]
        : [[0, -4, 40], [-22, 4, 28], [22, 2, 28], [-10, -24, 26], [14, -22, 26], [0, 16, 30]];
      for (const b of blobs) circle(b[0], b[1], b[2], cols[0]);
      for (const b of blobs) circle(b[0] - b[2] * 0.18, b[1] - b[2] * 0.18, b[2] * 0.78, cols[1]);
      for (const b of blobs) circle(b[0] - b[2] * 0.38, b[1] - b[2] * 0.36, b[2] * 0.42, cols[2]);
      for (let k = 0; k < 14; k++) {
        const b = blobs[(rng() * blobs.length) | 0];
        circle(b[0] + (rng() - 0.5) * b[2], b[1] + (rng() - 0.5) * b[2], 3 + rng() * 4, cols[3]);
      }
    };
    add('tree', tree(['#3c4c31', '#55683f', '#8c8f55', 'rgba(220,200,130,0.45)']));
    add('blossom', tree(['#a86a83', '#d993ad', '#f6c3d3', 'rgba(255,240,245,0.8)']));
    add('cypress', tree(['#33432c', '#4b5e3a', '#7d8450', 'rgba(220,200,130,0.4)'], true));
    add('seed', () => {
      c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI * 0.95 + (i / 13) * Math.PI * 0.9;
        c.beginPath(); c.moveTo(0, 10); c.lineTo(Math.cos(a) * 44, 10 + Math.sin(a) * 44); c.stroke();
        circle(Math.cos(a) * 44, 10 + Math.sin(a) * 44, 3, 'rgba(255,255,255,0.8)');
      }
      c.strokeStyle = 'rgba(240,235,220,0.9)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, 10); c.lineTo(0, 44); c.stroke();
      c.fillStyle = '#9b7d5a'; c.beginPath(); c.ellipse(0, 50, 4, 8, 0, 0, Math.PI * 2); c.fill();
    });
    add('petal', () => {
      const g = c.createLinearGradient(0, -40, 0, 40);
      g.addColorStop(0, '#ffe3ec'); g.addColorStop(1, '#f39ab8');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(0, 44); c.bezierCurveTo(-40, 10, -26, -40, -6, -44); c.lineTo(0, -34); c.lineTo(6, -44); c.bezierCurveTo(26, -40, 40, 10, 0, 44); c.fill();
    });
    add('fluff', () => {
      const rng = U.mulberry(55);
      for (let i = 0; i < 9; i++) {
        const x = (rng() - 0.5) * 50, y = (rng() - 0.5) * 34, r = 16 + rng() * 14;
        c.fillStyle = radial(r, [[0, 'rgba(255,255,255,0.95)'], [0.7, 'rgba(255,250,250,0.7)'], [1, 'rgba(255,255,255,0)']]);
        c.save(); c.translate(x, y); c.fillRect(-r, -r, r * 2, r * 2); c.restore();
      }
    });
    add('firefly', () => {
      c.fillStyle = radial(60, [[0, 'rgba(255,255,220,1)'], [0.12, 'rgba(250,255,170,0.95)'], [0.35, 'rgba(220,255,120,0.35)'], [1, 'rgba(200,255,100,0)']]);
      c.fillRect(-64, -64, 128, 128);
    });
    add('lantern', () => {
      c.fillStyle = radial(62, [[0, 'rgba(255,200,120,0.6)'], [1, 'rgba(255,170,90,0)']]);
      c.fillRect(-64, -64, 128, 128);
      c.beginPath(); c.moveTo(-20, -30); c.lineTo(20, -30); c.lineTo(26, 28); c.quadraticCurveTo(0, 36, -26, 28); c.closePath();
      const g = c.createLinearGradient(0, -30, 0, 34);
      g.addColorStop(0, '#ffd08a'); g.addColorStop(0.6, '#ffb35c'); g.addColorStop(1, '#fff0c0');
      c.fillStyle = g; c.fill();
      c.strokeStyle = 'rgba(160,80,40,0.5)'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(200,110,50,0.35)';
      c.beginPath(); c.moveTo(-8, -30); c.lineTo(-10, 30); c.moveTo(8, -30); c.lineTo(10, 30); c.stroke();
      circle(0, 26, 8, 'rgba(255,255,230,0.95)');
    });
    add('lamp', () => {
      c.fillStyle = radial(40, [[0, 'rgba(255,220,150,0.8)'], [1, 'rgba(255,200,120,0)']]);
      c.save(); c.translate(0, -30); c.fillRect(-40, -40, 80, 80); c.restore();
      c.fillStyle = '#4a4048'; c.fillRect(-3, -22, 6, 74);
      c.fillRect(-12, 48, 24, 6);
      c.beginPath(); c.moveTo(-12, -44); c.lineTo(12, -44); c.lineTo(9, -20); c.lineTo(-9, -20); c.closePath();
      c.fillStyle = '#ffe2a0'; c.fill(); c.strokeStyle = '#4a4048'; c.lineWidth = 3; c.stroke();
      c.beginPath(); c.moveTo(-15, -44); c.lineTo(0, -54); c.lineTo(15, -44); c.closePath(); c.fillStyle = '#4a4048'; c.fill();
    });
    add('smoke', () => {
      const rng = U.mulberry(77);
      for (let i = 0; i < 7; i++) {
        const x = (rng() - 0.5) * 40, y = (rng() - 0.5) * 40, r = 22 + rng() * 18;
        c.fillStyle = radial(r, [[0, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']]);
        c.save(); c.translate(x, y); c.fillRect(-r, -r, r * 2, r * 2); c.restore();
      }
    });
    add('berry', () => {
      c.fillStyle = radial(60, [[0, 'rgba(255,255,255,0.08)'], [0.75, 'rgba(230,220,255,0.25)'], [0.92, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]);
      c.fillRect(-64, -64, 128, 128);
      const cols = ['rgba(255,120,200,0.55)', 'rgba(120,200,255,0.55)', 'rgba(255,230,120,0.55)', 'rgba(140,255,180,0.5)'];
      c.lineWidth = 6;
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = cols[i];
        c.beginPath(); c.arc(0, 0, 52 - i * 5, Math.PI * (0.9 + i * 0.12), Math.PI * (1.6 + i * 0.15)); c.stroke();
        c.beginPath(); c.arc(0, 0, 50 - i * 4, Math.PI * (0.05 + i * 0.1), Math.PI * (0.45 + i * 0.1)); c.stroke();
      }
      c.fillStyle = radial(16, [[0, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]);
      c.save(); c.translate(-20, -22); c.fillRect(-16, -16, 32, 32); c.restore();
    });
    add('streak', () => {
      const g = c.createLinearGradient(-64, 0, 64, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.ellipse(0, 0, 63, 12, 0, 0, Math.PI * 2); c.fill();
    });
    add('pillow', () => {
      c.fillStyle = 'rgba(40,30,40,0.25)'; c.beginPath(); c.ellipse(2, 30, 52, 10, 0, 0, Math.PI * 2); c.fill();
      const g = c.createLinearGradient(0, -30, 0, 30);
      g.addColorStop(0, '#fff3f6'); g.addColorStop(1, '#f1b6c8');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(-54, -18); c.quadraticCurveTo(0, -36, 54, -18); c.quadraticCurveTo(64, 0, 54, 22); c.quadraticCurveTo(0, 36, -54, 22); c.quadraticCurveTo(-64, 0, -54, -18); c.fill();
      c.strokeStyle = 'rgba(200,120,150,0.5)'; c.lineWidth = 3; c.stroke();
      for (let i = -1; i <= 1; i++) circle(i * 24, 0, 3.5, 'rgba(200,110,140,0.6)');
    });
    add('heart', () => {
      c.fillStyle = '#ff8fb1';
      c.beginPath(); c.moveTo(0, 40); c.bezierCurveTo(-60, 0, -36, -50, 0, -18); c.bezierCurveTo(36, -50, 60, 0, 0, 40); c.fill();
      circle(-18, -16, 8, 'rgba(255,255,255,0.7)');
    });
    add('leaf', () => {
      c.fillStyle = '#7ea24a';
      c.beginPath(); c.moveTo(0, -50); c.quadraticCurveTo(34, 0, 0, 50); c.quadraticCurveTo(-34, 0, 0, -50); c.fill();
      c.strokeStyle = '#5b7d36'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -46); c.lineTo(0, 46); c.stroke();
    });
    add('fruit', () => {
      circle(0, 6, 40, '#e0574f'); circle(-10, -4, 30, '#ef7a6a'); circle(-16, -12, 10, 'rgba(255,255,255,0.7)');
      c.fillStyle = '#6a8f3a'; c.beginPath(); c.ellipse(10, -38, 14, 6, -0.5, 0, Math.PI * 2); c.fill();
    });
    add('foam', () => {
      const rng = U.mulberry(31);
      for (let i = 0; i < 16; i++) {
        const x = (rng() - 0.5) * 90, y = (rng() - 0.5) * 40 + 8, r = 6 + rng() * 12;
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2; c.stroke();
        circle(x - r * 0.35, y - r * 0.35, r * 0.22, 'rgba(255,255,255,0.95)');
      }
    });
    add('lily', () => {
      c.fillStyle = '#5f8f4a'; c.beginPath(); c.ellipse(0, 14, 50, 20, 0, 0.25, Math.PI * 2 - 0.1); c.lineTo(0, 14); c.fill();
      c.fillStyle = '#f7c6d8';
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i - 3.5) * 0.35;
        c.beginPath(); c.ellipse(Math.cos(a) * 12, -4 + Math.sin(a) * 10, 8, 18, a + Math.PI / 2, 0, Math.PI * 2); c.fill();
      }
      circle(0, -4, 7, '#ffe27a');
    });
    add('flowerbox', () => {
      c.fillStyle = '#8a5a44'; c.fillRect(-56, 10, 112, 26);
      c.fillStyle = '#a36d52'; c.fillRect(-56, 10, 112, 7);
      const cols = ['#ff8fb1', '#ffd76a', '#ffffff', '#ff8f7a', '#c9a7f2'];
      for (let i = 0; i < 9; i++) {
        const x = -48 + i * 12;
        c.fillStyle = '#4f7a3a'; c.beginPath(); c.ellipse(x, 6, 9, 12, 0, 0, Math.PI * 2); c.fill();
        circle(x + 2, -8 + (i % 2) * 6, 7, cols[i % cols.length]);
      }
    });
    add('winlight', () => {
      const g = c.createRadialGradient(0, 0, 4, 0, 0, 60);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.75, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0.0)');
      c.fillStyle = g;
      c.beginPath(); c.roundRect ? c.roundRect(-54, -54, 108, 108, 18) : c.rect(-54, -54, 108, 108); c.fill();
    });
    add('carpet', () => {
      const rng = U.mulberry(91);
      for (let i = 0; i < 46; i++) {
        const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * 56;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.45;
        c.fillStyle = ['#ffd0de', '#f7a8c0', '#ffe6ee', '#f290b0'][i % 4];
        c.beginPath(); c.ellipse(x, y, 6, 3.5, rng() * 3, 0, Math.PI * 2); c.fill();
      }
    });
    add('grass', () => {
      c.strokeStyle = '#6f8f45'; c.lineWidth = 4; c.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 9;
        c.beginPath(); c.moveTo(x, 50); c.quadraticCurveTo(x + (i - 4) * 2, 10, x + (i - 4) * 5, -20 + Math.abs(i - 4) * 8); c.stroke();
      }
    });
    add('soft', () => {
      c.fillStyle = radial(62, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
      c.fillRect(-64, -64, 128, 128);
    });
    add('roofgarden', () => {
      const rng = U.mulberry(17);
      for (let i = 0; i < 12; i++) {
        const x = (rng() - 0.5) * 100, y = (rng() - 0.5) * 20 + 10;
        c.fillStyle = '#58803e'; c.beginPath(); c.ellipse(x, y, 12, 8, 0, 0, Math.PI * 2); c.fill();
      }
      const cols = ['#ff8fb1', '#ffd76a', '#ffffff', '#ff8f7a', '#c9a7f2', '#8fc8ff'];
      for (let i = 0; i < 14; i++) circle((rng() - 0.5) * 96, (rng() - 0.5) * 22, 5 + rng() * 3, cols[i % 6]);
    });
    add('kite', () => {
      c.beginPath(); c.moveTo(0, -56); c.lineTo(36, -6); c.lineTo(0, 44); c.lineTo(-36, -6); c.closePath();
      c.fillStyle = '#ff7f6e'; c.fill();
      c.beginPath(); c.moveTo(0, -56); c.lineTo(36, -6); c.lineTo(0, -6); c.closePath(); c.fillStyle = '#ffd36a'; c.fill();
      c.beginPath(); c.moveTo(0, -6); c.lineTo(-36, -6); c.lineTo(0, 44); c.closePath(); c.fillStyle = '#7fc4ff'; c.fill();
      c.strokeStyle = 'rgba(90,60,60,0.6)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, -56); c.lineTo(0, 44); c.moveTo(-36, -6); c.lineTo(36, -6); c.stroke();
    });
    add('thinring', () => {
      c.lineWidth = 2.2; c.strokeStyle = 'rgba(255,255,255,1)';
      c.beginPath(); c.arc(0, 0, 58, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,0.22)';
      c.beginPath(); c.arc(0, 0, 57, 0, Math.PI * 2); c.stroke();
    });
    add('crown', () => {
      const g = c.createLinearGradient(0, -40, 0, 30);
      g.addColorStop(0, '#fff3c0'); g.addColorStop(0.5, '#f2c25a'); g.addColorStop(1, '#c98a2e');
      c.fillStyle = g; c.strokeStyle = 'rgba(140,90,30,0.7)'; c.lineWidth = 3; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-50, 26); c.lineTo(-54, -14); c.lineTo(-30, 6); c.lineTo(-16, -34); c.lineTo(0, 0); c.lineTo(16, -34); c.lineTo(30, 6); c.lineTo(54, -14); c.lineTo(50, 26); c.closePath();
      c.fill(); c.stroke();
      c.fillStyle = '#c98a2e'; c.fillRect(-50, 18, 100, 10);
      const gem = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.35, 0, Math.PI * 2); c.fill(); };
      gem(0, 10, 9, '#ff7fa8'); gem(-30, 14, 6, '#7fc4ff'); gem(30, 14, 6, '#9fe08a');
      gem(-16, -34, 5, '#ffe27a'); gem(16, -34, 5, '#ffe27a'); gem(-54, -14, 4, '#c9a7f2'); gem(54, -14, 4, '#c9a7f2');
    });
    R.atlasCanvas = cv;
    R.atlasTex = G.texFromSource(cv, { mip: true });
  };

  /* ================= cloud puff texture ================= */
  R.buildPuffs = function () {
    // each tile is a smooth bell-shaped height field (zero slope at the rim, so summed puffs never show seams)
    const T = 256, S = 512;
    const data = new Uint8Array(S * S * 4);
    const hgt = new Float32Array(T * T);
    for (let v = 0; v < 4; v++) {
      const rng = U.mulberry(4100 + v * 13);
      const bumps = [{ x: 0, y: 0.06, r: 0.62, a: 1 }];
      const nb = 6 + v;
      for (let k = 0; k < nb; k++) {
        const a = -Math.PI * (0.06 + 0.88 * (k / (nb - 1))) + (rng() - 0.5) * 0.25;
        bumps.push({ x: Math.cos(a) * 0.4, y: 0.06 + Math.sin(a) * 0.34, r: 0.26 + rng() * 0.16, a: 0.45 + rng() * 0.25 });
      }
      for (let k = 0; k < 4; k++) bumps.push({ x: (rng() - 0.5) * 0.7, y: (rng() - 0.3) * 0.5, r: 0.2 + rng() * 0.14, a: 0.3 + rng() * 0.2 });
      let mx = 0;
      for (let j = 0; j < T; j++) {
        for (let i = 0; i < T; i++) {
          const x = (i + 0.5) / T * 2 - 1, y = (j + 0.5) / T * 2 - 1;
          let h = 0;
          for (let b = 0; b < bumps.length; b++) {
            const B = bumps[b];
            const q = 1 - ((x - B.x) * (x - B.x) + (y - B.y) * (y - B.y)) / (B.r * B.r);
            if (q > 0) h += B.a * B.r * q * q;
          }
          const n = G.nz(i / T * 0.6 + v * 0.23, j / T * 0.6 + v * 0.37, 0);
          h *= 0.85 + 0.3 * n;
          hgt[j * T + i] = h;
          if (h > mx) mx = h;
        }
      }
      const ox = (v % 2) * T, oy = Math.floor(v / 2) * T;
      for (let j = 0; j < T; j++) {
        for (let i = 0; i < T; i++) {
          const x = (i + 0.5) / T * 2 - 1, y = (j + 0.5) / T * 2 - 1;
          const edgeFade = U.smooth(1.0, 0.86, Math.hypot(x, y));
          const o = ((oy + j) * S + ox + i) * 4;
          data[o] = Math.min(255, (hgt[j * T + i] / mx) * edgeFade * 255) | 0;
          data[o + 1] = 128; data[o + 2] = 128; data[o + 3] = 255;
        }
      }
    }
    R.puffTex = G.texFromSource(null, { data, w: S, h: S, premult: false, mip: true });
    R.puffUV = [];
    for (let v = 0; v < 4; v++) {
      const ox = (v % 2) * 0.5, oy = Math.floor(v / 2) * 0.5, p = 1 / S;
      R.puffUV.push([ox + p, oy + p, ox + 0.5 - p, oy + 0.5 - p]);
    }
  };

  /* ================= helpers for drawing ================= */
  R.spr = function (name, x, y, w, h, rot, r, g, b, a, add) {
    R.sb.quad(x, y, w, h, rot || 0, R.atlas[name], r, g, b, a, add || 0, 0, 0, 0);
  };
  R.flushSprites = function () { R.sb.flush(R.spriteP, R.atlasTex); };

  R.cloudLight = function () {
    const ph = G.phase, v = 0.8 + 0.25 * G.vivid;
    const mix = (a, b) => U.mixc(a, b, ph);
    R.cl = {
      shadow: mix([0.40, 0.34, 0.50], [0.23, 0.20, 0.36]),
      sun: mix([0.98, 0.62, 0.36], [0.78, 0.36, 0.30]).map((x) => x * v),
      sky: mix([0.46, 0.48, 0.72], [0.28, 0.26, 0.50]),
      rim: mix([1.0, 0.62, 0.34], [0.98, 0.44, 0.34]).map((x) => x * (0.55 + 0.45 * G.vivid)),
    };
  };
  R.flushPuffs = function (lx, ly) {
    const gl = G.gl, P = R.puffP, c = R.cl;
    if (!R.pb.n) return;
    gl.useProgram(P.p);
    gl.uniform3fv(P.u('uShadow'), c.shadow);
    gl.uniform3fv(P.u('uSun'), c.sun);
    gl.uniform3fv(P.u('uSky'), c.sky);
    gl.uniform3fv(P.u('uRim'), c.rim);
    const L = Math.hypot(lx, ly, 0.55);
    gl.uniform3f(P.u('uL'), lx / L, ly / L, 0.55 / L);
    R.pb.flush(P, R.puffTex);
  };


  /* ================= cloud height-field layer ================= */
  R.initCloudFBO = function () {
    const gl = G.gl;
    const w = Math.max(8, Math.round(G.W * G.rs * 0.5)), h = Math.max(8, Math.round(G.H * G.rs * 0.5));
    if (R.cf && R.cf.w === w && R.cf.h === h) return;
    if (R.cf) { gl.deleteTexture(R.cf.ta); gl.deleteTexture(R.cf.tb); gl.deleteFramebuffer(R.cf.fa); gl.deleteFramebuffer(R.cf.fb); }
    const mk = (type) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type, null);
      const lin = type === gl.UNSIGNED_BYTE || R.hfl;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lin ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { t, f, ok };
    };
    let type = R.hf ? R.hf.HALF_FLOAT_OES : gl.UNSIGNED_BYTE;
    let a = mk(type), b;
    if (!a.ok && type !== gl.UNSIGNED_BYTE) { gl.deleteTexture(a.t); gl.deleteFramebuffer(a.f); type = gl.UNSIGNED_BYTE; a = mk(type); }
    b = mk(type);
    R.cf = { w, h, ta: a.t, fa: a.f, tb: b.t, fb: b.f, half: type !== gl.UNSIGNED_BYTE };
  };
  // draw the puffs queued in R.pb as one lit cloud layer, limited to rect
  R.drawCloudLayer = function (rect, lx, ly) {
    const gl = G.gl, cf = R.cf;
    if (!R.pb.n) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, cf.fa);
    gl.viewport(0, 0, cf.w, cf.h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(R.accP.p); gl.uniform1f(R.accP.u('uPass'), 0);
    R.pb.flush(R.accP, R.puffTex, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cf.fb);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(R.accP.p); gl.uniform1f(R.accP.u('uPass'), 1);
    R.pb.flush(R.accP, R.puffTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const P = R.cloudP, c = R.cl;
    R.useQuad(P);
    gl.uniform4f(P.u('uRect'), rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cf.ta); gl.uniform1i(P.u('uA'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cf.tb); gl.uniform1i(P.u('uB'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.noiseTex); gl.uniform1i(P.u('uNoise'), 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(P.u('uTx'), 1.5 / cf.w, 1.5 / cf.h);
    gl.uniform1f(P.u('uGK'), 120 * cf.w / (3 * G.W));
    gl.uniform1f(P.u('uTime'), G.t);
    gl.uniform3fv(P.u('uShadow'), c.shadow);
    gl.uniform3fv(P.u('uSun'), c.sun);
    gl.uniform3fv(P.u('uSky'), c.sky);
    gl.uniform3fv(P.u('uRim'), c.rim);
    const L = Math.hypot(lx, ly, 0.6);
    gl.uniform3f(P.u('uL'), lx / L, ly / L, 0.6 / L);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  R.drawSky = function () {
    const gl = G.gl, P = R.skyP;
    R.useQuad(P);
    gl.uniform4f(P.u('uRect'), 0, 0, G.W, G.H);
    gl.uniform1f(P.u('uTime'), G.t);
    gl.uniform1f(P.u('uPhase'), G.phase);
    gl.uniform1f(P.u('uVivid'), G.vivid);
    gl.uniform1f(P.u('uHor'), G.horizon);
    gl.uniform2f(P.u('uSun'), G.sun.x, G.sun.y);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.noiseTex);
    gl.uniform1i(P.u('uNoise'), 0);
    const rb = G.sky ? G.sky.rainbowUniforms() : [[0, 0, 1, 0], [0, 0, 1, 0]];
    gl.uniform4fv(P.u('uRb0'), rb[0]);
    gl.uniform4fv(P.u('uRb1'), rb[1]);
    const m = G.sky ? G.sky.moon : { x: 0, y: 0, r: 1, a: 0 };
    gl.uniform4f(P.u('uMoon'), m.x, m.y, m.r, m.a);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const ZERO4 = [0, 0, 0, 0];
  R.beginBubbles = function () {
    const gl = G.gl, P = R.bubP;
    R.useQuad(P);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.noiseTex);
    gl.uniform1i(P.u('uNoise'), 0);
    gl.uniform1f(P.u('uTime'), G.t);
    gl.uniform1f(P.u('uPhase'), G.phase);
  };
  // b: {x,y,r, wob:[6], thick, irid, alpha, seed, vort:[[4]x3], pop:[3], water:[4], glow:[4]}
  R.drawBubble = function (b) {
    const gl = G.gl, P = R.bubP;
    const ext = b.r * 1.45;
    gl.uniform4f(P.u('uRect'), b.x - ext, b.y - ext, ext * 2, ext * 2);
    gl.uniform2f(P.u('uC'), b.x, b.y);
    gl.uniform1f(P.u('uR'), b.r);
    gl.uniform1f(P.u('uAA'), 1.3 / Math.max(2, b.r * G.rs));
    const w = b.wob;
    gl.uniform4f(P.u('uW'), w[0], w[1], w[2], w[3]);
    gl.uniform2f(P.u('uW4'), w[4], w[5]);
    gl.uniform1f(P.u('uThick'), b.thick);
    gl.uniform1f(P.u('uIrid'), b.irid);
    gl.uniform1f(P.u('uAlpha'), b.alpha);
    gl.uniform1f(P.u('uSeed'), b.seed);
    const v = b.vort;
    gl.uniform4fv(P.u('uV0'), v ? v[0] : ZERO4);
    gl.uniform4fv(P.u('uV1'), v ? v[1] : ZERO4);
    gl.uniform4fv(P.u('uV2'), v ? v[2] : ZERO4);
    const tn = b.tint || ZERO4;
    gl.uniform4f(P.u('uTint'), tn[0], tn[1], tn[2], tn[3]);
    gl.uniform1f(P.u('uStage'), b.stage || 0);
    gl.uniform1f(P.u('uBand'), b.band || 0);
    const dy = b.dye;
    gl.uniform4fv(P.u('uD0'), dy ? dy[0] : ZERO4);
    gl.uniform4fv(P.u('uD1'), dy ? dy[1] : ZERO4);
    gl.uniform4fv(P.u('uD2'), dy ? dy[2] : ZERO4);
    const pp = b.pop || ZERO4;
    gl.uniform3f(P.u('uPop'), pp[0], pp[1], pp[2]);
    gl.uniform4fv(P.u('uWater'), b.water || ZERO4);
    gl.uniform4fv(P.u('uGlow'), b.glow || ZERO4);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // upload rider canvas and draw it as a textured quad (beneath the bubble film)
  R.drawCanvasTex = function (cv, tex, x, y, w, h, alpha) {
    const gl = G.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    R.sb.quad(x, y, w, h, 0, [0, 0, 1, 1], 1, 1, 1, alpha, 0, 0, 0, 0);
    R.sb.flush(R.spriteP, tex);
  };
})();
