import { add, dot, type Vec3 } from './cell';
import type { Crystal } from './crystal';
import type { Neighbourhood } from './neighbours';
import { family, type Indices, simplest, spacing } from './planes';
import { bondValence } from './valence';

/** Atoms that lie on one plane of a set. */
export interface Level {
  /** Where the plane is, from 0 to 1 of the way to the next equal one. */
  readonly at: number;
  /** Atoms for each square nanometre. */
  readonly density: number;
  readonly contents: readonly (readonly [string, number])[];
}

const wrapped = (x: number) => {
  const part = x - Math.floor(x);
  return part > 1 - 1e-3 ? 0 : part;
};

/**
 * Atoms by the plane that they are on. One plane of the set has the area V/d in each cell, so a
 * plane with n atoms of the cell has n·d/V for each unit of area.
 */
export function levelsOf(crystal: Crystal, hkl: Indices): Level[] {
  const plane = simplest(hkl);
  // From square ångströms to square nanometres.
  const each = (100 * spacing(crystal.cell, plane)) / crystal.cell.volume;
  const levels: { at: number; contents: Map<string, number> }[] = [];
  for (const { position, site } of crystal.atoms) {
    const at = wrapped(dot(plane, position));
    let level = levels.find((one) => Math.abs(one.at - at) < 2e-3);
    if (!level) levels.push((level = { at, contents: new Map() }));
    for (const { element, occupancy } of site.occupants)
      level.contents.set(element, (level.contents.get(element) ?? 0) + occupancy);
  }
  return levels
    .map(({ at, contents }) => ({
      at,
      density: each * [...contents.values()].reduce((sum, n) => sum + n, 0),
      contents: [...contents],
    }))
    .sort((p, q) => q.density - p.density || p.at - q.at);
}

/** An index up to 2, or more along an edge that is much longer than the others. */
const reachOf = ({ a, b, c }: { a: number; b: number; c: number }) => {
  const shortest = Math.min(a, b, c);
  return [a, b, c].map((edge) => Math.min(6, Math.max(2, Math.floor((2 * edge) / shortest))));
};

/** The kinds of planes with small numbers, one of each family, the widest apart first. */
export function commonPlanes({ cell, operations }: Crystal): Indices[] {
  const seen = new Set<string>();
  const found: Indices[] = [];
  const [hs, ks, ls] = reachOf(cell.parameters) as [number, number, number];
  for (let h = hs; h >= -hs; h--)
    for (let k = ks; k >= -ks; k--)
      for (let l = ls; l >= -ls; l--) {
        const hkl: Indices = [h, k, l];
        if ((!h && !k && !l) || seen.has(hkl.join()) || simplest(hkl).join() !== hkl.join())
          continue;
        const all = family(hkl, operations);
        for (const one of all) seen.add(one.join()).add(one.map((n) => -n || 0).join());
        found.push([...all].sort((p, q) => score(q) - score(p))[0]!);
      }
  return found.sort((p, q) => spacing(cell, q) - spacing(cell, p));
}

/** Books write the member with the fewest minus signs, and the largest number in front. */
const score = ([h, k, l]: Indices) =>
  -1000 * [h, k, l].filter((n) => n < 0).length + 100 * h + 10 * k + l;

interface Bond {
  readonly from: Vec3;
  readonly to: Vec3;
  readonly strength: number;
}

/** Every bond that begins in the cell, once, and how strong it is: 1 where nothing is known. */
function bondsOf(crystal: Crystal, hood: Neighbourhood): Bond[] {
  return crystal.atoms.flatMap((atom) =>
    hood.of(atom).map((near): Bond => {
      const [p, q] = [atom.site, near.atom.site];
      const [plus, minus] = (p.charge ?? 0) > 0 ? [p, q] : [q, p];
      const strength =
        (p.charge ?? 0) * (q.charge ?? 0) < 0
          ? bondValence(plus.element, plus.charge ?? 9, minus.element, near.distance)
          : null;
      const isMutual = hood
        .of(near.atom)
        .some((one) => one.atom === atom && one.shift.every((n, i) => n + near.shift[i]! === 0));
      return {
        from: atom.position,
        to: add(near.atom.position, near.shift),
        // Those that both ends count come twice.
        strength: (strength ?? 1) * (isMutual ? 0.5 : 1),
      };
    }),
  );
}

export interface Split {
  readonly hkl: Indices;
  /** The strength of the bonds that break, for each square nanometre. */
  readonly strength: number;
  /** Atoms for each square nanometre of the fullest plane. */
  readonly density: number;
}

/**
 * How hard it is to split the crystal along each of its common planes, the easiest first. Between
 * two planes of atoms, the cut goes where the bonds that cross it are weakest together.
 */
export function splitsOf(crystal: Crystal, hood: Neighbourhood): Split[] {
  const bonds = bondsOf(crystal, hood);
  return commonPlanes(crystal)
    .map((hkl) => {
      const levels = levelsOf(crystal, hkl);
      const ends = levels.map(({ at }) => at).sort((p, q) => p - q);
      const crossing = (at: number) =>
        bonds.reduce((sum, { from, to, strength }) => {
          const [p, q] = [dot(hkl, from), dot(hkl, to)];
          // Copies of the bond are whole planes higher and lower.
          const n = Math.ceil(Math.max(p, q) - at) - Math.ceil(Math.min(p, q) - at);
          return sum + n * strength;
        }, 0);
      const weakest = Math.min(
        ...ends.map((low, i) => crossing((low + (ends[i + 1] ?? ends[0]! + 1)) / 2)),
      );
      return {
        hkl,
        strength: (100 * weakest * spacing(crystal.cell, hkl)) / crystal.cell.volume,
        density: levels[0]!.density,
      };
    })
    .sort((p, q) => p.strength - q.strength || q.density - p.density);
}
