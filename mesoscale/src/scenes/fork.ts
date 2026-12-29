import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { during, mixed, mixedTurn, type Pose } from './film';
import { Guide, halfOf, PIECE, RADIUS, STEPS, strandsAt, wholePiece } from './spooling';
import { about, after, by, minus, plus, type Q, toAxes, turned, unit, type V3 } from './turns';

/**
 * Where DNA is copied. The machine stays in the middle of the picture, and the DNA runs through it
 * from the right to the left. In one loop two pieces of DNA with one spool each go through, so the
 * film has no seam: each piece takes the place of the next but one.
 *
 * All is told by how far along the DNA a piece is from the fork, in nanometres: before it on the
 * way in, and behind it on both ways out.
 */

const SIZE = [250, 180, 96] as const;
const LOOP = 2;
const MOMENTS = 80;
/** A size of 0 would stop things from moving, so what is hidden is only tiny. */
const HIDDEN = 1e-4;
const shown = (size: number) => Math.max(HIDDEN, size);

/** On the way in the spools come off between these distances. */
const OFF = [36, 96] as const;
/** On the way out they go on again: soon on the upper thread, later on the lower one. */
const UPPER = [40, 100] as const;
const LOWER = [112, 174] as const;

/** The lower thread is made in pieces. Where each begins, and when its maker gets to work. */
const START = 13;
const MAKER_COMES = 21;
/** How many times faster than the fork a maker runs. */
const FAST = 3.2;
/** Where the maker reaches the piece before. */
const DONE = MAKER_COMES + PIECE / FAST;

/** Each second piece is turned to the other side. */
const rollOf = (k: number) => (k % 2 ? 2.7 : -0.45);
const parity = (k: number) => ((k % 2) + 2) % 2;

