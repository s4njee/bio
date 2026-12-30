import { during } from './film';
import { by, plus, type V3 } from './turns';

/**
 * The skin of the cell as it sinks in, closes to a bubble and gets flat again. It is round about an
 * axis, so that a line from the middle outwards says it all: part of a ball, then a soft rim, then
 * flat. A place on it is known by how much skin lies nearer to the middle, which stays the same
 * while the skin flows in from the sides.
 */

/** From the middle of the bubble to the middle of its skin, and how round the rim is. */
export const BALL = 30.7;
const RIM = 12;
/** How far out the skin can move. Beyond it stands still. */
export const REACH = 62;
/** The rim meets itself at this angle, and the bubble is free. */
export const SHUT = Math.PI - Math.asin(RIM / (BALL + RIM));
/** From the flat skin down to the middle of the ball. */
export const depthOf = (angle: number): number => RIM - (BALL + RIM) * Math.cos(angle);
const BUBBLE_AREA = 2 * Math.PI * BALL ** 2 * (1 - Math.cos(SHUT));

/** A place on the skin: how much skin is nearer to the middle, and the angle about the axis. */
export interface Place {
  area: number;
  angle: number;
}

interface Line {
  readonly r: Float64Array;
  readonly y: Float64Array;
  /** Which way is out of the cell. */
  readonly nr: Float64Array;
  readonly ny: Float64Array;
  readonly area: Float64Array;
}

const FINE = 480;
const FAR = 104;

/** `flat` is 1 once the dent that a bubble leaves has gone. */
function lineAt(angle: number, isFree: boolean, flat: number): Line {
  const line: Line = {
    r: new Float64Array(FINE),
    y: new Float64Array(FINE),
    nr: new Float64Array(FINE),
    ny: new Float64Array(FINE),
    area: new Float64Array(FINE),
  };
  const ball = isFree ? 0 : BALL * angle;
  const rim = RIM * angle;
  const rimAt = (BALL + RIM) * Math.sin(angle);
  const long = ball + rim + FAR - rimAt;
  for (let i = 0; i < FINE; i++) {
    const s = (long * i) / (FINE - 1);
    let at: [number, number, number, number];
    if (s < ball) {
      const a = s / BALL;
      at = [BALL * Math.sin(a), -depthOf(angle) - BALL * Math.cos(a), -Math.sin(a), Math.cos(a)];
    } else if (s < ball + rim) {
      const a = angle * (1 - (s - ball) / rim);
      const down = RIM * (Math.cos(a) - 1) * (1 - flat);
      const lean = a * (1 - flat);
      at = [rimAt - RIM * Math.sin(a), down, -Math.sin(lean), Math.cos(lean)];
    } else at = [rimAt + s - ball - rim, 0, 0, 1];
    [line.r[i], line.y[i], line.nr[i], line.ny[i]] = at;
    if (i) {
      const wide = Math.hypot(line.r[i]! - line.r[i - 1]!, line.y[i]! - line.y[i - 1]!);
      line.area[i] = line.area[i - 1]! + Math.PI * (line.r[i]! + line.r[i - 1]!) * wide;
    }
  }
  return line;
}

const last = (values: Float64Array) => values[values.length - 1]!;

/** The place in space, with the middle of the flat skin at 0. And the way out of the cell. */
function onLine({ r, y, nr, ny, area }: Line, { area: a, angle }: Place): { at: V3; out: V3 } {
  let [low, high] = [0, FINE - 1];
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (area[mid]! <= a) low = mid;
    else high = mid;
  }
  const u = Math.min(1, (a - area[low]!) / (area[high]! - area[low]! || 1));
  const mix = (values: Float64Array) => values[low]! * (1 - u) + values[high]! * u;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [far, side] = [mix(r), mix(nr)];
  return { at: [far * cos, mix(y), far * sin], out: [side * cos, mix(ny), side * sin] };
}

export interface Lipid {
  readonly at: V3;
  readonly out: V3;
  readonly isThere: boolean;
}

export interface SkinFilm {
  /** The skin at a moment, from 0 to 1. The last looks like the first, with other lipids. */
  readonly lipids: readonly (readonly Lipid[])[];
  /** A place that is carried along, from one bubble to the next. */
  on(place: Place, t: number): { at: V3; out: V3 };
}

/** How much skin lies within the ball up to this angle. */
export const areaTo = (angle: number): number => 2 * Math.PI * BALL ** 2 * (1 - Math.cos(angle));

/**
 * The skin in all its moments. Its lipids flow in from the sides, and keep off each other, as they
 * would by themselves. Only the half behind the cut is made.
 */
