import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../../src/learn/glossary';
import { TOUR } from '../../src/learn/tour';
import { MOLECULE_TEXTS } from '../../src/molecules/molecule-texts';
import { MOLECULES } from '../../src/molecules/molecules';
import { readShapes } from '../../src/molecules/shapes';
import { countsOf } from '../../src/scenes/build';
import { SCENES, sceneOf } from '../../src/scenes';
import { textOf } from '../../src/scenes/texts';
import { buildScene } from '../../src/scenes/builders';

const ids = new Set(GLOSSARY.map(({ id }) => id));
const texts = [
  ...GLOSSARY.map(({ id, more }) => [`word ${id}`, more]),
  ...Object.entries(MOLECULE_TEXTS).map(([id, { text }]) => [`molecule ${id}`, text]),
  ...SCENES.flatMap(({ id }) => textOf(id).intro.map((text) => [`place ${id}`, text])),
  ...TOUR.flatMap(({ title, text }) => text.map((one) => [`tour ${title}`, one])),
] as [string, string][];

describe('texts', () => {
  it('only link to words that are explained', () => {
    const missing = texts.flatMap(([where, text]) =>
      [...text.matchAll(/\[\[([^\]|]+)/g)]
        .filter(([, id]) => !ids.has(id!))
        .map(([, id]) => `${where}: ${id}`),
    );
    expect(missing).toEqual([]);
  });

  it('are there for every molecule, and for nothing else', () => {
    expect(Object.keys(MOLECULE_TEXTS).toSorted()).toEqual([...MOLECULES.keys()].toSorted());
  });

  it('explain each word once', () => {
    expect(ids.size).toBe(GLOSSARY.length);
  });

  it('tell people to look for what is there', () => {
    const structures = readShapes(readFileSync('src/molecules/shapes.json', 'utf8'));
    for (const scene of SCENES) {
      const counts = countsOf(buildScene(scene.id, structures, 1));
      for (const [id] of textOf(scene.id).look)
        expect(counts.get(id) ?? 0, `${scene.id}: ${id}`).toBeGreaterThan(0);
      const step = TOUR.filter(({ show }) => show.scene === scene.id);
      for (const { show } of step) if (show.focus) expect(counts.has(show.focus)).toBe(true);
    }
  });

  it('lead the tour to every place, and leave the reactions for afterwards', () => {
    const seen = new Set(TOUR.map(({ show }) => show.scene));
    expect(seen).toEqual(new Set(SCENES.filter(({ group }) => !group).map(({ id }) => id)));
    for (const { show } of TOUR) expect(sceneOf(show.scene!)).toBeDefined();
  });
});
