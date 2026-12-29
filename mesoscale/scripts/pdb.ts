import { gunzipSync } from 'node:zlib';

export type P3 = [number, number, number];

/** One amino acid or nucleotide: where its middle is and what it weighs. */
export interface Residue {
  /** In nanometres. */
  at: P3;
  readonly chain: string;
  readonly entity: string;
  readonly name: string;
  readonly number: number;
  /** In kilodaltons. */
  readonly mass: number;
  readonly nucleic: boolean;
}

export interface Entry {
  readonly id: string;
  readonly residues: Residue[];
  /** What each entity is called, by its number. */
  readonly names: ReadonlyMap<string, string>;
  readonly operators: readonly { id: string; matrix: number[]; vector: P3 }[];
}

const NUCLEIC = new Set(
  'A C G U DA DC DG DT PSU 5MC 7MG 2MG H2U M2G OMC OMG YYG 5MU 1MA OMU 4SU'.split(' '),
);
/** Average masses of amino acids in a chain, in kilodaltons. */
const MASSES: Record<string, number> = {
  GLY: 0.057,
  ALA: 0.071,
  SER: 0.087,
  PRO: 0.097,
  VAL: 0.099,
  THR: 0.101,
  CYS: 0.103,
  LEU: 0.113,
  ILE: 0.113,
  ASN: 0.114,
  ASP: 0.115,
  GLN: 0.128,
  LYS: 0.128,
  GLU: 0.129,
  MET: 0.131,
  HIS: 0.137,
  PHE: 0.147,
  ARG: 0.156,
  TYR: 0.163,
  TRP: 0.186,
};

/** Reads an entry from the Protein Data Bank. Nothing is kept on disk. */
export async function fetchEntry(id: string, assembly: number | null = 1): Promise<Entry> {
  const file = assembly ? `${id}-assembly${assembly}.cif.gz` : `${id}.cif.gz`;
  const answer = await fetch(`https://files.rcsb.org/download/${file}`);
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  const text = gunzipSync(Buffer.from(await answer.arrayBuffer())).toString('latin1');
  return readEntry(id, text);
}

