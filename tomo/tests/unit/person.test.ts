import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { FAMILIES, familyOf, nameOf } from '../../src/body/families';
import { BRAIN_FAMILIES } from '../../src/body/brain';
import { type Bundle, readFibres } from '../../src/body/fibres';
import { HEART_FAMILIES } from '../../src/body/heart';
import { type Body, readBody } from '../../src/body/load';
import { PERSON_FAMILIES, PERSON_STEPS } from '../../src/body/person';
import { readSpots, skinsOf, type Spots, tellOf } from '../../src/body/spots';
import { PERSON } from '../../src/body/subjects';
import { lookUp } from '../../src/learn/glossary';
import { muchOf, readLink, writeLink } from '../../src/state/look';

const file = (name: string) =>
  new Uint8Array(
    gunzipSync(readFileSync(new URL(`../../public/fibres/${name}`, import.meta.url))),
  ).slice().buffer;
let body: Body;
let bundles: readonly Bundle[];
let spots: Spots;
beforeAll(async () => {
  body = await readBody(file('body.bin'));
  bundles = readFibres(file('fibres.bin'));
  spots = readSpots(file('crossings.bin'));
});
const bundle = (id: string) => bundles.find((one) => one.id === `measured_${id}`)!;
/** Point `n` of each strand, counted from the end if it is negative, in mm. */
const points = ({ at, strands, points: many }: Bundle, n: number) =>
  Array.from({ length: strands }, (_, strand) => {
    const i = 3 * (strand * many + (n < 0 ? many + n : n));
    return [at[i]! / 20, at[i + 1]! / 20, at[i + 2]! / 20] as const;
  });
const usual = (all: readonly number[]) => [...all].sort((p, q) => p - q)[all.length >> 1]!;

describe('the parts and fibres of one person', () => {
  it('each belong to one family, which no other scan has', () => {
    const others = [...FAMILIES, ...BRAIN_FAMILIES, ...HEART_FAMILIES];
    const ids = [...body.parts, ...bundles].map(({ id }) => id);
    for (const id of ids) {
      expect(
        PERSON_FAMILIES.filter(({ parts }) => parts.test(id)),
        id,
      ).toHaveLength(1);
      expect(
        others.some(({ parts }) => parts.test(id)),
        id,
      ).toBe(false);
      expect(PERSON_FAMILIES).toContain(familyOf(id));
    }
    for (const { id, parts } of PERSON_FAMILIES)
      expect(
        ids.some((one) => parts.test(one)),
        id,
      ).toBe(true);
    const names = ids.map(nameOf);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^[A-Z][^_]+$/);
    const families = [...others, ...PERSON_FAMILIES].map(({ id }) => id);
    expect(new Set(families).size).toBe(families.length);
  });

  it('are about as large as those of a grown person', () => {
    const ml = (id: string) => body.parts.find((one) => one.id === `person_${id}`)!.cm3;
    const great = ml('outer_left') + ml('outer_right') + ml('white_left') + ml('white_right');
    expect(great).toBeGreaterThan(900);
    expect(great).toBeLessThan(1400);
    expect(ml('cerebellum')).toBeGreaterThan(100);
    expect(ml('cerebellum')).toBeLessThan(190);
    expect(ml('white_left') / ml('white_right')).toBeCloseTo(1, 1);
  });

  it('peel from the outside to the inside', () => {
    let last = body.parts.length + 1;
    for (const step of PERSON_STEPS.keys()) {
      const look = { ...PERSON.start, hasFibres: false, step };
      const left = body.parts.filter(({ id }) => muchOf(look, id)).length;
      expect(left).toBeGreaterThan(0);
      expect(left).toBeLessThan(last);
      last = left;
    }
  });
});

