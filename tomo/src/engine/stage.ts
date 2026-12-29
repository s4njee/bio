import {
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  DepthTexture,
  HalfFloatType,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** How far a depth is from what is sharp: 0 is sharp, −1 is blurred in front, 1 behind. */
const BLUR = /* glsl */ `
  uniform sampler2D tDepth;
  uniform float near, far, focus, slack, reach;
  float distanceAt(vec2 uv) {
    float z = texture2D(tDepth, uv).x;
    return near * far / (far - z * (far - near));
  }
  float blurAt(vec2 uv) {
    float d = distanceAt(uv);
    float off = d - focus;
    off = sign(off) * max(0.0, abs(off) - slack);
    // As in a lens: what is twice as far away is not twice as blurred.
    return clamp(off / max(d, 0.1) * reach, -1.0, 1.0);
  }`;

const GATHER = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform vec2 radius;
  ${BLUR}
  void main() {
    float here = blurAt(vUv);
    float depth = distanceAt(vUv);
    vec4 sum = texture2D(tColor, vUv);
    float all = 1.0;
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    for (int i = 1; i <= TAPS; i++) {
      float part = sqrt(float(i) / float(TAPS));
      float angle = float(i) * 2.39996323 + turn;
      vec2 uv = vUv + part * radius * vec2(cos(angle), sin(angle));
      float there = abs(blurAt(uv));
      // What lies behind can’t spread over what is sharp in front of it.
      if (distanceAt(uv) > depth) there = min(there, abs(here));
      float weight = smoothstep(part - 0.15, part + 0.1, there);
      sum += texture2D(tColor, uv) * weight;
      all += weight;
    }
    gl_FragColor = vec4(sum.rgb / all, sum.a / all);
  }`;

/** Spreads what is brighter than white, once across and once up. */
const GLOW = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform vec2 step_;
  uniform float isFirst;
  void main() {
    vec3 sum = vec3(0.0);
    float all = 0.0;
    for (int i = -9; i <= 9; i++) {
      float weight = exp(-float(i * i) / 32.0);
      vec3 one = texture2D(tColor, vUv + float(i) * step_).rgb;
      if (isFirst > 0.5) {
        float bright = max(one.r, max(one.g, one.b));
        one *= smoothstep(0.22, 1.0, bright) / (1.0 + 0.25 * bright);
      }
      sum += one * weight;
      all += weight;
    }
    gl_FragColor = vec4(sum / all, 1.0);
  }`;

const FINISH = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tColor, tBlurred, tGlow;
  uniform float much;
  uniform vec2 radius;
  uniform vec3 ground, glow;
  uniform vec2 lampAt;
  uniform float aspect;
  ${BLUR}
  void main() {
    vec4 sharp = texture2D(tColor, vUv);
    vec4 soft = texture2D(tBlurred, vUv);
    // Something near and blurred reaches beyond its own edge.
    float most = abs(blurAt(vUv));
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 0.78539816;
      float there = blurAt(vUv + 0.6 * radius * vec2(cos(angle), sin(angle)));
      most = max(most, -there * 0.85);
    }
    vec4 color = mix(sharp, soft, smoothstep(0.04, 0.22, most));
    gl_FragColor = vec4(color.rgb, 1.0);
    if (much > 0.0) gl_FragColor.rgb += texture2D(tGlow, vUv).rgb * much;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // The haze that the lamp lights up behind everything.
    vec2 off = (vUv - lampAt) * vec2(aspect, 1.0);
    vec3 back = ground + glow * exp(-dot(off, off) * 2.6);
    gl_FragColor.rgb += back * (1.0 - color.a);
    vec2 edge = vUv - 0.5;
    gl_FragColor.rgb *= 1.0 - 0.55 * smoothstep(0.18, 0.75, dot(edge, edge) * 1.6);
    // A little noise, or the dark falls into bands.
    float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    gl_FragColor.rgb += (noise - 0.5) / 160.0;
  }`;

/** Draws a scene as a lens sees it: one distance is sharp, and what lies nearer or further isn’t. */
export class Lens {
  private readonly renderer: WebGLRenderer;
  private readonly full: WebGLRenderTarget;
  private readonly half: WebGLRenderTarget;
  private readonly small: readonly [WebGLRenderTarget, WebGLRenderTarget];
  private readonly gather: ShaderMaterial;
  private readonly spread: ShaderMaterial;
  private readonly finish: ShaderMaterial;
  private readonly screen: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new Vector2();

  constructor(renderer: WebGLRenderer, isSmall: boolean) {
    this.renderer = renderer;
    this.full = new WebGLRenderTarget(2, 2, {
      type: HalfFloatType,
      samples: 4,
      depthTexture: new DepthTexture(2, 2, UnsignedIntType),
    });
    this.full.depthTexture!.minFilter = NearestFilter;
    this.full.depthTexture!.magFilter = NearestFilter;
    this.half = new WebGLRenderTarget(2, 2, { type: HalfFloatType, depthBuffer: false });
    const small = () => new WebGLRenderTarget(2, 2, { type: HalfFloatType, depthBuffer: false });
    this.small = [small(), small()];
    this.spread = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: GLOW,
      uniforms: { tColor: { value: null }, step_: { value: new Vector2() }, isFirst: { value: 1 } },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const blur = () => ({
      tDepth: { value: this.full.depthTexture },
      near: { value: 1 },
      far: { value: 100 },
      focus: { value: 10 },
      slack: { value: 0.5 },
      reach: { value: 3 },
      radius: { value: new Vector2() },
      tColor: { value: this.full.texture },
    });
    this.gather = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: GATHER,
      defines: { TAPS: isSmall ? 22 : 44 },
      uniforms: blur(),
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.finish = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FINISH,
      uniforms: {
        ...blur(),
        tBlurred: { value: this.half.texture },
        tGlow: { value: this.small[1].texture },
        much: { value: 0 },
        ground: { value: new Color() },
        glow: { value: new Color() },
        lampAt: { value: new Vector2(0.3, 0.85) },
        aspect: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const square = new BufferGeometry();
    square.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    square.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.screen = new Mesh(square, this.finish);
    this.screen.frustumCulled = false;
  }

  /** `blur` is how wide the widest blur is, as a part of the height. 0 leaves everything sharp. */
  draw(
    scene: Scene,
    camera: PerspectiveCamera,
    focus: number,
    slack: number,
    blur: number,
    glow = 0,
  ): void {
    const { renderer, full, half } = this;
    renderer.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    if (full.width !== w || full.height !== h) {
      full.setSize(w, h);
      half.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
      for (const one of this.small) one.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    }
    const before = renderer.getClearAlpha();
    const color = renderer.getClearColor(new Color());
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(full);
    renderer.render(scene, camera);
    renderer.setClearColor(color, before);
    for (const { uniforms } of [this.gather, this.finish]) {
      uniforms.near!.value = camera.near;
      uniforms.far!.value = camera.far;
      uniforms.focus!.value = focus;
      uniforms.slack!.value = slack;
      uniforms.reach!.value = blur > 0 ? 5 : 0;
      (uniforms.radius!.value as Vector2).set((blur * h) / w, blur);
    }
    this.finish.uniforms.aspect!.value = w / h;
    // These are added after the colours were turned into those of the screen.
    (this.finish.uniforms.ground!.value as Color)
      .setRGB(0.05, 0.04, 0.043)
      .multiplyScalar(1 - 0.5 * glow);
    (this.finish.uniforms.glow!.value as Color)
      .setRGB(0.15, 0.095, 0.06)
      .multiplyScalar(1 - 0.72 * glow);
    this.pass(this.gather, half);
    this.finish.uniforms.much!.value = 1.15 * glow;
    if (glow > 0) {
      const { tColor, step_, isFirst } = this.spread.uniforms;
      const [across, up] = this.small;
      const far = 0.0042;
      tColor!.value = half.texture;
      isFirst!.value = 1;
      (step_!.value as Vector2).set((far * h) / w, 0);
      this.pass(this.spread, across);
      tColor!.value = across.texture;
      isFirst!.value = 0;
      (step_!.value as Vector2).set(0, far);
      this.pass(this.spread, up);
    }
    this.pass(this.finish, null);
  }

  private pass(material: ShaderMaterial, target: WebGLRenderTarget | null): void {
    this.screen.material = material;
    const { shadowMap } = this.renderer;
    const { autoUpdate } = shadowMap;
    shadowMap.autoUpdate = false;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.screen as unknown as Scene, this.eye as Camera);
    shadowMap.autoUpdate = autoUpdate;
  }

  dispose(): void {
    this.full.depthTexture?.dispose();
    this.full.dispose();
    this.half.dispose();
    for (const one of this.small) one.dispose();
    this.gather.dispose();
    this.spread.dispose();
    this.finish.dispose();
    this.screen.geometry.dispose();
  }
}
