import {
  AIRWAY_SOURCES,
  ARTERY_SOURCES,
  BRAIN_SOURCES,
  HEART_SOURCES,
  PERSON_SOURCES,
  ROOT_SOURCES,
  type Source,
  SOURCES,
  SPINE_SOURCES,
} from '../learn/sources.ts';
import {
  AIRWAY_TOUR,
  ARTERY_TOUR,
  BRAIN_TOUR,
  HEART_TOUR,
  PERSON_TOUR,
  ROOT_TOUR,
  SPINE_TOUR,
  TOUR,
  type TourStep,
} from '../learn/tour.ts';
import type { Look, ScanId } from '../state/look.ts';
import { AIRWAY_FAMILIES, AIRWAY_GROUPS, AIRWAY_STEPS, PEOPLE } from './airways.ts';
import { ARTERY_FAMILIES, ARTERY_GROUPS, ARTERY_STEPS } from './arteries.ts';
import { BRAIN_FAMILIES, BRAIN_GROUPS, BRAIN_STEPS } from './brain.ts';
import { FAMILIES, type Family, type Group, GROUPS, type Step, STEPS } from './families.ts';
import { HEART_FAMILIES, HEART_GROUPS, HEART_STEPS } from './heart.ts';
import { PERSON_FAMILIES, PERSON_GROUPS, PERSON_STEPS } from './person.ts';
import { ROOT_FAMILIES, ROOT_GROUPS, ROOT_STEPS } from './roots.ts';
import { SPINE_FAMILIES, SPINE_GROUPS, SPINE_STEPS, VERTEBRAE } from './spine.ts';
import {
  AIRWAY_WINDOWS,
  ARTERY_WINDOWS,
  arteryBrightnessOf,
  BRAIN_WINDOWS,
  brightnessOf,
  HEART_WINDOWS,
  PERSON_WINDOWS,
  ROOT_WINDOWS,
  rootBrightnessOf,
  SPINE_WINDOWS,
  spineBrightnessOf,
  type Way,
  type Window,
  WINDOWS,
} from './scan.ts';

/** How the 3D picture is set up. Lengths are in its own unit. */
export interface Setting {
  /** How many mm one unit is. */
  readonly unit: number;
  /** Room that all of it takes up, and how much more when it is pulled apart. */
  readonly high: number;
  readonly wide: number;
  readonly moreHigh: number;
  readonly moreWide: number;
  /** From where one looks at first: how far around and how far up. */
  readonly turn: number;
  readonly tip: number;
  /** How much of it there is below a cut across. */
  readonly cutHigh: number;
  readonly cutWide: number;
  /** Lit by a lamp over a table, and seen as through a lens. */
  readonly isStaged: boolean;
  /** How much darker it gets, and how much glows, when something turns to glass. */
  readonly dim?: number;
  readonly glow?: number;
  /** How deep the sharp part of the picture is, before the lens blurs. */
  readonly sharp?: number;
  /** The long axis around which the strands on the muscle wind, to the left, up and to the front. */
  readonly axis?: readonly [number, number, number];
  /** What the glass looks like, and how much of it one sees. Else it is cool and thin. */
  readonly glass?: { readonly color: string; readonly much: number };
}

/** One scan, and all that belongs to it. */
export interface Subject {
  readonly id: ScanId;
  readonly name: string;
  readonly line: string;
  /** Where its files are, and what the pictures of its slices are called. */
  readonly folder: string;
  readonly kind: string;
  /** What to call all of it in a sentence. */
  readonly what: string;
  /** Whose it is, at the beginning of a sentence. */
  readonly whose: 'Her' | 'A person’s' | 'A man’s' | 'Two people’s';
  readonly families: readonly Family[];
  readonly groups: readonly Group[];
  readonly steps: readonly Step[];
  readonly windows: readonly Window[];
  readonly start: Look;
  readonly tour: readonly TourStep[];
  readonly sources: readonly Source[];
  readonly setting: Setting;
  readonly brightnessOf: (kept: number) => number;
  /** What a brightness of 100 is, if that has a meaning. */
  readonly yardstick?: string;
  /** The vertebrae that can be looked at one by one. */
  readonly singles?: readonly string[];
  /** Whose parts are whose, if there is more than one person. Their names float above them. */
  readonly people?: readonly { readonly id: string; readonly name: string }[];
  /** What has no name on a slice and is darker than this is liquid. */
  readonly liquidBelow?: number;
  /** The nerve fibres, if there are any: what one sees, and whether they are this person's own. */
  readonly fibres?: {
    readonly text: string;
    readonly isOwn: boolean;
    /** What the lines are, where they aren’t nerve fibres. */
    readonly name?: string;
  };
  /** The slice from the front on which each spot shows its directions. */
  readonly spotsAt?: number;
  /** From where it can be cut. */
  readonly ways: readonly { readonly value: Way; readonly label: string }[];
  /** What lies at the left and at the right of a slice. */
  readonly edges: Readonly<Record<Way, readonly [string, string]>>;
  /** Where the slider under the slice begins and ends. */
  readonly ends: Readonly<Record<Way, readonly [string, string]>>;
}

