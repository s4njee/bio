import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import type { Beads } from './curves';
import { during, FRAMES, mixed, type Pose, wobble } from './film';
import { addLipids, largeLipid, type Spot, spread } from './membrane';
import { addSugarCoat, inBacterium } from './places';
import {
  about,
  after,
  between,
  by,
  length,
  minus,
  plus,
  type Q,
  turned,
  unit,
  type V3,
} from './turns';
import { addSheet } from './walls';

/**
 * The motor that turns a bacterium’s tail, and the receptors that tell it when to turn round. The
 * front half of the membranes is left out, so that one can look at both from the side.
 */

const SIZE = [300, 236, 112] as const;
const [WIDE, HIGH, DEEP] = SIZE;
const UP: V3 = [0, 1, 0];

/** Middles of the inner membrane, the wall and the outer membrane. */
const INNER = -46;
const NET = INNER + 20;
const OUTER = INNER + 27;
/** The membranes end here at the front, through the middle of the motor. */
const FRONT = 14;
const MOTOR: V3 = [-34, INNER, FRONT];

/** The motor turns round between these moments. */
const ROUND = [0.55, 0.6] as const;
const AGAIN = [0.8, 0.85] as const;
/** Whole turns in one loop, those back taken off, so that it ends as it began. */
const TURNS = 3;
/** Parts of one wheel of the motor against those of the large ring, like the teeth of two gears. */
const GEAR = 34 / 5;
const PUSHERS = 11;

/** How far the ring has turned at each moment, and how far the small wheels. */
function turnsOf(): { ring: number[]; wheel: number[] } {
  const speed = (t: number) => 1 - 2 * (during(t, ...ROUND) - during(t, ...AGAIN));
  const ring = [0];
  const path = [0];
  for (let k = 0; k < FRAMES; k++) {
    const v = speed((k + 0.5) / FRAMES);
    ring.push(ring[k]! + v);
    path.push(path[k]! + Math.abs(v));
  }
  const scale = (2 * Math.PI * TURNS) / ring[FRAMES]!;
  // The small ones have five parts, so any fifth of a turn looks the same.
  const fifth = (2 * Math.PI) / 5;
  const whole = Math.round((path[FRAMES]! * scale * GEAR) / fifth) * fifth;
  return {
    ring: ring.map((x) => x * scale),
    wheel: path.map((x) => (x * whole) / path[FRAMES]!),
  };
}

