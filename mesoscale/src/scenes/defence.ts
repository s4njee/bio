import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { fromLine, halfBubble } from './bubbles';
import { Builder, type Built } from './build';
import type { Beads } from './curves';
import { during, mixed, onTheWay, type Pose, wobble } from './film';
import { addLipids, largeLipid, type Spot, spread } from './membrane';
import { inAnimalCell, ribosomeExit } from './places';
import { ballsAt, restOn } from './rest';
import { type Body, clearOf, skin, some } from './surface';
import { about, after, between, by, length, minus, plus, type Q, turned, type V3 } from './turns';

/**
 * How a defence is learned. Below, from left to right: a dendritic cell, a B cell, and a plasma
 * cell, which is what such a B cell turns into. Above the first two lies a helper T cell.
 */

const SIZE = [272, 172, 72] as const;
const [WIDE, , DEEP] = SIZE;
/** Everything is cut here, to look into bubbles. */
const FRONT = DEEP / 2;
const SKIN = 2.6;
const UP: V3 = [0, 1, 0];
const DOWN: V3 = [0, -1, 0];
const OVER_Z: Q = about([0, 0, 1], Math.PI);

/** From where to where each cell goes. */
const SENTINEL = [-WIDE / 2, -50] as const;
const LEARNER = [-42, 48] as const;
const FACTORY = [58, WIDE / 2] as const;
/** The skins of the cells below, and of the T cell: as far apart as what they hold on with is long. */
const LOW = 6;
const HIGH = LOW + 17;
/** Where the T cell ends, and how round its corner is. */
const T_END = 10;
const T_ROUND = 20;

/** What the film follows is this near to the front. */
const LANE = FRONT - 11;

/** The bubbles in which spikes are cut up. */
const LARGE = 29;
const SMALL = 21;
const largeAt: V3 = [-98, -47, FRONT];
const smallAt: V3 = [22, -50, FRONT];
/** The bubbles that bring pieces to the skin, and antibodies. */
const PARCEL = 13;
const CRATE = 18;

/** The folded sac in which antibodies are made. */
const SAC = 15;
const sacAt: V3 = [84, -66, 0];

