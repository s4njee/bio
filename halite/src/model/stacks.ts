import type { Filling } from '../crystal';

/** The words for what is in the holes, as commands have them. */
export const FILLINGS = [
  'none',
  'octahedral',
  'octahedral-half',
  'tetrahedral',
  'tetrahedral-half',
] as const satisfies readonly Filling[];

export const FILLING_NAMES: Readonly<Record<Filling, string>> = {
  none: 'Empty',
  octahedral: 'All octahedral holes',
  'octahedral-half': 'Every second layer of octahedral holes',
  tetrahedral: 'All tetrahedral holes',
  'tetrahedral-half': 'Half of the tetrahedral holes',
};

export const fillingFrom = (word: string | undefined): Filling => {
  const wanted = (word ?? 'none').toLowerCase();
  return (
    FILLINGS.find((one) => one === wanted) ??
    FILLINGS.find((one) => one.startsWith(wanted)) ??
    'none'
  );
};
