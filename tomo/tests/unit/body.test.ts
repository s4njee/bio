import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { FAMILIES, familyOf, nameOf, STEPS } from '../../src/body/families';
import { type Body, readBody } from '../../src/body/load';
import { brightnessOf, pointOf, type Scan, shapeOf } from '../../src/body/scan';
import { GLOSSARY, lookUp, readText } from '../../src/learn/glossary';
import { TOUR } from '../../src/learn/tour';
import { TORSO } from '../../src/body/subjects';
import { flipped, isShown, muchOf, readLink, writeLink } from '../../src/state/look';

const START = TORSO.start;

const file = (name: string) =>
  new Uint8Array(gunzipSync(readFileSync(new URL(`../../public/scan/${name}`, import.meta.url))));
let body: Body;
let owner: Uint8Array;
beforeAll(async () => {
  body = await readBody(file('body.bin').slice().buffer);
  owner = file('owner.bin');
});
const part = (id: string) => body.parts.find((one) => one.id === id)!;
/** The middle of its corners: to her left, up and to the front, in mm. */
const middle = (id: string) => {
  const { at } = part(id);
  const sum = [0, 0, 0];
  for (let i = 0; i < at.length; i++) if (i % 4 < 3) sum[i % 4]! += at[i]! / 20;
  return sum.map((v) => (4 * v) / at.length);
};

describe('her parts', () => {
  it('all belong to exactly one family, and no family is empty', () => {
    for (const { id } of body.parts)
      expect(
        FAMILIES.filter(({ parts }) => parts.test(id)).map((one) => one.id),
        id,
      ).toHaveLength(1);
    for (const family of FAMILIES)
      expect(
        body.parts.some(({ id }) => family.parts.test(id)),
        family.id,
      ).toBe(true);
  });

  it('have names for people', () => {
    const names = body.parts.map(({ id }) => nameOf(id));
    for (const name of names) expect(name).toMatch(/^[A-Z][^_]+$/);
    expect(new Set(names).size).toBe(names.length);
    expect(nameOf('rib_left_5')).toBe('Fifth rib, left');
    expect(nameOf('lung_middle_lobe_right')).toBe('Middle lobe of the right lung');
  });

  it('are the right way round', () => {
    // Heart, spleen and stomach are on her left, the liver on her right.
    expect(middle('heart')[0]).toBeGreaterThan(0);
    expect(middle('spleen')[0]).toBeGreaterThan(60);
    expect(middle('liver')[0]).toBeLessThan(-30);
    for (const { id } of body.parts.filter((one) => one.id.endsWith('_left'))) {
      const other = id.replace(/_left$/, '_right');
      if (part(other)) expect(middle(id)[0], id).toBeGreaterThan(middle(other)[0]!);
    }
    expect(middle('skull')[1]).toBeGreaterThan(middle('heart')[1]!);
    expect(middle('heart')[1]).toBeGreaterThan(middle('sacrum')[1]!);
    expect(middle('sternum')[2]).toBeGreaterThan(middle('vertebrae_T6')[2]! + 80);
  });

  it('have faces that look outwards, and as much room inside as was outlined', () => {
    for (const id of ['liver', 'heart', 'spleen', 'kidney_left', 'brain', 'lung_upper_lobe_left']) {
      const { at, corners, cm3 } = part(id);
      let six = 0;
      const p = (i: number) => [0, 1, 2].map((k) => at[4 * corners[i]! + k]! / 20);
      for (let i = 0; i < corners.length; i += 3) {
        const [a, b, c] = [p(i), p(i + 1), p(i + 2)] as [number[], number[], number[]];
        six +=
          a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) +
          a[1]! * (b[2]! * c[0]! - b[0]! * c[2]!) +
          a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!);
      }
      expect(six / 6000 / cm3, id).toBeGreaterThan(0.93);
      expect(six / 6000 / cm3, id).toBeLessThan(1.07);
    }
  });

  it('are the same on the slices as in 3D', () => {
    const { size, low } = body.slices;
    expect(owner.length).toBe(size[0] * size[1] * size[2]);
    const heart = body.order.indexOf('heart') + 1;
    const at = part('heart').middle.map((v, i) => Math.floor(v / body.mm) - low[i]!);
    expect(owner[at[0]! + size[0] * (at[1]! + size[1] * at[2]!)]).toBe(heart);
  });
});

