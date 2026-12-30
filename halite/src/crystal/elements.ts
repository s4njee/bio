export interface Element {
  readonly symbol: string;
  readonly name: string;
  readonly number: number;
  /** In grams per mole. */
  readonly mass: number;
  /** Pauling's, or 0 where there is none. */
  readonly electronegativity: number;
  /** In a covalent bond, in ångströms (Cordero et al., 2008). */
  readonly covalent: number;
}

// Symbol, name, IUPAC standard atomic weight, Pauling electronegativity, covalent radius.
const TABLE = `H Hydrogen 1.008 2.20 .31
He Helium 4.0026 0 .28
Li Lithium 6.94 .98 1.28
Be Beryllium 9.0122 1.57 .96
B Boron 10.81 2.04 .84
C Carbon 12.011 2.55 .76
N Nitrogen 14.007 3.04 .71
O Oxygen 15.999 3.44 .66
F Fluorine 18.998 3.98 .57
Ne Neon 20.180 0 .58
Na Sodium 22.990 .93 1.66
Mg Magnesium 24.305 1.31 1.41
Al Aluminium 26.982 1.61 1.21
Si Silicon 28.085 1.90 1.11
P Phosphorus 30.974 2.19 1.07
S Sulfur 32.06 2.58 1.05
Cl Chlorine 35.45 3.16 1.02
Ar Argon 39.95 0 1.06
K Potassium 39.098 .82 2.03
Ca Calcium 40.078 1.00 1.76
Sc Scandium 44.956 1.36 1.70
Ti Titanium 47.867 1.54 1.60
V Vanadium 50.942 1.63 1.53
Cr Chromium 51.996 1.66 1.39
Mn Manganese 54.938 1.55 1.39
Fe Iron 55.845 1.83 1.32
Co Cobalt 58.933 1.88 1.26
Ni Nickel 58.693 1.91 1.24
Cu Copper 63.546 1.90 1.32
Zn Zinc 65.38 1.65 1.22
Ga Gallium 69.723 1.81 1.22
Ge Germanium 72.630 2.01 1.20
As Arsenic 74.922 2.18 1.19
Se Selenium 78.971 2.55 1.20
Br Bromine 79.904 2.96 1.20
Kr Krypton 83.798 3.00 1.16
Rb Rubidium 85.468 .82 2.20
Sr Strontium 87.62 .95 1.95
Y Yttrium 88.906 1.22 1.90
Zr Zirconium 91.224 1.33 1.75
Nb Niobium 92.906 1.6 1.64
Mo Molybdenum 95.95 2.16 1.54
Tc Technetium 97 1.9 1.47
Ru Ruthenium 101.07 2.2 1.46
Rh Rhodium 102.91 2.28 1.42
Pd Palladium 106.42 2.20 1.39
Ag Silver 107.87 1.93 1.45
Cd Cadmium 112.41 1.69 1.44
In Indium 114.82 1.78 1.42
Sn Tin 118.71 1.96 1.39
Sb Antimony 121.76 2.05 1.39
Te Tellurium 127.60 2.1 1.38
I Iodine 126.90 2.66 1.39
Xe Xenon 131.29 2.6 1.40
Cs Caesium 132.91 .79 2.44
Ba Barium 137.33 .89 2.15
La Lanthanum 138.91 1.10 2.07
Ce Cerium 140.12 1.12 2.04
Pr Praseodymium 140.91 1.13 2.03
Nd Neodymium 144.24 1.14 2.01
Pm Promethium 145 0 1.99
Sm Samarium 150.36 1.17 1.98
Eu Europium 151.96 0 1.98
Gd Gadolinium 157.25 1.20 1.96
Tb Terbium 158.93 0 1.94
Dy Dysprosium 162.50 1.22 1.92
Ho Holmium 164.93 1.23 1.92
Er Erbium 167.26 1.24 1.89
Tm Thulium 168.93 1.25 1.90
Yb Ytterbium 173.05 0 1.87
Lu Lutetium 174.97 1.27 1.87
Hf Hafnium 178.49 1.3 1.75
Ta Tantalum 180.95 1.5 1.70
W Tungsten 183.84 2.36 1.62
Re Rhenium 186.21 1.9 1.51
Os Osmium 190.23 2.2 1.44
Ir Iridium 192.22 2.20 1.41
Pt Platinum 195.08 2.28 1.36
Au Gold 196.97 2.54 1.36
Hg Mercury 200.59 2.00 1.32
Tl Thallium 204.38 1.62 1.45
Pb Lead 207.2 2.33 1.46
Bi Bismuth 208.98 2.02 1.48
Po Polonium 209 2.0 1.40
At Astatine 210 2.2 1.50
Rn Radon 222 0 1.50
Fr Francium 223 .7 2.60
Ra Radium 226 .9 2.21
Ac Actinium 227 1.1 2.15
Th Thorium 232.04 1.3 2.06
Pa Protactinium 231.04 1.5 2.00
U Uranium 238.03 1.38 1.96`;