export function motor(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const beadsOf = (id: string, move: (p: V3) => V3 = (p) => p, part?: number): Beads => {
    const { beads, parts } = structures[id]!;
    return Array.from(parts, (own, i) => [
      ...move([beads[4 * i]!, beads[4 * i + 1]!, beads[4 * i + 2]!]),
      beads[4 * i + 3]!,
      part ?? own,
    ]);
  };
  const angles = turnsOf();
  const frameOf = (t: number) => Math.round(t * FRAMES);

  // ── What turns ────────────────────────────────────────────────────────────
  const spinning = (t: number): Pose[] => [
    { at: MOTOR, turn: about(UP, angles.ring[frameOf(t)]!) },
  ];
  builder.act('rotorRing', spinning, { joined: true });
  builder.act('shaft', spinning, { joined: true });

  // The hook and the tail follow a curve that stands still, and turn within it.
  const FINE = 0.25;
  const LEAN = 0.86;
  const HOOK_ENDS = 86;
  const axis: V3[] = [];
  const ways: V3[] = [];
  let at: V3 = MOTOR;
  for (let k = 0; k < 1300; k++) {
    const s = k * FINE;
    const lean =
      LEAN * during(s, 35, HOOK_ENDS + 4) + 0.1 * Math.sin(Math.max(0, s - HOOK_ENDS) / 34);
    const way: V3 = [Math.sin(lean), Math.cos(lean), 0];
    axis.push(at);
    ways.push(way);
    at = plus(at, by(way, FINE));
  }
  const poseAlong = (s: number, angle: number, off = 0): Pose => {
    const k = Math.min(axis.length - 1, Math.round(s / FINE));
    const place = plus(axis[k]!, by(ways[k]!, s - k * FINE));
    const turn = after(between(UP, ways[k]!), about(UP, angle));
    return { at: minus(place, by(ways[k]!, off)), turn };
  };
  const hook = structures.hookPiece!.marks as Record<'turn' | 'rise', number>;
  /** How high the first piece is in its shape. */
  const FIRST = 31.3;
  const hooks = Math.floor((HOOK_ENDS - 6 - FIRST) / hook.rise);
  builder.act('hookPiece', (t) =>
    Array.from({ length: hooks }, (_, i) =>
      poseAlong(FIRST + i * hook.rise, angles.ring[frameOf(t)]! + i * hook.turn, FIRST),
    ),
  );
  // Of the straight kind of tail: 5.5 pieces for each turn.
  const TAIL = { turn: (65.3 * Math.PI) / 180, rise: 0.472 };
  const pieces: number[] = [];
  for (let s = HOOK_ENDS; ; s += TAIL.rise) {
    const { at: place } = poseAlong(s, 0);
    if (place[1] > HIGH / 2 + 6 || place[0] > WIDE / 2) break;
    pieces.push(s);
  }
  builder.act('tailPiece', (t) =>
    pieces.map((s, i) => poseAlong(s, angles.ring[frameOf(t)]! + i * TAIL.turn)),
  );
  // Tails of other motors go by behind it. All of them together make one bundle.
  const long = 330;
  const other: Beads = [];
  const spots = beadsOf('tailPiece');
  for (let i = 0; i < long / TAIL.rise; i++) {
    const turn = about(UP, i * TAIL.turn);
    for (const [x, y, z, r, part] of spots) {
      other.push([...plus(turned(turn, [x, y, z]), [0, i * TAIL.rise - long / 2, 0]), r, part]);
    }
  }
  builder.addShape('longTail', other);
  const others = [
    { at: [-62, 62, -30] as V3, way: unit([0.8, 0.6, 0.02]) },
    { at: [66, 34, -40] as V3, way: unit([0.84, 0.54, -0.03]) },
  ];
  builder.act(
    'tailPiece',
    (t) =>
      others.map(({ at: place, way }, k) => ({
        at: place,
        turn: after(between(UP, way), about(UP, angles.ring[frameOf(t)]! + k)),
      })),
    { shape: 'longTail', joined: true },
  );

  // ── What stands still ─────────────────────────────────────────────────────
  builder.add('bearing', MOTOR, undefined, { membrane: true, solid: false });
  const pusherAt = (k: number): { at: V3; out: V3 } => {
    const angle = (2 * Math.PI * (k + 0.25)) / PUSHERS;
    const out: V3 = [Math.cos(angle), 0, Math.sin(angle)];
    return { at: plus(MOTOR, by(out, 24.6)), out };
  };
  const pushers = Array.from({ length: PUSHERS }, (_, k) => pusherAt(k));
  builder.act('pusher', (t) =>
    pushers.map(({ at: place }, k) => ({
      at: place,
      turn: about(UP, k - angles.wheel[frameOf(t)]!),
    })),
  );
  builder.addShape('pusherHeld', [
    ...beadsOf('pusherPin', undefined, 1),
    // Two loose threads up to the wall, which keeps it from turning along.
    ...Array.from({ length: 40 }, (_, i): Beads[number] => [
      (i % 2 ? 1 : -1) * (0.7 + 1.3 * Math.sin((Math.PI * i) / 40)),
      3.4 + 0.4 * i,
      0.6 * Math.sin(i / 3),
      0.5,
      1,
    ]),
  ]);
  for (const { at: place, out } of pushers) {
    builder.add('pusher', place, between([1, 0, 0], out), {
      shape: 'pusherHeld',
      membrane: true,
      solid: false,
    });
  }

  // ── The nose: a honeycomb of receptors ────────────────────────────────────
  const CUT = -19;
  const ends = structures.noseTip!.marks.ends as readonly number[];
  const nose: Beads = [
    ...beadsOf('noseTip', (p) => plus(p, [0, CUT, 0])),
    ...Array.from({ length: 6 }, (_, k) => {
      const [x, , z] = ends.slice(3 * k, 3 * k + 3) as unknown as V3;
      const middle = x > 0 ? 3.73 : -3.73;
      // They stand a little farther apart at the top.
      const [fx, fz] = [middle + 1.7 * (x - middle), 1.7 * z];
      const strands: Beads = [];
      for (let y = CUT; y < 2; y += 0.42) {
        const u = (y - CUT) / (2 - CUT);
        for (const half of [0, Math.PI]) {
          const wind = 0.32 * y + half;
          strands.push([
            x + (fx - x) * u + 0.72 * Math.cos(wind),
            y,
            z + (fz - z) * u + 0.72 * Math.sin(wind),
            0.66,
            0,
          ]);
        }
      }
      return [...strands, ...beadsOf('noseTop', (p) => plus(p, [fx, 1.6, fz]), 3)];
    }).flat(),
  ];
  builder.addShape('nose', nose);
  const NEAR = 12.6;
  const cells: { at: V3; kind: number }[] = [];
  for (let i = -12; i < 24; i++) {
    for (let j = -9; j < 9; j++) {
      const x = 74 + NEAR * (i - 6 + j / 2);
      const z = -12 + ((NEAR * Math.sqrt(3)) / 2) * j;
      cells.push({ at: [x, INNER, z], kind: (((i - j) % 3) + 3) % 3 });
    }
  }
  const noses: { at: V3; turn: Q }[] = [];
  for (const one of cells) {
    if (one.kind !== 1) continue;
    for (const two of cells) {
      const gap = minus(two.at, one.at);
      if (two.kind !== 2 || length(gap) > NEAR * 1.1) continue;
      const place = plus(one.at, by(gap, 0.5));
      const [x, , z] = place;
      // An uneven edge, as real ones have.
      if (x < 28 + 5 * Math.sin(z / 9) || x > WIDE / 2 - 8 || z < -DEEP / 2 + 7 || z > FRONT - 2) {
        continue;
      }
      noses.push({ at: place, turn: between([1, 0, 0], unit([-gap[2], 0, gap[0]])) });
    }
  }
  for (const { at: place, turn } of noses) {
    builder.add('nose', place, turn, { membrane: true, solid: false, tremble: 0.05 });
  }

  // ── Food at the nose. Then there is less of it, and in the end more again ─
  builder.addShape('food', [
    [0, 0, 0, 0.62, 0],
    [0.75, 0.25, 0, 0.5, 1],
    [-0.7, 0.35, 0.15, 0.5, 1],
  ]);
  const sites = noses.flatMap(({ at: place, turn }) =>
    Array.from({ length: 6 }, (_, k) => {
      const [x, , z] = ends.slice(3 * k, 3 * k + 3) as unknown as V3;
      const middle = x > 0 ? 3.73 : -3.73;
      return plus(place, turned(turn, [middle + 1.7 * (x - middle), 9.4, 1.7 * z]));
    }),
  );
  const meals = sites
    .filter(() => random() < 0.5)
    .map((site) => {
      const off = plus(site, [40 * (random() - 0.5), 3 + 4 * random(), 34 * (random() - 0.5)]);
      const [goes, comes] = [0.2 + 0.09 * random(), 0.83 + 0.1 * random()];
      const sway = wobble(random, 0.35);
      return (t: number): Pose => {
        const gone = during(t, goes, goes + 0.08) - during(t, comes, comes + 0.06);
        return { at: plus(mixed(site, off, gone), sway(t)), size: gone > 0.97 ? 0 : 1 - gone };
      };
    });
  builder.act('food', (t) => meals.map((one) => one(t)));

  // ── The word goes from the nose to the motor ──────────────────────────────
  const words = Array.from({ length: 34 }, (_, k) => {
    const from = noses[Math.floor(random() * noses.length)]!.at;
    const home: V3 = [from[0], INNER - 35 - 3 * random(), Math.max(from[2], -34) + 4 * random()];
    const roams = wobble(random, 3);
    const tips = wobble(random, 0.8);
    const slot = (2 * Math.PI * k) / 34;
    const [leaves, back] = [0.3 + 0.12 * random(), 0.75 + 0.06 * random()];
    const [there, ends_] = [leaves + 0.13, back + 0.13];
    return {
      marked: (t: number) => during(t, leaves - 0.03, leaves) - during(t, back - 0.03, back),
      pose: (t: number): Pose => {
        const u = during(t, leaves, there) - during(t, back, ends_);
        const angle = slot + angles.ring[frameOf(t)]!;
        // `about` turns x towards -z.
        const ring: V3 = plus(MOTOR, [26.6 * Math.cos(angle), -13.5, -26.6 * Math.sin(angle)]);
        const free = plus(home, roams(t));
        const place = plus(mixed(free, ring, u), [0, -15 * Math.sin(Math.PI * u), 0]);
        const [a, b, c] = tips(t);
        const turn = after(about(UP, angle * u), about(unit([1, 0.4 + b, c]), 2 * a * (1 - u)));
        return { at: place, turn };
      },
    };
  });
  builder.act('messengerY', (t) => words.map(({ pose }) => pose(t)));
  builder.addShape('mark', [[0, 0, 0, 0.8, 0]]);
  builder.act(
    'phosphate',
    (t) =>
      words.map(({ pose, marked }) => {
        const { at: place, turn } = pose(t);
        return { at: plus(place, turned(turn!, [0, 1.9, 0.6])), size: marked(t) };
      }),
    { shape: 'mark' },
  );

  // ── Protons drive the wheels ──────────────────────────────────────────────
  builder.addShape('proton', [[0, 0, 0, 0.55, 0]]);
  const runs = pushers.flatMap(({ at: place, out }) =>
    Array.from({ length: 3 }, () => ({ place, out, first: random(), side: 3.1 * random() })),
  );
  builder.act('proton', (t) =>
    runs.map(({ place, out, first, side }) => {
      const u = (first + 7 * t) % 1;
      // Down along the outside of the pin, and out into the cell.
      const swing = about(UP, side + 4 * u);
      const near = 2.6 + 4 * Math.abs(u - 0.5);
      return {
        at: plus(place, plus(by(turned(swing, out), near), [0, 9 - 18 * u, 0])),
        size: Math.sin(Math.PI * u) ** 0.5,
      };
    }),
  );

  // ── Both membranes, the wall between them, and the sugar outside ──────────
  const gates: number[] = [];
  for (const [x, z] of spread(WIDE - 14, FRONT + DEEP / 2 - 12, 330, random)) {
    const deep = z + (FRONT - DEEP / 2) / 2;
    if (Math.hypot(x - MOTOR[0], deep - MOTOR[2]) < 21) continue;
    // Those near the front stand right at it, where the cut shows them, if there is room.
    const isShown = deep > FRONT - 18 && gates.every((other) => Math.abs(other - x) > 9);
    if (isShown) gates.push(x);
    const place: V3 = [x, OUTER, isShown ? FRONT - 1.5 : deep];
    builder.add('ompf', place, about(UP, 6.283 * random()), { membrane: true });
  }
  builder.addShape('lipid', largeLipid(0.72));
  for (const height of [INNER, OUTER]) {
    const all = function* (): Generator<Spot> {
      for (const [x, z] of spread(WIDE, FRONT + DEEP / 2, 1.9, random)) {
        const off = Math.hypot(x - MOTOR[0], z + (FRONT - DEEP / 2) / 2 - MOTOR[2]);
        // The shaft goes through here.
        if (off < (height === INNER ? 12 : 9)) continue;
        const bump = 0.7 * Math.sin(x / 21 + z / 17) + 0.5 * Math.sin(z / 11 - x / 33);
        const calm = Math.min(1, off / 60);
        yield {
          at: [x, height + (height === OUTER ? bump * calm : 0), z + (FRONT - DEEP / 2) / 2],
          normal: UP,
        };
      }
    };
    addLipids(builder, all());
  }
  const coat = function* (): Generator<[number, number]> {
    for (const [x, z] of spread(WIDE, FRONT + DEEP / 2, 5.6, random)) {
      yield [x, z + (FRONT - DEEP / 2) / 2];
    }
  };
  addSugarCoat(builder, OUTER, coat());
  const wall: Beads = [];
  addSheet(wall, random, {
    middle: 0,
    wide: WIDE,
    deep: FRONT + DEEP / 2,
    strands: 17,
    heightOf: (x, z) => NET + 0.8 * Math.sin(x / 9 + z * 0.3) + 0.5 * Math.cos(z * 0.5),
    isFree: (x, z) => Math.hypot(x - MOTOR[0], z - (DEEP / 2 + FRONT) / 2) > 13.6,
  });
  builder.addOwn(
    'wall',
    'net',
    wall.map(([x, y, z, r, part]) => [x, y, z + (FRONT - DEEP / 2) / 2, r, part]),
    { tremble: 0.15 },
  );

  // ── What name tags point to ───────────────────────────────────────────────
  builder.point('tail', () => plus(poseAlong(HOOK_ENDS + 42, 0).at, [0, 0, 11]));
  builder.point('hook', () => plus(poseAlong(60, 0).at, [0, 0, 8]));
  builder.point('bearing', () => plus(MOTOR, [0, 26, 12]));
  builder.point('ring', () => plus(MOTOR, [-14, -15, 20]));
  const front = pushers.reduce((a, b) => (b.at[2] - b.at[0] > a.at[2] - a.at[0] ? b : a));
  builder.point('pusher', () => plus(front.at, [0, -2, 4]));
  const shown = noses.reduce((a, b) =>
    b.at[2] - 0.5 * Math.abs(b.at[0] - 78) > a.at[2] - 0.5 * Math.abs(a.at[0] - 78) ? b : a,
  );
  builder.point('nose', () => plus(shown.at, [0, -10, 4]));
  builder.point('plate', () => plus(shown.at, [0, -29, 4]));
  const near = sites
    .map((site, k) => ({ site, k }))
    .reduce((a, b) => (length(minus(b.site, shown.at)) < length(minus(a.site, shown.at)) ? b : a));
  builder.point('food', () => plus(near.site, [0, 0, 2]));
  // One that arrives at the front of the ring.
  const seen = words.reduce((a, b) => (b.pose(0.64).at[2] > a.pose(0.64).at[2] ? b : a));
  builder.point('word', (t) => (t > 0.28 && t < 0.93 ? seen.pose(t).at : null));

  // ── What swims in the cell ────────────────────────────────────────────────
  const inside: Room = (x, y, z) =>
    Math.min(
      INNER - 5 - y,
      Math.max(Math.hypot(x - MOTOR[0], z - MOTOR[2]) - 33, INNER - 27 - y),
      Math.max(22 - x, INNER - 42 - y),
      Math.max(FRONT - 12 - z, INNER - 32 - y),
    );
  return builder.finish([{ ...inBacterium(inside), usual: 0.17 }]);
}