describe('slices', () => {
  const size = [3, 4, 5] as const;
  const at = (x: number, y: number, z: number) => x + 3 * (y + 4 * z);
  it('show her right at the left, and her front or head at the top', () => {
    expect(shapeOf(size, 'top')).toEqual([3, 4, 5]);
    expect(shapeOf(size, 'front')).toEqual([3, 5, 4]);
    expect(shapeOf(size, 'side')).toEqual([4, 5, 3]);
    expect(pointOf(size, 'top', 1, 0, 0)).toBe(at(2, 3, 1));
    expect(pointOf(size, 'front', 1, 0, 0)).toBe(at(2, 1, 4));
    // From the side her front is at the left.
    expect(pointOf(size, 'side', 1, 0, 0)).toBe(at(1, 3, 4));
  });
  it('keep the brightness', () => {
    expect(brightnessOf(1)).toBe(-1024);
    expect(brightnessOf(60)).toBe(-200);
    expect(Math.round(brightnessOf(121))).toBe(1);
    expect(brightnessOf(255)).toBe(2000);
  });
  it('don’t need more than what was packed', () => {
    const scan: Pick<Scan, 'size'> = body.slices;
    expect(scan.size[2]).toBeLessThanOrEqual(
      body.slices.across * body.slices.down * body.slices.sheets,
    );
  });
});

describe('peeling', () => {
  it('takes one layer after the other', () => {
    const left = STEPS.map((_, step) => FAMILIES.filter((one) => isShown({ ...START, step }, one)));
    expect(left[0]).toHaveLength(FAMILIES.length);
    for (let i = 1; i < left.length; i++) expect(left[i]!.length).toBeLessThan(left[i - 1]!.length);
    expect(left.at(-1)!.map(({ id }) => id)).toEqual(['brain', 'cord']);
  });
  it('can be overruled for one family, and undone', () => {
    const look = { ...START, step: 1 };
    const flips = flipped(look, ['muscles', 'heart'], false);
    expect([...flips]).toEqual(['heart']);
    expect(muchOf({ ...look, flips }, 'heart')).toBe(0);
    expect(flipped({ ...look, flips }, ['heart'], true).size).toBe(0);
  });
  it('leaves only a hint of the rest around a part that is alone', () => {
    const look = { ...START, step: 1, family: 'heart', isAlone: true };
    expect(muchOf(look, 'heart')).toBe(1);
    expect(muchOf(look, 'liver')).toBeGreaterThan(0);
    expect(muchOf(look, 'liver')).toBeLessThan(0.2);
    expect(muchOf(look, 'muscles')).toBe(0);
  });
});

describe('links', () => {
  it('bring back what was there', () => {
    const look = {
      ...START,
      step: 3,
      flips: new Set(['ribs']),
      family: 'ribs',
      part: 'rib_left_5',
      isAlone: true,
      cut: 'side' as const,
      at: { ...START.at, side: 99 },
      window: 'bone' as const,
      isTinted: true,
    };
    expect(readLink(writeLink(look))).toEqual(look);
    expect(writeLink(START)).toBe('#/');
  });
  it('don’t trip over nonsense', () => {
    expect(readLink('#/?peel=99&flip=x.y&part=nose&cut=up-3&light=no&apart=-5')).toEqual({
      ...START,
      step: 8,
    });
    expect(readLink('')).toEqual(START);
  });
});

describe('texts', () => {
  const all = [
    ...FAMILIES.flatMap(({ text }) => text),
    ...TOUR.flatMap(({ text, question }) => [...text, question?.answer ?? '']),
    ...GLOSSARY.map(({ more }) => more),
  ];
  it('only use words that are explained', () => {
    for (const text of all)
      for (const piece of readText(text))
        if (piece.kind === 'word') expect(lookUp(piece.id), piece.id).not.toBeNull();
  });
  it('take the tour to parts that exist and are there', () => {
    for (const { look } of TOUR) {
      if (!look.family) continue;
      const family = FAMILIES.find(({ id }) => id === look.family)!;
      expect(isShown({ ...START, ...look }, family), look.family).toBe(true);
      expect(familyOf(body.parts.find(({ id }) => family.parts.test(id))!.id)).toBe(family);
    }
  });
});
