import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built, type Filling } from './build';

/**
 * One block of cytoplasm. It is thin, about one ribosome, so that what you see through it is how
 * full it is: through a thick block every crowd looks the same from the front.
 */
const BLOCK = [108, 272, 26] as const;
/** Between two blocks, and around them. They are different places, not neighbours. */
const GAP = 16;

/** How many blocks stand side by side. */
export const BLOCKS = 4;

/** The whole scene, with a gap at both ends as well. */
export const CELLS_SIZE = [
  BLOCKS * BLOCK[0] + (BLOCKS + 1) * GAP,
  BLOCK[1],
  BLOCK[2],
] as const satisfies readonly [number, number, number];

/** The middle of block `i`, from the left. */
const middleOf = (i: number): number => (i - (BLOCKS - 1) / 2) * (BLOCK[0] + GAP);

/** Block `i`, as a room: upright, open above and below, and shut at the sides. */
const blockAt = (i: number): Room => {
  const middle = middleOf(i);
  return (x) => BLOCK[0] / 2 - Math.abs(x - middle);
};

/**
 * Four blocks of the same size, from the emptiest crowd to the fullest. No kind of molecule is in
 * two of them, so that what the app measures of one is never a mixture of two crowds.
 */
const FILLINGS: readonly Filling[] = [
  {
    // A cell like ours: about half what a bacterium holds, spread among far more kinds.
    room: blockAt(0),
    usual: 0.14,
    known: [
      ['ribosome80', 2500],
      ['proteasome', 700],
      ['hsp90', 9000],
    ],
    rest: [
      ['adk', 0.55],
      ['aldolase', 0.45],
    ],
  },
  {
    // E. coli, growing: about 300 g of large molecules in a litre.
    room: blockAt(1),
    usual: 0.25,
    known: [
      ['ribosome70', 18_000],
      ['groel', 2500],
      ['eftu', 90_000],
      ['trna', 200_000],
    ],
    rest: [
      ['pfk', 0.5],
      ['pyk', 0.5],
    ],
  },
  {
    // A red blood cell: a third of it is haemoglobin, and little else is left.
    room: blockAt(2),
    usual: 0.32,
    known: [
      ['carbonicAnhydrase', 11_000],
      ['peroxiredoxin', 14_000],
    ],
    rest: [['haemoglobin', 1]],
  },
  {
    // The matrix of a mitochondrion: about 500 g of protein in a litre.
    // A shade under the 0.4 that works out to: a random scatter jams at that density and never
    // comes apart, and these molecules are scattered at random.
    room: blockAt(3),
    usual: 0.38,
    known: [['pdhCore', 1500]],
    rest: [
      ['citrate', 0.5],
      ['malate', 0.5],
    ],
  },
];

/** Four crowds, side by side: the same room in three cells and in a power plant. */
export function cells(structures: Structures, seed: number): Built {
  return new Builder(structures, CELLS_SIZE, [false, true, true], seed).finish(FILLINGS);
}
