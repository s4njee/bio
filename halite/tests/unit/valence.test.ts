import { describe, expect, it } from 'vitest';
import {
  bondValence,
  formatIndices,
  lengthSpread,
  levelsOf,
  Neighbourhood,
  splitsOf,
  valenceSum,
} from '../../src/crystal';
import { crystalOf } from './helpers';

const sumsOf = async (id: string) => {
  const crystal = await crystalOf(id);
  return Object.fromEntries(
    crystal.sites.map((site) => [
      site.label,
      valenceSum(
        crystal,
        crystal.atoms.find((atom) => atom.site === site)!,
      ),
    ]),
  );
};

describe('bond valence', () => {
  it('is one at the listed length and falls with distance', () => {
    expect(bondValence('Na', 1, 'Cl', 2.15)).toBeCloseTo(1, 9);
    expect(bondValence('Na', 1, 'Cl', 2.52)).toBeCloseTo(Math.exp(-1), 9);
    expect(bondValence('Xe', 2, 'F', 2)).toBeNull();
  });

  it.each([
    ['salt', 'Na', 1],
    ['magnesia', 'Mg', 2],
    ['corundum', 'Al', 3],
    ['fluorite', 'Ca', 2],
    ['zinc-blende', 'Zn', 2],
    ['chalk', 'C', 4],
  ])('comes close to the charge in %s', async (id, label, charge) => {
    const sums = await sumsOf(id);
    const sum = Object.entries(sums).find(([name]) => name.replace(/\d+$/, '') === label)![1];
    expect(sum).toBeGreaterThan(charge * 0.88);
    expect(sum).toBeLessThan(charge * 1.12);
  });

  it('has nothing to say about metals and bonds without charges', async () => {
    expect(Object.values(await sumsOf('gold'))).toEqual([null]);
    expect(Object.values(await sumsOf('diamond'))).toEqual([null]);
  });

  it('measures how uneven distances are', () => {
    const near = (distance: number) => ({ distance }) as never;
    expect(lengthSpread([near(2), near(2)])).toBe(0);
    expect(lengthSpread([near(1.9), near(2.1)])).toBeCloseTo(5, 9);
  });
});

describe('planes of atoms', () => {
  it('counts atoms by area', async () => {
    const gold = await crystalOf('gold');
    const a = gold.cell.parameters.a / 10;
    // From textbooks: 2/a² on cube faces, 4/(√3 a²) on the close-packed plane.
    expect(levelsOf(gold, [1, 0, 0])[0]!.density).toBeCloseTo(2 / a ** 2, 6);
    expect(levelsOf(gold, [1, 1, 1])[0]!.density).toBeCloseTo(4 / Math.sqrt(3) / a ** 2, 6);
    expect(levelsOf(gold, [1, 1, 0])[0]!.density).toBeCloseTo(Math.SQRT2 / a ** 2, 6);
  });

  it('separates sheets of one kind of ion', async () => {
    const levels = levelsOf(await crystalOf('fluorite'), [1, 1, 1]);
    expect(levels.map(({ contents }) => contents[0]![0]).sort()).toEqual(['Ca', 'F', 'F']);
  });

  it.each([
    ['salt', '(100)'],
    ['diamond', '(111)'],
    ['silicon', '(111)'],
    ['fluorite', '(111)'],
    ['graphite', '(001)'],
    ['chalk', '(104)'],
    ['rutile', '(110)'],
    ['cadmium-iodide', '(001)'],
    ['magnesia', '(100)'],
  ])('finds where %s is known to split', async (id, plane) => {
    const crystal = await crystalOf(id);
    const [first] = splitsOf(crystal, new Neighbourhood(crystal, {}));
    expect(formatIndices(first!.hkl)).toBe(plane);
  });
});
