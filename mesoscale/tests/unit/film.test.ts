import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readShapes } from '../../src/molecules/shapes';
import { GROUPS, SCENES } from '../../src/scenes';
import { BUILDERS, buildScene } from '../../src/scenes/builders';
import { filmOf, FRAMES, showFilm } from '../../src/scenes/film';
import { about } from '../../src/scenes/turns';

const structures = readShapes(readFileSync('src/molecules/shapes.json', 'utf8'));
const PLACE = 8;

describe('a film', () => {
  it('goes evenly from one moment to the next, and round again', () => {
    const frames = filmOf((t) => [{ at: [t, 0, 0], turn: about([0, 1, 0], t) }]);
    const out = new Float32Array(PLACE);
    showFilm(frames, 0.5, out);
    expect(out[0]).toBeCloseTo(0.5, 3);
    showFilm(frames, 1.25, out);
    expect(out[0]).toBeCloseTo(0.25, 3);
    showFilm(frames, 0.5 + 0.5 / FRAMES, out);
    expect(Math.hypot(...out.slice(4))).toBeCloseTo(1, 5);
  });

  it('does not drag things across the scene that are only just there', () => {
    const frames = filmOf((t) => [t < 0.5 ? { at: [0, 0, 0], size: 0 } : { at: [80, 0, 0] }]);
    const out = new Float32Array(PLACE);
    showFilm(frames, 0.5 - 0.5 / FRAMES, out);
    expect(out[0]).toBe(80);
  });
});

describe('an endless film', () => {
  it('ends as it began, though other copies make it up', () => {
    // Two copies, one behind the other, that go on by as much as they are apart.
    const poses = (t: number) => [{ at: [t, 0, 0] as const }, { at: [t - 1, 0, 0] as const }];
    const frames = filmOf(poses, 4, true);
    const out = new Float32Array(2 * PLACE);
    showFilm(frames, 0.9999, out, true);
    expect(out[0]).toBeCloseTo(1, 3);
    expect(out[PLACE]).toBeCloseTo(0, 3);
    showFilm(frames, 0, out, true);
    expect([out[0], out[PLACE]]).toEqual([0, -1]);
  });

  it.each(['crawl', 'factory', 'fork', 'misfolded', 'engines'])('of %s has no seam', (id) => {
    for (const { molecule, places, frames, endless } of buildScene(id, structures, 1).fixed) {
      if (!frames || !endless) continue;
      const seen = (from: number) => {
        const list: string[] = [];
        for (let i = from; i < from + places.length; i += PLACE) {
          if (frames[i + 3]! < 0.05) continue;
          list.push([0, 1, 2, 3].map((k) => Math.round(2 * frames[i + k]!) / 2 + 0).join(' '));
        }
        return list.sort();
      };
      const [first, last] = [seen(0), seen(frames.length - places.length)];
      // Some things are only there in between.
      if (!first.length && !last.length) continue;
      expect(Math.abs(first.length - last.length), molecule).toBeLessThan(0.01 * first.length + 2);
      const known = new Set(first);
      // Rounding puts a few on the other side of a half.
      const same = last.filter((one) => known.has(one)).length;
      expect(same / last.length, molecule).toBeGreaterThan(0.97);
    }
  });
});

describe.each(
  SCENES.filter(
    ({ id, group }) =>
      group ||
      [
        'resistance',
        'vaccine',
        'defence',
        'crawl',
        'pull',
        'factory',
        'motor',
        'fork',
        'killer',
        'punch',
        'centriole',
        'apoptosome',
        'carboxysome',
        'ldl',
        'misfolded',
        'engines',
      ].includes(id),
  ).map((scene) => [scene.id, scene] as const),
)('the film of %s', (_id, scene) => {
  const film = scene.film!;
  const acting = buildScene(scene.id, structures, 1).fixed.filter(({ frames }) => frames);

  it('only has real numbers in it', () => {
    expect(acting.length).toBeGreaterThan(0);
    for (const { molecule, frames } of acting) {
      expect(frames!.every(Number.isFinite), molecule).toBe(true);
    }
  });

  it('never makes anything go too fast to follow', () => {
    let most = 0;
    let what = '';
    for (const { molecule, places, frames, endless } of acting) {
      const count = places.length;
      const moments = frames!.length / count - (endless ? 1 : 0);
      const perSecond = moments / film.seconds / scene.across!;
      for (let k = 0; k < moments; k++) {
        const [a, b] = [k * count, (endless ? k + 1 : (k + 1) % moments) * count];
        for (let i = 0; i < count; i += PLACE) {
          if (Math.min(frames![a + i + 3]!, frames![b + i + 3]!) < 0.1) continue;
          const speed =
            perSecond *
            Math.hypot(...[0, 1, 2].map((j) => frames![b + i + j]! - frames![a + i + j]!));
          if (speed > most) {
            most = speed;
            what = `${molecule} ${i / PLACE} at ${(k / moments).toFixed(3)}`;
          }
        }
      }
    }
    // In widths of the first view.
    expect(most, what).toBeLessThan(1.2);
  });
});

it.each(SCENES.filter(({ film }) => film).map(({ id, film }) => [id, film!] as const))(
  'the steps of %s are in order, from the beginning on',
  (_id, { steps }) => {
    const starts = steps.map(([from]) => from);
    expect(starts[0]).toBe(0);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(starts.at(-1)).toBeLessThan(1);
  },
);

it('lists every place under one heading, and the reactions last under their own', () => {
  const listed = GROUPS.flatMap(({ scenes }) => scenes.map(({ id }) => id));
  expect(listed).toHaveLength(new Set(listed).size);
  expect(listed.toSorted()).toEqual(Object.keys(BUILDERS).toSorted());
  expect(GROUPS.at(-1)!.name).toBe('Biochem');
  expect(GROUPS.at(-1)!.scenes.map(({ id }) => id)).toEqual([
    'pdh',
    'fat',
    'shredder',
    'clot',
    'crispr',
  ]);
  expect(SCENES.filter(({ group }) => group)).toEqual(GROUPS.at(-1)!.scenes);
});
