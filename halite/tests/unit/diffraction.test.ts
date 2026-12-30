import { describe, expect, it } from 'vitest';
import { formatIndices, type Peak, peakWidth, powderPattern } from '../../src/crystal';
import { crystalOf } from './helpers';

/**
 * Relative intensities for copper Kα from the powder diffraction cards of the National Bureau of
 * Standards, Circular 539: numbers that were measured, with a few percent of error.
 */
const REFERENCE: Readonly<Record<string, readonly (readonly [string, number, number])[]>> = {
  // [indices, 2θ in degrees, intensity]
  salt: [
    ['(111)', 27.33, 13],
    ['(200)', 31.69, 100],
    ['(220)', 45.45, 55],
    ['(311)', 53.87, 2],
    ['(222)', 56.48, 15],
    ['(420)', 75.3, 11],
  ],
  copper: [
    ['(111)', 43.3, 100],
    ['(200)', 50.43, 46],
    ['(220)', 74.13, 20],
  ],
  silicon: [
    ['(111)', 28.44, 100],
    ['(220)', 47.3, 55],
    ['(311)', 56.12, 30],
    ['(400)', 69.13, 6],
    ['(331)', 76.38, 11],
  ],
  iron: [
    ['(110)', 44.67, 100],
    ['(200)', 65.02, 20],
    ['(211)', 82.33, 30],
  ],
  magnesia: [
    ['(111)', 36.94, 10],
    ['(200)', 42.92, 100],
    ['(220)', 62.3, 52],
    ['(311)', 74.69, 4],
    ['(222)', 78.63, 12],
  ],
  sylvite: [
    ['(200)', 28.35, 100],
    ['(220)', 40.51, 59],
    ['(222)', 50.17, 23],
  ],
  'caesium-chloride': [
    ['(100)', 21.54, 45],
    ['(110)', 30.66, 100],
    ['(111)', 37.8, 13],
    ['(200)', 43.87, 17],
    ['(211)', 54.4, 25],
  ],
};

const named = (peaks: readonly Peak[], name: string) =>
  peaks.find(({ hkl }) => formatIndices(hkl) === name);

describe.each(Object.entries(REFERENCE))('the pattern of %s', (id, lines) => {
  it('has its peaks where they were measured, about as strong', async () => {
    const peaks = powderPattern(await crystalOf(id));
    for (const [name, angle, intensity] of lines) {
      const peak = named(peaks, name);
      expect(peak, name).toBeDefined();
      expect(Math.abs(peak!.angle - angle), `${name} at ${peak!.angle}`).toBeLessThan(0.15);
      expect(
        Math.abs(peak!.intensity - intensity),
        `${name} has ${peak!.intensity}, measured ${intensity}`,
      ).toBeLessThan(10);
    }
    const strongest = peaks.reduce((best, peak) => (peak.intensity > best.intensity ? peak : best));
    expect(formatIndices(strongest.hkl)).toBe(
      lines.find(([, , intensity]) => intensity === 100)![0],
    );
    expect(strongest.intensity).toBeCloseTo(100);
  });
});

describe('powder patterns', () => {
  it('leave out what the centring cancels', async () => {
    const peaks = powderPattern(await crystalOf('iron'));
    expect(peaks.every(({ hkl }) => (hkl[0] + hkl[1] + hkl[2]) % 2 === 0)).toBe(true);
    const corners = powderPattern(await crystalOf('iron'), { keep: ({ index }) => index === 0 });
    expect(named(corners, '(100)')?.intensity).toBeGreaterThan(10);
  });

  it('hardly have the odd peaks for potassium chloride, whose ions have as many electrons', async () => {
    const odd = named(powderPattern(await crystalOf('sylvite')), '(111)');
    expect(odd?.intensity ?? 0).toBeLessThan(1);
  });

  it('count the planes that are equal by symmetry', async () => {
    const peaks = powderPattern(await crystalOf('polonium'));
    expect(named(peaks, '(100)')!.multiplicity).toBe(6);
    expect(named(peaks, '(110)')!.multiplicity).toBe(12);
    expect(named(peaks, '(111)')!.multiplicity).toBe(8);
    expect(named(peaks, '(210)')!.multiplicity).toBe(24);
  });

  it('move with the wavelength', async () => {
    const salt = await crystalOf('salt');
    const [copper, molybdenum] = [1.5418, 0.7107].map((wavelength) =>
      named(powderPattern(salt, { wavelength }), '(200)')!,
    );
    expect(molybdenum!.angle).toBeLessThan(copper!.angle / 2);
    expect(molybdenum!.spacing).toBeCloseTo(copper!.spacing);
  });

  it('have broad peaks for small crystals, by the Scherrer equation', () => {
    // K λ / (L cos θ) for 10 nm at 2θ = 40°, in degrees: 0.9 × 1.5406 / (100 × 0.9397)
    const scherrer = ((0.9 * 1.5406) / (100 * Math.cos((20 * Math.PI) / 180))) * (180 / Math.PI);
    expect(peakWidth(40, 1.5406, 10)).toBeGreaterThan(scherrer * 0.95);
    expect(peakWidth(40, 1.5406, 10)).toBeLessThan(scherrer * 1.35);
    expect(peakWidth(40, 1.5406, 200)).toBeLessThan(peakWidth(40, 1.5406, 10) / 3);
  });
});
