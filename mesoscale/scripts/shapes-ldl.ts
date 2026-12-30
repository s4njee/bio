/**
 * Shapes for the ball of cholesterol and the hand that catches it. All but the medicine share one
 * frame: the origin is the middle of the ball, and up is away from the skin of the cell.
 */
import {
  apply,
  dot,
  frame,
  middle,
  type Motion,
  screwOf,
  sub,
  superpose,
  times,
  unit,
} from './geometry.ts';
import { type Entry, fetchEntry, type P3, type Residue } from './pdb.ts';
import type { Tools } from './shapes-more.ts';

/** The motion from one chain to another of the same protein, by the numbers of their residues. */
function onto(from: readonly Residue[], to: readonly Residue[], off = 0): Motion {
  const places = new Map(to.map((one) => [one.number, one.at]));
  const shared = from.filter(({ number }) => places.has(number + off));
  return superpose(
    shared.map(({ at }) => at),
    shared.map(({ number }) => places.get(number + off)!),
  );
}

/** The middle of the ball that a belt goes around, from how it bends. */
function centreOf(belt: readonly Residue[]): P3 {
  let centre = middle(belt);
  for (let round = 0; round < 2000; round++) {
    const off = belt.map(({ at }) => sub(at, centre));
    const far = off.map((a) => Math.hypot(...a));
    const mean = far.reduce((a, b) => a + b, 0) / far.length;
    const push: P3 = [0, 0, 0];
    off.forEach((a, i) => {
      for (let n = 0; n < 3; n++) push[n]! += (a[n]! * (1 - mean / far[i]!)) / off.length;
    });
    centre = sub(centre, times(push, -0.5));
  }
  return centre;
}

const chain = (entry: Entry, id: string) => entry.residues.filter((one) => one.chain === id);
const numbered = (list: readonly Residue[], off: number) =>
  list.map((one) => ({ ...one, number: one.number + off }));
const between = (list: readonly Residue[], from: number, to: number) =>
  list.filter(({ number }) => number >= from && number <= to);

export const ldlShapes = ({ write, moved }: Tools): Record<string, () => Promise<void>> => ({
  /** Makes `ldlHand`, `ldlHandBent`, `ldlHandOpen` and `pcsk9` as well. */
  ldlBelt: async () => {
    const [ball, held, head, bent, open, tame, whole] = (await Promise.all(
      ['9E9R', '9BDE', '9BD8', '1N7D', '3P5C', '3H42', '1IGT'].map((id) => fetchEntry(id)),
    )) as [Entry, Entry, Entry, Entry, Entry, Entry, Entry];
    const belt = ball.residues;
    // Where the hand is on the ball: its fingers and its palm were measured one by one.
    const fingers = moved(chain(held, 'R'), onto(chain(held, 'A'), belt));
    const palm = moved(chain(head, 'B'), onto(chain(head, 'A'), belt));
    const centre = centreOf(belt.filter(({ number }) => number > 1000));
    const down = sub(middle(palm), centre);
    const own = frame(centre, times(down, -1), sub(middle(fingers), centre));
    const [beltIn, fingersIn, palmIn] = [belt, fingers, palm].map((list) => moved(list, own)) as [
      Residue[],
      Residue[],
      Residue[],
    ];
    write('ldlBelt', '9E9R', beltIn, 2.4, { keep: true, partOf: () => 0 });

    // The entries count without the 21 residues that are cut off, or by a count of their own.
    const folded = numbered(chain(bent, 'A'), 21);
    const foldedIn = moved(folded, onto(folded, palmIn));
    const stretched = numbered(chain(open, 'L'), 275);
    const toPalm = onto(stretched, palmIn);
    const stretchedIn = moved(stretched, toPalm);
    const end = (list: readonly Residue[]) => [...middle(between(list, 705, 714))];
    const spot = (list: readonly Residue[], number: number) => [
      ...middle(between(list, number - 2, number + 2)),
    ];
    write('ldlHand', '9BDE', [...fingersIn, ...palmIn, ...between(foldedIn, 668, 714)], 0.95, {
      keep: true,
      partOf: () => 0,
      marks: { end: end(foldedIn), gap: [...spot(fingersIn, 352), ...spot(palmIn, 400)] },
    });
    write('ldlHandBent', '1N7D', foldedIn, 0.95, {
      keep: true,
      partOf: () => 0,
      marks: { end: end(foldedIn) },
    });
    // The outer fingers are missing where PCSK9 is on, so they are lent by the hand on the ball.
    const last = onto(between(fingersIn, 315, 352), stretchedIn);
    const lent = moved(between(fingersIn, 66, 314), last);
    write('ldlHandOpen', '3P5C', [...lent, ...between(stretchedIn, 315, 714)], 0.95, {
      keep: true,
      partOf: () => 0,
      marks: { end: end(stretchedIn) },
    });

    // PCSK9 keeps the turn that it has on the hand. `seat` is its place there.
    const clings = moved([...chain(open, 'P'), ...chain(open, 'A')], toPalm);
    const seat = middle(clings);
    const free = clings.map((one) => ({ ...one, at: sub(one.at, seat) }));
    // Where it sits on either arm of the antibody, in the frame of the shape `antibody`.
    const mid = middle(whole.residues);
    const body = whole.residues.map((one) => ({ ...one, at: sub(one.at, mid) }));
    const armOf = (light: string, heavy: string): number[] => {
      const from = [...chain(tame, 'L'), ...numbered(chain(tame, 'H'), 1000)];
      const ids = body.filter((one) => one.chain === light);
      const to = [
        ...numbered(ids, 2),
        ...numbered(
          body.filter((one) => one.chain === heavy),
          1000,
        ),
      ];
      const onArm = moved(chain(tame, 'B'), onto(from, to));
      const { r, t } = onto(
        free.filter((one) => one.chain === 'A'),
        onArm,
      );
      const { axis, angle } = screwOf({ r, t });
      return [...t, ...times(axis, Math.sin(angle / 2)), Math.cos(angle / 2)];
    };
    write('pcsk9', '3P5C', free, 1.1, {
      keep: true,
      partOf: () => 0,
      marks: { seat: [...seat], armOne: armOf('A', 'B'), armTwo: armOf('C', 'D') },
    });
    const near = (a: readonly Residue[], b: readonly Residue[]) =>
      a.filter((x) => b.some((y) => Math.hypot(...sub(x.at, y.at)) < 0.4)).length;
    console.log(
      'ldl: residues of PCSK9 inside of the belt, were a ball on the same hand:',
      near(clings, beltIn),
      '; of lent fingers in PCSK9:',
      near(lent, clings),
      '; way of the palm',
      dot(unit(middle(palmIn)), [0, -1, 0]).toFixed(3),
      apply(own, middle(palm)).map((x) => x.toFixed(1)),
    );
  },
});