describe('the measured paths', () => {
  it('lie in the brain', () => {
    const [low, high] = [
      [0, 1, 2].map((k) => Math.min(...body.parts.map(({ at }) => least(at, k, -1)))),
      [0, 1, 2].map((k) => Math.max(...body.parts.map(({ at }) => least(at, k, 1)))),
    ];
    for (const { at, id } of bundles)
      for (let i = 0; i < at.length; i += 3)
        for (let k = 0; k < 3; k++)
          if (at[i + k]! / 20 < low[k]! - 4 || at[i + k]! / 20 > high[k]! + 4) expect(id).toBe('');
  });

  it('lie on the side that their name says', () => {
    for (const one of bundles) {
      const middle = usual(points(one, one.points >> 1).map(([x]) => x));
      if (one.id.endsWith('_left')) expect(middle, one.id).toBeGreaterThan(2);
      if (one.id.endsWith('_right')) expect(middle, one.id).toBeLessThan(-2);
    }
  });

  it('go where their texts say', () => {
    for (const side of ['left', 'right']) {
      const motor = bundle(`motor_${side}`);
      const fall = points(motor, 0).map(([, y], i) => y - points(motor, -1)[i]![1]);
      expect(Math.min(...fall)).toBeGreaterThan(40);
    }
    const bridge = bundle('bridge');
    const crossing = points(bridge, 0).filter(([x], i) => x * points(bridge, -1)[i]![0] < 0);
    expect(crossing.length / bridge.strands).toBeGreaterThan(0.95);
    // The arch is highest in between, close to the middle, and its text says how many paths follow it.
    const arches = [bundle('fornix_left'), bundle('fornix_right')];
    expect(arches[0]!.all + arches[1]!.all).toBe(1365);
    for (const arch of arches) {
      const heights = [0, arch.points >> 1, -1].map((n) =>
        usual(points(arch, n).map(([, y]) => y)),
      );
      expect(heights[1]).toBeGreaterThan(heights[0]! + 3);
      expect(heights[1]).toBeGreaterThan(heights[2]! + 3);
      expect(Math.abs(usual(points(arch, arch.points >> 1).map(([x]) => x)))).toBeLessThan(10);
    }
    expect(bundle('rest').strands).toBe(3600);
    expect(bundle('rest').all).toBe(197_450);
  });
});

/** The least number of one direction, or with 1 the greatest, in mm. */
const least = (at: Int16Array, k: number, way: number) => {
  let most = -Infinity;
  for (let i = k; i < at.length; i += 4) most = Math.max(most, way * at[i]!);
  return (way * most) / 20;
};

/** How much of the fibres of a spot runs in each direction. */
const reachOf = (spot: number) => {
  const n = spots.ball.length / 3;
  return spots.much.subarray(spot * n, (spot + 1) * n);
};

