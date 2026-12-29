import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { BRAIN_FAMILIES, BRAIN_PARTS, BRAIN_STEPS } from '../../src/body/brain';
import { type Bundle, readFibres } from '../../src/body/fibres';
import { FAMILIES, familyOf, nameOf, noteOf } from '../../src/body/families';
import { type Body, readBody } from '../../src/body/load';
import { BRAIN, SUBJECTS } from '../../src/body/subjects';
import { lookUp } from '../../src/learn/glossary';
import { isShown, muchOf, readLink, writeLink } from '../../src/state/look';

const file = (name: string) =>
  new Uint8Array(gunzipSync(readFileSync(new URL(`../../public/brain/${name}`, import.meta.url))));
let body: Body;
let owner: Uint8Array;
let bundles: readonly Bundle[];
beforeAll(async () => {
  body = await readBody(file('body.bin').slice().buffer);
  owner = file('owner.bin');
  bundles = readFibres(file('fibres.bin').slice().buffer);
});
const part = (id: string) => body.parts.find((one) => one.id === id)!;
/** The middle of its corners: to her left, up and to the front, in mm. */
const middle = (id: string) => {
  const { at } = part(id);
  const sum = [0, 0, 0];
  for (let i = 0; i < at.length; i++) if (i % 4 < 3) sum[i % 4]! += at[i]! / 20;
  return sum.map((v) => (4 * v) / at.length);
};

