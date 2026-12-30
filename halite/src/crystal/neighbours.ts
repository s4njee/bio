import { add, distance, type Vec3 } from './cell';
import type { Atom, Crystal, Site } from './crystal';
import { elementOf, isNonmetal } from './elements';

export interface Neighbour {
  /** Which atom of the cell it is a copy of. */
  readonly atom: Atom;
  /** How many cells away that copy is, along a, b and c. */
  readonly shift: Vec3;
  /** In ångströms. */
  readonly distance: number;
}

/** Everything within `radius` of a place in the cell, nearest first. The place itself is left out. */
export function within(
  crystal: Crystal,
  centre: Vec3,
  radius: number,
  wanted: (atom: Atom) => boolean = () => true,
): Neighbour[] {
  const { cell, atoms } = crystal;
  const [u, v, w] = cell.reach(radius);
  const from = cell.toCartesian(centre);
  const found: Neighbour[] = [];
  for (const atom of atoms) {
    if (!wanted(atom)) continue;
    // The copy in the box around the centre, and then as many boxes as the radius asks for.
    const near = atom.position.map((x, i) => Math.round(centre[i]! - x));
    for (let i = near[0]! - u; i <= near[0]! + u; i++)
      for (let j = near[1]! - v; j <= near[1]! + v; j++)
        for (let k = near[2]! - w; k <= near[2]! + w; k++) {
          const shift: Vec3 = [i, j, k];
          const d = distance(from, cell.toCartesian(add(atom.position, shift)));
          if (d <= radius && d > 0.05) found.push({ atom, shift, distance: d });
        }
  }
  return found.sort((p, q) => p.distance - q.distance || p.atom.index - q.atom.index);
}

/** The name of a pair of elements, whichever comes first. */
export const pairOf = (p: string, q: string): string => [p, q].sort().join('-');

/** How far apart a pair may be to count as neighbours, where someone chose that. In ångströms. */
export type Limits = Readonly<Record<string, number>>;

/** Shells are apart when the next atoms are this much further away than the last ones. */
const GAP = 1.1;
/** Neighbours further than this many times the nearest one aren't in the first shell. */
const FARTHEST = 1.7;

const covalentReach = (p: string, q: string) =>
  1.2 * (elementOf(p).covalent + elementOf(q).covalent);

/** Nonmetals that hold on to each other, such as the two sulfurs in pyrite or carbon and oxygen. */
const isCovalent = (p: string, q: string, d: number) =>
  isNonmetal(p) && isNonmetal(q) && d <= covalentReach(p, q);

/** Whether the crystal is made of molecules, or of a covalent net of nonmetals. */
const isMolecular = (crystal: Crystal) =>
  crystal.sites.every(({ occupants }) =>
    occupants.every(({ element, charge }) => isNonmetal(element) && charge === null),
  );

/**
 * The nearest neighbours of each site: its first shell. In a crystal of ions they are of the other
 * charge, and the shell ends at the largest gap between distances. In a metal it ends at the first
 * clear gap, so that body-centred iron has eight. Nonmetals follow their covalent radii.
 */
export class Neighbourhood {
  private readonly shells = new Map<number, readonly Neighbour[]>();

  constructor(
    readonly crystal: Crystal,
    readonly limits: Limits = {},
  ) {}

  /** The neighbours of an atom in the cell. */
  of(atom: Atom): readonly Neighbour[] {
    let shell = this.shells.get(atom.index);
    if (!shell) this.shells.set(atom.index, (shell = this.find(atom)));
    return shell;
  }

  /** The neighbours of one atom of a site; those of the others are the same, seen from elsewhere. */
  ofSite(site: Site): readonly Neighbour[] {
    return this.of(this.crystal.atoms.find((atom) => atom.site === site)!);
  }

  private find(atom: Atom): Neighbour[] {
    const { crystal, limits } = this;
    const { element, charge } = atom.site;
    const limitFor = (other: string) => limits[pairOf(element, other)];
    const far = Math.max(4.5, ...Object.values(limits));
    let candidates: Neighbour[] = [];
    // Atoms in a sparse crystal have to look further for company.
    for (let radius = far; radius < 12 && candidates.length === 0; radius += 2.5) {
      candidates = within(crystal, atom.position, radius);
    }
    const fixed = candidates.filter(({ atom: other, distance: d }) => {
      const limit = limitFor(other.site.element);
      return limit !== undefined && d <= limit;
    });
    const free = candidates.filter(({ atom: other }) => limitFor(other.site.element) === undefined);
    return [...fixed, ...this.firstShell(element, charge, free)].sort(
      (p, q) => p.distance - q.distance || p.atom.index - q.atom.index,
    );
  }

  private firstShell(
    element: string,
    charge: number | null,
    candidates: readonly Neighbour[],
  ): readonly Neighbour[] {
    const covalent = candidates.filter(({ atom, distance: d }) =>
      isCovalent(element, atom.site.element, d),
    );
    if (isMolecular(this.crystal)) return covalent;
    if (!charge) return untilGap(candidates, GAP);
    const ions = candidates.filter(({ atom }) => (atom.site.charge ?? 0) * charge < 0);
    const shell = untilLargestGap(ions);
    // Within a group such as carbonate, each atom also counts what it shares electrons with.
    const extra = covalent.filter(
      (one) => !shell.includes(one) && (one.atom.site.charge ?? 0) * charge > 0,
    );
    return [...shell, ...extra];
  }
}

function untilGap(sorted: readonly Neighbour[], gap: number): readonly Neighbour[] {
  const end = sorted.findIndex(({ distance: d }, i) => i > 0 && d > gap * sorted[i - 1]!.distance);
  return end < 0 ? sorted : sorted.slice(0, end);
}

function untilLargestGap(sorted: readonly Neighbour[]): readonly Neighbour[] {
  if (sorted.length === 0) return [];
  const limit = sorted[0]!.distance * FARTHEST;
  let [end, largest] = [sorted.length, 0];
  for (let i = 1; i <= sorted.length; i++) {
    const last = sorted[i - 1]!.distance;
    if (last > limit) break;
    // Nothing was found further out, so the gap is at least up to the limit.
    const ratio = (sorted[i]?.distance ?? Math.max(limit, last)) / last;
    if (ratio > largest + 1e-6) [end, largest] = [i, ratio];
  }
  return sorted.slice(0, end);
}

/** Neighbours grouped by element, with how many there are and how far they are. */
export function summarize(
  neighbours: readonly Neighbour[],
): { element: string; count: number; nearest: number; farthest: number; mean: number }[] {
  const groups = new Map<string, number[]>();
  for (const { atom, distance: d } of neighbours) {
    const list = groups.get(atom.site.element) ?? [];
    list.push(d);
    groups.set(atom.site.element, list);
  }
  return [...groups].map(([element, all]) => ({
    element,
    count: all.length,
    nearest: Math.min(...all),
    farthest: Math.max(...all),
    mean: all.reduce((sum, d) => sum + d, 0) / all.length,
  }));
}
