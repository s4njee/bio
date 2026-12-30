import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readShapes } from '../../src/molecules/shapes';
import { moleculeText } from '../../src/molecules/molecule-texts';
import { molecule } from '../../src/molecules/molecules';
import { countsOf } from '../../src/scenes/build';
import { SCENES } from '../../src/scenes';
import { buildScene } from '../../src/scenes/builders';
import { makeWorld } from '../../src/scenes/world-of';

const structures = readShapes(readFileSync('src/molecules/shapes.json', 'utf8'));

describe.each(SCENES.map((scene) => [scene.id, scene] as const))('%s', (_id, scene) => {
  const built = buildScene(scene.id, structures, 1);
  const counts = countsOf(built);

  it('has everything that its text promises, as many as it says', () => {
    for (const [id, least, most] of scene.promises) {
      expect(counts.get(id) ?? 0, id).toBeGreaterThanOrEqual(least);
      expect(counts.get(id) ?? 0, id).toBeLessThanOrEqual(most);
    }
  });

  it('only has molecules that are described', () => {
    for (const id of counts.keys()) {
      expect(molecule(id).name).not.toBe('');
      expect(moleculeText(id).text).not.toBe('');
    }
  });

  it('places every molecule, without deep overlaps', () => {
    const world = makeWorld(built, structures, 1);
    world.scatter();
    for (let i = 0; i < 30; i++) world.step();
    const depths = world.overlaps();
    const deep = depths.filter((depth) => depth > 0.4).length;
    expect(deep / depths.length).toBeLessThan(0.01);
    expect(Math.max(...depths)).toBeLessThan(0.9);
    const { swarms } = world.setup;
    for (let i = 0; i < world.count; i++) {
      const { room, bump } = swarms[world.swarm[i]!]!;
      if (room) expect(room(world.x[i]!, world.y[i]!, world.z[i]!)).toBeGreaterThan(0.5 * bump);
    }
  });
});

describe('two kinds of wall', () => {
  it('lets vancomycin through the thick wall, but not through the outer membrane', () => {
    const built = buildScene('walls', structures, 1);
    const world = makeWorld(built, structures, 1);
    world.scatter();
    let first = 0;
    for (const { molecule: id, count } of built.swimmers) {
      if (id === 'vancomycin') break;
      first += count;
    }
    const { count } = built.swimmers.find(({ molecule: id }) => id === 'vancomycin')!;
    const all = Array.from({ length: count }, (_, k) => first + k);
    // Below the thick wall, or above it. The membranes are at −28 and, on the left, −5 nm.
    const crossed = new Set<number>();
    const above = all.filter((i) => world.x[i]! > 0 && world.y[i]! > 29);
    for (let step = 0; step < 6000; step++) {
      world.step();
      if (step % 200) continue;
      for (const i of above) if (world.y[i]! < -4) crossed.add(i);
      for (const i of all) if (world.x[i]! < 0) expect(world.y[i]!).toBeGreaterThan(-5);
    }
    expect(crossed.size).toBeGreaterThan(0);
  }, 60_000);
});

describe('how bacteria resist', () => {
  it('keeps the second drug out of the resistant cell, and cut drugs where they are cut', () => {
    const built = buildScene('resistance', structures, 1);
    const world = makeWorld(built, structures, 1);
    world.scatter();
    const range = (id: string) => {
      let first = 0;
      for (const { molecule, count } of built.swimmers) {
        if (molecule === id) return Array.from({ length: count }, (_, k) => first + k);
        first += count;
      }
      return [];
    };
    const minocycline = range('minocycline');
    const cut = range('cutAmpicillin');
    expect(minocycline.length).toBeGreaterThan(0);
    expect(cut.length).toBeGreaterThan(0);
    for (let step = 0; step <= 2000; step++) {
      world.step();
      if (step % 100) continue;
      // The outer membrane is at 14 nm, and the resistant bacterium is on the right.
      for (const i of minocycline) {
        if (world.x[i]! > 0) expect(world.y[i]!).toBeGreaterThan(13);
      }
      for (const i of cut) {
        expect(world.x[i]!).toBeGreaterThan(0);
        expect(world.y[i]!).toBeLessThan(14);
        expect(world.y[i]!).toBeGreaterThan(-15);
      }
    }
  }, 60_000);
});