const START = {
  step: 0,
  flips: new Set<string>(),
  family: null,
  part: null,
  isAlone: false,
  single: null,
  hasFibres: false,
  isByBundle: false,
  spots: null,
  still: null,
  apart: 0,
  cut: null,
  isTinted: false,
} as const;

const CUTS = {
  whose: 'Her',
  ways: [
    { value: 'top', label: 'Across' },
    { value: 'front', label: 'Front' },
    { value: 'side', label: 'Side' },
  ],
  edges: {
    top: ['Her right', 'Her left'],
    front: ['Her right', 'Her left'],
    side: ['Front', 'Back'],
  },
} as const;
const SIDES = { front: ['Back', 'Front'], side: ['Her right', 'Her left'] } as const;

export const TORSO: Subject = {
  id: 'torso',
  name: 'Torso',
  line: 'A CT of a woman of 73, from the hips to the head',
  folder: 'scan/',
  kind: 'ct',
  what: 'body',
  families: FAMILIES,
  groups: GROUPS,
  steps: STEPS,
  windows: WINDOWS,
  start: { ...START, scan: 'torso', at: { top: 258, front: 128, side: 150 }, window: 'soft' },
  tour: TOUR,
  sources: SOURCES,
  setting: {
    unit: 100,
    high: 8.9,
    wide: 5.6,
    moreHigh: 7,
    moreWide: 6,
    turn: 0.42,
    tip: 0.1,
    cutHigh: 6.4,
    cutWide: 5,
    isStaged: false,
  },
  brightnessOf,
  ...CUTS,
  ends: { top: ['Hips', 'Head'], ...SIDES },
};

export const BRAIN: Subject = {
  id: 'brain',
  name: 'Brain',
  line: 'An MRI of a donated brain, three times finer',
  folder: 'brain/',
  kind: 'mri',
  what: 'brain',
  families: BRAIN_FAMILIES,
  groups: BRAIN_GROUPS,
  steps: BRAIN_STEPS,
  windows: BRAIN_WINDOWS,
  start: { ...START, scan: 'brain', at: { top: 132, front: 196, side: 134 }, window: 'all' },
  tour: BRAIN_TOUR,
  sources: BRAIN_SOURCES,
  setting: {
    unit: 25,
    high: 6.6,
    wide: 7.4,
    moreHigh: 4.6,
    moreWide: 7.6,
    turn: 0.95,
    tip: 0.24,
    cutHigh: 6.6,
    cutWide: 6.6,
    isStaged: true,
  },
  brightnessOf: (kept) => kept,
  yardstick: 'white matter',
  liquidBelow: 62,
  fibres: { text: 'The main bundles, in a brain turned to glass.', isOwn: false },
  ...CUTS,
  ends: { top: ['Below', 'Above'], ...SIDES },
};

