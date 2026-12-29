import type { Engine } from '../engine';
import type { Stage, StageGroup } from '../worker/messages';
import { type Q, type V3 } from './turns';

export type MotionTarget = Pick<Engine, 'setPlaces' | 'setBeads'>;
export type SceneMotion = (seconds: number, target: MotionTarget) => void;

export const clamp = (x: number) => Math.max(0, Math.min(x, 1));
export const ease = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const xyz = (values: Float32Array, i: number): V3 => [
  values[i]!,
  values[i + 1]!,
  values[i + 2]!,
];
export const orientation = (values: Float32Array, i: number): Q => [
  values[i + 4]!,
  values[i + 5]!,
  values[i + 6]!,
  values[i + 7]!,
];

export const fixed = (stage: Stage) => stage.groups.filter(({ usual }) => usual === null);
export const shaped = (stage: Stage, shape: string) =>
  stage.groups.find((group) => group.shape === shape && group.usual === null)!;

/** Edits a fresh copy of the original positions, so frames never accumulate rounding error. */
export function move(
  target: MotionTarget,
  group: StageGroup,
  edit: (places: Float32Array, i: number) => void,
): void {
  const places = group.places.slice();
  for (let i = 0; i < places.length; i += 8) edit(places, i);
  target.setPlaces(group.key, places);
}

export function slide(target: MotionTarget, group: StageGroup, [x, y, z]: V3): void {
  move(target, group, (places, i) => {
    places[i]! += x;
    places[i + 1]! += y;
    places[i + 2]! += z;
  });
}
