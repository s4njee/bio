import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import type { Beads } from './curves';
import { during, mixed, mixedTurn, onTheWay, type Pose, wobble } from './film';
import { addLipids, largeLipid, type Spot } from './membrane';
import { inAnimalCell } from './places';
import { type Body, skin, without } from './surface';
import {
  about,
  after,
  by,
  cross,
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
 * A killer cell, above, holds on to a cell with a virus in it, below. Between them a bag of
 * poison has opened. All is cut at the front, to look into the bags and through one of the holes.
 */

const SIZE = [336, 240, 88] as const;
const [WIDE, , DEEP] = SIZE;
const FRONT = DEEP / 2;
const UP: V3 = [0, 1, 0];
const OVER_Z: Q = about([0, 0, 1], Math.PI);

/** The skin of the cell below. That of the killer is as far above it as what holds them is long. */
const LOW = -36;
const NEAR = 17;
const FAR = 36;
/** Where the killer feels for the right piece, and where the bag opens. */
const FEELS = [-100, -34] as const;
const OPENS = [-6, 88] as const;
const heightOf = (x: number, z: number): number =>
  LOW +
  FAR +
  1.2 * Math.sin(x / 19 + z / 15) -
  (FAR - NEAR + 1.2 * Math.sin(x / 19 + z / 15)) *
    (during(x, FEELS[0] - 22, FEELS[0]) - during(x, FEELS[1], FEELS[1] + 24)) +
  5 * (during(x, OPENS[0], OPENS[0] + 22) - during(x, OPENS[1] - 22, OPENS[1]));

const BAG = 37;
const bagAt: V3 = [41, LOW + FAR + 5 + 31, FRONT];
/** The next one waits on its track. */
const NEXT = 29;
const nextAt: V3 = [-68, 48, FRONT];
const TRACK = { y: 93, z: 16, slope: 0.035 } as const;

/** The holes: how many parts, and where. The first is cut through its middle. */
const PARTS = 22;
const HOLES: readonly { at: V3; cut: boolean; fits: number }[] = [
  { at: [41, LOW, FRONT], cut: true, fits: 0.47 },
  { at: [12, LOW, 6], cut: false, fits: 0.5 },
  { at: [70, LOW, 4], cut: false, fits: 0.53 },
];

export function killer(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const spin = () => about(UP, 2 * Math.PI * random());
  /** Before the film begins again, what has been done is wiped away. */
  const fades = (t: number) => 1 - during(t, 0.955, 0.985);
  const comes = (t: number) => during(t, 0, 0.025);
  const beadsOf = (id: string, up = 0): Beads => {
    const { beads, parts } = structures[id]!;
    return Array.from(parts, (part, i) => [
      beads[4 * i]!,
      beads[4 * i + 1]! + up,
      beads[4 * i + 2]!,
      beads[4 * i + 3]!,
      part,
    ]);
  };
  const rod = (from: V3, to: V3, radius: number, part = 0): Beads => {
    const many = Math.ceil(length(minus(to, from)) / 0.7);
    return Array.from({ length: many + 1 }, (_, i) => [...mixed(from, to, i / many), radius, part]);
  };

  // ── Skins ─────────────────────────────────────────────────────────────────
  const bag: Body = (x, y, z) => length(minus([x, y, z], bagAt)) - BAG;
  const next: Body = (x, y, z) => length(minus([x, y, z], nextAt)) - NEXT;
  /** The killer, negative inside. The open bag is outside of it. */
  const above: Body = (x, y, z) => without(heightOf(x, z) - y, bag(x, y, z), 11);
  const lowOf = (x: number, z: number) => LOW + 0.9 * Math.sin(x / 23 - z / 12) * settle(x);
  /** Flat where the holes are. */
  const settle = (x: number) => 1 - during(x, -14, 0) + during(x, 84, 100);
  const below: Body = (x, y, z) => y - lowOf(x, z);
  const APART = 1.95;
  const spots: Spot[] = [...skin(above, SIZE, APART, random), ...skin(next, SIZE, APART, random)];
  const under = skin(below, SIZE, APART, random);
  /** Where a hole opens, the lipids are pushed aside. */
  const holeOf = ({ at }: Spot) =>
    HOLES.findIndex((hole) => Math.hypot(at[0] - hole.at[0], at[2] - hole.at[2]) < 10.8);
  spots.push(...under.filter((spot) => holeOf(spot) < 0));
  const isOpen = (k: number, t: number) => {
    const { fits } = HOLES[k]!;
    return during(t, fits, fits + 0.03) * fades(t);
  };

  // ── The killer feels for the right piece ──────────────────────────────────
  const foot = structures.holderOne!.marks.foot as unknown as V3;
  builder.addShape('holderOneUp', [
    ...beadsOf('holderOne').map(([x, y, z, r, part]): Beads[number] => [
      x,
      y,
      z,
      part === 1 ? 1.45 * r : r,
      part,
    ]),
    ...rod(foot, [foot[0], NEAR + 1.8, foot[2]], 0.55),
  ]);
  const pairs: { at: V3; turn: Q }[] = [];
  for (let n = 0; n < 4000 && pairs.length < 24; n++) {
    const at: V3 = [
      FEELS[0] + 5 + (FEELS[1] - FEELS[0] - 10) * random(),
      LOW + NEAR,
      (DEEP - 16) * (random() - 0.5),
    ];
    if (pairs.some((one) => length(minus(one.at, at)) < 13)) continue;
    pairs.push({ at, turn: after(OVER_Z, spin()) });
  }
  for (const { at, turn } of pairs) {
    builder.add('tReceptor', at, turn, { membrane: true, tremble: 0.08 });
    builder.add('holderOne', at, turn, { shape: 'holderOneUp', membrane: true, tremble: 0.08 });
  }

  // ── A ring of grips around it keeps both cells together ───────────────────
  const LEGS = FAR - 20.4 - (structures.gripHead!.marks.finger as unknown as V3)[1];
  builder.addShape('gripUp', [
    ...rod([-1.5, -1.8, 0], [-1.1, LEGS, 0], 1.05),
    ...rod([1.5, -1.8, 0], [1.1, LEGS, 0.4], 1.05),
    ...beadsOf('gripHead', LEGS),
  ]);
  builder.addShape('gripHeld', [...beadsOf('grip', 0.8), ...rod([0, -1.8, 0], [0, 1, 0], 0.7)]);
  const grips: V3[] = [];
  for (let n = 0; n < 4000 && grips.length < 36; n++) {
    const right = random() < 0.45;
    const x = right ? 101 + 60 * random() : -163 + 38 * random();
    const z = (DEEP - 14) * (random() - 0.5);
    if (grips.some((one) => Math.hypot(one[0] - x, one[2] - z) < 11.5)) continue;
    grips.push([x, 0, z]);
  }
  for (const [x, , z] of grips) {
    const lean = 0.1 * (random() - 0.5);
    builder.add('gripHeld', [x, lowOf(x, z), z], spin(), { membrane: true, tremble: 0.08 });
    builder.add('grip', [x, heightOf(x, z), z], after(about([0, 0, 1], Math.PI + lean), spin()), {
      shape: 'gripUp',
      membrane: true,
      tremble: 0.08,
    });
  }

  // ── Threads of actin press the edge down, and tubes bring the bags ────────
  const fibre = structures.actin!.marks as Record<'turn' | 'rise', number>;
  const threads: [V3, V3][] = [];
  for (let n = 0; n < 900 && threads.length < 17; n++) {
    const right = random() < 0.45;
    const x = right ? 134 + 22 * (random() - 0.5) : -142 + 20 * (random() - 0.5);
    const y = LOW + FAR + 9 + 42 * random();
    const z = (DEEP - 16) * (random() - 0.5);
    const way = unit([random() - 0.5, 0.25 * (random() - 0.5), 0.9 * (random() - 0.5)]);
    const half = 18 + 16 * random();
    const [a, b] = [plus([x, y, z], by(way, -half)), plus([x, y, z], by(way, half))];
    const isIn = ([px, py, pz]: V3) =>
      Math.abs(px) < WIDE / 2 - 4 &&
      py > LOW + FAR + 7 &&
      Math.abs(pz) < FRONT - 4 &&
      (px < -106 || px > 96);
    if (!isIn(a) || !isIn(b)) continue;
    const isFree = threads.every(([c, d]) =>
      [0, 0.25, 0.5, 0.75, 1].every((u) =>
        [0, 0.25, 0.5, 0.75, 1].every((v) => length(minus(mixed(a, b, u), mixed(c, d, v))) > 9),
      ),
    );
    if (isFree) threads.push([a, b]);
  }
  for (const [a, b] of threads) {
    const way = unit(minus(b, a));
    const lay = toAxes(unit(cross(way, [0.1, 0.2, 1])), way);
    for (let i = 0; i * fibre.rise < length(minus(b, a)); i++) {
      builder.add(
        'actin',
        plus(a, by(way, i * fibre.rise)),
        after(lay, about(UP, i * fibre.turn)),
        {
          tremble: 0.06,
        },
      );
    }
  }
  const tube = structures.tubulin!.marks as Record<'turn' | 'rise' | 'repeat', number>;
  const along: V3 = unit([1, TRACK.slope, 0]);
  const lay = toAxes(unit(cross(along, [0, 0, 1])), along);
  for (let strand = 0; strand < 13; strand++) {
    for (let x = -WIDE / 2 - 4; x < WIDE / 2; x += tube.repeat) {
      const far = x + ((strand * tube.rise) % tube.repeat);
      if (Math.abs(far) > WIDE / 2) continue;
      builder.add(
        'tubulin',
        plus([0, TRACK.y, TRACK.z], by(along, far)),
        after(lay, about(UP, strand * tube.turn)),
        { tremble: 0.04 },
      );
    }
  }

  // ── What is in the bags ───────────────────────────────────────────────────
  /** Places in a bag, none nearer than `apart` to another. */
  const placesIn = (centre: V3, radius: number, many: number, apart: number): V3[] => {
    const list: V3[] = [];
    for (let n = 0; n < 60_000 && list.length < many; n++) {
      const p: V3 = [2 * random() - 1, 2 * random() - 1, -random()];
      if (Math.hypot(...p) > 1) continue;
      const at = plus(centre, plus(by(p, radius - 5), [0, 0, -2]));
      if (at[1] < heightOf(at[0], at[2]) + 4) continue;
      if (list.every((one) => length(minus(one, at)) > apart)) list.push(at);
    }
    return list;
  };
  const anyTurn = () =>
    about(unit([random() - 0.5, random() - 0.5, random() - 0.5]), 6.28 * random());
  placesIn(nextAt, NEXT, 90, 5.4).forEach((at, i) =>
    builder.add(i % 5 < 2 ? 'perforin' : 'granzyme', at, anyTurn(), {
      shape: i % 5 < 2 ? 'looseHole' : 'granzyme',
      tremble: 0.35,
      solid: false,
    }),
  );
  const inside = placesIn(bagAt, BAG, 150, 5.6);

  // ── Perforin puts together its rings ──────────────────────────────────────
  const partMiddle: V3 = (() => {
    const list = beadsOf('holePart');
    return by(
      list.reduce<V3>((sum, [x, y, z]) => plus(sum, [x, y, z]), [0, 0, 0]),
      1 / list.length,
    );
  })();
  const slots = HOLES.flatMap((hole, k) =>
    Array.from({ length: PARTS }, (_, i) => {
      const turn = about(UP, (2 * Math.PI * (i + 0.5)) / PARTS);
      return { k, i, turn, at: plus(hole.at, turned(turn, partMiddle)), hole };
    }).filter(({ at, hole: { cut } }) => !cut || at[2] < FRONT + 0.5),
  );
  // The lowest leave first.
  const queue = inside.toSorted((a, b) => a[1] - b[1]);
  const [holders, eaters]: [V3[], V3[]] = [[], []];
  queue.forEach((at, i) => (i % 5 < 2 ? holders : eaters).push(at));
  const parts = slots.map((slot, n) => {
    const home = holders[n % holders.length]!;
    const leaves = 0.05 + 0.13 * random();
    // One after another joins the ring.
    const joins = 0.24 + 0.19 * (slot.i / PARTS) + 0.02 * slot.k;
    const lands: V3 = plus(slot.at, [0, 3.5 - partMiddle[1] + 1.5, 0]);
    const door: V3 = [bagAt[0] + 20 * (random() - 0.5), LOW + FAR + 2, FRONT - 6 - 14 * random()];
    const waits: V3 = plus(mixed(door, lands, 0.6), [0, 8 + 6 * random(), -4 * random()]);
    const tumbling = anyTurn();
    return {
      ...slot,
      home,
      leaves,
      joins,
      lands,
      door,
      waits,
      tumbling,
      sway: wobble(random, 0.7),
    };
  });
  const partAt = (one: (typeof parts)[number], t: number): Pose => {
    const { home, leaves, joins, lands, door, waits, tumbling, turn } = one;
    const u = during(t, joins - 0.05, joins);
    const pose = onTheWay(
      [
        [leaves, { at: home }],
        [leaves + 0.06, { at: door }],
        [Math.max(leaves + 0.11, joins - 0.06), { at: waits }],
        [joins, { at: lands }],
      ],
      t,
    );
    return {
      at: plus(pose.at, by(one.sway(t), 1 - 0.8 * u)),
      turn: mixedTurn(tumbling, turn, u),
      size: comes(t) * (isOpen(one.k, t) > 0.5 || t > 0.95 ? 0 : 1),
    };
  };
  builder.act('perforin', (t) => parts.map((one) => partAt(one, t)), { shape: 'looseHole' });
  builder.act(
    'perforin',
    (t) =>
      parts.map(({ hole, turn, k }) => ({
        // It reaches down through the skin.
        at: plus(hole.at, [0, 5 * (1 - isOpen(k, t)) * (t < 0.9 ? 1 : 0), 0]),
        turn,
        size: isOpen(k, t) > 0.5 || (t > 0.9 && fades(t) > 0) ? fades(t) : 0,
      })),
    { shape: 'holePart', again: true },
  );
  // Others are left over, in the bag.
  for (const at of holders.slice(parts.length)) {
    builder.add('perforin', at, anyTurn(), { shape: 'looseHole', tremble: 0.35, solid: false });
  }
  builder.addShape('lipid', largeLipid(1.14));
  const moving = under
    .map((spot) => ({ ...spot, k: holeOf(spot) }))
    .filter(({ k }) => k >= 0)
    .flatMap(({ at, normal, k }) =>
      [1, -1].map((side) => {
        const centre = HOLES[k]!.at;
        const off = minus(at, centre);
        const far = Math.hypot(off[0], off[2]) || 1;
        return {
          at,
          k,
          // Pushed out under the ring.
          out: by([off[0] / far, 0, off[2] / far] as V3, 10.8 - far),
          turn: side === 1 ? about(normal, 0) : OVER_Z,
        };
      }),
    );
  builder.act(
    'lipid',
    (t) =>
      moving.map(({ at, k, out, turn }) => {
        const open = isOpen(k, t);
        return { at: plus(at, by(out, open)), turn, size: 1 - open };
      }),
    { joined: true, moments: 160 },
  );

  // ── Granzyme goes through, and wakes what was asleep ──────────────────────
  const sleepers: V3[] = [];
  for (let n = 0; n < 20_000 && sleepers.length < 20; n++) {
    const at: V3 = [-40 + 134 * random(), LOW - 15 - 36 * random(), FRONT - 7 - 30 * random()];
    if (sleepers.every((one) => length(minus(one, at)) > 12)) sleepers.push(at);
  }
  const gang = eaters.slice(0, 34).map((home, n) => {
    const hole = HOLES[n % 5 < 3 ? 0 : 1 + (n % 2)]!;
    const leaves = 0.12 + 0.2 * random();
    const passes = 0.56 + 0.17 * random();
    const inHole = (y: number): V3 =>
      plus(hole.at, [
        7 * (random() - 0.5),
        y,
        hole.cut ? -1.5 - 2.5 * random() : 6 * (random() - 0.5),
      ]);
    const target = n % sleepers.length;
    const near = plus(sleepers[target]!, by(unit([random() - 0.5, random() - 0.5, 0.6]), 4.6));
    const door: V3 = [bagAt[0] + 22 * (random() - 0.5), LOW + FAR + 2, FRONT - 5 - 14 * random()];
    const roams: V3 = [
      OPENS[0] + 14 + 66 * random(),
      LOW + 16 + 14 * random(),
      FRONT - 5 - 34 * random(),
    ];
    return {
      target,
      arrives: passes + 0.15,
      turn: anyTurn(),
      sway: wobble(random, 1.1),
      keys: [
        [leaves, { at: home, size: 1 }],
        [leaves + 0.07, { at: door, size: 1 }],
        [leaves + 0.13, { at: roams, size: 1 }],
        [passes - 0.04, { at: plus(roams, [6 * (random() - 0.5), -2, 0]), size: 1 }],
        [passes, { at: inHole(17), size: 1 }],
        [passes + 0.055, { at: inHole(-10), size: 1 }],
        [passes + 0.15, { at: near, size: 1 }],
      ] as (readonly [number, Pose])[],
    };
  });
  const gangAt = (n: number, t: number): Pose => {
    const { keys, sway, turn } = gang[n]!;
    const { at } = onTheWay(keys, t);
    // Hardly any swaying within a hole.
    const calm = Math.min(1, Math.abs(at[1] - LOW - 3) / 16);
    return { at: plus(at, by(sway(t), calm)), turn, size: comes(t) * fades(t) };
  };
  builder.act('granzyme', (t) => gang.map((_, n) => gangAt(n, t)));
  for (const at of eaters.slice(34)) {
    builder.add('granzyme', at, anyTurn(), { tremble: 0.35, solid: false });
  }
  const wakes = sleepers.map((at, k) => ({
    at,
    turn: anyTurn(),
    sway: wobble(random, 0.6),
    when: Math.min(
      0.93,
      ...gang.filter(({ target }) => target === k).map(({ arrives }) => arrives),
    ),
  }));
  const sleep = beadsOf('caspase');
  builder.addShape(
    'asleep',
    sleep.map(([x, y, z, r]) => [x, y, z, r, 0]),
  );
  builder.addShape(
    'awake',
    sleep.map(([x, y, z, r]) => [x, y, z, r, 1]),
  );
  for (const awake of [false, true]) {
    builder.act(
      'caspase',
      (t) =>
        wakes.map(({ at, turn, sway, when }) => ({
          at: plus(at, sway(t)),
          turn,
          size: (t > when && t < 0.97) === awake ? 1 : 0,
        })),
      { shape: awake ? 'awake' : 'asleep', again: awake },
    );
  }

  addLipids(builder, spots);

  // ── What name tags point to ───────────────────────────────────────────────
  const front = pairs.reduce((a, b) =>
    b.at[2] - 0.3 * Math.abs(b.at[0] + 66) > a.at[2] - 0.3 * Math.abs(a.at[0] + 66) ? b : a,
  );
  builder.point('feels', () => plus(front.at, [0, -7, 3]));
  const left = grips
    .filter(([x]) => x < 0)
    .reduce((a, b) => (b[2] + 0.3 * b[0] > a[2] + 0.3 * a[0] ? b : a));
  builder.point('grip', () => [left[0], LOW + 20, left[2] + 2]);
  builder.point('bag', () => plus(bagAt, [14, 12, -20]));
  const shown = parts.filter(({ k }) => k === 0).reduce((a, b) => (b.at[0] > a.at[0] ? b : a));
  builder.point('part', (t) => (t > 0.03 && t < 0.47 ? partAt(shown, t).at : null));
  builder.point('hole', (t) => (t > 0.46 && t < 0.95 ? plus(HOLES[0]!.at, [9.6, 8, -2]) : null));
  const runner = gang.findIndex((_, n) => n % 5 < 3 && gang[n]!.arrives < 0.8);
  builder.point('runner', (t) => (t > 0.03 && t < 0.95 ? gangAt(Math.max(0, runner), t).at : null));
  const woken = wakes[gang[Math.max(0, runner)]!.target]!;
  builder.point('awake', (t) =>
    t > woken.when && t < 0.95 ? plus(woken.at, woken.sway(t)) : null,
  );

  // ── What swims ────────────────────────────────────────────────────────────
  const inKiller: Room = (x, y, z) =>
    Math.min(
      -above(x, y, z) - 4,
      next(x, y, z) - 4,
      Math.max(y - (LOW + FAR + 5), Math.min(x + 104, 94 - x)),
    );
  const inOther: Room = (x, y, z) =>
    Math.min(LOW - 4 - y, Math.max(-46 - x, x - 100, FRONT - 40 - z, LOW - 58 - y));
  return builder.finish([inAnimalCell(inKiller), inAnimalCell(inOther)]);
}
