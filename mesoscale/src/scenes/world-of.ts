import type { Structures } from '../molecules/shapes';
import { bakeField, type Field, fieldError } from '../sim/field';
import { type Room, World } from '../sim/world';
import { type Built, MOST } from './build';

/** What swims in a scene, ready to be scattered. */
export const makeWorld = (built: Built, structures: Structures, seed: number): World =>
  new World({
    size: built.size,
    wraps: built.wraps,
    solids: built.solids,
    seed,
    swarms: built.swimmers.map(({ shape, count, room }) => {
      const { bump, drift } = structures[shape]!;
      return { bump, drift, count, room };
    }),
  });

/**
 * Lets as many take part as a crowding asks for, from 0 to `MOST` times the usual. All kinds get
 * fewer by the same share, and places don't depend on the order, so what is left is a fair sample.
 */
export function setCrowding(world: World, built: Built, crowding: number): void {
  let i = 0;
  for (const { count, usual } of built.swimmers) {
    const wanted = Math.min(count, Math.round(usual * Math.min(MOST, crowding)));
    for (let k = 0; k < count; k++, i++) world.active[i] = k < wanted ? 1 : 0;
  }
}

/** The rooms of a scene on grids, so that a graphics card can keep molecules in them. */
export interface CardRooms {
  readonly fields: readonly Field[];
  /** For each swarm: zero for no room at all, else one more than its room's place in `fields`. */
  readonly rooms: Uint32Array;
  /**
   * Whether the grids are as good as the rooms themselves. A room that jumps from one value to
   * another is never read right, however fine the grid, and such a scene is left on the processor.
   */
  readonly good: boolean;
}

/** How far the grid may be from the room, on the average, in nanometres. */
const OFF = 0.1;

export function roomsOf(built: Built): CardRooms {
  const fields: Field[] = [];
  const known = new Map<Room, number>();
  const rooms = new Uint32Array(built.swimmers.length);
  let good = true;
  built.swimmers.forEach(({ room }, i) => {
    if (!room) return;
    let at = known.get(room);
    if (at === undefined) {
      const field = bakeField(room, built.size);
      const { strayed, mean } = fieldError(field, room);
      // One place in twenty thousand on the wrong side of a wall is one molecule gone astray.
      if (strayed > 0 || mean > OFF) good = false;
      at = fields.push(field) - 1;
      known.set(room, at);
    }
    rooms[i] = at + 1;
  });
  return { fields, rooms, good };
}
