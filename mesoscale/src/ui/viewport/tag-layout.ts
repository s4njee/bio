export interface Anchor {
  readonly id: string;
  /** Where the molecule is, in pixels from the top left. */
  readonly x: number;
  readonly y: number;
  /** How high its tag is. */
  readonly height: number;
  /** How wide its tag is. */
  readonly wide: number;
}

export type Side = 'left' | 'right';

const GAP = 6;
/** From the edge of the picture to the tags, and from a molecule to a tag beside it. */
export const EDGE = 10;
const CLEAR = 12;

/**
 * Puts tags in two columns at the sides, each as near to the height of its molecule as it can be.
 * A tag keeps its side while its molecule is anywhere near the middle, so that it doesn't jump.
 */
export function layOut(
  anchors: readonly Anchor[],
  width: number,
  top: number,
  bottom: number,
  sides: Map<string, Side>,
): Map<string, { side: Side; y: number }> {
  for (const id of sides.keys()) if (!anchors.some((one) => one.id === id)) sides.delete(id);
  const many = (side: Side) => [...sides.values()].filter((one) => one === side).length;
  const byX = [...anchors].sort((a, b) => a.x - b.x);
  for (const { id, x } of byX) {
    const now = sides.get(id);
    const off = x / width - 0.5;
    if (now && !(now === 'left' ? off > 0.1 : off < -0.1)) continue;
    sides.delete(id);
    const wish: Side = off < 0 ? 'left' : 'right';
    const other: Side = wish === 'left' ? 'right' : 'left';
    // An even spread, unless the molecule is clearly on one side.
    sides.set(id, many(wish) > many(other) + (Math.abs(off) > 0.1 ? 3 : 0) ? other : wish);
  }
  const out = new Map<string, { side: Side; y: number }>();
  for (const side of ['left', 'right'] as const) {
    const column = anchors
      .filter(({ id }) => sides.get(id) === side)
      .sort((a, b) => a.y - b.y)
      .map((one) => {
        const inwards = side === 'left' ? one.x : width - one.x;
        // A tag must not cover what it names, so there it stands below or above it.
        const covers = inwards < EDGE + one.wide + CLEAR;
        const below = one.y + CLEAR + one.height < bottom;
        const at = below ? one.y + CLEAR : one.y - CLEAR - one.height;
        return { ...one, at: covers ? at : one.y - one.height / 2 };
      });
    let from = top;
    for (const one of column) {
      one.at = Math.max(one.at, from);
      from = one.at + one.height + GAP;
    }
    let to = bottom;
    for (const one of [...column].reverse()) {
      one.at = Math.max(top, Math.min(one.at, to - one.height));
      to = one.at - GAP;
    }
    for (const { id, at } of column) out.set(id, { side, y: at });
  }
  return out;
}
