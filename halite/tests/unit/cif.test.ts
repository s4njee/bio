import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCrystal, readCif, writeCif, writeXyz } from '../../src/crystal';
import { LIBRARY, loadEntry } from '../../src/data/library';

const CELL = `data_x
_cell_length_a 5.64(1)
_cell_length_b 5.64(1)
_cell_length_c 5.64(1)
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
`;
const ATOMS = `loop_
_atom_site_label
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
Na1 0 0 0
Cl1 0.5(2) 0.5 0.5
`;

describe('CIF files', () => {
  it('are read with uncertainties, names in place of operations, and no element column', () => {
    const salt = buildCrystal(
      readCif(`${CELL}_symmetry_space_group_name_H-M 'F m -3 m'\n${ATOMS}`, 'x'),
    );
    expect(salt.atoms).toHaveLength(8);
    expect(salt.formula).toEqual([
      ['Na', 1],
      ['Cl', 1],
    ]);
  });

  it('are read with only a number for the space group', () => {
    expect(
      buildCrystal(readCif(`${CELL}_symmetry_Int_Tables_number 225\n${ATOMS}`, 'x')).atoms,
    ).toHaveLength(8);
  });

  it('are read with operations that are written out', () => {
    const text = `${CELL}loop_\n_symmetry_equiv_pos_as_xyz\nx,y,z\n'x, y+1/2, z+1/2'\n'1/2+x, y, 1/2+z'\n'x+1/2,y+1/2,z'\n${ATOMS}`;
    expect(buildCrystal(readCif(text, 'x')).atoms).toHaveLength(8);
  });

  it('put elements that share a place on one site', () => {
    const text = `${CELL}_symmetry_space_group_name_H-M 'F m -3 m'\nloop_\n_atom_site_label\n_atom_site_type_symbol\n_atom_site_fract_x\n_atom_site_fract_y\n_atom_site_fract_z\n_atom_site_occupancy\nM1 Cu 0 0 0 0.75\nM2 Au 0 0 0 0.25\n`;
    const alloy = buildCrystal(readCif(text, 'x'));
    expect(alloy.sites).toHaveLength(1);
    expect(alloy.sites[0]!.occupants.map(({ element }) => element)).toEqual(['Cu', 'Au']);
  });

  it('say in plain words what is wrong with them', () => {
    expect(() => readCif('hello', 'x')).toThrow(/CIF|crystal/i);
    expect(() => readCif(`${CELL}_symmetry_Int_Tables_number 225\n`, 'x')).toThrow(/atom/i);
    expect(() => readCif(`data_x\n${ATOMS}`, 'x')).toThrow(/cell/i);
  });

  it('come back the same after they were written', async () => {
    for (const id of ['quartz', 'chalk', 'enamel', 'magnetite', 'sugar']) {
      const crystal = await loadEntry(LIBRARY.find((one) => one.id === id)!);
      const again = buildCrystal(readCif(writeCif(crystal), id));
      expect(again.atoms.length, id).toBe(crystal.atoms.length);
      expect(again.density).toBeCloseTo(crystal.density, 2);
    }
  });

  it('can be written as XYZ', () => {
    const lines = writeXyz('salt', [
      { element: 'Na', position: [0, 0, 0] },
      { element: 'Cl', position: [2.82, 0, 0] },
    ])
      .trim()
      .split('\n');
    expect(lines[0]).toBe('2');
    expect(lines).toHaveLength(4);
  });

  it('of the library name their source', () => {
    for (const { id } of LIBRARY)
      expect(readFileSync(`library/${id}.cif`, 'utf8'), id).toMatch(
        /_journal_name_full|_publ_author_name/,
      );
  });
});
