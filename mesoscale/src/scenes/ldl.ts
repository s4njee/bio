import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built, type Filling } from './build';
import type { Beads } from './curves';
import { during, FRAMES, mixed, mixedTurn, onTheWay, type Pose, wobble } from './film';
import { areaTo, BALL, depthOf, REACH, SHUT, skinFilm } from './ldl-skin';
import { addLipids, largeLipid } from './membrane';
import { inAnimalCell } from './places';
import { clearOf, skin, some } from './surface';
import {
  about,
  after,
  between,
  by,
  cross,
  dot,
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

/**
 * The skin of a liver cell, with blood above. Balls of cholesterol are caught by hands, and a piece
 * of the skin sinks in with one. All is cut at the front, through the middle of that piece.
 */

const SIZE = [300, 200, 100] as const;
const [WIDE, , DEEP] = SIZE;
const FRONT = DEEP / 2;
const UP: V3 = [0, 1, 0];
const TOWARDS: V3 = [0, 0, 1];
const TOP = 30;

/** Where the skin sinks in, and where the bubble goes. */
const PIT: V3 = [-35, TOP, FRONT];
const GOAL: V3 = [42, -46, FRONT];
/** How far the bubble tumbles on its way. */
const TUMBLE = (-175 * Math.PI) / 180;

/** The hand reaches this far from the middle of the skin to the middle of the ball it holds. */
const ARM = 23;

/** When things happen, as parts of the loop. */
const AT = {
  ball: 0.13,
  clings: 0.165,
  shuts: 0.36,
  undressed: 0.45,
  arrives: 0.55,
  sour: 0.5,
  letsGo: 0.555,
  folds: 0.585,
  leaves: 0.62,
  back: 0.735,
  cuts: 0.715,
  gone: 0.8,
  begins: 0.8,
} as const;
const DEEP_AT_FIRST = (82 * Math.PI) / 180;

/** The angle up to which the pit is part of a ball. */
const angleAt = (t: number): number => {
  if (t <= AT.shuts) {
    const slow = 0.16 * (t / AT.shuts);
    return DEEP_AT_FIRST + (SHUT - DEEP_AT_FIRST) * (slow + 0.84 * during(t, 0.17, AT.shuts));
  }
  if (t < AT.shuts + 0.05) return SHUT;
  return DEEP_AT_FIRST * during(t, AT.begins, 1);
};

/** The 80 corners of a cage of pentagons and hexagons, a little wider than a football. */
function cageCorners(): { at: V3; next: V3 }[] {
  const golden = (1 + Math.sqrt(5)) / 2;
  const tips = [-1, 1].flatMap((a) =>
    [-golden, golden].flatMap((b): V3[] => [
      [0, a, b],
      [a, b, 0],
      [b, 0, a],
    ]),
  );
  const isNext = (a: V3, b: V3) => Math.abs(length(minus(a, b)) - 2) < 0.01;
  const corners: V3[] = [];
  tips.forEach((a, i) =>
    tips.slice(i + 1).forEach((b, j) =>
      tips.slice(i + j + 2).forEach((c) => {
        if (!isNext(a, b) || !isNext(b, c) || !isNext(a, c)) return;
        const [ab, bc, ca] = [
          [a, b],
          [b, c],
          [c, a],
        ].map(([p, q]) => by(unit(plus(p!, q!)), length(a))) as [V3, V3, V3];
        for (const three of [
          [a, ab, ca],
          [b, ab, bc],
          [c, bc, ca],
          [ab, bc, ca],
        ] as const) {
          corners.push(unit(plus(plus(three[0], three[1]), three[2])));
        }
      }),
    ),
  );
  return corners.map((at) => ({
    at,
    next: corners
      .filter((one) => one !== at)
      .reduce((p, q) => (length(minus(p, at)) <= length(minus(q, at)) ? p : q)),
  }));
}

export function ldl(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const marks = (id: string, name: string) => structures[id]!.marks[name] as readonly number[];
  const anyWay = () => unit([random() - 0.5, random() - 0.5, random() - 0.5]);
  const anyTurn = () => about(anyWay(), 6.28 * random());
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
  const rod = (a: V3, b: V3, radius: number, step = 0.75): Beads => {
    const many = Math.max(1, Math.ceil(length(minus(b, a)) / step));
    return Array.from({ length: many + 1 }, (_, i) => [...mixed(a, b, i / many), radius, 0]);
  };
  /** Before the film begins again, what has been done at the skin is wiped away. */
  const fades = (t: number) => 1 - during(t, 0.955, 0.985);
  const comes = (t: number) => during(t, 0, 0.02);

  // ── The ball: fat in the belt that was measured ───────────────────────────
  const belt = beadsOf('ldlBelt');
  const beltWays = belt.map(([x, y, z]) => ({ way: unit([x, y, z]), far: length([x, y, z]) }));
  /** The fat reaches just under the belt, wherever that is. */
  const fatTo = (way: V3): number => {
    let [sum, weight] = [0, 0];
    for (const one of beltWays) {
      if (one.far > 11.2) continue;
      const near = Math.exp(5 * (dot(one.way, way) - 1));
      sum += near * one.far;
      weight += near;
    }
    return sum / weight - 0.55;
  };
  const evenly = (many: number): V3[] =>
    Array.from({ length: many }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / many;
      const flat = Math.sqrt(1 - y * y);
      return [flat * Math.cos(2.39996 * i), y, flat * Math.sin(2.39996 * i)];
    });
  const fat: Beads = evenly(760).flatMap((way): Beads => {
    const at = by(way, fatTo(way));
    const isUnder = belt.some(([x, y, z, r]) => length(minus([x, y, z], at)) < r + 0.1);
    return isUnder ? [] : [[...at, 0.66, 0]];
  });
  const oil: Beads = [];
  for (let n = 0; n < 24_000 && oil.length < 900; n++) {
    const at = by([2 * random() - 1, 2 * random() - 1, 2 * random() - 1] as V3, 9);
    if (length(at) > fatTo(unit(at)) - 1.5) continue;
    if (oil.every(([x, y, z]) => length(minus([x, y, z], at)) > 1.05)) oil.push([...at, 0.72, 1]);
  }
  builder.addShape('ldlFat', fat);

  // ── The hand: on its stalk, through the skin, with a tail in the cell ─────
  const stalk = (id: string): Beads => {
    const [x, y, z] = marks(id, 'end') as unknown as V3;
    const foot: V3 = [0, -ARM + 1.4, 0];
    const bend: V3 = [0.75 * x, (y + foot[1]) / 2, 0.75 * z];
    return [
      ...rod([x, y, z], bend, 0.6),
      ...rod(bend, foot, 0.6),
      ...rod(foot, [0, -ARM - 2, 0], 0.62),
      ...rod([0, -ARM - 2, 0], [0.9, -ARM - 4.4, 0.5], 0.5),
    ];
  };
  const [gx, gy, gz, hx, hy, hz] = marks('ldlHand', 'gap') as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const knee: V3 = [(gx + hx) / 2 + 1.7, (gy + hy) / 2 - 0.8, (gz + hz) / 2 + 1];
  const hands: Record<string, Beads> = {
    handOut: [
      ...beadsOf('ldlHand'),
      ...rod([gx, gy, gz], knee, 0.72, 1),
      ...rod(knee, [hx, hy, hz], 0.72, 1),
      ...stalk('ldlHand'),
    ],
    handBent: [...beadsOf('ldlHandBent'), ...stalk('ldlHandBent')],
    handStuck: [...beadsOf('ldlHandOpen'), ...stalk('ldlHandOpen')],
  };
  for (const [id, beads] of Object.entries(hands)) builder.addShape(id, beads);
  /** A hand with its foot in the skin, seen from the middle of the ball that it could hold. */
  const standing = (foot: V3, out: V3, spin: number): Pose & { turn: Q } => {
    const turn = after(between(UP, out), about(UP, spin));
    return { at: plus(foot, by(out, ARM)), turn };
  };
  const seat = marks('pcsk9', 'seat') as unknown as V3;
  const onHand = ({ at, turn = STILL }: Pose, off: V3): Pose => ({
    at: plus(at, turned(turn, off)),
    turn,
  });

  // ── The skin sinks in, closes and gets flat again ─────────────────────────
  const APART = 1.95;
  const flat = skin((_x, y) => y - TOP, SIZE, APART, random);
  const isStill = ([x, , z]: V3) => Math.hypot(x - PIT[0], z - PIT[2]) > REACH;
  const MOMENTS = 75;
  const film = skinFilm(
    angleAt,
    AT.shuts,
    MOMENTS,
    (1.12 * flat.length) / (WIDE * DEEP),
    2.25,
    random,
  );
  const middleAt = (angle: number): V3 => plus(PIT, [0, -depthOf(angle), 0]);
  const shutAt = middleAt(SHUT);

  /** The bubble, once it is free. */
  const bubble = (t: number): { at: V3; turn: Q } => {
    const u = during(t, AT.undressed - 0.03, AT.arrives);
    return {
      at: plus(mixed(shutAt, GOAL, u), [0, -5 * Math.sin(Math.PI * u), 0]),
      turn: about(TOWARDS, TUMBLE * u),
    };
  };
  const inBubble = (t: number, off: V3): V3 => {
    const { at, turn } = bubble(t);
    return plus(at, turned(turn, off));
  };
  const SHUTS = Math.floor(AT.shuts * MOMENTS);
  const bubbleSize = (t: number) => (t * MOMENTS > SHUTS - 0.5 ? 1 - during(t, 0.85, 0.9) : 0);
  const shut = film.lipids[SHUTS]!.flatMap(({ at, out }) => {
    const off = minus(plus(PIT, at), shutAt);
    return Math.abs(length(off) - BALL) < 0.4 ? [{ off, out }] : [];
  });
  // The lipids of the bubble take over from those of the skin at the moment it is shut, in the
  // same places. All are one group, so that no lines are drawn between the two.
  builder.addShape('ldlLipid', largeLipid(1.16));
  builder.act(
    'lipid',
    (t) => {
      const { at: middle, turn } = bubble(t);
      const size = bubbleSize(t);
      return [
        ...film.lipids[Math.round(t * MOMENTS)]!.flatMap(({ at, out, isThere }) => {
          const pose = { at: plus(PIT, at), size: isThere ? 1 : 0 };
          return [
            { ...pose, turn: between(UP, out) },
            { ...pose, turn: between(UP, by(out, -1)) },
          ];
        }),
        ...shut.flatMap(({ off, out }) => {
          const pose = { at: plus(middle, turned(turn, by(off, size))), size };
          return [
            { ...pose, turn: after(turn, between(UP, out)) },
            { ...pose, turn: after(turn, between(UP, by(out, -1))) },
          ];
        }),
      ];
    },
    { shape: 'ldlLipid', joined: true, tremble: 0.18, moments: MOMENTS, endless: true },
  );
  /** From the middle of the bubble to its pump, before the bubble turns. */
  const pumpWay = turned(about(TOWARDS, -TUMBLE), unit([Math.sin(1.15), -Math.cos(1.15), -0.12]));
  // The inside turns sour bit by bit, from where the pump is.
  builder.addShape('sourLining', [[0, 1.85, 0, 1.24, 2]]);
  const sour = (some: typeof shut) => (t: number) => {
    const { at: middle, turn } = bubble(t);
    return some.map(({ off, out }): Pose => {
      const starts = AT.sour - 0.03 + (0.04 * length(minus(off, by(pumpWay, BALL)))) / (2 * BALL);
      const size = bubbleSize(t);
      return {
        at: plus(middle, turned(turn, by(off, size))),
        turn: after(turn, between(UP, out)),
        size: size * during(t, starts, starts + 0.025),
      };
    });
  };
  // It is one bubble, however many balls show that it is sour.
  builder.act('sourBubble', sour(shut.slice(0, 1)), {
    shape: 'sourLining',
    joined: true,
    moments: MOMENTS,
  });
  builder.act('sourBubble', sour(shut.slice(1)), {
    shape: 'sourLining',
    joined: true,
    moments: MOMENTS,
    again: true,
  });

  // ── The cage around it ────────────────────────────────────────────────────
  const hub = marks('triskelion', 'hub') as unknown as V3;
  const CAGE = length(hub) * Math.sqrt(80 / 60);
  const tilt = about([0.4, 1, 0.3], 0.5);
  const legs = beadsOf('triskelion');
  const cage = cageCorners()
    .map(({ at, next }) => ({ at: turned(tilt, at), next: turned(tilt, next) }))
    .filter(({ at }) => at[2] < 0.12 && at[1] < 0.5)
    .map(({ at, next }, i) => {
      // In the shape, the next corner lies straight below.
      const own = toAxes(unit(cross([0, -1, 0], hub)), unit(hub));
      const lies = toAxes(unit(cross(minus(next, at), at)), at);
      const turn = after(lies, [-own[0], -own[1], -own[2], own[3]]);
      const place = by(at, CAGE);
      const beads = legs.flatMap(([x, y, z, r, part]): Beads => {
        const off = turned(turn, minus([x, y, z], hub));
        return off[2] + place[2] < 0.6 ? [[...off, r, part]] : [];
      });
      builder.addShape(`cage${i}`, beads);
      return { place, shape: `cage${i}`, angle: Math.acos(-at[1]), sway: wobble(random, 0.3) };
    });
  /** What sits on the pit is there as soon as the pit is deep enough for it. */
  const fits = (t: number, angle: number) => during(angleAt(t), angle, angle + 0.18);
  const onPit = (t: number, angle: number): number =>
    t <= AT.shuts ? fits(t, angle) : t < 0.7 ? 1 : 0;
  const newPit = (t: number, angle: number): number => (t < AT.begins ? 0 : fits(t, angle));
  cage.forEach(({ place, shape, angle, sway }, i) => {
    const falls = AT.shuts + 0.012 + 0.05 * random();
    const away = by(unit(place), 13);
    // Its legs reach far to the sides, and must not stick out of the skin.
    const reaches = Math.min(angle + 0.42, SHUT - 0.2);
    builder.act(
      'clathrin',
      (t) => {
        const isNew = t >= AT.begins;
        const u = isNew ? 0 : during(t, falls, falls + 0.05);
        const middle = t <= AT.shuts || isNew ? middleAt(angleAt(t)) : shutAt;
        const size = isNew ? newPit(t, reaches) : onPit(t, reaches) * (1 - during(u, 0.35, 1));
        return [
          {
            at: plus(plus(middle, place), plus(by(away, u), sway(t))),
            size: size < 0.02 ? 0 : size,
          },
        ];
      },
      { shape, again: i < 0 },
    );
  });
  const linkers = some(
    shut.map(({ off, out }) => ({ at: off, normal: by(out, -1) })),
    30,
    random,
    (spot, chosen) => spot.at[1] < 13 && spot.at[2] < -3 && clearOf(spot, chosen, 10),
  ).map(({ at, normal }) => ({
    off: plus(at, by(normal, 2.05)),
    turn: after(between(UP, normal), about(UP, 6 * random())),
    angle: Math.min(SHUT - 0.35, Math.acos(-at[1] / BALL) + 0.12),
    falls: AT.shuts + 0.03 + 0.05 * random(),
  }));
  builder.act('ap2', (t) =>
    linkers.map(({ off, turn, angle, falls }) => {
      const isNew = t >= AT.begins;
      const u = isNew ? 0 : during(t, falls, falls + 0.04);
      const middle = t <= AT.shuts || isNew ? middleAt(angleAt(t)) : shutAt;
      const size = isNew ? newPit(t, angle) : onPit(t, angle) * (1 - during(u, 0.3, 1));
      return {
        at: plus(plus(middle, off), by(unit(off), 9 * u)),
        turn,
        size: size < 0.02 ? 0 : size,
      };
    }),
  );

  // ── Two hands go in. One comes back ───────────────────────────────────────
  /** Their angles from the lowest point of the pit, their way about it, and how they are turned. */
  const GOOD = { angle: 0.62, way: -0.2, spin: 2.6 } as const;
  const LOST = { angle: 1.1, way: -Math.PI + 0.3, spin: 1.9 } as const;
  const onSkin = (which: typeof GOOD | typeof LOST, t: number): { foot: V3; out: V3 } => {
    const { at, out } = film.on({ area: areaTo(which.angle), angle: which.way }, t);
    return { foot: plus(PIT, at), out };
  };
  const inPit = (which: typeof GOOD | typeof LOST, t: number) => {
    const { foot, out } = onSkin(which, t);
    return standing(foot, out, which.spin);
  };
  const carried = (which: typeof GOOD | typeof LOST, t: number): Pose & { turn: Q } => {
    if (t <= AT.shuts) return inPit(which, t);
    const then = inPit(which, AT.shuts);
    const { at, turn } = bubble(t);
    return { at: plus(at, turned(turn, minus(then.at, shutAt))), turn: after(turn, then.turn) };
  };

  // The way back is in a small bubble of its own.
  const SMALL = 13.5;
  const LANDS: V3 = [4, TOP, FRONT - 9];
  const leaves = carried(GOOD, AT.leaves);
  const leavesOut = turned(leaves.turn, UP);
  const wall = plus(leaves.at, by(leavesOut, -ARM));
  const small = (t: number): Pose & { turn: Q } => {
    const u = during(t, AT.leaves, AT.leaves + 0.03);
    const v = during(t, AT.leaves + 0.02, AT.back - 0.005);
    const out = plus(wall, by(leavesOut, SMALL * (1 - 2.2 * u)));
    return {
      at: mixed(out, [LANDS[0], TOP - SMALL - 2.4, LANDS[2]], v),
      turn: mixedTurn(leaves.turn, about(UP, GOOD.spin), v),
      size: Math.min(
        during(t, AT.leaves, AT.leaves + 0.02),
        1 - during(t, AT.back, AT.back + 0.018),
      ),
    };
  };
  const smallSkin: Beads = evenly(
    Math.round((4 * Math.PI * SMALL ** 2 * flat.length) / WIDE / DEEP),
  ).flatMap((way): Beads => {
    const at = by(way, SMALL);
    return [
      [...plus(at, by(way, 1.45)), 1.1, 0],
      [...plus(at, by(way, 0.5)), 0.86, 1],
      [...plus(at, by(way, -1.45)), 1.1, 0],
      [...plus(at, by(way, -0.5)), 0.86, 1],
    ];
  });
  builder.addShape('smallSkin', smallSkin);
  // Cut open towards the viewer, whichever way it is turned.
  const openSmall = (t: number): Pose => ({ ...small(t), turn: STILL });
  builder.addShape(
    'smallSkin',
    smallSkin.filter(([, , z]) => z < 1),
  );
  builder.act('sourBubble', (t) => [openSmall(t)], {
    shape: 'smallSkin',
    again: true,
    joined: true,
  });

  const good = (t: number): Pose & { turn: Q } => {
    if (t <= AT.leaves) return carried(GOOD, t);
    const { at, turn } = small(t);
    const within: Pose & { turn: Q } = { at: plus(at, turned(turn, [0, ARM - SMALL, 0])), turn };
    if (t <= AT.back) return within;
    // Up into the skin, and along it to where the next pit begins.
    const landed = standing(LANDS, UP, GOOD.spin);
    const next = inPit(GOOD, t);
    const u = during(t, AT.back, AT.back + 0.025);
    const v = during(t, 0.775, 0.93);
    const from =
      u < 1
        ? { at: mixed(within.at, landed.at, u), turn: mixedTurn(turn, landed.turn, u) }
        : landed;
    return { at: mixed(from.at, next.at, v), turn: mixedTurn(from.turn, next.turn, v) };
  };
  // One look stays for a moment while the next one comes, so that nothing blinks.
  const isOver = (is: (t: number) => boolean, t: number) =>
    [-1, 0, 1].every((k) => is(t + k / FRAMES));
  const isBent = (t: number) => t > AT.folds && t < AT.back + 0.03;
  const lost = (t: number): Pose & { turn: Q; size: number } => {
    if (t < AT.gone) return { ...carried(LOST, t), size: t < AT.cuts ? 1 : 0 };
    // A new one comes from behind.
    const next = inPit(LOST, t);
    const v = during(t, AT.begins + 0.01, 0.95);
    return {
      at: mixed([-92, TOP + ARM, -30], next.at, v),
      turn: mixedTurn(about(UP, LOST.spin), next.turn, v),
      size: during(t, AT.gone + 0.005, AT.gone + 0.03),
    };
  };
  const isStuck = (t: number) => t > AT.clings && t < AT.gone;
  builder.act(
    'ldlHand',
    (t) => [
      { ...good(t), size: isOver(isBent, t) ? 0 : 1 },
      { ...lost(t), size: isOver(isStuck, t) ? 0 : lost(t).size },
    ],
    { shape: 'handOut' },
  );
  builder.act('ldlHand', (t) => [{ ...good(t), size: isBent(t) ? 1 : 0 }], {
    shape: 'handBent',
    again: true,
  });
  builder.act('ldlHand', (t) => [{ ...lost(t), size: isStuck(t) ? lost(t).size : 0 }], {
    shape: 'handStuck',
    again: true,
  });

  // ── The balls ─────────────────────────────────────────────────────────────
  const sways = Array.from({ length: 6 }, () => wobble(random, 1.1));
  /** Comes down to a hand and turns until it fits. */
  const landing =
    (start: V3, when: number, begins: number, hold: (t: number) => Pose, sway: (t: number) => V3) =>
    (t: number): Pose => {
      const held = hold(t);
      const u = during(t, begins, when);
      const above = plus(held.at, [0, 26, 0]);
      const at = u < 0.6 ? mixed(start, above, u / 0.6) : mixed(above, held.at, (u - 0.6) / 0.4);
      return {
        at: plus(at, by(sway(t), 1 - u)),
        turn: mixedTurn(
          after(about([0.3, 1, 0.5], 1.6), held.turn ?? STILL),
          held.turn ?? STILL,
          u,
        ),
      };
    };
  const RESTS: V3 = [-6, -7, 3];
  const heroLands = landing([-88, 92, FRONT - 8], AT.ball, 0, (t) => carried(GOOD, t), sways[0]!);
  const hero = (t: number): Pose => {
    if (t <= AT.letsGo) return { ...heroLands(t), size: comes(t) };
    const held = carried(GOOD, t);
    const u = during(t, AT.letsGo, AT.letsGo + 0.045);
    return {
      at: plus(mixed(held.at, plus(bubble(t).at, RESTS), u), by(sways[0]!(t), 0.7 * u)),
      turn: after(about([0.2, 0.3, 1], 0.7 * u), held.turn!),
      size: 1,
    };
  };

  // Hands on the skin that stands still. Some hold a ball already.
  const feet: V3[] = [];
  const RIGHT: V3 = [104, TOP, FRONT - 14];
  const LEFT: V3 = [-122, TOP, FRONT];
  const WAITS: V3 = [-112, TOP, FRONT - 42];
  const isRoom = (p: V3, apart: number) =>
    isStill(p) &&
    Math.hypot(p[0] - PIT[0], p[2] - PIT[2]) > REACH + 5 &&
    [LEFT, RIGHT, WAITS, ...feet].every((one) => length(minus(one, p)) > apart) &&
    Math.hypot(p[0] - LANDS[0], p[2] - LANDS[2]) > 19 &&
    // Nothing behind the one that stays free, or it wouldn’t be seen.
    Math.abs(p[0] - RIGHT[0]) > 31 &&
    Math.abs(p[0] - LANDS[0]) > 13;
  for (let n = 0; n < 6000 && feet.length < 9; n++) {
    const p: V3 = [(WIDE - 26) * (random() - 0.5), TOP, -FRONT + 8 + (DEEP - 22) * random()];
    if (isRoom(p, 27)) feet.push(p);
  }
  const still = feet.map((foot, i) => ({
    ...standing(foot, UP, 6.28 * random()),
    isFull: i % 3 !== 2 && foot[2] < 26,
  }));
  const cutHand = standing(LEFT, UP, 1.45);
  const free = standing(RIGHT, UP, 2.7);
  const waits = standing(WAITS, UP, 0.6);
  for (const { at, turn } of [...still, cutHand, free, waits]) {
    builder.add('ldlHand', at, turn, { shape: 'handOut', membrane: true, tremble: 0.08 });
  }
  for (const { at, turn } of still.filter(({ isFull }) => isFull)) {
    builder.add('ldlFat', at, turn, { tremble: 0.08 });
    builder.add('ldlBelt', at, turn, { tremble: 0.08 });
  }
  // One is cut in half, to show the oil in it.
  const half = (beads: Beads): Beads =>
    beads.filter(([x, y, z]) => turned(cutHand.turn, [x, y, z])[2] < 0.4);
  builder.addShape('cutFat', half([...fat, ...oil]));
  builder.addShape('cutBelt', half(belt));
  builder.add('ldlFat', cutHand.at, cutHand.turn, { shape: 'cutFat', tremble: 0.06 });
  builder.add('ldlBelt', cutHand.at, cutHand.turn, { shape: 'cutBelt', tremble: 0.06 });

  const drifting = (
    [
      [-128, 84, 2],
      [-22, 80, -26],
      [22, 83, 6],
    ] as V3[]
  ).map((at) => ({ at, turn: anyTurn(), sway: wobble(random, 4.5) }));
  const second = landing([-52, 94, -24], 0.3, 0.06, () => waits, sways[1]!);
  const third = landing([136, 94, FRONT - 6], 0.935, 0.8, () => free, sways[2]!);
  const balls: ((t: number) => Pose)[] = [
    (t) => second(t),
    (t) => ({ ...third(t), size: t < 0.79 ? 0 : during(t, 0.79, 0.81) * fades(t) }),
    ...drifting.map(({ at, turn, sway }) => (t: number): Pose => ({ at: plus(at, sway(t)), turn })),
  ];
  const wiped = (t: number) => comes(t) * fades(t);
  const all = [
    (t: number): Pose => ({ ...hero(t), size: t < AT.cuts ? hero(t).size! : 0 }),
    (t: number): Pose => ({ ...balls[0]!(t), size: wiped(t) }),
    ...balls.slice(1),
  ];
  builder.act('ldlBelt', (t) => all.map((one) => one(t)));
  builder.act('ldlFat', (t) =>
    all.map((one, i) =>
      i
        ? one(t)
        : { ...hero(t), size: t < AT.gone ? hero(t).size! * (1 - during(t, AT.cuts, AT.gone)) : 0 },
    ),
  );

  // ── PCSK9 clings to a hand ────────────────────────────────────────────────
  const onLost = (t: number): Pose => onHand(carried(LOST, t), seat);
  const clinger = (t: number): Pose => {
    const held = onLost(Math.min(t, AT.gone));
    const u = during(t, 0.02, AT.clings);
    const above = plus(held.at, [4, 24, 6]);
    const start: V3 = [-40, 84, FRONT - 4];
    const at = u < 0.6 ? mixed(start, above, u / 0.6) : mixed(above, held.at, (u - 0.6) / 0.4);
    return {
      at: plus(at, by(sways[3]!(t), 1 - u)),
      turn: mixedTurn(after(about([1, 0.4, 0], 2), held.turn!), held.turn!, u),
      size: t < AT.cuts ? comes(t) : 0,
    };
  };

  // ── An antibody gets to the others first ──────────────────────────────────
  const armOf = (name: string) => {
    const [x, y, z, a, b, c, d] = marks('pcsk9', name) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    return { off: [x, y, z] as V3, turn: [a, b, c, d] as Q };
  };
  const arms = [armOf('armOne'), armOf('armTwo')];
  const medicineSway = wobble(random, 0.8);
  const medicine = (t: number): Pose & { turn: Q } => {
    const { at, size } = onTheWay(
      [
        [0.735, { at: [84, 98, FRONT - 6], size: 0 }],
        [0.755, { at: [83, 94, FRONT - 6] }],
        [0.835, { at: [72, 79, FRONT - 6] }],
        [0.87, { at: [72, 79, FRONT - 6] }],
        [0.96, { at: [62, 83, FRONT - 6] }],
        [0.985, { at: [61, 84, FRONT - 6], size: 0 }],
        [1, { at: [61, 84, FRONT - 6], size: 0 }],
      ],
      t,
    );
    return {
      at: plus(at, medicineSway(t)),
      turn: after(about(TOWARDS, 0.35 * during(t, 0.75, 0.95)), about([0.2, 1, 0.1], 0.5)),
      size: size ?? 1,
    };
  };
  const roams: V3[] = [
    [54, 72, FRONT - 5],
    [88, 66, FRONT - 7],
  ];
  const others = arms.map(({ off, turn }, i) => {
    const sway = wobble(random, 3);
    const own = anyTurn();
    const caught = [0.835, 0.875][i]!;
    return (t: number): Pose => {
      const body = medicine(Math.max(t, 0.76));
      const u = during(t, caught - 0.05, caught);
      return {
        at: mixed(plus(roams[i]!, sway(t)), plus(body.at, turned(body.turn, off)), u),
        turn: mixedTurn(own, after(body.turn, turn), u),
        size: wiped(t),
      };
    };
  });
  builder.act('antibody', (t) => [medicine(t)]);
  builder.act('pcsk9', (t) => [clinger(t), ...others.map((one) => one(t))]);

  // ── What can’t get out is taken apart ─────────────────────────────────────
  /** Pieces of a shape, each about its own middle. */
  const pieces = (id: string, beads: Beads, many: number) => {
    const seeds = Array.from(
      { length: many },
      (_, i) => beads[Math.floor(((i + 0.5) * beads.length) / many)]!,
    );
    const groups: Beads[] = seeds.map(() => []);
    for (const bead of beads) {
      let [best, least] = [0, Infinity];
      seeds.forEach(([x, y, z], i) => {
        const far = Math.hypot(bead[0] - x, bead[1] - y, bead[2] - z);
        if (far < least) [best, least] = [i, far];
      });
      groups[best]!.push(bead);
    }
    return groups
      .filter((group) => group.length)
      .map((group, i) => {
        const middle = by(
          group.reduce<V3>((sum, [x, y, z]) => plus(sum, [x, y, z]), [0, 0, 0]),
          1 / group.length,
        );
        const shape = `${id}${i}`;
        builder.addShape(
          shape,
          group.map(([x, y, z, r, part]) => [...minus([x, y, z], middle), r, part]),
        );
        return { shape, middle };
      });
  };
  const breaks = (molecule: string, id: string, beads: Beads, many: number, whole: Pose) => {
    for (const { shape, middle } of pieces(id, beads, many)) {
      const begins = onHand(whole, middle).at;
      const goal = plus(
        GOAL,
        by(unit([random() - 0.5, random() - 0.5, -0.5 * random()]), 21 * random()),
      );
      const starts = AT.cuts + 0.03 * random();
      const ends = starts + 0.07 + 0.05 * random();
      const spin = anyWay();
      builder.act(
        molecule,
        (t) => {
          const u = during(t, starts, ends);
          return [
            {
              at: mixed(begins, goal, u),
              turn: after(about(spin, 2.4 * u), whole.turn ?? STILL),
              size: t < AT.cuts || t >= ends ? 0 : 1 - during(u, 0.45, 1),
            },
          ];
        },
        { shape, again: true, moments: 160 },
      );
    }
  };
  breaks('ldlBelt', 'beltBit', belt, 14, hero(AT.cuts));
  breaks('ldlHand', 'handBit', hands.handStuck!, 9, carried(LOST, AT.cuts));
  breaks('pcsk9', 'pcsk9Bit', beadsOf('pcsk9'), 5, clinger(AT.cuts - 0.001));

  const cutters = Array.from({ length: 6 }, (_, i) => ({
    at: plus(GOAL, [
      18 * Math.cos((i * Math.PI) / 3 + 0.4),
      18 * Math.sin((i * Math.PI) / 3 + 0.4),
      2 - 7 * random(),
    ]),
    near: plus(GOAL, [
      11 * Math.cos((i * Math.PI) / 3 + 0.9),
      11 * Math.sin((i * Math.PI) / 3 + 0.9),
      4,
    ]),
    turn: anyTurn(),
    sway: wobble(random, 1.6),
  }));
  builder.act('cathepsin', (t) =>
    cutters.map(({ at, near, turn, sway }) => ({
      at: plus(mixed(at, near, during(t, 0.67, AT.cuts + 0.03)), sway(t)),
      turn,
      size: during(t, 0.64, 0.665) * (1 - during(t, 0.835, 0.86)),
    })),
  );

  // A pump makes the bubble sour.
  builder.act(
    'sourPump',
    (t) => {
      const { at, turn } = bubble(t);
      const way = turned(turn, pumpWay);
      const size = t < AT.shuts ? 0 : during(t, 0.465, 0.49) * (1 - during(t, 0.85, 0.88));
      return [{ at: plus(at, by(way, BALL)), turn: between(UP, way), size }];
    },
    { shape: 'vatpase' },
  );

  // Cholesterol goes out into the cell. Drawn far too large.
  builder.addShape('cholesterol', [
    [-2.7, 0.2, 0, 0.95, 1],
    [-1.35, -0.35, 0, 1.15, 0],
    [0.1, 0.45, 0, 1.15, 0],
    [1.45, -0.25, 0, 1.15, 0],
    [2.7, 0.35, 0, 1, 0],
    [3.9, -0.2, 0, 0.8, 0],
    [4.9, 0.25, 0, 0.8, 0],
  ]);
  const drops = Array.from({ length: 26 }, (_, i) => {
    // To the sides and up: there is no more cell below.
    const angle = -0.35 + (3.84 * (i + 0.6 * random())) / 26;
    const way: V3 = [Math.cos(angle), Math.sin(angle), 0.03];
    const begins = AT.cuts + 0.012 + 0.05 * random();
    return {
      way,
      begins,
      far: 47 + 13 * random(),
      turn: anyTurn(),
      spin: anyWay(),
      sway: wobble(random, 0.8),
    };
  });
  const dropAt = (
    { way, begins, far, turn, spin, sway }: (typeof drops)[number],
    t: number,
  ): Pose => {
    const u = during(t, begins, begins + 0.14);
    return {
      at: plus(plus(GOAL, plus(RESTS, by(way, 6 + (far - 6) * u))), sway(t)),
      turn: after(about(spin, 4 * u), turn),
      size:
        t < begins
          ? 0
          : Math.min(during(t, begins, begins + 0.02), 1 - during(t, begins + 0.12, begins + 0.16)),
    };
  };
  builder.act('cholesterol', (t) => drops.map((one) => dropAt(one, t)));

  addLipids(
    builder,
    flat.filter(({ at }) => isStill(at)),
    { shape: 'ldlLipid' },
  );

  // ── What name tags point to ───────────────────────────────────────────────
  const there = (pose: Pose, off: V3 = [0, 0, 0]) =>
    (pose.size ?? 1) > 0.5 ? plus(pose.at, off) : null;
  builder.point('ball', (t) => (t < 0.77 ? there(hero(t), [0, 3, 8]) : null));
  builder.point('belt', () => plus(cutHand.at, [-6, 6, -1]));
  builder.point('good', (t) => there(good(t), turned(good(t).turn, [0, -15, 0])));
  builder.point('lost', (t) =>
    t < AT.cuts ? there(lost(t), turned(lost(t).turn, [0, -16, 0])) : null,
  );
  builder.point('clinger', (t) => there(clinger(t)));
  builder.point('cage', (t) =>
    t < AT.shuts + 0.01 ? plus(middleAt(angleAt(t)), [0.3 * CAGE, -0.95 * CAGE, -3]) : null,
  );
  builder.point('bubble', (t) =>
    t > AT.shuts && t < 0.85 ? inBubble(t, turned(about(TOWARDS, -TUMBLE), [22, -21, 0])) : null,
  );
  const cutter = cutters[4]!;
  builder.point('cutter', (t) =>
    t > 0.655 && t < 0.84
      ? plus(mixed(cutter.at, cutter.near, during(t, 0.67, AT.cuts + 0.03)), cutter.sway(t))
      : null,
  );
  const drop = drops[3]!;
  builder.point('drop', (t) => there(dropAt(drop, t)));
  builder.point('medicine', (t) => there(medicine(t)));
  builder.point('caught', (t) => there(others[0]!(t)));
  builder.point('free', () => plus(free.at, turned(free.turn, [3, -13, 2])));

  // ── What swims ────────────────────────────────────────────────────────────
  const nearWay = (p: V3, a: V3, b: V3): number => {
    const way = minus(b, a);
    const u = Math.max(0, Math.min(1, dot(minus(p, a), way) / dot(way, way)));
    return length(minus(p, plus(a, by(way, u))));
  };
  const inCell: Room = (x, y, z) =>
    Math.min(
      TOP - 5 - y,
      nearWay([x, y, z], [PIT[0], TOP + 10, FRONT], shutAt) - CAGE - 5,
      nearWay([x, y, z], shutAt, GOAL) - BALL - 9,
      nearWay([x, y, z], [10, -15, FRONT], LANDS) - 22,
    );
  const inBlood: Room = (_x, y, z) => Math.min(y - TOP - 4, FRONT - 34 - z);
  const blood: Filling = {
    room: inBlood,
    usual: 0.03,
    known: [],
    rest: [['albumin', 1]],
  };
  return builder.finish([inAnimalCell(inCell), blood]);
}
