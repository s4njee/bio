export type V3 = readonly [number, number, number];
/** x, y, z, w */
export type Q = readonly [number, number, number, number];

export const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const by = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => by(a, 1 / (length(a) || 1));

export const STILL: Q = [0, 0, 0, 1];
/** Upside down, about x. */
export const OVER: Q = [1, 0, 0, 0];

export function about(axis: V3, angle: number): Q {
  const [x, y, z] = by(unit(axis), Math.sin(angle / 2));
  return [x, y, z, Math.cos(angle / 2)];
}

/** First q, then p. */
export const after = (p: Q, q: Q): Q => [
  p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1],
  p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0],
  p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3],
  p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2],
];

export function turned([x, y, z, w]: Q, [a, b, c]: V3): V3 {
  const tx = 2 * (y * c - z * b);
  const ty = 2 * (z * a - x * c);
  const tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
}

/** The shortest turn that takes one direction to another. */
export function between(from: V3, to: V3): Q {
  const [a, b] = [unit(from), unit(to)];
  const cos = dot(a, b);
  if (cos < -0.99999)
    return about(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), Math.PI);
  const [x, y, z] = cross(a, b);
  const n = Math.hypot(x, y, z, 1 + cos);
  return [x / n, y / n, z / n, (1 + cos) / n];
}

/** The turn that takes x, y and z to these three, which stand at right angles. */
export function toAxes(x: V3, y: V3): Q {
  const first = between([0, 1, 0], y);
  const now = turned(first, [1, 0, 0]);
  const angle = Math.atan2(dot(cross(now, x), unit(y)), dot(now, x));
  return after(about(y, angle), first);
}
