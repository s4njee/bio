import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { halfBubble } from './bubbles';
import { Builder, type Built } from './build';
import { type Beads, curveThrough, looseAlong, wander } from './curves';
import { during, mixed, onTheWay, type Pose, wobble } from './film';
import { addLipids, largeLipid, type Spot, spread } from './membrane';
import { inAnimalCell, ribosomeExit } from './places';
import { type Body, skin } from './surface';
import { about, after, between, by, length, minus, plus, type Q, unit, type V3 } from './turns';
import { addVirion, holding, R as VIRION, STALK } from './virus';

/**
 * On the left a cell in an arm, which reads the message of a vaccine and shows what it made. On the
 * right a cell in an airway, some weeks later, when the virus itself comes along.
 */

const SIZE = [354, 212, 72] as const;
const [WIDE, HIGH, DEEP] = SIZE;
/** Everything is cut here, so that drops, bubbles and the virus can be looked into. */
const FRONT = DEEP / 2;
const SKIN = 2.6;
const UP: V3 = [0, 1, 0];
const DOWN: V3 = [0, -1, 0];

/** From the left edge up to here is the cell in the arm; the airway begins at the other. */
const ARM_TO = 38;
const AIRWAY_FROM = 50;
/** Heights of the skins of both cells. Outside is above. */
const ARM = 8;
const AIRWAY = -66;

/** The drop of fat, and the bubble in which the cell took one in. */
const DROP = 30;
const BUBBLE = 40;
const bubbleAt: V3 = [-132, ARM - 52, FRONT];
const heldAt: V3 = plus(bubbleAt, [8.5, -1, 0]);
/** Where drop and bubble have run into each other, and the message gets out. */
const HOLE: V3 = plus(bubbleAt, [BUBBLE, -3, 0]);

/** The folded sac on which ribosomes make what goes to the skin. */
const SAC = 17;
const sacAt: V3 = [-54, -77, 0];
/** The middles of both ribosomes, and where the bubble with new spikes sets off. */
const LANE = FRONT - 14;
const ribosomesAt: readonly V3[] = [
  [-52, -45.5, LANE],
  [-24, -45.5, LANE],
];
/** The small bubble, as it leaves and as it arrives. */
const PARCEL = 19;
const leaves: V3 = [14, -34, FRONT];
const arrives: V3 = [14, ARM - PARCEL - 3, FRONT];

const virusAt: V3 = [(AIRWAY_FROM + WIDE / 2) / 2, 31, FRONT - 1];

/** A drop, cut through its middle: one layer of fat around oil, with strands wound up in it. */
function dropBeads(random: () => number, strands: readonly V3[][]): Beads {
  const beads: Beads = [];
  const many = Math.round((4 * Math.PI * DROP ** 2) / 2.5);
  for (let i = 0; i < many; i++) {
    const z = 1 - (2 * i + 1) / many;
    if (z > 0) continue;
    const s = Math.sqrt(1 - z * z);
    const angle = 2.399963 * i;
    const far = DROP + 0.5 * (random() - 0.5);
    const out: V3 = [s * Math.cos(angle), s * Math.sin(angle), z];
    beads.push([...by(out, far), 0.95, 0]);
    // Here and there a short thread, which keeps drops from sticking together.
    if (random() < 0.05) {
      for (const [x, y, w] of wander(by(out, far + 1), out, 5, random, { step: 0.7, stiff: 0.5 })) {
        if (w < 0.5) beads.push([x, y, w, 0.4, 3]);
      }
    }
  }
  // The oil. Only what can be seen on the cut is there.
  for (const [x, y] of spread(2 * DROP, 2 * DROP, 3.4, random)) {
    if (Math.hypot(x, y) > DROP - 1.6) continue;
    beads.push([x, y, -1.4 - 0.8 * random(), 1.35, 1]);
  }
  for (const strand of strands) {
    for (const [x, y, z] of looseAlong(strand, 0.8, random, 0.5)) beads.push([x, y, z, 0.8, 2]);
  }
  return beads;
}

