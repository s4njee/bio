import type { P3, Residue } from './pdb.ts';

/** A turn and a move: q = R p + t, with R by rows. */
export interface Motion {
  readonly r: readonly number[];
  readonly t: P3;
}

export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const times = (a: P3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: P3): P3 => times(a, 1 / Math.hypot(...a));

export const apply = ({ r, t }: Motion, p: P3): P3 => [
  r[0]! * p[0] + r[1]! * p[1] + r[2]! * p[2] + t[0],
  r[3]! * p[0] + r[4]! * p[1] + r[5]! * p[2] + t[1],
  r[6]! * p[0] + r[7]! * p[1] + r[8]! * p[2] + t[2],
];

export function middle(residues: readonly Residue[]): P3 {
  let [x, y, z, m] = [0, 0, 0, 0];
  for (const { at, mass } of residues) {
    x += at[0] * mass;
    y += at[1] * mass;
    z += at[2] * mass;
    m += mass;
  }
  return [x / m, y / m, z / m];
}

/** The motion that puts one set of places on another as well as can be (Horn 1987). */
export function superpose(from: readonly P3[], to: readonly P3[]): Motion {
  const mean = (all: readonly P3[]) => times(all.reduce(add, [0, 0, 0]), 1 / all.length);
  const [a, b] = [mean(from), mean(to)];
  const s = Array.from({ length: 9 }, () => 0);
  from.forEach((p, k) => {
    const [u, v] = [sub(p, a), sub(to[k]!, b)];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s[3 * i + j]! += u[i]! * v[j]!;
  });
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = s as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const n = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, yy - xx - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, zz - xx - yy],
  ];
  // Power iteration, moved so that the largest eigenvalue is also the largest in size.
  const shift = Math.max(...n.map((row) => row.reduce((sum, x) => sum + Math.abs(x), 0)));
  let q = [1, 0.1, 0.2, 0.3];
  for (let i = 0; i < 4000; i++) {
    const next = n.map((row, k) => row.reduce((sum, x, j) => sum + x * q[j]!, shift * q[k]!));
    const size = Math.hypot(...next);
    q = next.map((x) => x / size);
  }
  const [w, x, y, z] = q as [number, number, number, number];
  const r = [
    1 - 2 * (y * y + z * z),
    2 * (x * y - w * z),
    2 * (x * z + w * y),
    2 * (x * y + w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z - w * x),
    2 * (x * z - w * y),
    2 * (y * z + w * x),
    1 - 2 * (x * x + y * y),
  ];
  return { r, t: sub(b, apply({ r, t: [0, 0, 0] }, a)) };
}

export interface Screw {
  readonly axis: P3;
  /** A place on the axis. */
  readonly on: P3;
  /** In radians, right-handed about the axis. */
  readonly angle: number;
  /** Along the axis. */
  readonly rise: number;
}

export function screwOf({ r, t }: Motion): Screw {
  const angle = Math.acos(Math.max(-1, Math.min(1, (r[0]! + r[4]! + r[8]! - 1) / 2)));
  const axis = unit([r[7]! - r[5]!, r[2]! - r[6]!, r[3]! - r[1]!]);
  const rise = dot(t, axis);
  const flat = sub(t, times(axis, rise));
  // On the axis, a turn alone undoes what is left of the move.
  const on = times(add(flat, times(cross(axis, flat), 1 / Math.tan(angle / 2))), 0.5);
  return { axis, on, angle, rise };
}

/** The motion into a frame with this origin, whose y is `up` and whose x is as near to `right` as can be. */
export function frame(origin: P3, up: P3, right: P3 = [1, 0, 0]): Motion {
  const y = unit(up);
  let side = sub(right, times(y, dot(right, y)));
  if (Math.hypot(...side) < 1e-3) side = sub([0, 0, 1], times(y, y[2]));
  const x = unit(side);
  const z = cross(x, y);
  const r = [...x, ...y, ...z];
  return { r, t: times(apply({ r, t: [0, 0, 0] }, origin), -1) };
}

const GREASY: Record<string, number> = {
  ILE: 1,
  LEU: 1,
  VAL: 1,
  PHE: 1,
  MET: 0.8,
  ALA: 0.4,
  TRP: 0.4,
  CYS: 0.3,
  GLY: 0.1,
  LYS: -1.4,
  ARG: -1.4,
  ASP: -1.4,
  GLU: -1.4,
  ASN: -1,
  GLN: -1,
  HIS: -0.8,
  PRO: -0.4,
  SER: -0.3,
};

/** Thickness of the greasy part of a membrane, in nanometres. */
const CORE = 2.9;

/** How a protein lies in a membrane: the slab that holds most of its greasy surface. */
export function membraneOf(residues: readonly Residue[]): { normal: P3; at: P3; score: number } {
  const outer = residues.filter(({ at, nucleic }) => {
    if (nucleic) return false;
    let near = 0;
    for (const other of residues) {
      if (Math.abs(other.at[0] - at[0]) > 1) continue;
      if (Math.hypot(...sub(other.at, at)) < 1) near++;
    }
    return near < 24;
  });
  let best = { normal: [0, 1, 0] as P3, at: [0, 0, 0] as P3, score: -Infinity };
  const TRIED = 1500;
  for (let k = 0; k < TRIED; k++) {
    const z = 1 - (k + 0.5) / TRIED;
    const turn = k * 2.399963;
    const s = Math.sqrt(1 - z * z);
    const normal: P3 = [s * Math.cos(turn), s * Math.sin(turn), z];
    const along = outer
      .map((one) => [dot(one.at, normal), GREASY[one.name] ?? 0] as const)
      .sort((a, b) => a[0] - b[0]);
    let score = 0;
    let first = 0;
    for (const [place, value] of along) {
      score += value;
      while (along[first]![0] < place - CORE) score -= along[first++]![1];
      if (score > best.score) best = { normal, at: times(normal, place - CORE / 2), score };
    }
  }
  return best;
}
