/**
 * Colours for elements on a near-black ground. The familiar ones (Jmol's: red oxygen, yellow
 * sulfur, green chlorine) are kept where they can be seen, and dark ones are lifted.
 */
const COLORS: Readonly<Record<string, number>> = {
  H: 0xf2f2f2,
  He: 0xd9ffff,
  Li: 0xb98cf2,
  Be: 0xb6e05a,
  B: 0xffb5a3,
  C: 0x9aa3ad,
  N: 0x6f8cff,
  O: 0xf2594b,
  F: 0x9be36a,
  Ne: 0xb3e3f5,
  Na: 0xa98af5,
  Mg: 0x7fd957,
  Al: 0xc3a9ae,
  Si: 0xe8c39a,
  P: 0xff9736,
  S: 0xf5d742,
  Cl: 0x4fd96a,
  Ar: 0x80d1e3,
  K: 0xb465e0,
  Ca: 0x6fd3c0,
  Sc: 0xd9dde3,
  Ti: 0x8fb4d9,
  V: 0xa6a6ab,
  Cr: 0x8a99c7,
  Mn: 0xb08ad1,
  Fe: 0xe08048,
  Co: 0xf08fb0,
  Ni: 0x5fcf77,
  Cu: 0xd9895a,
  Zn: 0x8b90c4,
  Ga: 0xc99a9a,
  Ge: 0x7aa3a3,
  As: 0xc78ae6,
  Se: 0xffa833,
  Br: 0xc25a45,
  Kr: 0x5cb8d1,
  Rb: 0x9a5cc4,
  Sr: 0x58d68d,
  Y: 0x94e8e8,
  Zr: 0x94d9d9,
  Nb: 0x73bcc4,
  Mo: 0x5cb0b0,
  Tc: 0x4fa3a8,
  Ru: 0x4a9ea3,
  Rh: 0x4a93a8,
  Pd: 0x4a8fa3,
  Ag: 0xc9ced6,
  Cd: 0xf0d089,
  In: 0xb58583,
  Sn: 0x7a9aa3,
  Sb: 0xa87ac4,
  Te: 0xe08f3d,
  I: 0xb45cc9,
  Xe: 0x5caec4,
  Cs: 0x9a6fe0,
  Ba: 0x5ad673,
  La: 0x70d4ff,
  Ce: 0xf0f0b8,
  Pr: 0xd9ffc7,
  Nd: 0xc7ffc7,
  Sm: 0x8fffc7,
  Eu: 0x61ffc7,
  Gd: 0x45ffc7,
  Tb: 0x30ffc7,
  Dy: 0x1fffc7,
  Ho: 0x2bf0a3,
  Er: 0x29e085,
  Tm: 0x2bd471,
  Yb: 0x2bc75c,
  Lu: 0x3bbd5c,
  Hf: 0x4dc2ff,
  Ta: 0x4da6ff,
  W: 0x5aa3d9,
  Re: 0x5c96c4,
  Os: 0x5c85b0,
  Ir: 0x4d78a8,
  Pt: 0xd0d0e0,
  Au: 0xf2c744,
  Hg: 0xb8b8d0,
  Tl: 0xc27a6b,
  Pb: 0x8a8f9c,
  Bi: 0xb870c9,
  Po: 0xc78a5c,
  Th: 0x4dbfff,
  U: 0x4d9fff,
};

export const elementColor = (symbol: string): number => COLORS[symbol] ?? 0xd0d0d0;

/** For layers A, B and C, and for other things that are only to be told apart. */
export const LAYER_COLORS = { A: 0x5b9dff, B: 0xf2b441, C: 0xe8657f } as const;
export const DISTINCT: readonly number[] = [
  0x5b9dff, 0xf2b441, 0xe8657f, 0x57c99a, 0xb08cf2, 0xe08a4f, 0x6fd3e0, 0xc9ced6,
];
/** From few neighbours to many. */
export const NEIGHBOUR_COLORS: Readonly<Record<number, number>> = {
  1: 0xf2f2f2,
  2: 0xf2d36b,
  3: 0xf0a35c,
  4: 0xe8657f,
  5: 0xc97ae0,
  6: 0x8f8cff,
  7: 0x5b9dff,
  8: 0x4fc3e8,
  9: 0x4fd6b0,
  10: 0x6fd967,
  11: 0xa8e05a,
  12: 0xd6e84f,
};
/** Positive ions are warm and negative ones cool. */
export const chargeColor = (charge: number | null): number =>
  !charge
    ? 0xc9ced6
    : charge > 0
      ? [0xf2c78a, 0xf0a35c, 0xe88048, 0xd9604a][Math.min(3, charge - 1)]!
      : [0x9cc4ff, 0x5b9dff, 0x4478e0, 0x3a5cc4][Math.min(3, -charge - 1)]!;

export const AXES = { a: 0xf26d6d, b: 0x6fd06f, c: 0x6d9cf2 } as const;
export const CELL = 0xb8bcc8;
export const PRIMITIVE = 0xf2b441;
export const PLANE = 0x5b9dff;
export const SECOND_PLANE = 0xf2b441;
export const DIRECTION = 0xf2c744;
export const MEASURE = 0xf5f5f5;
export const SPOTS = { some: 0x7fb0ff, none: 0x4a4e5a, lit: 0xf2c744, beam: 0xdfe6f5 } as const;
export const HOLES = { tetrahedral: 0xe8657f, octahedral: 0x57c99a } as const;
/** The panel's colour (--panel). */
export const BACKGROUND = 0x09090c;

/** Colours that people can name in commands. */
export const NAMED: Readonly<Record<string, number>> = {
  white: 0xf5f5f5,
  grey: 0x9a9aa3,
  gray: 0x9a9aa3,
  black: 0x2a2a30,
  red: 0xf2594b,
  orange: 0xf08f3d,
  yellow: 0xf5d742,
  green: 0x4fd96a,
  teal: 0x4fc9b8,
  cyan: 0x6fd3e0,
  blue: 0x5b8cff,
  navy: 0x3f5fb8,
  purple: 0xa98af5,
  magenta: 0xe065d0,
  pink: 0xf59ab8,
  brown: 0xb07a52,
  gold: 0xf2c744,
  silver: 0xc9ced6,
};

export const toHex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** Axes by how often they turn, mirrors and centres. */
export const SYMMETRY = {
  2: 0xf0c040,
  3: 0x57c99a,
  4: 0x5b9dff,
  6: 0xc58cf0,
  mirror: 0xf07f8f,
  glide: 0xc98a1f,
  centre: 0xffffff,
} as const;
