import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { CENTRIOLE_STEPS } from './centriole-steps';
import { type Beads, looseAlong } from './curves';
import { during, mixed, mixedTurn, type Pose, wobble } from './film';
import { inAnimalCell } from './places';
import {
  about,
  after,
  between,
  by,
  length,
  minus,
  plus,
  type Q,
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';

/**
 * A centriole, seen into its near end. Around it, tubes grow out of rings, and at its side a new
 * one is being born. The front of the new one is left open, to show the wheel in it.
 */

const SIZE = [450, 340, 190] as const;
const [WIDE, HIGH, DEEP] = SIZE;
const UP: V3 = [0, 1, 0];
const NINTH = (2 * Math.PI) / 9;

/** The old one. Its axis comes towards you, and it ends at FRONT. */
const MOTHER: V3 = [-52, 0, 0];
const FRONT = 60;
const SLICES = 15;
/** To the outside of the third tubes. */
const RIM = 121;

/** The new one. Its axis goes to the right, and begins about 50 nm from the wall of the old one. */
const BIRTH: V3 = [-52 + RIM + 46, 0, 24];
/** From one pair of rings of the wheel to the next. */
const STACK = 8.45;
const PAIRS = 11;
const LONG = 10;
/** The spokes: to the middle of their two knots, and to the wall of the first tube. */
const KNOTS = [48, 57] as const;
const TO_TUBE = 67;

const [, GROWS, STACKS, NINE] = CENTRIOLE_STEPS;

export function centriole(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  /** Before the film begins again, what has been done is wiped away. */
  const fades = (t: number) => 1 - during(t, 0.955, 0.985);
  const anyTurn = () =>
    about(unit([random() - 0.5, random() - 0.5, random() - 0.5]), 6.283 * random());
  const anyWay = (): V3 => unit([random() - 0.5, random() - 0.5, random() - 0.5]);
  const rod = (from: V3, to: V3, radius: number, part: number): Beads => {
    const many = Math.ceil(length(minus(to, from)) / (0.9 * radius));
    return Array.from({ length: many + 1 }, (_, i) => [...mixed(from, to, i / many), radius, part]);
  };

  // ── Blades ────────────────────────────────────────────────────────────────
  const { repeat } = structures.bladeA!.marks as Record<'repeat', number>;
  /** Slices of the three tubes, each about its own middle. */
  const TUBES = ['bladeA', 'bladeB', 'bladeC'].map((id) => {
    const { beads, parts, marks } = structures[id]!;
    const [x, , z] = marks.middle as unknown as V3;
    builder.addShape(
      `${id}Slice`,
      Array.from(parts, (part, i) => [
        beads[4 * i]! - x,
        beads[4 * i + 1]!,
        beads[4 * i + 2]! - z,
        beads[4 * i + 3]!,
        part,
      ]),
    );
    return { shape: `${id}Slice`, middle: [x, 0, z] as V3 };
  });
  /** What ties the third tube of a blade to the first tube of the next. */
  const [first, , third] = TUBES.map(({ middle }) => middle) as [V3, V3, V3];
  const next = turned(about(UP, -NINTH), first);
  const gap = unit(minus(next, third));
  const [tieFrom, tieTo] = [plus(third, by(gap, 11)), plus(next, by(gap, -13))];
  const tieAt = mixed(tieFrom, tieTo, 0.5);
  builder.addShape('bladeTie', [
    ...rod(minus(plus(tieFrom, [0, 2, 0]), tieAt), minus(plus(tieTo, [0, -2, 0]), tieAt), 1.05, 0),
    ...rod(minus(plus(tieFrom, [0, -2, 0]), tieAt), minus(plus(tieTo, [0, 2, 0]), tieAt), 1.05, 0),
    [0, 0, 0, 1.9, 0],
  ]);

  const toViewer = Array.from({ length: 9 }, (_, k) => {
    const angle = 0.18 + NINTH * k;
    return toAxes([Math.cos(angle), Math.sin(angle), 0], [0, 0, -1]);
  });
  for (const turn of toViewer) {
    for (let m = 0; m < SLICES; m++) {
      const at: V3 = plus(MOTHER, [0, 0, FRONT - (m + 0.5) * repeat]);
      for (const { shape, middle } of TUBES) {
        builder.add('tripleTube', plus(at, turned(turn, middle)), turn, { shape, tremble: 0.05 });
      }
      builder.add('bladeTie', plus(at, turned(turn, tieAt)), turn, { tremble: 0.08 });
    }
  }

  // ── Seeds, and the tubes that they hold ───────────────────────────────────
  const tube = structures.looseTubulin!.marks as Record<'out' | 'turn' | 'rise' | 'repeat', number>;
  interface Seed {
    readonly at: V3;
    readonly way: V3;
    readonly turn: Q;
  }
  const seedAt = (degrees: number, far: number, z: number, lean: number): Seed => {
    const angle = (degrees * Math.PI) / 180;
    const out: V3 = [Math.cos(angle), Math.sin(angle), 0];
    const way = unit([out[0], out[1], lean]);
    return {
      at: plus(MOTHER, [far * out[0], far * out[1], z]),
      way,
      turn: after(between(UP, way), about(UP, 6.283 * random())),
    };
  };
  const hero = seedAt(127, 146, 38, 0.12);
  const seeds = [
    seedAt(52, 142, -4, -0.25),
    seedAt(78, 137, 42, 0.2),
    seedAt(98, 139, -42, -0.2),
    seedAt(150, 143, -36, -0.3),
    seedAt(166, 138, 40, 0.1),
    seedAt(186, 141, -14, 0.25),
    seedAt(205, 138, 48, 0.15),
    seedAt(222, 145, -30, -0.35),
    seedAt(243, 140, 30, 0.2),
    seedAt(264, 137, -34, 0),
    seedAt(284, 139, 40, -0.15),
    seedAt(307, 143, -20, 0.1),
  ];
  const isIn = ([x, y, z]: V3) =>
    Math.abs(x) < WIDE / 2 && Math.abs(y) < HIGH / 2 && Math.abs(z) < DEEP / 2;
  /** The pairs of a tube, from the ring on: along it, then around. */
  const pairsOf = (one: Seed, most: number) =>
    Array.from({ length: 13 * most }, (_, n) => {
      const strand = n % 13;
      const along = 6.4 + tube.rise * (strand - 6) + Math.floor(n / 13) * tube.repeat;
      return {
        along,
        at: plus(one.at, by(one.way, along)),
        turn: after(one.turn, about(UP, strand * tube.turn)),
      };
    }).filter(({ along }) => along > 2);
  const wallOf = ({ at, turn }: { at: V3; turn: Q }) => plus(at, turned(turn, [tube.out, 0, 0]));
  for (const one of seeds) {
    builder.add('seedRing', one.at, one.turn, { tremble: 0.08 });
    for (const pair of pairsOf(one, 24)) {
      if (isIn(wallOf(pair))) {
        builder.add('tubulin', pair.at, pair.turn, { shape: 'looseTubulin', tremble: 0.05 });
      }
    }
  }

  // A ring finds its place in the cloud.
  const swims = wobble(random, 1.6);
  const tumbles = anyTurn();
  const heroAt = (t: number): Pose => {
    const u = during(t, 0.03, 0.135);
    const start = plus(hero.at, [-46, 34, 26]);
    return {
      at: plus(mixed(start, hero.at, u), by(swims(t), 1 - u)),
      turn: mixedTurn(tumbles, hero.turn, during(t, 0.03, 0.125)),
      size: during(t, 0, 0.02) * fades(t),
    };
  };
  builder.act('seedRing', (t) => [heroAt(t)], { tremble: 0.08 });

  // Pairs come from the water and join it, the lowest first.
  const pairs = pairsOf(hero, 24)
    .filter((pair) => isIn(wallOf(pair)))
    .sort((a, b) => a.along - b.along);
  const out: V3 = [tube.out, 0, 0];
  const arrivals = pairs.map((pair, n) => {
    const joins = GROWS + 0.015 + (0.215 * n) / pairs.length;
    const end = wallOf(pair);
    const side = unit(plus(anyWay(), by(turned(pair.turn, [1, 0, 0]), 0.9)));
    return {
      ...pair,
      end,
      joins,
      from: plus(plus(end, by(side, 24 + 14 * random())), by(hero.way, 6 * random())),
      tumbling: anyTurn(),
      sway: wobble(random, 1.2),
    };
  });
  builder.act(
    'tubulin',
    (t) =>
      arrivals.map(({ end, from, joins, tumbling, turn, sway }) => {
        const u = during(t, joins - 0.05, joins);
        const now = mixedTurn(tumbling, turn, u);
        const middle = plus(mixed(from, end, u), by(sway(t), 1 - u));
        return {
          at: minus(middle, turned(now, out)),
          turn: now,
          size: during(t, joins - 0.12, joins - 0.09) * fades(t),
        };
      }),
    { shape: 'looseTubulin' },
  );
  const tipAt = (t: number): V3 => {
    const done = arrivals.filter(({ joins }) => joins <= t);
    const along = done.length ? done.at(-1)!.along : 6;
    return plus(hero.at, by(hero.way, along));
  };

  // ── The wheel ─────────────────────────────────────────────────────────────
  const { beads, parts, marks } = structures.wheelPart!;
  const [hub] = marks.end as unknown as V3;
  builder.addShape('wheelNinth', [
    ...Array.from(parts, (_, i): Beads[number] => [
      beads[4 * i]!,
      beads[4 * i + 1]!,
      beads[4 * i + 2]!,
      beads[4 * i + 3]!,
      0,
    ]),
    // The spokes of both rings run together.
    ...rod([hub, 2.1, 0], [KNOTS[0], 0.4, 0], 0.95, 1),
    ...rod([hub, -2.1, 0], [KNOTS[0], -0.4, 0], 0.95, 1),
    [KNOTS[0], 0, 0, 2.3, 1],
    ...rod([KNOTS[0], 0, 0], [TO_TUBE, 0, 0], 1.1, 1),
    [KNOTS[1], 0, 0, 2.6, 1],
    [TO_TUBE - 1.5, 0, 0, 2, 1],
  ]);
  /** Around the axis of the new one; the first blade is at the top. */
  const spokes = Array.from({ length: 9 }, (_, k) => {
    const angle = Math.PI / 2 + NINTH * k;
    const way: V3 = [0, Math.sin(angle), Math.cos(angle)];
    return { way, turn: toAxes(way, [1, 0, 0]) };
  });
  /** New rings slip in at the end that faces the mother, and move the others on. */
  const lands = Array.from({ length: PAIRS }, (_, j) => STACKS + 0.035 + (0.16 * j) / (PAIRS - 1));
  const movedOn = (j: number, t: number) =>
    lands.slice(j + 1).reduce((sum, when) => sum + during(t, when - 0.018, when), 0);
  /** Until then the parts drift where the new one will be: a few from the beginning on. */
  const waiting: V3[] = [];
  for (let n = 0; n < 40_000 && waiting.length < 9 * PAIRS; n++) {
    const at: V3 = [
      BIRTH[0] - 22 + (WIDE / 2 - BIRTH[0] + 12) * random(),
      (HIGH - 60) * (random() - 0.5),
      (DEEP - 50) * (random() - 0.5),
    ];
    if (waiting.every((one) => length(minus(one, at)) > 21)) waiting.push(at);
  }
  const half: V3 = [TO_TUBE / 2, 0, 0];
  const ninths = lands.flatMap((when, j) =>
    spokes.map(({ turn }, k) => ({
      j,
      turn,
      joins: when - 0.0016 * ((k * 4) % 9),
      isEarly: j < 2,
      askew: anyTurn(),
      from: waiting[(9 * j + k) % waiting.length]!,
      sway: wobble(random, 1.5),
    })),
  );
  builder.act(
    'cartwheel',
    (t) =>
      ninths.map(({ j, turn, joins, askew, from, sway, isEarly }) => {
        const u = during(t, joins - 0.06, joins);
        const now = mixedTurn(askew, turn, u);
        // They turn about their middles, though the origin of the shape is on the axis of the wheel.
        const end = plus(plus(BIRTH, [2.2 + STACK * movedOn(j, t), 0, 0]), turned(turn, half));
        const middle = plus(mixed(from, end, u), by(sway(t), 1 - u));
        return {
          at: minus(middle, turned(now, half)),
          turn: now,
          size: (isEarly ? during(t, 0, 0.02) : during(t, joins - 0.1, joins - 0.07)) * fades(t),
        };
      }),
    { shape: 'wheelNinth' },
  );

  // ── Nine blades again, but for those in front ─────────────────────────────
  const kept = spokes.map(
    ({ turn }) => Math.max(...TUBES.map(({ middle }) => turned(turn, middle)[2])) < 62,
  );
  const comes = [0, 0.075, 0.15];
  TUBES.forEach(({ shape, middle }, tubeNumber) => {
    const slices = spokes.flatMap(({ turn }, k) => {
      if (!kept[k]) return [];
      const late = 0.02 * random();
      return Array.from({ length: LONG }, (_, m) => ({
        turn,
        at: plus(plus(BIRTH, [(m + 0.5) * repeat, 0, 0]), turned(turn, middle)),
        when: NINE + 0.02 + comes[tubeNumber]! + late + (0.085 * m) / LONG,
      }));
    });
    builder.act(
      'tripleTube',
      (t) =>
        slices.map(({ at, turn, when }) => {
          const u = during(t, when, when + 0.012);
          return { at: plus(at, [3.5 * (1 - u), 0, 0]), turn, size: u * fades(t) };
        }),
      { shape, tremble: 0.05 },
    );
  });
  const ties = spokes.flatMap(({ turn }, k) =>
    kept[k] && kept[(k + 1) % 9]
      ? Array.from({ length: LONG }, (_, m) => ({
          turn,
          at: plus(plus(BIRTH, [(m + 0.5) * repeat, 0, 0]), turned(turn, tieAt)),
          when: NINE + 0.255 + 0.002 * m,
        }))
      : [],
  );
  builder.act(
    'bladeTie',
    (t) =>
      ties.map(({ at, turn, when }) => ({
        at,
        turn,
        size: during(t, when, when + 0.015) * fades(t),
      })),
    { tremble: 0.08 },
  );

  // ── The cloud around the old one ──────────────────────────────────────────
  for (let n = 0; n < 84; n++) {
    // Not where the new one is.
    const angle = 0.95 + (2 * Math.PI - 1.9) * random();
    const bend = 0.5 * (random() - 0.5);
    const z = 110 * (random() - 0.5);
    const tilt = 60 * (random() - 0.5);
    const [near, far] = [RIM + 5, RIM + 22 + 26 * random()];
    const line = Array.from({ length: 44 }, (_, i): V3 => {
      const u = i / 43;
      const r = near + (far - near) * u;
      const a = angle + bend * u;
      return plus(MOTHER, [r * Math.cos(a), r * Math.sin(a), z + tilt * u]);
    });
    const thread = looseAlong(line, 0.95, random, 2.6);
    const isFree = thread.every(([x, y, z2]) =>
      [hero, ...seeds].every(({ at, way }) => {
        const off = minus([x, y, z2], at);
        const along = off[0] * way[0] + off[1] * way[1] + off[2] * way[2];
        const beside = length(minus(off, by(way, along)));
        return along < -14 || beside > (along < 4 ? 19 : 15);
      }),
    );
    if (!isFree) continue;
    builder.addShape(`cloud${n}`, thread);
    builder.add('cloud', [0, 0, 0], undefined, {
      shape: `cloud${n}`,
      joined: true,
      tremble: 0.35,
      solid: false,
    });
  }

  // ── What name tags point to ───────────────────────────────────────────────
  const rim = turned(toViewer[5]!, TUBES[1]!.middle);
  builder.point('mother', () => plus(MOTHER, [rim[0], rim[1], FRONT]));
  builder.point('seed', (t) => (t > 0.015 && t < 0.955 ? heroAt(t).at : null));
  builder.point('tip', (t) => (t > GROWS + 0.03 && t < 0.955 ? tipAt(t) : null));
  builder.point('wheel', (t) =>
    t > STACKS && t < 0.955 ? plus(BIRTH, [2 + 0.5 * STACK * movedOn(0, t), 0, 12]) : null,
  );
  const top = turned(spokes[0]!.turn, first);
  builder.point('daughter', (t) =>
    t > NINE + 0.06 && t < 0.955 ? plus(plus(BIRTH, top), [0.4 * LONG * repeat, 8, 4]) : null,
  );

  // ── What swims ────────────────────────────────────────────────────────────
  const fromMother = (x: number, y: number) => Math.hypot(x - MOTHER[0], y - MOTHER[1]);
  const fromSeed = ({ at, way }: Seed, from: number, p: V3) => {
    const off = minus(p, at);
    const along = Math.max(from, off[0] * way[0] + off[1] * way[1] + off[2] * way[2]);
    return length(minus(off, by(way, along)));
  };
  const outside: Room = (x, y, z) =>
    Math.min(
      fromMother(x, y) - RIM - 30,
      Math.max(BIRTH[0] - 34 - x, Math.hypot(y - BIRTH[1], z - BIRTH[2]) - RIM - 4),
      fromSeed(hero, -20, [x, y, z]) - 20,
    );
  /** Few fit into the barrel, and nobody has counted them. */
  const inside: Room = (x, y, z) => Math.min(60 - fromMother(x, y), FRONT - 6 - z);
  return builder.finish([
    {
      ...inAnimalCell(outside),
      usual: 0.065,
      rest: [
        ['malate', 0.35],
        ['aldolase', 0.65],
      ],
    },
    {
      room: inside,
      usual: 0.012,
      known: [],
      rest: [
        ['adk', 0.5],
        ['malate', 0.5],
      ],
    },
  ]);
}
