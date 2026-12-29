import type { Structures } from '../molecules/shapes';
import type { SceneSpec } from '../scenes';
import { type Built, countsOf } from '../scenes/build';
import { buildScene } from '../scenes/builders';
import { makeWorld, roomsOf, setCrowding } from '../scenes/world-of';
import { READING, type Reading, SETTLING, type Spread, watchIn } from '../sim/spread';
import { PLACE, type World } from '../sim/world';
import type { Stage, StageCard, StageGroup } from './messages';

/** One scene in motion. Runs in the worker, and in tests. */
export class Player {
  readonly stage: Stage;
  private readonly built: Built;
  private readonly world: World;
  private spread: { spread: Spread; look: () => Float64Array } | null = null;
  watched: string | null = null;
  private wait = SETTLING;
  private sinceReading = 0;
  private reading: Reading | null = null;

  constructor(spec: SceneSpec, structures: Structures, crowding: number, seed = 1) {
    this.built = buildScene(spec.id, structures, seed);
    this.world = makeWorld(this.built, structures, seed);
    this.world.scatter();
    setCrowding(this.world, this.built, crowding);
    this.stage = this.describe(spec.id, structures);
  }

  private describe(scene: string, structures: Structures): Stage {
    const { built } = this;
    const places = this.places();
    let first = 0;
    const groups: StageGroup[] = [
      ...built.fixed.map((one, i) => ({
        key: `f${i}`,
        molecule: one.molecule,
        shape: one.shape,
        places: one.places,
        joined: one.joined,
        tremble: one.tremble,
        usual: null,
        frames: one.frames ?? null,
        endless: one.endless ?? false,
        again: one.again ?? false,
        crowd: false,
      })),
      ...built.swimmers.map((one, i) => {
        const from = first;
        first += one.count;
        return {
          key: `s${i}`,
          molecule: one.molecule,
          shape: one.shape,
          places: places.slice(PLACE * from, PLACE * first),
          joined: false,
          tremble: 0,
          usual: one.usual,
          frames: null,
          endless: false,
          again: false,
          crowd: one.crowd,
        };
      }),
    ];
    const used = new Set(groups.map(({ shape }) => shape));
    const shapes = Object.fromEntries(
      [...used].map((id) => {
        const { beads, parts, reach } = built.shapes[id] ?? structures[id]!;
        return [id, { beads, parts, reach }];
      }),
    );
    const facts = Object.fromEntries(
      [...used].flatMap((id) => {
        const one = built.shapes[id] ? undefined : structures[id];
        if (!one) return [];
        const { entry, mass, bump, drift, marks } = one;
        return [[id, { entry, mass, bump, drift, marks }]];
      }),
    );
    return {
      scene,
      size: built.size,
      groups,
      shapes,
      facts,
      usual: built.usual,
      points: built.points,
    };
  }

  /** What a graphics card needs to take the steps instead. Takes a moment: the rooms are baked. */
  card(): StageCard {
    const { built } = this;
    // The copy is handed over to the page, and the world here keeps its own.
    return { wraps: built.wraps, solids: built.solids.slice(), ...roomsOf(built) };
  }

  counts(): Map<string, number> {
    return countsOf(this.built);
  }

  places(): Float32Array {
    const places = new Float32Array(PLACE * this.world.count);
    this.world.write(places);
    return places;
  }

  get time(): number {
    return this.world.time;
  }

  crowd(crowding: number): void {
    setCrowding(this.world, this.built, crowding);
    this.world.settle();
    this.again();
  }

  watch(molecule: string | null): void {
    if (molecule === this.watched) return;
    this.watched = molecule;
    this.again();
  }

  /** Measurements begin anew when what they measure has changed. */
  private again(): void {
    this.spread = null;
    this.reading = null;
    this.wait = SETTLING;
    this.sinceReading = 0;
  }

  step(steps: number): Reading | null {
    for (let k = 0; k < steps; k++) {
      this.world.step();
      if (!this.watched) continue;
      if (this.wait > 0) {
        this.wait--;
        continue;
      }
      this.spread ??= watchIn(
        this.world,
        this.built.swimmers.flatMap((one, i) => (one.molecule === this.watched ? [i] : [])),
      );
      this.spread.spread.add(this.spread.look());
      if (++this.sinceReading >= READING) {
        this.sinceReading = 0;
        this.reading = this.spread.spread.read();
      }
    }
    return this.reading;
  }
}
