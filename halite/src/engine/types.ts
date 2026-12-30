export type Vec3 = readonly [number, number, number];
/** x, y, z, w */
export type Quaternion = readonly [number, number, number, number];
/** As 0xRRGGBB. */
export type Color = number;

export interface Ball {
  /** Stays the same while the scene changes, so that new balls can grow in. */
  readonly key: string;
  readonly position: Vec3;
  readonly radius: number;
  readonly color: Color;
  /** For balls in two colours: the other one, and how much of the ball has it. */
  readonly second?: Color;
  readonly share?: number;
  readonly alpha?: number;
  /** Has a bright rim. */
  readonly marked?: boolean;
  /**
   * For a ball that is drawn out: from its middle to its surface along three directions at right
   * angles. The radius is the longest of them.
   */
  readonly axes?: readonly [Vec3, Vec3, Vec3];
}

export interface Rod {
  readonly key: string;
  readonly from: Vec3;
  readonly to: Vec3;
  readonly radius: number;
  readonly color: Color;
  /** Of the half that ends at `to`. */
  readonly toColor?: Color;
  readonly alpha?: number;
  /** How many dashes it is broken into. */
  readonly dashes?: number;
}

/** A flat polygon with corners in order. */
export interface Patch {
  readonly corners: readonly Vec3[];
  readonly color: Color;
  readonly alpha: number;
}

/** An arrow head, from the middle of its round end to its tip. */
export interface Tip {
  readonly from: Vec3;
  readonly to: Vec3;
  readonly radius: number;
  readonly color: Color;
}

export interface SceneLabel {
  readonly position: Vec3;
  readonly text: string;
  /** Moves the label towards the viewer, so that it isn't inside of an atom. */
  readonly radius?: number;
  /** A class for the style sheet. */
  readonly kind?: string;
}

/** Cuts balls off at the sides of a box. Each pair of sides is low ≤ normal · place ≤ high. */
export type Box = readonly { readonly normal: Vec3; readonly low: number; readonly high: number }[];

export interface Scene {
  readonly balls: readonly Ball[];
  readonly rods: readonly Rod[];
  readonly patches: readonly Patch[];
  readonly tips: readonly Tip[];
  readonly labels: readonly SceneLabel[];
  /** A sphere around everything that matters. The view turns about its middle. */
  readonly centre: Vec3;
  readonly radius: number;
  /** Three pairs of sides. */
  readonly box?: Box;
}

export const EMPTY_SCENE: Scene = {
  balls: [],
  rods: [],
  patches: [],
  tips: [],
  labels: [],
  centre: [0, 0, 0],
  radius: 5,
};

/** Where the viewer is. */
export interface View {
  /** Turns the scene to face the viewer, whose right is x and whose up is y. */
  readonly rotation: Quaternion;
  /** What is in the middle of the picture, from the centre of the scene. */
  readonly offset: Vec3;
  /** How much of the scene the picture is high, in ångströms. */
  readonly height: number;
}

/**
 * One picture for each eye, next to each other. Parallel: the left one is for the left eye, seen
 * with relaxed eyes or in a viewer. Crossed: the other way round, seen with crossed eyes.
 */
export type Stereo = 'off' | 'parallel' | 'crossed';

export interface Look {
  /** Only for one scene: two have no room for it. */
  readonly stereo: Stereo;
  readonly perspective: boolean;
  /** How much far things fade, from 0 to 1. */
  readonly fade: number;
  readonly outlines: boolean;
  readonly shadows: boolean;
  /** A lamp near the scene in the place of even light, and its colour from candle (0) to day (1). */
  readonly lamp: boolean;
  readonly daylight: number;
  /** Sharp at one distance only, as through a lens near by. */
  readonly lens: boolean;
  readonly background: Color;
}

export const DEFAULT_LOOK: Look = {
  stereo: 'off',
  perspective: false,
  fade: 0.6,
  outlines: true,
  shadows: true,
  lamp: true,
  daylight: 0.25,
  lens: true,
  background: 0x09090c,
};

export interface Hit {
  /** Which of the scenes that are side by side. */
  readonly pane: number;
  readonly key: string;
}

export interface ImageOptions {
  readonly width: number;
  readonly height: number;
  /** null for a transparent picture. */
  readonly background: Color | null;
}

export interface EngineEvents {
  /** The pointer moved over a ball, or off all of them (null). In window coordinates. */
  onHover?(hit: Hit | null, x: number, y: number): void;
  onClick?(hit: Hit | null, event: PointerEvent): void;
  onMenu?(hit: Hit | null, x: number, y: number): void;
  onDoubleClick?(hit: Hit | null): void;
  onView?(view: View): void;
  /** The place for the picture has another size. */
  onResize?(): void;
  /** The browser took the graphics card away. The engine is of no more use. */
  onLost?(reason: string): void;
}

/** What is wrong with drawing here, in words for the person who sees it. */
export class EngineError extends Error {}

/** Draws scenes. Knows nothing about crystals: that is up to whoever makes the scenes. */
export interface Engine {
  /** One scene, or two side by side that turn together. */
  setScenes(scenes: readonly Scene[], options?: { grow?: boolean }): void;
  setLook(look: Look): void;
  getView(): View;
  /** Go to a view, in `ms` milliseconds. */
  setView(view: Partial<View>, ms?: number): void;
  /** The view that has the whole scene in it, from the same side. */
  fitted(): View;
  /** Turn by angles in radians, about the picture's up and right. */
  turn(right: number, down: number, roll?: number): void;
  zoom(factor: number): void;
  /** Turn slowly to and fro. */
  rock(on: boolean): void;
  pick(x: number, y: number): Hit | null;
  /** A picture of one pane. */
  image(options: ImageOptions, pane?: number): Promise<ImageData>;
  /** Where the labels are in a picture of this size, from its top left corner. */
  labelsIn(width: number, height: number, pane?: number): { text: string; x: number; y: number }[];
  /** Resolves when the picture is finished. For tests. */
  settled(): Promise<void>;
  /** Milliseconds from frame to frame lately. */
  readonly frameTime: number;
  dispose(): void;
}
