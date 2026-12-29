import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOLECULES } from '../../src/molecules/molecules';
import { readShapes } from '../../src/molecules/shapes';
import { SCENES } from '../../src/scenes';
import { buildScene } from '../../src/scenes/builders';
import { motionOf } from '../../src/scenes/motion';
import { pointIn } from '../../src/scenes/pointing';
import { Player } from '../../src/worker/player';
import { carbonsAt } from '../../src/scenes/fat';
import { onPath, pathOf } from '../../src/scenes/film';
import type { V3 } from '../../src/scenes/turns';
import { layOut, type Side } from '../../src/ui/viewport/tag-layout';

const structures = readShapes(readFileSync('src/molecules/shapes.json', 'utf8'));

/** Where the points of a scene are at a moment of its loop. */
function pointer(scene: (typeof SCENES)[number], ids: readonly string[]) {
  const { points } = buildScene(scene.id, structures, 1);
  const { stage } = new Player(scene, structures, 1);
  const motion = motionOf(stage);
  if (!motion) return (id: string, t: number) => (points[id] ? onPath(points[id], t) : null);
  const places = new Map(stage.groups.map((group) => [group.key, group.places]));
  const beads = new Map(Object.entries(stage.shapes).map(([id, { beads }]) => [id, beads]));
  const shapeOf = new Map(stage.groups.map(({ key, shape }) => [key, shape]));
  const known = new Map<number, Map<string, V3 | null>>();
  return (id: string, t: number) => {
    let now = known.get(t);
    if (!now) {
      motion(t, {
        setPlaces: (key, moved) => places.set(key, moved),
        setBeads: (key, moved) => beads.set(shapeOf.get(key)!, moved),
      });
      const at = { places: (key: string) => places.get(key)!, beads: (s: string) => beads.get(s)! };
      known.set(t, (now = new Map(ids.map((one) => [one, pointIn(stage, one, at)]))));
    }
    return now.get(id) ?? null;
  };
}

describe.each(SCENES.filter(({ film }) => film).map((scene) => [scene.id, scene] as const))(
  'the name tags of %s',
  (_id, scene) => {
    const { tags, steps } = scene.film!;
    const { fixed } = buildScene(scene.id, structures, 1);
    const pointAt = pointer(
      scene,
      tags.map(({ point }) => point),
    );

    it('point to something that is there, and name what is in the scene', () => {
      for (const { molecule, says } of tags) {
        expect(MOLECULES.has(molecule), molecule).toBe(true);
        expect(
          fixed.some((one) => one.molecule === molecule),
          molecule,
        ).toBe(true);
        for (const step of Object.keys(says)) expect(Number(step)).toBeLessThan(steps.length);
      }
    });

    it('are each seen in every step that they have words for', () => {
      for (const { point, says } of tags) {
        for (const step of Object.keys(says).map(Number)) {
          const [from, to] = [steps[step]![0], steps[step + 1]?.[0] ?? 1];
          const seen = Array.from(
            { length: 20 },
            (_, i) => from + ((to - from) * (i + 0.5)) / 20,
          ).some((t) => pointAt(point, t));
          expect(seen, `${point} in step ${step + 1}`).toBe(true);
        }
      }
    });

    it('are two to five at a time', () => {
      for (let t = 0.02; t < 0.94; t += 0.02) {
        const step = steps.findLastIndex(([from]) => t >= from);
        const now = tags.filter(({ says, point }) => says[step] && pointAt(point, t));
        expect(now.length, `at ${t.toFixed(2)}`).toBeGreaterThanOrEqual(2);
        expect(now.length, `at ${t.toFixed(2)}`).toBeLessThanOrEqual(5);
      }
    });
  },
);

it('counts the carbons of the fat up to sixteen', () => {
  expect(carbonsAt(0)).toBe(2);
  expect(carbonsAt(0.95)).toBe(16);
});

it('finds a point between two moments, and none where there is none', () => {
  const path = pathOf((t) => (t < 0.5 ? [t, 0, 0] : null));
  expect(onPath(path, 0.25)![0]).toBeCloseTo(0.25, 3);
  expect(onPath(path, 0.75)).toBeNull();
});

describe('the columns of name tags', () => {
  const at = (id: string, x: number, y: number) => ({ id, x, y, height: 40, wide: 90 });

  it('never lie over each other, nor out of the picture', () => {
    const all = [at('a', 10, 5), at('b', 40, 8), at('c', 20, 10), at('d', 30, 395)];
    const places = [...layOut(all, 500, 50, 400, new Map()).values()];
    for (const side of ['left', 'right']) {
      const ys = places
        .filter((one) => one.side === side)
        .map(({ y }) => y)
        .sort((a, b) => a - b);
      ys.forEach((y, i) => {
        expect(y).toBeGreaterThanOrEqual(50);
        expect(y + 40).toBeLessThanOrEqual(400);
        if (i) expect(y - ys[i - 1]!).toBeGreaterThanOrEqual(40);
      });
    }
  });

  it('keep a tag on its side until its molecule is clearly on the other', () => {
    const sides = new Map<string, Side>();
    layOut([at('a', 200, 100)], 500, 50, 400, sides);
    expect(sides.get('a')).toBe('left');
    layOut([at('a', 280, 100)], 500, 50, 400, sides);
    expect(sides.get('a')).toBe('left');
    layOut([at('a', 400, 100)], 500, 50, 400, sides);
    expect(sides.get('a')).toBe('right');
  });
});
