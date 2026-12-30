import { add, dot, scale, subtract, type Vec3 } from './cell';
import type { Atom, Crystal } from './crystal';
import { cutBlock, type Indices } from './planes';
import { gcd, type Operation, wrap } from './symmetry';

/** What stays in place while the crystal is turned or mirrored, by the names that commands use. */
export const SYMMETRY_KINDS = [
  '2',
  '3',
  '4',
  '6',
  'mirrors',
  'centres',
  'screws',
  'glides',
] as const;
export type SymmetryKind = (typeof SYMMETRY_KINDS)[number];

/** A line in the cell, in fractions of its edges. */
export interface Axis {
  readonly order: number;
  /** Each turn also moves the crystal along the line. */
  readonly screw: boolean;
  /** Each turn also turns the crystal inside out. */
  readonly inverts: boolean;
  readonly from: Vec3;
  readonly to: Vec3;
}

export interface Mirror {
  readonly hkl: Indices;
  /** h·x + k·y + l·z on it. */
  readonly step: number;
  /** Mirroring also moves the crystal along the plane. */
  readonly glide: boolean;
}

export interface SymmetryElements {
  readonly axes: readonly Axis[];
  readonly mirrors: readonly Mirror[];
  readonly centres: readonly Vec3[];
}

const turn = (r: readonly number[], [x, y, z]: Vec3): Vec3 => [
  r[0]! * x + r[1]! * y + r[2]! * z,
  r[3]! * x + r[4]! * y + r[5]! * z,
  r[6]! * x + r[7]! * y + r[8]! * z,
];
const determinant = (r: readonly number[]) =>
  r[0]! * (r[4]! * r[8]! - r[5]! * r[7]!) -
  r[1]! * (r[3]! * r[8]! - r[5]! * r[6]!) +
  r[2]! * (r[3]! * r[7]! - r[4]! * r[6]!);

/** By the trace of a turn, how often it has to be done to be back at the start. */
const ORDERS: Readonly<Record<number, number>> = { 3: 1, 2: 6, 1: 4, 0: 3, [-1]: 2 };

/** The turn in an operation, and whether it also turns the crystal inside out. */
function kindOf(r: readonly number[]): { order: number; inverts: boolean } {
  const inverts = determinant(r) < 0;
  const trace = (r[0]! + r[4]! + r[8]!) * (inverts ? -1 : 1);
  return { order: ORDERS[trace] ?? 1, inverts };
}

const simple = (v: Vec3): Vec3 => {
  const by = gcd(gcd(v[0], v[1]), v[2]) || 1;
  const first = v.find((n) => n !== 0) ?? 1;
  return v.map((n) => (first < 0 ? -n : n) / by || 0) as unknown as Vec3;
};

/** The part of a line that is in the cell. */
function clip(at: Vec3, along: Vec3): [Vec3, Vec3] | null {
  let [low, high] = [-Infinity, Infinity];
  for (let i = 0; i < 3; i++) {
    if (along[i] === 0) {
      if (at[i]! < -1e-6 || at[i]! > 1 + 1e-6) return null;
      continue;
    }
    const [p, q] = [(0 - at[i]!) / along[i]!, (1 - at[i]!) / along[i]!];
    low = Math.max(low, Math.min(p, q));
    high = Math.min(high, Math.max(p, q));
  }
  return high - low > 1e-3 ? [add(at, scale(along, low)), add(at, scale(along, high))] : null;
}

const nameOf = (...points: readonly Vec3[]) =>
  points.map((p) => p.map((x) => Math.round(x * 1000) + 0).join()).join(' ');
const NEAR = [-2, -1, 0, 1, 2];
const isNothing = (v: Vec3) => v.every((x) => Math.abs(x) < 1e-3);

const known = new WeakMap<Crystal, SymmetryElements>();

