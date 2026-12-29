import type { Quaternion, Vec3, View } from './types';

export const IDENTITY: Quaternion = [0, 0, 0, 1];

export const multiply = (p: Quaternion, q: Quaternion): Quaternion => [
  p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1],
  p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0],
  p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3],
  p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2],
];

const unit = (q: Quaternion): Quaternion => {
  const n = Math.hypot(...q) || 1;
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
};

export function about(axis: Vec3, angle: number): Quaternion {
  const s = Math.sin(angle / 2) / (Math.hypot(...axis) || 1);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
}

export const invert = ([x, y, z, w]: Quaternion): Quaternion => [-x, -y, -z, w];

export function rotate(q: Quaternion, [x, y, z]: Vec3): Vec3 {
  const [a, b, c, w] = q;
  const [tx, ty, tz] = [2 * (b * z - c * y), 2 * (c * x - a * z), 2 * (a * y - b * x)];
  return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
}

export function slerp(p: Quaternion, q: Quaternion, t: number): Quaternion {
  let cos = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3];
  // Both signs of a quaternion are the same turn; take the near one.
  const sign = cos < 0 ? -1 : 1;
  cos *= sign;
  if (cos > 0.9999) {
    return unit(p.map((x, i) => x + (sign * q[i]! - x) * t) as unknown as Quaternion);
  }
  const angle = Math.acos(cos);
  const [a, b] = [Math.sin((1 - t) * angle), sign * Math.sin(t * angle)];
  return unit(p.map((x, i) => (a * x + b * q[i]!) / Math.sin(angle)) as unknown as Quaternion);
}

/** The rotation that looks along `towards` (away from the viewer) with `up` as near up as it can be. */
export function lookAlong(towards: Vec3, up: Vec3): Quaternion {
  const n = Math.hypot(...towards) || 1;
  // The viewer looks down -z, so what points at the viewer is z.
  const z: Vec3 = [-towards[0] / n, -towards[1] / n, -towards[2] / n];
  let x = crossed(up, z);
  if (Math.hypot(...x) < 1e-6) x = crossed(Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], z);
  const m = Math.hypot(...x);
  x = [x[0] / m, x[1] / m, x[2] / m];
  const y = crossed(z, x);
  // The rows of the matrix are the picture's right, up and towards the viewer.
  return fromRows(x, y, z);
}

const crossed = (p: Vec3, q: Vec3): Vec3 => [
  p[1] * q[2] - p[2] * q[1],
  p[2] * q[0] - p[0] * q[2],
  p[0] * q[1] - p[1] * q[0],
];

function fromRows(x: Vec3, y: Vec3, z: Vec3): Quaternion {
  const trace = x[0] + y[1] + z[2];
  if (trace > 0) {
    const s = 2 * Math.sqrt(trace + 1);
    return unit([(z[1] - y[2]) / s, (x[2] - z[0]) / s, (y[0] - x[1]) / s, s / 4]);
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = 2 * Math.sqrt(1 + x[0] - y[1] - z[2]);
    return unit([s / 4, (x[1] + y[0]) / s, (x[2] + z[0]) / s, (z[1] - y[2]) / s]);
  }
  if (y[1] > z[2]) {
    const s = 2 * Math.sqrt(1 + y[1] - x[0] - z[2]);
    return unit([(x[1] + y[0]) / s, s / 4, (y[2] + z[1]) / s, (x[2] - z[0]) / s]);
  }
  const s = 2 * Math.sqrt(1 + z[2] - x[0] - y[1]);
  return unit([(x[2] + z[0]) / s, (y[2] + z[1]) / s, s / 4, (y[0] - x[1]) / s]);
}

/** How far the viewer is from the middle, in heights of the picture, when far things are smaller. */
export const DISTANCE = 1.9;

export interface Projection {
  /** From the middle of the picture, in pixels to the right and down. */
  readonly x: number;
  readonly y: number;
  /** Towards the viewer, in nanometres from the middle. */
  readonly depth: number;
  /** Pixels for each nanometre there. */
  readonly scale: number;
}

/** Where a place in the scene is in a picture that is `pixels` high. */
export function project(
  view: View,
  perspective: boolean,
  pixels: number,
  position: Vec3,
): Projection {
  const [x, y, z] = rotate(view.rotation, [
    position[0] - view.offset[0],
    position[1] - view.offset[1],
    position[2] - view.offset[2],
  ]);
  const away = DISTANCE * view.height;
  const scale = (pixels / view.height) * (perspective ? away / Math.max(1e-3, away - z) : 1);
  return { x: x * scale, y: -y * scale, depth: z, scale };
}

export const mix = (from: View, to: View, t: number): View => ({
  rotation: slerp(from.rotation, to.rotation, t),
  offset: from.offset.map((x, i) => x + (to.offset[i]! - x) * t) as unknown as Vec3,
  height: from.height * (to.height / from.height) ** t,
});

/** From the front, turned to the side and tipped, in radians. */
export const seenFrom = (turn: number, tip: number, height: number): View => ({
  rotation: multiply(about([1, 0, 0], tip), about([0, 1, 0], -turn)),
  offset: [0, 0, 0],
  height,
});

/** Half of the depth of a box, as seen from a view. */
export const halfDepth = (view: View, size: Vec3): number =>
  [0, 1, 2].reduce((sum, k) => {
    const axis: Vec3 = [k === 0 ? size[0] : 0, k === 1 ? size[1] : 0, k === 2 ? size[2] : 0];
    return sum + Math.abs(rotate(view.rotation, axis)[2]) / 2;
  }, 0);

/** What is farther to the front than this is left out. */
export const cutAt = (cut: number, depth: number): number => (cut >= 1 ? 1e9 : (cut - 0.5) * depth);

/** The same for the crowd, towards the viewer and from the middle of the picture. */
export function clearAt(clear: number, view: View, size: Vec3): number {
  if (clear <= 0) return 1e9;
  const middle = -rotate(view.rotation, view.offset)[2];
  return middle + (1 - 2 * clear) * 0.6 * halfDepth(view, size);
}
