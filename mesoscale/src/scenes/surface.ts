import type { Spot } from './membrane';
import { by, plus, unit, type V3 } from './turns';

/** How far a place is from the surface of a body, in nanometres. Negative inside. */
export type Body = (x: number, y: number, z: number) => number;

/** The lesser of two distances. Where both are within `k` they flow into each other. */
export function merged(a: number, b: number, k: number): number {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - 0.25 * h * h * k;
}

/** The first body without the second, with a soft rim. */
export const without = (a: number, b: number, k: number): number => -merged(-a, b, k);

/**
 * The same body, from a net of distances `step` apart that is filled where it is needed. Bodies
 * with many parts take long to work out, and molecules ask for them many times in each step.
 */
export function remembered(
  body: Body,
  [w, h, d]: readonly [number, number, number],
  step = 2,
): Body {
  // A little wider than the box, for what sticks out of it.
  const rim = 3 * step;
  const [nx, ny, nz] = [w, h, d].map((x) => Math.ceil((x + 2 * rim) / step) + 2) as [
    number,
    number,
    number,
  ];
  const [ox, oy, oz] = [w / 2 + rim, h / 2 + rim, d / 2 + rim];
  const known = new Float32Array(nx * ny * nz).fill(Number.NaN);
  const corner = (i: number, j: number, k: number): number => {
    const n = i + nx * (j + ny * k);
    const value = known[n]!;
    if (value === value) return value;
    return (known[n] = body(i * step - ox, j * step - oy, k * step - oz));
  };
  return (x, y, z) => {
    const [a, b, c] = [(x + ox) / step, (y + oy) / step, (z + oz) / step];
    const [i, j, k] = [Math.floor(a), Math.floor(b), Math.floor(c)];
    if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return body(x, y, z);
    const [u, v, t] = [a - i, b - j, c - k];
    const row = (q: number, r: number) => corner(i, q, r) * (1 - u) + corner(i + 1, q, r) * u;
    return (
      (row(j, k) * (1 - v) + row(j + 1, k) * v) * (1 - t) +
      (row(j, k + 1) * (1 - v) + row(j + 1, k + 1) * v) * t
    );
  };
}

/** The way out of a body, from a place near its surface. */
export function wayOut(body: Body, [x, y, z]: V3): V3 {
  const e = 0.05;
  return unit([
    body(x + e, y, z) - body(x - e, y, z),
    body(x, y + e, z) - body(x, y - e, z),
    body(x, y, z + e) - body(x, y, z - e),
  ]);
}

/**
 * Places all over the surface of a body, no two nearer than `apart`, as far as it is in the box.
 * Whatever shape a membrane has, this is where its lipids go.
 */
export function skin(
  body: Body,
  [w, h, d]: readonly [number, number, number],
  apart: number,
  random: () => number,
): Spot[] {
  const step = 0.62 * apart;
  const BLOCK = 4;
  const half = (Math.sqrt(3) / 2) * BLOCK * step;
  const spots: Spot[] = [];
  // Which spots are in which cell. Each is at most one spot wide.
  const [cw, ch] = [w, h].map((x) => Math.ceil(x / apart) + 3) as [number, number];
  const taken = new Map<number, number[]>();
  const cellOf = (x: number, size: number) => Math.floor((x + size / 2) / apart) + 1;
  const isTaken = (x: number, y: number, z: number, near: number) => {
    const [i, j, k] = [cellOf(x, w), cellOf(y, h), cellOf(z, d)];
    for (let c = k - 1; c <= k + 1; c++) {
      for (let b = j - 1; b <= j + 1; b++) {
        for (let a = i - 1; a <= i + 1; a++) {
          const list = taken.get(a + cw * (b + ch * c));
          if (!list) continue;
          for (const n of list) {
            const [ox, oy, oz] = spots[n]!.at;
            if ((x - ox) ** 2 + (y - oy) ** 2 + (z - oz) ** 2 < near * near) return true;
          }
        }
      }
    }
    return false;
  };
  const put = (x: number, y: number, z: number, off: number) => {
    // Onto the surface. Most places are taken already, and that shows before all steps are done.
    if (isTaken(x, y, z, Math.sqrt(Math.max(0, apart ** 2 - off ** 2)) - 0.25 * apart)) return;
    let normal = wayOut(body, [x, y, z]);
    let at = plus([x, y, z], by(normal, -off));
    if (isTaken(...at, 0.85 * apart)) return;
    normal = wayOut(body, at);
    at = plus(at, by(normal, -body(...at)));
    const [px, py, pz] = at;
    if (Math.abs(px) > w / 2 || Math.abs(py) > h / 2 || Math.abs(pz) > d / 2) return;
    if (Math.abs(body(...at)) > 0.3 || isTaken(...at, apart)) return;
    const cell = cellOf(px, w) + cw * (cellOf(py, h) + ch * cellOf(pz, d));
    const list = taken.get(cell);
    if (list) list.push(spots.length);
    else taken.set(cell, [spots.length]);
    spots.push({ at, normal });
  };
  const count = [w, h, d].map((x) => Math.ceil(x / step / BLOCK)) as [number, number, number];
  const size = BLOCK * step;
  for (let c = 0; c < count[2]; c++) {
    for (let b = 0; b < count[1]; b++) {
      for (let a = 0; a < count[0]; a++) {
        const [x, y, z] = [a * size - w / 2, b * size - h / 2, c * size - d / 2];
        // Most of the box is far from any surface.
        const middle = body(x + size / 2, y + size / 2, z + size / 2);
        if (Math.abs(middle) > half + step) continue;
        for (let n = 0; n < BLOCK ** 3; n++) {
          const px = x + ((n % BLOCK) + random()) * step;
          const py = y + ((Math.floor(n / BLOCK) % BLOCK) + random()) * step;
          const pz = z + (Math.floor(n / BLOCK ** 2) + random()) * step;
          const off = body(px, py, pz);
          if (Math.abs(off) < 0.75 * step) put(px, py, pz, off);
        }
      }
    }
  }
  return spots;
}

/** Whether a spot is at least `apart` from every one of the others. */
export const clearOf = (spot: Spot, others: readonly Spot[], apart: number): boolean =>
  others.every(
    ({ at }) =>
      (spot.at[0] - at[0]) ** 2 + (spot.at[1] - at[1]) ** 2 + (spot.at[2] - at[2]) ** 2 >=
      apart * apart,
  );

/** Some of the spots, in no order, none nearer to another than `apart`, or to any of `others`. */
export function some(
  spots: readonly Spot[],
  most: number,
  random: () => number,
  fits: (spot: Spot, chosen: readonly Spot[]) => boolean,
): Spot[] {
  const chosen: Spot[] = [];
  if (!spots.length) return chosen;
  for (let k = 0; k < 40 * most + 2000 && chosen.length < most; k++) {
    const spot = spots[Math.floor(spots.length * random())]!;
    if (fits(spot, chosen)) chosen.push(spot);
  }
  return chosen;
}
