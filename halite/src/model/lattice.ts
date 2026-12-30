import {
  Cell,
  type CellParameters,
  type Centring,
  type Crystal,
  crystalFromAtoms,
  type CrystalSystem,
  ELEMENTS,
  type PlacedAtom,
  type Vec3,
} from '../crystal';
import { CommandError } from '../commands/types';
import { neighbourhoodOf } from './atoms';

/** Which edges and angles each system leaves free, and what the rest follow. */
export const FREE: Readonly<Record<CrystalSystem, readonly (keyof CellParameters)[]>> = {
  cubic: ['a'],
  tetragonal: ['a', 'c'],
  orthorhombic: ['a', 'b', 'c'],
  hexagonal: ['a', 'c'],
  trigonal: ['a', 'alpha'],
  monoclinic: ['a', 'b', 'c', 'beta'],
  triclinic: ['a', 'b', 'c', 'alpha', 'beta', 'gamma'],
};

/** The fourteen lattices: which centrings each system has. */
export const LATTICES: Readonly<Record<CrystalSystem, readonly Centring[]>> = {
  cubic: ['P', 'I', 'F'],
  tetragonal: ['P', 'I'],
  orthorhombic: ['P', 'C', 'I', 'F'],
  hexagonal: ['P'],
  trigonal: ['P'],
  monoclinic: ['P', 'C'],
  triclinic: ['P'],
};

export const TYPICAL: Readonly<Record<CrystalSystem, CellParameters>> = {
  cubic: { a: 4, b: 4, c: 4, alpha: 90, beta: 90, gamma: 90 },
  tetragonal: { a: 4, b: 4, c: 6, alpha: 90, beta: 90, gamma: 90 },
  orthorhombic: { a: 4, b: 5, c: 6.5, alpha: 90, beta: 90, gamma: 90 },
  hexagonal: { a: 4, b: 4, c: 6, alpha: 90, beta: 90, gamma: 120 },
  trigonal: { a: 4.5, b: 4.5, c: 4.5, alpha: 75, beta: 75, gamma: 75 },
  monoclinic: { a: 4, b: 5, c: 6, alpha: 90, beta: 110, gamma: 90 },
  triclinic: { a: 4, b: 5, c: 6, alpha: 80, beta: 105, gamma: 95 },
};

const STEPS: Readonly<Record<Centring, readonly Vec3[]>> = {
  P: [[0, 0, 0]],
  I: [
    [0, 0, 0],
    [0.5, 0.5, 0.5],
  ],
  F: [
    [0, 0, 0],
    [0, 0.5, 0.5],
    [0.5, 0, 0.5],
    [0.5, 0.5, 0],
  ],
  A: [
    [0, 0, 0],
    [0, 0.5, 0.5],
  ],
  B: [
    [0, 0, 0],
    [0.5, 0, 0.5],
  ],
  C: [
    [0, 0, 0],
    [0.5, 0.5, 0],
  ],
  R: [
    [0, 0, 0],
    [2 / 3, 1 / 3, 1 / 3],
    [1 / 3, 2 / 3, 2 / 3],
  ],
};

export interface LatticeRecipe {
  readonly system: CrystalSystem;
  readonly centring: Centring;
  readonly cell: CellParameters;
  readonly atoms: readonly PlacedAtom[];
}

/** The cell with everything that isn't free set to follow what is. */
export function constrained(system: CrystalSystem, cell: CellParameters): CellParameters {
  const { a, b, c, alpha, beta, gamma } = cell;
  switch (system) {
    case 'cubic':
      return { a, b: a, c: a, alpha: 90, beta: 90, gamma: 90 };
    case 'tetragonal':
      return { a, b: a, c, alpha: 90, beta: 90, gamma: 90 };
    case 'orthorhombic':
      return { a, b, c, alpha: 90, beta: 90, gamma: 90 };
    case 'hexagonal':
      return { a, b: a, c, alpha: 90, beta: 90, gamma: 120 };
    case 'trigonal':
      return { a, b: a, c: a, alpha, beta: alpha, gamma: alpha };
    case 'monoclinic':
      return { a, b, c, alpha: 90, beta, gamma: 90 };
    default:
      return { a, b, c, alpha, beta, gamma };
  }
}