export function skinFilm(
  angleAt: (t: number) => number,
  shuts: number,
  moments: number,
  perArea: number,
  apart: number,
  random: () => number,
): SkinFilm {
  const flatAt = (t: number) => during(t, shuts, shuts + 0.05);
  const known = new Map<number, Line>();
  const lineFor = (t: number): Line => {
    let line = known.get(t);
    if (!line) known.set(t, (line = lineOf(t)));
    return line;
  };
  const lineOf = (t: number) =>
    t > shuts && angleAt(t) === SHUT ? lineAt(SHUT, true, flatAt(t)) : lineAt(angleAt(t), false, 0);
  const lines = Array.from({ length: moments + 1 }, (_, k) => lineFor(k / moments));
  // As the rim gets flat it has no skin to give, so what is outside flows in.
  const most = BUBBLE_AREA + Math.PI * (REACH + 9) ** 2;
  const places: Place[] = Array.from({ length: Math.round((perArea * most) / 2) }, () => ({
    area: most * random(),
    angle: -Math.PI * random(),
  }));

  // Which of them are in which cell: the first, and after each the next one.
  const [ROWS, FLOORS] = [Math.ceil((2 * FAR) / apart) + 6, Math.ceil((4 * BALL) / apart) + 6];
  const firsts = new Int32Array(ROWS * ROWS * FLOORS);
  const nexts = new Int32Array(places.length);
  const xyz = new Float64Array(3 * places.length);
  const cellOf = (x: number, y: number, z: number) =>
    Math.floor((x + FAR) / apart) +
    2 +
    ROWS * (Math.floor((z + FAR) / apart) + 2 + ROWS * (Math.floor(-y / apart) + 2));
  const around = [-1, 0, 1].flatMap((i) =>
    [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((k) => i + ROWS * (j + ROWS * k))),
  );

  /** Pushes apart those that are too close, along the skin. */
  const settle = (line: Line, rounds: number) => {
    for (let round = 0; round < rounds; round++) {
      const now = places.map((one) => onLine(line, one));
      firsts.fill(-1);
      now.forEach(({ at }, i) => {
        xyz.set(at, 3 * i);
        const cell = cellOf(...at);
        nexts[i] = firsts[cell]!;
        firsts[cell] = i;
      });
      now.forEach(({ at, out }, i) => {
        const push = [0, 0, 0];
        const cell = cellOf(...at);
        for (const more of around) {
          for (let j = firsts[cell + more]!; j >= 0; j = nexts[j]!) {
            const x = at[0] - xyz[3 * j]!;
            const y = at[1] - xyz[3 * j + 1]!;
            const z = at[2] - xyz[3 * j + 2]!;
            const far2 = x * x + y * y + z * z;
            if (far2 >= apart * apart || far2 === 0) continue;
            const far = Math.sqrt(far2);
            const by = (0.3 * (apart - far)) / far;
            push[0]! += x * by;
            push[1]! += y * by;
            push[2]! += z * by;
          }
        }
        const one = places[i]!;
        const far = Math.max(0.8, Math.hypot(at[0], at[2]));
        const [cos, sin] = [Math.cos(one.angle), Math.sin(one.angle)];
        const [outwards, along] = [
          push[0]! * cos + push[2]! * sin,
          -push[0]! * sin + push[2]! * cos,
        ];
        // Outwards along the line is at a right angle to the way out.
        const side = out[0] * cos + out[2] * sin;
        const step = outwards * out[1] - push[1]! * side;
        one.area = Math.min(most, Math.abs(one.area + 2 * Math.PI * far * step));
        one.angle += Math.max(-0.5, Math.min(0.5, along / far));
        // The cut is a wall to them.
        if (one.angle > 0) one.angle = -one.angle;
        if (one.angle < -Math.PI) one.angle = -2 * Math.PI - one.angle;
      });
    }
  };
  const copy = () => places.map((one) => ({ ...one }));

  settle(lines[0]!, 60);
  const all = [copy()];
  for (let k = 1; k <= moments; k++) {
    if ((k - 1) / moments <= shuts && k / moments > shuts) {
      // Those in the bubble leave with it, and wait outside for their next turn.
      for (const one of places) {
        one.area = one.area < BUBBLE_AREA ? one.area + most - BUBBLE_AREA : one.area - BUBBLE_AREA;
      }
    }
    settle(lines[k]!, 3);
    all.push(copy());
  }

  // Towards the end each drifts to where another one began.
  const HOME = 0.86;
  const flat = ({ area, angle }: Place): readonly [number, number] => [
    Math.sqrt(area) * Math.cos(angle),
    Math.sqrt(area) * Math.sin(angle),
  ];
  const starts = all[0]!.map(flat);
  const free = new Set(starts.keys());
  const order = all[moments]!.map((one, i) => ({ i, area: one.area })).sort(
    (a, b) => a.area - b.area,
  );
  const goes: (readonly [number, number])[] = [];
  for (const { i } of order) {
    const [x, z] = flat(all[moments]![i]!);
    let [best, least] = [-1, Infinity];
    for (const j of free) {
      const far = (starts[j]![0] - x) ** 2 + (starts[j]![1] - z) ** 2;
      if (far < least) [best, least] = [j, far];
    }
    free.delete(best);
    goes[i] = [starts[best]![0] - x, starts[best]![1] - z];
  }
  const lipids = all.map((list, k) => {
    const u = during(k / moments, HOME, 1);
    return list.map((one, i): Lipid => {
      const [x, z] = flat(one);
      const [px, pz] = [x + u * goes[i]![0], z + u * goes[i]![1]];
      const place = u ? { area: px * px + pz * pz, angle: Math.atan2(pz, px) } : one;
      const { at, out } = onLine(lines[k]!, place);
      return { at, out, isThere: Math.hypot(at[0], at[2]) < REACH };
    });
  });
  return {
    lipids,
    on: ({ area, angle }, t) =>
      onLine(lineFor(t), { area: Math.min(area, last(lines[0]!.area)), angle }),
  };
}

/** Where a place of the skin is, from the middle of the flat skin on. */
export const from = (middle: V3, off: V3, more = 0, out: V3 = [0, 1, 0]): V3 =>
  plus(plus(middle, off), by(out, more));
