import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { type Beads, doubleHelix } from './curves';
import { during, mixed, onTheWay, type Pose, wobble } from './film';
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
 * Where a chromosome is pulled apart. Its two copies stand side by side in the middle, and tubes
 * from both ends of the cell pull on them. Everything here is about x: left and right are alike.
 */

const SIZE = [420, 232, 104] as const;
const [WIDE, HIGH, DEEP] = SIZE;
const UP: V3 = [0, 1, 0];
const SIDES = [-1, 1] as const;

/** How far each copy goes, and when. */
const PULL = 34;
const CUT = 0.27;
const GO = [0.45, 0.86] as const;
const BACK = [0.945, 0.995] as const;

/** Each copy of the chromosome: a column, with its middle this far from the middle. */
const COLUMN = { x: 37, wide: 24, deep: 47 } as const;
/** The seats stand on a bulge, and farther up and down the copies are thinner there. */
const bulge = (y: number, z: number) => 7 - 20 * (y / 100) ** 2 - 9 * (z / 50) ** 2;
/** Where the spools of the centromeres sit, and where the tubes end. */
const PLATE = 58;
const TIP = 114;
/** Of the tube, from its axis to the middle of its wall. */
const WALL = 11.14;
/** Radius of the curls that the ends of a shrinking tube make. */
const CURL = 21;
/** How far the arms reach beyond their feet. */
const ROD = 36;

/** From 0, side by side, to 1, apart. */
const apart = (t: number) => during(t, ...GO) - during(t, ...BACK);

/** The ring: two arms from the lock below to the hinge above. */
const HINGE: V3 = [0, 37, 0];
const armOf = (side: 1 | -1, part: number): Beads =>
  Array.from({ length: 62 }, (_, i) => {
    const u = (i + 1) / 63;
    // Two threads wound about each other.
    const wind = 2 * Math.PI * u * 5 + (i % 2) * Math.PI;
    const [cos, sin] = [Math.cos(wind), Math.sin(wind)];
    return [
      side * (2 + 14.5 * Math.sin(Math.PI * u) ** 0.8 + 0.45 * cos),
      4 + 31 * u,
      0.45 * sin,
      0.92,
      part,
    ];
  });

