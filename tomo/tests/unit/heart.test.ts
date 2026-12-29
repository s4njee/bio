import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { BufferAttribute } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { BRAIN_FAMILIES } from '../../src/body/brain';
import { FAMILIES, familyOf, nameOf } from '../../src/body/families';
import { countOf } from '../../src/body/film';
import { HEART_FAMILIES, HEART_STEPS } from '../../src/body/heart';
import { type Body, readBody } from '../../src/body/load';
import { HEART } from '../../src/body/subjects';
import { bend, mixAt } from '../../src/engine/beat';
import { hasGlass, isShown, muchOf, readLink, writeLink } from '../../src/state/look';

const file = (name: string) =>
  new Uint8Array(gunzipSync(readFileSync(new URL(`../../public/heart/${name}`, import.meta.url))));
let body: Body;
let owner: Uint8Array;
beforeAll(async () => {
  body = await readBody(file('body.bin').slice().buffer);
  owner = file('owner.bin');
});
const part = (id: string) => body.parts.find((one) => one.id === id)!;

/** The corners of a part at a time of the beat, in mm: to the left, up and to the front. */
function shapeAt(id: string, phase: number): Float32Array {
  const { at, moves, corners } = part(id);
  const rest = new Float32Array((3 * at.length) / 4).map(
    (_, i) => at[4 * Math.floor(i / 3) + (i % 3)]! / 20,
  );
  const mix = new Float32Array(body.beat!.amounts[0]!.length);
  mixAt(body.beat!, phase, mix);
  const place = new BufferAttribute(rest.slice(), 3);
  const ways = new BufferAttribute(new Float32Array(rest.length), 3);
  bend({ rest, moves: moves!, corners, at: place, ways }, mix);
  return place.array as Float32Array;
}
/** How much room is in it, in ml. */
function volume(id: string, phase: number): number {
  const p = shapeAt(id, phase);
  const { corners } = part(id);
  let sum = 0;
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [3 * corners[i]!, 3 * corners[i + 1]!, 3 * corners[i + 2]!];
    sum +=
      p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) +
      p[a + 1]! * (p[b + 2]! * p[c]! - p[b]! * p[c + 2]!) +
      p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!);
  }
  return sum / 6000;
}
const middle = (id: string) => {
  const p = shapeAt(id, 0);
  return [0, 1, 2].map(
    (k) => p.filter((_, i) => i % 3 === k).reduce((s, v) => s + v, 0) / (p.length / 3),
  );
};

