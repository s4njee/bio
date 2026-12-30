import { add, type Crystal, type Limits, type Vec3 } from '../crystal';
import { neighbourhoodOf } from './atoms';

export interface Joins {
  readonly corners: number;
  readonly edges: number;
  readonly faces: number;
}

/** How the solid around one atom of each site is joined to the others of its kind. */
export function joinsOf(
  crystal: Crystal,
  elements: readonly string[],
  limits: Limits,
): Map<string, Joins> {
  const hood = neighbourhoodOf(crystal, limits);
  const isCentre = (element: string) => elements.includes(element);
  const found = new Map<string, Joins>();
  for (const site of crystal.sites) {
    if (!isCentre(site.element)) continue;
    const start = crystal.atoms.find((atom) => atom.site === site)!;
    const shared = new Map<string, number>();
    for (const { atom: corner, shift } of hood.of(start)) {
      // Whoever else has this atom as a corner.
      for (const one of hood.of(corner)) {
        if (!isCentre(one.atom.site.element)) continue;
        const at: Vec3 = add(shift, one.shift);
        if (one.atom === start && at.every((n) => n === 0)) continue;
        const key = `${one.atom.index}@${at.join(':')}`;
        shared.set(key, (shared.get(key) ?? 0) + 1);
      }
    }
    const counts = [...shared.values()];
    found.set(site.label, {
      corners: counts.filter((n) => n === 1).length,
      edges: counts.filter((n) => n === 2).length,
      faces: counts.filter((n) => n > 2).length,
    });
  }
  return found;
}
