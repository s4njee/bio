import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  type Matrix4,
  Mesh,
  type PerspectiveCamera,
  type Plane,
  ShaderMaterial,
  Vector3,
  Vector4,
} from 'three';
import type { Bundle } from '../body/fibres.ts';
import { COLOR_OF_WAY } from '../body/ways.ts';

const VERTEX = /* glsl */ `
  attribute vec3 way;
  // Which edge of the ribbon, how far along the strand, and a number of its own for each strand.
  attribute vec3 place;
  uniform float wide, pixel, much, share;
  uniform vec4 plane;
  varying vec3 vSide, vEye, vWay, vTrue;
  varying float vEdge, vAlong, vOwn, vThin, vCut;
  void main() {
    vTrue = way;
    vCut = dot(plane.xyz, (modelMatrix * vec4(position, 1.0)).xyz) + plane.w;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vec3 along = normalize(normalMatrix * way);
    vec3 eye = normalize(-seen.xyz);
    vec3 side = normalize(cross(along, eye) + vec3(1e-5));
    // Thinner than a pixel it would flicker, so it gets darker instead.
    float least = pixel * -seen.z * 0.62;
    // Around a picked bundle only some strands of the others are left.
    float there = much * smoothstep(0.0, 0.12, share * 1.12 - place.z);
    float half_ = wide * there * (0.7 + 0.6 * fract(place.z * 7.31));
    vThin = clamp(half_ / least, 0.0, 1.0);
    seen.xyz += side * place.x * max(half_, least * step(0.001, there));
    vSide = side; vEye = eye; vWay = along;
    vEdge = place.x; vAlong = place.y; vOwn = place.z;
    gl_Position = projectionMatrix * seen;
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec3 color;
  uniform float time, gain, known, pace, nearest, depth, byWay;
  varying vec3 vSide, vEye, vWay, vTrue;
  varying float vEdge, vAlong, vOwn, vThin, vCut;
  ${COLOR_OF_WAY}
  void main() {
    if (vCut < 0.0) discard;
    // Round like a thread, and shining along its length like hair.
    float up = sqrt(max(0.0, 1.0 - vEdge * vEdge));
    vec3 normal = normalize(vSide * vEdge + vEye * (up + 1e-4));
    vec3 lamp = normalize(vec3(-0.5, 0.75, 0.45));
    float lit = 0.32 + 0.68 * max(0.0, dot(normal, lamp));
    float across = dot(vWay, normalize(lamp + vEye));
    float shine = pow(max(0.0, 1.0 - across * across), 40.0);
    vec3 base = mix(color, colorOfWay(vTrue), byWay) * (0.85 + 0.3 * vOwn);
    vec3 light = base * lit * 0.74 + (0.8 * base + 0.06) * shine * 0.28;
    // Small lights that run along. Where the direction isn't known, half of them run each way.
    float turned = known > 0.5 || fract(vOwn * 91.7) > 0.5 ? vAlong : 1.0 - vAlong;
    float run = fract(turned * pace - time * (0.16 + 0.1 * fract(vOwn * 13.7)) + vOwn * 17.0);
    float spark = smoothstep(0.93, 0.99, run) * smoothstep(1.0, 0.99, run);
    // Only every third strand carries one at a time.
    spark *= step(fract(vOwn * 31.3 + floor(turned * pace - time * (0.16 + 0.1 * fract(vOwn * 13.7)) + vOwn * 17.0) * 0.37), 0.34);
    light += (base * 2.4 + 0.22) * spark;
    // What is further away is darker, or it would be a tangle.
    float far = clamp((gl_FragCoord.z / gl_FragCoord.w - nearest) / depth, 0.0, 1.0);
    light *= mix(1.0, 0.34, far) * gain * mix(0.35, 1.0, vThin);
    gl_FragColor = vec4(light, 1.0);
  }`;

