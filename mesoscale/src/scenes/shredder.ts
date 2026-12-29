import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import { curveThrough } from './curves';
import { cordBetween, during, mixed, mixedTurn, onTheWay, type Pose, wobble } from './film';
import { ballsAt } from './rest';
import { about, after, by, length, minus, plus, type Q, STILL, unit, type V3 } from './turns';

const UP: V3 = [0, 1, 0];
/** When each step begins, as a part of the loop. */
export const SHREDDER_STEPS = [0, 0.13, 0.26, 0.4, 0.6, 0.88] as const;
const [, CAUGHT, TAG_OFF] = SHREDDER_STEPS;

/** Amino acids for each ball of the chain, and how long that is when it is stretched. */
const STEP = 0.98;
/** Loose balls at the end that goes in first. */
const TAIL = 7;
/** Balls in each piece that is cut off: about nine amino acids. */
const PIECE = 3;
/** How long a piece takes from the blades to the outside. */
const LEAVES = 0.17;

/** A proteasome, cut open, takes a tagged protein apart. */
export function shredder(structures: Structures, seed: number): Built {
  const size = [104, 72, 78] as const;
  const [w, h, d] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const body = structures.shredder!;
  const listOf = (id: string, mark: string): V3[] => {
    const all = structures[id]!.marks[mark] as readonly number[];
    return Array.from({ length: all.length / 3 }, (_, i) => [
      all[3 * i]!,
      all[3 * i + 1]!,
      all[3 * i + 2]!,
    ]);
  };
  const anyWay = (): V3 => unit([random() - 0.5, random() - 0.5, random() - 0.5]);

  // The front half is left out, and so is what stands before the tag.
  const tagBalls = ballsAt(structures.tagOnCutter!, [0, 0, 0], STILL);
  const tagAt = by(
    tagBalls.reduce<V3>((sum, [p]) => plus(sum, p), [0, 0, 0]),
    1 / tagBalls.length,
  );
  const FRONT = 0.4;
  builder.addShape(
    'openShredder',
    ballsAt(body, [0, 0, 0], STILL).flatMap(([[x, y, z], r], i) => {
      const beforeTag = Math.hypot(x - tagAt[0], y - tagAt[1]) < 2.6 && z > tagAt[2] - 0.4;
      return z > FRONT || beforeTag ? [] : [[x, y, z, r, body.parts[i]!] as const];
    }) as [number, number, number, number, number][],
  );
  const at: V3 = [-1, -4.5, 12];
  const place = (p: V3): V3 => plus(at, p);
  builder.add('shredder', at, STILL, { shape: 'openShredder', tremble: 0.05 });
  builder.addShape('blade', [[0, 0, 0, 0.75, 0]]);
  const blades = listOf('shredder', 'blades').filter(([, , z]) => z < 0.6);
  for (const [x, y, z] of blades) {
    builder.add('blade', place([0.8 * x, y, 0.8 * z + 0.5]), STILL, { tremble: 0.05 });
  }

  // The way through: down the hole of the motor, past the first gate, and to the blades.
  const inside = listOf('shredder', 'chain')
    .reverse()
    .filter((_, i) => i > 6 && i % 4 === 0)
    .map(([x, y]): V3 => [x, y, 0.55]);
  const way = curveThrough(
    [[2.6, 20.4, 2.6], [2.7, 17.6, 1.4], ...inside, [0, 7.4, 0.5], [0, 5, 0.4], [0, 0.4, 0]],
    0.1,
  );
  const long = 0.1 * (way.length - 1);
  const onWay = (s: number): V3 => way[Math.max(0, Math.min(way.length - 1, Math.round(10 * s)))]!;

  // The protein. Its chain unwinds ball by ball, beginning with the loose tail.
  const middle: V3 = [1.2, 23.6, 4.4];
  const folded = listOf('victim', 'chain').map((p) => plus(middle, by(p, 1.12)));
  const start = way[0]!;
  const tail = cordBetween(start, folded[0]!, [-1, 0.2, 0.6], TAIL, 7);
  const rest = [...tail, ...folded];
  while (rest.length % PIECE) rest.pop();
  const count = rest.length;
  const PULL = [TAG_OFF + 0.05, 0.86] as const;
  const total = count * STEP + long;
  /** How far the loose end goes in before the tag is cut off. */
  const FIRST_IN = 7;
  /** How far the first ball has come at a moment. The motor pulls in small strokes. */
  const pulled = (t: number) => {
    const u = Math.min(1, Math.max(0, (t - PULL[0]) / (PULL[1] - PULL[0])));
    const turns = 2 * Math.PI * 34;
    const first = FIRST_IN * during(t, CAUGHT + 0.03, TAG_OFF);
    return first + (total - FIRST_IN) * (u + (0.7 * Math.sin(turns * u)) / turns);
  };
  /** The moment when it has come that far. */
  const whenPulled = (s: number) => {
    let [low, high] = [CAUGHT, PULL[1]] as [number, number];
    for (let i = 0; i < 30; i++) {
      const half = (low + high) / 2;
      if (pulled(half) < s) low = half;
      else high = half;
    }
    return high;
  };

  const comesFrom: V3 = [15, 9, 13];
  const sways = wobble(random, 0.35);
  /** Where the protein and its tags still are before they are caught. */
  const off = (t: number): V3 => {
    const near = during(t, 0.015, CAUGHT);
    return plus(by(comesFrom, 1 - near), by(sways(t), 1 - during(t, CAUGHT, CAUGHT + 0.05)));
  };
  const appears = (t: number) => Math.max(0.001, during(t, 0, 0.03));

  interface Piece {
    readonly blade: V3;
    readonly out: V3;
    readonly line: V3;
    readonly side: V3;
  }
  const pieces: Piece[] = Array.from({ length: count / PIECE }, (_, i) => ({
    blade: by(blades[i % blades.length]!, 0.55),
    out: [(i % 2 ? 1 : -1) * (4 + 13 * random()), -11 - 6 * random(), 5 + 9 * random()],
    line: unit(plus([0, 1, 0], by(anyWay(), 0.7))),
    side: by(anyWay(), 0.9),
  }));
  const chainAt = (j: number, t: number): Pose => {
    const s = pulled(t) - j * STEP;
    if (s < -4) return { at: place(plus(rest[j]!, off(t))), size: appears(t) };
    if (s < 0) {
      const near = during(s, -4, 0) * during(t, CAUGHT, CAUGHT + 0.06);
      return { at: place(mixed(plus(rest[j]!, off(t)), start, near)), size: appears(t) };
    }
    if (t < CAUGHT) return { at: place(plus(rest[j]!, off(t))), size: appears(t) };
    // A piece goes on as one from the moment when its middle is at the blades.
    const group = Math.floor(j / PIECE);
    const cut = whenPulled((group * PIECE + 1) * STEP + long - 1.2);
    if (t <= cut) return { at: place(onWay(s)) };
    const u = (t - cut) / LEAVES;
    if (u >= 1) return { at: place([0, -20, 5]), size: 0 };
    const { blade, out, line, side } = pieces[group]!;
    const here = onTheWay(
      [
        [0, { at: onWay(long - 1.2) }],
        [0.2, { at: blade }],
        [0.36, { at: by(side, 0.7) }],
        [0.5, { at: [0, -3.4, 0.5] }],
        [0.6, { at: [0, -10.2, 1.4] }],
        [1, { at: out }],
      ],
      u,
    ).at;
    const inGate = during(u, 0.36, 0.48) * (1 - during(u, 0.58, 0.7));
    const along = unit(mixed(line, UP, inGate));
    const own = plus(here, by(along, (1 - (j % PIECE)) * STEP * 0.92));
    return {
      at: place(mixed(onWay(s), own, during(u, 0, 0.12))),
      size: 1 - during(u, 0.86, 1),
    };
  };
  builder.addShape('victim', [[0, 0, 0, 0.62, 0]]);
  builder.act('victim', (t) => Array.from({ length: count }, (_, j) => chainAt(j, t)), {
    joined: true,
  });

  // The tag: four in a row. The first one sits on the cutter, just as in the structure.
  builder.addShape(
    'tag',
    tagBalls.map(([p, r]) => [...minus(p, tagAt), r, 0]),
  );
  const tags: { at: V3; turn: Q; away: V3; spin: V3 }[] = [
    { at: tagAt, turn: STILL, away: [15, 9, 17], spin: anyWay() },
    { at: [7.1, 19.2, 0.4], turn: about(anyWay(), 2), away: [20, 3, 13], spin: anyWay() },
    { at: [9.4, 21.7, 1.7], turn: about(anyWay(), 2), away: [20, 14, 9], spin: anyWay() },
    { at: [12.4, 22.3, 0.6], turn: about(anyWay(), 2), away: [22, 8, 15], spin: anyWay() },
  ];
  const CUT = TAG_OFF + 0.035;
  const leaving = (i: number, t: number) => during(t, CUT + 0.05 * i, CUT + 0.05 * i + 0.24);
  const tagNow = (i: number, t: number): Pose => {
    const { at: own, turn, away, spin } = tags[i]!;
    // They go off together, and fall apart on the way.
    const together = during(t, CUT, CUT + 0.1);
    const u = leaving(i, t);
    return {
      at: place(
        plus(plus(plus(own, off(t)), [1.2 * together, 1.4 * together, 3 * together]), by(away, u)),
      ),
      turn: mixedTurn(turn, after(about(spin, 2.4), turn), u),
      size: t > CUT + 0.05 * i + 0.24 ? 0 : appears(t) * (1 - during(u, 0.8, 1)),
    };
  };
  builder.act('tag', (t) => tags.map((_, i) => tagNow(i, t)));
  builder.addShape('tagCord', [[0, 0, 0, 0.27, 0]]);
  builder.act(
    'tagCord',
    (t) => {
      // From the protein to the first tag, and from each to the next.
      const ends: [V3, V3, number][] = [
        [place(plus(folded[40]!, off(t))), tagNow(0, t).at, t < CUT ? appears(t) : 0],
        ...[0, 1, 2].map((i): [V3, V3, number] => {
          const apart = CUT + 0.05 * i + 0.03;
          return [tagNow(i, t).at, tagNow(i + 1, t).at, t < apart ? appears(t) : 0];
        }),
      ];
      return ends.flatMap(([a, b, there]) =>
        cordBetween(a, b, [0.2, 0.3, 1], 14, Math.max(3.6, length(minus(b, a)))).map((p) => ({
          at: p,
          size: there,
        })),
      );
    },
    { joined: true },
  );

  // What the name tags point to.
  const partAt = (part: number, front: number): V3 => {
    const own = ballsAt(body, [0, 0, 0], STILL)
      .map(([p]) => p)
      .filter(([, , z], i) => body.parts[i] === part && z < FRONT);
    const mid = by(
      own.reduce<V3>((sum, p) => plus(sum, p), [0, 0, 0]),
      1 / own.length,
    );
    const score = (p: V3) => front * p[2] - length(minus(p, mid));
    return place(own.reduce((a, b) => (score(a) > score(b) ? a : b)));
  };
  const [cap, motor, scissors] = [partAt(3, 1.5), partAt(2, 1.5), partAt(4, 1.5)];
  builder.point('cap', () => cap);
  builder.point('motor', () => plus(motor, [3, 0, 0]));
  builder.point('scissors', () => scissors);
  const [bx, by1, bz] = blades.reduce((a, b) => (a[0] < b[0] ? a : b));
  builder.point('blades', () => place([0.8 * bx, by1, 0.8 * bz + 1]));
  builder.point('protein', (t) => {
    // The middle of what is still folded, and then the end of the chain.
    const left = Array.from({ length: count }, (_, j) => j).filter((j) => pulled(t) < j * STEP - 2);
    if (t < 0.01 || !left.length) return null;
    const all = left.map((j) => chainAt(j, t).at);
    return by(
      all.reduce<V3>((sum, p) => plus(sum, p), [0, 0, 0]),
      1 / all.length,
    );
  });
  builder.point('tag', (t) => (t < 0.01 || leaving(1, t) > 0.85 ? null : tagNow(1, t).at));
  // Just below the gate, where they come out one after another.
  builder.point('pieces', (t) => (t > 0.48 && t < 0.96 ? place([0, -10, 1.4]) : null));

  // Two more, whole, behind it.
  builder.add('shredder', [-27, 8, -20], after(about([0, 0, 1], 0.9), about(UP, 1)), {
    tremble: 0.1,
  });
  builder.add('shredder', [27, -6, -22], after(about([0, 0, 1], -0.5), about(UP, 2.6)), {
    tremble: 0.1,
  });

  return builder.finish([
    {
      room: (x, y, z) =>
        Math.min(
          w / 2 - Math.abs(x),
          h / 2 - Math.abs(y),
          d / 2 - Math.abs(z),
          // What acts pushes nobody away, so the crowd is kept out of its reach.
          Math.max(Math.abs(x - at[0]) - 15, -8 - z),
        ),
      usual: 0.09,
      known: [],
      rest: [
        ['malate', 0.3],
        ['adk', 0.3],
        ['aldolase', 0.25],
        ['hsp90', 0.15],
      ],
    },
  ]);
}
