import type { Shape, Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import { cordBetween, cordThrough, during, mixed, mixedTurn, type Pose, wobble } from './film';
import { ballsAt, restOn } from './rest';
import {
  about,
  after,
  between,
  by,
  length,
  minus,
  plus,
  type Q,
  STILL,
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';

const UP: V3 = [0, 1, 0];
/** Turns the broad side of a synthase to the front. */
const FACING: Q = about(UP, -Math.PI / 2);
/** Its two halves are alike, half a turn apart. */
const OTHER: Q = about(UP, Math.PI);
/** From one ball of a fat to the next. Each stands for two carbons. */
const PAIR = 0.86;
const ROUNDS = 7;

/** The first round is slow, the other six are fast, and then the fat is cut off. */
const FIRST = 0.36;
const REST = 0.5;
const CUT = FIRST + REST;
const roundAt = (k: number): readonly [from: number, long: number] =>
  k === 0 ? [0, FIRST] : [FIRST + ((k - 1) * REST) / (ROUNDS - 1), REST / (ROUNDS - 1)];

/** When the shuttle gets to each stop and leaves it, as a part of one round. */
const STOPS = {
  fetch: [0.06, 0.16],
  join: [0.24, 0.35],
  first: [0.43, 0.52],
  water: [0.6, 0.68],
  second: [0.75, 0.82],
  park: [0.935, 0.965],
} as const;
type Stop = keyof typeof STOPS;

/** When each step begins, as a part of the loop. */
export const FAT_STEPS = [
  0,
  FIRST * 0.18,
  FIRST * 0.38,
  FIRST * 0.55,
  FIRST * 0.71,
  FIRST,
  CUT,
] as const;

/** How long the fat is at a moment, in carbons. */
export const carbonsAt = (t: number): number =>
  2 +
  2 *
    Array.from({ length: ROUNDS }, (_, k) => roundAt(k)).filter(
      ([from, long]) => t >= from + long * 0.33,
    ).length;

/** Fatty acid synthase: a shuttle takes a fat from stop to stop, until it has 16 carbons. */
export function fat(structures: Structures, seed: number): Built {
  const size = [92, 64, 70] as const;
  const [w, h, d] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const spot = (id: string, mark: string, i = 0): V3 => {
    const all = structures[id]!.marks[mark] as readonly number[];
    return [all[3 * i]!, all[3 * i + 1]!, all[3 * i + 2]!];
  };
  const body = structures.synthaseFat!;
  const bodyBalls = ballsAt(body, [0, 0, 0], STILL);

  // The shuttle by itself: its middle at the origin, and its tip along x.
  const measured = (id: string): Pose => {
    const mid = spot(id, 'middle');
    const x = unit(minus(spot(id, 'tip'), mid));
    const side = minus(spot(id, 'end'), mid);
    const y = unit(minus(side, by(x, side[0] * x[0] + side[1] * x[1] + side[2] * x[2])));
    return { at: mid, turn: toAxes(x, y) };
  };
  const from = measured('shuttleWater');
  const [qx, qy, qz, qw] = from.turn!;
  const back: Q = [-qx, -qy, -qz, qw];
  const knob: Shape = structures.shuttleWater!;
  builder.addShape(
    'shuttle',
    ballsAt(knob, [0, 0, 0], STILL).map(([p, r]) => [...turned(back, minus(p, from.at)), r, 0]),
  );
  const own = builder.shape('shuttle');
  const long = length(minus(spot('shuttleWater', 'tip'), from.at)) + 0.5;
  const hookOf = ({ at, turn }: Pose): V3 => plus(at, turned(turn!, [long, 0, 0]));
  /** In life the fat is tucked into the machine. Here it hangs in front, to be seen. */
  const holdOf = ({ at }: Pose): V3 => plus(at, [2.3, -0.5, 1.3]);
  const dockAt = (target: V3, way: V3, others: ReturnType<typeof ballsAt>): Pose => {
    const turn = between([1, 0, 0], way);
    return { at: restOn(own, turn, plus(target, by(way, -11)), way, others), turn };
  };

  // Its stops. Three were caught in structures, and the others are laid on by hand.
  const loader = bodyBalls.filter(([p], i) => body.parts[i] === 2 && p[2] < 0);
  const loaderAt = by(
    loader.reduce<V3>((sum, [p]) => plus(sum, p), [0, 0, 0]),
    1 / loader.length,
  );
  const cutterAt: V3 = [5.4, -3.2, -11.4];
  const cutterTurn = about([1, 0, 0], 0.6);
  const cutterBalls = ballsAt(structures.cutter!, cutterAt, cutterTurn);
  const atCutter = dockAt(cutterAt, unit([-0.45, -0.1, -0.9]), cutterBalls);
  const joining = measured('shuttleJoin');
  const stops: Record<Stop, Pose> = {
    fetch: dockAt(loaderAt, unit([-0.8, -0.45, 0.1]), bodyBalls),
    join: joining,
    first: dockAt(spot('synthaseFat', 'firstReduction', 1), unit([-0.9, 0.3, -0.1]), bodyBalls),
    water: from,
    second: measured('shuttleSecond'),
    park: joining,
  };
  // The way of the shuttle through the whole loop, before it is turned to the front.
  interface Stay {
    readonly from: number;
    readonly to: number;
    readonly pose: Pose;
  }
  const stays: Stay[] = [{ from: 0, to: 0, pose: joining }];
  const order = Object.keys(STOPS) as Stop[];
  for (let k = 0; k < ROUNDS; k++) {
    const [start, lasts] = roundAt(k);
    for (const stop of order) {
      if (k === ROUNDS - 1 && stop === 'park') continue;
      const [arrive, leave] = STOPS[stop];
      // In the fast rounds it stays for half as long, and has more time for the way.
      const less = k ? (leave - arrive) / 4 : 0;
      stays.push({
        from: start + lasts * (arrive + less),
        to: start + lasts * (leave - less),
        pose: stops[stop],
      });
    }
  }
  stays.push(
    { from: CUT + 0.03, to: CUT + 0.06, pose: atCutter },
    { from: 1, to: 1, pose: joining },
  );
  const shuttleAt = (t: number): Pose => {
    const next = stays.findIndex(({ to }) => t <= to);
    const [a, b] = [stays[Math.max(0, next - 1)]!, stays[next]!];
    const u = b.from > a.to ? during(t, a.to, b.from) : 1;
    // It swings out to the front on its way, and not through the machine.
    const swing = a.pose === b.pose ? 0 : 4 * u * (1 - u);
    return {
      at: plus(mixed(a.pose.at, b.pose.at, u), by([3.4, -0.4, 0], swing)),
      turn: mixedTurn(a.pose.turn!, b.pose.turn!, u),
    };
  };

  /** Where a fat waits while the shuttle fetches the next piece. */
  const parked: V3 = [4.2, -2.4, -0.6];
  /** When the piece of round `k` is on the shuttle, and when it is joined on. */
  const fetched = (k: number) => roundAt(k)[0] + roundAt(k)[1] * 0.11;
  const joined = (k: number) => roundAt(k)[0] + roundAt(k)[1] * 0.31;
  const letGo = CUT + 0.045;
  const wave = wobble(random, 0.35);
  /** The end of the fat that is held. */
  const heldAt = (t: number): V3 => {
    if (t >= letGo) {
      const free = during(t, letGo, 0.99);
      return plus(holdOf(atCutter), by([5.5, -4.5, 7.5], free));
    }
    const k = Math.max(
      0,
      Array.from({ length: ROUNDS }, (_, i) => i).findLastIndex((i) => t >= roundAt(i)[0]),
    );
    const [start, lasts] = roundAt(k);
    const u = (t - start) / lasts;
    if (u < 0.31) return parked;
    if (u < 0.35) return mixed(parked, holdOf(shuttleAt(t)), during(u, 0.31, 0.35));
    if (k === ROUNDS - 1 || u < 0.94) return holdOf(shuttleAt(t));
    return mixed(holdOf(shuttleAt(t)), parked, during(u, 0.94, 0.99));
  };
  const lean = unit([0.12, -0.3, 0.95]);
  /** The middle of the ball that is `i` from the held end. */
  const inFat = (t: number, i: number): V3 => {
    const bend = 0.035 * i * i;
    const zig = Math.cos(Math.PI * i) * 0.2;
    const sway = by(wave(t), i / 5);
    return plus(
      plus(heldAt(t), by(lean, PAIR * i)),
      plus([0.15 * bend, zig - bend, zig - 0.2 * bend], sway),
    );
  };
  /** Ball 0 is there from the beginning, and ball k + 1 comes in round k. */
  const pieceAt = (j: number, t: number): Pose => {
    const done = 1 - during(t, 0.95, 0.985);
    const later = Array.from({ length: ROUNDS }, (_, k) => k)
      .filter((k) => k + 1 > j)
      .reduce((sum, k) => sum + during(t, joined(k), joined(k) + 0.04 * roundAt(k)[1]), 0);
    if (j === 0) {
      return { at: inFat(t, later), size: t < 0.95 ? Math.max(0.001, during(t, 0, 0.02)) : done };
    }
    const k = j - 1;
    if (t < roundAt(k)[0] + 0.004) return { at: loaderAt, size: 0 };
    const onKnob = holdOf(shuttleAt(t));
    if (t < fetched(k)) {
      const outside = plus(holdOf(stops.fetch), [7, -7, -4]);
      const [start] = roundAt(k);
      return {
        at: mixed(outside, onKnob, during(t, start, fetched(k))),
        size: Math.max(0.001, during(t, start, start + 0.02 * (k ? 0.3 : 1))),
      };
    }
    const joins = during(t, joined(k), joined(k) + 0.04 * roundAt(k)[1]);
    return { at: mixed(onKnob, inFat(t, later), joins), size: done };
  };

  builder.addShape('piece', [[0, 0, 0, 0.62, 0]]);
  builder.addShape('newPiece', [[0, 0, 0, 0.63, 0]]);
  builder.addShape('fatCord', [[0, 0, 0, 0.26, 0]]);
  builder.addShape('water', [
    [0, 0, 0, 0.75, 0],
    [0.62, 0.45, 0, 0.5, 1],
    [-0.62, 0.45, 0, 0.5, 1],
  ]);
  builder.addShape('co2', [
    [0, 0, 0, 0.75, 0],
    [0.95, 0, 0, 0.65, 1],
    [-0.95, 0, 0, 0.65, 1],
  ]);
  builder.addShape(
    'nadph',
    Array.from({ length: 4 }, (_, i) => [
      0.75 * (i - 1.5),
      0.38 * Math.sin(1.9 * i),
      0.38 * Math.cos(1.9 * i),
      i > 2 ? 0.75 : 0.62,
      i > 2 ? 1 : 0,
    ]),
  );

  // The one in front.
  const at: V3 = [0, 3, 14];
  const place = (p: V3) => plus(at, turned(FACING, p));
  const facing = (pose: Pose): Pose => ({
    ...pose,
    at: place(pose.at),
    turn: after(FACING, pose.turn ?? STILL),
  });
  const root = spot('synthaseFat', 'cords', 1);
  const handleOf = ({ at: p, turn }: Pose): V3 => plus(p, turned(turn!, [-1.1, 0.4, 0]));
  builder.add('synthaseFat', at, FACING, { tremble: 0.05 });
  builder.act('shuttle', (t) => [facing(shuttleAt(t))], { tremble: 0.05 });
  const cutterSway = wobble(random, 0.3);
  const cutterNow = (t: number): V3 =>
    plus(cutterAt, by(cutterSway(t), 1 - during(t, CUT - 0.03, CUT) + during(t, 0.96, 1)));
  builder.act('cutter', (t) => [facing({ at: cutterNow(t), turn: cutterTurn })]);
  builder.act(
    'fatCord',
    (t) => {
      const handle = handleOf(shuttleAt(t));
      return [
        ...cordBetween(root, handle, [1, 0.2, -0.3], 34, 11.5),
        ...cordBetween(handle, cutterNow(t), [0.6, -1, -0.2], 34, 13.5),
      ].map((p) => ({ at: place(p) }));
    },
    { joined: true },
  );
  builder.act('fat', (t) => Array.from({ length: ROUNDS + 1 }, (_, j) => facing(pieceAt(j, t))), {
    shape: 'piece',
  });
  // The newest piece in another colour, a little larger than the one that it covers.
  builder.act('newPiece', (t) => {
    const k = Math.max(
      0,
      Array.from({ length: ROUNDS }, (_, i) => i).findLastIndex((i) => t >= roundAt(i)[0]),
    );
    const pose = pieceAt(k + 1, t);
    return [facing({ ...pose, size: t > CUT ? 0 : (pose.size ?? 1) * 1.04 })];
  });

  // Small things that come and go, in the first round only.
  const hop = (id: string, tag: string, begins: number, ends: number, a: V3, b: V3) => {
    const fades = 0.2 * (ends - begins);
    const now = (t: number) => mixed(a, b, during(t, begins, ends));
    builder.point(tag, (t) => (t > begins && t < ends ? place(now(t)) : null));
    builder.act(id, (t) => [
      facing({
        at: now(t),
        turn: after(about([1, 0, 0], 0.5 + 12 * t), about(UP, Math.PI / 2)),
        size:
          t < begins || t > ends
            ? 0
            : Math.max(
                0.001,
                Math.min(during(t, begins, begins + fades), during(t, ends, ends - fades)),
              ),
      }),
    ]);
  };
  const [reduce1, dries, reduce2] = [
    hookOf(stops.first),
    hookOf(stops.water),
    hookOf(stops.second),
  ];
  const inFirst = (u: number) => FIRST * u;
  hop(
    'co2',
    'co2',
    inFirst(0.31),
    inFirst(0.5),
    hookOf(joining),
    plus(hookOf(joining), [9, -8, 6]),
  );
  hop('nadph', 'nadph1', inFirst(0.36), inFirst(0.48), plus(reduce1, [7, 8, -5]), reduce1);
  hop('water', 'water', inFirst(0.63), inFirst(0.82), dries, plus(dries, [10, -3, 9]));
  hop('nadph', 'nadph2', inFirst(0.68), inFirst(0.8), plus(reduce2, [7, 8, 4]), reduce2);

  // What the name tags point to: the parts on the side where the shuttle works, and what moves.
  const partAt = (part: number): V3 => {
    const all = bodyBalls.map(([p]) => p);
    const own = all.filter((p, i) => body.parts[i] === part && p[2] < 0);
    const mid = by(
      own.reduce<V3>((sum, p) => plus(sum, p), [0, 0, 0]),
      1 / own.length,
    );
    const off = (p: V3, q: V3) => Math.hypot(p[1] - q[1], p[2] - q[2]);
    // One that is seen from the front, also while the shuttle is there, and near the middle.
    const score = (p: V3) =>
      off(p, mid) +
      (all.some((q) => q[0] > p[0] + 0.2 && off(p, q) < 1) ? 20 : 0) +
      (Object.values(stops).some((stop) => off(p, stop.at) < 2.2) ? 10 : 0);
    return own.reduce((a, b) => (score(a) < score(b) ? a : b));
  };
  for (const [id, part] of [
    ['joins', 0],
    ['loads', 2],
    ['dries', 3],
    ['finishes', 4],
    ['reduces', 5],
  ] as const) {
    const p = place(partAt(part));
    builder.point(id, () => p);
  }
  builder.point('shuttle', (t) => place(shuttleAt(t).at));
  builder.point('cutter', (t) => place(plus(cutterNow(t), [2, 0.5, 0])));
  builder.point('fat', (t) => {
    const far = Math.min(carbonsAt(t) / 2 - 1, 3);
    return t < 0.01 || t > 0.95 ? null : place(inFat(t, far));
  });
  builder.point('newPiece', (t) => {
    const k = Math.floor(
      Array.from({ length: ROUNDS }, (_, i) => i).findLastIndex((i) => t >= roundAt(i)[0]),
    );
    const [start, lasts] = roundAt(k);
    const u = (t - start) / lasts;
    return t > CUT || u < 0.03 ? null : place(pieceAt(k + 1, t).at);
  });

  /** Others, at work behind it. */
  const other = (where: V3, turn: Q, stop: Stop, pairs: number) => {
    const put = (q: Q, here: Stop, many: number) => {
      const go = (p: V3) => plus(where, turned(q, p));
      const pose = stops[here];
      builder.add('shuttle', go(pose.at), after(q, pose.turn!), { tremble: 0.15, solid: false });
      builder.add('cutter', go(cutterAt), after(q, cutterTurn), { tremble: 0.15 });
      const cords = [
        ...cordThrough(
          [root, plus(mixed(root, handleOf(pose), 0.5), [2, 0, 0]), handleOf(pose)],
          24,
        ),
        ...cordBetween(handleOf(pose), cutterAt, [0.6, -1, -0.2], 34, 13.5),
      ];
      for (const p of cords) builder.add('fatCord', go(p), STILL, { joined: true, solid: false });
      for (let i = 0; i < many; i++) {
        const p = plus(holdOf(pose), by(lean, PAIR * i));
        builder.add('fat', go(p), STILL, { shape: 'piece', tremble: 0.05, solid: false });
      }
    };
    builder.add('synthaseFat', where, turn, { tremble: 0.08 });
    put(turn, stop, pairs);
    put(after(turn, OTHER), 'second', 4);
  };
  const tilted = (a: number, b: number) => after(about([1, 0, 0], b), after(about(UP, a), FACING));
  other([-24, 13, -16], tilted(0.7, 0.3), 'water', 3);
  other([4, 19, -22], tilted(-0.3, 0.2), 'join', 2);
  other([25, 11, -14], tilted(-0.6, -0.3), 'second', 6);
  other([-23, -13, -14], tilted(-0.4, 0.5), 'first', 5);
  other([3, -16, -20], tilted(0.2, -0.4), 'water', 4);
  other([25, -13, -10], tilted(0.8, 0.4), 'join', 7);

  return builder.finish([
    {
      room: (x, y, z) =>
        Math.min(
          w / 2 - Math.abs(x),
          h / 2 - Math.abs(y),
          d / 2 - Math.abs(z),
          // The shuttle pushes nobody away, so the crowd is kept out of its reach.
          Math.hypot(x - at[0], y - at[1]) - (z > -4 ? 17 : 0),
        ),
      usual: 0.07,
      known: [],
      rest: [
        ['malate', 0.35],
        ['adk', 0.3],
        ['aldolase', 0.2],
        ['hsp90', 0.15],
      ],
    },
  ]);
}