/** All axes, mirrors and centres that go through the cell. */
export function symmetryElements(crystal: Crystal): SymmetryElements {
  const before = known.get(crystal);
  if (before) return before;
  const pure = new Map<string, Axis>();
  const screws = new Map<string, Axis>();
  const mirrors = new Map<string, Mirror>();
  const centres = new Map<string, Vec3>();
  for (const { r, t } of crystal.operations) {
    const { order, inverts } = kindOf(r);
    if (order === 1 && !inverts) continue;
    const proper = inverts ? r.map((n) => -n || 0) : [...r];
    // The powers of a turn add up to its axis: what is across of it cancels.
    const powers: number[][] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
    const used = inverts && order !== 2 ? r : proper;
    for (let i = 1; i < order; i++) {
      const last = powers[i - 1]!;
      const columns = [0, 1, 2].map((c) => turn(used, [last[c]!, last[3 + c]!, last[6 + c]!]));
      powers.push([0, 1, 2].flatMap((row) => columns.map((column) => column[row]!)));
    }
    const along = axisOf(proper, order);
    for (const i of NEAR)
      for (const j of NEAR)
        for (const k of NEAR) {
          const move = add(t, [i, j, k]);
          if (order === 1) {
            const at = scale(move, 0.5);
            if (at.every((x) => x > -1e-6 && x < 1 + 1e-6)) centres.set(nameOf(at), at);
          } else if (inverts && order === 2) {
            const slide = scale(add(move, turn(r, move)), 0.5);
            const at = scale(subtract(move, slide), 0.5);
            const hkl = simple(
              [0, 1, 2]
                .map(
                  (row): Vec3 =>
                    [0, 1, 2].map((c) => (row === c ? 1 : 0) - r[3 * row + c]!) as unknown as Vec3,
                )
                .find((row) => !isNothing(row))!,
            );
            const step = dot(hkl, at);
            const glide = !isNothing(slide);
            const name = `${hkl.join()} ${Math.round(step * 1000)}`;
            if (glide && mirrors.has(name)) continue;
            if (cutBlock(hkl, step, [0, 0, 0], [1, 1, 1]).length < 3) continue;
            mirrors.set(name, { hkl, step, glide });
          } else {
            // Turning inside out leaves nothing to slide along.
            const slide = inverts
              ? ([0, 0, 0] as Vec3)
              : scale(
                  powers.reduce<Vec3>((sum, power) => add(sum, turn(power, move)), [0, 0, 0]),
                  1 / order,
                );
            const across = subtract(move, slide);
            const at = scale(
              powers.reduce<Vec3>(
                (sum, power, n) => add(sum, scale(turn(power, across), n)),
                [0, 0, 0],
              ),
              -1 / order,
            );
            // Three or six times inside out is a plain axis with a centre or a mirror on it.
            if (inverts && order !== 4) continue;
            const ends = clip(at, along);
            if (!ends) continue;
            const screw = !isNothing(slide);
            const axis: Axis = { order, screw, inverts, from: ends[0], to: ends[1] };
            const map = screw ? screws : pure;
            const name = nameOf(...ends);
            const other = map.get(name);
            if (!other || rank(axis) > rank(other)) map.set(name, axis);
          }
        }
  }
  for (const [name, screw] of screws)
    if ((pure.get(name)?.order ?? 0) >= screw.order) screws.delete(name);
  const found = {
    axes: [...pure.values(), ...screws.values()],
    mirrors: [...mirrors.values()],
    centres: [...centres.values()],
  };
  known.set(crystal, found);
  return found;
}

const rank = ({ order, inverts }: Axis) => order - (inverts ? 0.5 : 0);

function axisOf(proper: readonly number[], order: number): Vec3 {
  if (order === 1) return [0, 0, 1];
  for (const start of [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ] as const) {
    let sum: Vec3 = [0, 0, 0];
    let at: Vec3 = [...start];
    for (let i = 0; i < order; i++) {
      sum = add(sum, at);
      at = turn(proper, at);
    }
    if (!isNothing(sum)) return simple(sum);
  }
  return [0, 0, 1];
}

/** With more than this many of a kind, only those nearest to the middle of the cell are drawn. */
const FEW = 6;
const MIDDLE: Vec3 = [0.5, 0.5, 0.5];

export interface Drawn extends SymmetryElements {
  /** How many of the kind there are in the cell. */
  readonly total: number;
}

/**
 * Those of a kind that are worth drawing: all if they are few, else the ones nearest to the middle
 * of the cell in each direction. The others are the same again, next to them.
 */
export function drawnElements(crystal: Crystal, kind: SymmetryKind): Drawn {
  const { axes, mirrors, centres } = symmetryElements(crystal);
  const { cell } = crystal;
  const nothing = { axes: [], mirrors: [], centres: [] };
  if (kind === 'centres') return { ...nothing, centres, total: centres.length };
  if (kind === 'mirrors' || kind === 'glides') {
    const all = mirrors.filter(({ glide }) => glide === (kind === 'glides'));
    const far = ({ hkl, step }: Mirror) => Math.abs(dot(hkl, MIDDLE) - step);
    return {
      ...nothing,
      mirrors: nearest(all, ({ hkl }) => hkl.join(), far),
      total: all.length,
    };
  }
  const all = axes.filter(({ order, screw }) =>
    kind === 'screws' ? screw : !screw && String(order) === kind,
  );
  const direction = ({ order, from, to }: Axis) => {
    const along = subtract(to, from);
    const most = Math.max(...along.map(Math.abs));
    return `${order} ${along.map((x) => Math.round((12 * x) / most) + 0).join()}`;
  };
  const far = ({ from, to }: Axis) => {
    const [start, along] = [cell.toCartesian(from), cell.toCartesian(subtract(to, from))];
    const out = subtract(cell.toCartesian(MIDDLE), start);
    const part = dot(out, along) / dot(along, along);
    return Math.hypot(...subtract(out, scale(along, part)));
  };
  return { ...nothing, axes: nearest(all, direction, far), total: all.length };
}

