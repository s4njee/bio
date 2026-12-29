import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import { cordThrough, during, mixed, onTheWay, type Pose, wobble } from './film';
import { ballsAt, restOn } from './rest';
import {
  after,
  about,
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
/** From the middle of the ball to the middle of each E1 and E3, and how much that varies. */
const E1_FAR = 20;
const E3_FAR = 19.3;
const VARIES = 2.4;
/** From one ball of a cord to the next, about. */
const CORD = 0.5;

/** When each step begins, as a part of the loop. */
export const PDH_STEPS = [0, 0.17, 0.36, 0.55, 0.78] as const;

/** Part of an arm that hangs between places that may move. */
interface Cord {
  readonly count: number;
  readonly part: number;
  readonly through: (t: number) => readonly V3[];
}

/** Pyruvate dehydrogenase: swinging arms that carry a load between three enzymes. */
export function pdh(structures: Structures, seed: number): Built {
  const size = [136, 88, 112] as const;
  const [, h] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const anyWay = (): V3 => {
    const y = 2 * random() - 1;
    const a = 2 * Math.PI * random();
    const r = Math.sqrt(1 - y * y);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  const anyTurn = (): Q => after(about(anyWay(), 6.28 * random()), about(UP, 6.28 * random()));
  const core = structures.pdhCore!;
  const listOf = (id: string): V3[] => {
    const all = core.marks[id] as readonly number[];
    return Array.from({ length: all.length / 3 }, (_, i) => [
      all[3 * i]!,
      all[3 * i + 1]!,
      all[3 * i + 2]!,
    ]);
  };
  const [roots, middles] = [listOf('arms'), listOf('middles')];
  // The twelve openings of the ball.
  const openings: V3[] = [];
  const golden = (1 + Math.sqrt(5)) / 2;
  for (const a of [-1, 1]) {
    for (const b of [-golden, golden]) {
      openings.push(unit([0, a, b]), unit([a, b, 0]), unit([b, 0, a]));
    }
  }
  const tip = structures.lipoyl!.marks.tip as number;
  /** Where the load hangs, and where the cord begins, on the end of an arm. */
  const hookOf = ({ at, turn }: Pose): V3 => plus(at, turned(turn!, [0, tip + 0.2, 0]));
  const backOf = ({ at, turn }: Pose): V3 => plus(at, turned(turn!, [0, -1.5, 0]));

  // One ball for each carbon or oxygen, far larger than they are, or nobody would find them.
  builder.addShape('acetyl', [
    [0, 0, 0, 0.95, 0],
    [1.15, 0.5, 0, 0.95, 0],
  ]);
  builder.addShape('pyruvate', [
    [0, 0, 0, 0.95, 0],
    [1.15, 0.5, 0, 0.95, 0],
    [-1.15, 0.5, 0, 0.95, 1],
  ]);
  builder.addShape('co2', [
    [0, 0, 0, 0.95, 0],
    [1.15, 0, 0, 0.8, 1],
    [-1.15, 0, 0, 0.8, 1],
  ]);
  const rope = (count: number): [number, number, number, number, number][] =>
    Array.from({ length: count }, (_, i) => [
      0.8 * (i - (count - 1) / 2),
      0.42 * Math.sin(1.9 * i),
      0.42 * Math.cos(1.9 * i),
      i > count - 3 ? 0.85 : 0.7,
      i > count - 3 ? 1 : 0,
    ]);
  builder.addShape('coa', rope(6));
  builder.addShape('nadh', rope(4));
  for (const part of [0, 1]) builder.addShape(`cord${part}`, [[0, 0, 0, part ? 0.95 : 0.29, part]]);

  /** One complex. In the first, the arms move, and its front is left open. */
  const complex = (middle: V3, turn: Q, first: boolean) => {
    const place = (p: V3) => plus(middle, turned(turn, p));
    builder.add('pdhCore', middle, turn, { tremble: 0.1 });
    const coreBalls = ballsAt(core, middle, turn);
    /** Balls that nothing else may touch: middle and radius. */
    const taken: [V3, number][] = [[middle, 11.8]];
    const isFree = (at: V3, r: number) => taken.every(([o, s]) => length(minus(at, o)) > r + s);
    const hides = (at: V3) => {
      if (!first) return false;
      const [x, y, z] = minus(at, middle);
      return z > 2 && Math.hypot(x, y) < 17;
    };
    const cords: Cord[] = [];
    const ends: ((t: number) => Pose)[] = [];
    const loaded: ((t: number) => Pose)[] = [];

    // E1 and E3 float around the ball, each held by the arm of one copy.
    const free = new Set(roots.keys());
    const takeRoot = (near: V3): number => {
      const root = [...free].reduce((a, b) =>
        length(minus(place(roots[a]!), near)) < length(minus(place(roots[b]!), near)) ? a : b,
      );
      free.delete(root);
      return root;
    };
    // The arm that is followed starts in the front, between the two that it calls at.
    const heroRoot = first ? takeRoot(plus(middle, [0, 4.5, 11])) : -1;
    const held: { id: 'pdhE1' | 'pdhE3'; at: V3; turn: Q; root: number }[] = [];
    const hold = (id: 'pdhE1' | 'pdhE3', count: number, far: number, radius: number) => {
      for (let tries = 0, made = 0; tries < 4000 && made < count; tries++) {
        const way =
          id === 'pdhE3'
            ? unit(plus(openings[Math.floor(12 * random())]!, by(anyWay(), 0.25)))
            : anyWay();
        let at = place(by(way, far + VARIES * (random() + random() + random() - 1.5)));
        // The first of each goes where its arm can be seen.
        if (first && !made) {
          const wish: V3 = id === 'pdhE3' ? [0.78, 0.2, 0.55] : [-0.72, 0.4, 0.55];
          at = plus(middle, by(unit(wish), far));
        }
        if (!isFree(at, radius) || (made && hides(at))) continue;
        const q = anyTurn();
        builder.add(id, at, q, { tremble: 0.2 });
        taken.push([at, radius]);
        held.push({ id, at, turn: q, root: takeRoot(at) });
        made++;
      }
    };
    hold('pdhE3', first ? 6 : 4, E3_FAR, 4.5);
    hold('pdhE1', 21, E1_FAR, 4.7);

    const still = (v: V3) => () => v;
    const cord = (part: number, long: number, through: (t: number) => readonly V3[]) =>
      cords.push({ part, count: Math.ceil(long / CORD), through });
    const knob = (at: (t: number) => V3) => {
      cords.push({ part: 1, count: 1, through: (t) => [at(t), at(t)] });
    };
    const somewhere = (from: V3, reach: number): V3 | null => {
      for (let tries = 0; tries < 60; tries++) {
        const at = plus(from, by(anyWay(), reach * (0.55 + 0.45 * random())));
        const far = length(minus(at, middle));
        if (far > 13.6 && far < 27 && isFree(at, 1.75)) return at;
      }
      return null;
    };

    if (first) {
      const [e1, e3] = [
        held.find(({ id }) => id === 'pdhE1')!,
        held.find(({ id }) => id === 'pdhE3')!,
      ];
      const dock = (to: V3, from: V3, balls: ReturnType<typeof ballsAt>): Pose => {
        const way = unit(minus(to, from));
        const q = between(UP, way);
        return { at: restOn(structures.lipoyl!, q, from, way, balls), turn: q };
      };
      const front = plus(middle, [0, 5, 22]);
      const atE1 = dock(
        e1.at,
        mixed(e1.at, front, 0.75),
        ballsAt(structures.pdhE1!, e1.at, e1.turn),
      );
      const atE3 = dock(
        e3.at,
        mixed(e3.at, front, 0.75),
        ballsAt(structures.pdhE3!, e3.at, e3.turn),
      );
      const own = middles
        .map(place)
        .reduce((a, b) => (dot(a, [0.05, -0.25, 1]) > dot(b, [0.05, -0.25, 1]) ? a : b));
      const atCore = dock(own, plus(middle, by(unit(minus(own, middle)), 20)), coreBalls);
      const via = (a: Pose, b: Pose, lift: number): Pose => ({
        at: plus(mixed(a.at, b.at, 0.5), [0, 0, lift]),
        turn: between(UP, unit(minus(mixed(hookOf(a), hookOf(b), 0.5), plus(middle, [0, 0, 4])))),
      });
      const [, s1, s2, s3, s4] = PDH_STEPS;
      const hero = (t: number): Pose =>
        onTheWay(
          [
            [0, via(atE3, atE1, 1.5)],
            [s1 - 0.03, atE1],
            [s2, atE1],
            [s2 + 0.08, via(atE1, atCore, 5)],
            [s3 - 0.03, atCore],
            [s4 - 0.06, atCore],
            [s4, via(atCore, atE3, 5)],
            [s4 + 0.07, atE3],
            [0.94, atE3],
            [1, via(atE3, atE1, 1.5)],
          ],
          t,
        );
      builder.act('heroArm', (t) => [hero(t)], { shape: 'lipoyl', tremble: 0.1 });
      const [start, out] = [place(roots[heroRoot]!), turned(turn, unit(roots[heroRoot]!))];
      const heroCord = (t: number): V3[] => {
        const end = backOf(hero(t));
        const from = plus(start, by(out, 1.5));
        const bend = plus(mixed(from, end, 0.5), by(plus(out, [0, 0, 0.6]), 1.8));
        return cordThrough([start, from, bend, end], 34);
      };
      builder.act('heroCord', (t) => heroCord(t).map((at) => ({ at })), {
        shape: 'cord0',
        joined: true,
      });

      // What goes in and out. Sizes grow and shrink where things enter an enzyme.
      const [grown, gone] = [1, 0.001];
      const bigger = (t: number, a: number, b: number) => Math.max(gone, during(t, a, b) * grown);
      const outside1 = plus(e1.at, [2, 13, 15]);
      const site1 = hookOf(atE1);
      builder.act('pyruvate', (t) => [
        {
          at: mixed(outside1, site1, during(t, 0.01, s1 - 0.01)),
          turn: about([0, 0, 1], 5 * t),
          size: t < s1 + 0.03 ? bigger(t, 0, 0.04) : 0,
        },
      ]);
      builder.act('co2', (t) => [
        {
          at: mixed(site1, plus(site1, [3, 15, 13]), during(t, s1 + 0.03, s2 + 0.12)),
          turn: about([0, 0, 1], 9 * t),
          size: t < s1 + 0.03 || t > s2 + 0.12 ? 0 : 1 - during(t, s2 + 0.06, s2 + 0.12),
        },
      ]);
      const opening = openings
        .map((one) => turned(turn, one))
        .reduce((a, b) =>
          length(minus(plus(middle, by(a, 11)), hookOf(atCore))) <
          length(minus(plus(middle, by(b, 11)), hookOf(atCore)))
            ? a
            : b,
        );
      const door = plus(middle, by(opening, 12.5));
      const siteInside = plus(middle, by(unit(minus(own, middle)), 7.5));
      const away = plus(door, plus(by(opening, 6), [7, -13, 17]));
      const take = s3 + 0.1;
      const coa = (t: number): V3 =>
        t < take
          ? onTheWay(
              [
                [s2 + 0.05, { at: plus(away, [-14, -3, 0]) }],
                [s3 - 0.02, { at: door }],
                [take - 0.02, { at: siteInside }],
              ],
              t,
            ).at
          : onTheWay(
              [
                [take + 0.01, { at: siteInside }],
                [take + 0.08, { at: door }],
                [0.95, { at: away }],
              ],
              t,
            ).at;
      const coaSize = (t: number) =>
        t < s2 + 0.05 || t > 0.95
          ? 0
          : bigger(t, s2 + 0.05, s2 + 0.09) * (1 - during(t, 0.88, 0.95));
      const coaTurn = about([0, 0, 1], -0.7);
      builder.act('coa', (t) => [{ at: coa(t), turn: coaTurn, size: coaSize(t) }]);
      // The load: on the arm first, and then on coenzyme A.
      builder.act('acetyl', (t) => {
        const onArm = hookOf(hero(t));
        const onCoa = plus(coa(t), turned(coaTurn, [2.9, 0.3, 0]));
        const passing = during(t, take - 0.04, take);
        return [
          {
            at: mixed(onArm, onCoa, passing),
            size: t < s1 + 0.03 ? 0 : t < 0.95 ? (passing < 1 ? 1 : coaSize(t)) : 0,
          },
        ];
      });
      const site3 = hookOf(atE3);
      builder.act('nadh', (t) => [
        {
          at: mixed(site3, plus(site3, [-1, 15, 13]), during(t, s4 + 0.11, 1)),
          turn: about([0, 0, 1], 0.9 + 2 * t),
          size: t < s4 + 0.11 ? 0 : 1 - during(t, 0.95, 1),
        },
      ]);
      const seen = (from: number, to: number, at: (t: number) => V3) => (t: number) =>
        t >= from && t <= to ? at(t) : null;
      builder.point('e1', () => plus(e1.at, [-1, 1, 4]));
      builder.point('e3', () => plus(e3.at, [1, 1, 4]));
      builder.point('core', () => plus(middle, [-5, -5, 9.5]));
      builder.point('arm', (t) => hero(t).at);
      builder.point(
        'pyruvate',
        seen(0.01, s1 + 0.01, (t) => mixed(outside1, site1, during(t, 0.01, s1 - 0.01))),
      );
      builder.point(
        'co2',
        seen(s1 + 0.035, s2 + 0.11, (t) =>
          mixed(site1, plus(site1, [3, 15, 13]), during(t, s1 + 0.03, s2 + 0.12)),
        ),
      );
      builder.point(
        'load',
        seen(s1 + 0.03, take - 0.03, (t) => hookOf(hero(t))),
      );
      builder.point('coa', seen(s2 + 0.07, 0.94, coa));
      builder.point(
        'nadh',
        seen(s4 + 0.115, 0.985, (t) =>
          mixed(site3, plus(site3, [-1, 15, 13]), during(t, s4 + 0.11, 1)),
        ),
      );
      // Nothing else may hang in its way, or in front of it.
      for (let k = 0; k < 60; k++) {
        const at = hero(k / 60).at;
        taken.push([at, 2.8], [plus(at, [0, 0, 4]), 2.8]);
      }
      taken.push([door, 3], [plus(door, [2, -3, 5]), 3]);
    }

    roots.forEach((root, i) => {
      if (i === heroRoot) return;
      const [start, out] = [place(root), turned(turn, unit(root))];
      const holding = held.find((one) => one.root === i);
      let from = plus(start, by(out, 1.6));
      let base: (t: number) => V3;
      if (holding) {
        // The knob in the arm that holds on to it.
        const way = unit(minus(from, holding.at));
        const grip = plus(holding.at, by(way, holding.id === 'pdhE1' ? 4.6 : 4.2));
        const bend = plus(mixed(from, grip, 0.5), by(anyWay(), 1));
        cord(0, length(minus(grip, start)) + 1, still2([start, from, bend, grip]));
        knob(still(grip));
        from = grip;
        base = still(grip);
      } else {
        const rest = plus(from, by(unit(plus(out, by(anyWay(), 0.8))), 2.4 + 2.5 * random()));
        const sway = wobble(random, 0.7);
        base = (t) => plus(rest, sway(t));
        const own = base;
        const near = from;
        cord(0, length(minus(rest, start)) + 0.8, (t) => [start, near, own(t)]);
        knob(own);
        from = rest;
      }
      // Two ends for most arms, and one for those that hold an E3.
      for (let k = holding?.id === 'pdhE3' ? 1 : 0; k < 2; k++) {
        const at = somewhere(from, 6.5);
        if (!at || (hides(at) && random() < 0.85)) break;
        taken.push([at, 1.7]);
        const [q, axis, sway] = [anyTurn(), anyWay(), wobble(random, 1.1)];
        const [begin, beat] = [6.28 * random(), 2 + Math.floor(3 * random())];
        const end = (t: number): Pose => ({
          at: plus(at, sway(t)),
          turn: after(about(axis, 0.5 * Math.sin(2 * Math.PI * beat * t + begin)), q),
        });
        const [before, bend] = [base, by(anyWay(), 1.6)];
        cord(0, length(minus(at, from)) + 1.5, (t) => {
          const [a, b] = [before(t), backOf(end(t))];
          return [a, plus(mixed(a, b, 0.5), bend), b];
        });
        ends.push(end);
        if (random() < 0.45) loaded.push((t) => ({ at: hookOf(end(t)) }));
        base = (t) => backOf(end(t));
        from = at;
      }
    });

    const beads = (part: number) => (t: number) =>
      cords
        .filter((one) => one.part === part)
        .flatMap(({ count, through }) => cordThrough(through(t), count).map((at) => ({ at })));
    const show = (
      id: string,
      poses: (t: number) => Pose[],
      options: { shape?: string; joined?: boolean; tremble?: number },
    ) => {
      if (first) builder.act(id, poses, options);
      else
        for (const { at, turn: q } of poses(0))
          builder.add(id, at, q, { ...options, solid: false });
    };
    show('lipoyl', (t) => ends.map((one) => one(t)), { tremble: 0.15 });
    show('acetyl', (t) => loaded.map((one) => one(t)), { tremble: 0.15 });
    show('pdhLinker', beads(0), { shape: 'cord0', joined: true });
    show('pdhLinker', beads(1), { shape: 'cord1', joined: true });
  };
  const still2 = (list: readonly V3[]) => () => list;

  const places: V3[] = [
    [0, 3, 24],
    [-44, 14, -28],
    [42, 16, -26],
  ];
  places.forEach((at, i) => complex(at, anyTurn(), i === 0));

  return builder.finish([
    {
      // The arms push nobody away, so the crowd is kept out of their reach.
      room: (x, y, z) =>
        Math.min(
          h / 2 - Math.abs(y),
          ...places.map((at) => length(minus([x, y, z], at)) - 26),
          Math.hypot(x, y - 3) - (z > 24 ? 30 : 0),
        ),
      usual: 0.1,
      known: [],
      rest: [
        ['citrate', 0.45],
        ['malate', 0.35],
        ['adk', 0.2],
      ],
    },
  ]);
}
