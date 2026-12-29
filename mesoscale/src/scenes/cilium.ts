import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import { addLipids, largeLipid, type Spot, spread } from './membrane';
import { about, after, type Q, toAxes, type V3 } from './turns';

/** The motors reach 116 nm out. The skin lies a little further. */
const SKIN = 123;
/** From the middle of a membrane of large lipids to where swimmers stop. */
const HALF = 2.6;
const UP: V3 = [0, 1, 0];

/** A hair of the airway, cut across: nine double tubes around two single ones. */
export function cilium(structures: Structures, seed: number): Built {
  const [w, h, d] = [310, 310, 200] as const;
  const builder = new Builder(structures, [w, h, d], [false, false, false], seed);
  const { random } = builder;
  // Up, in the shapes, is along the hair. It comes towards you.
  const along: Q = toAxes([1, 0, 0], [0, 0, 1]);
  const { repeat } = structures.doublet!.marks as Record<'repeat', number>;
  const short = (structures.centralPair!.marks as Record<'repeat', number>).repeat;

  for (let k = 0; k < 9; k++) {
    const turn = after(along, about(UP, (2 * Math.PI * k) / 9));
    for (const z of [-repeat / 2, repeat / 2]) {
      for (const id of ['doublet', 'filling', 'outerArm', 'innerArm', 'spoke', 'tie']) {
        builder.add(id, [0, 0, z], turn);
      }
    }
  }
  for (let k = 0; k < 6; k++) {
    const z = (k - 2.5) * short;
    builder.add('centralPair', [0, 0, z], along);
    builder.add('pairArms', [0, 0, z], along);
  }

  // The skin is cut further back, so that the tubes stick out of it.
  const back = -d / 2;
  const front = 14;
  builder.addShape('hairLipid', largeLipid(1.12));
  const spots = function* (): Generator<Spot> {
    for (const [s, z] of spread(2 * Math.PI * SKIN, front - back, 1.8, random)) {
      const normal: V3 = [Math.cos(s / SKIN), Math.sin(s / SKIN), 0];
      yield {
        at: [normal[0] * SKIN, normal[1] * SKIN, z + (front + back) / 2],
        normal,
      };
    }
  };
  addLipids(builder, spots(), { molecule: 'hairSkin', shape: 'hairLipid' });

  return builder.finish([
    {
      room: (x, y) => Math.hypot(x, y) - SKIN - HALF,
      usual: 0.002,
      known: [
        ['lysozyme', 40_000],
        ['albumin', 4000],
        ['antibody', 1200],
      ],
      rest: [['albumin', 1]],
    },
  ]);
}
