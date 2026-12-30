import { type Crystal, elementOf } from '../crystal';
import { type Place, placesOf, shareOf } from './atoms';
import { type CrystalObject, DEFAULT_VIEW } from './types';

export interface Counted {
  readonly element: string;
  /** How many atoms are at corners, on edges, on faces and inside. */
  readonly corner: number;
  readonly edge: number;
  readonly face: number;
  readonly inside: number;
  /** What of them belongs to the cell. */
  readonly total: number;
}

/** Everything that touches one cell, with the part of it that belongs there. */
export function countCell(crystal: Crystal): Counted[] {
  const object: CrystalObject = {
    name: '',
    source: { kind: 'library', id: '' },
    crystal,
    view: { ...DEFAULT_VIEW, complete: false },
  };
  const groups = new Map<string, Place[]>();
  for (const place of placesOf(object)) {
    const { element } = place.atom.site;
    groups.set(element, [...(groups.get(element) ?? []), place]);
  }
  return [...groups].map(([element, places]) => {
    const n = (share: number) => places.filter((place) => shareOf(place) === share).length;
    const total = places.reduce(
      (sum, place) => sum + shareOf(place) * place.atom.site.occupancy,
      0,
    );
    return { element, corner: n(1 / 8), edge: n(1 / 4), face: n(1 / 2), inside: n(1), total };
  });
}

const AVOGADRO = 6.02214076e23;

/** The way from what is in the cell to the density, one number after the other. */
export function densitySteps(crystal: Crystal) {
  const masses = crystal.formula.map(([symbol, n]) => ({
    symbol,
    n: n * crystal.z,
    mass: elementOf(symbol).mass,
  }));
  const molar = masses.reduce((sum, { n, mass }) => sum + n * mass, 0);
  const grams = molar / AVOGADRO;
  const volume = crystal.cell.volume * 1e-24;
  return { masses, molar, grams, volume, density: grams / volume };
}
