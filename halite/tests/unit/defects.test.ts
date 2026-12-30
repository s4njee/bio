import { describe, expect, it } from 'vitest';
import { calmestShape, grainFaces, sharesOf, sidesFrom } from '../../src/model/grain';
import { legendOf } from '../../src/model/legend';
import { peaksIn, readPattern, unexplained } from '../../src/model/pattern';
import { buildScene } from '../../src/model/scene';
import { patternCurve, powderPattern } from '../../src/crystal';
import { crystalOf, makeBus } from './helpers';

describe('defects', () => {
  it('take out, swap and add single atoms', async () => {
    const { bus, errors, object } = makeBus();
    await bus.run('open salt; repeat 2 2 2');
    const before = buildScene(object());
    await bus.run('defect remove 4@1:0:1');
    const gap = buildScene(object());
    // Its place is still marked, but nothing is bonded to it.
    expect(gap.balls.filter(({ key }) => key.startsWith('gap'))).toHaveLength(1);
    expect(before.rods.length - gap.rods.length).toBe(6);
    await bus.run('defect swap 4@0:0:0 bromine; defect add Li 1/4 1/4 1/4');
    const all = buildScene(object());
    expect(all.rods.length).toBe(gap.rods.length);
    expect(all.balls.find(({ key }) => key === '4@0:0:0')!.radius).toBeGreaterThan(
      before.balls.find(({ key }) => key === '4@0:0:0')!.radius,
    );
    expect(legendOf(object()).map(({ name }) => name)).toEqual([
      'Sodium',
      'Chlorine',
      'Bromine',
      'Lithium',
      'Missing atom',
    ]);
    await bus.run('defect swap 4@0:0:0 Cl');
    expect(object().view.defects.swapped).toEqual({});
    await bus.run('defect off');
    expect(buildScene(object())).toEqual(before);
    expect(errors).toEqual([]);
  });

  it('say what they need', async () => {
    const { bus, errors } = makeBus();
    await bus.run('open salt');
    for (const text of [
      'defect remove',
      'defect swap Na K',
      'defect add C 1',
      'defect swap 0@0:0:0 Qq',
    ])
      await bus.run(text);
    expect(errors).toHaveLength(4);
  });
});

describe('the shape of a grain', () => {
  it('follows the distances of its faces', async () => {
    const salt = await crystalOf('salt');
    const shape = (far: number) => {
      const sides = [
        { hkl: [1, 0, 0] as const, far: 1 },
        { hkl: [1, 1, 1] as const, far },
      ];
      return sharesOf(grainFaces(salt, sides), 2);
    };
    // Corners of the cube are √3 from the middle, and those of the octahedron vanish at 1/√3.
    expect(shape(1.74)[1]).toBeCloseTo(0, 6);
    expect(shape(0.57)[0]).toBeCloseTo(0, 6);
    expect(shape(1.2)[1]).toBeGreaterThan(0.05);
    expect(grainFaces(salt, sidesFrom([[1, 1, 0]]))).toHaveLength(12);
    expect(grainFaces(await crystalOf('graphite'), sidesFrom([[0, 0, 1]]))).toHaveLength(0);
  });

  it('breaks few bonds', async () => {
    const shape = async (id: string) =>
      calmestShape(await crystalOf(id))?.map(({ hkl }) => hkl.join(''));
    expect(await shape('salt')).toEqual(['100']);
    expect(await shape('diamond')).toEqual(['111']);
    expect(await shape('gold')).toEqual(['111', '100']);
    expect(await shape('iron')).toEqual(['110']);
    expect((await shape('graphite'))![0]).toBe('001');
    expect(await shape('dry-ice')).toBeUndefined();
    // Only nearest neighbours count: (100) has 2/√3 times the cost of (111).
    const gold = calmestShape(await crystalOf('gold'))!;
    expect(gold[1]!.far).toBeCloseTo(2 / Math.sqrt(3), 6);
  });
});

describe('a measured pattern', () => {
  it('is read from the usual kinds of files', () => {
    const rows = Array.from({ length: 30 }, (_, i) => [10 + i, i === 5 ? 100 : 3]);
    const expected = expect.objectContaining({ length: 30 });
    expect(readPattern(rows.map((row) => row.join(' ')).join('\n'))).toEqual(expected);
    expect(readPattern(`2theta,counts\n${rows.map((r) => r.join(',')).join('\n')}`)).toEqual(
      expected,
    );
    expect(readPattern(rows.map(([a, v]) => `${a},50;${v},5`).join('\n'))![5]).toEqual([
      15.5, 100.5,
    ]);
    expect(readPattern('# only words\nnothing here')).toBeNull();
  });

  it('shows which peaks a crystal can’t explain', async () => {
    const salt = powderPattern(await crystalOf('salt'));
    const sylvite = powderPattern(await crystalOf('sylvite'));
    const measure = (peaks: typeof salt) =>
      [...patternCurve(peaks, { from: 10, to: 90, step: 0.05, size: 40, wavelength: 1.5406 })].map(
        // With some background and noise.
        (value, i): [number, number] => [10 + i * 0.05, 50 + value * 10 + 6 * Math.sin(i * 1.7)],
      );
    expect(peaksIn(measure(salt)).length).toBeGreaterThan(4);
    expect(unexplained(measure(salt), salt)).toEqual([]);
    expect(unexplained(measure(sylvite), salt).length).toBeGreaterThan(2);
  });

  it('is laid over the calculated one by a command', async () => {
    const text = Array.from({ length: 40 }, (_, i) => `${10 + i} ${i % 7}`).join('\n');
    const { bus, errors } = makeBus({ 'mine.xy': text, 'bad.xy': 'hello' });
    await bus.run('open salt; pattern measured "mine.xy"');
    expect(bus.model.pattern.measured?.points).toHaveLength(40);
    await bus.run('pattern measured off');
    expect(bus.model.pattern.measured).toBeNull();
    expect(errors).toEqual([]);
    await bus.run('pattern measured "bad.xy"; ');
    await bus.run('pattern measured "gone.xy"');
    expect(errors).toHaveLength(2);
  });
});
