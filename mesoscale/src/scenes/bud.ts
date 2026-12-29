import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import type { Beads } from './curves';
import { addLipids, largeLipid, type Spot } from './membrane';
import { inAnimalCell } from './places';
import { type Body, clearOf, merged, remembered, skin, some } from './surface';
import {
  about,
  after,
  between,
  by,
  dot,
  length,
  minus,
  plus,
  type Q,
  STILL,
  turned,
  unit,
  type V3,
} from './turns';

const UP: V3 = [0, 1, 0];
/** From the middle of a membrane of large lipids to where swimmers stop. */
const SKIN = 2.6;
/** Height of the skin of the cell. Outside is above. */
const TOP = 64;
/** Middle of the skin of a bubble: as large as cage and adaptors leave room for. */
const R = 23;
/** The cage from its middle. */
const CAGE = 51;
/** Middle of the skin of the neck, where the spiral holds it. */
const NECK = 5.6;

/** The 60 ways to turn a football onto itself. */
function turnsOfFootball(): Q[] {
  const phi = (1 + Math.sqrt(5)) / 2;
  const makers = [about([0, 1, phi], (2 * Math.PI) / 5), about([1, 1, 1], (2 * Math.PI) / 3)];
  const all: Q[] = [STILL];
  for (let i = 0; i < all.length; i++) {
    for (const maker of makers) {
      const next = after(maker, all[i]!);
      const same = (q: Q) =>
        Math.abs(q[0] * next[0] + q[1] * next[1] + q[2] * next[2] + q[3] * next[3]) > 0.9999;
      if (!all.some(same)) all.push(next);
    }
  }
  return all;
}

