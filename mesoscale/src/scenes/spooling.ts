import { type Beads, curveThrough, wayAt } from './curves';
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
 * DNA that winds on to spools and off again, always in pieces with one spool each. A piece is as
 * long along the DNA however much of it is wound up, but it reaches less far.
 */

/** Along the DNA from one spool to the next: 200 pairs. */
export const PIECE = 68;
/** Steps in one piece. In each, two pairs are drawn as one. */
export const STEPS = 100;
/** Turns of the helix in one piece: a whole number, so that all pieces fit to each other. */
const HELIX = (2 * Math.PI * 19) / STEPS;
const WIDE = 0.92;
/** How the DNA lies on a spool: its radius, how far it climbs for each radian, and how much. */
export const RADIUS = 4.2;
const CLIMB = -0.38;
const MOST = 1.65 * 2 * Math.PI;

const TABLE = 96;

interface Wound {
  /** Half of how far the piece reaches. */
  readonly half: number;
  /** For each step the place, the way, and a side that turns evenly from one end to the other. */
  readonly at: readonly V3[];
  readonly side: readonly V3[];
  readonly other: readonly V3[];
}

/** One piece of which a part is wound up. Its spool is above the middle, and its axis is z. */
function wound(part: number, last: number): { piece: Wound; twist: number } {
  const angle = MOST * part;
  const onSpool = (phi: number): V3 => [
    RADIUS * Math.sin(phi),
    RADIUS * (1 - Math.cos(phi)),
    CLIMB * phi,
  ];
  const free = (PIECE - angle * RADIUS) / 2;
  const from = onSpool(angle / 2);
  const leaves: V3 = [Math.cos(angle / 2), Math.sin(angle / 2), 0];
  const cord = (half: number): V3[] => {
    const to: V3 = [half, 0, 0];
    const pull = free * 0.42;
    const a = plus(from, by(leaves, pull));
    const b = plus(to, [-pull, 0, 0]);
    return Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      const u = 1 - t;
      return plus(
        plus(by(from, u ** 3), by(a, 3 * u * u * t)),
        plus(by(b, 3 * u * t * t), by(to, t ** 3)),
      );
    });
  };
  const longOf = (list: readonly V3[]) =>
    list.reduce((sum, p, i) => (i ? sum + length(minus(p, list[i - 1]!)) : 0), 0);
  // As far as the loose DNA reaches.
  let [low, high] = [from[0], from[0] + free + 1];
  for (let i = 0; i < 30; i++) {
    const half = (low + high) / 2;
    if (longOf(cord(half)) > free) high = half;
    else low = half;
  }
  const half = low;
  const right = cord(half);
  const mirror = ([x, y, z]: V3): V3 => [-x, y, -z];
  const turns = Array.from({ length: 81 }, (_, i) => onSpool(angle * (i / 80 - 0.5)));
  const line = [
    ...right.map(mirror).reverse(),
    ...(angle > 0.01 ? turns.slice(1, -1) : []),
    ...right,
  ];
  // Even steps along it.
  const long = longOf(line);
  const at: V3[] = [];
  let k = 1;
  let done = 0;
  for (let i = 0; i <= STEPS; i++) {
    const want = (long * i) / STEPS;
    while (k < line.length - 1 && done + length(minus(line[k]!, line[k - 1]!)) < want) {
      done += length(minus(line[k]!, line[k - 1]!));
      k++;
    }
    const gap = minus(line[k]!, line[k - 1]!);
    const size = length(gap);
    at.push(plus(line[k - 1]!, by(gap, size ? Math.min(1, (want - done) / size) : 0)));
  }
  const ways = at.map((_, i) =>
    i === 0 || i === STEPS ? ([1, 0, 0] as V3) : unit(minus(at[i + 1]!, at[i - 1]!)),
  );
  const carried: V3[] = [];
  let side: V3 = [0, 1, 0];
  for (const way of ways) {
    side = unit(minus(side, by(way, dot(side, way))));
    carried.push(side);
  }
  // What it has turned by at the end is taken back evenly, so that the next piece fits.
  let twist = Math.atan2(side[2], side[1]);
  twist += 2 * Math.PI * Math.round((last - twist) / (2 * Math.PI));
  const sides = carried.map((one, i) => turned(about(ways[i]!, (-twist * i) / STEPS), one));
  return {
    piece: { half, at, side: sides, other: sides.map((one, i) => cross(ways[i]!, one)) },
    twist,
  };
}

