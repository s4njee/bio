import { expect, it } from 'vitest';
import { distance, dot, length, normalize, shakingOf, subtract } from '../../src/crystal';
import { pickBall } from '../../src/engine/picking';
import { stylesOf } from '../../src/model/atoms';
import { printModel } from '../../src/model/print';
import { buildScene } from '../../src/model/scene';
import { crystalOf, makeBus, objectOf } from './helpers';

it('gives the same size for a number and for an ellipsoid that is round', async () => {
  // Dry ice: the carbon sits on a threefold axis along [1 1 1], and so does the oxygen.
  const crystal = await crystalOf('dry-ice');
  const [carbon, oxygen] = ['C', 'O'].map((element) =>
    crystal.atoms.find(({ site }) => site.element === element)!,
  );
  const along = normalize(
    subtract(
      crystal.cell.toCartesian(oxygen!.position),
      crystal.cell.toCartesian(carbon!.position),
    ),
  );
  const axes = shakingOf(crystal, oxygen!)!;
  // U along the axis is U11 + 2 U12 = 0.02913 − 0.0081, and across it U11 − U12.
  const least = axes[2];
  expect(length(least)).toBeCloseTo(Math.sqrt(0.02913 - 0.0081), 4);
  expect(length(axes[0])).toBeCloseTo(Math.sqrt(0.02913 + 0.00405), 4);
  expect(Math.abs(dot(normalize(least), along))).toBeCloseTo(1, 4);
});

it('turns the ellipsoids of copies with them', async () => {
  const crystal = await crystalOf('quartz');
  const silicon = crystal.atoms.filter(({ site }) => site.element === 'Si');
  const sizes = silicon.map((atom) => shakingOf(crystal, atom)!.map(length));
  for (const size of sizes) size.forEach((x, i) => expect(x).toBeCloseTo(sizes[0]![i]!, 6));
  // The twofold axis through each silicon has to be one of its three axes. For the first it is a.
  const axes = shakingOf(crystal, silicon[0]!)!;
  const a = normalize(crystal.cell.vectors[0]!);
  expect(Math.max(...axes.map((axis) => Math.abs(dot(normalize(axis), a))))).toBeCloseTo(1, 2);
});

it('is only offered where the file says how atoms shake', async () => {
  expect(stylesOf(await objectOf('quartz'))).toContain('ellipsoids');
  expect(stylesOf(await objectOf('salt'))).not.toContain('ellipsoids');
  const { bus, errors, object } = makeBus();
  await bus.run('open salt; style ellipsoids');
  expect(errors.join()).toMatch(/doesn’t say how its atoms shake/);
  await bus.run('open quartz; style ellipsoids 50');
  const small = buildScene(object()).balls;
  await bus.run('style ellipsoids 99');
  const large = buildScene(object()).balls;
  expect(large[0]!.radius / small[0]!.radius).toBeCloseTo(3.3682 / 1.5382, 3);
});

it('is hit by the pointer where it is, and printed as it looks', async () => {
  const ball = {
    key: 'x',
    position: [0, 0, 0],
    radius: 2,
    color: 0,
    axes: [
      [2, 0, 0],
      [0, 0.5, 0],
      [0, 0, 0.5],
    ],
  } as const;
  const scene = { ...buildScene(await objectOf('salt')), balls: [ball] };
  const at = (x: number, y: number) =>
    pickBall(scene, { origin: [x, y, 10], direction: [0, 0, -1] });
  expect(at(1.8, 0)).not.toBeNull();
  expect(at(0, 1.2)).toBeNull();
  const quartz = buildScene(await objectOf('quartz', { style: 'ellipsoids' }));
  expect(
    quartz.balls.every(({ axes, radius }) => axes && distance(axes[0], [0, 0, 0]) <= radius + 1e-9),
  ).toBe(true);
  expect(printModel(quartz, { size: 80 })!.balls).toBeGreaterThan(5);
});
