/** Where the same kind of atom sits in a living thing. */
export interface ProteinSite {
  /** Its entry in the Protein Data Bank. */
  readonly entry: string;
  readonly name: string;
  readonly text: string;
}

/** Heme, the sister project, shows proteins as this one shows crystals. */
const HEME = 'https://heme-3mu.pages.dev/';
export const inHeme = (entry: string): string => `${HEME}#/${entry}`;

// Neighbours and distances were read from the files of these entries.
const SITES: Readonly<Record<string, ProteinSite>> = {
  Zn: {
    entry: '1ca2',
    name: 'carbonic anhydrase',
    text: 'In your blood, an enzyme that handles carbon dioxide holds one zinc among four neighbours: three nitrogens of the protein and a water, about 2.0 Å away. They sit in a tetrahedron, as around zinc in zinc blende and sunscreen.',
  },
  Fe: {
    entry: '1a6m',
    name: 'myoglobin',
    text: 'The iron in your muscles has six neighbours, as in rust: four nitrogens of the flat haem, one more from the protein, and on the other side the oxygen that it carries. All are about 2 Å away, but only oxygen can let go.',
  },
  Ca: {
    entry: '1cll',
    name: 'calmodulin',
    text: 'When a muscle or nerve cell is told to act, calcium ions slip into this protein. Each is held by seven oxygens, about 2.4 Å away, as one of the two calciums in tooth enamel is.',
  },
  K: {
    entry: '1bl8',
    name: 'the potassium channel',
    text: 'Potassium leaves nerve cells through a narrow channel. Inside, it is surrounded by eight oxygens at the corners of a twisted cube, about 3 Å away. They take the place of its water. In sylvite it has six neighbours.',
  },
  Cu: {
    entry: '1plc',
    name: 'plastocyanin',
    text: 'In green leaves, this protein hands on electrons by a copper ion. Two nitrogens and a sulfur are near it, about 2.0 Å away, and a second sulfur is farther off, at 2.8 Å. The shape is a compromise between those that its two charges like.',
  },
};

export const proteinWith = (element: string): ProteinSite | null => SITES[element] ?? null;
