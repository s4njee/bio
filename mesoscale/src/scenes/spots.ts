/**
 * A place on a molecule that a name tag points to: its shape (or its id, where two share a
 * shape), where on it, and which copy. The place is a ball, the last ball that is there, the
 * middle of one part, or the shaft of a motor, where it comes out of the ring.
 */
export type Spot = readonly [
  name: string,
  where: number | 'end' | { readonly part: number } | { readonly motor: number },
  copy?: number,
];

/** By place, then by the name that a tag uses. All are in view when the place opens. */
export const SPOTS: Readonly<Record<string, Readonly<Record<string, Spot>>>> = {
  envelope: {
    head: ['synthase', 43, 1],
    ring: ['synthase', { motor: 0 }, 1],
    porin: ['ompf', 77, 6],
    wall: ['wall', 538],
    importer: ['maltose', 104, 1],
  },
  gene: {
    copier: ['copying', 44, 1],
    message: ['mrna1', 'end'],
    ribosome: ['ribosome70', 777, 5],
    chain: ['nascent11', 'end'],
    dna: ['dna1', 210],
  },
  ribosomes: {
    copier: ['copying', 58],
    message: ['transcript', 'end'],
    first: ['ribosome70', 763, 0],
    second: ['ribosome70', 718, 1],
    third: ['ribosome70', 262, 2],
    chain: ['chain0', 'end'],
    dna: ['codingDna', 11],
  },
  mitochondrion: {
    head: ['synthasePair', 66, 30],
    ring: ['synthasePair', { motor: 0 }, 30],
    pump: ['complex1', 361, 31],
    skin: ['foldLipid', 0, 38031],
    porin: ['porin', 14, 55],
  },
  crista: {
    head: ['synthasePair', 355, 6],
    ring: ['synthasePair', { motor: 1 }, 6],
    complex1: ['complex1', 23, 0],
    complex3: ['complex3', 119, 1],
    complex4: ['complex4', 186, 1],
  },
  chloroplast: {
    head: ['synthaseLeaf', 53, 23],
    ring: ['synthaseLeaf', { motor: 0 }, 23],
    splitter: ['photosystem2', 229, 85],
    second: ['photosystem1', 27, 21],
    pump: ['cytochromeB6f', 62, 20],
  },
  tracks: {
    parcel: ['lipid', 0, 299],
    stalk: ['stalk3', { part: 1 }],
    leftFoot: ['kinesinHead', 12, 0],
    rightFoot: ['kinesinHead', 19, 1],
    track: ['tubulin', 76, 212],
  },
  synapse: {
    bubble: ['nerveLipid', 0, 14599],
    drops: ['messenger', { part: 1 }],
    signal: ['calcium', 61, 14],
    catcher: ['ampa', 121, 20],
    rope: ['snare', 9, 6],
  },
  nucleus: {
    carrier: ['importin', 56],
    cargo: ['importCargo', 1],
    gate: ['ring', 1600],
    chains: ['fg', 632],
    spools: ['nucleosome', 143, 20],
  },
  muscle: {
    puller: ['pullingHeads', 49, 10],
    thin: ['heartActin', 65, 6],
    thick: ['thickTails', 761, 6],
    ruler: ['titin', 238, 6],
    idle: ['restingHeads0', 8, 14],
  },
  cilium: {
    tube: ['doublet', 346, 5],
    outer: ['outerArm', 412, 5],
    inner: ['innerArm', 233, 5],
    spoke: ['spoke', 186, 9],
    pair: ['centralPair', 357, 5],
  },
  phage: {
    head: ['phageHead', 0, 5],
    spring: ['sheathShort', 234, 1],
    genes: ['threadIn', 'end'],
    waiting: ['sheath', 0, 0],
    pins: ['pins', 3],
  },
  rod: {
    lit: ['litRhodopsin', 5],
    runner: ['activeAlpha', 0],
    stays: ['boundBetaGamma', 0],
    enzyme: ['pde6', 0, 95],
    gate: ['rodChannel', 91, 7],
  },
  bud: {
    ring: ['dynaminPair', 43, 17],
    cage: ['oneClathrin', 41, 0],
    receptor: ['receptorWhole', 60, 12],
    adaptor: ['ap2', 102, 52],
  },
  redcell: {
    spring: ['spring0', 1, 622],
    knot: ['knot', 60, 8],
    anchor: ['ankyrinComplex', 73, 25],
    band3: ['band3', 24, 64],
  },
};
