import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { familyOf, nameOf } from '../../src/body/families';
import { type Body, readBody } from '../../src/body/load';
import { rootBrightnessOf, spineBrightnessOf } from '../../src/body/scan';
import { isOfVertebra, levelOf, VERTEBRAE } from '../../src/body/spine';
import { ROOTS, SPINE, type Subject, SUBJECTS } from '../../src/body/subjects';
import { hasGlass, isShown, muchOf, readLink, writeLink } from '../../src/state/look';

const file = (name: string) =>
  new Uint8Array(
    gunzipSync(readFileSync(new URL(`../../public/${name}`, import.meta.url))),
  ).slice();
const bodies = new Map<string, { body: Body; owner: Uint8Array }>();
beforeAll(async () => {
  for (const { id, folder } of [SPINE, ROOTS])
    bodies.set(id, {
      body: await readBody(file(`${folder}body.bin`).buffer),
      owner: file(`${folder}owner.bin`),
    });
});
const of = ({ id }: Subject) => bodies.get(id)!;
const part = (subject: Subject, id: string) => of(subject).body.parts.find((one) => one.id === id)!;

describe.each([SPINE, ROOTS])('the parts of $name', (subject) => {
  it('each belong to one family, which no other scan has', () => {
    const others = SUBJECTS.filter((one) => one !== subject).flatMap(({ families }) => families);
    const ids = of(subject).body.parts.map(({ id }) => id);
    for (const id of ids) {
      expect(
        subject.families.filter(({ parts }) => parts.test(id)),
        id,
      ).toHaveLength(1);
      expect(
        others.some(({ parts }) => parts.test(id)),
        id,
      ).toBe(false);
      expect(subject.families).toContain(familyOf(id));
    }
    for (const { id, parts } of subject.families)
      expect(
        ids.some((one) => parts.test(one)),
        id,
      ).toBe(true);
    const names = ids.map(nameOf);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^[A-Z][^_]+$/);
    const families = SUBJECTS.flatMap((one) => one.families).map(({ id }) => id);
    expect(new Set(families).size).toBe(families.length);
    const groups = subject.groups.map(({ id }) => id);
    for (const { group } of subject.families) expect(groups).toContain(group);
  });

  it('get fewer with each layer', () => {
    let last = Infinity;
    for (const step of subject.steps.keys()) {
      const left = subject.families.filter((one) => isShown({ ...subject.start, step }, one));
      expect(left.length).toBeLessThan(last);
      last = left.length;
    }
    expect(last).toBeGreaterThan(0);
  });

  it('are on the slices where the shapes are', () => {
    const { body, owner } = of(subject);
    const [w, h, d] = body.slices.size;
    expect(owner.length).toBe(w * h * d);
    const seen = new Set(owner);
    for (const [i, id] of body.order.entries()) expect(seen.has(i + 1), id).toBe(true);
    const { top, front, side } = subject.start.at;
    expect(side).toBeLessThan(w);
    expect(front).toBeLessThan(h);
    expect(top).toBeLessThan(d);
  });

  it('come back from a link', () => {
    const look = {
      ...subject.start,
      step: 1,
      cut: 'side' as const,
      window: 'nerves' as const,
      isTinted: true,
    };
    expect(readLink(writeLink(look))).toEqual(look);
  });
});

