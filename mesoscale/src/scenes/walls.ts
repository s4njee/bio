import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { type Beads, wander } from './curves';
import { addLipids, lipidBeads, type Spot, spread, SURFACE } from './membrane';
import { addSugarCoat, inBacterium } from './places';
import { about, by, plus, turned, unit, type V3 } from './turns';

/**
 * Two kinds of wall: a Gram-negative bacterium on the left and a Gram-positive one on the right,
 * with the cell below and the world outside above. Their inner membranes are at the same height.
 */

/** Width of each half, and what is left free between them. */
const WIDE = 96;
const GAP = 14;
const DEEP = 36;
const HIGH = 122;
export const WALLS_SIZE = [2 * WIDE + 2 * GAP, HIGH, DEEP] as const;
const MIDDLE = (WIDE + GAP) / 2;

/** Middle of the inner membrane of both. */
const INNER = -28;
/** On the left: the net, 14 nm above that, and the outer membrane, as in “The wall of a bacterium”. */
const NET = INNER + 14;
const OUTER = INNER + 23;
/** On the right: 22 nm of space with little in it, then 33 nm of wall, as measured in B. subtilis. */
const WALL_FROM = INNER + SURFACE + 22;
const WALL_THICK = 33;
const LAYERS = 9;

/** Within one half, by its middle. */
const half =
  (middle: number): Room =>
  (x) =>
    WIDE / 2 - Math.abs(x - middle);
const left = half(-MIDDLE);
const right = half(MIDDLE);
const either =
  (a: Room, b: Room): Room =>
  (x, y, z) =>
    Math.max(a(x, y, z), b(x, y, z));

/** One sheet of the net: strands along x, tied to the next strand and to the sheet above. */
export function addSheet(
  net: Beads,
  random: () => number,
  {
    middle,
    wide,
    deep,
    strands,
    heightOf,
    above,
    isFree = () => true,
  }: {
    middle: number;
    wide: number;
    deep: number;
    strands: number;
    heightOf: (x: number, z: number) => number;
    above?: (x: number, z: number) => number;
    /** Whether the net can be here, or something large goes through it. */
    isFree?: (x: number, z: number) => boolean;
  },
): void {
  const apart = deep / strands;
  const first = 2 * Math.PI * random();
  const put = (x: number, y: number, z: number, radius: number, part: number) => {
    if (isFree(x, z)) net.push([x, y, z, radius, part]);
  };
  const zOf = (x: number, j: number) =>
    ((j + 0.5) / strands - 0.5) * deep + 0.8 * Math.sin(x / 5 + first + 2 * (j % strands));
  for (let j = 0; j < strands; j++) {
    let gap = Math.floor(30 * random());
    for (let x = middle - wide / 2; x < middle + wide / 2; x += 0.6) {
      // Strands are short; now and then one ends and the next begins.
      if (--gap < 0 && gap > -4) continue;
      if (gap <= -4) gap = 25 + Math.floor(50 * random());
      const from = zOf(x, j);
      const y = heightOf(x, from);
      put(x, y, from, 0.42, 0);
      const chance = random();
      if (chance < 0.1) {
        const pieces = Math.max(3, Math.round(apart / 0.6));
        const to = zOf(x, j + 1);
        for (let k = 1; k < pieces; k++) {
          const z = from + ((to - from) * k) / pieces;
          put(x, heightOf(x, z), z, 0.3, 1);
        }
      } else if (above && chance < 0.17) {
        const top = above(x, from);
        const pieces = Math.max(3, Math.round((top - y) / 0.6));
        for (let k = 1; k < pieces; k++) put(x, y + ((top - y) * k) / pieces, from, 0.3, 1);
      }
    }
  }
}

