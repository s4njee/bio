import type { Vec3 } from './cell';
import { closeGroup, IDENTITY, type Operation, SymmetryError } from './symmetry';

// Number is the line. Each has its Hermann–Mauguin symbol and, after the bar, its Hall symbol:
// International Tables for Crystallography, volume B, table A1.4.2.7, in the standard settings
// (b unique, origin at the centre of inversion, hexagonal axes).
const TABLE = `P 1|P 1
P -1|-P 1
P 1 2 1|P 2y
P 1 21 1|P 2yb
C 1 2 1|C 2y
P 1 m 1|P -2y
P 1 c 1|P -2yc
C 1 m 1|C -2y
C 1 c 1|C -2yc
P 1 2/m 1|-P 2y
P 1 21/m 1|-P 2yb
C 1 2/m 1|-C 2y
P 1 2/c 1|-P 2yc
P 1 21/c 1|-P 2ybc
C 1 2/c 1|-C 2yc
P 2 2 2|P 2 2
P 2 2 21|P 2c 2
P 21 21 2|P 2 2ab
P 21 21 21|P 2ac 2ab
C 2 2 21|C 2c 2
C 2 2 2|C 2 2
F 2 2 2|F 2 2
I 2 2 2|I 2 2
I 21 21 21|I 2b 2c
P m m 2|P 2 -2
P m c 21|P 2c -2
P c c 2|P 2 -2c
P m a 2|P 2 -2a
P c a 21|P 2c -2ac
P n c 2|P 2 -2bc
P m n 21|P 2ac -2
P b a 2|P 2 -2ab
P n a 21|P 2c -2n
P n n 2|P 2 -2n
C m m 2|C 2 -2
C m c 21|C 2c -2
C c c 2|C 2 -2c
A m m 2|A 2 -2
A e m 2|A 2 -2b
A m a 2|A 2 -2a
A e a 2|A 2 -2ab
F m m 2|F 2 -2
F d d 2|F 2 -2d
I m m 2|I 2 -2
I b a 2|I 2 -2c
I m a 2|I 2 -2a
P m m m|-P 2 2
P n n n|-P 2ab 2bc
P c c m|-P 2 2c
P b a n|-P 2ab 2b
P m m a|-P 2a 2a
P n n a|-P 2a 2bc
P m n a|-P 2ac 2
P c c a|-P 2a 2ac
P b a m|-P 2 2ab
P c c n|-P 2ab 2ac
P b c m|-P 2c 2b
P n n m|-P 2 2n
P m m n|-P 2ab 2a
P b c n|-P 2n 2ab
P b c a|-P 2ac 2ab
P n m a|-P 2ac 2n
C m c m|-C 2c 2
C m c e|-C 2bc 2
C m m m|-C 2 2
C c c m|-C 2 2c
C m m e|-C 2b 2
C c c e|-C 2b 2bc
F m m m|-F 2 2
F d d d|-F 2uv 2vw
I m m m|-I 2 2
I b a m|-I 2 2c
I b c a|-I 2b 2c
I m m a|-I 2b 2
P 4|P 4
P 41|P 4w
P 42|P 4c
P 43|P 4cw
I 4|I 4
I 41|I 4bw
P -4|P -4
I -4|I -4
P 4/m|-P 4
P 42/m|-P 4c
P 4/n|-P 4a
P 42/n|-P 4bc
I 4/m|-I 4
I 41/a|-I 4ad
P 4 2 2|P 4 2
P 4 21 2|P 4ab 2ab
P 41 2 2|P 4w 2c
P 41 21 2|P 4abw 2nw
P 42 2 2|P 4c 2
P 42 21 2|P 4n 2n
P 43 2 2|P 4cw 2c
P 43 21 2|P 4nw 2abw
I 4 2 2|I 4 2
I 41 2 2|I 4bw 2bw
P 4 m m|P 4 -2
P 4 b m|P 4 -2ab
P 42 c m|P 4c -2c
P 42 n m|P 4n -2n
P 4 c c|P 4 -2c
P 4 n c|P 4 -2n
P 42 m c|P 4c -2
P 42 b c|P 4c -2ab
I 4 m m|I 4 -2
I 4 c m|I 4 -2c
I 41 m d|I 4bw -2
I 41 c d|I 4bw -2c
P -4 2 m|P -4 2
P -4 2 c|P -4 2c
P -4 21 m|P -4 2ab
P -4 21 c|P -4 2n
P -4 m 2|P -4 -2
P -4 c 2|P -4 -2c
P -4 b 2|P -4 -2ab
P -4 n 2|P -4 -2n
I -4 m 2|I -4 -2
I -4 c 2|I -4 -2c
I -4 2 m|I -4 2
I -4 2 d|I -4 2bw
P 4/m m m|-P 4 2
P 4/m c c|-P 4 2c
P 4/n b m|-P 4a 2b
P 4/n n c|-P 4a 2bc
P 4/m b m|-P 4 2ab
P 4/m n c|-P 4 2n
P 4/n m m|-P 4a 2a
P 4/n c c|-P 4a 2ac
P 42/m m c|-P 4c 2
P 42/m c m|-P 4c 2c
P 42/n b c|-P 4ac 2b
P 42/n n m|-P 4ac 2bc
P 42/m b c|-P 4c 2ab
P 42/m n m|-P 4n 2n
P 42/n m c|-P 4ac 2a
P 42/n c m|-P 4ac 2ac
I 4/m m m|-I 4 2
I 4/m c m|-I 4 2c
I 41/a m d|-I 4bd 2
I 41/a c d|-I 4bd 2c
P 3|P 3
P 31|P 31
P 32|P 32
R 3|R 3
P -3|-P 3
R -3|-R 3
P 3 1 2|P 3 2
P 3 2 1|P 3 2"
P 31 1 2|P 31 2 (0 0 4)
P 31 2 1|P 31 2"
P 32 1 2|P 32 2 (0 0 2)
P 32 2 1|P 32 2"
R 3 2|R 3 2"
P 3 m 1|P 3 -2"
P 3 1 m|P 3 -2
P 3 c 1|P 3 -2"c
P 3 1 c|P 3 -2c
R 3 m|R 3 -2"
R 3 c|R 3 -2"c
P -3 1 m|-P 3 2
P -3 1 c|-P 3 2c
P -3 m 1|-P 3 2"
P -3 c 1|-P 3 2"c
R -3 m|-R 3 2"
R -3 c|-R 3 2"c
P 6|P 6
P 61|P 61
P 65|P 65
P 62|P 62
P 64|P 64
P 63|P 6c
P -6|P -6
P 6/m|-P 6
P 63/m|-P 6c
P 6 2 2|P 6 2
P 61 2 2|P 61 2 (0 0 5)
P 65 2 2|P 65 2 (0 0 1)
P 62 2 2|P 62 2 (0 0 4)
P 64 2 2|P 64 2 (0 0 2)
P 63 2 2|P 6c 2c
P 6 m m|P 6 -2
P 6 c c|P 6 -2c
P 63 c m|P 6c -2
P 63 m c|P 6c -2c
P -6 m 2|P -6 2
P -6 c 2|P -6c 2
P -6 2 m|P -6 -2
P -6 2 c|P -6c -2c
P 6/m m m|-P 6 2
P 6/m c c|-P 6 2c
P 63/m c m|-P 6c 2
P 63/m m c|-P 6c 2c
P 2 3|P 2 2 3
F 2 3|F 2 2 3
I 2 3|I 2 2 3
P 21 3|P 2ac 2ab 3
I 21 3|I 2b 2c 3
P m -3|-P 2 2 3
P n -3|-P 2ab 2bc 3
F m -3|-F 2 2 3
F d -3|-F 2uv 2vw 3
I m -3|-I 2 2 3
P a -3|-P 2ac 2ab 3
I a -3|-I 2b 2c 3
P 4 3 2|P 4 2 3
P 42 3 2|P 4n 2 3
F 4 3 2|F 4 2 3
F 41 3 2|F 4d 2 3
I 4 3 2|I 4 2 3
P 43 3 2|P 4acd 2ab 3
P 41 3 2|P 4bd 2ab 3
I 41 3 2|I 4bd 2c 3
P -4 3 m|P -4 2 3
F -4 3 m|F -4 2 3
I -4 3 m|I -4 2 3
P -4 3 n|P -4n 2 3
F -4 3 c|F -4a 2 3
I -4 3 d|I -4bd 2c 3
P m -3 m|-P 4 2 3
P n -3 n|-P 4a 2bc 3
P m -3 n|-P 4n 2 3
P n -3 m|-P 4bc 2bc 3
F m -3 m|-F 4 2 3
F m -3 c|-F 4a 2 3
F d -3 m|-F 4vw 2vw 3
F d -3 c|-F 4ud 2vw 3
I m -3 m|-I 4 2 3
I a -3 d|-I 4bd 2c 3`;

