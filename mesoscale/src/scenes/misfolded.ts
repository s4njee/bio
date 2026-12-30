import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import type { Beads } from './curves';
import { during, mixed, mixedTurn, type Pose, wobble } from './film';
import { addLipids, largeLipid, type Spot, spread } from './membrane';
import { MISFOLDED_STEPS } from './misfolded-steps';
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
  turned,
  unit,
  type V3,
} from './turns';

/**
 * Four illnesses side by side, and in each a protein that stacks up into fibres.
 *
 * The first three fibres grow without an end: during a loop some molecules join, and the whole fibre
 * goes down by as much as they add, so that the last moment looks like the first. The fourth, of
 * haemoglobin, grows and comes apart again.
 */

const BLOCK = [64, 220, 44] as const;
/** Between two blocks, and around them. They are different places, not neighbours. */
const GAP = 8;
const SIZE = [4 * BLOCK[0] + 5 * GAP, BLOCK[1], BLOCK[2]] as const;
const middleOf = (i: number): number => (i - 1.5) * (BLOCK[0] + GAP);
const BOTTOM = -BLOCK[1] / 2;

const UP: V3 = [0, 1, 0];
const DEGREE = Math.PI / 180;

/** A fibre of one kind of molecule: where its axis is, and how high its upper end. */
interface Fibre {
  readonly at: readonly [x: number, z: number];
  readonly top: number;
  /** How it leans, to the right and to the front, in radians. */
  readonly leans: readonly [number, number];
  /** How far it is turned about its axis. */
  readonly turn: number;
}

/** When a loose molecule comes into the picture, reaches the end, and lies in its place. */
type Joining = readonly [comes: number, touches: number, lies: number];

interface Kind {
  readonly id: string;
  /** Two molecules lie side by side, each on every second place. */
  readonly pairs?: boolean;
  /** How the free molecule looks, if it has a shape of its own. */
  readonly free?: { readonly molecule: string; readonly balls: readonly V3[] };
}

/** Clears the way for what acts: how far a place is from the axis of a fibre, below its end. */
const offFibre =
  ({ at: [x0, z0], top, leans: [a, b] }: Fibre, wide: number): Room =>
  (x, y, z) => {
    const down = top - y;
    const off = Math.hypot(x - (x0 - a * down), z - (z0 - b * down));
    return Math.max(off - wide, y - top - 2);
  };

