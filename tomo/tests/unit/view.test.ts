import { describe, expect, test } from 'vitest';
import { readView, type View, writeLink } from '../../src/state/look';
import { TORSO } from '../../src/body/subjects';

const START = TORSO.start;
const where = (over: Partial<View> = {}): View => ({
  turn: 37.5,
  tip: 18.2,
  far: 24.31,
  at: [0, 0, 0],
  ...over,
});

describe('the view a link carries', () => {
  test('comes back as it went in', () => {
    const view = where();
    const back = readView(writeLink(START, view));
    expect(back).toEqual(view);
  });

  test('carries the point one looks at, when it has moved', () => {
    const view = where({ at: [1.25, -3.4, 0.08] });
    expect(writeLink(START, view)).toContain('at=');
    expect(readView(writeLink(START, view))).toEqual(view);
  });

  test('leaves that point out when it is the middle', () => {
    expect(writeLink(START, where())).not.toContain('at=');
    expect(readView(writeLink(START, where()))?.at).toEqual([0, 0, 0]);
  });

  test('changes nothing for a link without one', () => {
    expect(writeLink(START)).toBe('#/');
    expect(writeLink(START, null)).toBe('#/');
    expect(readView('#/')).toBeNull();
    expect(readView('#/?peel=2')).toBeNull();
  });

  test('keeps the underscores readable, not escaped', () => {
    expect(writeLink(START, where())).toBe('#/?view=37.5_18.2_24.31');
  });

  test('holds a turn the other way round, and a negative tip', () => {
    const view = where({ turn: -142.8, tip: -61.4, at: [-2, 0.5, -1.75] });
    expect(readView(writeLink(START, view))).toEqual(view);
  });

  test('brings a turn past the end back into range', () => {
    expect(readView('#/?view=540_0_10')?.turn).toBe(-180);
    expect(readView('#/?view=-190_0_10')?.turn).toBe(170);
  });

  test('refuses to look from over the top, or from too near or too far', () => {
    expect(readView('#/?view=0_120_10')?.tip).toBe(89);
    expect(readView('#/?view=0_-120_10')?.tip).toBe(-89);
    expect(readView('#/?view=0_0_0.1')?.far).toBe(2.5);
    expect(readView('#/?view=0_0_9999')?.far).toBe(70);
  });

  test('ignores nonsense rather than throwing', () => {
    expect(readView('#/?view=a_b_c')).toBeNull();
    expect(readView('#/?view=1_2')).toBeNull();
    expect(readView('#/?view=1_2_3_4')).toBeNull();
    expect(readView('#/?view=')).toBeNull();
    expect(readView('#/?view=1_2_3&at=nonsense')?.at).toEqual([0, 0, 0]);
  });
});
