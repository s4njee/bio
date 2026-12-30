import { describe, expect, it } from 'vitest';
import {
  centringOf,
  closeGroup,
  findSpaceGroup,
  formatOperation,
  keyOf,
  operationsFromHall,
  parseOperation,
  SPACE_GROUPS,
  systemOf,
} from '../../src/crystal';

/** Operations of each point group, by the first and last number of its space groups. */
const ORDERS: readonly (readonly [number, number, number])[] = [
  [1, 1, 1],
  [2, 2, 2],
  [3, 9, 2],
  [10, 15, 4],
  [16, 46, 4],
  [47, 74, 8],
  [75, 82, 4],
  [83, 88, 8],
  [89, 122, 8],
  [123, 142, 16],
  [143, 146, 3],
  [147, 148, 6],
  [149, 161, 6],
  [162, 167, 12],
  [168, 174, 6],
  [175, 176, 12],
  [177, 190, 12],
  [191, 194, 24],
  [195, 199, 12],
  [200, 206, 24],
  [207, 220, 24],
  [221, 230, 48],
];
const LATTICE = { P: 1, A: 2, B: 2, C: 2, I: 2, F: 4, R: 3 } as const;

const systemByNumber = (n: number) =>
  n < 3
    ? 'triclinic'
    : n < 16
      ? 'monoclinic'
      : n < 75
        ? 'orthorhombic'
        : n < 143
          ? 'tetragonal'
          : n < 168
            ? 'trigonal'
            : n < 195
              ? 'hexagonal'
              : 'cubic';

describe('space groups', () => {
  it('has all 230, each different', () => {
    expect(SPACE_GROUPS).toHaveLength(230);
    const all = SPACE_GROUPS.map(({ hall }) =>
      operationsFromHall(hall).map(keyOf).sort().join(';'),
    );
    expect(new Set(all).size).toBe(230);
  });

  it.each(SPACE_GROUPS.map((g) => [g.number, g.name, g.hall] as const))(
    '%i %s has the right order, system and centring',
    (number, name, hall) => {
      const operations = operationsFromHall(hall);
      const point = ORDERS.find(([from, to]) => number >= from && number <= to)![2];
      const letter = name.charAt(0) as keyof typeof LATTICE;
      expect(operations).toHaveLength(point * LATTICE[letter]);
      expect(systemOf(operations)).toBe(systemByNumber(number));
      expect(centringOf(operations)).toBe(letter);
      expect(closeGroup(operations)).toHaveLength(operations.length);
    },
  );

  // General positions from International Tables, volume A: one that only this group has.
  it.each([
    [14, '-x,y+1/2,-z+1/2'],
    [62, 'x+1/2,-y+1/2,-z+1/2'],
    [136, '-y+1/2,x+1/2,z+1/2'],
    [141, '-y+1/4,x+3/4,z+1/4'],
    [152, 'x-y,-y,-z+2/3'],
    [178, '-y,-x,-z+5/6'],
    [186, 'y,x,z+1/2'],
    [194, 'x-y,x,z+1/2'],
    [205, '-x+1/2,-y,z+1/2'],
    [227, 'y+3/4,x+1/4,-z+1/2'],
  ])('%i has %s', (number, text) => {
    const keys = operationsFromHall(SPACE_GROUPS[number - 1]!.hall).map(keyOf);
    expect(keys).toContain(keyOf(parseOperation(text)));
  });

  it('finds groups by name and number', () => {
    expect(findSpaceGroup('F m -3 m')?.number).toBe(225);
    expect(findSpaceGroup('Fm-3m')?.number).toBe(225);
    expect(findSpaceGroup('Fm3m')?.number).toBe(225);
    expect(findSpaceGroup('P21/c')?.number).toBe(14);
    expect(findSpaceGroup('R -3 c :H')?.number).toBe(167);
    expect(findSpaceGroup(194)?.name).toBe('P 63/m m c');
    expect(findSpaceGroup('nonsense')).toBeNull();
  });
});

describe('operations', () => {
  it.each(['x,y,z', '-y+1/2,x-y,z+1/3', 'y+3/4,x+1/4,-z+1/2'])('reads and writes %s', (text) => {
    expect(formatOperation(parseOperation(text))).toBe(
      { '-y+1/2,x-y,z+1/3': '-y+1/2,x-y,z+1/3' }[text] ?? text,
    );
  });
  it('reads other ways of writing them', () => {
    const plain = keyOf(parseOperation('-x+1/2,y,z'));
    for (const text of ["'1/2-x, y, z'", '.5-X,Y,Z', '-x+0.5,+y,z']) {
      expect(keyOf(parseOperation(text))).toBe(plain);
    }
    expect(() => parseOperation('x,y')).toThrow('not a symmetry operation');
    expect(() => parseOperation('x,y,q')).toThrow('not a symmetry operation');
  });
});
