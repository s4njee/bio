import type { Vec3 } from './cell';

/** Where a symmetry operation takes a place in the cell: turn it by `r`, then move it by `t`. */
export interface Operation {
  /** Three rows of three, all of them -1, 0 or 1. */
  readonly r: readonly number[];
  /** In fractions of the cell. */
  readonly t: Vec3;
}

export const IDENTITY: Operation = { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };

export class SymmetryError extends Error {}

/** Into 0 ≤ x < 1. What is a rounding error away from 1 is 0. */
export const wrap = (x: number): number => {
  const inside = x - Math.floor(x);
  return inside > 1 - 1e-6 || inside < 1e-6 ? 0 : inside;
};
export const wrapAll = ([x, y, z]: Vec3): Vec3 => [wrap(x), wrap(y), wrap(z)];

/** Reads `-x+1/2, y, -z`, as CIF files write operations. */
export function parseOperation(text: string): Operation {
  const parts = text
    .replace(/['"\s]/g, '')
    .toLowerCase()
    .split(',');
  if (parts.length !== 3) throw new SymmetryError(`“${text}” is not a symmetry operation.`);
  const r: number[] = [];
  const t: number[] = [];
  for (const part of parts) {
    const row = [0, 0, 0];
    let shift = 0;
    let rest = part;
    while (rest) {
      const term = /^([+-]?)(?:([xyz])|(\d*\.?\d+)(?:\/(\d+))?(?:\*?([xyz]))?)/.exec(rest);
      if (!term?.[0]) throw new SymmetryError(`“${text}” is not a symmetry operation.`);
      const sign = term[1] === '-' ? -1 : 1;
      const letter = term[2] ?? term[5];
      const size = term[3] ? Number(term[3]) / Number(term[4] ?? 1) : 1;
      if (letter) row['xyz'.indexOf(letter)]! += sign * size;
      else shift += sign * size;
      rest = rest.slice(term[0].length);
    }
    r.push(...row);
    t.push(wrap(shift));
  }
  return { r, t: t as unknown as Vec3 };
}

export function formatOperation({ r, t }: Operation): string {
  return [0, 1, 2]
    .map((i) => {
      const letters = ['x', 'y', 'z']
        .map((letter, j) => {
          const n = r[3 * i + j]!;
          return n === 0 ? '' : `${n > 0 ? '+' : '-'}${letter}`;
        })
        .join('');
      const shift = wrap(t[i]!);
      const twelfths = Math.round(shift * 12);
      const divisor = gcd(twelfths, 12);
      const fraction = shift === 0 ? '' : `+${twelfths / divisor}/${12 / divisor}`;
      return `${letters}${fraction}`.replace(/^\+/, '');
    })
    .join(',');
}

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

export function apply({ r, t }: Operation, [x, y, z]: Vec3): Vec3 {
  return [
    r[0]! * x + r[1]! * y + r[2]! * z + t[0],
    r[3]! * x + r[4]! * y + r[5]! * z + t[1],
    r[6]! * x + r[7]! * y + r[8]! * z + t[2],
  ];
}

/** Do `second` after `first`. */
export function compose(second: Operation, first: Operation): Operation {
  const r: number[] = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      r.push([0, 1, 2].reduce((sum, k) => sum + second.r[3 * i + k]! * first.r[3 * k + j]!, 0));
  return { r, t: wrapAll(apply(second, first.t)) };
}

export const keyOf = ({ r, t }: Operation): string =>
  `${r.join()}|${t.map((x) => Math.round(wrap(x) * 48) % 48).join()}`;

/** Every operation that follows from doing these after each other. */
export function closeGroup(generators: readonly Operation[]): Operation[] {
  const found = new Map([[keyOf(IDENTITY), IDENTITY]]);
  let fresh: Operation[] = [IDENTITY];
  while (fresh.length > 0) {
    const next: Operation[] = [];
    for (const one of fresh) {
      for (const generator of generators) {
        const made = compose(generator, one);
        const key = keyOf(made);
        if (found.has(key)) continue;
        found.set(key, made);
        next.push(made);
        if (found.size > 192) throw new SymmetryError('These operations don’t belong together.');
      }
    }
    fresh = next;
  }
  return [...found.values()];
}

export type CrystalSystem =
  'triclinic' | 'monoclinic' | 'orthorhombic' | 'tetragonal' | 'trigonal' | 'hexagonal' | 'cubic';
export type Centring = 'P' | 'I' | 'F' | 'A' | 'B' | 'C' | 'R';

const determinant = (r: readonly number[]) =>
  r[0]! * (r[4]! * r[8]! - r[5]! * r[7]!) -
  r[1]! * (r[3]! * r[8]! - r[5]! * r[6]!) +
  r[2]! * (r[3]! * r[7]! - r[4]! * r[6]!);

/** The crystal system follows from which turns leave the crystal as it is. */
export function systemOf(operations: readonly Operation[]): CrystalSystem {
  const turns = new Map<string, number>();
  for (const { r } of operations) {
    const sign = determinant(r);
    const proper = r.map((n) => n * sign || 0);
    // The trace of a turn says how large it is.
    turns.set(proper.join(), proper[0]! + proper[4]! + proper[8]!);
  }
  const count = (trace: number) => [...turns.values()].filter((t) => t === trace).length;
  if (count(0) === 8) return 'cubic';
  if (count(2) > 0) return 'hexagonal';
  if (count(1) > 0) return 'tetragonal';
  if (count(0) > 0) return 'trigonal';
  if (count(-1) === 3) return 'orthorhombic';
  return count(-1) === 1 ? 'monoclinic' : 'triclinic';
}

/** The steps, other than whole cells, that take the crystal to itself without turning it. */
export function centringSteps(operations: readonly Operation[]): Vec3[] {
  const still = IDENTITY.r.join();
  return operations.filter(({ r }) => r.join() === still).map(({ t }) => wrapAll(t));
}

export function centringOf(operations: readonly Operation[]): Centring {
  const steps = centringSteps(operations).map((t) => t.map((x) => Math.round(x * 6)).join());
  const has = (...step: number[]) => steps.includes(step.join());
  if (has(3, 3, 0) && has(3, 0, 3)) return 'F';
  if (has(3, 3, 3)) return 'I';
  if (has(4, 2, 2) || has(2, 4, 2)) return 'R';
  if (has(3, 3, 0)) return 'C';
  if (has(3, 0, 3)) return 'B';
  return has(0, 3, 3) ? 'A' : 'P';
}
