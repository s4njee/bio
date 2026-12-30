import { describe, expect, it } from 'vitest';
import { COMMANDS } from '../../src/commands/registry';
import { complete } from '../../src/commands/complete';
import { readScript, readWords } from '../../src/commands/parser';
import {
  fromText,
  pack,
  readAddress,
  SessionError,
  toText,
  unpack,
} from '../../src/session/format';
import { makeBus } from './helpers';

describe('commands', () => {
  // Each says how it is used, and that has to work.
  it.each(Object.entries(COMMANDS).map(([name, { example }]) => [name, example]))(
    '%s works as its example says',
    async (name, example) => {
      const { bus, errors } = makeBus();
      await bus.run('open graphite; open salt; select Na');
      if (['bonds', 'polyhedra', 'select', 'isolate'].includes(name)) await bus.run('open rutile');
      if (name === 'scene') await bus.run('scene keep overview');
      if (name === 'undo') await bus.run('repeat 2 2 2');
      if (name === 'redo') await bus.run('repeat 2 2 2; undo');
      await bus.run(example);
      expect(errors).toEqual([]);
    },
  );

  it('suggest the nearest one after a typing mistake', async () => {
    const { bus, errors } = makeBus();
    await bus.run('opne salt');
    expect(errors[0]).toMatch(/open/);
    await bus.run('open slat');
    expect(errors[1]).toMatch(/salt/);
  });

  it('stop at the first that fails, and leave everything as it was', async () => {
    const { bus, errors, object } = makeBus();
    await bus.run('open salt');
    await bus.run('repeat 0 1 1');
    expect(errors).toHaveLength(1);
    expect(object().view.repeat).toEqual([1, 1, 1]);
  });

  it('can be undone and done again, one after the other', async () => {
    const { bus, object } = makeBus();
    await bus.run('open salt');
    await bus.run('repeat 2 2 2');
    await bus.run('style space-filling');
    await bus.run('undo');
    expect(object().view.style).toBe('ball-and-stick');
    await bus.run('undo');
    expect(object().view.repeat).toEqual([1, 1, 1]);
    await bus.run('redo');
    expect(object().view.repeat).toEqual([2, 2, 2]);
  });

  it('that a slider sends count as one step', async () => {
    const { bus, object } = makeBus();
    await bus.run('open salt');
    for (const n of [2, 3, 4]) await bus.run(`repeat ${n} ${n} ${n}`, { merge: 'repeat' });
    await bus.run('undo');
    expect(object().view.repeat).toEqual([1, 1, 1]);
    expect(bus.recorded.map(({ text }) => text)).toEqual(['open salt']);
  });

  it('are read with quotes, comments and several on a line', () => {
    expect(
      readScript('open salt; repeat 2 2 2\n# a note\nlesson title "a; b"').map(({ text }) => text),
    ).toEqual(['open salt', 'repeat 2 2 2', 'lesson title "a; b"']);
    expect(readWords('scene note "first look" "What is it?"')).toEqual([
      'scene',
      'note',
      'first look',
      'What is it?',
    ]);
  });

  it('are completed', async () => {
    const { bus } = makeBus();
    await bus.run('open salt');
    expect(complete('rep', bus.model)?.options).toContain('repeat ');
    expect(complete('style s', bus.model)?.options).toContain('space-filling ');
    expect(complete('open dia', bus.model)?.options).toContain('diamond ');
  });

  it('refuse more atoms than can be drawn', async () => {
    const { bus, errors } = makeBus();
    await bus.run('open zeolite; repeat 40 40 40');
    expect(errors[0]).toMatch(/atoms|many|large/i);
  });
});

describe('selections', () => {
  const selected = async (setup: string, text: string) => {
    const { bus, errors, object } = makeBus();
    await bus.run(`open salt; boundary off; ${setup}`);
    await bus.run(`select ${text}`);
    expect(errors).toEqual([]);
    const { select } = await import('../../src/model/selection');
    const { placesOf } = await import('../../src/model/atoms');
    return select(object().view.selection, object(), placesOf(object()), bus.model.names).size;
  };
  it('take elements, sites, distances, layers and names', async () => {
    expect(await selected('', 'Na')).toBe(4);
    expect(await selected('', 'all')).toBe(8);
    expect(await selected('', 'not Cl')).toBe(4);
    expect(await selected('repeat 3 3 3', 'Cl near 0@1:1:1 3')).toBe(6);
    expect(await selected('', 'none')).toBe(0);
  });
});

describe('sessions', () => {
  it('come back the same from a link', async () => {
    const { bus } = makeBus();
    await bus.run(
      'open salt; repeat 2 2 2; polyhedra Na; scene keep "first look"; scene note "first look" "Six; or not?"; question "How many?" 6',
    );
    const session = {
      commands: bus.recorded,
      camera: { rotation: [0, 0, 0, 1], offset: [0, 0, 0], height: 12 } as const,
      files: {},
    };
    const again = fromText(await unpack(await pack(toText(session))));
    const second = makeBus();
    await second.bus.open('it', again.commands);
    expect(second.errors).toEqual([]);
    expect(second.bus.model).toEqual(bus.model);
    expect(again.camera).toEqual(session.camera);
  });

  it('can’t be made of anything', async () => {
    expect(() => fromText('{')).toThrow(SessionError);
    expect(() => fromText('{"commands":[]}')).toThrow(SessionError);
    expect(() => fromText('{"halite":99,"commands":[]}')).toThrow(/newer/);
    expect(() => fromText('{"halite":1,"commands":[5]}')).toThrow(SessionError);
    await expect(unpack('not*a*session')).rejects.toThrow(SessionError);
  });

  it('are found in addresses', () => {
    expect(readAddress('#/salt')).toEqual({ kind: 'structure', name: 'salt' });
    expect(readAddress('#/tour/start')).toEqual({ kind: 'tour', name: 'start' });
    expect(readAddress('')).toBeNull();
  });
});