interface Strand {
  readonly id: string;
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly bundle: Bundle;
  now: number;
  wanted: number;
  gain: number;
  share: number;
}

/** Bundles of nerve fibres, drawn as ribbons that always face the viewer. */
export class Fibres {
  readonly group = new Group();
  private readonly all: Strand[];
  private readonly scale: number;
  private readonly time = { value: 0 };
  private readonly pixel = { value: 0.001 };
  private readonly nearest = { value: 0 };
  /** 1 when the colour tells the direction, 0 when it tells the bundle. */
  private readonly byWay = { value: 0 };
  private readonly plane = { value: new Vector4(0, 0, 0, 1) };

  constructor(bundles: readonly Bundle[], scale: number, colorOf: (id: string) => string) {
    this.scale = scale;
    this.all = bundles.map((bundle) => {
      const material = new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: DoubleSide,
        uniforms: {
          color: { value: new Color(colorOf(bundle.id)) },
          wide: { value: 0.0125 },
          pixel: this.pixel,
          much: { value: 0 },
          time: this.time,
          gain: { value: 1 },
          share: { value: 1 },
          plane: this.plane,
          known: { value: bundle.known ? 1 : 0 },
          // One light for about every 9 cm.
          pace: { value: Math.max(1, bundle.mm / 90) },
          nearest: this.nearest,
          depth: { value: 6 },
          byWay: this.byWay,
        },
      });
      const mesh = new Mesh(ribbons(bundle), material);
      mesh.scale.setScalar(scale);
      mesh.visible = false;
      mesh.name = bundle.id;
      this.group.add(mesh);
      return { id: bundle.id, mesh, bundle, now: 0, wanted: 0, gain: 1, share: 1 };
    });
  }

  get isShown(): boolean {
    return this.all.some(({ now, wanted }) => now > 0 || wanted > 0);
  }

  show(much: (id: string) => number, marked: ReadonlySet<string>, instantly: boolean): void {
    const isAny = this.all.some(({ id }) => marked.has(id));
    for (const one of this.all) {
      one.wanted = much(one.id);
      one.gain = !isAny ? 1 : marked.has(one.id) ? 1.35 : 0.24;
      one.share = !isAny || marked.has(one.id) ? 1 : 0.08;
      if (instantly) {
        one.now = one.wanted;
        one.mesh.material.uniforms.gain!.value = one.gain;
        one.mesh.material.uniforms.share!.value = one.share;
      }
    }
    this.place();
  }

  color(isByWay: boolean): void {
    this.byWay.value = isByWay ? 1 : 0;
  }

  /** One step on. Tells whether anything but the running lights still moves. */
  move(step: number, passed: number, isRunning: boolean): boolean {
    let isMoving = false;
    if (isRunning) this.time.value += passed / 1000;
    for (const one of this.all) {
      for (const what of ['gain', 'share'] as const) {
        const uniform = one.mesh.material.uniforms[what]! as { value: number };
        const off = one[what] - uniform.value;
        if (!off) continue;
        const isNear = step >= 1 || Math.abs(off) < 0.004;
        uniform.value = isNear ? one[what] : uniform.value + off * Math.min(1, step * 2.4);
        isMoving = true;
      }
      if (one.now === one.wanted) continue;
      const way = Math.sign(one.wanted - one.now);
      one.now =
        way > 0 ? Math.min(one.wanted, one.now + step) : Math.max(one.wanted, one.now - step);
      isMoving = true;
    }
    this.place();
    return isMoving;
  }

  private place(): void {
    for (const { mesh, now } of this.all) {
      mesh.visible = now > 0.01;
      mesh.material.uniforms.much!.value = now;
    }
  }

  /** Takes away what stands out from a cut by more than `far`. */
  cut(plane: Plane | null, far: number): void {
    const { value } = this.plane;
    if (!plane) value.set(0, 0, 0, 1);
    else value.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant + far);
  }

  /** `high` is that of the picture in pixels. */
  prepare(camera: PerspectiveCamera, high: number, target: Vector3): void {
    this.pixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / high;
    this.nearest.value = Math.max(0, camera.position.distanceTo(target) - 2.6);
  }

  /** The middle of all strands of some bundles. */
  middleOf(ids: ReadonlySet<string>): { middle: Vector3; reach: number } | null {
    const some = this.all.filter(({ id }) => ids.has(id));
    if (!some.length) return null;
    const middle = new Vector3();
    const balls = some.map(({ mesh }) => mesh.geometry.boundingSphere!);
    for (const { center } of balls) middle.addScaledVector(center, this.scale / balls.length);
    const reach = Math.max(
      ...balls.map(
        ({ center, radius }) =>
          center.clone().multiplyScalar(this.scale).distanceTo(middle) + radius * this.scale,
      ),
    );
    return { middle, reach };
  }

  /** The bundle within a few pixels of a place, from −1 to 1 across and up. The nearest one wins. */
  at(
    x: number,
    y: number,
    camera: PerspectiveCamera,
    high: number,
  ): { id: string; far: number } | null {
    const reach = 5 / (high / 2);
    let found: { id: string; far: number } | null = null;
    const m = new Vector3();
    const all: Matrix4 = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
    const e = all.elements;
    const s = this.scale;
    const { x: a, y: b, z: c, w: d } = this.plane.value;
    for (const { id, bundle, now, share } of this.all) {
      // The few strands around a picked bundle can’t be told from those that are gone.
      if (now < 0.5 || share < 1) continue;
      const { at } = bundle;
      for (let i = 0; i < at.length; i += 3) {
        m.set(at[i]! * s, at[i + 1]! * s, at[i + 2]! * s);
        if (a * m.x + b * m.y + c * m.z + d < 0) continue;
        const w = e[3]! * m.x + e[7]! * m.y + e[11]! * m.z + e[15]!;
        if (found && w >= found.far) continue;
        const px = (e[0]! * m.x + e[4]! * m.y + e[8]! * m.z + e[12]!) / w;
        if (Math.abs(px - x) * camera.aspect > reach) continue;
        const py = (e[1]! * m.x + e[5]! * m.y + e[9]! * m.z + e[13]!) / w;
        if (Math.abs(py - y) > reach) continue;
        found = { id, far: w };
      }
    }
    return found;
  }

  dispose(): void {
    for (const { mesh } of this.all) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.group.removeFromParent();
  }
}

