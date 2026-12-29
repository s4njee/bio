import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import type { Pose } from './film';
import { addLipids, largeLipid } from './membrane';
import { type Body, skin } from './surface';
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
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';

/**
 * The front edge of a cell that crawls, seen from above with its upper skin taken away. The picture
 * rides along with the edge, so the net of actin slides back under it. The net repeats itself, and
 * one loop of the film is one repeat: it never has to begin again.
 */

const SIZE = [340, 204, 92] as const;
const [WIDE, , DEEP] = SIZE;
const SKIN = 2.6;
const UP: V3 = [0, 1, 0];
/** The front edge, and how it rounds off to the lower skin at the back of the picture. */
const EDGE = 80;
const FLOOR = -DEEP / 2 + 4;
const ROUND = 24;
/** One repeat of the net. */
const REPEAT = 164;
/** From here on things are above the edge at the start of the film. */
const START = EDGE + 12;

const ripple = (x: number) => 2.6 * Math.sin(x / 37 + 0.5) + 1.6 * Math.sin(x / 16.5);

/** Positive outside of the cell. */
const cell: Body = (x, y, z) => {
  const up = y - EDGE - ripple(x) + ROUND;
  const back = FLOOR + ROUND - z;
  return Math.hypot(Math.max(0, up), Math.max(0, back)) + Math.min(0, Math.max(up, back)) - ROUND;
};
/** How high the inside of the edge is. */
const edgeAt = (x: number, z: number): number => {
  const back = Math.min(ROUND, Math.max(0, FLOOR + ROUND - z));
  return EDGE + ripple(x) - ROUND + Math.sqrt(ROUND ** 2 - back ** 2) - SKIN;
};

/** One filament of the net: where it begins, which way it grows, where it branches and ends. */
interface Filament {
  readonly from: V3;
  readonly way: V3;
  readonly long: number;
  readonly branchesAt: number;
  /** How the seven proteins of the branch sit on it. */
  readonly seat: Q;
  readonly spin: number;
  /** At this height it is taken apart. */
  readonly gone: number;
}

const LEAN = (35 * Math.PI) / 180;

/** Four filaments, each growing out of the one before, that lead back to where they began. */
function lineage(
  structures: Structures,
  random: () => number,
  tilt: number,
  shares: readonly [number, number],
  beyond: readonly number[],
): Filament[] {
  const { marks } = structures.branch!;
  const [foot, wayOut] = [marks.from, marks.way] as unknown as [V3, V3];
  let way: V3 = unit([Math.sin(LEAN), Math.cos(LEAN), tilt]);
  const ways: V3[] = [];
  const seats: Q[] = [];
  for (let k = 0; k < 4; k++) {
    ways.push(way);
    const side = k % 2 ? 1 : -1;
    const wanted = unit([side * Math.sin(LEAN), Math.cos(LEAN), side * tilt]);
    // The seven may sit anywhere around the old filament. This is where the new one points right.
    const flat = unit(minus(wanted, by(way, dot(wanted, way))));
    const seat = Array.from({ length: 72 }, (_, i) =>
      toAxes(turned(about(way, (i * Math.PI) / 36), flat), way),
    ).reduce((a, b) => (dot(turned(b, wayOut), wanted) > dot(turned(a, wayOut), wanted) ? b : a));
    seats.push(seat);
    way = unit(turned(seat, wayOut));
  }
  // How far along each is its branch, so that after four of them everything is one repeat higher.
  const steps = seats.map((seat) => turned(seat, foot));
  const sum = (list: readonly V3[]) => list.reduce(plus, [0, 0, 0] as V3);
  const [a, b] = [
    plus(by(ways[0]!, shares[0]), by(ways[2]!, 1 - shares[0])),
    plus(by(ways[1]!, shares[1]), by(ways[3]!, 1 - shares[1])),
  ];
  const rest = minus([0, REPEAT, 0], sum(steps));
  const det = a[0] * b[1] - a[1] * b[0];
  const [p, q] = [(rest[0] * b[1] - rest[1] * b[0]) / det, (a[0] * rest[1] - a[1] * rest[0]) / det];
  const lengths = [p * shares[0], q * shares[1], p * (1 - shares[0]), q * (1 - shares[1])];
  const drift = by(
    minus(plus(sum(ways.map((w, k) => by(w, lengths[k]!))), sum(steps)), [0, REPEAT, 0]),
    0.25,
  );
  let from: V3 = [0, 0, 0];
  return ways.map((w, k) => {
    const one: Filament = {
      from,
      way: w,
      branchesAt: lengths[k]!,
      long: lengths[k]! + beyond[k]!,
      seat: seats[k]!,
      spin: 2 * Math.PI * random(),
      gone: -98 + 44 * random(),
    };
    from = minus(plus(plus(from, by(w, lengths[k]!)), steps[k]!), drift);
    return one;
  });
}