export function walls(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, WALLS_SIZE, [false, false, true], seed);
  const { random } = builder;
  const spin = () => about([0, 1, 0], 2 * Math.PI * random());

  // ── What sits in the membranes ────────────────────────────────────────────
  // Every second one stands at the front, where the cut shows it.
  const front = DEEP / 2 - 1.5;
  for (const [x, z] of [
    [-41, front],
    [-28, -9],
    [-12, front],
    [3, -10],
    [17, front],
    [30, -7],
    [41, front],
  ] as const) {
    builder.add('ompf', [x - MIDDLE, OUTER, z], spin(), { membrane: true });
  }
  for (const [x, z] of [
    [-20, 7],
    [24, -8],
  ] as const) {
    builder.add('maltose', [x - MIDDLE, INNER, z], spin(), { membrane: true });
  }
  // The enzymes that build the wall, the same on both sides; penicillins have caught every second.
  const drug = structures.wallBuilder!.marks.drug as V3;
  for (const middle of [-MIDDLE, MIDDLE]) {
    for (const [k, [x, z]] of (
      [
        [-36, -6],
        [-3, 7],
        [9, -7],
        [38, 5],
      ] as const
    ).entries()) {
      const at: V3 = [x + middle, INNER, z];
      const turn = spin();
      builder.add('wallBuilder', at, turn, { membrane: true });
      if (k % 2 === 0) builder.add('ampicillin', plus(at, turned(turn, drug)), turn);
    }
  }

  builder.addShape('lipid', lipidBeads(0.5));
  const skin = function* (middle: number, y: number): Generator<Spot> {
    for (const [x, z] of spread(WIDE, DEEP, 0.95, random)) {
      yield { at: [x + middle, y, z], normal: [0, 1, 0] };
    }
  };
  addLipids(builder, skin(-MIDDLE, OUTER));
  addLipids(builder, skin(-MIDDLE, INNER));
  addLipids(builder, skin(MIDDLE, INNER));
  const coat = function* (): Generator<[number, number]> {
    for (const [x, z] of spread(WIDE, DEEP, 4.2, random)) yield [x - MIDDLE, z];
  };
  addSugarCoat(builder, OUTER, coat());

  // ── The walls themselves ──────────────────────────────────────────────────
  const thin: Beads = [];
  addSheet(thin, random, {
    middle: -MIDDLE,
    wide: WIDE,
    deep: DEEP,
    strands: 9,
    heightOf: (x, z) => NET + 0.8 * Math.sin(x / 9 + z * 0.3) + 0.5 * Math.cos(z * 0.5),
  });
  builder.addOwn('wall', 'thinWall', thin, { tremble: 0.15 });

  const thick: Beads = [];
  // The newest sheets, inside, lie closer together than the old and torn ones outside.
  const heights = Array.from({ length: LAYERS }, (_, k) => {
    const phase = 2 * Math.PI * random();
    const base = WALL_FROM + WALL_THICK * (k / (LAYERS - 1)) ** 1.25;
    const rough = 0.4 + 0.12 * k;
    return (x: number, z: number) =>
      base + rough * Math.sin(x / 7 + phase) + 0.5 * rough * Math.cos((2 * Math.PI * z) / DEEP);
  });
  heights.forEach((heightOf, k) =>
    addSheet(thick, random, {
      middle: MIDDLE,
      wide: WIDE,
      deep: DEEP,
      strands: k < 4 ? 9 : 7,
      heightOf,
      above: heights[k + 1],
    }),
  );
  builder.addOwn('wall', 'thickWall', thick, { tremble: 0.15 });

  // Threads through the wall: most are tied to it, and some are held by the membrane.
  const threads = Array.from({ length: 6 }, (_, k) => {
    const id = `thread${k}`;
    builder.addShape(
      id,
      wander([0, 0, 0], [0, 1, 0], 26 + Math.floor(16 * random()), random, {
        step: 0.6,
        radius: 0.34,
        stiff: 0.72,
        inside: ([, y]) => y > -1,
      }),
    );
    return id;
  });
  const thread = (at: V3) =>
    builder.add('teichoic', at, spin(), {
      shape: threads[Math.floor(threads.length * random())]!,
      joined: true,
      tremble: 0.3,
      solid: false,
    });
  for (const [x, z] of spread(WIDE - 6, DEEP, 20, random)) {
    thread([x + MIDDLE, WALL_FROM + (WALL_THICK - 4) * random(), z]);
  }
  for (const [x, z] of spread(WIDE - 6, DEEP, 110, random)) {
    thread([x + MIDDLE, INNER + SURFACE, z]);
  }

  // Colistin that has found what it sticks to: the lipids of the outer membrane.
  for (const [x, z] of spread(WIDE - 8, DEEP, 230, random)) {
    const tipped = unit(plus([0, 1, 0], by([random() - 0.5, 0, random() - 0.5], 0.8)));
    builder.add(
      'colistin',
      [x - MIDDLE, OUTER + SURFACE + 0.6, z],
      about(tipped, 2 * Math.PI * random()),
      { solid: false },
    );
  }

  // ── What swims ────────────────────────────────────────────────────────────
  const sides = either(left, right);
  const cytoplasm: Room = (x, y, z) => Math.min(sides(x, y, z), INNER - SURFACE - y);
  const between: Room = (x, y, z) =>
    Math.min(left(x, y, z), OUTER - SURFACE - y, y - INNER - SURFACE);
  const outside: Room = (x, y, z) => Math.min(left(x, y, z), y - OUTER - SURFACE);
  /** On the right nothing but the wall is in the way, and that has holes. */
  const above: Room = (x, y, z) => Math.min(right(x, y, z), y - INNER - SURFACE);
  return builder.finish([
    inBacterium(cytoplasm),
    { room: between, usual: 0.04, known: [], rest: [['mbp', 1]], stays: true },
    {
      room: either(outside, above),
      usual: 0,
      known: [
        ['vancomycin', 130_000],
        ['colistin', 60_000],
      ],
      rest: [],
      stays: true,
    },
    // Small enough for the porins, so it is on both sides of the outer membrane.
    {
      room: either(either(outside, between), above),
      usual: 0,
      known: [['ampicillin', 150_000]],
      rest: [],
      stays: true,
    },
  ]);
}