export const ELEMENTS: ReadonlyMap<string, Element> = new Map(
  TABLE.split('\n').map((line, i) => {
    const [symbol, name, mass, electronegativity, covalent] = line.split(' ');
    const element: Element = {
      symbol: symbol!,
      name: name!,
      number: i + 1,
      mass: Number(mass),
      electronegativity: Number(electronegativity),
      covalent: Number(covalent),
    };
    return [symbol!, element];
  }),
);

const NONMETALS = new Set('H He B C N O F Ne Si P S Cl Ar As Se Br Kr Te I Xe'.split(' '));

export function elementOf(symbol: string): Element {
  const found = ELEMENTS.get(symbol);
  if (!found) throw new RangeError(`There is no element ${symbol}.`);
  return found;
}

export const isNonmetal = (symbol: string): boolean => NONMETALS.has(symbol);

/** The element at the start of a label such as `Fe2+` or `O1W`, or null. Deuterium is hydrogen. */
export function readElement(text: string): string | null {
  const [letters = ''] = /^[a-z]{1,2}/i.exec(text.trim()) ?? [];
  const two = letters.charAt(0).toUpperCase() + letters.slice(1).toLowerCase();
  if (ELEMENTS.has(two)) return two;
  const one = two.charAt(0);
  return ELEMENTS.has(one) ? one : one === 'D' ? 'H' : null;
}

/**
 * Metallic radii in ångströms: half the distance between touching atoms in the metal, from the
 * lattice constants in the CRC Handbook of Chemistry and Physics.
 */
export const METALLIC: Readonly<Record<string, number>> = {
  Li: 1.52,
  Be: 1.11,
  Na: 1.86,
  Mg: 1.6,
  Al: 1.43,
  K: 2.27,
  Ca: 1.97,
  Sc: 1.62,
  Ti: 1.47,
  V: 1.34,
  Cr: 1.28,
  Mn: 1.27,
  Fe: 1.26,
  Co: 1.25,
  Ni: 1.24,
  Cu: 1.28,
  Zn: 1.34,
  Ga: 1.35,
  Rb: 2.48,
  Sr: 2.15,
  Y: 1.8,
  Zr: 1.6,
  Nb: 1.46,
  Mo: 1.39,
  Ru: 1.34,
  Rh: 1.34,
  Pd: 1.37,
  Ag: 1.44,
  Cd: 1.51,
  In: 1.67,
  Sn: 1.58,
  Cs: 2.65,
  Ba: 2.22,
  La: 1.87,
  Hf: 1.59,
  Ta: 1.46,
  W: 1.39,
  Re: 1.37,
  Os: 1.35,
  Ir: 1.36,
  Pt: 1.39,
  Au: 1.44,
  Hg: 1.51,
  Tl: 1.7,
  Pb: 1.75,
  Bi: 1.7,
  Po: 1.68,
};

