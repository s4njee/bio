import { add, Cell, scale, subtract, type Vec3 } from './cell';
import type { CifSite, CifStructure } from './cif';
import { COMMON_CHARGES, elementOf } from './elements';
import type { SpaceGroup } from './space-groups';
import {
  apply,
  type Centring,
  centringOf,
  type CrystalSystem,
  type Operation,
  systemOf,
  wrapAll,
} from './symmetry';
import { type Displacement, type Tensor, tensorOf } from './thermal';

/** One kind of atom on a site. A site that two elements share has two of them. */
export interface Occupant {
  readonly element: string;
  readonly occupancy: number;
  readonly charge: number | null;
}

/** A place in the crystal, with all the copies of it that symmetry makes. */
export interface Site {
  readonly index: number;
  readonly label: string;
  /** Of the occupant that is there most often. */
  readonly element: string;
  readonly charge: number | null;
  readonly occupants: readonly Occupant[];
  /** How often anything is there at all: 1 when the site is full. */
  readonly occupancy: number;
  /** As in the file. */
  readonly position: Vec3;
  /** How much its atoms are off their place, or null if the file doesn't say. */
  readonly displacement: Tensor | null;
  /** How many copies are in one cell. */
  readonly multiplicity: number;
}

/** One atom in the cell. */
export interface Atom {
  readonly index: number;
  readonly site: Site;
  /** In fractions of the cell, from 0 up to but not including 1. */
  readonly position: Vec3;
}

export interface Crystal {
  readonly name: string;
  readonly cell: Cell;
  readonly sites: readonly Site[];
  readonly atoms: readonly Atom[];
  readonly operations: readonly Operation[];
  readonly spaceGroup: SpaceGroup | null;
  readonly spaceGroupName: string | null;
  readonly system: CrystalSystem;
  readonly centring: Centring;
  /** Atoms of each element in one formula unit, the least electronegative first. */
  readonly formula: readonly (readonly [string, number])[];
  /** The formula as people write it, such as Ca5(PO4)3OH, where that is known. */
  readonly written: string | null;
  /** Formula units in the cell. */
  readonly z: number;
  /** In grams per cubic centimetre. */
  readonly density: number;
  /** Whether the charges are a guess of ours and not from the file. */
  readonly chargesGuessed: boolean;
  readonly citation: string | null;
  readonly cod: string | null;
}

/** Copies nearer than this are one atom, as thirds in files are often cut off after 0.333. */
const SAME = 0.12;
const AVOGADRO = 0.602214076;

export interface BuildOptions {
  readonly charges?: Readonly<Record<string, number>>;
  readonly name?: string;
  readonly formula?: string;
}

export function buildCrystal(file: CifStructure, options: BuildOptions = {}): Crystal {
  const cell = new Cell(file.cell);
  const merged = mergeSites(cell, file.sites, file.operations);
  const given = options.charges;
  const listed = merged.every(({ occupants }) => occupants.every((one) => one.charge !== null));
  const known = given ?? (listed ? null : guessCharges(merged));
  const sites: Site[] = [];
  const atoms: Atom[] = [];
  merged.forEach(({ label, occupants, position, copies, displacement }, index) => {
    const charged = occupants
      .map((one) => ({ ...one, charge: known ? (known[one.element] ?? null) : one.charge }))
      .sort((p, q) => q.occupancy - p.occupancy);
    const site: Site = {
      index,
      label,
      element: charged[0]!.element,
      charge: charged[0]!.charge,
      occupants: charged,
      occupancy: Math.min(
        1,
        charged.reduce((sum, one) => sum + one.occupancy, 0),
      ),
      position,
      displacement: displacement === undefined ? null : tensorOf(cell, displacement),
      multiplicity: copies.length,
    };
    sites.push(site);
    for (const copy of copies) atoms.push({ index: atoms.length, site, position: copy });
  });

  const contents = contentsOf(sites);
  const z = file.z && isUnit(contents, file.z) ? file.z : largestUnit(contents);
  const mass = [...contents].reduce((sum, [symbol, n]) => sum + n * elementOf(symbol).mass, 0);
  return {
    name: options.name ?? file.name,
    cell,
    sites,
    atoms,
    operations: file.operations,
    spaceGroup: file.spaceGroup,
    spaceGroupName: file.spaceGroupName,
    system: systemOf(file.operations),
    centring: centringOf(file.operations),
    formula: orderFormula(contents, z),
    written: options.formula ?? null,
    z,
    density: mass / (cell.volume * AVOGADRO),
    chargesGuessed: !given && !listed && known !== null,
    citation: file.citation,
    cod: file.cod,
  };
}

