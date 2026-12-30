import { describe, expect, it } from 'vitest';
import {
  crystalFromAtoms,
  drawnElements,
  isSameGroup,
  kindsIn,
  pointGroup,
  siteSymmetry,
  SPACE_GROUPS,
  operationsFromHall,
  symmetryElements,
  wyckoffLetter,
} from '../../src/crystal';
import { WYCKOFF_TABLE } from '../../src/crystal/wyckoff-table';
import { LIBRARY } from '../../src/data/library';
import { crystalOf } from './helpers';

const plain = (symbol: string) => symbol.normalize('NFC').replace(/\u0305/g, '');

describe('point groups', () => {
  it('are known for every space group', () => {
    const seen = new Set<string>();
    for (const group of SPACE_GROUPS) {
      const { symbol } = pointGroup(operationsFromHall(group.hall));
      expect(symbol, group.name).not.toBe('?');
      seen.add(symbol);
    }
    expect(seen.size).toBe(32);
  });

  it.each([
    ['salt', 'm3m', 48],
    ['quartz', '32', 6],
    ['zinc-blende', '43m', 24],
    ['pyrite', 'm3', 24],
    ['wurtzite', '6mm', 12],
    ['rutile', '4/mmm', 16],
    ['sugar', '2', 2],
  ])('names that of %s', async (id, symbol, order) => {
    const group = pointGroup((await crystalOf(id)).operations);
    expect(plain(group.symbol)).toBe(symbol);
    expect(group.order).toBe(order);
  });
});

describe('site symmetry', () => {
  it('times the number of copies is always all of the symmetry', async () => {
    for (const { id } of LIBRARY) {
      const crystal = await crystalOf(id);
      for (const site of crystal.sites) {
        const atom = crystal.atoms.find((one) => one.site === site)!;
        expect(siteSymmetry(crystal, atom).order * site.multiplicity, `${id} ${site.label}`).toBe(
          crystal.operations.length,
        );
      }
    }
  });

  it('agrees with the International Tables', async () => {
    const at = async (id: string, element: string) => {
      const crystal = await crystalOf(id);
      return plain(
        siteSymmetry(
          crystal,
          crystal.atoms.find(({ site }) => site.element === element)!,
        ).symbol,
      );
    };
    expect(await at('fluorite', 'F')).toBe('43m');
    expect(await at('spinel', 'Al')).toBe('3m');
    expect(await at('corundum', 'O')).toBe('2');
    expect(await at('rutile', 'Ti')).toBe('mmm');
  });
});

it('draws the elements of a cube as textbooks do', async () => {
  const salt = await crystalOf('salt');
  const count = (kind: Parameters<typeof drawnElements>[1]) => {
    const { axes, mirrors } = drawnElements(salt, kind);
    return axes.length + mirrors.length;
  };
  // Through the middle: three axes along edges, four along diagonals, six between, nine mirrors.
  expect(['4', '3', '2', 'mirrors'].map((kind) => count(kind as '4'))).toEqual([3, 4, 6, 9]);
});

describe('symmetry elements', () => {
  const cube = (...atoms: [string, number, number, number][]) =>
    crystalFromAtoms(
      'x',
      { a: 4, b: 4, c: 4, alpha: 90, beta: 90, gamma: 90 },
      atoms.map(([element, ...position]) => ({ element, position })),
    );

  it('of a simple cube are where they should be', () => {
    const found = symmetryElements(cube(['Po', 0, 0, 0]));
    const lines = (order: number) =>
      found.axes.filter((axis) => axis.order === order && !axis.screw);
    // On the four edges and through the middle, along each of three directions.
    expect(lines(4)).toHaveLength(15);
    expect(lines(3)).toHaveLength(4);
    expect(found.centres).toHaveLength(27);
    // Sides and halfway, for three directions, and six that go through edges.
    expect(found.mirrors.filter(({ glide }) => !glide)).toHaveLength(15);
  });

  it('really leave the crystal as it is', async () => {
    const crystal = await crystalOf('quartz');
    const { axes, mirrors, centres } = symmetryElements(crystal);
    expect(kindsIn({ axes, mirrors, centres })).toEqual(['2', 'screws']);
    // The threefold axes of quartz are screws, up the cell.
    expect(axes.some(({ order, screw }) => order === 3 && screw)).toBe(true);
  });
});

describe('Wyckoff letters', () => {
  const lettersOf = async (id: string) => {
    const crystal = await crystalOf(id);
    const standard = operationsFromHall(crystal.spaceGroup!.hall);
    return crystal.sites.map((site) =>
      wyckoffLetter(
        crystal,
        crystal.atoms.find((one) => one.site === site)!,
        WYCKOFF_TABLE,
        standard,
      ),
    );
  };

  it('are those that books give', async () => {
    expect((await lettersOf('salt')).sort()).toEqual(['4a', '4b']);
    expect((await lettersOf('fluorite')).sort()).toEqual(['4a', '8c']);
    expect(await lettersOf('rutile')).toEqual(['2a', '4f']);
    expect(await lettersOf('quartz')).toEqual(['3a', '6c']);
    expect(await lettersOf('copper')).toEqual(['4a']);
    expect((await lettersOf('sunscreen')).sort()).toEqual(['2b', '2b']);
    expect(await lettersOf('chalk')).toEqual(['6b', '6a', '18e']);
  });

  it('are found for every place in a cell that begins where the tables begin', async () => {
    let named = 0;
    for (const { id } of LIBRARY) {
      const crystal = await crystalOf(id);
      if (!crystal.spaceGroup) continue;
      const standard = operationsFromHall(crystal.spaceGroup.hall);
      for (const atom of crystal.atoms) {
        const letter = wyckoffLetter(crystal, atom, WYCKOFF_TABLE, standard);
        if (!isSameGroup(crystal.operations, standard)) expect(letter).toBeNull();
        else {
          expect(letter, `${id} ${atom.site.label}`).not.toBeNull();
          named++;
        }
      }
    }
    expect(named).toBeGreaterThan(300);
  });
});
