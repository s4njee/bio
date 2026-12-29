import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import { during, mixed, mixedTurn, type Pose, wobble } from './film';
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
  turned,
  unit,
  type V3,
} from './turns';

const UP: V3 = [0, 1, 0];
/** When each step begins, as a part of the loop. */
export const CLOT_STEPS = [0, 0.1, 0.26, 0.38, 0.55, 0.75, 0.91] as const;

/** From one molecule to the next in a strand, in nm. The other strand is half of that further on. */
const LONG = 45;
/** Between the two strands of a pair. */
const PAIR = 5.4;
/** Between the pairs in a fibre. */
const APART = 13;

/** Places in a pair of strands that lies along y. The holes of each strand face the other. */
function strandsOf(from: number, to: number): { at: V3; turn: Q }[] {
  const all: { at: V3; turn: Q }[] = [];
  for (let k = from; k <= to; k++) {
    all.push({ at: [-PAIR / 2, LONG * k, 0], turn: about(UP, 0) });
    all.push({ at: [PAIR / 2, LONG * (k + 0.5), 0], turn: about(UP, Math.PI) });
  }
  return all;
}

/** Blood clots: fibrinogen is cut, lines up by halves, and gathers into fibres. */
export function clot(structures: Structures, seed: number): Built {
  const size = [200, 150, 96] as const;
  const [w, h, d] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const anyWay = (): V3 => unit([random() - 0.5, random() - 0.5, random() - 0.5]);

  // The fibre in front, a little askew.
  const at: V3 = [0, 2, 20];
  const lies = about([0, 0, 1], -Math.PI / 2 + 0.2);
  const axis = turned(lies, UP);
  const inFibre = (p: V3): V3 => plus(at, turned(lies, p));

  // The pair of strands that is built one by one, from the middle outwards.
  const first = strandsOf(-2, 2).sort((a, b) => Math.abs(a.at[1]) - Math.abs(b.at[1]));
  const last = first.map((one) => ({ at: inFibre(one.at), turn: after(lies, one.turn) }));

  /** How near two rods come to each other, roughly. */
  const near = (a: { at: V3; way: V3 }, b: { at: V3; way: V3 }) => {
    let least = Infinity;
    for (let i = -3; i <= 3; i++) {
      for (let j = -3; j <= 3; j++) {
        const gap = minus(plus(a.at, by(a.way, 7.5 * i)), plus(b.at, by(b.way, 7.5 * j)));
        least = Math.min(least, length(gap));
      }
    }
    return least;
  };
  const free: { at: V3; way: V3 }[] = [{ at: [2, 6, 27], way: unit([0.86, 0.45, 0.1]) }];
  for (let tries = 0; free.length < last.length && tries < 20000; tries++) {
    const one = {
      at: [130 * (random() - 0.5), 84 * (random() - 0.5), 4 + 34 * random()] as V3,
      way: unit([random() - 0.5, random() - 0.5, 0.5 * (random() - 0.5)]),
    };
    if (free.every((other) => near(one, other) > 9)) free.push(one);
  }
  while (free.length < last.length) free.push({ at: [70, -40, 0], way: UP });
  // The nearest free one goes to each place, and the ways are turned so that none has to flip.
  const starts = last.map((goal, i) => {
    const way = turned(goal.turn, UP);
    let pick = 0;
    if (i > 0) {
      free.forEach((one, k) => {
        if (length(minus(one.at, goal.at)) < length(minus(free[pick]!.at, goal.at))) pick = k;
      });
    }
    const [one] = free.splice(pick, 1);
    const own = dot(one!.way, way) < 0 ? by(one!.way, -1) : one!.way;
    return { at: one!.at, turn: after(between(way, own), goal.turn) };
  });
  const sways = starts.map(() => wobble(random, 1.1));
  const comes = (i: number) => (i ? 0.26 + 0.024 * (i - 1) : 0.24);
  const goes = (t: number) => 1 - during(t, 0.965, 0.995);
  const there = (t: number) => Math.max(0.001, during(t, 0, 0.025)) * goes(t);

  const moleculeAt = (i: number, t: number): Pose => {
    const [start, goal] = [starts[i]!, last[i]!];
    const u = during(t, comes(i), comes(i) + 0.085);
    const between = mixed(plus(start.at, sways[i]!(t)), goal.at, u);
    return {
      at: plus(between, [0, 0, 9 * Math.sin(Math.PI * u)]),
      turn: mixedTurn(start.turn, goal.turn, u),
      size: there(t),
    };
  };
  const onIt = (pose: Pose, p: V3): V3 => plus(pose.at, turned(pose.turn!, p));
  builder.act('fibrin', (t) => last.map((_, i) => moleculeAt(i, t)), { tremble: 0.05 });

  // Covers on the middle, with the knobs under them.
  const KNOBS: V3[] = [
    [1.9, 1.1, -1.9],
    [1.9, -1.1, 1.9],
  ];
  const cuts = (i: number) => (i ? comes(i) - 0.035 : 0.19);
  builder.addShape('knob', [
    [0, 0, 0, 0.95, 0],
    [1, 0, 0, 0.75, 0],
  ]);
  builder.addShape('cover', [
    [0.2, -1, 0.3, 1, 0],
    [1.3, 0, 0, 1.15, 0],
    [0.6, 1, -0.4, 1, 0],
    [1.4, 1.7, 0.6, 0.85, 0],
  ]);
  builder.act('knob', (t) =>
    last.flatMap((_, i) => {
      const pose = moleculeAt(i, t);
      return KNOBS.map((p) => ({ ...pose, at: onIt(pose, p) }));
    }),
  );
  const offWays = last.map(() =>
    KNOBS.map(() => plus(by(anyWay(), 9), [0, 5 * (random() - 0.5), 15])),
  );
  builder.act('cover', (t) =>
    last.flatMap((_, i) => {
      const pose = moleculeAt(i, t);
      return KNOBS.map((p, k) => {
        const u = during(t, cuts(i) + 0.02 * k, cuts(i) + 0.02 * k + 0.13);
        return {
          at: plus(onIt(pose, p), by(offWays[i]![k]!, u)),
          turn: pose.turn!,
          size: u >= 1 ? 0 : there(t) * (1 - during(u, 0.6, 1)),
        };
      });
    }),
  );

  // Thrombin goes from one to the next. In its own frame it sits just where it was caught.
  const rounds = [0, 1, 2].map((k) => last.map((_, i) => i).filter((i) => i % 3 === k));
  const doors: [V3, V3][] = [
    [
      [18, 34, 40],
      [70, 38, 30],
    ],
    [
      [-52, 34, 36],
      [-80, -30, 30],
    ],
    [
      [48, -34, 36],
      [20, -52, 34],
    ],
  ];
  const anyWaySteady = doors.map(anyWay);
  const stay = (i: number): [number, number] =>
    i ? [cuts(i) - 0.012, cuts(i) + 0.012] : [0.13, 0.225];
  const thrombinAt = (t: number): Pose[] =>
    rounds.map((round, k) => {
      const stops: { from: number; to: number; pose: Pose }[] = [
        { from: 0, to: 0.02, pose: { at: doors[k]![0], turn: about(anyWaySteady[k]!, 1.2) } },
        ...round.map((i) => {
          const [from, to] = stay(i);
          return { from, to, pose: moleculeAt(i, t) };
        }),
        { from: 0.6, to: 1, pose: { at: doors[k]![1], turn: about(anyWaySteady[k]!, 2) } },
      ];
      const next = stops.findIndex(({ to }) => t <= to);
      const [a, b] = [stops[Math.max(0, next - 1)]!, stops[next]!];
      const u = during(t, a.to, b.from);
      return {
        at: plus(mixed(a.pose.at, b.pose.at, u), [0, 0, 8 * Math.sin(Math.PI * u)]),
        turn: mixedTurn(a.pose.turn!, b.pose.turn!, u),
        size: t > 0.6 ? 0 : Math.max(0.001, during(t, 0, 0.025)) * (1 - during(t, 0.55, 0.6)),
      };
    });
  builder.act('thrombin', thrombinAt);
  builder.point('thrombin', (t) =>
    t > 0.01 && t < 0.57 ? onIt(thrombinAt(t)[0]!, [0, 1.5, -3.4]) : null,
  );

  // More pairs of strands come alongside, 13 nm from one to the next.
  const others = [
    { x: APART, z: 0, from: [48, 4], when: 0.55 },
    { x: -APART, z: 0, from: [-50, 6], when: 0.585 },
    { x: APART / 2, z: -11.3, from: [40, -20], when: 0.61 },
    { x: -APART / 2, z: -11.3, from: [-44, -18], when: 0.635 },
    { x: 1.5 * APART, z: -11.3, from: [52, -14], when: 0.655 },
    { x: -1.5 * APART, z: -11.3, from: [-52, -14], when: 0.67 },
  ].map((one) => ({ ...one, tilt: 0.12 * (random() - 0.5), slide: 30 * (random() - 0.5) }));
  const pieces = strandsOf(-2, 2);
  builder.act(
    'fibrin',
    (t) =>
      others.flatMap(({ x, z, from, when, tilt, slide }) => {
        const u = during(t, when, when + 0.085);
        const turn = about([0, 0, 1], tilt * (1 - u));
        const shift: V3 = [x + from[0]! * (1 - u), slide * (1 - u), z + from[1]! * (1 - u)];
        const size = t < 0.47 ? 0 : Math.max(0.001, during(t, 0.47, 0.53)) * goes(t);
        return pieces.map((one) => ({
          at: inFibre(plus(shift, turned(turn, one.at))),
          turn: after(lies, after(turn, one.turn)),
          size,
        }));
      }),
    { tremble: 0.05 },
  );

  // Factor XIII runs along and ties the ends together.
  const RUN = [0.76, 0.9] as const;
  const alongAt = (t: number) => -78 + (156 * (t - RUN[0])) / (RUN[1] - RUN[0]);
  builder.act('tier', (t) =>
    [-1, 1].map((side) => {
      const y = Math.max(-78, Math.min(78, alongAt(t)));
      return {
        at: inFibre([8 * side + 1.5 * Math.sin(0.5 * y + side), y + 5 * side, 8.5]),
        turn: after(lies, about(UP, 0.12 * y + side)),
        size: during(t, RUN[0] - 0.02, RUN[0]) * (1 - during(t, RUN[1], RUN[1] + 0.03)),
      };
    }),
  );
  builder.addShape('fibrinTie', [
    [-1.5, 0, 0, 0.9, 0],
    [0, 0, 0.4, 1.1, 0],
    [1.5, 0, 0, 0.9, 0],
  ]);
  const acrossGap = after(lies, about([0, 0, 1], Math.PI / 2));
  const ties = [{ x: 0, z: 0 }, ...others.slice(0, 2)].flatMap(({ x, z }) =>
    [-2, -1, 0, 1].flatMap((k): V3[] => [
      [x - PAIR / 2, LONG * (k + 0.5), z + 3.6],
      [x + PAIR / 2, LONG * (k + 1), z + 3.6],
    ]),
  );
  builder.act('fibrinTie', (t) =>
    ties.map((p) => ({
      at: inFibre(p),
      turn: acrossGap,
      size: t < RUN[0] ? 0 : during(alongAt(t), p[1], p[1] + 8) * goes(t),
    })),
  );

  // What the name tags point to. The first rod is followed from the beginning.
  const seen = (from: number, to: number, p: (t: number) => V3 | null) => (t: number) =>
    t >= from && t <= to ? p(t) : null;
  const second = last.findIndex((_, i) => i > 0 && first[i]!.at[1] > 0);
  builder.point(
    'rod',
    seen(0.01, 0.97, (t) => onIt(moleculeAt(0, t), [0, -9, 0])),
  );
  builder.point(
    'nextRod',
    seen(0.01, 0.97, (t) => onIt(moleculeAt(second, t), [0, 9, 0])),
  );
  builder.point(
    'cover',
    seen(0.01, cuts(0) + 0.08, (t) =>
      plus(
        onIt(moleculeAt(0, t), KNOBS[0]!),
        by(offWays[0]![0]!, during(t, cuts(0), cuts(0) + 0.13)),
      ),
    ),
  );
  builder.point(
    'knob',
    seen(cuts(0) + 0.03, 0.6, (t) => onIt(moleculeAt(0, t), KNOBS[1]!)),
  );
  builder.point(
    'ends',
    seen(0.4, 0.97, () => inFibre([-PAIR / 2, LONG / 2, 3])),
  );
  builder.point(
    'pair',
    seen(0.5, 0.97, (t) => {
      const u = during(t, others[0]!.when, others[0]!.when + 0.085);
      return inFibre([APART + 48 * (1 - u), -14, 3 + 4 * (1 - u)]);
    }),
  );
  builder.point(
    'tie',
    seen(0.8, 0.97, () => inFibre([-PAIR / 2, -LONG / 2, 4])),
  );
  builder.point(
    'tier',
    seen(RUN[0], RUN[1], (t) => {
      const y = Math.max(-78, Math.min(78, alongAt(t)));
      return Math.abs(y) < 55 ? inFibre([8 + 1.5 * Math.sin(0.5 * y + 1), y + 5, 8.5]) : null;
    }),
  );
  builder.point('net', () => [17, -38, -24]);

  // The rest of the net, further back and already done.
  const net = [
    { at: [-34, 4, -30] as V3, lies: about([0, 0, 1], 0.55) },
    { at: [40, -4, -34] as V3, lies: about([0, 0, 1], -0.5) },
    { at: [4, 40, -38] as V3, lies: about([0, 0, 1], 1.35) },
  ];
  for (const { at: middle, lies: turn } of net) {
    for (const [x, z] of [
      [-6.5, 0],
      [6.5, 0],
      [0, 9],
    ] as const) {
      for (const one of strandsOf(-2, 1)) {
        const p = plus(middle, turned(turn, plus(one.at, [x, 11, z])));
        if (Math.abs(p[0]) > w / 2 + 12 || Math.abs(p[1]) > h / 2 + 12) continue;
        builder.add('fibrin', p, after(turn, one.turn), { tremble: 0.1, solid: false });
      }
    }
  }

  const awayFrom = (p: V3, through: V3, way: V3) => {
    const off = minus(p, through);
    return length(minus(off, by(way, dot(off, way))));
  };
  return builder.finish([
    {
      room: (x, y, z) =>
        Math.min(
          w / 2 - Math.abs(x),
          h / 2 - Math.abs(y),
          d / 2 - Math.abs(z),
          // What acts pushes nobody away, so the crowd is kept out of its reach.
          -4 - z,
          awayFrom([x, y, z], at, axis) - 24,
          ...net.map((one) => awayFrom([x, y, z], one.at, turned(one.lies, UP)) - 15),
        ),
      usual: 0.05,
      known: [
        ['albumin', 360_000],
        ['antibody', 40_000],
      ],
      rest: [['albumin', 1]],
    },
  ]);
}
