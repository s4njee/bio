import type { Vec3 } from '../crystal';
import type { Scene } from '../engine';

export interface PrintOptions {
  /** The longest side of the model, in millimetres. */
  readonly size: number;
  /** No strut is thinner than this, in millimetres. Below 2 they snap off. */
  readonly strut?: number;
}

export interface PrintModel {
  /** Binary STL, in millimetres. */
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly sides: Vec3;
  readonly balls: number;
  /** Atoms that nothing holds, and that would fall off. */
  readonly loose: number;
}

const minus = (p: Vec3, q: Vec3): Vec3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross = (p: Vec3, q: Vec3): Vec3 => [
  p[1] * q[2] - p[2] * q[1],
  p[2] * q[0] - p[0] * q[2],
  p[0] * q[1] - p[1] * q[0],
];
const unit = (p: Vec3): Vec3 => {
  const n = Math.hypot(...p) || 1;
  return [p[0] / n, p[1] / n, p[2] / n];
};

type Triangle = readonly [Vec3, Vec3, Vec3];

/** A ball of radius one: rings of latitude and sides of longitude. */
function ball(sides = 20, rings = 10): Triangle[] {
  const at = (i: number, j: number): Vec3 => {
    if (i === 0) return [0, 0, 1];
    if (i === rings) return [0, 0, -1];
    const [t, f] = [(Math.PI * i) / rings, (2 * Math.PI * (j % sides)) / sides];
    return [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)];
  };
  const all: Triangle[] = [];
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      if (i > 0) all.push([at(i, j), at(i + 1, j), at(i, j + 1)]);
      if (i < rings - 1) all.push([at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)]);
    }
  return all;
}

/** A closed cylinder. */
function strut(from: Vec3, to: Vec3, radius: number, sides = 12): Triangle[] {
  const axis = unit(minus(to, from));
  const u = unit(cross(axis, Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const v = cross(axis, u);
  const at = (end: Vec3, j: number): Vec3 => {
    const f = (2 * Math.PI * (j % sides)) / sides;
    const [x, y] = [radius * Math.cos(f), radius * Math.sin(f)];
    return [0, 1, 2].map((i) => end[i]! + x * u[i]! + y * v[i]!) as unknown as Vec3;
  };
  return Array.from({ length: sides }, (_, j): Triangle[] => [
    [at(from, j), at(from, j + 1), at(to, j)],
    [at(to, j), at(from, j + 1), at(to, j + 1)],
    [from, at(from, j + 1), at(from, j)],
    [to, at(to, j), at(to, j + 1)],
  ]).flat();
}

/** The atoms that hang together in the largest piece. */
function largestPiece(n: number, pairs: readonly (readonly [number, number])[]): Set<number> {
  const root = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => {
    while (root[i] !== i) i = root[i] = root[root[i]!]!;
    return i;
  };
  for (const [p, q] of pairs) root[find(p)] = find(q);
  const pieces = new Map<number, number[]>();
  for (let i = 0; i < n; i++) pieces.set(find(i), [...(pieces.get(find(i)) ?? []), i]);
  return new Set([...pieces.values()].sort((p, q) => q.length - p.length)[0]);
}

/**
 * Balls and struts as a model for a 3D printer. The parts overlap, and programs that prepare a
 * print join them. Null if there is nothing that holds together.
 */
export function printModel(
  scene: Scene,
  { size, strut: thinnest = 3 }: PrintOptions,
): PrintModel | null {
  const keys = new Map(scene.balls.map(({ key }, i) => [key, i]));
  // Bonds are named after the atoms at their ends; edges of the cell and of solids aren't.
  const bonds = scene.rods.flatMap((rod) => {
    const [p, q] = rod.key.split('-').map((key) => keys.get(key));
    return p !== undefined && q !== undefined && !rod.dashes ? [{ p, q, radius: rod.radius }] : [];
  });
  const touching: (readonly [number, number])[] = bonds.map(({ p, q }) => [p, q]);
  if (bonds.length === 0) {
    // At their full size, atoms hold each other where they touch.
    scene.balls.forEach((one, i) =>
      scene.balls.slice(i + 1).forEach((other, j) => {
        if (Math.hypot(...minus(one.position, other.position)) < 1.01 * (one.radius + other.radius))
          touching.push([i, i + 1 + j]);
      }),
    );
  }
  const kept = largestPiece(scene.balls.length, touching);
  if (kept.size < 2) return null;
  const balls = scene.balls.filter((_, i) => kept.has(i));
  const ends = [0, 1, 2].map((i) => [
    Math.min(...balls.map(({ position, radius }) => position[i]! - radius)),
    Math.max(...balls.map(({ position, radius }) => position[i]! + radius)),
  ]) as [number, number][];
  const factor = size / Math.max(...ends.map(([low, high]) => high - low));
  const place = (p: Vec3): Vec3 => p.map((x, i) => (x - ends[i]![0]) * factor) as unknown as Vec3;

  const round = ball();
  const swell = bonds.length === 0 ? 1.03 : 1;
  const triangles: Triangle[] = [];
  for (const { position, radius, axes } of balls) {
    const at = place(position);
    // A ball is always wider than the struts that it holds.
    const r = Math.max(radius * factor * swell, bonds.length > 0 ? 0.8 * thinnest : 0);
    for (const triangle of round)
      triangles.push(
        triangle.map((p) =>
          [0, 1, 2].map(
            (i) =>
              at[i]! +
              (axes
                ? (r / radius) * axes.reduce((sum, axis, k) => sum + axis[i]! * p[k]!, 0)
                : r * p[i]!),
          ),
        ) as unknown as Triangle,
      );
  }
  for (const { p, q, radius } of bonds) {
    if (!kept.has(p) || !kept.has(q)) continue;
    const [from, to] = [place(scene.balls[p]!.position), place(scene.balls[q]!.position)];
    triangles.push(...strut(from, to, Math.max(thinnest / 2, radius * factor)));
  }
  return {
    bytes: stl(triangles),
    sides: ends.map(([low, high]) => (high - low) * factor) as unknown as Vec3,
    balls: balls.length,
    loose: scene.balls.length - balls.length,
  };
}

function stl(triangles: readonly Triangle[]): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(84 + 50 * triangles.length);
  const view = new DataView(buffer);
  new TextEncoder().encodeInto(
    'Halite crystal model, in millimetres',
    new Uint8Array(buffer, 0, 80),
  );
  view.setUint32(80, triangles.length, true);
  triangles.forEach((triangle, i) => {
    const normal = unit(cross(minus(triangle[1], triangle[0]), minus(triangle[2], triangle[0])));
    [normal, ...triangle].forEach((p, j) =>
      p.forEach((x, k) => view.setFloat32(84 + 50 * i + 12 * j + 4 * k, x, true)),
    );
  });
  return new Uint8Array(buffer);
}
