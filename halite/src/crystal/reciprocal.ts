import { type Cell, length, type Vec3 } from './cell';
import type { Crystal } from './crystal';
import { structureFactor } from './diffraction';
import { type Indices, normalOf } from './planes';

/** A point of the reciprocal lattice: one set of planes, seen from one of its two sides. */
export interface Spot {
  readonly hkl: Indices;
  /** At right angles to the planes, and one divided by their distance long. In 1/Å. */
  readonly at: Vec3;
  /** How strongly the planes scatter, next to the strongest that is here: 0 to 1. */
  readonly strength: number;
}

/** Strengths below this part of the strongest count as nothing. */
export const NOTHING = 1e-5;

/** How far out there are about this many points, in 1/Å. */
export const reachFor = ({ volume }: Cell, points: number): number =>
  Math.cbrt((3 * points) / (4 * Math.PI * volume));

/** All points no farther from the middle than `reach`, without the middle itself. */
export function spotsOf(crystal: Crystal, reach: number): Spot[] {
  const { a, b, c } = crystal.cell.parameters;
  const [hs, ks, ls] = [a, b, c].map((edge) => Math.floor(reach * edge));
  const spots: { hkl: Indices; at: Vec3; raw: number }[] = [];
  for (let h = -hs!; h <= hs!; h++)
    for (let k = -ks!; k <= ks!; k++)
      for (let l = -ls!; l <= ls!; l++) {
        if (!h && !k && !l) continue;
        const hkl: Indices = [h, k, l];
        const at = normalOf(crystal.cell, hkl);
        if (length(at) <= reach) spots.push({ hkl, at, raw: structureFactor(crystal, hkl) });
      }
  const most = Math.max(...spots.map(({ raw }) => raw), 1e-9);
  return spots.map(({ hkl, at, raw }) => ({ hkl, at, strength: raw / most }));
}

/** Turned about the vertical axis, in degrees, as a crystal on a rotating stage. */
export function turned([x, y, z]: Vec3, degrees: number): Vec3 {
  const angle = (degrees * Math.PI) / 180;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [c * x - s * y, s * x + c * y, z];
}

/** Rays come along x. The crystal is in the middle of the sphere, and the lattice begins where they leave it. */
export const sphereMiddle = (wavelength: number): Vec3 => [-1 / wavelength, 0, 0];

/** No beam and no crystal is perfect, so a point needn't be exactly on the sphere. In 1/Å. */
const CLOSE = 0.006;

/** Whether planes scatter when the crystal is turned like this: whether their point is on the sphere. */
export function isLit(spot: Vec3, wavelength: number, degrees: number): boolean {
  const middle = sphereMiddle(wavelength);
  const place = turned(spot, degrees);
  const far = length([place[0] - middle[0], place[1], place[2]]);
  return Math.abs(far - 1 / wavelength) < CLOSE;
}
