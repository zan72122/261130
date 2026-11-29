// gfx.js — WebGL2 renderer: kitchen backdrop (+sky), plate with caramel pool, jelly pudding, sphere impostors
(function () {
  'use strict';
  const G = window.G, M = G.M;
  const X = (G.Gfx = {});
  let gl;

  const LIGHT = `
uniform vec3 uEye;
uniform vec3 uKeyDir, uKeyCol, uFillDir, uFillCol, uAmbTop, uAmbBot, uEnvTint;
uniform vec3 uWinDir;
uniform float uTime;
vec3 envColor(vec3 r){
  float up = r.y*0.5+0.5;
  vec3 c = mix(vec3(0.86,0.74,0.70), vec3(0.97,0.95,0.95), smoothstep(0.2,0.9,up));
  float win = pow(max(0.0, dot(r, uWinDir)), 18.0);
  float box = pow(max(0.0, dot(r, normalize(vec3(-0.45,0.75,0.5)))), 7.0);
  float strip = smoothstep(0.55,0.75,r.y) * (1.0-smoothstep(0.75,0.95,r.y)) * 0.35;
  c += vec3(1.0,0.98,0.94)*(win*1.5 + box*0.9 + strip);
  return c*uEnvTint;
}
`;

  const BG_VS = `#version 300 es
in vec2 aP; out vec2 vUV;
void main(){ vUV = vec2(aP.x*0.5+0.5, 0.5-aP.y*0.5); gl_Position = vec4(aP,0.0,1.0); }`;

  const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex; uniform vec2 uDir; out vec4 o;
void main(){
  vec2 uv = vec2(vUV.x, 1.0-vUV.y);
  vec4 s = texture(uTex, uv)*0.1610;
  float w[6] = float[6](0.1486,0.1169,0.0784,0.0448,0.0217,0.0090);
  for(int i=0;i<6;i++){ float f=float(i+1); s += (texture(uTex, uv+uDir*f)+texture(uTex, uv-uDir*f))*w[i]; }
  o = s;
}`;

  const BG_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec4 uWin;
uniform vec3 uSkyTop, uSkyBot, uTint, uGrade;
uniform float uTime, uRain, uRainbow, uCloud, uFog, uNight, uSun;
uniform vec2 uSunPos;
out vec4 o;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p*=2.03; a*=0.5;} return s; }
void main(){
  vec2 uv = vUV;
  vec4 k = texture(uTex, uv);
  vec3 sky = vec3(0.0);
  if (k.a < 0.995) {
  vec2 w = (uv - uWin.xy)/(uWin.zw-uWin.xy);
  sky = mix(uSkyTop, uSkyBot, clamp(w.y,0.0,1.0));
  // soft garden bokeh low in the window
  float gb = smoothstep(0.45,1.0,w.y);
  vec3 garden = mix(vec3(0.82,0.9,0.72), vec3(0.96,0.93,0.74), vn(w*vec2(3.0,5.0)+3.0));
  sky = mix(sky, garden*mix(vec3(1.0), uSkyBot*1.1, 0.3), gb*0.65*(1.0-uNight*0.7));
  float cl = fbm(vec2(w.x*1.6 + uTime*0.012, w.y*2.4 - uTime*0.003));
  sky = mix(sky, mix(vec3(0.98,0.97,0.96), vec3(0.62,0.64,0.7), uRain), smoothstep(0.42,0.75,cl)*uCloud*(1.0-gb*0.5));
  // stars when it is late
  float st = step(0.985, h21(floor(w*vec2(40.0,70.0)))) * uNight * (1.0-gb);
  sky += vec3(st)*0.8*(0.6+0.4*sin(uTime*3.0+w.x*40.0));
  // rainbow
  float rr = length((w - vec2(0.2, 1.25))*vec2(1.0,0.55));
  float band = smoothstep(0.62,0.66,rr)*(1.0-smoothstep(0.86,0.9,rr));
  vec3 rb = 0.5+0.5*cos(6.2831*((rr-0.62)/0.26*0.85 + vec3(0.0,0.33,0.67)));
  sky = mix(sky, sky*0.6+rb*0.6, band*uRainbow*0.7);
  // rain streaks
  float rs = vn(vec2(w.x*60.0, w.y*4.0 - uTime*6.0));
  sky = mix(sky, sky*0.85+0.15, smoothstep(0.82,0.95,rs)*uRain);
  float drop = step(0.93, h21(floor(vec2(w.x*18.0, w.y*30.0 - uTime*0.4))))*uRain;
  sky += drop*0.12;
  sky = mix(sky, vec3(0.93,0.94,0.95), uFog*0.75);
  }
  vec3 col = k.rgb + sky*(1.0-k.a);
  // after the rain a soft rainbow of light falls across the wall
  {
    vec2 q = (uv - vec2(1.02, 0.95))*vec2(1.0, 1.25);
    float rr2 = length(q);
    float b2 = smoothstep(0.56,0.6,rr2)*(1.0-smoothstep(0.74,0.78,rr2));
    vec3 rb2 = 0.5+0.5*cos(6.2831*((rr2-0.58)/0.18*0.8 + vec3(0.0,0.33,0.67)));
    col = mix(col, col*0.75 + rb2*0.38, b2*uRainbow*0.55*smoothstep(0.0,0.3,uv.y));
  }
  // rain light: soft moving streak shadows on the wall
  col *= 1.0 - uRain*0.05*smoothstep(0.6,0.9, vn(vec2(uv.x*40.0, uv.y*3.0 - uTime*2.0)));
  // sunbeam across the room
  float d = dot(uv - uSunPos, normalize(vec2(-0.85,0.52)));
  float beam = exp(-d*d*28.0) * smoothstep(1.2,0.2,length(uv-uSunPos)) * uSun;
  col += vec3(1.0,0.93,0.8)*beam*0.16;
  col *= uTint;
  col = mix(col, col*uGrade, 0.5);
  o = vec4(col,1.0);
}`;

  const PLATE_VS = `#version 300 es
in vec3 aPos; in vec3 aNor;
uniform mat4 uVP;
uniform sampler2D uPool;
uniform vec2 uPoolR;
out vec3 vPos; out vec3 vNor;
void main(){
  vec3 p = aPos;
  float r = length(p.xz);
  if(r>uPoolR.x && r<uPoolR.y && p.y<0.005){
    float u = atan(p.x,p.z)/6.2831853;
    float t = textureLod(uPool, vec2(u, (r-uPoolR.x)/(uPoolR.y-uPoolR.x)), 0.0).r*1.7;
    p.y += smoothstep(0.05,0.6,t)*0.04;
  }
  vPos = p; vNor = aNor; gl_Position = uVP*vec4(p,1.0);
}`;

  const CARAMEL_FN = `
vec3 caramelShade(vec3 N, vec3 V, float thick, float milk, vec3 base){
  vec3 thin = vec3(0.92,0.56,0.24);
  vec3 deep = vec3(0.74,0.33,0.07);
  vec3 cc = mix(thin, deep, smoothstep(0.15,1.1,thick));
  cc = mix(cc, vec3(0.95,0.80,0.6), milk*0.6);
  float ndl = dot(N,uKeyDir);
  float wrap = max(0.0,(ndl+0.5)/1.5);
  vec3 amb = mix(uAmbBot,uAmbTop,N.y*0.5+0.5);
  vec3 col = cc*(uKeyCol*wrap*0.62 + uFillCol*max(0.0,dot(N,uFillDir))*0.36 + amb*vec3(1.05,0.88,0.75)*0.5);
  float sss = pow(1.0-max(0.0,dot(N,V)),2.0);
  col += vec3(0.8,0.35,0.05)*sss*0.2;
  vec3 H = normalize(uKeyDir+V);
  float spec = pow(max(0.0,dot(N,H)),150.0)*1.1 + pow(max(0.0,dot(N,H)),24.0)*0.12;
  float fres = 0.05+0.95*pow(1.0-max(0.0,dot(N,V)),4.0);
  vec3 R = reflect(-V,N);
  col += uKeyCol*spec;
  col = mix(col, envColor(R), clamp(fres*0.85,0.0,1.0)*0.6);
  col += envColor(R)*pow(max(0.0,dot(R,uWinDir)),60.0)*0.55;
  return col;
}
`;

  const PLATE_FS = `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNor;
uniform sampler2D uPool;
uniform vec2 uPoolR;
uniform vec2 uPoolTex;
uniform float uBaseR;
${LIGHT}
${CARAMEL_FN}
out vec4 o;
void main(){
  vec3 N = normalize(vNor);
  vec3 V = normalize(uEye - vPos);
  float r = length(vPos.xz);
  vec3 base = vec3(0.9,0.94,0.955);
  base = mix(base, vec3(0.9,0.945,0.96), smoothstep(2.85,3.1,r));
  float ndl = dot(N,uKeyDir);
  vec3 amb = mix(uAmbBot,uAmbTop,N.y*0.5+0.5);
  float ao = mix(0.62, 1.0, smoothstep(uBaseR-0.1, uBaseR+0.7, r));
  ao *= mix(1.0, 0.86, smoothstep(2.6,2.85,r)*(1.0-smoothstep(2.9,3.0,r))*step(vPos.y,0.05));
  if(vPos.y < -0.02) ao *= mix(0.8, 0.95, smoothstep(-0.16,-0.03,vPos.y));
  vec3 col = base*(uKeyCol*max(0.0,(ndl+0.6)/1.6)*0.55 + uFillCol*max(0.0,dot(N,uFillDir))*0.25 + vec3(0.66,0.7,0.74)*0.66)*ao;
  vec3 R = reflect(-V,N);
  float fres = 0.04+0.96*pow(1.0-max(0.0,dot(N,V)),5.0);
  col = mix(col, vec3(0.95,0.96,0.98)*ao, fres*0.35);
  vec3 H = normalize(uKeyDir+V);
  col += uKeyCol*pow(max(0.0,dot(N,H)),60.0)*0.35;
  // caramel pool
  if(r>uPoolR.x && r<uPoolR.y && vPos.y<0.05){
    float u = atan(vPos.x,vPos.z)/6.2831853;
    vec2 tc = vec2(u, (r-uPoolR.x)/(uPoolR.y-uPoolR.x));
    vec4 pl = texture(uPool, tc);
    float t = pl.r*1.7;
    float cov = smoothstep(0.06,0.16,t);
    if(cov>0.001){
      float tl = texture(uPool, tc-vec2(uPoolTex.x,0.0)).r*1.7, tr = texture(uPool, tc+vec2(uPoolTex.x,0.0)).r*1.7;
      float td = texture(uPool, tc-vec2(0.0,uPoolTex.y)).r*1.7, tu = texture(uPool, tc+vec2(0.0,uPoolTex.y)).r*1.7;
      float a = atan(vPos.x,vPos.z);
      vec3 T = vec3(cos(a),0.0,-sin(a));
      vec3 Rd = vec3(sin(a),0.0,cos(a));
      float s1 = smoothstep(0.04,0.5,tr)-smoothstep(0.04,0.5,tl);
      float s2 = smoothstep(0.04,0.5,tu)-smoothstep(0.04,0.5,td);
      vec3 Nc = normalize(vec3(0.0,1.0,0.0) - T*s1*1.4*(1.0+0.6/max(r,0.5)) - Rd*s2*1.6);
      vec3 cc = caramelShade(Nc, V, t*0.9+0.25, pl.g, base);
      cc *= mix(0.8,1.0,smoothstep(uBaseR-0.05,uBaseR+0.25,r));
      col = mix(col, cc, cov);
    }
  }
  o = vec4(col,1.0);
}`;

  const PUD_VS = `#version 300 es
in vec3 aPos; in vec3 aNor; in vec2 aUV;
uniform mat4 uVP;
uniform sampler2D uLiq;
out vec3 vPos; out vec3 vNor; out vec2 vUV;
void main(){
  vec4 L = textureLod(uLiq, aUV, 0.0);
  float th = L.r*2.4*0.045 + L.b*1.27*0.04;
  vec3 p = aPos + aNor*th;
  vPos = p; vNor = aNor; vUV = aUV;
  gl_Position = uVP*vec4(p,1.0);
}`;

  const PUD_FS = `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNor; in vec2 vUV;
uniform sampler2D uLiq;
uniform sampler2D uGeo;
uniform vec2 uLiqTex;
uniform float uGlow;
${LIGHT}
${CARAMEL_FN}
out vec4 o;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec4 L = texture(uLiq, vUV);
  vec2 hx = vec2(uLiqTex.x*0.85, uLiqTex.y*0.85);
  vec4 Lb = (texture(uLiq, vUV+hx) + texture(uLiq, vUV-hx) + texture(uLiq, vUV+vec2(hx.x,-hx.y)) + texture(uLiq, vUV+vec2(-hx.x,hx.y)))*0.25;
  L = mix(L, Lb, 0.7);
  float C = L.r*2.4, S = L.g, K = L.b*1.27, CUT = L.a;
  vec3 N = normalize(vNor);
  vec3 V = normalize(uEye - vPos);
  float a = vUV.x*6.2831853;
  vec3 T = normalize(vec3(cos(a),0.0,-sin(a)));
  vec3 B = normalize(cross(N,T));
  // caramel relief from thickness gradient (smoothstepped -> rounded rivulet edges)
  vec2 gx2 = vec2(uLiqTex.x*1.4,0.0), gy2 = vec2(0.0,uLiqTex.y*1.4), gq = vec2(uLiqTex.x*0.7, uLiqTex.y*0.7);
  float cl = (texture(uLiq, vUV-gx2+vec2(0.0,gq.y)).r + texture(uLiq, vUV-gx2-vec2(0.0,gq.y)).r)*1.2;
  float cr = (texture(uLiq, vUV+gx2+vec2(0.0,gq.y)).r + texture(uLiq, vUV+gx2-vec2(0.0,gq.y)).r)*1.2;
  float cd = (texture(uLiq, vUV-gy2+vec2(gq.x,0.0)).r + texture(uLiq, vUV-gy2-vec2(gq.x,0.0)).r)*1.2;
  float cu = (texture(uLiq, vUV+gy2+vec2(gq.x,0.0)).r + texture(uLiq, vUV+gy2-vec2(gq.x,0.0)).r)*1.2;
  float rr = max(0.25, length(vPos.xz));
  float gx = (smoothstep(0.2,0.95,cr)-smoothstep(0.2,0.95,cl));
  float gy = (smoothstep(0.2,0.95,cu)-smoothstep(0.2,0.95,cd));
  vec3 Nc = normalize(N - T*gx*0.9*(0.7+0.5/rr) - B*gy*1.1);
  // body (custard soaked by caramel)
  vec3 custard = vec3(0.97,0.80,0.50);
  vec3 tan = vec3(0.88,0.58,0.30);
  vec3 soaked = vec3(0.83,0.5,0.22);
  float dent = texture(uGeo, vUV).r*0.425;
  float lip = texture(uGeo, vUV).g*0.1;
  vec3 body = mix(custard, tan, 0.55 + 0.45*smoothstep(0.0,0.5,S));
  body = mix(body, soaked, smoothstep(0.45,1.0,S)*0.45);
  // fresh cut flesh: lighter, matte, tiny pores
  float pores = smoothstep(0.8,0.97, vn(vUV*vec2(300.0,170.0)));
  vec3 flesh = vec3(1.0,0.86,0.56) * (1.0 - pores*0.06);
  float fleshK = max(CUT*0.9, smoothstep(0.02,0.1,dent)*0.7);
  body = mix(body, flesh, fleshK);
  float ndl = dot(N,uKeyDir);
  float wrap = max(0.0,(ndl+0.3)/1.3);
  vec3 amb = mix(uAmbBot,uAmbTop,N.y*0.5+0.5);
  float ao = (1.0 - smoothstep(0.04,0.3,dent)*0.28) * mix(0.82,1.0,smoothstep(0.0,0.45,vPos.y)) * (1.0 + lip*1.5);
  // fresh custard glows a little from inside (subsurface), so craters read as soft and light
  ao += fleshK*0.12;
  vec3 ambW = amb*vec3(1.05,0.86,0.7);
  vec3 col = body*(uKeyCol*wrap*0.7 + uFillCol*vec3(1.05,0.9,0.85)*max(0.0,dot(N,uFillDir)+0.1)*0.42 + ambW*0.42)*ao;
  // jelly subsurface glow at grazing angles
  float sss = pow(1.0-max(0.0,dot(N,V)),2.2);
  col += vec3(0.8,0.36,0.06)*sss*0.2 + vec3(1.0,0.7,0.35)*uGlow*0.08;
  vec3 H = normalize(uKeyDir+V);
  float gloss = mix(0.5, 0.1, CUT);
  col += uKeyCol*pow(max(0.0,dot(N,H)),40.0)*0.22*gloss;
  vec3 R = reflect(-V,N);
  float fres = 0.04+0.96*pow(1.0-max(0.0,dot(N,V)),5.0);
  col = mix(col, envColor(R), fres*0.22*gloss);
  col += envColor(R)*pow(max(0.0,dot(R,uWinDir)),24.0)*0.18*gloss;
  // caramel layer
  float cov = smoothstep(0.3,0.46,C);
  vec3 cc = caramelShade(Nc, V, C, 0.0, body);
  col = mix(col, cc, cov);
  // thin glaze sheen even below coverage
  // thin glaze: a satin sheen and a warmer tint, not a full coat
  float film = smoothstep(0.08,0.3,C)*(1.0-cov);
  col = mix(col, col*vec3(0.95,0.82,0.7), film*0.35);
  col += envColor(reflect(-V,N))*film*0.05;
  // melted cream glaze
  float kc = smoothstep(0.08,0.3,K);
  vec3 cream = vec3(0.99,0.96,0.9)*(uKeyCol*wrap*0.7+amb*0.55) + uKeyCol*pow(max(0.0,dot(Nc,H)),40.0)*0.25;
  col = mix(col, mix(cream, cc, cov*0.35), kc*0.9);
  o = vec4(col,1.0);
}`;

  const IMP_VS = `#version 300 es
in vec2 aCorner; in vec4 aC; in vec4 aQ;
uniform mat4 uView, uProj;
out vec2 vC; out vec3 vCV; out vec4 vQ; out float vR;
void main(){
  vec4 cv = uView*vec4(aC.xyz,1.0);
  float R = aC.w;
  vec4 pv = cv + vec4(aCorner.x*R, aCorner.y*R*aQ.y, R, 0.0);
  gl_Position = uProj*pv;
  vC = aCorner; vCV = cv.xyz; vQ = aQ; vR = R;
}`;

  const IMP_FS = `#version 300 es
precision highp float;
in vec2 vC; in vec3 vCV; in vec4 vQ; in float vR;
uniform mat4 uProj, uInvView;
${LIGHT}
out vec4 o;
void main(){
  float d2 = dot(vC,vC);
  if(d2>1.0) discard;
  float z = sqrt(1.0-d2);
  float type = vQ.x, sy = vQ.y, seed = vQ.z, ex = vQ.w;
  vec3 nV = normalize(vec3(vC.x, vC.y/max(sy,0.25), z));
  vec3 pV = vCV + vec3(vC.x*vR, vC.y*vR*sy, z*vR*0.9);
  vec4 cp = uProj*vec4(pV,1.0);
  gl_FragDepth = (cp.z/cp.w)*0.5+0.5;
  vec3 N = normalize((uInvView*vec4(nV,0.0)).xyz);
  vec3 P = (uInvView*vec4(pV,1.0)).xyz;
  vec3 V = normalize(uEye - P);
  vec3 amb = mix(uAmbBot,uAmbTop,N.y*0.5+0.5);
  vec3 H = normalize(uKeyDir+V);
  vec3 R = reflect(-V,N);
  float fres = 0.04+0.96*pow(1.0-max(0.0,dot(N,V)),5.0);
  vec3 col;
  if(type < 0.5){
    // cherry
    vec3 base = vec3(0.86,0.06,0.09);
    float dimple = smoothstep(0.75,0.95,vC.y/max(sy,0.25)) * smoothstep(0.35,0.0,abs(vC.x));
    base *= 1.0 - dimple*0.45;
    float ndl = max(0.0,(dot(N,uKeyDir)+0.3)/1.3);
    col = base*(uKeyCol*ndl*0.9 + amb*0.45);
    col += vec3(0.9,0.1,0.15)*pow(1.0-max(0.0,dot(N,V)),2.0)*0.35;
    col += uKeyCol*pow(max(0.0,dot(N,H)),90.0)*1.4;
    col = mix(col, envColor(R), fres*0.5);
    col += vec3(1.0)*pow(max(0.0,dot(R,uWinDir)),40.0)*0.5;
  } else if(type < 1.5){
    // whipped cream with swirl ridges
    float ang = atan(vC.y, vC.x);
    float ridge = sin(ang*5.0 + (vC.y)*7.0 + seed*6.28);
    vec3 Tn = normalize(vec3(-sin(ang), cos(ang), 0.0));
    nV = normalize(nV + Tn*ridge*0.28*(1.0-z*0.5));
    N = normalize((uInvView*vec4(nV,0.0)).xyz);
    float ndl = max(0.0,(dot(N,uKeyDir)+0.8)/1.8);
    vec3 base = mix(vec3(1.0,0.99,0.96), vec3(0.98,0.9,0.78), ex);
    col = base*(0.66 + 0.36*ndl)*mix(vec3(1.0), uKeyCol, 0.6) + amb*0.04;
    col += vec3(1.0,0.92,0.84)*pow(1.0-max(0.0,dot(N,V)),2.0)*0.1;
    col += uKeyCol*pow(max(0.0,dot(N,normalize(uKeyDir+V))),30.0)*0.18;
    col *= mix(0.9,1.02,smoothstep(-0.3,0.6,ridge));
  } else {
    // custard chunk (jelly), ex = caramel amount
    vec3 base = mix(vec3(0.95,0.76,0.44), vec3(0.85,0.5,0.2), ex);
    float ndl = max(0.0,(dot(N,uKeyDir)+0.5)/1.5);
    col = base*(uKeyCol*ndl*0.85 + amb*0.55);
    col += vec3(0.95,0.55,0.2)*pow(1.0-max(0.0,dot(N,V)),2.0)*0.3;
    col += uKeyCol*pow(max(0.0,dot(N,H)),60.0)*0.6;
    col = mix(col, envColor(R), fres*0.4);
  }
  o = vec4(col,1.0);
}`;

  function sh(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      console.error(log, src.split('\n').map((l, i) => i + 1 + ': ' + l).join('\n'));
      throw new Error('shader: ' + log);
    }
    return s;
  }
  function prog(vs, fs, attrs) {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      u[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }
  function tex(w, h, filter, wrapS) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS || gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  X.init = function (canvas) {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    X.gl = gl;
    X.pBg = prog(BG_VS, BG_FS, ['aP']);
    X.pBlur = prog(BG_VS, BLUR_FS, ['aP']);
    X.pPlate = prog(PLATE_VS, PLATE_FS, ['aPos', 'aNor']);
    X.pPud = prog(PUD_VS, PUD_FS, ['aPos', 'aNor', 'aUV']);
    X.pImp = prog(IMP_VS, IMP_FS, ['aCorner', 'aC', 'aQ']);
    // fullscreen tri
    X.vaoBg = gl.createVertexArray();
    gl.bindVertexArray(X.vaoBg);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // pudding
    const pud = G.pud;
    X.vaoPud = gl.createVertexArray();
    gl.bindVertexArray(X.vaoPud);
    X.vboPud = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, X.vboPud);
    gl.bufferData(gl.ARRAY_BUFFER, pud.vbo.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, pud.indices, gl.STATIC_DRAW);
    X.nPud = pud.indices.length;
    X.texLiq = tex(pud.LU, pud.LV, gl.LINEAR, gl.REPEAT);
    X.texGeo = tex(pud.GU, pud.GV, gl.LINEAR, gl.REPEAT);
    // plate mesh
    X.buildPlate();
    X.texPool = tex(G.pool.PU, G.pool.PR, gl.LINEAR, gl.REPEAT);
    // impostors
    X.vaoImp = gl.createVertexArray();
    gl.bindVertexArray(X.vaoImp);
    X.vboImp = gl.createBuffer();
    X.impData = new Float32Array(600 * 6 * 10);
    gl.bindBuffer(gl.ARRAY_BUFFER, X.vboImp);
    gl.bufferData(gl.ARRAY_BUFFER, X.impData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 40, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
    gl.bindVertexArray(null);
    X.texKitchen = null;
    return true;
  };

  X.buildPlate = function () {
    const prof = [[0, 0], [0.6, 0], [1.2, 0], [1.7, 0], [1.9, 0], [2.1, 0], [2.3, 0], [2.5, 0], [2.65, 0], [2.78, 0.004], [2.87, 0.02], [2.95, 0.05], [3.01, 0.085], [3.06, 0.105], [3.1, 0.105], [3.13, 0.085], [3.15, 0.05], [3.16, 0.0], [3.155, -0.06], [3.14, -0.11], [3.1, -0.145], [3.0, -0.16], [2.7, -0.17]];
    // also dense radial rings on the floor for pool displacement
    const rings = [];
    for (let k = 0; k < prof.length; k++) {
      rings.push(prof[k]);
      if (k < 8) {
        const a = prof[k], b = prof[k + 1];
        for (let s = 1; s < 4; s++) rings.push([M.lerp(a[0], b[0], s / 4), 0]);
      }
    }
    rings.sort((a, b) => 0);
    const NA = 160;
    const verts = [], idx = [];
    const nr = rings.length;
    for (let k = 0; k < nr; k++) {
      const a = rings[Math.max(0, k - 1)], c = rings[Math.min(nr - 1, k + 1)];
      let dr = c[0] - a[0], dy = c[1] - a[1];
      let nx = -dy, ny = dr;
      const l = Math.hypot(nx, ny) || 1;
      nx /= l; ny /= l;
      if (k === 0) { nx = 0; ny = 1; }
      for (let i = 0; i <= NA; i++) {
        const th = (i / NA) * M.TAU, s = Math.sin(th), co = Math.cos(th);
        verts.push(rings[k][0] * s, rings[k][1], rings[k][0] * co, nx * s, ny, nx * co);
      }
    }
    for (let k = 0; k < nr - 1; k++)
      for (let i = 0; i < NA; i++) {
        const a = k * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
        idx.push(a, c, d, a, d, b);
      }
    X.vaoPlate = gl.createVertexArray();
    gl.bindVertexArray(X.vaoPlate);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    const ia = verts.length / 6 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ia, gl.STATIC_DRAW);
    X.plateIdxType = ia instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    X.nPlate = idx.length;
    gl.bindVertexArray(null);
  };

  // upload painted kitchen canvas and blur it once
  X.setKitchen = function (cv, blurPx) {
    const w = cv.width, h = cv.height;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const src = tex(w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const mk = () => {
      const t = tex(w, h);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f };
    };
    const A = mk(), B = mk();
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(X.pBlur.p);
    gl.bindVertexArray(X.vaoBg);
    gl.activeTexture(gl.TEXTURE0);
    const step = blurPx / 6;
    // pass 1 horizontal (src->A), pass 2 vertical (A->B), repeat once for a softer, rounder bokeh
    let inT = src;
    const passes = [[A, [step / w, 0]], [B, [0, step / h]], [A, [step * 0.5 / w, step * 0.5 / h]], [B, [step * 0.5 / w, -step * 0.5 / h]]];
    for (const [dst, dir] of passes) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
      gl.bindTexture(gl.TEXTURE_2D, inT);
      gl.uniform1i(X.pBlur.u.uTex, 0);
      gl.uniform2f(X.pBlur.u.uDir, dir[0], dir[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      inT = dst.t;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (X.texKitchen) gl.deleteTexture(X.texKitchen);
    X.texKitchen = B.t;
    gl.deleteTexture(A.t);
    gl.deleteFramebuffer(A.f);
    gl.deleteFramebuffer(B.f);
    gl.deleteTexture(src);
  };

  function setLight(P, L) {
    const u = P.u;
    gl.uniform3fv(u.uEye, L.eye);
    gl.uniform3fv(u.uKeyDir, L.keyDir);
    gl.uniform3fv(u.uKeyCol, L.keyCol);
    gl.uniform3fv(u.uFillDir, L.fillDir);
    gl.uniform3fv(u.uFillCol, L.fillCol);
    gl.uniform3fv(u.uAmbTop, L.ambTop);
    gl.uniform3fv(u.uAmbBot, L.ambBot);
    gl.uniform3fv(u.uEnvTint, L.envTint);
    gl.uniform3fv(u.uWinDir, L.winDir);
    if (u.uTime) gl.uniform1f(u.uTime, L.time);
  }

  // imps: flat array of [x,y,z,r, type,sy,seed,ex]
  X.render = function (W, H, cam, L, imps, nImp) {
    gl.viewport(0, 0, W, H);
    gl.clearColor(0.9, 0.85, 0.84, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // backdrop
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(X.pBg.p);
    let u = X.pBg.u;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, X.texKitchen);
    gl.uniform1i(u.uTex, 0);
    gl.uniform4fv(u.uWin, L.winUV);
    gl.uniform3fv(u.uSkyTop, L.skyTop);
    gl.uniform3fv(u.uSkyBot, L.skyBot);
    gl.uniform3fv(u.uTint, L.bgTint);
    gl.uniform3fv(u.uGrade, L.grade);
    gl.uniform1f(u.uTime, L.time);
    gl.uniform1f(u.uRain, L.rain);
    gl.uniform1f(u.uRainbow, L.rainbow);
    gl.uniform1f(u.uCloud, L.cloud);
    gl.uniform1f(u.uFog, L.fog);
    gl.uniform1f(u.uNight, L.night);
    gl.uniform1f(u.uSun, L.sun);
    gl.uniform2fv(u.uSunPos, L.sunPos);
    gl.bindVertexArray(X.vaoBg);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    // plate
    const pool = G.pool;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, X.texPool);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pool.PU, pool.PR, gl.RGBA, gl.UNSIGNED_BYTE, pool.pack());
    gl.useProgram(X.pPlate.p);
    u = X.pPlate.u;
    setLight(X.pPlate, L);
    gl.uniformMatrix4fv(u.uVP, false, cam.vp);
    gl.uniform1i(u.uPool, 1);
    gl.uniform2f(u.uPoolR, pool.R0, pool.R1);
    gl.uniform2f(u.uPoolTex, 1 / pool.PU, 1 / pool.PR);
    gl.uniform1f(u.uBaseR, L.baseR);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(X.vaoPlate);
    gl.drawElements(gl.TRIANGLES, X.nPlate, X.plateIdxType, 0);
    gl.enable(gl.CULL_FACE);
    // pudding
    const pud = G.pud;
    gl.bindBuffer(gl.ARRAY_BUFFER, X.vboPud);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pud.vbo);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, X.texLiq);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pud.LU, pud.LV, gl.RGBA, gl.UNSIGNED_BYTE, pud.pack());
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, X.texGeo);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pud.GU, pud.GV, gl.RGBA, gl.UNSIGNED_BYTE, pud.packGeo());
    gl.useProgram(X.pPud.p);
    u = X.pPud.u;
    setLight(X.pPud, L);
    gl.uniformMatrix4fv(u.uVP, false, cam.vp);
    gl.uniform1i(u.uLiq, 2);
    gl.uniform1i(u.uGeo, 3);
    gl.uniform2f(u.uLiqTex, 1 / pud.LU, 1 / pud.LV);
    gl.uniform1f(u.uGlow, L.glow || 0);
    gl.bindVertexArray(X.vaoPud);
    gl.drawElements(gl.TRIANGLES, X.nPud, gl.UNSIGNED_SHORT, 0);
    // impostors
    if (nImp > 0) {
      const d = X.impData;
      const corners = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
      let o = 0;
      const n = Math.min(nImp, 600);
      for (let k = 0; k < n; k++) {
        const b = k * 8;
        for (let c = 0; c < 6; c++) {
          d[o++] = corners[c * 2]; d[o++] = corners[c * 2 + 1];
          d[o++] = imps[b]; d[o++] = imps[b + 1]; d[o++] = imps[b + 2]; d[o++] = imps[b + 3];
          d[o++] = imps[b + 4]; d[o++] = imps[b + 5]; d[o++] = imps[b + 6]; d[o++] = imps[b + 7];
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, X.vboImp);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, o);
      gl.useProgram(X.pImp.p);
      u = X.pImp.u;
      setLight(X.pImp, L);
      gl.uniformMatrix4fv(u.uView, false, cam.view);
      gl.uniformMatrix4fv(u.uProj, false, cam.proj);
      gl.uniformMatrix4fv(u.uInvView, false, cam.invView);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(X.vaoImp);
      gl.drawArrays(gl.TRIANGLES, 0, n * 6);
    }
    gl.bindVertexArray(null);
  };
})();
