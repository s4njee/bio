import { familyOf } from '../../body/families.ts';
import type { Body } from '../../body/load.ts';
import type { Tint } from '../../body/scan.ts';
import { isMarked, type Look } from '../../state/look.ts';

const read = (color: string): Tint => {
  const n = parseInt(color.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/** The colour of each number on the slices. Number 0 is no part. */
export const tintsOf = (body: Body): (Tint | null)[] => [
  null,
  ...body.order.map((id) => {
    const family = familyOf(id);
    return family ? read(family.color) : null;
  }),
];

/** The numbers of the parts that are picked. */
export const ownersOf = (body: Body, look: Look): ReadonlySet<number> =>
  new Set(body.order.flatMap((id, i) => (isMarked(look, id) ? [i + 1] : [])));
