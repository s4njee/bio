import { type Shape, shapeOf, type Structures, VOLUME } from '../molecules/shapes';
import { randomFrom } from '../sim/random';
import { PLACE, type Room, World } from '../sim/world';
import { filmOf, FRAMES, pathOf, type Pose } from './film';
import { type Q, STILL, turned, type V3 } from './turns';

/** Molecules that stay where they are, all of one kind and one shape. */
export interface Fixed {
  readonly molecule: string;
  /** Of a structure, or of a shape that the scene made. */
  readonly shape: string;
  /** x, y, z, size and turn of each. */
  readonly places: Float32Array;
  /** Drawn as one thing, without lines between them. */
  readonly joined: boolean;
  /** How far they tremble, in nanometres. Only for the look of it. */
  readonly tremble: number;
  /** For those that act: all of their places, moment after moment of one loop. */
  readonly frames?: Float32Array;
  /** Whether the last moment looks like the first, though other copies make it up. */
  readonly endless?: boolean;
  /** Another look of copies that are counted already, such as awake ones. */
  readonly again?: boolean;
}

/** Molecules that swim. */
export interface Swimmers {
  readonly molecule: string;
  readonly shape: string;
  readonly room: Room | null;
  /** How many there are at the usual crowding. */
  readonly usual: number;
  /** How many are kept ready, for more crowding than usual. */
  readonly count: number;
  /** Whether it can be left out in front, to give a view of what is behind. */
  readonly crowd: boolean;
}

export interface Built {
  readonly size: readonly [number, number, number];
  readonly wraps: readonly [boolean, boolean, boolean];
  readonly fixed: readonly Fixed[];
  readonly swimmers: readonly Swimmers[];
  readonly solids: Float32Array;
  /** Shapes that only this scene has. */
  readonly shapes: Readonly<Record<string, Shape>>;
  /** Part of the main room that the molecules fill at the usual crowding. */
  readonly usual: number;
  /** Where the name tags of a film point to, moment after moment. */
  readonly points: Readonly<Record<string, Float32Array>>;
}

/** Crowding can go up to this many times the usual. */
export const MOST = 1.4;

/** How a room is filled. */
export interface Filling {
  readonly room: Room | null;
  /** Part of the volume at the usual crowding, at 1 mL for each gram. */
  readonly usual: number;
  /** Known ones, by how many are in a cubic micrometre. */
  readonly known: readonly (readonly [molecule: string, perCubicMicron: number])[];
  /** The rest of the volume, by shares. */
  readonly rest: readonly (readonly [molecule: string, share: number])[];
  /** Belongs to what the scene is about, so it is never left out in front. */
  readonly stays?: boolean;
}

/** Gathers what is in a scene. */
export class Builder {
  readonly random: () => number;
  private readonly groups = new Map<string, { fixed: Omit<Fixed, 'places'>; places: number[] }>();
  private readonly films: Fixed[] = [];
  private readonly points: Record<string, Float32Array> = {};
  private readonly solids: number[] = [];
  private readonly shapes: Record<string, Shape> = {};
  /** Balls of proteins that sit in membranes, where there is no room for lipids. */
  private readonly inMembranes: number[] = [];

  constructor(
    readonly structures: Structures,
    readonly size: readonly [number, number, number],
    readonly wraps: readonly [boolean, boolean, boolean],
    seed: number,
  ) {
    this.random = randomFrom(seed);
  }

  shape(id: string): Shape {
    const found = this.shapes[id] ?? this.structures[id];
    if (!found) throw new Error(`There is no shape called ${id}.`);
    return found;
  }

  add(
    molecule: string,
    at: V3,
    turn: Q = STILL,
    {
      shape = molecule,
      joined = false,
      tremble = 0,
      solid = true,
      membrane = false,
    }: {
      shape?: string;
      joined?: boolean;
      tremble?: number;
      /** Whether swimmers bump into it. */
      solid?: boolean;
      /** Whether it takes the place of lipids. */
      membrane?: boolean;
    } = {},
  ): void {
    const key = `${molecule}|${shape}`;
    let group = this.groups.get(key);
    if (!group) {
      this.groups.set(key, (group = { fixed: { molecule, shape, joined, tremble }, places: [] }));
    }
    group.places.push(...at, 1, ...turn);
    if (!solid && !membrane) return;
    const { beads } = this.shape(shape);
    for (let i = 0; i < beads.length; i += 4) {
      const [x, y, z] = turned(turn, [beads[i]!, beads[i + 1]!, beads[i + 2]!]);
      const ball = [x + at[0], y + at[1], z + at[2], beads[i + 3]!];
      if (solid) this.solids.push(...ball);
      if (membrane) this.inMembranes.push(...ball);
    }
  }

  /** Something that is there once, in a shape of its own. */
  addOwn(
    molecule: string,
    id: string,
    beads: Parameters<typeof shapeOf>[0],
    options: { solid?: boolean; joined?: boolean; tremble?: number } = {},
  ): void {
    this.shapes[id] = shapeOf(beads);
    this.add(molecule, [0, 0, 0], STILL, { ...options, shape: id });
  }

