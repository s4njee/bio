import {
  add,
  type Cell,
  cross,
  dot,
  length,
  middle,
  normalize,
  scale,
  subtract,
  type Vec3,
} from './cell';
import { gcd, type Operation } from './symmetry';

/** Miller indices: whole numbers that name a set of parallel planes. */
export type Indices = Vec3;

/** Points from the planes' middle one to the next. Its length is one over the spacing. */
export const normalOf = (cell: Cell, [h, k, l]: Indices): Vec3 =>
  add(
    add(scale(cell.reciprocal[0], h), scale(cell.reciprocal[1], k)),
    scale(cell.reciprocal[2], l),
  );

/** The distance from one plane of the set to the next, in ångströms. */
export const spacing = (cell: Cell, hkl: Indices): number => 1 / length(normalOf(cell, hkl));

/** Where a plane cuts the axes, in cells, or null where it runs along one. */
export const intercepts = (hkl: Indices, step = 1): (number | null)[] =>
  hkl.map((n) => (n === 0 ? null : step / n));

/**
 * The part of the plane h·x + k·y + l·z = step that lies in a block of cells, as the corners of a
 * polygon in fractions. Empty if it misses the block.
 */
export function cutBlock(hkl: Indices, step: number, low: Vec3, high: Vec3): Vec3[] {
  const corner = (i: number): Vec3 => [
    i & 1 ? high[0] : low[0],
    i & 2 ? high[1] : low[1],
    i & 4 ? high[2] : low[2],
  ];
  const points: Vec3[] = [];
  const keep = (p: Vec3) => {
    if (!points.some((q) => length(subtract(p, q)) < 1e-6)) points.push(p);
  };
  for (let i = 0; i < 8; i++) {
    const p = corner(i);
    const from = dot(hkl, p) - step;
    if (Math.abs(from) < 1e-9) keep(p);
    for (const bit of [1, 2, 4]) {
      if (i & bit) continue;
      const q = corner(i | bit);
      const to = dot(hkl, q) - step;
      if (from * to < 0 && Math.abs(from) > 1e-9 && Math.abs(to) > 1e-9) {
        keep(add(p, scale(subtract(q, p), from / (from - to))));
      }
    }
  }
  return points;
}

/** Corners of a flat polygon, in order around it. In ångströms. */
export function sortCorners(points: readonly Vec3[], normal: Vec3): Vec3[] {
  if (points.length < 3) return [...points];
  const centre = middle(points);
  const n = normalize(normal);
  const u = normalize(subtract(points[0]!, centre));
  const v = cross(n, u);
  const turn = (p: Vec3) => Math.atan2(dot(subtract(p, centre), v), dot(subtract(p, centre), u));
  return [...points].sort((p, q) => turn(p) - turn(q));
}

/** Without a common factor. */
export function simplest(hkl: Indices): Indices {
  const d = hkl.reduce((all, n) => gcd(all, Math.round(n)), 0) || 1;
  return hkl.map((n) => Math.round(n) / d || 0) as unknown as Indices;
}

/** The plane through three places, given in fractions, or null if they are on one line. */
export function planeThrough(p: Vec3, q: Vec3, r: Vec3): { hkl: Indices; step: number } | null {
  const across = cross(subtract(q, p), subtract(r, p));
  const largest = Math.max(...across.map(Math.abs));
  if (largest < 1e-6) return null;
  const direction = scale(across, 1 / largest);
  // Atoms are at simple fractions, so small whole numbers fit. Take the smallest that do.
  for (let n = 1; n <= 24; n++) {
    const tried = scale(direction, n);
    if (tried.every((x) => Math.abs(x - Math.round(x)) < 0.02 * Math.max(1, n / 4))) {
      let hkl = simplest(tried);
      const leading = hkl.find((x) => x !== 0)!;
      if (leading < 0) hkl = hkl.map((x) => -x || 0) as unknown as Indices;
      const at = dot(hkl, p);
      // Halfway between the planes (1 0 0) there are only planes of the set (2 0 0).
      const times =
        [1, 2, 3, 4, 5, 6].find((m) => Math.abs(at * m - Math.round(at * m)) < 0.02) ?? 1;
      return times === 1 && Math.abs(at - Math.round(at)) >= 0.02
        ? { hkl, step: at }
        : { hkl: scale(hkl, times), step: Math.round(at * times) || 0 };
    }
  }
  return null;
}

/** All planes that the symmetry makes out of one, such as the six faces of a cube from (100). */
export function family(hkl: Indices, operations: readonly Operation[]): Indices[] {
  const found = new Map<string, Indices>();
  for (const { r } of operations) {
    // Planes turn the other way round from places: h' = h·R.
    const turned = [0, 1, 2].map(
      (j) => [0, 1, 2].reduce((sum, i) => sum + hkl[i]! * r[3 * i + j]!, 0) || 0,
    ) as unknown as Indices;
    for (const one of [turned, turned.map((n) => -n || 0) as unknown as Indices]) {
      found.set(one.join(), one);
    }
  }
  return [...found.values()].sort((p, q) => q[0] - p[0] || q[1] - p[1] || q[2] - p[2]);
}

/** The member of a family with the largest indices in front: how it is usually written. */
export const familyName = (hkl: Indices, operations: readonly Operation[]): Indices =>
  family(hkl, operations).reduce((best, one) => {
    const negatives = (p: Indices) => p.filter((n) => n < 0).length;
    return negatives(one) < negatives(best) ? one : best;
  });

/** `(1 1 0)`, with a bar over negative numbers. Four numbers for hexagonal crystals. */
export function formatIndices(hkl: Indices, brackets = '()', four = false): string {
  const [h, k, l] = hkl;
  const all = four ? [h, k, -(h + k) || 0, l] : hkl;
  const bar = (n: number) => (n < 0 ? [...String(-n)].map((d) => `${d}\u0305`).join('') : `${n}`);
  const long = all.some((n) => Math.abs(n) > 9);
  return `${brackets.charAt(0)}${all.map(bar).join(long ? ' ' : '')}${brackets.charAt(1)}`;
}