export interface SpaceGroup {
  readonly number: number;
  /** The Hermann–Mauguin symbol, such as `F m -3 m`. */
  readonly name: string;
  readonly hall: string;
}

export const SPACE_GROUPS: readonly SpaceGroup[] = TABLE.split('\n').map((line, i) => {
  const [name, hall] = line.split('|');
  return { number: i + 1, name: name!, hall: hall! };
});

const plain = (name: string) => name.replace(/[\s_]/g, '').toLowerCase();
/** Symbols from before 1992, and short ones for the monoclinic groups. */
const OTHER_NAMES: Readonly<Record<string, number>> = {
  abm2: 39,
  aba2: 41,
  cmca: 64,
  cmma: 67,
  ccca: 68,
  fm3m: 225,
  fd3m: 227,
  im3m: 229,
  pm3m: 221,
  pn3m: 224,
  pa3: 205,
  ia3: 206,
  ia3d: 230,
  fm3: 202,
  im3: 204,
  p2: 3,
  p21: 4,
  c2: 5,
  pm: 6,
  pc: 7,
  cm: 8,
  cc: 9,
  'p2/m': 10,
  'p21/m': 11,
  'c2/m': 12,
  'p2/c': 13,
  'p21/c': 14,
  'c2/c': 15,
};

/** Look up a group by its number or name. Names in other settings than the standard one are null. */
export function findSpaceGroup(name: string | number): SpaceGroup | null {
  if (typeof name === 'number') return SPACE_GROUPS[name - 1] ?? null;
  const wanted = plain(name).replace(/:[h2]$/, '');
  const other = OTHER_NAMES[wanted];
  return (
    SPACE_GROUPS.find((g) => plain(g.name) === wanted) ?? (other ? SPACE_GROUPS[other - 1]! : null)
  );
}

