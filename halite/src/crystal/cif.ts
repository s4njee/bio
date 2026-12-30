import type { CellParameters, Vec3 } from './cell';
import { readElement } from './elements';
import { findSpaceGroup, operationsFromHall, type SpaceGroup } from './space-groups';
import { type Operation, parseOperation, SymmetryError } from './symmetry';
import type { Displacement } from './thermal';

/** What is wrong with a file, in words for whoever opened it. */
export class CifError extends Error {}

export interface CifSite {
  readonly label: string;
  readonly element: string;
  readonly charge: number | null;
  readonly position: Vec3;
  readonly occupancy: number;
  readonly displacement?: Displacement;
}

export interface CifStructure {
  readonly name: string;
  readonly cell: CellParameters;
  readonly spaceGroup: SpaceGroup | null;
  /** The name as the file has it, which may be of an unusual setting. */
  readonly spaceGroupName: string | null;
  readonly operations: readonly Operation[];
  readonly sites: readonly CifSite[];
  /** Formula units in the cell, if the file says so. */
  readonly z: number | null;
  readonly citation: string | null;
  /** The number of its entry in the Crystallography Open Database. */
  readonly cod: string | null;
}

interface Token {
  readonly text: string;
  readonly quoted: boolean;
  readonly line: number;
}

