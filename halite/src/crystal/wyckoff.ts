import type { Vec3 } from './cell';
import type { Atom, Crystal } from './crystal';
import { apply, keyOf, type Operation, wrap } from './symmetry';

/**
 * A place such as `x,2x,1/4`, as three rows: how much of x, y and z is in each coordinate, and
 * what is added.
 */
type Form = readonly (readonly [number, number, number, number])[];

function parseForm(text: string): Form {
  return text.split(',').map((part) => {
    const row: [number, number, number, number] = [0, 0, 0, 0];
    for (const [, sign, n = '', d = '1', letter] of part.matchAll(
      /([+-]?)(\d*)(?:\/(\d+))?([xyz]?)/g,
    )) {
      if (!n && !letter) continue;
      const size = ((sign === '-' ? -1 : 1) * Number(n || 1)) / Number(d);
      row[letter ? 'xyz'.indexOf(letter) : 3]! += size;
    }
    return row;
  });
}

const NEAR = 0.004;
const isSame = (p: number, q: number) => Math.abs(wrap(p - q + 0.5) - 0.5) < NEAR;

/** Whether some x, y and z make this place out of the form. */
function fits(form: Form, place: Vec3): boolean {
  const values: (number | undefined)[] = [undefined, undefined, undefined];
  // Each letter stands alone in one of the coordinates at least.
  form.forEach((row, i) => {
    const used = [0, 1, 2].filter((k) => row[k as 0] !== 0);
    const k = used[0];
    if (used.length !== 1 || k === undefined || Math.abs(row[k as 0]) !== 1) return;
    values[k] ??= (place[i]! - row[3]) * row[k as 0];
  });
  return form.every((row, i) =>
    isSame(
      row[3] + [0, 1, 2].reduce((sum, k) => sum + row[k as 0] * (values[k] ?? 0), 0),
      place[i]!,
    ),
  );
}

/** Whether two lists of operations are the same group, in the same setting. */
export function isSameGroup(p: readonly Operation[], q: readonly Operation[]): boolean {
  const known = new Set(p.map(keyOf));
  return p.length === q.length && q.every((one) => known.has(keyOf(one)));
}

/** The kinds of places in a space group, from `a` on: `a 4 0,0,0;b 4 1/2,1/2,1/2;…` */
export type WyckoffTable = readonly string[];

/**
 * The letter that the International Tables give to a place, or null where the crystal is written in
 * another setting than theirs, as letters depend on it.
 */
export function wyckoffLetter(
  { operations, spaceGroup }: Crystal,
  { position, site }: Atom,
  table: WyckoffTable,
  standard: readonly Operation[],
): string | null {
  const line = spaceGroup && table[spaceGroup.number - 1];
  if (!line || !isSameGroup(operations, standard)) return null;
  const copies = operations.map((one) => apply(one, position));
  for (const kind of line.split(';')) {
    const [letter, many, place] = kind.split(' ') as [string, string, string];
    if (Number(many) !== site.multiplicity) continue;
    const form = parseForm(place);
    if (copies.some((copy) => fits(form, copy))) return `${many}${letter}`;
  }
  return null;
}