/** One of two strands that lie wound up in a drop, from its middle outwards. */
function wound(arm: 0 | 1, turns = 2.1): V3[] {
  return curveThrough(
    Array.from({ length: 40 }, (_, i): V3 => {
      const t = i / 39;
      const angle = Math.PI * arm - 2 * Math.PI * turns * (1 - t);
      const far = 5 + 18.5 * t + 1.5 * Math.sin(9 * angle);
      return [far * Math.cos(angle), far * Math.sin(angle), 0.4];
    }),
    1.2,
  );
}

export function vaccine(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const spin = () => about(UP, 2 * Math.PI * random());

  // ── Two cells, by how far a place is from their skins ─────────────────────
  const armSide = (x: number) => ARM_TO - x;
  const airwaySide = (x: number) => x - AIRWAY_FROM;
  const bubble: Body = (x, y, z) => length(minus([x, y, z], bubbleAt)) - BUBBLE;
  const sac: Body = (x, y) => Math.hypot(Math.max(0, sacAt[0] - x), y - sacAt[1]) - SAC;
  const spots: Spot[] = [];
  const put = (spot: Spot) => {
    if (spot.at[2] <= FRONT) spots.push(spot);
  };
  for (const spot of skin(bubble, SIZE, 1.75, random)) {
    if (length(minus(spot.at, HOLE)) > 8) put(spot);
  }
  for (const spot of skin(sac, SIZE, 1.75, random)) if (spot.at[0] < ARM_TO) put(spot);
  const flat = (from: number, to: number, y: number) => {
    for (const [x, z] of spread(to - from, DEEP, 3, random)) {
      put({ at: [x + (from + to) / 2, y, z], normal: UP });
    }
  };
  flat(-WIDE / 2, ARM_TO, ARM);
  flat(AIRWAY_FROM, WIDE / 2, AIRWAY);

  // ── The drops ─────────────────────────────────────────────────────────────
  // Each holds two strands. In the bubble one of them is on its way out.
  builder.addShape('drop', dropBeads(random, [wound(0), wound(1)]));
  builder.addShape('dropOpen', dropBeads(random, [wound(1)]));
  builder.add('drop', heldAt, undefined, { shape: 'dropOpen', solid: false });
  const landed: V3 = [-116, ARM + SKIN + DROP + 1, FRONT];
  const sway = wobble(random, 0.7);
  const dropAt = (t: number): Pose => {
    const pose = onTheWay(
      [
        [0, { at: plus(landed, [52, 34, 0]), size: 0 }],
        [0.02, { at: plus(landed, [48, 31, 0]), size: 1 }],
        [0.14, { at: landed, size: 1 }],
        [0.965, { at: landed, size: 1 }],
        [0.99, { at: landed, size: 0 }],
      ],
      t,
    );
    // It rolls a little, in the plane of the cut.
    return {
      ...pose,
      at: plus(pose.at, by(sway(t), 1 - during(t, 0.08, 0.14))),
      turn: about([0, 0, 1], 0.9 * (1 - during(t, 0, 0.15))),
    };
  };
  builder.act('drop', (t) => [dropAt(t)], { shape: 'drop' });

  // ── The message, on its way from the drop to both ribosomes ───────────────
  const read = ribosomesAt.map((p) => plus(p, [0, 4, 3])) as [V3, V3];
  const way = [
    ...wound(0).map((p) => plus(heldAt, plus(p, [0, 0, 0.6]))),
    ...curveThrough(
      [
        plus(heldAt, [23.5, 0, 1]),
        plus(HOLE, [0, 0, -1]),
        plus(HOLE, [9, -4, -5]),
        plus(read[0], [-13, 1, 1]),
        read[0],
        plus(read[0], [14, 3, 2]),
        read[1],
        plus(read[1], [13, 3, 0]),
        [-7, -22, LANE + 4],
        [-20, -13, LANE],
        [-38, -20, LANE + 5],
        [-52, -12, LANE + 2],
        [-70, -18, LANE + 4],
      ],
      1.2,
    ),
  ];
  const LONG = 118;
  const along = (i: number): V3 => {
    const k = Math.min(way.length - 1, Math.max(0, Math.floor(i)));
    return mixed(way[k]!, way[Math.min(way.length - 1, k + 1)]!, Math.min(1, Math.max(0, i - k)));
  };
  const last = way.length - 1 - LONG;
  const shifts = Array.from({ length: 8 }, () => wobble(random, 0.8));
  /** Where ball `i` of the message is. First it slides out, then the ribosomes pull it along. */
  const message = (i: number, t: number): V3 => {
    const slid = 0.8 * during(t, 0.18, 0.42) + 0.2 * during(t, 0.4, 0.66);
    // Balls next to each other sway alike.
    const x = (i / LONG) * 7;
    const k = Math.min(6, Math.floor(x));
    return plus(along(slid * last + i), mixed(shifts[k]!(t), shifts[k + 1]!(t), x - k));
  };
  /** The film begins again when the strand fades, and fades in where it began. */
  const lives = (t: number) => during(t, 0, 0.03) * (1 - during(t, 0.965, 0.99));
  builder.addShape('letter', [[0, 0, 0, 0.8, 0]]);
  builder.act(
    'message',
    (t) => Array.from({ length: LONG }, (_, i) => ({ at: message(i, t), size: lives(t) })),
    { shape: 'letter', joined: true },
  );

  // ── Ribosomes on the sac, and what they make ──────────────────────────────
  const ribosome = structures.ribosome80!;
  const down = between(ribosomeExit(ribosome), DOWN);
  ribosomesAt.forEach((at, k) => {
    builder.add('ribosome80', at, after(about(UP, 1.1 + 0.8 * k), down), { solid: true });
  });
  const roof = sacAt[1] + SAC;
  const chains = ribosomesAt.map(([x, , z]) =>
    wander([x, roof - 1, z + 4], DOWN, 34, random, {
      step: 1,
      stiff: 0.62,
      inside: ([, y]) => y > sacAt[1] - SAC + 5,
    }),
  );
  builder.addShape('link', [[0, 0, 0, 0.85, 0]]);
  builder.act(
    'nascent',
    (t) =>
      chains.flatMap((chain, k) =>
        chain.map(([x, y, z], i) => {
          const comes = during(
            t,
            0.41 + 0.03 * k + (0.1 * i) / 34,
            0.43 + 0.03 * k + (0.1 * i) / 34,
          );
          return { at: [x, y, z] as V3, size: comes * (1 - during(t, 0.55, 0.57)) };
        }),
      ),
    { shape: 'link', joined: true },
  );

  // ── Spikes. Up is the way out of the cell, so in the sac and in bubbles they point inwards ──
  const shown: Beads = [];
  for (let k = 0; k <= 5; k++) shown.push([0, -2 + (k * (STALK + 2)) / 5, 0, 1.15, 0]);
  const { beads, parts } = structures.vaccineSpike!;
  parts.forEach((part, i) => {
    shown.push([
      beads[4 * i]!,
      beads[4 * i + 1]! + STALK,
      beads[4 * i + 2]!,
      beads[4 * i + 3]!,
      part,
    ]);
  });
  builder.addShape('spikeOnStalk', shown);
  const over = about([0, 0, 1], Math.PI);
  // Some that were made before, in the sac and on the skin.
  builder.add('vaccineSpike', [8, roof, LANE + 4], after(over, spin()), {
    shape: 'spikeOnStalk',
    membrane: true,
  });
  const onSkin: Spot[] = (
    [
      [-74, 16],
      [-48, -14],
      [-40, 22],
      [-14, 4],
      [-164, -16],
      [-24, -26],
    ] as const
  ).map(([x, z]) => ({ at: [x, ARM, z], normal: UP }));
  for (const { at } of onSkin) {
    builder.add('vaccineSpike', at, after(about([random() - 0.5, 0, 0.6], 0.3), spin()), {
      shape: 'spikeOnStalk',
      membrane: true,
      tremble: 0.12,
    });
  }
  // The bubble that brings a new one, cut open like everything else.
  builder.addShape('parcel', halfBubble(PARCEL, random));
  const parcelAt = (t: number): Pose =>
    onTheWay(
      [
        [0.52, { at: leaves, size: 0 }],
        [0.57, { at: leaves, size: 1 }],
        [0.66, { at: arrives, size: 1 }],
        [0.69, { at: plus(arrives, [0, 2, 0]), size: 0 }],
      ],
      t,
    );
  builder.act('parcel', (t) => [parcelAt(t)], { shape: 'parcel', joined: true });
  const turning = spin();
  const newAt = (t: number): Pose => {
    const { at, size = 1 } = parcelAt(t);
    const out = during(t, 0.67, 0.71);
    // In the bubble it hangs from the top. When the bubble opens, that side is turned outwards.
    return out > 0
      ? {
          at: [arrives[0], ARM, FRONT - 9],
          turn: turning,
          size: out * (1 - during(t, 0.965, 0.99)),
        }
      : { at: plus(at, [0, PARCEL, -8]), turn: after(over, turning), size: 0.95 * size };
  };
  builder.act('vaccineSpike', (t) => [newAt(t)], { shape: 'spikeOnStalk' });

  // ── The virus, and what it wants to hold on to ────────────────────────────
  const { spots: coat, spikes } = addVirion(
    builder,
    virusAt,
    ([, , z]) => z <= 1 && z > 2 - DEEP - 1,
  );
  const receptors: V3[] = [
    [72, AIRWAY, 14],
    [97, AIRWAY, -6],
    [118, AIRWAY, 20],
    [143, AIRWAY, 2],
    [163, AIRWAY, 24],
    [60, AIRWAY, -22],
    [130, AIRWAY, -24],
  ];
  for (const at of receptors) {
    builder.add('receptor', at, spin(), { membrane: true, tremble: 0.08 });
  }

  // Antibodies come from all sides and take hold of the spikes that are in view.
  const seen = spikes.filter(({ foot }) => foot[2] > virusAt[2] - 34);
  const held: { at: V3; turn: Q; way: V3 }[] = [];
  for (const spike of seen) {
    for (let roll = 0; roll < 6.2; roll += 0.7) {
      const pose = holding(structures, spike, roll);
      const isFree =
        pose.at[2] < FRONT + 4 &&
        pose.at[1] < HIGH / 2 + 12 &&
        pose.at[1] > AIRWAY + 19 &&
        pose.at[0] > AIRWAY_FROM - 3 &&
        pose.at[0] < WIDE / 2 + 8 &&
        held.every((one) => length(minus(one.at, pose.at)) > 11);
      if (!isFree) continue;
      held.push({ ...pose, way: spike.way });
      break;
    }
  }
  const drift = held.map(() => wobble(random, 1.2));
  const holds = held.map(({ at, turn, way: out }, k) => {
    const from = plus(at, plus(by(out, 24 + 8 * random()), [0, 0, 6 * random()]));
    const start = 0.73 + 0.11 * (k / held.length);
    const crooked = after(about(unit([random(), random(), random()]), 1.6), turn);
    return (t: number): Pose => {
      const pose = onTheWay(
        [
          [start, { at: from, turn: crooked, size: 0 }],
          [start + 0.015, { at: from, turn: crooked, size: 1 }],
          [start + 0.07, { at, turn, size: 1 }],
          [0.965, { at, turn, size: 1 }],
          [0.99, { at, turn, size: 0 }],
        ],
        t,
      );
      return {
        ...pose,
        at: plus(pose.at, by(drift[k]!(t), 1 - during(t, start + 0.03, start + 0.07))),
      };
    };
  });
  if (holds.length) builder.act('antibody', (t) => holds.map((one) => one(t)));

  // ── Lipids, when all proteins are in place ────────────────────────────────
  builder.addShape('large', largeLipid(1.04));
  addLipids(builder, spots, { shape: 'large' });
  addLipids(builder, coat, { molecule: 'coat', shape: 'large' });

  // ── What name tags point to ───────────────────────────────────────────────
  const there = ({ at, size = 1 }: Pose, off: V3 = [0, 0, 0]) =>
    size > 0.5 ? plus(at, off) : null;
  builder.point('drop', (t) => there(dropAt(t), [-12, 22, 0]));
  builder.point('held', () => plus(heldAt, [-20, -14, 1]));
  builder.point('message', (t) => (lives(t) > 0.5 ? message(Math.round(0.8 * LONG), t) : null));
  builder.point('ribosome', () => plus(ribosomesAt[0]!, [-6, -3, 11]));
  builder.point('chain', (t) =>
    t > 0.47 && t < 0.56 ? (chains[1]![20]!.slice(0, 3) as unknown as V3) : null,
  );
  builder.point('parcel', (t) => there(parcelAt(t), [-13, 13, 0]));
  builder.point('newSpike', (t) => there(newAt(t), [0, during(t, 0.67, 0.71) > 0 ? 15 : -14, 0]));
  builder.point('oldSpike', () => plus(onSkin[0]!.at, [0, 16, 3]));
  const lowest = spikes
    .filter(({ foot }) => foot[2] > virusAt[2] - 26)
    .reduce((a, b) => (a.way[1] < b.way[1] ? a : b));
  builder.point('virusSpike', () => plus(lowest.foot, by(lowest.way, STALK + 12)));
  builder.point('genome', () => plus(virusAt, [10, 26, -4]));
  builder.point('receptor', () => plus(receptors[2]!, [0, 7, 3]));
  const shownOne = held.reduce(
    (best, { at }, k) => (at[0] - 2 * at[1] > held[best]!.at[0] - 2 * held[best]!.at[1] ? k : best),
    0,
  );
  builder.point('antibody', (t) => there(holds[shownOne]!(t)));

  // ── What swims ────────────────────────────────────────────────────────────
  /** How far a place is from the way of the small bubble. */
  const column = (x: number, y: number, z: number) =>
    Math.hypot(x - leaves[0], Math.max(0, leaves[1] - y), z - leaves[2]) - PARCEL - 3;
  /** The message lies in front, where nothing may hide it. */
  const lane: Room = (x, y, z) => Math.max(-94 - x, x - 0, -64 - y, y - ARM, LANE - 6 - z);
  const cell: Room = (x, y, z) =>
    Math.min(
      armSide(x),
      ARM - SKIN - y,
      bubble(x, y, z) - SKIN,
      sac(x, y, z) - SKIN,
      column(x, y, z),
      lane(x, y, z),
    );
  const airway: Room = (x, y) => Math.min(airwaySide(x), AIRWAY - SKIN - y);
  const inSac: Room = (x, y, z) => Math.min(armSide(x), -sac(x, y, z) - SKIN, LANE - 12 - z);
  const drop: Room = (x, y, z) =>
    Math.hypot(
      Math.max(0, landed[0] - x, x - landed[0] - 52),
      Math.max(0, landed[1] - y),
      z - FRONT,
    ) -
    DROP -
    2;
  const outside: Room = (x, y, z) => Math.min(armSide(x), y - ARM - SKIN, drop(x, y, z));
  const fluid: Room = (x, y, z) =>
    Math.min(airwaySide(x), y - AIRWAY - SKIN, length(minus([x, y, z], virusAt)) - VIRION - SKIN);
  return builder.finish([
    inAnimalCell(cell),
    inAnimalCell(airway),
    { room: inSac, usual: 0.05, known: [], rest: [['hsp90', 1]], stays: true },
    { room: outside, usual: 0, known: [['albumin', 60_000]], rest: [], stays: true },
    {
      room: fluid,
      usual: 0,
      known: [
        ['lysozyme', 40_000],
        ['albumin', 4000],
      ],
      rest: [],
      stays: true,
    },
  ]);
}
