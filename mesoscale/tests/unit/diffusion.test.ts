import { describe, expect, it } from 'vitest';
import { watchIn } from '../../src/sim/spread';
import { driftIn, toMicrons } from '../../src/sim/water';
import { type Setup, World } from '../../src/sim/world';

/** EF-Tu, the commonest protein of a bacterium. */
const [BUMP, DRIFT] = [2.56, 3.06];

const run = (count: number, side: number, steps: number, more: Partial<Setup> = {}) => {
  const world = new World({
    size: [side, side, side],
    wraps: [true, true, true],
    swarms: [{ bump: BUMP, drift: DRIFT, count, room: null }],
    solids: new Float32Array(),
    seed: 5,
    ...more,
  });
  world.scatter();
  const { spread, look } = watchIn(world, [0]);
  for (let i = 0; i < steps; i++) {
    world.step();
    spread.add(look());
  }
  return { world, reading: spread.read() };
};

describe('water', () => {
  it('has the textbook coefficient for a small ball', () => {
    // kT / 6πηr at 37 °C, for 1 nm: 329 µm²/s
    expect(toMicrons(driftIn(1))).toBeCloseTo(328.6, 0);
  });
});

describe('alone in water', () => {
  // 1,200 molecules in a cube of 300 nm fill 0.3 % of it.
  const { reading } = run(1200, 300, 2100);

  it('gets as far as Stokes and Einstein say, within 5 %', () => {
    const { coefficient } = reading.result!;
    expect(coefficient / driftIn(DRIFT)).toBeGreaterThan(0.95);
    expect(coefficient / driftIn(DRIFT)).toBeLessThan(1.05);
  });

  it('diffuses freely: α is 1', () => {
    const { alpha, alphaError } = reading.result!;
    expect(Math.abs(alpha - 1)).toBeLessThan(Math.max(0.03, 3 * alphaError));
  });

  it('knows how good it is', () => {
    for (const { time, msd, error } of reading.points) {
      expect(Math.abs(msd - 6 * driftIn(DRIFT) * time)).toBeLessThan(4.5 * error + 0.03 * msd);
    }
  });
});

describe('in a crowd', () => {
  // 28 % of the volume.
  const side = 80;
  const count = Math.round((0.28 * side ** 3) / ((4 / 3) * Math.PI * BUMP ** 3));
  const { world, reading } = run(count, side, 2100);

  it('gets about more slowly, as hard balls do', () => {
    // With ever shorter steps this method goes to 0.52 at this filling; see STEP for how fast.
    const share = reading.result!.coefficient / driftIn(DRIFT);
    expect(share).toBeGreaterThan(0.48);
    expect(share).toBeLessThan(0.6);
  });

  it('is held up in between: α is below 1', () => {
    expect(reading.result!.alpha).toBeLessThan(0.99);
    expect(reading.result!.alpha).toBeGreaterThan(0.8);
  });

  it('lets nobody pass through another', () => {
    expect(Math.max(...world.overlaps())).toBeLessThan(0.4);
  });
});

describe('what is shown', () => {
  it('is nothing until there is enough', () => {
    const { reading } = run(3, 100, 40);
    expect(reading.result).toBeNull();
  });
});
