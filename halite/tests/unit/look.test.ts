import { expect, it } from 'vitest';
import { DISTANCE, EMPTY_SCENE, type Scene, START_VIEW, type View } from '../../src/engine';
import { focusOf } from '../../src/engine/focus';
import { lampColor, lampName } from '../../src/engine/lamp';
import { fromText, toText } from '../../src/session/format';
import { makeBus } from './helpers';

const FRONT: View = { ...START_VIEW, rotation: [0, 0, 0, 1], height: 20 };
const AWAY = DISTANCE * 20;
const ball = (z: number, more = {}) => ({
  key: String(z),
  position: [0, 0, z] as const,
  radius: 5,
  color: 0,
  ...more,
});
const scene = (...balls: Scene['balls']): Scene => ({ ...EMPTY_SCENE, balls, radius: 20 });

it('focuses on what is in front, and not on the hidden middle', () => {
  for (const perspective of [false, true]) {
    const far = focusOf(scene(ball(10), ball(0), ball(-10)), FRONT, perspective, 1);
    expect(far).toBeGreaterThan(AWAY - 15.01);
    expect(far).toBeLessThan(AWAY - 9.99);
  }
});

it('looks through what is clear, and prefers an atom that is marked', () => {
  const clear = focusOf(scene(ball(10, { alpha: 0.2 }), ball(-10)), FRONT, false, 1);
  expect(clear).toBeGreaterThan(AWAY + 5 - 0.01);
  const marked = focusOf(scene(ball(10), ball(-10, { marked: true })), FRONT, false, 1);
  expect(marked).toBeCloseTo(AWAY + 10);
});

it('has a lamp that gets cooler and not brighter', () => {
  const [candle, day] = [lampColor(0), lampColor(1)];
  expect(candle[0] / candle[2]).toBeGreaterThan(day[0] / day[2]);
  for (const [r, g, b] of [candle, day]) {
    expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeCloseTo(1);
  }
  expect([0, 0.25, 0.5, 1].map(lampName)).toEqual(['Candlelight', 'Warm lamp', 'Soft', 'Daylight']);
});

it('has both at the start, and links keep what was chosen', async () => {
  const { bus: one } = makeBus();
  expect(one.model.drawing).toMatchObject({ lamp: true, lens: true, daylight: 0.25 });
  await one.run('open salt; set daylight 0.8; set lamp off; set lens off');
  const text = toText({ commands: one.recorded, camera: null, files: {} });
  const { bus: other } = makeBus();
  await other.open('link', fromText(text).commands);
  expect(other.model.drawing).toMatchObject({ lamp: false, lens: false, daylight: 0.8 });
});
