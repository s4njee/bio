/**
 * Shapes for the apoptosome. One arm is written as pieces that stay stiff while it opens. Where
 * they sit, folded up and in the wheel, is written beside them. The wheel turns about y, with its
 * disc on top, and the first arm points towards +x.
 */
import {
  add,
  apply,
  frame,
  middle,
  type Motion,
  screwOf,
  sub,
  superpose,
  times,
  dot,
} from './geometry.ts';
import { fetchEntry, type P3, type Residue } from './pdb.ts';
import type { Tools } from './shapes-more.ts';

/** Residues of Apaf-1: what grips its neighbours, the arm with the far blade, and the near blade. */
const PIECES = {
  hub: [[105, 365]],
  rod: [
    [366, 604],
    [911, 1248],
  ],
  blade: [[605, 910]],
} as const;
const FIRST_FAR_BLADE = 911;
/** Where one piece hangs on the other. */
const HINGES = { rod: 366, blade: 605 } as const;

const inPiece = (piece: keyof typeof PIECES) => (one: Residue) =>
  PIECES[piece].some(([from, to]) => one.number >= from && one.number <= to);

/** `off` is what one numbering is ahead of the other. */
function onto(from: readonly Residue[], to: readonly Residue[], off = 0): Motion {
  const places = new Map(to.map((one) => [one.number + off, one.at]));
  const shared = from.filter(({ number }) => places.has(number));
  const motion = superpose(
    shared.map(({ at }) => at),
    shared.map(({ number }) => places.get(number)!),
  );
  const errors = shared.map(({ at, number }) =>
    Math.hypot(...sub(apply(motion, at), places.get(number)!)),
  );
  const rms = Math.sqrt(errors.reduce((sum, d) => sum + d * d, 0) / errors.length);
  console.log(`  fits ${shared.length} residues to ${rms.toFixed(2)} nm`);
  return motion;
}

/** x, y, z, w of a turn given by its rows. */
function quaternion({ r }: Motion): number[] {
  const [a, b, c, d, e, f, g, h, i] = r as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const q = [1 + a - e - i, 1 - a + e - i, 1 - a - e + i, 1 + a + e + i];
  const k = q.indexOf(Math.max(...q));
  const rows = [
    [q[0]!, b + d, c + g, h - f],
    [b + d, q[1]!, f + h, c - g],
    [c + g, f + h, q[2]!, d - b],
    [h - f, c - g, d - b, q[3]!],
  ];
  const size = Math.hypot(...rows[k]!);
  return rows[k]!.map((x) => x / size);
}

/** Where a shape that is centred on `from` goes: its middle and its turn. */
const poseOf = (motion: Motion, from: P3): number[] => [
  ...apply(motion, from),
  ...quaternion(motion),
];

/** Ten-thousandths are enough for places in nanometres and for turns. */
const short = (list: readonly number[]) => list.map((x) => Math.round(x * 1e4) / 1e4);

export const apoptosomeShapes = ({ write, moved, only }: Tools) => ({
  apoptosome: async () => {
    const [wheel, folded, card, loose, pair] = await Promise.all([
      fetchEntry('5JUY'),
      fetchEntry('3SFZ'),
      fetchEntry('1Z6T'),
      fetchEntry('1HRC'),
      fetchEntry('1JXQ'),
    ]);
    // Into the frame of the wheel. Its disc is on the side of the caspase-9 chains.
    const body = (chain: string) =>
      only(wheel, chain).filter(({ number }) => number >= PIECES.hub[0][0]);
    const step = screwOf(onto(body('B'), body('C')));
    const all = middle('ABCDEFG'.split('').flatMap(body));
    const origin = add(step.on, times(step.axis, dot(sub(all, step.on), step.axis)));
    const disc = sub(middle(only(wheel, 'O P Q R')), origin);
    const up = times(step.axis, Math.sign(dot(disc, step.axis)));
    const placed = {
      ...wheel,
      residues: moved(wheel.residues, frame(origin, up, sub(middle(body('B')), origin))),
    };
    const arm = only(placed, 'B');

    const part = (piece: keyof typeof PIECES) => arm.filter(inPiece(piece));
    const centre = {
      hub: middle(part('hub')),
      rod: middle(part('rod')),
      blade: middle(part('blade')),
    };
    // The folded one, laid with its hub on that of the open one.
    const closed = moved(
      only(folded, 'A'),
      onto(only(folded, 'A').filter(inPiece('hub')), part('hub')),
    );
    const closedCard = moved(
      card.residues,
      onto(card.residues.filter(inPiece('hub')), part('hub')),
    );
    const folds = (piece: 'rod' | 'blade') => onto(part(piece), closed.filter(inPiece(piece)));
    const hinge = (piece: 'rod' | 'blade') =>
      sub(arm.find(({ number }) => number === HINGES[piece])!.at, centre[piece]);

    // The shape `cytc` is there already. This is where it sits in the first arm.
    const cytc = only(placed, 'HIJKLMN'.split('').join(' '));
    const near = [...'HIJKLMN']
      .map((chain) => cytc.filter((x) => x.chain === chain))
      .sort(
        (a, b) =>
          Math.hypot(...sub(middle(a), centre.blade)) - Math.hypot(...sub(middle(b), centre.blade)),
      )[0]!;

    write('apafHub', '5JUY', part('hub'), 1, {
      partOf: () => 0,
      marks: { open: short(centre.hub) },
    });
    write('apafRod', '5JUY', part('rod'), 1, {
      partOf: ({ number }) => (number >= FIRST_FAR_BLADE ? 1 : 0),
      marks: {
        open: short(centre.rod),
        closed: short(poseOf(folds('rod'), centre.rod)),
        hinge: short(hinge('rod')),
      },
    });
    write('apafBlade', '5JUY', part('blade'), 1, {
      partOf: () => 1,
      marks: {
        open: short(centre.blade),
        cytc: short(poseOf(onto(loose.residues, near, 1), middle(loose.residues))),
        closed: short(poseOf(folds('blade'), centre.blade)),
        hinge: short(hinge('blade')),
      },
    });

    // The small heads: four in the disc. Each says which arm it belongs to.
    const isHead = ({ number }: Residue) => number <= 92;
    const head = arm.filter(isHead);
    const headAt = middle(head);
    const seats = [...'BDEG'].flatMap((chain) => {
      const one = only(placed, chain);
      const at = middle(one.filter(inPiece('hub')));
      const seventh = Math.round((Math.atan2(-at[2], at[0]) * 7) / (2 * Math.PI));
      return [(seventh + 7) % 7, ...poseOf(onto(head, one.filter(isHead)), headAt)];
    });
    write('apafHead', '5JUY', head, 1, {
      partOf: () => 2,
      marks: {
        seats: short(seats),
        closed: short(poseOf(onto(head, closedCard.filter(isHead)), headAt)),
      },
    });
    const starter = only(placed, 'O');
    write('caspase9Head', '5JUY', starter, 1, {
      partOf: () => 1,
      marks: {
        seats: short(
          [...'OPQR'].flatMap((chain) =>
            poseOf(onto(starter, only(placed, chain)), middle(starter)),
          ),
        ),
      },
    });
    // Two halves of the awake starter: the second as seen from the first.
    const [one, two] = [only(pair, 'A'), only(pair, 'B')];
    const at = middle(one);
    const other = poseOf(onto(one, two), at);
    write('caspase9', '1JXQ', one, 1, {
      partOf: () => 0,
      marks: { other: short([...sub(other.slice(0, 3) as P3, at), ...other.slice(3)]) },
    });
  },
});
