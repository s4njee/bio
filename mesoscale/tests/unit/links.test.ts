import { describe, expect, it } from 'vitest';
import { SCENES } from '../../src/scenes';
import { opened, readLink, type Settings, START, writeLink } from '../../src/state/record';

const bacterium = opened(START, 'bacterium');

describe('a link', () => {
  it.each(SCENES.map(({ id }) => id))('is short for %s as it opens', (id) => {
    const link = writeLink(opened(START, id), null);
    expect(link).toBe(`#/${id}`);
    expect(readLink(link)).toEqual({ settings: opened(START, id), view: null });
  });

  it('brings back everything that was set', () => {
    const settings: Settings = {
      ...bacterium,
      crowding: 0.35,
      style: 'painting',
      outlines: false,
      shadows: false,
      cut: 0.4,
      clear: 0.25,
      focus: 'ribosome70',
      hidden: ['trna', 'adk'],
    };
    const view = { rotation: [0, 0.6, 0, 0.8], offset: [1.5, -2, 10], height: 80 } as const;
    expect(readLink(writeLink(settings, view))).toEqual({ settings, view });
  });

  it('leaves out what makes no sense', () => {
    const got = readLink(
      '#/bacterium?crowd=9000&style=x&only=nobody&hide=trna,%3Cb%3E&cut=no&view=1,2,NaN',
    );
    expect(got?.settings).toEqual({ ...bacterium, crowding: 1.4, hidden: ['trna'] });
    expect(got?.view).toBeNull();
    expect(readLink('#/nowhere')).toBeNull();
    expect(readLink('')).toBeNull();
  });
});
