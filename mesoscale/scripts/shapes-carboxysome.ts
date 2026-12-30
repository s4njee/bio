/**
 * Shapes for the carboxysome. All are of Halothiobacillus neapolitanus. The plates and corners are
 * taken out of a small shell (8YVI), so that how they meet and which side is out was measured.
 */
import {
  add,
  cross,
  dot,
  frame,
  middle,
  screwOf,
  sub,
  superpose,
  times,
  unit,
} from './geometry.ts';
import { type Entry, fetchEntry, type P3, type Residue } from './pdb.ts';
import type { Tools } from './shapes-more.ts';

const long = (a: P3) => Math.hypot(...a);

interface Ring {
  readonly residues: Residue[];
  readonly at: P3;
}

/** The rings of `many` chains of a kind: each chain with those next to it. */
function rings(entry: Entry, kind: RegExp, many: number): Ring[] {
  const chains = new Map<string, Residue[]>();
  for (const one of entry.residues) {
    if (!kind.test(entry.names.get(one.entity) ?? '')) continue;
    chains.set(one.chain, [...(chains.get(one.chain) ?? []), one]);
  }
  const left = new Map([...chains].map(([id, list]) => [id, middle(list)] as const));
  const found: Ring[] = [];
  while (left.size) {
    const group = [[...left.keys()][0]!];
    while (group.length < many) {
      const last = left.get(group.at(-1)!)!;
      const far = (id: string) => long(sub(left.get(id)!, last));
      group.push(
        [...left.keys()].filter((id) => !group.includes(id)).sort((a, b) => far(a) - far(b))[0]!,
      );
    }
    const at = times(
      group.map((id) => left.get(id)!).reduce((a, b) => add(a, b)),
      1 / many,
    );
    group.forEach((id) => left.delete(id));
    found.push({ residues: group.flatMap((id) => chains.get(id)!), at });
  }
  return found;
}

export const carboxysomeShapes = ({
  write,
  moved,
}: Tools): Record<string, () => Promise<void>> => ({
  /** The six-sided plate and the five-sided corner. Up is out of the box, and x points to the next plate. */
  boxPlate: async () => {
    const shell = await fetchEntry('8YVI');
    const centre = middle(shell.residues);
    const [plates, corners] = [rings(shell, /CsoS1/, 6), rings(shell, /CsoS4/, 5)];
    const nearest = (at: P3) =>
      plates
        .filter((one) => long(sub(one.at, at)) > 0.1)
        .sort((a, b) => long(sub(a.at, at)) - long(sub(b.at, at)));
    /** Straight up from a ring, away from the middle of the shell. */
    const upOf = ({ residues, at }: Ring): P3 => {
      const ids = [...new Set(residues.map(({ chain }) => chain))];
      const [a, b] = ids.map((id) => sub(middle(residues.filter(({ chain }) => chain === id)), at));
      const up = unit(cross(a!, b!));
      return dot(up, sub(at, centre)) > 0 ? up : times(up, -1);
    };
    const upright = (ring: Ring) =>
      moved(ring.residues, frame(ring.at, upOf(ring), sub(nearest(ring.at)[0]!.at, ring.at)));
    const [plate, corner] = [plates[0]!, corners[0]!];
    write('boxPlate', '8YVI', upright(plate), 1.05, {
      keep: true,
      partOf: () => 0,
      marks: { apart: Math.round(100 * long(sub(nearest(plate.at)[0]!.at, plate.at))) / 100 },
    });
    // How far the corner stands above the five plates around it.
    const around = nearest(corner.at).slice(0, 5);
    const ring = times(
      around.map(({ at }) => at).reduce((a, b) => add(a, b)),
      1 / 5,
    );
    write('boxCorner', '8YVI', upright(corner), 1.05, {
      keep: true,
      partOf: () => 0,
      marks: { above: Math.round(100 * dot(sub(corner.at, ring), upOf(corner))) / 100 },
    });
  },
  /** Rubisco stands on its four-fold axis, which is the way in which it stacks. */
  boxRubisco: async () => {
    const all = await fetchEntry('7ZBT');
    const large = (one: Residue) => /large/i.test(all.names.get(one.entity) ?? '');
    const chains = [...new Set(all.residues.filter(large).map(({ chain }) => chain))];
    const chain = (id: string) => all.residues.filter((one) => one.chain === id);
    const placed = (id: string, shared: ReadonlySet<number>) =>
      chain(id)
        .filter(({ number }) => shared.has(number))
        .map(({ at }) => at);
    const turns = chains.slice(1).map((id) => {
      const other = new Set(chain(id).map(({ number }) => number));
      const shared = new Set(
        chain(chains[0]!).flatMap(({ number }) => (other.has(number) ? [number] : [])),
      );
      return screwOf(superpose(placed(chains[0]!, shared), placed(id, shared)));
    });
    const quarter = turns.find(({ angle }) => Math.abs(angle - Math.PI / 2) < 0.05)!;
    const mid = middle(all.residues);
    const list = moved(all.residues, frame(mid, quarter.axis));
    const up = list.map(({ at }) => at[1]);
    write('boxRubisco', '7ZBT', list, 3, {
      keep: true,
      partOf: (one) => (large(one) ? 0 : 1),
      marks: { tall: Math.round(100 * (Math.max(...up) - Math.min(...up))) / 100 },
    });
  },
  /** Carbonic anhydrase, six in one. It lies with its three-fold axis up. */
  boxAnhydrase: async () => {
    const all = await fetchEntry('9G4T');
    const chains = [...new Set(all.residues.map(({ chain }) => chain))];
    const chain = (id: string) =>
      all.residues.filter((one) => one.chain === id).map(({ at }) => at);
    const third = chains
      .slice(1)
      .map((id) => screwOf(superpose(chain(chains[0]!), chain(id))))
      .find(({ angle }) => Math.abs(angle - (2 * Math.PI) / 3) < 0.05)!;
    const list = moved(all.residues, frame(middle(all.residues), third.axis));
    const up = list.map(({ at }) => at[1]);
    write('boxAnhydrase', '9G4T', list, 1.8, {
      keep: true,
      partOf: () => 0,
      marks: { tall: Math.round(100 * (Math.max(...up) - Math.min(...up))) / 100 },
    });
  },
});
