import { describe, expect, it } from 'vitest';
import { LIBRARY, searchLibrary } from '../../src/data/library';
import { neighbourhoodOf } from '../../src/model/atoms';
import { countCell, densitySteps } from '../../src/model/count';
import { shapeAround } from '../../src/model/describe';
import { grainFaces, sidesFrom } from '../../src/model/grain';
import { joinsOf } from '../../src/model/joins';
import { fingerprint, latticeCrystal } from '../../src/model/lattice';
import { questionsFor } from '../../src/model/questions';
import { buildScene, measure } from '../../src/model/scene';
import { isRight } from '../../src/ui/panel/answers';
import { crystalOf, objectOf } from './helpers';

const shapeOfSite = async (id: string, label: string, limits = {}) => {
  const crystal = await crystalOf(id);
  const atom = crystal.atoms.find(({ site }) => site.label === label)!;
  return shapeAround(
    crystal,
    atom.position,
    neighbourhoodOf(crystal, limits).of(atom),
  )?.name.toLowerCase();
};

describe('neighbours', () => {
  it.each([
    ['salt', 'Na', 'octahedron'],
    ['diamond', 'C', 'tetrahedron'],
    ['caesium-chloride', 'Cs', 'cube'],
    ['nickeline', 'As', 'trigonal prism'],
    ['copper', 'Cu', 'cuboctahedron'],
    ['fluorite', 'F', 'tetrahedron'],
    ['fluorite', 'Ca', 'cube'],
    ['rutile', 'O', 'triangle'],
    ['perovskite', 'Sr', 'cuboctahedron'],
    ['quartz', 'Si', 'tetrahedron'],
    ['corundum', 'Al', 'octahedron'],
  ])('in %s, those of %s make a %s', async (id, label, shape) => {
    expect(await shapeOfSite(id, label)).toContain(shape);
  });

  it('always fit the formula: contacts are counted from both ends', async () => {
    for (const id of [
      'salt',
      'fluorite',
      'rutile',
      'zinc-blende',
      'quartz',
      'cuprite',
      'corundum',
    ]) {
      const crystal = await crystalOf(id);
      const hood = neighbourhoodOf(crystal, {});
      const contacts = (sign: number) =>
        crystal.atoms
          .filter(({ site }) => (site.charge ?? 0) * sign > 0)
          .reduce((sum, atom) => sum + hood.of(atom).length, 0);
      expect(contacts(1), id).toBe(contacts(-1));
    }
  });
});

describe('counting', () => {
  it('finds 8 corners and 6 faces of a cube of copper, and a whole number in all', async () => {
    const [row] = countCell(await crystalOf('copper'));
    expect(row).toMatchObject({ corner: 8, face: 6, edge: 0, inside: 0, total: 4 });
  });

  it('adds up to what the cell holds, for every structure', async () => {
    for (const { id } of LIBRARY) {
      const crystal = await crystalOf(id);
      for (const { element, total } of countCell(crystal)) {
        const held = crystal.atoms.reduce(
          (sum, { site }) =>
            sum + (site.occupants.find((one) => one.element === element)?.occupancy ?? 0),
          0,
        );
        expect(Math.abs(total - held), `${element} in ${id}`).toBeLessThan(0.02);
      }
      expect(densitySteps(crystal).density).toBeCloseTo(crystal.density, 3);
    }
  });
});

describe('solids', () => {
  it('are joined as books say', async () => {
    const joins = async (id: string, element: string) =>
      [...joinsOf(await crystalOf(id), [element], {}).values()][0]!;
    expect(await joins('perovskite', 'Ti')).toMatchObject({ corners: 6, edges: 0, faces: 0 });
    expect(await joins('rutile', 'Ti')).toMatchObject({ corners: 8, edges: 2, faces: 0 });
    expect(await joins('quartz', 'Si')).toMatchObject({ corners: 4, edges: 0, faces: 0 });
    expect(await joins('salt', 'Na')).toMatchObject({ edges: 12, corners: 6 });
    expect((await joins('nickeline', 'Ni')).faces).toBe(2);
  });
});

