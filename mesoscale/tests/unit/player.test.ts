import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readShapes } from '../../src/molecules/shapes';
import { sceneOf } from '../../src/scenes';
import { EXPRESSION_SCENE, expressionMotion } from '../../src/scenes/expression';
import { PLACE } from '../../src/sim/world';
import { countsIn } from '../../src/ui/counts';
import { Player } from '../../src/worker/player';

const structures = readShapes(readFileSync('src/molecules/shapes.json', 'utf8'));
const open = (id: string, crowding = 1) => new Player(sceneOf(id)!, structures, crowding);

describe('a scene that plays', () => {
  it('describes every shape that it uses', () => {
    const { stage } = open('envelope');
    for (const { shape } of stage.groups) expect(stage.shapes[shape]).toBeDefined();
  });

  it('counts as many molecules as it builds', () => {
    const player = open('tracks');
    const counts = countsIn(player.stage, 1);
    for (const [id, number] of player.counts()) {
      if (id !== 'kinesin') expect(counts.get(id)?.number, id).toBe(number);
    }
    expect(counts.get('kinesin')!.number).toBeGreaterThanOrEqual(1);
    expect(Number.isInteger(counts.get('kinesin')!.number)).toBe(true);
  });

  it('sends places for all that swim, and all are numbers', () => {
    const player = open('bacterium', 0.3);
    player.step(5);
    const places = player.places();
    const swimming = player.stage.groups.filter(({ usual }) => usual !== null);
    expect(places.length).toBe(swimming.reduce((sum, { places: one }) => sum + one.length, 0));
    expect(places.length % PLACE).toBe(0);
    expect(places.every(Number.isFinite)).toBe(true);
  });

  it('begins to measure anew when the crowd changes', () => {
    const player = open('bacterium', 0.1);
    player.watch('eftu');
    expect(player.step(70)?.watched).toBeGreaterThan(0);
    player.crowd(0.2);
    expect(player.step(1)).toBeNull();
  });

  it('extends one transcript, starts ribosomes in order, and grows their chains', () => {
    const { stage } = open(EXPRESSION_SCENE);
    const animate = expressionMotion(stage);
    const key = (shape: string) => stage.groups.find((group) => group.shape === shape)!.key;
    const frame = (seconds: number) => {
      const places = new Map<string, Float32Array>();
      const beads = new Map<string, Float32Array>();
      animate(seconds, {
        setPlaces: (key, data) => places.set(key, data),
        setBeads: (key, data) => beads.set(key, data),
      });
      const visible = (shape: string) =>
        beads.get(key(shape))!.filter((value, i) => i % 4 === 3 && value > 0).length;
      const ribosomes = places.get(key('ribosome70'))!;
      return {
        polymeraseX: places.get(key('copying'))![0]!,
        rna: visible('transcript'),
        sizes: [ribosomes[3], ribosomes[11], ribosomes[19]],
        firstRibosomeX: ribosomes[0]!,
        chains: [visible('chain0'), visible('chain1'), visible('chain2')],
      };
    };

    const early = frame(2);
    const first = frame(5);
    const second = frame(8);
    const last = frame(13);
    expect([early.sizes, first.sizes, second.sizes, last.sizes]).toEqual([
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ]);
    expect(first.rna).toBeGreaterThan(early.rna);
    expect(last.rna).toBeGreaterThan(second.rna);
    expect(last.polymeraseX).toBeGreaterThan(early.polymeraseX);
    expect(last.firstRibosomeX).toBeGreaterThan(second.firstRibosomeX);
    expect(first.chains[0]).toBeGreaterThan(0);
    expect(second.chains[0]).toBeGreaterThan(first.chains[0]!);
    expect(last.chains[0]).toBeGreaterThan(last.chains[1]!);
    expect(last.chains[1]).toBeGreaterThan(last.chains[2]!);
    expect(frame(15)).toEqual(frame(0));
  });
});
