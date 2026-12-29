import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readShapes } from '../../src/molecules/shapes';
import { sceneOf } from '../../src/scenes';
import { motionOf } from '../../src/scenes/motion';
import { Player } from '../../src/worker/player';

const structures = readShapes(readFileSync('src/molecules/shapes.json', 'utf8'));
const open = (id: string) => new Player(sceneOf(id)!, structures, 0).stage;

it.each([
  'envelope',
  'gene',
  'ribosomes',
  'mitochondrion',
  'crista',
  'chloroplast',
  'tracks',
  'synapse',
  'nucleus',
  'muscle',
  'cilium',
  'phage',
  'rod',
  'bud',
  'redcell',
])('%s animates finite geometry without changing the size of its buffers', (id) => {
  const stage = open(id);
  const animate = motionOf(stage)!;
  const groups = new Map(stage.groups.map((group) => [group.key, group]));
  const capture = (phase: number) => {
    const updates = new Map<string, Float32Array>();
    animate(phase, {
      setPlaces: (key, places) => {
        const group = groups.get(key)!;
        expect(group.usual).toBeNull();
        expect(places).toHaveLength(group.places.length);
        expect(places.every(Number.isFinite)).toBe(true);
        const quaternionsAreUnit = places.every(
          (value, i) =>
            i % 8 !== 4 ||
            Math.abs(Math.hypot(value, places[i + 1]!, places[i + 2]!, places[i + 3]!) - 1) < 0.001,
        );
        expect(quaternionsAreUnit).toBe(true);
        updates.set(`places:${key}`, places);
      },
      setBeads: (key, beads) => {
        expect(beads).toHaveLength(stage.shapes[groups.get(key)!.shape]!.beads.length);
        expect(
          beads.every((value, i) => Number.isFinite(value) && (i % 4 !== 3 || value >= 0)),
        ).toBe(true);
        updates.set(`beads:${key}`, beads);
      },
    });
    return updates;
  };
  const first = capture(0);
  const later = capture(0.25);
  expect(later.size).toBeGreaterThan(0);
  expect(
    [...later].some(([key, values]) =>
      values.some((value, i) => Math.abs(value - first.get(key)![i]!) > 0.01),
    ),
  ).toBe(true);
});

it('rotates the mitochondrial rotors while holding the rest of the motor still', () => {
  const stage = open('crista');
  const shape = stage.shapes.synthasePair!;
  motionOf(stage)!(0.03, {
    setPlaces: () => {
      throw new Error('The motor must stay anchored in the membrane.');
    },
    setBeads: (_key, beads) => {
      for (const part of [6, 7]) {
        expect(
          beads.some(
            (value, i) =>
              shape.parts[Math.floor(i / 4)] === part && Math.abs(value - shape.beads[i]!) > 0.05,
          ),
        ).toBe(true);
      }
      expect(
        beads.every((value, i) => shape.parts[Math.floor(i / 4)]! >= 6 || value === shape.beads[i]),
      ).toBe(true);
    },
  });
});
