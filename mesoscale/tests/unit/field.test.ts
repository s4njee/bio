import { describe, expect, it } from 'vitest';
import { bakeField, CLIP, fieldError, sampleField } from '../../src/sim/field';
import type { Room } from '../../src/sim/world';

const size = [120, 120, 80] as const;

describe('a room on a grid', () => {
  const ball: Room = (x, y, z) => 40 - Math.hypot(x, y, z);
  const field = bakeField(ball, size);

  it('reads the same as the room itself, near its wall', () => {
    const { worst, mean } = fieldError(field, ball);
    expect(worst).toBeLessThan(0.1);
    expect(mean).toBeLessThan(0.02);
  });

  it('reads a sample exactly where one sits', () => {
    expect(sampleField(field, 0, 0, 0)).toBeCloseTo(CLIP, 6);
    expect(sampleField(field, 30, 0, 0)).toBeCloseTo(10, 3);
  });

  it('keeps the distance only near the wall', () => {
    expect(field.data.reduce((most, one) => Math.max(most, one), -CLIP)).toBe(CLIP);
    expect(field.data.reduce((least, one) => Math.min(least, one), CLIP)).toBe(-CLIP);
  });

  it('reads outside the box as its edge does', () => {
    expect(sampleField(field, 300, 0, 0)).toBeCloseTo(sampleField(field, 60, 0, 0), 6);
  });
});

describe('a room that is the same all along one side', () => {
  const tube: Room = (x, y) => 30 - Math.hypot(x, y);
  const field = bakeField(tube, size);

  it('is kept once, not over and over', () => {
    expect(field.dims[2]).toBe(1);
    expect(field.data.length).toBe(field.dims[0] * field.dims[1]);
  });

  it('still reads the same as the room itself', () => {
    expect(fieldError(field, tube).worst).toBeLessThan(0.1);
  });

  it('reads the same at every height', () => {
    expect(sampleField(field, 12, 5, -39)).toBeCloseTo(sampleField(field, 12, 5, 39), 6);
  });
});

describe('a room with finer detail than the grid', () => {
  const ripples: Room = (x, y) => 2 * Math.sin(x) + 2 * Math.cos(y);

  it('is known to be off, so that a scene can be kept on the processor', () => {
    expect(fieldError(bakeField(ripples, size), ripples).worst).toBeGreaterThan(0.3);
  });

  it('comes closer on a finer grid', () => {
    expect(fieldError(bakeField(ripples, size, 0.25), ripples).worst).toBeLessThan(0.05);
  });
});
