import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { curveThrough, doubleHelix, wayAt } from './curves';
import { during, type Pose } from './film';
import { about, after, by, cross, dot, minus, plus, type Q, toAxes, unit, type V3 } from './turns';

/**
 * Where ribosomes are made: one gene winds through the picture, and many machines read it one
 * behind the other. The RNA that hangs from them is longer the farther they are.
 *
 * All that happens depends only on how far along the gene it is, and on whether the RNA hangs up or
 * down. In one loop each machine moves on to the place of the next but one, so there is no seam.
 */

const SIZE = [410, 262, 176] as const;
const [WIDE] = SIZE;
const UP: V3 = [0, 1, 0];

/** From one machine to the next. */
const GAP = 25;
/** In these films a size of 0 would stop things from moving, so what is hidden is only tiny. */
const HIDDEN = 1e-4;

/** The gene lies in two rows. Where one has long RNA below it, the other has short RNA above. */
const ROWS: readonly V3[] = [
  [-WIDE / 2 - 30, 62, 28],
  [-WIDE / 2 + 6, 66, 32],
  [-110, 74, 38],
  [-30, 58, 32],
  [34, 68, 38],
  [84, 56, 34],
  [112, 30, 30],
  [114, -6, 34],
  [92, -36, 40],
  [46, -46, 36],
  [-10, -32, 40],
  [-66, -42, 34],
  [-120, -28, 40],
  [-WIDE / 2 + 6, -38, 34],
  [-WIDE / 2 - 30, -40, 30],
];
const STEP = 0.5;
const BEGIN = 44;

/** How far the RNA hangs out, and how much of that is cut off. */
const reachOf = (s: number) => 2 + 0.094 * s;
/** Between two balls of the RNA, along the way it hangs. */
const FINE = 0.34;