type Block = Map<string, readonly Token[]>;

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  const lines = text.split(/\r\n?|\n/);
  for (let i = 0; i < lines.length; i++) {
    let rest = lines[i]!;
    const line = i + 1;
    if (rest.startsWith(';')) {
      const held = [rest.slice(1)];
      while (++i < lines.length && !lines[i]!.startsWith(';')) held.push(lines[i]!);
      if (i >= lines.length) throw new CifError(`The text that begins on line ${line} never ends.`);
      tokens.push({ text: held.join('\n').trim(), quoted: true, line });
      rest = lines[i]!.slice(1);
    }
    while ((rest = rest.trimStart())) {
      if (rest.startsWith('#')) break;
      // A quote ends only where white space follows, so that O5' can be quoted.
      const [whole, , quoted] = /^(['"])(.*?)\1(?=\s|$)/.exec(rest) ?? [];
      if (whole !== undefined) tokens.push({ text: quoted!, quoted: true, line });
      const taken = whole ?? /^\S+/.exec(rest)![0];
      if (whole === undefined) tokens.push({ text: taken, quoted: false, line });
      rest = rest.slice(taken.length);
    }
  }
  return tokens;
}

function readBlocks(text: string): Block[] {
  const tokens = tokenize(text);
  const blocks: Block[] = [];
  let block: Block | null = null;
  const isWord = (token: Token | undefined, word: RegExp) =>
    !!token && !token.quoted && word.test(token.text);
  const SPECIAL = /^(_|loop_$|data_|save_|global_$)/i;
  for (let i = 0; i < tokens.length;) {
    const token = tokens[i]!;
    if (isWord(token, /^data_/i)) {
      blocks.push((block = new Map()));
      i++;
    } else if (isWord(token, /^loop_$/i)) {
      const names: string[] = [];
      while (isWord(tokens[++i], /^_/)) names.push(tokens[i]!.text.toLowerCase());
      const columns = names.map((): Token[] => []);
      let n = 0;
      for (; i < tokens.length && !isWord(tokens[i], SPECIAL); i++) {
        columns[n++ % names.length]!.push(tokens[i]!);
      }
      if (names.length > 0 && n % names.length !== 0) {
        throw new CifError(
          `The table on line ${token.line} has ${names.length} columns, but its last row is not full.`,
        );
      }
      names.forEach((name, k) => block?.set(name, columns[k]!));
    } else if (isWord(token, /^_/)) {
      const value = tokens[i + 1];
      if (!value || isWord(value, SPECIAL)) {
        i++;
        continue;
      }
      block?.set(token.text.toLowerCase(), [value]);
      i += 2;
    } else i++;
  }
  return blocks;
}

/** `5.6402(3)` is 5.6402, with the uncertainty of the last digit in brackets. */
function toNumber(token: Token | undefined, what: string): number {
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(?:\(\d+\))?$/i.exec(token?.text ?? '');
  if (match) return Number(match[1]);
  if (!token) throw new CifError(`The file doesn’t say ${what}.`);
  throw new CifError(`Line ${token.line}: ${what} should be a number, not “${token.text}”.`);
}

const known = (token: Token | undefined) =>
  token && (token.quoted || !/^[.?]$/.test(token.text)) && token.text ? token : undefined;

/** Reads a crystal structure from the text of a CIF file. */
export function readCif(text: string, fallbackName = 'Structure'): CifStructure {
  if (!/data_|_cell_length_a/i.test(text)) {
    throw new CifError('This doesn’t look like a CIF file.');
  }
  const blocks = readBlocks(/^\s*data_/im.test(text) ? text : `data_\n${text}`);
  const block =
    blocks.find((one) => one.has('_atom_site_fract_x') && one.has('_cell_length_a')) ??
    blocks.find((one) => one.has('_cell_length_a'));
  if (!block) throw new CifError('The file has no unit cell in it (_cell_length_a).');

  const first = (...names: string[]) => {
    for (const name of names) {
      const found = known(block.get(name)?.[0]);
      if (found) return found;
    }
    return undefined;
  };
  const size = (edge: string) => toNumber(first(`_cell_length_${edge}`), `how long ${edge} is`);
  const angle = (name: string) => {
    const token = first(`_cell_angle_${name}`);
    return token ? toNumber(token, `the angle ${name}`) : 90;
  };
  const cell: CellParameters = {
    a: size('a'),
    b: size('b'),
    c: size('c'),
    alpha: angle('alpha'),
    beta: angle('beta'),
    gamma: angle('gamma'),
  };

  const groupName = first('_space_group_name_h-m_alt', '_symmetry_space_group_name_h-m')?.text;
  const number = first('_space_group_it_number', '_symmetry_int_tables_number')?.text;
  const spaceGroup =
    findSpaceGroup(Number(number) || 0) ?? (groupName ? findSpaceGroup(groupName) : null);
  const operations = readOperations(block, first, spaceGroup, groupName);

  const sites = readSites(block);
  if (sites.length === 0) {
    throw new CifError('The file has a unit cell but no atoms in it (_atom_site_fract_x).');
  }
  const z = first('_cell_formula_units_z');
  return {
    name:
      first(
        '_chemical_name_common',
        '_chemical_name_mineral',
        '_chemical_name_systematic',
      )?.text.replace(/\s+/g, ' ') ?? fallbackName,
    cell,
    spaceGroup,
    spaceGroupName: groupName ?? spaceGroup?.name ?? null,
    operations,
    sites,
    z: z && Number(z.text) > 0 ? Number(z.text) : null,
    citation: readCitation(block, first),
    cod: first('_cod_database_code', '_cod_original_cell_volume_code')?.text ?? null,
  };
}

function readOperations(
  block: Block,
  first: (...names: string[]) => Token | undefined,
  group: SpaceGroup | null,
  groupName: string | undefined,
): readonly Operation[] {
  const listed =
    block.get('_space_group_symop_operation_xyz') ?? block.get('_symmetry_equiv_pos_as_xyz');
  if (listed?.some(known)) {
    return listed.map((token) => {
      try {
        return parseOperation(token.text);
      } catch (error) {
        if (!(error instanceof SymmetryError)) throw error;
        throw new CifError(`Line ${token.line}: ${error.message}`);
      }
    });
  }
  const hall = first('_space_group_name_hall', '_symmetry_space_group_name_hall');
  try {
    if (hall) return operationsFromHall(hall.text);
  } catch (error) {
    if (!(error instanceof SymmetryError) || !group) throw error;
  }
  if (group) return operationsFromHall(group.hall);
  if (groupName) {
    throw new CifError(
      `The file lists no symmetry operations, and Halite doesn’t know the space group “${groupName}”.`,
    );
  }
  throw new CifError('The file doesn’t say what symmetry the crystal has.');
}

function readSites(block: Block): CifSite[] {
  const column = (name: string) => block.get(`_atom_site_${name}`);
  const [x, y, z] = ['fract_x', 'fract_y', 'fract_z'].map(column);
  if (!x || !y || !z) return [];
  const labels = column('label');
  const types = column('type_symbol');
  const occupancies = column('occupancy');
  const numbers = new Map(
    block
      .get('_atom_type_symbol')
      ?.map((token, i) => [token.text, known(block.get('_atom_type_oxidation_number')?.[i])?.text]),
  );
  const displacementOf = readDisplacements(block);
  const sites: CifSite[] = [];
  x.forEach((token, i) => {
    // Atoms that nobody could find are listed without a place.
    if (![x[i], y[i], z[i]].every(known)) return;
    const type = known(types?.[i])?.text;
    const label = known(labels?.[i])?.text ?? type ?? `Atom${i + 1}`;
    const element = readElement(type ?? label) ?? readElement(label);
    if (!element) {
      throw new CifError(`Line ${token.line}: Halite doesn’t know the element of “${label}”.`);
    }
    const occupancy = known(occupancies?.[i]) ? toNumber(occupancies![i], 'the occupancy') : 1;
    if (occupancy <= 0) return;
    const [, size, sign] = /^[a-z]+(\d*)([+-])/i.exec(type ?? '') ?? [];
    const listed = Number(numbers.get(type ?? ''));
    const displacement = displacementOf(label, i);
    sites.push({
      label,
      element,
      charge: sign ? Number(size || 1) * (sign === '-' ? -1 : 1) : listed || null,
      position: [x[i], y[i], z[i]].map((one) => toNumber(one, 'a position')) as unknown as Vec3,
      occupancy,
      ...(displacement ? { displacement } : {}),
    });
  });
  return sites;
}

/** How much each atom shakes. Many files say it wrongly or not at all, which is no reason not to open them. */
function readDisplacements(block: Block) {
  const PER_B = 1 / (8 * Math.PI ** 2);
  const numberIn = (token: Token | undefined) =>
    /^[+-]?[\d.]+(\(\d+\))?$/.test(token?.text ?? '') ? parseFloat(token!.text) : null;
  const six = (letter: 'u' | 'b') =>
    ['11', '22', '33', '12', '13', '23'].map((at) => block.get(`_atom_site_aniso_${letter}_${at}`));
  const labels = block.get('_atom_site_aniso_label');
  const byLabel = new Map<string, Displacement>();
  for (const [columns, factor] of [
    [six('u'), 1],
    [six('b'), PER_B],
  ] as const) {
    labels?.forEach(({ text }, i) => {
      const values = columns.map((column) => numberIn(column?.[i]));
      if (values.every((x) => x !== null))
        byLabel.set(text, values.map((x) => x * factor) as unknown as Displacement);
    });
  }
  const [u, b] = ['u', 'b'].map((letter) => block.get(`_atom_site_${letter}_iso_or_equiv`));
  return (label: string, i: number): Displacement | null =>
    byLabel.get(label) ?? (numberIn(u?.[i]) || null) ?? ((numberIn(b?.[i]) ?? 0) * PER_B || null);
}

function readCitation(
  block: Block,
  first: (...names: string[]) => Token | undefined,
): string | null {
  const authors = block.get('_publ_author_name')?.map(({ text }) => text) ?? [];
  const journal = first('_journal_name_full')?.text;
  const year = first('_journal_year')?.text;
  if (!journal && authors.length === 0) return null;
  const who = authors.length > 3 ? `${authors[0]} et al.` : authors.join('; ');
  const volume = first('_journal_volume')?.text;
  const page = first('_journal_page_first')?.text;
  const where = [journal?.replace(/\s*\(\d[^)]*\)$/, ''), volume, page].filter(Boolean).join(', ');
  return [who, where, year && `(${year})`].filter(Boolean).join(' ').replace(/\s+/g, ' ');
}
