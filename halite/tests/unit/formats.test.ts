import { describe, expect, it } from 'vitest';
import { readPoscar, readStructure, readXyz, writePoscar } from '../../src/crystal';
import { LIBRARY } from '../../src/data/library';
import { crystalOf, makeBus } from './helpers';

const SALT = `NaCl
5.64
0 0.5 0.5
0.5 0 0.5
0.5 0.5 0
Na Cl
1 1
Direct
0 0 0
0.5 0.5 0.5
`;

describe('POSCAR', () => {
  it('finds the symmetry of a primitive cell', () => {
    const crystal = readPoscar(SALT, 'salt');
    expect(crystal.atoms).toHaveLength(2);
    // 48 turns and mirrors; the shifts between corners belong to the larger cell.
    expect(crystal.operations).toHaveLength(48);
    expect(crystal.density).toBeCloseTo(2.16, 1);
    expect(crystal.cell.parameters.alpha).toBeCloseTo(60, 6);
  });

  it('reads places in ångströms, constraints, and files without a line of elements', () => {
    const crystal = readPoscar(
      'Cs Cl\n1.0\n4.12 0 0\n0 4.12 0\n0 0 4.12\n1 1\nSelective dynamics\nCartesian\n0 0 0 T T T\n2.06 2.06 2.06 F F F\n',
      'x',
    );
    expect(crystal.atoms.map(({ site }) => site.element)).toEqual(['Cs', 'Cl']);
    expect(crystal.atoms[1]!.position).toEqual([0.5, 0.5, 0.5]);
    expect(crystal.operations).toHaveLength(48);
  });

  it('takes a negative scale as the volume', () => {
    const crystal = readPoscar(SALT.replace('5.64', '-44.85'), 'salt');
    expect(crystal.cell.volume).toBeCloseTo(44.85, 6);
  });

  it('says what is wrong', () => {
    expect(() => readPoscar('x\nhello', 'x')).toThrow(/scale/);
    expect(() => readPoscar(SALT.replace('0.5 0 0.5', '0.5 0'), 'x')).toThrow(/Line 4/);
    expect(() => readPoscar(SALT.replace('Na Cl', '1 1').replace('NaCl', 'salt'), 'x')).toThrow(
      /elements/,
    );
    expect(() => readPoscar(SALT.replace('0.5 0.5 0.5\n', ''), 'x')).toThrow(/place of an atom/);
  });

  it('comes back the same from every crystal in the library', async () => {
    for (const { id } of LIBRARY) {
      const crystal = await crystalOf(id);
      // The format has no place for shared or partly empty sites.
      if (crystal.sites.some(({ occupancy, occupants }) => occupancy < 1 || occupants.length > 1))
        continue;
      const again = readStructure(writePoscar(crystal), `${id}.vasp`);
      expect(again.atoms, id).toHaveLength(crystal.atoms.length);
      expect(again.density, id).toBeCloseTo(crystal.density, 3);
      if (crystal.atoms.length <= 100)
        expect(again.sites.length, id).toBeLessThanOrEqual(crystal.sites.length);
    }
  }, 60_000);
});

describe('XYZ', () => {
  it('reads a cell that is turned in space', () => {
    // Iron, with its cell turned by 30° about z.
    const [c, s] = [2.866 * Math.cos(Math.PI / 6), 2.866 * Math.sin(Math.PI / 6)];
    const text = `2\nLattice="${c} ${s} 0 ${-s} ${c} 0 0 0 2.866" Properties=species:S:1:pos:R:3\nFe 0 0 0\nFe ${(c - s) / 2} ${(c + s) / 2} 1.433\n`;
    const crystal = readXyz(text, 'iron');
    expect(crystal.sites).toHaveLength(1);
    crystal.atoms[1]!.position.forEach((x) => expect(x).toBeCloseTo(0.5, 9));
    expect(crystal.density).toBeCloseTo(7.87, 1);
  });

  it('explains that a molecule has no cell', () => {
    expect(() => readXyz('1\nwater\nO 0 0 0\n', 'x')).toThrow(/molecule/);
  });
});

it('opens by the ending of the name', async () => {
  const { bus, errors, object } = makeBus({
    POSCAR: SALT,
    'mine.vasp': SALT,
    'bad.xyz': '1\n\nO 0 0 0',
  });
  await bus.run('open "mine.vasp"');
  expect(object().name).toBe('mine');
  await bus.run('open "POSCAR"');
  expect(object().name).toBe('POSCAR');
  expect(object().crystal.atoms).toHaveLength(2);
  expect(errors).toEqual([]);
  await bus.run('open "bad.xyz"');
  expect(errors.join()).toMatch(/molecule/);
  await bus.run('open "gone.poscar"');
  expect(errors.join()).toMatch(/isn’t here/);
});

describe('VESTA', () => {
  // As VESTA 3.5 writes it, without the parts about drawing.
  const FILE = `#VESTA_FORMAT_VERSION 3.5.4


CRYSTAL

TITLE
New structure

GROUP
10 2 P 2/m
SYMOP
 0.000000  0.000000  0.000000  1  0  0   0  1  0   0  0  1   1
 0.000000  0.000000  0.000000 -1  0  0   0 -1  0   0  0 -1   1
 0.000000  0.000000  0.000000 -1  0  0   0  1  0   0  0 -1   1
 0.000000  0.000000  0.000000  1  0  0   0 -1  0   0  0  1   1
 -1.0 -1.0 -1.0  0 0 0  0 0 0  0 0 0
TRANM 0
 0.000000  0.000000  0.000000  1  0  0   0  1  0   0  0  1
CELLP
  7.000000   3.000000   5.000000  90.000000  99.000000  90.000000
  0.000000   0.000000   0.000000   0.000000   0.000000   0.000000
STRUC
  1 Ca        Ca1  0.5000   0.000000   0.000000   0.000000    1a     2/m
                            0.000000   0.000000   0.000000  2.00
  2 Ba        Ba1  0.5000   0.000000   0.000000   0.000000    1a     2/m
                            0.000000   0.000000   0.000000  0.00
  3  O         O1  1.0000   0.200000   0.000000   0.300000    2m       m
                            0.000000   0.000000   0.000000 -2.00
  0 0 0 0 0 0 0
THERI 0
  1        Ca1  1.000000
`;

  it('reads the cell, the symmetry, shared places and charges', () => {
    const crystal = readStructure(FILE, 'mine.vesta');
    expect(crystal.name).toBe('mine');
    expect(crystal.spaceGroup?.number).toBe(10);
    expect(crystal.operations).toHaveLength(4);
    expect(crystal.cell.parameters.beta).toBe(99);
    expect(crystal.atoms).toHaveLength(3);
    expect(crystal.sites[0]!.occupants.map(({ element }) => element)).toEqual(['Ca', 'Ba']);
    expect(crystal.sites[1]!.charge).toBe(-2);
  });

  it('says what is wrong', () => {
    expect(() => readStructure('hello', 'x.vesta')).toThrow(/VESTA/);
    expect(() =>
      readStructure(
        '#VESTA_FORMAT_VERSION 3.1.9\n\nCRYSTAL\n\nIMPORT_STRUCTURE\nother.vasp\n',
        'x.vesta',
      ),
    ).toThrow(/other\.vasp/);
  });
});
