import type { Vec3 } from './cell';
import { CifError, type CifSite } from './cif';
import { buildCrystal, type Crystal } from './crystal';
import { readElement } from './elements';
import { crystalFromAtoms } from './find-symmetry';
import { findSpaceGroup, operationsFromHall } from './space-groups';
import { closeGroup, type Operation } from './symmetry';

const numbers = (line: string | undefined) => (line ?? '').trim().split(/\s+/).map(Number);

/** The parts of a file by the word that each begins with, and what is behind that word. */
function sectionsOf(text: string): Map<string, { rest: string; lines: string[] }> {
  const sections = new Map<string, { rest: string; lines: string[] }>();
  let lines: string[] | null = null;
  for (const line of text.split(/\r\n?|\n/)) {
    const [, word, rest = ''] = /^([A-Z][A-Z0-9_]{3,})\b(.*)$/.exec(line) ?? [];
    if (word) {
      // A file can have several structures, one after the other. The first is the one to show.
      lines = [];
      if (!sections.has(word)) sections.set(word, { rest: rest.trim(), lines });
    } else lines?.push(line);
  }
  return sections;
}

/** The structure in a file that VESTA saved. How it was drawn there isn't taken over. */
export function readVesta(text: string, name: string): Crystal {
  const sections = sectionsOf(text);
  if (!text.startsWith('#VESTA') || !sections.has('CRYSTAL'))
    throw new CifError(
      sections.has('MOLECULE')
        ? 'This VESTA file has a molecule in it, and not a crystal.'
        : 'This doesn’t look like a file from VESTA.',
    );
  const lines = (word: string) => sections.get(word)?.lines ?? [];
  const [a, b, c, alpha, beta, gamma] = numbers(lines('CELLP')[0]);
  const elsewhere = lines('IMPORT_STRUCTURE')[0]?.trim();
  if (!sections.has('CELLP') && elsewhere)
    throw new CifError(
      `This file only says how VESTA draws the structure. The atoms are in ${elsewhere}: open that one.`,
    );
  if (![a, b, c, alpha, beta, gamma].every((x) => x! > 0))
    throw new CifError('The file has no unit cell in it (CELLP).');

  const operations: Operation[] = [];
  for (const line of lines('SYMOP')) {
    const row = numbers(line);
    if (row.length < 12 || row[0] === -1 || !row.every(Number.isFinite)) break;
    operations.push({
      t: row.slice(0, 3) as unknown as Vec3,
      r: row.slice(3, 12) as unknown as Operation['r'],
    });
  }
  const spaceGroup = findSpaceGroup(numbers(lines('GROUP')[0])[0] ?? 0);
  if (operations.length === 0) {
    if (!spaceGroup) throw new CifError('The file doesn’t say what symmetry the crystal has.');
    operations.push(...operationsFromHall(spaceGroup.hall));
  }

  const sites: CifSite[] = [];
  const atoms = lines('STRUC');
  for (let i = 0; i + 1 < atoms.length; i += 2) {
    const [index, symbol = '', label = '', ...values] = atoms[i]!.trim().split(/\s+/);
    if (Number(index) === 0) break;
    const [occupancy, ...place] = values.slice(0, 4).map(Number);
    const element = readElement(symbol) ?? readElement(label);
    if (!element) throw new CifError(`Halite doesn’t know the element of “${label}”.`);
    if (place.length < 3 || !place.every(Number.isFinite))
      throw new CifError(`The place of the atom “${label}” should be three numbers.`);
    if (!(occupancy! > 0)) continue;
    // Below the place are how sure it is, and last the charge, which is mostly left at 0.
    const charge = numbers(atoms[i + 1]).at(3);
    sites.push({
      label,
      element,
      charge: charge || null,
      position: place as unknown as Vec3,
      occupancy: occupancy!,
    });
  }
  if (sites.length === 0) throw new CifError('The file has a unit cell but no atoms in it.');
  const title = lines('TITLE')[0]?.trim();
  const called = title && title !== 'New structure' ? title : name;
  const cell = { a: a!, b: b!, c: c!, alpha: alpha!, beta: beta!, gamma: gamma! };
  // Files made from a list of atoms have no symmetry in them, but the atoms may well have it.
  if (operations.length === 1 && sites.every((one) => one.occupancy === 1 && !one.charge))
    return crystalFromAtoms(called, cell, sites);
  return buildCrystal({
    name: called,
    cell,
    spaceGroup,
    spaceGroupName: spaceGroup?.name ?? null,
    operations: closeGroup(operations),
    sites,
    z: null,
    citation: null,
    cod: null,
  });
}