export const HEART: Subject = {
  id: 'heart',
  name: 'Heart',
  line: 'An MRI of a living heart while it beats',
  folder: 'heart/',
  kind: 'film',
  what: 'heart',
  whose: 'A person’s',
  families: HEART_FAMILIES,
  groups: HEART_GROUPS,
  steps: HEART_STEPS,
  windows: HEART_WINDOWS,
  start: { ...START, scan: 'heart', at: { top: 4, front: 2, side: 7 }, window: 'film' },
  tour: HEART_TOUR,
  sources: HEART_SOURCES,
  setting: {
    unit: 17,
    high: 7.4,
    wide: 7,
    moreHigh: 4.6,
    moreWide: 4.8,
    turn: 0.42,
    tip: 0.16,
    cutHigh: 6.6,
    cutWide: 6.6,
    isStaged: true,
    dim: 0.3,
    glow: 0.4,
    axis: [-0.67, 0.29, -0.69],
    glass: { color: '#ff9a86', much: 2.1 },
  },
  brightnessOf: (kept) => kept,
  ways: [
    { value: 'top', label: 'Across' },
    { value: 'front', label: 'Four rooms' },
    { value: 'side', label: 'Side' },
  ],
  edges: {
    top: ['Their right', 'Their left'],
    front: ['Their right', 'Their left'],
    side: ['Base', 'Tip'],
  },
  ends: { top: ['Tip', 'Base'], front: ['Below', 'Above'], side: ['Right', 'Left'] },
};

export const PERSON: Subject = {
  id: 'fibres',
  name: 'Fibres',
  line: 'One living brain, and the nerve fibres measured in it',
  folder: 'fibres/',
  kind: 'mri',
  what: 'brain',
  whose: 'A person’s',
  families: PERSON_FAMILIES,
  groups: PERSON_GROUPS,
  steps: PERSON_STEPS,
  windows: PERSON_WINDOWS,
  start: {
    ...START,
    scan: 'fibres',
    hasFibres: true,
    at: { top: 92, front: 88, side: 98 },
    window: 'all',
  },
  tour: PERSON_TOUR,
  sources: PERSON_SOURCES,
  setting: { ...BRAIN.setting, turn: 0.75, tip: 0.3, moreHigh: 4, moreWide: 5.4 },
  // White matter was kept at 160.
  brightnessOf: (kept) => kept / 1.6,
  yardstick: 'white matter',
  liquidBelow: 45,
  fibres: { text: 'Measured in this one person. The colour is the direction.', isOwn: true },
  spotsAt: 88,
  ways: CUTS.ways,
  edges: {
    top: ['Their right', 'Their left'],
    front: ['Their right', 'Their left'],
    side: ['Front', 'Back'],
  },
  ends: { top: ['Below', 'Above'], front: ['Back', 'Front'], side: ['Right', 'Left'] },
};

const THEIRS = {
  whose: 'A person’s',
  ways: CUTS.ways,
  edges: {
    top: ['Their right', 'Their left'],
    front: ['Their right', 'Their left'],
    side: ['Front', 'Back'],
  },
} as const;

export const SPINE: Subject = {
  id: 'spine',
  name: 'Spine',
  line: 'An MRI of a man’s lower back, with every projection of each vertebra',
  folder: 'spine/',
  kind: 'mri',
  what: 'spine',
  families: SPINE_FAMILIES,
  groups: SPINE_GROUPS,
  steps: SPINE_STEPS,
  windows: SPINE_WINDOWS,
  start: { ...START, scan: 'spine', at: { top: 254, front: 120, side: 90 }, window: 'all' },
  tour: SPINE_TOUR,
  sources: SPINE_SOURCES,
  setting: {
    unit: 34,
    high: 7.4,
    wide: 4.6,
    moreHigh: 3.4,
    moreWide: 1.6,
    turn: 2.5,
    tip: 0.16,
    cutHigh: 7.8,
    cutWide: 4.8,
    isStaged: true,
    dim: 0.3,
    glow: 0.15,
    glass: { color: '#8fcaff', much: 1.5 },
  },
  brightnessOf: spineBrightnessOf,
  yardstick: 'the inside of a vertebra',
  singles: VERTEBRAE,
  ...THEIRS,
  ends: { top: ['Below', 'Above'], front: ['Back', 'Front'], side: ['Right', 'Left'] },
};

