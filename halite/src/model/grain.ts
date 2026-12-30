import {
  add,
  cross,
  type Crystal,
  distance,
  dot,
  family,
  type Indices,
  length,
  normalize,
  normalOf,
  scale,
  splitsOf,
  subtract,
  type Vec3,
} from '../crystal';
import { neighbourhoodOf } from './atoms';
import type { GrainSide } from './types';

export interface GrainFace {
  readonly hkl: Indices;
  /** Which of the sides it was made from. */
  readonly side: number;
  readonly corners: readonly Vec3[];
}

/** How far a second kind of face is from the middle, next to the first. */
const FARTHER = 1.25;

export const sidesFrom = (planes: readonly Indices[]): GrainSide[] =>
  planes.map((hkl, i) => ({ hkl, far: i === 0 ? 1 : FARTHER }));

/** Larger than any crystal with these faces, unless they leave it open. */
const WIDE = 200;

/**
 * The solid whose faces are these planes and all that symmetry makes out of them. The middle is at
 * the origin. Empty if the planes don't close.
 */
export function grainFaces(crystal: Crystal, sides: readonly GrainSide[]): GrainFace[] {
  const all = sides.flatMap(({ hkl, far }, side) =>
    family(hkl, crystal.operations).map((one) => ({
      hkl: one,
      side,
      normal: normalize(normalOf(crystal.cell, one)),
      far,
    })),
  );
  const faces: GrainFace[] = [];
  for (const { hkl, side, normal, far } of all) {
    // Start with a square that is far too large, and cut off what the other faces leave outside.
    const u = normalize(cross(normal, Math.abs(normal[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    const v = cross(normal, u);
    const middle = scale(normal, far);
    let corners: Vec3[] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => add(middle, add(scale(u, WIDE * x!), scale(v, WIDE * y!))));
    for (const other of all) {
      if (other.normal === normal) continue;
      corners = cutOff(corners, other.normal, other.far);
      if (corners.length < 3) break;
    }
    corners = corners.filter((p, i) => distance(p, corners.at(i - 1)!) > 1e-5);
    if (corners.length < 3) continue;
    if (corners.some((p) => length(p) > WIDE / 2)) return [];
    faces.push({ hkl, side, corners });
  }
  return faces;
}

/** What of a flat shape is on the near side of a plane. */
function cutOff(corners: readonly Vec3[], normal: Vec3, far: number): Vec3[] {
  const heights = corners.map((p) => dot(p, normal) - far);
  return corners.flatMap((p, i) => {
    const j = (i + 1) % corners.length;
    const [here, next] = [heights[i]!, heights[j]!];
    const kept = here <= 1e-7 ? [p] : [];
    if (here < -1e-7 === next < -1e-7 || Math.abs(here) <= 1e-7 || Math.abs(next) <= 1e-7)
      return kept;
    return [...kept, add(p, scale(subtract(corners[j]!, p), here / (here - next)))];
  });
}

export function areaOf(corners: readonly Vec3[]): number {
  let sum: Vec3 = [0, 0, 0];
  for (let i = 1; i < corners.length - 1; i++)
    sum = add(
      sum,
      cross(subtract(corners[i]!, corners[0]!), subtract(corners[i + 1]!, corners[0]!)),
    );
  return length(sum) / 2;
}

/** What part of the surface each kind of face has, from 0 to 1. */
export function sharesOf(faces: readonly GrainFace[], sides: number): number[] {
  const areas = Array.from({ length: sides }, () => 0);
  for (const { side, corners } of faces) areas[side]! += areaOf(corners);
  const total = areas.reduce((sum, area) => sum + area, 0) || 1;
  return areas.map((area) => area / total);
}

/** Between sheets no bonds break, but the forces there aren't nothing. Real plates are thinner. */
const PLATE = 0.2;

const isAcross = ({ cell }: Crystal, p: Indices, q: Indices) =>
  Math.abs(dot(normalize(normalOf(cell, p)), normalize(normalOf(cell, q)))) < 1e-3;

/**
 * The shape that breaks the fewest bonds for its size (Wulff's construction): each face is as far
 * from the middle as it costs strength to make. Null for crystals of molecules.
 */
export function calmestShape(crystal: Crystal): GrainSide[] | null {
  const splits = splitsOf(crystal, neighbourhoodOf(crystal, {}));
  const costly = splits.filter(({ strength }) => strength > 1e-6);
  if (costly.length === 0 || splits.length - costly.length > 2) return null;
  const free = splits.find(({ strength }) => strength <= 1e-6);
  // A crystal of loose sheets is a flat plate. Planes that lean only make steps of the same edges.
  const kept = free ? costly.filter(({ hkl }) => isAcross(crystal, hkl, free.hkl)) : costly;
  if (kept.length === 0) return null;
  const least = kept[0]!.strength;
  const sides = kept.map(({ hkl, strength }) => ({ hkl, far: strength / least }));
  if (free) sides.unshift({ hkl: free.hkl, far: PLATE });
  const shares = sharesOf(grainFaces(crystal, sides), sides.length);
  const seen = sides.filter((_, i) => shares[i]! > 0.005).slice(0, 5);
  return seen.length > 0 && grainFaces(crystal, seen).length >= 4 ? seen : null;
}