export function fork(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const loop = { moments: MOMENTS, endless: true } as const;

  // ── The machine ───────────────────────────────────────────────────────────
  const MACHINE: V3 = [18, 13, 0];
  const marks = structures.replisome!.marks as unknown as Record<'front' | 'back' | 'maker', V3>;
  const lay = about([0, 0, 1], 0.12);
  const inMachine = (p: V3): V3 => plus(MACHINE, turned(lay, p));
  builder.add('replisome', MACHINE, lay, { tremble: 0.12, solid: false });

  // ── The ways of the DNA ───────────────────────────────────────────────────
  const front = inMachine(marks.front);
  const entry = new Guide([
    inMachine([2, 0, 0]),
    front,
    plus(front, [14, 1, 1]),
    [58, 22, 5],
    [82, 16, 2],
    [106, 26, 6],
    [136, 19, 2],
    [170, 25, 0],
  ]);
  const up = new Guide([
    inMachine(marks.maker),
    inMachine([-13, 13, 2]),
    [-9, 43, 6],
    [-32, 56, 2],
    [-60, 50, 8],
    [-90, 60, 2],
    [-122, 52, 6],
    [-160, 59, 0],
  ]);
  const down = new Guide([
    inMachine([7, -3, 2]),
    inMachine([11, -14, 8]),
    [47, -15, 13],
    [59, -35, 8],
    [46, -53, 13],
    [21, -56, 7],
    [3, -42, 14],
    [-14, -25, 6],
    [-40, -20, 10],
    [-70, -34, 3],
    [-100, -26, 8],
    [-134, -36, 2],
    [-170, -29, 0],
  ]);

  // ── Pieces along each way ─────────────────────────────────────────────────
  interface Way {
    readonly guide: Guide;
    /** Numbers of the pieces that are on it at some time in the loop, from the fork outwards. */
    readonly numbers: readonly number[];
    readonly far: (k: number, t: number) => number;
    readonly part: (far: number) => number;
    /** From here on a piece is wound up and is drawn as one thing. */
    readonly whole: number;
  }
  const range = (from: number, to: number) =>
    Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + Math.sign(to - from) * i);
  const wayIn: Way = {
    guide: entry,
    numbers: range(0, 9),
    far: (k, t) => (k - LOOP * t) * PIECE,
    part: (far) => during(far, ...OFF),
    whole: OFF[1],
  };
  const behind = (guide: Guide, last: number, [from, to]: readonly [number, number]): Way => ({
    guide,
    numbers: range(LOOP, -last),
    far: (k, t) => (LOOP * t - k) * PIECE,
    part: (far) => during(far, from, to),
    whole: to,
  });
  const upper = behind(up, 9, UPPER);
  const lower = behind(down, 11, LOWER);
  /** Where the middles of the pieces are along their way. What is wound up reaches less far. */
  const middles = (way: Way, t: number): Map<number, { s: number; part: number; far: number }> => {
    const found = new Map<number, { s: number; part: number; far: number }>();
    let before: { s: number; half: number } | null = null;
    for (const k of way.numbers) {
      const far = way.far(k, t);
      const part = way.part(far);
      const half = halfOf(part);
      // Those that have gone by, or are still to come, have nothing before them.
      const s: number = before && far > 0.55 * PIECE ? before.s + before.half + half : far;
      found.set(k, { s, part, far });
      if (far > -PIECE / 2) before = { s, half };
    }
    return found;
  };
  const known = new Map<Way, Map<number, ReturnType<typeof middles>>>();
  const middleOf = (way: Way, k: number, t: number) => {
    let times = known.get(way);
    if (!times) known.set(way, (times = new Map()));
    const key = Math.round(t * 1e5);
    let list = times.get(key);
    if (!list) times.set(key, (list = middles(way, t)));
    return list.get(k)!;
  };

  /** Far outside of the picture a thread ends, always at the same place. There it fades. */
  const ends = new Map(
    [wayIn, upper, lower].map((way) => {
      const last = way.numbers.at(-1)!;
      return [way, Math.min(middleOf(way, last, 0).s, middleOf(way, last, 1).s) - 1] as const;
    }),
  );
  const still = (way: Way, s: number) => shown(Math.min(1, Math.max(0, (ends.get(way)! - s) / 9)));

  /** How much of the lower thread has been made at a distance from the start of its own piece. */
  const madeOn = (startFar: number, on: number) =>
    Math.min(1, Math.max(0, (FAST * (startFar - MAKER_COMES) - on) / 2 + 0.5));

  // ── Balls for the DNA that is not wound up, or only in part ───────────────
  const loose = (way: Way) => {
    const most = way.whole + PIECE / 2;
    return way.numbers.filter((k) =>
      way.far(k, 0) < most && way.far(k, 1) > -PIECE / 2 - 1
        ? true
        : way.far(k, 1) < most && way.far(k, 0) > -PIECE / 2 - 1,
    );
  };
  const strands = (
    way: Way,
    t: number,
    pick: 'one' | 'two' | 'pair',
    sizeAt: (far: number, on: number) => number,
    tightAt: (far: number, on: number) => number = () => 1,
  ): Pose[] =>
    loose(way).flatMap((k) => {
      const { s, part, far } = middleOf(way, k, t);
      const roll = rollOf(parity(k));
      return Array.from({ length: STEPS }, (_, i): Pose => {
        const on = (PIECE * i) / STEPS - PIECE / 2;
        const size = sizeAt(far + on, on);
        if (far >= way.whole || far + on < 0)
          return { at: way.guide.at(Math.max(0, s + on)).at, size: HIDDEN };
        const step = strandsAt(part, i, roll, tightAt(far + on, on));
        return { at: way.guide.bend(s, step[pick], roll), size: shown(size) };
      });
    });
  builder.addShape('letter', [[0, 0, 0, 0.6, 0]]);
  builder.addShape('letterTwo', [[0, 0, 0, 0.6, 1]]);
  builder.addShape('pair', [[0, 0, 0, 0.62, 2]]);
  const act = (molecule: string, shape: string, poses: (t: number) => Pose[]) =>
    builder.act(molecule, poses, { ...loop, shape, joined: true });
  const always = () => 1;
  act('dna', 'letter', (t) => strands(wayIn, t, 'one', always));
  act('dna', 'letterTwo', (t) => strands(wayIn, t, 'two', always));
  act('dna', 'pair', (t) => strands(wayIn, t, 'pair', always));
  act('dna', 'letter', (t) => strands(upper, t, 'one', always));
  act('newDna', 'letter', (t) => strands(upper, t, 'two', always));
  act('dna', 'pair', (t) => strands(upper, t, 'pair', always));
  /** Of a place on the lower thread: whether the new strand is there, and if it is the first bit. */
  const lowerAt = (far: number, on: number) => {
    // A piece of new DNA begins at the middle of each piece, and is made away from the fork.
    const along = on >= 0 ? on : on + PIECE;
    const startFar = far - along;
    const first = along < 3.6;
    const made = first ? during(startFar, START - 3, START) : madeOn(startFar, along);
    return { made, first: first && startFar < DONE + 22 };
  };
  act('dna', 'letter', (t) => strands(lower, t, 'one', always, (far, on) => lowerAt(far, on).made));
  act('newDna', 'letter', (t) =>
    strands(lower, t, 'two', (far, on) => {
      const { made, first } = lowerAt(far, on);
      return first ? 0 : made;
    }),
  );
  act('primer', 'letter', (t) =>
    strands(lower, t, 'two', (far, on) => {
      const { made, first } = lowerAt(far, on);
      return first ? 1.6 * made : 0;
    }),
  );
  act('dna', 'pair', (t) => strands(lower, t, 'pair', (far, on) => lowerAt(far, on).made));

  // ── Pieces that are wound up ──────────────────────────────────────────────
  for (const odd of [0, 1]) {
    const { first, second } = wholePiece(rollOf(odd));
    builder.addShape(`both${odd}`, [...first, ...second]);
    builder.addShape(`first${odd}`, first);
    builder.addShape(
      `second${odd}`,
      second.map(([x, y, z, r]) => [x, y, z, r, 0]),
    );
    const wholeOnes = (way: Way) => (t: number) =>
      way.numbers
        .filter((k) => parity(k) === odd)
        .map((k): Pose => {
          const { s, far } = middleOf(way, k, t);
          return {
            ...way.guide.pose(s, rollOf(odd)),
            size: far >= way.whole ? still(way, s) : HIDDEN,
          };
        });
    act('dna', `both${odd}`, wholeOnes(wayIn));
    for (const way of [upper, lower]) {
      act('dna', `first${odd}`, wholeOnes(way));
      act('newDna', `second${odd}`, wholeOnes(way));
    }
  }

  // ── Spools ────────────────────────────────────────────────────────────────
  const onPiece = toAxes([0, -1, 0], [0, 0, 1]);
  const seat = (way: Way, k: number, t: number): { at: V3; turn: Q; size: number } => {
    const { s } = middleOf(way, k, t);
    const { at, turn } = way.guide.pose(s, rollOf(parity(k)));
    return {
      at: plus(at, turned(turn, [0, RADIUS, 0])),
      turn: after(turn, onPiece),
      size: still(way, s),
    };
  };
  /** Where a piece is when its spool comes off, or goes on: always the same place. */
  const placeAt = (way: Way, k: number, far: number) => {
    const { at, turn } = way.guide.pose(far, rollOf(parity(k)));
    return { at: plus(at, turned(turn, [0, RADIUS, 0])), turn: after(turn, onPiece) };
  };
  const LEFT = OFF[0] + 4;
  const landsOn = (way: Way) => (way === upper ? UPPER : LOWER)[0] + 3;
  /** An old spool: it comes in, leaves the DNA in front of the machine, and is handed on. */
  const oldSpool = (k: number, t: number): Pose => {
    const inFar = wayIn.far(k, t);
    if (inFar >= LEFT) return seat(wayIn, k, t);
    // The upper and the lower thread get every second one.
    const way = parity(k) ? lower : upper;
    const lands = landsOn(way);
    const far = way.far(k, t);
    if (far >= lands) {
      return way.numbers.includes(k) ? seat(way, k, t) : { at: [-200, 0, 0], size: HIDDEN };
    }
    const u = during(far, -LEFT, lands);
    const from = placeAt(wayIn, k, LEFT);
    const to = placeAt(way, k, lands);
    const over: V3 = way === upper ? [34, 55, 28] : [58, 1, 42];
    const near: V3 = way === upper ? [10, 67, 28] : [36, -25, 40];
    const v = 1 - u;
    const at = plus(
      plus(by(from.at, v ** 3), by(over, 3 * v * v * u)),
      plus(by(near, 3 * v * u * u), by(to.at, u ** 3)),
    );
    return { at, turn: mixedTurn(from.turn, to.turn, u) };
  };
  const all = range(9, -11);
  act('spool', 'spool', (t) => all.map((k) => oldSpool(k, t)));

  /** A new one, brought from outside to each piece that got no old one. */
  const fresh = (way: Way, k: number, t: number) => {
    const lands = landsOn(way);
    const far = way.far(k, t);
    const to = placeAt(way, k, lands);
    const from = plus(to.at, way === upper ? [-10, 34, 20] : [-18, -26, 24]);
    const u = during(far, lands - 48, lands - 2);
    const there = during(far, lands - 56, lands - 44);
    return {
      spool:
        far >= lands
          ? seat(way, k, t)
          : { at: mixed(from, to.at, u), turn: to.turn, size: shown(there) },
      // What brings it goes away again.
      bringer: {
        at: plus(
          mixed(from, to.at, u),
          plus(way === upper ? [-3, 7, 4] : [-3, -7, 4], by(from, 0)),
        ),
        off: during(far, lands + 2, lands + 34),
        back: minus(from, to.at),
        size: there * (1 - during(far, lands + 14, lands + 36)),
      },
    };
  };
  const news = [
    ...upper.numbers.filter((k) => parity(k) === 1).map((k) => ({ way: upper, k })),
    ...lower.numbers.filter((k) => parity(k) === 0).map((k) => ({ way: lower, k })),
  ];
  act('newSpool', 'spool', (t) => news.map(({ way, k }) => fresh(way, k, t).spool));
  builder.act(
    'spoolBringer',
    (t) =>
      news.map(({ way, k }): Pose => {
        const { at, off, back, size } = fresh(way, k, t).bringer;
        return {
          at: plus(at, by(back, 0.8 * off)),
          turn: about(unit([0.3, 1, 0.4]), 2 * (way === upper ? 1 : 2) + off),
          size: shown(size),
        };
      }),
    loop,
  );

  // ── The makers of the lower thread ────────────────────────────────────────
  /** On the lower thread at a distance from the fork, where nothing is wound up yet. */
  const along = (far: number): { at: V3; turn: Q; way: V3 } => {
    const { at, way, side } = down.at(far);
    return { at, way, turn: toAxes(side, way) };
  };
  const starts = range(LOOP, -4);
  const maker = (k: number, t: number): Pose => {
    const far = lower.far(k, t);
    const on = Math.min(PIECE, Math.max(0, FAST * (far - MAKER_COMES)));
    const { at, turn, way } = along(Math.max(0, far + on));
    const comes = during(far, START, MAKER_COMES);
    const goes = during(far, DONE, DONE + 26);
    const aside: V3 = plus(by(way, -4), [10, -22, 14]);
    return {
      at: plus(at, plus(by(aside, 1 - comes), by([-6, -30, 16], goes))),
      turn: after(turn, about([0, 1, 0], 0.7 * goes)),
      size: shown(comes * (1 - during(far, DONE + 8, DONE + 26))),
    };
  };
  builder.act('pieceMaker', (t) => starts.map((k) => maker(k, t)), loop);
  /** The ring that holds it stays on the DNA a little longer. */
  builder.act(
    'clampRing',
    (t) =>
      starts.map((k): Pose => {
        const far = lower.far(k, t);
        const on = Math.min(PIECE, Math.max(0, FAST * (far - MAKER_COMES)));
        const { at, turn } = along(Math.max(0, far + on));
        const comes = during(far, START, MAKER_COMES);
        return {
          at: plus(at, by([10, -20, 14], 1 - comes)),
          turn,
          size: shown(comes * (1 - during(far, DONE + 34, DONE + 46))),
        };
      }),
    loop,
  );
  const STARTER = along(START).at;
  builder.act('starter', (t) => {
    // It dips to the thread each time a new piece is to begin.
    const beat = (LOOP * t - START / PIECE + 2) % 1;
    const dips = Math.max(during(beat, 0.82, 1), 1 - during(beat, 0.04, 0.24));
    return [
      {
        at: plus(STARTER, [15 - 6 * dips, -5 + 1.5 * dips, 5]),
        turn: about(unit([0.2, 1, 0.3]), 0.6 + 0.35 * dips),
      },
    ];
  });

  // ── What covers the single thread ─────────────────────────────────────────
  const EACH = 6;
  const covers = range(LOOP, -4).flatMap((k) => range(0, EACH - 1).map((n) => ({ k, n })));
  builder.act(
    'coverSingle',
    (t) =>
      covers.map(({ k, n }): Pose => {
        // Of the piece that begins at the middle of piece k.
        const on = 6 + ((n + 0.5) * (PIECE - 6)) / EACH;
        const startFar = lower.far(k, t);
        const far = startFar + on;
        const { at, turn, way } = along(Math.max(0, far));
        const left = FAST * (startFar - MAKER_COMES) - on + 12;
        const goes = during(left, 0, 14);
        const out = unit([way[1], -way[0], 0.7]);
        const roll = about([0, 1, 0], 1.9 * n);
        return {
          at: plus(at, by(out, 1.2 + 15 * goes)),
          turn: after(turn, roll),
          size: shown(during(far, 6, 15) * (1 - goes)),
        };
      }),
    loop,
  );

  // ── Other threads behind, that have not been copied yet ───────────────────
  const BACK: readonly (readonly V3[])[] = [
    [
      [-160, 6, -30],
      [-110, 16, -36],
      [-60, 2, -30],
      [-20, 12, -40],
      [20, -18, -34],
      [66, -6, -42],
      [110, -30, -34],
      [160, -26, -38],
    ],
    [
      [-70, 110, -40],
      [-20, 78, -32],
      [26, 88, -42],
      [62, 62, -32],
      [100, 70, -40],
      [160, 48, -34],
    ],
    [
      [-150, -88, -36],
      [-100, -74, -42],
      [-50, -86, -34],
      [-6, -70, -42],
      [40, -90, -34],
      [90, -72, -42],
      [150, -84, -34],
    ],
  ];
  for (const places of BACK) {
    const guide = new Guide(places);
    for (let s = 8 * random(), k = 0; s < 340; s += 2 * halfOf(1), k++) {
      const { at, turn } = guide.pose(s, rollOf(k % 2));
      if (Math.abs(at[0]) > SIZE[0] / 2 || Math.abs(at[1]) > SIZE[1] / 2) continue;
      builder.add('dna', at, turn, { shape: `both${k % 2}`, joined: true });
      builder.add('spool', plus(at, turned(turn, [0, RADIUS, 0])), after(turn, onPiece));
    }
  }

  // ── What name tags point to ───────────────────────────────────────────────
  builder.point('machine', () => inMachine([-1, 2, 8]));
  const tagged = (way: Way, k: number) => (t: number) => plus(seat(way, k, t).at, [0, 0, 4]);
  builder.point('old', (t) => (t < 0.3 ? tagged(wayIn, 2)(t) : null));
  builder.point('smooth', (t) => plus(up.at(22).at, [0, 0.4 * t, 1]));
  builder.point('cover', (t) => {
    const far = lower.far(1, t) + PIECE * 0.7;
    const { at, way } = along(Math.max(0, far));
    return far > 14 && far < 74 ? plus(at, by(unit([way[1], -way[0], 0.7]), 3)) : null;
  });
  builder.point('maker', (t) => {
    const far = lower.far(1, t);
    return far > MAKER_COMES && far < DONE ? maker(1, t).at : null;
  });
  builder.point('starter', () => plus(STARTER, [12, -5, 9]));
  builder.point('primer', (t) => {
    const far = lower.far(1, t);
    return far > START && far < DONE + 20 ? plus(along(far + 1.5).at, [0, 0, 1]) : null;
  });
  builder.point('handed', (t) => {
    const { at } = oldSpool(1, t);
    return t > 0.3 && t < 0.97 ? plus(at, [0, 0, 3]) : null;
  });
  builder.point('fresh', (t) => {
    const { spool } = fresh(upper, 1, t);
    return t > 0.6 && spool.size > 0.5 ? plus(spool.at, [0, 0, 3]) : null;
  });

  // ── What swims behind ─────────────────────────────────────────────────────
  const room: Room = (_x, _y, z) => -22 - z;
  return builder.finish([
    {
      room,
      usual: 0.04,
      known: [],
      rest: [
        ['hsp90', 0.3],
        ['aldolase', 0.4],
        ['importin', 0.3],
      ],
    },
  ]);
}