export function defence(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const spin = () => about(UP, 2 * Math.PI * random());
  const fades = (t: number) => 1 - during(t, 0.965, 0.99);

  // ── Skins ─────────────────────────────────────────────────────────────────
  const large: Body = (x, y, z) => length(minus([x, y, z], largeAt)) - LARGE;
  const small: Body = (x, y, z) => length(minus([x, y, z], smallAt)) - SMALL;
  const sac: Body = (x, y) => Math.hypot(Math.max(0, sacAt[0] - x), y - sacAt[1]) - SAC;
  /** The T cell: negative inside. */
  const helper: Body = (x, y) => {
    const [across, down] = [x - (T_END - T_ROUND), HIGH + T_ROUND - y];
    return (
      Math.hypot(Math.max(0, across), Math.max(0, down)) +
      Math.min(0, Math.max(across, down)) -
      T_ROUND
    );
  };
  const spots: Spot[] = [];
  const largeSpots = skin(large, SIZE, 1.75, random);
  const smallSpots = skin(small, SIZE, 1.75, random);
  for (const list of [largeSpots, smallSpots, skin(sac, SIZE, 1.75, random)]) {
    spots.push(...list.filter(({ at }) => at[2] <= FRONT));
  }
  spots.push(...skin(helper, SIZE, 1.75, random));
  for (const [from, to] of [SENTINEL, LEARNER, FACTORY]) {
    for (const [x, z] of spread(to - from, DEEP, 3, random)) {
      spots.push({ at: [x + (from + to) / 2, LOW, z], normal: UP });
    }
  }

  // ── Shapes with the parts that no structure holds ─────────────────────────
  /** The piece in a holder is drawn thicker than it is, so that it can be seen. */
  const thick = (beads: Beads): Beads =>
    beads.map(([x, y, z, r, part]) => [x, y, z, part === 1 ? 1.4 * r : r, part]);
  const beadsOf = (id: string): Beads => {
    const { beads, parts } = structures[id]!;
    return Array.from(parts, (part, i) => [
      beads[4 * i]!,
      beads[4 * i + 1]!,
      beads[4 * i + 2]!,
      beads[4 * i + 3]!,
      part,
    ]);
  };
  const rod = (from: V3, to: V3, radius: number, part: number): Beads => {
    const many = Math.ceil(length(minus(to, from)) / 0.7);
    return Array.from({ length: many + 1 }, (_, i) => [...mixed(from, to, i / many), radius, part]);
  };
  const mark = (id: string, name: string) => structures[id]!.marks[name] as unknown as V3;
  /** Upright in its own cell, with its middle of the membrane at the origin. */
  const FEET = 2.4;
  const upright: Beads = [
    ...thick(beadsOf('holder')).map(([x, y, z, r, part]): Beads[number] => [
      x,
      y + FEET,
      z,
      r,
      part,
    ]),
    ...['a', 'b'].flatMap((name) => {
      const [x, y, z] = mark('holder', name);
      return rod([x, y + FEET, z], [0.7 * x, -1.8, z], 0.55, 0);
    }),
  ];
  builder.addShape('holderFull', upright);
  builder.addShape(
    'holderEmpty',
    upright.filter(([, , , , part]) => part === 0),
  );
  // In the frame of the T cell’s receptor, whose own skin is at 0 and the other one at 17.
  const across = HIGH - LOW;
  builder.addShape('holderHeldUp', [
    ...thick(beadsOf('holderHeld')),
    ...['a', 'b'].flatMap((name) => {
      const p = mark('holderHeld', name);
      return rod(p, [p[0], across + 1.8, p[2]], 0.55, 0);
    }),
  ]);
  const foot = mark('secondHand', 'foot');
  builder.addShape('secondHandUp', [
    ...beadsOf('secondHand'),
    ...rod(foot, [foot[0], -1.8, foot[2]], 0.55, 0),
  ]);
  // The go-ahead: the word belongs to the T cell above, the ear to the B cell below.
  const EAR = 8;
  const starts = mark('goAhead', 'starts');
  const ends = structures.goAhead!.marks.ends as readonly number[];
  builder.addShape('word', [
    ...beadsOf('goAhead').filter(([, , , , part]) => part === 0),
    ...rod(starts, [0, across - EAR + 1.8, 0], 0.75, 0),
  ]);
  builder.addShape('ear', [
    ...beadsOf('goAhead').filter(([, , , , part]) => part === 1),
    ...Array.from({ length: ends.length / 3 }, (_, k) => {
      const p = ends.slice(3 * k, 3 * k + 3) as unknown as V3;
      return rod(p, [p[0], -EAR - 1.8, p[2]], 0.55, 1);
    }).flat(),
  ]);

  // ── The large bubble: spikes are cut to pieces ────────────────────────────
  const cutAt: readonly { at: V3; turn: Q }[] = [
    { at: plus(largeAt, [-9, -12, -9]), turn: about([0.1, 0.2, 1], -0.5) },
    { at: plus(largeAt, [9, 2, -12]), turn: about([0.2, 0.1, 1], 0.9) },
  ];
  for (const part of [0, 1]) builder.addShape(`bit${part}`, [[0, 0, 0, 1, part]]);
  const spike = structures.vaccineSpike!;
  /** A place inside of a bubble, a little behind the cut. */
  const within = (centre: V3, radius: number): V3 => {
    for (;;) {
      const p: V3 = [2 * random() - 1, 2 * random() - 1, -random()];
      if (Math.hypot(...p) < 1) return plus(centre, plus(by(p, radius), [0, 0, -1]));
    }
  };
  for (const part of [0, 1]) {
    const bits = cutAt.flatMap(({ at, turn }, k) =>
      ballsAt(spike, at, turn).flatMap(([p, r], i) => {
        if (spike.parts[i] !== part) return [];
        const to = within(largeAt, LARGE - 6);
        const when = 0.05 + 0.03 * k + 0.06 * random();
        const sway = wobble(random, 0.5);
        // Most bits are lost, or cut on until nothing is left. A few stay.
        const stays = random() < 0.35 ? 0.8 : 0;
        return [{ p, r, to, when, sway, stays }];
      }),
    );
    builder.act(
      'vaccineSpike',
      (t) =>
        bits.map(({ p, r, to, when, sway, stays }) => {
          const away = during(t, when, when + 0.09);
          return {
            at: plus(mixed(p, to, away), by(sway(t), away)),
            size: r * during(t, 0, 0.025) * fades(t) * (1 - away * (1 - stays)),
          };
        }),
      { shape: `bit${part}` },
    );
  }
  const cutters = cutAt.flatMap(({ at }) =>
    [0, 1, 2].map((k) => ({
      home: plus(at, by([Math.cos(2.1 * k + 1), Math.sin(2.1 * k + 1), 0.15], 8 + 2 * k)),
      sway: wobble(random, 1.6),
      way: spin(),
    })),
  );
  const cutterAt = (k: number, t: number): V3 => {
    const { home, sway } = cutters[k]!;
    const p = minus(plus(home, sway(t)), largeAt);
    // Never into the skin of the bubble.
    const far = Math.hypot(...p);
    return plus(largeAt, by(p, Math.min(1, (LARGE - 5.5) / far)));
  };
  builder.act('cathepsin', (t) =>
    cutters.map(({ way }, k) => ({ at: cutterAt(k, t), turn: after(about(UP, 6.283 * t), way) })),
  );

  /** Holders in the skin of a bubble point into it. */
  const inBubble = (list: readonly Spot[], centre: V3, many: number) =>
    some(
      list.filter(({ at }) => at[2] < FRONT - 3 && at[2] > centre[2] - 17),
      many,
      random,
      (spot, chosen) => clearOf(spot, chosen, 13),
    ).map(({ at, normal }) => ({ at, turn: after(between(UP, by(normal, -1)), spin()) }));
  const waiting = inBubble(largeSpots, largeAt, 6);
  const filled = (t: number, k: number) => during(t, 0.13 + 0.01 * k, 0.15 + 0.01 * k) * fades(t);
  builder.act(
    'holder',
    (t) => waiting.map((one, k) => ({ ...one, size: filled(t, k) > 0.5 ? 0 : 1 })),
    {
      shape: 'holderEmpty',
    },
  );
  builder.act(
    'holder',
    (t) => waiting.map((one, k) => ({ ...one, size: filled(t, k) > 0.5 ? 1 : 0 })),
    {
      shape: 'holderFull',
    },
  );
  // The B cell has cut up what it took in before. The film shows that only for the first cell.
  for (const { at, turn } of inBubble(smallSpots, smallAt, 4)) {
    builder.add('holder', at, turn, { shape: 'holderFull', membrane: true });
  }
  for (let i = 0; i < 26; i++) {
    builder.add('vaccineSpike', within(smallAt, SMALL - 5), undefined, {
      shape: random() < 0.4 ? 'bit1' : 'bit0',
      tremble: 0.4,
      solid: false,
    });
  }

  // ── Holding on: a piece in its holder, and the receptor of the T cell ─────
  /** From the skin of the T cell down. Its second hand is to the left. */
  const hang = after(OVER_Z, about(UP, -Math.PI / 2));
  builder.addShape('parcel', halfBubble(PARCEL, random));
  /** A small bubble brings a holder with its piece to the skin, and the T cell takes hold of it. */
  const show = (x: number, from: V3, begin: number, end: number, slide: number) => {
    const under: V3 = [x, LOW - PARCEL - 3, FRONT];
    const carried = (t: number): Pose =>
      onTheWay(
        [
          [begin, { at: from, size: 0 }],
          [begin + 0.02, { at: from, size: 1 }],
          [end, { at: under, size: 1 }],
          [end + 0.02, { at: plus(under, [0, 2, 0]), size: 0 }],
        ],
        t,
      );
    const out = (t: number) => during(t, end + 0.005, end + 0.03);
    const hanging = after(OVER_Z, spin());
    builder.act('parcel', (t) => [carried(t)], { shape: 'parcel', joined: true });
    builder.act(
      'holder',
      (t) => {
        const { at, size = 1 } = carried(t);
        return [{ at: plus(at, [0, PARCEL, -7]), turn: hanging, size: out(t) > 0 ? 0 : size }];
      },
      { shape: 'holderFull' },
    );
    const at: V3 = [x, HIGH, LANE];
    builder.act('holder', (t) => [{ at, turn: hang, size: out(t) * fades(t) }], {
      shape: 'holderHeldUp',
    });
    const arrive = (t: number): V3 =>
      plus(at, [slide * (1 - during(t, end + 0.03, end + 0.09)), 0, 0]);
    const comes = (t: number) => [
      { at: arrive(t), turn: hang, size: during(t, 0, 0.02) * fades(t) },
    ];
    builder.act('tReceptor', comes);
    builder.act('secondHand', comes, { shape: 'secondHandUp' });
    const piece = plus(at, turned(hang, middleOf(beadsOf('holderHeld').filter((b) => b[4] === 1))));
    return {
      carried,
      piece: (t: number) => (out(t) > 0.5 && fades(t) > 0.5 ? piece : null),
      receptor: (t: number) => plus(arrive(t), [3, -4, 0]),
    };
  };
  const LEAVES: V3 = [-63, -30, FRONT];
  const SETS_OFF: V3 = [-19, -36, FRONT];
  const first = show(-66, LEAVES, 0.21, 0.31, 22);
  const second = show(-29, SETS_OFF, 0.565, 0.635, -13);
  // Others, that were there before, farther back.
  for (const [x, z] of [
    [-90, -8],
    [-117, 6],
    [-24, -20],
  ] as const) {
    const at: V3 = [x, HIGH, z];
    builder.add('holder', at, hang, { shape: 'holderHeldUp', membrane: true });
    builder.add('tReceptor', at, hang, { membrane: true });
    builder.add('secondHand', at, hang, { shape: 'secondHandUp', membrane: true });
  }

  // ── The go-ahead ──────────────────────────────────────────────────────────
  const wordAt: V3 = [-13, LOW + EAR, LANE + 1];
  builder.add('goAhead', wordAt, undefined, { shape: 'ear', membrane: true });
  const speaks = (t: number): V3 =>
    plus(wordAt, [-3, 0.2, -26 * (1 - during(t, 0.68, 0.74))]).map((v, i) =>
      i === 0 ? wordAt[0] - 14 * (1 - during(t, 0.68, 0.74)) : v,
    ) as unknown as V3;
  builder.act('goAhead', (t) => [{ at: speaks(t), size: during(t, 0.66, 0.68) * fades(t) }], {
    shape: 'word',
  });

  // ── The B cell takes hold of a whole spike ────────────────────────────────
  const gripsAt: V3 = [31, LOW, LANE - 2];
  const facing = about(UP, 0.35);
  builder.add('bReceptor', gripsAt, facing, { membrane: true, tremble: 0.08 });
  for (const [x, z, turn] of [
    [17, -14, 1],
    [39, -22, 2.6],
    [5, -28, 4],
    [43, 0, 5.2],
  ] as const) {
    builder.add('bReceptor', [x, LOW, z], about(UP, turn), { membrane: true, tremble: 0.08 });
  }
  const tip = plus(gripsAt, turned(facing, mark('bReceptor', 'left')));
  const headDown = after(about([0, 0, 1], Math.PI - 0.3), about(UP, 0.8));
  const caught = restOn(
    spike,
    headDown,
    plus(tip, [2, 45, 0]),
    DOWN,
    ballsAt(structures.bReceptor!, gripsAt, facing),
    0.35,
  );
  const drift = wobble(random, 1.2);
  const whole = (t: number): Pose => {
    const pose = onTheWay(
      [
        [0.4, { at: plus(caught, [18, 38, 4]), size: 0, turn: about([1, 0, 0.4], 2) }],
        [0.42, { at: plus(caught, [17, 36, 4]), size: 1, turn: about([1, 0, 0.4], 2) }],
        [0.52, { at: caught, size: 1, turn: headDown }],
        [0.965, { at: caught, size: 1, turn: headDown }],
        [0.99, { at: caught, size: 0, turn: headDown }],
      ],
      t,
    );
    return { ...pose, at: plus(pose.at, by(drift(t), 1 - during(t, 0.46, 0.52))) };
  };
  builder.act('vaccineSpike', (t) => [whole(t)]);

  // ── The plasma cell pours out antibodies ──────────────────────────────────
  const ribosome = structures.ribosome80!;
  const exit = ribosomeExit(ribosome);
  for (const [x, z] of [
    [84, LANE - 1],
    [76, -10],
    [104, -24],
    [128, -10],
  ] as const) {
    const at: V3 = [x, sacAt[1] + SAC + 14.5, z];
    builder.add('ribosome80', at, after(spin(), between(exit, DOWN)));
  }
  builder.addShape('crate', halfBubble(CRATE, random));
  const packs: V3 = [113, -31, FRONT];
  const opens: V3 = [113, LOW - CRATE - 3, FRONT];
  const crateAt = (t: number): Pose =>
    onTheWay(
      [
        [0.76, { at: packs, size: 0 }],
        [0.785, { at: packs, size: 1 }],
        [0.845, { at: opens, size: 1 }],
        [0.87, { at: plus(opens, [0, 2, 0]), size: 0 }],
      ],
      t,
    );
  builder.act('parcel', (t) => [crateAt(t)], { shape: 'crate', joined: true });
  // A spike far from any cell, for the first of them to find.
  const looseAt: V3 = [80, 56, FRONT - 12];
  const looseTurn = about([0, 0, 1], -0.9);
  const looseWay = turned(looseTurn, UP);
  const arm = structures.antibody!.marks.arm as unknown as V3;
  const holdTurn = after(about(looseWay, 1.2), between(by(arm, 1 / length(arm)), by(looseWay, -1)));
  const holdAt = restOn(
    structures.antibody!,
    holdTurn,
    plus(looseAt, by(looseWay, 45)),
    by(looseWay, -1),
    ballsAt(spike, looseAt, looseTurn),
    0.3,
  );
  builder.add('vaccineSpike', looseAt, looseTurn, { tremble: 0.15 });
  const flights = (
    [
      [-6, 3, -8],
      [6, 5, -8],
      [0, -7, -8],
      [-7, -6, -12],
      [7, -4, -13],
      [0, 4, -14],
    ] as const
  ).map((packed, k) => {
    const [lies, sway] = [after(spin(), about([1, 0, 0], 3 * random())), wobble(random, 1.5)];
    const to: V3 =
      k === 0
        ? holdAt
        : ([
            [126, 60, 20],
            [98, 30, 24],
            [74, 27, 10],
            [128, 28, 14],
            [106, 78, 6],
          ][k - 1]! as unknown as V3);
    const door: V3 = [opens[0] + 0.5 * packed[0], LOW + 8, FRONT + packed[2]];
    const start = 0.852 + 0.004 * k;
    return (t: number): Pose => {
      const crate = crateAt(t);
      if (t < start) return { at: plus(crate.at, packed), turn: lies, size: crate.size! };
      const pose = onTheWay(
        [
          [start, { at: plus(opens, packed), turn: lies }],
          [start + 0.025, { at: door, turn: lies }],
          [start + 0.08, { at: to, turn: k === 0 ? holdTurn : lies }],
        ],
        t,
      );
      const free = k === 0 ? 1 - during(t, start + 0.05, start + 0.08) : 1;
      return {
        ...pose,
        at: plus(pose.at, by(sway(t), free * during(t, start, start + 0.03))),
        size: fades(t),
      };
    };
  });
  builder.act('antibody', (t) => flights.map((one) => one(t)));

  // ── Lipids, when all proteins are in place ────────────────────────────────
  builder.addShape('large', largeLipid(1.04));
  addLipids(builder, spots, { shape: 'large' });

  // ── What name tags point to ───────────────────────────────────────────────
  const there = ({ at, size = 1 }: Pose, off: V3 = [0, 0, 0]) =>
    size > 0.5 ? plus(at, off) : null;
  builder.point('sentinel', () => [-126, LOW - 5, FRONT]);
  builder.point('helper', () => [-46, HIGH + 26, FRONT]);
  builder.point('learner', () => [42, LOW - 8, FRONT]);
  builder.point('factory', () => [128, LOW - 8, FRONT]);
  // The lowest, so that its tag is out of the way.
  builder.point('cutter', (t) => cutterAt(2, t));
  builder.point('holder', (t) => {
    const { at, size = 1 } = first.carried(t);
    return first.piece(t) ?? (size > 0.5 && t < 0.33 ? plus(at, [0, PARCEL - 8, -5]) : null);
  });
  builder.point('tReceptor', (t) => first.receptor(t));
  builder.point('whole', (t) => there(whole(t)));
  builder.point('bReceptor', () => plus(gripsAt, [2, 7, 2]));
  builder.point('shown', (t) => {
    const { at, size = 1 } = second.carried(t);
    return second.piece(t) ?? (size > 0.5 && t < 0.65 ? plus(at, [0, PARCEL - 8, -5]) : null);
  });
  builder.point('word', (t) => (t > 0.67 && fades(t) > 0.5 ? plus(speaks(t), [0, 1, 2]) : null));
  builder.point('antibody', (t) => there(flights[1]!(t)));
  builder.point('held', (t) =>
    t > 0.935 && fades(t) > 0.5 ? plus(looseAt, by(looseWay, 7)) : null,
  );

  // ── What swims ────────────────────────────────────────────────────────────
  const inside =
    ([from, to]: readonly [number, number]): Room =>
    (x, y) =>
      Math.min(x - from, to - x, LOW - SKIN - y);
  const path = (from: V3, to: V3, radius: number): Room => {
    return (x, y, z) => fromLine([x, y, z], from, to) - radius - 2;
  };
  const wayUp = path(LEAVES, [-88, LOW, FRONT], PARCEL);
  const wayUpToo = path(SETS_OFF, [-38, LOW, FRONT], PARCEL);
  const wayOut = path(packs, [opens[0], LOW, FRONT], CRATE);
  const [sentinel, learner, factory] = [inside(SENTINEL), inside(LEARNER), inside(FACTORY)];
  const all =
    (...rooms: Room[]): Room =>
    (x, y, z) => {
      let least = Infinity;
      for (const room of rooms) least = Math.min(least, room(x, y, z));
      return least;
    };
  const off =
    (body: Body): Room =>
    (x, y, z) =>
      body(x, y, z) - SKIN;
  const outside: Room = (x, y, z) =>
    Math.min(
      x - 13,
      y - LOW - SKIN,
      helper(x, y, z) - SKIN,
      // Not where the spike comes down, nor where antibodies fly.
      Math.max(18 - z, Math.abs(x - 41) - 26),
    );
  return builder.finish([
    inAnimalCell(all(sentinel, off(large), wayUp)),
    inAnimalCell(all(learner, off(small), wayUpToo)),
    inAnimalCell(all(factory, off(sac), wayOut)),
    inAnimalCell((x, y, z) => -helper(x, y, z) - SKIN),
    {
      room: all(factory, (x, y, z) => -sac(x, y, z) - SKIN),
      usual: 0,
      known: [
        ['antibody', 90_000],
        ['hsp90', 40_000],
      ],
      rest: [],
      stays: true,
    },
    { room: outside, usual: 0, known: [['albumin', 30_000]], rest: [], stays: true },
  ]);
}

function middleOf(beads: Beads): V3 {
  const sum = beads.reduce((all, [x, y, z]) => plus(all, [x, y, z]), [0, 0, 0] as V3);
  return by(sum, 1 / beads.length);
}