export function misfolded(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const [, , , S3, S4] = MISFOLDED_STEPS;
  const any = (): V3 => unit([random() - 0.5, random() - 0.5, random() - 0.5]);

  const ballsOf = (id: string): (readonly [V3, number])[] => {
    const { beads } = structures[id]!;
    return Array.from({ length: beads.length / 4 }, (_, i) => [
      [beads[4 * i]!, beads[4 * i + 1]!, beads[4 * i + 2]!],
      beads[4 * i + 3]!,
    ]);
  };

  /** A loose chain, as a walk without any plan, about its own middle. */
  const coil = (count: number): V3[] => {
    const places: V3[] = [[0, 0, 0]];
    let way = any();
    while (places.length < count) {
      const last = places.at(-1)!;
      way = unit(plus(by(way, 0.55), any()));
      const next = plus(last, by(way, 0.95));
      // Drawn back a little, so that it stays in the picture; and never through itself.
      const free = places.every((p) => length(minus(p, next)) > 0.8);
      if (free || random() < 0.05) places.push(next);
      else way = any();
    }
    const middle = by(places.reduce(plus), 1 / count);
    return places.map((p) => minus(p, middle));
  };

  // ── Fibres that never stop growing ────────────────────────────────────────
  /** Puts up a fibre. Those that nothing joins stand still. */
  const raise = (kind: Kind, fibre: Fibre, joinings: readonly Joining[] = []) => {
    const { id, pairs, free } = kind;
    const balls = ballsOf(id);
    const { turn: degrees, rise } = structures[id]!.marks as { turn: number; rise: number };
    const turn = degrees * DEGREE;
    const stands = after(
      about([0, 0, 1], -fibre.leans[0]),
      after(about([1, 0, 0], fibre.leans[1]), about(UP, fibre.turn)),
    );
    const foot: V3 = [fibre.at[0], fibre.top, fibre.at[1]];
    const partOf = (k: number) => (pairs ? ((k % 2) + 2) % 2 : 0);

    // A piece is as many molecules as join in a loop, from the end of the fibre down.
    const many = joinings.length || 24;
    const piece = `${id}Piece${many}`;
    builder.addShape(
      piece,
      Array.from({ length: many }, (_, k) => k - many).flatMap((k) =>
        balls.map(([p, r]): [number, number, number, number, number] => {
          const [x, y, z] = turned(about(UP, k * turn), p);
          return [x, y + (k + 1) * rise, z, r, partOf(k)];
        }),
      ),
    );
    const step = many * rise;
    // Many small turns that come nearly round again: only what is left over counts.
    const over = Math.atan2(Math.sin(many * turn), Math.cos(many * turn));
    const pieces = Math.ceil((fibre.top - BOTTOM) / step);
    /** Something of the fibre, `up` along it from where its end is at first. */
    const inFibre = (t: number, up: number, angle: number): Pose => ({
      at: plus(foot, turned(stands, [0, up - t * step, 0])),
      turn: after(stands, about(UP, angle - t * over)),
    });
    if (!joinings.length) {
      for (let k = 0; k < pieces; k++) {
        const { at, turn: q } = inFibre(0, -k * step, -k * over);
        builder.add(id, at, q!, { shape: piece, joined: true });
      }
      return;
    }
    builder.act(
      id,
      (t) =>
        Array.from({ length: pieces + 1 }, (_, k) => ({
          ...inFibre(t, (1 - k) * step, (1 - k) * over),
          // What joined one by one becomes a piece when the loop begins anew.
          size: k || t === 1 ? 1 : 0,
        })),
      { shape: piece, joined: true, endless: true, moments: 64 },
    );

    // Those that joined in this loop.
    for (const part of pairs ? [0, 1] : [0]) {
      const one = `${id}One${part}`;
      builder.addShape(
        one,
        balls.map(([[x, y, z], r]) => [x, y, z, r, part]),
      );
      builder.addShape(`${id}Ball${part}`, [[0, 0, 0, 1, part]]);
      builder.act(
        id,
        (t) =>
          joinings.flatMap(([, , lies], k) =>
            partOf(k) === part
              ? [
                  {
                    ...inFibre(t, (k + 1) * rise, k * turn),
                    size: t >= lies && t < 1 ? 1 : 0,
                  },
                ]
              : [],
          ),
        { shape: one, joined: true, endless: true, again: true },
      );
    }

    // On the way there each is a chain of balls. It is laid down from one end to the other.
    builder.addShape(`${id}Loose`, [[0, 0, 0, 1, free ? 0 : 2]]);
    const chains = joinings.map(([comes, touches, lies], k) => {
      const shape = free?.balls ?? coil(balls.length);
      const sway = wobble(random, 0.8);
      const shivers = balls.map(() => wobble(random, free ? 0.06 : 0.28));
      const from: V3 = plus(foot, [22 * (random() - 0.5), 26 + 8 * random(), 10 * random() - 3]);
      const start = about(any(), 2 * random());
      const low = Math.min(...shape.map(([, y]) => y));
      const lift = 1.1 - low;
      return (t: number): readonly (readonly [at: V3, isLaid: boolean])[] => {
        const place = inFibre(t, (k + 1) * rise, k * turn);
        const goal = (i: number) => plus(place.at, turned(place.turn!, balls[i]![0]));
        const near = during(t, comes, touches);
        const front = ((balls.length + 2) * (t - touches)) / (lies - touches);
        // What is still loose hangs together with what already lies.
        const f = Math.max(0, Math.min(balls.length - 1, front));
        const [a, b] = [Math.floor(f), Math.min(balls.length - 1, Math.floor(f) + 1)];
        const u = f - a;
        const spin = mixedTurn(start, STILL, near);
        const own = (i: number) => turned(spin, plus(shape[i]!, shivers[i]!(t)));
        const hold = mixed(shape[a]!, shape[b]!, u);
        const laying = Math.max(0, Math.min(1, front / 3));
        const above = plus(place.at, [0, lift + 0.6, 0]);
        const drift = plus(mixed(from, above, near), by(sway(t), 1 - 0.8 * near));
        const seat = mixed(goal(a), goal(b), u);
        return balls.map((_, i) => {
          const free = plus(drift, own(i));
          const hung = plus(plus(seat, minus(own(i), hold)), [0, 0.5, 0]);
          // Never down into the fibre.
          const floor = place.at[1] + 0.75;
          const loose = mixed(free, hung, laying);
          const lifted: V3 =
            loose[1] < floor && t > touches
              ? [loose[0], floor + 0.35 * (floor - loose[1]), loose[2]]
              : loose;
          const laid = Math.max(0, Math.min(1, front - i));
          return [mixed(lifted, goal(i), laid * laid * (3 - 2 * laid)), laid >= 0.6];
        });
      };
    });
    const showing = (laid: boolean, part: number | null) => (t: number) =>
      chains.flatMap((chain, k) => {
        if (part !== null && partOf(k) !== part) return [];
        const [comes, , lies] = joinings[k]!;
        const isThere = t >= comes && t < lies;
        const grown = during(t, comes, comes + 0.02);
        return chain(t).map(([at, isLaid], i) => ({
          at,
          size: isThere && isLaid === laid ? balls[i]![1] * grown : 0,
        }));
      });
    builder.act(free?.molecule ?? id, showing(false, null), { shape: `${id}Loose`, again: true });
    for (const part of pairs ? [0, 1] : [0]) {
      builder.act(id, showing(true, part), { shape: `${id}Ball${part}`, again: true });
    }
  };

  /** Loose molecules that drift about and never join. The name tag points to the first. */
  const adrift = (
    molecule: string,
    shapes: readonly string[],
    places: readonly V3[],
    far: number,
  ) => {
    shapes.forEach((shape, s) => {
      const own = places.flatMap((at, i) => {
        if (i % shapes.length !== s) return [];
        const [sway, axis, first] = [wobble(random, far), any(), about(any(), 6 * random())];
        const way = random() < 0.5 ? 1 : -1;
        const pose = (t: number): Pose => ({
          at: plus(at, sway(t)),
          turn: after(about(axis, way * 2 * Math.PI * t), first),
        });
        if (i === 0) builder.point(`${molecule}Loose`, (t) => pose(t).at);
        return [pose];
      });
      builder.act(molecule, (t) => own.map((pose) => pose(t)), { shape, moments: 100 });
    });
  };
  /** A few loose chains as shapes, all of the paler part. */
  const looseShapes = (id: string, count: number): string[] => {
    const radii = ballsOf(id).map(([, r]) => r);
    return Array.from({ length: count }, (_, k) => {
      const name = `${id}Coil${k}`;
      builder.addShape(
        name,
        coil(radii.length).map(([x, y, z], i) => [x, y, z, radii[i]!, 2]),
      );
      return name;
    });
  };
  /** Places apart from each other and from what stands there. */
  const scattered = (
    count: number,
    [x0, x1]: readonly [number, number],
    apart: number,
    isFree: (p: V3) => boolean,
    first: V3,
  ): V3[] => {
    const all: V3[] = [first];
    for (let tries = 0; all.length < count && tries < 20_000; tries++) {
      const p: V3 = [
        x0 + (x1 - x0) * random(),
        (BLOCK[1] - 14) * (random() - 0.5),
        // In front of the crowd, where they are seen.
        6 + 12 * random(),
      ];
      if (isFree(p) && all.every((q) => length(minus(p, q)) > apart)) all.push(p);
    }
    return all;
  };
  const clearOf =
    (fibres: readonly Fibre[], wide: number) =>
    ([x, y, z]: V3): boolean =>
      fibres.every(
        (one) =>
          offFibre(one, wide)(x, y, z) > 0 &&
          // And out of the way of those that come.
          (one === fibres[2] || Math.hypot(x - one.at[0], z - one.at[1]) > 9 || y < one.top),
      );

  const pointAt = (id: string, { at: [x, z], top }: Fibre) =>
    builder.point(`${id}End`, () => [x, top - 4, z]);

  // ── Alzheimer’s: tau inside a nerve cell, amyloid-β outside ───────────────
  const [m0, m1, m2, m3] = [0, 1, 2, 3].map(middleOf) as [number, number, number, number];
  builder.addShape('lipid', largeLipid(0.68));
  const wall = function* (x: number, normal: V3): Generator<Spot> {
    for (const [y, z] of spread(BLOCK[1], BLOCK[2], 1.75, random)) yield { at: [x, y, z], normal };
  };
  const SKIN = m0 + 4;
  const EDGE = m2 - BLOCK[0] / 2 + 3;
  // The healthy prion protein stands on the cell, by its end.
  const healthy = ballsOf('prionHealthy');
  const start = healthy[0]![0];
  const TAIL = ballsOf('prion').length - healthy.length;
  const tail: V3[] = [];
  let tip: V3 = start;
  let way: V3 = unit(start);
  while (tail.length < TAIL) {
    way = unit(plus(way, by(any(), 0.6)));
    tip = plus(tip, by(way, 0.95));
    tail.unshift(tip);
  }
  const wholeHealthy = [...tail, ...healthy.map(([p]) => p)];
  const healthyRadii = ballsOf('prion').map(([, r]) => r);
  builder.addShape(
    'prionStanding',
    wholeHealthy.map(([x, y, z], i): Beads[number] => [
      x,
      y,
      z,
      healthyRadii[i]!,
      i < TAIL ? 1 : 0,
    ]),
  );

  addLipids(builder, wall(SKIN, [1, 0, 0]));
  addLipids(builder, wall(EDGE, [1, 0, 0]));

  const tau: Kind = { id: 'tau', pairs: true };
  const tauFibres: Fibre[] = [
    { at: [m0 - 16, 9], top: 44, leans: [0.02, 0], turn: 0.5 },
    { at: [m0 - 24, -10], top: 88, leans: [-0.01, 0.02], turn: 1.9 },
    { at: [m0 - 6, -13], top: 68, leans: [-0.02, 0.01], turn: 2.7 },
  ];
  pointAt('tau', tauFibres[0]!);
  raise(tau, tauFibres[0]!, [
    [0.02, 0.07, 0.13],
    [0.12, 0.17, 0.22],
    [0.4, 0.47, 0.54],
    [0.7, 0.77, 0.84],
  ]);
  raise(tau, tauFibres[1]!, [
    [0.05, 0.11, 0.18],
    [0.55, 0.62, 0.7],
  ]);
  raise(tau, tauFibres[2]!);

  const amyloid: Kind = { id: 'amyloidBeta', pairs: true };
  const amyloidFibres: Fibre[] = [
    { at: [m0 + 16, 10], top: 30, leans: [0.03, 0], turn: 0 },
    { at: [m0 + 26, -3], top: 64, leans: [-0.02, 0.02], turn: 1.2 },
    { at: [m0 + 11, -11], top: 86, leans: [0.02, 0], turn: 2.1 },
    { at: [m0 + 20, -15], top: 50, leans: [-0.04, 0], turn: 0.4 },
  ];
  pointAt('amyloidBeta', amyloidFibres[0]!);
  raise(amyloid, amyloidFibres[0]!, [
    [0.03, 0.09, 0.14],
    [0.13, 0.18, 0.22],
    [0.5, 0.57, 0.64],
    [0.78, 0.85, 0.91],
  ]);
  raise(amyloid, amyloidFibres[1]!, [
    [0.06, 0.12, 0.18],
    [0.32, 0.39, 0.46],
  ]);
  amyloidFibres.slice(2).forEach((one) => raise(amyloid, one));
  adrift(
    'tau',
    looseShapes('tau', 4),
    scattered(8, [m0 - 29, SKIN - 6], 11, clearOf(tauFibres, 10), [m0 - 22, 72, 16]),
    1.6,
  );
  adrift(
    'amyloidBeta',
    looseShapes('amyloidBeta', 5),
    scattered(20, [SKIN + 6, m0 + 30], 8, clearOf(amyloidFibres, 6), [m0 + 25, 46, 16]),
    2,
  );

  // ── Parkinson’s: α-synuclein ──────────────────────────────────────────────
  const synuclein: Kind = { id: 'synuclein' };
  const synucleinFibres: Fibre[] = [
    { at: [m1 - 3, 11], top: 38, leans: [-0.02, 0], turn: 0.3 },
    { at: [m1 - 18, -4], top: 78, leans: [0.03, 0.01], turn: 2.2 },
    { at: [m1 + 12, -8], top: 62, leans: [-0.05, 0], turn: 1.1 },
    { at: [m1 + 23, 5], top: 8, leans: [0.02, 0], turn: 2.9 },
  ];
  pointAt('synuclein', synucleinFibres[0]!);
  raise(synuclein, synucleinFibres[0]!, [
    [0.06, 0.13, 0.2],
    [0.23, 0.28, 0.34],
    [0.32, 0.36, 0.415],
    [0.66, 0.73, 0.8],
  ]);
  raise(synuclein, synucleinFibres[1]!, [
    [0.24, 0.31, 0.39],
    [0.5, 0.57, 0.65],
  ]);
  raise(synuclein, synucleinFibres[3]!, [
    [0.22, 0.27, 0.33],
    [0.3, 0.34, 0.405],
  ]);
  raise(synuclein, synucleinFibres[2]!);
  adrift(
    'synuclein',
    looseShapes('synuclein', 5),
    scattered(12, [m1 - 25, m1 + 25], 12, clearOf(synucleinFibres, 8), [m1 + 15, 60, 16]),
    2,
  );

  // ── Prion disease ─────────────────────────────────────────────────────────
  const prion: Kind = {
    id: 'prion',
    free: { molecule: 'prionHealthy', balls: wholeHealthy },
  };
  const prionFibres: Fibre[] = [
    { at: [m2 + 4, 9], top: 34, leans: [0.02, 0], turn: 0.9 },
    { at: [m2 + 21, -4], top: 74, leans: [-0.03, 0.01], turn: 2.4 },
    { at: [m2 - 9, -11], top: 56, leans: [0.03, 0], turn: 0.1 },
  ];
  pointAt('prion', prionFibres[0]!);
  raise(prion, prionFibres[0]!, [
    [0.1, 0.18, 0.26],
    [0.42, 0.47, 0.545],
    [0.52, 0.565, 0.63],
    [0.8, 0.87, 0.94],
  ]);
  raise(prion, prionFibres[1]!, [[0.43, 0.5, 0.6]]);
  raise(prion, prionFibres[2]!);
  // Standing on the cell: the last amino acids, where the anchor is, towards it.
  const foot = unit(healthy.at(-1)![0]);
  const standing: V3[] = [];
  for (let tries = 0; standing.length < 30 && tries < 5000; tries++) {
    const p: V3 = [
      EDGE + 5.4,
      (BLOCK[1] - 12) * (random() - 0.5),
      (BLOCK[2] - 8) * (random() - 0.5),
    ];
    if (standing.every((q) => length(minus(p, q)) > 8)) standing.push(p);
  }
  standing.sort((a, b) => Math.hypot(a[1] - 20, a[2] - 16) - Math.hypot(b[1] - 20, b[2] - 16));
  const down = between(foot, [-1, 0, 0]);
  const onCell = standing.map((at) => {
    const [sway, turn, lean] = [wobble(random, 0.5), 6 * random(), any()];
    return (t: number): Pose => {
      const [x, y, z] = sway(t);
      return {
        at: plus(at, [0.4 * x, y, z]),
        turn: after(
          about(lean, 0.22 * Math.sin(2 * Math.PI * (2 * t + turn))),
          after(about([1, 0, 0], turn), down),
        ),
      };
    };
  });
  builder.act('prionHealthy', (t) => onCell.map((pose) => pose(t)), {
    shape: 'prionStanding',
    moments: 160,
  });
  builder.point('prionStands', (t) => onCell[0]!(t).at);

  // ── Sickle cell disease ───────────────────────────────────────────────────
  const sickle = sickleFibre(structures);
  const sickleFibres: Fibre[] = [
    { at: [m3 - 8, 7], top: 10, leans: [0.02, 0], turn: 0.6 },
    { at: [m3 + 17, -9], top: 76, leans: [-0.04, 0], turn: 2 },
  ];
  const inSickle = ({ at: [x, z], top, leans, turn }: Fibre, one: Pose): Pose => {
    const q = after(
      about([0, 0, 1], -leans[0]),
      after(about([1, 0, 0], leans[1]), about(UP, turn)),
    );
    return { at: plus([x, top, z], turned(q, one.at)), turn: after(q, one.turn!) };
  };
  for (const one of sickleFibres) {
    for (const place of sickle(one.top - BOTTOM, 0)) {
      const { at, turn } = inSickle(one, place);
      builder.add('sickleHaemoglobin', at, turn!);
    }
  }
  // Five layers that join, and leave when oxygen comes.
  const LAYERS = 5;
  const hero = sickleFibres[0]!;
  const joins = sickle(0, LAYERS)
    .sort((a, b) => a.at[1] - b.at[1])
    .map((one, i, { length: count }) => {
      const goal = inSickle(hero, one);
      const EARLY = 16;
      const when =
        i < EARLY
          ? 0.04 + (0.53 * i) / EARLY
          : S3 - 0.02 + ((S4 - S3 - 0.05) * (i - EARLY)) / (count - EARLY);
      const out = unit([goal.at[0] - hero.at[0], 0, goal.at[2] - hero.at[1]]);
      const from: V3 = plus(goal.at, [
        11 * out[0] + 7 * (random() - 0.5),
        9 + 9 * random(),
        6 * out[2] + 3 * random(),
      ]);
      const away: V3 = plus(goal.at, [13 * out[0], 7 + 12 * random(), 8 * out[2]]);
      const [first, last] = [
        after(about(any(), 1.6), goal.turn!),
        after(about(any(), 2), goal.turn!),
      ];
      const leaves = S4 + 0.035 + 0.075 * (1 - i / count);
      return (t: number): Pose => {
        const u = during(t, when, when + 0.045);
        const v = during(t, leaves, leaves + 0.05);
        const isIn = mixedTurn(first, goal.turn!, u);
        return {
          at: v > 0 ? mixed(goal.at, away, v) : mixed(from, goal.at, u),
          turn: v > 0 ? mixedTurn(goal.turn!, last, v) : isIn,
          size: during(t, when, when + 0.012) * (1 - during(t, leaves + 0.03, leaves + 0.05)),
        };
      };
    });
  builder.act('sickleHaemoglobin', (t) => joins.map((pose) => pose(t)), { again: true });
  builder.point('sickleEnd', () => [hero.at[0], hero.top - 4, hero.at[1]]);
  // Always one that is on its way or has just arrived.
  builder.point('sickleJoins', (t) => {
    const now = joins.findLast((pose) => pose(t).size! > 0.6);
    return now && t < S4 ? now(t).at : null;
  });
  // Oxygen, drawn several times too large.
  builder.addShape('oxygen', [
    [-0.42, 0, 0, 0.62, 0],
    [0.42, 0, 0, 0.62, 0],
  ]);
  const gas = Array.from({ length: 60 }, () => {
    const goal: V3 = [
      m3 + (BLOCK[0] - 6) * (random() - 0.5),
      52 * (random() - 0.5) + 28,
      8 + 12 * random(),
    ];
    const [sway, axis, begins] = [wobble(random, 1.4), any(), S4 - 0.01 + 0.05 * random()];
    return (t: number): Pose => ({
      at: plus(plus(goal, [0, 60 * (1 - during(t, begins, begins + 0.09)), 0]), sway(t)),
      turn: about(axis, 12 * Math.PI * t),
      size: during(t, begins, begins + 0.02) * (1 - during(t, 0.965, 0.99)),
    });
  });
  builder.act('oxygen', (t) => gas.map((pose) => pose(t)));
  builder.point('oxygen', (t) => (t > S4 + 0.01 && t < 0.965 ? gas[0]!(t).at : null));

  // ── Crowds ────────────────────────────────────────────────────────────────
  const inBlock = (i: number): Room => {
    const middle = middleOf(i);
    return (x) => BLOCK[0] / 2 - Math.abs(x - middle);
  };
  const within =
    (...rooms: readonly Room[]): Room =>
    (x, y, z) =>
      Math.min(...rooms.map((room) => room(x, y, z)));
  /** Free space where molecules come in to a growing end. */
  const offEnd =
    ({ at: [x0, z0], top }: Fibre, wide: number): Room =>
    (x, y, z) =>
      Math.hypot(x - x0, 0.7 * (y - top - wide * 0.8), z - z0) - wide;
  /** Behind the loose chains, so that these are seen. */
  const behind: Room = (_x, _y, z) => 8 - z;
  const sides = inBlock(3);
  return builder.finish([
    // First, since the page shows how full this one is.
    {
      room: within(
        sides,
        offFibre({ ...hero, top: hero.top + 36 }, 14),
        offEnd({ ...hero, top: hero.top + 30 }, 15),
      ),
      usual: 0.16,
      known: [
        ['carbonicAnhydrase', 11_000],
        ['peroxiredoxin', 14_000],
      ],
      rest: [['sickleHaemoglobin', 1]],
    },
    {
      room: within(
        (x) => Math.min(x - (m0 - BLOCK[0] / 2), SKIN - 2.6 - x),
        behind,
        ...tauFibres.slice(0, 2).flatMap((one) => [offFibre(one, 8), offEnd(one, 11)]),
      ),
      usual: 0.12,
      known: [['hsp90', 9000]],
      rest: [
        ['adk', 0.5],
        ['aldolase', 0.5],
      ],
    },
    {
      room: within(
        inBlock(1),
        behind,
        ...[0, 1, 3].flatMap((k) => [
          offFibre(synucleinFibres[k]!, 5),
          offEnd(synucleinFibres[k]!, k ? 9 : 12),
        ]),
      ),
      usual: 0.12,
      known: [
        ['proteasome', 700],
        ['trna', 25_000],
      ],
      rest: [
        ['malate', 0.6],
        ['creatineKinase', 0.4],
      ],
    },
  ]);
}