describe('the heart', () => {
  it('has parts that all belong to one family, and to no other scan', () => {
    for (const { id } of body.parts) {
      expect(
        HEART_FAMILIES.filter(({ parts }) => parts.test(id)),
        id,
      ).toHaveLength(1);
      expect(
        [...FAMILIES, ...BRAIN_FAMILIES].some(({ parts }) => parts.test(id)),
        id,
      ).toBe(false);
      expect(HEART_FAMILIES).toContain(familyOf(id));
      expect(nameOf(id)).toMatch(/^[A-Z][^_]+$/);
    }
    expect(body.parts).toHaveLength(HEART_FAMILIES.length);
    const ids = [...FAMILIES, ...BRAIN_FAMILIES, ...HEART_FAMILIES].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('is the right way round', () => {
    const [LEFT, UP, FRONT] = [0, 1, 2];
    expect(middle('beat_lv')[LEFT]).toBeGreaterThan(middle('beat_rv')[LEFT]! + 15);
    expect(middle('beat_rv')[FRONT]).toBeGreaterThan(middle('beat_lv')[FRONT]! + 5);
    expect(middle('beat_la')[FRONT]).toBeLessThan(middle('beat_lv')[FRONT]! - 25);
    expect(middle('beat_ra')[LEFT]).toBeLessThan(middle('beat_la')[LEFT]! - 20);
    expect(middle('beat_aorta')[UP]).toBeGreaterThan(middle('beat_lv')[UP]! + 30);
    // The artery to the lungs passes to the left of the aorta.
    expect(middle('beat_pulmonary')[LEFT]).toBeGreaterThan(middle('beat_aorta')[LEFT]! + 10);
  });

  it('has faces that look outwards, and as much room in 3D as was measured, over the whole beat', () => {
    const { moments } = body.beat!;
    for (const { id, beat } of body.parts) {
      expect(beat).toHaveLength(moments);
      for (const t of [0, 5, 10, 15])
        expect(volume(id, t / moments) / beat![t]!, `${id} at ${t}`).toBeCloseTo(1, 0.6);
    }
    // The left pump loses about half, and the muscle keeps its size.
    expect(volume('beat_lv', 0.5) / volume('beat_lv', 0)).toBeLessThan(0.62);
    expect(volume('beat_muscle', 0.5) / volume('beat_muscle', 0)).toBeGreaterThan(0.85);
  });

  it('fills one room while the other empties', () => {
    const [pump, entry] = [part('beat_lv').beat!, part('beat_la').beat!];
    expect(entry[10]).toBeGreaterThan(entry[0]!);
    expect(pump[10]).toBeLessThan(pump[0]!);
  });

  it('beats without a jolt, also from one beat to the next', () => {
    const at = (phase: number) => shapeAt('beat_lv', phase);
    const off = (p: Float32Array, q: Float32Array) =>
      Math.max(...p.map((v, i) => Math.abs(v - q[i]!)));
    expect(off(at(0), at(1))).toBe(0);
    // Between two pictures at real speed.
    const step = 16.7 / body.beat!.ms;
    for (let i = 0; i < 40; i++) expect(off(at(i * step), at((i + 1) * step))).toBeLessThan(2);
  });
});

describe('the film of the heart', () => {
  it('names the same parts on the slices as in 3D, and they get smaller there too', () => {
    const { tile, count, ways } = body.film!;
    expect(owner).toHaveLength(body.beat!.moments * count * tile * tile);
    const lv = body.order.indexOf('beat_lv') + 1;
    const { first, planes } = ways.top;
    const seen = (moment: number) => {
      const from = (moment * count + first + 4) * tile * tile;
      const spots: number[] = [];
      for (let p = 0; p < tile * tile; p++) if (owner[from + p] === lv) spots.push(p);
      return spots;
    };
    expect(seen(10).length).toBeLessThan(0.6 * seen(0).length);
    // The middle of the room on the slice, brought into 3D, lies in the middle of the room there.
    const { corner, along, down } = planes[4]!;
    const spots = seen(0);
    const [u, v] = [
      spots.reduce((s, p) => s + ((p % tile) + 0.5) / tile, 0) / spots.length,
      spots.reduce((s, p) => s + (Math.floor(p / tile) + 0.5) / tile, 0) / spots.length,
    ];
    const there = corner.map((c, k) => c + u * along[k]! + v * down[k]!);
    const shape = shapeAt('beat_lv', 0);
    const normal = [
      along[1] * down[2] - along[2] * down[1],
      along[2] * down[0] - along[0] * down[2],
      along[0] * down[1] - along[1] * down[0],
    ];
    const long = Math.hypot(...normal);
    const ring = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < shape.length; i += 3) {
      const far =
        [0, 1, 2].reduce((s, k) => s + (shape[i + k]! - corner[k]!) * normal[k]!, 0) / long;
      if (Math.abs(far) > 2) continue;
      n++;
      for (let k = 0; k < 3; k++) ring[k]! += shape[i + k]!;
    }
    expect(n).toBeGreaterThan(50);
    expect(Math.hypot(...ring.map((s, k) => s / n - there[k]!))).toBeLessThan(4);
  });
  it('can be cut only where slices were taken', () => {
    expect(['top', 'front', 'side'].map((way) => countOf(body, way as 'top'))).toEqual([12, 7, 10]);
    for (const [way, at] of Object.entries(HEART.start.at))
      expect(at).toBeLessThan(countOf(body, way as 'top'));
  });
});

describe('peeling and links of the heart', () => {
  it('turns the muscle to glass before it goes, and leaves the pumps', () => {
    const at = (step: number) => ({ ...HEART.start, step });
    expect([0, 1, 2].map((step) => muchOf(at(step), 'beat_muscle'))).toEqual([1, 0.5, 0]);
    expect([0, 1, 2].map((step) => hasGlass(at(step)))).toEqual([false, true, false]);
    const last = HEART_FAMILIES.filter((one) => isShown(at(HEART_STEPS.length - 1), one));
    expect(last.map(({ id }) => id)).toEqual(['heart-left-pump', 'heart-right-pump']);
  });
  it('keeps the moment at which it was stopped', () => {
    const look = { ...HEART.start, still: 9, step: 1, family: 'heart-left-pump' };
    expect(readLink(writeLink(look))).toEqual(look);
    expect(readLink(writeLink({ ...look, still: 0 })).still).toBe(0);
    expect(readLink('#/?scan=heart').still).toBeNull();
    expect(readLink('#/?scan=heart&still=99').still).toBe(19);
    expect(readLink('#/?scan=brain&still=9').still).toBeNull();
    expect(readLink('#/?scan=nonsense').scan).toBe('torso');
  });
});
