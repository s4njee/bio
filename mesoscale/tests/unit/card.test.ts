import { describe, expect, it } from 'vitest';
import type { Built } from '../../src/scenes/build';
import { roomsOf } from '../../src/scenes/world-of';
import { activeOf, cardSetupOf, membersOf } from '../../src/state/card-setup';
import type { Room } from '../../src/sim/world';
import type { Stage, StageCard, StageGroup } from '../../src/worker/messages';

const builtWith = (rooms: readonly (Room | null)[]): Built =>
  ({
    size: [80, 80, 80],
    wraps: [true, true, true],
    swimmers: rooms.map((room) => ({ molecule: 'adk', shape: 'adk', room, usual: 1, count: 1 })),
  }) as unknown as Built;

describe('the rooms of a scene, for the card', () => {
  const ball: Room = (x, y, z) => 20 - Math.hypot(x, y, z);
  const slab: Room = (_x, y) => 10 - Math.abs(y);

  it('bakes each room once, however many kinds are in it', () => {
    const { fields, rooms, good } = roomsOf(builtWith([ball, ball, slab, null]));
    expect(fields.length).toBe(2);
    expect([...rooms]).toEqual([1, 1, 2, 0]);
    expect(good).toBe(true);
  });

  it('keeps a scene on the processor when a room is read wrong', () => {
    // A wall with nothing on either side of it to go by: no grid ever reads it right.
    const jumpy: Room = (x) => (Math.floor(x) % 7 === 0 ? -5 : 5);
    expect(roomsOf(builtWith([jumpy])).good).toBe(false);
  });

  it('has nothing to bake where nothing is kept in', () => {
    const { fields, rooms, good } = roomsOf(builtWith([null, null]));
    expect(fields).toEqual([]);
    expect([...rooms]).toEqual([0, 0]);
    expect(good).toBe(true);
  });
});

const group = (key: string, molecule: string, many: number, usual: number): StageGroup =>
  ({
    key,
    molecule,
    shape: molecule,
    places: new Float32Array(8 * many),
    usual,
    joined: false,
    tremble: 0,
    frames: null,
    crowd: true,
  }) as StageGroup;

const stage = {
  scene: 'test',
  size: [50, 50, 50],
  groups: [
    { ...group('f0', 'dna', 3, 0), usual: null },
    group('s0', 'adk', 10, 6),
    group('s1', 'trna', 4, 2),
  ],
  shapes: {},
  facts: {
    adk: { entry: '1ake', mass: 1, bump: 2.1, drift: 2.4, marks: {} },
    trna: { entry: '1ehz', mass: 1, bump: 1.4, drift: 1.6, marks: {} },
  },
  usual: 0.2,
  points: {},
} as unknown as Stage;

const card: StageCard = {
  wraps: [true, false, true],
  solids: new Float32Array([0, 0, 0, 1]),
  fields: [],
  rooms: Uint32Array.from([0, 1]),
  good: true,
};

describe('what the card is told about the molecules', () => {
  it('lets the usual number of each kind take part', () => {
    expect([...activeOf(stage, 1)]).toEqual([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0]);
  });

  it('lets more take part in a thicker crowd, up to the thickest there is', () => {
    expect([...activeOf(stage, 1.2)].filter(Boolean).length).toBe(7 + 2);
    // Never past MOST, however much is asked for: that is all the scene keeps ready.
    expect([...activeOf(stage, 9)].filter(Boolean).length).toBe(8 + 3);
    expect([...activeOf(stage, 0)].filter(Boolean).length).toBe(0);
  });

  it('gives each molecule its size, its room and its place among what is drawn', () => {
    const setup = cardSetupOf(
      stage,
      card,
      (key) => (key === 's0' ? 3 : 13),
      new Float32Array(8 * 14),
      1,
    )!;
    expect(setup.radius.length).toBe(14);
    expect(setup.radius[0]).toBeCloseTo(2.1, 6);
    expect(setup.radius[10]).toBeCloseTo(1.4, 6);
    expect([...setup.field.slice(9, 12)]).toEqual([0, 1, 1]);
    expect([...setup.slot.slice(8, 12)]).toEqual([11, 12, 13, 14]);
    // Larger molecules drift more slowly.
    expect(setup.speed[0]).toBeLessThan(setup.speed[10]!);
    expect(setup.wraps).toEqual([true, false, true]);
  });

  it('is not given a scene whose places don’t add up', () => {
    expect(cardSetupOf(stage, card, () => 0, new Float32Array(8), 1)).toBe(null);
    expect(cardSetupOf(stage, card, () => null, new Float32Array(8 * 14), 1)).toBe(null);
  });

  it('measures the molecules of one kind that take part', () => {
    const active = activeOf(stage, 1);
    expect([...membersOf(stage, 'trna', active)]).toEqual([10, 11]);
    expect([...membersOf(stage, 'adk', active)]).toEqual([0, 1, 2, 3, 4, 5]);
    expect([...membersOf(stage, 'dna', active)]).toEqual([]);
  });
});