/** The words of a line, with the quotes taken off. */
const words = (line: string): string[] =>
  (line.match(/'(?:[^']|'(?=\S))*'(?=\s|$)|"(?:[^"]|"(?=\S))*"(?=\s|$)|\S+/g) ?? []).map((word) =>
    /^(['"]).*\1$/.test(word) ? word.slice(1, -1) : word,
  );

/** The rows of a category, for small ones. */
function table(text: string, category: string): Record<string, string>[] {
  const start = text.search(new RegExp(`^_${category}\\.`, 'm'));
  if (start < 0) return [];
  const end = text.indexOf('\n#', start);
  // Text over several lines becomes one word.
  const block = text
    .slice(start, end)
    .replace(/^;([\s\S]*?)\n;/gm, (_, inner: string) => ` "${inner.replace(/["\n]/g, ' ')}" `);
  const keys: string[] = [];
  const values: string[] = [];
  for (const line of block.split('\n')) {
    const key = /^_\S+\.(\S+)\s*(.*)$/.exec(line);
    if (key) {
      keys.push(key[1]!);
      if (key[2]) values.push(...words(key[2]));
    } else values.push(...words(line));
  }
  const rows: Record<string, string>[] = [];
  for (let i = 0; i + keys.length <= values.length; i += keys.length) {
    rows.push(Object.fromEntries(keys.map((key, k) => [key, values[i + k]!])));
  }
  return rows;
}

const DALTONS: Record<string, number> = { C: 12, N: 14, O: 16, S: 32, CL: 35.5 };

/**
 * The atoms of small molecules in an entry, one by one, for medicines: they are no larger than a
 * few amino acids, so that a ball for each of those would say little about their shape.
 */
export async function fetchAtoms(
  id: string,
  isWanted: (atom: Readonly<Record<string, string>>) => boolean,
): Promise<Residue[]> {
  const answer = await fetch(`https://files.rcsb.org/download/${id}.cif.gz`);
  if (!answer.ok) throw new Error(`${id}: ${answer.status}`);
  const text = gunzipSync(Buffer.from(await answer.arrayBuffer())).toString('latin1');
  const lines = text.slice(text.search(/^_atom_site\./m)).split('\n');
  const keys: string[] = [];
  const out: Residue[] = [];
  for (const line of lines) {
    if (line.startsWith('_atom_site.')) {
      keys.push(line.slice(11).trim());
      continue;
    }
    if (line.startsWith('#')) break;
    const values = line.split(/\s+/);
    const atom = Object.fromEntries(keys.map((key, i) => [key, values[i]!]));
    const mass = DALTONS[atom.type_symbol!];
    if (!mass || !['.', 'A'].includes(atom.label_alt_id!) || !isWanted(atom)) continue;
    out.push({
      at: [Number(atom.Cartn_x) / 10, Number(atom.Cartn_y) / 10, Number(atom.Cartn_z) / 10],
      chain: 'A',
      entity: atom.label_entity_id!,
      name: atom.label_comp_id!,
      number: out.length,
      mass: mass / 1000,
      nucleic: false,
    });
  }
  return out;
}

export function readEntry(id: string, text: string): Entry {
  const names = new Map(table(text, 'entity').map((row) => [row.id!, row.pdbx_description ?? '']));
  const operators = table(text, 'pdbx_struct_oper_list').map((row) => ({
    id: row.id!,
    matrix: [1, 2, 3].flatMap((i) => [1, 2, 3].map((j) => Number(row[`matrix[${i}][${j}]`]))),
    vector: [1, 2, 3].map((i) => Number(row[`vector[${i}]`]) / 10) as P3,
  }));

  const residues: Residue[] = [];
  let at = text.indexOf('_atom_site.');
  const keys: string[] = [];
  while (text.startsWith('_atom_site.', at)) {
    const end = text.indexOf('\n', at);
    keys.push(text.slice(at + 11, end).trim());
    at = end + 1;
  }
  const column = (name: string) => keys.indexOf(name);
  const [seq, comp, asym, auth, entity, x, model, alt, symbol] = [
    'label_seq_id',
    'label_comp_id',
    'label_asym_id',
    'auth_asym_id',
    'label_entity_id',
    'Cartn_x',
    'pdbx_PDB_model_num',
    'label_alt_id',
    'type_symbol',
  ].map(column) as [number, number, number, number, number, number, number, number, number];
  let last = '';
  let sum: P3 = [0, 0, 0];
  let count = 0;
  let row: string[] = [];
  let first = '';
  const finish = () => {
    if (count === 0) return;
    const name = row[comp]!;
    const nucleic = NUCLEIC.has(name);
    residues.push({
      at: [sum[0] / count / 10, sum[1] / count / 10, sum[2] / count / 10],
      chain: row[auth] ?? row[asym]!,
      entity: row[entity]!,
      name,
      number: Number(row[seq]),
      mass: nucleic ? 0.325 : (MASSES[name] ?? 0.11),
      nucleic,
    });
  };
  while (at < text.length && text[at] !== '#') {
    const end = text.indexOf('\n', at);
    const next = text.slice(at, end).split(/\s+/);
    at = end + 1;
    first ||= next[model]!;
    if (next[model] !== first) break;
    // Only chains: no water, ions or ligands.
    if (next[seq] === '.' || next[symbol] === 'H') continue;
    if (next[alt] !== '.' && next[alt] !== 'A') continue;
    const key = `${next[asym]} ${next[seq]}`;
    if (key !== last) {
      finish();
      sum = [0, 0, 0];
      count = 0;
      last = key;
    }
    row = next;
    for (let i = 0; i < 3; i++) sum[i]! += Number(next[x + i]);
    count++;
  }
  finish();
  return { id, residues, names, operators };
}