const STEPS: Readonly<Record<string, Vec3>> = {
  a: [6, 0, 0],
  b: [0, 6, 0],
  c: [0, 0, 6],
  n: [6, 6, 6],
  u: [3, 0, 0],
  v: [0, 3, 0],
  w: [0, 0, 3],
  d: [3, 3, 3],
};
const CENTRINGS: Readonly<Record<string, readonly Vec3[]>> = {
  P: [],
  A: [[0, 6, 6]],
  B: [[6, 0, 6]],
  C: [[6, 6, 0]],
  I: [[6, 6, 6]],
  F: [
    [0, 6, 6],
    [6, 0, 6],
  ],
  R: [[8, 4, 4]],
};
/** Turns about z, by their order. */
const TURNS: Readonly<Record<string, readonly number[]>> = {
  1: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  2: [-1, 0, 0, 0, -1, 0, 0, 0, 1],
  3: [0, -1, 0, 1, -1, 0, 0, 0, 1],
  4: [0, -1, 0, 1, 0, 0, 0, 0, 1],
  6: [1, -1, 0, 1, 0, 0, 0, 0, 1],
};
/** Relabel z as x (once) or as y (twice). */
const cycle = (r: readonly number[]): number[] =>
  [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => r[3 * ((i + 2) % 3) + ((j + 2) % 3)]!));