export function crawl(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const actin = structures.actin!.marks as Record<'rise' | 'turn', number>;

  // ── The net ───────────────────────────────────────────────────────────────
  const net: Filament[] = [];
  /** Places along what is there already, with the repeats next to them. */
  const taken: V3[] = [];
  const along = ({ from, way, long }: Filament): V3[] =>
    Array.from({ length: Math.ceil(long / 7) + 1 }, (_, i) => plus(from, by(way, 7 * i)));
  const wrap = (y: number) => y - REPEAT * Math.floor(y / REPEAT);
  const gap = (list: readonly Filament[]): number => {
    let least = 1e9;
    for (const p of list.flatMap(along)) {
      for (const o of taken) {
        let dy = Math.abs(wrap(p[1]) - o[1]);
        dy = Math.min(dy, REPEAT - dy);
        least = Math.min(least, (p[0] - o[0]) ** 2 + dy * dy + (p[2] - o[2]) ** 2);
      }
    }
    return least;
  };
  const put = (list: readonly Filament[]) => {
    net.push(...list);
    for (const p of list.flatMap(along)) taken.push([p[0], wrap(p[1]), p[2]]);
  };
  const placed = (list: readonly Filament[], at: V3): Filament[] =>
    list.map((one) => ({ ...one, from: plus(one.from, at) }));
  // The one that the film follows, in front. Its first branch passes the edge a while after the start.
  const leading = lineage(structures, random, 0.03, [0.5, 0.5], [34, 40, 30, 46]);
  const [first] = leading as [Filament];
  const FORKS = 0.21;
  const heroes = placed(leading, [
    -34,
    EDGE - 5 + FORKS * REPEAT - first.from[1] - first.way[1] * first.branchesAt,
    DEEP / 2 - 13,
  ]).map((one) => ({ ...one, gone: -62 }));
  put(heroes);
  const LINEAGES = 36;
  for (let n = 1; n < LINEAGES; n++) {
    let best: Filament[] = [];
    let most = -1;
    for (let k = 0; k < 9; k++) {
      const depth = random();
      const list = placed(
        lineage(
          structures,
          random,
          0.36 * (random() - 0.5),
          [0.36 + 0.28 * random(), 0.36 + 0.28 * random()],
          Array.from({ length: 4 }, () => 12 + 58 * random() ** 1.5),
        ),
        [(WIDE + 20) * (random() - 0.5) - 15, REPEAT * random(), FLOOR + 9 + depth * (DEEP - 20)],
      );
      const far = gap(list);
      if (far > most) [best, most] = [list, far];
    }
    put(best);
  }

  // ── The film: all of it slides back, and is only seen inside of the edge ──
  /** Each thing of the net is there where it comes from, and one and two repeats farther back. */
  const repeats = (at: V3): V3[] => {
    const y = START + wrap(at[1] - START);
    return [0, 1, 2].map((k) => [at[0], y - k * REPEAT, at[2]] as V3);
  };
  const NOTHING = 1e-4;
  const isSeen = ([x, , z]: V3) => Math.abs(x) < WIDE / 2 && z > FLOOR + SKIN && z < DEEP / 2 + 2;
  interface Part {
    readonly at: V3;
    readonly turn: Q;
    /** Below this it is gone. */
    readonly gone: number;
    /** It comes only this near to where it goes. */
    readonly only?: number;
    /** How far below the edge it first shows. */
    readonly under: number;
  }
  const film = (list: readonly Part[]) => {
    const all = list
      .filter(({ at }) => isSeen(at))
      .flatMap((one) =>
        repeats(one.at).map((at) => ({ ...one, at, edge: edgeAt(at[0], at[2]) - one.under })),
      )
      .filter(({ at, gone }) => at[1] > gone - 4);
    return (t: number): Pose[] =>
      all.map(({ at, turn, gone, only, edge }) => {
        const y = at[1] - REPEAT * t;
        const size =
          Math.min(1, Math.max(0, (edge - y) / 2.6)) *
          Math.min(1, Math.max(0, (y - gone) / 3)) *
          (only === undefined ? 1 : Math.min(1, Math.max(0, (gone + only - y) / 6)));
        return { at: [at[0], y, at[2]], turn, size: Math.max(NOTHING, size) };
      });
  };
  const moving = { moments: 48, endless: true } as const;
  const subunits = net.map(({ from, way, long, spin, gone }) => {
    const lay = between(UP, way);
    return Array.from({ length: Math.floor(long / actin.rise) }, (_, k): Part => ({
      at: plus(from, by(way, k * actin.rise)),
      turn: after(lay, about(UP, spin + k * actin.turn)),
      // The old end goes first.
      gone: gone + 3 * random(),
      under: 1.5,
    }));
  });
  builder.act('actin', film(subunits.flat()), { ...moving, tremble: 0.08 });
  // Old filaments get studs along them, and break where those are.
  const studs = subunits.flat().filter((_, i) => i % 5 !== 2);
  builder.act('cofilin', film(studs.map((one) => ({ ...one, only: 26 }))), moving);
  const junction = ({ from, way, branchesAt }: Filament) => plus(from, by(way, branchesAt));
  builder.act(
    'arp',
    film(net.map((one) => ({ at: junction(one), turn: one.seat, gone: one.gone + 4, under: 5 }))),
    { ...moving, shape: 'branch', tremble: 0.08 },
  );
  const lidOf = ({ from, way, long }: Filament) => plus(from, by(way, long + 1.8));
  builder.act(
    'capper',
    film(
      net.map((one) => ({
        at: lidOf(one),
        turn: after(between(UP, one.way), about(UP, one.spin)),
        gone: one.gone + 2,
        under: 2.5,
      })),
    ),
    { ...moving, tremble: 0.08 },
  );

  // ── Under the skin: what tells the branching to begin ─────────────────────
  const waves: V3[] = [];
  for (let k = 0; k < 400 && waves.length < 18; k++) {
    const [x, z] = [(WIDE - 24) * (random() - 0.5), FLOOR + 16 + (DEEP - 24) * random()];
    const at: V3 = [x, edgeAt(x, z) - 4.2, z];
    if (waves.every((one) => length(minus(one, at)) > 21)) waves.push(at);
  }
  for (const at of waves) {
    builder.add('wave', at, after(about(UP, 6.283 * random()), about([0, 0, 1], Math.PI / 2)), {
      tremble: 0.15,
      solid: false,
    });
  }

  builder.addShape('large', largeLipid(1.06));
  addLipids(builder, skin(cell, SIZE, 1.85, random), { shape: 'large' });

  // ── What name tags point to ───────────────────────────────────────────────
  const [mother, daughter] = heroes as [Filament, Filament];
  const [branch] = repeats(junction(mother)) as [V3, V3, V3];
  const height = (at: V3, t: number): V3 => [at[0], at[1] - REPEAT * t, at[2]];
  const within = (at: V3, low = -72): V3 | null =>
    at[1] < edgeAt(at[0], at[2]) - 2 && at[1] > low ? at : null;
  // Where the old one is at any time, counted from its branch.
  const onMother = (far: number, t: number) => plus(height(branch, t), by(mother.way, far));
  const tipOf = (t: number): V3 => {
    const most = mother.long - mother.branchesAt;
    let far = -mother.branchesAt;
    while (far < most && within(onMother(far + 1, t))) far++;
    return onMother(far, t);
  };
  const lid = mother.long - mother.branchesAt + 1.8;
  builder.point('tip', (t) =>
    within(onMother(lid, t)) ? null : within(plus(tipOf(t), [0, -3, 2])),
  );
  builder.point('branch', (t) => within(height(branch, t)));
  builder.point('young', (t) => {
    const at = plus(height(branch, t), by(daughter.way, 13));
    return within(at);
  });
  builder.point('cap', (t) => within(onMother(lid, t)));
  builder.point('studs', (t) => {
    // The lowest place of the old one that is still there.
    for (let far = -mother.branchesAt + 2; far < lid; far += 1.5) {
      const at = onMother(far, t);
      if (at[1] > mother.gone + 6) return at[1] < mother.gone + 18 ? at : null;
    }
    return null;
  });
  const near = waves
    .filter((at) => at[2] > 4)
    .reduce((a, b) => (Math.abs(b[0] - 30) < Math.abs(a[0] - 30) ? b : a));
  builder.point('wave', () => near);
  builder.point('skin', () => [58, EDGE + ripple(58), DEEP / 2 - 1]);

  // ── What swims ────────────────────────────────────────────────────────────
  const inside: Room = (x, y, z) => -cell(x, y, z) - SKIN;
  return builder.finish([
    {
      room: inside,
      usual: 0.022,
      known: [['capper', 1000]],
      rest: [
        ['looseActin', 0.6],
        ['aldolase', 0.4],
      ],
    },
  ]);
}
