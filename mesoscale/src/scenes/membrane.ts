import type { Builder } from './build';
import { between, by, plus, unit, type V3 } from './turns';

/** From the middle of a membrane to the middle of its heads. With the heads it is 4 nm thick. */
export const HEADS = 1.6;
/** From the middle of a membrane to its surface. */
export const SURFACE = 2.05;

/** A place in the middle of a membrane, and which way is out of it. */
export interface Spot {
  readonly at: V3;
  readonly normal: V3;
}

/** A head with its tails. Up is the way out of the membrane. */
export const lipidBeads = (radius: number): [number, number, number, number, number][] => [
  [0, HEADS, 0, radius, 0],
  [0, HEADS - 0.75, 0, radius * 0.72, 1],
  [0, HEADS - 1.35, 0, radius * 0.68, 1],
];

/** The same with fewer and larger balls, for places so wide that small ones would blur. */
export const largeLipid = (radius: number): [number, number, number, number, number][] => [
  [0, 1.45, 0, radius, 0],
  [0, 0.5, 0, radius * 0.78, 1],
];

/** Both layers of a membrane, but not where proteins are. */
export function addLipids(
  builder: Builder,
  spots: Iterable<Spot>,
  { molecule = 'lipid', shape = 'lipid', layers = [1, -1] as readonly (1 | -1)[] } = {},
): void {
  const isFree = builder.lipidRoom();
  for (const { at, normal } of spots) {
    for (const side of layers) {
      const out = by(normal, side);
      if (!isFree(plus(at, by(out, HEADS))) || !isFree(plus(at, by(out, 0.7)))) continue;
      // Lipids stand a little crooked, and not all at the same height.
      const { random } = builder;
      const crooked = unit(
        plus(out, [0.5 * (random() - 0.5), 0.5 * (random() - 0.5), 0.5 * (random() - 0.5)]),
      );
      const sunk = plus(at, by(out, 0.45 * (random() - 0.5)));
      builder.add(molecule, sunk, between([0, 1, 0], crooked), {
        shape,
        joined: true,
        tremble: 0.22,
        solid: false,
      });
    }
  }
}

/** Places over a width and a depth, each near the middle of its hexagon, with one for every `area`. */
export function* spread(
  width: number,
  depth: number,
  area: number,
  random: () => number,
): Generator<[number, number]> {
  const step = Math.sqrt((2 * area) / Math.sqrt(3));
  const rows = Math.round(depth / ((step * Math.sqrt(3)) / 2));
  const columns = Math.round(width / step);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      yield [
        ((i + (j % 2 ? 0.75 : 0.25)) / columns - 0.5) * width + 0.75 * step * (random() - 0.5),
        ((j + 0.5) / rows - 0.5) * depth + 0.75 * step * (random() - 0.5),
      ];
    }
  }
}
