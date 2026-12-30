import { describe, expect, it } from 'vitest';
import { lookUp, GLOSSARY, readText } from '../../src/learn/glossary';
import { commandsOf, TOURS } from '../../src/learn/tours';
import { LIBRARY } from '../../src/data/library';
import { BONDING } from '../../src/model/describe';
import { buildScene } from '../../src/model/scene';
import { makeBus } from './helpers';

const linksIn = (text: string) =>
  readText(text).flatMap((piece) => (typeof piece === 'string' ? [] : [piece.id]));

describe.each(TOURS.map((tour) => [tour.id, tour] as const))('the tour %s', (_, tour) => {
  it.each(tour.steps.map((step) => [step.title, step] as const))(
    'shows “%s”',
    async (_title, step) => {
      const { bus, errors, object } = makeBus();
      await bus.open(
        tour.title,
        commandsOf(step).map((text) => ({ text })),
        { quiet: true },
      );
      expect(errors).toEqual([]);
      const scene = buildScene(object());
      expect(scene.balls.length + scene.patches.length).toBeGreaterThan(0);
      for (const id of linksIn(step.text)) expect(lookUp(id), id).not.toBeNull();
      if (step.question) expect(step.question.choices).toContain(step.question.right);
    },
  );

  it('says where its story ends', () => {
    expect(tour.beyond.length).toBeGreaterThan(40);
  });
});

describe('the glossary', () => {
  it('has only links that lead somewhere, and no word twice', () => {
    for (const { more } of GLOSSARY)
      for (const id of linksIn(more)) expect(lookUp(id), id).not.toBeNull();
    expect(new Set(GLOSSARY.map(({ id }) => id)).size).toBe(GLOSSARY.length);
  });

  it.each(GLOSSARY.filter(({ show }) => show).map(({ id, show }) => [id, show!]))(
    'can show %s',
    async (_id, show) => {
      const { bus, errors } = makeBus();
      await bus.run(show);
      expect(errors).toEqual([]);
    },
  );

  it('explains in one plain sentence or two', () => {
    for (const { id, short } of GLOSSARY) expect(short.length, id).toBeLessThan(150);
  });
});

it('has something plain to say about every structure', () => {
  for (const { id, everyday, notice } of LIBRARY) {
    expect(everyday.length, id).toBeGreaterThan(20);
    expect(notice.length, id).toBeGreaterThan(20);
  }
  for (const { text } of Object.values(BONDING)) expect(text).toMatch(/\.$/);
});
