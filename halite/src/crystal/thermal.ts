import { type Cell, cross, length, normalize, scale, type Vec3 } from './cell';
import type { Atom, Crystal } from './crystal';
import { apply, wrapAll } from './symmetry';

/**
 * How far an atom is from its place on average, as files have it: one number for all ways, or six
 * for an ellipsoid (U11, U22, U33, U12, U13, U23). In Å².
 */
export type Displacement = number | readonly [number, number, number, number, number, number];

/** A symmetric matrix in space, by its rows. */
export type Tensor = readonly [Vec3, Vec3, Vec3];

const matrix = (make: (i: number, j: number) => number): Tensor =>
  [0, 1, 2].map((i) => [0, 1, 2].map((j) => make(i, j))) as unknown as Tensor;

/** From the axes of the cell to directions in space. */
export function tensorOf(cell: Cell, u: Displacement): Tensor {
  if (typeof u === 'number') return matrix((i, j) => (i === j ? u : 0));
  const [xx, yy, zz, xy, xz, yz] = u;
  const own = [
    [xx, xy, xz],
    [xy, yy, yz],
    [xz, yz, zz],
  ];
  const along = cell.vectors.map((v, i) => scale(v, length(cell.reciprocal[i]!)));
  return matrix((i, j) =>
    [0, 1, 2].reduce(
      (sum, p) =>
        sum + [0, 1, 2].reduce((all, q) => all + own[p]![q]! * along[p]![i]! * along[q]![j]!, 0),
      0,
    ),
  );
}

const SAME = 0.12;

/** The displacement of one atom, turned as the symmetry that made this copy turns it. */
function tensorAt({ cell, operations }: Crystal, { site, position }: Atom): Tensor | null {
  const { displacement } = site;
  if (!displacement) return null;
  const turns = operations.filter(
    (one) => cell.distance(wrapAll(apply(one, site.position)), position) < SAME,
  );
  if (turns.length === 0) return displacement;
  // All of them give the same, unless the file is a little off. So take the middle.
  const sums = turns.map(({ r }) => {
    const turned = [0, 1, 2].map((k) => {
      const unit = [0, 1, 2].map((i) => (i === k ? 1 : 0)) as unknown as Vec3;
      return cell.toCartesian(apply({ r, t: [0, 0, 0] }, cell.toFractional(unit)));
    });
    return matrix((i, j) =>
      [0, 1, 2].reduce(
        (sum, p) =>
          sum +
          [0, 1, 2].reduce(
            (all, q) => all + turned[p]![i]! * displacement[p]![q]! * turned[q]![j]!,
            0,
          ),
        0,
      ),
    );
  });
  return matrix((i, j) => sums.reduce((sum, one) => sum + one[i]![j]!, 0) / sums.length);
}

/** The three axes of an ellipsoid, as long as an atom is off its place on average along each. In Å. */
export type Axes = readonly [Vec3, Vec3, Vec3];

/** Turns two directions at a time until nothing is left beside the diagonal (Jacobi). */
function principal(tensor: Tensor): { value: number; axis: Vec3 }[] {
  const a = tensor.map((row) => [...row]);
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let round = 0; round < 24; round++) {
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      const off = a[p]![q]!;
      if (Math.abs(off) < 1e-15) continue;
      const angle = 0.5 * Math.atan2(2 * off, a[q]![q]! - a[p]![p]!);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      for (let k = 0; k < 3; k++) {
        const [kp, kq] = [a[k]![p]!, a[k]![q]!];
        a[k]![p] = c * kp - s * kq;
        a[k]![q] = s * kp + c * kq;
      }
      for (let k = 0; k < 3; k++) {
        const [pk, qk] = [a[p]![k]!, a[q]![k]!];
        a[p]![k] = c * pk - s * qk;
        a[q]![k] = s * pk + c * qk;
        const [vp, vq] = [v[k]![p]!, v[k]![q]!];
        v[k]![p] = c * vp - s * vq;
        v[k]![q] = s * vp + c * vq;
      }
    }
  }
  return [0, 1, 2].map((i) => ({
    value: a[i]![i]!,
    axis: [v[0]![i]!, v[1]![i]!, v[2]![i]!],
  }));
}

const known = new WeakMap<Atom, Axes | null>();

/** How an atom shakes, or null if the file doesn't say or can't be right. */
export function shakingOf(crystal: Crystal, atom: Atom): Axes | null {
  const before = known.get(atom);
  if (before !== undefined) return before;
  const tensor = tensorAt(crystal, atom);
  const all = tensor && principal(tensor).sort((p, q) => q.value - p.value);
  let axes: Axes | null = null;
  // Some measurements give an ellipsoid that has no size along one axis.
  if (all && all[2]!.value > 0) {
    const [u, v] = [normalize(all[0]!.axis), normalize(all[1]!.axis)];
    const size = (i: number) => Math.sqrt(all[i]!.value);
    axes = [scale(u, size(0)), scale(v, size(1)), scale(cross(u, v), size(2))];
  }
  known.set(atom, axes);
  return axes;
}

/** How many times the average an ellipsoid has to be so that the atom is inside of it this often. */
export const CHANCES = { 50: 1.5382, 90: 2.5003, 99: 3.3682 } as const;
export type Chance = keyof typeof CHANCES;
