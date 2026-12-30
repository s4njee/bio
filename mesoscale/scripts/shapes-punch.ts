/**
 * Shapes for the ring that blood builds in the skin of a bacterium. Its parts are written one by
 * one, each about its own middle, with where they sit in the ring. The ring turns about y, the
 * middle of the membrane is at y = 0, and the first part, C6, points towards +x.
 */
import {
  add,
  apply,
  dot,
  frame,
  middle,
  type Motion,
  screwOf,
  sub,
  superpose,
  times,
} from './geometry.ts';
import { fetchEntry, type P3, type Residue } from './pdb.ts';
import type { Tools } from './shapes-more.ts';

/** The 18 copies of C9, in the order in which they join. */
const NINES = [...'GPHIJKLMNOQRSTUVWX'];
/** The one that is drawn for all of them. */
const MODEL = 'K';
/** From the middle of the C9 parts down to the middle of the membrane. */
const DOWN = 9.8;

/** Laid on each other by residues of the same number and name. */
function onto(from: readonly Residue[], to: readonly Residue[], says = ''): Motion {
  const places = new Map(to.map((one) => [one.number, one]));
  const shared = from.filter(({ number, name }) => places.get(number)?.name === name);
  const motion = superpose(
    shared.map(({ at }) => at),
    shared.map(({ number }) => places.get(number)!.at),
  );
  if (says) {
    const sum = shared.reduce(
      (all, { at, number }) =>
        all + Math.hypot(...sub(apply(motion, at), places.get(number)!.at)) ** 2,
      0,
    );
    console.log(
      `  ${says}: ${shared.length} residues, ${Math.sqrt(sum / shared.length).toFixed(2)} nm`,
    );
  }
  return motion;
}

/** x, y, z, w of a turn given by its rows. */
function quaternion({ r }: Motion): number[] {
  const [a, b, c, d, e, f, g, h, i] = r as number[] & { length: 9 };
  const q = [1 + a! - e! - i!, 1 - a! + e! - i!, 1 - a! - e! + i!, 1 + a! + e! + i!];
  const k = q.indexOf(Math.max(...q));
  const rows = [
    [q[0]!, b! + d!, c! + g!, h! - f!],
    [b! + d!, q[1]!, f! + h!, c! - g!],
    [c! + g!, f! + h!, q[2]!, d! - b!],
    [h! - f!, c! - g!, d! - b!, q[3]!],
  ];
  const size = Math.hypot(...rows[k]!);
  return rows[k]!.map((x) => x / size);
}

/** Where a shape that is centred on `from` goes: its middle and its turn. */
const poseOf = (motion: Motion, from: P3): number[] => [
  ...apply(motion, from),
  ...quaternion(motion),
];
const short = (list: readonly number[]) => list.map((x) => Math.round(x * 1e4) / 1e4);

export const punchShapes = ({
  write,
  moved,
  only,
}: Tools): Record<string, () => Promise<void>> => ({
  mac: async () => {
    const [ring, seed, eight, nine] = await Promise.all(
      ['6H04', '4A5W', '3OJY', '6CXO'].map((id) => fetchEntry(id)),
    );
    const nines = middle(only(ring!, NINES.join(' ')));
    const screw = screwOf(onto(only(ring!, 'K'), only(ring!, 'L')));
    const stalk = dot(sub(middle(only(ring!, 'A')), nines), screw.axis);
    const up = times(screw.axis, Math.sign(stalk));
    const centre = add(screw.on, times(screw.axis, dot(sub(nines, screw.on), screw.axis)));
    const placed = {
      ...ring!,
      residues: moved(
        ring!.residues,
        frame(add(centre, times(up, -DOWN)), up, sub(middle(only(ring!, 'B')), centre)),
      ),
    };
    const chain = (id: string) => only(placed, id);

    const start = only(placed, 'A B');
    write('macSeed', '6H04', start, 1.5, {
      partOf: ({ chain: id }) => (id === 'A' ? 0 : 1),
      marks: { seat: short(middle(start)) },
    });
    write('macSeedLoose', '4A5W', seed!.residues, 1.5, {
      partOf: ({ chain: id }) => (id === 'A' ? 0 : 1),
      marks: {
        seat: short(
          poseOf(onto(only(seed!, 'A'), chain('A'), 'C5b, loose'), middle(seed!.residues)),
        ),
      },
    });
    write('macC7', '6H04', chain('D'), 1.5, {
      partOf: () => 0,
      marks: { seat: short(middle(chain('D'))) },
    });
    // Alpha, beta and the small gamma that sits inside the ring.
    const bound = only(placed, 'C E F');
    write('macC8', '6H04', bound, 1.5, {
      partOf: ({ chain: id }) => (id === 'E' ? 1 : 0),
      marks: { seat: short(middle(bound)) },
    });
    write('macC8Loose', '3OJY', eight!.residues, 1.5, {
      partOf: ({ chain: id }) => (id === 'C' ? 1 : 0),
      marks: {
        seat: short(
          poseOf(onto(only(eight!, 'B'), chain('C'), 'C8 beta, loose'), middle(eight!.residues)),
        ),
      },
    });
    const model = chain(MODEL);
    write('macC9', '6H04', model, 1.5, {
      partOf: () => 0,
      marks: {
        seats: short(
          NINES.flatMap((id) => poseOf(onto(model, chain(id), `C9 ${id}`), middle(model))),
        ),
      },
    });
    write('macC9Loose', '6CXO', nine!.residues, 1.5, {
      partOf: () => 0,
      // Its place before it unfolds, for the one that is drawn.
      marks: {
        seat: short(poseOf(onto(nine!.residues, model, 'C9, loose'), middle(nine!.residues))),
      },
    });
  },
  /** A tag. It holds on to the skin with what is at the origin, and up is away from the skin. */
  c3b: async () => {
    const all = await fetchEntry('5FO7');
    const names = all.residues.map(({ name }) => name);
    const hook = names.findIndex((_, i) => names.slice(i, i + 4).join(' ') === 'GLY CYS GLY GLU');
    const at = all.residues[hook + 1]!.at;
    write('c3b', '5FO7', moved(all.residues, frame(at, sub(middle(all.residues), at))), 1.7, {
      keep: true,
      partOf: () => 0,
    });
  },
  /**
   * One of the six heads of C1, with the foot of an antibody below it. `stem` is where its thread
   * begins, and `foot` is the middle of that antibody’s foot.
   */
  c1Head: async () => {
    const all = await fetchEntry('6FCZ');
    const head = only(all, 'A B C');
    const foot = middle(only(all, 'H K'));
    const at = middle(head);
    const stem = middle(
      ['A', 'B', 'C'].map((id) => only(all, id).toSorted((a, b) => a.number - b.number)[0]!),
    );
    const motion = frame(at, sub(stem, at));
    write('c1Head', '6FCZ', moved(head, motion), 1.3, {
      keep: true,
      partOf: () => 0,
      marks: { stem: short(apply(motion, stem)), foot: short(apply(motion, foot)) },
    });
  },
});
