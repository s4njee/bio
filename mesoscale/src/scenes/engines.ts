import type { Structures } from '../molecules/shapes';
import { randomFrom } from '../sim/random';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import type { Beads } from './curves';
import { cordThrough, during, ease, mixed, mixedTurn, type Pose, wobble } from './film';
import { addLipids, largeLipid, type Spot, spread, SURFACE } from './membrane';
import { inAnimalCell } from './places';
import { ballsAt, restOn } from './rest';
import {
  about,
  after,
  by,
  cross,
  length,
  minus,
  OVER,
  plus,
  type Q,
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';

/**
 * Three motors that walk and one that turns, side by side at one scale. All four are slowed down by
 * the same factor, about a hundred, so that they can be compared.
 */

const WIDE = 100;
const GAP = 8;
const DEEP = 90;
/** Pairs of tubulin from the bottom to the top. */
const PAIRS = 29;
/** The tracks are in front, and the crowd is behind them. */
const FRONT = 13;
const CROWD = -20;
/** How large the parcels are. All three walkers carry the same. */
const PARCEL = 16;
/** Pictures kept of the loop: steps are quick, and there are few copies. */
const MOMENTS = 720;
const UP: V3 = [0, 1, 0];
/** Turned round, so that its left side is its right one. */
const BACK: Q = [0, 1, 0, 0];

const middleOf = (panel: number): number => (panel - 1.5) * (WIDE + GAP);

/** What the walkers get done in one loop. With 24 s, each is close to a hundredth of its measured speed. */
const KINESIN_STEPS = 26;
const DYNEIN_PAIRS = 40;
const MYOSIN_STEPS = 4;
/** Subunits of actin from one foot of myosin V to the other. */
const STRIDE = 13;
const THIRDS = 24;

/**
 * When and how far the four heads of the dyneins step, in pairs of tubulin: up to four at a time, and
 * now and then one back. After a loop all have come as far as the parcel.
 */
interface Swing {
  readonly head: number;
  readonly at: number;
  readonly from: number;
  readonly to: number;
}
function dyneinWalk(random: () => number): Swing[] {
  const SLOTS = 84;
  const done = [0, 0, 0, 0];
  const swings: Swing[] = [];
  let last = -1;
  for (let slot = 0; slot < SLOTS; slot++) {
    const at = slot / SLOTS;
    const due = DYNEIN_PAIRS * (at + 0.5 / SLOTS);
    const isEnd = slot >= SLOTS - 4;
    const order = [0, 1, 2, 3]
      .filter((head) => isEnd || head !== last)
      .sort((a, b) => done[a]! - done[b]!);
    // Mostly the one that is farthest behind, but not always.
    const head = isEnd ? slot - (SLOTS - 4) : order[random() < 0.75 ? 0 : 1]!;
    const behind = due - done[head]!;
    const goes = isEnd
      ? DYNEIN_PAIRS - done[head]!
      : behind < 0.4 && random() < 0.7
        ? -1
        : Math.max(1, Math.min(4, Math.round(behind + 0.3 + 1.2 * random())));
    if (goes === 0) continue;
    swings.push({ head, at, from: done[head]!, to: done[head]! + goes });
    done[head]! += goes;
    last = head;
  }
  return swings;
}

/** A bubble of lipids in one piece, since it moves as one. */
function parcelBeads(random: () => number): Beads {
  const beads: Beads = [];
  const middle = PARCEL - SURFACE;
  for (const [side, area] of [
    [1, 1.15],
    [-1, 1.5],
  ] as const) {
    const n = Math.round((4 * Math.PI * (middle + side) ** 2) / area);
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * i + 1) / n;
      const s = Math.sqrt(1 - y * y);
      // Each stands a little off its place, or one would see the pattern.
      const out = unit([
        s * Math.cos(2.399963 * i) + 0.055 * (random() - 0.5),
        y + 0.055 * (random() - 0.5),
        s * Math.sin(2.399963 * i) + 0.055 * (random() - 0.5),
      ]);
      const off = 0.45 * (random() - 0.5);
      for (const [, high, , r, part] of largeLipid(0.62)) {
        beads.push([...by(out, middle + side * high + off), r, part]);
      }
    }
  }
  return beads;
}