describe('the spots', () => {
  it('stand on the slice that is shown behind them', () => {
    const { mm, size } = body;
    const slice = (PERSON.spotsAt! + 0.5) * mm - (size[1] * mm) / 2;
    expect(Math.abs(slice - spots.front)).toBeLessThan(mm / 2);
    for (const { at } of spots.list) expect(at[2]).toBeCloseTo(spots.front, 1);
  });

  it('point left and right in the bridge, with both answers', () => {
    // The bridge is where the middle of the brain has the most orderly spots.
    const bridge = spots.list
      .map((spot, i) => ({ spot, i }))
      .filter(({ spot }) => Math.abs(spot.at[0]) < 4 && spot.fa > 0.7);
    expect(bridge.length).toBeGreaterThan(5);
    for (const { spot, i } of bridge) {
      expect(spot.long[2]).toBe(1);
      expect(Math.abs(spot.axes[2][0])).toBeGreaterThan(0.75);
      const reach = reachOf(i);
      const best = reach.indexOf(Math.max(...reach));
      expect(Math.abs(spots.ball[3 * best]!)).toBeGreaterThan(0.75);
    }
  });

  it('reach out fully, and are alike on opposite sides', () => {
    const { ball } = spots;
    const n = ball.length / 3;
    const other = Array.from({ length: n }, (_, i) => {
      for (let j = 0; j < n; j++)
        if ([0, 1, 2].every((k) => Math.abs(ball[3 * i + k]! + ball[3 * j + k]!) < 1e-3)) return j;
      return -1;
    });
    expect(other).not.toContain(-1);
    for (const spot of spots.list.keys()) {
      const reach = reachOf(spot);
      expect(Math.max(...reach)).toBe(255);
      expect(reach.every((v, i) => Math.abs(v - reach[other[i]!]!) <= 2)).toBe(true);
    }
  });

  it('have axes that stand upright on each other', () => {
    for (const { axes } of spots.list)
      for (const [p, q] of [
        [0, 1],
        [0, 2],
        [1, 2],
      ] as const) {
        const [a, b] = [axes[p], axes[q]];
        expect(Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2])).toBeLessThan(0.01);
      }
  });

  it('have a skin that looks outwards', () => {
    const skin = skinsOf(spots);
    const n = spots.ball.length / 3;
    let outwards = 0;
    for (let i = 0; i < n; i++) {
      const out = [0, 1, 2].reduce(
        (sum, k) => sum + (skin[4 * i + k]! / 127.5 - 1) * spots.ball[3 * i + k]!,
        0,
      );
      if (out > 0) outwards++;
      expect(skin[4 * i + 3]).toBe(spots.much[i]);
    }
    expect(outwards / n).toBeGreaterThan(0.95);
  });

  it('are less orderly the more directions they hold', () => {
    const fa = [1, 2, 3].map((n) =>
      usual(spots.list.filter(({ ways }) => ways === n).map((one) => one.fa)),
    );
    expect(fa[0]).toBeGreaterThan(fa[1]!);
    expect(fa[1]).toBeGreaterThan(fa[2]!);
    const [spot] = spots.list.filter(({ ways }) => ways === 2);
    expect(tellOf(spot!, 'all')).toMatch(/^Two directions, order 0\.\d\d$/);
  });
});

describe('a link to the fibres', () => {
  it('keeps what is shown', () => {
    for (const look of [
      PERSON.start,
      { ...PERSON.start, hasFibres: false },
      { ...PERSON.start, hasFibres: false, spots: 'all' as const },
      { ...PERSON.start, isByBundle: true, flips: new Set(['own-rest']) },
    ])
      expect(readLink(writeLink(look))).toEqual(look);
    expect(writeLink(PERSON.start)).toBe('#/?scan=fibres');
  });

  it('can’t ask for spots where there are none, or for two pictures at once', () => {
    expect(readLink('#/?scan=brain&spots=all').spots).toBeNull();
    expect(readLink('#/?scan=torso&fibres=on&by=bundle')).toMatchObject({
      hasFibres: false,
      isByBundle: false,
    });
    expect(readLink('#/?scan=fibres&spots=one&cut=top-90')).toMatchObject({ spots: null });
    expect(readLink('#/?scan=fibres&spots=one&apart=50')).toMatchObject({
      spots: 'one',
      apart: 0,
      hasFibres: false,
    });
  });
});

describe('the tour of the fibres', () => {
  it('uses only words and parts that exist', () => {
    const texts = [
      ...PERSON.tour.flatMap(({ text, question }) => [...text, question?.answer ?? '']),
      ...PERSON_FAMILIES.flatMap(({ text }) => text),
    ];
    for (const text of texts)
      for (const [, id] of text.matchAll(/\[\[([a-z-]+)(?:\|[^\]]+)?\]\]/g))
        expect(lookUp(id!), id).not.toBeNull();
    for (const { look } of PERSON.tour) {
      const wanted = [look.family, ...(look.flips ?? [])].filter((id) => !!id);
      for (const id of wanted) expect(PERSON_FAMILIES.map((one) => one.id)).toContain(id);
    }
  });
});
