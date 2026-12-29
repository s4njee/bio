import { describe, expect, it } from 'vitest';
import { type Room, World } from '../../src/sim/world';

const small = { bump: 2, drift: 2.5 };
const large = { bump: 9.5, drift: 11.4 };

describe('a world with rooms and solid things', () => {
  // Above and below a wall 4 nm thick, with a solid ball in the upper room.
  const above: Room = (_x, y) => y - 2;
  const below: Room = (_x, y) => -2 - y;
  const world = new World({
    size: [70, 80, 60],
    wraps: [true, false, true],
    swarms: [
      { ...small, count: 250, room: above },
      { ...small, count: 250, room: below },
      { ...large, count: 4, room: below },
    ],
    solids: new Float32Array([0, 20, 0, 8]),
    seed: 3,
  });
  world.scatter();
  for (let i = 0; i < 400; i++) world.step();

  it('keeps everything in its room', () => {
    for (let i = 0; i < world.count; i++) {
      const { bump, room } = world.setup.swarms[world.swarm[i]!]!;
      expect(room!(world.x[i]!, world.y[i]!, world.z[i]!)).toBeGreaterThan(bump - 1e-3);
      expect(Math.abs(world.y[i]!)).toBeLessThan(40 - bump + 1e-3);
    }
  });

  it('keeps everything out of what is solid', () => {
    for (let i = 0; i < 250; i++) {
      const far = Math.hypot(world.x[i]!, world.y[i]! - 20, world.z[i]!);
      expect(far).toBeGreaterThan(8 + 2 - 1);
    }
  });

  it('measures how much space there is', () => {
    const space = world.spaceOf(above, 60_000);
    expect(space / (70 * 38 * 60 - (4 / 3) * Math.PI * 512)).toBeCloseTo(1, 1);
  });

  it('places everything, even where it is tight', () => {
    const tight = new World({
      size: [40, 40, 40],
      wraps: [true, true, true],
      swarms: [
        { ...large, count: 3, room: null },
        { ...small, count: 380, room: null },
      ],
      solids: new Float32Array(),
      seed: 1,
    });
    tight.scatter();
    for (let i = 0; i < 100; i++) tight.step();
    expect(Math.max(...tight.overlaps())).toBeLessThan(0.6);
    const places = new Set(Array.from(tight.x, (x, i) => `${x} ${tight.y[i]}`));
    expect(places.size).toBe(tight.count);
  });

  it('comes out the same again', () => {
    const make = () => {
      const one = new World({ ...world.setup, seed: 9 });
      one.scatter();
      one.step();
      return [...one.x];
    };
    expect(make()).toEqual(make());
  });

  it('counts how often a molecule went round', () => {
    const one = new World({
      size: [20, 20, 20],
      wraps: [true, true, true],
      swarms: [{ ...small, count: 1, room: null }],
      solids: new Float32Array(),
      seed: 2,
    });
    one.scatter();
    let last = one.x[0]! + one.aroundX[0]!;
    for (let i = 0; i < 3000; i++) {
      one.step();
      const now = one.x[0]! + one.aroundX[0]!;
      expect(Math.abs(now - last)).toBeLessThan(6);
      last = now;
    }
    expect(one.aroundX[0]).not.toBe(0);
  });
});
