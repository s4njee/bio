/**
 * Shapes for four proteins gone wrong. The fibres are kept as single molecules, in a frame whose y
 * runs along the fibre. Turn and rise from one to the next are those that the entries give.
 *
 * Each ball of these is three amino acids in a row, in their order along the chain, so that the scene
 * can lead a loose chain into its fold ball by ball.
 */
import { add, dot, frame, middle, screwOf, sub, superpose, times, unit } from './geometry.ts';
import { type Entry, fetchEntry, type P3, type Residue } from './pdb.ts';
import type { Tools } from './shapes-more.ts';

const IN_A_BALL = 3;

const chainOf = (entry: Entry, id: string) => entry.residues.filter(({ chain }) => chain === id);

/** Gives every few amino acids a chain of their own, so that each group becomes one ball, in order. */
const inOrder = (residues: readonly Residue[], first: number): Residue[] =>
  residues.map((one) => ({
    ...one,
    chain: `ball${Math.floor((one.number - first) / IN_A_BALL)}`,
  }));

/** The axis of a fibre, from two copies of a chain as far apart as the entry has. */
function axisFrom(from: readonly Residue[], to: readonly Residue[]) {
  const { axis, on } = screwOf(
    superpose(
      from.map(({ at }) => at),
      to.map(({ at }) => at),
    ),
  );
  return { axis, on };
}

export const misfoldedShapes = ({ write, moved }: Tools): Record<string, () => Promise<void>> => {
  /** One molecule of a fibre. The origin is on the axis, at its height. */
  const rung = (
    id: string,
    entry: string,
    residues: readonly Residue[],
    { axis, on }: { axis: P3; on: P3 },
    marks: Record<string, number>,
  ) => {
    const up = unit(axis);
    const mid = middle(residues);
    const origin = add(on, times(up, dot(sub(mid, on), up)));
    const list = moved(residues, frame(origin, up, sub(mid, origin)));
    write(id, entry, inOrder(list, residues[0]!.number), 5, {
      keep: true,
      whole: true,
      partOf: () => 0,
      marks,
    });
  };
  return {
    /** Tau, from the brain of someone with Alzheimer’s. Every second molecule is on the other side. */
    tau: async () => {
      const all = await fetchEntry('5O3L');
      // Half a turn apart, so the axis comes out well.
      const axis = axisFrom(chainOf(all, 'A'), chainOf(all, 'J'));
      rung('tau', '5O3L', chainOf(all, 'E'), axis, { turn: 179.4, rise: 0.236 });
    },
    amyloidBeta: async () => {
      const all = await fetchEntry('7Q4B');
      const axis = axisFrom(chainOf(all, 'R'), chainOf(all, 'I'));
      rung('amyloidBeta', '7Q4B', chainOf(all, 'B'), axis, { turn: 178.4, rise: 0.24 });
    },
    synuclein: async () => {
      const all = await fetchEntry('8A9L');
      const chain = all.residues.filter(({ entity, chain: id }) => entity === '1' && id === 'A');
      // The operators of the entry turn about the middle of the map.
      const axis = axisFrom(chain, chainOf(all, 'A-2'));
      rung('synuclein', '8A9L', chain, axis, { turn: 0.86, rise: 0.476 });
    },
    /** The healthy form too: the same groups of three, as far as both have been seen. */
    prion: async () => {
      const all = await fetchEntry('7QIG');
      // Three molecules are too few to find the axis. It runs through the middle of the map, EMD-13989.
      const centre = (384 * 0.1067) / 2;
      const chain = chainOf(all, 'A');
      rung(
        'prion',
        '7QIG',
        chain,
        { axis: [0, 0, 1], on: [centre, centre, 0] },
        { turn: -0.64, rise: 0.482 },
      );
      const healthy = await fetchEntry('1XYX');
      const own = healthy.residues.map((one) => one.number);
      console.log('prion', chain.length, 'healthy', own[0], own.at(-1));
      // 7QIG begins at amino acid 94, and 1XYX at 121.
      const same = healthy.residues
        .map((one) => ({ ...one, number: one.number + 121 - 94 }))
        .filter(({ number }) => number <= chain.length);
      const mid = middle(same);
      // Its loose beginning points down, to where the scene lets it hang.
      const start = same.filter(({ number }) => number < 34);
      write(
        'prionHealthy',
        '1XYX',
        inOrder(moved(same, frame(mid, sub(mid, middle(start)))), 1),
        5,
        { keep: true, whole: true, partOf: () => 0 },
      );
    },
    /**
     * Two haemoglobins, as they lie in both strands of a pair. The strands run along y. The second
     * is half a turn and half a step from the first. The origin is on the axis between both.
     */
    sickleHaemoglobin: async () => {
      const all = await fetchEntry('2HBS', null);
      const [one, other] = ['ABCD', 'EFGH'].map((ids) =>
        all.residues.filter(({ chain }) => ids.includes(chain)),
      ) as [Residue[], Residue[]];
      const between = superpose(
        one.map(({ at }) => at),
        other.map(({ at }) => at),
      );
      const { axis, on } = screwOf(between);
      const mid = middle(one);
      const origin = add(on, times(axis, dot(sub(mid, on), axis)));
      const list = moved(one, frame(origin, axis, sub(mid, origin)));
      const off = middle(list)[0];
      // Its own middle is the origin, as for everything that swims.
      write('sickleHaemoglobin', '2HBS', list, 1.8, {
        partOf: ({ chain }) => ('BD'.includes(chain) ? 1 : 0),
        marks: { off: Math.round(1000 * off) / 1000, repeat: 6.334 },
      });
    },
  };
};
