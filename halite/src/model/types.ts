import type { Chance, Crystal, Indices, Stack, SymmetryKind, Vec3 } from '../crystal';

export const STYLES = ['ball-and-stick', 'space-filling', 'wireframe', 'ellipsoids'] as const;
export type Style = (typeof STYLES)[number];
export const RADII = ['ionic', 'atomic', 'vdw'] as const;
export type Radii = (typeof RADII)[number];
export const COLOR_SCHEMES = ['element', 'site', 'neighbours', 'charge', 'layer'] as const;
export type ColorScheme = (typeof COLOR_SCHEMES)[number];
export const LABELS = ['off', 'element', 'site', 'charge', 'share'] as const;
export type Labels = (typeof LABELS)[number];
export type HoleKind = 'tetrahedral' | 'octahedral';

/** Where a structure is from, which is also how it is made again. */
export type Source =
  | { readonly kind: 'library'; readonly id: string }
  | { readonly kind: 'cod'; readonly number: string }
  | { readonly kind: 'file'; readonly name: string }
  | { readonly kind: 'stack'; readonly stack: Stack }
  | { readonly kind: 'lattice'; readonly text: string };

export interface ShownPlane {
  readonly hkl: Indices;
  /** h·x + k·y + l·z on it. */
  readonly step: number;
  /** All parallel ones as well. */
  readonly family: boolean;
}

/** A kind of face, and how far it is from the middle of the grain. */
export interface GrainSide {
  readonly hkl: Indices;
  readonly far: number;
}

/** The reciprocal lattice in the place of the atoms. */
export interface ReciprocalView {
  /** Only the points of planes that this direction lies in, or null for all. */
  readonly zone: Indices | null;
  /** Ewald's sphere, with the rays in ångströms and the crystal turned by degrees. */
  readonly sphere: boolean;
  readonly wavelength: number;
  readonly turn: number;
}

/** Where the pattern is broken. Atoms are named by their keys. */
export interface Defects {
  readonly missing: readonly string[];
  /** Other elements in the place of an atom. */
  readonly swapped: Readonly<Record<string, string>>;
  /** Atoms between the others. */
  readonly added: readonly { readonly element: string; readonly fraction: Vec3 }[];
}
export const NO_DEFECTS: Defects = { missing: [], swapped: {}, added: [] };

export type Cut =
  | { readonly kind: 'sphere'; readonly atom: string; readonly radius: number }
  | { readonly kind: 'slab'; readonly hkl: Indices; readonly from: number; readonly to: number }
  /** Only the atoms on a plane, or on each plane of its family. */
  | { readonly kind: 'slice'; readonly hkl: Indices; readonly step: number };

/** How a structure is shown. Everything in it is set by commands. */
export interface ObjectView {
  readonly repeat: Vec3;
  /** Atoms on the sides of the block at all equivalent places, as in a textbook. */
  readonly boundary: boolean;
  /** Atoms beyond the block that finish a molecule or a polyhedron. */
  readonly complete: boolean;
  readonly style: Style;
  readonly radii: Radii;
  /** How often, in percent, an atom is inside of its ellipsoid. */
  readonly chance: Chance;
  readonly scheme: ColorScheme;
  /** By element or site label. */
  readonly colors: Readonly<Record<string, number>>;
  /** Elements and site labels. */
  readonly hidden: readonly string[];
  /** By element: 0 is clear and 1 is solid. */
  readonly opacity: Readonly<Record<string, number>>;
  readonly bonds: boolean;
  /** By pair, such as `O-Ti`: how long a bond may be, in ångströms. */
  readonly limits: Readonly<Record<string, number>>;
  /** Elements that have polyhedra drawn around them. */
  readonly polyhedra: readonly string[];
  readonly cell: boolean;
  readonly primitive: boolean;
  readonly labels: Labels;
  readonly planes: readonly ShownPlane[];
  readonly directions: readonly Vec3[];
  readonly cut: Cut | null;
  readonly holes: readonly HoleKind[];
  /** Cuts atoms off at the sides of the cell, so that only what belongs to it is left. */
  readonly trim: boolean;
  /** Only the atoms that the file lists, before symmetry makes copies of them. */
  readonly unique: boolean;
  /** The whole grain from outside, by the planes of its faces, or null. */
  readonly grain: readonly GrainSide[] | null;
  readonly reciprocal: ReciprocalView | null;
  readonly defects: Defects;
  /** Axes, mirrors and centres to draw in the cell. */
  readonly symmetry: readonly SymmetryKind[];
  /** An expression, or empty. */
  readonly selection: string;
  /** The same, for what is shown alone while the rest fades. */
  readonly isolated: string;
  /** Keys of two atoms for a distance and three for an angle. */
  readonly measurements: readonly (readonly string[])[];
}

