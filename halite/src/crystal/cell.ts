export type Vec3 = readonly [number, number, number];

export interface CellParameters {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  /** Between b and c, in degrees. */
  readonly alpha: number;
  /** Between a and c. */
  readonly beta: number;
  /** Between a and b. */
  readonly gamma: number;
}

const RADIANS = Math.PI / 180;

export const add = (p: Vec3, q: Vec3): Vec3 => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
export const subtract = (p: Vec3, q: Vec3): Vec3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
export const scale = (p: Vec3, by: number): Vec3 => [p[0] * by, p[1] * by, p[2] * by];
export const dot = (p: Vec3, q: Vec3): number => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
export const cross = (p: Vec3, q: Vec3): Vec3 => [
  p[1] * q[2] - p[2] * q[1],
  p[2] * q[0] - p[0] * q[2],
  p[0] * q[1] - p[1] * q[0],
];
export const length = (p: Vec3): number => Math.hypot(p[0], p[1], p[2]);
export const normalize = (p: Vec3): Vec3 => scale(p, 1 / (length(p) || 1));
export const distance = (p: Vec3, q: Vec3): number => length(subtract(p, q));
export const middle = (points: readonly Vec3[]): Vec3 =>
  scale(points.reduce(add, [0, 0, 0]), 1 / Math.max(1, points.length));

/** The angle at `corner` between the ways to `p` and `q`, in degrees. */
export function angleAt(p: Vec3, corner: Vec3, q: Vec3): number {
  const cos = dot(normalize(subtract(p, corner)), normalize(subtract(q, corner)));
  return Math.acos(Math.max(-1, Math.min(1, cos))) / RADIANS;
}

/** The unit cell: the box that repeats. Converts between fractions of its edges and ångströms. */
export class Cell {
  /** The edges a, b and c in ångströms. a lies along x, and b in the plane of x and y. */
  readonly vectors: readonly [Vec3, Vec3, Vec3];
  /** a*, b* and c*, without the factor of 2π. */
  readonly reciprocal: readonly [Vec3, Vec3, Vec3];
  /** In cubic ångströms. */
  readonly volume: number;

  constructor(readonly parameters: CellParameters) {
    const { a, b, c, alpha, beta, gamma } = parameters;
    // Right angles are common, and their cosine should be nothing at all.
    const cos = (angle: number) => (angle === 90 ? 0 : Math.cos(angle * RADIANS));
    const [ca, cb, cg] = [cos(alpha), cos(beta), cos(gamma)];
    const sg = Math.sin(gamma * RADIANS);
    const y = (ca - cb * cg) / sg;
    const z = Math.sqrt(Math.max(0, 1 - cb * cb - y * y));
    this.vectors = [
      [a, 0, 0],
      [b * cg, b * sg, 0],
      [c * cb, c * y, c * z],
    ];
    const [u, v, w] = this.vectors;
    this.volume = dot(u, cross(v, w));
    if (!(this.volume > 1e-6)) throw new RangeError('These lengths and angles don’t close a box.');
    this.reciprocal = [
      scale(cross(v, w), 1 / this.volume),
      scale(cross(w, u), 1 / this.volume),
      scale(cross(u, v), 1 / this.volume),
    ];
  }

  static cubic(a: number): Cell {
    return new Cell({ a, b: a, c: a, alpha: 90, beta: 90, gamma: 90 });
  }

  toCartesian([x, y, z]: Vec3): Vec3 {
    const [a, b, c] = this.vectors;
    return [
      x * a[0] + y * b[0] + z * c[0],
      x * a[1] + y * b[1] + z * c[1],
      x * a[2] + y * b[2] + z * c[2],
    ];
  }

  toFractional(p: Vec3): Vec3 {
    const [a, b, c] = this.reciprocal;
    return [dot(p, a), dot(p, b), dot(p, c)];
  }

  /** How far apart two places are, in ångströms, going through the edges of the cell if shorter. */
  distance(p: Vec3, q: Vec3): number {
    const d = subtract(p, q);
    const near: Vec3 = [d[0] - Math.round(d[0]), d[1] - Math.round(d[1]), d[2] - Math.round(d[2])];
    let best = Infinity;
    // In a slanted cell the nearest copy isn't always the one that rounding finds.
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++)
          best = Math.min(best, length(this.toCartesian(add(near, [i, j, k]))));
    return best;
  }

  /** How many cells to look in on each side to find everything within `radius`. */
  reach(radius: number): Vec3 {
    return this.reciprocal.map((v) => Math.ceil(radius * length(v))) as unknown as Vec3;
  }
}
