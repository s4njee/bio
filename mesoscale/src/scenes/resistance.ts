import { type Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import type { Beads } from './curves';
import { during, onTheWay, type Pose, wobble } from './film';
import { addLipids, lipidBeads, type Spot, spread, SURFACE } from './membrane';
import { addSugarCoat, inBacterium, ribosomeExit } from './places';
import { ballsAt, restOn } from './rest';
import { about, after, between, by, plus, type Q, STILL, turned, type V3 } from './turns';
import { addSheet } from './walls';

/**
 * The same bacterium twice, with the same two drugs coming in: on the left they do their work, and
 * on the right one is cut and the other is thrown out.
 */

const WIDE = 62;
const GAP = 10;
const DEEP = 32;
const HIGH = 86;
const MIDDLE = (WIDE + GAP) / 2;
/** Middle of the inner membrane. The outer one is as far above it as the pump is long. */
const INNER = -15;
/** The four drugs that the film follows are drawn larger than they are, to be seen. */
const LARGE = 1.8;
const UP: V3 = [0, 1, 0];

/** When the ring of the penicillin on the right is cut. */
const CUT = 0.33;

export function resistance(structures: Structures, seed: number): Built {
  const builder = new Builder(
    structures,
    [2 * WIDE + 2 * GAP, HIGH, DEEP],
    [false, false, true],
    seed,
  );
  const { random } = builder;
  const spin = () => about(UP, 2 * Math.PI * random());
  const pump = structures.effluxPump!;
  const OUTER = INNER + (pump.marks.outer as number);
  const NET = INNER + 14;

  // ── The pumps ─────────────────────────────────────────────────────────────
  // One stands at the front and is cut open, so that the way through it can be seen.
  const heroPump: V3 = [MIDDLE - 21, INNER, DEEP / 2 - 0.8];
  const otherPump: V3 = [MIDDLE + 18, INNER, -4];
  /** The place that holds a drug is to the right, where the drug comes from. */
  const facing: Q = STILL;
  const open = ballsAt(pump, [0, 0, 0], facing).flatMap(([[x, y, z], r], i) =>
    z > 0.1 ? [] : [[x, y, z, r, pump.parts[i]!] as [number, number, number, number, number]],
  );
  builder.addShape('openPump', open);
  builder.add('effluxPump', heroPump, undefined, { shape: 'openPump', membrane: true });
  builder.add('effluxPump', otherPump, spin(), { membrane: true });
  const pumps = [heroPump, otherPump];
  const isBesidePumps = (far: number) => (x: number, z: number) =>
    pumps.every((p) => {
      const across = Math.abs(z - p[2]);
      return Math.hypot(x - p[0], Math.min(across, DEEP - across)) > far;
    });

  // ── Gates, and the enzymes that build the wall ────────────────────────────
  // What the film follows is near the middle of the picture, clear of the name tags.
  // They stand at the front, where the cut shows them.
  const front = DEEP / 2 - 1.5;
  const gateAt = (middle: number): V3 => [middle + (middle < 0 ? 9 : -6), OUTER, front];
  for (const [x, z] of [
    [-9, -8],
    [-23, front],
    [25, -8],
  ] as const) {
    builder.add('ompf', [x - MIDDLE, OUTER, z], spin(), { membrane: true });
  }
  for (const middle of [-MIDDLE, MIDDLE]) {
    builder.add('ompf', gateAt(middle), STILL, { membrane: true });
  }
  /** The middle of one of its three barrels, the one that is in front. */
  const pore: V3 = [0.1, 0, 2.2];

  const site = structures.wallBuilder!.marks.drug as V3;
  const toFront = about(UP, Math.atan2(site[2], site[0]) - Math.PI / 2);
  const builderAt: V3 = [14, INNER, 6];
  for (const middle of [-MIDDLE, MIDDLE]) {
    const turn = middle < 0 ? toFront : spin();
    const [x, z] = middle < 0 ? [builderAt[0], builderAt[2]] : [4, -3];
    builder.add('wallBuilder', [x + middle, INNER, z], turn, { membrane: true });
  }
  builder.add('wallBuilder', [-14 - MIDDLE, INNER, -7], spin(), { membrane: true });

  // ── Ribosomes, with the half that the second drug jams in front ───────────
  const ribosome = structures.ribosome70!;
  const small = by(ribosomeExit(ribosome), -1);
  const ribosomeTurn = between(small, [0.25, 0.25, 0.94]);
  const ribosomeAt: V3 = [13 - MIDDLE, INNER - SURFACE - 13, -1];
  builder.add('ribosome70', ribosomeAt, ribosomeTurn);
  builder.add('ribosome70', [8 + MIDDLE, INNER - SURFACE - 13, -2], after(spin(), ribosomeTurn));

  // ── Membranes, coat and net ───────────────────────────────────────────────
  builder.addShape('lipid', lipidBeads(0.5));
  const skin = function* (middle: number, y: number, far: number): Generator<Spot> {
    const isFree = isBesidePumps(far);
    for (const [x, z] of spread(WIDE, DEEP, 0.95, random)) {
      if (isFree(x + middle, z)) yield { at: [x + middle, y, z], normal: UP };
    }
  };
  for (const middle of [-MIDDLE, MIDDLE]) {
    addLipids(builder, skin(middle, OUTER, 2.9));
    addLipids(builder, skin(middle, INNER, 5.2));
  }
  const coat = function* (): Generator<[number, number]> {
    const isFree = isBesidePumps(3);
    for (const middle of [-MIDDLE, MIDDLE]) {
      for (const [x, z] of spread(WIDE, DEEP, 4.2, random)) {
        if (isFree(x + middle, z)) yield [x + middle, z];
      }
    }
  };
  addSugarCoat(builder, OUTER, coat());
  for (const [k, middle] of [-MIDDLE, MIDDLE].entries()) {
    const net: Beads = [];
    addSheet(net, random, {
      middle,
      wide: WIDE,
      deep: DEEP,
      strands: 8,
      heightOf: (x, z) => NET + 0.8 * Math.sin(x / 9 + z * 0.3) + 0.5 * Math.cos(z * 0.5),
      isFree: isBesidePumps(4.6),
    });
    builder.addOwn('wall', `net${k}`, net, { tremble: 0.15 });
  }

  // ── The film ──────────────────────────────────────────────────────────────
  const sways = Array.from({ length: 5 }, () => wobble(random, 0.45));
  const tumble = (t: number, turns: number): Q => about([0.3, 0.9, 0.3], 2 * Math.PI * turns * t);
  /** It sways while it is free, and is still where it is held. */
  const swaying = (k: number, t: number, pose: Pose, free: number): Pose => ({
    ...pose,
    at: plus(pose.at, by(sways[k]!(t), free)),
  });
  const gate = (middle: number, y: number): V3 =>
    plus(plus(gateAt(middle), pore), [0, y - OUTER, 0]);
  /** From outside through the porin. Small and large at the ends, so that nothing jumps. */
  const comesIn = (middle: number, from: number, aside: number) =>
    [
      [from, { at: gate(middle, OUTER + 25), size: 0 }],
      [from + 0.02, { at: plus(gate(middle, OUTER + 24), [aside, 0, 3]), size: LARGE }],
      [from + 0.12, { at: gate(middle, OUTER + 6), size: LARGE }],
      [from + 0.19, { at: gate(middle, OUTER - 4.5), size: LARGE }],
    ] as const;

  // The penicillin on the left finds the enzyme that ties the wall, and stays.
  const siteAt = plus(plus(builderAt, [-MIDDLE, 0, 0]), plus(turned(toFront, site), [0, 0, 1.1]));
  const jams = (t: number): Pose =>
    swaying(
      0,
      t,
      {
        ...onTheWay(
          [
            ...comesIn(-MIDDLE, 0, -5),
            [0.33, { at: siteAt, size: LARGE }],
            [0.96, { at: siteAt, size: LARGE }],
            [0.985, { at: siteAt, size: 0 }],
          ],
          t,
        ),
        turn: tumble(Math.min(t, 0.33), 5),
      },
      1 - during(t, 0.26, 0.33),
    );

  // On the right a loose enzyme meets it on the way.
  const pocket = structures.lactamase!.marks.drug as V3;
  const cutterTurn = between(pocket, [0.15, 0.35, 0.92]);
  const meetAt: V3 = [MIDDLE - 3, OUTER - 11.5, 9.5];
  const cutterAt = (t: number): V3 => {
    const near = during(t, 0.1, 0.27) * (1 - during(t, 0.44, 0.7));
    return plus(plus(meetAt, by([9, -5.5, -3], 1 - near)), by(sways[1]!(t), 1 - 0.85 * near));
  };
  const heldAt = (t: number): V3 =>
    plus(cutterAt(t), turned(cutterTurn, by(pocket, 1 + 1.4 / Math.hypot(...pocket))));
  const meets = (t: number): Pose => {
    const free = onTheWay(
      [
        ...comesIn(MIDDLE, 0, 5),
        [0.28, { at: heldAt(0.28), size: LARGE }],
        [1, { at: heldAt(0.28), size: LARGE }],
      ],
      t,
    );
    const held = during(t, 0.24, 0.28);
    return {
      at: plus(by(plus(free.at, by(sways[2]!(t), 0.6)), 1 - held), by(heldAt(t), held)),
      size: free.size!,
      turn: tumble(Math.min(t, 0.28), 5),
    };
  };
  const drifts = (t: number): Pose => {
    const away = during(t, 0.38, 0.62);
    return {
      at: plus(by(heldAt(t), 1 - away), by([MIDDLE + 14, NET + 6, 12], away)),
      size: LARGE * (1 - during(t, 0.6, 0.64)),
      turn: tumble(t, 3),
    };
  };

  // The second drug on the left goes on to a ribosome.
  const own = structures.minocycline!;
  const jamAt = restOn(
    own,
    [0, 0, 0, 1],
    plus(ribosomeAt, [3, 3, 40]),
    [0, 0, -1],
    ballsAt(ribosome, ribosomeAt, ribosomeTurn),
    0.4,
  );
  const gone = { at: gate(-MIDDLE, OUTER + 25), size: 0 };
  const SECOND = 0.42;
  const reaches = (t: number): Pose =>
    swaying(
      3,
      t,
      {
        ...onTheWay(
          [
            [0, gone],
            ...comesIn(-MIDDLE, SECOND, -5),
            [0.69, { at: [-MIDDLE + 11, INNER + 4, 11], size: LARGE }],
            [0.76, { at: [-MIDDLE + 13, INNER - 5, 14], size: LARGE }],
            [0.82, { at: jamAt, size: LARGE }],
            [0.975, { at: jamAt, size: LARGE }],
            [0.995, { at: jamAt, size: 0 }],
          ],
          t,
        ),
        turn: tumble(Math.min(t, 0.82), 6),
      },
      1 - during(t, 0.76, 0.82),
    );

  // On the right the pump takes it up from the side, and pushes it out at the top.
  const inPump = (p: V3): V3 => plus(heroPump, p);
  const grip = turned(facing, pump.marks.drug as V3);
  const top = (pump.marks.ends as readonly number[])[1]!;
  const thrown = (t: number): Pose =>
    swaying(
      4,
      t,
      {
        ...onTheWay(
          [
            [0, { ...gone, at: gate(MIDDLE, OUTER + 25) }],
            ...comesIn(MIDDLE, SECOND, 5),
            [0.71, { at: inPump([7.5, 4.4, 1]), size: LARGE }],
            [0.76, { at: inPump([grip[0], grip[1], 1]), size: LARGE }],
            [0.81, { at: inPump([grip[0], grip[1], 1]), size: LARGE }],
            [0.86, { at: inPump([0, 12, 1]), size: LARGE }],
            [0.925, { at: inPump([0, top, 1]), size: LARGE }],
            [0.975, { at: inPump([4, top + 8, 1]), size: LARGE }],
            [0.995, { at: inPump([5, top + 9, 1]), size: 0 }],
          ],
          t,
        ),
        turn: tumble(t, 6),
      },
      1 - during(t, 0.68, 0.74),
    );

  const hidden = (pose: Pose): Pose => ({ ...pose, size: 0 });
  builder.act('ampicillin', (t) => [jams(t), t < CUT ? meets(t) : hidden(meets(t))]);
  builder.act('cutAmpicillin', (t) => [t < CUT ? hidden(drifts(t)) : drifts(t)]);
  builder.act('minocycline', (t) => [reaches(t), thrown(t)]);
  builder.act('lactamase', (t) => [{ at: cutterAt(t), turn: cutterTurn }]);

  // What name tags point to.
  const seen = (pose: Pose): V3 | null => ((pose.size ?? 1) > 0.5 ? pose.at : null);
  builder.point('drugLeft', (t) => seen(jams(t)));
  builder.point('drugRight', (t) => (t < CUT ? seen(meets(t)) : seen(drifts(t))));
  builder.point('secondLeft', (t) => seen(reaches(t)));
  builder.point('secondRight', (t) => seen(thrown(t)));
  builder.point('cutter', (t) => plus(cutterAt(t), [2, 0, 0]));
  builder.point('wallBuilder', () => plus(siteAt, [1.5, -3, 0]));
  builder.point('ribosome', () => plus(ribosomeAt, [-9, -3, 6]));
  builder.point('pump', () => inPump([-3, 9, 0]));
  builder.point('gates', () => plus(gateAt(-MIDDLE), [-1.4, 0.8, 3.6]));

  // ── What swims ────────────────────────────────────────────────────────────
  const half =
    (middle: number): Room =>
    (x) =>
      WIDE / 2 - Math.abs(x - middle);
  const left = half(-MIDDLE);
  const right = half(MIDDLE);
  const both: Room = (x, y, z) => Math.max(left(x, y, z), right(x, y, z));
  const either =
    (a: Room, b: Room): Room =>
    (x, y, z) =>
      Math.max(a(x, y, z), b(x, y, z));
  const under =
    (side: Room): Room =>
    (x, y, z) =>
      Math.min(side(x, y, z), INNER - SURFACE - y);
  const amid =
    (side: Room): Room =>
    (x, y, z) =>
      Math.min(
        side(x, y, z),
        OUTER - SURFACE - y,
        y - INNER - SURFACE,
        // Nothing swims into the open pump.
        Math.hypot(x - heroPump[0], z - heroPump[2]) - 7,
      );
  const over: Room = (x, y, z) => Math.min(both(x, y, z), y - OUTER - SURFACE);
  return builder.finish([
    inBacterium(under(both), false),
    { room: amid(both), usual: 0.025, known: [], rest: [['mbp', 1]], stays: true },
    { room: amid(right), usual: 0, known: [['lactamase', 110_000]], rest: [], stays: true },
    {
      room: either(over, amid(left)),
      usual: 0,
      known: [['ampicillin', 230_000]],
      rest: [],
      stays: true,
    },
    { room: amid(right), usual: 0, known: [['cutAmpicillin', 230_000]], rest: [], stays: true },
    {
      room: either(either(over, amid(left)), under(left)),
      usual: 0,
      known: [['minocycline', 170_000]],
      rest: [],
      stays: true,
    },
  ]);
}
