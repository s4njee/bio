import { STEP, type World } from './world';

/** How far molecules of one kind got after a time. */
export interface Point {
  /** Nanoseconds. */
  readonly time: number;
  /** Mean squared distance, in nm². */
  readonly msd: number;
  /** Its standard error. */
  readonly error: number;
  /** How many moves it is the mean of. */
  readonly moves: number;
}

export interface Reading {
  readonly points: readonly Point[];
  /** Watched for this long, in nanoseconds. */
  readonly watched: number;
  /** How many molecules. */
  readonly molecules: number;
  /** null until there is enough to go by. */
  readonly result: {
    /** Slope of the plot with logarithmic axes. 1 for free diffusion. */
    readonly alpha: number;
    readonly alphaError: number;
    /** In nm²/ns, over the longest time that is well known. */
    readonly coefficient: number;
    readonly coefficientError: number;
    readonly from: number;
    readonly to: number;
  } | null;
}

/** Steps before a measurement begins, so that a changed crowd has mixed. */
export const SETTLING = 40;
/** Steps between two looks at the measurement. */
export const READING = 24;

const LAGS = Array.from({ length: 14 }, (_, k) => 2 ** k);
/** From here on in nanoseconds: before that, molecules have hardly met their neighbours. */
const FIRST = 16;
/** A point counts from this many moves on. */
const ENOUGH = 40;

/**
 * Watches all molecules of one kind. For each of a row of times, each doubling the last, it adds up
 * how far every molecule got between one look and the next. The looks don't overlap, so the moves
 * are independent and their spread gives the error. Where the molecules are is handed to it, so it
 * is the same measurement whether they are moved on the processor or on the graphics card.
 */
export class Spread {
  private before: Float64Array[] | null = null;
  private readonly sum = new Float64Array(LAGS.length);
  private readonly squares = new Float64Array(LAGS.length);
  private readonly moves = new Float64Array(LAGS.length);
  private steps = 0;

  constructor(
    /** How many molecules are watched. */
    readonly molecules: number,
    private readonly dt = STEP,
  ) {}

  /**
   * After each step: where every watched molecule is, three numbers each, with the times it went
   * round the box added back on.
   */
  add(now: Float64Array): void {
    if (!this.before) {
      this.before = LAGS.map(() => Float64Array.from(now));
      return;
    }
    this.steps++;
    LAGS.forEach((lag, k) => {
      if (this.steps % lag !== 0) return;
      const before = this.before![k]!;
      for (let i = 0; i < now.length; i += 3) {
        const far2 =
          (now[i]! - before[i]!) ** 2 +
          (now[i + 1]! - before[i + 1]!) ** 2 +
          (now[i + 2]! - before[i + 2]!) ** 2;
        this.sum[k]! += far2;
        this.squares[k]! += far2 * far2;
      }
      this.moves[k]! += now.length / 3;
      before.set(now);
    });
  }

  read(): Reading {
    const points = LAGS.flatMap((lag, k): Point[] => {
      const n = this.moves[k]!;
      if (n < 2) return [];
      const msd = this.sum[k]! / n;
      const variance = Math.max(0, this.squares[k]! / n - msd * msd);
      return [{ time: lag * this.dt, msd, error: Math.sqrt(variance / n), moves: n }];
    });
    const good = points.filter(({ time, moves }) => time >= FIRST && moves >= ENOUGH);
    return {
      points: points.filter(({ moves }) => moves >= 10),
      watched: this.steps * this.dt,
      molecules: this.molecules,
      result: good.length >= 3 ? fit(good) : null,
    };
  }
}

/** A straight line through logarithms, where what is better known counts for more. */
function fit(points: readonly Point[]): Reading['result'] {
  let [s, sx, sy, sxx, sxy] = [0, 0, 0, 0, 0];
  for (const { time, msd, error } of points) {
    const [x, y] = [Math.log(time), Math.log(msd)];
    // Never better than 0.5 %, or the first points would settle everything.
    const weight = 1 / Math.max(0.005, error / msd) ** 2;
    s += weight;
    sx += weight * x;
    sy += weight * y;
    sxx += weight * x * x;
    sxy += weight * x * y;
  }
  const d = s * sxx - sx * sx;
  const last = points.at(-1)!;
  return {
    alpha: (s * sxy - sx * sy) / d,
    alphaError: Math.sqrt(s / d),
    coefficient: last.msd / (6 * last.time),
    coefficientError: last.error / (6 * last.time),
    from: points[0]!.time,
    to: last.time,
  };
}

/** Watches the molecules of some swarms that take part, where they are moved on the processor. */
export function watchIn(
  world: World,
  swarms: readonly number[],
  dt = STEP,
): { spread: Spread; look: () => Float64Array } {
  const members: number[] = [];
  for (let i = 0; i < world.count; i++) {
    if (world.active[i] && swarms.includes(world.swarm[i]!)) members.push(i);
  }
  const into = new Float64Array(3 * members.length);
  return {
    spread: new Spread(members.length, dt),
    look: () => {
      const { x, y, z, aroundX, aroundY, aroundZ } = world;
      members.forEach((i, k) => {
        into[3 * k] = x[i]! + aroundX[i]!;
        into[3 * k + 1] = y[i]! + aroundY[i]!;
        into[3 * k + 2] = z[i]! + aroundZ[i]!;
      });
      return into;
    },
  };
}