function ribbons({ at, strands, points }: Bundle): BufferGeometry {
  const n = strands * points;
  const place = new Int16Array(2 * n * 3);
  const way = new Int8Array(2 * n * 3);
  const more = new Float32Array(2 * n * 3);
  const corners = new Uint32Array(6 * strands * (points - 1));
  let c = 0;
  for (let strand = 0; strand < strands; strand++) {
    const own = (strand * 0.61803399) % 1;
    for (let point = 0; point < points; point++) {
      const i = strand * points + point;
      const before = 3 * (point ? i - 1 : i);
      const after = 3 * (point < points - 1 ? i + 1 : i);
      const d = [0, 1, 2].map((k) => at[after + k]! - at[before + k]!) as [number, number, number];
      const long = Math.hypot(...d) || 1;
      for (const edge of [0, 1]) {
        const j = 3 * (2 * i + edge);
        for (let k = 0; k < 3; k++) {
          place[j + k] = at[3 * i + k]!;
          way[j + k] = Math.round((127 * d[k]!) / long);
        }
        more.set([2 * edge - 1, point / (points - 1), own], j);
      }
      if (point === points - 1) continue;
      const a = 2 * i;
      corners.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], c);
      c += 6;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(place, 3));
  geometry.setAttribute('way', new BufferAttribute(way, 3, true));
  geometry.setAttribute('place', new BufferAttribute(more, 3));
  geometry.setIndex(new BufferAttribute(corners, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
