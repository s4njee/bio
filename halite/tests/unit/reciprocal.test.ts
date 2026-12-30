import { describe, expect, it } from 'vitest';
import { length, powderPattern, spotsOf, WAVELENGTHS } from '../../src/crystal';
import { legendOf } from '../../src/model/legend';
import { litSpots } from '../../src/model/reciprocal';
import { buildScene } from '../../src/model/scene';
import { crystalOf, makeBus } from './helpers';

describe('the reciprocal lattice', () => {
  it('is far out where planes are close, and cancels as the centring says', async () => {
    const crystal = await crystalOf('salt');
    const spots = spotsOf(crystal, 0.6);
    const at = (name: string) => spots.find(({ hkl }) => hkl.join('') === name)!;
    expect(1 / length(at('200').at)).toBeCloseTo(crystal.cell.parameters.a / 2, 6);
    expect(at('100').strength).toBeLessThan(1e-6);
    expect(at('200').strength).toBe(1);
    // As many points as there is room for: the volume of the sphere times that of the cell.
    expect(spots.length).toBeGreaterThan(0.85 * (4 / 3) * Math.PI * 0.6 ** 3 * crystal.cell.volume);
  });

  it('is as symmetric as the crystal, and the same from both sides', async () => {
    const spots = spotsOf(await crystalOf('quartz'), 0.7);
    const strength = new Map(spots.map((one) => [one.hkl.join(), one.strength]));
    for (const { hkl, strength: own } of spots) {
      const [h, k, l] = hkl;
      expect(strength.get([-h, -k, -l].map((n) => n || 0).join())).toBeCloseTo(own, 6);
      expect(strength.get([k, -h - k, l].map((n) => n || 0).join())).toBeCloseTo(own, 6);
    }
  });
});

describe('Ewald’s sphere', () => {
  it('lights points at the angles of the powder pattern', async () => {
    const crystal = await crystalOf('salt');
    const wavelength = WAVELENGTHS.Cu;
    const peaks = powderPattern(crystal, { wavelength });
    const seen = new Set<string>();
    for (let turn = 0; turn < 180; turn += 0.5)
      for (const { hkl, angle } of litSpots(crystal, { wavelength, turn })) {
        if (angle > 90) continue;
        const nearest = Math.min(...peaks.map((peak) => Math.abs(peak.angle - angle)));
        expect(nearest, hkl.join()).toBeLessThan(0.01);
        seen.add(angle.toFixed(1));
      }
    expect(seen.size).toBeGreaterThan(6);
    // (0 2 0) scatters once the crystal is turned by half of 2θ.
    const half = peaks.find(({ hkl }) => hkl.join('') === '200')!.angle / 2;
    const names = litSpots(crystal, { wavelength, turn: half }).map(({ hkl }) => hkl.join(' '));
    expect(names).toContain('0 2 0');
  });

  it('is drawn by a command, follows the X-rays, and goes away with the next change', async () => {
    const { bus, errors, object } = makeBus();
    await bus.run('open salt; reciprocal turn 16');
    const scene = buildScene(object());
    expect(scene.tips.length).toBeGreaterThan(1);
    expect(scene.balls.find(({ key }) => key === 'sphere')!.alpha).toBeLessThan(0.3);
    expect(legendOf(object())).toHaveLength(3);
    await bus.run('pattern xray Mo');
    expect(object().view.reciprocal!.wavelength).toBeCloseTo(0.71, 1);
    await bus.run('reciprocal layer c');
    expect(
      buildScene(object()).balls.every(({ key }) => key.startsWith('spot') && key.endsWith(',0')),
    ).toBe(true);
    await bus.run('repeat 2 2 2');
    expect(object().view.reciprocal).toBeNull();
    expect(errors).toEqual([]);
    await bus.run('open glass; reciprocal on');
    expect(errors.join()).toMatch(/no planes/);
  });
});
