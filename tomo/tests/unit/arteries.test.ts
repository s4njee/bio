import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { familyOf, nameOf } from '../../src/body/families';
import { type Bundle, readFibres } from '../../src/body/fibres';
import { type Body, readBody } from '../../src/body/load';
import { arteryBrightnessOf } from '../../src/body/scan';
import { ARTERIES, SUBJECTS } from '../../src/body/subjects';
import { hasGlass, isShown, muchOf, readLink, writeLink } from '../../src/state/look';

const file = (name: string) =>
  new Uint8Array(
    gunzipSync(readFileSync(new URL(`../../public/arteries/${name}`, import.meta.url))),
  ).slice();
let body: Body;
let owner: Uint8Array;
let flow: readonly Bundle[];
beforeAll(async () => {
  body = await readBody(file('body.bin').buffer);
  owner = file('owner.bin');
  flow = readFibres(file('fibres.bin').buffer);
});
const part = (id: string) => body.parts.find((one) => one.id === `arteries_${id}`)!;

describe('the arteries', () => {
  it('each belong to one family, which no other scan has', () => {
    const others = SUBJECTS.filter((one) => one !== ARTERIES).flatMap(({ families }) => families);
    const ids = [...body.parts, ...flow].map(({ id }) => id);
    for (const id of ids) {
      expect(
        ARTERIES.families.filter(({ parts }) => parts.test(id)),
        id,
      ).toHaveLength(1);
      expect(
        others.some(({ parts }) => parts.test(id)),
        id,
      ).toBe(false);
      expect(ARTERIES.families).toContain(familyOf(id));
      expect(nameOf(id)).toMatch(/^[A-Z][^_]+$/);
    }
    for (const { id, parts, group } of ARTERIES.families) {
      expect(
        ids.some((one) => parts.test(one)),
        id,
      ).toBe(true);
      expect(ARTERIES.groups.map((one) => one.id)).toContain(group);
    }
    expect(new Set(ids.map(nameOf)).size).toBe(ids.length);
    const families = SUBJECTS.flatMap((one) => one.families).map(({ id }) => id);
    expect(new Set(families).size).toBe(families.length);
  });

  it('get fewer with each layer, and the brain is glass until it goes', () => {
    const left = [...ARTERIES.steps.keys()].map(
      (step) => ARTERIES.families.filter((one) => isShown({ ...ARTERIES.start, step }, one)).length,
    );
    for (let i = 1; i < left.length; i++) expect(left[i]).toBeLessThan(left[i - 1]!);
    expect(hasGlass(ARTERIES.start)).toBe(true);
    expect(hasGlass({ ...ARTERIES.start, step: 1 })).toBe(false);
    expect(muchOf(ARTERIES.start, 'arteries_brain')).toBeLessThan(1);
    expect(muchOf(ARTERIES.start, 'arteries_front')).toBe(1);
  });

  it('lie on the side they are named after, front ones in front and rear ones behind', () => {
    const middle = part('base').middle[0]!;
    for (const one of ['carotid', 'middle', 'rear', 'small', 'deep']) {
      // The first number counts to the right, the second to the front.
      expect(part(`${one}_left`).middle[0], one).toBeLessThan(middle);
      expect(part(`${one}_right`).middle[0], one).toBeGreaterThan(middle);
    }
    for (const side of ['left', 'right']) {
      expect(part(`rear_${side}`).middle[1]).toBeLessThan(part(`middle_${side}`).middle[1]!);
      expect(part(`middle_${side}`).middle[1]).toBeLessThan(part('front').middle[1]!);
      expect(part(`carotid_${side}`).low[2]).toBeLessThan(part(`middle_${side}`).low[2]!);
    }
  });

  it('are as long and as thick as the page says', () => {
    const all = body.parts.filter(({ tubes }) => tubes);
    const metres = all.reduce((sum, { tubes }) => sum + tubes!.mm, 0) / 1000;
    expect(Math.round(metres)).toBe(8);
    for (const { id, wide } of all) {
      expect(wide![0], id).toBeGreaterThanOrEqual(0.4);
      expect(wide![1], id).toBeLessThan(5.5);
    }
    // The carotids are the thickest.
    expect(part('carotid_right').wide![1]).toBeGreaterThan(part('middle_right').wide![1]);
  });

  it('are on the slices, and shine there', () => {
    const [w, h, d] = body.slices.size;
    expect(owner.length).toBe(w * h * d);
    const seen = new Set(owner);
    for (const [i, id] of body.order.entries()) expect(seen.has(i + 1), id).toBe(true);
    expect(part('brain').hu).toBeGreaterThan(90);
    expect(part('brain').hu).toBeLessThan(115);
    for (const { id, hu } of body.parts)
      if (id !== 'arteries_brain') expect(hu, id).toBeGreaterThan(145);
    for (let kept = 13; kept < 256; kept++)
      expect(arteryBrightnessOf(kept)).toBeGreaterThan(arteryBrightnessOf(kept - 1));
  });

  it('let the blood run from the neck to the tips', () => {
    // The second number counts up. Each line begins low, where the blood comes in.
    for (const { id, strands, points, at, known } of flow) {
      expect(known).toBe(true);
      const starts = Array.from({ length: strands }, (_, i) => at[3 * i * points + 1]!);
      const place = id.includes('carotid') || id.includes('base') ? 0 : -300;
      for (const up of starts) expect(up, id).toBeLessThan(place);
    }
  });

  it('come back from a link', () => {
    for (const more of [
      { step: 1, cut: 'side' as const, window: 'blood' as const },
      { hasFibres: true, family: 'flow-rear' },
      { step: 2, apart: 0.5, part: 'arteries_front', family: 'art-front' },
    ]) {
      const look = { ...ARTERIES.start, ...more };
      expect(readLink(writeLink(look))).toEqual(look);
    }
  });
});