const pieces: Wound[] = [];
function pieceAt(part: number): [Wound, Wound, number] {
  if (!pieces.length) {
    let last = 0;
    for (let i = 0; i <= TABLE; i++) {
      const { piece, twist } = wound(i / TABLE, last);
      pieces.push(piece);
      last = twist;
    }
  }
  const x = Math.min(1, Math.max(0, part)) * TABLE;
  const i = Math.min(TABLE - 1, Math.floor(x));
  return [pieces[i]!, pieces[i + 1]!, x - i];
}

/** Half of how far a piece reaches when a part of it is wound up. */
export function halfOf(part: number): number {
  const [a, b, u] = pieceAt(part);
  return a.half + (b.half - a.half) * u;
}

/** Where one step of a piece is, in the frame of the piece, and the two ways across the DNA. */
export function stepOf(part: number, i: number): { at: V3; side: V3; other: V3 } {
  const [a, b, u] = pieceAt(part);
  const mix = (p: V3, q: V3): V3 => plus(p, by(minus(q, p), u));
  return {
    at: mix(a.at[i]!, b.at[i]!),
    side: unit(mix(a.side[i]!, b.side[i]!)),
    other: unit(mix(a.other[i]!, b.other[i]!)),
  };
}

/**
 * The two strands and the pairs at one step. `roll` is how far the piece is turned about its way.
 * A single strand (`tight` 0) runs along the middle.
 */
export function strandsAt(
  part: number,
  i: number,
  roll: number,
  tight = 1,
): { one: V3; two: V3; pair: V3 } {
  const { at, side, other } = stepOf(part, i);
  const angle = HELIX * i - roll;
  const out = (phi: number, far: number) =>
    plus(at, plus(by(side, far * Math.cos(phi)), by(other, far * Math.sin(phi))));
  const far = WIDE * (0.25 + 0.75 * tight);
  return { one: out(angle, far), two: out(angle + 2.55, WIDE), pair: at };
}

/** A whole piece that is wound up, as balls: the first strand with the pairs, and the second. */
export function wholePiece(roll: number): { first: Beads; second: Beads } {
  const first: Beads = [];
  const second: Beads = [];
  for (let i = 0; i < STEPS; i++) {
    const { one, two, pair } = strandsAt(1, i, roll);
    first.push([...one, 0.6, 0], [...pair, 0.62, 2]);
    second.push([...two, 0.6, 1]);
  }
  return { first, second };
}

/** A curve with a frame, that the pieces are laid along. It goes on straight at both ends. */
export class Guide {
  private readonly curve: V3[];
  private readonly sides: V3[] = [];
  private readonly step = 0.5;

  constructor(places: readonly V3[], up: V3 = [0, 1, 0]) {
    this.curve = curveThrough(places, this.step);
    let side = up;
    this.curve.forEach((_, i) => {
      const way = wayAt(this.curve, i);
      side = unit(minus(side, by(way, dot(side, way))));
      this.sides.push(side);
    });
  }

  at(s: number): { at: V3; way: V3; side: V3; other: V3 } {
    const x = Math.min(this.curve.length - 1.001, Math.max(0, s / this.step));
    const i = Math.floor(x);
    const u = x - i;
    const next = Math.min(this.curve.length - 1, i + 1);
    const way = unit(plus(by(wayAt(this.curve, i), 1 - u), by(wayAt(this.curve, next), u)));
    const place = plus(by(this.curve[i]!, 1 - u), by(this.curve[next]!, u));
    const rough = plus(by(this.sides[i]!, 1 - u), by(this.sides[next]!, u));
    const side = unit(minus(rough, by(way, dot(rough, way))));
    return { at: plus(place, by(way, s - x * this.step)), way, side, other: cross(way, side) };
  }

  /** From the frame of a piece whose middle is at `s` into the scene, along the bends. */
  bend(s: number, [x, y, z]: V3, roll: number): V3 {
    const { at, side, other } = this.at(s + x);
    const [c, d] = [Math.cos(roll), Math.sin(roll)];
    return plus(at, plus(by(side, c * y - d * z), by(other, d * y + c * z)));
  }

  /** How a whole piece is placed at `s`, as one stiff thing. */
  pose(s: number, roll: number): { at: V3; turn: Q } {
    const { at, way, side } = this.at(s);
    return { at, turn: after(toAxes(way, side), about([1, 0, 0], roll)) };
  }
}
