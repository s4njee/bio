import type { Shape } from '../molecules/shapes';
import type { Field } from '../sim/field';
import type { Reading } from '../sim/spread';

/** Molecules that are alike, as the page needs to know them. */
export interface StageGroup {
  readonly key: string;
  readonly molecule: string;
  readonly shape: string;
  readonly places: Float32Array;
  readonly joined: boolean;
  readonly tremble: number;
  /** For those that swim: how many there are at the usual crowding. */
  readonly usual: number | null;
  /** For those that act: all of their places, moment after moment of one loop. */
  readonly frames: Float32Array | null;
  /** Whether the last of those looks like the first, though other copies make it up. */
  readonly endless: boolean;
  /** Another look of copies that are counted already. */
  readonly again: boolean;
  /** Whether it can be left out in front. */
  readonly crowd: boolean;
}

/** What is known about a shape that comes from the Protein Data Bank. */
export interface ShapeFacts {
  readonly entry: string;
  readonly mass: number;
  readonly bump: number;
  readonly drift: number;
  readonly marks: Readonly<Record<string, number | readonly number[]>>;
}

/** What a graphics card needs to take the steps itself. */
export interface StageCard {
  readonly wraps: readonly [boolean, boolean, boolean];
  /** x, y, z and radius of the balls that never move. */
  readonly solids: Float32Array;
  /** The rooms on grids. */
  readonly fields: readonly Field[];
  /** For each swarm: zero for no room, else one more than its room's place in `fields`. */
  readonly rooms: Uint32Array;
  /** Whether the grids are as good as the rooms themselves. */
  readonly good: boolean;
}

/** A scene that was built. */
export interface Stage {
  readonly scene: string;
  readonly size: readonly [number, number, number];
  readonly groups: readonly StageGroup[];
  readonly shapes: Readonly<Record<string, Shape>>;
  readonly facts: Readonly<Record<string, ShapeFacts>>;
  /** Part of the main room that is filled at the usual crowding. */
  readonly usual: number;
  /** Where the name tags of a film point to, moment after moment. */
  readonly points: Readonly<Record<string, Float32Array>>;
}

export type ToWorker =
  | {
      readonly type: 'open';
      readonly id: number;
      readonly shapes: string;
      readonly scene: string;
      readonly crowding: number;
      readonly watch: string | null;
    }
  | { readonly type: 'step'; readonly id: number; readonly steps: number }
  | { readonly type: 'card'; readonly id: number }
  | { readonly type: 'crowd'; readonly id: number; readonly crowding: number }
  | { readonly type: 'watch'; readonly id: number; readonly molecule: string | null };

export type FromWorker =
  | { readonly type: 'opened'; readonly id: number; readonly stage: Stage }
  | { readonly type: 'card'; readonly id: number; readonly card: StageCard }
  | {
      readonly type: 'places';
      readonly id: number;
      /** Of all that swim, group after group. */
      readonly places: Float32Array;
      readonly time: number;
      /** Which molecule the reading is about. */
      readonly watched: string | null;
      readonly reading: Reading | null;
    }
  | { readonly type: 'failed'; readonly id: number; readonly message: string };
