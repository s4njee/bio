import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { cordBetween, during, mixed, mixedTurn, onTheWay, type Pose, wobble } from './film';
import { addLipids, HEADS, largeLipid, type Spot, spread } from './membrane';
import { inAnimalCell } from './places';
import { ballsAt, restOn } from './rest';
import {
  about,
  after,
  between,
  by,
  cross,
  length,
  minus,
  OVER,
  plus,
  type Q,
  STILL,
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';

/**
 * Below, the two skins of a mitochondrion, the outer one with holes. Cytochrome c comes out, and
 * arms of Apaf-1 catch one each, unfold, and join into a wheel. Two finished ones are behind.
 */

const SIZE = [150, 116, 92] as const;
const [WIDE, , DEEP] = SIZE;
const UP: V3 = [0, 1, 0];
const ARMS = 7;

/** The outer skin of the mitochondrion, and the inner one, as far apart as in that scene. */
const OUTER = -31;
const INNER = OUTER - 22;
/** Holes in the outer skin, to the middle of its edge. */
const HOLES: readonly { at: V3; radius: number }[] = [
  { at: [-26, OUTER, 16], radius: 12.5 },
  { at: [42, OUTER, -18], radius: 10 },
];

/** A place and a turn, applied to what is measured from the middle of the wheel. */
interface Place {
  readonly at: V3;
  readonly turn: Q;
}
const inside = (outer: Place, inner: Place): Place => ({
  at: plus(outer.at, turned(outer.turn, inner.at)),
  turn: after(outer.turn, inner.turn),
});
const back = ({ turn: [x, y, z, w], at }: Place): Place => {
  const turn: Q = [-x, -y, -z, w];
  return { at: by(turned(turn, at), -1), turn };
};
const flat = (at: V3): Place => ({ at, turn: STILL });

/** A wheel whose disc looks along `axis`, and whose first arm points as near as can be to `first`. */
function wheelAt(at: V3, axis: V3, first: V3): Place {
  const up = unit(axis);
  const out = unit(minus(first, by(up, first[0] * up[0] + first[1] * up[1] + first[2] * up[2])));
  return { at, turn: toAxes(out, up) };
}

/** The hero looks at you, tipped back by about 35 degrees. */
const HERO = wheelAt([5, 7, 6], [0.08, 0.57, 0.82], [-1, -0.12, 0]);
const FINISHED: readonly Place[] = [
  wheelAt([-37, 33, -24], [0.5, 0.5, 0.7], [1, 0, 0]),
  // This one shows its other face.
  wheelAt([45, 30, -24], [0.3, -0.62, -0.72], [1, 0.3, 0]),
];

/** When things happen, as parts of the loop. */
const OPENS = 0.27;
const JOINS = 0.45;
const APART = 0.033;
const DISC = 0.69;
const WAKES = 0.82;

export function apoptosome(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const marks = (id: string) =>
    structures[id]!.marks as Readonly<Record<string, readonly number[]>>;
  const placeIn = (list: readonly number[], from = 0): Place => ({
    at: list.slice(from, from + 3) as unknown as V3,
    turn: list.slice(from + 3, from + 7) as unknown as Q,
  });
  const anyTurn = () =>
    about(unit([random() - 0.5, random() - 0.5, random() - 0.5]), 2 * Math.PI * random());
  /** Before the film begins again, what has been done is wiped away. */
  const there = (t: number) => during(t, 0, 0.02) * (1 - during(t, 0.955, 0.98));

  // ── One arm, folded and open ──────────────────────────────────────────────
  // All of this is in the frame of the wheel, for its first arm.
  const openAt = (id: string) => marks(id).open as unknown as V3;
  const hub = flat(openAt('apafHub'));
  const cytcSeat = placeIn(marks('apafBlade').cytc!);
  const rodFolded = placeIn(marks('apafRod').closed!);
  const rodHinge = marks('apafRod').hinge as unknown as V3;
  const bladeOnRod = inside(back(flat(openAt('apafRod'))), flat(openAt('apafBlade')));
  const bladeFolded = inside(back(rodFolded), placeIn(marks('apafBlade').closed!));
  const bladeHinge = marks('apafBlade').hinge as unknown as V3;
  const cytcOnRod = inside(back(flat(openAt('apafRod'))), cytcSeat);
  /** Turns about a joint, which itself moves only a little. */
  const swing = (from: Place, to: Place, hinge: V3, u: number): Place => {
    const turn = mixedTurn(from.turn, to.turn, u);
    const joint = mixed(
      plus(from.at, turned(from.turn, hinge)),
      plus(to.at, turned(to.turn, hinge)),
      u,
    );
    return { at: minus(joint, turned(turn, hinge)), turn };
  };
  const armAt = (open: number) => {
    const rod = swing(rodFolded, flat(openAt('apafRod')), rodHinge, during(open, 0.2, 1));
    // The near blade closes on cytochrome c first, and that lets go of the rest.
    const blade = inside(rod, swing(bladeFolded, bladeOnRod, bladeHinge, during(open, 0, 0.55)));
    return { rod, blade, cytc: inside(rod, cytcOnRod) };
  };

  // The small heads: four of them have a seat in the disc, and the others stay loose.
  const seats = marks('apafHead').seats!;
  const headFolded = placeIn(marks('apafHead').closed!);
  const headSeats = new Map<number, Place>();
  for (let i = 0; i < seats.length; i += 8) headSeats.set(seats[i]!, placeIn(seats, i + 1));
  const seventh = (k: number): Place => ({
    at: [0, 0, 0],
    turn: about(UP, (2 * Math.PI * k) / ARMS),
  });
  const starterSeats = [0, 1, 2].map((k) => placeIn(marks('caspase9Head').seats!, 7 * k));

  // ── The starters on the disc: two make a pair, and one is parked on the hub ───────
  const PAIR: V3 = [0.6, 14.6, 0.6];
  const other = placeIn(marks('caspase9').other!);
  const pairTurn = between(cross(other.at, [0.3, 1, 0.2]), UP);
  const firstOfPair: Place = {
    at: minus(PAIR, turned(pairTurn, by(other.at, 0.5))),
    turn: pairTurn,
  };
  const settled = [
    ...Array.from({ length: ARMS }, (_, k) => {
      const place = inside(seventh(k), hub);
      return ballsAt(structures.apafHub!, place.at, place.turn);
    }),
    ...[...headSeats.values()].map(({ at, turn }) => ballsAt(structures.apafHead!, at, turn)),
    ...starterSeats.map(({ at, turn }) => ballsAt(structures.caspase9Head!, at, turn)),
  ].flat();
  const starterBodies: readonly Place[] = [
    firstOfPair,
    inside(firstOfPair, other),
    {
      at: restOn(structures.caspase9!, STILL, [-4.6, 16, 3.4], [0, -1, 0], settled, 0.2),
      turn: STILL,
    },
  ];
  const recoloured = (id: string, part: number) => {
    const { beads } = structures[id]!;
    return Array.from(
      { length: beads.length / 4 },
      (_, i) =>
        [beads[4 * i]!, beads[4 * i + 1]!, beads[4 * i + 2]!, beads[4 * i + 3]!, part] as const,
    );
  };
  builder.addShape('caspase9Awake', recoloured('caspase9', 2));
  const LINKS = 9;
  builder.addShape('link', [[0, 0, 0, 0.42, 0]]);
  const linksOf = (head: V3, body: V3, lean: V3): V3[] => cordBetween(head, body, lean, LINKS, 9);

  // ── Finished wheels, behind ───────────────────────────────────────────────
  // Every arm and every starter is one body here, in the frame of its wheel.
  type Bead = readonly [number, number, number, number, number];
  const laid = (id: string, { at, turn }: Place): Bead[] => {
    const shape = builder.shape(id);
    return ballsAt(shape, at, turn).map(([p, r], i) => [...p, r, shape.parts[i]!]);
  };
  const done = armAt(1);
  for (let k = 0; k < ARMS; k++) {
    const slot = seventh(k);
    const seat = headSeats.get(k);
    builder.addShape(`arm${k}`, [
      ...laid('apafHub', inside(slot, hub)),
      ...laid('apafRod', inside(slot, done.rod)),
      ...laid('apafBlade', inside(slot, done.blade)),
      ...(seat ? laid('apafHead', seat) : []),
    ]);
  }
  starterSeats.forEach((seat, i) => {
    const body = starterBodies[i]!;
    builder.addShape(`starter${i}`, [
      ...laid('caspase9Head', seat),
      ...laid(i < 2 ? 'caspase9Awake' : 'caspase9', body),
      ...linksOf(seat.at, body.at, [1, 0, i - 1]).flatMap((at) => laid('link', flat(at))),
    ]);
  });
  for (const wheel of FINISHED) {
    const put = (molecule: string, shape: string, place = flat([0, 0, 0])) => {
      const { at, turn } = inside(wheel, place);
      builder.add(molecule, at, turn, { shape, tremble: 0.05 });
    };
    for (let k = 0; k < ARMS; k++) {
      put('apaf', `arm${k}`);
      put('cytc', 'cytc', inside(seventh(k), done.cytc));
    }
    starterSeats.forEach((_, i) => put('caspase9', `starter${i}`));
  }

  // ── The arms of the hero ──────────────────────────────────────────────────
  const hole = HOLES[0]!;
  /** Through the first hole, at a place of its own. */
  const throughHole = (y: number): V3 => {
    const angle = 2 * Math.PI * random();
    const far = (hole.radius - 5) * Math.sqrt(random());
    return plus(hole.at, [far * Math.cos(angle), y, far * Math.sin(angle)]);
  };
  /** Between the two skins, not far from the first hole. */
  const under = (): V3 => {
    const angle = 2 * Math.PI * random();
    const far = 6 + 20 * Math.sqrt(random());
    return plus(hole.at, [far * Math.cos(angle), -7 - 10 * random(), 0.75 * far * Math.sin(angle)]);
  };
  // One goes first, so that one can see what it does. Then they join by turns, side by side.
  const TURNS = [0, 1, 6, 2, 5, 3, 4];
  /** In front of the place that a folded arm has for cytochrome c. */
  const mouth = (() => {
    const { rod, blade, cytc } = armAt(0);
    return plus(cytc.at, by(unit(minus(cytc.at, mixed(rod.at, blade.at, 0.5))), 8));
  })();
  const arms = Array.from({ length: ARMS }, (_, k) => {
    const turn = TURNS.indexOf(k);
    const opens = turn === 0 ? OPENS : 0.35 + 0.02 * turn;
    const slot = inside(HERO, seventh(k));
    // Each waits farther out in its own direction, so that none crosses the way of another.
    const out = turned(slot.turn, [1, 0, 0]);
    const start = plus(
      HERO.at,
      k === 0 ? plus(by(out, 25), [0, -1, 13]) : by(out, 23 + 3 * random()),
    );
    const lean = about(
      unit([random() - 0.5, random() - 0.5, random() - 0.5]),
      k === 0 ? 0.12 : 0.5 + 0.4 * random(),
    );
    const below = under();
    const leaves = 0.03 + 0.03 * turn;
    return {
      k,
      slot,
      out,
      opens,
      joins: JOINS + APART * turn,
      start: { at: start, turn: after(lean, slot.turn) } as Place,
      sway: wobble(random, 0.55),
      headSway: wobble(random, 0.7),
      tumbling: anyTurn(),
      catches: opens - 0.02,
      // From below, out through the hole, and up to the open side of the blades.
      way: [
        [leaves, { at: below }],
        [leaves + 0.045, { at: throughHole(1) }],
        [leaves + 0.085, { at: plus(throughHole(17), [4, 0, 2]) }],
        [
          Math.max(leaves + 0.12, opens - 0.06),
          { at: plus(start, turned(after(lean, slot.turn), minus(mouth, hub.at))) },
        ],
      ] as (readonly [number, Pose])[],
    };
  });
  type Arm = (typeof arms)[number];
  /** Of the frame of the wheel, as this arm sees it. Its hub is what is held. */
  const frameOf = ({ start, slot, joins, sway }: Arm, t: number): Place => {
    const u = during(t, joins - 0.06, joins);
    const turn = mixedTurn(start.turn, slot.turn, u);
    const held = mixed(start.at, plus(slot.at, turned(slot.turn, hub.at)), u);
    const at = plus(held, by(sway(t), 1 - 0.9 * u));
    return { at: minus(at, turned(turn, hub.at)), turn };
  };
  const partsOf = (arm: Arm, t: number) => {
    const frame = frameOf(arm, t);
    const { rod, blade, cytc } = armAt(during(t, arm.opens, arm.opens + 0.085));
    return {
      hub: inside(frame, hub),
      rod: inside(frame, rod),
      blade: inside(frame, blade),
      cytc: inside(frame, cytc),
      frame,
    };
  };
  const posed = ({ at, turn }: Place, size: number): Pose => ({ at, turn, size });
  for (const piece of ['hub', 'rod', 'blade'] as const) {
    builder.act('apaf', (t) => arms.map((arm) => posed(partsOf(arm, t)[piece], there(t))), {
      shape: { hub: 'apafHub', rod: 'apafRod', blade: 'apafBlade' }[piece],
      again: piece !== 'hub',
      tremble: 0.05,
    });
  }
  builder.act(
    'apaf',
    (t) =>
      arms.map((arm) => {
        const frame = frameOf(arm, t);
        const folded = inside(frame, headFolded);
        // Set free, it hangs above the hub until it finds its seat.
        const free: Place = {
          at: plus(
            inside(frame, flat([headSeats.has(arm.k) ? 3.9 : 5.4, 6.3, 0])).at,
            by(arm.headSway(t), during(t, arm.opens, arm.opens + 0.1)),
          ),
          turn: after(frame.turn, about([1, 0, 1], 1.4)),
        };
        const loosens = during(t, arm.opens + 0.02, arm.opens + 0.1);
        const seat = headSeats.get(arm.k);
        const begins = DISC - 0.02 + 0.006 * arm.k;
        const sits = seat ? during(t, begins, begins + 0.045) : 0;
        const last = seat ? inside(HERO, seat) : free;
        return {
          at: mixed(mixed(folded.at, free.at, loosens), last.at, sits),
          turn: mixedTurn(mixedTurn(folded.turn, free.turn, loosens), last.turn, sits),
          size: there(t),
        };
      }),
    { shape: 'apafHead', again: true, tremble: 0.05 },
  );

  // ── Cytochrome c: one for each arm, and others that drift off ─────────────
  const caughtAt = (arm: Arm, t: number): Pose => {
    const { cytc } = partsOf(arm, t);
    const u = during(t, arm.catches - 0.04, arm.catches);
    const pose = onTheWay(arm.way, t);
    return {
      at: mixed(plus(pose.at, by(arm.sway(t), 1.4 * (1 - u))), cytc.at, u),
      turn: mixedTurn(arm.tumbling, cytc.turn, u),
      size: there(t),
    };
  };
  builder.act('cytc', (t) => arms.map((arm) => caughtAt(arm, t)));
  const spotsOutside: V3[] = [];
  for (let n = 0; n < 20_000 && spotsOutside.length < 22; n++) {
    const angle = 0.35 + 2.2 * random();
    const far = 9 + 18 * random();
    const at: V3 = plus(hole.at, [
      -far * Math.cos(angle),
      9 + 0.75 * far * Math.sin(angle),
      34 * (random() - 0.5),
    ]);
    if (spotsOutside.every((one) => length(minus(one, at)) > 5.8)) spotsOutside.push(at);
  }
  const drifters = spotsOutside.map((ends, n) => {
    const leaves = 0.01 + 0.032 * n * (0.8 + 0.2 * random());
    const rises = throughHole(15);
    return {
      sway: wobble(random, 1),
      turn: anyTurn(),
      way: [
        [leaves, { at: under() }],
        [leaves + 0.06, { at: throughHole(1) }],
        [leaves + 0.11, { at: rises }],
        [leaves + 0.24, { at: ends }],
      ] as (readonly [number, Pose])[],
    };
  });
  builder.act('cytc', (t) =>
    drifters.map(({ way, sway, turn }) => {
      const { at } = onTheWay(way, t);
      // Calm within the hole, so that none goes through its edge.
      const calm = Math.min(1, Math.abs(at[1] - OUTER) / 14);
      return { at: plus(at, by(sway(t), 0.2 + 0.8 * calm)), turn, size: there(t) };
    }),
  );

  // ── The order ─────────────────────────────────────────────────────────────
  /** Half of the way from one arm to the next. What waits, waits between arms. */
  const BETWEEN = Math.PI / ARMS;
  const starters = starterSeats.map((seat, i) => {
    const arrives = DISC + 0.035 + 0.02 * i;
    const angle = BETWEEN * (3 + 4 * i);
    const start: Place = {
      at: inside(HERO, flat([16 * Math.cos(angle), 15, 16 * Math.sin(angle)])).at,
      turn: anyTurn(),
    };
    return { seat, body: starterBodies[i]!, arrives, start, sway: wobble(random, 0.8), i };
  });
  type Starter = (typeof starters)[number];
  const isPaired = (i: number, t: number) => i < 2 && t > WAKES - 0.035;
  const starterAt = ({ seat, body, arrives, start, sway }: Starter, t: number) => {
    const u = during(t, arrives - 0.07, arrives);
    const v = during(t, arrives - 0.04, Math.max(arrives + 0.02, WAKES - 0.04));
    const [sits, rests] = [inside(HERO, seat), inside(HERO, body)];
    const drift = sway(t);
    const headStart = plus(start.at, [3.6, -2.2, 0]);
    return {
      head: {
        at: plus(mixed(headStart, sits.at, u), by(drift, 1 - u)),
        turn: mixedTurn(start.turn, sits.turn, u),
      },
      body: {
        at: plus(mixed(start.at, rests.at, v), by(drift, 1 - 0.85 * v)),
        turn: mixedTurn(start.turn, rests.turn, v),
      },
    };
  };
  builder.act('caspase9', (t) => starters.map((one) => posed(starterAt(one, t).head, there(t))), {
    shape: 'caspase9Head',
    tremble: 0.05,
  });
  for (const awake of [false, true]) {
    builder.act(
      'caspase9',
      (t) =>
        starters.map((one) =>
          posed(starterAt(one, t).body, isPaired(one.i, t) === awake ? there(t) : 0),
        ),
      { shape: awake ? 'caspase9Awake' : 'caspase9', again: true, tremble: 0.05 },
    );
  }
  const side = turned(HERO.turn, [1, 0, 0]);
  builder.act(
    'caspase9',
    (t) =>
      starters.flatMap((one) => {
        const { head, body } = starterAt(one, t);
        return linksOf(head.at, body.at, side).map((at) => ({ at, size: there(t) }));
      }),
    { shape: 'link', again: true },
  );

  // Executioners come by turns, wake up at the pair, and go off.
  const pairPlace = inside(HERO, flat(PAIR)).at;
  // None waits on the last side, or it would hide the first arm.
  const sleepers = Array.from({ length: ARMS - 1 }, (_, n) => {
    const angle = BETWEEN * (1 + 2 * n);
    const way = turned(HERO.turn, [Math.cos(angle), 0, Math.sin(angle)]);
    const wakes = WAKES + 0.022 * n;
    const home = plus(pairPlace, plus(by(way, 30 + 3 * random()), [0, 0, 3 * random()]));
    const meets = plus(pairPlace, plus(by(way, 6.4), turned(HERO.turn, [0, 1.6, 0])));
    return {
      wakes,
      sway: wobble(random, 0.9),
      turn: anyTurn(),
      way: [
        [wakes - 0.075, { at: home }],
        [wakes - 0.006, { at: meets }],
        [wakes + 0.01, { at: meets }],
        [wakes + 0.09, { at: plus(meets, plus(by(way, 17), [0, 4, 4])) }],
      ] as (readonly [number, Pose])[],
    };
  });
  const sleeperAt = ({ way, sway, wakes }: (typeof sleepers)[number], t: number): V3 =>
    plus(onTheWay(way, t).at, by(sway(t), Math.min(1, 0.2 + 12 * Math.abs(t - wakes))));
  builder.addShape('asleep', recoloured('caspase', 0));
  builder.addShape('awake', recoloured('caspase', 1));
  for (const awake of [false, true]) {
    builder.act(
      'caspase',
      (t) =>
        sleepers.map((one) => ({
          at: sleeperAt(one, t),
          turn: one.turn,
          size: t > one.wakes === awake ? there(t) : 0,
        })),
      { shape: awake ? 'awake' : 'asleep', again: awake },
    );
  }

  // ── The mitochondrion ─────────────────────────────────────────────────────
  const ripple = (x: number, z: number) => 0.9 * Math.sin(x / 19 + z / 14);
  /** Flat where a hole is. */
  const outerAt = (x: number, z: number) =>
    OUTER +
    ripple(x, z) *
      Math.min(
        ...HOLES.map(({ at, radius }) =>
          during(Math.hypot(x - at[0], z - at[2]), radius, radius + 16),
        ),
      );
  const innerAt = (x: number, z: number) => INNER + 1.4 * Math.sin(x / 15 - z / 21);
  const toHole = (x: number, z: number) =>
    Math.min(...HOLES.map(({ at, radius }) => Math.hypot(x - at[0], z - at[2]) - radius));
  const porins: V3[] = [];
  for (let n = 0; n < 4000 && porins.length < 46; n++) {
    const [x, z] = [(WIDE - 8) * (random() - 0.5), (DEEP - 8) * (random() - 0.5)];
    if (toHole(x, z) < 5 || porins.some((one) => Math.hypot(one[0] - x, one[2] - z) < 8)) continue;
    porins.push([x, outerAt(x, z), z]);
  }
  for (const at of porins) {
    builder.add('porin', at, about(UP, 2 * Math.PI * random()), { membrane: true });
  }
  // The chain that cytochrome c works for. Up, for these, is into the matrix, which is below.
  const chain: V3[] = [];
  for (const [id, many] of [
    ['complex3', 9],
    ['complex4', 11],
  ] as const) {
    for (let n = 0, put = 0; n < 4000 && put < many; n++) {
      const [x, z] = [(WIDE - 16) * (random() - 0.5), (DEEP - 14) * (random() - 0.5)];
      if (chain.some((one) => Math.hypot(one[0] - x, one[2] - z) < 17)) continue;
      const at: V3 = [x, innerAt(x, z), z];
      chain.push(at);
      put++;
      builder.add(id, at, after(OVER, about(UP, 2 * Math.PI * random())), { membrane: true });
    }
  }
  builder.addShape('largeLipid', largeLipid(0.92));
  const AREA = 2.1;
  const skinSpots = [...spread(WIDE, DEEP, AREA, random)];
  addLipids(
    builder,
    skinSpots
      .filter(([x, z]) => toHole(x, z) > HEADS)
      .map(([x, z]): Spot => ({ at: [x, outerAt(x, z), z], normal: UP })),
    { molecule: 'outerSkin', shape: 'largeLipid' },
  );
  // Both layers meet around the edge of a hole.
  for (const { at, radius } of HOLES) {
    const ROWS = 4;
    for (let j = 0; j < ROWS; j++) {
      const tip = Math.PI * ((j + 0.5) / ROWS - 0.5);
      const many = Math.round((2 * Math.PI * (radius - HEADS * Math.cos(tip))) / 1.45);
      for (let i = 0; i < many; i++) {
        const around = (2 * Math.PI * (i + (j % 2) / 2)) / many;
        const out: V3 = [Math.cos(around), 0, Math.sin(around)];
        const way: V3 = plus(by(out, -Math.cos(tip)), [0, Math.sin(tip), 0]);
        builder.add('outerSkin', plus(at, by(out, radius + 1)), between(UP, way), {
          shape: 'largeLipid',
          joined: true,
          tremble: 0.22,
          solid: false,
        });
      }
    }
  }
  addLipids(
    builder,
    [...spread(WIDE, DEEP, AREA, random)].map(([x, z]): Spot => ({
      at: [x, innerAt(x, z), z],
      normal: UP,
    })),
    { shape: 'largeLipid' },
  );

  // ── What name tags point to ───────────────────────────────────────────────
  const first = arms[0]!;
  const isOn = (t: number) => t > 0.015 && t < 0.955;
  builder.point('hole', (t) => (t < 0.25 ? plus(hole.at, [-hole.radius, 1, 3]) : null));
  builder.point('cytc', (t) => (isOn(t) ? caughtAt(first, t).at : null));
  builder.point('arm', (t) => (isOn(t) ? partsOf(first, t).rod.at : null));
  builder.point('wheel', (t) => (t > 0.5 && t < 0.955 ? partsOf(arms[1]!, t).blade.at : null));
  builder.point('starter', (t) => (isOn(t) ? starterAt(starters[0]!, t).body.at : null));
  builder.point('executioner', (t) => (isOn(t) ? sleeperAt(sleepers[1]!, t) : null));

  // ── What swims ────────────────────────────────────────────────────────────
  const { turn: aim, at: middle } = HERO;
  const axis = turned(aim, UP);
  /** Kept clear for what acts: around the wheel, and over the hole. */
  const acts = (x: number, y: number, z: number) => {
    const off = minus([x, y, z], middle);
    const high = off[0] * axis[0] + off[1] * axis[1] + off[2] * axis[2];
    const far = length(minus(off, by(axis, high)));
    const wheel = Math.max(far - 38, Math.abs(high - 5) - 17);
    const above = Math.max(Math.hypot(x - hole.at[0], z - hole.at[2]) - 28, y - (OUTER + 32));
    // One looks past the crowd at the finished ones.
    const behind = FINISHED.map(({ at }) =>
      Math.max(Math.hypot(x - at[0], y - at[1]) - 18, at[2] - 4 - z),
    );
    return Math.min(wheel, above, ...behind);
  };
  const cytosol: Room = (x, y, z) => Math.min(y - outerAt(x, z) - 2.6, acts(x, y, z));
  const gap: Room = (x, y, z) => Math.min(outerAt(x, z) - y, y - innerAt(x, z)) - 2.6;
  return builder.finish([
    inAnimalCell(cytosol),
    { room: gap, usual: 0.02, known: [], rest: [['cytc', 1]], stays: true },
  ]);
}