/** Van der Waals radii in ångströms (Bondi, 1964; Mantina et al., 2009). Others are about 2. */
export const VAN_DER_WAALS: Readonly<Record<string, number>> = {
  H: 1.1,
  He: 1.4,
  Li: 1.81,
  Be: 1.53,
  B: 1.92,
  C: 1.7,
  N: 1.55,
  O: 1.52,
  F: 1.47,
  Ne: 1.54,
  Na: 2.27,
  Mg: 1.73,
  Al: 1.84,
  Si: 2.1,
  P: 1.8,
  S: 1.8,
  Cl: 1.75,
  Ar: 1.88,
  K: 2.75,
  Ca: 2.31,
  Ga: 1.87,
  Ge: 2.11,
  As: 1.85,
  Se: 1.9,
  Br: 1.83,
  Kr: 2.02,
  Rb: 3.03,
  Sr: 2.49,
  In: 1.93,
  Sn: 2.17,
  Sb: 2.06,
  Te: 2.06,
  I: 1.98,
  Xe: 2.16,
  Cs: 3.43,
  Ba: 2.68,
  Tl: 1.96,
  Pb: 2.02,
  Bi: 2.07,
  Po: 1.97,
};

/**
 * Shannon's effective ionic radii in ångströms (Acta Cryst. A32, 751, 1976), by charge and number
 * of neighbours. High-spin values for the ions that have both.
 */
const IONIC: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  'H+1': { 1: -0.38, 2: -0.18 },
  'Li+1': { 4: 0.59, 6: 0.76, 8: 0.92 },
  'Be+2': { 4: 0.27, 6: 0.45 },
  'B+3': { 3: 0.01, 4: 0.11, 6: 0.27 },
  'C+4': { 3: -0.08, 4: 0.15, 6: 0.16 },
  'N+5': { 3: -0.104, 6: 0.13 },
  'N-3': { 4: 1.46 },
  'O-2': { 2: 1.35, 3: 1.36, 4: 1.38, 6: 1.4, 8: 1.42 },
  'F-1': { 2: 1.285, 3: 1.3, 4: 1.31, 6: 1.33 },
  'Na+1': { 4: 0.99, 5: 1.0, 6: 1.02, 7: 1.12, 8: 1.18, 9: 1.24, 12: 1.39 },
  'Mg+2': { 4: 0.57, 5: 0.66, 6: 0.72, 8: 0.89 },
  'Al+3': { 4: 0.39, 5: 0.48, 6: 0.535 },
  'Si+4': { 4: 0.26, 6: 0.4 },
  'P+5': { 4: 0.17, 5: 0.29, 6: 0.38 },
  'S-2': { 6: 1.84 },
  'S+6': { 4: 0.12, 6: 0.29 },
  'Cl-1': { 6: 1.81 },
  'K+1': { 4: 1.37, 6: 1.38, 8: 1.51, 12: 1.64 },
  'Ca+2': { 6: 1.0, 7: 1.06, 8: 1.12, 9: 1.18, 10: 1.23, 12: 1.34 },
  'Sc+3': { 6: 0.745, 8: 0.87 },
  'Ti+4': { 4: 0.42, 5: 0.51, 6: 0.605, 8: 0.74 },
  'Ti+3': { 6: 0.67 },
  'V+5': { 4: 0.355, 5: 0.46, 6: 0.54 },
  'V+3': { 6: 0.64 },
  'Cr+3': { 6: 0.615 },
  'Mn+2': { 4: 0.66, 6: 0.83, 8: 0.96 },
  'Mn+3': { 6: 0.645 },
  'Mn+4': { 6: 0.53 },
  'Fe+2': { 4: 0.63, 6: 0.78, 8: 0.92 },
  'Fe+3': { 4: 0.49, 6: 0.645, 8: 0.78 },
  'Co+2': { 4: 0.58, 6: 0.745, 8: 0.9 },
  'Co+3': { 6: 0.545 },
  'Ni+2': { 4: 0.55, 6: 0.69 },
  'Cu+1': { 2: 0.46, 4: 0.6, 6: 0.77 },
  'Cu+2': { 4: 0.57, 5: 0.65, 6: 0.73 },
  'Zn+2': { 4: 0.6, 5: 0.68, 6: 0.74, 8: 0.9 },
  'Ga+3': { 4: 0.47, 6: 0.62 },
  'Ge+4': { 4: 0.39, 6: 0.53 },
  'As+3': { 6: 0.58 },
  'As+5': { 4: 0.335, 6: 0.46 },
  'Se-2': { 6: 1.98 },
  'Br-1': { 6: 1.96 },
  'Rb+1': { 6: 1.52, 8: 1.61, 12: 1.72 },
  'Sr+2': { 6: 1.18, 8: 1.26, 12: 1.44 },
  'Y+3': { 6: 0.9, 8: 1.019 },
  'Zr+4': { 4: 0.59, 6: 0.72, 8: 0.84 },
  'Nb+5': { 6: 0.64 },
  'Mo+6': { 4: 0.41, 6: 0.59 },
  'Mo+4': { 6: 0.65 },
  'Ag+1': { 2: 0.67, 4: 1.0, 6: 1.15 },
  'Cd+2': { 4: 0.78, 6: 0.95, 8: 1.1 },
  'In+3': { 6: 0.8 },
  'Sn+4': { 6: 0.69 },
  'Te-2': { 6: 2.21 },
  'I-1': { 6: 2.2 },
  'Cs+1': { 6: 1.67, 8: 1.74, 12: 1.88 },
  'Ba+2': { 6: 1.35, 8: 1.42, 10: 1.52, 12: 1.61 },
  'La+3': { 6: 1.032, 8: 1.16, 12: 1.36 },
  'Ce+4': { 6: 0.87, 8: 0.97 },
  'W+6': { 4: 0.42, 6: 0.6 },
  'Re+6': { 6: 0.55 },
  'Pb+2': { 6: 1.19, 8: 1.29, 12: 1.49 },
  'Pb+4': { 6: 0.775 },
  'Bi+3': { 6: 1.03, 8: 1.17 },
  'U+4': { 6: 0.89, 8: 1.0 },
};