export function engines(structures: Structures, seed: number): Built {
  const tube = structures.tubulin!.marks as Record<'turn' | 'rise' | 'repeat' | 'out', number>;
  const fibre = structures.actin!.marks as Record<'turn' | 'rise', number>;
  const HIGH = PAIRS * tube.repeat;
  const builder = new Builder(
    structures,
    [4 * WIDE + 5 * GAP, HIGH, DEEP],
    [false, true, false],
    seed,
  );
  const { random } = builder;
  builder.addShape('lipid', largeLipid(0.62));
  builder.addShape('parcel', parcelBeads(random));

  /** Small and gone at the ends of the track, where one leaves and the next one comes. */
  const there = (y: number, half: number): number => {
    const edge = HIGH / 2 - half;
    return ease((edge + 6 - Math.abs(y)) / 9);
  };

  /** Walkers: what is given for each copy grows and shrinks as one, towards its track. */
  const walkers =
    (
      copies: readonly number[],
      size: (copy: number, t: number) => number,
      centre: (copy: number, t: number) => V3,
    ) =>
    (
      molecule: string,
      shape: string,
      pieces: (copy: number, t: number) => readonly Pose[],
      options: { joined?: boolean; again?: boolean } = {},
    ) =>
      builder.act(
        molecule,
        (t) =>
          copies.flatMap((copy) => {
            const large = size(copy, t);
            const to = centre(copy, t);
            return pieces(copy, t).map((pose) => ({
              ...pose,
              at: mixed(to, pose.at, large),
              size: large,
            }));
          }),
        { shape, moments: MOMENTS, endless: true, ...options },
      );

  // ── Tracks ────────────────────────────────────────────────────────────────
  /** A place on a tube: a pair of tubulin, by its strand and its number from the middle. */
  const onTube = (strand: number, k: number, begin: number, lift: number) => ({
    y: strand * tube.rise + k * tube.repeat + lift,
    turn: about(UP, begin + strand * tube.turn),
  });
  const addTube = (x: number, begin: number, lift: number, round: Q | null) => {
    for (let strand = 0; strand < 13; strand++) {
      for (let k = -PAIRS; k <= PAIRS; k++) {
        const { y, turn } = onTube(strand, k, begin, lift);
        if (Math.abs(y) > HIGH / 2) continue;
        builder.add('tubulin', [x, y, FRONT], round ? after(round, turn) : turn, {
          tremble: 0.05,
        });
      }
    }
  };

  // ── Kinesin ───────────────────────────────────────────────────────────────
  {
    const axis: V3 = [middleOf(0) - 33, 0, FRONT];
    const begin = -0.65;
    addTube(axis[0], begin, 0, null);
    const head = structures.kinesinHead!;
    const balls = head.beads.length / 4;
    const hub = by(
      Array.from(
        { length: balls },
        (_, i) => [...head.beads.slice(4 * i, 4 * i + 3)] as never as V3,
      ).reduce((a, b) => plus(a, b)),
      1 / balls,
    );
    const { turn } = onTube(0, 0, begin, 0);
    const out = unit(turned(turn, [hub[0], 0, hub[2]]));
    const beside = cross(UP, out);
    const COPIES = [-1, 0, 1];
    /** How far one has come at a moment, in steps. In the first part of the film it is in the middle. */
    const come = (copy: number, t: number) => KINESIN_STEPS * (t + copy - 0.125);
    /** Where a foot is, after so many steps. */
    const footAt = (foot: number, steps: number): V3 => {
      const landed = Math.floor(steps);
      const swings = (((landed + foot) % 2) + 2) % 2 === 0;
      const phase = swings ? during(steps - landed, 0.45, 1) : 0;
      const site = landed + (swings ? 0 : 1) + 2 * phase;
      const arch = Math.sin(Math.PI * phase);
      return plus(
        plus(axis, [0, (site - 0.5) * tube.repeat, 0]),
        plus(by(out, 2.6 * arch), by(beside, (foot ? 1 : -1) * 2.4 * arch)),
      );
    };
    const sway = wobble(random, 0.7);
    const FAR = 12.5 + 17 + PARCEL;
    const parcelAt = (copy: number, t: number): V3 =>
      plus(plus(axis, [0, come(copy, t) * tube.repeat, 0]), plus([FAR, 0, -2], sway(t)));
    const LEG = 5;
    const STALK = 13;
    builder.addShape('kinesinLeg', [[0, 0, 0, 0.5, 0]]);
    builder.addShape('kinesinStalk', [[0, 0, 0, 1, 0]]);
    const size = (copy: number, t: number) => there(come(copy, t) * tube.repeat, 8);
    const neckAt = (copy: number, t: number) => {
      const feet = [0, 1].map((foot) => plus(footAt(foot, come(copy, t)), turned(turn, hub)));
      return { feet, neck: plus(by(plus(feet[0]!, feet[1]!), 0.5), by(out, 3.2)) };
    };
    const put = walkers(COPIES, size, (copy, t) =>
      plus(axis, plus(by(out, 12), [0, come(copy, t) * tube.repeat, 0])),
    );
    builder.addShape('kinesinNeck', [[0, 0, 0, 1.15, 0]]);
    put('kinesin', 'kinesinHead', (copy, t) =>
      [0, 1].map((foot) => ({ at: footAt(foot, come(copy, t)), turn })),
    );
    // With the two feet, this makes three for each motor, which is how the page counts them.
    put('kinesin', 'kinesinNeck', (copy, t) => [{ at: neckAt(copy, t).neck }]);
    put(
      'kinesin',
      'kinesinLeg',
      (copy, t) => {
        const { feet, neck } = neckAt(copy, t);
        return feet.flatMap((foot) =>
          cordThrough([plus(foot, by(out, 1.2)), neck], LEG).map((at) => ({ at })),
        );
      },
      { joined: true, again: true },
    );
    put(
      'kinesin',
      'kinesinStalk',
      (copy, t) => {
        const { neck } = neckAt(copy, t);
        const parcel = parcelAt(copy, t);
        const tail = plus(parcel, by(unit(minus(plus(neck, [0, 5, 0]), parcel)), PARCEL + 0.4));
        const bend = plus(mixed(neck, tail, 0.5), [0, -3, 2]);
        return cordThrough([neck, bend, tail], STALK).map((at) => ({ at }));
      },
      { joined: true, again: true },
    );
    put('vesicle', 'parcel', (copy, t) => [{ at: parcelAt(copy, t) }]);
    const seen = (at: V3, copy: number, t: number) => (size(copy, t) > 0.9 ? at : null);
    builder.point('kinesin', (t) => {
      // At the end of the film the next one is there already.
      const copy = t < 0.6 ? 0 : -1;
      return seen(neckAt(copy, t).neck, copy, t);
    });
    builder.point('parcel', (t) => seen(plus(parcelAt(0, t), [10, 6, 10]), 0, t));
    builder.point('tube', () => plus(axis, [-6, -70, 10]));
  }

  // ── Dynein ────────────────────────────────────────────────────────────────
  {
    // Seen from behind, so that its feet are in front: the tube is at the right.
    const axis: V3 = [middleOf(1) + 34, 0, FRONT];
    const place = (p: V3): V3 => plus(axis, turned(BACK, p));
    const BEGIN = (8 * Math.PI) / 180;
    const LIFT = -10;
    addTube(axis[0], BEGIN, LIFT, BACK);
    const { poses, necks } = structures.dyneinHead!.marks as Record<string, readonly number[]>;
    const centre = structures.dyneinTail!.marks.at as unknown as V3;
    const heads = [0, 1, 2, 3].map((i) => {
      const [x, y, z, ...turn] = poses!.slice(7 * i, 7 * i + 7) as [number, number, number];
      return {
        at: [x, y, z] as V3,
        turn: turn as unknown as Q,
        neck: Array.from(
          { length: 13 },
          (_, k) => necks!.slice(39 * i + 3 * k, 39 * i + 3 * k + 3) as unknown as V3,
        ),
      };
    });
    /** From where each was seen to the nearest place on a tube without faults. */
    const SETTLE = [-1.4, 0.5, 1, 0];
    const walk = dyneinWalk(randomFrom(7));
    /** How far a head is ahead of the parcel, towards the minus end, and how high it is lifted. */
    const stepOf = (head: number, t: number) => {
      const phase = ((t % 1) + 1) % 1;
      let pairs = 0;
      let lift = 0;
      for (const swing of walk) {
        if (swing.head !== head || swing.at > phase) continue;
        const u = during(phase, swing.at, swing.at + 0.0115);
        pairs = swing.from + (swing.to - swing.from) * u;
        lift = Math.sin(Math.PI * u);
      }
      return { ahead: tube.repeat * (pairs - DYNEIN_PAIRS * phase), lift };
    };
    // Half a loop apart, which is a whole number of pairs, so that one is always to be seen.
    const COPIES = [-1, -0.5, 0, 0.5, 1];
    const come = (copy: number, t: number) =>
      -tube.repeat * DYNEIN_PAIRS * (t + copy - 0.375) - centre[1] / 2;
    const size = (copy: number, t: number) => there(come(copy, t) + centre[1] / 2, 26);
    const sway = wobble(random, 0.5);
    const inBody = (copy: number, t: number, p: V3): V3 =>
      place(plus(p, plus([0, come(copy, t), 0], sway(t))));
    const headAt = (i: number, copy: number, t: number): V3 => {
      const { ahead, lift } = stepOf(i, t + copy);
      const { at } = heads[i]!;
      // Away from the tube while it steps.
      const out = by(unit([at[0], 0, at[2]]), 2.2 * lift);
      return place(plus(plus(at, out), [0, come(copy, t) - ahead + SETTLE[i]!, 0]));
    };
    // The parcel lies against the end of dynactin, on the side away from the heads.
    const others = (['dyneinTail', 'dynactin'] as const).flatMap((id) =>
      ballsAt(structures[id]!, centre, [0, 0, 0, 1]),
    );
    const ball = {
      beads: Float32Array.of(0, 0, 0, PARCEL),
      parts: new Uint8Array(1),
      reach: PARCEL,
    };
    const way = unit([-0.55, 0.45, 0.6]);
    const rest = restOn(ball, [0, 0, 0, 1], minus([44, 22, 12], by(way, 58)), way, others, 0.6);
    const put = walkers(COPIES, size, (copy, t) => place([10, come(copy, t) - 15, -7]));
    for (const [molecule, shape] of [
      ['dynein', 'dyneinTail'],
      ['dynactin', 'dynactin'],
    ] as const) {
      put(molecule, shape, (copy, t) => [{ at: inBody(copy, t, centre), turn: BACK }]);
    }
    put(
      'dynein',
      'dyneinHead',
      (copy, t) =>
        heads.map(({ turn }, i) => ({ at: headAt(i, copy, t), turn: after(BACK, turn) })),
      { again: true },
    );
    builder.addShape('dyneinNeck', [[0, 0, 0, 1.07, 0]]);
    put(
      'dynein',
      'dyneinNeck',
      (copy, t) =>
        heads.flatMap(({ at, neck }, i) => {
          const own = minus(headAt(i, copy, t), place(at));
          const body = minus(inBody(copy, t, at), place(at));
          return neck.map((p, k) => ({
            at: plus(place(p), mixed(body, own, ease((k + 0.5) / neck.length))),
          }));
        }),
      { again: true },
    );
    put('vesicle', 'parcel', (copy, t) => [{ at: inBody(copy, t, rest) }]);
    const seen = (at: V3, t: number) => (size(0, t) > 0.9 ? at : null);
    builder.point('dynein', (t) => seen(headAt(3, 0, t), t));
    builder.point('dynactin', (t) => seen(inBody(0, t, [50, 26, 10]), t));
    builder.point('tube2', () => plus(axis, [6, -84, 10]));
  }

  // ── Myosin V ──────────────────────────────────────────────────────────────
  {
    const axis: V3 = [middleOf(2) - 34, 0, FRONT];
    const PART = Math.ceil(HIGH / fibre.rise / 2);
    for (let i = -PART; i <= PART; i++) {
      const y = i * fibre.rise;
      if (Math.abs(y) > HIGH / 2) continue;
      builder.add('actin', plus(axis, [0, y, 0]), about(UP, i * fibre.turn), { tremble: 0.08 });
    }
    const { root } = structures.myosinFoot!.marks as unknown as { root: V3 };
    const LONG = structures.myosinLever!.marks.long as number;
    /** A whole stride turns a little about the filament, since thirteen don't make whole turns. */
    const twist =
      STRIDE * fibre.turn + 2 * Math.PI * Math.round((-STRIDE * fibre.turn) / 2 / Math.PI);
    const rise = STRIDE * fibre.rise;
    const siteAt = (n: number) => ({
      at: plus(axis, [0, n * rise, 0]),
      turn: about(UP, n * twist),
    });
    const rootAt = (n: number): V3 => plus(siteAt(n).at, turned(siteAt(n).turn, root));
    const outAt = (n: number): V3 => unit(turned(siteAt(n).turn, [root[0], 0, root[2]]));
    /** Where both arms meet, when the feet are at n and n + 1. */
    const jointAt = (n: number): V3 => {
      const [a, b] = [rootAt(n), rootAt(n + 1)];
      const half = length(minus(b, a)) / 2;
      return plus(by(plus(a, b), 0.5), by(outAt(n + 0.5), Math.sqrt(LONG ** 2 - half ** 2)));
    };
    const come = (copy: number, t: number) => MYOSIN_STEPS * (t + copy) - 3;
    /** When, within a step, the foot behind lets go and lands. */
    const [LETS_GO, LANDS] = [0.4, 0.62];
    const walker = (copy: number, t: number) => {
      const steps = come(copy, t);
      const n = Math.floor(steps);
      const u = during(steps - n, LETS_GO, LANDS);
      const [a, front] = [rootAt(n), rootAt(n + 1)];
      const [from, to] = [jointAt(n), jointAt(n + 1)];
      // The arm of the foot that holds on swings about its root, and carries the joint along.
      const joint = plus(front, by(unit(minus(mixed(from, to, u), front)), LONG));
      // The free one passes in front.
      const start = unit(minus(a, from));
      const end = unit(minus(rootAt(n + 2), to));
      const aside: V3 = unit(plus([0, 0, 1], by(outAt(n + 1), -0.15)));
      const v = 2 * u;
      const free = unit(v < 1 ? mixed(start, aside, v) : mixed(aside, end, v - 1));
      const loose = plus(joint, by(free, LONG));
      const turn = mixedTurn(siteAt(n).turn, siteAt(n + 2).turn, u);
      const mid = come(copy, t) + 0.5;
      const behind = { root: u > 0 && u < 1 ? loose : u ? rootAt(n + 2) : a, turn };
      const holds = { root: front, turn: siteAt(n + 1).turn };
      return {
        joint,
        // Each foot keeps its place in the list, though they take turns.
        feet: n % 2 === 0 ? [behind, holds] : [holds, behind],
        out: outAt(mid),
        y: axis[1] + mid * rise,
      };
    };
    const COPIES = [-1, 0, 1, 2];
    const size = (copy: number, t: number) => there(walker(copy, t).y, 14);
    const sway = wobble(random, 0.8);
    const parcelAt = (copy: number, t: number): V3 =>
      plus([axis[0] + 53, walker(copy, t).joint[1] - 3, FRONT - 3], sway(t));
    const put = walkers(COPIES, size, (copy, t) => [axis[0] + 3, walker(copy, t).y, FRONT]);
    put(
      'myosinV',
      'myosinFoot',
      (copy, t) =>
        walker(copy, t).feet.map(({ root: at, turn }) => ({
          at: minus(at, turned(turn, root)),
          turn,
        })),
      { again: true },
    );
    // Where the arms meet, one for each motor, is what is counted.
    builder.addShape('myosinJoint', [[0, 0, 0, 1.3, 2]]);
    put('myosinV', 'myosinJoint', (copy, t) => [{ at: walker(copy, t).joint }]);
    put(
      'myosinV',
      'myosinLever',
      (copy, t) => {
        const { joint, feet } = walker(copy, t);
        return feet.map(({ root: at }) => {
          const way = unit(minus(joint, at));
          return { at, turn: toAxes(unit(cross(way, [0, 0, 1])), way) };
        });
      },
      { again: true },
    );
    builder.addShape('myosinStalk', [[0, 0, 0, 0.95, 2]]);
    put(
      'myosinV',
      'myosinStalk',
      (copy, t) => {
        const { joint } = walker(copy, t);
        const parcel = parcelAt(copy, t);
        const tail = plus(parcel, by(unit(minus(plus(joint, [0, 4, 0]), parcel)), PARCEL + 0.4));
        const bend = plus(mixed(joint, tail, 0.5), [0, 2, 1]);
        return cordThrough([joint, bend, tail], 12).map((at) => ({ at }));
      },
      { joined: true, again: true },
    );
    put('vesicle', 'parcel', (copy, t) => [{ at: parcelAt(copy, t) }]);
    const nearest = (t: number) =>
      COPIES.toSorted((a, b) => Math.abs(walker(a, t).y) - Math.abs(walker(b, t).y))[0]!;
    const seen = (at: V3, copy: number, t: number) => (size(copy, t) > 0.9 ? at : null);
    builder.point('myosin', (t) => {
      const copy = nearest(t);
      return seen(walker(copy, t).joint, copy, t);
    });
    builder.point('actin', () => plus(axis, [-3, -88, 3]));
  }

  // ── ATP synthase ──────────────────────────────────────────────────────────
  const x4 = middleOf(3);
  const BACKWARD = -DEEP / 2;
  const EDGE = FRONT + 8;
  /** Two flat folds of the inner membrane, and half the way from one skin of a fold to the other. */
  const FOLDS = [-58, 58];
  const HALF = 9.5;
  {
    interface Engine {
      readonly at: V3;
      readonly turn: Q;
      readonly late: number;
    }
    const list: Engine[] = [];
    for (const fold of FOLDS) {
      for (const side of [1, -1] as const) {
        const isMain = fold > 0 && side > 0;
        const places: [number, number][] = isMain
          ? [[-31, EDGE]]
          : [[side * 22 + (fold > 0 ? 6 : -8), EDGE]];
        for (let tries = 0; tries < 400 && places.length < 5; tries++) {
          const p: [number, number] = [
            (WIDE - 26) * (random() - 0.5),
            BACKWARD + 10 + (EDGE - BACKWARD - 22) * random(),
          ];
          if (places.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 19)) places.push(p);
        }
        places.forEach(([x, z], i) => {
          const spin = about(UP, isMain && !i ? 0.35 : 2 * Math.PI * random());
          list.push({
            at: [x4 + x, fold + side * HALF, z],
            turn: side > 0 ? spin : after(OVER, spin),
            late: isMain && !i ? 0 : random(),
          });
        });
      }
    }
    const main = list.find(({ late }) => late === 0)!;
    for (const { at, turn } of list) {
      builder.add('humanSynthase', at, turn, { shape: 'engineStand', membrane: true });
    }
    /** A third of a turn, and a short rest. The way round is the one that makes ATP. */
    const angleOf = (late: number, t: number) => {
      const x = THIRDS * t + late;
      const n = Math.floor(x);
      return ((2 * Math.PI) / 3) * (n + during(x - n, 0.3, 1));
    };
    builder.act(
      'humanSynthase',
      (t) =>
        list.map(({ at, turn, late }) => ({ at, turn: after(turn, about(UP, angleOf(late, t))) })),
      { shape: 'engineRotor', moments: MOMENTS, again: true },
    );

    const skins = function* (): Generator<Spot> {
      const deep = EDGE - BACKWARD;
      for (const fold of FOLDS) {
        for (const side of [1, -1] as const) {
          for (const [x, z] of spread(WIDE, deep, 1.15, random)) {
            const at: V3 = [x4 + x, fold + side * HALF, z + (EDGE + BACKWARD) / 2];
            // The ring turns, so the builder doesn't know that there is no room.
            if (list.some((one) => Math.hypot(...minus(at, one.at)) < 3.4)) continue;
            yield { at, normal: [0, side, 0] };
          }
        }
      }
    };
    addLipids(builder, skins());

    // Protons fill the folds. Eight go through the ring in front in every turn.
    builder.addShape('proton', [[0, 0, 0, 0.5, 0]]);
    const loose = Array.from({ length: 150 }, (_, i) => {
      const fold = FOLDS[i % 2]!;
      const at: V3 = [
        x4 + (WIDE - 4) * (random() - 0.5),
        fold + 2 * (HALF - 3.2) * (random() - 0.5),
        EDGE - 26 * random() ** 1.6,
      ];
      return { at, sway: wobble(random, 1.1) };
    });
    const TURNS = THIRDS / 3;
    const RING = 8;
    const riders = Array.from({ length: TURNS * RING }, (_, i) => i);
    const ride = (i: number, t: number): Pose => {
      // It gets on when the turn has come this far, and off nearly one turn later.
      const on = (2 * Math.PI * (i + 0.5)) / RING;
      const whole = 2 * Math.PI * TURNS;
      let gone = angleOf(0, t) - on;
      gone = ((gone % whole) + whole) % whole;
      const RIDE = 1.86 * Math.PI;
      const BEFORE = whole - 1.6;
      const ringAt = (angle: number, y: number): V3 =>
        plus(main.at, turned(main.turn, [-3.1 * Math.cos(angle), y, 3.1 * Math.sin(angle)]));
      const hash = ((i * 1619) % 101) / 101;
      if (gone >= BEFORE) {
        const u = ease((gone - BEFORE) / 1.6);
        const from = plus(ringAt(0, -9), [6 * (hash - 0.5), 0, 0]);
        return { at: mixed(from, ringAt(0, 0), u), size: ease(5 * u) };
      }
      if (gone < RIDE) return { at: ringAt(gone, 0) };
      const u = (gone - RIDE) / 2.2;
      const to = plus(ringAt(RIDE, 9), [8 * (hash - 0.5), 3, 6 * hash]);
      return {
        at: mixed(ringAt(RIDE, 0), to, Math.min(1, u)),
        size: u < 1 ? 1 - ease(3 * u - 2) : 0,
      };
    };
    builder.act(
      'proton',
      (t) => [
        ...loose.map(({ at, sway }) => ({ at: plus(at, sway(t)) })),
        ...riders.map((i) => ride(i, t)),
      ],
      { moments: MOMENTS },
    );
    builder.point('head', () => plus(main.at, [2, 13, 4]));
    builder.point('ring', () => plus(main.at, [1, 0, 4]));
  }

  // ── What swims ────────────────────────────────────────────────────────────
  const within =
    (panel: number): Room =>
    (x) =>
      WIDE / 2 - Math.abs(x - middleOf(panel));
  const behind: Room = (x, y, z) =>
    Math.min(Math.max(...[0, 1, 2].map((panel) => within(panel)(x, y, z))), CROWD - z);
  const matrix: Room = (x, y, z) =>
    Math.min(
      within(3)(x, y, z),
      CROWD - z,
      ...FOLDS.map((fold) => Math.abs(y - fold) - HALF - SURFACE),
    );
  return builder.finish([
    inAnimalCell(behind),
    {
      room: matrix,
      usual: 0.16,
      known: [['pdhCore', 1500]],
      rest: [
        ['citrate', 0.6],
        ['pdhE3', 0.4],
      ],
    },
  ]);
}
