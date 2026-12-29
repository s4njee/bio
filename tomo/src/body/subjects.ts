import {
  BRAIN_SOURCES,
  HEART_SOURCES,
  PERSON_SOURCES,
  type Source,
  SOURCES,
} from '../learn/sources.ts';
import { BRAIN_TOUR, HEART_TOUR, PERSON_TOUR, TOUR, type TourStep } from '../learn/tour.ts';
import type { Look, ScanId } from '../state/look.ts';
import { BRAIN_FAMILIES, BRAIN_GROUPS, BRAIN_STEPS } from './brain.ts';
import { FAMILIES, type Family, type Group, GROUPS, type Step, STEPS } from './families.ts';
import { HEART_FAMILIES, HEART_GROUPS, HEART_STEPS } from './heart.ts';
import { PERSON_FAMILIES, PERSON_GROUPS, PERSON_STEPS } from './person.ts';
import {
  BRAIN_WINDOWS,
  brightnessOf,
  HEART_WINDOWS,
  PERSON_WINDOWS,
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
  readonly whose: 'Her' | 'A person’s';
  readonly families: readonly Family[];
  readonly groups: readonly Group[];
  readonly steps: readonly Step[];
  readonly windows: readonly Window[];
  readonly start: Look;
  readonly tour: readonly TourStep[];
  readonly sources: readonly Source[];
  readonly setting: Setting;
  readonly brightnessOf: (kept: number) => number;
  /** What has no name on a slice and is darker than this is liquid. */
  readonly liquidBelow?: number;
  /** The nerve fibres, if there are any: what one sees, and whether they are this person's own. */
  readonly fibres?: { readonly text: string; readonly isOwn: boolean };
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

export const SUBJECTS: readonly Subject[] = [TORSO, BRAIN, HEART, PERSON];
export const subjectOf = (id: ScanId): Subject => SUBJECTS.find((one) => one.id === id) ?? TORSO;