describe('the parts of the brain', () => {
  it('all belong to exactly one family, none of them to the torso', () => {
    for (const { id } of body.parts) {
      expect(
        BRAIN_FAMILIES.filter(({ parts }) => parts.test(id)).map((one) => one.id),
        id,
      ).toHaveLength(1);
      expect(
        FAMILIES.some(({ parts }) => parts.test(id)),
        id,
      ).toBe(false);
      expect(BRAIN_FAMILIES).toContain(familyOf(id));
    }
    for (const { id, parts } of BRAIN_FAMILIES.filter((one) => !one.isFibre))
      expect(
        body.parts.some((one) => parts.test(one.id)),
        id,
      ).toBe(true);
    const ids = [...FAMILIES, ...BRAIN_FAMILIES].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('have names for people', () => {
    const names = body.parts.map(({ id }) => nameOf(id));
    for (const name of names) expect(name).toMatch(/^[A-Z][^_]+$/);
    expect(new Set(names).size).toBe(names.length);
    for (const id of Object.keys(BRAIN_PARTS))
      expect(
        [...body.parts, ...bundles].some((one) => one.id.startsWith(id)),
        id,
      ).toBe(true);
    expect(nameOf('hippocampus_left')).toMatch(/left/);
    expect(noteOf('fusiform_left')).toContain('faces');
  });

  it('are the right way round', () => {
    for (const { id } of body.parts.filter((one) => one.id.endsWith('_left')))
      expect(middle(id)[0], id).toBeGreaterThan(middle(id.replace(/_left$/, '_right'))[0]!);
    expect(middle('frontalpole_left')[2]).toBeGreaterThan(middle('pericalcarine_left')[2]! + 100);
    expect(middle('precentral_left')[2]).toBeGreaterThan(middle('postcentral_left')[2]!);
    expect(middle('superiorfrontal_left')[1]).toBeGreaterThan(middle('fusiform_left')[1]! + 40);
    expect(middle('midbrain')[1]).toBeGreaterThan(middle('pons')[1]!);
    expect(middle('pons')[1]).toBeGreaterThan(middle('medulla')[1]!);
  });

  it('are about as large on both sides, and all of it is as large as a brain', () => {
    for (const id of ['white', 'cerebellum', 'thalamus', 'putamen', 'hippocampus', 'insula']) {
      const ratio = part(`${id}_left`).cm3 / part(`${id}_right`).cm3;
      expect(ratio, id).toBeGreaterThan(0.75);
      expect(ratio, id).toBeLessThan(1.33);
    }
    const all = body.parts
      .filter(({ id }) => !id.startsWith('ventricle'))
      .reduce((sum, { cm3 }) => sum + cm3, 0);
    // The standard brain, to which hers was stretched, is larger than most.
    expect(all).toBeGreaterThan(1200);
    expect(all).toBeLessThan(2000);
  });

  it('are the same on the slices as in 3D', () => {
    const { size, low } = body.slices;
    expect(owner.length).toBe(size[0] * size[1] * size[2]);
    for (const id of ['thalamus_left', 'pons', 'putamen_right']) {
      const at = part(id).middle.map((v, i) => Math.floor(v / body.mm) - low[i]!);
      expect(owner[at[0]! + size[0] * (at[1]! + size[1] * at[2]!)], id).toBe(
        body.order.indexOf(id) + 1,
      );
    }
  });
});

describe('the nerve fibres', () => {
  const of = (id: string) => bundles.find((one) => one.id === id)!;
  /** The middle of all first, middle or last points: left, up and front in mm. */
  const spot = (id: string, part: number) => {
    const { at, strands, points } = of(id);
    const sum = [0, 0, 0];
    for (let i = 0; i < strands; i++)
      for (let k = 0; k < 3; k++)
        sum[k]! += at[3 * (i * points + Math.round(part * (points - 1))) + k]! / 20 / strands;
    return sum as [number, number, number];
  };

  it('all belong to one family of fibres and have names', () => {
    expect(bundles).toHaveLength(38);
    for (const { id, at, strands, points } of bundles) {
      expect(
        BRAIN_FAMILIES.filter(({ parts }) => parts.test(id)),
        id,
      ).toHaveLength(1);
      expect(familyOf(id)!.isFibre, id).toBe(true);
      expect(nameOf(id)).toMatch(/^[A-Z][^_]+$/);
      expect(at).toHaveLength(3 * strands * points);
    }
    expect(new Set(bundles.map(({ id }) => nameOf(id))).size).toBe(bundles.length);
    for (const { id, parts } of BRAIN_FAMILIES.filter((one) => one.isFibre))
      expect(
        bundles.some((one) => parts.test(one.id)),
        id,
      ).toBe(true);
  });

  it('go where they should', () => {
    for (const { id } of bundles.filter((one) => one.id.endsWith('_left'))) {
      expect(spot(id, 0.5)[0], id).toBeGreaterThan(0);
      expect(spot(id.replace(/_left$/, '_right'), 0.5)[0], id).toBeLessThan(0);
    }
    // From the top down, and from the middle to the back.
    expect(spot('tract_motor_left', 0)[1]).toBeGreaterThan(spot('tract_motor_left', 1)[1] + 90);
    expect(spot('tract_sight_left', 0)[2]).toBeGreaterThan(spot('tract_sight_left', 1)[2] + 40);
    // The bridge crosses, from its front end to its rear end.
    for (let i = 2; i <= 7; i++) {
      const [a] = spot(`tract_bridge_${i}`, 0);
      expect(Math.sign(a * spot(`tract_bridge_${i}`, 1)[0]), `bridge ${i}`).toBe(-1);
    }
    expect(spot('tract_bridge_2', 0.5)[2]).toBeGreaterThan(spot('tract_bridge_7', 0.5)[2] + 50);
  });

  it('lie in her brain, mostly in its white matter', () => {
    const { size, low } = body.slices;
    const white = new Set(
      body.order.flatMap((id, i) =>
        /^(white|callosum|thalamus|midbrain|pons|medulla|cerebellum_white|putamen|pallidum|caudate|ventraldc)/.test(
          id,
        )
          ? [i + 1]
          : [],
      ),
    );
    let [n, within, inWhite] = [0, 0, 0];
    for (const { at } of bundles)
      for (let i = 0; i < at.length; i += 30) {
        const [left, up, front] = [at[i]! / 20, at[i + 1]! / 20, at[i + 2]! / 20];
        const [x, y, z] = [-left, front, up].map((v, k) =>
          Math.floor((v + (body.size[k]! * body.mm) / 2) / body.mm - low[k]!),
        ) as [number, number, number];
        const who = owner[x + size[0] * (y + size[1] * z)] ?? 0;
        n++;
        if (who) within++;
        if (white.has(who)) inWhite++;
      }
    expect(within / n).toBeGreaterThan(0.9);
    expect(inWhite / n).toBeGreaterThan(0.68);
  });

  it('are not peeled, and leave glass around them', () => {
    const look = { ...BRAIN.start, hasFibres: true, step: 7 };
    expect(muchOf(look, 'tract_fornix_left')).toBe(1);
    expect(muchOf({ ...look, hasFibres: false }, 'tract_fornix_left')).toBe(0);
    expect(muchOf({ ...look, step: 0 }, 'insula_left')).toBeGreaterThan(0);
    expect(muchOf({ ...look, step: 0 }, 'insula_left')).toBeLessThan(1);
    expect(muchOf({ ...look, step: 0 }, 'white_left')).toBe(0);
    const picked = { ...look, family: 'path-hook', part: 'tract_hook_left', isAlone: true };
    expect(muchOf(picked, 'tract_hook_left')).toBe(1);
    expect(muchOf(picked, 'tract_hook_right')).toBe(0);
    expect(readLink(writeLink(picked))).toEqual(picked);
  });
});

describe('the second scan', () => {
  it('is peeled down to the rooms and the stem', () => {
    const left = BRAIN_STEPS.map((_, step) =>
      BRAIN_FAMILIES.filter((one) => isShown({ ...BRAIN.start, step }, one)),
    );
    expect(left[0]).toHaveLength(BRAIN_FAMILIES.filter((one) => !one.isFibre).length);
    for (let i = 1; i < left.length; i++) expect(left[i]!.length).toBeLessThan(left[i - 1]!.length);
    expect(left.at(-1)!.map(({ id }) => id)).toEqual(['stem', 'ventricles']);
  });
  it('has links of its own', () => {
    expect(writeLink(BRAIN.start)).toContain('scan=brain');
    const look = {
      ...BRAIN.start,
      step: 1,
      family: 'insula',
      part: 'insula_left',
      cut: 'front' as const,
      window: 'matter' as const,
    };
    expect(readLink(writeLink(look))).toEqual(look);
    // What belongs to the other scan is left out.
    expect(readLink('#/?scan=brain&part=heart').family).toBeNull();
    expect(readLink('#/?part=insula').family).toBeNull();
    expect(readLink('#/?scan=brain&light=lung').window).toBe('all');
  });
  it('has a tour whose words are all explained and whose steps all exist', () => {
    for (const { tour, families, steps, windows } of SUBJECTS)
      for (const { text, look } of tour) {
        for (const [, id] of text.join(' ').matchAll(/\[\[([^\]|]+)/g))
          expect(lookUp(id!), id).toBeTruthy();
        if (look.family) expect(families.map(({ id }) => id)).toContain(look.family);
        expect(look.step ?? 0).toBeLessThan(steps.length);
        if (look.window) expect(windows.map(({ value }) => value)).toContain(look.window);
      }
  });
});