/** A piece of the skin sinks into the cell, is pinched off, and travels on in its cage. */
export function bud(structures: Structures, seed: number): Built {
  const size = [340, 190, 190] as const;
  const [w, , d] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;

  const pit: V3 = [-108, TOP - 9, 0];
  const held: V3 = [-10, TOP - 53, 0];
  const free: V3 = [104, -22, -53];
  const from = (c: V3, x: number, y: number, z: number) => Math.hypot(x - c[0], y - c[1], z - c[2]);

  /** The world outside, with all that is still open to it. Negative there. */
  const outside: Body = remembered((x, y, z) => {
    const neckMid = (held[1] + R + TOP) / 2;
    const neck = Math.max(
      Math.hypot(x - held[0], z - held[2]) - NECK,
      Math.abs(y - neckMid) - (TOP - held[1] - R) / 2 - 4,
    );
    const drawn = merged(merged(TOP - y, neck, 13), from(held, x, y, z) - R, 9);
    return merged(drawn, from(pit, x, y, z) - R, 12);
  }, size);

  const open = skin(outside, size, 1.75, random);
  const closed = skin((x, y, z) => from(free, x, y, z) - R, size, 1.75, random);

  // The cages. Where a bubble still hangs on, there is no room for the whole of it.
  const { hub } = structures.triskelion!.marks as { hub: readonly number[] };
  const corner = hub as unknown as V3;
  const all = turnsOfFootball();
  const cage = (c: V3, tilt: Q, highest: number, shown?: V3) => {
    const placed = all
      .map((q) => after(tilt, q))
      .map((q) => ({ q, at: plus(c, turned(q, corner)) }))
      .filter(({ at }) => at[1] < highest);
    const best = shown
      ? placed.reduce((a, b) => (dot(minus(a.at, c), shown) > dot(minus(b.at, c), shown) ? a : b))
      : null;
    for (const one of placed) {
      builder.add(one === best ? 'oneClathrin' : 'clathrin', c, one.q, {
        shape: 'triskelion',
        solid: false,
        tremble: 0.1,
      });
    }
  };
  cage(pit, about([0.3, 1, 0.2], 0.4), TOP - 27);
  cage(held, about([1, 0.2, 0.4], 0.5), TOP - 24);
  cage(free, about([0.2, 1, 0.5], 0.9), Infinity, unit([-0.1, 0.25, 1]));

  // Receptors with their cargo, all with their heads outside, or inside of a bubble.
  const foot: Beads = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 9; i++) foot.push([side * 0.75, -2.4 + i, 0.35 * side, 0.62, 0]);
  }
  const body = structures.ironReceptor!;
  body.parts.forEach((part, i) => {
    foot.push([
      body.beads[4 * i]!,
      body.beads[4 * i + 1]!,
      body.beads[4 * i + 2]!,
      body.beads[4 * i + 3]!,
      part,
    ]);
  });
  builder.addShape('receptorWhole', foot);
  const receptor = ({ at, normal }: Spot) => {
    const turn = after(between(UP, by(normal, -1)), about(UP, 6 * random()));
    builder.add('ironReceptor', at, turn, {
      shape: 'receptorWhole',
      membrane: true,
      tremble: 0.1,
    });
  };
  const inFree = some(closed, 9, random, (spot, chosen) => clearOf(spot, chosen, 17));
  inFree.forEach(receptor);
  const near = (spot: Spot, c: V3) => length(minus(spot.at, c)) < R + 1.5;
  const inHeld = some(
    open.filter((spot) => near(spot, held) && spot.at[1] < held[1] + 12),
    8,
    random,
    (spot, chosen) => clearOf(spot, chosen, 17),
  );
  inHeld.forEach(receptor);
  const inPit = some(
    open.filter((spot) => near(spot, pit) && spot.at[1] < pit[1] - 3),
    5,
    random,
    (spot, chosen) => clearOf(spot, chosen, 17),
  );
  inPit.forEach(receptor);
  const flat = open.filter(
    ({ at }) =>
      at[1] > TOP - 1 &&
      Math.abs(at[0]) < w / 2 - 8 &&
      Math.abs(at[2]) < d / 2 - 8 &&
      Math.hypot(at[0] - pit[0], at[2]) > 40 &&
      Math.hypot(at[0] - held[0], at[2]) > 28,
  );
  const waiting = some(flat, 13, random, (spot, chosen) => clearOf(spot, chosen, 26));
  waiting.forEach(receptor);

  // Adaptors between skin and cage.
  const adaptors = (spots: readonly Spot[], most: number) => {
    const chosen = some(spots, most, random, (spot, list) => clearOf(spot, list, 9.2));
    for (const { at, normal } of chosen) {
      const turn = after(between(UP, normal), about(UP, 6 * random()));
      builder.add('ap2', plus(at, by(normal, 2.05)), turn, { tremble: 0.1 });
    }
  };
  adaptors(closed, 38);
  adaptors(
    open.filter((spot) => near(spot, held) && spot.at[1] < held[1] + 9),
    30,
  );
  adaptors(
    open.filter((spot) => near(spot, pit) && spot.at[1] < pit[1] - 1),
    20,
  );

  // The spiral around the neck.
  const { turn, rise } = structures.dynamin!.marks as { turn: number; rise: number };
  // Each pair gets a middle of its own, so that those in front can be cut away.
  const { beads, parts } = structures.dynamin!;
  const balls = Array.from(parts, (part, i): [number, number, number, number, number] => [
    beads[4 * i]!,
    beads[4 * i + 1]!,
    beads[4 * i + 2]!,
    beads[4 * i + 3]!,
    part,
  ]);
  const own = by(
    balls.reduce<V3>((sum, [x, y, z]) => plus(sum, [x, y, z]), [0, 0, 0]),
    1 / balls.length,
  );
  builder.addShape(
    'dynaminPair',
    balls.map(([x, y, z, r, part]) => [x - own[0], y - own[1], z - own[2], r, part]),
  );
  const PAIRS = 27;
  const middle = (held[1] + R + TOP) / 2 - 1.5;
  for (let k = 0; k < PAIRS; k++) {
    const y = middle + (k - (PAIRS - 1) / 2) * rise;
    const q = about(UP, k * turn);
    builder.add('dynamin', plus([held[0], y, held[2]], turned(q, own)), q, {
      shape: 'dynaminPair',
      tremble: 0.1,
    });
  }

  builder.addShape('budLipid', largeLipid(1.06));
  builder.addShape('closedBudLipid', largeLipid(1.06));
  addLipids(builder, open, { shape: 'budLipid' });
  addLipids(builder, closed, { shape: 'closedBudLipid' });

  return builder.finish([
    {
      ...inAnimalCell((x, y, z) =>
        Math.min(
          outside(x, y, z) - SKIN,
          from(free, x, y, z) - CAGE,
          from(held, x, y, z) - CAGE,
          from(pit, x, y, z) - CAGE,
        ),
      ),
      usual: 0.035,
    },
    {
      room: (_x, y) => y - TOP - SKIN,
      usual: 0.006,
      known: [],
      rest: [
        ['albumin', 3],
        ['transferrin', 1],
      ],
      stays: true,
    },
  ]);
}
