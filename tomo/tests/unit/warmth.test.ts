import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import {
  applyWarmth,
  AS_IT_IS,
  COOL_END,
  nameOf,
  tintFor,
  warmthOf,
  WARM_END,
} from '../../src/engine/warmth';

const lights = () => ({
  lamp: { color: new Color() },
  sky: { color: new Color(), groundColor: new Color() },
  spot: { color: new Color() },
});

describe('the warmth of the light', () => {
  it('changes nothing in the middle', () => {
    expect((WARM_END + COOL_END) / 2).toBe(AS_IT_IS);
    const all = lights();
    applyWarmth(all, AS_IT_IS);
    expect(all.lamp.color.getHexString()).toBe('fff4e8');
    expect(all.sky.color.getHexString()).toBe('ffeadb');
    expect(all.sky.groundColor.getHexString()).toBe('4a3236');
    expect(all.spot.color.getHexString()).toBe('ffdcb0');
  });

  it('goes from yellow to blue without getting darker', () => {
    let last = Infinity;
    for (let kelvin = WARM_END; kelvin <= COOL_END; kelvin += 100) {
      const { r, g, b } = tintFor(kelvin);
      expect(r / b).toBeLessThan(last);
      last = r / b;
      expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeCloseTo(1, 6);
      expect(nameOf(kelvin)).toMatch(/^[A-Z]/);
    }
  });

  it('forgets what makes no sense', () => {
    for (const kept of [null, '', 'warm', '0', '99999']) expect(warmthOf(kept)).toBe(AS_IT_IS);
    expect(warmthOf('3000')).toBe(3000);
  });
});
