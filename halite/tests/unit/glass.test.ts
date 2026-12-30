import { describe, expect, it } from 'vitest';
import {
  angleAt,
  faultIn,
  patternCurve,
  powderPattern,
  recognizeStack,
  slipped,
  stackMistake,
} from '../../src/crystal';
import { neighbourhoodOf } from '../../src/model/atoms';
import { grainSizeOf } from '../../src/model/pattern';
import { crystalOf, makeBus } from './helpers';

describe('the piece of glass', () => {
  it('has the neighbours, lengths and angles of silica', async () => {
    const crystal = await crystalOf('glass');
    const hood = neighbourhoodOf(crystal, {});
    const angles = { Si: [] as number[], O: [] as number[] };
    for (const atom of crystal.atoms) {
      const near = hood.of(atom);
      const element = atom.site.element as 'Si' | 'O';
      expect(near).toHaveLength(element === 'Si' ? 4 : 2);
      const places = near.map(({ atom: other, shift }) =>
        crystal.cell.toCartesian([
          other.position[0] + shift[0],
          other.position[1] + shift[1],
          other.position[2] + shift[2],
        ]),
      );
      near.forEach(({ distance }) => expect(Math.abs(distance - 1.61)).toBeLessThan(0.06));
      places.forEach((p, i) =>
        places
          .slice(i + 1)
          .forEach((q) =>
            angles[element].push(angleAt(p, crystal.cell.toCartesian(atom.position), q)),
          ),
      );
    }
    const mean = (all: number[]) => all.reduce((sum, x) => sum + x, 0) / all.length;
    expect(mean(angles.Si)).toBeCloseTo(109.4, 0);
    expect(Math.abs(mean(angles.O) - 147)).toBeLessThan(4);
    // In a crystal there are only a few different ones.
    expect(Math.max(...angles.O) - Math.min(...angles.O)).toBeGreaterThan(30);
  });

  it('is never given planes or sharp peaks', async () => {
    const { bus, errors, said, object } = makeBus();
    await bus.run('open glass');
    for (const text of ['plane 1 1 1', 'grain on', 'reciprocal on']) await bus.run(text);
    expect(errors).toHaveLength(3);
    await bus.run('peaks');
    expect(said.at(-1)).toMatch(/no sharp peaks/);
    expect(grainSizeOf(object(), 50)).toBe(1.4);
  });

  it('gives one broad hump near 21°, where real silica has it', async () => {
    const peaks = powderPattern(await crystalOf('glass'));
    const curve = patternCurve(peaks, { size: 1.4 });
    const top = curve.indexOf(Math.max(...curve));
    expect(Math.abs(10 + top * 0.05 - 21)).toBeLessThan(2);
  });
});

describe('faults in stacks', () => {
  it.each([
    ['ABC', null],
    ['ABAB', null],
    ['ABAC', null],
    ['ABCACB', null],
    ['ABCABCBCABC', 'left-out'],
    ['ABCABCBACB', 'turned'],
  ])('%s', (layers, kind) => {
    expect(faultIn(layers)?.kind ?? null).toBe(kind);
  });

  it('come from sliding one half over the other', () => {
    const moved = slipped('ABCABCABCABC')!;
    expect(stackMistake(moved)).toBeNull();
    expect(moved).toBe('ABCABCBCABC');
    expect(faultIn(moved)!.kind).toBe('left-out');
    expect(faultIn(slipped('ABCABC')!)!.kind).toBe('left-out');
    expect(slipped('AB')).toBeNull();
  });

  it('are not the long orders that some metals have', () => {
    expect(recognizeStack({ layers: 'ABAC', filling: 'none' })!.name).toMatch(/lanthanum/);
    expect(recognizeStack({ layers: 'ABCACB', filling: 'tetrahedral-half' })!.name).toMatch(/6H/);
    expect(recognizeStack({ layers: 'ABABCBCAC', filling: 'none' })!.name).toMatch(/samarium/);
  });
});
