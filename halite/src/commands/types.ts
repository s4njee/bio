import type { SavedCamera } from '../model/types';
import type { Model } from '../model/types';

/** What is wrong with a command, in words for whoever gave it. */
export class CommandError extends Error {}

/** What a parameter takes, for completion. A list is of the words themselves. */
export type ParamKind =
  | 'structure'
  | 'object'
  | 'selection'
  | 'element'
  | 'color'
  | 'indices'
  | 'scene'
  | 'command'
  | 'tour'
  | readonly string[];

export interface Param {
  readonly name: string;
  readonly kind?: ParamKind;
  readonly optional?: boolean;
}

/** What the camera should do after a command. */
export type CameraMove =
  /** `start`: seen from where the first look at a structure is. */
  | { readonly kind: 'fit'; readonly start?: boolean }
  | {
      readonly kind: 'along';
      readonly towards: readonly [number, number, number];
      readonly up: readonly [number, number, number];
    }
  /** Turned only if this plane would be seen from its edge. */
  | { readonly kind: 'facing'; readonly normal: readonly [number, number, number] }
  | { readonly kind: 'to'; readonly camera: SavedCamera }
  | { readonly kind: 'atom'; readonly key: string }
  | { readonly kind: 'rock'; readonly on: boolean };

export interface Outcome {
  readonly model?: Model;
  /** For the log. */
  readonly say?: string;
  readonly camera?: CameraMove;
}

/** What commands can do besides changing the model. */
export interface CommandContext {
  readonly model: Model;
  /** Where the viewer is, to be saved in scenes. */
  camera(): SavedCamera;
  /** Text of a file that was opened, by its name. */
  file(name: string): string | undefined;
  progress(text: string): void;
  undo(steps: number): string;
  redo(steps: number): string;
  /** Show something in the panel on the right. */
  show(topic: string, detail?: string): void;
  picture(options: { width: number; height: number; background: number | null }): Promise<string>;
}

export interface CommandSpec {
  readonly group: string;
  readonly summary: string;
  readonly params: readonly Param[];
  readonly example: string;
  /** What is done isn't kept for undo, sessions and links. */
  readonly once?: boolean;
  /** The last parameter has everything that is left, commas and all. */
  readonly rest?: boolean;
  run(context: CommandContext, args: readonly string[]): Outcome | Promise<Outcome>;
}