export const ROOTS: Subject = {
  id: 'roots',
  name: 'Roots',
  line: 'The end of a living spinal cord, and its nerve roots one by one',
  folder: 'roots/',
  kind: 'mri',
  what: 'spinal canal',
  families: ROOT_FAMILIES,
  groups: ROOT_GROUPS,
  steps: ROOT_STEPS,
  windows: ROOT_WINDOWS,
  start: { ...START, scan: 'roots', at: { top: 557, front: 90, side: 100 }, window: 'all' },
  tour: ROOT_TOUR,
  sources: ROOT_SOURCES,
  setting: {
    unit: 40,
    high: 7.4,
    wide: 2.6,
    moreHigh: 1.6,
    moreWide: 3,
    turn: 2.62,
    tip: 0.12,
    cutHigh: 8,
    cutWide: 3.4,
    isStaged: true,
    dim: 0.2,
    glow: 0.3,
    glass: { color: '#8fcaff', much: 3.2 },
  },
  brightnessOf: rootBrightnessOf,
  yardstick: 'the liquid',
  ...THEIRS,
  ends: { top: ['Below', 'Above'], front: ['Back', 'Front'], side: ['Right', 'Left'] },
};

export const AIRWAYS: Subject = {
  id: 'airways',
  name: 'Lungs',
  line: 'CTs of two people side by side: clearer lungs and ill lungs',
  folder: 'airways/',
  kind: 'ct',
  what: 'lungs',
  families: AIRWAY_FAMILIES,
  groups: AIRWAY_GROUPS,
  steps: AIRWAY_STEPS,
  windows: AIRWAY_WINDOWS,
  start: { ...START, scan: 'airways', at: { top: 115, front: 98, side: 80 }, window: 'lung' },
  tour: AIRWAY_TOUR,
  sources: AIRWAY_SOURCES,
  setting: {
    unit: 62,
    high: 5.6,
    wide: 11,
    moreHigh: 2.4,
    moreWide: 3.6,
    turn: 0.1,
    tip: 0.08,
    cutHigh: 5.2,
    cutWide: 12.6,
    isStaged: true,
    dim: 0.15,
    glow: 0.25,
    glass: { color: '#8fcaff', much: 1.7 },
  },
  brightnessOf,
  ...THEIRS,
  whose: 'Two people’s',
  people: PEOPLE,
  edges: {
    top: ['Clearer lungs', 'Ill lungs'],
    front: ['Clearer lungs', 'Ill lungs'],
    side: ['Front', 'Back'],
  },
  ends: {
    top: ['Below', 'Above'],
    front: ['Back', 'Front'],
    side: ['Clearer lungs', 'Ill lungs'],
  },
};

/** Set in vite.config.ts: scans that this build leaves out. A link to one opens the torso. */
const hidden = (import.meta.env as { readonly HIDDEN?: readonly ScanId[] }).HIDDEN ?? [];

export const ARTERIES: Subject = {
  id: 'arteries',
  name: 'Arteries',
  line: 'The arteries of a living brain, seen by the blood that runs in them',
  folder: 'arteries/',
  kind: 'mri',
  what: 'brain',
  families: ARTERY_FAMILIES,
  groups: ARTERY_GROUPS,
  steps: ARTERY_STEPS,
  windows: ARTERY_WINDOWS,
  start: { ...START, scan: 'arteries', at: { top: 103, front: 212, side: 133 }, window: 'all' },
  tour: ARTERY_TOUR,
  sources: ARTERY_SOURCES,
  setting: {
    ...BRAIN.setting,
    turn: 0.62,
    tip: 0.2,
    moreHigh: 2.4,
    moreWide: 3,
    sharp: 1.5,
    dim: 0.25,
    glow: 0.35,
    glass: { color: '#8fb8e8', much: 1 },
  },
  brightnessOf: arteryBrightnessOf,
  yardstick: 'the brain',
  fibres: {
    name: 'Blood flow',
    text: 'From the neck to the tips. The way is real, the speed is not.',
    isOwn: false,
  },
  ...THEIRS,
  whose: 'A man’s',
  edges: {
    top: ['His right', 'His left'],
    front: ['His right', 'His left'],
    side: ['Front', 'Back'],
  },
  ends: { top: ['Below', 'Above'], front: ['Back', 'Front'], side: ['Right', 'Left'] },
};

export const SUBJECTS: readonly Subject[] = [
  TORSO,
  BRAIN,
  HEART,
  PERSON,
  SPINE,
  ROOTS,
  AIRWAYS,
  ARTERIES,
].filter(({ id }) => !hidden.includes(id));
export const subjectOf = (id: ScanId): Subject => SUBJECTS.find((one) => one.id === id) ?? TORSO;
