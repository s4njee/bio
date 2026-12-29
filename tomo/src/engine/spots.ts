import {
  BufferAttribute,
  DataTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Ray,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
} from 'three';
import { type Answer, skinsOf, type Spots } from '../body/spots.ts';
import { COLOR_OF_WAY } from '../body/ways.ts';

const VERTEX = /* glsl */ `
  attribute vec3 at, axisA, axisB, axisC, long_;
  uniform sampler2D all;
  uniform float size, turned, much, picked;
  varying vec3 vNormal, vWay, vEye;
  varying float vFar, vPicked;
  void main() {
    ivec2 which = ivec2(gl_VertexID, gl_InstanceID);
    vec4 skin = texelFetch(all, which, 0);
    // The simple answer is a ball, stretched as far as water gets along each axis.
    vec3 along = vec3(dot(axisA, position), dot(axisB, position), dot(axisC, position));
    vec3 far = along * long_, out_ = along / long_;
    vec3 one = axisA * far.x + axisB * far.y + axisC * far.z;
    vec3 oneNormal = normalize(axisA * out_.x + axisB * out_.y + axisC * out_.z);
    vec3 place = mix(one, position * skin.a, turned);
    vec4 seen = modelViewMatrix * vec4(at + place * size * much, 1.0);
    vNormal = normalMatrix * mix(oneNormal, skin.xyz * 2.0 - 1.0, turned);
    vWay = mix(normalize(one), position, turned);
    vEye = -seen.xyz;
    vFar = mix(1.0, skin.a, turned);
    vPicked = abs(float(gl_InstanceID) - picked) < 0.5 ? 1.0 : 0.0;
    gl_Position = projectionMatrix * seen;
  }`;

const FRAGMENT = /* glsl */ `
  varying vec3 vNormal, vWay, vEye;
  varying float vFar, vPicked;
  ${COLOR_OF_WAY}
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 eye = normalize(vEye);
    vec3 lamp = normalize(vec3(-0.5, 0.75, 0.6));
    float lit = 0.42 + 0.75 * max(0.0, dot(normal, lamp));
    float shine = pow(max(0.0, dot(normal, normalize(lamp + eye))), 30.0);
    vec3 base = colorOfWay(vWay);
    // Between the arms little light gets in.
    base *= 0.6 + 0.4 * smoothstep(0.05, 0.5, vFar);
    gl_FragColor = vec4(base * lit * (0.95 + 0.8 * vPicked) + shine * 0.12, 1.0);
  }`;

/** A slice of white matter, with a small shape in each spot that says where the fibres run. */
export class SpotField {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly spots: Spots;
  private readonly unit: number;
  private wanted: Answer | null = null;

  constructor(spots: Spots, unit: number) {
    this.spots = spots;
    this.unit = unit;
    const { ball, faces, list, step } = spots;
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(ball, 3));
    geometry.setIndex(new BufferAttribute(faces, 1));
    // A little in front of the slice, so that no shape sinks into it.
    const at = Float32Array.from(list.flatMap(({ at: [x, y, z] }) => [x, y, z + 0.55 * step]));
    geometry.setAttribute('at', new InstancedBufferAttribute(at, 3));
    const axis = (k: 0 | 1 | 2) => Float32Array.from(list.flatMap(({ axes }) => axes[k]));
    geometry.setAttribute('axisA', new InstancedBufferAttribute(axis(0), 3));
    geometry.setAttribute('axisB', new InstancedBufferAttribute(axis(1), 3));
    geometry.setAttribute('axisC', new InstancedBufferAttribute(axis(2), 3));
    const long = Float32Array.from(list.flatMap((one) => one.long));
    geometry.setAttribute('long_', new InstancedBufferAttribute(long, 3));
    geometry.instanceCount = list.length;
    const all = new DataTexture(skinsOf(spots), ball.length / 3, list.length, RGBAFormat);
    all.needsUpdate = true;
    const material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        all: { value: all },
        size: { value: 0.62 * step },
        turned: { value: 0 },
        much: { value: 0 },
        picked: { value: -1 },
      },
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.scale.setScalar(1 / unit);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get isShown(): boolean {
    return this.wanted !== null;
  }

  show(answer: Answer | null, instantly: boolean): void {
    this.wanted = answer;
    if (instantly) this.move(1);
  }

  /** One step on. Tells whether anything still moves. */
  move(step: number): boolean {
    const { much, turned } = this.mesh.material.uniforms as Record<string, { value: number }>;
    const go = (what: { value: number }, to: number, by: number) => {
      const off = to - what.value;
      what.value = Math.abs(off) <= by ? to : what.value + Math.sign(off) * by;
      return off !== 0;
    };
    const isGrowing = go(much!, this.wanted ? 1 : 0, step);
    // Slowly, because this is what there is to see.
    const isTurning = this.wanted !== null && go(turned!, this.wanted === 'all' ? 1 : 0, step / 2);
    this.mesh.visible = much!.value > 0;
    return isGrowing || isTurning;
  }

  /** The middle of all of it, and how wide and high it is. */
  get box(): { middle: Vector3; wide: number; high: number } {
    const at = this.spots.list.map((one) => one.at);
    const [xs, ys] = [at.map(([x]) => x), at.map(([, y]) => y)];
    const ends = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
    const [left, right, low, high] = ends.map((v) => v / this.unit) as [
      number,
      number,
      number,
      number,
    ];
    return {
      middle: new Vector3((left + right) / 2, (low + high) / 2, this.spots.front / this.unit),
      wide: right - left,
      high: high - low,
    };
  }

  /** The spot that a line of sight meets first. */
  at(ray: Ray): number | null {
    const { step, list, front } = this.spots;
    const ahead = ray.direction.z;
    const plane = (front + 0.55 * step) / this.unit;
    if (ahead >= 0 || ray.origin.z < plane) return this.pick(null);
    const far = (plane - ray.origin.z) / ahead;
    const x = (ray.origin.x + far * ray.direction.x) * this.unit;
    const y = (ray.origin.y + far * ray.direction.y) * this.unit;
    const found = list.findIndex(
      ({ at }) => Math.abs(at[0] - x) < step / 2 && Math.abs(at[1] - y) < step / 2,
    );
    return this.pick(found < 0 ? null : found);
  }

  private pick(spot: number | null): number | null {
    this.mesh.material.uniforms.picked!.value = spot ?? -1;
    return spot;
  }

  dispose(): void {
    (this.mesh.material.uniforms.all!.value as DataTexture).dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