export const chargeText = (charge: number): string => `${charge > 0 ? '+' : ''}${charge}`;

/** The radius of an ion with about this many neighbours, or null if it isn't in the table. */
export function ionicRadius(symbol: string, charge: number, neighbours: number): number | null {
  const radii = IONIC[`${symbol}${chargeText(charge)}`];
  if (!radii) return null;
  const counts = Object.keys(radii).map(Number);
  const nearest = counts.reduce((best, n) =>
    Math.abs(n - neighbours) < Math.abs(best - neighbours) ? n : best,
  );
  return radii[nearest]!;
}

/** Charges that an element often has in compounds, the likeliest first. */
export const COMMON_CHARGES: Readonly<Record<string, readonly number[]>> = {
  H: [1, -1],
  Li: [1],
  Be: [2],
  B: [3],
  C: [4, -4],
  N: [-3, 5],
  O: [-2],
  F: [-1],
  Na: [1],
  Mg: [2],
  Al: [3],
  Si: [4],
  P: [5, 3, -3],
  S: [-2, 6, -1],
  Cl: [-1],
  K: [1],
  Ca: [2],
  Sc: [3],
  Ti: [4, 3, 2],
  V: [5, 3, 4, 2],
  Cr: [3, 6, 2],
  Mn: [2, 4, 3, 7],
  Fe: [3, 2],
  Co: [2, 3],
  Ni: [2, 3],
  Cu: [2, 1],
  Zn: [2],
  Ga: [3],
  Ge: [4],
  As: [-3, 5, 3],
  Se: [-2, 4, 6],
  Br: [-1],
  Rb: [1],
  Sr: [2],
  Y: [3],
  Zr: [4],
  Nb: [5, 4],
  Mo: [6, 4],
  Ru: [4],
  Rh: [3],
  Pd: [2],
  Ag: [1],
  Cd: [2],
  In: [3],
  Sn: [4, 2],
  Sb: [3, 5, -3],
  Te: [-2, 4],
  I: [-1, 5],
  Cs: [1],
  Ba: [2],
  La: [3],
  Ce: [4, 3],
  Pr: [3],
  Nd: [3],
  Sm: [3],
  Eu: [3, 2],
  Gd: [3],
  Tb: [3],
  Dy: [3],
  Ho: [3],
  Er: [3],
  Tm: [3],
  Yb: [3],
  Lu: [3],
  Hf: [4],
  Ta: [5],
  W: [6, 4],
  Re: [6, 7, 4],
  Os: [4],
  Ir: [4],
  Pt: [4, 2],
  Au: [1, 3],
  Hg: [2, 1],
  Tl: [1, 3],
  Pb: [2, 4],
  Bi: [3, 5],
  Th: [4],
  U: [4, 6],
};
