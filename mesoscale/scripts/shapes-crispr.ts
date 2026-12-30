/**
 * Shapes for CRISPR. The job gets the tools of make-shapes.ts, which runs it.
 */
import { add, apply, cross, dot, type Motion, sub, superpose, times, unit } from './geometry.ts';
import { type Entry, fetchEntry, type P3, type Residue } from './pdb.ts';
import type { Tools } from './shapes-more.ts';

/** One moment of Cas9, and which chains are what. The target strand can be in two pieces. */
interface Moment {
  readonly id: string;
  readonly entry: string;
  readonly protein: string;
  readonly guide: string;
  readonly target?: readonly string[];
  readonly other?: string;
  /** How many letters of the guide have found their partner. */
  readonly paired: number;
}

const MOMENTS: readonly Moment[] = [
  // The first gives the frame for all others.
  {
    id: 'cas9Cut',
    entry: '7Z4J',
    protein: 'B',
    guide: 'A',
    target: ['c', 'C'],
    other: 'D',
    paired: 20,
  },
  { id: 'cas9', entry: '4ZT0', protein: 'A', guide: 'B', paired: 0 },
  {
    id: 'cas9Bent',
    entry: '7S36',
    protein: 'P',
    guide: 'R',
    target: ['T'],
    other: 'N',
    paired: 0,
  },
  {
    id: 'cas9Three',
    entry: '7S38',
    protein: 'P',
    guide: 'R',
    target: ['T'],
    other: 'N',
    paired: 3,
  },
  {
    id: 'cas9Ten',
    entry: '7Z4K',
    protein: 'B',
    guide: 'A',
    target: ['C'],
    other: 'D',
    paired: 10,
  },
  {
    id: 'cas9Checked',
    entry: '7Z4L',
    protein: 'B',
    guide: 'A',
    target: ['C'],
    other: 'D',
    paired: 18,
  },
];

/** The part that stays the same while the rest bends: RuvC, and what holds the password. */
const isStiff = (n: number) => n < 56 || (n > 717 && n < 766) || n > 924;
/** Blade (HNH), the lobe that feels the pairing, and the rest. */
const partOf = ({ number: n }: Residue) => (n > 774 && n < 909 ? 1 : n > 93 && n < 718 ? 2 : 0);
/** In all of these entries the target begins after ten letters of the strand that is read. */
const BEFORE = 10;

/** The way to the viewer, in the frame of the first entry. */
const FRONT: P3 = [0.83, -0.43, 0.35];

type Letters = Map<number, P3>;

export const crisprShapes = ({ write, moved }: Tools): Record<string, () => Promise<void>> => ({
  /**
   * Cas9 at six moments, one laid on the other. The origin is where the target begins, right is the
   * way to the password, and the front is where one looks in at the guide.
   */
  cas9: async () => {
    const entries = await Promise.all(MOMENTS.map(({ entry }) => fetchEntry(entry)));
    const chain = ({ residues }: Entry, id: string) => residues.filter((one) => one.chain === id);
    const stiffOf = (k: number): Letters =>
      new Map(
        chain(entries[k]!, MOMENTS[k]!.protein)
          .filter(({ number }) => isStiff(number))
          .map(({ number, at }) => [number, at]),
      );
    const base = stiffOf(0);

    /** Letters of all strands. The target counts from 1, and the password is −2 to 0. */
    const lettersOf = (k: number) => {
      const { guide, target = [], other } = MOMENTS[k]!;
      const list = chain(entries[k]!, guide).toSorted((a, b) => a.number - b.number);
      const names = list.map(({ name }) => name).join('');
      const holder = list[names.indexOf('GUUUUAGAGC')]!.number;
      const own = other ? chain(entries[k]!, other) : [];
      const last = Math.max(0, ...own.map(({ number }) => number));
      return {
        holder: list.filter(({ number }) => number >= holder),
        guide: new Map(
          list.filter(({ number }) => number < holder).map((x) => [holder - x.number, x.at]),
        ) as Letters,
        // A second piece begins after the cut, three letters into the target.
        target: new Map(
          target.flatMap((id, i) =>
            chain(entries[k]!, id).map((x) => [x.number + (i ? 3 : -BEFORE), x.at] as const),
          ),
        ) as Letters,
        other: new Map(own.map((x) => [last + 1 - x.number - BEFORE, x.at])) as Letters,
      };
    };

    const first = lettersOf(0);
    const pair = (n: number) => times(add(first.target.get(n)!, first.other.get(n)!), 0.5);
    const origin = pair(0);
    const right = sub(pair(-9), pair(-1));
    // From here the pairs are seen from the side, and the blade is in front when it cuts.
    const front = unit(FRONT);
    const x = unit(sub(right, times(front, dot(right, front))));
    const y = cross(front, x);
    const view: Motion = { r: [...x, ...y, ...front], t: [0, 0, 0] };
    const placed: Motion = { r: view.r, t: times(apply(view, origin), -1) };

    MOMENTS.forEach(({ id, entry, protein, paired }, k) => {
      const own = stiffOf(k);
      const shared = [...own.keys()].filter((n) => base.has(n));
      const onto = superpose(
        shared.map((n) => own.get(n)!),
        shared.map((n) => base.get(n)!),
      );
      const lay = (p: P3) => apply(placed, apply(onto, p));
      const off = Math.sqrt(
        shared.reduce((sum, n) => {
          const d = sub(apply(onto, own.get(n)!), base.get(n)!);
          return sum + dot(d, d);
        }, 0) / shared.length,
      );
      console.log(`${id}: laid on ${shared.length} residues, off by ${off.toFixed(2)} nm`);
      const list = chain(entries[k]!, protein).map((one) => ({ ...one, at: lay(one.at) }));
      const { guide, target, other, holder } = lettersOf(k);
      const flat = (letters: Letters) =>
        [...letters]
          .toSorted(([a], [b]) => a - b)
          .flatMap(([n, at]) => [n, ...lay(at).map((v) => Math.round(v * 100) / 100)]);
      write(id, entry, list, 1.5, {
        keep: true,
        partOf,
        marks: { paired, guide: flat(guide), target: flat(target), other: flat(other) },
      });
      // Its fold hardly changes, so one shape does for all moments.
      if (!k) {
        write('guideRna', entry, moved(moved(holder, onto), placed), 0.8, {
          keep: true,
          partOf: () => 0,
        });
      }
    });
  },
  /** What cuts pieces out of a virus and stores them, with such a piece. */
  memoryMaker: async () => {
    const all = await fetchEntry('5DS4');
    write('memoryMaker', '5DS4', all.residues, 1.6, {
      partOf: ({ chain }) => ('GH'.includes(chain) ? 1 : 0),
    });
  },
});
