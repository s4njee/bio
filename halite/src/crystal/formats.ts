import { type CellParameters, cross, dot, length, scale, type Vec3 } from './cell';
import { CifError, readCif } from './cif';
import { buildCrystal, type Crystal } from './crystal';
import { readElement } from './elements';
import { crystalFromAtoms, type PlacedAtom } from './find-symmetry';
import { readVesta } from './vesta';

const numbers = (line: string) => line.trim().split(/\s+/).map(Number);
const isVector = (v: readonly number[]): v is Vec3 & number[] =>
  v.length >= 3 && v.slice(0, 3).every(Number.isFinite);

function vectorIn(line: string | undefined, what: string): Vec3 {
  const v = numbers(line ?? '');
  if (!isVector(v)) throw new CifError(`${what} should be three numbers, but is “${line ?? ''}”.`);
  return [v[0]!, v[1]!, v[2]!];
}

/** Edges and angles of the box that three vectors span. */
function parametersOf([a, b, c]: readonly [Vec3, Vec3, Vec3]): CellParameters {
  const angle = (p: Vec3, q: Vec3) =>
    (Math.acos(dot(p, q) / (length(p) * length(q))) * 180) / Math.PI;
  return {
    a: length(a),
    b: length(b),
    c: length(c),
    alpha: angle(b, c),
    beta: angle(a, c),
    gamma: angle(a, b),
  };
}

/** From places in space to fractions of a box that can lie in any direction. */
function fractionsIn([a, b, c]: readonly [Vec3, Vec3, Vec3]): (p: Vec3) => Vec3 {
  const volume = dot(a, cross(b, c));
  if (Math.abs(volume) < 1e-6) throw new CifError('The three edges of the cell lie in one plane.');
  const [u, v, w] = [cross(b, c), cross(c, a), cross(a, b)];
  return (p) => [dot(p, u) / volume, dot(p, v) / volume, dot(p, w) / volume];
}

function symbolIn(word: string): string {
  const symbol = readElement(word);
  if (!symbol) throw new CifError(`“${word}” is no element.`);
  return symbol;
}

/** A structure as VASP writes it: POSCAR and CONTCAR files. */
export function readPoscar(text: string, name: string): Crystal {
  const lines = text.split(/\r?\n/);
  const size = Number(lines[1]?.trim().split(/\s+/)[0]);
  if (!Number.isFinite(size) || size === 0)
    throw new CifError('The second line of a POSCAR file should be the scale of the cell.');
  const raw = [2, 3, 4].map((i) => vectorIn(lines[i], `Line ${i + 1}, an edge of the cell,`));
  // A negative scale is the volume that the cell should have.
  const volume = Math.abs(dot(raw[0]!, cross(raw[1]!, raw[2]!)));
  const factor = size > 0 ? size : Math.cbrt(-size / volume);
  const box = raw.map((v) => scale(v, factor)) as unknown as [Vec3, Vec3, Vec3];
  let at = 5;
  let names = lines[at]?.trim().split(/\s+/) ?? [];
  if (names.every((word) => /^\d+$/.test(word))) {
    // Old files have the elements in the title, if anywhere.
    names = lines[0]!.trim().split(/\s+/);
  } else at++;
  const amounts = numbers(lines[at++] ?? '');
  if (amounts.length === 0 || !amounts.every((n) => Number.isInteger(n) && n > 0))
    throw new CifError(`Line ${at} should say how many atoms there are of each element.`);
  if (names.length < amounts.length || !names.slice(0, amounts.length).every(readElement))
    throw new CifError('The file doesn’t name its elements. They belong in line 6.');
  if (/^\s*s/i.test(lines[at] ?? '')) at++;
  const isCartesian = /^\s*[ck]/i.test(lines[at++] ?? '');
  const toFraction = fractionsIn(box);
  const atoms = amounts.flatMap((n, i) =>
    Array.from({ length: n }, (): PlacedAtom => {
      const place = vectorIn(lines[at], `Line ${at + 1}, the place of an atom,`);
      at++;
      return {
        element: symbolIn(names[i]!),
        position: isCartesian ? toFraction(scale(place, factor)) : place,
      };
    }),
  );
  return crystalFromAtoms(titleOf(lines[0], names, name), parametersOf(box), atoms);
}

/** The first line, unless it is only a list of elements. */
const titleOf = (line: string | undefined, elements: readonly string[], name: string) => {
  const title = line?.trim() ?? '';
  return title && title !== elements.join(' ') && title.length < 60 ? title : name;
};

/** Atoms with places in ångströms, and the cell in the second line as `Lattice="…"`. */
export function readXyz(text: string, name: string): Crystal {
  const lines = text.split(/\r?\n/);
  const count = Number(lines[0]);
  if (!Number.isInteger(count) || count < 1)
    throw new CifError('An XYZ file should begin with the number of atoms.');
  const edges = numbers(/lattice\s*=\s*["']([^"']+)["']/i.exec(lines[1] ?? '')?.[1] ?? '');
  if (edges.length !== 9 || !edges.every(Number.isFinite))
    throw new CifError(
      'This XYZ file has no cell, so it is a molecule and not a crystal. A cell is written in the second line as Lattice="ax ay az bx by bz cx cy cz".',
    );
  const box = [0, 3, 6].map((i) => edges.slice(i, i + 3)) as unknown as [Vec3, Vec3, Vec3];
  const toFraction = fractionsIn(box);
  const atoms = Array.from({ length: count }, (_, i): PlacedAtom => {
    const [word = '', ...place] = (lines[i + 2] ?? '').trim().split(/\s+/);
    return {
      element: symbolIn(word),
      position: toFraction(vectorIn(place.join(' '), `Line ${i + 3}, the place of an atom,`)),
    };
  });
  return crystalFromAtoms(name, parametersOf(box), atoms);
}

/** The endings of files that hold a structure, and the names that VASP gives them. */
export const STRUCTURE_FILE = /\.(cif|vesta|xyz|extxyz|vasp|poscar|contcar)$|^(poscar|contcar)\b/i;

/** Reads any of the formats, by the name of the file. */
export function readStructure(text: string, file: string): Crystal {
  const plain = file.replace(/\.(cif|txt|vesta|xyz|extxyz|vasp|poscar|contcar)$/i, '');
  if (/\.vesta$/i.test(file)) return readVesta(text, plain);
  if (/\.(ext)?xyz$/i.test(file)) return readXyz(text, plain);
  if (!/\.cif$/i.test(file) && STRUCTURE_FILE.test(file)) return readPoscar(text, plain);
  return buildCrystal(readCif(text, plain));
}

/** For programs that calculate with a structure: one cell as a POSCAR file. */
export function writePoscar(crystal: Crystal): string {
  const elements = [...new Set(crystal.atoms.map(({ site }) => site.element))];
  const of = (symbol: string) => crystal.atoms.filter(({ site }) => site.element === symbol);
  const row = (v: readonly number[]) => v.map((x) => x.toFixed(8).padStart(14)).join('');
  return [
    crystal.name,
    '1.0',
    ...crystal.cell.vectors.map(row),
    elements.join(' '),
    elements.map((symbol) => of(symbol).length).join(' '),
    'Direct',
    ...elements.flatMap((symbol) => of(symbol).map(({ position }) => row(position))),
    '',
  ].join('\n');
}
