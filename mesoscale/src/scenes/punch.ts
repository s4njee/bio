import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { type Beads, wander } from './curves';
import { during, mixed, mixedTurn, onTheWay, type Pose, wobble } from './film';
import { addLipids, largeLipid, type Spot, spread, SURFACE } from './membrane';
import { inBacterium } from './places';
import { PUNCH_STEPS } from './punch-steps';
import {
  about,
  after,
  by,
  length,
  minus,
  OVER,
  plus,
  type Q,
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';
import { addSheet } from './walls';

/**
 * Blood above, a bacterium below. In its outer skin, proteins from the blood put rings together,
 * piece by piece. One ring is built whole. Another stands at the front and is cut through its
 * middle, so that one looks into it. Others stay as they are, at other stages.
 */

const SIZE = [260, 170, 100] as const;
const [WIDE, , DEEP] = SIZE;
const FRONT = DEEP / 2;
const UP: V3 = [0, 1, 0];

/** The skins and the net between them, as far apart as in “The wall of a bacterium”. */
const OUTER = -12;
const INNER = OUTER - 23;
const NET = INNER + 14;

/** A ring: where, how far it is turned, and when its parts arrive. */
interface Ring {
  readonly at: V3;
  readonly turn: number;
  readonly seed: number;
  /** When the first C9 goes in, and when the last. */
  readonly first: number;
  readonly last: number;
  readonly cut: boolean;
}
const NINES = 18;
const [, SEED, GROWS, OPEN] = PUNCH_STEPS;
const WHOLE: Ring = {
  at: [-10, OUTER, 17],
  turn: 2.6,
  seed: SEED + 0.05,
  first: GROWS + 0.055,
  last: OPEN - 0.02,
  cut: false,
};
const HALF: Ring = {
  at: [34, OUTER, FRONT],
  turn: 3.05,
  seed: SEED + 0.07,
  first: GROWS + 0.03,
  last: OPEN - 0.05,
  cut: true,
};
const GROWING = [WHOLE, HALF] as const;
/** The others: how many C9 they have, or −1 for one that waits for C8. */
const STANDING: readonly { at: V3; turn: number; nines: number }[] = [
  { at: [18, OUTER, -17], turn: 0.7, nines: 18 },
  { at: [66, OUTER, 8], turn: 4.1, nines: 18 },
  { at: [-30, OUTER, -27], turn: 3.4, nines: 8 },
  { at: [50, OUTER, -32], turn: 1.9, nines: -1 },
];
/** What C1 lands on: six antibodies in a ring. The second bunch is there from the beginning. */
const BUNCHES: readonly V3[] = [
  [-50, OUTER, 20],
  [92, OUTER, -24],
];

export function punch(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const some = (from: number, to: number) => from + (to - from) * random();
  const spin = () => about(UP, 2 * Math.PI * random());
  const anyTurn = () =>
    about(unit([random() - 0.5, random() - 0.5, random() - 0.5]), 2 * Math.PI * random());
  /** Before the film begins again, what has been done is wiped away. */
  const fades = (t: number) => 1 - during(t, 0.955, 0.985);
  const flat = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const mark = (shape: string, name: string) => structures[shape]!.marks[name] as readonly number[];
  const placeOf = (list: readonly number[], from = 0) =>
    list.slice(from, from + 3) as unknown as V3;
  const turnOf = (list: readonly number[], from = 3) => list.slice(from, from + 4) as unknown as Q;

  // ── The rings ─────────────────────────────────────────────────────────────
  const seats = Array.from({ length: NINES }, (_, i) => {
    const list = mark('macC9', 'seats').slice(7 * i, 7 * i + 7);
    return { at: placeOf(list), turn: turnOf(list) };
  });
  const loose = (shape: string): { at: V3; turn: Q } => {
    const list = mark(shape, 'seat');
    return { at: placeOf(list), turn: turnOf(list) };
  };
  const inRing = (ring: { at: V3; turn: number }, seat: { at: V3; turn?: Q }) => {
    const turn = about(UP, ring.turn);
    return {
      at: plus(ring.at, turned(turn, seat.at)),
      turn: seat.turn ? after(turn, seat.turn) : turn,
    };
  };
  const PARTS = [
    { molecule: 'c5b6', shape: 'macSeed' },
    { molecule: 'c7', shape: 'macC7' },
    { molecule: 'c8', shape: 'macC8' },
  ] as const;
  for (const ring of STANDING) {
    for (const { molecule, shape } of PARTS.slice(0, ring.nines < 0 ? 2 : 3)) {
      const { at, turn } = inRing(ring, { at: placeOf(mark(shape, 'seat')) });
      builder.add(molecule, at, turn, { shape, membrane: true, tremble: 0.08 });
    }
    for (const seat of seats.slice(0, Math.max(0, ring.nines))) {
      const { at, turn } = inRing(ring, seat);
      builder.add('c9', at, turn, { shape: 'macC9', membrane: true, tremble: 0.08 });
    }
  }
  const isHere = ({ cut }: Ring, at: V3) => !cut || at[2] < FRONT + 0.5;
  const landsAt = (ring: Ring) => [ring.seed, ring.seed + 0.055, ring.seed + 0.105] as const;
  /** When each C9 goes in. The first one is long in coming, the others follow quickly. */
  const joins = ({ first, last }: Ring, i: number) =>
    i === 0 ? first : first + 0.012 + ((last - first - 0.012) * i) / (NINES - 1);

  /** From the blood to just above its seat. Then it changes its shape and is in the skin. */
  const flight = (to: { at: V3; turn: Q }, when: number, from: V3) => {
    const sway = wobble(random, 1.2);
    const tumbling = anyTurn();
    const above = plus(to.at, [0, 4.5, 0]);
    const near = plus(mixed(from, above, 0.7), [0, 9, 0]);
    return (t: number): Pose => {
      const u = during(t, when - 0.05, when);
      const { at } = onTheWay(
        [
          [when - 0.2, { at: from }],
          [when - 0.055, { at: near }],
          [when, { at: above }],
        ],
        t,
      );
      return {
        at: plus(at, by(sway(t), 1 - 0.9 * u)),
        turn: mixedTurn(tumbling, to.turn, u),
        size: t < when ? during(t, 0, 0.025) : 0,
      };
    };
  };
  const sits =
    (to: { at: V3; turn: Q }, when: number, high = 3.5) =>
    (t: number): Pose => ({
      at: plus(to.at, [0, high * (1 - during(t, when, when + 0.014)), 0]),
      turn: to.turn,
      size: t >= when ? fades(t) : 0,
    });
  const awayFrom = (at: V3, wide: number): V3 => [
    Math.max(-WIDE / 2 + 8, Math.min(WIDE / 2 - 8, at[0] + some(-wide, wide))),
    OUTER + some(38, 74),
    Math.min(FRONT - 8, at[2] + some(-wide, wide / 3)),
  ];

  const LOOSE = ['macSeedLoose', 'macC7', 'macC8Loose'] as const;
  const crew = PARTS.map(({ molecule, shape }, k) => {
    const flights = GROWING.map((ring) => {
      const when = landsAt(ring)[k]!;
      const seat = inRing(ring, { at: placeOf(mark(shape, 'seat')) });
      const before = LOOSE[k] === 'macC7' ? seat : inRing(ring, loose(LOOSE[k]!));
      return { comes: flight(before, when, awayFrom(ring.at, 34)), stays: sits(seat, when) };
    });
    builder.act(molecule, (t) => flights.map(({ comes }) => comes(t)), { shape: LOOSE[k]! });
    builder.act(molecule, (t) => flights.map(({ stays }) => stays(t)), { shape, again: true });
    return flights;
  });
  // A C9 on its own is bent up. Where it sits is known for one, and for the others from that.
  const bent = loose('macC9Loose');
  const model = placeOf(mark('macC9', 'seats'), 7 * 5);
  const nines = GROWING.flatMap((ring) =>
    seats
      .map((seat, i) => ({ seat: inRing(ring, seat), i, own: seat }))
      .filter(({ seat }) => isHere(ring, seat.at))
      .map(({ seat, i, own }) => {
        const before = inRing(ring, {
          at: plus(own.at, turned(own.turn, minus(bent.at, model))),
          turn: after(own.turn, bent.turn),
        });
        const when = joins(ring, i);
        return {
          ring,
          i,
          when,
          comes: flight(before, when, awayFrom(ring.at, 44)),
          stays: sits(seat, when),
        };
      }),
  );
  builder.act('c9', (t) => nines.map(({ comes }) => comes(t)), { shape: 'macC9Loose' });
  builder.act('c9', (t) => nines.map(({ stays }) => stays(t)), { shape: 'macC9', again: true });

  // ── Antibodies hold on, and C1 lands on six of them ───────────────────────
  const arm = placeOf(mark('antibody', 'arm'));
  /** The middle of the foot, in PDB 1IGT. */
  const foot: V3 = [2.14, -0.46, -3.58];
  const stands = toAxes(unit([1, 0.2, 0.1]), unit(minus(foot, arm)));
  const upright = (() => {
    // The turn that brings the way from the arm to the foot up along y.
    const [x, y, z, w] = stands;
    return [-x, -y, -z, w] as unknown as Q;
  })();
  const GRIPS = OUTER + SURFACE + 2.2;
  /** Holds on with one arm at a place. The foot leans towards `lean`. */
  const holding = (at: V3, lean: V3, own: number): { at: V3; turn: Q } => {
    const turn = after(
      toAxes(unit([lean[1], -lean[0], 0.01]), unit(lean)),
      after(about(UP, own), upright),
    );
    return { at: minus(at, turned(turn, arm)), turn };
  };
  const SIXTH = Math.PI / 3;
  const footAt = BUNCHES.map((middle) => {
    let high = 0;
    for (let k = 0; k < 6; k++) {
      const way: V3 = [Math.cos(k * SIXTH), 0, Math.sin(k * SIXTH)];
      const held = holding(
        [middle[0] + 10.5 * way[0], GRIPS, middle[2] + 10.5 * way[2]],
        [-0.42 * way[0], 1, -0.42 * way[2]],
        k * -SIXTH,
      );
      builder.add('antibody', held.at, held.turn, { tremble: 0.1 });
      high += plus(held.at, turned(held.turn, foot))[1] / 6;
    }
    return high;
  });
  const stem = placeOf(mark('c1Head', 'stem'));
  const HEADS_OUT = 7.4;
  const flower: Beads = [];
  for (let k = 0; k < 6; k++) {
    const turn = about(UP, k * SIXTH + 0.3);
    const { beads } = structures.c1Head!;
    for (let i = 0; i < beads.length; i += 4) {
      const at = turned(turn, [beads[i]! + HEADS_OUT, beads[i + 1]!, beads[i + 2]!]);
      flower.push([...at, beads[i + 3]!, 0]);
    }
    // Its thread goes up and in, bends, and joins the others in one bundle.
    for (let i = 0; i <= 34; i++) {
      const up = 21.5 * (i / 34);
      const out = up < 11.5 ? HEADS_OUT + (1.15 - HEADS_OUT) * (up / 11.5) : 1.15;
      flower.push([...turned(turn, [out, stem[1] + up, 0]), 0.62, 1]);
    }
    // The four cutting enzymes lie between the threads. Drawn by hand.
    if (k < 4) {
      const lies = about(UP, k * (Math.PI / 2));
      for (let i = 0; i < 7; i++) {
        flower.push([...turned(lies, [2.1, 3.2 + 0.7 * Math.sin(i), (i - 3) * 1.25]), 1.05, 2]);
      }
    }
  }
  builder.addShape('c1Flower', flower);
  const flowers = BUNCHES.map((at, k): V3 => [at[0], footAt[k]! + 4.6, at[2]]);
  const c1From: V3 = plus(flowers[0]!, [16, 38, -14]);
  const c1Sway = wobble(random, 1);
  const LANDS = 0.075;
  const c1At = (t: number): V3 =>
    plus(
      mixed(c1From, flowers[0]!, during(t, 0.005, LANDS)),
      by(c1Sway(t), 1 - during(t, 0.03, LANDS)),
    );
  builder.act('c1', (t) => [{ at: c1At(t), size: Math.min(during(t, 0, 0.02), fades(t)) }], {
    shape: 'c1Flower',
  });
  builder.add('c1', flowers[1]!, spin(), { shape: 'c1Flower', tremble: 0.1 });

  // ── Places on the skin ────────────────────────────────────────────────────
  const taken: { at: V3; wide: number }[] = [
    ...GROWING.map(({ at }) => ({ at, wide: 14 })),
    ...STANDING.map(({ at }) => ({ at, wide: 14 })),
    ...BUNCHES.map((at) => ({ at, wide: 13 })),
  ];
  const inSight = [WHOLE.at, STANDING[1]!.at];
  /** A place for something so wide, near one of `near` if there are any. */
  const place = (wide: number, tall: boolean, near: readonly V3[] = [], far = 0): V3 | null => {
    for (let n = 0; n < 400; n++) {
      const centre = near[Math.floor(near.length * random())];
      const angle = 2 * Math.PI * random();
      const out = far * Math.sqrt(random());
      const at: V3 = centre
        ? [centre[0] + out * Math.cos(angle), OUTER, centre[2] + out * Math.sin(angle)]
        : [some(-WIDE / 2 + 3, WIDE / 2 - 3), OUTER, some(-FRONT + 3, FRONT - 3)];
      if (Math.abs(at[0]) > WIDE / 2 - 3 || Math.abs(at[2]) > FRONT - 3) continue;
      if (taken.some((one) => flat(one.at, at) < one.wide + wide)) continue;
      // Nothing tall between a ring and the viewer.
      if (tall && inSight.some((ring) => at[2] > ring[2] && Math.abs(at[0] - ring[0]) < 13))
        continue;
      taken.push({ at, wide });
      return at;
    }
    return null;
  };
  const list = (many: number, ...how: Parameters<typeof place>): V3[] =>
    Array.from({ length: many }, () => place(...how)).filter((at) => at !== null);

  // Those that stand alone hold on, but C1 needs several side by side.
  for (const at of list(13, 5, true)) {
    const way = 2 * Math.PI * random();
    const held = holding(
      [at[0], GRIPS, at[2]],
      [0.5 * Math.cos(way), 1, 0.5 * Math.sin(way)],
      6.28 * random(),
    );
    builder.add('antibody', held.at, held.turn, { tremble: 0.12 });
  }

  // ── Tags settle around ────────────────────────────────────────────────────
  const HOOKS = OUTER + SURFACE + 0.6;
  const leaning = () =>
    after(about(unit([random() - 0.5, 0, random() - 0.5]), 0.5 * random()), spin());
  for (const [x, , z] of list(46, 3.6, true, [...STANDING.map(({ at }) => at), BUNCHES[1]!], 40)) {
    builder.add('c3b', [x, HOOKS, z], leaning(), { tremble: 0.12 });
  }
  const tags = list(34, 3.6, true, [BUNCHES[0]!, WHOLE.at, HALF.at], 38).map(([x, , z]) => {
    const to: V3 = [x, HOOKS, z];
    const when = some(LANDS + 0.03, SEED + 0.05);
    const from = plus(to, [some(-22, 22), some(26, 44), some(-18, 6)]);
    const [turn, tumbling, sway] = [leaning(), anyTurn(), wobble(random, 1.2)];
    return (t: number): Pose => {
      const u = during(t, when - 0.075, when);
      return {
        at: plus(mixed(from, to, u), by(sway(t), 1 - u)),
        turn: mixedTurn(tumbling, turn, u),
        size: Math.min(during(t, when - 0.1, when - 0.08), fades(t)),
      };
    };
  });
  builder.act('c3b', (t) => tags.map((one) => one(t)));

  // ── What sits in the skins ────────────────────────────────────────────────
  // Porins may be close to tags, which hold on to anything.
  taken.splice(
    0,
    taken.length,
    ...taken.filter(({ wide }) => wide > 12.5).map((one) => ({ ...one, wide: 9.5 })),
  );
  for (const [x, , z] of list(84, 4.3, false)) {
    builder.add('ompf', [x, OUTER, z], spin(), { membrane: true });
  }
  for (const [x, z] of [
    [-96, 30],
    [-31, 22],
    [16, 33],
    [104, 24],
    [-60, -14],
    [66, -20],
  ] as const) {
    builder.add('synthase', [x, INNER, z], after(spin(), OVER), { membrane: true });
  }
  for (const [x, z] of [
    [-112, 8],
    [-64, 36],
    [-8, 4],
    [44, 34],
    [78, 38],
    [36, -12],
  ] as const) {
    builder.add('maltose', [x, INNER, z], spin(), { membrane: true });
  }

  // ── The skins ─────────────────────────────────────────────────────────────
  builder.addShape('lipid', largeLipid(0.72));
  const AREA = 1.55;
  const spotsAt = (y: number): Spot[] =>
    [...spread(WIDE, DEEP, AREA, random)].map(([x, z]) => ({ at: [x, y, z], normal: UP }));
  /** As far out as the wall of a ring, and as its inside. */
  const [WALL, HOLLOW] = [9, 6] as const;
  /** The way from the middle of a ring to its C9 number i. */
  const wayTo = (ring: { turn: number }, i: number) => {
    const at = turned(about(UP, ring.turn), seats[i]!.at);
    return unit([at[0], 0, at[2]]);
  };
  const outer = spotsAt(OUTER);
  const ringOf = ({ at }: Spot) => GROWING.findIndex((ring) => flat(ring.at, at) < WALL);
  /** An arc has nothing in it either: the skin draws back from its hollow side. */
  const isHollow = ({ at }: Spot) =>
    STANDING.some((ring) => {
      if (ring.nines < 1 || flat(ring.at, at) > HOLLOW + 0.8) return false;
      if (ring.nines === NINES) return true;
      const way = wayTo(ring, Math.floor(ring.nines / 2) - 1);
      const off = minus(at, ring.at);
      return off[0] * way[0] + off[2] * way[2] > 0.5;
    });
  addLipids(
    builder,
    outer.filter((spot) => ringOf(spot) < 0 && !isHollow(spot)),
  );
  addLipids(builder, spotsAt(INNER));
  // Where a ring grows, the lipids make room: under each part as it comes, and in the hollow from
  // where the first parts stand towards the gap that is still open.
  const makesRoom = (spot: Spot): { when: number; out: V3 } => {
    const ring = GROWING[ringOf(spot)]!;
    const off = minus(spot.at, ring.at);
    const far = length(off);
    const gap = wayTo(ring, NINES - 1);
    if (far <= HOLLOW) {
      const along = (off[0] * gap[0] + off[2] * gap[2]) / HOLLOW;
      const [from, to] = [joins(ring, 6), joins(ring, NINES - 1)];
      return { when: from + (to - from) * ((along + 1) / 2), out: by(gap, 3) };
    }
    const near = seats.map((_, i) => {
      const way = wayTo(ring, i);
      return (way[0] * off[0] + way[2] * off[2]) / far;
    });
    const most = Math.max(...near);
    return {
      // Under a C9, or under one of those that came before.
      when: most > 0.93 ? joins(ring, near.indexOf(most)) : landsAt(ring)[2],
      out: by(off, 2.2 / far),
    };
  };
  const leaves =
    (all: readonly { at: V3; when: number; out: V3; turn: Q }[]) =>
    (t: number): Pose[] =>
      all.map(({ at, when, out, turn }) => {
        const gone = during(t, when - 0.004, when + 0.02) * fades(t);
        return { at: plus(at, by(out, gone)), turn, size: 1 - gone };
      });
  const pushed = outer
    .filter((spot) => ringOf(spot) >= 0)
    .flatMap((spot) =>
      [about(UP, 0), OVER].map((turn) => ({ ...makesRoom(spot), at: spot.at, turn })),
    );
  builder.act('lipid', leaves(pushed), { joined: true, moments: 160 });

  // Short sugar chains: a laboratory strain, whose long ones are missing.
  const isFree = builder.lipidRoom();
  const chains = Array.from({ length: 6 }, (_, k) => {
    const id = `shortSugar${k}`;
    builder.addShape(
      id,
      wander([0, 0, 0], UP, 2 + (k % 3), random, {
        step: 0.6,
        radius: 0.4,
        stiff: 0.6,
        inside: ([, y]) => y > 0,
      }),
    );
    return id;
  });
  const lifted: { at: V3; when: number; out: V3; turn: Q; kind: number }[] = [];
  for (const [x, z] of spread(WIDE, DEEP, 3.2, random)) {
    const spot: Spot = { at: [x, OUTER, z], normal: UP };
    if (isHollow(spot) || !isFree([x, OUTER + 1.7, z])) continue;
    const at: V3 = [x, OUTER + SURFACE - 0.3, z];
    const kind = Math.floor(chains.length * random());
    if (ringOf(spot) >= 0) {
      lifted.push({ ...makesRoom(spot), at, turn: spin(), kind });
      continue;
    }
    builder.add('sugar', at, spin(), {
      shape: chains[kind]!,
      joined: true,
      tremble: 0.25,
      solid: false,
    });
  }
  chains.forEach((shape, kind) =>
    builder.act('sugar', leaves(lifted.filter((one) => one.kind === kind)), {
      shape,
      joined: true,
      moments: 160,
    }),
  );

  const net: Beads = [];
  addSheet(net, random, {
    middle: 0,
    wide: WIDE,
    deep: DEEP,
    strands: 25,
    heightOf: (x, z) => NET + 0.8 * Math.sin(x / 9 + z * 0.3) + 0.5 * Math.cos(z * 0.5),
  });
  builder.addOwn('wall', 'punchedWall', net, { tremble: 0.15 });

  // ── What was inside leaks out ─────────────────────────────────────────────
  // One behind the other, since they fill much of the hole.
  const leaks = Array.from({ length: 20 }, (_, n) => {
    const ring = GROWING[n < 12 ? 1 : 0]!;
    const starts = OPEN - 0.01 + (n < 12 ? 0.0135 * n : 0.01 + 0.019 * (n - 12));
    const inHole = (y: number): V3 =>
      plus(ring.at, [some(-2.6, 2.6), y, ring.cut ? some(-3.6, -2) : some(-2.6, 2.6)]);
    const way = 2 * Math.PI * random();
    const far = some(10, 30);
    const [sway, turn] = [wobble(random, 0.8), anyTurn()];
    const keys: (readonly [number, Pose])[] = [
      [starts, { at: plus(ring.at, [some(-17, 17), some(-15.5, -13), some(-17, -4)]) }],
      [starts + 0.035, { at: inHole(-5.5) }],
      [starts + 0.075, { at: inHole(18) }],
      [
        starts + 0.13,
        {
          at: plus(ring.at, [
            far * Math.cos(way),
            some(32, 58),
            Math.min(-4, 0.6 * far * Math.sin(way)),
          ]),
        },
      ],
    ];
    return (t: number): Pose => {
      const { at } = onTheWay(keys, t);
      const calm = Math.min(1, Math.abs(at[1] - OUTER - 6) / 22);
      return {
        at: plus(at, by(sway(t), calm)),
        turn,
        size: Math.min(during(t, 0, 0.025), fades(t)),
      };
    };
  });
  builder.act('mbp', (t) => leaks.map((one) => one(t)));

  // ── What name tags point to ───────────────────────────────────────────────
  const late = (t: number) => t > 0.95;
  builder.point('antibody', () => [BUNCHES[0]![0] + 12, GRIPS + 6, BUNCHES[0]![2] + 8]);
  builder.point('c1', (t) => (t > 0.014 && !late(t) ? plus(c1At(t), [0, 19, 0]) : null));
  const shownTag = tags.reduce((best, one) => {
    const good = (tag: typeof one) => {
      const { at } = tag(0.5);
      return at[2] - 0.8 * Math.abs(at[0] + 24);
    };
    return good(one) > good(best) ? one : best;
  });
  builder.point('tag', (t) => {
    const { at, size = 1 } = shownTag(t);
    return size > 0.5 && !late(t) ? plus(at, [0, 6, 0]) : null;
  });
  const stays = crew.map((flights) => flights[0]!);
  const pieceAt = (k: number) => (t: number) => {
    const one = stays[k]!;
    const [a, b] = [one.comes(t), one.stays(t)];
    const pose = (a.size ?? 1) > 0 ? a : b;
    return (pose.size ?? 1) > 0.5 && !late(t) ? pose.at : null;
  };
  builder.point('seed', pieceAt(0));
  builder.point('eight', pieceAt(2));
  const ninth = nines.find(({ ring, i }) => ring === WHOLE && i === 0)!;
  const last = nines.find(({ ring, i }) => ring === WHOLE && i === 13)!;
  const shown = (one: typeof ninth) => (t: number) => {
    const pose = t < one.when ? one.comes(t) : one.stays(t);
    return (pose.size ?? 1) > 0.5 && !late(t) ? pose.at : null;
  };
  builder.point('first', shown(ninth));
  builder.point('next', shown(last));
  const rim = nines.filter(({ ring }) => ring === HALF).at(-1)!;
  builder.point('ring', (t) =>
    t > rim.when + 0.02 && !late(t) ? plus(rim.stays(t).at, [0, 5, 0]) : null,
  );
  builder.point('leak', (t) => (t > 0.03 && !late(t) ? leaks[1]!(t).at : null));
  builder.point('inner', () => [-6, INNER, FRONT - 1]);

  // ── What swims ────────────────────────────────────────────────────────────
  /** Off what is being built, and out of the way to it. */
  const kept = [...GROWING.map(({ at }) => ({ at, wide: 25 })), { at: BUNCHES[0]!, wide: 22 }];
  const blood: Room = (x, y, z) =>
    Math.min(
      y - OUTER - SURFACE - 4,
      ...kept.map(({ at, wide }) =>
        Math.max(
          // Towards the viewer it is free all the way.
          Math.hypot(x - at[0], Math.min(0, z - at[2])) - wide,
          y - OUTER - 60,
        ),
      ),
    );
  const between: Room = (_x, y) => Math.min(OUTER - SURFACE - y, y - INNER - SURFACE);
  const inside: Room = (_x, y) => INNER - SURFACE - y;
  return builder.finish([
    {
      room: blood,
      usual: 0.05,
      known: [
        ['albumin', 360_000],
        ['antibody', 40_000],
      ],
      rest: [['albumin', 1]],
    },
    inBacterium(inside),
    { room: between, usual: 0.04, known: [], rest: [['mbp', 1]], stays: true },
  ]);
}