/**
 * Fourteen strands in seven pairs, twisted about each other. Where each strand is in the cross-section
 * was read off Figure 3a of Bishop and Ferrone 2023, after Carragher and others 1988. How high the
 * pairs stand against each other was worked out for this scene, so that they fit without overlap.
 */
const PAIRS: readonly (readonly [x: number, z: number, way: number, up: 1 | -1, high: number])[] = [
  [-6.79, 2.89, -2.505, 1, 2.97],
  [-6.21, -1.95, -2.524, 1, 1.19],
  [6.99, -2.97, 0.745, 1, 1.98],
  [5.91, 1.76, 0.746, 1, 0],
  [0.93, 6.45, 2.897, -1, 1.78],
  [-1.73, -6.45, -0.258, -1, 2.97],
  [-0.18, 0.02, 1.786, -1, 2.38],
];
/** Half a turn in 135 nm, to the right. */
const TWIST = Math.PI / 135;

/** Gives all places from `down` below the end to so many layers above it. */
function sickleFibre(structures: Structures) {
  const { off, repeat } = structures.sickleHaemoglobin!.marks as { off: number; repeat: number };
  return (down: number, layers: number): Pose[] => {
    const all: Pose[] = [];
    const [from, to] = layers ? [0, layers] : [-Math.ceil(down / repeat), 0];
    for (const [x, z, way, up, high] of PAIRS) {
      for (let k = from; k < to; k++) {
        for (const second of [0, 1]) {
          const lies: Q = after(
            about(UP, -way),
            after(up < 0 ? about([1, 0, 0], Math.PI) : STILL, second ? about(UP, Math.PI) : STILL),
          );
          const y = k * repeat + high + (second ? (up * repeat) / 2 : 0);
          const at = plus([x, y, z], turned(about(UP, -way), [second ? -off : off, 0, 0]));
          const twist = about(UP, TWIST * y);
          all.push({ at: turned(twist, at), turn: after(twist, lies) });
        }
      }
    }
    return all;
  };
}
