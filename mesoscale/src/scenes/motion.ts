import type { Stage } from '../worker/messages';
import { EXPRESSION_SCENE, expressionMotion } from './expression';
import { geneMotion } from './gene-motion';
import { ciliumMotion, muscleMotion, redCellMotion } from './mechanics';
import type { MotionTarget, SceneMotion } from './motion-tools';
import { rotorMotion, TEN_TURNS } from './rotors';
import { budMotion, phageMotion, rodMotion } from './sequence-motion';
import { nucleusMotion, synapseMotion, tracksMotion } from './transport';

/**
 * What moves in a place, and how long one loop is on the clock of the motion itself. Some take
 * their time over the start: that lasts for the first part of a loop, and ends at the second.
 */
const motions: Readonly<
  Record<
    string,
    readonly [
      loop: number,
      make: (stage: Stage) => SceneMotion,
      start?: readonly [lasts: number, until: number],
    ]
  >
> = {
  [EXPRESSION_SCENE]: [15, expressionMotion],
  gene: [15, geneMotion],
  envelope: [TEN_TURNS, rotorMotion],
  mitochondrion: [TEN_TURNS, rotorMotion],
  crista: [TEN_TURNS, rotorMotion],
  chloroplast: [TEN_TURNS, rotorMotion],
  tracks: [7.4, tracksMotion, [0.14, 0.06]],
  synapse: [9, synapseMotion, [0.16, 0.078]],
  nucleus: [10, nucleusMotion],
  muscle: [4.8, muscleMotion],
  cilium: [3.1, ciliumMotion],
  phage: [11, phageMotion, [0.16, 0.06]],
  rod: [10, rodMotion],
  bud: [10.5, budMotion],
  redcell: [6, redCellMotion],
};

/** Puts everything where it is at a moment of the loop, from 0 to 1. */
export type Choreography = (phase: number, target: MotionTarget) => void;

export function motionOf(stage: Stage): Choreography | null {
  const found = motions[stage.scene];
  if (!found) return null;
  const [loop, make, [lasts, until] = [0, 0]] = found;
  const motion = make(stage);
  // The hair begins at one end of its stroke, and not in the middle.
  const first = stage.scene === 'cilium' ? 0.75 : 0;
  const at = (phase: number) =>
    phase < lasts ? (phase * until) / lasts : until + ((phase - lasts) * (1 - until)) / (1 - lasts);
  return (phase, target) => motion(((at(phase) + first) % 1) * loop, target);
}