const cache = new Map<string, readonly Operation[]>();

/** All operations of the group that a Hall symbol describes (S. R. Hall, Acta Cryst. A37, 1981). */
export function operationsFromHall(symbol: string): readonly Operation[] {
  const known = cache.get(symbol);
  if (known) return known;
  const [, inverted, lattice, matrices, origin] =
    /^\s*(-?)([PABCIFR])\s+([^(]*?)\s*(?:\(([^)]*)\))?\s*$/i.exec(symbol) ?? [];
  const centring = CENTRINGS[lattice?.toUpperCase() ?? ''];
  if (!centring || !matrices) throw new SymmetryError(`“${symbol}” is not a Hall symbol.`);

  const generators: Operation[] = centring.map((t) => ({ r: IDENTITY.r, t: twelfths(t) }));
  if (inverted) generators.push({ r: IDENTITY.r.map((n) => -n || 0), t: [0, 0, 0] });

  let before = 0;
  matrices.split(/\s+/).forEach((text, i) => {
    const [, minus, order, rest] = /^(-?)([12346])(.*)$/.exec(text) ?? [];
    if (!order) throw new SymmetryError(`“${symbol}” is not a Hall symbol.`);
    const n = Number(order);
    let axis = /[xyz]/.exec(rest!)?.[0] ?? /['"*]/.exec(rest!)?.[0];
    if (!axis && i === 1 && n === 2) axis = before === 3 || before === 6 ? "'" : 'x';
    if (!axis && i === 2 && n === 3) axis = '*';
    let r = TURNS[order]!;
    if (axis === 'x') r = cycle(r);
    else if (axis === 'y') r = cycle(cycle(r));
    else if (axis === "'") r = [0, -1, 0, -1, 0, 0, 0, 0, -1];
    else if (axis === '"') r = [0, 1, 0, 1, 0, 0, 0, 0, -1];
    else if (axis === '*') r = [0, 0, 1, 1, 0, 0, 0, 1, 0];
    if (minus) r = r.map((one) => -one || 0);
    const t: [number, number, number] = [0, 0, 0];
    for (const letter of rest!.replace(/[xyz'"*]/g, '')) {
      if (/[1-5]/.test(letter)) t[2] += (12 * Number(letter)) / n;
      else {
        const step = STEPS[letter];
        if (!step) throw new SymmetryError(`“${symbol}” is not a Hall symbol.`);
        step.forEach((by, k) => (t[k]! += by));
      }
    }
    generators.push({ r, t: twelfths(t) });
    before = n;
  });

  let operations = closeGroup(generators);
  if (origin?.trim()) {
    const v = origin.trim().split(/\s+/).map(Number);
    if (v.length !== 3 || !v.every(Number.isFinite)) {
      throw new SymmetryError(`Halite can’t read the change of axes in “${symbol}”.`);
    }
    // Seen from an origin that lies somewhere else.
    operations = operations.map(({ r, t }) => {
      const turned = [0, 1, 2].map((i) =>
        [0, 1, 2].reduce((sum, j) => sum + r[3 * i + j]! * v[j]!, 0),
      );
      const moved = t.map((x, i) => x + (v[i]! - turned[i]!) / 12);
      return {
        r,
        t: moved.map((x) =>
          ((x % 1) + 1) % 1 > 1 - 1e-9 ? 0 : ((x % 1) + 1) % 1,
        ) as unknown as Vec3,
      };
    });
  }
  cache.set(symbol, operations);
  return operations;
}

const twelfths = (t: Vec3): Vec3 => t.map((x) => (((x % 12) + 12) % 12) / 12) as unknown as Vec3;
