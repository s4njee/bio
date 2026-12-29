import type { Shape } from '../molecules/shapes';
import { by, minus, plus, type Q, turned, type V3 } from './turns';

/** Balls of a shape that has been moved: x, y, z and radius of each. */
export function ballsAt({ beads }: Shape, at: V3, turn: Q): (readonly [V3, number])[] {
  return Array.from({ length: beads.length / 4 }, (_, i) => [
    plus(at, turned(turn, [beads[4 * i]!, beads[4 * i + 1]!, beads[4 * i + 2]!])),
    beads[4 * i + 3]!,
  ]);
}

/** Comes along `way` until it touches the others. Balls may sink into each other by `deep`. */
export function restOn(
  shape: Shape,
  turn: Q,
  from: V3,
  way: V3,
  others: readonly (readonly [V3, number])[],
  deep = 0.3,
): V3 {
  const own = ballsAt(shape, [0, 0, 0], turn);
  const STEP = 0.15;
  for (let k = 0; k < 400; k++) {
    const at = plus(from, by(way, k * STEP));
    const touches = own.some(([p, r]) => {
      const q = plus(at, p);
      return others.some(([o, s]) => {
        const [x, y, z] = minus(q, o);
        const near = r + s - deep;
        return x * x + y * y + z * z < near * near;
      });
    });
    if (touches) return at;
  }
  return from;
}
