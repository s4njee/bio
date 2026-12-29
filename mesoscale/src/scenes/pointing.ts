import type { Stage } from '../worker/messages';
import { orientation, xyz } from './motion-tools';
import { SPOTS } from './spots';
import { by, plus, turned, type V3 } from './turns';

/** From the middle of a ring in the membrane to where its shaft can be seen, in nm. */
const SHAFT = 5;

/** Where things are right now. */
interface Now {
  places(key: string): Float32Array;
  beads(shape: string): Float32Array;
}

/** Where a spot of a place is right now, or null if nothing is there. */
export function pointIn(stage: Stage, id: string, now: Now): V3 | null {
  const spot = SPOTS[stage.scene]?.[id];
  if (!spot) return null;
  const [name, where, copy = 0] = spot;
  const fixed = stage.groups.filter(({ usual }) => usual === null);
  const group =
    fixed.find(({ shape }) => shape === name) ?? fixed.find(({ molecule }) => molecule === name);
  if (!group) return null;
  const places = now.places(group.key);
  const beads = now.beads(group.shape);
  const i = 8 * copy;
  // What is just coming or going has no name yet.
  if (!(places[i + 3]! >= 0.5)) return null;
  const isThere = (k: number) => beads[4 * k + 3]! > 0.15;
  const local = (): V3 | null => {
    if (typeof where === 'number') return isThere(where) ? xyz(beads, 4 * where) : null;
    if (where === 'end') {
      let k = beads.length / 4 - 1;
      while (k >= 0 && !isThere(k)) k--;
      return k < 0 ? null : xyz(beads, 4 * k);
    }
    if ('motor' in where) {
      const rotors = stage.facts[group.shape]!.marks.rotors as readonly number[];
      const [x, y, z, a, b, c] = rotors.slice(6 * where.motor) as [...V3, ...V3];
      return [x + SHAFT * a, y + SHAFT * b, z + SHAFT * c];
    }
    // The middle of what is there of one part.
    let count = 0;
    let sum: V3 = [0, 0, 0];
    stage.shapes[group.shape]!.parts.forEach((part, k) => {
      if (part !== where.part || !isThere(k)) return;
      sum = plus(sum, xyz(beads, 4 * k));
      count++;
    });
    return count ? by(sum, 1 / count) : null;
  };
  const at = local();
  return at && plus(xyz(places, i), turned(orientation(places, i), at));
}
