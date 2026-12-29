import { type Shape, type Structures } from '../molecules/shapes';
import type { Stage } from '../worker/messages';
import { Builder, type Built } from './build';
import { type Beads, curveThrough, doubleHelix, looseAlong } from './curves';
import { inBacterium, ribosomeExit } from './places';
import type { MotionTarget } from './motion-tools';
import {
  about,
  after,
  between,
  by,
  dot,
  minus,
  OVER,
  plus,
  type Q,
  turned,
  unit,
  type V3,
} from './turns';

export const EXPRESSION_SCENE = 'ribosomes';
const ELONGATION = 13;
const LOOP = 15;
const STEP = 0.55;
const POLYMERASE: V3 = [37, 25, 2];
const EXIT_DIRECTION: V3 = [0, -1, 0.65];
const START_FROM_TIP = 9;
const READING_SPEED = 8.4;

const DNA = doubleHelix([
  [-66, 34, -10],
  [-28, 32, -8],
  [8, 26, 0],
  [19, 25, 2],
  [46, 25, 2],
  [57, 28, -1],
  [66, 31, -5],
]);

const RIBOSOMES = [
  {
    arrives: 3.0,
    tail: [
      [4, -6, 1],
      [6, -11, 0],
      [2, -15, -1],
      [5, -20, -2],
      [11, -23, -4],
    ],
  },
  {
    arrives: 6.5,
    tail: [
      [-3, -5, 0],
      [-3, -10, 1],
      [1, -14, 2],
      [0, -17, 0],
    ],
  },
  {
    arrives: 10.0,
    tail: [
      [2, -4, 0],
      [0, -8, 1],
      [-3, -10, 0],
    ],
  },
] as const;

const chainKey = (index: number) => `chain${index}`;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const copyingAt = (shift: number): V3 => plus(POLYMERASE, [shift, 0, 0]);
const nearPolymerase = (x: number, shift: number) => Math.abs(x - copyingAt(shift)[0]) < 3.3;
const shiftAt = (distance: number, shift: number) => shift * clamp(1 - distance / 40) ** 2;

function pose(read: Float32Array, distance: number, shift: number, out: V3, index: number) {
  const point = (nm: number): V3 => {
    const sample = Math.max(0, Math.min(read.length / 4 - 1, nm / STEP));
    const lo = Math.floor(sample);
    const hi = Math.ceil(sample);
    const blend = sample - lo;
    const axis = (k: number) => read[4 * lo + k]! * (1 - blend) + read[4 * hi + k]! * blend;
    return [axis(0) + shiftAt(nm, shift), axis(1), axis(2)];
  };
  const along = unit(minus(point(distance + 2), point(distance - 2)));
  const away = unit(minus(EXIT_DIRECTION, by(along, dot(EXIT_DIRECTION, along))));
  const centre = plus(point(distance), by(away, 2.5));
  return {
    centre,
    turn: after(about(away, (index - 1) * 0.3), between(out, away)),
    opening: plus(centre, by(away, 9.5)),
    chainTurn: between(EXIT_DIRECTION, away),
  };
}

/** Translation is measured from the first-made (5′) end, while the path begins at the 3′ end. */
function positions(at: number, read: Float32Array, out: V3) {
  const progress = clamp(at / ELONGATION);
  const length = STEP * (read.length / 4 - 1) * (1 - (1 - progress) ** 3);
  const shift = -18 * (1 - progress);
  const ribosomes = RIBOSOMES.map(({ arrives }, index) => {
    const age = at - arrives;
    const distance = Math.max(0, length - START_FROM_TIP - READING_SPEED * Math.max(age, 0));
    return {
      ...pose(read, distance, shift, out, index),
      scale: clamp(age / 0.35),
      grown: clamp((age - 0.35) / (ELONGATION - arrives - 0.35)),
    };
  });
  return { length, shift, ribosomes };
}