export const DEFAULT_VIEW: ObjectView = {
  repeat: [1, 1, 1],
  boundary: true,
  complete: true,
  style: 'ball-and-stick',
  radii: 'ionic',
  chance: 90,
  scheme: 'element',
  colors: {},
  hidden: [],
  opacity: {},
  bonds: true,
  limits: {},
  polyhedra: [],
  cell: true,
  primitive: false,
  labels: 'off',
  planes: [],
  directions: [],
  cut: null,
  holes: [],
  trim: false,
  unique: false,
  grain: null,
  reciprocal: null,
  defects: NO_DEFECTS,
  symmetry: [],
  selection: '',
  isolated: '',
  measurements: [],
};

export interface CrystalObject {
  readonly name: string;
  readonly source: Source;
  readonly crystal: Crystal;
  readonly view: ObjectView;
}

export interface Drawing {
  readonly stereo: 'off' | 'parallel' | 'crossed';
  readonly perspective: boolean;
  readonly fade: number;
  readonly outlines: boolean;
  readonly shadows: boolean;
  readonly lamp: boolean;
  /** The colour of the lamp, from candlelight (0) to daylight (1). */
  readonly daylight: number;
  readonly lens: boolean;
}

/** A pattern that someone measured. */
export interface MeasuredPattern {
  readonly name: string;
  /** The angle 2θ in degrees, and the counts. */
  readonly points: readonly (readonly [number, number])[];
}

/** The X-ray pattern's settings. */
export interface PatternView {
  /** A tube, such as Cu, or a wavelength in ångströms. */
  readonly source: string;
  /** Of the crystals in the powder, in nanometres. */
  readonly size: number;
  /** The name of another structure whose pattern is drawn below. */
  readonly compare: string | null;
  /** Without the atoms that centre the lattice. */
  readonly corners: boolean;
  readonly measured: MeasuredPattern | null;
}

export interface SavedScene {
  readonly name: string;
  readonly note: string;
  readonly active: string;
  readonly beside: string | null;
  readonly views: Readonly<Record<string, ObjectView>>;
  readonly drawing: Drawing;
  readonly camera: SavedCamera;
}

export interface SavedCamera {
  readonly rotation: readonly [number, number, number, number];
  readonly offset: Vec3;
  readonly height: number;
}

/** What a teacher adds to scenes to make a lesson of them. */
export interface Lesson {
  readonly title: string;
  readonly text: string;
  readonly questions: readonly Question[];
}
export interface Question {
  readonly text: string;
  /** Empty when the answer is for a person to judge. */
  readonly answer: string;
}

/** Everything that is open, and how it is shown. Never changed in place. */
export interface Model {
  readonly objects: readonly CrystalObject[];
  /** The name of the one that commands are about. */
  readonly active: string | null;
  /** The name of the one next to it, or null. */
  readonly beside: string | null;
  readonly drawing: Drawing;
  readonly pattern: PatternView;
  readonly scenes: readonly SavedScene[];
  readonly lesson: Lesson;
  /** Selections with a name. */
  readonly names: Readonly<Record<string, string>>;
}

export const EMPTY_MODEL: Model = {
  objects: [],
  active: null,
  beside: null,
  drawing: {
    stereo: 'off',
    perspective: false,
    fade: 0.6,
    outlines: true,
    shadows: true,
    lamp: true,
    daylight: 0.25,
    lens: true,
  },
  pattern: { source: 'Cu', size: 200, compare: null, corners: false, measured: null },
  scenes: [],
  lesson: { title: '', text: '', questions: [] },
  names: {},
};

export const activeObject = (model: Model): CrystalObject | null =>
  model.objects.find(({ name }) => name === model.active) ?? null;
