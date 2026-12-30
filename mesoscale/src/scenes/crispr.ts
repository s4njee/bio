import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { inBacterium } from './places';
import { CRISPR_STEPS } from './crispr-steps';
import { curveThrough, doubleHelix } from './curves';
import { cordThrough, during, mixed, mixedTurn, onTheWay, type Pose, wobble } from './film';
import {
  about,
  after,
  by,
  cross,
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
 * Cas9 finds one place on the DNA of a virus, and cuts it.
 *
 * Letters of the DNA are counted from where the target begins: 1 to 20 are the target, −2 to 0 the
 * password beside it. Below that the DNA goes off to the right, and above 20 to the left. How the
 * strands lie in the protein comes from the entries. The rest is a double helix along a curve.
 */

const SIZE = [116, 78, 72] as const;
const RISE = 0.34;
const TWIST = (34.3 * Math.PI) / 180;
const WIDE = 0.92;
/** Letters at each end, more than the picture shows. */
const LEFT = 190;
const RIGHT = 170;
const TARGET = 20;
/** Both strands are cut after so many letters of the target. */
const CUT = 3;
/** The entries give the middle of each nucleotide. Its backbone is farther out. */
const OUT = 1.4;

type Letters = ReadonlyMap<number, V3>;

/** Cas9 with some of the DNA in it, in the frame of the shapes. */
interface State {
  readonly shape: string;
  readonly paired: number;
  readonly guide: Letters;
  readonly target: Letters;
  readonly other: Letters;
}

/** Where the double helix begins again on the left: its axis, and the turn of its first letter. */
interface Arm {
  readonly at: V3;
  readonly way: V3;
  readonly side: V3;
  readonly paired: number;
}

const SHAPES = ['cas9Bent', 'cas9Three', 'cas9Ten', 'cas9Checked', 'cas9Cut'] as const;

const mean = (list: readonly V3[]): V3 => by(list.reduce(plus, [0, 0, 0]), 1 / list.length);
const inverse = ([x, y, z, w]: Q): Q => [-x, -y, -z, w];
const across = (v: V3, way: V3): V3 => unit(minus(v, by(way, dot(v, way))));

export function crispr(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;
  const [, S1, S2, S3, S4] = CRISPR_STEPS;

  // ── What the entries say ──────────────────────────────────────────────────
  const lettersOf = (shape: string, id: string): Letters => {
    const all = structures[shape]!.marks[id] as readonly number[];
    return new Map(
      Array.from({ length: all.length / 4 }, (_, i) => [
        all[4 * i]!,
        [all[4 * i + 1]!, all[4 * i + 2]!, all[4 * i + 3]!],
      ]),
    );
  };
  const stateOf = (shape: string): State => {
    const paired = structures[shape]!.marks.paired as number;
    const [guide, target, other] = ['guide', 'target', 'other'].map(
      (id) => new Map(lettersOf(shape, id)),
    ) as [Map<number, V3>, Map<number, V3>, Map<number, V3>];
    for (const [n, at] of target) {
      const mates = n > 0 && n <= paired ? guide : other;
      const mate = mates.get(n);
      if (!mate) continue;
      const middle = mixed(at, mate, 0.5);
      target.set(n, plus(middle, by(minus(at, middle), OUT)));
      mates.set(n, plus(middle, by(minus(mate, middle), OUT)));
    }
    return { shape, paired, guide, target, other };
  };
  const states = SHAPES.map(stateOf);
  const last = states.at(-1)!;
  const middleOf = ({ target, guide, other, paired }: State, n: number): V3 =>
    mixed(target.get(n)!, (n > 0 && n <= paired ? guide : other).get(n)!, 0.5);
  /** The axis of a helix through some of its pairs, seen from `from`, and the first letter on it. */
  const axisOf = (state: State, from: number, to: number, paired: number): Arm => {
    const list = Array.from({ length: to - from + 1 }, (_, i) => middleOf(state, from + i));
    const half = Math.floor(list.length / 2);
    const way = unit(minus(mean(list.slice(-half)), mean(list.slice(0, half))));
    const centre = mean(list);
    const first = paired + 1;
    const at = plus(centre, by(way, (first - (from + to) / 2) * RISE));
    // Letters farther on are turned back, and all of them have a say.
    const side = mean(
      list.map((_, i): V3 => {
        const n = from + i;
        return turned(
          about(way, (first - n) * TWIST),
          across(minus(state.target.get(n)!, centre), way),
        );
      }),
    );
    return { at, way, side: across(side, way), paired };
  };
  const [bent, three, ten, checked] = states as [State, State, State, State, State];
  const password = axisOf(last, -9, 0, 0);
  const arms: readonly Arm[] = [
    axisOf(bent, 1, 12, 0),
    axisOf(three, 4, 16, 3),
    axisOf(ten, 11, 19, 10),
    axisOf(checked, 9, 18, 18),
    axisOf(last, 11, 20, 20),
  ];

  // ── Where it all is ───────────────────────────────────────────────────────
  const HERO: V3 = [3, 1, 4];
  const LAY = about([0, 1, 0], -0.25);
  const place = (p: V3): V3 => plus(HERO, turned(LAY, p));
  const laid = (arm: Arm): Arm => ({
    at: place(arm.at),
    way: turned(LAY, arm.way),
    side: turned(LAY, arm.side),
    paired: arm.paired,
  });

  // The strand that is not read lies beyond the one that is, by this much of a turn.
  const FAR = 2.55;

  /** The way to the right, from the last letter before the target. */
  const start = laid(password);
  const back = by(start.way, -1);
  const rightCurve = curveThrough(
    [
      start.at,
      plus(start.at, by(back, 5)),
      plus(start.at, by(back, 10)),
      [24, 5, 3],
      [38, -3, 0],
      [54, 6, -2],
      [72, 2, 0],
    ],
    RISE,
  );
  const LEFT_WAY: readonly V3[] = [
    [-24, 7, 2],
    [-38, -2, 0],
    [-54, 6, -3],
    [-76, 0, 0],
  ];
  const leftCurve = (arm: Arm): readonly V3[] =>
    curveThrough(
      [arm.at, plus(arm.at, by(arm.way, 3)), plus(arm.at, by(arm.way, 6)), ...LEFT_WAY],
      RISE,
    );

  // ── Stops at wrong places ─────────────────────────────────────────────────
  /** Each is at a letter, where the DNA is bent for a moment. */
  interface Stop {
    readonly n: number;
    readonly from: number;
    readonly to: number;
  }
  const STOPS: readonly Stop[] = [
    { n: -36, from: 0.08, to: 0.105 },
    { n: -20, from: 0.185, to: 0.21 },
    { n: 40, from: 0.3, to: 0.325 },
  ];
  const holds = ({ from, to }: Stop, t: number) =>
    during(t, from - 0.012, from) * (1 - during(t, to, to + 0.012));
  // In the bent entry, the two arms of the DNA as they leave the protein.
  const [toPassword, toRest] = [by(axisOf(bent, -9, 0, 0).way, -1), arms[0]!.way];
  const [along, inside] = [
    unit(minus(toPassword, toRest)),
    across(plus(toPassword, toRest), unit(minus(toPassword, toRest))),
  ];
  /** How far the DNA is pushed aside at a stop, and how far from there it is back in its way. */
  const [ASIDE, BACK] = [4.6, 10];
  const bend = (off: number) => ASIDE * Math.max(0, 1 - Math.sqrt(off * off + 1.2) / BACK) ** 1.15;

  // ── The film of the hero ──────────────────────────────────────────────────
  const LANDS = S1 + 0.035;
  const CUTS = S3 + 0.055;
  const FREE = S4 + 0.035;
  const GONE = S4 + 0.09;
  /** When the DNA looks as in each of the entries. */
  const KEYS = [LANDS + 0.02, S2 + 0.025, S2 + 0.085, S3 - 0.03, CUTS - 0.015] as const;

  const before: Arm = {
    at: start.at,
    way: start.way,
    side: start.side,
    paired: 0,
  };
  /** The left end after the cut. It has moved away, and its pairs have closed again. */
  const parted: Arm = {
    at: plus(plus(start.at, by(start.way, 1)), [-7, 1.5, 0]),
    way: unit(plus(start.way, [-0.2, 0.25, 0.1])),
    side: start.side,
    paired: CUT,
  };
  const armKeys: readonly (readonly [when: number, arm: Arm])[] = [
    [LANDS - 0.012, before],
    ...KEYS.map((when, i) => [when, laid(arms[i]!)] as const),
    [FREE, laid(arms.at(-1)!)],
    [GONE, parted],
  ];
  const armAt = (t: number): Arm => {
    const next = armKeys.findIndex(([when]) => when > t);
    if (next === 0) return before;
    if (next < 0) return parted;
    const [[from, a], [to, b]] = [armKeys[next - 1]!, armKeys[next]!];
    const u = during(t, from, to);
    const turn = mixedTurn(toAxes(a.side, a.way), toAxes(b.side, b.way), u);
    return {
      at: mixed(a.at, b.at, u),
      way: turned(turn, [0, 1, 0]),
      side: turned(turn, [1, 0, 0]),
      paired: a.paired + (b.paired - a.paired) * u,
    };
  };
  /** Of a letter: 1 when it has found its partner in the guide. */
  const foundAt = (n: number, paired: number) => (n > TARGET ? 0 : during(paired, n - 1, n - 0.2));
  /** A letter of the target or the guide where it is paired, between the entries. */
  const hybrid = (kind: 'target' | 'guide', n: number, t: number): V3 => {
    const own = (k: number) =>
      (states.slice(k).find((one) => one.paired >= n) ?? last)[kind].get(n)!;
    const next = KEYS.findIndex((when) => when > t);
    if (next === 0) return place(own(0));
    if (next < 0) return place(own(KEYS.length - 1));
    return place(mixed(own(next - 1), own(next), during(t, KEYS[next - 1]!, KEYS[next]!)));
  };

  interface Moment {
    readonly one: (n: number) => V3;
    readonly two: (n: number) => V3;
    readonly middle: (n: number) => V3;
    readonly arm: Arm;
  }
  /** Carries a side along a curve without twisting. */
  const sidesOf = (curve: readonly V3[], first: V3) => {
    let side = first;
    return curve.map((at, i) => {
      const way = unit(
        minus(curve[Math.min(curve.length - 1, i + 1)]!, curve[Math.max(0, i - 1)]!),
      );
      side = across(side, way);
      return { at, way, side };
    });
  };
  const onHelix = ({ at, way, side }: { at: V3; way: V3; side: V3 }, angle: number): V3 =>
    plus(at, plus(by(side, WIDE * Math.cos(angle)), by(cross(way, side), WIDE * Math.sin(angle))));
  const right = sidesOf(rightCurve, start.side);
  /** Where a stop pushes the DNA to: away from the inside of its bend. */
  const pushOf = (way: V3): V3 => by(across(turned(LAY, inside), way), -1);
  const pushed = (p: V3, n: number, t: number, way: V3): V3 =>
    STOPS.reduce((sum, stop) => {
      const h = holds(stop, t);
      if (!h || Math.sign(stop.n) !== Math.sign(n)) return sum;
      return plus(sum, by(pushOf(way), h * bend((n - stop.n) * RISE)));
    }, p);

  const momentOf = (t: number): Moment => {
    const arm = armAt(t);
    const left = sidesOf(leftCurve(arm), arm.side);
    const helix = (n: number, far: number): V3 => {
      if (n <= 0) {
        // Letter 0 is at the beginning of the curve to the right.
        const spot = right[Math.min(right.length - 1, 1 - n)]!;
        const p = onHelix({ ...spot, way: by(spot.way, -1) }, (n - 1) * TWIST + far);
        return pushed(p, n, t, spot.way);
      }
      const x = Math.max(0, n - arm.paired - 1);
      const k = Math.min(left.length - 2, Math.floor(x));
      const [a, b] = [left[k]!, left[k + 1]!];
      const spot = { ...a, at: mixed(a.at, b.at, x - k) };
      return pushed(onHelix(spot, (n - arm.paired - 1) * TWIST + far), n, t, spot.way);
    };
    // The strand that is not read makes a loop around what is paired.
    const loopEnd = Math.ceil(arm.paired) + 1;
    const loop =
      arm.paired > 0
        ? cordThrough(
            [
              helix(0, FAR),
              place(last.other.get(1)!),
              place(last.other.get(CUT)!),
              place([-3.1, -3.4, 0.9]),
              plus(helix(loopEnd, FAR), [0, -0.9, 0.5]),
              helix(loopEnd, FAR),
            ],
            60,
          )
        : [];
    const cutOff = during(t, FREE, GONE);
    const one = (n: number): V3 => {
      const w = foundAt(n, arm.paired);
      if (n > 0 && n <= CUT && cutOff > 0) {
        return mixed(hybrid('target', n, t), helixRight(n, 0), cutOff);
      }
      if (n < 1 || !w) return helix(n, 0);
      return mixed(helix(n, 0), hybrid('target', n, t), w);
    };
    const looped = (n: number) => loop[Math.min(59, Math.floor((60 * n) / loopEnd))]!;
    const two = (n: number): V3 => {
      const w = foundAt(n, arm.paired);
      if (n > 0 && n <= CUT && cutOff > 0) return mixed(looped(n), helixRight(n, FAR), cutOff);
      if (n < 1 || !w) return helix(n, FAR);
      return mixed(helix(n, FAR), looped(n), w);
    };
    return { one, two, arm, middle: (n) => mixed(one(n), two(n), 0.5) };
  };
  /** The first letters of the target as they lie without Cas9: the helix simply goes on. */
  const helixRight = (n: number, far: number): V3 =>
    onHelix({ ...start, at: plus(start.at, by(start.way, (n - 1) * RISE)) }, (n - 1) * TWIST + far);

  const moments = new Map<number, Moment>();
  const at = (t: number): Moment => {
    let found = moments.get(t);
    if (!found) moments.set(t, (found = momentOf(t)));
    return found;
  };

  // ── The DNA of the virus ──────────────────────────────────────────────────
  /** It comes in from the right at the beginning, and is eaten from its cut ends at the end. */
  const there = (n: number, t: number): number => {
    const comes = during(
      t,
      0.045 * ((n + RIGHT) / (LEFT + RIGHT)),
      0.012 + 0.045 * ((n + RIGHT) / (LEFT + RIGHT)),
    );
    const off = n > CUT ? n - CUT : CUT + 1 - n;
    const eaten = 0.9 + (0.075 * off) / LEFT;
    return comes * (1 - during(t, eaten, eaten + 0.012));
  };
  const letters = Array.from({ length: LEFT + RIGHT }, (_, i) => i - RIGHT);
  const opens = (n: number) => STOPS.some((stop) => n > stop.n - 3 && n <= stop.n);
  const isPassword = (n: number) => (n > -3 && n < 1) || opens(n);
  const ball = (id: string, radius: number, part: number) =>
    builder.addShape(id, [[0, 0, 0, radius, part]]);
  ball('virusOne', 0.42, 0);
  ball('virusTwo', 0.42, 1);
  ball('virusRung', 0.5, 2);
  ball('virusPassword', 0.56, 3);
  const strand = (shape: string, own: readonly number[], which: 'one' | 'two', again = true) =>
    builder.act('virusDna', (t) => own.map((n) => ({ at: at(t)[which](n), size: there(n, t) })), {
      shape,
      joined: true,
      again,
    });
  // All of it is one molecule, so only one ball is counted.
  strand('virusOne', letters.slice(0, 1), 'one', false);
  strand('virusOne', letters.slice(1), 'one');
  strand(
    'virusTwo',
    letters.filter((n) => !isPassword(n)),
    'two',
  );
  strand('virusPassword', letters.filter(isPassword), 'two');
  builder.act(
    'virusDna',
    (t) =>
      letters.map((n) => {
        const { middle, arm } = at(t);
        const w = n > 0 ? foundAt(n, arm.paired) : 0;
        return { at: middle(n), size: there(n, t) * (1 - w) };
      }),
    { shape: 'virusRung', joined: true, again: true },
  );

  // ── Cas9 ──────────────────────────────────────────────────────────────────
  /** Cas9 as it sits at a stop: its own bend laid onto that of the DNA. */
  const seatOf = ({ n }: Stop): Pose => {
    const rest = at(0.06);
    const [a, b] = [rest.middle(n - 5), rest.middle(n + 5)];
    const way = unit(minus(a, b));
    const push = pushOf(way);
    const turn = after(toAxes(way, by(push, -1)), inverse(toAxes(along, inside)));
    const centre = mean(Array.from({ length: 11 }, (_, i) => rest.middle(n - 5 + i)));
    return { at: plus(centre, by(push, bend(0))), turn };
  };
  const seats = STOPS.map(seatOf);
  const seat: Pose = { at: HERO, turn: LAY };
  const near = (pose: Pose, off: V3, axis: V3, angle: number): Pose => ({
    at: plus(pose.at, off),
    turn: after(about(axis, angle), pose.turn!),
  });
  const BEGIN: Pose = { at: [30, 24, -2], turn: after(about([0.3, 1, 0.2], 1.4), LAY) };
  const path = STOPS.flatMap((stop, i): [number, Pose][] => {
    const own = seats[i]!;
    return [
      [stop.from - 0.03, near(own, [0, i === 1 ? -7 : 7, 1], [0.4, 0.2, 1], 0.6)],
      [stop.from - 0.004, own],
      [stop.to + 0.004, own],
      [stop.to + 0.026, near(own, [i === 1 ? 5 : -5, i === 1 ? -7 : 7, 1], [1, 0.3, 0.2], 0.7)],
    ];
  });
  const LEAVES = FREE + 0.01;
  const wayOf: readonly (readonly [number, Pose])[] = [
    [0, BEGIN],
    ...path,
    [LANDS - 0.004, seat],
    [LEAVES, seat],
    [LEAVES + 0.06, near(seat, [3, 10, 4], [0.2, 0.4, 1], -0.5)],
    [1, BEGIN],
  ];
  const sway = wobble(random, 0.5);
  /** How loose it is: not at all while it holds the DNA. */
  const loose = (t: number) =>
    Math.min(
      ...STOPS.map(
        (stop) =>
          1 -
          during(t, stop.from - 0.03, stop.from - 0.005) *
            (1 - during(t, stop.to + 0.005, stop.to + 0.03)),
      ),
      1 - during(t, LANDS - 0.03, LANDS - 0.005) * (1 - during(t, LEAVES, LEAVES + 0.03)),
    );
  const hero = (t: number): Pose => {
    const { at: p, turn } = onTheWay(wayOf, t);
    return { at: plus(p, by(sway(t), loose(t))), turn: turn! };
  };

  /** Which of the shapes shows, and from when on. */
  const LOOKS: readonly (readonly [from: number, shape: string])[] = [
    [0, 'cas9'],
    ...STOPS.flatMap(({ from, to }): [number, string][] => [
      [from - 0.004, 'cas9Bent'],
      [to + 0.004, 'cas9'],
    ]),
    [LANDS, 'cas9Bent'],
    [KEYS[1] - 0.005, 'cas9Three'],
    [KEYS[2] - 0.01, 'cas9Ten'],
    [KEYS[3] - 0.01, 'cas9Checked'],
    [CUTS - 0.02, 'cas9Cut'],
    [LEAVES, 'cas9'],
  ];
  /** The new shape grows inside the old one, which goes once it is covered. */
  const SWAP = 0.0062;
  const sizeOf = (shape: string, t: number): number =>
    Math.max(
      ...LOOKS.map(([from, own], i) => {
        if (own !== shape) return 0;
        const until = LOOKS[i + 1]?.[0] ?? 2;
        if (t < from || t >= until + SWAP) return 0;
        const grows = i ? 0.86 + 0.14 * during(t, from, from + SWAP) : 1;
        return grows * (1 - 0.14 * during(t, until, until + SWAP));
      }),
    );
  /** The hero has a window: what would hide the guide and its partner is left out. */
  const inWindow = [...last.guide.values(), ...last.target.values(), ...checked.guide.values()];
  const opened = (id: string) => {
    const { beads, parts } = structures[id]!;
    const kept = Array.from(parts, (part, i) => ({
      part,
      at: [beads[4 * i]!, beads[4 * i + 1]!, beads[4 * i + 2]!] as const,
      radius: beads[4 * i + 3]!,
    })).filter(
      ({ part, at: [x, y, z], radius }) =>
        part === 1 ||
        inWindow.every(
          (p) => p[0] > 0.2 || z < p[2] || Math.hypot(x - p[0], y - p[1]) > 0.85 * radius,
        ),
    );
    builder.addShape(
      `${id}Open`,
      kept.map(({ at: p, radius, part }) => [...p, radius, part]),
    );
    return `${id}Open`;
  };
  for (const shape of ['cas9', ...SHAPES]) {
    builder.act('cas9', (t) => [{ ...hero(t), size: sizeOf(shape, t) }], {
      shape: opened(shape),
      again: shape !== 'cas9',
      tremble: 0.05,
    });
  }
  builder.act('guideRna', (t) => [hero(t)], { tremble: 0.05 });

  // The twenty letters that it compares. Without DNA only half of them are seen in the entry.
  const freeGuide = lettersOf('cas9', 'guide');
  const guideEnd = freeGuide.get(10)!;
  const looseGuide = (n: number): V3 =>
    freeGuide.get(n) ??
    plus(guideEnd, [
      -0.5 * (n - 10),
      0.5 * Math.sin(0.9 * (n - 10)) - 0.12 * (n - 10),
      0.1 * (n - 10) + 0.4 * Math.cos(0.9 * (n - 10)) - 0.4,
    ]);
  ball('guideLetter', 0.46, 1);
  const guideLetters = Array.from({ length: TARGET }, (_, i) => i + 1);
  const guideAt = (n: number, t: number): V3 => {
    const { at: p, turn } = hero(t);
    const free = plus(p, turned(turn!, looseGuide(n)));
    const w = t < FREE ? foundAt(n, at(t).arm.paired) : 1 - during(t, FREE - 0.01, LEAVES + 0.005);
    return w ? mixed(free, hybrid('guide', n, t), w) : free;
  };
  builder.act('guideRna', (t) => guideLetters.map((n) => ({ at: guideAt(n, t) })), {
    shape: 'guideLetter',
    joined: true,
    again: true,
  });
  // Rungs between the guide and the strand that it has found.
  builder.act(
    'virusDna',
    (t) =>
      guideLetters.map((n) => {
        const w = t < FREE ? foundAt(n, at(t).arm.paired) : 1 - during(t, FREE, FREE + 0.01);
        return { at: mixed(guideAt(n, t), at(t).one(n), 0.5), size: w };
      }),
    { shape: 'virusRung', joined: true, again: true },
  );

  // ── Behind: the DNA of the bacterium, others that search, and the store ───
  builder.addOwn(
    'dna',
    'ownDna',
    doubleHelix([
      [-64, -16, -17],
      [-40, -25, -21],
      [-14, -17, -16],
      [14, -26, -21],
      [40, -16, -17],
      [64, -23, -20],
    ]),
    { joined: true },
  );
  builder.addOwn(
    'dna',
    'ownDna2',
    doubleHelix([
      [-64, 26, -24],
      [-36, 20, -19],
      [-6, 28, -25],
      [22, 21, -21],
      [64, 30, -26],
    ]),
    { joined: true },
  );
  builder.addShape(
    'guideLoose',
    guideLetters.map((n) => [...looseGuide(n), 0.46, 1]),
  );
  const anyTurn = (): Q =>
    after(about([random() - 0.5, random() - 0.5, random() - 0.5], 6 * random()), LAY);
  const drifting = (home: V3, turn: Q, reach: number) => {
    const [own, spin] = [wobble(random, reach), wobble(random, 0.25)];
    return (t: number): Pose => ({
      at: plus(home, own(t)),
      turn: after(about([1, 0.2, 0.1], spin(t)[0]), turn),
    });
  };
  const OTHERS: readonly V3[] = [
    [-30, -17, -13],
    [38, -11, -14],
    [-12, 25, -15],
  ];
  const others = OTHERS.map((home) => drifting(home, anyTurn(), 1.6));
  for (const [molecule, shape] of [
    ['cas9', 'cas9'],
    ['guideRna', 'guideRna'],
    ['guideRna', 'guideLoose'],
  ] as const) {
    builder.act(molecule, (t) => others.map((one) => one(t)), {
      shape,
      again: shape === 'guideLoose',
      moments: 160,
    });
  }
  const KEEPERS: readonly V3[] = [
    [20, -21, -8],
    [-40, 22, -14],
  ];
  const keepers = KEEPERS.map((home) => drifting(home, anyTurn(), 1.4));
  builder.act('memoryMaker', (t) => keepers.map((one) => one(t)), { moments: 160 });

  // ── What name tags point to ───────────────────────────────────────────────
  const seen = (from: number, to: number, spot: (t: number) => V3) => (t: number) =>
    t >= from && t <= to ? spot(t) : null;
  const inHero = (p: V3) => (t: number) => {
    const { at: q, turn } = hero(t);
    return plus(q, turned(turn!, p));
  };
  builder.point('cas9', inHero([1.6, -2.6, 2.5]));
  builder.point('guide', inHero([2.2, 3.6, 0.5]));
  builder.point(
    'letters',
    seen(S2, FREE, (t) => mixed(guideAt(6, t), guideAt(7, t), 0.5)),
  );
  builder.point(
    'virus',
    seen(0.05, 0.93, (t) => at(t).middle(-52)),
  );
  builder.point(
    'password',
    seen(0.05, S3, (t) => at(t).two(-1)),
  );
  builder.point(
    'loop',
    seen(S2 + 0.05, CUTS + 0.02, (t) => at(t).two(8)),
  );
  const blades = [checked, last].map(({ shape }) => middleOfBlade(structures, shape));
  builder.point(
    'blade',
    seen(S3 - 0.005, S4 + 0.02, (t) =>
      inHero(mixed(blades[0]!, blades[1]!, during(t, CUTS - 0.02, CUTS - 0.01)))(t),
    ),
  );
  builder.point(
    'endLeft',
    seen(FREE, 0.9, (t) => at(t).middle(CUT + 1)),
  );
  builder.point(
    'endRight',
    seen(FREE, 0.9, (t) => at(t).middle(CUT)),
  );
  builder.point('own', () => [-14, -17, -15]);
  builder.point('keeper', (t) => keepers[0]!(t).at);

  // ── The crowd ─────────────────────────────────────────────────────────────
  // Nothing pushes away what acts, so the crowd is kept out of its reach.
  const room: Room = (x, y, z) =>
    Math.min(
      Math.max(-9 - z, Math.hypot(1.15 * y, z) - 21),
      // Behind the place where it happens there is only dark, so that one sees what happens.
      Math.hypot(0.8 * (x - HERO[0] + 2), y - HERO[1], 0.55 * (z - HERO[2])) - 15,
      ...[...OTHERS, ...KEEPERS].map((home) => length(minus([x, y, z], home)) - 9),
    );
  return builder.finish([{ ...inBacterium(room), usual: 0.15 }]);
}

/** The middle of the blade in one of the shapes. */
function middleOfBlade(structures: Structures, shape: string): V3 {
  const { beads, parts } = structures[shape]!;
  const own: V3[] = [];
  parts.forEach((part, i) => {
    if (part === 1) own.push([beads[4 * i]!, beads[4 * i + 1]!, beads[4 * i + 2]!]);
  });
  return mean(own);
}
