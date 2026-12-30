import {
  type Centring,
  type Crystal,
  type CrystalSystem,
  elementOf,
  isNonmetal,
  type Neighbour,
  type Shape,
  shapeOf,
} from '../crystal';
import { capital, list, numberWord, subscripts } from '../util/text';
import { neighbourhoodOf } from './atoms';

export const elementName = (symbol: string): string => elementOf(symbol).name.toLowerCase();

const amount = (n: number) =>
  Number.isInteger(n) ? (n === 1 ? '' : String(n)) : n.toFixed(2).replace(/0$/, '');

/** `CaTiO₃` */
export const describeFormula = ({
  formula,
  written,
}: Pick<Crystal, 'formula' | 'written'>): string =>
  subscripts(written ?? formula.map(([symbol, n]) => `${symbol}${amount(n)}`).join(''));

/** “One sodium for every chlorine.” */
export function formulaInWords({ formula }: Pick<Crystal, 'formula'>): string {
  const [only] = formula;
  if (!only) return '';
  if (formula.length === 1) return `Only ${elementName(only[0])} atoms.`;
  if (formula.some(([, n]) => !Number.isInteger(n))) {
    return `${capital(list(formula.map(([symbol]) => elementName(symbol))))} atoms, some of them sharing places.`;
  }
  if (formula.length === 2) {
    const [[p, n], [q, m]] = formula as unknown as [[string, number], [string, number]];
    if (n === 1 && m === 1) return `One ${elementName(p)} for every ${elementName(q)}.`;
    if (n === 1)
      return `${capital(numberWord(m))} ${elementName(q)}s for every ${elementName(p)}.`.replace(
        /(ur|en|um|on|ine)s for/,
        '$1 atoms for',
      );
    if (m === 1)
      return `${capital(numberWord(n))} ${elementName(p)} atoms for every ${elementName(q)}.`;
  }
  return `${capital(list(formula.map(([symbol, n]) => `${numberWord(n)} ${elementName(symbol)}`)))} in every unit.`;
}

export type Bonding = 'ionic' | 'metallic' | 'net' | 'molecules' | 'sheets';

/** What holds a crystal together, as far as elements and charges tell. */
export function bondingOf(crystal: Crystal): Bonding {
  const symbols = crystal.formula.map(([symbol]) => symbol);
  if (symbols.every((symbol) => !isNonmetal(symbol))) return 'metallic';
  if (symbols.some((symbol) => !isNonmetal(symbol))) return 'ionic';
  const hood = neighbourhoodOf(crystal, {});
  // Follow the bonds: a molecule comes to an end, a sheet and a net don't.
  const steps: string[] = [];
  const seen = new Map<number, string>();
  const queue: { index: number; shift: readonly number[] }[] = [{ index: 0, shift: [0, 0, 0] }];
  seen.set(0, '0,0,0');
  for (let i = 0; i < queue.length && i < 400; i++) {
    const { index, shift } = queue[i]!;
    for (const one of hood.of(crystal.atoms[index]!)) {
      const to = one.shift.map((n, k) => n + shift[k]!);
      const before = seen.get(one.atom.index);
      if (before === undefined) {
        seen.set(one.atom.index, to.join());
        queue.push({ index: one.atom.index, shift: to });
      } else if (before !== to.join()) {
        const was = before.split(',').map(Number);
        steps.push(to.map((n, k) => n - was[k]!).join());
      }
    }
  }
  if (steps.length === 0) return 'molecules';
  const ways = steps.map((step) => step.split(',').map(Number));
  const flat = [0, 1, 2].some((k) => ways.every((way) => way[k] === 0));
  return flat ? 'sheets' : 'net';
}

export const BONDING: Readonly<Record<Bonding, { readonly name: string; readonly text: string }>> =
  {
    ionic: {
      name: 'Ionic',
      text: 'Metal atoms have given electrons to the others. That makes the two kinds oppositely charged, and opposite charges attract in all directions.',
    },
    metallic: {
      name: 'Metallic',
      text: 'The atoms share their outer electrons with the whole crystal. The electrons move freely, so metals conduct, and layers can slide, so metals bend.',
    },
    net: {
      name: 'Covalent net',
      text: 'Each atom shares electrons with its neighbours in strong bonds, and the bonds go on through the whole crystal. It is like one huge molecule.',
    },
    sheets: {
      name: 'Covalent sheets',
      text: 'Strong bonds hold the atoms of a sheet together. Between the sheets there is only a weak attraction, so they slide off each other easily.',
    },
    molecules: {
      name: 'Molecules',
      text: 'The atoms are bonded into separate molecules. Only weak attractions hold one molecule to the next, so such crystals are soft and melt easily.',
    },
  };

export const SYSTEMS: Readonly<
  Record<CrystalSystem, { readonly name: string; readonly text: string }>
> = {
  cubic: { name: 'Cubic', text: 'All edges are equal and all corners are right angles.' },
  tetragonal: { name: 'Tetragonal', text: 'A box with a square bottom, and a height of its own.' },
  orthorhombic: {
    name: 'Orthorhombic',
    text: 'A box with right angles and three different edges, like a shoebox.',
  },
  hexagonal: {
    name: 'Hexagonal',
    text: 'Two equal edges at 120°, and a third that stands upright on them.',
  },
  trigonal: {
    name: 'Trigonal',
    text: 'The crystal looks the same after a third of a turn. Its cell can be drawn like a hexagonal one.',
  },
  monoclinic: {
    name: 'Monoclinic',
    text: 'One angle isn’t a right angle: a box pushed over to one side.',
  },
  triclinic: {
    name: 'Triclinic',
    text: 'No equal edges and no right angles: a box pushed over in all directions.',
  },
};

export const CENTRINGS: Readonly<
  Record<Centring, { readonly name: string; readonly text: string; readonly points: number }>
> = {
  P: { name: 'primitive', text: 'Lattice points only at the corners.', points: 1 },
  I: { name: 'body-centred', text: 'One more lattice point in the middle of the cell.', points: 2 },
  F: {
    name: 'face-centred',
    text: 'One more lattice point in the middle of each face.',
    points: 4,
  },
  A: {
    name: 'base-centred',
    text: 'One more lattice point in the middle of two opposite faces.',
    points: 2,
  },
  B: {
    name: 'base-centred',
    text: 'One more lattice point in the middle of two opposite faces.',
    points: 2,
  },
  C: {
    name: 'base-centred',
    text: 'One more lattice point in the middle of two opposite faces.',
    points: 2,
  },
  R: {
    name: 'rhombohedral',
    text: 'Two more lattice points inside, a third and two thirds of the way up.',
    points: 3,
  },
};

/** The shape that neighbours make around an atom, if there are few enough to see one. */
export function shapeAround(
  crystal: Crystal,
  position: readonly [number, number, number],
  neighbours: readonly Neighbour[],
): Shape | null {
  if (neighbours.length < 2) return null;
  const points = neighbours.map(({ atom, shift }) =>
    crystal.cell.toCartesian([
      atom.position[0] + shift[0],
      atom.position[1] + shift[1],
      atom.position[2] + shift[2],
    ]),
  );
  return shapeOf(points, crystal.cell.toCartesian(position));
}
