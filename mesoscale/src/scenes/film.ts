import { by, dot, plus, type Q, STILL, type V3 } from './turns';

/** Numbers for each copy: place, size and turn. */
const PLACE = 8;
/** Pictures that are kept of one loop. Between them, things move evenly. */
export const FRAMES = 320;

/** Where one copy is at one moment. A size of 0 is not there. */
export interface Pose {
  readonly at: V3;
  readonly turn?: Q;
  readonly size?: number;
}

/**
 * What copies do in one loop, moment after moment. `poses` gets the time from 0 to 1. An endless
 * film also keeps its last moment, which must look like its first though other copies make it up.
 */
export function filmOf(
  poses: (t: number) => readonly Pose[],
  moments = FRAMES,
  endless = false,
): Float32Array {
  const first = poses(0).length;
  const many = endless ? moments + 1 : moments;
  const frames = new Float32Array(many * first * PLACE);
  for (let k = 0; k < many; k++) {
    const list = poses(k / moments);
    if (list.length !== first) throw new Error('Every moment of a film needs as many copies.');
    list.forEach(({ at, turn = STILL, size = 1 }, i) => {
      frames.set([...at, size, ...turn], PLACE * (k * first + i));
    });
  }
  return frames;
}

/** Where a point is at each moment of a loop: x, y, z, and 1 if it can be pointed at. */
export function pathOf(at: (t: number) => V3 | null): Float32Array {
  const path = new Float32Array(4 * FRAMES);
  for (let k = 0; k < FRAMES; k++) {
    const p = at(k / FRAMES);
    if (p) path.set([...p, 1], 4 * k);
  }
  return path;
}

/** Where the point is at a moment of the loop, or null if it is not there. */
export function onPath(path: Float32Array, phase: number): V3 | null {
  const count = path.length / 4;
  const x = (((phase % 1) + 1) % 1) * count;
  const a = 4 * (Math.floor(x) % count);
  const b = 4 * ((Math.floor(x) + 1) % count);
  if (!path[a + 3]) return null;
  const u = path[b + 3] ? x - Math.floor(x) : 0;
  const along = (k: number) => path[a + k]! + (path[b + k]! - path[a + k]!) * u;
  return [along(0), along(1), along(2)];
}

/** Fills `out` with the places at a moment of the loop, from 0 to 1. */
export function showFilm(
  frames: Float32Array,
  phase: number,
  out: Float32Array,
  endless = false,
): void {
  const count = frames.length / out.length;
  // The last moment of an endless film is its first, so nothing moves from one to the other.
  const x = (((phase % 1) + 1) % 1) * (endless ? count - 1 : count);
  const a = Math.floor(x) % count;
  const b = (a + 1) % count;
  const t = x - Math.floor(x);
  for (let i = 0; i < out.length; i += PLACE) {
    const [p, q] = [a * out.length + i, b * out.length + i];
    // What isn't there at one of the two moments must not fly across the scene.
    const isThere = frames[p + 3]! > 0;
    const willBe = frames[q + 3]! > 0;
    const u = isThere && willBe ? t : isThere ? 0 : 1;
    let same = 0;
    for (let k = 4; k < 8; k++) same += frames[p + k]! * frames[q + k]!;
    const sign = same < 0 ? -1 : 1;
    let long = 0;
    for (let k = 0; k < 8; k++) {
      const to = k < 4 ? frames[q + k]! : sign * frames[q + k]!;
      out[i + k] = frames[p + k]! + (to - frames[p + k]!) * u;
      if (k > 3) long += out[i + k]! ** 2;
    }
    for (let k = 4; k < 8; k++) out[i + k]! /= Math.sqrt(long) || 1;
    out[i + 3] = frames[p + 3]! + (frames[q + 3]! - frames[p + 3]!) * t;
  }
}

/** Slow at both ends. */
export const ease = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** How far along it is from `from` to `to`, slow at both ends. */
export const during = (t: number, from: number, to: number): number =>
  ease((t - from) / (to - from));

export const mixed = (a: V3, b: V3, t: number): V3 => plus(by(a, 1 - t), by(b, t));

export function mixedTurn(a: Q, b: Q, t: number): Q {
  const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  const q = [0, 1, 2, 3].map((k) => a[k]! * (1 - t) + sign * b[k]! * t);
  const long = Math.hypot(...q) || 1;
  return q.map((x) => x / long) as unknown as Q;
}

/** One place after another, by when each is reached. In between it moves, slow at both ends. */
export function onTheWay(keys: readonly (readonly [when: number, pose: Pose])[], t: number): Pose {
  const next = keys.findIndex(([when]) => when > t);
  if (next === 0) return keys[0]![1];
  if (next < 0) return keys.at(-1)![1];
  const [[start, a], [end, b]] = [keys[next - 1]!, keys[next]!];
  const u = during(t, start, end);
  return {
    at: mixed(a.at, b.at, u),
    turn: mixedTurn(a.turn ?? STILL, b.turn ?? STILL, u),
    size: (a.size ?? 1) * (1 - u) + (b.size ?? 1) * u,
  };
}

/** A cord of `count` balls that hangs between two places and bends towards `lean`. */
export function cordBetween(a: V3, b: V3, lean: V3, count: number, long: number): V3[] {
  const gap: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const far = Math.hypot(...gap);
  // What is left of its length goes into the bend.
  const slack = Math.sqrt(Math.max(0, long * long - far * far)) * 0.5;
  const way = by(gap, 1 / (far || 1));
  const side = plus(lean, by(way, -dot(lean, way)));
  const size = Math.hypot(...side) || 1;
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return plus(plus(a, by(gap, t)), by(side, (4 * t * (1 - t) * slack) / size));
  });
}

/** A smooth curve through places that may move: always as many balls. */
export function cordThrough(places: readonly V3[], count: number): V3[] {
  const pieces = places.length - 1;
  return Array.from({ length: count }, (_, i) => {
    const x = (pieces * (i + 0.5)) / count;
    const k = Math.min(pieces - 1, Math.floor(x));
    const t = x - k;
    const [b, c] = [places[k]!, places[k + 1]!];
    const a = places[k - 1] ?? plus(by(b, 2), by(c, -1));
    const d = places[k + 2] ?? plus(by(c, 2), by(b, -1));
    const at = (n: 0 | 1 | 2) =>
      0.5 *
      (2 * b[n] +
        (c[n] - a[n]) * t +
        (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
        (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
    return [at(0), at(1), at(2)];
  });
}

/** A gentle wandering that ends where it began. */
export function wobble(random: () => number, far: number): (t: number) => V3 {
  const waves = Array.from({ length: 9 }, () => ({
    beat: 1 + Math.floor(5 * random()),
    begin: 2 * Math.PI * random(),
  }));
  const one = (k: number, t: number) =>
    waves
      .slice(3 * k, 3 * k + 3)
      .reduce((sum, { beat, begin }) => sum + Math.sin(2 * Math.PI * beat * t + begin), 0) *
    (far / 2);
  return (t) => [one(0, t), one(1, t), one(2, t)];
}
