import { carbonsAt } from './fat';

/** A name tag in a film. It points to a molecule, and says what that is doing. */
export interface Tag {
  /** One of the points that the scene names. */
  readonly point: string;
  readonly molecule: string;
  /** Which part of the molecule gives the colour. */
  readonly part?: number;
  readonly name: string;
  /** For each step that it is shown in: what it does. It can change its name on the way. */
  readonly says: Readonly<Record<number, string | ((t: number) => string)>>;
  readonly names?: Readonly<Record<number, string>>;
}

/** By scene. The numbers are those of the steps, from 0 on. */
export const TAGS: Readonly<Record<string, readonly Tag[]>> = {
  pdh: [
    {
      point: 'pyruvate',
      molecule: 'pyruvate',
      name: 'Pyruvate',
      says: { 0: 'Half a sugar, on its way into E1', 1: 'Goes into E1' },
    },
    {
      point: 'e1',
      molecule: 'pdhE1',
      name: 'E1',
      says: {
        0: 'Takes in pyruvate',
        1: 'Cuts off one carbon, and loads the arm with the other two',
      },
    },
    {
      point: 'co2',
      molecule: 'co2',
      name: 'Carbon dioxide',
      says: { 1: 'The carbon that was cut off. You breathe it out', 2: 'Drifts off' },
    },
    {
      point: 'arm',
      molecule: 'heroArm',
      name: 'Swinging arm',
      says: {
        0: 'Comes back empty, to be loaded',
        1: 'Holds still at E1 while it is loaded',
        2: 'Swings to the core with its load',
        3: 'Gives its load away, and is left with two hydrogens',
        4: 'Drops the hydrogens at E3, and is ready again',
      },
    },
    {
      point: 'load',
      molecule: 'acetyl',
      name: 'Acetyl group',
      says: { 2: 'The two carbons, on the tip of the arm' },
    },
    {
      point: 'core',
      molecule: 'pdhCore',
      name: 'E2, the core',
      says: {
        2: 'Every arm grows out of it. It waits for the load',
        3: 'Moves the load from the arm to coenzyme A',
      },
    },
    {
      point: 'coa',
      molecule: 'coa',
      name: 'Coenzyme A',
      says: {
        2: 'Comes in through an opening of the core',
        3: 'Takes the two carbons',
        4: 'Leaves with them, for the citric acid cycle',
      },
      names: { 4: 'Acetyl-CoA' },
    },
    {
      point: 'e3',
      molecule: 'pdhE3',
      name: 'E3',
      says: { 4: 'Takes the two hydrogens off the arm' },
    },
    {
      point: 'nadh',
      molecule: 'nadh',
      name: 'NADH',
      says: { 4: 'Carries the hydrogens to where ATP is made' },
    },
  ],
  fat: [
    {
      point: 'shuttle',
      molecule: 'shuttle',
      name: 'Shuttle (ACP)',
      says: {
        0: 'Fetches the next two carbons',
        1: 'Holds the new piece in place',
        2: 'Brings the fat to be changed',
        3: 'Brings it to the next part',
        4: 'Brings it to the last part',
        5: 'Goes round six more times',
        6: 'Hands the fat over',
      },
    },
    {
      point: 'loads',
      molecule: 'synthaseFat',
      part: 2,
      name: 'Loader (MAT)',
      says: { 0: 'Puts a new piece on the shuttle' },
    },
    {
      point: 'newPiece',
      molecule: 'newPiece',
      name: 'New piece',
      says: { 0: 'Two carbons, and a third that will leave', 5: 'Two more carbons' },
    },
    {
      point: 'fat',
      molecule: 'fat',
      name: 'Growing fat',
      says: {
        0: 'Waits here, on the joiner',
        1: 'Is moved on to the new piece',
        4: 'Two carbons longer than before',
        5: (t) => `Now ${carbonsAt(t)} carbons long`,
        6: '16 carbons. Drifts off, to be stored or built in',
      },
      names: { 6: 'Palmitic acid' },
    },
    {
      point: 'joins',
      molecule: 'synthaseFat',
      part: 0,
      name: 'Joiner (KS)',
      says: { 0: 'Holds the fat meanwhile', 1: 'Joins the fat to the new piece' },
    },
    {
      point: 'co2',
      molecule: 'co2',
      name: 'Carbon dioxide',
      says: { 1: 'The third carbon leaves. That drives the step', 2: 'Drifts off' },
    },
    {
      point: 'reduces',
      molecule: 'synthaseFat',
      part: 5,
      name: 'First changer (KR)',
      says: { 2: 'Puts hydrogen on the new piece' },
    },
    {
      point: 'nadph1',
      molecule: 'nadph',
      name: 'NADPH',
      says: { 1: 'Brings hydrogen', 2: 'Brings the hydrogen' },
    },
    {
      point: 'dries',
      molecule: 'synthaseFat',
      part: 3,
      name: 'Dryer (DH)',
      says: { 3: 'Takes one water out of the new piece' },
    },
    {
      point: 'water',
      molecule: 'water',
      name: 'Water',
      says: { 3: 'Was part of the fat, and leaves', 4: 'Drifts off' },
    },
    {
      point: 'finishes',
      molecule: 'synthaseFat',
      part: 4,
      name: 'Last changer (ER)',
      says: { 4: 'Adds hydrogen once more' },
    },
    {
      point: 'nadph2',
      molecule: 'nadph',
      name: 'NADPH',
      says: { 3: 'Brings more hydrogen', 4: 'Brings the hydrogen' },
    },
    {
      point: 'cutter',
      molecule: 'cutter',
      name: 'Cutter (TE)',
      says: { 5: 'Waits until the fat has 16 carbons', 6: 'Cuts the fat off the shuttle' },
    },
  ],
  defence: [
    {
      point: 'sentinel',
      molecule: 'lipid',
      name: 'Dendritic cell',
      says: { 0: 'Has taken in spikes', 1: 'Shows a piece of the spike' },
    },
    {
      point: 'cutter',
      molecule: 'cathepsin',
      name: 'Cathepsin',
      says: { 0: 'Cuts them to pieces' },
    },
    {
      point: 'holder',
      molecule: 'holder',
      name: 'Holder (MHC II)',
      says: { 1: 'Carries one piece to the skin' },
    },
    {
      point: 'tReceptor',
      molecule: 'tReceptor',
      name: 'T cell receptor',
      says: {
        1: 'Feels for the one piece that it fits',
        2: 'Has found it. This T cell multiplies',
      },
    },
    {
      point: 'whole',
      molecule: 'vaccineSpike',
      name: 'Whole spike',
      says: { 2: 'Not cut, and in no holder' },
    },
    {
      point: 'bReceptor',
      molecule: 'bReceptor',
      name: 'B cell receptor',
      says: { 2: 'An antibody on feet. It grips the spike' },
    },
    {
      point: 'learner',
      molecule: 'lipid',
      name: 'B cell',
      says: { 2: 'Takes the spike in, and cuts it up' },
    },
    {
      point: 'helper',
      molecule: 'lipid',
      name: 'Helper T cell',
      says: { 3: 'Checks what the B cell has found' },
    },
    {
      point: 'shown',
      molecule: 'holder',
      name: 'Holder (MHC II)',
      says: { 3: 'The same piece, now on the B cell' },
    },
    {
      point: 'word',
      molecule: 'goAhead',
      name: 'Go-ahead (CD40)',
      says: { 3: 'Tells the B cell to go on' },
    },
    {
      point: 'factory',
      molecule: 'lipid',
      name: 'Plasma cell',
      says: { 4: 'Lets out thousands of antibodies a second' },
    },
    {
      point: 'antibody',
      molecule: 'antibody',
      name: 'Antibody',
      says: { 4: 'The receptor of the B cell, set free' },
    },
    {
      point: 'held',
      molecule: 'vaccineSpike',
      name: 'Spike',
      says: { 4: 'Is found, and held' },
    },
  ],
  vaccine: [
    {
      point: 'drop',
      molecule: 'drop',
      name: 'Vaccine',
      says: { 0: 'A drop of fat, with messages wound up in it' },
    },
    {
      point: 'held',
      molecule: 'drop',
      name: 'Taken in',
      says: { 0: 'Another one, already in a bubble' },
    },
    {
      point: 'message',
      molecule: 'message',
      name: 'Messenger RNA',
      says: {
        1: 'The instructions for a spike, and nothing else of the virus',
        2: 'Is read, and later taken apart',
      },
    },
    {
      point: 'ribosome',
      molecule: 'ribosome80',
      name: 'Ribosome',
      says: { 2: 'The cell’s own. It reads any message' },
    },
    {
      point: 'chain',
      molecule: 'nascent',
      name: 'New protein',
      says: { 2: 'Folds into a part of a spike' },
    },
    {
      point: 'parcel',
      molecule: 'parcel',
      name: 'Bubble',
      says: { 3: 'Carries the spike up' },
    },
    {
      point: 'newSpike',
      molecule: 'vaccineSpike',
      name: 'Spike',
      says: {
        3: 'Without a virus. It can’t infect anyone',
      },
    },
    {
      point: 'virusSpike',
      molecule: 'spike',
      name: 'Spike of the virus',
      says: {
        0: 'The same shape, on a real virus',
        1: 'Not here yet: this half is weeks later',
        3: 'Reaches for a cell',
      },
    },
    {
      point: 'receptor',
      molecule: 'receptor',
      name: 'Receptor (ACE2)',
      says: { 3: 'What the virus grips to get in', 4: 'Out of reach' },
    },
    {
      point: 'oldSpike',
      molecule: 'vaccineSpike',
      name: 'Spike',
      says: { 4: 'Taught your defence this shape, weeks ago' },
    },
    {
      point: 'antibody',
      molecule: 'antibody',
      name: 'Antibody',
      says: { 4: 'Holds a spike, and is in the way' },
    },
  ],
  resistance: [
    {
      point: 'gates',
      molecule: 'ompf',
      name: 'Porin',
      says: { 0: 'A gate for small things. The drug fits through' },
    },
    {
      point: 'drugLeft',
      molecule: 'ampicillin',
      name: 'Ampicillin',
      says: {
        0: 'A penicillin, on its way in',
        1: 'Sits in the enzyme and never leaves',
        2: 'Still holds on',
      },
    },
    {
      point: 'drugRight',
      molecule: 'ampicillin',
      name: 'Ampicillin',
      says: {
        0: 'The same drug, in a resistant bacterium',
        1: 'Is cut open, and does no harm any more',
      },
    },
    {
      point: 'wallBuilder',
      molecule: 'wallBuilder',
      name: 'Wall builder',
      says: { 1: 'Is jammed. The wall gets weak, and the cell will burst' },
    },
    {
      point: 'cutter',
      molecule: 'lactamase',
      name: 'Beta-lactamase',
      says: { 0: 'Drifts about, and waits', 1: 'Cuts the drug, and looks for the next' },
    },
    {
      point: 'secondLeft',
      molecule: 'minocycline',
      name: 'Minocycline',
      says: {
        2: 'Another drug, for ribosomes',
        3: 'Gets through the inner membrane too',
        4: 'Keeps the ribosome from working',
      },
    },
    {
      point: 'secondRight',
      molecule: 'minocycline',
      name: 'Minocycline',
      says: {
        2: 'Can’t be cut by that enzyme',
        3: 'Is gripped before it gets into the cell',
        4: 'Is pushed out again',
      },
    },
    {
      point: 'pump',
      molecule: 'effluxPump',
      part: 2,
      name: 'Pump (AcrAB-TolC)',
      says: { 3: 'Takes drugs in from the side', 4: 'Pushes them up through the pipe' },
    },
    {
      point: 'ribosome',
      molecule: 'ribosome70',
      name: 'Ribosome',
      says: { 3: 'Makes proteins. The drug fits it', 4: 'Is jammed, and makes nothing' },
    },
  ],
  shredder: [
    {
      point: 'protein',
      molecule: 'victim',
      name: 'Old protein',
      says: {
        0: 'Has to go, and drifts in',
        1: 'Its loose end slips into the motor',
        2: 'Is held by its loose end',
        3: 'Comes undone, like knitting',
        4: 'The rest of it follows',
      },
    },
    {
      point: 'tag',
      molecule: 'tag',
      name: 'Ubiquitin',
      says: {
        0: 'The tag that says: take this apart',
        1: 'Is held by the cap',
        2: 'Comes off, and is used again',
      },
    },
    {
      point: 'cap',
      molecule: 'shredder',
      part: 3,
      name: 'Cap',
      says: { 0: 'Lets in only what has a tag', 1: 'Catches the tag' },
    },
    {
      point: 'scissors',
      molecule: 'shredder',
      part: 4,
      name: 'Tag cutter (Rpn11)',
      says: { 1: 'Lies ready beside the tag', 2: 'Cuts the tag off' },
    },
    {
      point: 'motor',
      molecule: 'shredder',
      part: 2,
      name: 'Motor',
      says: {
        1: 'Six parts in a ring grip the loose end',
        2: 'Begins to pull',
        3: 'Pulls the chain through, and burns ATP for it',
        4: 'Goes on pulling',
      },
    },
    {
      point: 'blades',
      molecule: 'blade',
      name: 'Blades',
      says: {
        3: 'Cut the chain as it comes in',
        4: 'Cut again and again',
        5: 'Are ready for the next one',
      },
    },
    {
      point: 'pieces',
      molecule: 'victim',
      name: 'Short pieces',
      says: {
        3: 'Leave through the lower gate',
        4: 'About eight amino acids each',
        5: 'Are cut up further, and used again',
      },
    },
  ],
  clot: [
    {
      point: 'rod',
      molecule: 'fibrin',
      name: 'Fibrinogen',
      says: {
        0: 'A long rod that drifts in the blood',
        1: 'Is about to lose its covers',
        2: 'A rod without covers. It can lock on to others',
      },
      names: { 2: 'Fibrin' },
    },
    {
      point: 'cover',
      molecule: 'cover',
      name: 'Cover',
      says: { 0: 'Hides a sticky knob', 1: 'Is cut off, and drifts away' },
    },
    {
      point: 'thrombin',
      molecule: 'thrombin',
      name: 'Thrombin',
      says: {
        0: 'Is made where you are cut',
        1: 'Cuts the covers off',
        2: 'Goes on to the next rods',
        3: 'Cuts the last covers off',
      },
    },
    {
      point: 'knob',
      molecule: 'knob',
      name: 'Knob',
      says: { 1: 'Is bare now', 2: 'Fits a hole in the end of the next rod' },
    },
    {
      point: 'nextRod',
      molecule: 'fibrin',
      name: 'Next rod',
      says: { 2: 'Locks on, half a length further along', 3: 'Lies half a length further along' },
    },
    {
      point: 'ends',
      molecule: 'fibrin',
      part: 2,
      name: 'Two ends',
      says: {
        3: 'Meet at the middle of the rod beside them',
        5: 'Touch here, and are tied together',
      },
    },
    {
      point: 'pair',
      molecule: 'fibrin',
      name: 'Another pair of strands',
      says: {
        4: 'Comes alongside. Together they are a fibre',
        5: 'Lies in its place in the fibre',
      },
    },
    {
      point: 'tier',
      molecule: 'tier',
      name: 'Factor XIII',
      says: { 5: 'Runs along and ties the ends' },
    },
    {
      point: 'tie',
      molecule: 'fibrinTie',
      name: 'Tie',
      says: { 5: 'A strong bond between two ends', 6: 'Holds until the skin has healed' },
    },
    {
      point: 'net',
      molecule: 'fibrin',
      name: 'More fibres',
      says: { 4: 'Finished ones, further back', 6: 'Cross this one, and make a net' },
    },
  ],
};
