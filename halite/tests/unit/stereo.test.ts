import { expect, it } from 'vitest';
import { eyeView, project, START_VIEW } from '../../src/engine/camera';
import { makeBus } from './helpers';

const across = (stereo: 'parallel' | 'crossed', side: number, z: number) =>
  project(
    eyeView({ ...START_VIEW, rotation: [0, 0, 0, 1], offset: [0, 0, 0] }, stereo, side),
    [0, 0, 0],
    false,
    1000,
    [0, 0, z],
  ).x;

it('shows each eye its own side', () => {
  // Hold a finger up: the left eye sees it farther to the right than the right eye does.
  expect(across('parallel', 0, 5)).toBeGreaterThan(across('parallel', 1, 5));
  expect(across('crossed', 0, 5)).toBeLessThan(across('crossed', 1, 5));
  // What is far away is the other way round, and the middle is where it was.
  expect(across('parallel', 0, -5)).toBeLessThan(across('parallel', 1, -5));
  expect(across('parallel', 0, 0)).toBeCloseTo(0, 6);
});

it('is set by a command', async () => {
  const { bus, errors } = makeBus();
  await bus.run('open salt; set stereo parallel');
  expect(bus.model.drawing.stereo).toBe('parallel');
  await bus.run('set stereo on');
  expect(bus.model.drawing.stereo).toBe('crossed');
  await bus.run('set stereo off');
  expect(bus.model.drawing.stereo).toBe('off');
  await bus.run('set stereo sideways');
  expect(errors).toHaveLength(1);
});