  /** Copies that act in a loop. Swimmers don't bump into them, so keep the crowd off. */
  act(
    molecule: string,
    poses: (t: number) => readonly Pose[],
    {
      shape = molecule,
      joined = false,
      tremble = 0,
      moments = FRAMES,
      endless = false,
      again = false,
    }: {
      shape?: string;
      joined?: boolean;
      tremble?: number;
      /** How many pictures are kept of a loop. Many copies that move evenly need few. */
      moments?: number;
      endless?: boolean;
      /** Another look of copies that are counted already. */
      again?: boolean;
    } = {},
  ): void {
    const frames = filmOf(poses, moments, endless);
    const places = frames.slice(0, 8 * poses(0).length);
    this.shape(shape);
    this.films.push({ molecule, shape, places, joined, tremble, frames, endless, again });
  }

  /** Something that a name tag can point to. Null while it is not there. */
  point(id: string, at: (t: number) => V3 | null): void {
    this.points[id] = pathOf(at);
  }

  addShape(id: string, beads: Parameters<typeof shapeOf>[0]): void {
    this.shapes[id] = shapeOf(beads);
  }

  /** Whether a lipid would be inside of a protein. Call after all proteins are in place. */
  lipidRoom(): (p: V3) => boolean {
    const CELL = 3;
    // Far more than any scene is wide, so that each cell has a number of its own.
    const MANY = 1024;
    const cells = new Map<number, number[]>();
    const all = this.inMembranes;
    const cellOf = (x: number) => Math.floor(x / CELL) + MANY / 2;
    for (let i = 0; i < all.length; i += 4) {
      const at = cellOf(all[i]!) + MANY * (cellOf(all[i + 1]!) + MANY * cellOf(all[i + 2]!));
      const list = cells.get(at);
      if (list) list.push(i);
      else cells.set(at, [i]);
    }
    return ([x, y, z]) => {
      const [i, j, k] = [cellOf(x), cellOf(y), cellOf(z)];
      for (let a = i - 1; a <= i + 1; a++) {
        for (let b = j - 1; b <= j + 1; b++) {
          for (let c = k - 1; c <= k + 1; c++) {
            for (const n of cells.get(a + MANY * (b + MANY * c)) ?? []) {
              const far = Math.hypot(x - all[n]!, y - all[n + 1]!, z - all[n + 2]!);
              if (far < all[n + 3]! + 0.45) return false;
            }
          }
        }
      }
      return true;
    };
  }

  finish(fillings: readonly Filling[]): Built {
    const solids = Float32Array.from(this.solids);
    const { size, wraps } = this;
    const empty = new World({ size, wraps, swarms: [], solids, seed: 1 });
    const swimmers = fillings.flatMap(({ room, usual, known, rest, stays }): Swimmers[] => {
      const space = empty.spaceOf(room);
      let left = usual * space;
      const out: Swimmers[] = [];
      const put = (id: string, number: number) => {
        const many = Math.max(1, Math.round(number));
        out.push({
          molecule: id,
          shape: id,
          room,
          usual: many,
          count: Math.ceil(many * MOST),
          crowd: !stays,
        });
      };
      const volume = (id: string) => VOLUME(this.structures[id]!.bump);
      for (const [id, perCubicMicron] of known) {
        const number = Math.max(1, Math.round((perCubicMicron * space) / 1e9));
        put(id, number);
        left -= number * volume(id);
      }
      const shares = rest.reduce((sum, [, share]) => sum + share, 0);
      for (const [id, share] of rest) put(id, (Math.max(0, left) * share) / shares / volume(id));
      return out;
    });
    return {
      size,
      wraps,
      solids,
      swimmers,
      shapes: this.shapes,
      points: this.points,
      usual: fillings[0]?.usual ?? 0,
      fixed: [
        ...[...this.groups.values()].map(({ fixed, places }) => ({
          ...fixed,
          places: Float32Array.from(places),
        })),
        ...this.films,
      ],
    };
  }
}

/**
 * How many copies there are. In an endless film some wait for their turn, so there it is the most
 * that are to be seen at any one moment.
 */
export function thereIn({
  places,
  frames,
  endless,
  again,
}: {
  places: Float32Array;
  frames?: Float32Array | null;
  endless?: boolean;
  again?: boolean;
}): number {
  if (again) return 0;
  const all = places.length / PLACE;
  if (!endless || !frames) return all;
  let most = 0;
  for (let from = 0; from < frames.length; from += places.length) {
    let count = 0;
    for (let i = 0; i < all; i++) if (frames[from + PLACE * i + 3]! >= 0.5) count++;
    most = Math.max(most, count);
  }
  return most;
}

/** How many of a kind a scene has, at the usual crowding. */
export function countsOf(built: Built): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (id: string, n: number) => counts.set(id, (counts.get(id) ?? 0) + n);
  built.fixed.forEach((one) => add(one.molecule, thereIn(one)));
  built.swimmers.forEach(({ molecule, usual }) => add(molecule, usual));
  return counts;
}