export function factory(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [false, false, false], seed);
  const { random } = builder;

  // ── The gene ──────────────────────────────────────────────────────────────
  const curve = curveThrough(ROWS, STEP);
  builder.addOwn('dna', 'gene', doubleHelix(ROWS), { joined: true });
  // A frame that is carried along it without twisting.
  const sides: V3[] = [];
  let side: V3 = UP;
  curve.forEach((_, i) => {
    const way = wayAt(curve, i);
    side = unit(minus(side, by(way, dot(side, way))));
    sides.push(side);
  });
  const LONG = (curve.length - 1) * STEP - BEGIN - 44;
  const MANY = Math.floor(LONG / GAP);
  const END = MANY * GAP;
  /** Where the first part is cut off: at the bend. */
  const CUT = (2 * Math.round((0.235 * END) / GAP) + 1.1) * GAP;
  const LET_GO = 4 * GAP;

  interface Spot {
    readonly at: V3;
    readonly way: V3;
    /** The way in which the RNA hangs out. */
    readonly out: V3;
  }
  const spotAt = (s: number, k: number): Spot => {
    const i = Math.min(curve.length - 1, Math.max(0, Math.round((BEGIN + s) / STEP)));
    const x = Math.min(curve.length - 1.001, Math.max(0, (BEGIN + s) / STEP));
    const n = Math.floor(x);
    const at = plus(by(curve[n]!, 1 - (x - n)), by(curve[n + 1]!, x - n));
    const way = wayAt(curve, i);
    // One up, the next one down, and none quite like its neighbours.
    const angle = (k % 2) * Math.PI + 0.62 * Math.sin((1.35 * s) / GAP + 1.9 * (k % 2));
    const out = plus(by(sides[i]!, Math.cos(angle)), by(cross(way, sides[i]!), Math.sin(angle)));
    return { at, way, out };
  };

  // ── The RNA, counted from the end that was made first ─────────────────────
  const BALLS = Math.ceil(reachOf(END) / FINE);
  let [drift, slip]: [number, number] = [0, 0];
  const crumple = Array.from({ length: BALLS }, () => {
    drift = 0.92 * drift + 1.7 * (random() - 0.5);
    slip = 0.92 * slip + 1.7 * (random() - 0.5);
    const angle = 6.283 * random();
    const far = 3.3 * Math.sqrt(random());
    return [drift + far * Math.cos(angle), slip + far * Math.sin(angle)] as const;
  });
  const HANGS = 5;
  /** Where the RNA is that is `far` from its machine. It lags behind a little. */
  const along = ({ at, way, out }: Spot, far: number): V3 =>
    plus(plus(at, by(out, HANGS + far)), by(way, -0.0055 * far * far));
  /** The balls before this one go away with the first part. */
  const CUT_BALL = Math.floor((reachOf(CUT) - 11) / FINE);
  /** After it is cut off or done, how it swims away. */
  const away = (spot: Spot, late: number): V3 => {
    const u = late / LET_GO;
    return plus(by(spot.out, 26 * u * (0.4 + 0.6 * u)), plus(by(spot.way, -9 * u), [0, 0, 7 * u]));
  };
  const fades = (late: number) => 1 - during(late / LET_GO, 0.72, 1);

  /** How far the ones are that are still there after they are done. */
  const LINE = MANY + 5;
  const placesOf = (t: number) => Array.from({ length: LINE }, (_, k) => (k + 2 * t) * GAP);
  const loop = { moments: 48, endless: true } as const;
  const shown = (size: number) => Math.max(HIDDEN, size);

  builder.addShape('letter', [[0, 0, 0, 1.05, 0]]);
  builder.act(
    'preRna',
    (t) =>
      placesOf(t).flatMap((s, k) => {
        // What is done stays as it was when it was let go.
        const held = Math.min(s, END);
        const spot = spotAt(held, k);
        const late = Math.max(0, s - END);
        const gone = Math.max(0, s - CUT);
        const cutSpot = gone ? spotAt(Math.min(s, CUT + LET_GO), k) : spot;
        return crumple.map(([a, b], j): Pose => {
          const first = j < CUT_BALL;
          const loose = first ? Math.min(gone, LET_GO) : late;
          // The first part no longer gets farther from the machine by growing.
          const far = reachOf(first ? Math.min(held, CUT) : held) - j * FINE;
          const from = first ? cutSpot : spot;
          if (far <= 0) return { at: from.at, size: HIDDEN };
          const loosely = Math.min(1, far / 5);
          const base = along(from, far);
          const at = plus(
            plus(base, loose ? away(from, loose) : [0, 0, 0]),
            plus(by(from.way, a * loosely), by(cross(from.way, from.out), b * loosely)),
          );
          return { at, size: shown(Math.min(1, far) * (loose ? fades(loose) : 1)) };
        });
      }),
    { ...loop, shape: 'letter', joined: true },
  );

  // ── The machines, one behind the other ────────────────────────────────────
  const standing = ({ way, out }: Spot): Q => toAxes(way, out);
  const machineAt = (s: number, k: number): Pose => {
    const spot = spotAt(Math.min(s, END + 12), k);
    const size = during(s, -4, 12) * (1 - during(s, END, END + 30));
    return { at: spot.at, turn: standing(spot), size: shown(size) };
  };
  builder.act('polymerase1', (t) => placesOf(t).map(machineAt), loop);

  // ── What the ends of the RNA are folded into ──────────────────────────────
  const tumble = about(unit([0.4, 0.8, 0.3]), 1.1);
  const smallAt = (s: number, k: number): Pose => {
    const loose = Math.max(0, s - CUT);
    const spot = spotAt(Math.min(s, CUT + LET_GO), k);
    const size =
      (0.32 + 0.68 * during(s, 0.14 * END, 0.4 * END)) * during(s, 0.09 * END, 0.16 * END);
    const at = along(spot, reachOf(Math.min(s, CUT)) + 7);
    return {
      at: plus(at, away(spot, Math.min(loose, LET_GO))),
      turn: after(standing(spot), after(tumble, about(UP, (0.9 * loose) / LET_GO))),
      size: shown(size * fades(loose)),
    };
  };
  builder.act('processome', (t) => placesOf(t).map(smallAt), loop);
  const largeAt = (s: number, k: number): Pose => {
    const loose = Math.max(0, s - END);
    const spot = spotAt(Math.min(s, END), k);
    const size =
      (0.35 + 0.65 * during(s, CUT + 2 * GAP, 0.92 * END)) * during(s, CUT + GAP, CUT + 3 * GAP);
    const at = along(spot, reachOf(Math.min(s, END)) - CUT_BALL * FINE + 6);
    return {
      at: plus(at, away(spot, Math.min(loose, LET_GO))),
      turn: after(standing(spot), after(tumble, about(UP, 2 + (0.9 * loose) / LET_GO))),
      size: shown(size * fades(loose)),
    };
  };
  builder.act('preLarge', (t) => placesOf(t).map(largeAt), loop);
  /** These sit on the RNA at some of its letters, and go with them. */
  const marked = [0.17, 0.52, 0.76].map((u) => Math.floor(u * BALLS));
  const markerAt = (s: number, k: number, j: number): Pose => {
    const held = Math.min(s, END);
    const spot = spotAt(held, k);
    const far = reachOf(held) - j * FINE;
    if (j < CUT_BALL && s > CUT) return { at: along(spot, 9), size: HIDDEN };
    const at = along(spot, Math.max(0, far));
    const turn = after(standing(spot), about([1, 0, 0], j));
    return {
      at: plus(plus(at, by(cross(spot.way, spot.out), j % 2 ? 5 : -5)), away(spot, s - held)),
      turn,
      size: shown(
        during(far, 3, 7) *
          (j < CUT_BALL ? 1 - during(s, CUT - GAP, CUT) : 1) *
          fades(Math.max(0, s - END)),
      ),
    };
  };
  builder.act(
    'marker',
    (t) => placesOf(t).flatMap((s, k) => marked.map((j) => markerAt(s, k, j))),
    loop,
  );

  // ── What name tags point to ───────────────────────────────────────────────
  const hero = (nth: number) => (t: number) => (nth + 2 * t) * GAP;
  builder.point('gene', () => [-WIDE / 2 + 22, 69, 34]);
  builder.point('machine', (t) => plus(machineAt(hero(6)(t), 6).at, [0, 0, 7]));
  const last = Math.floor(0.8 * MANY);
  const late = hero(last);
  builder.point('thread', (t) => along(spotAt(late(t), last), 6));
  const next = last - 3;
  builder.point('marker', (t) => markerAt(hero(next)(t), next, marked[1]!).at);
  // The one that is cut off at the right time.
  const cut = Math.round(CUT / GAP - 1.1);
  builder.point('small', (t) => smallAt(hero(cut)(t), cut).at);
  builder.point('large', (t) => plus(largeAt(late(t), last).at, [0, 0, 6]));

  // ── What swims around ─────────────────────────────────────────────────────
  // Only behind the gene, so that nothing hides it.
  const free: Room = (_x, _y, z) => -10 - z;
  return builder.finish([
    {
      room: free,
      usual: 0.085,
      known: [],
      rest: [
        ['preLarge', 0.62],
        ['preSmall', 0.3],
        ['aldolase', 0.05],
      ],
    },
  ]);
}