/** The places that symmetry takes a position to, each once. */
export function copiesOf(cell: Cell, position: Vec3, operations: readonly Operation[]): Vec3[] {
  const copies: { at: Vec3; sum: Vec3; n: number }[] = [];
  for (const operation of operations) {
    const made = wrapAll(apply(operation, position));
    const same = copies.find(({ at }) => cell.distance(at, made) < SAME);
    if (!same) {
      copies.push({ at: made, sum: made, n: 1 });
      continue;
    }
    // An atom beside a mirror or an axis belongs on it: take the middle of the copies.
    const d = subtract(made, same.at);
    const step: Vec3 = [Math.round(d[0]), Math.round(d[1]), Math.round(d[2])];
    same.sum = add(same.sum, subtract(made, step));
    same.n++;
  }
  return copies.map(({ sum, n }) => wrapAll(scale(sum, 1 / n)));
}

interface MergedSite {
  readonly label: string;
  readonly occupants: readonly Occupant[];
  readonly position: Vec3;
  readonly copies: readonly Vec3[];
  readonly displacement: Displacement | undefined;
}

function mergeSites(
  cell: Cell,
  listed: readonly CifSite[],
  operations: readonly Operation[],
): MergedSite[] {
  const merged: (MergedSite & { occupants: Occupant[] })[] = [];
  for (const { label, element, charge, occupancy, position, displacement } of listed) {
    const same = merged.find(({ copies }) =>
      copies.some((copy) => cell.distance(copy, position) < SAME),
    );
    if (!same) {
      const copies = copiesOf(cell, position, operations);
      const occupants = [{ element, charge, occupancy }];
      merged.push({ label, occupants, position, copies, displacement });
      continue;
    }
    const total = same.occupants.reduce((sum, one) => sum + one.occupancy, 0);
    // The same atom listed twice, as in files that write out the whole cell.
    if (total + occupancy > 1.02) continue;
    const twin = same.occupants.findIndex((one) => one.element === element);
    if (twin >= 0) {
      same.occupants[twin] = {
        ...same.occupants[twin]!,
        occupancy: same.occupants[twin]!.occupancy + occupancy,
      };
    } else same.occupants.push({ element, charge, occupancy });
  }
  return merged;
}

function contentsOf(sites: readonly Site[]): Map<string, number> {
  const contents = new Map<string, number>();
  for (const { occupants, multiplicity } of sites) {
    for (const { element, occupancy } of occupants) {
      contents.set(element, (contents.get(element) ?? 0) + occupancy * multiplicity);
    }
  }
  return contents;
}

const isUnit = (contents: ReadonlyMap<string, number>, z: number) =>
  [...contents.values()].every((n) => n / z > 0.005);

/** The largest number of units that the cell divides into with whole numbers of atoms in each. */
function largestUnit(contents: ReadonlyMap<string, number>): number {
  const counts = [...contents.values()];
  const most = Math.max(1, Math.round(Math.min(...counts)));
  for (let z = most; z > 1; z--) {
    if (counts.every((n) => Math.abs(n / z - Math.round(n / z)) < 0.02)) return z;
  }
  return 1;
}

function orderFormula(contents: ReadonlyMap<string, number>, z: number): [string, number][] {
  const parts = [...contents].map(([symbol, n]): [string, number] => {
    const each = n / z;
    return [symbol, Math.abs(each - Math.round(each)) < 0.02 ? Math.round(each) : each];
  });
  const organic = contents.has('C') && contents.has('H');
  const rank = (symbol: string) =>
    organic ? (symbol === 'C' ? -2 : symbol === 'H' ? -1 : 0) : elementOf(symbol).electronegativity;
  return parts.sort(([p], [q]) => rank(p) - rank(q) || p.localeCompare(q));
}

/**
 * Charges that add up to nothing, from those that the elements usually have. Null for metals and
 * other elements on their own, and when no combination fits.
 */
export function guessCharges(
  sites: readonly { readonly occupants: readonly Occupant[]; readonly copies: readonly Vec3[] }[],
): Readonly<Record<string, number>> | null {
  const counts = new Map<string, number>();
  for (const { occupants, copies } of sites) {
    for (const { element, occupancy } of occupants) {
      counts.set(element, (counts.get(element) ?? 0) + occupancy * copies.length);
    }
  }
  if (counts.size < 2 || (counts.has('C') && counts.has('H'))) return null;
  const elements = [...counts.keys()];
  let best: { charges: Record<string, number>; cost: number } | null = null;
  const search = (i: number, charges: Record<string, number>, sum: number, cost: number) => {
    if (best && cost >= best.cost) return;
    if (i === elements.length) {
      if (Math.abs(sum) < 0.05) best = { charges: { ...charges }, cost };
      return;
    }
    const element = elements[i]!;
    (COMMON_CHARGES[element] ?? []).forEach((charge, rank) =>
      search(
        i + 1,
        { ...charges, [element]: charge },
        sum + charge * counts.get(element)!,
        cost + rank,
      ),
    );
  };
  search(0, {}, 0, 0);
  return (best as { charges: Record<string, number> } | null)?.charges ?? null;
}