export function ribosomes(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, [172, 106, 64], [true, false, false], seed);
  const exit = structures.copying!.marks.exit as V3;
  builder.add('copying', POLYMERASE, OVER, { solid: false });
  const dna = DNA.map(([x, y, z, radius, part]): Beads[number] => [
    x,
    y,
    z,
    nearPolymerase(x, 0) ? 0 : radius,
    part,
  ]);
  builder.addOwn('dna', 'codingDna', dna, { tremble: 0.1, solid: false });

  const message = curveThrough(
    [
      plus(POLYMERASE, turned(OVER, exit)),
      [26, 14, 4],
      [16, 3, 6],
      [-2, 0, 3],
      [-21, 4, 2],
      [-40, -3, 4],
      [-54, -13, 4],
      [-61, -12, 0],
    ],
    STEP,
  );
  builder.addOwn('mrna', 'transcript', looseAlong(message, 0.5, builder.random, 0.22), {
    solid: false,
  });

  const out = ribosomeExit(structures.ribosome70!);
  const still = positions(ELONGATION, builder.shape('transcript').beads, out);
  for (const [i, { centre, turn, opening, chainTurn }] of still.ribosomes.entries()) {
    builder.add('polysome', centre, turn, { shape: 'ribosome70', solid: false });
    const chain = curveThrough([[0, 0, 0], [0, -2.5, 1.6], ...RIBOSOMES[i]!.tail], STEP);
    builder.addShape(chainKey(i), looseAlong(chain, 0.48, builder.random, 0.34));
    builder.add('nascent', opening, chainTurn, { shape: chainKey(i), solid: false });
  }

  // The diffusing crowd stays behind the illustrative motion and has its own clock.
  return builder.finish([inBacterium((_x, _y, z) => -12 - z, false)]);
}

const copy = (at: V3, turn: Q, scale = 1) => new Float32Array([...at, scale, ...turn]);

function growing(shape: Shape, last: number, shift = 0): Float32Array {
  const beads = shape.beads.slice();
  for (let i = 0; i < beads.length / 4; i++) {
    beads[4 * i]! += shiftAt(i * STEP, shift);
    beads[4 * i + 3]! *= clamp(last - i);
  }
  return beads;
}

/** Scene choreography, in viewing seconds, independent of the Brownian simulation. */
export function expressionMotion(stage: Stage) {
  const { shapes } = stage;
  const read = shapes.transcript!;
  const out = ribosomeExit(shapes.ribosome70!);
  const keyByShape = new Map(stage.groups.map(({ shape, key }) => [shape, key]));
  const polymeraseKey = keyByShape.get('copying')!;
  const dnaKey = keyByShape.get('codingDna')!;
  const rnaKey = keyByShape.get('transcript')!;
  const ribosomeKey = keyByShape.get('ribosome70')!;
  const chains = RIBOSOMES.map((_, index) => ({
    key: keyByShape.get(chainKey(index))!,
    shape: shapes[chainKey(index)]!,
  }));

  return (seconds: number, engine: MotionTarget): void => {
    const at = Math.min(ELONGATION, seconds % LOOP);
    const { length, shift, ribosomes } = positions(at, read.beads, out);
    engine.setPlaces(polymeraseKey, copy(copyingAt(shift), OVER));
    engine.setBeads(
      dnaKey,
      Float32Array.from(
        DNA.flatMap(([x, y, z, radius]) => [x, y, z, nearPolymerase(x, shift) ? 0 : radius]),
      ),
    );
    engine.setBeads(rnaKey, growing(read, length / STEP + clamp(at / 0.25), shift));
    const places = new Float32Array(ribosomes.length * 8);
    for (const [i, { centre, turn, opening, chainTurn, scale, grown }] of ribosomes.entries()) {
      places.set(copy(centre, turn, scale), 8 * i);
      const chain = chains[i]!;
      engine.setPlaces(chain.key, copy(opening, chainTurn));
      engine.setBeads(chain.key, growing(chain.shape, grown * chain.shape.parts.length));
    }
    engine.setPlaces(ribosomeKey, places);
  };
}