function nearest<T>(
  all: readonly T[],
  group: (one: T) => string,
  far: (one: T) => number,
): readonly T[] {
  if (all.length <= FEW) return all;
  const least = new Map<string, number>();
  for (const one of all)
    least.set(group(one), Math.min(least.get(group(one)) ?? Infinity, far(one)));
  return all.filter((one) => far(one) < least.get(group(one))! + 1e-3);
}

/** Which kinds there are in a crystal. */
export function kindsIn({ axes, mirrors, centres }: SymmetryElements): SymmetryKind[] {
  return SYMMETRY_KINDS.filter((kind) => {
    if (kind === 'mirrors') return mirrors.some(({ glide }) => !glide);
    if (kind === 'glides') return mirrors.some(({ glide }) => glide);
    if (kind === 'centres') return centres.length > 0;
    if (kind === 'screws') return axes.some(({ screw }) => screw);
    return axes.some(({ order, screw }) => !screw && String(order) === kind);
  });
}

/** How many of each: turns of 2, 3, 4, 6, the centre, mirrors, and turns inside out of 3, 4, 6. */
const CLASSES: Readonly<Record<string, string>> = {
  '0 0 0 0 0 0 0 0 0': '1',
  '0 0 0 0 1 0 0 0 0': '1̅',
  '1 0 0 0 0 0 0 0 0': '2',
  '0 0 0 0 0 1 0 0 0': 'm',
  '1 0 0 0 1 1 0 0 0': '2/m',
  '3 0 0 0 0 0 0 0 0': '222',
  '1 0 0 0 0 2 0 0 0': 'mm2',
  '3 0 0 0 1 3 0 0 0': 'mmm',
  '1 0 2 0 0 0 0 0 0': '4',
  '1 0 0 0 0 0 0 2 0': '4̅',
  '1 0 2 0 1 1 0 2 0': '4/m',
  '5 0 2 0 0 0 0 0 0': '422',
  '1 0 2 0 0 4 0 0 0': '4mm',
  '3 0 0 0 0 2 0 2 0': '4̅2m',
  '5 0 2 0 1 5 0 2 0': '4/mmm',
  '0 2 0 0 0 0 0 0 0': '3',
  '0 2 0 0 1 0 2 0 0': '3̅',
  '3 2 0 0 0 0 0 0 0': '32',
  '0 2 0 0 0 3 0 0 0': '3m',
  '3 2 0 0 1 3 2 0 0': '3̅m',
  '1 2 0 2 0 0 0 0 0': '6',
  '0 2 0 0 0 1 0 0 2': '6̅',
  '1 2 0 2 1 1 2 0 2': '6/m',
  '7 2 0 2 0 0 0 0 0': '622',
  '1 2 0 2 0 6 0 0 0': '6mm',
  '3 2 0 0 0 4 0 0 2': '6̅m2',
  '7 2 0 2 1 7 2 0 2': '6/mmm',
  '3 8 0 0 0 0 0 0 0': '23',
  '3 8 0 0 1 3 8 0 0': 'm3̅',
  '9 8 6 0 0 0 0 0 0': '432',
  '3 8 0 0 0 6 0 6 0': '4̅3m',
  '9 8 6 0 1 9 8 6 0': 'm3̅m',
};

export interface PointGroup {
  /** As in the International Tables, such as m3̅m. */
  readonly symbol: string;
  /** How many turns and mirrors, with doing nothing. */
  readonly order: number;
}

/** The name of a set of turns and mirrors, whatever they are around. */
export function pointGroup(operations: readonly Pick<Operation, 'r'>[]): PointGroup {
  const all = new Map(operations.map(({ r }) => [r.join(), r]));
  const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const r of all.values()) {
    const { order, inverts } = kindOf(r);
    if (order === 1 && !inverts) continue;
    const at = inverts
      ? { 1: 4, 2: 5, 3: 6, 4: 7, 6: 8 }[order]!
      : { 2: 0, 3: 1, 4: 2, 6: 3 }[order]!;
    counts[at]!++;
  }
  return { symbol: CLASSES[counts.join(' ')] ?? '?', order: all.size };
}

/** The turns and mirrors that leave an atom where it is. */
export function siteSymmetry(crystal: Crystal, atom: Atom): PointGroup {
  return pointGroup(
    crystal.operations.filter(({ r, t }) => {
      const moved = add(turn(r, atom.position), t).map(wrap) as unknown as Vec3;
      return crystal.cell.distance(moved, atom.position) < 0.05;
    }),
  );
}
