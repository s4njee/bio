import type { Beads } from './curves';
import { largeLipid } from './membrane';
import { skin } from './surface';
import { by, length, minus, plus, type V3 } from './turns';

/** A small bubble of membrane, cut through its middle: only the half behind is there. */
export function halfBubble(radius: number, random: () => number): Beads {
  const beads: Beads = [];
  const lipid = largeLipid(1.04);
  const size = 2 * radius + 22;
  for (const { at, normal } of skin(
    (x, y, z) => Math.hypot(x, y, z) - radius,
    [size, size, size],
    1.75,
    random,
  )) {
    if (at[2] > 0) continue;
    for (const side of [1, -1]) {
      for (const [, y, , r, part] of lipid) {
        beads.push([...plus(at, by(normal, side * y)), r, part]);
      }
    }
  }
  return beads;
}

/** How far a place is from the line between two others. */
export function fromLine(p: V3, a: V3, b: V3): number {
  const [way, off] = [minus(b, a), minus(p, a)];
  const long = way[0] ** 2 + way[1] ** 2 + way[2] ** 2;
  const t = Math.min(
    1,
    Math.max(0, (way[0] * off[0] + way[1] * off[1] + way[2] * off[2]) / (long || 1)),
  );
  return length(minus(off, by(way, t)));
}
