import { randomFrom } from './random';
import type { Room } from './world';

/**
 * A room on a grid, so that a graphics card can read it. Each sample says how far inside the room
 * that place is, as the room itself would; between samples the value is read straight across.
 */
export interface Field {
  /** The box the grid spans, in nanometres. */
  readonly size: readonly [number, number, number];
  /** Samples along each side. One means the room is the same all along that side. */
  readonly dims: readonly [number, number, number];
  readonly data: Float32Array;
}

/**
 * Past this a molecule is simply deep inside, and the exact distance is of no use: keeping it would
 * only ask for a finer grid in the middle of a room, where nothing ever touches a wall.
 */
export const CLIP = 24;

/** How far apart the samples are, in nanometres, unless a scene asks for finer. */
export const STEP = 2;

/** The side of a room that doesn't change along one direction is kept once, not over and over. */
function isFlat(room: Room, size: readonly [number, number, number], axis: number): boolean {
  const random = randomFrom(11);
  const at = (p: number[]): number => clip(room(p[0]!, p[1]!, p[2]!));
  for (let k = 0; k < 150; k++) {
    const p = size.map((s) => (random() - 0.5) * s);
    const first = at(p);
    for (const part of [-0.5, -0.17, 0.21, 0.49]) {
      p[axis] = part * size[axis]!;
      if (Math.abs(at(p) - first) > 1e-6) return false;
    }
  }
  return true;
}

const clip = (value: number): number => Math.max(-CLIP, Math.min(CLIP, value));

/** Where the samples along one side are, in nanometres from the middle. */
const alongAt = (size: number, dims: number, i: number): number =>
  dims <= 1 ? 0 : -size / 2 + (i * size) / (dims - 1);

/** Writes a room onto a grid. Takes one call of the room for each sample. */
export function bakeField(room: Room, size: readonly [number, number, number], step = STEP): Field {
  const dims = size.map((side, axis) =>
    isFlat(room, size, axis) ? 1 : Math.max(2, Math.round(side / step) + 1),
  ) as [number, number, number];
  const data = new Float32Array(dims[0] * dims[1] * dims[2]);
  let at = 0;
  for (let k = 0; k < dims[2]; k++) {
    const z = alongAt(size[2], dims[2], k);
    for (let j = 0; j < dims[1]; j++) {
      const y = alongAt(size[1], dims[1], j);
      for (let i = 0; i < dims[0]; i++, at++) {
        data[at] = clip(room(alongAt(size[0], dims[0], i), y, z));
      }
    }
  }
  return { size, dims, data };
}

/** How far inside the room a place is, read across the grid. */
export function sampleField(field: Field, x: number, y: number, z: number): number {
  const { dims, size, data } = field;
  const place = (value: number, axis: number): [number, number, number] => {
    const n = dims[axis]!;
    if (n <= 1) return [0, 0, 0];
    const along = ((value + size[axis]! / 2) * (n - 1)) / size[axis]!;
    const first = Math.max(0, Math.min(n - 2, Math.floor(along)));
    return [first, first + 1, Math.max(0, Math.min(1, along - first))];
  };
  const [i0, i1, fx] = place(x, 0);
  const [j0, j1, fy] = place(y, 1);
  const [k0, k1, fz] = place(z, 2);
  const row = dims[0]!;
  const layer = row * dims[1]!;
  const corner = (i: number, j: number, k: number): number => data[i + row * j + layer * k]!;
  const mix = (a: number, b: number, part: number): number => a + (b - a) * part;
  const edge = (j: number, k: number): number => mix(corner(i0, j, k), corner(i1, j, k), fx);
  const side = (k: number): number => mix(edge(j0, k), edge(j1, k), fy);
  return mix(side(k0), side(k1), fz);
}

/**
 * How far the grid is from the room itself, where a molecule could ever feel the difference.
 * `strayed` is the share of places well inside or well outside the room that the grid puts on the
 * wrong side of its wall: that is what would let a molecule through, and it is what a scene is
 * judged by. The worst difference alone is not, because a room that jumps from one value to another
 * is never read right at the seam, however fine the grid.
 */
export function fieldError(
  field: Field,
  room: Room,
  tries = 20_000,
): { worst: number; mean: number; strayed: number } {
  const random = randomFrom(5);
  const { size } = field;
  let [worst, sum, n, stray, sides] = [0, 0, 0, 0, 0];
  for (let k = 0; k < tries; k++) {
    const [x, y, z] = size.map((side) => (random() - 0.5) * side) as [number, number, number];
    const real = clip(room(x, y, z));
    const read = sampleField(field, x, y, z);
    if (Math.abs(real) > 1) {
      sides++;
      if (real > 0 !== read > 0) stray++;
    }
    // Deep inside a room nothing ever reaches a wall, so a difference there means nothing.
    if (Math.abs(real) > CLIP - 2) continue;
    const off = Math.abs(read - real);
    worst = Math.max(worst, off);
    sum += off;
    n++;
  }
  return { worst, mean: n > 0 ? sum / n : 0, strayed: sides > 0 ? stray / sides : 0 };
}
