import { describe, expect, it } from 'vitest';
import {
  closePacking,
  holesOf,
  mainPacking,
  packingEfficiency,
  recognizeStack,
  stackCrystal,
  stackMistake,
  touchingRadius,
} from '../../src/crystal';
import { neighbourhoodOf } from '../../src/model/atoms';
import { crystalOf } from './helpers';

describe('close packing', () => {
  it.each([
    ['copper', 'Cu', 'cubic'],
    ['gold', 'Au', 'cubic'],
    ['magnesium', 'Mg', 'hexagonal'],
    ['salt', 'Cl', 'cubic'],
    ['zinc-blende', 'S', 'cubic'],
    ['wurtzite', 'S', 'hexagonal'],
    ['nickeline', 'As', 'hexagonal'],
    ['cadmium-iodide', 'I', 'hexagonal'],
  ])('is found in %s', async (id, element, kind) => {
    expect(closePacking(await crystalOf(id), element)?.kind).toBe(kind);
  });

  it.each(['iron', 'polonium', 'diamond', 'caesium-chloride', 'quartz'])(
    'is not found in %s',
    async (id) => {
      expect(mainPacking(await crystalOf(id))).toBeNull();
    },
  );

  it('has one octahedral and two tetrahedral holes for each ball', async () => {
    for (const [id, element, balls] of [
      ['copper', 'Cu', 4],
      ['magnesium', 'Mg', 2],
    ] as const) {
      const holes = holesOf(await crystalOf(id), element);
      expect(holes.filter(({ kind }) => kind === 'octahedral')).toHaveLength(balls);
      expect(holes.filter(({ kind }) => kind === 'tetrahedral')).toHaveLength(2 * balls);
    }
  });

  it.each([
    ['salt', 'Cl', 4, 0],
    ['zinc-blende', 'S', 0, 4],
    ['lithium-oxide', 'O', 0, 8],
    ['nickeline', 'As', 2, 0],
    ['wurtzite', 'S', 0, 2],
    ['cadmium-iodide', 'I', 1, 0],
  ])('has the right holes filled in %s', async (id, element, octahedral, tetrahedral) => {
    const filled = holesOf(await crystalOf(id), element).filter(({ filledBy }) => filledBy);
    expect([
      filled.filter(({ kind }) => kind === 'octahedral').length,
      filled.filter(({ kind }) => kind === 'tetrahedral').length,
    ]).toEqual([octahedral, tetrahedral]);
  });

  it.each([
    ['copper', 74.05],
    ['iron', 68.02],
    ['polonium', 52.36],
    ['diamond', 34.01],
    ['magnesium', 74.05],
  ])('fills the space of %s to %f percent', async (id, percent) => {
    const crystal = await crystalOf(id);
    const radius = touchingRadius(crystal);
    expect(100 * packingEfficiency(crystal, () => radius)).toBeCloseTo(percent, 0);
  });
});

describe('stacks', () => {
  it.each([
    ['ABC', 'none', 'copper'],
    ['AB', 'none', 'magnesium'],
    ['ABC', 'octahedral', 'salt'],
    ['ABC', 'tetrahedral-half', 'zinc-blende'],
    ['ABC', 'tetrahedral', 'lithium-oxide'],
    ['AB', 'octahedral', 'nickeline'],
    ['AB', 'tetrahedral-half', 'wurtzite'],
  ] as const)('%s with %s filled is %s', (layers, filling, id) => {
    expect(recognizeStack({ layers, filling })?.id).toBe(id);
  });

  it('come out with the neighbours of the real structure', () => {
    const near = (layers: string, filling: Parameters<typeof stackCrystal>[0]['filling']) => {
      const crystal = stackCrystal({ layers, filling }, 'Cl', 'Na', 3.99);
      const hood = neighbourhoodOf(crystal, {});
      return crystal.sites
        .map((site) => `${site.element}${hood.ofSite(site).length}`)
        .filter((one, i, all) => all.indexOf(one) === i)
        .sort();
    };
    expect(near('ABC', 'octahedral')).toEqual(['Cl6', 'Na6']);
    expect(near('ABC', 'tetrahedral-half')).toEqual(['Cl4', 'Na4']);
    expect(near('ABC', 'tetrahedral')).toEqual(['Cl8', 'Na4']);
    expect(near('AB', 'octahedral')).toEqual(['Cl6', 'Na6']);
    expect(near('AB', 'tetrahedral-half')).toEqual(['Cl4', 'Na4']);
  });

  it('can’t have a layer right over another of the same letter', () => {
    expect(stackMistake('AAB')).toMatch(/\w/);
    expect(stackMistake('ABX')).toMatch(/\w/);
    expect(stackMistake('ABCB')).toBeNull();
  });
});
