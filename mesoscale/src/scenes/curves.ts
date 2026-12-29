import { by, cross, length, minus, plus, unit, type V3 } from './turns';

/** A smooth curve through places (Catmull and Rom), as places `step` apart. */
export function curveThrough(places: readonly V3[], step: number): V3[] {
  const fine: V3[] = [];
  for (let i = 0; i + 1 < places.length; i++) {
    const [b, c] = [places[i]!, places[i + 1]!];
    const a = places[i - 1] ?? minus(by(b, 2), c);
    const d = places[i + 2] ?? minus(by(c, 2), b);
    const pieces = Math.max(4, Math.ceil((8 * length(minus(c, b))) / step));
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces;
      const mix = (n: 0 | 1 | 2) =>
        0.5 *
        (2 * b[n] +
          (c[n] - a[n]) * t +
          (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
          (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      fine.push([mix(0), mix(1), mix(2)]);
    }
  }
  fine.push(places.at(-1)!);
  // Even steps along it.
  const out: V3[] = [fine[0]!];
  let left = step;
  for (let i = 1; i < fine.length; i++) {
    let from = fine[i - 1]!;
    const to = fine[i]!;
    let far = length(minus(to, from));
    while (far >= left && far > 0) {
      from = plus(from, by(minus(to, from), left / far));
      out.push(from);
      far = length(minus(to, from));
      left = step;
    }
    left -= far;
  }
  return out;
}

export const wayAt = (curve: readonly V3[], i: number): V3 =>
  unit(minus(curve[Math.min(curve.length - 1, i + 1)]!, curve[Math.max(0, i - 1)]!));

export type Beads = [number, number, number, number, number][];

/** Rise of each pair of DNA, its turn, and how far the strands are from the axis. */
const RISE = 0.34;
const TURN = (34.3 * Math.PI) / 180;
const WIDE = 0.92;

/** The double helix along a curve: two strands, and the pairs between them. */
export function doubleHelix(places: readonly V3[], first = 0): Beads {
  const curve = curveThrough(places, 2 * RISE);
  const beads: Beads = [];
  let side: V3 = unit(cross(wayAt(curve, 0), [0.3, 0.2, 1]));
  curve.forEach((at, i) => {
    const way = wayAt(curve, i);
    // Carried along without twisting.
    side = unit(minus(side, by(way, side[0] * way[0] + side[1] * way[1] + side[2] * way[2])));
    const other = cross(way, side);
    const out = (angle: number): V3 =>
      plus(at, plus(by(side, WIDE * Math.cos(angle)), by(other, WIDE * Math.sin(angle))));
    const angle = first + 2 * TURN * i;
    beads.push([...out(angle), 0.42, 0]);
    // The grooves differ in width because the strands don't face each other.
    beads.push([...out(angle + 2.55), 0.42, 1]);
    beads.push([...at, 0.55, 2]);
  });
  return beads;
}

/** A loose chain near a curve. */
export function looseAlong(
  curve: readonly V3[],
  radius: number,
  random: () => number,
  off = 0.5,
): Beads {
  const drift = [0, 0, 0];
  return curve.map((at) => {
    for (let k = 0; k < 3; k++) drift[k] = 0.8 * drift[k]! + off * (random() - 0.5);
    return [at[0] + drift[0]!, at[1] + drift[1]!, at[2] + drift[2]!, radius, 0];
  });
}

/** A chain that wanders from a place, inside of some bounds. */
export function wander(
  from: V3,
  way: V3,
  count: number,
  random: () => number,
  {
    step = 0.75,
    radius = 0.45,
    stiff = 0.55,
    inside = () => true,
  }: { step?: number; radius?: number; stiff?: number; inside?: (p: V3) => boolean } = {},
): Beads {
  const beads: Beads = [];
  let at = from;
  let along = unit(way);
  for (let i = 0; i < count; i++) {
    beads.push([...at, radius, 0]);
    let next = at;
    for (let k = 0; k < 12; k++) {
      const free = unit([random() - 0.5, random() - 0.5, random() - 0.5]);
      const go = unit(plus(by(along, stiff * (1 - k / 12)), by(free, 1 - stiff)));
      next = plus(at, by(go, step));
      if (inside(next)) {
        along = go;
        break;
      }
    }
    at = next;
  }
  return beads;
}
