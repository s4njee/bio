import type { Stage } from '../worker/messages';
import { fixed, type SceneMotion, xyz } from './motion-tools';
import { about, minus, plus, turned, type V3 } from './turns';

const PER_SECOND = Math.PI * 1.35;
/** Seconds. After whole turns the loop closes without a jump. */
export const TEN_TURNS = (20 * Math.PI) / PER_SECOND;

/** Rotate the c-rings and the attached central stalks around their measured axes. */
export function rotorMotion(stage: Stage): SceneMotion {
  const motors = fixed(stage).flatMap(({ shape, key }) => {
    const marks = stage.facts[shape]?.marks.rotors as readonly number[] | undefined;
    if (!marks?.length) return [];
    const { beads, parts } = stage.shapes[shape]!;
    const rotors = Array.from({ length: marks.length / 6 }, (_, i) => ({
      centre: marks.slice(6 * i, 6 * i + 3) as unknown as V3,
      axis: marks.slice(6 * i + 3, 6 * i + 6) as unknown as V3,
      offsets: Array.from(parts, (part, bead) => (part === 6 + i ? 4 * bead : -1)).filter(
        (k) => k >= 0,
      ),
    }));
    return [{ key, beads, rotors }];
  });
  return (seconds, target) => {
    const angle = seconds * PER_SECOND;
    for (const motor of motors) {
      const beads = motor.beads.slice();
      for (const { centre, axis, offsets } of motor.rotors) {
        const turn = about(axis, angle);
        for (const i of offsets)
          beads.set(plus(centre, turned(turn, minus(xyz(beads, i), centre))), i);
      }
      target.setBeads(motor.key, beads);
    }
  };
}
