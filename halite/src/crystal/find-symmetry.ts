import { Cell, type CellParameters, dot, subtract, type Vec3 } from './cell';
import { buildCrystal, type Crystal } from './crystal';
import {
  apply,
  closeGroup,
  IDENTITY,
  keyOf,
  type Operation,
  SymmetryError,
  wrapAll,
} from './symmetry';

export interface PlacedAtom {
  readonly element: string;
  readonly position: Vec3;
}

/** Two places are the same when they are this near to each other, in ångströms. */
const SAME = 0.05;

/** In larger cells the search takes too long, and simulated ones have no symmetry to find. */
const MOST = 400;

/** The turns and mirrors that leave the box itself as it is. */
function boxTurns(cell: Cell): number[][] {
  const metric = cell.vectors.map((u) => cell.vectors.map((v) => dot(u, v)));
  const slack = 1e-3 * Math.max(...metric.map((row, i) => row[i]!));
  const found: number[][] = [];
  const fits = (p: readonly number[], q: readonly number[], wanted: number) => {
    let sum = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) sum += p[i]! * q[j]! * metric[i]![j]!;
    return Math.abs(sum - wanted) < slack;
  };
  // Each edge goes to a short vector of the same length.
  const vectors: number[][] = [];
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) if (i || j || k) vectors.push([i, j, k]);
  const [as, bs, cs] = [0, 1, 2].map((i) => vectors.filter((v) => fits(v, v, metric[i]![i]!)));
  for (const a of as!)
    for (const b of bs!) {
      if (!fits(a, b, metric[0]![1]!)) continue;
      for (const c of cs!) {
        if (!fits(a, c, metric[0]![2]!) || !fits(b, c, metric[1]![2]!)) continue;
        // The columns are where the edges go.
        found.push([a[0]!, b[0]!, c[0]!, a[1]!, b[1]!, c[1]!, a[2]!, b[2]!, c[2]!]);
      }
    }
  return found;
}

/** Every operation that takes the atoms of a cell to atoms of the same element. */
export function findSymmetry(cell: Cell, atoms: readonly PlacedAtom[]): Operation[] {
  const counts = new Map<string, PlacedAtom[]>();
  for (const atom of atoms) counts.set(atom.element, [...(counts.get(atom.element) ?? []), atom]);
  // The element with the fewest atoms leaves the fewest steps to try.
  const rare = [...counts.values()].sort((p, q) => p.length - q.length)[0];
  if (!rare) return [];
  if (atoms.length > MOST) return [IDENTITY];
  const found: Operation[] = [];
  for (const r of boxTurns(cell)) {
    const turned = apply({ r, t: [0, 0, 0] }, rare[0]!.position);
    for (const target of rare) {
      const operation: Operation = { r, t: wrapAll(tidy(subtract(target.position, turned))) };
      const works = atoms.every((atom) => {
        const to = apply(operation, atom.position);
        return counts.get(atom.element)!.some((other) => cell.distance(other.position, to) < SAME);
      });
      if (works) found.push(operation);
    }
  }
  try {
    // Steps such as 0.3333 are thirds, and only exact ones close to a group.
    const group = closeGroup(found);
    return group.length === new Set(found.map(keyOf)).size ? group : found;
  } catch (error) {
    if (error instanceof SymmetryError) return found;
    throw error;
  }
}

/** Fractions that people type, back to the exact ones they mean. */
const tidy = (p: Vec3): Vec3 =>
  p.map((x) => {
    const n = Math.round(x * 24);
    return Math.abs(x * 24 - n) < 0.02 ? n / 24 : x;
  }) as unknown as Vec3;

/** A crystal from the atoms in its cell. Its symmetry is worked out from where they are. */
export function crystalFromAtoms(
  name: string,
  parameters: CellParameters,
  atoms: readonly PlacedAtom[],
): Crystal {
  const operations = findSymmetry(new Cell(parameters), atoms);
  const numbers = new Map<string, number>();
  return buildCrystal({
    name,
    cell: parameters,
    spaceGroup: null,
    spaceGroupName: null,
    operations,
    sites: atoms.map(({ element, position }) => {
      const n = (numbers.get(element) ?? 0) + 1;
      numbers.set(element, n);
      return { label: `${element}${n}`, element, charge: null, position, occupancy: 1 };
    }),
    z: null,
    citation: null,
    cod: null,
  });
}