describe('the vertebrae', () => {
  it('each have a body, an arch and one projection to the back', () => {
    for (const one of VERTEBRAE)
      for (const what of ['body', 'arch', 'spinous', 'disc'])
        expect(part(SPINE, `spine_${what}_${one}`), `${what} ${one}`).toBeDefined();
    for (const one of ['L1', 'L2', 'L3', 'L4', 'L5'])
      for (const side of ['left', 'right'])
        expect(part(SPINE, `spine_transverse_${one}_${side}`), one).toBeDefined();
  });

  it('lie in order, with projections on the side they are named after', () => {
    const heights = VERTEBRAE.map((one) => part(SPINE, `spine_body_${one}`).middle[2]!);
    expect(heights).toEqual([...heights].sort((p, q) => q - p));
    for (const { id, middle } of of(SPINE).body.parts) {
      const level = levelOf(id);
      if (!level) continue;
      // The first number counts to the right, the second to the front.
      const [x, y] = part(SPINE, `spine_body_${level}`).middle;
      if (id.endsWith('_left')) expect(middle[0], id).toBeLessThan(x!);
      if (id.endsWith('_right')) expect(middle[0], id).toBeGreaterThan(x!);
      if (id.includes('spinous')) expect(middle[1], id).toBeLessThan(y! - 30);
    }
  });

  it('are as large as those of a grown person', () => {
    for (const one of VERTEBRAE) {
      const { cm3 } = part(SPINE, `spine_body_${one}`);
      expect(cm3, one).toBeGreaterThan(18);
      expect(cm3, one).toBeLessThan(50);
    }
  });

  it('can be looked at one by one', () => {
    const look = { ...SPINE.start, single: 'L3' };
    const left = of(SPINE).body.parts.filter(({ id }) => muchOf(look, id));
    expect(left.length).toBeGreaterThan(6);
    for (const { id } of left) expect(isOfVertebra(id, 'L3')).toBe(true);
    expect(muchOf(look, 'spine_disc_L3')).toBe(0);
    expect(readLink(writeLink(look))).toEqual(look);
    expect(readLink('#/?scan=spine&bone=L9').single).toBeNull();
    expect(readLink('#/?scan=brain&bone=L3').single).toBeNull();
    expect(hasGlass({ ...look, step: 2 })).toBe(false);
    expect(hasGlass({ ...SPINE.start, step: 2 })).toBe(true);
  });

  it('have the cord end beside L1', () => {
    const [low, high] = [
      part(SPINE, 'spine_body_L1').low[2]!,
      part(SPINE, 'spine_body_L1').high[2]!,
    ];
    const end = part(SPINE, 'spine_cord').low[2]!;
    expect(end).toBeGreaterThan(low);
    expect(end).toBeLessThan((low + high) / 2 + 2);
  });
});

describe('the nerve roots', () => {
  const levels = ['L1', 'L2', 'L3', 'L4', 'L5', 'S1', 'S2'];
  it('leave one below the other, each on its own side', () => {
    for (const side of ['left', 'right']) {
      const ends = levels.map((one) => part(ROOTS, `roots_${one}_${side}`).low[2]!);
      expect(ends).toEqual([...ends].sort((p, q) => q - p));
    }
    const middle = part(ROOTS, 'roots_cord').middle[0]!;
    for (const one of levels) {
      expect(part(ROOTS, `roots_${one}_left`).middle[0]).toBeLessThan(middle);
      expect(part(ROOTS, `roots_${one}_right`).middle[0]).toBeGreaterThan(middle);
    }
  });

  it('say how much of them was only filled in, and more so further down', () => {
    const filled = levels.map((one) => part(ROOTS, `roots_${one}_left`).way![1]);
    expect(filled).toEqual([...filled].sort((p, q) => p - q));
    for (const one of levels) {
      const [followed] = part(ROOTS, `roots_${one}_left`).way!;
      expect(followed).toBeGreaterThan(55);
      expect(followed).toBeLessThan(100);
    }
  });
});

describe('the brightness of both scans', () => {
  it('rises evenly, with bone and liquid at 100', () => {
    for (const how of [spineBrightnessOf, rootBrightnessOf]) {
      expect(how(12)).toBe(0);
      for (let kept = 13; kept < 256; kept++) expect(how(kept)).toBeGreaterThan(how(kept - 1));
    }
    expect(part(SPINE, 'spine_body_L3').hu).toBeGreaterThan(85);
    expect(part(SPINE, 'spine_body_L3').hu).toBeLessThan(115);
    expect(Math.round(rootBrightnessOf(187))).toBe(100);
  });
});
