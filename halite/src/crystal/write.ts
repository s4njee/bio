import { elementOf } from './elements';
import type { Crystal } from './crystal';
import type { Vec3 } from './cell';
import { formatOperation } from './symmetry';

const quote = (text: string) => `'${text.replace(/[\r\n']/g, ' ')}'`;
const number = (x: number) => String(Math.round(x * 1e5) / 1e5);

/** A crystal as a CIF file, with its symmetry and the atoms that aren't copies. */
export function writeCif(crystal: Crystal): string {
  const { cell, sites, operations, citation, cod } = crystal;
  const { a, b, c, alpha, beta, gamma } = cell.parameters;
  return [
    `data_${crystal.name.replace(/[^\w-]+/g, '_')}`,
    '# Written by Halite',
    `_chemical_name_common ${quote(crystal.name)}`,
    `_chemical_formula_sum ${quote(crystal.formula.map(([symbol, n]) => `${symbol}${n === 1 ? '' : number(n)}`).join(' '))}`,
    ...(citation ? [`_publ_section_references ${quote(citation)}`] : []),
    ...(cod ? [`_cod_database_code ${cod}`] : []),
    `_cell_length_a ${number(a)}`,
    `_cell_length_b ${number(b)}`,
    `_cell_length_c ${number(c)}`,
    `_cell_angle_alpha ${number(alpha)}`,
    `_cell_angle_beta ${number(beta)}`,
    `_cell_angle_gamma ${number(gamma)}`,
    `_cell_formula_units_Z ${crystal.z}`,
    ...(crystal.spaceGroupName
      ? [`_space_group_name_H-M_alt ${quote(crystal.spaceGroupName)}`]
      : []),
    'loop_',
    '_space_group_symop_operation_xyz',
    ...operations.map((one) => quote(formatOperation(one))),
    'loop_',
    '_atom_site_label',
    '_atom_site_type_symbol',
    '_atom_site_fract_x',
    '_atom_site_fract_y',
    '_atom_site_fract_z',
    '_atom_site_occupancy',
    ...sites.flatMap(({ label, occupants, position }) =>
      occupants.map(({ element, occupancy }, i) =>
        [
          i === 0 ? label : `${label}${element}`,
          element,
          ...position.map(number),
          number(occupancy),
        ].join(' '),
      ),
    ),
    '',
  ].join('\n');
}

/** Atoms with their places in ångströms, which every chemistry program reads. */
export function writeXyz(
  name: string,
  atoms: readonly { element: string; position: Vec3 }[],
): string {
  const rows = atoms.map(({ element, position }) =>
    [elementOf(element).symbol.padEnd(2), ...position.map((x) => x.toFixed(5).padStart(12))].join(
      ' ',
    ),
  );
  return [String(atoms.length), name.replace(/\s+/g, ' '), ...rows, ''].join('\n');
}