describe('grains', () => {
  it('have the faces that crystals of them have', async () => {
    const faces = async (id: string) =>
      grainFaces(await crystalOf(id), sidesFrom(LIBRARY.find((one) => one.id === id)!.faces!));
    const salt = await faces('salt');
    expect(salt).toHaveLength(6);
    expect(salt.every(({ corners }) => corners.length === 4)).toBe(true);
    expect(await faces('diamond')).toHaveLength(8);
  });
});

describe('lattices', () => {
  it('with atoms in them are recognized', async () => {
    for (const [recipe, id] of [
      ['cubic F 5.6 / Na 0 0 0 / Cl 0.5 0 0', 'salt'],
      ['cubic F 3.5 / C 0 0 0 / C 1/4 1/4 1/4', 'diamond'],
      ['cubic P 4 / Cs 0 0 0 / Cl 0.5 0.5 0.5', 'caesium-chloride'],
      ['cubic I 3 / W 0 0 0', 'iron'],
    ] as const) {
      expect(fingerprint(latticeCrystal(recipe)), id).toBe(fingerprint(await crystalOf(id)));
    }
  });

  it('say what is wrong', () => {
    expect(() => latticeCrystal('cubic C 4')).toThrow(/P, I, F/);
    expect(() => latticeCrystal('cubic P 4 / Na 0 0 0 / Cl 0 0 0')).toThrow(/same place/);
  });
});

describe('questions', () => {
  it('have their right answer among the choices, for every structure', async () => {
    for (const { id } of LIBRARY) {
      const questions = questionsFor(await objectOf(id));
      expect(questions.length, id).toBeGreaterThan(0);
      for (const { choices, right } of questions) {
        expect(choices, id).toContain(right);
        expect(new Set(choices).size).toBe(choices.length);
      }
    }
  });

  it('of lessons are marked kindly', () => {
    expect(isRight('6', '6')).toBe(true);
    expect(isRight(' Octahedron.', 'octahedron')).toBe(true);
    expect(isRight('2,82 Å', '2.82')).toBe(true);
    expect(isRight('2.7', '2.82')).toBe(false);
    expect(isRight('', '6')).toBe(false);
  });
});

describe('the scene', () => {
  it('shows a cell as textbooks do, with atoms at all corners, edges and faces', async () => {
    expect(buildScene(await objectOf('salt')).balls).toHaveLength(27);
    expect(buildScene(await objectOf('salt', { boundary: false })).balls).toHaveLength(8);
    expect(buildScene(await objectOf('copper')).balls).toHaveLength(14);
  });

  it('completes molecules and solids that reach out of it', async () => {
    const solids = buildScene(await objectOf('salt', { polyhedra: ['Na'] }));
    expect(solids.balls.length).toBeGreaterThan(27);
    expect(solids.patches.length).toBe(14 * 8);
  });

  it('measures across cells', () => {
    expect(
      measure([
        [0, 0, 0],
        [3, 4, 0],
      ]).text,
    ).toMatch(/^5\.0+ Å$/);
    expect(
      measure([
        [1, 0, 0],
        [0, 0, 0],
        [0, 1, 0],
      ]).text,
    ).toMatch(/^90\.0*°$/);
  });
});

describe('searching', () => {
  it.each([
    ['pencil', 'graphite'],
    ['rust', 'rust'],
    ['TiO2', 'rutile'],
    ['NaCl', 'salt'],
    ['tooth', 'enamel'],
    ['fools gold', 'pyrite'],
    ['SiO2', 'quartz'],
    ['chip', 'silicon'],
  ])('finds %s', (words, id) => {
    expect(
      searchLibrary(words)
        .slice(0, 3)
        .map((entry) => entry.id),
    ).toContain(id);
  });
});