/** Reads `cubic F 5.64 / Na 0 0 0 / Cl 0.5 0 0`. */
export function readRecipe(text: string): LatticeRecipe {
  const [head = '', ...rest] = text.split(/(?<!\d)\/|\/(?!\d)/).map((part) => part.trim());
  const [name = '', letter = 'P', ...numbers] = head.split(/[\s,]+/);
  const system = (Object.keys(FREE) as CrystalSystem[]).find(
    (one) => one.startsWith(name.toLowerCase()) && name,
  );
  if (!system) throw new CommandError(`Say which system: ${Object.keys(FREE).join(', ')}.`);
  const centring = letter.toUpperCase() as Centring;
  if (!LATTICES[system].includes(centring)) {
    throw new CommandError(
      `A ${system} lattice can be ${LATTICES[system].join(', ')}. Others would only be one of these seen differently.`,
    );
  }
  const cell: Record<keyof CellParameters, number> = { ...TYPICAL[system] };
  numbers.forEach((word, i) => {
    const key = FREE[system][i];
    const value = Number(word);
    if (!key || !Number.isFinite(value)) {
      throw new CommandError(
        `A ${system} cell has ${FREE[system].length} numbers of its own: ${FREE[system].join(', ')}.`,
      );
    }
    const isAngle = key.length > 1;
    if (isAngle ? value < 30 || value > 150 : value < 1.5 || value > 60) {
      throw new CommandError(
        isAngle ? 'Angles can be from 30° to 150°.' : 'Edges can be from 1.5 to 60 Å.',
      );
    }
    cell[key] = value;
  });
  const atoms = rest.filter(Boolean).map((part): PlacedAtom => {
    const [symbol = '', ...place] = part.split(/[\s,]+/);
    const element = [...ELEMENTS.keys()].find((one) => one.toLowerCase() === symbol.toLowerCase());
    const position = place.map(toNumber);
    if (!element || position.length !== 3 || !position.every(Number.isFinite)) {
      throw new CommandError(`“${part}” should be an element and three numbers, such as Na 0 0 0.`);
    }
    return { element, position: position as unknown as Vec3 };
  });
  return {
    system,
    centring,
    cell: constrained(system, cell),
    atoms: atoms.length > 0 ? atoms : [{ element: 'Po', position: [0, 0, 0] }],
  };
}

/** `0.25` or `1/4` */
const toNumber = (word: string) => {
  const [n, d = '1'] = word.split('/');
  return Number(n) / Number(d);
};

export function writeRecipe({ system, centring, cell, atoms }: LatticeRecipe): string {
  const round = (x: number) => String(Math.round(x * 1e4) / 1e4);
  return [
    [system, centring, ...FREE[system].map((key) => round(cell[key]))].join(' '),
    ...atoms.map(({ element, position }) => [element, ...position.map(round)].join(' ')),
  ].join(' / ');
}

export function latticeCrystal(text: string): Crystal {
  const { centring, cell: parameters, atoms } = readRecipe(text);
  let cell: Cell;
  try {
    cell = new Cell(parameters);
  } catch {
    throw new CommandError('These angles don’t fit together to a box. Make them more alike.');
  }
  const all: PlacedAtom[] = [];
  for (const { element, position } of atoms) {
    for (const step of STEPS[centring]) {
      const at = position.map((x, i) => (((x + step[i]!) % 1) + 1) % 1) as unknown as Vec3;
      const near = all.find((one) => cell.distance(one.position, at) < 0.7);
      if (near) {
        if (near.element === element && cell.distance(near.position, at) < 0.05) continue;
        throw new CommandError(
          `${element} and ${near.element} are in the same place. Move one of them.`,
        );
      }
      all.push({ element, position: at });
    }
  }
  return crystalFromAtoms('Your lattice', parameters, all);
}

/** What stays the same when a structure is made of other elements: how its atoms are arranged. */
export function fingerprint(crystal: Crystal): string {
  const hood = neighbourhoodOf(crystal, {});
  const sites = crystal.sites
    .map((site) => `${site.multiplicity}:${hood.ofSite(site).length}`)
    .sort();
  return [crystal.system, crystal.centring, crystal.operations.length, ...sites].join(' ');
}
