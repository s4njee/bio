import type { BufferAttribute } from 'three';
import type { Rhythm } from '../body/load.ts';

/** One part that moves with the beat. */
export interface Mover {
  /** Where each corner is when the heart is full. */
  readonly rest: Float32Array;
  /** For each corner, and for each pattern of movement, how far it goes that way. */
  readonly moves: Int8Array;
  readonly corners: Uint32Array;
  readonly at: BufferAttribute;
  readonly ways: BufferAttribute;
}

/** How much of each pattern there is at a time from 0 to 1. It goes round, without a jolt. */
export function mixAt({ amounts, moments }: Rhythm, phase: number, out: Float32Array): void {
  const at = (((phase % 1) + 1) % 1) * moments;
  const i = Math.floor(at);
  const t = at - i;
  const [a, b, c, d] = [i + moments - 1, i, i + 1, i + 2].map((n) => amounts[n % moments]!);
  for (let m = 0; m < out.length; m++) {
    const [p, q, r, s] = [a![m]!, b![m]!, c![m]!, d![m]!];
    // A curve through all measured moments.
    out[m] = q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
  }
}

/** Bends the shape to where it is with this mix, and turns its surface along. */
export function bend({ rest, moves, corners, at, ways }: Mover, mix: Float32Array): void {
  const place = at.array as Float32Array;
  const way = ways.array as Float32Array;
  const n = mix.length;
  for (let i = 0, k = 0; i < place.length; i += 3) {
    let [x, y, z] = [rest[i]!, rest[i + 1]!, rest[i + 2]!];
    for (let m = 0; m < n; m++, k += 3) {
      const much = mix[m]!;
      x += much * moves[k]!;
      y += much * moves[k + 1]!;
      z += much * moves[k + 2]!;
    }
    place[i] = x;
    place[i + 1] = y;
    place[i + 2] = z;
  }
  way.fill(0);
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [3 * corners[i]!, 3 * corners[i + 1]!, 3 * corners[i + 2]!];
    const [ax, ay, az] = [place[a]!, place[a + 1]!, place[a + 2]!];
    const [ux, uy, uz] = [place[b]! - ax, place[b + 1]! - ay, place[b + 2]! - az];
    const [vx, vy, vz] = [place[c]! - ax, place[c + 1]! - ay, place[c + 2]! - az];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const p of [a, b, c]) {
      way[p]! += x;
      way[p + 1]! += y;
      way[p + 2]! += z;
    }
  }
  for (let i = 0; i < way.length; i += 3) {
    const long = Math.hypot(way[i]!, way[i + 1]!, way[i + 2]!) || 1;
    way[i]! /= long;
    way[i + 1]! /= long;
    way[i + 2]! /= long;
  }
  at.needsUpdate = true;
  ways.needsUpdate = true;
}
