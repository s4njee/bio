export type Vec3 = readonly [number, number, number];
/** x, y, z, w */
export type Quaternion = readonly [number, number, number, number];
/** Red, green and blue, from 0 to 1. */
export type Rgb = readonly [number, number, number];

/** Balls that keep their places to each other. */
export interface Body {
  /** x, y, z and radius of each. */
  readonly beads: Float32Array;
  /** Which colour each has, from 0 to 15. */
  readonly parts: Uint8Array;
  /** From the origin to the farthest place. */
  readonly reach: number;
}

/** Many copies of one body. */
export interface Group {
  readonly key: string;
  readonly body: Body;
  /** x, y, z, size, and the turn as x, y, z, w, for each copy. */
  readonly places: Float32Array;
  /** Drawn as one thing, without lines between the copies. */
  readonly joined: boolean;
  /** How far copies tremble, in nanometres. */
  readonly tremble: number;
  /** Belongs to the crowd, which can be left out in front. */
  readonly crowd: boolean;
  /** Seen through everything else: always, only the copy that is marked, or never. */
  readonly front: 'always' | 'marked' | 'never';
}

export interface Scene {
  readonly groups: readonly Group[];
  readonly size: Vec3;
}

export interface GroupLook {
  /** Sixteen, one for each part. */
  readonly colors: readonly Rgb[];
  readonly shown: 'yes' | 'faint' | 'no';
  /** Keeps its colours in a style that would give it others. */
  readonly own?: boolean;
}

export type Style = 'dark' | 'painting' | 'grey' | 'neon' | 'microscope' | 'depth';

export interface Look {
  readonly style: Style;
  readonly outlines: boolean;
  readonly shadows: boolean;
  /** A warm lamp at the upper left, in place of even light. */
  readonly lamp: boolean;
  /** The colour of its light, from 0 (a candle) to 1 (the day). */
  readonly daylight: number;
  /** Sharp only as far away as the middle of the picture, or as the copy that is marked. */
  readonly lens: boolean;
  readonly background: Rgb;
  /** Where the front is cut away, from 0 (all) to 1 (nothing). */
  readonly cut: number;
  /** How much of the crowd is left out in front, as the viewer sees it, from 0 to 1. */
  readonly clear: number;
}

/** Where the viewer is. */
export interface View {
  /** Turns the scene to face the viewer, whose right is x and whose up is y. */
  readonly rotation: Quaternion;
  /** What is in the middle of the picture, from the middle of the scene. */
  readonly offset: Vec3;
  /** How much of the scene the picture is high, in nanometres. */
  readonly height: number;
}

export interface Hit {
  readonly group: string;
  readonly index: number;
}

export interface EngineEvents {
  /** The pointer moved over a copy, or off all of them (null). In window coordinates. */
  onHover?(hit: Hit | null, x: number, y: number): void;
  onClick?(hit: Hit | null, event: PointerEvent): void;
  onDoubleClick?(hit: Hit | null): void;
  onView?(view: View): void;
  /** Before each picture while the engine runs. */
  onFrame?(now: number): void;
  onResize?(): void;
  /** The browser took the graphics card away. The engine is of no more use. */
  onLost?(reason: string): void;
}

/** What is wrong with drawing here, in words for the person who sees it. */
export class EngineError extends Error {}

/** The graphics card and the places it draws from, for whoever moves the molecules on it. */
export interface Card {
  readonly device: GPUDevice;
  /** Place, size and turn of every copy in the scene, group after group. */
  readonly places: GPUBuffer;
  /** Which copy a group's places begin at, or null if the scene has no such group. */
  slotOf(group: string): number | null;
}

/** Draws many copies of a few bodies. Knows nothing about cells. */
export interface Engine {
  setScene(scene: Scene): void;
  /** New places for the copies of one group, as many as before. */
  setPlaces(group: string, places: Float32Array): void;
  /** Places that are already on the card: only so that the pointer knows what it rests on. */
  notePlaces(group: string, places: Float32Array): void;
  /** The card the scene is drawn with, for moving the molecules there. Null if it has none. */
  card(): Card | null;
  /** Updated coordinates and radii for an existing body. Radius zero hides a bead. */
  setBeads(group: string, beads: Float32Array): void;
  setLooks(looks: ReadonlyMap<string, GroupLook>): void;
  setLook(look: Look): void;
  /** Gives one copy a bright rim. */
  mark(hit: Hit | null): void;
  /** Whether things move, so that a new picture is made all the time. */
  run(on: boolean): void;
  getView(): View;
  /** Go to a view, in `ms` milliseconds. */
  setView(view: Partial<View>, ms?: number): void;
  turn(right: number, down: number, roll?: number): void;
  /** Seen face on: dragging moves about instead of turning, and nothing turns the scene. */
  setFlat(on: boolean): void;
  zoom(factor: number): void;
  pick(x: number, y: number): Hit | null;
  /** The size of the place for the picture, in pixels of the page. */
  readonly width: number;
  readonly height: number;
  /** A picture without anything around it. */
  image(width: number, height: number): Promise<ImageData>;
  /** Resolves when a picture is finished. */
  settled(): Promise<void>;
  /** Milliseconds from frame to frame lately. */
  readonly frameTime: number;
  dispose(): void;
}
