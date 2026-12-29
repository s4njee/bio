import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { AIRWAY_FAMILIES, NOT_A_DIAGNOSIS, PEOPLE } from '../../src/body/airways.ts';
import { familyOf, nameOf } from '../../src/body/families.ts';
import { type Body, readBody } from '../../src/body/load.ts';
import { AIRWAYS } from '../../src/body/subjects.ts';
import { hasGlass, muchOf, readLink, writeLink } from '../../src/state/look.ts';

let body: Body;
beforeAll(async () => {
  const bytes = gunzipSync(readFileSync('public/airways/body.bin'));
  body = await readBody(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
});
const part = (id: string) => body.parts.find((one) => one.id === id)!;

describe('the two pairs of lungs', () => {
  it('have the same parts, each with a name that says whose it is', () => {
    const of = (who: string) =>
      body.parts
        .filter(({ id }) => id.endsWith(`_${who}`))
        .map(({ id }) => id.replace(/_[a-z]+$/, ''));
    expect(of('clear').sort()).toEqual(of('ill').sort());
    expect(of('clear')).toHaveLength(13);
    for (const { id } of body.parts) {
      expect(AIRWAY_FAMILIES).toContain(familyOf(id));
      expect(nameOf(id)).toMatch(/ \((clearer|ill) lungs\)$/);
    }
    expect(new Set(body.parts.map(({ id }) => nameOf(id))).size).toBe(body.parts.length);
    expect(nameOf('air_lung_left_ill')).toBe('Left lung (ill lungs)');
    expect(nameOf('air_middle_right_clear')).toBe('Right, middle lobe (clearer lungs)');
  });

  it('stand side by side, the clearer ones at the left of the picture', () => {
    // Counted to the right of the people, who look at us.
    const clear = body.parts.filter(({ id }) => id.endsWith('_clear')).map(({ low }) => low[0]!);
    const ill = body.parts.filter(({ id }) => id.endsWith('_ill')).map(({ high }) => high[0]!);
    expect(Math.min(...clear)).toBeGreaterThan(Math.max(...ill));
  });

  it('have each lobe where it belongs', () => {
    for (const { id: who } of PEOPLE) {
      const middle = (name: string) => part(`air_${name}_${who}`).middle;
      const fork = middle('windpipe')[0]!;
      for (const name of ['upper_right', 'middle_right', 'lower_right', 'lung_right'])
        expect(middle(name)[0]).toBeGreaterThan(fork);
      for (const name of ['upper_left', 'lower_left', 'lung_left'])
        expect(middle(name)[0]).toBeLessThan(fork);
      expect(middle('upper_right')[2]).toBeGreaterThan(middle('lower_right')[2]!);
      expect(middle('upper_left')[2]).toBeGreaterThan(middle('lower_left')[2]!);
      // The middle lobe lies in front of the lower one.
      expect(middle('middle_right')[1]).toBeGreaterThan(middle('lower_right')[1]! + 15);
    }
  });

  it('say in the texts what was measured', () => {
    const ends = (who: string) =>
      body.parts
        .filter(({ id }) => id.endsWith(`_${who}`))
        .reduce((n, one) => n + (one.tubes?.ends ?? 0), 0);
    const told = AIRWAYS.tour.map((step) => JSON.stringify(step)).join();
    expect(told).toContain(`${ends('ill')} ends against ${ends('clear')}`);
    expect(part('air_cloud_ill').cm3).toBeGreaterThan(165);
    expect(part('air_cloud_ill').cm3).toBeLessThan(175);
    expect(part('air_cloud_clear').cm3).toBeLessThan(1.5);
  });

  it('peel down to the airways, and keep that in a link', () => {
    const left = (step: number) =>
      body.parts.filter(({ id }) => muchOf({ ...AIRWAYS.start, step }, id) === 1).length;
    expect([0, 1, 2, 3].map(left)).toEqual([22, 22, 18, 16]);
    expect(hasGlass(AIRWAYS.start)).toBe(true);
    const look = { ...AIRWAYS.start, step: 2, family: 'air-cloud' };
    expect(readLink(writeLink(look))).toEqual(look);
  });

  it('are never shown as a diagnosis', () => {
    expect(NOT_A_DIAGNOSIS).toMatch(/not a diagnosis/);
    expect(NOT_A_DIAGNOSIS).toMatch(/made by AI/);
    expect(AIRWAYS.tour[0]!.text.join(' ')).toMatch(/not a diagnosis/);
    // Nobody in this collection was known to be healthy.
    expect(AIRWAYS.name + AIRWAYS.line).not.toMatch(/healthy/i);
  });
});
