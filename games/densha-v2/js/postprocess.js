import * as THREE from 'three';

/**
 * Lightweight 60fps Tilt-Shift Depth-of-Field + Soft Bloom + Diorama Filmic Grading
 * Designed specifically for iPad Pro Safari WebGL2:
 * - Full-res scene target (capped DPR)
 * - Half-res 9-tap separable Gaussian blur (H + V)
 * - Single composite pass mixing sharp central focus band with creamy blurred top & bottom edges,
 *   warm miniature photography color grading, soft night-light bloom, and gentle lens vignette!
 */

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BLUR_FRAG = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uDirection;
  varying vec2 vUv;

  void main() {
    vec4 sum = texture2D(tInput, vUv) * 0.227027;
    sum += texture2D(tInput, vUv + uDirection * 1.384615) * 0.316216;
    sum += texture2D(tInput, vUv - uDirection * 1.384615) * 0.316216;
    sum += texture2D(tInput, vUv + uDirection * 3.230769) * 0.070270;
    sum += texture2D(tInput, vUv - uDirection * 3.230769) * 0.070270;
    gl_FragColor = sum;
  }
`;

const COMPOSITE_FRAG = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBlur;
  uniform float uFocusY;
  uniform float uFocusWidth;
  uniform float uNightFactor;
  varying vec2 vUv;

  void main() {
    vec3 sharp = texture2D(tScene, vUv).rgb;
    vec3 blurred = texture2D(tBlur, vUv).rgb;

    // Tilt-shift depth band: sharp across the middle miniature railway, creamy blur at top & bottom corners!
    float distY = abs(vUv.y - uFocusY);
    float cornerBoost = abs(vUv.x - 0.5) * 0.24;
    float dof = smoothstep(uFocusWidth, uFocusWidth + 0.34, distY + cornerBoost * distY);

    vec3 col = mix(sharp, blurred, dof * 0.94);

    // Subtle soft bloom on warm bright highlights (especially magical on night windows & paper lanterns!)
    float lum = dot(blurred, vec3(0.299, 0.587, 0.114));
    float bloomMask = smoothstep(0.62 - uNightFactor * 0.18, 1.05, lum);
    col += blurred * bloomMask * (0.22 + uNightFactor * 0.42);

    // Subtle miniature photography vibrancy & warm filmic contrast
    float gray = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(gray), col, 1.14);
    col = col / (col + vec3(0.16)) * 1.14;

    // Soft lens vignette framing the tabletop diorama
    vec2 vigUv = (vUv - 0.5) * vec2(1.25, 1.15);
    float vig = 1.0 - smoothstep(0.45, 0.95, length(vigUv)) * 0.26;
    col *= vig;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class TiltShiftPostProcess {
  constructor(renderer) {
    this.renderer = renderer;

    const opts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    };
    const blurOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
    };

    this.rtScene = new THREE.WebGLRenderTarget(1, 1, opts);
    this.rtBlurH = new THREE.WebGLRenderTarget(1, 1, blurOpts);
    this.rtBlurV = new THREE.WebGLRenderTarget(1, 1, blurOpts);

    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: {
        tInput: { value: null },
        uDirection: { value: new THREE.Vector2(1, 0) },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.compositeMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_FRAG,
      uniforms: {
        tScene: { value: this.rtScene.texture },
        tBlur: { value: this.rtBlurV.texture },
        uFocusY: { value: 0.49 },
        uFocusWidth: { value: 0.16 },
        uNightFactor: { value: 0.0 },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.quadMesh = new THREE.Mesh(quadGeo, this.blurMat);
    this.quadScene.add(this.quadMesh);

    this.blurWidth = 1;
    this.blurHeight = 1;
  }

  setSize(pixelWidth, pixelHeight) {
    const w = Math.max(2, Math.floor(pixelWidth));
    const h = Math.max(2, Math.floor(pixelHeight));
    this.rtScene.setSize(w, h);
    this.blurWidth = Math.max(2, Math.floor(w * 0.5));
    this.blurHeight = Math.max(2, Math.floor(h * 0.5));
    this.rtBlurH.setSize(this.blurWidth, this.blurHeight);
    this.rtBlurV.setSize(this.blurWidth, this.blurHeight);
  }

  render(scene, camera, nightFactor = 0) {
    const r = this.renderer;

    // 1. Render 3D diorama scene into rtScene
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);

    // 2. Horizontal blur (rtScene -> rtBlurH)
    this.quadMesh.material = this.blurMat;
    this.blurMat.uniforms.tInput.value = this.rtScene.texture;
    this.blurMat.uniforms.uDirection.value.set(1.65 / this.blurWidth, 0);
    r.setRenderTarget(this.rtBlurH);
    r.render(this.quadScene, this.quadCamera);

    // 3. Vertical blur (rtBlurH -> rtBlurV)
    this.blurMat.uniforms.tInput.value = this.rtBlurH.texture;
    this.blurMat.uniforms.uDirection.value.set(0, 1.65 / this.blurHeight);
    r.setRenderTarget(this.rtBlurV);
    r.render(this.quadScene, this.quadCamera);

    // 4. Second light pass to make tilt-shift bokeh extra creamy
    this.blurMat.uniforms.tInput.value = this.rtBlurV.texture;
    this.blurMat.uniforms.uDirection.value.set(2.2 / this.blurWidth, 0);
    r.setRenderTarget(this.rtBlurH);
    r.render(this.quadScene, this.quadCamera);

    this.blurMat.uniforms.tInput.value = this.rtBlurH.texture;
    this.blurMat.uniforms.uDirection.value.set(0, 2.2 / this.blurHeight);
    r.setRenderTarget(this.rtBlurV);
    r.render(this.quadScene, this.quadCamera);

    // 5. Composite sharp focus band + tilt-shift blur + bloom to screen
    this.quadMesh.material = this.compositeMat;
    this.compositeMat.uniforms.uNightFactor.value = nightFactor;
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCamera);
  }
}
