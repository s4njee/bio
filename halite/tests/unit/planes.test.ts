import { describe, expect, it } from 'vitest';
import {
  Cell,
  cutBlock,
  family,
  formatIndices,
  intercepts,
  planeThrough,
  spacing,
} from '../../src/crystal';
import { crystalOf } from './helpers';

describe('planes', () => {
  it('are as far apart as the formula for a cube says', async () => {
    const { cell } = await crystalOf('salt');
    const { a } = cell.parameters;
    for (const [h, k, l] of [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [3, 1, 2],
    ] as const) {
      expect(spacing(cell, [h, k, l])).toBeCloseTo(a / Math.sqrt(h * h + k * k + l * l), 6);
    }
  });

  it('are as far apart as the formula for a hexagonal cell says', () => {
    const cell = new Cell({ a: 3.2, b: 3.2, c: 5.2, alpha: 90, beta: 90, gamma: 120 });
    const by = (h: number, k: number, l: number) =>
      1 / Math.sqrt(((4 / 3) * (h * h + h * k + k * k)) / 3.2 ** 2 + (l / 5.2) ** 2);
    expect(spacing(cell, [1, 0, 1])).toBeCloseTo(by(1, 0, 1), 6);
    expect(spacing(cell, [2, -1, 3])).toBeCloseTo(by(2, -1, 3), 6);
  });

  it('cut the axes at one over their numbers', () => {
    expect(intercepts([1, 2, 0])).toEqual([1, 0.5, null]);
  });

  it('cut a cell to a triangle, a square or a hexagon', () => {
    expect(cutBlock([1, 1, 1], 1, [0, 0, 0], [1, 1, 1])).toHaveLength(3);
    expect(cutBlock([1, 0, 0], 1, [0, 0, 0], [1, 1, 1])).toHaveLength(4);
    expect(cutBlock([1, 1, 1], 1.5, [0, 0, 0], [1, 1, 1])).toHaveLength(6);
  });

  it('go through three points', () => {
    expect(planeThrough([1, 0, 0], [0, 1, 0], [0, 0, 1])).toEqual({ hkl: [1, 1, 1], step: 1 });
    expect(planeThrough([0.5, 0, 0], [0.5, 1, 0], [0.5, 0, 1])!.hkl).toEqual([2, 0, 0]);
    expect(planeThrough([0, 0, 0], [0.5, 0.5, 0.5], [1, 1, 1])).toBeNull();
  });

  it('come in families', async () => {
    const salt = await crystalOf('salt');
    expect(family([1, 0, 0], salt.operations)).toHaveLength(6);
    expect(family([1, 1, 0], salt.operations)).toHaveLength(12);
    expect(family([1, 2, 3], salt.operations)).toHaveLength(48);
    const rutile = await crystalOf('rutile');
    expect(family([1, 0, 0], rutile.operations)).toHaveLength(4);
    expect(family([0, 0, 1], rutile.operations)).toHaveLength(2);
  });

  it('are written with bars, and with a fourth number for hexagonal crystals', () => {
    expect(formatIndices([1, 1, 1])).toBe('(111)');
    expect(formatIndices([1, -1, 0])).toBe('(11̅0)');
    expect(formatIndices([1, 0, 0], '()', true)).toBe('(101̅0)');
  });
});
