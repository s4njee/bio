import { thereIn } from '../scenes/build';
import type { Stage } from '../worker/messages';

/** These make up one large thing, so that the number of pieces drawn says little. */
const PARTS = new Set([
  'lipid',
  'thylakoid',
  'outerSkin',
  'plastoglobule',
  'vesicle',
  'parcel',
  'drop',
  'message',
  'messenger',
  'scaffold',
  'hooks',
  'sugar',
  'wall',
  'tripleTube',
  'bladeTie',
  'cartwheel',
  'cloud',
  'teichoic',
  'dna',
  'mrna',
  'coat',
  'stalk',
  'genome',
  'neck',
  'thickThread',
  'thinThread',
  'titin',
  'bindingC',
  'tropomyosin',
  'troponin',
  'hairSkin',
  'doublet',
  'filling',
  'outerArm',
  'innerArm',
  'spoke',
  'tie',
  'centralPair',
  'pairArms',
  'phageHead',
  'phageDna',
  'phageNeck',
  'sheath',
  'tailTube',
  'plate',
  'longFibre',
  'shortFibre',
  'rimPair',
  'rimTie',
  'rodIon',
  'dynamin',
  'spectrin',
  'pdhLinker',
  'heroCord',
  'victim',
  'tagCord',
  'fibrinTie',
  'fatCord',
  'preRna',
  'newDna',
  'primer',
  'hookPiece',
  'tailPiece',
  'tau',
  'amyloidBeta',
  'synuclein',
  'prion',
]);

export interface Count {
  readonly number: number;
  /** Whether it is what something larger is made of. */
  readonly isPart: boolean;
  readonly swims: boolean;
}

/** How many of each kind there are at a crowding, the ones that stay in place first. */
export function countsIn(stage: Stage, crowding: number): Map<string, Count> {
  const counts = new Map<string, Count>();
  for (const group of stage.groups) {
    const { molecule, usual } = group;
    const all = thereIn(group);
    const number = usual === null ? all : Math.min(all, Math.round(usual * crowding));
    const before = counts.get(molecule);
    counts.set(molecule, {
      number: (before?.number ?? 0) + number,
      isPart: PARTS.has(molecule),
      swims: usual !== null,
    });
  }
  // Two feet and a stalk are one motor.
  const motors = counts.get('kinesin');
  if (motors) counts.set('kinesin', { ...motors, number: motors.number / 3 });
  return counts;
}

/** What to write next to a name. Pieces of a membrane aren’t worth counting. */
export const countText = ({ number, isPart }: Count): string =>
  isPart ? '' : number.toLocaleString('en-GB');