export function pull(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const tube = structures.tubulin!.marks as Record<'turn' | 'rise' | 'repeat', number>;
  const beadsOf = (id: string, move: (p: V3) => V3 = (p) => p, part?: number): Beads => {
    const { beads, parts } = structures[id]!;
    return Array.from(parts, (own, i) => [
      ...move([beads[4 * i]!, beads[4 * i + 1]!, beads[4 * i + 2]!]),
      beads[4 * i + 3]!,
      part ?? own,
    ]);
  };
  const swing = wobble(random, 0.7);
  /** How far one copy, with all that holds on to it, has been moved. */
  const shift = (side: number, t: number): V3 => {
    const [x, y, z] = swing(t);
    return plus([side * PULL * apart(t), 0, 0], [1.6 * x, 0.5 * y, 0.3 * z]);
  };
  const rides = { moments: 160 } as const;
  /** Copies that ride along with one side. */
  const ride = (
    side: number,
    list: readonly { at: V3; turn: Q }[],
    molecule: string,
    shape = molecule,
    joined = false,
  ) =>
    builder.act(
      molecule,
      (t) => {
        const off = shift(side, t);
        return list.map(({ at, turn }) => ({ at: plus(at, off), turn }));
      },
      { ...rides, shape, joined },
    );

  // ── Tubes. Their live ends face the chromosome ────────────────────────────
  const axes: V3[] = [
    [0, -91, 12],
    [0, -47, 24],
    [0, 1, 17],
    [0, 46, 25],
    [0, 92, 10],
    [0, -70, -27],
    [0, -20, -22],
    [0, 25, -28],
    [0, 69, -20],
  ];
  interface Tube {
    readonly side: 1 | -1;
    readonly axis: V3;
    readonly spin: number;
    readonly off: number;
    /** All come from about the same place, far outside of the picture. */
    readonly lean: Q;
    readonly sway: (t: number) => V3;
  }
  const tubes: Tube[] = SIDES.flatMap((side) =>
    axes.map((axis, k) => ({
      side,
      axis,
      spin: 6.283 * random(),
      off: bulge(axis[1], axis[2]) + (k === 2 ? 0 : 17 * (random() - 0.5)),
      lean: between(
        [side, 0, 0],
        [side, -0.0021 * axis[1] + 0.07 * (random() - 0.5), -0.002 * axis[2]],
      ),
      sway: wobble(random, 0.8),
    })),
  );
  const tipOf = (one: Tube, t: number) =>
    TIP + one.off + PULL * apart(t) + one.side * 1.6 * swing(t)[0] + one.sway(t)[0];
  /** Over this length from its end, a tube has come apart into its strands. */
  const loose = (t: number) =>
    12 + 14 * (during(t, GO[0] - 0.03, GO[0] + 0.03) - during(t, 0.88, 0.94));
  const FIXED_FROM = TIP + PULL + 50;
  /** Leans a tube about the place where its end is at first. */
  const leaning = ({ side, axis, lean }: Tube, at: V3, turn: Q): { at: V3; turn: Q } => {
    const about0: V3 = [side * TIP, axis[1], axis[2]];
    return { at: plus(about0, turned(lean, minus(at, about0))), turn: after(lean, turn) };
  };
  const dimers = tubes.flatMap((one) => {
    const { side, axis, spin } = one;
    // Up in the shape is towards the live end, which is on the inside.
    const lay = toAxes([0, 0, 1], [-side, 0, 0]);
    return Array.from({ length: 13 }, (_, strand) => {
      const turn = after(lay, about(UP, spin + strand * tube.turn));
      const out = unit(turned(turn, [1, 0, 0]));
      const list: { x: number; turn: Q; out: V3; one: Tube }[] = [];
      for (let x = TIP - 40; x < WIDE / 2; x += tube.repeat) {
        const far = x - ((strand * tube.rise) % tube.repeat);
        if (far > FIXED_FROM) {
          const put = leaning(one, [side * far, axis[1], axis[2]], turn);
          builder.add('tubulin', put.at, put.turn, { tremble: 0.04 });
        } else list.push({ x: far, turn, out, one });
      }
      return list;
    }).flat();
  });
  builder.act(
    'tubulin',
    (t) => {
      const curl = loose(t);
      return dimers.map(({ x, turn, out, one }): Pose => {
        const s = x - tipOf(one, t);
        const size = Math.min(1, Math.max(0, s / 5 + 0.5));
        const { side, axis } = one;
        if (s >= curl) return { ...leaning(one, [side * x, axis[1], axis[2]], turn), size };
        // Along an arc that bends away from the axis.
        const angle = (curl - s) / CURL;
        const wall = WALL + CURL * (1 - Math.cos(angle));
        const along = x + (curl - s) - CURL * Math.sin(angle);
        // The shape has its axis at the origin, so the wall is what must land there.
        const bend = after(between([-side, 0, 0], bent(-side, out, angle)), turn);
        const middle = plus([side * along, axis[1], axis[2]], by(out, wall));
        return { ...leaning(one, minus(middle, turned(bend, [WALL, 0, 0])), bend), size };
      });
    },
    rides,
  );

  // ── What holds on to them ─────────────────────────────────────────────────
  const foot = (structures.armFoot!.marks.end as unknown as V3)[1];
  const LONG = foot + ROD + 3;
  /** They have a joint in the middle, so some are bent more than others. */
  const BENDS = [0.6, 3, 5.5];
  BENDS.forEach((bend, n) => {
    const rod: Beads = Array.from({ length: 72 }, (_, i) => {
      const wind = 0.55 * i + (i % 2) * Math.PI;
      const u = i / 71;
      const kink = bend * (u < 0.45 ? u / 0.45 : (1 - u) / 0.55);
      return [kink + 0.5 * Math.cos(wind), foot + ROD * u, 0.5 * Math.sin(wind), 0.74, 0];
    });
    builder.addShape(`arm${n}`, [
      ...beadsOf('armFoot'),
      ...rod,
      ...beadsOf('armHead', ([x, y, z]) => [x, y + LONG, z]),
    ]);
  });
  const holds = SIDES.map((side) =>
    tubes
      .filter((one) => one.side === side)
      .map(({ axis }) => {
        const first = 6.283 * random();
        const ring = (k: number, many: number, far: number): V3 => {
          const angle = first + (2 * Math.PI * (k + 0.3 * random())) / many;
          return [0, far * Math.cos(angle), far * Math.sin(angle)];
        };
        const centres = [0, 1, 2].map((k) => {
          const [, y, z] = plus(axis, ring(k, 3, 15));
          const at: V3 = [side * (PLATE + bulge(y, z) + 5 * random()), y, z];
          return { at, turn: after(between(UP, [side, 0, 0]), about(UP, 6.283 * random())) };
        });
        const arms = Array.from({ length: 9 }, (_, k) => {
          const out = ring(k, 9, 1);
          const far = 15 + 9 * random();
          const [, y, z] = plus(axis, by(out, far));
          const from: V3 = [side * (PLATE + 10 + bulge(y, z) + 9 * random()), y, z];
          const inward = far - 14.8;
          const to = plus(from, [side * Math.sqrt(LONG ** 2 - inward ** 2), 0, 0]);
          const way = unit(minus(minus(to, by(out, inward)), from));
          return { at: from, turn: after(between(UP, way), about(UP, 6.283 * random())) };
        });
        return { centres, arms };
      }),
  );
  SIDES.forEach((side, k) => {
    ride(
      side,
      holds[k]!.flatMap(({ centres }) => centres),
      'centromere',
    );
    const arms = holds[k]!.flatMap((one) => one.arms);
    BENDS.forEach((_, n) =>
      ride(
        side,
        arms.filter((_one, i) => i % BENDS.length === n),
        'arm',
        `arm${n}`,
      ),
    );
  });

  // ── The two copies: DNA on its spools ─────────────────────────────────────
  const RINGS = [-92, -46, 0, 46, 92].map((y, k) => ({
    y: y + 1 + [3, -4, 0, 5, -2][k]!,
    z: 36 + [0, 5, 2, 6, -2][k]!,
    // None quite faces the front.
    faces: [0.4, -0.3, 0.15, -0.5, 0.35][k]!,
    // Every second one is upside down.
    over: k % 2 === 1,
  }));
  const spools = SIDES.map((side, k) => {
    const list: V3[] = [];
    for (let n = 0; n < 60_000 && list.length < 330; n++) {
      const [a, b] = [2 * random() - 1, 2 * random() - 1];
      if (a * a + b * b > 1) continue;
      const y = (HIGH - 10) * (random() - 0.5);
      const z = COLUMN.deep * b;
      // The outer side follows the bulge, and the inner one waves a little.
      const outer = a > 0 ? bulge(y, z) - 2 : -4 * Math.sin(y / 23 + 2 * side) - 1;
      const at: V3 = [side * (COLUMN.x + COLUMN.wide * a + Math.abs(a) * outer), y, z];
      if (list.some((one) => length(minus(one, at)) < 12.4)) continue;
      if (holds[k]!.some(({ centres }) => centres.some((one) => length(minus(one.at, at)) < 13)))
        continue;
      list.push(at);
    }
    ride(
      side,
      list.map((at) => ({
        at,
        turn: after(
          about(unit([random() - 0.5, random() - 0.5, random() - 0.5]), 6.283 * random()),
          about(UP, random()),
        ),
      })),
      'nucleosome',
    );
    // The thread between them, from each to the nearest that has none yet.
    const free = new Set(list);
    let at = list.reduce((a, b) => (b[1] < a[1] ? b : a));
    free.delete(at);
    const thread: Beads = [];
    while (free.size) {
      let next: V3 | null = null;
      let near = 26;
      for (const one of free) {
        const far = length(minus(one, at));
        if (far < near) [next, near] = [one, far];
      }
      if (!next) {
        next = [...free][0]!;
      } else {
        const way = unit(minus(next, at));
        const bow: V3 = [5 * (random() - 0.5), 5 * (random() - 0.5), 5 * (random() - 0.5)];
        const middle = plus(mixed(at, next, 0.5), bow);
        thread.push(...doubleHelix([plus(at, by(way, 3.5)), middle, minus(next, by(way, 3.5))]));
      }
      free.delete(next);
      at = next;
    }
    // Where a ring is, one loop of each copy goes through it.
    for (const { y, z } of RINGS) {
      thread.push(
        ...doubleHelix(
          [
            [side * 30, y - 13, z - 12],
            [side * 15, y - 5, z - 13],
            [side * 5.5, y, z - 5],
            [side * 5, y, z + 3],
            [side * 11, y + 3, z + 11],
            [side * 24, y + 10, z + 9],
            [side * 33, y + 14, z + 3],
          ],
          y,
        ),
      );
    }
    builder.addShape(`thread${k}`, thread);
    ride(side, [{ at: [0, 0, 0], turn: [0, 0, 0, 1] }], 'dna', `thread${k}`, true);
    return list;
  });

  // ── Rings that hold both together, and what cuts them ─────────────────────
  const low = (p: V3): V3 => plus(p, [0, -1, 0]);
  const lock = beadsOf('ringLock', low);
  builder.addShape('ringLeft', [...armOf(-1, 0), ...lock.filter((one) => one[4] === 0)]);
  builder.addShape('ringRight', [
    ...armOf(1, 1),
    ...lock.filter((one) => one[4] !== 0),
    ...beadsOf('ringHinge', (p) => plus(p, HINGE), 3),
  ]);
  const opensAt = (k: number) => CUT + 0.028 * k;
  const ringAt = (k: number, t: number): { at: V3; turn: Q; open: number } => {
    const { y, z, over, faces } = RINGS[k]!;
    const open = during(t, opensAt(k), opensAt(k) + 0.05) - during(t, 0.955, 0.995);
    const side = k % 2 ? 1 : -1;
    const turn = after(about(UP, faces), about([0, 0, 1], over ? Math.PI : 0));
    // The ring is about its middle, and in the end goes with one of the two.
    const middle = turned(turn, [0, 19, 0]);
    const goes = by(shift(side, t), 1);
    const still = by(swing(t), 1);
    const at = plus(
      minus([0, y, z], middle),
      mixed([1.6 * still[0], 0, 0], plus(goes, [side * -4, 0, 5]), open),
    );
    return { at, turn, open };
  };
  const half = (side: 1 | -1) => (t: number) =>
    RINGS.map((_, k): Pose => {
      const { at, turn, open } = ringAt(k, t);
      // Both halves swing open about the hinge.
      const swings = about([0, 0, 1], side * 0.62 * open);
      const off = minus(HINGE, turned(swings, HINGE));
      return { at: plus(at, turned(turn, off)), turn: after(turn, swings) };
    });
  builder.act('cohesin', half(-1), { shape: 'ringLeft', joined: true });
  builder.act('cohesin', half(1), { shape: 'ringRight', joined: true });
  const cutters = RINGS.map(({ y, z, over }, k) => {
    const lockAt: V3 = [0, y + (over ? 19 : -19), z];
    const near = plus(lockAt, [0, over ? 4 : -4, 13]);
    const from = plus(near, [22 * (random() - 0.5), (over ? 1 : -1) * 6, 34]);
    const sway = wobble(random, 0.6);
    const turn = about(unit([random(), random(), random()]), 3 * random());
    const begin = opensAt(k) - 0.13;
    return (t: number): Pose => {
      const pose = onTheWay(
        [
          [Math.max(0.02, begin), { at: from, turn, size: 0 }],
          [begin + 0.03, { at: mixed(from, near, 0.2), turn, size: 1 }],
          [opensAt(k) - 0.02, { at: near, turn, size: 1 }],
          [opensAt(k) + 0.05, { at: near, turn, size: 1 }],
          [opensAt(k) + 0.13, { at: from, turn, size: 0 }],
        ],
        t,
      );
      return { ...pose, at: plus(pose.at, sway(t)) };
    };
  });
  builder.act('separase', (t) => cutters.map((one) => one(t)));

  // ── What name tags point to ───────────────────────────────────────────────
  const right = tubes.find(({ side, axis }) => side === 1 && axis[1] === 1)!;
  builder.point('tube', (t) => [tipOf(right, t) + 50, 8, 18 + 9]);
  builder.point('curl', (t) => [tipOf(right, t) + 6, 1 + 15, 18 + 5]);
  const arm = holds[0]![2]!.arms.reduce((a, b) => (b.at[2] - b.at[1] > a.at[2] - a.at[1] ? b : a));
  builder.point('arm', (t) =>
    plus(plus(arm.at, turned(arm.turn, [0, foot + 0.6 * ROD, 0])), shift(-1, t)),
  );
  const seat = holds[0]![1]!.centres.reduce((a, b) => (b.at[2] > a.at[2] ? b : a));
  builder.point('seat', (t) => plus(plus(seat.at, turned(seat.turn, [0, 9, 0])), shift(-1, t)));
  const spool = spools[1]!.reduce((a, b) =>
    b[2] - 0.6 * Math.abs(b[1] - 25) > a[2] - 0.6 * Math.abs(a[1] - 25) ? b : a,
  );
  builder.point('spool', (t) => plus(plus(spool, [0, 0, 4]), shift(1, t)));
  builder.point('ring', (t) => {
    const { at, turn } = ringAt(2, t);
    return plus(at, turned(turn, [0, 35, 1]));
  });
  builder.point('cutter', (t) => {
    const { at, size = 1 } = cutters[2]!(t);
    return size > 0.5 ? at : null;
  });

  // ── What swims ────────────────────────────────────────────────────────────
  const around: Room = (x, y, z) =>
    Math.min(
      Math.abs(x) - PLATE - 40,
      Math.min(...axes.map((axis) => Math.hypot(y - axis[1], z - axis[2]))) - 15,
      DEEP,
    );
  return builder.finish([
    {
      room: around,
      usual: 0.03,
      known: [],
      rest: [
        ['hsp90', 0.4],
        ['aldolase', 0.4],
        ['ran', 0.2],
      ],
    },
  ]);
}

/** The way of a strand that has bent outwards by an angle, seen from the end that is still whole. */
function bent(side: number, out: V3, angle: number): V3 {
  return plus([side * Math.cos(angle), 0, 0], by(out, Math.sin(angle)));
}
